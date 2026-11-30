# Mutawif One

Your Complete Umrah Companion. A Progressive Web App for Malaysian pilgrims (Bahasa Melayu + English).

Governed by the Mutawif One Master Project Instruction v1.0. Architecture approved by the Owner on 30 Nov 2026
(Technical Assessment Report v1.0, decisions D1–D15).

## Stack

React 19 + TypeScript + Vite · vite-plugin-pwa (Workbox) · Tailwind CSS 4 · react-router · i18next · Vitest.
Planned: Dexie (IndexedDB, Sprint 3), Supabase Free (Sprint 6), Cloudflare Pages Free (hosting).

## Commands (run from this folder)

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Start the development server |
| `npm test` | Run automated tests |
| `npm run build` | Production build into `apps/web/dist` |
| `npm run preview` | Serve the production build at http://localhost:4173 |
| `npm run icons -w @mutawif/web` | Regenerate PNG icons from `apps/web/public/icon.svg` |

## Layout

```
apps/web/        the PWA (feature-first: src/app, src/features, src/shared, src/i18n)
apps/admin/      Owner-only dashboard (Sprint 8)
packages/shared/ shared types and content format
content/         draft religious/emergency content with review records
supabase/        schema, RLS, functions (Sprint 6)
docs/            sprint reports and decisions
```

## Rules

- No secrets in Git. Only public keys with the `VITE_` prefix. Never the Supabase service role key.
- No paid services, production deploys or data deletion without Owner approval.
- The app icon is a development placeholder until the Owner approves the final logo.
