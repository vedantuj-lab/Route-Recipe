import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COMMITMENT_DISCOUNT_LABEL,
  ILLUSTRATIVE_COMMITMENT_DISCOUNT_PCT,
  PRESET_PORTFOLIOS,
  calculatePortfolioOptimization,
  calculateWorkloadOptimization,
  roundCents,
} from '../src/lib/engine.ts';
import {
  MODEL_CATALOG,
  PROVIDERS,
  getEffectiveModelRates,
  getModelById,
  getVerifiedAvailableModels,
} from '../src/lib/models.ts';
import { AnalyzeRequestSchema, WorkloadItemSchema, type WorkloadItem } from '../src/lib/schemas.ts';

function makeBaseWorkload(overrides: Partial<WorkloadItem> = {}): WorkloadItem {
  return {
    id: 'wk-test',
    name: 'Test Workload',
    category: 'support',
    currentProvider: 'OpenAI',
    currentModelId: 'openai/gpt-4o',
    monthlyRequests: 1_000_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    qualityRequirement: 'balanced',
    constraints: [],
    latencyRequirement: 'interactive',
    routingEnabled: false,
    routingSimplePct: 0,
    routingMediumPct: 0,
    cacheEligible: false,
    repeatedInputPct: 0,
    cacheHitRatePct: 0,
    batchEligible: false,
    batchEligiblePct: 0,
    commitmentDiscountPct: 0,
    ...overrides,
  };
}

describe('RouteReceipt Deterministic Cost & Optimization Engine', () => {
  it('1. calculates exact input, output, monthly, annual costs and savings percentages', () => {
    // OpenAI GPT-4o: $2.50 / 1M input, $10.00 / 1M output
    // 1,000,000 reqs * 2,000 in = 2,000M in -> $5,000.00
    // 1,000,000 reqs * 500 out = 500M out  -> $5,000.00
    // Baseline monthly = $10,000.00 | Annual = $120,000.00
    const workload = makeBaseWorkload({
      targetModelId: 'openai/gpt-4.1-mini', // $0.40 in / $1.60 out -> $800 + $800 = $1,600/mo
    });

    const calc = calculateWorkloadOptimization(workload, {
      allowCrossProvider: true,
      qualityTolerance: 'balanced',
    });

    assert.equal(calc.monthlyInputTokens, 2_000_000_000);
    assert.equal(calc.monthlyOutputTokens, 500_000_000);
    assert.equal(calc.baselineInputCost, 5000);
    assert.equal(calc.baselineOutputCost, 5000);
    assert.equal(calc.baselineMonthly, 10000);
    assert.equal(calc.baselineAnnual, 120000);

    assert.equal(calc.replacementSavings, 8400);
    assert.equal(calc.verifiedOptimizedMonthly, 1600);
    assert.equal(calc.verifiedOptimizedAnnual, 19200);
    assert.equal(calc.verifiedMonthlySavings, 8400);
    assert.equal(calc.verifiedAnnualSavings, 100800);
    assert.equal(calc.verifiedSavingsPercent, 84);
    assert.equal(calc.trace.doubleCountCheckPassed, true);
  });

  it('2. applies provider-specific pricing tiers and exception notes accurately', () => {
    const haiku = getModelById('anthropic/claude-haiku-5-5')!;
    const standardRates = getEffectiveModelRates(haiku, 50_000);
    const longContextRates = getEffectiveModelRates(haiku, 150_000);

    assert.equal(standardRates.inputPer1M, 0.1);
    assert.equal(standardRates.outputPer1M, 0.5);
    assert.equal(longContextRates.inputPer1M, 0.5);
    assert.equal(longContextRates.outputPer1M, 2.5);
    assert.equal(longContextRates.cachedInputPer1M, 0.05);
    assert.equal(longContextRates.cacheWritePer1M, 0.625);
    assert.ok(longContextRates.providerExceptionNote?.includes('>100K'));

    // 1,000 reqs * 150,000 in = 150M tokens @ $0.50 = $75.00
    // 1,000 reqs * 1,000 out = 1M tokens @ $2.50 = $2.50
    const calc = calculateWorkloadOptimization(
      makeBaseWorkload({
        currentProvider: 'Anthropic',
        currentModelId: 'anthropic/claude-haiku-5-5',
        monthlyRequests: 1_000,
        avgInputTokens: 150_000,
        avgOutputTokens: 1_000,
      }),
      {
        allowCrossProvider: false,
        qualityTolerance: 'balanced',
        simulator: {
          enableModelReplacement: false,
          enableRouting: false,
          enableCaching: false,
          enableBatch: false,
          enableCommitmentDiscount: false,
        },
      },
    );

    assert.equal(calc.baselineInputCost, 75);
    assert.equal(calc.baselineOutputCost, 2.5);
    assert.equal(calc.baselineMonthly, 77.5);
    assert.ok(calc.trace.pricingUnits.providerExceptions.some((n) => n.includes('>100K')));
  });

  it('3. computes model replacement respecting verified/available models and quality/capability constraints', () => {
    const calc = calculateWorkloadOptimization(
      makeBaseWorkload({
        category: 'coding',
        currentProvider: 'Anthropic',
        currentModelId: 'anthropic/claude-3-7-sonnet', // retired baseline
        qualityRequirement: 'balanced',
        constraints: ['structured_output'],
      }),
      {
        allowCrossProvider: true,
        qualityTolerance: 'balanced',
      },
    );

    assert.equal(calc.recommendedModel.verificationStatus, 'verified');
    assert.equal(calc.recommendedModel.availability, 'available');
    assert.ok(calc.recommendedModel.capabilities.includes('coding'));
    assert.ok(calc.recommendedModel.capabilities.includes('structured_output'));
    assert.ok(calc.replacementSavings > 0);
  });

  it('4. executes mixed-model routing with weighted percentages summing to 100% and fallback model tracking', () => {
    // Primary target fixed at gpt-4o ($2.50/$10.00 -> $10,000/mo on 2B in / 500M out)
    // Simple 50% -> gpt-4.1-nano ($0.10/$0.40 -> $400 full -> $200 weighted)
    // Medium 30% -> gpt-4.1-mini ($0.40/$1.60 -> $1,600 full -> $480 weighted)
    // Complex 20% -> gpt-4o ($10,000 full -> $2,000 weighted)
    // Total routed = $2,680.00, savings = $10,000 - $2,680 = $7,320.00
    const calc = calculateWorkloadOptimization(
      makeBaseWorkload({
        targetModelId: 'openai/gpt-4o',
        routingEnabled: true,
        routingSimplePct: 50,
        routingMediumPct: 30,
        routingComplexPct: 20,
        routingSimpleModelId: 'openai/gpt-4.1-nano',
        routingMediumModelId: 'openai/gpt-4.1-mini',
      }),
      {
        allowCrossProvider: true,
        qualityTolerance: 'balanced',
      },
    );

    assert.equal(calc.routingBreakdown.enabled, true);
    assert.equal(calc.routingBreakdown.eligible, true);
    assert.equal(calc.routingBreakdown.simpleCost, 200);
    assert.equal(calc.routingBreakdown.mediumCost, 480);
    assert.equal(calc.routingBreakdown.complexCost, 2000);
    assert.equal(calc.routingBreakdown.routedTotalCost, 2680);
    assert.equal(calc.routingSavings, 7320);
    assert.equal(calc.verifiedOptimizedMonthly, 2680);
    assert.equal(calc.routingBreakdown.fallbackModel.verificationStatus, 'verified');
    assert.equal(calc.trace.doubleCountCheckPassed, true);

    // Rejects non-100% routing sums
    assert.throws(
      () =>
        calculateWorkloadOptimization(
          makeBaseWorkload({
            routingEnabled: true,
            routingSimplePct: 50,
            routingMediumPct: 30,
            routingComplexPct: 10, // sums to 90%
          }),
          { allowCrossProvider: true, qualityTolerance: 'balanced' },
        ),
      /100%/,
    );
  });

  it('5. models caching hits, misses, write fees, storage fees, prefix thresholds, and break-even guard', () => {
    // a) Anthropic Claude Sonnet 5.5: $2.00/1M in, $0.10/1M cache read, $2.50/1M cache write, $10/1M out, min 512 prefix
    // 1M reqs * 2,000 in = 2,000M in tokens. Out = 0 for clean input check.
    // 80% repeated = 1,600M repeated tokens. 400M dynamic ($2.00/1M = $800.00).
    // 75% hit rate -> 1,200M hits ($0.10/1M = $120.00), 400M misses (5m write $2.50/1M = $1,000.00).
    // Total post-cache input = $800 + $120 + $1,000 = $1,920 vs $4,000 uncached -> $2,080 savings!
    // Expiration penalty = 400M * ($2.50 - $0.10)/1M = $960.00
    const anthropicCalc = calculateWorkloadOptimization(
      makeBaseWorkload({
        currentProvider: 'Anthropic',
        currentModelId: 'anthropic/claude-sonnet-5-5',
        targetModelId: 'anthropic/claude-sonnet-5-5',
        monthlyRequests: 1_000_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 0,
        cacheEligible: true,
        repeatedInputPct: 80,
        cacheHitRatePct: 75,
      }),
      {
        allowCrossProvider: false,
        qualityTolerance: 'strict',
        simulator: { enableModelReplacement: false, enableRouting: false, enableCaching: true, enableBatch: false },
      },
    );

    assert.equal(anthropicCalc.cachingBreakdown.applied, true);
    assert.equal(anthropicCalc.cachingBreakdown.repeatedInputTokens, 1_600_000_000);
    assert.equal(anthropicCalc.cachingBreakdown.cacheHitTokens, 1_200_000_000);
    assert.equal(anthropicCalc.cachingBreakdown.cacheMissTokens, 400_000_000);
    assert.equal(anthropicCalc.cachingBreakdown.dynamicUncachedTokens, 400_000_000);
    assert.equal(anthropicCalc.cachingBreakdown.cachedInputCost, 120);
    assert.equal(anthropicCalc.cachingBreakdown.cacheCreationCost, 1000);
    assert.equal(anthropicCalc.cachingBreakdown.cacheExpirationCost, 960);
    assert.equal(anthropicCalc.cachingSavings, 2080);

    // b) Break-even guard: at 5% hit rate on Anthropic, 5m write fee costs more than uncached input -> engine skips caching cleanly
    const breakEvenCalc = calculateWorkloadOptimization(
      makeBaseWorkload({
        currentProvider: 'Anthropic',
        currentModelId: 'anthropic/claude-sonnet-5-5',
        targetModelId: 'anthropic/claude-sonnet-5-5',
        monthlyRequests: 1_000_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 0,
        cacheEligible: true,
        repeatedInputPct: 80,
        cacheHitRatePct: 5,
      }),
      {
        allowCrossProvider: false,
        qualityTolerance: 'strict',
        simulator: { enableModelReplacement: false, enableRouting: false, enableCaching: true, enableBatch: false },
      },
    );
    assert.equal(breakEvenCalc.cachingBreakdown.applied, false);
    assert.equal(breakEvenCalc.cachingSavings, 0);
    assert.equal(breakEvenCalc.verifiedOptimizedMonthly, breakEvenCalc.baselineMonthly);

    // c) OpenAI <1,024 repeated prefix requirement skips caching
    const shortPrefixCalc = calculateWorkloadOptimization(
      makeBaseWorkload({
        currentProvider: 'OpenAI',
        currentModelId: 'openai/gpt-4o',
        targetModelId: 'openai/gpt-4o',
        avgInputTokens: 1_000, // 80% * 1,000 = 800 tokens < 1,024 threshold
        cacheEligible: true,
        repeatedInputPct: 80,
        cacheHitRatePct: 90,
      }),
      {
        allowCrossProvider: true,
        qualityTolerance: 'strict',
        simulator: { enableModelReplacement: false, enableRouting: false, enableCaching: true, enableBatch: false },
      },
    );
    assert.equal(shortPrefixCalc.cachingBreakdown.applied, false);
    assert.equal(shortPrefixCalc.cachingSavings, 0);
    assert.ok(shortPrefixCalc.cachingBreakdown.providerCachingRule.includes('1024'));

    // d) Google context storage ($1.00 / 1M / hr * 730 hrs) deducted cleanly on Gemini 2.5 Flash-Lite
    const googleCalc = calculateWorkloadOptimization(
      makeBaseWorkload({
        currentProvider: 'Google',
        currentModelId: 'google/gemini-2.5-flash-lite',
        targetModelId: 'google/gemini-2.5-flash-lite',
        monthlyRequests: 10_000_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 0,
        cacheEligible: true,
        repeatedInputPct: 75, // 1,500 repeated tokens => 0.0015M * $1 * 730 = $1.095 storage
        cacheHitRatePct: 80,
      }),
      {
        allowCrossProvider: false,
        qualityTolerance: 'balanced',
        simulator: { enableModelReplacement: false, enableRouting: false, enableCaching: true, enableBatch: false },
      },
    );
    assert.equal(googleCalc.cachingBreakdown.applied, true);
    assert.ok(googleCalc.cachingBreakdown.cacheStorageCost > 0);
    assert.equal(googleCalc.trace.doubleCountCheckPassed, true);
  });

  it('6. handles batch optimization rules, realtime disqualification, DeepSeek exclusion, and unverified model exclusion', () => {
    // OpenAI GPT-4o $10,000 baseline, 60% batch eligible -> 600k batch reqs, 400k non-batch reqs
    // 50% batch discount on 60% = 30% total savings = $3,000.00
    const openaiBatch = calculateWorkloadOptimization(
      makeBaseWorkload({
        targetModelId: 'openai/gpt-4o',
        latencyRequirement: 'batch_async',
        batchEligible: true,
        batchEligiblePct: 60,
      }),
      {
        allowCrossProvider: true,
        qualityTolerance: 'balanced',
        simulator: { enableModelReplacement: false, enableRouting: false, enableCaching: false, enableBatch: true },
      },
    );
    assert.equal(openaiBatch.batchBreakdown.applied, true);
    assert.equal(openaiBatch.batchBreakdown.batchRequests, 600_000);
    assert.equal(openaiBatch.batchBreakdown.nonBatchRequests, 400_000);
    assert.equal(openaiBatch.batchSavings, 3000);
    assert.equal(openaiBatch.verifiedOptimizedMonthly, 7000);

    // Realtime latency blocks batch even when batchEligible=true
    const realtimeBlocked = calculateWorkloadOptimization(
      makeBaseWorkload({
        targetModelId: 'openai/gpt-4o',
        latencyRequirement: 'realtime',
        batchEligible: true,
        batchEligiblePct: 80,
      }),
      {
        allowCrossProvider: true,
        qualityTolerance: 'balanced',
        simulator: { enableModelReplacement: false, enableRouting: false, enableCaching: false, enableBatch: true },
      },
    );
    assert.equal(realtimeBlocked.batchBreakdown.applied, false);
    assert.equal(realtimeBlocked.batchSavings, 0);

    // DeepSeek supportsBatch = false
    const deepseekNoBatch = calculateWorkloadOptimization(
      makeBaseWorkload({
        currentProvider: 'DeepSeek',
        currentModelId: 'deepseek/deepseek-flash',
        targetModelId: 'deepseek/deepseek-flash',
        latencyRequirement: 'batch_async',
        batchEligible: true,
        batchEligiblePct: 100,
      }),
      {
        allowCrossProvider: false,
        qualityTolerance: 'balanced',
        simulator: { enableModelReplacement: false, enableRouting: false, enableCaching: false, enableBatch: true },
      },
    );
    assert.equal(deepseekNoBatch.batchBreakdown.applied, false);
    assert.equal(deepseekNoBatch.batchSavings, 0);

    // Unverified Together AI model must NEVER receive unverified batch discount
    const unverifiedBatch = calculateWorkloadOptimization(
      makeBaseWorkload({
        currentProvider: 'Together AI',
        currentModelId: 'together/llama-3.3-70b-turbo',
        targetModelId: 'together/llama-3.3-70b-turbo',
        latencyRequirement: 'batch_async',
        batchEligible: true,
        batchEligiblePct: 100,
      }),
      {
        allowCrossProvider: false,
        qualityTolerance: 'strict',
        simulator: { enableModelReplacement: false, enableRouting: false, enableCaching: false, enableBatch: true },
      },
    );
    assert.equal(unverifiedBatch.batchBreakdown.applied, false);
    assert.equal(unverifiedBatch.batchSavings, 0);
    assert.ok(unverifiedBatch.batchBreakdown.eligibilityNote.includes('unverified'));
  });

  it('7. keeps 20% Meterline commitment assumption labeled and excluded from default verified savings', () => {
    const preset = PRESET_PORTFOLIOS[0];
    const defaultReport = calculatePortfolioOptimization(preset.request, 'rep-default');

    assert.equal(defaultReport.commitmentOverlay.pct, ILLUSTRATIVE_COMMITMENT_DISCOUNT_PCT);
    assert.equal(defaultReport.commitmentOverlay.label, COMMITMENT_DISCOUNT_LABEL);
    assert.equal(defaultReport.commitmentOverlay.excludedFromDefaultVerifiedSavings, true);
    assert.equal(defaultReport.commitmentOverlay.appliedInSimulator, false);
    assert.equal(defaultReport.breakdown.commitmentSavings, 0);
    assert.equal(defaultReport.optimizedMonthly, defaultReport.verifiedOptimizedMonthly);
    assert.equal(defaultReport.totalMonthlySavings, defaultReport.verifiedMonthlySavings);
    assert.ok(defaultReport.commitmentOverlay.hypotheticalMonthlySavings > 0);

    // When explicitly turned ON in simulator, verified metrics stay pure while simulated totals apply 20% overlay
    const simulatedReport = calculatePortfolioOptimization(
      {
        ...preset.request,
        simulator: {
          enableModelReplacement: true,
          enableRouting: true,
          enableCaching: true,
          enableBatch: true,
          enableCommitmentDiscount: true,
        },
      },
      'rep-commit-sim',
    );
    assert.equal(simulatedReport.commitmentOverlay.appliedInSimulator, true);
    assert.equal(simulatedReport.verifiedOptimizedMonthly, defaultReport.verifiedOptimizedMonthly);
    assert.equal(simulatedReport.verifiedMonthlySavings, defaultReport.verifiedMonthlySavings);
    assert.ok(simulatedReport.breakdown.commitmentSavings > 0);
    assert.ok(simulatedReport.optimizedMonthly < simulatedReport.verifiedOptimizedMonthly);
  });

  it('8. generates CONSERVATIVE, BALANCED, and AGGRESSIVE scenarios with complete financial and qualitative fields', () => {
    const report = calculatePortfolioOptimization(PRESET_PORTFOLIOS[0].request, 'rep-scenarios');
    assert.equal(report.scenarios.length, 3);
    assert.deepEqual(
      report.scenarios.map((s) => s.id),
      ['CONSERVATIVE', 'BALANCED', 'AGGRESSIVE'],
    );

    const [conservative, balanced, aggressive] = report.scenarios;
    assert.ok(conservative.monthlySavings <= balanced.monthlySavings);
    assert.ok(balanced.monthlySavings <= aggressive.monthlySavings);

    for (const sc of report.scenarios) {
      assert.equal(sc.annualExpenditure, roundCents(sc.monthlyExpenditure * 12));
      assert.equal(sc.annualSavings, roundCents(sc.monthlySavings * 12));
      assert.ok(sc.qualityImplications.length > 10);
      assert.ok(sc.performanceImplications.length > 10);
      assert.ok(sc.assumptions.length >= 3);
    }
  });

  it('9. recalculates identically with interactive simulator switches without mutating baseline', () => {
    const baseReq = {
      companyName: 'Sim Corp',
      allowCrossProvider: true,
      qualityTolerance: 'balanced' as const,
      workloads: [
        makeBaseWorkload({
          routingEnabled: true,
          routingSimplePct: 50,
          routingMediumPct: 30,
          cacheEligible: true,
          repeatedInputPct: 60,
          cacheHitRatePct: 80,
          latencyRequirement: 'flexible',
          batchEligible: true,
          batchEligiblePct: 50,
        }),
      ],
    };

    const allOff = calculatePortfolioOptimization(
      {
        ...baseReq,
        simulator: {
          enableModelReplacement: false,
          enableRouting: false,
          enableCaching: false,
          enableBatch: false,
          enableCommitmentDiscount: false,
        },
      },
      'sim-off',
    );
    assert.equal(allOff.verifiedOptimizedMonthly, allOff.baselineMonthly);
    assert.equal(allOff.verifiedMonthlySavings, 0);

    const cacheOnly = calculatePortfolioOptimization(
      {
        ...baseReq,
        simulator: {
          enableModelReplacement: false,
          enableRouting: false,
          enableCaching: true,
          enableBatch: false,
          enableCommitmentDiscount: false,
        },
      },
      'sim-cache',
    );
    assert.equal(cacheOnly.baselineMonthly, allOff.baselineMonthly);
    assert.equal(cacheOnly.breakdown.replacementSavings, 0);
    assert.equal(cacheOnly.breakdown.routingSavings, 0);
    assert.ok(cacheOnly.breakdown.cachingSavings > 0);
    assert.equal(cacheOnly.breakdown.batchSavings, 0);
  });

  it('10. rejects invalid values (negative numbers, NaN, Infinity, >100% rates, bad model IDs)', () => {
    const invalidInputs: Array<Partial<WorkloadItem>> = [
      { monthlyRequests: -5 },
      { avgInputTokens: -1 },
      { avgOutputTokens: Number.NaN },
      { avgInputTokens: Number.POSITIVE_INFINITY },
      { routingSimplePct: 120 },
      { cacheHitRatePct: -10 },
      { currentModelId: 'nonexistent/model-x' },
    ];

    for (const bad of invalidInputs) {
      assert.throws(() =>
        calculateWorkloadOptimization(makeBaseWorkload(bad), {
          allowCrossProvider: true,
          qualityTolerance: 'balanced',
        }),
      );
      const parsed = WorkloadItemSchema.safeParse(makeBaseWorkload(bad));
      assert.equal(parsed.success, false);
    }

    const emptyPortfolio = AnalyzeRequestSchema.safeParse({
      companyName: 'Test',
      workloads: [],
    });
    assert.equal(emptyPortfolio.success, false);
  });

  it('11. safely handles zero-cost and zero-token workloads without NaN or division by zero', () => {
    const zeroReqs = calculateWorkloadOptimization(
      makeBaseWorkload({
        monthlyRequests: 0,
        routingEnabled: true,
        routingSimplePct: 50,
        routingMediumPct: 25,
        cacheEligible: true,
        repeatedInputPct: 50,
        cacheHitRatePct: 80,
        batchEligible: true,
        batchEligiblePct: 100,
      }),
      { allowCrossProvider: true, qualityTolerance: 'balanced' },
    );

    assert.equal(zeroReqs.baselineMonthly, 0);
    assert.equal(zeroReqs.baselineAnnual, 0);
    assert.equal(zeroReqs.verifiedOptimizedMonthly, 0);
    assert.equal(zeroReqs.verifiedSavingsPercent, 0);
    assert.equal(Number.isNaN(zeroReqs.savingsPercent), false);
    assert.equal(zeroReqs.trace.doubleCountCheckPassed, true);

    const zeroTokens = calculateWorkloadOptimization(
      makeBaseWorkload({ avgInputTokens: 0, avgOutputTokens: 0 }),
      { allowCrossProvider: true, qualityTolerance: 'balanced' },
    );
    assert.equal(zeroTokens.baselineMonthly, 0);
    assert.equal(zeroTokens.verifiedOptimizedMonthly, 0);
    assert.equal(zeroTokens.savingsPercent, 0);
  });

  it('12. handles massive billion-request token volumes accurately without precision errors', () => {
    // 1,000,000,000 requests * 100,000 input tokens = 100 Trillion (1e14) tokens
    // At $2.50 / 1M input -> $250,000,000.00
    const massive = calculateWorkloadOptimization(
      makeBaseWorkload({
        monthlyRequests: 1_000_000_000,
        avgInputTokens: 100_000,
        avgOutputTokens: 10_000,
        routingEnabled: true,
        routingSimplePct: 40,
        routingMediumPct: 40,
        cacheEligible: true,
        repeatedInputPct: 70,
        cacheHitRatePct: 85,
        latencyRequirement: 'flexible',
        batchEligible: true,
        batchEligiblePct: 50,
      }),
      { allowCrossProvider: true, qualityTolerance: 'balanced' },
    );

    assert.equal(massive.monthlyInputTokens, 100_000_000_000_000);
    assert.equal(massive.baselineInputCost, 250_000_000);
    assert.equal(massive.baselineOutputCost, 100_000_000);
    assert.equal(massive.baselineMonthly, 350_000_000);
    assert.ok(Number.isFinite(massive.verifiedOptimizedMonthly));
    assert.ok(massive.verifiedMonthlySavings > 0);
    assert.equal(massive.trace.doubleCountCheckPassed, true);
  });

  it('13. guarantees rounding determinism and strict zero double-counting across all presets', () => {
    assert.equal(roundCents(1.005), 1.01);
    assert.equal(roundCents(-0), 0);
    assert.equal(roundCents(12.3449), 12.34);

    for (const preset of PRESET_PORTFOLIOS) {
      const report = calculatePortfolioOptimization(preset.request, `audit-${preset.id}`);
      for (const wk of report.workloads) {
        assert.equal(
          wk.trace.doubleCountCheckPassed,
          true,
          `Double-count invariant failed on ${preset.id}:${wk.id}`,
        );
        const sumLevers =
          wk.replacementSavings + wk.routingSavings + wk.cachingSavings + wk.batchSavings;
        // Per-stage cents rounding can differ by at most $0.03 across 4 rounded levers
        assert.ok(
          Math.abs(sumLevers - wk.verifiedMonthlySavings) <= 0.03,
          `Reconciliation drift exceeded $0.03 on ${wk.name}`,
        );
        assert.ok(wk.verifiedOptimizedMonthly >= 0);
        assert.ok(wk.baselineMonthly >= wk.verifiedOptimizedMonthly);
      }
    }
  });

  it('14. verifies pricing catalog metadata, official URLs, dates, and 6-provider coverage', () => {
    assert.equal(PROVIDERS.length, 6);
    for (const p of PROVIDERS) {
      assert.ok(MODEL_CATALOG.some((m) => m.provider === p), `Missing catalog models for ${p}`);
    }

    for (const m of MODEL_CATALOG) {
      assert.ok(m.officialModelId.trim().length > 0, `Empty officialModelId for ${m.id}`);
      assert.ok(m.pricingSourceUrl.startsWith('https://'), `Invalid URL for ${m.id}`);
      assert.match(m.lastVerifiedDate, /^\d{4}-\d{2}-\d{2}$/, `Invalid date for ${m.id}`);
      assert.ok(m.inputPer1M >= 0 && m.outputPer1M >= 0);
      if (m.supportsBatch) {
        assert.ok(m.batchInputPer1M !== null && m.batchOutputPer1M !== null);
      }
    }

    const eligible = getVerifiedAvailableModels();
    assert.ok(eligible.length >= 10);
    assert.ok(
      eligible.every(
        (m) => m.verificationStatus === 'verified' && m.availability === 'available',
      ),
    );
  });

  it('15. resolves DeepSeek peak/off-peak notes and Gemini 2.5 Pro >200K tiered rates accurately', () => {
    const geminiPro = getModelById('google/gemini-2.5-pro')!;
    const over200k = getEffectiveModelRates(geminiPro, 250_000);
    assert.equal(over200k.inputPer1M, 2.5);
    assert.equal(over200k.outputPer1M, 15.0);
    assert.ok(over200k.providerExceptionNote?.includes('>200K'));

    const deepseekFlash = getModelById('deepseek/deepseek-flash')!;
    const dsRates = getEffectiveModelRates(deepseekFlash, 4_000);
    assert.equal(dsRates.cacheMinPrefixTokens, 64);
    assert.ok(dsRates.providerExceptionNote?.includes('Off-Peak UTC'));
  });
});
