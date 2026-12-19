import type { ChangeEvent, FC, FormEvent, KeyboardEvent, RefObject } from 'react'
import {
  ArrowUp,
  Paperclip,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Square,
  X,
} from 'lucide-react'
import { ThemeAvatar, ThemeButton } from '@packages/library'
import { AssistantFileIcon } from './AssistantFileIcon'
import {
  TOOL_PROMPTS,
  type AssistantBoundFile,
  type AssistantBoundUser,
  type AssistantMentionOption,
  type AssistantModelChoice,
} from './types'

interface AssistantComposerProps {
  inputRef: RefObject<HTMLTextAreaElement | null>
  folderName: string
  question: string
  onChangeQuestion: (e: ChangeEvent<HTMLTextAreaElement>) => void
  onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void
  onSubmit: (e: FormEvent) => void
  onStop?: () => void
  isPending: boolean
  hasConversation: boolean
  errorMsg: string | null
  boundFiles: AssistantBoundFile[]
  boundUsers: AssistantBoundUser[]
  onRemoveFile: (fileId: string) => void
  onRemoveUser: (userId: string) => void
  pickerOpen: boolean
  showToolsMenu: boolean
  mentionOptions: AssistantMentionOption[]
  highlightedIndex: number
  onClosePicker: () => void
  onToggleAddFilesPicker: () => void
  onToggleToolsMenu: () => void
  onSelectMentionOption: (option: AssistantMentionOption) => void
  onSelectToolPrompt: (prompt: string) => void
  modelChoice: AssistantModelChoice
  onChangeModelChoice: (choice: AssistantModelChoice) => void
}

export const AssistantComposer: FC<AssistantComposerProps> = ({
  inputRef,
  folderName,
  question,
  onChangeQuestion,
  onKeyDown,
  onSubmit,
  onStop,
  isPending,
  hasConversation,
  errorMsg,
  boundFiles,
  boundUsers,
  onRemoveFile,
  onRemoveUser,
  pickerOpen,
  showToolsMenu,
  mentionOptions,
  highlightedIndex,
  onClosePicker,
  onToggleAddFilesPicker,
  onToggleToolsMenu,
  onSelectMentionOption,
  onSelectToolPrompt,
  modelChoice,
  onChangeModelChoice,
}) => {
  const hasAttachments = boundFiles.length > 0 || boundUsers.length > 0

  return (
    <div
      className={`shrink-0 relative z-20 w-full px-4 sm:px-6 pt-2 ${
        hasConversation ? 'pb-3' : 'pb-5 sm:pb-7'
      }`}
    >
      <div className="relative w-full max-w-3xl mx-auto space-y-2">
        {errorMsg && (
          <div className="px-3.5 py-2 rounded-xl border border-destructive/30 bg-destructive/10 text-xs text-destructive">
            {errorMsg}
          </div>
        )}

        {/* Floating @ Mention / Add Files / Tools Popover (never shifts layout) */}
        {(pickerOpen || showToolsMenu) && (
          <div className="absolute bottom-full left-0 right-0 mb-2 z-30 rounded-2xl border border-border bg-popover/95 backdrop-blur-xl text-popover-foreground shadow-lg max-h-60 overflow-y-auto custom-scrollbar">
            {showToolsMenu ? (
              <div className="p-2 space-y-1">
                <div className="px-2.5 py-1 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                  <span>Quick Actions</span>
                  <button
                    type="button"
                    onClick={onToggleToolsMenu}
                    aria-label="Close quick actions"
                    className="hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {TOOL_PROMPTS.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => onSelectToolPrompt(tpl)}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs hover:bg-muted text-foreground transition-colors flex items-center gap-2"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>{tpl}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-2 space-y-1">
                <div className="px-2.5 py-1 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                  <span>Select files or collaborators (@)</span>
                  <button
                    type="button"
                    onClick={onClosePicker}
                    aria-label="Close mention picker"
                    className="hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {mentionOptions.length === 0 ? (
                  <div className="px-3 py-2.5 text-xs text-muted-foreground">
                    No matching files in this folder.
                  </div>
                ) : (
                  mentionOptions.map((opt, idx) => {
                    const isActive = idx === highlightedIndex
                    return (
                      <button
                        key={`${opt.kind}-${opt.id}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault()
                          onSelectMentionOption(opt)
                        }}
                        className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-left text-xs transition-colors ${
                          isActive
                            ? 'bg-primary/15 text-foreground'
                            : 'hover:bg-muted'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {opt.kind === 'file' ? (
                            <div className="h-8 w-8 rounded-lg bg-muted/70 border border-border/60 flex items-center justify-center shrink-0">
                              <AssistantFileIcon
                                extension={opt.extension}
                                fileCategory={opt.fileCategory}
                              />
                            </div>
                          ) : (
                            <ThemeAvatar
                              src={opt.avatar}
                              name={opt.label}
                              size="xs"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground truncate">
                              {opt.label}
                            </div>
                            <div className="text-[11px] text-muted-foreground truncate">
                              {opt.kind === 'file'
                                ? `${opt.extension.toUpperCase()} • ${opt.sizeFormatted}`
                                : opt.subLabel}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-medium text-muted-foreground capitalize shrink-0">
                          {opt.kind}
                        </span>
                      </button>
                    )
                  })
                )}
              </div>
            )}
          </div>
        )}

        {/* Top Selected Files / Users Dock */}
        {hasAttachments && (
          <div className="rounded-2xl border border-border/80 bg-card/90 backdrop-blur-xl p-2 flex flex-wrap gap-2 shadow-xs">
            {boundFiles.map((bf) => (
              <div
                key={bf.id}
                className="group flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 rounded-xl bg-muted/50 border border-border/70 max-w-[230px]"
              >
                <div className="h-8 w-8 rounded-lg bg-card border border-border/60 flex items-center justify-center shrink-0">
                  <AssistantFileIcon
                    extension={bf.extension}
                    fileCategory={bf.fileCategory}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-foreground truncate">
                    {bf.name}
                  </div>
                  <div className="text-[10px] text-muted-foreground uppercase">
                    {bf.extension} • {bf.sizeFormatted}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${bf.name}`}
                  onClick={() => onRemoveFile(bf.id)}
                  className="p-0.5 rounded-md text-muted-foreground hover:text-destructive transition-colors shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            {boundUsers.map((bu) => (
              <div
                key={bu.id}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-xl bg-muted/50 border border-border/70"
              >
                <ThemeAvatar src={bu.avatar} name={bu.name} size="xs" />
                <span className="text-xs font-semibold text-foreground">
                  {bu.name}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${bu.name}`}
                  onClick={() => onRemoveUser(bu.id)}
                  className="p-0.5 rounded-md text-muted-foreground hover:text-destructive transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Centered Prompt Composer Card */}
        <form
          onSubmit={onSubmit}
          className="rounded-2xl border border-border/80 bg-card/95 backdrop-blur-xl p-3 sm:p-3.5 shadow-sm space-y-2.5"
        >
          <div className="flex items-center gap-2.5">
            <textarea
              ref={inputRef}
              rows={1}
              value={question}
              onChange={onChangeQuestion}
              onKeyDown={onKeyDown}
              placeholder={
                boundFiles.length > 0
                  ? `Ask about ${boundFiles.map((f) => f.name).join(', ')}...`
                  : `Ask anything about ${folderName}, or type @ to select files...`
              }
              disabled={isPending}
              className="flex-1 min-h-[38px] max-h-32 py-1.5 bg-transparent border-0 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none resize-none"
            />
            {isPending && onStop ? (
              <ThemeButton
                type="button"
                variant="outline"
                size="icon"
                onClick={onStop}
                aria-label="Stop streaming"
                title="Stop generating"
                className="h-9 w-9 rounded-full shrink-0 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </ThemeButton>
            ) : (
              <ThemeButton
                type="submit"
                variant="primary"
                size="icon"
                disabled={!question.trim() || isPending}
                aria-label="Send message"
                className="h-9 w-9 rounded-full shrink-0"
              >
                <ArrowUp className="h-4 w-4" />
              </ThemeButton>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleAddFilesPicker}
                title="Select file with @"
                aria-label="Select file with @"
                className="h-7 w-7 rounded-full border border-border/70 bg-muted/50 hover:bg-muted text-foreground flex items-center justify-center transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleAddFilesPicker}
                className="h-7 px-2.5 rounded-full border border-border/70 bg-muted/50 hover:bg-muted text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 transition-colors"
              >
                <Paperclip className="h-3 w-3" />
                Add files
              </button>
              <button
                type="button"
                onClick={onToggleToolsMenu}
                className="h-7 px-2.5 rounded-full border border-border/70 bg-muted/50 hover:bg-muted text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 transition-colors"
              >
                <SlidersHorizontal className="h-3 w-3" />
                Tools
              </button>
            </div>

            <select
              aria-label="Select AI Model"
              value={modelChoice}
              onChange={(e) =>
                onChangeModelChoice(e.target.value as AssistantModelChoice)
              }
              className="h-7 px-3 rounded-full border border-border/70 bg-muted/50 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="auto">Auto (Free Multi-Model)</option>
              <option value="groq">Groq GPT-OSS 120B (Live Free)</option>
              <option value="gemini">Gemini 3.5 Flash (Live Free)</option>
              <option value="openrouter">OpenRouter Nemotron (Live Free)</option>
            </select>
          </div>
        </form>

        <p className="text-center text-[11px] text-muted-foreground">
          Type <span className="font-mono font-semibold text-foreground">@</span>{' '}
          to focus on specific files • AI can make mistakes
        </p>
      </div>
    </div>
  )
}
