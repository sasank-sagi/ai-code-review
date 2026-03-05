import { GoogleGenerativeAI } from '@google/generative-ai';
import { AIProvider, ReviewRequest, ReviewResult } from '../types';
import { IAIProvider, AIProviderError } from './aiProvider';
import { SYSTEM_PROMPT, buildUserPrompt, parseReviewResponse } from '../reviewEngine';

export class GeminiProvider implements IAIProvider {
  readonly providerId: AIProvider = 'gemini';
  readonly modelId: string;
  private genAI: GoogleGenerativeAI;

  constructor(apiKey: string, model: string) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.modelId = model;
  }

  async review(request: ReviewRequest): Promise<ReviewResult> {
    try {
      const model = this.genAI.getGenerativeModel({
        model: this.modelId,
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: 4096,
        },
      });

      const prompt = `${SYSTEM_PROMPT}\n\n${buildUserPrompt(request)}`;
      const result = await model.generateContent(prompt);
      const text = result.response.text();

      if (!text) {
        throw new AIProviderError('gemini', 'Empty response from Gemini API');
      }

      return parseReviewResponse(text, request, 'gemini', this.modelId);
    } catch (err) {
      if (err instanceof AIProviderError) {
        throw err;
      }
      throw new AIProviderError('gemini', `API call failed: ${(err as Error).message}`, err);
    }
  }

  async validateConnection(): Promise<boolean> {
    try {
      const model = this.genAI.getGenerativeModel({ model: this.modelId });
      await model.generateContent('ping');
      return true;
    } catch {
      return false;
    }
  }
}
