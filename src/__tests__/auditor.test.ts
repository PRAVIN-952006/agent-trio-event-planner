import { describe, expect, it } from 'vitest';
import {
  auditPlan,
  detectScheduleClashes,
  rebalanceBudgetToCap,
} from '../agents/auditor';
import type { EventInput, PlanDraft } from '../types/event';

const sampleInput: EventInput = {
  eventType: 'College Tech Fest',
  eventTitle: 'TechFest 2026',
  eventDate: '2026-12-20',
  budget: 100000,
  guestCount: 200,
  venueType: 'hybrid',
};

describe("Devil's Advocate deterministic auditor", () => {
  it('detects overlapping schedule intervals accurately', () => {
    const clashes = detectScheduleClashes([
      {
        id: '1',
        startTime: '09:00',
        endTime: '10:00',
        title: 'Check-In',
        owner: 'Ops',
        location: 'Lobby',
        category: 'registration',
        notes: '',
      },
      {
        id: '2',
        startTime: '09:45',
        endTime: '10:45',
        title: 'Keynote',
        owner: 'Host',
        location: 'Hall',
        category: 'session',
        notes: '',
      },
    ]);

    expect(clashes).toHaveLength(1);
    expect(clashes[0].overlapMinutes).toBe(15);
  });

  it('flags budget overrun, missing contingency, time clash, missing setup, and missing safety tasks', () => {
    const flawedDraft: PlanDraft = {
      version: 1,
      summary: 'Flawed draft',
      budget: [
        {
          id: 'b1',
          category: 'Venue',
          allocated: 70000,
          rationale: 'Hall',
          isEssential: true,
        },
        {
          id: 'b2',
          category: 'Food & Catering',
          allocated: 45000,
          rationale: 'Lunch',
          isEssential: true,
        },
      ],
      schedule: [
        {
          id: 's1',
          startTime: '09:00',
          endTime: '10:00',
          title: 'Registration',
          owner: 'Desk',
          location: 'Gate',
          category: 'registration',
          notes: '',
        },
        {
          id: 's2',
          startTime: '09:30',
          endTime: '10:30',
          title: 'Opening Talk',
          owner: 'Lead',
          location: 'Hall',
          category: 'session',
          notes: '',
        },
      ],
      checklist: [
        {
          id: 'c1',
          task: 'Send invitations',
          phase: 'Pre-Event',
          owner: 'Comms',
          priority: 'medium',
          dueOffset: 'T-7d',
          completed: false,
        },
      ],
    };

    const report = auditPlan(sampleInput, flawedDraft);
    expect(report.approved).toBe(false);
    expect(report.budgetDelta).toBe(15000);
    expect(report.clashCount).toBe(1);
    expect(report.issues.some((i) => i.id === 'audit-budget-overrun')).toBe(true);
    expect(report.issues.some((i) => i.id === 'audit-missing-contingency')).toBe(true);
    expect(report.issues.some((i) => i.id === 'audit-missing-setup')).toBe(true);
    expect(report.issues.some((i) => i.id === 'audit-missing-checklist-critical')).toBe(true);
  });

  it('rebalances an overspent budget back to the exact cap', () => {
    const rebalanced = rebalanceBudgetToCap(
      [
        { id: '1', category: 'Venue', allocated: 60000, rationale: '', isEssential: true },
        { id: '2', category: 'Food', allocated: 60000, rationale: '', isEssential: true },
      ],
      100000
    );
    const total = rebalanced.reduce((sum, b) => sum + b.allocated, 0);
    expect(total).toBe(100000);
  });
});
