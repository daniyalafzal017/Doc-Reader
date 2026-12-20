import type { FC } from 'react'
import { useAuthStore } from '../../../store/useAuthStore'
import { useActiveMeetingStore } from '../../../store/useActiveMeetingStore'
import { useMeetingDetail } from '../hooks/useMeetings'
import { LiveKitMeetingRoom } from './LiveKitMeetingRoom'

/**
 * Mounted inside AppLayout so an active LiveKit meeting persists seamlessly
 * when the user clicks "Back" to browse the rest of the app in floating mini-mode.
 */
export const GlobalActiveMeetingHost: FC = () => {
  const { user } = useAuthStore()
  const {
    activeMeeting,
    isMinimized,
    initialMic,
    initialCam,
    minimizeMeeting,
    maximizeMeeting,
    clearMeeting,
  } = useActiveMeetingStore()

  const {
    meeting: liveMeeting,
    participants,
    inviteParticipants,
    isInviting,
    leaveMeeting,
    muteParticipant,
    removeParticipant,
    uploadRecording,
  } = useMeetingDetail(activeMeeting?.id)

  if (!activeMeeting || !user) return null

  const effectiveMeeting = liveMeeting || activeMeeting
  const isHostOrAdmin = Boolean(
    effectiveMeeting.host.id === user.id ||
      user.role === 'admin' ||
      user.role === 'superadmin'
  )

  return (
    <LiveKitMeetingRoom
      meeting={effectiveMeeting}
      roster={participants}
      currentUserId={user.id}
      isHostOrAdmin={isHostOrAdmin}
      initialMic={initialMic}
      initialCam={initialCam}
      isMinimized={isMinimized}
      onMinimize={minimizeMeeting}
      onMaximize={maximizeMeeting}
      onInvite={inviteParticipants}
      isInviting={isInviting}
      onMuteParticipant={muteParticipant}
      onRemoveParticipant={removeParticipant}
      onUploadRecording={uploadRecording}
      onLeave={async () => {
        await leaveMeeting().catch(() => {})
        clearMeeting()
      }}
    />
  )
}
