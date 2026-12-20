import { chatCompletion, estimateTokens, transcribeAudio } from '../../config/ai.js'
import { env } from '../../config/environment.js'
import {
  deleteObject,
  getPresignedDownloadUrl,
  uploadObject,
} from '../../config/storage.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import { assertWorkspaceMember, requireUserId } from '../../shared/auth/accessControl.js'
import { generateSecureId } from '../../utils/opaqueId.js'
import { AiModel } from '../ai/ai.model.js'
import { NotificationService } from '../notifications/notification.service.js'
import { AiConfigService } from '../settings/aiConfig.service.js'
import { MeetingModel, type MeetingRecordingRecord } from './meeting.model.js'
import type {
  GenerateMeetingSummaryInput,
  MeetingDto,
  MeetingRecordingDto,
  MeetingSummaryData,
} from './meeting.types.js'

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1].trim() : trimmed
  const first = candidate.indexOf('{')
  const last = candidate.lastIndexOf('}')
  if (first < 0 || last <= first) return null
  try {
    const parsed = JSON.parse(candidate.slice(first, last + 1))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

function formatSummaryMarkdown(title: string, data: MeetingSummaryData): string {
  const lines: string[] = [
    `## Meeting Summary: ${title}`,
    '',
    `> **Detected Language:** ${data.detectedLanguage}  |  **Summary Language:** ${data.outputLanguage}`,
    '',
    '### Executive Summary',
    data.executiveSummary,
    '',
  ]
  const section = (heading: string, items: string[]) => {
    if (items.length === 0) return
    lines.push(`### ${heading}`, ...items.map((i) => `- ${i}`), '')
  }
  section('Key Topics Discussed', data.keyTopics)
  section('Decisions Made', data.decisions)
  section(
    'Action Items',
    data.actionItems.map((a) => {
      const owner = a.owner ? ` — **${a.owner}**` : ''
      const prio = a.priority ? ` \`[${a.priority.toUpperCase()}]\`` : ''
      return `[ ] ${a.task}${owner}${prio}`
    })
  )
  section('Open Questions & Follow-ups', data.openQuestions)
  return lines.join('\n').trim()
}

async function summarizeTranscript(params: {
  meeting: MeetingDto
  transcript: string
  userId: string
  outputLanguage?: string
  configId?: string | null
}): Promise<{ summaryData: MeetingSummaryData; summaryMarkdown: string }> {
  const customConfig = await AiConfigService.resolveRuntimeConfig(
    params.userId,
    params.configId
  )
  AiConfigService.assertModelAvailable(customConfig)

  const targetLang = params.outputLanguage?.trim()
    ? `Write ALL summary fields (executiveSummary, keyTopics, decisions, actionItems, openQuestions) in "${params.outputLanguage.trim()}" regardless of the transcript language.`
    : 'No matter what language(s) were spoken in the meeting (Urdu, Arabic, Hindi, German, French, Chinese, Spanish, mixed, etc.), you MUST write ALL summary fields (executiveSummary, keyTopics, decisions, actionItems, openQuestions) in clear, natural English by default, and set "outputLanguage" to "English".'

  const systemPrompt = [
    'You are an expert multilingual AI meeting analyst for Intelli Docs.',
    'You understand meetings in ANY language (English, Urdu, Hindi, Arabic, Spanish, French, German, Chinese, Turkish, etc.) including mixed/code-switched speech.',
    targetLang,
    '',
    'Respond ONLY with a valid JSON object (no commentary) matching this schema:',
    '{',
    '  "detectedLanguage": "string",',
    '  "outputLanguage": "string",',
    '  "executiveSummary": "2-4 sentence overview of what was handled and concluded",',
    '  "keyTopics": ["..."],',
    '  "decisions": ["..."],',
    '  "actionItems": [{ "task": "...", "owner": "person or Unassigned", "priority": "high|medium|low" }],',
    '  "openQuestions": ["..."]',
    '}',
  ].join('\n')
  const userPrompt = `Meeting Title: ${params.meeting.title}\n\nFull Transcript:\n${params.transcript.slice(0, 45000)}`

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
  const str = (v: unknown, fallback: string) =>
    typeof v === 'string' && v.trim() ? v.trim() : fallback
  const strList = (v: unknown) =>
    Array.isArray(v) ? v.map(String).filter(Boolean) : []

  const summaryData: MeetingSummaryData = {
    detectedLanguage: str(parsed?.detectedLanguage, 'Auto-detected'),
    outputLanguage: str(
      parsed?.outputLanguage,
      params.outputLanguage?.trim() || 'English'
    ),
    executiveSummary: str(
      parsed?.executiveSummary,
      completion.content.slice(0, 1500)
    ),
    keyTopics: strList(parsed?.keyTopics),
    decisions: strList(parsed?.decisions),
    actionItems: Array.isArray(parsed?.actionItems)
      ? parsed.actionItems
          .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
          .map((i) => {
            const priority: 'high' | 'medium' | 'low' =
              i.priority === 'high' || i.priority === 'low' ? i.priority : 'medium'
            return {
              task: String(i.task || '').trim(),
              owner: i.owner ? String(i.owner).trim() : undefined,
              priority,
            }
          })
          .filter((i) => Boolean(i.task))
      : [],
    openQuestions: strList(parsed?.openQuestions),
  }
  return {
    summaryData,
    summaryMarkdown: formatSummaryMarkdown(params.meeting.title, summaryData),
  }
}

async function toDto(rec: MeetingRecordingRecord): Promise<MeetingRecordingDto> {
  const { storageBucket, storageKey, ...dto } = rec
  let downloadUrl: string | undefined
  if (storageKey) {
    downloadUrl = await getPresignedDownloadUrl(
      storageKey,
      3600,
      storageBucket || env.storageBucket
    ).catch(() => undefined)
  }
  return downloadUrl ? { ...dto, downloadUrl } : dto
}

/** Only people who attended the meeting (and still belong to the workspace) may see recordings. */
async function assertRecordingAccess(
  meeting: MeetingDto,
  userId: string
): Promise<void> {
  await assertWorkspaceMember(meeting.workspaceId, userId)
  const attended = await MeetingModel.isAttendee(meeting.id, userId)
  if (!attended) {
    throw new HttpError(
      403,
      'Only people who attended this meeting can access its recordings.'
    )
  }
}

async function processRecording(params: {
  recordingId: string
  meeting: MeetingDto
  buffer: Buffer
  filename: string
  mimeType: string
  userId: string
  userName: string
  outputLanguage?: string
  configId?: string | null
}): Promise<void> {
  const { recordingId, meeting } = params
  try {
    await MeetingModel.setSummaryStatus(meeting.id, 'processing')
    const customConfig = await AiConfigService.resolveRuntimeConfig(
      params.userId,
      params.configId
    )
    const transcription = await transcribeAudio({
      buffer: params.buffer,
      filename: params.filename,
      mimeType: params.mimeType,
      customConfig,
    })
    const transcript = (transcription.transcript || '').trim()
    const hasSpeech =
      Boolean(transcript) &&
      !transcript.toLowerCase().includes('[no spoken speech detected]')

    let summaryData: MeetingSummaryData
    let summaryMarkdown: string
    if (!hasSpeech) {
      summaryData = {
        detectedLanguage: 'No speech detected',
        outputLanguage: params.outputLanguage?.trim() || 'English',
        executiveSummary:
          'No spoken speech was detected in this recording. Check that your microphone was unmuted during the meeting.',
        keyTopics: [],
        decisions: [],
        actionItems: [],
        openQuestions: [],
      }
      summaryMarkdown = formatSummaryMarkdown(meeting.title, summaryData)
    } else {
      const result = await summarizeTranscript({
        meeting,
        transcript,
        userId: params.userId,
        outputLanguage: params.outputLanguage,
        configId: params.configId,
      })
      summaryData = result.summaryData
      summaryMarkdown = result.summaryMarkdown
    }

    await MeetingModel.saveRecordingResult(recordingId, {
      transcript: transcript || '[No spoken speech detected]',
      detectedLanguage: summaryData.detectedLanguage,
      summaryMarkdown,
      summaryData,
    })
    await MeetingModel.saveLatestSummary(meeting.id, {
      detectedLanguage: summaryData.detectedLanguage,
      summaryMarkdown,
      summaryData,
    })

    const attendees = await MeetingModel.findAttendeeIds(meeting.id)
    await NotificationService.notifyUsers({
      recipientUserIds: attendees,
      actorUserId: params.userId,
      actorName: params.userName,
      workspaceId: meeting.workspaceId,
      entityType: 'meeting',
      entityId: meeting.id,
      eventType: 'meeting.summary_ready',
      title: `Meeting summary ready: ${meeting.title}`,
      message: `The recording and AI summary (${summaryData.detectedLanguage}) are ready to view.`,
      metadata: { meetingId: meeting.id, meetingRef: meeting.ref, recordingId },
      includeActor: true,
    }).catch(() => {})
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI processing failed'
    await MeetingModel.setRecordingStatus(recordingId, 'failed', message).catch(
      () => {}
    )
    await MeetingModel.setSummaryStatus(meeting.id, 'failed').catch(() => {})
    console.warn(`[MeetingRecording] Processing failed for ${recordingId}:`, message)
  }
}

export const MeetingRecordingService = {
  /** Recordings visible to the user; returns [] when the user did not attend. */
  async listForAttendee(
    meeting: MeetingDto,
    userId: string
  ): Promise<{ canAccess: boolean; recordings: MeetingRecordingDto[] }> {
    const isMember = await MeetingModel.isWorkspaceMember(meeting.workspaceId, userId)
    const attended = isMember && (await MeetingModel.isAttendee(meeting.id, userId))
    if (!attended) return { canAccess: false, recordings: [] }
    const records = await MeetingModel.listRecordings(meeting.id)
    return { canAccess: true, recordings: await Promise.all(records.map(toDto)) }
  },

  async list(meetingId: string, actingUserId?: string): Promise<MeetingRecordingDto[]> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    await assertRecordingAccess(meeting, uid)
    const records = await MeetingModel.listRecordings(meeting.id)
    return Promise.all(records.map(toDto))
  },

  /**
   * Stores the audio in object storage, creates a meeting_recordings row, then transcribes
   * and summarizes in the background so the caller (leaving the meeting) is not blocked.
   */
  async upload(params: {
    meetingId: string
    file?: { buffer: Buffer; originalname: string; mimetype: string }
    durationSeconds?: number
    outputLanguage?: string
    configId?: string | null
    actingUserId?: string
    actingUserName?: string
  }): Promise<MeetingRecordingDto> {
    const uid = requireUserId(params.actingUserId)
    const meeting = await MeetingModel.findById(params.meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    await assertWorkspaceMember(meeting.workspaceId, uid)

    // Strictly only the meeting creator can start/save recordings
    if (meeting.host.id !== uid) {
      throw new HttpError(
        403,
        'Only the creator of this meeting can start and save recordings.'
      )
    }

    if (!params.file?.buffer || params.file.buffer.byteLength === 0) {
      throw new HttpError(400, 'Please provide a meeting audio recording file.')
    }

    const recordingId = generateSecureId('rec')
    const mimeType = params.file.mimetype || 'audio/webm'
    const safeName = (params.file.originalname || 'meeting-audio.webm').replace(
      /[^a-zA-Z0-9._-]/g,
      '_'
    )
    const storageKey = `workspaces/${meeting.workspaceId}/meetings/${meeting.id}/${recordingId}-${safeName}`

    let savedBucket: string | null = null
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
    } catch (err) {
      console.warn(
        '[MeetingRecording] Audio storage upload failed:',
        err instanceof Error ? err.message : err
      )
    }

    const record = await MeetingModel.createRecording({
      id: recordingId,
      meetingId: meeting.id,
      workspaceId: meeting.workspaceId,
      recordedBy: uid,
      storageBucket: savedBucket,
      storageKey: savedKey,
      mimeType,
      sizeBytes: params.file.buffer.byteLength,
      durationSeconds: Math.max(0, Math.round(params.durationSeconds || 0)),
    })

    const buffer = params.file.buffer
    setImmediate(() => {
      void processRecording({
        recordingId,
        meeting,
        buffer,
        filename: safeName,
        mimeType,
        userId: uid,
        userName: params.actingUserName || 'Meeting AI',
        outputLanguage: params.outputLanguage,
        configId: params.configId,
      })
    })

    return toDto({
      ...record,
      recordedByName: params.actingUserName || record.recordedByName,
    })
  },

  /** Re-runs (or translates) the AI summary of one recording from its saved transcript. */
  async regenerateSummary(
    meetingId: string,
    recordingId: string,
    input: GenerateMeetingSummaryInput,
    actingUserId?: string
  ): Promise<MeetingRecordingDto> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    await assertRecordingAccess(meeting, uid)

    const rec = await MeetingModel.findRecording(recordingId)
    if (!rec || rec.meetingId !== meeting.id) {
      throw new HttpError(404, 'Recording not found')
    }
    if (!rec.transcript?.trim()) {
      throw new HttpError(400, 'This recording has no transcript yet.')
    }

    await MeetingModel.setRecordingStatus(rec.id, 'processing')
    try {
      const { summaryData, summaryMarkdown } = await summarizeTranscript({
        meeting,
        transcript: rec.transcript,
        userId: uid,
        outputLanguage: input.outputLanguage,
        configId: input.configId,
      })
      await MeetingModel.saveRecordingResult(rec.id, {
        transcript: rec.transcript,
        detectedLanguage: summaryData.detectedLanguage,
        summaryMarkdown,
        summaryData,
      })
      await MeetingModel.saveLatestSummary(meeting.id, {
        detectedLanguage: summaryData.detectedLanguage,
        summaryMarkdown,
        summaryData,
      })
    } catch (err) {
      await MeetingModel.setRecordingStatus(
        rec.id,
        'failed',
        err instanceof Error ? err.message : 'AI processing failed'
      ).catch(() => {})
      throw err
    }
    const updated = (await MeetingModel.findRecording(rec.id))!
    return toDto(updated)
  },

  async deleteRecording(
    meetingId: string,
    recordingId: string,
    actingUserId?: string
  ): Promise<{ success: boolean; id: string }> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    await assertRecordingAccess(meeting, uid)

    const rec = await MeetingModel.findRecording(recordingId)
    if (!rec || rec.meetingId !== meeting.id) {
      throw new HttpError(404, 'Recording not found')
    }

    const deleted = await MeetingModel.deleteRecording(recordingId)
    if (deleted?.storageKey) {
      await deleteObject(
        deleted.storageKey,
        deleted.storageBucket || env.storageBucket
      ).catch(() => {})
    }
    return { success: true, id: recordingId }
  },
}
