import { ProviderAdapter, AdapterRequest, AdapterResponse } from './base-adapter';
import { SettingsManager } from '../settings/settings-manager';

export class GroqAdapter implements ProviderAdapter {
  readonly id = 'groq';
  readonly displayName = 'Groq Cloud (BYOAK)';
  private readonly endpoint = 'https://api.groq.com/openai/v1/chat/completions';
  private model = 'llama3-70b-8192';

  async isAvailable(): Promise<boolean> {
    try {
      const key = await SettingsManager.getInstance().getApiKey('groq');
      return !!key; // Available if key exists in SecretStorage
    } catch {
      return false;
    }
  }

  async complete(request: AdapterRequest): Promise<AdapterResponse> {
    const key = await SettingsManager.getInstance().getApiKey('groq');
    if (!key) {
        throw new Error("Groq API key is missing. Set it via Council of AI configuration.");
    }

    const payload = {
      model: this.model,
      messages: [
        { role: 'system', content: request.systemPrompt },
        { role: 'user', content: request.userMessage }
      ],
      max_tokens: request.maxTokens,
      temperature: request.temperature ?? 0.7
    };

    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${key}`
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
        throw new Error(`Groq request failed: ${response.statusText}`);
    }

    const data = await response.json() as any;
    
    return {
      text: data.choices[0].message.content,
      tokensUsed: data.usage?.total_tokens || 0,
      costUsd: 0, 
      cached: false,
      providerUsed: `groq/${this.model}`
    };
  }

  estimateCost(inputTokens: number, outputTokens: number): number {
    return 0; // Groq Free tier
  }
}
