import { memo } from 'react';
import type { BudgetItem } from '../../types/event';
import { formatINR } from '../../lib/format';

const BAR_COLORS = [
  'bg-indigo-600',
  'bg-emerald-600',
  'bg-amber-500',
  'bg-violet-600',
  'bg-sky-600',
  'bg-rose-500',
  'bg-teal-600',
];

interface BudgetTabProps {
  budget: BudgetItem[];
  budgetCap: number;
  totalAllocated: number;
  budgetDelta: number;
  isOverBudget: boolean;
  onSliderChange: (id: string, value: number) => void;
}

export const BudgetTab = memo(function BudgetTab({
  budget,
  budgetCap,
  totalAllocated,
  budgetDelta,
  isOverBudget,
  onSliderChange,
}: BudgetTabProps) {
  return (
    <div
      id="panel-budget"
      role="tabpanel"
      aria-labelledby="tab-budget"
      className="mt-5 space-y-5"
    >
      {/* Budget KPI Summary */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold text-slate-600">Budget Cap</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{formatINR(budgetCap)}</p>
        </div>
        <div
          className={`rounded-xl border p-4 ${
            isOverBudget ? 'border-rose-300 bg-rose-50' : 'border-emerald-200 bg-emerald-50/60'
          }`}
        >
          <p className="text-xs font-semibold text-slate-600">Current Allocated Spend</p>
          <p
            className={`mt-1 text-xl font-bold ${
              isOverBudget ? 'text-rose-800' : 'text-emerald-800'
            }`}
          >
            {formatINR(totalAllocated)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold text-slate-600">
            {isOverBudget ? 'Overrun Amount' : 'Remaining Headroom'}
          </p>
          <p
            className={`mt-1 text-xl font-bold ${
              isOverBudget ? 'text-rose-700' : 'text-slate-900'
            }`}
          >
            {isOverBudget ? `+${formatINR(budgetDelta)}` : formatINR(Math.abs(budgetDelta))}
          </p>
        </div>
      </div>

      {/* Stacked Allocation Bar */}
      <div>
        <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
          <span>
            Interactive Budget Allocation (Drag any slider to stress-test Devil’s Advocate)
          </span>
          <span>{Math.round((totalAllocated / Math.max(1, budgetCap)) * 100)}% of cap</span>
        </div>
        <div
          className="mt-2 flex h-4 w-full overflow-hidden rounded-full bg-slate-200"
          aria-hidden="true"
        >
          {budget.map((item, idx) => {
            const widthPct = Math.min(100, (item.allocated / Math.max(1, totalAllocated)) * 100);
            return (
              <div
                key={item.id}
                style={{ width: `${widthPct}%` }}
                className={`${BAR_COLORS[idx % BAR_COLORS.length]} transition-all`}
                title={`${item.category}: ${formatINR(item.allocated)}`}
              />
            );
          })}
        </div>
      </div>

      {/* Interactive Sliders with Full WCAG ARIA Value Attributes */}
      <div className="space-y-3">
        {budget.map((item, idx) => {
          const sharePct = budgetCap > 0 ? ((item.allocated / budgetCap) * 100).toFixed(1) : '0';
          const maxSlider = Math.round(budgetCap * 0.7);
          return (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-3 w-3 rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
                    aria-hidden="true"
                  />
                  <label
                    htmlFor={`slider-${item.id}`}
                    className="text-sm font-bold text-slate-900"
                  >
                    {item.category}
                  </label>
                  {item.isEssential && (
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      Essential
                    </span>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-sm font-bold text-slate-900">
                    {formatINR(item.allocated)}
                  </span>
                  <span className="ml-1.5 text-xs text-slate-600">({sharePct}%)</span>
                </div>
              </div>
              <input
                id={`slider-${item.id}`}
                type="range"
                min={0}
                max={maxSlider}
                step={budgetCap < 5000 ? 50 : 500}
                value={item.allocated}
                aria-valuemin={0}
                aria-valuemax={maxSlider}
                aria-valuenow={item.allocated}
                aria-valuetext={`${formatINR(item.allocated)} (${sharePct}% of budget)`}
                onChange={(e) => onSliderChange(item.id, Number(e.target.value))}
                className="mt-2.5 h-2 w-full cursor-pointer accent-indigo-600"
              />
              <p className="mt-1.5 text-xs text-slate-600">{item.rationale}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
});
