import { z } from 'zod';
import { MODEL_MAP, type ProviderName } from './models.ts';

export const MAX_WORKLOADS = 12;

const SECRET_PATTERN =
  /(sk-[a-zA-Z0-9_-]{16,}|AIza[0-9A-Za-z_-]{20,}|re_[a-zA-Z0-9_-]{16,}|sb_secret_[a-zA-Z0-9_-]{12,}|eyJ[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}\.)/;

export function containsCredentialPattern(value: string | undefined | null): boolean {
  if (!value) return false;
  return SECRET_PATTERN.test(value);
}

const SafeNotesString = z
  .string()
  .trim()
  .max(1500, 'Description must be under 1,500 characters.')
  .refine((val) => !containsCredentialPattern(val), {
    message: 'For security, remove API keys or authentication tokens before saving.',
  });

export const WorkloadCategorySchema = z.enum([
  'support',
  'chat',
  'classification',
  'summarization',
  'content_generation',
  'coding',
  'reasoning',
  'rag',
  'agentic',
  'extraction',
  'other',
]);

export type WorkloadCategory = z.infer<typeof WorkloadCategorySchema>;

export const QualityRequirementSchema = z.enum(['frontier', 'balanced', 'cost_efficient']);
export type QualityRequirement = z.infer<typeof QualityRequirementSchema>;

export const QualityToleranceSchema = z.enum(['strict', 'balanced', 'aggressive']);
export type QualityTolerance = z.infer<typeof QualityToleranceSchema>;

export const WorkloadConstraintSchema = z.enum([
  'low_latency',
  'high_accuracy',
  'complex_reasoning',
  'structured_output',
  'long_context',
  'async_processing',
]);
export type WorkloadConstraint = z.infer<typeof WorkloadConstraintSchema>;

export const LatencyRequirementSchema = z.enum([
  'realtime',
  'interactive',
  'flexible',
  'batch_async',
]);
export type LatencyRequirement = z.infer<typeof LatencyRequirementSchema>;

export const ProviderNameSchema = z.enum([
  'OpenAI',
  'Anthropic',
  'Google',
  'Mistral',
  'DeepSeek',
  'Together AI',
]);

const KnownModelIdSchema = z
  .string()
  .min(1, 'Please select a valid model.')
  .refine((id) => Boolean(MODEL_MAP[id]), {
    message: 'Unknown model ID. Must match a supported RouteReceipt catalog model.',
  });

export const WorkloadItemSchema = z
  .object({
    id: z.string().min(1).max(64),
    name: z
      .string()
      .trim()
      .min(1, 'Workload name is required.')
      .max(120, 'Workload name must be under 120 characters.')
      .refine((val) => !containsCredentialPattern(val), {
        message: 'Workload name cannot contain API credentials.',
      }),
    category: WorkloadCategorySchema,
    currentProvider: ProviderNameSchema.optional(),
    currentModelId: KnownModelIdSchema,
    monthlyRequests: z
      .number({ message: 'Monthly requests must be a valid number.' })
      .finite('Monthly requests must be a finite number.')
      .int('Monthly requests must be a whole number.')
      .min(0, 'Monthly requests cannot be negative.')
      .max(1_000_000_000, 'Monthly requests cannot exceed 1,000,000,000.'),
    avgInputTokens: z
      .number({ message: 'Average input tokens must be a valid number.' })
      .finite('Average input tokens must be a finite number.')
      .min(0, 'Average input tokens cannot be negative.')
      .max(2_000_000, 'Average input tokens cannot exceed 2,000,000.'),
    avgOutputTokens: z
      .number({ message: 'Average output tokens must be a valid number.' })
      .finite('Average output tokens must be a finite number.')
      .min(0, 'Average output tokens cannot be negative.')
      .max(200_000, 'Average output tokens cannot exceed 200,000.'),
    qualityRequirement: QualityRequirementSchema.default('balanced'),
    constraints: z.array(WorkloadConstraintSchema).max(6).default([]),
    latencyRequirement: LatencyRequirementSchema.default('interactive'),
    targetModelId: KnownModelIdSchema.optional(),
    routingEnabled: z.boolean().default(true),
    routingSimplePct: z.number().finite().min(0).max(100).default(55),
    routingMediumPct: z.number().finite().min(0).max(100).default(25),
    routingComplexPct: z.number().finite().min(0).max(100).optional(),
    routingSimpleModelId: KnownModelIdSchema.optional(),
    routingMediumModelId: KnownModelIdSchema.optional(),
    cacheEligible: z.boolean().default(true),
    repeatedInputPct: z
      .number({ message: 'Repeated input percentage must be a valid number.' })
      .finite()
      .min(0, 'Repeated input percentage cannot be negative.')
      .max(95, 'Repeated input percentage cannot exceed 95%.')
      .default(60),
    cacheHitRatePct: z
      .number({ message: 'Cache hit rate must be a valid number.' })
      .finite()
      .min(0, 'Cache hit rate cannot be negative.')
      .max(95, 'Cache hit rate cannot exceed 95%.')
      .default(70),
    batchEligible: z.boolean().default(false),
    batchEligiblePct: z
      .number({ message: 'Batch percentage must be a valid number.' })
      .finite()
      .min(0, 'Batch percentage cannot be negative.')
      .max(100, 'Batch percentage cannot exceed 100%.')
      .default(0),
    commitmentDiscountPct: z
      .number()
      .finite()
      .min(0, 'Commitment discount cannot be negative.')
      .max(30, 'Commitment discount cannot exceed 30%.')
      .default(0),
    notes: SafeNotesString.optional(),
  })
  .superRefine((val, ctx) => {
    const model = MODEL_MAP[val.currentModelId];
    if (model && val.currentProvider && model.provider !== val.currentProvider) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['currentModelId'],
        message: `Model "${model.name}" belongs to ${model.provider}, not ${val.currentProvider}.`,
      });
    }
    if (val.routingSimplePct + val.routingMediumPct > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['routingMediumPct'],
        message: 'Simple and balanced routing percentages cannot exceed 100%.',
      });
    }
    if (
      typeof val.routingComplexPct === 'number' &&
      Math.abs(val.routingSimplePct + val.routingMediumPct + val.routingComplexPct - 100) > 0.001
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['routingComplexPct'],
        message: 'Routing percentages (Simple + Balanced + Complex) must total 100%.',
      });
    }
  });

export type WorkloadItem = z.infer<typeof WorkloadItemSchema>;

export const SimulatorControlsSchema = z.object({
  enableModelReplacement: z.boolean().default(true),
  enableRouting: z.boolean().default(true),
  enableCaching: z.boolean().default(true),
  enableBatch: z.boolean().default(true),
  enableCommitmentDiscount: z.boolean().default(false),
});

export type SimulatorControls = z.infer<typeof SimulatorControlsSchema>;

export const AnalyzeRequestSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(1, 'Organization name is required.')
    .max(120)
    .refine((val) => !containsCredentialPattern(val), {
      message: 'Organization name cannot contain API credentials.',
    })
    .default('Acme AI Engineering'),
  allowCrossProvider: z.boolean().default(true),
  qualityTolerance: QualityToleranceSchema.default('balanced'),
  persistReport: z.boolean().default(true),
  isPublic: z.boolean().default(false),
  simulator: SimulatorControlsSchema.optional(),
  workloads: z
    .array(WorkloadItemSchema)
    .min(1, 'At least 1 workload is required.')
    .max(MAX_WORKLOADS, `Maximum of ${MAX_WORKLOADS} workloads per portfolio.`),
});

export interface AnalyzeRequest {
  companyName: string;
  allowCrossProvider: boolean;
  qualityTolerance: QualityTolerance;
  persistReport?: boolean;
  isPublic?: boolean;
  simulator?: Partial<SimulatorControls>;
  workloads: WorkloadItem[];
}
export type ParsedAnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

// Intake API Schemas (Natural-language extraction + clarification detection)
export const IntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(15, 'Describe your LLM workload in at least 15 characters.')
    .max(4000, 'Description must be under 4,000 characters.')
    .refine((val) => !containsCredentialPattern(val), {
      message: 'Remove API keys or access tokens from your description before sending.',
    }),
  companyName: z.string().trim().max(120).optional(),
  preferredAiProvider: z.enum(['auto', 'openai', 'gemini']).default('auto'),
});

export type IntakeRequest = z.infer<typeof IntakeRequestSchema>;

export const ExtractedWorkloadDraftSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: WorkloadCategorySchema.nullable(),
  provider: ProviderNameSchema.nullable(),
  currentModelId: z.string().nullable(),
  monthlyRequests: z.number().finite().positive().nullable(),
  avgInputTokens: z.number().finite().positive().nullable(),
  avgOutputTokens: z.number().finite().positive().nullable(),
  qualityRequirement: QualityRequirementSchema.nullable(),
  constraints: z.array(WorkloadConstraintSchema).default([]),
  repeatedInputPct: z.number().finite().min(0).max(95).nullable(),
  cacheEligible: z.boolean().nullable(),
  batchEligible: z.boolean().nullable(),
  batchEligiblePct: z.number().finite().min(0).max(100).nullable(),
  latencyRequirement: LatencyRequirementSchema.nullable(),
  notes: z.string().max(1000).optional(),
});

export type ExtractedWorkloadDraft = z.infer<typeof ExtractedWorkloadDraftSchema>;

export const IntakeExtractionResultSchema = z.object({
  companyName: z.string().trim().max(120).nullable(),
  workloads: z.array(ExtractedWorkloadDraftSchema).min(1).max(MAX_WORKLOADS),
  missingFields: z.array(z.string()),
  clarificationQuestions: z.array(z.string()),
  extractionNotes: z.string().max(1000),
});

export type IntakeExtractionResult = z.infer<typeof IntakeExtractionResultSchema>;

// Report API Schemas
export const ReportIdParamSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{4,64}$/, 'Invalid report identifier format.');

export const CreateReportRequestSchema = z.object({
  companyName: z.string().trim().min(1).max(120),
  allowCrossProvider: z.boolean().default(true),
  qualityTolerance: QualityToleranceSchema.default('balanced'),
  isPublic: z.boolean().default(false),
  workloads: z.array(WorkloadItemSchema).min(1).max(MAX_WORKLOADS),
});

export const UpdateReportPrivacySchema = z.object({
  isPublic: z.boolean(),
});

const optionalTrimmedString = (max: number) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().max(max).optional(),
  );

const strictOptionalEmail = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
  z
    .string()
    .trim()
    .max(160, 'Email address must be under 160 characters.')
    .email('Please provide a valid email address.')
    .refine(
      (val) => {
        if (/[\r\n]/.test(val) || val.includes('..')) return false;
        const domain = val.split('@')[1] ?? '';
        const tld = domain.split('.').pop() ?? '';
        return tld.length >= 2 && !domain.startsWith('.') && !domain.endsWith('.');
      },
      { message: 'Please provide a valid email domain (for example, alex@company.com).' },
    )
    .optional(),
);

// Lead & Report Delivery Schema (Email, Company, and Role are optional unless email delivery is requested)
export const LeadSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters.')
      .max(100, 'Name must be under 100 characters.'),
    email: strictOptionalEmail,
    company: optionalTrimmedString(120),
    role: optionalTrimmedString(100),
    reportId: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
      ReportIdParamSchema.optional(),
    ),
    sendEmail: z.boolean().optional(),
    monthlySpendUsd: z.number().finite().min(0).max(100_000_000).optional(),
    notes: z.preprocess(
      (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
      z
        .string()
        .trim()
        .max(1000, 'Notes must be under 1,000 characters.')
        .refine((val) => !containsCredentialPattern(val), {
          message: 'Remove API credentials or secret tokens from notes.',
        })
        .optional(),
    ),
  })
  .superRefine((val, ctx) => {
    if (val.sendEmail === true && !val.email) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['email'],
        message: 'Provide a valid email address to send the report link.',
      });
    }
  });

export type LeadSubmission = z.infer<typeof LeadSchema>;

// AI Architecture Review Schema
export const AiAuditRequestSchema = z.object({
  reportId: ReportIdParamSchema.optional(),
  companyName: z.string().trim().min(1).max(120),
  baselineMonthly: z.number().finite().min(0),
  optimizedMonthly: z.number().finite().min(0),
  workloads: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        category: WorkloadCategorySchema,
        currentModel: z.string().min(1).max(120),
        recommendedModel: z.string().min(1).max(120),
        monthlyRequests: z.number().finite().min(1),
        avgInputTokens: z.number().finite().min(1),
        avgOutputTokens: z.number().finite().min(1),
        baselineMonthly: z.number().finite().min(0),
        optimizedMonthly: z.number().finite().min(0),
        notes: SafeNotesString.optional(),
      }),
    )
    .min(1)
    .max(MAX_WORKLOADS),
});

export type AiAuditRequest = z.infer<typeof AiAuditRequestSchema>;

export const AiAuditOutputSchema = z.object({
  executiveSummary: z.string().min(1),
  routingPolicy: z.string().min(1),
  cachingStrategy: z.string().min(1),
  promptAndBatchTactics: z.array(z.string().min(1)).min(1),
  riskGuardrails: z.array(z.string().min(1)).min(1),
});

// Standardized Error Codes
export type ApiErrorCode =
  | 'INVALID_REQUEST'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'PAYLOAD_TOO_LARGE'
  | 'MISSING_CREDENTIALS'
  | 'NOT_FOUND'
  | 'RATE_LIMIT_EXHAUSTED'
  | 'RATE_LIMIT_EXCEEDED'
  | 'AI_BUDGET_EXHAUSTED'
  | 'AI_PROVIDER_ERROR'
  | 'EMAIL_DELIVERY_ERROR'
  | 'DATABASE_ERROR'
  | 'UPSTREAM_TIMEOUT'
  | 'INTERNAL_ERROR';

export interface ApiErrorBody {
  error: string;
  code: ApiErrorCode;
  details?: unknown;
}

export function getProviderForModelId(modelId: string): ProviderName | undefined {
  return MODEL_MAP[modelId]?.provider;
}
