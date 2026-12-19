# Release Gates & Production Readiness

## 1. Automated Verification Gates

| Gate | Command / Check | Status | Notes |
|---|---|---|---|
| TypeScript Strict Check | `npx tsc --noEmit` | PASS | 0 errors |
| Strict Unused / Lint Check | `npm run lint` (`--noUnusedLocals --noUnusedParameters`) | PASS | 0 warnings / 0 errors |
| Automated Test Suite | `npm test` (3 suites, 24 tests) | PASS | 24/24 passed |
| Production Build | `npm run build` | PASS | `dist/` built (`543KB` entry JS, `34KB` CSS, `398KB` lazy PDF chunk) |
| Client Bundle Secret Audit | `grep` across `dist/` | PASS | 0 API keys or service-role tokens found in browser bundle |
| Dependency Security Audit | `bun audit` (282 packages) | PASS | 0 vulnerabilities |
| Live HTTP Endpoint Check | `curl` against `http://127.0.0.1:3000` | PASS | `/` `9.7ms`, `/api/models` `2.6ms`, `/api/reports` `6.7ms`, `/api/ai-budget` `7.5ms` |

## 2. External & Environment Gates (Requires User Credentials)

| Gate | Current State | Action Required Before Live Production Traffic |
|---|---|---|
| Supabase PostgreSQL | Schema & migration ready; local JSON active in dev | Provision Supabase project, execute `/supabase/schema.sql`, set `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` |
| OpenAI & Gemini AI | Handlers & budget guard verified; keys unset in dev repo | Configure `OPENAI_API_KEY` and/or `GEMINI_API_KEY` in runtime secrets + provider billing caps |
| Resend Email | Integration verified with controlled double & 503 guard | Set `RESEND_API_KEY`, verify sending domain, set `RESEND_FROM_EMAIL` & `APP_URL` |
| Headless Browser Lighthouse | Not measured in container (`chromium`/`lighthouse` absent) | Run Lighthouse CI / Chrome DevTools audit against deployed staging URL to confirm `Performance >= 85`, `Accessibility >= 90`, `Best Practices >= 90` |
| Vercel Production Deploy | `vercel.json` and `api/index.ts` prepared | Link Git repository in Vercel, add environment secrets, and run production deployment |
