import { useEffect, useRef } from 'react';
import { BookOpen, X } from 'lucide-react';
import { AGENT_PROMPT_SPECS } from '../agents/prompts';

interface PromptsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PromptsModal({ isOpen, onClose }: PromptsModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prompts-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="prompts-modal-title" className="text-base font-bold text-slate-900">
                Structured Multi-Agent System Prompts
              </h2>
              <p className="text-xs text-slate-600">
                Role · Context · Constraints · Input → Output Examples · Strict JSON Schema
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close prompts inspector"
            className="rounded-lg p-1 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {AGENT_PROMPT_SPECS.map((spec) => (
            <article
              key={spec.agent}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{spec.agent}</h3>
                <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                  {spec.role}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-700">
                <strong className="font-semibold text-slate-900">Context:</strong> {spec.context}
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                {spec.constraints.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
              <div className="mt-2.5 rounded-lg border border-slate-200 bg-white p-2.5 text-xs">
                <p className="font-semibold text-slate-800">
                  Example Input:{' '}
                  <span className="font-normal text-slate-700">{spec.exampleInput}</span>
                </p>
                <p className="mt-1 font-mono text-[11px] text-indigo-800 break-all">
                  → {spec.exampleOutput}
                </p>
              </div>
              <p className="mt-2 rounded-lg bg-slate-900 px-3 py-2 font-mono text-[11px] text-emerald-300">
                {spec.outputFormat}
              </p>
              <p className="mt-1.5 text-[11px] font-medium text-slate-600">
                Efficiency: {spec.efficiencyNote}
              </p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
