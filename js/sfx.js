// sfx.js — Síntesis estilo Wii Menu + bucle boss retro (Web Audio API, sin archivos externos)
const STORAGE_SFX_KEY = "anadooon_sfx";

let audioCtx = null;
let masterGain = null;
let delayNode = null;
let enabled = readSavedState();

function readSavedState() {
  try {
    return localStorage.getItem(STORAGE_SFX_KEY) === "on";
  } catch {
    return false;
  }
}

function ensureContext() {
  if (!enabled) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
    masterGain = ctxCreateMaster(audioCtx);
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function ctxCreateMaster(ctx) {
  const master = ctx.createGain();
  master.gain.value = 0.28;

  // Mini eco/reverb filtrado para el aire cálido de Wii
  delayNode = ctx.createDelay(0.5);
  delayNode.delayTime.value = 0.085;

  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = "lowpass";
  delayFilter.frequency.value = 2600;

  const delayGain = ctx.createGain();
  delayGain.gain.value = 0.16;

  master.connect(ctx.destination);
  master.connect(delayNode);
  delayNode.connect(delayFilter);
  delayFilter.connect(delayGain);
  delayGain.connect(ctx.destination);

  return master;
}

function playBell(
  ctx,
  freq,
  {
    start = 0,
    duration = 0.14,
    volume = 0.2,
    endFreq = null,
    harmonic = true,
  } = {},
) {
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);
  }

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.007);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

  osc.connect(gain);
  gain.connect(masterGain);

  osc.start(t);
  osc.stop(t + duration + 0.02);

  // Armónico sutil una octava arriba (brillo de cristal Wii)
  if (harmonic) {
    const hOsc = ctx.createOscillator();
    const hGain = ctx.createGain();
    hOsc.type = "sine";
    hOsc.frequency.setValueAtTime(freq * 2, t);

    hGain.gain.setValueAtTime(0.0001, t);
    hGain.gain.linearRampToValueAtTime(volume * 0.25, t + 0.005);
    hGain.gain.exponentialRampToValueAtTime(0.0001, t + duration * 0.65);

    hOsc.connect(hGain);
    hGain.connect(masterGain);

    hOsc.start(t);
    hOsc.stop(t + duration * 0.7);
  }
}

export function isEnabled() {
  return enabled;
}

export function setEnabled(value) {
  enabled = Boolean(value);
  try {
    localStorage.setItem(STORAGE_SFX_KEY, enabled ? "on" : "off");
  } catch {
    // Almacenamiento bloqueado
  }
  if (enabled) {
    ensureContext();
  } else {
    stopMusic();
  }
}

export function playTone(
  freq,
  duration,
  type = "sine",
  endFreq = null,
  volume = 0.08,
) {
  const ctx = ensureContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(masterGain);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

// Hover / paso por CDs: toque corto tipo puntero Wii
export function playTick() {
  const ctx = ensureContext();
  if (!ctx) return;
  playBell(ctx, 880, {
    duration: 0.055,
    volume: 0.12,
    endFreq: 1046.5,
    harmonic: false,
  });
}

// Abrir canal: acorde suave simultáneo
export function playOpen() {
  const ctx = ensureContext();
  if (!ctx) return;
  playBell(ctx, 523.25, {
    start: 0,
    duration: 0.28,
    volume: 0.11,
    harmonic: false,
  });
  playBell(ctx, 659.25, {
    start: 0,
    duration: 0.26,
    volume: 0.09,
    harmonic: false,
  });
  playBell(ctx, 783.99, {
    start: 0,
    duration: 0.3,
    volume: 0.1,
    harmonic: false,
  });
}

// Error / glitch suave
export function playGlitch() {
  const ctx = ensureContext();
  if (!ctx) return;
  playBell(ctx, 311.13, {
    start: 0.0,
    duration: 0.08,
    volume: 0.15,
    harmonic: false,
  });
  playBell(ctx, 233.08, {
    start: 0.05,
    duration: 0.14,
    volume: 0.16,
    harmonic: false,
  });
}

// Cerrar canal / apagar: descenso limpio estilo "Volver" de Wii (G5-E5-C5)
export function playPowerOff() {
  const ctx = ensureContext();
  if (!ctx) return;
  playBell(ctx, 783.99, {
    start: 0.0,
    duration: 0.12,
    volume: 0.14,
    harmonic: false,
  });
  playBell(ctx, 659.25, {
    start: 0.045,
    duration: 0.14,
    volume: 0.13,
    harmonic: false,
  });
  playBell(ctx, 523.25, {
    start: 0.09,
    duration: 0.24,
    volume: 0.12,
    harmonic: false,
  });
}

// Sonido de muerte: caída rápida de 3 notas + golpe grave suave
export function playDeath() {
  const ctx = ensureContext();
  if (!ctx) return;
  playBell(ctx, 440, {
    start: 0.0,
    duration: 0.1,
    volume: 0.16,
    endFreq: 392,
    harmonic: false,
  });
  playBell(ctx, 349.23, {
    start: 0.09,
    duration: 0.12,
    volume: 0.16,
    endFreq: 311.13,
    harmonic: false,
  });
  playBell(ctx, 261.63, {
    start: 0.18,
    duration: 0.32,
    volume: 0.18,
    endFreq: 110,
    harmonic: false,
  });
}

// ---- Música de fondo en bucle (estilo boss retro: ostinato tenso y martilleante) ----
let musicTimer = null;
let musicStep = 0;

// Motivo de 16 pasos con tensión cromática y golpe seco (inspiración fortaleza/boss)
const BOSS_LEAD = [
  293.66, 0, 311.13, 293.66, 277.18, 0, 293.66, 392.0, 293.66, 0, 349.23,
  329.63, 293.66, 277.18, 261.63, 246.94,
];

// Bajo pedal insistente + salto de octava/quinta en el cierre
const BOSS_BASS = [
  73.42, 73.42, 0, 73.42, 73.42, 73.42, 0, 110.0, 73.42, 73.42, 0, 73.42, 69.3,
  65.41, 61.74, 73.42,
];

function playBossLead(ctx, freq, duration = 0.095, volume = 0.032) {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = "square";
  osc.frequency.setValueAtTime(freq, t);

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1950, t);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);

  osc.start(t);
  osc.stop(t + duration + 0.015);
}

function playBossKick(ctx) {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(155, t);
  osc.frequency.exponentialRampToValueAtTime(44, t + 0.065);

  gain.gain.setValueAtTime(0.11, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);

  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(t);
  osc.stop(t + 0.09);
}

function playBossSnare(ctx) {
  const t = ctx.currentTime;
  const bufferSize = Math.floor(ctx.sampleRate * 0.045);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1800;
  filter.Q.value = 0.9;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.045, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  noise.start(t);
}

export function startMusic() {
  if (!enabled || musicTimer) return;
  const ctx = ensureContext();
  if (!ctx) return;

  musicStep = 0;
  const stepMs = 112;

  const tick = () => {
    if (!enabled) {
      stopMusic();
      return;
    }
    const c = ensureContext();
    if (!c) return;

    const lead = BOSS_LEAD[musicStep];
    const bass = BOSS_BASS[musicStep];

    if (lead) {
      playBossLead(c, lead, 0.09, 0.03);
    }
    if (bass) {
      playTone(bass, 0.085, "triangle", null, 0.065);
    }
    if (
      musicStep === 0 ||
      musicStep === 6 ||
      musicStep === 8 ||
      musicStep === 14
    ) {
      playBossKick(c);
    }
    if (musicStep === 4 || musicStep === 12) {
      playBossSnare(c);
    }

    musicStep = (musicStep + 1) % BOSS_LEAD.length;
  };

  tick();
  musicTimer = setInterval(tick, stepMs);
}

export function stopMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}
