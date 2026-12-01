import { audio, getAudioContext } from './audio-engine';

// Romance Additions §3.4: a soft procedural bell; pentatonic so any sequence sounds pleasant.
const PENTATONIC = [0, 2, 4, 7, 9];
const PEAK = 0.12;
const DECAY = 1.2;

export function pentatonicNote(index: number, base = 523.25): number {
  const n = PENTATONIC.length;
  const i = ((index % n) + n) % n;
  const octave = Math.floor(index / n);
  return base * 2 ** ((PENTATONIC[i] + 12 * octave) / 12);
}

export function playChime(index = 0): void {
  if (audio.isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const freq = pentatonicNote(index);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(PEAK, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + DECAY);
  gain.connect(ctx.destination);

  const voices: [number, number][] = [
    [freq, 1],
    [freq * 2, 0.25],
  ];
  voices.forEach(([f, level], i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = f;
    g.gain.value = level;
    osc.connect(g).connect(gain);
    osc.start(t);
    osc.stop(t + DECAY + 0.05);
    if (i === 0) osc.onended = () => gain.disconnect();
  });
}

// Birthday Range (blueprint 090/091): short procedural burst = filtered noise + a falling tone.
type Burst = {
  length: number;
  gain: number;
  filter: BiquadFilterType;
  cutoff: number;
  wave: OscillatorType;
  from: number;
  to: number;
};

function playBurst(b: Burst): void {
  if (audio.isMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(b.gain, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + b.length);
  gain.connect(ctx.destination);

  const frames = Math.ceil(ctx.sampleRate * b.length);
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * 0.6;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = b.filter;
  filter.frequency.value = b.cutoff;
  noise.connect(filter).connect(gain);

  const osc = ctx.createOscillator();
  osc.type = b.wave;
  osc.frequency.setValueAtTime(b.from, t);
  osc.frequency.exponentialRampToValueAtTime(b.to, t + b.length);
  osc.connect(gain);

  noise.start(t);
  osc.start(t);
  osc.stop(t + b.length + 0.02);
  osc.onended = () => gain.disconnect();
}

/** Balloon pop on hit. */
export function playPop(): void {
  playBurst({
    length: 0.08,
    gain: 0.16,
    filter: 'lowpass',
    cutoff: 4200,
    wave: 'triangle',
    from: 600,
    to: 200,
  });
}

/** Blaster shot on every trigger pull; quiet and short so auto-fire stays soft. */
export function playShot(): void {
  playBurst({
    length: 0.06,
    gain: 0.05,
    filter: 'bandpass',
    cutoff: 1400,
    wave: 'sine',
    from: 140,
    to: 60,
  });
}

function playRun(notes: number[], gap: number) {
  notes.forEach((note, i) => setTimeout(() => playChime(note + 5), i * gap));
}

// Ascending pentatonic triplet for medals.
export function playStreak(): void {
  playRun([0, 2, 4], 70);
}

// Boss pop: a longer rising run.
export function playFanfare(): void {
  playRun([0, 2, 4, 7], 90);
}
