import {
  langChainTextCompletion,
  visionCompletion,
  type AiProviderId,
  type RuntimeAiConfig,
} from '../../../config/ai.js'
import type { PipelineExtractionResult, ProgressReporter } from '../ai.types.js'
import { parseLlmJson, toStringArray } from './jsonUtils.js'
import { runLocalOcr } from './ocr.helper.js'

interface ImageVisionJson {
  summary?: string
  explanation?: string
  ocrText?: string
  keyPoints?: string[]
  entities?: string[]
  tags?: string[]
}

export async function runImagePipeline(params: {
  buffer: Buffer
  fileName: string
  mimeType: string
  preferredProvider?: AiProviderId
  customConfig?: RuntimeAiConfig | null
  onProgress?: ProgressReporter
}): Promise<PipelineExtractionResult> {
  params.onProgress?.('ocr', 35, 'Running vision & OCR text extraction on image...')
  const mime = params.mimeType?.startsWith('image/') ? params.mimeType : 'image/png'
  const base64 = params.buffer.toString('base64')

  const systemPrompt =
    'You are an expert multimodal computer-vision and OCR analyst. Return ONLY valid JSON with no markdown commentary.'

  const prompt = [
    `Analyze the image "${params.fileName}".`,
    '1. Describe clearly what is visually inside the image (scenes, UI, charts, diagrams, objects, people, document layout).',
    '2. Extract ALL readable text verbatim (OCR) exactly as written.',
    'Return strictly a JSON object matching this shape:',
    '{',
    '  "summary": "1-2 sentence concise summary",',
    '  "explanation": "Clear explanation of what is in the image and its context",',
    '  "ocrText": "Exact verbatim text visible in the image (or empty string if none)",',
    '  "keyPoints": ["key observation or detail 1", "..."],',
    '  "entities": ["brand, person, ID, amount, or entity 1", "..."],',
    '  "tags": ["lowercase-tag-1", "..."]',
    '}',
  ].join('\n')

  let provider = 'gemini'
  let model = 'gemini-3.5-flash-lite'
  let parsed: ImageVisionJson = {}
  let visionSucceeded = false

  try {
    const res = await visionCompletion({
      images: [{ mimeType: mime, base64 }],
      systemPrompt,
      prompt,
      preferredProvider: params.preferredProvider,
      customConfig: params.customConfig,
    })
    provider = res.provider
    model = res.model
    parsed = parseLlmJson<ImageVisionJson>(res.content, {
      explanation: res.content,
      summary: res.content.slice(0, 240),
    })
    visionSucceeded = true
  } catch (err) {
    console.warn(
      '[ImagePipeline] Vision API failed, falling back to local Tesseract OCR:',
      err instanceof Error ? err.message : err
    )
  }

  let ocrText = (parsed.ocrText || '').trim()
  if (!ocrText) {
    params.onProgress?.('ocr', 60, 'Running local Tesseract OCR fallback...')
    const tesseractText = await runLocalOcr(params.buffer)
    if (tesseractText) {
      ocrText = tesseractText
    }
  }

  if (!visionSucceeded && ocrText) {
    params.onProgress?.('analyzing', 78, 'Synthesizing image explanation from OCR text...')
    try {
      const synth = await langChainTextCompletion({
        systemTemplate:
          'You analyze OCR text extracted from an uploaded image and return ONLY valid JSON.',
        userTemplate:
          'Image filename: {fileName}\nExtracted OCR Text:\n{ocrText}\n\nReturn JSON with keys: summary, explanation, keyPoints (array), entities (array), tags (array).',
        variables: { fileName: params.fileName, ocrText },
        provider: params.preferredProvider,
        customConfig: params.customConfig,
      })
      provider = synth.provider
      model = `${synth.model}+tesseract`
      const synthParsed = parseLlmJson<ImageVisionJson>(synth.content, {})
      parsed = { ...parsed, ...synthParsed, ocrText }
    } catch {
      parsed.summary = `Extracted OCR text from ${params.fileName}.`
      parsed.explanation = `OCR detected the following text in ${params.fileName}: ${ocrText.slice(0, 400)}`
    }
  }

  const explanation =
    (parsed.explanation || '').trim() ||
    (ocrText
      ? `Image "${params.fileName}" contains text: ${ocrText.slice(0, 300)}`
      : `Visual analysis completed for image "${params.fileName}".`)
  const summary =
    (parsed.summary || '').trim() || explanation.split('\n')[0].slice(0, 240)

  return {
    pipelineType: 'image',
    provider,
    model,
    summary,
    explanation,
    extractedText: ocrText,
    ocrText,
    transcript: '',
    frameInsights: [],
    headings: [],
    tables: [],
    keyPoints: toStringArray(parsed.keyPoints, 15),
    entities: toStringArray(parsed.entities, 20),
    tags: toStringArray(parsed.tags, 12),
    metadata: {
      mimeType: mime,
      sizeBytes: params.buffer.byteLength,
      visionSucceeded,
      ocrCharacterCount: ocrText.length,
    },
  }
}
