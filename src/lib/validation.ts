import { z } from 'zod';
import type { EventInput } from '../types/event';

/**
 * Strips HTML tags and control characters from user-provided strings to prevent XSS or injection.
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

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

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
