import {
  MODEL_CATALOG,
  getEffectiveModelRates,
  getVerifiedAvailableModels,
  isModelEligibleForRecommendation,
  type EvidenceType,
  type LlmModelSpec,
} from './models.ts';
import type { QualityRequirement, QualityTolerance, WorkloadItem } from './schemas.ts';

export type RecommendationCategory =
  | 'BEST QUALITY'
  | 'BEST BALANCE'
  | 'LOWEST SUITABLE COST';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface WorkloadModelRecommendation {
  category: RecommendationCategory;
  model: LlmModelSpec;
  isCurrentModel: boolean;
  whySelected: string;
  currentModelName: string;
  alternativeModelName: string;
  currentMonthlySpend: number;
  estimatedMonthlySpend: number;
  estimatedMonthlySavings: number;
  estimatedAnnualSavings: number;
  savingsPercent: number;
  qualityTradeOffs: string;
  performanceLimitations: string;
  pricingSourceUrl: string;
  lastVerifiedDate: string;
  confidenceLevel: ConfidenceLevel;
  confidenceReason: string;
  evidenceType: EvidenceType;
  evidenceSummary: string;
}

export interface WorkloadRecommendationSet {
  bestQuality: WorkloadModelRecommendation;
  bestBalance: WorkloadModelRecommendation;
  lowestSuitableCost: WorkloadModelRecommendation;
  candidatePoolCount: number;
  excludedUnverifiedOrUnavailableCount: number;
  baselineModelWarning: string | null;
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

export function estimateMonthlySpendOnModel(
  monthlyInputTokens: number,
  monthlyOutputTokens: number,
  model: LlmModelSpec,
  avgInputTokens = 0,
): number {
  const rates = getEffectiveModelRates(model, avgInputTokens);
  return (
    (monthlyInputTokens / 1_000_000) * rates.inputPer1M +
    (monthlyOutputTokens / 1_000_000) * rates.outputPer1M
  );
}

export function satisfiesWorkloadRequirements(
  candidate: LlmModelSpec,
  item: WorkloadItem,
  options: { strictCapabilityCheck?: boolean } = {},
): boolean {
  const strictCap = options.strictCapabilityCheck ?? true;

  // Task compatibility
  if (!candidate.supportedTasks.includes(item.category)) {
    return false;
  }

  // Context window requirement
  const minContextNeeded = item.constraints.includes('long_context')
    ? Math.max(128_000, item.avgInputTokens * 2)
    : item.avgInputTokens + item.avgOutputTokens;
  if (candidate.contextWindow < minContextNeeded) {
    return false;
  }

  // Latency constraints
  if (
    (item.constraints.includes('low_latency') || item.latencyRequirement === 'realtime') &&
    candidate.latencyProfile === 'deliberate'
  ) {
    return false;
  }

  if (!strictCap) {
    return true;
  }

  // Capability constraints
  const needsReasoning =
    item.category === 'reasoning' ||
    item.category === 'agentic' ||
    item.constraints.includes('complex_reasoning');
  if (needsReasoning && !candidate.capabilities.includes('reasoning')) {
    return false;
  }

  if (item.category === 'coding' && !candidate.capabilities.includes('coding')) {
    return false;
  }

  if (
    item.constraints.includes('structured_output') &&
    !candidate.capabilities.includes('structured_output')
  ) {
    return false;
  }

  return true;
}

function qualityScoreForWorkload(candidate: LlmModelSpec, item: WorkloadItem): number {
  let score = 0;

  // Base tier rank
  if (candidate.tier === 'flagship') score += 50;
  else if (candidate.tier === 'reasoning') score += 48;
  else if (candidate.tier === 'balanced') score += 34;
  else score += 18;

  // Evidence rigor bonus
  if (candidate.qualityEvidence.evidenceType === 'verified_benchmark') score += 8;
  else if (candidate.qualityEvidence.evidenceType === 'provider_claim') score += 4;

  // Specific workload & constraint fit
  const needsReasoning =
    item.category === 'reasoning' ||
    item.category === 'agentic' ||
    item.constraints.includes('complex_reasoning');
  if (needsReasoning && candidate.capabilities.includes('reasoning')) score += 16;
  if (item.category === 'coding' && candidate.capabilities.includes('coding')) score += 12;
  if (item.constraints.includes('long_context') && candidate.capabilities.includes('long_context')) {
    score += 10;
  }
  if (
    item.constraints.includes('structured_output') &&
    candidate.capabilities.includes('structured_output')
  ) {
    score += 6;
  }
  if (item.constraints.includes('high_accuracy')) {
    if (candidate.tier === 'flagship' || candidate.tier === 'reasoning') score += 12;
    else if (candidate.tier === 'balanced') score += 5;
  }

  // Latency fit bonus / penalty
  if (item.latencyRequirement === 'realtime' || item.constraints.includes('low_latency')) {
    if (candidate.latencyProfile === 'fast') score += 10;
    else if (candidate.latencyProfile === 'standard') score += 4;
  }

  // Async batching or caching alignment
  if ((item.batchEligible || item.constraints.includes('async_processing')) && candidate.supportsBatch) {
    score += 5;
  }
  if (item.cacheEligible && candidate.supportsCaching) {
    score += 5;
  }

  return score;
}

function buildQualityTradeOffNote(
  current: LlmModelSpec,
  candidate: LlmModelSpec,
  category: RecommendationCategory,
  item: WorkloadItem,
): string {
  if (candidate.id === current.id) {
    return `Maintains identical output behavior on ${current.name} with zero model-migration quality variance.`;
  }
  if (candidate.tier === 'flagship' || candidate.tier === 'reasoning') {
    return `Frontier/reasoning tier transition from ${current.name} to ${candidate.name}; run an A/B golden-prompt eval on formatting and tone edge cases before full cutover.`;
  }
  if (candidate.tier === 'balanced') {
    return `Moves from ${current.tier} (${current.name}) to balanced tier (${candidate.name}); expect minimal variance on ${item.category} tasks, though hardest multi-hop edge cases should stay routed to a flagship fallback.`;
  }
  if (category === 'LOWEST SUITABLE COST') {
    return `Economy-tier optimization (${candidate.name}); prioritizes unit-cost compression over nuance on ambiguous multi-step prompts. Validate strict schema adherence and edge-case recall on a 200-sample eval set.`;
  }
  return `Tier adjustment from ${current.name} to ${candidate.name}; verify prompt adherence under production inputs.`;
}

function buildWhySelected(
  category: RecommendationCategory,
  candidate: LlmModelSpec,
  current: LlmModelSpec,
  item: WorkloadItem,
  monthlySavings: number,
  savingsPct: number,
  allowCrossProvider: boolean,
): string {
  const scopeLabel = allowCrossProvider
    ? 'across all 6 verified providers'
    : `within ${current.provider}`;
  const isBaselineRetiredOrUnverified = !isModelEligibleForRecommendation(current);

  if (category === 'BEST QUALITY') {
    if (isBaselineRetiredOrUnverified && candidate.id !== current.id) {
      return `Selected as top verified active quality tier ${scopeLabel} because current model ${current.name} has status "${current.verificationStatus}" (${current.availability}). Matches ${item.category} and constraint requirements cleanly.`;
    }
    if (candidate.id === current.id) {
      return `Retains ${current.name} as the strongest verified model for ${item.category} under your ${item.qualityRequirement} quality target.`;
    }
    return `Highest quality-fit verified option ${scopeLabel} for ${item.category} (${candidate.tier} tier, ${(candidate.contextWindow / 1000).toFixed(0)}k context)${monthlySavings > 0 ? ` while reducing direct token spend by ${savingsPct}%` : ''}.`;
  }

  if (category === 'BEST BALANCE') {
    if (candidate.id === current.id) {
      return `${current.name} already sits on the verified cost-to-quality balance curve within your routing policy.`;
    }
    return `Optimizes quality-to-spend ratio ${scopeLabel} for ${item.category}: pairs ${candidate.tier}-tier capability (${candidate.latencyProfile} latency) with ${monthlySavings >= 0 ? `${savingsPct}% lower direct token cost` : 'verified active API availability'}.`;
  }

  // LOWEST SUITABLE COST
  if (candidate.id === current.id) {
    return `${current.name} is already the lowest-cost verified candidate meeting every constraint for ${item.category}.`;
  }
  return `Lowest-cost verified, currently available model ${scopeLabel} that satisfies ${item.category}, context (${(candidate.contextWindow / 1000).toFixed(0)}k), and latency constraints — cutting direct spend by ${savingsPct}%.`;
}

function buildConfidence(
  candidate: LlmModelSpec,
  item: WorkloadItem,
  exactCapabilityMatch: boolean,
): { level: ConfidenceLevel; reason: string } {
  if (!isModelEligibleForRecommendation(candidate)) {
    return {
      level: 'low',
      reason: `Candidate pricing/availability status is "${candidate.verificationStatus}" (${candidate.availability}).`,
    };
  }
  if (!exactCapabilityMatch) {
    return {
      level: 'low',
      reason: 'Fallback selection relaxed strict capability filtering within constrained scope.',
    };
  }
  if (candidate.missingPricingFields.length > 0) {
    return {
      level: 'medium',
      reason: `Base token rates verified (${candidate.lastVerifiedDate}), though auxiliary fields remain unconfirmed (${candidate.missingPricingFields[0]}).`,
    };
  }
  if (candidate.qualityEvidence.evidenceType === 'verified_benchmark') {
    return {
      level: 'high',
      reason: `Official pricing verified (${candidate.lastVerifiedDate}) and backed by published benchmark evidence for ${item.category}.`,
    };
  }
  return {
    level: 'medium',
    reason: `Official pricing verified (${candidate.lastVerifiedDate}); capability fit relies on provider documentation rather than independent benchmarks.`,
  };
}

function buildRecommendationEntry(
  category: RecommendationCategory,
  candidate: LlmModelSpec,
  current: LlmModelSpec,
  item: WorkloadItem,
  currentMonthlySpend: number,
  monthlyInputTokens: number,
  monthlyOutputTokens: number,
  allowCrossProvider: boolean,
  exactCapabilityMatch: boolean,
): WorkloadModelRecommendation {
  const estSpend = estimateMonthlySpendOnModel(
    monthlyInputTokens,
    monthlyOutputTokens,
    candidate,
    item.avgInputTokens,
  );
  const monthlySavings = currentMonthlySpend - estSpend;
  const savingsPercent =
    currentMonthlySpend > 0 ? Math.round((monthlySavings / currentMonthlySpend) * 1000) / 10 : 0;
  const confidence = buildConfidence(candidate, item, exactCapabilityMatch);

  return {
    category,
    model: candidate,
    isCurrentModel: candidate.id === current.id,
    whySelected: buildWhySelected(
      category,
      candidate,
      current,
      item,
      monthlySavings,
      savingsPercent,
      allowCrossProvider,
    ),
    currentModelName: `${current.provider} ${current.name}`,
    alternativeModelName: `${candidate.provider} ${candidate.name}`,
    currentMonthlySpend: roundCents(currentMonthlySpend),
    estimatedMonthlySpend: roundCents(estSpend),
    estimatedMonthlySavings: roundCents(monthlySavings),
    estimatedAnnualSavings: roundCents(monthlySavings * 12),
    savingsPercent,
    qualityTradeOffs: buildQualityTradeOffNote(current, candidate, category, item),
    performanceLimitations: candidate.limitations,
    pricingSourceUrl: candidate.pricingSourceUrl,
    lastVerifiedDate: candidate.lastVerifiedDate,
    confidenceLevel: confidence.level,
    confidenceReason: confidence.reason,
    evidenceType: candidate.qualityEvidence.evidenceType,
    evidenceSummary: `${candidate.qualityEvidence.summary} (${candidate.qualityEvidence.sourceLabel})`,
  };
}

export function generateWorkloadRecommendations(
  current: LlmModelSpec,
  item: WorkloadItem,
  options: { allowCrossProvider: boolean; qualityTolerance: QualityTolerance },
): WorkloadRecommendationSet {
  const monthlyInputTokens = item.monthlyRequests * item.avgInputTokens;
  const monthlyOutputTokens = item.monthlyRequests * item.avgOutputTokens;
  const currentMonthlySpend = estimateMonthlySpendOnModel(
    monthlyInputTokens,
    monthlyOutputTokens,
    current,
    item.avgInputTokens,
  );

  const verifiedActiveCatalog = getVerifiedAvailableModels();
  const excludedUnverifiedOrUnavailableCount =
    MODEL_CATALOG.length - verifiedActiveCatalog.length;

  const scopedCatalog = options.allowCrossProvider
    ? verifiedActiveCatalog
    : verifiedActiveCatalog.filter((m) => m.provider === current.provider);

  const poolToSearch = scopedCatalog.length > 0 ? scopedCatalog : verifiedActiveCatalog;

  let exactCapabilityMatch = true;
  let suitableCandidates = poolToSearch.filter((m) =>
    satisfiesWorkloadRequirements(m, item, { strictCapabilityCheck: true }),
  );

  if (suitableCandidates.length === 0) {
    exactCapabilityMatch = false;
    suitableCandidates = poolToSearch.filter((m) =>
      satisfiesWorkloadRequirements(m, item, { strictCapabilityCheck: false }),
    );
  }

  if (suitableCandidates.length === 0) {
    suitableCandidates = poolToSearch.filter(
      (m) => m.contextWindow >= item.avgInputTokens + item.avgOutputTokens,
    );
  }

  if (suitableCandidates.length === 0) {
    suitableCandidates = poolToSearch;
  }

  const scored = suitableCandidates.map((m) => {
    const spend = estimateMonthlySpendOnModel(
      monthlyInputTokens,
      monthlyOutputTokens,
      m,
      item.avgInputTokens,
    );
    const qualityScore = qualityScoreForWorkload(m, item);
    return {
      model: m,
      spend,
      qualityScore,
    };
  });

  // 1. BEST QUALITY: maximize qualityScore (tie-break by lower cost if equal qualityScore)
  const bestQualityPool = [...scored].sort((a, b) => {
    if (b.qualityScore !== a.qualityScore) return b.qualityScore - a.qualityScore;
    return a.spend - b.spend;
  });
  const bestQualityCandidate = bestQualityPool[0].model;

  // 2. LOWEST SUITABLE COST:
  // If workload explicitly demands frontier quality, restrict lowest suitable cost away from tiny economy models unless needed
  const lowestCostEligiblePool =
    item.qualityRequirement === 'frontier'
      ? scored.filter((s) => s.model.tier !== 'economy')
      : scored;
  const effectiveLowestPool =
    lowestCostEligiblePool.length > 0 ? lowestCostEligiblePool : scored;
  const lowestCostCandidate = [...effectiveLowestPool].sort((a, b) => {
    if (a.spend !== b.spend) return a.spend - b.spend;
    return b.qualityScore - a.qualityScore;
  })[0].model;

  // 3. BEST BALANCE: Pareto balance between qualityScore and log-cost
  // Prefers balanced/affordable tiers for standard tasks and reasoning tiers only when needed
  const minSpend = Math.min(...scored.map((s) => s.spend), 0.01);
  const maxQuality = Math.max(...scored.map((s) => s.qualityScore), 1);
  const needsReasoning =
    item.category === 'reasoning' ||
    item.category === 'agentic' ||
    item.constraints.includes('complex_reasoning');

  const balancedRanked = [...scored].sort((a, b) => {
    const aNormQuality = a.qualityScore / maxQuality;
    const bNormQuality = b.qualityScore / maxQuality;
    const aCostEfficiency = Math.log10(minSpend + 1) / Math.log10(a.spend + 1);
    const bCostEfficiency = Math.log10(minSpend + 1) / Math.log10(b.spend + 1);
    const aTierBonus =
      a.model.tier === 'balanced'
        ? 0.18
        : needsReasoning && a.model.tier === 'reasoning'
          ? 0.12
          : !needsReasoning && a.model.tier === 'reasoning'
            ? -0.08
            : 0;
    const bTierBonus =
      b.model.tier === 'balanced'
        ? 0.18
        : needsReasoning && b.model.tier === 'reasoning'
          ? 0.12
          : !needsReasoning && b.model.tier === 'reasoning'
            ? -0.08
            : 0;

    // Emphasize cost efficiency + balanced tier while preserving quality floor
    const aComposite = aNormQuality * 0.5 + aCostEfficiency * 0.5 + aTierBonus;
    const bComposite = bNormQuality * 0.5 + bCostEfficiency * 0.5 + bTierBonus;
    return bComposite - aComposite;
  });

  // Prefer a balanced candidate that is not more expensive than current spend when alternatives exist
  const affordableBalanced = balancedRanked.find(
    (s) => s.spend <= currentMonthlySpend * 1.02,
  );
  const bestBalanceCandidate = (affordableBalanced ?? balancedRanked[0]).model;

  let baselineModelWarning: string | null = null;
  if (current.verificationStatus === 'unavailable' || current.availability === 'retired') {
    baselineModelWarning = `Current model "${current.name}" (${current.officialModelId}) is ${current.availability} and unavailable as a target recommendation. Migrate immediately to a verified active model.`;
  } else if (current.verificationStatus === 'outdated' || current.availability === 'deprecated') {
    baselineModelWarning = `Current model "${current.name}" (${current.officialModelId}) has ${current.verificationStatus} pricing / deprecated status and is excluded from target recommendations.`;
  } else if (current.verificationStatus === 'unverified') {
    baselineModelWarning = `Current model "${current.name}" has unverified live pricing (${current.missingPricingFields.join('; ')}). Confirm dashboard billing rates and migrate to verified options if needed.`;
  }

  return {
    bestQuality: buildRecommendationEntry(
      'BEST QUALITY',
      bestQualityCandidate,
      current,
      item,
      currentMonthlySpend,
      monthlyInputTokens,
      monthlyOutputTokens,
      options.allowCrossProvider,
      exactCapabilityMatch,
    ),
    bestBalance: buildRecommendationEntry(
      'BEST BALANCE',
      bestBalanceCandidate,
      current,
      item,
      currentMonthlySpend,
      monthlyInputTokens,
      monthlyOutputTokens,
      options.allowCrossProvider,
      exactCapabilityMatch,
    ),
    lowestSuitableCost: buildRecommendationEntry(
      'LOWEST SUITABLE COST',
      lowestCostCandidate,
      current,
      item,
      currentMonthlySpend,
      monthlyInputTokens,
      monthlyOutputTokens,
      options.allowCrossProvider,
      exactCapabilityMatch,
    ),
    candidatePoolCount: suitableCandidates.length,
    excludedUnverifiedOrUnavailableCount,
    baselineModelWarning,
  };
}

export function selectPrimaryOptimizationModel(
  current: LlmModelSpec,
  item: WorkloadItem,
  recommendations: WorkloadRecommendationSet,
  portfolioTolerance: QualityTolerance,
): LlmModelSpec {
  let effectiveMode: QualityTolerance = portfolioTolerance;
  if (item.qualityRequirement === 'frontier') effectiveMode = 'strict';
  else if (item.qualityRequirement === 'cost_efficient') effectiveMode = 'aggressive';

  const currentVerifiedAndActive = isModelEligibleForRecommendation(current);

  if (effectiveMode === 'strict') {
    // Keep current if current is verified/active AND bestQuality would cost more
    if (
      currentVerifiedAndActive &&
      recommendations.bestQuality.estimatedMonthlySpend >
        recommendations.bestQuality.currentMonthlySpend
    ) {
      return current;
    }
    // If bestBalance is cheaper while keeping frontier/balanced suitability and current is non-reasoning
    if (
      recommendations.bestBalance.estimatedMonthlySpend <
        recommendations.bestBalance.currentMonthlySpend &&
      item.category !== 'reasoning' &&
      !item.constraints.includes('complex_reasoning')
    ) {
      return recommendations.bestBalance.model;
    }
    return recommendations.bestQuality.model;
  }

  if (effectiveMode === 'balanced') {
    if (
      currentVerifiedAndActive &&
      recommendations.bestBalance.estimatedMonthlySpend >
        recommendations.bestBalance.currentMonthlySpend
    ) {
      return current;
    }
    return recommendations.bestBalance.model;
  }

  // Aggressive / cost_efficient
  if (
    currentVerifiedAndActive &&
    recommendations.lowestSuitableCost.estimatedMonthlySpend >
      recommendations.lowestSuitableCost.currentMonthlySpend
  ) {
    return current;
  }
  return recommendations.lowestSuitableCost.model;
}

export function selectRoutingTierModels(
  targetModel: LlmModelSpec,
  item: WorkloadItem,
  allowCrossProvider: boolean,
): { simple: LlmModelSpec; medium: LlmModelSpec } {
  const verifiedActive = getVerifiedAvailableModels();
  const baseCandidates = verifiedActive.filter((m) =>
    satisfiesWorkloadRequirements(m, item, { strictCapabilityCheck: false }),
  );

  const pool = allowCrossProvider
    ? baseCandidates
    : baseCandidates.filter((m) => m.provider === targetModel.provider);

  const sortedByCost = [...pool].sort(
    (a, b) => a.inputPer1M + a.outputPer1M - (b.inputPer1M + b.outputPer1M),
  );

  const cheapest =
    sortedByCost.find((m) => m.tier === 'economy' && m.inputPer1M < targetModel.inputPer1M) ??
    sortedByCost.find((m) => m.inputPer1M < targetModel.inputPer1M) ??
    targetModel;

  const middle =
    sortedByCost.find(
      (m) =>
        m.tier === 'balanced' &&
        m.id !== cheapest.id &&
        m.inputPer1M <= targetModel.inputPer1M,
    ) ??
    sortedByCost.find(
      (m) => m.id !== cheapest.id && m.inputPer1M < targetModel.inputPer1M,
    ) ??
    cheapest;

  return {
    simple: cheapest.inputPer1M < targetModel.inputPer1M ? cheapest : targetModel,
    medium: middle.inputPer1M < targetModel.inputPer1M ? middle : targetModel,
  };
}

export function getPresetBaselineModelStatusNote(
  qualityRequirement: QualityRequirement,
): string {
  return qualityRequirement === 'frontier'
    ? 'Frontier quality prioritized'
    : qualityRequirement === 'cost_efficient'
      ? 'Lowest suitable cost prioritized'
      : 'Balanced quality-to-cost prioritized';
}
