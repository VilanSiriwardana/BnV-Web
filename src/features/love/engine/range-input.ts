// F10 Birthday Range (blueprint 090): pointer, touch and keyboard → aim, fire, scope.
// Per-move values are written into plain objects (read by the scene each frame), never React state.
export type Aim = { x: number; y: number; touch: boolean };
export type Look = { yaw: number; pitch: number };
export type RangeHandlers = {
  fire: () => void;
  reload: () => void;
  setScope: (on: boolean) => void;
  /** Cursor moved (desktop crosshair follows it). */
  onAim?: () => void;
};

export const LOOK_LIMIT = { yaw: 0.6, pitch: 0.35 };
const FIRE_RATE = 7;
const LOOK_SPEED = 0.004;
const KEY_LOOK = 0.05;

const clamp = (v: number, m: number) => Math.min(m, Math.max(-m, v));

export function nudgeLook(look: Look, dYaw: number, dPitch: number) {
  look.yaw = clamp(look.yaw + dYaw, LOOK_LIMIT.yaw);
  look.pitch = clamp(look.pitch + dPitch, LOOK_LIMIT.pitch);
}

export function setScope(scope: { on: boolean }, on: boolean) {
  scope.on = on;
}

export function buzz() {
  try {
    navigator.vibrate?.(10);
  } catch {
    // Unsupported or blocked.
  }
}

/** Fires once on press, then about 7 shots per second while held. */
export function createAutoFire(fire: () => void, rate = FIRE_RATE) {
  let timer: ReturnType<typeof setInterval> | null = null;
  const release = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };
  return {
    press() {
      if (timer) return;
      fire();
      timer = setInterval(fire, 1000 / rate);
    },
    release,
    dispose: release,
  };
}

export function attachRangeInput(
  el: HTMLElement,
  aim: Aim,
  look: Look,
  h: RangeHandlers,
): () => void {
  const auto = createAutoFire(h.fire);
  let dragId: number | null = null;
  let lastX = 0;
  let lastY = 0;

  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      if (e.button === 0) auto.press();
      if (e.button === 2) h.setScope(true);
      return;
    }
    // Touch: the left half is the look-pad; Fire/Scope are real buttons on the right.
    aim.touch = true;
    aim.x = 0;
    aim.y = 0;
    if (e.clientX < window.innerWidth / 2 && dragId === null) {
      dragId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      el.setPointerCapture?.(e.pointerId);
    }
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      aim.touch = false;
      aim.x = (e.clientX / window.innerWidth) * 2 - 1;
      aim.y = -(e.clientY / window.innerHeight) * 2 + 1;
      h.onAim?.();
      return;
    }
    if (e.pointerId !== dragId) return;
    nudgeLook(
      look,
      -(e.clientX - lastX) * LOOK_SPEED,
      -(e.clientY - lastY) * LOOK_SPEED,
    );
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      if (e.button === 0) auto.release();
      if (e.button === 2) h.setScope(false);
      return;
    }
    if (e.pointerId === dragId) dragId = null;
  };
  const onMenu = (e: Event) => e.preventDefault();

  const onKey = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLButtonElement) return;
    const down = e.type === 'keydown';
    if (e.key === 'Shift') return h.setScope(down);
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (down && !e.repeat) auto.press();
      if (!down) auto.release();
      return;
    }
    if (!down) return;
    if (e.key === 'r' || e.key === 'R') return h.reload();
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [KEY_LOOK, 0],
      ArrowRight: [-KEY_LOOK, 0],
      ArrowUp: [0, KEY_LOOK],
      ArrowDown: [0, -KEY_LOOK],
    };
    const d = arrows[e.key];
    if (!d) return;
    e.preventDefault();
    aim.x = 0;
    aim.y = 0;
    h.onAim?.();
    nudgeLook(look, d[0], d[1]);
  };
  const onBlur = () => {
    auto.release();
    h.setScope(false);
  };

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.addEventListener('contextmenu', onMenu);
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('blur', onBlur);
  return () => {
    auto.dispose();
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onUp);
    el.removeEventListener('contextmenu', onMenu);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKey);
    window.removeEventListener('blur', onBlur);
  };
}
