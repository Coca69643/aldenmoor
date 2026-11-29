// ============================================================
//  Aldenmoor: A Caçada — Áudio (Web Audio, procedural)
//  SFX + uma trilha chiptune simples. 100% offline, sem arquivos.
// ============================================================

let ctx = null;
let master = null;
let musicGain = null;
let sfxGain = null;
let musicTimer = null;
let musicStep = 0;
let musicPlaying = false;

export function initAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.25;
    musicGain.connect(master);
    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.6;
    sfxGain.connect(master);
  } catch (e) {
    ctx = null;
  }
}

// Resume o áudio após o primeiro gesto do usuário (mobile)
export function resumeAudio() {
  if (!ctx) initAudio();
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function now() { return ctx ? ctx.currentTime : 0; }

// ---------- SFX ----------
function tone(freq, dur, type = 'square', vol = 0.5, slideTo = null) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, now());
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now() + dur);
  g.gain.setValueAtTime(0.0001, now());
  g.gain.exponentialRampToValueAtTime(vol, now() + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now() + dur);
  o.connect(g); g.connect(sfxGain);
  o.start();
  o.stop(now() + dur + 0.02);
}

function noise(dur, vol = 0.4, filterFreq = 1200) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(sfxGain);
  src.start();
}

export const sfx = {
  slash()   { tone(660, 0.09, 'square', 0.35, 220); noise(0.05, 0.2, 3000); },
  hit()     { noise(0.1, 0.5, 1800); tone(180, 0.1, 'sawtooth', 0.3, 90); },
  hurt()    { tone(220, 0.18, 'sawtooth', 0.4, 80); },
  kill()    { tone(523, 0.08, 'square', 0.4); setTimeout(() => tone(784, 0.14, 'square', 0.4), 70); },
  pickup()  { tone(880, 0.06, 'square', 0.35); setTimeout(() => tone(1320, 0.08, 'square', 0.3), 50); },
  potion()  { tone(660, 0.1, 'sine', 0.4, 990); setTimeout(() => tone(990, 0.12, 'sine', 0.4), 90); },
  card()    { tone(523, 0.08, 'triangle', 0.4); setTimeout(() => tone(784, 0.1, 'triangle', 0.4), 70); setTimeout(() => tone(1047, 0.12, 'triangle', 0.4), 140); },
  dodge()   { noise(0.12, 0.3, 2600); tone(440, 0.1, 'sine', 0.3, 700); },
  stagger() { tone(120, 0.16, 'square', 0.4, 60); noise(0.1, 0.3, 800); },
  spawn()   { tone(330, 0.18, 'sawtooth', 0.25, 140); },
  boss()    { tone(110, 0.5, 'sawtooth', 0.5, 70); setTimeout(() => tone(82, 0.6, 'sawtooth', 0.5, 55), 150); },
  win()     { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'square', 0.4), i * 120)); },
  lose()    { [440, 349, 261, 196].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sawtooth', 0.4), i * 140)); },
  click()   { tone(660, 0.05, 'square', 0.3); },
  craft()   { tone(440, 0.08, 'square', 0.35); setTimeout(() => tone(660, 0.1, 'square', 0.35), 70); setTimeout(() => tone(880, 0.12, 'square', 0.35), 140); },
  shop()    { tone(523, 0.07, 'triangle', 0.35); setTimeout(() => tone(659, 0.09, 'triangle', 0.35), 60); },
  rest()    { tone(392, 0.12, 'sine', 0.4, 523); setTimeout(() => tone(523, 0.18, 'sine', 0.4, 659), 100); },
  relic()   { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.45), i * 90)); },
  achievement() { [659, 784, 988, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'square', 0.4), i * 110)); },
  map()     { tone(440, 0.08, 'square', 0.3); setTimeout(() => tone(587, 0.1, 'square', 0.3), 70); },
  merge()   { tone(784, 0.08, 'square', 0.4); setTimeout(() => tone(1047, 0.12, 'square', 0.4), 70); setTimeout(() => tone(1319, 0.14, 'square', 0.4), 140); },
  event()   { tone(587, 0.1, 'triangle', 0.35); setTimeout(() => tone(784, 0.12, 'triangle', 0.35), 80); },
};

// ---------- MÚSICA (chiptune loop simples) ----------
// Linha de baixo + melodia, padrão de 16 passos. Altera de intensidade por bioma.
const SCALE = [0, 3, 5, 7, 10, 12, 15];
const BASE = 110;

function midi(semi) { return BASE * Math.pow(2, semi / 12); }

const MELODY = [
  7, 12, 10, 12, 15, 12, 10, 7,
  5, 7, 10, 7, 12, 10, 7, 5,
  3, 7, 5, 7, 10, 7, 5, 3,
  2, 3, 5, 3, 7, 5, 3, 2,
];
const BASS = [0, 0, 5, 5, 3, 3, 7, 7, 0, 0, 5, 5, 8, 8, 7, 7];

function musicTick() {
  if (!ctx || !musicPlaying) return;
  const step = musicStep % 16;
  const m = MELODY[musicStep % MELODY.length];
  const b = BASS[step];
  // baixo
  const o1 = ctx.createOscillator();
  const g1 = ctx.createGain();
  o1.type = 'triangle';
  o1.frequency.value = midi(b - 12);
  g1.gain.setValueAtTime(0.0001, now());
  g1.gain.exponentialRampToValueAtTime(0.5, now() + 0.02);
  g1.gain.exponentialRampToValueAtTime(0.0001, now() + 0.22);
  o1.connect(g1); g1.connect(musicGain);
  o1.start(); o1.stop(now() + 0.24);
  // melodia (aos passos pares para dar ritmo)
  if (step % 2 === 0) {
    const o2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    o2.type = 'square';
    o2.frequency.value = midi(m);
    g2.gain.setValueAtTime(0.0001, now());
    g2.gain.exponentialRampToValueAtTime(0.22, now() + 0.02);
    g2.gain.exponentialRampToValueAtTime(0.0001, now() + 0.2);
    o2.connect(g2); g2.connect(musicGain);
    o2.start(); o2.stop(now() + 0.22);
  }
  // prato discreto
  if (step % 4 === 0) {
    const len = Math.floor(ctx.sampleRate * 0.08);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const dd = buf.getChannelData(0);
    for (let i = 0; i < len; i++) dd[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); g.gain.value = 0.08;
    src.connect(g); g.connect(musicGain); src.start();
  }
  musicStep++;
}

export function startMusic() {
  if (!ctx || musicPlaying) return;
  musicPlaying = true;
  musicStep = 0;
  const tempo = 110; // bpm
  musicTimer = setInterval(musicTick, (60 / tempo) * 1000 / 2); // meio passo
}

export function stopMusic() {
  musicPlaying = false;
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}

export function setMusicEnabled(on) {
  if (musicGain) musicGain.gain.value = on ? 0.25 : 0;
}
export function setSfxEnabled(on) {
  if (sfxGain) sfxGain.gain.value = on ? 0.6 : 0;
}
