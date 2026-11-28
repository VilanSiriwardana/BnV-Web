import { mulberry32 } from '../canvas/heart-geometry';

// F10 Birthday Range (blueprint 090). Pure game rules: no React, no three, time passed in (ms).
export type RangePhase = 'idle' | 'countdown' | 'playing' | 'boss' | 'done';
export type Balloon = { word: string; gold: boolean };
export type ShotResult =
  | { kind: 'empty' }
  | { kind: 'miss' }
  | {
      kind: 'pop';
      slot: number;
      word: string;
      gold: boolean;
      points: number;
      medal: string | null;
    }
  | { kind: 'bossHit'; hp: number }
  | { kind: 'bossPop'; word: string; points: number };

export const MEDALS: Record<number, string> = {
  2: 'Double Pop',
  3: 'Triple Pop',
  5: 'Pop Spree',
};
export const POP_POINTS = 100;
export const STREAK_POINTS = 25;
export const BOSS_POINTS = 500;
export const RELOAD_MS = 600;
export const MAX_SPARES = 3;
export const SPARE_STREAK = 5;
export const MAX_ALIVE = 5;
/** World width words are sampled at (canvas/text-points prepareWordPoints). */
export const WORD_WORLD_WIDTH = 3.2;
export const DEFAULT_FINAL_LINE = 'Happy birthday, {name}.';

export function fillName(template: string | undefined, name: string) {
  return (template ?? DEFAULT_FINAL_LINE).replaceAll('{name}', name);
}

/** Every word the dust may need to draw (core, spares, boss), deduplicated. */
export function rangeWords(g: {
  words: string[];
  spareWords?: string[];
  bossWord: string;
}) {
  return [...new Set([...g.words, ...(g.spareWords ?? []), g.bossWord])];
}

type Options = {
  words: string[];
  spares?: string[];
  boss: string;
  seed?: number;
  bossHp?: number;
  maxAlive?: number;
  /** Shots per magazine; Infinity disables reloads (Calm). */
  magazine?: number;
};

export class RangeState {
  readonly words: string[];
  readonly boss: string;
  readonly bossMaxHp: number;
  readonly magazine: number;
  phase: RangePhase = 'idle';
  slots: (Balloon | null)[];
  score = 0;
  streak = 0;
  bestStreak = 0;
  shots = 0;
  hits = 0;
  ammo: number;
  reloadUntil = 0;
  bossHp: number;
  medals: string[] = [];
  /** Every popped word in pop order (spares and boss included). */
  collected: string[] = [];
  private pool: string[];
  private spares: string[];
  private sparesSpawned = 0;
  private rand: () => number;

  constructor(o: Options) {
    this.words = [...o.words];
    this.boss = o.boss;
    this.bossMaxHp = o.bossHp ?? 4;
    this.bossHp = this.bossMaxHp;
    this.magazine = o.magazine ?? 12;
    this.ammo = this.magazine;
    this.slots = Array.from({ length: o.maxAlive ?? MAX_ALIVE }, () => null);
    this.rand = mulberry32(o.seed ?? 1);
    this.pool = this.shuffle([...o.words]);
    this.spares = [...(o.spares ?? [])];
  }

  get accuracy() {
    return this.shots === 0 ? 0 : this.hits / this.shots;
  }

  get wordsLeft() {
    return this.words.filter((w) => !this.collected.includes(w)).length;
  }

  countdown() {
    if (this.phase === 'idle') this.phase = 'countdown';
  }

  begin() {
    if (this.phase !== 'idle' && this.phase !== 'countdown') return;
    this.phase = 'playing';
    this.fill();
  }

  isReloading(now: number) {
    return now < this.reloadUntil;
  }

  reload(now: number) {
    if (this.ammo === this.magazine || this.isReloading(now)) return;
    this.reloadUntil = now + RELOAD_MS;
    this.ammo = this.magazine;
  }

  /** A balloon drifted off the top unpopped: its word goes back in the pool. */
  escape(slot: number) {
    const b = this.slots[slot];
    if (!b) return;
    this.slots[slot] = null;
    if (b.gold) this.spares.unshift(b.word);
    else this.pool.push(b.word);
    this.fill();
  }

  /** `target`: a slot index, 'boss', or null for a miss. */
  shoot(target: number | 'boss' | null, now: number): ShotResult {
    if (this.phase !== 'playing' && this.phase !== 'boss')
      return { kind: 'empty' };
    if (this.isReloading(now) || this.ammo <= 0) return { kind: 'empty' };
    this.shots++;
    if (Number.isFinite(this.magazine)) {
      this.ammo--;
      if (this.ammo === 0) this.reload(now);
    }

    if (target === 'boss' && this.phase === 'boss') return this.hitBoss();
    const b = typeof target === 'number' ? this.slots[target] : null;
    if (typeof target !== 'number' || !b || this.phase !== 'playing') {
      this.streak = 0;
      return { kind: 'miss' };
    }

    this.hits++;
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const points = POP_POINTS + STREAK_POINTS * (this.streak - 1);
    this.score += points;
    const medal = MEDALS[this.streak] ?? null;
    if (medal) this.medals.push(medal);
    this.collected.push(b.word);
    this.slots[target] = null;

    if (this.wordsLeft === 0) {
      this.slots.fill(null);
      this.phase = 'boss';
    } else {
      this.maybeSpare(target);
      this.fill();
    }
    return {
      kind: 'pop',
      slot: target,
      word: b.word,
      gold: b.gold,
      points,
      medal,
    };
  }

  /** Banner order: the 12 in config order, then spares in pop order, then the boss word. */
  banner(): string[] {
    const core = this.words.filter((w) => this.collected.includes(w));
    const spares = this.collected.filter(
      (w) => !this.words.includes(w) && w !== this.boss,
    );
    const boss = this.collected.includes(this.boss) ? [this.boss] : [];
    return [...core, ...spares, ...boss];
  }

  private hitBoss(): ShotResult {
    this.hits++;
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.bossHp--;
    if (this.bossHp > 0) return { kind: 'bossHit', hp: this.bossHp };
    this.score += BOSS_POINTS;
    this.collected.push(this.boss);
    this.phase = 'done';
    return { kind: 'bossPop', word: this.boss, points: BOSS_POINTS };
  }

  private maybeSpare(slot: number) {
    if (this.streak < SPARE_STREAK || this.sparesSpawned >= MAX_SPARES) return;
    if (this.spares.length === 0 || this.slots.some((s) => s?.gold)) return;
    this.sparesSpawned++;
    this.slots[slot] = { word: this.spares.shift()!, gold: true };
  }

  private fill() {
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i] || this.pool.length === 0) continue;
      const k = Math.floor(this.rand() * this.pool.length);
      this.slots[i] = { word: this.pool.splice(k, 1)[0], gold: false };
    }
  }

  private shuffle<T>(a: T[]) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}
