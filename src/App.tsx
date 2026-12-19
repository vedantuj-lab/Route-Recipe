import { useCallback, useEffect, useState } from 'react';
import { AnalyzerPage } from './components/AnalyzerPage.tsx';
import { ModelsPage } from './components/ModelsPage.tsx';
import { OverviewPage } from './components/OverviewPage.tsx';
import { PrivacyPage } from './components/PrivacyPage.tsx';
import { ReportPage } from './components/ReportPage.tsx';
import { ReportsListPage } from './components/ReportsListPage.tsx';
import { TopNav, type RouteView } from './components/TopNav.tsx';
import { PRESET_PORTFOLIOS, type PortfolioReport } from './lib/engine.ts';
import type { AnalyzeRequest } from './lib/schemas.ts';

function parseRoute(pathname: string): { view: RouteView; reportId?: string } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return { view: 'overview' };
  if (clean === '/analyze' || clean === '/review') return { view: 'analyze' };
  if (clean === '/models') return { view: 'models' };
  if (clean === '/reports' || clean === '/results') return { view: 'reports' };
  if (clean === '/privacy') return { view: 'privacy' };
  if (clean.startsWith('/report/')) {
    const id = decodeURIComponent(clean.slice('/report/'.length));
    if (id) return { view: 'report', reportId: id };
  }
  return { view: 'overview' };
}

export default function App() {
  const [route, setRoute] = useState<{ view: RouteView; reportId?: string }>(() =>
    parseRoute(window.location.pathname),
  );
  const [draft, setDraft] = useState<AnalyzeRequest>(() => PRESET_PORTFOLIOS[0].request);
  const [reports, setReports] = useState<PortfolioReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [activeReport, setActiveReport] = useState<PortfolioReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const navigate = useCallback((path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(parseRoute(path));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load saved reports list on mount
  useEffect(() => {
    let active = true;
    setReportsLoading(true);
    fetch('/api/reports')
      .then((res) => res.json())
      .then((data) => {
        if (active && Array.isArray(data.reports)) {
          setReports(data.reports as PortfolioReport[]);
        }
      })
      .catch((err) => {
        console.error('Failed to fetch reports:', err);
      })
      .finally(() => {
        if (active) setReportsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load specific report when navigating to /report/:id
  useEffect(() => {
    if (route.view !== 'report' || !route.reportId) return;

    const cached = reports.find((r) => r.id === route.reportId);
    if (cached) {
      setActiveReport(cached);
      setReportError(null);
      return;
    }

    let active = true;
    setReportLoading(true);
    setReportError(null);
    fetch(`/api/reports/${encodeURIComponent(route.reportId)}`)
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
  }, [route.view, route.reportId, reports]);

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
        targetModelId: w.recommendedModel.id,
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
    if (res.ok) {
      setReports((prev) => prev.filter((r) => r.id !== id));
      if (activeReport?.id === id) {
        setActiveReport(null);
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav activeView={route.view} onNavigate={navigate} />

      <main className="flex-1">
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
          />
        )}

        {route.view === 'models' && <ModelsPage />}

        {route.view === 'reports' && (
          <ReportsListPage
            reports={reports}
            loading={reportsLoading}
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
                report={activeReport}
                onUpdateReport={handleUpdateReport}
                onReopenInAnalyzer={handleReopenInAnalyzer}
                onNavigate={navigate}
              />
            )}
          </>
        )}

        {route.view === 'privacy' && <PrivacyPage />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-display font-semibold text-slate-800">RouteReceipt</span> · Your AI
            Bill Has a Better Option.
          </div>
          <div className="flex items-center gap-6">
            <a
              href="/analyze"
              onClick={(e) => {
                e.preventDefault();
                navigate('/analyze');
              }}
              className="hover:text-slate-900"
            >
              Cost Analyzer
            </a>
            <a
              href="/models"
              onClick={(e) => {
                e.preventDefault();
                navigate('/models');
              }}
              className="hover:text-slate-900"
            >
              Model Catalog
            </a>
            <a
              href="/reports"
              onClick={(e) => {
                e.preventDefault();
                navigate('/reports');
              }}
              className="hover:text-slate-900"
            >
              Saved Reports
            </a>
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                navigate('/privacy');
              }}
              className="hover:text-slate-900"
            >
              Privacy
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
