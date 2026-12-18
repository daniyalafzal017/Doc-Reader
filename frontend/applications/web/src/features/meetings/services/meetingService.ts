import { apiClient, mockDb } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type { MeetingSession, CreateMeetingPayload } from '../types'

export const meetingService = {
  getMeetings: async (workspaceId: string): Promise<MeetingSession[]> => {
    return apiClient.get<MeetingSession[]>(
      API_ENDPOINTS.MEETINGS.LIST(workspaceId),
      () => []
    )
  },

  startLiveRoom: async (workspaceId: string): Promise<MeetingSession> => {
    return apiClient.post<MeetingSession>(
      API_ENDPOINTS.MEETINGS.CREATE,
      { workspaceId, title: 'Live Workspace Huddle' },
      () => {
        const currentUser = mockDb.getCurrentUser()
        return {
          id: `meet-${Date.now()}`,
          workspaceId,
          title: 'Live Workspace Huddle',
          roomUri: `intelli-meet/${workspaceId}`,
          isLive: true,
          host: {
            id: currentUser.id,
            name: currentUser.name,
            avatar: currentUser.avatar,
          },
          participantsCount: 1,
        }
      }
    )
  },
}
