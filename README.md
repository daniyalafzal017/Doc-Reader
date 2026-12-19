# Intelli Docs

**Intelli Docs** is an AI-powered Enterprise Knowledge Base and Workspace Platform built with a unified React/Vite frontend (`http://localhost:5173`), a **Modular Monolith Node.js + TypeScript + Express** backend (`http://localhost:8000`), and **Neon** cloud backend primitives (Lakebase Postgres, Managed Better Auth, S3-compatible Object Storage, and AI Gateway).

---

## Core User Flow

1. **Sign Up / Login (`role = 'user'`)**: Users register or sign in via Neon Managed Auth and automatically receive a personal workspace and private `Only Me` folder.
2. **Multiple Workspaces**: Users can create and belong to multiple workspaces (`/api/workspaces`).
3. **Multiple Folders per Workspace**: Each workspace supports multiple public or private folders (`/api/workspaces/:workspaceId/folders`).
4. **Multiple Users per Folder with Roles**: Each folder supports multiple members with granular folder roles (`/api/folders/:folderId/members`): `creator`, `contributor`, `editor`, and `viewer`.
5. **Files of All Types**: Upload images, videos, audio, PDFs, Office documents, archives, code, and plain text (`/api/documents/upload` or `/api/files/upload`) stored in Neon Object Storage (`uploads` bucket) with metadata indexed in Lakebase Postgres.
6. **Fast Response Optimization**: HTTP gzip/brotli `compression`, `X-Response-Time` telemetry, batched SQL queries with covering indexes, and Redis caching with automatic in-memory TTL fallback.

---

## Project Structure

```text
Doc-Reader/
├── package.json                    # Root scripts: dev:backend, dev:frontend, build, db:migrate, db:seed
├── neon.ts                         # Neon Infrastructure-as-Code config (auth, aiGateway, buckets)
├── .env.local                      # Pulled Neon secrets (git-ignored)
├── .env.example                    # Root environment template
├── AGENTS.md                       # Architecture & AI coding agent rules
│
├── backend/                        # Modular Monolith Node.js + Express Backend (Port 8000)
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   └── src/
│       ├── config/                 # database.ts, environment.ts, redis.ts, storage.ts, auth.ts, ai.ts
│       ├── modules/                # Separated domain modules (*model, *controller, *service, *routes, *validation, *types)
│       │   ├── auth/               # Neon Auth signup/login/session + starter workspace provisioning
│       │   ├── users/              # User profiles & directory search
│       │   ├── workspaces/         # Multi-workspace CRUD & workspace members
│       │   ├── folders/            # Multi-folder CRUD & folder member roles (creator|contributor|editor|viewer)
│       │   ├── files/              # All-file-type uploads, search, presigned URLs, soft/hard delete
│       │   ├── storage/            # Workspace & global storage metrics
│       │   ├── ai/                 # Neon AI Gateway + free LLM providers
│       │   ├── meetings/           # Collaboration sessions
│       │   ├── trash/              # Soft-deleted items restore & purge
│       │   ├── settings/           # Workspace retrieval & security config
│       │   ├── admin/              # Admin cluster overview metrics
│       │   └── health/             # /api/health & /api/health/services
│       ├── middlewares/            # auth.middleware.ts, error.middleware.ts, validate.middleware.ts, upload.middleware.ts
│       ├── utils/                  # asyncHandler.ts, fileTypes.ts, formatBytes.ts, response.ts
│       ├── shared/                 # constants/roles.ts, types/common.types.ts, db/{schema.sql,migrate.ts,seed.ts}
│       ├── app.ts                  # Express app, compression, CORS, and module route mounts
│       └── server.ts               # HTTP server bootstrap & graceful shutdown
│
└── frontend/                       # pnpm workspace monorepo
    ├── package.json
    ├── packages/library/           # Shared UI library (@packages/library)
    └── applications/web/           # Unified User & Admin React App (Port 5173)
```

---

## Local Development Quick Start

### 1. Prerequisites
- **Node.js** `20+`
- **pnpm** `10+` (for the `frontend/` workspace)
- **Neon CLI** (`npm i -g neon@latest`)

### 2. Provision Neon & Pull Environment Variables
```bash
neon login
neon init -y --org-id org-steep-hill-50880707 --project-id orange-scene-55966192 --branch production --services postgres,auth,ai-gateway,object-storage
neon deploy
```

### 3. Install Dependencies
```bash
npm --prefix backend install
pnpm --dir frontend install
```

### 4. Migrate & Seed Neon Lakebase Postgres
```bash
npm run db:migrate
npm run db:seed
```

### 5. Build & Run Locally
```bash
npm run build

# Terminal 1: Start Modular Monolith Backend (http://localhost:8000)
npm run dev:backend

# Terminal 2: Start Unified Frontend (http://localhost:5173)
npm run dev:frontend
```

Verify all services at `http://localhost:8000/api/health/services`.

---

## Connecting pgAdmin 4 Locally to Neon Lakebase Postgres

1. Open `.env.local` in the project root and copy the **`DATABASE_URL_UNPOOLED`** value (direct hostname *without* `-pooler`).
2. Open **pgAdmin 4** → right-click **Servers** → **Register** → **Server...**
3. **General** tab: Name = `Intelli Docs (Neon)`.
4. **Connection** tab:
   - **Host name/address**: host from `DATABASE_URL_UNPOOLED`
   - **Port**: `5432`
   - **Maintenance database**: `neondb`
   - **Username & Password**: from `DATABASE_URL_UNPOOLED`
5. **Parameters** tab: Set **SSL mode** (`sslmode`) to **`Require`**.
6. Click **Save** and browse **`neondb` → Schemas**:
   - **`public`**: `user_profiles`, `workspaces`, `workspace_members`, `folders`, `folder_members`, `documents`, `meetings`, `ai_usage_logs`.
   - **`neon_auth`**: Neon Managed Better Auth tables (`user`, `session`, `account`, `jwks`, etc.).

---

## Multi-Environment Setup (`development` / `staging` / `production`)

Both backend and frontend support isolated environment configurations without requiring extra shell tools on Windows, macOS, or Linux.

### Backend Environment Resolution
Pass `--env=<development|staging|production>` (or set `APP_ENV` / `NODE_ENV`). Env files are loaded in precedence order (first file defining a variable wins):
1. `backend/.env.<APP_ENV>.local` → `backend/.env.<APP_ENV>` → `backend/.env.local` → `backend/.env`
2. `.env.<APP_ENV>.local` → `.env.<APP_ENV>` → `.env.local` → `.env`

Templates are provided in `backend/.env.development.example`, `backend/.env.staging.example`, and `backend/.env.production.example`. Key environment settings include `CORS_ORIGINS`, `LOG_FORMAT`, `MAX_UPLOAD_MB`, `RAG_TOP_K_FOLDER`, and `RAG_TOP_K_FILE`.

### Frontend Vite Modes
Mode templates live in `frontend/applications/web/.env.development`, `.env.staging`, and `.env.production` (with `.env.*.local` git-ignored for local overrides).

### Environment Commands
```bash
# Development
npm run dev:backend
npm run dev:frontend

# Staging
npm run dev:backend:staging
npm run dev:frontend:staging
npm run build:staging
npm run start:backend:staging

# Production
npm run build:prod
npm run start:backend:prod
```

---

## Adding Free AI Models Later

By default, `DEFAULT_AI_PROVIDER=neon` routes requests through **Neon AI Gateway** (`NEON_AI_GATEWAY_BASE_URL`).
- On a Neon Free plan, `/v1/models` works immediately; model completions unlock after adding prepaid AI credits on your Neon Billing page.
- Alternatively, add free-tier API keys in `.env.local` (or `backend/.env`) and pass `"provider": "groq" | "gemini" | "openrouter"` (or change `DEFAULT_AI_PROVIDER`):
  - **Groq** (`GROQ_API_KEY`) — `openai/gpt-oss-120b` + `whisper-large-v3-turbo`
  - **Google Gemini** (`GEMINI_API_KEY`) — `gemini-3.5-flash-lite` + `gemini-embedding-001`
  - **OpenRouter** (`OPENROUTER_API_KEY`) — `nvidia/nemotron-3.5-super-vl:free`

All AI chat replies return grounded **text/Markdown descriptions with inline citations** (no image generation or image/video return inside chat). Media files are still fully analyzed in the background: **OCR** for images/scanned PDFs, **Video RAG** for videos, **Audio RAG** for audio, and **RAG Indexing** for documents/PDFs.
