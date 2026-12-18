export interface MeetingSession {
  id: string
  workspaceId: string
  title: string
  roomUri: string
  isLive: boolean
  scheduledAt?: string
  host: {
    id: string
    name: string
    avatar: string
  }
  participantsCount: number
  createdAt?: string
}

export interface CreateMeetingPayload {
  workspaceId: string
  title: string
  scheduledAt?: string
}
