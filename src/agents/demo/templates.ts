import type { BudgetItem, EventInput, ScheduleItem } from '../../types/event';
import { roundAllocation, toHHMM, type EventArchetype } from './archetypes';

interface BudgetSpec {
  id: string;
  category: string;
  tightCategory?: string;
  ratio: number;
  rationale: (input: EventInput, dietSuffix: string, isUltraTight: boolean) => string;
  isEssential: boolean;
}

type ScheduleTuple = [
  id: string,
  startTime: string,
  endTime: string,
  title: string,
  owner: string,
  location: string,
  category: ScheduleItem['category'],
  notes: string,
];

const BUDGET_SPECS: Record<EventArchetype, BudgetSpec[]> = {
  fest: [
    { id: 'bud-1', category: 'Venue & Stage Infrastructure', ratio: 0.28, rationale: () => 'Main auditorium, stalls, barricade rentals & generator backup.', isEssential: true },
    {
      id: 'bud-2',
      category: 'Food & Refreshments',
      tightCategory: 'Hydration & Sponsor Refreshments',
      ratio: 0.34,
      rationale: (i, d, t) =>
        t
          ? `Water dispensers & partner-sponsored snacks for ${i.guestCount} attendees${d}.`
          : `Breakfast snacks, lunch boxes, and hydration stations for ${i.guestCount} attendees${d}.`,
      isEssential: true,
    },
    { id: 'bud-3', category: 'AV, Lighting & Live Stream', ratio: 0.18, rationale: () => 'LED backdrop, wireless lapel mics, PA speakers & technician crew.', isEssential: true },
    { id: 'bud-4', category: 'Prizes, Certificates & Swag Kits', ratio: 0.2, rationale: () => 'Winner trophies, participant lanyards, stickers & printed badges.', isEssential: false },
    { id: 'bud-5', category: 'Marketing, Banners & Photography', ratio: 0.12, rationale: () => 'Campus standees, social reels videographer & stage photography.', isEssential: false },
  ],
  workshop: [
    { id: 'bud-1', category: 'Training Hall & Wi-Fi Upgrade', ratio: 0.26, rationale: () => 'Classroom-style seating, dedicated router & power strips per table.', isEssential: true },
    {
      id: 'bud-2',
      category: 'Food, Tea & Working Lunch',
      tightCategory: 'Hydration & Tea Counter',
      ratio: 0.36,
      rationale: (i, d, t) =>
        t
          ? `Bulk drinking water & tea/coffee station for ${i.guestCount} participants${d}.`
          : `Morning coffee, mid-day lunch & evening tea for ${i.guestCount} builders${d}.`,
      isEssential: true,
    },
    { id: 'bud-3', category: 'AV, Projector & Recording', ratio: 0.18, rationale: () => 'HD projector, dual handheld mics & screen capture setup.', isEssential: true },
    { id: 'bud-4', category: 'Workshop Kits & Print Handbooks', ratio: 0.2, rationale: () => 'Notebooks, pens, printed prompt cheat-sheets & completion certificates.', isEssential: false },
    { id: 'bud-5', category: 'Speaker Honorarium & Branding', ratio: 0.12, rationale: () => 'Guest mentor gift hamper, backdrop banner & event photography.', isEssential: false },
  ],
  wedding: [
    { id: 'bud-1', category: 'Ceremony Venue & Seating', ratio: 0.28, rationale: (i) => `Reserved ${i.venueType} ceremony & banquet space with guest seating.`, isEssential: true },
    {
      id: 'bud-2',
      category: 'Wedding Catering & Dining',
      tightCategory: 'Light Refreshments & Hydration',
      ratio: 0.38,
      rationale: (i, d, t) =>
        t
          ? `Beverage counter & family-assisted snacks for ${i.guestCount} guests${d}.`
          : `Welcome drinks, plated/buffet meal & dessert service for ${i.guestCount} guests${d}.`,
      isEssential: true,
    },
    { id: 'bud-3', category: 'Floral Decor, Stage & Lighting', ratio: 0.22, rationale: () => 'Ceremony stage backdrop, aisle florals, ambient lighting & signage.', isEssential: false },
    { id: 'bud-4', category: 'Photography, Sound & Coordination', ratio: 0.24, rationale: () => 'Candid photographer, ceremony PA mics & coordinator team.', isEssential: true },
  ],
  corporate: [
    { id: 'bud-1', category: 'Conference Venue & Breakout Rooms', ratio: 0.3, rationale: (i) => `Executive ${i.venueType} hall with high-speed Wi-Fi and breakout seating.`, isEssential: true },
    {
      id: 'bud-2',
      category: 'Executive Catering & Networking Meals',
      tightCategory: 'Coffee & Hydration Bar',
      ratio: 0.34,
      rationale: (i, d) => `Artisan coffee breaks, lunch & evening mixer for ${i.guestCount} attendees${d}.`,
      isEssential: true,
    },
    { id: 'bud-3', category: 'AV, Stage Screen & Hybrid Broadcast', ratio: 0.22, rationale: () => 'Podium mics, confidence monitor, projector & AV technician.', isEssential: true },
    { id: 'bud-4', category: 'Branding, Badges & Team Merchandise', ratio: 0.26, rationale: () => 'Lanyards, stage standees, welcome kits & event photography.', isEssential: false },
  ],
  birthday: [
    { id: 'bud-1', category: 'Venue Booking & Seating', ratio: 0.26, rationale: (i) => `Reserved ${i.venueType} space with lounge seating & service staff.`, isEssential: true },
    {
      id: 'bud-2',
      category: 'Catering, Cake & Mocktails',
      tightCategory: 'Cake, Snacks & Hydration',
      ratio: 0.42,
      rationale: (i, d) => `Starters, main course dinner, custom theme cake & drinks for ${i.guestCount} guests${d}.`,
      isEssential: true,
    },
    { id: 'bud-3', category: 'Decor, Lighting & Photo Booth', ratio: 0.22, rationale: () => 'Fairy lights, balloon arch, table centerpieces & instant print props.', isEssential: false },
    { id: 'bud-4', category: 'Music, Games & Return Favors', ratio: 0.22, rationale: () => 'Acoustic/DJ sound system, host games prizes & curated gift bags.', isEssential: false },
  ],
  community: [
    { id: 'bud-1', category: 'Venue & Logistics Infrastructure', ratio: 0.28, rationale: (i) => `${i.venueType} venue reservation, seating, signage & operational gear for ${i.eventType}.`, isEssential: true },
    {
      id: 'bud-2',
      category: 'Hospitality & Refreshments',
      tightCategory: 'Hydration & Community Refreshments',
      ratio: 0.36,
      rationale: (i, d, t) =>
        t
          ? `Water stations & sponsor-supported refreshments for ${i.guestCount} guests${d}.`
          : `Refreshments and meal service for ${i.guestCount} attendees${d}.`,
      isEssential: true,
    },
    { id: 'bud-3', category: 'Audio-Visual & Stage Support', ratio: 0.22, rationale: () => 'PA speakers, wireless mics, display screen & lighting setup.', isEssential: true },
    { id: 'bud-4', category: 'Program Materials, Signage & Media', ratio: 0.26, rationale: () => 'Event banners, guest kits, photography & post-event documentation.', isEssential: false },
  ],
};

const SCHEDULE_SPECS: Record<Exclude<EventArchetype, 'community'>, ScheduleTuple[]> = {
  fest: [
    ['sch-1', '09:00', '10:00', 'Participant Check-In & Kit Distribution', 'Registration Desk Lead', 'Main Gate Lobby', 'registration', 'QR badge scan and welcome kit handover.'],
    ['sch-2', '09:45', '10:45', 'Opening Keynote & Problem Reveal', 'Program Director', 'Main Auditorium', 'session', 'Chief guest address and official track kickoff.'],
    ['sch-3', '10:45', '13:00', 'Build Sprint & Project Expo Round 1', 'Technical Track Leads', 'Innovation Hall', 'activity', 'Mentor rounds across all student tables.'],
    ['sch-4', '13:00', '14:00', 'Networking Lunch & Food Stalls', 'Hospitality Lead', 'Central Courtyard', 'food', 'Staggered lunch counters to minimize queues.'],
    ['sch-5', '14:00', '16:30', 'Jury Demos & Top 10 Stage Pitches', 'Judging Coordinator', 'Main Auditorium', 'session', '5-minute live demo + 2-minute Q&A per finalist.'],
    ['sch-6', '16:30', '17:30', 'Awards Ceremony & Closing Photo', 'Event Host', 'Main Auditorium', 'wrapup', 'Winner announcement, vote of thanks, and group photo.'],
  ],
  workshop: [
    ['sch-1', '09:30', '10:15', 'Registration, Wi-Fi Login & Coffee', 'Operations Lead', 'Seminar Hall Foyer', 'registration', 'Distribute Wi-Fi vouchers and verify laptop setup.'],
    ['sch-2', '10:00', '11:30', 'Module 1: Core Concepts & Live Walkthrough', 'Lead Instructor', 'Training Hall A', 'session', 'Interactive walkthrough with live Q&A.'],
    ['sch-3', '11:30', '13:00', 'Hands-On Lab & Guided Build Sprint', 'Mentor Squad', 'Training Hall A', 'activity', 'Guided practical exercise with 1 mentor per 15 participants.'],
    ['sch-4', '13:00', '14:00', 'Working Lunch & Networking', 'Catering Lead', 'Dining Lounge', 'food', 'Buffet lunch with clearly labeled dietary options.'],
    ['sch-5', '14:00', '16:00', 'Module 2: Evaluation, Guardrails & Live Deploy', 'Lead Instructor', 'Training Hall A', 'session', 'Deploy projects live and run verification checks.'],
    ['sch-6', '16:00', '17:00', 'Lightning Demos, Certificates & Wrap-Up', 'Community Manager', 'Training Hall A', 'wrapup', 'Top demos, digital certificates, and feedback QR.'],
  ],
  wedding: [
    ['sch-1', '17:00', '17:45', 'Guest Arrival, Seating & Welcome Beverages', 'Hospitality Coordinator', 'Main Entrance Lawn', 'registration', 'Family greeting, seating guidance, and welcome drinks.'],
    ['sch-2', '17:30', '18:30', 'Main Ceremony & Vows / Rituals', 'Ceremony Officiant & Planner', 'Ceremony Stage', 'session', 'Processional, rituals, and family blessings.'],
    ['sch-3', '18:30', '19:15', 'Couple Portraits, Family Photos & Toasts', 'Lead Photographer', 'Stage Backdrop', 'activity', 'Structured family group photo sequence and speeches.'],
    ['sch-4', '19:15', '20:45', 'Reception Dinner & Live Music', 'Catering Captain', 'Banquet Dining Hall', 'food', 'Staggered buffet counters with table service for elders.'],
    ['sch-5', '20:45', '21:30', 'Farewell Send-Off & Gift Handover', 'Event Coordinator', 'Main Exit Arch', 'wrapup', 'Thank-you favors and vendor wrap-up.'],
  ],
  corporate: [
    ['sch-1', '09:00', '09:45', 'Badge Check-In & Executive Coffee', 'Workplace Ops Lead', 'Atrium Lobby', 'registration', 'Lanyard pickup, agenda packets, and coffee bar.'],
    ['sch-2', '09:30', '11:00', 'Leadership Keynote & Roadmap Review', 'Executive Sponsor', 'Main Conference Hall', 'session', 'Quarterly goals, product milestones, and townhall Q&A.'],
    ['sch-3', '11:00', '12:30', 'Cross-Functional Breakout Workshops', 'Department Leads', 'Breakout Suites A–C', 'activity', 'Focused working sessions with shared action tracker.'],
    ['sch-4', '12:30', '13:30', 'Networking Lunch', 'Hospitality Lead', 'Executive Dining Terrace', 'food', 'Seated buffet lunch with dietary signage.'],
    ['sch-5', '13:30', '15:30', 'Readouts, Alignment & Next-Quarter Commitments', 'Program Manager', 'Main Conference Hall', 'wrapup', 'Team readouts, executive closing remarks, and feedback survey.'],
  ],
  birthday: [
    ['sch-1', '18:00', '18:45', 'Guest Arrival, Welcome Drinks & Photo Booth', 'Host & Welcome Crew', 'Terrace Entrance', 'registration', 'Mocktails served on arrival with Polaroid guestbook.'],
    ['sch-2', '18:30', '19:30', 'Icebreaker Games & Trivia Round', 'Emcee / Party Host', 'Main Lounge Area', 'activity', 'Interactive team games and trivia prizes.'],
    ['sch-3', '19:30', '20:00', 'Cake Cutting, Toasts & Group Photos', 'Event Coordinator', 'Center Stage Backdrop', 'session', 'Sparkler candles, family toast, and photographer spotlight.'],
    ['sch-4', '20:00', '21:15', 'Buffet Dinner & Live Acoustic Set', 'Catering Captain', 'Dining Deck', 'food', 'Live counters open with acoustic playlist.'],
    ['sch-5', '21:15', '22:15', 'Music, Dance Floor & Return Favors', 'Host', 'Main Terrace', 'wrapup', 'Upbeat playlist and return gift handover at exit.'],
  ],
};

/**
 * Builds the archetype-tailored Draft v1 budget breakdown (intentionally ~12% over cap so
 * Devil's Advocate catches concrete overruns and missing contingency).
 */
export function buildArchetypeBudgetV1(
  archetype: EventArchetype,
  input: EventInput,
  dietaryNote: string | null
): BudgetItem[] {
  const cap = input.budget;
  const dietSuffix = dietaryNote ? ` (${dietaryNote})` : '';
  const isUltraTight = cap / input.guestCount < 80;

  return BUDGET_SPECS[archetype].map((spec) => ({
    id: spec.id,
    category: isUltraTight && spec.tightCategory ? spec.tightCategory : spec.category,
    allocated: roundAllocation(cap * spec.ratio, cap),
    rationale: spec.rationale(input, dietSuffix, isUltraTight),
    isEssential: spec.isEssential,
  }));
}

/**
 * Builds the archetype-tailored Draft v1 schedule (including a deliberate overlap for audit
 * verification and compact duration scaling when notes specify a 1–4 hour event).
 */
export function buildArchetypeScheduleV1(
  archetype: EventArchetype,
  input: EventInput,
  targetHours: number | null
): ScheduleItem[] {
  const tuples: ScheduleTuple[] =
    archetype === 'community'
      ? [
          ['sch-1', '10:00', '10:45', `Guest Check-In & Welcome (${input.eventType})`, 'Registration Lead', 'Main Entrance', 'registration', 'Attendance check-in and event schedule handout.'],
          ['sch-2', '10:30', '11:45', `Opening Address & Featured ${input.eventType} Program`, 'Event Director', 'Main Hall', 'session', 'Primary program presentation and guest remarks.'],
          ['sch-3', '11:45', '13:00', 'Interactive Showcase & Group Activity', 'Program Coordinator', 'Activity Zone', 'activity', 'Participatory session tailored to attendees.'],
          ['sch-4', '13:00', '14:00', 'Community Refreshments & Networking', 'Hospitality Lead', 'Dining Area', 'food', 'Refreshment stations and open networking.'],
          ['sch-5', '14:00', '15:00', 'Closing Remarks, Highlights & Wrap-Up', 'Event Host', 'Main Hall', 'wrapup', 'Acknowledgments, group photo, and feedback QR.'],
        ]
      : SCHEDULE_SPECS[archetype];

  const base: ScheduleItem[] = tuples.map(
    ([id, startTime, endTime, title, owner, location, category, notes]) => ({
      id,
      startTime,
      endTime,
      title,
      owner,
      location,
      category,
      notes,
    })
  );

  if (targetHours && targetHours <= 4) {
    const startMin = archetype === 'birthday' || archetype === 'wedding' ? 18 * 60 : 10 * 60;
    const blockDuration = Math.max(15, Math.floor((targetHours * 60) / base.length));
    return base.map((item, idx) => {
      const s =
        idx === 1 ? startMin + Math.max(10, blockDuration - 10) : startMin + idx * blockDuration;
      return {
        ...item,
        startTime: toHHMM(s),
        endTime: toHHMM(s + blockDuration),
      };
    });
  }

  return base;
}
