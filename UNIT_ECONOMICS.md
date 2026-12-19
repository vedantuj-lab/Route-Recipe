# RouteReceipt Unit Economics & Operating Cost Model

All figures below derive directly from RouteReceipt's implemented architecture (`src/server/budget.ts`, `src/server/aiService.ts`, `src/lib/engine.ts`) and published third-party vendor pricing tiers. No projected customer revenue or fabricated ARR is assumed.

---

## 1. Per-Request Variable Operating Costs

| Action | Backend Handler | Underlying Service | Est. Token / Unit Usage | Est. Variable Cost per Action |
|---|---|---|---|---|
| Deterministic Analysis & Simulation | `POST /api/analyze` & browser state | Pure TypeScript (`engine.ts`) | `0` LLM tokens | **$0.0000** (CPU milliseconds only) |
| PDF / CSV / JSON Export | `src/lib/pdfReport.ts` (client-side) | Browser `jspdf` | `0` server calls | **$0.0000** |
| Natural-Language Workload Intake (Primary) | `POST /api/intake` | OpenAI `gpt-4o-mini` (`$0.15/1M` in, `$0.60/1M` out) | ~1,200 input + ~450 output tokens | **~$0.00045** (`$0.002` reservation floor) |
| Natural-Language Workload Intake (Fallback) | `POST /api/intake` | Gemini `gemini-helium` (`~$0.10/1M` in, `~$0.40/1M` out est.) | ~1,200 input + ~450 output tokens | **~$0.00030** (`$0.0015` reservation floor) |
| AI Architecture Rollout Audit | `POST /api/ai-audit` | Gemini `gemini-helium` (`store: false`) | ~1,500 input + ~700 output tokens | **~$0.00043** (`$0.0015` reservation floor) |
| Report Email Delivery | `POST /api/lead` | Resend HTTP API | 1 transactional email | **$0.00** within Resend Free Tier (`3,000 emails/mo`, `100/day`); `$20/mo` Pro (`50,000 emails`) |

## 2. Daily Safeguard Capacity (`$5.00/day` UTC Cap)

RouteReceipt enforces `AI_DAILY_BUDGET_USD=5.00` (`src/server/budget.ts`) before any OpenAI or Gemini call executes:

- **Worst-Case Concurrency Floor (at minimum reservation estimates):**
  - OpenAI intake (`$0.002` reservation floor): up to **2,500 concurrent/unreconciled reservations/day**.
  - Gemini intake/audit (`$0.0015` reservation floor): up to **3,333 reservations/day**.
- **After Usage Reconciliation (`reconcileAiBudgetAfterCall`):**
  - At `~$0.00045` actual average cost per AI call, **$5.00/day supports ~11,000 actual AI intake/audit requests/day** before returning `429 AI_BUDGET_EXHAUSTED`.
- **Degraded Mode Continuity:** Even if daily AI budget hits `$5.00` or upstream keys fail, 100% of manual workload entry, deterministic cost modeling, recommendations, interactive simulation, saved reports, public links, and PDF downloads remain fully functional at **$0.00** marginal AI cost.

## 3. Infrastructure Fixed Cost Baseline (Early Production)
- **Compute Hosting (Vercel):** Free Hobby / `$20/mo` Pro per seat for static `dist/` + serverless `/api/index.ts`.
- **Database (Supabase PostgreSQL):** Free tier (`500 MB` DB, unlimited API requests) or `$25/mo` Pro as saved `reports`/`leads` grow.
- **Hard Spend Protection:** Application-level `$5.00/day` (`~$150/month` max AI spend) + external OpenAI Organization & Google Cloud billing hard caps keep worst-case unmonitored AI burn strictly bounded.
