import * as crypto from 'crypto';

export interface CacheEntry {
  response: string;
  createdAt: number;
  ttlMs: number;
}

/**
 * Exact-match cache keyed by SHA-256 of (agentRole + compressedQuery).
 * Lives in memory; cleared when VS Code restarts.
 */
export class ExactCache {
  private store = new Map<string, CacheEntry>();
  private readonly DEFAULT_TTL = 60 * 60 * 1000; // 1 hour

  public key(agentRole: string, query: string): string {
    return crypto.createHash('sha256').update(agentRole + '::' + query).digest('hex');
  }

  public get(agentRole: string, query: string): string | null {
    const k = this.key(agentRole, query);
    const entry = this.store.get(k);
    if (!entry) { return null; }
    if (Date.now() - entry.createdAt > entry.ttlMs) {
      this.store.delete(k);
      return null;
    }
    return entry.response;
  }

  public set(agentRole: string, query: string, response: string, ttlMs?: number): void {
    const k = this.key(agentRole, query);
    this.store.set(k, {
      response,
      createdAt: Date.now(),
      ttlMs: ttlMs ?? this.DEFAULT_TTL
    });
  }

  public size(): number { return this.store.size; }
}
