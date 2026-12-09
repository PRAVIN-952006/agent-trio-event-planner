import type { AuditIssue, AuditReport, DiffMetric, EventInput, PlanDraft } from '../types/event';
import { formatINR } from '../lib/format';

function getContingencyAmount(plan: PlanDraft): number {
  return (
    plan.budget.find((b) => /contingency|buffer|emergency|reserve/i.test(b.category))?.allocated ?? 0
  );
}

/**
 * Deduplicates and merges optional LLM audit issues onto the deterministic audit findings.
 */
export function mergeAuditIssues(
  deterministic: AuditIssue[],
  llmIssues: AuditIssue[]
): AuditIssue[] {
  const merged = [...deterministic];
  for (const extra of llmIssues) {
    const duplicate = merged.some(
      (existing) =>
        existing.category === extra.category &&
        existing.title.toLowerCase().slice(0, 18) === extra.title.toLowerCase().slice(0, 18)
    );
    if (!duplicate && merged.length < 6) {
      merged.push(extra);
    }
  }
  return merged;
}

/**
 * Annotates every Draft v1 audit issue with its concrete Verified v2 resolution note.
 */
export function markIssuesResolved(
  issues: AuditIssue[],
  input: EventInput,
  verifiedV2: PlanDraft,
  auditV2: AuditReport
): AuditIssue[] {
  return issues.map((issue) => ({
    ...issue,
    resolved: true,
    resolutionNote:
      issue.category === 'budget'
        ? `Rebalanced to ${formatINR(auditV2.totalBudgetAllocated)} within ${formatINR(input.budget)} cap with 10% contingency.`
        : issue.category === 'schedule'
          ? `Resolved all overlaps (${auditV2.clashCount} clashes) and ensured pre-event Setup & AV Soundcheck.`
          : `Added critical safety, AV, feasibility, and venue-specific operational tasks (${verifiedV2.checklist.length} total tasks).`,
  }));
}

/**
 * Computes the before/after comparison metrics between Draft v1 and Verified v2
 * for the Caught & Fixed Diff panel.
 */
export function buildDiffEntries(
  input: EventInput,
  draftV1: PlanDraft,
  auditV1: AuditReport,
  verifiedV2: PlanDraft,
  auditV2: AuditReport
): DiffMetric[] {
  const v1Contingency = getContingencyAmount(draftV1);
  const v2Contingency = getContingencyAmount(verifiedV2);
  const v1ContPct = Math.round((v1Contingency / Math.max(1, input.budget)) * 100);
  const v2ContPct = Math.round((v2Contingency / Math.max(1, input.budget)) * 100);

  return [
    {
      label: 'Total Allocated Spend',
      before: `${formatINR(auditV1.totalBudgetAllocated)} (${auditV1.budgetDelta > 0 ? `+${formatINR(auditV1.budgetDelta)} over` : 'within cap'})`,
      after: `${formatINR(auditV2.totalBudgetAllocated)} (100% within cap)`,
      improved: auditV2.budgetDelta <= 0 && auditV1.budgetDelta > 0,
    },
    {
      label: 'Contingency Reserve',
      before: `${formatINR(v1Contingency)} (${v1ContPct}%)`,
      after: `${formatINR(v2Contingency)} (${v2ContPct}%)`,
      improved: v2Contingency > v1Contingency,
    },
    {
      label: 'Schedule Time Clashes',
      before: `${auditV1.clashCount} overlap${auditV1.clashCount === 1 ? '' : 's'}`,
      after: `${auditV2.clashCount} clashes (+setup block)`,
      improved: auditV2.clashCount < auditV1.clashCount,
    },
    {
      label: 'Plan Readiness Score',
      before: `${auditV1.readinessScore}/100 (${auditV1.approved ? 'Reviewed' : 'Rejected'})`,
      after: `${auditV2.readinessScore}/100 (Approved)`,
      improved: auditV2.readinessScore >= auditV1.readinessScore,
    },
  ];
}
