import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildPlanCacheKey,
  clearPlanCache,
  getCachedPlan,
  setCachedPlan,
} from '../agents/cache';
import {
  buildDiffEntries,
  markIssuesResolved,
  mergeAuditIssues,
} from '../agents/diff';
import { auditPlan } from '../agents/auditor';
import { generateDemoDraftV1, generateDemoVerifiedV2 } from '../agents/demoEngine';
import type { AuditIssue, EventInput, TrioRunResult } from '../types/event';

const BASE_INPUT: EventInput = {
  eventType: 'College Tech Fest',
  eventTitle: 'SyntaxFest 2026',
  eventDate: '2026-12-20',
  budget: 150000,
  guestCount: 250,
  venueType: 'hybrid',
  notes: 'Include robotics showcase',
};

describe('LRU Plan Cache (src/agents/cache.ts)', () => {
  beforeEach(() => {
    clearPlanCache();
  });

  it('normalizes whitespace and casing when building cache keys', () => {
    const keyA = buildPlanCacheKey(BASE_INPUT, 'demo', 'deterministic');
    const keyB = buildPlanCacheKey(
      {
        ...BASE_INPUT,
        eventType: '  college tech fest  ',
        eventTitle: '  SYNTAXFEST 2026 ',
        notes: '  INCLUDE ROBOTICS SHOWCASE ',
      },
      'demo',
      'deterministic'
    );
    expect(keyA).toBe(keyB);
  });

  it('enforces 20-entry LRU bound and refreshes recency on cache hit', () => {
    const makeStub = (id: number) =>
      ({ generatedAt: `2026-12-09T12:00:${String(id).padStart(2, '0')}Z` }) as unknown as TrioRunResult;

    for (let i = 0; i < 20; i += 1) {
      setCachedPlan(`key-${i}`, makeStub(i));
    }

    // Touch key-0 so key-1 becomes the least recently used entry
    expect(getCachedPlan('key-0')?.generatedAt).toBe('2026-12-09T12:00:00Z');

    // Adding a 21st entry should evict key-1 while preserving key-0
    setCachedPlan('key-20', makeStub(20));
    expect(getCachedPlan('key-1')).toBeUndefined();
    expect(getCachedPlan('key-0')?.generatedAt).toBe('2026-12-09T12:00:00Z');
    expect(getCachedPlan('key-20')?.generatedAt).toBe('2026-12-09T12:00:20Z');
  });
});

describe('Audit Diff & Resolution Helpers (src/agents/diff.ts)', () => {
  it('deduplicates LLM issues by category + title prefix and caps at 6 issues', () => {
    const deterministic: AuditIssue[] = [
      {
        id: 'det-1',
        severity: 'critical',
        category: 'budget',
        title: 'Budget exceeds hard cap by ₹20,000',
        description: 'Over budget.',
        fixInstruction: 'Rebalance.',
        resolved: false,
      },
    ];
    const llmIssues: AuditIssue[] = [
      {
        id: 'dup-1',
        severity: 'high',
        category: 'budget',
        title: 'Budget exceeds hard cap (LLM duplicate)',
        description: 'Duplicate.',
        fixInstruction: 'Rebalance.',
        resolved: false,
      },
      ...Array.from({ length: 8 }, (_, idx) => ({
        id: `extra-${idx}`,
        severity: 'high' as const,
        category: 'logistics' as const,
        title: `Risk #${idx}: distinct operational safeguard missing`,
        description: 'Risk detail.',
        fixInstruction: 'Mitigate risk.',
        resolved: false,
      })),
    ];

    const merged = mergeAuditIssues(deterministic, llmIssues);
    expect(merged).toHaveLength(6);
    expect(merged.some((i) => i.id === 'dup-1')).toBe(false);
    expect(merged[0].id).toBe('det-1');
  });

  it('marks v1 issues resolved with category-specific notes and builds 4 improved diff metrics', () => {
    const draftV1 = generateDemoDraftV1(BASE_INPUT);
    const auditV1 = auditPlan(BASE_INPUT, draftV1);
    const verifiedV2 = generateDemoVerifiedV2(BASE_INPUT, draftV1);
    const auditV2 = auditPlan(BASE_INPUT, verifiedV2);

    const resolved = markIssuesResolved(auditV1.issues, BASE_INPUT, verifiedV2, auditV2);
    expect(resolved.length).toBeGreaterThan(0);
    expect(resolved.every((item) => item.resolved && Boolean(item.resolutionNote))).toBe(true);

    const diff = buildDiffEntries(BASE_INPUT, draftV1, auditV1, verifiedV2, auditV2);
    expect(diff).toHaveLength(4);
    expect(diff.map((d) => d.label)).toEqual([
      'Total Allocated Spend',
      'Contingency Reserve',
      'Schedule Time Clashes',
      'Plan Readiness Score',
    ]);
    expect(diff.every((d) => d.improved)).toBe(true);
  });
});
