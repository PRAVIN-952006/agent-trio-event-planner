import type { EventInput, TrioRunResult } from '../types/event';

const MAX_CACHE_ENTRIES = 20;
const planResultCache = new Map<string, TrioRunResult>();

/**
 * Builds a deterministic cache key from normalized event inputs and execution mode.
 */
export function buildPlanCacheKey(
  input: EventInput,
  mode: 'gemini' | 'demo',
  model: string
): string {
  return JSON.stringify({
    mode,
    model,
    eventType: input.eventType.trim().toLowerCase(),
    eventTitle: input.eventTitle.trim().toLowerCase(),
    eventDate: input.eventDate,
    budget: input.budget,
    guestCount: input.guestCount,
    venueType: input.venueType,
    notes: (input.notes ?? '').trim().toLowerCase(),
  });
}

/**
 * Retrieves a cached TrioRunResult and refreshes its LRU recency order.
 */
export function getCachedPlan(key: string): TrioRunResult | undefined {
  const cached = planResultCache.get(key);
  if (!cached) return undefined;
  planResultCache.delete(key);
  planResultCache.set(key, cached);
  return cached;
}

/**
 * Stores a TrioRunResult in the bounded 20-entry LRU cache, evicting the oldest entry if full.
 */
export function setCachedPlan(key: string, value: TrioRunResult): void {
  if (planResultCache.has(key)) {
    planResultCache.delete(key);
  } else if (planResultCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = planResultCache.keys().next().value;
    if (oldestKey !== undefined) {
      planResultCache.delete(oldestKey);
    }
  }
  planResultCache.set(key, value);
}

/**
 * Clears the in-memory plan memoization cache (useful for tests or manual resets).
 */
export function clearPlanCache(): void {
  planResultCache.clear();
}
