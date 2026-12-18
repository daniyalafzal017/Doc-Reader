# Intelli Docs - Frontend Monorepo Agent Rules

Refer to the root [AGENTS.md](file:///c:/Users/waji7/Desktop/Intelli%20Docs%20knowledge%20and%20Workspace%20Plateform/Intelli%20Docs/AGENTS.md) for full architecture specifications.

## Quick Summary:
1. **Ports**:
   - `applications/user` runs on Port **5173** (`pnpm run user:dev`).
   - `applications/admin` runs on Port **5174** (`pnpm run admin:dev`).
2. **Shared Library**:
   - Shared components live in `packages/library/src/components/`.
   - Imported via `@packages/library` (e.g. `ThemeButton`, `ThemeInput`, `Logo`, `ThemeToggle`, `AuthCard`).
3. **Features Structure**:
   - Put each feature in its own subfolder inside `features/` (`features/<feature-name>/components`, `hooks`, `pages`).
4. **Theme**:
   - Master CSS variables in `packages/library/src/styles/app.css`. No raw ad-hoc colors.
5. **Responsive Design (Mandatory)**:
   - Every layout, view, and component must be fully responsive across mobile, tablet, and desktop breakpoints.
   - Sidebars must support open/close states (collapsible desktop + mobile overlay drawer).

