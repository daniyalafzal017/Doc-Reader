import { useEffect, useRef, useState, type ChangeEvent, type FC, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Camera,
  Image as ImageIcon,
  Layers,
  Settings,
  Shield,
  Cpu,
  Save,
  CheckCircle2,
  Trash2,
  Users,
} from 'lucide-react'
import {
  ThemeButton,
  ThemeInput,
  ThemeAvatar,
  RoleBadge,
  Spinner,
  ImageCropperModal,
} from '@packages/library'
import { useSettings } from '../hooks/useSettings'
import { AiModelConfigsSection } from '../components/AiModelConfigsSection'
import { AiUsageSection } from '../components/AiUsageSection'
import {
  useWorkspace,
  useWorkspaceMembers,
  useWorkspaces,
} from '../../workspace/hooks/useWorkspace'
import { PaginationControls } from '../../../components/common/PaginationControls'
import { appRoutes } from '../../../utils/routes'
import { NotFoundPage } from '../../not-found/pages/NotFoundPage'

export const SettingsPage: FC = () => {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { workspaces } = useWorkspaces({ page: 1, limit: 20 })
  const [selectedWsId, setSelectedWsId] = useState<string>('')
  const workspace =
    workspaces.find((w) => w.id === selectedWsId) || workspaces[0]
  const {
    uploadWorkspaceAvatar,
    isUploadingAvatar,
    removeWorkspaceAvatar,
    isRemovingAvatar,
    uploadWorkspaceCover,
    isUploadingCover,
    removeWorkspaceCover,
    isRemovingCover,
  } = useWorkspace(workspace?.id)
  const { settings, isLoading, updateSettings, isUpdating } =
    useSettings(workspace?.id)

  const avatarInputRef = useRef<HTMLInputElement | null>(null)
  const bannerInputRef = useRef<HTMLInputElement | null>(null)
  const [cropTarget, setCropTarget] = useState<{
    kind: 'avatar' | 'banner'
    file: File
  } | null>(null)

  const handleImagePicked =
    (kind: 'avatar' | 'banner') => (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (file) setCropTarget({ kind, file })
    }

  const tabParam = searchParams.get('tab')
  const validTab =
    tabParam === 'ai' || tabParam === 'security' || tabParam === 'members'
      ? tabParam
      : 'general'
  const [activeTab, setActiveTab] = useState<'general' | 'ai' | 'security' | 'members'>(
    validTab
  )

  useEffect(() => {
    if (
      tabParam === 'general' ||
      tabParam === 'ai' ||
      tabParam === 'security' ||
      tabParam === 'members'
    ) {
      setActiveTab(tabParam)
    }
  }, [tabParam])

  const handleSelectTab = (next: 'general' | 'ai' | 'security' | 'members') => {
    setActiveTab(next)
    setSearchParams(next === 'general' ? {} : { tab: next }, { replace: true })
  }
  const [membersPage, setMembersPage] = useState(1)
  const {
    members,
    pagination: membersPagination,
    isLoading: isMembersLoading,
    isFetching: isMembersFetching,
  } = useWorkspaceMembers(
    workspace?.id,
    { page: membersPage, limit: 10 },
    activeTab === 'members'
  )
  const [workspaceName, setWorkspaceName] = useState('')
  const [chunkSize, setChunkSize] = useState('512')
  const [retrievalModel, setRetrievalModel] = useState('gemini-3-flash')
  const [isSaved, setIsSaved] = useState(false)

  useEffect(() => {
    if (settings) {
      setWorkspaceName(settings.name)
      setChunkSize(String(settings.chunkSize))
      setRetrievalModel(settings.retrievalModel)
    } else if (workspace) {
      setWorkspaceName(workspace.name)
    }
  }, [settings, workspace])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!workspace) return
    await updateSettings({
      name: workspaceName,
      retrievalModel,
      chunkSize: parseInt(chunkSize, 10) || 512,
    })
    setIsSaved(true)
    setTimeout(() => setIsSaved(false), 2500)
  }

  if (isLoading && !settings) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  if (!workspace) {
    return (
      <NotFoundPage
        resource="workspace"
        code="Empty"
        title="No workspace selected"
        description="Create or join a workspace first to configure workspace settings."
        primaryTo="/manage-workspaces"
        primaryLabel="Manage Workspaces"
        showGoBack={false}
      />
    )
  }

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-1">
            <Settings className="h-3.5 w-3.5" />
            <span>Workspace Configuration</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Settings
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage preferences, custom AI models & API keys, and security for{' '}
            <span className="text-foreground font-medium">{workspace.name}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {workspaces.length > 1 && (
            <select
              value={workspace.id}
              onChange={(e) => setSelectedWsId(e.target.value)}
              aria-label="Select workspace"
              className="h-9 px-3 text-xs font-medium rounded-lg border border-border bg-card text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
          )}
          {isSaved && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-semibold border border-primary/20">
              <CheckCircle2 className="h-4 w-4" />
              <span>Settings saved successfully</span>
            </div>
          )}
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border/60 pb-px">
        {[
          { key: 'general', label: 'General', icon: <Settings className="h-4 w-4" /> },
          { key: 'ai', label: 'AI & Models', icon: <Cpu className="h-4 w-4" /> },
          { key: 'security', label: 'Security & Access', icon: <Shield className="h-4 w-4" /> },
          { key: 'members', label: 'Members', icon: <Users className="h-4 w-4" /> },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => handleSelectTab(tab.key as typeof activeTab)}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-t-lg transition-colors border-b-2 -mb-px ${
              activeTab === tab.key
                ? 'border-primary text-primary bg-primary/5'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Panels */}
      {activeTab === 'ai' && (
        <div className="space-y-6">
          <AiModelConfigsSection />

          <AiUsageSection />

          <form
            onSubmit={handleSave}
            className="p-5 sm:p-6 rounded-2xl border border-border bg-card space-y-4"
          >
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Document Indexing Parameters
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Configure how documents are chunked for RAG search in {workspace.name}.
              </p>
            </div>
            <div className="space-y-1 max-w-md">
              <label className="text-xs font-semibold text-foreground">
                Vector Chunk Size (Tokens)
              </label>
              <select
                value={chunkSize}
                onChange={(e) => setChunkSize(e.target.value)}
                className="w-full h-10 px-3 text-xs rounded-lg border border-border/60 bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="256">256 Tokens (Fine-grained lookup)</option>
                <option value="512">512 Tokens (Balanced RFC standard)</option>
                <option value="1024">1024 Tokens (High Contextual Density)</option>
              </select>
            </div>
            <div className="pt-1">
              <ThemeButton
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isUpdating}
                loadingText="Saving..."
                leftIcon={<Save className="h-4 w-4" />}
              >
                Save Indexing Settings
              </ThemeButton>
            </div>
          </form>
        </div>
      )}

      {activeTab !== 'ai' && (
      <form onSubmit={handleSave} className="space-y-6">
        {activeTab === 'general' && (
          <div className="space-y-6">
            {/* Workspace Banner & Image Card */}
            <div className="rounded-2xl border border-border bg-card overflow-hidden">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImagePicked('avatar')}
              />
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImagePicked('banner')}
              />

              <div className="relative h-28 sm:h-36 w-full bg-muted overflow-hidden border-b border-border/60">
                {workspace.coverImage ? (
                  <img
                    src={workspace.coverImage}
                    alt={`${workspace.name} banner`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-primary/10 flex flex-col items-center justify-center text-muted-foreground gap-1">
                    <ImageIcon className="h-6 w-6 opacity-40" />
                    <span className="text-[11px] font-medium">
                      No workspace banner set (1200×400)
                    </span>
                  </div>
                )}

                <div className="absolute top-3 right-3 flex items-center gap-2">
                  <ThemeButton
                    type="button"
                    variant="outline"
                    size="sm"
                    className="bg-background/90 backdrop-blur-sm h-8 text-xs"
                    isLoading={isUploadingCover}
                    leftIcon={<Camera className="h-3.5 w-3.5" />}
                    onClick={() => bannerInputRef.current?.click()}
                  >
                    {workspace.coverImage ? 'Change Banner' : 'Upload Banner'}
                  </ThemeButton>
                  {workspace.coverImage && (
                    <ThemeButton
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="h-8 text-xs"
                      isLoading={isRemovingCover}
                      leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                      onClick={() => void removeWorkspaceCover()}
                    >
                      Remove
                    </ThemeButton>
                  )}
                </div>
              </div>

              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-14 w-14 rounded-2xl border border-border bg-muted overflow-hidden flex items-center justify-center shrink-0">
                    {workspace.avatar ? (
                      <img
                        src={workspace.avatar}
                        alt={workspace.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Layers className="h-6 w-6 text-primary" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-foreground">
                      Workspace Image & Banner
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Both uploads are cropped to exact dimensions (512×512 & 1200×400) before saving.
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <ThemeButton
                    type="button"
                    variant="outline"
                    size="sm"
                    isLoading={isUploadingAvatar}
                    leftIcon={<Camera className="h-3.5 w-3.5" />}
                    onClick={() => avatarInputRef.current?.click()}
                  >
                    {workspace.avatar ? 'Change Image' : 'Upload Image'}
                  </ThemeButton>
                  {workspace.avatar && (
                    <ThemeButton
                      type="button"
                      variant="ghost"
                      size="sm"
                      isLoading={isRemovingAvatar}
                      onClick={() => void removeWorkspaceAvatar()}
                      className="text-destructive"
                    >
                      Remove Image
                    </ThemeButton>
                  )}
                </div>
              </div>
            </div>

            <div className="p-6 rounded-2xl border border-border bg-card space-y-5">
              <h3 className="text-sm font-bold text-foreground">General Workspace Details</h3>

              <div className="space-y-4 max-w-md">
                <ThemeInput
                  label="Workspace Name"
                  value={workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  placeholder="Enter workspace name"
                />

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Tenant Plan</label>
                  <input
                    type="text"
                    disabled
                    value={settings?.plan || workspace.plan}
                    className="w-full h-10 px-3 text-xs rounded-lg border border-border/60 bg-muted/40 text-muted-foreground cursor-not-allowed"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Workspace Identifier
                  </label>
                  <input
                    type="text"
                    disabled
                    value={workspace.id}
                    className="w-full h-10 px-3 text-xs rounded-lg border border-border/60 bg-muted/40 text-muted-foreground font-mono cursor-not-allowed"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'security' && (
          <div className="p-6 rounded-2xl border border-border bg-card space-y-4">
            <h3 className="text-sm font-bold text-foreground">Security Controls</h3>
            <p className="text-xs text-muted-foreground">
              Backed by Neon Managed Better Auth and PostgreSQL row-scoped access checks.
            </p>
            <div className="p-4 rounded-xl border border-border bg-background flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-foreground">
                  Two-Factor Authentication
                </span>
                <p className="text-[11px] text-muted-foreground">
                  Policy enforced for workspace contributors.
                </p>
              </div>
              <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded">
                {settings?.twoFactorEnforced ? 'Active' : 'Optional'}
              </span>
            </div>
          </div>
        )}

        {activeTab === 'members' && (
          <div className="p-6 rounded-2xl border border-border bg-card space-y-4">
            <h3 className="text-sm font-bold text-foreground">
              Workspace Members & Permissions
            </h3>
            <p className="text-xs text-muted-foreground">
              Collaborators currently enrolled in {workspace.name}.
            </p>
            {isMembersLoading ? (
              <div className="flex items-center justify-center py-6">
                <Spinner size="sm" />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-2">
                  {members.map((member) => (
                    <div
                      key={member.userId}
                      onClick={() => navigate(appRoutes.user(member.userRef || member.userId))}
                      className="p-3 rounded-lg border border-border bg-background flex items-center justify-between text-xs cursor-pointer hover:border-primary/40 hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <ThemeAvatar src={member.avatar} name={member.name} size="md" />
                        <div>
                          <span className="font-semibold text-foreground">{member.name}</span>
                          <div className="text-[10px] text-muted-foreground">
                            {member.email}
                          </div>
                        </div>
                      </div>
                      <RoleBadge role={member.workspaceRole} size="xs" />
                    </div>
                  ))}
                </div>
                <PaginationControls
                  pagination={membersPagination}
                  onPageChange={setMembersPage}
                  itemLabel="members"
                  isFetching={isMembersFetching}
                />
              </div>
            )}
          </div>
        )}

        <div className="pt-2">
          <ThemeButton
            type="submit"
            variant="primary"
            size="sm"
            isLoading={isUpdating}
            loadingText="Saving..."
            leftIcon={<Save className="h-4 w-4" />}
          >
            Save Changes
          </ThemeButton>
        </div>
      </form>
      )}

      <ImageCropperModal
        open={Boolean(cropTarget)}
        imageFile={cropTarget?.file || null}
        title={
          cropTarget?.kind === 'avatar'
            ? 'Crop Workspace Image'
            : 'Crop Workspace Banner'
        }
        description={
          cropTarget?.kind === 'avatar'
            ? 'Frame your 512×512 workspace emblem. Only the cropped dimensions will be stored.'
            : 'Frame your 1200×400 widescreen workspace banner. Only the cropped dimensions will be stored.'
        }
        aspect={cropTarget?.kind === 'banner' ? 3 : 1}
        cropShape="rect"
        outputWidth={cropTarget?.kind === 'banner' ? 1200 : 512}
        outputHeight={cropTarget?.kind === 'banner' ? 400 : 512}
        isSubmitting={isUploadingAvatar || isUploadingCover}
        onCancel={() => setCropTarget(null)}
        onCropComplete={async (croppedFile) => {
          if (!cropTarget) return
          if (cropTarget.kind === 'avatar') {
            await uploadWorkspaceAvatar(croppedFile)
          } else {
            await uploadWorkspaceCover(croppedFile)
          }
          setCropTarget(null)
        }}
      />
    </div>
  )
}
