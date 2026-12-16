/**
 * Recruiter lead validation and Resend email notification helper.
 */

import type { Env } from './types.ts';

export interface LeadPayload {
  name: string;
  email: string;
  company: string;
  role: string;
  message: string;
  isHoneypotTriggered: boolean;
}

export type LeadValidationResult =
  | { ok: true; lead: LeadPayload }
  | { ok: false; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanField(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function validateLeadPayload(payload: unknown): LeadValidationResult {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const record = payload as Record<string, unknown>;
  const honeypot = cleanField(record.website, 100);
  if (honeypot) {
    return {
      ok: true,
      lead: {
        name: 'honeypot',
        email: 'honeypot@example.com',
        company: '',
        role: '',
        message: '',
        isHoneypotTriggered: true,
      },
    };
  }

  const name = cleanField(record.name, 100);
  const email = cleanField(record.email, 150);
  const company = cleanField(record.company, 120);
  const role = cleanField(record.role, 150);
  const message = cleanField(record.message, 1500);

  if (name.length < 2) {
    return { ok: false, error: 'Please enter your name (at least 2 characters).' };
  }
  if (!EMAIL_RE.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (message.length < 5) {
    return { ok: false, error: 'Please include a short note or role summary (at least 5 characters).' };
  }

  return {
    ok: true,
    lead: {
      name,
      email,
      company,
      role,
      message,
      isHoneypotTriggered: false,
    },
  };
}

export async function sendLeadNotification(params: {
  env: Env;
  lead: LeadPayload;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: true } | { ok: false; reason: 'not_configured' | 'send_failed' }> {
  const { env, lead, fetchImpl = fetch } = params;

  if (lead.isHoneypotTriggered) {
    return { ok: true };
  }

  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, reason: 'not_configured' };
  }

  const recipient = env.CONTACT_RECIPIENT_EMAIL?.trim() || 'ranjith191098@gmail.com';
  const from = env.RESEND_FROM_EMAIL?.trim() || 'Portfolio Assistant <onboarding@resend.dev>';
  const subjectPrefix = lead.company ? `[${lead.company}] ` : '';
  const subject = `${subjectPrefix}Recruiter Inquiry from ${lead.name}`;

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;line-height:1.55;color:#0f172a;max-width:600px;">
      <h2 style="margin:0 0 12px;">New Recruiter / Hiring Inquiry</h2>
      <p style="margin:0 0 8px;"><strong>Name:</strong> ${escapeHtml(lead.name)}</p>
      <p style="margin:0 0 8px;"><strong>Email:</strong> ${escapeHtml(lead.email)}</p>
      ${lead.company ? `<p style="margin:0 0 8px;"><strong>Company:</strong> ${escapeHtml(lead.company)}</p>` : ''}
      ${lead.role ? `<p style="margin:0 0 8px;"><strong>Role:</strong> ${escapeHtml(lead.role)}</p>` : ''}
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:14px 0;" />
      <p style="margin:0 0 6px;"><strong>Message:</strong></p>
      <p style="white-space:pre-wrap;margin:0;background:#f8fafc;padding:12px;border-radius:8px;border:1px solid #e2e8f0;">${escapeHtml(
        lead.message
      )}</p>
    </div>
  `.trim();

  const text = [
    'New Recruiter / Hiring Inquiry',
    `Name: ${lead.name}`,
    `Email: ${lead.email}`,
    lead.company ? `Company: ${lead.company}` : null,
    lead.role ? `Role: ${lead.role}` : null,
    '',
    'Message:',
    lead.message,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        reply_to: lead.email,
        subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      console.warn('[resend-failed]', res.status, body.slice(0, 150));
      return { ok: false, reason: 'send_failed' };
    }

    return { ok: true };
  } catch (err) {
    console.warn('[resend-error]', err instanceof Error ? err.message : String(err));
    return { ok: false, reason: 'send_failed' };
  }
}
