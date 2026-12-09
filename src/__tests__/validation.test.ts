import { describe, expect, it } from 'vitest';
import {
  sanitizeText,
  validateEventInput,
  validateGeminiApiKey,
} from '../lib/validation';

describe('Zod validation & XSS sanitization', () => {
  it('strips HTML tags and control characters from text inputs', () => {
    expect(sanitizeText('<script>alert(1)</script> College   Fest ')).toBe(
      'alert(1) College Fest'
    );
  });

  it('accepts valid event input and returns sanitized values', () => {
    const result = validateEventInput({
      eventType: '<b>AI Workshop</b>',
      eventTitle: 'Gemini Agents Lab',
      eventDate: '2026-12-20',
      budget: '25000',
      guestCount: '60',
      venueType: 'indoor',
      notes: 'Requires projector & Wi-Fi',
    });

    expect(result.success).toBe(true);
    expect(result.data?.eventType).toBe('AI Workshop');
    expect(result.data?.budget).toBe(25000);
    expect(result.data?.guestCount).toBe(60);
  });

  it('rejects budgets below ₹1,000, invalid dates, and too few guests', () => {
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

  it('validates Gemini API keys safely while allowing blank demo mode', () => {
    expect(validateGeminiApiKey('').valid).toBe(true);
    expect(validateGeminiApiKey('short').valid).toBe(false);
    expect(validateGeminiApiKey('AIzaSyA_valid_length_sample_key_123456').valid).toBe(true);
  });
});
