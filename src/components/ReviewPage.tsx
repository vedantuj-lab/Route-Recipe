import { AlertCircle, ArrowLeft, CheckCircle2, Edit3, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { calculatePortfolioOptimization, type PortfolioReport } from '../lib/engine.ts';
import { formatCompactNumber, formatUsd } from '../lib/format.ts';
import { MODEL_CATALOG, MODEL_MAP, PROVIDERS, type ProviderName } from '../lib/models.ts';
import {
  AnalyzeRequestSchema,
  MAX_WORKLOADS,
  WorkloadItemSchema,
  type AnalyzeRequest,
  type LatencyRequirement,
  type QualityRequirement,
  type WorkloadCategory,
  type WorkloadItem,
} from '../lib/schemas.ts';

interface ReviewPageProps {
  draft: AnalyzeRequest;
  onUpdateDraft: (next: AnalyzeRequest) => void;
  onReportGenerated: (report: PortfolioReport) => void;
  onNavigate: (path: string) => void;
}

const CATEGORY_LABELS: Record<WorkloadCategory, string> = {
  support: 'Customer support',
  chat: 'Chat applications',
  classification: 'Classification',
  summarization: 'Summarization',
  content_generation: 'Content generation',
  coding: 'Coding',
  reasoning: 'Reasoning',
  rag: 'RAG',
  agentic: 'Agentic workflows',
  extraction: 'Data extraction',
  other: 'Other',
};

const QUALITY_LABELS: Record<QualityRequirement, string> = {
  frontier: 'Frontier quality',
  balanced: 'Balanced quality',
  cost_efficient: 'Cost efficient',
};

const LATENCY_LABELS: Record<LatencyRequirement, string> = {
  realtime: 'Realtime (<1s)',
  interactive: 'Interactive (1–3s)',
  flexible: 'Flexible (3–30s)',
  batch_async: 'Async Batch (24h)',
};

export function ReviewPage({
  draft,
  onUpdateDraft,
  onReportGenerated,
  onNavigate,
}: ReviewPageProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const validation = useMemo(() => {
    const byWorkload: Record<string, string[]> = {};
    let hasItemError = false;
    for (const w of draft.workloads) {
      const res = WorkloadItemSchema.safeParse(w);
      if (!res.success) {
        hasItemError = true;
        byWorkload[w.id] = res.error.issues.map((i) => i.message);
      }
    }
    const portfolioRes = AnalyzeRequestSchema.safeParse(draft);
    const portfolioIssues = portfolioRes.success
      ? []
      : portfolioRes.error.issues.map((i) => i.message);
    return {
      isValid: !hasItemError && portfolioRes.success,
      byWorkload,
      portfolioIssues,
    };
  }, [draft]);

  const previewReport = useMemo(() => {
    if (!validation.isValid) return null;
    try {
      return calculatePortfolioOptimization(draft, 'review-preview');
    } catch {
      return null;
    }
  }, [draft, validation.isValid]);

  const updateWorkload = (id: string, patch: Partial<WorkloadItem>) => {
    setConfirmed(false);
    onUpdateDraft({
      ...draft,
      workloads: draft.workloads.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    });
  };

  const removeWorkload = (id: string) => {
    if (draft.workloads.length <= 1) return;
    setConfirmed(false);
    onUpdateDraft({
      ...draft,
      workloads: draft.workloads.filter((w) => w.id !== id),
    });
    if (editingId === id) setEditingId(null);
  };

  const handleConfirmAndAnalyze = async () => {
    if (!validation.isValid || !confirmed) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to run cost analysis.');
      }
      onReportGenerated(data.report as PortfolioReport);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/analyze')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 mb-3 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Workload Input
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Review & Confirm Workload Specifications
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1.5 max-w-2xl">
            Verify every extracted or manually entered provider, model ID, token volume, and SLA
            constraint before generating your deterministic optimization results.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/analyze')}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add or Extract More Workloads
          </button>
        </div>
      </div>

      {/* Portfolio Verification Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Organization</div>
          <div className="font-display text-base font-semibold text-slate-900 mt-1 truncate">
            {draft.companyName || 'Untitled Organization'}
          </div>
          <div className="text-xs text-slate-500 capitalize mt-0.5">
            {draft.qualityTolerance} quality ·{' '}
            {draft.allowCrossProvider ? 'Cross-provider' : 'Same-provider'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Staged Workloads</div>
          <div className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
            {draft.workloads.length} / {MAX_WORKLOADS}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">Validated via Zod schemas</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Baseline Run-Rate</div>
          <div className="font-mono text-xl font-bold text-slate-900 tabular-nums mt-1">
            {previewReport ? `${formatUsd(previewReport.baselineMonthly)}/mo` : '—'}
          </div>
          <div className="font-mono text-xs text-slate-500 tabular-nums mt-0.5">
            {previewReport ? `${formatUsd(previewReport.baselineAnnual)}/yr` : 'Fix validation errors'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Validation Status</div>
          {validation.isValid ? (
            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 mt-1.5">
              <CheckCircle2 className="w-4 h-4" />
              All workloads verified
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 mt-1.5">
              <AlertCircle className="w-4 h-4" />
              Action required
            </div>
          )}
          <div className="text-xs text-slate-500 mt-0.5">
            {validation.isValid
              ? 'Ready to compute results'
              : `${validation.portfolioIssues.length} validation issue(s)`}
          </div>
        </div>
      </div>

      {/* Workload Review Cards */}
      <div className="space-y-4">
        {draft.workloads.map((w, idx) => {
          const modelSpec = MODEL_MAP[w.currentModelId];
          const itemIssues = validation.byWorkload[w.id] ?? [];
          const isEditing = editingId === w.id;
          const activeProvider: ProviderName =
            w.currentProvider ?? modelSpec?.provider ?? 'OpenAI';
          const providerModels = MODEL_CATALOG.filter((m) => m.provider === activeProvider);

          return (
            <div
              key={w.id}
              className={`bg-white border rounded-xl p-5 sm:p-6 space-y-4 ${
                itemIssues.length > 0 ? 'border-red-300' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500">
                    Workload {idx + 1} · {CATEGORY_LABELS[w.category]} · {QUALITY_LABELS[w.qualityRequirement]} ·{' '}
                    {LATENCY_LABELS[w.latencyRequirement]}
                  </div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
                    {w.name || 'Untitled Workload'}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditingId(isEditing ? null : w.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {isEditing ? 'Done Editing' : 'Edit Fields'}
                  </button>
                  {draft.workloads.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeWorkload(w.id)}
                      aria-label={`Remove ${w.name}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {itemIssues.length > 0 && (
                <div
                  role="alert"
                  className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 space-y-1"
                >
                  {itemIssues.map((msg, i) => (
                    <div key={i}>• {msg}</div>
                  ))}
                </div>
              )}

              {/* Read-only Summary Grid */}
              {!isEditing ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4 pt-3 border-t border-slate-100 text-xs">
                  <div>
                    <div className="text-slate-500">Provider & Model</div>
                    <div className="font-semibold text-slate-900 mt-0.5">
                      {activeProvider} · {modelSpec?.name ?? w.currentModelId}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Monthly Requests</div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      {formatCompactNumber(w.monthlyRequests)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Avg Tokens (In / Out)</div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      {w.avgInputTokens.toLocaleString()} / {w.avgOutputTokens.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Routing Split</div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      {w.routingEnabled
                        ? `${w.routingSimplePct}/${w.routingMediumPct}/${100 - w.routingSimplePct - w.routingMediumPct}%`
                        : 'Disabled'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Prompt Caching</div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      {w.cacheEligible
                        ? `${w.repeatedInputPct}% prefix · ${w.cacheHitRatePct}% hit`
                        : 'Not eligible'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Async Batch API</div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      {w.batchEligible && w.latencyRequirement !== 'realtime'
                        ? `${w.batchEligiblePct}% batch`
                        : 'Realtime / Sync'}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs">
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Workload Name</label>
                    <input
                      type="text"
                      value={w.name}
                      onChange={(e) => updateWorkload(w.id, { name: e.target.value })}
                      className="w-full px-3 py-2 min-h-[38px] bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Category</label>
                    <select
                      value={w.category}
                      onChange={(e) =>
                        updateWorkload(w.id, { category: e.target.value as WorkloadCategory })
                      }
                      className="w-full px-3 py-2 min-h-[38px] bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                    >
                      {Object.entries(CATEGORY_LABELS).map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Provider</label>
                    <select
                      value={activeProvider}
                      onChange={(e) => {
                        const nextProv = e.target.value as ProviderName;
                        const first = MODEL_CATALOG.find((m) => m.provider === nextProv);
                        updateWorkload(w.id, {
                          currentProvider: nextProv,
                          currentModelId: first?.id ?? w.currentModelId,
                        });
                      }}
                      className="w-full px-3 py-2 min-h-[38px] bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                    >
                      {PROVIDERS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Model</label>
                    <select
                      value={w.currentModelId}
                      onChange={(e) => updateWorkload(w.id, { currentModelId: e.target.value })}
                      className="w-full px-3 py-2 min-h-[38px] bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                    >
                      {providerModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (${m.inputPer1M}/${m.outputPer1M})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Monthly Requests</label>
                    <input
                      type="number"
                      min={0}
                      value={Number.isNaN(w.monthlyRequests) ? '' : w.monthlyRequests}
                      onChange={(e) =>
                        updateWorkload(w.id, { monthlyRequests: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 min-h-[38px] font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Avg Input Tokens</label>
                    <input
                      type="number"
                      min={0}
                      value={Number.isNaN(w.avgInputTokens) ? '' : w.avgInputTokens}
                      onChange={(e) =>
                        updateWorkload(w.id, { avgInputTokens: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 min-h-[38px] font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Avg Output Tokens</label>
                    <input
                      type="number"
                      min={0}
                      value={Number.isNaN(w.avgOutputTokens) ? '' : w.avgOutputTokens}
                      onChange={(e) =>
                        updateWorkload(w.id, { avgOutputTokens: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 min-h-[38px] font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Latency SLA</label>
                    <select
                      value={w.latencyRequirement}
                      onChange={(e) =>
                        updateWorkload(w.id, {
                          latencyRequirement: e.target.value as LatencyRequirement,
                        })
                      }
                      className="w-full px-3 py-2 min-h-[38px] bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                    >
                      {Object.entries(LATENCY_LABELS).map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Confirmation & Run Action Footer */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <label className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer select-none max-w-2xl">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-1 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
          />
          <span>
            I confirm these workload counts, providers, token shapes, and latency requirements are
            accurate and ready for deterministic cost analysis.
          </span>
        </label>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          {submitError && (
            <span role="alert" className="text-xs text-red-700">
              {submitError}
            </span>
          )}
          <button
            type="button"
            disabled={!validation.isValid || !confirmed || submitting}
            onClick={handleConfirmAndAnalyze}
            className="px-6 py-3 min-h-[44px] text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {submitting ? 'Generating Optimization Results...' : 'Confirm & View Results'}
          </button>
        </div>
      </div>
    </div>
  );
}
