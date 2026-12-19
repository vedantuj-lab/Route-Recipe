import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../server.ts';
import { calculatePortfolioOptimization, type PortfolioReport } from '../src/lib/engine.ts';
import { buildPdfDocument } from '../src/lib/pdfReport.ts';
import { AnalyzeRequestSchema, type WorkloadItem } from '../src/lib/schemas.ts';
import {
  dbGetReport,
  dbSaveLead,
  dbSaveReport,
} from '../src/server/db.ts';

let tempDir = '';
let server: http.Server;
let baseUrl = '';

const originalEnv = {
  NODE_ENV: process.env.NODE_ENV,
  ROUTERECEIPT_DATA_DIR: process.env.ROUTERECEIPT_DATA_DIR,
  OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
};

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'routereceipt-e2e-'));
  process.env.ROUTERECEIPT_DATA_DIR = tempDir;
  process.env.NODE_ENV = 'production';
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.RESEND_API_KEY;

  const app = await createApp({ enableVite: false, serveDist: true });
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

describe('RouteReceipt Integration Tests (Controlled Doubles) & 13-Step End-to-End Journey', () => {
  it('Integration 1 (Controlled Double): AI Intake returns 503 without credentials, extracts structured workloads when configured, and updates AI budget ledger', async () => {
    // 1. Live unconfigured state must fail cleanly with 503 MISSING_CREDENTIALS
    const unconfigured = await fetch(`${baseUrl}/api/intake`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        description: 'We run 2M customer support chats per month on GPT-4o with 2500 input tokens.',
        preferredAiProvider: 'openai',
      }),
    });
    assert.equal(unconfigured.status, 503);
    const unconfJson = (await unconfigured.json()) as { code: string };
    assert.equal(unconfJson.code, 'MISSING_CREDENTIALS');

    // 2. Controlled OpenAI test double verifies schema validation + missing field detection + budget reconciliation
    process.env.OPENAI_API_KEY = 'sk-test-controlled-double';
    const originalFetch = globalThis.fetch;
    try {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url === 'https://api.openai.com/v1/chat/completions') {
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      companyName: 'Helios Cloud',
                      workloads: [
                        {
                          name: 'Customer Support Triage',
                          category: 'support',
                          provider: 'OpenAI',
                          currentModelId: 'openai/gpt-4o',
                          monthlyRequests: 2_000_000,
                          avgInputTokens: 2500,
                          avgOutputTokens: null,
                          qualityRequirement: 'balanced',
                          constraints: ['low_latency'],
                          repeatedInputPct: 65,
                          cacheEligible: true,
                          batchEligible: false,
                          batchEligiblePct: 0,
                          latencyRequirement: 'realtime',
                          notes: 'Extracted from intake prompt',
                        },
                      ],
                      missingFields: [],
                      clarificationQuestions: [],
                      extractionNotes: 'Output token average omitted by user.',
                    }),
                  },
                },
              ],
              usage: { prompt_tokens: 800, completion_tokens: 220 },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return originalFetch(input, init);
      }) as typeof fetch;

      const intakeRes = await fetch(`${baseUrl}/api/intake`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: 'Helios Cloud',
          description:
            'We handle 2M customer support chats monthly on OpenAI gpt-4o with 2,500 average input tokens and repeated system instructions.',
          preferredAiProvider: 'openai',
        }),
      });
      assert.equal(intakeRes.status, 200);
      const intakeJson = (await intakeRes.json()) as {
        providerUsed: string;
        extraction: {
          workloads: Array<{ currentModelId: string; avgOutputTokens: number | null }>;
          missingFields: string[];
          clarificationQuestions: string[];
        };
      };
      assert.equal(intakeJson.providerUsed, 'openai');
      assert.equal(intakeJson.extraction.workloads[0].currentModelId, 'openai/gpt-4o');
      assert.equal(intakeJson.extraction.workloads[0].avgOutputTokens, null);
      assert.ok(intakeJson.extraction.missingFields.some((f) => f.includes('avgOutputTokens')));
      assert.ok(intakeJson.extraction.clarificationQuestions.length >= 1);

      // Verify budget ledger recorded real reconciled token cost and zero leftover reservation
      const budgetRes = await fetch(`${baseUrl}/api/ai-budget`);
      assert.equal(budgetRes.status, 200);
      const budgetJson = (await budgetRes.json()) as {
        budget: { spentUsd: number; reservedUsd: number; providers: { openai: { requestsCount: number } } };
      };
      assert.ok(budgetJson.budget.spentUsd > 0);
      assert.equal(budgetJson.budget.reservedUsd, 0);
      assert.equal(budgetJson.budget.providers.openai.requestsCount, 1);
    } finally {
      globalThis.fetch = originalFetch;
      delete process.env.OPENAI_API_KEY;
    }
  });

  it('Integration 2 (Controlled Double): Supabase REST & RPC persistence payloads and headers match schema contract', async () => {
    process.env.SUPABASE_URL = 'https://mock-project.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_mock_service_role_key';
    const capturedCalls: Array<{ url: string; method: string; body?: string; headers: Record<string, string> }> = [];
    const originalFetch = globalThis.fetch;

    try {
      const sampleReport = calculatePortfolioOptimization(
        {
          companyName: 'Supabase Contract Co',
          allowCrossProvider: true,
          qualityTolerance: 'balanced',
          isPublic: true,
          workloads: [
            {
              id: 'wk-sb-1',
              name: 'Doc Summarizer',
              category: 'summarization',
              currentProvider: 'OpenAI',
              currentModelId: 'openai/gpt-4o',
              monthlyRequests: 100_000,
              avgInputTokens: 2000,
              avgOutputTokens: 300,
              qualityRequirement: 'balanced',
              constraints: [],
              latencyRequirement: 'flexible',
              routingEnabled: true,
              routingSimplePct: 50,
              routingMediumPct: 30,
              cacheEligible: true,
              repeatedInputPct: 50,
              cacheHitRatePct: 70,
              batchEligible: true,
              batchEligiblePct: 40,
              commitmentDiscountPct: 0,
            },
          ],
        },
        'rr-sb-contract-01',
      );

      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        const headers = (init?.headers ?? {}) as Record<string, string>;
        capturedCalls.push({
          url,
          method: init?.method ?? 'GET',
          body: init?.body ? String(init.body) : undefined,
          headers,
        });

        if (url.endsWith('/rest/v1/reports')) {
          return new Response(null, { status: 204 });
        }
        if (url.includes('/rest/v1/reports?id=eq.rr-sb-contract-01')) {
          return new Response(
            JSON.stringify([{ payload: sampleReport, is_public: true }]),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        if (url.endsWith('/rest/v1/leads')) {
          return new Response(
            JSON.stringify([{ id: 'uuid-lead-1', created_at: new Date().toISOString() }]),
            { status: 201, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return originalFetch(input, init);
      }) as typeof fetch;

      await dbSaveReport(sampleReport);
      const loaded = await dbGetReport('rr-sb-contract-01');
      assert.equal(loaded?.id, 'rr-sb-contract-01');

      const savedLead = await dbSaveLead(
        {
          name: 'Alex Rivera',
          email: 'alex@sb.example.com',
          company: 'Supabase Contract Co',
          role: 'Architect',
          reportId: 'rr-sb-contract-01',
        },
        {
          emailDelivered: true,
          resendMessageId: 'msg_123',
          deliveryStatus: 'delivered',
          reportUrl: 'https://example.com/report/rr-sb-contract-01?public=1',
        },
      );
      assert.equal(savedLead.id, 'uuid-lead-1');
      assert.equal(capturedCalls.length, 3);
      assert.equal(
        capturedCalls[0].headers.Authorization,
        'Bearer sb_secret_mock_service_role_key',
      );
      assert.ok(capturedCalls[2].body?.includes('"role":"Architect"'));
    } finally {
      globalThis.fetch = originalFetch;
      delete process.env.SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    }
  });

  it('Integration 3: sliding-window rate limiter enforces 429 RATE_LIMIT_EXCEEDED cleanly', async () => {
    // /api/lead has limit 10 requests per 60s; use invalid empty payloads so Resend is never called
    let hit429 = false;
    for (let i = 0; i < 12; i++) {
      const res = await fetch(`${baseUrl}/api/lead`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.77' },
        body: JSON.stringify({}),
      });
      if (res.status === 429) {
        const body = (await res.json()) as { code: string };
        assert.equal(body.code, 'RATE_LIMIT_EXCEEDED');
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true, 'Expected rate limiter to trigger HTTP 429 within burst threshold');
  });

  it('E2E User Journey (Steps 1–13): landing -> workload entry & review -> analysis -> scenario simulator -> save -> public share -> PDF -> email', async () => {
    // Step 1: Open landing page (built dist/index.html served by Express)
    const homeRes = await fetch(`${baseUrl}/`);
    assert.equal(homeRes.status, 200);
    const homeHtml = await homeRes.text();
    assert.ok(homeHtml.includes('RouteReceipt — Your AI Bill Has a Better Option.'));
    assert.ok(homeHtml.includes('<div id="root">'));

    // Step 2: Load model catalog for analysis setup
    const modelsRes = await fetch(`${baseUrl}/api/models`);
    assert.equal(modelsRes.status, 200);
    const modelsJson = (await modelsRes.json()) as {
      providers: string[];
      models: Array<{ id: string }>;
    };
    assert.equal(modelsJson.providers.length, 6);
    assert.ok(modelsJson.models.length >= 20);

    // Step 3–5: Enter, review, and confirm workload configuration
    const reviewedWorkloads: WorkloadItem[] = [
      {
        id: 'wk-e2e-1',
        name: 'Enterprise Support Copilot',
        category: 'support',
        currentProvider: 'OpenAI',
        currentModelId: 'openai/gpt-4o',
        monthlyRequests: 1_500_000,
        avgInputTokens: 2_400,
        avgOutputTokens: 450,
        qualityRequirement: 'balanced',
        constraints: ['low_latency', 'structured_output'],
        latencyRequirement: 'realtime',
        routingEnabled: true,
        routingSimplePct: 60,
        routingMediumPct: 25,
        cacheEligible: true,
        repeatedInputPct: 65,
        cacheHitRatePct: 75,
        batchEligible: false,
        batchEligiblePct: 0,
        commitmentDiscountPct: 0,
        notes: 'INTERNAL CONFIDENTIAL RUNBOOK: Escalate billing disputes to tier 2.',
      },
      {
        id: 'wk-e2e-2',
        name: 'Nightly Contract Extractor',
        category: 'extraction',
        currentProvider: 'Anthropic',
        currentModelId: 'anthropic/claude-opus-5-5',
        monthlyRequests: 250_000,
        avgInputTokens: 5_000,
        avgOutputTokens: 600,
        qualityRequirement: 'balanced',
        constraints: ['structured_output', 'async_processing'],
        latencyRequirement: 'batch_async',
        routingEnabled: true,
        routingSimplePct: 50,
        routingMediumPct: 30,
        cacheEligible: true,
        repeatedInputPct: 40,
        cacheHitRatePct: 60,
        batchEligible: true,
        batchEligiblePct: 80,
        commitmentDiscountPct: 0,
        notes: 'PRIVATE NOTE: Uses internal legal template v4.',
      },
    ];

    const draftPayload = {
      companyName: 'Meridian FinOps Inc',
      allowCrossProvider: true,
      qualityTolerance: 'balanced' as const,
      persistReport: true,
      isPublic: false,
      workloads: reviewedWorkloads,
    };
    const draftCheck = AnalyzeRequestSchema.safeParse(draftPayload);
    assert.equal(draftCheck.success, true);

    // Step 6 & 10: Run deterministic analysis and save report
    const analyzeRes = await fetch(`${baseUrl}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draftPayload),
    });
    assert.equal(analyzeRes.status, 201);
    const { report } = (await analyzeRes.json()) as { report: PortfolioReport };
    assert.ok(report.id.startsWith('rr-'));
    assert.ok(report.baselineMonthly > report.verifiedOptimizedMonthly);
    assert.ok(report.verifiedMonthlySavings > 0);
    assert.equal(report.workloads.length, 2);

    // Step 7: Review recommendations (3-tier decision matrix per workload)
    for (const wk of report.workloads) {
      assert.ok(wk.modelRecommendations);
      assert.ok(wk.modelRecommendations.bestQuality);
      assert.ok(wk.modelRecommendations.bestBalance);
      assert.ok(wk.modelRecommendations.lowestSuitableCost);
      assert.equal(wk.trace.doubleCountCheckPassed, true);
    }

    // Step 8 & 9: Modify optimization settings (interactive simulator) and compare 3 scenarios
    const noBatchSim = calculatePortfolioOptimization(
      {
        ...draftPayload,
        simulator: {
          enableModelReplacement: true,
          enableRouting: true,
          enableCaching: true,
          enableBatch: false,
          enableCommitmentDiscount: false,
        },
      },
      report.id,
    );
    assert.equal(noBatchSim.breakdown.batchSavings, 0);
    assert.ok(noBatchSim.verifiedOptimizedMonthly >= report.verifiedOptimizedMonthly);
    assert.equal(report.scenarios?.length, 3);
    assert.deepEqual(
      report.scenarios?.map((s) => s.id),
      ['CONSERVATIVE', 'BALANCED', 'AGGRESSIVE'],
    );

    // Step 10b: Verify saved report appears in /api/reports
    const savedListRes = await fetch(`${baseUrl}/api/reports`);
    assert.equal(savedListRes.status, 200);
    const savedListJson = (await savedListRes.json()) as { reports: PortfolioReport[] };
    assert.ok(savedListJson.reports.some((r) => r.id === report.id));

    // Step 11: Enable public sharing & open sanitized public report
    const publishRes = await fetch(`${baseUrl}/api/reports/${report.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPublic: true }),
    });
    assert.equal(publishRes.status, 200);

    const publicRes = await fetch(`${baseUrl}/api/reports/${report.id}?public=1`);
    assert.equal(publicRes.status, 200);
    const publicJson = (await publicRes.json()) as {
      report: PortfolioReport;
      isPublicView: boolean;
    };
    assert.equal(publicJson.isPublicView, true);
    assert.equal(publicJson.report.workloads[0].notes, undefined);
    assert.equal(publicJson.report.workloads[1].notes, undefined);

    // Step 12: Download multi-page formatted PDF from sanitized public report
    const pdfDoc = buildPdfDocument(publicJson.report, { isPublicView: true });
    const pdfBytes = pdfDoc.output('arraybuffer');
    assert.ok(Buffer.from(pdfBytes.slice(0, 8)).toString('ascii').startsWith('%PDF-1.'));
    assert.ok(pdfDoc.getNumberOfPages() >= 2);

    // Step 13: Send saved report by email via Resend (controlled test double)
    process.env.RESEND_API_KEY = 're_e2e_mock_key';
    const originalFetch = globalThis.fetch;
    try {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url === 'https://api.resend.com/emails') {
          return new Response(JSON.stringify({ id: 'msg_e2e_journey_01' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return originalFetch(input, init);
      }) as typeof fetch;

      const emailRes = await fetch(`${baseUrl}/api/lead`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Taylor Chen',
          email: 'taylor@meridian.example.com',
          company: 'Meridian FinOps Inc',
          role: 'VP Engineering',
          reportId: report.id,
          sendEmail: true,
        }),
      });
      assert.equal(emailRes.status, 201);
      const emailJson = (await emailRes.json()) as {
        lead: { emailDelivered: boolean; resendMessageId: string; reportUrl: string };
      };
      assert.equal(emailJson.lead.emailDelivered, true);
      assert.equal(emailJson.lead.resendMessageId, 'msg_e2e_journey_01');
      assert.ok(emailJson.lead.reportUrl.includes(`/report/${report.id}?public=1`));
    } finally {
      globalThis.fetch = originalFetch;
      delete process.env.RESEND_API_KEY;
    }
  });
});
