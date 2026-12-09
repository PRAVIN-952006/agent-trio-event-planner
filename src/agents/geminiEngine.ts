import { GoogleGenAI } from '@google/genai';
import type { z } from 'zod';
import type {
  AuditIssue,
  EventInput,
  MastermindStep,
  PlanDraft,
} from '../types/event';
import {
  llmAdvocateResponseSchema,
  llmMastermindResponseSchema,
  llmWorkhorseResponseSchema,
} from '../lib/validation';
import {
  buildAdvocatePrompt,
  buildMastermindPrompt,
  buildWorkhorsePrompt,
} from './prompts';

const REQUEST_TIMEOUT_MS = 25_000;
const MAX_RETRY_ATTEMPTS = 2;
const BASE_RETRY_DELAY_MS = 600;

/**
 * Extracts and parses the outermost JSON object from a Gemini text response,
 * handling optional markdown code fences or stray surrounding text.
 *
 * @param rawText Raw response string returned by the Gemini model.
 * @returns Parsed JSON object typed as `T`.
 */
export function extractJsonObject<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fenced ? fenced[1] : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Gemini returned non-JSON content.');
  }
  return JSON.parse(candidate.slice(start, end + 1)) as T;
}

/**
 * Determines whether a Gemini API error is transient (rate limit, 5xx, timeout, network)
 * and safe to retry with exponential backoff. Never retries 400/401/403 auth/client errors.
 */
export function isTransientGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err ?? '').toLowerCase();
  if (/401|403|api key|unauthorized|permission|invalid argument|400/.test(msg)) {
    return false;
  }
  return /429|500|502|503|504|timed out|timeout|network|fetch|unavailable|resource_exhausted/.test(
    msg
  );
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Gemini API request timed out.')), ms);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function withRetry<T>(
  operation: () => Promise<T>,
  maxRetries = MAX_RETRY_ATTEMPTS,
  baseDelayMs = BASE_RETRY_DELAY_MS
): Promise<T> {
  let attempt = 0;
  for (;;) {
    try {
      return await operation();
    } catch (err) {
      if (attempt >= maxRetries || !isTransientGeminiError(err)) {
        throw err;
      }
      const backoffMs = baseDelayMs * Math.pow(2, attempt);
      attempt += 1;
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }
}

async function generateValidatedJson<S extends z.ZodTypeAny>(
  ai: GoogleGenAI,
  model: string,
  systemInstruction: string,
  prompt: string,
  schema: S,
  retryDelayMs = BASE_RETRY_DELAY_MS
): Promise<z.output<S>> {
  return withRetry(
    async () => {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            temperature: 0.3,
          },
        }),
        REQUEST_TIMEOUT_MS
      );

      const text = response.text;
      if (!text) {
        throw new Error('Empty response received from Gemini API.');
      }

      const rawJson = extractJsonObject<unknown>(text);
      const parsed = schema.safeParse(rawJson);
      if (!parsed.success) {
        throw new Error('Gemini response failed strict schema validation.');
      }
      return parsed.data;
    },
    MAX_RETRY_ATTEMPTS,
    retryDelayMs
  );
}

/**
 * Invokes the Mastermind persona via Google Gemini (`@google/genai`) to decompose
 * the validated event brief into 5 ordered, numerically constrained steps.
 */
export async function runGeminiMastermind(
  apiKey: string,
  model: string,
  input: EventInput,
  retryDelayMs = BASE_RETRY_DELAY_MS
): Promise<MastermindStep[]> {
  const ai = new GoogleGenAI({ apiKey });
  const parsed = await generateValidatedJson(
    ai,
    model,
    'You are Mastermind, a principal event strategist. Always output strict, compact JSON matching the requested schema.',
    buildMastermindPrompt(input),
    llmMastermindResponseSchema,
    retryDelayMs
  );
  return parsed.steps.map((s, idx) => ({
    ...s,
    id: s.id || `step-${idx + 1}`,
    order: s.order || idx + 1,
    status: 'completed',
  }));
}

/**
 * Invokes the Workhorse persona via Google Gemini (`@google/genai`) to generate
 * Draft v1 or rework Verified v2 (schedule, INR budget split, and phased checklist).
 */
export async function runGeminiWorkhorse(
  apiKey: string,
  model: string,
  input: EventInput,
  steps: MastermindStep[],
  version: 1 | 2,
  revisionIssues?: AuditIssue[],
  previousDraft?: PlanDraft,
  retryDelayMs = BASE_RETRY_DELAY_MS
): Promise<PlanDraft> {
  const ai = new GoogleGenAI({ apiKey });
  const parsed = await generateValidatedJson(
    ai,
    model,
    'You are Workhorse, a senior event production specialist. Return strictly valid JSON with realistic schedules, INR budgets, and checklists.',
    buildWorkhorsePrompt(input, steps, revisionIssues, previousDraft),
    llmWorkhorseResponseSchema,
    retryDelayMs
  );

  return {
    version,
    summary: parsed.summary || `Gemini Workhorse Draft v${version} for ${input.eventTitle}.`,
    schedule: parsed.schedule.map((item, idx) => ({
      ...item,
      id: item.id || `sch-${version}-${idx + 1}`,
    })),
    budget: parsed.budget.map((item, idx) => ({
      ...item,
      id: item.id || `bud-${version}-${idx + 1}`,
      allocated: Math.max(0, Math.round(item.allocated)),
      isEssential: Boolean(item.isEssential),
    })),
    checklist: parsed.checklist.map((item, idx) => ({
      ...item,
      id: item.id || `chk-${version}-${idx + 1}`,
      completed: false,
    })),
  };
}

/**
 * Invokes the Devil's Advocate persona via Google Gemini (`@google/genai`) to
 * adversarially audit a Draft v1 plan and return actionable revision tickets.
 */
export async function runGeminiAdvocate(
  apiKey: string,
  model: string,
  input: EventInput,
  draft: PlanDraft,
  retryDelayMs = BASE_RETRY_DELAY_MS
): Promise<AuditIssue[]> {
  const ai = new GoogleGenAI({ apiKey });
  const parsed = await generateValidatedJson(
    ai,
    model,
    'You are Devil’s Advocate, an adversarial event risk auditor. Flag concrete financial, timing, and safety flaws in strict JSON.',
    buildAdvocatePrompt(input, draft),
    llmAdvocateResponseSchema,
    retryDelayMs
  );
  return parsed.issues.map((issue, idx) => ({
    ...issue,
    id: issue.id || `ai-issue-${idx + 1}`,
    resolved: false,
  }));
}
