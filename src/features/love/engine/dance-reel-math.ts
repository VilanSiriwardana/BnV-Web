// Blueprint 080: pure frame math for the Dance Reel player (engine/dance-reel-player.ts).
export const REEL_WINDOW = { desktop: 16, mobile: 12 } as const;

const clamp01 = (k: number) => Math.min(1, Math.max(0, k || 0));

// 0..1 scroll → fractional frame position.
export const frameFloat = (progress: number, count: number) =>
  clamp01(progress) * Math.max(0, count - 1);

// 0..1 scroll → nearest frame index.
export const frameAt = (progress: number, count: number) =>
  Math.round(frameFloat(progress, count));

export type WarpPoints = readonly (readonly [number, number])[];

// Piecewise-linear scroll → clip share; identity without points.
export function warpProgress(progress: number, points?: WarpPoints) {
  const p = clamp01(progress);
  if (!points || points.length < 2) return p;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    if (p <= x1 || i === points.length - 1)
      return clamp01(x1 > x0 ? y0 + ((p - x0) / (x1 - x0)) * (y1 - y0) : y1);
  }
  return p;
}

// Decoded window around a frame, clamped to the clip (no wrap).
export const windowAround = (index: number, radius: number, count: number) => ({
  from: Math.max(0, index - radius),
  to: Math.min(count - 1, index + radius),
});

// First frame, then every `stride`th, then the rest, so a coarse scrub works early.
export function loadOrder(count: number, stride = 8) {
  const coarse: number[] = [];
  for (let i = 0; i < count; i += stride) coarse.push(i);
  const rest: number[] = [];
  for (let i = 0; i < count; i++) if (i % stride) rest.push(i);
  return [...coarse, ...rest];
}

// A beat re-arms once scroll drops this far below it.
export const BEAT_REARM = 0.1;

// Frame-rate independent ease toward the scroll target.
export const damp = (current: number, target: number, dt: number, rate = 5) =>
  current + (target - current) * (1 - Math.exp(-rate * dt));
