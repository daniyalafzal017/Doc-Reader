import type { FC } from 'react'
import {
  ArrowLeft,
  Eraser,
  History,
  Maximize2,
  Minimize2,
} from 'lucide-react'
import { ThemeButton } from '@packages/library'

interface AssistantTopBarProps {
  folderName: string
  filesCount?: number
  sessionsCount: number
  showHistory: boolean
  hasConversation: boolean
  hasActiveSession: boolean
  isFullscreen: boolean
  onBackToFiles?: () => void
  onToggleHistory: () => void
  onNewChat: () => void
  onToggleFullscreen: () => void
}

export const AssistantTopBar: FC<AssistantTopBarProps> = ({
  folderName,
  filesCount,
  sessionsCount,
  showHistory,
  hasConversation,
  hasActiveSession,
  isFullscreen,
  onBackToFiles,
  onToggleHistory,
  onNewChat,
  onToggleFullscreen,
}) => {
  return (
    <header className="h-12 shrink-0 z-20 flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5 border-b border-border/60 bg-card/85 backdrop-blur-md">
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        {onBackToFiles && (
          <ThemeButton
            type="button"
            variant="ghost"
            size="sm"
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            onClick={onBackToFiles}
            className="h-8 px-2 sm:px-2.5 text-xs text-muted-foreground hover:text-foreground shrink-0"
          >
            <span className="hidden xs:inline">Files</span>
          </ThemeButton>
        )}

        <ThemeButton
          type="button"
          variant={showHistory ? 'secondary' : 'ghost'}
          size="sm"
          leftIcon={<History className="h-3.5 w-3.5 text-primary" />}
          onClick={onToggleHistory}
          className="h-8 px-2 sm:px-2.5 text-xs shrink-0"
        >
          Chats{sessionsCount > 0 ? ` (${sessionsCount})` : ''}
        </ThemeButton>

        <span className="hidden md:inline text-xs font-medium text-muted-foreground truncate">
          {folderName}
          {typeof filesCount === 'number' ? ` • ${filesCount} files` : ''}
        </span>
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {(hasConversation || hasActiveSession) && (
          <ThemeButton
            type="button"
            variant="ghost"
            size="sm"
            leftIcon={<Eraser className="h-3.5 w-3.5" />}
            onClick={onNewChat}
            className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <span className="hidden sm:inline">New chat</span>
          </ThemeButton>
        )}

        <ThemeButton
          type="button"
          variant="ghost"
          size="icon"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen AI view'}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen AI view'}
          className="h-8 w-8 text-muted-foreground hover:text-foreground"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </ThemeButton>
      </div>
    </header>
  )
}
