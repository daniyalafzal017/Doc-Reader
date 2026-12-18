import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS, withPagination } from '../../../api/endpoints'
import type { PaginatedResponse, PaginationQueryParams } from '../../../types/models'
import type { MeetingSession } from '../types'

export const meetingService = {
  getMeetings: async (
    workspaceId: string,
    params?: PaginationQueryParams
  ): Promise<PaginatedResponse<MeetingSession>> => {
    return apiClient.get<PaginatedResponse<MeetingSession>>(
      withPagination(API_ENDPOINTS.MEETINGS.LIST(workspaceId), params)
    )
  },

  getMeetingById: async (meetingId: string): Promise<MeetingSession> => {
    return apiClient.get<MeetingSession>(API_ENDPOINTS.MEETINGS.DETAIL(meetingId))
  },

  startLiveRoom: async (
    workspaceId: string,
    title = 'Live Workspace Huddle'
  ): Promise<MeetingSession> => {
    return apiClient.post<MeetingSession, { workspaceId: string; title: string }>(
      API_ENDPOINTS.MEETINGS.CREATE,
      { workspaceId, title }
    )
  },

  endLiveRoom: async (meetingId: string): Promise<{ success: boolean }> => {
    return apiClient.post<{ success: boolean }, Record<string, never>>(
      API_ENDPOINTS.MEETINGS.END(meetingId),
      {}
    )
  },
}
