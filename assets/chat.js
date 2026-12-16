/**
 * Lazy-loaded interactive Recruiter Assistant chat widget.
 * Communicates with the Cloudflare Worker proxy via POST /api/chat (SSE streaming).
 */
(() => {
  if (window.RanjithAssistant) return;

  const DEFAULT_PROD_API_BASE = 'https://ranjith-portfolio-assistant.ranjitharuchamy.workers.dev';
  const MAX_INPUT_CHARS = 2500;
  const MAX_SESSION_TURNS = 20;

  const SUGGESTION_CHIPS = [
    "Summarize Ranjith's experience",
    'Is he a fit for a Senior Java role?',
    'Tell me about the Finvi project',
    'What are his AI engineering skills?',
  ];

  const CONTACT = {
    resumeUrl: 'resume.pdf',
    email: 'mailto:ranjith191098@gmail.com',
    linkedin: 'https://www.linkedin.com/in/ranjith-aruchamy/',
    phone: 'tel:+919092111417',
  };

  function resolveApiBase() {
    const custom = window.RA_ASSISTANT_CONFIG && window.RA_ASSISTANT_CONFIG.apiBaseUrl;
    if (custom) return custom.replace(/\/+$/, '');
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || window.location.protocol === 'file:') {
      return 'http://127.0.0.1:8787';
    }
    return DEFAULT_PROD_API_BASE;
  }

  const state = {
    isOpen: false,
    isStreaming: false,
    userTurns: 0,
    messages: [], // { role: 'user' | 'assistant', content: string, meta?: string }
  };

  // ── Safe DOM Markdown Renderer (XSS-safe: zero innerHTML on LLM text) ──
  function appendInlineTokens(parent, text) {
    const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)]+|ranjith191098@gmail\.com)/g;
    let lastIndex = 0;
    let match;

    while ((match = tokenRe.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      }
      const token = match[0];
      if (token.startsWith('**') && token.endsWith('**')) {
        const strong = document.createElement('strong');
        strong.textContent = token.slice(2, -2);
        parent.appendChild(strong);
      } else if (token.startsWith('`') && token.endsWith('`')) {
        const code = document.createElement('code');
        code.textContent = token.slice(1, -1);
        parent.appendChild(code);
      } else if (token === 'ranjith191098@gmail.com') {
        const a = document.createElement('a');
        a.href = CONTACT.email;
        a.textContent = token;
        parent.appendChild(a);
      } else {
        const cleanUrl = token.replace(/[.,;!?]+$/, '');
        const trailing = token.slice(cleanUrl.length);
        const a = document.createElement('a');
        a.href = cleanUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = cleanUrl;
        parent.appendChild(a);
        if (trailing) parent.appendChild(document.createTextNode(trailing));
      }
      lastIndex = tokenRe.lastIndex;
    }

    if (lastIndex < text.length) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex)));
    }
  }

  function renderMarkdownSafe(container, rawText) {
    container.textContent = '';
    const lines = rawText.split(/\r?\n/);
    let currentList = null;
    let paragraphLines = [];

    const flushParagraph = () => {
      if (paragraphLines.length === 0) return;
      const p = document.createElement('p');
      appendInlineTokens(p, paragraphLines.join(' '));
      container.appendChild(p);
      paragraphLines = [];
    };

    const flushList = () => {
      if (!currentList) return;
      container.appendChild(currentList);
      currentList = null;
    };

    for (const line of lines) {
      const trimmed = line.trim();
      const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
      if (!trimmed) {
        flushParagraph();
        flushList();
      } else if (bulletMatch) {
        flushParagraph();
        if (!currentList) currentList = document.createElement('ul');
        const li = document.createElement('li');
        appendInlineTokens(li, bulletMatch[1]);
        currentList.appendChild(li);
      } else {
        flushList();
        paragraphLines.push(trimmed);
      }
    }
    flushParagraph();
    flushList();
  }

  // ── SVG Icon Helper ──
  function svgEl(pathD, extraAttrs = '') {
    return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extraAttrs}>${pathD}</svg>`;
  }

  // ── Build Drawer DOM ──
  const drawer = document.createElement('aside');
  drawer.id = 'ra-chat-drawer';
  drawer.className = 'ra-chat-drawer';
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-label', "Ranjith's AI Recruiter Assistant");
  drawer.setAttribute('aria-hidden', 'true');

  drawer.innerHTML = `
    <div class="ra-chat-header">
      <div class="ra-chat-identity">
        <div class="ra-chat-avatar" aria-hidden="true">
          RA
          <span class="ra-chat-status-dot"></span>
        </div>
        <div class="ra-chat-title-wrap">
          <div class="ra-chat-title">Ranjith's AI Assistant</div>
          <div class="ra-chat-subtitle" id="ra-chat-subtitle">Grounded in verified portfolio &amp; resume</div>
        </div>
      </div>
      <div class="ra-chat-actions">
        <button type="button" class="ra-icon-btn" id="ra-export-btn" title="Download transcript (.md)" aria-label="Download chat transcript">
          ${svgEl('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>')}
        </button>
        <button type="button" class="ra-icon-btn" id="ra-clear-btn" title="New conversation" aria-label="Clear conversation">
          ${svgEl('<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>')}
        </button>
        <button type="button" class="ra-icon-btn" id="ra-close-btn" title="Close (Esc)" aria-label="Close chat">
          ${svgEl('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>')}
        </button>
      </div>
    </div>

    <div class="ra-quick-strip" aria-label="Quick contact actions">
      <a class="ra-quick-pill" href="${CONTACT.resumeUrl}" target="_blank" rel="noopener">Resume</a>
      <a class="ra-quick-pill" href="${CONTACT.email}">Email</a>
      <a class="ra-quick-pill" href="${CONTACT.linkedin}" target="_blank" rel="noopener">LinkedIn</a>
      <a class="ra-quick-pill" href="${CONTACT.phone}">Call</a>
      <button type="button" class="ra-quick-pill ra-quick-pill--cta" id="ra-lead-toggle" aria-expanded="false">Leave Contact</button>
    </div>

    <div class="ra-chat-messages" id="ra-chat-messages" aria-live="polite" aria-atomic="false"></div>
    <div id="ra-sr-status" class="ra-sr-only" aria-live="polite"></div>

    <form class="ra-lead-panel" id="ra-lead-panel" hidden>
      <div class="ra-lead-head">
        <h3>Leave Your Details for Ranjith</h3>
        <button type="button" class="ra-lead-back" id="ra-lead-back">← Back to chat</button>
      </div>
      <p class="ra-lead-desc">Share your contact info and role summary — Ranjith receives an instant email notification and will reply directly.</p>
      <div class="ra-lead-field">
        <label for="ra-lead-name">Your Name *</label>
        <input id="ra-lead-name" name="name" type="text" required minlength="2" maxlength="100" placeholder="Sarah Chen" />
      </div>
      <div class="ra-lead-field">
        <label for="ra-lead-email">Work Email *</label>
        <input id="ra-lead-email" name="email" type="email" required maxlength="150" placeholder="sarah@company.com" />
      </div>
      <div class="ra-lead-field">
        <label for="ra-lead-company">Company</label>
        <input id="ra-lead-company" name="company" type="text" maxlength="120" placeholder="Optional" />
      </div>
      <div class="ra-lead-field">
        <label for="ra-lead-role">Role / Location</label>
        <input id="ra-lead-role" name="role" type="text" maxlength="150" placeholder="Senior Backend Engineer · Bangalore / Remote" />
      </div>
      <div class="ra-lead-field">
        <label for="ra-lead-message">Message / JD Notes *</label>
        <textarea id="ra-lead-message" name="message" rows="3" required minlength="5" maxlength="1500" placeholder="Brief note about the opening or interview timeline..."></textarea>
      </div>
      <input type="text" name="website" tabindex="-1" autocomplete="off" class="ra-lead-honeypot" aria-hidden="true" />
      <div id="ra-lead-status" class="ra-lead-status" hidden></div>
      <button type="submit" class="ra-lead-submit" id="ra-lead-submit">Send to Ranjith</button>
    </form>

    <form class="ra-chat-composer" id="ra-chat-form">
      <div class="ra-input-row">
        <textarea
          id="ra-chat-input"
          class="ra-textarea"
          rows="1"
          maxlength="${MAX_INPUT_CHARS}"
          placeholder="Ask about experience or paste a job description..."
          aria-label="Message Ranjith's AI Assistant"
        ></textarea>
        <button type="submit" class="ra-send-btn" id="ra-send-btn" aria-label="Send message">
          ${svgEl('<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>')}
        </button>
      </div>
      <div class="ra-composer-foot">
        <span id="ra-session-counter">0 / ${MAX_SESSION_TURNS} messages</span>
        <span id="ra-char-counter">0 / ${MAX_INPUT_CHARS}</span>
      </div>
    </form>
  `;

  document.body.appendChild(drawer);

  const messagesEl = drawer.querySelector('#ra-chat-messages');
  const formEl = drawer.querySelector('#ra-chat-form');
  const inputEl = drawer.querySelector('#ra-chat-input');
  const sendBtn = drawer.querySelector('#ra-send-btn');
  const closeBtn = drawer.querySelector('#ra-close-btn');
  const clearBtn = drawer.querySelector('#ra-clear-btn');
  const exportBtn = drawer.querySelector('#ra-export-btn');
  const sessionCounterEl = drawer.querySelector('#ra-session-counter');
  const charCounterEl = drawer.querySelector('#ra-char-counter');
  const subtitleEl = drawer.querySelector('#ra-chat-subtitle');
  const srStatusEl = drawer.querySelector('#ra-sr-status');
  const leadToggleBtn = drawer.querySelector('#ra-lead-toggle');
  const leadPanelEl = drawer.querySelector('#ra-lead-panel');
  const leadBackBtn = drawer.querySelector('#ra-lead-back');
  const leadStatusEl = drawer.querySelector('#ra-lead-status');
  const leadSubmitBtn = drawer.querySelector('#ra-lead-submit');

  function toggleLeadPanel(show) {
    const openLead = typeof show === 'boolean' ? show : leadPanelEl.hidden;
    leadPanelEl.hidden = !openLead;
    messagesEl.hidden = openLead;
    formEl.hidden = openLead;
    leadToggleBtn.classList.toggle('active', openLead);
    leadToggleBtn.setAttribute('aria-expanded', String(openLead));
    if (openLead) {
      leadStatusEl.hidden = true;
      leadPanelEl.scrollTop = 0;
      setTimeout(() => drawer.querySelector('#ra-lead-name')?.focus(), 50);
    } else {
      setTimeout(() => inputEl.focus(), 50);
    }
  }

  function announceStatus(msg) {
    if (!srStatusEl) return;
    srStatusEl.textContent = '';
    requestAnimationFrame(() => {
      srStatusEl.textContent = msg;
    });
  }

  function scrollToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function updateCounters() {
    sessionCounterEl.textContent = `${state.userTurns} / ${MAX_SESSION_TURNS} messages`;
    charCounterEl.textContent = `${inputEl.value.length} / ${MAX_INPUT_CHARS}`;
    const limitReached = state.userTurns >= MAX_SESSION_TURNS;
    sendBtn.disabled = state.isStreaming || limitReached || !inputEl.value.trim();
  }

  function appendFallbackCard(bubbleEl, retryOptions) {
    const card = document.createElement('div');
    card.className = 'ra-fallback-card';

    if (retryOptions && retryOptions.promptText) {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'ra-retry-btn';
      retryBtn.textContent = 'Retry';
      retryBtn.addEventListener('click', () => {
        if (state.isStreaming) return;
        if (retryOptions.userWrapper) retryOptions.userWrapper.remove();
        if (retryOptions.assistantWrapper) retryOptions.assistantWrapper.remove();
        sendUserMessage(retryOptions.promptText);
      });
      card.appendChild(retryBtn);
    }

    const links = [
      { label: 'Download Resume', href: CONTACT.resumeUrl, external: true },
      { label: 'Email Ranjith', href: CONTACT.email, external: false },
      { label: 'LinkedIn', href: CONTACT.linkedin, external: true },
      { label: 'Call +91-9092111417', href: CONTACT.phone, external: false },
    ];
    for (const item of links) {
      const a = document.createElement('a');
      a.href = item.href;
      a.textContent = item.label;
      if (item.external) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      card.appendChild(a);
    }
    bubbleEl.appendChild(card);
  }

  function addMessageNode(role, content, options = {}) {
    const wrapper = document.createElement('div');
    wrapper.className = `ra-msg ${role}`;

    const bubble = document.createElement('div');
    bubble.className = 'ra-msg-bubble';

    if (options.typing) {
      const typing = document.createElement('div');
      typing.className = 'ra-typing';
      typing.setAttribute('aria-label', 'Assistant is typing');
      typing.innerHTML = '<span></span><span></span><span></span>';
      bubble.appendChild(typing);
    } else if (role === 'user') {
      bubble.textContent = content;
    } else {
      renderMarkdownSafe(bubble, content);
      if (options.showFallbackLinks) {
        appendFallbackCard(bubble);
      }
    }

    wrapper.appendChild(bubble);

    if (options.meta) {
      const meta = document.createElement('div');
      meta.className = 'ra-msg-meta';
      meta.textContent = options.meta;
      wrapper.appendChild(meta);
    }

    messagesEl.appendChild(wrapper);
    scrollToBottom();
    return { wrapper, bubble };
  }

  function renderWelcomeState() {
    messagesEl.textContent = '';
    addMessageNode(
      'assistant',
      "Hey! I'm **Ranjith's AI Assistant**. Ask me about his 7+ years in backend engineering (Finvi, Airbnb, Citrix), his AI/MCP workflows, or **paste a job description** for an honest fit assessment."
    );

    const chipsWrap = document.createElement('div');
    chipsWrap.className = 'ra-chips';
    chipsWrap.id = 'ra-suggestion-chips';
    for (const promptText of SUGGESTION_CHIPS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ra-chip';
      btn.textContent = promptText;
      btn.addEventListener('click', () => {
        sendUserMessage(promptText);
      });
      chipsWrap.appendChild(btn);
    }
    messagesEl.appendChild(chipsWrap);
    scrollToBottom();
  }

  function removeChips() {
    const existing = messagesEl.querySelector('#ra-suggestion-chips');
    if (existing) existing.remove();
  }

  async function sendUserMessage(rawText) {
    const text = rawText.trim();
    if (!text || state.isStreaming || state.userTurns >= MAX_SESSION_TURNS) return;

    removeChips();
    state.userTurns += 1;
    const requestMessages = [...state.messages, { role: 'user', content: text }];
    const userNode = addMessageNode('user', text);

    inputEl.value = '';
    inputEl.style.height = 'auto';
    state.isStreaming = true;
    updateCounters();
    announceStatus('Sending message to assistant');

    const { wrapper, bubble } = addMessageNode('assistant', '', { typing: true });
    let accumulated = '';
    let providerMeta = '';
    const controller = new AbortController();
    const requestTimeout = setTimeout(() => controller.abort('CLIENT_TIMEOUT'), 25000);

    try {
      const response = await fetch(`${resolveApiBase()}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: requestMessages }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        let errMessage =
          'The AI assistant is temporarily unavailable. You can reach Ranjith directly below:';
        try {
          const errJson = await response.json();
          if (errJson && errJson.message) errMessage = errJson.message;
        } catch {
          // ignore parse failure
        }
        state.userTurns = Math.max(0, state.userTurns - 1);
        renderMarkdownSafe(bubble, errMessage);
        appendFallbackCard(bubble, {
          promptText: text,
          userWrapper: userNode.wrapper,
          assistantWrapper: wrapper,
        });
        announceStatus(errMessage);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = '';
      let currentEvent = 'message';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        clearTimeout(requestTimeout);
        sseBuffer += decoder.decode(value, { stream: true });

        let nlIdx;
        while ((nlIdx = sseBuffer.indexOf('\n')) !== -1) {
          const line = sseBuffer.slice(0, nlIdx).replace(/\r$/, '');
          sseBuffer = sseBuffer.slice(nlIdx + 1);

          if (!line) {
            currentEvent = 'message';
            continue;
          }
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
            continue;
          }
          if (!line.startsWith('data:')) continue;

          const dataStr = line.slice(5).trim();
          try {
            const payload = JSON.parse(dataStr);
            if (currentEvent === 'meta' && payload.provider) {
              providerMeta =
                payload.provider === 'guardrail'
                  ? 'Policy guard'
                  : `via ${payload.provider}`;
              subtitleEl.textContent =
                payload.provider === 'guardrail'
                  ? 'Grounded in verified portfolio & resume'
                  : `Active model: ${payload.model || payload.provider}`;
            } else if (currentEvent === 'token' && typeof payload.text === 'string') {
              accumulated += payload.text;
              renderMarkdownSafe(bubble, accumulated);
              scrollToBottom();
            } else if (currentEvent === 'error') {
              throw new Error(payload.message || 'Stream error');
            }
          } catch (parseErr) {
            if (currentEvent === 'error') throw parseErr;
          }
        }
      }

      if (!accumulated.trim()) {
        state.userTurns = Math.max(0, state.userTurns - 1);
        renderMarkdownSafe(
          bubble,
          'No response was received. Please try again or reach out to Ranjith directly below.'
        );
        appendFallbackCard(bubble, {
          promptText: text,
          userWrapper: userNode.wrapper,
          assistantWrapper: wrapper,
        });
        announceStatus('No response received from assistant');
      } else {
        state.messages = [...requestMessages, { role: 'assistant', content: accumulated }];
        if (providerMeta) {
          const metaEl = document.createElement('div');
          metaEl.className = 'ra-msg-meta';
          metaEl.textContent = providerMeta;
          wrapper.appendChild(metaEl);
        }
        announceStatus('Assistant replied');
      }
    } catch {
      state.userTurns = Math.max(0, state.userTurns - 1);
      renderMarkdownSafe(
        bubble,
        'Unable to reach the assistant right now. You can contact Ranjith directly using the links below:'
      );
      appendFallbackCard(bubble, {
        promptText: text,
        userWrapper: userNode.wrapper,
        assistantWrapper: wrapper,
      });
      announceStatus('Unable to reach assistant');
    } finally {
      clearTimeout(requestTimeout);
      state.isStreaming = false;
      if (state.userTurns >= MAX_SESSION_TURNS) {
        addMessageNode(
          'assistant',
          'Session limit reached (20 messages). Click **New conversation** in the top bar to start fresh, or contact Ranjith directly below.',
          { showFallbackLinks: true }
        );
      }
      updateCounters();
      scrollToBottom();
    }
  }

  function downloadTranscript() {
    if (state.messages.length === 0) return;
    const lines = [
      '# Ranjith Aruchamy — Recruiter Assistant Transcript',
      `Exported: ${new Date().toISOString()}`,
      '',
    ];
    for (const msg of state.messages) {
      lines.push(`## ${msg.role === 'user' ? 'Recruiter / Visitor' : 'AI Assistant'}`);
      lines.push(msg.content);
      lines.push('');
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ranjith-aruchamy-chat-transcript.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function getFocusableInDrawer() {
    return [...drawer.querySelectorAll('a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled])')].filter(
      (el) => el.offsetParent !== null
    );
  }

  function openDrawer() {
    state.isOpen = true;
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    if (window.innerWidth <= 640) {
      document.body.style.overflow = 'hidden';
    }
    const launcher = document.getElementById('ra-chat-launcher');
    if (launcher) launcher.setAttribute('aria-expanded', 'true');
    setTimeout(() => inputEl.focus(), 80);
  }

  function closeDrawer() {
    state.isOpen = false;
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    const launcher = document.getElementById('ra-chat-launcher');
    if (launcher) {
      launcher.setAttribute('aria-expanded', 'false');
      launcher.focus();
    }
  }

  function toggleDrawer() {
    if (state.isOpen) closeDrawer();
    else openDrawer();
  }

  // Event wiring
  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    sendUserMessage(inputEl.value);
  });

  inputEl.addEventListener('input', () => {
    inputEl.style.height = 'auto';
    inputEl.style.height = `${Math.min(inputEl.scrollHeight, 110)}px`;
    updateCounters();
  });

  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendUserMessage(inputEl.value);
    }
  });

  closeBtn.addEventListener('click', closeDrawer);
  clearBtn.addEventListener('click', () => {
    if (state.isStreaming) return;
    state.messages = [];
    state.userTurns = 0;
    subtitleEl.textContent = 'Grounded in verified portfolio & resume';
    renderWelcomeState();
    updateCounters();
    inputEl.focus();
  });
  exportBtn.addEventListener('click', downloadTranscript);

  if (leadToggleBtn && leadPanelEl) {
    leadToggleBtn.addEventListener('click', () => toggleLeadPanel());
    leadBackBtn.addEventListener('click', () => toggleLeadPanel(false));

    leadPanelEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(leadPanelEl);
      const payload = {
        name: String(formData.get('name') || ''),
        email: String(formData.get('email') || ''),
        company: String(formData.get('company') || ''),
        role: String(formData.get('role') || ''),
        message: String(formData.get('message') || ''),
        website: String(formData.get('website') || ''),
      };

      leadSubmitBtn.disabled = true;
      leadSubmitBtn.textContent = 'Sending...';
      leadStatusEl.hidden = true;

      try {
        const res = await fetch(`${resolveApiBase()}/api/lead`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          leadStatusEl.className = 'ra-lead-status err';
          leadStatusEl.textContent =
            data.message ||
            'Unable to send right now. Please email ranjith191098@gmail.com directly.';
          leadStatusEl.hidden = false;
          return;
        }

        leadStatusEl.className = 'ra-lead-status ok';
        leadStatusEl.textContent =
          data.message || "Sent! Ranjith will follow up with you directly.";
        leadStatusEl.hidden = false;
        leadPanelEl.reset();
        announceStatus('Your contact details were sent to Ranjith.');
      } catch {
        leadStatusEl.className = 'ra-lead-status err';
        leadStatusEl.textContent =
          'Network error. Please email ranjith191098@gmail.com or reach out on LinkedIn.';
        leadStatusEl.hidden = false;
      } finally {
        leadSubmitBtn.disabled = false;
        leadSubmitBtn.textContent = 'Send to Ranjith';
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (!state.isOpen) return;
    if (e.key === 'Escape') {
      closeDrawer();
      return;
    }
    if (e.key === 'Tab') {
      const focusables = getFocusableInDrawer();
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  renderWelcomeState();
  updateCounters();

  window.RanjithAssistant = {
    open: openDrawer,
    close: closeDrawer,
    toggle: toggleDrawer,
  };
})();
