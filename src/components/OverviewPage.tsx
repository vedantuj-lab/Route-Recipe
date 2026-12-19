import { ArrowRight, Calculator, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  PRESET_PORTFOLIOS,
  calculatePortfolioOptimization,
  calculateWorkloadOptimization,
} from '../lib/engine.ts';
import { formatCompactNumber, formatUsd } from '../lib/format.ts';
import { MODEL_CATALOG } from '../lib/models.ts';
import type { AnalyzeRequest } from '../lib/schemas.ts';

interface OverviewPageProps {
  onNavigate: (path: string) => void;
  onLoadPresetInAnalyzer: (request: AnalyzeRequest) => void;
}

const HERO_MODELS = MODEL_CATALOG.filter((m) =>
  [
    'openai/gpt-4o',
    'anthropic/claude-opus-5-5',
    'anthropic/claude-sonnet-5-5',
    'openai/o1',
    'google/gemini-3.5-flash',
  ].includes(m.id),
);

export function OverviewPage({ onNavigate, onLoadPresetInAnalyzer }: OverviewPageProps) {
  const [quickModelId, setQuickModelId] = useState('openai/gpt-4o');
  const [monthlyRequests, setMonthlyRequests] = useState(1_200_000);
  const [enableRouting, setEnableRouting] = useState(true);
  const [enableCaching, setEnableCaching] = useState(true);
  const [enableBatch, setEnableBatch] = useState(false);

  const quickCalc = useMemo(() => {
    return calculateWorkloadOptimization(
      {
        id: 'hero-preview',
        name: 'Primary Production Endpoint',
        category: 'support',
        currentModelId: quickModelId,
        monthlyRequests,
        avgInputTokens: 2_800,
        avgOutputTokens: 420,
        qualityRequirement: 'balanced',
        constraints: ['low_latency'],
        latencyRequirement: 'realtime',
        routingEnabled: enableRouting,
        routingSimplePct: enableRouting ? 60 : 0,
        routingMediumPct: enableRouting ? 25 : 0,
        cacheEligible: enableCaching,
        repeatedInputPct: enableCaching ? 65 : 0,
        cacheHitRatePct: enableCaching ? 75 : 0,
        batchEligible: enableBatch,
        batchEligiblePct: enableBatch ? 35 : 0,
        commitmentDiscountPct: 0,
      },
      {
        allowCrossProvider: true,
        qualityTolerance: 'balanced',
      },
    );
  }, [quickModelId, monthlyRequests, enableRouting, enableCaching, enableBatch]);

  const scenarioBenchmarks = useMemo(() => {
    return PRESET_PORTFOLIOS.map((preset) => ({
      preset,
      report: calculatePortfolioOptimization(preset.request, `preview-${preset.id}`),
    }));
  }, []);

  const handleOpenQuickInAnalyzer = () => {
    onLoadPresetInAnalyzer({
      companyName: 'My AI Workload',
      allowCrossProvider: true,
      qualityTolerance: 'balanced',
      workloads: [
        {
          id: 'wk-custom-1',
          name: 'Primary Production Endpoint',
          category: 'support',
          currentModelId: quickModelId,
          monthlyRequests,
          avgInputTokens: 2_800,
          avgOutputTokens: 420,
          qualityRequirement: 'balanced',
          constraints: ['low_latency'],
          latencyRequirement: 'realtime',
          routingEnabled: enableRouting,
          routingSimplePct: enableRouting ? 60 : 0,
          routingMediumPct: enableRouting ? 25 : 0,
          cacheEligible: enableCaching,
          repeatedInputPct: enableCaching ? 65 : 0,
          cacheHitRatePct: enableCaching ? 75 : 0,
          batchEligible: enableBatch,
          batchEligiblePct: enableBatch ? 35 : 0,
          commitmentDiscountPct: 0,
          notes: 'Initialized from RouteReceipt quick estimator.',
        },
      ],
    });
  };

  return (
    <div className="space-y-20 pb-20">
      {/* Hero Section: Proposition + Live Interactive Receipt */}
      <section className="pt-10 sm:pt-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Proposition */}
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div className="space-y-6">
                <p className="text-sm font-medium text-blue-700">
                  LLM Cost Intelligence · Six Providers · Audited Pricing
                </p>

                <h1
                  className="font-display font-bold tracking-tight text-slate-900 leading-[1.08]"
                  style={{
                    fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                    textWrap: 'balance',
                  }}
                >
                  Your AI Bill Has a Better Option.
                </h1>

                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                  Most production AI stacks run every request through a flagship frontier model at
                  full list price. RouteReceipt audits your token volume and generates an itemized
                  optimization plan across model replacement, smart routing, prompt caching, and
                  batch execution.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('/analyze')}
                    className="inline-flex items-center gap-2 px-6 py-3 min-h-[44px] text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                  >
                    Start Cost Audit
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/models')}
                    className="inline-flex items-center gap-1.5 px-4 py-3 min-h-[44px] text-sm font-semibold text-slate-700 hover:text-slate-900 transition-colors duration-150 whitespace-nowrap cursor-pointer"
                  >
                    Compare {MODEL_CATALOG.length} Models
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="pt-10 mt-10 border-t border-slate-200 grid grid-cols-3 gap-6">
                <div>
                  <div className="font-mono text-xl sm:text-2xl font-semibold text-slate-900 tabular-nums">
                    6 Providers
                  </div>
                  <div className="text-xs sm:text-sm text-slate-500 mt-1">
                    OpenAI, Anthropic, Google, Mistral, DeepSeek, Together
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl sm:text-2xl font-semibold text-slate-900 tabular-nums">
                    5 Levers
                  </div>
                  <div className="text-xs sm:text-sm text-slate-500 mt-1">
                    Replacement, routing, caching, batching, commitments
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl sm:text-2xl font-semibold text-slate-900 tabular-nums">
                    Zero Payload
                  </div>
                  <div className="text-xs sm:text-sm text-slate-500 mt-1">
                    Audits run on token shapes, never raw customer prompts
                  </div>
                </div>
              </div>
            </div>

            {/* Right Focal Carrier: Interactive Live Cost Receipt */}
            <div className="lg:col-span-6">
              <div className="h-full bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-slate-900">
                        Live Cost Receipt Preview
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        2,800 input · 420 output tokens per request
                      </p>
                    </div>
                    <Calculator className="w-5 h-5 text-slate-400 shrink-0" />
                  </div>

                  {/* Quick Interactive Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="hero-model-select"
                        className="block text-xs font-medium text-slate-600 mb-1.5"
                      >
                        Current Model
                      </label>
                      <select
                        id="hero-model-select"
                        value={quickModelId}
                        onChange={(e) => setQuickModelId(e.target.value)}
                        className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                      >
                        {HERO_MODELS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.provider} · {m.name} (${m.inputPer1M}/${m.outputPer1M})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="hero-req-range"
                          className="text-xs font-medium text-slate-600"
                        >
                          Monthly Requests
                        </label>
                        <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {formatCompactNumber(monthlyRequests)}
                        </span>
                      </div>
                      <input
                        id="hero-req-range"
                        type="range"
                        min={100_000}
                        max={5_000_000}
                        step={100_000}
                        value={monthlyRequests}
                        onChange={(e) => setMonthlyRequests(Number(e.target.value))}
                        className="w-full accent-blue-700 cursor-pointer mt-2"
                      />
                    </div>
                  </div>

                  {/* Optimization Toggles */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setEnableRouting((v) => !v)}
                      className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        enableRouting
                          ? 'bg-blue-50 border-blue-200 text-blue-800'
                          : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {enableRouting ? 'Smart Routing: On' : 'Smart Routing: Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEnableCaching((v) => !v)}
                      className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        enableCaching
                          ? 'bg-blue-50 border-blue-200 text-blue-800'
                          : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {enableCaching ? 'Prompt Caching: On' : 'Prompt Caching: Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEnableBatch((v) => !v)}
                      className={`px-3 py-1.5 min-h-[36px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        enableBatch
                          ? 'bg-blue-50 border-blue-200 text-blue-800'
                          : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {enableBatch ? 'Async Batching (35%): On' : 'Async Batching: Off'}
                    </button>
                  </div>

                  {/* Itemized Receipt Breakdown */}
                  <div className="pt-2 space-y-2.5 text-sm border-t border-dashed border-slate-200">
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-slate-600">
                        Baseline ({quickCalc.currentModel.name})
                      </span>
                      <span className="font-mono font-medium text-slate-900 tabular-nums">
                        {formatUsd(quickCalc.baselineMonthly)}/mo
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-emerald-700">
                      <span>Model replacement ({quickCalc.recommendedModel.name})</span>
                      <span className="font-mono tabular-nums">
                        -{formatUsd(quickCalc.replacementSavings)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-emerald-700">
                      <span>
                        Complexity routing ({quickCalc.effectiveSimplePct}% /{' '}
                        {quickCalc.effectiveMediumPct}% / {quickCalc.effectiveComplexPct}%)
                      </span>
                      <span className="font-mono tabular-nums">
                        -{formatUsd(quickCalc.routingSavings)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-emerald-700">
                      <span>Input prefix caching</span>
                      <span className="font-mono tabular-nums">
                        -{formatUsd(quickCalc.cachingSavings)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-emerald-700">
                      <span>Async batch API discount</span>
                      <span className="font-mono tabular-nums">
                        -{formatUsd(quickCalc.batchSavings)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Receipt Total */}
                <div className="mt-6 pt-4 border-t border-slate-200 space-y-4">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <div className="text-xs text-slate-500">Projected Monthly Spend</div>
                      <div className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums mt-0.5">
                        {formatUsd(quickCalc.optimizedMonthly)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-500">Annualized Savings</div>
                      <div className="font-mono text-lg font-semibold text-emerald-700 tabular-nums mt-0.5">
                        {formatUsd(quickCalc.totalMonthlySavings * 12)} ({quickCalc.savingsPercent}
                        %)
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleOpenQuickInAnalyzer}
                    className="w-full py-2.5 px-4 min-h-[42px] text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                  >
                    Customize This Workload in Full Analyzer
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Four Optimization Mechanisms */}
      <section className="border-t border-slate-200 bg-white py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              How RouteReceipt Cuts Spend Without Cutting Output Quality
            </h2>
            <p className="text-slate-600 mt-3 leading-relaxed">
              Savings stack sequentially across five verifiable pricing levers—never double-counted
              and always grounded in published provider token rates.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 border border-slate-200 rounded-xl bg-slate-50/50">
              <div className="font-display text-base font-semibold text-slate-900">
                01. Right-Sized Model Replacement
              </div>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Identify endpoints using frontier flagship models for structured JSON extraction,
                classification, or summarization where balanced models deliver identical schema
                reliability at 70–90% lower per-token rates.
              </p>
            </div>

            <div className="p-6 border border-slate-200 rounded-xl bg-slate-50/50">
              <div className="font-display text-base font-semibold text-slate-900">
                02. Three-Tier Complexity Routing
              </div>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Split traffic dynamically by prompt complexity: route routine requests to economy
                models, standard RAG synthesis to balanced tiers, and reserve flagship reasoning
                strictly for ambiguous or multi-step prompts.
              </p>
            </div>

            <div className="p-6 border border-slate-200 rounded-xl bg-slate-50/50">
              <div className="font-display text-base font-semibold text-slate-900">
                03. System & Context Prefix Caching
              </div>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Quantify the exact dollar impact of placing static system instructions, tool
                schemas, and shared knowledge bases at the prompt prefix to capture 50–90% cached
                input token discounts.
              </p>
            </div>

            <div className="p-6 border border-slate-200 rounded-xl bg-slate-50/50">
              <div className="font-display text-base font-semibold text-slate-900">
                04. Asynchronous Batch & Commitment Layering
              </div>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Separate latency-insensitive jobs—nightly CRM digests, eval suites, and bulk
                enrichment—onto 50% discounted 24-hour Batch APIs, then model provisioned
                throughput commitments on steady-state baseline volume.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Audited Scenario Benchmarks (Directly Computed via Engine) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Audited Reference Portfolios
            </h2>
            <p className="text-slate-600 mt-2 max-w-2xl">
              Load any complete multi-workload scenario directly into the Cost Analyzer to inspect
              its token math or customize assumptions for your stack.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/reports')}
            className="text-sm font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
          >
            View Saved Reports
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {scenarioBenchmarks.map(({ preset, report }) => (
            <div
              key={preset.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <div className="text-xs text-slate-500">
                  {report.workloads.length} workloads · {report.qualityTolerance} quality mode
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900 mt-1.5">
                  {preset.label}
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{preset.description}</p>

                <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-xs text-slate-500">Baseline Spend</div>
                    <div className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-0.5">
                      {formatUsd(report.baselineMonthly)}/mo
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Optimized Spend</div>
                    <div className="font-mono text-base font-semibold text-emerald-700 tabular-nums mt-0.5">
                      {formatUsd(report.optimizedMonthly)}/mo
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                  -{report.savingsPercent}% ({formatUsd(report.totalAnnualSavings)}/yr)
                </span>
                <button
                  type="button"
                  onClick={() => onLoadPresetInAnalyzer(preset.request)}
                  className="text-sm font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap cursor-pointer"
                >
                  Load Scenario
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
