// Tiny synthesised sound effects (no audio files). Volume comes from settings.

type Sfx = "cast" | "hit" | "skill" | "dash" | "ko" | "hurt" | "win" | "lose" | "ui" | "coin";

let ctx: AudioContext | null = null;
let volume = 0.6;

export function setVolume(v: number): void {
  volume = Math.max(0, Math.min(1, v));
}

function ensure(): AudioContext | null {
  if (volume <= 0) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, to: number, dur: number, type: OscillatorType, gain: number, delay = 0): void {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain * volume, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

let lastCast = 0;

export function sfx(name: Sfx): void {
  switch (name) {
    case "cast": {
      const now = performance.now();
      if (now - lastCast < 70) return;
      lastCast = now;
      tone(620, 240, 0.12, "triangle", 0.12);
      break;
    }
    case "hit":
      tone(220, 90, 0.1, "square", 0.08);
      break;
    case "skill":
      tone(300, 900, 0.22, "sawtooth", 0.1);
      tone(450, 1200, 0.25, "triangle", 0.08, 0.05);
      break;
    case "dash":
      tone(500, 150, 0.14, "sine", 0.12);
      break;
    case "ko":
      tone(520, 120, 0.3, "square", 0.1);
      break;
    case "hurt":
      tone(160, 70, 0.16, "sawtooth", 0.1);
      break;
    case "win":
      [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, "triangle", 0.14, i * 0.12));
      break;
    case "lose":
      [392, 330, 262].forEach((f, i) => tone(f, f * 0.9, 0.3, "triangle", 0.12, i * 0.16));
      break;
    case "ui":
      tone(700, 900, 0.06, "sine", 0.08);
      break;
    case "coin":
      tone(900, 1400, 0.1, "triangle", 0.1);
      tone(1200, 1800, 0.12, "triangle", 0.08, 0.07);
      break;
  }
}
