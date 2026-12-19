import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'crypto';
import path from 'path';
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
import {
  dbAttachAiReview,
  dbDeleteReport,
  dbGetReport,
  dbListReports,
  dbSaveLead,
  dbSaveReport,
  dbUpdateReportPrivacy,
  getIntegrationStatus,
} from './src/server/db.ts';
import { sendLeadNotificationEmail } from './src/server/emailService.ts';
import { AppError, safeLog, sendError } from './src/server/errors.ts';
import { enforceRateLimit } from './src/server/rateLimit.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function wrapAsync(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(handler(req, res, next)).catch((err) => sendError(res, err));
  };
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // Malformed JSON body error handler
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      return sendError(res, new AppError(400, 'INVALID_REQUEST', 'Malformed JSON request body.'));
    }
    return next(err);
  });

  // Read-only integration capability status (boolean flags only, never secrets)
  app.get('/api/health/integrations', (_req: Request, res: Response) => {
    res.json({ status: getIntegrationStatus() });
  });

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

  // List saved reports (supports ?publicOnly=1)
  app.get(
    '/api/reports',
    wrapAsync(async (req: Request, res: Response) => {
      const publicOnly = req.query.publicOnly === '1';
      const reports = await dbListReports();
      const filtered = publicOnly ? reports.filter((r) => r.isPublic) : reports;
      return res.json({ reports: filtered });
    }),
  );

  // Retrieve single report with ID validation & public privacy guard
  app.get(
    '/api/reports/:id',
    wrapAsync(async (req: Request, res: Response) => {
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
          'INVALID_REQUEST',
          'This optimization receipt is private. Enable public sharing on the report to access via public link.',
        );
      }

      if (publicAccessMode) {
        // Strip internal engineering notes when accessed in public view
        return res.json({
          report: {
            ...report,
            workloads: report.workloads.map((w) => ({ ...w, notes: undefined })),
          },
        });
      }

      return res.json({ report });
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

  // Lead submission + verified Resend email delivery
  app.post(
    '/api/lead',
    wrapAsync(async (req: Request, res: Response) => {
      await enforceRateLimit(req, 'lead', 10, 60);

      const parsed = LeadSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          'INVALID_REQUEST',
          'Please provide a valid name, work email, and company name.',
          parsed.error.flatten(),
        );
      }

      try {
        const delivery = await sendLeadNotificationEmail(parsed.data);
        const saved = await dbSaveLead(parsed.data, {
          emailDelivered: true,
          resendMessageId: delivery.messageId,
        });

        safeLog('info', 'Lead captured and email delivered', {
          leadId: saved.id,
          reportId: parsed.data.reportId ?? null,
          resendMessageId: delivery.messageId,
        });

        return res.status(201).json({
          lead: {
            id: saved.id,
            createdAt: saved.createdAt,
            company: saved.company,
            emailDelivered: true,
            resendMessageId: delivery.messageId,
          },
        });
      } catch (err) {
        // Persist lead record with explicit failed delivery status, then propagate failure
        await dbSaveLead(parsed.data, {
          emailDelivered: false,
          resendMessageId: null,
        }).catch(() => undefined);
        throw err;
      }
    }),
  );

  // Unknown API routes return typed 404 JSON rather than falling through to SPA HTML
  app.all('/api/*', (_req: Request, res: Response) => {
    sendError(res, new AppError(404, 'NOT_FOUND', 'API endpoint not found.'));
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    safeLog('info', `RouteReceipt server listening on port ${PORT}`, {
      integrations: getIntegrationStatus(),
    });
  });
}

createApp().catch((err) => {
  safeLog('error', 'Failed to start RouteReceipt server', { err });
  process.exit(1);
});
