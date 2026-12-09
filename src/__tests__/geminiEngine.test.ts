import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventInput, MastermindStep, PlanDraft } from '../types/event';

const generateContentMock = vi.fn();

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(() => ({
    models: {
      generateContent: generateContentMock,
    },
  })),
}));

import {
  extractJsonObject,
  isTransientGeminiError,
  runGeminiAdvocate,
  runGeminiMastermind,
  runGeminiWorkhorse,
} from '../agents/geminiEngine';

const sampleInput: EventInput = {
  eventType: 'AI Workshop',
  eventTitle: 'Gemini Agents Lab',
  eventDate: '2026-12-20',
  budget: 25000,
  guestCount: 50,
  venueType: 'indoor',
};

const sampleSteps: MastermindStep[] = [
  {
    id: 'step-1',
    order: 1,
    title: 'Budget Split',
    assignedTo: 'workhorse',
    deliverable: 'budget',
    priority: 'critical',
    constraints: 'Stay within ₹25,000 cap.',
    status: 'completed',
  },
];

describe('Gemini Engine — JSON parsing, retry resilience & schema guards', () => {
  beforeEach(() => {
    generateContentMock.mockReset();
  });

  it('parses clean JSON objects', () => {
    expect(extractJsonObject<{ ok: boolean }>('{"ok":true}')).toEqual({ ok: true });
  });

  it('extracts JSON wrapped in markdown code fences', () => {
    const fenced = '```json\n{"steps":[{"id":"step-1"}]}\n```';
    expect(extractJsonObject<{ steps: Array<{ id: string }> }>(fenced)).toEqual({
      steps: [{ id: 'step-1' }],
    });
  });

  it('extracts JSON surrounded by stray commentary', () => {
    const noisy = 'Here is the plan:\n{"approved": false, "issues": []}\nDone.';
    expect(extractJsonObject<{ approved: boolean; issues: unknown[] }>(noisy)).toEqual({
      approved: false,
      issues: [],
    });
  });

  it('throws cleanly on non-JSON or malformed JSON', () => {
    expect(() => extractJsonObject('No braces here')).toThrow(/non-JSON/i);
    expect(() => extractJsonObject('{invalid json}')).toThrow();
  });

  it('classifies transient 429/503/timeout errors as retryable and 401/403 auth errors as non-retryable', () => {
    expect(isTransientGeminiError(new Error('503 Service Unavailable'))).toBe(true);
    expect(isTransientGeminiError(new Error('429 RESOURCE_EXHAUSTED'))).toBe(true);
    expect(isTransientGeminiError(new Error('Gemini API request timed out.'))).toBe(true);
    expect(isTransientGeminiError(new Error('401 Unauthorized: API key invalid'))).toBe(false);
    expect(isTransientGeminiError(new Error('403 Permission denied'))).toBe(false);
  });

  it('retries transient 503 errors on runGeminiMastermind and validates structured output', async () => {
    generateContentMock
      .mockRejectedValueOnce(new Error('503 Service Unavailable'))
      .mockResolvedValueOnce({
        text: JSON.stringify({
          steps: [
            {
              id: 'step-1',
              order: 1,
              title: 'Architect Budget Cap',
              assignedTo: 'workhorse',
              deliverable: 'budget',
              priority: 'critical',
              constraints: 'Cap ₹25,000 with 10% contingency.',
            },
          ],
        }),
      });

    const steps = await runGeminiMastermind('AIza_test_key_1234567890', 'gemini-2.5-flash', sampleInput, 1);
    expect(generateContentMock).toHaveBeenCalledTimes(2);
    expect(steps).toHaveLength(1);
    expect(steps[0].status).toBe('completed');
    expect(steps[0].title).toBe('Architect Budget Cap');
  });

  it('does not retry 401 authentication errors', async () => {
    generateContentMock.mockRejectedValueOnce(new Error('401 API key not valid'));

    await expect(
      runGeminiMastermind('AIza_bad_key_1234567890', 'gemini-2.5-flash', sampleInput, 1)
    ).rejects.toThrow(/401/i);
    expect(generateContentMock).toHaveBeenCalledTimes(1);
  });

  it('validates and sanitizes runGeminiWorkhorse and runGeminiAdvocate payloads', async () => {
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        summary: '<b>Verified</b> workshop plan',
        schedule: [
          {
            startTime: '08:30',
            endTime: '09:15',
            title: 'Setup & AV Soundcheck',
            owner: 'AV Lead',
            location: 'Lab 1',
            category: 'setup',
            notes: 'Check mics',
          },
        ],
        budget: [{ category: 'Catering', allocated: 10000.6, rationale: 'Lunch', isEssential: true }],
        checklist: [
          {
            task: 'Confirm Wi-Fi',
            phase: 'Day-Before',
            owner: 'IT Lead',
            priority: 'critical',
            dueOffset: 'T-1d',
          },
        ],
      }),
    });

    const draft: PlanDraft = await runGeminiWorkhorse(
      'AIza_test_key_1234567890',
      'gemini-2.5-flash',
      sampleInput,
      sampleSteps,
      1,
      undefined,
      undefined,
      1
    );
    expect(draft.version).toBe(1);
    expect(draft.summary).toBe('Verified workshop plan');
    expect(draft.budget[0].allocated).toBe(10001);

    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        issues: [
          {
            severity: 'high',
            category: 'logistics',
            title: 'Missing Backup HDMI Adapter',
            description: 'Workshop laptops may require USB-C to HDMI adapters.',
            fixInstruction: 'Add spare adapters to AV checklist.',
          },
        ],
      }),
    });

    const issues = await runGeminiAdvocate('AIza_test_key_1234567890', 'gemini-2.5-flash', sampleInput, draft, 1);
    expect(issues).toHaveLength(1);
    expect(issues[0].resolved).toBe(false);
    expect(issues[0].title).toBe('Missing Backup HDMI Adapter');
  });

  it('rejects Gemini output that fails strict Zod schema validation', async () => {
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({ steps: [] }),
    });

    await expect(
      runGeminiMastermind('AIza_test_key_1234567890', 'gemini-2.5-flash', sampleInput, 1)
    ).rejects.toThrow(/schema validation/i);
  });
});
