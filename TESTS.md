# Testing Matrix & Verification Report

All automated tests run via Node's native test runner (`tsx --test`) across three suites via `npm test`.

## 1. Test Suites Summary (Verified Run)

- **Suite 1 — Unit & Math Invariant Tests (`tests/engine.test.ts` — 15/15 passing):**
  1. Exact input, output, monthly, annual costs and savings percentages
  2. Provider pricing tiers and exception notes (Claude Haiku 5.5 `>100K` tier step-up)
  3. Model replacement filtering retired baselines and enforcing capabilities
  4. Weighted mixed-model routing (100% sum enforcement & fallback model tracking)
  5. Prompt caching (hits, misses, write overhead, Google `$1.00/1M/hr` storage fee, break-even guard)
  6. Async batch rules (realtime exclusion, DeepSeek exclusion, unverified model exclusion)
  7. Hypothetical 20% Meterline commitment isolation (excluded from default verified totals)
  8. `CONSERVATIVE`, `BALANCED`, and `AGGRESSIVE` scenario matrix completeness
  9. Interactive simulator determinism without baseline mutation
  10. Zod input rejection (negative counts, `NaN`, `Infinity`, `>100%`, unknown models)
  11. Zero-cost and zero-token safety (no `NaN` or division by zero)
  12. High-scale billion-request precision (`100T` tokens)
  13. Per-stage rounding determinism and zero double-counting across all presets
  14. 6-provider pricing catalog metadata, official HTTPS URLs, dates, and batch price pairs
  15. DeepSeek peak/off-peak rules and Gemini 2.5 Pro `>200K` tier calculations

- **Suite 2 — Reporting, PDF, Privacy, Email & AI Budget Security (`tests/reportingSecurity.test.ts` — 5/5 passing):**
  1. Multi-page binary PDF generation (`%PDF-1.` signature, `>=2` pages)
  2. Atomic `$5/day` AI spending guard under 10 concurrent reservations (`5` allowed, `5` rejected with `429 AI_BUDGET_EXHAUSTED`), actual usage reconciliation, and failed-call rollback
  3. Public report access gating (`403 FORBIDDEN` when private, `200` with stripped `notes` when public, `?publicOnly=1` filtering)
  4. Lead & Resend delivery (`400` invalid email, `201` email-optional inquiry with `role`, `503 MISSING_CREDENTIALS`, controlled `422 -> 502` failure handling, controlled `200` verified Resend delivery with saved `/report/<id>?public=1` URL, `409 CONFLICT` duplicate prevention)
  5. Raw credential rejection in user inputs, `413 PAYLOAD_TOO_LARGE` (>512KB), and log redaction

- **Suite 3 — Controlled Integration & 13-Step E2E Journey (`tests/e2eJourney.test.ts` — 4/4 passing):**
  1. **Controlled Double:** OpenAI AI Intake (`503` unconfigured -> controlled HTTP `200` extraction, missing-field detection, and budget reconciliation)
  2. **Controlled Double:** Supabase REST & RPC persistence contract (`reports` upsert/query and `leads` insert with `role` and Bearer auth headers)
  3. **Live Express Middleware:** Sliding-window rate limiting enforcing `429 RATE_LIMIT_EXCEEDED`
  4. **13-Step E2E Journey:** Compiled `dist/index.html` landing page -> catalog load -> workload input & Zod review -> `/api/analyze` -> 3-tier recommendations -> interactive simulator & 3 scenarios -> saved report lookup -> public toggle & sanitized retrieval -> multi-page PDF export -> controlled Resend email delivery

## 2. Controlled Test Doubles vs. Live Execution

- **Actual Local Execution (No Mocks):** All deterministic math, Zod validation, PDF rendering, Express routing, rate limiting, concurrency budget locking, local JSON persistence, production Vite build serving, and security sanitization run against real code and ephemeral local server instances.
- **Controlled HTTP Test Doubles:** External paid/credentialed SaaS calls (`api.openai.com`, `api.resend.com`, `mock-project.supabase.co`) use controlled `globalThis.fetch` doubles in automated CI tests because live third-party secrets are not stored in the repository. Unconfigured credential behavior (`503 MISSING_CREDENTIALS`) is verified against the real unmocked handlers.
