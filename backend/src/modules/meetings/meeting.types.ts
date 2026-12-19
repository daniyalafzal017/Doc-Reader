export interface MeetingDto {
  id: string
  ref?: string
  workspaceId: string
  workspaceRef?: string
  title: string
  roomUri: string
  isLive: boolean
  participantsCount: number
  createdAt: string
  host: {
    id: string
    name: string
    avatar: string
  }
}

export interface CreateMeetingInput {
  workspaceId?: string
  title?: string
}
