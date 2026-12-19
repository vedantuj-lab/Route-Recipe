import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { calculatePortfolioOptimization } from './src/lib/engine.ts';
import { MODEL_CATALOG, PROVIDERS, getCatalogHealthSummary } from './src/lib/models.ts';
import {
  AiAuditRequestSchema,
  AnalyzeRequestSchema,
  CreateReportRequestSchema,
  IntakeRequestSchema,
  LeadSchema,
  ReportIdParamSchema,
  UpdateReportPrivacySchema,
} from './src/lib/schemas.ts';
import { extractIntakeWorkloads, generateArchitectureAudit } from './src/server/aiService.ts';
import { getAiBudgetStatus } from './src/server/budget.ts';
import {
  dbAttachAiReview,
  dbDeleteReport,
  dbFindDuplicateLead,
  dbGetReport,
  dbListReports,
  dbSaveLead,
  dbSaveReport,
  dbUpdateReportPrivacy,
  getIntegrationStatus,
} from './src/server/db.ts';
import { buildSavedReportUrl, sendLeadNotificationEmail } from './src/server/emailService.ts';
import { AppError, safeLog, sendError } from './src/server/errors.ts';
import { enforceRateLimit } from './src/server/rateLimit.ts';
import {
  PUBLIC_REPORT_VISIBILITY_POLICY,
  sanitizeReportForPublic,
} from './src/server/sanitize.ts';

const PORT = Number(process.env.PORT) || 3000;

function wrapAsync(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(handler(req, res, next)).catch((err) => sendError(res, err));
  };
}

function resolveAppBaseUrl(req: Request): string {
  const configured =
    process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || '';
  if (configured && configured !== 'MY_APP_URL' && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  const host = req.get('host');
  if (host) {
    return `${req.protocol}://${host}`;
  }
  return `http://localhost:${PORT}`;
}

export async function createApp(options: { enableVite?: boolean; serveDist?: boolean } = {}) {
  const isProduction = process.env.NODE_ENV === 'production';
  const app = express();
  app.set('trust proxy', 1);

  // Baseline security headers (preserve iframe compatibility inside AI Studio)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '512kb' }));

  // Malformed JSON and oversized payload error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
      return sendError(
        res,
        new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds the 512KB limit.'),
      );
    }
    if (err instanceof SyntaxError && 'body' in err) {
      return sendError(res, new AppError(400, 'INVALID_REQUEST', 'Malformed JSON request body.'));
    }
    return next(err);
  });

  // Read-only integration capability status (boolean flags only, never secrets)
  app.get('/api/health/integrations', (_req: Request, res: Response) => {
    res.json({ status: getIntegrationStatus() });
  });

  // Application-level AI daily spending ledger status ($5/day UTC safeguard)
  app.get(
    '/api/ai-budget',
    wrapAsync(async (req: Request, res: Response) => {
      await enforceRateLimit(req, 'budget-read', 60, 60);
      const budget = await getAiBudgetStatus();
      return res.json({ budget });
    }),
  );

  // Verified multi-provider model pricing catalog
  app.get('/api/models', (_req: Request, res: Response) => {
    res.json({
      providers: PROVIDERS,
      summary: getCatalogHealthSummary(),
      models: MODEL_CATALOG,
    });
  });

  // Natural-language workload intake -> AI extraction -> validation & missing-field detection
  app.post(
    '/api/intake',
    wrapAsync(async (req: Request, res: Response) => {
      await enforceRateLimit(req, 'intake', 20, 60);

      const parsed = IntakeRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'INVALID_REQUEST',
          'Invalid natural-language intake request.',
          parsed.error.flatten(),
        );
      }

      const result = await extractIntakeWorkloads(parsed.data);
      safeLog('info', 'Intake extraction completed', {
        providerUsed: result.providerUsed,
        modelUsed: result.modelUsed,
        workloadCount: result.extraction.workloads.length,
        missingCount: result.extraction.missingFields.length,
      });

      return res.status(200).json(result);
    }),
  );

  // Deterministic optimization calculation engine (zero LLM math)
  app.post(
    '/api/analyze',
    wrapAsync(async (req: Request, res: Response) => {
      await enforceRateLimit(req, 'analyze', 40, 60);

      const parsed = AnalyzeRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'INVALID_REQUEST',
          'Invalid workload configuration.',
          parsed.error.flatten(),
        );
      }

      const reportId = `rr-${crypto.randomBytes(4).toString('hex')}`;
      const report = calculatePortfolioOptimization(parsed.data, reportId);

      if (parsed.data.persistReport) {
        await dbSaveReport(report);
        safeLog('info', 'Analysis report saved', {
          reportId: report.id,
          workloadCount: report.workloads.length,
        });
        return res.status(201).json({ report, persisted: true });
      }

      return res.status(200).json({ report, persisted: false });
    }),
  );

  // Create report explicitly
  app.post(
    '/api/reports',
    wrapAsync(async (req: Request, res: Response) => {
      await enforceRateLimit(req, 'reports-write', 30, 60);

      const parsed = CreateReportRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'INVALID_REQUEST',
          'Invalid report creation payload.',
          parsed.error.flatten(),
        );
      }

      const reportId = `rr-${crypto.randomBytes(4).toString('hex')}`;
      const report = calculatePortfolioOptimization(parsed.data, reportId);
      await dbSaveReport(report);
      return res.status(201).json({ report });
    }),
  );

  // List saved reports (supports ?publicOnly=1 with full public sanitization)
  app.get(
    '/api/reports',
    wrapAsync(async (req: Request, res: Response) => {
      await enforceRateLimit(req, 'reports-read', 120, 60);
      const publicOnly = req.query.publicOnly === '1';
      const reports = await dbListReports();
      const filtered = publicOnly
        ? reports.filter((r) => r.isPublic).map(sanitizeReportForPublic)
        : reports;
      return res.json({ reports: filtered });
    }),
  );

  // Retrieve single report with ID validation & strict public privacy isolation
  app.get(
    '/api/reports/:id',
    wrapAsync(async (req: Request, res: Response) => {
      await enforceRateLimit(req, 'reports-read', 120, 60);

      const idParsed = ReportIdParamSchema.safeParse(req.params.id);
      if (!idParsed.success) {
        throw new AppError(400, 'INVALID_REQUEST', 'Invalid report ID format.');
      }

      const report = await dbGetReport(idParsed.data);
      if (!report) {
        throw new AppError(404, 'NOT_FOUND', 'Report not found.');
      }

      const publicAccessMode = req.query.public === '1';
      if (publicAccessMode && !report.isPublic) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'This optimization receipt is private. Enable public link sharing on the report to access via public link.',
        );
      }

      if (publicAccessMode) {
        return res.json({
          report: sanitizeReportForPublic(report),
          isPublicView: true,
          visibility: PUBLIC_REPORT_VISIBILITY_POLICY,
        });
      }

      return res.json({ report, isPublicView: false });
    }),
  );

  // Update report privacy setting
  app.patch(
    '/api/reports/:id',
    wrapAsync(async (req: Request, res: Response) => {
      await enforceRateLimit(req, 'reports-write', 30, 60);

      const idParsed = ReportIdParamSchema.safeParse(req.params.id);
      if (!idParsed.success) {
        throw new AppError(400, 'INVALID_REQUEST', 'Invalid report ID format.');
      }

      const bodyParsed = UpdateReportPrivacySchema.safeParse(req.body);
      if (!bodyParsed.success) {
        throw new AppError(
          400,
          'INVALID_REQUEST',
          'Invalid privacy update payload.',
          bodyParsed.error.flatten(),
        );
      }

      const updated = await dbUpdateReportPrivacy(idParsed.data, bodyParsed.data.isPublic);
      if (!updated) {
        throw new AppError(404, 'NOT_FOUND', 'Report not found.');
      }

      return res.json({ report: updated });
    }),
  );

  // Delete report
  app.delete(
    '/api/reports/:id',
    wrapAsync(async (req: Request, res: Response) => {
      await enforceRateLimit(req, 'reports-write', 30, 60);

      const idParsed = ReportIdParamSchema.safeParse(req.params.id);
      if (!idParsed.success) {
        throw new AppError(400, 'INVALID_REQUEST', 'Invalid report ID format.');
      }

      const deleted = await dbDeleteReport(idParsed.data);
      if (!deleted) {
        throw new AppError(404, 'NOT_FOUND', 'Report not found.');
      }
      return res.json({ ok: true });
    }),
  );

  // AI-powered architecture review via @google/genai Interactions API
  app.post(
    '/api/ai-audit',
    wrapAsync(async (req: Request, res: Response) => {
      await enforceRateLimit(req, 'ai-audit', 12, 60);

      const parsed = AiAuditRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'INVALID_REQUEST',
          'Invalid AI audit payload.',
          parsed.error.flatten(),
        );
      }

      const review = await generateArchitectureAudit(parsed.data);
      if (parsed.data.reportId) {
        await dbAttachAiReview(parsed.data.reportId, review);
      }

      safeLog('info', 'AI architecture audit completed', {
        reportId: parsed.data.reportId ?? null,
        modelUsed: review.modelUsed,
      });

      return res.json({ review });
    }),
  );

  // Lead & saved report email delivery via Resend (with duplicate protection & optional Email/Company/Role)
  app.post(
    '/api/lead',
    wrapAsync(async (req: Request, res: Response) => {
      await enforceRateLimit(req, 'lead', 10, 60);

      const parsed = LeadSchema.safeParse(req.body);
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0]?.message;
        throw new AppError(
          400,
          'INVALID_REQUEST',
          firstIssue || 'Please check your contact fields and email address.',
          parsed.error.flatten(),
        );
      }

      const lead = parsed.data;
      const report = lead.reportId ? await dbGetReport(lead.reportId) : undefined;
      if (lead.reportId && !report) {
        throw new AppError(404, 'NOT_FOUND', 'Referenced optimization report was not found.');
      }

      const normalizedEmail = lead.email ? lead.email.trim().toLowerCase() : null;
      const existingDuplicate = await dbFindDuplicateLead({
        normalizedEmail,
        reportId: lead.reportId,
        name: lead.name,
        company: lead.company,
      });

      if (existingDuplicate) {
        throw new AppError(
          409,
          'CONFLICT',
          normalizedEmail
            ? `This optimization report was already sent to that email address on ${existingDuplicate.createdAt.slice(0, 10)}.`
            : 'A duplicate inquiry was already recorded in the last 10 minutes.',
          {
            existingLeadId: existingDuplicate.id,
            existingCreatedAt: existingDuplicate.createdAt,
            resendMessageId: existingDuplicate.resendMessageId,
          },
        );
      }

      const appBaseUrl = resolveAppBaseUrl(req);
      const reportUrl = buildSavedReportUrl(appBaseUrl, lead.reportId);
      const wantsEmailDelivery = lead.sendEmail ?? Boolean(lead.email);

      if (!wantsEmailDelivery || !lead.email) {
        const saved = await dbSaveLead(lead, {
          emailDelivered: false,
          resendMessageId: null,
          deliveryStatus: 'skipped_no_email',
          reportUrl,
        });

        safeLog('info', 'Lead inquiry saved without email delivery', {
          leadId: saved.id,
          reportId: lead.reportId ?? null,
        });

        return res.status(201).json({
          lead: {
            id: saved.id,
            createdAt: saved.createdAt,
            company: saved.company ?? null,
            role: saved.role ?? null,
            reportUrl: saved.reportUrl,
            deliveryStatus: saved.deliveryStatus,
            emailDelivered: false,
            resendMessageId: null,
          },
        });
      }

      try {
        const delivery = await sendLeadNotificationEmail(lead, { report, appBaseUrl });
        const saved = await dbSaveLead(lead, {
          emailDelivered: true,
          resendMessageId: delivery.messageId,
          deliveryStatus: 'delivered',
          reportUrl: delivery.reportUrl,
        });

        safeLog('info', 'Lead captured and email delivered', {
          leadId: saved.id,
          reportId: lead.reportId ?? null,
          resendMessageId: delivery.messageId,
        });

        return res.status(201).json({
          lead: {
            id: saved.id,
            createdAt: saved.createdAt,
            company: saved.company ?? null,
            role: saved.role ?? null,
            reportUrl: delivery.reportUrl,
            deliveryStatus: 'delivered',
            emailDelivered: true,
            resendMessageId: delivery.messageId,
          },
        });
      } catch (err) {
        // Record failed delivery explicitly without falsely confirming delivery
        await dbSaveLead(lead, {
          emailDelivered: false,
          resendMessageId: null,
          deliveryStatus: 'failed',
          reportUrl,
        }).catch(() => undefined);
        throw err;
      }
    }),
  );

  // Unknown API routes return typed 404 JSON rather than falling through to SPA HTML
  app.all('/api/*', (_req: Request, res: Response) => {
    sendError(res, new AppError(404, 'NOT_FOUND', 'API endpoint not found.'));
  });

  const shouldEnableVite = options.enableVite ?? !isProduction;
  const shouldServeDist = options.serveDist ?? isProduction;
  if (shouldEnableVite) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (shouldServeDist) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  createApp()
    .then((app) => {
      app.listen(PORT, '0.0.0.0', () => {
        safeLog('info', `RouteReceipt server listening on port ${PORT}`, {
          integrations: getIntegrationStatus(),
        });
      });
    })
    .catch((err) => {
      safeLog('error', 'Failed to start RouteReceipt server', { err });
      process.exit(1);
    });
}
