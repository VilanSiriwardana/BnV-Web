import { describe, expect, it } from 'vitest';

import { getLoveSite } from './index';
import { site } from './sites/p4cw7rctk4bacw4gvsz4qer46afg';

describe('love site config', () => {
  it('has the required shape', () => {
    expect(site.slug.length).toBeGreaterThanOrEqual(24);
    expect(site.timeline).toHaveLength(5);
    expect(site.timeline.filter((t) => t.featured)).toHaveLength(1);
    expect(site.memories.length).toBeGreaterThanOrEqual(6);
    expect(site.memories.length).toBeLessThanOrEqual(8);
    expect(site.gallery.length).toBeGreaterThanOrEqual(9);
    expect(site.gallery.length).toBeLessThanOrEqual(12);
  });

  it('validates optional romance fields', () => {
    if (site.reasons) expect(site.reasons).toHaveLength(12);
    const game = site.game;
    if (game) {
      expect(game.words).toHaveLength(12);
      game.words.forEach((w) => expect(w.length).toBeLessThanOrEqual(14));
      expect(new Set(game.words).size).toBe(game.words.length);
      expect(game.words).not.toContain(game.bossWord);
      expect(game.bossWord.length).toBeLessThanOrEqual(16);
      const spares = game.spareWords ?? [];
      expect(new Set(spares).size).toBe(spares.length);
      spares.forEach((w) => {
        expect(game.words).not.toContain(w);
        expect(w).not.toBe(game.bossWord);
        expect(w.length).toBeLessThanOrEqual(14);
      });
    }
    const gifts = site.afterglow?.gifts;
    if (gifts) {
      expect(gifts.items).toHaveLength(3);
      if (gifts.mode !== 'open-all')
        expect(gifts.items.filter((g) => g.plan).length).toBeLessThanOrEqual(1);
    }
    if (site.letter.voice)
      expect(site.letter.voice.transcript.trim()).not.toBe('');
    site.gallery.forEach((p) => {
      if (p.note !== undefined) {
        expect(p.note.trim()).not.toBe('');
        expect(p.note.length).toBeLessThanOrEqual(80);
      }
    });
    if (site.galleryEnd) {
      expect(site.galleryEnd.src).not.toBe('');
      expect(site.galleryEnd.alt.trim()).not.toBe('');
      expect(site.galleryEnd.width).toBeGreaterThan(0);
      expect(site.galleryEnd.height).toBeGreaterThan(0);
    }
    const notes = site.afterglow?.openWhen;
    if (notes) {
      expect(notes.length).toBeGreaterThanOrEqual(3);
      expect(notes.length).toBeLessThanOrEqual(5);
    }
  });

  it('dates plans and note locks with an explicit offset', () => {
    const offset = /(Z|[+-]\d{2}:\d{2})$/;
    site.afterglow?.gifts?.items.forEach((g) => {
      if (g.plan) expect(g.plan.startsAt).toMatch(offset);
    });
    site.afterglow?.openWhen?.forEach((n) => {
      if (n.unlockAt) expect(n.unlockAt).toMatch(offset);
    });
  });

  it('looks up by slug only', () => {
    expect(getLoveSite(site.slug)).toBe(site);
    expect(getLoveSite('wrong-slug')).toBeUndefined();
    expect(getLoveSite('constructor')).toBeUndefined();
  });
});
