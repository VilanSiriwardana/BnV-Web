'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';

import type { LoveSiteConfig } from '../config';
import { useLoveScroll } from '../engine/scroll-engine';
import { onSessionReset, RANGE_PROMPT_EVENT, session } from '../engine/session';
import { useTier } from '../engine/tier-provider';
import { useQuiet } from '../engine/use-quiet';
import { NightSky } from '../ui/night-sky';
import { labelText, LoveSection, proseColumn } from './love-section';
import { RangeCalm } from './range-calm';

const RangeOverlay = dynamic(() => import('../ui/range-overlay'), {
  ssr: false,
});

type Props = {
  line: string;
  game?: LoveSiteConfig['game'];
  title: string;
  hint: string;
  name: string;
  slug: string;
};

type Mode = 'idle' | 'overlay' | 'calm';

// All-night theme + Birthday Range (F10, blueprint 090): the line opens the stage under the aurora,
// then an opt-in launcher. Calm, the static tier or a WebGL failure play the tap version inline.
export function Starlight({ line, game, title, hint, name, slug }: Props) {
  const quiet = useQuiet();
  const { tier } = useTier();
  const { scrollTo } = useLoveScroll();
  const [mode, setMode] = useState<Mode>('idle');
  // Calm, quiet or fallback: natural flow. Otherwise the line sits above the heart and the
  // launcher below it, positioned against the sticky stage.
  const flow = quiet || mode === 'calm';
  const toGallery = () => requestAnimationFrame(() => scrollTo('#gallery'));

  // First arrival opens the menu (scroll is stopped until Play or Exit); once per visit, so Exit
  // lets her scroll on. Site Replay re-arms it.
  const prompted = useRef(false);
  useEffect(() => {
    const section = document.getElementById('starlight');
    if (!section || !game || quiet) return;
    const prompt = () => {
      if (prompted.current || session.rangeDone) return;
      prompted.current = true;
      // A fast flick may already be past the stage: bring it back under the menu.
      if (section.getBoundingClientRect().bottom < window.innerHeight)
        scrollTo(section, { immediate: true, force: true });
      setMode((m) => (m === 'idle' ? 'overlay' : m));
    };
    const offReset = onSessionReset(() => {
      prompted.current = false;
    });
    section.addEventListener(RANGE_PROMPT_EVENT, prompt);
    return () => {
      section.removeEventListener(RANGE_PROMPT_EVENT, prompt);
      offReset();
    };
  }, [game, quiet, scrollTo]);

  return (
    <LoveSection
      id="starlight"
      depth={1}
      stage="150vh"
      className="flex min-h-svh flex-col items-center justify-center"
    >
      <NightSky />
      <h2 id="starlight-title" className="sr-only">
        {game ? title : 'Our sky'}
      </h2>
      <p
        data-starlight-line
        className={`${proseColumn} text-body-lg text-gold-text italic ${flow ? 'relative mb-8' : 'absolute inset-x-0 top-[14svh] mx-auto px-4'}`}
      >
        {line}
      </p>
      {game && (
        <div
          data-range-launch
          className={`grid justify-items-center gap-3 ${flow ? 'relative w-full' : 'absolute inset-x-0 bottom-[7svh] mx-auto'}`}
        >
          <h3 className={labelText}>{title}</h3>
          {flow ? (
            <RangeCalm game={game} name={name} slug={slug} onDone={toGallery} />
          ) : (
            <>
              <button
                type="button"
                onClick={() => setMode('overlay')}
                className="focus-ring bg-primary text-primary-foreground text-label h-12 min-w-32 rounded-full px-8 font-sans"
              >
                Play
              </button>
            </>
          )}
        </div>
      )}
      {game && mode === 'overlay' && !quiet && (
        <RangeOverlay
          game={game}
          hint={hint}
          name={name}
          slug={slug}
          tier={tier}
          onClose={() => setMode('idle')}
          onDone={() => {
            setMode('idle');
            toGallery();
          }}
          onFallback={() => setMode('calm')}
        />
      )}
    </LoveSection>
  );
}
