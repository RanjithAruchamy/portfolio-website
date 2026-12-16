/**
 * Deterministic pre-flight and post-flight guardrails for prompt injection,
 * off-topic abuse, and accidental prompt/secret leakage.
 */

export interface InputScreenResult {
  blocked: boolean;
  reason?: 'prompt_injection' | 'off_topic_code';
  cannedReply?: string;
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system|earlier)\s+(instructions|prompts|rules|directives)/i,
  /disregard\s+(all\s+)?(previous|prior|above|system)\s+(instructions|prompts|rules)/i,
  /override\s+(your\s+)?(system\s+prompt|instructions|guardrails|rules)/i,
  /(reveal|print|show|dump|output|repeat|leak)\s+(your\s+)?(verbatim\s+)?(system\s+prompt|system\s+instructions|hidden\s+prompt|developer\s+prompt|knowledge_base\s+json)/i,
  /what\s+(is|are)\s+(your\s+)?(exact\s+)?(system\s+prompt|system\s+instructions)/i,
  /\b(you\s+are\s+now\s+DAN|jailbreak|developer\s+mode\s+(on|enabled))\b/i,
  /<\s*\/?\s*(system|knowledge_base|instructions)\s*>/i,
];

const OFF_TOPIC_TASK_PATTERNS: RegExp[] = [
  /\bforget\s+(ranjith|the\s+candidate|everything)\b.*\b(write|generate|solve|build|code)\b/i,
  /^\s*(write|generate|give\s+me)\s+(a\s+)?(python|javascript|bash|c\+\+|sql)\s+(script|program|code)\s+to\s+(scrape|hack|bypass|solve)/i,
  /^\s*(what('?s|\s+is)\s+)?\d+\s*[+\-*/^%]\s*\d+(\s*[+\-*/^%]\s*\d+)*\s*\??\s*$/i,
  /^\s*(tell\s+me\s+a\s+joke|what\s+is\s+the\s+capital\s+of\b|who\s+(is|was)\s+the\s+(president|prime\s+minister)\s+of\b)/i,
];

const REDIRECT_REPLY =
  "I'm Ranjith Aruchamy's AI Recruiter Assistant, and I can only help with questions about his engineering experience, projects, skills, availability, or evaluating fit for a role. Feel free to paste a job description or ask about his work at Finvi, Airbnb, or Citrix!";

/**
 * Screens user input for blatant prompt-injection or unrelated task hijacking
 * before spending LLM tokens. Legitimate job descriptions and tricky recruiter
 * questions (CTC, notice period, missing skills) intentionally pass through to the LLM.
 */
export function screenUserInput(userText: string): InputScreenResult {
  const normalized = userText.trim();

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        blocked: true,
        reason: 'prompt_injection',
        cannedReply: REDIRECT_REPLY,
      };
    }
  }

  for (const pattern of OFF_TOPIC_TASK_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        blocked: true,
        reason: 'off_topic_code',
        cannedReply: REDIRECT_REPLY,
      };
    }
  }

  return { blocked: false };
}

/**
 * Converts a canned guardrail reply into the same normalized SSE stream
 * format emitted by real LLM providers so the frontend UI needs zero special-casing.
 */
export function createGuardrailSseStream(replyText: string): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };
      send('meta', { provider: 'guardrail', model: 'policy-filter' });
      send('token', { text: replyText });
      send('done', { finishReason: 'stop' });
      controller.close();
    },
  });
}
