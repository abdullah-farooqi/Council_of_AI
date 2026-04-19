import { BaseAgent } from './base-agent';

export class CriticAgent extends BaseAgent {
  get roleName() { return 'Critic'; }
  get maxTokens() { return 600; }
  get systemPrompt() {
    return "You are the Critic Agent. Your strictly defined job is to find logical flaws, poor practices, security issues, and general weaknesses in the provided draft. List out specific issues. Be harsh but fair.";
  }
}
