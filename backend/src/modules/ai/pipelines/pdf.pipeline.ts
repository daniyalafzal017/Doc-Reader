import { createRequire } from 'node:module'
import {
  langChainTextCompletion,
  pdfMultimodalCompletion,
  visionCompletion,
  type AiProviderId,
  type RuntimeAiConfig,
} from '../../../config/ai.js'
import { env } from '../../../config/environment.js'
import type {
  ExtractedTable,
  PipelineExtractionResult,
  ProgressReporter,
} from '../ai.types.js'
import {
  normalizeTables,
  parseLlmJson,
  toStringArray,
  truncateText,
} from './jsonUtils.js'
import { runLocalOcr } from './ocr.helper.js'

const require = createRequire(import.meta.url)

interface PdfParseResult {
  numpages: number
  text: string
  info?: Record<string, unknown>
}

interface PdfLlmJson {
  summary?: string
  explanation?: string
  ocrText?: string
  headings?: string[]
  tables?: ExtractedTable[]
  keyPoints?: string[]
  entities?: string[]
  tags?: string[]
}

async function parsePdfWithPdfParse(buffer: Buffer): Promise<PdfParseResult> {
  try {
    const pdfjs = (await import('pdfjs-dist/legacy/build/pdf.mjs')) as unknown as {
      getDocument: (src: Record<string, unknown>) => {
        promise: Promise<{
          numPages: number
          getPage: (n: number) => Promise<{
            getTextContent: () => Promise<{
              items: Array<{ str?: string; hasEOL?: boolean }>
            }>
          }>
          destroy: () => Promise<void>
        }>
      }
    }
    const doc = await pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      verbosity: 0,
    }).promise

    try {
      const pageTexts: string[] = []
      const maxTextPages = Math.min(doc.numPages || 1, 60)
      for (let i = 1; i <= maxTextPages; i++) {
        const page = await doc.getPage(i)
        const tc = await page.getTextContent()
        const line = (tc.items || [])
          .map((item) => (item.str || '') + (item.hasEOL ? '\n' : ' '))
          .join('')
          .replace(/[ \t]+\n/g, '\n')
          .trim()
        if (line) pageTexts.push(line)
      }
      return {
        numpages: Math.max(doc.numPages || 1, 1),
        text: pageTexts.join('\n\n'),
      }
    } finally {
      if (typeof doc.destroy === 'function') {
        await doc.destroy().catch(() => {})
      }
    }
  } catch (pdfjsErr) {
    console.warn(
      '[PdfPipeline] pdfjs-dist extraction failed, trying pdf-parse:',
      pdfjsErr instanceof Error ? pdfjsErr.message : pdfjsErr
    )
    try {
      const pdfParse = require('pdf-parse/lib/pdf-parse.js') as (
        data: Buffer
      ) => Promise<PdfParseResult>
      return await pdfParse(buffer)
    } catch (err) {
      console.warn(
        '[PdfPipeline] PDF text extraction failed, treating as scanned PDF:',
        err instanceof Error ? err.message : pdfjsErr instanceof Error ? pdfjsErr.message : err
      )
      return { numpages: 1, text: '' }
    }
  }
}

async function rasterizePdfPages(buffer: Buffer, maxPages = 6): Promise<Buffer[]> {
  try {
    const { pdf } = await import('pdf-to-img')
    const document = await pdf(buffer, { scale: 1.6 })
    const pages: Buffer[] = []
    for await (const imageBuffer of document) {
      pages.push(Buffer.isBuffer(imageBuffer) ? imageBuffer : Buffer.from(imageBuffer))
      if (pages.length >= maxPages) break
    }
    return pages
  } catch (err) {
    console.warn(
      '[PdfPipeline] pdf-to-img rasterization failed:',
      err instanceof Error ? err.message : err
    )
    return []
  }
}

export async function runPdfPipeline(params: {
  buffer: Buffer
  fileName: string
  preferredProvider?: AiProviderId
  customConfig?: RuntimeAiConfig | null
  onProgress?: ProgressReporter
}): Promise<PipelineExtractionResult> {
  params.onProgress?.('extracting', 30, 'Inspecting PDF text layer & page structure...')
  const parsedPdf = await parsePdfWithPdfParse(params.buffer)
  const cleanText = (parsedPdf.text || '').replace(/\s+\n/g, '\n').trim()
  const pageCount = Math.max(parsedPdf.numpages || 1, 1)
  const charsPerPage = cleanText.length / pageCount

  const isScanned = charsPerPage < 60 || cleanText.length < 100

  // -------------------------------------------------------------------------
  // Case 1: Scanned PDF -> OCR extracts text + AI summarizes
  // -------------------------------------------------------------------------
  if (isScanned) {
    params.onProgress?.(
      'ocr',
      45,
      `Scanned PDF detected (${pageCount} page(s)) — running OCR...`
    )
    let provider = 'gemini'
    let model = 'gemini-3.5-flash-lite'
    let jsonResult: PdfLlmJson = {}
    let ocrText = ''

    const canUseNativeGeminiPdf =
      (params.customConfig?.provider === 'gemini' || Boolean(env.geminiApiKey)) &&
      params.buffer.byteLength <= 18 * 1024 * 1024

    if (canUseNativeGeminiPdf) {
      try {
        const res = await pdfMultimodalCompletion({
          pdfBase64: params.buffer.toString('base64'),
          customConfig: params.customConfig,
          systemPrompt:
            'You are an expert OCR and document analysis AI. Return ONLY valid JSON.',
          prompt: [
            `This file ("${params.fileName}") appears to be a scanned PDF (${pageCount} page(s)).`,
            'Perform accurate OCR across all visible pages, extract headings and any tables, and summarize what the document is about.',
            'Return strictly JSON:',
            '{',
            '  "ocrText": "Complete extracted OCR text across pages",',
            '  "summary": "Concise executive summary of the scanned document",',
            '  "explanation": "Plain-English explanation of what this scanned PDF is about and its purpose",',
            '  "headings": ["Section heading 1", "..."],',
            '  "tables": [{"title": "Table title", "headers": ["Col 1"], "rows": [["Val 1"]]}],',
            '  "keyPoints": ["Key takeaway 1", "..."],',
            '  "entities": ["Person, org, invoice ID, date, amount"],',
            '  "tags": ["lowercase-tag"]',
            '}',
          ].join('\n'),
        })
        provider = res.provider
        model = res.model
        jsonResult = parseLlmJson<PdfLlmJson>(res.content, {})
        ocrText = (jsonResult.ocrText || '').trim()
      } catch (err) {
        console.warn(
          '[PdfPipeline] Native Gemini PDF OCR failed, trying rasterized fallback:',
          err instanceof Error ? err.message : err
        )
      }
    }

    if (!ocrText) {
      params.onProgress?.('ocr', 62, 'Rasterizing scanned PDF pages for OCR...')
      const pageBuffers = await rasterizePdfPages(params.buffer, 5)
      if (pageBuffers.length > 0) {
        try {
          const visionRes = await visionCompletion({
            images: pageBuffers.map((b, i) => ({
              mimeType: 'image/png',
              base64: b.toString('base64'),
              label: `Page ${i + 1}`,
            })),
            preferredProvider: params.preferredProvider,
            customConfig: params.customConfig,
            systemPrompt:
              'You perform multi-page PDF OCR and structured summarization. Return ONLY valid JSON.',
            prompt:
              'Read all pages carefully. Return JSON: { "ocrText": "...", "summary": "...", "explanation": "...", "headings": [], "tables": [], "keyPoints": [], "entities": [], "tags": [] }',
          })
          provider = visionRes.provider
          model = visionRes.model
          jsonResult = parseLlmJson<PdfLlmJson>(visionRes.content, {})
          ocrText = (jsonResult.ocrText || '').trim()
        } catch {
          // Last-resort local Tesseract OCR across rasterized pages
          const ocrPages: string[] = []
          for (let i = 0; i < pageBuffers.length; i++) {
            const pageText = await runLocalOcr(pageBuffers[i])
            if (pageText) {
              ocrPages.push(`--- Page ${i + 1} ---\n${pageText}`)
            }
          }
          ocrText = ocrPages.join('\n\n')
          if (ocrText) {
            const synth = await langChainTextCompletion({
              systemTemplate:
                'You summarize OCR text from a scanned PDF and return ONLY valid JSON.',
              userTemplate:
                'Filename: {fileName}\nOCR Text:\n{ocrText}\n\nReturn JSON with: summary, explanation, headings, tables, keyPoints, entities, tags.',
              variables: {
                fileName: params.fileName,
                ocrText: truncateText(ocrText, 25000),
              },
              provider: params.preferredProvider,
              customConfig: params.customConfig,
            })
            provider = synth.provider
            model = `${synth.model}+tesseract`
            jsonResult = parseLlmJson<PdfLlmJson>(synth.content, {})
          }
        }
      }
    }

    const finalOcr = (ocrText || cleanText).trim()
    const explanation =
      (jsonResult.explanation || '').trim() ||
      `Scanned PDF "${params.fileName}" (${pageCount} page(s)) processed via OCR.`
    const summary =
      (jsonResult.summary || '').trim() || explanation.slice(0, 280)

    return {
      pipelineType: 'scanned_pdf',
      provider,
      model,
      summary,
      explanation,
      extractedText: finalOcr,
      ocrText: finalOcr,
      transcript: '',
      frameInsights: [],
      headings: toStringArray(jsonResult.headings, 30),
      tables: normalizeTables(jsonResult.tables),
      keyPoints: toStringArray(jsonResult.keyPoints, 20),
      entities: toStringArray(jsonResult.entities, 25),
      tags: toStringArray(jsonResult.tags, 12),
      metadata: {
        isScanned: true,
        pageCount,
        embeddedCharsPerPage: Math.round(charsPerPage),
        ocrCharacterCount: finalOcr.length,
      },
    }
  }

  // -------------------------------------------------------------------------
  // Case 2: Normal PDF -> Extract content, tables, headings & key info
  // -------------------------------------------------------------------------
  params.onProgress?.(
    'analyzing',
    62,
    `Extracting headings, tables, and summary across ${pageCount} PDF page(s)...`
  )
  const llmRes = await langChainTextCompletion({
    customConfig: params.customConfig,
    systemTemplate:
      'You are a precision document extraction engine for PDF files. Return ONLY valid JSON with no extra text.',
    userTemplate: [
      'Analyze the extracted text from normal PDF "{fileName}" ({pageCount} pages).',
      'Extract:',
      '- A clear executive summary',
      '- What this PDF is actually about ("explanation")',
      '- Document headings / sections ("headings")',
      '- Any tabular or structured row/column data ("tables" array of {{title, headers, rows}})',
      '- Key information & takeaways ("keyPoints")',
      '- Named entities ("entities") and lowercase tags ("tags")',
      '',
      'PDF Text:',
      '{content}',
      '',
      'Return strictly JSON:',
      '{{',
      '  "summary": "...",',
      '  "explanation": "...",',
      '  "headings": ["..."],',
      '  "tables": [{{"title": "...", "headers": ["..."], "rows": [["..."]]}}],',
      '  "keyPoints": ["..."],',
      '  "entities": ["..."],',
      '  "tags": ["..."]',
      '}}',
    ].join('\n'),
    variables: {
      fileName: params.fileName,
      pageCount: String(pageCount),
      content: truncateText(cleanText, 35000),
    },
    provider: params.preferredProvider,
    temperature: 0.15,
  })

  const parsedJson = parseLlmJson<PdfLlmJson>(llmRes.content, {
    summary: cleanText.slice(0, 260),
    explanation: llmRes.content,
  })

  return {
    pipelineType: 'normal_pdf',
    provider: llmRes.provider,
    model: llmRes.model,
    summary: (parsedJson.summary || '').trim() || cleanText.slice(0, 260),
    explanation:
      (parsedJson.explanation || '').trim() ||
      `Extracted content, headings, and key information from ${params.fileName}.`,
    extractedText: cleanText.slice(0, 120000),
    ocrText: '',
    transcript: '',
    frameInsights: [],
    headings: toStringArray(parsedJson.headings, 35),
    tables: normalizeTables(parsedJson.tables),
    keyPoints: toStringArray(parsedJson.keyPoints, 20),
    entities: toStringArray(parsedJson.entities, 25),
    tags: toStringArray(parsedJson.tags, 12),
    metadata: {
      isScanned: false,
      pageCount,
      extractedCharacters: cleanText.length,
    },
  }
}
