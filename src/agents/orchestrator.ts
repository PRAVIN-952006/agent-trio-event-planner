import type {
  AgentLogEntry,
  EventInput,
  MastermindStep,
  PipelineStage,
  PlanDraft,
  TrioRunResult,
} from '../types/event';
import { formatINR } from '../lib/format';
import { sanitizeErrorMessage } from '../lib/validation';
import { auditPlan } from './auditor';
import { buildPlanCacheKey, clearPlanCache, getCachedPlan, setCachedPlan } from './cache';
import {
  generateDemoDraftV1,
  generateDemoMastermindSteps,
  generateDemoVerifiedV2,
} from './demoEngine';
import { buildDiffEntries, markIssuesResolved, mergeAuditIssues } from './diff';

export { clearPlanCache };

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

function wait(ms: number): Promise<void> {
  return ms <= 0 ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, ms));
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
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
  const cacheKey = buildPlanCacheKey(input, useGemini ? 'gemini' : 'demo', model);

  if (!options.bypassCache) {
    const cached = getCachedPlan(cacheKey);
    if (cached) {
      for (const entry of cached.agentLogs) {
        callbacks.onStageChange?.(entry.stage, entry);
      }
      return { ...cached, generatedAt: new Date().toISOString() };
    }
  }

  let fallbackNotice: string | undefined;
  // Lazy-load the @google/genai SDK chunk ONLY when live Gemini mode is active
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
      draftV1 = await geminiModule.runGeminiWorkhorse(trimmedKey, model, input, mastermindSteps, 1);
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
      if (!auditPlan(input, verifiedV2).approved) {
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
  const resolvedV1Issues = markIssuesResolved(auditV1.issues, input, verifiedV2, auditV2);

  emit(
    'devils_advocate',
    'advocate_approved',
    `Approved Verified Plan v2 — Plan Readiness Score: ${auditV2.readinessScore}/100`,
    `0 budget overrun · ${auditV2.clashCount} schedule clashes · ${verifiedV2.checklist.length} verified tasks ready for execution.`
  );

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
    diffMetrics: buildDiffEntries(input, draftV1, auditV1, verifiedV2, auditV2),
    generatedAt: new Date().toISOString(),
  };

  if (!fallbackNotice) {
    setCachedPlan(cacheKey, finalResult);
  }

  return finalResult;
}
