'use client';

import { useReducer, useState } from 'react';

import { cn } from '@/lib/utils/cn';

import type { LoveSiteConfig } from '../config';
import { playChime } from '../engine/chime';
import { writeRangeStats } from '../engine/persist';
import { fillName, RangeState } from '../engine/range-state';
import { session } from '../engine/session';
import { WordBanner } from '../ui/word-banner';
import { labelText } from './love-section';

const CALM_BOSS_HP = 3;

type Props = {
  game: NonNullable<LoveSiteConfig['game']>;
  name: string;
  slug: string;
  /** Continue or Skip: the section scrolls on to the gallery. */
  onDone: () => void;
};

// F10 Birthday Range, Calm / reduced motion / no WebGL: tap buttons, no canvas, same word rules.
export function RangeCalm({ game, name, slug, onDone }: Props) {
  const [state] = useState(
    () =>
      new RangeState({
        words: game.words,
        boss: game.bossWord,
        bossHp: CALM_BOSS_HP,
        maxAlive: game.words.length,
        magazine: Infinity,
      }),
  );
  const [layout] = useState(() => {
    state.begin();
    return state.slots.map((s) => s?.word ?? '');
  });
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const [said, setSaid] = useState('');

  const pop = (i: number) => {
    const r = state.shoot(i, 0);
    if (r.kind !== 'pop') return;
    playChime(state.collected.length);
    setSaid(`Popped: ${r.word}`);
    bump();
  };
  const hitBoss = () => {
    const r = state.shoot('boss', 0);
    if (r.kind === 'bossPop') setSaid(`Popped: ${r.word}`);
    playChime(8);
    bump();
  };
  const finish = () => {
    session.rangeDone = true;
    writeRangeStats(slug, { best: state.score, medals: [] });
    onDone();
  };

  return (
    <div className="grid w-full justify-items-center gap-6">
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
      {state.phase === 'done' ? (
        <WordBanner
          plain
          words={state.banner()}
          boss={game.bossWord}
          finalLine={fillName(game.finalLine, name)}
          onContinue={finish}
        />
      ) : (
        <>
          <p className={labelText}>
            Collected {state.collected.length}/{game.words.length}
          </p>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {layout.map((word, i) => {
              const popped = state.slots[i] === null;
              return (
                <li key={word}>
                  <button
                    type="button"
                    disabled={popped}
                    onClick={() => pop(i)}
                    aria-label={popped ? word : `Balloon ${i + 1}`}
                    className="focus-ring grid h-16 w-24 place-items-center rounded-md font-sans disabled:cursor-default"
                  >
                    {popped ? (
                      <span className="text-gold-text font-display text-small animate-in fade-in font-semibold break-words duration-300">
                        {word}
                      </span>
                    ) : (
                      <span
                        aria-hidden
                        className={cn(
                          'relative block h-12 w-10 rounded-full transition-[opacity,scale] duration-300',
                          i % 2 ? 'bg-primary/70' : 'bg-secondary/70',
                        )}
                      >
                        <span className="bg-foreground/40 absolute -bottom-1 left-1/2 size-1.5 -translate-x-1/2 rotate-45" />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {state.phase === 'boss' && (
            <button
              type="button"
              onClick={hitBoss}
              className="focus-ring bg-primary text-primary-foreground text-label h-14 rounded-full px-6 font-sans"
            >
              Pop the heart ({state.bossHp})
            </button>
          )}
          <button
            type="button"
            onClick={onDone}
            className="focus-ring text-small text-muted-foreground h-11 rounded-full px-5 font-sans underline-offset-4 hover:underline"
          >
            Skip
          </button>
        </>
      )}
    </div>
  );
}
