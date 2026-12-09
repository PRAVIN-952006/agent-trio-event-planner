import type { EventInput, MastermindStep, AuditIssue, PlanDraft } from '../types/event';

export interface StructuredPromptSpec {
  agent: 'Mastermind' | 'Workhorse' | "Devil's Advocate";
  role: string;
  context: string;
  constraints: string[];
  outputFormat: string;
}

export const AGENT_PROMPT_SPECS: StructuredPromptSpec[] = [
  {
    agent: 'Mastermind',
    role: 'Principal Event Strategy & Orchestration Architect',
    context:
      'Receives raw event parameters (event type, title, date, INR budget cap, guest count, venue type, special notes) and breaks the planning mission into clear, non-overlapping work packages assigned to Workhorse and audited by Devil’s Advocate.',
    constraints: [
      'Produce exactly 5 ordered steps covering Budget Architecture, Run-of-Show Schedule, Operations Checklist, Risk & Vendor Buffer, and Final Quality Gate.',
      'Tailor constraints directly to guest scale (e.g., crowd control/permits for >100 guests, weather contingency for outdoor/hybrid venues).',
      'Return strictly valid JSON with no markdown prose outside the JSON payload.',
    ],
    outputFormat:
      '{ "steps": [{ "id", "order", "title", "assignedTo", "deliverable", "priority", "constraints" }] }',
  },
  {
    agent: 'Workhorse',
    role: 'Senior Event Production & Execution Specialist',
    context:
      'Executes every step assigned by Mastermind to generate a concrete run-of-show schedule (24-hour HH:MM blocks), itemized INR budget split, and phased operational checklist. When Devil’s Advocate rejects a draft, applies every revision ticket verbatim to produce Verified v2.',
    constraints: [
      'Total budget allocation MUST stay at or below the user’s INR cap and include at least 10% contingency reserve.',
      'Schedule intervals MUST be strictly sequential with zero overlapping times and >=10 min transition/setup buffers.',
      'Checklist MUST span Pre-Event, Day-Before, Event-Day, and Post-Event phases with named owners and due offsets.',
    ],
    outputFormat:
      '{ "summary", "schedule": [...], "budget": [...], "checklist": [...] }',
  },
  {
    agent: "Devil's Advocate",
    role: 'Adversarial Event Risk Auditor & Quality Gatekeeper',
    context:
      'Stress-tests Workhorse’s plan against hard financial, temporal, safety, and guest-experience invariants. Rejects any plan with budget overruns, schedule clashes, missing contingency, underfunded catering per guest, or missing critical operational tasks.',
    constraints: [
      'Every flagged issue MUST cite concrete numbers or timestamps and provide a specific, actionable fixInstruction for Workhorse.',
      'Never rubber-stamp a flawed draft; reject v1 whenever critical or high-severity risks exist.',
      'Re-verify v2 and assign a transparent 0–100 Plan Readiness Score.',
    ],
    outputFormat:
      '{ "issues": [{ "id", "severity", "category", "title", "description", "fixInstruction" }], "approved": boolean }',
  },
];

export function buildMastermindPrompt(input: EventInput): string {
  return [
    'ROLE: You are Mastermind, the Principal Event Strategy & Orchestration Architect in a 3-agent team (Mastermind, Workhorse, Devil’s Advocate).',
    'CONTEXT:',
    `- Event Type: ${input.eventType}`,
    `- Title: ${input.eventTitle}`,
    `- Date: ${input.eventDate}`,
    `- Budget Cap: ₹${input.budget} INR`,
    `- Guest Count: ${input.guestCount}`,
    `- Venue Type: ${input.venueType}`,
    input.notes ? `- Notes: ${input.notes}` : '',
    'CONSTRAINTS:',
    '- Break the event plan into exactly 5 concrete, ordered steps.',
    '- Assign execution steps to "workhorse" and the final audit gate to "devils_advocate".',
    '- Embed hard numeric constraints (budget cap, guest ratio, venue weather/AV needs) inside each step.',
    'OUTPUT FORMAT (strict JSON only):',
    '{"steps":[{"id":"step-1","order":1,"title":"string","assignedTo":"workhorse"|"devils_advocate","deliverable":"budget"|"schedule"|"checklist"|"audit","priority":"critical"|"high"|"medium","constraints":"string"}]}',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildWorkhorsePrompt(
  input: EventInput,
  steps: MastermindStep[],
  revisionIssues?: AuditIssue[],
  previousDraft?: PlanDraft
): string {
  const isRework = Boolean(revisionIssues && revisionIssues.length > 0 && previousDraft);
  return [
    `ROLE: You are Workhorse, the Senior Event Production Specialist (${isRework ? 'Revision v2 — Fixing Devil’s Advocate Tickets' : 'Draft v1 — Initial Execution'}).`,
    'CONTEXT:',
    `- Event: ${input.eventTitle} (${input.eventType}) on ${input.eventDate}`,
    `- Budget Cap: ₹${input.budget} INR | Guests: ${input.guestCount} | Venue: ${input.venueType}`,
    `- Mastermind Steps: ${JSON.stringify(steps.map((s) => ({ order: s.order, title: s.title, constraints: s.constraints })))}`,
    isRework
      ? `DEVIL'S ADVOCATE REJECTION TICKETS TO FIX (MANDATORY):\n${JSON.stringify(revisionIssues)}`
      : '',
    isRework
      ? `PREVIOUS DRAFT V1:\n${JSON.stringify(previousDraft)}`
      : '',
    'CONSTRAINTS:',
    `- Sum of budget[].allocated MUST be <= ${input.budget} INR and include a Contingency Reserve of at least 10%.`,
    '- Every schedule item must use 24-hour "HH:MM" startTime and endTime with startTime < endTime and ZERO overlapping blocks.',
    '- Include 7-9 realistic schedule blocks, 6-7 budget categories, and 10-12 checklist tasks spanning Pre-Event, Day-Before, Event-Day, Post-Event.',
    'OUTPUT FORMAT (strict JSON only):',
    '{"summary":"string","schedule":[{"id":"sch-1","startTime":"08:00","endTime":"09:00","title":"string","owner":"string","location":"string","category":"setup"|"registration"|"session"|"food"|"activity"|"wrapup","notes":"string"}],"budget":[{"id":"bud-1","category":"string","allocated":10000,"rationale":"string","isEssential":true}],"checklist":[{"id":"chk-1","task":"string","phase":"Pre-Event"|"Day-Before"|"Event-Day"|"Post-Event","owner":"string","priority":"critical"|"high"|"medium","dueOffset":"string","completed":false}]}',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildAdvocatePrompt(input: EventInput, draft: PlanDraft): string {
  return [
    'ROLE: You are Devil’s Advocate, the Adversarial Event Risk Auditor.',
    'CONTEXT:',
    `- Event: ${input.eventTitle} (${input.eventType}), ${input.guestCount} guests, ₹${input.budget} INR cap, ${input.venueType} venue.`,
    `- Draft v${draft.version}: ${JSON.stringify(draft)}`,
    'CONSTRAINTS:',
    '- Check for budget overruns, missing contingency (<8%), time overlaps, missing setup/AV/permit/weather backups, and per-guest catering gaps.',
    '- Return 0 to 4 concrete, high-signal issues with exact fixInstruction.',
    'OUTPUT FORMAT (strict JSON only):',
    '{"issues":[{"id":"ai-1","severity":"critical"|"high"|"medium","category":"budget"|"schedule"|"checklist"|"logistics","title":"string","description":"string","fixInstruction":"string"}]}',
  ].join('\n');
}
