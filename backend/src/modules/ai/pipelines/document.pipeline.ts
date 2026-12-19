import mammoth from 'mammoth'
import * as XLSX from 'xlsx'
import {
  langChainTextCompletion,
  type AiProviderId,
  type RuntimeAiConfig,
} from '../../../config/ai.js'
import type {
  AiPipelineType,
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

interface DocLlmJson {
  summary?: string
  explanation?: string
  headings?: string[]
  tables?: ExtractedTable[]
  keyPoints?: string[]
  entities?: string[]
  tags?: string[]
}

function parseCsvTables(text: string, title: string): ExtractedTable[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length === 0) return []
  const parseLine = (line: string) =>
    line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''))
  const headers = parseLine(lines[0])
  const rows = lines.slice(1, 51).map(parseLine)
  return [{ title, headers, rows }]
}

export async function runDocumentPipeline(params: {
  buffer: Buffer
  fileName: string
  extension: string
  fileCategory: string
  preferredProvider?: AiProviderId
  customConfig?: RuntimeAiConfig | null
  onProgress?: ProgressReporter
}): Promise<PipelineExtractionResult> {
  params.onProgress?.('extracting', 35, 'Extracting text and structured tables from document...')
  const ext = params.extension.toLowerCase().replace(/^\./, '')
  let extractedText = ''
  let parsedTables: ExtractedTable[] = []
  let pipelineType: AiPipelineType =
    params.fileCategory === 'spreadsheet'
      ? 'spreadsheet'
      : params.fileCategory === 'code'
        ? 'code'
        : params.fileCategory === 'document'
          ? 'document'
          : 'other'

  if (ext === 'docx') {
    const res = await mammoth.extractRawText({ buffer: params.buffer })
    extractedText = (res.value || '').trim()
    pipelineType = 'document'
  } else if (ext === 'xlsx' || ext === 'xls' || ext === 'ods') {
    pipelineType = 'spreadsheet'
    const workbook = XLSX.read(params.buffer, { type: 'buffer' })
    const sheetTexts: string[] = []
    for (const sheetName of workbook.SheetNames.slice(0, 8)) {
      const sheet = workbook.Sheets[sheetName]
      if (!sheet) continue
      const rows = XLSX.utils.sheet_to_json<string[]>(sheet, {
        header: 1,
        raw: false,
      })
      const cleanRows = rows
        .map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '').trim()) : []))
        .filter((r) => r.some(Boolean))
      if (cleanRows.length > 0) {
        parsedTables.push({
          title: sheetName,
          headers: cleanRows[0] || [],
          rows: cleanRows.slice(1, 51),
        })
      }
      const csv = XLSX.utils.sheet_to_csv(sheet)
      if (csv.trim()) {
        sheetTexts.push(`### Sheet: ${sheetName}\n${csv.trim()}`)
      }
    }
    extractedText = sheetTexts.join('\n\n')
  } else if (ext === 'csv') {
    extractedText = params.buffer.toString('utf-8').trim()
    parsedTables = parseCsvTables(extractedText, params.fileName)
    pipelineType = 'spreadsheet'
  } else {
    // Plain text, Markdown, JSON, YAML, code, RTF, HTML, etc.
    const rawUtf8 = params.buffer.toString('utf-8')
    const replacementCount = (rawUtf8.match(/\uFFFD/g) || []).length
    if (replacementCount > Math.max(20, rawUtf8.length * 0.15)) {
      extractedText = `Binary file "${params.fileName}" (.${ext}, ${params.buffer.byteLength} bytes).`
    } else {
      extractedText = rawUtf8.trim()
    }
  }

  if (!extractedText) {
    extractedText = `Empty or binary file "${params.fileName}" (${params.buffer.byteLength} bytes).`
  }

  params.onProgress?.('analyzing', 65, 'Analyzing document meaning, headings & key takeaways...')
  const llmRes = await langChainTextCompletion({
    systemTemplate:
      'You are an intelligent document explainer. Clearly explain what the document is actually about in plain English and extract structured insights. Return ONLY valid JSON.',
    userTemplate: [
      'Analyze the file "{fileName}" (.{extension}).',
      'Explain clearly what this document is actually about, its intent/purpose, headings/sections, any tables, key points, entities, and concise tags.',
      '',
      'Content:',
      '{content}',
      '',
      'Return strictly JSON:',
      '{{',
      '  "summary": "1-2 sentence executive summary",',
      '  "explanation": "Clear, insightful explanation of what this document is actually about and who/what it serves",',
      '  "headings": ["Section 1", "..."],',
      '  "tables": [{{"title": "...", "headers": ["..."], "rows": [["..."]]}}],',
      '  "keyPoints": ["Key takeaway 1", "..."],',
      '  "entities": ["Named entity, project, person, or term"],',
      '  "tags": ["lowercase-tag"]',
      '}}',
    ].join('\n'),
    variables: {
      fileName: params.fileName,
      extension: ext,
      content: truncateText(extractedText, 35000),
    },
    provider: params.preferredProvider,
    customConfig: params.customConfig,
    temperature: 0.2,
  })

  const parsedJson = parseLlmJson<DocLlmJson>(llmRes.content, {
    explanation: llmRes.content,
    summary: extractedText.slice(0, 240),
  })

  const finalTables =
    parsedTables.length > 0 ? parsedTables : normalizeTables(parsedJson.tables)

  return {
    pipelineType,
    provider: llmRes.provider,
    model: llmRes.model,
    summary:
      (parsedJson.summary || '').trim() || extractedText.slice(0, 240),
    explanation:
      (parsedJson.explanation || '').trim() ||
      `Document "${params.fileName}" analyzed successfully.`,
    extractedText: extractedText.slice(0, 120000),
    ocrText: '',
    transcript: '',
    frameInsights: [],
    headings: toStringArray(parsedJson.headings, 30),
    tables: finalTables,
    keyPoints: toStringArray(parsedJson.keyPoints, 20),
    entities: toStringArray(parsedJson.entities, 25),
    tags: toStringArray(parsedJson.tags, 12),
    metadata: {
      extension: ext,
      extractedCharacters: extractedText.length,
      tablesExtracted: finalTables.length,
    },
  }
}
