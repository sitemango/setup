/**
 * next/cache → TanStack Start equivalent.
 *
 *   revalidatePath(path)  → no-op. There is no Next ISR path cache to
 *                           invalidate: route loaders re-run on navigation,
 *                           so pages always read fresh data after a change.
 *   revalidateTag(tag)    → clears matching `unstable_cache` entries (the
 *                           public discovery layer relies on this for its
 *                           documented 60-second freshness window).
 *   unstable_cache(fn, keys, { revalidate, tags })
 *                           → in-process TTL memo with the same key
 *                           semantics (key prefix + serialised args) so
 *                           lib/data/public-cache.js keeps its behaviour:
 *                           shared, anonymous, at most `revalidate` seconds
 *                           old, and invalidated the moment staff publish.
 *
 * The cache lives in the server process (server bundle only — the module is
 * imported exclusively by server data modules and actions).
 */
// Server-only: the revalidation + public-cache TTL memo is server state.
import 'server-only';

const entries = new Map(); // cacheKey -> { value, expires, tags: string[] }

export async function revalidatePath(_path, _options) {
  // No path-based cache in this stack; loaders are fresh by default.
}

export async function revalidateTag(tag) {
  for (const [key, entry] of entries) {
    if (entry.tags.includes(tag)) entries.delete(key);
  }
}

export function unstable_cache(fn, keyPrefix = [], options = {}) {
  const ttlMs = Math.max(0, Number(options.revalidate ?? 60)) * 1000;
  const tags = Array.isArray(options.tags) ? options.tags : [];
  return async (...args) => {
    const key = JSON.stringify([keyPrefix, args]);
    const now = Date.now();
    const hit = entries.get(key);
    if (hit && hit.expires > now) return hit.value;
    // Cache the settled value only; failures re-read on the next request,
    // matching the documented behaviour for the public readers.
    const value = await fn(...args);
    entries.set(key, { value, expires: now + ttlMs, tags });
    return value;
  };
}
