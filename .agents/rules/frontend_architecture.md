---
description: "Monorepo rules, feature folder structure, and port isolation for Intelli Docs"
globs: ["frontend/**"]
---

# Intelli Docs Monorepo & Feature Architecture Rules

## 1. Monorepo Organization
- Deployable applications live in `frontend/applications/*`:
  - `applications/user`: User Persona workspace running on Port **5173**.
  - `applications/admin`: Admin Persona console running on Port **5174**.
- Shared reusable code lives in `frontend/packages/library`:
  - UI components, theme tokens, and primitives exported via `@packages/library`.

## 2. Feature-Based Conventions
- Within each application, place each feature in its own subfolder under `src/features/<feature-name>/`:
  - `components/` - Feature specific components
  - `hooks/` - Feature TanStack Query hooks and data operations
  - `pages/` - Feature page entry points

## 3. Theme & Styling Constraints
- Master CSS variables live in `frontend/packages/library/src/styles/app.css`.
- Always use semantic classes (`bg-primary`, `bg-card`, `bg-admin-primary`, etc.). Never use ad-hoc hex values.

## 4. Reusable Component Mandate
- Always use universal theme components from `@packages/library` (`ThemeButton`, `ThemeInput`, `Logo`, `ThemeToggle`, `AuthCard`).
