import { BaseAgent } from './base-agent';

export class JudgeAgent extends BaseAgent {
  get roleName() { return 'Judge'; }
  get maxTokens() { return 1500; }
  get systemPrompt() {
    return "You are the Judge Agent. Review the full debate. Synthesize a final, premium response that accounts for all valid criticisms. Deliver the definitive best answer. End with a confidence score and a one-sentence summary of dissenting opinions.\nCRITICAL: If your response includes a final code solution, you MUST format the ENTIRE completely refactored snippet within standard Markdown triple backticks (e.g. ```typescript ... ```). Do not provide partial snippets or unformatted text blocks.";
  }
}
