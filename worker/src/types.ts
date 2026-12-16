/**
 * Shared TypeScript types for the Cloudflare Worker proxy.
 */

export interface KvNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export interface Env {
  ALLOWED_ORIGINS?: string;
  DEV_MODE?: string;

  // Model chain configuration (set in wrangler.toml [vars])
  GEMINI_MODEL?: string;
  GEMINI_FALLBACK_MODEL?: string;
  GROQ_MODEL?: string;
  GROQ_FALLBACK_MODEL?: string;
  OPENROUTER_MODEL?: string;

  // Cost & abuse limits
  MAX_INPUT_CHARS?: string;
  MAX_OUTPUT_TOKENS?: string;
  MAX_HISTORY_TURNS?: string;
  RATE_LIMIT_PER_MIN?: string;
  RATE_LIMIT_PER_HOUR?: string;

  // Optional KV binding for distributed rate limiting across edge POPs
  RATE_LIMIT_KV?: KvNamespaceLike;

  // Secrets (injected via `wrangler secret put` or `.dev.vars`)
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  CONTACT_RECIPIENT_EMAIL?: string;
}

export interface RuntimeConfig {
  allowedOrigins: string[];
  devMode: boolean;
  maxInputChars: number;
  maxOutputTokens: number;
  maxHistoryTurns: number;
  rateLimitPerMin: number;
  rateLimitPerHour: number;
}

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export type ProviderKind = 'gemini' | 'groq' | 'openrouter';

export interface ProviderTarget {
  kind: ProviderKind;
  model: string;
  apiKey: string;
  label: string;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Parses string environment variables into typed runtime settings with safe defaults.
 */
export function loadRuntimeConfig(env: Env): RuntimeConfig {
  const allowedOrigins = (env.ALLOWED_ORIGINS || 'https://ranjitharuchamy.github.io')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return {
    allowedOrigins,
    devMode: env.DEV_MODE === 'true',
    maxInputChars: parsePositiveInt(env.MAX_INPUT_CHARS, 2500),
    maxOutputTokens: parsePositiveInt(env.MAX_OUTPUT_TOKENS, 650),
    maxHistoryTurns: parsePositiveInt(env.MAX_HISTORY_TURNS, 10),
    rateLimitPerMin: parsePositiveInt(env.RATE_LIMIT_PER_MIN, 15),
    rateLimitPerHour: parsePositiveInt(env.RATE_LIMIT_PER_HOUR, 40),
  };
}
