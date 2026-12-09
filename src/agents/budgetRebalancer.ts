import type { BudgetItem } from '../types/event';

/**
 * Rebalances any budget array cleanly back to the exact budget cap
 * while protecting any Contingency Reserve between 10% and 20% of the cap.
 * Guarantees sum(allocated) === cap for all valid budgets (including small caps like ₹1,000).
 */
export function rebalanceBudgetToCap(budget: BudgetItem[], cap: number): BudgetItem[] {
  if (budget.length === 0 || cap <= 0) return budget;

  const step = cap < 5000 ? 50 : 100;
  const roundToStep = (val: number) => Math.round(val / step) * step;

  const contingencyIdx = budget.findIndex((item) =>
    /contingency|buffer|emergency|reserve/i.test(item.category)
  );

  const minContingency = Math.max(Math.ceil(cap * 0.1), roundToStep(cap * 0.1));
  const maxContingency = Math.max(minContingency, Math.floor(cap * 0.2));
  const protectedContingency =
    contingencyIdx >= 0
      ? Math.min(maxContingency, Math.max(minContingency, budget[contingencyIdx].allocated))
      : 0;

  const remainingCap = Math.max(0, cap - protectedContingency);
  const nonContingencyIndices = budget
    .map((_, idx) => idx)
    .filter((idx) => idx !== contingencyIdx);

  if (nonContingencyIndices.length === 0) {
    return budget.map((item, idx) =>
      idx === contingencyIdx ? { ...item, allocated: cap } : item
    );
  }

  const nonContingencyTotal = nonContingencyIndices.reduce(
    (sum, idx) => sum + Math.max(0, budget[idx].allocated),
    0
  );

  const result = budget.map((item) => ({ ...item }));
  if (contingencyIdx >= 0) {
    result[contingencyIdx].allocated = protectedContingency;
  }

  let running = 0;
  for (let i = 0; i < nonContingencyIndices.length; i++) {
    const idx = nonContingencyIndices[i];
    const isLast = i === nonContingencyIndices.length - 1;
    if (isLast) {
      result[idx].allocated = Math.max(0, remainingCap - running);
    } else {
      const share =
        nonContingencyTotal > 0
          ? (Math.max(0, budget[idx].allocated) / nonContingencyTotal) * remainingCap
          : remainingCap / nonContingencyIndices.length;
      const scaled = Math.min(remainingCap - running, Math.max(0, roundToStep(share)));
      result[idx].allocated = scaled;
      running += scaled;
    }
  }

  // Final exact-cap guard in case rounding pushed total off by a few rupees
  const finalTotal = result.reduce((sum, item) => sum + item.allocated, 0);
  const diff = cap - finalTotal;
  if (diff !== 0) {
    const adjustIdx = nonContingencyIndices[nonContingencyIndices.length - 1];
    result[adjustIdx].allocated = Math.max(0, result[adjustIdx].allocated + diff);
  }

  return result;
}
