export interface StorageCategoryBreakdown {
  label: string
  sizeBytes: number
  sizeFormatted: string
  color: string
  percentage: number
}

export interface StorageMetrics {
  usedBytes: number
  usedFormatted: string
  quotaBytes: number
  quotaFormatted: string
  availableBytes: number
  availableFormatted: string
  percentageUsed: number
  breakdown: StorageCategoryBreakdown[]
  docsCount: number
  vectorsCount: number
  rawFilesCount: number
  trashBytes: number
  bucket?: string
}
