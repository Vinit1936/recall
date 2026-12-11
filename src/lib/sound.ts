'use client';

import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'recall_sound_muted';
const DEFAULT_VOLUME = 0.62;

export type SoundName =
  | 'success'
  | 'warning'
  | 'info'
  | 'error'
  | 'destructive'
  | 'select'
  | 'tap'
  | 'swoosh';

type OscStep = {
  type: OscillatorType;
  freqStart: number;
  freqEnd?: number;
  attack: number;
  decay: number;
  gain: number;
  delay?: number;
  filterType?: BiquadFilterType;
  filterFreq?: number;
};

const SOUNDS: Record<SoundName, { jitterCents: number; steps: OscStep[] }> = {
  success: {
    jitterCents: 5,
    steps: [
      { type: 'triangle', freqStart: 784, attack: 0.004, decay: 0.16, gain: 0.24 },
      { type: 'triangle', freqStart: 1175, attack: 0.004, decay: 0.22, gain: 0.2, delay: 0.075 },
    ],
  },
  warning: {
    jitterCents: 5,
    steps: [
      { type: 'triangle', freqStart: 622, attack: 0.003, decay: 0.14, gain: 0.22, filterType: 'lowpass', filterFreq: 2800 },
      { type: 'triangle', freqStart: 622, attack: 0.003, decay: 0.18, gain: 0.19, delay: 0.085, filterType: 'lowpass', filterFreq: 2800 },
    ],
  },
  info: {
    jitterCents: 4,
    steps: [
      { type: 'triangle', freqStart: 523, attack: 0.006, decay: 0.22, gain: 0.18 },
      { type: 'triangle', freqStart: 784, attack: 0.006, decay: 0.2, gain: 0.15, delay: 0.1 },
    ],
  },
  error: {
    jitterCents: 5,
    steps: [
      { type: 'triangle', freqStart: 300, attack: 0.003, decay: 0.13, gain: 0.26, filterType: 'lowpass', filterFreq: 1200 },
      { type: 'triangle', freqStart: 224, attack: 0.003, decay: 0.2, gain: 0.24, delay: 0.085, filterType: 'lowpass', filterFreq: 1000 },
    ],
  },
  destructive: {
    jitterCents: 10,
    steps: [
      { type: 'triangle', freqStart: 290, freqEnd: 165, attack: 0.002, decay: 0.13, gain: 0.26, filterType: 'lowpass', filterFreq: 1300 },
    ],
  },
  select: {
    jitterCents: 18,
    steps: [
      { type: 'triangle', freqStart: 900, freqEnd: 780, attack: 0.001, decay: 0.055, gain: 0.24 },
    ],
  },
  tap: {
    jitterCents: 20,
    steps: [
      { type: 'sine', freqStart: 1250, freqEnd: 960, attack: 0.001, decay: 0.025, gain: 0.16 },
    ],
  },
  swoosh: {
    jitterCents: 10,
    steps: [
      { type: 'sine', freqStart: 320, freqEnd: 1600, attack: 0.006, decay: 0.11, gain: 0.14 },
    ],
  },
};

let audioCtx: AudioContext | null = null;
let unlockBound = false;
const listeners = new Set<() => void>();

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

export function bindAudioUnlock() {
  if (typeof window === 'undefined' || unlockBound) return;
  unlockBound = true;
  const unlock = () => {
    const ctx = ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true, capture: true });
  window.addEventListener('keydown', unlock, { passive: true, capture: true });
}

export function isSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
  } catch {}
  for (const fn of listeners) fn();
  if (!muted) {
    playSound('swoosh', { force: true });
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) onChange();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function useSoundMuted(): boolean {
  return useSyncExternalStore(subscribe, isSoundMuted, () => false);
}

function scheduleSound(ctx: AudioContext, name: SoundName) {
  const spec = SOUNDS[name];
  if (!spec) return;

  const now = ctx.currentTime;
  const detuneCents = (Math.random() * 2 - 1) * spec.jitterCents;
  const velScale = DEFAULT_VOLUME * (0.92 + Math.random() * 0.08);

  for (const step of spec.steps) {
    const startAt = now + (step.delay ?? 0);
    const stopAt = startAt + step.attack + step.decay + 0.02;

    const osc = ctx.createOscillator();
    osc.type = step.type;
    osc.detune.setValueAtTime(detuneCents, startAt);
    osc.frequency.setValueAtTime(step.freqStart, startAt);
    if (step.freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, step.freqEnd), startAt + step.decay);
    }

    const gainNode = ctx.createGain();
    const peakGain = Math.max(0.0001, step.gain * velScale);
    gainNode.gain.setValueAtTime(0.0001, startAt);
    gainNode.gain.linearRampToValueAtTime(peakGain, startAt + Math.max(0.001, step.attack));
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startAt + step.attack + step.decay);

    if (step.filterType && step.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = step.filterType;
      filter.frequency.setValueAtTime(step.filterFreq, startAt);
      osc.connect(filter);
      filter.connect(gainNode);
    } else {
      osc.connect(gainNode);
    }

    gainNode.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(stopAt);
  }
}

export function playSound(name: SoundName, options?: { force?: boolean }) {
  if (typeof window === 'undefined') return;
  if (!options?.force && isSoundMuted()) return;

  const ctx = ensureAudioContext();
  if (!ctx) return;

  if (ctx.state === 'running') {
    scheduleSound(ctx, name);
  } else if (ctx.state === 'suspended') {
    ctx.resume().then(() => {
      if (ctx.state === 'running') {
        scheduleSound(ctx, name);
      }
    }).catch(() => {});
  }
}
