# Intelli Docs - Monorepo AI Agent Guidelines & Architecture Rules

This document establishes the mandatory architecture, styling, and component reuse rules for all AI agents and developers working on the **Intelli Docs** codebase.

---

## 🏛️ Monorepo Structure (`applications/*` & `packages/*`)

The frontend follows the pnpm workspace monorepo pattern (modelled after modern enterprise workspaces):

```
frontend/
├── package.json                    # Root workspace runner: dev, build, preview, typecheck
├── pnpm-workspace.yaml             # Declares packages/* and applications/*
│
├── packages/
│   └── library/                    # Shared UI library (@packages/library)
│       ├── package.json
│       ├── src/
│       │   ├── styles/
│       │   │   └── app.css         # MASTER DESIGN SYSTEM (All CSS variables)
│       │   ├── components/
│       │   │   ├── ui/             # shadcn primitives: button, input, label, card, badge
│       │   │   ├── ThemeButton.tsx # Universal Theme Button (MANDATORY)
│       │   │   ├── ThemeInput.tsx  # Universal Theme Input (MANDATORY)
│       │   │   ├── Logo.tsx        # Project Logo & Branding
│       │   │   ├── ThemeToggle.tsx # Dark/Light Mode Switcher
│       │   │   └── AuthCard.tsx    # Glassmorphic Card
│       │   ├── utils/
│       │   │   └── cn.ts
│       │   └── index.ts            # Public exports consumed by applications
│
└── applications/
    └── web/                        # Unified User & Admin Application (Port 5173)
        ├── package.json            # @applications/web
        ├── vite.config.ts          # Server port: 5173
        ├── .env & .env.example
        └── src/
            ├── app.css             # Imports @packages/library/src/styles/app.css
            ├── config/             # env.ts, queryClient.ts
            ├── store/              # Zustand stores: useAuthStore.ts, useUIStore.ts
            └── features/           # Feature-based folders!
                ├── login/          # Unified Login feature (User & Admin toggle)
                │   ├── components/ # LoginForm.tsx
                │   ├── hooks/      # useAuth.ts (React Query mutation)
                │   └── pages/      # LoginPage.tsx
                ├── admin/          # Admin Control Center feature (/admin)
                └── ...             # workspaces, folders, meetings, storage, trash, settings
```

---

## 🎨 Rule 1: Strictly Use Theme Colors Defined in `app.css`

**Never use ad-hoc hardcoded colors, arbitrary raw Tailwind colors (e.g. `text-blue-500`, `bg-[#123456]`), or random hex codes in views.**

1. **Master Design System Source**: All colors, surface shades, borders, and glows are centralized in [`frontend/packages/library/src/styles/app.css`](file:///c:/Users/waji7/Desktop/Intelli%20Docs%20knowledge%20and%20Workspace%20Plateform/Intelli%20Docs/frontend/packages/library/src/styles/app.css) via CSS variables:
   - Primary Brand: `hsl(var(--primary))` / `hsl(var(--primary-hover))`
   - Secondary & Accent: `hsl(var(--secondary))` / `hsl(var(--accent))`
   - Backgrounds & Cards: `hsl(var(--background))` / `hsl(var(--card))`
   - Muted, Destructive, Borders: `hsl(var(--muted))` / `hsl(var(--destructive))` / `hsl(var(--border))`
   - Admin High-Privilege Theme: `hsl(var(--admin-primary))` / `hsl(var(--admin-accent))` / `hsl(var(--admin-surface))`
2. **Tailwind Mapping**: Semantic classes adapt automatically between light and dark modes via `.dark`.

---

## 🧩 Rule 2: Strictly Use Reusable Components from `@packages/library`

**Do not duplicate buttons, inputs, cards, or dialogs inside feature views.**

1. **Import Source**: Import shared components directly from `@packages/library`:
   ```ts
   import { ThemeButton, ThemeInput, Logo, ThemeToggle, AuthCard } from '@packages/library'
   ```
2. **ThemeButton Wrapper**:
   - Always use `ThemeButton` instead of rendering unstyled or raw shadcn buttons directly with custom classes across views.
   - Standardizes loading states (`isLoading`, `loadingText`), icons (`leftIcon`, `rightIcon`), and variants (`primary`, `admin`, `glow`, `outline`, `secondary`, `ghost`, `destructive`).
3. **ThemeInput Wrapper**:
   - Always use `ThemeInput` for form inputs (handles labels, error messages, password show/hide, icons, and theme borders).

---

## ⚡ Rule 3: Feature-Based Folder Conventions Inside Applications

Inside `applications/web/src/features/`:
- Create a folder for each distinct feature (e.g. `login`, `spaces`, `folders`, `ai-assistant`, `telemetry`, `llm-keys`).
- Each feature folder contains:
  - `components/` - Feature-specific UI elements.
  - `hooks/` - Feature React Query hooks (caching, queries, mutations).
  - `pages/` - Top-level page views.

---

## 📱 Rule 4: Mandatory Strict Responsive Design Standards

**Every view, layout, navigation bar, and component MUST be designed responsively across all breakpoints (`xs`, `sm`, `md`, `lg`, `xl`, `2xl`).**

1. **Collapsible & Drawer Sidebars**:
   - On desktop (`md+`), sidebars must support seamless collapsing/expanding (e.g. `w-0` to `w-72` or `w-80`) with smooth transitions.
   - On mobile/tablet (`< md`), the sidebar must render as an overlay slide-out drawer with a backdrop blur overlay (`fixed inset-0 bg-black/60 z-40 backdrop-blur-sm`).
   - The top header must provide a persistent hamburger / `PanelLeftClose` toggle button.
2. **Fluid Typography & Flexible Elements**:
   - Always use responsive Tailwind font sizes (`text-xs sm:text-sm`, `text-lg md:text-xl lg:text-2xl`, etc.).
   - Tables, code blocks, and data grids must be wrapped in `overflow-x-auto` to prevent viewport breakages.
   - Action bars must wrap gracefully (`flex-col sm:flex-row`).
3. **No Horizontal Scroll on Mobile**:
   - Never allow overflow or hardcoded pixel widths (`min-w-[1200px]`) that break mobile viewports (320px–768px).

---

## 🚀 Running the Unified Frontend Application

- **Unified Application (User & Admin)**: Port `5173` -> `pnpm run dev`
- **Production Build**: `pnpm run build`

---

## 🧱 Backend Architecture (Node.js Modular Monolith + Neon)

The backend lives in `backend/` and follows a **Modular Monolith** architecture using **Node.js + TypeScript + Express** wired to **Neon**:

```text
backend/src/
├── config/                 # database.ts, environment.ts, redis.ts, storage.ts, auth.ts, ai.ts
├── modules/                # Separated per-domain modules: *.{model,controller,service,routes,validation,types}.ts
│   └── auth, users, workspaces, folders, files, storage, ai, meetings, trash, settings, admin, health
├── middlewares/            # auth.middleware.ts, error.middleware.ts, validate.middleware.ts, upload.middleware.ts
├── utils/                  # asyncHandler.ts, fileTypes.ts, formatBytes.ts, response.ts
├── shared/                 # constants/roles.ts, types/common.types.ts, db/{schema.sql,migrate.ts,seed.ts}
├── app.ts                  # Express app, compression & /api/* module mounts
└── server.ts               # HTTP server & graceful shutdown
```

- **Database Rule**: Use `pool` (`DATABASE_URL` pooled) for request handlers and `createDirectPool()` (`DATABASE_URL_UNPOOLED` direct) for schema migrations.
- **Cache Rule**: Use `cache` from `config/redis.ts` (uses Redis when `REDIS_URL` is configured and falls back cleanly to an in-memory TTL cache).
- **Storage Rule**: Always configure `S3Client` with `forcePathStyle: true` for Neon Object Storage (`uploads` bucket).
- **Root Commands**: `npm run db:migrate`, `npm run db:seed`, `npm run dev:backend`, `npm run dev:frontend`, `npm run build`.

