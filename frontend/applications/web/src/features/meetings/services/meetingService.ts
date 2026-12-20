import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS, withPagination } from '../../../api/endpoints'
import type { PaginatedResponse, PaginationQueryParams } from '../../../types/models'
import type {
  CreateMeetingPayload,
  MeetingJoinToken,
  MeetingParticipant,
  MeetingRecording,
  MeetingSession,
} from '../types'

export const meetingService = {
  getMeetings: async (
    workspaceId: string,
    params?: PaginationQueryParams
  ): Promise<PaginatedResponse<MeetingSession>> =>
    apiClient.get<PaginatedResponse<MeetingSession>>(
      withPagination(API_ENDPOINTS.MEETINGS.LIST(workspaceId), params)
    ),

  getMeetingById: async (meetingId: string): Promise<MeetingSession> =>
    apiClient.get<MeetingSession>(API_ENDPOINTS.MEETINGS.DETAIL(meetingId)),

  startLiveRoom: async (payload: CreateMeetingPayload): Promise<MeetingSession> =>
    apiClient.post<MeetingSession, CreateMeetingPayload>(
      API_ENDPOINTS.MEETINGS.CREATE,
      payload
    ),

  getJoinToken: async (meetingId: string): Promise<MeetingJoinToken> =>
    apiClient.post<MeetingJoinToken, Record<string, never>>(
      API_ENDPOINTS.MEETINGS.TOKEN(meetingId),
      {}
    ),

  leaveRoom: async (
    meetingId: string
  ): Promise<{ success: boolean; autoEndScheduled: boolean; remainingCount: number }> =>
    apiClient.post<
      { success: boolean; autoEndScheduled: boolean; remainingCount: number },
      Record<string, never>
    >(API_ENDPOINTS.MEETINGS.LEAVE(meetingId), {}),

  listParticipants: async (
    meetingId: string
  ): Promise<{ participants: MeetingParticipant[]; onlineCount: number }> =>
    apiClient.get<{ participants: MeetingParticipant[]; onlineCount: number }>(
      API_ENDPOINTS.MEETINGS.PARTICIPANTS(meetingId)
    ),

  inviteParticipants: async (
    meetingId: string,
    payload: { userIds?: string[]; emails?: string[]; addToWorkspace?: boolean }
  ): Promise<{ invitedCount: number; participants: MeetingParticipant[] }> =>
    apiClient.post<
      { invitedCount: number; participants: MeetingParticipant[] },
      { userIds?: string[]; emails?: string[]; addToWorkspace?: boolean }
    >(API_ENDPOINTS.MEETINGS.PARTICIPANTS(meetingId), payload),

  muteParticipant: async (
    meetingId: string,
    identity: string,
    muted = true
  ): Promise<{ success: boolean; mutedTracks: number }> =>
    apiClient.post<{ success: boolean; mutedTracks: number }, { muted: boolean }>(
      API_ENDPOINTS.MEETINGS.MUTE_PARTICIPANT(meetingId, identity),
      { muted }
    ),

  removeParticipant: async (
    meetingId: string,
    identity: string
  ): Promise<{ success: boolean }> =>
    apiClient.delete<{ success: boolean }>(
      API_ENDPOINTS.MEETINGS.REMOVE_PARTICIPANT(meetingId, identity)
    ),

  listRecordings: async (meetingId: string): Promise<{ recordings: MeetingRecording[] }> =>
    apiClient.get<{ recordings: MeetingRecording[] }>(
      API_ENDPOINTS.MEETINGS.RECORDINGS(meetingId)
    ),

  uploadRecording: async (
    meetingId: string,
    audio: File | Blob,
    options?: {
      filename?: string
      durationSeconds?: number
      outputLanguage?: string
      configId?: string | null
    }
  ): Promise<MeetingRecording> => {
    const formData = new FormData()
    const file =
      audio instanceof File
        ? audio
        : new File([audio], options?.filename || 'meeting-recording.webm', {
            type: audio.type || 'audio/webm',
          })
    formData.append('file', file)
    if (options?.durationSeconds) {
      formData.append('durationSeconds', String(options.durationSeconds))
    }
    if (options?.outputLanguage) formData.append('outputLanguage', options.outputLanguage)
    if (options?.configId) formData.append('configId', options.configId)
    return apiClient.postFormData<MeetingRecording>(
      API_ENDPOINTS.MEETINGS.RECORDINGS(meetingId),
      formData
    )
  },

  regenerateRecordingSummary: async (
    meetingId: string,
    recordingId: string,
    options?: { outputLanguage?: string; configId?: string | null }
  ): Promise<MeetingRecording> =>
    apiClient.post<
      MeetingRecording,
      { outputLanguage?: string; configId?: string | null }
    >(API_ENDPOINTS.MEETINGS.RECORDING_SUMMARY(meetingId, recordingId), options || {}),

  deleteRecording: async (
    meetingId: string,
    recordingId: string
  ): Promise<{ success: boolean; id: string }> =>
    apiClient.delete<{ success: boolean; id: string }>(
      API_ENDPOINTS.MEETINGS.DELETE_RECORDING(meetingId, recordingId)
    ),
}
