'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useRef } from 'react';

import { cn } from '@/lib/utils/cn';

import { labelText } from '../sections/love-section';

export type RangeStats = {
  pops: number;
  accuracy: number;
  bestStreak: number;
  medals: string[];
};

type Props = {
  /** Banner order from RangeState.banner(): the boss word is last. */
  words: string[];
  boss: string;
  finalLine: string;
  stats?: RangeStats;
  /** Calm: a plain list, no fly-in. */
  plain?: boolean;
  onContinue: () => void;
  /** Shows a Replay button next to the primary one. */
  onReplay?: () => void;
  continueLabel?: string;
};

// F10 Birthday Range end screen: every collected word, the boss word larger, then the birthday line.
export function WordBanner({
  words,
  boss,
  finalLine,
  stats,
  plain,
  onContinue,
  onReplay,
  continueLabel = 'Continue',
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const core = words.filter((w) => w !== boss);
  const hasBoss = words.includes(boss);

  useGSAP(
    () => {
      if (plain) return;
      gsap.from('[data-banner-word]', {
        autoAlpha: 0,
        y: 24,
        scale: 0.9,
        duration: 0.5,
        ease: 'power3.out',
        stagger: 0.08,
      });
      gsap.from('[data-banner-after]', {
        autoAlpha: 0,
        y: 12,
        duration: 0.6,
        delay: 0.08 * words.length + 0.2,
        stagger: 0.2,
      });
    },
    { scope: root, dependencies: [plain, words.length] },
  );

  const Words = plain ? 'ul' : 'div';
  const Item = plain ? 'li' : 'span';
  return (
    <div
      ref={root}
      className="mx-auto grid w-full max-w-3xl justify-items-center gap-6 text-center"
    >
      <Words className="flex flex-wrap justify-center gap-x-4 gap-y-2">
        {core.map((w) => (
          <Item
            key={w}
            data-banner-word
            className="font-display text-h3 text-gold-text font-semibold tracking-wide"
          >
            {w}
          </Item>
        ))}
      </Words>
      {hasBoss && (
        <p
          data-banner-word
          className="font-display text-h1 text-primary font-semibold text-balance break-words"
        >
          {boss}
        </p>
      )}
      <p
        data-banner-after
        className="text-body-lg font-display text-balance italic"
      >
        {finalLine}
      </p>
      {stats && (
        <dl
          data-banner-after
          className="glass grid grid-cols-3 gap-4 rounded-lg border px-5 py-3 font-sans"
        >
          {[
            ['Pops', String(stats.pops)],
            ['Accuracy', `${Math.round(stats.accuracy * 100)}%`],
            ['Best streak', String(stats.bestStreak)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className={labelText}>{k}</dt>
              <dd className="text-h3 text-foreground">{v}</dd>
            </div>
          ))}
          {stats.medals.length > 0 && (
            <div className="col-span-3">
              <dt className={labelText}>Medals</dt>
              <dd className="text-small text-gold-text">
                {[...new Set(stats.medals)].join(' · ')}
              </dd>
            </div>
          )}
        </dl>
      )}
      <div data-banner-after className="flex flex-wrap justify-center gap-3">
        {onReplay && (
          <button
            type="button"
            onClick={onReplay}
            className="focus-ring glass text-foreground text-label h-11 rounded-full border px-6 font-sans"
          >
            Replay
          </button>
        )}
        <button
          type="button"
          onClick={onContinue}
          className={cn(
            'focus-ring bg-primary text-primary-foreground text-label h-11 rounded-full px-6 font-sans',
          )}
        >
          {continueLabel}
        </button>
      </div>
    </div>
  );
}
