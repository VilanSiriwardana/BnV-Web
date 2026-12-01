'use client';

import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';

import { duration, ease } from '@/config/motion';

import { loveKey, readJSON, writeJSON } from '../engine/persist';
import { useLoveScroll } from '../engine/scroll-engine';
import { useQuiet } from '../engine/use-quiet';

const button =
  'border-border bg-surface/80 text-foreground focus-ring flex size-11 items-center justify-center rounded-md border backdrop-blur-sm';

// Unlocked once the Finale has been reached; remembered on this device.
export function JumpButtons({ slug }: { slug: string }) {
  const key = loveKey(slug, 'reachedFinale');
  // Mounted only after the Gate (client-side), so storage is safe to read here.
  const [unlocked, setUnlocked] = useState(() => readJSON(key, false));
  const { scrollTo } = useLoveScroll();
  const quiet = useQuiet();

  useEffect(() => {
    if (unlocked) return;
    const finale = document.getElementById('finale');
    if (!finale) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      writeJSON(key, true);
      setUnlocked(true);
      io.disconnect();
    });
    io.observe(finale);
    return () => io.disconnect();
  }, [key, unlocked]);

  if (!unlocked) return null;

  const jump = (top: number, seconds: number) =>
    scrollTo(top, quiet ? { immediate: true } : { duration: seconds });

  return (
    <div className="fixed right-14 bottom-4 z-20 flex flex-col gap-2">
      <motion.button
        type="button"
        aria-label="Back to the top"
        onClick={() => jump(0, 2.6)}
        whileTap={{ scale: 0.94 }}
        transition={{ duration: duration.fast, ease: ease.standard }}
        className={button}
      >
        <ArrowUp aria-hidden className="text-primary size-5" />
      </motion.button>
      <motion.button
        type="button"
        aria-label="Jump to the end"
        onClick={() => jump(document.documentElement.scrollHeight, 1.8)}
        whileTap={{ scale: 0.94 }}
        transition={{ duration: duration.fast, ease: ease.standard }}
        className={button}
      >
        <ArrowDown aria-hidden className="text-primary size-5" />
      </motion.button>
    </div>
  );
}
