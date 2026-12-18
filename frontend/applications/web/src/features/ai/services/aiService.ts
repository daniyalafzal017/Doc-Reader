import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type {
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

  queryRag: async (payload: RagQueryPayload): Promise<RagQueryResponse> => {
    return apiClient.post<RagQueryResponse, RagQueryPayload>(
      API_ENDPOINTS.AI.RAG_QUERY,
      payload
    )
  },
}
