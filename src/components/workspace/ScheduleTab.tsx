import { memo, useMemo } from 'react';
import { CalendarPlus } from 'lucide-react';
import type { ScheduleClash } from '../../agents/auditor';
import type { ScheduleItem } from '../../types/event';
import { createGoogleCalendarUrl } from '../../lib/calendar';
import { formatTime12h } from '../../lib/format';

interface ScheduleTabProps {
  schedule: ScheduleItem[];
  eventDate: string;
  eventTitle: string;
  liveClashes: ScheduleClash[];
  onTimeChange: (id: string, field: 'startTime' | 'endTime', value: string) => void;
}

export const ScheduleTab = memo(function ScheduleTab({
  schedule,
  eventDate,
  eventTitle,
  liveClashes,
  onTimeChange,
}: ScheduleTabProps) {
  // Pre-compute clashing session IDs in O(k) for O(1) per-row lookups
  const clashingIds = useMemo(() => {
    const ids = new Set<string>();
    for (const clash of liveClashes) {
      ids.add(clash.first.id);
      ids.add(clash.second.id);
    }
    return ids;
  }, [liveClashes]);

  return (
    <div
      id="panel-schedule"
      role="tabpanel"
      aria-labelledby="tab-schedule"
      className="mt-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <p>
          Edit any time slot to test live clash detection, or add individual sessions directly to
          Google Calendar.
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
          const gcalUrl = createGoogleCalendarUrl(item, eventDate, eventTitle);
          const isClashing = clashingIds.has(item.id);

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
                    <strong className="font-semibold text-slate-800">Owner:</strong> {item.owner} ·{' '}
                    <strong className="font-semibold text-slate-800">Location:</strong>{' '}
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
                    onChange={(e) => onTimeChange(item.id, 'startTime', e.target.value)}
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
                    onChange={(e) => onTimeChange(item.id, 'endTime', e.target.value)}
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
  );
});
