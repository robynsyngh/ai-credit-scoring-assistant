import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveLlmProvider } from './llm-provider';

describe('resolveLlmProvider', () => {
  it('uses explicit MODEL_USE=GITHUB when credentials are present', () => {
    assert.equal(
      resolveLlmProvider({
        modelUse: 'GITHUB',
        gatewayUrl: 'https://gateway.example.com',
        githubToken: 'token',
        githubEndpoint: 'https://models.example.com',
      }),
      'github',
    );
  });

  it('uses explicit MODEL_USE=GATEWAY even when GitHub vars are set', () => {
    assert.equal(
      resolveLlmProvider({
        modelUse: 'gateway',
        gatewayUrl: 'https://gateway.example.com',
        githubToken: 'token',
        githubEndpoint: 'https://models.example.com',
      }),
      'gateway',
    );
  });

  it('returns none for MODEL_USE=NONE regardless of other vars', () => {
    assert.equal(
      resolveLlmProvider({
        modelUse: 'none',
        gatewayUrl: 'https://gateway.example.com',
        githubToken: 'token',
        githubEndpoint: 'https://models.example.com',
      }),
      'none',
    );
  });

  it('infers github when MODEL_USE is unset and GitHub is fully configured', () => {
    assert.equal(
      resolveLlmProvider({
        gatewayUrl: 'https://gateway.example.com',
        githubToken: 'token',
        githubEndpoint: 'https://models.example.com',
      }),
      'github',
    );
  });

  it('infers gateway when MODEL_USE is unset and only LLM_URL is set', () => {
    assert.equal(
      resolveLlmProvider({
        gatewayUrl: 'https://gateway.example.com',
        githubToken: '',
        githubEndpoint: '',
      }),
      'gateway',
    );
  });

  it('throws when MODEL_USE=GITHUB but credentials are missing', () => {
    assert.throws(
      () =>
        resolveLlmProvider({
          modelUse: 'GITHUB',
          gatewayUrl: '',
          githubToken: '',
          githubEndpoint: 'https://models.example.com',
        }),
      /MODEL_USE=GITHUB requires GITHUB_MODELS_TOKEN/,
    );
  });

  it('throws when MODEL_USE=GATEWAY but LLM_URL is missing', () => {
    assert.throws(
      () =>
        resolveLlmProvider({
          modelUse: 'GATEWAY',
          gatewayUrl: '',
          githubToken: 'token',
          githubEndpoint: 'https://models.example.com',
        }),
      /MODEL_USE=GATEWAY requires LLM_URL/,
    );
  });

  it('throws on invalid MODEL_USE value', () => {
    assert.throws(
      () =>
        resolveLlmProvider({
          modelUse: 'openai',
          gatewayUrl: '',
          githubToken: '',
          githubEndpoint: '',
        }),
      /Invalid MODEL_USE/,
    );
  });
});
