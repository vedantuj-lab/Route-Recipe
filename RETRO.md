# RouteReceipt Project Retrospective (`RETRO.md`)

> **Honesty & Authorship Policy:** Technical facts, file references, and bug notes below come strictly from verified project records (`BUILD_LOG.md`, `DEVLOG.md`, `server.ts`, `src/server/aiService.ts`, `src/lib/engine.ts`, `tests/e2eJourney.test.ts`). Because the submission requires **150–400 words of genuine first-person reflection per question**, clearly marked **`[DEVELOPER INPUT REQUIRED]`** scaffolds and guiding questions are provided below—replace bracketed prompts with your real experience without exceeding 400 words per response.

---

## 1. What was the hardest bug you encountered, and how did you debug it?

### Verified Technical Evidence (`BUILD_LOG.md`, `DEVLOG.md`, `server.ts`, `tests/e2eJourney.test.ts`)
- **Import-time `NODE_ENV` caching in `server.ts`:** Reading `process.env.NODE_ENV` at module load caused compiled `dist/` end-to-end tests (`tests/e2eJourney.test.ts`) to return `404` on `/` when `NODE_ENV` changed inside test hooks. Fixed by moving `NODE_ENV` inspection inside `createApp({ enableVite, serveDist })`.
- **Fetch `204 No Content` body bug in `tests/e2eJourney.test.ts`:** `new Response('', { status: 204 })` threw Undici `TypeError: Response constructor: Invalid response status code 204`; fixed by passing `null`.

### First-Person Reflection (`Confirmed by Developer — 157 Words`)
> The most challenging technical issues during RouteReceipt development appeared during production build verification and automated testing.
>
> Two issues stood out. The first involved the server environment configuration, where `NODE_ENV` was evaluated too early during module loading. This caused the compiled production build tests to fail when the environment changed dynamically. The second involved an HTTP 204 response in the test suite, where an empty string was incorrectly passed as the response body instead of `null`.
>
> These issues were identified through automated test failures and examination of the relevant server and test code. The fixes involved moving environment evaluation into the application initialization function (`createApp`) and correcting the mocked 204 response.
>
> The biggest lesson I took away was that an application working in development does not guarantee that it will behave correctly in production. I learned the importance of testing compiled builds, understanding error messages, and verifying fixes through automated tests rather than relying only on the development preview.

---

## 2. What decision did you change during development, and why?

### Verified Technical Evidence (`BUILD_LOG.md`, `DEVLOG.md`, `src/App.tsx`, `src/lib/engine.ts`, `api/index.ts`)
- **Runtime Alignment (`Vite 8 + Express` + `/api/index.ts`):** Preserved the container's React 19 + Vite 8 + Express runtime instead of rewriting to Next.js, adding `/api/index.ts` and `/vercel.json` for serverless parity.
- **Sequential Single-Pass Attribution (`src/lib/engine.ts`):** Replaced independent lever discounts with sequential calculation so savings never double-count.
- **Route & PDF Code-Splitting (`src/App.tsx`, `src/components/ReportPage.tsx`):** Moved secondary routes (`React.lazy`) and `jspdf` (`398 KB`) to lazy loading, shrinking initial JS from `~1.3 MB` to `543 KB`.

### First-Person Reflection (`Confirmed by Developer — 163 Words`)
> One important decision I changed during RouteReceipt development was how the platform calculates and attributes potential LLM cost savings.
>
> Initially, the optimization process needed to account for several strategies, including model replacement, intelligent routing, prompt caching, and batch processing. Treating these optimizations as independent calculations could lead to overlapping savings being counted more than once.
>
> I moved towards a sequential, single-pass calculation approach in the core cost engine. Instead of calculating every optimization against the original cost independently, the engine applies them in sequence: replacement, routing, caching, and finally batching. This ensures that each optimization works on the remaining cost rather than repeatedly claiming savings from the same expenditure.
>
> The result was a more consistent and reliable calculation process. It also reinforced an important engineering principle behind RouteReceipt: financial calculations should be deterministic and handled by application code rather than left to an AI model.
>
> This decision helped make the platform's recommendations more trustworthy because users need realistic savings estimates, not inflated numbers.

---

## 3. How did your AI intake prompt evolve throughout development?

### Verified Technical Evidence (`PROMPTS.md`, `src/server/aiService.ts`, `src/lib/schemas.ts`)
- `buildIntakeSystemPrompt()` (`src/server/aiService.ts`) injects all `31` catalog model IDs (`MODEL_CATALOG`), valid enums (`11` categories, `3` quality levels, `6` constraints, `4` latency tiers), and **3 strict rules**: never invent missing counts (`null`), never guess ambiguous model names (`"Claude"`/`"OpenAI"`), and always list gaps in `missingFields` + `clarificationQuestions`.
- Paired with deterministic post-validation (`normalizeParsedPayload` + `postValidateIntakeExtraction`) and credential pattern blocking (`IntakeRequestSchema`).
- *(Note: No `.git` history exists in the container to inspect earlier prompt drafts.)*

### First-Person Reflection (`Confirmed by Developer — 228 Words`)
> While designing RouteReceipt's natural-language workload intake, I structured the prompt around strict schema grounding rather than open-ended text generation. In `src/server/aiService.ts`, AI is isolated exclusively to plain-English extraction through `POST /api/intake` and optional implementation briefs through `POST /api/ai-audit`, keeping all financial calculations completely separate inside deterministic TypeScript code.
>
> To anchor extraction to real supported endpoints, `buildIntakeSystemPrompt()` dynamically injects all 31 catalog model IDs alongside the exact valid enums: 11 workload categories, 3 quality requirements, 6 constraints, and 4 latency tiers. It also enforces three anti-hallucination rules: return `null` whenever request counts, token averages, or percentages are missing; leave `currentModelId` as `null` when a user only names a provider family such as Claude, OpenAI, or Gemini; and surface every gap through `missingFields` and `clarificationQuestions`. Preventing fabricated usage estimates or wrong SKU assumptions is critical because even small errors in monthly volume or model pricing would distort downstream savings projections.
>
> Because prompt instructions alone cannot guarantee strict compliance from language models, I paired the prompt with multi-layer server validation. `IntakeRequestSchema` in `src/lib/schemas.ts` blocks descriptions containing credential patterns before any AI call runs. Downstream, `normalizeParsedPayload()`, `IntakeExtractionResultSchema` (Zod), and `postValidateIntakeExtraction()` nullify unrecognized model IDs, sanitize malformed fields, and deterministically audit required parameters so incomplete extractions always prompt user review.
>
> Building this pipeline reinforced that reliable AI features depend on narrow task boundaries, strict contract validation, and deterministic code for all financial logic.

---

## 4. Which AI coding tools did you use, and what did they contribute?

### Verified Technical Evidence (`BUILD_LOG.md`, `DEVLOG.md`, `package.json`)
- Workspace authored within Google AI Studio Build (`Gemini` coding assistant) alongside local Node/TypeScript tooling (`tsc --noEmit --noUnusedLocals --noUnusedParameters`, Vite 8, Node `tsx --test`, `bun audit`).
- Runtime application AI integrations use OpenAI `gpt-4o-mini` and `@google/genai` (`gemini-helium`, `store: false`).

### First-Person Reflection (`Confirmed by Developer — 229 Words`)
> During RouteReceipt development, I worked inside Google AI Studio Build alongside local TypeScript and Node.js tooling. It is important to distinguish the coding workflow from the AI models integrated inside the running product: while the live backend uses OpenAI `gpt-4o-mini` for primary structured intake and `@google/genai` `gemini-helium` for intake fallback and optional architecture audits, development itself took place in Google AI Studio Build supported by deterministic local verification tools.
>
> Google AI Studio Build helped accelerate building the full React 19, Vite 8, Express, and TypeScript codebase, covering frontend pages, Zod validation schemas, server endpoints, database hardening schemas, documentation, and automated test scaffolding.
>
> Even with strong coding assistance, human engineering review remained essential for correctness and safety. Careful manual oversight was required to keep financial calculations strictly deterministic, enforce sequential single-pass savings attribution, validate catalog pricing rules and retired model exclusions, protect server boundaries and public report sanitization, and maintain clean architectural separation between browser components and backend secrets.
>
> To avoid trusting generated code blindly, every change was verified through deterministic checks: the TypeScript compiler (`tsc`) via `npm run lint`, production bundling with Vite 8 (`npm run build`), dependency scanning with `bun audit`, and 24 automated tests run via `tsx --test` across `tests/engine.test.ts`, `tests/reportingSecurity.test.ts`, and `tests/e2eJourney.test.ts`.
>
> Working this way reinforced that AI coding tools are most effective when paired with strict type checking, clear architectural boundaries, and automated verification gates.

---

## 5. What would you assess as your strongest and weakest aspects of this project?

### Verified Technical Evidence (`TESTS.md`, `RELEASE_GATES.md`, `ARCHITECTURE.md`)
- **Verified Strengths:** Pure TypeScript zero-double-counting engine (`15/15` unit tests), `31`-model verified catalog with explicit retirement/unverified blocking, `24/24` automated tests, `0` lint/TS errors, `0` leaked secrets in `dist/`, atomic `$5/day` UTC budget cap, public `?public=1` sanitization, and code-split `543 KB` entry JS.
- **Verified Weaknesses / Unfinished External Steps:** Pending external Supabase/OpenAI/Resend credentials, pending public GitHub push and Vercel deploy, no headless Lighthouse run in container, no user login/RBAC yet, and customer interviews (`CUSTOMER_CONVERSATIONS.md`) still pending.

### First-Person Reflection (`Confirmed by Developer — 248 Words`)
> RouteReceipt's strongest engineering achievement is keeping its core financial logic strictly deterministic and verifiable, which is essential because FinOps recommendations only earn trust when every dollar figure is reproducible. Instead of relying on an LLM for arithmetic, `src/lib/engine.ts` executes a single-pass pipeline backed by 15/15 unit tests and a 31-model catalog covering legacy baselines plus 16 verified, available targets. Repository-wide, 24/24 automated tests pass with zero TypeScript or lint errors, zero `bun audit` vulnerabilities across 282 packages, zero secrets in `dist/`, a ~543 KB code-split entry bundle, an atomic $5/day AI budget guard, and sanitized `?public=1` receipts.
>
> The biggest current weaknesses involve external validation and operational readiness rather than local code quality. Supabase PostgreSQL, OpenAI credentials, Resend domain delivery, and Vercel deployment are configured in code but still need live provisioning, leaving hosted persistence and inbox delivery unproven in production. Real customer discovery interviews, Playwright/Cypress browser tests, and Lighthouse performance audits also remain pending, so real-world demand and rendered UX speed are not yet validated. Additionally, the single-tenant design lacks authentication, RBAC, and distributed Redis/WAF rate limiting needed for multi-region scaling.
>
> After the hackathon, I will prioritize four steps: configuring live services and deploying publicly, running genuine customer discovery interviews to validate the problem, executing browser-based tests and Lighthouse audits, and adding authentication, RBAC, and scalable rate limiting before supporting multiple organizations.
>
> Ultimately, RouteReceipt showed me that passing engineering tests proves local software correctness, whereas production readiness requires verified live infrastructure, measured browser performance, and real customer proof.
