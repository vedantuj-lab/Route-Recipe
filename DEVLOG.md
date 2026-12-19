# RouteReceipt — Technical Development Log (`DEVLOG.md`)

> **Provenance & Chronology Note:** No `.git` directory or external commit history exists in this container workspace. Chronological markers below rely exclusively on verified artifacts inside the codebase (`CATALOG_VERIFICATION_DATE = '2026-12-18'` in `src/lib/models.ts` and container filesystem modification timestamps from `2026-12-19`). Unverified prior dates are explicitly labeled rather than guessed.

---

## 1. Project Introduction & Development Objectives
- **Project:** **RouteReceipt** — *"Your AI Bill Has a Better Option."*
- **Objective:** Build an auditable LLM Cost Intelligence and Optimization Platform that helps engineering and FinOps teams measure token bills accurately and evaluate verified cost reductions across model replacement, mixed-model routing, input prompt caching, and asynchronous batch processing.
- **Non-Negotiable Engineering Rule:** Every financial calculation must run deterministically in pure TypeScript (`src/lib/engine.ts`). Large language models are never used for financial math and are isolated strictly to optional plain-English workload extraction (`POST /api/intake`) and optional rollout briefs (`POST /api/ai-audit`).

---

## 2. Architecture & Stack Alignment Decisions
- **Runtime & Framework Alignment:** Preserved the container's React 19 + Vite 8 + Express + TypeScript + Tailwind CSS v4 architecture (`package.json`, `server.ts`, `vite.config.ts`) rather than rewriting or downgrading dependencies, and added `/api/index.ts` + `/vercel.json` so the Express backend deploys cleanly on Vercel serverless functions alongside local Node development (`tsx server.ts`).
- **Modular Boundaries:**
  - `src/lib/*`: Framework-agnostic pure TypeScript domain logic (`models.ts`, `engine.ts`, `recommendations.ts`, `schemas.ts`, `pdfReport.ts`, `format.ts`).
  - `src/components/*`: Interactive SPA views (`OverviewPage`, `AnalyzerPage`, `ReviewPage`, `ReportPage`, `ModelsPage`, `ReportsListPage`, `PrivacyPage`).
  - `src/server/*`: Server-only integrations (`aiService.ts`, `budget.ts`, `db.ts`, `emailService.ts`, `rateLimit.ts`, `sanitize.ts`, `errors.ts`).

---

## 3. Chronological Technical Record

### Milestone A — Catalog Verification & Pricing Policy (`2026-12-18` Verified Date)
- Audited 31 LLM endpoints across 6 providers (`OpenAI`, `Anthropic`, `Google`, `Mistral`, `DeepSeek`, `Together AI`) in `src/lib/models.ts`.
- Recorded `officialSourceUrl`, `lastVerifiedDate`, `verificationStatus` (`verified`, `unverified`, `outdated`, `unavailable`), and `availability` (`available`, `deprecated`, `retired`).
- Marked deprecated/shut-down endpoints (`claude-3-opus`, `claude-3-7-sonnet`, `claude-3-5-sonnet`, `claude-3-5-haiku`, `gemini-2.0-flash-lite`, `gemini-2.5-pro`, `gemini-2.5-flash`, `mistral-large-2`, `codestral`, `mistral-small-3`, `deepseek-r1`, `deepseek-v3`, `gemini-2.5-flash-lite`) and unverified Together AI 70B/72B entries so users can model legacy baselines accurately while automated recommendation logic (`isModelEligibleForRecommendation`) excludes them completely.

### Milestone B — Deterministic Cost & Optimization Engine (`2026-12-19` Filesystem Verified)
- Implemented `getEffectiveModelRates()` for provider-specific billing exceptions:
  - Anthropic Claude Haiku 5.5 `>100K` token step-up (`$0.10/$0.50` -> `$0.50/$2.50`).
  - Legacy Google Gemini 2.5 Pro `>200K` token step-up (`$1.25/$10.00` -> `$2.50/$15.00`).
  - Google explicit context cache `$1.00 / 1M tokens / hour` storage fee.
  - DeepSeek Peak UTC ceiling modeling (`supportsBatch: false`, `64`-token minimum cache prefix).
- Engineered single-pass sequential attribution in `calculateWorkloadOptimization()` so Model Replacement -> Mixed-Model Routing -> Prompt Caching -> Async Batching execute strictly on remaining token cost without double-counting, capped by cache break-even guards and isolated hypothetical 20% Meterline commitment overlays.
- Built 3-tier recommendations (`Best Quality`, `Best Balance`, `Lowest Suitable Cost`) in `src/lib/recommendations.ts` and scenario matrices (`CONSERVATIVE`, `BALANCED`, `AGGRESSIVE`).

### Milestone C — Frontend Workbench, Review, Dashboard & PDF Export (`2026-12-19` Filesystem Verified)
- Connected all SPA routes (`/`, `/analyze`, `/review`, `/results`, `/report/:id`, `/models`, `/reports`, `/privacy`) in `src/App.tsx`.
- Implemented up to `MAX_WORKLOADS = 12` manual workload creation/editing (`AnalyzerPage.tsx`), extracted-field review & missing-field flags (`ReviewPage.tsx`), interactive browser lever simulator (`ReportPage.tsx`), and multi-page client-side PDF receipts (`src/lib/pdfReport.ts` via `jspdf`).

### Milestone D — Database Security, AI Budget Guard & Email Delivery (`2026-12-19` Filesystem Verified)
- Authored PostgreSQL schema (`/supabase/schema.sql`) and hardening migration (`/supabase/migrations/20261219_reporting_security_hardening.sql`) for `reports`, `leads`, `action_counters`, and `ai_budget`, revoking all `anon`/`authenticated` permissions and restricting atomic RPCs to `service_role`.
- Built `src/server/db.ts` with automatic fallback to mutex-locked local JSON (`.data/routereceipt.json`) when `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` are absent.
- Implemented atomic `$5.00/day` UTC AI budget reservation, actual-usage reconciliation, and failure rollback (`src/server/budget.ts`).
- Built `src/server/aiService.ts` (`gpt-4o-mini` intake primary, `gemini-helium` fallback + rollout audit with `store: false`, `25s` timeout, bounded transient retries) and `src/server/emailService.ts` (Resend delivery, `409` duplicate prevention, `503` unconfigured guard).

### Milestone E — Performance Optimization, Bug Fixes & Automated Testing (`2026-12-19` Filesystem Verified)
- **Bug Fixed (Undici HTTP `204`):** Fixed `new Response('', { status: 204 })` in `tests/e2eJourney.test.ts` to `new Response(null, { status: 204 })` to satisfy strict Fetch API `204` body semantics.
- **Bug Fixed (`NODE_ENV` Evaluation Timing):** Moved `process.env.NODE_ENV === 'production'` evaluation inside `createApp()` in `server.ts` and added `options.serveDist` so compiled `dist/` tests serve static builds cleanly without requiring process restarts.
- **Bundle Code-Splitting:** Converted 6 secondary routes in `src/App.tsx` to `React.lazy` + `Suspense` and dynamically loaded `src/lib/pdfReport.ts` on PDF click, reducing initial entry JS from `~1.3 MB` to `543 KB` (`dist/assets/index-*.js`) with a deferred `398 KB` PDF chunk.
- **Verification:** Ran `npm run lint` (0 errors), `npm run build`, `bun audit` (0 vulnerabilities across 282 packages), and `npm test` (`24 / 24` tests passing across 3 suites).

---

## 4. Completed Work vs. Planned / External Work
- **Completed & Verified Locally:** Deterministic math engine, 26-model catalog, frontend SPA views, PDF/CSV/JSON export, Zod validation, Express security middleware & rate limiting, `$5/day` budget locking, local JSON persistence, code-split build, and 24 automated unit/security/controlled-E2E tests.
- **Pending External Credentials / Actions:**
  - Live Supabase PostgreSQL execution (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`).
  - Live OpenAI & Resend verification (`OPENAI_API_KEY`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `APP_URL`).
  - Live production deployment to Vercel (`vercel.json` / `api/index.ts` ready) and post-deploy headless Lighthouse audit (`chromium`/`lighthouse` absent in build container).
  - Multi-user authentication/RBAC and distributed Redis/WAF rate limiting for horizontal scale.
