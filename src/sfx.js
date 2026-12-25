// Tiny synthesized sound effects. No audio files. The audio context starts on the first key or tap.
let ctx = null;
let master = null;
let muted = false;

function ensure() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
  } catch {
    ctx = null;
  }
  return ctx;
}

export function unlockAudio() {
  ensure();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

// Engine hum: one looping sawtooth tone that follows the player's speed.
// It stays silent until the audio context exists (first key or tap).
let engOsc = null;
let engOsc2 = null;
let engFilter = null;
let engGain = null;

export function engineSound(level, active, boost = false) {
  if (!ctx || !master) return;
  try {
    if (!engOsc) {
      engFilter = ctx.createBiquadFilter();
      engFilter.type = "lowpass";
      engGain = ctx.createGain();
      engGain.gain.value = 0;
      engOsc = ctx.createOscillator();
      engOsc.type = "sawtooth";
      engOsc.connect(engFilter);
      engOsc2 = ctx.createOscillator();
      engOsc2.type = "square";
      engOsc2.detune.value = 7;
      const sub = ctx.createGain();
      sub.gain.value = 0.35;
      engOsc2.connect(sub);
      sub.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(master);
      engOsc.start();
      engOsc2.start();
    }
    const t = ctx.currentTime;
    const lv = Math.max(0, Math.min(1, level));
    const freq = 46 + lv * 96 + (boost ? 26 : 0);
    engOsc.frequency.setTargetAtTime(freq, t, 0.06);
    engOsc2.frequency.setTargetAtTime(freq * 1.5, t, 0.06);
    engFilter.frequency.setTargetAtTime(260 + lv * 700 + (boost ? 300 : 0), t, 0.08);
    engGain.gain.setTargetAtTime(active ? 0.035 + lv * 0.04 + (boost ? 0.02 : 0) : 0.0001, t, 0.08);
  } catch {
    // Audio is optional; never break the game if it fails.
  }
}

function tone(freqA, freqB, dur, type = "square", vol = 0.25, delay = 0) {
  const c = ensure();
  if (!c || muted) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(20, freqA), t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.25, cutoff = 1200, delay = 0) {
  const c = ensure();
  if (!c || muted) return;
  const t = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = cutoff;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
}

export function sfx(name) {
  switch (name) {
    case "beep":
      tone(660, 660, 0.12, "square", 0.16);
      break;
    case "go":
      tone(990, 1320, 0.28, "square", 0.2);
      break;
    case "swing":
      noise(0.12, 0.12, 1800);
      break;
    case "kick":
      tone(220, 70, 0.16, "square", 0.26);
      noise(0.1, 0.18, 900);
      break;
    case "hit":
      tone(140, 45, 0.3, "sawtooth", 0.28);
      noise(0.2, 0.28, 500);
      break;
    case "crash":
      noise(0.22, 0.24, 700);
      tone(110, 50, 0.18, "triangle", 0.22);
      break;
    case "throw":
      noise(0.14, 0.14, 2600);
      break;
    case "coffee":
      tone(520, 780, 0.1, "sine", 0.22);
      tone(780, 1170, 0.14, "sine", 0.2, 0.08);
      break;
    case "boost":
      tone(260, 520, 0.2, "square", 0.14);
      break;
    case "turbo":
      tone(160, 520, 0.3, "sawtooth", 0.15);
      noise(0.28, 0.14, 2200);
      break;
    case "nitro":
      tone(120, 380, 0.35, "sawtooth", 0.14);
      noise(0.3, 0.12, 1600);
      break;
    case "lap":
      tone(660, 880, 0.14, "square", 0.16);
      tone(880, 1100, 0.18, "square", 0.16, 0.11);
      break;
    case "finish":
      tone(660, 660, 0.12, "square", 0.18);
      tone(880, 880, 0.12, "square", 0.18, 0.12);
      tone(1100, 1320, 0.3, "square", 0.2, 0.24);
      break;
    case "overtake":
      tone(520, 900, 0.12, "sine", 0.16);
      break;
    case "shield":
      tone(520, 1040, 0.22, "sine", 0.2);
      tone(780, 1560, 0.26, "sine", 0.14, 0.08);
      break;
    case "block":
      tone(1200, 420, 0.2, "triangle", 0.24);
      noise(0.16, 0.14, 3000);
      break;
    case "buy":
      tone(880, 880, 0.07, "square", 0.14);
      tone(1320, 1320, 0.12, "square", 0.14, 0.07);
      break;
    case "newbest":
      tone(660, 660, 0.1, "square", 0.16);
      tone(880, 880, 0.1, "square", 0.16, 0.1);
      tone(1100, 1100, 0.1, "square", 0.16, 0.2);
      tone(1320, 1760, 0.34, "square", 0.18, 0.3);
      break;
  }
}
