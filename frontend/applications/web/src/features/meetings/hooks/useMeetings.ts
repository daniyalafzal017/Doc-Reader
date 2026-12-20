import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { queryKeys } from '../../../config/queryKeys'
import { meetingService } from '../services/meetingService'
import type { PaginationQueryParams } from '../../../types/models'
import type { CreateMeetingPayload } from '../types'

export const useMeetings = (
  workspaceId?: string,
  params: PaginationQueryParams = { page: 1, limit: 12 }
) => {
  const queryClient = useQueryClient()
  const { isAuthenticated } = useAuthStore()

  const meetingsQuery = useQuery({
    queryKey: queryKeys.meetings.list(workspaceId, params),
    queryFn: () => meetingService.getMeetings(workspaceId!, params),
    enabled: isAuthenticated && Boolean(workspaceId),
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  })

  const startMeetingMutation = useMutation({
    mutationFn: (input: Omit<CreateMeetingPayload, 'workspaceId'>) => {
      if (!workspaceId) throw new Error('No workspace selected')
      return meetingService.startLiveRoom({ ...input, workspaceId })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.listAll(workspaceId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all() })
    },
  })

  return {
    meetings: meetingsQuery.data?.data || [],
    pagination: meetingsQuery.data?.pagination,
    isLoading: meetingsQuery.isLoading,
    isFetching: meetingsQuery.isFetching,
    startLiveMeeting: startMeetingMutation.mutateAsync,
    isStarting: startMeetingMutation.isPending,
  }
}

export const useMeetingDetail = (meetingId?: string) => {
  const queryClient = useQueryClient()
  const { isAuthenticated } = useAuthStore()

  const detailQuery = useQuery({
    queryKey: queryKeys.meetings.detail(meetingId),
    queryFn: () => meetingService.getMeetingById(meetingId!),
    enabled: isAuthenticated && Boolean(meetingId),
    retry: false,
    // Poll while the meeting is live or while a recording is still being transcribed/summarized
    refetchInterval: (query) => {
      const m = query.state.data
      if (!m) return false
      const processing = m.recordings?.some((r) => r.status === 'processing')
      return m.isLive || processing ? 5000 : false
    },
  })

  const participantsKey = ['meetings', 'participants', meetingId || ''] as const

  const participantsQuery = useQuery({
    queryKey: participantsKey,
    queryFn: () => meetingService.listParticipants(meetingId!),
    enabled: isAuthenticated && Boolean(meetingId),
    refetchInterval: detailQuery.data?.isLive ? 8000 : false,
  })

  const inviteMutation = useMutation({
    mutationFn: (payload: {
      userIds?: string[]
      emails?: string[]
      addToWorkspace?: boolean
    }) => {
      if (!meetingId) throw new Error('No meeting selected')
      return meetingService.inviteParticipants(meetingId, payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: participantsKey })
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all() })
    },
  })

  const leaveMutation = useMutation({
    mutationFn: () => {
      if (!meetingId) throw new Error('No meeting selected')
      return meetingService.leaveRoom(meetingId)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.detail(meetingId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all() })
    },
  })

  const muteMutation = useMutation({
    mutationFn: ({ identity, muted }: { identity: string; muted?: boolean }) => {
      if (!meetingId) throw new Error('No meeting selected')
      return meetingService.muteParticipant(meetingId, identity, muted ?? true)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: participantsKey }),
  })

  const removeParticipantMutation = useMutation({
    mutationFn: (identity: string) => {
      if (!meetingId) throw new Error('No meeting selected')
      return meetingService.removeParticipant(meetingId, identity)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: participantsKey }),
  })

  const uploadRecordingMutation = useMutation({
    mutationFn: (params: {
      audio: File | Blob
      filename?: string
      durationSeconds?: number
      outputLanguage?: string
    }) => {
      if (!meetingId) throw new Error('No meeting selected')
      return meetingService.uploadRecording(meetingId, params.audio, params)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.detail(meetingId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all() })
    },
  })

  const regenerateSummaryMutation = useMutation({
    mutationFn: (params: { recordingId: string; outputLanguage?: string }) => {
      if (!meetingId) throw new Error('No meeting selected')
      return meetingService.regenerateRecordingSummary(
        meetingId,
        params.recordingId,
        { outputLanguage: params.outputLanguage }
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.detail(meetingId) })
    },
  })

  const deleteRecordingMutation = useMutation({
    mutationFn: (recordingId: string) => {
      if (!meetingId) throw new Error('No meeting selected')
      return meetingService.deleteRecording(meetingId, recordingId)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.detail(meetingId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all() })
    },
  })

  return {
    meeting: detailQuery.data || null,
    isLoading: detailQuery.isLoading,
    isError: detailQuery.isError,
    error: detailQuery.error,
    participants: participantsQuery.data?.participants || [],
    onlineCount: participantsQuery.data?.onlineCount || 0,
    inviteParticipants: inviteMutation.mutateAsync,
    isInviting: inviteMutation.isPending,
    leaveMeeting: leaveMutation.mutateAsync,
    muteParticipant: muteMutation.mutateAsync,
    removeParticipant: removeParticipantMutation.mutateAsync,
    uploadRecording: uploadRecordingMutation.mutateAsync,
    isUploadingRecording: uploadRecordingMutation.isPending,
    regenerateSummary: regenerateSummaryMutation.mutateAsync,
    isRegeneratingSummary: regenerateSummaryMutation.isPending,
    deleteRecording: deleteRecordingMutation.mutateAsync,
    isDeletingRecording: deleteRecordingMutation.isPending,
  }
}
