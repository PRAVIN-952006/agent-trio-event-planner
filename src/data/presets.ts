import type { EventPreset } from '../types/event';

export const EVENT_PRESETS: EventPreset[] = [
  {
    id: 'college-fest',
    label: 'College Tech Fest',
    badge: '₹1,50,000 · 300 guests',
    tagline: 'Full-day campus hackathon, keynote, stage AV & crowd ops',
    input: {
      eventType: 'College Tech Fest',
      eventTitle: 'InnovateX 2026 — Annual Campus Tech Fest',
      eventDate: '2026-12-20',
      budget: 150000,
      guestCount: 300,
      venueType: 'hybrid',
      notes: 'Main auditorium keynote + outdoor food stalls + 24-team project showcase.',
    },
  },
  {
    id: 'ai-workshop',
    label: 'AI Workshop',
    badge: '₹25,000 · 60 guests',
    tagline: 'Hands-on Gemini & multi-agent builder lab with lunch',
    input: {
      eventType: 'AI Workshop',
      eventTitle: 'Build With Multi-Agent AI — Hands-on Lab',
      eventDate: '2026-12-16',
      budget: 25000,
      guestCount: 60,
      venueType: 'indoor',
      notes: 'Requires high-speed Wi-Fi, power strips per table, projector, and tea/lunch.',
    },
  },
  {
    id: 'birthday-party',
    label: 'Birthday Party',
    badge: '₹40,000 · 45 guests',
    tagline: 'Evening celebration with catering, decor, games & cake',
    input: {
      eventType: 'Birthday Party',
      eventTitle: 'Aarav’s 25th Rooftop Birthday Bash',
      eventDate: '2026-12-19',
      budget: 40000,
      guestCount: 45,
      venueType: 'outdoor',
      notes: 'Evening rooftop terrace with live acoustic playlist, photo booth, and dinner.',
    },
  },
];
