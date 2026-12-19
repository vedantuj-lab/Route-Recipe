import type { LeadSubmission } from '../lib/schemas.ts';
import { AppError, fetchWithTimeout, safeLog } from './errors.ts';

const RESEND_TIMEOUT_MS = 10_000;

export async function sendLeadNotificationEmail(
  lead: LeadSubmission,
): Promise<{ messageId: string }> {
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
  const recipients = internalRecipient ? [lead.email, internalRecipient] : [lead.email];

  const textBody = [
    `RouteReceipt Implementation Brief Request`,
    ``,
    `Name: ${lead.name}`,
    `Company: ${lead.company}`,
    `Work Email: ${lead.email}`,
    lead.reportId ? `Report ID: ${lead.reportId}` : null,
    lead.monthlySpendUsd !== undefined
      ? `Baseline Monthly Spend: $${lead.monthlySpendUsd.toFixed(2)}/mo`
      : null,
    lead.notes ? `Notes: ${lead.notes}` : null,
  ]
    .filter(Boolean)
    .join('\n');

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
        subject: `RouteReceipt Brief Request — ${lead.company}`,
        text: textBody,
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
    throw new AppError(
      502,
      'EMAIL_DELIVERY_ERROR',
      `Resend failed to deliver confirmation email (HTTP ${response.status}).`,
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

  return { messageId: parsed.id };
}
