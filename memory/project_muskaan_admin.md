---
name: Muskaan Admin Portal — Project Overview
description: Key facts about the muskaan-admin repo — tech stack, architecture, what was built, known patterns
type: project
---

The muskaan-admin repo is the super-admin portal for the Muskaan multi-tenant dental SaaS platform.

**Why:** Internal ops portal for managing all clinic tenants, users, AI costs, and audit logs. Separate repo from the clinic app but same Firebase project (`dental-ai-af2ab`).

**Stack:** Next.js 16.2.3 (App Router), TypeScript (strict: false), Tailwind CSS v4, shadcn/ui (base-nova style), Firebase client SDK (browser-only, SSR-disabled via ClientProviders), Firebase Admin SDK (server-side API routes only), Recharts, Lucide.

**Key architectural decisions:**
- `middleware.ts` is deprecated in Next.js 16 — use `proxy.ts` with exported `proxy` function
- Firebase client SDK must be loaded with `ssr: false` (done via `ClientProviders.tsx` → `dynamic(() => import('./AuthProvider'), { ssr: false })`)
- Firebase Admin SDK is lazily initialized via `getAdminDb()` / `getAdminAuth()` functions in `src/lib/firebase-admin.ts` — NOT eagerly at module load
- `params` in dynamic routes is a Promise — must `await params` before accessing values
- Dark theme enforced via `dark` class on `<html>` element, CSS vars override shadcn defaults

**Pages built:** `/login`, `/dashboard`, `/clinics`, `/clinics/new`, `/clinics/[clinicId]` (4 tabs: overview/users/usage/audit), `/users`, `/usage`, `/audit`

**API routes (all POST, all require Bearer super_admin token):** `/api/admin/create-clinic`, `create-user`, `create-superadmin`, `update-clinic`, `set-practice-status`, `set-user-status`, `/api/admin/setup` (one-shot bootstrap, uses `SETUP_SECRET`)

**How to apply:** See SETUP.md for bootstrap steps. Run `npm run dev` for local dev. Requires `.env.local` with all `NEXT_PUBLIC_FIREBASE_*` vars and `FIREBASE_SERVICE_ACCOUNT` (base64-encoded service account JSON).
