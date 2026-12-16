---
name: update-knowledge-base
description: >-
  Use when updating Ranjith Aruchamy's portfolio facts, projects, skills, availability,
  or AI assistant system prompt and guardrails, and verifying them before redeployment.
---

# Update Knowledge Base & Guardrails

Follow this procedure whenever candidate details, project stories, or assistant behavior rules change.

## Steps

1. **Edit Verified Candidate Data**
   - Update `worker/src/knowledge.ts` (`KNOWLEDGE_BASE`).
   - Keep private fields out (no CTC/salary, home address, family details, or NDA internals).
   - If adding visible portfolio highlights, update `portfolio.html` as well to stay consistent.

2. **Tune Prompt or Pre-Flight Guardrails (if behavior changes)**
   - Update `worker/src/prompt.ts` for persona, grounding, JD-fit 4-part scorecard (`Strong Matches`, `Partial Matches / Ramp-Up Areas`, `Genuine Gaps`, `Verdict & Next Step`), or topic boundaries.
   - Update `worker/src/guardrails.ts` (`INJECTION_PATTERNS`, `OFF_TOPIC_TASK_PATTERNS`) for deterministic zero-token blocks. Ensure patterns never false-positive on legitimate job descriptions.
   - Keep `ThinkTagFilter` in `worker/src/providers.ts` intact if adding reasoning models.

3. **Update & Run Automated Evaluations**
   - Add or adjust scenarios in `worker/test/guardrails.test.mjs` (`RECRUITER_TEST_CASES`).
   - Use semantic `expectedPatterns` regexes and numeric-leak `forbiddenPatterns` (never brittle exact substrings) inside independent `await t.test(...)` subtests.
   - Run offline verification:
     ```bash
     cd worker
     npm run typecheck
     npm run test:proxy
     npm run test:guardrails
     ```
   - When `worker/.dev.vars` has live keys, also verify against live LLMs:
     ```bash
     cd worker
     LIVE_EVAL=1 npm run test:guardrails
     ```

4. **Deploy Updated Worker**
   - Once all checks pass, deploy via `cd worker && npm run deploy` and verify `/health`.
