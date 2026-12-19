# Testing Matrix & Verification Report (`TESTS.md`)

All automated suites run via Node's native test runner (`tsx --test`) using **`npm test`**.

---

## 1. Exact Test & Verification Commands Run

```bash
# TypeScript strict & unused symbol lint check
npm run lint          # runs: tsc --noEmit --noUnusedLocals --noUnusedParameters

# Production bundle build
npm run build         # runs: vite build

# Full automated test suite (3 suites, 24 tests)
npm test              # runs: tsx --test tests/engine.test.ts tests/reportingSecurity.test.ts tests/e2eJourney.test.ts

# Dependency vulnerability audit
bun audit
```

**Latest Verified Results (All Passed):**
- `npm run lint`: **PASS** (`0` errors, `0` warnings)
- `npm run build`: **PASS** (`dist/assets/index-*.js` `543 KB`, CSS `34 KB`, lazy `pdfReport` chunk `398 KB`, `0` secrets in `dist/`)
- `npm test`: **24 / 24 PASS across 3 suites** (`0` failed, `0` skipped, duration `~3.8s`)
- `bun audit`: **PASS** (`0` vulnerabilities across `282` packages)

---

## 2. Detailed Coverage by Category

| Category | Suite & Test Coverage | Actual Run Mode |
|---|---|---|
| **Cost Calculation Tests** | `tests/engine.test.ts` (#1, #2, #11, #12, #13): Exact monthly/annual input & output cost, zero-token/zero-cost safety (no `NaN`), billion-request `100T`-token precision, deterministic rounding, zero double-counting across presets, Haiku 5.5 `>100K` & Gemini 2.5 Pro `>200K` tier step-ups | **Real local TypeScript execution (no mocks)** |
| **Model Validation & Catalog Tests** | `tests/engine.test.ts` (#3, #10, #14, #15): Zod rejection of negative values, `NaN`, `Infinity`, `>100%` rates, bad model IDs; retired/unverified model filtering; all `31` entries (`16` verified/available) across `6` providers, official HTTPS URLs, `2026-12-18` dates, batch price pairs, DeepSeek peak/off-peak rules | **Real local TypeScript execution (no mocks)** |
| **Routing Tests** | `tests/engine.test.ts` (#4): Weighted multi-tier splits summing strictly to `100%` and verified fallback tracking | **Real local TypeScript execution (no mocks)** |
| **Caching Tests** | `tests/engine.test.ts` (#5): Hit/miss split, Anthropic 5m write fees, Google `$1.00/1M/hr` storage cost, minimum prefix threshold checks, and break-even guard | **Real local TypeScript execution (no mocks)** |
| **Batch & Scenario Tests** | `tests/engine.test.ts` (#6, #7, #8, #9): Realtime exclusion, DeepSeek `supportsBatch: false` enforcement, unverified exclusion, isolated `20%` Meterline commitment flag, `CONSERVATIVE`/`BALANCED`/`AGGRESSIVE` matrix, non-mutating simulator recalculation | **Real local TypeScript execution (no mocks)** |
| **Unit, PDF & Security Tests** | `tests/reportingSecurity.test.ts` (#1, #2, #5): Valid multi-page `%PDF-1.` generation (`>=2` pages); atomic `$5/day` AI spending guard under `10` concurrent reservations (`5` allowed, `5` rejected `429`), reconciliation & rollback; credential pattern blocking, `413` payload cap, log token redaction | **Real local code & concurrency execution (no mocks)** |
| **API & Rate-Limit Tests** | `tests/reportingSecurity.test.ts` (#3) & `tests/e2eJourney.test.ts` (#1, #3): Public `?public=1` `403` private gating & `notes` sanitization; unconfigured AI `503 MISSING_CREDENTIALS`; controlled OpenAI `200` intake + missing-field detection; live Express sliding-window `429 RATE_LIMIT_EXCEEDED` | **Express HTTP real; OpenAI external HTTP mocked via `globalThis.fetch` double** |
| **Database Tests** | `tests/reportingSecurity.test.ts` (#3) & `tests/e2eJourney.test.ts` (#2): Real local `.data/routereceipt.json` CRUD + Supabase REST/RPC request/auth header contract test (`reports` & `leads`) | **Local JSON real; Supabase cloud endpoint mocked via `globalThis.fetch` double** |
| **Email Tests** | `tests/reportingSecurity.test.ts` (#4): `400` bad email, `201` email-optional inquiry with `role`, `503 MISSING_CREDENTIALS` when `RESEND_API_KEY` unset, upstream `422 -> 502` error handling, `200` verified Resend send with `/report/<id>?public=1`, `409 CONFLICT` duplicate prevention | **`503`/validation/dedupe real; Resend upstream HTTP mocked via `globalThis.fetch` double** |
| **End-to-End (E2E) Tests** | `tests/e2eJourney.test.ts` (#4): 13-step full journey hitting compiled `dist/index.html`, `/api/models`, `/api/analyze`, simulator recalculation, saved report persistence, public share toggle, sanitized `?public=1` fetch, PDF generation, and controlled Resend dispatch | **Compiled `dist/` & Express real; Resend HTTP mocked via double** |

---

## 3. Tests NOT Performed (Requires External Environment / Credentials)

To keep reporting strictly factual, the following checks have **not** been executed yet:
1. **Live OpenAI API Call (`POST /api/intake`):** `OPENAI_API_KEY` is unset in the workspace; tested via unconfigured `503` guard and controlled `fetch` double only.
2. **Live Gemini API Call (`POST /api/intake` / `POST /api/ai-audit`):** `GEMINI_API_KEY` exists in container runtime, but automated CI avoids live paid external inference calls.
3. **Live Cloud Supabase Instance:** `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are unset here; `/supabase/schema.sql` RLS policies and Postgres triggers have **not** been executed against a live cloud Supabase project yet.
4. **Live Resend Inbox Delivery:** `RESEND_API_KEY` and a verified sending domain are unset; live email delivery to a real inbox has **not** occurred.
5. **Headless Browser E2E (Playwright/Cypress) & Lighthouse Audit:** Neither `chromium` nor `lighthouse` is installed in this Linux container (`which chromium lighthouse` confirmed absent), so automated browser DOM clicking and Lighthouse scores (`Performance`, `Accessibility`, `Best Practices`) remain unmeasured until external staging/deployment.
