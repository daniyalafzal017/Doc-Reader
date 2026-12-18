export interface WorkspaceSettingsDto {
  id: string
  name: string
  plan: string
  retrievalModel: string
  chunkSize: number
  twoFactorEnforced: boolean
}

export interface UpdateWorkspaceSettingsInput {
  name?: string
  retrievalModel?: string
  chunkSize?: number
  twoFactorEnforced?: boolean
}
