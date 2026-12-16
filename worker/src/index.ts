/**
 * Cloudflare Worker entry point for Ranjith's Portfolio AI Recruiter Assistant.
 * Endpoints:
 *   - GET  /health    -> service & provider availability status
 *   - POST /api/chat  -> grounded, rate-limited, streaming multi-provider chat
 *   - POST /api/lead  -> recruiter contact capture (implemented in Milestone 9)
 */

import { createGuardrailSseStream, screenUserInput } from './guardrails.ts';
import { sendLeadNotification, validateLeadPayload } from './lead.ts';
import { streamChatWithFailover } from './providers.ts';
import { buildSystemPrompt } from './prompt.ts';
import {
  buildCorsHeaders,
  enforceRateLimit,
  getClientIp,
  isOriginAllowed,
  validateChatPayload,
} from './security.ts';
import { loadRuntimeConfig, type Env } from './types.ts';

function jsonWithCors(
  body: unknown,
  status: number,
  corsHeaders: Record<string, string>,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders,
      ...extraHeaders,
    },
  });
}

export async function handleRequest(
  request: Request,
  env: Env,
  fetchImpl: typeof fetch = fetch
): Promise<Response> {
  const url = new URL(request.url);
  const config = loadRuntimeConfig(env);
  const origin = request.headers.get('Origin');
  const corsHeaders = buildCorsHeaders(origin, config);

  if (request.method === 'OPTIONS') {
    if (!isOriginAllowed(origin, config)) {
      return jsonWithCors({ error: 'ORIGIN_NOT_ALLOWED' }, 403, corsHeaders);
    }
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (request.method === 'GET' && url.pathname === '/health') {
    return jsonWithCors(
      {
        ok: true,
        service: 'ranjith-portfolio-assistant',
        devMode: config.devMode,
        providersConfigured: {
          gemini: Boolean(env.GEMINI_API_KEY),
          groq: Boolean(env.GROQ_API_KEY),
          openrouter: Boolean(env.OPENROUTER_API_KEY),
          resend: Boolean(env.RESEND_API_KEY),
        },
      },
      200,
      corsHeaders
    );
  }

  // Enforce Origin allowlist on all API endpoints.
  if (!isOriginAllowed(origin, config)) {
    return jsonWithCors(
      {
        error: 'ORIGIN_NOT_ALLOWED',
        message: 'Requests are only accepted from authorized portfolio origins.',
      },
      403,
      corsHeaders
    );
  }

  if (request.method === 'POST' && url.pathname === '/api/chat') {
    const clientIp = getClientIp(request);
    const rate = await enforceRateLimit(env, config, 'chat', clientIp);
    if (!rate.allowed) {
      return jsonWithCors(
        {
          error: 'RATE_LIMITED',
          message: 'Too many requests right now. Please wait a moment or contact Ranjith directly.',
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        429,
        corsHeaders,
        { 'Retry-After': String(rate.retryAfterSeconds) }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return jsonWithCors({ error: 'INVALID_JSON', message: 'Invalid JSON request body.' }, 400, corsHeaders);
    }

    const validation = validateChatPayload(rawBody, config);
    if (!validation.ok) {
      return jsonWithCors({ error: 'VALIDATION_ERROR', message: validation.error }, 400, corsHeaders);
    }

    const latestUserMessage = validation.messages[validation.messages.length - 1].content;
    const screen = screenUserInput(latestUserMessage);
    if (screen.blocked && screen.cannedReply) {
      return new Response(createGuardrailSseStream(screen.cannedReply), {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-RateLimit-Remaining': String(rate.remaining),
          ...corsHeaders,
        },
      });
    }

    try {
      const systemPrompt = buildSystemPrompt();
      const { stream } = await streamChatWithFailover({
        env,
        config,
        systemPrompt,
        messages: validation.messages,
        fetchImpl,
      });

      return new Response(stream, {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-RateLimit-Remaining': String(rate.remaining),
          ...corsHeaders,
        },
      });
    } catch {
      return jsonWithCors(
        {
          error: 'AI_UNAVAILABLE',
          message:
            'The AI assistant is temporarily busy across providers. You can reach Ranjith directly via email, LinkedIn, or phone.',
        },
        503,
        corsHeaders
      );
    }
  }

  if (request.method === 'POST' && url.pathname === '/api/lead') {
    const clientIp = getClientIp(request);
    const rate = await enforceRateLimit(env, config, 'lead', clientIp);
    if (!rate.allowed) {
      return jsonWithCors(
        {
          error: 'RATE_LIMITED',
          message: 'Too many submissions right now. Please email ranjith191098@gmail.com directly.',
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        429,
        corsHeaders,
        { 'Retry-After': String(rate.retryAfterSeconds) }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return jsonWithCors({ error: 'INVALID_JSON', message: 'Invalid JSON request body.' }, 400, corsHeaders);
    }

    const validation = validateLeadPayload(rawBody);
    if (!validation.ok) {
      return jsonWithCors({ error: 'VALIDATION_ERROR', message: validation.error }, 400, corsHeaders);
    }

    const sendResult = await sendLeadNotification({ env, lead: validation.lead, fetchImpl });
    if (!sendResult.ok) {
      return jsonWithCors(
        {
          error: 'LEAD_UNAVAILABLE',
          message:
            'Direct form delivery is temporarily unavailable. Please email ranjith191098@gmail.com or reach out on LinkedIn.',
        },
        503,
        corsHeaders
      );
    }

    return jsonWithCors(
      {
        ok: true,
        message: "Thanks! Your details have been sent to Ranjith — he'll get back to you soon.",
      },
      200,
      corsHeaders
    );
  }

  return jsonWithCors({ error: 'NOT_FOUND', message: 'Endpoint not found.' }, 404, corsHeaders);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, env);
  },
};
