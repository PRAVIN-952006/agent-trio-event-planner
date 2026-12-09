import { describe, expect, it } from 'vitest';
import { createGoogleCalendarUrl, generateICS } from '../lib/calendar';
import { EVENT_PRESETS } from '../data/presets';
import { generateDemoVerifiedV2, generateDemoDraftV1 } from '../agents/demoEngine';

describe('Google Calendar & ICS Export', () => {
  it('generates a valid Google Calendar template URL for a schedule block', () => {
    const url = createGoogleCalendarUrl(
      {
        id: 'sch-1',
        startTime: '09:00',
        endTime: '10:00',
        title: 'Opening Keynote',
        owner: 'Program Lead',
        location: 'Main Auditorium',
        category: 'session',
        notes: 'Bring clicker',
      },
      '2026-12-20',
      'InnovateX 2026'
    );

    expect(url).toContain('https://calendar.google.com/calendar/render?action=TEMPLATE');
    expect(url).toContain('dates=20261220T090000%2F20261220T100000');
    expect(url).toContain('Main+Auditorium');
  });

  it('generates a valid RFC 5545 .ics calendar payload', () => {
    const input = EVENT_PRESETS[0].input;
    const v2 = generateDemoVerifiedV2(input, generateDemoDraftV1(input));
    const ics = generateICS(input, v2.schedule);

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('END:VCALENDAR');
    expect(ics).toContain(input.eventTitle);
  });
});
