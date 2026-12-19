# RouteReceipt System Architecture (`ARCHITECTURE.md`)

RouteReceipt separates browser rendering, deterministic financial math, Zod schema validation, Express/Vercel HTTP handlers, AI orchestration, and database persistence across explicit module boundaries.

---

## 1. End-to-End Architecture Diagram

```text
+-------------------------------------------------------------------------+
| Browser SPA (React 19 + Vite 8 + Tailwind CSS v4 + Lazy Code-Splitting) |
|  / (Overview) · /analyze · /review · /results · /report/:id · /models   |
|  · /reports · /privacy   |   Client-side jspdf (lazy) / CSV / JSON      |
+------------------------------------+------------------------------------+
                                     | HTTPS / JSON (max 512 KB)
                                     v
+-------------------------------------------------------------------------+
| Express App (server.ts)  /  Vercel Serverless Adapter (api/index.ts)    |
|  - Security headers, JSON limit (512KB), catch-all /api/* 404 JSON      |
|  - Sliding-window IP Rate Limiter (src/server/rateLimit.ts)             |
|  - Shared Zod Validation & Secret-Pattern Gate (src/lib/schemas.ts)     |
+--------+-------------------+--------------------+-----------------------+
         |                   |                    |
         v                   v                    v
+----------------+  +------------------+  +-------------------------------+
| Deterministic  |  | AI Orchestration |  | Persistence & Email Layer     |
| Engine         |  | (src/server/     |  | (src/server/db.ts,            |
| (src/lib/      |  | aiService.ts)    |  |  emailService.ts, sanitize.ts)|
| engine.ts,     |  |                  |  |                               |
| models.ts,     |  | Atomic Budget    |  | - Supabase REST + RPC         |
| recommendations|  | Guard ($5/day)   |  |   (RLS: service_role only)    |
| .ts)           |  | (budget.ts)      |  | - Local fallback:             |
|                |  |                  |  |   .data/routereceipt.json     |
| Zero LLM Math  |  | OpenAI / Gemini  |  | - Resend HTTP API             |
+----------------+  +------------------+  +-------------------------------+
```

---

## 2. Frontend Architecture
- **Entry & Lazy Routing (`src/App.tsx`):** `OverviewPage` loads eagerly for fast landing paint (`543 KB` entry JS); secondary routes (`AnalyzerPage`, `ReviewPage`, `ReportPage`, `ModelsPage`, `ReportsListPage`, `PrivacyPage`) load lazily via `React.lazy` + `Suspense`.
- **On-Demand PDF Bundle (`src/lib/pdfReport.ts`):** `jspdf` (`~398 KB` chunk) is dynamically imported only when the user clicks **Download PDF** in `ReportPage.tsx`.
- **Zero-API Browser Simulation:** Toggling Model Replacement, Routing, Caching, Batching, or the optional 20% Meterline commitment inside `ReportPage.tsx` calls pure TypeScript `recalculateWithSimulator()` locally with zero server calls or AI spend.

## 3. Backend Architecture & API Routes (`server.ts`, `api/index.ts`)
- **Dual Runtime Support:** `server.ts` exports `createApp({ enableVite?, serveDist? })` for local Vite dev (`npm run dev`), local compiled `dist/` (`npm run start`), and Vercel serverless wrapping (`api/index.ts`).
- **Implemented API Endpoints:**
  - `GET /api/health/integrations` — Boolean readiness status (`supabaseConfigured`, `openaiConfigured`, `geminiConfigured`, `resendConfigured`, `storageBackend`).
  - `GET /api/models` — Returns all 31 model specs (`MODEL_CATALOG`) and verification summary counts.
  - `GET /api/ai-budget` — Current UTC daily AI spend, reservations, `$5.00` cap, remaining USD, and disclosure.
  - `POST /api/intake` — Plain-English extraction via OpenAI/Gemini with Zod normalization and missing-field detection (`200`, `400`, `429`, `503`, `502`/`504`).
  - `POST /api/analyze` — Executes deterministic `calculatePortfolioOptimization()` and saves report if `persistReport !== false` (`201` / `200`).
  - `GET /api/reports` & `POST /api/reports` — Lists saved reports (`?publicOnly=1` sanitizes output) or creates reports directly.
  - `GET /api/reports/:id`, `PATCH /api/reports/:id`, `DELETE /api/reports/:id` — Fetches (`?public=1` strips internal notes and enforces `isPublic === true` -> `403` otherwise), updates privacy, or deletes reports.
  - `POST /api/ai-audit` — Optional Gemini engineering rollout review (`store: false`), attached to saved report when `reportId` is supplied.
  - `POST /api/lead` — Optional-email inquiry & Resend saved-report link delivery with duplicate prevention (`409 CONFLICT`) and honest failure tracking.

## 4. AI Intake Flow (`src/server/aiService.ts` & `src/server/budget.ts`)
```text
POST /api/intake (15..4000 chars, no API keys)
  -> enforceRateLimit('intake', 20/60s)
  -> check OPENAI_API_KEY (primary) or GEMINI_API_KEY (fallback) -> else 503 MISSING_CREDENTIALS
  -> reserveAiBudgetForCall(provider, estimatedUsd) -> 429 if UTC day >= $5.00
  -> call OpenAI gpt-4o-mini (JSON mode) OR @google/genai gemini-helium (store: false, 25s timeout, <=2 retries)
  -> normalizeParsedPayload() + IntakeExtractionResultSchema + deterministic postValidateIntakeExtraction()
  -> reconcileAiBudgetAfterCall() on success  OR  rollbackAiBudgetReservation() on error
```

## 5. Model Catalog, Deterministic Calculation & Optimization Engine
- **Model Catalog (`src/lib/models.ts`):** `31` models across `OpenAI`, `Anthropic`, `Google`, `Mistral`, `DeepSeek`, and `Together AI` verified as of `2026-12-18`. Non-recommended endpoints (`deprecated`, `retired`, `outdated`, `unverified`) stay selectable strictly as current baselines and are excluded by `isModelEligibleForRecommendation()`.
- **Deterministic Engine (`src/lib/engine.ts`):** Single-pass sequential cost pipeline (zero double-counting):
  1. **Baseline Spend:** `(Requests × Tokens × $/1M) / 1,000,000` with `getEffectiveModelRates()` context-tier step-ups (`>100K` Anthropic Haiku 5.5, `>200K` Gemini 2.5 Pro).
  2. **Model Replacement:** Matches verified available alternatives honoring category, context limit, required capabilities, and `qualityTolerance`.
  3. **Mixed-Model Routing:** Splits across simple/balanced/complex tiers (`= 100%`) with verified fallback target.
  4. **Input Prompt Caching:** Models hit/miss rates, minimum prefix tokens (`64` DeepSeek, `512` Anthropic/Mistral, `1,024` OpenAI/Google), cache write premiums, Google `$1.00/1M/hr` storage cost, and break-even protection.
  5. **Async Batch Processing:** Applies batch discounts strictly to non-realtime share where `supportsBatch === true` (DeepSeek & unverified excluded).
  6. **3-Tier Matrix & Scenarios (`src/lib/recommendations.ts`):** Generates *Best Quality*, *Best Balance*, and *Lowest Suitable Cost* tiers plus `CONSERVATIVE`, `BALANCED`, and `AGGRESSIVE` scenarios.

## 6. Supabase Database & Local Fallback (`supabase/schema.sql`, `src/server/db.ts`)
- **Tables:** `reports`, `leads`, `action_counters`, `ai_budget`.
- **RLS Isolation:** `REVOKE ALL` from `PUBLIC`, `anon`, and `authenticated` across all tables and RPC functions (`reserve_ai_budget`, `reconcile_ai_budget`, `release_ai_budget`, `increment_action_counter`), allowing execution exclusively via `service_role`.
- **Dev Fallback:** When `SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is unset, `src/server/db.ts` persists atomically to `.data/routereceipt.json` under an in-process mutex (`withStoreLock`).

## 7. Resend Email Integration (`src/server/emailService.ts`)
- Sends saved `/report/<id>?public=1` links and executive savings summary via `https://api.resend.com/emails` (`10s` timeout).
- Enforces `409 CONFLICT` duplicate protection (`dbFindDuplicateLead`), allows email-optional rollout inquiries (`201` with `deliveryStatus: 'skipped_no_email'`), returns `503 MISSING_CREDENTIALS` when `RESEND_API_KEY` is unset, and logs explicit `'failed'` status (`502`) on upstream rejections.

## 8. Security Controls & Deployment Architecture
- **Security Controls:** Server-only secrets (`0` secrets inside Vite `dist/`), `512 KB` body caps (`413`), credential regex rejection (`sk-*`, `AIza*`, `re_*`, `sb_secret_*`, JWTs), `?public=1` note stripping (`sanitize.ts`), IP rate limiting (`429`), and `safeLog` token/email redaction.
- **Deployment Target (Prepared, Not Yet Externally Deployed):** `vercel.json` routes `/api/*` -> `api/index.ts` and SPA routes -> `dist/index.html`. Multi-region production scale should replace single-instance memory assumptions cleanly by pairing Vercel serverless with Supabase PostgreSQL + Upstash/Vercel WAF rate limiting.
