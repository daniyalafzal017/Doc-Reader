import { useEffect, useRef, useState, type FC } from 'react'
import {
  ArrowLeft,
  Circle,
  Mic,
  MicOff,
  Sparkles,
  Users,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react'
import { ThemeAvatar, ThemeButton, cn } from '@packages/library'
import type { MeetingParticipant, MeetingSession } from '../types'

interface MeetingLobbyProps {
  meeting: MeetingSession
  userName: string
  userAvatar?: string
  onlineParticipants: MeetingParticipant[]
  onJoin: (opts: { mic: boolean; cam: boolean }) => void
  onBack: () => void
}

const LEVEL_BARS = Array.from({ length: 12 }, (_, i) => i)

/** Google Meet style "ready to join?" screen with camera preview + Mic & Speaker test. */
export const MeetingLobby: FC<MeetingLobbyProps> = ({
  meeting,
  userName,
  userAvatar,
  onlineParticipants,
  onJoin,
  onBack,
}) => {
  const [micOn, setMicOn] = useState(true)
  const [camOn, setCamOn] = useState(false)
  const [camError, setCamError] = useState<string | null>(null)
  const [micError, setMicError] = useState<string | null>(null)

  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedMicId, setSelectedMicId] = useState('')
  const [micLevel, setMicLevel] = useState(0) // 0..100
  const [testingSpeaker, setTestingSpeaker] = useState(false)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const videoStreamRef = useRef<MediaStream | null>(null)
  const micStreamRef = useRef<MediaStream | null>(null)
  const micCtxRef = useRef<AudioContext | null>(null)
  const rafRef = useRef<number | null>(null)

  const stopVideoPreview = () => {
    videoStreamRef.current?.getTracks().forEach((t) => t.stop())
    videoStreamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }

  const stopMicMeter = () => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    micStreamRef.current?.getTracks().forEach((t) => t.stop())
    micStreamRef.current = null
    void micCtxRef.current?.close().catch(() => {})
    micCtxRef.current = null
    setMicLevel(0)
  }

  // Camera preview
  useEffect(() => {
    let cancelled = false
    if (!camOn) {
      stopVideoPreview()
      return
    }
    setCamError(null)
    navigator.mediaDevices
      .getUserMedia({ video: true })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        videoStreamRef.current = stream
        if (videoRef.current) videoRef.current.srcObject = stream
      })
      .catch(() => {
        if (cancelled) return
        setCamOn(false)
        setCamError('Camera access was blocked. You can still join with audio.')
      })
    return () => {
      cancelled = true
    }
  }, [camOn])

  // Live microphone audio level meter
  useEffect(() => {
    let cancelled = false
    stopMicMeter()
    if (!micOn) return

    setMicError(null)
    navigator.mediaDevices
      .getUserMedia({
        audio: selectedMicId ? { deviceId: { exact: selectedMicId } } : true,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        micStreamRef.current = stream
        // Refresh device labels now that mic permission is granted
        navigator.mediaDevices
          .enumerateDevices()
          .then((list) => {
            if (!cancelled) {
              setAudioDevices(list.filter((d) => d.kind === 'audioinput'))
            }
          })
          .catch(() => {})

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext
        const ctx = new AudioCtx()
        micCtxRef.current = ctx
        const source = ctx.createMediaStreamSource(stream)
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        source.connect(analyser)
        const data = new Uint8Array(analyser.frequencyBinCount)

        const tick = () => {
          if (cancelled) return
          analyser.getByteFrequencyData(data)
          let sum = 0
          for (let i = 0; i < data.length; i++) sum += data[i]
          const avg = sum / data.length
          setMicLevel(Math.min(100, Math.round((avg / 95) * 100)))
          rafRef.current = window.requestAnimationFrame(tick)
        }
        tick()
      })
      .catch(() => {
        if (cancelled) return
        setMicOn(false)
        setMicError('Microphone access was blocked by your browser.')
      })

    return () => {
      cancelled = true
      stopMicMeter()
    }
  }, [micOn, selectedMicId])

  useEffect(() => {
    return () => {
      stopVideoPreview()
      stopMicMeter()
    }
  }, [])

  // Play a clean pleasant synthesized chime to verify speaker output
  const handleTestSpeaker = () => {
    if (testingSpeaker) return
    setTestingSpeaker(true)
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext
      const ctx = new AudioCtx()
      const notes = [523.25, 659.25, 783.99] // C5, E5, G5
      const now = ctx.currentTime
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(freq, now + idx * 0.16)
        gain.gain.setValueAtTime(0.001, now + idx * 0.16)
        gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.16 + 0.03)
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.35)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(now + idx * 0.16)
        osc.stop(now + idx * 0.16 + 0.38)
      })
      window.setTimeout(() => {
        void ctx.close().catch(() => {})
        setTestingSpeaker(false)
      }, 950)
    } catch {
      setTestingSpeaker(false)
    }
  }

  const handleJoin = () => {
    stopVideoPreview()
    stopMicMeter()
    onJoin({ mic: micOn, cam: camOn })
  }

  return (
    <div className="min-h-[calc(100vh-8rem)] flex flex-col animate-in fade-in-0 duration-300">
      <div>
        <ThemeButton
          type="button"
          variant="ghost"
          size="sm"
          leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
          onClick={onBack}
          className="px-2 h-7 text-xs text-muted-foreground hover:text-foreground"
        >
          Back to Meetings
        </ThemeButton>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-5 gap-8 items-center max-w-5xl w-full mx-auto py-6">
        {/* Camera Preview + Audio/Speaker Test Card */}
        <div className="lg:col-span-3 space-y-4">
          <div className="relative aspect-video w-full rounded-3xl border border-border bg-gradient-to-br from-card via-secondary to-primary/20 overflow-hidden shadow-xl flex items-center justify-center">
            {camOn ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full object-cover scale-x-[-1]"
              />
            ) : (
              <div className="flex flex-col items-center gap-3 text-center px-6">
                <ThemeAvatar src={userAvatar} name={userName} size="lg" />
                <p className="text-xs text-muted-foreground">
                  {camError || 'Camera is off'}
                </p>
              </div>
            )}

            <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setMicOn((v) => !v)}
                aria-label={micOn ? 'Turn off microphone' : 'Turn on microphone'}
                className={cn(
                  'h-12 w-12 rounded-full border flex items-center justify-center shadow-lg transition-colors cursor-pointer',
                  micOn
                    ? 'bg-card text-foreground border-border hover:bg-muted'
                    : 'bg-destructive text-destructive-foreground border-destructive'
                )}
              >
                {micOn ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
              </button>
              <button
                type="button"
                onClick={() => setCamOn((v) => !v)}
                aria-label={camOn ? 'Turn off camera' : 'Turn on camera'}
                className={cn(
                  'h-12 w-12 rounded-full border flex items-center justify-center shadow-lg transition-colors cursor-pointer',
                  camOn
                    ? 'bg-card text-foreground border-border hover:bg-muted'
                    : 'bg-destructive text-destructive-foreground border-destructive'
                )}
              >
                {camOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Mic & Speaker Pre-Join Test Bar */}
          <div className="rounded-2xl border border-border bg-card p-4 space-y-3 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span
                  className={cn(
                    'h-8 w-8 rounded-lg border flex items-center justify-center shrink-0',
                    micOn
                      ? 'bg-primary/10 border-primary/30 text-primary'
                      : 'bg-muted border-border text-muted-foreground'
                  )}
                >
                  {micOn ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      Microphone Test
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {micOn
                        ? micLevel > 8
                          ? 'Voice detected'
                          : 'Speak to test mic'
                        : 'Mic muted'}
                    </span>
                  </div>
                  {/* Live 12-bar audio level visualizer */}
                  <div className="flex items-center gap-1 h-2">
                    {LEVEL_BARS.map((idx) => {
                      const threshold = ((idx + 1) / LEVEL_BARS.length) * 100
                      const active = micOn && micLevel >= threshold - 8
                      return (
                        <span
                          key={idx}
                          className={cn(
                            'flex-1 h-full rounded-full transition-colors duration-75',
                            active
                              ? idx >= 9
                                ? 'bg-accent'
                                : 'bg-primary'
                              : 'bg-muted'
                          )}
                        />
                      )
                    })}
                  </div>
                </div>
              </div>

              <ThemeButton
                type="button"
                variant="outline"
                size="sm"
                className="h-9 text-xs w-full sm:w-auto shrink-0"
                leftIcon={
                  <Volume2
                    className={cn(
                      'h-3.5 w-3.5 text-primary',
                      testingSpeaker && 'animate-pulse'
                    )}
                  />
                }
                onClick={handleTestSpeaker}
              >
                {testingSpeaker ? 'Playing chime...' : 'Test Speaker'}
              </ThemeButton>
            </div>

            {audioDevices.length > 1 && (
              <div className="flex items-center gap-2 pt-1 border-t border-border/50">
                <span className="text-[11px] text-muted-foreground shrink-0">
                  Input:
                </span>
                <select
                  value={selectedMicId}
                  onChange={(e) => setSelectedMicId(e.target.value)}
                  aria-label="Select microphone"
                  className="flex-1 h-8 rounded-lg border border-border bg-background px-2 text-xs text-foreground"
                >
                  {audioDevices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || 'Default Microphone'}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {micError && <p className="text-[11px] text-destructive">{micError}</p>}
          </div>
        </div>

        {/* Join card */}
        <div className="lg:col-span-2 space-y-5 text-center lg:text-left">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Ready to join?
            </h1>
            <p className="text-sm text-muted-foreground">{meeting.title}</p>
          </div>

          <div className="flex items-center justify-center lg:justify-start gap-3 min-h-8">
            {onlineParticipants.length > 0 ? (
              <>
                <div className="flex -space-x-2">
                  {onlineParticipants.slice(0, 4).map((p) => (
                    <ThemeAvatar
                      key={p.userId}
                      src={p.avatar}
                      name={p.name}
                      size="xs"
                      className="ring-2 ring-background"
                    />
                  ))}
                </div>
                <span className="text-xs text-muted-foreground">
                  {onlineParticipants.map((p) => p.name).slice(0, 2).join(', ')}
                  {onlineParticipants.length > 2
                    ? ` and ${onlineParticipants.length - 2} more`
                    : ''}{' '}
                  {onlineParticipants.length === 1 ? 'is' : 'are'} in this meeting
                </span>
              </>
            ) : (
              <span className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5" /> No one else is here yet
              </span>
            )}
          </div>

          <ThemeButton
            type="button"
            variant="primary"
            size="lg"
            className="w-full lg:w-auto lg:px-10 rounded-full"
            leftIcon={<Video className="h-4 w-4" />}
            onClick={handleJoin}
          >
            Join now
          </ThemeButton>

          <div className="rounded-2xl border border-border bg-card/80 p-3.5 text-left space-y-2 text-xs text-muted-foreground">
            <p className="flex items-start gap-2">
              <Circle className="h-3 w-3 mt-0.5 text-destructive fill-current shrink-0" />
              <span>
                Only the meeting creator can start &amp; stop audio recording. Recordings
                are private to attendees.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <Sparkles className="h-3.5 w-3.5 mt-0.5 text-primary shrink-0" />
              <span>
                Meetings in any language are summarized in English by default, with
                instant translation to other languages.
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
