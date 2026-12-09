import type { ChecklistItem, EventInput, MastermindStep, PlanDraft } from '../types/event';
import { formatINR } from '../lib/format';
import { getArchetype, parseNotesHints } from './demo/archetypes';
import { buildArchetypeBudgetV1, buildArchetypeScheduleV1 } from './demo/templates';
import { reworkPlanToV2 } from './demo/reworker';

/**
 * Generates the 5 structured Mastermind task decomposition steps for any event brief.
 */
export function generateDemoMastermindSteps(input: EventInput): MastermindStep[] {
  const perGuest = Math.round(input.budget / input.guestCount);
  const tightRatioNote =
    perGuest < 80 ? ' Ultra-tight cap: prioritize zero-cost/sponsor refreshments.' : '';

  return [
    {
      id: 'step-1',
      order: 1,
      title: 'Architect Budget Cap & Cost Guardrails',
      assignedTo: 'workhorse',
      deliverable: 'budget',
      priority: 'critical',
      constraints: `Hard cap ${formatINR(input.budget)} (${formatINR(perGuest)}/guest for ${input.guestCount} guests); reserve >=10% contingency.${tightRatioNote}`,
      status: 'completed',
    },
    {
      id: 'step-2',
      order: 2,
      title: 'Sequence Run-of-Show & Transition Buffers',
      assignedTo: 'workhorse',
      deliverable: 'schedule',
      priority: 'critical',
      constraints: `Tailored ${input.eventType} timeline on ${input.eventDate} with setup, arrival, core program, dining, and wrap-up; zero overlaps.`,
      status: 'completed',
    },
    {
      id: 'step-3',
      order: 3,
      title: 'Compile Phased Operations & Safety Checklist',
      assignedTo: 'workhorse',
      deliverable: 'checklist',
      priority: 'high',
      constraints: `Pre-Event, Day-Before, Event-Day & Post-Event tasks tailored to ${input.venueType} venue and ${input.guestCount} guests.`,
      status: 'completed',
    },
    {
      id: 'step-4',
      order: 4,
      title: 'Adversarial Audit for Overruns, Clashes & Blind Spots',
      assignedTo: 'devils_advocate',
      deliverable: 'audit',
      priority: 'critical',
      constraints:
        'Reject Draft v1 if spend > cap, any time windows collide, contingency < 8%, per-guest ratio is infeasible, or safety/AV/weather safeguards are missing.',
      status: 'completed',
    },
    {
      id: 'step-5',
      order: 5,
      title: 'Apply Revision Tickets & Certify Final Plan v2',
      assignedTo: 'workhorse',
      deliverable: 'audit',
      priority: 'high',
      constraints:
        'Resolve 100% of critical/high Devil’s Advocate tickets and achieve Plan Readiness Score >= 90/100.',
      status: 'completed',
    },
  ];
}

/**
 * Generates a realistic Workhorse Draft v1 that mirrors real-world first-draft AI pitfalls
 * (slight budget overrun, a real schedule overlap, missing contingency & venue/scale blind spots)
 * so Devil's Advocate catches concrete flaws and forces a genuine Workhorse v2 rework.
 */
export function generateDemoDraftV1(input: EventInput): PlanDraft {
  const archetype = getArchetype(input.eventType);
  const hints = parseNotesHints(input.notes);

  const checklistV1: ChecklistItem[] = [
    {
      id: 'chk-1',
      task: 'Lock venue booking and confirm final guest headcount',
      phase: 'Pre-Event',
      owner: 'Event Lead',
      priority: 'critical',
      dueOffset: 'T-14 days',
      completed: false,
    },
    {
      id: 'chk-2',
      task: hints.dietaryNote
        ? `Finalize catering (${hints.dietaryNote}) and serving headcount for ${input.guestCount} guests`
        : `Finalize catering menu, dietary options, and serving headcount for ${input.guestCount} guests`,
      phase: 'Pre-Event',
      owner: 'Hospitality Lead',
      priority: 'high',
      dueOffset: 'T-7 days',
      completed: false,
    },
    {
      id: 'chk-3',
      task: 'Send digital invites, venue map pin, and schedule to guests',
      phase: 'Pre-Event',
      owner: 'Comms Lead',
      priority: 'high',
      dueOffset: 'T-5 days',
      completed: false,
    },
    {
      id: 'chk-4',
      task: 'Confirm vendor arrival slots and print signage/badges',
      phase: 'Day-Before',
      owner: 'Operations Lead',
      priority: 'high',
      dueOffset: 'T-1 day',
      completed: false,
    },
    {
      id: 'chk-5',
      task: 'Set up registration desk and welcome signage',
      phase: 'Event-Day',
      owner: 'Registration Lead',
      priority: 'high',
      dueOffset: 'T-1 hour',
      completed: false,
    },
    {
      id: 'chk-6',
      task: 'Settle vendor invoices and collect guest feedback survey',
      phase: 'Post-Event',
      owner: 'Finance Lead',
      priority: 'medium',
      dueOffset: 'T+1 day',
      completed: false,
    },
  ];

  return {
    version: 1,
    summary: `Initial Draft v1 for ${input.eventTitle} (${input.guestCount} guests, ${formatINR(input.budget)} cap). Pending Devil’s Advocate audit.`,
    schedule: buildArchetypeScheduleV1(archetype, input, hints.targetHours),
    budget: buildArchetypeBudgetV1(archetype, input, hints.dietaryNote),
    checklist: checklistV1,
  };
}

/**
 * Workhorse Revision v2 facade delegating to the deterministic revision engine.
 */
export function generateDemoVerifiedV2(input: EventInput, draftV1: PlanDraft): PlanDraft {
  return reworkPlanToV2(input, draftV1);
}
