<script setup>
import { ref, computed, nextTick, onMounted } from 'vue'
import Tree from "@/assets/icons/Tree.vue";
import { useRouter } from 'vue-router'

const router = useRouter()

function changeScreen(name) {
  router.push({name: name})
}

// ─── State reativo ────────────────────────────────
const chats        = ref(JSON.parse(localStorage.getItem('cl_chats') || '[]'))
const currentChatId = ref(null)
const isStreaming   = ref(false)
const currentModel  = ref('llama3.2')
const sidebarOpen   = ref(true)
const inputText     = ref('')
const messagesEl    = ref(null)   // ref para o div#messages
const inputEl       = ref(null)   // ref para o textarea

// Mensagens da conversa ativa (computed)
const activeChat = computed(() => chats.value.find(c => c.id === currentChatId.value))
const messages   = computed(() => activeChat.value?.messages ?? [])
const hasChat    = computed(() => !!currentChatId.value)

// ─── Modelos disponíveis ──────────────────────────
const MODELS = ['llama3.2', 'mistral', 'gemma3', 'phi4', 'qwen2.5']

// ─── Salvar no localStorage ───────────────────────
function saveChats() {
  localStorage.setItem('cl_chats', JSON.stringify(chats.value))
}

// ─── Novo chat ────────────────────────────────────
function newChat() {
  currentChatId.value = null
}

// ─── Carregar chat existente ──────────────────────
function loadChat(id) {
  currentChatId.value = id
  nextTick(scrollToBottom)
}

// ─── Scroll para o final ──────────────────────────
function scrollToBottom() {
  if (messagesEl.value) {
    messagesEl.value.scrollTop = messagesEl.value.scrollHeight
  }
}

// ─── Auto-resize textarea ─────────────────────────
function autoResize() {
  const el = inputEl.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 200) + 'px'
}

// ─── Usar sugestão ────────────────────────────────
function useSuggestion(text) {
  inputText.value = text
  nextTick(() => {
    autoResize()
    sendMessage()
  })
}

// ─── Enviar mensagem ──────────────────────────────
async function sendMessage() {
  const text = inputText.value.trim()
  if (!text || isStreaming.value) return

  inputText.value = ''
  nextTick(autoResize)

  // Criar chat se não existir
  if (!currentChatId.value) {
    const id = Date.now().toString()
    const title = text.slice(0, 40) + (text.length > 40 ? '…' : '')
    chats.value.push({ id, title, model: currentModel.value, messages: [] })
    currentChatId.value = id
    saveChats()
  }

  // Adicionar mensagem do usuário
  activeChat.value.messages.push({ role: 'user', content: text })
  await nextTick(scrollToBottom)

  // Iniciar streaming
  isStreaming.value = true

  // Adicionar placeholder do assistente (reativo)
  const assistantMsg = { role: 'assistant', content: '', streaming: true }
  activeChat.value.messages.push(assistantMsg)
  const msgIndex = activeChat.value.messages.length - 1

  // ─── CHAMADA REAL AO OLLAMA ───────────────────
  // Descomente o bloco abaixo e remova a simulação para usar de verdade:
  //
  // try {
  //   const res = await fetch('http://localhost:8000/chat', {
  //     method: 'POST',
  //     headers: { 'Content-Type': 'application/json' },
  //     body: JSON.stringify({
  //       model: currentModel.value,
  //       messages: activeChat.value.messages
  //         .filter(m => !m.streaming)
  //         .map(({ role, content }) => ({ role, content }))
  //     })
  //   })
  //   const reader = res.body.getReader()
  //   const decoder = new TextDecoder()
  //   let full = ''
  //   while (true) {
  //     const { done, value } = await reader.read()
  //     if (done) break
  //     full += decoder.decode(value)
  //     activeChat.value.messages[msgIndex].content = full
  //     await nextTick(scrollToBottom)
  //   }
  // } catch (e) {
  //   activeChat.value.messages[msgIndex].content = 'Erro ao conectar com o backend. Certifique-se de que o FastAPI está rodando em localhost:8000.'
  // }

  // ─── SIMULAÇÃO (remova quando usar o backend real) ───
  const demoReply = getDemoReply(text, currentModel.value)
  await streamSimulated(demoReply, msgIndex)
  // ────────────────────────────────────────────────────

  activeChat.value.messages[msgIndex].streaming = false
  saveChats()
  isStreaming.value = false
}

// ─── Simulação de stream por palavras ────────────
async function streamSimulated(text, msgIndex) {
  const words = text.split(' ')
  let buffer = ''
  for (let i = 0; i < words.length; i++) {
    if (!isStreaming.value) break
    buffer += (i > 0 ? ' ' : '') + words[i]
    activeChat.value.messages[msgIndex].content = buffer
    await nextTick(scrollToBottom)
    await sleep(18 + Math.random() * 28)
  }
}

// ─── Key handler ──────────────────────────────────
function handleKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    sendMessage()
  }
}

// ─── Copiar texto ─────────────────────────────────
async function copyText(text, btn) {
  await navigator.clipboard.writeText(text)
  const orig = btn.textContent
  btn.textContent = 'Copiado!'
  setTimeout(() => btn.textContent = orig, 1500)
}

async function copyCode(e) {
  const code = e.target.closest('pre').querySelector('code').innerText
  await navigator.clipboard.writeText(code)
  const orig = e.target.textContent
  e.target.textContent = 'Copiado!'
  setTimeout(() => e.target.textContent = orig, 1500)
}

// ─── Render markdown ──────────────────────────────
function renderMarkdown(text) {
  let html = escHtml(text)
  // Blocos de código
  html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const highlighted = syntaxHighlight(code.trim(), lang)
    return `<pre><div class="code-header"><span>${lang || 'código'}</span><button class="copy-btn" data-copy>Copiar</button></div><code>${highlighted}</code></pre>`
  })
  // Código inline
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>')
  // Negrito
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  // Parágrafos
  html = html.split(/\n\n+/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('')
  return html
}

// Delegação de clique para botões de copiar dentro do v-html
function handleMsgClick(e) {
  const btn = e.target.closest('[data-copy]')
  if (!btn) return
  const code = btn.closest('pre').querySelector('code').innerText
  navigator.clipboard.writeText(code)
  const orig = btn.textContent
  btn.textContent = 'Copiado!'
  setTimeout(() => btn.textContent = orig, 1500)
}

// ─── Helpers ──────────────────────────────────────
function escHtml(s) {
  return s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
}

function syntaxHighlight(code, lang) {
  if (['python', 'py'].includes(lang)) {
    return code
        .replace(/\b(def|class|import|from|return|if|else|elif|for|while|with|as|async|await|True|False|None|in|not|and|or)\b/g, '<span class="kw">$1</span>')
        .replace(/(#[^\n]*)/g, '<span class="cm">$1</span>')
        .replace(/(&quot;[^&]*&quot;|&#39;[^&]*&#39;)/g, '<span class="str">$1</span>')
        .replace(/\b(\d+\.?\d*)\b/g, '<span class="num">$1</span>')
  }
  if (['js', 'javascript', 'ts', 'bash', 'sh'].includes(lang)) {
    return code
        .replace(/\b(const|let|var|function|return|if|else|for|while|async|await|import|export|from|class|new|typeof|true|false|null|undefined)\b/g, '<span class="kw">$1</span>')
        .replace(/(\/\/[^\n]*)/g, '<span class="cm">$1</span>')
        .replace(/(#[^\n]*)/g, '<span class="cm">$1</span>')
        .replace(/(&quot;[^&]*&quot;|&#39;[^&]*&#39;)/g, '<span class="str">$1</span>')
        .replace(/\b(\d+\.?\d*)\b/g, '<span class="num">$1</span>')
  }
  return code
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }

// ─── Respostas de demo ────────────────────────────
function getDemoReply(text, model) {
  const tl = text.toLowerCase()
  if (tl.includes('fastapi') || tl.includes('python') || tl.includes('streaming')) {
    return `Aqui está um exemplo completo de streaming com **FastAPI** e **Ollama**:

\`\`\`python
from fastapi import FastAPI
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
import ollama

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/chat")
async def chat(body: dict):
    async def generate():
        stream = ollama.chat(
            model=body["model"],
            messages=body["messages"],
            stream=True
        )
        for chunk in stream:
            yield chunk["message"]["content"]

    return StreamingResponse(generate(), media_type="text/plain")
\`\`\`

Para rodar: \`uvicorn main:app --reload\`

O endpoint recebe \`{ model, messages }\` e devolve os tokens conforme são gerados pelo ${model}.`
  }
  if (tl.includes('llama') || tl.includes('mistral') || tl.includes('gemma') || tl.includes('compar')) {
    return `Comparando os principais modelos disponíveis no Ollama:

**llama3.2** — modelo mais recente da Meta, excelente para português, raciocínio e código. Recomendado para uso geral.

**mistral** — rápido e eficiente, ótima relação velocidade/qualidade. Ideal para máquinas com menos VRAM.

**gemma3** — da Google, muito bom para tarefas de texto e análise. Disponível em versões 2B, 9B e 27B.

Para baixar qualquer um deles:
\`\`\`bash
ollama pull llama3.2
ollama pull mistral
ollama pull gemma3
\`\`\`

Você está rodando com o modelo **${model}** agora.`
  }
  if (tl.includes('ollama')) {
    return `O **Ollama** é uma ferramenta que permite rodar modelos de linguagem (LLMs) localmente na sua máquina, sem depender de APIs pagas ou internet.

**Como funciona:**
- Baixa e gerencia modelos automaticamente
- Expõe uma API REST em \`localhost:11434\`
- Compatível com a API do OpenAI (drop-in replacement)

**Instalação:**
\`\`\`bash
# macOS / Linux
curl -fsSL https://ollama.com/install.sh | sh

# Baixar um modelo
ollama pull llama3.2

# Rodar no terminal
ollama run llama3.2
\`\`\`

Você pode chamar diretamente via Python com \`pip install ollama\` ou usar este frontend conectado ao seu backend FastAPI.`
  }
  return `Recebi sua mensagem usando o modelo **${model}** via Ollama.

Para conectar com o Ollama real, suba o backend FastAPI e descomente o bloco de fetch no \`sendMessage()\` dentro do App.vue.

Posso ajudar com mais alguma coisa?`
}
</script>

<template>
  <!-- ─── SIDEBAR ─────────────────────────────── -->
  <nav :class="['sidebar', { collapsed: !sidebarOpen }]">
    <div class="sidebar-top">
      <div class="logo">
        <div class="logo-dot"></div>
        ChatLocal
      </div>
      <div style="display:flex;gap:2px">
        <button class="icon-btn" title="Buscar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
        </button>
        <button class="icon-btn" title="Recolher sidebar" @click="sidebarOpen = false">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/></svg>
        </button>
      </div>
    </div>

    <button class="new-chat-btn" @click="newChat">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>
      Novo chat
    </button>

    <div class="section-label">Recentes</div>

    <div class="chat-list">
      <div
          v-for="chat in [...chats].reverse()"
          :key="chat.id"
          :class="['chat-item', { active: chat.id === currentChatId }]"
          @click="loadChat(chat.id)"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        <span>{{ chat.title }}</span>
      </div>
    </div>

    <div class="sidebar-footer">
      <div class="user-chip">
        <div class="avatar">L</div>
        <div class="user-info">
          <div class="user-name">leonardo</div>
          <div class="user-plan">Free · {{ currentModel }}</div>
        </div>
        <button class="icon-btn" style="margin-left:auto">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
      </div>
    </div>
  </nav>

  <!-- ─── MAIN ──────────────────────────────────── -->
  <main class="main">

    <!-- TOPBAR -->
    <div class="topbar">
      <button
          v-if="!sidebarOpen"
          class="icon-btn"
          title="Expandir sidebar"
          @click="sidebarOpen = true"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/></svg>
      </button>

      <select class="model-selector" v-model="currentModel">
        <option class="model-option" v-for="m in MODELS" :key="m" :value="m">● {{ m }}</option>
      </select>

      <button class="icon-btn" @click="changeScreen('tree')">
        <Tree/>
      </button>

      <div class="topbar-spacer"></div>

      <button class="icon-btn" title="Exportar">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
      </button>
    </div>

    <!-- MESSAGES -->
    <div class="messages" ref="messagesEl">

      <!-- Tela de boas-vindas -->
      <div v-if="!hasChat" class="welcome">
        <div class="welcome-icon">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        </div>
        <h2>Como posso ajudar?</h2>
        <p>Powered by Ollama · rodando localmente no seu computador</p>
        <div class="suggestion-grid">
          <div class="suggestion" @click="useSuggestion('Explique como funciona o Ollama e quais modelos posso usar')">
            <strong>Sobre o Ollama</strong>
            Quais modelos posso usar?
          </div>
          <div class="suggestion" @click="useSuggestion('Escreva um script Python com FastAPI que faz streaming de respostas do Ollama')">
            <strong>FastAPI + Ollama</strong>
            Exemplo de streaming com Python
          </div>
          <div class="suggestion" @click="useSuggestion('Quais são as diferenças entre llama3, mistral e gemma3?')">
            <strong>Comparar modelos</strong>
            llama3 vs mistral vs gemma3
          </div>
          <div class="suggestion" @click="useSuggestion('Como otimizar prompts para modelos locais de linguagem?')">
            <strong>Dicas de prompt</strong>
            Melhore suas respostas
          </div>
        </div>
      </div>

      <!-- Lista de mensagens -->
      <template v-else>
        <div
            v-for="(msg, i) in messages"
            :key="i"
            class="msg-wrapper"
        >
          <!-- Usuário -->
          <div v-if="msg.role === 'user'" class="msg-group">
            <div class="msg-user">
              <div class="bubble">{{ msg.content }}</div>
            </div>
          </div>

          <!-- Assistente -->
          <div v-else class="msg-group">
            <div class="msg-assistant">
              <div class="ai-avatar">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              </div>
              <div
                  class="msg-content"
                  @click="handleMsgClick"
                  v-html="renderMarkdown(msg.content) + (msg.streaming ? '<span class=\'cursor\'></span>' : '')"
              ></div>
            </div>
            <div v-if="!msg.streaming" class="msg-actions">
              <button class="action-btn" @click="copyText(msg.content, $event.target)">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
                Copiar
              </button>
              <button class="action-btn">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>
                Regenerar
              </button>
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- INPUT -->
    <div class="input-area">
      <div class="input-box">
        <textarea
            ref="inputEl"
            v-model="inputText"
            placeholder="Escreva uma mensagem..."
            rows="1"
            @keydown="handleKey"
            @input="autoResize"
        ></textarea>
        <div class="input-footer">
          <div class="input-left">
            <button class="icon-btn" title="Anexar arquivo">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
            </button>
          </div>
          <button
              class="send-btn"
              :disabled="isStreaming || !inputText.trim()"
              @click="sendMessage"
              title="Enviar (Enter)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>
          </button>
        </div>
      </div>
      <div class="input-hint">ChatLocal pode cometer erros. Verifique informações importantes.</div>
    </div>

  </main>
</template>

<style scoped>
/* ─── SIDEBAR ──────────────────────────────────── */
.sidebar {
  width: 260px;
  min-width: 260px;
  background: var(--bg2);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  height: 100vh;
  transition: width .25s ease, min-width .25s ease;
  overflow: hidden;
}
.sidebar.collapsed { width: 0; min-width: 0; border-right: none; }

.sidebar-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 14px;
  border-bottom: 1px solid var(--border);
  gap: 8px;
}

.logo {
  font-size: 15px;
  font-weight: 500;
  color: var(--text);
  letter-spacing: -0.3px;
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: 8px;
}
.logo-dot {
  width: 8px; height: 8px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 8px var(--accent);
  flex-shrink: 0;
}

.icon-btn {
  background: none;
  border: none;
  color: var(--muted);
  cursor: pointer;
  padding: 6px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background .15s, color .15s;
  flex-shrink: 0;
}
.icon-btn:hover { background: var(--bg4); color: var(--text); }

.new-chat-btn {
  margin: 12px 12px 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: var(--radius);
  border: 1px dashed var(--border2);
  background: none;
  color: var(--muted2);
  font-family: var(--font);
  font-size: 14px;
  cursor: pointer;
  transition: all .15s;
  white-space: nowrap;
}
.new-chat-btn:hover { border-color: var(--accent2); color: var(--accent2); background: var(--bg4); }

.section-label {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: .06em;
  text-transform: uppercase;
  color: var(--muted);
  padding: 12px 16px 6px;
  white-space: nowrap;
}

.chat-list { overflow-y: auto; flex: 1; padding: 0 8px; }

.chat-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 9px;
  cursor: pointer;
  transition: background .12s;
  margin-bottom: 2px;
  white-space: nowrap;
  overflow: hidden;
}
.chat-item:hover { background: var(--bg3); }
.chat-item.active { background: var(--bg4); }
.chat-item svg { flex-shrink: 0; color: var(--muted); }
.chat-item span {
  font-size: 14px;
  color: var(--muted2);
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}
.chat-item.active span { color: var(--text); }

.sidebar-footer {
  padding: 12px;
  border-top: 1px solid var(--border);
}
.user-chip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 9px;
  cursor: pointer;
  transition: background .12s;
}
.user-chip:hover { background: var(--bg3); }
.avatar {
  width: 28px; height: 28px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--accent), var(--green));
  display: flex; align-items: center; justify-content: center;
  font-size: 12px; font-weight: 500; color: #fff;
  flex-shrink: 0;
}
.user-info { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; }
.user-name { font-size: 14px; font-weight: 500; color: var(--text); }
.user-plan { font-size: 12px; color: var(--muted); }

/* ─── MAIN ───────────────────────────────────── */
.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100vh;
  min-width: 0;
}

/* ─── TOPBAR ─── */
.topbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
  flex-shrink: 0;
}
.model-selector {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--border2);
  background: var(--bg3);
  cursor: pointer;
  font-family: var(--font);
  font-size: 14px;
  color: var(--text);
  transition: border-color .15s;
  outline: none;
}
.model-selector:hover { border-color: var(--accent2); }

.model-option {
  background: var(--bg3);
}
.model-option:hover {
  background: var(--bg4);
}

.topbar-spacer { flex: 1; }

/* ─── MESSAGES ─── */
.messages {
  flex: 1;
  overflow-y: auto;
  padding: 32px 0;
  scroll-behavior: smooth;
}

.msg-wrapper {
  max-width: 780px;
  margin: 0 auto;
  padding: 0 24px;
  animation: fadeUp .2s ease both;
}
@keyframes fadeUp {
  from { opacity: 0; transform: translateY(6px); }
  to   { opacity: 1; transform: translateY(0); }
}

.msg-group { margin-bottom: 28px; }

.msg-user { display: flex; justify-content: flex-end; margin-bottom: 4px; }
.bubble {
  background: var(--bg5);
  border: 1px solid var(--border2);
  border-radius: 16px 16px 4px 16px;
  padding: 11px 16px;
  max-width: 72%;
  font-size: 15px;
  line-height: 1.6;
  white-space: pre-wrap;
}

.msg-assistant { display: flex; gap: 12px; margin-bottom: 4px; align-items: flex-start; }
.ai-avatar {
  width: 28px; height: 28px;
  border-radius: 8px;
  background: var(--gradient);
  display: flex; align-items: center; justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
}
.msg-content {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  line-height: 1.75;
  color: var(--text);
}
.msg-content :deep(p) { margin-bottom: 12px; }
.msg-content :deep(p:last-child) { margin-bottom: 0; }
.msg-content :deep(code) {
  font-family: var(--mono);
  font-size: 13px;
  background: var(--code-bg);
  border: 1px solid var(--border2);
  padding: 1px 6px;
  border-radius: 5px;
  color: var(--accent2);
}
.msg-content :deep(pre) {
  background: var(--code-bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  margin: 12px 0;
  overflow: hidden;
}
.msg-content :deep(.code-header) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  border-bottom: 1px solid var(--border);
  font-family: var(--mono);
  font-size: 12px;
  color: var(--muted2);
}
.msg-content :deep(.copy-btn) {
  background: none;
  border: none;
  color: var(--muted);
  cursor: pointer;
  font-family: var(--font);
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 5px;
  transition: background .12s, color .12s;
}
.msg-content :deep(.copy-btn:hover) { background: var(--bg4); color: var(--text); }
.msg-content :deep(pre code) {
  display: block;
  background: none;
  border: none;
  padding: 14px;
  font-size: 13px;
  color: var(--text);
  overflow-x: auto;
  line-height: 1.6;
}
.msg-content :deep(.cursor) {
  display: inline-block;
  width: 2px; height: 16px;
  background: var(--accent);
  border-radius: 2px;
  margin-left: 2px;
  vertical-align: middle;
  animation: blink .7s ease infinite;
}
@keyframes blink { 0%,100%{opacity:1} 50%{opacity:0} }

.msg-actions {
  display: flex;
  gap: 2px;
  padding-left: 40px;
  opacity: 0;
  transition: opacity .15s;
  margin-bottom: 4px;
}
.msg-group:hover .msg-actions { opacity: 1; }
.action-btn {
  background: none;
  border: none;
  color: var(--muted);
  cursor: pointer;
  padding: 4px 7px;
  border-radius: 6px;
  font-size: 12px;
  font-family: var(--font);
  display: flex;
  align-items: center;
  gap: 4px;
  transition: background .12s, color .12s;
}
.action-btn:hover { background: var(--bg3); color: var(--text); }

/* ─── WELCOME ─── */
.welcome {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  gap: 10px;
  padding: 40px;
  text-align: center;
}
.welcome-icon {
  width: 52px; height: 52px;
  border-radius: 16px;
  background: var(--gradient);
  display: flex; align-items: center; justify-content: center;
  margin-bottom: 8px;
}
.welcome h2 { font-size: 22px; font-weight: 400; letter-spacing: -0.3px; }
.welcome p  { font-size: 14px; color: var(--muted2); max-width: 380px; line-height: 1.6; }

.suggestion-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 16px;
  width: 100%;
  max-width: 460px;
}
.suggestion {
  background: var(--bg3);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 12px 14px;
  text-align: left;
  cursor: pointer;
  transition: border-color .15s, background .15s;
  font-size: 13px;
  color: var(--muted2);
  line-height: 1.45;
}
.suggestion strong { display: block; font-weight: 500; color: var(--text); font-size: 14px; margin-bottom: 3px; }
.suggestion:hover { border-color: var(--border2); background: var(--bg4); color: var(--text); }

/* ─── INPUT ─── */
.input-area {
  flex-shrink: 0;
  padding: 16px 24px 20px;
  background: var(--bg);
  border-top: 1px solid var(--border);
}
.input-box {
  max-width: 780px;
  margin: 0 auto;
  background: var(--bg3);
  border: 1px solid var(--border2);
  border-radius: 16px;
  transition: border-color .15s, box-shadow .15s;
  overflow: hidden;
}
.input-box:focus-within {
  border-color: var(--accent2);
  box-shadow: 0 0 0 3px rgba(123,108,255,.08);
}
textarea {
  width: 100%;
  background: none;
  border: none;
  outline: none;
  color: var(--text);
  font-family: var(--font);
  font-size: 15px;
  padding: 14px 16px 8px;
  resize: none;
  min-height: 52px;
  max-height: 200px;
  overflow-y: auto;
  line-height: 1.6;
}
textarea::placeholder { color: var(--muted); }
.input-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px 10px;
  gap: 8px;
}
.input-left { display: flex; align-items: center; gap: 4px; }
.send-btn {
  width: 34px; height: 34px;
  border-radius: 10px;
  border: none;
  background: var(--accent2);
  color: #fff;
  cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  transition: background .15s, transform .1s, opacity .15s;
  flex-shrink: 0;
}
.send-btn:hover:not(:disabled) { background: rgb(163, 177, 138); }
.send-btn:active:not(:disabled) { transform: scale(.94); }
.send-btn:disabled { opacity: .35; cursor: not-allowed; }
.input-hint {
  font-size: 12px;
  color: var(--muted);
  text-align: center;
  margin-top: 10px;
  max-width: 780px;
  margin-left: auto;
  margin-right: auto;
}
</style>