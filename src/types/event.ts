export type AgentRole = 'mastermind' | 'workhorse' | 'devils_advocate';

export type VenueType = 'indoor' | 'outdoor' | 'hybrid';

export type ChecklistPhase = 'Pre-Event' | 'Day-Before' | 'Event-Day' | 'Post-Event';

export type PriorityLevel = 'critical' | 'high' | 'medium';

export type AuditSeverity = 'critical' | 'high' | 'medium';

export type AuditCategory = 'budget' | 'schedule' | 'checklist' | 'logistics';

export type PipelineStage =
  | 'idle'
  | 'mastermind_planning'
  | 'workhorse_draft_v1'
  | 'advocate_auditing'
  | 'advocate_rejected'
  | 'workhorse_rework_v2'
  | 'advocate_approved';

export interface EventInput {
  eventType: string;
  eventTitle: string;
  eventDate: string; // YYYY-MM-DD
  budget: number; // INR
  guestCount: number;
  venueType: VenueType;
  notes?: string;
}

export interface EventPreset {
  id: string;
  label: string;
  badge: string;
  tagline: string;
  input: EventInput;
}

export interface MastermindStep {
  id: string;
  order: number;
  title: string;
  assignedTo: AgentRole;
  deliverable: 'schedule' | 'budget' | 'checklist' | 'audit';
  priority: PriorityLevel;
  constraints: string;
  status: 'pending' | 'in_progress' | 'completed';
}

export interface ScheduleItem {
  id: string;
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
  title: string;
  owner: string;
  location: string;
  category: 'setup' | 'registration' | 'session' | 'food' | 'activity' | 'wrapup';
  notes: string;
}

export interface BudgetItem {
  id: string;
  category: string;
  allocated: number; // INR
  rationale: string;
  isEssential: boolean;
}

export interface ChecklistItem {
  id: string;
  task: string;
  phase: ChecklistPhase;
  owner: string;
  priority: PriorityLevel;
  dueOffset: string;
  completed: boolean;
}

export interface PlanDraft {
  version: 1 | 2;
  summary: string;
  schedule: ScheduleItem[];
  budget: BudgetItem[];
  checklist: ChecklistItem[];
}

export interface AuditIssue {
  id: string;
  severity: AuditSeverity;
  category: AuditCategory;
  title: string;
  description: string;
  fixInstruction: string;
  resolved: boolean;
  resolutionNote?: string;
}

export interface AuditReport {
  issues: AuditIssue[];
  readinessScore: number; // 0-100
  totalBudgetAllocated: number;
  budgetDelta: number; // allocated - cap (positive means overrun)
  clashCount: number;
  approved: boolean;
}

export interface AgentLogEntry {
  id: string;
  timestamp: string;
  agent: AgentRole;
  stage: PipelineStage;
  headline: string;
  detail: string;
}

export interface DiffMetric {
  label: string;
  before: string;
  after: string;
  improved: boolean;
}

export interface TrioRunResult {
  input: EventInput;
  mode: 'gemini' | 'demo';
  modelUsed: string;
  fallbackNotice?: string;
  mastermindSteps: MastermindStep[];
  draftV1: PlanDraft;
  auditV1: AuditReport;
  verifiedV2: PlanDraft;
  auditV2: AuditReport;
  agentLogs: AgentLogEntry[];
  diffMetrics: DiffMetric[];
  generatedAt: string;
}
