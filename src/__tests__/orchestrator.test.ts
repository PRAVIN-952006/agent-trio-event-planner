import { describe, expect, it } from 'vitest';
import { runAgentTrio } from '../agents/orchestrator';
import { EVENT_PRESETS } from '../data/presets';
import type { PipelineStage } from '../types/event';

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

      // Verify full 5-stage trio progression including rejection & rework
      expect(stages).toEqual([
        'mastermind_planning',
        'workhorse_draft_v1',
        'advocate_auditing',
        'advocate_rejected',
        'workhorse_rework_v2',
        'advocate_approved',
      ]);

      // Mastermind decomposed into 5 steps
      expect(result.mastermindSteps).toHaveLength(5);

      // Devil's Advocate caught real issues in Draft v1
      expect(result.auditV1.approved).toBe(false);
      expect(result.auditV1.issues.length).toBeGreaterThanOrEqual(3);
      expect(result.auditV1.budgetDelta).toBeGreaterThan(0);
      expect(result.auditV1.clashCount).toBeGreaterThanOrEqual(1);

      // Workhorse v2 fixed 100% of blocking defects and earned approval
      expect(result.auditV2.approved).toBe(true);
      expect(result.auditV2.budgetDelta).toBeLessThanOrEqual(0);
      expect(result.auditV2.clashCount).toBe(0);
      expect(result.auditV2.readinessScore).toBeGreaterThanOrEqual(94);
      expect(result.auditV2.readinessScore).toBeGreaterThan(result.auditV1.readinessScore);
    }
  );
});
