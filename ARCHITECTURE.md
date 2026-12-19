# RouteReceipt System Architecture

## 1. Architectural Boundaries

RouteReceipt enforces strict separation between client UI rendering, deterministic financial arithmetic, input validation, server-side AI/email orchestration, and database persistence.

| Layer | Responsibility | Key Files |
|---|---|---|
| Frontend SPA | Landing overview, manual & AI intake forms, workload review, interactive charts, PDF/CSV/JSON exports, public view | `src/App.tsx`, `src/components/*.tsx`, `src/lib/format.ts`, `src/lib/pdfReport.ts` |
| Deterministic Math | Pure TypeScript token cost calculations, single-pass lever reconciliation, 3-tier recommendations, scenarios | `src/lib/engine.ts`, `src/lib/recommendations.ts` |
| Model Catalog | Verified rate cards, availability flags, context-window thresholds, provider exception helpers | `src/lib/models.ts` |
| Shared Validation | Zod schemas, strict email & ID formats, raw credential rejection rules | `src/lib/schemas.ts` |
| HTTP Server & Security | Security headers, 512KB payload limit, rate limiting, public sanitization, typed error mapping | `server.ts`, `api/index.ts`, `src/server/errors.ts`, `src/server/rateLimit.ts`, `src/server/sanitize.ts` |
| AI Orchestration & Budget | OpenAI & Gemini extraction/audit calls, bounded transient retries, atomic `$5/day` UTC reservation/reconciliation/rollback | `src/server/aiService.ts`, `src/server/budget.ts` |
| Persistence & Email | Supabase REST/RPC adapter with automatic local JSON fallback + mutex locking; Resend HTTP API client | `src/server/db.ts`, `src/server/emailService.ts`, `supabase/schema.sql` |

## 2. Deterministic Optimization Pipeline (Zero Double-Counting)

Every workload runs sequentially through a single reconciliation pipeline so savings from one lever only apply to the cost remaining after prior stages:

1. **Stage 0 — Baseline Expenditure:**
   `Monthly Input Cost = (Requests * Avg Input Tokens * Input $/1M) / 1,000,000`
   `Monthly Output Cost = (Requests * Avg Output Tokens * Output $/1M) / 1,000,000`
   Applies `getEffectiveModelRates()` for provider-specific rules (e.g., Anthropic Haiku 5.5 `>100K` tier, Gemini 2.5 Pro `>200K` tier).
2. **Stage 1 — Model Replacement:** Evaluates verified, available endpoints matching workload task, context window, constraints, and quality tolerance (`strict`, `balanced`, `aggressive`).
3. **Stage 2 — Mixed-Model Routing:** Splits traffic deterministically across simple, balanced, and complex tiers totaling 100%, preserving a fallback model.
4. **Stage 3 — Input Prompt Caching:** Applies provider minimum prefix rules, cache hit read discounts, cache write overhead (where billed, e.g., Anthropic 5m TTL), and storage fees (Google explicit context caching `$1.00 / 1M / hour`) with a net break-even guard.
5. **Stage 4 — Async Batch Processing:** Discounts only eligible non-realtime traffic when `supportsBatch === true` (e.g., 50% batch discount; DeepSeek excluded).
6. **Optional Commitment Overlay:** Disabled by default (`false`) and isolated as a hypothetical assumption (`20%` Meterline commitment) outside verified savings totals.

## 3. API Routes

- `GET /api/health/integrations` — Read-only boolean flags for Supabase, OpenAI, Gemini, and Resend configuration.
- `GET /api/models` — Verified model catalog and catalog health counts.
- `GET /api/ai-budget` — Current UTC day spend, active reservations, remaining cap, and scope disclosure.
- `POST /api/intake` — Natural-language workload extraction via OpenAI (or Gemini fallback) with missing-field detection.
- `POST /api/analyze` — Deterministic optimization calculation and optional persistence.
- `GET /api/reports` & `POST /api/reports` — List saved reports (`?publicOnly=1` sanitizes output) or create report.
- `GET /api/reports/:id` (`?public=1`), `PATCH /api/reports/:id`, `DELETE /api/reports/:id` — Retrieve, toggle public sharing, or delete reports.
- `POST /api/ai-audit` — Optional Gemini implementation narrative audit (`store: false`).
- `POST /api/lead` — Validate contact/report delivery request, deduplicate repeat sends (`409`), deliver saved report link via Resend, and record delivery status truthfully.

## 4. Security & Privacy Controls

- **Zero Client Secrets:** API keys and `SUPABASE_SERVICE_ROLE_KEY` are read solely in `src/server/*` and verified absent from Vite production builds (`dist/`).
- **Database RLS:** `anon` and `authenticated` roles have `REVOKE ALL` across `reports`, `leads`, `action_counters`, and `ai_budget`; RPC functions execute only under `service_role`.
- **Public Sanitization:** `/api/reports/:id?public=1` strips internal workload `notes`, masks accidental credential patterns, and returns `403 FORBIDDEN` if the report is private.
- **Safe Logging:** `safeLog` redacts OpenAI/Gemini/Resend/Supabase tokens, JWTs, bearer headers, query keys, and masks email local parts.
