import { GoogleGenAI } from '@google/genai';
import type {
  AuditIssue,
  EventInput,
  MastermindStep,
  PlanDraft,
} from '../types/event';
import {
  buildAdvocatePrompt,
  buildMastermindPrompt,
  buildWorkhorsePrompt,
} from './prompts';

function extractJsonObject<T>(rawText: string): T {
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

async function generateStructuredJson<T>(
  ai: GoogleGenAI,
  model: string,
  prompt: string
): Promise<T> {
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      temperature: 0.4,
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Empty response received from Gemini API.');
  }
  return extractJsonObject<T>(text);
}

export async function runGeminiMastermind(
  apiKey: string,
  model: string,
  input: EventInput
): Promise<MastermindStep[]> {
  const ai = new GoogleGenAI({ apiKey });
  const parsed = await generateStructuredJson<{ steps: MastermindStep[] }>(
    ai,
    model,
    buildMastermindPrompt(input)
  );
  if (!Array.isArray(parsed.steps) || parsed.steps.length === 0) {
    throw new Error('Mastermind returned no steps.');
  }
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
  const parsed = await generateStructuredJson<Omit<PlanDraft, 'version'>>(
    ai,
    model,
    buildWorkhorsePrompt(input, steps, revisionIssues, previousDraft)
  );

  if (
    !Array.isArray(parsed.schedule) ||
    !Array.isArray(parsed.budget) ||
    !Array.isArray(parsed.checklist)
  ) {
    throw new Error(`Workhorse v${version} returned incomplete plan sections.`);
  }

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
      allocated: Math.max(0, Math.round(Number(item.allocated) || 0)),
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
  const parsed = await generateStructuredJson<{ issues: AuditIssue[] }>(
    ai,
    model,
    buildAdvocatePrompt(input, draft)
  );
  if (!Array.isArray(parsed.issues)) return [];
  return parsed.issues.map((issue, idx) => ({
    ...issue,
    id: issue.id || `ai-issue-${idx + 1}`,
    resolved: false,
  }));
}
