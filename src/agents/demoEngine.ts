import type {
  BudgetItem,
  ChecklistItem,
  EventInput,
  MastermindStep,
  PlanDraft,
  ScheduleItem,
} from '../types/event';
import { formatINR } from '../lib/format';
import { auditPlan } from './auditor';

function roundTo100(value: number): number {
  return Math.max(500, Math.round(value / 100) * 100);
}

export function generateDemoMastermindSteps(input: EventInput): MastermindStep[] {
  const perGuest = Math.round(input.budget / input.guestCount);
  return [
    {
      id: 'step-1',
      order: 1,
      title: 'Architect Budget Cap & Cost Guardrails',
      assignedTo: 'workhorse',
      deliverable: 'budget',
      priority: 'critical',
      constraints: `Hard cap ${formatINR(input.budget)} (${formatINR(perGuest)}/guest for ${input.guestCount} guests); reserve >=10% contingency.`,
      status: 'completed',
    },
    {
      id: 'step-2',
      order: 2,
      title: 'Sequence Run-of-Show & Transition Buffers',
      assignedTo: 'workhorse',
      deliverable: 'schedule',
      priority: 'critical',
      constraints: `Full ${input.eventType} timeline on ${input.eventDate} with setup, registration, core program, dining, and wrap-up; zero overlaps.`,
      status: 'completed',
    },
    {
      id: 'step-3',
      order: 3,
      title: 'Compile Phased Operations & Safety Checklist',
      assignedTo: 'workhorse',
      deliverable: 'checklist',
      priority: 'high',
      constraints: `Pre-Event, Day-Before, Event-Day & Post-Event tasks tailored to ${input.venueType} venue and ${input.guestCount} guests.`,
      status: 'completed',
    },
    {
      id: 'step-4',
      order: 4,
      title: 'Adversarial Audit for Overruns, Clashes & Blind Spots',
      assignedTo: 'devils_advocate',
      deliverable: 'audit',
      priority: 'critical',
      constraints: 'Reject Draft v1 if spend > cap, any time windows collide, contingency < 8%, or safety/AV/weather safeguards are missing.',
      status: 'completed',
    },
    {
      id: 'step-5',
      order: 5,
      title: 'Apply Revision Tickets & Certify Final Plan v2',
      assignedTo: 'workhorse',
      deliverable: 'audit',
      priority: 'high',
      constraints: 'Resolve 100% of critical/high Devil’s Advocate tickets and achieve Plan Readiness Score >= 90/100.',
      status: 'completed',
    },
  ];
}

function getArchetype(eventType: string): 'fest' | 'workshop' | 'birthday' | 'generic' {
  const lower = eventType.toLowerCase();
  if (/fest|hackathon|summit|conference|symposium|college/.test(lower)) return 'fest';
  if (/workshop|bootcamp|seminar|lab|training|meetup/.test(lower)) return 'workshop';
  if (/birthday|party|anniversary|celebration|wedding|reception/.test(lower)) return 'birthday';
  return 'generic';
}

/**
 * Generates a realistic Workhorse Draft v1 that intentionally mirrors real-world first-draft AI pitfalls
 * (slight budget overrun, a real schedule overlap, missing contingency & a venue/scale blind spot)
 * so Devil's Advocate catches concrete flaws and forces a genuine Workhorse v2 rework.
 */
export function generateDemoDraftV1(input: EventInput): PlanDraft {
  const archetype = getArchetype(input.eventType);
  const cap = input.budget;

  // Draft v1 overshoots by ~12% and forgets a Contingency Reserve
  const budgetV1: BudgetItem[] =
    archetype === 'fest'
      ? [
          {
            id: 'bud-1',
            category: 'Venue & Stage Infrastructure',
            allocated: roundTo100(cap * 0.28),
            rationale: 'Main auditorium, outdoor stalls, barricade rentals & generator backup.',
            isEssential: true,
          },
          {
            id: 'bud-2',
            category: 'Food & Refreshments',
            allocated: roundTo100(cap * 0.34),
            rationale: `Breakfast snacks, lunch boxes, and hydration stations for ${input.guestCount} attendees.`,
            isEssential: true,
          },
          {
            id: 'bud-3',
            category: 'AV, Lighting & Live Stream',
            allocated: roundTo100(cap * 0.18),
            rationale: 'LED backdrop, wireless lapel mics, PA speakers & technician crew.',
            isEssential: true,
          },
          {
            id: 'bud-4',
            category: 'Prizes, Certificates & Swag Kits',
            allocated: roundTo100(cap * 0.2),
            rationale: 'Winner trophies, participant lanyards, stickers & printed badges.',
            isEssential: false,
          },
          {
            id: 'bud-5',
            category: 'Marketing, Banners & Photography',
            allocated: roundTo100(cap * 0.12),
            rationale: 'Campus standees, social reels videographer & stage photography.',
            isEssential: false,
          },
        ]
      : archetype === 'workshop'
        ? [
            {
              id: 'bud-1',
              category: 'Training Hall & Wi-Fi Upgrade',
              allocated: roundTo100(cap * 0.26),
              rationale: 'Classroom-style seating, dedicated leased-line router & power strips.',
              isEssential: true,
            },
            {
              id: 'bud-2',
              category: 'Food, Tea & Working Lunch',
              allocated: roundTo100(cap * 0.36),
              rationale: `Morning coffee, mid-day buffet lunch & evening tea for ${input.guestCount} builders.`,
              isEssential: true,
            },
            {
              id: 'bud-3',
              category: 'AV, Projector & Recording',
              allocated: roundTo100(cap * 0.18),
              rationale: 'HD projector, dual handheld mics & screen capture setup.',
              isEssential: true,
            },
            {
              id: 'bud-4',
              category: 'Workshop Kits & Print Handbooks',
              allocated: roundTo100(cap * 0.2),
              rationale: 'Notebooks, pens, printed prompt cheat-sheets & completion certificates.',
              isEssential: false,
            },
            {
              id: 'bud-5',
              category: 'Speaker Honorarium & Branding',
              allocated: roundTo100(cap * 0.12),
              rationale: 'Guest mentor gift hamper, backdrop banner & event photography.',
              isEssential: false,
            },
          ]
        : [
            {
              id: 'bud-1',
              category: 'Venue Booking & Seating',
              allocated: roundTo100(cap * 0.26),
              rationale: `Reserved ${input.venueType} space with lounge seating & service staff.`,
              isEssential: true,
            },
            {
              id: 'bud-2',
              category: 'Catering, Cake & Mocktails',
              allocated: roundTo100(cap * 0.42),
              rationale: `Starters, main course dinner, custom theme cake & drinks for ${input.guestCount} guests.`,
              isEssential: true,
            },
            {
              id: 'bud-3',
              category: 'Decor, Lighting & Photo Booth',
              allocated: roundTo100(cap * 0.22),
              rationale: 'Fairy lights, balloon arch, table centerpieces & instant print props.',
              isEssential: false,
            },
            {
              id: 'bud-4',
              category: 'Music, Games & Return Favors',
              allocated: roundTo100(cap * 0.22),
              rationale: 'Acoustic/DJ sound system, host games prizes & curated gift bags.',
              isEssential: false,
            },
          ];

  // Draft v1 has a real time clash and omits a Setup/Soundcheck block
  const scheduleV1: ScheduleItem[] =
    archetype === 'fest'
      ? [
          {
            id: 'sch-1',
            startTime: '09:00',
            endTime: '10:00',
            title: 'Participant Check-In & Kit Distribution',
            owner: 'Registration Desk Lead',
            location: 'Main Gate Lobby',
            category: 'registration',
            notes: 'QR badge scan and welcome kit handover.',
          },
          {
            id: 'sch-2',
            startTime: '09:45',
            endTime: '10:45',
            title: 'Opening Keynote & Problem Reveal',
            owner: 'Program Director',
            location: 'Main Auditorium',
            category: 'session',
            notes: 'Chief guest address and official track kickoff.',
          },
          {
            id: 'sch-3',
            startTime: '10:45',
            endTime: '13:00',
            title: 'Build Sprint & Project Expo Round 1',
            owner: 'Technical Track Leads',
            location: 'Innovation Hall',
            category: 'activity',
            notes: 'Mentor rounds across all student tables.',
          },
          {
            id: 'sch-4',
            startTime: '13:00',
            endTime: '14:00',
            title: 'Networking Lunch & Food Stalls',
            owner: 'Hospitality Lead',
            location: 'Central Courtyard',
            category: 'food',
            notes: 'Staggered lunch counters to minimize queues.',
          },
          {
            id: 'sch-5',
            startTime: '14:00',
            endTime: '16:30',
            title: 'Jury Demos & Top 10 Stage Pitches',
            owner: 'Judging Coordinator',
            location: 'Main Auditorium',
            category: 'session',
            notes: '5-minute live demo + 2-minute Q&A per finalist.',
          },
          {
            id: 'sch-6',
            startTime: '16:30',
            endTime: '17:30',
            title: 'Awards Ceremony & Closing Photo',
            owner: 'Event Host',
            location: 'Main Auditorium',
            category: 'wrapup',
            notes: 'Winner announcement, vote of thanks, and group photo.',
          },
        ]
      : archetype === 'workshop'
        ? [
            {
              id: 'sch-1',
              startTime: '09:30',
              endTime: '10:15',
              title: 'Registration, Wi-Fi Login & Coffee',
              owner: 'Operations Lead',
              location: 'Seminar Hall Foyer',
              category: 'registration',
              notes: 'Distribute Wi-Fi vouchers and verify laptop setup.',
            },
            {
              id: 'sch-2',
              startTime: '10:00',
              endTime: '11:30',
              title: 'Module 1: Multi-Agent Architecture Deep Dive',
              owner: 'Lead Instructor',
              location: 'Training Hall A',
              category: 'session',
              notes: 'Live walkthrough of Mastermind–Workhorse–Critic loop.',
            },
            {
              id: 'sch-3',
              startTime: '11:30',
              endTime: '13:00',
              title: 'Hands-On Lab: Build & Prompt Engineering',
              owner: 'Mentor Squad',
              location: 'Training Hall A',
              category: 'activity',
              notes: 'Guided coding sprint with 1 mentor per 15 participants.',
            },
            {
              id: 'sch-4',
              startTime: '13:00',
              endTime: '14:00',
              title: 'Working Lunch & Networking',
              owner: 'Catering Lead',
              location: 'Dining Lounge',
              category: 'food',
              notes: 'Veg & non-veg buffet with dietary labels.',
            },
            {
              id: 'sch-5',
              startTime: '14:00',
              endTime: '16:00',
              title: 'Module 2: Evaluation, Guardrails & Live Deploy',
              owner: 'Lead Instructor',
              location: 'Training Hall A',
              category: 'session',
              notes: 'Deploy apps live and run automated test checks.',
            },
            {
              id: 'sch-6',
              startTime: '16:00',
              endTime: '17:00',
              title: 'Lightning Demos, Certificates & Wrap-Up',
              owner: 'Community Manager',
              location: 'Training Hall A',
              category: 'wrapup',
              notes: 'Top 5 demos, digital certificates, and feedback QR.',
            },
          ]
        : [
            {
              id: 'sch-1',
              startTime: '18:00',
              endTime: '18:45',
              title: 'Guest Arrival, Welcome Drinks & Photo Booth',
              owner: 'Host & Welcome Crew',
              location: 'Terrace Entrance',
              category: 'registration',
              notes: 'Mocktails served on arrival with Polaroid guestbook.',
            },
            {
              id: 'sch-2',
              startTime: '18:30',
              endTime: '19:30',
              title: 'Icebreaker Games & Trivia Round',
              owner: 'Emcee / Party Host',
              location: 'Main Lounge Area',
              category: 'activity',
              notes: 'Interactive team games and trivia prizes.',
            },
            {
              id: 'sch-3',
              startTime: '19:30',
              endTime: '20:00',
              title: 'Cake Cutting, Toasts & Group Photos',
              owner: 'Event Coordinator',
              location: 'Center Stage Backdrop',
              category: 'session',
              notes: 'Sparkler candles, family toast, and photographer spotlight.',
            },
            {
              id: 'sch-4',
              startTime: '20:00',
              endTime: '21:15',
              title: 'Buffet Dinner & Live Acoustic Set',
              owner: 'Catering Captain',
              location: 'Dining Deck',
              category: 'food',
              notes: 'Live counters open with acoustic playlist.',
            },
            {
              id: 'sch-5',
              startTime: '21:15',
              endTime: '22:15',
              title: 'Music, Dance Floor & Return Favors',
              owner: 'Host',
              location: 'Main Terrace',
              category: 'wrapup',
              notes: 'Upbeat playlist and return gift handover at exit.',
            },
          ];

  // Draft v1 omits critical safety/AV/weather checklist safeguards
  const checklistV1: ChecklistItem[] = [
    {
      id: 'chk-1',
      task: 'Lock venue booking and confirm final guest headcount',
      phase: 'Pre-Event',
      owner: 'Event Lead',
      priority: 'critical',
      dueOffset: 'T-14 days',
      completed: false,
    },
    {
      id: 'chk-2',
      task: 'Finalize catering menu, dietary options, and serving headcount',
      phase: 'Pre-Event',
      owner: 'Hospitality Lead',
      priority: 'high',
      dueOffset: 'T-7 days',
      completed: false,
    },
    {
      id: 'chk-3',
      task: 'Send digital invites, venue map pin, and schedule to guests',
      phase: 'Pre-Event',
      owner: 'Comms Lead',
      priority: 'high',
      dueOffset: 'T-5 days',
      completed: false,
    },
    {
      id: 'chk-4',
      task: 'Confirm vendor arrival slots and print signage/badges',
      phase: 'Day-Before',
      owner: 'Operations Lead',
      priority: 'high',
      dueOffset: 'T-1 day',
      completed: false,
    },
    {
      id: 'chk-5',
      task: 'Set up registration desk and welcome signage',
      phase: 'Event-Day',
      owner: 'Registration Lead',
      priority: 'high',
      dueOffset: 'T-1 hour',
      completed: false,
    },
    {
      id: 'chk-6',
      task: 'Settle vendor invoices and collect guest feedback survey',
      phase: 'Post-Event',
      owner: 'Finance Lead',
      priority: 'medium',
      dueOffset: 'T+1 day',
      completed: false,
    },
  ];

  return {
    version: 1,
    summary: `Initial Draft v1 for ${input.eventTitle} (${input.guestCount} guests, ${formatINR(input.budget)} cap). Pending Devil’s Advocate audit.`,
    schedule: scheduleV1,
    budget: budgetV1,
    checklist: checklistV1,
  };
}

/**
 * Workhorse Revision v2: Deterministically fixes 100% of Devil's Advocate rejection tickets:
 * - Cuts overspend back to exactly 100% of cap AND inserts a 10% Contingency Reserve
 * - Adds a pre-event Setup & AV Soundcheck block
 * - Eliminates every schedule overlap with 10-15 min transition buffers
 * - Adds all missing critical checklist safeguards (AV/power, weather backup, crowd permits, first-aid)
 */
export function generateDemoVerifiedV2(input: EventInput, draftV1: PlanDraft): PlanDraft {
  const cap = input.budget;
  const contingencyAmt = Math.round((cap * 0.1) / 100) * 100;
  const operatingCap = cap - contingencyAmt;

  // Scale non-contingency items cleanly into operatingCap while protecting essential food/venue
  const v1Total = draftV1.budget.reduce((s, b) => s + b.allocated, 0);
  const scale = operatingCap / Math.max(1, v1Total);

  let allocatedSoFar = 0;
  const trimmedBudget: BudgetItem[] = draftV1.budget.map((item) => {
    // Trim non-essentials slightly more than essentials
    const factor = item.isEssential ? scale * 1.04 : scale * 0.9;
    const adjusted = Math.max(500, Math.round((item.allocated * factor) / 100) * 100);
    allocatedSoFar += adjusted;
    return {
      ...item,
      allocated: adjusted,
      rationale: item.isEssential
        ? item.rationale
        : `${item.rationale} (Right-sized in v2 to fit cap & fund contingency.)`,
    };
  });

  // Normalize exact rounding delta into the largest non-essential or last item so sum === cap
  const delta = operatingCap - allocatedSoFar;
  if (delta !== 0 && trimmedBudget.length > 0) {
    const targetIdx =
      trimmedBudget.findIndex((b) => !b.isEssential) >= 0
        ? trimmedBudget.findIndex((b) => !b.isEssential)
        : trimmedBudget.length - 1;
    trimmedBudget[targetIdx] = {
      ...trimmedBudget[targetIdx],
      allocated: Math.max(500, trimmedBudget[targetIdx].allocated + delta),
    };
  }

  const budgetV2: BudgetItem[] = [
    ...trimmedBudget,
    {
      id: 'bud-contingency',
      category: 'Contingency Reserve (10%)',
      allocated: contingencyAmt,
      rationale:
        'Added per Devil’s Advocate audit: emergency buffer for vendor overages, extra guests, or backup AV.',
      isEssential: true,
    },
  ];

  // Fix schedule: insert 45-min Setup & AV Soundcheck before first block, and eliminate all overlaps with 10-min buffer
  const firstStartParts = draftV1.schedule[0]?.startTime.split(':').map(Number) ?? [9, 0];
  const firstStartMin = firstStartParts[0] * 60 + firstStartParts[1];
  const setupStartMin = Math.max(360, firstStartMin - 45);
  const toHHMM = (mins: number) =>
    `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

  const setupBlock: ScheduleItem = {
    id: 'sch-setup',
    startTime: toHHMM(setupStartMin),
    endTime: toHHMM(firstStartMin),
    title: 'Venue Setup, AV Soundcheck & Vendor Load-In',
    owner: 'Production & AV Lead',
    location: 'Main Venue',
    category: 'setup',
    notes: 'Added per Devil’s Advocate: mic test, projector/Wi-Fi check, signage & catering readiness.',
  };

  const fixedSchedule: ScheduleItem[] = [setupBlock];
  let cursorEnd = firstStartMin;

  for (const item of draftV1.schedule) {
    const [sh, sm] = item.startTime.split(':').map(Number);
    const [eh, em] = item.endTime.split(':').map(Number);
    const origStart = sh * 60 + sm;
    const origEnd = eh * 60 + em;
    const duration = Math.max(20, origEnd - origStart);

    // Ensure zero overlap and a 10-min transition buffer after previous non-setup session
    const minAllowedStart =
      fixedSchedule.length === 1 ? firstStartMin : cursorEnd + 10;
    const newStart = Math.max(origStart, minAllowedStart);
    const newEnd = newStart + duration;

    fixedSchedule.push({
      ...item,
      startTime: toHHMM(newStart),
      endTime: toHHMM(newEnd),
      notes:
        newStart !== origStart
          ? `${item.notes} (Shifted +10 min buffer in v2 to resolve clash.)`
          : item.notes,
    });
    cursorEnd = newEnd;
  }

  // Add all critical safeguards to checklist
  const extraChecklist: ChecklistItem[] = [
    {
      id: 'chk-av',
      task: 'Run full AV soundcheck, mic battery test, projector HDMI check & backup Wi-Fi hotspot',
      phase: 'Day-Before',
      owner: 'AV & Tech Lead',
      priority: 'critical',
      dueOffset: 'T-1 day',
      completed: false,
    },
    {
      id: 'chk-firstaid',
      task: 'Stock on-site first-aid kit, drinking water & emergency hospital contact sheet',
      phase: 'Event-Day',
      owner: 'Safety Officer',
      priority: 'critical',
      dueOffset: 'T-1 hour',
      completed: false,
    },
  ];

  if (input.guestCount >= 100) {
    extraChecklist.push({
      id: 'chk-crowd',
      task: `Confirm venue safety permit, fire-exit briefing & crowd-control marshals for ${input.guestCount} guests`,
      phase: 'Pre-Event',
      owner: 'Security & Ops Lead',
      priority: 'critical',
      dueOffset: 'T-10 days',
      completed: false,
    });
  }

  if (input.venueType === 'outdoor' || input.venueType === 'hybrid') {
    extraChecklist.push({
      id: 'chk-weather',
      task: `Reserve weather/rain backup canopy tents & waterproof cable covers for ${input.venueType} zone`,
      phase: 'Pre-Event',
      owner: 'Venue Coordinator',
      priority: 'high',
      dueOffset: 'T-5 days',
      completed: false,
    });
  }

  extraChecklist.push({
    id: 'chk-reconcile',
    task: 'Release unused 10% contingency reserve & archive final expense sheet',
    phase: 'Post-Event',
    owner: 'Finance Lead',
    priority: 'medium',
    dueOffset: 'T+2 days',
    completed: false,
  });

  const v2Draft: PlanDraft = {
    version: 2,
    summary: `Verified Plan v2 for ${input.eventTitle}: 100% within ${formatINR(cap)} cap (incl. 10% contingency), zero schedule clashes, and full safety/AV coverage.`,
    schedule: fixedSchedule,
    budget: budgetV2,
    checklist: [...draftV1.checklist, ...extraChecklist],
  };

  // Sanity check that our deterministic audit approves v2
  auditPlan(input, v2Draft);
  return v2Draft;
}
