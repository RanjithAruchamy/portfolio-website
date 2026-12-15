/**
 * Cloudflare Worker entry point for Ranjith's Portfolio AI Recruiter Assistant.
 * Full chat proxy, multi-provider failover, CORS, and rate limiting will be implemented in Milestone 3.
 */

export interface Env {
  ALLOWED_ORIGINS: string;
  DEV_MODE: string;
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  RESEND_API_KEY?: string;
  CONTACT_RECIPIENT_EMAIL?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return Response.json({
        ok: true,
        service: 'ranjith-portfolio-assistant',
        devMode: env.DEV_MODE === 'true',
      });
    }

    return Response.json(
      { error: 'Not implemented yet (Milestone 1 scaffold).' },
      { status: 501 }
    );
  },
};
