import { useEffect, useRef, useState, type FC } from 'react'
import { Check, Copy, Download, FileText, Image as ImageIcon, Sparkles } from 'lucide-react'
import {
  FileViewerModal,
  MarkdownViewer,
  Spinner,
  type FileViewerFile,
  type MarkdownCitation,
} from '@packages/library'
import {
  CATEGORY_TABS,
  type AssistantCategoryFilter,
  type AssistantChatTurn,
} from './types'

interface AssistantContentAreaProps {
  firstName: string
  selectedCategory: AssistantCategoryFilter
  onSelectCategory: (category: AssistantCategoryFilter) => void
  turns: AssistantChatTurn[]
  isMessagesLoading: boolean
  hasActiveSession: boolean
  isPending: boolean
  isImageMode?: boolean
  onOpenCitation?: (citation: MarkdownCitation) => void
}

export const AssistantContentArea: FC<AssistantContentAreaProps> = ({
  firstName,
  selectedCategory,
  onSelectCategory,
  turns,
  isMessagesLoading,
  hasActiveSession,
  isPending,
  isImageMode = false,
  onOpenCitation,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [previewImage, setPreviewImage] = useState<FileViewerFile | null>(null)

  // Scroll ONLY this internal container (never scrollIntoView, which shifts parent <main>)
  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el || turns.length === 0) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [turns.length, isPending])

  const handleCopy = async (turnId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content)
      setCopiedId(turnId)
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === turnId ? null : prev))
      }, 1800)
    } catch {
      // Clipboard write unavailable
    }
  }

  return (
    <div
      ref={scrollContainerRef}
      className="flex-1 min-h-0 overflow-y-auto custom-scrollbar"
    >
      {hasActiveSession && isMessagesLoading && turns.length === 0 ? (
        <div className="min-h-full flex items-center justify-center py-12">
          <Spinner size="md" />
        </div>
      ) : turns.length === 0 ? (
        <div className="min-h-full flex flex-col items-center justify-center px-4 sm:px-6 py-6 text-center">
          <div className="w-full max-w-3xl mx-auto space-y-5">
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                Hello, {firstName}!
              </h2>
              <p className="text-base sm:text-xl md:text-2xl font-medium text-muted-foreground">
                What do you want to explore today?
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 pt-1">
              {CATEGORY_TABS.map((tab) => {
                const isActive = selectedCategory === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectCategory(tab.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                      isActive
                        ? 'bg-card text-foreground border border-border shadow-xs'
                        : 'text-muted-foreground hover:text-foreground border border-transparent'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6">
          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`flex flex-col w-full ${
                turn.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              {turn.attachedFiles && turn.attachedFiles.length > 0 && (
                <div className="flex flex-wrap justify-end gap-1.5 mb-1.5">
                  {turn.attachedFiles.map((af) => (
                    <span
                      key={af.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-medium bg-card/90 border border-border text-foreground"
                    >
                      <FileText className="h-3 w-3 text-primary" />
                      <span className="truncate max-w-[180px]">{af.name}</span>
                    </span>
                  ))}
                </div>
              )}

              {turn.role === 'user' ? (
                <div className="max-w-[85%] sm:max-w-[75%] px-4 py-2.5 rounded-2xl rounded-br-sm bg-primary text-primary-foreground text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words shadow-xs">
                  {turn.content}
                </div>
              ) : (
                <div className="w-full space-y-2 text-xs sm:text-sm text-foreground">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Intelli Docs AI</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopy(turn.id, turn.content)}
                      aria-label="Copy response"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                    >
                      {copiedId === turn.id ? (
                        <>
                          <Check className="h-3 w-3 text-primary" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  {turn.images && turn.images.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-1">
                      {turn.images.map((img) => {
                        const badgeText =
                          img.kind === 'generated'
                            ? (img.model || 'FLUX').toUpperCase()
                            : img.kind === 'video_frame'
                              ? `Video @${img.timestampSec ?? 0}s`
                              : img.kind === 'user'
                                ? 'Profile'
                                : 'Storage'

                        return (
                          <div
                            key={img.id}
                            className="rounded-xl border border-border bg-card overflow-hidden shadow-xs group"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewImage({
                                  id: img.id,
                                  name: img.caption || 'Visual Match',
                                  url: img.url,
                                  mimeType: 'image/jpeg',
                                  summary: img.prompt,
                                })
                              }
                              className="block w-full bg-muted overflow-hidden"
                              title="Preview full image"
                            >
                              <img
                                src={img.url}
                                alt={img.caption || 'AI visual'}
                                className="w-full max-h-72 object-cover group-hover:scale-[1.01] transition-transform"
                              />
                            </button>
                            <div className="px-3 py-2 flex items-center justify-between gap-2 border-t border-border/60 bg-card text-[11px]">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <ImageIcon className="h-3.5 w-3.5 text-primary shrink-0" />
                                <span className="truncate font-medium text-foreground">
                                  {img.caption}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground text-[10px] font-semibold">
                                  {badgeText}
                                </span>
                                <a
                                  href={img.url}
                                  download={img.caption || 'image.jpg'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label="Download image"
                                  className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </a>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  <MarkdownViewer
                    content={turn.content}
                    compact
                    citations={turn.citations}
                    onOpenCitation={onOpenCitation}
                  />
                </div>
              )}
            </div>
          ))}

          {isPending && (
            <div className="flex items-center gap-2.5 text-xs text-muted-foreground py-1">
              <Spinner size="sm" />
              <span>{isImageMode ? 'Generating image...' : 'Thinking...'}</span>
            </div>
          )}
        </div>
      )}

      {previewImage && (
        <FileViewerModal
          isOpen={Boolean(previewImage)}
          onClose={() => setPreviewImage(null)}
          file={previewImage}
        />
      )}
    </div>
  )
}
