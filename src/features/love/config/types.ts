export type PhotoRef = {
  src: string;
  alt: string;
  width: number;
  height: number;
  blur?: string;
  /** Gallery only: one short line shown in gold when the photo is opened. */
  note?: string;
};

export type LoveSiteConfig = {
  slug: string;
  recipient: { name: string };
  sender: { name: string };
  birthday: string;
  copy: {
    heroSub: string;
    bloomLine: string;
    memoriesHint: string;
    timelineTitle: string;
    starlightLine: string;
    galleryTitle: string;
    /** Gate small-caps line; default "Made for you". */
    gateEyebrow?: string;
    /** Gate hold hint; default "Press and hold". */
    gateHint?: string;
    /** Gallery entrance pop-up; default "Welcome, {recipient}". */
    galleryWelcome?: string;
    /** Blueprint 067: heading painted on the gallery door arch. */
    galleryPlaque?: string;
    /** Gallery door unlock prompts: swipe the glass, take the key, place it (defaults in the overlay). */
    galleryRitual?: [string, string, string];
    danceTitle: string;
    danceLine: string;
    wishPrompt: string;
    /** Wish heading name; default recipient name. */
    wishName?: string;
    wishDone: string;
    letterTitle: string;
    finaleMessage: string;
    /** Finale heading name; default recipient name. */
    finaleName?: string;
    bloomLines?: [string, string, string];
    bloomEmphasis?: string;
    reasonsTitle?: string;
    reasonsHint?: string;
    /** F10 Birthday Range launcher (defaults 'Birthday Range' / 'Pop them all'). */
    rangeTitle?: string;
    rangeHint?: string;
    blowHint?: string;
    afterglowTitle?: string;
    afterglowIntro?: string;
  };
  memories: {
    id: string;
    title: string;
    date: string;
    caption: string;
    photo: PhotoRef;
    /** 512 px square texture for the 3D orb; falls back to photo.src. */
    orb?: string;
  }[];
  timeline: {
    id: string;
    date: string;
    title: string;
    text: string;
    photo?: PhotoRef;
    featured?: boolean;
  }[];
  gallery: PhotoRef[];
  /** Spotlit end frame of the gallery walk; falls back to gallery[0]. */
  galleryEnd?: PhotoRef;
  letter: {
    salutation?: string;
    paragraphs: string[];
    signoff: string;
    passphrase?: string;
    voice?: { src: string; transcript: string; label?: string };
  };
  music: { src: string; credit: string };
  reasons?: string[];
  /** F10 Birthday Range (blueprint 090). Absent: Starlight shows only the aurora and line. */
  game?: {
    /** Exactly 12, each at most 14 characters; banner order follows this list. */
    words: string[];
    /** Bonus words from gold balloons (streak 5+), at most 3 per game. */
    spareWords?: string[];
    /** At most 16 characters; not one of `words` or `spareWords`. */
    bossWord: string;
    squadName?: string;
    /** Default 'Happy birthday, {name}.' */
    finalLine?: string;
  };
  wish?: { mode?: 'candle' | 'star' };
  finale?: { spell?: { line1?: string; line2?: string } };
  afterglow?: {
    gifts?: {
      mode: 'pick-one' | 'open-all' | 'sequence';
      items: {
        id: string;
        label: string;
        title: string;
        text: string;
        plan?: {
          startsAt: string;
          durationMin: number;
          place: string;
          mapsQuery?: string;
          note?: string;
        };
      }[];
    };
    openWhen?: {
      id: string;
      label: string;
      paragraphs: string[];
      unlockAt?: string;
    }[];
    openWhenIntro?: string;
    secret?: { title: string; paragraphs: string[]; photo?: PhotoRef };
  };
  hidden?: { hint: string };
};
