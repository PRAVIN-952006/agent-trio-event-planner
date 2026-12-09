import { memo, useState, type FormEvent } from 'react';
import { Calendar, IndianRupee, Play, Sparkles, Users, Zap } from 'lucide-react';
import type { EventInput, EventPreset, VenueType } from '../types/event';
import { EVENT_PRESETS } from '../data/presets';
import { validateEventInput } from '../lib/validation';

interface EventFormProps {
  isRunning: boolean;
  onSubmit: (input: EventInput) => void;
}

export const EventForm = memo(function EventForm({ isRunning, onSubmit }: EventFormProps) {
  const defaultPreset = EVENT_PRESETS[0].input;
  const [eventType, setEventType] = useState(defaultPreset.eventType);
  const [eventTitle, setEventTitle] = useState(defaultPreset.eventTitle);
  const [eventDate, setEventDate] = useState(defaultPreset.eventDate);
  const [budget, setBudget] = useState(String(defaultPreset.budget));
  const [guestCount, setGuestCount] = useState(String(defaultPreset.guestCount));
  const [venueType, setVenueType] = useState<VenueType>(defaultPreset.venueType);
  const [notes, setNotes] = useState(defaultPreset.notes ?? '');
  const [errors, setErrors] = useState<Partial<Record<keyof EventInput, string>>>({});
  const [activePresetId, setActivePresetId] = useState<string>(EVENT_PRESETS[0].id);

  const handlePresetClick = (preset: EventPreset) => {
    setActivePresetId(preset.id);
    setEventType(preset.input.eventType);
    setEventTitle(preset.input.eventTitle);
    setEventDate(preset.input.eventDate);
    setBudget(String(preset.input.budget));
    setGuestCount(String(preset.input.guestCount));
    setVenueType(preset.input.venueType);
    setNotes(preset.input.notes ?? '');
    setErrors({});
    onSubmit(preset.input);
  };

  const handleFormSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const validation = validateEventInput({
      eventType,
      eventTitle,
      eventDate,
      budget,
      guestCount,
      venueType,
      notes,
    });

    if (!validation.success || !validation.data) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    onSubmit(validation.data);
  };

  return (
    <section
      aria-labelledby="planner-form-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="planner-form-heading" className="text-lg font-bold text-slate-900">
            1. Define Your Event Brief
          </h2>
          <p className="text-sm text-slate-600">
            Pick a 1-click scenario to watch the 3-agent loop immediately, or customize every field.
          </p>
        </div>
      </div>

      {/* 1-Click Judge Presets */}
      <div className="mb-6">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
          <Zap className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
          1-Click Instant Scenarios
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          {EVENT_PRESETS.map((preset) => {
            const isSelected = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isSelected}
                disabled={isRunning}
                onClick={() => handlePresetClick(preset)}
                className={`group rounded-xl border p-3.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500'
                    : 'border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-indigo-50/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">{preset.label}</span>
                  <Sparkles
                    className={`h-4 w-4 ${isSelected ? 'text-indigo-600' : 'text-slate-500 group-hover:text-indigo-500'}`}
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1 text-xs font-semibold text-indigo-700">{preset.badge}</p>
                <p className="mt-1 text-xs text-slate-600">{preset.tagline}</p>
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="eventType" className="block text-xs font-semibold text-slate-700">
              Event Type <span className="text-rose-600">*</span>
            </label>
            <input
              id="eventType"
              name="eventType"
              type="text"
              required
              value={eventType}
              onChange={(e) => {
                setActivePresetId('');
                setEventType(e.target.value);
              }}
              aria-invalid={Boolean(errors.eventType)}
              aria-describedby={errors.eventType ? 'eventType-error' : undefined}
              placeholder="e.g., College Fest, AI Workshop, Birthday Party"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            {errors.eventType && (
              <p id="eventType-error" role="alert" className="mt-1 text-xs font-medium text-rose-700">
                {errors.eventType}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="eventTitle" className="block text-xs font-semibold text-slate-700">
              Event Name <span className="text-rose-600">*</span>
            </label>
            <input
              id="eventTitle"
              name="eventTitle"
              type="text"
              required
              value={eventTitle}
              onChange={(e) => {
                setActivePresetId('');
                setEventTitle(e.target.value);
              }}
              aria-invalid={Boolean(errors.eventTitle)}
              aria-describedby={errors.eventTitle ? 'eventTitle-error' : undefined}
              placeholder="e.g., InnovateX 2026 Tech Fest"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            {errors.eventTitle && (
              <p id="eventTitle-error" role="alert" className="mt-1 text-xs font-medium text-rose-700">
                {errors.eventTitle}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="eventDate" className="block text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                Event Date <span className="text-rose-600">*</span>
              </span>
            </label>
            <input
              id="eventDate"
              name="eventDate"
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              aria-invalid={Boolean(errors.eventDate)}
              aria-describedby={errors.eventDate ? 'eventDate-error' : undefined}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            {errors.eventDate && (
              <p id="eventDate-error" role="alert" className="mt-1 text-xs font-medium text-rose-700">
                {errors.eventDate}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="budget" className="block text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1">
                <IndianRupee className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                Total Budget (₹ INR) <span className="text-rose-600">*</span>
              </span>
            </label>
            <input
              id="budget"
              name="budget"
              type="number"
              min={1000}
              max={50000000}
              step={500}
              required
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              aria-invalid={Boolean(errors.budget)}
              aria-describedby={errors.budget ? 'budget-error' : undefined}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            {errors.budget && (
              <p id="budget-error" role="alert" className="mt-1 text-xs font-medium text-rose-700">
                {errors.budget}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="guestCount" className="block text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                Number of Guests <span className="text-rose-600">*</span>
              </span>
            </label>
            <input
              id="guestCount"
              name="guestCount"
              type="number"
              min={5}
              max={50000}
              required
              value={guestCount}
              onChange={(e) => setGuestCount(e.target.value)}
              aria-invalid={Boolean(errors.guestCount)}
              aria-describedby={errors.guestCount ? 'guestCount-error' : undefined}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
            {errors.guestCount && (
              <p id="guestCount-error" role="alert" className="mt-1 text-xs font-medium text-rose-700">
                {errors.guestCount}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="venueType" className="block text-xs font-semibold text-slate-700">
              Venue Format <span className="text-rose-600">*</span>
            </label>
            <select
              id="venueType"
              name="venueType"
              value={venueType}
              onChange={(e) => setVenueType(e.target.value as VenueType)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            >
              <option value="indoor">Indoor (Hall / Auditorium)</option>
              <option value="outdoor">Outdoor (Rooftop / Lawn)</option>
              <option value="hybrid">Hybrid (Indoor + Outdoor Zones)</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="notes" className="block text-xs font-semibold text-slate-700">
            Special Requirements (Optional)
          </label>
          <input
            id="notes"
            name="notes"
            type="text"
            maxLength={300}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Vegetarian lunch required, live projector demo, outdoor stalls..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-600">
            All inputs are validated & sanitized with Zod before entering the 3-agent pipeline.
          </p>
          <button
            type="submit"
            disabled={isRunning}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-indigo-400"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            {isRunning ? 'Agent Trio Running...' : 'Run Agent Trio'}
          </button>
        </div>
      </form>
    </section>
  );
});
