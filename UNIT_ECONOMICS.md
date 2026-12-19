# RouteReceipt Unit Economics & Financial Model (`UNIT_ECONOMICS.md`)

> **Financial Honesty Notice:** Section 1 reflects **actual verified variable unit costs** calculated from RouteReceipt's implemented backend code (`src/server/budget.ts`, `src/server/aiService.ts`, `src/lib/engine.ts`). Sections 2–4 present **`[HYPOTHETICAL ASSUMPTIONS]`** for business planning only—RouteReceipt has **$0 actual revenue and 0 paying customers** prior to launch.

---

## 1. Verified Per-Request Variable Operating Costs (Implemented Architecture)

| Action | Handler | Underlying Service | Est. Usage per Action | Verified Unit Cost |
|---|---|---|---|---|
| **Deterministic Modeling & Simulation** | `POST /api/analyze` & browser UI | Pure TypeScript (`engine.ts`) | `0` LLM tokens | **$0.0000** |
| **Client PDF / CSV / JSON Export** | `src/lib/pdfReport.ts` | Browser `jspdf` | `0` server API calls | **$0.0000** |
| **AI Intake (Primary)** | `POST /api/intake` | OpenAI `gpt-4o-mini` (`$0.15/1M` in, `$0.60/1M` out) | ~1,200 in + ~450 out tokens | **~$0.00045** (`$0.002` reservation floor) |
| **AI Intake (Fallback) / Audit** | `POST /api/intake`, `POST /api/ai-audit` | Gemini `gemini-helium` (`~$0.10/1M` in, `~$0.40/1M` out est.) | ~1,200–1,500 in + ~450–700 out | **~$0.00030–$0.00043** (`$0.0015` floor) |
| **Saved Report Email Delivery** | `POST /api/lead` | Resend HTTP API | 1 email | **$0.00** within Resend Free Tier (`3,000/mo`); `$0.0004–$0.001` at Pro scale |

### Built-In Daily Spend Safeguard Capacity (`AI_DAILY_BUDGET_USD=5.00`)
- At `$5.00/day` (`~$150/month` ceiling), atomic reservations support **2,500–3,333 concurrent floor reservations/day** or **~11,000 actual reconciled AI calls/day** at `~$0.00045/call`.
- When exhausted (`429 AI_BUDGET_EXHAUSTED`), manual modeling, simulation, reports, and PDF exports keep working at `$0.00` AI cost.

---

## 2. Revenue & Pricing Model Assumptions (`[HYPOTHETICAL — NOT ACTUAL PERFORMANCE]`)
- **Free Self-Serve Tier (`$0/mo`):** Full manual analyzer, deterministic simulator, public/private receipts, and PDF/CSV/JSON exports (`~$0` COGS per user).
- **Proposed Pro / Team Plan (`$49/mo` illustrative assumption):** Team report history, saved workload snapshots, and higher AI intake quota.
- **Proposed FinOps Implementation Audit / Advisory (`$1,500–$3,000` one-time illustrative assumption):** Hands-on migration support for high-spend engineering teams captured via `/api/lead`.

## 3. Customer Acquisition Cost (CAC), Margin & LTV Assumptions (`[HYPOTHETICAL]`)
- **Target Distribution Mix (`[HYPOTHETICAL]`):** Organic developer content + shareable `?public=1` receipts (`$0` direct ad spend -> illustrative blended CAC of `$30–$120` factoring founder content/support time for self-serve Pro, or `$250–$600` for advisory leads).
- **Estimated Gross / Contribution Margin per `$49/mo` Pro Account (`[HYPOTHETICAL]`):**
  - Allocated variable AI + email + DB share per active team: `< $1.50/mo`
  - **Illustrative Gross Margin:** `> 95%` before fixed hosting (`Vercel Pro $20/mo` + `Supabase Pro $25/mo` = `$45/mo` baseline infrastructure).
- **Conversion & Lifetime Assumptions (`[HYPOTHETICAL]`):**
  - Illustrative free-to-Pro conversion: `2%–4%` of active saved-report organizations.
  - Illustrative average retention: `10–14` months (`$490–$686` illustrative LTV vs. `$30–$120` organic CAC = `~4x–15x` theoretical LTV:CAC if targets materialize).

## 4. Hypothetical Financial Scenarios (12-Month Illustrative Sensitivity)

| Scenario (`[HYPOTHETICAL]`) | Monthly Active Audits | Paid Pro Teams (`$49/mo`) | Monthly Advisory Engagements (`$2,000`) | Gross Monthly Revenue | Fixed + Max AI Cap Infra (`~$45 + <=$150 AI cap`) |
|---|---|---|---|---|---|
| **Conservative** | `150` | `5` (`$245`) | `0` | **$245 / mo** | `~$65–$195 / mo` |
| **Base Target** | `600` | `20` (`$980`) | `1` (`$2,000`) | **$2,980 / mo** | `~$95–$195 / mo` |
| **Upside Target** | `2,000` | `65` (`$3,185`) | `2` (`$4,000`) | **$7,185 / mo** | `~$150–$245 / mo` |
