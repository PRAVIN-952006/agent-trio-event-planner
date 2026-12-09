import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import type { AgentLogEntry, EventInput, PipelineStage, TrioRunResult } from './types/event';
import { runAgentTrio } from './agents/orchestrator';
import { EVENT_PRESETS } from './data/presets';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { EventForm } from './components/EventForm';
import { AgentWarRoom } from './components/AgentWarRoom';
import { PlanWorkspace } from './components/PlanWorkspace';

// Code-split secondary modals so initial bundle stays lean
const ApiKeyModal = lazy(() =>
  import('./components/ApiKeyModal').then((m) => ({ default: m.ApiKeyModal }))
);
const PromptsModal = lazy(() =>
  import('./components/PromptsModal').then((m) => ({ default: m.PromptsModal }))
);

const GEMINI_MODEL =
  (import.meta.env.VITE_GEMINI_MODEL as string | undefined)?.trim() || 'gemini-2.5-flash';

export function App() {
  // Security-first: API key is strictly memory-only BYOK (never bundled into client JS or persisted to storage)
  const [apiKey, setApiKey] = useState<string>('');
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [isPromptsModalOpen, setIsPromptsModalOpen] = useState(false);

  const [stage, setStage] = useState<PipelineStage>('idle');
  const [logs, setLogs] = useState<AgentLogEntry[]>([]);
  const [result, setResult] = useState<TrioRunResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const didInitialAutoRun = useRef(false);

  const handleOpenApiKeyModal = useCallback(() => setIsApiKeyModalOpen(true), []);
  const handleCloseApiKeyModal = useCallback(() => setIsApiKeyModalOpen(false), []);
  const handleOpenPromptsModal = useCallback(() => setIsPromptsModalOpen(true), []);
  const handleClosePromptsModal = useCallback(() => setIsPromptsModalOpen(false), []);

  const handleRunTrio = useCallback(
    async (input: EventInput, stepDelayMs = 320) => {
      setIsRunning(true);
      setRunError(null);
      setLogs([]);
      setResult(null);

      try {
        const trioResult = await runAgentTrio(
          input,
          { apiKey, model: GEMINI_MODEL, stepDelayMs },
          {
            onStageChange: (nextStage, logEntry) => {
              setStage(nextStage);
              setLogs((prev) => [...prev, logEntry]);
            },
          }
        );
        setResult(trioResult);
      } catch (err) {
        setRunError(
          err instanceof Error ? err.message : 'Failed to generate event plan. Please try again.'
        );
        setStage('idle');
      } finally {
        setIsRunning(false);
      }
    },
    [apiKey]
  );

  const handleFormSubmit = useCallback(
    (input: EventInput) => {
      void handleRunTrio(input);
    },
    [handleRunTrio]
  );

  // Auto-run the flagship College Tech Fest scenario once on initial load so judges immediately see the full trio in action
  useEffect(() => {
    if (!didInitialAutoRun.current) {
      didInitialAutoRun.current = true;
      void handleRunTrio(EVENT_PRESETS[0].input, 120);
    }
  }, [handleRunTrio]);

  return (
    <ErrorBoundary>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Header
          hasApiKey={apiKey.length > 0}
          onOpenApiKeyModal={handleOpenApiKeyModal}
          onOpenPromptsModal={handleOpenPromptsModal}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto max-w-7xl space-y-6 px-4 py-6 focus:outline-none sm:px-6 lg:px-8"
        >
          {/* Concise Hero Banner */}
          <section
            aria-labelledby="hero-heading"
            className="no-print rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 text-white shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-2xl">
                <h1 id="hero-heading" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Plan Any Event With a Self-Correcting 3-Agent Team
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-indigo-100">
                  <strong className="font-semibold text-white">Mastermind</strong> splits the brief,{' '}
                  <strong className="font-semibold text-white">Workhorse</strong> builds your
                  schedule, ₹ budget, and checklist, and{' '}
                  <strong className="font-semibold text-white">Devil’s Advocate</strong> catches
                  overspending, time clashes, and blind spots—forcing a verified revision before you
                  ever ship.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg bg-white/10 px-3 py-1.5 font-semibold text-indigo-100">
                  Google Gemini API (@google/genai)
                </span>
                <span className="rounded-lg bg-white/10 px-3 py-1.5 font-semibold text-emerald-200">
                  Google Calendar + .ics Sync
                </span>
              </div>
            </div>
          </section>

          {runError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
            >
              {runError}
            </div>
          )}

          {result?.fallbackNotice && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900"
            >
              <Info className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{result.fallbackNotice}</span>
            </div>
          )}

          <EventForm isRunning={isRunning} onSubmit={handleFormSubmit} />

          <AgentWarRoom stage={stage} logs={logs} result={result} />

          {result && <PlanWorkspace key={result.generatedAt} result={result} />}
        </main>

        <footer className="mt-10 border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-600">
          <p>
            Built for <strong>PromptWars × Syntax Squad</strong> (Hack2skill × Google for
            Developers) · Powered by Google Gemini API & Deterministic Audit Guardrails.
          </p>
        </footer>

        <Suspense fallback={null}>
          {isApiKeyModalOpen && (
            <ApiKeyModal
              isOpen={isApiKeyModalOpen}
              currentKey={apiKey}
              onSave={setApiKey}
              onClose={handleCloseApiKeyModal}
            />
          )}
          {isPromptsModalOpen && (
            <PromptsModal isOpen={isPromptsModalOpen} onClose={handleClosePromptsModal} />
          )}
        </Suspense>
      </div>
    </ErrorBoundary>
  );
}

export default App;
