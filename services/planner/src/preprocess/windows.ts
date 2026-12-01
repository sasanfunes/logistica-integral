import type { TimeWindow } from '../domain';

/** Normalises a list of windows: drops empty ones, sorts and merges overlaps. */
export function normalizeWindows(windows: TimeWindow[]): TimeWindow[] {
  const sorted = windows.filter((w) => w.endS > w.startS).sort((a, b) => a.startS - b.startS);
  const out: TimeWindow[] = [];
  for (const w of sorted) {
    const last = out.at(-1);
    if (last && w.startS <= last.endS) last.endS = Math.max(last.endS, w.endS);
    else out.push({ ...w });
  }
  return out;
}

/** Intersection of two window sets. */
export function intersectWindows(a: TimeWindow[], b: TimeWindow[]): TimeWindow[] {
  const out: TimeWindow[] = [];
  for (const x of normalizeWindows(a)) {
    for (const y of normalizeWindows(b)) {
      const startS = Math.max(x.startS, y.startS);
      const endS = Math.min(x.endS, y.endS);
      if (endS > startS) out.push({ startS, endS });
    }
  }
  return normalizeWindows(out);
}

/** Removes the `bans` intervals from `windows`. */
export function subtractWindows(windows: TimeWindow[], bans: TimeWindow[]): TimeWindow[] {
  let current = normalizeWindows(windows);
  for (const ban of normalizeWindows(bans)) {
    const next: TimeWindow[] = [];
    for (const w of current) {
      if (ban.endS <= w.startS || ban.startS >= w.endS) {
        next.push(w);
        continue;
      }
      if (ban.startS > w.startS) next.push({ startS: w.startS, endS: ban.startS });
      if (ban.endS < w.endS) next.push({ startS: ban.endS, endS: w.endS });
    }
    current = next;
  }
  return normalizeWindows(current);
}

export const totalWindowSeconds = (windows: TimeWindow[]): number =>
  windows.reduce((sum, w) => sum + (w.endS - w.startS), 0);

export const windowsEqual = (a: TimeWindow[], b: TimeWindow[]): boolean =>
  JSON.stringify(normalizeWindows(a)) === JSON.stringify(normalizeWindows(b));
