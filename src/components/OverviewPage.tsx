import { ArrowRight, Calculator, ChevronDown, ChevronRight, ChevronUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  PRESET_PORTFOLIOS,
  calculatePortfolioOptimization,
  calculateWorkloadOptimization,
} from '../lib/engine.ts';
import { formatCompactNumber, formatUsd } from '../lib/format.ts';
import { MODEL_CATALOG, getCatalogHealthSummary } from '../lib/models.ts';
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

const FAQ_ITEMS = [
  {
    q: 'Does RouteReceipt use an AI model to calculate financial savings?',
    a: 'No. Every dollar cost, percentage reduction, routing split, cache write/storage deduction, and batch discount is calculated deterministically using pure TypeScript arithmetic and published provider rate cards. AI is strictly optional and used only to parse plain-English descriptions (/analyze) or draft implementation rollout briefs on demand.',
  },
  {
    q: 'How does RouteReceipt prevent double-counting savings across levers?',
    a: 'Each workload runs sequentially through a single pipeline: Model Replacement sets the base target model cost; Mixed-Model Routing re-weights that exact spend across verified tiers; Prompt Caching applies prefix hit/miss/write/storage math to the routed token allocation; and Batch Processing discounts only the eligible non-realtime post-cache remainder.',
  },
  {
    q: 'Are retired, deprecated, or unverified models ever recommended?',
    a: 'Never. Every candidate recommendation and routing tier is filtered exclusively to models marked verificationStatus === "verified" and availability === "available". Retired or unverified endpoints can still be entered as your current baseline so we can help you migrate off them safely.',
  },
  {
    q: 'Do I have to upload production prompts or customer PII?',
    a: 'No. RouteReceipt models expenditure purely from aggregate request counts, average input/output token shapes, and architectural toggles (cacheability, latency SLA, batch eligibility). See the Privacy Architecture page for full data-handling details.',
  },
  {
    q: 'What is the 20% Meterline commitment discount shown in the simulator?',
    a: 'It is an optional illustrative assumption representing enterprise provisioned-throughput or volume commitments. It is explicitly labeled "Hypothetical commitment discount – not a verified provider offer" and is excluded from all default verified savings totals unless you manually enable it in the simulator.',
  },
];

export function OverviewPage({ onNavigate, onLoadPresetInAnalyzer }: OverviewPageProps) {
  const [quickModelId, setQuickModelId] = useState('openai/gpt-4o');
  const [monthlyRequests, setMonthlyRequests] = useState(1_200_000);
  const [enableRouting, setEnableRouting] = useState(true);
  const [enableCaching, setEnableCaching] = useState(true);
  const [enableBatch, setEnableBatch] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const catalogHealth = useMemo(() => getCatalogHealthSummary(), []);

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
    <div className="space-y-20 pb-16">
      {/* 1. Hero Section: Proposition + Live Interactive Receipt */}
      <section className="pt-10 sm:pt-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Proposition */}
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div className="space-y-6">
                <p className="text-sm font-medium text-blue-700">
                  LLM Cost Intelligence · Six Providers · Audited Pricing ({catalogHealth.lastVerifiedDate})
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
                  Understand your AI spending, discover smarter model alternatives, and identify
                  opportunities to reduce LLM costs across model replacement, complexity routing,
                  prefix caching, and async batching.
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
                    {catalogHealth.verifiedAvailableCount} Verified
                  </div>
                  <div className="text-xs sm:text-sm text-slate-500 mt-1">
                    Active endpoints audited for recommendations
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
                        {formatUsd(quickCalc.verifiedAnnualSavings)} ({quickCalc.verifiedSavingsPercent}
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

      {/* 2. Problem Section */}
      <section className="border-t border-slate-200 bg-white py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-blue-700">The Problem</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
              Why Production LLM Bills Balloon Quietly
            </h2>
            <p className="text-slate-600 mt-2.5 leading-relaxed">
              Engineering teams typically pick one capable frontier endpoint at launch and leave
              every classification, RAG, and batch workflow wired to it indefinitely.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-5 border border-slate-200 rounded-xl bg-slate-50/40">
              <div className="font-display text-base font-semibold text-slate-900">
                Flagship Over-Provisioning
              </div>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Paying $2.50–$15.00 per million tokens on routine intent tagging and JSON extraction
                when verified balanced tiers handle identical schemas at 75–90% lower cost.
              </p>
            </div>
            <div className="p-5 border border-slate-200 rounded-xl bg-slate-50/40">
              <div className="font-display text-base font-semibold text-slate-900">
                Single-Model Traffic Routing
              </div>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Simple FAQs and boilerplate rewrites consume the exact same expensive reasoning quota
                as rare multi-hop edge prompts because requests are never routed by difficulty.
              </p>
            </div>
            <div className="p-5 border border-slate-200 rounded-xl bg-slate-50/40">
              <div className="font-display text-base font-semibold text-slate-900">
                Uncached Static Prefixes
              </div>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Re-sending identical system prompts, tool schemas, and policy docs at full list
                price misses 50–95% cached input discounts across modern provider APIs.
              </p>
            </div>
            <div className="p-5 border border-slate-200 rounded-xl bg-slate-50/40">
              <div className="font-display text-base font-semibold text-slate-900">
                Sync Billing for Batch Jobs
              </div>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Running nightly CRM enrichment, digests, and eval sets over synchronous endpoints
                leaves verifiable 50% asynchronous Batch API reductions untouched.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wide text-blue-700">How It Works</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            Three Deterministic Steps From Token Counts to Action Plan
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
            <div>
              <div className="font-mono text-xs font-semibold text-blue-700">Step 01</div>
              <h3 className="font-display text-lg font-semibold text-slate-900 mt-1.5">
                Describe or Configure Workloads
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Enter up to 12 endpoints manually or paste plain-English architecture notes for
                structured AI extraction with explicit gap detection.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/analyze')}
              className="text-sm font-semibold text-blue-700 hover:text-blue-800 text-left cursor-pointer"
            >
              Open Cost Analyzer →
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
            <div>
              <div className="font-mono text-xs font-semibold text-blue-700">Step 02</div>
              <h3 className="font-display text-lg font-semibold text-slate-900 mt-1.5">
                Review & Confirm Specifications
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Audit every provider ID, token ratio, latency SLA, and Zod validation rule before
                running financial attribution.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/review')}
              className="text-sm font-semibold text-blue-700 hover:text-blue-800 text-left cursor-pointer"
            >
              Open Review Queue →
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5">
            <div>
              <div className="font-mono text-xs font-semibold text-blue-700">Step 03</div>
              <h3 className="font-display text-lg font-semibold text-slate-900 mt-1.5">
                Simulate Levers & Share Receipts
              </h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Inspect waterfall attribution, Conservative/Balanced/Aggressive scenarios, provider
                expenditure charts, and 3-tier verified model recommendations.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/results')}
              className="text-sm font-semibold text-blue-700 hover:text-blue-800 text-left cursor-pointer"
            >
              View Results Dashboard →
            </button>
          </div>
        </div>
      </section>

      {/* 4. Product Features */}
      <section className="border-t border-slate-200 bg-white py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <p className="text-xs font-semibold tracking-wide text-blue-700">Product Features</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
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
                Evaluate verified active models across six providers with 3-tier recommendations
                (Best Quality, Best Balance, Lowest Suitable Cost) honoring context, reasoning,
                coding, and latency constraints.
              </p>
            </div>

            <div className="p-6 border border-slate-200 rounded-xl bg-slate-50/50">
              <div className="font-display text-base font-semibold text-slate-900">
                02. Three-Tier Complexity Routing
              </div>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Allocate traffic dynamically totaling 100% across simple, balanced, and primary
                flagship tiers with verified fallback endpoints and live percentage tuning.
              </p>
            </div>

            <div className="p-6 border border-slate-200 rounded-xl bg-slate-50/50">
              <div className="font-display text-base font-semibold text-slate-900">
                03. System & Context Prefix Caching
              </div>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Account for hits, cold misses, Anthropic 5m write premiums, Google context storage
                fees, provider minimum prefix gates, and automatic break-even protection.
              </p>
            </div>

            <div className="p-6 border border-slate-200 rounded-xl bg-slate-50/50">
              <div className="font-display text-base font-semibold text-slate-900">
                04. Asynchronous Batch & Side-by-Side Comparison
              </div>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Offload eligible non-realtime traffic to verified 50% Batch APIs and compare up to
                three models side by side across token rates, context limits, and evidence rigor.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Transparency & Privacy Sections */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
            <p className="text-xs font-semibold tracking-wide text-blue-700">Transparency</p>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Verifiable Math & Explicit Pricing Provenance
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Every receipt exposes an auditable per-workload stage ledger verifying zero
              double-counting, direct links to official provider pricing docs, and provider tier
              step-up exceptions (such as long-prompt thresholds over 100K/200K tokens). Unverified
              and retired models are clearly flagged and never silently recommended.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/models')}
              className="text-sm font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              Inspect Pricing Provenance →
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-4">
            <p className="text-xs font-semibold tracking-wide text-blue-700">Privacy Architecture</p>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Aggregate Token Shapes Only — Zero Raw Prompts
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Financial modeling operates solely on monthly request counts and average token
              estimates. Optional AI architecture briefs transmit summary metadata through server-side
              credentials with stateless retention controls, and every saved receipt supports
              one-click privacy toggling, CSV/JSON export, and deletion.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/privacy')}
              className="text-sm font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              Read Privacy Architecture →
            </button>
          </div>
        </div>
      </section>

      {/* 6. Audited Reference Portfolios */}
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
                    <div className="text-xs text-slate-500">Verified Optimized</div>
                    <div className="font-mono text-base font-semibold text-emerald-700 tabular-nums mt-0.5">
                      {formatUsd(report.verifiedOptimizedMonthly)}/mo
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                  -{report.verifiedSavingsPercent}% ({formatUsd(report.verifiedAnnualSavings)}/yr)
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

      {/* 7. FAQ Section */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="text-center space-y-2">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Frequently Asked Questions
          </h2>
          <p className="text-sm sm:text-base text-slate-600">
            Details on pricing rigor, deterministic math, and workload data handling.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                >
                  <span className="font-display text-sm sm:text-base font-semibold text-slate-900">
                    {item.q}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">{item.a}</div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
