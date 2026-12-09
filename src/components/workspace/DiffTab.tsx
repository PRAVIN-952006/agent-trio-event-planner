import { memo } from 'react';
import { CheckCircle2, Download } from 'lucide-react';
import type { AuditIssue, DiffMetric } from '../../types/event';

interface DiffTabProps {
  diffMetrics: DiffMetric[];
  issues: AuditIssue[];
  onExportMarkdown: () => void;
}

export const DiffTab = memo(function DiffTab({
  diffMetrics,
  issues,
  onExportMarkdown,
}: DiffTabProps) {
  return (
    <div
      id="panel-diff"
      role="tabpanel"
      aria-labelledby="tab-diff"
      className="mt-5 space-y-5"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {diffMetrics.map((metric) => (
          <div key={metric.label} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold text-slate-600">{metric.label}</p>
            <p className="mt-2 text-xs font-medium text-rose-700 line-through">
              v1: {metric.before}
            </p>
            <p className="mt-1 text-sm font-bold text-emerald-700">v2: {metric.after}</p>
          </div>
        ))}
      </div>

      <div>
        <h3 className="text-sm font-bold text-slate-900">
          Devil’s Advocate Revision Tickets — Caught in v1 & Verified Fixed in v2
        </h3>
        <ul className="mt-3 space-y-3">
          {issues.map((issue) => (
            <li
              key={issue.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      issue.severity === 'critical'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {issue.severity}
                  </span>
                  <span className="text-sm font-bold text-slate-900">{issue.title}</span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Fixed in v2
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-600">
                <strong className="font-semibold text-slate-800">Caught in Draft v1:</strong>{' '}
                {issue.description}
              </p>
              <p className="mt-1 text-xs text-emerald-800">
                <strong className="font-semibold">Verified Fix in v2:</strong>{' '}
                {issue.resolutionNote ?? issue.fixInstruction}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onExportMarkdown}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download Full Audit & Plan (.md)
        </button>
      </div>
    </div>
  );
});
