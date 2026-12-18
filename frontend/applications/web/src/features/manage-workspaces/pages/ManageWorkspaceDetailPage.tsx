import { useRef, useState, type ChangeEvent, type FC } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Camera,
  Image as ImageIcon,
  Folder,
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
  ThemeButton,
  ThemeAvatar,
  RoleBadge,
  DeleteConfirmationDialog,
  LeaveConfirmationDialog,
  ImageCropperModal,
  Spinner,
} from "@packages/library";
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
  const { user } = useAuthStore();

  const [foldersPage, setFoldersPage] = useState(1);
  const [membersPage, setMembersPage] = useState(1);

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
            <ThemeButton
              variant="outline"
              size="sm"
              leftIcon={<LogOut className="h-3.5 w-3.5" />}
              onClick={() => setShowLeaveDialog(true)}
            >
              Leave Workspace
            </ThemeButton>

            {isCreator && (
              <ThemeButton
                variant="destructive"
                size="sm"
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={() => setShowDeleteDialog(true)}
              >
                Delete Workspace
              </ThemeButton>
            )}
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
              Displaying folders loaded incrementally via dedicated paginated API calls.
            </p>
          </div>
        </div>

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

                return (
                  <div
                    key={folder.id}
                    onClick={() =>
                      navigate(`/workspaces/${workspace.id}/folders/${folder.id}`)
                    }
                    className="group rounded-xl border border-border bg-card p-5 hover:border-primary/50 hover:bg-muted/40 transition-all cursor-pointer flex flex-col justify-between space-y-4 shadow-xs"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="h-10 w-10 rounded-xl bg-muted/80 border border-border/60 overflow-hidden text-muted-foreground flex items-center justify-center group-hover:scale-105 transition-transform group-hover:text-foreground">
                          {folder.avatar ? (
                            <img
                              src={folder.avatar}
                              alt={folder.name}
                              className="h-full w-full object-cover"
                            />
                          ) : folder.isPrivate ? (
                            <Lock className="h-4 w-4" />
                          ) : (
                            <Folder className="h-4 w-4" />
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <RoleBadge role={myRoleInFolder || "viewer"} size="xs" type="folder" />
                          {folder.isPrivate && (
                            <span className="text-[10px] text-muted-foreground bg-muted border border-border/80 px-1.5 py-0.5 rounded">
                              Private
                            </span>
                          )}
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
                  onClick={() => navigate(`/users/${member.userId}`)}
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
