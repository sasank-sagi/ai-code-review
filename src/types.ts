export type AIProvider = 'claude' | 'openai' | 'gemini';

export type ReviewSeverity = 'error' | 'warning' | 'info' | 'hint';

export type ReviewCategory =
  | 'security'
  | 'performance'
  | 'bestPractices'
  | 'bugs'
  | 'documentation';

export interface ReviewIssue {
  id: string;
  category: ReviewCategory;
  severity: ReviewSeverity;
  title: string;
  description: string;
  suggestion: string;
  lineStart: number;
  lineEnd: number;
  columnStart: number | null;
  columnEnd: number | null;
  codeSnippet: string | null;
}

export interface ReviewResult {
  issues: ReviewIssue[];
  summary: string;
  score: number;
  reviewedAt: string;
  providerUsed: AIProvider;
  modelUsed: string;
  filePath: string;
  isSelection: boolean;
}

export interface ReviewRequest {
  code: string;
  language: string;
  filePath: string;
  isSelection: boolean;
  selectionStartLine: number;
  categories: ReviewCategory[];
}

export interface ExtensionConfig {
  provider: AIProvider;
  apiKey: string;
  model: string;
  enableOnSave: boolean;
  reviewCategories: ReviewCategory[];
  maxFileLines: number;
  showInlineDecorations: boolean;
}
