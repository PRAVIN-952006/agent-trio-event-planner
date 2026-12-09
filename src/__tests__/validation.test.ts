import { describe, expect, it } from 'vitest';
import {
  llmWorkhorseResponseSchema,
  sanitizeErrorMessage,
  sanitizeText,
  validateEventInput,
  validateGeminiApiKey,
} from '../lib/validation';

describe('Zod validation, LLM schema guards & XSS sanitization', () => {
  it('strips HTML tags and control characters from text inputs', () => {
    expect(sanitizeText('<script>alert(1)</script> College\x00\x07   Fest ')).toBe(
      'alert(1) College Fest'
    );
  });

  it('redacts API keys, bearer tokens, and stack traces from error messages', () => {
    const err = new Error(
      'Request failed with AIzaSySecretKey1234567890 and Bearer tok_abc.123\n    at internal.ts:42'
    );
    const safe = sanitizeErrorMessage(err);
    expect(safe).not.toContain('AIzaSySecretKey1234567890');
    expect(safe).not.toContain('tok_abc.123');
    expect(safe).not.toContain('internal.ts');
    expect(safe).toContain('[REDACTED_KEY]');
    expect(safe).toContain('Bearer [REDACTED]');
  });

  it('accepts valid event input including min/max boundary values', () => {
    const minValid = validateEventInput({
      eventType: '<b>AI Workshop</b>',
      eventTitle: 'Gemini Agents Lab',
      eventDate: '2026-12-20',
      budget: '1000',
      guestCount: '5',
      venueType: 'indoor',
      notes: 'Requires projector & Wi-Fi',
    });

    expect(minValid.success).toBe(true);
    expect(minValid.data?.eventType).toBe('AI Workshop');
    expect(minValid.data?.budget).toBe(1000);
    expect(minValid.data?.guestCount).toBe(5);

    const maxValid = validateEventInput({
      eventType: 'National Tech Summit',
      eventTitle: 'India DevFest 2026',
      eventDate: '2026-12-31',
      budget: 50000000,
      guestCount: 50000,
      venueType: 'hybrid',
    });
    expect(maxValid.success).toBe(true);
  });

  it('rejects budgets below ₹1,000, non-integers, invalid dates, and too few guests', () => {
    const result = validateEventInput({
      eventType: 'A',
      eventTitle: 'No',
      eventDate: '2026-02-31',
      budget: 500,
      guestCount: 2,
      venueType: 'indoor',
    });

    expect(result.success).toBe(false);
    expect(result.errors.eventType).toBeDefined();
    expect(result.errors.eventTitle).toBeDefined();
    expect(result.errors.eventDate).toBeDefined();
    expect(result.errors.budget).toBeDefined();
    expect(result.errors.guestCount).toBeDefined();
  });

  it('validates and sanitizes external LLM Workhorse JSON responses strictly', () => {
    const valid = llmWorkhorseResponseSchema.safeParse({
      summary: '<b>Verified</b> plan',
      schedule: [
        {
          startTime: '09:00',
          endTime: '10:00',
          title: '<img src=x onerror=alert(1)>Keynote',
          owner: 'Lead',
          location: 'Hall',
          category: 'session',
          notes: 'Ready',
        },
      ],
      budget: [{ category: 'Venue', allocated: 10000, rationale: 'Hall', isEssential: true }],
      checklist: [
        {
          task: 'Test AV',
          phase: 'Day-Before',
          owner: 'AV Lead',
          priority: 'critical',
          dueOffset: 'T-1d',
        },
      ],
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.summary).toBe('Verified plan');
      expect(valid.data.schedule[0].title).toBe('Keynote');
    }

    const invalidTime = llmWorkhorseResponseSchema.safeParse({
      schedule: [
        {
          startTime: '9am',
          endTime: '10am',
          title: 'Bad time',
          owner: 'Lead',
          location: 'Hall',
          category: 'session',
        },
      ],
      budget: [{ category: 'Venue', allocated: 10000 }],
      checklist: [{ task: 'Test', phase: 'Pre-Event', owner: 'Ops', priority: 'high' }],
    });
    expect(invalidTime.success).toBe(false);
  });

  it('validates Gemini API keys safely while allowing blank demo mode', () => {
    expect(validateGeminiApiKey('').valid).toBe(true);
    expect(validateGeminiApiKey('short').valid).toBe(false);
    expect(validateGeminiApiKey('AIzaSyA valid key with spaces 12345').valid).toBe(false);
    expect(validateGeminiApiKey('AIzaSyA_valid_length_sample_key_123456').valid).toBe(true);
  });
});
