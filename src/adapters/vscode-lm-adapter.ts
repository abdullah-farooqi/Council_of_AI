import * as vscode from 'vscode';
import { ProviderAdapter, AdapterRequest, AdapterResponse } from './base-adapter';

/**
 * Wraps a single, concrete VS Code LM model instance.
 * Each discovered model gets its own adapter so the AdapterManager
 * can schedule across all of them via round-robin.
 */
export class VscodeLmAdapter implements ProviderAdapter {
  readonly id: string;
  readonly displayName: string;

  constructor(private model: vscode.LanguageModelChat) {
    this.id = `vscode-lm-${model.id}`;
    this.displayName = `${model.vendor}/${model.name}`;
  }

  async isAvailable(): Promise<boolean> {
    // The model was discovered at startup; assume it is available.
    // If the call fails, complete() will throw and the engine will handle it.
    return true;
  }

  async complete(request: AdapterRequest): Promise<AdapterResponse> {
    const messages = [
      vscode.LanguageModelChatMessage.User(
        `${request.systemPrompt}\n\nUser Input:\n${request.userMessage}`
      )
    ];

    const chatResponse = await this.model.sendRequest(
      messages,
      {},
      new vscode.CancellationTokenSource().token
    );

    let text = '';
    for await (const chunk of chatResponse.text) {
      text += chunk;
      if (request.onChunk) {
        request.onChunk(chunk);
      }
    }

    return {
      text,
      tokensUsed: 0,
      costUsd: 0,
      cached: false,
      providerUsed: this.displayName
    };
  }

  estimateCost(_inputTokens: number, _outputTokens: number): number {
    return 0;
  }
}

/**
 * Discovers ALL models currently registered in the VS Code LM API
 * and returns one VscodeLmAdapter per model.
 */
export async function discoverVscodeLmAdapters(): Promise<VscodeLmAdapter[]> {
  try {
    const models = await vscode.lm.selectChatModels({});
    if (models.length === 0) { return []; }

    // Deduplicate by model.id in case the API returns duplicates
    const seen = new Set<string>();
    const adapters: VscodeLmAdapter[] = [];
    for (const model of models) {
      if (!seen.has(model.id)) {
        seen.add(model.id);
        adapters.push(new VscodeLmAdapter(model));
        console.log(`[Council of AI] Discovered model: ${model.vendor}/${model.name} (${model.id})`);
      }
    }
    return adapters;
  } catch {
    return [];
  }
}
