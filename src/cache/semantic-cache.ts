/**
 * Semantic Cache powered by @xenova/transformers (MiniLM-L6-v2 — runs locally, 100% free).
 *
 * On first use, the ~25MB model is downloaded once into VS Code's globalStoragePath.
 * Subsequent runs are instant. Falls back gracefully if not yet downloaded.
 *
 * Cosine similarity ≥ 0.92 → cache hit.
 */

interface SemanticEntry {
  query: string;
  agentRole: string;
  embedding: number[];
  response: string;
  createdAt: number;
}

const SIMILARITY_THRESHOLD = 0.92;
const TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export class SemanticCache {
  private entries: SemanticEntry[] = [];
  private pipeline: any = null;
  private loading = false;
  private ready = false;

  /**
   * Call once during extension activate to warm up the model in the background.
   * Does NOT block activation.
   */
  public async warmUp(): Promise<void> {
    if (this.loading || this.ready) { return; }
    this.loading = true;
    try {
      // Dynamic import avoids bundling issues; model downloads on first call
      const { pipeline } = await import('@xenova/transformers');
      this.pipeline = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
      this.ready = true;
      console.log('[CouncilAI] Semantic cache model ready.');
    } catch (e) {
      console.warn('[CouncilAI] Semantic cache unavailable:', e);
    } finally {
      this.loading = false;
    }
  }

  private async embed(text: string): Promise<number[] | null> {
    if (!this.ready || !this.pipeline) { return null; }
    const result = await this.pipeline(text, { pooling: 'mean', normalize: true });
    return Array.from(result.data as Float32Array);
  }

  private cosine(a: number[], b: number[]): number {
    let dot = 0, magA = 0, magB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }
    const denom = Math.sqrt(magA) * Math.sqrt(magB);
    return denom === 0 ? 0 : dot / denom;
  }

  public async get(agentRole: string, query: string): Promise<string | null> {
    if (!this.ready) { return null; }

    const queryEmbed = await this.embed(query);
    if (!queryEmbed) { return null; }

    const now = Date.now();
    for (const entry of this.entries) {
      if (entry.agentRole !== agentRole) { continue; }
      if (now - entry.createdAt > TTL_MS) { continue; }
      const sim = this.cosine(queryEmbed, entry.embedding);
      if (sim >= SIMILARITY_THRESHOLD) {
        return entry.response; // ⚡ Cache hit
      }
    }
    return null;
  }

  public async set(agentRole: string, query: string, response: string): Promise<void> {
    if (!this.ready) { return; }
    const embedding = await this.embed(query);
    if (!embedding) { return; }
    // Prune expired entries while we're here
    const now = Date.now();
    this.entries = this.entries.filter(e => now - e.createdAt <= TTL_MS);
    this.entries.push({ query, agentRole, embedding, response, createdAt: now });
  }

  public isReady(): boolean { return this.ready; }
  public size(): number { return this.entries.length; }
}
