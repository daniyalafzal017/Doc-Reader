import { MeetingModel } from './meeting.model.js'
import type { CreateMeetingInput, MeetingDto } from './meeting.types.js'

export const MeetingService = {
  async list(workspaceId = 'ws-1'): Promise<MeetingDto[]> {
    return MeetingModel.findByWorkspace(workspaceId)
  },

  async create(
    input: CreateMeetingInput,
    hostId = 'usr-1',
    hostName = 'Alex River'
  ): Promise<MeetingDto> {
    const workspaceId = input.workspaceId || 'ws-1'
    return MeetingModel.create({
      id: `meet-${Date.now()}`,
      workspaceId,
      title: input.title || 'Live Workspace Huddle',
      roomUri: `intelli-meet/${workspaceId}`,
      hostId,
      hostName,
    })
  },

  async end(meetingId: string): Promise<{ success: boolean }> {
    await MeetingModel.end(meetingId)
    return { success: true }
  },
}
