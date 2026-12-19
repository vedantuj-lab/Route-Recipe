import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import type { AiArchitectureAudit, PortfolioReport } from '../lib/engine.ts';
import type { EvidenceType } from '../lib/models.ts';
import type { ConfidenceLevel } from '../lib/recommendations.ts';
import {
  downloadReportCsv,
  downloadReportJson,
  formatCompactNumber,
  formatDateTime,
  formatUsd,
} from '../lib/format.ts';

interface ReportPageProps {
  report: PortfolioReport;
  onUpdateReport: (updated: PortfolioReport) => void;
  onReopenInAnalyzer: (report: PortfolioReport) => void;
  onNavigate: (path: string) => void;
}

const CONFIDENCE_CLASS: Record<ConfidenceLevel, string> = {
  high: 'text-emerald-700',
  medium: 'text-blue-700',
  low: 'text-amber-700',
};

const EVIDENCE_TYPE_LABEL: Record<EvidenceType, string> = {
  verified_benchmark: 'Verified Benchmark',
  provider_claim: 'Published Provider Claim',
  internal_testing: 'Internal Testing',
  unverified_estimate: 'Unverified Estimate',
};

export function ReportPage({
  report,
  onUpdateReport,
  onReopenInAnalyzer,
  onNavigate,
}: ReportPageProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [privacyUpdating, setPrivacyUpdating] = useState(false);
  const [privacyError, setPrivacyError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Lead capture form state
  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadCompany, setLeadCompany] = useState(report.companyName);
  const [leadNotes, setLeadNotes] = useState('');
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadDeliveryId, setLeadDeliveryId] = useState<string | null>(null);

  const handleTogglePrivacy = async () => {
    setPrivacyError(null);
    setPrivacyUpdating(true);
    try {
      const response = await fetch(`/api/reports/${encodeURIComponent(report.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublic: !report.isPublic }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update report privacy.');
      }
      onUpdateReport(data.report as PortfolioReport);
    } catch (err: unknown) {
      setPrivacyError(err instanceof Error ? err.message : 'Unable to update privacy.');
    } finally {
      setPrivacyUpdating(false);
    }
  };

  const handleCopyShareLink = async () => {
    const shareUrl = `${window.location.origin}/report/${report.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleRunAiAudit = async () => {
    setAiError(null);
    setAiLoading(true);
    try {
      const response = await fetch('/api/ai-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportId: report.id,
          companyName: report.companyName,
          baselineMonthly: report.baselineMonthly,
          optimizedMonthly: report.optimizedMonthly,
          workloads: report.workloads.map((w) => ({
            name: w.name,
            category: w.category,
            currentModel: `${w.currentModel.provider} ${w.currentModel.name}`,
            recommendedModel: `${w.recommendedModel.provider} ${w.recommendedModel.name}`,
            monthlyRequests: w.monthlyRequests,
            avgInputTokens: w.avgInputTokens,
            avgOutputTokens: w.avgOutputTokens,
            baselineMonthly: w.baselineMonthly,
            optimizedMonthly: w.optimizedMonthly,
            notes: [w.notes, ...w.leverNotes].filter(Boolean).join(' | '),
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'AI architecture review failed.');
      }
      const updated: PortfolioReport = {
        ...report,
        aiReview: data.review as AiArchitectureAudit,
      };
      onUpdateReport(updated);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Failed to run AI architecture review.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeadError(null);
    setLeadSubmitting(true);
    try {
      const response = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: leadName,
          email: leadEmail,
          company: leadCompany,
          reportId: report.id,
          monthlySpendUsd: report.baselineMonthly,
          notes: leadNotes,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.lead?.emailDelivered) {
        throw new Error(
          data.error || 'Email delivery could not be confirmed by the mail provider.',
        );
      }
      setLeadDeliveryId(data.lead.resendMessageId || data.lead.id);
    } catch (err: unknown) {
      setLeadError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setLeadSubmitting(false);
    }
  };

  const waterfallRows = [
    { label: 'Model Replacement', value: report.breakdown.replacementSavings },
    { label: 'Complexity Routing', value: report.breakdown.routingSavings },
    { label: 'Input Prompt Caching', value: report.breakdown.cachingSavings },
    { label: 'Async Batch Processing', value: report.breakdown.batchSavings },
    { label: 'Commitment Discounts', value: report.breakdown.commitmentSavings },
  ];

  const maxSavingLever = Math.max(...waterfallRows.map((r) => Math.abs(r.value)), 1);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
      {/* Receipt Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/reports')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 mb-3 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Saved Reports
          </button>
          <div className="text-xs text-slate-500 font-mono">
            Receipt {report.id} · {formatDateTime(report.createdAt)} · {report.qualityTolerance}{' '}
            quality · {report.allowCrossProvider ? 'Cross-provider' : 'Same-provider'} ·{' '}
            {report.isPublic ? 'Public link enabled' : 'Private'}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            {report.companyName} — Optimization Receipt
          </h1>
          {privacyError && <div className="text-xs text-red-700 mt-1">{privacyError}</div>}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={privacyUpdating}
            onClick={handleTogglePrivacy}
            className="inline-flex items-center px-3.5 py-2 min-h-[40px] text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {report.isPublic ? 'Make Private' : 'Enable Public Link'}
          </button>
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedLink ? 'Link Copied' : 'Copy Share Link'}
          </button>

          <button
            type="button"
            onClick={() => downloadReportCsv(report)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => downloadReportJson(report)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={() => onReopenInAnalyzer(report)}
            className="inline-flex items-center px-4 py-2 min-h-[40px] text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 rounded-lg whitespace-nowrap cursor-pointer"
          >
            Edit Assumptions
          </button>
        </div>
      </div>

      {/* 4-Column Full-Width KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Baseline Monthly Spend</div>
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {formatUsd(report.baselineMonthly)}
          </div>
          <div className="font-mono text-xs text-slate-500 tabular-nums mt-1">
            {formatUsd(report.baselineAnnual)} / year
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Optimized Monthly Spend</div>
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {formatUsd(report.optimizedMonthly)}
          </div>
          <div className="font-mono text-xs text-slate-500 tabular-nums mt-1">
            {formatUsd(report.optimizedAnnual)} / year
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Monthly Cost Reduction</div>
          <div className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-1.5">
            -{formatUsd(report.totalMonthlySavings)}
          </div>
          <div className="font-mono text-xs text-emerald-700 tabular-nums mt-1">
            {report.savingsPercent}% lower run-rate
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Annualized Savings</div>
          <div className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-1.5">
            {formatUsd(report.totalAnnualSavings)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Across {report.workloads.length} production workload
            {report.workloads.length === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      {/* Savings Waterfall & Strategic Takeaways */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 mb-5">
            Five-Stage Savings Reconciliation
          </h2>

          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm pb-3 border-b border-slate-100">
              <span className="font-medium text-slate-700">Starting Monthly Baseline</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatUsd(report.baselineMonthly)}
              </span>
            </div>

            {waterfallRows.map((row) => {
              const widthPct = Math.max(2, Math.round((Math.abs(row.value) / maxSavingLever) * 100));
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">{row.label}</span>
                    <span
                      className={`font-mono font-medium tabular-nums ${
                        row.value >= 0 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {row.value >= 0 ? `-${formatUsd(row.value)}` : `+${formatUsd(Math.abs(row.value))}`}
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        row.value >= 0 ? 'bg-emerald-600' : 'bg-amber-500'
                      }`}
                      style={{ width: `${row.value === 0 ? 0 : widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}

            <div className="flex items-center justify-between text-sm pt-4 border-t border-slate-200">
              <span className="font-semibold text-slate-900">Net Optimized Monthly Spend</span>
              <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                {formatUsd(report.optimizedMonthly)}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">
              Deterministic Optimization Plan
            </h2>
            {report.recommendations.length > 0 ? (
              <ul className="space-y-3 text-sm text-slate-700">
                {report.recommendations.map((rec, i) => (
                  <li key={i} className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                    <span className="font-mono text-xs text-slate-400 mr-2">0{i + 1}.</span>
                    {rec}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-600">
                Your current model selection is already near the Pareto cost frontier. Enable
                caching or async batch processing to unlock further reductions.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Per-Workload Breakdown Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Per-Workload Token & Cost Breakdown
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">Workload</th>
                <th className="py-3 px-4">Current → Recommended</th>
                <th className="py-3 px-4 text-right">Monthly Tokens</th>
                <th className="py-3 px-4 text-right">Baseline</th>
                <th className="py-3 px-4 text-right">Optimized</th>
                <th className="py-3 px-4 text-right">Savings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {report.workloads.map((w) => (
                <tr key={w.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4 align-top">
                    <div className="font-semibold text-slate-900">{w.name}</div>
                    <div className="text-xs text-slate-500 capitalize mt-0.5">{w.category}</div>
                  </td>
                  <td className="py-3.5 px-4 align-top">
                    <div className="text-slate-900">
                      {w.currentModel.name} →{' '}
                      <span className="font-semibold text-blue-700">{w.recommendedModel.name}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Split: {w.effectiveSimplePct}% {w.routingSimpleModel.name} ·{' '}
                      {w.effectiveMediumPct}% {w.routingMediumModel.name} · {w.effectiveComplexPct}%{' '}
                      {w.recommendedModel.name}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 align-top text-right font-mono text-xs text-slate-600 tabular-nums">
                    <div>{formatCompactNumber(w.monthlyInputTokens)} in</div>
                    <div>{formatCompactNumber(w.monthlyOutputTokens)} out</div>
                  </td>
                  <td className="py-3.5 px-4 align-top text-right font-mono text-slate-900 tabular-nums">
                    {formatUsd(w.baselineMonthly)}
                  </td>
                  <td className="py-3.5 px-4 align-top text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatUsd(w.optimizedMonthly)}
                  </td>
                  <td className="py-3.5 px-4 align-top text-right font-mono font-semibold text-emerald-700 tabular-nums">
                    -{formatUsd(w.totalMonthlySavings)} ({w.savingsPercent}%)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Three-Tier Verified Model Recommendations per Workload */}
      {report.workloads.some((w) => Boolean(w.modelRecommendations)) && (
        <section className="space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Verified Alternative Model Recommendations (3-Tier Decision Matrix)
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Every recommendation strictly evaluates verified, currently available provider
              endpoints—never unverified, outdated, or retired models.
            </p>
          </div>

          <div className="space-y-6">
            {report.workloads.map((w) => {
              const recSet = w.modelRecommendations;
              if (!recSet) return null;
              const tiers = [
                recSet.bestQuality,
                recSet.bestBalance,
                recSet.lowestSuitableCost,
              ];

              return (
                <div
                  key={`rec-${w.id}`}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
                    <div>
                      <div className="text-xs text-slate-500 capitalize">
                        {w.category} · Current baseline: {w.currentModel.provider}{' '}
                        {w.currentModel.name} ({w.currentModel.officialModelId})
                      </div>
                      <h3 className="font-display text-base font-semibold text-slate-900 mt-0.5">
                        {w.name}
                      </h3>
                    </div>
                    <div className="font-mono text-xs text-slate-500 tabular-nums">
                      Current model spend: {formatUsd(w.baselineMonthly)}/mo ·{' '}
                      {recSet.candidatePoolCount} verified suitable options
                    </div>
                  </div>

                  {recSet.baselineModelWarning && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                      {recSet.baselineModelWarning}
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                    {tiers.map((rec) => {
                      const isPrimary = w.recommendedModel.id === rec.model.id;
                      return (
                        <div
                          key={rec.category}
                          className={`p-4 rounded-lg border flex flex-col justify-between space-y-4 ${
                            isPrimary
                              ? 'border-blue-700 bg-blue-50/20'
                              : 'border-slate-200 bg-slate-50/40'
                          }`}
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold tracking-wide text-blue-700">
                                {rec.category}
                              </span>
                              <span
                                className={`text-xs font-semibold capitalize ${CONFIDENCE_CLASS[rec.confidenceLevel]}`}
                              >
                                {rec.confidenceLevel} confidence
                              </span>
                            </div>

                            <div>
                              <div className="font-display text-sm font-bold text-slate-900">
                                {rec.alternativeModelName}
                                {isPrimary && (
                                  <span className="ml-2 text-xs font-medium text-blue-700">
                                    · Selected Plan Target
                                  </span>
                                )}
                              </div>
                              <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                                {rec.currentModelName} → {rec.model.officialModelId}
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 py-2.5 border-y border-slate-200 text-xs">
                              <div>
                                <div className="text-slate-500">Est. Monthly Spend</div>
                                <div className="font-mono font-bold text-slate-900 tabular-nums mt-0.5">
                                  {formatUsd(rec.estimatedMonthlySpend)}/mo
                                </div>
                              </div>
                              <div>
                                <div className="text-slate-500">Direct Savings</div>
                                <div
                                  className={`font-mono font-bold tabular-nums mt-0.5 ${
                                    rec.estimatedMonthlySavings >= 0
                                      ? 'text-emerald-700'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  {rec.estimatedMonthlySavings >= 0
                                    ? `-${formatUsd(rec.estimatedMonthlySavings)} (${rec.savingsPercent}%)`
                                    : `+${formatUsd(Math.abs(rec.estimatedMonthlySavings))}`}
                                </div>
                              </div>
                            </div>

                            <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                              <div>
                                <span className="font-semibold text-slate-800">Why selected: </span>
                                {rec.whySelected}
                              </div>
                              <div>
                                <span className="font-semibold text-slate-800">
                                  Quality trade-offs:{' '}
                                </span>
                                {rec.qualityTradeOffs}
                              </div>
                              <div>
                                <span className="font-semibold text-slate-800">
                                  Limitations:{' '}
                                </span>
                                {rec.performanceLimitations}
                              </div>
                              <div>
                                <span className="font-semibold text-slate-800">
                                  Evidence ({EVIDENCE_TYPE_LABEL[rec.evidenceType]}):{' '}
                                </span>
                                {rec.evidenceSummary}
                              </div>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-500">
                              Verified {rec.lastVerifiedDate}
                            </span>
                            <a
                              href={rec.pricingSourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-blue-700 font-medium hover:underline"
                            >
                              Pricing source
                              <ArrowUpRight className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Gemini AI Architecture Review Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              AI Implementation & Routing Brief
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Generate workload-specific router heuristics, prompt-prefix ordering, and quality
              eval guardrails using Gemini.
            </p>
          </div>
          <button
            type="button"
            disabled={aiLoading}
            onClick={handleRunAiAudit}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            {aiLoading
              ? 'Running Architecture Review...'
              : report.aiReview
                ? 'Regenerate AI Review'
                : 'Run AI Architecture Review'}
          </button>
        </div>

        {aiError && (
          <div
            role="alert"
            className="p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
          >
            {aiError}
          </div>
        )}

        {aiLoading && (
          <div className="space-y-3 animate-pulse">
            <div className="h-4 bg-slate-100 rounded w-3/4" />
            <div className="h-4 bg-slate-100 rounded w-full" />
            <div className="h-4 bg-slate-100 rounded w-5/6" />
          </div>
        )}

        {!aiLoading && report.aiReview && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-sm">
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-slate-900">Executive Summary</h3>
                <p className="text-slate-600 mt-1 leading-relaxed">
                  {report.aiReview.executiveSummary}
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">Router Classification Policy</h3>
                <p className="text-slate-600 mt-1 leading-relaxed">
                  {report.aiReview.routingPolicy}
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">Prefix Caching Architecture</h3>
                <p className="text-slate-600 mt-1 leading-relaxed">
                  {report.aiReview.cachingStrategy}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-slate-900">Prompt & Batch Tactics</h3>
                <ul className="mt-1.5 space-y-2 text-slate-600 list-disc pl-5">
                  {report.aiReview.promptAndBatchTactics.map((tactic, idx) => (
                    <li key={idx}>{tactic}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">Quality & Fallback Guardrails</h3>
                <ul className="mt-1.5 space-y-2 text-slate-600 list-disc pl-5">
                  {report.aiReview.riskGuardrails.map((guard, idx) => (
                    <li key={idx}>{guard}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {!aiLoading && !report.aiReview && !aiError && (
          <p className="text-sm text-slate-500">
            Click “Run AI Architecture Review” above to synthesize an engineering rollout guide for
            these exact workloads.
          </p>
        )}
      </section>

      {/* Request Engineering Walkthrough / Lead Form */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Need an Engineering Rollout Plan?
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Submit your contact details linked to receipt{' '}
              <span className="font-mono text-slate-800">{report.id}</span> to request a tailored
              router benchmark and prompt-caching migration checklist.
            </p>
          </div>

          <div className="lg:col-span-7">
            {leadDeliveryId ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-900">
                Brief request delivered for <strong>{leadCompany}</strong>. Receipt{' '}
                <span className="font-mono">{report.id}</span> attached (Resend ID:{' '}
                <span className="font-mono">{leadDeliveryId}</span>).
              </div>
            ) : (
              <form onSubmit={handleLeadSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Your Name
                  </label>
                  <input
                    required
                    type="text"
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Work Email
                  </label>
                  <input
                    required
                    type="email"
                    value={leadEmail}
                    onChange={(e) => setLeadEmail(e.target.value)}
                    placeholder="alex@company.com"
                    className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Company
                  </label>
                  <input
                    required
                    type="text"
                    value={leadCompany}
                    onChange={(e) => setLeadCompany(e.target.value)}
                    className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1.5">
                    Notes (optional)
                  </label>
                  <input
                    type="text"
                    value={leadNotes}
                    onChange={(e) => setLeadNotes(e.target.value)}
                    placeholder="Target latency or compliance constraints"
                    className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                  />
                </div>

                {leadError && (
                  <div className="sm:col-span-2 text-xs text-red-700">{leadError}</div>
                )}

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={leadSubmitting}
                    className="px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    {leadSubmitting ? 'Submitting...' : 'Request Implementation Brief'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
