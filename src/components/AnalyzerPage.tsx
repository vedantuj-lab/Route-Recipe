import { AlertCircle, CheckCircle2, Copy, HelpCircle, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  COMMITMENT_DISCOUNT_LABEL,
  DEFAULT_SIMULATOR_CONTROLS,
  ILLUSTRATIVE_COMMITMENT_DISCOUNT_PCT,
  PRESET_PORTFOLIOS,
  calculatePortfolioOptimization,
  type PortfolioReport,
} from '../lib/engine.ts';
import { formatCompactNumber, formatUsd } from '../lib/format.ts';
import {
  MODEL_CATALOG,
  MODEL_MAP,
  PROVIDERS,
  isModelEligibleForRecommendation,
  type ProviderName,
} from '../lib/models.ts';
import {
  AnalyzeRequestSchema,
  MAX_WORKLOADS,
  WorkloadItemSchema,
  type AnalyzeRequest,
  type ExtractedWorkloadDraft,
  type IntakeExtractionResult,
  type LatencyRequirement,
  type QualityRequirement,
  type QualityTolerance,
  type WorkloadCategory,
  type WorkloadConstraint,
  type WorkloadItem,
} from '../lib/schemas.ts';

interface AnalyzerPageProps {
  draft: AnalyzeRequest;
  onUpdateDraft: (next: AnalyzeRequest) => void;
  onReportGenerated: (report: PortfolioReport) => void;
  onNavigate?: (path: string) => void;
}

const CATEGORIES: Array<{ value: WorkloadCategory; label: string }> = [
  { value: 'support', label: 'Customer support' },
  { value: 'chat', label: 'Chat applications' },
  { value: 'classification', label: 'Classification' },
  { value: 'summarization', label: 'Summarization' },
  { value: 'content_generation', label: 'Content generation' },
  { value: 'coding', label: 'Coding' },
  { value: 'reasoning', label: 'Reasoning' },
  { value: 'rag', label: 'RAG' },
  { value: 'agentic', label: 'Agentic workflows' },
  { value: 'extraction', label: 'Data extraction' },
  { value: 'other', label: 'Other' },
];

const QUALITY_OPTIONS: Array<{ value: QualityRequirement; label: string; hint: string }> = [
  { value: 'frontier', label: 'Frontier quality', hint: 'Minimal accuracy compromise' },
  { value: 'balanced', label: 'Balanced quality', hint: 'Best quality-to-cost ratio' },
  { value: 'cost_efficient', label: 'Cost efficient', hint: 'Prioritize unit-cost reduction' },
];

const CONSTRAINT_OPTIONS: Array<{ value: WorkloadConstraint; label: string }> = [
  { value: 'low_latency', label: 'Low latency' },
  { value: 'high_accuracy', label: 'High accuracy' },
  { value: 'complex_reasoning', label: 'Complex reasoning' },
  { value: 'structured_output', label: 'Structured output' },
  { value: 'long_context', label: 'Long context' },
  { value: 'async_processing', label: 'Asynchronous processing' },
];

const LATENCY_OPTIONS: Array<{ value: LatencyRequirement; label: string }> = [
  { value: 'realtime', label: 'Realtime (<1s TTFT)' },
  { value: 'interactive', label: 'Interactive (1–3s)' },
  { value: 'flexible', label: 'Flexible (3–30s)' },
  { value: 'batch_async', label: 'Asynchronous (Batch 24h)' },
];

const INTAKE_EXAMPLE =
  'We use GPT-4o for 40,000 customer support conversations per month. Each request uses around 2,000 input tokens and 500 output tokens.';

function InfoTip({ text }: { text: string }) {
  return (
    <span title={text} aria-label={text} className="inline-flex items-center text-slate-400 hover:text-slate-600 cursor-help ml-1 align-middle">
      <HelpCircle className="w-3.5 h-3.5" />
    </span>
  );
}

export function AnalyzerPage({
  draft,
  onUpdateDraft,
  onReportGenerated,
  onNavigate,
}: AnalyzerPageProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string>(draft.workloads[0]?.id ?? '');
  const [analysisConfirmed, setAnalysisConfirmed] = useState(false);

  // Natural-Language Intake & Review State
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [intakeText, setIntakeText] = useState('');
  const [intakeProvider, setIntakeProvider] = useState<'auto' | 'openai' | 'gemini'>('auto');
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [intakeMeta, setIntakeMeta] = useState<{
    providerUsed: string;
    modelUsed: string;
    extractionNotes: string;
    clarificationQuestions: string[];
    companyName: string | null;
  } | null>(null);
  const [reviewedExtracts, setReviewedExtracts] = useState<ExtractedWorkloadDraft[]>([]);
  const [intakeMergeMode, setIntakeMergeMode] = useState<'replace' | 'append'>('append');

  // Per-workload & portfolio Zod validation
  const validationState = useMemo(() => {
    const workloadErrors: Record<string, string[]> = {};
    let hasInvalid = false;

    for (const w of draft.workloads) {
      const res = WorkloadItemSchema.safeParse(w);
      if (!res.success) {
        hasInvalid = true;
        workloadErrors[w.id] = res.error.issues.map((iss) => iss.message);
      }
    }

    const portfolioRes = AnalyzeRequestSchema.safeParse(draft);
    const portfolioErrors = portfolioRes.success
      ? []
      : portfolioRes.error.issues.map((iss) => iss.message);

    return {
      isValid: !hasInvalid && portfolioRes.success,
      workloadErrors,
      portfolioErrors,
    };
  }, [draft]);

  // Real-time deterministic preview (only computes for valid model IDs, safely guarded)
  const livePreview = useMemo(() => {
    try {
      return calculatePortfolioOptimization(draft, 'live-draft');
    } catch {
      return null;
    }
  }, [draft]);

  const touchDraft = (next: AnalyzeRequest) => {
    setAnalysisConfirmed(false);
    onUpdateDraft(next);
  };

  const updateWorkload = (id: string, patch: Partial<WorkloadItem>) => {
    touchDraft({
      ...draft,
      workloads: draft.workloads.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    });
  };

  const addWorkload = () => {
    if (draft.workloads.length >= MAX_WORKLOADS) return;
    const newId = `wk-${Date.now().toString(36)}`;
    const nextWorkload: WorkloadItem = {
      id: newId,
      name: `Workload ${draft.workloads.length + 1}`,
      category: 'rag',
      currentProvider: 'OpenAI',
      currentModelId: 'openai/gpt-4o',
      monthlyRequests: 250_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 450,
      qualityRequirement: 'balanced',
      constraints: [],
      latencyRequirement: 'interactive',
      routingEnabled: true,
      routingSimplePct: 55,
      routingMediumPct: 25,
      cacheEligible: true,
      repeatedInputPct: 55,
      cacheHitRatePct: 70,
      batchEligible: false,
      batchEligiblePct: 0,
      commitmentDiscountPct: 0,
      notes: '',
    };
    touchDraft({
      ...draft,
      workloads: [...draft.workloads, nextWorkload],
    });
    setExpandedId(newId);
  };

  const duplicateWorkload = (w: WorkloadItem) => {
    if (draft.workloads.length >= MAX_WORKLOADS) return;
    const newId = `wk-${Date.now().toString(36)}`;
    const copy: WorkloadItem = {
      ...w,
      id: newId,
      name: `${w.name} (Copy)`,
    };
    touchDraft({
      ...draft,
      workloads: [...draft.workloads, copy],
    });
    setExpandedId(newId);
  };

  const removeWorkload = (id: string) => {
    if (draft.workloads.length <= 1) return;
    const remaining = draft.workloads.filter((w) => w.id !== id);
    touchDraft({
      ...draft,
      workloads: remaining,
    });
    if (expandedId === id && remaining[0]) {
      setExpandedId(remaining[0].id);
    }
  };

  const toggleConstraint = (w: WorkloadItem, constraint: WorkloadConstraint) => {
    const exists = w.constraints.includes(constraint);
    const next = exists
      ? w.constraints.filter((c) => c !== constraint)
      : [...w.constraints, constraint];
    const patch: Partial<WorkloadItem> = { constraints: next };
    if (!exists && constraint === 'async_processing' && !w.batchEligible) {
      patch.batchEligible = true;
      patch.batchEligiblePct = 50;
      patch.latencyRequirement = 'batch_async';
    }
    updateWorkload(w.id, patch);
  };

  const handleRunIntake = async () => {
    setIntakeError(null);
    setIntakeLoading(true);
    try {
      const response = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: intakeText,
          companyName: draft.companyName,
          preferredAiProvider: intakeProvider,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Natural-language intake extraction failed.');
      }
      const extraction = data.extraction as IntakeExtractionResult;
      setIntakeMeta({
        providerUsed: data.providerUsed,
        modelUsed: data.modelUsed,
        extractionNotes: extraction.extractionNotes,
        clarificationQuestions: extraction.clarificationQuestions,
        companyName: extraction.companyName,
      });
      setReviewedExtracts(extraction.workloads);
    } catch (err: unknown) {
      setIntakeError(err instanceof Error ? err.message : 'Unable to extract workloads.');
    } finally {
      setIntakeLoading(false);
    }
  };

  const updateReviewedExtract = (index: number, patch: Partial<ExtractedWorkloadDraft>) => {
    setReviewedExtracts((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const removeReviewedExtract = (index: number) => {
    setReviewedExtracts((prev) => prev.filter((_, i) => i !== index));
  };

  // Check whether all reviewed extracted workloads have complete required info
  const extractReviewStatus = useMemo(() => {
    const missingByIndex = reviewedExtracts.map((w) => {
      const missing: string[] = [];
      if (!w.name.trim()) missing.push('Workload name');
      if (!w.provider) missing.push('Provider');
      if (!w.currentModelId || !MODEL_MAP[w.currentModelId]) missing.push('Model');
      if (!w.category) missing.push('Category');
      if (!w.monthlyRequests || w.monthlyRequests < 1) missing.push('Monthly requests');
      if (!w.avgInputTokens || w.avgInputTokens < 1) missing.push('Avg input tokens');
      if (!w.avgOutputTokens || w.avgOutputTokens < 1) missing.push('Avg output tokens');
      return missing;
    });

    const totalMissing = missingByIndex.reduce((acc, m) => acc + m.length, 0);
    const resultingCount =
      intakeMergeMode === 'replace'
        ? reviewedExtracts.length
        : draft.workloads.length + reviewedExtracts.length;
    const exceedsMax = resultingCount > MAX_WORKLOADS;

    return {
      missingByIndex,
      canConfirm: reviewedExtracts.length > 0 && totalMissing === 0 && !exceedsMax,
      exceedsMax,
      resultingCount,
    };
  }, [reviewedExtracts, intakeMergeMode, draft.workloads.length]);

  const handleConfirmExtracts = () => {
    if (!extractReviewStatus.canConfirm) return;

    const converted: WorkloadItem[] = reviewedExtracts.map((w, idx) => {
      const modelId = w.currentModelId!;
      const modelSpec = MODEL_MAP[modelId];
      const isAsync = w.batchEligible ?? w.constraints.includes('async_processing');
      return {
        id: `wk-intake-${Date.now().toString(36)}-${idx}`,
        name: w.name.trim(),
        category: w.category ?? 'other',
        currentProvider: w.provider ?? modelSpec.provider,
        currentModelId: modelId,
        monthlyRequests: Math.round(w.monthlyRequests!),
        avgInputTokens: Math.round(w.avgInputTokens!),
        avgOutputTokens: Math.round(w.avgOutputTokens!),
        qualityRequirement: w.qualityRequirement ?? 'balanced',
        constraints: w.constraints ?? [],
        latencyRequirement: w.latencyRequirement ?? (isAsync ? 'batch_async' : 'interactive'),
        routingEnabled: true,
        routingSimplePct: 55,
        routingMediumPct: 25,
        cacheEligible: w.cacheEligible ?? true,
        repeatedInputPct: w.repeatedInputPct ?? 50,
        cacheHitRatePct: 70,
        batchEligible: isAsync,
        batchEligiblePct: isAsync ? (w.batchEligiblePct ?? 50) : 0,
        commitmentDiscountPct: 0,
        notes: w.notes ?? '',
      };
    });

    const nextWorkloads =
      intakeMergeMode === 'replace' ? converted : [...draft.workloads, ...converted];

    touchDraft({
      ...draft,
      companyName: intakeMeta?.companyName || draft.companyName,
      workloads: nextWorkloads.slice(0, MAX_WORKLOADS),
    });
    setExpandedId(converted[0]?.id ?? '');
    setReviewedExtracts([]);
    setIntakeMeta(null);
    setIntakeOpen(false);
    setAnalysisConfirmed(true);
  };

  const handleGenerateReport = async () => {
    if (!validationState.isValid || !analysisConfirmed) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate optimization report.');
      }
      onReportGenerated(data.report as PortfolioReport);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Page Header & Presets */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            LLM Spend Intake & Optimization Workbench
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1.5 max-w-2xl">
            Add up to {MAX_WORKLOADS} production workloads manually or extract them from natural
            language, review every field, and confirm before running cost optimization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">Load preset:</span>
          {PRESET_PORTFOLIOS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                touchDraft(preset.request);
                setExpandedId(preset.request.workloads[0]?.id ?? '');
              }}
              className="px-3 py-1.5 min-h-[36px] text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Natural-Language Intake & Extraction Review Workspace */}
      <div className="mt-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              AI-Assisted Natural-Language Intake
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Describe your endpoints in plain English. Missing numbers or ambiguous models are
              flagged for your review—never invented.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIntakeOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {intakeOpen ? 'Hide Intake Assistant' : 'Extract from Plain English'}
          </button>
        </div>

        {intakeOpen && (
          <div className="mt-4 pt-4 border-t border-slate-100 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="nl-intake-input" className="text-xs font-medium text-slate-700">
                Workload Description
              </label>
              <button
                type="button"
                onClick={() => setIntakeText(INTAKE_EXAMPLE)}
                className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
              >
                Use Example Prompt
              </button>
            </div>

            <textarea
              id="nl-intake-input"
              rows={3}
              value={intakeText}
              onChange={(e) => setIntakeText(e.target.value)}
              placeholder={INTAKE_EXAMPLE}
              className="w-full p-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span>AI Extractor:</span>
                <select
                  aria-label="Select intake AI provider"
                  value={intakeProvider}
                  onChange={(e) =>
                    setIntakeProvider(e.target.value as 'auto' | 'openai' | 'gemini')
                  }
                  className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
                >
                  <option value="auto">Auto (OpenAI or Gemini)</option>
                  <option value="openai">OpenAI (gpt-4o-mini)</option>
                  <option value="gemini">Gemini (gemini-helium)</option>
                </select>
              </div>

              <button
                type="button"
                disabled={intakeLoading || intakeText.trim().length < 15}
                onClick={handleRunIntake}
                className="px-4 py-2 min-h-[38px] text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {intakeLoading ? 'Extracting Workloads...' : 'Extract Workloads'}
              </button>
            </div>

            {intakeError && (
              <div
                role="alert"
                className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{intakeError}</span>
              </div>
            )}

            {/* Extraction Review & Confirmation Panel */}
            {reviewedExtracts.length > 0 && intakeMeta && (
              <div className="p-4 sm:p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      Review & Confirm Extracted Workloads ({reviewedExtracts.length})
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Extracted via {intakeMeta.providerUsed} ({intakeMeta.modelUsed}) ·{' '}
                      {intakeMeta.extractionNotes}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg text-xs">
                    <button
                      type="button"
                      onClick={() => setIntakeMergeMode('append')}
                      className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                        intakeMergeMode === 'append'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Append to Stack
                    </button>
                    <button
                      type="button"
                      onClick={() => setIntakeMergeMode('replace')}
                      className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                        intakeMergeMode === 'replace'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Replace Stack
                    </button>
                  </div>
                </div>

                {intakeMeta.clarificationQuestions.length > 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-1">
                    <div className="font-semibold">
                      Clarifications identified during extraction:
                    </div>
                    <ul className="list-disc pl-5 space-y-0.5">
                      {intakeMeta.clarificationQuestions.map((q, idx) => (
                        <li key={idx}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-4">
                  {reviewedExtracts.map((item, idx) => {
                    const missing = extractReviewStatus.missingByIndex[idx] ?? [];
                    const availableModels = item.provider
                      ? MODEL_CATALOG.filter((m) => m.provider === item.provider)
                      : MODEL_CATALOG;

                    return (
                      <div
                        key={idx}
                        className="bg-white border border-slate-200 rounded-lg p-4 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="text-xs font-semibold text-slate-900">
                            Extracted Workload {idx + 1}
                            {missing.length > 0 ? (
                              <span className="ml-2 text-amber-700 font-normal">
                                · Missing: {missing.join(', ')}
                              </span>
                            ) : (
                              <span className="ml-2 text-emerald-700 font-normal">
                                · Complete
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeReviewedExtract(idx)}
                            className="text-xs text-slate-500 hover:text-red-700 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <label className="block font-medium text-slate-600 mb-1">
                              Workload Name *
                            </label>
                            <input
                              type="text"
                              value={item.name}
                              onChange={(e) => updateReviewedExtract(idx, { name: e.target.value })}
                              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-md text-slate-900"
                            />
                          </div>

                          <div>
                            <label className="block font-medium text-slate-600 mb-1">
                              Category *
                            </label>
                            <select
                              value={item.category ?? ''}
                              onChange={(e) =>
                                updateReviewedExtract(idx, {
                                  category: (e.target.value || null) as WorkloadCategory | null,
                                })
                              }
                              className={`w-full px-2.5 py-2 bg-slate-50 border rounded-md text-slate-900 ${
                                !item.category ? 'border-amber-400' : 'border-slate-200'
                              }`}
                            >
                              <option value="">Select category...</option>
                              {CATEGORIES.map((c) => (
                                <option key={c.value} value={c.value}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block font-medium text-slate-600 mb-1">
                              Provider *
                            </label>
                            <select
                              value={item.provider ?? ''}
                              onChange={(e) => {
                                const nextProv = (e.target.value || null) as ProviderName | null;
                                const currentSpec = item.currentModelId
                                  ? MODEL_MAP[item.currentModelId]
                                  : undefined;
                                updateReviewedExtract(idx, {
                                  provider: nextProv,
                                  currentModelId:
                                    currentSpec && currentSpec.provider === nextProv
                                      ? currentSpec.id
                                      : null,
                                });
                              }}
                              className={`w-full px-2.5 py-2 bg-slate-50 border rounded-md text-slate-900 ${
                                !item.provider ? 'border-amber-400' : 'border-slate-200'
                              }`}
                            >
                              <option value="">Select provider...</option>
                              {PROVIDERS.map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block font-medium text-slate-600 mb-1">
                              Model *
                            </label>
                            <select
                              value={item.currentModelId ?? ''}
                              onChange={(e) => {
                                const mId = e.target.value || null;
                                const mSpec = mId ? MODEL_MAP[mId] : undefined;
                                updateReviewedExtract(idx, {
                                  currentModelId: mId,
                                  provider: mSpec ? mSpec.provider : item.provider,
                                });
                              }}
                              className={`w-full px-2.5 py-2 bg-slate-50 border rounded-md text-slate-900 ${
                                !item.currentModelId ? 'border-amber-400' : 'border-slate-200'
                              }`}
                            >
                              <option value="">Select exact model...</option>
                              {availableModels.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {m.provider} · {m.name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block font-medium text-slate-600 mb-1">
                              Monthly Requests *
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={item.monthlyRequests ?? ''}
                              placeholder="Missing — enter count"
                              onChange={(e) =>
                                updateReviewedExtract(idx, {
                                  monthlyRequests: e.target.value ? Number(e.target.value) : null,
                                })
                              }
                              className={`w-full px-2.5 py-2 font-mono bg-slate-50 border rounded-md text-slate-900 ${
                                !item.monthlyRequests ? 'border-amber-400' : 'border-slate-200'
                              }`}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block font-medium text-slate-600 mb-1">
                                Input Tokens *
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={item.avgInputTokens ?? ''}
                                placeholder="Missing"
                                onChange={(e) =>
                                  updateReviewedExtract(idx, {
                                    avgInputTokens: e.target.value ? Number(e.target.value) : null,
                                  })
                                }
                                className={`w-full px-2 py-2 font-mono bg-slate-50 border rounded-md text-slate-900 ${
                                  !item.avgInputTokens ? 'border-amber-400' : 'border-slate-200'
                                }`}
                              />
                            </div>
                            <div>
                              <label className="block font-medium text-slate-600 mb-1">
                                Output Tokens *
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={item.avgOutputTokens ?? ''}
                                placeholder="Missing"
                                onChange={(e) =>
                                  updateReviewedExtract(idx, {
                                    avgOutputTokens: e.target.value ? Number(e.target.value) : null,
                                  })
                                }
                                className={`w-full px-2 py-2 font-mono bg-slate-50 border rounded-md text-slate-900 ${
                                  !item.avgOutputTokens ? 'border-amber-400' : 'border-slate-200'
                                }`}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {extractReviewStatus.exceedsMax && (
                  <div className="text-xs text-red-700">
                    Adding these workloads would total {extractReviewStatus.resultingCount}, which
                    exceeds the maximum limit of {MAX_WORKLOADS}. Switch to Replace Stack or remove
                    items.
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReviewedExtracts([]);
                      setIntakeMeta(null);
                    }}
                    className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Discard Extraction
                  </button>
                  <button
                    type="button"
                    disabled={!extractReviewStatus.canConfirm}
                    onClick={handleConfirmExtracts}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirm Extracted Workloads
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main 12-Col Grid: Left Manual Workloads Editor + Right Sticky Live Receipt */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Global Portfolio Policy */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
              Portfolio Policy
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="company-name-input"
                  className="block text-xs font-medium text-slate-600 mb-1.5"
                >
                  Organization / Project Name
                </label>
                <input
                  id="company-name-input"
                  type="text"
                  value={draft.companyName}
                  onChange={(e) => touchDraft({ ...draft, companyName: e.target.value })}
                  placeholder="e.g., Acme AI Platform"
                  className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 mb-1.5">
                  Portfolio Quality Default
                  <InfoTip text="Default quality policy when workloads specify Balanced quality." />
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['strict', 'balanced', 'aggressive'] as QualityTolerance[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => touchDraft({ ...draft, qualityTolerance: mode })}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap ${
                        draft.qualityTolerance === mode
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-600 mb-1.5">
                  Provider Routing Scope
                  <InfoTip text="Allow cross-provider recommendations (e.g., OpenAI to Google/DeepSeek) or stay within the same provider." />
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => touchDraft({ ...draft, allowCrossProvider: true })}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      draft.allowCrossProvider
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Cross-Provider
                  </button>
                  <button
                    type="button"
                    onClick={() => touchDraft({ ...draft, allowCrossProvider: false })}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      !draft.allowCrossProvider
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Same Provider
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Workloads Stack Summary & Editor */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Configured Workloads ({draft.workloads.length} / {MAX_WORKLOADS})
                </h2>
              </div>
              <button
                type="button"
                disabled={draft.workloads.length >= MAX_WORKLOADS}
                onClick={addWorkload}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {draft.workloads.length >= MAX_WORKLOADS ? 'Max 12 Reached' : 'Add Workload'}
              </button>
            </div>

            {draft.workloads.map((w, index) => {
              const calc = livePreview?.workloads[index];
              const isExpanded = expandedId === w.id;
              const itemErrors = validationState.workloadErrors[w.id] ?? [];
              const activeProvider: ProviderName =
                w.currentProvider ?? MODEL_MAP[w.currentModelId]?.provider ?? 'OpenAI';
              const providerModels = MODEL_CATALOG.filter((m) => m.provider === activeProvider);

              return (
                <div
                  key={w.id}
                  className={`bg-white border rounded-xl overflow-hidden ${
                    itemErrors.length > 0 ? 'border-red-300' : 'border-slate-200'
                  }`}
                >
                  {/* Workload Summary Row */}
                  <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 bg-white">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? '' : w.id)}
                      className="text-left flex-1 min-w-[200px] cursor-pointer"
                    >
                      <div className="text-xs text-slate-500">
                        Workload {index + 1} · {activeProvider} ·{' '}
                        {MODEL_MAP[w.currentModelId]?.name ?? w.currentModelId} ·{' '}
                        {formatCompactNumber(w.monthlyRequests)} req/mo
                      </div>
                      <div className="font-display text-base font-semibold text-slate-900 mt-0.5">
                        {w.name || 'Untitled Workload'}
                      </div>
                      {itemErrors.length > 0 && (
                        <div className="text-xs text-red-700 mt-1">
                          {itemErrors[0]}
                        </div>
                      )}
                    </button>

                    <div className="flex items-center gap-5">
                      {calc && itemErrors.length === 0 && (
                        <div className="text-right">
                          <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {formatUsd(calc.baselineMonthly)} →{' '}
                            <span className="text-emerald-700">
                              {formatUsd(calc.optimizedMonthly)}
                            </span>
                          </div>
                          <div className="font-mono text-xs text-emerald-700 tabular-nums">
                            -{calc.savingsPercent}% ({formatUsd(calc.totalMonthlySavings)}/mo saved)
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={draft.workloads.length >= MAX_WORKLOADS}
                          onClick={() => duplicateWorkload(w)}
                          title="Duplicate workload"
                          aria-label={`Duplicate ${w.name}`}
                          className="p-2 min-w-[36px] min-h-[36px] text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-40 rounded-lg transition-colors cursor-pointer"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        {draft.workloads.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeWorkload(w.id)}
                            title="Remove workload"
                            aria-label={`Remove ${w.name}`}
                            className="p-2 min-w-[36px] min-h-[36px] text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Manual Editor */}
                  {isExpanded && (
                    <div className="px-5 pb-6 pt-4 border-t border-slate-100 space-y-6">
                      {itemErrors.length > 0 && (
                        <div
                          role="alert"
                          className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 space-y-1"
                        >
                          {itemErrors.map((err, i) => (
                            <div key={i}>{err}</div>
                          ))}
                        </div>
                      )}

                      {calc?.modelRecommendations.baselineModelWarning && (
                        <div
                          role="status"
                          className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900"
                        >
                          {calc.modelRecommendations.baselineModelWarning}
                        </div>
                      )}

                      {/* Identity, Category, Provider, Model */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1.5">
                            Workload Name
                          </label>
                          <input
                            type="text"
                            value={w.name}
                            onChange={(e) => updateWorkload(w.id, { name: e.target.value })}
                            className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1.5">
                            Workload Category
                          </label>
                          <select
                            value={w.category}
                            onChange={(e) =>
                              updateWorkload(w.id, {
                                category: e.target.value as WorkloadCategory,
                              })
                            }
                            className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                          >
                            {CATEGORIES.map((c) => (
                              <option key={c.value} value={c.value}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1.5">
                            Current Provider
                          </label>
                          <select
                            value={activeProvider}
                            onChange={(e) => {
                              const nextProv = e.target.value as ProviderName;
                              const firstModel = MODEL_CATALOG.find((m) => m.provider === nextProv);
                              updateWorkload(w.id, {
                                currentProvider: nextProv,
                                currentModelId: firstModel?.id ?? w.currentModelId,
                              });
                            }}
                            className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                          >
                            {PROVIDERS.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1.5">
                            Current Model
                          </label>
                          <select
                            value={w.currentModelId}
                            onChange={(e) =>
                              updateWorkload(w.id, { currentModelId: e.target.value })
                            }
                            className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                          >
                            {providerModels.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name} (${m.inputPer1M}/${m.outputPer1M} per 1M)
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Volume & Token Shape */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1.5">
                            Monthly Requests
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            value={Number.isNaN(w.monthlyRequests) ? '' : w.monthlyRequests}
                            onChange={(e) =>
                              updateWorkload(w.id, {
                                monthlyRequests: Number(e.target.value),
                              })
                            }
                            className="w-full px-3 py-2 min-h-[40px] font-mono text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:border-blue-700"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1.5">
                            Average Input Tokens
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={100}
                            value={Number.isNaN(w.avgInputTokens) ? '' : w.avgInputTokens}
                            onChange={(e) =>
                              updateWorkload(w.id, {
                                avgInputTokens: Number(e.target.value),
                              })
                            }
                            className="w-full px-3 py-2 min-h-[40px] font-mono text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:border-blue-700"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1.5">
                            Average Output Tokens
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={50}
                            value={Number.isNaN(w.avgOutputTokens) ? '' : w.avgOutputTokens}
                            onChange={(e) =>
                              updateWorkload(w.id, {
                                avgOutputTokens: Number(e.target.value),
                              })
                            }
                            className="w-full px-3 py-2 min-h-[40px] font-mono text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:border-blue-700"
                          />
                        </div>
                      </div>

                      {/* Quality Requirement, Latency Requirement, Target Override */}
                      <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1.5">
                            Quality Requirement
                            <InfoTip text="Controls how aggressively RouteReceipt recommends smaller or cross-provider models." />
                          </label>
                          <select
                            value={w.qualityRequirement}
                            onChange={(e) =>
                              updateWorkload(w.id, {
                                qualityRequirement: e.target.value as QualityRequirement,
                              })
                            }
                            className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                          >
                            {QUALITY_OPTIONS.map((q) => (
                              <option key={q.value} value={q.value}>
                                {q.label} — {q.hint}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1.5">
                            Latency Requirement
                            <InfoTip text="Realtime workloads avoid deliberate reasoning models and disqualify async batching." />
                          </label>
                          <select
                            value={w.latencyRequirement}
                            onChange={(e) => {
                              const nextLat = e.target.value as LatencyRequirement;
                              updateWorkload(w.id, {
                                latencyRequirement: nextLat,
                                ...(nextLat === 'realtime'
                                  ? { batchEligible: false, batchEligiblePct: 0 }
                                  : {}),
                              });
                            }}
                            className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                          >
                            {LATENCY_OPTIONS.map((l) => (
                              <option key={l.value} value={l.value}>
                                {l.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-600 mb-1.5">
                            Target Primary Model (Verified Active Only)
                          </label>
                          <select
                            value={w.targetModelId ?? ''}
                            onChange={(e) =>
                              updateWorkload(w.id, {
                                targetModelId: e.target.value ? e.target.value : undefined,
                              })
                            }
                            className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                          >
                            <option value="">
                              Auto-recommended ({calc?.recommendedModel.provider}{' '}
                              {calc?.recommendedModel.name})
                            </option>
                            {PROVIDERS.map((provider) => {
                              const verifiedProviderModels = MODEL_CATALOG.filter(
                                (m) =>
                                  m.provider === provider && isModelEligibleForRecommendation(m),
                              );
                              if (verifiedProviderModels.length === 0) return null;
                              return (
                                <optgroup key={provider} label={`${provider} (Verified Active)`}>
                                  {verifiedProviderModels.map((m) => (
                                    <option key={m.id} value={m.id}>
                                      {m.name} (${m.inputPer1M}/${m.outputPer1M} per 1M)
                                    </option>
                                  ))}
                                </optgroup>
                              );
                            })}
                          </select>
                        </div>
                      </div>

                      {/* Live 3-Tier Verified Recommendations Strip */}
                      {calc && (
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800">
                              Verified Recommendations ({calc.modelRecommendations.candidatePoolCount}{' '}
                              suitable models evaluated ·{' '}
                              {calc.modelRecommendations.excludedUnverifiedOrUnavailableCount}{' '}
                              unverified/retired excluded)
                            </span>
                            {w.targetModelId && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateWorkload(w.id, { targetModelId: undefined })
                                }
                                className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                              >
                                Reset to auto
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            {(
                              [
                                calc.modelRecommendations.bestQuality,
                                calc.modelRecommendations.bestBalance,
                                calc.modelRecommendations.lowestSuitableCost,
                              ] as const
                            ).map((rec) => {
                              const isSelected = calc.recommendedModel.id === rec.model.id;
                              return (
                                <div
                                  key={rec.category}
                                  className={`p-3 bg-white border rounded-lg flex flex-col justify-between gap-2 ${
                                    isSelected ? 'border-blue-700' : 'border-slate-200'
                                  }`}
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[11px] font-bold tracking-wide text-blue-700">
                                        {rec.category}
                                      </span>
                                      <span className="font-mono text-[11px] text-slate-500 capitalize">
                                        {rec.confidenceLevel} conf.
                                      </span>
                                    </div>
                                    <div className="font-semibold text-xs text-slate-900 mt-1">
                                      {rec.alternativeModelName}
                                    </div>
                                    <div className="font-mono text-xs text-slate-700 tabular-nums mt-1">
                                      {formatUsd(rec.estimatedMonthlySpend)}/mo{' '}
                                      <span
                                        className={
                                          rec.estimatedMonthlySavings >= 0
                                            ? 'text-emerald-700'
                                            : 'text-amber-700'
                                        }
                                      >
                                        ({rec.estimatedMonthlySavings >= 0 ? '-' : '+'}
                                        {formatUsd(Math.abs(rec.estimatedMonthlySavings))})
                                      </span>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateWorkload(w.id, { targetModelId: rec.model.id })
                                    }
                                    className={`w-full py-1.5 px-2 text-xs font-medium rounded border cursor-pointer transition-colors ${
                                      isSelected
                                        ? 'bg-blue-700 border-blue-700 text-white'
                                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                                    }`}
                                  >
                                    {isSelected ? 'Selected Target' : 'Select This Model'}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Workload Constraints */}
                      <div>
                        <span className="block text-xs font-medium text-slate-600 mb-2">
                          Operational Constraints
                          <InfoTip text="Selected constraints restrict model recommendations (e.g., long context or low latency)." />
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {CONSTRAINT_OPTIONS.map((c) => {
                            const active = w.constraints.includes(c.value);
                            return (
                              <button
                                key={c.value}
                                type="button"
                                onClick={() => toggleConstraint(w, c.value)}
                                className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-blue-50 border-blue-200 text-blue-800'
                                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {c.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Routing, Cache Eligibility, Batch Eligibility */}
                      <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-5">
                        {/* Smart Routing */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-700">
                              Smart Routing
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateWorkload(w.id, { routingEnabled: !w.routingEnabled })
                              }
                              className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer ${
                                w.routingEnabled
                                  ? 'bg-blue-50 border-blue-200 text-blue-800'
                                  : 'bg-white border-slate-200 text-slate-600'
                              }`}
                            >
                              {w.routingEnabled ? 'Enabled' : 'Disabled'}
                            </button>
                          </div>

                          {w.routingEnabled && (
                            <div className="space-y-2">
                              <div>
                                <div className="flex justify-between text-xs text-slate-500">
                                  <span>Simple Tier %</span>
                                  <span className="font-mono tabular-nums">
                                    {w.routingSimplePct}%
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={90}
                                  step={5}
                                  value={w.routingSimplePct}
                                  onChange={(e) => {
                                    const simple = Number(e.target.value);
                                    const medium = Math.min(w.routingMediumPct, 100 - simple);
                                    updateWorkload(w.id, {
                                      routingSimplePct: simple,
                                      routingMediumPct: medium,
                                    });
                                  }}
                                  className="w-full accent-blue-700 cursor-pointer"
                                />
                              </div>
                              <div>
                                <div className="flex justify-between text-xs text-slate-500">
                                  <span>Balanced Tier %</span>
                                  <span className="font-mono tabular-nums">
                                    {w.routingMediumPct}%
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={100 - w.routingSimplePct}
                                  step={5}
                                  value={w.routingMediumPct}
                                  onChange={(e) =>
                                    updateWorkload(w.id, {
                                      routingMediumPct: Number(e.target.value),
                                    })
                                  }
                                  className="w-full accent-blue-700 cursor-pointer"
                                />
                              </div>
                              <div className="flex justify-between text-xs text-slate-600 pt-1 border-t border-slate-100">
                                <span>Primary / Complex Tier % (Total 100%)</span>
                                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                                  {Math.max(0, 100 - w.routingSimplePct - w.routingMediumPct)}%
                                </span>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Cache Eligibility & Repeated Input % */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-700">
                              Cache Eligible
                              <InfoTip text="Enable if your requests share a static system prompt, tools, or RAG context prefix." />
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateWorkload(w.id, { cacheEligible: !w.cacheEligible })
                              }
                              className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer ${
                                w.cacheEligible
                                  ? 'bg-blue-50 border-blue-200 text-blue-800'
                                  : 'bg-white border-slate-200 text-slate-600'
                              }`}
                            >
                              {w.cacheEligible ? 'Eligible' : 'Not Eligible'}
                            </button>
                          </div>

                          <div className={w.cacheEligible ? '' : 'opacity-45 pointer-events-none'}>
                            <div className="flex justify-between text-xs text-slate-500">
                              <span>Repeated Input %</span>
                              <span className="font-mono tabular-nums">
                                {w.repeatedInputPct}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={95}
                              step={5}
                              value={w.repeatedInputPct}
                              onChange={(e) =>
                                updateWorkload(w.id, { repeatedInputPct: Number(e.target.value) })
                              }
                              className="w-full accent-blue-700 cursor-pointer"
                            />
                            <div className="flex justify-between text-xs text-slate-500 mt-1">
                              <span>Expected Cache Hit %</span>
                              <span className="font-mono tabular-nums">{w.cacheHitRatePct}%</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={95}
                              step={5}
                              value={w.cacheHitRatePct}
                              onChange={(e) =>
                                updateWorkload(w.id, { cacheHitRatePct: Number(e.target.value) })
                              }
                              className="w-full accent-blue-700 cursor-pointer"
                            />
                          </div>
                        </div>

                        {/* Batch Eligibility & Commitment */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-700">
                              Batch Eligible
                              <InfoTip text="Non-realtime jobs can run via 24h Batch APIs for a 50% token discount." />
                            </span>
                            <button
                              type="button"
                              disabled={w.latencyRequirement === 'realtime'}
                              onClick={() => {
                                const next = !w.batchEligible;
                                updateWorkload(w.id, {
                                  batchEligible: next,
                                  batchEligiblePct: next ? Math.max(25, w.batchEligiblePct) : 0,
                                });
                              }}
                              className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer disabled:opacity-45 ${
                                w.batchEligible
                                  ? 'bg-blue-50 border-blue-200 text-blue-800'
                                  : 'bg-white border-slate-200 text-slate-600'
                              }`}
                            >
                              {w.batchEligible ? 'Eligible' : 'Realtime Only'}
                            </button>
                          </div>

                          <div className={w.batchEligible ? '' : 'opacity-45 pointer-events-none'}>
                            <div className="flex justify-between text-xs text-slate-500">
                              <span>Async Batch Volume %</span>
                              <span className="font-mono tabular-nums">{w.batchEligiblePct}%</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              value={w.batchEligiblePct}
                              onChange={(e) =>
                                updateWorkload(w.id, { batchEligiblePct: Number(e.target.value) })
                              }
                              className="w-full accent-blue-700 cursor-pointer"
                            />
                          </div>

                          <div>
                            <div className="flex justify-between text-xs text-slate-500">
                              <span>Commitment Discount %</span>
                              <span className="font-mono tabular-nums">
                                {w.commitmentDiscountPct}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={25}
                              step={5}
                              value={w.commitmentDiscountPct}
                              onChange={(e) =>
                                updateWorkload(w.id, {
                                  commitmentDiscountPct: Number(e.target.value),
                                })
                              }
                              className="w-full accent-blue-700 cursor-pointer"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Additional Description */}
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1.5">
                          Additional Description (optional — used for AI Architecture Review)
                        </label>
                        <textarea
                          rows={2}
                          value={w.notes ?? ''}
                          onChange={(e) => updateWorkload(w.id, { notes: e.target.value })}
                          placeholder="e.g., Strict <1.5s TTFT, 1,800-token system prompt + tool definitions"
                          className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Sticky Live Receipt, Interactive Simulator & Confirmation Gate */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="pb-4 border-b border-slate-200">
              <div className="text-xs text-slate-500">{draft.companyName || 'Untitled Audit'}</div>
              <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
                Projected Cost Receipt
              </h2>
            </div>

            {/* Interactive Simulator Lever Switches */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
              <div className="font-semibold text-slate-800">Interactive Lever Simulator</div>
              {(
                [
                  { key: 'enableModelReplacement', label: 'Model Replacement' },
                  { key: 'enableRouting', label: 'Mixed-Model Routing' },
                  { key: 'enableCaching', label: 'Prompt Prefix Caching' },
                  { key: 'enableBatch', label: 'Async Batch Processing' },
                ] as const
              ).map(({ key, label }) => {
                const sim = { ...DEFAULT_SIMULATOR_CONTROLS, ...(draft.simulator ?? {}) };
                const checked = sim[key];
                return (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-2 cursor-pointer select-none"
                  >
                    <span className="text-slate-700">{label}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        touchDraft({
                          ...draft,
                          simulator: { ...sim, [key]: e.target.checked },
                        })
                      }
                      className="rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                    />
                  </label>
                );
              })}
              <label className="flex items-start justify-between gap-2 pt-2 border-t border-slate-200 cursor-pointer select-none">
                <div>
                  <div className="text-slate-800 font-medium">
                    Meterline {ILLUSTRATIVE_COMMITMENT_DISCOUNT_PCT}% Commitment Overlay
                  </div>
                  <div className="text-[11px] text-amber-800">{COMMITMENT_DISCOUNT_LABEL}</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(draft.simulator?.enableCommitmentDiscount)}
                  onChange={(e) => {
                    const sim = { ...DEFAULT_SIMULATOR_CONTROLS, ...(draft.simulator ?? {}) };
                    touchDraft({
                      ...draft,
                      simulator: { ...sim, enableCommitmentDiscount: e.target.checked },
                    });
                  }}
                  className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                />
              </label>
            </div>

            {livePreview && validationState.isValid ? (
              <>
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Current Monthly Baseline</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatUsd(livePreview.baselineMonthly)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-emerald-700">
                    <span>Model replacement</span>
                    <span className="font-mono tabular-nums">
                      -{formatUsd(livePreview.breakdown.replacementSavings)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-emerald-700">
                    <span>Smart routing split</span>
                    <span className="font-mono tabular-nums">
                      -{formatUsd(livePreview.breakdown.routingSavings)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-emerald-700">
                    <span>Prompt prefix caching</span>
                    <span className="font-mono tabular-nums">
                      -{formatUsd(livePreview.breakdown.cachingSavings)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-emerald-700">
                    <span>Async batch processing</span>
                    <span className="font-mono tabular-nums">
                      -{formatUsd(livePreview.breakdown.batchSavings)}
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 space-y-2.5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-medium text-slate-600">
                      Verified Optimized Monthly
                    </span>
                    <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                      {formatUsd(livePreview.verifiedOptimizedMonthly)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-slate-500">Verified Annual Savings</span>
                    <span className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                      {formatUsd(livePreview.verifiedAnnualSavings)}/yr (-
                      {livePreview.verifiedSavingsPercent}%)
                    </span>
                  </div>

                  {livePreview.simulator.enableCommitmentDiscount && (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-1">
                      <div className="flex items-center justify-between font-semibold">
                        <span>With {livePreview.commitmentOverlay.pct}% Meterline Overlay</span>
                        <span className="font-mono tabular-nums">
                          {formatUsd(livePreview.optimizedMonthly)}/mo
                        </span>
                      </div>
                      <div className="text-[11px]">{COMMITMENT_DISCOUNT_LABEL}</div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-1">
                <div className="font-semibold">Fix validation issues to compute receipt:</div>
                {validationState.portfolioErrors.slice(0, 3).map((err, i) => (
                  <div key={i}>• {err}</div>
                ))}
              </div>
            )}

            {/* Explicit Confirmation Gate */}
            <label className="flex items-start gap-2.5 pt-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={analysisConfirmed}
                onChange={(e) => setAnalysisConfirmed(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
              />
              <span>
                I confirm the workload counts, models, token averages, and constraints above are
                ready for optimization analysis.
              </span>
            </label>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg"
              >
                {errorMsg}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={submitting || !validationState.isValid || !analysisConfirmed}
                onClick={handleGenerateReport}
                className="w-full py-3 px-4 min-h-[44px] text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'Generating Report...' : 'Confirm & Run Analysis'}
              </button>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('/review')}
                  className="w-full py-2.5 px-4 min-h-[40px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Open Dedicated Review Screen (/review)
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
