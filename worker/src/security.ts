/**
 * Security utilities: strict CORS / Origin validation, dual-window IP rate limiting,
 * and request payload validation.
 */

import type { ChatMessage, Env, KvNamespaceLike, RuntimeConfig } from './types.ts';

const LOCALHOST_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

/**
 * Checks whether an Origin header is permitted to call the proxy.
 * Allows `http://localhost:*` and `http://127.0.0.1:*` only when DEV_MODE=true.
 */
export function isOriginAllowed(origin: string | null, config: RuntimeConfig): boolean {
  if (!origin) {
    // Allow non-browser health/CLI tests only in dev mode; reject in production.
    return config.devMode;
  }
  const normalized = origin.trim().replace(/\/+$/, '');
  if (config.allowedOrigins.includes(normalized)) {
    return true;
  }
  if (config.devMode && LOCALHOST_ORIGIN_RE.test(normalized)) {
    return true;
  }
  return false;
}

/**
 * Builds consistent CORS headers for allowed origins.
 */
export function buildCorsHeaders(origin: string | null, config: RuntimeConfig): Record<string, string> {
  const headers: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };

  if (origin && isOriginAllowed(origin, config)) {
    headers['Access-Control-Allow-Origin'] = origin.trim().replace(/\/+$/, '');
  }
  return headers;
}

/**
 * Extracts best-effort client IP from Cloudflare or standard proxy headers.
 */
export function getClientIp(request: Request): string {
  const cfIp = request.headers.get('CF-Connecting-IP');
  if (cfIp) return cfIp.trim();
  const forwarded = request.headers.get('X-Forwarded-For');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'unknown';
}

interface RateBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

const MEMORY_BUCKETS = new Map<string, RateBucket>();
const MAX_MEMORY_BUCKETS = 5000;

function cleanupMemoryBuckets(now: number): void {
  if (MEMORY_BUCKETS.size < MAX_MEMORY_BUCKETS) return;
  for (const [key, bucket] of MEMORY_BUCKETS.entries()) {
    if (bucket.resetAt <= now) {
      MEMORY_BUCKETS.delete(key);
    }
  }
}

async function checkWindow(
  kv: KvNamespaceLike | undefined,
  key: string,
  limit: number,
  windowSeconds: number,
  nowMs: number
): Promise<RateLimitResult> {
  if (kv) {
    const raw = await kv.get(key);
    let bucket: RateBucket = raw ? JSON.parse(raw) : { count: 0, resetAt: nowMs + windowSeconds * 1000 };
    if (bucket.resetAt <= nowMs) {
      bucket = { count: 0, resetAt: nowMs + windowSeconds * 1000 };
    }
    if (bucket.count >= limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - nowMs) / 1000)),
        remaining: 0,
      };
    }
    bucket.count += 1;
    const ttl = Math.max(60, Math.ceil((bucket.resetAt - nowMs) / 1000) + 5);
    await kv.put(key, JSON.stringify(bucket), { expirationTtl: ttl });
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: Math.max(0, limit - bucket.count),
    };
  }

  cleanupMemoryBuckets(nowMs);
  let bucket = MEMORY_BUCKETS.get(key);
  if (!bucket || bucket.resetAt <= nowMs) {
    bucket = { count: 0, resetAt: nowMs + windowSeconds * 1000 };
  }
  if (bucket.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - nowMs) / 1000)),
      remaining: 0,
    };
  }
  bucket.count += 1;
  MEMORY_BUCKETS.set(key, bucket);
  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, limit - bucket.count),
  };
}

/**
 * Enforces per-minute and per-hour IP rate limits.
 * Uses Cloudflare KV if configured, otherwise an isolate-local bounded Map.
 */
export async function enforceRateLimit(
  env: Env,
  config: RuntimeConfig,
  scope: 'chat' | 'lead',
  clientIp: string,
  nowMs = Date.now()
): Promise<RateLimitResult> {
  const perMinLimit = scope === 'lead' ? 3 : config.rateLimitPerMin;
  const perHourLimit = scope === 'lead' ? 5 : config.rateLimitPerHour;

  const minRes = await checkWindow(env.RATE_LIMIT_KV, `rl:${scope}:m:${clientIp}`, perMinLimit, 60, nowMs);
  if (!minRes.allowed) return minRes;

  const hourRes = await checkWindow(env.RATE_LIMIT_KV, `rl:${scope}:h:${clientIp}`, perHourLimit, 3600, nowMs);
  if (!hourRes.allowed) return hourRes;

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.min(minRes.remaining, hourRes.remaining),
  };
}

export function resetInMemoryRateLimitsForTests(): void {
  MEMORY_BUCKETS.clear();
}

export interface ValidationSuccess {
  ok: true;
  messages: ChatMessage[];
}

export interface ValidationFailure {
  ok: false;
  error: string;
}

/**
 * Validates and normalizes incoming chat message history.
 */
export function validateChatPayload(
  payload: unknown,
  config: RuntimeConfig
): ValidationSuccess | ValidationFailure {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const rawMessages = (payload as { messages?: unknown }).messages;
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return { ok: false, error: 'messages must be a non-empty array.' };
  }

  // Keep only the most recent window of turns to bound token cost.
  const maxItems = config.maxHistoryTurns * 2;
  const sliced = rawMessages.slice(-maxItems);

  const normalized: ChatMessage[] = [];
  for (const item of sliced) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Each message must be an object.' };
    }
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;

    if (role !== 'user' && role !== 'assistant') {
      return { ok: false, error: 'Message role must be "user" or "assistant".' };
    }
    if (typeof content !== 'string') {
      return { ok: false, error: 'Message content must be a string.' };
    }

    // Strip ASCII control characters except newline/tab.
    const cleaned = content.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
    if (!cleaned) {
      return { ok: false, error: 'Message content cannot be empty.' };
    }
    if (cleaned.length > config.maxInputChars) {
      return {
        ok: false,
        error: `Message exceeds maximum length of ${config.maxInputChars} characters.`,
      };
    }

    normalized.push({ role, content: cleaned });
  }

  if (normalized[normalized.length - 1].role !== 'user') {
    return { ok: false, error: 'The final message must come from "user".' };
  }

  return { ok: true, messages: normalized };
}
