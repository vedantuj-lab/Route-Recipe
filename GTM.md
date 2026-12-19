# RouteReceipt Go-To-Market Plan (`GTM.md`)

> **Verification Notice:** RouteReceipt has not launched publicly yet. All distribution channels, conversion assumptions, and KPI goals below are **`[TARGET / PROPOSED]`**, never achieved traction metrics.

---

## 1. Target Users (ICP)
1. **AI Application Engineers & Tech Leads** running `100K–50M+` monthly LLM calls across support bots, RAG pipelines, document extraction, classification, or coding agents.
2. **Startup CTOs & Engineering Managers** preparing engineering budget reviews who need an auditable receipt comparing conservative vs. balanced model migrations.
3. **FinOps & Platform Engineering Teams** governing multi-provider LLM expenditure across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Together AI.

## 2. Problem Being Solved
Production AI teams routinely start on frontier flagship endpoints and leave low-complexity traffic wired to expensive models, miss prompt prefix caching discounts (`50–95%`), and run nightly batch workloads synchronously—creating `30–80%` avoidable API waste without transparent math to prove alternative architectures safely.

## 3. Value Proposition & Competitive Differentiation
- **Core Proposition:** *"Your AI Bill Has a Better Option."* Turn token shapes into an auditable optimization receipt across four verified levers with zero raw prompt ingestion.
- **Competitive Differentiation:**
  - **Deterministic Math (`src/lib/engine.ts`):** Zero hallucinated AI savings math; single-pass sequential attribution prevents double-counting.
  - **Catalog Provenance (`src/lib/models.ts`):** Flags retired, deprecated, outdated, and unverified models instead of recommending dead or estimated SKUs.
  - **Shareable Governance:** Private-by-default receipts, sanitized `?public=1` links (stripping confidential notes), and multi-page PDF receipts built for engineering-to-finance handoff.

## 4. Distribution Strategy & Initial User Acquisition (`[TARGET / PROPOSED]`)
1. **Product-Led Self-Serve Tool (`/` -> `/analyze` -> `/report/:id`):** Zero-login interactive calculator and preset portfolios (`PRESET_PORTFOLIOS`) allow immediate value discovery at `$0` marginal AI cost.
2. **Shareable Public Receipt Loop:** Engineers toggle public sharing (`/report/:id?public=1`) or export PDFs (`Download PDF`) for internal Slack/finance review, creating organic stakeholder exposure.
3. **Planned Technical Content Launch (`[PROPOSED]`):** Publish pricing exception guides grounded in [`PRICING_SOURCES.md`](./PRICING_SOURCES.md) and [`MODEL_TIERS.md`](./MODEL_TIERS.md) across developer communities (Hacker News, AI engineering newsletters, GitHub).
4. **Rollout Follow-Up (`POST /api/lead`):** Optional inquiry & Resend email capture (`role`, `company`, `email`) for teams requesting guided migration support.

## 5. Success Metrics (`[TARGETS — NOT ACHIEVED RESULTS]`)
- **Weekly Saved Receipts Target:** `50+` non-preset saved optimization receipts/week post-launch.
- **Export / Share Rate Target:** `>= 40%` of saved reports exported (PDF/CSV/JSON) or toggled to public sharing.
- **Receipt-to-Lead / Email Delivery Target:** `>= 8%–12%` of active saved reports delivered via email or inquiry submission.

## 6. Future Opportunities (Post-MVP Roadmap)
- Multi-user authentication + workspace RBAC (Supabase Auth) for team dashboards.
- Scheduled automated pricing catalog verification checks across provider docs.
- Usage log importer (CSV/JSON billing export parsers from OpenAI, Anthropic, and GCP billing).
- Evaluation harness guidelines linking `Best Balance` migrations to automated golden-dataset regression tests.
