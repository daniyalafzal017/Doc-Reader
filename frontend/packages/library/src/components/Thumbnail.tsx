import * as React from 'react'
import {
  Archive,
  AudioLines,
  File,
  FileCode2,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Image as ImageIcon,
  Play,
  Presentation,
} from 'lucide-react'
import { cn } from '../utils/cn'

export type ThumbnailMediaKind =
  | 'image'
  | 'video'
  | 'pdf'
  | 'audio'
  | 'spreadsheet'
  | 'presentation'
  | 'code'
  | 'document'
  | 'archive'
  | 'other'

export interface ThumbnailProps {
  /** Direct or presigned URL of the file/media */
  url?: string
  /** Optional file extension (e.g. 'png', 'mp4', 'pdf') */
  fileExtension?: string
  /** Optional MIME type (e.g. 'image/png', 'video/mp4', 'application/pdf') */
  mimeType?: string
  /** Optional title for alt / iframe accessible label */
  title?: string
  /** Play video thumbnail muted on hover (defaults to true) */
  playVideoOnHover?: boolean
  /** Display small extension badge in corner (defaults to true) */
  showBadge?: boolean
  className?: string
}

const IMAGE_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'bmp',
  'svg',
  'avif',
  'ico',
])
const VIDEO_EXTS = new Set([
  'mp4',
  'webm',
  'mov',
  'm4v',
  'ogv',
  'mkv',
  'avi',
  'wmv',
  'flv',
  '3gp',
])
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'opus'])
const SHEET_EXTS = new Set(['xls', 'xlsx', 'ods', 'csv'])
const SLIDE_EXTS = new Set(['ppt', 'pptx', 'odp'])
const CODE_EXTS = new Set([
  'json',
  'js',
  'jsx',
  'ts',
  'tsx',
  'py',
  'html',
  'css',
  'xml',
  'yaml',
  'yml',
  'sql',
  'sh',
])
const ARCHIVE_EXTS = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'bz2'])
const DOC_EXTS = new Set(['doc', 'docx', 'txt', 'md', 'markdown', 'rtf', 'odt'])

function resolveExtension(url?: string, explicitExt?: string, title?: string): string {
  if (explicitExt && explicitExt.trim()) {
    return explicitExt.trim().replace(/^\./, '').toLowerCase()
  }
  const candidate = title || (url ? url.split('?')[0].split('#')[0] : '')
  if (candidate.includes('.')) {
    const seg = candidate.split('.').pop() || ''
    if (seg && seg.length <= 10 && !seg.includes('/')) {
      return seg.toLowerCase()
    }
  }
  return ''
}

function detectMediaKind(ext: string, mimeType?: string): ThumbnailMediaKind {
  const mime = (mimeType || '').toLowerCase()
  if (IMAGE_EXTS.has(ext) || mime.startsWith('image/')) return 'image'
  if (VIDEO_EXTS.has(ext) || mime.startsWith('video/')) return 'video'
  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf'
  if (AUDIO_EXTS.has(ext) || mime.startsWith('audio/')) return 'audio'
  if (SHEET_EXTS.has(ext) || mime.includes('spreadsheet') || mime === 'text/csv') {
    return 'spreadsheet'
  }
  if (SLIDE_EXTS.has(ext) || mime.includes('presentation')) return 'presentation'
  if (CODE_EXTS.has(ext)) return 'code'
  if (ARCHIVE_EXTS.has(ext) || mime.includes('zip')) return 'archive'
  if (DOC_EXTS.has(ext) || mime.startsWith('text/')) return 'document'
  return 'other'
}

function Badge({ label }: { label: string }) {
  if (!label) return null
  return (
    <span className="absolute bottom-2 right-2 z-10 px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide bg-background/90 text-foreground border border-border/80 shadow-xs backdrop-blur-xs">
      {label}
    </span>
  )
}

/**
 * Reusable Thumbnail component: pass a `url` (and optional extension/mimeType)
 * to render live Image, Video, PDF, Audio, or typed file previews.
 */
export const Thumbnail: React.FC<ThumbnailProps> = ({
  url,
  fileExtension,
  mimeType,
  title,
  playVideoOnHover = true,
  showBadge = true,
  className,
}) => {
  const ext = resolveExtension(url, fileExtension, title)
  const kind = detectMediaKind(ext, mimeType)

  const [imgError, setImgError] = React.useState(false)
  const [videoError, setVideoError] = React.useState(false)
  const [isHovering, setIsHovering] = React.useState(false)
  const videoRef = React.useRef<HTMLVideoElement | null>(null)

  React.useEffect(() => {
    setImgError(false)
    setVideoError(false)
  }, [url])

  const handleVideoEnter = () => {
    setIsHovering(true)
    if (playVideoOnHover && videoRef.current) {
      void videoRef.current.play().catch(() => {})
    }
  }

  const handleVideoLeave = () => {
    setIsHovering(false)
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.currentTime = 0
    }
  }

  if (kind === 'image') {
    return (
      <div
        className={cn(
          'relative w-full h-full overflow-hidden bg-muted/40 flex items-center justify-center',
          className
        )}
      >
        {url && !imgError ? (
          <img
            src={url}
            alt={title || 'Image thumbnail'}
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <ImageIcon className="h-8 w-8 text-muted-foreground" />
        )}
        {showBadge && <Badge label={ext || 'IMG'} />}
      </div>
    )
  }

  if (kind === 'video') {
    return (
      <div
        onMouseEnter={handleVideoEnter}
        onMouseLeave={handleVideoLeave}
        className={cn(
          'relative w-full h-full overflow-hidden bg-muted/60 flex items-center justify-center',
          className
        )}
      >
        {url && !videoError ? (
          <video
            ref={videoRef}
            src={url.includes('#') ? url : `${url}#t=0.5`}
            muted
            playsInline
            loop
            preload="metadata"
            onError={() => setVideoError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <FileVideo className="h-8 w-8 text-muted-foreground" />
        )}
        {(!isHovering || !playVideoOnHover) && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="h-9 w-9 rounded-full bg-background/85 text-primary border border-border/80 flex items-center justify-center shadow-sm backdrop-blur-xs">
              <Play className="h-4 w-4 fill-current ml-0.5" />
            </span>
          </div>
        )}
        {showBadge && <Badge label={ext || 'VIDEO'} />}
      </div>
    )
  }

  if (kind === 'pdf') {
    return (
      <div
        className={cn(
          'relative w-full h-full overflow-hidden bg-muted/35 flex items-center justify-center',
          className
        )}
      >
        {url ? (
          <iframe
            src={
              url.includes('#')
                ? url
                : `${url}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`
            }
            title={title || 'PDF preview'}
            loading="lazy"
            tabIndex={-1}
            className="w-full h-full border-0 pointer-events-none bg-background"
          />
        ) : (
          <FileText className="h-8 w-8 text-primary" />
        )}
        {showBadge && <Badge label="PDF" />}
      </div>
    )
  }

  const iconNode = (() => {
    switch (kind) {
      case 'audio':
        return <AudioLines className="h-8 w-8 text-primary" />
      case 'spreadsheet':
        return <FileSpreadsheet className="h-8 w-8 text-primary" />
      case 'presentation':
        return <Presentation className="h-8 w-8 text-primary" />
      case 'code':
        return <FileCode2 className="h-8 w-8 text-primary" />
      case 'archive':
        return <Archive className="h-8 w-8 text-muted-foreground" />
      case 'document':
        return <FileText className="h-8 w-8 text-primary" />
      default:
        return <File className="h-8 w-8 text-muted-foreground" />
    }
  })()

  return (
    <div
      className={cn(
        'relative w-full h-full overflow-hidden bg-muted/35 flex items-center justify-center',
        className
      )}
    >
      {iconNode}
      {showBadge && <Badge label={ext || kind.toUpperCase()} />}
    </div>
  )
}

export default Thumbnail
