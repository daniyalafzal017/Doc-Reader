import * as React from 'react'
import {
  Lock,
  Download,
  Trash2,
  Eye,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react'
import { cn } from '../utils/cn'
import { Checkbox } from './primitives/Checkbox'
import { ThemeAvatar } from './ThemeAvatar'
import { Thumbnail } from './Thumbnail'

export interface ContentCardAuthor {
  id?: string
  name: string
  avatar?: string
  email?: string
}

export interface ContentCardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  /** Title / File name from API */
  title: string
  /** Short summary or description from API */
  description?: string
  /** Human-formatted file size from API (e.g. '3.4 MB') */
  size?: string
  /** File format or extension label (e.g. 'PDF', 'DOCX', 'PNG') */
  format?: string
  /** Raw file extension (e.g. 'pdf', 'docx', 'png') */
  extension?: string
  /** Direct URL for preview thumbnail / image */
  mediaUrl?: string
  /** Alias for direct media URL */
  url?: string
  /** Poster image URL */
  poster?: string
  /** Short video or audio clip for hover preview */
  shortClip?: string
  /** Custom upper banner / preview node */
  previewContent?: React.ReactNode
  /** Uploader / author info from API */
  author?: ContentCardAuthor
  /** Processing or indexing status from API */
  status?: 'indexed' | 'processing' | 'ready' | 'syncing' | 'error' | string
  /** Privacy flag */
  isPrivate?: boolean
  /** Modification or upload timestamp */
  updatedAt?: string | Date
  /** Tag list from API */
  tags?: string[]
  /** Selection mode */
  isSelected?: boolean
  onSelect?: (selected: boolean) => void
  selectable?: boolean
  /** Action callbacks */
  onPreview?: () => void
  onDownload?: () => void
  onDelete?: () => void
  /** Custom actions element in footer or corner */
  actions?: React.ReactNode
  className?: string
}

export const ContentCard = React.forwardRef<HTMLDivElement, ContentCardProps>(
  (
    {
      title,
      description,
      size,
      format,
      extension,
      mediaUrl,
      url,
      poster,
      shortClip,
      previewContent,
      author,
      status,
      isPrivate = false,
      updatedAt,
      tags = [],
      isSelected = false,
      onSelect,
      selectable = false,
      onClick,
      onPreview,
      onDownload,
      onDelete,
      actions,
      className,
      ...props
    },
    ref
  ) => {
    // Resolve primary media URL
    const resolvedUrl = mediaUrl || url || poster || ''
    const resolvedPoster = poster || mediaUrl || url
    const resolvedExtension = extension || format || 'file'

    // Format display date
    const formattedDate = React.useMemo(() => {
      if (!updatedAt) return null
      if (typeof updatedAt === 'string') return updatedAt
      return updatedAt.toLocaleDateString()
    }, [updatedAt])

    const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement
      if (
        target.closest('button') ||
        target.closest('a') ||
        target.closest('input') ||
        target.closest('[role="checkbox"]')
      ) {
        return
      }
      onClick?.(e)
    }

    return (
      <div
        ref={ref}
        onClick={handleCardClick}
        className={cn(
          'group relative flex flex-col rounded-2xl border border-border bg-card overflow-hidden shadow-xs',
          'transition-all duration-200 hover:shadow-md hover:border-primary/40',
          onClick && 'cursor-pointer',
          isSelected && 'ring-2 ring-primary border-primary bg-primary/5',
          className
        )}
        {...props}
      >
        {/* ====================================================
            UPPER PART: Reusable Thumbnail handles Image, Video & PDF view
           ==================================================== */}
        <div className="relative w-full h-40 overflow-hidden flex items-center justify-center select-none bg-muted/20 border-b border-border/50">
          {previewContent ? (
            <div className="w-full h-full flex items-center justify-center">{previewContent}</div>
          ) : (
            <Thumbnail
              url={resolvedUrl || shortClip}
              fileExtension={resolvedExtension}
              mimeType={format}
              title={title}
              className="w-full h-full"
            />
          )}

          {/* Top Left: Selectable Checkbox & Private Pill */}
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 z-10">
            {selectable && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex items-center justify-center rounded-lg bg-card/95 backdrop-blur-md border border-border/80 p-1 shadow-xs"
              >
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={(checked) => onSelect?.(checked === true)}
                  aria-label={`Select ${title}`}
                />
              </div>
            )}

            {isPrivate && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-background/90 text-foreground backdrop-blur-md border border-border/80 shadow-xs">
                <Lock className="h-2.5 w-2.5" />
                Private
              </span>
            )}
          </div>

          {/* Top Right: Status Badge */}
          {status && (
            <div className="absolute top-2.5 right-2.5 z-10">
              <span
                className={cn(
                  'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold backdrop-blur-md shadow-xs border',
                  status.toLowerCase() === 'indexed' || status.toLowerCase() === 'ready'
                    ? 'bg-primary/15 text-primary border-primary/35'
                    : status.toLowerCase() === 'processing' || status.toLowerCase() === 'syncing'
                    ? 'bg-accent/15 text-accent border-accent/35'
                    : 'bg-destructive/15 text-destructive border-destructive/35'
                )}
              >
                {status.toLowerCase() === 'processing' || status.toLowerCase() === 'syncing' ? (
                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                ) : status.toLowerCase() === 'indexed' || status.toLowerCase() === 'ready' ? (
                  <CheckCircle2 className="h-2.5 w-2.5" />
                ) : (
                  <AlertCircle className="h-2.5 w-2.5" />
                )}
                <span className="capitalize">{status}</span>
              </span>
            </div>
          )}

          {/* Hover Quick Action Buttons */}
          <div className="absolute inset-0 bg-background/60 backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 pointer-events-none group-hover:pointer-events-auto">
            {onPreview && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onPreview()
                }}
                className="h-8 w-8 rounded-lg bg-card/90 text-foreground border border-border flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-colors shadow-xs"
                title="Preview"
              >
                <Eye className="h-4 w-4" />
              </button>
            )}

            {onDownload && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onDownload()
                }}
                className="h-8 w-8 rounded-lg bg-card/90 text-foreground border border-border flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-colors shadow-xs"
                title="Download"
              >
                <Download className="h-4 w-4" />
              </button>
            )}

            {onDelete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onDelete()
                }}
                className="h-8 w-8 rounded-lg bg-card/90 text-destructive border border-border flex items-center justify-center hover:bg-destructive hover:text-destructive-foreground transition-colors shadow-xs"
                title="Delete"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* ====================================================
            LOWER PART: API Data Response (Title, Meta, Author)
           ==================================================== */}
        <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
          {/* Title & Description */}
          <div className="space-y-1">
            <h3
              className="text-sm font-bold text-foreground truncate group-hover:text-primary transition-colors"
              title={title}
            >
              {title}
            </h3>
            {description && (
              <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                {description}
              </p>
            )}
          </div>

          {/* Tags */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {tags.slice(0, 3).map((tag, idx) => (
                <span
                  key={idx}
                  className="text-[10px] font-medium text-muted-foreground bg-muted/60 border border-border/50 px-1.5 py-0.2 rounded"
                >
                  #{tag}
                </span>
              ))}
              {tags.length > 3 && (
                <span className="text-[10px] text-muted-foreground">+{tags.length - 3}</span>
              )}
            </div>
          )}

          {/* File Meta: Size & Time */}
          <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border/40">
            <div className="flex items-center gap-2">
              {size && <span className="font-semibold text-foreground text-[11px]">{size}</span>}
              {size && formattedDate && <span>•</span>}
              {formattedDate && (
                <span className="inline-flex items-center gap-1 text-[11px]">
                  <Clock className="h-3 w-3" />
                  {formattedDate}
                </span>
              )}
            </div>

            {actions && <div className="shrink-0">{actions}</div>}
          </div>

          {/* Bottom Bar: Uploader Avatar & Name */}
          {author && (
            <div className="flex items-center gap-2 pt-2 border-t border-border/30">
              <ThemeAvatar
                src={author.avatar}
                name={author.name}
                size="xs"
                className="shrink-0"
              />
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-medium text-foreground truncate block">
                  {author.name}
                </span>
                {author.email && (
                  <span className="text-[10px] text-muted-foreground truncate block leading-none">
                    {author.email}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }
)

ContentCard.displayName = 'ContentCard'

export default ContentCard
