import { useState, type FC } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Briefcase,
  Layers,
  Sparkles,
  ShieldCheck,
  Crown,
  Shield,
  User,
  Folder,
  ArrowRight,
  LogOut,
  Trash2,
  AlertTriangle,
  Users,
  HardDrive,
  CheckCircle2,
} from 'lucide-react'
import {
  ThemeButton,
  ThemeAvatarGroup,
  RoleBadge,
  DeleteConfirmationDialog,
  LeaveConfirmationDialog,
} from '@packages/library'
import { useManageWorkspaces } from '../hooks/useManageWorkspaces'
import type { WorkspaceWithUserMeta, WorkspaceRole } from '../types'

export const ManageWorkspacesPage: FC = () => {
  const navigate = useNavigate()
  const {
    workspaces,
    isLoading,
    deleteWorkspace,
    isDeleting,
    leaveWorkspace,
    isLeaving,
    refetch,
  } = useManageWorkspaces()

  // State for deletion dialog
  const [deleteTarget, setDeleteTarget] = useState<WorkspaceWithUserMeta | null>(null)
  // State for leave dialog
  const [leaveTarget, setLeaveTarget] = useState<WorkspaceWithUserMeta | null>(null)
  // Status message notification
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return
    try {
      const res = await deleteWorkspace(deleteTarget.id)
      if (res.success) {
        setStatusMessage({ type: 'success', text: res.message })
        setDeleteTarget(null)
      } else {
        setStatusMessage({ type: 'error', text: res.message })
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to delete workspace.' })
    }
  }

  const handleLeaveConfirm = async () => {
    if (!leaveTarget) return
    try {
      const res = await leaveWorkspace(leaveTarget.id)
      if (res.success) {
        setStatusMessage({ type: 'success', text: res.message })
        setLeaveTarget(null)
      } else {
        setStatusMessage({ type: 'error', text: res.message })
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to leave workspace.' })
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary mb-1">
            <Briefcase className="h-3.5 w-3.5" />
            <span>Workspace Directory</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Manage Workspaces
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            View and manage all workspaces you are a member of, inspect your privileges, or manage folders.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeButton
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading}
          >
            Refresh
          </ThemeButton>
        </div>
      </div>

      {/* Status banner */}
      {statusMessage && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-xs font-medium animate-in fade-in-0 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
              : 'bg-destructive/10 text-destructive border-destructive/30'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage.text}</span>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="hover:underline font-bold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Workspaces List Grid */}
      {workspaces.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card">
          <Briefcase className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-30" />
          <h3 className="text-base font-bold text-foreground">No accessible workspaces</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            You do not currently belong to any workspace. Contact an administrator to receive an invitation.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {workspaces.map((ws) => {
            const isCreator = ws.currentUserRole === 'creator'
            const WsIcon =
              ws.iconName === 'Sparkles'
                ? Sparkles
                : ws.iconName === 'ShieldCheck'
                ? ShieldCheck
                : Layers

            return (
              <div
                key={ws.id}
                className="rounded-2xl border border-border bg-card p-6 flex flex-col justify-between hover:border-primary/40 transition-all shadow-xs space-y-5"
              >
                {/* Card Top: Icon, Title, Role Badge */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-11 w-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm ${ws.color.gradient}`}
                      >
                        <WsIcon className="h-5 w-5 stroke-[2.2]" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-foreground truncate">
                          {ws.name}
                        </h2>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                          <span className="font-mono text-[11px] text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                            {ws.slug}
                          </span>
                          <span>•</span>
                          <span>{ws.plan}</span>
                        </div>
                      </div>
                    </div>

                    {/* Role badge */}
                    <RoleBadge role={ws.currentUserRole} size="sm" />
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {ws.description}
                  </p>
                </div>

                {/* Card Middle: Stats & Team */}
                <div className="grid grid-cols-2 gap-3 py-3 px-3.5 rounded-xl bg-muted/30 border border-border/50 text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                      Accessible Folders
                    </span>
                    <span className="text-sm font-extrabold text-foreground flex items-center gap-1.5 mt-0.5">
                      <Folder className="h-3.5 w-3.5 text-primary" />
                      {ws.accessibleFoldersCount} folder{ws.accessibleFoldersCount === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                      Team Members
                    </span>
                    <div className="flex items-center gap-2 mt-1">
                      <ThemeAvatarGroup
                        items={ws.members.map((m) => ({
                          id: m.userId,
                          src: m.avatar,
                          name: m.name,
                          role: m.workspaceRole,
                        }))}
                        max={3}
                        size="xs"
                      />
                      <span className="text-xs font-semibold text-muted-foreground">
                        ({ws.members.length})
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Bottom: Actions */}
                <div className="pt-2 border-t border-border/40 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    {/* View Details button */}
                    <ThemeButton
                      variant="primary"
                      size="sm"
                      onClick={() => navigate(`/manage-workspaces/${ws.id}`)}
                      rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                    >
                      Manage & Details
                    </ThemeButton>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Leave workspace button (anyone can leave) */}
                    <ThemeButton
                      variant="ghost"
                      size="sm"
                      className="text-xs text-muted-foreground hover:text-foreground"
                      leftIcon={<LogOut className="h-3.5 w-3.5" />}
                      onClick={() => setLeaveTarget(ws)}
                    >
                      Leave
                    </ThemeButton>

                    {/* Delete workspace button (ONLY creator can delete) */}
                    {isCreator && (
                      <ThemeButton
                        variant="destructive"
                        size="sm"
                        className="text-xs"
                        leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                        onClick={() => setDeleteTarget(ws)}
                      >
                        Delete
                      </ThemeButton>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Delete Workspace Dialog (Creator Only) */}
      <DeleteConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        itemName={deleteTarget?.name}
        itemType="workspace"
        isLoading={isDeleting}
        description={
          deleteTarget ? (
            <>
              Are you sure you want to permanently delete{' '}
              <strong className="text-foreground font-semibold">"{deleteTarget.name}"</strong>? This
              action is irreversible. All folders, documents, and vector embeddings in this workspace
              will be permanently removed.
            </>
          ) : undefined
        }
      />

      {/* Leave Workspace Dialog */}
      <LeaveConfirmationDialog
        isOpen={Boolean(leaveTarget)}
        onClose={() => setLeaveTarget(null)}
        onConfirm={handleLeaveConfirm}
        itemName={leaveTarget?.name}
        itemType="workspace"
        isLoading={isLeaving}
      />
    </div>
  )
}
