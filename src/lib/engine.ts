import {
  getModelById,
  isModelEligibleForRecommendation,
  type LlmModelSpec,
} from './models.ts';
import {
  generateWorkloadRecommendations,
  selectPrimaryOptimizationModel,
  selectRoutingTierModels,
  type WorkloadRecommendationSet,
} from './recommendations.ts';
import type {
  AnalyzeRequest,
  LatencyRequirement,
  QualityTolerance,
  WorkloadCategory,
  WorkloadConstraint,
  WorkloadItem,
  QualityRequirement,
} from './schemas.ts';

export interface WorkloadCalculation {
  id: string;
  name: string;
  category: WorkloadCategory;
  currentModel: LlmModelSpec;
  recommendedModel: LlmModelSpec;
  routingSimpleModel: LlmModelSpec;
  routingMediumModel: LlmModelSpec;
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  monthlyInputTokens: number;
  monthlyOutputTokens: number;
  qualityRequirement: QualityRequirement;
  constraints: WorkloadConstraint[];
  latencyRequirement: LatencyRequirement;
  routingEnabled: boolean;
  cacheEligible: boolean;
  repeatedInputPct: number;
  cacheHitRatePct: number;
  batchEligible: boolean;
  batchEligiblePct: number;
  commitmentDiscountPct: number;
  notes?: string;
  baselineInputCost: number;
  baselineOutputCost: number;
  baselineMonthly: number;
  baselineAnnual: number;
  replacementSavings: number;
  routingSavings: number;
  cachingSavings: number;
  batchSavings: number;
  commitmentSavings: number;
  totalMonthlySavings: number;
  optimizedMonthly: number;
  optimizedAnnual: number;
  savingsPercent: number;
  effectiveSimplePct: number;
  effectiveMediumPct: number;
  effectiveComplexPct: number;
  leverNotes: string[];
  modelRecommendations: WorkloadRecommendationSet;
}

export interface PortfolioReport {
  id: string;
  createdAt: string;
  companyName: string;
  allowCrossProvider: boolean;
  qualityTolerance: QualityTolerance;
  isPublic: boolean;
  baselineMonthly: number;
  baselineAnnual: number;
  optimizedMonthly: number;
  optimizedAnnual: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  savingsPercent: number;
  breakdown: {
    replacementSavings: number;
    routingSavings: number;
    cachingSavings: number;
    batchSavings: number;
    commitmentSavings: number;
  };
  workloads: WorkloadCalculation[];
  recommendations: string[];
  aiReview?: AiArchitectureAudit | null;
}

export interface AiArchitectureAudit {
  executiveSummary: string;
  routingPolicy: string;
  cachingStrategy: string;
  promptAndBatchTactics: string[];
  riskGuardrails: string[];
  generatedAt: string;
  modelUsed: string;
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

function blendedCostForTokens(
  inputTokens: number,
  outputTokens: number,
  model: LlmModelSpec,
): { inputCost: number; outputCost: number; total: number } {
  const inputCost = (inputTokens / 1_000_000) * model.inputPer1M;
  const outputCost = (outputTokens / 1_000_000) * model.outputPer1M;
  return {
    inputCost,
    outputCost,
    total: inputCost + outputCost,
  };
}

export function pickRecommendedTargetModel(
  current: LlmModelSpec,
  item: WorkloadItem,
  allowCrossProvider: boolean,
  portfolioTolerance: QualityTolerance,
): LlmModelSpec {
  const recommendations = generateWorkloadRecommendations(current, item, {
    allowCrossProvider,
    qualityTolerance: portfolioTolerance,
  });
  return selectPrimaryOptimizationModel(current, item, recommendations, portfolioTolerance);
}

export function pickRoutingTierModels(
  targetModel: LlmModelSpec,
  item: WorkloadItem,
  allowCrossProvider: boolean,
): { simple: LlmModelSpec; medium: LlmModelSpec } {
  return selectRoutingTierModels(targetModel, item, allowCrossProvider);
}

export function calculateWorkloadOptimization(
  item: WorkloadItem,
  options: { allowCrossProvider: boolean; qualityTolerance: QualityTolerance },
): WorkloadCalculation {
  const currentModel = getModelById(item.currentModelId);
  if (!currentModel) {
    throw new Error(`Unknown model ID: ${item.currentModelId}`);
  }

  const modelRecommendations = generateWorkloadRecommendations(currentModel, item, options);

  const manualTarget = item.targetModelId ? getModelById(item.targetModelId) : undefined;
  const recommendedModel =
    manualTarget ??
    selectPrimaryOptimizationModel(
      currentModel,
      item,
      modelRecommendations,
      options.qualityTolerance,
    );

  const defaultRouting = selectRoutingTierModels(
    recommendedModel,
    item,
    options.allowCrossProvider,
  );
  const routingSimpleModel =
    (item.routingSimpleModelId ? getModelById(item.routingSimpleModelId) : undefined) ??
    defaultRouting.simple;
  const routingMediumModel =
    (item.routingMediumModelId ? getModelById(item.routingMediumModelId) : undefined) ??
    defaultRouting.medium;

  const monthlyInputTokens = item.monthlyRequests * item.avgInputTokens;
  const monthlyOutputTokens = item.monthlyRequests * item.avgOutputTokens;

  // Stage 0: Baseline cost
  const baseline = blendedCostForTokens(monthlyInputTokens, monthlyOutputTokens, currentModel);

  // Stage 1: Model Replacement savings
  const replaced = blendedCostForTokens(monthlyInputTokens, monthlyOutputTokens, recommendedModel);
  const replacementSavings = baseline.total - replaced.total;

  // Stage 2: Intelligent Routing Split
  let effectiveSimplePct = 0;
  let effectiveMediumPct = 0;
  let effectiveComplexPct = 100;

  if (item.routingEnabled) {
    effectiveSimplePct = Math.min(100, Math.max(0, item.routingSimplePct));
    effectiveMediumPct = Math.min(100 - effectiveSimplePct, Math.max(0, item.routingMediumPct));
    effectiveComplexPct = Math.max(0, 100 - effectiveSimplePct - effectiveMediumPct);
  }

  const shares: Array<{ pct: number; model: LlmModelSpec }> = [
    { pct: effectiveSimplePct / 100, model: routingSimpleModel },
    { pct: effectiveMediumPct / 100, model: routingMediumModel },
    { pct: effectiveComplexPct / 100, model: recommendedModel },
  ];

  let routedInputCost = 0;
  let routedOutputCost = 0;
  for (const s of shares) {
    const tierCost = blendedCostForTokens(
      monthlyInputTokens * s.pct,
      monthlyOutputTokens * s.pct,
      s.model,
    );
    routedInputCost += tierCost.inputCost;
    routedOutputCost += tierCost.outputCost;
  }
  const routedTotal = routedInputCost + routedOutputCost;
  const routingSavings = item.routingEnabled ? Math.max(0, replaced.total - routedTotal) : 0;

  // Stage 3: Input Prompt Caching (gated by cacheEligible boolean)
  const cacheFraction = item.cacheEligible
    ? (item.repeatedInputPct / 100) * (item.cacheHitRatePct / 100)
    : 0;
  let cachingSavings = 0;
  if (cacheFraction > 0) {
    for (const s of shares) {
      if (s.model.supportsCaching && s.model.cachedInputPer1M !== null && s.pct > 0) {
        const cachedTokens = monthlyInputTokens * s.pct * cacheFraction;
        const per1MSaving = Math.max(0, s.model.inputPer1M - s.model.cachedInputPer1M);
        cachingSavings += (cachedTokens / 1_000_000) * per1MSaving;
      }
    }
  }
  const postCachingTotal = Math.max(0, routedTotal - cachingSavings);

  // Stage 4: Batch Processing (gated by batchEligible & non-realtime latency)
  const isAsyncCapable =
    item.batchEligible &&
    item.latencyRequirement !== 'realtime';
  const batchFraction = isAsyncCapable
    ? Math.min(1, Math.max(0, item.batchEligiblePct / 100))
    : 0;
  let batchSavings = 0;
  if (batchFraction > 0) {
    for (const s of shares) {
      if (s.model.supportsBatch && s.model.batchDiscountRate > 0 && s.pct > 0) {
        const tierInputRaw = ((monthlyInputTokens * s.pct) / 1_000_000) * s.model.inputPer1M;
        const tierCachingDeduction =
          s.model.supportsCaching && s.model.cachedInputPer1M !== null
            ? ((monthlyInputTokens * s.pct * cacheFraction) / 1_000_000) *
              Math.max(0, s.model.inputPer1M - s.model.cachedInputPer1M)
            : 0;
        const tierOutputRaw = ((monthlyOutputTokens * s.pct) / 1_000_000) * s.model.outputPer1M;
        const tierPostCacheSpend = Math.max(0, tierInputRaw - tierCachingDeduction + tierOutputRaw);
        batchSavings += tierPostCacheSpend * batchFraction * s.model.batchDiscountRate;
      }
    }
  }
  const postBatchTotal = Math.max(0, postCachingTotal - batchSavings);

  // Stage 5: Commitment / Provisioned Throughput Discount
  const commitmentRate = Math.min(0.3, Math.max(0, item.commitmentDiscountPct / 100));
  const commitmentSavings = postBatchTotal * commitmentRate;
  const optimizedMonthlyRaw = Math.max(0, postBatchTotal - commitmentSavings);

  const totalMonthlySavingsRaw = baseline.total - optimizedMonthlyRaw;
  const savingsPercent =
    baseline.total > 0 ? Math.round((totalMonthlySavingsRaw / baseline.total) * 1000) / 10 : 0;

  const leverNotes: string[] = [];
  if (!isModelEligibleForRecommendation(currentModel)) {
    leverNotes.push(
      `Baseline model status "${currentModel.verificationStatus}" (${currentModel.availability}) — prioritize migration to verified ${recommendedModel.name}`,
    );
  }
  if (recommendedModel.id !== currentModel.id && replacementSavings > 0) {
    leverNotes.push(
      `Shift primary tier from ${currentModel.name} to ${recommendedModel.name} (${roundCents(replacementSavings).toLocaleString('en-US', { style: 'currency', currency: 'USD' })}/mo)`,
    );
  }
  if (routingSavings > 0.5) {
    leverNotes.push(
      `Route ${effectiveSimplePct}% easy / ${effectiveMediumPct}% standard queries to ${routingSimpleModel.name} & ${routingMediumModel.name}`,
    );
  }
  if (cachingSavings > 0.5) {
    leverNotes.push(
      `Enable prompt prefix caching (${item.repeatedInputPct}% repeated prefix · ${item.cacheHitRatePct}% hit rate)`,
    );
  }
  if (batchSavings > 0.5) {
    leverNotes.push(
      `Move ${item.batchEligiblePct}% non-realtime volume to async 50% Batch API`,
    );
  }
  if (commitmentSavings > 0.5) {
    leverNotes.push(
      `Apply ${item.commitmentDiscountPct}% committed-throughput reservation`,
    );
  }

  return {
    id: item.id,
    name: item.name,
    category: item.category,
    currentModel,
    recommendedModel,
    routingSimpleModel,
    routingMediumModel,
    monthlyRequests: item.monthlyRequests,
    avgInputTokens: item.avgInputTokens,
    avgOutputTokens: item.avgOutputTokens,
    monthlyInputTokens,
    monthlyOutputTokens,
    qualityRequirement: item.qualityRequirement,
    constraints: item.constraints,
    latencyRequirement: item.latencyRequirement,
    routingEnabled: item.routingEnabled,
    cacheEligible: item.cacheEligible,
    repeatedInputPct: item.repeatedInputPct,
    cacheHitRatePct: item.cacheHitRatePct,
    batchEligible: item.batchEligible,
    batchEligiblePct: item.batchEligiblePct,
    commitmentDiscountPct: item.commitmentDiscountPct,
    notes: item.notes,
    baselineInputCost: roundCents(baseline.inputCost),
    baselineOutputCost: roundCents(baseline.outputCost),
    baselineMonthly: roundCents(baseline.total),
    baselineAnnual: roundCents(baseline.total * 12),
    replacementSavings: roundCents(replacementSavings),
    routingSavings: roundCents(routingSavings),
    cachingSavings: roundCents(cachingSavings),
    batchSavings: roundCents(batchSavings),
    commitmentSavings: roundCents(commitmentSavings),
    totalMonthlySavings: roundCents(totalMonthlySavingsRaw),
    optimizedMonthly: roundCents(optimizedMonthlyRaw),
    optimizedAnnual: roundCents(optimizedMonthlyRaw * 12),
    savingsPercent,
    effectiveSimplePct,
    effectiveMediumPct,
    effectiveComplexPct,
    leverNotes,
    modelRecommendations,
  };
}

export function calculatePortfolioOptimization(
  request: AnalyzeRequest,
  reportId: string,
): PortfolioReport {
  const allowCrossProvider = request.allowCrossProvider ?? true;
  const qualityTolerance = request.qualityTolerance ?? 'balanced';
  const workloads = request.workloads.map((w) =>
    calculateWorkloadOptimization(w, {
      allowCrossProvider,
      qualityTolerance,
    }),
  );

  const baselineMonthly = roundCents(workloads.reduce((sum, w) => sum + w.baselineMonthly, 0));
  const replacementSavings = roundCents(
    workloads.reduce((sum, w) => sum + w.replacementSavings, 0),
  );
  const routingSavings = roundCents(workloads.reduce((sum, w) => sum + w.routingSavings, 0));
  const cachingSavings = roundCents(workloads.reduce((sum, w) => sum + w.cachingSavings, 0));
  const batchSavings = roundCents(workloads.reduce((sum, w) => sum + w.batchSavings, 0));
  const commitmentSavings = roundCents(workloads.reduce((sum, w) => sum + w.commitmentSavings, 0));
  const optimizedMonthly = roundCents(workloads.reduce((sum, w) => sum + w.optimizedMonthly, 0));
  const totalMonthlySavings = roundCents(baselineMonthly - optimizedMonthly);
  const savingsPercent =
    baselineMonthly > 0 ? Math.round((totalMonthlySavings / baselineMonthly) * 1000) / 10 : 0;

  const recommendations: string[] = [];
  if (replacementSavings > 0) {
    recommendations.push(
      `Right-sizing primary models cuts ${replacementSavings.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}/mo without degrading task-fit quality.`,
    );
  }
  if (routingSavings > 0) {
    recommendations.push(
      `Deploying a 3-tier complexity router saves ${routingSavings.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}/mo by keeping flagship models for hard prompts only.`,
    );
  }
  if (cachingSavings > 0) {
    recommendations.push(
      `Structuring static system instructions and RAG context at the prompt prefix unlocks ${cachingSavings.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}/mo in cached input pricing.`,
    );
  }
  if (batchSavings > 0) {
    recommendations.push(
      `Queuing offline enrichment and summarization jobs into 24-hour Batch APIs saves ${batchSavings.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}/mo.`,
    );
  }
  if (commitmentSavings > 0) {
    recommendations.push(
      `Negotiating provisioned throughput commitments adds ${commitmentSavings.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}/mo in predictable baseline savings.`,
    );
  }

  return {
    id: reportId,
    createdAt: new Date().toISOString(),
    companyName: request.companyName ?? 'Acme AI Engineering',
    allowCrossProvider,
    qualityTolerance,
    isPublic: request.isPublic ?? false,
    baselineMonthly,
    baselineAnnual: roundCents(baselineMonthly * 12),
    optimizedMonthly,
    optimizedAnnual: roundCents(optimizedMonthly * 12),
    totalMonthlySavings,
    totalAnnualSavings: roundCents(totalMonthlySavings * 12),
    savingsPercent,
    breakdown: {
      replacementSavings,
      routingSavings,
      cachingSavings,
      batchSavings,
      commitmentSavings,
    },
    workloads,
    recommendations,
    aiReview: null,
  };
}

export interface PresetPortfolio {
  id: string;
  label: string;
  description: string;
  request: AnalyzeRequest;
}

export const PRESET_PORTFOLIOS: PresetPortfolio[] = [
  {
    id: 'b2b-saas',
    label: 'B2B SaaS Copilot',
    description:
      'Support agent, contract RAG, and nightly CRM enrichment running on GPT-4o & Claude 3.7 Sonnet.',
    request: {
      companyName: 'Northstar Workflow Cloud',
      allowCrossProvider: true,
      qualityTolerance: 'balanced',
      workloads: [
        {
          id: 'wk-support',
          name: 'Customer Support Triage & Drafts',
          category: 'support',
          currentProvider: 'OpenAI',
          currentModelId: 'openai/gpt-4o',
          monthlyRequests: 1_800_000,
          avgInputTokens: 2_200,
          avgOutputTokens: 380,
          qualityRequirement: 'balanced',
          constraints: ['low_latency'],
          latencyRequirement: 'realtime',
          routingEnabled: true,
          routingSimplePct: 65,
          routingMediumPct: 25,
          cacheEligible: true,
          repeatedInputPct: 70,
          cacheHitRatePct: 80,
          batchEligible: false,
          batchEligiblePct: 0,
          commitmentDiscountPct: 0,
          notes: 'High-volume ticket routing with static product policy prompt prefix (~1,500 tokens).',
        },
        {
          id: 'wk-rag',
          name: 'Contract & Knowledge Base Q&A',
          category: 'rag',
          currentProvider: 'Anthropic',
          currentModelId: 'anthropic/claude-3-7-sonnet',
          monthlyRequests: 650_000,
          avgInputTokens: 6_500,
          avgOutputTokens: 520,
          qualityRequirement: 'balanced',
          constraints: ['high_accuracy', 'long_context'],
          latencyRequirement: 'interactive',
          routingEnabled: true,
          routingSimplePct: 45,
          routingMediumPct: 35,
          cacheEligible: true,
          repeatedInputPct: 60,
          cacheHitRatePct: 65,
          batchEligible: false,
          batchEligiblePct: 0,
          commitmentDiscountPct: 0,
          notes: 'Retrieves 8–12 document chunks per query; strict citation accuracy needed on complex clauses.',
        },
        {
          id: 'wk-etl',
          name: 'Nightly Account Call Summarization',
          category: 'summarization',
          currentProvider: 'OpenAI',
          currentModelId: 'openai/gpt-4o',
          monthlyRequests: 420_000,
          avgInputTokens: 4_800,
          avgOutputTokens: 450,
          qualityRequirement: 'cost_efficient',
          constraints: ['async_processing'],
          latencyRequirement: 'batch_async',
          routingEnabled: false,
          routingSimplePct: 0,
          routingMediumPct: 0,
          cacheEligible: true,
          repeatedInputPct: 25,
          cacheHitRatePct: 50,
          batchEligible: true,
          batchEligiblePct: 100,
          commitmentDiscountPct: 0,
          notes: 'Runs asynchronously overnight at 02:00 UTC with no realtime latency SLA.',
        },
      ],
    },
  },
  {
    id: 'devtools-agent',
    label: 'AI DevTools & Code Review',
    description:
      'Automated PR reviewer, repository chat, and test-case reasoning across Claude & o1.',
    request: {
      companyName: 'Meridian Code Systems',
      allowCrossProvider: true,
      qualityTolerance: 'strict',
      workloads: [
        {
          id: 'wk-pr',
          name: 'Pull Request Diff Reviewer',
          category: 'coding',
          currentProvider: 'Anthropic',
          currentModelId: 'anthropic/claude-3-7-sonnet',
          monthlyRequests: 920_000,
          avgInputTokens: 8_500,
          avgOutputTokens: 900,
          qualityRequirement: 'frontier',
          constraints: ['high_accuracy', 'long_context'],
          latencyRequirement: 'flexible',
          routingEnabled: true,
          routingSimplePct: 40,
          routingMediumPct: 35,
          cacheEligible: true,
          repeatedInputPct: 55,
          cacheHitRatePct: 75,
          batchEligible: true,
          batchEligiblePct: 15,
          commitmentDiscountPct: 10,
          notes: 'Style/lint PRs do not require frontier reasoning; reserve flagship tier for security-sensitive diffs.',
        },
        {
          id: 'wk-arch',
          name: 'Failure Root-Cause & Architecture Reasoning',
          category: 'reasoning',
          currentProvider: 'OpenAI',
          currentModelId: 'openai/o1',
          monthlyRequests: 110_000,
          avgInputTokens: 5_200,
          avgOutputTokens: 1_800,
          qualityRequirement: 'frontier',
          constraints: ['complex_reasoning'],
          latencyRequirement: 'flexible',
          routingEnabled: true,
          routingSimplePct: 30,
          routingMediumPct: 40,
          cacheEligible: true,
          repeatedInputPct: 40,
          cacheHitRatePct: 50,
          batchEligible: true,
          batchEligiblePct: 20,
          commitmentDiscountPct: 10,
          notes: 'Deep stack-trace debugging and migration planning.',
        },
      ],
    },
  },
  {
    id: 'fintech-extraction',
    label: 'Document & Invoice Extraction',
    description:
      'High-volume structured JSON parsing and compliance classification running on legacy Opus & GPT-4o.',
    request: {
      companyName: 'LedgerBridge Ops',
      allowCrossProvider: true,
      qualityTolerance: 'aggressive',
      workloads: [
        {
          id: 'wk-ocr',
          name: 'Invoice & Receipt Schema Extraction',
          category: 'extraction',
          currentProvider: 'Anthropic',
          currentModelId: 'anthropic/claude-3-opus',
          monthlyRequests: 750_000,
          avgInputTokens: 3_400,
          avgOutputTokens: 600,
          qualityRequirement: 'cost_efficient',
          constraints: ['structured_output', 'async_processing'],
          latencyRequirement: 'batch_async',
          routingEnabled: true,
          routingSimplePct: 70,
          routingMediumPct: 20,
          cacheEligible: true,
          repeatedInputPct: 65,
          cacheHitRatePct: 85,
          batchEligible: true,
          batchEligiblePct: 65,
          commitmentDiscountPct: 0,
          notes: 'Strict JSON schema output with 1,800-token taxonomy system prompt.',
        },
      ],
    },
  },
];
