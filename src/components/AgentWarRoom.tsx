import { memo } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Brain,
  CheckCircle2,
  Hammer,
  RefreshCcw,
  ShieldAlert,
} from 'lucide-react';
import type {
  AgentLogEntry,
  MastermindStep,
  PipelineStage,
  TrioRunResult,
} from '../types/event';

interface AgentWarRoomProps {
  stage: PipelineStage;
  logs: AgentLogEntry[];
  result: TrioRunResult | null;
}

export const AgentWarRoom = memo(function AgentWarRoom({
  stage,
  logs,
  result,
}: AgentWarRoomProps) {
  const isMastermindActive = stage === 'mastermind_planning';
  const isWorkhorseActive = stage === 'workhorse_draft_v1' || stage === 'workhorse_rework_v2';
  const isAdvocateActive = stage === 'advocate_auditing' || stage === 'advocate_rejected';
  const isDone = stage === 'advocate_approved';

  const latestLog = logs[logs.length - 1];

  return (
    <section
      aria-labelledby="war-room-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="war-room-heading" className="text-lg font-bold text-slate-900">
            2. Live 3-Agent War Room
          </h2>
          <p className="text-sm text-slate-600">
            Watch Mastermind decompose, Workhorse build Draft v1, Devil’s Advocate reject flaws, and Workhorse ship Verified v2.
          </p>
        </div>

        {/* Screen-reader live region for stage updates */}
        <div
          aria-live="polite"
          aria-atomic="true"
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
            isDone
              ? 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200'
              : stage === 'advocate_rejected'
                ? 'bg-rose-50 text-rose-800 ring-1 ring-inset ring-rose-200'
                : stage === 'idle'
                  ? 'bg-slate-100 text-slate-700'
                  : 'bg-indigo-50 text-indigo-800 ring-1 ring-inset ring-indigo-200'
          }`}
        >
          {isDone ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          ) : stage === 'advocate_rejected' ? (
            <AlertOctagon className="h-4 w-4 text-rose-600" aria-hidden="true" />
          ) : (
            <RefreshCcw
              className={`h-3.5 w-3.5 ${stage !== 'idle' ? 'motion-safe:animate-spin' : ''}`}
              aria-hidden="true"
            />
          )}
          <span>{latestLog ? latestLog.headline : 'Ready to launch Agent Trio'}</span>
        </div>
      </div>

      {/* 3-Agent Pipeline Cards */}
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {/* MASTERMIND */}
        <article
          className={`rounded-xl border p-4 transition ${
            isMastermindActive
              ? 'border-indigo-500 bg-indigo-50/70 shadow-sm ring-2 ring-indigo-200'
              : isDone || logs.some((l) => l.agent === 'mastermind')
                ? 'border-indigo-200 bg-indigo-50/30'
                : 'border-slate-200 bg-slate-50/50'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Brain className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Mastermind</h3>
                <p className="text-xs text-slate-600">Task Decomposition Lead</p>
              </div>
            </div>
            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-800">
              {isMastermindActive
                ? 'Planning...'
                : result
                  ? `${result.mastermindSteps.length} Steps`
                  : 'Standby'}
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-700">
            Breaks the event brief into 5 constrained work packages covering budget cap, run-of-show, safety checklist, and quality gate.
          </p>
        </article>

        {/* WORKHORSE */}
        <article
          className={`rounded-xl border p-4 transition ${
            isWorkhorseActive
              ? 'border-emerald-500 bg-emerald-50/70 shadow-sm ring-2 ring-emerald-200'
              : isDone || logs.some((l) => l.agent === 'workhorse')
                ? 'border-emerald-200 bg-emerald-50/30'
                : 'border-slate-200 bg-slate-50/50'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Hammer className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Workhorse</h3>
                <p className="text-xs text-slate-600">Plan Execution & Rework</p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
              {stage === 'workhorse_draft_v1'
                ? 'Drafting v1...'
                : stage === 'workhorse_rework_v2'
                  ? 'Fixing v2...'
                  : isDone
                    ? 'v2 Shipped'
                    : 'Standby'}
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-700">
            Executes every Mastermind step into a concrete schedule, INR budget split, and checklist—then reworks v1 when Devil’s Advocate flags defects.
          </p>
        </article>

        {/* DEVIL'S ADVOCATE */}
        <article
          className={`rounded-xl border p-4 transition ${
            isAdvocateActive
              ? 'border-rose-500 bg-rose-50/70 shadow-sm ring-2 ring-rose-200'
              : isDone
                ? 'border-emerald-200 bg-emerald-50/20'
                : 'border-slate-200 bg-slate-50/50'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600 text-white">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Devil’s Advocate</h3>
                <p className="text-xs text-slate-600">Risk Auditor & Gatekeeper</p>
              </div>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                isDone
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {stage === 'advocate_auditing'
                ? 'Auditing v1...'
                : stage === 'advocate_rejected'
                  ? 'Rejected v1!'
                  : isDone && result
                    ? `Approved (${result.auditV2.readinessScore}/100)`
                    : 'Standby'}
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-700">
            Hunts for budget overruns, missing contingency, schedule clashes, and safety blind spots—rejecting Draft v1 until every ticket is fixed.
          </p>
        </article>
      </div>

      {/* Explicit Revision Loop Visual Track */}
      <div
        aria-label="Multi-agent revision loop stages"
        className="mt-4 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700"
      >
        <span className="rounded-md bg-indigo-100 px-2 py-1 text-indigo-800">
          1. Mastermind Plan
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        <span className="rounded-md bg-emerald-100 px-2 py-1 text-emerald-800">
          2. Workhorse Draft v1
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        <span className="rounded-md bg-rose-100 px-2 py-1 font-semibold text-rose-800">
          3. Devil’s Advocate Rejects & Sends Back
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        <span className="rounded-md bg-emerald-100 px-2 py-1 text-emerald-800">
          4. Workhorse Rework v2
        </span>
        <ArrowRight className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        <span className="rounded-md bg-emerald-600 px-2 py-1 font-semibold text-white">
          5. Verified & Approved
        </span>
      </div>

      {/* Mastermind Breakdown + Live Agent Logs */}
      {result && (
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Mastermind Task Decomposition ({result.mastermindSteps.length} Assigned Steps)
            </h3>
            <ol className="mt-2.5 space-y-2">
              {result.mastermindSteps.map((step: MastermindStep) => (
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
                      <span className="font-mono text-[11px] text-slate-600">
                        {entry.timestamp}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs font-semibold text-slate-900">
                      {entry.headline}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">{entry.detail}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
});
