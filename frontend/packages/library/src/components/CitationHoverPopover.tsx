import * as React from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowUpRight,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Film,
  Image as ImageIcon,
} from 'lucide-react'
import { Thumbnail } from './Thumbnail'
import { cn } from '../utils/cn'

export interface MarkdownCitation {
  chunkId?: string
  documentId: string
  documentRef?: string
  documentName: string
  folderId?: string
  folderRef?: string
  workspaceId?: string
  workspaceRef?: string
  chunkIndex?: number
  excerpt?: string
  score?: number
  extension?: string
  fileCategory?: string
  mimeType?: string
  previewUrl?: string
}

export interface CitationHoverPopoverProps {
  citation: MarkdownCitation
  /** Optional location label such as "L1-L9" extracted from 【4†L1-L9】 */
  lineRef?: string
  onOpen?: (citation: MarkdownCitation) => void
  className?: string
}

function renderMiniFileIcon(ext?: string, category?: string) {
  const cleanExt = (ext || '').toLowerCase()
  const cat = (category || '').toLowerCase()
  if (cat === 'image' || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(cleanExt)) {
    return <ImageIcon className="h-3 w-3 shrink-0" />
  }
  if (cat === 'video' || ['mp4', 'webm', 'mov', 'mkv'].includes(cleanExt)) {
    return <Film className="h-3 w-3 shrink-0" />
  }
  if (cat === 'spreadsheet' || ['xlsx', 'xls', 'csv', 'ods'].includes(cleanExt)) {
    return <FileSpreadsheet className="h-3 w-3 shrink-0" />
  }
  if (['js', 'ts', 'tsx', 'jsx', 'py', 'json', 'sql', 'html', 'css'].includes(cleanExt)) {
    return <FileCode2 className="h-3 w-3 shrink-0" />
  }
  return <FileText className="h-3 w-3 shrink-0" />
}

/**
 * Reusable inline file-citation pill that reveals a rich file preview & excerpt popover on hover.
 */
export const CitationHoverPopover: React.FC<CitationHoverPopoverProps> = ({
  citation,
  lineRef,
  onOpen,
  className,
}) => {
  const triggerRef = React.useRef<HTMLButtonElement | null>(null)
  const closeTimerRef = React.useRef<number | null>(null)
  const [open, setOpen] = React.useState(false)
  const [coords, setCoords] = React.useState<{
    top: number
    left: number
    placeAbove: boolean
  }>({ top: 0, left: 0, placeAbove: true })

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  const updatePosition = React.useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const popoverWidth = 310
    const approxHeight = 250
    const placeAbove = rect.top > approxHeight + 16
    const rawLeft = rect.left + rect.width / 2 - popoverWidth / 2
    const clampedLeft = Math.max(
      12,
      Math.min(window.innerWidth - popoverWidth - 12, rawLeft)
    )
    const top = placeAbove ? rect.top - 8 : rect.bottom + 8
    setCoords({ top, left: clampedLeft, placeAbove })
  }, [])

  const openPopover = () => {
    clearCloseTimer()
    updatePosition()
    setOpen(true)
  }

  const scheduleClose = () => {
    clearCloseTimer()
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false)
    }, 150)
  }

  React.useEffect(() => {
    return () => clearCloseTimer()
  }, [])

  React.useEffect(() => {
    if (!open) return
    const handleReposition = () => updatePosition()
    window.addEventListener('scroll', handleReposition, true)
    window.addEventListener('resize', handleReposition)
    return () => {
      window.removeEventListener('scroll', handleReposition, true)
      window.removeEventListener('resize', handleReposition)
    }
  }, [open, updatePosition])

  const extLabel = (
    citation.extension ||
    citation.documentName.split('.').pop() ||
    'FILE'
  ).toUpperCase()

  return (
    <span className={cn('inline-flex align-baseline mx-0.5', className)}>
      <button
        ref={triggerRef}
        type="button"
        onMouseEnter={openPopover}
        onMouseLeave={scheduleClose}
        onFocus={openPopover}
        onBlur={scheduleClose}
        onClick={() => {
          if (onOpen) {
            onOpen(citation)
          } else {
            openPopover()
          }
        }}
        title={`${citation.documentName}${lineRef ? ` (${lineRef})` : ''}`}
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-primary/10 hover:bg-primary/20 border border-primary/25 text-primary text-[11px] font-semibold leading-tight transition-colors max-w-[180px] align-middle"
      >
        {renderMiniFileIcon(citation.extension, citation.fileCategory)}
        <span className="truncate">{citation.documentName}</span>
        {lineRef && (
          <span className="text-[10px] opacity-80 font-mono shrink-0">
            {lineRef}
          </span>
        )}
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onMouseEnter={openPopover}
            onMouseLeave={scheduleClose}
            style={{
              position: 'fixed',
              left: coords.left,
              top: coords.top,
              transform: coords.placeAbove ? 'translateY(-100%)' : 'none',
            }}
            role="tooltip"
            className="z-[70] w-[300px] sm:w-[320px] rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl p-3 space-y-2.5 animate-in fade-in-0 zoom-in-95 duration-150"
          >
            {/* Preview Thumbnail */}
            <div className="h-28 w-full rounded-xl overflow-hidden border border-border/60 bg-muted">
              <Thumbnail
                url={citation.previewUrl}
                fileExtension={citation.extension}
                mimeType={citation.mimeType}
                title={citation.documentName}
                playVideoOnHover={false}
                showBadge
                className="h-full w-full"
              />
            </div>

            {/* File Metadata & Badge */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-foreground truncate">
                  {citation.documentName}
                </div>
                <div className="text-[10px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
                  <span className="font-semibold uppercase">{extLabel}</span>
                  {lineRef ? (
                    <>
                      <span>•</span>
                      <span className="font-mono text-primary font-semibold">
                        {lineRef}
                      </span>
                    </>
                  ) : typeof citation.chunkIndex === 'number' ? (
                    <>
                      <span>•</span>
                      <span>Section #{citation.chunkIndex + 1}</span>
                    </>
                  ) : null}
                </div>
              </div>
              {onOpen && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setOpen(false)
                    onOpen(citation)
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-primary text-primary-foreground text-[11px] font-semibold hover:opacity-90 shrink-0 transition-opacity"
                >
                  <span>Open</span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Grounded Excerpt */}
            {citation.excerpt && (
              <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-3 border-t border-border/50 pt-2">
                "{citation.excerpt.trim()}"
              </p>
            )}
          </div>,
          document.body
        )}
    </span>
  )
}
