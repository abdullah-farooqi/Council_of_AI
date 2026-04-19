import { ExactCache } from './exact-cache';
import { SemanticCache } from './semantic-cache';

export interface CacheResult {
  hit: boolean;
  response: string;
  cacheType: 'exact' | 'semantic' | 'miss';
}

export class CacheManager {
  private exact: ExactCache;
  private semantic: SemanticCache;
  private hits = 0;
  private misses = 0;

  constructor() {
    this.exact = new ExactCache();
    this.semantic = new SemanticCache();
  }

  /** Call once to warm up the semantic embedding model in background */
  public warmUp(): void {
    this.semantic.warmUp(); // Fire-and-forget — non-blocking
  }

  public async get(agentRole: string, query: string): Promise<CacheResult> {
    // 1. Try exact cache first (O(1), zero overhead)
    const exactHit = this.exact.get(agentRole, query);
    if (exactHit) {
      this.hits++;
      return { hit: true, response: exactHit, cacheType: 'exact' };
    }

    // 2. Try semantic cache if model is ready
    const semanticHit = await this.semantic.get(agentRole, query);
    if (semanticHit) {
      this.hits++;
      // Promote to exact cache so next identical query is instant
      this.exact.set(agentRole, query, semanticHit);
      return { hit: true, response: semanticHit, cacheType: 'semantic' };
    }

    this.misses++;
    return { hit: false, response: '', cacheType: 'miss' };
  }

  public async set(agentRole: string, query: string, response: string): Promise<void> {
    this.exact.set(agentRole, query, response);
    await this.semantic.set(agentRole, query, response); // Non-blocking if not ready
  }

  public stats(): string {
    const total = this.hits + this.misses;
    const rate = total > 0 ? ((this.hits / total) * 100).toFixed(1) : '0.0';
    return `Cache: ${this.hits} hits / ${total} total (${rate}% hit rate) | Exact: ${this.exact.size()} | Semantic: ${this.semantic.size()} entries | Model: ${this.semantic.isReady() ? '✅ Ready' : '⏳ Loading'}`;
  }
}
