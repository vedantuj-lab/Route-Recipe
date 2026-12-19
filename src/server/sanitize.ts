import type { PortfolioReport } from '../lib/engine.ts';
import { redactSensitiveString } from './errors.ts';

export const PUBLIC_REPORT_VISIBILITY_POLICY = {
  publiclyVisible: [
    'Organization label and Receipt ID / creation timestamp',
    'Aggregate monthly and annual baseline vs. optimized spend & savings',
    'Per-workload model selections, token volume shapes, routing splits, and cost breakdowns',
    'Three-tier verified model recommendations, scenarios, pricing source URLs, assumptions, and limitations',
  ],
  withheldFromPublic: [
    'Internal workload engineering notes and custom SLA annotations',
    'Contact names, work email addresses, roles, and lead inquiry notes',
    'Server API keys, authentication tokens, and internal database share tokens',
  ],
} as const;

export function sanitizeReportForPublic(report: PortfolioReport): PortfolioReport {
  const sanitizedCompany = redactSensitiveString(report.companyName);
  return {
    ...report,
    companyName: sanitizedCompany,
    workloads: report.workloads.map((w) => ({
      ...w,
      name: redactSensitiveString(w.name),
      notes: undefined,
      leverNotes: w.leverNotes.map((n) => redactSensitiveString(n)),
    })),
    recommendations: report.recommendations.map((r) => redactSensitiveString(r)),
    aiReview: report.aiReview
      ? {
          ...report.aiReview,
          executiveSummary: redactSensitiveString(report.aiReview.executiveSummary),
          routingPolicy: redactSensitiveString(report.aiReview.routingPolicy),
          cachingStrategy: redactSensitiveString(report.aiReview.cachingStrategy),
          promptAndBatchTactics: report.aiReview.promptAndBatchTactics.map((t) =>
            redactSensitiveString(t),
          ),
          riskGuardrails: report.aiReview.riskGuardrails.map((g) => redactSensitiveString(g)),
        }
      : report.aiReview,
  };
}
