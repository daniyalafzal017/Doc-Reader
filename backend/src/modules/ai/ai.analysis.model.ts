import { pool, query } from '../../config/database.js'
import type {
  AiAnalysisStatus,
  AiPipelineType,
  DocumentAiAnalysisDto,
  DocumentAiAnalysisRow,
  ExtractedTable,
  FrameInsight,
  PipelineExtractionResult,
} from './ai.types.js'

function parseJsonArray<T>(val: unknown): T[] {
  return Array.isArray(val) ? (val as T[]) : []
}

function parseJsonObject(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {}
}

export function toAnalysisDto(row: DocumentAiAnalysisRow): DocumentAiAnalysisDto {
  return {
    documentId: row.document_id,
    workspaceId: row.workspace_id,
    folderId: row.folder_id,
    pipelineType: (row.pipeline_type || 'document') as AiPipelineType,
    status: (row.status || 'pending') as AiAnalysisStatus,
    provider: row.provider,
    model: row.model,
    summary: row.summary || '',
    explanation: row.explanation || '',
    extractedText: row.extracted_text || '',
    ocrText: row.ocr_text || '',
    transcript: row.transcript || '',
    frameInsights: parseJsonArray<FrameInsight>(row.frame_insights),
    headings: parseJsonArray<string>(row.headings),
    tables: parseJsonArray<ExtractedTable>(row.tables),
    keyPoints: parseJsonArray<string>(row.key_points),
    entities: parseJsonArray<string>(row.entities),
    tags: parseJsonArray<string>(row.tags),
    metadata: parseJsonObject(row.metadata),
    chunksCount:
      typeof row.chunks_count === 'number' ? Number(row.chunks_count) : undefined,
    errorMessage: row.error_message,
    latencyMs: Number(row.latency_ms || 0),
    analyzedAt: row.analyzed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export interface ChunkSearchHit {
  chunkId: string
  documentId: string
  documentName: string
  folderId: string
  workspaceId: string
  chunkIndex: number
  content: string
  score: number
}

export const AiAnalysisModel = {
  async findByDocumentId(documentId: string): Promise<DocumentAiAnalysisDto | null> {
    const res = await query<DocumentAiAnalysisRow>(
      `SELECT a.*,
              (SELECT COUNT(*)::int FROM document_chunks c WHERE c.document_id = a.document_id) AS chunks_count
       FROM document_ai_analyses a
       WHERE a.document_id = $1
       LIMIT 1`,
      [documentId]
    )
    if (!res.rows[0]) return null
    return toAnalysisDto(res.rows[0])
  },

  async upsertStatus(input: {
    documentId: string
    workspaceId: string
    folderId: string
    pipelineType?: AiPipelineType
    status: AiAnalysisStatus
    errorMessage?: string | null
  }): Promise<DocumentAiAnalysisDto> {
    const res = await query<DocumentAiAnalysisRow>(
      `INSERT INTO document_ai_analyses (
         document_id, workspace_id, folder_id, pipeline_type, status, error_message, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (document_id) DO UPDATE
       SET pipeline_type = COALESCE($4, document_ai_analyses.pipeline_type),
           status = $5,
           error_message = $6,
           updated_at = NOW()
       RETURNING *`,
      [
        input.documentId,
        input.workspaceId,
        input.folderId,
        input.pipelineType || 'document',
        input.status,
        input.errorMessage ?? null,
      ]
    )
    return toAnalysisDto(res.rows[0])
  },

  async saveCompletedAnalysis(input: {
    documentId: string
    workspaceId: string
    folderId: string
    latencyMs: number
    result: PipelineExtractionResult
  }): Promise<DocumentAiAnalysisDto> {
    const r = input.result
    const res = await query<DocumentAiAnalysisRow>(
      `INSERT INTO document_ai_analyses (
         document_id, workspace_id, folder_id, pipeline_type, status,
         provider, model, summary, explanation, extracted_text, ocr_text, transcript,
         frame_insights, headings, tables, key_points, entities, tags, metadata,
         error_message, latency_ms, analyzed_at, updated_at
       )
       VALUES (
         $1, $2, $3, $4, 'completed',
         $5, $6, $7, $8, $9, $10, $11,
         $12::jsonb, $13::jsonb, $14::jsonb, $15::jsonb, $16::jsonb, $17::jsonb, $18::jsonb,
         NULL, $19, NOW(), NOW()
       )
       ON CONFLICT (document_id) DO UPDATE
       SET pipeline_type = EXCLUDED.pipeline_type,
           status = 'completed',
           provider = EXCLUDED.provider,
           model = EXCLUDED.model,
           summary = EXCLUDED.summary,
           explanation = EXCLUDED.explanation,
           extracted_text = EXCLUDED.extracted_text,
           ocr_text = EXCLUDED.ocr_text,
           transcript = EXCLUDED.transcript,
           frame_insights = EXCLUDED.frame_insights,
           headings = EXCLUDED.headings,
           tables = EXCLUDED.tables,
           key_points = EXCLUDED.key_points,
           entities = EXCLUDED.entities,
           tags = EXCLUDED.tags,
           metadata = EXCLUDED.metadata,
           error_message = NULL,
           latency_ms = EXCLUDED.latency_ms,
           analyzed_at = NOW(),
           updated_at = NOW()
       RETURNING *`,
      [
        input.documentId,
        input.workspaceId,
        input.folderId,
        r.pipelineType,
        r.provider,
        r.model,
        r.summary,
        r.explanation,
        r.extractedText,
        r.ocrText,
        r.transcript,
        JSON.stringify(r.frameInsights),
        JSON.stringify(r.headings),
        JSON.stringify(r.tables),
        JSON.stringify(r.keyPoints),
        JSON.stringify(r.entities),
        JSON.stringify(r.tags),
        JSON.stringify(r.metadata),
        Math.max(0, Math.round(input.latencyMs)),
      ]
    )
    return toAnalysisDto(res.rows[0])
  },

  async replaceDocumentChunks(
    documentId: string,
    workspaceId: string,
    folderId: string,
    chunks: Array<{
      chunkIndex: number
      content: string
      embedding?: number[] | null
      metadata?: Record<string, unknown>
    }>
  ): Promise<number> {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(`DELETE FROM document_chunks WHERE document_id = $1`, [documentId])

      for (const chunk of chunks) {
        const chunkId = `${documentId}:chk:${chunk.chunkIndex}`
        const vecLiteral =
          chunk.embedding && chunk.embedding.length === 768
            ? `[${chunk.embedding.map((n) => Number(n).toFixed(6)).join(',')}]`
            : null

        await client.query(
          `INSERT INTO document_chunks (
             id, document_id, workspace_id, folder_id, chunk_index, content, embedding, metadata
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7::vector, $8::jsonb)`,
          [
            chunkId,
            documentId,
            workspaceId,
            folderId,
            chunk.chunkIndex,
            chunk.content,
            vecLiteral,
            JSON.stringify(chunk.metadata || {}),
          ]
        )
      }

      await client.query('COMMIT')
      return chunks.length
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
  },

  async searchHybridChunks(params: {
    userId: string
    queryText: string
    queryEmbedding?: number[] | null
    documentId?: string
    documentIds?: string[]
    userIds?: string[]
    folderId?: string
    workspaceId?: string
    topK: number
  }): Promise<{ hits: ChunkSearchHit[]; mode: 'hybrid' | 'fulltext' | 'fallback' }> {
    const conditions: string[] = [
      'd.deleted_at IS NULL',
      '(f.creator_id = $1 OR EXISTS (SELECT 1 FROM folder_members fm WHERE fm.folder_id = f.id AND fm.user_id = $1))',
    ]
    const values: unknown[] = [params.userId]

    const effectiveDocIds = Array.from(
      new Set([
        ...(params.documentIds || []),
        ...(params.documentId ? [params.documentId] : []),
      ].filter(Boolean))
    )

    if (effectiveDocIds.length === 1) {
      values.push(effectiveDocIds[0])
      conditions.push(`c.document_id = $${values.length}`)
    } else if (effectiveDocIds.length > 1) {
      values.push(effectiveDocIds)
      conditions.push(`c.document_id = ANY($${values.length}::text[])`)
    }

    if (params.userIds && params.userIds.length > 0) {
      values.push(params.userIds)
      conditions.push(`d.author_id = ANY($${values.length}::text[])`)
    }

    if (params.folderId) {
      values.push(params.folderId)
      conditions.push(`c.folder_id = $${values.length}`)
    }
    if (params.workspaceId) {
      values.push(params.workspaceId)
      conditions.push(`c.workspace_id = $${values.length}`)
    }

    const whereClause = conditions.join(' AND ')
    const qIdx = values.push(params.queryText)
    const limitIdx = values.push(params.topK)

    if (params.queryEmbedding && params.queryEmbedding.length === 768) {
      const vecLiteral = `[${params.queryEmbedding.map((n) => Number(n).toFixed(6)).join(',')}]`
      const vecIdx = values.push(vecLiteral)

      const hybridSql = `
        SELECT
          c.id AS chunk_id,
          c.document_id,
          d.name AS document_name,
          c.folder_id,
          c.workspace_id,
          c.chunk_index,
          c.content,
          (
            COALESCE(1 - (c.embedding <=> $${vecIdx}::vector), 0) * 0.72 +
            LEAST(ts_rank_cd(c.content_tsv, websearch_to_tsquery('english', $${qIdx})), 1.0) * 0.28
          )::float8 AS score
        FROM document_chunks c
        JOIN documents d ON d.id = c.document_id
        JOIN folders f ON f.id = c.folder_id
        WHERE ${whereClause}
        ORDER BY score DESC, c.chunk_index ASC
        LIMIT $${limitIdx}
      `
      const res = await query<{
        chunk_id: string
        document_id: string
        document_name: string
        folder_id: string
        workspace_id: string
        chunk_index: number
        content: string
        score: number
      }>(hybridSql, values)

      if (res.rows.length > 0) {
        return {
          mode: 'hybrid',
          hits: res.rows.map((r) => ({
            chunkId: r.chunk_id,
            documentId: r.document_id,
            documentName: r.document_name,
            folderId: r.folder_id,
            workspaceId: r.workspace_id,
            chunkIndex: r.chunk_index,
            content: r.content,
            score: Number(r.score || 0),
          })),
        }
      }
    }

    // Full-text search fallback (without vector)
    const ftsValues = values.slice(0, limitIdx)
    const ftsSql = `
      SELECT
        c.id AS chunk_id,
        c.document_id,
        d.name AS document_name,
        c.folder_id,
        c.workspace_id,
        c.chunk_index,
        c.content,
        ts_rank_cd(c.content_tsv, websearch_to_tsquery('english', $${qIdx}))::float8 AS score
      FROM document_chunks c
      JOIN documents d ON d.id = c.document_id
      JOIN folders f ON f.id = c.folder_id
      WHERE ${whereClause}
        AND (
          c.content_tsv @@ websearch_to_tsquery('english', $${qIdx})
          OR c.content ILIKE '%' || $${qIdx} || '%'
        )
      ORDER BY score DESC, c.chunk_index ASC
      LIMIT $${limitIdx}
    `
    const ftsRes = await query<{
      chunk_id: string
      document_id: string
      document_name: string
      folder_id: string
      workspace_id: string
      chunk_index: number
      content: string
      score: number
    }>(ftsSql, ftsValues)

    if (ftsRes.rows.length > 0) {
      return {
        mode: 'fulltext',
        hits: ftsRes.rows.map((r) => ({
          chunkId: r.chunk_id,
          documentId: r.document_id,
          documentName: r.document_name,
          folderId: r.folder_id,
          workspaceId: r.workspace_id,
          chunkIndex: r.chunk_index,
          content: r.content,
          score: Number(r.score || 0),
        })),
      }
    }

    // Broad summary fallback: return top ordered chunks within the permitted scope
    const baseValues = values.slice(0, qIdx - 1)
    const fbLimitIdx = baseValues.push(params.topK)
    const fbSql = `
      SELECT
        c.id AS chunk_id,
        c.document_id,
        d.name AS document_name,
        c.folder_id,
        c.workspace_id,
        c.chunk_index,
        c.content,
        0.5::float8 AS score
      FROM document_chunks c
      JOIN documents d ON d.id = c.document_id
      JOIN folders f ON f.id = c.folder_id
      WHERE ${whereClause}
      ORDER BY d.updated_at DESC, c.chunk_index ASC
      LIMIT $${fbLimitIdx}
    `
    const fbRes = await query<{
      chunk_id: string
      document_id: string
      document_name: string
      folder_id: string
      workspace_id: string
      chunk_index: number
      content: string
      score: number
    }>(fbSql, baseValues)

    return {
      mode: 'fallback',
      hits: fbRes.rows.map((r) => ({
        chunkId: r.chunk_id,
        documentId: r.document_id,
        documentName: r.document_name,
        folderId: r.folder_id,
        workspaceId: r.workspace_id,
        chunkIndex: r.chunk_index,
        content: r.content,
        score: Number(r.score || 0),
      })),
    }
  },

  async getFolderRagContext(folderId: string): Promise<{
    folderName: string
    folderDescription: string
    files: Array<{
      id: string
      name: string
      fileCategory: string
      status: string
      summary: string
      authorId: string | null
      authorName: string | null
    }>
    members: Array<{
      userId: string
      name: string
      email: string
      role: string
    }>
  } | null> {
    const folderRes = await query<{
      name: string
      description: string | null
    }>(`SELECT name, description FROM folders WHERE id = $1 LIMIT 1`, [folderId])
    if (!folderRes.rows[0]) return null

    const [filesRes, membersRes] = await Promise.all([
      query<{
        id: string
        name: string
        file_category: string
        status: string
        summary: string | null
        author_id: string | null
        author_name: string | null
      }>(
        `SELECT d.id, d.name, d.file_category, d.status, d.summary, d.author_id, up.name AS author_name
         FROM documents d
         LEFT JOIN user_profiles up ON up.id = d.author_id
         WHERE d.folder_id = $1 AND d.deleted_at IS NULL
         ORDER BY d.updated_at DESC
         LIMIT 50`,
        [folderId]
      ),
      query<{
        user_id: string
        name: string | null
        email: string | null
        role: string
      }>(
        `SELECT fm.user_id, up.name, up.email, fm.role
         FROM folder_members fm
         LEFT JOIN user_profiles up ON up.id = fm.user_id
         WHERE fm.folder_id = $1
         ORDER BY fm.added_at ASC`,
        [folderId]
      ),
    ])

    return {
      folderName: folderRes.rows[0].name,
      folderDescription: folderRes.rows[0].description || '',
      files: filesRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
        fileCategory: r.file_category,
        status: r.status,
        summary: r.summary || '',
        authorId: r.author_id,
        authorName: r.author_name,
      })),
      members: membersRes.rows.map((m) => ({
        userId: m.user_id,
        name: m.name || m.email || m.user_id,
        email: m.email || '',
        role: m.role,
      })),
    }
  },

  async getBoundUsersMeta(
    userIds: string[]
  ): Promise<Array<{ id: string; name: string; avatar?: string }>> {
    if (userIds.length === 0) return []
    const res = await query<{ id: string; name: string; email: string; avatar: string | null }>(
      `SELECT id, name, email, avatar FROM user_profiles WHERE id = ANY($1::text[])`,
      [userIds]
    )
    return res.rows.map((r) => ({
      id: r.id,
      name: r.name || r.email || r.id,
      avatar: r.avatar || undefined,
    }))
  },
}
