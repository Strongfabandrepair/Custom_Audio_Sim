import {
  DEFAULT_ACHIEVEMENTS,
  DEFAULT_CATEGORIES,
  DEFAULT_COMPETITION_CATEGORIES,
  DEFAULT_EQUIPMENT,
  DEFAULT_VEHICLES,
} from './catalog';
import {
  Achievement,
  CompetitionCategory,
  CompetitionResult,
  EnclosureType,
  Equipment,
  EquipmentCategory,
  InstalledEquipmentWithDetails,
  UserProfile,
  UserVehicle,
  Vehicle,
} from './supabase';

const STORAGE_KEY = 'bass_master_xr_career_v1';

export interface LocalCareerState {
  profile: UserProfile;
  userVehicles: UserVehicle[];
  installedEquipment: InstalledEquipmentWithDetails[];
  competitionResults: CompetitionResult[];
  unlockedAchievementKeys: string[];
  paintByVehicle: Record<string, string>;
  enclosureByVehicle: Record<string, EnclosureType>;
  ledColor: string;
  failuresCount: number;
}

function createInitialCareerState(): LocalCareerState {
  const now = new Date().toISOString();
  const starterVehicle = DEFAULT_VEHICLES[0];
  const userVehicleId = 'uv-starter-1';

  // Give the player a realistic starter audio setup right away so the 3D trunk,
  // subwoofer cone excursion, amplifier LEDs, and spatial bass demo are alive on first load!
  const starterSub = DEFAULT_EQUIPMENT.find((e) => e.id === 'eq-sub-12-street')!;
  const starterAmp = DEFAULT_EQUIPMENT.find((e) => e.id === 'eq-amp-1500d')!;
  const starterLed = DEFAULT_EQUIPMENT.find((e) => e.id === 'eq-led-spectrum')!;

  return {
    profile: {
      id: 'local-competitor',
      username: 'BassMaster',
      cash: 6500,
      total_earnings: 0,
      competition_wins: 0,
      created_at: now,
    },
    userVehicles: [
      {
        id: userVehicleId,
        user_id: 'local-competitor',
        vehicle_id: starterVehicle.id,
        is_active: true,
        alternator_amps: starterVehicle.stock_alternator_amps,
        battery_capacity: starterVehicle.stock_battery_capacity,
        purchased_at: now,
      },
    ],
    installedEquipment: [
      {
        id: 'inst-starter-sub',
        user_vehicle_id: userVehicleId,
        equipment_id: starterSub.id,
        position_x: 34,
        position_y: 20,
        position_z: 36,
        rotation: 0,
        installed_at: now,
        equipment: starterSub,
      },
      {
        id: 'inst-starter-amp',
        user_vehicle_id: userVehicleId,
        equipment_id: starterAmp.id,
        position_x: 84,
        position_y: 5,
        position_z: 36,
        rotation: 0,
        installed_at: now,
        equipment: starterAmp,
      },
      {
        id: 'inst-starter-led',
        user_vehicle_id: userVehicleId,
        equipment_id: starterLed.id,
        position_x: 58,
        position_y: 3,
        position_z: 76,
        rotation: 0,
        installed_at: now,
        equipment: starterLed,
      },
    ],
    competitionResults: [],
    unlockedAchievementKeys: [],
    paintByVehicle: {
      [starterVehicle.id]: 'midnight_cobalt',
    },
    enclosureByVehicle: {
      [userVehicleId]: 'ported',
    },
    ledColor: '#00f0ff',
    failuresCount: 0,
  };
}

export const DataService = {
  loadCareer(): LocalCareerState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LocalCareerState;
        if (parsed?.profile && Array.isArray(parsed?.userVehicles) && parsed.userVehicles.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh career
    }
    const fresh = createInitialCareerState();
    this.saveCareer(fresh);
    return fresh;
  },

  saveCareer(state: LocalCareerState): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues in private browsing
    }
  },

  resetCareer(): LocalCareerState {
    const fresh = createInitialCareerState();
    this.saveCareer(fresh);
    return fresh;
  },

  getVehicles(): Vehicle[] {
    return DEFAULT_VEHICLES;
  },

  getCategories(): EquipmentCategory[] {
    return DEFAULT_CATEGORIES;
  },

  getEquipment(): Equipment[] {
    return DEFAULT_EQUIPMENT;
  },

  getCompetitionCategories(): CompetitionCategory[] {
    return DEFAULT_COMPETITION_CATEGORIES;
  },

  getAchievements(): Achievement[] {
    return DEFAULT_ACHIEVEMENTS;
  },
};
