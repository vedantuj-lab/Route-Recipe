import { GoogleGenAI } from '@google/genai';
import type { AiArchitectureAudit } from '../lib/engine.ts';
import { MODEL_CATALOG, MODEL_MAP, PROVIDERS, type ProviderName } from '../lib/models.ts';
import {
  AiAuditOutputSchema,
  IntakeExtractionResultSchema,
  LatencyRequirementSchema,
  QualityRequirementSchema,
  WorkloadCategorySchema,
  WorkloadConstraintSchema,
  type AiAuditRequest,
  type IntakeExtractionResult,
  type IntakeRequest,
  type WorkloadConstraint,
} from '../lib/schemas.ts';
import {
  estimateReservationUsd,
  reconcileAiBudgetAfterCall,
  reserveAiBudgetForCall,
  rollbackAiBudgetReservation,
} from './budget.ts';
import { AppError, fetchWithTimeout, safeLog } from './errors.ts';

const AI_TIMEOUT_MS = 25_000;
const MAX_TRANSIENT_RETRIES = 2;

function getOpenAiKey(): string | null {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key || key === 'MY_OPENAI_API_KEY') return null;
  return key;
}

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function withTimeoutPromise<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new AppError(
          504,
          'UPSTREAM_TIMEOUT',
          `${label} timed out after ${Math.round(timeoutMs / 1000)}s.`,
        ),
      );
    }, timeoutMs);

    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(err: unknown): boolean {
  if (err instanceof AppError) {
    if (
      err.code === 'MISSING_CREDENTIALS' ||
      err.code === 'INVALID_REQUEST' ||
      err.code === 'AI_BUDGET_EXHAUSTED'
    ) {
      return false;
    }
    if (err.statusCode === 504 || err.statusCode === 503 || err.statusCode === 429) {
      return true;
    }
    if (err.details && typeof err.details === 'object' && 'upstreamStatus' in err.details) {
      const s = Number((err.details as { upstreamStatus?: unknown }).upstreamStatus);
      return s === 429 || s >= 500;
    }
    return false;
  }
  return err instanceof Error;
}

async function withRetry<T>(
  operationName: string,
  fn: (attempt: number) => Promise<T>,
  maxRetries = MAX_TRANSIENT_RETRIES,
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastErr = err;
      if (attempt >= maxRetries || !isRetryableError(err)) {
        throw err;
      }
      const backoffMs = Math.min(1500, 300 * Math.pow(2, attempt) + Math.floor(Math.random() * 100));
      safeLog('warn', `Retrying transient AI call: ${operationName}`, {
        attempt: attempt + 1,
        backoffMs,
      });
      await sleep(backoffMs);
    }
  }
  throw lastErr;
}

function buildIntakeSystemPrompt(): string {
  const catalogList = MODEL_CATALOG.map((m) => `${m.id} (${m.provider} ${m.name})`).join(', ');
  return `You extract structured LLM workload specifications from plain-English descriptions for RouteReceipt.
Available providers: ${PROVIDERS.join(', ')}.
Available catalog model IDs: ${catalogList}.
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
3. Represent all unknown fields as null and list them in missingFields + clarificationQuestions.`;
}

function normalizeNullableString(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'unknown') {
    return null;
  }
  return trimmed;
}

function normalizeProvider(val: unknown): ProviderName | null {
  const s = normalizeNullableString(val);
  if (!s) return null;
  const matched = PROVIDERS.find((p) => p.toLowerCase() === s.toLowerCase());
  return matched ?? null;
}

function normalizeParsedPayload(rawInput: unknown): unknown {
  const obj = (rawInput && typeof rawInput === 'object' ? rawInput : {}) as Record<
    string,
    unknown
  >;
  const rawWorkloads = Array.isArray(obj.workloads) ? obj.workloads : [];

  return {
    companyName: normalizeNullableString(obj.companyName),
    workloads: rawWorkloads.map((entry, i) => {
      const w = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
      const rawModelId = normalizeNullableString(w.currentModelId);
      const modelSpec = rawModelId ? MODEL_MAP[rawModelId] : undefined;
      const categoryParse = WorkloadCategorySchema.safeParse(normalizeNullableString(w.category));
      const qualityParse = QualityRequirementSchema.safeParse(
        normalizeNullableString(w.qualityRequirement),
      );
      const latencyParse = LatencyRequirementSchema.safeParse(
        normalizeNullableString(w.latencyRequirement),
      );
      const constraints: WorkloadConstraint[] = Array.isArray(w.constraints)
        ? w.constraints
            .map((c) => WorkloadConstraintSchema.safeParse(c))
            .filter((r): r is { success: true; data: WorkloadConstraint } => r.success)
            .map((r) => r.data)
        : [];

      const inferredProvider = modelSpec?.provider ?? normalizeProvider(w.provider);

      return {
        name: normalizeNullableString(w.name) ?? `Workload ${i + 1}`,
        category: categoryParse.success ? categoryParse.data : null,
        provider: inferredProvider,
        currentModelId: modelSpec ? modelSpec.id : null,
        monthlyRequests:
          typeof w.monthlyRequests === 'number' && Number.isFinite(w.monthlyRequests) && w.monthlyRequests > 0
            ? Math.round(w.monthlyRequests)
            : null,
        avgInputTokens:
          typeof w.avgInputTokens === 'number' && Number.isFinite(w.avgInputTokens) && w.avgInputTokens > 0
            ? Math.round(w.avgInputTokens)
            : null,
        avgOutputTokens:
          typeof w.avgOutputTokens === 'number' && Number.isFinite(w.avgOutputTokens) && w.avgOutputTokens > 0
            ? Math.round(w.avgOutputTokens)
            : null,
        qualityRequirement: qualityParse.success ? qualityParse.data : null,
        constraints,
        repeatedInputPct:
          typeof w.repeatedInputPct === 'number' &&
          Number.isFinite(w.repeatedInputPct) &&
          w.repeatedInputPct >= 0 &&
          w.repeatedInputPct <= 95
            ? w.repeatedInputPct
            : null,
        cacheEligible: typeof w.cacheEligible === 'boolean' ? w.cacheEligible : null,
        batchEligible: typeof w.batchEligible === 'boolean' ? w.batchEligible : null,
        batchEligiblePct:
          typeof w.batchEligiblePct === 'number' &&
          Number.isFinite(w.batchEligiblePct) &&
          w.batchEligiblePct >= 0 &&
          w.batchEligiblePct <= 100
            ? w.batchEligiblePct
            : null,
        latencyRequirement: latencyParse.success ? latencyParse.data : null,
        notes: typeof w.notes === 'string' ? w.notes.slice(0, 1000) : '',
      };
    }),
    missingFields: Array.isArray(obj.missingFields)
      ? obj.missingFields.filter((x): x is string => typeof x === 'string')
      : [],
    clarificationQuestions: Array.isArray(obj.clarificationQuestions)
      ? obj.clarificationQuestions.filter((x): x is string => typeof x === 'string')
      : [],
    extractionNotes:
      normalizeNullableString(obj.extractionNotes) ??
      'Extracted structured workload details from description.',
  };
}

function postValidateIntakeExtraction(raw: IntakeExtractionResult): IntakeExtractionResult {
  const missing = new Set<string>();
  const questions = new Set<string>();

  const normalizedWorkloads = raw.workloads.map((w, idx) => {
    const label = w.name || `Workload ${idx + 1}`;
    const validModel = w.currentModelId ? MODEL_MAP[w.currentModelId] : undefined;
    const resolvedProvider = validModel?.provider ?? w.provider;

    if (!resolvedProvider) {
      missing.add(`${label}: provider`);
      questions.add(`Which AI provider currently hosts "${label}"?`);
    }
    if (!validModel) {
      missing.add(`${label}: currentModelId`);
      questions.add(`Which exact model currently serves "${label}"?`);
    }
    if (!w.category) {
      missing.add(`${label}: category`);
      questions.add(`Which workload category best fits "${label}"?`);
    }
    if (w.monthlyRequests === null) {
      missing.add(`${label}: monthlyRequests`);
      questions.add(`Approximately how many monthly requests does "${label}" handle?`);
    }
    if (w.avgInputTokens === null) {
      missing.add(`${label}: avgInputTokens`);
      questions.add(`What is the average input prompt size (tokens) for "${label}"?`);
    }
    if (w.avgOutputTokens === null) {
      missing.add(`${label}: avgOutputTokens`);
      questions.add(`What is the average output completion size (tokens) for "${label}"?`);
    }

    return {
      ...w,
      provider: resolvedProvider ?? null,
      currentModelId: validModel ? validModel.id : null,
    };
  });

  return {
    ...raw,
    workloads: normalizedWorkloads,
    missingFields: Array.from(missing),
    clarificationQuestions: Array.from(questions),
  };
}

function extractGeminiUsage(
  interaction: { usage?: { total_input_tokens?: number; total_output_tokens?: number; total_tokens?: number } },
  fallbackInputChars: number,
  fallbackOutputChars: number,
): { totalTokens: number; actualCostUsd: number } {
  const inputTokens =
    interaction.usage?.total_input_tokens ?? Math.max(200, Math.ceil(fallbackInputChars / 3.8));
  const outputTokens =
    interaction.usage?.total_output_tokens ?? Math.max(150, Math.ceil(fallbackOutputChars / 3.8));
  const totalTokens = interaction.usage?.total_tokens ?? inputTokens + outputTokens;
  const actualCostUsd = (inputTokens / 1_000_000) * 0.1 + (outputTokens / 1_000_000) * 0.4;
  return { totalTokens, actualCostUsd: Number(actualCostUsd.toFixed(6)) };
}

export async function extractIntakeWorkloads(request: IntakeRequest): Promise<{
  extraction: IntakeExtractionResult;
  providerUsed: 'openai' | 'gemini';
  modelUsed: string;
}> {
  const openAiKey = getOpenAiKey();
  const geminiClient = getGeminiClient();

  let selectedProvider: 'openai' | 'gemini';
  if (request.preferredAiProvider === 'openai') {
    if (!openAiKey) {
      throw new AppError(
        503,
        'MISSING_CREDENTIALS',
        'OPENAI_API_KEY is not configured on the server. Add it in Settings > Secrets to run OpenAI intake extraction.',
      );
    }
    selectedProvider = 'openai';
  } else if (request.preferredAiProvider === 'gemini') {
    if (!geminiClient) {
      throw new AppError(
        503,
        'MISSING_CREDENTIALS',
        'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to run Gemini intake extraction.',
      );
    }
    selectedProvider = 'gemini';
  } else if (openAiKey) {
    selectedProvider = 'openai';
  } else if (geminiClient) {
    selectedProvider = 'gemini';
  } else {
    throw new AppError(
      503,
      'MISSING_CREDENTIALS',
      'No AI provider key is configured. Set OPENAI_API_KEY or GEMINI_API_KEY in Settings > Secrets.',
    );
  }

  const systemPrompt = buildIntakeSystemPrompt();
  const userInput = `${request.companyName ? `Company: ${request.companyName}\n` : ''}Workload description:\n${request.description}`;

  // Atomic budget reservation BEFORE calling upstream provider
  const reservedUsd = estimateReservationUsd(
    selectedProvider,
    systemPrompt.length + userInput.length,
  );
  await reserveAiBudgetForCall(selectedProvider, reservedUsd);

  try {
    if (selectedProvider === 'openai') {
      const modelUsed = 'gpt-4o-mini';
      const body = await withRetry('openai-intake', async () => {
        const response = await fetchWithTimeout(
          'https://api.openai.com/v1/chat/completions',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${openAiKey}`,
            },
            body: JSON.stringify({
              model: modelUsed,
              response_format: { type: 'json_object' },
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userInput },
              ],
              temperature: 0.1,
            }),
          },
          AI_TIMEOUT_MS,
          'OpenAI Intake API',
        );

        if (!response.ok) {
          const errText = await response.text().catch(() => '');
          safeLog('error', 'OpenAI intake failed', {
            status: response.status,
            body: errText.slice(0, 250),
          });
          throw new AppError(
            response.status === 429 ? 503 : 502,
            'AI_PROVIDER_ERROR',
            `OpenAI API returned status ${response.status}. Verify OPENAI_API_KEY and billing quota.`,
            { upstreamStatus: response.status },
          );
        }

        return (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
      });

      const rawText = body.choices?.[0]?.message?.content?.trim();
      if (!rawText) {
        throw new AppError(502, 'AI_PROVIDER_ERROR', 'OpenAI returned an empty intake response.');
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        throw new AppError(502, 'AI_PROVIDER_ERROR', 'OpenAI returned malformed JSON.');
      }

      const normalized = normalizeParsedPayload(parsedJson);
      const validated = IntakeExtractionResultSchema.safeParse(normalized);
      if (!validated.success) {
        throw new AppError(
          502,
          'AI_PROVIDER_ERROR',
          'OpenAI intake response failed schema validation.',
          validated.error.flatten(),
        );
      }

      const promptTokens =
        body.usage?.prompt_tokens ?? Math.ceil((systemPrompt.length + userInput.length) / 3.8);
      const completionTokens = body.usage?.completion_tokens ?? Math.ceil(rawText.length / 3.8);
      const actualCost = Number(
        ((promptTokens / 1_000_000) * 0.15 + (completionTokens / 1_000_000) * 0.6).toFixed(6),
      );
      await reconcileAiBudgetAfterCall(
        'openai',
        reservedUsd,
        actualCost,
        promptTokens + completionTokens,
      );

      return {
        extraction: postValidateIntakeExtraction(validated.data),
        providerUsed: 'openai',
        modelUsed,
      };
    }

    // Gemini fallback via @google/genai Interactions API
    const modelUsed = 'gemini-helium';
    const interaction = await withRetry('gemini-intake', async () => {
      try {
        return await withTimeoutPromise(
          geminiClient!.interactions.create({
            model: modelUsed,
            input: userInput,
            system_instruction: systemPrompt,
            generation_config: { thinking_level: 'low' },
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  companyName: { type: 'string' },
                  workloads: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        name: { type: 'string' },
                        category: { type: 'string' },
                        provider: { type: 'string' },
                        currentModelId: { type: 'string' },
                        monthlyRequests: { type: 'number' },
                        avgInputTokens: { type: 'number' },
                        avgOutputTokens: { type: 'number' },
                        qualityRequirement: { type: 'string' },
                        constraints: { type: 'array', items: { type: 'string' } },
                        repeatedInputPct: { type: 'number' },
                        cacheEligible: { type: 'boolean' },
                        batchEligible: { type: 'boolean' },
                        batchEligiblePct: { type: 'number' },
                        latencyRequirement: { type: 'string' },
                        notes: { type: 'string' },
                      },
                      required: ['name'],
                    },
                  },
                  missingFields: { type: 'array', items: { type: 'string' } },
                  clarificationQuestions: { type: 'array', items: { type: 'string' } },
                  extractionNotes: { type: 'string' },
                },
                required: ['workloads', 'missingFields', 'clarificationQuestions', 'extractionNotes'],
              },
            },
          }),
          AI_TIMEOUT_MS,
          'Gemini Intake API',
        );
      } catch (err: unknown) {
        if (err instanceof AppError) throw err;
        safeLog('error', 'Gemini intake failed', { err });
        throw new AppError(
          502,
          'AI_PROVIDER_ERROR',
          err instanceof Error ? err.message : 'Gemini intake extraction failed.',
        );
      }
    });

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      throw new AppError(502, 'AI_PROVIDER_ERROR', 'Gemini returned an empty intake response.');
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawJson);
    } catch {
      throw new AppError(502, 'AI_PROVIDER_ERROR', 'Gemini returned malformed JSON.');
    }

    const normalized = normalizeParsedPayload(parsedJson);
    const validated = IntakeExtractionResultSchema.safeParse(normalized);
    if (!validated.success) {
      throw new AppError(
        502,
        'AI_PROVIDER_ERROR',
        'Gemini intake response failed schema validation.',
        validated.error.flatten(),
      );
    }

    const usage = extractGeminiUsage(
      interaction as { usage?: { total_input_tokens?: number; total_output_tokens?: number; total_tokens?: number } },
      systemPrompt.length + userInput.length,
      rawJson.length,
    );
    await reconcileAiBudgetAfterCall('gemini', reservedUsd, usage.actualCostUsd, usage.totalTokens);

    return {
      extraction: postValidateIntakeExtraction(validated.data),
      providerUsed: 'gemini',
      modelUsed,
    };
  } catch (err) {
    // Guaranteed failed-request rollback of reserved budget
    await rollbackAiBudgetReservation(selectedProvider, reservedUsd);
    throw err;
  }
}

export async function generateArchitectureAudit(
  payload: AiAuditRequest,
): Promise<AiArchitectureAudit> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new AppError(
      503,
      'MISSING_CREDENTIALS',
      'GEMINI_API_KEY is not configured in Settings > Secrets. Add a valid key to run AI architecture reviews.',
    );
  }

  const workloadSummary = payload.workloads
    .map(
      (w, i) =>
        `${i + 1}. ${w.name} (${w.category}): ${w.monthlyRequests.toLocaleString()} req/mo, ${w.avgInputTokens} in / ${w.avgOutputTokens} out tokens, current=${w.currentModel}, target=${w.recommendedModel}, baseline=$${w.baselineMonthly}/mo -> optimized=$${w.optimizedMonthly}/mo. Notes: ${w.notes || 'None provided'}`,
    )
    .join('\n');

  const promptText = `Audit this LLM production portfolio for ${payload.companyName}:
Baseline spend: $${payload.baselineMonthly.toFixed(2)}/mo
Projected optimized spend: $${payload.optimizedMonthly.toFixed(2)}/mo

Workloads:
${workloadSummary}

Return a concise, technical implementation brief covering routing rules, prompt prefix caching layout, async batching candidates, and quality evaluation guardrails.`;

  const systemInstruction =
    'You are a principal FinOps and LLM systems architect at RouteReceipt. Provide concrete, implementation-ready engineering recommendations grounded strictly in the provided token counts, models, and workload notes. Never invent benchmarks or fake numbers.';

  const reservedUsd = estimateReservationUsd('gemini', systemInstruction.length + promptText.length);
  await reserveAiBudgetForCall('gemini', reservedUsd);

  const modelUsed = 'gemini-helium';
  try {
    const interaction = await withRetry('gemini-audit', async () => {
      try {
        return await withTimeoutPromise(
          ai.interactions.create({
            model: modelUsed,
            input: promptText,
            system_instruction: systemInstruction,
            generation_config: { thinking_level: 'low' },
            store: false,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  executiveSummary: { type: 'string' },
                  routingPolicy: { type: 'string' },
                  cachingStrategy: { type: 'string' },
                  promptAndBatchTactics: { type: 'array', items: { type: 'string' } },
                  riskGuardrails: { type: 'array', items: { type: 'string' } },
                },
                required: [
                  'executiveSummary',
                  'routingPolicy',
                  'cachingStrategy',
                  'promptAndBatchTactics',
                  'riskGuardrails',
                ],
              },
            },
          }),
          AI_TIMEOUT_MS,
          'Gemini AI Architecture Audit',
        );
      } catch (err: unknown) {
        if (err instanceof AppError) throw err;
        safeLog('error', 'Gemini architecture audit failed', { err });
        throw new AppError(
          502,
          'AI_PROVIDER_ERROR',
          err instanceof Error ? err.message : 'Upstream Gemini request failed.',
        );
      }
    });

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      throw new AppError(502, 'AI_PROVIDER_ERROR', 'The AI model returned an empty response.');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      throw new AppError(502, 'AI_PROVIDER_ERROR', 'The AI model returned malformed JSON.');
    }

    const validated = AiAuditOutputSchema.safeParse(parsed);
    if (!validated.success) {
      throw new AppError(
        502,
        'AI_PROVIDER_ERROR',
        'AI review response failed schema validation.',
        validated.error.flatten(),
      );
    }

    const usage = extractGeminiUsage(
      interaction as { usage?: { total_input_tokens?: number; total_output_tokens?: number; total_tokens?: number } },
      systemInstruction.length + promptText.length,
      rawJson.length,
    );
    await reconcileAiBudgetAfterCall('gemini', reservedUsd, usage.actualCostUsd, usage.totalTokens);

    return {
      ...validated.data,
      generatedAt: new Date().toISOString(),
      modelUsed,
    };
  } catch (err) {
    await rollbackAiBudgetReservation('gemini', reservedUsd);
    throw err;
  }
}
