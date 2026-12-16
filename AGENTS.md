---
description: Workspace invariants for Ranjith Aruchamy's portfolio site, AI Recruiter Assistant UI, and Cloudflare Worker proxy.
---

# Portfolio & AI Recruiter Assistant Rules

## Frontend & UI Invariants
- **Preserve Design Language:** Keep the existing minimalist `#0a0b0f` / `#4f8ef7` / `#2dd4a0` (`Inter` + `JetBrains Mono`) aesthetic and Dark-first default (`[data-theme="light"]` optional).
- **Lazy-Load Chat Assets:** Keep `assets/chat.css` and `assets/chat.js` lazy-loaded on interaction from `portfolio.html`; do not add blocking chat scripts to `<head>`.
- **Cache-Busting:** Whenever `assets/animations.css`, `assets/animations.js`, `assets/chat.css`, or `assets/chat.js` are modified, bump the `?v=` query parameter in `portfolio.html`.
- **CSS `[hidden]` Safety:** Any flex or grid container toggled with the HTML `hidden` attribute (e.g., `.ra-chat-messages`, `.ra-lead-panel`) must include `[hidden] { display: none !important; }`.
- **XSS-Safe Rendering:** Never pass LLM output or user input to `innerHTML`; render text via `document.createElement` and `textContent` (`renderMarkdownSafe`).
- **Accessibility & Motion:** Keep keyboard focus traps, `aria-live` updates, and `@media (prefers-reduced-motion: reduce)` parity across all animations.

## Backend, Security & Guardrail Invariants
- **Never Commit Secrets:** Never place API keys in `portfolio.html`, `assets/`, `worker/wrangler.toml`, or tracked files. Production secrets live only in Cloudflare Worker Secrets (`wrangler secret put`).
- **Keep `DEV_MODE = "false"` in `wrangler.toml`:** Never bulk-upload `worker/.dev.vars` to production secrets (it contains `DEV_MODE="true"`).
- **Strict Grounding & Zero Off-Topic Answers:** Answer exclusively from `worker/src/knowledge.ts`. Never answer unrelated math, trivia, or coding requests—not even briefly before redirecting.
- **Privacy & Logistics Truths:**
  - Never reveal CTC/salary figures, street address, family/personal details, IDs/visa status, or NDA client internals.
  - Notice period: `60 days` official, `45 days` minimum (never less than 45 days).
  - Employer continuity: Started at **ATMECS Technologies** (May 2019), acquired by **Sutherland Digital Global Pvt Ltd** (2025) — same organization throughout.
  - Phone (`+91-9092111417`) is shared only for job-contact inquiries or missing-info handoffs.
