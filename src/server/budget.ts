import {
  dbGetDailyAiBudgetSummary,
  dbReconcileAiBudget,
  dbReleaseAiBudget,
  dbReserveAiBudget,
} from './db.ts';
import { AppError, safeLog } from './errors.ts';

export const DEFAULT_DAILY_AI_BUDGET_USD = 5.0;

export const AI_BUDGET_SCOPE_DISCLOSURE =
  'Application-level UTC daily cap ($5.00/day default). This safeguard tracks estimated RouteReceipt AI requests locally/in Supabase and is NOT a hard billing limit enforced by OpenAI or Google Cloud—configure separate organization billing caps in OpenAI Dashboard and Google Cloud Billing Budgets.';

export function getDailyAiBudgetCapUsd(): number {
  const raw = Number(process.env.AI_DAILY_BUDGET_USD);
  if (Number.isFinite(raw) && raw > 0) {
    return raw;
  }
  return DEFAULT_DAILY_AI_BUDGET_USD;
}

export function estimateReservationUsd(provider: 'openai' | 'gemini', inputChars: number): number {
  const estInputTokens = Math.max(400, Math.ceil(inputChars / 3.5) + 500);
  const estMaxOutputTokens = 1_200;
  if (provider === 'openai') {
    // gpt-4o-mini upper bound ($0.15/1M in, $0.60/1M out) + safety buffer
    const raw = (estInputTokens / 1_000_000) * 0.15 + (estMaxOutputTokens / 1_000_000) * 0.6;
    return Number(Math.max(0.002, raw * 1.5).toFixed(6));
  }
  // gemini-helium / flash conservative reservation + safety buffer
  const raw = (estInputTokens / 1_000_000) * 0.1 + (estMaxOutputTokens / 1_000_000) * 0.4;
  return Number(Math.max(0.0015, raw * 1.5).toFixed(6));
}

export async function reserveAiBudgetForCall(
  provider: 'openai' | 'gemini',
  reservedUsd: number,
): Promise<{ reservedUsd: number; capUsd: number; remainingUsd: number }> {
  const capUsd = getDailyAiBudgetCapUsd();
  const outcome = await dbReserveAiBudget(provider, reservedUsd, capUsd);

  if (!outcome.allowed) {
    safeLog('warn', 'AI daily budget exhausted', {
      provider,
      capUsd: outcome.capUsd,
      spentUsd: outcome.spentUsd,
      reservedUsd: outcome.reservedUsd,
    });
    throw new AppError(
      429,
      'AI_BUDGET_EXHAUSTED',
      `RouteReceipt daily AI spending safeguard ($${outcome.capUsd.toFixed(2)} UTC/day) has been reached. Spent $${outcome.spentUsd.toFixed(4)} with $${outcome.reservedUsd.toFixed(4)} active reservations. Deterministic cost modeling remains fully available without AI calls.`,
    );
  }

  return {
    reservedUsd,
    capUsd: outcome.capUsd,
    remainingUsd: outcome.remainingUsd,
  };
}

export async function reconcileAiBudgetAfterCall(
  provider: 'openai' | 'gemini',
  reservedUsd: number,
  actualUsd: number,
  tokensUsed: number,
): Promise<void> {
  const capUsd = getDailyAiBudgetCapUsd();
  await dbReconcileAiBudget(provider, reservedUsd, actualUsd, tokensUsed, capUsd);
}

export async function rollbackAiBudgetReservation(
  provider: 'openai' | 'gemini',
  reservedUsd: number,
): Promise<void> {
  await dbReleaseAiBudget(provider, reservedUsd).catch((err) => {
    safeLog('error', 'Failed to rollback AI budget reservation', { provider, reservedUsd, err });
  });
}

export async function getAiBudgetStatus() {
  const capUsd = getDailyAiBudgetCapUsd();
  const summary = await dbGetDailyAiBudgetSummary(capUsd);
  return {
    ...summary,
    scopeDisclosure: AI_BUDGET_SCOPE_DISCLOSURE,
  };
}
