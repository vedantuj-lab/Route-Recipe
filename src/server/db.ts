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

export type LeadDeliveryStatus = 'delivered' | 'failed' | 'skipped_no_email' | 'pending';

export interface StoredLead extends LeadSubmission {
  id: string;
  normalizedEmail: string | null;
  reportUrl: string | null;
  deliveryStatus: LeadDeliveryStatus;
  emailDelivered: boolean;
  resendMessageId: string | null;
  createdAt: string;
}

interface CounterRecord {
  windowStartMs: number;
  hitCount: number;
}

export interface BudgetRecord {
  budgetDate: string;
  provider: 'openai' | 'gemini';
  requestsCount: number;
  tokensUsed: number;
  estimatedCostUsd: number;
  reservedCostUsd: number;
  dailyCapUsd: number;
}

interface LocalStorePayload {
  reports: PortfolioReport[];
  leads: StoredLead[];
  actionCounters: Record<string, CounterRecord>;
  aiBudget: Record<string, BudgetRecord>;
}

const DB_TIMEOUT_MS = 8_000;

function getStorePaths(): { dataDir: string; storePath: string } {
  const customDir = process.env.ROUTERECEIPT_DATA_DIR?.trim();
  const dataDir = customDir ? path.resolve(customDir) : path.resolve(process.cwd(), '.data');
  return { dataDir, storePath: path.join(dataDir, 'routereceipt.json') };
}

// Per-process FIFO async mutex so concurrent budget checks/reservations/writes cannot race
let storeQueue: Promise<unknown> = Promise.resolve();

function withStoreLock<T>(fn: () => Promise<T> | T): Promise<T> {
  const next = storeQueue.then(() => fn());
  storeQueue = next.catch(() => undefined);
  return next;
}

function isConfiguredEnv(val: string | undefined, placeholder: string): boolean {
  const trimmed = val?.trim();
  return Boolean(trimmed && trimmed !== placeholder);
}

function getSupabaseConfig(): { url: string; serviceRoleKey: string } | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (
    !isConfiguredEnv(url, 'MY_SUPABASE_URL') ||
    !isConfiguredEnv(key, 'MY_SUPABASE_SERVICE_ROLE_KEY')
  ) {
    return null;
  }
  if (!url || !key) return null;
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
  const { dataDir, storePath } = getStorePaths();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (fs.existsSync(storePath)) {
    try {
      const raw = fs.readFileSync(storePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<LocalStorePayload>;
      if (Array.isArray(parsed.reports) && Array.isArray(parsed.leads)) {
        const aiBudget: Record<string, BudgetRecord> = {};
        for (const [k, v] of Object.entries(parsed.aiBudget ?? {})) {
          aiBudget[k] = {
            ...v,
            reservedCostUsd: Number((v as Partial<BudgetRecord>).reservedCostUsd ?? 0),
          };
        }
        return {
          reports: parsed.reports,
          leads: parsed.leads,
          actionCounters: parsed.actionCounters ?? {},
          aiBudget,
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

  fs.writeFileSync(storePath, JSON.stringify(initial, null, 2), 'utf-8');
  return initial;
}

function writeLocalStore(payload: LocalStorePayload): void {
  const { dataDir, storePath } = getStorePaths();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const tmpPath = `${storePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf-8');
  fs.renameSync(tmpPath, storePath);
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
      endpoint: endpoint.split('?')[0],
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

  return withStoreLock(() => {
    const store = ensureLocalStore();
    return [...store.reports].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  });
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

  return withStoreLock(() => {
    const store = ensureLocalStore();
    const found = store.reports.find((r) => r.id === id);
    return found ? { ...found, isPublic: found.isPublic ?? false } : undefined;
  });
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

  return withStoreLock(() => {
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
  });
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

  return withStoreLock(() => {
    const store = ensureLocalStore();
    const before = store.reports.length;
    store.reports = store.reports.filter((r) => r.id !== id);
    if (store.reports.length !== before) {
      writeLocalStore(store);
      return true;
    }
    return false;
  });
}

export async function dbFindDuplicateLead(params: {
  normalizedEmail: string | null;
  reportId?: string;
  name: string;
  company?: string;
}): Promise<StoredLead | undefined> {
  const twentyFourHoursAgoIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const tenMinutesAgoIso = new Date(Date.now() - 10 * 60 * 1000).toISOString();

  if (getSupabaseConfig()) {
    if (params.normalizedEmail) {
      const reportFilter = params.reportId
        ? `report_id=eq.${encodeURIComponent(params.reportId)}`
        : 'report_id=is.null';
      const rows = await supabaseFetch<
        Array<{
          id: string;
          report_id: string | null;
          name: string;
          email: string | null;
          normalized_email: string | null;
          company: string | null;
          role: string | null;
          monthly_spend_usd: number | null;
          notes: string | null;
          report_url: string | null;
          delivery_status: LeadDeliveryStatus;
          email_delivered: boolean;
          resend_message_id: string | null;
          created_at: string;
        }>
      >(
        `leads?normalized_email=eq.${encodeURIComponent(params.normalizedEmail)}&${reportFilter}&email_delivered=eq.true&created_at=gte.${encodeURIComponent(twentyFourHoursAgoIso)}&order=created_at.desc&limit=1`,
        { method: 'GET' },
      );
      const r = rows[0];
      if (!r) return undefined;
      return {
        id: r.id,
        reportId: r.report_id ?? undefined,
        name: r.name,
        email: r.email ?? undefined,
        normalizedEmail: r.normalized_email,
        company: r.company ?? undefined,
        role: r.role ?? undefined,
        monthlySpendUsd: r.monthly_spend_usd ?? undefined,
        notes: r.notes ?? undefined,
        reportUrl: r.report_url,
        deliveryStatus: r.delivery_status,
        emailDelivered: r.email_delivered,
        resendMessageId: r.resend_message_id,
        createdAt: r.created_at,
      };
    }

    const reportFilter = params.reportId
      ? `report_id=eq.${encodeURIComponent(params.reportId)}`
      : 'report_id=is.null';
    const rows = await supabaseFetch<
      Array<{
        id: string;
        report_id: string | null;
        name: string;
        email: string | null;
        normalized_email: string | null;
        company: string | null;
        role: string | null;
        monthly_spend_usd: number | null;
        notes: string | null;
        report_url: string | null;
        delivery_status: LeadDeliveryStatus;
        email_delivered: boolean;
        resend_message_id: string | null;
        created_at: string;
      }>
    >(
      `leads?name=eq.${encodeURIComponent(params.name)}&${reportFilter}&created_at=gte.${encodeURIComponent(tenMinutesAgoIso)}&order=created_at.desc&limit=1`,
      { method: 'GET' },
    );
    const r = rows[0];
    if (!r) return undefined;
    if ((r.company ?? '').toLowerCase() !== (params.company ?? '').toLowerCase()) return undefined;
    return {
      id: r.id,
      reportId: r.report_id ?? undefined,
      name: r.name,
      email: r.email ?? undefined,
      normalizedEmail: r.normalized_email,
      company: r.company ?? undefined,
      role: r.role ?? undefined,
      monthlySpendUsd: r.monthly_spend_usd ?? undefined,
      notes: r.notes ?? undefined,
      reportUrl: r.report_url,
      deliveryStatus: r.delivery_status,
      emailDelivered: r.email_delivered,
      resendMessageId: r.resend_message_id,
      createdAt: r.created_at,
    };
  }

  return withStoreLock(() => {
    const store = ensureLocalStore();
    if (params.normalizedEmail) {
      return store.leads.find(
        (l) =>
          l.normalizedEmail === params.normalizedEmail &&
          (l.reportId ?? null) === (params.reportId ?? null) &&
          l.emailDelivered === true &&
          l.createdAt >= twentyFourHoursAgoIso,
      );
    }

    const normName = params.name.trim().toLowerCase();
    const normCompany = (params.company ?? '').trim().toLowerCase();
    return store.leads.find(
      (l) =>
        l.name.trim().toLowerCase() === normName &&
        (l.company ?? '').trim().toLowerCase() === normCompany &&
        (l.reportId ?? null) === (params.reportId ?? null) &&
        l.createdAt >= tenMinutesAgoIso,
    );
  });
}

export async function dbSaveLead(
  lead: LeadSubmission,
  delivery: {
    emailDelivered: boolean;
    resendMessageId: string | null;
    deliveryStatus: LeadDeliveryStatus;
    reportUrl: string | null;
  },
): Promise<StoredLead> {
  const normalizedEmail = lead.email ? lead.email.trim().toLowerCase() : null;

  if (getSupabaseConfig()) {
    const rows = await supabaseFetch<Array<{ id: string; created_at: string }>>('leads', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        report_id: lead.reportId ?? null,
        name: lead.name,
        email: lead.email ?? null,
        normalized_email: normalizedEmail,
        company: lead.company ?? null,
        role: lead.role ?? null,
        monthly_spend_usd: lead.monthlySpendUsd ?? null,
        notes: lead.notes ?? null,
        report_url: delivery.reportUrl,
        delivery_status: delivery.deliveryStatus,
        email_delivered: delivery.emailDelivered,
        resend_message_id: delivery.resendMessageId,
      }),
    });
    const inserted = rows[0];
    return {
      ...lead,
      id: inserted.id,
      normalizedEmail,
      reportUrl: delivery.reportUrl,
      deliveryStatus: delivery.deliveryStatus,
      emailDelivered: delivery.emailDelivered,
      resendMessageId: delivery.resendMessageId,
      createdAt: inserted.created_at,
    };
  }

  return withStoreLock(() => {
    const store = ensureLocalStore();
    const record: StoredLead = {
      ...lead,
      id: `lead-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      normalizedEmail,
      reportUrl: delivery.reportUrl,
      deliveryStatus: delivery.deliveryStatus,
      emailDelivered: delivery.emailDelivered,
      resendMessageId: delivery.resendMessageId,
      createdAt: new Date().toISOString(),
    };
    store.leads.unshift(record);
    store.leads = store.leads.slice(0, 500);
    writeLocalStore(store);
    return record;
  });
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

  return withStoreLock(() => {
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
  });
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export interface BudgetReservationOutcome {
  allowed: boolean;
  spentUsd: number;
  reservedUsd: number;
  remainingUsd: number;
  capUsd: number;
}

export async function dbReserveAiBudget(
  provider: 'openai' | 'gemini',
  reservedUsd: number,
  dailyCapUsd: number,
): Promise<BudgetReservationOutcome> {
  const reserveAmount = Number(Math.max(0, reservedUsd).toFixed(6));

  if (getSupabaseConfig()) {
    const rows = await supabaseFetch<
      Array<{
        allowed: boolean;
        spent_usd: number;
        reserved_usd: number;
        remaining_usd: number;
        cap_usd: number;
      }>
    >('rpc/reserve_ai_budget', {
      method: 'POST',
      body: JSON.stringify({
        p_provider: provider,
        p_reserved_usd: reserveAmount,
        p_daily_cap_usd: dailyCapUsd,
      }),
    });
    const row = rows[0];
    return {
      allowed: Boolean(row?.allowed),
      spentUsd: Number(row?.spent_usd ?? 0),
      reservedUsd: Number(row?.reserved_usd ?? 0),
      remainingUsd: Number(row?.remaining_usd ?? 0),
      capUsd: Number(row?.cap_usd ?? dailyCapUsd),
    };
  }

  return withStoreLock(() => {
    const today = todayUtc();
    const store = ensureLocalStore();
    const allToday = Object.values(store.aiBudget).filter((b) => b.budgetDate === today);
    const totalSpent = allToday.reduce((sum, b) => sum + b.estimatedCostUsd, 0);
    const totalReserved = allToday.reduce((sum, b) => sum + (b.reservedCostUsd ?? 0), 0);

    if (totalSpent + totalReserved + reserveAmount > dailyCapUsd + 1e-9) {
      return {
        allowed: false,
        spentUsd: Number(totalSpent.toFixed(6)),
        reservedUsd: Number(totalReserved.toFixed(6)),
        remainingUsd: Number(Math.max(0, dailyCapUsd - totalSpent - totalReserved).toFixed(6)),
        capUsd: dailyCapUsd,
      };
    }

    const key = `${today}:${provider}`;
    const prev = store.aiBudget[key];
    store.aiBudget[key] = {
      budgetDate: today,
      provider,
      requestsCount: prev?.requestsCount ?? 0,
      tokensUsed: prev?.tokensUsed ?? 0,
      estimatedCostUsd: prev?.estimatedCostUsd ?? 0,
      reservedCostUsd: Number(((prev?.reservedCostUsd ?? 0) + reserveAmount).toFixed(6)),
      dailyCapUsd,
    };
    writeLocalStore(store);

    const nextReserved = totalReserved + reserveAmount;
    return {
      allowed: true,
      spentUsd: Number(totalSpent.toFixed(6)),
      reservedUsd: Number(nextReserved.toFixed(6)),
      remainingUsd: Number(Math.max(0, dailyCapUsd - totalSpent - nextReserved).toFixed(6)),
      capUsd: dailyCapUsd,
    };
  });
}

export async function dbReconcileAiBudget(
  provider: 'openai' | 'gemini',
  reservedUsd: number,
  actualUsd: number,
  tokensUsed: number,
  dailyCapUsd: number,
): Promise<{ spentUsd: number; reservedUsd: number }> {
  const safeReserved = Number(Math.max(0, reservedUsd).toFixed(6));
  const safeActual = Number(Math.max(0, actualUsd).toFixed(6));
  const safeTokens = Math.max(0, Math.round(tokensUsed));

  if (getSupabaseConfig()) {
    const rows = await supabaseFetch<Array<{ spent_usd: number; reserved_usd: number }>>(
      'rpc/reconcile_ai_budget',
      {
        method: 'POST',
        body: JSON.stringify({
          p_provider: provider,
          p_reserved_usd: safeReserved,
          p_actual_usd: safeActual,
          p_tokens: safeTokens,
          p_daily_cap_usd: dailyCapUsd,
        }),
      },
    );
    return {
      spentUsd: Number(rows[0]?.spent_usd ?? 0),
      reservedUsd: Number(rows[0]?.reserved_usd ?? 0),
    };
  }

  return withStoreLock(() => {
    const today = todayUtc();
    const store = ensureLocalStore();
    const key = `${today}:${provider}`;
    const prev = store.aiBudget[key];
    store.aiBudget[key] = {
      budgetDate: today,
      provider,
      requestsCount: (prev?.requestsCount ?? 0) + 1,
      tokensUsed: (prev?.tokensUsed ?? 0) + safeTokens,
      estimatedCostUsd: Number(((prev?.estimatedCostUsd ?? 0) + safeActual).toFixed(6)),
      reservedCostUsd: Number(
        Math.max(0, (prev?.reservedCostUsd ?? 0) - safeReserved).toFixed(6),
      ),
      dailyCapUsd,
    };
    writeLocalStore(store);

    const allToday = Object.values(store.aiBudget).filter((b) => b.budgetDate === today);
    return {
      spentUsd: Number(allToday.reduce((sum, b) => sum + b.estimatedCostUsd, 0).toFixed(6)),
      reservedUsd: Number(
        allToday.reduce((sum, b) => sum + (b.reservedCostUsd ?? 0), 0).toFixed(6),
      ),
    };
  });
}

export async function dbReleaseAiBudget(
  provider: 'openai' | 'gemini',
  reservedUsd: number,
): Promise<void> {
  const safeReserved = Number(Math.max(0, reservedUsd).toFixed(6));
  if (safeReserved <= 0) return;

  if (getSupabaseConfig()) {
    await supabaseFetch('rpc/release_ai_budget', {
      method: 'POST',
      body: JSON.stringify({
        p_provider: provider,
        p_reserved_usd: safeReserved,
      }),
    });
    return;
  }

  await withStoreLock(() => {
    const today = todayUtc();
    const store = ensureLocalStore();
    const key = `${today}:${provider}`;
    const prev = store.aiBudget[key];
    if (!prev) return;
    store.aiBudget[key] = {
      ...prev,
      reservedCostUsd: Number(Math.max(0, (prev.reservedCostUsd ?? 0) - safeReserved).toFixed(6)),
    };
    writeLocalStore(store);
  });
}

export async function dbGetDailyAiBudgetSummary(dailyCapUsd: number): Promise<{
  budgetDate: string;
  dailyCapUsd: number;
  spentUsd: number;
  reservedUsd: number;
  remainingUsd: number;
  exhausted: boolean;
  providers: Record<'openai' | 'gemini', { requestsCount: number; tokensUsed: number; spentUsd: number }>;
}> {
  const today = todayUtc();

  if (getSupabaseConfig()) {
    const rows = await supabaseFetch<
      Array<{
        provider: 'openai' | 'gemini';
        requests_count: number;
        tokens_used: number;
        estimated_cost_usd: number;
        reserved_cost_usd: number;
      }>
    >(
      `ai_budget?budget_date=eq.${today}&select=provider,requests_count,tokens_used,estimated_cost_usd,reserved_cost_usd`,
      { method: 'GET' },
    );
    const providers = {
      openai: { requestsCount: 0, tokensUsed: 0, spentUsd: 0 },
      gemini: { requestsCount: 0, tokensUsed: 0, spentUsd: 0 },
    };
    let spentUsd = 0;
    let reservedUsd = 0;
    for (const r of rows) {
      const s = Number(r.estimated_cost_usd ?? 0);
      const res = Number(r.reserved_cost_usd ?? 0);
      spentUsd += s;
      reservedUsd += res;
      if (r.provider === 'openai' || r.provider === 'gemini') {
        providers[r.provider] = {
          requestsCount: Number(r.requests_count ?? 0),
          tokensUsed: Number(r.tokens_used ?? 0),
          spentUsd: Number(s.toFixed(6)),
        };
      }
    }
    const remainingUsd = Math.max(0, dailyCapUsd - spentUsd - reservedUsd);
    return {
      budgetDate: today,
      dailyCapUsd,
      spentUsd: Number(spentUsd.toFixed(6)),
      reservedUsd: Number(reservedUsd.toFixed(6)),
      remainingUsd: Number(remainingUsd.toFixed(6)),
      exhausted: spentUsd + reservedUsd >= dailyCapUsd,
      providers,
    };
  }

  return withStoreLock(() => {
    const store = ensureLocalStore();
    const openai = store.aiBudget[`${today}:openai`];
    const gemini = store.aiBudget[`${today}:gemini`];
    const spentUsd = (openai?.estimatedCostUsd ?? 0) + (gemini?.estimatedCostUsd ?? 0);
    const reservedUsd = (openai?.reservedCostUsd ?? 0) + (gemini?.reservedCostUsd ?? 0);
    const remainingUsd = Math.max(0, dailyCapUsd - spentUsd - reservedUsd);
    return {
      budgetDate: today,
      dailyCapUsd,
      spentUsd: Number(spentUsd.toFixed(6)),
      reservedUsd: Number(reservedUsd.toFixed(6)),
      remainingUsd: Number(remainingUsd.toFixed(6)),
      exhausted: spentUsd + reservedUsd >= dailyCapUsd,
      providers: {
        openai: {
          requestsCount: openai?.requestsCount ?? 0,
          tokensUsed: openai?.tokensUsed ?? 0,
          spentUsd: openai?.estimatedCostUsd ?? 0,
        },
        gemini: {
          requestsCount: gemini?.requestsCount ?? 0,
          tokensUsed: gemini?.tokensUsed ?? 0,
          spentUsd: gemini?.estimatedCostUsd ?? 0,
        },
      },
    };
  });
}
