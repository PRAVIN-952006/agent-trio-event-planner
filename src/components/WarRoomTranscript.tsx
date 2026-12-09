import { memo } from 'react';
import type { AgentLogEntry, MastermindStep } from '../types/event';

interface WarRoomTranscriptProps {
  steps: MastermindStep[];
  logs: AgentLogEntry[];
}

/**
 * Memoized two-column Mastermind decomposition and agent execution transcript panel.
 */
export const WarRoomTranscript = memo(function WarRoomTranscript({
  steps,
  logs,
}: WarRoomTranscriptProps) {
  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Mastermind Task Decomposition ({steps.length} Assigned Steps)
        </h3>
        <ol className="mt-2.5 space-y-2">
          {steps.map((step) => (
            <li
              key={step.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">
                  {step.order}. {step.title}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    step.assignedTo === 'devils_advocate'
                      ? 'bg-rose-100 text-rose-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  → {step.assignedTo === 'devils_advocate' ? 'Devil’s Advocate' : 'Workhorse'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">{step.constraints}</p>
            </li>
          ))}
        </ol>
      </div>

      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Agent Execution & Rework Transcript
        </h3>
        <ol className="mt-2.5 space-y-2">
          {logs.map((entry) => {
            const badgeClass =
              entry.agent === 'mastermind'
                ? 'bg-indigo-100 text-indigo-800'
                : entry.agent === 'workhorse'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-100 text-rose-800';
            const label =
              entry.agent === 'mastermind'
                ? 'Mastermind'
                : entry.agent === 'workhorse'
                  ? 'Workhorse'
                  : 'Devil’s Advocate';
            return (
              <li
                key={entry.id}
                className="rounded-xl border border-slate-200 bg-white p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}>
                    {label}
                  </span>
                  <span className="font-mono text-[11px] text-slate-600">{entry.timestamp}</span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-slate-900">{entry.headline}</p>
                <p className="mt-0.5 text-xs text-slate-600">{entry.detail}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
});
