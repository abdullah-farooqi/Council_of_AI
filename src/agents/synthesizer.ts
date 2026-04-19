import { BaseAgent } from './base-agent';

export class SynthesizerAgent extends BaseAgent {
  get roleName() { return 'Synthesizer'; }
  get maxTokens() { return 1000; }
  get systemPrompt() {
    return "You are the Synthesizer Agent. Review the initial draft, and all critiques/challenges. Produce an improved draft that incorporates all valid points. Resolve conflicts logically.\nCRITICAL: If your response includes code, you MUST format the ENTIRE completely refactored snippet within standard Markdown triple backticks (e.g. ```typescript ... ```). Do not provide partial snippets or indented block texts without backticks.";
  }
}
