import { useState, type FC } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Folder,
  FileText,
  UploadCloud,
  Plus,
  Search,
  ArrowLeft,
  FileCheck,
  CheckCircle2,
  Share2,
  Trash2,
  Download,
  Filter,
  Lock,
} from "lucide-react";
import {
  ThemeButton,
  ThemeAvatar,
  ThemeAvatarGroup,
  DeleteConfirmationDialog,
  DataTable,
  ContentCard,
  ViewToggle,
  type ViewMode,
  type TableColumn,
} from "@packages/library";
import { useFolderDetail } from "../hooks/useFolderDetail";
import { WORKSPACES, getWorkspaceById } from "../../../data/workspaces";

export const FolderDetailPage: FC = () => {
  const { workspaceId, folderId } = useParams<{
    workspaceId: string;
    folderId: string;
  }>();
  const navigate = useNavigate();
  const workspace = getWorkspaceById(workspaceId);

  const {
    folder: queryFolder,
    documents: queryDocs,
    members,
    isUploading,
    uploadDocument,
  } = useFolderDetail(folderId);
  const folder =
    queryFolder || workspace?.folders.find((f) => f.id === folderId);
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [searchDoc, setSearchDoc] = useState("");
  const [deleteDocTarget, setDeleteDocTarget] = useState<{ id: string; name: string } | null>(null);
  const [localDeletedDocIds, setLocalDeletedDocIds] = useState<string[]>([]);

  // Map real documents or fallback
  const docsList =
    queryDocs && queryDocs.length > 0
      ? queryDocs.map((d) => ({
          id: d.id,
          name: d.name,
          size: d.sizeFormatted,
          updatedAt: new Date(d.updatedAt).toLocaleDateString(),
          type: d.extension.toUpperCase(),
          extension: d.extension,
          mediaUrl: d.downloadUrl || d.contentPreview || "",
          status: (d.status === "ready" || d.status === "indexed" ? "Indexed" : "Syncing") as
            | "Indexed"
            | "Syncing",
          author: {
            name: d.author?.name || "Alex River",
            avatar: d.author?.avatar,
            email: d.author?.email,
          },
          summary: d.summary,
          tags: d.tags,
        }))
      : folder?.content && folder.content.length > 0
        ? folder.content.map((d) => ({
            id: d.id,
            name: d.name,
            size: d.sizeFormatted,
            updatedAt: new Date(d.updatedAt).toLocaleDateString(),
            type: d.extension.toUpperCase(),
            extension: d.extension,
            mediaUrl: d.downloadUrl || d.contentPreview || "",
            status: (d.status === "ready" || d.status === "indexed" ? "Indexed" : "Syncing") as
              | "Indexed"
              | "Syncing",
            author: {
              name: d.author?.name || "Alex River",
              avatar: d.author?.avatar,
              email: d.author?.email,
            },
            summary: d.summary,
            tags: d.tags,
          }))
        : folder
          ? [
              {
                id: "doc-1",
                name: `${folder.name} - Specification Overview.pdf`,
                size: "3.4 MB",
                updatedAt: "2 hours ago",
                type: "PDF",
                extension: "pdf",
                mediaUrl: "",
                status: "Indexed" as const,
                author: {
                  name: "Alex River",
                  avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80",
                },
                summary: "Core technical architecture, API schemas, and deployment notes.",
                tags: ["docs", "v1.0"],
              },
              {
                id: "doc-img-1",
                name: `${folder.name} - Cluster Topology.png`,
                size: "1.8 MB",
                updatedAt: "3 hours ago",
                type: "PNG",
                extension: "png",
                mediaUrl: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=800&auto=format&fit=crop&q=80",
                status: "Indexed" as const,
                author: {
                  name: "Alex River",
                  avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80",
                },
                summary: "Network topology diagram of distributed vector cluster.",
                tags: ["diagram", "cluster"],
              },
              {
                id: "doc-img-2",
                name: `${folder.name} - Design System Specs.jpg`,
                size: "2.6 MB",
                updatedAt: "Yesterday",
                type: "JPG",
                extension: "jpg",
                mediaUrl: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80",
                status: "Indexed" as const,
                author: {
                  name: "Sarah Chen",
                  avatar: "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=100&auto=format&fit=crop&q=80",
                },
                summary: "Design tokens, color swatches, and visual components.",
                tags: ["design", "ui"],
              },
            ]
          : [];

  const filteredDocs = docsList
    .filter((d) => !localDeletedDocIds.includes(d.id))
    .filter((d) => d.name.toLowerCase().includes(searchDoc.toLowerCase()));

  // Reusable DataTable column definitions
  const docColumns: TableColumn<(typeof docsList)[0]>[] = [
    {
      id: "name",
      header: "Document Name",
      cell: (doc) => (
        <div className="flex items-center gap-2.5 font-medium">
          <FileCheck className="h-4 w-4 text-muted-foreground shrink-0" />
          <span className="truncate max-w-xs sm:max-w-md text-foreground font-semibold">
            {doc.name}
          </span>
        </div>
      ),
    },
    {
      id: "size",
      header: "Size",
      accessorKey: "size",
      className: "text-muted-foreground font-medium",
    },
    {
      id: "format",
      header: "Format",
      cell: (doc) => (
        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-muted text-muted-foreground uppercase border border-border/60">
          {doc.type}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: (doc) => (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="h-3 w-3" />
          {doc.status}
        </span>
      ),
    },
    {
      id: "author",
      header: "Uploaded By",
      cell: (doc) => (
        <div className="flex items-center gap-2">
          <ThemeAvatar src={doc.author.avatar} name={doc.author.name} size="xs" />
          <span className="text-muted-foreground text-[11px] truncate">{doc.author.name}</span>
        </div>
      ),
    },
    {
      id: "updatedAt",
      header: "Modified",
      accessorKey: "updatedAt",
      className: "text-muted-foreground",
    },
    {
      id: "actions",
      header: "Actions",
      align: "right",
      cell: (doc) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => alert(`Download ${doc.name}`)}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title="Download"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setDeleteDocTarget({ id: doc.id, name: doc.name })}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  if (!folder) {
    return (
      <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card animate-in fade-in-0">
        <Folder className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-40" />
        <h2 className="text-base font-bold text-foreground">
          No folder selected
        </h2>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          Select a folder from the workspace sidebar or go back to workspace
          overview.
        </p>
        <ThemeButton
          variant="outline"
          size="sm"
          leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
          onClick={() => navigate(`/workspaces/${workspace.id}`)}
        >
          Back to {workspace.name}
        </ThemeButton>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300">
      {/* Folder Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="flex items-start gap-3">
            {folder.avatar && !folder.avatar.includes('avatar') ? (
              <ThemeAvatar
                src={folder.avatar}
                name={folder.name}
                size="xl"
                className="shrink-0"
              />
            ) : (
              <div className="h-10 w-10 rounded-xl bg-muted/60 text-muted-foreground flex items-center justify-center shrink-0 border border-border/60">
                {folder.isPrivate ? (
                  <Lock className="h-5 w-5" />
                ) : (
                  <Folder className="h-5 w-5" />
                )}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
                  {folder.name}
                </h1>
                {folder.isPrivate && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground bg-muted border border-border/60 px-2 py-0.5 rounded-full">
                    <Lock className="h-3 w-3" />
                    Private (Only You)
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Workspace:{" "}
                <span className="text-foreground font-medium">
                  {workspace.name}
                </span>{" "}
                • {folder.filesCount} documents indexed
              </p>
              {folder.description && (
                <p className="text-xs text-muted-foreground mt-1 max-w-xl leading-relaxed">
                  {folder.description}
                </p>
              )}
              <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-1.5">
                <span>
                  Created by <strong className="text-foreground">{folder.creator.name}</strong>
                </span>
                <span>•</span>
                <span>
                  Updated {new Date(folder.updatedAt).toLocaleDateString()}
                </span>
              </div>
              {folder.members && folder.members.length > 0 && (
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[11px] font-semibold text-muted-foreground">
                    Collaborators:
                  </span>
                  <ThemeAvatarGroup
                    items={folder.members.map((m) => ({
                      id: m.userId,
                      src: m.avatar,
                      name: m.name,
                      role: m.role,
                    }))}
                    max={3}
                    size="sm"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeButton
            variant="outline"
            size="sm"
            leftIcon={<Share2 className="h-3.5 w-3.5" />}
            onClick={() => alert(`Share link for folder: ${folder.name}`)}
          >
            Share
          </ThemeButton>
          <ThemeButton
            variant="primary"
            size="sm"
            leftIcon={<UploadCloud className="h-4 w-4" />}
            onClick={() => alert(`Upload triggered for folder: ${folder.name}`)}
          >
            Upload File
          </ThemeButton>
        </div>
      </div>

      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search documents in folder..."
            value={searchDoc}
            onChange={(e) => setSearchDoc(e.target.value)}
            className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>
              Showing {filteredDocs.length} of {docsList.length} files
            </span>
          </div>
          <ViewToggle view={viewMode} onChange={setViewMode} />
        </div>
      </div>

      {/* Documents View: Grid View (ContentCard) or List View (DataTable) */}
      {filteredDocs.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-dashed border-border bg-card">
          <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-40" />
          <h3 className="text-sm font-semibold text-foreground">
            No documents in this folder yet
          </h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            Drag and drop PDF, DOCX, or Markdown files here to begin semantic
            indexing.
          </p>
          <div className="mt-4">
            <ThemeButton
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => alert("Add document modal")}
            >
              Add Document
            </ThemeButton>
          </div>
        </div>
      ) : viewMode === "list" ? (
        <DataTable
          columns={docColumns}
          data={filteredDocs}
          keyExtractor={(d) => d.id}
          hoverable
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredDocs.map((doc) => (
            <ContentCard
              key={doc.id}
              title={doc.name}
              description={doc.summary}
              size={doc.size}
              format={doc.type}
              extension={doc.extension}
              mediaUrl={doc.mediaUrl}
              status={doc.status}
              author={doc.author}
              updatedAt={doc.updatedAt}
              tags={doc.tags}
              onPreview={() => alert(`Previewing ${doc.name}`)}
              onDownload={() => alert(`Downloading ${doc.name}`)}
              onDelete={() => setDeleteDocTarget({ id: doc.id, name: doc.name })}
            />
          ))}
        </div>
      )}

      {/* Reusable Delete Document Confirmation Dialog */}
      <DeleteConfirmationDialog
        isOpen={Boolean(deleteDocTarget)}
        onClose={() => setDeleteDocTarget(null)}
        onConfirm={() => {
          if (deleteDocTarget) {
            setLocalDeletedDocIds((prev) => [...prev, deleteDocTarget.id]);
            setDeleteDocTarget(null);
          }
        }}
        itemName={deleteDocTarget?.name}
        itemType="document"
      />
    </div>
  );
};
