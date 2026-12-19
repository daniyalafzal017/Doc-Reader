import { query } from '../../config/database.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import {
  hasFolderPermission,
  type FolderMemberRole,
  type FolderPermissionSet,
} from '../constants/roles.js'

export function requireUserId(userId?: string | null): string {
  if (!userId || !userId.trim()) {
    throw new HttpError(401, 'Authentication required')
  }
  return userId
}

export async function getWorkspaceAccess(
  workspaceId: string,
  userId: string
): Promise<{ exists: boolean; isOwner: boolean; role: string | null }> {
  const res = await query<{
    owner_id: string | null
    workspace_role: string | null
  }>(
    `SELECT w.owner_id, wm.workspace_role
     FROM workspaces w
     LEFT JOIN workspace_members wm
       ON wm.workspace_id = w.id AND wm.user_id = $2
     WHERE w.id = $1
     LIMIT 1`,
    [workspaceId, userId]
  )
  const row = res.rows[0]
  if (!row) {
    return { exists: false, isOwner: false, role: null }
  }
  const isOwner = row.owner_id === userId
  return {
    exists: true,
    isOwner,
    role: row.workspace_role || (isOwner ? 'creator' : null),
  }
}

export async function assertWorkspaceMember(
  workspaceId: string,
  userId?: string | null
): Promise<{ role: string; isOwner: boolean }> {
  const uid = requireUserId(userId)
  const access = await getWorkspaceAccess(workspaceId, uid)
  if (!access.exists) {
    throw new HttpError(404, 'Workspace not found')
  }
  if (!access.isOwner && !access.role) {
    throw new HttpError(403, 'You do not have access to this workspace')
  }
  return { role: access.role || 'member', isOwner: access.isOwner }
}

export async function assertWorkspaceAdmin(
  workspaceId: string,
  userId?: string | null
): Promise<{ role: string; isOwner: boolean }> {
  const uid = requireUserId(userId)
  const access = await getWorkspaceAccess(workspaceId, uid)
  if (!access.exists) {
    throw new HttpError(404, 'Workspace not found')
  }
  if (access.isOwner || access.role === 'creator' || access.role === 'admin') {
    return { role: access.role || 'creator', isOwner: access.isOwner }
  }
  throw new HttpError(403, 'Workspace creator or admin privileges required')
}

export async function assertWorkspaceCreator(
  workspaceId: string,
  userId?: string | null
): Promise<{ role: string; isOwner: boolean }> {
  const uid = requireUserId(userId)
  const access = await getWorkspaceAccess(workspaceId, uid)
  if (!access.exists) {
    throw new HttpError(404, 'Workspace not found')
  }
  if (access.isOwner || access.role === 'creator') {
    return { role: 'creator', isOwner: access.isOwner }
  }
  throw new HttpError(403, 'Only the workspace creator can perform this action')
}

export async function assertFolderAccess(
  folderId: string,
  userId: string | undefined | null,
  permission: keyof FolderPermissionSet
): Promise<{ role: FolderMemberRole; workspaceId: string }> {
  const uid = requireUserId(userId)
  const res = await query<{
    workspace_id: string
    creator_id: string | null
    member_role: string | null
  }>(
    `SELECT f.workspace_id, f.creator_id, fm.role AS member_role
     FROM folders f
     LEFT JOIN folder_members fm
       ON fm.folder_id = f.id AND fm.user_id = $2
     WHERE f.id = $1
     LIMIT 1`,
    [folderId, uid]
  )
  const row = res.rows[0]
  if (!row) {
    throw new HttpError(404, 'Folder not found')
  }

  const effectiveRole: FolderMemberRole | null =
    row.creator_id === uid
      ? 'creator'
      : (row.member_role as FolderMemberRole | null)

  if (!effectiveRole || !hasFolderPermission(effectiveRole, permission)) {
    throw new HttpError(403, 'You do not have permission to access this folder')
  }

  return { role: effectiveRole, workspaceId: row.workspace_id }
}
