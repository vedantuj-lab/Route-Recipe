# RouteReceipt Build Log

Chronological engineering log of verified architecture, hardening, testing, and deployment preparation changes executed in this repository.

## Phase 1 — Project Audit & Stack Alignment
- Audited workspace runtime (`React 19`, `Vite 8`, `Express`, `TypeScript`, `Tailwind CSS v4`, `Zod`, `@google/genai`, `jspdf`, Node `v22.24.0`).
- Kept all core libraries intact without downgrades and verified existing `/` -> `/analyze` -> `/review` -> `/results` -> `/report/:id` -> `/models` -> `/reports` -> `/privacy` routing.

## Phase 2 — Model Catalog & Deterministic Engine Hardening
- Verified 26 model entries across 6 providers (`OpenAI`, `Anthropic`, `Google`, `Mistral`, `DeepSeek`, `Together AI`) in `src/lib/models.ts` against official documentation as of `2026-12-18`, recording `officialSourceUrl`, `lastVerified`, `verificationStatus`, and availability (`available`, `deprecated`, `retired`).
- Hardened `src/lib/engine.ts` (`analyzePortfolio`, `recalculateWithSimulator`, `getEffectiveModelRates`) for zero double-counting across Model Replacement -> Mixed-Model Routing -> Prompt Caching -> Async Batching, including Anthropic `>100K` and Gemini 2.5 Pro `>200K` context-tier pricing rules, Google `$1.00/1M/hr` storage cost, DeepSeek batch exclusion, and hypothetical commitment isolation.

## Phase 3 — Persistence, Security, Reporting & AI Budget Safeguards
- Implemented `supabase/schema.sql` and migration `supabase/migrations/20261219_reporting_security_hardening.sql` with `REVOKE ALL` for `anon`/`authenticated` and `service_role`-only RPCs (`reserve_ai_budget`, `reconcile_ai_budget`, `release_ai_budget`, `increment_action_counter`).
- Built `src/server/db.ts` supporting Supabase REST/RPC plus automatic atomic local JSON fallback (`.data/routereceipt.json`) with in-process mutex serialization when Supabase credentials are unset.
- Built `src/server/budget.ts` enforcing a `$5.00/day` UTC safeguard (`AI_DAILY_BUDGET_USD`) via atomic reservation, actual-usage reconciliation, and failure rollback.
- Implemented `src/server/emailService.ts` (`POST /api/lead` Resend integration with deduplication, saved `/report/:id?public=1` links, and truthful failure propagation) and `src/lib/pdfReport.ts` (multi-page PDF receipt export).
- Hardened `server.ts` with `512 KB` body caps, security headers, sliding-window rate limiting (`src/server/rateLimit.ts`), strict secret redaction (`safeLog`), and public report note stripping (`src/server/sanitize.ts`).

## Phase 4 — Final Verification, Performance Optimization, CI & Vercel Readiness
- Added Vercel serverless wrapper `/api/index.ts` and routing manifest `/vercel.json`.
- Added GitHub Actions workflow `/.github/workflows/ci.yml` running `npm ci`, `tsc --noEmit`, `npm run lint`, `npm run build`, and `npm test`.
- Updated `package.json` `"lint"` to `tsc --noEmit --noUnusedLocals --noUnusedParameters` and `"test"` to execute all 3 suites (`tests/engine.test.ts`, `tests/reportingSecurity.test.ts`, `tests/e2eJourney.test.ts`).
- Refactored `src/App.tsx` to lazy-load 6 secondary views via `React.lazy` + `Suspense` and updated `src/components/ReportPage.tsx` to dynamically import `src/lib/pdfReport.ts` on click—reducing initial entry JS bundle size from `~1.3 MB` to `543 KB` (`dist/assets/index-*.js`) with a deferred `398 KB` PDF chunk.
- Fixed two issues uncovered during end-to-end test execution:
  1. Changed `new Response('', { status: 204 })` to `new Response(null, { status: 204 })` in `tests/e2eJourney.test.ts` for strict Undici Fetch spec compliance.
  2. Moved `NODE_ENV === 'production'` evaluation inside `createApp()` in `server.ts` (and added `options.serveDist`) so compiled `dist/` tests serve static assets accurately even when `NODE_ENV` changes dynamically.
- Verified `24/24` automated tests passing across all 3 suites, `0` lint/TypeScript errors, `0` vulnerabilities across 282 packages (`bun audit`), and `0` secrets inside `dist/`.
