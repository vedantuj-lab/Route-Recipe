import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { OverviewPage } from './components/OverviewPage.tsx';
import { TopNav, type RouteView } from './components/TopNav.tsx';
import { PRESET_PORTFOLIOS, type PortfolioReport } from './lib/engine.ts';
import type { AnalyzeRequest } from './lib/schemas.ts';

const AnalyzerPage = lazy(() =>
  import('./components/AnalyzerPage.tsx').then((m) => ({ default: m.AnalyzerPage })),
);
const ReviewPage = lazy(() =>
  import('./components/ReviewPage.tsx').then((m) => ({ default: m.ReviewPage })),
);
const ReportPage = lazy(() =>
  import('./components/ReportPage.tsx').then((m) => ({ default: m.ReportPage })),
);
const ModelsPage = lazy(() =>
  import('./components/ModelsPage.tsx').then((m) => ({ default: m.ModelsPage })),
);
const ReportsListPage = lazy(() =>
  import('./components/ReportsListPage.tsx').then((m) => ({ default: m.ReportsListPage })),
);
const PrivacyPage = lazy(() =>
  import('./components/PrivacyPage.tsx').then((m) => ({ default: m.PrivacyPage })),
);

function parseRoute(
  pathname: string,
  search = '',
): { view: RouteView; reportId?: string; isPublicView?: boolean } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);
  const isPublicView = params.get('public') === '1';

  if (clean === '/') return { view: 'overview' };
  if (clean === '/analyze') return { view: 'analyze' };
  if (clean === '/review') return { view: 'review' };
  if (clean === '/results') return { view: 'results' };
  if (clean === '/models') return { view: 'models' };
  if (clean === '/reports') return { view: 'reports' };
  if (clean === '/privacy') return { view: 'privacy' };
  if (clean.startsWith('/report/')) {
    const id = decodeURIComponent(clean.slice('/report/'.length));
    if (id) return { view: 'report', reportId: id, isPublicView };
  }
  return { view: 'overview' };
}

export default function App() {
  const [route, setRoute] = useState<{
    view: RouteView;
    reportId?: string;
    isPublicView?: boolean;
  }>(() => parseRoute(window.location.pathname, window.location.search));
  const [draft, setDraft] = useState<AnalyzeRequest>(() => PRESET_PORTFOLIOS[0].request);
  const [reports, setReports] = useState<PortfolioReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [reportsLoadError, setReportsLoadError] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<PortfolioReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [sampleGenerating, setSampleGenerating] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);

  const navigate = useCallback((path: string) => {
    const [pathname, rawSearch] = path.split('?');
    const search = rawSearch ? `?${rawSearch}` : '';
    const fullTarget = `${pathname}${search}`;
    if (`${window.location.pathname}${window.location.search}` !== fullTarget) {
      window.history.pushState({}, '', fullTarget);
    }
    setRoute(parseRoute(pathname, search));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load saved reports list on mount
  useEffect(() => {
    let active = true;
    setReportsLoading(true);
    setReportsLoadError(null);
    fetch('/api/reports')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load saved reports.');
        return data;
      })
      .then((data) => {
        if (active && Array.isArray(data.reports)) {
          const list = data.reports as PortfolioReport[];
          setReports(list);
          setActiveReport((prev) => prev ?? list[0] ?? null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setReportsLoadError(err instanceof Error ? err.message : 'Unable to fetch saved reports.');
        }
      })
      .finally(() => {
        if (active) setReportsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load specific report when navigating to /report/:id (always fetch sanitized endpoint in public view)
  useEffect(() => {
    if (route.view !== 'report' || !route.reportId) return;

    if (!route.isPublicView) {
      const cached = reports.find((r) => r.id === route.reportId);
      if (cached) {
        setActiveReport(cached);
        setReportError(null);
        return;
      }
    }

    let active = true;
    setReportLoading(true);
    setReportError(null);
    const endpoint = `/api/reports/${encodeURIComponent(route.reportId)}${
      route.isPublicView ? '?public=1' : ''
    }`;
    fetch(endpoint)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Report not found.');
        return data.report as PortfolioReport;
      })
      .then((loaded) => {
        if (active) {
          setActiveReport(loaded);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setActiveReport(null);
          setReportError(err instanceof Error ? err.message : 'Unable to load report.');
        }
      })
      .finally(() => {
        if (active) setReportLoading(false);
      });

    return () => {
      active = false;
    };
  }, [route.view, route.reportId, route.isPublicView, reports]);

  const handleLoadPresetInAnalyzer = (request: AnalyzeRequest) => {
    setDraft(request);
    navigate('/analyze');
  };

  const handleReportGenerated = (report: PortfolioReport) => {
    setReports((prev) => [report, ...prev.filter((r) => r.id !== report.id)]);
    setActiveReport(report);
    navigate(`/report/${report.id}`);
  };

  const handleUpdateReport = (updated: PortfolioReport) => {
    setActiveReport(updated);
    setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  };

  const handleReopenInAnalyzer = (report: PortfolioReport) => {
    setDraft({
      companyName: report.companyName,
      allowCrossProvider: report.allowCrossProvider,
      qualityTolerance: report.qualityTolerance,
      simulator: report.simulator,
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
          w.recommendedModel.id !== w.currentModel.id ? w.recommendedModel.id : undefined,
        routingEnabled: w.routingEnabled,
        routingSimplePct: w.effectiveSimplePct,
        routingMediumPct: w.effectiveMediumPct,
        routingSimpleModelId: w.routingSimpleModel.id,
        routingMediumModelId: w.routingMediumModel.id,
        cacheEligible: w.cacheEligible ?? true,
        repeatedInputPct: w.repeatedInputPct ?? 60,
        cacheHitRatePct: w.cacheHitRatePct,
        batchEligible: w.batchEligible ?? false,
        batchEligiblePct: w.batchEligiblePct,
        commitmentDiscountPct: w.commitmentDiscountPct,
        notes: w.notes ?? '',
      })),
    });
    navigate('/analyze');
  };

  const handleDeleteReport = async (id: string) => {
    const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to delete optimization report.');
    }
    const nextList = reports.filter((r) => r.id !== id);
    setReports(nextList);
    if (activeReport?.id === id) {
      setActiveReport(nextList[0] ?? null);
    }
  };

  const handleGenerateSampleResults = async () => {
    setSampleError(null);
    setSampleGenerating(true);
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to generate results.');
      }
      const created = data.report as PortfolioReport;
      setReports((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
      setActiveReport(created);
    } catch (err: unknown) {
      setSampleError(err instanceof Error ? err.message : 'Unable to run cost analysis.');
    } finally {
      setSampleGenerating(false);
    }
  };

  const resolvedResultsReport = activeReport ?? reports[0] ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav activeView={route.view} onNavigate={navigate} />

      <main className="flex-1">
        <Suspense
          fallback={
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-4 animate-pulse">
              <div className="h-8 bg-slate-200 rounded w-1/3" />
              <div className="h-32 bg-white border border-slate-200 rounded-xl" />
            </div>
          }
        >
        {route.view === 'overview' && (
          <OverviewPage
            onNavigate={navigate}
            onLoadPresetInAnalyzer={handleLoadPresetInAnalyzer}
          />
        )}

        {route.view === 'analyze' && (
          <AnalyzerPage
            draft={draft}
            onUpdateDraft={setDraft}
            onReportGenerated={handleReportGenerated}
            onNavigate={navigate}
          />
        )}

        {route.view === 'review' && (
          <ReviewPage
            draft={draft}
            onUpdateDraft={setDraft}
            onReportGenerated={handleReportGenerated}
            onNavigate={navigate}
          />
        )}

        {route.view === 'results' && (
          <>
            {reportsLoading && !resolvedResultsReport ? (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-4 animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/3" />
                <div className="grid grid-cols-4 gap-4">
                  <div className="h-24 bg-white border border-slate-200 rounded-xl" />
                  <div className="h-24 bg-white border border-slate-200 rounded-xl" />
                  <div className="h-24 bg-white border border-slate-200 rounded-xl" />
                  <div className="h-24 bg-white border border-slate-200 rounded-xl" />
                </div>
              </div>
            ) : !resolvedResultsReport ? (
              <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-5">
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  No Optimization Results Generated Yet
                </h1>
                <p className="text-sm sm:text-base text-slate-600">
                  Configure your LLM workloads in the Cost Analyzer or run a live deterministic
                  audit on your current staged draft to populate the full results dashboard, charts,
                  and scenario matrix.
                </p>
                {sampleError && (
                  <div
                    role="alert"
                    className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg"
                  >
                    {sampleError}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={sampleGenerating}
                    onClick={handleGenerateSampleResults}
                    className="px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer"
                  >
                    {sampleGenerating ? 'Running Audit...' : 'Analyze Current Staged Portfolio'}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/analyze')}
                    className="px-5 py-2.5 min-h-[44px] text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    Customize Workloads (/analyze)
                  </button>
                </div>
              </div>
            ) : (
              <ReportPage
                key={resolvedResultsReport.id}
                report={resolvedResultsReport}
                allReports={reports}
                isResultsRoute
                onSelectReportId={(id) => {
                  const found = reports.find((r) => r.id === id);
                  if (found) setActiveReport(found);
                }}
                onUpdateReport={handleUpdateReport}
                onReopenInAnalyzer={handleReopenInAnalyzer}
                onNavigate={navigate}
              />
            )}
          </>
        )}

        {route.view === 'models' && <ModelsPage />}

        {route.view === 'reports' && (
          <ReportsListPage
            reports={reports}
            loading={reportsLoading}
            loadError={reportsLoadError}
            onOpenReport={(report) => {
              setActiveReport(report);
              navigate(`/report/${report.id}`);
            }}
            onDeleteReport={handleDeleteReport}
            onNavigate={navigate}
          />
        )}

        {route.view === 'report' && (
          <>
            {reportLoading ? (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-4 animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/3" />
                <div className="h-32 bg-white border border-slate-200 rounded-xl" />
              </div>
            ) : reportError || !activeReport ? (
              <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Optimization Receipt Not Found
                </h1>
                <p className="text-sm text-slate-600">
                  {reportError || 'This report ID does not exist or has been removed.'}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/analyze')}
                  className="px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                >
                  Run a New Cost Audit
                </button>
              </div>
            ) : (
              <ReportPage
                key={`${activeReport.id}-${route.isPublicView ? 'pub' : 'own'}`}
                report={activeReport}
                isPublicView={Boolean(route.isPublicView)}
                onUpdateReport={handleUpdateReport}
                onReopenInAnalyzer={handleReopenInAnalyzer}
                onNavigate={navigate}
              />
            )}
          </>
        )}

        {route.view === 'privacy' && <PrivacyPage />}
        </Suspense>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-display font-semibold text-slate-800">RouteReceipt</span> · Your AI
            Bill Has a Better Option.
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            {[
              { label: 'Overview', path: '/' },
              { label: 'Analyze', path: '/analyze' },
              { label: 'Review', path: '/review' },
              { label: 'Results', path: '/results' },
              { label: 'Model Catalog', path: '/models' },
              { label: 'Saved Reports', path: '/reports' },
              { label: 'Privacy', path: '/privacy' },
            ].map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.path);
                }}
                className="hover:text-slate-900 transition-colors"
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
