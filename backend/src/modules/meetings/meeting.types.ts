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

export interface MeetingParticipantDto {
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

export interface MeetingRecordingDto {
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

export interface MeetingDto {
  id: string
  ref?: string
  workspaceId: string
  workspaceRef?: string
  title: string
  roomUri: string
  livekitRoomName: string
  isLive: boolean
  participantsCount: number
  createdAt: string
  endedAt?: string | null
  host: {
    id: string
    ref?: string
    name: string
    avatar: string
  }
  summaryStatus: MeetingSummaryStatus
  detectedLanguage?: string | null
  summaryMarkdown?: string | null
  summaryData?: MeetingSummaryData | null
  summaryUpdatedAt?: string | null
  livekitConfigured?: boolean
  recordingsCount?: number
  /** Only present for people who attended the meeting. */
  recordings?: MeetingRecordingDto[]
  canAccessRecordings?: boolean
}

export interface MeetingJoinTokenDto {
  token: string
  serverUrl: string
  roomName: string
  participantIdentity: string
  participantName: string
  isHost: boolean
  livekitConfigured: boolean
}

export interface CreateMeetingInput {
  workspaceId?: string
  title?: string
  invitedUserIds?: string[]
  invitedEmails?: string[]
  addToWorkspace?: boolean
}

export interface InviteMeetingParticipantsInput {
  userIds?: string[]
  emails?: string[]
  addToWorkspace?: boolean
}

export interface GenerateMeetingSummaryInput {
  outputLanguage?: string
  configId?: string | null
}
