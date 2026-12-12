// Tiny synthesised sound: a plucked wick for cards, a low knock for damage,
// a rising pair of notes for a won room. No audio files, no network.

let ctx = null;

function audio() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, duration, { type = 'triangle', gain = 0.05, slide = 0 } = {}) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ac.currentTime + duration);
  amp.gain.setValueAtTime(0.0001, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(gain, ac.currentTime + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);
  osc.connect(amp).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + duration + 0.02);
}

export const sfx = {
  card() { tone(520, 0.12, { type: 'square', gain: 0.03, slide: 180 }); },
  hit() { tone(150, 0.16, { type: 'sawtooth', gain: 0.05, slide: -60 }); },
  block() { tone(300, 0.1, { type: 'sine', gain: 0.04 }); },
  heal() { tone(660, 0.18, { type: 'sine', gain: 0.04, slide: 220 }); },
  win() { tone(523, 0.13, { gain: 0.05 }); setTimeout(() => tone(784, 0.22, { gain: 0.05 }), 120); },
  lose() { tone(220, 0.4, { type: 'sine', gain: 0.05, slide: -120 }); },
  click() { tone(420, 0.06, { type: 'square', gain: 0.02 }); },
};
