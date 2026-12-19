import { dbGetTodayAiSpendUsd, dbRecordAiUsage } from './db.ts';
import { AppError } from './errors.ts';

export function getDailyAiBudgetCapUsd(): number {
  const raw = Number(process.env.AI_DAILY_BUDGET_USD);
  if (Number.isFinite(raw) && raw > 0) {
    return raw;
  }
  return 5.0;
}

export async function assertAiBudgetAvailable(provider: 'openai' | 'gemini'): Promise<void> {
  const cap = getDailyAiBudgetCapUsd();
  const spent = await dbGetTodayAiSpendUsd(provider);
  if (spent >= cap) {
    throw new AppError(
      429,
      'AI_BUDGET_EXHAUSTED',
      `Daily AI budget cap ($${cap.toFixed(2)}) for ${provider} has been reached. Try again tomorrow or adjust AI_DAILY_BUDGET_USD.`,
    );
  }
}

export async function recordAiSpend(
  provider: 'openai' | 'gemini',
  tokensUsed: number,
  estimatedCostUsd: number,
): Promise<void> {
  const cap = getDailyAiBudgetCapUsd();
  await dbRecordAiUsage(provider, tokensUsed, estimatedCostUsd, cap);
}
