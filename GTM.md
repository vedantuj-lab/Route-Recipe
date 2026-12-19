# RouteReceipt Go-To-Market & Positioning Plan

> **Note:** No fabricated customer interviews, waitlist counts, or revenue traction metrics are included in this document. All GTM mechanisms below map directly to capabilities implemented in the application.

## 1. Core Positioning
- **Headline:** *"Your AI Bill Has a Better Option."*
- **Value Proposition:** Engineering and FinOps teams often start production AI features on frontier models (`Claude Opus`, `GPT-4.1`, `Gemini 2.5 Pro`) and overpay 30–70% because they lack workload-level visibility across model replacement, mixed-model routing, prompt prefix caching, and async batching.
- **Differentiator:** RouteReceipt separates *verified deterministic cost math* from AI extraction—every savings claim cites official provider pricing URLs, explicit verification dates (`2026-12-18`), and conservative/balanced/aggressive scenario assumptions instead of black-box guesses.

## 2. Target Audience (ICP)
1. **AI Application Engineers & Tech Leads** running 100K–50M+ monthly LLM requests across support bots, RAG pipelines, classification, extraction, or coding workflows.
2. **Startup CTOs & Engineering Managers** preparing budget reviews or board updates who need an auditable PDF/public receipt justifying model migration.
3. **FinOps & Cloud Platform Teams** standardizing multi-provider governance across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Together AI.

## 3. Product-Led Funnel (Implemented in Codebase)
1. **Zero-Friction Entry (`/`, `/analyze`):** Visitors can test a preset portfolio or input workloads manually with zero signup or AI API cost, or use plain-English intake (`POST /api/intake`) when AI keys are configured.
2. **Shareable Optimization Receipt (`/report/:id?public=1` & PDF Export):** Engineers generate a persistent, sanitized public link or multi-page PDF receipt (`Download PDF`) to circulate internally with finance and leadership.
3. **Rollout Follow-Up (`POST /api/lead`):** Teams seeking implementation guidance or emailed copies of their receipt submit an optional contact email and role (`engineering`, `finance`, `founder`, `product`, `other`), logged to the `leads` table and delivered via Resend.

## 4. Planned Launch Channels (Execution Checklist)
- Publish live Vercel demo with read-only public sample receipts showcasing real caching/routing/batching math.
- Share technical breakdowns referencing `PRICING_SOURCES.md` and `MODEL_TIERS.md` across developer engineering blogs and AI FinOps communities.
- Track real conversion funnel events (`action_counters`: report generations, PDF exports, public link toggles, lead deliveries) once Supabase production credentials are live.
