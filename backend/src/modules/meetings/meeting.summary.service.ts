import { chatCompletion, estimateTokens, transcribeAudio } from '../../config/ai.js'
import { env } from '../../config/environment.js'
import { cache } from '../../config/redis.js'
import { uploadObject } from '../../config/storage.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import { requireUserId } from '../../shared/auth/accessControl.js'
import { extractExtension } from '../../utils/fileTypes.js'
import { generateSecureId } from '../../utils/opaqueId.js'
import { AiAnalysisModel } from '../ai/ai.analysis.model.js'
import { AiModel } from '../ai/ai.model.js'
import { FileModel } from '../files/file.model.js'
import { NotificationService } from '../notifications/notification.service.js'
import { AiConfigService } from '../settings/aiConfig.service.js'
import { MeetingModel } from './meeting.model.js'
import { assertMeetingAccess } from './meeting.service.js'
import type {
  GenerateMeetingSummaryInput,
  MeetingDto,
  MeetingSummaryData,
} from './meeting.types.js'

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1].trim() : trimmed
  const firstBrace = candidate.indexOf('{')
  const lastBrace = candidate.lastIndexOf('}')
  if (firstBrace < 0 || lastBrace <= firstBrace) return null
  try {
    const parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

function formatSummaryMarkdown(
  meetingTitle: string,
  data: MeetingSummaryData
): string {
  const lines: string[] = [
    `## Meeting Summary: ${meetingTitle}`,
    '',
    `> **Detected Language:** ${data.detectedLanguage}  |  **Summary Language:** ${data.outputLanguage}`,
    '',
    '### Executive Summary',
    data.executiveSummary,
    '',
  ]

  if (data.keyTopics.length > 0) {
    lines.push('### Key Topics Discussed')
    for (const topic of data.keyTopics) {
      lines.push(`- ${topic}`)
    }
    lines.push('')
  }

  if (data.decisions.length > 0) {
    lines.push('### Decisions Made')
    for (const d of data.decisions) {
      lines.push(`- ${d}`)
    }
    lines.push('')
  }

  if (data.actionItems.length > 0) {
    lines.push('### Action Items')
    for (const item of data.actionItems) {
      const owner = item.owner ? ` — **${item.owner}**` : ''
      const prio = item.priority ? ` \`[${item.priority.toUpperCase()}]\`` : ''
      lines.push(`- [ ] ${item.task}${owner}${prio}`)
    }
    lines.push('')
  }

  if (data.openQuestions.length > 0) {
    lines.push('### Open Questions & Follow-ups')
    for (const q of data.openQuestions) {
      lines.push(`- ${q}`)
    }
    lines.push('')
  }

  return lines.join('\n').trim()
}

function buildMultilingualSummaryPrompts(params: {
  meetingTitle: string
  transcript: string
  outputLanguage?: string
}) {
  const targetLangInstruction = params.outputLanguage?.trim()
    ? `Write ALL summary fields in "${params.outputLanguage.trim()}" regardless of the transcript's original language.`
    : 'Automatically detect the primary language spoken in the meeting. Write the summary in clear, natural English (or if the meeting is entirely in one non-English language like Urdu, Arabic, Hindi, Spanish, French, etc., you may include key native terms where helpful while keeping the structured summary crystal clear and readable).'

  const systemPrompt = [
    'You are an expert multilingual AI meeting analyst for Intelli Docs.',
    'You accurately understand meetings conducted in ANY language — including English, Urdu, Hindi, Arabic, Spanish, French, German, Chinese, Japanese, Turkish, Portuguese, or mixed/code-switched conversations (e.g., Urdu + English, Hinglish, Spanglish).',
    targetLangInstruction,
    '',
    'Respond ONLY with a valid JSON object matching this exact schema (no extra commentary outside JSON):',
    '{',
    '  "detectedLanguage": "string (e.g. Urdu / English, English, Arabic, Spanish)",',
    '  "outputLanguage": "string (language the summary is written in)",',
    '  "executiveSummary": "2-4 sentence clear overview of what was handled and concluded in this meeting",',
    '  "keyTopics": ["topic 1", "topic 2"],',
    '  "decisions": ["concrete decision 1", "decision 2"],',
    '  "actionItems": [',
    '    { "task": "clear actionable task", "owner": "person name or Unassigned", "priority": "high" | "medium" | "low" }',
    '  ],',
    '  "openQuestions": ["unresolved question or follow-up"]',
    '}',
  ].join('\n')

  const userPrompt = [
    `Meeting Title: ${params.meetingTitle}`,
    '',
    'Full Transcript:',
    params.transcript.slice(0, 45000),
  ].join('\n')

  return { systemPrompt, userPrompt }
}

async function summarizeTranscriptWithLlm(params: {
  meeting: MeetingDto
  transcript: string
  userId: string
  outputLanguage?: string
  configId?: string | null
}): Promise<{
  summaryData: MeetingSummaryData
  summaryMarkdown: string
  provider: string
  model: string
  latencyMs: number
}> {
  const customConfig = await AiConfigService.resolveRuntimeConfig(
    params.userId,
    params.configId
  )
  AiConfigService.assertModelAvailable(customConfig)

  const { systemPrompt, userPrompt } = buildMultilingualSummaryPrompts({
    meetingTitle: params.meeting.title,
    transcript: params.transcript,
    outputLanguage: params.outputLanguage,
  })

  const completion = await chatCompletion({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.2,
    customConfig,
  })

  await AiModel.logUsage({
    userId: params.userId,
    workspaceId: params.meeting.workspaceId,
    provider: completion.provider,
    model: completion.model,
    promptTokens: completion.usage?.promptTokens ?? estimateTokens(userPrompt),
    completionTokens:
      completion.usage?.completionTokens ?? estimateTokens(completion.content),
    latencyMs: completion.latencyMs,
    status: 'ok',
    configId: customConfig?.id ?? null,
    estimated: !completion.usage,
  }).catch(() => {})

  const parsed = extractJsonObject(completion.content)
  const summaryData: MeetingSummaryData = {
    detectedLanguage:
      typeof parsed?.detectedLanguage === 'string' && parsed.detectedLanguage.trim()
        ? parsed.detectedLanguage.trim()
        : 'Auto-detected',
    outputLanguage:
      typeof parsed?.outputLanguage === 'string' && parsed.outputLanguage.trim()
        ? parsed.outputLanguage.trim()
        : params.outputLanguage?.trim() || 'English',
    executiveSummary:
      typeof parsed?.executiveSummary === 'string' && parsed.executiveSummary.trim()
        ? parsed.executiveSummary.trim()
        : completion.content.slice(0, 1500),
    keyTopics: Array.isArray(parsed?.keyTopics)
      ? parsed.keyTopics.map(String).filter(Boolean)
      : [],
    decisions: Array.isArray(parsed?.decisions)
      ? parsed.decisions.map(String).filter(Boolean)
      : [],
    actionItems: Array.isArray(parsed?.actionItems)
      ? parsed.actionItems
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => {
            const priority: 'high' | 'medium' | 'low' =
              item.priority === 'high' ||
              item.priority === 'medium' ||
              item.priority === 'low'
                ? item.priority
                : 'medium'
            return {
              task: String(item.task || '').trim(),
              owner: item.owner ? String(item.owner).trim() : undefined,
              priority,
            }
          })
          .filter((item) => Boolean(item.task))
      : [],
    openQuestions: Array.isArray(parsed?.openQuestions)
      ? parsed.openQuestions.map(String).filter(Boolean)
      : [],
  }

  const summaryMarkdown = formatSummaryMarkdown(params.meeting.title, summaryData)
  return {
    summaryData,
    summaryMarkdown,
    provider: completion.provider,
    model: completion.model,
    latencyMs: completion.latencyMs,
  }
}

/**
 * Saves the recorded meeting audio + AI summary as a Content Detail item
 * inside every workspace member participant's private "Only Me" folder.
 * Outside/guest participants are intentionally excluded.
 */
async function saveRecordingToWorkspaceParticipantsOnlyMe(params: {
  meeting: MeetingDto
  storageBucket: string
  storageKey: string
  sizeBytes: number
  mimeType: string
  extension: string
  transcript: string
  summaryData: MeetingSummaryData
  summaryMarkdown: string
  provider: string
  model: string
  latencyMs: number
}): Promise<void> {
  const workspaceParticipantIds = await MeetingModel.listWorkspaceParticipantIds(
    params.meeting.id,
    params.meeting.workspaceId
  )
  if (workspaceParticipantIds.length === 0) return

  const tags = Array.from(
    new Set(
      ['meeting', 'recording', params.summaryData.detectedLanguage]
        .map((t) => t.trim())
        .filter(Boolean)
    )
  )

  for (const participantId of workspaceParticipantIds) {
    try {
      const onlyMeFolderId = await MeetingModel.findOrCreateOnlyMeFolder(
        params.meeting.workspaceId,
        participantId
      )
      const uniqueName = await MeetingModel.resolveUniqueDocumentName(
        onlyMeFolderId,
        params.meeting.title,
        params.extension
      )
      const docId = generateSecureId('doc')

      await FileModel.insert({
        id: docId,
        workspaceId: params.meeting.workspaceId,
        folderId: onlyMeFolderId,
        name: uniqueName,
        extension: params.extension,
        fileCategory: 'audio',
        sizeBytes: params.sizeBytes,
        mimeType: params.mimeType,
        storageBucket: params.storageBucket,
        storageKey: params.storageKey,
        summary: params.summaryData.executiveSummary,
        tags,
        authorId: participantId,
        status: 'ready',
      })

      await AiAnalysisModel.saveCompletedAnalysis({
        documentId: docId,
        workspaceId: params.meeting.workspaceId,
        folderId: onlyMeFolderId,
        latencyMs: params.latencyMs,
        result: {
          pipelineType: 'audio',
          provider: params.provider,
          model: params.model,
          summary: params.summaryData.executiveSummary,
          explanation: params.summaryMarkdown,
          extractedText: `${params.summaryMarkdown}\n\n---\n\n### Original Transcript\n${params.transcript}`,
          ocrText: '',
          transcript: params.transcript,
          frameInsights: [],
          headings: [
            'Executive Summary',
            'Key Topics Discussed',
            'Decisions Made',
            'Action Items',
            'Open Questions',
          ],
          tables: [],
          keyPoints: [
            ...params.summaryData.keyTopics,
            ...params.summaryData.decisions,
          ],
          entities: params.summaryData.actionItems
            .map((a) => a.owner || '')
            .filter(Boolean),
          tags,
          metadata: {
            meetingId: params.meeting.id,
            meetingTitle: params.meeting.title,
            detectedLanguage: params.summaryData.detectedLanguage,
            outputLanguage: params.summaryData.outputLanguage,
            actionItems: params.summaryData.actionItems,
            decisions: params.summaryData.decisions,
            openQuestions: params.summaryData.openQuestions,
          },
        },
      })
    } catch (err) {
      console.warn(
        `[MeetingSummaryService] Failed saving recording to Only Me for user ${participantId}:`,
        err instanceof Error ? err.message : err
      )
    }
  }

  await cache.delByPrefix('folders:')
  await cache.delByPrefix('workspaces:')
  await cache.delByPrefix('storage:')
}

export const MeetingSummaryService = {
  /**
   * Accepts recorded/uploaded meeting audio (any language), stores it in object storage,
   * transcribes verbatim with Whisper/Gemini, generates a structured multilingual AI summary,
   * and saves the recording + AI summary to every workspace participant's "Only Me" folder.
   */
  async processAudioAndSummarize(params: {
    meetingId: string
    file?: { buffer: Buffer; originalname: string; mimetype: string }
    outputLanguage?: string
    configId?: string | null
    actingUserId?: string
    actingUserName?: string
  }): Promise<MeetingDto> {
    const uid = requireUserId(params.actingUserId)
    const meeting = await MeetingModel.findById(params.meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')

    const { isWorkspaceMember } = await assertMeetingAccess(meeting, uid)
    if (!isWorkspaceMember) {
      throw new HttpError(
        403,
        'Only workspace members can record and save meeting audio.'
      )
    }

    if (!params.file || !params.file.buffer || params.file.buffer.byteLength === 0) {
      throw new HttpError(400, 'Please provide a meeting audio recording file.')
    }

    await MeetingModel.setSummaryStatus(meeting.id, 'processing')

    try {
      const safeName = (params.file.originalname || 'meeting-audio.webm').replace(
        /[^a-zA-Z0-9._-]/g,
        '_'
      )
      const extension = extractExtension(safeName) || 'webm'
      const mimeType = params.file.mimetype || 'audio/webm'
      const storageKey = `workspaces/${meeting.workspaceId}/meetings/${meeting.id}/${Date.now()}-${safeName}`

      let savedBucket = env.storageBucket
      let savedKey: string | null = null
      try {
        const uploaded = await uploadObject({
          key: storageKey,
          body: params.file.buffer,
          contentType: mimeType,
          bucket: env.storageBucket,
        })
        savedBucket = uploaded.bucket
        savedKey = uploaded.key
      } catch (storageErr) {
        console.warn(
          '[MeetingSummaryService] Audio object storage upload skipped:',
          storageErr instanceof Error ? storageErr.message : storageErr
        )
      }

      const customConfig = await AiConfigService.resolveRuntimeConfig(
        uid,
        params.configId
      )

      const transcription = await transcribeAudio({
        buffer: params.file.buffer,
        filename: safeName,
        mimeType,
        customConfig,
      })

      const rawTranscript = (transcription.transcript || '').trim()
      const hasSpeech =
        Boolean(rawTranscript) &&
        !rawTranscript.toLowerCase().includes('[no spoken speech detected]')

      let summaryData: MeetingSummaryData
      let summaryMarkdown: string
      let provider: string = transcription.provider
      let model: string = transcription.model
      let latencyMs = transcription.latencyMs

      if (!hasSpeech) {
        summaryData = {
          detectedLanguage: 'No speech detected',
          outputLanguage: params.outputLanguage?.trim() || 'English',
          executiveSummary:
            'No spoken speech was detected in the captured meeting audio. Make sure your microphone is unmuted while recording.',
          keyTopics: [],
          decisions: [],
          actionItems: [],
          openQuestions: [],
        }
        summaryMarkdown = formatSummaryMarkdown(meeting.title, summaryData)
      } else {
        const summarized = await summarizeTranscriptWithLlm({
          meeting,
          transcript: rawTranscript,
          userId: uid,
          outputLanguage: params.outputLanguage,
          configId: params.configId,
        })
        summaryData = summarized.summaryData
        summaryMarkdown = summarized.summaryMarkdown
        provider = summarized.provider
        model = summarized.model
        latencyMs = summarized.latencyMs
      }

      await MeetingModel.saveSummary(meeting.id, {
        transcript: rawTranscript || '[No spoken speech detected]',
        detectedLanguage: summaryData.detectedLanguage,
        summaryMarkdown,
        summaryData,
        audioStorageKey: savedKey,
      })

      // Save audio + AI summary to every workspace member participant's "Only Me" folder
      // (Outside guest users do NOT receive the saved recording)
      if (savedKey) {
        await saveRecordingToWorkspaceParticipantsOnlyMe({
          meeting,
          storageBucket: savedBucket,
          storageKey: savedKey,
          sizeBytes: params.file.buffer.byteLength,
          mimeType,
          extension,
          transcript: rawTranscript || '[No spoken speech detected]',
          summaryData,
          summaryMarkdown,
          provider,
          model,
          latencyMs,
        })
      }

      const workspaceParticipantIds = await MeetingModel.listWorkspaceParticipantIds(
        meeting.id,
        meeting.workspaceId
      )
      if (workspaceParticipantIds.length > 0) {
        await NotificationService.notifyUsers({
          recipientUserIds: workspaceParticipantIds,
          actorUserId: uid,
          actorName: params.actingUserName || 'Meeting AI',
          workspaceId: meeting.workspaceId,
          entityType: 'meeting',
          entityId: meeting.id,
          eventType: 'meeting.summary_ready',
          title: `Recording & AI Summary saved: ${meeting.title}`,
          message: `Saved to your "Only Me" folder (${summaryData.detectedLanguage}).`,
          metadata: {
            meetingId: meeting.id,
            detectedLanguage: summaryData.detectedLanguage,
          },
          includeActor: true,
        }).catch(() => {})
      }

      const updated = (await MeetingModel.findById(meeting.id))!
      const savedRecording = await MeetingModel.findSavedRecordingForUser(
        meeting.id,
        uid
      ).catch(() => null)
      return {
        ...updated,
        currentUserIsWorkspaceMember: true,
        savedRecording,
      }
    } catch (err) {
      await MeetingModel.setSummaryStatus(meeting.id, 'failed').catch(() => {})
      throw err
    }
  },

  /**
   * Regenerates or translates the AI summary from an already-saved meeting transcript.
   */
  async regenerateFromTranscript(
    meetingId: string,
    input: GenerateMeetingSummaryInput,
    actingUserId?: string
  ): Promise<MeetingDto> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    const { isWorkspaceMember } = await assertMeetingAccess(meeting, uid)

    if (!meeting.transcript?.trim()) {
      throw new HttpError(
        400,
        'No transcript is available for this meeting yet. Record or upload meeting audio first.'
      )
    }

    await MeetingModel.setSummaryStatus(meeting.id, 'processing')
    try {
      const { summaryData, summaryMarkdown } = await summarizeTranscriptWithLlm({
        meeting,
        transcript: meeting.transcript,
        userId: uid,
        outputLanguage: input.outputLanguage,
        configId: input.configId,
      })

      await MeetingModel.saveSummary(meeting.id, {
        transcript: meeting.transcript,
        detectedLanguage: summaryData.detectedLanguage,
        summaryMarkdown,
        summaryData,
      })

      const updated = (await MeetingModel.findById(meeting.id))!
      const savedRecording = isWorkspaceMember
        ? await MeetingModel.findSavedRecordingForUser(meeting.id, uid).catch(() => null)
        : null
      return {
        ...updated,
        currentUserIsWorkspaceMember: isWorkspaceMember,
        savedRecording,
      }
    } catch (err) {
      await MeetingModel.setSummaryStatus(meeting.id, 'failed').catch(() => {})
      throw err
    }
  },
}
