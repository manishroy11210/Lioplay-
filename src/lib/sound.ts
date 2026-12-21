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

export function playGiftChime(tier: 'classic' | 'signature' | 'royal' | 'special' | 'vip' = 'classic') {
  if (tier === 'royal' || tier === 'special' || tier === 'vip') {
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

/**
 * Rich, evolving multi-second synthesized soundscapes tailored to EVERY gift (4–5s).
 */
export function playLuxuryGiftSound(fxPreset?: string, giftId?: string) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const key = fxPreset || giftId || 'royal_crown';

  const makeFilteredNoise = (
    startFreq: number,
    endFreq: number,
    dur: number,
    vol = 0.08,
    delay = 0,
    q = 1.4,
    type: BiquadFilterType = 'bandpass',
  ) => {
    try {
      const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(Math.max(40, startFreq), now + delay);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + delay + dur * 0.8);
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(vol, now + delay + Math.min(0.35, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now + delay);
      noise.stop(now + delay + dur + 0.05);
    } catch {
      // Ignore Web Audio noise block
    }
  };

  const playPadChord = (freqs: number[], delay: number, dur: number, vol = 0.045, type: OscillatorType = 'triangle') => {
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, now + delay);
      osc.type = type;
      osc.frequency.setValueAtTime(f, now + delay);
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.exponentialRampToValueAtTime(vol, now + delay + dur * 0.22);
      g.gain.exponentialRampToValueAtTime(vol * 0.65, now + delay + dur * 0.68);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.06);
    });
  };

  if (key === 'sports_car' || key === 'rainbow_ferrari') {
    const rev = ctx.createOscillator();
    const rg = ctx.createGain();
    const rlp = ctx.createBiquadFilter();
    rev.type = 'sawtooth';
    rev.frequency.setValueAtTime(75, now);
    rev.frequency.exponentialRampToValueAtTime(260, now + 0.6);
    rev.frequency.exponentialRampToValueAtTime(145, now + 0.8);
    rev.frequency.exponentialRampToValueAtTime(340, now + 1.65);
    rev.frequency.exponentialRampToValueAtTime(210, now + 1.9);
    rev.frequency.exponentialRampToValueAtTime(420, now + 2.85);
    rev.frequency.exponentialRampToValueAtTime(95, now + 3.9);
    rlp.type = 'lowpass';
    rlp.frequency.setValueAtTime(1100, now);
    rg.gain.setValueAtTime(0.0001, now);
    rg.gain.exponentialRampToValueAtTime(0.07, now + 0.25);
    rg.gain.exponentialRampToValueAtTime(0.09, now + 2.4);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 4.1);
    rev.connect(rlp);
    rlp.connect(rg);
    rg.connect(ctx.destination);
    rev.start(now);
    rev.stop(now + 4.2);

    makeFilteredNoise(320, 3200, 1.4, 0.09, 0.6, 1.2);
    makeFilteredNoise(3400, 500, 1.3, 0.08, 2.2, 1.6);
    const sparkle = key === 'rainbow_ferrari'
      ? [784, 988, 1175, 1319, 1568, 1976, 2093]
      : [523, 659, 784, 1047, 1319, 1568];
    sparkle.forEach((f, i) => playTone(f, 0.55, 'triangle', 0.06, 2.4 + i * 0.16));
    playPadChord([261.63, 329.63, 392.0], 2.7, 1.8, 0.04);
  } else if (key === 'rose_car') {
    makeFilteredNoise(220, 1800, 1.3, 0.055, 0.1, 1.1);
    playPadChord([293.66, 369.99, 440, 554.37], 0.1, 2.2, 0.045, 'sine');
    playPadChord([329.63, 415.3, 493.88, 659.25], 2.1, 2.4, 0.045, 'sine');
    [587.33, 739.99, 880, 1108.73, 1318.51, 1479.98, 1760].forEach((f, i) => {
      playTone(f, 0.65, 'sine', 0.06, 0.35 + i * 0.24);
      playTone(f * 1.5, 0.35, 'triangle', 0.028, 1.9 + i * 0.18);
    });
  } else if (key === 'dream_palace') {
    makeFilteredNoise(300, 2600, 1.8, 0.055, 0, 1.3);
    playPadChord([261.63, 329.63, 392.0, 523.25], 0.05, 2.5, 0.055, 'triangle');
    playPadChord([293.66, 369.99, 440.0, 587.33], 2.1, 2.6, 0.055, 'triangle');
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 1760, 2093].forEach((f, i) => {
      playTone(f, 0.65, 'sine', 0.065, 0.2 + i * 0.18);
    });
    makeFilteredNoise(800, 4200, 1.2, 0.05, 2.2, 1.5);
    [1046.5, 1318.51, 1567.98, 2093, 2637].forEach((f, i) => {
      playTone(f, 0.9, 'sine', 0.05, 2.75 + i * 0.22);
    });
  } else if (key === 'golden_castle' || key === 'palace_star' || key === 'maharaja_palace') {
    makeFilteredNoise(260, 2200, 1.5, 0.065, 0);
    playTone(130.81, 2.4, 'sine', 0.11, 0);
    playPadChord([261.63, 329.63, 392.0, 523.25], 0.15, 2.4, 0.06, 'sawtooth');
    playPadChord([220.0, 329.63, 440.0, 523.25], 2.0, 1.3, 0.055, 'triangle');
    playPadChord([261.63, 392.0, 523.25, 659.25], 3.1, 1.8, 0.065, 'triangle');
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093].forEach((f, i) => {
      playTone(f, 0.75, 'sine', 0.07, 0.4 + i * 0.3);
      playTone(f * 2, 0.35, 'triangle', 0.025, 0.55 + i * 0.3);
    });
  } else if (key === 'filthy_rich') {
    playTone(88, 0.85, 'sine', 0.14, 0);
    playTone(62, 1.1, 'sine', 0.12, 1.6);
    makeFilteredNoise(1800, 4800, 0.5, 0.045, 0.25, 3);
    for (let i = 0; i < 32; i++) {
      const pitch = 1180 + ((i * 293) % 1400);
      playTone(pitch, 0.14, 'sine', 0.048, 0.18 + i * 0.11);
    }
    playPadChord([261.63, 329.63, 392.0, 523.25], 2.2, 2.3, 0.05, 'triangle');
    [784, 1046.5, 1318.5, 1568, 2093].forEach((f, i) => playTone(f, 0.65, 'triangle', 0.07, 3.0 + i * 0.16));
  } else if (key === 'flower_goddess') {
    makeFilteredNoise(600, 3600, 2.0, 0.05, 0);
    playPadChord([349.23, 440, 523.25, 659.25], 0.05, 2.6, 0.048, 'sine');
    playPadChord([392, 493.88, 587.33, 783.99], 2.2, 2.5, 0.048, 'sine');
    [659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98, 1760, 1975.53, 2349.32].forEach((f, i) => {
      playTone(f, 0.62, 'sine', 0.055, 0.25 + i * 0.32);
    });
  } else if (key === 'sakura_kiss' || key === 'a_kiss') {
    makeFilteredNoise(900, 3800, 1.8, 0.045, 0);
    playPadChord([261.63, 329.63, 392, 493.88], 0.05, 2.4, 0.045, 'sine');
    playPadChord([220, 261.63, 329.63, 440], 2.1, 2.6, 0.045, 'sine');
    const melody = [659.25, 783.99, 987.77, 880, 1046.5, 1318.51, 1174.66, 1567.98, 1975.53];
    melody.forEach((f, i) => playTone(f, 0.68, 'sine', 0.06, 0.2 + i * 0.4));
    playTone(1480, 0.09, 'sine', 0.085, 2.15);
    playTone(2217, 0.12, 'triangle', 0.055, 2.22);
  } else if (key === 'deepsea_treasure') {
    playTone(64, 1.9, 'sawtooth', 0.085, 0);
    makeFilteredNoise(140, 1400, 2.2, 0.09, 0.05, 1.1);
    makeFilteredNoise(1600, 300, 1.8, 0.075, 2.1, 1.4);
    [523.25, 659.25, 880, 1046.5, 1318.51, 1567.98, 1760].forEach((f, i) => {
      playTone(f, 0.8, 'sine', 0.065, 0.55 + i * 0.44);
    });
    playPadChord([220, 277.18, 329.63, 440], 2.1, 2.4, 0.05, 'triangle');
  } else if (key === 'sailing_ship') {
    makeFilteredNoise(240, 1200, 2.8, 0.055, 0, 0.9);
    playTone(587.33, 0.95, 'sine', 0.075, 0.15);
    playTone(1174.66, 0.7, 'triangle', 0.035, 0.15);
    playPadChord([261.63, 329.63, 392.0], 0.5, 2.2, 0.04, 'triangle');
    playPadChord([293.66, 369.99, 440.0], 2.2, 2.1, 0.04, 'triangle');
    [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51].forEach((f, i) => {
      playTone(f, 0.55, 'triangle', 0.055, 0.7 + i * 0.45);
    });
  } else if (key === 'beer') {
    playTone(1760, 0.25, 'sine', 0.09, 0);
    playTone(2349, 0.3, 'sine', 0.07, 0.04);
    playTone(1975, 0.24, 'sine', 0.075, 0.38);
    playTone(2637, 0.3, 'sine', 0.06, 0.42);
    makeFilteredNoise(2400, 5600, 2.3, 0.042, 0.12, 1.0, 'highpass');
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      playTone(f, 0.45, 'triangle', 0.065, 1.15 + i * 0.18);
      playTone(f * 1.25, 0.4, 'sine', 0.05, 2.4 + i * 0.16);
    });
  } else if (key === 'imperial_phoenix') {
    playTone(58, 1.5, 'sine', 0.14, 0);
    makeFilteredNoise(180, 2800, 1.6, 0.1, 0, 1.2);
    makeFilteredNoise(280, 3600, 1.7, 0.095, 1.85, 1.1);
    playPadChord([220, 261.63, 329.63, 440], 0.1, 2.4, 0.06, 'sawtooth');
    playPadChord([293.66, 369.99, 440, 587.33], 2.0, 2.9, 0.065, 'triangle');
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093, 2637].forEach((f, i) => {
      playTone(f, 0.72, 'sine', 0.072, 0.3 + i * 0.42);
      playTone(f * 1.5, 0.4, 'triangle', 0.032, 0.45 + i * 0.42);
    });
  } else if (key === 'royal_crown') {
    playPadChord([261.63, 329.63, 392, 523.25], 0.05, 2.6, 0.055, 'triangle');
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      playTone(f, 0.65, 'triangle', 0.068, 0.2 + i * 0.45);
    });
  } else if (key === 'rose_petal') {
    [659.25, 783.99, 987.77, 1318.51].forEach((f, i) => playTone(f, 0.45, 'sine', 0.055, i * 0.16));
  } else if (key === 'masala_chai') {
    playTone(587.33, 0.22, 'triangle', 0.06, 0);
    playTone(880, 0.3, 'sine', 0.055, 0.12);
    makeFilteredNoise(1800, 3600, 0.6, 0.025, 0.2);
  } else if (key === 'paper_lantern') {
    makeFilteredNoise(400, 1400, 0.9, 0.035, 0);
    [523.25, 659.25, 783.99].forEach((f, i) => playTone(f, 0.5, 'sine', 0.05, 0.12 + i * 0.2));
  } else if (key === 'golden_diya') {
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => playTone(f, 0.48, 'triangle', 0.058, i * 0.16));
  } else if (key === 'peacock_feather') {
    makeFilteredNoise(700, 3000, 0.9, 0.04, 0);
    [587.33, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => playTone(f, 0.5, 'sine', 0.06, i * 0.14));
  } else {
    playGiftChime('royal');
  }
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

/**
 * Shimmering harmonic room entry sound scaled by VIP tier (V1-V12).
 */
export function playVipEntrySound(vipLevel: number) {
  const safe = Math.max(1, Math.min(12, Math.floor(vipLevel || 1)));
  if (safe >= 11) {
    // Grand sovereign galaxy fanfare (V11-12)
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093].forEach((f, i) => {
      playTone(f, 0.55 + i * 0.08, i % 2 === 0 ? 'triangle' : 'sine', 0.075, i * 0.06);
      playTone(f * 1.5, 0.28, 'sine', 0.024, i * 0.06 + 0.04);
    });
  } else if (safe >= 7) {
    // Radiant royal comet chime (V7-10)
    [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
      playTone(f, 0.48, 'triangle', 0.07, i * 0.07);
      playTone(f * 2, 0.2, 'sine', 0.02, i * 0.07 + 0.03);
    });
  } else if (safe >= 5) {
    // Amethyst silk shimmer (V5-6)
    [523.25, 659.25, 783.99, 987.77, 1318.51].forEach((f, i) => {
      playTone(f, 0.38, 'sine', 0.06, i * 0.065);
    });
  } else {
    // Crisp crystalline arrival chime (V1-4)
    [659.25, 880, 1174.66].forEach((f, i) => {
      playTone(f, 0.32, 'sine', 0.055, i * 0.065);
    });
  }
}


