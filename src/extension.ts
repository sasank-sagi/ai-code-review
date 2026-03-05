import * as vscode from 'vscode';
import { DiagnosticsManager } from './diagnosticsManager';
import { ReviewWebviewPanel } from './webviewPanel';
import { ReviewEngine } from './reviewEngine';

export function activate(context: vscode.ExtensionContext): void {
  const diagnosticsManager = new DiagnosticsManager();
  const webviewPanel = new ReviewWebviewPanel(context);
  const reviewEngine = new ReviewEngine(context, diagnosticsManager, webviewPanel);

  context.subscriptions.push(
    vscode.commands.registerTextEditorCommand(
      'aiCodeReview.reviewSelection',
      (editor) => reviewEngine.reviewSelection(editor)
    ),

    vscode.commands.registerTextEditorCommand(
      'aiCodeReview.reviewFile',
      (editor) => reviewEngine.reviewFile(editor)
    ),

    vscode.commands.registerCommand(
      'aiCodeReview.toggleOnSave',
      () => reviewEngine.toggleOnSave()
    ),

    vscode.commands.registerCommand(
      'aiCodeReview.clearDiagnostics',
      () => diagnosticsManager.clearAll()
    ),

    vscode.commands.registerCommand(
      'aiCodeReview.openSettings',
      () => vscode.commands.executeCommand('workbench.action.openSettings', 'aiCodeReview')
    ),

    vscode.workspace.onDidSaveTextDocument((document) => {
      const config = reviewEngine.getConfig();
      if (config.enableOnSave) {
        reviewEngine.reviewDocument(document);
      }
    }),

    diagnosticsManager,
    webviewPanel,
  );
}

export function deactivate(): void {}
