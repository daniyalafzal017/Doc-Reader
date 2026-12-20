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

/** Google Meet style "ready to join?" screen with a camera preview. */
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
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const stopPreview = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }

  useEffect(() => {
    let cancelled = false
    if (!camOn) {
      stopPreview()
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
        streamRef.current = stream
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

  useEffect(() => stopPreview, [])

  const handleJoin = () => {
    stopPreview()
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
        {/* Preview */}
        <div className="lg:col-span-3 space-y-4">
          <div className="relative aspect-video w-full rounded-3xl border border-border bg-card overflow-hidden shadow-xl flex items-center justify-center">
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
                  'h-12 w-12 rounded-full border flex items-center justify-center shadow-lg transition-colors',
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
                  'h-12 w-12 rounded-full border flex items-center justify-center shadow-lg transition-colors',
                  camOn
                    ? 'bg-card text-foreground border-border hover:bg-muted'
                    : 'bg-destructive text-destructive-foreground border-destructive'
                )}
              >
                {camOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
              </button>
            </div>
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

          <div className="rounded-2xl border border-border bg-card/60 p-3.5 text-left space-y-2 text-xs text-muted-foreground">
            <p className="flex items-start gap-2">
              <Circle className="h-3 w-3 mt-0.5 text-destructive fill-current shrink-0" />
              <span>
                The meeting audio is recorded by the host. The recording is saved to the
                meeting and only people who attend can open it.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <Sparkles className="h-3.5 w-3.5 mt-0.5 text-primary shrink-0" />
              <span>
                An AI summary (any language) with decisions and action items is generated
                automatically after the meeting.
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
