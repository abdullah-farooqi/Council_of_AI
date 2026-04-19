import { ProviderAdapter } from './base-adapter';
import { discoverVscodeLmAdapters } from './vscode-lm-adapter';
import { OllamaAdapter } from './ollama-adapter';
import { GroqAdapter } from './groq-adapter';
import { MockAdapter } from './mock-adapter';

export class AdapterManager {
  private adapters: ProviderAdapter[] = [];
  private currentIndex = 0;
  private initialized = false;

  constructor() {
    // Static adapters registered immediately
    this.adapters.push(new OllamaAdapter());
    this.adapters.push(new GroqAdapter());
    this.adapters.push(new MockAdapter());
  }

  /**
   * Must be called once before getBestAdapter().
   * Discovers all live VS Code LM models and prepends them to the pool.
   */
  async initialize(): Promise<void> {
    if (this.initialized) { return; }
    this.initialized = true;

    const vscodeLmAdapters = await discoverVscodeLmAdapters();
    if (vscodeLmAdapters.length > 0) {
      // Prepend so VS Code models are preferred over Ollama/Groq/Mock
      this.adapters = [...vscodeLmAdapters, ...this.adapters];
      console.log(`[Council of AI] Registered ${vscodeLmAdapters.length} VS Code LM model(s) in the pool.`);
    } else {
      console.log('[Council of AI] No VS Code LM models found. Falling back to Ollama/Groq/Mock.');
    }
  }

  /**
   * Round-Robin scheduling across ALL available/healthy adapters.
   * Each call returns the *next* adapter in the cycle.
   */
  async getBestAdapter(): Promise<ProviderAdapter> {
    // Lazily initialize on first call in case activate() didn't await it
    if (!this.initialized) { await this.initialize(); }

    const available: ProviderAdapter[] = [];
    for (const adapter of this.adapters) {
      if (await adapter.isAvailable()) {
        available.push(adapter);
      }
    }

    if (available.length === 0) {
      throw new Error('No AI adapters available. Check your API keys and active models.');
    }

    const selected = available[this.currentIndex % available.length];
    this.currentIndex++;

    console.log(`[Council of AI] Scheduled adapter: ${selected.displayName} (slot ${this.currentIndex})`);
    return selected;
  }

  /** Returns readable list of all registered adapters for debugging. */
  getRegisteredAdapters(): string[] {
    return this.adapters.map(a => a.displayName);
  }

  /** 
   * Diagnostic: Checks all registered adapters for availability.
   * Useful for Sprint 10 verification of 'API endpoints'.
   */
  async checkAllConnectivity(): Promise<{ name: string, status: boolean }[]> {
    const results = [];
    for (const adapter of this.adapters) {
      try {
        const available = await adapter.isAvailable();
        results.push({ name: adapter.displayName, status: available });
      } catch {
        results.push({ name: adapter.displayName, status: false });
      }
    }
    return results;
  }
}
