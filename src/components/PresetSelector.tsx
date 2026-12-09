import { memo } from 'react';
import { Sparkles, Zap } from 'lucide-react';
import type { EventPreset } from '../types/event';
import { EVENT_PRESETS } from '../data/presets';

interface PresetSelectorProps {
  activePresetId: string;
  isRunning: boolean;
  onSelect: (preset: EventPreset) => void;
}

/**
 * Memoized 1-click scenario preset selector for rapid testing and demos.
 */
export const PresetSelector = memo(function PresetSelector({
  activePresetId,
  isRunning,
  onSelect,
}: PresetSelectorProps) {
  return (
    <div className="mb-6">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
        <Zap className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
        1-Click Instant Scenarios
      </p>
      <div role="group" aria-label="1-Click Instant Scenarios" className="grid gap-3 sm:grid-cols-3">
        {EVENT_PRESETS.map((preset) => {
          const isSelected = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isSelected}
              disabled={isRunning}
              onClick={() => onSelect(preset)}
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
  );
});
