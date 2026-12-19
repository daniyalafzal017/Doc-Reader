import { useState, type FC, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bot, FileText, Send, Sparkles, User } from 'lucide-react'
import {
  MarkdownViewer,
  Spinner,
  ThemeButton,
  ThemeInput,
  type MarkdownCitation,
} from '@packages/library'
import { useRagQuery } from '../hooks/useDocumentAi'
import { useAiModelConfigs } from '../../settings/hooks/useSettings'
import { AiModelConfigModal } from '../../settings/components/AiModelConfigModal'
import { AiModelSelectorPopover } from './AiModelSelectorPopover'
import { AssistantNoModelView } from './AssistantNoModelView'
import { appRoutes } from '../../../utils/routes'
import type { AiPipelineType, RagCitation } from '../types'

interface RagChatPanelProps {
  documentId?: string
  folderId?: string
  workspaceId?: string
  title: string
  pipelineType?: AiPipelineType
  onNavigateCitation?: () => void
}

interface ChatTurn {
  id: string
  role: 'user' | 'assistant'
  content: string
  citations?: RagCitation[]
  provider?: string
  model?: string
  latencyMs?: number
}

function getSuggestedPrompts(documentId?: string, pipelineType?: AiPipelineType): string[] {
  if (!documentId) {
    return [
      'Summarize the key topics across files in this folder',
      'What action items or figures appear in these documents?',
      'Which document covers technical specifications?',
    ]
  }
  switch (pipelineType) {
    case 'image':
      return [
        'What is shown in this image?',
        'Extract all text and numbers visible in this image',
      ]
    case 'scanned_pdf':
    case 'normal_pdf':
      return [
        'What are the main headings and key findings?',
        'Summarize any tables or numerical data in this PDF',
      ]
    case 'video':
    case 'audio':
      return [
        'Summarize what happens and what is said in this video',
        'List the key moments and spoken points',
      ]
    default:
      return [
        'What is this document actually about?',
        'List the main takeaways and entities',
      ]
  }
}

export const RagChatPanel: FC<RagChatPanelProps> = ({
  documentId,
  folderId,
  workspaceId,
  title,
  pipelineType,
  onNavigateCitation,
}) => {
  const navigate = useNavigate()
  const ragMutation = useRagQuery()
  const {
    configs: aiConfigs,
    activeConfig: activeAiConfig,
    presets: aiPresets,
    isLoading: isAiConfigsLoading,
    createConfig: createAiConfig,
    isCreating: isCreatingAiConfig,
    updateConfig: updateAiConfig,
    isUpdating: isUpdatingAiConfig,
    activateConfig: activateAiConfig,
    testConfig: testAiConfig,
    isTesting: isTestingAiConfig,
  } = useAiModelConfigs()
  const [showAddModelModal, setShowAddModelModal] = useState(false)
  const [selectedConfigId, setSelectedConfigId] = useState<string | null>(null)
  const resolvedActiveConfig =
    (selectedConfigId ? aiConfigs.find((c) => c.id === selectedConfigId) : null) ||
    activeAiConfig ||
    null
  const hasNoAiModel = !isAiConfigsLoading && aiConfigs.length === 0

  const [question, setQuestion] = useState('')
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const suggestedPrompts = getSuggestedPrompts(documentId, pipelineType)

  const askQuestion = async (textToAsk: string) => {
    const clean = textToAsk.trim()
    if (!clean || ragMutation.isPending) return

    setErrorMsg(null)
    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: clean,
    }
    const nextTurns = [...turns, userTurn]
    setTurns(nextTurns)
    setQuestion('')

    try {
      const res = await ragMutation.mutateAsync({
        question: clean,
        documentId,
        folderId,
        workspaceId,
        aiConfigId: resolvedActiveConfig?.id || undefined,
        history: nextTurns.slice(-6).map((t) => ({ role: t.role, content: t.content })),
      })

      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          citations: res.citations,
          provider: res.provider,
          model: res.model,
          latencyMs: res.latencyMs,
        },
      ])
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to complete RAG query right now.'
      )
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void askQuestion(question)
  }

  const handleOpenCitation = (cite: MarkdownCitation) => {
    onNavigateCitation?.()
    if ((cite.workspaceRef || cite.workspaceId) && (cite.folderRef || cite.folderId)) {
      navigate(
        appRoutes.content(
          cite.workspaceRef || cite.workspaceId || '',
          cite.folderRef || cite.folderId || '',
          cite.documentRef || cite.documentId
        )
      )
    }
  }

  return (
    <div className="p-5 sm:p-6 rounded-2xl border border-border bg-card flex flex-col gap-4 h-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border/60">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-extrabold text-foreground flex items-center gap-2">
            <Bot className="h-4 w-4 text-primary shrink-0" />
            Ask AI (LangChain RAG)
          </h2>
          <p className="text-[11px] text-muted-foreground truncate">
            Grounded answers from{' '}
            <span className="font-semibold text-foreground">{title}</span>
          </p>
        </div>

        <AiModelSelectorPopover
          configs={aiConfigs}
          activeConfig={resolvedActiveConfig}
          isLoading={isAiConfigsLoading}
          onSelectConfig={(configId) => {
            setSelectedConfigId(configId)
            void activateAiConfig(configId)
          }}
          onManageModels={() => navigate('/settings?tab=ai')}
          side="bottom"
          align="end"
          triggerClassName="rounded-lg bg-background shrink-0"
        />
      </div>

      {/* Starter Prompt Chips */}
      {turns.length === 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Try asking:</p>
          <div className="flex flex-wrap gap-1.5">
            {suggestedPrompts.map((p) => (
              <ThemeButton
                key={p}
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<Sparkles className="h-3 w-3 text-primary" />}
                onClick={() => void askQuestion(p)}
                className="text-left whitespace-normal h-auto py-1.5"
              >
                {p}
              </ThemeButton>
            ))}
          </div>
        </div>
      )}

      {/* Conversation Thread */}
      <div className="flex-1 min-h-[220px] max-h-[380px] overflow-y-auto custom-scrollbar space-y-3 pr-1">
        {turns.map((turn) => (
          <div
            key={turn.id}
            className={`p-3.5 rounded-xl border text-xs sm:text-sm space-y-2 ${
              turn.role === 'user'
                ? 'bg-primary/10 border-primary/25 ml-6'
                : 'bg-muted/40 border-border mr-4'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 text-foreground">
                {turn.role === 'user' ? (
                  <>
                    <User className="h-3 w-3 text-primary" /> You
                  </>
                ) : (
                  <>
                    <Bot className="h-3 w-3 text-primary" /> Intelli Docs AI
                  </>
                )}
              </span>
              {turn.provider && (
                <span className="font-normal">
                  {turn.provider}
                  {turn.model ? ` • ${turn.model}` : ''}
                  {turn.latencyMs ? ` • ${turn.latencyMs}ms` : ''}
                </span>
              )}
            </div>

            {turn.role === 'assistant' ? (
              <MarkdownViewer
                content={turn.content}
                compact
                citations={turn.citations}
                onOpenCitation={handleOpenCitation}
              />
            ) : (
              <div className="text-foreground leading-relaxed whitespace-pre-wrap break-words">
                {turn.content}
              </div>
            )}

            {turn.citations && turn.citations.length > 0 && (
              <div className="pt-2 border-t border-border/50 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Sources ({turn.citations.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {turn.citations.map((cite, idx) => (
                    <button
                      key={cite.chunkId}
                      type="button"
                      onClick={() => handleOpenCitation(cite)}
                      title={cite.excerpt}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium bg-background border border-border hover:border-primary/50 hover:text-primary transition-colors text-left max-w-full"
                    >
                      <FileText className="h-3 w-3 shrink-0 text-primary" />
                      <span className="truncate max-w-[180px]">
                        [{idx + 1}] {cite.documentName}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}

        {ragMutation.isPending && (
          <div className="p-3.5 rounded-xl border border-border bg-muted/30 flex items-center gap-2.5 text-xs text-muted-foreground">
            <Spinner size="sm" />
            <span>Searching indexed chunks & generating grounded answer...</span>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-lg border border-destructive/30 bg-destructive/10 text-xs text-destructive">
          {errorMsg}
        </div>
      )}

      {/* Ask Form / No-Model Guard */}
      {hasNoAiModel ? (
        <div className="pt-2 border-t border-border/50">
          <AssistantNoModelView
            compact
            presets={aiPresets}
            onAddModel={() => setShowAddModelModal(true)}
            onOpenSettings={() => navigate('/settings?tab=ai')}
          />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex items-end gap-2 pt-2 border-t border-border/50">
          <div className="flex-1">
            <ThemeInput
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                documentId
                  ? 'Ask a question about this file...'
                  : 'Ask a question across all files in this folder...'
              }
              disabled={ragMutation.isPending}
            />
          </div>
          <ThemeButton
            type="submit"
            variant="primary"
            size="default"
            isLoading={ragMutation.isPending}
            loadingText="Asking"
            leftIcon={<Send className="h-3.5 w-3.5" />}
            disabled={!question.trim()}
          >
            Ask
          </ThemeButton>
        </form>
      )}

      <AiModelConfigModal
        open={showAddModelModal}
        editingConfig={null}
        presets={aiPresets}
        isSubmitting={isCreatingAiConfig || isUpdatingAiConfig}
        isTesting={isTestingAiConfig}
        onClose={() => setShowAddModelModal(false)}
        onCreate={createAiConfig}
        onUpdate={updateAiConfig}
        onTest={testAiConfig}
      />
    </div>
  )
}
