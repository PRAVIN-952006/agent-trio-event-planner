import type { EventInput, ScheduleItem } from '../types/event';
import { parseTimeToMinutes } from './format';

function toGoogleCalendarTimestamp(isoDate: string, timeHHMM: string): string {
  const cleanDate = isoDate.replace(/-/g, '');
  const [hh = '09', mm = '00'] = timeHHMM.split(':');
  return `${cleanDate}T${hh.padStart(2, '0')}${mm.padStart(2, '0')}00`;
}

/**
 * Generates a 1-click "Add to Google Calendar" URL for a single schedule block.
 */
export function createGoogleCalendarUrl(
  item: ScheduleItem,
  eventDate: string,
  eventTitle: string
): string {
  const start = toGoogleCalendarTimestamp(eventDate, item.startTime);
  const end = toGoogleCalendarTimestamp(eventDate, item.endTime);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${eventTitle}: ${item.title}`,
    dates: `${start}/${end}`,
    details: `Owner: ${item.owner}\nCategory: ${item.category}\n${item.notes}\n\nPlanned & verified by The Agent Trio (AI Event Planner).`,
    location: item.location,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Escapes RFC 5545 text values and neutralizes CRLF property-injection attacks.
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

function sanitizeUidPart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '');
}

/**
 * Generates an RFC 5545 .ics calendar file containing all schedule sessions.
 */
export function generateICS(input: EventInput, schedule: ScheduleItem[]): string {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//The Agent Trio//AI Event Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(input.eventTitle)}`,
  ];

  const sorted = [...schedule].sort(
    (a, b) => (parseTimeToMinutes(a.startTime) ?? 0) - (parseTimeToMinutes(b.startTime) ?? 0)
  );

  for (const item of sorted) {
    const dtStart = toGoogleCalendarTimestamp(input.eventDate, item.startTime);
    const dtEnd = toGoogleCalendarTimestamp(input.eventDate, item.endTime);
    const uid = `${sanitizeUidPart(item.id) || 'evt'}-${sanitizeUidPart(input.eventDate)}@agent-trio-planner`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${escapeIcsText(`${input.eventTitle} — ${item.title}`)}`,
      `LOCATION:${escapeIcsText(item.location)}`,
      `DESCRIPTION:${escapeIcsText(`Owner: ${item.owner}. ${item.notes}`)}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
