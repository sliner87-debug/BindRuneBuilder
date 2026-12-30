import type { GematriaReport } from './gematria';

export interface SolfeggioTone {
  root: number;
  freqHz: number;
  syllable: string;
  label: string;
  digitRoot: number;
  quality: string;
  correspondence: string;
}

export const SOLFEGGIO_SCALE: SolfeggioTone[] = [
  {
    root: 1,
    freqHz: 174,
    syllable: 'Sub-Ut',
    label: '174 Hz',
    digitRoot: 3,
    quality: 'Foundation & Grounding',
    correspondence: 'Anchors the primal stave, steadying physical presence and intention.',
  },
  {
    root: 2,
    freqHz: 285,
    syllable: 'Sub-Re',
    label: '285 Hz',
    digitRoot: 6,
    quality: 'Polarity & Restoration',
    correspondence: 'Harmonizes dual forces and restores intact energetic boundaries.',
  },
  {
    root: 3,
    freqHz: 396,
    syllable: 'Ut',
    label: '396 Hz',
    digitRoot: 9,
    quality: 'Release & Catalyst',
    correspondence: 'Clears hesitation and turns triadic momentum into decisive action.',
  },
  {
    root: 4,
    freqHz: 417,
    syllable: 'Re',
    label: '417 Hz',
    digitRoot: 3,
    quality: 'Order & Transmutation',
    correspondence: 'Reshapes stagnant structure into durable fourfold alignment.',
  },
  {
    root: 5,
    freqHz: 528,
    syllable: 'Mi',
    label: '528 Hz',
    digitRoot: 6,
    quality: 'Renewal & Kinetic Flow',
    correspondence: 'Supports active progression, vitality, and coherent transformation.',
  },
  {
    root: 6,
    freqHz: 639,
    syllable: 'Fa',
    label: '639 Hz',
    digitRoot: 9,
    quality: 'Craft & Relational Balance',
    correspondence: 'Unites creative illumination with reciprocal alliance and warmth.',
  },
  {
    root: 7,
    freqHz: 741,
    syllable: 'Sol',
    label: '741 Hz',
    digitRoot: 3,
    quality: 'Discernment & Clarity',
    correspondence: 'Sharpens inward insight, truth-telling, and clean pattern recognition.',
  },
  {
    root: 8,
    freqHz: 852,
    syllable: 'La',
    label: '852 Hz',
    digitRoot: 6,
    quality: 'Octadic Perception',
    correspondence: 'Resonates with one full eight-rune Ætt of stabilized fellowship.',
  },
  {
    root: 9,
    freqHz: 963,
    syllable: 'Si',
    label: '963 Hz',
    digitRoot: 9,
    quality: 'Ninefold Illumination',
    correspondence: 'Echoes the Nine Worlds: distilled wisdom and serene synthesis.',
  },
];

export type SolfeggioProfile = 'pure' | 'harmonic' | 'pulse';

export interface SolfeggioMatch {
  primaryTone: SolfeggioTone;
  masterPulseHz: number | null;
  masterNote: string | null;
  merkstaveTone: SolfeggioTone | null;
}

export function getSolfeggioToneForRoot(root: number): SolfeggioTone {
  const clamped = Math.max(1, Math.min(9, Math.round(root) || 1));
  return SOLFEGGIO_SCALE.find((t) => t.root === clamped) ?? SOLFEGGIO_SCALE[0];
}

export function getSolfeggioMatch(report: GematriaReport): SolfeggioMatch {
  const primaryTone = getSolfeggioToneForRoot(report.reduction.root || 1);
  const master = report.reduction.masterNumber;
  const masterPulseHz = master === 11 ? 5.5 : master === 22 ? 7.33 : master === 33 ? 11 : null;
  const masterNote =
    master !== null
      ? `Master ${master} harmonic cadence (${masterPulseHz} Hz shimmer)`
      : null;

  const merkstaveTone =
    report.comparison.hasMerkstave && report.comparison.merkstaveReduction
      ? getSolfeggioToneForRoot(report.comparison.merkstaveReduction.root || 1)
      : null;

  return {
    primaryTone,
    masterPulseHz,
    masterNote,
    merkstaveTone,
  };
}

export interface ResonancePlayOptions {
  freqHz: number;
  profile: SolfeggioProfile;
  volume: number; // 0..1
  masterPulseHz?: number | null;
  counterFreqHz?: number | null;
}

/**
 * Clean Web Audio synthesizer for Solfeggio frequencies with click-free
 * exponential envelopes, optional warm fifth/octave harmonics, and live
 * AnalyserNode sampling for waveform visualization.
 */
export class SolfeggioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private nodes: AudioNode[] = [];
  private oscillators: OscillatorNode[] = [];
  private currentVolume = 0.35;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public start(options: ResonancePlayOptions): void {
    this.stopImmediate();
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    this.currentVolume = Math.max(0, Math.min(1, options.volume));

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(
      Math.max(0.001, this.currentVolume * 0.28),
      now + 0.18
    );

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.82;

    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    this.masterGain = masterGain;
    this.analyser = analyser;

    // 1. Primary Solfeggio Fundamental
    const fund = ctx.createOscillator();
    const fundGain = ctx.createGain();
    fund.type = 'sine';
    fund.frequency.setValueAtTime(options.freqHz, now);
    fundGain.gain.setValueAtTime(0.8, now);
    fund.connect(fundGain);
    fundGain.connect(masterGain);
    fund.start(now);
    this.oscillators.push(fund);
    this.nodes.push(fundGain);

    // 2. Profile layers
    if (options.profile === 'harmonic') {
      // Sub-octave grounding + gentle fifth shimmer
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(options.freqHz * 0.5, now);
      subGain.gain.setValueAtTime(0.28, now);
      sub.connect(subGain);
      subGain.connect(masterGain);
      sub.start(now);

      const fifth = ctx.createOscillator();
      const fifthGain = ctx.createGain();
      fifth.type = 'sine';
      fifth.frequency.setValueAtTime(options.freqHz * 1.5, now);
      fifthGain.gain.setValueAtTime(0.11, now);
      fifth.connect(fifthGain);
      fifthGain.connect(masterGain);
      fifth.start(now);

      this.oscillators.push(sub, fifth);
      this.nodes.push(subGain, fifthGain);
    } else if (options.profile === 'pulse') {
      // Slow breathing amplitude modulation + octave shimmer
      const pulseHz = options.masterPulseHz ?? 4.32;
      const lfo = ctx.createOscillator();
      const lfoDepth = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(pulseHz, now);
      lfoDepth.gain.setValueAtTime(0.18, now);
      lfo.connect(lfoDepth);
      lfoDepth.connect(fundGain.gain);
      lfo.start(now);

      const octave = ctx.createOscillator();
      const octaveGain = ctx.createGain();
      octave.type = 'sine';
      octave.frequency.setValueAtTime(options.freqHz * 2, now);
      octaveGain.gain.setValueAtTime(0.08, now);
      octave.connect(octaveGain);
      octaveGain.connect(masterGain);
      octave.start(now);

      this.oscillators.push(lfo, octave);
      this.nodes.push(lfoDepth, octaveGain);
    }

    // 3. Optional Merkstave Counter-Tone (octave below to keep it warm & subtle)
    if (options.counterFreqHz && options.counterFreqHz > 0) {
      const merkOsc = ctx.createOscillator();
      const merkGain = ctx.createGain();
      merkOsc.type = 'triangle';
      merkOsc.frequency.setValueAtTime(options.counterFreqHz * 0.5, now);
      merkGain.gain.setValueAtTime(0.16, now);
      merkOsc.connect(merkGain);
      merkGain.connect(masterGain);
      merkOsc.start(now);
      this.oscillators.push(merkOsc);
      this.nodes.push(merkGain);
    }
  }

  public setVolume(volume: number): void {
    this.currentVolume = Math.max(0, Math.min(1, volume));
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(
      Math.max(0.0001, this.currentVolume * 0.28),
      now,
      0.04
    );
  }

  public getTimeDomainData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteTimeDomainData(target);
    return true;
  }

  public stop(): void {
    if (!this.ctx || !this.masterGain) {
      this.stopImmediate();
      return;
    }
    const ctx = this.ctx;
    const masterGain = this.masterGain;
    const oldOscs = [...this.oscillators];
    const oldNodes = [...this.nodes];

    this.oscillators = [];
    this.nodes = [];
    this.masterGain = null;
    this.analyser = null;

    const now = ctx.currentTime;
    try {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    } catch {
      // Ignore gain scheduling errors on teardown
    }

    setTimeout(() => {
      for (const osc of oldOscs) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore
        }
      }
      for (const node of oldNodes) {
        try {
          node.disconnect();
        } catch {
          // Ignore
        }
      }
      try {
        masterGain.disconnect();
      } catch {
        // Ignore
      }
    }, 170);
  }

  private stopImmediate(): void {
    for (const osc of this.oscillators) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore
      }
    }
    for (const node of this.nodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore
      }
    }
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // Ignore
      }
    }
    this.oscillators = [];
    this.nodes = [];
    this.masterGain = null;
    this.analyser = null;
  }

  public dispose(): void {
    this.stopImmediate();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
