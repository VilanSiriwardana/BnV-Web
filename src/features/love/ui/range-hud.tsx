'use client';

import { CrosshairIcon, ScanIcon } from 'lucide-react';
import type { Ref } from 'react';

import { cn } from '@/lib/utils/cn';

import { labelText } from '../sections/love-section';
import { type FeedEntry, KillFeed } from './kill-feed';

type Props = {
  collected: string[];
  total: number;
  boss: { hp: number; max: number } | null;
  ammo: number;
  magazine: number;
  reloading: boolean;
  score: number;
  feed: FeedEntry[];
  crosshairRef: Ref<HTMLDivElement>;
  hitRef: Ref<HTMLDivElement>;
  onFirePress: () => void;
  onFireRelease: () => void;
  onScope: (on: boolean) => void;
  onSkip: () => void;
};

const roundButton =
  'focus-ring glass text-foreground pointer-events-auto grid place-items-center rounded-full border font-sans select-none touch-none';

// F10 Birthday Range HUD. The crosshair and hitmarker move/flash through refs (no per-frame state).
export function RangeHud({
  collected,
  total,
  boss,
  ammo,
  magazine,
  reloading,
  score,
  feed,
  crosshairRef,
  hitRef,
  onFirePress,
  onFireRelease,
  onScope,
  onSkip,
}: Props) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <div
        ref={crosshairRef}
        aria-hidden
        className="absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-1/2"
      >
        <span className="bg-gold absolute top-1/2 left-0 h-px w-2.5" />
        <span className="bg-gold absolute top-1/2 right-0 h-px w-2.5" />
        <span className="bg-gold absolute top-0 left-1/2 h-2.5 w-px" />
        <span className="bg-gold absolute bottom-0 left-1/2 h-2.5 w-px" />
        <span className="bg-gold absolute top-1/2 left-1/2 size-1 -translate-1/2 rounded-full" />
        <div
          ref={hitRef}
          className="invisible absolute inset-0 rotate-45 opacity-0"
        >
          <span className="bg-foreground absolute top-1/2 left-0 h-0.5 w-2" />
          <span className="bg-foreground absolute top-1/2 right-0 h-0.5 w-2" />
          <span className="bg-foreground absolute top-0 left-1/2 h-2 w-0.5" />
          <span className="bg-foreground absolute bottom-0 left-1/2 h-2 w-0.5" />
        </div>
      </div>

      <div className="absolute top-4 left-4 grid max-w-[min(60vw,28rem)] gap-1 text-left md:top-6 md:left-6">
        <p className={labelText}>
          Collected {Math.min(collected.length, total)}/{total} · {score}
        </p>
        <p className="text-gold-text font-display text-small break-words">
          {collected.join(' · ')}
        </p>
      </div>

      {boss && (
        <div className="absolute top-20 left-1/2 w-[min(80vw,24rem)] -translate-x-1/2">
          <p className={cn(labelText, 'mb-1 text-center')}>Boss</p>
          <div
            role="progressbar"
            aria-label="Boss health"
            aria-valuemin={0}
            aria-valuemax={boss.max}
            aria-valuenow={boss.hp}
            className="bg-background/60 border-gold/40 h-2 overflow-hidden rounded-full border"
          >
            <div
              className="bg-gold h-full transition-[width] duration-200"
              style={{ width: `${(boss.hp / boss.max) * 100}%` }}
            />
          </div>
        </div>
      )}

      <KillFeed entries={feed} />

      <p
        aria-live="polite"
        className={cn(labelText, 'absolute bottom-6 left-4 md:left-6')}
      >
        {reloading
          ? 'Reloading…'
          : Number.isFinite(magazine)
            ? `${ammo}/${magazine}`
            : ''}
      </p>

      <button
        type="button"
        onClick={onSkip}
        className="focus-ring glass text-foreground text-small pointer-events-auto absolute bottom-6 left-1/2 h-11 -translate-x-1/2 rounded-full border px-5 font-sans"
      >
        Skip
      </button>

      <div className="absolute right-4 bottom-6 flex flex-col items-center gap-3 md:right-6">
        <button
          type="button"
          aria-label="Scope"
          onPointerDown={() => onScope(true)}
          onPointerUp={() => onScope(false)}
          onPointerLeave={() => onScope(false)}
          onClick={(e) => {
            if (e.detail === 0) onScope(true);
          }}
          onBlur={() => onScope(false)}
          className={cn(roundButton, 'size-14')}
        >
          <ScanIcon aria-hidden className="text-primary size-5" />
        </button>
        <button
          type="button"
          aria-label="Fire"
          onPointerDown={onFirePress}
          onPointerUp={onFireRelease}
          onPointerLeave={onFireRelease}
          onPointerCancel={onFireRelease}
          onClick={(e) => {
            // Keyboard activation (detail 0) fires once; pointer presses are handled above.
            if (e.detail !== 0) return;
            onFirePress();
            onFireRelease();
          }}
          className={cn(roundButton, 'border-gold/60 size-[5.5rem]')}
        >
          <CrosshairIcon aria-hidden className="text-gold-text size-8" />
        </button>
      </div>
    </div>
  );
}
