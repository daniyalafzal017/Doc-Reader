export interface WorkspaceSettings {
  id: string
  name: string
  plan: string
  retrievalModel: string
  chunkSize: number
  twoFactorEnforced: boolean
}

export interface UpdateSettingsPayload {
  name: string
  retrievalModel: string
  chunkSize: number
  twoFactorEnforced?: boolean
}
