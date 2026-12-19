# Pricing Sources & Verification Policy

**Catalog Verification Date:** `2026-12-18` (defined in `src/lib/models.ts` as `CATALOG_VERIFICATION_DATE`).

RouteReceipt never invents model prices and never silently recommends unverified, deprecated, or retired endpoints. Unverified and legacy endpoints remain in `MODEL_CATALOG` strictly so teams can enter them as **current production baselines** and compute migration savings onto verified active alternatives.

## 1. Official Provider Documentation URLs

| Provider | Official Source URL | Pricing Rules & Exceptions Modeled |
|---|---|---|
| OpenAI | https://openai.com/api/pricing | Standard/cached/50% batch rates; hidden reasoning tokens on `o1`/`o3-mini` billed at `outputPer1M`; `1,024`-token cache minimum prefix |
| Anthropic | https://platform.claude.com/docs/en/about-claude/pricing & https://platform.claude.com/docs/en/about-claude/models/migrating-to-claude-4 | Explicit 5m cache write fees (`1.25x` input rate); `512`-token minimum prefix; Claude Haiku 5.5 `>100K` prompt tier step-up (`$0.10/$0.50` -> `$0.50/$2.50`) |
| Google | https://ai.google.dev/gemini-api/docs/pricing | Explicit context cache `$1.00 / 1M / hr` storage fee; Gemini 3.5 Flash output includes thinking tokens; legacy Gemini 2.5 Pro `>200K` tier (`$2.50/$15.00`) |
| Mistral | https://mistral.ai/pricing & https://docs.mistral.ai | 90% cache read discount on Mistral Large 4; 50% Batch API support; no serverless cache discount on Mistral Small 4 |
| DeepSeek | https://api-docs.deepseek.com/quick_start/pricing | Peak UTC ceiling rates modeled conservatively (Off-Peak UTC is 50% cheaper); `64`-token minimum prefix; `supportsBatch: false` |
| Together AI | https://www.together.ai/pricing | Symmetric serverless pricing on verified Llama 3.1 8B Turbo; 50% batch discount; unverified 70B/72B entries blocked from recommendations |

## 2. Active Verified Models (`verificationStatus: verified`, `availability: available`)

| Catalog ID | Official Model ID | Input / 1M | Output / 1M | Cached / 1M | Batch / 1M (In / Out) | Context Window |
|---|---|---|---|---|---|---|
| `openai/gpt-4o` | `gpt-4o` | $2.50 | $10.00 | $1.25 | $1.25 / $5.00 | 128,000 |
| `openai/gpt-4.1` | `gpt-4.1` | $2.00 | $8.00 | $0.50 | $1.00 / $4.00 | 1,047,576 |
| `openai/gpt-4.1-mini` | `gpt-4.1-mini` | $0.40 | $1.60 | $0.10 | $0.20 / $0.80 | 1,047,576 |
| `openai/gpt-4o-mini` | `gpt-4o-mini` | $0.15 | $0.60 | $0.075 | $0.075 / $0.30 | 128,000 |
| `openai/gpt-4.1-nano` | `gpt-4.1-nano` | $0.10 | $0.40 | $0.025 | $0.05 / $0.20 | 1,047,576 |
| `openai/o1` | `o1` | $15.00 | $60.00 | $7.50 | $7.50 / $30.00 | 200,000 |
| `openai/o3-mini` | `o3-mini` | $1.10 | $4.40 | $0.55 | $0.55 / $2.20 | 200,000 |
| `anthropic/claude-opus-5-5` | `claude-opus-5-5` | $4.00 | $20.00 | $0.20 (write $5.00) | $2.00 / $10.00 | 1,000,000 |
| `anthropic/claude-sonnet-5-5` | `claude-sonnet-5-5` | $2.00 | $10.00 | $0.10 (write $2.50) | $1.00 / $5.00 | 1,000,000 |
| `anthropic/claude-haiku-5-5` | `claude-haiku-5-5` | $0.10 | $0.50 | $0.01 (write $0.125) | $0.05 / $0.25 | 1,000,000 |
| `google/gemini-3.5-flash` | `gemini-3.5-flash` | $1.50 | $9.00 | N/A | $0.75 / $4.50 | 1,048,576 |
| `mistral/mistral-large-latest` | `mistral-large-latest` | $0.70 | $2.10 | $0.07 | $0.35 / $1.05 | 1,000,000 |
| `mistral/mistral-small-latest` | `mistral-small-latest` | $0.15 | $0.60 | N/A | $0.075 / $0.30 | 256,000 |
| `deepseek/deepseek-v4-pro` | `deepseek-v4-pro` | $1.32 | $3.96 | $0.044 | N/A | 1,000,000 |
| `deepseek/deepseek-flash` | `deepseek-flash` | $0.30 | $1.20 | $0.006 | N/A | 1,000,000 |
| `together/llama-3.1-8b-turbo` | `meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo` | $0.18 | $0.18 | N/A | $0.09 / $0.09 | 131,072 |

## 3. Non-Recommended Baseline Entries (Deprecated, Retired, Outdated, or Unverified)

- **Unavailable / Retired (`verificationStatus: unavailable`, `availability: retired`):** `anthropic/claude-3-opus`, `anthropic/claude-3-7-sonnet`, `anthropic/claude-3-5-sonnet`, `anthropic/claude-3-5-haiku`, `google/gemini-2.0-flash-lite`
- **Outdated (`verificationStatus: outdated`):** `google/gemini-2.5-pro`, `google/gemini-2.5-flash`, `mistral/mistral-large-2`, `mistral/codestral`, `mistral/mistral-small-3`, `deepseek/deepseek-r1`, `deepseek/deepseek-v3`
- **Deprecated Existing-Only (`verificationStatus: verified`, `availability: deprecated`):** `google/gemini-2.5-flash-lite`
- **Unverified Pricing (`verificationStatus: unverified`):** `together/llama-3.3-70b-turbo`, `together/qwen-2.5-72b-turbo` (excluded from recommendation candidates until exact serverless dashboard SKU rates are confirmed).
