# RouteReceipt Metrics & Instrumentation Status (`METRICS.md`)

> **Instrumentation Honesty Notice:** RouteReceipt has not yet launched to external public traffic, so **no live user analytics, conversion rates, or production traffic metrics exist**. Below we separate what is **actually instrumented in server/database code today** from **proposed product KPIs and targets** to instrument post-launch.

---

## 1. Currently Implemented Backend Telemetry & Ledgers (Verified in Code)

| Signal | Actual Storage / Mechanism | What It Tracks Today |
|---|---|---|
| **AI Spend & Token Ledger** | `ai_budget` table (`src/server/db.ts`, `src/server/budget.ts`, `GET /api/ai-budget`) | Per-UTC-day reserved USD, reconciled actual USD, request counts (`openai_requests`, `gemini_requests`), and tokens used (`openai_tokens`, `gemini_tokens`) against the `$5.00/day` default cap. |
| **Rate-Limit Action Counters** | `action_counters` table (`src/server/rateLimit.ts`, `dbIncrementActionCounter`) | Sliding-window hit counts keyed by `${bucket}:${clientIp}` for `/api/intake`, `/api/analyze`, `/api/reports`, `/api/ai-audit`, `/api/ai-budget`, and `/api/lead`. Used for `429 RATE_LIMIT_EXCEEDED` abuse protection—not funnel analytics. |
| **Saved Reports Count** | `reports` table (`src/server/db.ts`) | Persisted portfolio reports (`is_public` flag, timestamps, JSON payload). |
| **Lead & Email Delivery Status** | `leads` table (`server.ts`, `src/server/db.ts`) | Lead records with `delivery_status` (`delivered`, `failed`, `skipped_no_email`), `email_delivered` boolean, and `resend_message_id`. |
| **Structured Server Error Logs** | `safeLog` (`src/server/errors.ts`) | Structured JSON stdout/stderr logs (`info`, `warn`, `error`) covering validation errors, upstream status codes, rate limits, and budget exhaustion with automatic secret/email redaction. |

---

## 2. Proposed Product Metrics & Targets (Not Yet Instrumented — Post-Launch Roadmap)

The following funnel and reliability KPIs are **proposed operational targets**, not achieved measurements:

| Category | Metric Definition | Current Measurement Status | Proposed Post-Launch Target |
|---|---|---|---|
| **North Star Metric** | Weekly Saved Optimization Receipts (`POST /api/analyze` with `persistReport: true` excluding preset smoke tests) that include at least 1 shared or exported receipt (`?public=1`, PDF download, or Resend delivery) | **Unmeasured (pre-launch)** | **Target:** 50+ qualified shared/exported optimization receipts per week |
| **Activation Metric** | % of `/analyze` visitors who generate and persist a non-preset optimization receipt (`/report/:id`) within first session | **Unmeasured (no client telemetry installed)** | **Target:** >= 35% of Analyzer sessions produce a saved receipt |
| **Workload Completion** | Average workloads configured per saved receipt & % of AI-intake sessions resolving all `missingFields` cleanly to confirmation | **Unmeasured** | **Target:** >= 2.0 workloads/report; >= 70% intake-to-confirm completion |
| **Report Generation & Export** | Ratio of generated reports to PDF/CSV/JSON downloads or public share toggles (`isPublic: true`) | **Unmeasured** (client PDF clicks currently have no server event) | **Target:** >= 40% of saved receipts exported (PDF/CSV/JSON) or toggled public |
| **Email & Lead Conversion** | Share of saved-report viewers submitting `POST /api/lead` with `delivery_status === 'delivered'` | **Unmeasured (`0` live production leads)** | **Target:** >= 8%–12% receipt-to-emailed-report / rollout inquiry conversion |
| **API Error & Reliability Tracking** | 5xx error rate across `/api/*` (`INTERNAL_ERROR`, `DATABASE_ERROR`, `AI_PROVIDER_ERROR`, `EMAIL_DELIVERY_ERROR`) & upstream timeout rate | **Logs emitted via `safeLog`; no log aggregator wired yet** | **Target:** < 0.5% 5xx rate on deterministic routes; < 2% transient AI upstream failure rate |
| **Client Performance** | Lighthouse scores (`Performance >= 85`, `Accessibility >= 90`, `Best Practices >= 90`) on deployed staging URL | **Not measured in container** (`chromium`/`lighthouse` absent); local static `/` `48.8ms`, entry JS `543 KB` | **Target:** Verified Lighthouse CI pass on Vercel preview deployments |
