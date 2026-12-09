import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  CheckSquare,
  Clock,
  Download,
  FileJson,
  FileText,
  GitCompare,
  IndianRupee,
  Plus,
  Printer,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  BudgetItem,
  ChecklistItem,
  ChecklistPhase,
  ScheduleItem,
  TrioRunResult,
} from '../types/event';
import { auditPlan, detectScheduleClashes, rebalanceBudgetToCap } from '../agents/auditor';
import { createGoogleCalendarUrl, generateICS } from '../lib/calendar';
import { exportPlanToMarkdown, triggerFileDownload } from '../lib/export';
import { formatDisplayDate, formatINR, formatTime12h } from '../lib/format';
import { sanitizeText } from '../lib/validation';

type WorkspaceTab = 'schedule' | 'budget' | 'checklist' | 'diff';

const BAR_COLORS = [
  'bg-indigo-600',
  'bg-emerald-600',
  'bg-amber-500',
  'bg-violet-600',
  'bg-sky-600',
  'bg-rose-500',
  'bg-teal-600',
];

const PHASES: Array<'All' | ChecklistPhase> = [
  'All',
  'Pre-Event',
  'Day-Before',
  'Event-Day',
  'Post-Event',
];

interface PlanWorkspaceProps {
  result: TrioRunResult;
}

export function PlanWorkspace({ result }: PlanWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('schedule');
  const [schedule, setSchedule] = useState<ScheduleItem[]>(result.verifiedV2.schedule);
  const [budget, setBudget] = useState<BudgetItem[]>(result.verifiedV2.budget);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(result.verifiedV2.checklist);
  const [phaseFilter, setPhaseFilter] = useState<'All' | ChecklistPhase>('All');
  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskPhase, setNewTaskPhase] = useState<ChecklistPhase>('Event-Day');

  // Re-run real-time Devil's Advocate audit whenever the user edits budget sliders or schedule times
  const liveAudit = useMemo(
    () => auditPlan(result.input, { schedule, budget, checklist }),
    [result.input, schedule, budget, checklist]
  );

  const liveClashes = useMemo(() => detectScheduleClashes(schedule), [schedule]);

  const totalAllocated = liveAudit.totalBudgetAllocated;
  const isOverBudget = liveAudit.budgetDelta > 0;
  const completedCount = checklist.filter((c) => c.completed).length;
  const filteredChecklist = useMemo(
    () =>
      phaseFilter === 'All'
        ? checklist
        : checklist.filter((c) => c.phase === phaseFilter),
    [checklist, phaseFilter]
  );

  const handleBudgetSliderChange = (id: string, value: number) => {
    setBudget((prev) =>
      prev.map((item) => (item.id === id ? { ...item, allocated: value } : item))
    );
  };

  const handleAutoRebalance = () => {
    setBudget((prev) => rebalanceBudgetToCap(prev, result.input.budget));
  };

  const handleTimeChange = (id: string, field: 'startTime' | 'endTime', value: string) => {
    setSchedule((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleResetPlan = () => {
    setSchedule(result.verifiedV2.schedule);
    setBudget(result.verifiedV2.budget);
    setChecklist(result.verifiedV2.checklist);
  };

  const handleToggleChecklist = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
  };

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeText(newTaskText);
    if (cleaned.length < 3) return;
    const newItem: ChecklistItem = {
      id: `chk-custom-${Date.now()}`,
      task: cleaned,
      phase: newTaskPhase,
      owner: 'Event Organizer',
      priority: 'medium',
      dueOffset: newTaskPhase === 'Event-Day' ? 'On-site' : 'Before event',
      completed: false,
    };
    setChecklist((prev) => [newItem, ...prev]);
    setNewTaskText('');
  };

  const handleExportICS = () => {
    const ics = generateICS(result.input, schedule);
    const slug = result.input.eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerFileDownload(ics, `${slug || 'event-plan'}.ics`, 'text/calendar;charset=utf-8');
  };

  const handleExportMarkdown = () => {
    const md = exportPlanToMarkdown(result, schedule, budget, checklist);
    const slug = result.input.eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerFileDownload(md, `${slug || 'event-plan'}.md`, 'text/markdown;charset=utf-8');
  };

  const handleExportJSON = () => {
    const payload = JSON.stringify(
      {
        input: result.input,
        readinessScore: liveAudit.readinessScore,
        schedule,
        budget,
        checklist,
        caughtAndFixed: result.auditV1.issues,
      },
      null,
      2
    );
    const slug = result.input.eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerFileDownload(payload, `${slug || 'event-plan'}.json`, 'application/json;charset=utf-8');
  };

  const tabs: Array<{ id: WorkspaceTab; label: string; badge: string }> = [
    { id: 'schedule', label: 'Schedule', badge: `${schedule.length} blocks` },
    { id: 'budget', label: 'Budget Split', badge: formatINR(totalAllocated) },
    { id: 'checklist', label: 'Checklist', badge: `${completedCount}/${checklist.length}` },
    {
      id: 'diff',
      label: 'Caught & Fixed Diff',
      badge: `${result.auditV1.issues.length} fixed`,
    },
  ];

  return (
    <section
      aria-labelledby="verified-plan-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      {/* Top Plan Header & Export Actions */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="verified-plan-heading" className="text-lg font-bold text-slate-900">
              3. Verified Event Plan — {result.input.eventTitle}
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-bold ${
                liveAudit.approved
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {liveAudit.approved ? (
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Readiness: {liveAudit.readinessScore}/100
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {formatDisplayDate(result.input.eventDate)} · {result.input.guestCount} guests · Cap{' '}
            <strong className="font-semibold text-slate-900">
              {formatINR(result.input.budget)}
            </strong>{' '}
            ({formatINR(Math.round(result.input.budget / result.input.guestCount))}/guest) ·{' '}
            <span className="capitalize">{result.input.venueType}</span> venue
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportICS}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Export .ics
          </button>
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Markdown
          </button>
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
            JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Live Devil's Advocate Alert Banner if user edits introduce overrun or clash */}
      {!liveAudit.approved && (
        <div
          role="alert"
          aria-live="assertive"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <div>
              <p className="font-bold">
                Devil’s Advocate Live Warning ({liveAudit.issues.length} active issue
                {liveAudit.issues.length === 1 ? '' : 's'})
              </p>
              <p className="mt-0.5 text-rose-800">
                {liveAudit.issues.map((i) => i.title).join(' · ')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isOverBudget && (
              <button
                type="button"
                onClick={handleAutoRebalance}
                className="rounded-lg bg-rose-700 px-3 py-1.5 font-semibold text-white hover:bg-rose-800"
              >
                Auto-Rebalance to Cap
              </button>
            )}
            <button
              type="button"
              onClick={handleResetPlan}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-semibold text-rose-800 hover:bg-rose-100"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restore Verified v2
            </button>
          </div>
        </div>
      )}

      {/* Accessible Tab Bar (WAI-ARIA Tabs Pattern: ArrowLeft/ArrowRight/Home/End) */}
      <div
        role="tablist"
        aria-label="Verified event plan sections"
        onKeyDown={(e) => {
          const currentIdx = tabs.findIndex((t) => t.id === activeTab);
          if (currentIdx === -1) return;
          let nextIdx = currentIdx;
          if (e.key === 'ArrowRight') nextIdx = (currentIdx + 1) % tabs.length;
          else if (e.key === 'ArrowLeft') nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
          else if (e.key === 'Home') nextIdx = 0;
          else if (e.key === 'End') nextIdx = tabs.length - 1;
          else return;
          e.preventDefault();
          const nextTab = tabs[nextIdx];
          setActiveTab(nextTab.id);
          document.getElementById(`tab-${nextTab.id}`)?.focus();
        }}
        className="no-print mt-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3"
      >
        {tabs.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              tabIndex={selected ? 0 : -1}
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                selected
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.id === 'schedule' && <Clock className="h-4 w-4" aria-hidden="true" />}
              {tab.id === 'budget' && <IndianRupee className="h-4 w-4" aria-hidden="true" />}
              {tab.id === 'checklist' && <CheckSquare className="h-4 w-4" aria-hidden="true" />}
              {tab.id === 'diff' && <GitCompare className="h-4 w-4" aria-hidden="true" />}
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  selected ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                }`}
              >
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SCHEDULE */}
      {activeTab === 'schedule' && (
        <div
          id="panel-schedule"
          role="tabpanel"
          aria-labelledby="tab-schedule"
          className="mt-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <p>
              Edit any time slot to test live clash detection, or add individual sessions directly to Google Calendar.
            </p>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${
                liveClashes.length === 0
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {liveClashes.length === 0
                ? '✓ Zero Time Clashes'
                : `${liveClashes.length} Schedule Overlap${liveClashes.length > 1 ? 's' : ''} Detected`}
            </span>
          </div>

          <ol className="space-y-3">
            {schedule.map((item) => {
              const gcalUrl = createGoogleCalendarUrl(
                item,
                result.input.eventDate,
                result.input.eventTitle
              );
              const isClashing = liveClashes.some(
                (c) => c.first.id === item.id || c.second.id === item.id
              );

              return (
                <li
                  key={item.id}
                  className={`rounded-xl border p-4 transition ${
                    isClashing
                      ? 'border-rose-400 bg-rose-50/60'
                      : 'border-slate-200 bg-slate-50/60 hover:border-indigo-200'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-indigo-100 px-2 py-0.5 font-mono text-xs font-bold text-indigo-800">
                          {formatTime12h(item.startTime)} – {formatTime12h(item.endTime)}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-medium capitalize text-slate-700">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        <strong className="font-semibold text-slate-800">Owner:</strong> {item.owner}{' '}
                        · <strong className="font-semibold text-slate-800">Location:</strong>{' '}
                        {item.location}
                      </p>
                      <p className="text-xs text-slate-700">{item.notes}</p>
                    </div>

                    <div className="no-print flex flex-wrap items-center gap-2">
                      <label className="sr-only" htmlFor={`start-${item.id}`}>
                        Start time for {item.title}
                      </label>
                      <input
                        id={`start-${item.id}`}
                        type="time"
                        value={item.startTime}
                        onChange={(e) => handleTimeChange(item.id, 'startTime', e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                      />
                      <span className="text-xs text-slate-600">to</span>
                      <label className="sr-only" htmlFor={`end-${item.id}`}>
                        End time for {item.title}
                      </label>
                      <input
                        id={`end-${item.id}`}
                        type="time"
                        value={item.endTime}
                        onChange={(e) => handleTimeChange(item.id, 'endTime', e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                      />

                      <a
                        href={gcalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        Google Calendar
                      </a>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* TAB 2: BUDGET SPLIT */}
      {activeTab === 'budget' && (
        <div
          id="panel-budget"
          role="tabpanel"
          aria-labelledby="tab-budget"
          className="mt-5 space-y-5"
        >
          {/* Budget KPI Summary */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold text-slate-500">Budget Cap</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {formatINR(result.input.budget)}
              </p>
            </div>
            <div
              className={`rounded-xl border p-4 ${
                isOverBudget
                  ? 'border-rose-300 bg-rose-50'
                  : 'border-emerald-200 bg-emerald-50/60'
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
              <p className="text-xs font-semibold text-slate-500">
                {isOverBudget ? 'Overrun Amount' : 'Remaining Headroom'}
              </p>
              <p
                className={`mt-1 text-xl font-bold ${
                  isOverBudget ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {isOverBudget
                  ? `+${formatINR(liveAudit.budgetDelta)}`
                  : formatINR(Math.abs(liveAudit.budgetDelta))}
              </p>
            </div>
          </div>

          {/* Stacked Bar */}
          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Interactive Budget Allocation (Drag any slider to stress-test Devil’s Advocate)</span>
              <span>
                {Math.round((totalAllocated / Math.max(1, result.input.budget)) * 100)}% of cap
              </span>
            </div>
            <div
              className="mt-2 flex h-4 w-full overflow-hidden rounded-full bg-slate-200"
              aria-hidden="true"
            >
              {budget.map((item, idx) => {
                const widthPct = Math.min(
                  100,
                  (item.allocated / Math.max(1, totalAllocated)) * 100
                );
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

          {/* Interactive Sliders */}
          <div className="space-y-3">
            {budget.map((item, idx) => {
              const sharePct =
                result.input.budget > 0
                  ? ((item.allocated / result.input.budget) * 100).toFixed(1)
                  : '0';
              const maxSlider = Math.round(result.input.budget * 0.7);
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
                      <span className="ml-1.5 text-xs text-slate-500">({sharePct}%)</span>
                    </div>
                  </div>
                  <input
                    id={`slider-${item.id}`}
                    type="range"
                    min={0}
                    max={maxSlider}
                    step={result.input.budget < 5000 ? 50 : 500}
                    value={item.allocated}
                    onChange={(e) => handleBudgetSliderChange(item.id, Number(e.target.value))}
                    className="mt-2.5 h-2 w-full cursor-pointer accent-indigo-600"
                  />
                  <p className="mt-1.5 text-xs text-slate-600">{item.rationale}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: CHECKLIST */}
      {activeTab === 'checklist' && (
        <div
          id="panel-checklist"
          role="tabpanel"
          aria-labelledby="tab-checklist"
          className="mt-5 space-y-4"
        >
          {/* Progress & Phase Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter tasks by phase">
              {PHASES.map((phase) => (
                <button
                  key={phase}
                  type="button"
                  onClick={() => setPhaseFilter(phase)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    phaseFilter === phase
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {phase}
                </button>
              ))}
            </div>
            <p className="text-xs font-semibold text-slate-600">
              {completedCount} of {checklist.length} tasks completed (
              {Math.round((completedCount / Math.max(1, checklist.length)) * 100)}%)
            </p>
          </div>

          {/* Add Custom Task */}
          <form onSubmit={handleAddTask} className="no-print flex flex-wrap gap-2">
            <label htmlFor="custom-task" className="sr-only">
              Add custom checklist task
            </label>
            <input
              id="custom-task"
              type="text"
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
              placeholder="Add a custom task (e.g., Arrange extra extension cords)..."
              className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            <label htmlFor="custom-task-phase" className="sr-only">
              Task phase
            </label>
            <select
              id="custom-task-phase"
              value={newTaskPhase}
              onChange={(e) => setNewTaskPhase(e.target.value as ChecklistPhase)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800"
            >
              <option value="Pre-Event">Pre-Event</option>
              <option value="Day-Before">Day-Before</option>
              <option value="Event-Day">Event-Day</option>
              <option value="Post-Event">Post-Event</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Task
            </button>
          </form>

          <ul className="space-y-2">
            {filteredChecklist.map((item) => (
              <li
                key={item.id}
                className={`flex items-start gap-3 rounded-xl border p-3.5 transition ${
                  item.completed
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <input
                  id={`chk-${item.id}`}
                  type="checkbox"
                  checked={item.completed}
                  onChange={() => handleToggleChecklist(item.id)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <div className="flex-1">
                  <label
                    htmlFor={`chk-${item.id}`}
                    className={`block cursor-pointer text-sm font-medium ${
                      item.completed ? 'text-slate-500 line-through' : 'text-slate-900'
                    }`}
                  >
                    {item.task}
                  </label>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 font-medium text-slate-700">
                      {item.phase}
                    </span>
                    <span>Owner: {item.owner}</span>
                    <span>· Due: {item.dueOffset}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold uppercase ${
                        item.priority === 'critical'
                          ? 'bg-rose-100 text-rose-800'
                          : item.priority === 'high'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {item.priority}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* TAB 4: CAUGHT & FIXED DIFF */}
      {activeTab === 'diff' && (
        <div
          id="panel-diff"
          role="tabpanel"
          aria-labelledby="tab-diff"
          className="mt-5 space-y-5"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {result.diffMetrics.map((metric) => (
              <div
                key={metric.label}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <p className="text-xs font-semibold text-slate-500">{metric.label}</p>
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
              {result.auditV1.issues.map((issue) => (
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
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download Full Audit & Plan (.md)
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
