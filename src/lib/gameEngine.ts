import {
  EnclosureType,
  Equipment,
  InstalledEquipment,
  UserVehicle,
  Vehicle,
} from './supabase';
import { resolveCategoryName } from './catalog';

export interface SystemStats {
  totalPowerDraw: number;
  totalRMS: number;
  estimatedSPL: number;
  electricalEfficiency: number;
  availablePower: number;
  voltageStability: number;
  simulatedVoltage: number;
  resonantPeakHz: number;
  enclosureGainDb: number;
  deadeningBonusDb: number;
  dspBonusDb: number;
  hasLedKit: boolean;
  hasDeadening: boolean;
  totalWeightKg: number;
}

export interface FailureCheck {
  hasFailed: boolean;
  failureType?: 'electrical_overload' | 'voltage_drop' | 'structural_failure';
  description?: string;
  splAtFailure?: number;
}

export interface GlassBreakCheck {
  glassBroke: boolean;
  finalSPL: number;
}

export class GameEngine {
  static getEnclosureGain(enclosure: EnclosureType, frequencyHz: number, resonantHz: number): number {
    const dist = Math.abs(frequencyHz - resonantHz);
    if (enclosure === 'sealed') {
      // Tight, flat response across frequencies
      return Math.max(0.2, 1.4 - dist * 0.04);
    }
    if (enclosure === 'ported') {
      // Strong +3.2 dB peak around tuning frequency
      return Math.max(-0.5, 3.4 - dist * 0.14);
    }
    // 4th-order bandpass: massive +4.8 dB narrow competition burp peak!
    return Math.max(-1.2, 5.0 - dist * 0.24);
  }

  static calculateSPL(
    installedEquipment: Array<InstalledEquipment & { equipment: Equipment }>,
    vehicle: Vehicle,
    enclosure: EnclosureType = 'ported',
    testFrequencyHz?: number
  ): number {
    let baseSPL = 0;
    let totalRMS = 0;
    let subCount = 0;
    let deadeningBonus = 0;
    let dspBonus = 0;

    installedEquipment.forEach(({ equipment }) => {
      const cat = resolveCategoryName(equipment);
      if (equipment.spl_rating > 0) {
        baseSPL += equipment.spl_rating;
        subCount++;
      }
      totalRMS += equipment.rms_watts;
      if (cat === 'sound_deadening') {
        deadeningBonus = Math.min(3.2, deadeningBonus + Number(equipment.specs?.spl_gain_db ?? 1.5));
      }
      if (cat === 'head_unit') {
        dspBonus = Math.min(2.8, dspBonus + Number(equipment.specs?.spl_gain_db ?? 2.0));
      }
    });

    if (subCount === 0) return 0;

    const avgSPL = baseSPL / subCount;
    const powerBonus = totalRMS > 100 ? Math.log10(totalRMS / 100) * 3.4 : 0;
    const multiSubBonus = subCount > 1 ? Math.log2(subCount) * 2.4 : 0;
    const enclosureVolumeBonus = this.calculateEnclosureEffect(vehicle, subCount);

    const resonantHz = vehicle.resonant_freq_hz ?? 42;
    const freq = testFrequencyHz ?? resonantHz;
    const tuningGain = this.getEnclosureGain(enclosure, freq, resonantHz);

    return Number(
      Math.max(
        60,
        avgSPL + powerBonus + multiSubBonus + enclosureVolumeBonus + tuningGain + deadeningBonus + dspBonus
      ).toFixed(1)
    );
  }

  static calculateEnclosureEffect(vehicle: Vehicle, subCount: number): number {
    const trunkVolume = (vehicle.trunk_width * vehicle.trunk_height * vehicle.trunk_depth) / 1000;
    const idealVolume = subCount * 55;
    const volumeRatio = trunkVolume / idealVolume;

    if (volumeRatio > 0.8 && volumeRatio < 1.6) {
      return 2.2;
    } else if (volumeRatio > 0.5 && volumeRatio < 2.2) {
      return 1.1;
    }
    return 0;
  }

  static calculateSystemStats(
    installedEquipment: Array<InstalledEquipment & { equipment: Equipment }>,
    userVehicle: UserVehicle,
    vehicle: Vehicle,
    enclosure: EnclosureType = 'ported',
    testFrequencyHz?: number
  ): SystemStats {
    let totalPowerDraw = 0;
    let totalRMS = 0;
    let extraBatteryAh = 0;
    let capVoltageBoost = 0;
    let deadeningBonusDb = 0;
    let dspBonusDb = 0;
    let hasLedKit = false;
    let hasDeadening = false;
    let totalWeightKg = 0;

    installedEquipment.forEach(({ equipment }) => {
      const cat = resolveCategoryName(equipment);
      totalPowerDraw += equipment.power_draw_watts;
      totalRMS += equipment.rms_watts;
      totalWeightKg += equipment.weight_kg ?? 0;

      if (cat === 'battery') {
        extraBatteryAh += Number(equipment.specs?.reserve_ah ?? 60);
      }
      if (cat === 'capacitor') {
        capVoltageBoost += Number(equipment.specs?.voltage_boost ?? 0.5);
      }
      if (cat === 'sound_deadening') {
        hasDeadening = true;
        deadeningBonusDb = Math.min(3.2, deadeningBonusDb + Number(equipment.specs?.spl_gain_db ?? 1.5));
      }
      if (cat === 'head_unit') {
        dspBonusDb = Math.min(2.8, dspBonusDb + Number(equipment.specs?.spl_gain_db ?? 2.0));
      }
      if (cat === 'led_lighting') {
        hasLedKit = true;
      }
    });

    const effectiveBattery = userVehicle.battery_capacity + extraBatteryAh;
    const maxPowerAvailable = userVehicle.alternator_amps * 14.4 + effectiveBattery * 18;
    const electricalEfficiency =
      maxPowerAvailable > 0
        ? Math.max(0, Math.min(100, ((maxPowerAvailable - totalPowerDraw * 0.72) / maxPowerAvailable) * 100))
        : 0;

    const voltageStability =
      electricalEfficiency > 80
        ? 100
        : electricalEfficiency > 60
        ? 86
        : electricalEfficiency > 40
        ? 72
        : electricalEfficiency > 20
        ? 52
        : 30;

    const loadRatio = maxPowerAvailable > 0 ? totalPowerDraw / maxPowerAvailable : 1;
    const simulatedVoltage = Math.max(
      10.4,
      Math.min(14.8, 14.4 - Math.max(0, loadRatio - 0.35) * 3.1 + capVoltageBoost * 0.35)
    );

    const resonantPeakHz = vehicle.resonant_freq_hz ?? 42;
    const freq = testFrequencyHz ?? resonantPeakHz;
    const enclosureGainDb = this.getEnclosureGain(enclosure, freq, resonantPeakHz);
    const estimatedSPL = this.calculateSPL(installedEquipment, vehicle, enclosure, freq);

    return {
      totalPowerDraw,
      totalRMS,
      estimatedSPL,
      electricalEfficiency,
      availablePower: maxPowerAvailable,
      voltageStability,
      simulatedVoltage: Number(simulatedVoltage.toFixed(1)),
      resonantPeakHz,
      enclosureGainDb: Number(enclosureGainDb.toFixed(1)),
      deadeningBonusDb: Number(deadeningBonusDb.toFixed(1)),
      dspBonusDb: Number(dspBonusDb.toFixed(1)),
      hasLedKit,
      hasDeadening,
      totalWeightKg: Number(totalWeightKg.toFixed(1)),
    };
  }

  static generateAICompetitors(difficulty: number, count: number = 5): Array<{ name: string; spl: number }> {
    const names = [
      'Bass King',
      'Sound Master',
      'Thunder Rider',
      'Boom Boss',
      'SPL Pro',
      'Decibel Demon',
      'Sonic Warrior',
      'Audio Ace',
      'Bass Beast',
      'Woofer Wizard',
    ];

    const baseByDifficulty: Record<number, number> = {
      1: 88,
      2: 99,
      3: 107,
      4: 113,
      5: 117.5,
    };
    const baseSPL = baseByDifficulty[difficulty] ?? 85 + difficulty * 6;
    const variance = 2.2 + difficulty * 0.8;

    return names.slice(0, count).map((name) => ({
      name,
      spl: Number((baseSPL + Math.random() * variance * 2 - variance).toFixed(1)),
    }));
  }

  static checkCollision(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    existingEquipment: Array<InstalledEquipment & { equipment: Equipment }>
  ): boolean {
    return existingEquipment.some((installed) => {
      const { equipment, position_x, position_y, position_z } = installed;
      const overlapX = Math.abs(x - position_x) < (width + equipment.size_width) / 2 - 2;
      const overlapY = Math.abs(y - position_y) < (height + equipment.size_height) / 2 - 2;
      const overlapZ = Math.abs(z - position_z) < (depth + equipment.size_depth) / 2 - 2;
      return overlapX && overlapY && overlapZ;
    });
  }

  static checkBounds(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    vehicle: Vehicle
  ): boolean {
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    const halfDepth = depth / 2;

    return (
      x - halfWidth >= -2 &&
      x + halfWidth <= vehicle.trunk_width + 2 &&
      y - halfHeight >= -2 &&
      y + halfHeight <= vehicle.trunk_height + 2 &&
      z - halfDepth >= -2 &&
      z + halfDepth <= vehicle.trunk_depth + 2
    );
  }

  static findBestTrunkSlot(
    item: Equipment,
    vehicle: Vehicle,
    existing: Array<InstalledEquipment & { equipment: Equipment }>
  ): { x: number; y: number; z: number } {
    const step = 10;
    const halfW = item.size_width / 2;
    const halfD = item.size_depth / 2;
    const y = Math.min(vehicle.trunk_height - item.size_height / 2, item.size_height / 2 + 1);

    for (let z = halfD + 4; z <= vehicle.trunk_depth - halfD - 2; z += step) {
      for (let x = halfW + 4; x <= vehicle.trunk_width - halfW - 2; x += step) {
        if (!this.checkCollision(x, y, z, item.size_width, item.size_height, item.size_depth, existing)) {
          return { x: Math.round(x), y: Math.round(y), z: Math.round(z) };
        }
      }
    }

    // Fallback centered in trunk
    return {
      x: Math.round(vehicle.trunk_width / 2),
      y: Math.round(Math.max(4, item.size_height / 2)),
      z: Math.round(vehicle.trunk_depth / 2),
    };
  }

  static checkForFailure(systemStats: SystemStats, userVehicle: UserVehicle): FailureCheck {
    if (systemStats.totalPowerDraw > systemStats.availablePower * 1.45) {
      return {
        hasFailed: true,
        failureType: 'electrical_overload',
        description:
          'Catastrophic electrical overload! The alternator belt smoked and power rails arched under peak burp load.',
        splAtFailure: Number((systemStats.estimatedSPL * 0.78).toFixed(1)),
      };
    }

    if (systemStats.electricalEfficiency < 8) {
      return {
        hasFailed: true,
        failureType: 'voltage_drop',
        description: 'Severe voltage drop below 10.5V! Amplifiers entered thermal protect mode mid-burp.',
        splAtFailure: Number((systemStats.estimatedSPL * 0.65).toFixed(1)),
      };
    }

    if (systemStats.totalRMS > userVehicle.battery_capacity * 95 && systemStats.simulatedVoltage < 11.2) {
      return {
        hasFailed: true,
        failureType: 'structural_failure',
        description: 'Extreme transient current draw overwhelmed battery reserve — fuse block tripped!',
        splAtFailure: Number((systemStats.estimatedSPL * 0.82).toFixed(1)),
      };
    }

    return { hasFailed: false };
  }

  static checkGlassBreak(spl: number, systemStats: SystemStats): GlassBreakCheck {
    const glassBreakThreshold = 114.5;
    const hasMaxPower = systemStats.totalRMS >= 4500 && systemStats.electricalEfficiency > 45;
    const glassBroke = spl >= glassBreakThreshold && hasMaxPower;

    return {
      glassBroke,
      finalSPL: spl,
    };
  }
}
