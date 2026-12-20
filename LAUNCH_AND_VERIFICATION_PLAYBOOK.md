# RouteReceipt Launch, Deployment, QA & Demo Playbook

This playbook covers the remaining human and external steps (**Phases 3–7**) required to move RouteReceipt from verified local/staging code to public submission.

---

## Phase 3 — Public GitHub Repository Publication

Before pushing, confirm `bun run lint`, `bun run build`, and `bun run test` (`24/24`) pass, `.env` and `.data/` are ignored by `.gitignore`, and all required `.md` files exist directly in the root directory.

### Exact Non-Destructive Commands (Run Locally in Repo Root)
```bash
git init
git add .
git status   # Confirm .env, .data/, node_modules/, dist/ do NOT appear!
git commit -m "Initial public release of RouteReceipt"
git branch -M main
git remote add origin <GITHUB_REPOSITORY_URL>
git push -u origin main
```

### Post-Push Verification Checklist
- [ ] Open `<GITHUB_REPOSITORY_URL>` in an **incognito browser window** (repository is `Public`).
- [ ] Confirm `README.md` renders cleanly on the repository home page.
- [ ] Confirm all **14 required Markdown files** appear directly at the repository root.
- [ ] Search repository files to verify zero `.env`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, or `RESEND_API_KEY` values were committed.

---

## Phase 4 — Production Credentials & Vercel Deployment

### Verified Environment Variables Read in Source Code
Inspecting `server.ts`, `src/server/db.ts`, `src/server/aiService.ts`, `src/server/budget.ts`, and `src/server/emailService.ts` confirms these **exact server-side environment variables**:

| Variable | Required for Live Feature | Notes Verified from Source |
|---|---|---|
| `SUPABASE_URL` | Live PostgreSQL persistence | Without it, `src/server/db.ts` falls back to `.data/routereceipt.json` (ephemeral in serverless!). |
| `SUPABASE_SERVICE_ROLE_KEY` | Live PostgreSQL + RLS RPCs | **Required with `SUPABASE_URL`. Strictly server-side only—never expose to browser.** (`SUPABASE_ANON_KEY` is **not used** in this app because browser code never queries Supabase directly.) |
| `OPENAI_API_KEY` | Primary AI intake (`POST /api/intake`) | Without it, OpenAI path returns `503` (or auto-falls back to `GEMINI_API_KEY` if `preferredAiProvider: 'auto'`). |
| `GEMINI_API_KEY` | Gemini intake fallback & `POST /api/ai-audit` | Uses `@google/genai` with `store: false`. |
| `AI_DAILY_BUDGET_USD` | Recommended (defaults to `5.00`) | Application-level UTC daily cap (`src/server/budget.ts`). Also set provider billing caps in OpenAI & GCP. |
| `RESEND_API_KEY` | Email report delivery (`POST /api/lead`) | Without it, lead emails return `503 MISSING_CREDENTIALS`. |
| `RESEND_FROM_EMAIL` | Production custom-domain email | Defaults to `RouteReceipt <onboarding@resend.dev>`; set verified custom domain in Resend for public recipients. |
| `LEAD_NOTIFICATION_EMAIL` | Optional | Internal copy recipient when leads request follow-up. |
| `APP_URL` | Required in production | Base public URL (`https://your-app.vercel.app`) for emailed `/report/<id>?public=1` links (`NEXT_PUBLIC_APP_URL` also supported as fallback in `server.ts`). |

### Step-by-Step Setup & Deployment
1. **Supabase:** Create project -> open **SQL Editor** -> run `/supabase/schema.sql` -> verify tables (`reports`, `leads`, `action_counters`, `ai_budget`) and RLS (`REVOKE ALL` from `anon`/`authenticated`) exist under Database -> Tables.
2. **OpenAI & Resend:** Create API keys in respective dashboards; configure OpenAI organization monthly hard limit; verify sender domain in Resend.
3. **Vercel:**
   - Open Vercel Dashboard -> **Add New Project** -> import your public GitHub repository.
   - Framework Preset: **Vite** (note: `vercel.json` overrides `installCommand: "bun install --frozen-lockfile"`, `buildCommand: "bun run build"`, `outputDirectory: "dist"`, and routes `/api/*` -> `api/index.ts`).
   - Add all server-side Environment Variables above under **Project Settings -> Environment Variables** (Production & Preview).
   - Click **Deploy**, inspect build logs cleanly, and resolve any missing env or dependency errors before testing.

---

## Phase 5 — Post-Deploy Incognito, Responsiveness, Error & Lighthouse Verification

### A. Incognito Functional Verification (`<PRODUCTION_URL>`)
- [ ] Landing page (`/`) loads cleanly, Hero & `Live Cost Receipt Preview` calculate live.
- [ ] Top navigation (`Overview`, `Analyze`, `Review`, `Results`, `Model Catalog`, `Saved Reports`, `Privacy`) switches cleanly.
- [ ] `/analyze` opens, manual workload add/edit (up to 12) works, and `POST /api/intake` extracts structured fields cleanly when `OPENAI_API_KEY` / `GEMINI_API_KEY` is configured.
- [ ] `/review` displays extracted workloads & flags missing fields accurately.
- [ ] `/results` and `/report/:id` render deterministic costs, 3-tier recommendations, simulator toggles, and 3 scenarios.
- [ ] **Download PDF** downloads a valid multi-page PDF; CSV/JSON exports download cleanly.
- [ ] Public share toggle allows `/report/<id>?public=1` in another incognito tab (without internal `notes`) while private reports return `403`.
- [ ] Resend email form delivers a live email containing the saved `/report/<id>?public=1` URL.
- [ ] `/privacy` loads cleanly.

### B. Error & Edge-Case Verification
- [ ] Submit invalid workload data (negative tokens, >100% routing sum) -> HTTP `400` validation error shown cleanly.
- [ ] Temporarily omit key or hit `/api/reports/invalid-id-9999` -> HTTP `404` / `503` surfaced cleanly without crashing UI.
- [ ] Trigger rapid repeat lead email -> HTTP `409 CONFLICT` duplicate safeguard verified.
- [ ] Trigger burst calls -> HTTP `429 RATE_LIMIT_EXCEEDED` verified; test `AI_DAILY_BUDGET_USD=0.01` -> HTTP `429 AI_BUDGET_EXHAUSTED` verified.

### C. Responsiveness Matrix
- [ ] Desktop (`1440x900`) — no overflow, clean 12-col grid.
- [ ] Laptop (`1280x800`) — sticky receipt & charts align cleanly.
- [ ] Tablet (`768x1024`) — cards stack cleanly without clipped tables.
- [ ] Mobile (`390x844`) — 44px touch targets & readable charts.

### D. Lighthouse Verification (Run Externally Against Deployed URL)
```bash
npx lighthouse <PRODUCTION_URL> --only-categories=performance,accessibility,best-practices,seo --output=html --output-path=./lighthouse-report.html
```
- **Target Scores:** `Performance >= 85`, `Accessibility >= 90`, `Best Practices >= 90`, `SEO >= 90`.
- Record **actual measured scores** below once run (`Pending external Lighthouse run`).

---

## Phase 6 — Screenshots & 2–3 Minute Demo Video Production Plan

### Required Real Screenshots Checklist (`10` Captures)
1. `01-landing-page.png` — Hero + Live Cost Receipt Preview (`/`)
2. `02-workload-input.png` — Manual workload configuration workbench (`/analyze`)
3. `03-ai-extraction.png` — Natural-language intake prompt & extracted missing-field review (`/analyze`)
4. `04-workload-review.png` — Workload review & confirmation queue (`/review`)
5. `05-model-recommendations.png` — 3-tier Best Quality / Best Balance / Lowest Suitable Cost cards (`/report/:id`)
6. `06-cost-dashboard.png` — Executive KPI cards & baseline vs. optimized summary (`/results`)
7. `07-model-comparison.png` — Verified 31-model catalog & side-by-side comparison (`/models`)
8. `08-optimization-simulator.png` — Interactive lever toggles recalculating spend live
9. `09-savings-breakdown.png` — Waterfall savings attribution & charts
10. `10-final-report.png` — Sanitized public report (`/report/:id?public=1`) + exported PDF view

### Demo Video Recording Plan & Narration Script (~2 min 45 sec)

- **0:00–0:20 | Problem & RouteReceipt Introduction (Screen: `/`)**
  > "Engineering teams routinely start AI products on flagship models like GPT-4o or Claude Opus and leave every workflow—from basic support triage to batch extraction—wired to that expensive endpoint. Meet RouteReceipt: *Your AI Bill Has a Better Option.* It helps teams measure real LLM spend and uncover verifiable savings across model replacement, routing, caching, and batching."

- **0:20–0:45 | Architecture & Deterministic Trust (Screen: `/` -> `/models` -> `/privacy`)**
  > "Under the hood, RouteReceipt runs on React 19, TypeScript, Vite, Express, and Supabase with strict Row Level Security. Crucially, RouteReceipt never lets an LLM guess your financial math. Every dollar calculation executes deterministically against a 31-model catalog across six providers verified from official pricing docs, strictly blocking retired or unverified models from recommendations."

- **0:45–1:20 | Workload Input & AI-Assisted Extraction (Screen: `/analyze` -> `/review`)**
  > "On the Cost Analyzer, teams can configure up to 12 workloads manually or paste plain-English architecture notes. When using AI intake, RouteReceipt extracts structured specs via server-side OpenAI or Gemini guarded by an atomic $5/day budget cap—and whenever numbers or exact model IDs are missing, it flags them for explicit review on the Review screen rather than guessing."

- **1:20–1:55 | Model Recommendations & Optimization Engine (Screen: `/report/:id`)**
  > "Running the audit produces an executive receipt showing monthly and annual savings calculated through a single-pass sequential pipeline—preventing double-counting across replacement, 100%-validated complexity routing, prefix caching with write/storage fees, and 50% async batching. Each workload gets three transparent options: Best Quality, Best Balance, and Lowest Suitable Cost."

- **1:55–2:25 | Interactive Simulator, Public Sharing & Reports (Screen: Simulator -> `?public=1` -> PDF/Email)**
  > "Teams can test what-if combinations live in the browser at zero AI cost, compare Conservative, Balanced, and Aggressive scenarios, export a multi-page PDF receipt for finance reviews, toggle a sanitized public link that strips internal notes, or email the saved receipt directly via Resend."

- **2:25–2:50 | Impact & Next Steps (Screen: `/results`)**
  > "By replacing black-box guesses with verifiable token math and official pricing provenance, RouteReceipt gives engineering and FinOps teams an actionable roadmap to cut LLM bills safely. Next up: direct billing CSV imports and automated golden-dataset eval hooks. Thanks for watching!"
