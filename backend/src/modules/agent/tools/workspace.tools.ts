import { WorkspaceService } from '../../workspaces/workspace.service.js'
import type { WorkspaceRole } from '../../../shared/constants/roles.js'
import {
  asString,
  resolveUserTarget,
  resolveWorkspaceId,
  type AgentToolHandler,
} from './tool.types.js'

/**
 * Separate tool-calling handler service for all Workspace & Workspace Member operations.
 */
export const workspaceTools: AgentToolHandler[] = [
  {
    name: 'list_workspaces',
    domain: 'workspaces',
    description:
      'List all workspaces accessible to the current user. Optionally filter by search query.',
    parameters: {
      type: 'object',
      properties: {
        search: {
          type: 'string',
          description: 'Optional search filter on workspace name or description.',
        },
        limit: {
          type: 'number',
          description: 'Maximum workspaces to return (default 25, max 50).',
        },
      },
    },
    async execute(args, ctx) {
      const search = asString(args.search)
      const limit = Math.min(50, Math.max(1, Number(args.limit) || 25))
      const res = await WorkspaceService.listWorkspaces(ctx.userId, {
        page: 1,
        limit,
        offset: 0,
        search,
      })
      const workspaces = res.data.map((w) => ({
        id: w.id,
        name: w.name,
        description: w.description,
        foldersCount: w.foldersCount,
        membersCount: w.membersCount,
        filesCount: w.filesCount,
        currentUserRole: w.currentUserRole,
        defaultFolderId: w.defaultFolderId,
      }))
      return {
        success: true,
        summary: `Found ${workspaces.length} workspace${workspaces.length === 1 ? '' : 's'}.`,
        data: { total: res.pagination.total, workspaces },
      }
    },
  },

  {
    name: 'get_workspace_details',
    domain: 'workspaces',
    description: 'Get detailed information about a specific workspace by ID or name.',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Workspace ID (optional if workspaceName or current workspace is used).' },
        workspaceName: { type: 'string', description: 'Workspace name to resolve.' },
      },
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const ws = await WorkspaceService.getWorkspaceById(wsRef.id, ctx.userId)
      return {
        success: true,
        summary: `Loaded workspace "${ws.name}" (${ws.foldersCount} folders, ${ws.membersCount} members, ${ws.filesCount} files).`,
        data: {
          id: ws.id,
          name: ws.name,
          description: ws.description,
          plan: ws.plan,
          foldersCount: ws.foldersCount,
          membersCount: ws.membersCount,
          filesCount: ws.filesCount,
          currentUserRole: ws.currentUserRole,
          defaultFolderId: ws.defaultFolderId,
        },
      }
    },
  },

  {
    name: 'create_workspace',
    domain: 'workspaces',
    description: 'Create a new workspace owned by the current user.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Name of the new workspace (required).' },
        description: { type: 'string', description: 'Optional workspace description.' },
        iconName: { type: 'string', description: 'Optional Lucide icon name (default Layers).' },
      },
      required: ['name'],
    },
    async execute(args, ctx) {
      const name = asString(args.name)
      if (!name) throw new Error('Workspace name is required.')
      const created = await WorkspaceService.createWorkspace(
        {
          name,
          description: asString(args.description),
          iconName: asString(args.iconName),
        },
        ctx.userId
      )
      return {
        success: true,
        summary: `Created workspace "${created.name}" (${created.id}).`,
        data: {
          id: created.id,
          name: created.name,
          description: created.description,
          defaultFolderId: created.defaultFolderId,
        },
        affectedDomains: ['workspaces', 'folders'],
        navigationHint: {
          type: 'workspace',
          workspaceId: created.id,
          label: `Open "${created.name}"`,
        },
      }
    },
  },

  {
    name: 'update_workspace',
    domain: 'workspaces',
    description: 'Rename or update the description/icon of an existing workspace (workspace admin/owner only).',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Target workspace ID (defaults to current workspace).' },
        workspaceName: { type: 'string', description: 'Current workspace name to look up.' },
        name: { type: 'string', description: 'New workspace name.' },
        description: { type: 'string', description: 'New workspace description.' },
        plan: { type: 'string', description: 'New workspace plan label.' },
      },
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const updated = await WorkspaceService.updateWorkspace(
        wsRef.id,
        {
          name: asString(args.name),
          description: asString(args.description),
          plan: asString(args.plan),
        },
        ctx.userId
      )
      return {
        success: true,
        summary: `Updated workspace "${updated.name}".`,
        data: {
          id: updated.id,
          name: updated.name,
          description: updated.description,
        },
        affectedDomains: ['workspaces'],
      }
    },
  },

  {
    name: 'delete_workspace',
    domain: 'workspaces',
    description: 'Permanently delete a workspace (workspace creator only).',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Workspace ID to delete.' },
        workspaceName: { type: 'string', description: 'Workspace name to delete.' },
      },
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const result = await WorkspaceService.deleteWorkspace(wsRef.id, ctx.userId)
      return {
        success: true,
        summary: result.message,
        data: result,
        affectedDomains: ['workspaces', 'folders', 'storage'],
      }
    },
  },

  {
    name: 'list_workspace_members',
    domain: 'workspaces',
    description: 'List all members of a workspace and their roles.',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Workspace ID (defaults to current workspace).' },
        workspaceName: { type: 'string', description: 'Workspace name to look up.' },
        search: { type: 'string', description: 'Optional filter by member name or email.' },
      },
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const res = await WorkspaceService.listMembers(
        wsRef.id,
        { page: 1, limit: 50, offset: 0, search: asString(args.search) },
        ctx.userId
      )
      const members = res.data.map((m) => ({
        userId: m.userId,
        name: m.name,
        email: m.email,
        workspaceRole: m.workspaceRole,
      }))
      return {
        success: true,
        summary: `Found ${members.length} member${members.length === 1 ? '' : 's'} in workspace.`,
        data: { workspaceId: wsRef.id, total: res.pagination.total, members },
      }
    },
  },

  {
    name: 'add_workspace_member',
    domain: 'workspaces',
    description:
      'Add a user to a workspace by email, userId, or name with a workspace role (admin, member, or viewer).',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Workspace ID (defaults to current workspace).' },
        workspaceName: { type: 'string', description: 'Workspace name to look up.' },
        email: { type: 'string', description: 'Email of the user to add.' },
        userId: { type: 'string', description: 'User ID of the user to add.' },
        userName: { type: 'string', description: 'Name of the user to look up if email/userId is not provided.' },
        workspaceRole: {
          type: 'string',
          enum: ['admin', 'member'],
          description: 'Role to assign in the workspace (default: member).',
        },
      },
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const target = await resolveUserTarget(args)
      const rawRole = asString(args.workspaceRole)
      const role: WorkspaceRole = rawRole === 'admin' ? 'admin' : 'member'
      const members = await WorkspaceService.addMember(
        wsRef.id,
        {
          userId: target.userId,
          email: target.email,
          workspaceRole: role,
        },
        ctx.userId,
        ctx.userName
      )
      return {
        success: true,
        summary: `Added ${target.displayName || target.email || target.userId} to workspace as ${role}.`,
        data: {
          workspaceId: wsRef.id,
          role,
          totalMembers: members.pagination.total,
        },
        affectedDomains: ['workspaces'],
      }
    },
  },

  {
    name: 'update_workspace_member_role',
    domain: 'workspaces',
    description: 'Update an existing workspace member role (admin, member, or viewer).',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Workspace ID (defaults to current workspace).' },
        workspaceName: { type: 'string', description: 'Workspace name to look up.' },
        userId: { type: 'string', description: 'Target user ID.' },
        email: { type: 'string', description: 'Target user email.' },
        userName: { type: 'string', description: 'Target user name.' },
        workspaceRole: {
          type: 'string',
          enum: ['admin', 'member'],
          description: 'New workspace role.',
        },
      },
      required: ['workspaceRole'],
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const target = await resolveUserTarget(args)
      let targetUserId = target.userId
      if (!targetUserId && target.email) {
        const list = await WorkspaceService.listMembers(
          wsRef.id,
          { page: 1, limit: 50, offset: 0, search: target.email },
          ctx.userId
        )
        targetUserId = list.data.find(
          (m) => m.email.toLowerCase() === target.email!.toLowerCase()
        )?.userId
      }
      if (!targetUserId) {
        throw new Error('Could not find that member in the workspace.')
      }
      const role = asString(args.workspaceRole) || 'member'
      await WorkspaceService.updateMemberRole(
        wsRef.id,
        targetUserId,
        role,
        ctx.userId,
        ctx.userName
      )
      return {
        success: true,
        summary: `Updated member role to ${role}.`,
        data: { workspaceId: wsRef.id, userId: targetUserId, workspaceRole: role },
        affectedDomains: ['workspaces'],
      }
    },
  },

  {
    name: 'remove_workspace_member',
    domain: 'workspaces',
    description: 'Remove a member from a workspace.',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Workspace ID (defaults to current workspace).' },
        workspaceName: { type: 'string', description: 'Workspace name to look up.' },
        userId: { type: 'string', description: 'User ID to remove.' },
        email: { type: 'string', description: 'User email to remove.' },
        userName: { type: 'string', description: 'User name to remove.' },
      },
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const target = await resolveUserTarget(args)
      let targetUserId = target.userId
      if (!targetUserId && target.email) {
        const list = await WorkspaceService.listMembers(
          wsRef.id,
          { page: 1, limit: 50, offset: 0, search: target.email },
          ctx.userId
        )
        targetUserId = list.data.find(
          (m) => m.email.toLowerCase() === target.email!.toLowerCase()
        )?.userId
      }
      if (!targetUserId) {
        throw new Error('Could not find that member in the workspace.')
      }
      await WorkspaceService.removeMember(wsRef.id, targetUserId, ctx.userId, ctx.userName)
      return {
        success: true,
        summary: `Removed ${target.displayName || target.email || targetUserId} from workspace.`,
        data: { workspaceId: wsRef.id, userId: targetUserId, removed: true },
        affectedDomains: ['workspaces', 'folders'],
      }
    },
  },

  {
    name: 'leave_workspace',
    domain: 'workspaces',
    description: 'Leave a workspace that the current user is a member of (workspace creator cannot leave).',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Workspace ID to leave.' },
        workspaceName: { type: 'string', description: 'Workspace name to leave.' },
      },
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const result = await WorkspaceService.leaveWorkspace(wsRef.id, ctx.userId)
      return {
        success: true,
        summary: result.message,
        data: result,
        affectedDomains: ['workspaces'],
      }
    },
  },
]
