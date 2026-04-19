export interface AdapterRequest {
  systemPrompt: string;
  userMessage: string;
  maxTokens: number;
  temperature?: number;
  onChunk?: (text: string) => void;
}

export interface AdapterResponse {
  text: string;
  tokensUsed: number;
  costUsd: number;
  cached: boolean;
  providerUsed: string;
}

export interface ProviderAdapter {
  readonly id: string;
  readonly displayName: string;

  /**
   * Checks if this provider is currently available (e.g., key exists, ollama is running)
   */
  isAvailable(): Promise<boolean>;

  /**
   * Executes the prompt against the provider's LLM
   */
  complete(request: AdapterRequest): Promise<AdapterResponse>;

  /**
   * Returns cost in USD for the given usage. 0 for free providers.
   */
  estimateCost(inputTokens: number, outputTokens: number): number;
}
