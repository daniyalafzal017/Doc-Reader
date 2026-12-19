import { FileService } from '../../files/file.service.js'
import { FolderService } from '../../folders/folder.service.js'
import {
  asBoolean,
  asString,
  asStringArray,
  normalizeResourceId,
  resolveFolderId,
  resolveWorkspaceId,
  type AgentToolHandler,
} from './tool.types.js'

/**
 * Separate tool-calling handler service for all File / Document operations.
 */
export const fileTools: AgentToolHandler[] = [
  {
    name: 'list_folder_files',
    domain: 'files',
    description:
      'List files inside a specific folder. Defaults to the currently open folder if not specified.',
    parameters: {
      type: 'object',
      properties: {
        folderId: { type: 'string', description: 'Folder ID (optional, defaults to current folder).' },
        folderName: { type: 'string', description: 'Folder name to look up.' },
        workspaceId: { type: 'string', description: 'Workspace ID if resolving by folderName.' },
        workspaceName: { type: 'string', description: 'Workspace name if resolving by folderName.' },
        search: { type: 'string', description: 'Optional filename search filter.' },
        limit: { type: 'number', description: 'Max files to return (default 25, max 50).' },
      },
    },
    async execute(args, ctx) {
      const fldRef = await resolveFolderId(args, ctx)
      const limit = Math.min(50, Math.max(1, Number(args.limit) || 25))
      const res = await FolderService.listDocuments(
        fldRef.id,
        { page: 1, limit, offset: 0, search: asString(args.search) },
        ctx.userId
      )
      const files = res.data.map((f) => ({
        id: f.id,
        name: f.name,
        extension: f.extension,
        fileCategory: f.fileCategory,
        sizeFormatted: f.sizeFormatted,
        status: f.status,
        summary: f.summary,
        tags: f.tags,
      }))
      return {
        success: true,
        summary: `Found ${files.length} file${files.length === 1 ? '' : 's'} in folder.`,
        data: { folderId: fldRef.id, total: res.pagination.total, files },
      }
    },
  },

  {
    name: 'search_files',
    domain: 'files',
    description:
      'Search accessible files across workspaces or within a specific workspace/folder by filename, tag, or category.',
    parameters: {
      type: 'object',
      properties: {
        q: { type: 'string', description: 'Search text query (filename, summary, or tag).' },
        workspaceId: { type: 'string', description: 'Optional workspace ID scope.' },
        folderId: { type: 'string', description: 'Optional folder ID scope.' },
        fileCategory: {
          type: 'string',
          description: 'Optional category filter (e.g., document, pdf, image, video, audio, code, spreadsheet).',
        },
        limit: { type: 'number', description: 'Max files to return (default 20, max 50).' },
      },
    },
    async execute(args, ctx) {
      const limit = Math.min(50, Math.max(1, Number(args.limit) || 20))
      const res = await FileService.search(
        {
          q: asString(args.q),
          workspaceId: normalizeResourceId(args.workspaceId),
          folderId: normalizeResourceId(args.folderId),
          category: asString(args.fileCategory),
          page: 1,
          limit,
        },
        ctx.userId
      )
      const files = res.data.map((f) => ({
        id: f.id,
        workspaceId: f.workspaceId,
        folderId: f.folderId,
        name: f.name,
        extension: f.extension,
        fileCategory: f.fileCategory,
        sizeFormatted: f.sizeFormatted,
        status: f.status,
        tags: f.tags,
      }))
      return {
        success: true,
        summary: `Found ${files.length} matching file${files.length === 1 ? '' : 's'}.`,
        data: { total: res.pagination.total, files },
      }
    },
  },

  {
    name: 'get_file_details',
    domain: 'files',
    description: 'Get full metadata, summary, tags, and status of a specific file by ID.',
    parameters: {
      type: 'object',
      properties: {
        fileId: { type: 'string', description: 'File ID (defaults to currently open file).' },
      },
    },
    async execute(args, ctx) {
      const fileId =
        normalizeResourceId(args.fileId) ||
        normalizeResourceId(ctx.currentContext?.fileId)
      if (!fileId) throw new Error('fileId is required.')
      const file = await FileService.getById(fileId, ctx.userId)
      return {
        success: true,
        summary: `Loaded file "${file.name}" (${file.sizeFormatted}, status: ${file.status}).`,
        data: {
          id: file.id,
          workspaceId: file.workspaceId,
          folderId: file.folderId,
          name: file.name,
          extension: file.extension,
          fileCategory: file.fileCategory,
          sizeFormatted: file.sizeFormatted,
          status: file.status,
          summary: file.summary,
          tags: file.tags,
          createdAt: file.createdAt,
        },
      }
    },
  },

  {
    name: 'create_text_file',
    domain: 'files',
    description:
      'Create and upload a new text or markdown file (e.g. notes, README, spec, meeting summary) into a folder.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'File name including extension, e.g. "Q4-Notes.md" or "checklist.txt".' },
        content: { type: 'string', description: 'Text or Markdown content of the file.' },
        folderId: { type: 'string', description: 'Target folder ID (defaults to current folder).' },
        folderName: { type: 'string', description: 'Target folder name.' },
        workspaceId: { type: 'string', description: 'Target workspace ID if resolving by folderName.' },
        workspaceName: { type: 'string', description: 'Target workspace name if resolving by folderName.' },
        summary: { type: 'string', description: 'Optional short summary.' },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of tags.',
        },
      },
      required: ['name', 'content'],
    },
    async execute(args, ctx) {
      const name = asString(args.name)
      const content = typeof args.content === 'string' ? args.content : ''
      if (!name) throw new Error('File name is required.')
      const fldRef = await resolveFolderId(args, ctx)
      const isMd = name.toLowerCase().endsWith('.md')
      const created = await FileService.upload(
        {
          folderId: fldRef.id,
          workspaceId: fldRef.workspaceId,
          name,
          content,
          mimeType: isMd ? 'text/markdown' : 'text/plain',
          summary: asString(args.summary),
          tags: asStringArray(args.tags),
        },
        ctx.userId,
        ctx.userName
      )
      return {
        success: true,
        summary: `Created file "${created.name}" (${created.sizeFormatted}).`,
        data: {
          id: created.id,
          workspaceId: created.workspaceId,
          folderId: created.folderId,
          name: created.name,
          sizeFormatted: created.sizeFormatted,
        },
        affectedDomains: ['files', 'folders', 'workspaces', 'storage'],
        navigationHint: {
          type: 'file',
          workspaceId: created.workspaceId,
          folderId: created.folderId,
          fileId: created.id,
          label: `Open "${created.name}"`,
        },
      }
    },
  },

  {
    name: 'update_file',
    domain: 'files',
    description:
      'Rename a file, update its summary or tags, or move a single file to another folder.',
    parameters: {
      type: 'object',
      properties: {
        fileId: { type: 'string', description: 'File ID to update (defaults to currently open file).' },
        name: { type: 'string', description: 'New file name.' },
        summary: { type: 'string', description: 'Updated summary.' },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Updated tags array.',
        },
        targetFolderId: { type: 'string', description: 'Optional destination folder ID to move the file.' },
        targetFolderName: { type: 'string', description: 'Optional destination folder name to move the file.' },
        targetWorkspaceId: { type: 'string', description: 'Optional destination workspace ID.' },
        targetWorkspaceName: { type: 'string', description: 'Optional destination workspace name.' },
      },
    },
    async execute(args, ctx) {
      const fileId =
        normalizeResourceId(args.fileId) ||
        normalizeResourceId(ctx.currentContext?.fileId)
      if (!fileId) throw new Error('fileId is required.')

      let nextFolderId: string | undefined
      if (args.targetFolderId || args.targetFolderName) {
        const target = await resolveFolderId(
          {
            folderId: args.targetFolderId,
            folderName: args.targetFolderName,
            workspaceId: args.targetWorkspaceId,
            workspaceName: args.targetWorkspaceName,
          },
          ctx
        )
        nextFolderId = target.id
      }

      const updated = await FileService.update(
        fileId,
        {
          name: asString(args.name),
          summary: args.summary !== undefined ? String(args.summary) : undefined,
          tags: args.tags !== undefined ? asStringArray(args.tags) : undefined,
          folderId: nextFolderId,
        },
        ctx.userId,
        ctx.userName
      )

      return {
        success: true,
        summary: `Updated file "${updated.name}".`,
        data: {
          id: updated.id,
          name: updated.name,
          folderId: updated.folderId,
          workspaceId: updated.workspaceId,
          tags: updated.tags,
        },
        affectedDomains: ['files', 'folders', 'workspaces'],
      }
    },
  },

  {
    name: 'move_files',
    domain: 'files',
    description: 'Move one or more files into a destination folder (even across workspaces).',
    parameters: {
      type: 'object',
      properties: {
        fileIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'List of file IDs to move.',
        },
        targetFolderId: { type: 'string', description: 'Destination folder ID.' },
        targetFolderName: { type: 'string', description: 'Destination folder name.' },
        targetWorkspaceId: { type: 'string', description: 'Destination workspace ID (optional).' },
        targetWorkspaceName: { type: 'string', description: 'Destination workspace name (optional).' },
      },
      required: ['fileIds'],
    },
    async execute(args, ctx) {
      const ids = asStringArray(args.fileIds)
        .map((id) => normalizeResourceId(id))
        .filter((id): id is string => Boolean(id))
      if (ids.length === 0) throw new Error('At least one fileId is required.')

      const targetFolder = await resolveFolderId(
        {
          folderId: args.targetFolderId,
          folderName: args.targetFolderName,
          workspaceId: args.targetWorkspaceId,
          workspaceName: args.targetWorkspaceName,
        },
        ctx
      )

      const result = await FileService.bulkMove(
        ids,
        targetFolder.id,
        ctx.userId,
        ctx.userName
      )
      return {
        success: true,
        summary: `Moved ${result.movedCount} file${result.movedCount === 1 ? '' : 's'} to destination folder.`,
        data: result,
        affectedDomains: ['files', 'folders', 'workspaces', 'storage'],
        navigationHint: {
          type: 'folder',
          workspaceId: result.targetWorkspaceId,
          folderId: result.targetFolderId,
          label: 'Open destination folder',
        },
      }
    },
  },

  {
    name: 'delete_file',
    domain: 'files',
    description:
      'Delete a file (moves to trash by default; set permanent=true to permanently delete).',
    parameters: {
      type: 'object',
      properties: {
        fileId: { type: 'string', description: 'File ID to delete.' },
        permanent: {
          type: 'boolean',
          description: 'If true, permanently deletes the file instead of moving to trash (default false).',
        },
      },
      required: ['fileId'],
    },
    async execute(args, ctx) {
      const fileId = normalizeResourceId(args.fileId)
      if (!fileId) throw new Error('fileId is required.')
      const permanent = asBoolean(args.permanent) ?? false
      const result = await FileService.delete(fileId, permanent, ctx.userId, ctx.userName)
      return {
        success: true,
        summary: permanent
          ? `Permanently deleted file ${fileId}.`
          : `Moved file ${fileId} to Trash.`,
        data: result,
        affectedDomains: ['files', 'folders', 'workspaces', 'trash', 'storage'],
      }
    },
  },
]
