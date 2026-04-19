export class ContextEngine {
  
  /**
   * Rough heuristic: ~4 characters per token
   */
  public estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  /**
   * Truncates text to fit within a specific token budget.
   * In a real implementation we would do smart summarization, 
   * but naive truncation saves context limits instantly.
   */
  public compressContext(text: string, maxTokens: number = 500): string {
    const currentTokens = this.estimateTokens(text);
    if (currentTokens <= maxTokens) {
      return text;
    }
    
    // Naively truncate the string to fit the budget roughly
    const targetLength = maxTokens * 4;
    return text.substring(0, targetLength) + "\n... [Context truncated dynamically to save tokens]";
  }

  /**
   * Progressive Disclosure:
   * Instead of passing full verbose Agent responses to the next round,
   * we extract just the core bullet points or issues.
   * 
   * Simple heuristic: Extract lines starting with -, *, or numbers.
   */
  public extractCoreIssues(fullResponse: string): string {
    const lines = fullResponse.split('\n');
    const issues = lines.filter(line => {
      const trimmed = line.trim();
      // Match bullet points or numbered lists
      return /^[-\*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed);
    });

    if (issues.length === 0) {
      // Fallback: If no bullet points, just return the first 250 characters as a summary
      // + any AGREEMENT tag
      const agreementMatch = fullResponse.match(/\[AGREEMENT:\s*([0-9]*\.?[0-9]+)\]/i);
      let fallback = fullResponse.substring(0, 250).trim() + "... (truncated full body)";
      if (agreementMatch) {
         fallback += `\n${agreementMatch[0]}`;
      }
      return fallback;
    }

    return issues.join('\n');
  }
}
