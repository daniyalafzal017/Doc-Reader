import { useEffect, useRef, useState, type FC } from 'react'
import { Check, Copy, Sparkles } from 'lucide-react'
import {
  MarkdownViewer,
  Spinner,
  ThemeAvatar,
  type MarkdownCitation,
} from '@packages/library'
import type { AiAttachedFile } from '../../types'
import { AssistantFileIcon } from './AssistantFileIcon'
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
  onOpenCitation?: (citation: MarkdownCitation) => void
  onOpenAttachedFile?: (file: AiAttachedFile) => void
}

export const AssistantContentArea: FC<AssistantContentAreaProps> = ({
  firstName,
  selectedCategory,
  onSelectCategory,
  turns,
  isMessagesLoading,
  hasActiveSession,
  isPending,
  onOpenCitation,
  onOpenAttachedFile,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const lastTurn = turns[turns.length - 1]
  const lastTurnContentLen = lastTurn?.content?.length || 0
  const isWaitingForFirstToken =
    isPending && (!lastTurn || lastTurn.role === 'user' || lastTurnContentLen === 0)
  const isStreamingActive =
    isPending && Boolean(lastTurn && lastTurn.role === 'assistant' && lastTurnContentLen > 0)

  // Scroll ONLY this internal container (never scrollIntoView, which shifts parent <main>).
  // During token streaming, follow bottom only if user is already close to the bottom.
  useEffect(() => {
    const el = scrollContainerRef.current
    if (!el || turns.length === 0) return
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    if (distFromBottom < 180 || lastTurnContentLen === 0) {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: isStreamingActive ? 'auto' : 'smooth',
      })
    }
  }, [turns.length, lastTurnContentLen, isStreamingActive])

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
          {turns.map((turn, idx) => {
            const isThisTurnStreaming =
              isStreamingActive && idx === turns.length - 1 && turn.role === 'assistant'
            return (
              <div
                key={turn.id}
                className={`flex flex-col w-full ${
                  turn.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                {((turn.attachedFiles && turn.attachedFiles.length > 0) ||
                  (turn.attachedUsers && turn.attachedUsers.length > 0)) && (
                  <div className="flex flex-wrap justify-end gap-2 mb-2 max-w-[90%] sm:max-w-[80%]">
                    {turn.attachedFiles?.map((af) => {
                      const ext = (
                        af.extension ||
                        (af.name.includes('.') ? af.name.split('.').pop() : '') ||
                        'file'
                      ).toLowerCase()
                      const subLabel = af.sizeFormatted
                        ? `${ext} • ${af.sizeFormatted}`
                        : ext
                      const inner = (
                        <>
                          <div className="h-8 w-8 rounded-lg bg-muted/60 border border-border/60 flex items-center justify-center shrink-0">
                            <AssistantFileIcon
                              extension={ext}
                              fileCategory={af.fileCategory}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-foreground truncate">
                              {af.name}
                            </div>
                            <div className="text-[10px] text-muted-foreground uppercase">
                              {subLabel}
                            </div>
                          </div>
                        </>
                      )

                      return onOpenAttachedFile ? (
                        <button
                          key={af.id}
                          type="button"
                          onClick={() => onOpenAttachedFile(af)}
                          title={`Open ${af.name}`}
                          className="group flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl bg-card/90 border border-border/80 hover:border-primary/40 hover:bg-card transition-colors max-w-[240px] text-left shadow-xs cursor-pointer"
                        >
                          {inner}
                        </button>
                      ) : (
                        <div
                          key={af.id}
                          className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl bg-card/90 border border-border/80 max-w-[240px] text-left shadow-xs"
                        >
                          {inner}
                        </div>
                      )
                    })}

                    {turn.attachedUsers?.map((au) => (
                      <div
                        key={au.id}
                        className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-xl bg-card/90 border border-border/80 shadow-xs"
                      >
                        <ThemeAvatar src={au.avatar} name={au.name} size="xs" />
                        <span className="text-xs font-semibold text-foreground">
                          {au.name}
                        </span>
                      </div>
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
                      <div className="flex items-center gap-2 text-[11px] font-semibold text-primary">
                        <span className="inline-flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Intelli Docs AI</span>
                        </span>
                        {isThisTurnStreaming && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-primary/10 text-primary border border-primary/20">
                            <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                            Streaming...
                          </span>
                        )}
                      </div>
                      {turn.content && (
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
                      )}
                    </div>

                    {turn.content ? (
                      <MarkdownViewer
                        content={turn.content}
                        compact
                        citations={turn.citations}
                        onOpenCitation={onOpenCitation}
                      />
                    ) : isPending && idx === turns.length - 1 ? (
                      <div className="flex items-center gap-2.5 text-xs text-muted-foreground py-1">
                        <Spinner size="sm" />
                        <span>Thinking...</span>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            )
          })}

          {isWaitingForFirstToken &&
            (!lastTurn || lastTurn.role === 'user') && (
              <div className="flex items-center gap-2.5 text-xs text-muted-foreground py-1">
                <Spinner size="sm" />
                <span>Thinking...</span>
              </div>
            )}
        </div>
      )}
    </div>
  )
}
