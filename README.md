# RouteReceipt

**Your AI Bill Has a Better Option.**

RouteReceipt is a full-stack **LLM Cost Intelligence and Optimization Platform** that helps software engineers, startups, and technical leaders audit production AI token expenditure and uncover deterministic, verifiable cost savings across **model replacement**, **mixed-model routing**, **input prompt caching**, and **asynchronous batch processing**.

> **Core Engineering Principle:** RouteReceipt **never** delegates financial math to an LLM. Every dollar total, token multiplication, context-tier step-up, cache write/storage deduction, batch eligibility filter, and scenario projection executes deterministically in pure TypeScript (`src/lib/engine.ts`) backed by a catalog of **31 AI models across 6 providers**.

- **GitHub Repository:** [`https://github.com/vedantuj-lab/Route-Recipe`](https://github.com/vedantuj-lab/Route-Recipe)
- **Live Vercel Production URL:** **`PENDING`** *(Prepared via [`vercel.json`](./vercel.json) and [`api/index.ts`](./api/index.ts); awaiting external push & deploy)*
- **Customer Validation:** **`PENDING`** *(Discovery templates finalized in [`CUSTOMER_CONVERSATIONS.md`](./CUSTOMER_CONVERSATIONS.md); 0 interviews conducted)*

---

## Table of Contents

- [1. Overview](#1-overview)
- [2. Problem Statement & Solution Overview](#2-problem-statement--solution-overview)
- [3. Key Features](#3-key-features)
- [4. System Architecture & Diagrams](#4-system-architecture--diagrams)
- [5. Complete Tech Stack](#5-complete-tech-stack)
- [6. Deterministic Optimization Pipeline](#6-deterministic-optimization-pipeline)
- [7. Supported AI Models & Providers Catalog](#7-supported-ai-models--providers-catalog)
- [8. AI Intake & Rollout Brief Pipeline](#8-ai-intake--rollout-brief-pipeline)
- [9. Security, Privacy & Atomic Budget Controls](#9-security-privacy--atomic-budget-controls)
- [10. Project Structure & Key Files](#10-project-structure--key-files)
- [11. Backend API Reference](#11-backend-api-reference)
- [12. Database Schema & Persistence Layer](#12-database-schema--persistence-layer)
- [13. Frontend Pages, UX & Export Features](#13-frontend-pages-ux--export-features)
- [14. Environment Variables](#14-environment-variables)
- [15. Local Setup, Build & Verification Commands](#15-local-setup-build--verification-commands)
- [16. Testing Strategy & Verification Summary](#16-testing-strategy--verification-summary)
- [17. Bundle, Secret & Security Audit](#17-bundle-secret--security-audit)
- [18. Customer Discovery & Validation Status](#18-customer-discovery--validation-status)
- [19. Known Limitations & Production Trade-Offs](#19-known-limitations--production-trade-offs)
- [20. Future Roadmap](#20-future-roadmap)
- [21. Development Methodology & Retrospective Summary](#21-development-methodology--retrospective-summary)
- [22. Deployment Guide (GitHub, Supabase & Vercel)](#22-deployment-guide-github-supabase--vercel)
- [23. CI/CD Workflow & Repository Hygiene](#23-cicd-workflow--repository-hygiene)
- [24. Troubleshooting & Error Handling Guide](#24-troubleshooting--error-handling-guide)
- [25. License Status, Contributing & Acknowledgments](#25-license-status-contributing--acknowledgments)
- [26. Complete Documentation Index & Final Project Status](#26-complete-documentation-index--final-project-status)

---

## 1. Overview

RouteReceipt converts real or planned LLM production workloads (or plain-English workload descriptions) into an auditable financial optimization receipt. Instead of opaque "savings percentages" or LLM-guessed numbers, every workload flows through a sequential single-pass TypeScript cost engine that prevents double-counting across optimization levers, respects hard capability/latency/context-window constraints, excludes retired or unverified models from recommendations, and exposes side-by-side scenarios, interactive client-side what-if controls, multi-page PDF exports, sanitized public share links (`?public=1`), and verified Resend email delivery.

---

## 2. Problem Statement & Solution Overview

### The Problem

1. **Over-Provisioned Flagship Endpoints:** Engineering teams frequently prototype on frontier models (`GPT-4o`, `Claude Opus 5.5`, `o1`, `Gemini 3.5 Flash`) and leave classification, FAQ chat, extraction, and nightly summarization wired to those rates indefinitely.
2. **Untapped Caching & Batching:** Repeated system prompts, RAG preambles, and non-realtime jobs stay on synchronous uncached requests, leaving 50–95% unit-cost reductions unused.
3. **Stale & Double-Counted Estimates:** Naive calculators treat model switching, routing, caching, and batching as independent savings against original baseline spend—inflating projected savings above 100%—and ignore retired endpoints (`Claude 3.5 Sonnet`, `Gemini 2.0 Flash-Lite`), prompt-length price step-ups, cache write premiums, and provider cache storage fees.

### The Solution

RouteReceipt solves these problems with five deterministic guarantees:

- **Single-Pass Sequential Cost Engine:** Applies *Model Replacement → Mixed-Model Routing → Prompt Prefix Caching → Async Batch Processing* sequentially to remaining cost so savings never double-count.
- **Verified 31-Model Catalog with Safety Gating:** Tracks 31 models across 6 providers (`2026-12-18` baseline); allows deprecated/retired/unverified endpoints as **current baselines** while strictly blocking them as **recommendation targets**.
- **Provider Exception Fidelity:** Models Anthropic Haiku 5.5 `>100K` token step-ups, Gemini 2.5 Pro `>200K` step-ups, Google's `$1.00/1M/hr` context-cache storage fee, DeepSeek Peak/Off-Peak UTC rate notices and `supportsBatch: false`, and break-even cache gating.
- **Anti-Hallucination AI Intake:** Uses AI strictly for structured JSON extraction (`POST /api/intake`) and optional rollout briefs (`POST /api/ai-audit`), flagging missing numeric/model fields via `missingFields` and `clarificationQuestions` instead of guessing.
- **Zero-Cost Interactive Receipt & Sanitized Sharing:** Runs live simulator recalculations in-browser (`$0` API cost), exports lazy-loaded multi-page A4 PDFs, CSVs, and JSON reports, and serves `?public=1` links with internal notes redacted.

---

## 3. Key Features

- **Manual Multi-Workload Workbench (`/analyze`):** Model up to `12` concurrent workloads across `11` task categories, `3` quality requirements, `6` technical constraints, and `4` latency tiers (`realtime`, `interactive`, `flexible`, `batch_async`), or seed immediately from `3` realistic preset portfolios.
- **AI Natural-Language Workload Intake (`POST /api/intake`):** Paste plain-English architecture notes (`15..4,000` chars); OpenAI `gpt-4o-mini` (primary) or Google `@google/genai` `gemini-helium` (fallback, `store: false`) extracts structured fields and routes incomplete fields to `/review`.
- **3-Tier Workload Recommendations (`src/lib/recommendations.ts`):** Generates *Best Quality*, *Best Balance*, and *Lowest Suitable Cost* alternatives per workload with transparent capability, latency, context, and evidence disclosures.
- **3 Portfolio Scenarios + Interactive Browser Simulator (`/report/:id`):** Compare *Conservative*, *Balanced*, and *Aggressive* portfolios side by side and toggle Replacement, Routing, Caching, Batching, and the optional hypothetical `20%` Meterline commitment overlay live via pure TypeScript (`recalculateWithSimulator()`).
- **Live Overview Cost Receipt Preview (`/`):** Interactive estimator scaling monthly volume (`100K`–`5M` requests) across 5 hero models directly on the landing page.
- **Model & Pricing Transparency Catalog (`/models`):** Filterable, searchable 31-model registry displaying pricing, batch/cache specs, context limits, verification status badges, and direct links to official provider pricing docs.
- **Private-by-Default Receipts & `?public=1` Sanitization:** Private reports block `?public=1` access with HTTP `403 FORBIDDEN`; enabled public links strip confidential workload `notes` and redact credential/email substrings.
- **Lazy PDF, CSV, JSON & Email Delivery:** Dynamically loads `jspdf` on demand for multi-page A4 receipts, offers one-click CSV/JSON exports, and sends verified `/report/:id?public=1` summaries via Resend with `409 CONFLICT` duplicate protection.
- **Production Guardrails:** Atomic `$5.00/day` UTC AI spending ledger (`reserve → reconcile / rollback`), IP sliding-window rate limiting, `512 KB` payload cap, credential regex rejection, and Supabase RLS isolation with zero-setup `.data/routereceipt.json` local fallback.

---

## 4. System Architecture & Diagrams

### End-to-End Application Architecture

```mermaid
flowchart TB
    subgraph Client["Browser SPA (React 19 + Vite 8 + Tailwind CSS v4)"]
        UI["Routes: /, /analyze, /review, /results, /report/:id, /models, /reports, /privacy"]
        Sim["Zero-API Lever Simulator (recalculateWithSimulator)"]
        Export["Lazy PDF (jspdf) / CSV / JSON"]
    end

    subgraph Server["Express Server (server.ts) & Vercel Serverless (api/index.ts)"]
        Headers["Security Headers + 512KB JSON Cap + /api/* 404 Guard"]
        RL["Sliding-Window IP Rate Limiter (src/server/rateLimit.ts)"]
        Zod["Shared Zod Schemas + Credential Pattern Rejection (src/lib/schemas.ts)"]
        Engine["Deterministic Cost Engine + 31-Model Catalog + Recommendations"]
        AI["AI Orchestrator (src/server/aiService.ts) + Atomic $5/day UTC Budget (budget.ts)"]
        Persist["Storage Adapter (db.ts) + Public Sanitizer (sanitize.ts) + Email (emailService.ts)"]
    end

    subgraph External["External & Local Infrastructure"]
        Supa["Supabase PostgreSQL (4 tables, 5 RPCs, RLS service_role only)"]
        Local[".data/routereceipt.json (Atomic Local Fallback)"]
        OAI["OpenAI API (gpt-4o-mini)"]
        Gem["Google @google/genai (gemini-helium, store: false)"]
        Res["Resend HTTP API (10s timeout)"]
    end

    UI -->|"HTTPS JSON (<= 512KB)"| Headers
    Headers --> RL --> Zod
    Zod --> Engine
    Zod --> AI
    Zod --> Persist
    Sim -.->|"In-browser deterministic TS"| Engine
    Export -.->|"Dynamic import on click"| UI
    AI --> OAI
    AI --> Gem
    Persist --> Supa
    Persist -.->|"When SUPABASE_* unset"| Local
    Persist --> Res
```

### AI Intake & Single-Pass Optimization Pipeline

```mermaid
flowchart LR
    Input["Plain-English Prompt / Manual Form"] --> IntakeCheck{"AI Intake Used?"}
    IntakeCheck -->|Yes| Reserve["Atomic Budget Reserve ($5/day UTC cap)"]
    Reserve --> Extract["OpenAI gpt-4o-mini / Gemini gemini-helium"]
    Extract --> Normalize["normalizeParsedPayload() + postValidateIntakeExtraction()"]
    Normalize -->|"Missing numbers or ambiguous model"| Review["/review Clarification Queue"]
    IntakeCheck -->|No| Review
    Review -->|"Strict Zod Validation (<=12 workloads)"| EngineStart["Baseline Spend Calculation"]
    EngineStart --> Step1["1. Model Replacement (Capability & Quality Fit)"]
    Step1 --> Step2["2. Mixed-Model Routing (100% Split Validation)"]
    Step2 --> Step3["3. Input Prompt Caching (Prefix Min + Write/Storage Fees + Break-Even)"]
    Step3 --> Step4["4. Async Batch Processing (Non-Realtime, Excludes DeepSeek & Unverified)"]
    Step4 --> Output["Receipt: 3 Tiers, 3 Scenarios, Simulator, Optional 20% Meterline Overlay"]
```

---

## 5. Complete Tech Stack

All dependency versions below are verified directly against [`package.json`](./package.json):

| Layer | Technology | Verified Version (`package.json`) | Purpose in RouteReceipt |
|---|---|---|---|
| **UI Framework** | React & React DOM | `^19.0.1` | Multi-route SPA with `React.lazy` route splitting & `Suspense` |
| **Language** | TypeScript | `^7.0.2` (dev) | Strict type checking (`tsc --noEmit --noUnusedLocals --noUnusedParameters`) |
| **Bundler** | Vite & `@vitejs/plugin-react` | `^8.3.0` / `^6.1.1` | Code-split production build into `dist/` & Vite middleware in dev |
| **Styling** | Tailwind CSS (`@tailwindcss/vite`, `tailwindcss`, `autoprefixer`) | `^4.3.3` / `^10.4.21` | Zero-inline-style utility styling via `src/index.css` |
| **Icons** | `lucide-react` | `^0.546.0` | UI iconography and chart/receipt indicators |
| **PDF Generation** | `jspdf` | `^4.2.1` | Lazy-loaded multi-page A4 client-side PDF receipts (`src/lib/pdfReport.ts`) |
| **Schema Validation** | `zod` | `^4.6.7` | Shared client/server runtime validation & API payload parsing (`src/lib/schemas.ts`) |
| **Backend Server** | `express` & `@types/express` | `^4.21.2` / `^4.17.21` | Unified REST API, static dist serving, security middleware (`server.ts`, `api/index.ts`) |
| **AI SDK & REST** | `@google/genai` & OpenAI REST `fetch` | `^2.4.0` | `gemini-helium` intake fallback/audits (`store: false`); `gpt-4o-mini` intake primary |
| **Database** | Supabase PostgreSQL (REST + RPC) / Local JSON | REST v1 + SQL | Persistent `reports`, `leads`, `action_counters`, `ai_budget`; `.data/routereceipt.json` fallback |
| **Transactional Email** | Resend HTTP API | `v1` (`fetch`) | Report share emails with `10s` timeout and `409` duplicate protection |
| **Dev & Test Runner** | `tsx`, `esbuild`, `dotenv` | `^4.21.0` / `^0.25.0` / `^17.2.3` | Local dev server (`tsx server.ts`), env loading, Node `tsx --test` test suite |

---

## 6. Deterministic Optimization Pipeline

All financial math resides in [`src/lib/engine.ts`](./src/lib/engine.ts) (`calculatePortfolioOptimization()` and `recalculateWithSimulator()`):

1. **Baseline Spend Calculation:** Computes `(monthlyRequests × avgInputTokens × inputPer1M) / 1,000,000 + (monthlyRequests × avgOutputTokens × outputPer1M) / 1,000,000` using `getEffectiveModelRates()`.
2. **Sequential Single-Pass Optimization (Zero Double-Counting):**
   - **Stage 1 — Model Replacement:** Selects the primary `recommendedModelId` using `selectWorkloadRecommendations()` respecting task category, required capability tags, `minContextWindow`, quality tolerance (`strict`, `balanced`, `aggressive`), latency requirements, and `allowCrossProvider`. Savings are deducted from baseline spend to produce the post-replacement spend.
   - **Stage 2 — Mixed-Model Routing:** Splits non-realtime/eligible complexity shares across simple, balanced, and complex models (requiring integer splits to sum strictly to `100%`) against a verified fallback model, applied to remaining spend.
   - **Stage 3 — Input Prompt Caching:** Evaluates `repeatedInputPct` (`0–95%`) against provider minimum prefix lengths (`64` DeepSeek, `512` Anthropic/Mistral, `1,024` OpenAI/Google). Accounts for cache read discounts, cache write premiums (`1.25x` 5m TTL on Anthropic), Google `$1.00 / 1M cached tokens / hour` storage costs, and enforces a **break-even guard** (skips caching when write/storage costs exceed gross read savings).
   - **Stage 4 — Async Batch Processing:** Applies provider batch rates (`50%` discount) strictly to the `batchEligiblePct` share of non-realtime workloads where `supportsBatch === true`. Excludes DeepSeek (`supportsBatch: false`) and unverified models.
3. **Modeled Provider Pricing Exceptions (`getEffectiveModelRates()` in [`src/lib/models.ts`](./src/lib/models.ts)):**
   - **Anthropic Claude Haiku 5.5 (`>100K` tokens):** Steps up from `$0.10 / $0.50` (`$0.01` cache read) to `$0.50 / $2.50` (`$0.05` cache read, `$0.625` cache write) per `1M` tokens.
   - **Google Gemini 2.5 Pro (`>200K` tokens):** Steps up from `$1.25 / $10.00` to `$2.50 / $15.00` (`$0.25` cache read) per `1M` tokens.
   - **Google Explicit Context Caching:** Adds `$1.00 / 1M cached tokens / hour` storage overhead.
   - **DeepSeek Peak/Off-Peak Billing:** Rates reflect Peak UTC ceilings (`01:00–04:00` and `06:00–10:00` UTC weekdays; Off-Peak is 50% lower). Batch API is disabled (`supportsBatch: false`).
   - **Hidden Reasoning Tokens (`o1`, `o3-mini`, `gemini-3.5-flash`):** Surfaces explicit notices that internal reasoning tokens bill at `outputPer1M`.
4. **Optional Hypothetical 20% Meterline Overlay:** Isolated from primary model/lever totals (`applyMeterlineDiscount` toggleable in `ReportPage.tsx`), clearly labeled as an **estimated enterprise commitment assumption**.
5. **3-Tier Recommendations & Portfolio Scenarios (`src/lib/recommendations.ts`):**
   - **Per-Workload Tiers:** `Best Quality`, `Best Balance`, `Lowest Suitable Cost`.
   - **Portfolio Scenarios:** `CONSERVATIVE` (strict drop-in/no cross-provider aggressive switching), `BALANCED` (recommended production savings), `AGGRESSIVE` (maximum cost reduction).

---

## 7. Supported AI Models & Providers Catalog

RouteReceipt includes **31 LLM entries across 6 providers** verified against official provider pricing documentation on **`2026-12-18`** ([`src/lib/models.ts`](./src/lib/models.ts), [`PRICING_SOURCES.md`](./PRICING_SOURCES.md), [`MODEL_TIERS.md`](./MODEL_TIERS.md)).

### Catalog Summary by Provider (`GET /api/models`)

| Provider | Total Entries | Verified & Available (Targets) | Deprecated (`verified`) | Outdated (`deprecated`/`retired`) | Unavailable (`retired`) | Unverified (`available`) | Representative Active Models |
|---|---:|---:|---:|---:|---:|---:|---|
| **OpenAI** | `7` | `7` | `0` | `0` | `0` | `0` | `gpt-4o`, `gpt-4.1`, `gpt-4.1-mini`, `gpt-4o-mini`, `gpt-4.1-nano`, `o1`, `o3-mini` |
| **Anthropic** | `7` | `3` | `0` | `0` | `4` | `0` | `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5` *(plus 4 retired 3.x baselines)* |
| **Google** | `5` | `1` | `1` | `2` | `1` | `0` | `gemini-3.5-flash` *(plus deprecated `gemini-2.5-flash-lite` & 3 retired baselines)* |
| **Mistral** | `5` | `2` | `0` | `3` | `0` | `0` | `mistral-large-latest` (Large 4), `mistral-small-latest` (Small 4) *(plus 3 outdated baselines)* |
| **DeepSeek** | `4` | `2` | `0` | `2` | `0` | `0` | `deepseek-v4-pro`, `deepseek-flash` *(plus retired `deepseek-r1` & `deepseek-v3`)* |
| **Together AI** | `3` | `1` | `0` | `0` | `0` | `2` | `llama-3.1-8b-turbo` *(plus unverified `llama-3.3-70b-turbo` & `qwen-2.5-72b-turbo`)* |
| **Total** | **`31`** | **`16`** | **`1`** | **`7`** | **`5`** | **`2`** | **Strict safety gate: only `16` (`verified` + `available`) can be recommended** |

> **Recommendation Safety Gate (`isModelEligibleForRecommendation()`):** Legacy, deprecated, retired, outdated, and unverified models (`15` total) remain selectable **only** as a user's current production baseline so teams on legacy endpoints can model migrations accurately, and are **strictly blocked** from recommendation targets. Six entries explicitly record `missingPricingFields` for full pricing audit transparency.

---

## 8. AI Intake & Rollout Brief Pipeline

AI is strictly scoped to **structured extraction** and **optional qualitative engineering briefs** ([`src/server/aiService.ts`](./src/server/aiService.ts), [`PROMPTS.md`](./PROMPTS.md)):

- **Primary Intake (`POST /api/intake`):** Uses OpenAI `gpt-4o-mini` (`response_format: { type: 'json_object' }`, `temperature: 0.1`), with automatic or selectable fallback to Google `@google/genai` `gemini-helium` (`interactions.create`, `thinking_level: 'low'`, `store: false`). Both enforce a `25s` timeout and up to `2` transient retries with exponential backoff.
- **Dynamic Prompt Construction (`buildIntakeSystemPrompt()`):** Injects all `31` catalog model IDs, `11` valid workload categories, `3` quality levels, `6` constraints, and `4` latency tiers dynamically from code so prompt enums never drift from the catalog.
- **Three Anti-Hallucination Rules:**
  1. Never invent or guess missing numeric volumes (`monthlyRequests`, `avgInputTokens`, `avgOutputTokens`, `repeatedInputPct`, `batchEligiblePct`)—return `null`.
  2. Never assume a specific model when only a provider family is named (`"Claude"`, `"OpenAI"`, `"Gemini"`)—keep `provider` populated and set `currentModelId` to `null`.
  3. Surface every missing field in `missingFields` and `clarificationQuestions`.
- **Server-Side Normalization & Post-Validation:** `IntakeRequestSchema` rejects raw API keys (`sk-*`, `AIza*`, etc.) and enforces `15..4,000` characters before inference. After receiving JSON, `normalizeParsedPayload()` coerces invalid numbers/enums to `null`, `IntakeExtractionResultSchema` validates structure, and deterministic `postValidateIntakeExtraction()` audits every workload and populates missing prompts before `/review`.
- **Optional Architecture Audit (`POST /api/ai-audit`):** Calls `@google/genai` `gemini-helium` (`store: false`) with exact calculated workload token volumes and attaches `aiReview` to the saved report when `reportId` is provided.

---

## 9. Security, Privacy & Atomic Budget Controls

- **HTTP Hardening (`server.ts`):** Sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()` while preserving iframe compatibility. Caps JSON payloads at `512kb` (`413 PAYLOAD_TOO_LARGE`) and maps malformed JSON to structured `400 INVALID_REQUEST` responses.
- **Credential-Pattern Blocking (`src/lib/schemas.ts`):** `containsCredentialPattern()` rejects `sk-...`, `sk-proj-...`, `AIza...`, `re_...`, `sb_secret_...`, Bearer tokens, and JWT-shaped strings inside intake descriptions, workload notes, and lead notes before persistence or upstream AI calls.
- **Public Receipt Sanitization (`?public=1`, [`src/server/sanitize.ts`](./src/server/sanitize.ts)):**
  - Private reports (`isPublic: false`, the default) return HTTP `403 FORBIDDEN` when queried with `?public=1`.
  - Enabled public reports run through `sanitizeReportForPublic()`, which replaces confidential workload `notes` with an explicit omission notice, removes `shareToken`, redacts embedded credential patterns or email addresses inside public text fields, and appends `PUBLIC_REPORT_VISIBILITY_POLICY`.
- **Atomic `$5.00/day` UTC AI Spend Guard ([`src/server/budget.ts`](./src/server/budget.ts)):**
  - Calls `reserveAiBudgetForCall(provider, estimatedUsd)` **before** any OpenAI/Gemini request. Rejects requests with `429 AI_BUDGET_EXHAUSTED` if `spent + reserved + estimated > dailyCapUsd` (defaults to `$5.00` UTC/day via `AI_DAILY_BUDGET_USD`).
  - Reconciles actual token spend (`reconcileAiBudgetAfterCall()`) on success or deterministically refunds the reservation (`rollbackAiBudgetReservation()`) on error/timeout. Concurrency-safe in both PostgreSQL (`pg_advisory_xact_lock`) and local JSON (`withStoreLock` FIFO mutex).
- **IP Sliding-Window Rate Limiting ([`src/server/rateLimit.ts`](./src/server/rateLimit.ts)):** Enforces per-route quotas across AI, report, lead, and budget endpoints (`429 RATE_LIMIT_EXCEEDED`).
- **Safe Logging (`safeLog` in [`src/server/errors.ts`](./src/server/errors.ts)):** Redacts API keys, authorization headers, and PII patterns before writing structured logs.

---

## 10. Project Structure & Key Files

```text
RouteReceipt/
├── api/
│   └── index.ts                   # Vercel serverless entry wrapping server.ts createApp()
├── supabase/
│   └── schema.sql                 # 4 tables, 3 triggers, 5 SECURITY DEFINER RPCs, RLS policies
├── src/
│   ├── App.tsx                    # React 19 SPA router (8 routes, lazy loading, TopNav)
│   ├── main.tsx                   # React root mount
│   ├── index.css                  # Tailwind CSS v4 + design tokens
│   ├── components/
│   │   ├── OverviewPage.tsx       # Landing page, Live Cost Receipt Preview, 3 presets, FAQ
│   │   ├── AnalyzerPage.tsx       # Manual workload editor (<=12) & AI natural-language intake
│   │   ├── ReviewPage.tsx         # AI extraction audit, missing-field clarification queue
│   │   ├── ReportPage.tsx         # KPI dashboard, 3-tier cards, simulator, PDF/CSV/JSON, ?public=1, email
│   │   ├── ReportCharts.tsx       # 5 responsive cost, lever, workload, provider & scenario charts
│   │   ├── ModelsPage.tsx         # Filterable 31-model catalog & pricing verification audit view
│   │   ├── ReportsListPage.tsx    # Saved report library, privacy badges, public/delete actions
│   │   ├── PrivacyPage.tsx        # Data privacy architecture, ?public=1 policy & AI budget live view
│   │   └── TopNav.tsx             # Navigation bar & integration status badge
│   ├── lib/
│   │   ├── engine.ts              # Deterministic single-pass optimization engine & simulator
│   │   ├── models.ts              # 31-model catalog, verification metadata & provider exceptions
│   │   ├── recommendations.ts     # Best Quality / Best Balance / Lowest Suitable Cost selector
│   │   ├── schemas.ts             # Shared Zod schemas, credential blocker & 14 ApiErrorCodes
│   │   ├── pdfReport.ts           # Multi-page A4 client PDF generator (lazy jspdf)
│   │   └── format.ts              # Currency/number formatters & CSV/JSON export helpers
│   └── server/
│       ├── aiService.ts           # OpenAI gpt-4o-mini & Gemini gemini-helium intake + rollout brief
│       ├── budget.ts              # Atomic $5/day UTC budget reservation, reconciliation & rollback
│       ├── db.ts                  # Supabase REST/RPC adapter + .data/routereceipt.json fallback
│       ├── emailService.ts        # Resend HTTP API client (10s timeout) & receipt URL builder
│       ├── rateLimit.ts           # Sliding-window IP rate limiter backed by DB/JSON counters
│       ├── sanitize.ts            # ?public=1 report sanitizer & visibility policy
│       └── errors.ts              # AppError, fetchWithTimeout & credential-redacting safeLog
├── tests/
│   ├── engine.test.ts             # 15 unit tests: math, routing, caching, batching, 31-model catalog
│   ├── reportingSecurity.test.ts  # 5 tests: PDF binary, concurrency budget guard, ?public=1, Resend, regex
│   └── e2eJourney.test.ts         # 4 tests: intake, Supabase header contract, rate limits, 13-step E2E
├── .github/workflows/ci.yml       # GitHub Actions: tsc, lint, build & 24 automated tests
├── server.ts                      # Express server entrypoint (API + Vite dev / dist prod SPA)
├── vite.config.ts                 # Vite 8 configuration
├── vercel.json                    # Vercel routes (/api/* -> /api/index, /* -> /index.html)
├── package.json                   # Scripts & dependencies
├── .env.example                   # Environment template (server-side variables only)
├── .gitignore                     # Excludes node_modules/, dist/, .env*, .data/, .vercel/, logs
└── [17 Root Markdown Docs]       # ARCHITECTURE.md, RETRO.md, TESTS.md, PRICING_SOURCES.md, etc.
```

---

## 11. Backend API Reference

Express exposes `12` route handlers across `9` path patterns (`server.ts`, mirrored in `api/index.ts`), plus an `/api/*` JSON `404` catch-all:

| Method & Path | Rate Limit | Request / Query Params | Success Status | Behavior & Error Codes |
|---|---|---|---|---|
| `GET /api/health/integrations` | Unthrottled | — | `200 OK` | Returns boolean readiness (`supabaseConfigured`, `openaiConfigured`, `geminiConfigured`, `resendConfigured`, `storageBackend`) — never exposes secrets |
| `GET /api/ai-budget` | `60 / 60s` (`budget-read`) | — | `200 OK` | Returns UTC date AI spent USD, reserved USD, remaining USD, `$5.00` cap, request count & disclosure |
| `GET /api/models` | Unthrottled | — | `200 OK` | Returns `providers` (`6`), catalog health `summary`, and all `31` `models` |
| `POST /api/intake` | `20 / 60s` (`intake`) | `{ description (15..4000), companyName?, preferredAiProvider? }` | `200 OK` | Extracts workloads via `gpt-4o-mini` / `gemini-helium` without guessing metrics (`400`, `429`, `503`, `502`/`504`) |
| `POST /api/analyze` | `40 / 60s` (`analyze`) | `AnalyzeRequestSchema` (`1..12` workloads, `persistReport?`) | `201 Created` / `200 OK` | Runs deterministic `calculatePortfolioOptimization()`; saves report if `persistReport !== false` |
| `POST /api/reports` | `30 / 60s` (`reports-write`) | `CreateReportRequestSchema` | `201 Created` | Computes optimization receipt and persists directly |
| `GET /api/reports` | `120 / 60s` (`reports-read`) | Optional `?publicOnly=1` | `200 OK` | Lists reports (`?publicOnly=1` filters `isPublic` & sanitizes via `sanitizeReportForPublic()`) |
| `GET /api/reports/:id` | `120 / 60s` (`reports-read`) | `:id` (`^[a-zA-Z0-9_-]{4,64}$`), optional `?public=1` | `200 OK` | Returns receipt (`?public=1` returns `403 FORBIDDEN` if private, else strips notes & returns visibility policy) |
| `PATCH /api/reports/:id` | `30 / 60s` (`reports-write`) | `{ isPublic: boolean }` | `200 OK` | Toggles public link sharing (`400`, `404`) |
| `DELETE /api/reports/:id` | `30 / 60s` (`reports-write`) | `:id` | `200 OK` | Deletes saved report (`400`, `404`) |
| `POST /api/ai-audit` | `12 / 60s` (`ai-audit`) | `AiAuditRequestSchema` (`reportId?`, metrics) | `200 OK` | Generates Gemini rollout brief (`store: false`) and attaches `aiReview` to report (`400`, `429`, `503`, `502`/`504`) |
| `POST /api/lead` | `10 / 60s` (`lead`) | `LeadSchema` (`name`, optional `email`, `company`, `role`, `reportId`, `sendEmail`, `notes`) | `201 Created` | Enforces `409 CONFLICT` duplicate guard; sends Resend email if requested or saves `skipped_no_email` (`503` if key missing, `502` on Resend rejection) |

### Standardized `ApiErrorCode` Values (`src/lib/schemas.ts`)

`INVALID_REQUEST` (`400`) · `FORBIDDEN` (`403`) · `NOT_FOUND` (`404`) · `CONFLICT` (`409`) · `PAYLOAD_TOO_LARGE` (`413`) · `RATE_LIMIT_EXHAUSTED` / `RATE_LIMIT_EXCEEDED` / `AI_BUDGET_EXHAUSTED` (`429`) · `INTERNAL_ERROR` / `DATABASE_ERROR` (`500`) · `AI_PROVIDER_ERROR` / `EMAIL_DELIVERY_ERROR` (`502`) · `MISSING_CREDENTIALS` (`503`) · `UPSTREAM_TIMEOUT` (`504`).

---

## 12. Database Schema & Persistence Layer

Defined in [`supabase/schema.sql`](./supabase/schema.sql) and accessed via [`src/server/db.ts`](./src/server/db.ts):

### PostgreSQL Tables (`4`) & Triggers (`3`)

1. **`public.reports`:** Stores optimization reports (`id`, `company_name`, `allow_cross_provider`, `quality_tolerance`, `baseline_monthly`, `optimized_monthly`, `savings_percent`, `is_public`, `share_token`, full JSONB `payload`, timestamps + `trg_reports_updated_at`).
2. **`public.leads`:** Stores email deliveries & rollout inquiries (`id`, FK `report_id`, `name`, regex-checked `email`, `normalized_email`, `company`, `role`, `monthly_spend_usd`, `notes`, `report_url`, `delivery_status` `'delivered'|'failed'|'skipped_no_email'|'pending'`, `email_delivered`, `resend_message_id`, dedupe partial index).
3. **`public.action_counters`:** Sliding-window IP rate-limit counters (`counter_key`, `window_start`, `hit_count`, `trg_action_counters_updated_at`).
4. **`public.ai_budget`:** Composite PK `(budget_date, provider)` tracking `requests_count`, `tokens_used`, `estimated_cost_usd`, `reserved_cost_usd`, `daily_cap_usd` (`trg_ai_budget_updated_at`).

### Atomic `SECURITY DEFINER` RPCs (`5`) & Row Level Security

- **RPC Functions:** `increment_action_counter`, `reserve_ai_budget` (uses `pg_advisory_xact_lock` on UTC date), `reconcile_ai_budget`, `release_ai_budget`, and `record_ai_usage`.
- **RLS Isolation:** `ENABLE ROW LEVEL SECURITY` on all 4 tables, combined with `REVOKE ALL` from `PUBLIC`, `anon`, and `authenticated`. `GRANT EXECUTE` on all 5 RPCs is restricted strictly to `service_role`.
- **Automatic Local Fallback (`.data/routereceipt.json`):** When `SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is unset, `src/server/db.ts` reads/writes atomically (temp-file rename + in-process `withStoreLock` FIFO mutex, capped at `100` reports / `500` leads) and seeds `2` sample receipts (`rr-b2b-saas-sample` public, `rr-devtools-sample` private). Override storage directory via `ROUTERECEIPT_DATA_DIR`.

---

## 13. Frontend Pages, UX & Export Features

Defined in [`src/App.tsx`](./src/App.tsx):

| Route | Component | Loading | Key User Experience Capabilities |
|---|---|---|---|
| `/` | `OverviewPage` | Eager | Headline CTA (*Start Cost Audit*), interactive *Live Cost Receipt Preview* (`100K`–`5M` req/mo across 5 models), 3 preset portfolio loaders, Problem/Solution/Privacy cards, FAQ |
| `/analyze` | `AnalyzerPage` | Lazy | Dual mode: plain-English AI workload extraction (`POST /api/intake`) or manual form builder (`<=12` workloads, preset loaders) |
| `/review` | `ReviewPage` | Lazy | Surfaces AI-flagged `missingFields` & `clarificationQuestions`, lets users edit every metric before deterministic calculation |
| `/results` | `ReportPage` | Lazy | Renders latest computed report KPIs, charts, 3-tier recommendations, simulator, scenarios & exports |
| `/report/:id` | `ReportPage` | Lazy | Persistent saved receipt URL; supports `?public=1` sanitized read-only view, privacy toggle, Gemini rollout brief, email delivery |
| `/models` | `ModelsPage` | Lazy | Filterable & searchable 31-model registry with provider pricing links, exception notes & health summary badges |
| `/reports` | `ReportsListPage` | Lazy | Saved receipts library with public/private visibility badges, quick links & deletion controls |
| `/privacy` | `PrivacyPage` | Lazy | Documents server-side credential isolation, `?public=1` sanitization rules & live `$5.00/day` AI budget status |

### Export & Sharing Capabilities

- **Multi-Page A4 PDF (`src/lib/pdfReport.ts`):** Clicking **Download PDF** dynamically imports `jspdf` (`398 KiB` / `407.48 kB` chunk), sanitizes non-ASCII typography via `safeAscii()`, and outputs 7 sections: cover banner, executive KPI cards, single-pass attribution waterfall, scenario table, per-workload & 3-tier recommendations, rollout recommendations, and pricing sources/assumptions.
- **CSV & JSON Exports (`src/lib/format.ts`):** `downloadReportCsv()` and `downloadReportJson()` export structured audit tables locally.
- **Sanitized Public Receipts (`?public=1`):** One-click visibility toggle (`PATCH /api/reports/:id`) enables shareable URLs that strip internal workload notes.
- **Resend Email Delivery (`POST /api/lead`):** Emails formatted executive savings summaries and `${APP_URL}/report/${reportId}?public=1` links with `409 CONFLICT` repeat prevention.

---

## 14. Environment Variables

All environment variables are read **strictly server-side** (see [`.env.example`](./.env.example)). Client bundles contain zero API keys, and `SUPABASE_ANON_KEY` is intentionally **not used** because the browser never queries Supabase directly.

| Variable | Required? | Default / Fallback | Server Usage |
|---|---|---|---|
| `SUPABASE_URL` | Production DB | Falls back to `.data/routereceipt.json` | Supabase REST & RPC base URL (`src/server/db.ts`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Production DB | Local JSON fallback if unset | `service_role` auth for RLS-locked tables & RPCs (`src/server/db.ts`) |
| `OPENAI_API_KEY` | Optional AI Intake | `503` or Gemini fallback (`auto`) | Server-side OpenAI `gpt-4o-mini` intake (`src/server/aiService.ts`) |
| `GEMINI_API_KEY` | Optional AI Intake & Audit | `503` when requested | `@google/genai` `gemini-helium` (`store: false`, `src/server/aiService.ts`) |
| `AI_DAILY_BUDGET_USD` | Optional | `5.00` | Application-level UTC daily AI spending cap (`src/server/budget.ts`) |
| `RESEND_API_KEY` | Optional Email | `503` if email send requested | Resend HTTP API bearer key (`src/server/emailService.ts`) |
| `RESEND_FROM_EMAIL` | Optional Email | `RouteReceipt <onboarding@resend.dev>` | Verified Resend sender identity (`src/server/emailService.ts`) |
| `LEAD_NOTIFICATION_EMAIL` | Optional | Empty (disabled) | Optional internal CC/notification recipient (`src/server/emailService.ts`) |
| `APP_URL` | Production Deploy | Request host / `http://localhost:3000` | Base URL for emailed `/report/:id?public=1` links (`NEXT_PUBLIC_APP_URL` fallback supported) |
| `ROUTERECEIPT_DATA_DIR` | Optional | `<cwd>/.data` | Overrides directory for local JSON fallback store (`src/server/db.ts`) |
| `PORT` | Optional | `3000` | Express server listen port (`server.ts`) |

---

## 15. Local Setup, Build & Verification Commands

### Prerequisites

- [Bun](https://bun.sh/) (`1.2+`, repository package manager using `bun.lock`)
- Node.js `22+` (used by `tsx --test` and production runtime)

### Installation & Run

```bash
# 1. Clone and enter project directory
git clone https://github.com/vedantuj-lab/Route-Recipe.git
cd Route-Recipe

# 2. Install dependencies strictly from bun.lock
bun install --frozen-lockfile

# 3. Copy server environment template (optional—app runs locally via .data/routereceipt.json without external keys)
cp .env.example .env

# 4. Start full-stack Express + Vite dev server on http://localhost:3000
bun run dev
```

### Verification & Production Commands

```bash
# TypeScript check + strict unused locals/parameters lint gate
bunx tsc --noEmit
bun run lint

# Build production Vite client bundle into dist/
bun run build

# Run all 24 automated unit, security, concurrency & E2E tests
bun run test

# Serve compiled production dist/ + REST API on port 3000
bun run start

# Audit dependency tree
bun audit
```

---

## 16. Testing Strategy & Verification Summary

All automated tests execute via Node's native test runner (`bun run test` -> `tsx --test tests/engine.test.ts tests/reportingSecurity.test.ts tests/e2eJourney.test.ts`).

**Verified Results:** **`24 / 24 PASS across 3 suites`** (`0` failed, `0` skipped), **`0` TypeScript/lint errors**, **`0` `bun audit` vulnerabilities across `282` packages**.

| Test File | Tests | What Is Executed Real Locally | Controlled Doubles / Boundaries |
|---|---:|---|---|
| [`tests/engine.test.ts`](./tests/engine.test.ts) | `15` | Real deterministic math, `100T`-token precision, zero-token `NaN` safety, Haiku 5.5 `>100K` & Gemini 2.5 Pro `>200K` step-ups, `100%` routing splits, Google `$1/1M/hr` storage & break-even cache guard, DeepSeek batch exclusion, isolated 20% Meterline toggle, 31-model catalog URL/date/status validation | Pure in-memory TypeScript (`no mocks needed`) |
| [`tests/reportingSecurity.test.ts`](./tests/reportingSecurity.test.ts) | `5` | Real multi-page `%PDF-1.` binary generation (`>=2` pages), `10`-request concurrent atomic `$5/day` reservation race (`5` allowed, `5` `429` rejected) + rollback, `?public=1` `403` gating & `notes` sanitization, `413` body limit, credential regex blocking, `safeLog` redaction, `409` duplicate email prevention | Live Express HTTP & `.data/` local store; Resend upstream HTTP verified via controlled `globalThis.fetch` double |
| [`tests/e2eJourney.test.ts`](./tests/e2eJourney.test.ts) | `4` | Live Express + compiled `dist/index.html` serving, `503 MISSING_CREDENTIALS` when AI keys unset, live sliding-window `429 RATE_LIMIT_EXCEEDED`, 13-step E2E workflow (`/api/models` -> `/api/analyze` -> simulator -> `?public=1` -> PDF -> lead email) | OpenAI intake, Supabase REST/RPC header contract, and Resend HTTP verified via controlled `globalThis.fetch` doubles |

### Checks Not Executed in Container (Require External Provisioning)

1. **Live OpenAI Inference (`OPENAI_API_KEY` unset):** Tested via `503` missing-key check and controlled OpenAI `fetch` double.
2. **Live Gemini Inference (`POST /api/intake`, `POST /api/ai-audit`):** Automated CI avoids live paid external inference calls.
3. **Live Cloud Supabase Instance (`SUPABASE_*` unset):** [`supabase/schema.sql`](./supabase/schema.sql) RLS policies, triggers, and advisory-lock RPCs have not yet been executed against a live cloud project.
4. **Live Resend Inbox Delivery (`RESEND_API_KEY` unset):** Verified via `503` guard, `409` dedupe, and controlled `fetch` double.
5. **Headless Browser E2E & Lighthouse Audit:** `chromium` and `lighthouse` binaries are not installed in the Linux build container (`Performance`, `Accessibility`, `Best Practices`, `SEO` scores remain `PENDING` external deployment).

---

## 17. Bundle, Secret & Security Audit

Observed from `bun run build` (`vite v8.4.4`) and post-build `dist/` inspection:

- **Entry JS Bundle (`dist/assets/index-*.js`):** **`543 KiB`** (`555.64 kB` SI · `159.10 kB` gzip) — `OverviewPage` loads eagerly; secondary routes load lazily.
- **On-Demand PDF Chunk (`dist/assets/pdfReport-*.js`):** **`398 KiB`** (`407.48 kB` SI · `132.51 kB` gzip) — loaded only when clicking **Download PDF**.
- **Stylesheet (`dist/assets/index-*.css`):** **`34 KiB`** (`34.46 kB` SI · `6.93 kB` gzip).
- **Client Bundle Secret Audit:** `0` matches across `dist/` for `sk-`, `AIza`, `re_`, `sb_secret_`, or `SUPABASE_SERVICE_ROLE_KEY`.
- **Dependency Vulnerability Audit (`bun audit`):** `0` vulnerabilities across `282` packages.

---

## 18. Customer Discovery & Validation Status

> **Status: `CUSTOMER VALIDATION: PENDING`**

RouteReceipt's customer discovery framework is completely prepared inside [`CUSTOMER_CONVERSATIONS.md`](./CUSTOMER_CONVERSATIONS.md), including:

- Outreach invitation and informed-consent script.
- `11` standardized non-leading discovery questions covering current AI spend visibility, optimization tradeoffs, routing/caching blockers, data sensitivity, and feature willingness-to-pay.
- Structured note-taking templates for 3 target profiles (*Startup Founder / CTO*, *Software Engineer / AI Application Developer*, *Business Owner / Technical Decision-Maker Using AI APIs*) with privacy/non-disclosure spend brackets.

**No customer interviews have been conducted or recorded yet**, and this repository contains **zero invented participants, conversations, or quotations**.

---

## 19. Known Limitations & Production Trade-Offs

1. **No Multi-Tenant Auth / Workspace RBAC:** Saved receipts rely on cryptographically random IDs (`rr-<hex>`) and explicit `isPublic` boolean gating rather than user login accounts.
2. **In-Process / DB-Counter Rate Limiting:** IP sliding-window limits use `public.action_counters` in Supabase or `.data/routereceipt.json` in single-instance mode rather than distributed Redis edge state (multi-region serverless production deployments should pair Supabase with Vercel WAF or Upstash Redis).
3. **Manual Catalog Pricing Refresh Cadence:** Model rates are pinned to `2026-12-18` official provider docs; enterprise volume discounts beyond the optional isolated 20% Meterline overlay are not inferred automatically.
4. **Two Available Open-Weights SKUs Marked `unverified`:** Together AI's `Llama 3.3 70B Turbo` and `Qwen 2.5 72B Turbo` are excluded from recommendations until official serverless dashboard rates stabilize.
5. **External Integrations Pending Live Provisioning:** Supabase cloud project, OpenAI/Resend credentials, live Vercel URL, screenshots, demo video, and Lighthouse audit await external setup.

---

## 20. Future Roadmap

- **Phase A — Cloud Launch & Validation:** Push repository cleanly to GitHub, provision Supabase & Vercel, run live incognito/Lighthouse verification, capture 10 screenshots & 2–3 minute demo video, and complete Phase 3 customer discovery interviews.
- **Phase B — Automated Billing Ingestion:** Importers for OpenAI, Anthropic, and Google Cloud billing CSV/JSON exports to populate workloads automatically from historical invoices.
- **Phase C — Team Workspaces & Eval Guardrails:** Supabase Auth / SSO workspaces, saved historical optimization snapshots, automated golden-dataset regression hooks before swapping production models, and scheduled pricing-diff checks against official provider rate pages.

---

## 21. Development Methodology & Retrospective Summary

RouteReceipt was engineered with explicit separation between AI-assisted scaffolding (`Google AI Studio Build`) and deterministic domain verification (`tsc`, `vite build`, `tsx --test`, `bun audit`).

Key architectural takeaways documented in [`RETRO.md`](./RETRO.md), [`DEVLOG.md`](./DEVLOG.md), and [`BUILD_LOG.md`](./BUILD_LOG.md):

1. Moving from independent lever multipliers to a **single-pass sequential pipeline** prevented double-counting across replacement, routing, caching, and batching.
2. Restricting AI strictly to plain-English workload extraction (`gpt-4o-mini` / `gemini-helium`) paired with 3 anti-hallucination rules and deterministic post-validation eliminated invented metrics.
3. Locking `MODEL_CATALOG` recommendations to `verificationStatus === 'verified' && availability === 'available'` prevented suggesting retired (`Claude 3.5 Sonnet`, `Gemini 2.0 Flash-Lite`) or fluctuating endpoints.

See [`RETRO.md`](./RETRO.md) for all 5 complete developer retrospective answers.

---

## 22. Deployment Guide (GitHub, Supabase & Vercel)

Full launch checklists and demo recording plans live in [`LAUNCH_AND_VERIFICATION_PLAYBOOK.md`](./LAUNCH_AND_VERIFICATION_PLAYBOOK.md):

1. **Push Cleanly to GitHub:** Verify `bun run lint`, `bun run build`, and `bun run test` pass; confirm `.env` and `.data/` do not appear in `git status`; push to [`https://github.com/vedantuj-lab/Route-Recipe`](https://github.com/vedantuj-lab/Route-Recipe).
2. **Provision Supabase:** Create a project, run [`supabase/schema.sql`](./supabase/schema.sql) in the SQL Editor, and verify all `4` tables and RLS isolation (`anon`/`authenticated` revoked).
3. **Deploy to Vercel:**
   - Import the GitHub repository in Vercel (Preset: **Vite**; [`vercel.json`](./vercel.json) runs `bun install --frozen-lockfile` and `bun run build`, outputs `dist/`, and rewrites `/api/*` -> `/api/index`).
   - Add server-side environment variables (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `AI_DAILY_BUDGET_USD`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `APP_URL`) in **Project Settings -> Environment Variables**.
   - Deploy and run incognito end-to-end verification + `npx lighthouse <PRODUCTION_URL>`.

---

## 23. CI/CD Workflow & Repository Hygiene

- **GitHub Actions ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)):** Triggers on push and pull requests targeting `main` / `master`. Configures Node.js `22` (`actions/setup-node@v4`), installs Bun (`oven-sh/setup-bun@v2`), caches `~/.bun/install/cache` keyed on `**/bun.lock` (`actions/cache@v4`), installs strictly via `bun install --frozen-lockfile`, and runs `bunx tsc --noEmit`, `bun run lint`, `bun run build`, and `bun run test`.
- **Git Hygiene ([`.gitignore`](./.gitignore)):** Explicitly excludes `node_modules/`, `build/`, `dist/`, `coverage/`, `.DS_Store`, `*.log`, `.env*` (preserving `!.env.example`), `.data/`, `.vercel/`, and `*.tsbuildinfo`.

---

## 24. Troubleshooting & Error Handling Guide

| Symptom / Code | HTTP | Cause & Resolution |
|---|---|---|
| `MISSING_CREDENTIALS` | `503` | Requested `POST /api/intake`, `POST /api/ai-audit`, or Resend `POST /api/lead` without corresponding server key (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `RESEND_API_KEY`). Configure key in `.env` / Vercel secrets; manual modeling and PDF/CSV/JSON exports continue uninterrupted. |
| `AI_BUDGET_EXHAUSTED` | `429` | UTC daily AI spend + active reservations reached `AI_DAILY_BUDGET_USD` (`$5.00` default). Wait for `00:00 UTC` rollover or adjust limit alongside provider billing caps. |
| `RATE_LIMIT_EXCEEDED` | `429` | Single IP exceeded sliding-window endpoint cap (e.g., `20/60s` intake, `10/60s` lead email). Wait for the 60-second window reset. |
| `FORBIDDEN` on `?public=1` | `403` | Report has `isPublic: false`. Toggle public sharing ON via **Share Public Link** (`PATCH /api/reports/:id`) before distributing the `?public=1` URL. |
| `CONFLICT` on Lead Submit | `409` | Same email + `reportId` already received a delivered email within 24 hours, or same `name` + `company` + `reportId` submitted within 10 minutes. |
| `INVALID_REQUEST` (Credential Warning) | `400` | Input matched a credential/secret pattern (`sk-*`, `AIza*`, `re_*`, `sb_secret_*`). Remove secret strings from descriptions or notes before resubmitting. |
| Ephemeral Data on Vercel | — | If `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are unset, `db.ts` falls back to `.data/routereceipt.json`, which does not persist across cold serverless invocations. Provision Supabase for production. |

---

## 25. License Status, Contributing & Acknowledgments

### License Status

> **Explicit Notice:** **No `LICENSE` file currently exists in this repository.** All rights remain reserved by the repository author until an explicit open-source or commercial license file (`LICENSE`) is added.

### Contributing

1. Fork or branch from `main`, keep financial calculations strictly deterministic inside `src/lib/engine.ts`, and never store API keys in browser code (`VITE_*`).
2. Update [`PRICING_SOURCES.md`](./PRICING_SOURCES.md) and [`src/lib/models.ts`](./src/lib/models.ts) verification dates whenever adding or editing model prices.
3. Ensure `bun run lint`, `bun run build`, and `bun run test` (`24/24`) pass with zero warnings before opening a pull request.

### Official Pricing Sources & Acknowledgments

Model pricing, context tiers, prompt caching write/storage premiums, batch discounts, and deprecation statuses (`2026-12-18` verification baseline) are cited directly from official vendor pages documented in [`PRICING_SOURCES.md`](./PRICING_SOURCES.md):
- OpenAI API Pricing (`https://openai.com/api/pricing`)
- Anthropic Claude Pricing & Deprecations (`https://platform.claude.com/docs/en/about-claude/pricing`)
- Google Gemini Developer API Pricing (`https://ai.google.dev/gemini-api/docs/pricing`)
- Mistral AI Pricing & Docs (`https://mistral.ai/pricing`)
- DeepSeek API Pricing (`https://api-docs.deepseek.com/quick_start/pricing`)
- Together AI Pricing (`https://www.together.ai/pricing`)

---

## 26. Complete Documentation Index & Final Project Status

### Root Documentation Suite

[`README.md`](./README.md) · [`ARCHITECTURE.md`](./ARCHITECTURE.md) · [`START_TO_FINISH.md`](./START_TO_FINISH.md) · [`DEVLOG.md`](./DEVLOG.md) · [`BUILD_LOG.md`](./BUILD_LOG.md) · [`RETRO.md`](./RETRO.md) · [`TESTS.md`](./TESTS.md) · [`RELEASE_GATES.md`](./RELEASE_GATES.md) · [`PRICING_SOURCES.md`](./PRICING_SOURCES.md) · [`MODEL_TIERS.md`](./MODEL_TIERS.md) · [`PROMPTS.md`](./PROMPTS.md) · [`GTM.md`](./GTM.md) · [`UNIT_ECONOMICS.md`](./UNIT_ECONOMICS.md) · [`CUSTOMER_CONVERSATIONS.md`](./CUSTOMER_CONVERSATIONS.md) · [`LANDING_COPY.md`](./LANDING_COPY.md) · [`METRICS.md`](./METRICS.md) · [`LAUNCH_AND_VERIFICATION_PLAYBOOK.md`](./LAUNCH_AND_VERIFICATION_PLAYBOOK.md)

### Honest Final Project Status

| Deliverable | Status | Notes |
|---|---|---|
| **GitHub Repository URL** | **Public** | [`https://github.com/vedantuj-lab/Route-Recipe`](https://github.com/vedantuj-lab/Route-Recipe) |
| **GitHub Actions CI** | **PASS (Verified)** | `RouteReceipt CI` Run `#50602290651` on commit `da137836` (`bun install --frozen-lockfile`, lint, build, `24/24` tests) |
| **Engineering Verification** | **PASS (`24/24`)** | `bun run lint` (0 errors), `bun run build` (`dist/` built), `bun run test` (`24/24`), `bun audit` (`0` vulnerabilities) |
| **Live Vercel Deployment URL** | **`PENDING`** | Config updated for Bun (`vercel.json`, `api/index.ts`); awaiting Supabase/API provisioning & Vercel deploy |
| **Customer Validation** | **`PENDING`** | Protocol finalized in [`CUSTOMER_CONVERSATIONS.md`](./CUSTOMER_CONVERSATIONS.md); 0 interviews completed |
| **Screenshots (10 Captures)** | **`PENDING`** | Shot list defined in [`LAUNCH_AND_VERIFICATION_PLAYBOOK.md`](./LAUNCH_AND_VERIFICATION_PLAYBOOK.md) |
| **Demo Video (2–3 Minutes)** | **`PENDING`** | Timestamped narration script ready in [`LAUNCH_AND_VERIFICATION_PLAYBOOK.md`](./LAUNCH_AND_VERIFICATION_PLAYBOOK.md) |
| **Lighthouse Audit** | **`PENDING`** | `chromium`/`lighthouse` absent in build container; run after live Vercel deploy |
