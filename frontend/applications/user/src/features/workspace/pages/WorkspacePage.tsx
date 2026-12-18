import { useState, type FC } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Folder,
  Plus,
  UploadCloud,
  Search,
  Sparkles,
  Layers,
  FileText,
  Clock,
  ArrowRight,
  ShieldCheck,
  HardDrive,
  Lock,
} from 'lucide-react'
import {
  ThemeButton,
  ThemeAvatarGroup,
  DataTable,
  ContentCard,
  ViewToggle,
  type ViewMode,
  type TableColumn,
} from '@packages/library'
import { useWorkspace } from '../hooks/useWorkspace'
import { getWorkspaceById } from '../../../data/workspaces'

export const WorkspacePage: FC = () => {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const navigate = useNavigate()
  const { workspace: queryWorkspace, totalFiles: queryTotalFiles, isLoading } = useWorkspace(workspaceId)
  const workspace = queryWorkspace || getWorkspaceById(workspaceId)
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [filterQuery, setFilterQuery] = useState('')

  const filteredFolders = workspace.folders.filter((f) =>
    f.name.toLowerCase().includes(filterQuery.toLowerCase())
  )

  const folderColumns: TableColumn<(typeof workspace.folders)[0]>[] = [
    {
      id: 'name',
      header: 'Folder Name',
      cell: (folder) => (
        <div className="flex items-center gap-2.5 font-medium">
          <div className="h-8 w-8 rounded-lg bg-muted/60 text-muted-foreground flex items-center justify-center shrink-0">
            {folder.isPrivate ? <Lock className="h-4 w-4" /> : <Folder className="h-4 w-4 text-primary" />}
          </div>
          <div>
            <span className="font-bold text-foreground hover:text-primary transition-colors block text-xs">
              {folder.name}
            </span>
            {folder.description && (
              <span className="text-[11px] text-muted-foreground truncate max-w-xs block leading-tight">
                {folder.description}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      id: 'privacy',
      header: 'Access',
      cell: (folder) =>
        folder.isPrivate ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted-foreground bg-muted border border-border/80 px-2 py-0.5 rounded-full">
            <Lock className="h-2.5 w-2.5" />
            Private
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
            Shared
          </span>
        ),
    },
    {
      id: 'files',
      header: 'Documents',
      cell: (folder) => (
        <span className="text-muted-foreground font-medium text-xs">
          {folder.filesCount} document{folder.filesCount === 1 ? '' : 's'}
        </span>
      ),
    },
    {
      id: 'members',
      header: 'Team Members',
      cell: (folder) =>
        folder.members && folder.members.length > 0 ? (
          <ThemeAvatarGroup
            items={folder.members.map((m) => ({
              id: m.userId,
              src: m.avatar,
              name: m.name,
              role: m.role,
            }))}
            max={3}
            size="xs"
          />
        ) : (
          <span className="text-muted-foreground text-[11px]">—</span>
        ),
    },
    {
      id: 'actions',
      header: 'Action',
      align: 'right',
      cell: (folder) => (
        <span className="inline-flex items-center gap-1 font-semibold text-primary text-xs hover:underline">
          Open <ArrowRight className="h-3 w-3" />
        </span>
      ),
    },
  ]

  const totalFiles = queryTotalFiles || workspace.folders.reduce((acc, f) => acc + (f.filesCount || 0), 0)

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300">
      {/* Workspace Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary mb-1">
            <Layers className="h-3.5 w-3.5" />
            <span>Workspace Overview</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-3">
            <div className={`h-8 w-8 rounded-xl flex items-center justify-center text-white shrink-0 shadow-md ${workspace.color.gradient}`}>
              {workspace.iconName === 'Sparkles' ? (
                <Sparkles className="h-4 w-4 stroke-[2.2]" />
              ) : workspace.iconName === 'ShieldCheck' ? (
                <ShieldCheck className="h-4 w-4 stroke-[2.2]" />
              ) : (
                <Layers className="h-4 w-4 stroke-[2.2]" />
              )}
            </div>
            <span>{workspace.name}</span>
          </h1>
          <div className="flex flex-wrap items-center gap-3 mt-1.5">
            <p className="text-xs text-muted-foreground">
              Plan: <span className="text-primary font-medium">{workspace.plan}</span> • {workspace.folders.length} active knowledge folders • {totalFiles} total indexed documents
            </p>
            {workspace.members && workspace.members.length > 0 && (
              <div className="flex items-center gap-1.5 pl-2 border-l border-border/60">
                <span className="text-[11px] text-muted-foreground font-semibold">Team:</span>
                <ThemeAvatarGroup
                  items={workspace.members.map((m) => ({
                    id: m.userId,
                    src: m.avatar,
                    name: m.name,
                    role: m.workspaceRole,
                  }))}
                  max={4}
                  size="xs"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeButton
            variant="outline"
            size="sm"
            leftIcon={<UploadCloud className="h-4 w-4" />}
            onClick={() => alert(`Upload triggered for ${workspace.name}`)}
          >
            Upload Files
          </ThemeButton>
          <ThemeButton
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => alert(`New Folder modal triggered in ${workspace.name}`)}
          >
            New Folder
          </ThemeButton>
        </div>
      </div>

      {/* Quick Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Folders</span>
            <Folder className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight text-foreground">{workspace.folders.length}</div>
          <div className="mt-1 text-xs text-muted-foreground">All active</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Documents</span>
            <FileText className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight text-foreground">{totalFiles}</div>
          <div className="mt-1 text-xs text-muted-foreground">Semantic indexed</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Storage Allocation</span>
            <HardDrive className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight text-foreground">12.4 GB</div>
          <div className="mt-1 text-xs text-muted-foreground">Of 50 GB Quota</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Compliance Status</span>
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight text-foreground">SOC-2</div>
          <div className="mt-1 text-xs text-muted-foreground">Encrypted in transit</div>
        </div>
      </div>

      {/* Folders in this Workspace */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-foreground">Folders in {workspace.name}</h2>
            <p className="text-xs text-muted-foreground">
              Click any folder below to navigate and manage its documents
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search folders..."
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <ViewToggle view={viewMode} onChange={setViewMode} />
          </div>
        </div>

        {filteredFolders.length === 0 ? (
          <div className="p-12 text-center rounded-xl border border-dashed border-border bg-card">
            <Folder className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-40" />
            <h3 className="text-sm font-semibold text-foreground">No matching folders found</h3>
            <p className="text-xs text-muted-foreground mt-1">Try adjusting your search criteria or create a new folder.</p>
          </div>
        ) : viewMode === 'list' ? (
          <DataTable
            columns={folderColumns}
            data={filteredFolders}
            keyExtractor={(f) => f.id}
            onRowClick={(folder) => navigate(`/workspaces/${workspace.id}/folders/${folder.id}`)}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredFolders.map((folder) => (
              <div
                key={folder.id}
                onClick={() => navigate(`/workspaces/${workspace.id}/folders/${folder.id}`)}
                className="group p-5 rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-muted/40 transition-all cursor-pointer flex flex-col justify-between shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="h-9 w-9 rounded-lg bg-muted/60 text-muted-foreground flex items-center justify-center group-hover:scale-105 transition-transform group-hover:text-foreground">
                      {folder.isPrivate ? <Lock className="h-4 w-4" /> : <Folder className="h-4 w-4" />}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {folder.isPrivate && (
                        <span className="text-[10px] font-medium text-muted-foreground bg-muted border border-border/60 px-2 py-0.5 rounded-full">
                          Private
                        </span>
                      )}
                      <span className="text-[11px] font-medium text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full">
                        {folder.filesCount} files
                      </span>
                    </div>
                  </div>

                  <h3 className="font-bold text-sm text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                    {folder.name}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">
                    {folder.description || 'Knowledge repository files, schemas, and semantic vectors.'}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    {folder.members && folder.members.length > 0 && (
                      <ThemeAvatarGroup
                        items={folder.members.map((m) => ({
                          id: m.userId,
                          src: m.avatar,
                          name: m.name,
                          role: m.role,
                        }))}
                        max={3}
                        size="xs"
                      />
                    )}
                    <span className="inline-flex items-center gap-1 text-[11px]">
                      <Clock className="h-3 w-3" /> Updated
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-medium text-foreground group-hover:translate-x-0.5 transition-transform">
                    Open <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
