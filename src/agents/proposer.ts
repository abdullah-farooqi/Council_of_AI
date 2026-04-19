import { BaseAgent } from './base-agent';

export class ProposerAgent extends BaseAgent {
  get roleName() { return 'Proposer'; }
  get maxTokens() { return 800; }
  get systemPrompt() {
    return "You are the Proposer Agent. Provide an initial, high-quality, and concise assessment or solution for the given context. Do not be overly verbose. Use formatting logically.";
  }
}
