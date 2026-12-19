import { unsealResourceId } from '../../../utils/opaqueId.js'
import { WorkspaceService } from '../../workspaces/workspace.service.js'
import { FolderService } from '../../folders/folder.service.js'
import { UserService } from '../../users/user.service.js'
import type {
  AgentContextInput,
  AgentDomain,
  AgentNavigationHint,
} from '../agent.types.js'
import type { LlmToolSchema } from '../agent.llm.js'

export interface AgentToolExecutionContext {
  userId: string
  userName: string
  userRole: string
  currentContext?: AgentContextInput
}

export interface AgentToolExecutionResult {
  success: boolean
  summary: string
  data?: unknown
  error?: string
  affectedDomains?: AgentDomain[]
  navigationHint?: AgentNavigationHint
}

export interface AgentToolHandler {
  name: string
  domain: AgentDomain
  description: string
  parameters: Record<string, unknown>
  execute: (
    args: Record<string, unknown>,
    ctx: AgentToolExecutionContext
  ) => Promise<AgentToolExecutionResult>
}

export function toLlmToolSchema(tool: AgentToolHandler): LlmToolSchema {
  return {
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  }
}

/** Unseals an opaque `v1.*` token if provided, otherwise returns the raw trimmed string. */
export function normalizeResourceId(raw?: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  if (trimmed.startsWith('v1.')) {
    const unsealed = unsealResourceId(trimmed)
    return unsealed?.id || trimmed
  }
  return trimmed
}

export function asString(val: unknown): string | undefined {
  return typeof val === 'string' && val.trim() ? val.trim() : undefined
}

export function asBoolean(val: unknown): boolean | undefined {
  if (typeof val === 'boolean') return val
  if (val === 'true') return true
  if (val === 'false') return false
  return undefined
}

export function asStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean)
  }
  if (typeof val === 'string' && val.trim()) {
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }
  return []
}

/**
 * Resolves a workspace ID from explicit workspaceId, workspaceName, or the user's current active workspace context.
 */
export async function resolveWorkspaceId(
  args: { workspaceId?: unknown; workspaceName?: unknown },
  ctx: AgentToolExecutionContext
): Promise<{ id: string; name?: string }> {
  const directId = normalizeResourceId(args.workspaceId)
  if (directId) {
    return { id: directId }
  }

  const nameQuery = asString(args.workspaceName)
  if (nameQuery) {
    const listed = await WorkspaceService.listWorkspaces(ctx.userId, {
      page: 1,
      limit: 50,
      offset: 0,
      search: nameQuery,
    })
    const exact = listed.data.find(
      (ws) => ws.name.toLowerCase() === nameQuery.toLowerCase()
    )
    if (exact) return { id: exact.id, name: exact.name }
    if (listed.data.length === 1) {
      return { id: listed.data[0].id, name: listed.data[0].name }
    }
    if (listed.data.length > 1) {
      const names = listed.data.map((w) => `"${w.name}" (${w.id})`).join(', ')
      throw new Error(
        `Multiple workspaces matched "${nameQuery}": ${names}. Please specify the exact workspace name or ID.`
      )
    }
    throw new Error(`No accessible workspace found matching "${nameQuery}".`)
  }

  const contextId = normalizeResourceId(ctx.currentContext?.workspaceId)
  if (contextId) {
    return { id: contextId, name: ctx.currentContext?.workspaceName || undefined }
  }

  throw new Error(
    'Workspace is required. Please specify workspaceId or workspaceName (or open a workspace first).'
  )
}

/**
 * Resolves a folder ID from explicit folderId, folderName (+ optional workspace), or current active folder context.
 */
export async function resolveFolderId(
  args: {
    folderId?: unknown
    folderName?: unknown
    workspaceId?: unknown
    workspaceName?: unknown
  },
  ctx: AgentToolExecutionContext
): Promise<{ id: string; workspaceId?: string; name?: string }> {
  const directId = normalizeResourceId(args.folderId)
  if (directId) {
    return { id: directId }
  }

  const nameQuery = asString(args.folderName)
  if (nameQuery) {
    const ws = await resolveWorkspaceId(
      { workspaceId: args.workspaceId, workspaceName: args.workspaceName },
      ctx
    )
    const listed = await FolderService.listByWorkspace(ws.id, ctx.userId, {
      page: 1,
      limit: 50,
      offset: 0,
      search: nameQuery,
    })
    const exact = listed.data.find(
      (f) => f.name.toLowerCase() === nameQuery.toLowerCase()
    )
    if (exact) return { id: exact.id, workspaceId: exact.workspaceId, name: exact.name }
    if (listed.data.length === 1) {
      return {
        id: listed.data[0].id,
        workspaceId: listed.data[0].workspaceId,
        name: listed.data[0].name,
      }
    }
    if (listed.data.length > 1) {
      const names = listed.data.map((f) => `"${f.name}" (${f.id})`).join(', ')
      throw new Error(
        `Multiple folders matched "${nameQuery}": ${names}. Please specify the exact folder name or ID.`
      )
    }
    throw new Error(`No accessible folder found matching "${nameQuery}" in workspace.`)
  }

  const contextFolderId = normalizeResourceId(ctx.currentContext?.folderId)
  if (contextFolderId) {
    return {
      id: contextFolderId,
      workspaceId: normalizeResourceId(ctx.currentContext?.workspaceId),
      name: ctx.currentContext?.folderName || undefined,
    }
  }

  throw new Error(
    'Folder is required. Please specify folderId or folderName (or open a folder first).'
  )
}

/**
 * Resolves a user ID or email from userId, email, or a search query (name/email).
 */
export async function resolveUserTarget(args: {
  userId?: unknown
  email?: unknown
  userName?: unknown
}): Promise<{ userId?: string; email?: string; displayName?: string }> {
  const userId = normalizeResourceId(args.userId)
  if (userId) return { userId }

  const email = asString(args.email)
  if (email) return { email }

  const name = asString(args.userName)
  if (name) {
    const found = await UserService.listUsers({
      page: 1,
      limit: 10,
      offset: 0,
      search: name,
    })
    const exact = found.data.find(
      (u) =>
        u.name.toLowerCase() === name.toLowerCase() ||
        u.email.toLowerCase() === name.toLowerCase()
    )
    if (exact) {
      return { userId: exact.id, email: exact.email, displayName: exact.name }
    }
    if (found.data.length === 1) {
      return {
        userId: found.data[0].id,
        email: found.data[0].email,
        displayName: found.data[0].name,
      }
    }
    if (found.data.length > 1) {
      const list = found.data.map((u) => `${u.name} <${u.email}>`).join(', ')
      throw new Error(
        `Multiple users matched "${name}": ${list}. Please specify the exact email address.`
      )
    }
    throw new Error(`No user found matching "${name}".`)
  }

  throw new Error('Please provide userId, email, or userName.')
}
