import * as vscode from 'vscode';

export class WebviewManager {
  private panel: vscode.WebviewPanel | undefined;
  /** Bound by DebateEngine to handle follow-up questions */
  public onDidReceiveFollowup: ((text: string) => void) | undefined;

  public show() {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.Beside);
      return;
    }

    this.panel = vscode.window.createWebviewPanel(
      'councilDebate',
      'Council of AI',
      vscode.ViewColumn.Beside,
      { enableScripts: true, retainContextWhenHidden: true }
    );

    this.panel.webview.onDidReceiveMessage((msg) => {
      if (msg.type === 'followup' && this.onDidReceiveFollowup) {
        this.onDidReceiveFollowup(msg.text);
      }
    });

    this.panel.onDidDispose(() => {
      this.panel = undefined;
    });

    this.panel.webview.html = this.getHtmlContent();
  }

  public postStatus(statusText: string) {
    if (this.panel) this.panel.webview.postMessage({ type: 'status', data: statusText });
  }

  public postUserMessage(text: string) {
    if (this.panel) this.panel.webview.postMessage({ type: 'user_message', data: text });
  }

  public setChatEnabled(enabled: boolean) {
    if (this.panel) this.panel.webview.postMessage({ type: 'set_input_enabled', data: enabled });
  }

  public postAgentResponse(role: string, text: string, provider: string, cached: boolean, id?: string) {
    if (this.panel) {
      this.panel.webview.postMessage({ 
        type: 'agent_response', 
        data: { role, text, provider, cached, id } 
      });
    }
  }

  public postStreamingChunk(id: string, role: string, chunk: string, provider: string) {
    if (this.panel) {
      this.panel.webview.postMessage({
        type: 'streaming_chunk',
        data: { id, role, chunk, provider }
      });
    }
  }

  private getHtmlContent() {
    // We use a regular string with escaped backticks and dollar signs to avoid TS interpolation
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/vs2015.min.css">
    <script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js"></script>
    <style>
        body { font-family: var(--vscode-font-family); background-color: var(--vscode-editor-background); color: var(--vscode-editor-foreground); margin: 0; padding: 20px; font-size: var(--vscode-editor-font-size); }
        h1 { font-size: 1.5em; border-bottom: 1px solid var(--vscode-widget-border); padding-bottom: 10px; }
        #debate-container { display: flex; flex-direction: column; gap: 15px; padding-bottom: 40px; }
        .card { background: var(--vscode-editorWidget-background); border: 1px solid var(--vscode-widget-border); border-radius: 6px; padding: 15px; }
        .role-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--vscode-widget-border); margin-bottom: 10px; padding-bottom: 5px; }
        .agent-name { font-weight: 600; color: var(--vscode-textLink-foreground); }
        .badge { font-size: 0.8em; padding: 2px 6px; border-radius: 4px; background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); margin-left: 5px; }
        .content { white-space: pre-wrap; }
        pre { background: #1e1e1e !important; padding: 12px; border-radius: 6px; overflow-x: auto; }
        #chat-bar { position: fixed; bottom: 0; left: 0; right: 0; background: var(--vscode-editor-background); border-top: 1px solid var(--vscode-widget-border); padding: 10px 20px; display: flex; gap: 8px; }
        #chat-input { flex: 1; background: var(--vscode-input-background); color: var(--vscode-input-foreground); border: 1px solid var(--vscode-input-border); padding: 6px; }
        #chat-send { background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: none; padding: 6px 14px; cursor: pointer; }
        .user-bubble { align-self: flex-end; background: var(--vscode-button-background); color: var(--vscode-button-foreground); padding: 8px 12px; border-radius: 6px; }
    </style>
</head>
<body>
    <h1>Council of AI</h1>
    <div id="status-bar" style="margin-bottom: 20px; opacity: 0.7;">Initializing...</div>
    <div id="debate-container"></div>
    <div id="chat-bar">
        <input id="chat-input" type="text" placeholder="Ask a follow-up..." disabled />
        <button id="chat-send" disabled>Send</button>
    </div>
    <script>
        const container = document.getElementById('debate-container');
        const statusBar = document.getElementById('status-bar');
        const vscode = acquireVsCodeApi();

        function formatMarkdown(text) {
            const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
            return escaped
                .replace(/\\*\\*(.*?)\\*\\*/g, '<strong>$1</strong>')
                .replace(/\\\`\\\`\\\`(\\w*)\\n([\\s\\S]*?)(?:\\\`\\\`\\\`|$)/g, (m, lang, code) => {
                    return '<pre><code class="language-' + lang + '">' + code + '</code></pre>';
                });
        }

        window.addEventListener('message', event => {
            const msg = event.data;
            if (msg.type === 'status') statusBar.textContent = msg.data;
            else if (msg.type === 'agent_response' || msg.type === 'streaming_chunk') {
                const data = msg.data;
                let card = data.id ? document.getElementById(data.id) : null;
                if (!card) {
                    card = document.createElement('div'); card.className = 'card'; if (data.id) card.id = data.id;
                    card.innerHTML = '<div class="role-header"><span class="agent-name"></span><div class="badges"></div></div><div class="content"></div>';
                    container.appendChild(card);
                }
                card.querySelector('.agent-name').textContent = data.role;
                const contentDiv = card.querySelector('.content');
                
                // Security: formatMarkdown() handles character escaping and sanitization.
                // We use innerHTML only to render the resulting safe HTML structure.
                if (msg.type === 'streaming_chunk') {
                    const raw = (card.getAttribute('data-raw') || '') + data.chunk;
                    card.setAttribute('data-raw', raw);
                    contentDiv.innerHTML = formatMarkdown(raw);
                } else {
                    contentDiv.innerHTML = formatMarkdown(data.text);
                }
                
                card.querySelectorAll('pre code').forEach(el => hljs.highlightElement(el));
                window.scrollTo(0, document.body.scrollHeight);
            } else if (msg.type === 'user_message') {
                const b = document.createElement('div'); b.className = 'user-bubble'; b.textContent = msg.data;
                container.appendChild(b);
                window.scrollTo(0, document.body.scrollHeight);
            } else if (msg.type === 'set_input_enabled') {
                document.getElementById('chat-input').disabled = !msg.data;
                document.getElementById('chat-send').disabled = !msg.data;
            }
        });

        const input = document.getElementById('chat-input');
        const btn = document.getElementById('chat-send');
        function send() { if (!input.value.trim()) return; vscode.postMessage({ type: 'followup', text: input.value }); input.value = ''; }
        btn.onclick = send;
        input.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) send(); };
    </script>
</body>
</html>`;
  }
}
