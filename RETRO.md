# RouteReceipt Project Retrospective (`RETRO.md`)

> **Honesty & Authorship Policy:** Technical facts, file references, and bug notes below come strictly from verified project records (`BUILD_LOG.md`, `DEVLOG.md`, `server.ts`, `src/server/aiService.ts`, `src/lib/engine.ts`, `tests/e2eJourney.test.ts`). Because the submission requires **150–400 words of genuine first-person reflection per question**, clearly marked **`[DEVELOPER INPUT REQUIRED]`** scaffolds and guiding questions are provided below—replace bracketed prompts with your real experience without exceeding 400 words per response.

---

## 1. What was the hardest bug you encountered, and how did you debug it?

### Verified Technical Evidence (`BUILD_LOG.md`, `DEVLOG.md`, `server.ts`, `tests/e2eJourney.test.ts`)
- **Import-time `NODE_ENV` caching in `server.ts`:** Reading `process.env.NODE_ENV` at module load caused compiled `dist/` end-to-end tests (`tests/e2eJourney.test.ts`) to return `404` on `/` when `NODE_ENV` changed inside test hooks. Fixed by moving `NODE_ENV` inspection inside `createApp({ enableVite, serveDist })`.
- **Fetch `204 No Content` body bug in `tests/e2eJourney.test.ts`:** `new Response('', { status: 204 })` threw Undici `TypeError: Response constructor: Invalid response status code 204`; fixed by passing `null`.

### First-Person Reflection (`[AWAITING DEVELOPER CONFIRMATION — ~208 Words]`)
> The hardest technical challenge I encountered during RouteReceipt development involved production build verification and end-to-end API testing. While the application ran smoothly in the development environment on Vite middleware, unexpected failures surfaced when testing the compiled production `dist/` build inside our automated test suite.
>
> One root cause was inside `server.ts`, where `process.env.NODE_ENV` was originally evaluated too early at module import time. Because the test suite switched `NODE_ENV` dynamically after importing server modules, Express bypassed serving the compiled `dist/` assets and returned `404` on root page requests. Moving environment evaluation inside `createApp()` and exposing explicit `enableVite` and `serveDist` flags fixed this startup initialization bug.
>
> Around the same time, automated integration tests hit a strict Fetch specification failure when mocking HTTP `204` responses: passing an empty string body `new Response('', { status: 204 })` threw an Undici `TypeError`, whereas `204 No Content` strictly requires `null` (`new Response(null, { status: 204 })`).
>
> Together, these bugs showed me that passing development-mode checks never guarantees compiled production builds behave identically. My biggest takeaway was learning to investigate failures systematically—isolating runtime ordering and protocol rules to fix underlying causes rather than patching symptoms—while maintaining automated tests that verify the real compiled `dist/` artifact continuously.

---

## 2. What decision did you change during development, and why?

### Verified Technical Evidence (`BUILD_LOG.md`, `DEVLOG.md`, `src/App.tsx`, `src/lib/engine.ts`, `api/index.ts`)
- **Runtime Alignment (`Vite 8 + Express` + `/api/index.ts`):** Preserved the container's React 19 + Vite 8 + Express runtime instead of rewriting to Next.js, adding `/api/index.ts` and `/vercel.json` for serverless parity.
- **Sequential Single-Pass Attribution (`src/lib/engine.ts`):** Replaced independent lever discounts with sequential calculation so savings never double-count.
- **Route & PDF Code-Splitting (`src/App.tsx`, `src/components/ReportPage.tsx`):** Moved secondary routes (`React.lazy`) and `jspdf` (`398 KB`) to lazy loading, shrinking initial JS from `~1.3 MB` to `543 KB`.

### `[DEVELOPER INPUT REQUIRED]` — Guiding Questions & 150–400 Word First-Person Draft Scaffold
**Guiding questions to answer in your own words:**
- *Which architectural or product decision did you rethink midway (stack adaptation, single-pass math pipeline, lazy bundle splitting, or local JSON fallback alongside Supabase)?*
- *What trade-offs did you weigh before changing course?*
- *Looking at the working app today, was that pivot the right call?*

**Editable First-Person Draft (`[REPLACE BRACKETS WITH YOUR OWN EXPERIENCE — TARGET 150–400 WORDS]`):**
> One major decision I changed during RouteReceipt's development involved `[choose the change you experienced most strongly—e.g., deferring heavy client bundles via React.lazy and dynamic jspdf imports, enforcing single-pass sequential cost attribution in src/lib/engine.ts, or preserving the Express + Vite 8 architecture with a Vercel /api/index.ts adapter]`.
>
> Early on, `[explain why the original approach seemed simpler—for example, importing all pages and PDF exports eagerly or treating optimization levers independently]`. However, as the codebase matured, `[describe the concrete trigger: ~1.3 MB initial bundle weight, risk of overstating savings above 100%, or avoiding risky framework rewrites]`.
>
> Changing course required refactoring `[name the files/modules you adjusted, such as src/App.tsx, src/components/ReportPage.tsx, or src/lib/engine.ts]`, which added short-term complexity around suspense states and sequential pipeline reconciliation. `[Reflect in 2–3 sentences on why this change improved reliability, load speed (`543 KB` entry JS), or mathematical trustworthiness for users, and what you would standardize earlier in future builds.]`

---

## 3. How did your AI intake prompt evolve throughout development?

### Verified Technical Evidence (`PROMPTS.md`, `src/server/aiService.ts`, `src/lib/schemas.ts`)
- `buildIntakeSystemPrompt()` (`src/server/aiService.ts`) injects all `31` catalog model IDs (`MODEL_CATALOG`), valid enums (`11` categories, `3` quality levels, `6` constraints, `4` latency tiers), and **3 strict rules**: never invent missing counts (`null`), never guess ambiguous model names (`"Claude"`/`"OpenAI"`), and always list gaps in `missingFields` + `clarificationQuestions`.
- Paired with deterministic post-validation (`normalizeParsedPayload` + `postValidateIntakeExtraction`) and credential pattern blocking (`IntakeRequestSchema`).
- *(Note: No `.git` history exists in the container to inspect earlier prompt drafts.)*

### `[DEVELOPER INPUT REQUIRED]` — Guiding Questions & 150–400 Word First-Person Draft Scaffold
**Guiding questions to answer in your own words:**
- *What problems did you notice when testing plain-English workload descriptions against the intake extractor (e.g., guessed request counts, invalid model IDs, ambiguous `"Claude"`/`"GPT"` phrasing)?*
- *Why did you move strict missing-field verification into TypeScript (`postValidateIntakeExtraction`) alongside the system prompt?*
- *How did keeping financial math out of the prompt affect reliability?*

**Editable First-Person Draft (`[REPLACE BRACKETS WITH YOUR OWN EXPERIENCE — TARGET 150–400 WORDS]`):**
> When designing RouteReceipt's natural-language intake (`POST /api/intake`), my goal was ensuring an LLM only extracts structured workload fields rather than inventing numbers or running cost math. `[Describe what happened during early prompt trials—e.g., if a user wrote "We run customer support on Claude" without token counts or exact SKU IDs, language models naturally tend to fill blanks with plausible guesses.]`
>
> To stop silent hallucination, I tightened `buildIntakeSystemPrompt()` in `src/server/aiService.ts` with three explicit rules: return `null` whenever request volumes or token averages are unstated, keep `currentModelId` as `null` when only a provider family is named, and dynamically inject exact valid catalog IDs and category enums directly into the system instruction.
>
> Relying on prompt instructions alone still felt fragile, so I added a deterministic verification layer—`normalizeParsedPayload()` followed by `postValidateIntakeExtraction()` and Zod schema checks (`IntakeExtractionResultSchema`). `[Explain in 2–3 sentences how that combination guarantees every missing field triggers review questions on /review without ever reaching /api/analyze unvalidated, and what edge cases you tested personally.]`

---

## 4. Which AI coding tools did you use, and what did they contribute?

### Verified Technical Evidence (`BUILD_LOG.md`, `DEVLOG.md`, `package.json`)
- Workspace authored within Google AI Studio Build (`Gemini` coding assistant) alongside local Node/TypeScript tooling (`tsc --noEmit --noUnusedLocals --noUnusedParameters`, Vite 8, Node `tsx --test`, `bun audit`).
- Runtime application AI integrations use OpenAI `gpt-4o-mini` and `@google/genai` (`gemini-helium`, `store: false`).

### `[DEVELOPER INPUT REQUIRED]` — Guiding Questions & 150–400 Word First-Person Draft Scaffold
**Guiding questions to answer in your own words:**
- *Which AI coding assistants or IDE tools did you use day to day?*
- *Where did AI tools save significant time (e.g., Zod schemas, Express middleware, test suites, UI components), and where did they fall short or require manual correction (e.g., pricing accuracy, retired models, avoiding fabricated data)?*
- *How did you verify AI-generated code before trusting it?*

**Editable First-Person Draft (`[REPLACE BRACKETS WITH YOUR OWN EXPERIENCE — TARGET 150–400 WORDS]`):**
> Throughout building RouteReceipt, I used `[name the AI tools you personally used, such as Google AI Studio Build / Gemini coding assistant, ChatGPT, Claude, or Cursor/Copilot]` alongside standard compiler checks (`tsc --noEmit --noUnusedLocals --noUnusedParameters`) and Node test suites (`npm test`).
>
> AI tools contributed most significantly on `[list concrete areas—for example, scaffolding the React 19 UI components, structuring Zod validation schemas in src/lib/schemas.ts, writing Supabase SQL/RPC policies, and expanding the 24 unit, security, and E2E tests]`. Generating consistent boilerplate across API routes and error handling accelerated delivery substantially.
>
> At the same time, AI assistance required strict human engineering oversight. `[Describe where manual auditing mattered—for example, verifying all 31 model prices and retired dates against official provider documentation, catching unverified Together AI SKU fluctuations, and insisting that no mock metrics, fake customer interviews, or unverified test claims slip into documentation.]` Treating AI output as a draft that must pass strict TypeScript linting and deterministic invariant tests proved essential.

---

## 5. What would you assess as your strongest and weakest aspects of this project?

### Verified Technical Evidence (`TESTS.md`, `RELEASE_GATES.md`, `ARCHITECTURE.md`)
- **Verified Strengths:** Pure TypeScript zero-double-counting engine (`15/15` unit tests), `31`-model verified catalog with explicit retirement/unverified blocking, `24/24` automated tests, `0` lint/TS errors, `0` leaked secrets in `dist/`, atomic `$5/day` UTC budget cap, public `?public=1` sanitization, and code-split `543 KB` entry JS.
- **Verified Weaknesses / Unfinished External Steps:** Pending external Supabase/OpenAI/Resend credentials, pending public GitHub push and Vercel deploy, no headless Lighthouse run in container, no user login/RBAC yet, and customer interviews (`CUSTOMER_CONVERSATIONS.md`) still pending.

### `[DEVELOPER INPUT REQUIRED]` — Guiding Questions & 150–400 Word First-Person Draft Scaffold
**Guiding questions to answer in your own words:**
- *What engineering or product aspect of RouteReceipt are you most proud of?*
- *What is the clearest weakness or gap right now (e.g., lack of real customer discovery calls prior to launch, unprovisioned live credentials/Lighthouse metrics, or single-tenant report sharing without full RBAC)?*
- *What would you prioritize first in version 2?*

**Editable First-Person Draft (`[REPLACE BRACKETS WITH YOUR OWN EXPERIENCE — TARGET 150–400 WORDS]`):**
> Looking candidly at RouteReceipt, the strongest aspect is the separation between deterministic financial calculation (`src/lib/engine.ts`) and optional AI assistance (`src/server/aiService.ts`). Every dollar savings projection runs sequentially without double-counting, cites verified provider pricing dates (`2026-12-18`), excludes retired or unverified models, and stays backed by 24 automated tests, strict TypeScript checks, atomic `$5/day` budget guards, and sanitized public sharing links.
>
> The weakest aspect at this stage is external validation and production operational maturity. `[Be honest about your biggest gaps—for instance, completing real customer interviews early enough to shape priorities, setting up live Supabase/OpenAI/Resend/Vercel infrastructure ahead of final submission, and running real browser Lighthouse audits.]` Architecturally, RouteReceipt also lacks multi-tenant user authentication/RBAC and distributed Redis rate limiting for multi-region serverless scaling.
>
> `[Close in 2–3 sentences explaining how finishing customer interviews, deploying publicly on Vercel with real credentials, and adding automated golden-dataset eval hooks would turn this foundation into a daily production FinOps tool.]`
