import path from 'node:path';
import dotenv from 'dotenv';

// Monorepo: one root .env for all apps (see /.env.example).
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

/** Read a required env var or throw at boot time. */
function required(key: string, fallback?: string): string {
  const value = process.env[key] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function number(key: string, fallback: number): number {
  const raw = process.env[key];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number(raw);
  if (Number.isNaN(parsed)) {
    throw new Error(`Environment variable ${key} must be a number`);
  }
  return parsed;
}

const nodeEnv = process.env.NODE_ENV ?? 'development';
const isProduction = nodeEnv === 'production';

const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
if (isProduction && corsOrigin === '*') {
  throw new Error(
    'CORS_ORIGIN must not be "*" in production — set an explicit allowlist',
  );
}

const jwtSecret =
  process.env.JWT_SECRET ??
  (isProduction ? undefined : 'dev-only-change-me-in-production');
if (!jwtSecret) {
  throw new Error('Missing required environment variable: JWT_SECRET');
}

import { resolveLlmProvider, type LlmProvider } from './llm-provider';

export type { LlmProvider };

const llmUrl = process.env.LLM_URL ?? '';
const githubModelsToken = process.env.GITHUB_MODELS_TOKEN ?? '';
const githubModelsEndpoint = process.env.GITHUB_MODELS_ENDPOINT ?? '';
const modelUse = process.env.MODEL_USE ?? '';

export const env = {
  nodeEnv,
  port: number('PORT', 4000),
  corsOrigin,
  db: {
    host: required('DB_HOST', 'localhost'),
    port: number('DB_PORT', 3306),
    user: required('DB_USER', 'root'),
    password: process.env.DB_PASSWORD ?? '',
    database: required('DB_NAME', 'credit_scoring'),
    connectionLimit: number('DB_CONNECTION_LIMIT', 10),
  },
  auth: {
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
    /** Demo password checked at login; replace with real credential store in prod. */
    demoPassword: process.env.AUTH_DEMO_PASSWORD ?? 'demo',
  },
  llm: {
    provider: resolveLlmProvider({
      modelUse,
      gatewayUrl: llmUrl,
      githubToken: githubModelsToken,
      githubEndpoint: githubModelsEndpoint,
    }),
    url: llmUrl,
    token: process.env.LLM_TOKEN ?? '',
    timeoutMs: number('LLM_TIMEOUT_MS', 20000),
    /** Max decoded attachment size (bytes) for ask/document queries. */
    maxAttachmentBytes: number('LLM_MAX_ATTACHMENT_BYTES', 5 * 1024 * 1024),
    githubModels: {
      token: githubModelsToken,
      endpoint: githubModelsEndpoint,
      /** Defaults to openai/gpt-4o; bare names like gpt-4o are prefixed at runtime. */
      model: process.env.GITHUB_MODELS_NAME ?? 'openai/gpt-4o',
    },
  },
} as const;

export { isProduction };
