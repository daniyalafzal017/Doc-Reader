import {
  useCallback,
  useEffect,
  useMemo,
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
  Circle,
  Hand,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  PhoneOff,
  Send,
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

const ParticipantTile: FC<{
  participant: Participant
  isLocal: boolean
  isSpeaking: boolean
  isHandRaised: boolean
  isHost: boolean
  compact?: boolean
}> = ({ participant, isLocal, isSpeaking, isHandRaised, isHost, compact }) => {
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
        'relative w-full h-full min-h-0 rounded-2xl bg-card border overflow-hidden flex items-center justify-center transition-all duration-200',
        isSpeaking ? 'border-primary ring-2 ring-primary/70' : 'border-border'
      )}
    >
      {hasVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={cn('h-full w-full object-cover', isLocal && 'scale-x-[-1]')}
        />
      ) : (
        <ThemeAvatar src={avatar} name={displayName} size="lg" />
      )}
      {!isLocal && <audio ref={audioRef} autoPlay />}

      {isHandRaised && (
        <span className="absolute top-2.5 left-2.5 rounded-full bg-accent text-accent-foreground p-1.5 shadow-md">
          <Hand className="h-3.5 w-3.5" />
        </span>
      )}
      {isMicMuted && (
        <span className="absolute top-2.5 right-2.5 rounded-full bg-background/80 border border-border p-1.5 text-destructive backdrop-blur-sm">
          <MicOff className="h-3.5 w-3.5" />
        </span>
      )}

      <div className="absolute bottom-2.5 left-2.5 max-w-[85%]">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg bg-background/80 backdrop-blur-sm border border-border px-2 py-0.5 font-medium text-foreground truncate',
            compact ? 'text-[10px]' : 'text-xs'
          )}
        >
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
    <div className="relative h-full w-full rounded-2xl border border-primary/40 bg-card overflow-hidden">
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
        'h-11 w-11 sm:h-12 sm:w-12 rounded-full border flex items-center justify-center transition-colors disabled:opacity-50 shrink-0',
        danger
          ? 'bg-destructive text-destructive-foreground border-destructive'
          : active
            ? 'bg-primary text-primary-foreground border-primary'
            : 'bg-card text-foreground border-border hover:bg-muted'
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
  const [deviceNotice, setDeviceNotice] = useState<string | null>(null)

  const [panel, setPanel] = useState<SidePanel>('none')
  const panelRef = useRef<SidePanel>('none')
  const [chatMessages, setChatMessages] = useState<MeetingLiveChatMessage[]>([])
  const [unreadChat, setUnreadChat] = useState(0)
  const [chatInput, setChatInput] = useState('')

  const [clock, setClock] = useState(() => new Date())
  const [isLeaving, setIsLeaving] = useState(false)
  const [leavingStatus, setLeavingStatus] = useState('')

  // Audio recording (mixed local + remote audio), saved to the meeting on leave
  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null)
  const mixedTrackIdsRef = useRef<Set<string>>(new Set())
  const chunksRef = useRef<Blob[]>([])
  const recordStartRef = useRef<number>(0)
  const recordTimerRef = useRef<number | null>(null)
  const autoRecordStartedRef = useRef(false)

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

  const mixTrack = useCallback((track?: MediaStreamTrack | null) => {
    const ctx = audioCtxRef.current
    const dest = audioDestRef.current
    if (!ctx || !dest || !track || track.kind !== 'audio') return
    if (mixedTrackIdsRef.current.has(track.id)) return
    try {
      ctx.createMediaStreamSource(new MediaStream([track])).connect(dest)
      mixedTrackIdsRef.current.add(track.id)
    } catch {
      // ignore tracks that cannot be mixed
    }
  }, [])

  const startRecording = useCallback(() => {
    const dest = audioDestRef.current
    if (!dest || recorderRef.current?.state === 'recording') return
    try {
      void audioCtxRef.current?.resume()
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : ''
      const recorder = new MediaRecorder(
        dest.stream,
        mimeType ? { mimeType } : undefined
      )
      chunksRef.current = []
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data)
      }
      recorder.start(2000)
      recorderRef.current = recorder
      recordStartRef.current = Date.now()
      setRecordingSeconds(0)
      setIsRecording(true)
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds(Math.round((Date.now() - recordStartRef.current) / 1000))
      }, 1000)
    } catch {
      setDeviceNotice('Audio recording is not supported in this browser.')
    }
  }, [])

  /** Stops the recorder and resolves with the captured audio (or null when nothing was captured). */
  const stopRecording = useCallback(async (): Promise<{
    blob: Blob
    seconds: number
  } | null> => {
    const recorder = recorderRef.current
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current)
      recordTimerRef.current = null
    }
    if (!recorder || recorder.state === 'inactive') {
      setIsRecording(false)
      return null
    }
    const blob = await new Promise<Blob>((resolve) => {
      recorder.onstop = () =>
        resolve(
          new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        )
      recorder.stop()
    })
    recorderRef.current = null
    setIsRecording(false)
    const seconds = Math.round((Date.now() - recordStartRef.current) / 1000)
    return blob.size > 2048 ? { blob, seconds } : null
  }, [])

  const saveRecording = useCallback(async () => {
    const result = await stopRecording()
    if (!result) return
    await onUploadRecording({
      audio: result.blob,
      filename: `${meeting.id}-${Date.now()}.webm`,
      durationSeconds: result.seconds,
    })
  }, [meeting.id, onUploadRecording, stopRecording])

  // Connect to the LiveKit room with the backend-issued token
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
    room.on(RoomEvent.TrackUnsubscribed, forceUpdate)
    room.on(RoomEvent.LocalTrackUnpublished, forceUpdate)
    room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Audio) mixTrack(track.mediaStreamTrack)
      forceUpdate()
    })
    room.on(RoomEvent.LocalTrackPublished, (pub) => {
      if (pub.track?.kind === Track.Kind.Audio) mixTrack(pub.track.mediaStreamTrack)
      forceUpdate()
    })
    room.on(RoomEvent.ActiveSpeakersChanged, (speakers: Participant[]) => {
      setActiveSpeakers(new Set(speakers.map((s) => s.identity)))
    })
    room.on(RoomEvent.Disconnected, () => {
      if (!cancelled) forceUpdate()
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
            setChatMessages((prev) => [
              ...prev,
              {
                id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                senderIdentity: participant?.identity || 'unknown',
                senderName: participant?.name || 'Participant',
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

        // Audio mixer used for the meeting recording
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext
        const ctx = new AudioCtx()
        audioCtxRef.current = ctx
        audioDestRef.current = ctx.createMediaStreamDestination()
        mixedTrackIdsRef.current.clear()

        await room.connect(tokenRes.serverUrl, tokenRes.token)
        if (cancelled) {
          await room.disconnect()
          return
        }

        for (const rp of room.remoteParticipants.values()) {
          for (const pub of rp.audioTrackPublications.values()) {
            mixTrack(pub.track?.mediaStreamTrack)
          }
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

        // The host's device records the meeting audio automatically
        if (isHost && !autoRecordStartedRef.current) {
          autoRecordStartedRef.current = true
          startRecording()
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
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop()
      }
      void audioCtxRef.current?.close().catch(() => {})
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
      .publishData(new TextEncoder().encode(JSON.stringify({ type: 'hand', raised: next })), {
        reliable: true,
      })
      .catch(() => {})
  }

  const toggleRecording = async () => {
    if (isRecording) {
      setLeavingStatus('')
      await saveRecording().catch(() =>
        setDeviceNotice('Could not save the recording. Please try again.')
      )
    } else {
      startRecording()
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

  const openPanel = (next: SidePanel) => {
    setPanel((prev) => (prev === next ? 'none' : next))
    if (next === 'chat') setUnreadChat(0)
  }

  const handleLeave = async () => {
    if (isLeaving) return
    setIsLeaving(true)
    try {
      if (recorderRef.current) {
        setLeavingStatus('Saving meeting recording...')
        await saveRecording().catch(() => {})
      }
      setLeavingStatus('Leaving...')
      await roomRef.current?.disconnect().catch(() => {})
      await onLeave()
    } finally {
      setIsLeaving(false)
    }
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

  const rosterIds = useMemo(() => new Set(roster.map((p) => p.userId)), [roster])
  const invitableMembers = workspaceMembers.filter((m) => !rosterIds.has(m.userId))

  return (
    <div className="fixed inset-0 z-[60] bg-background flex flex-col overflow-hidden animate-in fade-in-0 duration-200">
      {/* Top bar */}
      <div className="shrink-0 h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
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
          <span className="text-sm font-semibold text-foreground truncate">
            {meeting.title}
          </span>
        </div>
        {isRecording && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/15 border border-destructive/30 px-3 py-1 text-xs font-semibold text-destructive">
            <Circle className="h-2.5 w-2.5 fill-current animate-pulse" />
            Recording {formatDuration(recordingSeconds)}
          </span>
        )}
      </div>

      {/* Stage + side panel */}
      <div className="flex-1 min-h-0 flex gap-3 px-3 sm:px-6 pb-3 relative">
        <div className="flex-1 min-w-0 min-h-0 flex flex-col gap-3">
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
              <div className="max-w-md rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center space-y-3">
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
                          compact
                        />
                      </div>
                    ))}
                  </div>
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
                    <div key={participant.identity} className="min-h-0 aspect-video lg:aspect-auto">
                      <ParticipantTile
                        participant={participant}
                        isLocal={isLocal}
                        isSpeaking={activeSpeakers.has(participant.identity)}
                        isHandRaised={Boolean(raisedHands[participant.identity])}
                        isHost={participant.identity === meeting.host.id}
                      />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {deviceNotice && (
            <div className="shrink-0 rounded-xl border border-border bg-card px-3.5 py-2 text-xs text-foreground flex items-center justify-between gap-2">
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

        {/* Side panel */}
        {panel !== 'none' && (
          <aside className="absolute inset-x-3 top-0 bottom-3 z-10 sm:inset-x-auto sm:right-6 lg:static lg:w-96 shrink-0 rounded-2xl border border-border bg-card shadow-xl flex flex-col overflow-hidden animate-in slide-in-from-right-4 duration-200 sm:w-96">
            <div className="shrink-0 px-4 py-3 border-b border-border flex items-center justify-between">
              <h2 className="text-sm font-bold text-foreground">
                {panel === 'chat' ? 'In-call messages' : `People (${tiles.length || roster.length})`}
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
                      Messages are visible to everyone in the call and are not saved after
                      the meeting.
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
                      {isHostOrAdmin &&
                        p.isOnline &&
                        p.role !== 'host' &&
                        p.userId !== currentUserId && (
                          <div className="flex items-center gap-1 shrink-0">
                            <Tooltip content="Mute">
                              <button
                                type="button"
                                onClick={() =>
                                  void onMuteParticipant({ identity: p.userId, muted: true })
                                }
                                className="h-7 w-7 rounded-full border border-border hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground"
                              >
                                <VolumeX className="h-3.5 w-3.5" />
                              </button>
                            </Tooltip>
                            <Tooltip content="Remove from call">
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

      {/* Bottom control bar */}
      <div className="shrink-0 h-20 px-3 sm:px-6 grid grid-cols-3 items-center gap-2 border-t border-border bg-card/60 backdrop-blur-sm">
        <div className="hidden sm:flex flex-col min-w-0">
          <span className="text-sm font-semibold text-foreground">
            {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span className="text-[11px] text-muted-foreground truncate">{meeting.title}</span>
        </div>

        <div className="col-span-3 sm:col-span-1 flex items-center justify-center gap-2 sm:gap-2.5">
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
            label={isRecording ? 'Stop & save recording' : 'Record meeting audio'}
            active={isRecording}
            disabled={connectionState !== 'connected' || isLeaving}
            onClick={() => void toggleRecording()}
          >
            <Circle className={cn('h-5 w-5', isRecording && 'fill-current')} />
          </ControlButton>
          <Tooltip content="Leave meeting">
            <button
              type="button"
              aria-label="Leave meeting"
              onClick={() => void handleLeave()}
              disabled={isLeaving}
              className="h-11 sm:h-12 px-5 rounded-full bg-destructive text-destructive-foreground border border-destructive flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-60 shrink-0"
            >
              {isLeaving ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <PhoneOff className="h-5 w-5" />
              )}
              <span className="hidden md:inline text-sm font-semibold">Leave</span>
            </button>
          </Tooltip>
        </div>

        <div className="hidden sm:flex items-center justify-end gap-2">
          <ControlButton
            label="People"
            active={panel === 'people'}
            onClick={() => openPanel('people')}
          >
            <Users className="h-5 w-5" />
          </ControlButton>
          <div className="relative">
            <ControlButton
              label="Chat"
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
        <div className="absolute inset-0 z-20 bg-background/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
          <Spinner size="lg" />
          <p className="text-sm font-semibold text-foreground">{leavingStatus}</p>
          <p className="text-xs text-muted-foreground">
            Please keep this tab open until your recording is uploaded.
          </p>
        </div>
      )}
    </div>
  )
}
