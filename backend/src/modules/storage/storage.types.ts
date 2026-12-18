export interface StorageCategoryBreakdown {
  label: string
  sizeBytes: number
  sizeFormatted: string
  color: string
  percentage: number
}

export interface StorageMetricsDto {
  usedBytes: number
  usedFormatted: string
  quotaBytes: number
  quotaFormatted: string
  availableBytes: number
  availableFormatted: string
  percentageUsed: number
  docsCount: number
  vectorsCount: number
  rawFilesCount: number
  trashBytes: number
  bucket: string
  breakdown: StorageCategoryBreakdown[]
}
