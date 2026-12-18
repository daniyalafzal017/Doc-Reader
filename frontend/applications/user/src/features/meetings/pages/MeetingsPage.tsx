import { useState, type FC } from 'react'
import {
  Video,
  Calendar,
  Plus,
  Users,
  Mic,
  MicOff,
  VideoOff,
  Copy,
  ExternalLink,
  Sparkles,
  Clock,
} from 'lucide-react'
import { ThemeButton, ThemeAvatarGroup, LeaveConfirmationDialog } from '@packages/library'
import { useMeetings } from '../hooks/useMeetings'
import { WORKSPACES } from '../../../data/workspaces'

export const MeetingsPage: FC = () => {
  const workspace = WORKSPACES[0]
  const { startLiveMeeting, isStarting } = useMeetings(workspace.id)
  const [inInstantRoom, setInInstantRoom] = useState(false)
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false)
  const [micActive, setMicActive] = useState(true)
  const [camActive, setCamActive] = useState(true)

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-1">
            <Video className="h-3.5 w-3.5" />
            <span>Real-time Collaboration</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Meetings & Huddles
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Live audio, video, and AI-assisted document review for <span className="text-foreground font-medium">{workspace.name}</span>.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeButton
            variant="outline"
            size="sm"
            leftIcon={<Calendar className="h-4 w-4" />}
            onClick={() => alert('Schedule Meeting calendar prompt')}
          >
            Schedule
          </ThemeButton>
          <ThemeButton
            variant="primary"
            size="sm"
            leftIcon={<Video className="h-4 w-4" />}
            onClick={() => setInInstantRoom(true)}
          >
            New Meeting
          </ThemeButton>
        </div>
      </div>

      {/* Instant Active Meeting Room Preview (if started) */}
      {inInstantRoom && (
        <div className="p-6 rounded-2xl border border-primary/40 bg-card space-y-4 shadow-xl animate-in zoom-in-95">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h3 className="text-sm font-bold text-foreground">Live Workspace Huddle</h3>
              <span className="text-[10px] text-primary bg-primary/10 px-2 py-0.5 rounded font-mono font-semibold">
                intelli-meet/{workspace.id}
              </span>
            </div>

            <button
              onClick={() => setShowLeaveConfirm(true)}
              className="text-xs text-destructive hover:bg-destructive/10 px-2.5 py-1 rounded-lg transition-colors font-medium"
            >
              Leave Room
            </button>
          </div>

          <div className="aspect-video max-h-72 w-full rounded-xl bg-muted/60 border border-border/50 flex flex-col items-center justify-center relative overflow-hidden">
            {/* Attendees in room */}
            <div className="absolute top-4 right-4 flex items-center gap-2 bg-background/90 px-2.5 py-1 rounded-full border border-border shadow-sm">
              <span className="text-[11px] text-muted-foreground font-semibold">Active:</span>
              <ThemeAvatarGroup
                items={workspace.members.map((m) => ({
                  id: m.userId,
                  src: m.avatar,
                  name: m.name,
                  role: m.workspaceRole,
                }))}
                max={3}
                size="xs"
              />
            </div>

            <div className="text-center p-6">
              <div className="h-14 w-14 rounded-full bg-muted/60 text-muted-foreground flex items-center justify-center mx-auto mb-3">
                <Users className="h-7 w-7" />
              </div>
              <p className="text-sm font-bold text-foreground">You are in the meeting room</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                AI Knowledge Assistant is actively listening for live RFC citations.
              </p>
            </div>

            {/* Media controls */}
            <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-2">
              <button
                onClick={() => setMicActive(!micActive)}
                className={`p-2 rounded-full border transition-colors ${
                  micActive ? 'bg-card text-foreground border-border' : 'bg-destructive text-white border-destructive'
                }`}
                title={micActive ? 'Mute' : 'Unmute'}
              >
                {micActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              </button>
              <button
                onClick={() => setCamActive(!camActive)}
                className={`p-2 rounded-full border transition-colors ${
                  camActive ? 'bg-card text-foreground border-border' : 'bg-destructive text-white border-destructive'
                }`}
                title={camActive ? 'Turn off Camera' : 'Turn on Camera'}
              >
                {camActive ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upcoming Meetings List or Empty State */}
      <div className="space-y-4">
        <h2 className="text-base font-bold text-foreground">Scheduled Sessions</h2>
        
        <div className="rounded-xl border border-border bg-card overflow-hidden p-12 text-center">
          <div className="h-12 w-12 rounded-xl bg-muted/60 text-muted-foreground flex items-center justify-center mx-auto mb-3">
            <Calendar className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-foreground">No upcoming meetings scheduled</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            Collaborate on architecture specs with your team members in real-time with automatic semantic note generation.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <ThemeButton
              variant="outline"
              size="sm"
              leftIcon={<Calendar className="h-3.5 w-3.5" />}
              onClick={() => alert('Schedule Meeting calendar prompt')}
            >
              Schedule a Meeting
            </ThemeButton>
            <ThemeButton
              variant="primary"
              size="sm"
              leftIcon={<Video className="h-3.5 w-3.5" />}
              onClick={() => setInInstantRoom(true)}
            >
              Start Instant Huddle
            </ThemeButton>
          </div>
        </div>
      </div>

      {/* Leave Room Confirmation Dialog */}
      <LeaveConfirmationDialog
        isOpen={showLeaveConfirm}
        onClose={() => setShowLeaveConfirm(false)}
        onConfirm={() => {
          setShowLeaveConfirm(false)
          setInInstantRoom(false)
        }}
        itemName={`Live Huddle (${workspace.name})`}
        itemType="huddle room"
        confirmText="Leave Room"
        cancelText="Stay in Room"
      />
    </div>
  )
}
