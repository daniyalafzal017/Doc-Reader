import { estimateTokens } from '../../config/ai.js'
import { AiModel } from '../ai/ai.model.js'
import { AiConfigService } from '../settings/aiConfig.service.js'
import { runAgentToolTurn, type LlmAgentMessage } from './agent.llm.js'
import type {
  AgentChatRequestInput,
  AgentChatResponse,
  AgentContextInput,
  AgentDomain,
  AgentNavigationHint,
  AgentStreamEvent,
  AgentToolTrace,
} from './agent.types.js'
import { AgentToolRegistry } from './tools/index.js'
import { normalizeResourceId, type AgentToolExecutionContext } from './tools/tool.types.js'

const MAX_TOOL_ROUNDS = 8

function buildAgentSystemPrompt(
  userName: string,
  userRole: string,
  context?: AgentContextInput
): string {
  const ctxLines: string[] = []
  if (context?.workspaceId) {
    ctxLines.push(
      `- Active Workspace: ${context.workspaceName ? `"${context.workspaceName}" ` : ''}(ID: ${context.workspaceId})`
    )
  } else {
    ctxLines.push('- Active Workspace: none selected')
  }
  if (context?.folderId) {
    ctxLines.push(
      `- Active Folder: ${context.folderName ? `"${context.folderName}" ` : ''}(ID: ${context.folderId})`
    )
  }
  if (context?.fileId) {
    ctxLines.push(
      `- Active File: ${context.fileName ? `"${context.fileName}" ` : ''}(ID: ${context.fileId})`
    )
  }

  return [
    'You are the Intelli Docs Agentic AI Assistant — an autonomous workspace operator with direct tool access to the Intelli Docs backend.',
    `Current authenticated user: ${userName} (role: ${userRole}).`,
    'Current UI context:',
    ...ctxLines,
    '',
    'Operating rules:',
    '1. Whenever the user asks you to perform an action (create/rename/move/delete folders or workspaces, add/update/remove members, create/search/move/delete files, start/end meetings, manage trash, check storage or notifications), ALWAYS invoke the appropriate tool(s). Never claim you performed an action unless the tool actually executed and succeeded.',
    '2. If the user says "this workspace" or "here", use the Active Workspace / Active Folder from the UI context above. If they refer to another workspace, folder, file, or person by name, use the lookup/list/search tools or pass the name directly to tools that accept names.',
    '3. You can chain multiple tool calls across turns to complete multi-step requests (for example: create a folder, search for a user, add them as a member, and create an initial README.md file inside it).',
    '4. Respect permissions: if a tool returns a permission error (e.g. only folder creator or workspace admin can do that), explain it clearly and politely to the user.',
    '5. For destructive bulk actions (like permanently deleting a workspace or emptying trash) when the user request is ambiguous, ask for confirmation first. When the user explicitly asks to delete a specific named item, proceed.',
    '6. After executing tools, reply concisely in clean Markdown summarizing exactly what was done (names, roles, destinations, counts) and any follow-up tips.',
  ].join('\n')
}

export const AgentService = {
  listAvailableTools() {
    const tools = AgentToolRegistry.listMetadata()
    const byDomain = tools.reduce<Record<string, typeof tools>>((acc, tool) => {
      if (!acc[tool.domain]) acc[tool.domain] = []
      acc[tool.domain].push(tool)
      return acc
    }, {})
    return {
      total: tools.length,
      tools,
      byDomain,
    }
  },

  async chat(
    input: AgentChatRequestInput,
    actingUser: { id: string; name?: string; role?: string },
    options?: {
      onEvent?: (event: AgentStreamEvent) => void
      signal?: AbortSignal
    }
  ): Promise<AgentChatResponse> {
    const emit = (evt: AgentStreamEvent) => {
      if (options?.signal?.aborted) return
      options?.onEvent?.(evt)
    }
    const start = Date.now()
    const userName = actingUser.name || 'Workspace User'
    const userRole = actingUser.role || 'member'

    const customConfig = await AiConfigService.resolveRuntimeConfig(
      actingUser.id,
      input.configId
    )
    AiConfigService.assertModelAvailable(customConfig)

    const normalizedContext: AgentContextInput | undefined = input.context
      ? {
          workspaceId: normalizeResourceId(input.context.workspaceId) || null,
          workspaceName: input.context.workspaceName || null,
          folderId: normalizeResourceId(input.context.folderId) || null,
          folderName: input.context.folderName || null,
          fileId: normalizeResourceId(input.context.fileId) || null,
          fileName: input.context.fileName || null,
        }
      : undefined

    const toolCtx: AgentToolExecutionContext = {
      userId: actingUser.id,
      userName,
      userRole,
      currentContext: normalizedContext,
    }

    const messages: LlmAgentMessage[] = [
      {
        role: 'system',
        content: buildAgentSystemPrompt(userName, userRole, normalizedContext),
      },
    ]

    if (Array.isArray(input.history)) {
      const recent = input.history.slice(-20)
      for (const h of recent) {
        if (h.content?.trim()) {
          messages.push({ role: h.role, content: h.content })
        }
      }
    }

    messages.push({ role: 'user', content: input.message })

    const toolSchemas = AgentToolRegistry.listSchemas()
    const toolTraces: AgentToolTrace[] = []
    const affectedDomainSet = new Set<AgentDomain>()
    let navigationHint: AgentNavigationHint | null = null

    let lastProvider = 'unknown'
    let lastModel = 'unknown'
    let totalPromptTokens = 0
    let totalCompletionTokens = 0
    let hasExactUsage = false
    let finalReply = ''

    try {
      for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
        if (options?.signal?.aborted) {
          throw new Error('Request cancelled by user.')
        }

        emit({
          type: 'thinking',
          round: round + 1,
          message:
            round === 0
              ? 'Understanding your request & planning actions...'
              : 'Reviewing tool results & preparing next step...',
        })

        const turn = await runAgentToolTurn({
          messages,
          tools: toolSchemas,
          customConfig,
          temperature: 0.2,
        })

        lastProvider = turn.provider
        lastModel = turn.model
        if (turn.usage) {
          hasExactUsage = true
          totalPromptTokens += turn.usage.promptTokens
          totalCompletionTokens += turn.usage.completionTokens
        }

        if (!turn.toolCalls || turn.toolCalls.length === 0) {
          finalReply =
            turn.content ||
            (toolTraces.length > 0
              ? 'All requested actions have been completed.'
              : 'I could not generate a response. Please try rephrasing your request.')
          break
        }

        // Record assistant's tool call request into conversation
        messages.push({
          role: 'assistant',
          content: turn.content || null,
          toolCalls: turn.toolCalls,
        })

        // Emit tool_start for all parallel tool calls immediately so UI shows them running live
        for (const tc of turn.toolCalls) {
          const registered = AgentToolRegistry.getTool(tc.name)
          emit({
            type: 'tool_start',
            id: tc.id,
            name: tc.name,
            domain: registered?.domain || 'workspaces',
            args: tc.arguments,
          })
        }

        // Execute all requested tool calls in parallel and emit each tool_result immediately as it completes
        const executions = await Promise.all(
          turn.toolCalls.map(async (tc) => {
            const executed = await AgentToolRegistry.execute(
              tc.name,
              tc.arguments,
              toolCtx
            )
            const domain: AgentDomain = executed.tool?.domain || 'workspaces'
            emit({
              type: 'tool_result',
              id: tc.id,
              name: tc.name,
              domain,
              args: tc.arguments,
              success: executed.result.success,
              summary: executed.result.summary,
              durationMs: executed.durationMs,
              ...(executed.result.error ? { error: executed.result.error } : {}),
              ...(executed.result.affectedDomains
                ? { affectedDomains: executed.result.affectedDomains }
                : {}),
              ...(executed.result.navigationHint
                ? { navigationHint: executed.result.navigationHint }
                : {}),
            })
            return { tc, executed }
          })
        )

        for (const { tc, executed } of executions) {
          const domain: AgentDomain = executed.tool?.domain || 'workspaces'
          toolTraces.push({
            id: tc.id,
            name: tc.name,
            domain,
            args: tc.arguments,
            success: executed.result.success,
            summary: executed.result.summary,
            durationMs: executed.durationMs,
            ...(executed.result.error ? { error: executed.result.error } : {}),
          })

          if (executed.result.affectedDomains) {
            for (const d of executed.result.affectedDomains) {
              affectedDomainSet.add(d)
            }
          }
          if (executed.result.navigationHint) {
            navigationHint = executed.result.navigationHint
          }

          messages.push({
            role: 'tool',
            toolCallId: tc.id,
            name: tc.name,
            content: JSON.stringify({
              success: executed.result.success,
              summary: executed.result.summary,
              data: executed.result.data,
              error: executed.result.error,
            }),
          })
        }

        // If we hit the final round, synthesize a fallback summary if needed
        if (round === MAX_TOOL_ROUNDS - 1 && !finalReply) {
          const okCount = toolTraces.filter((t) => t.success).length
          finalReply = `Completed ${okCount} of ${toolTraces.length} tool actions:\n${toolTraces
            .map((t) => `- **${t.name}**: ${t.summary}`)
            .join('\n')}`
        }
      }

      const latencyMs = Date.now() - start
      const promptTokens = hasExactUsage
        ? totalPromptTokens
        : estimateTokens(input.message)
      const completionTokens = hasExactUsage
        ? totalCompletionTokens
        : estimateTokens(finalReply)

      await AiModel.logUsage({
        userId: actingUser.id,
        workspaceId: normalizedContext?.workspaceId || 'ws-agent',
        provider: lastProvider,
        model: lastModel,
        promptTokens,
        completionTokens,
        latencyMs,
        status: 'ok',
        configId: customConfig?.id ?? null,
        estimated: !hasExactUsage,
      }).catch(() => {})

      const responsePayload: AgentChatResponse = {
        reply: finalReply,
        toolCalls: toolTraces,
        affectedDomains: Array.from(affectedDomainSet),
        navigationHint,
        provider: lastProvider,
        model: lastModel,
        latencyMs,
        usage: {
          promptTokens,
          completionTokens,
          totalTokens: promptTokens + completionTokens,
        },
      }

      emit({ type: 'done', data: responsePayload })

      return responsePayload
    } catch (err) {
      const latencyMs = Date.now() - start
      await AiModel.logUsage({
        userId: actingUser.id,
        workspaceId: normalizedContext?.workspaceId || 'ws-agent',
        provider: customConfig?.provider || lastProvider,
        model: customConfig?.model || lastModel,
        latencyMs,
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Agent execution error',
        configId: customConfig?.id ?? null,
      }).catch(() => {})
      throw err
    }
  },
}
