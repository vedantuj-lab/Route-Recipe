import type { PortfolioReport } from '../lib/engine.ts';
import type { LeadSubmission } from '../lib/schemas.ts';
import { AppError, fetchWithTimeout, safeLog } from './errors.ts';

const RESEND_TIMEOUT_MS = 10_000;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMoney(val: number): string {
  return `$${val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildSavedReportUrl(
  baseUrl: string | undefined,
  reportId: string | undefined,
): string | null {
  if (!reportId) return null;
  const cleanBase = baseUrl?.trim().replace(/\/+$/, '');
  if (!cleanBase || cleanBase === 'MY_APP_URL') {
    return `/report/${encodeURIComponent(reportId)}?public=1`;
  }
  return `${cleanBase}/report/${encodeURIComponent(reportId)}?public=1`;
}

export async function sendLeadNotificationEmail(
  lead: LeadSubmission,
  options: {
    report?: PortfolioReport | null;
    appBaseUrl?: string;
  } = {},
): Promise<{ messageId: string; reportUrl: string | null }> {
  const recipientEmail = lead.email?.trim();
  if (!recipientEmail) {
    throw new AppError(
      400,
      'INVALID_REQUEST',
      'Provide a valid email address to deliver the saved report link.',
    );
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_RESEND_API_KEY') {
    throw new AppError(
      503,
      'MISSING_CREDENTIALS',
      'RESEND_API_KEY is not configured. Email delivery cannot be confirmed until Resend credentials are added in Settings > Secrets.',
    );
  }

  const fromAddress =
    process.env.RESEND_FROM_EMAIL?.trim() || 'RouteReceipt <onboarding@resend.dev>';
  const internalRecipient = process.env.LEAD_NOTIFICATION_EMAIL?.trim();
  const recipients =
    internalRecipient && internalRecipient.toLowerCase() !== recipientEmail.toLowerCase()
      ? [recipientEmail, internalRecipient]
      : [recipientEmail];

  const report = options.report ?? null;
  const reportUrl = buildSavedReportUrl(options.appBaseUrl, lead.reportId);
  const organizationLabel = lead.company || report?.companyName || 'Your Organization';

  const summaryLines = report
    ? [
        `Receipt ID: ${report.id}`,
        `Baseline Spend: ${formatMoney(report.baselineMonthly)}/mo (${formatMoney(report.baselineAnnual)}/yr)`,
        `Verified Optimized Spend: ${formatMoney(report.verifiedOptimizedMonthly)}/mo (${formatMoney(report.verifiedOptimizedAnnual)}/yr)`,
        `Verified Savings: ${formatMoney(report.verifiedMonthlySavings)}/mo (${formatMoney(report.verifiedAnnualSavings)}/yr · ${report.verifiedSavingsPercent}%)`,
      ]
    : [
        lead.reportId ? `Receipt ID: ${lead.reportId}` : null,
        lead.monthlySpendUsd !== undefined
          ? `Baseline Monthly Spend: ${formatMoney(lead.monthlySpendUsd)}/mo`
          : null,
      ].filter(Boolean);

  const textBody = [
    `RouteReceipt — LLM Cost Optimization Receipt`,
    `Tagline: Your AI Bill Has a Better Option.`,
    ``,
    `Recipient: ${lead.name}`,
    lead.company ? `Company: ${lead.company}` : null,
    lead.role ? `Role: ${lead.role}` : null,
    `Email: ${recipientEmail}`,
    ...summaryLines,
    reportUrl ? `Saved Report Link: ${reportUrl}` : null,
    report && !report.isPublic
      ? `Note: Public link sharing is currently disabled for this receipt. Enable "Public Link" in RouteReceipt before sharing the URL externally.`
      : null,
    lead.notes ? `Notes: ${lead.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const htmlBody = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;line-height:1.5;">
      <div style="border-bottom:2px solid #1d4ed8;padding-bottom:12px;margin-bottom:20px;">
        <div style="font-size:18px;font-weight:700;color:#0f172a;">RouteReceipt</div>
        <div style="font-size:12px;color:#64748b;">Your AI Bill Has a Better Option.</div>
      </div>
      <p style="margin:0 0 12px 0;">Hello ${escapeHtml(lead.name)},</p>
      <p style="margin:0 0 16px 0;color:#334155;">
        Here is your requested RouteReceipt optimization report summary for
        <strong>${escapeHtml(organizationLabel)}</strong>.
      </p>
      ${
        report
          ? `<table style="width:100%;border-collapse:collapse;background:#f8fafc;border:1px solid #e2e8f0;margin-bottom:16px;">
              <tr>
                <td style="padding:10px 12px;font-size:13px;color:#475569;">Receipt ID</td>
                <td style="padding:10px 12px;font-size:13px;font-family:monospace;text-align:right;font-weight:600;">${escapeHtml(report.id)}</td>
              </tr>
              <tr>
                <td style="padding:10px 12px;font-size:13px;color:#475569;border-top:1px solid #e2e8f0;">Baseline Monthly</td>
                <td style="padding:10px 12px;font-size:13px;font-family:monospace;text-align:right;border-top:1px solid #e2e8f0;">${escapeHtml(formatMoney(report.baselineMonthly))}</td>
              </tr>
              <tr>
                <td style="padding:10px 12px;font-size:13px;color:#475569;border-top:1px solid #e2e8f0;">Verified Optimized</td>
                <td style="padding:10px 12px;font-size:13px;font-family:monospace;text-align:right;border-top:1px solid #e2e8f0;">${escapeHtml(formatMoney(report.verifiedOptimizedMonthly))}</td>
              </tr>
              <tr>
                <td style="padding:10px 12px;font-size:13px;color:#047857;font-weight:600;border-top:1px solid #e2e8f0;">Verified Annual Savings</td>
                <td style="padding:10px 12px;font-size:13px;font-family:monospace;text-align:right;color:#047857;font-weight:700;border-top:1px solid #e2e8f0;">${escapeHtml(formatMoney(report.verifiedAnnualSavings))} (-${report.verifiedSavingsPercent}%)</td>
              </tr>
            </table>`
          : ''
      }
      ${
        reportUrl
          ? `<p style="margin:0 0 16px 0;">
              <a href="${escapeHtml(reportUrl)}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;font-size:14px;font-weight:600;">
                Open Saved Report
              </a>
            </p>
            <p style="margin:0 0 16px 0;font-size:12px;color:#64748b;word-break:break-all;">
              Direct link: ${escapeHtml(reportUrl)}
            </p>`
          : ''
      }
      <div style="font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:12px;">
        ${lead.company ? `<div>Company: ${escapeHtml(lead.company)}</div>` : ''}
        ${lead.role ? `<div>Role: ${escapeHtml(lead.role)}</div>` : ''}
        ${lead.notes ? `<div>Notes: ${escapeHtml(lead.notes)}</div>` : ''}
      </div>
    </div>
  `;

  const response = await fetchWithTimeout(
    'https://api.resend.com/emails',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: fromAddress,
        to: recipients,
        subject: `RouteReceipt Optimization Report — ${organizationLabel}`,
        text: textBody,
        html: htmlBody,
      }),
    },
    RESEND_TIMEOUT_MS,
    'Resend Email API',
  );

  const rawBody = await response.text().catch(() => '');
  if (!response.ok) {
    safeLog('error', 'Resend delivery failed', {
      status: response.status,
      body: rawBody.slice(0, 250),
    });
    const detail =
      response.status === 401 || response.status === 403
        ? 'Check RESEND_API_KEY and verified sender domain permissions.'
        : response.status === 422
          ? 'Resend rejected the recipient or sender domain configuration.'
          : 'Upstream email provider rejected the delivery request.';
    throw new AppError(
      502,
      'EMAIL_DELIVERY_ERROR',
      `Resend failed to deliver email (HTTP ${response.status}). ${detail}`,
    );
  }

  let parsed: { id?: unknown };
  try {
    parsed = JSON.parse(rawBody) as { id?: unknown };
  } catch {
    throw new AppError(
      502,
      'EMAIL_DELIVERY_ERROR',
      'Resend returned an invalid confirmation payload.',
    );
  }

  if (typeof parsed.id !== 'string' || !parsed.id.trim()) {
    throw new AppError(
      502,
      'EMAIL_DELIVERY_ERROR',
      'Resend response lacked a confirmed message ID.',
    );
  }

  return { messageId: parsed.id, reportUrl };
}
