// Per-pass flags (Experience §14). Replay clears them; the letter stays unlocked (not stored here).
export const session = {
  wishDone: false,
  finalePlayed: false,
  replayArmed: false, // true after Replay until the hero weave has played again
  galleryUnlocked: false, // gallery door ritual done this visit (blueprint 053)
  rangeDone: false, // Birthday Range finished this visit (blueprint 090)
};

// Dispatched on #letter by story.ts buildLetter when she scrolls on without opening it.
export const LETTER_OPEN_EVENT = 'love:letter-open';

// Dispatched on #starlight by story.ts buildStarlight each time the range launcher fades in.
export const RANGE_PROMPT_EVENT = 'love:range-prompt';

const listeners = new Set<() => void>();

export function onSessionReset(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

// Phase 5 §11: callers also run director.settle() and ScrollTrigger.refresh() (kept out of this
// module so it stays free of GSAP and testable).
export function resetSession() {
  session.wishDone = false;
  session.finalePlayed = false;
  session.replayArmed = true;
  session.galleryUnlocked = false;
  session.rangeDone = false;
  listeners.forEach((fn) => fn());
}
