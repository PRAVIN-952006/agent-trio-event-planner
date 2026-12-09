import type {
  AuditIssue,
  AuditReport,
  EventInput,
  PlanDraft,
  ScheduleItem,
} from '../types/event';
import { formatINR, formatTime12h, parseTimeToMinutes } from '../lib/format';

export { rebalanceBudgetToCap } from './budgetRebalancer';

export interface ScheduleClash {
  first: ScheduleItem;
  second: ScheduleItem;
  overlapMinutes: number;
}

/**
 * Detects overlapping schedule items using exact 24h HH:MM minute intervals.
 */
export function detectScheduleClashes(schedule: ScheduleItem[]): ScheduleClash[] {
  const valid = schedule
    .map((item) => ({
      item,
      start: parseTimeToMinutes(item.startTime),
      end: parseTimeToMinutes(item.endTime),
    }))
    .filter(
      (entry): entry is { item: ScheduleItem; start: number; end: number } =>
        entry.start !== null && entry.end !== null && entry.end > entry.start
    )
    .sort((a, b) => a.start - b.start);

  const clashes: ScheduleClash[] = [];
  for (let i = 0; i < valid.length - 1; i++) {
    const current = valid[i];
    const next = valid[i + 1];
    if (current.end > next.start) {
      clashes.push({
        first: current.item,
        second: next.item,
        overlapMinutes: current.end - next.start,
      });
    }
  }
  return clashes;
}

/**
 * Pure-function deterministic Devil's Advocate auditor.
 * Evaluates financial, temporal, feasibility, safety, and operational invariants on any PlanDraft
 * (or live user-edited schedule/budget/checklist).
 */
export function auditPlan(
  input: EventInput,
  plan: Pick<PlanDraft, 'schedule' | 'budget' | 'checklist'>
): AuditReport {
  const issues: AuditIssue[] = [];
  const perGuestCap = input.budget / Math.max(1, input.guestCount);

  // 1. Budget Overrun Check
  const totalBudgetAllocated = plan.budget.reduce(
    (sum, item) => sum + Math.max(0, item.allocated),
    0
  );
  const budgetDelta = totalBudgetAllocated - input.budget;

  if (budgetDelta > 0) {
    const pctOver = ((budgetDelta / input.budget) * 100).toFixed(1);
    issues.push({
      id: 'audit-budget-overrun',
      severity: 'critical',
      category: 'budget',
      title: `Budget Overrun of ${formatINR(budgetDelta)} (+${pctOver}%)`,
      description: `Allocated spend is ${formatINR(totalBudgetAllocated)}, which exceeds the strict cap of ${formatINR(input.budget)} by ${formatINR(budgetDelta)}.`,
      fixInstruction: `Trim non-essential line items (decor/marketing/swag) by ${formatINR(budgetDelta)} so total spend equals or stays below ${formatINR(input.budget)}.`,
      resolved: false,
    });
  }

  // 2. Contingency Reserve Check (target >= 8% of cap)
  const contingencyItem = plan.budget.find((item) =>
    /contingency|buffer|emergency|reserve/i.test(item.category)
  );
  const minContingency = Math.floor(input.budget * 0.08);
  if (!contingencyItem || contingencyItem.allocated < minContingency) {
    const currentAmt = contingencyItem?.allocated ?? 0;
    issues.push({
      id: 'audit-missing-contingency',
      severity: 'high',
      category: 'budget',
      title: 'Missing or Underfunded Contingency Reserve',
      description: `Emergency buffer is ${formatINR(currentAmt)} (recommended minimum: ${formatINR(minContingency)}, ~8–10% of cap) to absorb last-minute vendor or AV spikes.`,
      fixInstruction: `Carve out a dedicated 10% Contingency Reserve (${formatINR(Math.round(input.budget * 0.1))}) inside the ${formatINR(input.budget)} cap.`,
      resolved: false,
    });
  }

  // 3. Per-Guest Food & Feasibility Check
  const cateringItem = plan.budget.find((item) =>
    /food|catering|refreshment|snack|lunch|dinner|beverage|hydration/i.test(item.category)
  );
  const checklistText = plan.checklist.map((c) => c.task.toLowerCase()).join(' ');

  if (perGuestCap < 80) {
    const hasLowCostMitigation = /sponsor|potluck|byo|water dispenser|in-kind|zero-cost/.test(
      checklistText
    );
    if (!hasLowCostMitigation) {
      issues.push({
        id: 'audit-feasibility-tight-cap',
        severity: 'high',
        category: 'logistics',
        title: `Ultra-Tight Per-Guest Cap (${formatINR(Math.floor(perGuestCap))}/guest)`,
        description: `With ${formatINR(input.budget)} across ${input.guestCount} guests (${formatINR(Math.floor(perGuestCap))}/person), standard paid catering is financially infeasible.`,
        fixInstruction:
          'Switch to hydration-only/potluck or secure in-kind food sponsors, and add a sponsor/zero-cost refreshment task to the checklist.',
        resolved: false,
      });
    }
  } else if (cateringItem) {
    const minPerGuest = perGuestCap >= 400 ? 120 : Math.max(25, Math.floor(perGuestCap * 0.22));
    if (cateringItem.allocated / input.guestCount < minPerGuest) {
      const actualPerGuest = Math.round(cateringItem.allocated / input.guestCount);
      issues.push({
        id: 'audit-catering-ratio',
        severity: 'high',
        category: 'budget',
        title: `Underfunded Catering (${formatINR(actualPerGuest)}/guest)`,
        description: `For ${input.guestCount} guests, ${formatINR(cateringItem.allocated)} yields only ${formatINR(actualPerGuest)} per person, risking food shortages.`,
        fixInstruction: `Increase catering allocation to at least ${formatINR(minPerGuest * input.guestCount)} (${formatINR(minPerGuest)}/guest) by trimming lower-priority items.`,
        resolved: false,
      });
    }
  }

  // 4. Schedule Time Clash & Invalid Interval Check
  for (const item of plan.schedule) {
    const start = parseTimeToMinutes(item.startTime);
    const end = parseTimeToMinutes(item.endTime);
    if (start === null || end === null || end <= start) {
      issues.push({
        id: `audit-invalid-time-${item.id}`,
        severity: 'critical',
        category: 'schedule',
        title: `Invalid Time Window in "${item.title}"`,
        description: `Session "${item.title}" has start (${item.startTime}) >= end (${item.endTime}).`,
        fixInstruction: `Adjust "${item.title}" so end time is strictly after start time within the same day (00:00–23:59).`,
        resolved: false,
      });
    }
  }

  const clashes = detectScheduleClashes(plan.schedule);
  for (const clash of clashes) {
    issues.push({
      id: `audit-clash-${clash.first.id}-${clash.second.id}`,
      severity: 'critical',
      category: 'schedule',
      title: `Schedule Overlap (${clash.overlapMinutes} min clash)`,
      description: `"${clash.first.title}" (${formatTime12h(clash.first.startTime)}–${formatTime12h(clash.first.endTime)}) collides with "${clash.second.title}" (${formatTime12h(clash.second.startTime)}–${formatTime12h(clash.second.endTime)}).`,
      fixInstruction: `Shift "${clash.second.title}" to start at least 10 minutes after "${clash.first.title}" ends to eliminate the overlap and add a transition buffer.`,
      resolved: false,
    });
  }

  // 5. Setup / Pre-flight Check in Schedule
  const hasSetupBlock = plan.schedule.some(
    (s) => s.category === 'setup' || /setup|soundcheck|av check|rehearsal/i.test(s.title)
  );
  if (!hasSetupBlock) {
    issues.push({
      id: 'audit-missing-setup',
      severity: 'high',
      category: 'schedule',
      title: 'No Pre-Event Setup & AV Soundcheck Block',
      description:
        'The schedule jumps straight into guest arrival with zero dedicated vendor load-in or AV test window.',
      fixInstruction: 'Add a Setup & AV Soundcheck block before doors open.',
      resolved: false,
    });
  }

  // 6. Critical Operational Checklist Coverage
  const missingCriticalItems: string[] = [];

  if (!/av|audio|mic|projector|soundcheck|power|wi-?fi/.test(checklistText)) {
    missingCriticalItems.push('AV, microphone & backup power/Wi-Fi check');
  }
  if (
    input.guestCount >= 100 &&
    !/security|crowd|permit|fire|marshal|emergency/.test(checklistText)
  ) {
    missingCriticalItems.push(
      `crowd-control marshals & venue safety permit for ${input.guestCount} guests`
    );
  }
  if (
    (input.venueType === 'outdoor' || input.venueType === 'hybrid') &&
    !/rain|weather|tent|canopy|backup/.test(checklistText)
  ) {
    missingCriticalItems.push(`weather/rain backup canopy plan for ${input.venueType} venue`);
  }
  if (!/first[- ]?aid|medical|emergency/.test(checklistText)) {
    missingCriticalItems.push('on-site first-aid kit & emergency contact sheet');
  }

  if (missingCriticalItems.length > 0) {
    issues.push({
      id: 'audit-missing-checklist-critical',
      severity: 'high',
      category: 'checklist',
      title: `Missing ${missingCriticalItems.length} Critical Operational Safeguard${missingCriticalItems.length > 1 ? 's' : ''}`,
      description: `Checklist omits: ${missingCriticalItems.join('; ')}.`,
      fixInstruction: `Add owned, deadline-bound checklist tasks for: ${missingCriticalItems.join(', ')}.`,
      resolved: false,
    });
  }

  // Compute transparent Plan Readiness Score (0–100)
  let score = 100;
  for (const issue of issues) {
    if (issue.severity === 'critical') score -= 22;
    else if (issue.severity === 'high') score -= 12;
    else score -= 6;
  }
  if (issues.length === 0) {
    const hasAllPhases =
      new Set(plan.checklist.map((c) => c.phase)).size >= 4 && plan.schedule.length >= 5;
    score = hasAllPhases ? 98 : 94;
  }
  const readinessScore = Math.max(15, Math.min(100, score));
  const hasBlockingIssues = issues.some(
    (i) => i.severity === 'critical' || i.severity === 'high'
  );

  return {
    issues,
    readinessScore,
    totalBudgetAllocated,
    budgetDelta,
    clashCount: clashes.length,
    approved: !hasBlockingIssues,
  };
}
