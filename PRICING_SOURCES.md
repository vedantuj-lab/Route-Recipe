# Pricing Sources & Verification Policy (`PRICING_SOURCES.md`)

**Catalog Verification Date:** `2026-12-18` (`CATALOG_VERIFICATION_DATE` in `src/lib/models.ts`).

RouteReceipt never invents model prices and never silently recommends unverified, deprecated, outdated, or retired endpoints. Non-eligible entries remain in `MODEL_CATALOG` strictly so teams running legacy stacks can enter them as **current production baselines** and calculate migration savings onto verified active endpoints.

---

## 1. Official Provider Documentation URLs & Pricing Exceptions

| Provider | Official Source URL | Pricing Rules & Exceptions Modeled (`src/lib/models.ts`) |
|---|---|---|
| OpenAI | https://openai.com/api/pricing | Standard, cached input, and 50% Batch API pricing; hidden reasoning tokens on `o1`/`o3-mini` billed at `outputPer1M`; `1,024`-token minimum cache prefix |
| Anthropic | https://platform.claude.com/docs/en/about-claude/pricing & https://platform.claude.com/docs/en/about-claude/models/migrating-to-claude-4 | 5m cache write fee (`1.25x` input rate); `512`-token minimum cache prefix; Claude Haiku 5.5 `>100K` token tier step-up (`$0.10/$0.50` -> `$0.50/$2.50`) |
| Google | https://ai.google.dev/gemini-api/docs/pricing | Explicit context cache `$1.00 / 1M tokens / hour` storage fee; Gemini 3.5 Flash output bills thinking tokens; legacy Gemini 2.5 Pro `>200K` tier (`$2.50/$15.00`) |
| Mistral | https://mistral.ai/pricing & https://docs.mistral.ai | 90% cache read discount on Mistral Large 4; 50% Batch API discount; no serverless cache discount listed for Mistral Small 4; EU/US regional endpoints add ~10% surcharge |
| DeepSeek | https://api-docs.deepseek.com/quick_start/pricing | Modeled at Peak UTC ceiling rates (Off-Peak UTC is 50% cheaper); `64`-token minimum prefix; `supportsBatch: false` (no formal Batch API) |
| Together AI | https://www.together.ai/pricing | Verified symmetric `$0.18/1M` on Llama 3.1 8B Turbo with 50% batch discount; 70B/72B entries explicitly flagged `unverified` and blocked from recommendation targets |

---

## 2. Active Verified Models (`verificationStatus: verified`, `availability: available` — 16 Models)

All rates below are USD per `1,000,000` tokens (`lastVerifiedDate: 2026-12-18`):

| Catalog ID | Official Model ID | Input / 1M | Output / 1M | Cached / 1M | Batch / 1M (In / Out) | Context Window | Known Limitations / Notes |
|---|---|---|---|---|---|---|---|
| `openai/gpt-4o` | `gpt-4o` | $2.50 | $10.00 | $1.25 | $1.25 / $5.00 | 128,000 | 128K context cap; higher output price than GPT-4.1 mini |
| `openai/gpt-4.1` | `gpt-4.1` | $2.00 | $8.00 | $0.50 | $1.00 / $4.00 | 1,047,576 | Max 32,768 output tokens per completion |
| `openai/gpt-4.1-mini` | `gpt-4.1-mini` | $0.40 | $1.60 | $0.10 | $0.20 / $0.80 | 1,047,576 | Deep reasoning chains may still favor `o3-mini` or `gpt-4.1` |
| `openai/gpt-4o-mini` | `gpt-4o-mini` | $0.15 | $0.60 | $0.075 | $0.075 / $0.30 | 128,000 | 128K context cap |
| `openai/gpt-4.1-nano` | `gpt-4.1-nano` | $0.10 | $0.40 | $0.025 | $0.05 / $0.20 | 1,047,576 | Not suited for complex reasoning or multi-step code agents |
| `openai/o1` | `o1` | $15.00 | $60.00 | $7.50 | $7.50 / $30.00 | 200,000 | Hidden CoT reasoning billed at $60/1M; non-realtime latency |
| `openai/o3-mini` | `o3-mini` | $1.10 | $4.40 | $0.55 | $0.55 / $2.20 | 200,000 | Text-only; high `reasoning_effort` multiplies output tokens |
| `anthropic/claude-opus-5-5` | `claude-opus-5-5` | $4.00 | $20.00 | $0.20 (write $5.00) | $2.00 / $10.00 | 1,000,000 | 5m cache write $5.00/1M; min 512 cached tokens |
| `anthropic/claude-sonnet-5-5` | `claude-sonnet-5-5` | $2.00 | $10.00 | $0.10 (write $2.50) | $1.00 / $5.00 | 1,000,000 | Requires >=2 cache hits per 5m TTL to break even |
| `anthropic/claude-haiku-5-5` | `claude-haiku-5-5` | $0.10 | $0.50 | $0.01 (write $0.125) | $0.05 / $0.25 | 1,000,000 | Prompts >100K tokens step up to $0.50 in / $2.50 out |
| `google/gemini-3.5-flash` | `gemini-3.5-flash` | $1.50 | $9.00 | N/A | $0.75 / $4.50 | 1,048,576 | Thinking tokens bill at $9/1M; exact context-cache $/1M unconfirmed |
| `mistral/mistral-large-latest` | `mistral-large-latest` | $0.70 | $2.10 | $0.07 | $0.35 / $1.05 | 1,000,000 | EU/US regional data-processing adds ~10% |
| `mistral/mistral-small-latest` | `mistral-small-latest` | $0.15 | $0.60 | N/A | $0.075 / $0.30 | 256,000 | No cached input discount on standard serverless SKU |
| `deepseek/deepseek-v4-pro` | `deepseek-v4-pro` | $1.32 | $3.96 | $0.044 | N/A | 1,000,000 | Peak UTC ceiling listed (Off-Peak is 50% lower); no Batch API |
| `deepseek/deepseek-flash` | `deepseek-flash` | $0.30 | $1.20 | $0.006 | N/A | 1,000,000 | Peak UTC rates 01:00–04:00 & 06:00–10:00 UTC; no Batch API |
| `together/llama-3.1-8b-turbo` | `meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo` | $0.18 | $0.18 | N/A | $0.09 / $0.09 | 131,072 | 8B capacity limit; serverless prompt caching unconfirmed |

---

## 3. Non-Recommended Baseline & Unverified Entries (15 Models — Excluded from Recommendations)

| Catalog ID | Official Model ID | Status (`verification` / `availability`) | Input / Output ($/1M) | Cached / Batch ($/1M) | Reason / Known Limitation |
|---|---|---|---|---|---|
| `anthropic/claude-3-opus` | `claude-3-opus-20240229` | `unavailable` / `retired` | $15.00 / $75.00 | $1.50 (w $18.75) / $7.50–$37.50 | Retired Jan 5, 2026 on primary Claude API |
| `anthropic/claude-3-7-sonnet` | `claude-3-7-sonnet-20250219` | `unavailable` / `retired` | $3.00 / $15.00 | $0.30 (w $3.75) / $1.50–$7.50 | Retired Feb 19, 2026 on primary Claude API |
| `anthropic/claude-3-5-sonnet` | `claude-3-5-sonnet-20241022` | `unavailable` / `retired` | $3.00 / $15.00 | $0.30 (w $3.75) / $1.50–$7.50 | Retired Oct 28, 2025 on primary Claude API |
| `anthropic/claude-3-5-haiku` | `claude-3-5-haiku-20241022` | `unavailable` / `retired` | $0.80 / $4.00 | $0.08 (w $1.00) / $0.40–$2.00 | Retired Feb 19, 2026; superseded by Haiku 5.5 |
| `google/gemini-2.5-flash-lite` | `gemini-2.5-flash-lite` | `verified` / `deprecated` | $0.10 / $0.40 | $0.01 / $0.05–$0.20 | Restricted to existing users; storage $1.00/1M/hr |
| `google/gemini-2.5-pro` | `gemini-2.5-pro` | `outdated` / `retired` | $1.25 / $10.00 | $0.3125 / $0.625–$5.00 | Retired & auto-rerouted; >200K prompts scaled to $2.50/$15.00 |
| `google/gemini-2.5-flash` | `gemini-2.5-flash` | `outdated` / `retired` | $0.30 / $2.50 | $0.03 / $0.15–$1.25 | Retired; output raised to $2.50/1M due to thinking tokens |
| `google/gemini-2.0-flash-lite` | `gemini-2.0-flash-lite` | `unavailable` / `retired` | $0.075 / $0.30 | N/A / $0.0375–$0.15 | Shut down June 1, 2026 on Google Developer API |
| `mistral/mistral-large-2` | `mistral-large-2411` | `outdated` / `deprecated` | $2.00 / $6.00 | N/A / $1.00–$3.00 | Outdated 128K window; superseded by Mistral Large 4 |
| `mistral/codestral` | `codestral-latest` | `outdated` / `deprecated` | $0.30 / $0.90 | N/A / $0.15–$0.45 | Deprecated endpoint; replacement live SKU unverified |
| `mistral/mistral-small-3` | `mistral-small-2501` | `outdated` / `deprecated` | $0.10 / $0.30 | N/A / $0.05–$0.15 | Superseded by Mistral Small 4 |
| `deepseek/deepseek-r1` | `deepseek-reasoner` | `outdated` / `retired` | $0.55 / $2.19 | $0.14 / N/A | Legacy 64K endpoint replaced by `deepseek-v4-pro` |
| `deepseek/deepseek-v3` | `deepseek-chat` | `outdated` / `retired` | $0.27 / $1.10 | $0.07 / N/A | Legacy 64K endpoint replaced by `deepseek-flash` |
| `together/llama-3.3-70b-turbo` | `meta-llama/Llama-3.3-70B-Instruct-Turbo` | **`unverified`** / `available` | $0.88 / $0.88 | N/A / $0.44–$0.44 | **Unverified Pricing:** dashboard fluctuates $0.88–$1.04/1M |
| `together/qwen-2.5-72b-turbo` | `Qwen/Qwen2.5-72B-Instruct-Turbo` | **`unverified`** / `available` | $1.20 / $1.20 | N/A / $0.60–$0.60 | **Unverified Pricing:** sourced from aggregator; batch/cache unconfirmed |

**Summary (`getCatalogHealthSummary()`):** `31` total entries (`16` verified & available targets + `1` verified/deprecated + `7` outdated + `5` unavailable/retired + `2` unverified). `6` catalog entries record explicit `missingPricingFields`.
