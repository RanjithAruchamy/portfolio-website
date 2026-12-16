# Ranjith Aruchamy — Portfolio & AI Recruiter Assistant

Interactive developer portfolio for **Ranjith Aruchamy** (Senior Backend Engineer — Java, Spring Boot, Microservices, AI-Augmented Engineering) with a grounded, streaming **AI Recruiter Assistant**.

- **Live Portfolio (GitHub Pages):** https://ranjitharuchamy.github.io/portfolio-website/portfolio.html
- **Serverless AI Proxy (Cloudflare Workers):** https://ranjith-portfolio-assistant.ranjitharuchamy.workers.dev

---

## Architecture

```text
Browser (GitHub Pages: portfolio.html + lazy assets/chat.js)
   │
   │  HTTPS (Origin-locked CORS, SSE streaming)
   ▼
Cloudflare Worker Proxy (worker/src/index.ts)
   ├── Security & Rate Limits (worker/src/security.ts)
   ├── Pre-flight Guardrails (worker/src/guardrails.ts)
   ├── System Prompt + Hard-Coded KB (worker/src/prompt.ts + knowledge.ts)
   ├── Multi-Provider Router (worker/src/providers.ts)
   │      1. Google Gemini (gemini-3.5-flash-lite -> gemini-3.8-flash)
   │      2. Groq (llama-3.3-70b-versatile -> qwen/qwen3-32b)
   │      3. Optional OpenRouter fallback
   └── Recruiter Lead Notification (worker/src/lead.ts -> Resend API)
```

### Key Design Highlights
- **Strict Grounding & Honest JD Fit:** Answers exclusively from `worker/src/knowledge.ts`. Job descriptions return a balanced 4-part scorecard (*Strong Matches*, *Partial Matches / Ramp-Up Areas*, *Genuine Gaps*, *Verdict & Next Step*).
- **Zero Client-Side Secrets:** All LLM & email API keys live exclusively in Cloudflare Worker Secrets (`wrangler secret put`).
- **Multi-Provider Failover:** Automatically fails over on HTTP `429`, `5xx`, empty streams, or timeouts (`8s`), and strips `<think>...</think>` blocks from reasoning models.
- **Fast Initial Load:** `assets/chat.css` and `assets/chat.js` are lazy-loaded only when the visitor interacts with the launcher or welcome intro.
- **Accessibility & Motion:** Full keyboard navigation, focus trap in the chat drawer, `aria-live` updates, Dark/Light theme toggle, and `prefers-reduced-motion` support.

---

## Project Structure

```text
portfolio-website/
├── portfolio.html             # Main static portfolio + theme toggle + lazy chat launcher
├── resume.pdf                 # Downloadable resume
├── files/                     # Awards, testimonials, and review screenshots
├── assets/
│   ├── animations.css         # Light/dark theme tokens, hero entrance, card micro-interactions
│   ├── animations.js          # Theme persistence, staggered reveals, animated metric counters
│   ├── chat.css               # Chat drawer, mobile bottom sheet, lead form styles
│   └── chat.js                # Lazy-loaded SSE chat client, safe DOM markdown, transcript export
├── worker/
│   ├── src/
│   │   ├── index.ts           # /health, /api/chat, /api/lead router
│   │   ├── knowledge.ts       # Hard-coded structured candidate knowledge base
│   │   ├── prompt.ts          # Grounded system prompt + privacy & JD-fit rules
│   │   ├── guardrails.ts      # Prompt-injection & off-topic pre-filter
│   │   ├── providers.ts       # Multi-provider failover + <think> stream sanitizer
│   │   ├── security.ts        # CORS origin lock, IP rate limiter, payload validation
│   │   ├── lead.ts            # Recruiter lead validation + Resend email sender
│   │   └── types.ts           # Shared Env and config types
│   ├── test/                  # Node unit, failover, lead, and 20-case guardrail tests
│   ├── wrangler.toml          # Public Worker config (models, origins, limits — NO secrets)
│   └── .dev.vars.example      # Local dev secrets template
├── .env.example
└── .gitignore
```

---

## Local Development

### 1. Configure Local Worker Secrets
```bash
cd worker
npm install
cp .dev.vars.example .dev.vars
```
Fill in `GEMINI_API_KEY`, `GROQ_API_KEY`, and optionally `OPENROUTER_API_KEY` / `RESEND_API_KEY` inside `worker/.dev.vars` (gitignored; never commit).

### 2. Run the Worker & Static Site
Terminal 1 (Worker on `http://127.0.0.1:8787`):
```bash
cd worker
npm run dev
```

Terminal 2 (Portfolio frontend on `http://localhost:8080`):
```bash
python3 -m http.server 8080
```
Open http://localhost:8080/portfolio.html. On `localhost`/`127.0.0.1`, `assets/chat.js` automatically points to `http://127.0.0.1:8787`.

### 3. Run Tests & Typecheck
```bash
cd worker
npm run typecheck
npm run test:proxy
npm run test:guardrails

# Optional: run all 20 recruiter & adversarial cases against live keys in .dev.vars
LIVE_EVAL=1 npm run test:guardrails
```

---

## Updating the Knowledge Base

1. Edit `worker/src/knowledge.ts` (projects, skills, availability, notice period, or contact details).
2. Verify types and tests:
   ```bash
   cd worker && npm run typecheck && npm run test:guardrails
   ```
3. Redeploy the Worker:
   ```bash
   cd worker && npm run deploy
   ```

---

## Secrets Handling & Production Deployment

Never store API keys in `wrangler.toml`, `assets/`, or `portfolio.html`. Always use Wrangler secrets:

```bash
cd worker
npx wrangler login
npm run deploy

npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put OPENROUTER_API_KEY      # optional
npx wrangler secret put RESEND_API_KEY          # optional (for Leave Contact emails)
npx wrangler secret put CONTACT_RECIPIENT_EMAIL # optional (defaults to ranjith191098@gmail.com)
```

Verify production health:
```bash
curl https://ranjith-portfolio-assistant.ranjitharuchamy.workers.dev/health
```

### Adding a Custom Domain Later
1. Add your new origin (comma-separated, no trailing slash) to `ALLOWED_ORIGINS` in `worker/wrangler.toml`:
   ```toml
   ALLOWED_ORIGINS = "https://ranjitharuchamy.github.io,https://yourdomain.com"
   ```
2. Redeploy the Worker (`cd worker && npm run deploy`).
