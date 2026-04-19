export class ConvergenceEngine {
  private readonly threshold: number;

  constructor(threshold: number = 0.85) {
    this.threshold = threshold;
  }

  /**
   * Extracts the [AGREEMENT: X.XX] score from the text.
   * If not found, assumes 0.0
   */
  public extractScore(text: string): number {
    const match = text.match(/\[AGREEMENT:\s*([0-9]*\.?[0-9]+)\]/i);
    if (match && match[1]) {
      const val = parseFloat(match[1]);
      return isNaN(val) ? 0.0 : val;
    }
    return 0.0;
  }

  /**
   * Calculates the mean agreement score of all agents
   * Returns true if mean >= threshold
   */
  public hasConverged(texts: string[]): { converged: boolean; score: number } {
    if (texts.length === 0) return { converged: false, score: 0 };
    
    const scores = texts.map(t => this.extractScore(t));
    const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
    
    return {
      converged: mean >= this.threshold,
      score: mean
    };
  }
}
