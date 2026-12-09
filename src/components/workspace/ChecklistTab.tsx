import { memo, useMemo, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import type { ChecklistItem, ChecklistPhase } from '../../types/event';
import { sanitizeText } from '../../lib/validation';

const PHASES: Array<'All' | ChecklistPhase> = [
  'All',
  'Pre-Event',
  'Day-Before',
  'Event-Day',
  'Post-Event',
];

interface ChecklistTabProps {
  checklist: ChecklistItem[];
  completedCount: number;
  onToggleChecklist: (id: string) => void;
  onAddChecklistItem: (task: string, phase: ChecklistPhase) => void;
}

export const ChecklistTab = memo(function ChecklistTab({
  checklist,
  completedCount,
  onToggleChecklist,
  onAddChecklistItem,
}: ChecklistTabProps) {
  const [phaseFilter, setPhaseFilter] = useState<'All' | ChecklistPhase>('All');
  const [newTaskText, setNewTaskText] = useState('');
  const [newTaskPhase, setNewTaskPhase] = useState<ChecklistPhase>('Event-Day');

  const filteredChecklist = useMemo(
    () =>
      phaseFilter === 'All' ? checklist : checklist.filter((c) => c.phase === phaseFilter),
    [checklist, phaseFilter]
  );

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeText(newTaskText);
    if (cleaned.length < 3) return;
    onAddChecklistItem(cleaned, newTaskPhase);
    setNewTaskText('');
  };

  return (
    <div
      id="panel-checklist"
      role="tabpanel"
      aria-labelledby="tab-checklist"
      className="mt-5 space-y-4"
    >
      {/* Progress & Phase Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter tasks by phase">
          {PHASES.map((phase) => {
            const isActive = phaseFilter === phase;
            return (
              <button
                key={phase}
                type="button"
                aria-pressed={isActive}
                onClick={() => setPhaseFilter(phase)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {phase}
              </button>
            );
          })}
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
              onChange={() => onToggleChecklist(item.id)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <div className="flex-1">
              <label
                htmlFor={`chk-${item.id}`}
                className={`block cursor-pointer text-sm font-medium ${
                  item.completed ? 'text-slate-600 line-through' : 'text-slate-900'
                }`}
              >
                {item.task}
              </label>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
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
  );
});
