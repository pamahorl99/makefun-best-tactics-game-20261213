// WebAudio sound: synthesized effects and a quiet lute-like ambient loop. No audio files.
let ctx = null, master = null, muted = false, musicTimer = null, chordStep = 0;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    startMusic();
  } catch { /* sound is optional */ }
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
export const isMuted = () => muted;

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.15, freq = 1200, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}

export const sfx = {
  select: () => tone(660, 0.08, 'triangle', 0.12),
  move: () => { noise(0.18, 0.06, 500); tone(220, 0.15, 'triangle', 0.05, 180); },
  sword: () => { noise(0.14, 0.2, 2600); tone(1400, 0.12, 'sawtooth', 0.05, 300); },
  arrow: () => { noise(0.22, 0.12, 1800); tone(900, 0.2, 'sine', 0.06, 1400); },
  fire: () => { noise(0.45, 0.22, 700); tone(160, 0.4, 'sawtooth', 0.08, 60); },
  heal: () => [523, 659, 784].forEach((f, i) => tone(f, 0.35, 'sine', 0.1, null, i * 0.09)),
  hit: () => { noise(0.12, 0.2, 400); tone(120, 0.15, 'square', 0.08, 70); },
  crit: () => { tone(1200, 0.25, 'square', 0.1, 2400); noise(0.25, 0.22, 3000); },
  miss: () => noise(0.16, 0.1, 2200),
  death: () => tone(320, 0.5, 'triangle', 0.14, 80),
  turn: () => [392, 523].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, null, i * 0.1)),
  victory: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.14, null, i * 0.16)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, 'triangle', 0.13, null, i * 0.2)),
};

// Slow D-dorian arpeggio, plucked triangle waves under the battle.
const CHORDS = [[146.8, 220, 293.7, 349.2], [130.8, 196, 261.6, 329.6],
                [110, 164.8, 220, 261.6], [98, 146.8, 196, 293.7]];
function startMusic() {
  if (musicTimer) return;
  musicTimer = setInterval(() => {
    if (!ctx || muted || document.hidden) return;
    const chord = CHORDS[Math.floor(chordStep / 4) % CHORDS.length];
    tone(chord[chordStep % 4] * 2, 1.4, 'triangle', 0.028);
    if (chordStep % 4 === 0) tone(chord[0], 3.2, 'sine', 0.045);
    chordStep++;
  }, 620);
}
