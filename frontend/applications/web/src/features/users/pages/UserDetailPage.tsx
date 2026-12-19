import { useState, type FC } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  FileText,
  Folder,
  HardDrive,
  Layers,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Sparkles,
  User,
} from 'lucide-react'
import {
  FileViewerModal,
  RoleBadge,
  Spinner,
  ThemeAvatar,
  ThemeButton,
  type FileViewerFile,
} from '@packages/library'
import { useAuthStore } from '../../../store/useAuthStore'
import { formatBytes } from '../../../types/models'
import { appRoutes } from '../../../utils/routes'
import { useUserDetail } from '../hooks/useUsersFeature'

export const UserDetailPage: FC = () => {
  const { userId } = useParams<{ userId: string }>()
  const navigate = useNavigate()
  const { user: currentUser } = useAuthStore()

  const {
    profile,
    sharedWorkspaces,
    sharedFolders,
    isLoading,
    isSharedLoading,
    isError,
    error,
  } = useUserDetail(userId)

  const [previewImage, setPreviewImage] = useState<FileViewerFile | null>(null)

  if (isLoading && !profile) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  if (isError || !profile) {
    return (
      <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card space-y-4">
        <AlertTriangle className="h-10 w-10 text-destructive mx-auto" />
        <h2 className="text-base font-bold text-foreground">User not found</h2>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          {error instanceof Error
            ? error.message
            : 'This user account could not be located.'}
        </p>
        <ThemeButton
          variant="outline"
          size="sm"
          leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
          onClick={() => navigate('/users')}
        >
          Back to People Directory
        </ThemeButton>
      </div>
    )
  }

  const isOwnAccount = currentUser?.id === profile.id

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300 max-w-5xl">
      <div>
        <ThemeButton
          type="button"
          variant="ghost"
          size="sm"
          leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
          onClick={() => navigate('/users')}
          className="px-2 h-7 text-xs text-muted-foreground hover:text-foreground"
        >
          Back to People Directory
        </ThemeButton>
      </div>

      {/* Cover & Identity Banner */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="relative h-36 sm:h-48 w-full bg-muted overflow-hidden">
          {profile.coverImage ? (
            <img
              src={profile.coverImage}
              alt={`${profile.name} cover`}
              onClick={() =>
                setPreviewImage({
                  id: `${profile.id}-cover`,
                  name: `${profile.name} — Cover Image`,
                  url: profile.coverImage,
                  mimeType: 'image/png',
                })
              }
              className="h-full w-full object-cover cursor-pointer"
            />
          ) : (
            <div className="h-full w-full bg-primary/10 flex items-center justify-center text-muted-foreground/50">
              <User className="h-10 w-10" />
            </div>
          )}
        </div>

        <div className="px-5 sm:px-7 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-12 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div
                onClick={() =>
                  profile.avatar &&
                  setPreviewImage({
                    id: `${profile.id}-avatar`,
                    name: `${profile.name} — Profile Photo`,
                    url: profile.avatar,
                    mimeType: 'image/png',
                  })
                }
                className={profile.avatar ? 'cursor-pointer w-fit' : 'w-fit'}
                title={profile.avatar ? 'Click to preview photo' : undefined}
              >
                <ThemeAvatar
                  src={profile.avatar}
                  name={profile.name}
                  size="2xl"
                  className="h-24 w-24 sm:h-28 sm:w-28 text-2xl ring-4 ring-card shadow-md"
                />
              </div>

              <div className="space-y-1 pt-2 sm:pt-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-foreground">
                    {profile.name}
                  </h1>
                  <RoleBadge role={profile.role} size="sm" />
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" /> {profile.email}
                  </span>
                  {(profile.designation || profile.department) && (
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5" />
                      {[profile.designation, profile.department]
                        .filter(Boolean)
                        .join(' • ')}
                    </span>
                  )}
                  {profile.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" /> {profile.phone}
                    </span>
                  )}
                  {profile.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {profile.location}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {isOwnAccount && (
              <ThemeButton
                variant="primary"
                size="sm"
                leftIcon={<Pencil className="h-3.5 w-3.5" />}
                onClick={() => navigate('/profile')}
              >
                Edit My Profile
              </ThemeButton>
            )}
          </div>

          {profile.bio && (
            <p className="mt-5 pt-4 border-t border-border/50 text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {profile.bio}
            </p>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Workspaces</span>
            <Layers className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black text-foreground">
            {profile.stats?.workspacesCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Total enrolled</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Folders</span>
            <Folder className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black text-foreground">
            {profile.stats?.foldersCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Creator or member</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Files Authored</span>
            <FileText className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black text-foreground">
            {profile.stats?.documentsCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Uploaded documents</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Storage Authored</span>
            <HardDrive className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black text-foreground">
            {formatBytes(profile.stats?.storageUsedBytes ?? 0)}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Stored in Neon S3</div>
        </div>
      </div>

      {/* Shared Workspaces */}
      <div className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-foreground flex items-center gap-2">
            <Layers className="h-4 w-4 text-primary" />
            {isOwnAccount ? 'Your Workspaces' : `Shared Workspaces (${sharedWorkspaces.length})`}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Workspaces you both belong to.
          </p>
        </div>

        {isSharedLoading ? (
          <div className="flex items-center justify-center py-8">
            <Spinner size="sm" />
          </div>
        ) : sharedWorkspaces.length === 0 ? (
          <div className="p-6 text-center rounded-xl border border-dashed border-border bg-card text-xs text-muted-foreground">
            No shared workspaces between your accounts yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sharedWorkspaces.map((ws) => (
              <div
                key={ws.id}
                onClick={() => navigate(appRoutes.workspaceOverview(ws))}
                className="group p-4 rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-muted/30 transition-all cursor-pointer space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    {ws.iconName === 'Sparkles' ? (
                      <Sparkles className="h-4 w-4" />
                    ) : (
                      <Layers className="h-4 w-4" />
                    )}
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                    {ws.plan}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors truncate">
                    {ws.name}
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    {ws.foldersCount} folder{ws.foldersCount === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Shared Folders */}
      <div className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-foreground flex items-center gap-2">
            <Folder className="h-4 w-4 text-primary" />
            {isOwnAccount ? 'Your Folders' : `Shared Folders (${sharedFolders.length})`}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Folders where both accounts hold folder access.
          </p>
        </div>

        {isSharedLoading ? (
          <div className="flex items-center justify-center py-8">
            <Spinner size="sm" />
          </div>
        ) : sharedFolders.length === 0 ? (
          <div className="p-6 text-center rounded-xl border border-dashed border-border bg-card text-xs text-muted-foreground">
            No shared folders with this user yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sharedFolders.map((folder) => (
              <div
                key={folder.id}
                onClick={() =>
                  navigate(appRoutes.folder(folder.workspaceRef || folder.workspaceId, folder))
                }
                className="group p-4 rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-muted/30 transition-all cursor-pointer flex flex-col justify-between space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="h-8 w-8 rounded-lg bg-muted text-muted-foreground flex items-center justify-center">
                    {folder.isPrivate ? (
                      <Lock className="h-4 w-4" />
                    ) : (
                      <Folder className="h-4 w-4 text-primary" />
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full">
                    {folder.filesCount} file{folder.filesCount === 1 ? '' : 's'}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors truncate">
                    {folder.name}
                  </h3>
                  <p className="text-[11px] text-muted-foreground truncate">
                    Workspace: {folder.workspaceName}
                  </p>
                </div>
                <div className="flex justify-end text-[11px] font-semibold text-primary">
                  <span className="inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    Open Folder <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {previewImage && (
        <FileViewerModal
          isOpen={Boolean(previewImage)}
          onClose={() => setPreviewImage(null)}
          file={previewImage}
        />
      )}
    </div>
  )
}
