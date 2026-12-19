# RouteReceipt Landing & Trust Copy (`LANDING_COPY.md`)

All messaging below reflects the exact implemented UI copy in `src/components/OverviewPage.tsx` and `src/components/PrivacyPage.tsx`, ensuring complete alignment between marketing claims and live application behavior.

---

## 1. Hero Section (`src/components/OverviewPage.tsx`)
- **Eyebrow:** `LLM Cost Intelligence · Six Providers · Audited Pricing (2026-12-18)`
- **Hero Heading (H1):** `Your AI Bill Has a Better Option.`
- **Subheading:** `Understand your AI spending, discover smarter model alternatives, and identify opportunities to reduce LLM costs across model replacement, complexity routing, prefix caching, and async batching.`
- **Primary CTA:** `Start Cost Audit` (navigates to `/analyze`)
- **Secondary CTA:** `Compare 31 Models` (navigates to `/models`)
- **Trust Metrics Strip:**
  - `6 Providers` — OpenAI, Anthropic, Google, Mistral, DeepSeek, Together
  - `16 Verified` — Active endpoints audited for recommendations
  - `Zero Payload` — Audits run on token shapes, never raw customer prompts
- **Interactive Focal Preview (`Live Cost Receipt Preview`):** Lets visitors adjust model and monthly request volume (`100K`–`5M`) and toggle Smart Routing, Prompt Caching, and Async Batching live with zero server API calls, then click `Customize This Workload in Full Analyzer`.

---

## 2. Problem Statement (`Why Production LLM Bills Balloon Quietly`)
`Engineering teams typically pick one capable frontier endpoint at launch and leave every classification, RAG, and batch workflow wired to it indefinitely.`

1. **Flagship Over-Provisioning:** Paying `$2.50–$15.00` per million tokens on routine intent tagging and JSON extraction when verified balanced tiers handle identical schemas at `75–90%` lower cost.
2. **Single-Model Traffic Routing:** Simple FAQs and boilerplate rewrites consume the exact same expensive reasoning quota as rare multi-hop edge prompts because requests are never routed by difficulty.
3. **Uncached Static Prefixes:** Re-sending identical system prompts, tool schemas, and policy docs at full list price misses `50–95%` cached input discounts across modern provider APIs.
4. **Sync Billing for Batch Jobs:** Running nightly CRM enrichment, digests, and eval sets over synchronous endpoints leaves verifiable `50%` asynchronous Batch API reductions untouched.

---

## 3. How It Works (`Three Deterministic Steps From Token Counts to Action Plan`)
1. **Step 01 — Describe or Configure Workloads (`/analyze`):** Enter up to 12 endpoints manually or paste plain-English architecture notes for structured AI extraction with explicit gap detection.
2. **Step 02 — Review & Confirm Specifications (`/review`):** Audit every provider ID, token ratio, latency SLA, and Zod validation rule before running financial attribution.
3. **Step 03 — Simulate Levers & Share Receipts (`/results`):** Inspect waterfall attribution, Conservative/Balanced/Aggressive scenarios, provider expenditure charts, and 3-tier verified model recommendations.

---

## 4. Product Features (`How RouteReceipt Cuts Spend Without Cutting Output Quality`)
`Savings stack sequentially across five verifiable pricing levers—never double-counted and always grounded in published provider token rates.`

1. **01. Right-Sized Model Replacement:** Evaluate verified active models across six providers with 3-tier recommendations (Best Quality, Best Balance, Lowest Suitable Cost) honoring context, reasoning, coding, and latency constraints.
2. **02. Three-Tier Complexity Routing:** Allocate traffic dynamically totaling 100% across simple, balanced, and primary flagship tiers with verified fallback endpoints and live percentage tuning.
3. **03. System & Context Prefix Caching:** Account for hits, cold misses, Anthropic 5m write premiums, Google context storage fees, provider minimum prefix gates, and automatic break-even protection.
4. **04. Asynchronous Batch & Side-by-Side Comparison:** Offload eligible non-realtime traffic to verified 50% Batch APIs and compare up to three models side by side across token rates, context limits, and evidence rigor.

---

## 5. Transparency & Privacy Statements (`OverviewPage.tsx` & `PrivacyPage.tsx`)
- **Verifiable Math & Explicit Pricing Provenance:** Every receipt exposes an auditable per-workload stage ledger verifying zero double-counting, direct links to official provider pricing docs, and provider tier step-up exceptions (long-prompt thresholds over 100K/200K tokens). Unverified and retired models are clearly flagged and never silently recommended.
- **Zero Production Payload Ingestion:** Financial modeling operates solely on monthly request counts, average input/output token estimates, workload category, and optimization parameters. Inputs matching API credential patterns (`sk-*`, `AIza*`, `re_*`, `sb_secret_*`, JWTs) are rejected before saving.
- **Public Report Isolation & Sanitization:** Reports are private by default (`isPublic: false`). Public links (`/report/[id]?public=1`) strip confidential workload notes, withhold personal contact details/emails, and enforce database Row Level Security.
- **Ephemeral AI Processing & Spending Guard:** Optional AI extraction/audit calls route strictly through server-side API endpoints with `store: false` on Gemini Interactions and an atomic `$5.00/day` UTC application cap (paired with explicit instructions to maintain upstream provider hard billing limits).

---

## 6. Frequently Asked Questions (`OverviewPage.tsx`)
1. **Does RouteReceipt use an AI model to calculate financial savings?**
   No. Every dollar cost, percentage reduction, routing split, cache write/storage deduction, and batch discount is calculated deterministically using pure TypeScript arithmetic and published provider rate cards. AI is strictly optional and used only to parse plain-English descriptions (`/analyze`) or draft implementation rollout briefs on demand.
2. **How does RouteReceipt prevent double-counting savings across levers?**
   Each workload runs sequentially through a single pipeline: Model Replacement sets the base target model cost; Mixed-Model Routing re-weights that exact spend across verified tiers; Prompt Caching applies prefix hit/miss/write/storage math to the routed token allocation; and Batch Processing discounts only the eligible non-realtime post-cache remainder.
3. **Are retired, deprecated, or unverified models ever recommended?**
   Never. Every candidate recommendation and routing tier is filtered exclusively to models marked `verificationStatus === "verified"` and `availability === "available"`. Retired or unverified endpoints can still be entered as your current baseline so we can help you migrate off them safely.
4. **Do I have to upload production prompts or customer PII?**
   No. RouteReceipt models expenditure purely from aggregate request counts, average input/output token shapes, and architectural toggles (cacheability, latency SLA, batch eligibility).
5. **What is the 20% Meterline commitment discount shown in the simulator?**
   It is an optional illustrative assumption representing enterprise provisioned-throughput or volume commitments. It is explicitly labeled `"Hypothetical commitment discount – not a verified provider offer"` and is excluded from all default verified savings totals unless manually enabled in the simulator.
