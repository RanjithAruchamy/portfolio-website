/**
 * Multi-provider LLM router with automatic failover and normalized SSE streaming.
 *
 * Failover order (for configured API keys):
 *   1. Google Gemini primary (`GEMINI_MODEL`)
 *   2. Groq primary (`GROQ_MODEL`)
 *   3. Google Gemini fallback (`GEMINI_FALLBACK_MODEL`)
 *   4. Groq secondary (`GROQ_FALLBACK_MODEL`)
 *   5. OpenRouter free/fallback (`OPENROUTER_MODEL`)
 *
 * Interleaving Gemini and Groq at the top ensures a provider-wide outage or 429
 * immediately switches vendors instead of retrying the same rate-limited vendor first.
 */

import type { ChatMessage, Env, ProviderTarget, RuntimeConfig } from './types.ts';

const FIRST_CHUNK_TIMEOUT_MS = 8000;

/**
 * Stateful streaming filter that removes `<think>...</think>` reasoning blocks
 * emitted by Qwen / DeepSeek reasoning models so internal scratchpads never reach the UI.
 */
export class ThinkTagFilter {
  private insideThink = false;
  private carry = '';

  push(chunk: string): string {
    if (!chunk) return '';
    let text = this.carry + chunk;
    this.carry = '';
    let out = '';

    while (text.length > 0) {
      if (this.insideThink) {
        const closeIdx = text.indexOf('</think>');
        if (closeIdx === -1) {
          // Keep tail in case `</think>` spans two chunks.
          this.carry = text.slice(-8);
          return out;
        }
        text = text.slice(closeIdx + '</think>'.length);
        this.insideThink = false;
        // Trim leading whitespace immediately after a think block.
        text = text.replace(/^\s+/, '');
      } else {
        const openIdx = text.indexOf('<think>');
        if (openIdx === -1) {
          // Hold back up to 6 chars if they could be a partial `<think>` tag.
          const lastLt = text.lastIndexOf('<');
          if (lastLt !== -1 && text.length - lastLt < 7) {
            out += text.slice(0, lastLt);
            this.carry = text.slice(lastLt);
          } else {
            out += text;
          }
          return out;
        }
        out += text.slice(0, openIdx);
        text = text.slice(openIdx + '<think>'.length);
        this.insideThink = true;
      }
    }
    return out;
  }

  flush(): string {
    if (this.insideThink) {
      this.carry = '';
      return '';
    }
    const remaining = this.carry;
    this.carry = '';
    return remaining;
  }
}

/**
 * Builds the ordered failover list from environment config & available API keys.
 */
export function buildProviderChain(env: Env): ProviderTarget[] {
  const candidates: Array<ProviderTarget | null> = [
    env.GEMINI_API_KEY
      ? {
          kind: 'gemini',
          model: env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
          apiKey: env.GEMINI_API_KEY,
          label: 'Gemini Primary',
        }
      : null,
    env.GROQ_API_KEY
      ? {
          kind: 'groq',
          model: env.GROQ_MODEL || 'llama-3.3-70b-versatile',
          apiKey: env.GROQ_API_KEY,
          label: 'Groq Primary',
        }
      : null,
    env.GEMINI_API_KEY && env.GEMINI_FALLBACK_MODEL
      ? {
          kind: 'gemini',
          model: env.GEMINI_FALLBACK_MODEL,
          apiKey: env.GEMINI_API_KEY,
          label: 'Gemini Fallback',
        }
      : null,
    env.GROQ_API_KEY && env.GROQ_FALLBACK_MODEL
      ? {
          kind: 'groq',
          model: env.GROQ_FALLBACK_MODEL,
          apiKey: env.GROQ_API_KEY,
          label: 'Groq Fallback',
        }
      : null,
    env.OPENROUTER_API_KEY
      ? {
          kind: 'openrouter',
          model: env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct:free',
          apiKey: env.OPENROUTER_API_KEY,
          label: 'OpenRouter Fallback',
        }
      : null,
  ];

  // Deduplicate identical (kind, model) pairs while preserving priority order.
  const seen = new Set<string>();
  return candidates.filter((c): c is ProviderTarget => {
    if (!c || !c.apiKey.trim()) return false;
    const key = `${c.kind}:${c.model}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function openProviderStream(
  target: ProviderTarget,
  systemPrompt: string,
  messages: ChatMessage[],
  maxOutputTokens: number,
  signal: AbortSignal,
  fetchImpl: typeof fetch
): Promise<Response> {
  if (target.kind === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      target.model
    )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(target.apiKey)}`;

    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    return fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          maxOutputTokens,
          temperature: 0.35,
        },
      }),
    });
  }

  const endpoint =
    target.kind === 'groq'
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${target.apiKey}`,
  };
  if (target.kind === 'openrouter') {
    headers['HTTP-Referer'] = 'https://ranjitharuchamy.github.io/portfolio-website/';
    headers['X-Title'] = 'Ranjith Aruchamy Portfolio Assistant';
  }

  return fetchImpl(endpoint, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      model: target.model,
      stream: true,
      max_tokens: maxOutputTokens,
      temperature: 0.35,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
    }),
  });
}

function extractTextFromSseData(kind: ProviderTarget['kind'], rawJson: string): string {
  if (!rawJson || rawJson === '[DONE]') return '';
  try {
    const parsed = JSON.parse(rawJson);
    if (kind === 'gemini') {
      const parts = parsed?.candidates?.[0]?.content?.parts;
      if (!Array.isArray(parts)) return '';
      return parts.map((p: { text?: string }) => p?.text || '').join('');
    }
    // OpenAI-compatible (Groq & OpenRouter)
    return parsed?.choices?.[0]?.delta?.content || '';
  } catch {
    return '';
  }
}

async function* parseSseTextChunks(
  body: ReadableStream<Uint8Array>,
  kind: ProviderTarget['kind']
): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const thinkFilter = new ThinkTagFilter();
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let newlineIdx: number;
      while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
        const line = buffer.slice(0, newlineIdx).replace(/\r$/, '');
        buffer = buffer.slice(newlineIdx + 1);

        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;

        const rawText = extractTextFromSseData(kind, payload);
        if (rawText) {
          const clean = thinkFilter.push(rawText);
          if (clean) yield clean;
        }
      }
    }
    const tail = thinkFilter.flush();
    if (tail) yield tail;
  } finally {
    reader.releaseLock();
  }
}

/**
 * Attempts each provider in priority order until one establishes a healthy stream
 * and yields at least one token. Once streaming starts, pipes normalized SSE frames.
 */
export async function streamChatWithFailover(params: {
  env: Env;
  config: RuntimeConfig;
  systemPrompt: string;
  messages: ChatMessage[];
  fetchImpl?: typeof fetch;
}): Promise<{ stream: ReadableStream<Uint8Array>; target: ProviderTarget }> {
  const { env, config, systemPrompt, messages, fetchImpl = fetch } = params;
  const targets = buildProviderChain(env);

  if (targets.length === 0) {
    throw new Error('NO_PROVIDERS_CONFIGURED');
  }

  const errors: string[] = [];

  for (const target of targets) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort('FIRST_TOKEN_TIMEOUT'), FIRST_CHUNK_TIMEOUT_MS);

    try {
      const response = await openProviderStream(
        target,
        systemPrompt,
        messages,
        config.maxOutputTokens,
        controller.signal,
        fetchImpl
      );

      if (!response.ok || !response.body) {
        clearTimeout(timeoutId);
        const errBody = await response.text().catch(() => '');
        const reason = `${target.kind}:${target.model} -> HTTP ${response.status} ${errBody.slice(0, 120)}`;
        console.warn('[provider-failover]', reason);
        errors.push(reason);
        continue;
      }

      const iterator = parseSseTextChunks(response.body, target.kind);
      // Pull the first non-empty token before committing to this provider so 429-in-stream or empty streams fail over.
      const firstResult = await iterator.next();
      clearTimeout(timeoutId);

      if (firstResult.done || !firstResult.value) {
        const reason = `${target.kind}:${target.model} -> empty stream`;
        console.warn('[provider-failover]', reason);
        errors.push(reason);
        continue;
      }

      const encoder = new TextEncoder();
      const firstToken = firstResult.value;

      const normalizedStream = new ReadableStream<Uint8Array>({
        async start(streamController) {
          const sendEvent = (event: string, data: unknown) => {
            streamController.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
            );
          };

          try {
            sendEvent('meta', { provider: target.kind, model: target.model });
            sendEvent('token', { text: firstToken });

            for await (const chunk of iterator) {
              sendEvent('token', { text: chunk });
            }
            sendEvent('done', { finishReason: 'stop' });
            streamController.close();
          } catch (streamErr) {
            console.error('[stream-error]', target.kind, streamErr);
            sendEvent('error', { message: 'Stream interrupted.' });
            streamController.close();
          }
        },
      });

      return { stream: normalizedStream, target };
    } catch (err) {
      clearTimeout(timeoutId);
      const reason = `${target.kind}:${target.model} -> ${
        err instanceof Error ? err.message : String(err)
      }`;
      console.warn('[provider-failover]', reason);
      errors.push(reason);
    }
  }

  console.error('[all-providers-failed]', errors.join(' | '));
  throw new Error('ALL_PROVIDERS_FAILED');
}
