import {
  getEffectiveModelRates,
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
  QualityRequirement,
  QualityTolerance,
  SimulatorControls,
  WorkloadCategory,
  WorkloadConstraint,
  WorkloadItem,
} from './schemas.ts';

export const ILLUSTRATIVE_COMMITMENT_DISCOUNT_PCT = 20;
export const COMMITMENT_DISCOUNT_LABEL =
  'Hypothetical commitment discount – not a verified provider offer.';

export type OptimizationScenarioId = 'CONSERVATIVE' | 'BALANCED' | 'AGGRESSIVE';

export interface OptimizationScenario {
  id: OptimizationScenarioId;
  label: string;
  monthlyExpenditure: number;
  annualExpenditure: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPercent: number;
  qualityImplications: string;
  performanceImplications: string;
  assumptions: string[];
}

export interface WorkloadRoutingBreakdown {
  enabled: boolean;
  eligible: boolean;
  eligibilityReason: string;
  simplePct: number;
  mediumPct: number;
  complexPct: number;
  simpleModel: LlmModelSpec;
  mediumModel: LlmModelSpec;
  complexModel: LlmModelSpec;
  fallbackModel: LlmModelSpec;
  simpleCost: number;
  mediumCost: number;
  complexCost: number;
  routedTotalCost: number;
  routingSavings: number;
}

export interface WorkloadCachingBreakdown {
  eligible: boolean;
  applied: boolean;
  providerCachingRule: string;
  repeatedInputPct: number;
  cacheHitRatePct: number;
  repeatedInputTokens: number;
  cacheHitTokens: number;
  cacheMissTokens: number;
  dynamicUncachedTokens: number;
  cachedInputCost: number;
  cacheCreationCost: number;
  cacheStorageCost: number;
  cacheExpirationCost: number;
  dynamicInputCost: number;
  uncachedInputCostBeforeCaching: number;
  netInputCostAfterCaching: number;
  cachingSavings: number;
}

export interface WorkloadBatchBreakdown {
  eligible: boolean;
  applied: boolean;
  batchEligiblePct: number;
  batchRequests: number;
  nonBatchRequests: number;
  effectiveDiscountRatePct: number;
  postBatchCost: number;
  batchSavings: number;
  eligibilityNote: string;
}

export interface CommitmentOverlay {
  pct: number;
  label: string;
  appliedInSimulator: boolean;
  excludedFromVerifiedSavings: true;
  hypotheticalMonthlySavings: number;
  hypotheticalAnnualSavings: number;
  projectedMonthlyWithCommitment: number;
}

export interface WorkloadCalculationTrace {
  workloadId: string;
  workloadName: string;
  currentModelId: string;
  targetModelId: string;
  pricingUnits: {
    inputPer1M: number;
    outputPer1M: number;
    cachedInputPer1M: number | null;
    cacheWritePer1M: number | null;
    providerExceptions: string[];
  };
  stages: {
    stage0BaselineMonthly: number;
    stage1PostReplacementMonthly: number;
    stage2PostRoutingMonthly: number;
    stage3PostCachingMonthly: number;
    stage4PostBatchVerifiedMonthly: number;
    stage5HypotheticalWithCommitmentMonthly: number;
  };
  assumptions: string[];
  doubleCountCheckPassed: boolean;
}

export interface WorkloadCalculation {
  id: string;
  name: string;
  category: WorkloadCategory;
  currentModel: LlmModelSpec;
  recommendedModel: LlmModelSpec;
  routingSimpleModel: LlmModelSpec;
  routingMediumModel: LlmModelSpec;
  fallbackModel: LlmModelSpec;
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
  verifiedOptimizedMonthly: number;
  verifiedOptimizedAnnual: number;
  verifiedMonthlySavings: number;
  verifiedAnnualSavings: number;
  verifiedSavingsPercent: number;
  totalMonthlySavings: number;
  optimizedMonthly: number;
  optimizedAnnual: number;
  savingsPercent: number;
  effectiveSimplePct: number;
  effectiveMediumPct: number;
  effectiveComplexPct: number;
  leverNotes: string[];
  modelRecommendations: WorkloadRecommendationSet;
  routingBreakdown: WorkloadRoutingBreakdown;
  cachingBreakdown: WorkloadCachingBreakdown;
  batchBreakdown: WorkloadBatchBreakdown;
  commitmentOverlay: CommitmentOverlay;
  trace: WorkloadCalculationTrace;
}

export interface PortfolioReport {
  id: string;
  createdAt: string;
  companyName: string;
  allowCrossProvider: boolean;
  qualityTolerance: QualityTolerance;
  isPublic: boolean;
  simulator: SimulatorControls;
  baselineMonthly: number;
  baselineAnnual: number;
  verifiedOptimizedMonthly: number;
  verifiedOptimizedAnnual: number;
  verifiedMonthlySavings: number;
  verifiedAnnualSavings: number;
  verifiedSavingsPercent: number;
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
  commitmentOverlay: {
    label: string;
    pct: number;
    appliedInSimulator: boolean;
    excludedFromDefaultVerifiedSavings: true;
    hypotheticalMonthlySavings: number;
    hypotheticalAnnualSavings: number;
    projectedMonthlyWithCommitment: number;
  };
  scenarios: OptimizationScenario[];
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

export const DEFAULT_SIMULATOR_CONTROLS: SimulatorControls = {
  enableModelReplacement: true,
  enableRouting: true,
  enableCaching: true,
  enableBatch: true,
  enableCommitmentDiscount: false,
};

export function roundCents(value: number): number {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function assertFiniteNonNegative(value: number, label: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`Invalid ${label}: must be a finite non-negative number.`);
  }
}

function assertPercentage(value: number, label: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
    throw new Error(`Invalid ${label}: must be a percentage between 0 and 100.`);
  }
}

export function validateWorkloadForEngine(item: WorkloadItem): void {
  assertFiniteNonNegative(item.monthlyRequests, 'monthlyRequests');
  assertFiniteNonNegative(item.avgInputTokens, 'avgInputTokens');
  assertFiniteNonNegative(item.avgOutputTokens, 'avgOutputTokens');
  assertPercentage(item.routingSimplePct, 'routingSimplePct');
  assertPercentage(item.routingMediumPct, 'routingMediumPct');
  assertPercentage(item.repeatedInputPct, 'repeatedInputPct');
  assertPercentage(item.cacheHitRatePct, 'cacheHitRatePct');
  assertPercentage(item.batchEligiblePct, 'batchEligiblePct');
  assertPercentage(item.commitmentDiscountPct, 'commitmentDiscountPct');

  if (item.routingSimplePct + item.routingMediumPct > 100 + 1e-6) {
    throw new Error('Invalid routing allocation: routingSimplePct + routingMediumPct cannot exceed 100%.');
  }
  if (typeof item.routingComplexPct === 'number') {
    assertPercentage(item.routingComplexPct, 'routingComplexPct');
    const sum = item.routingSimplePct + item.routingMediumPct + item.routingComplexPct;
    if (Math.abs(sum - 100) > 0.001) {
      throw new Error(`Invalid routing allocation: percentages must total 100% (got ${sum}%).`);
    }
  }
  if (!getModelById(item.currentModelId)) {
    throw new Error(`Unknown model ID: ${item.currentModelId}`);
  }
  if (item.targetModelId && !getModelById(item.targetModelId)) {
    throw new Error(`Unknown target model ID: ${item.targetModelId}`);
  }
  if (item.routingSimpleModelId && !getModelById(item.routingSimpleModelId)) {
    throw new Error(`Unknown simple routing model ID: ${item.routingSimpleModelId}`);
  }
  if (item.routingMediumModelId && !getModelById(item.routingMediumModelId)) {
    throw new Error(`Unknown medium routing model ID: ${item.routingMediumModelId}`);
  }
}

function resolveSimulatorControls(partial?: Partial<SimulatorControls>): SimulatorControls {
  return {
    enableModelReplacement: partial?.enableModelReplacement ?? true,
    enableRouting: partial?.enableRouting ?? true,
    enableCaching: partial?.enableCaching ?? true,
    enableBatch: partial?.enableBatch ?? true,
    enableCommitmentDiscount: partial?.enableCommitmentDiscount ?? false,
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
  options: {
    allowCrossProvider: boolean;
    qualityTolerance: QualityTolerance;
    simulator?: Partial<SimulatorControls>;
  },
): WorkloadCalculation {
  validateWorkloadForEngine(item);

  const sim = resolveSimulatorControls(options.simulator);
  const currentModel = getModelById(item.currentModelId)!;
  const modelRecommendations = generateWorkloadRecommendations(currentModel, item, options);

  const manualTarget = item.targetModelId ? getModelById(item.targetModelId) : undefined;
  const autoTargetModel =
    manualTarget ??
    selectPrimaryOptimizationModel(
      currentModel,
      item,
      modelRecommendations,
      options.qualityTolerance,
    );

  // Respect simulator switch: disabling model replacement keeps current model as primary tier
  const recommendedModel = sim.enableModelReplacement ? autoTargetModel : currentModel;

  const fallbackModel = modelRecommendations.bestQuality.model;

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

  // --------------------------------------------------------------------------
  // Stage 0: Deterministic Baseline Cost (using provider-specific rate rules)
  // --------------------------------------------------------------------------
  const currentRates = getEffectiveModelRates(currentModel, item.avgInputTokens);
  const baselineInputCostRaw = (monthlyInputTokens / 1_000_000) * currentRates.inputPer1M;
  const baselineOutputCostRaw = (monthlyOutputTokens / 1_000_000) * currentRates.outputPer1M;
  const baselineMonthlyRaw = baselineInputCostRaw + baselineOutputCostRaw;

  // --------------------------------------------------------------------------
  // Stage 1: Model Replacement (single source, never re-counted downstream)
  // --------------------------------------------------------------------------
  const targetRates = getEffectiveModelRates(recommendedModel, item.avgInputTokens);
  const postReplacementInputRaw = (monthlyInputTokens / 1_000_000) * targetRates.inputPer1M;
  const postReplacementOutputRaw = (monthlyOutputTokens / 1_000_000) * targetRates.outputPer1M;
  const postReplacementTotalRaw = sim.enableModelReplacement
    ? postReplacementInputRaw + postReplacementOutputRaw
    : baselineMonthlyRaw;
  const replacementSavingsRaw = sim.enableModelReplacement
    ? baselineMonthlyRaw - postReplacementTotalRaw
    : 0;

  // --------------------------------------------------------------------------
  // Stage 2: Mixed-Model Routing (strict 100% total, weighted cost per tier)
  // --------------------------------------------------------------------------
  const routingAllowed = sim.enableRouting && item.routingEnabled;
  const hasLowerCostTier =
    routingSimpleModel.id !== recommendedModel.id || routingMediumModel.id !== recommendedModel.id;
  const routingEligible = routingAllowed && hasLowerCostTier && monthlyInputTokens + monthlyOutputTokens > 0;

  let effectiveSimplePct = 0;
  let effectiveMediumPct = 0;
  let effectiveComplexPct = 100;

  if (routingAllowed) {
    effectiveSimplePct = item.routingSimplePct;
    effectiveMediumPct = item.routingMediumPct;
    effectiveComplexPct =
      typeof item.routingComplexPct === 'number'
        ? item.routingComplexPct
        : Math.max(0, 100 - effectiveSimplePct - effectiveMediumPct);
  }

  const tierEntries: Array<{
    key: 'simple' | 'medium' | 'complex';
    pct: number;
    model: LlmModelSpec;
  }> = [
    { key: 'simple', pct: effectiveSimplePct / 100, model: routingSimpleModel },
    { key: 'medium', pct: effectiveMediumPct / 100, model: routingMediumModel },
    { key: 'complex', pct: effectiveComplexPct / 100, model: recommendedModel },
  ];

  let simpleCostRaw = 0;
  let mediumCostRaw = 0;
  let complexCostRaw = 0;

  const tierComputations = tierEntries.map((entry) => {
    const tierRates = getEffectiveModelRates(entry.model, item.avgInputTokens);
    const tierInTokens = monthlyInputTokens * entry.pct;
    const tierOutTokens = monthlyOutputTokens * entry.pct;
    const tierInCost = (tierInTokens / 1_000_000) * tierRates.inputPer1M;
    const tierOutCost = (tierOutTokens / 1_000_000) * tierRates.outputPer1M;
    const tierTotal = tierInCost + tierOutCost;

    if (entry.key === 'simple') simpleCostRaw += tierTotal;
    else if (entry.key === 'medium') mediumCostRaw += tierTotal;
    else complexCostRaw += tierTotal;

    return {
      ...entry,
      rates: tierRates,
      tierInTokens,
      tierOutTokens,
      tierInCost,
      tierOutCost,
      tierTotal,
    };
  });

  const rawWeightedSum = simpleCostRaw + mediumCostRaw + complexCostRaw;
  // Prevent accidental cost inflation from routing: fallback to non-routed target when routed sum > Stage 1
  const routingBeneficial = routingAllowed && rawWeightedSum <= postReplacementTotalRaw + 1e-9;
  const postRoutingTotalRaw = routingBeneficial ? rawWeightedSum : postReplacementTotalRaw;
  const routingSavingsRaw = routingBeneficial
    ? Math.max(0, postReplacementTotalRaw - postRoutingTotalRaw)
    : 0;

  // If routing wasn't beneficial or enabled, collapse effective shares onto primary tier for subsequent stages
  const activeTierShares = routingBeneficial
    ? tierComputations
    : [
        {
          key: 'complex' as const,
          pct: 1,
          model: recommendedModel,
          rates: targetRates,
          tierInTokens: monthlyInputTokens,
          tierOutTokens: monthlyOutputTokens,
          tierInCost: postReplacementInputRaw,
          tierOutCost: postReplacementOutputRaw,
          tierTotal: postReplacementTotalRaw,
        },
      ];

  // --------------------------------------------------------------------------
  // Stage 3: Input Prompt Caching (misses, hits, write/creation, storage, expiration)
  // --------------------------------------------------------------------------
  let totalRepeatedTokens = 0;
  let totalCacheHitTokens = 0;
  let totalCacheMissTokens = 0;
  let totalDynamicUncachedTokens = 0;
  let totalCachedInputCost = 0;
  let totalCacheCreationCost = 0;
  let totalCacheStorageCost = 0;
  let totalCacheExpirationCost = 0;
  let totalDynamicInputCost = 0;
  let totalUncachedInputBeforeCaching = 0;
  let totalNetInputAfterCaching = 0;
  let cachingAppliedAnywhere = false;
  const cacheRuleNotes = new Set<string>();

  const repeatedFraction = item.cacheEligible && sim.enableCaching ? item.repeatedInputPct / 100 : 0;
  const hitFraction = item.cacheEligible && sim.enableCaching ? item.cacheHitRatePct / 100 : 0;
  const prefixTokensEstimate = item.avgInputTokens * repeatedFraction;

  const postCacheTiers = activeTierShares.map((s) => {
    totalUncachedInputBeforeCaching += s.tierInCost;

    const canModelCache =
      sim.enableCaching &&
      item.cacheEligible &&
      s.model.supportsCaching &&
      s.rates.cachedInputPer1M !== null &&
      s.pct > 0 &&
      s.tierInTokens > 0 &&
      repeatedFraction > 0;

    const meetsMinPrefix =
      s.rates.cacheMinPrefixTokens <= 0 || prefixTokensEstimate >= s.rates.cacheMinPrefixTokens;

    if (!canModelCache || !meetsMinPrefix) {
      if (canModelCache && !meetsMinPrefix) {
        cacheRuleNotes.add(
          `${s.model.name} requires >=${s.rates.cacheMinPrefixTokens} repeated prefix tokens (workload has ~${Math.round(prefixTokensEstimate)}).`,
        );
      } else if (sim.enableCaching && item.cacheEligible && !s.model.supportsCaching && s.pct > 0) {
        cacheRuleNotes.add(`${s.model.name} does not publish serverless prompt caching discounts.`);
      }

      totalDynamicUncachedTokens += s.tierInTokens;
      totalDynamicInputCost += s.tierInCost;
      totalNetInputAfterCaching += s.tierInCost;

      return {
        ...s,
        postCacheInputCost: s.tierInCost,
        tierPostCacheTotal: s.tierInCost + s.tierOutCost,
      };
    }

    const cachedRate = s.rates.cachedInputPer1M!;
    const writeRate = s.rates.cacheWritePer1M;

    const repeatedTokens = s.tierInTokens * repeatedFraction;
    const hitTokens = repeatedTokens * hitFraction;
    const missTokens = repeatedTokens - hitTokens;
    const dynamicTokens = s.tierInTokens - repeatedTokens;

    const dynamicCost = (dynamicTokens / 1_000_000) * s.rates.inputPer1M;
    const hitReadCost = (hitTokens / 1_000_000) * cachedRate;

    // Misses pay standard input OR cache write rate where provider charges write fees (e.g. Anthropic 1.25x)
    const effectiveMissWriteRate = writeRate !== null ? Math.max(s.rates.inputPer1M, writeRate) : s.rates.inputPer1M;
    const missAndCreationCost = (missTokens / 1_000_000) * effectiveMissWriteRate;
    const creationLineCost = writeRate !== null ? (missTokens / 1_000_000) * writeRate : 0;

    // Google context caching monthly active storage fee ($1 / 1M / hr * 730h)
    const storageCost =
      s.rates.cacheStoragePer1MPerHour > 0
        ? (prefixTokensEstimate / 1_000_000) * s.rates.cacheStoragePer1MPerHour * 730 * s.pct
        : 0;

    // Expiration penalty = extra cost vs cache hit due to TTL expiration / cold misses
    const expirationPenalty =
      (missTokens / 1_000_000) * Math.max(0, effectiveMissWriteRate - cachedRate);

    const candidatePostCacheInputCost =
      dynamicCost + hitReadCost + missAndCreationCost + storageCost;

    if (candidatePostCacheInputCost < s.tierInCost) {
      cachingAppliedAnywhere = true;
      totalRepeatedTokens += repeatedTokens;
      totalCacheHitTokens += hitTokens;
      totalCacheMissTokens += missTokens;
      totalDynamicUncachedTokens += dynamicTokens;
      totalCachedInputCost += hitReadCost;
      totalCacheCreationCost += creationLineCost;
      totalCacheStorageCost += storageCost;
      totalCacheExpirationCost += expirationPenalty;
      totalDynamicInputCost += dynamicCost;
      totalNetInputAfterCaching += candidatePostCacheInputCost;

      if (writeRate !== null) {
        cacheRuleNotes.add(
          `${s.model.provider} 5m TTL cache write rate ($${writeRate}/1M) applied to misses.`,
        );
      }
      if (storageCost > 0) {
        cacheRuleNotes.add(
          `${s.model.provider} explicit context storage ($${s.rates.cacheStoragePer1MPerHour}/1M/hr) deducted from gross cache savings.`,
        );
      }

      return {
        ...s,
        postCacheInputCost: candidatePostCacheInputCost,
        tierPostCacheTotal: candidatePostCacheInputCost + s.tierOutCost,
      };
    }

    // Economic break-even safeguard: never let cache writes/storage raise cost above baseline input
    cacheRuleNotes.add(
      `Caching skipped on ${s.model.name}: cache creation/storage costs exceed hit savings at ${item.cacheHitRatePct}% hit rate.`,
    );
    totalDynamicUncachedTokens += s.tierInTokens;
    totalDynamicInputCost += s.tierInCost;
    totalNetInputAfterCaching += s.tierInCost;

    return {
      ...s,
      postCacheInputCost: s.tierInCost,
      tierPostCacheTotal: s.tierInCost + s.tierOutCost,
    };
  });

  const postCachingTotalRaw = postCacheTiers.reduce((acc, t) => acc + t.tierPostCacheTotal, 0);
  const cachingSavingsRaw = Math.max(0, postRoutingTotalRaw - postCachingTotalRaw);

  // --------------------------------------------------------------------------
  // Stage 4: Batch Processing (strictly verified batch-eligible tiers only)
  // --------------------------------------------------------------------------
  const isWorkloadBatchCapable =
    sim.enableBatch &&
    item.batchEligible &&
    item.latencyRequirement !== 'realtime' &&
    item.batchEligiblePct > 0;
  const batchFraction = isWorkloadBatchCapable ? item.batchEligiblePct / 100 : 0;

  let batchRequestsTotal = 0;
  let nonBatchRequestsTotal = 0;
  let batchSavingsRaw = 0;
  let batchAppliedAnywhere = false;
  const batchNotes: string[] = [];

  for (const t of postCacheTiers) {
    const tierRequests = item.monthlyRequests * t.pct;
    const tierBatchAllowed =
      batchFraction > 0 &&
      t.model.supportsBatch &&
      t.model.verificationStatus === 'verified' &&
      t.model.batchDiscountRate > 0;

    if (tierBatchAllowed) {
      batchAppliedAnywhere = true;
      batchRequestsTotal += tierRequests * batchFraction;
      nonBatchRequestsTotal += tierRequests * (1 - batchFraction);
      batchSavingsRaw += t.tierPostCacheTotal * batchFraction * t.model.batchDiscountRate;
    } else {
      nonBatchRequestsTotal += tierRequests;
      if (batchFraction > 0 && t.pct > 0) {
        if (!t.model.supportsBatch) {
          batchNotes.push(`${t.model.name} has no async Batch API discount.`);
        } else if (t.model.verificationStatus !== 'verified') {
          batchNotes.push(`${t.model.name} batch discount excluded (unverified pricing).`);
        }
      }
    }
  }

  if (item.batchEligible && item.latencyRequirement === 'realtime') {
    batchNotes.push('Realtime (<1s) latency requirement disqualifies 24h async Batch API.');
  }

  const verifiedOptimizedMonthlyRaw = Math.max(0, postCachingTotalRaw - batchSavingsRaw);
  const verifiedMonthlySavingsRaw = baselineMonthlyRaw - verifiedOptimizedMonthlyRaw;
  const verifiedSavingsPercent =
    baselineMonthlyRaw > 0
      ? Math.round((verifiedMonthlySavingsRaw / baselineMonthlyRaw) * 1000) / 10
      : 0;

  // --------------------------------------------------------------------------
  // Stage 5: Commitment Discount (Hypothetical Meterline 20% assumption)
  // --------------------------------------------------------------------------
  // Always excluded from default verified savings!
  const overlayPct =
    item.commitmentDiscountPct > 0
      ? item.commitmentDiscountPct
      : ILLUSTRATIVE_COMMITMENT_DISCOUNT_PCT;
  const hypotheticalCommitmentSavingsRaw = verifiedOptimizedMonthlyRaw * (overlayPct / 100);
  const projectedWithCommitmentRaw = Math.max(
    0,
    verifiedOptimizedMonthlyRaw - hypotheticalCommitmentSavingsRaw,
  );

  // Applied only when simulator explicitly activates hypothetical commitment overlay
  const appliedCommitmentSavingsRaw = sim.enableCommitmentDiscount
    ? hypotheticalCommitmentSavingsRaw
    : 0;
  const effectiveOptimizedMonthlyRaw = sim.enableCommitmentDiscount
    ? projectedWithCommitmentRaw
    : verifiedOptimizedMonthlyRaw;
  const effectiveTotalSavingsRaw = baselineMonthlyRaw - effectiveOptimizedMonthlyRaw;
  const effectiveSavingsPercent =
    baselineMonthlyRaw > 0
      ? Math.round((effectiveTotalSavingsRaw / baselineMonthlyRaw) * 1000) / 10
      : 0;

  // Provider exceptions audit list
  const providerExceptions: string[] = [];
  if (currentRates.providerExceptionNote) {
    providerExceptions.push(`Baseline (${currentModel.name}): ${currentRates.providerExceptionNote}`);
  }
  if (recommendedModel.id !== currentModel.id && targetRates.providerExceptionNote) {
    providerExceptions.push(`Target (${recommendedModel.name}): ${targetRates.providerExceptionNote}`);
  }

  const leverNotes: string[] = [];
  if (!isModelEligibleForRecommendation(currentModel)) {
    leverNotes.push(
      `Baseline model status "${currentModel.verificationStatus}" (${currentModel.availability}) — prioritize migration to verified ${recommendedModel.name}`,
    );
  }
  if (sim.enableModelReplacement && recommendedModel.id !== currentModel.id && replacementSavingsRaw > 0) {
    leverNotes.push(
      `Shift primary tier from ${currentModel.name} to ${recommendedModel.name} (${roundCents(replacementSavingsRaw).toLocaleString('en-US', { style: 'currency', currency: 'USD' })}/mo)`,
    );
  }
  if (routingSavingsRaw > 0.01) {
    leverNotes.push(
      `Route ${effectiveSimplePct}% easy / ${effectiveMediumPct}% standard / ${effectiveComplexPct}% complex across ${routingSimpleModel.name}, ${routingMediumModel.name}, and ${recommendedModel.name}`,
    );
  }
  if (cachingSavingsRaw > 0.01) {
    leverNotes.push(
      `Enable prompt prefix caching (${item.repeatedInputPct}% repeated prefix · ${item.cacheHitRatePct}% hit rate)`,
    );
  }
  if (batchSavingsRaw > 0.01) {
    leverNotes.push(
      `Queue ${item.batchEligiblePct}% non-realtime volume (${Math.round(batchRequestsTotal).toLocaleString()} req/mo) into async Batch API`,
    );
  }
  if (sim.enableCommitmentDiscount && appliedCommitmentSavingsRaw > 0.01) {
    leverNotes.push(
      `Apply ${overlayPct}% Meterline assumption (${COMMITMENT_DISCOUNT_LABEL})`,
    );
  }

  const doubleCountCheckPassed =
    Math.abs(
      baselineMonthlyRaw -
        replacementSavingsRaw -
        routingSavingsRaw -
        cachingSavingsRaw -
        batchSavingsRaw -
        verifiedOptimizedMonthlyRaw,
    ) < 1e-6;

  return {
    id: item.id,
    name: item.name,
    category: item.category,
    currentModel,
    recommendedModel,
    routingSimpleModel,
    routingMediumModel,
    fallbackModel,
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
    baselineInputCost: roundCents(baselineInputCostRaw),
    baselineOutputCost: roundCents(baselineOutputCostRaw),
    baselineMonthly: roundCents(baselineMonthlyRaw),
    baselineAnnual: roundCents(baselineMonthlyRaw * 12),
    replacementSavings: roundCents(replacementSavingsRaw),
    routingSavings: roundCents(routingSavingsRaw),
    cachingSavings: roundCents(cachingSavingsRaw),
    batchSavings: roundCents(batchSavingsRaw),
    commitmentSavings: roundCents(appliedCommitmentSavingsRaw),
    verifiedOptimizedMonthly: roundCents(verifiedOptimizedMonthlyRaw),
    verifiedOptimizedAnnual: roundCents(verifiedOptimizedMonthlyRaw * 12),
    verifiedMonthlySavings: roundCents(verifiedMonthlySavingsRaw),
    verifiedAnnualSavings: roundCents(verifiedMonthlySavingsRaw * 12),
    verifiedSavingsPercent,
    totalMonthlySavings: roundCents(effectiveTotalSavingsRaw),
    optimizedMonthly: roundCents(effectiveOptimizedMonthlyRaw),
    optimizedAnnual: roundCents(effectiveOptimizedMonthlyRaw * 12),
    savingsPercent: effectiveSavingsPercent,
    effectiveSimplePct: routingBeneficial ? effectiveSimplePct : 0,
    effectiveMediumPct: routingBeneficial ? effectiveMediumPct : 0,
    effectiveComplexPct: routingBeneficial ? effectiveComplexPct : 100,
    leverNotes,
    modelRecommendations,
    routingBreakdown: {
      enabled: routingAllowed,
      eligible: routingEligible && routingBeneficial,
      eligibilityReason: !routingAllowed
        ? 'Routing disabled.'
        : !hasLowerCostTier
          ? 'Primary target model is already the lowest-cost suitable tier.'
          : !routingBeneficial
            ? 'Routing skipped because weighted split does not lower Stage 1 spend.'
            : `Eligible across verified tiers (${effectiveSimplePct}%/${effectiveMediumPct}%/${effectiveComplexPct}% = 100%).`,
      simplePct: routingBeneficial ? effectiveSimplePct : 0,
      mediumPct: routingBeneficial ? effectiveMediumPct : 0,
      complexPct: routingBeneficial ? effectiveComplexPct : 100,
      simpleModel: routingSimpleModel,
      mediumModel: routingMediumModel,
      complexModel: recommendedModel,
      fallbackModel,
      simpleCost: roundCents(simpleCostRaw),
      mediumCost: roundCents(mediumCostRaw),
      complexCost: roundCents(complexCostRaw),
      routedTotalCost: roundCents(postRoutingTotalRaw),
      routingSavings: roundCents(routingSavingsRaw),
    },
    cachingBreakdown: {
      eligible: item.cacheEligible,
      applied: cachingAppliedAnywhere,
      providerCachingRule:
        Array.from(cacheRuleNotes).join(' ') ||
        'Standard provider prefix caching rules applied cleanly with zero double-counting.',
      repeatedInputPct: item.repeatedInputPct,
      cacheHitRatePct: item.cacheHitRatePct,
      repeatedInputTokens: Math.round(totalRepeatedTokens),
      cacheHitTokens: Math.round(totalCacheHitTokens),
      cacheMissTokens: Math.round(totalCacheMissTokens),
      dynamicUncachedTokens: Math.round(totalDynamicUncachedTokens),
      cachedInputCost: roundCents(totalCachedInputCost),
      cacheCreationCost: roundCents(totalCacheCreationCost),
      cacheStorageCost: roundCents(totalCacheStorageCost),
      cacheExpirationCost: roundCents(totalCacheExpirationCost),
      dynamicInputCost: roundCents(totalDynamicInputCost),
      uncachedInputCostBeforeCaching: roundCents(totalUncachedInputBeforeCaching),
      netInputCostAfterCaching: roundCents(totalNetInputAfterCaching),
      cachingSavings: roundCents(cachingSavingsRaw),
    },
    batchBreakdown: {
      eligible: isWorkloadBatchCapable,
      applied: batchAppliedAnywhere,
      batchEligiblePct: item.batchEligiblePct,
      batchRequests: Math.round(batchRequestsTotal),
      nonBatchRequests: Math.round(nonBatchRequestsTotal),
      effectiveDiscountRatePct:
        batchAppliedAnywhere && postCachingTotalRaw > 0
          ? Math.round((batchSavingsRaw / postCachingTotalRaw) * 1000) / 10
          : 0,
      postBatchCost: roundCents(verifiedOptimizedMonthlyRaw),
      batchSavings: roundCents(batchSavingsRaw),
      eligibilityNote:
        batchNotes.join(' ') ||
        (batchAppliedAnywhere
          ? 'Verified async Batch API discount applied exclusively to non-realtime batch requests.'
          : 'No batch processing discount applied.'),
    },
    commitmentOverlay: {
      pct: overlayPct,
      label: COMMITMENT_DISCOUNT_LABEL,
      appliedInSimulator: sim.enableCommitmentDiscount,
      excludedFromVerifiedSavings: true,
      hypotheticalMonthlySavings: roundCents(hypotheticalCommitmentSavingsRaw),
      hypotheticalAnnualSavings: roundCents(hypotheticalCommitmentSavingsRaw * 12),
      projectedMonthlyWithCommitment: roundCents(projectedWithCommitmentRaw),
    },
    trace: {
      workloadId: item.id,
      workloadName: item.name,
      currentModelId: currentModel.id,
      targetModelId: recommendedModel.id,
      pricingUnits: {
        inputPer1M: currentRates.inputPer1M,
        outputPer1M: currentRates.outputPer1M,
        cachedInputPer1M: currentRates.cachedInputPer1M,
        cacheWritePer1M: currentRates.cacheWritePer1M,
        providerExceptions,
      },
      stages: {
        stage0BaselineMonthly: roundCents(baselineMonthlyRaw),
        stage1PostReplacementMonthly: roundCents(postReplacementTotalRaw),
        stage2PostRoutingMonthly: roundCents(postRoutingTotalRaw),
        stage3PostCachingMonthly: roundCents(postCachingTotalRaw),
        stage4PostBatchVerifiedMonthly: roundCents(verifiedOptimizedMonthlyRaw),
        stage5HypotheticalWithCommitmentMonthly: roundCents(projectedWithCommitmentRaw),
      },
      assumptions: [
        ...providerExceptions,
        ...Array.from(cacheRuleNotes),
        ...batchNotes,
        COMMITMENT_DISCOUNT_LABEL,
      ],
      doubleCountCheckPassed,
    },
  };
}

function buildScenarioWorkloadConfig(
  item: WorkloadItem,
  scenarioId: OptimizationScenarioId,
  allowCrossProvider: boolean,
): { workload: WorkloadItem; qualityTolerance: QualityTolerance } {
  const current = getModelById(item.currentModelId)!;
  const recs = generateWorkloadRecommendations(current, item, {
    allowCrossProvider,
    qualityTolerance:
      scenarioId === 'CONSERVATIVE'
        ? 'strict'
        : scenarioId === 'AGGRESSIVE'
          ? 'aggressive'
          : 'balanced',
  });

  if (scenarioId === 'CONSERVATIVE') {
    const simplePct = item.routingEnabled ? Math.min(25, item.routingSimplePct) : 0;
    const mediumPct = item.routingEnabled ? Math.min(25, item.routingMediumPct) : 0;
    return {
      qualityTolerance: 'strict',
      workload: {
        ...item,
        targetModelId: recs.bestQuality.model.id,
        routingSimplePct: simplePct,
        routingMediumPct: mediumPct,
        routingComplexPct: 100 - simplePct - mediumPct,
        cacheHitRatePct: item.cacheEligible ? Math.min(item.cacheHitRatePct, 55) : 0,
        batchEligiblePct:
          item.batchEligible && item.latencyRequirement !== 'realtime'
            ? Math.min(item.batchEligiblePct, 25)
            : 0,
        commitmentDiscountPct: 0,
      },
    };
  }

  if (scenarioId === 'BALANCED') {
    const simplePct = item.routingEnabled ? item.routingSimplePct : 0;
    const mediumPct = item.routingEnabled ? item.routingMediumPct : 0;
    return {
      qualityTolerance: 'balanced',
      workload: {
        ...item,
        targetModelId: recs.bestBalance.model.id,
        routingSimplePct: simplePct,
        routingMediumPct: mediumPct,
        routingComplexPct: 100 - simplePct - mediumPct,
        commitmentDiscountPct: 0,
      },
    };
  }

  // AGGRESSIVE
  const canRoute = item.qualityRequirement !== 'frontier' || item.routingEnabled;
  const simplePct = canRoute ? Math.max(item.routingSimplePct, 70) : 0;
  const mediumPct = canRoute ? Math.min(100 - simplePct, Math.max(item.routingMediumPct, 20)) : 0;
  return {
    qualityTolerance: 'aggressive',
    workload: {
      ...item,
      targetModelId: recs.lowestSuitableCost.model.id,
      routingEnabled: canRoute,
      routingSimplePct: simplePct,
      routingMediumPct: mediumPct,
      routingComplexPct: 100 - simplePct - mediumPct,
      cacheHitRatePct: item.cacheEligible ? Math.max(item.cacheHitRatePct, 80) : 0,
      batchEligible: item.latencyRequirement !== 'realtime',
      batchEligiblePct: item.latencyRequirement !== 'realtime' ? 100 : 0,
      commitmentDiscountPct: 0,
    },
  };
}

export function buildPortfolioScenarios(
  workloads: WorkloadItem[],
  allowCrossProvider: boolean,
  baselineMonthly: number,
  simulator?: Partial<SimulatorControls>,
): OptimizationScenario[] {
  const configs: Array<{
    id: OptimizationScenarioId;
    label: string;
    qualityImplications: string;
    performanceImplications: string;
    assumptions: string[];
  }> = [
    {
      id: 'CONSERVATIVE',
      label: 'Conservative',
      qualityImplications:
        'Targets verified BEST QUALITY models, caps low-tier routing at <=25%, and preserves strict output parity.',
      performanceImplications:
        'Minimal latency variance; caps offline async batch migration at <=25% of eligible volume.',
      assumptions: [
        'Primary tier: BEST QUALITY verified active model per workload',
        'Routing capped at max 25% simple / 25% balanced',
        'Cache hit rate capped conservatively at <=55%',
        'Excludes hypothetical commitment discounts',
      ],
    },
    {
      id: 'BALANCED',
      label: 'Balanced',
      qualityImplications:
        'Transitions eligible endpoints to verified BEST BALANCE tiers while protecting complex tasks with flagship fallbacks.',
      performanceImplications:
        'Low-latency routing accelerates simple traffic while keeping interactive SLA intact.',
      assumptions: [
        'Primary tier: BEST BALANCE verified active model per workload',
        'Applies user-configured routing split & prefix cache hit rate',
        'Batch API applied only to declared non-realtime volume',
        'Excludes hypothetical commitment discounts',
      ],
    },
    {
      id: 'AGGRESSIVE',
      label: 'Aggressive',
      qualityImplications:
        'Maximizes verified LOWEST SUITABLE COST tiers and >=70% economy routing; requires golden-set eval validation on edge prompts.',
      performanceImplications:
        'Fastest average response times on economy tiers; shifts 100% of non-realtime traffic into 24h async batch queues.',
      assumptions: [
        'Primary tier: LOWEST SUITABLE COST verified active model',
        'Routing boosted to >=70% simple / 20% balanced tiers',
        'Cache hit rate modeled at >=80% on repeated prefixes',
        '100% non-realtime batch offloading; excludes hypothetical commitment discount',
      ],
    },
  ];

  return configs.map((cfg) => {
    const scenarioCalcs = workloads.map((w) => {
      const built = buildScenarioWorkloadConfig(w, cfg.id, allowCrossProvider);
      return calculateWorkloadOptimization(built.workload, {
        allowCrossProvider,
        qualityTolerance: built.qualityTolerance,
        simulator: {
          ...simulator,
          // Scenarios always compute pure verified savings excluding unverified commitment discounts
          enableCommitmentDiscount: false,
        },
      });
    });

    const monthlyExpenditure = roundCents(
      scenarioCalcs.reduce((sum, c) => sum + c.verifiedOptimizedMonthly, 0),
    );
    const annualExpenditure = roundCents(monthlyExpenditure * 12);
    const monthlySavings = roundCents(baselineMonthly - monthlyExpenditure);
    const annualSavings = roundCents(monthlySavings * 12);
    const savingsPercent =
      baselineMonthly > 0 ? Math.round((monthlySavings / baselineMonthly) * 1000) / 10 : 0;

    return {
      id: cfg.id,
      label: cfg.label,
      monthlyExpenditure,
      annualExpenditure,
      monthlySavings,
      annualSavings,
      savingsPercent,
      qualityImplications: cfg.qualityImplications,
      performanceImplications: cfg.performanceImplications,
      assumptions: cfg.assumptions,
    };
  });
}

export function calculatePortfolioOptimization(
  request: AnalyzeRequest,
  reportId: string,
): PortfolioReport {
  const allowCrossProvider = request.allowCrossProvider ?? true;
  const qualityTolerance = request.qualityTolerance ?? 'balanced';
  const simulator = resolveSimulatorControls(request.simulator);

  const workloads = request.workloads.map((w) =>
    calculateWorkloadOptimization(w, {
      allowCrossProvider,
      qualityTolerance,
      simulator,
    }),
  );

  const baselineMonthly = roundCents(workloads.reduce((sum, w) => sum + w.baselineMonthly, 0));
  const baselineAnnual = roundCents(baselineMonthly * 12);

  const replacementSavings = roundCents(
    workloads.reduce((sum, w) => sum + w.replacementSavings, 0),
  );
  const routingSavings = roundCents(workloads.reduce((sum, w) => sum + w.routingSavings, 0));
  const cachingSavings = roundCents(workloads.reduce((sum, w) => sum + w.cachingSavings, 0));
  const batchSavings = roundCents(workloads.reduce((sum, w) => sum + w.batchSavings, 0));
  const commitmentSavings = roundCents(
    workloads.reduce((sum, w) => sum + w.commitmentSavings, 0),
  );

  const verifiedOptimizedMonthly = roundCents(
    workloads.reduce((sum, w) => sum + w.verifiedOptimizedMonthly, 0),
  );
  const verifiedOptimizedAnnual = roundCents(verifiedOptimizedMonthly * 12);
  const verifiedMonthlySavings = roundCents(baselineMonthly - verifiedOptimizedMonthly);
  const verifiedAnnualSavings = roundCents(verifiedMonthlySavings * 12);
  const verifiedSavingsPercent =
    baselineMonthly > 0
      ? Math.round((verifiedMonthlySavings / baselineMonthly) * 1000) / 10
      : 0;

  const optimizedMonthly = roundCents(workloads.reduce((sum, w) => sum + w.optimizedMonthly, 0));
  const optimizedAnnual = roundCents(optimizedMonthly * 12);
  const totalMonthlySavings = roundCents(baselineMonthly - optimizedMonthly);
  const totalAnnualSavings = roundCents(totalMonthlySavings * 12);
  const savingsPercent =
    baselineMonthly > 0 ? Math.round((totalMonthlySavings / baselineMonthly) * 1000) / 10 : 0;

  const hypotheticalCommitmentSavings = roundCents(
    workloads.reduce((sum, w) => sum + w.commitmentOverlay.hypotheticalMonthlySavings, 0),
  );
  const projectedMonthlyWithCommitment = roundCents(
    Math.max(0, verifiedOptimizedMonthly - hypotheticalCommitmentSavings),
  );

  const scenarios = buildPortfolioScenarios(
    request.workloads,
    allowCrossProvider,
    baselineMonthly,
    simulator,
  );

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
      `Structuring static system instructions and RAG context at the prompt prefix unlocks ${cachingSavings.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}/mo in net cached input savings.`,
    );
  }
  if (batchSavings > 0) {
    recommendations.push(
      `Queuing offline enrichment and summarization jobs into 24-hour Batch APIs saves ${batchSavings.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}/mo.`,
    );
  }
  if (hypotheticalCommitmentSavings > 0) {
    recommendations.push(
      `Optional Meterline overlay (${ILLUSTRATIVE_COMMITMENT_DISCOUNT_PCT}% assumption): adds up to ${hypotheticalCommitmentSavings.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}/mo (${COMMITMENT_DISCOUNT_LABEL}).`,
    );
  }

  return {
    id: reportId,
    createdAt: new Date().toISOString(),
    companyName: request.companyName ?? 'Acme AI Engineering',
    allowCrossProvider,
    qualityTolerance,
    isPublic: request.isPublic ?? false,
    simulator,
    baselineMonthly,
    baselineAnnual,
    verifiedOptimizedMonthly,
    verifiedOptimizedAnnual,
    verifiedMonthlySavings,
    verifiedAnnualSavings,
    verifiedSavingsPercent,
    optimizedMonthly,
    optimizedAnnual,
    totalMonthlySavings,
    totalAnnualSavings,
    savingsPercent,
    breakdown: {
      replacementSavings,
      routingSavings,
      cachingSavings,
      batchSavings,
      commitmentSavings,
    },
    commitmentOverlay: {
      label: COMMITMENT_DISCOUNT_LABEL,
      pct: ILLUSTRATIVE_COMMITMENT_DISCOUNT_PCT,
      appliedInSimulator: simulator.enableCommitmentDiscount,
      excludedFromDefaultVerifiedSavings: true,
      hypotheticalMonthlySavings: hypotheticalCommitmentSavings,
      hypotheticalAnnualSavings: roundCents(hypotheticalCommitmentSavings * 12),
      projectedMonthlyWithCommitment,
    },
    scenarios,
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
      'Support agent, contract RAG, and nightly CRM enrichment running on GPT-4o & legacy Claude 3.7 Sonnet.',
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
          notes: 'High-volume ticket routing with static product policy prompt prefix (~1,540 tokens).',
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
          commitmentDiscountPct: 0,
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
          commitmentDiscountPct: 0,
          notes: 'Deep stack-trace debugging and migration planning.',
        },
      ],
    },
  },
  {
    id: 'fintech-extraction',
    label: 'Document & Invoice Extraction',
    description:
      'High-volume structured JSON parsing and compliance classification running on retired Opus.',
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
          notes: 'Strict JSON schema output with 2,210-token taxonomy system prompt.',
        },
      ],
    },
  },
];
