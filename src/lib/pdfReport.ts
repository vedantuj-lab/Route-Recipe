import { jsPDF } from 'jspdf';
import type { PortfolioReport } from './engine.ts';
import { formatCompactNumber, formatDateTime, formatUsd } from './format.ts';

interface PdfExportOptions {
  isPublicView?: boolean;
}

const PAGE_WIDTH = 210; // A4 mm
const PAGE_HEIGHT = 297;
const MARGIN_X = 16;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const TOP_Y = 22;
const BOTTOM_LIMIT = 278;

function safeAscii(text: string): string {
  // jsPDF standard Helvetica handles Latin-1 reliably; replace arrows/bullets/em-dashes cleanly
  return text
    .replace(/→/g, '->')
    .replace(/·/g, '|')
    .replace(/—/g, '-')
    .replace(/–/g, '-')
    .replace(/•/g, '*')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, ' ');
}

export function buildPdfDocument(
  report: PortfolioReport,
  options: PdfExportOptions = {},
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = TOP_Y;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > BOTTOM_LIMIT) {
      doc.addPage();
      y = TOP_Y;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(14);
    y += 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(safeAscii(title), MARGIN_X, y);
    y += 2;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(MARGIN_X, y, PAGE_WIDTH - MARGIN_X, y);
    y += 5;
  };

  const drawParagraph = (text: string, fontSize = 9.5, color: [number, number, number] = [51, 65, 85]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(safeAscii(text), CONTENT_WIDTH) as string[];
    const lineHeight = fontSize * 0.44;
    for (const line of lines) {
      ensureSpace(lineHeight + 1.5);
      doc.text(line, MARGIN_X, y);
      y += lineHeight;
    }
    y += 1.5;
  };

  const drawBullet = (text: string, fontSize = 9) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(safeAscii(text), CONTENT_WIDTH - 5) as string[];
    const lineHeight = fontSize * 0.45;
    ensureSpace(lineHeight * Math.min(2, lines.length) + 1.5);
    lines.forEach((line, idx) => {
      ensureSpace(lineHeight + 1);
      if (idx === 0) {
        doc.text('-', MARGIN_X + 1.5, y);
      }
      doc.text(line, MARGIN_X + 5, y);
      y += lineHeight;
    });
    y += 1;
  };

  // --- Cover / Header Banner ---
  doc.setFillColor(15, 23, 42);
  doc.rect(MARGIN_X, 12, CONTENT_WIDTH, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text('RouteReceipt', MARGIN_X + 6, 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(191, 219, 254);
  doc.text('Your AI Bill Has a Better Option.', MARGIN_X + 6, 27);

  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  doc.text(safeAscii(`Receipt ID: ${report.id}`), PAGE_WIDTH - MARGIN_X - 6, 20.5, {
    align: 'right',
  });
  doc.text(
    safeAscii(`Generated: ${formatDateTime(report.createdAt)}`),
    PAGE_WIDTH - MARGIN_X - 6,
    26.5,
    { align: 'right' },
  );
  doc.text(
    safeAscii(
      options.isPublicView ? 'Public Sanitized Edition' : report.isPublic ? 'Public Link Enabled' : 'Private Receipt',
    ),
    PAGE_WIDTH - MARGIN_X - 6,
    32,
    { align: 'right' },
  );

  y = 44;

  // Title & Policy Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(safeAscii(`${report.companyName} - LLM Cost Optimization Report`), MARGIN_X, y);
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    safeAscii(
      `Quality Tolerance: ${report.qualityTolerance} | Routing Scope: ${report.allowCrossProvider ? 'Cross-provider enabled' : 'Same-provider constrained'} | Workloads: ${report.workloads.length}`,
    ),
    MARGIN_X,
    y,
  );
  y += 7;

  // --- Executive Summary KPI Box Grid ---
  drawSectionHeading('1. Executive Summary');
  ensureSpace(26);
  const boxW = (CONTENT_WIDTH - 9) / 4;
  const kpis = [
    {
      label: 'Current Monthly',
      value: formatUsd(report.baselineMonthly),
      sub: `${formatUsd(report.baselineAnnual)} / yr`,
      highlight: false,
    },
    {
      label: 'Verified Optimized',
      value: formatUsd(report.verifiedOptimizedMonthly),
      sub: `${formatUsd(report.verifiedOptimizedAnnual)} / yr`,
      highlight: false,
    },
    {
      label: 'Verified Monthly Savings',
      value: `-${formatUsd(report.verifiedMonthlySavings)}`,
      sub: `${report.verifiedSavingsPercent}% reduction`,
      highlight: true,
    },
    {
      label: 'Verified Annual Savings',
      value: formatUsd(report.verifiedAnnualSavings),
      sub: `${report.workloads.length} workloads analyzed`,
      highlight: true,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const bx = MARGIN_X + idx * (boxW + 3);
    doc.setFillColor(kpi.highlight ? 236 : 248, kpi.highlight ? 253 : 250, kpi.highlight ? 245 : 252);
    doc.setDrawColor(kpi.highlight ? 167 : 226, kpi.highlight ? 243 : 232, kpi.highlight ? 208 : 240);
    doc.roundedRect(bx, y, boxW, 20, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(safeAscii(kpi.label), bx + 3, y + 5.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(kpi.highlight ? 4 : 15, kpi.highlight ? 120 : 23, kpi.highlight ? 87 : 42);
    doc.text(safeAscii(kpi.value), bx + 3, y + 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(safeAscii(kpi.sub), bx + 3, y + 17);
  });
  y += 25;

  if (report.aiReview?.executiveSummary) {
    drawParagraph(`AI Architecture Summary (${report.aiReview.modelUsed}): ${report.aiReview.executiveSummary}`);
  }

  // --- Savings Attribution ---
  drawSectionHeading('2. Savings Attribution (Single-Pass Pipeline, Zero Double-Counting)');
  const attributionRows: Array<[string, string]> = [
    ['Stage 0 - Starting Monthly Baseline', formatUsd(report.baselineMonthly)],
    ['Stage 1 - Model Replacement Savings', `-${formatUsd(report.breakdown.replacementSavings)}`],
    ['Stage 2 - Mixed-Model Routing Savings', `-${formatUsd(report.breakdown.routingSavings)}`],
    ['Stage 3 - Input Prompt Caching Savings', `-${formatUsd(report.breakdown.cachingSavings)}`],
    ['Stage 4 - Async Batch API Savings', `-${formatUsd(report.breakdown.batchSavings)}`],
    ['Net Verified Optimized Monthly Expenditure', formatUsd(report.verifiedOptimizedMonthly)],
  ];
  if (report.commitmentOverlay) {
    attributionRows.push([
      `Optional Hypothetical Commitment (${report.commitmentOverlay.pct}% Enterprise Note)`,
      `-${formatUsd(report.commitmentOverlay.hypotheticalMonthlySavings)} (-> ${formatUsd(report.commitmentOverlay.projectedMonthlyWithCommitment)}/mo)`,
    ]);
  }

  attributionRows.forEach(([label, val], idx) => {
    ensureSpace(6.5);
    const isTotal = idx === attributionRows.length - 1 || idx === 5;
    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(MARGIN_X, y - 3.5, CONTENT_WIDTH, 5.8, 'F');
    }
    doc.setFont('helvetica', isTotal ? 'bold' : 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(safeAscii(label), MARGIN_X + 2, y);
    doc.text(safeAscii(val), PAGE_WIDTH - MARGIN_X - 2, y, { align: 'right' });
    y += 5.8;
  });
  y += 2;

  // --- Scenario Comparison ---
  if (report.scenarios && report.scenarios.length > 0) {
    drawSectionHeading('3. Scenario Comparison (Conservative | Balanced | Aggressive)');
    report.scenarios.forEach((sc) => {
      ensureSpace(24);
      doc.setDrawColor(226, 232, 240);
      doc.setFillColor(248, 250, 252);
      doc.roundedRect(MARGIN_X, y, CONTENT_WIDTH, 20, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(29, 78, 216);
      doc.text(safeAscii(sc.id), MARGIN_X + 3, y + 5.5);

      doc.setTextColor(4, 120, 87);
      doc.text(
        safeAscii(
          `Monthly: ${formatUsd(sc.monthlyExpenditure)} | Savings: -${formatUsd(sc.monthlySavings)}/mo (-${sc.savingsPercent}%) | Annual Saved: ${formatUsd(sc.annualSavings)}`,
        ),
        PAGE_WIDTH - MARGIN_X - 3,
        y + 5.5,
        { align: 'right' },
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);
      const qLines = doc.splitTextToSize(
        safeAscii(`Quality: ${sc.qualityImplications} | Performance: ${sc.performanceImplications}`),
        CONTENT_WIDTH - 6,
      ) as string[];
      qLines.slice(0, 2).forEach((line, i) => {
        doc.text(line, MARGIN_X + 3, y + 10.5 + i * 4);
      });
      y += 22.5;
    });
  }

  // --- Per-Workload Cost & Model Comparison ---
  drawSectionHeading('4. Workload Expenditure & Verified Model Comparison');
  report.workloads.forEach((w, index) => {
    ensureSpace(34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(
      safeAscii(`${index + 1}. ${w.name} (${w.category})`),
      MARGIN_X,
      y,
    );
    y += 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      safeAscii(
        `Volume: ${w.monthlyRequests.toLocaleString()} req/mo (${formatCompactNumber(w.monthlyInputTokens)} in / ${formatCompactNumber(w.monthlyOutputTokens)} out tokens) | Split: ${w.effectiveSimplePct}%/${w.effectiveMediumPct}%/${w.effectiveComplexPct}%`,
      ),
      MARGIN_X,
      y,
    );
    y += 4.5;

    doc.text(
      safeAscii(
        `Models: ${w.currentModel.provider} ${w.currentModel.name} (${w.currentModel.officialModelId}) -> ${w.recommendedModel.provider} ${w.recommendedModel.name} (${w.recommendedModel.officialModelId})`,
      ),
      MARGIN_X,
      y,
    );
    y += 4.5;

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(4, 120, 87);
    doc.text(
      safeAscii(
        `Baseline: ${formatUsd(w.baselineMonthly)}/mo -> Optimized: ${formatUsd(w.optimizedMonthly)}/mo | Savings: -${formatUsd(w.totalMonthlySavings)}/mo (${w.savingsPercent}%)`,
      ),
      MARGIN_X,
      y,
    );
    y += 5;

    if (w.modelRecommendations) {
      const tiers = [
        w.modelRecommendations.bestQuality,
        w.modelRecommendations.bestBalance,
        w.modelRecommendations.lowestSuitableCost,
      ];
      tiers.forEach((rec) => {
        ensureSpace(9);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(51, 65, 85);
        const line = `  [${rec.category}] ${rec.alternativeModelName} (${rec.model.officialModelId}): ${formatUsd(rec.estimatedMonthlySpend)}/mo | Savings ${rec.estimatedMonthlySavings >= 0 ? `-${formatUsd(rec.estimatedMonthlySavings)}` : `+${formatUsd(Math.abs(rec.estimatedMonthlySavings))}`} (${rec.savingsPercent}%) | Confidence: ${rec.confidenceLevel}`;
        const wrapped = doc.splitTextToSize(safeAscii(line), CONTENT_WIDTH - 4) as string[];
        wrapped.forEach((l) => {
          ensureSpace(4);
          doc.text(l, MARGIN_X + 2, y);
          y += 3.8;
        });
      });
    }
    y += 3;
  });

  // --- Recommendations ---
  drawSectionHeading('5. Implementation Recommendations');
  if (report.recommendations.length > 0) {
    report.recommendations.forEach((rec) => drawBullet(rec));
  } else {
    drawParagraph(
      'Current model selections are near the verified cost-efficiency frontier. Consider prompt caching or async batch queues where workload SLAs allow.',
    );
  }

  if (report.aiReview) {
    drawBullet(`Routing Policy: ${report.aiReview.routingPolicy}`);
    drawBullet(`Caching Strategy: ${report.aiReview.cachingStrategy}`);
    report.aiReview.promptAndBatchTactics.forEach((t) => drawBullet(`Tactic: ${t}`));
    report.aiReview.riskGuardrails.forEach((g) => drawBullet(`Guardrail: ${g}`));
  }

  // --- Pricing Sources ---
  drawSectionHeading('6. Official Provider Pricing Sources');
  const sourceMap = new Map<
    string,
    { provider: string; modelName: string; officialId: string; url: string; verified: string }
  >();
  report.workloads.forEach((w) => {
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
      if (!sourceMap.has(m.id)) {
        sourceMap.set(m.id, {
          provider: m.provider,
          modelName: m.name,
          officialId: m.officialModelId,
          url: m.pricingSourceUrl,
          verified: m.lastVerifiedDate,
        });
      }
    });
  });

  Array.from(sourceMap.values()).forEach((src) => {
    drawBullet(
      `${src.provider} ${src.modelName} (${src.officialId}) - Verified ${src.verified} - ${src.url}`,
      8.5,
    );
  });

  // --- Calculation Assumptions & Limitations ---
  drawSectionHeading('7. Calculation Assumptions & Methodology Limitations');
  drawBullet(
    'Baseline Math: Monthly Input Cost = (Monthly Requests * Avg Input Tokens * Input $/1M) / 1,000,000; Output Cost follows the same exact unit formula.',
    8.5,
  );
  drawBullet(
    'Single-Pass Pipeline: Savings are reconciled sequentially (Replacement -> Routing -> Caching -> Async Batch) so discounts apply only to remaining spend without double-counting.',
    8.5,
  );
  drawBullet(
    'Caching & Batching: Prompt caching models cached read discounts, cache write overhead where applicable, and storage/TTL constraints; async batch discounts apply only to the batch-eligible share when supported by the target provider.',
    8.5,
  );
  drawBullet(
    'Catalog & Pricing Volatility: Recommendations only consider verified available models from official provider rate cards. API list pricing and context-tier rules may change without notice—verify against live provider invoices before procurement.',
    8.5,
  );
  drawBullet(
    'Privacy & AI Safeguard Note: Public exports omit private workload engineering notes, lead contact details, and server API credentials. Any RouteReceipt daily AI cap ($5/day default) is an internal app safeguard—configure hard billing caps directly with OpenAI and Google Cloud.',
    8.5,
  );

  // Add page footer numbering to every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.line(MARGIN_X, PAGE_HEIGHT - 14, PAGE_WIDTH - MARGIN_X, PAGE_HEIGHT - 14);
    doc.text(
      safeAscii(`RouteReceipt Cost Intelligence | Receipt ${report.id}`),
      MARGIN_X,
      PAGE_HEIGHT - 9,
    );
    doc.text(
      `Page ${p} of ${pageCount}`,
      PAGE_WIDTH - MARGIN_X,
      PAGE_HEIGHT - 9,
      { align: 'right' },
    );
  }

  return doc;
}

export function downloadReportPdf(
  report: PortfolioReport,
  options: PdfExportOptions = {},
): void {
  const doc = buildPdfDocument(report, options);
  doc.save(`routereceipt-${report.id}.pdf`);
}
