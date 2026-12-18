import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { meetingService } from '../services/meetingService'
import type { MeetingSession } from '../types'

export const useMeetings = (workspaceId: string = 'ws-1') => {
  const queryClient = useQueryClient()

  const meetingsQuery = useQuery({
    queryKey: ['meetings', workspaceId],
    queryFn: () => meetingService.getMeetings(workspaceId),
  })

  const startMeetingMutation = useMutation({
    mutationFn: () => meetingService.startLiveRoom(workspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meetings', workspaceId] })
    },
  })

  return {
    meetings: meetingsQuery.data || [],
    isLoading: meetingsQuery.isLoading,
    startLiveMeeting: startMeetingMutation.mutateAsync,
    isStarting: startMeetingMutation.isPending,
  }
}
