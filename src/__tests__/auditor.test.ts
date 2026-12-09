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

  it('flags invalid time windows where endTime <= startTime', () => {
    const invalidDraft: PlanDraft = {
      version: 1,
      summary: 'Bad time',
      budget: [
        { id: 'b1', category: 'Venue', allocated: 90000, rationale: '', isEssential: true },
        { id: 'b2', category: 'Contingency Reserve', allocated: 10000, rationale: '', isEssential: true },
      ],
      schedule: [
        {
          id: 's1',
          startTime: '23:30',
          endTime: '00:15',
          title: 'Late Wrap-Up',
          owner: 'Host',
          location: 'Hall',
          category: 'setup',
          notes: '',
        },
      ],
      checklist: [
        {
          id: 'c1',
          task: 'AV mic check, first-aid kit, weather canopy, crowd security permit',
          phase: 'Day-Before',
          owner: 'Ops',
          priority: 'critical',
          dueOffset: 'T-1d',
          completed: false,
        },
      ],
    };

    const report = auditPlan(sampleInput, invalidDraft);
    expect(report.approved).toBe(false);
    expect(report.issues.some((i) => i.id === 'audit-invalid-time-s1')).toBe(true);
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

  it('detects ultra-tight per-guest feasibility risk (₹5,000 for 500 guests) and approves once mitigated', () => {
    const tightInput: EventInput = {
      eventType: 'Community Meetup',
      eventTitle: 'Open Source Mega Meetup',
      eventDate: '2026-12-22',
      budget: 5000,
      guestCount: 500,
      venueType: 'indoor',
    };

    const unmitigated: PlanDraft = {
      version: 1,
      summary: 'Unmitigated tight plan',
      budget: [
        { id: '1', category: 'Hall & Logistics', allocated: 4500, rationale: '', isEssential: true },
        { id: '2', category: 'Contingency Reserve', allocated: 500, rationale: '', isEssential: true },
      ],
      schedule: [
        {
          id: 's1',
          startTime: '09:00',
          endTime: '09:45',
          title: 'Setup & AV Soundcheck',
          owner: 'AV',
          location: 'Hall',
          category: 'setup',
          notes: '',
        },
      ],
      checklist: [
        {
          id: 'c1',
          task: 'AV mic check, first-aid kit, crowd security permit',
          phase: 'Day-Before',
          owner: 'Ops',
          priority: 'critical',
          dueOffset: 'T-1d',
          completed: false,
        },
      ],
    };

    const reportBefore = auditPlan(tightInput, unmitigated);
    expect(reportBefore.approved).toBe(false);
    expect(reportBefore.issues.some((i) => i.id === 'audit-feasibility-tight-cap')).toBe(true);

    const reportAfter = auditPlan(tightInput, {
      ...unmitigated,
      checklist: [
        ...unmitigated.checklist,
        {
          id: 'c2',
          task: 'Lock in-kind food sponsors and BYO water dispenser stations',
          phase: 'Pre-Event',
          owner: 'Finance',
          priority: 'critical',
          dueOffset: 'T-10d',
          completed: false,
        },
      ],
    });
    expect(reportAfter.approved).toBe(true);
  });

  it('rebalances overspent, contingency-heavy, and ₹1,000 micro-budgets back to the exact cap', () => {
    const standard = rebalanceBudgetToCap(
      [
        { id: '1', category: 'Venue', allocated: 60000, rationale: '', isEssential: true },
        { id: '2', category: 'Food', allocated: 60000, rationale: '', isEssential: true },
      ],
      100000
    );
    expect(standard.reduce((sum, b) => sum + b.allocated, 0)).toBe(100000);

    // Dragging Contingency itself past 70% of cap must still clamp and sum to exact cap
    const hugeContingency = rebalanceBudgetToCap(
      [
        { id: '1', category: 'Venue', allocated: 50000, rationale: '', isEssential: true },
        { id: '2', category: 'Food', allocated: 40000, rationale: '', isEssential: true },
        { id: '3', category: 'Contingency Reserve', allocated: 90000, rationale: '', isEssential: true },
      ],
      100000
    );
    expect(hugeContingency.reduce((sum, b) => sum + b.allocated, 0)).toBe(100000);
    expect(hugeContingency[2].allocated).toBeGreaterThanOrEqual(10000);
    expect(hugeContingency[2].allocated).toBeLessThanOrEqual(20000);

    // Minimum ₹1,000 budget across 5 categories
    const micro = rebalanceBudgetToCap(
      [
        { id: '1', category: 'Venue', allocated: 500, rationale: '', isEssential: true },
        { id: '2', category: 'Food', allocated: 500, rationale: '', isEssential: true },
        { id: '3', category: 'AV', allocated: 500, rationale: '', isEssential: true },
        { id: '4', category: 'Decor', allocated: 500, rationale: '', isEssential: false },
        { id: '5', category: 'Contingency Reserve', allocated: 100, rationale: '', isEssential: true },
      ],
      1000
    );
    expect(micro.reduce((sum, b) => sum + b.allocated, 0)).toBe(1000);
    expect(micro[4].allocated).toBeGreaterThanOrEqual(100);
  });
});
