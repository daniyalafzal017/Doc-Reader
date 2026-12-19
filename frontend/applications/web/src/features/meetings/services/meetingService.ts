import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS, withPagination } from '../../../api/endpoints'
import type { PaginatedResponse, PaginationQueryParams } from '../../../types/models'
import type {
  CreateMeetingPayload,
  MeetingJoinToken,
  MeetingParticipant,
  MeetingSession,
} from '../types'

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
    title = 'Live Workspace Huddle',
    invitedUserIds?: string[],
    invitedEmails?: string[],
    addToWorkspace?: boolean
  ): Promise<MeetingSession> => {
    return apiClient.post<MeetingSession, CreateMeetingPayload>(
      API_ENDPOINTS.MEETINGS.CREATE,
      {
        workspaceId,
        title,
        ...(invitedUserIds && invitedUserIds.length > 0 ? { invitedUserIds } : {}),
        ...(invitedEmails && invitedEmails.length > 0 ? { invitedEmails } : {}),
        ...(addToWorkspace !== undefined ? { addToWorkspace } : {}),
      }
    )
  },

  getJoinToken: async (meetingId: string): Promise<MeetingJoinToken> => {
    return apiClient.post<MeetingJoinToken, Record<string, never>>(
      API_ENDPOINTS.MEETINGS.TOKEN(meetingId),
      {}
    )
  },

  leaveRoom: async (
    meetingId: string
  ): Promise<{ success: boolean; autoEndScheduled: boolean; remainingCount: number }> => {
    return apiClient.post<
      { success: boolean; autoEndScheduled: boolean; remainingCount: number },
      Record<string, never>
    >(API_ENDPOINTS.MEETINGS.LEAVE(meetingId), {})
  },

  listParticipants: async (
    meetingId: string
  ): Promise<{ participants: MeetingParticipant[]; onlineCount: number }> => {
    return apiClient.get<{ participants: MeetingParticipant[]; onlineCount: number }>(
      API_ENDPOINTS.MEETINGS.PARTICIPANTS(meetingId)
    )
  },

  inviteParticipants: async (
    meetingId: string,
    payload: { userIds?: string[]; emails?: string[]; addToWorkspace?: boolean }
  ): Promise<{
    invitedCount: number
    addedToWorkspaceCount: number
    participants: MeetingParticipant[]
  }> => {
    return apiClient.post<
      {
        invitedCount: number
        addedToWorkspaceCount: number
        participants: MeetingParticipant[]
      },
      { userIds?: string[]; emails?: string[]; addToWorkspace?: boolean }
    >(API_ENDPOINTS.MEETINGS.PARTICIPANTS(meetingId), payload)
  },

  addParticipantToWorkspace: async (
    meetingId: string,
    userId: string
  ): Promise<{ success: boolean; participants: MeetingParticipant[] }> => {
    return apiClient.post<
      { success: boolean; participants: MeetingParticipant[] },
      Record<string, never>
    >(API_ENDPOINTS.MEETINGS.ADD_PARTICIPANT_TO_WORKSPACE(meetingId, userId), {})
  },

  muteParticipant: async (
    meetingId: string,
    identity: string,
    muted = true
  ): Promise<{ success: boolean; mutedTracks: number }> => {
    return apiClient.post<
      { success: boolean; mutedTracks: number },
      { muted: boolean }
    >(API_ENDPOINTS.MEETINGS.MUTE_PARTICIPANT(meetingId, identity), { muted })
  },

  removeParticipant: async (
    meetingId: string,
    identity: string
  ): Promise<{ success: boolean }> => {
    return apiClient.delete<{ success: boolean }>(
      API_ENDPOINTS.MEETINGS.REMOVE_PARTICIPANT(meetingId, identity)
    )
  },

  uploadAudioForSummary: async (
    meetingId: string,
    audioFile: File | Blob,
    options?: {
      filename?: string
      outputLanguage?: string
      configId?: string | null
    }
  ): Promise<MeetingSession> => {
    const formData = new FormData()
    const file =
      audioFile instanceof File
        ? audioFile
        : new File([audioFile], options?.filename || 'meeting-recording.webm', {
            type: audioFile.type || 'audio/webm',
          })
    formData.append('file', file)
    if (options?.outputLanguage) {
      formData.append('outputLanguage', options.outputLanguage)
    }
    if (options?.configId) {
      formData.append('configId', options.configId)
    }
    return apiClient.postFormData<MeetingSession>(
      API_ENDPOINTS.MEETINGS.AUDIO_SUMMARY(meetingId),
      formData
    )
  },

  regenerateSummary: async (
    meetingId: string,
    options?: { outputLanguage?: string; configId?: string | null }
  ): Promise<MeetingSession> => {
    return apiClient.post<
      MeetingSession,
      { outputLanguage?: string; configId?: string | null }
    >(API_ENDPOINTS.MEETINGS.REGENERATE_SUMMARY(meetingId), options || {})
  },
}
