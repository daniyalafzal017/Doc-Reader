import { create } from 'zustand'
import type { MeetingSession } from '../features/meetings/types'

interface ActiveMeetingState {
  activeMeeting: MeetingSession | null
  isMinimized: boolean
  initialMic: boolean
  initialCam: boolean
  enterMeeting: (
    meeting: MeetingSession,
    opts?: { mic?: boolean; cam?: boolean }
  ) => void
  minimizeMeeting: () => void
  maximizeMeeting: () => void
  clearMeeting: () => void
}

export const useActiveMeetingStore = create<ActiveMeetingState>((set) => ({
  activeMeeting: null,
  isMinimized: false,
  initialMic: true,
  initialCam: false,

  enterMeeting: (meeting, opts) =>
    set({
      activeMeeting: meeting,
      isMinimized: false,
      initialMic: opts?.mic ?? true,
      initialCam: opts?.cam ?? false,
    }),

  minimizeMeeting: () => set({ isMinimized: true }),

  maximizeMeeting: () => set({ isMinimized: false }),

  clearMeeting: () =>
    set({
      activeMeeting: null,
      isMinimized: false,
    }),
}))
