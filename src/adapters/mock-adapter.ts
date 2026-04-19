import { ProviderAdapter, AdapterRequest, AdapterResponse } from './base-adapter';

export class MockAdapter implements ProviderAdapter {
  readonly id = 'mock';
  readonly displayName = 'Mock Provider (Testing)';

  async isAvailable(): Promise<boolean> {
    return true; // Mock is always available
  }

  async complete(request: AdapterRequest): Promise<AdapterResponse> {
    // Simulate slight network delay
    await new Promise(resolve => setTimeout(resolve, 800));

    let responseText = "This is a deterministic mock response.";
    
    if (request.systemPrompt.includes("Critic")) {
      responseText = "CRITIQUE: I found 2 issues. 1. Lack of error handling. 2. Redundant loops.\n\n[AGREEMENT: 0.80]";
    } else if (request.systemPrompt.includes("Advocate")) {
      responseText = "DEVIL'S ADVOCATE: What if the database goes down? Your solution assumes 100% uptime.\n\n[AGREEMENT: 0.85]";
    } else if (request.systemPrompt.includes("Fact-Checker") || request.systemPrompt.includes("Fact")) {
      responseText = "FACT-CHECK: Claims are generally accurate, but context is missing.\n\n[AGREEMENT: 0.95]";
    } else if (request.systemPrompt.includes("Synthesizer")) {
      responseText = "SYNTHESIS: Here is an improved draft incorporating all feedback.";
    } else if (request.systemPrompt.includes("Judge")) {
      responseText = "VERDICT: The council has reached an agreement. The revised code handles all edge cases.";
    }

    return {
      text: responseText,
      tokensUsed: 150,
      costUsd: 0.0,
      cached: false,
      providerUsed: this.displayName
    };
  }

  estimateCost(inputTokens: number, outputTokens: number): number {
    return 0; // Free
  }
}
