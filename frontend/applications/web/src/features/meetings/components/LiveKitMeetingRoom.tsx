import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FC,
  type FormEvent,
} from 'react'
import {
  Room,
  RoomEvent,
  Track,
  type LocalParticipant,
  type Participant,
  type RemoteParticipant,
  type RemoteTrack,
  type TrackPublication,
} from 'livekit-client'
import {
  AlertCircle,
  Check,
  Copy,
  Hand,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PhoneOff,
  Radio,
  Send,
  Sparkles,
  Square,
  UserMinus,
  UserPlus,
  Users,
  Video,
  VideoOff,
  VolumeX,
  X,
} from 'lucide-react'
import {
  Spinner,
  ThemeAvatar,
  ThemeButton,
  ThemeInput,
  Tooltip,
  cn,
} from '@packages/library'
import { useWorkspaceMembers } from '../../workspace/hooks/useWorkspace'
import { meetingService } from '../services/meetingService'
import type {
  MeetingLiveChatMessage,
  MeetingParticipant,
  MeetingSession,
} from '../types'

interface LiveKitMeetingRoomProps {
  meeting: MeetingSession
  participants: MeetingParticipant[]
  isHostOrAdmin: boolean
  onInvite: (payload: {
    userIds?: string[]
    emails?: string[]
    addToWorkspace?: boolean
  }) => Promise<unknown>
  isInviting?: boolean
  onAddParticipantToWorkspace: (userId: string) => Promise<unknown>
  isAddingToWorkspace?: boolean
  onMuteParticipant: (params: { identity: string; muted?: boolean }) => Promise<unknown>
  onRemoveParticipant: (identity: string) => Promise<unknown>
  onUploadRecordedAudio: (params: {
    audioFile: Blob
    filename: string
    outputLanguage?: string
  }) => Promise<unknown>
  isSummarizingAudio?: boolean
  onLeaveRoom: () => Promise<void> | void
}

interface ParticipantTileProps {
  participant: Participant
  isLocal: boolean
  isSpeaking: boolean
  isHandRaised: boolean
  isHost: boolean
}

const ParticipantTile: FC<ParticipantTileProps> = ({
  participant,
  isLocal,
  isSpeaking,
  isHandRaised,
  isHost,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const cameraPub = participant.getTrackPublication(Track.Source.Camera)
  const micPub = participant.getTrackPublication(Track.Source.Microphone)
  const hasVideo = Boolean(
    cameraPub?.track && !cameraPub.isMuted && cameraPub.isSubscribed !== false
  )
  const isMicMuted = !micPub || micPub.isMuted

  let avatar = ''
  try {
    if (participant.metadata) {
      const meta = JSON.parse(participant.metadata) as { avatar?: string }
      avatar = meta.avatar || ''
    }
  } catch {
    // ignore metadata parse
  }

  useEffect(() => {
    const el = videoRef.current
    const track = cameraPub?.track
    if (!el || !track || !hasVideo) return
    track.attach(el)
    return () => {
      track.detach(el)
    }
  }, [cameraPub?.track, hasVideo])

  useEffect(() => {
    if (isLocal) return
    const el = audioRef.current
    const track = micPub?.track
    if (!el || !track) return
    track.attach(el)
    return () => {
      track.detach(el)
    }
  }, [isLocal, micPub?.track])

  return (
    <div
      className={cn(
        'relative aspect-video rounded-xl border bg-muted/50 overflow-hidden flex items-center justify-center transition-all',
        isSpeaking
          ? 'border-primary ring-2 ring-primary/60 shadow-lg'
          : 'border-border/80'
      )}
    >
      {hasVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={cn(
            'h-full w-full object-cover',
            isLocal && 'scale-x-[-1]'
          )}
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 p-4">
          <ThemeAvatar
            src={avatar}
            name={participant.name || participant.identity}
            size="lg"
          />
          <span className="text-xs font-semibold text-foreground/90 truncate max-w-[160px]">
            {participant.name || participant.identity}
            {isLocal ? ' (You)' : ''}
          </span>
        </div>
      )}

      {!isLocal && <audio ref={audioRef} autoPlay />}

      {/* Top badges */}
      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5">
          {isHost && (
            <span className="rounded-full bg-primary/90 text-primary-foreground px-2 py-0.5 text-[10px] font-bold">
              Host
            </span>
          )}
        </div>
        {isHandRaised && (
          <span className="rounded-full bg-accent text-accent-foreground px-2 py-0.5 text-[10px] font-bold inline-flex items-center gap-1 shadow-sm animate-bounce">
            <Hand className="h-3 w-3" /> Raised
          </span>
        )}
      </div>

      {/* Bottom nameplate + mic indicator */}
      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 pointer-events-none">
        <span className="rounded-md bg-background/80 backdrop-blur-sm border border-border/60 px-2 py-0.5 text-[11px] font-medium text-foreground truncate max-w-[75%]">
          {participant.name || participant.identity}
          {isLocal ? ' (You)' : ''}
        </span>
        <span
          className={cn(
            'h-6 w-6 rounded-full flex items-center justify-center border',
            isMicMuted
              ? 'bg-destructive/90 text-destructive-foreground border-destructive'
              : 'bg-background/80 text-foreground border-border/60'
          )}
        >
          {isMicMuted ? (
            <MicOff className="h-3 w-3" />
          ) : (
            <Mic className="h-3 w-3 text-primary" />
          )}
        </span>
      </div>
    </div>
  )
}

const ScreenShareStage: FC<{
  publication: TrackPublication
  sharerName: string
}> = ({ publication, sharerName }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    const el = videoRef.current
    const track = publication.track
    if (!el || !track) return
    track.attach(el)
    return () => {
      track.detach(el)
    }
  }, [publication.track])

  return (
    <div className="relative w-full aspect-video max-h-[460px] rounded-xl border border-primary/40 bg-background overflow-hidden shadow-lg">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="h-full w-full object-contain bg-background"
      />
      <div className="absolute top-3 left-3 rounded-full bg-background/85 backdrop-blur-sm border border-border px-3 py-1 text-xs font-semibold text-foreground inline-flex items-center gap-1.5">
        <MonitorUp className="h-3.5 w-3.5 text-primary" />
        <span>{sharerName} is sharing screen</span>
      </div>
    </div>
  )
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export const LiveKitMeetingRoom: FC<LiveKitMeetingRoomProps> = ({
  meeting,
  participants: invitedParticipants,
  isHostOrAdmin,
  onInvite,
  isInviting = false,
  onAddParticipantToWorkspace,
  isAddingToWorkspace = false,
  onMuteParticipant,
  onRemoveParticipant,
  onUploadRecordedAudio,
  isSummarizingAudio = false,
  onLeaveRoom,
}) => {
  const roomRef = useRef<Room | null>(null)
  const [connectionState, setConnectionState] = useState<
    'connecting' | 'connected' | 'error'
  >('connecting')
  const [connectionError, setConnectionError] = useState<string | null>(null)
  const [serverUrlUsed, setServerUrlUsed] = useState<string>('')
  const [canRecord, setCanRecord] = useState<boolean>(
    meeting.currentUserIsWorkspaceMember !== false
  )
  const [connectAttempt, setConnectAttempt] = useState(0)

  const [, setRenderTick] = useState(0)
  const forceUpdate = useCallback(() => setRenderTick((t) => t + 1), [])

  const [micEnabled, setMicEnabled] = useState(true)
  const [camEnabled, setCamEnabled] = useState(false)
  const [screenSharing, setScreenSharing] = useState(false)
  const [handRaised, setHandRaised] = useState(false)
  const [raisedHands, setRaisedHands] = useState<Record<string, boolean>>({})
  const [activeSpeakers, setActiveSpeakers] = useState<Set<string>>(new Set())

  const [sideTab, setSideTab] = useState<'none' | 'chat' | 'participants'>('none')
  const [chatMessages, setChatMessages] = useState<MeetingLiveChatMessage[]>([])
  const [unreadChat, setUnreadChat] = useState(0)
  const [chatInput, setChatInput] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteAddToWorkspace, setInviteAddToWorkspace] = useState(false)
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const [isLeaving, setIsLeaving] = useState(false)

  // Mixed audio recording for multilingual AI summary
  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [recordingStatus, setRecordingStatus] = useState<string | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null)
  const connectedTracksRef = useRef<Set<string>>(new Set())
  const recordedChunksRef = useRef<Blob[]>([])
  const recordTimerRef = useRef<number | null>(null)

  const { members: workspaceMembers } = useWorkspaceMembers(
    meeting.workspaceId,
    { page: 1, limit: 30 },
    sideTab === 'participants'
  )

  const attachAudioTrackToMixer = useCallback((track: MediaStreamTrack) => {
    const ctx = audioCtxRef.current
    const dest = audioDestRef.current
    if (!ctx || !dest || track.kind !== 'audio') return
    if (connectedTracksRef.current.has(track.id)) return
    try {
      const stream = new MediaStream([track])
      const source = ctx.createMediaStreamSource(stream)
      source.connect(dest)
      connectedTracksRef.current.add(track.id)
    } catch {
      // ignore tracks that cannot be attached
    }
  }, [])

  // Connect to LiveKit Room using backend-issued JWT token
  useEffect(() => {
    let cancelled = false
    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
    })
    roomRef.current = room

    const handleTrackChange = () => forceUpdate()

    room.on(RoomEvent.ParticipantConnected, handleTrackChange)
    room.on(RoomEvent.ParticipantDisconnected, handleTrackChange)
    room.on(RoomEvent.TrackPublished, handleTrackChange)
    room.on(RoomEvent.TrackUnpublished, handleTrackChange)
    room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Audio && track.mediaStreamTrack) {
        attachAudioTrackToMixer(track.mediaStreamTrack)
      }
      forceUpdate()
    })
    room.on(RoomEvent.TrackUnsubscribed, handleTrackChange)
    room.on(RoomEvent.TrackMuted, handleTrackChange)
    room.on(RoomEvent.TrackUnmuted, handleTrackChange)
    room.on(RoomEvent.LocalTrackPublished, (pub) => {
      if (pub.track?.kind === Track.Kind.Audio && pub.track.mediaStreamTrack) {
        attachAudioTrackToMixer(pub.track.mediaStreamTrack)
      }
      forceUpdate()
    })
    room.on(RoomEvent.LocalTrackUnpublished, handleTrackChange)
    room.on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
      setActiveSpeakers(new Set(speakers.map((s) => s.identity)))
    })
    room.on(RoomEvent.Disconnected, () => {
      if (!cancelled) {
        forceUpdate()
      }
    })
    room.on(
      RoomEvent.DataReceived,
      (payload: Uint8Array, participant?: RemoteParticipant) => {
        try {
          const decoded = JSON.parse(new TextDecoder().decode(payload)) as {
            type?: string
            text?: string
            raised?: boolean
          }
          if (decoded.type === 'chat' && decoded.text) {
            const msg: MeetingLiveChatMessage = {
              id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              senderIdentity: participant?.identity || 'unknown',
              senderName: participant?.name || 'Participant',
              text: decoded.text,
              timestamp: Date.now(),
            }
            setChatMessages((prev) => [...prev, msg])
            setSideTab((current) => {
              if (current !== 'chat') setUnreadChat((u) => u + 1)
              return current
            })
          } else if (decoded.type === 'hand' && participant?.identity) {
            setRaisedHands((prev) => ({
              ...prev,
              [participant.identity]: Boolean(decoded.raised),
            }))
          }
        } catch {
          // ignore non-JSON payloads
        }
      }
    )

    const connect = async () => {
      try {
        setConnectionState('connecting')
        setConnectionError(null)
        const tokenRes = await meetingService.getJoinToken(meeting.id)
        if (cancelled) return
        setServerUrlUsed(tokenRes.serverUrl)
        setCanRecord(tokenRes.canRecord)

        await room.connect(tokenRes.serverUrl, tokenRes.token)
        if (cancelled) {
          await room.disconnect()
          return
        }

        // Enable microphone by default (gracefully fall back if mic permission denied)
        try {
          await room.localParticipant.setMicrophoneEnabled(true)
          setMicEnabled(true)
        } catch {
          setMicEnabled(false)
        }

        setConnectionState('connected')
        forceUpdate()
      } catch (err) {
        if (cancelled) return
        setConnectionState('error')
        setConnectionError(
          err instanceof Error
            ? err.message
            : 'Unable to connect to the LiveKit media server.'
        )
      }
    }

    void connect()

    return () => {
      cancelled = true
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current)
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop()
      }
      void audioCtxRef.current?.close().catch(() => {})
      void room.disconnect()
      roomRef.current = null
    }
  }, [attachAudioTrackToMixer, connectAttempt, forceUpdate, meeting.id])

  const toggleMic = async () => {
    const lp = roomRef.current?.localParticipant
    if (!lp) return
    const next = !micEnabled
    try {
      await lp.setMicrophoneEnabled(next)
      setMicEnabled(next)
      forceUpdate()
    } catch {
      setConnectionError('Microphone access was blocked by your browser.')
    }
  }

  const toggleCam = async () => {
    const lp = roomRef.current?.localParticipant
    if (!lp) return
    const next = !camEnabled
    try {
      await lp.setCameraEnabled(next)
      setCamEnabled(next)
      forceUpdate()
    } catch {
      setConnectionError('Camera access was blocked by your browser.')
    }
  }

  const toggleScreenShare = async () => {
    const lp = roomRef.current?.localParticipant
    if (!lp) return
    const next = !screenSharing
    try {
      await lp.setScreenShareEnabled(next)
      setScreenSharing(next)
      forceUpdate()
    } catch {
      setScreenSharing(false)
    }
  }

  const toggleHand = async () => {
    const lp = roomRef.current?.localParticipant
    if (!lp) return
    const next = !handRaised
    setHandRaised(next)
    setRaisedHands((prev) => ({ ...prev, [lp.identity]: next }))
    const data = new TextEncoder().encode(
      JSON.stringify({ type: 'hand', raised: next })
    )
    await lp.publishData(data, { reliable: true }).catch(() => {})
  }

  const sendChatMessage = async (e: FormEvent) => {
    e.preventDefault()
    const lp = roomRef.current?.localParticipant
    const text = chatInput.trim()
    if (!lp || !text) return
    const data = new TextEncoder().encode(
      JSON.stringify({ type: 'chat', text })
    )
    await lp.publishData(data, { reliable: true }).catch(() => {})
    setChatMessages((prev) => [
      ...prev,
      {
        id: `local_${Date.now()}`,
        senderIdentity: lp.identity,
        senderName: lp.name || 'You',
        text,
        timestamp: Date.now(),
      },
    ])
    setChatInput('')
  }

  // Start capturing mixed local + remote meeting audio for multilingual AI summary
  const startAudioCapture = async () => {
    const room = roomRef.current
    if (!room || isRecording) return
    try {
      setRecordingStatus(null)
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext
      const audioCtx = new AudioCtx()
      const dest = audioCtx.createMediaStreamDestination()
      audioCtxRef.current = audioCtx
      audioDestRef.current = dest
      connectedTracksRef.current.clear()

      // Attach local mic track
      const localMic = room.localParticipant.getTrackPublication(
        Track.Source.Microphone
      )?.track?.mediaStreamTrack
      if (localMic) {
        attachAudioTrackToMixer(localMic)
      }

      // Attach all remote audio tracks
      for (const rp of room.remoteParticipants.values()) {
        for (const pub of rp.audioTrackPublications.values()) {
          if (pub.track?.mediaStreamTrack) {
            attachAudioTrackToMixer(pub.track.mediaStreamTrack)
          }
        }
      }

      // If no tracks attached yet, request microphone directly so MediaRecorder has an active track
      if (connectedTracksRef.current.size === 0) {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true })
        for (const t of micStream.getAudioTracks()) {
          attachAudioTrackToMixer(t)
        }
      }

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : ''

      const recorder = new MediaRecorder(
        dest.stream,
        mimeType ? { mimeType } : undefined
      )
      recordedChunksRef.current = []
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data)
        }
      }
      recorder.start(1000)
      mediaRecorderRef.current = recorder
      setIsRecording(true)
      setRecordingSeconds(0)
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1)
      }, 1000)
    } catch (err) {
      setRecordingStatus(
        err instanceof Error
          ? err.message
          : 'Could not start meeting audio recording.'
      )
    }
  }

  const stopRecordingAndSummarize = async () => {
    const recorder = mediaRecorderRef.current
    if (!recorder || recorder.state === 'inactive') return

    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current)
      recordTimerRef.current = null
    }

    const audioBlob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(
          new Blob(recordedChunksRef.current, {
            type: recorder.mimeType || 'audio/webm',
          })
        )
      }
      recorder.stop()
    })

    setIsRecording(false)
    void audioCtxRef.current?.close().catch(() => {})
    audioCtxRef.current = null
    audioDestRef.current = null
    connectedTracksRef.current.clear()

    if (audioBlob.size < 512) {
      setRecordingStatus('Recording was too short to summarize.')
      return
    }

    setRecordingStatus('Transcribing audio & generating multilingual AI summary...')
    try {
      await onUploadRecordedAudio({
        audioFile: audioBlob,
        filename: `${meeting.id}-recording.webm`,
      })
      setRecordingStatus('AI summary generated! Scroll down to view summary & action items.')
    } catch (err) {
      setRecordingStatus(
        err instanceof Error ? err.message : 'Failed to generate AI summary.'
      )
    }
  }

  const handleInviteByEmail = async (e: FormEvent) => {
    e.preventDefault()
    const email = inviteEmail.trim()
    if (!email) return
    setInviteFeedback(null)
    try {
      await onInvite({
        emails: [email],
        addToWorkspace: inviteAddToWorkspace,
      })
      setInviteEmail('')
      setInviteFeedback(
        inviteAddToWorkspace
          ? `Invited ${email} and added to workspace.`
          : `Invitation notification sent to ${email} (guest access).`
      )
    } catch (err) {
      setInviteFeedback(
        err instanceof Error ? err.message : 'Failed to invite user.'
      )
    }
  }

  const handleLeaveClick = async () => {
    if (isLeaving) return
    setIsLeaving(true)
    try {
      if (isRecording) {
        await stopRecordingAndSummarize().catch(() => {})
      }
      await roomRef.current?.disconnect().catch(() => {})
      await onLeaveRoom()
    } finally {
      setIsLeaving(false)
    }
  }

  const handleQuickInviteMember = async (userId: string, name: string) => {
    setInviteFeedback(null)
    try {
      await onInvite({ userIds: [userId] })
      setInviteFeedback(`Notification sent to ${name}`)
    } catch (err) {
      setInviteFeedback(
        err instanceof Error ? err.message : 'Failed to invite member.'
      )
    }
  }

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  const room = roomRef.current
  const allParticipants: Array<{ participant: Participant; isLocal: boolean }> = []
  if (room && connectionState === 'connected') {
    allParticipants.push({
      participant: room.localParticipant as LocalParticipant,
      isLocal: true,
    })
    for (const rp of room.remoteParticipants.values()) {
      allParticipants.push({ participant: rp, isLocal: false })
    }
  }

  // Find active screen share (if any)
  let activeScreenShare: {
    publication: TrackPublication
    sharerName: string
  } | null = null
  for (const { participant } of allParticipants) {
    const screenPub = participant.getTrackPublication(Track.Source.ScreenShare)
    if (screenPub?.track && !screenPub.isMuted) {
      activeScreenShare = {
        publication: screenPub,
        sharerName: participant.name || participant.identity,
      }
      break
    }
  }

  const invitedIdsSet = new Set(invitedParticipants.map((p) => p.userId))

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col overflow-hidden animate-in fade-in-0 duration-200">
      {/* Top Room Bar */}
      <div className="shrink-0 px-4 sm:px-6 py-3 border-b border-border bg-card/95 backdrop-blur-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={cn(
              'h-2.5 w-2.5 rounded-full shrink-0',
              connectionState === 'connected'
                ? 'bg-primary animate-pulse'
                : connectionState === 'connecting'
                  ? 'bg-accent animate-pulse'
                  : 'bg-destructive'
            )}
          />
          <span className="text-xs sm:text-sm font-bold text-foreground truncate">
            {meeting.title}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-card border border-border px-2 py-0.5 text-[10px] font-mono text-muted-foreground">
            {allParticipants.length || 1} in call
          </span>
          {isRecording && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/15 border border-destructive/30 px-2.5 py-0.5 text-[11px] font-semibold text-destructive">
              <Radio className="h-3 w-3 animate-pulse" />
              REC {formatDuration(recordingSeconds)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <ThemeButton
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            leftIcon={
              copiedLink ? (
                <Check className="h-3.5 w-3.5 text-primary" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )
            }
            onClick={() => void handleCopyInviteLink()}
          >
            {copiedLink ? 'Copied' : 'Copy Link'}
          </ThemeButton>
        </div>
      </div>

      {/* Main Stage + Optional Side Panel */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4 min-w-0 flex flex-col justify-center custom-scrollbar">
          {connectionState === 'connecting' && (
            <div className="aspect-video max-h-[420px] rounded-xl border border-border/70 bg-muted/30 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <Spinner size="lg" />
              <div>
                <p className="text-sm font-bold text-foreground">
                  Connecting to LiveKit Room...
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Fetching secure room token from backend and establishing WebRTC stream.
                </p>
              </div>
            </div>
          )}

          {connectionState === 'error' && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center space-y-3">
              <div className="h-11 w-11 rounded-full bg-destructive/15 text-destructive flex items-center justify-center mx-auto">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <p className="text-sm font-bold text-foreground">
                  Could not connect to LiveKit server
                </p>
                <p className="text-xs text-muted-foreground">
                  {connectionError}
                </p>
                {serverUrlUsed && (
                  <p className="text-[11px] font-mono text-muted-foreground pt-1">
                    Server URL: {serverUrlUsed}
                  </p>
                )}
                <p className="text-[11px] text-muted-foreground pt-1">
                  For local dev, start LiveKit with{' '}
                  <code className="px-1.5 py-0.5 rounded bg-muted text-foreground">
                    docker compose -f docker-compose.livekit.yml up -d
                  </code>{' '}
                  or configure <code className="px-1.5 py-0.5 rounded bg-muted">LIVEKIT_URL</code> (e.g. LiveKit Cloud) in <code className="px-1.5 py-0.5 rounded bg-muted">.env.local</code>.
                </p>
                <div className="pt-2">
                  <ThemeButton
                    variant="primary"
                    size="sm"
                    onClick={() => setConnectAttempt((n) => n + 1)}
                  >
                    Retry Connection
                  </ThemeButton>
                </div>
              </div>
            </div>
          )}

          {connectionState === 'connected' && (
            <>
              {activeScreenShare && (
                <ScreenShareStage
                  publication={activeScreenShare.publication}
                  sharerName={activeScreenShare.sharerName}
                />
              )}

              <div
                className={cn(
                  'grid gap-3',
                  allParticipants.length <= 1
                    ? 'grid-cols-1 max-w-2xl mx-auto'
                    : allParticipants.length === 2
                      ? 'grid-cols-1 sm:grid-cols-2'
                      : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
                )}
              >
                {allParticipants.map(({ participant, isLocal }) => (
                  <ParticipantTile
                    key={participant.identity}
                    participant={participant}
                    isLocal={isLocal}
                    isSpeaking={activeSpeakers.has(participant.identity)}
                    isHandRaised={Boolean(raisedHands[participant.identity])}
                    isHost={participant.identity === meeting.host.id}
                  />
                ))}
              </div>
            </>
          )}

          {recordingStatus && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 px-3.5 py-2.5 text-xs text-foreground flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {isSummarizingAudio ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary shrink-0" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
                )}
                <span className="truncate">{recordingStatus}</span>
              </div>
              <button
                type="button"
                onClick={() => setRecordingStatus(null)}
                className="text-muted-foreground hover:text-foreground shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Collapsible Side Panel: Live Chat or Participants & Invites */}
        {sideTab !== 'none' && (
          <div className="w-full lg:w-88 shrink-0 border-t lg:border-t-0 lg:border-l border-border bg-card flex flex-col h-80 lg:h-full">
            <div className="px-3.5 py-2.5 border-b border-border flex items-center justify-between">
              <span className="text-xs font-bold text-foreground">
                {sideTab === 'chat' ? 'In-Meeting Chat' : 'Participants & Invites'}
              </span>
              <button
                type="button"
                onClick={() => setSideTab('none')}
                className="h-7 w-7 rounded-lg hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {sideTab === 'chat' ? (
              <>
                <div className="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
                  {chatMessages.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-8">
                      Messages sent here are delivered live to everyone in the call.
                    </p>
                  ) : (
                    chatMessages.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-xl border border-border/70 bg-muted/40 px-3 py-2 space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                          <span className="font-semibold text-foreground">
                            {m.senderName}
                          </span>
                          <span>
                            {new Date(m.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-foreground/90 break-words">
                          {m.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>
                <form
                  onSubmit={sendChatMessage}
                  className="p-2.5 border-t border-border flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Send a message..."
                    className="flex-1 h-9 rounded-lg border border-border bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <ThemeButton
                    type="submit"
                    variant="primary"
                    size="sm"
                    className="h-9 px-3"
                    disabled={!chatInput.trim()}
                  >
                    <Send className="h-3.5 w-3.5" />
                  </ThemeButton>
                </form>
              </>
            ) : (
              <div className="flex-1 overflow-y-auto p-3 space-y-4 custom-scrollbar">
                {/* Invite by Email (works for both workspace & outside users) */}
                <form onSubmit={handleInviteByEmail} className="space-y-2">
                  <div className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                    <UserPlus className="h-3.5 w-3.5 text-primary" />
                    <span>Invite Anyone (Workspace or Outside User)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ThemeInput
                      type="email"
                      placeholder="user@company.com"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      className="h-8 text-xs"
                    />
                    <ThemeButton
                      type="submit"
                      variant="primary"
                      size="sm"
                      className="h-8 px-2.5 shrink-0 text-xs"
                      isLoading={isInviting}
                      disabled={!inviteEmail.trim()}
                    >
                      Invite
                    </ThemeButton>
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-muted-foreground cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={inviteAddToWorkspace}
                      onChange={(e) => setInviteAddToWorkspace(e.target.checked)}
                      className="rounded border-border accent-primary"
                    />
                    <span>Also add user to this workspace</span>
                  </label>
                  {inviteFeedback && (
                    <p className="text-[11px] text-primary">{inviteFeedback}</p>
                  )}
                </form>

                {/* Quick Invite Workspace Members */}
                {workspaceMembers.filter((m) => !invitedIdsSet.has(m.userId)).length >
                  0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Quick Invite from Workspace
                    </div>
                    <div className="space-y-1">
                      {workspaceMembers
                        .filter((m) => !invitedIdsSet.has(m.userId))
                        .slice(0, 6)
                        .map((m) => (
                          <div
                            key={m.userId}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1.5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <ThemeAvatar
                                src={m.avatar}
                                name={m.name}
                                size="xs"
                              />
                              <span className="text-xs text-foreground truncate">
                                {m.name}
                              </span>
                            </div>
                            <ThemeButton
                              variant="outline"
                              size="sm"
                              className="h-6 px-2 text-[10px]"
                              disabled={isInviting}
                              onClick={() =>
                                void handleQuickInviteMember(m.userId, m.name)
                              }
                            >
                              Add
                            </ThemeButton>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* Participants List */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Meeting Roster ({invitedParticipants.length})
                  </div>
                  <div className="space-y-1.5">
                    {invitedParticipants.map((p) => (
                      <div
                        key={p.userId}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/25 px-2.5 py-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <ThemeAvatar src={p.avatar} name={p.name} size="xs" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-foreground truncate flex items-center gap-1.5">
                              <span className="truncate">{p.name}</span>
                              {p.role === 'host' && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-primary/15 text-primary font-bold">
                                  Host
                                </span>
                              )}
                              {!p.isWorkspaceMember && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-muted text-muted-foreground border border-border font-semibold">
                                  Guest
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              {p.isOnline ? 'Online in call' : 'Invited'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {!p.isWorkspaceMember && canRecord && (
                            <ThemeButton
                              variant="outline"
                              size="sm"
                              className="h-6 px-2 text-[10px]"
                              disabled={isAddingToWorkspace}
                              onClick={() =>
                                void onAddParticipantToWorkspace(p.userId)
                              }
                            >
                              + Workspace
                            </ThemeButton>
                          )}
                          {isHostOrAdmin && p.isOnline && p.role !== 'host' && (
                            <>
                              <Tooltip content="Mute participant">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onMuteParticipant({
                                      identity: p.userId,
                                      muted: true,
                                    })
                                  }
                                  className="h-6 w-6 rounded-md border border-border hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground"
                                >
                                  <VolumeX className="h-3 w-3" />
                                </button>
                              </Tooltip>
                              <Tooltip content="Remove from call">
                                <button
                                  type="button"
                                  onClick={() => void onRemoveParticipant(p.userId)}
                                  className="h-6 w-6 rounded-md border border-destructive/30 hover:bg-destructive/10 flex items-center justify-center text-destructive"
                                >
                                  <UserMinus className="h-3 w-3" />
                                </button>
                              </Tooltip>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Controls Dock */}
      <div className="shrink-0 px-4 sm:px-6 py-3.5 border-t border-border bg-card/95 backdrop-blur-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Tooltip content={micEnabled ? 'Mute Microphone' : 'Unmute Microphone'}>
            <button
              type="button"
              onClick={() => void toggleMic()}
              disabled={connectionState !== 'connected'}
              className={cn(
                'h-10 w-10 rounded-full border flex items-center justify-center transition-colors disabled:opacity-50',
                micEnabled
                  ? 'bg-card text-foreground border-border hover:bg-muted'
                  : 'bg-destructive text-destructive-foreground border-destructive'
              )}
            >
              {micEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            </button>
          </Tooltip>

          <Tooltip content={camEnabled ? 'Turn Off Camera' : 'Turn On Camera'}>
            <button
              type="button"
              onClick={() => void toggleCam()}
              disabled={connectionState !== 'connected'}
              className={cn(
                'h-10 w-10 rounded-full border flex items-center justify-center transition-colors disabled:opacity-50',
                camEnabled
                  ? 'bg-card text-foreground border-border hover:bg-muted'
                  : 'bg-muted text-muted-foreground border-border hover:text-foreground'
              )}
            >
              {camEnabled ? (
                <Video className="h-4 w-4" />
              ) : (
                <VideoOff className="h-4 w-4" />
              )}
            </button>
          </Tooltip>

          <Tooltip content={screenSharing ? 'Stop Screen Share' : 'Share Screen'}>
            <button
              type="button"
              onClick={() => void toggleScreenShare()}
              disabled={connectionState !== 'connected'}
              className={cn(
                'h-10 w-10 rounded-full border flex items-center justify-center transition-colors disabled:opacity-50',
                screenSharing
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-foreground border-border hover:bg-muted'
              )}
            >
              {screenSharing ? (
                <MonitorOff className="h-4 w-4" />
              ) : (
                <MonitorUp className="h-4 w-4" />
              )}
            </button>
          </Tooltip>

          <Tooltip content={handRaised ? 'Lower Hand' : 'Raise Hand'}>
            <button
              type="button"
              onClick={() => void toggleHand()}
              disabled={connectionState !== 'connected'}
              className={cn(
                'h-10 w-10 rounded-full border flex items-center justify-center transition-colors disabled:opacity-50',
                handRaised
                  ? 'bg-accent text-accent-foreground border-accent'
                  : 'bg-card text-foreground border-border hover:bg-muted'
              )}
            >
              <Hand className="h-4 w-4" />
            </button>
          </Tooltip>

          <div className="h-6 w-px bg-border/70 mx-1 hidden sm:block" />

          {/* Audio Capture for Multilingual AI Summary (Workspace Members Only — Outside Guests Excluded) */}
          {canRecord &&
            (isRecording ? (
              <ThemeButton
                variant="destructive"
                size="sm"
                className="h-10 rounded-full text-xs"
                leftIcon={<Square className="h-3.5 w-3.5 fill-current" />}
                isLoading={isSummarizingAudio}
                onClick={() => void stopRecordingAndSummarize()}
              >
                Stop &amp; Save to Only Me ({formatDuration(recordingSeconds)})
              </ThemeButton>
            ) : (
              <ThemeButton
                variant="outline"
                size="sm"
                className="h-10 rounded-full text-xs"
                leftIcon={<Sparkles className="h-3.5 w-3.5 text-primary" />}
                disabled={connectionState !== 'connected' || isSummarizingAudio}
                isLoading={isSummarizingAudio}
                loadingText="Saving & Summarizing..."
                onClick={() => void startAudioCapture()}
              >
                Record AI Summary
              </ThemeButton>
            ))}
        </div>

        <div className="flex items-center gap-2">
          <Tooltip content="In-Meeting Chat">
            <button
              type="button"
              onClick={() => {
                setSideTab((prev) => (prev === 'chat' ? 'none' : 'chat'))
                setUnreadChat(0)
              }}
              className={cn(
                'relative h-10 px-3 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors',
                sideTab === 'chat'
                  ? 'bg-primary/15 text-primary border-primary/40'
                  : 'bg-card text-foreground border-border hover:bg-muted'
              )}
            >
              <MessageSquare className="h-4 w-4" />
              <span className="hidden sm:inline">Chat</span>
              {unreadChat > 0 && (
                <span className="h-4 min-w-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                  {unreadChat}
                </span>
              )}
            </button>
          </Tooltip>

          <Tooltip content="Participants & Invite">
            <button
              type="button"
              onClick={() =>
                setSideTab((prev) =>
                  prev === 'participants' ? 'none' : 'participants'
                )
              }
              className={cn(
                'h-10 px-3 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors',
                sideTab === 'participants'
                  ? 'bg-primary/15 text-primary border-primary/40'
                  : 'bg-card text-foreground border-border hover:bg-muted'
              )}
            >
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">People</span>
            </button>
          </Tooltip>

          <ThemeButton
            variant="destructive"
            size="sm"
            className="h-10 rounded-full px-4 text-xs"
            leftIcon={<PhoneOff className="h-3.5 w-3.5" />}
            isLoading={isLeaving}
            loadingText="Leaving..."
            onClick={() => void handleLeaveClick()}
          >
            Leave Meeting
          </ThemeButton>
        </div>
      </div>
    </div>
  )
}
