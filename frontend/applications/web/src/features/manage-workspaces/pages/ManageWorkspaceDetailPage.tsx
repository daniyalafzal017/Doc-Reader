import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FC } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  Image as ImageIcon,
  Folder,
  FolderInput,
  Lock,
  ArrowRight,
  LogOut,
  Trash2,
  Users,
  AlertTriangle,
  HardDrive,
  CheckCircle2,
  FileText,
} from "lucide-react";
import {
  ActionMenuPopover,
  Checkbox,
  ThemeButton,
  ThemeAvatar,
  RoleBadge,
  DeleteConfirmationDialog,
  LeaveConfirmationDialog,
  ImageCropperModal,
  SelectAllControl,
  SelectionActionBar,
  Spinner,
} from "@packages/library";
import { queryKeys } from "../../../config/queryKeys";
import { appRoutes } from "../../../utils/routes";
import { BulkMoveModal } from "../../../components/common/BulkMoveModal";
import { folderService } from "../../folders/services/folderService";
import { useManageWorkspaceDetail } from "../hooks/useManageWorkspaces";
import { WorkspaceEmblem } from "../../workspace/components/WorkspaceEmblem";
import {
  useWorkspaceFolders,
  useWorkspaceMembers,
} from "../../workspace/hooks/useWorkspace";
import { PaginationControls } from "../../../components/common/PaginationControls";
import { useAuthStore } from "../../../store/useAuthStore";
import { formatBytes } from "../../../types/models";
import type { FolderMemberRole } from "../types";

export const ManageWorkspaceDetailPage: FC = () => {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();

  const [foldersPage, setFoldersPage] = useState(1);
  const [membersPage, setMembersPage] = useState(1);
  const [selectedFolderIds, setSelectedFolderIds] = useState<Set<string>>(new Set());
  const [showBulkMoveModal, setShowBulkMoveModal] = useState(false);
  const [singleMoveFolderId, setSingleMoveFolderId] = useState<string | null>(null);
  const [showBulkDeleteDialog, setShowBulkDeleteDialog] = useState(false);
  const [isBulkMoving, setIsBulkMoving] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  useEffect(() => {
    setSelectedFolderIds(new Set());
  }, [workspaceId]);

  const {
    workspace,
    isLoading,
    isError,
    deleteWorkspace,
    isDeleting,
    leaveWorkspace,
    isLeaving,
    uploadAvatar,
    isUploadingAvatar,
    removeAvatar,
    isRemovingAvatar,
    uploadCover,
    isUploadingCover,
    removeCover,
    isRemovingCover,
  } = useManageWorkspaceDetail(workspaceId);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const [cropTarget, setCropTarget] = useState<{
    kind: "avatar" | "cover";
    file: File;
  } | null>(null);

  const {
    folders,
    pagination: foldersPagination,
    isLoading: isFoldersLoading,
    isFetching: isFoldersFetching,
  } = useWorkspaceFolders(workspaceId, { page: foldersPage, limit: 6 });

  const {
    members,
    pagination: membersPagination,
    isLoading: isMembersLoading,
    isFetching: isMembersFetching,
  } = useWorkspaceMembers(workspaceId, { page: membersPage, limit: 10 });

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const selectedFoldersArray = useMemo(
    () => Array.from(selectedFolderIds),
    [selectedFolderIds]
  );
  const allVisibleFoldersSelected =
    folders.length > 0 && folders.every((f) => selectedFolderIds.has(f.id));

  const toggleFolderSelect = (folderId: string, checked: boolean) => {
    setSelectedFolderIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(folderId);
      else next.delete(folderId);
      return next;
    });
  };

  const toggleAllFolders = (checked: boolean) => {
    setSelectedFolderIds((prev) => {
      const next = new Set(prev);
      if (checked) folders.forEach((f) => next.add(f.id));
      else folders.forEach((f) => next.delete(f.id));
      return next;
    });
  };

  const handleBulkMoveFolders = async (
    idsToMove: string[],
    targetWorkspaceId: string
  ) => {
    if (idsToMove.length === 0) return;
    setIsBulkMoving(true);
    try {
      const res = await folderService.bulkMoveFolders(idsToMove, targetWorkspaceId);
      await queryClient.invalidateQueries({ queryKey: queryKeys.folders.all() });
      await queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() });
      await queryClient.invalidateQueries({ queryKey: queryKeys.storage.all() });
      setSelectedFolderIds(new Set());
      setStatusMessage({
        type: res.movedCount > 0 ? "success" : "error",
        text:
          res.skippedCount > 0
            ? `Moved ${res.movedCount} folder${res.movedCount === 1 ? "" : "s"} (${res.skippedCount} skipped).`
            : `Moved ${res.movedCount} folder${res.movedCount === 1 ? "" : "s"} successfully.`,
      });
    } finally {
      setIsBulkMoving(false);
    }
  };

  const handleBulkDeleteFolders = async () => {
    if (selectedFoldersArray.length === 0) return;
    setIsBulkDeleting(true);
    try {
      const res = await folderService.bulkDeleteFolders(selectedFoldersArray);
      await queryClient.invalidateQueries({ queryKey: queryKeys.folders.all() });
      await queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() });
      await queryClient.invalidateQueries({ queryKey: queryKeys.storage.all() });
      setSelectedFolderIds(new Set());
      setShowBulkDeleteDialog(false);
      setStatusMessage({
        type: res.deletedCount > 0 ? "success" : "error",
        text:
          res.skippedCount > 0
            ? `Deleted ${res.deletedCount} folder${res.deletedCount === 1 ? "" : "s"} (${res.skippedCount} skipped).`
            : `Deleted ${res.deletedCount} folder${res.deletedCount === 1 ? "" : "s"}.`,
      });
    } catch (err: unknown) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to delete selected folders.",
      });
    } finally {
      setIsBulkDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-12 text-center space-y-3 animate-pulse">
        <div className="h-10 w-10 rounded-xl bg-muted mx-auto" />
        <div className="h-4 w-48 bg-muted rounded mx-auto" />
      </div>
    );
  }

  if (isError || !workspace) {
    return (
      <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card space-y-4">
        <AlertTriangle className="h-10 w-10 text-destructive mx-auto" />
        <h3 className="text-base font-bold text-foreground">
          Workspace not found
        </h3>
        <p className="text-xs text-muted-foreground">
          The requested workspace could not be located or you do not have
          permission to view it.
        </p>
        <ThemeButton
          variant="outline"
          size="sm"
          onClick={() => navigate("/manage-workspaces")}
        >
          Return to Workspace Directory
        </ThemeButton>
      </div>
    );
  }

  const isCreator = workspace.currentUserRole === "creator";
  const canEditImages =
    isCreator || workspace.currentUserRole === "admin" || workspace.ownerId === user?.id;

  const handleImagePicked = (kind: "avatar" | "cover") => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCropTarget({ kind, file });
  };

  const handleConfirmCroppedImage = async (croppedFile: File) => {
    if (!cropTarget) return;
    const currentKind = cropTarget.kind;
    try {
      if (currentKind === "avatar") {
        await uploadAvatar(croppedFile);
        setStatusMessage({
          type: "success",
          text: "Cropped workspace emblem saved to Neon Object Storage.",
        });
      } else {
        await uploadCover(croppedFile);
        setStatusMessage({
          type: "success",
          text: "Cropped workspace cover saved to Neon Object Storage.",
        });
      }
      setCropTarget(null);
    } catch (err: unknown) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : `Failed to upload workspace ${currentKind}.`,
      });
    }
  };

  const handleRemoveImage = async (kind: "avatar" | "cover") => {
    try {
      if (kind === "avatar") {
        await removeAvatar();
        setStatusMessage({ type: "success", text: "Workspace emblem removed." });
      } else {
        await removeCover();
        setStatusMessage({ type: "success", text: "Workspace cover removed." });
      }
    } catch (err: unknown) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : `Failed to remove workspace ${kind}.`,
      });
    }
  };

  const handleDelete = async () => {
    try {
      const res = await deleteWorkspace();
      if (res.success) {
        setShowDeleteDialog(false);
        navigate("/manage-workspaces");
      } else {
        setStatusMessage({ type: "error", text: res.message });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || "Failed to delete workspace.",
      });
    }
  };

  const handleLeave = async () => {
    try {
      const res = await leaveWorkspace();
      if (res.success) {
        setShowLeaveDialog(false);
        navigate("/manage-workspaces");
      } else {
        setStatusMessage({ type: "error", text: res.message });
      }
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err?.message || "Failed to leave workspace.",
      });
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300">
      {/* Status banner */}
      {statusMessage && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-xs font-medium animate-in fade-in-0 ${
            statusMessage.type === "success"
              ? "bg-primary/10 text-primary border-primary/30"
              : "bg-destructive/10 text-destructive border-destructive/30"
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

      {/* Main Workspace Banner Card */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImagePicked("avatar")}
        />
        <input
          ref={coverInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImagePicked("cover")}
        />

        {/* Workspace Cover Banner */}
        <div className="relative h-32 sm:h-40 w-full bg-muted overflow-hidden border-b border-border/60">
          {workspace.coverImage ? (
            <img
              src={workspace.coverImage}
              alt={`${workspace.name} cover`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full bg-primary/10 flex flex-col items-center justify-center text-muted-foreground gap-1">
              <ImageIcon className="h-6 w-6 opacity-40" />
              <span className="text-[11px] font-medium">No workspace cover banner set</span>
            </div>
          )}

          {canEditImages && (
            <div className="absolute top-3 right-3 flex items-center gap-2">
              <ThemeButton
                type="button"
                variant="outline"
                size="sm"
                className="bg-background/90 backdrop-blur-sm h-8 text-xs"
                isLoading={isUploadingCover}
                loadingText="Uploading..."
                leftIcon={<Camera className="h-3.5 w-3.5" />}
                onClick={() => coverInputRef.current?.click()}
              >
                {workspace.coverImage ? "Change Cover" : "Upload Cover"}
              </ThemeButton>
              {workspace.coverImage && (
                <ThemeButton
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="h-8 text-xs"
                  isLoading={isRemovingCover}
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => void handleRemoveImage("cover")}
                >
                  Remove
                </ThemeButton>
              )}
            </div>
          )}
        </div>

        <div className="p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="relative shrink-0">
              <WorkspaceEmblem
                name={workspace.name}
                avatar={workspace.avatar}
                iconName={workspace.iconName}
                size="lg"
              />
              {canEditImages && (
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                  title="Upload & crop workspace image"
                  aria-label="Upload & crop workspace image"
                  className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full bg-primary text-primary-foreground border-2 border-card flex items-center justify-center shadow-sm hover:opacity-90"
                >
                  <Camera className="h-3 w-3" />
                </button>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-extrabold text-foreground">
                  {workspace.name}
                </h1>
                <RoleBadge role={workspace.currentUserRole || 'member'} size="md" />
                {canEditImages && workspace.avatar && (
                  <ThemeButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    isLoading={isRemovingAvatar}
                    onClick={() => void handleRemoveImage("avatar")}
                    className="h-7 px-2 text-[11px] text-muted-foreground hover:text-destructive"
                  >
                    Remove emblem
                  </ThemeButton>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1 max-w-2xl leading-relaxed">
                {workspace.description}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-3">
                <span className="font-mono bg-primary/10 text-primary px-2 py-0.5 rounded font-semibold text-[11px]">
                  {workspace.slug}
                </span>
                <span>•</span>
                <span>
                  Plan:{" "}
                  <strong className="text-foreground">{workspace.plan}</strong>
                </span>
                <span>•</span>
                <span>
                  Created on{" "}
                  <strong className="text-foreground">
                    {new Date(workspace.createdAt).toLocaleDateString()}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
            <ActionMenuPopover
              ariaLabel="Workspace actions"
              items={[
                {
                  id: "open-overview",
                  label: "Open Workspace Overview",
                  icon: <Folder className="h-3.5 w-3.5" />,
                  onClick: () => navigate(appRoutes.workspaceOverview(workspace)),
                },
                {
                  id: "upload-avatar",
                  label: workspace.avatar ? "Change Workspace Image" : "Upload Workspace Image",
                  icon: <Camera className="h-3.5 w-3.5" />,
                  hidden: !canEditImages,
                  onClick: () => avatarInputRef.current?.click(),
                },
                {
                  id: "upload-cover",
                  label: workspace.coverImage ? "Change Cover Banner" : "Upload Cover Banner",
                  icon: <ImageIcon className="h-3.5 w-3.5" />,
                  hidden: !canEditImages,
                  onClick: () => coverInputRef.current?.click(),
                },
                {
                  id: "leave",
                  label: "Leave Workspace",
                  icon: <LogOut className="h-3.5 w-3.5" />,
                  separatorBefore: true,
                  onClick: () => setShowLeaveDialog(true),
                },
                {
                  id: "delete",
                  label: "Delete Workspace",
                  description: "Permanently remove all folders & files",
                  icon: <Trash2 className="h-3.5 w-3.5" />,
                  destructive: true,
                  hidden: !isCreator,
                  onClick: () => setShowDeleteDialog(true),
                },
              ]}
            />
          </div>
        </div>

        {/* Quick Workspace Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-border/50 text-xs">
          <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">
              Accessible Folders
            </span>
            <div className="text-lg font-black text-foreground mt-0.5 flex items-center gap-1.5">
              <Folder className="h-4 w-4 text-primary" />
              {workspace.foldersCount}
            </div>
            <span className="text-[10px] text-muted-foreground">
              Folders you have rights to
            </span>
          </div>

          <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">
              Total Members
            </span>
            <div className="text-lg font-black text-foreground mt-0.5 flex items-center gap-1.5">
              <Users className="h-4 w-4 text-primary" />
              {workspace.membersCount}
            </div>
            <span className="text-[10px] text-muted-foreground">
              Collaborators in space
            </span>
          </div>

          <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">
              Storage Allocation
            </span>
            <div className="text-lg font-black text-foreground mt-0.5 flex items-center gap-1.5">
              <HardDrive className="h-4 w-4 text-primary" />
              {formatBytes(workspace.storageUsedBytes)}
            </div>
            <span className="text-[10px] text-muted-foreground">
              Of {formatBytes(workspace.storageQuotaBytes)} Quota
            </span>
          </div>

          <div className="p-3 rounded-xl bg-muted/40 border border-border/60">
            <span className="text-[10px] uppercase font-bold text-muted-foreground">
              Your Privilege
            </span>
            <div className="text-lg font-black text-primary capitalize mt-0.5">
              {workspace.currentUserRole}
            </div>
            <span className="text-[10px] text-muted-foreground">
              {isCreator
                ? "Full creator ownership"
                : "Standard workspace rights"}
            </span>
          </div>
        </div>
        </div>
      </div>

      {/* SECTION 1: Accessible Folders (Paginated) */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Folder className="h-4 w-4 text-primary" />
              Folders You Have Access To ({foldersPagination?.total ?? workspace.foldersCount})
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Select folders to move them to another workspace or remove them in bulk.
            </p>
          </div>
          <SelectAllControl
            totalCount={folders.length}
            selectedCount={selectedFoldersArray.length}
            onToggleAll={toggleAllFolders}
          />
        </div>

        <SelectionActionBar
          selectedCount={selectedFoldersArray.length}
          totalCount={folders.length}
          itemLabel={selectedFoldersArray.length === 1 ? "folder" : "folders"}
          allSelected={allVisibleFoldersSelected}
          onSelectAll={() => toggleAllFolders(true)}
          onClear={() => setSelectedFolderIds(new Set())}
          onMove={() => setShowBulkMoveModal(true)}
          moveLabel="Move to Workspace"
          isMoving={isBulkMoving}
          onDelete={() => setShowBulkDeleteDialog(true)}
          deleteLabel="Delete Selected"
          isDeleting={isBulkDeleting}
        />

        {isFoldersLoading ? (
          <div className="flex items-center justify-center py-10">
            <Spinner size="md" />
          </div>
        ) : folders.length === 0 ? (
          <div className="p-8 text-center rounded-xl border border-dashed border-border bg-card">
            <Folder className="h-10 w-10 text-muted-foreground mx-auto mb-2 opacity-30" />
            <h4 className="text-sm font-semibold text-foreground">
              No folders accessible
            </h4>
            <p className="text-xs text-muted-foreground mt-1">
              You are not a member of any folder in this workspace yet. Ask a
              workspace administrator to grant you folder access.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {folders.map((folder) => {
                const myRoleInFolder: FolderMemberRole | undefined =
                  folder.creator?.id === user?.id
                    ? "creator"
                    : (folder.currentUserRole as FolderMemberRole | undefined);
                const isSelected = selectedFolderIds.has(folder.id);
                const isFolderCreator = myRoleInFolder === "creator";

                return (
                  <div
                    key={folder.id}
                    onClick={() =>
                      navigate(appRoutes.folder(workspace, folder))
                    }
                    className={`group rounded-2xl border bg-card p-5 transition-all cursor-pointer flex flex-col justify-between space-y-4 shadow-xs hover:shadow-md ${
                      isSelected
                        ? "border-primary ring-2 ring-primary/60"
                        : "border-border hover:border-primary/50 hover:bg-muted/30"
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center justify-center shrink-0"
                          >
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={(checked) =>
                                toggleFolderSelect(folder.id, checked === true)
                              }
                              aria-label={`Select ${folder.name}`}
                            />
                          </div>
                          <div className="h-10 w-10 rounded-xl bg-muted/80 border border-border/60 overflow-hidden text-muted-foreground flex items-center justify-center group-hover:scale-105 transition-transform group-hover:text-foreground shrink-0">
                            {folder.avatar ? (
                              <img
                                src={folder.avatar}
                                alt={folder.name}
                                className="h-full w-full object-cover"
                              />
                            ) : folder.isPrivate ? (
                              <Lock className="h-4 w-4" />
                            ) : (
                              <Folder className="h-4 w-4 text-primary" />
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <RoleBadge role={myRoleInFolder || "viewer"} size="xs" type="folder" />
                          {folder.isPrivate && (
                            <span className="text-[10px] text-muted-foreground bg-muted border border-border/80 px-1.5 py-0.5 rounded">
                              Private
                            </span>
                          )}
                          <ActionMenuPopover
                            size="sm"
                            ariaLabel={`Actions for ${folder.name}`}
                            items={[
                              {
                                id: "open",
                                label: "Open Folder",
                                icon: <Folder className="h-3.5 w-3.5" />,
                                onClick: () =>
                                  navigate(appRoutes.folder(workspace, folder)),
                              },
                              {
                                id: "move",
                                label: "Move to Workspace",
                                icon: <FolderInput className="h-3.5 w-3.5" />,
                                hidden: !isFolderCreator,
                                onClick: () => setSingleMoveFolderId(folder.id),
                              },
                              {
                                id: "delete",
                                label: "Delete Folder",
                                icon: <Trash2 className="h-3.5 w-3.5" />,
                                destructive: true,
                                separatorBefore: true,
                                hidden: !isFolderCreator,
                                onClick: () => {
                                  setSelectedFolderIds(new Set([folder.id]));
                                  setShowBulkDeleteDialog(true);
                                },
                              },
                            ]}
                          />
                        </div>
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                          {folder.name}
                        </h3>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-1 leading-relaxed">
                          {folder.description ||
                            "Knowledge repository documents, schemas, and semantic vectors."}
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border/50 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-muted-foreground text-[11px]">
                        <span className="flex items-center gap-1">
                          <Users className="h-3 w-3" /> {folder.membersCount} collaborator{folder.membersCount === 1 ? "" : "s"}
                        </span>
                        <span className="flex items-center gap-1">
                          <FileText className="h-3 w-3" /> {folder.filesCount}{" "}
                          document{folder.filesCount === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div className="flex items-center justify-end text-[11px]">
                        <span className="inline-flex items-center gap-1 font-semibold text-foreground group-hover:translate-x-0.5 transition-transform">
                          Open Folder <ArrowRight className="h-3 w-3" />
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <PaginationControls
              pagination={foldersPagination}
              onPageChange={setFoldersPage}
              itemLabel="folders"
              isFetching={isFoldersFetching}
            />
          </div>
        )}
      </div>

      {/* SECTION 2: Workspace Members Directory (Paginated) */}
      <div className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-foreground flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Workspace Members ({membersPagination?.total ?? workspace.membersCount})
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Full collaborator roster for this workspace with their designated
            system roles.
          </p>
        </div>

        {isMembersLoading ? (
          <div className="flex items-center justify-center py-8">
            <Spinner size="md" />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
              {members.map((member) => (
                <div
                  key={member.userId}
                  onClick={() => navigate(appRoutes.user(member.userRef || member.userId))}
                  className="p-4 flex items-center justify-between gap-3 hover:bg-muted/30 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ThemeAvatar src={member.avatar} name={member.name} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-foreground truncate">
                          {member.name}
                        </span>
                        {member.userId === user?.id && (
                          <span className="text-[10px] text-primary font-semibold bg-primary/10 px-1.5 py-0.2 rounded">
                            You
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {member.email}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[11px] text-muted-foreground hidden sm:inline-flex">
                      Joined {new Date(member.joinedAt).toLocaleDateString()}
                    </span>
                    <RoleBadge role={member.workspaceRole} size="sm" />
                  </div>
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

      {/* Bulk / Single Move Folders Modal */}
      <BulkMoveModal
        open={showBulkMoveModal || Boolean(singleMoveFolderId)}
        onClose={() => {
          setShowBulkMoveModal(false);
          setSingleMoveFolderId(null);
        }}
        mode="folders"
        itemCount={singleMoveFolderId ? 1 : selectedFoldersArray.length}
        currentWorkspaceId={workspace.id}
        isSubmitting={isBulkMoving}
        onConfirm={(target) =>
          handleBulkMoveFolders(
            singleMoveFolderId ? [singleMoveFolderId] : selectedFoldersArray,
            target.targetWorkspaceId
          )
        }
      />

      {/* Bulk Delete Folders Dialog */}
      <DeleteConfirmationDialog
        isOpen={showBulkDeleteDialog}
        onClose={() => setShowBulkDeleteDialog(false)}
        onConfirm={() => void handleBulkDeleteFolders()}
        isLoading={isBulkDeleting}
        itemName={`${selectedFoldersArray.length} selected folder${selectedFoldersArray.length === 1 ? "" : "s"}`}
        itemType="folder"
      />

      {/* Delete Workspace Confirmation Dialog (Creator only) */}
      <DeleteConfirmationDialog
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        onConfirm={handleDelete}
        itemName={workspace.name}
        itemType="workspace"
        isLoading={isDeleting}
        description={
          <>
            Are you sure you want to permanently delete{" "}
            <strong className="text-foreground font-semibold">
              "{workspace.name}"
            </strong>
            ? This will remove all folders, indexed documents, embeddings, and
            member associations. This action cannot be undone.
          </>
        }
      />

      {/* Leave Workspace Confirmation Dialog */}
      <LeaveConfirmationDialog
        isOpen={showLeaveDialog}
        onClose={() => setShowLeaveDialog(false)}
        onConfirm={handleLeave}
        itemName={workspace.name}
        itemType="workspace"
        isLoading={isLeaving}
      />

      {/* Reusable Image Cropper Modal (stores ONLY cropped dimensions) */}
      <ImageCropperModal
        open={Boolean(cropTarget)}
        imageFile={cropTarget?.file || null}
        title={
          cropTarget?.kind === "avatar"
            ? "Crop Workspace Emblem"
            : "Crop Workspace Cover"
        }
        description={
          cropTarget?.kind === "avatar"
            ? "Frame your 512×512 workspace emblem. Only the cropped dimensions will be stored."
            : "Frame your 1200×400 workspace cover banner. Only the cropped dimensions will be stored."
        }
        aspect={cropTarget?.kind === "cover" ? 3 : 1}
        cropShape="rect"
        outputWidth={cropTarget?.kind === "cover" ? 1200 : 512}
        outputHeight={cropTarget?.kind === "cover" ? 400 : 512}
        isSubmitting={isUploadingAvatar || isUploadingCover}
        onCancel={() => setCropTarget(null)}
        onCropComplete={handleConfirmCroppedImage}
      />
    </div>
  );
};
