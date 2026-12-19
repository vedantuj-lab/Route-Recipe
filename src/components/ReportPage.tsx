import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Globe,
  Lock,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import {
  COMMITMENT_DISCOUNT_LABEL,
  DEFAULT_SIMULATOR_CONTROLS,
  ILLUSTRATIVE_COMMITMENT_DISCOUNT_PCT,
  calculatePortfolioOptimization,
  type AiArchitectureAudit,
  type PortfolioReport,
} from '../lib/engine.ts';
import type { EvidenceType } from '../lib/models.ts';
import type { ConfidenceLevel } from '../lib/recommendations.ts';
import type { SimulatorControls } from '../lib/schemas.ts';
import {
  downloadReportCsv,
  downloadReportJson,
  formatCompactNumber,
  formatDateTime,
  formatUsd,
} from '../lib/format.ts';
import { ReportCharts } from './ReportCharts.tsx';

interface ReportPageProps {
  report: PortfolioReport;
  allReports?: PortfolioReport[];
  isResultsRoute?: boolean;
  isPublicView?: boolean;
  onSelectReportId?: (id: string) => void;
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
  allReports,
  isResultsRoute = false,
  isPublicView = false,
  onSelectReportId,
  onUpdateReport,
  onReopenInAnalyzer,
  onNavigate,
}: ReportPageProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [privacyUpdating, setPrivacyUpdating] = useState(false);
  const [privacyError, setPrivacyError] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [expandedTraceId, setExpandedTraceId] = useState<string | null>(null);

  // Interactive client-side lever simulator (recalculates immediately without AI calls)
  const [simControls, setSimControls] = useState<SimulatorControls>(() => ({
    ...DEFAULT_SIMULATOR_CONTROLS,
    ...(report.simulator ?? {}),
  }));

  const isSimModified =
    simControls.enableModelReplacement !== (report.simulator?.enableModelReplacement ?? true) ||
    simControls.enableRouting !== (report.simulator?.enableRouting ?? true) ||
    simControls.enableCaching !== (report.simulator?.enableCaching ?? true) ||
    simControls.enableBatch !== (report.simulator?.enableBatch ?? true) ||
    simControls.enableCommitmentDiscount !== (report.simulator?.enableCommitmentDiscount ?? false);

  const displayReport = useMemo(() => {
    if (!isSimModified && report.scenarios && report.workloads.every((w) => w.trace)) {
      return report;
    }
    try {
      const simulated = calculatePortfolioOptimization(
        {
          companyName: report.companyName,
          allowCrossProvider: report.allowCrossProvider,
          qualityTolerance: report.qualityTolerance,
          simulator: simControls,
          workloads: report.workloads.map((w) => ({
            id: w.id,
            name: w.name,
            category: w.category,
            currentProvider: w.currentModel.provider,
            currentModelId: w.currentModel.id,
            monthlyRequests: w.monthlyRequests,
            avgInputTokens: w.avgInputTokens,
            avgOutputTokens: w.avgOutputTokens,
            qualityRequirement: w.qualityRequirement ?? 'balanced',
            constraints: w.constraints ?? [],
            latencyRequirement: w.latencyRequirement ?? 'interactive',
            targetModelId:
              simControls.enableModelReplacement && w.recommendedModel.id !== w.currentModel.id
                ? w.recommendedModel.id
                : undefined,
            routingEnabled: w.routingEnabled,
            routingSimplePct: w.routingEnabled ? w.effectiveSimplePct : 0,
            routingMediumPct: w.routingEnabled ? w.effectiveMediumPct : 0,
            routingSimpleModelId: w.routingSimpleModel.id,
            routingMediumModelId: w.routingMediumModel.id,
            cacheEligible: w.cacheEligible ?? true,
            repeatedInputPct: w.repeatedInputPct ?? 60,
            cacheHitRatePct: w.cacheHitRatePct ?? 70,
            batchEligible: w.batchEligible ?? false,
            batchEligiblePct: w.batchEligiblePct ?? 0,
            commitmentDiscountPct: w.commitmentDiscountPct ?? 0,
            notes: w.notes,
          })),
        },
        report.id,
      );
      return {
        ...simulated,
        createdAt: report.createdAt,
        isPublic: report.isPublic,
        aiReview: report.aiReview ?? null,
      };
    } catch {
      return report;
    }
  }, [report, simControls, isSimModified]);

  // Lead & Report Delivery form state (Email, Company, and Role are optional)
  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadCompany, setLeadCompany] = useState(report.companyName);
  const [leadRole, setLeadRole] = useState('');
  const [leadNotes, setLeadNotes] = useState('');
  const [sendEmailLink, setSendEmailLink] = useState(true);
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadDeliveryResult, setLeadDeliveryResult] = useState<{
    emailDelivered: boolean;
    messageId: string | null;
    leadId: string;
    reportUrl: string | null;
  } | null>(null);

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
    const shareUrl = `${window.location.origin}/report/${encodeURIComponent(report.id)}?public=1`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      try {
        const tmp = document.createElement('textarea');
        tmp.value = shareUrl;
        tmp.style.position = 'fixed';
        tmp.style.opacity = '0';
        document.body.appendChild(tmp);
        tmp.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(tmp);
        setCopiedLink(ok);
        if (ok) setTimeout(() => setCopiedLink(false), 2000);
      } catch {
        setCopiedLink(false);
      }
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
      const trimmedEmail = leadEmail.trim();
      const wantsEmail = Boolean(trimmedEmail) && sendEmailLink;
      const response = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: leadName,
          email: trimmedEmail || undefined,
          company: leadCompany.trim() || undefined,
          role: leadRole.trim() || undefined,
          reportId: report.id,
          sendEmail: wantsEmail,
          monthlySpendUsd: report.baselineMonthly,
          notes: leadNotes.trim() || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Submission failed.');
      }
      if (wantsEmail && !data.lead?.emailDelivered) {
        throw new Error(
          data.error || 'Email delivery could not be confirmed by the mail provider.',
        );
      }
      setLeadDeliveryResult({
        emailDelivered: Boolean(data.lead?.emailDelivered),
        messageId: data.lead?.resendMessageId ?? null,
        leadId: data.lead?.id ?? '',
        reportUrl: data.lead?.reportUrl ?? null,
      });
    } catch (err: unknown) {
      setLeadError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setLeadSubmitting(false);
    }
  };

  const optimizationOpportunities = useMemo(() => {
    return displayReport.workloads.reduce((acc, w) => {
      let count = 0;
      if (w.replacementSavings > 0) count += 1;
      if (w.routingSavings > 0) count += 1;
      if (w.cachingSavings > 0) count += 1;
      if (w.batchSavings > 0) count += 1;
      return acc + count;
    }, 0);
  }, [displayReport.workloads]);

  const waterfallRows = [
    { label: 'Model Replacement', value: displayReport.breakdown.replacementSavings },
    { label: 'Mixed-Model Routing', value: displayReport.breakdown.routingSavings },
    { label: 'Input Prompt Caching', value: displayReport.breakdown.cachingSavings },
    { label: 'Async Batch Processing', value: displayReport.breakdown.batchSavings },
    {
      label: simControls.enableCommitmentDiscount
        ? 'Commitment Discount (Hypothetical)'
        : 'Commitment Discount (Excluded Default)',
      value: displayReport.breakdown.commitmentSavings,
    },
  ];

  const maxSavingLever = Math.max(...waterfallRows.map((r) => Math.abs(r.value)), 1);

  const pricingSources = useMemo(() => {
    const map = new Map<
      string,
      { provider: string; name: string; officialModelId: string; url: string; verifiedDate: string }
    >();
    displayReport.workloads.forEach((w) => {
      const models = [
        w.currentModel,
        w.recommendedModel,
        w.routingSimpleModel,
        w.routingMediumModel,
        ...(w.modelRecommendations
          ? [
              w.modelRecommendations.bestQuality.model,
              w.modelRecommendations.bestBalance.model,
              w.modelRecommendations.lowestSuitableCost.model,
            ]
          : []),
      ];
      models.forEach((m) => {
        if (!map.has(m.id)) {
          map.set(m.id, {
            provider: m.provider,
            name: m.name,
            officialModelId: m.officialModelId,
            url: m.pricingSourceUrl,
            verifiedDate: m.lastVerifiedDate,
          });
        }
      });
    });
    return Array.from(map.values());
  }, [displayReport.workloads]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
      {/* Receipt Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex flex-wrap items-center gap-4 mb-3">
            <button
              type="button"
              onClick={() => onNavigate('/reports')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Saved Reports
            </button>
            {isResultsRoute && allReports && allReports.length > 1 && onSelectReportId && (
              <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                <span>Viewing receipt:</span>
                <select
                  aria-label="Select saved report"
                  value={report.id}
                  onChange={(e) => onSelectReportId(e.target.value)}
                  className="px-2.5 py-1 bg-white border border-slate-200 rounded-md text-slate-900 font-medium"
                >
                  {allReports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.companyName} ({formatUsd(r.baselineMonthly)}/mo)
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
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
          {!isPublicView && (
            <>
              <button
                type="button"
                disabled={privacyUpdating}
                onClick={handleTogglePrivacy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {report.isPublic ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    Make Private
                  </>
                ) : (
                  <>
                    <Globe className="w-3.5 h-3.5" />
                    Enable Public Link
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedLink ? 'Public Link Copied' : 'Copy Public Link'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              void import('../lib/pdfReport.ts').then((m) =>
                m.downloadReportPdf(displayReport, { isPublicView }),
              );
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 rounded-lg whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Download PDF
          </button>

          <button
            type="button"
            onClick={() => downloadReportCsv(displayReport)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={() => downloadReportJson(displayReport)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>

          {!isPublicView && (
            <button
              type="button"
              onClick={() => onReopenInAnalyzer(report)}
              className="inline-flex items-center px-4 py-2 min-h-[40px] text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 rounded-lg whitespace-nowrap cursor-pointer"
            >
              Edit Assumptions
            </button>
          )}
        </div>
      </div>

      {/* Public Report Visibility Disclosure */}
      {(isPublicView || report.isPublic) && (
        <div
          className={`rounded-xl border p-4 sm:p-5 text-xs sm:text-sm space-y-2 ${
            isPublicView
              ? 'bg-blue-50/70 border-blue-200 text-slate-800'
              : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Globe className="w-4 h-4 text-blue-700 shrink-0" />
              {isPublicView
                ? 'Public Share View — Sanitized Optimization Receipt'
                : 'Public Link Sharing Is Active'}
            </div>
            {!isPublicView && (
              <a
                href={`/report/${encodeURIComponent(report.id)}?public=1`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/report/${encodeURIComponent(report.id)}?public=1`);
                }}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Preview Public Link
              </a>
            )}
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong>Publicly visible:</strong> Organization label, Receipt ID, executive savings
            summary, workload token volumes, model recommendations, savings attribution, scenarios,
            pricing sources, assumptions, and limitations.{' '}
            <strong>Withheld from public links:</strong> Confidential workload notes, contact names,
            emails, roles, lead submissions, and server API credentials.
          </p>
        </div>
      )}

      {/* 4-Column Full-Width KPI Strip (Pure Verified Savings vs Optional Hypothetical Overlay) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Baseline Monthly Spend</div>
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {formatUsd(displayReport.baselineMonthly)}
          </div>
          <div className="font-mono text-xs text-slate-500 tabular-nums mt-1">
            {formatUsd(displayReport.baselineAnnual)} / year
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">
            {simControls.enableCommitmentDiscount
              ? 'Simulated Spend (Incl. Hypothetical)'
              : 'Verified Optimized Monthly Spend'}
          </div>
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {formatUsd(displayReport.optimizedMonthly)}
          </div>
          <div className="font-mono text-xs text-slate-500 tabular-nums mt-1">
            {formatUsd(displayReport.optimizedAnnual)} / year
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Verified Monthly Savings</div>
          <div className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-1.5">
            -{formatUsd(displayReport.verifiedMonthlySavings)}
          </div>
          <div className="font-mono text-xs text-emerald-700 tabular-nums mt-1">
            {displayReport.verifiedSavingsPercent}% verified reduction
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Workloads & Opportunities</div>
          <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {displayReport.workloads.length} · {optimizationOpportunities} levers
          </div>
          <div className="font-mono text-xs text-emerald-700 tabular-nums mt-1">
            {formatUsd(displayReport.verifiedAnnualSavings)} / yr verified savings
          </div>
        </div>
      </div>

      {/* Interactive Deterministic Simulator (Zero AI Calls) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="flex items-start gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-blue-700 mt-1 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Interactive Optimization Simulator
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Toggle optimization levers cleanly to inspect marginal impact instantaneously without
                making additional AI calls.
              </p>
            </div>
          </div>

          {isSimModified && (
            <button
              type="button"
              onClick={() =>
                setSimControls({ ...DEFAULT_SIMULATOR_CONTROLS, ...(report.simulator ?? {}) })
              }
              className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap cursor-pointer"
            >
              Reset to Saved Baseline
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {(
            [
              {
                key: 'enableModelReplacement',
                label: 'Model Replacement',
                desc: 'Right-size flagship endpoints',
              },
              {
                key: 'enableRouting',
                label: 'Mixed-Model Routing',
                desc: 'Weighted 3-tier traffic split',
              },
              {
                key: 'enableCaching',
                label: 'Prompt Caching',
                desc: 'Hits, misses, write & storage',
              },
              {
                key: 'enableBatch',
                label: 'Async Batch API',
                desc: 'Verified 50% async queue',
              },
            ] as const
          ).map((item) => {
            const active = simControls[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSimControls((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-50/70 border-blue-700 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between font-semibold">
                  <span>{item.label}</span>
                  <span className={active ? 'text-blue-700' : 'text-slate-400'}>
                    {active ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-1">{item.desc}</div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() =>
              setSimControls((prev) => ({
                ...prev,
                enableCommitmentDiscount: !prev.enableCommitmentDiscount,
              }))
            }
            className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
              simControls.enableCommitmentDiscount
                ? 'bg-amber-50 border-amber-500 text-amber-950'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between font-semibold">
              <span>{ILLUSTRATIVE_COMMITMENT_DISCOUNT_PCT}% Commitment</span>
              <span
                className={
                  simControls.enableCommitmentDiscount ? 'text-amber-800' : 'text-slate-400'
                }
              >
                {simControls.enableCommitmentDiscount ? 'ON' : 'OFF'}
              </span>
            </div>
            <div className="text-[11px] text-amber-800 mt-1">
              {COMMITMENT_DISCOUNT_LABEL}
            </div>
          </button>
        </div>
      </section>

      {/* Savings Waterfall & Strategic Takeaways */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 mb-5">
            Unified Pipeline Reconciliation (Zero Double-Counting)
          </h2>

          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm pb-3 border-b border-slate-100">
              <span className="font-medium text-slate-700">Stage 0 · Starting Monthly Baseline</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatUsd(displayReport.baselineMonthly)}
              </span>
            </div>

            {waterfallRows.map((row, idx) => {
              const widthPct = Math.max(2, Math.round((Math.abs(row.value) / maxSavingLever) * 100));
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">
                      Stage {idx + 1} · {row.label}
                    </span>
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
              <span className="font-semibold text-slate-900">
                Net Verified Optimized Monthly Spend
              </span>
              <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                {formatUsd(displayReport.verifiedOptimizedMonthly)}
              </span>
            </div>

            {displayReport.commitmentOverlay && (
              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-amber-950 space-y-1">
                <div className="flex items-center justify-between font-semibold">
                  <span>
                    Optional {displayReport.commitmentOverlay.pct}% Meterline Commitment Overlay
                  </span>
                  <span className="font-mono tabular-nums">
                    -{formatUsd(displayReport.commitmentOverlay.hypotheticalMonthlySavings)}/mo →{' '}
                    {formatUsd(displayReport.commitmentOverlay.projectedMonthlyWithCommitment)}/mo
                  </span>
                </div>
                <div className="text-amber-800">{displayReport.commitmentOverlay.label}</div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">
              Deterministic Optimization Plan
            </h2>
            {displayReport.recommendations.length > 0 ? (
              <ul className="space-y-3 text-sm text-slate-700">
                {displayReport.recommendations.map((rec, i) => (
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

      {/* Live Data Visualizations (Current vs Optimized, Strategy, Workload, Provider, Scenario) */}
      <ReportCharts report={displayReport} />

      {/* Three Optimization Scenarios: CONSERVATIVE / BALANCED / AGGRESSIVE */}
      {displayReport.scenarios && displayReport.scenarios.length > 0 && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Verified Portfolio Scenarios (Conservative · Balanced · Aggressive)
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              All scenarios run through the same single-pass pipeline and exclude unverified
              commitment discounts.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {displayReport.scenarios.map((sc) => (
              <div
                key={sc.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold tracking-wide text-blue-700">{sc.id}</span>
                    <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                      -{sc.savingsPercent}% verified savings
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-100 text-xs">
                    <div>
                      <div className="text-slate-500">Monthly Spend</div>
                      <div className="font-mono text-base font-bold text-slate-900 tabular-nums mt-0.5">
                        {formatUsd(sc.monthlyExpenditure)}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatUsd(sc.annualExpenditure)}/yr
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Monthly Savings</div>
                      <div className="font-mono text-base font-bold text-emerald-700 tabular-nums mt-0.5">
                        -{formatUsd(sc.monthlySavings)}
                      </div>
                      <div className="font-mono text-[11px] text-emerald-700 tabular-nums">
                        {formatUsd(sc.annualSavings)}/yr saved
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                    <div>
                      <span className="font-semibold text-slate-800">Quality implications: </span>
                      {sc.qualityImplications}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-800">
                        Performance implications:{' '}
                      </span>
                      {sc.performanceImplications}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-800">Assumptions:</span>
                      <ul className="list-disc pl-4 mt-1 space-y-0.5">
                        {sc.assumptions.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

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
                <th className="py-3 px-4">Workload · Provider</th>
                <th className="py-3 px-4">Current → Recommended</th>
                <th className="py-3 px-4">Optimization Strategy</th>
                <th className="py-3 px-4 text-right">Baseline</th>
                <th className="py-3 px-4 text-right">Optimized</th>
                <th className="py-3 px-4 text-right">Savings</th>
              </tr>
            </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
              {displayReport.workloads.map((w) => {
                const traceExpanded = expandedTraceId === w.id;
                const activeStrategies: string[] = [];
                if (w.replacementSavings > 0) activeStrategies.push('Replacement');
                if (w.routingSavings > 0) activeStrategies.push('Routing');
                if (w.cachingSavings > 0) activeStrategies.push('Caching');
                if (w.batchSavings > 0) activeStrategies.push('Batch');
                if (w.commitmentSavings > 0) activeStrategies.push('Commitment (Hyp.)');
                const strategyText =
                  activeStrategies.length > 0 ? activeStrategies.join(' · ') : 'Baseline Retained';

                return (
                  <Fragment key={w.id}>
                    <tr className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-semibold text-slate-900">{w.name}</div>
                        <div className="text-xs text-slate-500 capitalize mt-0.5">
                          {w.currentModel.provider}
                          {w.recommendedModel.provider !== w.currentModel.provider
                            ? ` → ${w.recommendedModel.provider}`
                            : ''}{' '}
                          · {w.category}
                        </div>
                        {w.trace && (
                          <button
                            type="button"
                            onClick={() => setExpandedTraceId(traceExpanded ? null : w.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline mt-1.5 cursor-pointer"
                          >
                            {traceExpanded ? (
                              <>
                                Hide calculation trace <ChevronUp className="w-3 h-3" />
                              </>
                            ) : (
                              <>
                                View calculation trace <ChevronDown className="w-3 h-3" />
                              </>
                            )}
                          </button>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="text-slate-900">
                          {w.currentModel.name} →{' '}
                          <span className="font-semibold text-blue-700">
                            {w.recommendedModel.name}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums mt-0.5">
                          {formatCompactNumber(w.monthlyInputTokens)} in ·{' '}
                          {formatCompactNumber(w.monthlyOutputTokens)} out
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs text-slate-700">
                        <div className="font-medium text-slate-900">{strategyText}</div>
                        <div className="text-slate-500 mt-0.5">
                          Split: {w.effectiveSimplePct}% / {w.effectiveMediumPct}% /{' '}
                          {w.effectiveComplexPct}%
                        </div>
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
                    {traceExpanded && w.trace && (
                      <tr key={`${w.id}-trace`} className="bg-slate-50/70">
                        <td colSpan={6} className="px-6 py-4 text-xs">
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div className="space-y-1">
                              <div className="font-semibold text-slate-800">
                                Stage Ledger (No Double-Counting)
                              </div>
                              <div className="font-mono text-slate-600 tabular-nums">
                                0. Baseline: {formatUsd(w.trace.stages.stage0BaselineMonthly)}
                              </div>
                              <div className="font-mono text-slate-600 tabular-nums">
                                1. Post-Replace: {formatUsd(w.trace.stages.stage1PostReplacementMonthly)}
                              </div>
                              <div className="font-mono text-slate-600 tabular-nums">
                                2. Post-Routing: {formatUsd(w.trace.stages.stage2PostRoutingMonthly)}
                              </div>
                              <div className="font-mono text-slate-600 tabular-nums">
                                3. Post-Caching: {formatUsd(w.trace.stages.stage3PostCachingMonthly)}
                              </div>
                              <div className="font-mono font-semibold text-slate-900 tabular-nums">
                                4. Verified Post-Batch:{' '}
                                {formatUsd(w.trace.stages.stage4PostBatchVerifiedMonthly)}
                              </div>
                            </div>

                            {w.cachingBreakdown && (
                              <div className="space-y-1">
                                <div className="font-semibold text-slate-800">
                                  Caching Economics
                                </div>
                                <div className="text-slate-600 font-mono tabular-nums">
                                  Hits: {formatCompactNumber(w.cachingBreakdown.cacheHitTokens)} (
                                  {formatUsd(w.cachingBreakdown.cachedInputCost)})
                                </div>
                                <div className="text-slate-600 font-mono tabular-nums">
                                  Misses: {formatCompactNumber(w.cachingBreakdown.cacheMissTokens)}{' '}
                                  · Write: {formatUsd(w.cachingBreakdown.cacheCreationCost)}
                                </div>
                                <div className="text-slate-600 font-mono tabular-nums">
                                  Storage: {formatUsd(w.cachingBreakdown.cacheStorageCost)} · Exp.
                                  delta: {formatUsd(w.cachingBreakdown.cacheExpirationCost)}
                                </div>
                                <div className="text-slate-500">
                                  {w.cachingBreakdown.providerCachingRule}
                                </div>
                              </div>
                            )}

                            {w.routingBreakdown && w.batchBreakdown && (
                              <div className="space-y-1">
                                <div className="font-semibold text-slate-800">
                                  Routing & Batch Split
                                </div>
                                <div className="text-slate-600">
                                  Fallback tier: {w.routingBreakdown.fallbackModel.name}
                                </div>
                                <div className="text-slate-600 font-mono tabular-nums">
                                  Batch reqs: {formatCompactNumber(w.batchBreakdown.batchRequests)} ·
                                  Sync reqs: {formatCompactNumber(w.batchBreakdown.nonBatchRequests)}
                                </div>
                                <div className="text-slate-500">
                                  {w.batchBreakdown.eligibilityNote}
                                </div>
                              </div>
                            )}

                            <div className="space-y-1">
                              <div className="font-semibold text-slate-800">
                                Assumptions & Exceptions
                              </div>
                              <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                                {w.trace.assumptions.slice(0, 4).map((assump, i) => (
                                  <li key={i}>{assump}</li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Three-Tier Verified Model Recommendations per Workload */}
      {displayReport.workloads.some((w) => Boolean(w.modelRecommendations)) && (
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
            {displayReport.workloads.map((w) => {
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

      {/* Pricing References, Calculation Assumptions & Limitations */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        <div className="pb-4 border-b border-slate-200">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Pricing References, Calculation Assumptions & Limitations
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Official rate-card sources, token math rules, and methodology boundaries backing this
            receipt.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs sm:text-sm">
          <div className="space-y-3">
            <h3 className="font-semibold text-slate-900">Official Provider Pricing Sources</h3>
            <ul className="space-y-2 text-xs text-slate-600">
              {pricingSources.map((src) => (
                <li
                  key={src.officialModelId}
                  className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 last:border-b-0"
                >
                  <span>
                    <strong className="text-slate-800">
                      {src.provider} {src.name}
                    </strong>{' '}
                    <span className="font-mono text-[11px] text-slate-500">
                      ({src.officialModelId})
                    </span>
                  </span>
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-700 font-medium hover:underline"
                  >
                    Verified {src.verifiedDate}
                    <ArrowUpRight className="w-3 h-3" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4">
            <div>
              <h3 className="font-semibold text-slate-900 mb-1.5">Calculation Assumptions</h3>
              <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-600 leading-relaxed">
                <li>
                  Baseline spend uses exact published rates:{' '}
                  <span className="font-mono">(Requests × Tokens × $/1M) / 1,000,000</span>,
                  including long-context tier multipliers where applicable.
                </li>
                <li>
                  Optimization levers run sequentially in one reconciliation pass (Model Replacement
                  → Routing → Prompt Caching → Async Batch) so savings never double-count.
                </li>
                <li>
                  Prompt caching accounts for cache hit read discounts, cache write overhead, and
                  TTL storage assumptions; async batching applies 50% discounts only to eligible
                  providers and traffic shares.
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-slate-900 mb-1.5">Methodology Limitations</h3>
              <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-600 leading-relaxed">
                <li>
                  Only verified, generally available catalog endpoints are recommended; actual
                  production quality must be validated on your evaluation suite.
                </li>
                <li>
                  Published list prices exclude negotiated enterprise commitments unless explicitly
                  toggled as a hypothetical overlay.
                </li>
                <li>
                  Optional AI narrative reviews obey RouteReceipt’s internal $5/day UTC spending
                  safeguard, which is separate from your OpenAI/Google Cloud provider billing caps.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Gemini AI Architecture Review Section */}
      {(!isPublicView || report.aiReview) && (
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
            {!isPublicView && (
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
            )}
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
              Click “Run AI Architecture Review” above to synthesize an engineering rollout guide
              for these exact workloads.
            </p>
          )}
        </section>
      )}

      {/* Email Saved Report Link & Implementation Walkthrough Form (Hidden in Public View) */}
      {!isPublicView && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-2">
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Email Saved Report or Request Rollout Plan
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Send a verified Resend link to receipt{' '}
                <span className="font-mono text-slate-800">{report.id}</span>, or save an
                implementation inquiry. Email, company, and role are optional unless sending the
                report link via email.
              </p>
              {!report.isPublic && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  Note: Public link sharing is currently off for this receipt. Click “Enable Public
                  Link” above if external recipients need access to the shared URL.
                </p>
              )}
            </div>

            <div className="lg:col-span-7">
              {leadDeliveryResult ? (
                <div
                  className={`p-4 rounded-lg border text-sm space-y-1.5 ${
                    leadDeliveryResult.emailDelivered
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  {leadDeliveryResult.emailDelivered ? (
                    <>
                      <div className="font-semibold">
                        Saved report link delivered via Resend.
                      </div>
                      <div className="text-xs">
                        Receipt <span className="font-mono">{report.id}</span> sent (Resend ID:{' '}
                        <span className="font-mono">{leadDeliveryResult.messageId}</span>).
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="font-semibold">
                        Inquiry saved (no email sent).
                      </div>
                      <div className="text-xs text-slate-600">
                        No email address was provided, so Resend delivery was skipped. Reference
                        ID: <span className="font-mono">{leadDeliveryResult.leadId}</span>.
                      </div>
                    </>
                  )}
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
                      Work Email (optional)
                    </label>
                    <input
                      type="email"
                      value={leadEmail}
                      onChange={(e) => setLeadEmail(e.target.value)}
                      placeholder="alex@company.com"
                      className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">
                      Company (optional)
                    </label>
                    <input
                      type="text"
                      value={leadCompany}
                      onChange={(e) => setLeadCompany(e.target.value)}
                      placeholder="Organization name"
                      className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1.5">
                      Role (optional)
                    </label>
                    <input
                      type="text"
                      value={leadRole}
                      onChange={(e) => setLeadRole(e.target.value)}
                      placeholder="VP Engineering, FinOps, CTO"
                      className="w-full px-3 py-2 min-h-[40px] text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <div className="sm:col-span-2">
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

                  {leadEmail.trim().length > 0 && (
                    <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sendEmailLink}
                        onChange={(e) => setSendEmailLink(e.target.checked)}
                        className="rounded border-slate-300 text-blue-700"
                      />
                      Send saved report link via Resend to {leadEmail.trim()}
                    </label>
                  )}

                  {leadError && (
                    <div role="alert" className="sm:col-span-2 text-xs text-red-700">
                      {leadError}
                    </div>
                  )}

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={leadSubmitting}
                      className="px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {leadSubmitting
                        ? 'Submitting...'
                        : leadEmail.trim() && sendEmailLink
                          ? 'Send Saved Report Link'
                          : 'Save Inquiry'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
