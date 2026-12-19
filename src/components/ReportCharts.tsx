import { useMemo, useState } from 'react';
import type { PortfolioReport } from '../lib/engine.ts';
import { formatUsd } from '../lib/format.ts';

interface ReportChartsProps {
  report: PortfolioReport;
}

export function ReportCharts({ report }: ReportChartsProps) {
  const [hoveredWorkloadId, setHoveredWorkloadId] = useState<string | null>(null);
  const [hoveredScenarioId, setHoveredScenarioId] = useState<string | null>(null);

  const baselineVsOptimizedMax = Math.max(
    report.baselineMonthly,
    report.verifiedOptimizedMonthly,
    report.optimizedMonthly,
    1,
  );

  const workloadMax = useMemo(() => {
    return Math.max(
      ...report.workloads.map((w) => Math.max(w.baselineMonthly, w.optimizedMonthly)),
      1,
    );
  }, [report.workloads]);

  const strategyBars = useMemo(() => {
    const items = [
      {
        id: 'replacement',
        label: 'Model Replacement',
        amount: report.breakdown.replacementSavings,
        color: 'bg-blue-700',
      },
      {
        id: 'routing',
        label: 'Mixed-Model Routing',
        amount: report.breakdown.routingSavings,
        color: 'bg-indigo-600',
      },
      {
        id: 'caching',
        label: 'Prompt Caching',
        amount: report.breakdown.cachingSavings,
        color: 'bg-emerald-600',
      },
      {
        id: 'batch',
        label: 'Async Batch API',
        amount: report.breakdown.batchSavings,
        color: 'bg-teal-600',
      },
    ];

    if (report.simulator.enableCommitmentDiscount && report.breakdown.commitmentSavings > 0) {
      items.push({
        id: 'commitment',
        label: 'Commitment Overlay (Hypothetical)',
        amount: report.breakdown.commitmentSavings,
        color: 'bg-amber-600',
      });
    }

    return items;
  }, [report]);

  const strategyMax = Math.max(...strategyBars.map((s) => Math.abs(s.amount)), 1);

  const providerAggregation = useMemo(() => {
    const map = new Map<
      string,
      { provider: string; baseline: number; optimized: number; workloadCount: number }
    >();

    for (const w of report.workloads) {
      const curProv = w.currentModel.provider;
      const curEntry = map.get(curProv) ?? {
        provider: curProv,
        baseline: 0,
        optimized: 0,
        workloadCount: 0,
      };
      curEntry.baseline += w.baselineMonthly;
      curEntry.workloadCount += 1;
      map.set(curProv, curEntry);

      const recProv = w.recommendedModel.provider;
      const recEntry = map.get(recProv) ?? {
        provider: recProv,
        baseline: 0,
        optimized: 0,
        workloadCount: 0,
      };
      recEntry.optimized += w.optimizedMonthly;
      map.set(recProv, recEntry);
    }

    return Array.from(map.values()).sort(
      (a, b) => Math.max(b.baseline, b.optimized) - Math.max(a.baseline, a.optimized),
    );
  }, [report.workloads]);

  const providerMax = Math.max(
    ...providerAggregation.map((p) => Math.max(p.baseline, p.optimized)),
    1,
  );

  const scenarioBars = useMemo(() => {
    const list = [
      {
        id: 'BASELINE',
        label: 'Current Baseline',
        monthlyExpenditure: report.baselineMonthly,
        monthlySavings: 0,
        savingsPercent: 0,
      },
      ...report.scenarios.map((s) => ({
        id: s.id,
        label: s.label,
        monthlyExpenditure: s.monthlyExpenditure,
        monthlySavings: s.monthlySavings,
        savingsPercent: s.savingsPercent,
      })),
    ];
    return list;
  }, [report]);

  const scenarioMax = Math.max(...scenarioBars.map((s) => s.monthlyExpenditure), 1);

  const hoveredWorkload = report.workloads.find((w) => w.id === hoveredWorkloadId);
  const hoveredScenario = scenarioBars.find((s) => s.id === hoveredScenarioId);

  return (
    <section aria-label="Cost and Savings Visualizations" className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Cost, Attribution & Provider Visualizations
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">
          All charts compute live from your verified workload receipt and reflect interactive
          simulator switches immediately.
        </p>
      </div>

      {/* Row 1: Current vs Optimized + Savings by Strategy */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Current vs Optimized Cost */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Current vs. Optimized Expenditure
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Monthly and annualized run-rate comparison (USD)
              </p>
            </div>
            <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
              -{report.savingsPercent}% net
            </span>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Current Monthly Baseline</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatUsd(report.baselineMonthly)}/mo ({formatUsd(report.baselineAnnual)}/yr)
                </span>
              </div>
              <div className="h-7 bg-slate-100 rounded-md overflow-hidden">
                <div
                  className="h-full bg-slate-700 rounded-md transition-all duration-200"
                  style={{
                    width: `${Math.max(report.baselineMonthly > 0 ? 4 : 0, (report.baselineMonthly / baselineVsOptimizedMax) * 100)}%`,
                  }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Verified Optimized Monthly</span>
                <span className="font-mono font-semibold text-blue-700 tabular-nums">
                  {formatUsd(report.verifiedOptimizedMonthly)}/mo (
                  {formatUsd(report.verifiedOptimizedAnnual)}/yr)
                </span>
              </div>
              <div className="h-7 bg-slate-100 rounded-md overflow-hidden">
                <div
                  className="h-full bg-blue-700 rounded-md transition-all duration-200"
                  style={{
                    width: `${Math.max(report.verifiedOptimizedMonthly > 0 ? 3 : 0, (report.verifiedOptimizedMonthly / baselineVsOptimizedMax) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {report.simulator.enableCommitmentDiscount && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-amber-800">
                    With {report.commitmentOverlay.pct}% Hypothetical Overlay
                  </span>
                  <span className="font-mono font-semibold text-amber-800 tabular-nums">
                    {formatUsd(report.optimizedMonthly)}/mo ({formatUsd(report.optimizedAnnual)}/yr)
                  </span>
                </div>
                <div className="h-7 bg-slate-100 rounded-md overflow-hidden">
                  <div
                    className="h-full bg-amber-600 rounded-md transition-all duration-200"
                    style={{
                      width: `${Math.max(report.optimizedMonthly > 0 ? 3 : 0, (report.optimizedMonthly / baselineVsOptimizedMax) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Net Monthly Reduction</span>
            <span className="font-mono font-semibold text-emerald-700 tabular-nums">
              -{formatUsd(report.totalMonthlySavings)}/mo ({formatUsd(report.totalAnnualSavings)}
              /yr)
            </span>
          </div>
        </div>

        {/* Chart 2: Savings by Optimization Strategy */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Savings by Optimization Strategy
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Sequential attribution across non-overlapping pipeline stages
            </p>
          </div>

          <div className="space-y-3.5">
            {strategyBars.map((item) => {
              const pctOfSavings =
                report.totalMonthlySavings > 0
                  ? Math.round((item.amount / report.totalMonthlySavings) * 1000) / 10
                  : 0;
              const width =
                item.amount > 0 ? Math.max(3, (item.amount / strategyMax) * 100) : 0;

              return (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="font-mono text-slate-900 tabular-nums">
                      -{formatUsd(item.amount)}/mo{' '}
                      <span className="text-slate-500">({pctOfSavings}%)</span>
                    </span>
                  </div>
                  <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${item.color}`}
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 2: Savings by Workload + Provider Expenditure */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 3: Savings by Workload */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Savings by Workload
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Baseline (slate) vs. optimized spend (emerald) per endpoint
              </p>
            </div>
            {hoveredWorkload && (
              <div className="text-right text-xs font-mono text-emerald-700 tabular-nums">
                -{formatUsd(hoveredWorkload.totalMonthlySavings)} ({hoveredWorkload.savingsPercent}%)
              </div>
            )}
          </div>

          <div className="space-y-3.5 max-h-80 overflow-y-auto pr-1">
            {report.workloads.map((w) => {
              const baseW =
                w.baselineMonthly > 0
                  ? Math.max(3, (w.baselineMonthly / workloadMax) * 100)
                  : 0;
              const optW =
                w.optimizedMonthly > 0
                  ? Math.max(2, (w.optimizedMonthly / workloadMax) * 100)
                  : 0;

              return (
                <div
                  key={w.id}
                  onMouseEnter={() => setHoveredWorkloadId(w.id)}
                  onMouseLeave={() => setHoveredWorkloadId(null)}
                  className="space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-800 truncate">{w.name}</span>
                    <span className="font-mono text-slate-700 tabular-nums shrink-0">
                      {formatUsd(w.baselineMonthly)} →{' '}
                      <span className="font-semibold text-emerald-700">
                        {formatUsd(w.optimizedMonthly)}
                      </span>{' '}
                      <span className="text-emerald-700">(-{w.savingsPercent}%)</span>
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2.5 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-slate-400 rounded-sm transition-all duration-200"
                        style={{ width: `${baseW}%` }}
                        title={`Baseline: ${formatUsd(w.baselineMonthly)}/mo`}
                      />
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-sm transition-all duration-200"
                        style={{ width: `${optW}%` }}
                        title={`Optimized: ${formatUsd(w.optimizedMonthly)}/mo`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chart 4: Provider Expenditure */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Provider Expenditure Distribution
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Current monthly spend by originating provider vs. projected spend by recommended target
              provider
            </p>
          </div>

          <div className="space-y-4">
            {providerAggregation.map((row) => {
              const basePct =
                row.baseline > 0 ? Math.max(3, (row.baseline / providerMax) * 100) : 0;
              const optPct =
                row.optimized > 0 ? Math.max(3, (row.optimized / providerMax) * 100) : 0;

              return (
                <div key={row.provider} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{row.provider}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      Current {formatUsd(row.baseline)} · Target{' '}
                      <span className="font-semibold text-blue-700">
                        {formatUsd(row.optimized)}
                      </span>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 items-center">
                    <div className="h-3 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-slate-500 rounded-sm transition-all duration-200"
                        style={{ width: `${basePct}%` }}
                      />
                    </div>
                    <div className="h-3 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-blue-700 rounded-sm transition-all duration-200"
                        style={{ width: `${optPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center gap-5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-500 inline-block" />
              Current Provider Spend
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-700 inline-block" />
              Optimized Target Provider
            </span>
          </div>
        </div>
      </div>

      {/* Row 3: Scenario Comparison Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Scenario Spend & Savings Comparison
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Monthly expenditure across Current Baseline, Conservative, Balanced, and Aggressive
              verified execution modes
            </p>
          </div>
          {hoveredScenario && (
            <div className="font-mono text-xs text-slate-700 tabular-nums">
              {hoveredScenario.label}: {formatUsd(hoveredScenario.monthlyExpenditure)}/mo
              {hoveredScenario.id !== 'BASELINE'
                ? ` (-${hoveredScenario.savingsPercent}%)`
                : ''}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end pt-2">
          {scenarioBars.map((sc) => {
            const barHeightPct =
              sc.monthlyExpenditure > 0
                ? Math.max(8, Math.round((sc.monthlyExpenditure / scenarioMax) * 100))
                : 4;
            const barColor =
              sc.id === 'BASELINE'
                ? 'bg-slate-600'
                : sc.id === 'CONSERVATIVE'
                  ? 'bg-blue-600'
                  : sc.id === 'BALANCED'
                    ? 'bg-blue-700'
                    : 'bg-emerald-600';

            return (
              <div
                key={sc.id}
                onMouseEnter={() => setHoveredScenarioId(sc.id)}
                onMouseLeave={() => setHoveredScenarioId(null)}
                className="flex flex-col justify-end space-y-2 p-3 border border-slate-100 rounded-lg bg-slate-50/40"
              >
                <div className="h-32 flex items-end justify-center px-4">
                  <div
                    className={`w-full max-w-[84px] rounded-t-md transition-all duration-200 ${barColor}`}
                    style={{ height: `${barHeightPct}%` }}
                  />
                </div>
                <div className="pt-2 border-t border-slate-200 text-center space-y-0.5">
                  <div className="text-xs font-semibold text-slate-900">{sc.label}</div>
                  <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatUsd(sc.monthlyExpenditure)}/mo
                  </div>
                  <div className="font-mono text-xs text-emerald-700 tabular-nums">
                    {sc.id === 'BASELINE'
                      ? 'Unoptimized baseline'
                      : `-${sc.savingsPercent}% (-${formatUsd(sc.monthlySavings)})`}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
