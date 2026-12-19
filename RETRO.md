# RouteReceipt Technical Retrospective

## What Worked Well
1. **Strict Deterministic vs. AI Separation:** Keeping every dollar, token, cache hit, and batch calculation inside pure TypeScript (`src/lib/engine.ts`) eliminated hallucinated math, allowed instant browser-side simulation without API spend, and enabled exact unit-test invariants across billion-request scale (`100T` tokens).
2. **Single-Pass Sequential Pipeline:** Applying Model Replacement -> Routing -> Caching -> Batching sequentially on remaining token cost prevented the classic FinOps bug of summing independent percentage savings past 100%.
3. **Atomic AI Budget Reservation & Rollback:** Reserving an upper-bound dollar estimate *before* calling OpenAI/Gemini and reconciling or rolling back afterward guarantees concurrent spikes cannot quietly overrun the `$5.00/day` UTC application cap.
4. **Code-Splitting `jspdf` & Secondary Views:** Deferring `pdfReport.ts` (`398 KB`) and secondary routes trimmed the landing entry JavaScript payload by ~58% (`1.3 MB` -> `543 KB`) without altering user workflows.

## Bugs & Edge Cases Caught During Hardening
1. **Stale/Retired Model Pricing Traps:** Several widely cited catalog IDs (e.g., older GPT-4 Turbo, Claude 3/3.5, Gemini 1.5 variants) are deprecated or retired. Flagging them explicitly in `MODEL_CATALOG` and blocking them as target recommendations prevented invalid optimization advice.
2. **Module-Import Time `NODE_ENV` Caching (`server.ts`):** Reading `process.env.NODE_ENV` at module top level caused compiled production E2E tests to skip serving `dist/`. Moving environment inspection inside `createApp()` resolved the issue cleanly.
3. **Public Link Privacy Exposure:** Sharing raw report payloads via `?public=1` initially risked exposing free-form engineering notes. Adding `sanitizePublicReport()` to strip `notes` and mask credential-like strings closed that leak vector.
4. **Duplicate Lead/Report Sends:** Without database-level duplicate detection on `(report_id, email)`, repeated button clicks could trigger duplicate Resend dispatches. Adding `409 CONFLICT` dedupe checks enforced idempotent behavior.

## Honest Limitations & Operational Constraints
- **No Built-In Multi-Tenant Auth:** RouteReceipt currently relies on unique report IDs and explicit `isPublic` flags rather than user sign-in/RBAC accounts; enterprise multi-tenant deployments should add Supabase Auth or SSO sessions in front of `/api/reports` management routes.
- **In-Memory Sliding Rate Limiter:** `src/server/rateLimit.ts` protects single-instance Express servers effectively, whereas scaled multi-region Vercel serverless deployments should back rate limiting with Upstash Redis or Vercel WAF rules for cross-instance enforcement.
- **Local Test Doubles vs. Live SaaS Credentials:** Automated CI verified OpenAI, Resend, and Supabase integrations via controlled HTTP doubles alongside live unconfigured `503` checks; live key verification must still be run in staging once secrets are provisioned.
- **Container Tooling Absence:** Chromium and Lighthouse binaries are absent in this build container, so Lighthouse scores (`Performance`, `Accessibility`, `Best Practices`) must be measured against the deployed staging URL outside the container.
