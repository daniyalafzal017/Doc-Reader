export type MeetingSummaryStatus = 'idle' | 'processing' | 'ready' | 'failed'
export type MeetingRecordingStatus = 'processing' | 'ready' | 'failed'

export interface MeetingActionItem {
  task: string
  owner?: string
  priority?: 'high' | 'medium' | 'low'
}

export interface MeetingSummaryData {
  detectedLanguage: string
  outputLanguage: string
  executiveSummary: string
  keyTopics: string[]
  decisions: string[]
  actionItems: MeetingActionItem[]
  openQuestions: string[]
}

export interface MeetingParticipant {
  userId: string
  userRef?: string
  name: string
  email: string
  avatar: string
  role: 'host' | 'participant'
  isOnline: boolean
  isMuted?: boolean
  joinedAt?: string | null
  invitedAt?: string | null
}

export interface MeetingRecording {
  id: string
  meetingId: string
  recordedById: string | null
  recordedByName: string
  status: MeetingRecordingStatus
  mimeType: string
  sizeBytes: number
  durationSeconds: number
  detectedLanguage: string | null
  summaryMarkdown: string | null
  summaryData: MeetingSummaryData | null
  transcript: string | null
  errorMessage: string | null
  createdAt: string
  downloadUrl?: string
}

export interface MeetingSession {
  id: string
  ref?: string
  workspaceId: string
  workspaceRef?: string
  title: string
  roomUri: string
  livekitRoomName?: string
  isLive: boolean
  endedAt?: string | null
  host: {
    id: string
    ref?: string
    name: string
    avatar: string
  }
  participantsCount: number
  createdAt?: string
  summaryStatus?: MeetingSummaryStatus
  detectedLanguage?: string | null
  summaryMarkdown?: string | null
  summaryData?: MeetingSummaryData | null
  summaryUpdatedAt?: string | null
  livekitConfigured?: boolean
  recordingsCount?: number
  recordings?: MeetingRecording[]
  canAccessRecordings?: boolean
}

export interface MeetingJoinToken {
  token: string
  serverUrl: string
  roomName: string
  participantIdentity: string
  participantName: string
  isHost: boolean
  livekitConfigured: boolean
}

export interface CreateMeetingPayload {
  workspaceId: string
  title: string
  invitedUserIds?: string[]
  invitedEmails?: string[]
  addToWorkspace?: boolean
}

export interface MeetingLiveChatMessage {
  id: string
  senderIdentity: string
  senderName: string
  text: string
  timestamp: number
  isLocal?: boolean
}

/** Returned (HTTP 409) when invitees are not yet members of the meeting's workspace. */
export interface NotInWorkspaceUser {
  userId: string
  name: string
  email: string
}

export function getNotInWorkspaceUsers(err: unknown): NotInWorkspaceUser[] | null {
  const details = (err as { details?: { code?: string; users?: NotInWorkspaceUser[] } })
    ?.details
  if (details?.code === 'NOT_IN_WORKSPACE' && Array.isArray(details.users)) {
    return details.users
  }
  return null
}
