import { ExternalLink, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { PortfolioReport } from '../lib/engine.ts';
import { formatDateTime, formatUsd } from '../lib/format.ts';

interface ReportsListPageProps {
  reports: PortfolioReport[];
  loading: boolean;
  loadError?: string | null;
  onOpenReport: (report: PortfolioReport) => void;
  onDeleteReport: (id: string) => Promise<void>;
  onNavigate: (path: string) => void;
}

export function ReportsListPage({
  reports,
  loading,
  loadError,
  onOpenReport,
  onDeleteReport,
  onNavigate,
}: ReportsListPageProps) {
  const [query, setQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = reports.filter((r) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return `${r.companyName} ${r.id} ${r.qualityTolerance}`.toLowerCase().includes(q);
  });

  const handleDelete = async (id: string) => {
    setActionError(null);
    setDeletingId(id);
    try {
      await onDeleteReport(id);
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete report.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Saved Optimization Receipts
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-1.5">
            Shareable cost intelligence audits persisted on the RouteReceipt server.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="text"
            aria-label="Search saved reports"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by company or ID..."
            className="px-3 py-2 min-h-[40px] text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-blue-700"
          />
          <button
            type="button"
            onClick={() => onNavigate('/analyze')}
            className="px-4 py-2 min-h-[40px] text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap cursor-pointer"
          >
            New Audit
          </button>
        </div>
      </div>

      {(loadError || actionError) && (
        <div
          role="alert"
          className="p-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl"
        >
          {actionError || loadError}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 animate-pulse">
          <div className="h-10 bg-slate-100 rounded" />
          <div className="h-10 bg-slate-100 rounded" />
          <div className="h-10 bg-slate-100 rounded" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            No Optimization Reports Found
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            {query.trim()
              ? 'No saved reports match your search query. Clear the search box or create a new audit.'
              : 'Run a new workload cost audit in the analyzer to generate a shareable RouteReceipt breakdown.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {query.trim() && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="px-4 py-2.5 min-h-[42px] text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Clear Search
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/analyze')}
              className="px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
            >
              Create First Audit
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="py-3 px-4">Organization</th>
                  <th className="py-3 px-4">Receipt ID · Date</th>
                  <th className="py-3 px-4 text-right">Workloads</th>
                  <th className="py-3 px-4 text-right">Baseline / mo</th>
                  <th className="py-3 px-4 text-right">Verified / mo</th>
                  <th className="py-3 px-4 text-right">Annual Savings</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenReport(r)}
                        className="font-semibold text-slate-900 hover:text-blue-700 text-left cursor-pointer"
                      >
                        {r.companyName}
                      </button>
                      <div className="text-xs text-slate-500 capitalize">
                        {r.qualityTolerance} ·{' '}
                        {r.allowCrossProvider ? 'Cross-provider' : 'Same-provider'} ·{' '}
                        <span className={r.isPublic ? 'text-blue-700 font-medium' : ''}>
                          {r.isPublic ? 'Public link enabled' : 'Private'}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                      {r.id} · {formatDateTime(r.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {r.workloads.length}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatUsd(r.baselineMonthly)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatUsd(r.verifiedOptimizedMonthly ?? r.optimizedMonthly)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                      {formatUsd(r.verifiedAnnualSavings ?? r.totalAnnualSavings)} (-
                      {r.verifiedSavingsPercent ?? r.savingsPercent}%)
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenReport(r)}
                          aria-label={`Open ${r.companyName}`}
                          className="p-2 min-w-[36px] min-h-[36px] text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === r.id}
                          onClick={() => handleDelete(r.id)}
                          aria-label={`Delete ${r.companyName}`}
                          className="p-2 min-w-[36px] min-h-[36px] text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
