/** Active LLM backend selected at boot from MODEL_USE or inferred from env vars. */
export type LlmProvider = 'gateway' | 'github' | 'none';

export interface LlmProviderConfig {
  /** Explicit selection: GITHUB | GATEWAY | NONE (case-insensitive). */
  modelUse?: string;
  gatewayUrl: string;
  githubToken: string;
  githubEndpoint: string;
}

function assertGithubConfigured(token: string, endpoint: string): void {
  const missing: string[] = [];
  if (!token) missing.push('GITHUB_MODELS_TOKEN');
  if (!endpoint) missing.push('GITHUB_MODELS_ENDPOINT');
  if (missing.length) {
    throw new Error(`MODEL_USE=GITHUB requires ${missing.join(' and ')}`);
  }
}

function assertGatewayConfigured(url: string): void {
  if (!url) {
    throw new Error('MODEL_USE=GATEWAY requires LLM_URL');
  }
}

/**
 * Resolve which LLM backend to use. When MODEL_USE is set, it takes precedence
 * and required credentials for that provider are validated. When unset, falls
 * back to legacy inference (GitHub if token+endpoint, else gateway if URL).
 */
export function resolveLlmProvider(config: LlmProviderConfig): LlmProvider {
  const { modelUse, gatewayUrl, githubToken, githubEndpoint } = config;
  const trimmed = modelUse?.trim();

  if (trimmed) {
    switch (trimmed.toUpperCase()) {
      case 'GITHUB':
        assertGithubConfigured(githubToken, githubEndpoint);
        return 'github';
      case 'GATEWAY':
        assertGatewayConfigured(gatewayUrl);
        return 'gateway';
      case 'NONE':
        return 'none';
      default:
        throw new Error(
          `Invalid MODEL_USE "${modelUse}" — expected GITHUB, GATEWAY, or NONE`,
        );
    }
  }

  if (githubToken && githubEndpoint) return 'github';
  if (gatewayUrl) return 'gateway';
  return 'none';
}
