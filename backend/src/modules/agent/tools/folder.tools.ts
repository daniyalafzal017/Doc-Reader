import { FolderService } from '../../folders/folder.service.js'

type FolderRole = 'creator' | 'contributor' | 'editor' | 'viewer'
import {
  asBoolean,
  asString,
  asStringArray,
  normalizeResourceId,
  resolveFolderId,
  resolveUserTarget,
  resolveWorkspaceId,
  type AgentToolHandler,
} from './tool.types.js'

/**
 * Separate tool-calling handler service for all Folder, Folder Move & Folder Member operations.
 */
export const folderTools: AgentToolHandler[] = [
  {
    name: 'list_folders',
    domain: 'folders',
    description:
      'List all accessible folders in a workspace. Defaults to the user\'s currently open workspace if not specified.',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Workspace ID (optional, defaults to current workspace).' },
        workspaceName: { type: 'string', description: 'Workspace name to look up.' },
        search: { type: 'string', description: 'Optional search filter by folder name.' },
        limit: { type: 'number', description: 'Max folders to return (default 30, max 50).' },
      },
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const limit = Math.min(50, Math.max(1, Number(args.limit) || 30))
      const res = await FolderService.listByWorkspace(wsRef.id, ctx.userId, {
        page: 1,
        limit,
        offset: 0,
        search: asString(args.search),
      })
      const folders = res.data.map((f) => ({
        id: f.id,
        workspaceId: f.workspaceId,
        name: f.name,
        description: f.description,
        isPrivate: f.isPrivate,
        filesCount: f.filesCount,
        membersCount: f.membersCount,
        currentUserRole: f.currentUserRole,
      }))
      return {
        success: true,
        summary: `Found ${folders.length} folder${folders.length === 1 ? '' : 's'} in workspace.`,
        data: { workspaceId: wsRef.id, total: res.pagination.total, folders },
      }
    },
  },

  {
    name: 'get_folder_details',
    domain: 'folders',
    description: 'Get details of a specific folder by ID or name.',
    parameters: {
      type: 'object',
      properties: {
        folderId: { type: 'string', description: 'Folder ID (optional if folderName or current folder is used).' },
        folderName: { type: 'string', description: 'Folder name to resolve.' },
        workspaceId: { type: 'string', description: 'Workspace ID if resolving by folderName.' },
        workspaceName: { type: 'string', description: 'Workspace name if resolving by folderName.' },
      },
    },
    async execute(args, ctx) {
      const fldRef = await resolveFolderId(args, ctx)
      const folder = await FolderService.getById(fldRef.id, ctx.userId)
      return {
        success: true,
        summary: `Loaded folder "${folder.name}" (${folder.filesCount} files, ${folder.membersCount} members).`,
        data: {
          id: folder.id,
          workspaceId: folder.workspaceId,
          name: folder.name,
          description: folder.description,
          isPrivate: folder.isPrivate,
          filesCount: folder.filesCount,
          membersCount: folder.membersCount,
          currentUserRole: folder.currentUserRole,
        },
      }
    },
  },

  {
    name: 'create_folder',
    domain: 'folders',
    description:
      'Create a new folder inside a workspace, optionally setting description, privacy, and initial members with roles.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Name of the new folder (required).' },
        description: { type: 'string', description: 'Optional description of the folder.' },
        isPrivate: {
          type: 'boolean',
          description: 'Whether the folder is private (only invited members can see it). Default false.',
        },
        workspaceId: { type: 'string', description: 'Target workspace ID (defaults to current workspace).' },
        workspaceName: { type: 'string', description: 'Target workspace name.' },
        members: {
          type: 'array',
          description: 'Optional list of initial members to add to the folder.',
          items: {
            type: 'object',
            properties: {
              email: { type: 'string', description: 'Member email address.' },
              userId: { type: 'string', description: 'Member user ID.' },
              userName: { type: 'string', description: 'Member name to look up if email is not given.' },
              role: {
                type: 'string',
                enum: ['editor', 'contributor', 'viewer'],
                description: 'Folder role (default viewer).',
              },
            },
          },
        },
      },
      required: ['name'],
    },
    async execute(args, ctx) {
      const name = asString(args.name)
      if (!name) throw new Error('Folder name is required.')
      const wsRef = await resolveWorkspaceId(args, ctx)

      const resolvedMembers: Array<{ userId?: string; email?: string; role?: FolderRole }> = []
      if (Array.isArray(args.members)) {
        for (const raw of args.members) {
          if (!raw || typeof raw !== 'object') continue
          const m = raw as Record<string, unknown>
          const target = await resolveUserTarget({
            userId: m.userId,
            email: m.email,
            userName: m.userName,
          })
          const rawRole = asString(m.role)
          const role: FolderRole =
            rawRole === 'editor' || rawRole === 'contributor' || rawRole === 'viewer'
              ? rawRole
              : 'viewer'
          resolvedMembers.push({
            userId: target.userId,
            email: target.email,
            role,
          })
        }
      }

      const created = await FolderService.create(
        wsRef.id,
        {
          name,
          description: asString(args.description) || '',
          isPrivate: asBoolean(args.isPrivate) ?? false,
          members: resolvedMembers.length > 0 ? resolvedMembers : undefined,
        },
        ctx.userId,
        ctx.userName
      )

      return {
        success: true,
        summary: `Created folder "${created.name}"${resolvedMembers.length > 0 ? ` with ${resolvedMembers.length} member(s)` : ''}.`,
        data: {
          id: created.id,
          workspaceId: created.workspaceId,
          name: created.name,
          description: created.description,
          isPrivate: created.isPrivate,
          membersCount: created.membersCount,
        },
        affectedDomains: ['folders', 'workspaces'],
        navigationHint: {
          type: 'folder',
          workspaceId: created.workspaceId,
          folderId: created.id,
          label: `Open folder "${created.name}"`,
        },
      }
    },
  },

  {
    name: 'update_folder',
    domain: 'folders',
    description: 'Rename a folder, update its description, or change its privacy setting (folder creator only).',
    parameters: {
      type: 'object',
      properties: {
        folderId: { type: 'string', description: 'Folder ID to update (defaults to current folder).' },
        folderName: { type: 'string', description: 'Current folder name to look up.' },
        workspaceId: { type: 'string', description: 'Workspace ID if resolving by folderName.' },
        workspaceName: { type: 'string', description: 'Workspace name if resolving by folderName.' },
        name: { type: 'string', description: 'New folder name.' },
        description: { type: 'string', description: 'New folder description.' },
        isPrivate: { type: 'boolean', description: 'Set folder private (true) or public (false).' },
      },
    },
    async execute(args, ctx) {
      const fldRef = await resolveFolderId(args, ctx)
      const updated = await FolderService.update(
        fldRef.id,
        {
          name: asString(args.name),
          description: args.description !== undefined ? String(args.description) : undefined,
          isPrivate: asBoolean(args.isPrivate),
        },
        ctx.userId,
        ctx.userName
      )
      return {
        success: true,
        summary: `Updated folder "${updated.name}".`,
        data: {
          id: updated.id,
          workspaceId: updated.workspaceId,
          name: updated.name,
          description: updated.description,
          isPrivate: updated.isPrivate,
        },
        affectedDomains: ['folders', 'workspaces'],
      }
    },
  },

  {
    name: 'delete_folder',
    domain: 'folders',
    description: 'Delete a folder and its contents (folder creator only).',
    parameters: {
      type: 'object',
      properties: {
        folderId: { type: 'string', description: 'Folder ID to delete.' },
        folderName: { type: 'string', description: 'Folder name to delete.' },
        workspaceId: { type: 'string', description: 'Workspace ID if resolving by folderName.' },
        workspaceName: { type: 'string', description: 'Workspace name if resolving by folderName.' },
      },
    },
    async execute(args, ctx) {
      const fldRef = await resolveFolderId(args, ctx)
      const result = await FolderService.delete(fldRef.id, ctx.userId, ctx.userName)
      return {
        success: true,
        summary: `Deleted folder ${fldRef.name ? `"${fldRef.name}"` : fldRef.id}.`,
        data: result,
        affectedDomains: ['folders', 'workspaces', 'storage'],
      }
    },
  },

  {
    name: 'move_folders',
    domain: 'folders',
    description:
      'Move one or more folders into a different destination workspace (folder creator only).',
    parameters: {
      type: 'object',
      properties: {
        folderIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of folder IDs to move.',
        },
        folderName: {
          type: 'string',
          description: 'Single folder name to move (resolved from source workspace or current workspace).',
        },
        sourceWorkspaceId: { type: 'string', description: 'Optional source workspace ID when resolving folderName.' },
        sourceWorkspaceName: { type: 'string', description: 'Optional source workspace name when resolving folderName.' },
        targetWorkspaceId: { type: 'string', description: 'Destination workspace ID.' },
        targetWorkspaceName: { type: 'string', description: 'Destination workspace name.' },
      },
    },
    async execute(args, ctx) {
      const targetWs = await resolveWorkspaceId(
        { workspaceId: args.targetWorkspaceId, workspaceName: args.targetWorkspaceName },
        ctx
      )

      const ids = asStringArray(args.folderIds)
        .map((id) => normalizeResourceId(id))
        .filter((id): id is string => Boolean(id))

      if (ids.length === 0) {
        const fldRef = await resolveFolderId(
          {
            folderName: args.folderName,
            workspaceId: args.sourceWorkspaceId,
            workspaceName: args.sourceWorkspaceName,
          },
          ctx
        )
        ids.push(fldRef.id)
      }

      const result = await FolderService.bulkMove(ids, targetWs.id, ctx.userId)
      if (result.movedCount === 0) {
        throw new Error(
          'No folders were moved. Either the folder is already in the target workspace or you do not have creator permission to move it.'
        )
      }
      return {
        success: true,
        summary: `Moved ${result.movedCount} folder${result.movedCount === 1 ? '' : 's'} to ${targetWs.name ? `"${targetWs.name}"` : targetWs.id}.`,
        data: result,
        affectedDomains: ['folders', 'workspaces', 'storage'],
        navigationHint: {
          type: 'folder',
          workspaceId: targetWs.id,
          folderId: result.movedIds[0],
          label: `Open moved folder in ${targetWs.name || 'target workspace'}`,
        },
      }
    },
  },

  {
    name: 'list_folder_members',
    domain: 'folders',
    description: 'List all members and roles in a folder.',
    parameters: {
      type: 'object',
      properties: {
        folderId: { type: 'string', description: 'Folder ID (defaults to current folder).' },
        folderName: { type: 'string', description: 'Folder name to look up.' },
        workspaceId: { type: 'string', description: 'Workspace ID if resolving by folderName.' },
        workspaceName: { type: 'string', description: 'Workspace name if resolving by folderName.' },
      },
    },
    async execute(args, ctx) {
      const fldRef = await resolveFolderId(args, ctx)
      const res = await FolderService.listMembers(
        fldRef.id,
        { page: 1, limit: 50, offset: 0 },
        ctx.userId
      )
      const members = res.data.map((m) => ({
        userId: m.userId,
        name: m.name,
        email: m.email,
        role: m.role,
      }))
      return {
        success: true,
        summary: `Found ${members.length} member${members.length === 1 ? '' : 's'} in folder.`,
        data: { folderId: fldRef.id, total: res.pagination.total, members },
      }
    },
  },

  {
    name: 'add_folder_member',
    domain: 'folders',
    description:
      'Add a member to a folder by email, userId, or name with a role (editor, viewer, or admin). Also ensures workspace membership.',
    parameters: {
      type: 'object',
      properties: {
        folderId: { type: 'string', description: 'Folder ID (defaults to current folder).' },
        folderName: { type: 'string', description: 'Folder name to look up.' },
        workspaceId: { type: 'string', description: 'Workspace ID if resolving by folderName.' },
        workspaceName: { type: 'string', description: 'Workspace name if resolving by folderName.' },
        email: { type: 'string', description: 'Email of the user to add.' },
        userId: { type: 'string', description: 'User ID of the user to add.' },
        userName: { type: 'string', description: 'Name of the user to look up.' },
        role: {
          type: 'string',
          enum: ['editor', 'contributor', 'viewer'],
          description: 'Folder access role (default: viewer).',
        },
      },
    },
    async execute(args, ctx) {
      const fldRef = await resolveFolderId(args, ctx)
      const target = await resolveUserTarget(args)
      const rawRole = asString(args.role)
      const role: FolderRole =
        rawRole === 'editor' || rawRole === 'contributor' || rawRole === 'viewer'
          ? rawRole
          : 'viewer'
      const member = await FolderService.addMember(
        fldRef.id,
        {
          userId: target.userId,
          email: target.email,
          role,
        },
        ctx.userId,
        ctx.userName
      )
      return {
        success: true,
        summary: `Added ${member.name} (${member.email}) to folder as ${member.role}.`,
        data: {
          folderId: fldRef.id,
          userId: member.userId,
          name: member.name,
          email: member.email,
          role: member.role,
        },
        affectedDomains: ['folders', 'workspaces'],
      }
    },
  },

  {
    name: 'update_folder_member_role',
    domain: 'folders',
    description: 'Update an existing folder member role (editor, viewer, or admin).',
    parameters: {
      type: 'object',
      properties: {
        folderId: { type: 'string', description: 'Folder ID (defaults to current folder).' },
        folderName: { type: 'string', description: 'Folder name to look up.' },
        workspaceId: { type: 'string', description: 'Workspace ID if resolving by folderName.' },
        workspaceName: { type: 'string', description: 'Workspace name if resolving by folderName.' },
        userId: { type: 'string', description: 'Target user ID.' },
        email: { type: 'string', description: 'Target user email.' },
        userName: { type: 'string', description: 'Target user name.' },
        role: {
          type: 'string',
          enum: ['editor', 'contributor', 'viewer'],
          description: 'New folder role.',
        },
      },
      required: ['role'],
    },
    async execute(args, ctx) {
      const fldRef = await resolveFolderId(args, ctx)
      const target = await resolveUserTarget(args)
      let targetUserId = target.userId
      if (!targetUserId && target.email) {
        const list = await FolderService.listMembers(
          fldRef.id,
          { page: 1, limit: 50, offset: 0, search: target.email },
          ctx.userId
        )
        targetUserId = list.data.find(
          (m) => m.email.toLowerCase() === target.email!.toLowerCase()
        )?.userId
      }
      if (!targetUserId) {
        throw new Error('Could not find that member in the folder.')
      }
      const role = asString(args.role) || 'viewer'
      const updated = await FolderService.updateMemberRole(
        fldRef.id,
        targetUserId,
        role,
        ctx.userId,
        ctx.userName
      )
      return {
        success: true,
        summary: `Updated ${updated.name}'s folder role to ${updated.role}.`,
        data: { folderId: fldRef.id, userId: updated.userId, role: updated.role },
        affectedDomains: ['folders'],
      }
    },
  },

  {
    name: 'remove_folder_member',
    domain: 'folders',
    description: 'Remove a member from a folder (folder creator only).',
    parameters: {
      type: 'object',
      properties: {
        folderId: { type: 'string', description: 'Folder ID (defaults to current folder).' },
        folderName: { type: 'string', description: 'Folder name to look up.' },
        workspaceId: { type: 'string', description: 'Workspace ID if resolving by folderName.' },
        workspaceName: { type: 'string', description: 'Workspace name if resolving by folderName.' },
        userId: { type: 'string', description: 'User ID to remove.' },
        email: { type: 'string', description: 'User email to remove.' },
        userName: { type: 'string', description: 'User name to remove.' },
      },
    },
    async execute(args, ctx) {
      const fldRef = await resolveFolderId(args, ctx)
      const target = await resolveUserTarget(args)
      let targetUserId = target.userId
      if (!targetUserId && target.email) {
        const list = await FolderService.listMembers(
          fldRef.id,
          { page: 1, limit: 50, offset: 0, search: target.email },
          ctx.userId
        )
        targetUserId = list.data.find(
          (m) => m.email.toLowerCase() === target.email!.toLowerCase()
        )?.userId
      }
      if (!targetUserId) {
        throw new Error('Could not find that member in the folder.')
      }
      await FolderService.removeMember(fldRef.id, targetUserId, ctx.userId, ctx.userName)
      return {
        success: true,
        summary: `Removed ${target.displayName || target.email || targetUserId} from folder.`,
        data: { folderId: fldRef.id, userId: targetUserId, removed: true },
        affectedDomains: ['folders'],
      }
    },
  },
]
