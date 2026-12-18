# Intelli Docs - Backend (Modular Monolith)

A **Modular Monolith** Node.js + TypeScript + Express backend wired to **Neon** (Lakebase Postgres, Managed Auth, Object Storage, and AI Gateway), structured with strict per-module separation (`model`, `controller`, `service`, `routes`, `validation`, `types`).

---

## Directory Architecture

```text
backend/src/
├── config/
│   ├── database.ts             # Pooled DATABASE_URL (pg.Pool) & direct createDirectPool()
│   ├── environment.ts          # Loads .env.local / .env (root + backend)
│   ├── redis.ts                # Redis (ioredis) with automatic in-memory TTL cache fallback
│   ├── storage.ts              # Neon Object Storage S3Client (forcePathStyle: true)
│   ├── auth.ts                 # Neon Managed Auth + JWKS verification (jose)
│   └── ai.ts                   # Neon AI Gateway + Groq / Gemini / OpenRouter clients
│
├── modules/
│   ├── auth/                   # auth.{controller,service,routes,validation,types}.ts
│   ├── users/                  # user.{model,controller,service,routes,validation,types}.ts
│   ├── workspaces/             # workspace.{model,controller,service,routes,validation,types}.ts
│   ├── folders/                # folder.{model,controller,service,routes,validation,types}.ts
│   ├── files/                  # file.{model,controller,service,routes,validation,types}.ts
│   ├── storage/                # storage.{model,controller,service,routes,validation,types}.ts
│   ├── ai/                     # ai.{model,controller,service,routes,validation,types}.ts
│   ├── meetings/               # meeting.{model,controller,service,routes,validation,types}.ts
│   ├── trash/                  # trash.{model,controller,service,routes,validation,types}.ts
│   ├── settings/               # settings.{model,controller,service,routes,validation,types}.ts
│   ├── admin/                  # admin.{model,controller,service,routes}.ts
│   └── health/                 # health.{controller,service,routes,types}.ts
│
├── middlewares/                # auth, error, validate (Zod), upload (Multer memory storage)
├── utils/                      # asyncHandler, fileTypes, formatBytes, response (X-Response-Time)
├── shared/                     # constants/roles.ts, types/common.types.ts, db/{schema.sql,migrate.ts,seed.ts}
├── app.ts                      # Express middleware, compression, CORS, and module route mounts
└── server.ts                   # HTTP server bootstrap & graceful shutdown
```

---

## Performance & Data Flow

- **User → Multi-Workspace → Multi-Folder → Folder Roles → All File Types**:
  - Users sign up (`role = 'user'`) and get an initial personal workspace + `Only Me` folder.
  - Users can create multiple workspaces, create multiple folders per workspace, invite multiple users into any folder with roles (`creator`, `contributor`, `editor`, `viewer`), and upload files of any type up to 50 MB into Neon Object Storage (`uploads` bucket).
- **Fast Responses**:
  - HTTP `compression()` middleware and `X-Response-Time` header.
  - Batched SQL queries (eliminating N+1 queries) backed by covering Postgres indexes.
  - Read-through `cache.getOrSet()` via Redis (`REDIS_URL`) or automatic in-memory TTL fallback, invalidated on writes.

---

## Commands (from `backend/` or repo root)

```bash
npm install
npm run db:migrate
npm run db:seed
npm run dev
npm run build
npm run start
```
