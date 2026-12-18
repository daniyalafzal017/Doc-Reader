import type { FC } from 'react'
import { History, MessageSquare, Plus, Trash2, X } from 'lucide-react'
import { Spinner, ThemeButton } from '@packages/library'
import type { AiChatSession } from '../../types'

interface AssistantHistorySidebarProps {
  isOpen: boolean
  sessions: AiChatSession[]
  activeSessionId: string | null
  isLoading: boolean
  onNewChat: () => void
  onSelectSession: (sessionId: string) => void
  onDeleteSession: (sessionId: string) => void
  onClose: () => void
}

export const AssistantHistorySidebar: FC<AssistantHistorySidebarProps> = ({
  isOpen,
  sessions,
  activeSessionId,
  isLoading,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  onClose,
}) => {
  if (!isOpen) return null

  return (
    <>
      <div
        onClick={onClose}
        className="md:hidden fixed inset-0 bg-background/80 backdrop-blur-sm z-30"
      />
      <aside className="fixed md:relative inset-y-0 left-0 z-40 w-72 shrink-0 h-full border-r border-border bg-card/95 backdrop-blur-xl flex flex-col">
        <div className="h-12 px-3.5 border-b border-border/60 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 text-xs font-bold text-foreground">
            <History className="h-3.5 w-3.5 text-primary" />
            <span>Saved Chats</span>
          </div>
          <div className="flex items-center gap-1">
            <ThemeButton
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3 w-3" />}
              onClick={onNewChat}
              className="h-7 px-2.5 text-[11px]"
            >
              New
            </ThemeButton>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close saved chats"
              className="md:hidden p-1 rounded-md text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2 space-y-1">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Spinner size="sm" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              No saved chats in this folder yet. Ask a question to start one.
            </div>
          ) : (
            sessions.map((s) => {
              const isActive = s.id === activeSessionId
              return (
                <div
                  key={s.id}
                  onClick={() => onSelectSession(s.id)}
                  className={`group flex items-start justify-between gap-2 p-2.5 rounded-xl cursor-pointer border transition-colors ${
                    isActive
                      ? 'bg-primary/10 border-primary/30 text-foreground'
                      : 'bg-transparent border-transparent hover:bg-muted/60 text-foreground'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold truncate">
                      <MessageSquare className="h-3 w-3 text-primary shrink-0" />
                      <span className="truncate">{s.title}</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {s.messageCount} message{s.messageCount === 1 ? '' : 's'} •{' '}
                      {new Date(s.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete chat"
                    onClick={(e) => {
                      e.stopPropagation()
                      onDeleteSession(s.id)
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded text-muted-foreground hover:text-destructive transition-all shrink-0"
                    title="Delete chat"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )
            })
          )}
        </div>
      </aside>
    </>
  )
}
