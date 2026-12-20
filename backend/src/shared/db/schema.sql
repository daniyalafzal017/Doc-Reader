-- ==============================================================================
-- Intelli Docs - Lakebase Postgres Schema (public schema)
-- Note: Managed Better Auth manages the `neon_auth` schema automatically.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS user_profiles (
  id TEXT PRIMARY KEY,
  neon_auth_user_id TEXT UNIQUE,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  avatar TEXT,
  designation TEXT,
  department TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  owner_id TEXT,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT DEFAULT '',
  plan TEXT NOT NULL DEFAULT 'Enterprise Tenant',
  icon_name TEXT NOT NULL DEFAULT 'Layers',
  color_index INT NOT NULL DEFAULT 0,
  storage_quota_bytes BIGINT NOT NULL DEFAULT 53687091200,
  storage_used_bytes BIGINT NOT NULL DEFAULT 0,
  retrieval_model TEXT NOT NULL DEFAULT 'gemini-3-flash',
  chunk_size INT NOT NULL DEFAULT 512,
  two_factor_enforced BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS icon_name TEXT NOT NULL DEFAULT 'Layers';
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS color_index INT NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS workspace_members (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  workspace_role TEXT NOT NULL DEFAULT 'member',
  status TEXT NOT NULL DEFAULT 'active',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE IF NOT EXISTS folders (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  creator_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS folder_members (
  folder_id TEXT NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'viewer',
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (folder_id, user_id)
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  folder_id TEXT NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  extension TEXT NOT NULL,
  file_category TEXT NOT NULL DEFAULT 'other',
  size_bytes BIGINT NOT NULL DEFAULT 0,
  mime_type TEXT,
  storage_bucket TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ready',
  summary TEXT DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  author_id TEXT,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_category TEXT NOT NULL DEFAULT 'other';

CREATE TABLE IF NOT EXISTS meetings (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  room_uri TEXT NOT NULL,
  is_live BOOLEAN NOT NULL DEFAULT TRUE,
  host_id TEXT,
  participants_count INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id SERIAL PRIMARY KEY,
  user_id TEXT,
  workspace_id TEXT,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_tokens INT NOT NULL DEFAULT 0,
  completion_tokens INT NOT NULL DEFAULT 0,
  latency_ms INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Covering indexes for fast query execution
CREATE INDEX IF NOT EXISTS idx_workspace_members_user ON workspace_members(user_id);
CREATE INDEX IF NOT EXISTS idx_folder_members_user ON folder_members(user_id);
CREATE INDEX IF NOT EXISTS idx_folders_workspace ON folders(workspace_id);
CREATE INDEX IF NOT EXISTS idx_documents_folder_deleted ON documents(folder_id, deleted_at);
CREATE INDEX IF NOT EXISTS idx_documents_workspace_deleted ON documents(workspace_id, deleted_at);
CREATE INDEX IF NOT EXISTS idx_documents_extension ON documents(extension);
CREATE INDEX IF NOT EXISTS idx_ai_usage_created ON ai_usage_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  recipient_user_id TEXT NOT NULL,
  actor_user_id TEXT,
  actor_name TEXT,
  workspace_id TEXT,
  folder_id TEXT,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  event_type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_created
  ON notifications(recipient_user_id, is_read, created_at DESC);

ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS location TEXT NOT NULL DEFAULT '';
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS cover_image TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS avatar_storage_key TEXT;
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS cover_storage_key TEXT;

ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS avatar TEXT;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS avatar_storage_key TEXT;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS cover_image TEXT;
ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS cover_storage_key TEXT;

ALTER TABLE folders ADD COLUMN IF NOT EXISTS avatar TEXT;
ALTER TABLE folders ADD COLUMN IF NOT EXISTS avatar_storage_key TEXT;
ALTER TABLE folders ADD COLUMN IF NOT EXISTS cover_image TEXT;
ALTER TABLE folders ADD COLUMN IF NOT EXISTS cover_storage_key TEXT;

-- ==============================================================================
-- AI Document Analyses & LangChain Hybrid Vector + Full-Text RAG Chunks
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS document_ai_analyses (
  document_id TEXT PRIMARY KEY REFERENCES documents(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  folder_id TEXT NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
  pipeline_type TEXT NOT NULL DEFAULT 'document',
  status TEXT NOT NULL DEFAULT 'pending',
  provider TEXT,
  model TEXT,
  summary TEXT NOT NULL DEFAULT '',
  explanation TEXT NOT NULL DEFAULT '',
  extracted_text TEXT NOT NULL DEFAULT '',
  ocr_text TEXT NOT NULL DEFAULT '',
  transcript TEXT NOT NULL DEFAULT '',
  frame_insights JSONB NOT NULL DEFAULT '[]'::jsonb,
  headings JSONB NOT NULL DEFAULT '[]'::jsonb,
  tables JSONB NOT NULL DEFAULT '[]'::jsonb,
  key_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  entities JSONB NOT NULL DEFAULT '[]'::jsonb,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  latency_ms INT NOT NULL DEFAULT 0,
  analyzed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS document_chunks (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  folder_id TEXT NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
  chunk_index INT NOT NULL,
  content TEXT NOT NULL,
  content_tsv TSVECTOR GENERATED ALWAYS AS (to_tsvector('english', coalesce(content, ''))) STORED,
  embedding vector(768),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_document_ai_analyses_folder
  ON document_ai_analyses(folder_id, status);
CREATE INDEX IF NOT EXISTS idx_document_ai_analyses_workspace
  ON document_ai_analyses(workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_document_chunks_doc
  ON document_chunks(document_id, chunk_index);
CREATE INDEX IF NOT EXISTS idx_document_chunks_folder
  ON document_chunks(folder_id);
CREATE INDEX IF NOT EXISTS idx_document_chunks_workspace
  ON document_chunks(workspace_id);
CREATE INDEX IF NOT EXISTS idx_document_chunks_tsv
  ON document_chunks USING GIN (content_tsv);
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding
  ON document_chunks USING hnsw (embedding vector_cosine_ops);

-- ==============================================================================
-- Persisted AI Folder RAG Chat Sessions & Messages
-- ==============================================================================

CREATE TABLE IF NOT EXISTS ai_chat_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  folder_id TEXT NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'New chat',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_chat_messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES ai_chat_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  attached_files JSONB NOT NULL DEFAULT '[]'::jsonb,
  attached_users JSONB NOT NULL DEFAULT '[]'::jsonb,
  provider TEXT,
  model TEXT,
  latency_ms INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_chat_sessions_user_folder
  ON ai_chat_sessions(user_id, folder_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_chat_messages_session_created
  ON ai_chat_messages(session_id, created_at ASC);

ALTER TABLE ai_chat_messages
  ADD COLUMN IF NOT EXISTS citations JSONB NOT NULL DEFAULT '[]'::jsonb;

-- ==============================================================================
-- User-Managed AI Model & API Key Configurations (BYOK Free / Paid Models)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS user_ai_models (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  provider TEXT NOT NULL,
  model_name TEXT NOT NULL,
  api_key_encrypted TEXT NOT NULL,
  api_key_hint TEXT NOT NULL DEFAULT '',
  base_url TEXT NOT NULL DEFAULT '',
  tier TEXT NOT NULL DEFAULT 'free',
  supports_vision BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  last_tested_at TIMESTAMPTZ,
  last_test_status TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_ai_models_user
  ON user_ai_models(user_id, is_active DESC, created_at DESC);

-- Per-user token usage tracking (built-in + BYOK models)
ALTER TABLE ai_usage_logs ADD COLUMN IF NOT EXISTS config_id TEXT;
ALTER TABLE ai_usage_logs ADD COLUMN IF NOT EXISTS is_estimated BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS idx_ai_usage_user_created
  ON ai_usage_logs(user_id, created_at DESC);

-- ==============================================================================
-- LiveKit Meetings: Participants, Multilingual Transcripts & AI Summaries
-- ==============================================================================

ALTER TABLE meetings ADD COLUMN IF NOT EXISTS livekit_room_name TEXT;
ALTER TABLE meetings ADD COLUMN IF NOT EXISTS transcript TEXT;
ALTER TABLE meetings ADD COLUMN IF NOT EXISTS detected_language TEXT;
ALTER TABLE meetings ADD COLUMN IF NOT EXISTS summary_markdown TEXT;
ALTER TABLE meetings ADD COLUMN IF NOT EXISTS summary_data JSONB;
ALTER TABLE meetings ADD COLUMN IF NOT EXISTS summary_status TEXT NOT NULL DEFAULT 'idle';
ALTER TABLE meetings ADD COLUMN IF NOT EXISTS audio_storage_key TEXT;
ALTER TABLE meetings ADD COLUMN IF NOT EXISTS summary_updated_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS meeting_participants (
  meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'participant',
  invited_by TEXT,
  joined_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (meeting_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_meeting_participants_user
  ON meeting_participants(user_id, created_at DESC);

ALTER TABLE meeting_participants ADD COLUMN IF NOT EXISTS kicked_until TIMESTAMPTZ;

-- Dedicated table for meeting audio recordings + AI summaries.
-- Access is limited to people who actually attended the meeting (see meeting_participants.joined_at).
CREATE TABLE IF NOT EXISTS meeting_recordings (
  id TEXT PRIMARY KEY,
  meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
  workspace_id TEXT NOT NULL,
  recorded_by TEXT,
  storage_bucket TEXT,
  storage_key TEXT,
  mime_type TEXT NOT NULL DEFAULT 'audio/webm',
  size_bytes BIGINT NOT NULL DEFAULT 0,
  duration_seconds INT NOT NULL DEFAULT 0,
  transcript TEXT,
  detected_language TEXT,
  summary_markdown TEXT,
  summary_data JSONB,
  status TEXT NOT NULL DEFAULT 'processing',
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meeting_recordings_meeting
  ON meeting_recordings(meeting_id, created_at DESC);
