// audio.js — every sound is synthesized with WebAudio. No audio files ship
// with the game, so nothing is fetched and nothing can fail to load.

export function createAudio() {
  return { ctx: null, muted: false, windGain: null, windSrc: null };
}

function ensure(a) {
  if (!a.ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      a.ctx = new AC();
      // A looping filtered-noise bed for the wind; its gain follows the gust.
      const len = a.ctx.sampleRate * 2;
      const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = a.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filt = a.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 420;
      filt.Q.value = 0.6;
      a.windGain = a.ctx.createGain();
      a.windGain.gain.value = 0;
      src.connect(filt).connect(a.windGain).connect(a.ctx.destination);
      src.start();
      a.windSrc = src;
    } catch {
      a.ctx = null;
    }
  }
  if (a.ctx && a.ctx.state === 'suspended') a.ctx.resume();
  return a.ctx;
}

export function setWindLevel(a, level) {
  if (!a.ctx || !a.windGain || a.muted) return;
  a.windGain.gain.setTargetAtTime(level * 0.05, a.ctx.currentTime, 0.4);
}

export function toggleMute(a) {
  a.muted = !a.muted;
  if (a.ctx) a.ctx.resume();
  if (a.windGain) a.windGain.gain.value = a.muted ? 0 : 0.02;
  return a.muted;
}

function blip(a, freq, dur, type, vol, slideTo) {
  const ctx = ensure(a);
  if (!ctx || a.muted) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + dur);
}

function noise(a, dur, vol, freq) {
  const ctx = ensure(a);
  if (!ctx || a.muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(filt).connect(g).connect(ctx.destination);
  src.start();
}

export const sfx = {
  click(a) { blip(a, 660, 0.06, 'triangle', 0.12); },
  place(a) { blip(a, 220, 0.09, 'square', 0.08, 180); noise(a, 0.05, 0.1, 900); },
  snap(a) { noise(a, 0.22, 0.35, 700); blip(a, 140, 0.18, 'sawtooth', 0.12, 60); },
  splash(a) { noise(a, 0.4, 0.3, 1200); },
  boom(a) { noise(a, 0.5, 0.5, 300); blip(a, 70, 0.4, 'sine', 0.4, 35); },
  win(a) {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => blip(a, f, 0.35, 'triangle', 0.16), i * 110);
    });
  },
  lose(a) { blip(a, 220, 0.5, 'sawtooth', 0.1, 110); },
};
