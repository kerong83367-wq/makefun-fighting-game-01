// Synthesised sound effects through WebAudio — no audio files, nothing fetched.
// A short oscillator blip per event; the audio context starts on the first user
// gesture, so the title screen stays silent until someone presses a key or clicks.

let ctx = null;
let muted = false;

export function ensureAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function blip(freqStart, freqEnd, seconds, type, gain) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + seconds);
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  } catch {
    // Audio is decoration; a failure here must never break the game.
  }
}

function noise(seconds, gain, lowpass) {
  if (!ctx || muted) return;
  try {
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start(t);
  } catch {
    // As above.
  }
}

export const sfx = {
  select() { blip(520, 780, 0.09, 'sine', 0.12); },
  light() { noise(0.08, 0.25, 3000); blip(300, 160, 0.07, 'square', 0.1); },
  heavy() { noise(0.16, 0.4, 1800); blip(180, 60, 0.16, 'square', 0.18); },
  block() { blip(900, 700, 0.05, 'triangle', 0.12); },
  special() { blip(220, 880, 0.35, 'sawtooth', 0.12); noise(0.3, 0.2, 2500); },
  ko() { blip(400, 40, 0.7, 'sawtooth', 0.22); noise(0.5, 0.3, 900); },
  round() { blip(440, 440, 0.12, 'sine', 0.14); setTimeout(() => blip(660, 660, 0.18, 'sine', 0.14), 130); },
  jump() { blip(280, 520, 0.1, 'sine', 0.07); },
};
