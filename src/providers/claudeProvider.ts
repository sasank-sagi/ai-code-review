import Anthropic from '@anthropic-ai/sdk';
import { AIProvider, ReviewRequest, ReviewResult } from '../types';
import { IAIProvider, AIProviderError } from './aiProvider';
import { SYSTEM_PROMPT, buildUserPrompt, parseReviewResponse } from '../reviewEngine';

export class ClaudeProvider implements IAIProvider {
  readonly providerId: AIProvider = 'claude';
  readonly modelId: string;
  private client: Anthropic;

  constructor(apiKey: string, model: string) {
    this.client = new Anthropic({ apiKey });
    this.modelId = model;
  }

  async review(request: ReviewRequest): Promise<ReviewResult> {
    try {
      const response = await this.client.messages.create({
        model: this.modelId,
        max_tokens: 4096,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: buildUserPrompt(request) }],
      });

      const block = response.content[0];
      if (block.type !== 'text') {
        throw new AIProviderError('claude', 'Unexpected response content type from Claude API');
      }

      return parseReviewResponse(block.text, request, 'claude', this.modelId);
    } catch (err) {
      if (err instanceof AIProviderError) {
        throw err;
      }
      throw new AIProviderError('claude', `API call failed: ${(err as Error).message}`, err);
    }
  }

  async validateConnection(): Promise<boolean> {
    try {
      await this.client.messages.create({
        model: this.modelId,
        max_tokens: 10,
        messages: [{ role: 'user', content: 'ping' }],
      });
      return true;
    } catch {
      return false;
    }
  }
}
