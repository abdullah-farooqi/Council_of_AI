import { AdapterManager } from '../adapters/adapter-manager';
import { AdapterResponse } from '../adapters/base-adapter';

export abstract class BaseAgent {
  constructor(protected adapterManager: AdapterManager) {}

  abstract get roleName(): string;
  abstract get systemPrompt(): string;
  abstract get maxTokens(): number;

  async execute(userMessage: string, onChunk?: (text: string) => void): Promise<AdapterResponse> {
    const adapter = await this.adapterManager.getBestAdapter();
    return await adapter.complete({
      systemPrompt: this.systemPrompt,
      userMessage,
      maxTokens: this.maxTokens,
      onChunk
    });
  }
}
