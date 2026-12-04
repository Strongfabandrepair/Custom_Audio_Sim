/**
 * Mutable, zero-allocation live telemetry bridge between the Web Audio engine
 * and Three.js useFrame loops (90Hz Quest 3 safe, zero React re-renders).
 */
export interface LiveAudioTelemetry {
  /** Normalized subwoofer cone excursion (-1..1 oscillating at sub frequency) */
  conePhase: number;
  /** Normalized sub-bass energy envelope (0..1) */
  bassEnergy: number;
  /** Mid-range energy (0..1) */
  midEnergy: number;
  /** Treble / high-frequency energy (0..1) */
  highEnergy: number;
  /** Instantaneous chassis/windshield flex intensity (0..1) */
  chassisFlex: number;
  /** Instantaneous simulated SPL in dB */
  liveSPL: number;
  /** Instantaneous simulated voltage (10.5..14.8V) */
  liveVoltage: number;
  /** 32-band FFT spectrum normalized 0..1 */
  bands: Float32Array;
  /** Whether audio synthesis or competition burp is actively pumping */
  active: boolean;
  /** Current dominant frequency in Hz */
  frequencyHz: number;
}

export const audioTelemetry: LiveAudioTelemetry = {
  conePhase: 0,
  bassEnergy: 0,
  midEnergy: 0,
  highEnergy: 0,
  chassisFlex: 0,
  liveSPL: 0,
  liveVoltage: 14.4,
  bands: new Float32Array(32),
  active: false,
  frequencyHz: 35,
};
