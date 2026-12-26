# PocketLedger Development Log

## 2026-12-26 — Initial Full-Stack Build

### Key Architectural Decisions
- **Single-page app without React Router or state libraries:** PocketLedger has one focused screen plus compact dialogs. Plain `fetch` + React state keeps the bundle small, transparent, and easy to maintain.
- **Same-origin `/api/*` proxy:** Vite proxies `/api` to Express locally and `apps/web/vercel.json` rewrites `/api/*` to Render in production. Eliminates CORS configuration and keeps session cookies strictly first-party (`SameSite=Lax; HttpOnly`).
- **Argon2id (`@node-rs/argon2`) for password hashing:** Follows current OWASP parameters (`19 MiB` memory, `timeCost: 2`, `parallelism: 1`).
- **Integer paise everywhere:** Pure string parsing on the frontend (`parseRupeesToPaise`) avoids floating-point drift; server validates integers `<= 100_000_000` (₹10,00,000).
- **Injectable clock:** `calculateCycleMetrics` and `createApp({ db, clock })` accept an injectable clock so `Asia/Kolkata` midnight, month/year, and leap-day boundaries are tested deterministically.
- **Row-level locking (`SELECT id FROM cycles WHERE id = $1 FOR UPDATE`):** Every transaction mutating a cycle, receipt, or daily spending record locks the cycle row first and re-verifies `endDate IS NULL`.
- **PostgreSQL raw SQL constraints:** Added partial unique index `cycles_one_active_per_user` (`WHERE end_date IS NULL`) and `CHECK` constraints directly in the initial migration.
- **UI & Design Tokens:** Centralized dark/light tokens in `apps/web/src/styles/tokens.css` following the Global Frontend Design Toolkit (`4px` spacing, `6px`/`10px`/`16px` radii, `tabular-nums`, sentence-case labels, `prefers-reduced-motion`).
- **Minor simplification:** Used `rounded-[4px]` inside the Auth segmented toggle so nested radius fits `outer (6px) - padding (2px)` cleanly.

## 2026-12-26 — Global Toolkit Upgrade, Landing Page & shadcn/ui Integration

### Decisions
- **Global toolkit:** Extended `~/.gemini/config/plugins/frontend-design-toolkit/rules/AGENTS.md` with permanent shadcn/ui guidelines without weakening previous rules.
- **Minimal Tailwind-v3/React-18 compatible primitives:** Added `clsx`, `tailwind-merge`, `class-variance-authority`, `@radix-ui/react-dialog`, `@radix-ui/react-alert-dialog`, `@radix-ui/react-progress`, and `@radix-ui/react-tooltip` to `apps/web` — keeping React 18, Tailwind 3.4, and Recharts without framework upgrades.
- **Path alias:** Configured `@/*` in `apps/web/tsconfig.json` and `apps/web/vite.config.ts`.
- **Lightweight History API routing:** Serves public `LandingPage` at `/` and the protected single-page workspace at `/dashboard` without adding `react-router-dom`. Unauthenticated visits to `/dashboard` redirect to `/` with the sign-in dialog open.
- **Shared preview chart:** `LandingPage` reuses `DailySpendingChart` with clearly labelled illustrative sample records (never real user data).
- **Dashboard refinements:** Added `BrandMark`, Radix `Dialog` / `AlertDialog` / `Progress` / `Tooltip`, layout-matching `Skeleton` loading states, and explicit `(estimate)` wording on `Today's budget`.
- **Unslop/standards audit:** Zero `transition-all`, zero hardcoded hex values outside `tokens.css`, zero middle-dot separators, and zero uppercase labels in `apps/web/src`.
- **Verification:** `npm run typecheck` passed, `npm test` passed (`12/12` against `pocketledger_test`), `npm run build` passed, and local HTTP checks returned `200` on `/`, `/dashboard`, and `/api/health`.
