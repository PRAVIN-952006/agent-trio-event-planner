export type EventArchetype =
  | 'fest'
  | 'workshop'
  | 'wedding'
  | 'corporate'
  | 'birthday'
  | 'community';

export interface ParsedNotesHints {
  targetHours: number | null;
  dietaryNote: string | null;
  needsLivestream: boolean;
}

/**
 * Rounds a budget allocation to the nearest clean ₹50 (small caps) or ₹100 step.
 */
export function roundAllocation(value: number, cap: number): number {
  const step = cap < 5000 ? 50 : 100;
  return Math.max(step, Math.round(value / step) * step);
}

/**
 * Classifies a free-text event type into one of the 6 supported event archetypes.
 */
export function getArchetype(eventType: string): EventArchetype {
  const lower = eventType.toLowerCase();
  if (/fest|hackathon|summit|conference|symposium|college/.test(lower)) return 'fest';
  if (/workshop|bootcamp|seminar|lab|training|meetup|class/.test(lower)) return 'workshop';
  if (/wedding|reception|engagement|sangeet|marriage|ceremony/.test(lower)) return 'wedding';
  if (/corporate|offsite|townhall|launch|retreat|networking|board|summit/.test(lower)) {
    return 'corporate';
  }
  if (/birthday|anniversary|party|bash|celebration/.test(lower)) return 'birthday';
  return 'community';
}

/**
 * Extracts duration, dietary, and livestream signals from optional free-text notes.
 */
export function parseNotesHints(notes?: string): ParsedNotesHints {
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

/**
 * Converts a minute offset from midnight into a zero-padded 24-hour HH:MM string.
 */
export function toHHMM(mins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, Math.round(mins)));
  return `${String(Math.floor(clamped / 60)).padStart(2, '0')}:${String(clamped % 60).padStart(2, '0')}`;
}
