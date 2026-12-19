import type { AgentToolMetadata } from '../agent.types.js'
import { fileTools } from './file.tools.js'
import { folderTools } from './folder.tools.js'
import { meetingTools } from './meeting.tools.js'
import {
  toLlmToolSchema,
  type AgentToolExecutionContext,
  type AgentToolExecutionResult,
  type AgentToolHandler,
} from './tool.types.js'
import { trashTools } from './trash.tools.js'
import { userAndSystemTools } from './user.tools.js'
import { workspaceTools } from './workspace.tools.js'

/**
 * Unified Agent Tool Registry combining all separate domain tool-calling services.
 */
export const ALL_AGENT_TOOLS: AgentToolHandler[] = [
  ...workspaceTools,
  ...folderTools,
  ...fileTools,
  ...meetingTools,
  ...trashTools,
  ...userAndSystemTools,
]

const TOOL_MAP = new Map<string, AgentToolHandler>(
  ALL_AGENT_TOOLS.map((tool) => [tool.name, tool])
)

export const AgentToolRegistry = {
  listSchemas() {
    return ALL_AGENT_TOOLS.map(toLlmToolSchema)
  },

  listMetadata(): AgentToolMetadata[] {
    return ALL_AGENT_TOOLS.map((t) => ({
      name: t.name,
      domain: t.domain,
      description: t.description,
    }))
  },

  getTool(name: string): AgentToolHandler | undefined {
    return TOOL_MAP.get(name)
  },

  async execute(
    name: string,
    args: Record<string, unknown>,
    ctx: AgentToolExecutionContext
  ): Promise<{
    tool: AgentToolHandler | null
    result: AgentToolExecutionResult
    durationMs: number
  }> {
    const start = Date.now()
    const tool = TOOL_MAP.get(name)
    if (!tool) {
      return {
        tool: null,
        durationMs: Date.now() - start,
        result: {
          success: false,
          summary: `Unknown tool "${name}".`,
          error: `Tool "${name}" is not registered.`,
        },
      }
    }

    try {
      const result = await tool.execute(args || {}, ctx)
      return {
        tool,
        result,
        durationMs: Date.now() - start,
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Tool execution failed unexpectedly.'
      return {
        tool,
        durationMs: Date.now() - start,
        result: {
          success: false,
          summary: `Failed: ${message}`,
          error: message,
        },
      }
    }
  },
}
