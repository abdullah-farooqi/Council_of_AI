import * as vscode from 'vscode';
import { AdapterManager } from '../adapters/adapter-manager';
import { ProposerAgent } from '../agents/proposer';
import { CriticAgent } from '../agents/critic';
import { AdvocateAgent } from '../agents/advocate';
import { FactCheckerAgent } from '../agents/fact-checker';
import { SynthesizerAgent } from '../agents/synthesizer';
import { JudgeAgent } from '../agents/judge';
import { ConvergenceEngine } from './convergence';
import { ContextEngine } from '../context/context-engine';
import { CacheManager } from '../cache/cache-manager';
import { WebviewManager } from '../ui/webview-manager';

export class DebateEngine {
  private proposer: ProposerAgent;
  private critic: CriticAgent;
  private advocate: AdvocateAgent;
  private factChecker: FactCheckerAgent;
  private synthesizer: SynthesizerAgent;
  private judge: JudgeAgent;
  private convergence: ConvergenceEngine;
  private contextEngine: ContextEngine;
  private cache: CacheManager;
  /** Rolling summary of the debate kept for follow-up chat context */
  private conversationHistory: string[] = [];
  private isChatBusy = false;

  constructor(private adapterManager: AdapterManager, private webviewManager: WebviewManager) {
    this.proposer = new ProposerAgent(adapterManager);
    this.critic = new CriticAgent(adapterManager);
    this.advocate = new AdvocateAgent(adapterManager);
    this.factChecker = new FactCheckerAgent(adapterManager);
    this.synthesizer = new SynthesizerAgent(adapterManager);
    this.judge = new JudgeAgent(adapterManager);
    this.convergence = new ConvergenceEngine(0.85);
    this.contextEngine = new ContextEngine();
    this.cache = new CacheManager();
    this.cache.warmUp();

    // Bind follow-up chat handler (1 Judge call — no full cascade)
    this.webviewManager.onDidReceiveFollowup = (text) => this.runFollowupChat(text);
  }

  async runDebate(text: string, mode: 'debate' | 'explain' | 'review' = 'debate'): Promise<void> {
    this.webviewManager.show();

    // Compress massive inputs into a workable budget
    const compressedQuery = this.contextEngine.compressContext(text, 500);

    try {
      // ==== FAST PATHS: Explain / Review ====
      if (mode === 'explain') {
        const propId = `explain_prop_${Date.now()}`;
        this.webviewManager.postStatus('🔵 Proposer Agent is explaining the code...');
        const proposerOut = await this.cachedAgentCall(this.proposer, `EXPLAIN THIS CODE:\n${compressedQuery}`, propId);
        this.webviewManager.postAgentResponse(this.proposer.roleName, proposerOut.text, proposerOut.providerUsed, proposerOut.providerUsed.includes('cache'), propId);
        
        const judgeId = `explain_judge_${Date.now()}`;
        this.webviewManager.postStatus('⚖️ Judge Agent is summarizing...');
        const judgeOut = await this.cachedAgentCall(this.judge, `SUMMARIZE THIS EXPLANATION QUITE BRIEFLY:\n${proposerOut.text}`, judgeId);
        this.webviewManager.postAgentResponse(this.judge.roleName, judgeOut.text, judgeOut.providerUsed, judgeOut.providerUsed.includes('cache'), judgeId);
        
        this.webviewManager.postStatus(`Explanation complete! ${this.cache.stats()}`);
        return;
      }

      if (mode === 'review') {
        const criticId = `review_critic_${Date.now()}`;
        this.webviewManager.postStatus('🔴 Critic Agent is reviewing the code...');
        const criticOut = await this.cachedAgentCall(this.critic, `DO A STRICT CODE REVIEW (find bugs, security issues, performance):\n${compressedQuery}`, criticId);
        this.webviewManager.postAgentResponse(this.critic.roleName, criticOut.text, criticOut.providerUsed, criticOut.providerUsed.includes('cache'), criticId);
        
        this.webviewManager.postStatus(`Code Review complete! ${this.cache.stats()}`);
        return;
      }

      const maxRounds = 3;
      // ==== ROUND 1: Proposer (cache-checked) ==== 
      const cachedProposer = await this.cache.get(this.proposer.roleName, compressedQuery);
      let currentDraft: string;
      
      this.webviewManager.postStatus('🔵 Round 1: Proposer Agent is thinking...');
      
      if (cachedProposer.hit) {
        currentDraft = cachedProposer.response;
        this.webviewManager.postAgentResponse(this.proposer.roleName, currentDraft, cachedProposer.cacheType, true);
      } else {
        const propId = `prop_r1_${Date.now()}`;
        const proposerOut = await this.proposer.execute(
          `USER QUERY:\n${compressedQuery}`,
          (chunk) => this.webviewManager.postStreamingChunk(propId, this.proposer.roleName, chunk, 'streaming')
        );
        currentDraft = proposerOut.text;
        await this.cache.set(this.proposer.roleName, compressedQuery, currentDraft);
        this.webviewManager.postAgentResponse(this.proposer.roleName, currentDraft, proposerOut.providerUsed, false, propId);
      }

      let roundIssues: string[] = [];

      // ==== DYNAMIC ROUNDS (2 to N) ==== 
      for (let r = 2; r <= maxRounds + 1; r++) {
         this.webviewManager.postStatus(`⚡ Round ${r}: Council is reviewing the draft...`);
         
         const baseInstruction = "IMPORTANT: End your response with exactly [AGREEMENT: X.XX] where X.XX is 0.00 to 1.00 indicating your agreement with the draft.";
         const roundQuery = `${compressedQuery}\n\nDRAFT RESPONSE:\n${currentDraft}\n\n${baseInstruction}`;

         const criticId = `critic_r${r}_${Date.now()}`;
         const advocateId = `advocate_r${r}_${Date.now()}`;
         const factId = `fact_r${r}_${Date.now()}`;

         // Cache-checked parallel execution for each agent
         const [criticOut, advocateOut, factOut] = await Promise.all([
           this.cachedAgentCall(this.critic, roundQuery, criticId),
           this.cachedAgentCall(this.advocate, roundQuery, advocateId),
           this.cachedAgentCall(this.factChecker, roundQuery, factId)
         ]);

         this.webviewManager.postAgentResponse('Critic', criticOut.text, criticOut.providerUsed, criticOut.providerUsed === 'cache', criticId);
         this.webviewManager.postAgentResponse('Devils Advocate', advocateOut.text, advocateOut.providerUsed, advocateOut.providerUsed === 'cache', advocateId);
         this.webviewManager.postAgentResponse('Fact-Checker', factOut.text, factOut.providerUsed, factOut.providerUsed === 'cache', factId);

         // Calculate convergence dynamically
         const state = this.convergence.hasConverged([criticOut.text, advocateOut.text, factOut.text]);
         const agreementText = `>> Agreement Score: ${(state.score * 100).toFixed(1)}% <<`;
         this.webviewManager.postStatus(agreementText);

         // Progressives Disclosure
         const progCritic = "[CRITIC ISSUES]\n" + this.contextEngine.extractCoreIssues(criticOut.text);
         const progAdvocate = "[ADVOCATE ISSUES]\n" + this.contextEngine.extractCoreIssues(advocateOut.text);
         const progFact = "[FACT-CHECKER ISSUES]\n" + this.contextEngine.extractCoreIssues(factOut.text);

         if (state.converged) {
            this.webviewManager.postStatus(`✅ Convergence reached (Threshold: ${(0.85 * 100).toFixed(1)}%). Proceeding to verdict.`);
            roundIssues = [progCritic, progAdvocate, progFact];
            break;
         }

         if (r === maxRounds + 1) {
            this.webviewManager.postStatus(`⏳ Max rounds reached without full convergence. Forcing verdict.`);
            roundIssues = [progCritic, progAdvocate, progFact];
            break;
         }

         // Synthesize for the next round
         this.webviewManager.postStatus(`🛠️ Synthesizer is producing improved draft for next round...`);
         const synthId = `synth_${r}_${Date.now()}`;
         const synthOut = await this.synthesizer.execute(
            `ORIGINAL QUERY:\n${compressedQuery}\n\nCURRENT DRAFT:\n${currentDraft}\n\n${progCritic}\n\n${progAdvocate}\n\n${progFact}`,
            (chunk) => this.webviewManager.postStreamingChunk(synthId, 'Synthesizer', chunk, 'streaming')
         );
         currentDraft = synthOut.text;
         this.webviewManager.postAgentResponse('Synthesizer', currentDraft, synthOut.providerUsed, false, synthId);
      }

      // ==== FINAL: Judge ==== 
      this.webviewManager.postStatus('⚖️ Judge Agent is synthesizing the final verdict...');
      const judgeId = `judge_${Date.now()}`;
      const judgeOut = await this.judge.execute(
        `ORIGINAL QUERY:\n${compressedQuery}\n\nFINAL DRAFT:\n${currentDraft}\n\nFINAL ISSUES:\n${roundIssues.join("\n\n")}`,
        (chunk) => this.webviewManager.postStreamingChunk(judgeId, 'Judge', chunk, 'streaming')
      );

      this.webviewManager.postAgentResponse('Judge', judgeOut.text, judgeOut.providerUsed, false, judgeId);
      this.webviewManager.postStatus(`Debate complete! ${this.cache.stats()}`);

      // Store compact context summary for follow-up chat
      this.conversationHistory = [
        `[Original query]: ${compressedQuery.slice(0, 300)}`,
        `[Judge verdict]: ${judgeOut.text.slice(0, 600)}`
      ];
      // Enable the chat input now that a debate is complete
      this.webviewManager.setChatEnabled(true);

    } catch (e: any) {
      this.webviewManager.postStatus(`ERROR: ${e.message}`);
      vscode.window.showErrorMessage('Council of AI debate failed.');
    }
  }
  private async cachedAgentCall(
    agent: { roleName: string; execute: (q: string, oc?: (c: string) => void) => Promise<any> },
    query: string,
    id?: string
  ): Promise<any> {
    const cached = await this.cache.get(agent.roleName, query);
    if (cached.hit) {
      const provider = cached.cacheType === 'exact' ? 'exact-cache' : 'semantic-cache';
      return { text: cached.response, providerUsed: provider };
    }

    const result = await agent.execute(query, (chunk) => {
      if (id) {
        this.webviewManager.postStreamingChunk(id, agent.roleName, chunk, 'streaming');
      }
    });

    await this.cache.set(agent.roleName, query, result.text);
    return result;
  }

  /**
   * Lightweight follow-up: posts user bubble, calls Judge once with
   * the conversation history as context. Does NOT run a full debate.
   */
  private async runFollowupChat(followUpText: string): Promise<void> {
    if (this.isChatBusy) { return; }
    this.isChatBusy = true;
    this.webviewManager.setChatEnabled(false);
    this.webviewManager.postUserMessage(followUpText);
    this.webviewManager.postStatus('Judge is thinking...');

    try {
      const context = this.conversationHistory.join('\n\n');
      const prompt = `${context}\n\n[Follow-up question]: ${followUpText}\n\nAnswer the follow-up concisely using the debate context above. Format any code with proper Markdown triple-backtick code blocks.`;

      const judgeId = `followup_judge_${Date.now()}`;
      const judgeOut = await this.judge.execute(prompt, (chunk) => {
        this.webviewManager.postStreamingChunk(judgeId, 'Judge', chunk, 'streaming');
      });
      this.webviewManager.postAgentResponse('Judge', judgeOut.text, judgeOut.providerUsed, false, judgeId);

      // Append to history for chained follow-ups
      this.conversationHistory.push(`[Follow-up]: ${followUpText}`);
      this.conversationHistory.push(`[Judge response]: ${judgeOut.text.slice(0, 400)}`);

      // Keep history compact — retain only the last 6 entries
      if (this.conversationHistory.length > 6) {
        this.conversationHistory = this.conversationHistory.slice(-6);
      }

      this.webviewManager.postStatus('Ready');
    } catch (e: any) {
      this.webviewManager.postStatus(`Chat error: ${e.message}`);
    } finally {
      this.isChatBusy = false;
      this.webviewManager.setChatEnabled(true);
    }
  }
}
