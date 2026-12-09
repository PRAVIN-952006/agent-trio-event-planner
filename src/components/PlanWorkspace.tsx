import { memo, useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CheckSquare,
  Clock,
  FileJson,
  FileText,
  GitCompare,
  IndianRupee,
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
import { generateICS } from '../lib/calendar';
import { exportPlanToMarkdown, triggerFileDownload } from '../lib/export';
import { formatDisplayDate, formatINR } from '../lib/format';
import { ScheduleTab } from './workspace/ScheduleTab';
import { BudgetTab } from './workspace/BudgetTab';
import { ChecklistTab } from './workspace/ChecklistTab';
import { DiffTab } from './workspace/DiffTab';

type WorkspaceTab = 'schedule' | 'budget' | 'checklist' | 'diff';

interface PlanWorkspaceProps {
  result: TrioRunResult;
}

export const PlanWorkspace = memo(function PlanWorkspace({ result }: PlanWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('schedule');
  const [schedule, setSchedule] = useState<ScheduleItem[]>(result.verifiedV2.schedule);
  const [budget, setBudget] = useState<BudgetItem[]>(result.verifiedV2.budget);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(result.verifiedV2.checklist);

  // Re-run real-time Devil's Advocate audit whenever the user edits budget sliders or schedule times
  const liveAudit = useMemo(
    () => auditPlan(result.input, { schedule, budget, checklist }),
    [result.input, schedule, budget, checklist]
  );

  const liveClashes = useMemo(() => detectScheduleClashes(schedule), [schedule]);

  const totalAllocated = liveAudit.totalBudgetAllocated;
  const isOverBudget = liveAudit.budgetDelta > 0;
  const completedCount = useMemo(
    () => checklist.reduce((count, item) => count + (item.completed ? 1 : 0), 0),
    [checklist]
  );

  const handleBudgetSliderChange = useCallback((id: string, value: number) => {
    setBudget((prev) =>
      prev.map((item) => (item.id === id ? { ...item, allocated: value } : item))
    );
  }, []);

  const handleAutoRebalance = useCallback(() => {
    setBudget((prev) => rebalanceBudgetToCap(prev, result.input.budget));
  }, [result.input.budget]);

  const handleTimeChange = useCallback(
    (id: string, field: 'startTime' | 'endTime', value: string) => {
      setSchedule((prev) =>
        prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
      );
    },
    []
  );

  const handleResetPlan = useCallback(() => {
    setSchedule(result.verifiedV2.schedule);
    setBudget(result.verifiedV2.budget);
    setChecklist(result.verifiedV2.checklist);
  }, [result.verifiedV2.budget, result.verifiedV2.checklist, result.verifiedV2.schedule]);

  const handleToggleChecklist = useCallback((id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))
    );
  }, []);

  const handleAddChecklistItem = useCallback((task: string, phase: ChecklistPhase) => {
    const newItem: ChecklistItem = {
      id: `chk-custom-${Date.now()}`,
      task,
      phase,
      owner: 'Event Organizer',
      priority: 'medium',
      dueOffset: phase === 'Event-Day' ? 'On-site' : 'Before event',
      completed: false,
    };
    setChecklist((prev) => [newItem, ...prev]);
  }, []);

  const handleExportICS = useCallback(() => {
    const ics = generateICS(result.input, schedule);
    const slug = result.input.eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerFileDownload(ics, `${slug || 'event-plan'}.ics`, 'text/calendar;charset=utf-8');
  }, [result.input, schedule]);

  const handleExportMarkdown = useCallback(() => {
    const md = exportPlanToMarkdown(result, schedule, budget, checklist);
    const slug = result.input.eventTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerFileDownload(md, `${slug || 'event-plan'}.md`, 'text/markdown;charset=utf-8');
  }, [budget, checklist, result, schedule]);

  const handleExportJSON = useCallback(() => {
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
  }, [budget, checklist, liveAudit.readinessScore, result.auditV1.issues, result.input, schedule]);

  const tabs: Array<{ id: WorkspaceTab; label: string; badge: string }> = useMemo(
    () => [
      { id: 'schedule', label: 'Schedule', badge: `${schedule.length} blocks` },
      { id: 'budget', label: 'Budget Split', badge: formatINR(totalAllocated) },
      { id: 'checklist', label: 'Checklist', badge: `${completedCount}/${checklist.length}` },
      {
        id: 'diff',
        label: 'Caught & Fixed Diff',
        badge: `${result.auditV1.issues.length} fixed`,
      },
    ],
    [checklist.length, completedCount, result.auditV1.issues.length, schedule.length, totalAllocated]
  );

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

      {activeTab === 'schedule' && (
        <ScheduleTab
          schedule={schedule}
          eventDate={result.input.eventDate}
          eventTitle={result.input.eventTitle}
          liveClashes={liveClashes}
          onTimeChange={handleTimeChange}
        />
      )}

      {activeTab === 'budget' && (
        <BudgetTab
          budget={budget}
          budgetCap={result.input.budget}
          totalAllocated={totalAllocated}
          budgetDelta={liveAudit.budgetDelta}
          isOverBudget={isOverBudget}
          onSliderChange={handleBudgetSliderChange}
        />
      )}

      {activeTab === 'checklist' && (
        <ChecklistTab
          checklist={checklist}
          completedCount={completedCount}
          onToggleChecklist={handleToggleChecklist}
          onAddChecklistItem={handleAddChecklistItem}
        />
      )}

      {activeTab === 'diff' && (
        <DiffTab
          diffMetrics={result.diffMetrics}
          issues={result.auditV1.issues}
          onExportMarkdown={handleExportMarkdown}
        />
      )}
    </section>
  );
});
