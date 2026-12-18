import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import ffmpegStatic from 'ffmpeg-static'
import {
  langChainTextCompletion,
  transcribeAudio,
  visionCompletion,
  type AiProviderId,
} from '../../../config/ai.js'
import { uploadObject } from '../../../config/storage.js'
import type {
  FrameInsight,
  PipelineExtractionResult,
  ProgressReporter,
} from '../ai.types.js'
import { parseLlmJson, toStringArray, truncateText } from './jsonUtils.js'

const execFileAsync = promisify(execFile)

function resolveFfmpegPath(): string {
  const bin = ffmpegStatic as unknown as string | null
  if (!bin) {
    throw new Error('ffmpeg-static binary path is unavailable on this platform.')
  }
  return bin
}

async function probeDurationSeconds(ffmpegBin: string, inputPath: string): Promise<number> {
  try {
    await execFileAsync(ffmpegBin, ['-i', inputPath])
  } catch (err: unknown) {
    // ffmpeg prints stream metadata and Duration to stderr and exits 1 when no output file is given
    const stderr = String((err as { stderr?: string })?.stderr || '')
    const match = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/)
    if (match) {
      return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])
    }
  }
  return 0
}

interface VisionFramesJson {
  frames?: Array<{
    frameNumber?: number
    description?: string
    detectedText?: string
  }>
  visualSummary?: string
}

interface VideoSummaryJson {
  summary?: string
  explanation?: string
  chapters?: string[]
  keyPoints?: string[]
  entities?: string[]
  tags?: string[]
}

export async function extractVideoFrameAtTimestamp(params: {
  buffer: Buffer
  fileName: string
  timestampSec: number
}): Promise<Buffer | null> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'intellidocs-frame-'))
  const ext = path.extname(params.fileName) || '.mp4'
  const inputPath = path.join(tmpDir, `input${ext}`)
  const outputPath = path.join(tmpDir, 'frame.jpg')

  try {
    const ffmpegBin = resolveFfmpegPath()
    await fs.writeFile(inputPath, params.buffer)

    const trySeekSeconds = Array.from(
      new Set([Math.max(0, Math.round(params.timestampSec || 0)), 0])
    )
    for (const sec of trySeekSeconds) {
      try {
        await execFileAsync(ffmpegBin, [
          '-y',
          '-ss',
          String(sec),
          '-i',
          inputPath,
          '-frames:v',
          '1',
          '-vf',
          "scale='min(768,iw)':-2",
          '-q:v',
          '3',
          outputPath,
        ])
        const outBuf = await fs.readFile(outputPath).catch(() => null)
        if (outBuf && outBuf.byteLength > 200) {
          return outBuf
        }
      } catch {
        // Retry fallback at 0s if target seek failed
      }
    }
    return null
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
  }
}

export async function runVideoOrAudioPipeline(params: {
  buffer: Buffer
  fileName: string
  mimeType: string
  isAudioOnly: boolean
  preferredProvider?: AiProviderId
  storageContext?: {
    workspaceId: string
    folderId: string
    documentId: string
  }
  onProgress?: ProgressReporter
}): Promise<PipelineExtractionResult> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'intellidocs-media-'))
  const ext = path.extname(params.fileName) || (params.isAudioOnly ? '.mp3' : '.mp4')
  const inputPath = path.join(tmpDir, `input${ext}`)

  try {
    await fs.writeFile(inputPath, params.buffer)

    let transcript = ''
    let transcribeProvider = ''
    let transcribeModel = ''
    let durationSec = 0
    const frameInsights: FrameInsight[] = []
    let visionProvider = ''
    let visionModel = ''

    if (params.isAudioOnly) {
      params.onProgress?.('extracting', 40, 'Transcribing spoken audio via Whisper...')
      if (params.buffer.byteLength <= 24 * 1024 * 1024) {
        try {
          const tRes = await transcribeAudio({
            buffer: params.buffer,
            filename: params.fileName,
            mimeType: params.mimeType || 'audio/mpeg',
          })
          transcript = tRes.transcript
          transcribeProvider = tRes.provider
          transcribeModel = tRes.model
        } catch (err) {
          console.warn(
            '[AudioPipeline] Transcription warning:',
            err instanceof Error ? err.message : err
          )
        }
      }
    } else {
      const ffmpegBin = resolveFfmpegPath()
      durationSec = await probeDurationSeconds(ffmpegBin, inputPath)

      // 1. Extract audio track (mono 16kHz MP3) and transcribe speech via Groq Whisper
      params.onProgress?.('extracting', 28, 'Extracting audio stream with FFmpeg...')
      const audioPath = path.join(tmpDir, 'extracted-audio.mp3')
      try {
        await execFileAsync(ffmpegBin, [
          '-y',
          '-i',
          inputPath,
          '-vn',
          '-ac',
          '1',
          '-ar',
          '16000',
          '-b:a',
          '48k',
          audioPath,
        ])
        const audioBuffer = await fs.readFile(audioPath)
        if (audioBuffer.byteLength > 256 && audioBuffer.byteLength <= 24 * 1024 * 1024) {
          params.onProgress?.('ocr', 45, 'Transcribing speech with Whisper...')
          const tRes = await transcribeAudio({
            buffer: audioBuffer,
            filename: 'extracted-audio.mp3',
            mimeType: 'audio/mpeg',
          })
          transcript = tRes.transcript
          transcribeProvider = tRes.provider
          transcribeModel = tRes.model
        }
      } catch (err) {
        // Video might have no audio stream (silent screen capture) - continue frame analysis
        console.warn(
          '[VideoPipeline] Audio extraction/transcription skipped:',
          err instanceof Error ? err.message : err
        )
      }

      // 2. Extract up to 5 evenly spaced keyframes and analyze via Vision LLM
      params.onProgress?.('analyzing', 62, 'Extracting & analyzing video keyframes...')
      const targetFrames = 5
      const safeDuration = durationSec > 0.5 ? durationSec : 5
      const fpsExpr = (targetFrames / safeDuration).toFixed(4)
      const framePattern = path.join(tmpDir, 'frame-%02d.jpg')

      try {
        await execFileAsync(ffmpegBin, [
          '-y',
          '-i',
          inputPath,
          '-vf',
          `fps=${fpsExpr},scale='min(768,iw)':-2`,
          '-frames:v',
          String(targetFrames),
          '-q:v',
          '3',
          framePattern,
        ])

        const files = (await fs.readdir(tmpDir))
          .filter((f) => f.startsWith('frame-') && f.endsWith('.jpg'))
          .sort()

        if (files.length > 0) {
          const safeWs = params.storageContext?.workspaceId.replace(/[^a-zA-Z0-9._-]/g, '_')
          const safeFolder = params.storageContext?.folderId.replace(/[^a-zA-Z0-9._-]/g, '_')
          const safeDoc = params.storageContext?.documentId.replace(/[^a-zA-Z0-9._-]/g, '_')

          const images = await Promise.all(
            files.map(async (f, idx) => {
              const buf = await fs.readFile(path.join(tmpDir, f))
              const approxSec =
                files.length === 1
                  ? 0
                  : Math.round((idx / files.length) * safeDuration)

              let frameStorageKey: string | undefined
              if (safeWs && safeFolder && safeDoc && buf.byteLength > 100) {
                const candidateKey = `ai-frames/${safeWs}/${safeFolder}/${safeDoc}/frame-${idx + 1}.jpg`
                const uploaded = await uploadObject({
                  key: candidateKey,
                  body: buf,
                  contentType: 'image/jpeg',
                }).catch(() => null)
                if (uploaded) {
                  frameStorageKey = uploaded.key
                }
              }

              return {
                mimeType: 'image/jpeg',
                base64: buf.toString('base64'),
                label: `Frame ${idx + 1} (approx ${approxSec}s)`,
                approxSec,
                frameStorageKey,
              }
            })
          )

          try {
            const vRes = await visionCompletion({
              images: images.map(({ mimeType, base64, label }) => ({
                mimeType,
                base64,
                label,
              })),
              preferredProvider: params.preferredProvider,
              systemPrompt:
                'You analyze sequential video keyframes. Return ONLY valid JSON.',
              prompt: [
                `Analyze these ${images.length} sequential frames from video "${params.fileName}".`,
                'Describe what happens visually in each frame and any on-screen text.',
                'Return strictly JSON:',
                '{',
                '  "frames": [{"frameNumber": 1, "description": "...", "detectedText": "..."}],',
                '  "visualSummary": "Overall description of the visual progression"',
                '}',
              ].join('\n'),
            })

            visionProvider = vRes.provider
            visionModel = vRes.model

            const parsedFrames = parseLlmJson<VisionFramesJson>(vRes.content, {
              visualSummary: vRes.content,
              frames: [],
            })

            if (Array.isArray(parsedFrames.frames) && parsedFrames.frames.length > 0) {
              parsedFrames.frames.forEach((item, idx) => {
                const frameMeta = images[idx] || images[images.length - 1]
                frameInsights.push({
                  timestampSec: frameMeta.approxSec,
                  description: (item.description || '').trim() || 'Visual frame captured.',
                  ...(item.detectedText ? { detectedText: item.detectedText.trim() } : {}),
                  ...(frameMeta.frameStorageKey
                    ? { frameStorageKey: frameMeta.frameStorageKey }
                    : {}),
                })
              })
            } else if (parsedFrames.visualSummary) {
              frameInsights.push({
                timestampSec: 0,
                description: parsedFrames.visualSummary.trim(),
                ...(images[0]?.frameStorageKey
                  ? { frameStorageKey: images[0].frameStorageKey }
                  : {}),
              })
            }
          } catch (visionErr) {
            // Preserve persisted keyframe keys even when Vision LLM hits quota
            images.forEach((frameMeta) => {
              frameInsights.push({
                timestampSec: frameMeta.approxSec,
                description: `Video keyframe captured at ${frameMeta.approxSec}s.`,
                ...(frameMeta.frameStorageKey
                  ? { frameStorageKey: frameMeta.frameStorageKey }
                  : {}),
              })
            })
            console.warn(
              '[VideoPipeline] Vision analysis skipped, kept extracted keyframes:',
              visionErr instanceof Error ? visionErr.message : visionErr
            )
          }
        }
      } catch (err) {
        console.warn(
          '[VideoPipeline] Frame extraction/vision warning:',
          err instanceof Error ? err.message : err
        )
      }
    }

    // 3. Synthesize complete summary from Transcript + Visual Frame Insights
    params.onProgress?.('analyzing', 78, 'Synthesizing full video transcript & visual summary...')
    const frameBlock = frameInsights
      .map(
        (f, i) =>
          `Frame ${i + 1} (@${f.timestampSec}s): ${f.description}${f.detectedText ? ` | Screen text: ${f.detectedText}` : ''}`
      )
      .join('\n')

    const llmRes = await langChainTextCompletion({
      systemTemplate:
        'You synthesize transcripts and visual frame observations into a clear video/audio summary. Return ONLY valid JSON.',
      userTemplate: [
        'Media File: "{fileName}" ({mediaType}, duration ~{durationSec}s)',
        '',
        'Speech Transcript:',
        '{transcript}',
        '',
        'Visual Frame Analysis:',
        '{frameBlock}',
        '',
        'Return strictly JSON:',
        '{{',
        '  "summary": "Executive summary of the full video/audio",',
        '  "explanation": "Detailed plain-English explanation combining spoken speech and visual content",',
        '  "chapters": ["Topic/Chapter 1", "..."],',
        '  "keyPoints": ["Key takeaway 1", "..."],',
        '  "entities": ["Named entity 1", "..."],',
        '  "tags": ["lowercase-tag"]',
        '}}',
      ].join('\n'),
      variables: {
        fileName: params.fileName,
        mediaType: params.isAudioOnly ? 'audio' : 'video',
        durationSec: String(Math.round(durationSec)),
        transcript: truncateText(
          transcript || '[No spoken audio transcript detected]',
          22000
        ),
        frameBlock: frameBlock || '[No visual frames extracted]',
      },
      provider: params.preferredProvider,
      temperature: 0.2,
    })

    const summaryJson = parseLlmJson<VideoSummaryJson>(llmRes.content, {
      explanation: llmRes.content,
      summary: llmRes.content.slice(0, 260),
    })

    const modelsUsed = Array.from(
      new Set([transcribeModel, visionModel, llmRes.model].filter(Boolean))
    ).join(' + ')

    const extractedText = [
      transcript ? `Transcript:\n${transcript}` : '',
      frameBlock ? `Visual Frames:\n${frameBlock}` : '',
    ]
      .filter(Boolean)
      .join('\n\n')

    return {
      pipelineType: params.isAudioOnly ? 'audio' : 'video',
      provider: transcribeProvider || visionProvider || llmRes.provider,
      model: modelsUsed || llmRes.model,
      summary:
        (summaryJson.summary || '').trim() ||
        `Summary completed for ${params.fileName}.`,
      explanation:
        (summaryJson.explanation || '').trim() ||
        `Processed ${params.isAudioOnly ? 'audio' : 'video'} "${params.fileName}".`,
      extractedText,
      ocrText: frameInsights
        .map((f) => f.detectedText)
        .filter(Boolean)
        .join('\n'),
      transcript,
      frameInsights,
      headings: toStringArray(summaryJson.chapters, 20),
      tables: [],
      keyPoints: toStringArray(summaryJson.keyPoints, 20),
      entities: toStringArray(summaryJson.entities, 25),
      tags: toStringArray(summaryJson.tags, 12),
      metadata: {
        durationSeconds: Math.round(durationSec),
        framesAnalyzed: frameInsights.length,
        hasTranscript: Boolean(transcript),
        transcribeProvider: transcribeProvider || null,
        visionProvider: visionProvider || null,
      },
    }
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {})
  }
}
