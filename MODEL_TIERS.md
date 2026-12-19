# Model Tiers, Suitability & Evidence Matrix (`MODEL_TIERS.md`)

RouteReceipt groups verified active models into three workload quality profiles (`frontier`, `balanced`, `cost_efficient`) and renders three deterministic candidate tiers per workload (`Best Quality`, `Best Balance`, `Lowest Suitable Cost`) in `src/lib/recommendations.ts`.

> **Benchmark Policy:** RouteReceipt **does not invent composite numeric quality scores** or fabricate Elo/percentage eval tables. Every quality and latency claim in `src/lib/models.ts` carries an explicit `evidenceType` tag distinguishing genuine published benchmarks from provider claims or unverified estimates.

---

## 1. Model Eligibility Gate (`isModelEligibleForRecommendation`)

Before any endpoint can be recommended as a replacement or routing tier, it must pass all five deterministic checks:
1. `verificationStatus === 'verified'` and `availability === 'available'` (`16` of `31` catalog entries pass as of `2026-12-18`).
2. `contextWindow >= avgInputTokens + avgOutputTokens`.
3. `supportedTasks.includes(workload.category)`.
4. Hard capability alignment (`structured_output`, `complex_reasoning` -> `reasoning`, `coding`, `long_context`).
5. Scope alignment (`allowCrossProvider === false` restricts candidates strictly to `workload.currentModel.provider`).

---

## 2. Three Workload Quality Categories

### A. Frontier Quality (`flagship` & `reasoning` tiers)
- **Workload Suitability:** Multi-step architectural reasoning, complex codebase refactoring (`coding`), long-horizon agentic workflows (`agentic`), research/STEM synthesis (`reasoning`), and high-stakes analysis where minimal accuracy drop is acceptable (`qualityRequirement: 'frontier'` or `qualityTolerance: 'strict'`).
- **Eligible Verified Models:**
  - `anthropic/claude-opus-5-5` ($4.00/$20.00, 1M ctx)
  - `openai/o1` ($15.00/$60.00, 200K ctx)
  - `openai/gpt-4o` ($2.50/$10.00, 128K ctx)
  - `openai/gpt-4.1` ($2.00/$8.00, 1M ctx)
  - `google/gemini-3.5-flash` ($1.50/$9.00, 1M ctx)
  - `deepseek/deepseek-v4-pro` ($1.32/$3.96, 1M ctx)
  - `openai/o3-mini` ($1.10/$4.40, 200K ctx)
  - `mistral/mistral-large-latest` ($0.70/$2.10, 1M ctx)

### B. Balanced Quality (`balanced` tier)
- **Workload Suitability:** Production customer support (`support`), RAG synthesis (`rag`), everyday code review, tool orchestration, and structured extraction balancing output fidelity with `70–90%` unit cost reduction (`qualityRequirement: 'balanced'`).
- **Eligible Verified Models:**
  - `anthropic/claude-sonnet-5-5` ($2.00/$10.00, 1M ctx)
  - `openai/gpt-4.1-mini` ($0.40/$1.60, 1M ctx)
  - `deepseek/deepseek-flash` ($0.30/$1.20, 1M ctx)

### C. Cost-Efficient (`economy` tier)
- **Workload Suitability:** High-volume intent classification (`classification`), routing gates, FAQ chat (`chat`), lightweight summarization (`summarization`), and schema-constrained JSON extraction (`extraction`) (`qualityRequirement: 'cost_efficient'` or simple mixed-routing traffic).
- **Eligible Verified Models:**
  - `openai/gpt-4o-mini` ($0.15/$0.60, 128K ctx)
  - `mistral/mistral-small-latest` ($0.15/$0.60, 256K ctx)
  - `together/llama-3.1-8b-turbo` ($0.18/$0.18, 131K ctx)
  - `openai/gpt-4.1-nano` ($0.10/$0.40, 1M ctx)
  - `anthropic/claude-haiku-5-5` ($0.10/$0.50 up to 100K ctx; steps up >100K)

---

## 3. Three-Tier Candidate Decision Matrix (`src/lib/recommendations.ts`)

| Recommended Role | Selection Criteria | Operational Use Case |
|---|---|---|
| **Best Quality (`Safe Drop-In`)** | Highest quality/tier candidate satisfying constraints & latency SLA | Teams migrating off retired endpoints (`claude-3-5-sonnet` -> `claude-sonnet-5-5`) or preserving strict quality |
| **Best Balance (`Recommended`)** | Strongest cost-efficiency step matching `qualityTolerance` | Default migration balancing reliability and 60–85% spend reduction |
| **Lowest Suitable Cost (`Aggressive`)** | Lowest monthly bill among eligible candidates passing task & capability filters | High-volume classification, extraction, and simple routing tiers |

---

## 4. Benchmark Evidence vs. Provider Claims & Assumptions

| Evidence Classification (`src/lib/models.ts`) | Models Carrying Tag | What Is Verified vs. Assumed |
|---|---|---|
| **`verified_benchmark`** | `gpt-4.1` (SWE-bench Verified / MultiChallenge), `gpt-4.1-mini` (GPT-4.1 suite), `gpt-4o-mini` (MMLU & extraction), `o1` (AIME & GPQA Diamond), `o3-mini` (SWE-bench & AIME), `deepseek-r1`, `llama-3.1-8b-turbo`, `llama-3.3-70b-turbo`, `qwen-2.5-72b-turbo` | Backed by named public model cards/technical reports. Exact task equivalence on *your* private prompts is **not** assumed—teams must validate on an internal golden eval set before production cutover. |
| **`provider_claim`** | `gpt-4o`, `gpt-4.1-nano`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`, `gemini-3.5-flash`, `mistral-large-latest`, `mistral-small-latest`, `deepseek-v4-pro`, `deepseek-flash` | Quality/latency statements come from official vendor documentation; quantitative head-to-head benchmark parity is **assumed subject to user QA**, not verified independently in RouteReceipt. |
| **`unverified_estimate`** | `together/llama-3.3-70b-turbo`, `together/qwen-2.5-72b-turbo` | Sourced from secondary aggregators with unresolved SKU ranges (`$0.88–$1.04/1M`); **strictly blocked** from recommendation targets. |
