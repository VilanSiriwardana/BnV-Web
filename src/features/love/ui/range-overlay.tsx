'use client';

import gsap from 'gsap';
import dynamic from 'next/dynamic';
import { Dialog as DialogPrimitive } from 'radix-ui';
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';

import type { RangeSceneApi } from '../canvas/range-scene';
import { prepareWordPoints } from '../canvas/text-points';
import type { LoveSiteConfig } from '../config';
import { playFanfare, playPop, playShot, playStreak } from '../engine/chime';
import { director } from '../engine/heart-director';
import { readRangeStats, writeRangeStats } from '../engine/persist';
import {
  attachRangeInput,
  buzz,
  createAutoFire,
  setScope,
} from '../engine/range-input';
import {
  fillName,
  RangeState,
  RELOAD_MS,
  rangeWords,
  WORD_WORLD_WIDTH,
} from '../engine/range-state';
import { DUST_END } from '../canvas/word-dust-shaders';
import { session } from '../engine/session';
import { labelText } from '../sections/love-section';
import { useLoveScroll } from '../engine/scroll-engine';
import { TIERS, type Tier } from '../engine/tiers';
import { type FeedEntry, FEED_MAX } from './kill-feed';
import { NightSky } from './night-sky';
import { RangeHud } from './range-hud';
import { WordBanner } from './word-banner';

const RangeScene = dynamic(() => import('../canvas/range-scene'), {
  ssr: false,
});

const PREP_TIMEOUT = 2000;
const FLASH_GAP = 340; // keeps flashes under 3 per second

type Game = NonNullable<LoveSiteConfig['game']>;
type Props = {
  game: Game;
  /** Menu subtitle (copy.rangeHint). */
  hint: string;
  name: string;
  slug: string;
  tier: Tier;
  /** Menu Exit, Skip, Esc or tab hidden: closes without finishing. */
  onClose: () => void;
  /** Exit on the banner: the parent closes and scrolls on. */
  onDone: () => void;
  /** WebGL lost or words not ready in time: the parent swaps in the Calm range. */
  onFallback: () => void;
};

type Stage = 'menu' | 'loading' | 'countdown' | 'playing' | 'done';

const newState = (game: Game) =>
  new RangeState({
    words: game.words,
    spares: game.spareWords,
    boss: game.bossWord,
    seed: Date.now() % 100000,
  });

// F10 Birthday Range (blueprint 090): full-screen opt-in overlay. Radix gives focus trap, Esc and
// ARIA; the game canvas exists only while this is mounted.
export default function RangeOverlay({
  game,
  hint,
  name,
  slug,
  tier,
  onClose,
  onDone,
  onFallback,
}: Props) {
  const [state, setState] = useState(() => newState(game));
  const [best] = useState(() => readRangeStats(slug).best);
  const playButton = useRef<HTMLButtonElement>(null);
  const stateRef = useRef<RangeState | null>(state);
  const sceneApi = useRef<RangeSceneApi | null>(null);
  const crosshair = useRef<HTMLDivElement>(null);
  const hitmarker = useRef<HTMLDivElement>(null);
  const playArea = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const lastFlash = useRef(0);
  const feedId = useRef(0);
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const [stage, setStage] = useState<Stage>('menu');
  const [count, setCount] = useState(3);
  const [words, setWords] = useState<Map<string, Float32Array> | null>(null);
  const [feed, setFeed] = useState<FeedEntry[]>([]);
  const [reloading, setReloading] = useState(false);
  const auto = useRef<ReturnType<typeof createAutoFire> | null>(null);
  const input = useMemo(
    () => ({
      aim: { x: 0, y: 0, touch: false },
      look: { yaw: 0, pitch: 0 },
      scope: { on: false },
    }),
    [],
  );

  // One lifecycle for Lenis (mirrors ui/memory-dialog.tsx): stopped while mounted, restarted on
  // every exit path (finish, Skip, Esc, unmount); a hidden tab counts as Skip.
  const { stop, start } = useLoveScroll();
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    stop();
    const onHidden = () => {
      if (document.hidden) closeRef.current();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      document.removeEventListener('visibilitychange', onHidden);
      start();
    };
  }, [stop, start]);

  // Words are sampled after Play (once; Replay reuses them) so a pop never stalls on text layout.
  useEffect(() => {
    if (stage !== 'loading' || words) return;
    let live = true;
    const timeout = new Promise<null>((r) =>
      setTimeout(() => r(null), PREP_TIMEOUT),
    );
    Promise.race([
      prepareWordPoints(
        rangeWords(game),
        TIERS[tier].wordDust,
        WORD_WORLD_WIDTH,
      ),
      timeout,
    ]).then((map) => {
      if (!live) return;
      if (!map) return onFallback();
      setWords(map);
      state.countdown();
      setStage('countdown');
    });
    return () => {
      live = false;
    };
  }, [stage, words, game, tier, state, onFallback]);

  useEffect(() => {
    if (stage !== 'countdown') return;
    const id = setTimeout(() => {
      if (count > 1) return setCount(count - 1);
      state.begin();
      setStage('playing');
    }, 1000);
    return () => clearTimeout(id);
  }, [stage, count, state]);

  const showReload = useCallback(() => {
    setReloading(true);
    setTimeout(() => setReloading(false), RELOAD_MS + 20);
  }, []);

  const push = useCallback((text: string, medal?: boolean) => {
    const id = ++feedId.current;
    setFeed((f) => [...f, { id, text, medal }].slice(-FEED_MAX));
  }, []);

  const flashHit = useCallback(() => {
    const now = performance.now();
    if (now - lastFlash.current < FLASH_GAP) return;
    lastFlash.current = now;
    gsap.fromTo(
      hitmarker.current,
      { autoAlpha: 1 },
      { autoAlpha: 0, duration: 0.12, overwrite: true },
    );
  }, []);

  const fire = useCallback(() => {
    const now = performance.now();
    const r = sceneApi.current?.fire(now);
    if (!r || r.kind === 'empty') return;
    playShot();
    if (state.isReloading(now)) showReload();
    if (r.kind === 'pop') {
      playPop();
      buzz();
      flashHit();
      push(`POPPED: ${r.word} +${r.points}`);
      if (r.medal) {
        playStreak();
        push(r.medal, true);
      }
    } else if (r.kind === 'bossHit') {
      playPop();
      buzz();
      flashHit();
    } else if (r.kind === 'bossPop') {
      playPop();
      playFanfare();
      buzz();
      director.play('pulse');
      push(`POPPED: ${r.word} +${r.points}`, true);
      setTimeout(() => setStage('done'), DUST_END * 1000);
    }
    bump();
  }, [state, flashHit, push, showReload]);

  useEffect(() => {
    const a = createAutoFire(fire);
    auto.current = a;
    return () => a.dispose();
  }, [fire]);

  useEffect(() => {
    const el = playArea.current;
    if (stage !== 'playing' || !el) return;
    const { aim, look, scope } = input;
    return attachRangeInput(el, aim, look, {
      fire,
      reload: () => {
        const now = performance.now();
        state.reload(now);
        if (state.isReloading(now)) showReload();
      },
      setScope: (on) => setScope(scope, on),
      onAim: () => {
        const c = crosshair.current;
        if (!c) return;
        c.style.transform = aim.touch
          ? ''
          : `translate(${(aim.x * window.innerWidth) / 2}px, ${(-aim.y * window.innerHeight) / 2}px)`;
      },
    });
  }, [stage, input, fire, state, showReload]);

  const saveStats = () => {
    session.rangeDone = true;
    writeRangeStats(slug, { best: state.score, medals: state.medals });
  };
  const exit = () => {
    saveStats();
    onDone();
  };
  const replay = () => {
    saveStats();
    const next = newState(game);
    stateRef.current = next;
    next.countdown();
    setState(next);
    setFeed([]);
    setCount(3);
    setStage('countdown');
    content.current?.focus();
  };
  const play = () => {
    setStage('loading');
    content.current?.focus();
  };

  const playing = stage === 'playing';
  return (
    <DialogPrimitive.Root open onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal
        container={document.querySelector<HTMLElement>('[data-love-root]')}
      >
        <DialogPrimitive.Content
          ref={content}
          aria-describedby={undefined}
          tabIndex={-1}
          onOpenAutoFocus={(e) => {
            // Menu: Play gets focus. Later stages focus the stage so Space/Enter fire, not a button.
            e.preventDefault();
            (playButton.current ?? content.current)?.focus();
          }}
          className="bg-background text-foreground fixed inset-0 z-50 overflow-hidden outline-none"
        >
          <DialogPrimitive.Title className="sr-only">
            Birthday Range
          </DialogPrimitive.Title>
          <NightSky />
          {stage === 'menu' && (
            <div className="absolute inset-0 z-10 grid place-items-center px-4">
              <div className="glass grid w-full max-w-sm justify-items-center gap-4 rounded-lg border px-6 py-8 text-center">
                <p className={labelText}>Birthday Range</p>
                <p className="font-display text-h2 text-gold-text text-balance">
                  {hint}
                </p>
                {best > 0 && (
                  <p className="text-small text-foreground font-sans">
                    Best: {best}
                  </p>
                )}
                <ul className="text-small text-muted-foreground grid gap-1 font-sans">
                  <li>Aim with the mouse · Click to shoot</li>
                  <li>Right-click to scope · R to reload</li>
                  <li>Touch: drag the left side to look, tap Fire</li>
                </ul>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="focus-ring glass text-foreground text-label h-12 rounded-full border px-6 font-sans"
                  >
                    Exit
                  </button>
                  <button
                    ref={playButton}
                    type="button"
                    onClick={play}
                    className="focus-ring bg-primary text-primary-foreground text-label h-12 min-w-32 rounded-full px-8 font-sans"
                  >
                    Play
                  </button>
                </div>
              </div>
            </div>
          )}
          {words && stage !== 'done' && (
            <div
              ref={playArea}
              className="absolute inset-0 touch-none select-none [@media(pointer:fine)]:cursor-none"
            >
              <RangeScene
                tier={tier}
                stateRef={stateRef}
                aim={input.aim}
                look={input.look}
                scope={input.scope}
                words={words}
                apiRef={sceneApi}
                onEscape={bump}
                onContextLost={onFallback}
              />
            </div>
          )}
          {playing && (
            <RangeHud
              collected={state.collected}
              total={state.words.length}
              boss={
                state.phase === 'boss'
                  ? { hp: state.bossHp, max: state.bossMaxHp }
                  : null
              }
              ammo={state.ammo}
              magazine={state.magazine}
              reloading={reloading}
              score={state.score}
              feed={feed}
              crosshairRef={crosshair}
              hitRef={hitmarker}
              onFirePress={() => auto.current?.press()}
              onFireRelease={() => auto.current?.release()}
              onScope={(on) => setScope(input.scope, on)}
              onSkip={onClose}
            />
          )}
          {(stage === 'loading' || stage === 'countdown') && (
            <div className="absolute inset-0 z-10 grid place-items-center">
              <div className="grid justify-items-center gap-2" role="status">
                <p className="text-small text-muted-foreground font-sans tracking-wide uppercase">
                  {stage === 'loading' ? 'Loading…' : 'Match starting'}
                </p>
                {stage === 'countdown' && count > 0 && (
                  <p className="font-display text-h1 text-gold-text">{count}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="focus-ring glass text-foreground text-small absolute bottom-6 left-1/2 h-11 -translate-x-1/2 rounded-full border px-5 font-sans"
              >
                Skip
              </button>
            </div>
          )}
          {stage === 'done' && (
            <div
              data-lenis-prevent
              className="absolute inset-0 z-10 overflow-y-auto px-4 py-16"
            >
              <WordBanner
                words={state.banner()}
                boss={game.bossWord}
                finalLine={fillName(game.finalLine, name)}
                stats={{
                  pops: state.collected.length,
                  accuracy: state.accuracy,
                  bestStreak: state.bestStreak,
                  medals: state.medals,
                }}
                continueLabel="Exit"
                onContinue={exit}
                onReplay={replay}
              />
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
