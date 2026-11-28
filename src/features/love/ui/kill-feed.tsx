export type FeedEntry = { id: number; text: string; medal?: boolean };

export const FEED_MAX = 4;

// F10 Birthday Range: "POPPED: GORGEOUS +100" lines, newest last, announced politely.
export function KillFeed({ entries }: { entries: FeedEntry[] }) {
  return (
    <ul
      aria-live="polite"
      aria-label="Range feed"
      className="text-small pointer-events-none absolute top-4 right-4 grid max-w-[60vw] justify-items-end gap-1 font-sans md:top-6 md:right-6"
    >
      {entries.slice(-FEED_MAX).map((e) => (
        <li
          key={e.id}
          className={
            e.medal
              ? 'bg-gold/20 text-gold-text rounded-md px-2 py-0.5 font-semibold tracking-wide uppercase'
              : 'bg-background/60 text-foreground rounded-md px-2 py-0.5 tracking-wide'
          }
        >
          {e.text}
        </li>
      ))}
    </ul>
  );
}
