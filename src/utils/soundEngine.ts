import type { SoundPack } from '../shared/types';

class RealmsSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private pack: SoundPack = 'obsidian';
  private volume = 0.65;

  public setConfig(pack: SoundPack, volume?: number) {
    this.pack = pack;
    if (typeof volume === 'number' && !Number.isNaN(volume)) {
      this.volume = Math.max(0, Math.min(1, volume));
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
      }
    }
  }

  public getConfig(): { pack: SoundPack; volume: number } {
    return { pack: this.pack, volume: this.volume };
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.pack === 'silent' || this.volume <= 0.001) return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(opts: {
    freq: number;
    endFreq?: number;
    duration: number;
    delay?: number;
    gain: number;
    type?: OscillatorType;
    filterFreq?: number;
    overridePack?: SoundPack;
  }) {
    const activePack = opts.overridePack ?? this.pack;
    if (activePack === 'silent') return;

    const prevPack = this.pack;
    if (opts.overridePack) this.pack = opts.overridePack;
    const ctx = this.ensureContext();
    this.pack = prevPack;
    if (!ctx || !this.compressor) return;

    const now = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, now);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(opts.endFreq, now + opts.duration);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.filterFreq ?? 3600, now);
    filter.Q.setValueAtTime(1.2, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(Math.max(0.001, opts.gain), now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.compressor);

    osc.start(now);
    osc.stop(now + opts.duration + 0.03);
  }

  public playMessageReceive(overridePack?: SoundPack) {
    const p = overridePack ?? this.pack;
    if (p === 'silent') return;
    if (p === 'obsidian') {
      this.playTone({ freq: 659.25, duration: 0.16, gain: 0.15, type: 'sine', filterFreq: 4200, overridePack: p });
      this.playTone({ freq: 987.77, duration: 0.24, delay: 0.065, gain: 0.14, type: 'triangle', filterFreq: 3800, overridePack: p });
    } else if (p === 'aether') {
      this.playTone({ freq: 523.25, duration: 0.22, gain: 0.12, type: 'sine', filterFreq: 3000, overridePack: p });
      this.playTone({ freq: 783.99, duration: 0.26, delay: 0.07, gain: 0.11, type: 'sine', filterFreq: 3400, overridePack: p });
      this.playTone({ freq: 1174.66, duration: 0.32, delay: 0.14, gain: 0.08, type: 'sine', filterFreq: 3600, overridePack: p });
    } else {
      this.playTone({ freq: 587.33, duration: 0.09, gain: 0.13, type: 'triangle', filterFreq: 2400, overridePack: p });
      this.playTone({ freq: 880, duration: 0.11, delay: 0.045, gain: 0.1, type: 'sine', filterFreq: 2600, overridePack: p });
    }
  }

  public playMessageSend(overridePack?: SoundPack) {
    const p = overridePack ?? this.pack;
    if (p === 'silent') return;
    if (p === 'obsidian') {
      this.playTone({ freq: 440, endFreq: 660, duration: 0.09, gain: 0.09, type: 'sine', filterFreq: 2800, overridePack: p });
    } else if (p === 'aether') {
      this.playTone({ freq: 392, endFreq: 587.33, duration: 0.12, gain: 0.08, type: 'sine', filterFreq: 2500, overridePack: p });
    } else {
      this.playTone({ freq: 320, endFreq: 480, duration: 0.055, gain: 0.09, type: 'triangle', filterFreq: 1800, overridePack: p });
    }
  }

  public playFriendRequest(overridePack?: SoundPack) {
    const p = overridePack ?? this.pack;
    if (p === 'silent') return;
    const notes = p === 'aether' ? [440, 554.37, 659.25, 880] : [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      this.playTone({
        freq,
        duration: 0.24,
        delay: idx * 0.08,
        gain: 0.13,
        type: p === 'tactile' ? 'triangle' : 'sine',
        filterFreq: 3500,
        overridePack: p,
      });
    });
  }

  public playVoiceJoin(overridePack?: SoundPack) {
    const p = overridePack ?? this.pack;
    if (p === 'silent') return;
    this.playTone({ freq: 293.66, duration: 0.14, gain: 0.14, type: 'triangle', filterFreq: 2200, overridePack: p });
    this.playTone({ freq: 440, duration: 0.16, delay: 0.07, gain: 0.15, type: 'sine', filterFreq: 3000, overridePack: p });
    this.playTone({ freq: 587.33, duration: 0.26, delay: 0.14, gain: 0.14, type: 'sine', filterFreq: 3800, overridePack: p });
  }

  public playVoiceLeave(overridePack?: SoundPack) {
    const p = overridePack ?? this.pack;
    if (p === 'silent') return;
    this.playTone({ freq: 523.25, duration: 0.12, gain: 0.13, type: 'sine', filterFreq: 2800, overridePack: p });
    this.playTone({ freq: 392, duration: 0.14, delay: 0.065, gain: 0.13, type: 'sine', filterFreq: 2200, overridePack: p });
    this.playTone({ freq: 293.66, duration: 0.2, delay: 0.13, gain: 0.11, type: 'triangle', filterFreq: 1600, overridePack: p });
  }

  public playMute(muted: boolean, overridePack?: SoundPack) {
    const p = overridePack ?? this.pack;
    if (p === 'silent') return;
    if (muted) {
      this.playTone({ freq: 460, endFreq: 300, duration: 0.09, gain: 0.12, type: 'triangle', filterFreq: 2000, overridePack: p });
    } else {
      this.playTone({ freq: 320, endFreq: 510, duration: 0.09, gain: 0.12, type: 'sine', filterFreq: 2600, overridePack: p });
    }
  }

  public playDeafen(deafened: boolean, overridePack?: SoundPack) {
    const p = overridePack ?? this.pack;
    if (p === 'silent') return;
    if (deafened) {
      this.playTone({ freq: 480, duration: 0.07, gain: 0.11, type: 'triangle', filterFreq: 1900, overridePack: p });
      this.playTone({ freq: 260, duration: 0.11, delay: 0.06, gain: 0.12, type: 'triangle', filterFreq: 1500, overridePack: p });
    } else {
      this.playTone({ freq: 280, duration: 0.07, gain: 0.11, type: 'sine', filterFreq: 2200, overridePack: p });
      this.playTone({ freq: 520, duration: 0.12, delay: 0.06, gain: 0.12, type: 'sine', filterFreq: 3000, overridePack: p });
    }
  }

  public playUiTick() {
    if (this.pack === 'silent') return;
    this.playTone({ freq: 720, endFreq: 540, duration: 0.03, gain: 0.035, type: 'sine', filterFreq: 2000 });
  }
}

export const soundEngine = new RealmsSoundEngine();
