import { describe, expect, it } from 'vitest';

import { MAX_SPARES, RangeState, RELOAD_MS } from './range-state';

const WORDS = Array.from({ length: 12 }, (_, i) => `W${i}`);
const SPARES = ['S0', 'S1', 'S2', 'S3', 'S4'];

function game(opts: Partial<ConstructorParameters<typeof RangeState>[0]> = {}) {
  const g = new RangeState({
    words: WORDS,
    spares: SPARES,
    boss: 'BOSS',
    magazine: Infinity,
    ...opts,
  });
  g.begin();
  return g;
}

const firstAlive = (g: RangeState) => g.slots.findIndex((s) => s !== null);

describe('RangeState', () => {
  it('keeps at most five balloons alive', () => {
    const g = game();
    expect(g.slots.filter(Boolean)).toHaveLength(5);
  });

  it('scores pops with a streak bonus and resets the streak on a miss', () => {
    const g = game();
    g.shoot(firstAlive(g), 0);
    g.shoot(firstAlive(g), 0);
    expect(g.score).toBe(100 + 125);
    expect(g.streak).toBe(2);
    expect(g.shoot(null, 0).kind).toBe('miss');
    expect(g.streak).toBe(0);
    expect(g.accuracy).toBeCloseTo(2 / 3);
  });

  it('awards medals at streaks of 2, 3 and 5', () => {
    const g = game({ spares: [] });
    for (let i = 0; i < 5; i++) g.shoot(firstAlive(g), 0);
    expect(g.medals).toEqual(['Double Pop', 'Triple Pop', 'Pop Spree']);
  });

  it('spawns at most three gold spares', () => {
    const g = game();
    let golds = 0;
    while (g.phase === 'playing') {
      const gold = g.slots.findIndex((s) => s?.gold);
      const r = g.shoot(gold >= 0 ? gold : firstAlive(g), 0);
      if (r.kind === 'pop' && r.gold) golds++;
    }
    expect(golds).toBe(MAX_SPARES);
  });

  it('builds the banner in config order, then spares, then the boss', () => {
    const g = game();
    while (g.phase === 'playing') {
      const gold = g.slots.findIndex((s) => s?.gold);
      g.shoot(gold >= 0 ? gold : firstAlive(g), 0);
    }
    expect(g.phase).toBe('boss');
    for (let i = 0; i < 4; i++) g.shoot('boss', 0);
    expect(g.phase).toBe('done');
    expect(g.banner()).toEqual([...WORDS, 'S0', 'S1', 'S2', 'BOSS']);
  });

  it('needs every boss hit', () => {
    const g = game({ spares: [], bossHp: 3 });
    while (g.phase === 'playing') g.shoot(firstAlive(g), 0);
    expect(g.shoot('boss', 0)).toEqual({ kind: 'bossHit', hp: 2 });
    expect(g.shoot('boss', 0)).toEqual({ kind: 'bossHit', hp: 1 });
    expect(g.shoot('boss', 0).kind).toBe('bossPop');
  });

  it('reloads after a full magazine', () => {
    const g = game({ magazine: 12 });
    for (let i = 0; i < 12; i++) g.shoot(null, 0);
    expect(g.shoot(null, 10)).toEqual({ kind: 'empty' });
    expect(g.shots).toBe(12);
    expect(g.shoot(null, RELOAD_MS).kind).toBe('miss');
  });

  it('returns escaped words to the pool', () => {
    const g = game();
    const slot = firstAlive(g);
    const word = g.slots[slot]!.word;
    g.escape(slot);
    expect(g.collected).not.toContain(word);
    expect(g.slots.filter(Boolean)).toHaveLength(5);
  });
});
