export type ProviderName =
  | 'OpenAI'
  | 'Anthropic'
  | 'Google'
  | 'Mistral'
  | 'DeepSeek'
  | 'Together AI';

export type ModelTier = 'flagship' | 'balanced' | 'economy' | 'reasoning';

export type ModelAvailability = 'available' | 'deprecated' | 'retired' | 'preview';

export type VerificationStatus = 'verified' | 'unverified' | 'outdated' | 'unavailable';

export type EvidenceType =
  | 'verified_benchmark'
  | 'provider_claim'
  | 'internal_testing'
  | 'unverified_estimate';

export type CapabilityTag =
  | 'reasoning'
  | 'coding'
  | 'structured_output'
  | 'tool_calling'
  | 'multimodal'
  | 'long_context'
  | 'prompt_caching'
  | 'batch_api'
  | 'open_weights';

export type WorkloadTaskCategory =
  | 'support'
  | 'chat'
  | 'classification'
  | 'summarization'
  | 'content_generation'
  | 'coding'
  | 'reasoning'
  | 'rag'
  | 'agentic'
  | 'extraction'
  | 'other';

export interface EvidenceStatement {
  summary: string;
  evidenceType: EvidenceType;
  sourceLabel: string;
}

export interface LlmModelSpec {
  id: string;
  officialModelId: string;
  name: string;
  provider: ProviderName;
  tier: ModelTier;
  inputPer1M: number;
  outputPer1M: number;
  cachedInputPer1M: number | null;
  cacheWritePer1M: number | null;
  supportsCaching: boolean;
  supportsBatch: boolean;
  batchDiscountRate: number;
  batchInputPer1M: number | null;
  batchOutputPer1M: number | null;
  contextWindow: number;
  capabilities: CapabilityTag[];
  supportedTasks: WorkloadTaskCategory[];
  availability: ModelAvailability;
  latencyProfile: 'fast' | 'standard' | 'deliberate';
  latencyEvidence: EvidenceStatement;
  qualityEvidence: EvidenceStatement;
  limitations: string;
  pricingSourceUrl: string;
  lastVerifiedDate: string;
  verificationStatus: VerificationStatus;
  missingPricingFields: string[];
  bestFor: string;
  recommendedReplacementId?: string;
}

export const PROVIDERS: ProviderName[] = [
  'OpenAI',
  'Anthropic',
  'Google',
  'Mistral',
  'DeepSeek',
  'Together AI',
];

export const CATALOG_VERIFICATION_DATE = '2026-12-18';

const ALL_STANDARD_TASKS: WorkloadTaskCategory[] = [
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
];

const HIGH_THROUGHPUT_TASKS: WorkloadTaskCategory[] = [
  'support',
  'chat',
  'classification',
  'summarization',
  'content_generation',
  'rag',
  'extraction',
  'other',
];

const GENERAL_WITH_CODING_TASKS: WorkloadTaskCategory[] = [
  ...HIGH_THROUGHPUT_TASKS,
  'coding',
  'agentic',
];

export const MODEL_CATALOG: LlmModelSpec[] = [
  // ============================================================================
  // OpenAI
  // ============================================================================
  {
    id: 'openai/gpt-4o',
    officialModelId: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'OpenAI',
    tier: 'flagship',
    inputPer1M: 2.5,
    outputPer1M: 10.0,
    cachedInputPer1M: 1.25,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 1.25,
    batchOutputPer1M: 5.0,
    contextWindow: 128000,
    capabilities: ['coding', 'structured_output', 'tool_calling', 'multimodal', 'prompt_caching', 'batch_api'],
    supportedTasks: GENERAL_WITH_CODING_TASKS,
    availability: 'available',
    latencyProfile: 'standard',
    latencyEvidence: {
      summary: 'Standard interactive conversational streaming latency across 128k prompts.',
      evidenceType: 'provider_claim',
      sourceLabel: 'OpenAI API model documentation',
    },
    qualityEvidence: {
      summary: 'Multimodal generalist with reliable JSON schema adherence and function calling.',
      evidenceType: 'provider_claim',
      sourceLabel: 'OpenAI GPT-4o model card',
    },
    limitations: '128k context cap; higher output rate ($10/1M) than GPT-4.1 mini and GPT-4.1.',
    pricingSourceUrl: 'https://openai.com/api/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'General multimodal reasoning, tool calling, and structured JSON extraction',
    recommendedReplacementId: 'openai/gpt-4.1-mini',
  },
  {
    id: 'openai/gpt-4.1',
    officialModelId: 'gpt-4.1',
    name: 'GPT-4.1',
    provider: 'OpenAI',
    tier: 'flagship',
    inputPer1M: 2.0,
    outputPer1M: 8.0,
    cachedInputPer1M: 0.5,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 1.0,
    batchOutputPer1M: 4.0,
    contextWindow: 1047576,
    capabilities: [
      'coding',
      'reasoning',
      'structured_output',
      'tool_calling',
      'multimodal',
      'long_context',
      'prompt_caching',
      'batch_api',
    ],
    supportedTasks: ALL_STANDARD_TASKS,
    availability: 'available',
    latencyProfile: 'standard',
    latencyEvidence: {
      summary: 'Standard latency profile with 75% automatic prompt-cache prefix reuse discount.',
      evidenceType: 'provider_claim',
      sourceLabel: 'OpenAI GPT-4.1 release documentation',
    },
    qualityEvidence: {
      summary: 'Strong long-context coding and instruction-following improvements over GPT-4o.',
      evidenceType: 'verified_benchmark',
      sourceLabel: 'OpenAI GPT-4.1 SWE-bench Verified & MultiChallenge evals',
    },
    limitations: 'Max 32,768 output tokens per completion; over-provisioned for simple classification.',
    pricingSourceUrl: 'https://openai.com/api/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'Long-context coding agents, multi-file diffs, and strict instruction adherence',
    recommendedReplacementId: 'openai/gpt-4.1-mini',
  },
  {
    id: 'openai/gpt-4.1-mini',
    officialModelId: 'gpt-4.1-mini',
    name: 'GPT-4.1 mini',
    provider: 'OpenAI',
    tier: 'balanced',
    inputPer1M: 0.4,
    outputPer1M: 1.6,
    cachedInputPer1M: 0.1,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.2,
    batchOutputPer1M: 0.8,
    contextWindow: 1047576,
    capabilities: [
      'coding',
      'structured_output',
      'tool_calling',
      'multimodal',
      'long_context',
      'prompt_caching',
      'batch_api',
    ],
    supportedTasks: GENERAL_WITH_CODING_TASKS,
    availability: 'available',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Low time-to-first-token suited for production customer chat and live copilots.',
      evidenceType: 'provider_claim',
      sourceLabel: 'OpenAI GPT-4.1 mini announcement',
    },
    qualityEvidence: {
      summary: 'Matches or approaches GPT-4o quality on coding and instruction evals at 84% lower cost.',
      evidenceType: 'verified_benchmark',
      sourceLabel: 'OpenAI GPT-4.1 benchmark suite',
    },
    limitations: 'Complex deep mathematical/reasoning chains may require o3-mini or GPT-4.1.',
    pricingSourceUrl: 'https://openai.com/api/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'High-volume production agents, RAG synthesis, and code review',
    recommendedReplacementId: 'openai/gpt-4.1-nano',
  },
  {
    id: 'openai/gpt-4o-mini',
    officialModelId: 'gpt-4o-mini',
    name: 'GPT-4o mini',
    provider: 'OpenAI',
    tier: 'economy',
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cachedInputPer1M: 0.075,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.075,
    batchOutputPer1M: 0.3,
    contextWindow: 128000,
    capabilities: ['structured_output', 'tool_calling', 'multimodal', 'prompt_caching', 'batch_api'],
    supportedTasks: HIGH_THROUGHPUT_TASKS,
    availability: 'available',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'High-throughput economy serving profile for real-time routing and support.',
      evidenceType: 'provider_claim',
      sourceLabel: 'OpenAI GPT-4o mini documentation',
    },
    qualityEvidence: {
      summary: 'Proven schema-constrained extraction and classification fidelity at low unit cost.',
      evidenceType: 'verified_benchmark',
      sourceLabel: 'OpenAI MMLU & structured extraction benchmarks',
    },
    limitations: '128k context limit; weaker than GPT-4.1 mini on multi-file coding.',
    pricingSourceUrl: 'https://openai.com/api/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'Classification, support triage, summarization, and lightweight extraction',
    recommendedReplacementId: 'openai/gpt-4.1-nano',
  },
  {
    id: 'openai/gpt-4.1-nano',
    officialModelId: 'gpt-4.1-nano',
    name: 'GPT-4.1 nano',
    provider: 'OpenAI',
    tier: 'economy',
    inputPer1M: 0.1,
    outputPer1M: 0.4,
    cachedInputPer1M: 0.025,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.05,
    batchOutputPer1M: 0.2,
    contextWindow: 1047576,
    capabilities: ['structured_output', 'tool_calling', 'long_context', 'prompt_caching', 'batch_api'],
    supportedTasks: ['support', 'chat', 'classification', 'summarization', 'extraction', 'rag', 'other'],
    availability: 'available',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Fastest model in OpenAI GPT-4.1 lineup, engineered for sub-second classification.',
      evidenceType: 'provider_claim',
      sourceLabel: 'OpenAI GPT-4.1 nano specifications',
    },
    qualityEvidence: {
      summary: 'Suited for classification, routing gates, and high-volume tagging; limited deep synthesis.',
      evidenceType: 'provider_claim',
      sourceLabel: 'OpenAI GPT-4.1 model guide',
    },
    limitations: 'Not suited for complex reasoning, multi-step agent loops, or hard code generation.',
    pricingSourceUrl: 'https://openai.com/api/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'Ultra-low-latency routing, tagging, classification, and autocomplete pipelines',
  },
  {
    id: 'openai/o1',
    officialModelId: 'o1',
    name: 'o1',
    provider: 'OpenAI',
    tier: 'reasoning',
    inputPer1M: 15.0,
    outputPer1M: 60.0,
    cachedInputPer1M: 7.5,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 7.5,
    batchOutputPer1M: 30.0,
    contextWindow: 200000,
    capabilities: ['reasoning', 'coding', 'structured_output', 'tool_calling', 'multimodal', 'prompt_caching', 'batch_api'],
    supportedTasks: ['reasoning', 'coding', 'agentic', 'rag', 'other'],
    availability: 'available',
    latencyProfile: 'deliberate',
    latencyEvidence: {
      summary: 'High multi-second latency due to internal hidden chain-of-thought reasoning tokens.',
      evidenceType: 'provider_claim',
      sourceLabel: 'OpenAI reasoning model docs',
    },
    qualityEvidence: {
      summary: 'Strong competition math, PhD science (GPQA), and architecture verification reasoning.',
      evidenceType: 'verified_benchmark',
      sourceLabel: 'OpenAI o1 AIME & GPQA Diamond system card',
    },
    limitations: 'Hidden reasoning tokens are billed at $60/1M output rate; incompatible with realtime UX.',
    pricingSourceUrl: 'https://openai.com/api/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'Multi-step mathematical proofs, complex architecture, and deep verification',
    recommendedReplacementId: 'openai/o3-mini',
  },
  {
    id: 'openai/o3-mini',
    officialModelId: 'o3-mini',
    name: 'o3-mini',
    provider: 'OpenAI',
    tier: 'reasoning',
    inputPer1M: 1.1,
    outputPer1M: 4.4,
    cachedInputPer1M: 0.55,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.55,
    batchOutputPer1M: 2.2,
    contextWindow: 200000,
    capabilities: ['reasoning', 'coding', 'structured_output', 'tool_calling', 'prompt_caching', 'batch_api'],
    supportedTasks: ['reasoning', 'coding', 'agentic', 'rag', 'extraction', 'other'],
    availability: 'available',
    latencyProfile: 'standard',
    latencyEvidence: {
      summary: 'Adjustable reasoning_effort (low/medium/high) keeps medium latency competitive.',
      evidenceType: 'provider_claim',
      sourceLabel: 'OpenAI o3-mini system card',
    },
    qualityEvidence: {
      summary: 'High STEM, algorithmic coding, and verifiable reasoning at ~93% lower cost than o1.',
      evidenceType: 'verified_benchmark',
      sourceLabel: 'OpenAI o3-mini SWE-bench & AIME benchmarks',
    },
    limitations: 'Text-only input; high reasoning effort still multiplies billed output reasoning tokens.',
    pricingSourceUrl: 'https://openai.com/api/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'STEM reasoning, algorithmic debugging, and structured planning at lower cost',
    recommendedReplacementId: 'deepseek/deepseek-v4-pro',
  },

  // ============================================================================
  // Anthropic (Active 5.5 Line + Preserved Retired 3.x Baselines)
  // ============================================================================
  {
    id: 'anthropic/claude-opus-5-5',
    officialModelId: 'claude-opus-5-5',
    name: 'Claude Opus 5.5',
    provider: 'Anthropic',
    tier: 'flagship',
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    cachedInputPer1M: 0.2,
    cacheWritePer1M: 5.0,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 2.0,
    batchOutputPer1M: 10.0,
    contextWindow: 1000000,
    capabilities: [
      'reasoning',
      'coding',
      'structured_output',
      'tool_calling',
      'multimodal',
      'long_context',
      'prompt_caching',
      'batch_api',
    ],
    supportedTasks: ALL_STANDARD_TASKS,
    availability: 'available',
    latencyProfile: 'standard',
    latencyEvidence: {
      summary: 'Balanced frontier inference speed with 5m ($5/1M) & 1h ($8/1M) prompt cache writes.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic Claude 5.5 documentation',
    },
    qualityEvidence: {
      summary: 'Frontier long-running agentic coding, computer use, and high-stakes knowledge work.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic Claude Opus 5.5 release docs',
    },
    limitations: 'Cache write incurs 1.25x input fee ($5.00/1M for 5m TTL); min 512 cached tokens.',
    pricingSourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'Long-horizon agentic coding, architecture synthesis, and high-stakes editorial analysis',
    recommendedReplacementId: 'anthropic/claude-sonnet-5-5',
  },
  {
    id: 'anthropic/claude-sonnet-5-5',
    officialModelId: 'claude-sonnet-5-5',
    name: 'Claude Sonnet 5.5',
    provider: 'Anthropic',
    tier: 'balanced',
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    cachedInputPer1M: 0.1,
    cacheWritePer1M: 2.5,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 1.0,
    batchOutputPer1M: 5.0,
    contextWindow: 1000000,
    capabilities: [
      'reasoning',
      'coding',
      'structured_output',
      'tool_calling',
      'multimodal',
      'long_context',
      'prompt_caching',
      'batch_api',
    ],
    supportedTasks: ALL_STANDARD_TASKS,
    availability: 'available',
    latencyProfile: 'standard',
    latencyEvidence: {
      summary: 'Interactive production speed; 95% cache read discount ($0.10/1M) cuts agent loops.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic Claude Sonnet 5.5 pricing docs',
    },
    qualityEvidence: {
      summary: 'Primary balanced intelligence and coding workhorse replacing legacy Claude 3.5/3.7 Sonnet.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic Claude model overview',
    },
    limitations: '5m cache write fee ($2.50/1M) requires >=2 cache hits per TTL to break even.',
    pricingSourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'Production coding assistants, multi-turn agent workflows, and enterprise RAG',
    recommendedReplacementId: 'anthropic/claude-haiku-5-5',
  },
  {
    id: 'anthropic/claude-haiku-5-5',
    officialModelId: 'claude-haiku-5-5',
    name: 'Claude Haiku 5.5',
    provider: 'Anthropic',
    tier: 'economy',
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    cachedInputPer1M: 0.01,
    cacheWritePer1M: 0.125,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.05,
    batchOutputPer1M: 0.25,
    contextWindow: 1000000,
    capabilities: [
      'coding',
      'structured_output',
      'tool_calling',
      'multimodal',
      'long_context',
      'prompt_caching',
      'batch_api',
    ],
    supportedTasks: GENERAL_WITH_CODING_TASKS,
    availability: 'available',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Lowest-latency Claude tier built for high-volume chat, triage, and live UI routing.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic Claude Haiku 5.5 docs',
    },
    qualityEvidence: {
      summary: 'Replaces legacy Claude 3.5 Haiku with stronger tool calling and 8x lower base input price.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic deprecation migration guide',
    },
    limitations: 'Prompts >100k tokens step up to $0.50 input / $2.50 output / $0.05 cache read.',
    pricingSourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'Responsive customer chat, high-volume classification, fast RAG, and batch extraction',
  },
  {
    id: 'anthropic/claude-3-opus',
    officialModelId: 'claude-3-opus-20240229',
    name: 'Claude 3 Opus (Retired)',
    provider: 'Anthropic',
    tier: 'flagship',
    inputPer1M: 15.0,
    outputPer1M: 75.0,
    cachedInputPer1M: 1.5,
    cacheWritePer1M: 18.75,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 7.5,
    batchOutputPer1M: 37.5,
    contextWindow: 200000,
    capabilities: ['reasoning', 'coding', 'structured_output', 'tool_calling', 'multimodal', 'prompt_caching', 'batch_api'],
    supportedTasks: ALL_STANDARD_TASKS,
    availability: 'retired',
    latencyProfile: 'deliberate',
    latencyEvidence: {
      summary: 'Retired legacy endpoint (shut down on primary Claude API Jan 5, 2026).',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic model deprecations notice',
    },
    qualityEvidence: {
      summary: 'Legacy 2024 frontier tier; superseded by Claude Opus 5.5 and Sonnet 5.5.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic migration guide',
    },
    limitations: 'Retired Jan 5, 2026 on primary Claude API; direct requests fail unless migrated.',
    pricingSourceUrl: 'https://platform.claude.com/docs/en/about-claude/models/migrating-to-claude-4',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'unavailable',
    missingPricingFields: [],
    bestFor: 'Legacy baseline only — migrate immediately to Claude Opus 5.5 or Sonnet 5.5',
    recommendedReplacementId: 'anthropic/claude-sonnet-5-5',
  },
  {
    id: 'anthropic/claude-3-7-sonnet',
    officialModelId: 'claude-3-7-sonnet-20250219',
    name: 'Claude 3.7 Sonnet (Retired)',
    provider: 'Anthropic',
    tier: 'flagship',
    inputPer1M: 3.0,
    outputPer1M: 15.0,
    cachedInputPer1M: 0.3,
    cacheWritePer1M: 3.75,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 1.5,
    batchOutputPer1M: 7.5,
    contextWindow: 200000,
    capabilities: ['reasoning', 'coding', 'structured_output', 'tool_calling', 'multimodal', 'prompt_caching', 'batch_api'],
    supportedTasks: ALL_STANDARD_TASKS,
    availability: 'retired',
    latencyProfile: 'standard',
    latencyEvidence: {
      summary: 'Deprecated Oct 2025 and retired on primary Claude API Feb 19, 2026.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic deprecation schedule',
    },
    qualityEvidence: {
      summary: 'First hybrid reasoning Claude generation; superseded by Claude Sonnet 5.5.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic migration schedule',
    },
    limitations: 'Retired on primary Claude API Feb 19, 2026 (returns 404 not_found_error).',
    pricingSourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'unavailable',
    missingPricingFields: [],
    bestFor: 'Legacy baseline only — migrate to Claude Sonnet 5.5 or Haiku 5.5',
    recommendedReplacementId: 'anthropic/claude-sonnet-5-5',
  },
  {
    id: 'anthropic/claude-3-5-sonnet',
    officialModelId: 'claude-3-5-sonnet-20241022',
    name: 'Claude 3.5 Sonnet (Retired)',
    provider: 'Anthropic',
    tier: 'flagship',
    inputPer1M: 3.0,
    outputPer1M: 15.0,
    cachedInputPer1M: 0.3,
    cacheWritePer1M: 3.75,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 1.5,
    batchOutputPer1M: 7.5,
    contextWindow: 200000,
    capabilities: ['coding', 'structured_output', 'tool_calling', 'multimodal', 'prompt_caching', 'batch_api'],
    supportedTasks: GENERAL_WITH_CODING_TASKS,
    availability: 'retired',
    latencyProfile: 'standard',
    latencyEvidence: {
      summary: 'Deprecated Aug 2025 and retired Oct 28, 2025 on primary Claude API.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic deprecation schedule',
    },
    qualityEvidence: {
      summary: 'Legacy 2024 coding model; superseded by Claude Sonnet 5.5.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic migration guide',
    },
    limitations: 'Retired on primary Claude API Oct 28, 2025; only partner clouds retain legacy support.',
    pricingSourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'unavailable',
    missingPricingFields: [],
    bestFor: 'Legacy baseline only — migrate to Claude Sonnet 5.5',
    recommendedReplacementId: 'anthropic/claude-sonnet-5-5',
  },
  {
    id: 'anthropic/claude-3-5-haiku',
    officialModelId: 'claude-3-5-haiku-20241022',
    name: 'Claude 3.5 Haiku (Retired)',
    provider: 'Anthropic',
    tier: 'economy',
    inputPer1M: 0.8,
    outputPer1M: 4.0,
    cachedInputPer1M: 0.08,
    cacheWritePer1M: 1.0,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.4,
    batchOutputPer1M: 2.0,
    contextWindow: 200000,
    capabilities: ['structured_output', 'tool_calling', 'prompt_caching', 'batch_api'],
    supportedTasks: HIGH_THROUGHPUT_TASKS,
    availability: 'retired',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Retired Feb 19, 2026 on primary Claude API; superseded by Claude Haiku 5.5.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic deprecation schedule',
    },
    qualityEvidence: {
      summary: 'Legacy fast Anthropic tier; 8x more expensive than active Claude Haiku 5.5.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Anthropic pricing documentation',
    },
    limitations: 'Retired Feb 19, 2026 on primary Claude API.',
    pricingSourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'unavailable',
    missingPricingFields: [],
    bestFor: 'Legacy baseline only — migrate to Claude Haiku 5.5 ($0.10/$0.50)',
    recommendedReplacementId: 'anthropic/claude-haiku-5-5',
  },

  // ============================================================================
  // Google (Active + Deprecated / Outdated Legacy)
  // ============================================================================
  {
    id: 'google/gemini-3.5-flash',
    officialModelId: 'gemini-3.5-flash',
    name: 'Gemini 3.5 Flash',
    provider: 'Google',
    tier: 'flagship',
    inputPer1M: 1.5,
    outputPer1M: 9.0,
    cachedInputPer1M: null,
    cacheWritePer1M: null,
    supportsCaching: false,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.75,
    batchOutputPer1M: 4.5,
    contextWindow: 1048576,
    capabilities: ['reasoning', 'coding', 'structured_output', 'tool_calling', 'multimodal', 'long_context', 'batch_api'],
    supportedTasks: ALL_STANDARD_TASKS,
    availability: 'available',
    latencyProfile: 'standard',
    latencyEvidence: {
      summary: 'Near-Pro deep reasoning at Flash-tier throughput with 1M context window.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Google AI Studio Gemini 3.5 Flash docs',
    },
    qualityEvidence: {
      summary: 'Supports native multimodal input and deep multi-step reasoning architectures.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Google Gemini API model overview',
    },
    limitations: 'Internal thinking tokens bill at $9/1M output rate; exact context-cache $/1M rate unconfirmed in docs.',
    pricingSourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: ['cachedInputPer1M (exact context caching read price for 3.5-flash)'],
    bestFor: 'Multi-step multimodal reasoning, long-document RAG, and agentic pipelines',
    recommendedReplacementId: 'openai/gpt-4.1-mini',
  },
  {
    id: 'google/gemini-2.5-flash-lite',
    officialModelId: 'gemini-2.5-flash-lite',
    name: 'Gemini 2.5 Flash-Lite',
    provider: 'Google',
    tier: 'economy',
    inputPer1M: 0.1,
    outputPer1M: 0.4,
    cachedInputPer1M: 0.01,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.05,
    batchOutputPer1M: 0.2,
    contextWindow: 1048576,
    capabilities: ['structured_output', 'tool_calling', 'multimodal', 'long_context', 'prompt_caching', 'batch_api'],
    supportedTasks: HIGH_THROUGHPUT_TASKS,
    availability: 'deprecated',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Restricted to existing active users; Google advises transitioning new projects to Gemini 3.5 Flash-Lite.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Google AI Studio deprecation notes',
    },
    qualityEvidence: {
      summary: 'Lightweight high-frequency classifier and extractor supporting 1M context window.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Google Gemini API pricing docs',
    },
    limitations: 'Deprecated for new API projects; cache storage adds $1.00/1M tokens per hour; audio input $0.30/1M.',
    pricingSourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'Existing high-volume Google classification pipelines prior to 3.5 Flash-Lite migration',
  },
  {
    id: 'google/gemini-2.5-pro',
    officialModelId: 'gemini-2.5-pro',
    name: 'Gemini 2.5 Pro (Retired / Rerouted)',
    provider: 'Google',
    tier: 'flagship',
    inputPer1M: 1.25,
    outputPer1M: 10.0,
    cachedInputPer1M: 0.3125,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.625,
    batchOutputPer1M: 5.0,
    contextWindow: 1048576,
    capabilities: ['reasoning', 'coding', 'structured_output', 'tool_calling', 'multimodal', 'long_context', 'prompt_caching', 'batch_api'],
    supportedTasks: ALL_STANDARD_TASKS,
    availability: 'retired',
    latencyProfile: 'standard',
    latencyEvidence: {
      summary: 'Legacy 2.5 Pro retired late 2026 and auto-rerouted by Google Developer API.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Google Gemini 2.5 lifecycle updates',
    },
    qualityEvidence: {
      summary: 'Strong 2025 repo-scale reasoning model now superseded by Gemini 3.5/3.8 tiers.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Google Gemini documentation',
    },
    limitations: 'Catalog cached rate ($0.3125) is outdated vs final 0.1x ($0.125) tier and prompts >200k scaled to $2.50/$15.00.',
    pricingSourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'outdated',
    missingPricingFields: [],
    bestFor: 'Legacy baseline only — retired and auto-routed; migrate to Gemini 3.5 Flash or GPT-4.1',
    recommendedReplacementId: 'google/gemini-3.5-flash',
  },
  {
    id: 'google/gemini-2.5-flash',
    officialModelId: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash (Retired / Outdated)',
    provider: 'Google',
    tier: 'balanced',
    inputPer1M: 0.3,
    outputPer1M: 2.5,
    cachedInputPer1M: 0.03,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.15,
    batchOutputPer1M: 1.25,
    contextWindow: 1048576,
    capabilities: ['reasoning', 'coding', 'structured_output', 'tool_calling', 'multimodal', 'long_context', 'prompt_caching', 'batch_api'],
    supportedTasks: GENERAL_WITH_CODING_TASKS,
    availability: 'retired',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Retired late 2026; legacy calls auto-redirected to 3.5 Flash-Lite.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Google Gemini deprecation roadmap',
    },
    qualityEvidence: {
      summary: 'Earlier price ($0.15/$0.60) in legacy catalogs was superseded by $0.30/$2.50 before retirement.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Google Gemini API pricing archive',
    },
    limitations: 'Retired; output rate increased to $2.50/1M due to thinking tokens.',
    pricingSourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'outdated',
    missingPricingFields: [],
    bestFor: 'Legacy baseline only — replace with GPT-4.1 mini, Claude Haiku 5.5, or Gemini 3.5 Flash',
    recommendedReplacementId: 'openai/gpt-4.1-mini',
  },
  {
    id: 'google/gemini-2.0-flash-lite',
    officialModelId: 'gemini-2.0-flash-lite',
    name: 'Gemini 2.0 Flash-Lite (Shut Down)',
    provider: 'Google',
    tier: 'economy',
    inputPer1M: 0.075,
    outputPer1M: 0.3,
    cachedInputPer1M: null,
    cacheWritePer1M: null,
    supportsCaching: false,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.0375,
    batchOutputPer1M: 0.15,
    contextWindow: 1048576,
    capabilities: ['structured_output', 'multimodal', 'long_context', 'batch_api'],
    supportedTasks: HIGH_THROUGHPUT_TASKS,
    availability: 'retired',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Shut down June 1, 2026 on Google Gemini Developer API.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Google Gemini shutdown notice',
    },
    qualityEvidence: {
      summary: 'Shut-down 2.0 generation economy tier; excluded from recommendations.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Google Gemini lifecycle docs',
    },
    limitations: 'Unavailable (shut down June 1, 2026). Must migrate to active economy models.',
    pricingSourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'unavailable',
    missingPricingFields: [],
    bestFor: 'Shut-down baseline only — migrate to Claude Haiku 5.5 or GPT-4.1 nano',
    recommendedReplacementId: 'openai/gpt-4.1-nano',
  },

  // ============================================================================
  // Mistral (Active Latest + Deprecated Legacy)
  // ============================================================================
  {
    id: 'mistral/mistral-large-latest',
    officialModelId: 'mistral-large-latest',
    name: 'Mistral Large 4',
    provider: 'Mistral',
    tier: 'flagship',
    inputPer1M: 0.7,
    outputPer1M: 2.1,
    cachedInputPer1M: 0.07,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.35,
    batchOutputPer1M: 1.05,
    contextWindow: 1000000,
    capabilities: ['reasoning', 'coding', 'structured_output', 'tool_calling', 'long_context', 'prompt_caching', 'batch_api'],
    supportedTasks: ALL_STANDARD_TASKS,
    availability: 'available',
    latencyProfile: 'standard',
    latencyEvidence: {
      summary: 'Balanced flagship inference speed with 90% cache read discount and 50% batch discount.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Mistral AI pricing & docs',
    },
    qualityEvidence: {
      summary: 'Frontier multilingual European model with 1M context and native JSON function calling.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Mistral Large 4 model documentation',
    },
    limitations: 'Regional EU/US data-processing endpoints add ~10% inference surcharge.',
    pricingSourceUrl: 'https://mistral.ai/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'Multilingual enterprise RAG, tool orchestration, and cost-competitive frontier inference',
    recommendedReplacementId: 'mistral/mistral-small-latest',
  },
  {
    id: 'mistral/mistral-small-latest',
    officialModelId: 'mistral-small-latest',
    name: 'Mistral Small 4',
    provider: 'Mistral',
    tier: 'economy',
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cachedInputPer1M: null,
    cacheWritePer1M: null,
    supportsCaching: false,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.075,
    batchOutputPer1M: 0.3,
    contextWindow: 256000,
    capabilities: ['reasoning', 'coding', 'structured_output', 'tool_calling', 'long_context', 'batch_api'],
    supportedTasks: GENERAL_WITH_CODING_TASKS,
    availability: 'available',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Fast hybrid MoE serving architecture with 256k context window.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Mistral Small 4 model card',
    },
    qualityEvidence: {
      summary: 'Hybrid instruct and reasoning MoE suited for classification, support, and light coding.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Mistral AI pricing & release docs',
    },
    limitations: 'No dedicated cached input discount listed on standard serverless pricing.',
    pricingSourceUrl: 'https://mistral.ai/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: ['cachedInputPer1M (not listed by Mistral for Small 4 serverless)'],
    bestFor: 'Low-latency multilingual support, routing, document parsing, and light coding',
  },
  {
    id: 'mistral/mistral-large-2',
    officialModelId: 'mistral-large-2411',
    name: 'Mistral Large 2 (Outdated)',
    provider: 'Mistral',
    tier: 'flagship',
    inputPer1M: 2.0,
    outputPer1M: 6.0,
    cachedInputPer1M: null,
    cacheWritePer1M: null,
    supportsCaching: false,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 1.0,
    batchOutputPer1M: 3.0,
    contextWindow: 128000,
    capabilities: ['coding', 'structured_output', 'tool_calling', 'batch_api'],
    supportedTasks: GENERAL_WITH_CODING_TASKS,
    availability: 'deprecated',
    latencyProfile: 'standard',
    latencyEvidence: {
      summary: 'Superseded by Mistral Large 4 (mistral-large-latest) at nearly 3x lower input cost.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Mistral AI models archive',
    },
    qualityEvidence: {
      summary: '2024 generation flagship; superseded across coding, context length, and pricing.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Mistral AI docs',
    },
    limitations: 'Legacy 128k window and outdated $2.00/$6.00 rates; migrate to Mistral Large 4.',
    pricingSourceUrl: 'https://mistral.ai/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'outdated',
    missingPricingFields: [],
    bestFor: 'Legacy baseline only — upgrade to Mistral Large 4 ($0.70/$2.10)',
    recommendedReplacementId: 'mistral/mistral-large-latest',
  },
  {
    id: 'mistral/codestral',
    officialModelId: 'codestral-latest',
    name: 'Codestral (Deprecated)',
    provider: 'Mistral',
    tier: 'balanced',
    inputPer1M: 0.3,
    outputPer1M: 0.9,
    cachedInputPer1M: null,
    cacheWritePer1M: null,
    supportsCaching: false,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.15,
    batchOutputPer1M: 0.45,
    contextWindow: 128000,
    capabilities: ['coding', 'structured_output', 'batch_api'],
    supportedTasks: ['coding', 'extraction', 'other'],
    availability: 'deprecated',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Endpoint codestral-2508 / codestral-latest marked deprecated in Mistral docs.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Mistral AI deprecation notice',
    },
    qualityEvidence: {
      summary: 'Specialized FIM code completion tier; superseded by Mistral Small 4 & Large 4.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Mistral AI codestral documentation',
    },
    limitations: 'Deprecated endpoint; 128k context limit (legacy catalog listed 256k).',
    pricingSourceUrl: 'https://docs.mistral.ai',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'outdated',
    missingPricingFields: ['Active replacement Devstral/Codestral live SKU pricing'],
    bestFor: 'Legacy code completion baseline — migrate to Mistral Small 4 or GPT-4.1 mini',
    recommendedReplacementId: 'mistral/mistral-small-latest',
  },
  {
    id: 'mistral/mistral-small-3',
    officialModelId: 'mistral-small-2501',
    name: 'Mistral Small 3 (Outdated)',
    provider: 'Mistral',
    tier: 'economy',
    inputPer1M: 0.1,
    outputPer1M: 0.3,
    cachedInputPer1M: null,
    cacheWritePer1M: null,
    supportsCaching: false,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.05,
    batchOutputPer1M: 0.15,
    contextWindow: 128000,
    capabilities: ['structured_output', 'tool_calling', 'batch_api'],
    supportedTasks: HIGH_THROUGHPUT_TASKS,
    availability: 'deprecated',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Earlier 2025 economy generation superseded by Mistral Small 4.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Mistral AI model catalog',
    },
    qualityEvidence: {
      summary: 'Superseded by Mistral Small 4 (256k context, hybrid reasoning).',
      evidenceType: 'provider_claim',
      sourceLabel: 'Mistral AI docs',
    },
    limitations: 'Superseded release with legacy $0.10/$0.30 pricing.',
    pricingSourceUrl: 'https://mistral.ai/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'outdated',
    missingPricingFields: [],
    bestFor: 'Legacy baseline only — superseded by Mistral Small 4',
    recommendedReplacementId: 'mistral/mistral-small-latest',
  },

  // ============================================================================
  // DeepSeek (Active V4 Line + Preserved Retired V3/R1 Baselines)
  // ============================================================================
  {
    id: 'deepseek/deepseek-v4-pro',
    officialModelId: 'deepseek-v4-pro',
    name: 'DeepSeek-V4 Pro',
    provider: 'DeepSeek',
    tier: 'reasoning',
    inputPer1M: 1.32,
    outputPer1M: 3.96,
    cachedInputPer1M: 0.044,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: false,
    batchDiscountRate: 0,
    batchInputPer1M: null,
    batchOutputPer1M: null,
    contextWindow: 1000000,
    capabilities: ['reasoning', 'coding', 'structured_output', 'tool_calling', 'long_context', 'prompt_caching'],
    supportedTasks: ALL_STANDARD_TASKS,
    availability: 'available',
    latencyProfile: 'deliberate',
    latencyEvidence: {
      summary: 'Supports toggleable thinking vs non-thinking modes; off-peak UTC cuts rate 50% ($0.66/$1.98).',
      evidenceType: 'provider_claim',
      sourceLabel: 'DeepSeek API pricing documentation',
    },
    qualityEvidence: {
      summary: 'DeepSeek flagship reasoning and coding tier with 1M context and 384k output capacity.',
      evidenceType: 'provider_claim',
      sourceLabel: 'DeepSeek-V4-Pro release notes',
    },
    limitations: 'Uses Peak/Off-Peak UTC billing (listed rates reflect Peak ceiling; Off-Peak is 50% lower). No formal Batch API endpoint.',
    pricingSourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'Cost-efficient deep reasoning, algorithm debugging, and long-context code synthesis',
    recommendedReplacementId: 'deepseek/deepseek-flash',
  },
  {
    id: 'deepseek/deepseek-flash',
    officialModelId: 'deepseek-flash',
    name: 'DeepSeek-V4 Flash',
    provider: 'DeepSeek',
    tier: 'balanced',
    inputPer1M: 0.3,
    outputPer1M: 1.2,
    cachedInputPer1M: 0.006,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: false,
    batchDiscountRate: 0,
    batchInputPer1M: null,
    batchOutputPer1M: null,
    contextWindow: 1000000,
    capabilities: ['reasoning', 'coding', 'structured_output', 'tool_calling', 'long_context', 'prompt_caching'],
    supportedTasks: ALL_STANDARD_TASKS,
    availability: 'available',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'High-speed serving with ultra-low cache hit rate ($0.006/1M Peak, $0.003/1M Off-Peak).',
      evidenceType: 'provider_claim',
      sourceLabel: 'DeepSeek API pricing documentation',
    },
    qualityEvidence: {
      summary: 'Served by DeepSeek-V4.1-Flash supporting non-thinking fast mode and thinking mode.',
      evidenceType: 'provider_claim',
      sourceLabel: 'DeepSeek V4.1-Flash documentation',
    },
    limitations: 'Peak rates apply 01:00–04:00 & 06:00–10:00 UTC weekdays (Off-Peak is 50% cheaper at $0.15/$0.60).',
    pricingSourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: [],
    bestFor: 'High-volume coding, structured extraction, and cache-heavy RAG workflows',
  },
  {
    id: 'deepseek/deepseek-r1',
    officialModelId: 'deepseek-reasoner',
    name: 'DeepSeek-R1 (Outdated)',
    provider: 'DeepSeek',
    tier: 'reasoning',
    inputPer1M: 0.55,
    outputPer1M: 2.19,
    cachedInputPer1M: 0.14,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: false,
    batchDiscountRate: 0,
    batchInputPer1M: null,
    batchOutputPer1M: null,
    contextWindow: 64000,
    capabilities: ['reasoning', 'coding', 'prompt_caching'],
    supportedTasks: ['reasoning', 'coding', 'other'],
    availability: 'retired',
    latencyProfile: 'deliberate',
    latencyEvidence: {
      summary: 'Legacy 64k endpoint replaced by DeepSeek-V4 Pro (1M context).',
      evidenceType: 'provider_claim',
      sourceLabel: 'DeepSeek API pricing changelog',
    },
    qualityEvidence: {
      summary: '2025 reasoning milestone model; endpoint migrated to DeepSeek V4 family.',
      evidenceType: 'verified_benchmark',
      sourceLabel: 'DeepSeek-R1 technical report',
    },
    limitations: 'Outdated pricing & 64k context cap; superseded by deepseek-v4-pro.',
    pricingSourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'outdated',
    missingPricingFields: [],
    bestFor: 'Legacy baseline only — migrate to DeepSeek-V4 Pro or o3-mini',
    recommendedReplacementId: 'deepseek/deepseek-v4-pro',
  },
  {
    id: 'deepseek/deepseek-v3',
    officialModelId: 'deepseek-chat',
    name: 'DeepSeek-V3 (Outdated)',
    provider: 'DeepSeek',
    tier: 'economy',
    inputPer1M: 0.27,
    outputPer1M: 1.1,
    cachedInputPer1M: 0.07,
    cacheWritePer1M: null,
    supportsCaching: true,
    supportsBatch: false,
    batchDiscountRate: 0,
    batchInputPer1M: null,
    batchOutputPer1M: null,
    contextWindow: 64000,
    capabilities: ['coding', 'structured_output', 'tool_calling', 'prompt_caching'],
    supportedTasks: GENERAL_WITH_CODING_TASKS,
    availability: 'retired',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Legacy 64k endpoint replaced by DeepSeek-V4 Flash.',
      evidenceType: 'provider_claim',
      sourceLabel: 'DeepSeek API pricing changelog',
    },
    qualityEvidence: {
      summary: 'Legacy V3 release superseded by DeepSeek-V4 Flash (1M context, 98% cheaper cache hits).',
      evidenceType: 'provider_claim',
      sourceLabel: 'DeepSeek API documentation',
    },
    limitations: 'Outdated 64k endpoint; superseded by deepseek-flash.',
    pricingSourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'outdated',
    missingPricingFields: [],
    bestFor: 'Legacy baseline only — migrate to DeepSeek-V4 Flash',
    recommendedReplacementId: 'deepseek/deepseek-flash',
  },

  // ============================================================================
  // Together AI (Verified + Explicitly Unverified Open-Weights Endpoints)
  // ============================================================================
  {
    id: 'together/llama-3.1-8b-turbo',
    officialModelId: 'meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo',
    name: 'Llama 3.1 8B Turbo',
    provider: 'Together AI',
    tier: 'economy',
    inputPer1M: 0.18,
    outputPer1M: 0.18,
    cachedInputPer1M: null,
    cacheWritePer1M: null,
    supportsCaching: false,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.09,
    batchOutputPer1M: 0.09,
    contextWindow: 131072,
    capabilities: ['structured_output', 'batch_api', 'open_weights'],
    supportedTasks: ['support', 'chat', 'classification', 'summarization', 'extraction', 'other'],
    availability: 'available',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Turbo quantization delivers ultra-fast token generation and symmetric $0.18/1M pricing.',
      evidenceType: 'provider_claim',
      sourceLabel: 'Together AI serverless pricing docs',
    },
    qualityEvidence: {
      summary: 'Open-weights 8B workhorse reliable for classification, routing, and compact extraction.',
      evidenceType: 'verified_benchmark',
      sourceLabel: 'Meta Llama 3.1 8B Instruct evaluations',
    },
    limitations: '8B parameter ceiling struggles with multi-hop reasoning and complex code generation; serverless prompt cache discount unconfirmed.',
    pricingSourceUrl: 'https://www.together.ai/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'verified',
    missingPricingFields: ['cachedInputPer1M (Together AI serverless prompt cache rate varies by Dedicated Inference)'],
    bestFor: 'High-throughput classification, entity extraction, and open-weights routing',
  },
  {
    id: 'together/llama-3.3-70b-turbo',
    officialModelId: 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    name: 'Llama 3.3 70B Turbo',
    provider: 'Together AI',
    tier: 'balanced',
    inputPer1M: 0.88,
    outputPer1M: 0.88,
    cachedInputPer1M: null,
    cacheWritePer1M: null,
    supportsCaching: false,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.44,
    batchOutputPer1M: 0.44,
    contextWindow: 131072,
    capabilities: ['coding', 'structured_output', 'tool_calling', 'batch_api', 'open_weights'],
    supportedTasks: GENERAL_WITH_CODING_TASKS,
    availability: 'available',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Fast open-weights 70B inference profile; excluded from auto-recommendations while SKU pricing spans $0.88–$1.04/1M.',
      evidenceType: 'unverified_estimate',
      sourceLabel: 'Together AI catalog & secondary pricing trackers',
    },
    qualityEvidence: {
      summary: 'Open-weights 70B instruction parity with prior-generation 405B benchmarks on English chat/RAG.',
      evidenceType: 'verified_benchmark',
      sourceLabel: 'Meta Llama 3.3 70B model card',
    },
    limitations: 'List rate fluctuates between $0.88 and $1.04/1M depending on endpoint tag; serverless prompt cache discount requires DMI.',
    pricingSourceUrl: 'https://www.together.ai/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'unverified',
    missingPricingFields: [
      'Exact current serverless SKU rate ($0.88 vs $1.04/1M range)',
      'cachedInputPer1M (requires Dedicated Model Inference)',
    ],
    bestFor: 'Open-weights instruction following and VPC parity (verify exact live dashboard rate)',
    recommendedReplacementId: 'together/llama-3.1-8b-turbo',
  },
  {
    id: 'together/qwen-2.5-72b-turbo',
    officialModelId: 'Qwen/Qwen2.5-72B-Instruct-Turbo',
    name: 'Qwen 2.5 72B Turbo',
    provider: 'Together AI',
    tier: 'balanced',
    inputPer1M: 1.2,
    outputPer1M: 1.2,
    cachedInputPer1M: null,
    cacheWritePer1M: null,
    supportsCaching: false,
    supportsBatch: true,
    batchDiscountRate: 0.5,
    batchInputPer1M: 0.6,
    batchOutputPer1M: 0.6,
    contextWindow: 131072,
    capabilities: ['coding', 'structured_output', 'tool_calling', 'batch_api', 'open_weights'],
    supportedTasks: GENERAL_WITH_CODING_TASKS,
    availability: 'available',
    latencyProfile: 'fast',
    latencyEvidence: {
      summary: 'Fast open-weights throughput; batch & caching SKU eligibility unconfirmed on Together AI serverless.',
      evidenceType: 'unverified_estimate',
      sourceLabel: 'Third-party aggregator pricing (needs official Together dashboard verification)',
    },
    qualityEvidence: {
      summary: 'Strong multilingual and structured coding benchmark profile among 72B open-weights models.',
      evidenceType: 'verified_benchmark',
      sourceLabel: 'Qwen 2.5 72B technical report',
    },
    limitations: 'Exact live serverless SKU pricing, batch eligibility, and cache support remain unverified against Together AI dashboard.',
    pricingSourceUrl: 'https://www.together.ai/pricing',
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
    verificationStatus: 'unverified',
    missingPricingFields: [
      'Official Together AI live dashboard SKU verification ($1.20/1M sourced from aggregator)',
      'Batch API eligibility for Qwen2.5-72B-Instruct-Turbo',
      'cachedInputPer1M',
    ],
    bestFor: 'Open-weights multilingual synthesis and coding (verify dashboard rate before billing forecast)',
    recommendedReplacementId: 'together/llama-3.1-8b-turbo',
  },
];

export const MODEL_MAP: Record<string, LlmModelSpec> = Object.fromEntries(
  MODEL_CATALOG.map((model) => [model.id, model]),
);

export function getModelById(id: string): LlmModelSpec | undefined {
  return MODEL_MAP[id];
}

export function isModelEligibleForRecommendation(model: LlmModelSpec): boolean {
  return model.verificationStatus === 'verified' && model.availability === 'available';
}

export function getVerifiedAvailableModels(): LlmModelSpec[] {
  return MODEL_CATALOG.filter(isModelEligibleForRecommendation);
}

export interface CatalogHealthSummary {
  totalModels: number;
  verifiedAvailableCount: number;
  verifiedCount: number;
  unverifiedCount: number;
  outdatedCount: number;
  unavailableCount: number;
  deprecatedOrRetiredCount: number;
  modelsWithMissingPricingFields: number;
  lastVerifiedDate: string;
}

export function getCatalogHealthSummary(): CatalogHealthSummary {
  return {
    totalModels: MODEL_CATALOG.length,
    verifiedAvailableCount: MODEL_CATALOG.filter(isModelEligibleForRecommendation).length,
    verifiedCount: MODEL_CATALOG.filter((m) => m.verificationStatus === 'verified').length,
    unverifiedCount: MODEL_CATALOG.filter((m) => m.verificationStatus === 'unverified').length,
    outdatedCount: MODEL_CATALOG.filter((m) => m.verificationStatus === 'outdated').length,
    unavailableCount: MODEL_CATALOG.filter((m) => m.verificationStatus === 'unavailable').length,
    deprecatedOrRetiredCount: MODEL_CATALOG.filter(
      (m) => m.availability === 'deprecated' || m.availability === 'retired',
    ).length,
    modelsWithMissingPricingFields: MODEL_CATALOG.filter((m) => m.missingPricingFields.length > 0)
      .length,
    lastVerifiedDate: CATALOG_VERIFICATION_DATE,
  };
}

export interface EffectiveModelRates {
  inputPer1M: number;
  outputPer1M: number;
  cachedInputPer1M: number | null;
  cacheWritePer1M: number | null;
  cacheStoragePer1MPerHour: number;
  cacheMinPrefixTokens: number;
  providerExceptionNote: string | null;
}

/**
 * Resolves provider-specific pricing tiers and exceptions deterministically
 * for a given average prompt length.
 */
export function getEffectiveModelRates(
  model: LlmModelSpec,
  avgInputTokens: number,
): EffectiveModelRates {
  // Anthropic Claude Haiku 5.5: tiered prompt threshold at >100k tokens
  if (model.id === 'anthropic/claude-haiku-5-5' && avgInputTokens > 100_000) {
    return {
      inputPer1M: 0.5,
      outputPer1M: 2.5,
      cachedInputPer1M: 0.05,
      cacheWritePer1M: 0.625,
      cacheStoragePer1MPerHour: 0,
      cacheMinPrefixTokens: 512,
      providerExceptionNote:
        'Anthropic Claude Haiku 5.5 long-prompt tier (>100K tokens): stepped up from $0.10/$0.50 to $0.50/$2.50 per 1M.',
    };
  }

  // Legacy Google Gemini 2.5 Pro: tiered threshold >200k tokens
  if (model.id === 'google/gemini-2.5-pro' && avgInputTokens > 200_000) {
    return {
      inputPer1M: 2.5,
      outputPer1M: 15.0,
      cachedInputPer1M: 0.25,
      cacheWritePer1M: null,
      cacheStoragePer1MPerHour: 1.0,
      cacheMinPrefixTokens: 1024,
      providerExceptionNote:
        'Google Gemini 2.5 Pro long-prompt tier (>200K tokens): stepped up from $1.25/$10.00 to $2.50/$15.00 per 1M.',
    };
  }

  let cacheMinPrefixTokens = 0;
  let cacheStoragePer1MPerHour = 0;
  let providerExceptionNote: string | null = null;

  if (model.provider === 'Anthropic') {
    cacheMinPrefixTokens = 512;
  } else if (model.provider === 'OpenAI') {
    cacheMinPrefixTokens = 1024;
  } else if (model.provider === 'Google' && model.supportsCaching) {
    cacheMinPrefixTokens = 1024;
    cacheStoragePer1MPerHour = 1.0;
    providerExceptionNote =
      'Google explicit context caching incurs $1.00 / 1M cached tokens / hour storage fee.';
  } else if (model.provider === 'DeepSeek') {
    cacheMinPrefixTokens = 64;
    providerExceptionNote =
      'DeepSeek V4 billed at Peak UTC ceiling rate; Off-Peak UTC runs at 50% lower pricing.';
  } else if (model.provider === 'Mistral' && model.supportsCaching) {
    cacheMinPrefixTokens = 512;
  }

  if (
    model.id === 'openai/o1' ||
    model.id === 'openai/o3-mini' ||
    model.id === 'google/gemini-3.5-flash'
  ) {
    const reasoningNote =
      'Hidden internal chain-of-thought reasoning tokens are billed at outputPer1M.';
    providerExceptionNote = providerExceptionNote
      ? `${providerExceptionNote} ${reasoningNote}`
      : reasoningNote;
  }

  return {
    inputPer1M: model.inputPer1M,
    outputPer1M: model.outputPer1M,
    cachedInputPer1M: model.cachedInputPer1M,
    cacheWritePer1M: model.cacheWritePer1M,
    cacheStoragePer1MPerHour,
    cacheMinPrefixTokens,
    providerExceptionNote,
  };
}

