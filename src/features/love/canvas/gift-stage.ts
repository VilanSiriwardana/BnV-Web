import { useSyncExternalStore } from 'react';

// Blueprint 085: the one shared gift Canvas (frameloop "demand") registers its invalidate here,
// so GiftBox timelines can request frames without importing three.
let invalidate: () => void = () => {};
let ready = false;
let painted = false;
const listeners = new Set<() => void>();

export function registerGiftStage(fn: (() => void) | null) {
  invalidate = fn ?? (() => {});
  ready = fn !== null;
  if (!ready) painted = false;
  listeners.forEach((l) => l());
}

export const requestGiftFrame = () => invalidate();

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export const useGiftStageReady = () =>
  useSyncExternalStore(
    subscribe,
    () => ready,
    () => false,
  );

// Set by the first rendered gift View frame, so the flat SVG only hands over once 3D is on screen.
export function markGiftPainted() {
  if (painted) return;
  painted = true;
  listeners.forEach((l) => l());
}

export const useGiftPainted = () =>
  useSyncExternalStore(
    subscribe,
    () => painted,
    () => false,
  );
