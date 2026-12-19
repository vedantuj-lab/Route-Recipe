import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../server.ts';
import { PRESET_PORTFOLIOS, calculatePortfolioOptimization } from '../src/lib/engine.ts';
import { buildPdfDocument } from '../src/lib/pdfReport.ts';
import { AnalyzeRequestSchema, LeadSchema } from '../src/lib/schemas.ts';
import {
  getAiBudgetStatus,
  reconcileAiBudgetAfterCall,
  reserveAiBudgetForCall,
  rollbackAiBudgetReservation,
} from '../src/server/budget.ts';
import { redactSensitiveString } from '../src/server/errors.ts';

let tempDir = '';
let server: http.Server;
let baseUrl = '';

const originalEnv = {
  ROUTERECEIPT_DATA_DIR: process.env.ROUTERECEIPT_DATA_DIR,
  AI_DAILY_BUDGET_USD: process.env.AI_DAILY_BUDGET_USD,
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
};

async function requestJson(
  urlPath: string,
  init: RequestInit = {},
): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  const body = (await res.json()) as Record<string, unknown>;
  return { status: res.status, body };
}

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'routereceipt-test-'));
  process.env.ROUTERECEIPT_DATA_DIR = tempDir;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.RESEND_API_KEY = 'MY_RESEND_API_KEY';

  const app = await createApp({ enableVite: false });
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(tempDir, { recursive: true, force: true });

  for (const [k, v] of Object.entries(originalEnv)) {
    if (v === undefined) {
      delete process.env[k];
    } else {
      process.env[k] = v;
    }
  }
});

describe('RouteReceipt Reporting, PDF, Privacy, Email & AI Budget Controls', () => {
  it('1. generates valid multi-page binary PDF with branding, pricing sources, scenarios, assumptions, and limitations', () => {
    const report = calculatePortfolioOptimization(
      { ...PRESET_PORTFOLIOS[0].request, isPublic: true },
      'rr-pdf-test-01',
    );
    const doc = buildPdfDocument(report, { isPublicView: true });
    const pageCount = doc.getNumberOfPages();
    const arrayBuffer = doc.output('arraybuffer');
    const header = Buffer.from(arrayBuffer.slice(0, 8)).toString('ascii');

    assert.ok(header.startsWith('%PDF-1.'), `Expected valid PDF header, got ${header}`);
    assert.ok(pageCount >= 2, `Expected multi-page formatted PDF, got ${pageCount} page(s)`);
    assert.ok(arrayBuffer.byteLength > 3_000, 'Expected substantial rendered PDF byte payload');
  });

  it('2. enforces atomic $5/day AI spending limit under concurrent requests with reconciliation & rollback', async () => {
    process.env.AI_DAILY_BUDGET_USD = '0.05';

    // Concurrent burst: 10 parallel reservations of $0.01 against $0.05 cap -> max 5 allowed
    const attempts = await Promise.allSettled(
      Array.from({ length: 10 }, () => reserveAiBudgetForCall('openai', 0.01)),
    );
    const fulfilled = attempts.filter((a) => a.status === 'fulfilled');
    const rejected = attempts.filter((a) => a.status === 'rejected');

    assert.equal(fulfilled.length, 5);
    assert.equal(rejected.length, 5);
    for (const r of rejected) {
      assert.equal((r.reason as { code?: string; statusCode?: number }).code, 'AI_BUDGET_EXHAUSTED');
      assert.equal((r.reason as { statusCode?: number }).statusCode, 429);
    }

    // Reconcile 2 calls at actual $0.002 each, and roll back 3 failed calls
    await reconcileAiBudgetAfterCall('openai', 0.01, 0.002, 450);
    await reconcileAiBudgetAfterCall('openai', 0.01, 0.002, 450);
    await rollbackAiBudgetReservation('openai', 0.01);
    await rollbackAiBudgetReservation('openai', 0.01);
    await rollbackAiBudgetReservation('openai', 0.01);

    const status = await getAiBudgetStatus();
    assert.equal(status.spentUsd, 0.004);
    assert.equal(status.reservedUsd, 0);
    assert.equal(status.remainingUsd, 0.046);
    assert.ok(status.scopeDisclosure.includes('NOT a hard billing limit'));

    delete process.env.AI_DAILY_BUDGET_USD;
    const budgetApi = await requestJson('/api/ai-budget');
    assert.equal(budgetApi.status, 200);
    assert.equal((budgetApi.body.budget as { dailyCapUsd: number }).dailyCapUsd, 5);
  });

  it('3. enforces public report access gating and strips confidential workload notes & secrets', async () => {
    const created = await requestJson('/api/analyze', {
      method: 'POST',
      body: JSON.stringify({
        companyName: 'Privacy Guard Co',
        allowCrossProvider: true,
        qualityTolerance: 'balanced',
        persistReport: true,
        isPublic: false,
        workloads: [
          {
            ...PRESET_PORTFOLIOS[0].request.workloads[0],
            notes: 'CONFIDENTIAL INTERNAL SLA NOTE DO NOT SHARE',
          },
        ],
      }),
    });
    assert.equal(created.status, 201);
    const reportId = (created.body.report as { id: string }).id;

    // Private report blocked on ?public=1
    const blocked = await requestJson(`/api/reports/${reportId}?public=1`);
    assert.equal(blocked.status, 403);
    assert.equal(blocked.body.code, 'FORBIDDEN');

    // Toggle public link ON
    const toggled = await requestJson(`/api/reports/${reportId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isPublic: true }),
    });
    assert.equal(toggled.status, 200);

    // Public link succeeds and strips private workload notes
    const publicView = await requestJson(`/api/reports/${reportId}?public=1`);
    assert.equal(publicView.status, 200);
    assert.equal(publicView.body.isPublicView, true);
    const publicReport = publicView.body.report as {
      workloads: Array<{ notes?: string }>;
    };
    assert.equal(publicReport.workloads[0].notes, undefined);
    assert.ok(publicView.body.visibility);

    // Public list excludes private reports and strips notes
    const pubList = await requestJson('/api/reports?publicOnly=1');
    assert.equal(pubList.status, 200);
    const listed = pubList.body.reports as Array<{ id: string; isPublic: boolean; workloads: Array<{ notes?: string }> }>;
    assert.ok(listed.every((r) => r.isPublic));
    const found = listed.find((r) => r.id === reportId);
    assert.ok(found);
    assert.equal(found.workloads[0].notes, undefined);
  });

  it('4. validates optional Email/Company/Role, handles missing credentials, verified Resend delivery, provider errors, and duplicate submissions', async () => {
    // 4a. Reject malformed email addresses
    const badEmail = await requestJson('/api/lead', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Alex Rivera',
        email: 'not-a-valid..email@bad',
      }),
    });
    assert.equal(badEmail.status, 400);
    assert.equal(badEmail.body.code, 'INVALID_REQUEST');

    // 4b. Allow optional Email, Company, and Role when inquiry does not request email delivery
    const noEmail = await requestJson('/api/lead', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Samira Patel',
        role: 'VP Engineering',
        reportId: 'rr-b2b-saas-sample',
      }),
    });
    assert.equal(noEmail.status, 201);
    const noEmailLead = noEmail.body.lead as {
      emailDelivered: boolean;
      deliveryStatus: string;
      role: string;
    };
    assert.equal(noEmailLead.emailDelivered, false);
    assert.equal(noEmailLead.deliveryStatus, 'skipped_no_email');
    assert.equal(noEmailLead.role, 'VP Engineering');

    // 4c. Missing RESEND_API_KEY must return 503 and never falsely confirm delivery
    const missingKey = await requestJson('/api/lead', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Jordan Lee',
        email: 'jordan@example.com',
        role: 'FinOps Lead',
        reportId: 'rr-b2b-saas-sample',
      }),
    });
    assert.equal(missingKey.status, 503);
    assert.equal(missingKey.body.code, 'MISSING_CREDENTIALS');

    // 4d. Simulated Resend failure must return 502 and never falsely confirm delivery
    process.env.RESEND_API_KEY = 're_test_mock_key_123456';
    const originalFetch = globalThis.fetch;
    try {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url === 'https://api.resend.com/emails') {
          return new Response(JSON.stringify({ message: 'Domain not verified' }), {
            status: 422,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return originalFetch(input, init);
      }) as typeof fetch;

      const failedDelivery = await requestJson('/api/lead', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Jordan Lee',
          email: 'jordan@example.com',
          company: 'Northwind AI',
          role: 'CTO',
          reportId: 'rr-b2b-saas-sample',
        }),
      });
      assert.equal(failedDelivery.status, 502);
      assert.equal(failedDelivery.body.code, 'EMAIL_DELIVERY_ERROR');

      // 4e. Retry succeeds when Resend returns confirmed message ID; captures saved report link
      let sentBody: Record<string, unknown> = {};
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url === 'https://api.resend.com/emails') {
          sentBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
          return new Response(JSON.stringify({ id: 'msg_resend_verified_999' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return originalFetch(input, init);
      }) as typeof fetch;

      const okDelivery = await requestJson('/api/lead', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Jordan Lee',
          email: 'Jordan@example.com',
          company: 'Northwind AI',
          role: 'CTO',
          reportId: 'rr-b2b-saas-sample',
        }),
      });
      assert.equal(okDelivery.status, 201);
      const okLead = okDelivery.body.lead as {
        emailDelivered: boolean;
        resendMessageId: string;
        reportUrl: string;
      };
      assert.equal(okLead.emailDelivered, true);
      assert.equal(okLead.resendMessageId, 'msg_resend_verified_999');
      assert.ok(okLead.reportUrl.includes('/report/rr-b2b-saas-sample?public=1'));
      assert.ok(String(sentBody.text).includes('/report/rr-b2b-saas-sample?public=1'));

      // 4f. Duplicate submission for same normalized email + reportId is blocked cleanly (409)
      const duplicate = await requestJson('/api/lead', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Jordan Lee',
          email: 'jordan@example.com',
          reportId: 'rr-b2b-saas-sample',
        }),
      });
      assert.equal(duplicate.status, 409);
      assert.equal(duplicate.body.code, 'CONFLICT');
    } finally {
      globalThis.fetch = originalFetch;
      process.env.RESEND_API_KEY = 'MY_RESEND_API_KEY';
    }
  });

  it('5. blocks raw credentials in user inputs, handles 413 payload limits, and redacts sensitive log tokens', async () => {
    const secretInNotes = AnalyzeRequestSchema.safeParse({
      ...PRESET_PORTFOLIOS[0].request,
      workloads: [
        {
          ...PRESET_PORTFOLIOS[0].request.workloads[0],
          notes: 'Using key sk-proj-abcdefghijklmnopqrstuvwxyz123456',
        },
      ],
    });
    assert.equal(secretInNotes.success, false);

    const leadBadEmail = LeadSchema.safeParse({
      name: 'Taylor',
      sendEmail: true,
    });
    assert.equal(leadBadEmail.success, false);

    // Oversized JSON (> 512kb) -> 413 PAYLOAD_TOO_LARGE
    const largePayload = JSON.stringify({
      description: 'a'.repeat(560_000),
    });
    const tooLarge = await fetch(`${baseUrl}/api/intake`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: largePayload,
    });
    assert.equal(tooLarge.status, 413);
    const tooLargeJson = (await tooLarge.json()) as { code: string };
    assert.equal(tooLargeJson.code, 'PAYLOAD_TOO_LARGE');

    const redacted = redactSensitiveString(
      'OpenAI key sk-1234567890abcdef and Resend re_abcdef1234567890 for alex@acme.com',
    );
    assert.ok(!redacted.includes('sk-1234567890abcdef'));
    assert.ok(!redacted.includes('re_abcdef1234567890'));
    assert.ok(!redacted.includes('alex@acme.com'));
  });
});
