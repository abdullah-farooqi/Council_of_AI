import * as vscode from 'vscode';
import { AdapterManager } from './adapters/adapter-manager';
import { DebateEngine } from './orchestrator/debate-engine';
import { SettingsManager } from './settings/settings-manager';
import { WebviewManager } from './ui/webview-manager';

export async function activate(context: vscode.ExtensionContext) {
  console.log('Council of AI is now active!');

  SettingsManager.initialize(context);

  const adapterManager = new AdapterManager();
  // Discover ALL available VS Code LM models (Copilot, Antigravity Claude/Gemini/GPT, etc.)
  await adapterManager.initialize();

  const webviewManager = new WebviewManager();
  const debateEngine = new DebateEngine(adapterManager, webviewManager);

  // Helper to extract text safely
  const getSelectedOrAllText = () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showErrorMessage('Council of AI: Open a file first.');
      return null;
    }
    const selection = editor.selection;
    const text = editor.document.getText(selection.isEmpty ? undefined : selection);
    if (!text || text.trim() === '') {
      vscode.window.showInformationMessage('Council of AI: The file is empty.');
      return null;
    }
    return text;
  };

  // 1. Debate Command
  const debateCommand = vscode.commands.registerCommand('council.debate', async () => {
    const text = getSelectedOrAllText();
    if (text) await debateEngine.runDebate(text, 'debate');
  });

  // 2. Explain Command
  const explainCommand = vscode.commands.registerCommand('council.explain', async () => {
    const text = getSelectedOrAllText();
    if (text) await debateEngine.runDebate(text, 'explain');
  });

  // 3. Review Command
  const reviewCommand = vscode.commands.registerCommand('council.review', async () => {
    const text = getSelectedOrAllText();
    if (text) await debateEngine.runDebate(text, 'review');
  });

  // 4. Set API Keys
  const setApiKeysCommand = vscode.commands.registerCommand('council.setApiKeys', async () => {
    const groqKey = await vscode.window.showInputBox({ 
      prompt: "Enter Groq API Key (leave empty to skip)", 
      password: true 
    });
    if (groqKey) {
      await SettingsManager.getInstance().setApiKey('groq', groqKey);
      vscode.window.showInformationMessage('Groq API Key saved securely.');
    }
    
    // Future expansion for OpenAI/Anthropic keys can simply be added here
  });
  
  // 5. Check API Endpoints
  const checkEndpointsCommand = vscode.commands.registerCommand('council.checkConnectivity', async () => {
    vscode.window.showInformationMessage('Checking all AI endpoints (Ollama, Groq, VS Code LM)...');
    const results = await adapterManager.checkAllConnectivity();
    const summary = results.map(r => `${r.name}: ${r.status ? '✅ Online' : '❌ Offline'}`).join('\n');
    vscode.window.showInformationMessage('Council Endpoint Status:\n' + summary);
  });

  context.subscriptions.push(debateCommand, explainCommand, reviewCommand, setApiKeysCommand, checkEndpointsCommand);
}

export function deactivate() {}
