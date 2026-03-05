import { AIProvider, ExtensionConfig, ReviewRequest, ReviewResult } from '../types';

export interface IAIProvider {
  readonly providerId: AIProvider;
  readonly modelId: string;
  review(request: ReviewRequest): Promise<ReviewResult>;
  validateConnection(): Promise<boolean>;
}

export class AIProviderError extends Error {
  constructor(
    public readonly provider: AIProvider,
    message: string,
    public readonly cause?: unknown
  ) {
    super(`[${provider}] ${message}`);
    this.name = 'AIProviderError';
  }
}

export const DEFAULT_MODELS: Record<AIProvider, string> = {
  claude: 'claude-sonnet-4-6',
  openai: 'gpt-4o',
  gemini: 'gemini-1.5-pro',
};

export function createAIProvider(config: ExtensionConfig): IAIProvider {
  const { ClaudeProvider } = require('./claudeProvider');
  const { OpenAIProvider } = require('./openaiProvider');
  const { GeminiProvider } = require('./geminiProvider');

  const model = config.model || DEFAULT_MODELS[config.provider];

  switch (config.provider) {
    case 'claude':
      return new ClaudeProvider(config.apiKey, model);
    case 'openai':
      return new OpenAIProvider(config.apiKey, model);
    case 'gemini':
      return new GeminiProvider(config.apiKey, model);
    default:
      throw new AIProviderError(config.provider as AIProvider, 'Unknown provider');
  }
}
