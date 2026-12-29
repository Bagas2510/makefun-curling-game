// Synthesised sound only — no audio files. A low ice rumble while a stone slides,
// a granite click on contact, brush swishes while sweeping, and a small chime on a score.
let ctx = null, master = null, slideGain = null, slideFilter = null;

export function initAudio() {
  if (ctx || typeof window === 'undefined' || !window.AudioContext) return;
  ctx = new window.AudioContext();
  master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  // looping filtered noise = stone rumbling over pebbled ice
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; data[i] = last * 3.2; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  slideFilter = ctx.createBiquadFilter(); slideFilter.type = 'lowpass'; slideFilter.frequency.value = 420;
  slideGain = ctx.createGain(); slideGain.gain.value = 0;
  src.connect(slideFilter).connect(slideGain).connect(master);
  src.start();
}

export function setSlide(speed, muted) {
  if (!ctx) return;
  const t = ctx.currentTime;
  slideGain.gain.setTargetAtTime(muted ? 0 : Math.min(0.5, speed / 700), t, 0.08);
  slideFilter.frequency.setTargetAtTime(300 + speed * 1.6, t, 0.08);
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}

export function click(strength, muted) { if (!muted) { tone(1900 + strength * 900, 0.07, 'triangle', 0.12 + strength * 0.25); tone(640, 0.05, 'sine', strength * 0.15); } }
export function release(muted) { if (!muted) tone(220, 0.25, 'sine', 0.1, 110); }
export function sweepSwish(muted) { if (!muted) tone(900 + Math.random() * 500, 0.09, 'sawtooth', 0.015, 500); }
export function scoreChime(points, muted) {
  if (muted) return;
  [523, 659, 784].slice(0, 1 + Math.min(2, points)).forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.16), i * 130));
}
export function blankTone(muted) { if (!muted) tone(330, 0.3, 'triangle', 0.12, 262); }
