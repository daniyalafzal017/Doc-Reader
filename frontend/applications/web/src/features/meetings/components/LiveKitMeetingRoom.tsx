import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FC,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { useReactMediaRecorder } from 'react-media-recorder'
import {
  DisconnectReason,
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
  ArrowLeft,
  Captions,
  Check,
  Circle,
  Copy,
  GripHorizontal,
  Hand,
  LayoutGrid,
  Loader2,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  MoreVertical,
  PhoneOff,
  Pin,
  PinOff,
  Send,
  Settings2,
  Smile,
  UserMinus,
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
  Tooltip,
  cn,
} from '@packages/library'
import { useWorkspaceMembers } from '../../workspace/hooks/useWorkspace'
import { meetingService } from '../services/meetingService'
import { InviteParticipantForm } from './InviteParticipantForm'
import type {
  MeetingLiveChatMessage,
  MeetingParticipant,
  MeetingSession,
} from '../types'

interface LiveKitMeetingRoomProps {
  meeting: MeetingSession
  roster: MeetingParticipant[]
  currentUserId: string
  isHostOrAdmin: boolean
  initialMic: boolean
  initialCam: boolean
  isMinimized: boolean
  onMinimize: () => void
  onMaximize: () => void
  onInvite: (payload: {
    emails?: string[]
    userIds?: string[]
    addToWorkspace?: boolean
  }) => Promise<unknown>
  isInviting?: boolean
  onMuteParticipant: (params: { identity: string; muted?: boolean }) => Promise<unknown>
  onRemoveParticipant: (identity: string) => Promise<unknown>
  onUploadRecording: (params: {
    audio: Blob
    filename: string
    durationSeconds: number
  }) => Promise<unknown>
  onLeave: () => Promise<void>
}

type SidePanel = 'none' | 'chat' | 'people'

interface FloatingReaction {
  id: string
  emoji: string
  senderName: string
  leftPct: number
}

interface CaptionItem {
  id: string
  senderName: string
  text: string
  timestamp: number
}

const REACTION_EMOJIS = ['👍', '❤️', '😂', '🎉', '👏', '🔥']

const SpeakingEqualizer: FC = () => (
  <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
    <span className="w-0.5 h-2 rounded-full bg-primary animate-bounce [animation-delay:0ms]" />
    <span className="w-0.5 h-3 rounded-full bg-accent animate-bounce [animation-delay:120ms]" />
    <span className="w-0.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:240ms]" />
  </span>
)

const ParticipantTile: FC<{
  participant: Participant
  isLocal: boolean
  isSpeaking: boolean
  isHandRaised: boolean
  isHost: boolean
  isPinned: boolean
  onTogglePin?: () => void
  compact?: boolean
}> = ({
  participant,
  isLocal,
  isSpeaking,
  isHandRaised,
  isHost,
  isPinned,
  onTogglePin,
  compact,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const cameraPub = participant.getTrackPublication(Track.Source.Camera)
  const micPub = participant.getTrackPublication(Track.Source.Microphone)
  const hasVideo = Boolean(cameraPub?.track && !cameraPub.isMuted)
  const isMicMuted = !micPub || micPub.isMuted

  let avatar = ''
  try {
    if (participant.metadata) {
      avatar = (JSON.parse(participant.metadata) as { avatar?: string }).avatar || ''
    }
  } catch {
    // ignore malformed metadata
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

  const displayName = participant.name || participant.identity

  return (
    <div
      className={cn(
        'group relative w-full h-full min-h-0 rounded-2xl border overflow-hidden flex items-center justify-center transition-all duration-300',
        hasVideo
          ? 'bg-card'
          : 'bg-gradient-to-br from-card via-card/95 to-primary/10',
        isSpeaking
          ? 'border-primary ring-2 ring-primary/80 shadow-[0_0_32px_-6px_hsl(var(--primary)/0.6)]'
          : 'border-border/80 shadow-md'
      )}
    >
      {/* Subtle ambient glow inside tile when speaking */}
      {isSpeaking && !hasVideo && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-primary/15 via-transparent to-accent/15 animate-pulse"
        />
      )}

      {hasVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={cn('h-full w-full object-cover', isLocal && 'scale-x-[-1]')}
        />
      ) : (
        <div className="relative flex flex-col items-center justify-center gap-2.5 p-4">
          <div className="relative flex items-center justify-center">
            {isSpeaking && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-3 rounded-full bg-gradient-to-tr from-primary/40 to-accent/40 animate-ping"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-1.5 rounded-full bg-gradient-to-tr from-primary via-accent to-primary blur-sm opacity-80"
                />
              </>
            )}
            <ThemeAvatar
              src={avatar}
              name={displayName}
              size={compact ? 'md' : 'lg'}
              className={cn(
                'relative transition-transform duration-200',
                isSpeaking && 'ring-2 ring-primary scale-105'
              )}
            />
          </div>
          {!compact && isSpeaking && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 border border-primary/30 px-2.5 py-0.5 text-[10px] font-semibold text-primary">
              <SpeakingEqualizer />
              Speaking
            </span>
          )}
        </div>
      )}
      {!isLocal && <audio ref={audioRef} autoPlay />}

      {/* Top badges & Pin toggle */}
      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {isHandRaised && (
            <span className="rounded-full bg-accent text-accent-foreground px-2 py-1 text-[10px] font-bold inline-flex items-center gap-1 shadow-md animate-bounce">
              <Hand className="h-3 w-3" /> Hand
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {onTogglePin && (
            <button
              type="button"
              onClick={onTogglePin}
              aria-label={isPinned ? 'Unpin participant' : 'Pin participant'}
              className={cn(
                'h-7 w-7 rounded-full border backdrop-blur-sm flex items-center justify-center transition-all',
                isPinned
                  ? 'bg-primary text-primary-foreground border-primary opacity-100'
                  : 'bg-background/75 text-foreground border-border opacity-0 group-hover:opacity-100 hover:bg-muted'
              )}
            >
              {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
            </button>
          )}
          {isMicMuted && (
            <span className="rounded-full bg-destructive/90 text-destructive-foreground border border-destructive p-1.5 shadow-sm">
              <MicOff className="h-3 w-3" />
            </span>
          )}
        </div>
      </div>

      {/* Bottom nameplate */}
      <div className="absolute bottom-2.5 left-2.5 max-w-[85%]">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg bg-background/80 backdrop-blur-md border px-2.5 py-1 font-medium text-foreground truncate',
            isSpeaking ? 'border-primary/60' : 'border-border/70',
            compact ? 'text-[10px]' : 'text-xs'
          )}
        >
          {isSpeaking && <SpeakingEqualizer />}
          <span className="truncate">
            {displayName}
            {isLocal ? ' (You)' : ''}
          </span>
          {isHost && (
            <span className="text-[9px] font-bold text-primary shrink-0">HOST</span>
          )}
        </span>
      </div>
    </div>
  )
}

const ScreenShareStage: FC<{ publication: TrackPublication; sharerName: string }> = ({
  publication,
  sharerName,
}) => {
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
    <div className="relative h-full w-full rounded-2xl border border-primary/40 bg-card/80 backdrop-blur-sm overflow-hidden shadow-xl">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="h-full w-full object-contain bg-background"
      />
      <span className="absolute top-3 left-3 rounded-full bg-background/85 backdrop-blur-sm border border-border px-3 py-1 text-xs font-semibold text-foreground inline-flex items-center gap-1.5">
        <MonitorUp className="h-3.5 w-3.5 text-primary" />
        {sharerName} is presenting
      </span>
    </div>
  )
}

function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

function gridColumns(count: number): string {
  if (count <= 1) return 'grid-cols-1'
  if (count <= 4) return 'grid-cols-1 sm:grid-cols-2'
  if (count <= 9) return 'grid-cols-2 lg:grid-cols-3'
  return 'grid-cols-2 lg:grid-cols-4'
}

const ControlButton: FC<{
  label: string
  active?: boolean
  danger?: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}> = ({ label, active, danger, disabled, onClick, children }) => (
  <Tooltip content={label}>
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'h-11 w-11 sm:h-12 sm:w-12 rounded-full border flex items-center justify-center transition-all disabled:opacity-50 shrink-0 cursor-pointer',
        danger
          ? 'bg-destructive text-destructive-foreground border-destructive shadow-md'
          : active
            ? 'bg-primary text-primary-foreground border-primary shadow-md'
            : 'bg-card/90 text-foreground border-border hover:bg-muted'
      )}
    >
      {children}
    </button>
  </Tooltip>
)

export const LiveKitMeetingRoom: FC<LiveKitMeetingRoomProps> = ({
  meeting,
  roster,
  currentUserId,
  isHostOrAdmin,
  initialMic,
  initialCam,
  isMinimized,
  onMinimize,
  onMaximize,
  onInvite,
  isInviting = false,
  onMuteParticipant,
  onRemoveParticipant,
  onUploadRecording,
  onLeave,
}) => {
  const isHost = meeting.host.id === currentUserId
  const roomRef = useRef<Room | null>(null)
  const [connectionState, setConnectionState] = useState<
    'connecting' | 'connected' | 'error'
  >('connecting')
  const [connectionError, setConnectionError] = useState<string | null>(null)
  const [serverUrlUsed, setServerUrlUsed] = useState('')
  const [connectAttempt, setConnectAttempt] = useState(0)

  const [, setRenderTick] = useState(0)
  const forceUpdate = useCallback(() => setRenderTick((t) => t + 1), [])

  const [micEnabled, setMicEnabled] = useState(initialMic)
  const [camEnabled, setCamEnabled] = useState(initialCam)
  const [screenSharing, setScreenSharing] = useState(false)
  const [handRaised, setHandRaised] = useState(false)
  const [raisedHands, setRaisedHands] = useState<Record<string, boolean>>({})
  const [activeSpeakers, setActiveSpeakers] = useState<Set<string>>(new Set())
  const [pinnedIdentity, setPinnedIdentity] = useState<string | null>(null)
  const [layoutMode, setLayoutMode] = useState<'grid' | 'spotlight'>('grid')
  const [deviceNotice, setDeviceNotice] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)

  // Emoji reactions, live captions, & mobile overflow menu
  const [showReactions, setShowReactions] = useState(false)
  const [showMobileMore, setShowMobileMore] = useState(false)
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([])
  const [captionsEnabled, setCaptionsEnabled] = useState(false)
  const [liveCaption, setLiveCaption] = useState<CaptionItem | null>(null)
  const speechRecRef = useRef<{ stop: () => void } | null>(null)

  // Device settings popover (switch mic / cam)
  const [showSettings, setShowSettings] = useState(false)
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([])
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedAudioId, setSelectedAudioId] = useState('')
  const [selectedVideoId, setSelectedVideoId] = useState('')

  const [panel, setPanel] = useState<SidePanel>('none')
  const panelRef = useRef<SidePanel>('none')
  const [chatMessages, setChatMessages] = useState<MeetingLiveChatMessage[]>([])
  const [unreadChat, setUnreadChat] = useState(0)
  const [chatInput, setChatInput] = useState('')

  const [clock, setClock] = useState(() => new Date())
  const [isLeaving, setIsLeaving] = useState(false)
  const [leavingStatus, setLeavingStatus] = useState('')

  // Draggable PiP floating mini-window position
  const [pipPos, setPipPos] = useState<{ x: number; y: number } | null>(null)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    origX: number
    origY: number
  } | null>(null)
  const pipCardRef = useRef<HTMLDivElement | null>(null)

  // Audio recording powered by react-media-recorder
  const recordStartRef = useRef<number>(0)
  const recordTimerRef = useRef<number | null>(null)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const pendingUploadResolveRef = useRef<(() => void) | null>(null)
  const autoRecordStartedRef = useRef(false)

  const handleRecordingStop = useCallback(
    (_blobUrl: string, blob: Blob) => {
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current)
        recordTimerRef.current = null
      }
      const duration = Math.max(
        1,
        Math.round((Date.now() - recordStartRef.current) / 1000)
      )
      const finish = () => {
        pendingUploadResolveRef.current?.()
        pendingUploadResolveRef.current = null
      }
      if (!blob || blob.size < 1024) {
        finish()
        return
      }
      void onUploadRecording({
        audio: blob,
        filename: `${meeting.id}-${Date.now()}.webm`,
        durationSeconds: duration,
      })
        .catch(() => {
          setDeviceNotice('Could not save the audio recording. Please try again.')
        })
        .finally(finish)
    },
    [meeting.id, onUploadRecording]
  )

  const {
    status: recorderStatus,
    startRecording: startMediaRecorder,
    stopRecording: stopMediaRecorder,
  } = useReactMediaRecorder({
    audio: true,
    video: false,
    blobPropertyBag: { type: 'audio/webm' },
    onStop: handleRecordingStop,
  })

  const isRecording = recorderStatus === 'recording'

  const beginRecording = useCallback(() => {
    if (recorderStatus === 'recording') return
    recordStartRef.current = Date.now()
    setRecordingSeconds(0)
    startMediaRecorder()
    if (recordTimerRef.current) window.clearInterval(recordTimerRef.current)
    recordTimerRef.current = window.setInterval(() => {
      setRecordingSeconds(Math.round((Date.now() - recordStartRef.current) / 1000))
    }, 1000)
  }, [recorderStatus, startMediaRecorder])

  const finishRecordingAndAwaitUpload = useCallback(async () => {
    if (recorderStatus !== 'recording') return
    await new Promise<void>((resolve) => {
      pendingUploadResolveRef.current = resolve
      stopMediaRecorder()
      // Safety timeout so leaving never hangs
      window.setTimeout(() => {
        if (pendingUploadResolveRef.current) {
          pendingUploadResolveRef.current()
          pendingUploadResolveRef.current = null
        }
      }, 10_000)
    })
  }, [recorderStatus, stopMediaRecorder])

  const { members: workspaceMembers } = useWorkspaceMembers(
    meeting.workspaceId,
    { page: 1, limit: 30 },
    panel === 'people'
  )

  useEffect(() => {
    panelRef.current = panel
  }, [panel])

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  // Load media devices when settings popover opens
  useEffect(() => {
    if (!showSettings || !navigator.mediaDevices?.enumerateDevices) return
    navigator.mediaDevices
      .enumerateDevices()
      .then((list) => {
        setAudioDevices(list.filter((d) => d.kind === 'audioinput'))
        setVideoDevices(list.filter((d) => d.kind === 'videoinput'))
      })
      .catch(() => {})
  }, [showSettings])

  // Live Captions via Web Speech API (broadcast over LiveKit DataChannel)
  useEffect(() => {
    if (!captionsEnabled || connectionState !== 'connected') {
      speechRecRef.current?.stop()
      speechRecRef.current = null
      return
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition
    if (!SpeechRec) {
      setDeviceNotice('Live captions are not supported in this browser.')
      setCaptionsEnabled(false)
      return
    }
    const rec = new SpeechRec() as {
      continuous: boolean
      interimResults: boolean
      onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null
      onerror: (() => void) | null
      onend: (() => void) | null
      start: () => void
      stop: () => void
    }
    rec.continuous = true
    rec.interimResults = true
    rec.onresult = (ev) => {
      const last = ev.results[ev.results.length - 1]
      const text = last?.[0]?.transcript?.trim()
      if (!text) return
      const lp = roomRef.current?.localParticipant
      const senderName = lp?.name || 'You'
      setLiveCaption({
        id: `cap_${Date.now()}`,
        senderName,
        text,
        timestamp: Date.now(),
      })
      if (lp) {
        void lp
          .publishData(
            new TextEncoder().encode(JSON.stringify({ type: 'caption', text })),
            { reliable: false }
          )
          .catch(() => {})
      }
    }
    rec.onerror = () => {}
    rec.onend = () => {
      if (captionsEnabled && speechRecRef.current === rec) {
        try {
          rec.start()
        } catch {
          // ignore restart race
        }
      }
    }
    try {
      rec.start()
      speechRecRef.current = rec
    } catch {
      setCaptionsEnabled(false)
    }
    return () => {
      speechRecRef.current = null
      try {
        rec.stop()
      } catch {
        // ignore
      }
    }
  }, [captionsEnabled, connectionState])

  // Auto-fade old caption after 5s
  useEffect(() => {
    if (!liveCaption) return
    const t = window.setTimeout(() => setLiveCaption(null), 5000)
    return () => window.clearTimeout(t)
  }, [liveCaption])

  const pushReaction = useCallback((emoji: string, senderName: string) => {
    const id = `rx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    const leftPct = 15 + Math.random() * 70
    setFloatingReactions((prev) => [...prev, { id, emoji, senderName, leftPct }])
    window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== id))
    }, 2800)
  }, [])

  // Connect to LiveKit room
  useEffect(() => {
    let cancelled = false
    const room = new Room({ adaptiveStream: true, dynacast: true })
    roomRef.current = room

    room.on(RoomEvent.ParticipantConnected, forceUpdate)
    room.on(RoomEvent.ParticipantDisconnected, forceUpdate)
    room.on(RoomEvent.TrackPublished, forceUpdate)
    room.on(RoomEvent.TrackUnpublished, forceUpdate)
    room.on(RoomEvent.TrackMuted, forceUpdate)
    room.on(RoomEvent.TrackUnmuted, forceUpdate)
    room.on(RoomEvent.TrackSubscribed, (_track: RemoteTrack) => forceUpdate())
    room.on(RoomEvent.TrackUnsubscribed, forceUpdate)
    room.on(RoomEvent.LocalTrackPublished, forceUpdate)
    room.on(RoomEvent.LocalTrackUnpublished, forceUpdate)
    room.on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
      setActiveSpeakers(new Set(speakers.map((s) => s.identity)))
    })
    room.on(RoomEvent.Disconnected, (reason?: DisconnectReason) => {
      if (cancelled) return
      if (reason === DisconnectReason.PARTICIPANT_REMOVED) {
        setConnectionState('error')
        setConnectionError(
          'You were removed from this meeting by the creator. You cannot rejoin for 5 minutes.'
        )
      }
      forceUpdate()
    })
    room.on(
      RoomEvent.DataReceived,
      (payload: Uint8Array, participant?: RemoteParticipant) => {
        try {
          const decoded = JSON.parse(new TextDecoder().decode(payload)) as {
            type?: string
            text?: string
            raised?: boolean
            emoji?: string
          }
          const senderName = participant?.name || 'Participant'
          if (decoded.type === 'chat' && decoded.text) {
            setChatMessages((prev) => [
              ...prev,
              {
                id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                senderIdentity: participant?.identity || 'unknown',
                senderName,
                text: decoded.text as string,
                timestamp: Date.now(),
              },
            ])
            if (panelRef.current !== 'chat') setUnreadChat((u) => u + 1)
          } else if (decoded.type === 'hand' && participant?.identity) {
            setRaisedHands((prev) => ({
              ...prev,
              [participant.identity]: Boolean(decoded.raised),
            }))
          } else if (decoded.type === 'reaction' && decoded.emoji) {
            pushReaction(decoded.emoji, senderName)
          } else if (decoded.type === 'caption' && decoded.text) {
            setLiveCaption({
              id: `cap_${Date.now()}`,
              senderName,
              text: decoded.text,
              timestamp: Date.now(),
            })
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

        await room.connect(tokenRes.serverUrl, tokenRes.token)
        if (cancelled) {
          await room.disconnect()
          return
        }

        if (initialMic) {
          try {
            await room.localParticipant.setMicrophoneEnabled(true)
          } catch {
            setMicEnabled(false)
            setDeviceNotice('Microphone access was blocked by your browser.')
          }
        }
        if (initialCam) {
          try {
            await room.localParticipant.setCameraEnabled(true)
          } catch {
            setCamEnabled(false)
            setDeviceNotice('Camera access was blocked by your browser.')
          }
        }

        setConnectionState('connected')
        forceUpdate()

        if (isHost && !autoRecordStartedRef.current) {
          autoRecordStartedRef.current = true
          beginRecording()
        }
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
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current)
      speechRecRef.current?.stop()
      void room.disconnect()
      roomRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectAttempt, meeting.id])

  const toggleMic = async () => {
    const lp = roomRef.current?.localParticipant
    if (!lp) return
    const next = !micEnabled
    try {
      await lp.setMicrophoneEnabled(next)
      setMicEnabled(next)
      forceUpdate()
    } catch {
      setDeviceNotice('Microphone access was blocked by your browser.')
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
      setDeviceNotice('Camera access was blocked by your browser.')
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
    await lp
      .publishData(
        new TextEncoder().encode(JSON.stringify({ type: 'hand', raised: next })),
        { reliable: true }
      )
      .catch(() => {})
  }

  const sendReaction = async (emoji: string) => {
    const lp = roomRef.current?.localParticipant
    pushReaction(emoji, lp?.name || 'You')
    setShowReactions(false)
    if (lp) {
      await lp
        .publishData(
          new TextEncoder().encode(JSON.stringify({ type: 'reaction', emoji })),
          { reliable: true }
        )
        .catch(() => {})
    }
  }

  const switchDevice = async (kind: 'audioinput' | 'videoinput', deviceId: string) => {
    const room = roomRef.current
    if (!room || !deviceId) return
    try {
      await room.switchActiveDevice(kind, deviceId)
      if (kind === 'audioinput') setSelectedAudioId(deviceId)
      else setSelectedVideoId(deviceId)
    } catch {
      setDeviceNotice('Could not switch media device.')
    }
  }

  const toggleRecording = async () => {
    if (!isHost) return
    if (isRecording) {
      await finishRecordingAndAwaitUpload()
    } else {
      beginRecording()
    }
  }

  const sendChat = async (e: FormEvent) => {
    e.preventDefault()
    const lp = roomRef.current?.localParticipant
    const text = chatInput.trim()
    if (!lp || !text) return
    await lp
      .publishData(new TextEncoder().encode(JSON.stringify({ type: 'chat', text })), {
        reliable: true,
      })
      .catch(() => {})
    setChatMessages((prev) => [
      ...prev,
      {
        id: `local_${Date.now()}`,
        senderIdentity: lp.identity,
        senderName: 'You',
        text,
        timestamp: Date.now(),
        isLocal: true,
      },
    ])
    setChatInput('')
  }

  const copyMeetingLink = async () => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/meetings/${meeting.ref || meeting.id}?join=1`
      )
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  const openPanel = (next: SidePanel) => {
    setPanel((prev) => (prev === next ? 'none' : next))
    if (next === 'chat') setUnreadChat(0)
  }

  const handleLeave = async () => {
    if (isLeaving) return
    setIsLeaving(true)
    try {
      if (isRecording) {
        setLeavingStatus('Saving meeting audio recording...')
        await finishRecordingAndAwaitUpload().catch(() => {})
      }
      setLeavingStatus('Leaving meeting...')
      await roomRef.current?.disconnect().catch(() => {})
      await onLeave()
    } finally {
      setIsLeaving(false)
    }
  }

  // Draggable PiP pointer handlers
  const handlePipPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const card = pipCardRef.current
    if (!card) return
    const rect = card.getBoundingClientRect()
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePipPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    const card = pipCardRef.current
    if (!drag || !card) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    const maxX = Math.max(8, window.innerWidth - card.offsetWidth - 8)
    const maxY = Math.max(8, window.innerHeight - card.offsetHeight - 8)
    setPipPos({
      x: Math.min(maxX, Math.max(8, drag.origX + dx)),
      y: Math.min(maxY, Math.max(8, drag.origY + dy)),
    })
  }

  const handlePipPointerUp = () => {
    dragRef.current = null
  }

  const room = roomRef.current
  const tiles: Array<{ participant: Participant; isLocal: boolean }> = []
  if (room && connectionState === 'connected') {
    tiles.push({ participant: room.localParticipant as LocalParticipant, isLocal: true })
    for (const rp of room.remoteParticipants.values()) {
      tiles.push({ participant: rp, isLocal: false })
    }
  }

  let screenShare: { publication: TrackPublication; sharerName: string } | null = null
  for (const { participant } of tiles) {
    const pub = participant.getTrackPublication(Track.Source.ScreenShare)
    if (pub?.track && !pub.isMuted) {
      screenShare = {
        publication: pub,
        sharerName: participant.name || participant.identity,
      }
      break
    }
  }

  // Spotlight participant (pinned, or active speaker when in spotlight mode)
  const spotlightTile = useMemo(() => {
    if (pinnedIdentity) {
      return tiles.find((t) => t.participant.identity === pinnedIdentity) || null
    }
    if (layoutMode === 'spotlight' && tiles.length > 1) {
      return (
        tiles.find((t) => activeSpeakers.has(t.participant.identity)) ||
        tiles.find((t) => !t.isLocal) ||
        tiles[0] ||
        null
      )
    }
    return null
  }, [activeSpeakers, layoutMode, pinnedIdentity, tiles])

  const rosterIds = useMemo(() => new Set(roster.map((p) => p.userId)), [roster])
  const invitableMembers = workspaceMembers.filter((m) => !rosterIds.has(m.userId))

  // Featured participant for minimized floating PiP card
  const pipFeaturedTile =
    tiles.find((t) => activeSpeakers.has(t.participant.identity)) ||
    tiles.find((t) => !t.isLocal) ||
    tiles[0] ||
    null

  // ---------------------------------------------------------------------------
  // MINIMIZED FLOATING DRAGGABLE MINI-WINDOW (User clicked "Back" to App)
  // ---------------------------------------------------------------------------
  if (isMinimized) {
    return (
      <div
        ref={pipCardRef}
        style={
          pipPos
            ? { left: `${pipPos.x}px`, top: `${pipPos.y}px` }
            : undefined
        }
        className={cn(
          'fixed z-[55] w-[calc(100vw-1.5rem)] max-w-[340px] sm:w-96 sm:max-w-none rounded-2xl border border-primary/40 bg-gradient-to-br from-card via-card to-primary/10 shadow-2xl overflow-hidden flex flex-col select-none animate-in zoom-in-95 duration-200',
          !pipPos && 'bottom-20 right-3 sm:bottom-24 sm:right-6'
        )}
      >
        {/* Draggable header bar */}
        <div
          onPointerDown={handlePipPointerDown}
          onPointerMove={handlePipPointerMove}
          onPointerUp={handlePipPointerUp}
          onPointerCancel={handlePipPointerUp}
          className="px-3 py-2 border-b border-border/70 bg-muted/50 backdrop-blur-sm flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing touch-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <GripHorizontal className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            <span className="h-2 w-2 rounded-full bg-primary animate-pulse shrink-0" />
            <span className="text-xs font-bold text-foreground truncate">
              {meeting.title}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isRecording && (
              <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">
                <Circle className="h-2 w-2 fill-current animate-pulse" />
                {formatDuration(recordingSeconds)}
              </span>
            )}
            <Tooltip content="Return to full screen">
              <button
                type="button"
                onClick={onMaximize}
                className="h-7 w-7 rounded-lg hover:bg-muted flex items-center justify-center text-foreground"
                aria-label="Maximize meeting"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Mini live tile */}
        <div className="h-44 p-2.5 bg-gradient-to-br from-background/60 via-primary/5 to-accent/10">
          {pipFeaturedTile ? (
            <ParticipantTile
              participant={pipFeaturedTile.participant}
              isLocal={pipFeaturedTile.isLocal}
              isSpeaking={activeSpeakers.has(pipFeaturedTile.participant.identity)}
              isHandRaised={Boolean(raisedHands[pipFeaturedTile.participant.identity])}
              isHost={pipFeaturedTile.participant.identity === meeting.host.id}
              isPinned={false}
              compact
            />
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
              {connectionState === 'connecting' ? 'Connecting...' : 'Meeting active'}
            </div>
          )}
        </div>

        {/* Hidden audio elements for non-featured remote participants so audio never drops */}
        <div className="hidden">
          {tiles
            .filter(
              (t) =>
                !t.isLocal &&
                t.participant.identity !== pipFeaturedTile?.participant.identity
            )
            .map((t) => (
              <ParticipantTile
                key={t.participant.identity}
                participant={t.participant}
                isLocal={false}
                isSpeaking={false}
                isHandRaised={false}
                isHost={false}
                isPinned={false}
                compact
              />
            ))}
        </div>

        {/* Mini quick controls */}
        <div className="px-3 py-2 border-t border-border/70 bg-card/90 flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">
            {tiles.length || 1} in call
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void toggleMic()}
              className={cn(
                'h-8 w-8 rounded-full border flex items-center justify-center transition-colors',
                micEnabled
                  ? 'bg-card text-foreground border-border hover:bg-muted'
                  : 'bg-destructive text-destructive-foreground border-destructive'
              )}
              aria-label={micEnabled ? 'Mute' : 'Unmute'}
            >
              {micEnabled ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => void toggleCam()}
              className={cn(
                'h-8 w-8 rounded-full border flex items-center justify-center transition-colors',
                camEnabled
                  ? 'bg-card text-foreground border-border hover:bg-muted'
                  : 'bg-muted text-muted-foreground border-border'
              )}
              aria-label={camEnabled ? 'Camera off' : 'Camera on'}
            >
              {camEnabled ? (
                <Video className="h-3.5 w-3.5" />
              ) : (
                <VideoOff className="h-3.5 w-3.5" />
              )}
            </button>
            <ThemeButton
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs"
              onClick={onMaximize}
            >
              Expand
            </ThemeButton>
            <button
              type="button"
              onClick={() => void handleLeave()}
              disabled={isLeaving}
              className="h-8 w-8 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center hover:opacity-90 disabled:opacity-50"
              aria-label="Leave meeting"
            >
              {isLeaving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PhoneOff className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ---------------------------------------------------------------------------
  // FULL-SCREEN GOOGLE MEET STYLE ROOM WITH SOLID GRADIENT BACKGROUND
  // ---------------------------------------------------------------------------
  return (
    <div
      style={{
        backgroundImage:
          'linear-gradient(135deg, var(--background) 0%, var(--card) 45%, var(--brand-100) 100%)',
      }}
      className="fixed inset-0 z-[60] bg-background flex flex-col overflow-hidden animate-in fade-in-0 duration-200"
    >
      {/* Top bar with Back to App (Minimize to Draggable PiP) */}
      <div className="relative z-10 shrink-0 h-14 px-4 sm:px-6 flex items-center justify-between gap-3 border-b border-border bg-card">
        <div className="flex items-center gap-2.5 min-w-0">
          <Tooltip content="Back to App (keep meeting floating)">
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs rounded-full shrink-0"
              leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
              onClick={onMinimize}
            >
              <span className="hidden sm:inline">Back to App</span>
            </ThemeButton>
          </Tooltip>

          <span className="h-4 w-px bg-border/70 hidden sm:block" />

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
          <span className="text-sm font-bold text-foreground truncate">
            {meeting.title}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isRecording && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/15 border border-destructive/30 px-3 py-1 text-xs font-semibold text-destructive">
              <Circle className="h-2.5 w-2.5 fill-current animate-pulse" />
              REC {formatDuration(recordingSeconds)}
            </span>
          )}
          <ThemeButton
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-full text-xs hidden md:inline-flex"
            leftIcon={
              copiedLink ? (
                <Check className="h-3.5 w-3.5 text-primary" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )
            }
            onClick={() => void copyMeetingLink()}
          >
            {copiedLink ? 'Copied' : 'Copy Link'}
          </ThemeButton>
        </div>
      </div>

      {/* Stage + Side Panel */}
      <div className="relative z-10 flex-1 min-h-0 flex gap-3 px-3 sm:px-6 py-3">
        <div className="relative flex-1 min-w-0 min-h-0 flex flex-col gap-3">
          {/* Floating Emoji Reactions Layer */}
          {floatingReactions.length > 0 && (
            <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
              {floatingReactions.map((r) => (
                <div
                  key={r.id}
                  style={{ left: `${r.leftPct}%` }}
                  className="absolute bottom-6 flex flex-col items-center animate-in fade-in-0 slide-in-from-bottom-12 duration-700"
                >
                  <span className="text-3xl drop-shadow-md">{r.emoji}</span>
                  <span className="mt-0.5 rounded-full bg-background/80 border border-border px-2 py-0.5 text-[10px] font-medium text-foreground">
                    {r.senderName}
                  </span>
                </div>
              ))}
            </div>
          )}

          {connectionState === 'connecting' && (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center">
              <Spinner size="lg" />
              <p className="text-sm font-semibold text-foreground">Joining meeting...</p>
              <p className="text-xs text-muted-foreground">
                Establishing a secure live connection.
              </p>
            </div>
          )}

          {connectionState === 'error' && (
            <div className="flex-1 flex items-center justify-center">
              <div className="max-w-md rounded-2xl border border-destructive/30 bg-card/90 backdrop-blur-md p-6 text-center space-y-3 shadow-xl">
                <div className="h-11 w-11 rounded-full bg-destructive/15 text-destructive flex items-center justify-center mx-auto">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <p className="text-sm font-bold text-foreground">
                  Could not connect to the meeting server
                </p>
                <p className="text-xs text-muted-foreground break-words">
                  {connectionError}
                </p>
                {serverUrlUsed && (
                  <p className="text-[11px] font-mono text-muted-foreground">
                    {serverUrlUsed}
                  </p>
                )}
                <div className="flex justify-center gap-2 pt-1">
                  <ThemeButton
                    variant="primary"
                    size="sm"
                    onClick={() => setConnectAttempt((n) => n + 1)}
                  >
                    Try again
                  </ThemeButton>
                  <ThemeButton variant="outline" size="sm" onClick={() => void onLeave()}>
                    Back
                  </ThemeButton>
                </div>
              </div>
            </div>
          )}

          {connectionState === 'connected' && (
            <>
              {screenShare ? (
                <>
                  <div className="flex-1 min-h-0">
                    <ScreenShareStage
                      publication={screenShare.publication}
                      sharerName={screenShare.sharerName}
                    />
                  </div>
                  <div className="shrink-0 h-28 sm:h-32 flex gap-2 overflow-x-auto custom-scrollbar">
                    {tiles.map(({ participant, isLocal }) => (
                      <div
                        key={participant.identity}
                        className="h-full aspect-video shrink-0"
                      >
                        <ParticipantTile
                          participant={participant}
                          isLocal={isLocal}
                          isSpeaking={activeSpeakers.has(participant.identity)}
                          isHandRaised={Boolean(raisedHands[participant.identity])}
                          isHost={participant.identity === meeting.host.id}
                          isPinned={pinnedIdentity === participant.identity}
                          onTogglePin={() =>
                            setPinnedIdentity((prev) =>
                              prev === participant.identity ? null : participant.identity
                            )
                          }
                          compact
                        />
                      </div>
                    ))}
                  </div>
                </>
              ) : spotlightTile ? (
                <>
                  <div className="flex-1 min-h-0">
                    <ParticipantTile
                      participant={spotlightTile.participant}
                      isLocal={spotlightTile.isLocal}
                      isSpeaking={activeSpeakers.has(spotlightTile.participant.identity)}
                      isHandRaised={Boolean(
                        raisedHands[spotlightTile.participant.identity]
                      )}
                      isHost={spotlightTile.participant.identity === meeting.host.id}
                      isPinned={pinnedIdentity === spotlightTile.participant.identity}
                      onTogglePin={() =>
                        setPinnedIdentity((prev) =>
                          prev === spotlightTile.participant.identity
                            ? null
                            : spotlightTile.participant.identity
                        )
                      }
                    />
                  </div>
                  {tiles.length > 1 && (
                    <div className="shrink-0 h-28 sm:h-32 flex gap-2 overflow-x-auto custom-scrollbar">
                      {tiles
                        .filter(
                          (t) =>
                            t.participant.identity !==
                            spotlightTile.participant.identity
                        )
                        .map(({ participant, isLocal }) => (
                          <div
                            key={participant.identity}
                            className="h-full aspect-video shrink-0"
                          >
                            <ParticipantTile
                              participant={participant}
                              isLocal={isLocal}
                              isSpeaking={activeSpeakers.has(participant.identity)}
                              isHandRaised={Boolean(raisedHands[participant.identity])}
                              isHost={participant.identity === meeting.host.id}
                              isPinned={pinnedIdentity === participant.identity}
                              onTogglePin={() =>
                                setPinnedIdentity((prev) =>
                                  prev === participant.identity
                                    ? null
                                    : participant.identity
                                )
                              }
                              compact
                            />
                          </div>
                        ))}
                    </div>
                  )}
                </>
              ) : (
                <div
                  className={cn(
                    'flex-1 min-h-0 grid gap-3 auto-rows-fr content-center',
                    gridColumns(tiles.length),
                    tiles.length === 1 && 'max-w-4xl w-full mx-auto'
                  )}
                >
                  {tiles.map(({ participant, isLocal }) => (
                    <div
                      key={participant.identity}
                      className="min-h-0 aspect-video lg:aspect-auto"
                    >
                      <ParticipantTile
                        participant={participant}
                        isLocal={isLocal}
                        isSpeaking={activeSpeakers.has(participant.identity)}
                        isHandRaised={Boolean(raisedHands[participant.identity])}
                        isHost={participant.identity === meeting.host.id}
                        isPinned={pinnedIdentity === participant.identity}
                        onTogglePin={() =>
                          setPinnedIdentity((prev) =>
                            prev === participant.identity ? null : participant.identity
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Live Captions Bar (CC) */}
          {liveCaption && (
            <div className="shrink-0 mx-auto max-w-2xl rounded-xl bg-background/85 backdrop-blur-md border border-border px-4 py-2 text-center shadow-lg">
              <span className="text-[11px] font-bold text-primary mr-2">
                {liveCaption.senderName}:
              </span>
              <span className="text-xs sm:text-sm text-foreground">
                {liveCaption.text}
              </span>
            </div>
          )}

          {deviceNotice && (
            <div className="shrink-0 rounded-xl border border-border bg-card/90 px-3.5 py-2 text-xs text-foreground flex items-center justify-between gap-2">
              <span>{deviceNotice}</span>
              <button
                type="button"
                onClick={() => setDeviceNotice(null)}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Dismiss"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Side panel: Chat / People (full-screen sheet on mobile, docked drawer on desktop) */}
        {panel !== 'none' && (
          <aside className="fixed inset-0 z-40 sm:absolute sm:inset-x-auto sm:top-3 sm:bottom-3 sm:right-6 sm:z-20 sm:w-96 lg:static lg:w-96 shrink-0 sm:rounded-2xl border-0 sm:border border-border bg-card shadow-xl flex flex-col overflow-hidden animate-in slide-in-from-right-4 duration-200">
            <div className="shrink-0 px-4 py-3 border-b border-border flex items-center justify-between">
              <h2 className="text-sm font-bold text-foreground">
                {panel === 'chat'
                  ? 'In-call messages'
                  : `People (${tiles.length || roster.length})`}
              </h2>
              <button
                type="button"
                onClick={() => setPanel('none')}
                className="h-8 w-8 rounded-full hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground"
                aria-label="Close panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {panel === 'chat' ? (
              <>
                <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
                  {chatMessages.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-10 px-4">
                      Messages are visible to everyone in the call.
                    </p>
                  ) : (
                    chatMessages.map((m) => (
                      <div
                        key={m.id}
                        className={cn('flex flex-col gap-0.5', m.isLocal && 'items-end')}
                      >
                        <span className="text-[10px] text-muted-foreground">
                          {m.senderName} •{' '}
                          {new Date(m.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <p
                          className={cn(
                            'max-w-[85%] rounded-2xl px-3 py-2 text-xs break-words',
                            m.isLocal
                              ? 'bg-primary text-primary-foreground rounded-br-sm'
                              : 'bg-muted text-foreground rounded-bl-sm'
                          )}
                        >
                          {m.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>
                <form
                  onSubmit={sendChat}
                  className="shrink-0 p-3 border-t border-border flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Send a message"
                    className="flex-1 h-10 rounded-full border border-border bg-background px-4 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <ThemeButton
                    type="submit"
                    variant="primary"
                    size="sm"
                    className="h-10 w-10 rounded-full p-0"
                    disabled={!chatInput.trim()}
                    aria-label="Send message"
                  >
                    <Send className="h-4 w-4" />
                  </ThemeButton>
                </form>
              </>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5 custom-scrollbar">
                <InviteParticipantForm onInvite={onInvite} isInviting={isInviting} />

                {invitableMembers.length > 0 && (
                  <div className="space-y-1.5">
                    <h3 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Workspace members
                    </h3>
                    {invitableMembers.slice(0, 6).map((m) => (
                      <div
                        key={m.userId}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/30 px-2.5 py-1.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <ThemeAvatar src={m.avatar} name={m.name} size="xs" />
                          <span className="text-xs text-foreground truncate">{m.name}</span>
                        </div>
                        <ThemeButton
                          variant="outline"
                          size="sm"
                          className="h-6 px-2 text-[10px]"
                          disabled={isInviting}
                          onClick={() => void onInvite({ userIds: [m.userId] })}
                        >
                          Invite
                        </ThemeButton>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <h3 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    In this meeting
                  </h3>
                  {roster.map((p) => (
                    <div
                      key={p.userId}
                      className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-muted/40"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ThemeAvatar src={p.avatar} name={p.name} size="xs" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-foreground truncate">
                            {p.name}
                            {p.userId === currentUserId ? ' (You)' : ''}
                            {p.role === 'host' && (
                              <span className="ml-1.5 text-[9px] font-bold text-primary">
                                HOST
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {p.isOnline ? 'In the call' : 'Invited'}
                          </div>
                        </div>
                      </div>
                      {isHost &&
                        p.role !== 'host' &&
                        p.userId !== currentUserId && (
                          <div className="flex items-center gap-1 shrink-0">
                            {p.isOnline && (
                              <Tooltip content="Mute">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onMuteParticipant({
                                      identity: p.userId,
                                      muted: true,
                                    })
                                  }
                                  className="h-7 w-7 rounded-full border border-border hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground"
                                >
                                  <VolumeX className="h-3.5 w-3.5" />
                                </button>
                              </Tooltip>
                            )}
                            <Tooltip content="Remove from meeting (5-min rejoin block)">
                              <button
                                type="button"
                                onClick={() => void onRemoveParticipant(p.userId)}
                                className="h-7 w-7 rounded-full border border-destructive/30 hover:bg-destructive/10 flex items-center justify-center text-destructive"
                              >
                                <UserMinus className="h-3.5 w-3.5" />
                              </button>
                            </Tooltip>
                          </div>
                        )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Google Meet Control Dock (single-row on mobile with More menu; full bar on md+) */}
      <div className="relative z-20 shrink-0 min-h-18 sm:min-h-20 px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 border-t border-border bg-card">
        <div className="hidden lg:flex flex-col min-w-0">
          <span className="text-sm font-semibold text-foreground">
            {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span className="text-[11px] text-muted-foreground truncate max-w-[200px]">
            {meeting.title}
          </span>
        </div>

        {/* Center primary controls */}
        <div className="relative flex-1 lg:flex-none flex items-center justify-center gap-2">
          {/* Emoji Reaction Picker Popover */}
          {showReactions && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 rounded-full border border-border bg-card shadow-2xl px-2.5 py-1.5 flex items-center gap-1 animate-in fade-in-0 zoom-in-95 duration-150">
              {REACTION_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void sendReaction(emoji)}
                  className="h-9 w-9 rounded-full hover:bg-muted text-xl flex items-center justify-center transition-transform hover:scale-125"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {/* Mobile Overflow Controls Popover (< md) */}
          {showMobileMore && (
            <div className="md:hidden absolute bottom-14 right-0 w-60 rounded-2xl border border-border bg-card shadow-2xl p-2 space-y-1 animate-in fade-in-0 zoom-in-95 duration-150">
              <button
                type="button"
                onClick={() => {
                  setShowMobileMore(false)
                  void toggleScreenShare()
                }}
                disabled={connectionState !== 'connected'}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
              >
                {screenSharing ? <MonitorOff className="h-4 w-4 text-primary" /> : <MonitorUp className="h-4 w-4" />}
                <span>{screenSharing ? 'Stop presenting' : 'Present screen'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMobileMore(false)
                  setCaptionsEnabled((v) => !v)
                }}
                disabled={connectionState !== 'connected'}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
              >
                <Captions className={cn('h-4 w-4', captionsEnabled && 'text-primary')} />
                <span>{captionsEnabled ? 'Turn off captions' : 'Live captions (CC)'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMobileMore(false)
                  setShowReactions(true)
                }}
                disabled={connectionState !== 'connected'}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
              >
                <Smile className="h-4 w-4" />
                <span>Send reaction</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMobileMore(false)
                  void toggleHand()
                }}
                disabled={connectionState !== 'connected'}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
              >
                <Hand className={cn('h-4 w-4', handRaised && 'text-primary')} />
                <span>{handRaised ? 'Lower hand' : 'Raise hand'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMobileMore(false)
                  setPinnedIdentity(null)
                  setLayoutMode((m) => (m === 'grid' ? 'spotlight' : 'grid'))
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-foreground hover:bg-muted"
              >
                <LayoutGrid className="h-4 w-4" />
                <span>{layoutMode === 'grid' ? 'Spotlight view' : 'Grid view'}</span>
              </button>
              {isHost && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMore(false)
                    void toggleRecording()
                  }}
                  disabled={connectionState !== 'connected' || isLeaving}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50"
                >
                  <Circle className={cn('h-4 w-4', isRecording && 'text-destructive fill-current')} />
                  <span>{isRecording ? 'Stop & save recording' : 'Record audio'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowMobileMore(false)
                  setShowSettings(true)
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-foreground hover:bg-muted"
              >
                <Settings2 className="h-4 w-4" />
                <span>Audio &amp; video devices</span>
              </button>
            </div>
          )}

          {/* Device Settings Popover */}
          {showSettings && (
            <div className="absolute bottom-14 right-0 sm:left-1/2 sm:-translate-x-1/2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card shadow-2xl p-4 space-y-3 animate-in fade-in-0 zoom-in-95 duration-150">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">
                  Audio &amp; Video Devices
                </span>
                <button
                  type="button"
                  onClick={() => setShowSettings(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-muted-foreground">
                  Microphone
                </label>
                <select
                  value={selectedAudioId}
                  onChange={(e) => void switchDevice('audioinput', e.target.value)}
                  className="w-full h-8 rounded-lg border border-border bg-background px-2 text-xs text-foreground"
                >
                  {audioDevices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || 'Default Microphone'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-muted-foreground">
                  Camera
                </label>
                <select
                  value={selectedVideoId}
                  onChange={(e) => void switchDevice('videoinput', e.target.value)}
                  className="w-full h-8 rounded-lg border border-border bg-background px-2 text-xs text-foreground"
                >
                  {videoDevices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || 'Default Camera'}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <ControlButton
            label={micEnabled ? 'Turn off microphone' : 'Turn on microphone'}
            danger={!micEnabled}
            disabled={connectionState !== 'connected'}
            onClick={() => void toggleMic()}
          >
            {micEnabled ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          </ControlButton>

          <ControlButton
            label={camEnabled ? 'Turn off camera' : 'Turn on camera'}
            danger={!camEnabled}
            disabled={connectionState !== 'connected'}
            onClick={() => void toggleCam()}
          >
            {camEnabled ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
          </ControlButton>

          {/* Desktop-only direct secondary controls (grouped into More menu on mobile) */}
          <div className="hidden md:flex items-center gap-2">
            <ControlButton
              label={captionsEnabled ? 'Turn off live captions' : 'Turn on live captions'}
              active={captionsEnabled}
              disabled={connectionState !== 'connected'}
              onClick={() => setCaptionsEnabled((v) => !v)}
            >
              <Captions className="h-5 w-5" />
            </ControlButton>

            <ControlButton
              label="Send reaction"
              active={showReactions}
              disabled={connectionState !== 'connected'}
              onClick={() => {
                setShowSettings(false)
                setShowReactions((v) => !v)
              }}
            >
              <Smile className="h-5 w-5" />
            </ControlButton>

            <ControlButton
              label={screenSharing ? 'Stop presenting' : 'Present screen'}
              active={screenSharing}
              disabled={connectionState !== 'connected'}
              onClick={() => void toggleScreenShare()}
            >
              {screenSharing ? (
                <MonitorOff className="h-5 w-5" />
              ) : (
                <MonitorUp className="h-5 w-5" />
              )}
            </ControlButton>

            <ControlButton
              label={handRaised ? 'Lower hand' : 'Raise hand'}
              active={handRaised}
              disabled={connectionState !== 'connected'}
              onClick={() => void toggleHand()}
            >
              <Hand className="h-5 w-5" />
            </ControlButton>

            <ControlButton
              label={
                layoutMode === 'grid'
                  ? 'Switch to Spotlight layout'
                  : 'Switch to Grid layout'
              }
              active={layoutMode === 'spotlight'}
              disabled={connectionState !== 'connected'}
              onClick={() => {
                setPinnedIdentity(null)
                setLayoutMode((m) => (m === 'grid' ? 'spotlight' : 'grid'))
              }}
            >
              <LayoutGrid className="h-5 w-5" />
            </ControlButton>

            {/* Only the meeting creator can start/stop recording */}
            {isHost && (
              <ControlButton
                label={isRecording ? 'Stop & save audio recording' : 'Record meeting audio'}
                active={isRecording}
                disabled={connectionState !== 'connected' || isLeaving}
                onClick={() => void toggleRecording()}
              >
                <Circle className={cn('h-5 w-5', isRecording && 'fill-current')} />
              </ControlButton>
            )}

            <ControlButton
              label="Audio & video settings"
              active={showSettings}
              onClick={() => {
                setShowReactions(false)
                setShowSettings((v) => !v)
              }}
            >
              <Settings2 className="h-5 w-5" />
            </ControlButton>
          </div>

          {/* Mobile More button */}
          <div className="md:hidden">
            <ControlButton
              label="More meeting controls"
              active={showMobileMore}
              onClick={() => {
                setShowReactions(false)
                setShowSettings(false)
                setShowMobileMore((v) => !v)
              }}
            >
              <MoreVertical className="h-5 w-5" />
            </ControlButton>
          </div>

          <Tooltip content="Leave meeting">
            <button
              type="button"
              aria-label="Leave meeting"
              onClick={() => void handleLeave()}
              disabled={isLeaving}
              className="h-11 sm:h-12 px-4 sm:px-5 rounded-full bg-destructive text-destructive-foreground border border-destructive flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-60 shrink-0 cursor-pointer shadow-md"
            >
              {isLeaving ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <PhoneOff className="h-5 w-5" />
              )}
              <span className="hidden sm:inline text-sm font-semibold">Leave</span>
            </button>
          </Tooltip>
        </div>

        {/* Right utility controls */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
          <ControlButton
            label="People & Invite"
            active={panel === 'people'}
            onClick={() => openPanel('people')}
          >
            <Users className="h-5 w-5" />
          </ControlButton>
          <div className="relative">
            <ControlButton
              label="In-call chat"
              active={panel === 'chat'}
              onClick={() => openPanel('chat')}
            >
              <MessageSquare className="h-5 w-5" />
            </ControlButton>
            {unreadChat > 0 && (
              <span className="absolute -top-1 -right-1 h-5 min-w-5 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center border-2 border-background">
                {unreadChat}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Leaving overlay */}
      {isLeaving && (
        <div className="absolute inset-0 z-30 bg-background/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
          <Spinner size="lg" />
          <p className="text-sm font-semibold text-foreground">{leavingStatus}</p>
          <p className="text-xs text-muted-foreground">
            Saving your meeting audio for AI summary generation.
          </p>
        </div>
      )}
    </div>
  )
}
