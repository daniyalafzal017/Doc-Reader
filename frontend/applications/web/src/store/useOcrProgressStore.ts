import { create } from 'zustand'
import type { OcrProgressEvent } from '../features/ai/types'

interface OcrProgressState {
  progressByDocId: Record<string, OcrProgressEvent>
  setProgress: (evt: OcrProgressEvent) => void
  clearProgress: (documentId: string) => void
}

export const useOcrProgressStore = create<OcrProgressState>((set) => ({
  progressByDocId: {},

  setProgress: (evt) =>
    set((state) => ({
      progressByDocId: {
        ...state.progressByDocId,
        [evt.documentId]: evt,
      },
    })),

  clearProgress: (documentId) =>
    set((state) => {
      if (!(documentId in state.progressByDocId)) return state
      const next = { ...state.progressByDocId }
      delete next[documentId]
      return { progressByDocId: next }
    }),
}))
