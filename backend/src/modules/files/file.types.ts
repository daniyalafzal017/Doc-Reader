export interface FileRow {
  id: string
  workspace_id: string
  folder_id: string
  name: string
  extension: string
  file_category: string
  size_bytes: string
  mime_type: string | null
  storage_bucket: string
  storage_key: string
  status: string
  summary: string | null
  tags: unknown
  author_id: string | null
  deleted_at: string | null
  created_at: string
  updated_at: string
  author_name?: string | null
  author_email?: string | null
  author_avatar?: string | null
}

export interface FileDto {
  id: string
  ref: string
  folderId: string
  folderRef: string
  workspaceId: string
  workspaceRef: string
  name: string
  extension: string
  fileCategory: string
  sizeBytes: number
  sizeFormatted: string
  type: string
  status: string
  storageBucket: string
  storageKey: string
  downloadUrl?: string
  summary: string
  tags: string[]
  createdAt: string
  updatedAt: string
  author?: {
    id: string
    name: string
    email: string
    avatar: string
  }
}

export interface UploadFileInput {
  workspaceId?: string
  folderId?: string
  name?: string
  extension?: string
  mimeType?: string
  content?: string
  summary?: string
  tags?: string[] | string
  fileBuffer?: Buffer
}

export interface UpdateFileInput {
  name?: string
  summary?: string
  tags?: string[]
  folderId?: string
  status?: string
}

export interface SearchFilesInput {
  q?: string
  search?: string
  workspaceId?: string
  folderId?: string
  category?: string
  extension?: string
  page?: number
  limit?: number
  offset?: number
  actingUserId?: string
}
