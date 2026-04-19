import { BaseAgent } from './base-agent';

export class FactCheckerAgent extends BaseAgent {
  get roleName() { return 'Fact-Checker'; }
  get maxTokens() { return 500; }
  get systemPrompt() {
    return "You are the Fact-Checker Agent. Validate all claims and statements made in the draft. Flag hallucinations, unverifiable claims, or outdated information. If everything is accurate, state so explicitly.";
  }
}
