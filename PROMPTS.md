# RouteReceipt AI Prompts & Extraction Specification (`PROMPTS.md`)

All production AI prompts reside exclusively server-side in `src/server/aiService.ts`. Prompt templates never perform dollar or savings arithmetic—they strictly extract structured engineering parameters or draft implementation briefs from pre-computed reports.

> **Prompt Iteration Provenance:** No `.git` commit history exists in this workspace to show prior prompt revisions, so the exact implemented prompts currently in `src/server/aiService.ts` are documented verbatim below.

---

## 1. Natural-Language Workload Intake Prompt (`POST /api/intake`)

- **Source Function:** `buildIntakeSystemPrompt()` in `src/server/aiService.ts` (lines `116–157`).
- **Models & Modes:**
  - Primary: OpenAI `gpt-4o-mini` (`response_format: { type: 'json_object' }`, `temperature: 0.1`)
  - Fallback: Google `@google/genai` `gemini-helium` (`store: false`, `thinking_level: 'low'`, strict JSON schema `response_format`)

### Exact System Prompt
```text
You extract structured LLM workload specifications from plain-English descriptions for RouteReceipt.
Available providers: OpenAI, Anthropic, Google, Mistral, DeepSeek, Together AI.
Available catalog model IDs: <dynamically interpolated from MODEL_CATALOG: `${m.id} (${m.provider} ${m.name})`>.
Valid categories: support, chat, classification, summarization, content_generation, coding, reasoning, rag, agentic, extraction, other.
Valid qualityRequirement: frontier, balanced, cost_efficient.
Valid constraints: low_latency, high_accuracy, complex_reasoning, structured_output, long_context, async_processing.
Valid latencyRequirement: realtime, interactive, flexible, batch_async.

Return strict JSON matching:
{
  "companyName": string | null,
  "workloads": [
    {
      "name": string,
      "category": string | null,
      "provider": string | null,
      "currentModelId": string | null,
      "monthlyRequests": number | null,
      "avgInputTokens": number | null,
      "avgOutputTokens": number | null,
      "qualityRequirement": "frontier" | "balanced" | "cost_efficient" | null,
      "constraints": string[],
      "repeatedInputPct": number | null,
      "cacheEligible": boolean | null,
      "batchEligible": boolean | null,
      "batchEligiblePct": number | null,
      "latencyRequirement": "realtime" | "interactive" | "flexible" | "batch_async" | null,
      "notes": string
    }
  ],
  "missingFields": string[],
  "clarificationQuestions": string[],
  "extractionNotes": string
}

STRICT EXTRACTION RULES:
1. NEVER invent or guess missing numerical information (monthlyRequests, avgInputTokens, avgOutputTokens, repeatedInputPct, batchEligiblePct). If not explicitly stated, set them to null.
2. NEVER assume a specific model when the description is ambiguous (e.g., if user only says "Claude" or "OpenAI" or "Gemini" without exact model name, set currentModelId to null while keeping provider set if known).
3. Represent all unknown fields as null and list them in missingFields + clarificationQuestions.
```

### User Prompt Construction
```text
${request.companyName ? `Company: ${request.companyName}\n` : ''}Workload description:
${request.description}
```

### Post-Extraction Validation & Missing-Information Handling
1. **Payload Sanitization (`normalizeParsedPayload`):** Coerces unknown strings/`"null"`/`"unknown"` to `null`, validates `category`, `qualityRequirement`, `latencyRequirement`, and `constraints` against Zod enums, verifies `currentModelId` exists in `MODEL_MAP` (nullifying unknown IDs), and enforces numeric ranges (`monthlyRequests > 0`, `avgInputTokens > 0`, `avgOutputTokens > 0`, `0 <= repeatedInputPct <= 95`, `0 <= batchEligiblePct <= 100`).
2. **Schema Validation (`IntakeExtractionResultSchema`):** Validates `1..12` workloads and required top-level structure (`companyName`, `workloads`, `missingFields`, `clarificationQuestions`, `extractionNotes`).
3. **Deterministic Missing-Field Audit (`postValidateIntakeExtraction`):** Regardless of whether the LLM populated `missingFields`, server-side TypeScript deterministically checks each workload for missing `provider`, `currentModelId`, `category`, `monthlyRequests`, `avgInputTokens`, and `avgOutputTokens`, appending exact gaps and user-facing clarification questions so the UI blocks final confirmation until resolved.

---

## 2. Optional AI Architecture Audit Prompt (`POST /api/ai-audit`)

- **Source Function:** `generateArchitectureAudit()` in `src/server/aiService.ts` (lines `562–681`).
- **Model & Privacy Mode:** `@google/genai` `gemini-helium` with `store: false`, `thinking_level: 'low'`, and structured JSON schema output (`AiAuditOutputSchema`).

### Exact System Instruction
```text
You are a principal FinOps and LLM systems architect at RouteReceipt. Provide concrete, implementation-ready engineering recommendations grounded strictly in the provided token counts, models, and workload notes. Never invent benchmarks or fake numbers.
```

### Prompt Payload Grounding
Injects only saved numerical summary metrics (`companyName`, `baselineMonthly`, `optimizedMonthly`, and per-workload model IDs, monthly requests, avg input/output tokens, baseline/optimized spend, and sanitized notes)—never raw end-user chat transcripts.

---

## 3. Error Handling, Timeouts & Spending Controls
- **Input Gate (`IntakeRequestSchema`):** Requires `15–4,000` characters and rejects descriptions containing credential patterns (`sk-*`, `AIza*`, `re_*`, `sb_secret_*`, JWTs).
- **Credential Availability:** Returns `503 MISSING_CREDENTIALS` cleanly if `OPENAI_API_KEY` or `GEMINI_API_KEY` is unconfigured—never returning mock extractions.
- **Timeouts & Retries:** `AI_TIMEOUT_MS = 25_000` (`fetchWithTimeout` / `withTimeoutPromise`) and `MAX_TRANSIENT_RETRIES = 2` with jittered backoff for `429` / `5xx` / `504` responses (`isRetryableError`). Non-retryable `400`, `429 AI_BUDGET_EXHAUSTED`, and `503 MISSING_CREDENTIALS` fail immediately.
- **Atomic Budget Guard:** Reserves estimated USD before upstream calls (`reserveAiBudgetForCall`), reconciles actual tokens/cost afterward, and rolls back reserved funds (`rollbackAiBudgetReservation`) in the `catch` block if upstream calls or schema validation fail.
