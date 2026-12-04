import * as THREE from 'three';
import { DemoTrackId } from '../lib/supabase';
import { audioTelemetry } from './audioTelemetry';

export type SfxName =
  | 'trunk'
  | 'door'
  | 'install'
  | 'beep'
  | 'go'
  | 'crowd'
  | 'shatter'
  | 'overload'
  | 'win';

interface BurpState {
  active: boolean;
  elapsed: number;
  durationSec: number;
  targetSPL: number;
  freqHz: number;
  willFail: boolean;
  willShatter: boolean;
  failedTriggered: boolean;
}

const TRACK_BASE_HZ: Record<DemoTrackId, number[]> = {
  slow_low_32: [32, 32, 29, 35, 32, 28, 34, 30],
  comp_burp_42: [42, 42, 42, 42],
  trap_808: [36, 0, 36, 41, 32, 0, 44, 36, 36, 0, 39, 32, 29, 0, 36, 41],
  sine_sweep: [25],
};

function makeWarmSaturationCurve(amount = 28): Float32Array {
  const samples = 1024;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export class SpatialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private subBusGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private trunkPanner: PannerNode | null = null;
  private analyser: AnalyserNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private shaper: WaveShaperNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous voice nodes
  private subOsc: OscillatorNode | null = null;
  private harmonicOsc: OscillatorNode | null = null;
  private subVoiceGain: GainNode | null = null;
  private harmonicGain: GainNode | null = null;

  // Trunk rattle mechanical buzz layer
  private rattleSource: AudioBufferSourceNode | null = null;
  private rattleGain: GainNode | null = null;

  // Competition burp voice nodes
  private burpOsc: OscillatorNode | null = null;
  private burpSubOsc: OscillatorNode | null = null;
  private burpGain: GainNode | null = null;
  private burpCrowdSource: AudioBufferSourceNode | null = null;
  private burpCrowdGain: GainNode | null = null;

  // Pre-allocated analyser buffer (zero GC per frame)
  private fftData: Uint8Array = new Uint8Array(64);

  // Engine runtime state
  private demoPlaying = false;
  private activeTrack: DemoTrackId = 'slow_low_32';
  private testFrequencyHz = 42;
  private masterVolume = 0.72;
  private isMuted = false;

  // Procedural timing accumulators
  private phase = 0;
  private seqTime = 0;
  private lastStepIdx = -1;
  private currentFreqHz = 35;
  private synthEnvelope = 0;

  private burp: BurpState = {
    active: false,
    elapsed: 0,
    durationSec: 5.2,
    targetSPL: 105,
    freqHz: 42,
    willFail: false,
    willShatter: false,
    failedTriggered: false,
  };

  /**
   * Lazily constructs & resumes Web Audio graph. Safe to call on any user gesture;
   * never throws if Web Audio is blocked or unavailable.
   */
  public unlock(): boolean {
    try {
      if (typeof window === 'undefined') return false;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.buildAudioGraph(this.ctx);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.applyMasterVolume();
      return this.ctx.state === 'running';
    } catch {
      return false;
    }
  }

  private buildAudioGraph(ctx: AudioContext): void {
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.isMuted ? 0 : this.masterVolume;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.74;
    this.fftData = new Uint8Array(this.analyser.frequencyBinCount);

    // 3D HRTF Spatial Panner positioned at the vehicle trunk [0, 0.9, 1.8]
    this.trunkPanner = ctx.createPanner();
    this.trunkPanner.panningModel = 'HRTF';
    this.trunkPanner.distanceModel = 'inverse';
    this.trunkPanner.refDistance = 1.6;
    this.trunkPanner.maxDistance = 32;
    this.trunkPanner.rolloffFactor = 1.15;
    this.trunkPanner.coneInnerAngle = 210;
    this.trunkPanner.coneOuterAngle = 360;
    this.trunkPanner.coneOuterGain = 0.55;
    this.setPannerPosition(0, 0.9, 1.8);

    // Warm analog-style saturation & sub-bass shaping
    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = makeWarmSaturationCurve(22);
    this.shaper.oversample = '2x';

    this.lowpass = ctx.createBiquadFilter();
    this.lowpass.type = 'lowpass';
    this.lowpass.frequency.value = 260;
    this.lowpass.Q.value = 1.4;

    this.subBusGain = ctx.createGain();
    this.subBusGain.gain.value = 0.9;

    // Non-spatialized / crisp SFX bus (staging beeps, fanfare, crowd ambience)
    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.78;

    // Routing: subBus -> shaper -> lowpass -> trunkPanner -> analyser -> masterGain -> destination
    this.subBusGain.connect(this.shaper);
    this.shaper.connect(this.lowpass);
    this.lowpass.connect(this.trunkPanner);
    this.trunkPanner.connect(this.analyser);
    this.analyser.connect(this.masterGain);

    this.sfxGain.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Pre-generate 2 seconds of white noise buffer for rattle, crowd, shatter, pneumatic servo
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;

    this.initContinuousVoices(ctx);
  }

  private initContinuousVoices(ctx: AudioContext): void {
    if (!this.subBusGain || !this.trunkPanner || !this.noiseBuffer) return;

    // Primary sub-bass sine oscillator
    this.subOsc = ctx.createOscillator();
    this.subOsc.type = 'sine';
    this.subOsc.frequency.value = 35;

    this.subVoiceGain = ctx.createGain();
    this.subVoiceGain.gain.value = 0;

    // Warm harmonic triangle octave oscillator (makes bass audible on Quest 3 / laptop speakers too!)
    this.harmonicOsc = ctx.createOscillator();
    this.harmonicOsc.type = 'triangle';
    this.harmonicOsc.frequency.value = 70;

    this.harmonicGain = ctx.createGain();
    this.harmonicGain.gain.value = 0;

    this.subOsc.connect(this.subVoiceGain);
    this.subVoiceGain.connect(this.subBusGain);

    this.harmonicOsc.connect(this.harmonicGain);
    this.harmonicGain.connect(this.subBusGain);

    this.subOsc.start();
    this.harmonicOsc.start();

    // Trunk mechanical rattle layer (bandpass filtered noise routed straight into trunkPanner)
    this.rattleSource = ctx.createBufferSource();
    this.rattleSource.buffer = this.noiseBuffer;
    this.rattleSource.loop = true;

    const rattleBandpass = ctx.createBiquadFilter();
    rattleBandpass.type = 'bandpass';
    rattleBandpass.frequency.value = 190;
    rattleBandpass.Q.value = 4.2;

    this.rattleGain = ctx.createGain();
    this.rattleGain.gain.value = 0;

    this.rattleSource.connect(rattleBandpass);
    rattleBandpass.connect(this.rattleGain);
    this.rattleGain.connect(this.trunkPanner);
    this.rattleSource.start();
  }

  private setPannerPosition(x: number, y: number, z: number): void {
    if (!this.trunkPanner || !this.ctx) return;
    if (this.trunkPanner.positionX) {
      this.trunkPanner.positionX.setValueAtTime(x, this.ctx.currentTime);
      this.trunkPanner.positionY.setValueAtTime(y, this.ctx.currentTime);
      this.trunkPanner.positionZ.setValueAtTime(z, this.ctx.currentTime);
    } else {
      this.trunkPanner.setPosition(x, y, z);
    }
  }

  private applyMasterVolume(): void {
    if (!this.masterGain || !this.ctx) return;
    const target = this.isMuted ? 0 : Math.max(0, Math.min(1, this.masterVolume));
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }

  public syncDemoState(
    isPlaying: boolean,
    track: DemoTrackId,
    freqHz: number,
    volume: number,
    muted: boolean
  ): void {
    const startedNow = isPlaying && !this.demoPlaying;
    this.demoPlaying = isPlaying;
    this.activeTrack = track;
    this.testFrequencyHz = freqHz;
    this.masterVolume = volume;
    this.isMuted = muted;

    if (startedNow) {
      this.seqTime = 0;
      this.lastStepIdx = -1;
      this.unlock();
    }
    this.applyMasterVolume();

    if (!isPlaying && !this.burp.active && this.ctx && this.subVoiceGain && this.harmonicGain && this.rattleGain) {
      const now = this.ctx.currentTime;
      this.subVoiceGain.gain.setTargetAtTime(0, now, 0.06);
      this.harmonicGain.gain.setTargetAtTime(0, now, 0.06);
      this.rattleGain.gain.setTargetAtTime(0, now, 0.06);
    }
  }

  public setListenerPose(pos: THREE.Vector3, forward: THREE.Vector3, up: THREE.Vector3): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const listener = this.ctx.listener;
    const t = this.ctx.currentTime;

    try {
      if (listener.positionX && listener.forwardX && listener.upX) {
        listener.positionX.setValueAtTime(pos.x, t);
        listener.positionY.setValueAtTime(pos.y, t);
        listener.positionZ.setValueAtTime(pos.z, t);
        listener.forwardX.setValueAtTime(forward.x, t);
        listener.forwardY.setValueAtTime(forward.y, t);
        listener.forwardZ.setValueAtTime(forward.z, t);
        listener.upX.setValueAtTime(up.x, t);
        listener.upY.setValueAtTime(up.y, t);
        listener.upZ.setValueAtTime(up.z, t);
      } else if (typeof listener.setPosition === 'function') {
        listener.setPosition(pos.x, pos.y, pos.z);
        listener.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
      }
    } catch {
      // Non-fatal in edge browser states
    }
  }

  public startCompetitionBurp(
    targetSPL: number,
    freqHz: number,
    durationMs: number,
    willFail: boolean,
    willShatter: boolean
  ): void {
    this.stopCompetitionBurp();
    this.burp = {
      active: true,
      elapsed: 0,
      durationSec: Math.max(1.5, durationMs / 1000),
      targetSPL,
      freqHz: Math.max(25, Math.min(68, freqHz)),
      willFail,
      willShatter,
      failedTriggered: false,
    };

    this.unlock();
    if (!this.ctx || !this.subBusGain || !this.sfxGain || !this.noiseBuffer) return;

    const now = this.ctx.currentTime;

    // Silence demo synth during official competition burp
    if (this.subVoiceGain && this.harmonicGain) {
      this.subVoiceGain.gain.setTargetAtTime(0, now, 0.03);
      this.harmonicGain.gain.setTargetAtTime(0, now, 0.03);
    }

    // Resonant competition burp oscillators
    const burpOsc = this.ctx.createOscillator();
    burpOsc.type = 'sine';
    burpOsc.frequency.setValueAtTime(this.burp.freqHz * 0.94, now);
    burpOsc.frequency.exponentialRampToValueAtTime(this.burp.freqHz, now + 0.55);

    const burpSubOsc = this.ctx.createOscillator();
    burpSubOsc.type = 'sawtooth';
    burpSubOsc.frequency.setValueAtTime(this.burp.freqHz * 2, now);

    const burpHarmonicFilter = this.ctx.createBiquadFilter();
    burpHarmonicFilter.type = 'lowpass';
    burpHarmonicFilter.frequency.setValueAtTime(160, now);
    burpHarmonicFilter.frequency.linearRampToValueAtTime(360, now + this.burp.durationSec * 0.8);

    const burpHarmonicMix = this.ctx.createGain();
    burpHarmonicMix.gain.value = 0.24;

    const burpGain = this.ctx.createGain();
    burpGain.gain.setValueAtTime(0.001, now);
    burpGain.gain.linearRampToValueAtTime(0.62, now + 0.65);
    burpGain.gain.linearRampToValueAtTime(0.95, now + this.burp.durationSec * 0.85);

    burpOsc.connect(burpGain);
    burpSubOsc.connect(burpHarmonicFilter);
    burpHarmonicFilter.connect(burpHarmonicMix);
    burpHarmonicMix.connect(burpGain);
    burpGain.connect(this.subBusGain);

    burpOsc.start(now);
    burpSubOsc.start(now);

    this.burpOsc = burpOsc;
    this.burpSubOsc = burpSubOsc;
    this.burpGain = burpGain;

    // Swelling stadium crowd bed during burp
    const crowdSrc = this.ctx.createBufferSource();
    crowdSrc.buffer = this.noiseBuffer;
    crowdSrc.loop = true;

    const crowdFilter = this.ctx.createBiquadFilter();
    crowdFilter.type = 'bandpass';
    crowdFilter.frequency.setValueAtTime(650, now);
    crowdFilter.frequency.linearRampToValueAtTime(1150, now + this.burp.durationSec * 0.8);
    crowdFilter.Q.value = 1.1;

    const crowdGain = this.ctx.createGain();
    crowdGain.gain.setValueAtTime(0.01, now);
    crowdGain.gain.linearRampToValueAtTime(0.18, now + this.burp.durationSec * 0.78);

    crowdSrc.connect(crowdFilter);
    crowdFilter.connect(crowdGain);
    crowdGain.connect(this.sfxGain);
    crowdSrc.start(now);

    this.burpCrowdSource = crowdSrc;
    this.burpCrowdGain = crowdGain;
  }

  public stopCompetitionBurp(): void {
    this.burp.active = false;
    const ctx = this.ctx;
    if (!ctx) return;

    const now = ctx.currentTime;
    if (this.burpGain) {
      try {
        this.burpGain.gain.cancelScheduledValues(now);
        this.burpGain.gain.setTargetAtTime(0.0001, now, 0.05);
      } catch {
        // ignore
      }
    }
    if (this.burpCrowdGain) {
      try {
        this.burpCrowdGain.gain.cancelScheduledValues(now);
        this.burpCrowdGain.gain.setTargetAtTime(0.0001, now, 0.14);
      } catch {
        // ignore
      }
    }

    const oldOsc = this.burpOsc;
    const oldSubOsc = this.burpSubOsc;
    const oldCrowd = this.burpCrowdSource;
    this.burpOsc = null;
    this.burpSubOsc = null;
    this.burpGain = null;
    this.burpCrowdSource = null;
    this.burpCrowdGain = null;

    setTimeout(() => {
      try {
        oldOsc?.stop();
        oldOsc?.disconnect();
        oldSubOsc?.stop();
        oldSubOsc?.disconnect();
        oldCrowd?.stop();
        oldCrowd?.disconnect();
      } catch {
        // already stopped
      }
    }, 280);
  }

  public playSfx(name: SfxName): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || !this.trunkPanner || !this.noiseBuffer) return;
    if (this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const now = ctx.currentTime;

    switch (name) {
      case 'trunk': {
        // Hydraulic servo whoosh + latch click positioned at trunk
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(320, now);
        bp.frequency.exponentialRampToValueAtTime(980, now + 0.32);
        bp.Q.value = 2.0;

        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.001, now);
        ng.gain.linearRampToValueAtTime(0.18, now + 0.08);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

        noise.connect(bp);
        bp.connect(ng);
        ng.connect(this.trunkPanner);
        noise.start(now);
        noise.stop(now + 0.45);

        const servo = ctx.createOscillator();
        servo.type = 'triangle';
        servo.frequency.setValueAtTime(115, now);
        servo.frequency.exponentialRampToValueAtTime(215, now + 0.35);
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.001, now);
        sg.gain.linearRampToValueAtTime(0.12, now + 0.05);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        servo.connect(sg);
        sg.connect(this.trunkPanner);
        servo.start(now);
        servo.stop(now + 0.4);
        break;
      }

      case 'door': {
        // Crisp automotive latch click + deep cabinet thud
        const thud = ctx.createOscillator();
        thud.type = 'sine';
        thud.frequency.setValueAtTime(135, now);
        thud.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        const tg = ctx.createGain();
        tg.gain.setValueAtTime(0.28, now);
        tg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        thud.connect(tg);
        tg.connect(this.trunkPanner);
        thud.start(now);
        thud.stop(now + 0.18);

        const click = ctx.createOscillator();
        click.type = 'square';
        click.frequency.setValueAtTime(1450, now);
        click.frequency.exponentialRampToValueAtTime(600, now + 0.035);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.1, now);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        click.connect(cg);
        cg.connect(this.sfxGain);
        click.start(now);
        click.stop(now + 0.045);
        break;
      }

      case 'install': {
        // Impact wrench 3-pulse ratchet + bright confirmation chime
        for (let i = 0; i < 3; i++) {
          const t0 = now + i * 0.075;
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(460 + i * 95, t0);
          osc.frequency.exponentialRampToValueAtTime(180, t0 + 0.055);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.16, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.06);
          osc.connect(g);
          g.connect(this.sfxGain);
          osc.start(t0);
          osc.stop(t0 + 0.065);
        }
        const chime = ctx.createOscillator();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(784, now + 0.24);
        chime.frequency.setValueAtTime(1046.5, now + 0.32);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.001, now + 0.24);
        cg.gain.linearRampToValueAtTime(0.15, now + 0.26);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        chime.connect(cg);
        cg.connect(this.sfxGain);
        chime.start(now + 0.24);
        chime.stop(now + 0.58);
        break;
      }

      case 'beep': {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.22, now + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now);
        osc.stop(now + 0.16);
        break;
      }

      case 'go': {
        const freqs = [1318.5, 1760];
        freqs.forEach((f) => {
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, now);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, now);
          g.gain.linearRampToValueAtTime(0.22, now + 0.015);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
          osc.connect(g);
          g.connect(this.sfxGain!);
          osc.start(now);
          osc.stop(now + 0.36);
        });
        break;
      }

      case 'crowd': {
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        noise.loop = true;

        const bp1 = ctx.createBiquadFilter();
        bp1.type = 'bandpass';
        bp1.frequency.setValueAtTime(720, now);
        bp1.frequency.linearRampToValueAtTime(1250, now + 0.7);
        bp1.frequency.linearRampToValueAtTime(820, now + 2.0);
        bp1.Q.value = 1.3;

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.26, now + 0.45);
        g.gain.exponentialRampToValueAtTime(0.001, now + 2.1);

        noise.connect(bp1);
        bp1.connect(g);
        g.connect(this.sfxGain);
        noise.start(now);
        noise.stop(now + 2.15);
        break;
      }

      case 'shatter': {
        // Low-mid pressure pop + highpass burst + sparkling glass shard cascade
        const pop = ctx.createOscillator();
        pop.type = 'sine';
        pop.frequency.setValueAtTime(220, now);
        pop.frequency.exponentialRampToValueAtTime(48, now + 0.14);
        const pg = ctx.createGain();
        pg.gain.setValueAtTime(0.45, now);
        pg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        pop.connect(pg);
        pg.connect(this.sfxGain);
        pop.start(now);
        pop.stop(now + 0.18);

        const crash = ctx.createBufferSource();
        crash.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(2600, now);
        const cg = ctx.createGain();
        cg.gain.setValueAtTime(0.42, now);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        crash.connect(hp);
        hp.connect(cg);
        cg.connect(this.sfxGain);
        crash.start(now);
        crash.stop(now + 0.68);

        // Staggered glass crystal pings
        const shardFreqs = [3420, 4880, 2910, 5620, 4190, 6240, 3180, 5110];
        shardFreqs.forEach((f, idx) => {
          const t0 = now + 0.02 + idx * 0.045;
          const ping = ctx.createOscillator();
          ping.type = 'sine';
          ping.frequency.setValueAtTime(f, t0);
          ping.frequency.exponentialRampToValueAtTime(f * 0.86, t0 + 0.16);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.12, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
          ping.connect(g);
          g.connect(this.sfxGain!);
          ping.start(t0);
          ping.stop(t0 + 0.2);
        });
        break;
      }

      case 'overload': {
        // Electric arc 120Hz sawtooth + high-voltage crackle + power-down whine
        const arc = ctx.createOscillator();
        arc.type = 'sawtooth';
        arc.frequency.setValueAtTime(120, now);
        arc.frequency.linearRampToValueAtTime(55, now + 0.75);
        const ag = ctx.createGain();
        ag.gain.setValueAtTime(0.32, now);
        ag.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
        arc.connect(ag);
        ag.connect(this.sfxGain);
        arc.start(now);
        arc.stop(now + 0.82);

        const zap = ctx.createBufferSource();
        zap.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(3400, now);
        bp.Q.value = 3.2;
        const zg = ctx.createGain();
        zg.gain.setValueAtTime(0.3, now);
        zg.gain.setValueAtTime(0.04, now + 0.08);
        zg.gain.setValueAtTime(0.28, now + 0.14);
        zg.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        zap.connect(bp);
        bp.connect(zg);
        zg.connect(this.sfxGain);
        zap.start(now);
        zap.stop(now + 0.58);
        break;
      }

      case 'win': {
        // Triumphant brassy synth fanfare chord (C5 - E5 - G5 - C6)
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          const t0 = now + idx * 0.09;
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, t0);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(0.2, t0 + 0.03);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.85);
          osc.connect(g);
          g.connect(this.sfxGain!);
          osc.start(t0);
          osc.stop(t0 + 0.9);
        });
        break;
      }
    }
  }

  private triggerTrapKick(freq: number): void {
    if (!this.ctx || !this.subBusGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Punchy 808 pitch-drop transient
    const kick = this.ctx.createOscillator();
    kick.type = 'sine';
    kick.frequency.setValueAtTime(118, now);
    kick.frequency.exponentialRampToValueAtTime(Math.max(28, freq), now + 0.085);

    const kg = this.ctx.createGain();
    kg.gain.setValueAtTime(0.32, now);
    kg.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    kick.connect(kg);
    kg.connect(this.subBusGain);
    kick.start(now);
    kick.stop(now + 0.21);

    // Subtle hi-hat tick
    const hat = this.ctx.createBufferSource();
    hat.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    const hg = this.ctx.createGain();
    hg.gain.setValueAtTime(0.06, now);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    hat.connect(hp);
    hp.connect(hg);
    hg.connect(this.sfxGain!);
    hat.start(now);
    hat.stop(now + 0.05);
  }

  /**
   * Advances procedural bass sequencing, updates trunk rattle, reads live FFT,
   * and populates zero-GC `audioTelemetry` every animation frame.
   */
  public tick(
    delta: number,
    estimatedSPL: number,
    simulatedVoltage: number,
    isCompBurp: boolean
  ): void {
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const splIntensity = Math.max(0.12, Math.min(1, (estimatedSPL - 65) / 55));

    const burpActive = isCompBurp || this.burp.active;
    const isPumping = burpActive || this.demoPlaying;

    if (burpActive) {
      this.burp.elapsed += dt;
      const progress = Math.min(1, this.burp.elapsed / Math.max(0.5, this.burp.durationSec));
      this.currentFreqHz = this.burp.freqHz;

      // Failure sag after 65%
      if (this.burp.willFail && progress >= 0.65) {
        if (!this.burp.failedTriggered) {
          this.burp.failedTriggered = true;
          if (this.ctx && this.burpGain && this.burpOsc) {
            const now = this.ctx.currentTime;
            this.burpGain.gain.cancelScheduledValues(now);
            this.burpGain.gain.setTargetAtTime(0.08, now, 0.08);
            this.burpOsc.frequency.setTargetAtTime(this.burp.freqHz * 0.65, now, 0.12);
          }
        }
        this.synthEnvelope = Math.max(0.05, 0.25 * (1 - (progress - 0.65) * 2.5));
      } else {
        // Dramatic SPL build curve during burp
        const ramp = Math.pow(progress, 0.55);
        const pulse = 0.92 + 0.08 * Math.sin(this.burp.elapsed * 24);
        this.synthEnvelope = Math.min(1, ramp * pulse);
      }
    } else if (this.demoPlaying) {
      this.seqTime += dt;
      this.updateDemoSequencer(splIntensity);
    } else {
      this.synthEnvelope = Math.max(0, this.synthEnvelope - dt * 5.0);
    }

    // Drive mechanical trunk rattle when pumping above 100 dB
    if (this.ctx && this.rattleGain && this.ctx.state === 'running') {
      const rattleAmt =
        isPumping && estimatedSPL > 100
          ? Math.min(0.24, ((estimatedSPL - 100) / 20) * 0.22 * this.synthEnvelope)
          : 0;
      this.rattleGain.gain.setTargetAtTime(rattleAmt, this.ctx.currentTime, 0.05);
    }

    // Advance sub-bass oscillator phase (slowed visually slightly if needed, accurate sub cycle)
    const visualHz = Math.max(18, Math.min(68, this.currentFreqHz));
    this.phase = (this.phase + dt * visualHz) % 1000;

    // Read real FFT data if AudioContext is running & unmuted; otherwise derive mathematically
    let bassEnergy = 0;
    let midEnergy = 0;
    let highEnergy = 0;

    const canReadLiveFFT =
      Boolean(this.ctx && this.analyser && this.ctx.state === 'running' && !this.isMuted && isPumping);

    if (canReadLiveFFT && this.analyser) {
      this.analyser.getByteFrequencyData(this.fftData);
      const binCount = this.fftData.length;
      const bands = audioTelemetry.bands;

      for (let i = 0; i < 32; i++) {
        const srcIdx = Math.min(binCount - 1, Math.floor((i / 32) * binCount));
        const fftVal = this.fftData[srcIdx] / 255;
        // Blend subtle mathematical sub energy in lowest bins for ultra-responsive Quest visuals
        const mathFloor =
          i < 6 ? this.synthEnvelope * splIntensity * (1 - i * 0.12) * 0.65 : 0;
        const val = Math.min(1, Math.max(fftVal, mathFloor));
        bands[i] = bands[i] * 0.35 + val * 0.65;
      }

      bassEnergy = (bands[0] + bands[1] + bands[2] + bands[3] + bands[4]) / 5;
      midEnergy = (bands[6] + bands[8] + bands[10] + bands[12] + bands[14]) / 5;
      highEnergy = (bands[18] + bands[21] + bands[24] + bands[27] + bands[30]) / 5;
    } else if (isPumping) {
      // Mathematical fallback guarantees full visual excursion & haptics even when muted or before audio unlock!
      const env = this.synthEnvelope * splIntensity;
      const bands = audioTelemetry.bands;
      const freqBinCenter = Math.max(1, Math.min(7, ((this.currentFreqHz - 24) / 42) * 6 + 1));

      for (let i = 0; i < 32; i++) {
        const dist = Math.abs(i - freqBinCenter);
        const primary = Math.exp(-(dist * dist) / 4.2) * env;
        const harmonic =
          Math.exp(-Math.pow(i - freqBinCenter * 2.1, 2) / 9) * env * 0.42;
        const ripple =
          i > 12 ? (0.5 + 0.5 * Math.sin(this.seqTime * 11 + i * 0.9)) * env * 0.18 : 0;
        const target = Math.min(1, primary + harmonic + ripple);
        bands[i] = bands[i] * 0.4 + target * 0.6;
      }

      bassEnergy = Math.min(1, env * 0.96);
      midEnergy = Math.min(1, env * 0.42);
      highEnergy = Math.min(1, env * 0.22);
    } else {
      // Idle smooth decay
      const bands = audioTelemetry.bands;
      for (let i = 0; i < 32; i++) {
        bands[i] *= Math.max(0, 1 - dt * 8);
      }
      bassEnergy = audioTelemetry.bassEnergy * Math.max(0, 1 - dt * 8);
      midEnergy = audioTelemetry.midEnergy * Math.max(0, 1 - dt * 8);
      highEnergy = audioTelemetry.highEnergy * Math.max(0, 1 - dt * 8);
    }

    // Populate shared zero-GC telemetry singleton
    audioTelemetry.active = isPumping;
    audioTelemetry.frequencyHz = Math.round(this.currentFreqHz);
    audioTelemetry.bassEnergy = bassEnergy;
    audioTelemetry.midEnergy = midEnergy;
    audioTelemetry.highEnergy = highEnergy;
    audioTelemetry.conePhase = isPumping
      ? Math.sin(this.phase * Math.PI * 2) * Math.max(0.15, bassEnergy)
      : audioTelemetry.conePhase * Math.max(0, 1 - dt * 10);

    const flexRaw =
      isPumping && estimatedSPL > 85
        ? Math.min(1, ((estimatedSPL - 85) / 34) * bassEnergy * (burpActive ? 1.25 : 0.85))
        : 0;
    audioTelemetry.chassisFlex = audioTelemetry.chassisFlex * 0.6 + flexRaw * 0.4;

    const targetLiveSPL = isPumping
      ? Math.max(48, estimatedSPL * (0.68 + 0.32 * Math.min(1, bassEnergy * 1.15)))
      : 38;
    audioTelemetry.liveSPL =
      audioTelemetry.liveSPL * 0.72 + targetLiveSPL * 0.28;

    // Voltage sags dynamically on heavy bass hits
    const voltageDip = isPumping ? bassEnergy * Math.max(0.2, 14.4 - simulatedVoltage) : 0;
    const targetVoltage = Math.max(10.2, Math.min(14.8, 14.4 - voltageDip));
    audioTelemetry.liveVoltage =
      audioTelemetry.liveVoltage * 0.78 + targetVoltage * 0.22;
  }

  private updateDemoSequencer(splIntensity: number): void {
    const ctx = this.ctx;
    const now = ctx ? ctx.currentTime : 0;
    const audioReady = Boolean(ctx && ctx.state === 'running' && this.subOsc && this.harmonicOsc && this.subVoiceGain && this.harmonicGain);

    if (this.activeTrack === 'sine_sweep') {
      // Smooth continuous sweep 25Hz -> 65Hz -> 25Hz over 8s
      const cycle = (this.seqTime % 8) / 8;
      const tri = cycle < 0.5 ? cycle * 2 : 2 - cycle * 2;
      const hz = 25 + tri * 40;
      this.currentFreqHz = hz;
      this.synthEnvelope = 0.82;

      if (audioReady) {
        this.subOsc!.frequency.setTargetAtTime(hz, now, 0.03);
        this.harmonicOsc!.frequency.setTargetAtTime(hz * 2, now, 0.03);
        this.subVoiceGain!.gain.setTargetAtTime(0.68 * splIntensity, now, 0.05);
        this.harmonicGain!.gain.setTargetAtTime(0.18 * splIntensity, now, 0.05);
      }
      return;
    }

    if (this.activeTrack === 'comp_burp_42') {
      // Rhythmic high-pressure competition burp bursts locked to user's testFrequencyHz
      const beatCycle = this.seqTime % 2.2;
      const inBurst = beatCycle < 1.55;
      const hz = this.testFrequencyHz;
      this.currentFreqHz = hz;
      this.synthEnvelope = inBurst ? 0.92 + 0.08 * Math.sin(beatCycle * 18) : 0.08;

      if (audioReady) {
        this.subOsc!.frequency.setTargetAtTime(hz, now, 0.02);
        this.harmonicOsc!.frequency.setTargetAtTime(hz * 2, now, 0.02);
        this.subVoiceGain!.gain.setTargetAtTime(inBurst ? 0.78 * splIntensity : 0.02, now, 0.04);
        this.harmonicGain!.gain.setTargetAtTime(inBurst ? 0.26 * splIntensity : 0.01, now, 0.04);
      }
      return;
    }

    if (this.activeTrack === 'slow_low_32') {
      // Chopped & screwed deep sub-bass drops (step every 0.95s)
      const pattern = TRACK_BASE_HZ.slow_low_32;
      const stepDuration = 0.95;
      const stepIdx = Math.floor(this.seqTime / stepDuration);
      const stepLocal = (this.seqTime % stepDuration) / stepDuration;
      const baseHz = pattern[stepIdx % pattern.length];
      // Blend slightly with testFrequencyHz offset from 42
      const hz = Math.max(25, Math.min(55, baseHz + (this.testFrequencyHz - 42) * 0.25));
      this.currentFreqHz = hz;

      // Long heavy drop envelope with gentle breath at tail
      const env = stepLocal < 0.08 ? stepLocal / 0.08 : stepLocal < 0.82 ? 0.95 : (1 - stepLocal) / 0.18;
      this.synthEnvelope = Math.max(0.12, env);

      if (audioReady) {
        this.subOsc!.frequency.setTargetAtTime(hz, now, 0.035);
        this.harmonicOsc!.frequency.setTargetAtTime(hz * 2, now, 0.035);
        this.subVoiceGain!.gain.setTargetAtTime(0.75 * this.synthEnvelope * splIntensity, now, 0.04);
        this.harmonicGain!.gain.setTargetAtTime(0.22 * this.synthEnvelope * splIntensity, now, 0.04);
      }
      return;
    }

    // 'trap_808' — 140 BPM 16-step 808 sequencer
    const pattern = TRACK_BASE_HZ.trap_808;
    const stepDuration = 60 / 140 / 2; // 8th-note steps (~0.214s)
    const stepIdx = Math.floor(this.seqTime / stepDuration);
    const stepLocal = (this.seqTime % stepDuration) / stepDuration;
    const note = pattern[stepIdx % pattern.length];

    if (stepIdx !== this.lastStepIdx) {
      this.lastStepIdx = stepIdx;
      if (note > 0) {
        this.currentFreqHz = note;
        this.triggerTrapKick(note);
      }
    }

    if (note > 0) {
      const env = Math.max(0.15, 1 - stepLocal * 0.72);
      this.synthEnvelope = env;
      if (audioReady) {
        this.subOsc!.frequency.setTargetAtTime(note, now, 0.015);
        this.harmonicOsc!.frequency.setTargetAtTime(note * 2, now, 0.015);
        this.subVoiceGain!.gain.setTargetAtTime(0.72 * env * splIntensity, now, 0.025);
        this.harmonicGain!.gain.setTargetAtTime(0.24 * env * splIntensity, now, 0.025);
      }
    } else {
      this.synthEnvelope = Math.max(0.05, this.synthEnvelope * 0.85);
      if (audioReady) {
        this.subVoiceGain!.gain.setTargetAtTime(0.04, now, 0.04);
        this.harmonicGain!.gain.setTargetAtTime(0.01, now, 0.04);
      }
    }
  }
}

export const spatialAudio = new SpatialAudioEngine();
