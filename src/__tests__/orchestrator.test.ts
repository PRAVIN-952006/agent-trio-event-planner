import { describe, expect, it } from 'vitest';
import { runAgentTrio } from '../agents/orchestrator';
import { EVENT_PRESETS } from '../data/presets';
import { parseTimeToMinutes } from '../lib/format';
import type { EventInput, PipelineStage } from '../types/event';

describe('3-Agent Trio Orchestrator (Mastermind -> Workhorse -> Devil’s Advocate -> Rework v2)', () => {
  it.each(EVENT_PRESETS)(
    'executes full rejection & rework loop cleanly for preset: $label',
    async (preset) => {
      const stages: PipelineStage[] = [];
      const result = await runAgentTrio(
        preset.input,
        { stepDelayMs: 0 },
        {
          onStageChange: (stage) => {
            stages.push(stage);
          },
        }
      );

      expect(stages).toEqual([
        'mastermind_planning',
        'workhorse_draft_v1',
        'advocate_auditing',
        'advocate_rejected',
        'workhorse_rework_v2',
        'advocate_approved',
      ]);

      expect(result.mastermindSteps).toHaveLength(5);
      expect(result.auditV1.approved).toBe(false);
      expect(result.auditV1.issues.length).toBeGreaterThanOrEqual(3);
      expect(result.auditV1.budgetDelta).toBeGreaterThan(0);
      expect(result.auditV1.clashCount).toBeGreaterThanOrEqual(1);

      expect(result.auditV2.approved).toBe(true);
      expect(result.auditV2.budgetDelta).toBeLessThanOrEqual(0);
      expect(result.auditV2.clashCount).toBe(0);
      expect(result.auditV2.readinessScore).toBeGreaterThanOrEqual(94);
      expect(result.auditV2.readinessScore).toBeGreaterThan(result.auditV1.readinessScore);
    }
  );

  it('handles adversarial extreme scenario: ₹5,000 budget for 500 guests (₹10/guest)', async () => {
    const extremeInput: EventInput = {
      eventType: 'Community Charity Drive',
      eventTitle: 'Mega Campus Book & Blood Drive',
      eventDate: '2026-12-25',
      budget: 5000,
      guestCount: 500,
      venueType: 'outdoor',
      notes: 'Zero-cost community event with student volunteers and water stations',
    };

    const result = await runAgentTrio(extremeInput, { stepDelayMs: 0 });
    expect(result.auditV1.approved).toBe(false);
    expect(
      result.auditV1.issues.some((i) => i.id === 'audit-feasibility-tight-cap')
    ).toBe(true);

    // v2 must converge cleanly within exact ₹5,000 cap with sponsor/BYO mitigation & weather/crowd tasks
    expect(result.auditV2.approved).toBe(true);
    expect(result.auditV2.totalBudgetAllocated).toBe(5000);
    expect(result.auditV2.clashCount).toBe(0);
    expect(
      result.verifiedV2.checklist.some((c) => /sponsor|byo|water dispenser/i.test(c.task))
    ).toBe(true);
  });

  it('handles minimum boundary event (₹1,000 cap, 5 guests) and 2-hour Wedding custom notes', async () => {
    const microInput: EventInput = {
      eventType: 'Micro Study Meetup',
      eventTitle: '5-Person Paper Reading Club',
      eventDate: '2026-12-18',
      budget: 1000,
      guestCount: 5,
      venueType: 'indoor',
    };
    const microRes = await runAgentTrio(microInput, { stepDelayMs: 0 });
    expect(microRes.auditV2.approved).toBe(true);
    expect(microRes.auditV2.totalBudgetAllocated).toBe(1000);

    const weddingInput: EventInput = {
      eventType: 'Intimate Wedding',
      eventTitle: 'Meera & Karthik Intimate Ceremony',
      eventDate: '2026-12-28',
      budget: 250000,
      guestCount: 120,
      venueType: 'outdoor',
      notes: '2-hour evening wedding ceremony with vegetarian dinner and live stream',
    };
    const weddingRes = await runAgentTrio(weddingInput, { stepDelayMs: 0 });
    expect(weddingRes.auditV2.approved).toBe(true);
    expect(weddingRes.auditV2.clashCount).toBe(0);
    expect(
      weddingRes.verifiedV2.schedule.some((s) => /ceremony|vows/i.test(s.title))
    ).toBe(true);
    expect(
      weddingRes.verifiedV2.checklist.some((c) => /live broadcast|test stream/i.test(c.task))
    ).toBe(true);
    // Verify no midnight wrap-around
    for (const block of weddingRes.verifiedV2.schedule) {
      const start = parseTimeToMinutes(block.startTime) ?? 0;
      const end = parseTimeToMinutes(block.endTime) ?? 0;
      expect(end).toBeGreaterThan(start);
      expect(end).toBeLessThanOrEqual(23 * 60 + 55);
    }
  });

  it('tailors Corporate Offsite domain blocks without birthday boilerplate', async () => {
    const corpInput: EventInput = {
      eventType: 'Corporate Offsite',
      eventTitle: 'Q1 Engineering Leadership Offsite',
      eventDate: '2026-12-21',
      budget: 180000,
      guestCount: 80,
      venueType: 'indoor',
    };

    const result = await runAgentTrio(corpInput, { stepDelayMs: 0 });
    expect(result.auditV2.approved).toBe(true);
    const titles = result.verifiedV2.schedule.map((s) => s.title).join(' ');
    expect(titles).toMatch(/Keynote|Breakout|Leadership/i);
    expect(titles).not.toMatch(/Cake Cutting|Balloon/i);
  });

  it('reuses bounded LRU plan cache on identical briefs and replays all 6 pipeline stages', async () => {
    const input = EVENT_PRESETS[1].input;
    const first = await runAgentTrio(input, { stepDelayMs: 0, bypassCache: true });

    const replayedStages: PipelineStage[] = [];
    const second = await runAgentTrio(
      input,
      { stepDelayMs: 500 },
      {
        onStageChange: (stage) => {
          replayedStages.push(stage);
        },
      }
    );

    expect(replayedStages).toEqual([
      'mastermind_planning',
      'workhorse_draft_v1',
      'advocate_auditing',
      'advocate_rejected',
      'workhorse_rework_v2',
      'advocate_approved',
    ]);
    expect(second.auditV2.readinessScore).toBe(first.auditV2.readinessScore);
    expect(second.verifiedV2.schedule).toEqual(first.verifiedV2.schedule);
  });
});
