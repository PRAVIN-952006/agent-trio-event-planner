import { memo } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import type { AuditIssue } from '../../types/event';

interface LiveAuditBannerProps {
  issues: AuditIssue[];
  isOverBudget: boolean;
  onAutoRebalance: () => void;
  onResetPlan: () => void;
}

/**
 * Memoized live Devil's Advocate warning banner displayed whenever user edits
 * introduce a budget overrun, schedule clash, or missing safeguard.
 */
export const LiveAuditBanner = memo(function LiveAuditBanner({
  issues,
  isOverBudget,
  onAutoRebalance,
  onResetPlan,
}: LiveAuditBannerProps) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
        <div>
          <p className="font-bold">
            Devil’s Advocate Live Warning ({issues.length} active issue
            {issues.length === 1 ? '' : 's'})
          </p>
          <p className="mt-0.5 text-rose-800">{issues.map((i) => i.title).join(' · ')}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {isOverBudget && (
          <button
            type="button"
            onClick={onAutoRebalance}
            className="rounded-lg bg-rose-700 px-3 py-1.5 font-semibold text-white hover:bg-rose-800"
          >
            Auto-Rebalance to Cap
          </button>
        )}
        <button
          type="button"
          onClick={onResetPlan}
          className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-semibold text-rose-800 hover:bg-rose-100"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Restore Verified v2
        </button>
      </div>
    </div>
  );
});
