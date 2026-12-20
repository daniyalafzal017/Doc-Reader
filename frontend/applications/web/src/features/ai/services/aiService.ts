import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS, withPagination } from '../../../api/endpoints'
import type { PaginatedResponse } from '../../../types/models'
import type {
  AiChatMessage,
  AiChatSession,
  AiProviderId,
  DocumentAiAnalysis,
  RagQueryPayload,
  RagQueryResponse,
} from '../types'

export const aiService = {
  getModels: async () => {
    return apiClient.get<Record<string, unknown>>(API_ENDPOINTS.AI.MODELS)
  },

  getDocumentAnalysis: async (fileId: string): Promise<DocumentAiAnalysis> => {
    return apiClient.get<DocumentAiAnalysis>(API_ENDPOINTS.AI.DOCUMENT_ANALYSIS(fileId))
  },

  analyzeDocument: async (
    fileId: string,
    payload: { force?: boolean; provider?: AiProviderId } = {}
  ): Promise<DocumentAiAnalysis> => {
    return apiClient.post<DocumentAiAnalysis, { force?: boolean; provider?: AiProviderId }>(
      API_ENDPOINTS.AI.ANALYZE_DOCUMENT(fileId),
      payload
    )
  },

  translateDocumentSummary: async (
    fileId: string,
    language: string
  ): Promise<{
    documentId: string
    language: string
    dir: 'rtl' | 'ltr'
    summary: string
    explanation: string
    keyPoints: string[]
    provider: string
    model: string
    cached: boolean
  }> => {
    return apiClient.post<
      {
        documentId: string
        language: string
        dir: 'rtl' | 'ltr'
        summary: string
        explanation: string
        keyPoints: string[]
        provider: string
        model: string
        cached: boolean
      },
      { language: string }
    >(API_ENDPOINTS.AI.TRANSLATE_DOCUMENT_SUMMARY(fileId), { language })
  },

  queryRag: async (payload: RagQueryPayload): Promise<RagQueryResponse> => {
    return apiClient.post<RagQueryResponse, RagQueryPayload>(
      API_ENDPOINTS.AI.RAG_QUERY,
      payload
    )
  },

  listChatSessions: async (
    folderId: string
  ): Promise<PaginatedResponse<AiChatSession>> => {
    return apiClient.get<PaginatedResponse<AiChatSession>>(
      withPagination(`${API_ENDPOINTS.AI.CHATS}?folderId=${encodeURIComponent(folderId)}`, {
        page: 1,
        limit: 40,
      })
    )
  },

  createChatSession: async (payload: {
    folderId: string
    workspaceId?: string
    title?: string
  }): Promise<AiChatSession> => {
    return apiClient.post<
      AiChatSession,
      { folderId: string; workspaceId?: string; title?: string }
    >(API_ENDPOINTS.AI.CHATS, payload)
  },

  getChatMessages: async (
    sessionId: string
  ): Promise<{ session: AiChatSession } & PaginatedResponse<AiChatMessage>> => {
    return apiClient.get<{ session: AiChatSession } & PaginatedResponse<AiChatMessage>>(
      API_ENDPOINTS.AI.CHAT_MESSAGES(sessionId)
    )
  },

  deleteChatSession: async (
    sessionId: string
  ): Promise<{ success: boolean; id: string }> => {
    return apiClient.delete<{ success: boolean; id: string }>(
      API_ENDPOINTS.AI.DELETE_CHAT(sessionId)
    )
  },
}
