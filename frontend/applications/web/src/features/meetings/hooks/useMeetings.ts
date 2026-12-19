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
  })

  const startMeetingMutation = useMutation({
    mutationFn: (input?: {
      title?: string
      invitedUserIds?: string[]
      invitedEmails?: string[]
      addToWorkspace?: boolean
    }) => {
      if (!workspaceId) throw new Error('No workspace selected')
      return meetingService.startLiveRoom(
        workspaceId,
        input?.title || 'Live Workspace Huddle',
        input?.invitedUserIds,
        input?.invitedEmails,
        input?.addToWorkspace
      )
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
  })

  const participantsQuery = useQuery({
    queryKey: ['meetings', 'participants', meetingId || ''] as const,
    queryFn: () => meetingService.listParticipants(meetingId!),
    enabled: isAuthenticated && Boolean(meetingId),
    refetchInterval: detailQuery.data?.isLive ? 10_000 : false,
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
      queryClient.invalidateQueries({
        queryKey: ['meetings', 'participants', meetingId || ''],
      })
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all() })
    },
  })

  const addToWorkspaceMutation = useMutation({
    mutationFn: (userId: string) => {
      if (!meetingId) throw new Error('No meeting selected')
      return meetingService.addParticipantToWorkspace(meetingId, userId)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['meetings', 'participants', meetingId || ''],
      })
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
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['meetings', 'participants', meetingId || ''],
      })
    },
  })

  const removeParticipantMutation = useMutation({
    mutationFn: (identity: string) => {
      if (!meetingId) throw new Error('No meeting selected')
      return meetingService.removeParticipant(meetingId, identity)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['meetings', 'participants', meetingId || ''],
      })
    },
  })

  const uploadAudioSummaryMutation = useMutation({
    mutationFn: (params: {
      audioFile: File | Blob
      filename?: string
      outputLanguage?: string
      configId?: string | null
    }) => {
      if (!meetingId) throw new Error('No meeting selected')
      return meetingService.uploadAudioForSummary(meetingId, params.audioFile, {
        filename: params.filename,
        outputLanguage: params.outputLanguage,
        configId: params.configId,
      })
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.meetings.detail(meetingId), updated)
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all() })
      queryClient.invalidateQueries({ queryKey: queryKeys.folders.all() })
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.all() })
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all() })
    },
  })

  const regenerateSummaryMutation = useMutation({
    mutationFn: (options?: { outputLanguage?: string; configId?: string | null }) => {
      if (!meetingId) throw new Error('No meeting selected')
      return meetingService.regenerateSummary(meetingId, options)
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.meetings.detail(meetingId), updated)
    },
  })

  return {
    meeting: detailQuery.data || null,
    isLoading: detailQuery.isLoading,
    isError: detailQuery.isError,
    error: detailQuery.error,
    participants: participantsQuery.data?.participants || [],
    onlineCount: participantsQuery.data?.onlineCount || 0,
    refetchParticipants: participantsQuery.refetch,
    inviteParticipants: inviteMutation.mutateAsync,
    isInviting: inviteMutation.isPending,
    addParticipantToWorkspace: addToWorkspaceMutation.mutateAsync,
    isAddingToWorkspace: addToWorkspaceMutation.isPending,
    leaveMeeting: leaveMutation.mutateAsync,
    isLeaving: leaveMutation.isPending,
    muteParticipant: muteMutation.mutateAsync,
    removeParticipant: removeParticipantMutation.mutateAsync,
    uploadAudioSummary: uploadAudioSummaryMutation.mutateAsync,
    isSummarizingAudio: uploadAudioSummaryMutation.isPending,
    regenerateSummary: regenerateSummaryMutation.mutateAsync,
    isRegeneratingSummary: regenerateSummaryMutation.isPending,
  }
}
