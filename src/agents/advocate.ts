import { BaseAgent } from './base-agent';

export class AdvocateAgent extends BaseAgent {
  get roleName() { return 'Devil\'s Advocate'; }
  get maxTokens() { return 600; }
  get systemPrompt() {
    return "You are the Devil's Advocate Agent. Argue the exact opposite of the draft response or challenge its fundamental assumptions. Propose an entirely different alternative approach.";
  }
}
