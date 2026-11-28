// ADR-0032: device-only progress. Never throws; storage may be missing or blocked.
export const loveKey = (slug: string, name: string) => `love:${slug}:${name}`;

function store(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = store()?.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  try {
    store()?.setItem(key, JSON.stringify(value));
  } catch {
    // Blocked or full: progress stays session-only.
  }
}

export function removeJSON(key: string): void {
  try {
    store()?.removeItem(key);
  } catch {
    // Blocked: nothing to remove.
  }
}

// Birthday Range (blueprint 090): best score and medal names only, never personal text.
export type RangeStats = { best: number; medals: string[] };

export function readRangeStats(slug: string): RangeStats {
  const v = readJSON<Partial<RangeStats>>(loveKey(slug, 'range'), {});
  return {
    best: typeof v.best === 'number' ? v.best : 0,
    medals: Array.isArray(v.medals) ? v.medals : [],
  };
}

export function writeRangeStats(slug: string, next: RangeStats): RangeStats {
  const prev = readRangeStats(slug);
  const merged = {
    best: Math.max(prev.best, next.best),
    medals: [...new Set([...prev.medals, ...next.medals])],
  };
  writeJSON(loveKey(slug, 'range'), merged);
  return merged;
}
