import { ArrowUpRight, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatCompactNumber, formatUsd } from '../lib/format.ts';
import {
  MODEL_CATALOG,
  PROVIDERS,
  getCatalogHealthSummary,
  isModelEligibleForRecommendation,
  type EvidenceType,
  type LlmModelSpec,
  type ModelTier,
  type ProviderName,
  type VerificationStatus,
} from '../lib/models.ts';

type SortKey = 'input' | 'output' | 'context';
type StatusFilter = 'all' | 'verified_active' | 'flagged';

const EVIDENCE_LABEL: Record<EvidenceType, string> = {
  verified_benchmark: 'Verified Benchmark',
  provider_claim: 'Published Provider Claim',
  internal_testing: 'Internal Testing',
  unverified_estimate: 'Unverified Estimate',
};

const VERIFICATION_TEXT_CLASS: Record<VerificationStatus, string> = {
  verified: 'text-emerald-700',
  unverified: 'text-amber-700',
  outdated: 'text-amber-700',
  unavailable: 'text-red-700',
};

const CAPABILITY_LABEL: Record<string, string> = {
  reasoning: 'Reasoning',
  coding: 'Coding',
  structured_output: 'Structured JSON',
  tool_calling: 'Tool Calling',
  multimodal: 'Multimodal',
  long_context: 'Long Context',
  prompt_caching: 'Prompt Caching',
  batch_api: 'Batch API',
  open_weights: 'Open Weights',
};

function formatPriceCell(value: number | null): string {
  if (value === null) return '—';
  if (value < 0.05) return formatUsd(value, 4);
  if (value < 0.1) return formatUsd(value, 3);
  return formatUsd(value, 2);
}

export function ModelsPage() {
  const [providerFilter, setProviderFilter] = useState<'All' | ProviderName>('All');
  const [tierFilter, setTierFilter] = useState<'all' | ModelTier>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('input');

  // Side-by-Side Comparison Matrix (2 or 3 models)
  const [modelAId, setModelAId] = useState('openai/gpt-4o');
  const [modelBId, setModelBId] = useState('anthropic/claude-sonnet-5-5');
  const [modelCId, setModelCId] = useState<string>('deepseek/deepseek-flash');
  const [compareInputM, setCompareInputM] = useState(120);
  const [compareOutputM, setCompareOutputM] = useState(25);

  const summary = useMemo(() => getCatalogHealthSummary(), []);

  const filteredModels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MODEL_CATALOG.filter((m) => {
      if (providerFilter !== 'All' && m.provider !== providerFilter) return false;
      if (tierFilter !== 'all' && m.tier !== tierFilter) return false;
      if (statusFilter === 'verified_active' && !isModelEligibleForRecommendation(m)) return false;
      if (statusFilter === 'flagged' && isModelEligibleForRecommendation(m)) return false;
      if (
        q &&
        !`${m.provider} ${m.name} ${m.officialModelId} ${m.bestFor} ${m.verificationStatus}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'input') return a.inputPer1M - b.inputPer1M;
      if (sortBy === 'output') return a.outputPer1M - b.outputPer1M;
      return b.contextWindow - a.contextWindow;
    });
  }, [providerFilter, tierFilter, statusFilter, searchQuery, sortBy]);

  const modelA = MODEL_CATALOG.find((m) => m.id === modelAId) ?? MODEL_CATALOG[0];
  const modelB = MODEL_CATALOG.find((m) => m.id === modelBId) ?? MODEL_CATALOG[1];
  const modelC = modelCId ? MODEL_CATALOG.find((m) => m.id === modelCId) : undefined;

  const comparedModels: LlmModelSpec[] = [modelA, modelB, ...(modelC ? [modelC] : [])];

  const computeMonthlyCost = (m: LlmModelSpec) =>
    compareInputM * m.inputPer1M + compareOutputM * m.outputPer1M;

  const costA = computeMonthlyCost(modelA);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
      {/* Page Title & Verification Governance Summary */}
      <div className="pb-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Multi-Provider LLM Pricing & Verification Catalog
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1.5 max-w-3xl">
            Official model identifiers, verified token pricing, cache write/read rates, batch API
            discounts, and transparent evidence classification across OpenAI, Anthropic, Google,
            Mistral, DeepSeek, and Together AI.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 shrink-0 text-xs">
          <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
            <div className="text-slate-500">Verified Active</div>
            <div className="font-mono text-base font-bold text-emerald-700 tabular-nums mt-0.5">
              {summary.verifiedAvailableCount}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
            <div className="text-slate-500">Unverified</div>
            <div className="font-mono text-base font-bold text-amber-700 tabular-nums mt-0.5">
              {summary.unverifiedCount}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
            <div className="text-slate-500">Outdated</div>
            <div className="font-mono text-base font-bold text-amber-700 tabular-nums mt-0.5">
              {summary.outdatedCount}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5">
            <div className="text-slate-500">Retired / Unavail.</div>
            <div className="font-mono text-base font-bold text-red-700 tabular-nums mt-0.5">
              {summary.unavailableCount}
            </div>
          </div>
        </div>
      </div>

      {/* Side-by-Side Model Comparison Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-slate-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Side-by-Side Model Comparison
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Compare pricing, official model IDs, context limits, capabilities, latency, and
                quality evidence provenance. Models flagged as unverified, outdated, or unavailable
                are excluded from automated recommendations.
              </p>
            </div>
            <div className="font-mono text-xs text-slate-500 shrink-0">
              Audited {summary.lastVerifiedDate}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Baseline Model A
              </label>
              <select
                value={modelAId}
                onChange={(e) => setModelAId(e.target.value)}
                className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
              >
                {MODEL_CATALOG.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.provider} · {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Comparison Model B
              </label>
              <select
                value={modelBId}
                onChange={(e) => setModelBId(e.target.value)}
                className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
              >
                {MODEL_CATALOG.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.provider} · {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Comparison Model C (Optional)
              </label>
              <select
                value={modelCId}
                onChange={(e) => setModelCId(e.target.value)}
                className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
              >
                <option value="">None (2-column view)</option>
                {MODEL_CATALOG.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.provider} · {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Monthly Input (M tokens)
              </label>
              <input
                type="number"
                min={1}
                value={compareInputM}
                onChange={(e) => setCompareInputM(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 min-h-[40px] font-mono text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                Monthly Output (M tokens)
              </label>
              <input
                type="number"
                min={0}
                value={compareOutputM}
                onChange={(e) => setCompareOutputM(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 min-h-[40px] font-mono text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-4 w-48">Comparison Dimension</th>
                {comparedModels.map((m, idx) => (
                  <th key={`${m.id}-${idx}`} className="py-3 px-4 min-w-[220px]">
                    <div className="text-slate-500 font-normal">{m.provider}</div>
                    <div className="font-semibold text-slate-900 text-sm">{m.name}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              <tr>
                <td className="py-3 px-4 font-medium text-slate-600">Official Model ID</td>
                {comparedModels.map((m, idx) => (
                  <td key={idx} className="py-3 px-4 font-mono text-xs text-slate-800">
                    {m.officialModelId}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-600">
                  Verification & Availability
                </td>
                {comparedModels.map((m, idx) => (
                  <td key={idx} className="py-3 px-4">
                    <span
                      className={`font-semibold capitalize ${VERIFICATION_TEXT_CLASS[m.verificationStatus]}`}
                    >
                      {m.verificationStatus}
                    </span>{' '}
                    <span className="text-slate-500">· {m.availability}</span>
                    {!isModelEligibleForRecommendation(m) && (
                      <div className="text-xs text-amber-700 mt-0.5">
                        Excluded from target recommendations
                      </div>
                    )}
                  </td>
                ))}
              </tr>
              <tr className="bg-slate-50/60">
                <td className="py-3 px-4 font-medium text-slate-700">
                  Estimated Spend ({compareInputM}M in / {compareOutputM}M out)
                </td>
                {comparedModels.map((m, idx) => {
                  const cost = computeMonthlyCost(m);
                  const delta = costA - cost;
                  return (
                    <td key={idx} className="py-3 px-4 font-mono tabular-nums">
                      <div className="font-bold text-slate-900">{formatUsd(cost)}/mo</div>
                      {idx > 0 && (
                        <div
                          className={`text-xs mt-0.5 ${
                            delta >= 0 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {delta >= 0
                            ? `Saves ${formatUsd(delta)}/mo vs ${modelA.name}`
                            : `+${formatUsd(Math.abs(delta))}/mo vs ${modelA.name}`}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-600">Input / Output per 1M</td>
                {comparedModels.map((m, idx) => (
                  <td key={idx} className="py-3 px-4 font-mono text-slate-900 tabular-nums">
                    {formatPriceCell(m.inputPer1M)} / {formatPriceCell(m.outputPer1M)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-600">Cached Read / Write per 1M</td>
                {comparedModels.map((m, idx) => (
                  <td key={idx} className="py-3 px-4 font-mono text-slate-700 tabular-nums">
                    Read: {formatPriceCell(m.cachedInputPer1M)} · Write:{' '}
                    {m.cacheWritePer1M !== null
                      ? formatPriceCell(m.cacheWritePer1M)
                      : m.supportsCaching
                        ? 'Auto ($0 write)'
                        : '—'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-600">Batch API Input / Output</td>
                {comparedModels.map((m, idx) => (
                  <td key={idx} className="py-3 px-4 font-mono text-slate-700 tabular-nums">
                    {m.supportsBatch && m.batchInputPer1M !== null && m.batchOutputPer1M !== null
                      ? `${formatPriceCell(m.batchInputPer1M)} / ${formatPriceCell(m.batchOutputPer1M)} (-${Math.round(m.batchDiscountRate * 100)}%)`
                      : 'Standard only'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-600">Context Window</td>
                {comparedModels.map((m, idx) => (
                  <td key={idx} className="py-3 px-4 font-mono text-slate-900 tabular-nums">
                    {formatCompactNumber(m.contextWindow)} tokens
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-600">Supported Capabilities</td>
                {comparedModels.map((m, idx) => (
                  <td key={idx} className="py-3 px-4 text-xs text-slate-700">
                    {m.capabilities.map((c) => CAPABILITY_LABEL[c] ?? c).join(' · ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-600">Task Compatibility</td>
                {comparedModels.map((m, idx) => (
                  <td key={idx} className="py-3 px-4 text-xs text-slate-700 capitalize">
                    {m.supportedTasks.map((t) => t.replace('_', ' ')).join(', ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-600">Latency Evidence</td>
                {comparedModels.map((m, idx) => (
                  <td key={idx} className="py-3 px-4 text-xs text-slate-700 space-y-1">
                    <div className="font-semibold text-slate-900 capitalize">
                      {m.latencyProfile} · {EVIDENCE_LABEL[m.latencyEvidence.evidenceType]}
                    </div>
                    <div className="text-slate-600">{m.latencyEvidence.summary}</div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-600">Quality Evidence</td>
                {comparedModels.map((m, idx) => (
                  <td key={idx} className="py-3 px-4 text-xs text-slate-700 space-y-1">
                    <div className="font-semibold text-slate-900">
                      {EVIDENCE_LABEL[m.qualityEvidence.evidenceType]}
                    </div>
                    <div className="text-slate-600">
                      {m.qualityEvidence.summary} ({m.qualityEvidence.sourceLabel})
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-4 font-medium text-slate-600">Limitations & Source</td>
                {comparedModels.map((m, idx) => (
                  <td key={idx} className="py-3 px-4 text-xs text-slate-600 space-y-1.5">
                    <div>{m.limitations}</div>
                    {m.missingPricingFields.length > 0 && (
                      <div className="text-amber-700">
                        Missing/unconfirmed: {m.missingPricingFields.join('; ')}
                      </div>
                    )}
                    <a
                      href={m.pricingSourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
                    >
                      Official pricing docs
                      <ArrowUpRight className="w-3 h-3" />
                    </a>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['All', ...PROVIDERS] as const).map((prov) => (
            <button
              key={prov}
              type="button"
              onClick={() => setProviderFilter(prov)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                providerFilter === prov
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {prov}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter name, ID, or use case..."
              className="w-full pl-9 pr-3 py-2 min-h-[38px] text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
            />
          </div>

          <select
            aria-label="Filter by verification status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="px-3 py-2 min-h-[38px] text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-700"
          >
            <option value="all">All Statuses ({MODEL_CATALOG.length})</option>
            <option value="verified_active">
              Verified & Available ({summary.verifiedAvailableCount})
            </option>
            <option value="flagged">Unverified / Outdated / Retired</option>
          </select>

          <select
            aria-label="Filter by capability tier"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value as 'all' | ModelTier)}
            className="px-3 py-2 min-h-[38px] text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-700"
          >
            <option value="all">All Tiers</option>
            <option value="flagship">Flagship</option>
            <option value="balanced">Balanced</option>
            <option value="reasoning">Reasoning</option>
            <option value="economy">Economy</option>
          </select>

          <select
            aria-label="Sort models"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="px-3 py-2 min-h-[38px] text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-700"
          >
            <option value="input">Sort: Lowest Input $/1M</option>
            <option value="output">Sort: Lowest Output $/1M</option>
            <option value="context">Sort: Largest Context</option>
          </select>
        </div>
      </div>

      {/* Pricing Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">Provider · Model · Official ID</th>
                <th className="py-3 px-4">Verification · Availability</th>
                <th className="py-3 px-4 text-right">Input / 1M</th>
                <th className="py-3 px-4 text-right">Output / 1M</th>
                <th className="py-3 px-4 text-right">Cached · Write</th>
                <th className="py-3 px-4 text-right">Context</th>
                <th className="py-3 px-4">Batch · Evidence</th>
                <th className="py-3 px-4">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredModels.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No models match your current filter.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setProviderFilter('All');
                        setTierFilter('all');
                        setStatusFilter('all');
                        setSearchQuery('');
                      }}
                      className="text-blue-700 font-medium hover:underline cursor-pointer"
                    >
                      Reset filters
                    </button>
                  </td>
                </tr>
              ) : (
                filteredModels.map((m) => (
                  <tr
                    key={m.id}
                    className={`hover:bg-slate-50/70 ${
                      !isModelEligibleForRecommendation(m) ? 'bg-slate-50/40' : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-semibold text-slate-900">{m.name}</div>
                      <div className="text-xs text-slate-500">
                        {m.provider} · <span className="capitalize">{m.tier}</span>
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                        {m.officialModelId}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs">
                      <div
                        className={`font-semibold capitalize ${VERIFICATION_TEXT_CLASS[m.verificationStatus]}`}
                      >
                        {m.verificationStatus}
                      </div>
                      <div className="text-slate-500 capitalize mt-0.5">{m.availability}</div>
                      <button
                        type="button"
                        onClick={() => setModelBId(m.id)}
                        className="text-blue-700 hover:underline font-medium mt-1 cursor-pointer"
                      >
                        Compare as B
                      </button>
                    </td>
                    <td className="py-3.5 px-4 align-top text-right font-mono text-slate-900 tabular-nums">
                      {formatPriceCell(m.inputPer1M)}
                    </td>
                    <td className="py-3.5 px-4 align-top text-right font-mono text-slate-900 tabular-nums">
                      {formatPriceCell(m.outputPer1M)}
                    </td>
                    <td className="py-3.5 px-4 align-top text-right font-mono text-xs text-slate-600 tabular-nums">
                      <div>Read: {formatPriceCell(m.cachedInputPer1M)}</div>
                      {m.cacheWritePer1M !== null && (
                        <div className="text-slate-500">Write: {formatPriceCell(m.cacheWritePer1M)}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top text-right font-mono text-xs text-slate-600 tabular-nums">
                      {formatCompactNumber(m.contextWindow)}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-slate-700 max-w-xs">
                      <div>
                        {m.supportsBatch && m.batchInputPer1M !== null
                          ? `Batch: ${formatPriceCell(m.batchInputPer1M)}/${formatPriceCell(m.batchOutputPer1M)}`
                          : 'No batch discount'}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {EVIDENCE_LABEL[m.qualityEvidence.evidenceType]}
                      </div>
                      {m.missingPricingFields.length > 0 && (
                        <div className="text-amber-700 mt-0.5">
                          Missing: {m.missingPricingFields.length} subfield
                          {m.missingPricingFields.length > 1 ? 's' : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs">
                      <a
                        href={m.pricingSourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
                      >
                        Docs
                        <ArrowUpRight className="w-3 h-3" />
                      </a>
                      <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                        {m.lastVerifiedDate}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
