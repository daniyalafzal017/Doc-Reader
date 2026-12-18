import * as React from 'react'
import { Dialog as RadixDialog } from 'radix-ui'
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Music,
  RotateCw,
  Video,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { cn } from '../utils/cn'
import { MarkdownViewer } from './MarkdownViewer'
import { ThemeButton } from './ThemeButton'
import { Spinner } from './primitives/Spinner'

export type FileViewerKind =
  | 'image'
  | 'video'
  | 'audio'
  | 'pdf'
  | 'text'
  | 'unsupported'

export interface FileViewerFile {
  id?: string
  name: string
  url?: string
  extension?: string
  mimeType?: string
  sizeFormatted?: string
  fileCategory?: string
  summary?: string
  tags?: string[]
  updatedAt?: string
  authorName?: string
}

export interface FileViewerProps {
  file: FileViewerFile
  textContent?: string | null
  loadTextContent?: () => Promise<string>
  isLoading?: boolean
  error?: string | null
  onDownload?: () => void
  onOpenExternal?: () => void
  className?: string
}

export interface FileViewerModalProps extends Omit<FileViewerProps, 'className'> {
  isOpen: boolean
  onClose: () => void
  onPrev?: () => void
  onNext?: () => void
  hasPrev?: boolean
  hasNext?: boolean
}

const IMAGE_EXTS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'svg',
  'bmp',
  'avif',
  'ico',
])
const VIDEO_EXTS = new Set(['mp4', 'webm', 'ogg', 'mov', 'mkv', 'm4v'])
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a', 'opus'])
const TEXT_EXTS = new Set([
  'txt',
  'md',
  'markdown',
  'json',
  'js',
  'jsx',
  'ts',
  'tsx',
  'py',
  'java',
  'c',
  'cpp',
  'h',
  'hpp',
  'cs',
  'go',
  'rs',
  'rb',
  'php',
  'sql',
  'html',
  'htm',
  'css',
  'scss',
  'xml',
  'yaml',
  'yml',
  'csv',
  'log',
  'sh',
  'bash',
  'toml',
  'ini',
  'env',
])

function resolveExtension(file: FileViewerFile): string {
  if (file.extension) {
    return file.extension.toLowerCase().replace(/^\./, '')
  }
  const idx = file.name.lastIndexOf('.')
  if (idx >= 0 && idx < file.name.length - 1) {
    return file.name.slice(idx + 1).toLowerCase()
  }
  return ''
}

export function detectViewerKind(file: FileViewerFile): FileViewerKind {
  const ext = resolveExtension(file)
  const mime = (file.mimeType || '').toLowerCase()

  if (mime.startsWith('image/') || IMAGE_EXTS.has(ext)) return 'image'
  if (mime.startsWith('video/') || VIDEO_EXTS.has(ext)) return 'video'
  if (mime.startsWith('audio/') || AUDIO_EXTS.has(ext)) return 'audio'
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf'
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/javascript' ||
    mime === 'application/xml' ||
    TEXT_EXTS.has(ext)
  ) {
    return 'text'
  }
  return 'unsupported'
}

export function renderViewerFileIcon(kind: FileViewerKind, ext: string) {
  switch (kind) {
    case 'image':
      return <ImageIcon className="h-4 w-4 text-primary" />
    case 'video':
      return <Video className="h-4 w-4 text-primary" />
    case 'audio':
      return <Music className="h-4 w-4 text-primary" />
    case 'pdf':
      return <FileText className="h-4 w-4 text-primary" />
    case 'text':
      return <FileCode2 className="h-4 w-4 text-primary" />
    default:
      if (['zip', 'tar', 'gz', 'rar', '7z'].includes(ext)) {
        return <FileArchive className="h-4 w-4 text-muted-foreground" />
      }
      if (['xls', 'xlsx', 'ods'].includes(ext)) {
        return <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
      }
      return <FileText className="h-4 w-4 text-muted-foreground" />
  }
}

export const FileViewer: React.FC<FileViewerProps> = ({
  file,
  textContent: providedText,
  loadTextContent,
  isLoading = false,
  error = null,
  onDownload,
  onOpenExternal,
  className,
}) => {
  const ext = resolveExtension(file)
  const kind = detectViewerKind(file)

  const [zoom, setZoom] = React.useState(100)
  const [rotation, setRotation] = React.useState(0)
  const [fetchedText, setFetchedText] = React.useState<string | null>(null)
  const [isLoadingText, setIsLoadingText] = React.useState(false)
  const [textError, setTextError] = React.useState<string | null>(null)
  const [copied, setCopied] = React.useState(false)
  const [markdownViewMode, setMarkdownViewMode] = React.useState<'preview' | 'raw'>('preview')
  const isMarkdownFile = ext === 'md' || ext === 'markdown'

  React.useEffect(() => {
    setZoom(100)
    setRotation(0)
    setFetchedText(null)
    setTextError(null)
    setCopied(false)
    setMarkdownViewMode('preview')
  }, [file.id, file.name, file.url])

  React.useEffect(() => {
    if (kind !== 'text') return
    if (providedText !== undefined && providedText !== null) {
      setFetchedText(providedText)
      return
    }
    if (!loadTextContent) return

    let cancelled = false
    setIsLoadingText(true)
    setTextError(null)
    loadTextContent()
      .then((content) => {
        if (!cancelled) setFetchedText(content)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setTextError(
            err instanceof Error ? err.message : 'Unable to load text preview.'
          )
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingText(false)
      })

    return () => {
      cancelled = true
    }
  }, [kind, providedText, loadTextContent, file.id, file.url])

  const handleCopyText = async () => {
    if (fetchedText === null) return
    try {
      await navigator.clipboard.writeText(fetchedText)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard access denied
    }
  }

  if (isLoading) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center min-h-[320px] h-full gap-3 text-muted-foreground',
          className
        )}
      >
        <Spinner size="lg" />
        <p className="text-xs sm:text-sm">Loading file preview...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center min-h-[320px] h-full p-6 text-center gap-4',
          className
        )}
      >
        <div className="h-12 w-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center border border-destructive/20">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div className="space-y-1 max-w-md">
          <h3 className="text-sm font-bold text-foreground">Preview unavailable</h3>
          <p className="text-xs text-muted-foreground">{error}</p>
        </div>
        {onDownload && (
          <ThemeButton
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={onDownload}
          >
            Download File
          </ThemeButton>
        )}
      </div>
    )
  }

  if (kind === 'image') {
    if (!file.url) {
      return (
        <div className="flex items-center justify-center min-h-[320px] text-xs text-muted-foreground">
          Image URL unavailable.
        </div>
      )
    }

    return (
      <div className={cn('flex flex-col h-full min-h-[360px]', className)}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-border bg-muted/40 text-xs shrink-0">
          <span className="text-muted-foreground font-medium">
            Zoom: <strong className="text-foreground">{zoom}%</strong>
          </span>
          <div className="flex items-center gap-1.5">
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setZoom((z) => Math.max(25, z - 25))}
              leftIcon={<ZoomOut className="h-3.5 w-3.5" />}
            >
              Out
            </ThemeButton>
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setZoom((z) => Math.min(300, z + 25))}
              leftIcon={<ZoomIn className="h-3.5 w-3.5" />}
            >
              In
            </ThemeButton>
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              leftIcon={<RotateCw className="h-3.5 w-3.5" />}
            >
              Rotate
            </ThemeButton>
            <ThemeButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setZoom(100)
                setRotation(0)
              }}
            >
              Reset
            </ThemeButton>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-background/60 flex items-center justify-center p-4 sm:p-6">
          <img
            src={file.url}
            alt={file.name}
            style={{
              transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
            }}
            className="max-h-full max-w-full object-contain rounded-lg transition-transform duration-200 shadow-sm"
          />
        </div>
      </div>
    )
  }

  if (kind === 'video') {
    if (!file.url) {
      return (
        <div className="flex items-center justify-center min-h-[320px] text-xs text-muted-foreground">
          Video stream URL unavailable.
        </div>
      )
    }

    return (
      <div
        className={cn(
          'flex items-center justify-center h-full min-h-[360px] bg-background/80 p-4',
          className
        )}
      >
        <video
          key={file.url}
          controls
          playsInline
          preload="metadata"
          src={file.url}
          className="max-h-full max-w-full w-full rounded-xl border border-border bg-black shadow-lg"
        >
          Your browser does not support embedded video playback.
        </video>
      </div>
    )
  }

  if (kind === 'audio') {
    if (!file.url) {
      return (
        <div className="flex items-center justify-center min-h-[260px] text-xs text-muted-foreground">
          Audio stream URL unavailable.
        </div>
      )
    }

    return (
      <div
        className={cn(
          'flex flex-col items-center justify-center h-full min-h-[280px] p-6 gap-5 bg-background/50',
          className
        )}
      >
        <div className="h-20 w-20 rounded-3xl bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shadow-sm">
          <Music className="h-10 w-10" />
        </div>
        <div className="text-center space-y-1 max-w-md">
          <h3 className="text-sm sm:text-base font-bold text-foreground break-all">
            {file.name}
          </h3>
          <p className="text-xs text-muted-foreground">
            {ext.toUpperCase()} {file.sizeFormatted ? `• ${file.sizeFormatted}` : ''}
          </p>
        </div>
        <audio
          key={file.url}
          controls
          src={file.url}
          className="w-full max-w-lg"
        >
          Your browser does not support audio playback.
        </audio>
      </div>
    )
  }

  if (kind === 'pdf') {
    if (!file.url) {
      return (
        <div className="flex items-center justify-center min-h-[320px] text-xs text-muted-foreground">
          PDF URL unavailable.
        </div>
      )
    }

    return (
      <div className={cn('flex flex-col h-full min-h-[480px]', className)}>
        <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-border bg-muted/30 text-xs text-muted-foreground">
          <span>Inline PDF Document Viewer</span>
          {onOpenExternal && (
            <button
              type="button"
              onClick={onOpenExternal}
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              Open in full tab <ExternalLink className="h-3 w-3" />
            </button>
          )}
        </div>
        <iframe
          key={file.url}
          title={file.name}
          src={file.url}
          className="w-full flex-1 min-h-[60vh] border-0 bg-background"
        />
      </div>
    )
  }

  if (kind === 'text') {
    if (isLoadingText) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[320px] gap-2 text-muted-foreground">
          <Spinner size="md" />
          <p className="text-xs">Reading text content...</p>
        </div>
      )
    }

    if (textError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[320px] p-6 text-center gap-3">
          <AlertTriangle className="h-8 w-8 text-destructive" />
          <p className="text-xs text-muted-foreground">{textError}</p>
          {onDownload && (
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={onDownload}
            >
              Download Raw File
            </ThemeButton>
          )}
        </div>
      )
    }

    const lines = (fetchedText ?? '').split(/\r?\n/)

    return (
      <div className={cn('flex flex-col h-full min-h-[360px]', className)}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-border bg-muted/40 text-xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground font-mono">
              {ext.toUpperCase() || 'TEXT'} • {lines.length} line
              {lines.length === 1 ? '' : 's'}
            </span>
            {isMarkdownFile && (
              <div className="inline-flex items-center rounded-lg border border-border bg-background p-0.5">
                <button
                  type="button"
                  onClick={() => setMarkdownViewMode('preview')}
                  className={cn(
                    'px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors',
                    markdownViewMode === 'preview'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => setMarkdownViewMode('raw')}
                  className={cn(
                    'px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors',
                    markdownViewMode === 'raw'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Raw
                </button>
              </div>
            )}
          </div>
          <ThemeButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCopyText()}
            leftIcon={
              copied ? (
                <Check className="h-3.5 w-3.5 text-primary" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )
            }
          >
            {copied ? 'Copied' : 'Copy'}
          </ThemeButton>
        </div>
        {isMarkdownFile && markdownViewMode === 'preview' ? (
          <div className="flex-1 overflow-auto bg-background/70 p-5 sm:p-6">
            <MarkdownViewer content={fetchedText ?? ''} />
          </div>
        ) : (
          <div className="flex-1 overflow-auto bg-background/70 p-4 font-mono text-xs leading-relaxed">
            <table className="w-full border-collapse">
              <tbody>
                {lines.map((line, idx) => (
                  <tr key={idx} className="hover:bg-muted/30">
                    <td className="select-none pr-4 text-right text-[11px] text-muted-foreground/60 align-top w-10">
                      {idx + 1}
                    </td>
                    <td className="whitespace-pre-wrap break-words text-foreground">
                      {line || ' '}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center min-h-[340px] h-full p-6 sm:p-8 text-center gap-5 bg-background/40',
        className
      )}
    >
      <div className="h-16 w-16 rounded-2xl bg-muted border border-border flex items-center justify-center">
        {renderViewerFileIcon(kind, ext)}
      </div>

      <div className="space-y-1.5 max-w-md">
        <h3 className="text-sm sm:text-base font-bold text-foreground break-all">
          {file.name}
        </h3>
        <p className="text-xs text-muted-foreground">
          {ext ? `${ext.toUpperCase()} file` : 'Binary file'}
          {file.sizeFormatted ? ` • ${file.sizeFormatted}` : ''}
          {file.authorName ? ` • Uploaded by ${file.authorName}` : ''}
        </p>
        {file.summary && (
          <p className="text-xs text-muted-foreground pt-2 leading-relaxed">
            {file.summary}
          </p>
        )}
        {file.tags && file.tags.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2">
            {file.tags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-muted text-muted-foreground border border-border/60"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {onDownload && (
          <ThemeButton
            type="button"
            variant="primary"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={onDownload}
          >
            Download File
          </ThemeButton>
        )}
        {onOpenExternal && file.url && (
          <ThemeButton
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
            onClick={onOpenExternal}
          >
            Open in Browser
          </ThemeButton>
        )}
      </div>
    </div>
  )
}

export const FileViewerModal: React.FC<FileViewerModalProps> = ({
  isOpen,
  onClose,
  file,
  onPrev,
  onNext,
  hasPrev = false,
  hasNext = false,
  onDownload,
  onOpenExternal,
  ...viewerProps
}) => {
  const ext = resolveExtension(file)
  const kind = detectViewerKind(file)

  return (
    <RadixDialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <RadixDialog.Content className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 w-[96vw] max-w-5xl h-[90vh] flex flex-col overflow-hidden bg-card border border-border rounded-2xl shadow-2xl outline-none">
          {/* Header Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-border bg-card shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                {renderViewerFileIcon(kind, ext)}
              </div>
              <div className="min-w-0">
                <RadixDialog.Title className="text-sm sm:text-base font-bold text-foreground truncate">
                  {file.name}
                </RadixDialog.Title>
                <RadixDialog.Description className="text-[11px] text-muted-foreground truncate">
                  {ext ? ext.toUpperCase() : 'FILE'}
                  {file.sizeFormatted ? ` • ${file.sizeFormatted}` : ''}
                  {file.updatedAt ? ` • Modified ${file.updatedAt}` : ''}
                </RadixDialog.Description>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {(onPrev || onNext) && (
                <div className="flex items-center gap-1 mr-1">
                  <ThemeButton
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!hasPrev}
                    onClick={onPrev}
                    leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                  >
                    Prev
                  </ThemeButton>
                  <ThemeButton
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!hasNext}
                    onClick={onNext}
                    rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                  >
                    Next
                  </ThemeButton>
                </div>
              )}

              {onOpenExternal && file.url && (
                <ThemeButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenExternal}
                  leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
                >
                  Open
                </ThemeButton>
              )}

              {onDownload && (
                <ThemeButton
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={onDownload}
                  leftIcon={<Download className="h-3.5 w-3.5" />}
                >
                  Download
                </ThemeButton>
              )}

              <button
                type="button"
                onClick={onClose}
                className="h-8 w-8 rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors ml-1"
                title="Close viewer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Viewer Body */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <FileViewer
              file={file}
              onDownload={onDownload}
              onOpenExternal={onOpenExternal}
              {...viewerProps}
            />
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
