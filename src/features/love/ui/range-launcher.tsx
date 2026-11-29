'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';

import type { LoveSiteConfig } from '../config';
import { useTier } from '../engine/tier-provider';
import { useQuiet } from '../engine/use-quiet';
import { RangeCalm } from '../sections/range-calm';

const RangeOverlay = dynamic(() => import('./range-overlay'), { ssr: false });

type Props = {
  game: NonNullable<LoveSiteConfig['game']>;
  hint: string;
  name: string;
  slug: string;
  onDone: () => void;
};

type Mode = 'idle' | 'overlay' | 'calm';

// Birthday Range launcher (F10): Play opens the menu overlay; Calm, the static tier or a WebGL
// failure play the tap version inline.
export function RangeLauncher({ game, hint, name, slug, onDone }: Props) {
  const quiet = useQuiet();
  const { tier } = useTier();
  const [mode, setMode] = useState<Mode>('idle');

  if (quiet || mode === 'calm')
    return <RangeCalm game={game} name={name} slug={slug} onDone={onDone} />;

  return (
    <>
      <button
        type="button"
        onClick={() => setMode('overlay')}
        className="focus-ring bg-primary text-primary-foreground text-label h-12 min-w-32 rounded-full px-8 font-sans"
      >
        Play
      </button>
      {mode === 'overlay' && (
        <RangeOverlay
          game={game}
          hint={hint}
          name={name}
          slug={slug}
          tier={tier}
          onClose={() => setMode('idle')}
          onDone={() => {
            setMode('idle');
            onDone();
          }}
          onFallback={() => setMode('calm')}
        />
      )}
    </>
  );
}
