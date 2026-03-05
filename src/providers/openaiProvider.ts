import OpenAI from 'openai';
import { AIProvider, ReviewRequest, ReviewResult } from '../types';
import { IAIProvider, AIProviderError } from './aiProvider';
import { SYSTEM_PROMPT, buildUserPrompt, parseReviewResponse } from '../reviewEngine';

export class OpenAIProvider implements IAIProvider {
  readonly providerId: AIProvider = 'openai';
  readonly modelId: string;
  private client: OpenAI;

  constructor(apiKey: string, model: string) {
    this.client = new OpenAI({ apiKey });
    this.modelId = model;
  }

  async review(request: ReviewRequest): Promise<ReviewResult> {
    try {
      const response = await this.client.chat.completions.create({
        model: this.modelId,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildUserPrompt(request) },
        ],
        response_format: { type: 'json_object' },
        max_tokens: 4096,
      });

      const text = response.choices[0]?.message?.content ?? '';
      if (!text) {
        throw new AIProviderError('openai', 'Empty response from OpenAI API');
      }

      return parseReviewResponse(text, request, 'openai', this.modelId);
    } catch (err) {
      if (err instanceof AIProviderError) {
        throw err;
      }
      throw new AIProviderError('openai', `API call failed: ${(err as Error).message}`, err);
    }
  }

  async validateConnection(): Promise<boolean> {
    try {
      await this.client.chat.completions.create({
        model: this.modelId,
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 10,
      });
      return true;
    } catch {
      return false;
    }
  }
}
