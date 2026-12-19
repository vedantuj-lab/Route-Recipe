import type { PortfolioReport } from './engine.ts';

export function formatUsd(amount: number, decimals = 2): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  return `${sign}$${abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2)}B`;
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}K`;
  }
  return value.toLocaleString('en-US');
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function downloadReportCsv(report: PortfolioReport): void {
  const headers = [
    'Workload',
    'Category',
    'Current Model',
    'Recommended Model',
    'Monthly Input Tokens',
    'Monthly Output Tokens',
    'Baseline Monthly (USD)',
    'Replacement Savings (USD)',
    'Routing Savings (USD)',
    'Caching Savings (USD)',
    'Batch Savings (USD)',
    'Commitment Savings (USD)',
    'Optimized Monthly (USD)',
    'Savings (%)',
  ];

  const rows = report.workloads.map((w) => [
    `"${w.name.replaceAll('"', '""')}"`,
    w.category,
    `"${w.currentModel.provider} ${w.currentModel.name}"`,
    `"${w.recommendedModel.provider} ${w.recommendedModel.name}"`,
    w.monthlyInputTokens,
    w.monthlyOutputTokens,
    w.baselineMonthly.toFixed(2),
    w.replacementSavings.toFixed(2),
    w.routingSavings.toFixed(2),
    w.cachingSavings.toFixed(2),
    w.batchSavings.toFixed(2),
    w.commitmentSavings.toFixed(2),
    w.optimizedMonthly.toFixed(2),
    w.savingsPercent.toFixed(1),
  ]);

  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `routereceipt-${report.id}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadReportJson(report: PortfolioReport): void {
  const blob = new Blob([JSON.stringify(report, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `routereceipt-${report.id}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}
