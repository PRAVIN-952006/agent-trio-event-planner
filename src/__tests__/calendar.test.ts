import { describe, expect, it } from 'vitest';
import { createGoogleCalendarUrl, escapeIcsText, generateICS } from '../lib/calendar';
import { escapeMarkdownCell, exportPlanToMarkdown } from '../lib/export';
import { EVENT_PRESETS } from '../data/presets';
import { runAgentTrio } from '../agents/orchestrator';
import { generateDemoVerifiedV2, generateDemoDraftV1 } from '../agents/demoEngine';

describe('Google Calendar, ICS & Markdown Export Security', () => {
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

  it('neutralizes CRLF ICS property injection attacks', () => {
    const malicious = 'Keynote\r\nBEGIN:VEVENT\r\nSUMMARY:Injected;Evil,Event';
    const escaped = escapeIcsText(malicious);
    expect(escaped).not.toContain('\r');
    expect(escaped).not.toContain('\n');
    expect(escaped).toContain('\\nBEGIN:VEVENT');
    expect(escaped).toContain('\\;Evil\\,Event');

    const ics = generateICS(
      { ...EVENT_PRESETS[1].input, eventTitle: malicious },
      [
        {
          id: 'sch-1\r\nEVIL',
          startTime: '09:00',
          endTime: '10:00',
          title: 'Safe Session',
          owner: 'Lead',
          location: 'Hall',
          category: 'session',
          notes: malicious,
        },
      ]
    );
    // Must contain exactly ONE VEVENT block, never an injected second VEVENT
    expect(ics.match(/^BEGIN:VEVENT$/gm)).toHaveLength(1);
  });

  it('escapes pipes and newlines in Markdown export tables', async () => {
    expect(escapeMarkdownCell('Stage | Main\nHall `A`')).toBe('Stage \\| Main Hall \\`A\\`');

    const result = await runAgentTrio(EVENT_PRESETS[1].input, { stepDelayMs: 0 });
    const md = exportPlanToMarkdown(
      result,
      [
        {
          ...result.verifiedV2.schedule[0],
          title: 'Keynote | Track A',
        },
      ],
      result.verifiedV2.budget,
      result.verifiedV2.checklist
    );
    expect(md).toContain('Keynote \\| Track A');
    expect(md).toContain('## Devil’s Advocate Audit Trail');
  });
});
