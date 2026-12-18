export type FileCategory =
  | 'image'
  | 'video'
  | 'audio'
  | 'document'
  | 'spreadsheet'
  | 'presentation'
  | 'archive'
  | 'ebook'
  | 'code'
  | 'other'

const IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'avif', 'ico', 'svg'])
const VIDEO_EXT = new Set(['mp4', 'm4v', 'webm', 'mov', 'ogv', '3gp', 'avi', 'wmv', 'flv', 'mkv', 'mpeg', 'mts'])
const AUDIO_EXT = new Set(['mp3', 'wav', 'ogg', 'm4a', 'wma', 'flac', 'aac'])
const DOC_EXT = new Set(['pdf', 'doc', 'docx', 'odt', 'abw', 'txt', 'csv', 'rtf', 'md'])
const SHEET_EXT = new Set(['xls', 'xlsx', 'ods'])
const SLIDE_EXT = new Set(['ppt', 'pptx', 'odp'])
const ARCHIVE_EXT = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'bz', 'bz2', 'iso', 'arc'])
const EBOOK_EXT = new Set(['epub', 'mobi', 'azw', 'fb2'])
const CODE_EXT = new Set(['json', 'jsonld', 'js', 'mjs', 'ts', 'tsx', 'jsx', 'html', 'htm', 'css', 'xml', 'yaml', 'yml', 'sql', 'sh', 'py'])

export function extractExtension(filename: string, explicitExt?: string): string {
  if (explicitExt && explicitExt.trim()) {
    return explicitExt.trim().replace(/^\./, '').toLowerCase()
  }
  const clean = filename.split('?')[0]
  if (clean.includes('.')) {
    return clean.split('.').pop()!.toLowerCase()
  }
  return 'bin'
}

export function classifyFileCategory(extension: string, mimeType?: string): FileCategory {
  const ext = extension.toLowerCase().replace(/^\./, '')
  if (IMAGE_EXT.has(ext) || mimeType?.startsWith('image/')) return 'image'
  if (VIDEO_EXT.has(ext) || mimeType?.startsWith('video/')) return 'video'
  if (AUDIO_EXT.has(ext) || mimeType?.startsWith('audio/')) return 'audio'
  if (DOC_EXT.has(ext) || mimeType === 'application/pdf') return 'document'
  if (SHEET_EXT.has(ext)) return 'spreadsheet'
  if (SLIDE_EXT.has(ext)) return 'presentation'
  if (ARCHIVE_EXT.has(ext)) return 'archive'
  if (EBOOK_EXT.has(ext)) return 'ebook'
  if (CODE_EXT.has(ext)) return 'code'
  return 'other'
}
