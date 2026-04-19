import { ProviderAdapter, AdapterRequest, AdapterResponse } from './base-adapter';

export class OllamaAdapter implements ProviderAdapter {
  readonly id = 'ollama';
  readonly displayName = 'Ollama (Local)';
  private readonly endpoint = 'http://localhost:11434/api/chat';
  private defaultModel = 'llama3';

  async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch('http://localhost:11434/api/tags');
      if (!response.ok) return false;

      const data = await response.json() as any;
      if (data && data.models && data.models.length > 0) {
        // Fallback or prefer llama3 if installed
        const hasLlama = data.models.find((m: any) => m.name.includes('llama3'));
        if (hasLlama) {
           this.defaultModel = hasLlama.name;
        } else {
           this.defaultModel = data.models[0].name;
        }
        return true;
      }
      return false;
    } catch {
      return false; // Connection refused = not running locally
    }
  }

  async complete(request: AdapterRequest): Promise<AdapterResponse> {
    const payload = {
      model: this.defaultModel,
      messages: [
        { role: 'system', content: request.systemPrompt },
        { role: 'user', content: request.userMessage }
      ],
      stream: false,
      options: {
        num_predict: request.maxTokens,
        temperature: request.temperature ?? 0.7
      }
    };

    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
        throw new Error(`Ollama request failed: ${response.statusText}`);
    }

    const data = await response.json() as any;
    
    return {
      text: data.message.content,
      tokensUsed: data.eval_count || 0,
      costUsd: 0, 
      cached: false,
      providerUsed: `ollama/${this.defaultModel}`
    };
  }

  estimateCost(inputTokens: number, outputTokens: number): number {
    return 0; // Local models are free
  }
}
