import { query } from '../../config/database.js'
import type {
  UpdateWorkspaceSettingsInput,
  WorkspaceSettingsDto,
} from './settings.types.js'

interface SettingsRow {
  id: string
  name: string
  plan: string
  retrieval_model: string
  chunk_size: number
  two_factor_enforced: boolean
}

function mapRow(ws: SettingsRow): WorkspaceSettingsDto {
  return {
    id: ws.id,
    name: ws.name,
    plan: ws.plan,
    retrievalModel: ws.retrieval_model,
    chunkSize: ws.chunk_size,
    twoFactorEnforced: ws.two_factor_enforced,
  }
}

export const SettingsModel = {
  async findByWorkspaceId(workspaceId: string): Promise<WorkspaceSettingsDto | null> {
    const res = await query<SettingsRow>(
      `SELECT id, name, plan, retrieval_model, chunk_size, two_factor_enforced
       FROM workspaces WHERE id = $1 LIMIT 1`,
      [workspaceId]
    )
    return res.rows[0] ? mapRow(res.rows[0]) : null
  },

  async updateWorkspaceSettings(
    workspaceId: string,
    input: UpdateWorkspaceSettingsInput
  ): Promise<WorkspaceSettingsDto | null> {
    const res = await query<SettingsRow>(
      `UPDATE workspaces
       SET name = COALESCE($2, name),
           retrieval_model = COALESCE($3, retrieval_model),
           chunk_size = COALESCE($4, chunk_size),
           two_factor_enforced = COALESCE($5, two_factor_enforced),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, plan, retrieval_model, chunk_size, two_factor_enforced`,
      [
        workspaceId,
        input.name ?? null,
        input.retrievalModel ?? null,
        input.chunkSize ?? null,
        input.twoFactorEnforced ?? null,
      ]
    )
    return res.rows[0] ? mapRow(res.rows[0]) : null
  },
}
