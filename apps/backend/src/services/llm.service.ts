import { randomUUID } from 'node:crypto';
import axios, { type AxiosInstance } from 'axios';
import type {
  Applicant,
  ExplanationSource,
  ScoringResult,
} from '@credit-scoring/shared-types';
import { env, type LlmProvider } from '../config/env';
import { buildExplanationPrompt } from '../prompts/explanation.prompt';
import {
  buildFollowUpPrompt,
  buildImprovementPrompt,
  isImprovementQuestion,
} from '../prompts/followup.prompt';
import { UpstreamError, ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';

/** Image formats accepted by the upstream POST /llm/query endpoint. */
export const IMAGE_MEDIA_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
] as const;

export type ImageMediaType = (typeof IMAGE_MEDIA_TYPES)[number];

/** Optional document/image attachment sent alongside a prompt. */
export interface LlmAttachments {
  /** Raw base64 of a PDF (no `data:...;base64,` prefix). */
  pdfBase64?: string;
  /** Raw base64 of an image (no `data:...;base64,` prefix). */
  imageBase64?: string;
  /** Required when `imageBase64` is set; defaults to `image/png`. */
  imageMediaType?: ImageMediaType;
}

/** Options accepted by the low-level LLM query call. */
export interface LlmQueryOptions extends LlmAttachments {
  /** Arbitrary tracing/context metadata forwarded to the gateway. */
  metadata?: Record<string, unknown>;
}

export interface LlmQueryResult {
  text: string;
  source: ExplanationSource;
}

/** Identifies this service in upstream request metadata. */
const CLIENT_NAME = 'finance-credit-backend';

/** Exact shape of the JSON body POSTed to /llm/query. */
interface LlmRequestBody {
  prompt: string;
  pdfBase64?: string;
  imageBase64?: string;
  imageMediaType?: ImageMediaType;
  metadata?: Record<string, unknown>;
}

interface LlmResponse {
  answer?: string;
  response?: string;
  text?: string;
  output?: string;
  choices?: Array<{ message?: { content?: string }; text?: string }>;
}

type GithubMessageContent =
  | string
  | Array<
      | { type: 'text'; text: string }
      | { type: 'image_url'; image_url: { url: string } }
    >;

interface GithubChatRequest {
  model: string;
  messages: Array<{ role: 'user'; content: GithubMessageContent }>;
}

/** Strip an accidental `data:<mime>;base64,` prefix, leaving raw base64. */
function stripBase64Prefix(value: string): string {
  return value.replace(/^data:[^;]+;base64,/, '').trim();
}

/** Approximate decoded byte length of a base64 string. */
export function estimateBase64DecodedBytes(value: string): number {
  const stripped = stripBase64Prefix(value);
  const padding = stripped.endsWith('==') ? 2 : stripped.endsWith('=') ? 1 : 0;
  return Math.floor((stripped.length * 3) / 4) - padding;
}

/** Normalize model id per endpoint (Azure vs GitHub Models API differ). */
function normalizeGithubModelId(model: string, endpoint: string): string {
  const trimmed = model.trim();
  if (!trimmed) return 'gpt-4o';

  // Legacy Azure-hosted inference expects deployment ids like gpt-4o (no publisher/).
  if (endpoint.includes('models.inference.ai.azure.com')) {
    return trimmed.includes('/') ? trimmed.split('/').pop()! : trimmed;
  }

  // GitHub Models REST API expects publisher/model (e.g. openai/gpt-4o).
  return trimmed.includes('/') ? trimmed : `openai/${trimmed}`;
}

/**
 * Wraps external LLM providers. Active backend is chosen at boot via MODEL_USE
 * (GITHUB | GATEWAY | NONE) or inferred from env when MODEL_USE is unset.
 * When no provider is configured the service degrades gracefully to a
 * deterministic, data-grounded narrative for text-only credit flows.
 */

/** Deterministic, data-grounded narrative when the LLM is unavailable. */
export function buildLocalExplanation(
  applicant: Applicant,
  scoring: ScoringResult,
): string {
  const sorted = [...scoring.contributions].sort(
    (a, b) => b.weightedScore - a.weightedScore,
  );
  const strengths = sorted
    .filter((c) => c.normalizedScore >= 70)
    .slice(0, 2)
    .map((c) => c.label.toLowerCase());
  const weaknesses = sorted
    .filter((c) => c.normalizedScore < 60)
    .slice(0, 2)
    .map((c) => c.label.toLowerCase());

  const parts: string[] = [
    `${applicant.fullName} received a credit score of ${scoring.creditScore}/100, classified as ${scoring.riskGrade.replace(/_/g, ' ').toLowerCase()} with a recommendation to ${scoring.recommendation.replace(/_/g, ' ').toLowerCase()}.`,
  ];
  if (strengths.length) {
    parts.push(`Strengths include ${strengths.join(' and ')}.`);
  }
  if (weaknesses.length) {
    parts.push(`Areas of concern include ${weaknesses.join(' and ')}.`);
  }
  return parts.join(' ');
}

export class LlmService {
  readonly provider: LlmProvider;
  private readonly gatewayClient: AxiosInstance | null;
  private readonly githubClient: AxiosInstance | null;

  constructor() {
    this.provider = env.llm.provider;

    this.gatewayClient =
      this.provider === 'gateway'
        ? axios.create({
            baseURL: env.llm.url.replace(/\/+$/, ''),
            timeout: env.llm.timeoutMs,
            headers: {
              'Content-Type': 'application/json',
              ...(env.llm.token
                ? { Authorization: `Bearer ${env.llm.token}` }
                : {}),
            },
          })
        : null;

    this.githubClient =
      this.provider === 'github'
        ? axios.create({
            baseURL: env.llm.githubModels.endpoint.replace(/\/+$/, ''),
            timeout: env.llm.timeoutMs,
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/vnd.github+json',
              Authorization: `Bearer ${env.llm.githubModels.token}`,
              'X-GitHub-Api-Version': '2024-07-01',
            },
          })
        : null;
  }

  get isConfigured(): boolean {
    return this.provider !== 'none';
  }

  /** Generate the credit decision explanation. */
  async explainDecision(
    applicant: Applicant,
    scoring: ScoringResult,
  ): Promise<LlmQueryResult> {
    const prompt = buildExplanationPrompt(applicant, scoring);
    return this.query(
      prompt,
      { metadata: { operation: 'explainDecision' } },
      () => this.localExplanation(applicant, scoring),
    );
  }

  /** Answer a follow-up question grounded in the applicant data. */
  async answerQuestion(
    applicant: Applicant,
    scoring: ScoringResult,
    question: string,
    attachments?: LlmAttachments,
  ): Promise<LlmQueryResult> {
    const hasAttachment = Boolean(
      attachments?.pdfBase64 || attachments?.imageBase64,
    );
    if (hasAttachment && !this.isConfigured) {
      throw new ValidationError(
        'Document attachments require a configured LLM provider',
      );
    }
    if (hasAttachment && this.provider === 'github' && attachments?.pdfBase64) {
      throw new ValidationError(
        'PDF attachments require the custom LLM gateway (LLM_URL)',
      );
    }

    const prompt = isImprovementQuestion(question)
      ? buildImprovementPrompt(applicant, scoring)
      : buildFollowUpPrompt(applicant, scoring, question);

    return this.query(
      prompt,
      {
        ...attachments,
        metadata: { operation: 'answerQuestion', hasAttachment },
      },
      hasAttachment
        ? undefined
        : () => this.localFollowUp(applicant, scoring, question),
    );
  }

  /**
   * General-purpose grounded query: prompt plus optional PDF/image attachment
   * (gateway only for PDF) and request metadata.
   */
  async generate(
    prompt: string,
    options: LlmQueryOptions = {},
  ): Promise<LlmQueryResult> {
    return this.query(prompt, options);
  }

  /** Route to the active provider with optional graceful fallback. */
  private async query(
    prompt: string,
    options: LlmQueryOptions = {},
    fallback?: () => string,
  ): Promise<LlmQueryResult> {
    if (this.provider === 'none') {
      if (fallback) {
        return { text: fallback(), source: 'fallback' };
      }
      throw new UpstreamError('LLM is not configured');
    }

    const traceId = randomUUID();
    try {
      const answer =
        this.provider === 'github'
          ? await this.queryGithub(prompt, options)
          : await this.queryGateway(prompt, options, traceId);

      if (!answer) {
        throw new UpstreamError('LLM returned an empty response');
      }
      return { text: answer, source: 'llm' };
    } catch (err) {
      logger.error('LLM query failed', {
        provider: this.provider,
        traceId,
        usedFallback: Boolean(fallback),
        message: err instanceof Error ? err.message : String(err),
        ...(axios.isAxiosError(err) && err.response?.data
          ? { upstream: err.response.data }
          : {}),
      });
      if (fallback) {
        return { text: fallback(), source: 'fallback' };
      }
      throw err instanceof UpstreamError
        ? err
        : new UpstreamError('LLM query failed');
    }
  }

  /** Custom gateway: POST /llm/query. */
  private async queryGateway(
    prompt: string,
    options: LlmQueryOptions,
    traceId: string,
  ): Promise<string> {
    const body = this.buildGatewayRequestBody(prompt, options, traceId);
    const { data } = await this.gatewayClient!.post<LlmResponse>(
      '/llm/query',
      body,
    );
    return this.extractAnswer(data);
  }

  /** GitHub Models: POST /chat/completions (OpenAI-compatible). */
  private async queryGithub(
    prompt: string,
    options: LlmQueryOptions,
  ): Promise<string> {
    const body: GithubChatRequest = {
      model: normalizeGithubModelId(
        env.llm.githubModels.model,
        env.llm.githubModels.endpoint,
      ),
      messages: [{ role: 'user', content: this.buildGithubContent(prompt, options) }],
    };
    const { data } = await this.githubClient!.post<LlmResponse>(
      '/chat/completions',
      body,
    );
    return this.extractAnswer(data);
  }

  private buildGithubContent(
    prompt: string,
    options: LlmQueryOptions,
  ): GithubMessageContent {
    if (!options.imageBase64) {
      return prompt;
    }

    const mediaType = options.imageMediaType ?? 'image/png';
    if (!IMAGE_MEDIA_TYPES.includes(mediaType)) {
      throw new ValidationError(`Unsupported imageMediaType: ${mediaType}`, {
        allowed: IMAGE_MEDIA_TYPES,
      });
    }

    const imageBase64 = stripBase64Prefix(options.imageBase64);
    this.assertAttachmentSize('Image', imageBase64);

    return [
      { type: 'text', text: prompt },
      {
        type: 'image_url',
        image_url: {
          url: `data:${mediaType};base64,${imageBase64}`,
        },
      },
    ];
  }

  private buildGatewayRequestBody(
    prompt: string,
    options: LlmQueryOptions,
    traceId: string,
  ): LlmRequestBody {
    const body: LlmRequestBody = { prompt };

    if (options.pdfBase64) {
      const pdfBase64 = stripBase64Prefix(options.pdfBase64);
      this.assertAttachmentSize('PDF', pdfBase64);
      body.pdfBase64 = pdfBase64;
    }

    if (options.imageBase64) {
      const mediaType = options.imageMediaType ?? 'image/png';
      if (!IMAGE_MEDIA_TYPES.includes(mediaType)) {
        throw new ValidationError(`Unsupported imageMediaType: ${mediaType}`, {
          allowed: IMAGE_MEDIA_TYPES,
        });
      }
      const imageBase64 = stripBase64Prefix(options.imageBase64);
      this.assertAttachmentSize('Image', imageBase64);
      body.imageBase64 = imageBase64;
      body.imageMediaType = mediaType;
    }

    body.metadata = {
      client: CLIENT_NAME,
      traceId,
      ...options.metadata,
    };

    return body;
  }

  private assertAttachmentSize(label: string, base64: string): void {
    const bytes = estimateBase64DecodedBytes(base64);
    if (bytes > env.llm.maxAttachmentBytes) {
      throw new ValidationError(
        `${label} attachment exceeds maximum size of ${env.llm.maxAttachmentBytes} bytes`,
        { sizeBytes: bytes, maxBytes: env.llm.maxAttachmentBytes },
      );
    }
  }

  private extractAnswer(data: LlmResponse): string {
    return (
      data.answer ??
      data.response ??
      data.text ??
      data.output ??
      data.choices?.[0]?.message?.content ??
      data.choices?.[0]?.text ??
      ''
    ).trim();
  }

  private localExplanation(
    applicant: Applicant,
    scoring: ScoringResult,
  ): string {
    return buildLocalExplanation(applicant, scoring);
  }

  private localFollowUp(
    applicant: Applicant,
    scoring: ScoringResult,
    question: string,
  ): string {
    if (isImprovementQuestion(question)) {
      const steps = scoring.improvementSuggestions.slice(0, 3);
      if (!steps.length) {
        return `${applicant.fullName} already scores well across all assessed features; maintaining current behavior is recommended.`;
      }
      return `To improve eligibility, ${applicant.fullName} should: ${steps
        .map((s, i) => `(${i + 1}) ${s}`)
        .join(' ')}`;
    }
    return this.localExplanation(applicant, scoring);
  }
}

export const llmService = new LlmService();
