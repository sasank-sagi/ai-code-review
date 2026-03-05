import * as vscode from 'vscode';
import { ReviewIssue, ReviewResult, ReviewSeverity } from './types';

function mapSeverity(severity: ReviewSeverity): vscode.DiagnosticSeverity {
  switch (severity) {
    case 'error':   return vscode.DiagnosticSeverity.Error;
    case 'warning': return vscode.DiagnosticSeverity.Warning;
    case 'info':    return vscode.DiagnosticSeverity.Information;
    case 'hint':    return vscode.DiagnosticSeverity.Hint;
  }
}

function issueToRange(document: vscode.TextDocument, issue: ReviewIssue): vscode.Range {
  const startLine = Math.max(0, issue.lineStart - 1);
  const endLine = Math.max(0, issue.lineEnd - 1);

  const clampedStart = Math.min(startLine, document.lineCount - 1);
  const clampedEnd = Math.min(endLine, document.lineCount - 1);

  const startChar = issue.columnStart != null ? issue.columnStart - 1 : 0;
  const endChar = issue.columnEnd != null
    ? issue.columnEnd - 1
    : document.lineAt(clampedEnd).text.length;

  return new vscode.Range(clampedStart, Math.max(0, startChar), clampedEnd, Math.max(0, endChar));
}

export class DiagnosticsManager implements vscode.Disposable {
  private collection: vscode.DiagnosticCollection;

  constructor() {
    this.collection = vscode.languages.createDiagnosticCollection('ai-code-review');
  }

  applyReview(document: vscode.TextDocument, result: ReviewResult): void {
    const diagnostics: vscode.Diagnostic[] = result.issues.map(issue => {
      const range = issueToRange(document, issue);
      const diag = new vscode.Diagnostic(
        range,
        `${issue.title}: ${issue.description}`,
        mapSeverity(issue.severity)
      );

      diag.source = `AI Code Review (${result.providerUsed})`;
      diag.code = issue.id;

      diag.relatedInformation = [
        new vscode.DiagnosticRelatedInformation(
          new vscode.Location(document.uri, range),
          `Suggestion: ${issue.suggestion}`
        ),
      ];

      return diag;
    });

    this.collection.set(document.uri, diagnostics);
  }

  clearDocument(uri: vscode.Uri): void {
    this.collection.delete(uri);
  }

  clearAll(): void {
    this.collection.clear();
  }

  dispose(): void {
    this.collection.dispose();
  }
}
