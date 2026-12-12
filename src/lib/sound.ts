/**
 * Klänge werden live per Web Audio erzeugt – keine Sounddateien, offline, lizenzfrei.
 * Stil: tiefe, unharmonische Glocken mit langem Hall – eher Spukhaus als Spielshow.
 *
 * iPhone-Stummschalter: Web Audio ist dort normalerweise stumm. Abhilfe:
 *  1. navigator.audioSession.type = 'playback' (Safari ≥ 16.4)
 *  2. Fallback: beim ersten Tippen kurz ein stilles <audio> abspielen – das schaltet
 *     die Audio-Session auf „Wiedergabe“, danach klingt auch Web Audio.
 * unlockAudio() deshalb immer direkt in einem Klick-Handler aufrufen.
 */
import type { Theme } from '../themes/types';

let ctx: AudioContext | null = null;
let reverb: ConvolverNode | null = null;
let limiter: WaveShaperNode | null = null;
let silent: HTMLAudioElement | null = null;

function ac(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Stille WAV-Datei (0,25 s) als Blob-URL. */
function silentWav(): string {
  const rate = 8000;
  const n = rate / 4;
  const buf = new ArrayBuffer(44 + n);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + n, true);
  str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  str(36, 'data');
  v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

/** Im Klick-Handler aufrufen: entsperrt Audio und ignoriert den Stummschalter. */
export function unlockAudio(): void {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = 'playback';
  } catch {
    /* egal */
  }
  try {
    if (!silent) {
      silent = new Audio(silentWav());
      silent.setAttribute('playsinline', '');
      silent.preload = 'auto';
    }
    void silent.play().catch(() => {});
  } catch {
    /* egal */
  }
  const c = ac();
  if (c) {
    // ein stiller Puffer im Klick weckt den Kontext zuverlässig auf
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start();
  }
}

/** Gemeinsamer Soft-Clipper vor dem Lautsprecher: leise Klänge unverändert, Spitzen weich gekappt. */
function bus(c: AudioContext): AudioNode {
  if (limiter && limiter.context === c) return limiter;
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38));
  }
  limiter = c.createWaveShaper();
  limiter.curve = curve;
  limiter.connect(c.destination);
  return limiter;
}

/** Hall aus generierter Impulsantwort (abklingendes Rauschen), einmal erzeugt. */
function hall(c: AudioContext): ConvolverNode {
  if (reverb && reverb.context === c) return reverb;
  const secs = 4.5;
  const len = Math.floor(c.sampleRate * secs);
  const ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2;
  }
  reverb = c.createConvolver();
  reverb.buffer = ir;
  reverb.connect(bus(c));
  return reverb;
}

/** Ausgang mit Direktsignal + Hall. */
function out(c: AudioContext, volume: number, wet = 0.6): GainNode {
  const g = c.createGain();
  g.gain.value = volume;
  const send = c.createGain();
  send.gain.value = wet;
  g.connect(bus(c));
  g.connect(send).connect(hall(c));
  return g;
}

/**
 * Kirchenglocke: Teiltöne einer echten Glocke (Hum, Grundton, kleine Terz, Quinte, Nominal …),
 * jeweils leicht verstimmt doppelt → langsames, unheimliches Schweben.
 */
const PARTIALS: [ratio: number, amp: number, decay: number][] = [
  [0.5, 0.55, 1],
  [1, 1, 0.8],
  [1.19, 0.5, 0.55], // kleine Terz – macht's düster
  [1.5, 0.28, 0.45],
  [2, 0.4, 0.35],
  [2.66, 0.2, 0.25],
  [3.01, 0.14, 0.2],
  [4.17, 0.08, 0.14],
];

function bell(c: AudioContext, dest: AudioNode, freq: number, at: number, len: number, vol: number) {
  // Anschlag: kurzer gefilterter Rauschimpuls
  const noise = c.createBufferSource();
  const nb = c.createBuffer(1, Math.floor(c.sampleRate * 0.05), c.sampleRate);
  const nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / nd.length);
  noise.buffer = nb;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq * 3;
  const ng = c.createGain();
  ng.gain.value = vol * 0.5;
  noise.connect(bp).connect(ng).connect(dest);
  noise.start(at);

  for (const [ratio, amp, decay] of PARTIALS) {
    for (const detune of [-2.5, 2.5]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = freq * ratio;
      o.detune.value = detune * (1 + ratio);
      const end = at + len * decay;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(vol * amp * 0.5, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, end);
      o.connect(g).connect(dest);
      o.start(at);
      o.stop(end + 0.05);
    }
  }
}

/** Geisterhaftes Hauchen: leise, schwebende hohe Töne mit Vibrato. */
function ghost(c: AudioContext, dest: AudioNode, freq: number, at: number, len: number, vol: number) {
  for (const [mult, det] of [[1, 0], [1.5, -12], [2.02, 9]] as const) {
    const o = c.createOscillator();
    const lfo = c.createOscillator();
    const lfoG = c.createGain();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = freq * mult;
    o.detune.value = det;
    lfo.frequency.value = 4.5 + mult;
    lfoG.gain.value = freq * mult * 0.012;
    lfo.connect(lfoG).connect(o.frequency);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol / mult, at + len * 0.4);
    g.gain.linearRampToValueAtTime(0, at + len);
    o.connect(g).connect(dest);
    for (const n of [o, lfo]) {
      n.start(at);
      n.stop(at + len + 0.05);
    }
  }
}

/** Startklang beim Mischen (~5 s): Dröhnen im Theme-Charakter + ferne Glockenschläge. */
export function playStart(theme: Theme): void {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + 0.05;
  const master = out(c, 0.55, 0.8);
  const { base, wave, chord } = theme.sound;

  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(140, t);
  filter.frequency.exponentialRampToValueAtTime(600, t + 2);
  filter.frequency.exponentialRampToValueAtTime(150, t + 5);
  const pad = c.createGain();
  pad.gain.setValueAtTime(0, t);
  pad.gain.linearRampToValueAtTime(0.35, t + 1.8);
  pad.gain.exponentialRampToValueAtTime(0.0001, t + 5.2);
  filter.connect(pad).connect(master);
  for (const detune of [-9, 0, 8]) {
    const o = c.createOscillator();
    o.type = wave;
    o.frequency.value = base;
    o.detune.value = detune;
    o.connect(filter);
    o.start(t);
    o.stop(t + 5.4);
  }
  // zwei ferne Glockenschläge im Theme-Akkord
  bell(c, master, base * 4 * 2 ** (chord[0] / 12), t + 0.4, 5, 0.32);
  bell(c, master, base * 4 * 2 ** ((chord[1] ?? 3) / 12), t + 1.9, 4.5, 0.24);
  ghost(c, master, base * 16 * 2 ** ((chord[2] ?? 7) / 12), t + 1, 3.8, 0.03);
}

/**
 * Uhr-Ticken für den Countdown: Tick und Tock abwechselnd, hölzern, gut hörbar.
 * `urgent` (letzte Sekunden) klingt heller und lauter.
 */
export function tick(tock = false, urgent = false): void {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + 0.01;
  const master = out(c, urgent ? 1 : 0.85, 0.25);
  // Klick: sehr kurzes Rauschen durch ein schmales Bandpassfilter
  const noise = c.createBufferSource();
  const nb = c.createBuffer(1, Math.floor(c.sampleRate * 0.03), c.sampleRate);
  const nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / nd.length) ** 4;
  noise.buffer = nb;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = (tock ? 1700 : 2400) * (urgent ? 1.3 : 1);
  bp.Q.value = 6;
  noise.connect(bp).connect(master);
  noise.start(t);
  // hölzerner Korpus
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime((tock ? 520 : 760) * (urgent ? 1.25 : 1), t);
  o.frequency.exponentialRampToValueAtTime(tock ? 300 : 420, t + 0.06);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.6, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 0.1);
}

/** „Licht aus“: tiefe, schwere Totenglocke mit Geisterhauch. */
export function gong(): void {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + 0.02;
  const master = out(c, 0.42, 0.9);
  bell(c, master, 98, t, 9, 1);
  bell(c, master, 49, t + 0.01, 7, 0.35);
  ghost(c, master, 587, t + 0.8, 5, 0.035);
}

/** Kleine, helle Geisterglocke (z. B. Ton an). */
export function chime(): void {
  const c = ac();
  if (!c) return;
  const master = out(c, 0.3, 0.8);
  bell(c, master, 523, c.currentTime + 0.02, 3, 0.45);
}
