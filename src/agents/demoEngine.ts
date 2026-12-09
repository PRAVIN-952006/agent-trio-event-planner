import type {
  BudgetItem,
  ChecklistItem,
  EventInput,
  MastermindStep,
  PlanDraft,
  ScheduleItem,
} from '../types/event';
import { formatINR } from '../lib/format';
import { rebalanceBudgetToCap } from './auditor';

type EventArchetype =
  | 'fest'
  | 'workshop'
  | 'wedding'
  | 'corporate'
  | 'birthday'
  | 'community';

function roundAllocation(value: number, cap: number): number {
  const step = cap < 5000 ? 50 : 100;
  return Math.max(step, Math.round(value / step) * step);
}

function getArchetype(eventType: string): EventArchetype {
  const lower = eventType.toLowerCase();
  if (/fest|hackathon|summit|conference|symposium|college/.test(lower)) return 'fest';
  if (/workshop|bootcamp|seminar|lab|training|meetup|class/.test(lower)) return 'workshop';
  if (/wedding|reception|engagement|sangeet|marriage|ceremony/.test(lower)) return 'wedding';
  if (/corporate|offsite|townhall|launch|retreat|networking|board|summit/.test(lower))
    return 'corporate';
  if (/birthday|anniversary|party|bash|celebration/.test(lower)) return 'birthday';
  return 'community';
}

interface ParsedNotesHints {
  targetHours: number | null;
  dietaryNote: string | null;
  needsLivestream: boolean;
}

function parseNotesHints(notes?: string): ParsedNotesHints {
  if (!notes) return { targetHours: null, dietaryNote: null, needsLivestream: false };
  const hourMatch = /\b([1-4])\s*-?\s*(?:hr|hour)s?\b/i.exec(notes);
  const targetHours = hourMatch
    ? Number(hourMatch[1])
    : /half[- ]?day/i.test(notes)
      ? 4
      : null;

  let dietaryNote: string | null = null;
  if (/vegan/i.test(notes)) dietaryNote = '100% vegan menu';
  else if (/jain/i.test(notes)) dietaryNote = 'Jain & vegetarian menu';
  else if (/veg(etarian)?/i.test(notes)) dietaryNote = 'vegetarian menu';

  const needsLivestream = /live ?stream|youtube|zoom|broadcast|record/i.test(notes);
  return { targetHours, dietaryNote, needsLivestream };
}

function toHHMM(mins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, Math.round(mins)));
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
}

export function generateDemoMastermindSteps(input: EventInput): MastermindStep[] {
  const perGuest = Math.round(input.budget / input.guestCount);
  const tightRatioNote =
    perGuest < 80
      ? ' Ultra-tight cap: prioritize zero-cost/sponsor refreshments.'
      : '';
  return [
    {
      id: 'step-1',
      order: 1,
      title: 'Architect Budget Cap & Cost Guardrails',
      assignedTo: 'workhorse',
      deliverable: 'budget',
      priority: 'critical',
      constraints: `Hard cap ${formatINR(input.budget)} (${formatINR(perGuest)}/guest for ${input.guestCount} guests); reserve >=10% contingency.${tightRatioNote}`,
      status: 'completed',
    },
    {
      id: 'step-2',
      order: 2,
      title: 'Sequence Run-of-Show & Transition Buffers',
      assignedTo: 'workhorse',
      deliverable: 'schedule',
      priority: 'critical',
      constraints: `Tailored ${input.eventType} timeline on ${input.eventDate} with setup, arrival, core program, dining, and wrap-up; zero overlaps.`,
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
      constraints:
        'Reject Draft v1 if spend > cap, any time windows collide, contingency < 8%, per-guest ratio is infeasible, or safety/AV/weather safeguards are missing.',
      status: 'completed',
    },
    {
      id: 'step-5',
      order: 5,
      title: 'Apply Revision Tickets & Certify Final Plan v2',
      assignedTo: 'workhorse',
      deliverable: 'audit',
      priority: 'high',
      constraints:
        'Resolve 100% of critical/high Devil’s Advocate tickets and achieve Plan Readiness Score >= 90/100.',
      status: 'completed',
    },
  ];
}

function buildArchetypeBudgetV1(
  archetype: EventArchetype,
  input: EventInput,
  dietaryNote: string | null
): BudgetItem[] {
  const cap = input.budget;
  const dietSuffix = dietaryNote ? ` (${dietaryNote})` : '';
  const isUltraTight = cap / input.guestCount < 80;

  if (archetype === 'fest') {
    return [
      {
        id: 'bud-1',
        category: 'Venue & Stage Infrastructure',
        allocated: roundAllocation(cap * 0.28, cap),
        rationale: 'Main auditorium, stalls, barricade rentals & generator backup.',
        isEssential: true,
      },
      {
        id: 'bud-2',
        category: isUltraTight ? 'Hydration & Sponsor Refreshments' : 'Food & Refreshments',
        allocated: roundAllocation(cap * 0.34, cap),
        rationale: isUltraTight
          ? `Water dispensers & partner-sponsored snacks for ${input.guestCount} attendees${dietSuffix}.`
          : `Breakfast snacks, lunch boxes, and hydration stations for ${input.guestCount} attendees${dietSuffix}.`,
        isEssential: true,
      },
      {
        id: 'bud-3',
        category: 'AV, Lighting & Live Stream',
        allocated: roundAllocation(cap * 0.18, cap),
        rationale: 'LED backdrop, wireless lapel mics, PA speakers & technician crew.',
        isEssential: true,
      },
      {
        id: 'bud-4',
        category: 'Prizes, Certificates & Swag Kits',
        allocated: roundAllocation(cap * 0.2, cap),
        rationale: 'Winner trophies, participant lanyards, stickers & printed badges.',
        isEssential: false,
      },
      {
        id: 'bud-5',
        category: 'Marketing, Banners & Photography',
        allocated: roundAllocation(cap * 0.12, cap),
        rationale: 'Campus standees, social reels videographer & stage photography.',
        isEssential: false,
      },
    ];
  }

  if (archetype === 'workshop') {
    return [
      {
        id: 'bud-1',
        category: 'Training Hall & Wi-Fi Upgrade',
        allocated: roundAllocation(cap * 0.26, cap),
        rationale: 'Classroom-style seating, dedicated router & power strips per table.',
        isEssential: true,
      },
      {
        id: 'bud-2',
        category: isUltraTight ? 'Hydration & Tea Counter' : 'Food, Tea & Working Lunch',
        allocated: roundAllocation(cap * 0.36, cap),
        rationale: isUltraTight
          ? `Bulk drinking water & tea/coffee station for ${input.guestCount} participants${dietSuffix}.`
          : `Morning coffee, mid-day lunch & evening tea for ${input.guestCount} builders${dietSuffix}.`,
        isEssential: true,
      },
      {
        id: 'bud-3',
        category: 'AV, Projector & Recording',
        allocated: roundAllocation(cap * 0.18, cap),
        rationale: 'HD projector, dual handheld mics & screen capture setup.',
        isEssential: true,
      },
      {
        id: 'bud-4',
        category: 'Workshop Kits & Print Handbooks',
        allocated: roundAllocation(cap * 0.2, cap),
        rationale: 'Notebooks, pens, printed prompt cheat-sheets & completion certificates.',
        isEssential: false,
      },
      {
        id: 'bud-5',
        category: 'Speaker Honorarium & Branding',
        allocated: roundAllocation(cap * 0.12, cap),
        rationale: 'Guest mentor gift hamper, backdrop banner & event photography.',
        isEssential: false,
      },
    ];
  }

  if (archetype === 'wedding') {
    return [
      {
        id: 'bud-1',
        category: 'Ceremony Venue & Seating',
        allocated: roundAllocation(cap * 0.28, cap),
        rationale: `Reserved ${input.venueType} ceremony & banquet space with guest seating.`,
        isEssential: true,
      },
      {
        id: 'bud-2',
        category: isUltraTight ? 'Light Refreshments & Hydration' : 'Wedding Catering & Dining',
        allocated: roundAllocation(cap * 0.38, cap),
        rationale: isUltraTight
          ? `Beverage counter & family-assisted snacks for ${input.guestCount} guests${dietSuffix}.`
          : `Welcome drinks, plated/buffet meal & dessert service for ${input.guestCount} guests${dietSuffix}.`,
        isEssential: true,
      },
      {
        id: 'bud-3',
        category: 'Floral Decor, Stage & Lighting',
        allocated: roundAllocation(cap * 0.22, cap),
        rationale: 'Ceremony stage backdrop, aisle florals, ambient lighting & signage.',
        isEssential: false,
      },
      {
        id: 'bud-4',
        category: 'Photography, Sound & Coordination',
        allocated: roundAllocation(cap * 0.24, cap),
        rationale: 'Candid photographer, ceremony PA mics & coordinator team.',
        isEssential: true,
      },
    ];
  }

  if (archetype === 'corporate') {
    return [
      {
        id: 'bud-1',
        category: 'Conference Venue & Breakout Rooms',
        allocated: roundAllocation(cap * 0.3, cap),
        rationale: `Executive ${input.venueType} hall with high-speed Wi-Fi and breakout seating.`,
        isEssential: true,
      },
      {
        id: 'bud-2',
        category: isUltraTight ? 'Coffee & Hydration Bar' : 'Executive Catering & Networking Meals',
        allocated: roundAllocation(cap * 0.34, cap),
        rationale: `Artisan coffee breaks, lunch & evening mixer for ${input.guestCount} attendees${dietSuffix}.`,
        isEssential: true,
      },
      {
        id: 'bud-3',
        category: 'AV, Stage Screen & Hybrid Broadcast',
        allocated: roundAllocation(cap * 0.22, cap),
        rationale: 'Podium mics, confidence monitor, projector & AV technician.',
        isEssential: true,
      },
      {
        id: 'bud-4',
        category: 'Branding, Badges & Team Merchandise',
        allocated: roundAllocation(cap * 0.26, cap),
        rationale: 'Lanyards, stage standees, welcome kits & event photography.',
        isEssential: false,
      },
    ];
  }

  if (archetype === 'birthday') {
    return [
      {
        id: 'bud-1',
        category: 'Venue Booking & Seating',
        allocated: roundAllocation(cap * 0.26, cap),
        rationale: `Reserved ${input.venueType} space with lounge seating & service staff.`,
        isEssential: true,
      },
      {
        id: 'bud-2',
        category: isUltraTight ? 'Cake, Snacks & Hydration' : 'Catering, Cake & Mocktails',
        allocated: roundAllocation(cap * 0.42, cap),
        rationale: `Starters, main course dinner, custom theme cake & drinks for ${input.guestCount} guests${dietSuffix}.`,
        isEssential: true,
      },
      {
        id: 'bud-3',
        category: 'Decor, Lighting & Photo Booth',
        allocated: roundAllocation(cap * 0.22, cap),
        rationale: 'Fairy lights, balloon arch, table centerpieces & instant print props.',
        isEssential: false,
      },
      {
        id: 'bud-4',
        category: 'Music, Games & Return Favors',
        allocated: roundAllocation(cap * 0.22, cap),
        rationale: 'Acoustic/DJ sound system, host games prizes & curated gift bags.',
        isEssential: false,
      },
    ];
  }

  // Generic / Community / Charity / Sports
  return [
    {
      id: 'bud-1',
      category: 'Venue & Logistics Infrastructure',
      allocated: roundAllocation(cap * 0.28, cap),
      rationale: `${input.venueType} venue reservation, seating, signage & operational gear for ${input.eventType}.`,
      isEssential: true,
    },
    {
      id: 'bud-2',
      category: isUltraTight ? 'Hydration & Community Refreshments' : 'Hospitality & Refreshments',
      allocated: roundAllocation(cap * 0.36, cap),
      rationale: isUltraTight
        ? `Water stations & sponsor-supported refreshments for ${input.guestCount} guests${dietSuffix}.`
        : `Refreshments and meal service for ${input.guestCount} attendees${dietSuffix}.`,
      isEssential: true,
    },
    {
      id: 'bud-3',
      category: 'Audio-Visual & Stage Support',
      allocated: roundAllocation(cap * 0.22, cap),
      rationale: 'PA speakers, wireless mics, display screen & lighting setup.',
      isEssential: true,
    },
    {
      id: 'bud-4',
      category: 'Program Materials, Signage & Media',
      allocated: roundAllocation(cap * 0.26, cap),
      rationale: 'Event banners, guest kits, photography & post-event documentation.',
      isEssential: false,
    },
  ];
}

function buildArchetypeScheduleV1(
  archetype: EventArchetype,
  input: EventInput,
  targetHours: number | null
): ScheduleItem[] {
  const base: ScheduleItem[] =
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
              title: 'Module 1: Core Concepts & Live Walkthrough',
              owner: 'Lead Instructor',
              location: 'Training Hall A',
              category: 'session',
              notes: 'Interactive walkthrough with live Q&A.',
            },
            {
              id: 'sch-3',
              startTime: '11:30',
              endTime: '13:00',
              title: 'Hands-On Lab & Guided Build Sprint',
              owner: 'Mentor Squad',
              location: 'Training Hall A',
              category: 'activity',
              notes: 'Guided practical exercise with 1 mentor per 15 participants.',
            },
            {
              id: 'sch-4',
              startTime: '13:00',
              endTime: '14:00',
              title: 'Working Lunch & Networking',
              owner: 'Catering Lead',
              location: 'Dining Lounge',
              category: 'food',
              notes: 'Buffet lunch with clearly labeled dietary options.',
            },
            {
              id: 'sch-5',
              startTime: '14:00',
              endTime: '16:00',
              title: 'Module 2: Evaluation, Guardrails & Live Deploy',
              owner: 'Lead Instructor',
              location: 'Training Hall A',
              category: 'session',
              notes: 'Deploy projects live and run verification checks.',
            },
            {
              id: 'sch-6',
              startTime: '16:00',
              endTime: '17:00',
              title: 'Lightning Demos, Certificates & Wrap-Up',
              owner: 'Community Manager',
              location: 'Training Hall A',
              category: 'wrapup',
              notes: 'Top demos, digital certificates, and feedback QR.',
            },
          ]
        : archetype === 'wedding'
          ? [
              {
                id: 'sch-1',
                startTime: '17:00',
                endTime: '17:45',
                title: 'Guest Arrival, Seating & Welcome Beverages',
                owner: 'Hospitality Coordinator',
                location: 'Main Entrance Lawn',
                category: 'registration',
                notes: 'Family greeting, seating guidance, and welcome drinks.',
              },
              {
                id: 'sch-2',
                startTime: '17:30',
                endTime: '18:30',
                title: 'Main Ceremony & Vows / Rituals',
                owner: 'Ceremony Officiant & Planner',
                location: 'Ceremony Stage',
                category: 'session',
                notes: 'Processional, rituals, and family blessings.',
              },
              {
                id: 'sch-3',
                startTime: '18:30',
                endTime: '19:15',
                title: 'Couple Portraits, Family Photos & Toasts',
                owner: 'Lead Photographer',
                location: 'Stage Backdrop',
                category: 'activity',
                notes: 'Structured family group photo sequence and speeches.',
              },
              {
                id: 'sch-4',
                startTime: '19:15',
                endTime: '20:45',
                title: 'Reception Dinner & Live Music',
                owner: 'Catering Captain',
                location: 'Banquet Dining Hall',
                category: 'food',
                notes: 'Staggered buffet counters with table service for elders.',
              },
              {
                id: 'sch-5',
                startTime: '20:45',
                endTime: '21:30',
                title: 'Farewell Send-Off & Gift Handover',
                owner: 'Event Coordinator',
                location: 'Main Exit Arch',
                category: 'wrapup',
                notes: 'Thank-you favors and vendor wrap-up.',
              },
            ]
          : archetype === 'corporate'
            ? [
                {
                  id: 'sch-1',
                  startTime: '09:00',
                  endTime: '09:45',
                  title: 'Badge Check-In & Executive Coffee',
                  owner: 'Workplace Ops Lead',
                  location: 'Atrium Lobby',
                  category: 'registration',
                  notes: 'Lanyard pickup, agenda packets, and coffee bar.',
                },
                {
                  id: 'sch-2',
                  startTime: '09:30',
                  endTime: '11:00',
                  title: 'Leadership Keynote & Roadmap Review',
                  owner: 'Executive Sponsor',
                  location: 'Main Conference Hall',
                  category: 'session',
                  notes: 'Quarterly goals, product milestones, and townhall Q&A.',
                },
                {
                  id: 'sch-3',
                  startTime: '11:00',
                  endTime: '12:30',
                  title: 'Cross-Functional Breakout Workshops',
                  owner: 'Department Leads',
                  location: 'Breakout Suites A–C',
                  category: 'activity',
                  notes: 'Focused working sessions with shared action tracker.',
                },
                {
                  id: 'sch-4',
                  startTime: '12:30',
                  endTime: '13:30',
                  title: 'Networking Lunch',
                  owner: 'Hospitality Lead',
                  location: 'Executive Dining Terrace',
                  category: 'food',
                  notes: 'Seated buffet lunch with dietary signage.',
                },
                {
                  id: 'sch-5',
                  startTime: '13:30',
                  endTime: '15:30',
                  title: 'Readouts, Alignment & Next-Quarter Commitments',
                  owner: 'Program Manager',
                  location: 'Main Conference Hall',
                  category: 'wrapup',
                  notes: 'Team readouts, executive closing remarks, and feedback survey.',
                },
              ]
            : archetype === 'birthday'
              ? [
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
                ]
              : [
                  {
                    id: 'sch-1',
                    startTime: '10:00',
                    endTime: '10:45',
                    title: `Guest Check-In & Welcome (${input.eventType})`,
                    owner: 'Registration Lead',
                    location: 'Main Entrance',
                    category: 'registration',
                    notes: 'Attendance check-in and event schedule handout.',
                  },
                  {
                    id: 'sch-2',
                    startTime: '10:30',
                    endTime: '11:45',
                    title: `Opening Address & Featured ${input.eventType} Program`,
                    owner: 'Event Director',
                    location: 'Main Hall',
                    category: 'session',
                    notes: 'Primary program presentation and guest remarks.',
                  },
                  {
                    id: 'sch-3',
                    startTime: '11:45',
                    endTime: '13:00',
                    title: 'Interactive Showcase & Group Activity',
                    owner: 'Program Coordinator',
                    location: 'Activity Zone',
                    category: 'activity',
                    notes: 'Participatory session tailored to attendees.',
                  },
                  {
                    id: 'sch-4',
                    startTime: '13:00',
                    endTime: '14:00',
                    title: 'Community Refreshments & Networking',
                    owner: 'Hospitality Lead',
                    location: 'Dining Area',
                    category: 'food',
                    notes: 'Refreshment stations and open networking.',
                  },
                  {
                    id: 'sch-5',
                    startTime: '14:00',
                    endTime: '15:00',
                    title: 'Closing Remarks, Highlights & Wrap-Up',
                    owner: 'Event Host',
                    location: 'Main Hall',
                    category: 'wrapup',
                    notes: 'Acknowledgments, group photo, and feedback QR.',
                  },
                ];

  // If user specified a compact duration (e.g., "2-hour wedding"), scale durations proportionally while preserving the v1 overlap for audit testing
  if (targetHours && targetHours <= 4) {
    const startMin = archetype === 'birthday' || archetype === 'wedding' ? 18 * 60 : 10 * 60;
    const blockDuration = Math.max(15, Math.floor((targetHours * 60) / base.length));
    return base.map((item, idx) => {
      const s = idx === 1 ? startMin + Math.max(10, blockDuration - 10) : startMin + idx * blockDuration;
      const e = s + blockDuration;
      return {
        ...item,
        startTime: toHHMM(s),
        endTime: toHHMM(e),
      };
    });
  }

  return base;
}

/**
 * Generates a realistic Workhorse Draft v1 that mirrors real-world first-draft AI pitfalls
 * (slight budget overrun, a real schedule overlap, missing contingency & venue/scale blind spots)
 * so Devil's Advocate catches concrete flaws and forces a genuine Workhorse v2 rework.
 */
export function generateDemoDraftV1(input: EventInput): PlanDraft {
  const archetype = getArchetype(input.eventType);
  const hints = parseNotesHints(input.notes);

  const budgetV1 = buildArchetypeBudgetV1(archetype, input, hints.dietaryNote);
  const scheduleV1 = buildArchetypeScheduleV1(archetype, input, hints.targetHours);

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
      task: hints.dietaryNote
        ? `Finalize catering (${hints.dietaryNote}) and serving headcount for ${input.guestCount} guests`
        : `Finalize catering menu, dietary options, and serving headcount for ${input.guestCount} guests`,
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
 * - Cuts overspend back to exact 100% of cap AND inserts a 10% Contingency Reserve
 * - Adds a pre-event Setup & AV Soundcheck block without wrapping past midnight
 * - Eliminates every schedule overlap with 10-min transition buffers (or 5-min for compact events)
 * - Adds all missing critical checklist safeguards (AV/power, weather backup, crowd permits, first-aid, tight-cap mitigation)
 */
export function generateDemoVerifiedV2(input: EventInput, draftV1: PlanDraft): PlanDraft {
  const cap = input.budget;
  const hints = parseNotesHints(input.notes);
  const perGuestCap = cap / Math.max(1, input.guestCount);

  // Build budget with 10% Contingency Reserve, then run exact-cap rebalancer
  const hasContingency = draftV1.budget.some((b) =>
    /contingency|buffer|emergency|reserve/i.test(b.category)
  );
  const rawBudgetV2: BudgetItem[] = [
    ...draftV1.budget.map((item) => ({
      ...item,
      allocated: item.isEssential ? item.allocated : Math.round(item.allocated * 0.85),
      rationale: item.isEssential
        ? item.rationale
        : `${item.rationale} (Right-sized in v2 to fit cap & fund contingency.)`,
    })),
    ...(hasContingency
      ? []
      : [
          {
            id: 'bud-contingency',
            category: 'Contingency Reserve (10%)',
            allocated: Math.round(cap * 0.1),
            rationale:
              'Added per Devil’s Advocate audit: emergency buffer for vendor overages, extra guests, or backup AV.',
            isEssential: true,
          },
        ]),
  ];

  const budgetV2 = rebalanceBudgetToCap(rawBudgetV2, cap);

  // Fix schedule: insert Setup & AV Soundcheck block and eliminate all overlaps without ever exceeding 23:55
  const sortedV1 = [...draftV1.schedule].sort((a, b) => {
    const [ah, am] = a.startTime.split(':').map(Number);
    const [bh, bm] = b.startTime.split(':').map(Number);
    return ah * 60 + am - (bh * 60 + bm);
  });

  const bufferMin = hints.targetHours && hints.targetHours <= 3 ? 5 : 10;
  const setupDuration = hints.targetHours && hints.targetHours <= 3 ? 30 : 45;
  const maxDayEnd = 23 * 60 + 50;

  const durations = sortedV1.map((item) => {
    const [sh, sm] = item.startTime.split(':').map(Number);
    const [eh, em] = item.endTime.split(':').map(Number);
    return Math.max(15, eh * 60 + em - (sh * 60 + sm));
  });

  const totalNeeded =
    setupDuration +
    durations.reduce((s, d) => s + d, 0) +
    Math.max(0, sortedV1.length - 1) * bufferMin;

  const firstParts = sortedV1[0]?.startTime.split(':').map(Number) ?? [9, 0];
  let firstStartMin = firstParts[0] * 60 + firstParts[1];
  if (firstStartMin + totalNeeded - setupDuration > maxDayEnd) {
    firstStartMin = Math.max(360, maxDayEnd - (totalNeeded - setupDuration));
  }
  const setupStartMin = Math.max(300, firstStartMin - setupDuration);

  const hasSetupAlready = sortedV1.some(
    (s) => s.category === 'setup' || /setup|soundcheck|av check|rehearsal/i.test(s.title)
  );

  const fixedSchedule: ScheduleItem[] = [];
  let cursorEnd = firstStartMin;

  if (!hasSetupAlready) {
    fixedSchedule.push({
      id: 'sch-setup',
      startTime: toHHMM(setupStartMin),
      endTime: toHHMM(firstStartMin),
      title: 'Venue Setup, AV Soundcheck & Vendor Load-In',
      owner: 'Production & AV Lead',
      location: 'Main Venue',
      category: 'setup',
      notes:
        'Added per Devil’s Advocate: mic test, projector/Wi-Fi check, signage & catering readiness.',
    });
  }

  for (let i = 0; i < sortedV1.length; i++) {
    const item = sortedV1[i];
    const [sh, sm] = item.startTime.split(':').map(Number);
    const origStart = sh * 60 + sm;
    const duration = durations[i];

    const isFirstAfterSetup = fixedSchedule.length === 0 || (fixedSchedule.length === 1 && !hasSetupAlready);
    const minAllowedStart = isFirstAfterSetup ? firstStartMin : cursorEnd + bufferMin;
    const newStart = Math.min(maxDayEnd - 15, Math.max(origStart, minAllowedStart));
    const newEnd = Math.min(maxDayEnd, newStart + duration);

    fixedSchedule.push({
      ...item,
      startTime: toHHMM(newStart),
      endTime: toHHMM(Math.max(newStart + 10, newEnd)),
      notes:
        newStart !== origStart
          ? `${item.notes} (Shifted +${bufferMin}m buffer in v2 to resolve clash.)`
          : item.notes,
    });
    cursorEnd = Math.max(newStart + 10, newEnd);
  }

  // Add all critical safeguards to checklist (deduplicated)
  const existingTasks = new Set(draftV1.checklist.map((c) => c.task.toLowerCase()));
  const extraChecklist: ChecklistItem[] = [];
  const pushUnique = (item: ChecklistItem) => {
    if (!existingTasks.has(item.task.toLowerCase())) {
      existingTasks.add(item.task.toLowerCase());
      extraChecklist.push(item);
    }
  };

  pushUnique({
    id: 'chk-av',
    task: 'Run full AV soundcheck, mic battery test, projector HDMI check & backup Wi-Fi hotspot',
    phase: 'Day-Before',
    owner: 'AV & Tech Lead',
    priority: 'critical',
    dueOffset: 'T-1 day',
    completed: false,
  });

  pushUnique({
    id: 'chk-firstaid',
    task: 'Stock on-site first-aid kit, drinking water & emergency hospital contact sheet',
    phase: 'Event-Day',
    owner: 'Safety Officer',
    priority: 'critical',
    dueOffset: 'T-1 hour',
    completed: false,
  });

  if (input.guestCount >= 100) {
    pushUnique({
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
    pushUnique({
      id: 'chk-weather',
      task: `Reserve weather/rain backup canopy tents & waterproof cable covers for ${input.venueType} zone`,
      phase: 'Pre-Event',
      owner: 'Venue Coordinator',
      priority: 'high',
      dueOffset: 'T-5 days',
      completed: false,
    });
  }

  if (perGuestCap < 80) {
    pushUnique({
      id: 'chk-tight-cap',
      task: `Lock in-kind food/beverage sponsors or BYO water dispenser stations (ultra-tight ${formatINR(Math.floor(perGuestCap))}/guest cap)`,
      phase: 'Pre-Event',
      owner: 'Partnerships & Finance Lead',
      priority: 'critical',
      dueOffset: 'T-10 days',
      completed: false,
    });
  }

  if (hints.needsLivestream) {
    pushUnique({
      id: 'chk-livestream',
      task: 'Run 15-minute test stream on primary + backup 5G hotspot for live broadcast',
      phase: 'Day-Before',
      owner: 'AV & Media Lead',
      priority: 'high',
      dueOffset: 'T-1 day',
      completed: false,
    });
  }

  pushUnique({
    id: 'chk-reconcile',
    task: 'Release unused 10% contingency reserve & archive final expense sheet',
    phase: 'Post-Event',
    owner: 'Finance Lead',
    priority: 'medium',
    dueOffset: 'T+2 days',
    completed: false,
  });

  return {
    version: 2,
    summary: `Verified Plan v2 for ${input.eventTitle}: 100% within ${formatINR(cap)} cap (incl. 10% contingency), zero schedule clashes, and full safety/AV coverage.`,
    schedule: fixedSchedule,
    budget: budgetV2,
    checklist: [...draftV1.checklist, ...extraChecklist],
  };
}
