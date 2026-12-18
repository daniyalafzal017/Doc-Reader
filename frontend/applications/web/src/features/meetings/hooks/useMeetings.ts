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
    mutationFn: (title?: string) => {
      if (!workspaceId) throw new Error('No workspace selected')
      return meetingService.startLiveRoom(workspaceId, title)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.listAll(workspaceId) })
    },
  })

  const endMeetingMutation = useMutation({
    mutationFn: (meetingId: string) => meetingService.endLiveRoom(meetingId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.meetings.listAll(workspaceId) })
    },
  })

  return {
    meetings: meetingsQuery.data?.data || [],
    pagination: meetingsQuery.data?.pagination,
    isLoading: meetingsQuery.isLoading,
    isFetching: meetingsQuery.isFetching,
    startLiveMeeting: startMeetingMutation.mutateAsync,
    isStarting: startMeetingMutation.isPending,
    endMeeting: endMeetingMutation.mutateAsync,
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

  const endMutation = useMutation({
    mutationFn: () => {
      if (!meetingId) throw new Error('No meeting selected')
      return meetingService.endLiveRoom(meetingId)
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
    endMeeting: endMutation.mutateAsync,
    isEnding: endMutation.isPending,
  }
}
