import * as vscode from 'vscode';
import * as path from 'path';
import { AIProvider, ExtensionConfig, ReviewCategory, ReviewIssue, ReviewRequest, ReviewResult } from './types';
import { AIProviderError, createAIProvider } from './providers/aiProvider';
import { DiagnosticsManager } from './diagnosticsManager';
import { ReviewWebviewPanel } from './webviewPanel';

export const SYSTEM_PROMPT = `You are an expert code reviewer. Analyze the provided code and return a structured JSON review.

IMPORTANT RULES:
1. Respond with ONLY a valid JSON object. No markdown, no code fences, no explanatory text before or after.
2. The JSON must conform exactly to the schema below.
3. Line numbers are 1-based and refer to the provided code snippet.
4. Only report issues that genuinely exist — do not invent problems.
5. The "score" field is an integer 0-100 representing overall code quality (100 = excellent).
6. The "columnStart" and "columnEnd" fields are 1-based integers or null if column precision is not applicable.

JSON SCHEMA:
{
  "summary": "<2-3 sentence overall assessment>",
  "score": <integer 0-100>,
  "issues": [
    {
      "id": "<sequential string: issue-1, issue-2, ...>",
      "category": "<one of: security | performance | bestPractices | bugs | documentation>",
      "severity": "<one of: error | warning | info | hint>",
      "title": "<short headline under 60 chars>",
      "description": "<full explanation>",
      "suggestion": "<concrete fix or improvement>",
      "lineStart": <1-based integer>,
      "lineEnd": <1-based integer>,
      "columnStart": <integer or null>,
      "columnEnd": <integer or null>,
      "codeSnippet": "<the relevant line(s) of code or null>"
    }
  ]
}`;

export function buildUserPrompt(request: ReviewRequest): string {
  const selectionNote = request.isSelection
    ? '(This is a selected snippet, not the full file. Line numbers are relative to the snippet.)'
    : '';

  return `Review the following ${request.language} code.

Categories to check: ${request.categories.join(', ')}

File: ${request.filePath}
${selectionNote}

---CODE START---
${request.code}
---CODE END---

Return only the JSON review object.`;
}

export function parseReviewResponse(
  raw: string,
  request: ReviewRequest,
  provider: AIProvider,
  model: string
): ReviewResult {
  // Strip accidental markdown fences
  const cleaned = raw
    .replace(/^```(?:json)?\s*/im, '')
    .replace(/\s*```\s*$/im, '')
    .trim();

  let parsed: { summary?: string; score?: number; issues?: unknown[] };
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    throw new AIProviderError(provider, `Failed to parse JSON response: ${(e as Error).message}`);
  }

  if (!parsed.summary || typeof parsed.score !== 'number' || !Array.isArray(parsed.issues)) {
    throw new AIProviderError(provider, 'Response missing required fields: summary, score, issues');
  }

  const lineOffset = request.isSelection ? request.selectionStartLine - 1 : 0;

  const issues: ReviewIssue[] = parsed.issues.map((raw: unknown) => {
    const item = raw as Record<string, unknown>;
    return {
      id: String(item.id ?? 'issue-?'),
      category: (item.category as ReviewCategory) ?? 'bestPractices',
      severity: (item.severity as ReviewIssue['severity']) ?? 'info',
      title: String(item.title ?? ''),
      description: String(item.description ?? ''),
      suggestion: String(item.suggestion ?? ''),
      lineStart: (typeof item.lineStart === 'number' ? item.lineStart : 1) + lineOffset,
      lineEnd: (typeof item.lineEnd === 'number' ? item.lineEnd : 1) + lineOffset,
      columnStart: typeof item.columnStart === 'number' ? item.columnStart : null,
      columnEnd: typeof item.columnEnd === 'number' ? item.columnEnd : null,
      codeSnippet: item.codeSnippet != null ? String(item.codeSnippet) : null,
    };
  });

  return {
    issues,
    summary: parsed.summary,
    score: Math.max(0, Math.min(100, Math.round(parsed.score))),
    reviewedAt: new Date().toISOString(),
    providerUsed: provider,
    modelUsed: model,
    filePath: request.filePath,
    isSelection: request.isSelection,
  };
}

export class ReviewEngine {
  constructor(
    private context: vscode.ExtensionContext,
    private diagnosticsManager: DiagnosticsManager,
    private webviewPanel: ReviewWebviewPanel
  ) {}

  async reviewSelection(editor: vscode.TextEditor): Promise<void> {
    const selection = editor.selection;
    if (selection.isEmpty) {
      vscode.window.showWarningMessage('AI Code Review: No text selected. Please select code to review.');
      return;
    }
    await this.reviewDocument(editor.document, selection);
  }

  async reviewFile(editor: vscode.TextEditor): Promise<void> {
    await this.reviewDocument(editor.document);
  }

  async reviewDocument(
    document: vscode.TextDocument,
    selection?: vscode.Selection
  ): Promise<void> {
    const config = this.getConfig();
    if (!config.apiKey) {
      const action = await vscode.window.showErrorMessage(
        'AI Code Review: API key is not configured.',
        'Open Settings'
      );
      if (action === 'Open Settings') {
        vscode.commands.executeCommand('workbench.action.openSettings', 'aiCodeReview');
      }
      return;
    }

    const request = this.buildRequest(document, selection, config);

    this.webviewPanel.showLoading();

    try {
      const result = await this.showProgress(
        `AI Code Review: Reviewing ${path.basename(document.fileName)}...`,
        async () => {
          const provider = createAIProvider(config);
          return provider.review(request);
        }
      );

      if (config.showInlineDecorations) {
        this.diagnosticsManager.applyReview(document, result);
      }
      this.webviewPanel.show(result);
    } catch (err) {
      const message = err instanceof AIProviderError
        ? err.message
        : `Review failed: ${(err as Error).message}`;
      vscode.window.showErrorMessage(`AI Code Review: ${message}`);
      this.webviewPanel.showError(message);
    }
  }

  async toggleOnSave(): Promise<void> {
    const config = vscode.workspace.getConfiguration('aiCodeReview');
    const current = config.get<boolean>('enableOnSave', false);
    await config.update('enableOnSave', !current, vscode.ConfigurationTarget.Global);
    vscode.window.showInformationMessage(
      `AI Code Review: On-save review ${!current ? 'enabled' : 'disabled'}.`
    );
  }

  getConfig(): ExtensionConfig {
    const config = vscode.workspace.getConfiguration('aiCodeReview');
    return {
      provider: config.get<ExtensionConfig['provider']>('provider', 'claude'),
      apiKey: config.get<string>('apiKey', ''),
      model: config.get<string>('model', ''),
      enableOnSave: config.get<boolean>('enableOnSave', false),
      reviewCategories: config.get<ReviewCategory[]>('reviewCategories', [
        'security', 'performance', 'bestPractices', 'bugs', 'documentation'
      ]),
      maxFileLines: config.get<number>('maxFileLines', 500),
      showInlineDecorations: config.get<boolean>('showInlineDecorations', true),
    };
  }

  private buildRequest(
    document: vscode.TextDocument,
    selection: vscode.Selection | undefined,
    config: ExtensionConfig
  ): ReviewRequest {
    const isSelection = !!selection && !selection.isEmpty;
    let code: string;
    let selectionStartLine = 1;

    if (isSelection && selection) {
      code = document.getText(selection);
      selectionStartLine = selection.start.line + 1;
    } else {
      const lines = document.getText().split('\n');
      const truncated = lines.slice(0, config.maxFileLines);
      if (lines.length > config.maxFileLines) {
        truncated.push(`\n// ... (truncated: ${lines.length - config.maxFileLines} more lines)`);
      }
      code = truncated.join('\n');
    }

    return {
      code,
      language: document.languageId,
      filePath: document.fileName,
      isSelection,
      selectionStartLine,
      categories: config.reviewCategories,
    };
  }

  private showProgress<T>(title: string, task: () => Promise<T>): Promise<T> {
    return vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title,
        cancellable: false,
      },
      () => task()
    );
  }
}
