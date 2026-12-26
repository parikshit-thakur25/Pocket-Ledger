# PocketLedger

**Make your pocket money last.**

[**Live App → pocketledger.parikshit07.tech**](https://pocketledger.parikshit07.tech/)

<p align="center">
  <img src="docs/pocketledger-preview.png" alt="PocketLedger — Make your pocket money last" width="100%" />
</p>

PocketLedger is a simple, focused student allowance management web application for Indian college students living away from home. A student records three things: money received, when money is next expected, and the total spent each day. The app computes the remaining balance, a suggested daily budget, and historical trends.

## Problem Statement
Many students away from home do not need complex accounting apps with categories, bank syncing, or multi-account transfers. They need one fast screen that answers: **How much pocket money is left, and how much can I spend today?**

## Architecture
```text
Browser ──► Vercel (React + Vite static files)
              │  rewrite /api/*
              ▼
            Render (Express + TypeScript + Zod) ──► Supabase PostgreSQL (session pooler, port 5432)
```
All browser requests stay same-origin (`/api/...`). Vercel rewrites `/api/*` to Render in production, and Vite's dev proxy does the same locally—so there is no CORS setup and cookies stay first-party (`HttpOnly`, `SameSite=Lax`, `Secure` in production).

## Frontend & Routing
- **Stack:** React 18, TypeScript, Vite, Tailwind CSS 3.4 (central design tokens in `apps/web/src/styles/tokens.css`), Recharts, Lucide icons.
- **UI primitives (shadcn/ui pattern):** Built with `@radix-ui/react-dialog`, `@radix-ui/react-alert-dialog`, `@radix-ui/react-progress`, `@radix-ui/react-tooltip`, `class-variance-authority`, `clsx`, and `tailwind-merge` under `apps/web/src/components/ui.tsx`.
- **Routes (History API):**
  - `/` — Public landing page with an illustrative dashboard preview reusing `DailySpendingChart`.
  - `/dashboard` — Protected single-page allowance workspace (unauthenticated visits redirect to `/` with the sign-in dialog open).

## Database Schema
- `users`: `id`, `name`, `email` (unique, lowercased), `password_hash` (Argon2id), `created_at`
- `sessions`: `id`, `user_id`, `token_hash` (unique SHA-256), `expires_at`, `created_at`
- `cycles`: `id`, `user_id`, `start_date` (`DATE`), `next_expected_date` (`DATE`), `carried_forward_paise` (signed `INT`), `end_date` (`DATE`, nullable), `created_at`
- `money_receipts`: `id`, `cycle_id`, `amount_paise` (`> 0`), `received_date` (`DATE`), `created_at`
- `daily_spending`: `id`, `cycle_id`, `spending_date` (`DATE`), `amount_paise` (`>= 0`), `created_at`, `updated_at`

Raw SQL migration adds:
- Partial unique index `cycles_one_active_per_user` on `cycles(user_id) WHERE end_date IS NULL`
- `CHECK` constraints for `next_expected_date > start_date`, receipt `amount_paise > 0`, and spending `amount_paise >= 0`

Totals are never stored—they are computed on demand from records using pure functions in `apps/api/src/services/calculations.ts`.

## API Endpoints
| Method & Path | Purpose |
| --- | --- |
| `POST /api/auth/register` | Create account and session |
| `POST /api/auth/login` | Sign in and create session |
| `POST /api/auth/logout` | Delete session |
| `GET /api/auth/me` | Current user |
| `GET /api/dashboard` | Active cycle, metrics, receipts, daily spending, server `today` (`Asia/Kolkata`) |
| `GET /api/cycles` | Past closed cycles with summary totals |
| `GET /api/cycles/:id` | One cycle with its records |
| `POST /api/cycles` | Create first cycle (`409` if one is active) |
| `PATCH /api/cycles/:id` | Correct dates of the active cycle |
| `POST /api/cycles/:id/close` | Close active cycle and start the next cycle in one transaction |
| `POST /api/receipts` | Add money |
| `PATCH /api/receipts/:id` | Edit receipt |
| `DELETE /api/receipts/:id` | Delete receipt (keeps at least one per cycle) |
| `PUT /api/spending/:date` | Create or replace a day's total |
| `DELETE /api/spending/:date` | Delete a day's record |
| `GET /api/health` | Liveness check |

All state-changing requests require an `Origin` header matching `APP_ORIGIN`. Private responses send `Cache-Control: no-store`.

## Local Setup
1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` (and `apps/api/.env`) with PostgreSQL URLs for `DATABASE_URL` and `TEST_DATABASE_URL`.
3. Run migrations & generate Prisma Client:
   ```bash
   npm run prisma:deploy
   npm run prisma:generate
   ```
4. Start development servers:
   ```bash
   npm run dev:api   # http://localhost:4000
   npm run dev:web   # http://localhost:5173
   ```

## Environment Variables
| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL (Supabase session pooler port `5432` in prod) |
| `TEST_DATABASE_URL` | Separate PostgreSQL database for Vitest + Supertest integration tests |
| `APP_ORIGIN` | Exact browser origin checked on state-changing requests |
| `PORT` | API server port (default `4000`) |
| `NODE_ENV` | `development`, `test`, or `production` |
| `TRUST_PROXY` | Number of proxy hops to trust for rate limiting (set `1` on Render) |

## Testing & Verification
```bash
npm run typecheck
npm test          # Vitest + Supertest against real PostgreSQL (TEST_DATABASE_URL)
npm run build
```

## Deployment (Vercel + Render + Supabase)
1. **Supabase:** Create a PostgreSQL project in the same/nearest region as Render. Disable the Data API (or enable RLS with no policies on all tables). Copy the session pooler URI (port `5432`).
2. **Render:** Deploy `apps/api` with `DATABASE_URL`, `APP_ORIGIN` (your Vercel URL), `NODE_ENV=production`, `TRUST_PROXY=1`. Release command: `npx prisma migrate deploy`. Start command: `npm start --workspace=apps/api`.
3. **Vercel:** Deploy `apps/web` after replacing `YOUR-RENDER-BACKEND.onrender.com` in `apps/web/vercel.json`.

## Known Limitations
- No password reset flow.
- No email verification.
- Online only (no offline sync).
- Last save wins when updating the same day's spending from two tabs.
- Closed cycles are read-only and cannot be edited.
- Free tiers (Render/Supabase) sleep or pause when idle; the UI displays a waking-up hint on slow initial loads.
