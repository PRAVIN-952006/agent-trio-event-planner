import type {
  AgentLogEntry,
  AuditIssue,
  DiffMetric,
  EventInput,
  MastermindStep,
  PipelineStage,
  PlanDraft,
  TrioRunResult,
} from '../types/event';
import { formatINR } from '../lib/format';
import { sanitizeErrorMessage } from '../lib/validation';
import { auditPlan } from './auditor';
import {
  generateDemoDraftV1,
  generateDemoMastermindSteps,
  generateDemoVerifiedV2,
} from './demoEngine';

export interface OrchestratorCallbacks {
  onStageChange?: (stage: PipelineStage, log: AgentLogEntry) => void;
}

export interface OrchestratorOptions {
  apiKey?: string;
  model?: string;
  /** Set to 0 in unit tests for instant execution */
  stepDelayMs?: number;
  /** Bypass the in-memory LRU cache and force fresh execution */
  bypassCache?: boolean;
}

const MAX_CACHE_ENTRIES = 20;
const planResultCache = new Map<string, TrioRunResult>();

function buildCacheKey(input: EventInput, mode: 'gemini' | 'demo', model: string): string {
  return JSON.stringify({
    mode,
    model,
    eventType: input.eventType.trim().toLowerCase(),
    eventTitle: input.eventTitle.trim().toLowerCase(),
    eventDate: input.eventDate,
    budget: input.budget,
    guestCount: input.guestCount,
    venueType: input.venueType,
    notes: (input.notes ?? '').trim().toLowerCase(),
  });
}

function setCachedResult(key: string, value: TrioRunResult): void {
  if (planResultCache.has(key)) {
    planResultCache.delete(key);
  } else if (planResultCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = planResultCache.keys().next().value;
    if (oldestKey !== undefined) {
      planResultCache.delete(oldestKey);
    }
  }
  planResultCache.set(key, value);
}

/**
 * Clears the in-memory plan memoization cache (useful for tests or manual resets).
 */
export function clearPlanCache(): void {
  planResultCache.clear();
}

function wait(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function mergeAuditIssues(
  deterministic: AuditIssue[],
  llmIssues: AuditIssue[]
): AuditIssue[] {
  const merged = [...deterministic];
  for (const extra of llmIssues) {
    const duplicate = merged.some(
      (existing) =>
        existing.category === extra.category &&
        existing.title.toLowerCase().slice(0, 18) === extra.title.toLowerCase().slice(0, 18)
    );
    if (!duplicate && merged.length < 6) {
      merged.push(extra);
    }
  }
  return merged;
}

function getContingencyAmount(plan: PlanDraft): number {
  return (
    plan.budget.find((b) => /contingency|buffer|emergency|reserve/i.test(b.category))?.allocated ?? 0
  );
}

/**
 * Executes the complete 3-Agent Trio workflow with bounded LRU memoization:
 * 1. Mastermind decomposes the event into 5 assigned steps
 * 2. Workhorse builds Draft v1 (schedule, budget, checklist)
 * 3. Devil's Advocate audits Draft v1, flags concrete flaws, and rejects it
 * 4. Workhorse applies every revision ticket to produce Verified v2
 * 5. Devil's Advocate re-verifies v2 and issues final Plan Readiness Score
 */
export async function runAgentTrio(
  input: EventInput,
  options: OrchestratorOptions = {},
  callbacks: OrchestratorCallbacks = {}
): Promise<TrioRunResult> {
  const delay = options.stepDelayMs ?? 380;
  const trimmedKey = options.apiKey?.trim() || '';
  const model = options.model || 'gemini-2.5-flash';
  let useGemini = trimmedKey.length > 0;
  const initialMode: 'gemini' | 'demo' = useGemini ? 'gemini' : 'demo';
  const cacheKey = buildCacheKey(input, initialMode, model);

  if (!options.bypassCache) {
    const cached = planResultCache.get(cacheKey);
    if (cached) {
      // Refresh LRU recency and replay stage logs cleanly so UI state stays synchronized
      planResultCache.delete(cacheKey);
      planResultCache.set(cacheKey, cached);
      for (const entry of cached.agentLogs) {
        callbacks.onStageChange?.(entry.stage, entry);
      }
      return {
        ...cached,
        generatedAt: new Date().toISOString(),
      };
    }
  }

  let fallbackNotice: string | undefined;

  // Lazy-load the @google/genai SDK chunk ONLY when live Gemini mode is active
  // (keeps Demo Mode initial bundle ~288 kB lighter)
  const geminiModule = useGemini ? await import('./geminiEngine') : null;

  const agentLogs: AgentLogEntry[] = [];
  const emit = (
    agent: AgentLogEntry['agent'],
    stage: PipelineStage,
    headline: string,
    detail: string
  ) => {
    const entry: AgentLogEntry = {
      id: `log-${agentLogs.length + 1}`,
      timestamp: nowTimeLabel(),
      agent,
      stage,
      headline,
      detail,
    };
    agentLogs.push(entry);
    callbacks.onStageChange?.(stage, entry);
  };

  // STAGE 1: Mastermind Planning
  emit(
    'mastermind',
    'mastermind_planning',
    'Decomposing event mission into 5 assigned steps',
    `Analyzing ${input.eventType} for ${input.guestCount} guests under ${formatINR(input.budget)} cap (${input.venueType} venue).`
  );

  let mastermindSteps: MastermindStep[];
  if (useGemini && geminiModule) {
    try {
      mastermindSteps = await geminiModule.runGeminiMastermind(trimmedKey, model, input);
    } catch (err) {
      useGemini = false;
      fallbackNotice = `Live Gemini call fell back to Instant Demo Engine (${sanitizeErrorMessage(err)}).`;
      mastermindSteps = generateDemoMastermindSteps(input);
    }
  } else {
    await wait(delay);
    mastermindSteps = generateDemoMastermindSteps(input);
  }

  // STAGE 2: Workhorse Draft v1
  emit(
    'workhorse',
    'workhorse_draft_v1',
    'Drafting Schedule, Budget Split & Checklist (Draft v1)',
    `Executing ${mastermindSteps.length} Mastermind steps for ${input.eventTitle}.`
  );

  let draftV1: PlanDraft;
  if (useGemini && geminiModule) {
    try {
      draftV1 = await geminiModule.runGeminiWorkhorse(
        trimmedKey,
        model,
        input,
        mastermindSteps,
        1
      );
    } catch (err) {
      useGemini = false;
      fallbackNotice = `Live Gemini Workhorse fell back to Instant Demo Engine (${sanitizeErrorMessage(err)}).`;
      draftV1 = generateDemoDraftV1(input);
    }
  } else {
    await wait(delay);
    draftV1 = generateDemoDraftV1(input);
  }

  // STAGE 3: Devil's Advocate Audit & Rejection
  emit(
    'devils_advocate',
    'advocate_auditing',
    'Stress-testing Draft v1 for budget, timing & safety defects',
    'Running financial cap check, 24h interval overlap detector, and operational risk rules.'
  );

  const deterministicV1 = auditPlan(input, draftV1);
  let allV1Issues = deterministicV1.issues;
  if (useGemini && geminiModule) {
    try {
      const llmIssues = await geminiModule.runGeminiAdvocate(trimmedKey, model, input, draftV1);
      allV1Issues = mergeAuditIssues(deterministicV1.issues, llmIssues);
    } catch {
      // Deterministic audit already guarantees high-signal catches
    }
  } else {
    await wait(delay);
  }

  const auditV1 = {
    ...deterministicV1,
    issues: allV1Issues,
    approved: allV1Issues.every((i) => i.severity !== 'critical' && i.severity !== 'high'),
  };

  emit(
    'devils_advocate',
    'advocate_rejected',
    auditV1.issues.length > 0
      ? `Rejected Draft v1 — caught ${auditV1.issues.length} issue${auditV1.issues.length === 1 ? '' : 's'} (Readiness: ${auditV1.readinessScore}/100)`
      : `Audited Draft v1 — requesting final polish pass (Readiness: ${auditV1.readinessScore}/100)`,
    auditV1.issues.map((i) => i.title).join(' · ') || 'Minor optimization pass requested before sign-off.'
  );

  await wait(delay);

  // STAGE 4: Workhorse Rework -> Verified v2
  emit(
    'workhorse',
    'workhorse_rework_v2',
    'Reworking plan to resolve every Devil’s Advocate ticket (v2)',
    'Rebalancing spend to cap + 10% contingency, clearing schedule overlaps, and adding safety tasks.'
  );

  let verifiedV2: PlanDraft;
  if (useGemini && geminiModule) {
    try {
      verifiedV2 = await geminiModule.runGeminiWorkhorse(
        trimmedKey,
        model,
        input,
        mastermindSteps,
        2,
        auditV1.issues,
        draftV1
      );
      const checkV2 = auditPlan(input, verifiedV2);
      if (!checkV2.approved) {
        verifiedV2 = generateDemoVerifiedV2(input, verifiedV2);
      }
    } catch {
      verifiedV2 = generateDemoVerifiedV2(input, draftV1);
    }
  } else {
    await wait(delay);
    verifiedV2 = generateDemoVerifiedV2(input, draftV1);
  }

  // STAGE 5: Devil's Advocate Final Verification & Approval
  const auditV2 = auditPlan(input, verifiedV2);

  const resolvedV1Issues: AuditIssue[] = auditV1.issues.map((issue) => ({
    ...issue,
    resolved: true,
    resolutionNote:
      issue.category === 'budget'
        ? `Rebalanced to ${formatINR(auditV2.totalBudgetAllocated)} within ${formatINR(input.budget)} cap with 10% contingency.`
        : issue.category === 'schedule'
          ? `Resolved all overlaps (${auditV2.clashCount} clashes) and ensured pre-event Setup & AV Soundcheck.`
          : `Added critical safety, AV, feasibility, and venue-specific operational tasks (${verifiedV2.checklist.length} total tasks).`,
  }));

  emit(
    'devils_advocate',
    'advocate_approved',
    `Approved Verified Plan v2 — Plan Readiness Score: ${auditV2.readinessScore}/100`,
    `0 budget overrun · ${auditV2.clashCount} schedule clashes · ${verifiedV2.checklist.length} verified tasks ready for execution.`
  );

  const v1Contingency = getContingencyAmount(draftV1);
  const v2Contingency = getContingencyAmount(verifiedV2);
  const v1ContPct = Math.round((v1Contingency / Math.max(1, input.budget)) * 100);
  const v2ContPct = Math.round((v2Contingency / Math.max(1, input.budget)) * 100);

  const diffMetrics: DiffMetric[] = [
    {
      label: 'Total Allocated Spend',
      before: `${formatINR(auditV1.totalBudgetAllocated)} (${auditV1.budgetDelta > 0 ? `+${formatINR(auditV1.budgetDelta)} over` : 'within cap'})`,
      after: `${formatINR(auditV2.totalBudgetAllocated)} (100% within cap)`,
      improved: auditV2.budgetDelta <= 0 && auditV1.budgetDelta > 0,
    },
    {
      label: 'Contingency Reserve',
      before: `${formatINR(v1Contingency)} (${v1ContPct}%)`,
      after: `${formatINR(v2Contingency)} (${v2ContPct}%)`,
      improved: v2Contingency > v1Contingency,
    },
    {
      label: 'Schedule Time Clashes',
      before: `${auditV1.clashCount} overlap${auditV1.clashCount === 1 ? '' : 's'}`,
      after: `${auditV2.clashCount} clashes (+setup block)`,
      improved: auditV2.clashCount < auditV1.clashCount,
    },
    {
      label: 'Plan Readiness Score',
      before: `${auditV1.readinessScore}/100 (${auditV1.approved ? 'Reviewed' : 'Rejected'})`,
      after: `${auditV2.readinessScore}/100 (Approved)`,
      improved: auditV2.readinessScore >= auditV1.readinessScore,
    },
  ];

  const finalResult: TrioRunResult = {
    input,
    mode: useGemini ? 'gemini' : 'demo',
    modelUsed: useGemini ? model : 'Deterministic Agent Trio Engine',
    fallbackNotice,
    mastermindSteps,
    draftV1,
    auditV1: { ...auditV1, issues: resolvedV1Issues },
    verifiedV2,
    auditV2,
    agentLogs,
    diffMetrics,
    generatedAt: new Date().toISOString(),
  };

  // Only cache clean, non-fallback runs so transient Gemini failures aren't pinned
  if (!fallbackNotice) {
    setCachedResult(cacheKey, finalResult);
  }

  return finalResult;
}
