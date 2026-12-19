# RouteReceipt — Complete Solution Guide

**Your AI Bill Has a Better Option.**

RouteReceipt is a full-stack LLM Cost Intelligence and Optimization Platform built to help developers, startups, and engineering teams audit token expenditure and reduce AI API bills deterministically through verified model replacement, mixed-model routing, input prompt caching, and asynchronous batch processing.

> **Core Engineering Principle:** RouteReceipt **never** uses an LLM to calculate financial numbers. Every dollar figure, token multiplication, routing split, cache write/storage deduction, batch eligibility discount, and scenario comparison executes in pure deterministic TypeScript (`src/lib/engine.ts`).

---

## 1. Project Overview & Problem Statement

### The Problem
Engineering teams routinely pick one capable frontier model (`GPT-4o`, `Claude Opus 5.5`, `o1`, `Gemini 3.5 Flash`) during prototyping and leave every production workflow—routine classification, FAQ chat, RAG synthesis, and nightly batch jobs—wired to that single endpoint indefinitely. Uncached system prefixes, zero difficulty-based routing, and synchronous calls for async workloads quietly inflate monthly LLM spend by 30–80%.

### The Solution
RouteReceipt transforms aggregate token shapes (or optional plain-English descriptions) into an auditable financial receipt:
1. **Verified Multi-Provider Catalog:** 31 catalog entries across 6 providers (`OpenAI`, `Anthropic`, `Google`, `Mistral`, `DeepSeek`, `Together AI`), blocking retired, deprecated, outdated, and unverified models from recommendation targets.
2. **Zero-Double-Counting Pipeline:** Runs Model Replacement -> Mixed-Model Routing -> Prompt Prefix Caching -> Async Batch Processing sequentially on remaining cost.
3. **3-Tier Recommendations & Live Simulator:** Compares *Best Quality*, *Best Balance*, and *Lowest Suitable Cost* options plus *Conservative / Balanced / Aggressive* scenarios with live browser simulation at `$0` API cost.
4. **Shareable Receipts, PDF & Email:** Generates private-by-default receipts, sanitized public links (`/report/:id?public=1` stripping confidential workload notes), multi-page client PDFs, CSV/JSON exports, and verified Resend email delivery.

---

## 2. Main Features Implemented

- Manual multi-workload workbench supporting up to `12` workloads, `11` categories, `3` quality tiers, `6` constraints, and `4` latency profiles (`src/components/AnalyzerPage.tsx`).
- Optional natural-language extraction (`POST /api/intake`) via OpenAI (`gpt-4o-mini`) or Gemini (`gemini-helium`) with missing-field detection (`src/server/aiService.ts`) and confirmation UI (`src/components/ReviewPage.tsx`).
- Deterministic optimization math handling provider exceptions (`>100K` Anthropic Haiku 5.5 step-up, `>200K` Gemini 2.5 Pro tier, Google `$1.00/1M/hr` cache storage, DeepSeek `supportsBatch: false`) and isolated hypothetical `20%` Meterline commitment overlay (`src/lib/engine.ts`).
- Optional Gemini rollout brief (`POST /api/ai-audit`, `store: false`) guarded by an atomic `$5.00/day` UTC AI spending cap (`src/server/budget.ts`).
- Code-split multi-page React SPA (`React.lazy` routes + dynamic `jspdf` PDF chunk).
- Supabase PostgreSQL persistence with strict Row Level Security (`REVOKE ALL` for `anon`/`authenticated`) and automatic `.data/routereceipt.json` local fallback.
- Security controls: `512 KB` body caps, IP sliding-window rate limiting, raw credential pattern rejection, safe token-redacting logs (`safeLog`), and `409` duplicate email protection.

---

## 3. Technology Stack & System Architecture

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, `jspdf` (code-split)
- **Validation:** Zod (`src/lib/schemas.ts`)
- **Backend & Serverless:** Express (`server.ts`, Vercel `/api/index.ts`)
- **AI Integrations:** OpenAI REST API (`gpt-4o-mini`) & `@google/genai` (`gemini-helium`)
- **Database & Email:** Supabase PostgreSQL (REST + `service_role` RPCs) with local JSON fallback; Resend HTTP API
- **Testing & CI:** Node `tsx --test` (`24` automated tests across 3 suites) + GitHub Actions (`.github/workflows/ci.yml`)

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for system architecture diagrams, module boundaries, and API specifications.

---

## 4. Installation & Environment Configuration

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template for local secrets
cp .env.example .env
```

### Verified Environment Variables (Read in Server Code Only)
| Variable | Scope | Purpose |
|---|---|---|
| `SUPABASE_URL` | Server-only | Supabase project URL (uses `.data/routereceipt.json` fallback if unset) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only | Supabase service-role key for REST & atomic budget RPCs (`SUPABASE_ANON_KEY` is not used) |
| `OPENAI_API_KEY` | Server-only | Optional OpenAI `gpt-4o-mini` natural-language workload extraction |
| `GEMINI_API_KEY` | Server-only | Optional Gemini intake fallback & engineering architecture audit (`store: false`) |
| `AI_DAILY_BUDGET_USD` | Server-only | Application UTC daily AI spending safeguard (defaults to `5.00`) |
| `RESEND_API_KEY` | Server-only | Resend HTTP API key for saved report link delivery |
| `RESEND_FROM_EMAIL` | Server-only | Verified Resend sender identity |
| `LEAD_NOTIFICATION_EMAIL` | Server-only | Optional internal copy recipient for lead inquiries |
| `APP_URL` | Server-only | Production base URL (`https://...`) for emailed `/report/:id?public=1` links |

---

## 5. Local Development & Testing Instructions

```bash
# Start full-stack Express + Vite dev server on port 3000
npm run dev

# Strict TypeScript & unused symbol check
npm run lint

# Run all 24 automated tests (engine math, reporting/security/budget, controlled integration & E2E)
npm test

# Build optimized production assets into dist/
npm run build

# Run production Express server locally against built dist/
npm run start
```

See [`TESTS.md`](./TESTS.md) for detailed results and explicit boundaries between local execution and controlled test doubles.

---

## 6. Deployment Instructions (GitHub, Supabase & Vercel)

Full step-by-step commands, secret audit, incognito QA checklist, and Lighthouse instructions live in [`LAUNCH_AND_VERIFICATION_PLAYBOOK.md`](./LAUNCH_AND_VERIFICATION_PLAYBOOK.md):
1. Push repository cleanly to a **public GitHub repository** (confirm `.env` and `.data/` are ignored by `.gitignore`).
2. Run [`supabase/schema.sql`](./supabase/schema.sql) in Supabase SQL Editor (`reports`, `leads`, `action_counters`, `ai_budget` + RLS).
3. Import repo to **Vercel** (`vercel.json` builds `dist/` and routes `/api/*` -> `api/index.ts`), add server-side environment variables, and deploy.

---

## 7. Public Links, Screenshots & Demo Video Status

- **Public GitHub Repository URL:** **`PENDING`** *(To be added after running `git push -u origin main` and confirming public visibility)*
- **Live Vercel Production URL:** **`PENDING`** *(To be added after Vercel deployment and incognito smoke testing; container dev preview URL is `https://ais-dev-g4mroc3lniovaxcrlfvjzr-608469902374.asia-east1.run.app`)*
- **Screenshots (`10` Required Real Captures):** **`PENDING`** *(Capture list documented in [`LAUNCH_AND_VERIFICATION_PLAYBOOK.md`](./LAUNCH_AND_VERIFICATION_PLAYBOOK.md))*
- **Demo Video (2–3 Minutes):** **`PENDING`** *(Full recording plan and narration script prepared in [`LAUNCH_AND_VERIFICATION_PLAYBOOK.md`](./LAUNCH_AND_VERIFICATION_PLAYBOOK.md))*

---

## 8. Known Limitations & Future Improvements

### Known Limitations
- Multi-user authentication and workspace RBAC are not yet implemented; receipts rely on unique report IDs and explicit `isPublic` gating.
- Rate limiting uses database `action_counters` in Supabase or local JSON in single-instance mode rather than distributed Redis edge state.
- Catalog accuracy depends on periodic manual verification against provider docs (`2026-12-18` baseline); custom negotiated enterprise discounts are modeled only when explicitly toggled.
- Live SaaS credentials (`SUPABASE_URL`, `OPENAI_API_KEY`, `RESEND_API_KEY`) and headless Lighthouse scores are pending external provisioning and deployment.

### Future Improvements
- Supabase Auth / SSO workspaces with team-level historical spend comparisons.
- CSV/JSON billing invoice importers for OpenAI, Anthropic, and Google Cloud billing exports.
- Automated eval-set regression harnesses to validate *Best Balance* migrations before production cutover.
- Scheduled automated pricing diff alerts against official provider rate pages.

---

## 9. Complete Documentation Index

- [`README.md`](./README.md) · [`ARCHITECTURE.md`](./ARCHITECTURE.md) · [`DEVLOG.md`](./DEVLOG.md) · [`BUILD_LOG.md`](./BUILD_LOG.md) · [`RETRO.md`](./RETRO.md) · [`TESTS.md`](./TESTS.md) · [`PRICING_SOURCES.md`](./PRICING_SOURCES.md) · [`MODEL_TIERS.md`](./MODEL_TIERS.md) · [`PROMPTS.md`](./PROMPTS.md) · [`GTM.md`](./GTM.md) · [`UNIT_ECONOMICS.md`](./UNIT_ECONOMICS.md) · [`CUSTOMER_CONVERSATIONS.md`](./CUSTOMER_CONVERSATIONS.md) · [`LANDING_COPY.md`](./LANDING_COPY.md) · [`METRICS.md`](./METRICS.md)
- Operational Guides: [`LAUNCH_AND_VERIFICATION_PLAYBOOK.md`](./LAUNCH_AND_VERIFICATION_PLAYBOOK.md) · [`START_TO_FINISH.md`](./START_TO_FINISH.md) · [`RELEASE_GATES.md`](./RELEASE_GATES.md)
