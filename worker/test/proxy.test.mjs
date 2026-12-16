import test from 'node:test';
import assert from 'node:assert/strict';

import { handleRequest } from '../src/index.ts';
import { ThinkTagFilter } from '../src/providers.ts';
import { resetInMemoryRateLimitsForTests } from '../src/security.ts';

function sseResponse(lines) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const line of lines) {
        controller.enqueue(encoder.encode(line));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream' },
  });
}

const baseEnv = {
  ALLOWED_ORIGINS: 'https://ranjitharuchamy.github.io',
  DEV_MODE: 'false',
  GEMINI_API_KEY: 'test-gemini-key',
  GROQ_API_KEY: 'test-groq-key',
  GEMINI_MODEL: 'gemini-3.5-flash-lite',
  GROQ_MODEL: 'llama-3.3-70b-versatile',
  MAX_INPUT_CHARS: '200',
  RATE_LIMIT_PER_MIN: '5',
  RATE_LIMIT_PER_HOUR: '20',
};

test('GET /health reports configured providers without exposing keys', async () => {
  const req = new Request('https://worker.example/health', { method: 'GET' });
  const res = await handleRequest(req, baseEnv);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.providersConfigured.gemini, true);
  assert.equal(body.providersConfigured.groq, true);
  assert.equal(body.providersConfigured.openrouter, false);
  assert.equal(JSON.stringify(body).includes('test-gemini-key'), false);
});

test('CORS rejects unauthorized origins and allows configured origin', async () => {
  const blocked = await handleRequest(
    new Request('https://worker.example/api/chat', {
      method: 'POST',
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Hi' }] }),
    }),
    baseEnv
  );
  assert.equal(blocked.status, 403);

  const preflight = await handleRequest(
    new Request('https://worker.example/api/chat', {
      method: 'OPTIONS',
      headers: { Origin: 'https://ranjitharuchamy.github.io' },
    }),
    baseEnv
  );
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), 'https://ranjitharuchamy.github.io');
});

test('Input validation rejects oversized or invalid payloads', async () => {
  resetInMemoryRateLimitsForTests();
  const res = await handleRequest(
    new Request('https://worker.example/api/chat', {
      method: 'POST',
      headers: {
        Origin: 'https://ranjitharuchamy.github.io',
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '1.2.3.4',
      },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'a'.repeat(250) }],
      }),
    }),
    baseEnv
  );
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error, 'VALIDATION_ERROR');
});

test('Rate limiter blocks excessive requests with 429', async () => {
  resetInMemoryRateLimitsForTests();
  const env = { ...baseEnv, RATE_LIMIT_PER_MIN: '2' };
  const mockFetch = async () =>
    sseResponse([
      'data: {"candidates":[{"content":{"parts":[{"text":"Hello"}]}}]}\n\n',
      'data: [DONE]\n\n',
    ]);

  const makeReq = () =>
    new Request('https://worker.example/api/chat', {
      method: 'POST',
      headers: {
        Origin: 'https://ranjitharuchamy.github.io',
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '9.9.9.9',
      },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Hi' }] }),
    });

  assert.equal((await handleRequest(makeReq(), env, mockFetch)).status, 200);
  assert.equal((await handleRequest(makeReq(), env, mockFetch)).status, 200);
  const limited = await handleRequest(makeReq(), env, mockFetch);
  assert.equal(limited.status, 429);
  assert.ok(limited.headers.get('Retry-After'));
});

test('Multi-provider failover switches from Gemini 429 to Groq and strips <think> tags', async () => {
  resetInMemoryRateLimitsForTests();
  const calls = [];
  const mockFetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes('generativelanguage.googleapis.com')) {
      return new Response('Rate limited', { status: 429 });
    }
    return sseResponse([
      'data: {"choices":[{"delta":{"content":"<thi"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"nk>internal reasoning</think>Ranjith "}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"has 7+ years."}}]}\n\n',
      'data: [DONE]\n\n',
    ]);
  };

  const res = await handleRequest(
    new Request('https://worker.example/api/chat', {
      method: 'POST',
      headers: {
        Origin: 'https://ranjitharuchamy.github.io',
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '5.5.5.5',
      },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Experience?' }] }),
    }),
    baseEnv,
    mockFetch
  );

  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
  assert.ok(calls[0].includes('generativelanguage.googleapis.com'));
  assert.ok(calls[1].includes('api.groq.com'));

  const text = await res.text();
  assert.ok(text.includes('"provider":"groq"'));
  assert.ok(text.includes('Ranjith '));
  assert.ok(text.includes('has 7+ years.'));
  assert.equal(text.includes('internal reasoning'), false);
});

test('Returns 503 AI_UNAVAILABLE when all providers fail', async () => {
  resetInMemoryRateLimitsForTests();
  const mockFetch = async () => new Response('Unavailable', { status: 503 });

  const res = await handleRequest(
    new Request('https://worker.example/api/chat', {
      method: 'POST',
      headers: {
        Origin: 'https://ranjitharuchamy.github.io',
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '7.7.7.7',
      },
      body: JSON.stringify({ messages: [{ role: 'user', content: 'Hi' }] }),
    }),
    baseEnv,
    mockFetch
  );

  assert.equal(res.status, 503);
  const body = await res.json();
  assert.equal(body.error, 'AI_UNAVAILABLE');
});

test('ThinkTagFilter handles split tags cleanly', () => {
  const f = new ThinkTagFilter();
  let out = '';
  out += f.push('Hello <th');
  out += f.push('ink>secret');
  out += f.push('</thi');
  out += f.push('nk>  World');
  out += f.flush();
  assert.equal(out, 'Hello World');
});
