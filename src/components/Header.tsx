import { memo } from 'react';
import { BookOpen, KeyRound, Sparkles, Users } from 'lucide-react';

interface HeaderProps {
  hasApiKey: boolean;
  onOpenApiKeyModal: () => void;
  onOpenPromptsModal: () => void;
}

export const Header = memo(function Header({
  hasApiKey,
  onOpenApiKeyModal,
  onOpenPromptsModal,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-rose-600 text-white shadow-sm"
            aria-hidden="true"
          >
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                The Agent Trio
              </span>
              <span className="hidden rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 sm:inline-block">
                AI Event Planner
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Mastermind · Workhorse · Devil’s Advocate
            </p>
          </div>
        </div>

        <nav aria-label="Application utilities" className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              hasApiKey
                ? 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200'
                : 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {hasApiKey ? 'Gemini Live API' : 'Instant Demo Mode'}
          </span>

          <button
            type="button"
            onClick={onOpenPromptsModal}
            aria-label="Agent Prompts"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Agent Prompts</span>
          </button>

          <button
            type="button"
            onClick={onOpenApiKeyModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{hasApiKey ? 'Gemini Key Active' : 'Connect Gemini Key'}</span>
          </button>
        </nav>
      </div>
    </header>
  );
});
