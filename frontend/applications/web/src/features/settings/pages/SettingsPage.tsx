import { useEffect, useState, type FC, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Settings,
  Shield,
  Cpu,
  Save,
  CheckCircle2,
  Users,
} from 'lucide-react'
import { ThemeButton, ThemeInput, ThemeAvatar, RoleBadge, Spinner } from '@packages/library'
import { useSettings } from '../hooks/useSettings'
import { useWorkspaceMembers, useWorkspaces } from '../../workspace/hooks/useWorkspace'
import { PaginationControls } from '../../../components/common/PaginationControls'

export const SettingsPage: FC = () => {
  const navigate = useNavigate()
  const { workspaces } = useWorkspaces({ page: 1, limit: 10 })
  const workspace = workspaces[0]
  const { settings, availableModels, isLoading, updateSettings, isUpdating } =
    useSettings(workspace?.id)

  const [activeTab, setActiveTab] = useState<'general' | 'ai' | 'security' | 'members'>(
    'general'
  )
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
      <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card">
        <Settings className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-40" />
        <h2 className="text-base font-bold text-foreground">No workspace selected</h2>
        <p className="text-xs text-muted-foreground mt-1">
          Create or join a workspace first to configure settings.
        </p>
      </div>
    )
  }

  const modelOptions =
    availableModels.length > 0
      ? availableModels
      : ['gemini-3-flash', 'claude-sonnet-4-6', 'gpt-5-mini', 'llama-3.3-70b-versatile']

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
            Manage preferences, AI ingestion parameters, and security for{' '}
            <span className="text-foreground font-medium">{workspace.name}</span>.
          </p>
        </div>

        {isSaved && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-semibold border border-primary/20">
            <CheckCircle2 className="h-4 w-4" />
            <span>Settings saved successfully</span>
          </div>
        )}
      </div>

      {/* Settings Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border/60 pb-px">
        {[
          { key: 'general', label: 'General', icon: <Settings className="h-4 w-4" /> },
          { key: 'ai', label: 'AI & Retrieval', icon: <Cpu className="h-4 w-4" /> },
          { key: 'security', label: 'Security & Access', icon: <Shield className="h-4 w-4" /> },
          { key: 'members', label: 'Members', icon: <Users className="h-4 w-4" /> },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as typeof activeTab)}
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
      <form onSubmit={handleSave} className="space-y-6">
        {activeTab === 'general' && (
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
        )}

        {activeTab === 'ai' && (
          <div className="p-6 rounded-2xl border border-border bg-card space-y-5">
            <h3 className="text-sm font-bold text-foreground">
              AI Ingestion & Vector Search Parameters
            </h3>

            <div className="space-y-4 max-w-md">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">
                  Default LLM Assistant
                </label>
                <select
                  value={retrievalModel}
                  onChange={(e) => setRetrievalModel(e.target.value)}
                  className="w-full h-10 px-3 text-xs rounded-lg border border-border/60 bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {modelOptions.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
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
                      onClick={() => navigate(`/users/${member.userId}`)}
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
    </div>
  )
}
