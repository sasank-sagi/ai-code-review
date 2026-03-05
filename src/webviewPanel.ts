import * as vscode from 'vscode';
import * as crypto from 'crypto';
import * as path from 'path';
import { ReviewIssue, ReviewResult } from './types';

function getNonce(): string {
  return crypto.randomBytes(16).toString('hex');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function severityIcon(severity: ReviewIssue['severity']): string {
  switch (severity) {
    case 'error':   return '&#9679;'; // filled circle
    case 'warning': return '&#9650;'; // triangle
    case 'info':    return '&#9432;'; // info
    case 'hint':    return '&#128161;'; // bulb
  }
}

function severityLabel(severity: ReviewIssue['severity']): string {
  return severity.toUpperCase();
}

function categoryLabel(cat: ReviewIssue['category']): string {
  switch (cat) {
    case 'security':      return 'Security';
    case 'performance':   return 'Performance';
    case 'bestPractices': return 'Best Practices';
    case 'bugs':          return 'Bugs';
    case 'documentation': return 'Documentation';
  }
}

function scoreColor(score: number): string {
  if (score >= 80) return 'var(--vscode-testing-iconPassed, #4caf50)';
  if (score >= 60) return 'var(--vscode-editorWarning-foreground, #ff9800)';
  return 'var(--vscode-editorError-foreground, #f44336)';
}

export class ReviewWebviewPanel implements vscode.Disposable {
  private static readonly viewType = 'aiCodeReview.panel';
  private panel: vscode.WebviewPanel | undefined;

  constructor(private context: vscode.ExtensionContext) {}

  show(result: ReviewResult): void {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.Beside);
    } else {
      this.createPanel();
    }
    if (this.panel) {
      this.panel.title = 'AI Code Review';
      this.panel.webview.html = this.buildHTML(result);
      this.setupMessageHandlers();
    }
  }

  showLoading(): void {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.Beside);
    } else {
      this.createPanel();
    }
    if (this.panel) {
      this.panel.title = 'AI Code Review';
      this.panel.webview.html = this.buildLoadingHTML();
    }
  }

  showError(message: string): void {
    if (this.panel) {
      this.panel.webview.html = this.buildErrorHTML(message);
    }
  }

  private createPanel(): void {
    this.panel = vscode.window.createWebviewPanel(
      ReviewWebviewPanel.viewType,
      'AI Code Review',
      vscode.ViewColumn.Beside,
      {
        enableScripts: true,
        localResourceRoots: [
          vscode.Uri.joinPath(this.context.extensionUri, 'media'),
        ],
        retainContextWhenHidden: true,
      }
    );
    this.panel.onDidDispose(() => {
      this.panel = undefined;
    });
  }

  private setupMessageHandlers(): void {
    if (!this.panel) return;
    this.panel.webview.onDidReceiveMessage(async (msg: { type: string; line?: number }) => {
      if (msg.type === 'jumpToLine' && typeof msg.line === 'number') {
        const editor = vscode.window.activeTextEditor;
        if (editor) {
          const line = Math.max(0, msg.line - 1);
          const range = new vscode.Range(line, 0, line, 0);
          editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
          editor.selection = new vscode.Selection(line, 0, line, 0);
          await vscode.window.showTextDocument(editor.document, editor.viewColumn);
        }
      }
    });
  }

  private getCssUri(): string {
    if (!this.panel) return '';
    const cssPath = vscode.Uri.joinPath(this.context.extensionUri, 'media', 'review-panel.css');
    return this.panel.webview.asWebviewUri(cssPath).toString();
  }

  private buildHTML(result: ReviewResult): string {
    const nonce = getNonce();
    const cssUri = this.getCssUri();
    const csp = this.panel
      ? `${this.panel.webview.cspSource}`
      : '';

    const fileName = path.basename(result.filePath);
    const reviewTime = new Date(result.reviewedAt).toLocaleTimeString();
    const categories = [...new Set(result.issues.map(i => i.category))];

    const issueCards = result.issues.map(issue => `
      <div class="issue-card ${issue.severity}" data-category="${issue.category}">
        <div class="issue-header" onclick="jumpToLine(${issue.lineStart})">
          <span class="issue-icon ${issue.severity}">${severityIcon(issue.severity)}</span>
          <span class="issue-severity ${issue.severity}">${severityLabel(issue.severity)}</span>
          <span class="issue-category">${categoryLabel(issue.category)}</span>
          <span class="issue-line">Ln ${issue.lineStart}${issue.lineEnd !== issue.lineStart ? `–${issue.lineEnd}` : ''}</span>
        </div>
        <div class="issue-title">${escapeHtml(issue.title)}</div>
        <div class="issue-description">${escapeHtml(issue.description)}</div>
        ${issue.codeSnippet ? `<pre class="issue-snippet"><code>${escapeHtml(issue.codeSnippet)}</code></pre>` : ''}
        <div class="issue-suggestion">
          <span class="suggestion-label">Fix:</span> ${escapeHtml(issue.suggestion)}
        </div>
      </div>
    `).join('');

    const categoryButtons = categories.map(cat => `
      <button class="filter-btn active" data-filter="${cat}" onclick="toggleFilter(this, '${cat}')">
        ${categoryLabel(cat)} <span class="badge">${result.issues.filter(i => i.category === cat).length}</span>
      </button>
    `).join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy"
    content="default-src 'none'; style-src ${csp} 'unsafe-inline'; script-src 'nonce-${nonce}'; img-src ${csp} https:;">
  <link rel="stylesheet" href="${cssUri}">
  <title>AI Code Review</title>
</head>
<body>
  <div class="header">
    <div class="header-info">
      <div class="file-name">${escapeHtml(fileName)}${result.isSelection ? ' (selection)' : ''}</div>
      <div class="meta">${result.providerUsed} &bull; ${escapeHtml(result.modelUsed)} &bull; ${reviewTime}</div>
    </div>
    <div class="score-badge" style="background:${scoreColor(result.score)}">${result.score}</div>
  </div>

  <div class="summary">${escapeHtml(result.summary)}</div>

  ${result.issues.length === 0 ? `
    <div class="no-issues">
      <div class="no-issues-icon">&#10003;</div>
      <div>No issues found. Great code!</div>
    </div>
  ` : `
    <div class="stats">
      <span>${result.issues.length} issue${result.issues.length !== 1 ? 's' : ''} found</span>
    </div>
    <div class="filter-bar">
      <button class="filter-btn all active" data-filter="all" onclick="toggleAll(this)">All</button>
      ${categoryButtons}
    </div>
    <div class="issues-list" id="issuesList">
      ${issueCards}
    </div>
  `}

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();

    function jumpToLine(line) {
      vscode.postMessage({ type: 'jumpToLine', line });
    }

    function toggleFilter(btn, category) {
      btn.classList.toggle('active');
      updateVisibility();
      // If all category filters turned off, deactivate "All" button
      const allBtn = document.querySelector('.filter-btn.all');
      const anyActive = [...document.querySelectorAll('.filter-btn:not(.all)')].some(b => b.classList.contains('active'));
      if (allBtn) allBtn.classList.toggle('active', anyActive);
    }

    function toggleAll(btn) {
      const isActive = !btn.classList.contains('active');
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.toggle('active', isActive));
      updateVisibility();
    }

    function updateVisibility() {
      const activeFilters = [...document.querySelectorAll('.filter-btn:not(.all).active')].map(b => b.dataset.filter);
      document.querySelectorAll('.issue-card').forEach(card => {
        const cat = card.dataset.category;
        card.style.display = (activeFilters.length === 0 || activeFilters.includes(cat)) ? '' : 'none';
      });
    }
  </script>
</body>
</html>`;
  }

  private buildLoadingHTML(): string {
    const nonce = getNonce();
    const cssUri = this.getCssUri();
    const csp = this.panel ? `${this.panel.webview.cspSource}` : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy"
    content="default-src 'none'; style-src ${csp} 'unsafe-inline'; script-src 'nonce-${nonce}';">
  <link rel="stylesheet" href="${cssUri}">
  <title>AI Code Review</title>
</head>
<body>
  <div class="loading">
    <div class="spinner"></div>
    <div>Analyzing code...</div>
  </div>
</body>
</html>`;
  }

  private buildErrorHTML(message: string): string {
    const nonce = getNonce();
    const cssUri = this.getCssUri();
    const csp = this.panel ? `${this.panel.webview.cspSource}` : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy"
    content="default-src 'none'; style-src ${csp} 'unsafe-inline'; script-src 'nonce-${nonce}';">
  <link rel="stylesheet" href="${cssUri}">
  <title>AI Code Review</title>
</head>
<body>
  <div class="error-state">
    <div class="error-icon">&#9888;</div>
    <div class="error-message">${escapeHtml(message)}</div>
    <div class="error-hint">Check your API key and provider settings, then try again.</div>
  </div>
</body>
</html>`;
  }

  dispose(): void {
    this.panel?.dispose();
  }
}
