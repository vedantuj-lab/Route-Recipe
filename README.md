# RouteReceipt — Complete Solution Guide

**Your AI Bill Has a Better Option.**

RouteReceipt is a full-stack LLM Cost Intelligence and Optimization Platform built to help developers, startups, and engineering teams audit token expenditure and reduce AI API bills deterministically through verified model replacement, mixed-model routing, input prompt caching, and asynchronous batch processing.

> **Core Engineering Principle:** RouteReceipt **never** uses an LLM to calculate financial numbers. Every dollar figure, token multiplication, routing split, cache write/storage cost, batch eligibility discount, and scenario comparison is executed in pure deterministic TypeScript (`src/lib/engine.ts`).

---

## Table of Contents

1. [Solution Architecture & Tech Stack](#1-solution-architecture--tech-stack)
2. [Project Structure](#2-project-structure)
3. [End-to-End Solution Workflow](#3-end-to-end-solution-workflow)
4. [Deterministic Cost & Optimization Pipeline](#4-deterministic-cost--optimization-pipeline)
5. [Verified 6-Provider Model Catalog](#5-verified-6-provider-model-catalog)
6. [API Reference](#6-api-reference)
7. [Database, Security & AI Spending Safeguards](#7-database-security--ai-spending-safeguards)
8. [Environment Variables](#8-environment-variables)
9. [Local Development, Testing & Verification](#9-local-development-testing--verification)
10. [Deployment (Vercel & GitHub Actions CI)](#10-deployment-vercel--github-actions-ci)
11. [Complete Documentation Index](#11-complete-documentation-index)

---

## 1. Solution Architecture & Tech Stack

| Layer | Technology | Responsibility |
|---|---|---|
| **Frontend SPA** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React | Landing page, manual & natural-language workload input, workload review, results dashboard, interactive lever simulator, model catalog viewer, saved reports list, privacy disclosure, and public share view |
| **Client PDF Export** | `jspdf` (code-split dynamic chunk) | Multi-page PDF receipt export alongside CSV and JSON downloads |
| **Deterministic Engine** | Pure TypeScript (`src/lib/engine.ts`, `src/lib/recommendations.ts`, `src/lib/models.ts`) | Baseline & annual spend, single-pass zero-double-counting pipeline, 3-tier recommendations, scenario comparison matrix, and live browser simulation |
| **Validation** | Zod (`src/lib/schemas.ts`) | Shared request/response contracts, strict bounds (`0`–`12` workloads, non-negative/finite token & rate bounds), email/ID checks, and raw API key rejection |
| **Backend & Serverless** | Express (`server.ts`, Vercel `/api/index.ts`) | Security headers, `512 KB` body caps, sliding-window rate limiting, typed error serialization, safe log redaction, and API routes |
| **AI Services (Optional)** | OpenAI (`gpt-4o-mini`) + `@google/genai` (`gemini-helium`, `store: false`) | Natural-language workload extraction (`POST /api/intake`) with missing-field detection and optional engineering rollout audit (`POST /api/ai-audit`), strictly guarded by an atomic `$5.00/day` UTC budget cap |
| **Database** | Supabase PostgreSQL + automatic `.data/routereceipt.json` fallback | Persistent `reports`, `leads`, `action_counters`, and `ai_budget` tables with strict RLS and `service_role` RPCs |
| **Email Delivery** | Resend HTTP API (`src/server/emailService.ts`) | Validated lead & saved-report email delivery with duplicate prevention (`409 CONFLICT`) and truthful failure handling |
| **Testing & CI** | Node `tsx --test` (24 tests across 3 suites) + GitHub Actions | Unit/math invariants, reporting/PDF/security/budget concurrency tests, controlled SaaS integration tests, and 13-step compiled `dist/` E2E journey |

---

## 2. Project Structure

```text
.
├── api/
│   └── index.ts                      # Vercel serverless Express entry point
├── src/
│   ├── App.tsx                       # Client router + React.lazy code-splitting
│   ├── main.tsx                      # React 19 entry point
│   ├── index.css                     # Tailwind CSS v4 styles
│   ├── components/
│   │   ├── TopNav.tsx                # Application navigation shell
│   │   ├── OverviewPage.tsx          # Landing page, workflow, transparency, privacy, FAQ & presets
│   │   ├── AnalyzerPage.tsx          # Manual (up to 12 workloads) + AI natural-language intake
│   │   ├── ReviewPage.tsx            # Extracted workload editing, missing-field resolution & confirmation
│   │   ├── ReportPage.tsx            # KPI dashboard, breakdown, 3-tier recommendations, simulator, scenarios, AI audit, PDF/CSV/JSON, public share & email form
│   │   ├── ModelsPage.tsx            # 6-provider verified catalog, pricing rules & verification badges
│   │   ├── ReportsListPage.tsx       # Saved optimization receipts manager
│   │   └── PrivacyPage.tsx           # Security, data handling & public report disclosure
│   ├── lib/
│   │   ├── models.ts                 # 26-entry model catalog across 6 providers (verified 2026-12-18)
│   │   ├── engine.ts                 # Deterministic cost calculation & 4-stage pipeline
│   │   ├── recommendations.ts        # Conservative, Balanced, Aggressive recommendation tiers
│   │   ├── schemas.ts                # Shared Zod schemas & credential pattern detection
│   │   ├── pdfReport.ts              # Multi-page PDF generator (lazy-loaded)
│   │   └── format.ts                 # Currency, token & percentage formatters
│   └── server/
│       ├── aiService.ts              # OpenAI intake & Gemini intake/audit orchestration + retries/timeouts
│       ├── budget.ts                 # Atomic $5.00/day UTC AI spending reservation, reconciliation & rollback
│       ├── db.ts                     # Supabase REST/RPC repository + mutex-locked local JSON fallback
│       ├── emailService.ts           # Resend HTTP delivery & duplicate lead guard
│       ├── rateLimit.ts              # Sliding-window IP rate limiter
│       ├── sanitize.ts               # Public report sanitization (strips notes & masks secret patterns)
│       └── errors.ts                 # Typed AppError, timeout fetch helper & safeLog secret redactor
├── supabase/
│   ├── schema.sql                    # Full Postgres schema, RLS REVOKE ALL, and service_role RPCs
│   └── migrations/
│       └── 20261219_reporting_security_hardening.sql
├── tests/
│   ├── engine.test.ts                # 15 deterministic engine, validation & catalog tests
│   ├── reportingSecurity.test.ts     # 5 PDF, budget concurrency, privacy, email & sanitization tests
│   └── e2eJourney.test.ts            # 4 integration (controlled doubles) & 13-step E2E dist/ tests
├── .github/workflows/ci.yml          # GitHub Actions CI (typecheck, lint, build, test)
├── server.ts                         # Express app factory & Vite/dist server
├── vercel.json                       # Vercel routing (/api/* & SPA fallback)
├── .env.example                      # Environment variable template
└── package.json                      # Scripts & dependencies
```

---

## 3. End-to-End Solution Workflow

1. **Overview & Presets (`/`):** Users explore the value proposition (*"Your AI Bill Has a Better Option."*), load real sample portfolios directly into the analyzer, or start fresh.
2. **Pricing Verification (`/models`):** Users inspect all 26 models, official provider URLs, `lastVerified` dates, and retired/deprecated warnings.
3. **Workload Input (`/analyze`):**
   - **Manual Mode:** Add up to 12 workloads specifying provider, model, monthly requests, avg input/output tokens, category (11 categories), quality tier, constraints, repeated input %, cache/batch eligibility, latency tier, and notes.
   - **AI Natural-Language Intake (`POST /api/intake`):** Paste plain-English notes; OpenAI (`gpt-4o-mini`) or Gemini (`gemini-helium`) extracts structured workloads while flagging unknown numbers (`missingFields`, `clarificationQuestions`) rather than guessing.
4. **Review & Confirm (`/review`):** Inspect extracted fields, resolve missing counts/models, validate against Zod constraints, and submit to `/api/analyze`.
5. **Results & Receipts (`/results` & `/report/:id`):** View current vs. optimized monthly/annual spend, savings %, per-workload cost breakdown, and lever attribution.
6. **3-Tier Recommendations & Simulator:** Compare Conservative, Balanced, and Aggressive alternatives and toggle Model Replacement, Routing, Caching, Batching, and hypothetical 20% Meterline commitment live in the browser at `$0` API cost.
7. **Scenarios & Optional AI Audit:** Inspect `CONSERVATIVE`, `BALANCED`, and `AGGRESSIVE` matrices side by side and optionally request a Gemini rollout brief (`POST /api/ai-audit`).
8. **Public Sharing, PDF Export & Email Delivery:**
   - Toggle public access (`PATCH /api/reports/:id`) to share `/report/<id>?public=1` (confidential workload `notes` are automatically stripped).
   - Export multi-page PDF (`Download PDF`), CSV, or JSON locally.
   - Send saved report links via Resend (`POST /api/lead`).

---

## 4. Deterministic Cost & Optimization Pipeline

All workloads run sequentially through a **single reconciliation pipeline** so savings from later levers apply only to the cost remaining after earlier stages (**zero double-counting**):

1. **Stage 0 — Baseline Expenditure:**
   - `Monthly Input Cost = (Monthly Requests × Avg Input Tokens × Input $/1M) / 1,000,000`
   - `Monthly Output Cost = (Monthly Requests × Avg Output Tokens × Output $/1M) / 1,000,000`
   - Applies `getEffectiveModelRates()` for context-tier step-ups (e.g., Anthropic Haiku 5.5 `>100K` tier; Gemini 2.5 Pro `>200K` tier).
2. **Stage 1 — Model Replacement:** Evaluates verified, available models honoring required capabilities, context window, and `qualityTolerance` (`strict`, `balanced`, `aggressive`).
3. **Stage 2 — Mixed-Model Routing:** Splits requests deterministically across simple, balanced, and complex tiers totaling `100%` with explicit fallback tracking.
4. **Stage 3 — Input Prompt Caching:** Checks minimum prefix token thresholds, models cache hit discounts vs. cache miss rates, includes cache write surcharges where applicable (e.g., Anthropic 5m TTL) plus Google `$1.00 / 1M tokens / hour` storage costs, and enforces a net break-even guard.
5. **Stage 4 — Async Batch Processing:** Applies batch discounts strictly to non-realtime traffic where `supportsBatch === true` (excluding DeepSeek and unverified/deprecated targets).
6. **Optional Commitment Overlay:** Disabled by default (`false`) and isolated as a hypothetical `20%` Meterline commitment outside verified baseline savings.

---

## 5. Verified 6-Provider Model Catalog

Pricing catalog (`src/lib/models.ts`, verified `2026-12-18`) covers **26 entries** across **OpenAI, Anthropic, Google, Mistral, DeepSeek, and Together AI**:
- **16 Verified & Available** targets eligible for optimization recommendations.
- **2 Deprecated** and **6 Retired** legacy models retained strictly so users auditing legacy workloads get accurate baseline costs and migration advice.
- **2 Unverified** Together AI placeholder/community entries blocked from automated recommendation targets until official verification.

See [`PRICING_SOURCES.md`](./PRICING_SOURCES.md) and [`MODEL_TIERS.md`](./MODEL_TIERS.md) for every source URL, context threshold, and exception rule.

---

## 6. API Reference

| Method & Path | Purpose | Key Behavior & Safeguards |
|---|---|---|
| `GET /api/health/integrations` | Integration readiness | Returns safe booleans for Supabase, OpenAI, Gemini, Resend, and active storage backend |
| `GET /api/models` | Catalog inspection | Returns all 26 model entries and availability/verification status counts |
| `GET /api/ai-budget` | Daily AI spend status | Returns UTC day spend, active reservations, `$5.00` cap, remaining USD, and disclosure |
| `POST /api/intake` | Natural-language extraction | Rate-limited; atomic budget reservation; calls OpenAI (`gpt-4o-mini`) or Gemini fallback; returns `503` if keys missing |
| `POST /api/analyze` | Run & save optimization | Validates up to 12 workloads via Zod; executes deterministic `analyzePortfolio()`; persists report |
| `GET /api/reports` | List reports | `?publicOnly=1` filters to public reports and strips sensitive notes |
| `POST /api/reports` | Save report directly | Validates payload and stores report in Supabase or local JSON |
| `GET /api/reports/:id` | Fetch single report | `?public=1` enforces `isPublic === true` (`403` otherwise) and sanitizes output |
| `PATCH /api/reports/:id` | Toggle sharing | Updates `isPublic` state and refreshes `updatedAt` |
| `DELETE /api/reports/:id` | Delete report | Removes saved report cleanly |
| `POST /api/ai-audit` | Gemini architecture audit | Rate-limited; atomic budget guard; generates engineering implementation brief (`store: false`) |
| `POST /api/lead` | Lead / email report link | Optional email; `409` duplicate blocking; sends saved `/report/:id?public=1` URL via Resend |

---

## 7. Database, Security & AI Spending Safeguards

- **Row Level Security (`supabase/schema.sql`):** `anon` and `authenticated` roles have `REVOKE ALL` across `reports`, `leads`, `action_counters`, and `ai_budget`. All writes and atomic budget RPCs (`reserve_ai_budget`, `reconcile_ai_budget`, `release_ai_budget`, `increment_action_counter`) execute exclusively through server-side `service_role` calls.
- **Zero Client Secrets:** API keys and `SUPABASE_SERVICE_ROLE_KEY` are never prefixed with `VITE_` and were verified absent from built `dist/` browser bundles.
- **Atomic `$5.00/day` AI Budget (`src/server/budget.ts`):** Every AI request reserves an upper-bound USD estimate before invoking OpenAI or Gemini, reconciles against actual token usage on success, and rolls back automatically on failure (`429 AI_BUDGET_EXHAUSTED` when reached).
- **Public Privacy (`src/server/sanitize.ts`):** Public report endpoints strip free-form workload `notes` and mask accidental secret patterns.
- **HTTP Hardening (`server.ts`):** Security response headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), `512 KB` body caps (`413`), IP rate limiting (`429`), and automatic secret redaction in `safeLog`.

---

## 8. Environment Variables

Copy `.env.example` to `.env` for local development or configure in Vercel Project Settings:

| Variable | Required? | Scope | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | Optional (for Gemini intake/audit) | Server-only | Google Gemini `@google/genai` API key |
| `OPENAI_API_KEY` | Optional (for OpenAI intake) | Server-only | OpenAI `gpt-4o-mini` intake extraction key |
| `AI_DAILY_BUDGET_USD` | Optional (defaults to `5.00`) | Server-only | Daily UTC application AI spend limit (USD) |
| `SUPABASE_URL` | Optional (uses local JSON if unset) | Server-only | Supabase project URL (`https://<ref>.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional (paired with `SUPABASE_URL`) | Server-only | Supabase service-role secret for REST & RPC calls |
| `RESEND_API_KEY` | Optional (for email delivery) | Server-only | Resend HTTP API key (`re_...`) |
| `RESEND_FROM_EMAIL` | Optional | Server-only | Verified Resend sender (`RouteReceipt <...>`) |
| `LEAD_NOTIFICATION_EMAIL` | Optional | Server-only | Internal recipient notified on lead submission |
| `APP_URL` | Recommended in production | Server-only | Base URL used to build saved `/report/:id?public=1` links in emails |

---

## 9. Local Development, Testing & Verification

```bash
# 1. Install dependencies
npm install

# 2. Run Express + Vite dev server on port 3000
npm run dev

# 3. Strict TypeScript & unused symbol check
npm run lint

# 4. Run all 24 unit, integration & 13-step E2E tests
npm test

# 5. Build production frontend bundle into dist/
npm run build

# 6. Start production Express server (serves dist/ + /api/*)
npm run start
```

### Verified Local Build & Test Metrics
- **`npm run lint` (`tsc --noEmit --noUnusedLocals --noUnusedParameters`):** `0` errors, `0` warnings.
- **`npm test` (`tsx --test`):** `24 / 24` passing across 3 suites (`tests/engine.test.ts` 15/15, `tests/reportingSecurity.test.ts` 5/5, `tests/e2eJourney.test.ts` 4/4). External OpenAI, Resend, and Supabase REST/RPC calls in automated tests use controlled `globalThis.fetch` doubles; all deterministic math, PDF generation, budget concurrency locking, Express rate limiting, and `503` unconfigured guards run against real code.
- **`npm run build` Bundle Output:** Entry JS `543 KB` (down from `~1.3 MB` via `React.lazy` route splitting), CSS `34 KB`, deferred `pdfReport` chunk `398 KB`, `0` leaked secrets in `dist/`.
- **`bun audit`:** `0` vulnerabilities across `282` audited packages.
- **Note on Lighthouse:** Chromium/Lighthouse binaries are absent in the container environment, so Lighthouse scores (`Performance`, `Accessibility`, `Best Practices`) should be run against the live staging URL after deployment.

---

## 10. Deployment (Vercel & GitHub Actions CI)

1. **Provision Supabase:** Run [`supabase/schema.sql`](./supabase/schema.sql) (or [`supabase/migrations/20261219_reporting_security_hardening.sql`](./supabase/migrations/20261219_reporting_security_hardening.sql) on existing instances) in the Supabase SQL Editor.
2. **Import to Vercel:** `vercel.json` automatically maps `npm run build` -> `dist/`, `/api/*` -> `api/index.ts`, and SPA fallback routes -> `/index.html`.
3. **Add Secrets in Vercel Project Settings:** Configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `AI_DAILY_BUDGET_USD="5.00"`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `APP_URL`.
4. **Configure External Provider Hard Caps:** Set billing limits directly inside OpenAI Organization Limits and Google Cloud Billing Budgets alongside RouteReceipt's `$5.00/day` safeguard.
5. **CI Verification:** Every push/PR triggers [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) on Node 22 (`npm ci` -> `tsc --noEmit` -> `npm run lint` -> `npm run build` -> `npm test`).

---

## 11. Complete Documentation Index

| Document | Contents |
|---|---|
| [`README.md`](./README.md) | Complete solution overview, architecture, APIs, setup & deployment guide |
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) | Layer boundaries, deterministic optimization pipeline & security controls |
| [`PRICING_SOURCES.md`](./PRICING_SOURCES.md) | Official provider documentation URLs, verification dates & rates |
| [`MODEL_TIERS.md`](./MODEL_TIERS.md) | Quality tier criteria, routing rules, caching/batching eligibility & exceptions |
| [`START_TO_FINISH.md`](./START_TO_FINISH.md) | Step-by-step 13-stage user & API operational walkthrough |
| [`TESTS.md`](./TESTS.md) | Complete breakdown of all 24 tests & controlled double vs. live boundaries |
| [`RELEASE_GATES.md`](./RELEASE_GATES.md) | Automated verification gates & external staging prerequisites |
| [`BUILD_LOG.md`](./BUILD_LOG.md) | Chronological build phases, resolved issues & hardened implementations |
| [`RETRO.md`](./RETRO.md) | Honest technical retrospective & architectural trade-offs |
| [`GTM.md`](./GTM.md) | Positioning, ICP & product-led funnel anchored to live features |
| [`UNIT_ECONOMICS.md`](./UNIT_ECONOMICS.md) | Variable per-request AI/email costs & `$5.00/day` capacity math |
