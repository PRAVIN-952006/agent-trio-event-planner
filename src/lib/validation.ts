import { z } from 'zod';
import type { EventInput } from '../types/event';

/**
 * Strips HTML tags and control characters from user- or LLM-provided strings
 * to prevent XSS, control-char injection, or broken exports.
 */
export function sanitizeText(value: string): string {
  const withoutTags = value.replace(/<[^>]*>/g, '');
  let cleaned = '';
  for (let i = 0; i < withoutTags.length; i++) {
    const code = withoutTags.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      cleaned += withoutTags[i];
    }
  }
  return cleaned.replace(/\s+/g, ' ').trim();
}

/**
 * Strips potential API keys, bearer tokens, or raw stack traces from error messages
 * before displaying them in the UI.
 */
export function sanitizeErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const firstLine = raw.split('\n')[0] ?? 'Request failed';
  return firstLine
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/key=[A-Za-z0-9_-]+/gi, 'key=[REDACTED]')
    .slice(0, 140);
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const eventInputSchema = z.object({
  eventType: z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(2, 'Event type must be at least 2 characters.')
        .max(80, 'Event type must be 80 characters or fewer.')
    ),
  eventTitle: z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(3, 'Event title must be at least 3 characters.')
        .max(100, 'Event title must be 100 characters or fewer.')
    ),
  eventDate: z
    .string()
    .trim()
    .regex(ISO_DATE_REGEX, 'Choose a valid event date (YYYY-MM-DD).')
    .refine((val) => {
      const parsed = new Date(`${val}T00:00:00Z`);
      return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(val);
    }, 'Choose a valid calendar date.'),
  budget: z.coerce
    .number({ invalid_type_error: 'Enter a valid numeric budget in ₹.' })
    .finite('Budget must be a finite number.')
    .int('Budget must be a whole rupee amount.')
    .min(1000, 'Minimum budget is ₹1,000.')
    .max(50_000_000, 'Maximum supported budget is ₹5,00,00,000.'),
  guestCount: z.coerce
    .number({ invalid_type_error: 'Enter a valid guest count.' })
    .finite('Guest count must be a finite number.')
    .int('Guest count must be a whole number.')
    .min(5, 'Minimum guest count is 5.')
    .max(50_000, 'Maximum supported guest count is 50,000.'),
  venueType: z.enum(['indoor', 'outdoor', 'hybrid'], {
    errorMap: () => ({ message: 'Select Indoor, Outdoor, or Hybrid venue.' }),
  }),
  notes: z
    .string()
    .optional()
    .default('')
    .transform((val) => sanitizeText(val).slice(0, 300)),
});

/**
 * Strict Zod schemas for sanitizing and validating external Gemini LLM JSON payloads.
 */
export const llmMastermindStepSchema = z.object({
  id: z.string().optional().default(''),
  order: z.coerce.number().int().min(1).max(20).optional().default(1),
  title: z.string().transform((v) => sanitizeText(v).slice(0, 120)),
  assignedTo: z.enum(['mastermind', 'workhorse', 'devils_advocate']).catch('workhorse'),
  deliverable: z.enum(['schedule', 'budget', 'checklist', 'audit']).catch('schedule'),
  priority: z.enum(['critical', 'high', 'medium']).catch('high'),
  constraints: z.string().transform((v) => sanitizeText(v).slice(0, 260)),
});

export const llmMastermindResponseSchema = z.object({
  steps: z.array(llmMastermindStepSchema).min(1).max(10),
});

export const llmScheduleItemSchema = z.object({
  id: z.string().optional().default(''),
  startTime: z.string().trim().regex(TIME_24H_REGEX, 'Invalid HH:MM startTime'),
  endTime: z.string().trim().regex(TIME_24H_REGEX, 'Invalid HH:MM endTime'),
  title: z.string().transform((v) => sanitizeText(v).slice(0, 120)),
  owner: z.string().transform((v) => sanitizeText(v).slice(0, 80)),
  location: z.string().transform((v) => sanitizeText(v).slice(0, 100)),
  category: z
    .enum(['setup', 'registration', 'session', 'food', 'activity', 'wrapup'])
    .catch('session'),
  notes: z.string().optional().default('').transform((v) => sanitizeText(v).slice(0, 240)),
});

export const llmBudgetItemSchema = z.object({
  id: z.string().optional().default(''),
  category: z.string().transform((v) => sanitizeText(v).slice(0, 100)),
  allocated: z.coerce.number().finite().min(0).max(100_000_000),
  rationale: z.string().optional().default('').transform((v) => sanitizeText(v).slice(0, 240)),
  isEssential: z.boolean().optional().default(false),
});

export const llmChecklistItemSchema = z.object({
  id: z.string().optional().default(''),
  task: z.string().transform((v) => sanitizeText(v).slice(0, 200)),
  phase: z.enum(['Pre-Event', 'Day-Before', 'Event-Day', 'Post-Event']).catch('Pre-Event'),
  owner: z.string().transform((v) => sanitizeText(v).slice(0, 80)),
  priority: z.enum(['critical', 'high', 'medium']).catch('high'),
  dueOffset: z.string().optional().default('Before event').transform((v) => sanitizeText(v).slice(0, 40)),
  completed: z.boolean().optional().default(false),
});

export const llmWorkhorseResponseSchema = z.object({
  summary: z.string().optional().default('').transform((v) => sanitizeText(v).slice(0, 320)),
  schedule: z.array(llmScheduleItemSchema).min(1).max(24),
  budget: z.array(llmBudgetItemSchema).min(1).max(20),
  checklist: z.array(llmChecklistItemSchema).min(1).max(40),
});

export const llmAuditIssueSchema = z.object({
  id: z.string().optional().default(''),
  severity: z.enum(['critical', 'high', 'medium']).catch('high'),
  category: z.enum(['budget', 'schedule', 'checklist', 'logistics']).catch('logistics'),
  title: z.string().transform((v) => sanitizeText(v).slice(0, 120)),
  description: z.string().transform((v) => sanitizeText(v).slice(0, 300)),
  fixInstruction: z.string().transform((v) => sanitizeText(v).slice(0, 300)),
});

export const llmAdvocateResponseSchema = z.object({
  issues: z.array(llmAuditIssueSchema).max(10).default([]),
});

export interface ValidationResult {
  success: boolean;
  data?: EventInput;
  errors: Partial<Record<keyof EventInput, string>>;
}

export function validateEventInput(raw: unknown): ValidationResult {
  const parsed = eventInputSchema.safeParse(raw);
  if (parsed.success) {
    return {
      success: true,
      data: parsed.data,
      errors: {},
    };
  }

  const errors: Partial<Record<keyof EventInput, string>> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as keyof EventInput | undefined;
    if (field && !errors[field]) {
      errors[field] = issue.message;
    }
  }
  return { success: false, errors };
}

export function validateGeminiApiKey(key: string): { valid: boolean; error?: string } {
  const trimmed = key.trim();
  if (!trimmed) {
    return { valid: true };
  }
  if (trimmed.length < 20 || trimmed.length > 120 || /\s/.test(trimmed)) {
    return {
      valid: false,
      error: 'API key looks invalid. Check that you copied the full Gemini API key with no spaces.',
    };
  }
  return { valid: true };
}
