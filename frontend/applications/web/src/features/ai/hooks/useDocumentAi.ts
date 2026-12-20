import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { queryKeys } from '../../../config/queryKeys'
import { aiService } from '../services/aiService'
import type { AiProviderId, RagQueryPayload } from '../types'

export const useDocumentAiAnalysis = (fileId?: string) => {
  const { isAuthenticated } = useAuthStore()

  return useQuery({
    queryKey: queryKeys.ai.analysis(fileId),
    queryFn: () => aiService.getDocumentAnalysis(fileId!),
    enabled: isAuthenticated && Boolean(fileId),
    retry: false,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status === 'processing' || status === 'pending' ? 3000 : false
    },
  })
}

export const useTranslatedDocumentSummary = (
  fileId?: string,
  language?: string,
  enabled = true
) => {
  const { isAuthenticated } = useAuthStore()
  const cleanLang = (language || '').trim()

  return useQuery({
    queryKey: ['ai', 'analysis-translation', fileId || '', cleanLang] as const,
    queryFn: () => aiService.translateDocumentSummary(fileId!, cleanLang),
    enabled: isAuthenticated && Boolean(fileId) && Boolean(cleanLang) && enabled,
    staleTime: Infinity,
    retry: false,
  })
}

export const useAnalyzeDocument = (fileId?: string, folderId?: string) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: { force?: boolean; provider?: AiProviderId } = {}) => {
      if (!fileId) throw new Error('No file selected for AI analysis')
      return aiService.analyzeDocument(fileId, payload)
    },
    onSuccess: (data) => {
      if (fileId) {
        queryClient.setQueryData(queryKeys.ai.analysis(fileId), data)
        queryClient.invalidateQueries({ queryKey: queryKeys.ai.analysis(fileId) })
        queryClient.invalidateQueries({ queryKey: queryKeys.documents.detail(fileId) })
      }
      if (folderId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.folders.docsAll(folderId) })
      }
    },
  })
}

export const useFolderChatSessions = (folderId?: string) => {
  const { isAuthenticated, user } = useAuthStore()

  return useQuery({
    queryKey: queryKeys.ai.chats(folderId, user?.id),
    queryFn: () => aiService.listChatSessions(folderId!),
    enabled: isAuthenticated && Boolean(folderId),
  })
}

export const useChatMessages = (sessionId?: string | null) => {
  const { isAuthenticated, user } = useAuthStore()

  return useQuery({
    queryKey: queryKeys.ai.chatMessages(sessionId || '', user?.id),
    queryFn: () => aiService.getChatMessages(sessionId!),
    enabled: isAuthenticated && Boolean(sessionId),
  })
}

export const useDeleteChatSession = (folderId?: string) => {
  const queryClient = useQueryClient()
  const { user } = useAuthStore()

  return useMutation({
    mutationFn: (sessionId: string) => aiService.deleteChatSession(sessionId),
    onSuccess: (_, sessionId) => {
      queryClient.removeQueries({
        queryKey: queryKeys.ai.chatMessages(sessionId, user?.id),
      })
      if (folderId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.ai.chats(folderId, user?.id),
        })
      }
    },
  })
}

export const useRagQuery = () => {
  const queryClient = useQueryClient()
  const { user } = useAuthStore()

  return useMutation({
    mutationFn: (payload: RagQueryPayload) => aiService.queryRag(payload),
    onSuccess: (data, variables) => {
      if (variables.folderId) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.ai.chats(variables.folderId, user?.id),
        })
      }
      const sid = data.sessionId || variables.sessionId
      if (sid) {
        queryClient.invalidateQueries({
          queryKey: queryKeys.ai.chatMessages(sid, user?.id),
        })
      }
    },
  })
}
