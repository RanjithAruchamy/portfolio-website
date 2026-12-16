---
name: deploy-portfolio-worker
description: >-
  Use when deploying the Cloudflare Worker proxy, rotating API secrets, adding a custom
  domain to CORS ALLOWED_ORIGINS, or publishing frontend asset updates to GitHub Pages.
---

# Deploy Portfolio Worker & Frontend

## 1. Deploy Cloudflare Worker
Run commands from inside `worker/` (or pass `-c worker/wrangler.toml`):

```bash
cd worker
npm run typecheck
npm run deploy
```

> **Note:** If registering a brand-new `*.workers.dev` subdomain fails in the CLI, register it once in the Cloudflare Dashboard (*Workers & Pages → Overview*) and re-run `npm run deploy`.

## 2. Set or Rotate Production Secrets
Push secrets individually—**never** bulk-upload `.dev.vars` so `DEV_MODE="true"` is not copied to production:

```bash
cd worker
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put OPENROUTER_API_KEY      # optional
npx wrangler secret put RESEND_API_KEY          # optional lead emails
npx wrangler secret put CONTACT_RECIPIENT_EMAIL # optional
```

Verify live status (booleans only, `devMode: false`):
```bash
curl https://ranjith-portfolio-assistant.ranjitharuchamy.workers.dev/health
```

## 3. Add a Custom Domain (Later)
1. Update `ALLOWED_ORIGINS` in `worker/wrangler.toml` (comma-separated, no trailing slash):
   `ALLOWED_ORIGINS = "https://ranjitharuchamy.github.io,https://yourdomain.com"`
2. Redeploy the Worker (`cd worker && npm run deploy`).

## 4. Publish Frontend Updates (GitHub Pages)
1. If `assets/chat.js` Worker URL changed, verify `DEFAULT_PROD_API_BASE` in `assets/chat.js`.
2. Bump `?v=` query parameters on `assets/*.css` and `assets/*.js` in `portfolio.html`.
3. Validate JS syntax (`node --check assets/chat.js && node --check assets/animations.js`) before committing and pushing to `main`.
