export type MeetingSummaryStatus = 'idle' | 'processing' | 'ready' | 'failed'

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
  isWorkspaceMember: boolean
  isOnline: boolean
  isMuted?: boolean
  joinedAt?: string | null
  invitedAt?: string | null
}

export interface MeetingSavedRecordingRef {
  documentId: string
  documentRef: string
  folderId: string
  folderRef: string
  workspaceId: string
  workspaceRef: string
  fileName: string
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
  transcript?: string | null
  summaryUpdatedAt?: string | null
  livekitConfigured?: boolean
  currentUserIsWorkspaceMember?: boolean
  savedRecording?: MeetingSavedRecordingRef | null
}

export interface MeetingJoinTokenDto {
  token: string
  serverUrl: string
  roomName: string
  participantIdentity: string
  participantName: string
  isHost: boolean
  isWorkspaceMember: boolean
  canRecord: boolean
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
