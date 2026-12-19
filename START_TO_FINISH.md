# RouteReceipt Start-to-Finish Operational Walkthrough

This guide documents the complete 13-step RouteReceipt user and system workflow from initial landing visit through optimization modeling, public link sharing, PDF export, and Resend email delivery.

---

## Step 1 — Landing & Overview (`/`)
- **UI Entry:** `OverviewPage` (`src/components/OverviewPage.tsx`) presents the headline *"Your AI Bill Has a Better Option."*, workflow explanation, deterministic pricing transparency notes, privacy safeguards, FAQ, and sample portfolio loaders (`PRESET_PORTFOLIOS`).
- **Action:** Click **Start Cost Audit** (navigates to `/analyze`) or load a preset portfolio directly into the analyzer draft.

## Step 2 — Model Catalog & Pricing Verification (`/models` & `GET /api/models`)
- **Verification:** Users and auditors inspect all 31 entries across 6 providers (`OpenAI`, `Anthropic`, `Google`, `Mistral`, `DeepSeek`, `Together AI`), including `pricingSourceUrl`, `lastVerifiedDate`, `verificationStatus`, and context-window/time-of-day exceptions.
- **Safety Gate:** Retired, unavailable, and unverified models are flagged and excluded as recommended targets.

## Step 3 — Natural-Language AI Intake or Manual Workload Entry (`/analyze` & `POST /api/intake`)
- **Manual Path:** Add up to 12 workloads specifying name, category, provider, current model, monthly requests, avg input/output tokens, quality requirement, constraints, repeated input %, cache/batch eligibility, latency tier, and notes.
- **AI Intake Path:** Paste plain-English workload descriptions (`POST /api/intake`). When `OPENAI_API_KEY` (or fallback `GEMINI_API_KEY`) is configured, `extractIntakeWorkloads()` reserves AI budget atomically and returns structured workloads plus explicit `missingFields` and `clarificationQuestions` without guessing missing numbers. When no key is configured, the API truthfully returns `503 MISSING_CREDENTIALS` and the UI keeps manual modeling uninterrupted.

## Step 4 — Workload Review & Editing (`/review`)
- **Validation:** `ReviewPage` (`src/components/ReviewPage.tsx`) surfaces any unresolved fields or clarification prompts, lets teams edit every workload parameter, enforces `AnalyzeRequestSchema` (`zod`) bounds, and rejects strings resembling raw API keys (`sk-*`, `AIza*`, `re_*`).

## Step 5 — Deterministic Cost Analysis (`POST /api/analyze` -> `src/lib/engine.ts`)
- **Pipeline Execution:** `calculatePortfolioOptimization()` computes monthly/annual baseline token costs and runs four sequential, zero-double-counting optimization stages:
  1. Model Replacement (matching capabilities, context window, and `qualityTolerance`)
  2. Mixed-Model Routing (100% split validation + fallback target)
  3. Input Prompt Caching (prefix threshold, read discount, write surcharge, Google storage fee, break-even check)
  4. Async Batch Processing (non-realtime share, DeepSeek & unverified exclusion)
- **Persistence:** Saves the resulting `PortfolioReport` to Supabase (or `.data/routereceipt.json` fallback in local dev) and navigates to `/report/:id`.

## Step 6 — Executive Results Dashboard (`/results` & `/report/:id`)
- **KPIs Displayed:** Current monthly/annual spend, optimized monthly/annual spend, net monthly/annual savings, savings percentage, analyzed workload count, and per-lever attribution (`ReportPage.tsx`).

## Step 7 — 3-Tier Recommendations (`src/lib/recommendations.ts`)
- **Cards Rendered:** Compares *Best Quality*, *Best Balance*, and *Lowest Suitable Cost* recommendation tiers (`src/lib/recommendations.ts`) alongside capability/latency/risk disclosures and verified source badges.

## Step 8 — Interactive Lever Simulator
- **Zero-API Recalculation:** `ReportPage` lets users toggle replacement, routing, caching, batching, and optional hypothetical 20% Meterline commitment in the browser using `recalculateWithSimulator()` without triggering any paid LLM request.

## Step 9 — Scenario Comparison Matrix
- **Side-by-Side Scenarios:** Displays deterministic `CONSERVATIVE`, `BALANCED`, and `AGGRESSIVE` cost totals, savings rates, and rollout posture trade-offs.

## Step 10 — Optional Gemini Architecture Audit (`POST /api/ai-audit`)
- **On-Demand Review:** If `GEMINI_API_KEY` is configured and within the `$5.00/day` UTC budget (`GET /api/ai-budget`), `generateArchitectureAudit()` produces a tailored engineering rollout brief grounded in the saved report's token counts.

## Step 11 — Public Report Sharing Toggle (`PATCH /api/reports/:id` & `GET /api/reports/:id?public=1`)
- **Toggle Control:** Report owners can toggle public sharing on/off (`isPublic`).
- **Sanitized Public Read:** `?public=1` rejects private reports with `403 FORBIDDEN` and strips internal workload `notes` plus credential-shaped patterns via `sanitizeReportForPublic()` before returning JSON.

## Step 12 — Multi-Page PDF, CSV & JSON Export (`src/lib/pdfReport.ts`)
- **Client-Side Generation:** Clicking **Download PDF** lazy-loads `jspdf` (`~398 KB` code-split chunk) and builds a multi-page receipt covering branding, executive summary, baseline vs. optimized costs, model recommendations, savings attribution, scenarios, pricing citations, assumptions, and limitations. CSV and JSON exports remain immediately available alongside PDF.

## Step 13 — Saved Report Email Delivery & Lead Capture (`POST /api/lead`)
- **Delivery Flow:** Users submit a valid email (optional for pure rollout inquiries) and optional free-text `role` (`<= 100` chars).
- **Truthful Execution:** Validates inputs, blocks duplicates (`409 CONFLICT`), constructs the public/saved link (`${APP_URL}/report/${reportId}?public=1`), sends via Resend HTTP API (`src/server/emailService.ts`), persists delivery metadata (`deliveryStatus`, `resendMessageId`), or returns `503 MISSING_CREDENTIALS` / `502 EMAIL_DELIVERY_ERROR` if unconfigured or rejected upstream.
