# Model Tiers & Decision Matrix

RouteReceipt structures model selection and three-tier recommendations in `src/lib/recommendations.ts` using deterministic capability and pricing filters.

## 1. Eligibility Gate

Before any model can appear in **Best Quality**, **Best Balance**, **Lowest Suitable Cost**, or **Mixed-Model Routing** tiers, it must satisfy every constraint:

1. `verificationStatus === 'verified'` and `availability === 'available'` (`isModelEligibleForRecommendation`)
2. `contextWindow >= avgInputTokens + avgOutputTokens`
3. `supportedTasks.includes(workload.category)`
4. Required capability constraints satisfied (`structured_output`, `complex_reasoning` -> `reasoning` capability, `coding`, `long_context`)
5. Cross-provider constraint respected (`allowCrossProvider === false` restricts candidates to `workload.currentModel.provider`)

## 2. Three-Tier Decision Matrix

For every workload, RouteReceipt computes and presents three distinct candidate roles:

| Tier Role | Selection Criteria | Typical Model Profile |
|---|---|---|
| **Best Quality** | Highest capability/quality score among eligible candidates meeting latency/task constraints; favors `flagship` and `reasoning` tiers | `claude-opus-5-5`, `claude-sonnet-5-5`, `gpt-4.1`, `o1`, `gemini-3.5-flash` |
| **Best Balance** | Optimal quality-to-cost efficiency under `qualityTolerance` (`strict`, `balanced`, `aggressive`) and workload `qualityRequirement` | `gpt-4.1-mini`, `deepseek-flash`, `mistral-large-latest`, `o3-mini`, `claude-sonnet-5-5` |
| **Lowest Suitable Cost** | Lowest monthly bill among eligible candidates passing minimum quality & capability gates for the workload category | `gpt-4.1-nano`, `claude-haiku-5-5`, `mistral-small-latest`, `llama-3.1-8b-turbo`, `gpt-4o-mini` |

## 3. Mixed-Model Routing Tiers

When `routingEnabled` is active, traffic splits across three cost tiers summing strictly to `100%`:
- **Simple Tier (`routingSimplePct`):** Economy-tier verified model (e.g., `gpt-4.1-nano`, `claude-haiku-5-5`, `mistral-small-latest`).
- **Balanced Tier (`routingMediumPct`):** Balanced-tier verified model (e.g., `gpt-4.1-mini`, `deepseek-flash`, `claude-sonnet-5-5`).
- **Complex / Fallback Tier (`100 - Simple - Balanced`):** Selected primary target or quality-preserving fallback model.

## 4. Evidence Attribution

Every model card and tier recommendation carries explicit evidence classification (`verified_benchmark`, `provider_claim`, `internal_testing`, `unverified_estimate`), known quality trade-offs, performance limitations, last verification date, and direct official pricing link.
