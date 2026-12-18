export const SYSTEM_ROLES = ['user', 'admin', 'superadmin'] as const
export type SystemRole = (typeof SYSTEM_ROLES)[number]

export const WORKSPACE_ROLES = ['creator', 'admin', 'member'] as const
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number]

export const FOLDER_ROLES = ['creator', 'contributor', 'editor', 'viewer'] as const
export type FolderMemberRole = (typeof FOLDER_ROLES)[number]

export interface FolderPermissionSet {
  canManageFolder: boolean
  canManageMembers: boolean
  canUploadFiles: boolean
  canEditFiles: boolean
  canDeleteFiles: boolean
  canViewFiles: boolean
}

export const FOLDER_ROLE_PERMISSIONS: Record<FolderMemberRole, FolderPermissionSet> = {
  creator: {
    canManageFolder: true,
    canManageMembers: true,
    canUploadFiles: true,
    canEditFiles: true,
    canDeleteFiles: true,
    canViewFiles: true,
  },
  contributor: {
    canManageFolder: false,
    canManageMembers: false,
    canUploadFiles: true,
    canEditFiles: true,
    canDeleteFiles: true,
    canViewFiles: true,
  },
  editor: {
    canManageFolder: false,
    canManageMembers: false,
    canUploadFiles: false,
    canEditFiles: true,
    canDeleteFiles: false,
    canViewFiles: true,
  },
  viewer: {
    canManageFolder: false,
    canManageMembers: false,
    canUploadFiles: false,
    canEditFiles: false,
    canDeleteFiles: false,
    canViewFiles: true,
  },
}

export const EMPTY_FOLDER_PERMISSIONS: FolderPermissionSet = {
  canManageFolder: false,
  canManageMembers: false,
  canUploadFiles: false,
  canEditFiles: false,
  canDeleteFiles: false,
  canViewFiles: false,
}

export function getFolderPermissions(
  role: FolderMemberRole | string | undefined | null
): FolderPermissionSet {
  if (!role || !(role in FOLDER_ROLE_PERMISSIONS)) {
    return { ...EMPTY_FOLDER_PERMISSIONS }
  }
  return { ...FOLDER_ROLE_PERMISSIONS[role as FolderMemberRole] }
}

export function hasFolderPermission(
  role: FolderMemberRole | string | undefined | null,
  permission: keyof FolderPermissionSet
): boolean {
  if (!role || !(role in FOLDER_ROLE_PERMISSIONS)) return false
  return FOLDER_ROLE_PERMISSIONS[role as FolderMemberRole][permission]
}
