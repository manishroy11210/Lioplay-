// Gentle Web Audio API synthesized sound effects for gifting, dice rolls, card flips, and wins.

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType, gainPeak: number, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

export function playGiftChime(tier: 'classic' | 'signature' | 'royal' = 'classic') {
  if (tier === 'royal') {
    playTone(523.25, 0.35, 'triangle', 0.08, 0);
    playTone(659.25, 0.38, 'triangle', 0.08, 0.08);
    playTone(783.99, 0.42, 'sine', 0.09, 0.16);
    playTone(1046.5, 0.65, 'sine', 0.07, 0.25);
  } else if (tier === 'signature') {
    playTone(587.33, 0.26, 'triangle', 0.06, 0);
    playTone(880, 0.38, 'sine', 0.06, 0.09);
  } else {
    playTone(659.25, 0.2, 'sine', 0.05, 0);
    playTone(783.99, 0.25, 'sine', 0.045, 0.07);
  }
}

export function playComboChime(comboCount = 1) {
  const baseFreq = 640 + Math.min(14, comboCount) * 55;
  playTone(baseFreq, 0.12, 'triangle', 0.08, 0);
  playTone(baseFreq * 1.5, 0.16, 'sine', 0.06, 0.025);
}

export function playDiceRattle() {
  for (let i = 0; i < 4; i++) {
    playTone(210 + i * 55, 0.06, 'square', 0.02, i * 0.07);
  }
}

export function playCardFlip() {
  playTone(420, 0.07, 'triangle', 0.04, 0);
  playTone(610, 0.08, 'sine', 0.03, 0.04);
}

export function playWinFanfare() {
  playTone(523.25, 0.22, 'triangle', 0.07, 0);
  playTone(659.25, 0.22, 'triangle', 0.07, 0.09);
  playTone(783.99, 0.26, 'triangle', 0.07, 0.18);
  playTone(1046.5, 0.48, 'sine', 0.08, 0.27);
}

export function playCoinTick() {
  playTone(980, 0.06, 'sine', 0.025, 0);
}

export function playLoseThud() {
  playTone(190, 0.18, 'triangle', 0.05, 0);
  playTone(145, 0.24, 'sine', 0.04, 0.09);
}

/**
 * Arcade Gacha spin sound: crisp button press, rapid capsule rattle clicks,
 * rising whoosh excitement, and hollow drop clunk as the ball pops out.
 */
export function playGachaSpinSound() {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1. Button press click
  playTone(760, 0.045, 'triangle', 0.09, 0);
  playTone(1120, 0.06, 'sine', 0.07, 0.02);

  // 2. Soft air-jet whoosh swirling the capsules
  try {
    const bufferSize = Math.floor(ctx.sampleRate * 0.65);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now + 0.04);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.52);
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now + 0.04);
    noise.stop(now + 0.72);
  } catch {
    // Fallback silently if filtered noise is blocked
  }

  // 3. Rapid plastic capsule bouncing clicks (rattle sequence over ~1.4s)
  const hitTimes = [
    0.09, 0.16, 0.22, 0.28, 0.33, 0.39, 0.44, 0.5,
    0.55, 0.62, 0.68, 0.76, 0.84, 0.93, 1.03, 1.15,
  ];
  hitTimes.forEach((t, idx) => {
    const pitch = 520 + ((idx * 173) % 480);
    const vol = 0.055 + (idx % 3) * 0.015;
    playTone(pitch, 0.032, 'triangle', vol, t);
    playTone(pitch * 1.45, 0.02, 'sine', vol * 0.45, t + 0.008);
  });

  // 4. Final dispensing chute clunk & spring pop
  playTone(280, 0.09, 'triangle', 0.1, 1.32);
  playTone(460, 0.08, 'sine', 0.08, 1.36);
  playTone(690, 0.09, 'triangle', 0.07, 1.41);
}

/**
 * Sparkling arcade reward reveal chime for the "You got" popup.
 */
export function playGachaWinSound(multi = false) {
  // Bright ascending sparkle arpeggio
  const notes = multi
    ? [587.33, 783.99, 987.77, 1174.66, 1567.98]
    : [659.25, 880, 1046.5, 1318.51];
  notes.forEach((freq, i) => {
    playTone(freq, 0.28 + i * 0.08, 'triangle', 0.085, i * 0.065);
    playTone(freq * 2, 0.18, 'sine', 0.032, i * 0.065 + 0.02);
  });
}

