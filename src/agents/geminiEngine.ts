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

async function generateValidatedJson<S extends z.ZodTypeAny>(
  ai: GoogleGenAI,
  model: string,
  prompt: string,
  schema: S
): Promise<z.output<S>> {
  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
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
}

export async function runGeminiMastermind(
  apiKey: string,
  model: string,
  input: EventInput
): Promise<MastermindStep[]> {
  const ai = new GoogleGenAI({ apiKey });
  const parsed = await generateValidatedJson(
    ai,
    model,
    buildMastermindPrompt(input),
    llmMastermindResponseSchema
  );
  return parsed.steps.map((s, idx) => ({
    ...s,
    id: s.id || `step-${idx + 1}`,
    order: s.order || idx + 1,
    status: 'completed',
  }));
}

export async function runGeminiWorkhorse(
  apiKey: string,
  model: string,
  input: EventInput,
  steps: MastermindStep[],
  version: 1 | 2,
  revisionIssues?: AuditIssue[],
  previousDraft?: PlanDraft
): Promise<PlanDraft> {
  const ai = new GoogleGenAI({ apiKey });
  const parsed = await generateValidatedJson(
    ai,
    model,
    buildWorkhorsePrompt(input, steps, revisionIssues, previousDraft),
    llmWorkhorseResponseSchema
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

export async function runGeminiAdvocate(
  apiKey: string,
  model: string,
  input: EventInput,
  draft: PlanDraft
): Promise<AuditIssue[]> {
  const ai = new GoogleGenAI({ apiKey });
  const parsed = await generateValidatedJson(
    ai,
    model,
    buildAdvocatePrompt(input, draft),
    llmAdvocateResponseSchema
  );
  return parsed.issues.map((issue, idx) => ({
    ...issue,
    id: issue.id || `ai-issue-${idx + 1}`,
    resolved: false,
  }));
}
