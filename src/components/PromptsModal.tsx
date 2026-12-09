import { useEffect } from 'react';
import { BookOpen, X } from 'lucide-react';
import { AGENT_PROMPT_SPECS } from '../agents/prompts';

interface PromptsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PromptsModal({ isOpen, onClose }: PromptsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prompts-modal-title"
    >
      <div className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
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
                Role · Context · Constraints · Strict JSON Output Schema for all 3 agents
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close prompts inspector"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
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
              <p className="mt-2 rounded-lg bg-slate-900 px-3 py-2 font-mono text-[11px] text-emerald-300">
                {spec.outputFormat}
              </p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
