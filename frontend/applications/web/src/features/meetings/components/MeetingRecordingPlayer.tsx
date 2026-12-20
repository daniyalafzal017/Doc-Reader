import { useEffect, useMemo, useRef, useState, type FC } from 'react'
import {
  Download,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Users,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { ThemeAvatar, cn } from '@packages/library'
import type { MeetingParticipant, MeetingRecording } from '../types'

interface MeetingRecordingPlayerProps {
  meetingTitle: string
  recording: MeetingRecording
  participants: MeetingParticipant[]
}

const SPEED_OPTIONS = [1, 1.25, 1.5, 2]

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

/**
 * Video-style meeting playback stage backed by the recorded meeting audio.
 * Displays participants on a gradient meeting stage with animated speaking rings,
 * live synced transcript captions, and full video-style transport controls.
 */
export const MeetingRecordingPlayer: FC<MeetingRecordingPlayerProps> = ({
  meetingTitle,
  recording,
  participants,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(recording.durationSeconds || 0)
  const [isMuted, setIsMuted] = useState(false)
  const [speedIdx, setSpeedIdx] = useState(0)

  // Split transcript into caption lines synced proportionally across playback
  const captionSegments = useMemo(() => {
    const raw = (recording.transcript || '').trim()
    if (!raw || raw.toLowerCase().includes('[no spoken speech detected]')) {
      return []
    }
    const sentences = raw
      .split(/(?<=[.!?۔\n])\s+/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (sentences.length > 0) return sentences
    const words = raw.split(/\s+/)
    const chunks: string[] = []
    for (let i = 0; i < words.length; i += 14) {
      chunks.push(words.slice(i, i + 14).join(' '))
    }
    return chunks
  }, [recording.transcript])

  const activeCaption = useMemo(() => {
    if (captionSegments.length === 0) return null
    const effectiveDuration = duration > 0 ? duration : 1
    const ratio = Math.min(0.999, Math.max(0, currentTime / effectiveDuration))
    const idx = Math.floor(ratio * captionSegments.length)
    return captionSegments[idx] || captionSegments[0]
  }, [captionSegments, currentTime, duration])

  // Rotate highlighted speaker avatar smoothly during playback
  const activeAvatarIndex = useMemo(() => {
    if (!isPlaying || participants.length === 0) return 0
    return Math.floor(currentTime / 6) % participants.length
  }, [currentTime, isPlaying, participants.length])

  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    el.playbackRate = SPEED_OPTIONS[speedIdx]
  }, [speedIdx])

  const togglePlay = async () => {
    const el = audioRef.current
    if (!el || !recording.downloadUrl) return
    if (el.paused) {
      try {
        await el.play()
        setIsPlaying(true)
      } catch {
        setIsPlaying(false)
      }
    } else {
      el.pause()
      setIsPlaying(false)
    }
  }

  const seekBy = (delta: number) => {
    const el = audioRef.current
    if (!el) return
    const next = Math.max(0, Math.min(duration || el.duration || 0, el.currentTime + delta))
    el.currentTime = next
    setCurrentTime(next)
  }

  const handleScrub = (val: number) => {
    const el = audioRef.current
    if (!el) return
    el.currentTime = val
    setCurrentTime(val)
  }

  const toggleMute = () => {
    const el = audioRef.current
    if (!el) return
    el.muted = !isMuted
    setIsMuted(!isMuted)
  }

  const shownParticipants =
    participants.length > 0
      ? participants.slice(0, 6)
      : [
          {
            userId: recording.recordedById || 'host',
            name: recording.recordedByName || 'Host',
            email: '',
            avatar: '',
            role: 'host' as const,
            isOnline: false,
          },
        ]

  const effectiveDuration = duration > 0 ? duration : recording.durationSeconds || 0

  return (
    <div
      style={{
        backgroundImage:
          'linear-gradient(135deg, var(--background) 0%, var(--card) 50%, var(--brand-100) 100%)',
      }}
      className="relative min-h-[270px] sm:min-h-0 sm:aspect-video w-full rounded-2xl border border-border bg-card overflow-hidden shadow-lg flex flex-col justify-between select-none group"
    >
      {recording.downloadUrl && (
        <audio
          ref={audioRef}
          src={recording.downloadUrl}
          preload="metadata"
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration
            if (Number.isFinite(d) && d > 0) setDuration(d)
          }}
          onEnded={() => setIsPlaying(false)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
        />
      )}

      {/* Ambient gradient glow orbs */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute -top-16 -left-16 h-60 w-60 rounded-full bg-primary/20 blur-3xl transition-opacity duration-500',
          isPlaying ? 'opacity-90' : 'opacity-40'
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute -bottom-16 -right-16 h-60 w-60 rounded-full bg-accent/20 blur-3xl transition-opacity duration-500',
          isPlaying ? 'opacity-90' : 'opacity-40'
        )}
      />

      {/* Top Meeting Video Header */}
      <div className="relative z-10 px-3 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-2 bg-gradient-to-b from-background/80 to-transparent">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 border border-primary/30 px-2.5 py-0.5 text-[10px] font-bold text-primary shrink-0">
            <Video className="h-3 w-3" />
            Meeting Recording
          </span>
          <span className="text-xs sm:text-sm font-bold text-foreground truncate">
            {meetingTitle}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-card/80 border border-border px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground shrink-0">
          <Users className="h-3 w-3" />
          {shownParticipants.length}
        </span>
      </div>

      {/* Center Meeting Stage with Participant Tiles */}
      <div
        onClick={() => void togglePlay()}
        className="relative z-10 flex-1 min-h-0 px-3 py-3 sm:px-8 flex flex-col items-center justify-center gap-3 sm:gap-4 cursor-pointer"
      >
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6">
          {shownParticipants.slice(0, 4).map((p, idx) => {
            const highlighted = isPlaying && idx === activeAvatarIndex
            return (
              <div
                key={p.userId}
                className="flex flex-col items-center gap-1.5 transition-transform duration-300"
              >
                <div className="relative flex items-center justify-center">
                  {highlighted && (
                    <>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-2.5 rounded-full bg-gradient-to-tr from-primary/45 to-accent/45 animate-ping"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-1 rounded-full bg-gradient-to-tr from-primary via-accent to-primary blur-xs"
                      />
                    </>
                  )}
                  <ThemeAvatar
                    src={p.avatar}
                    name={p.name}
                    size="lg"
                    className={cn(
                      'relative transition-all duration-300',
                      highlighted ? 'ring-2 ring-primary scale-105' : 'opacity-85'
                    )}
                  />
                </div>
                <span className="text-[11px] font-semibold text-foreground/90 max-w-[96px] truncate">
                  {p.name}
                </span>
              </div>
            )
          })}
        </div>

        {/* Center Play CTA when paused */}
        {!isPlaying && recording.downloadUrl && (
          <button
            type="button"
            aria-label="Play meeting recording"
            className="h-14 w-14 rounded-full bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-2xl flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
          >
            <Play className="h-6 w-6 ml-0.5 fill-current" />
          </button>
        )}

        {/* Synced Caption Overlay */}
        {activeCaption && (
          <div className="max-w-xl rounded-xl bg-background/80 backdrop-blur-md border border-border/70 px-3.5 py-1.5 text-center shadow-sm">
            <p className="text-[11px] sm:text-xs text-foreground line-clamp-2 leading-snug">
              {activeCaption}
            </p>
          </div>
        )}
      </div>

      {/* Bottom Video-Style Controls Bar */}
      <div className="relative z-10 px-3 py-2 sm:px-4 sm:py-2.5 bg-card/90 backdrop-blur-md border-t border-border/60 space-y-1.5 sm:space-y-2">
        {/* Scrub timeline */}
        <div className="flex items-center gap-2.5">
          <span className="text-[10px] font-mono text-muted-foreground w-9 text-right shrink-0">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(effectiveDuration, 1)}
            step={0.1}
            value={Math.min(currentTime, Math.max(effectiveDuration, 1))}
            onChange={(e) => handleScrub(Number(e.target.value))}
            disabled={!recording.downloadUrl}
            aria-label="Seek recording"
            className="flex-1 h-1.5 accent-primary cursor-pointer"
          />
          <span className="text-[10px] font-mono text-muted-foreground w-9 shrink-0">
            {formatTime(effectiveDuration)}
          </span>
        </div>

        {/* Transport buttons */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void togglePlay()}
              disabled={!recording.downloadUrl}
              className="h-8 w-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:opacity-90 disabled:opacity-50 cursor-pointer"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Play className="h-3.5 w-3.5 ml-0.5 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={() => seekBy(-10)}
              disabled={!recording.downloadUrl}
              className="h-8 w-8 rounded-full hover:bg-muted text-foreground flex items-center justify-center disabled:opacity-50"
              aria-label="Back 10 seconds"
              title="Back 10s"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => seekBy(10)}
              disabled={!recording.downloadUrl}
              className="h-8 w-8 rounded-full hover:bg-muted text-foreground flex items-center justify-center disabled:opacity-50"
              aria-label="Forward 10 seconds"
              title="Forward 10s"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleMute}
              disabled={!recording.downloadUrl}
              className="h-8 w-8 rounded-full hover:bg-muted text-foreground flex items-center justify-center disabled:opacity-50"
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSpeedIdx((i) => (i + 1) % SPEED_OPTIONS.length)}
              className="h-7 px-2 rounded-md border border-border bg-background text-[11px] font-semibold text-foreground hover:bg-muted"
              title="Playback speed"
            >
              {SPEED_OPTIONS[speedIdx]}x
            </button>
            {recording.downloadUrl && (
              <a
                href={recording.downloadUrl}
                download={`${meetingTitle.replace(/[^a-zA-Z0-9_-]+/g, '_')}.webm`}
                className="h-7 px-2 rounded-md border border-border bg-background text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted inline-flex items-center gap-1"
                title="Download recording"
              >
                <Download className="h-3 w-3" />
                <span className="hidden sm:inline">Save</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
