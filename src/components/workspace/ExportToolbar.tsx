import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { CalendarPlus, FileJson, FileText, Printer } from 'lucide-react';

interface ExportToolbarProps {
  onExportICS: () => void;
  onExportMarkdown: () => void;
  onExportJSON: () => void;
  onPrint: () => void;
}

/**
 * Memoized plan export toolbar with polite screen-reader status feedback.
 */
export const ExportToolbar = memo(function ExportToolbar({
  onExportICS,
  onExportMarkdown,
  onExportJSON,
  onPrint,
}: ExportToolbarProps) {
  const [statusMessage, setStatusMessage] = useState('');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const announce = useCallback((message: string) => {
    setStatusMessage(message);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => setStatusMessage(''), 4000);
  }, []);

  const handleICS = useCallback(() => {
    onExportICS();
    announce('Exported .ics calendar file.');
  }, [announce, onExportICS]);

  const handleMarkdown = useCallback(() => {
    onExportMarkdown();
    announce('Exported Markdown event plan.');
  }, [announce, onExportMarkdown]);

  const handleJSON = useCallback(() => {
    onExportJSON();
    announce('Exported JSON event plan.');
  }, [announce, onExportJSON]);

  return (
    <div className="no-print flex flex-col items-end gap-1.5">
      <div role="group" aria-label="Export event plan" className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleICS}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
        >
          <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
          Export .ics
        </button>
        <button
          type="button"
          onClick={handleMarkdown}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Markdown
        </button>
        <button
          type="button"
          onClick={handleJSON}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
          JSON
        </button>
        <button
          type="button"
          onClick={onPrint}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          Print / PDF
        </button>
      </div>
      <span
        role="status"
        aria-live="polite"
        className={statusMessage ? 'text-xs font-medium text-emerald-700' : 'sr-only'}
      >
        {statusMessage}
      </span>
    </div>
  );
});
