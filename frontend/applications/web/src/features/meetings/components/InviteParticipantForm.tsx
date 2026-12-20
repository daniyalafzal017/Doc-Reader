import { useState, type FC, type FormEvent } from 'react'
import { Check, Loader2, ShieldAlert, UserPlus } from 'lucide-react'
import { ThemeButton, ThemeInput, cn } from '@packages/library'
import { getNotInWorkspaceUsers, type NotInWorkspaceUser } from '../types'

interface InviteParticipantFormProps {
  onInvite: (payload: {
    emails: string[]
    addToWorkspace?: boolean
  }) => Promise<unknown>
  isInviting?: boolean
  className?: string
}

/**
 * Invite by email. Everyone in a meeting must belong to the workspace: when the invitee is
 * outside it, the backend answers 409 and we ask to add them to the workspace first.
 */
export const InviteParticipantForm: FC<InviteParticipantFormProps> = ({
  onInvite,
  isInviting = false,
  className,
}) => {
  const [email, setEmail] = useState('')
  const [notice, setNotice] = useState<{ type: 'ok' | 'error'; text: string } | null>(
    null
  )
  const [outsiders, setOutsiders] = useState<{
    email: string
    users: NotInWorkspaceUser[]
  } | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (addToWorkspace: boolean, targetEmail: string) => {
    setBusy(true)
    setNotice(null)
    try {
      await onInvite({
        emails: [targetEmail],
        ...(addToWorkspace ? { addToWorkspace: true } : {}),
      })
      setEmail('')
      setOutsiders(null)
      setNotice({
        type: 'ok',
        text: addToWorkspace
          ? `${targetEmail} was added to the workspace and invited.`
          : `Invitation sent to ${targetEmail}.`,
      })
    } catch (err) {
      const users = getNotInWorkspaceUsers(err)
      if (users && users.length > 0 && !addToWorkspace) {
        setOutsiders({ email: targetEmail, users })
      } else {
        setOutsiders(null)
        setNotice({
          type: 'error',
          text: err instanceof Error ? err.message : 'Could not send the invite.',
        })
      }
    } finally {
      setBusy(false)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const value = email.trim()
    if (!value) return
    void submit(false, value)
  }

  const loading = busy || isInviting

  return (
    <div className={cn('space-y-2.5', className)}>
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <ThemeInput
          type="email"
          placeholder="Add people by email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setOutsiders(null)
          }}
          className="h-9 text-xs"
        />
        <ThemeButton
          type="submit"
          variant="primary"
          size="sm"
          className="h-9 shrink-0 px-3 text-xs"
          leftIcon={<UserPlus className="h-3.5 w-3.5" />}
          isLoading={loading && !outsiders}
          disabled={!email.trim() || loading}
        >
          Invite
        </ThemeButton>
      </form>

      {outsiders && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2.5">
          <div className="flex items-start gap-2 text-xs text-foreground">
            <ShieldAlert className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>
                {outsiders.users.map((u) => u.name || u.email).join(', ')}
              </strong>{' '}
              {outsiders.users.length === 1 ? 'is' : 'are'} not in this workspace.
              People must be workspace members before they can join the meeting.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ThemeButton
              type="button"
              variant="primary"
              size="sm"
              className="h-8 text-xs"
              isLoading={loading}
              loadingText="Adding..."
              onClick={() => void submit(true, outsiders.email)}
            >
              Add to workspace &amp; invite
            </ThemeButton>
            <ThemeButton
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-xs"
              disabled={loading}
              onClick={() => setOutsiders(null)}
            >
              Cancel
            </ThemeButton>
          </div>
        </div>
      )}

      {notice && (
        <p
          className={cn(
            'text-[11px] flex items-center gap-1.5',
            notice.type === 'ok' ? 'text-primary' : 'text-destructive'
          )}
        >
          {notice.type === 'ok' ? (
            <Check className="h-3 w-3" />
          ) : loading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : null}
          {notice.text}
        </p>
      )}
    </div>
  )
}
