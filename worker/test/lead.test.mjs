import test from 'node:test';
import assert from 'node:assert/strict';

import { handleRequest } from '../src/index.ts';
import { resetInMemoryRateLimitsForTests } from '../src/security.ts';

const baseEnv = {
  ALLOWED_ORIGINS: 'https://ranjitharuchamy.github.io',
  DEV_MODE: 'false',
  RESEND_API_KEY: 're_test_key',
  CONTACT_RECIPIENT_EMAIL: 'ranjith191098@gmail.com',
};

test('POST /api/lead sends sanitized email via Resend with reply_to', async () => {
  resetInMemoryRateLimitsForTests();
  let capturedBody = null;
  let capturedUrl = null;

  const mockFetch = async (url, init) => {
    capturedUrl = String(url);
    capturedBody = JSON.parse(init.body);
    return new Response(JSON.stringify({ id: 'email_123' }), { status: 200 });
  };

  const res = await handleRequest(
    new Request('https://worker.example/api/lead', {
      method: 'POST',
      headers: {
        Origin: 'https://ranjitharuchamy.github.io',
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '1.1.1.1',
      },
      body: JSON.stringify({
        name: 'Sarah <script>alert(1)</script>',
        email: 'sarah@example.com',
        company: 'Acme Corp',
        role: 'Senior Java Engineer',
        message: 'Would love to schedule an intro call this week.',
      }),
    }),
    baseEnv,
    mockFetch
  );

  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(capturedUrl, 'https://api.resend.com/emails');
  assert.equal(capturedBody.reply_to, 'sarah@example.com');
  assert.deepEqual(capturedBody.to, ['ranjith191098@gmail.com']);
  assert.equal(capturedBody.html.includes('<script>'), false);
  assert.ok(capturedBody.html.includes('&lt;script&gt;'));
});

test('POST /api/lead silently succeeds on honeypot bot trap without calling Resend', async () => {
  resetInMemoryRateLimitsForTests();
  let called = false;
  const mockFetch = async () => {
    called = true;
    return new Response('{}', { status: 200 });
  };

  const res = await handleRequest(
    new Request('https://worker.example/api/lead', {
      method: 'POST',
      headers: {
        Origin: 'https://ranjitharuchamy.github.io',
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '2.2.2.2',
      },
      body: JSON.stringify({
        name: 'Bot',
        email: 'bot@spam.example',
        message: 'Buy links',
        website: 'http://spam.example',
      }),
    }),
    baseEnv,
    mockFetch
  );

  assert.equal(res.status, 200);
  assert.equal(called, false);
});

test('POST /api/lead validates required fields and returns 400 on bad email', async () => {
  resetInMemoryRateLimitsForTests();
  const res = await handleRequest(
    new Request('https://worker.example/api/lead', {
      method: 'POST',
      headers: {
        Origin: 'https://ranjitharuchamy.github.io',
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '3.3.3.3',
      },
      body: JSON.stringify({
        name: 'Alex',
        email: 'not-an-email',
        message: 'Hello Ranjith',
      }),
    }),
    baseEnv
  );
  assert.equal(res.status, 400);
});

test('POST /api/lead returns 503 LEAD_UNAVAILABLE when RESEND_API_KEY is missing', async () => {
  resetInMemoryRateLimitsForTests();
  const res = await handleRequest(
    new Request('https://worker.example/api/lead', {
      method: 'POST',
      headers: {
        Origin: 'https://ranjitharuchamy.github.io',
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '4.4.4.4',
      },
      body: JSON.stringify({
        name: 'Alex',
        email: 'alex@example.com',
        message: 'Hiring for Java Lead in Bangalore.',
      }),
    }),
    { ...baseEnv, RESEND_API_KEY: '' }
  );
  assert.equal(res.status, 503);
  const body = await res.json();
  assert.equal(body.error, 'LEAD_UNAVAILABLE');
});
