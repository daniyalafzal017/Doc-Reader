export interface MeetingDto {
  id: string
  workspaceId: string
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
