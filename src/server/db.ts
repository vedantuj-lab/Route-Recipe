import fs from 'fs';
import path from 'path';
import {
  PRESET_PORTFOLIOS,
  calculatePortfolioOptimization,
  type AiArchitectureAudit,
  type PortfolioReport,
} from '../lib/engine.ts';
import type { LeadSubmission } from '../lib/schemas.ts';
import { AppError, fetchWithTimeout, safeLog } from './errors.ts';

export interface StoredLead extends LeadSubmission {
  id: string;
  emailDelivered: boolean;
  resendMessageId: string | null;
  createdAt: string;
}

interface CounterRecord {
  windowStartMs: number;
  hitCount: number;
}

interface BudgetRecord {
  budgetDate: string;
  provider: 'openai' | 'gemini';
  requestsCount: number;
  tokensUsed: number;
  estimatedCostUsd: number;
  dailyCapUsd: number;
}

interface LocalStorePayload {
  reports: PortfolioReport[];
  leads: StoredLead[];
  actionCounters: Record<string, CounterRecord>;
  aiBudget: Record<string, BudgetRecord>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'routereceipt.json');
const DB_TIMEOUT_MS = 8_000;

function isConfiguredEnv(val: string | undefined, placeholder: string): boolean {
  const trimmed = val?.trim();
  return Boolean(trimmed && trimmed !== placeholder);
}

function getSupabaseConfig(): { url: string; serviceRoleKey: string } | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (
    !isConfiguredEnv(url, 'MY_SUPABASE_URL') &&
    !isConfiguredEnv(key, 'MY_SUPABASE_SERVICE_ROLE_KEY')
  ) {
    return null;
  }
  if (!url || !key || url === 'MY_SUPABASE_URL' || key === 'MY_SUPABASE_SERVICE_ROLE_KEY') {
    return null;
  }
  return { url: url.replace(/\/+$/, ''), serviceRoleKey: key };
}

export function getIntegrationStatus() {
  const supabase = getSupabaseConfig();
  return {
    supabaseConfigured: Boolean(supabase),
    openaiConfigured: isConfiguredEnv(process.env.OPENAI_API_KEY, 'MY_OPENAI_API_KEY'),
    geminiConfigured: isConfiguredEnv(process.env.GEMINI_API_KEY, 'MY_GEMINI_API_KEY'),
    resendConfigured: isConfiguredEnv(process.env.RESEND_API_KEY, 'MY_RESEND_API_KEY'),
    storageBackend: supabase ? 'supabase' : 'local-json',
  } as const;
}

function ensureLocalStore(): LocalStorePayload {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<LocalStorePayload>;
      if (Array.isArray(parsed.reports) && Array.isArray(parsed.leads)) {
        return {
          reports: parsed.reports,
          leads: parsed.leads,
          actionCounters: parsed.actionCounters ?? {},
          aiBudget: parsed.aiBudget ?? {},
        };
      }
    } catch {
      // Re-seed below if corrupted
    }
  }

  const seededReports: PortfolioReport[] = [
    calculatePortfolioOptimization(
      { ...PRESET_PORTFOLIOS[0].request, isPublic: true },
      'rr-b2b-saas-sample',
    ),
    calculatePortfolioOptimization(
      { ...PRESET_PORTFOLIOS[1].request, isPublic: false },
      'rr-devtools-sample',
    ),
  ];

  const initial: LocalStorePayload = {
    reports: seededReports,
    leads: [],
    actionCounters: {},
    aiBudget: {},
  };

  fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
  return initial;
}

function writeLocalStore(payload: LocalStorePayload): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(payload, null, 2), 'utf-8');
}

async function supabaseFetch<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new AppError(503, 'MISSING_CREDENTIALS', 'Supabase credentials are not configured.');
  }

  const res = await fetchWithTimeout(
    `${cfg.url}/rest/v1/${endpoint}`,
    {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.serviceRoleKey,
        Authorization: `Bearer ${cfg.serviceRoleKey}`,
        ...(options.headers ?? {}),
      },
    },
    DB_TIMEOUT_MS,
    'Supabase database',
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    safeLog('error', 'Supabase request failed', {
      endpoint,
      status: res.status,
      body: errText.slice(0, 300),
    });
    throw new AppError(502, 'DATABASE_ERROR', 'Database operation failed.');
  }

  if (res.status === 204) {
    return undefined as T;
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export async function dbListReports(): Promise<PortfolioReport[]> {
  if (getSupabaseConfig()) {
    const rows = await supabaseFetch<Array<{ payload: PortfolioReport; is_public: boolean }>>(
      'reports?select=payload,is_public&order=created_at.desc&limit=100',
      { method: 'GET' },
    );
    return rows.map((r) => ({ ...r.payload, isPublic: r.is_public }));
  }

  const store = ensureLocalStore();
  return [...store.reports].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function dbGetReport(id: string): Promise<PortfolioReport | undefined> {
  if (getSupabaseConfig()) {
    const rows = await supabaseFetch<Array<{ payload: PortfolioReport; is_public: boolean }>>(
      `reports?id=eq.${encodeURIComponent(id)}&select=payload,is_public&limit=1`,
      { method: 'GET' },
    );
    const row = rows[0];
    return row ? { ...row.payload, isPublic: row.is_public } : undefined;
  }

  const store = ensureLocalStore();
  const found = store.reports.find((r) => r.id === id);
  return found ? { ...found, isPublic: found.isPublic ?? false } : undefined;
}

export async function dbSaveReport(report: PortfolioReport): Promise<PortfolioReport> {
  if (getSupabaseConfig()) {
    await supabaseFetch('reports', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        id: report.id,
        company_name: report.companyName,
        allow_cross_provider: report.allowCrossProvider,
        quality_tolerance: report.qualityTolerance,
        baseline_monthly: report.baselineMonthly,
        optimized_monthly: report.optimizedMonthly,
        savings_percent: report.savingsPercent,
        is_public: report.isPublic,
        payload: report,
      }),
    });
    return report;
  }

  const store = ensureLocalStore();
  const idx = store.reports.findIndex((r) => r.id === report.id);
  if (idx >= 0) {
    store.reports[idx] = report;
  } else {
    store.reports.unshift(report);
  }
  store.reports = store.reports.slice(0, 100);
  writeLocalStore(store);
  return report;
}

export async function dbUpdateReportPrivacy(
  id: string,
  isPublic: boolean,
): Promise<PortfolioReport | undefined> {
  const existing = await dbGetReport(id);
  if (!existing) return undefined;

  const updated: PortfolioReport = { ...existing, isPublic };
  await dbSaveReport(updated);
  return updated;
}

export async function dbAttachAiReview(
  id: string,
  review: AiArchitectureAudit,
): Promise<PortfolioReport | undefined> {
  const existing = await dbGetReport(id);
  if (!existing) return undefined;

  const updated: PortfolioReport = { ...existing, aiReview: review };
  await dbSaveReport(updated);
  return updated;
}

export async function dbDeleteReport(id: string): Promise<boolean> {
  if (getSupabaseConfig()) {
    const deleted = await supabaseFetch<Array<{ id: string }>>(
      `reports?id=eq.${encodeURIComponent(id)}&select=id`,
      {
        method: 'DELETE',
        headers: { Prefer: 'return=representation' },
      },
    );
    return Array.isArray(deleted) && deleted.length > 0;
  }

  const store = ensureLocalStore();
  const before = store.reports.length;
  store.reports = store.reports.filter((r) => r.id !== id);
  if (store.reports.length !== before) {
    writeLocalStore(store);
    return true;
  }
  return false;
}

export async function dbSaveLead(
  lead: LeadSubmission,
  delivery: { emailDelivered: boolean; resendMessageId: string | null },
): Promise<StoredLead> {
  if (getSupabaseConfig()) {
    const rows = await supabaseFetch<Array<{ id: string; created_at: string }>>('leads', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        report_id: lead.reportId ?? null,
        name: lead.name,
        email: lead.email,
        company: lead.company,
        monthly_spend_usd: lead.monthlySpendUsd ?? null,
        notes: lead.notes ?? null,
        email_delivered: delivery.emailDelivered,
        resend_message_id: delivery.resendMessageId,
      }),
    });
    const inserted = rows[0];
    return {
      ...lead,
      id: inserted.id,
      emailDelivered: delivery.emailDelivered,
      resendMessageId: delivery.resendMessageId,
      createdAt: inserted.created_at,
    };
  }

  const store = ensureLocalStore();
  const record: StoredLead = {
    ...lead,
    id: `lead-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    emailDelivered: delivery.emailDelivered,
    resendMessageId: delivery.resendMessageId,
    createdAt: new Date().toISOString(),
  };
  store.leads.unshift(record);
  store.leads = store.leads.slice(0, 500);
  writeLocalStore(store);
  return record;
}

export async function dbIncrementActionCounter(
  counterKey: string,
  windowSeconds: number,
): Promise<{ hitCount: number }> {
  if (getSupabaseConfig()) {
    const rows = await supabaseFetch<Array<{ hit_count: number }>>(
      'rpc/increment_action_counter',
      {
        method: 'POST',
        body: JSON.stringify({
          p_key: counterKey,
          p_window_seconds: windowSeconds,
        }),
      },
    );
    return { hitCount: rows[0]?.hit_count ?? 1 };
  }

  const store = ensureLocalStore();
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const current = store.actionCounters[counterKey];
  let next: CounterRecord;
  if (!current || now - current.windowStartMs > windowMs) {
    next = { windowStartMs: now, hitCount: 1 };
  } else {
    next = { windowStartMs: current.windowStartMs, hitCount: current.hitCount + 1 };
  }
  store.actionCounters[counterKey] = next;
  writeLocalStore(store);
  return { hitCount: next.hitCount };
}

export async function dbGetTodayAiSpendUsd(provider: 'openai' | 'gemini'): Promise<number> {
  const today = new Date().toISOString().slice(0, 10);
  if (getSupabaseConfig()) {
    const rows = await supabaseFetch<Array<{ estimated_cost_usd: number }>>(
      `ai_budget?budget_date=eq.${today}&provider=eq.${provider}&select=estimated_cost_usd&limit=1`,
      { method: 'GET' },
    );
    return Number(rows[0]?.estimated_cost_usd ?? 0);
  }

  const store = ensureLocalStore();
  const key = `${today}:${provider}`;
  return store.aiBudget[key]?.estimatedCostUsd ?? 0;
}

export async function dbRecordAiUsage(
  provider: 'openai' | 'gemini',
  tokensUsed: number,
  estimatedCostUsd: number,
  dailyCapUsd: number,
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  if (getSupabaseConfig()) {
    await supabaseFetch('rpc/record_ai_usage', {
      method: 'POST',
      body: JSON.stringify({
        p_provider: provider,
        p_tokens: Math.max(0, Math.round(tokensUsed)),
        p_cost_usd: estimatedCostUsd,
        p_daily_cap_usd: dailyCapUsd,
      }),
    });
    return;
  }

  const store = ensureLocalStore();
  const key = `${today}:${provider}`;
  const prev = store.aiBudget[key];
  store.aiBudget[key] = {
    budgetDate: today,
    provider,
    requestsCount: (prev?.requestsCount ?? 0) + 1,
    tokensUsed: (prev?.tokensUsed ?? 0) + Math.max(0, Math.round(tokensUsed)),
    estimatedCostUsd: Number(((prev?.estimatedCostUsd ?? 0) + estimatedCostUsd).toFixed(6)),
    dailyCapUsd,
  };
  writeLocalStore(store);
}
