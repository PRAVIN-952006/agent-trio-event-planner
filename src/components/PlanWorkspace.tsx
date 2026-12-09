import { memo, useCallback, useMemo, useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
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
import { ExportToolbar } from './workspace/ExportToolbar';
import { LiveAuditBanner } from './workspace/LiveAuditBanner';
import {
  WorkspaceTabBar,
  type WorkspaceTab,
  type WorkspaceTabItem,
} from './workspace/WorkspaceTabBar';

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

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const tabs: WorkspaceTabItem[] = useMemo(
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

        <ExportToolbar
          onExportICS={handleExportICS}
          onExportMarkdown={handleExportMarkdown}
          onExportJSON={handleExportJSON}
          onPrint={handlePrint}
        />
      </div>

      {!liveAudit.approved && (
        <LiveAuditBanner
          issues={liveAudit.issues}
          isOverBudget={isOverBudget}
          onAutoRebalance={handleAutoRebalance}
          onResetPlan={handleResetPlan}
        />
      )}

      <WorkspaceTabBar tabs={tabs} activeTab={activeTab} onSelectTab={setActiveTab} />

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
