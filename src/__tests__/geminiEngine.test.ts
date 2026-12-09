import { describe, expect, it } from 'vitest';
import { extractJsonObject } from '../agents/geminiEngine';

describe('Gemini JSON extractor', () => {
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
});
