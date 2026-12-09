import type { EventInput, MastermindStep, AuditIssue, PlanDraft } from '../types/event';

export interface StructuredPromptSpec {
  agent: 'Mastermind' | 'Workhorse' | "Devil's Advocate";
  role: string;
  context: string;
  constraints: string[];
  exampleInput: string;
  exampleOutput: string;
  outputFormat: string;
  efficiencyNote: string;
}

export const AGENT_PROMPT_SPECS: StructuredPromptSpec[] = [
  {
    agent: 'Mastermind',
    role: 'Principal Event Strategy & Orchestration Architect',
    context:
      'Receives validated event parameters (event type, title, date, INR budget cap, guest count, venue type, special notes) and breaks the planning mission into clear, non-overlapping work packages assigned to Workhorse and audited by Devil’s Advocate.',
    constraints: [
      'Produce exactly 5 ordered steps covering Budget Architecture, Run-of-Show Schedule, Operations Checklist, Adversarial Risk Audit, and Final Rework & Certification.',
      'Embed concrete numeric constraints tailored to guest scale (crowd marshals for >=100 guests, weather backup for outdoor/hybrid, zero-cost mitigations if cap < ₹80/guest).',
      'Return strictly valid JSON with zero prose outside the JSON payload.',
    ],
    exampleInput: 'AI Workshop | 60 guests | ₹25,000 cap | indoor',
    exampleOutput:
      '{"steps":[{"id":"step-1","order":1,"title":"Architect Budget Cap","assignedTo":"workhorse","deliverable":"budget","priority":"critical","constraints":"Hard cap ₹25,000 (₹417/guest); reserve >=10% contingency."}]}',
    outputFormat:
      '{ "steps": [{ "id", "order", "title", "assignedTo", "deliverable", "priority", "constraints" }] }',
    efficiencyNote:
      'Single-shot JSON mode (temperature 0.3) with compact keys keeps output under ~350 tokens.',
  },
  {
    agent: 'Workhorse',
    role: 'Senior Event Production & Execution Specialist',
    context:
      'Executes every step assigned by Mastermind to generate a concrete run-of-show schedule (24-hour HH:MM blocks), itemized INR budget split, and phased operational checklist. When Devil’s Advocate rejects a draft, applies every revision ticket verbatim to produce Verified v2.',
    constraints: [
      'Total budget allocation MUST stay at or below the user’s INR cap and include at least 10% contingency reserve.',
      'Schedule intervals MUST be strictly sequential (HH:MM, startTime < endTime <= 23:55) with zero overlaps and a pre-event Setup & AV Soundcheck block.',
      'Checklist MUST span Pre-Event, Day-Before, Event-Day, and Post-Event phases with named owners and due offsets.',
    ],
    exampleInput: 'Mastermind 5 steps + Rejection Ticket: "15 min clash between Registration & Keynote"',
    exampleOutput:
      '{"summary":"Verified v2...","schedule":[{"id":"sch-setup","startTime":"08:15","endTime":"09:00","title":"Setup & AV Soundcheck","owner":"AV Lead","location":"Main Hall","category":"setup","notes":"Mic & Wi-Fi check"}]}',
    outputFormat:
      '{ "summary", "schedule": [...], "budget": [...], "checklist": [...] }',
    efficiencyNote:
      'Bounded arrays (6-9 schedule blocks, 5-7 budget lines, 10-12 tasks) prevent token bloat and ensure fast <3s generation.',
  },
  {
    agent: "Devil's Advocate",
    role: 'Adversarial Event Risk Auditor & Quality Gatekeeper',
    context:
      'Stress-tests Workhorse’s plan against hard financial, temporal, feasibility, safety, and guest-experience invariants. Rejects any plan with budget overruns, schedule clashes, missing contingency, underfunded catering per guest, or missing critical operational tasks.',
    constraints: [
      'Every flagged issue MUST cite concrete INR figures or HH:MM timestamps and include an actionable fixInstruction for Workhorse.',
      'Never rubber-stamp a flawed draft; reject v1 whenever any critical or high-severity defect exists.',
      'Re-verify v2 and compute a transparent 0–100 Plan Readiness Score.',
    ],
    exampleInput: 'Draft v1: ₹1,68,000 spend vs ₹1,50,000 cap, 0% contingency, 15m clash',
    exampleOutput:
      '{"issues":[{"id":"audit-budget-overrun","severity":"critical","category":"budget","title":"Budget Overrun of ₹18,000 (+12.0%)","description":"Allocated ₹1,68,000 vs ₹1,50,000 cap.","fixInstruction":"Trim non-essential items by ₹18,000 and add 10% contingency."}]}',
    outputFormat:
      '{ "issues": [{ "id", "severity", "category", "title", "description", "fixInstruction" }] }',
    efficiencyNote:
      'Hybrid architecture pairs deterministic pure-function math checks with focused LLM risk inspection capped at 4 issues.',
  },
];

export function buildMastermindPrompt(input: EventInput): string {
  return [
    'ROLE: You are Mastermind, the Principal Event Strategy & Orchestration Architect in a 3-agent team (Mastermind, Workhorse, Devil’s Advocate).',
    'CONTEXT:',
    `- Event Type: ${input.eventType}`,
    `- Title: ${input.eventTitle}`,
    `- Date: ${input.eventDate}`,
    `- Budget Cap: ₹${input.budget} INR (₹${Math.round(input.budget / input.guestCount)}/guest)`,
    `- Guest Count: ${input.guestCount}`,
    `- Venue Type: ${input.venueType}`,
    input.notes ? `- Notes: ${input.notes}` : '',
    'CONSTRAINTS:',
    '- Break the event plan into exactly 5 concrete, ordered steps.',
    '- Assign execution steps to "workhorse" and the audit gate to "devils_advocate".',
    '- Embed hard numeric constraints (budget cap, per-guest ratio, venue weather/AV needs) inside each step.',
    '- Be concise: <=25 words per constraint string.',
    'EXAMPLE OUTPUT:',
    '{"steps":[{"id":"step-1","order":1,"title":"Architect Budget Cap","assignedTo":"workhorse","deliverable":"budget","priority":"critical","constraints":"Hard cap ₹25,000 (₹417/guest); reserve >=10% contingency."}]}',
    'OUTPUT FORMAT (strict JSON only, no markdown):',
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
    input.notes ? `- Special Requirements: ${input.notes}` : '',
    `- Mastermind Steps: ${JSON.stringify(steps.map((s) => ({ order: s.order, title: s.title, constraints: s.constraints })))}`,
    isRework
      ? `DEVIL'S ADVOCATE REJECTION TICKETS TO FIX (MANDATORY):\n${JSON.stringify(revisionIssues)}`
      : '',
    isRework ? `PREVIOUS DRAFT V1:\n${JSON.stringify(previousDraft)}` : '',
    'CONSTRAINTS:',
    `- Sum of budget[].allocated MUST be <= ${input.budget} INR and include a Contingency Reserve of at least 10%.`,
    '- Every schedule item must use 24-hour "HH:MM" startTime and endTime with startTime < endTime <= 23:55 and ZERO overlapping blocks.',
    '- Include a Setup & AV Soundcheck block before doors open.',
    '- Include 6-9 realistic schedule blocks, 5-7 budget categories, and 10-12 checklist tasks spanning Pre-Event, Day-Before, Event-Day, Post-Event.',
    'EXAMPLE SCHEDULE ITEM:',
    '{"id":"sch-1","startTime":"08:15","endTime":"09:00","title":"Venue Setup & AV Soundcheck","owner":"AV Lead","location":"Main Hall","category":"setup","notes":"Test mics, projector, and Wi-Fi."}',
    'OUTPUT FORMAT (strict JSON only, no markdown):',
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
    '- Audit for budget overruns, missing contingency (<8%), time overlaps, missing setup/AV/permit/weather backups, and per-guest feasibility gaps.',
    '- Return 0 to 4 high-signal issues citing exact INR numbers or HH:MM times with a concrete fixInstruction.',
    'EXAMPLE OUTPUT:',
    '{"issues":[{"id":"ai-1","severity":"high","category":"logistics","title":"Missing Backup Power for Outdoor Audio","description":"Outdoor terrace has no generator or UPS listed.","fixInstruction":"Add a silent portable UPS/generator check to Day-Before checklist."}]}',
    'OUTPUT FORMAT (strict JSON only, no markdown):',
    '{"issues":[{"id":"ai-1","severity":"critical"|"high"|"medium","category":"budget"|"schedule"|"checklist"|"logistics","title":"string","description":"string","fixInstruction":"string"}]}',
  ].join('\n');
}
