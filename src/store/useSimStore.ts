import { create } from 'zustand';
import { DataService, LocalCareerState } from '../lib/dataService';
import { FailureCheck, GameEngine, SystemStats } from '../lib/gameEngine';
import {
  Achievement,
  CompetitionCategory,
  CompetitionResult,
  DemoTrackId,
  EnclosureType,
  Equipment,
  EquipmentCategory,
  InstalledEquipmentWithDetails,
  UserProfile,
  UserVehicle,
  Vehicle,
} from '../lib/supabase';

export type AppView = 'garage' | 'shop' | 'competition' | 'stats';
export type VenueMode = 'garage' | 'arena';
export type XRSessionModeState = 'none' | 'vr' | 'ar';
export type CameraPreset = 'overview' | 'trunk' | 'cabin' | 'front' | 'arena_judge' | 'arena_crowd';
export type CompetitionStage = 'idle' | 'staging' | 'countdown' | 'burp' | 'results';

export interface SimStoreState {
  // Catalog
  vehicles: Vehicle[];
  categories: EquipmentCategory[];
  equipmentCatalog: Equipment[];
  competitionCategories: CompetitionCategory[];
  achievements: Achievement[];

  // Career State
  profile: UserProfile;
  userVehicles: UserVehicle[];
  activeUserVehicle: UserVehicle;
  activeVehicle: Vehicle;
  installedEquipment: InstalledEquipmentWithDetails[];
  competitionResults: CompetitionResult[];
  unlockedAchievementKeys: string[];
  systemStats: SystemStats;
  failuresCount: number;

  // UI & Spatial View State
  currentView: AppView;
  venueMode: VenueMode;
  xrMode: XRSessionModeState;
  cameraPreset: CameraPreset;
  hudCollapsed: boolean;
  showQuestGuide: boolean;

  // Vehicle Interactive State
  trunkOpen: boolean;
  doorsOpen: boolean;
  paintId: string;
  enclosureType: EnclosureType;
  ledColor: string;
  selectedEquipmentId: string | null;
  recentlyInstalledId: string | null;

  // Audio & Demo State
  isPlayingAudio: boolean;
  activeTrack: DemoTrackId;
  testFrequencyHz: number;
  masterVolume: number;
  isMuted: boolean;

  // Competition State
  competitionStage: CompetitionStage;
  activeCompetition: CompetitionCategory | null;
  competitionCountdown: number;
  competitionProgress: number; // 0..1 during burp
  competitionGlassShattered: boolean;
  competitionFailure: FailureCheck | null;
  lastCompetitionResult: {
    categoryName: string;
    userSPL: number;
    rank: number;
    prizeWon: number;
    netEarnings: number;
    aiScores: Array<{ name: string; spl: number }>;
    glassShattered: boolean;
    failure: FailureCheck | null;
  } | null;
  toastAchievement: Achievement | null;
  toastMessage: string | null;

  // Actions
  setView: (view: AppView) => void;
  setVenueMode: (venue: VenueMode) => void;
  setXRMode: (mode: XRSessionModeState) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setHudCollapsed: (collapsed: boolean) => void;
  setShowQuestGuide: (show: boolean) => void;
  toggleTrunk: () => void;
  setTrunkOpen: (open: boolean) => void;
  toggleDoors: () => void;
  setPaintId: (paintId: string) => void;
  setEnclosureType: (type: EnclosureType) => void;
  setLedColor: (color: string) => void;
  selectEquipment: (id: string | null) => void;

  // Audio Controls
  toggleAudio: () => void;
  setAudioPlaying: (playing: boolean) => void;
  setActiveTrack: (track: DemoTrackId) => void;
  setTestFrequencyHz: (hz: number) => void;
  setMasterVolume: (vol: number) => void;
  toggleMute: () => void;

  // Gameplay Actions
  selectOrBuyVehicle: (vehicleId: string) => boolean;
  purchaseEquipment: (item: Equipment) => boolean;
  moveEquipment: (installedId: string, x: number, z: number) => boolean;
  nudgeEquipment: (installedId: string, dx: number, dz: number) => boolean;
  rotateEquipment: (installedId: string) => void;
  removeEquipment: (installedId: string) => void;
  upgradeAlternator: () => boolean;
  upgradeBattery: () => boolean;
  addSandboxFunds: (amount?: number) => void;
  resetCareer: () => void;

  // Competition Actions
  startCompetition: (category: CompetitionCategory) => boolean;
  setCompetitionStage: (stage: CompetitionStage) => void;
  setCompetitionCountdown: (count: number) => void;
  setCompetitionProgress: (progress: number) => void;
  triggerGlassShatter: () => void;
  completeCompetition: () => void;
  dismissCompetitionResults: () => void;
  clearToastAchievement: () => void;
  showToast: (msg: string) => void;
}

const initialCareer = DataService.loadCareer();
const allVehicles = DataService.getVehicles();
const initialUV = initialCareer.userVehicles.find((v) => v.is_active) ?? initialCareer.userVehicles[0];
const initialVehicle = allVehicles.find((v) => v.id === initialUV.vehicle_id) ?? allVehicles[0];
const initialInstalled = initialCareer.installedEquipment.filter((e) => e.user_vehicle_id === initialUV.id);
const initialEnclosure = initialCareer.enclosureByVehicle[initialUV.id] ?? 'ported';
const initialPaint = initialCareer.paintByVehicle[initialVehicle.id] ?? 'midnight_cobalt';
const initialStats = GameEngine.calculateSystemStats(
  initialInstalled,
  initialUV,
  initialVehicle,
  initialEnclosure,
  initialVehicle.resonant_freq_hz ?? 42
);

function persistFromState(s: SimStoreState, overrides?: Partial<LocalCareerState>) {
  const existing = DataService.loadCareer();
  const otherVehiclesEquipment = existing.installedEquipment.filter(
    (e) => e.user_vehicle_id !== s.activeUserVehicle.id
  );
  const next: LocalCareerState = {
    profile: overrides?.profile ?? s.profile,
    userVehicles: overrides?.userVehicles ?? s.userVehicles,
    installedEquipment: overrides?.installedEquipment ?? [...otherVehiclesEquipment, ...s.installedEquipment],
    competitionResults: overrides?.competitionResults ?? s.competitionResults,
    unlockedAchievementKeys: overrides?.unlockedAchievementKeys ?? s.unlockedAchievementKeys,
    paintByVehicle: {
      ...existing.paintByVehicle,
      [s.activeVehicle.id]: s.paintId,
      ...(overrides?.paintByVehicle ?? {}),
    },
    enclosureByVehicle: {
      ...existing.enclosureByVehicle,
      [s.activeUserVehicle.id]: s.enclosureType,
      ...(overrides?.enclosureByVehicle ?? {}),
    },
    ledColor: overrides?.ledColor ?? s.ledColor,
    failuresCount: overrides?.failuresCount ?? s.failuresCount,
  };
  DataService.saveCareer(next);
}

export const useSimStore = create<SimStoreState>((set, get) => ({
  vehicles: allVehicles,
  categories: DataService.getCategories(),
  equipmentCatalog: DataService.getEquipment(),
  competitionCategories: DataService.getCompetitionCategories(),
  achievements: DataService.getAchievements(),

  profile: initialCareer.profile,
  userVehicles: initialCareer.userVehicles,
  activeUserVehicle: initialUV,
  activeVehicle: initialVehicle,
  installedEquipment: initialInstalled,
  competitionResults: initialCareer.competitionResults,
  unlockedAchievementKeys: initialCareer.unlockedAchievementKeys,
  systemStats: initialStats,
  failuresCount: initialCareer.failuresCount,

  currentView: 'garage',
  venueMode: 'garage',
  xrMode: 'none',
  cameraPreset: 'overview',
  hudCollapsed: false,
  showQuestGuide: false,

  trunkOpen: true,
  doorsOpen: false,
  paintId: initialPaint,
  enclosureType: initialEnclosure,
  ledColor: initialCareer.ledColor || '#00f0ff',
  selectedEquipmentId: null,
  recentlyInstalledId: null,

  isPlayingAudio: false,
  activeTrack: 'slow_low_32',
  testFrequencyHz: initialVehicle.resonant_freq_hz ?? 42,
  masterVolume: 0.72,
  isMuted: false,

  competitionStage: 'idle',
  activeCompetition: null,
  competitionCountdown: 3,
  competitionProgress: 0,
  competitionGlassShattered: false,
  competitionFailure: null,
  lastCompetitionResult: null,
  toastAchievement: null,
  toastMessage: null,

  setView: (view) =>
    set((s) => ({
      currentView: view,
      venueMode: view === 'competition' ? 'arena' : 'garage',
      cameraPreset: view === 'competition' ? 'arena_judge' : s.cameraPreset === 'arena_judge' || s.cameraPreset === 'arena_crowd' ? 'overview' : s.cameraPreset,
      trunkOpen: view === 'garage' || view === 'shop' ? true : s.trunkOpen,
    })),

  setVenueMode: (venue) =>
    set({
      venueMode: venue,
      cameraPreset: venue === 'arena' ? 'arena_judge' : 'overview',
    }),

  setXRMode: (mode) => set({ xrMode: mode }),
  setCameraPreset: (preset) => set({ cameraPreset: preset }),
  setHudCollapsed: (collapsed) => set({ hudCollapsed: collapsed }),
  setShowQuestGuide: (show) => set({ showQuestGuide: show }),

  toggleTrunk: () => set((s) => ({ trunkOpen: !s.trunkOpen })),
  setTrunkOpen: (open) => set({ trunkOpen: open }),
  toggleDoors: () => set((s) => ({ doorsOpen: !s.doorsOpen })),

  setPaintId: (paintId) => {
    set({ paintId });
    persistFromState(get(), { paintByVehicle: { [get().activeVehicle.id]: paintId } });
  },

  setEnclosureType: (enclosureType) => {
    const s = get();
    const stats = GameEngine.calculateSystemStats(
      s.installedEquipment,
      s.activeUserVehicle,
      s.activeVehicle,
      enclosureType,
      s.testFrequencyHz
    );
    set({ enclosureType, systemStats: stats });
    persistFromState(get(), { enclosureByVehicle: { [s.activeUserVehicle.id]: enclosureType } });
  },

  setLedColor: (ledColor) => {
    set({ ledColor });
    persistFromState(get(), { ledColor });
  },

  selectEquipment: (id) => set({ selectedEquipmentId: id }),

  toggleAudio: () => set((s) => ({ isPlayingAudio: !s.isPlayingAudio })),
  setAudioPlaying: (playing) => set({ isPlayingAudio: playing }),
  setActiveTrack: (track) => set({ activeTrack: track }),

  setTestFrequencyHz: (hz) => {
    const clamped = Math.max(25, Math.min(65, Math.round(hz)));
    const s = get();
    const stats = GameEngine.calculateSystemStats(
      s.installedEquipment,
      s.activeUserVehicle,
      s.activeVehicle,
      s.enclosureType,
      clamped
    );
    set({ testFrequencyHz: clamped, systemStats: stats });
  },

  setMasterVolume: (vol) => set({ masterVolume: Math.max(0, Math.min(1, vol)) }),
  toggleMute: () => set((s) => ({ isMuted: !s.isMuted })),

  selectOrBuyVehicle: (vehicleId) => {
    const s = get();
    const targetVehicle = s.vehicles.find((v) => v.id === vehicleId);
    if (!targetVehicle) return false;

    const existingCareer = DataService.loadCareer();
    let targetUV = s.userVehicles.find((uv) => uv.vehicle_id === vehicleId);
    let nextProfile = s.profile;
    let nextUserVehicles = s.userVehicles;

    if (!targetUV) {
      if (s.profile.cash < targetVehicle.base_price) {
        s.showToast(`Need $${targetVehicle.base_price.toLocaleString()} to buy ${targetVehicle.name}`);
        return false;
      }
      targetUV = {
        id: `uv-${Date.now()}`,
        user_id: s.profile.id,
        vehicle_id: targetVehicle.id,
        is_active: true,
        alternator_amps: targetVehicle.stock_alternator_amps,
        battery_capacity: targetVehicle.stock_battery_capacity,
        purchased_at: new Date().toISOString(),
      };
      nextProfile = { ...s.profile, cash: s.profile.cash - targetVehicle.base_price };
      nextUserVehicles = s.userVehicles.map((uv) => ({ ...uv, is_active: false })).concat(targetUV);
    } else {
      nextUserVehicles = s.userVehicles.map((uv) => ({
        ...uv,
        is_active: uv.id === targetUV!.id,
      }));
      targetUV = { ...targetUV, is_active: true };
    }

    const eqForVehicle = existingCareer.installedEquipment.filter((e) => e.user_vehicle_id === targetUV!.id);
    const enc = existingCareer.enclosureByVehicle[targetUV.id] ?? 'ported';
    const paint = existingCareer.paintByVehicle[targetVehicle.id] ?? 'midnight_cobalt';
    const freq = targetVehicle.resonant_freq_hz ?? 42;
    const stats = GameEngine.calculateSystemStats(eqForVehicle, targetUV, targetVehicle, enc, freq);

    set({
      profile: nextProfile,
      userVehicles: nextUserVehicles,
      activeUserVehicle: targetUV,
      activeVehicle: targetVehicle,
      installedEquipment: eqForVehicle,
      enclosureType: enc,
      paintId: paint,
      testFrequencyHz: freq,
      systemStats: stats,
      selectedEquipmentId: null,
      competitionGlassShattered: false,
    });

    persistFromState(get(), {
      profile: nextProfile,
      userVehicles: nextUserVehicles,
      installedEquipment: [
        ...existingCareer.installedEquipment.filter((e) => e.user_vehicle_id !== targetUV!.id),
        ...eqForVehicle,
      ],
    });
    s.showToast(`Switched to ${targetVehicle.name}`);
    return true;
  },

  purchaseEquipment: (item) => {
    const s = get();
    if (s.profile.cash < item.price) {
      s.showToast('Not enough cash for this upgrade!');
      return false;
    }

    const slot = GameEngine.findBestTrunkSlot(item, s.activeVehicle, s.installedEquipment);
    const newItem: InstalledEquipmentWithDetails = {
      id: `inst-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      user_vehicle_id: s.activeUserVehicle.id,
      equipment_id: item.id,
      position_x: slot.x,
      position_y: slot.y,
      position_z: slot.z,
      rotation: 0,
      installed_at: new Date().toISOString(),
      equipment: item,
    };

    const nextInstalled = [...s.installedEquipment, newItem];
    const nextProfile = { ...s.profile, cash: s.profile.cash - item.price };
    const nextStats = GameEngine.calculateSystemStats(
      nextInstalled,
      s.activeUserVehicle,
      s.activeVehicle,
      s.enclosureType,
      s.testFrequencyHz
    );

    set({
      profile: nextProfile,
      installedEquipment: nextInstalled,
      systemStats: nextStats,
      selectedEquipmentId: newItem.id,
      recentlyInstalledId: newItem.id,
      trunkOpen: true,
    });

    persistFromState(get(), { profile: nextProfile });
    s.showToast(`Installed ${item.name} in trunk!`);
    setTimeout(() => {
      if (get().recentlyInstalledId === newItem.id) {
        set({ recentlyInstalledId: null });
      }
    }, 1800);
    return true;
  },

  moveEquipment: (installedId, x, z) => {
    const s = get();
    const target = s.installedEquipment.find((i) => i.id === installedId);
    if (!target) return false;

    const grid = 5;
    const snappedX = Math.round(x / grid) * grid;
    const snappedZ = Math.round(z / grid) * grid;
    const halfW = target.equipment.size_width / 2;
    const halfD = target.equipment.size_depth / 2;

    const clampedX = Math.max(halfW, Math.min(s.activeVehicle.trunk_width - halfW, snappedX));
    const clampedZ = Math.max(halfD, Math.min(s.activeVehicle.trunk_depth - halfD, snappedZ));

    const others = s.installedEquipment.filter((i) => i.id !== installedId);
    const collides = GameEngine.checkCollision(
      clampedX,
      target.position_y,
      clampedZ,
      target.equipment.size_width,
      target.equipment.size_height,
      target.equipment.size_depth,
      others
    );
    if (collides) return false;

    const nextInstalled = s.installedEquipment.map((i) =>
      i.id === installedId ? { ...i, position_x: Math.round(clampedX), position_z: Math.round(clampedZ) } : i
    );
    set({ installedEquipment: nextInstalled });
    persistFromState(get());
    return true;
  },

  nudgeEquipment: (installedId, dx, dz) => {
    const target = get().installedEquipment.find((i) => i.id === installedId);
    if (!target) return false;
    return get().moveEquipment(installedId, target.position_x + dx, target.position_z + dz);
  },

  rotateEquipment: (installedId) => {
    const s = get();
    const nextInstalled = s.installedEquipment.map((i) =>
      i.id === installedId ? { ...i, rotation: (i.rotation + 90) % 360 } : i
    );
    set({ installedEquipment: nextInstalled });
    persistFromState(get());
  },

  removeEquipment: (installedId) => {
    const s = get();
    const target = s.installedEquipment.find((i) => i.id === installedId);
    if (!target) return;

    const refund = Math.floor(target.equipment.price * 0.5);
    const nextInstalled = s.installedEquipment.filter((i) => i.id !== installedId);
    const nextProfile = { ...s.profile, cash: s.profile.cash + refund };
    const nextStats = GameEngine.calculateSystemStats(
      nextInstalled,
      s.activeUserVehicle,
      s.activeVehicle,
      s.enclosureType,
      s.testFrequencyHz
    );

    set({
      profile: nextProfile,
      installedEquipment: nextInstalled,
      systemStats: nextStats,
      selectedEquipmentId: s.selectedEquipmentId === installedId ? null : s.selectedEquipmentId,
    });
    persistFromState(get(), { profile: nextProfile });
    s.showToast(`Removed ${target.equipment.name} (+$${refund.toLocaleString()} refund)`);
  },

  upgradeAlternator: () => {
    const s = get();
    const cost = 400;
    if (s.profile.cash < cost) {
      s.showToast('Need $400 for +100A High-Output Alternator!');
      return false;
    }

    const updatedUV: UserVehicle = {
      ...s.activeUserVehicle,
      alternator_amps: s.activeUserVehicle.alternator_amps + 100,
    };
    const nextUserVehicles = s.userVehicles.map((uv) => (uv.id === updatedUV.id ? updatedUV : uv));
    const nextProfile = { ...s.profile, cash: s.profile.cash - cost };
    const nextStats = GameEngine.calculateSystemStats(
      s.installedEquipment,
      updatedUV,
      s.activeVehicle,
      s.enclosureType,
      s.testFrequencyHz
    );

    set({
      profile: nextProfile,
      userVehicles: nextUserVehicles,
      activeUserVehicle: updatedUV,
      systemStats: nextStats,
    });
    persistFromState(get(), { profile: nextProfile, userVehicles: nextUserVehicles });
    s.showToast(`Upgraded Alternator to ${updatedUV.alternator_amps}A!`);
    return true;
  },

  upgradeBattery: () => {
    const s = get();
    const cost = 200;
    if (s.profile.cash < cost) {
      s.showToast('Need $200 for +25Ah Battery Reserve!');
      return false;
    }

    const updatedUV: UserVehicle = {
      ...s.activeUserVehicle,
      battery_capacity: s.activeUserVehicle.battery_capacity + 25,
    };
    const nextUserVehicles = s.userVehicles.map((uv) => (uv.id === updatedUV.id ? updatedUV : uv));
    const nextProfile = { ...s.profile, cash: s.profile.cash - cost };
    const nextStats = GameEngine.calculateSystemStats(
      s.installedEquipment,
      updatedUV,
      s.activeVehicle,
      s.enclosureType,
      s.testFrequencyHz
    );

    set({
      profile: nextProfile,
      userVehicles: nextUserVehicles,
      activeUserVehicle: updatedUV,
      systemStats: nextStats,
    });
    persistFromState(get(), { profile: nextProfile, userVehicles: nextUserVehicles });
    s.showToast(`Upgraded Battery Reserve to ${updatedUV.battery_capacity}Ah!`);
    return true;
  },

  addSandboxFunds: (amount = 10000) => {
    const s = get();
    const nextProfile = { ...s.profile, cash: s.profile.cash + amount };
    set({ profile: nextProfile });
    persistFromState(get(), { profile: nextProfile });
    s.showToast(`Sponsor grant received: +$${amount.toLocaleString()}!`);
  },

  resetCareer: () => {
    const fresh = DataService.resetCareer();
    const uv = fresh.userVehicles[0];
    const veh = allVehicles.find((v) => v.id === uv.vehicle_id) ?? allVehicles[0];
    const eq = fresh.installedEquipment.filter((e) => e.user_vehicle_id === uv.id);
    const enc = fresh.enclosureByVehicle[uv.id] ?? 'ported';
    const stats = GameEngine.calculateSystemStats(eq, uv, veh, enc, veh.resonant_freq_hz ?? 42);
    set({
      profile: fresh.profile,
      userVehicles: fresh.userVehicles,
      activeUserVehicle: uv,
      activeVehicle: veh,
      installedEquipment: eq,
      competitionResults: [],
      unlockedAchievementKeys: [],
      systemStats: stats,
      failuresCount: 0,
      paintId: 'midnight_cobalt',
      enclosureType: enc,
      competitionGlassShattered: false,
      competitionStage: 'idle',
      lastCompetitionResult: null,
    });
  },

  startCompetition: (category) => {
    const s = get();
    if (s.profile.cash < category.entry_fee) {
      s.showToast('Not enough cash for entry fee!');
      return false;
    }
    if (s.systemStats.estimatedSPL < category.min_spl) {
      s.showToast(`Build SPL (${s.systemStats.estimatedSPL} dB) is below ${category.min_spl} dB minimum!`);
      return false;
    }
    if (s.systemStats.totalPowerDraw > category.max_power_watts) {
      s.showToast(`System exceeds ${category.max_power_watts}W class power cap!`);
      return false;
    }

    const failure = GameEngine.checkForFailure(s.systemStats, s.activeUserVehicle);
    set({
      currentView: 'competition',
      venueMode: 'arena',
      cameraPreset: 'arena_judge',
      activeCompetition: category,
      competitionStage: 'staging',
      competitionCountdown: 3,
      competitionProgress: 0,
      competitionGlassShattered: false,
      competitionFailure: failure.hasFailed ? failure : null,
      lastCompetitionResult: null,
      trunkOpen: false, // Closed doors/trunk for official windshield metering!
      doorsOpen: false,
    });
    return true;
  },

  setCompetitionStage: (stage) => set({ competitionStage: stage }),
  setCompetitionCountdown: (count) => set({ competitionCountdown: count }),
  setCompetitionProgress: (progress) => set({ competitionProgress: progress }),
  triggerGlassShatter: () => set({ competitionGlassShattered: true }),

  completeCompetition: () => {
    const s = get();
    const cat = s.activeCompetition;
    if (!cat) return;

    const failure = s.competitionFailure;
    const rawSPL = failure?.hasFailed && failure.splAtFailure ? failure.splAtFailure : s.systemStats.estimatedSPL;
    const glassCheck = !failure?.hasFailed
      ? GameEngine.checkGlassBreak(rawSPL, s.systemStats)
      : { glassBroke: false, finalSPL: rawSPL };

    const aiScores = GameEngine.generateAICompetitors(cat.difficulty, 5);
    const allScores = [...aiScores, { name: s.profile.username, spl: rawSPL }].sort((a, b) => b.spl - a.spl);
    const rank = allScores.findIndex((entry) => entry.name === s.profile.username) + 1;

    const prizes = [
      cat.prize_money,
      Math.floor(cat.prize_money * 0.6),
      Math.floor(cat.prize_money * 0.3),
      0,
      0,
      0,
    ];
    const prizeWon = prizes[rank - 1] ?? 0;
    const netEarnings = prizeWon - cat.entry_fee;

    const nextProfile: UserProfile = {
      ...s.profile,
      cash: Math.max(0, s.profile.cash - cat.entry_fee + prizeWon),
      competition_wins: rank === 1 ? s.profile.competition_wins + 1 : s.profile.competition_wins,
      total_earnings: s.profile.total_earnings + Math.max(0, prizeWon),
    };

    const resultRecord: CompetitionResult = {
      id: `res-${Date.now()}`,
      user_id: s.profile.id,
      user_vehicle_id: s.activeUserVehicle.id,
      category_id: cat.id,
      category_name: cat.name,
      user_spl: rawSPL,
      user_rank: rank,
      prize_won: prizeWon,
      ai_scores: aiScores,
      competed_at: new Date().toISOString(),
    };

    const nextResults = [resultRecord, ...s.competitionResults];
    const nextFailures = failure?.hasFailed ? s.failuresCount + 1 : s.failuresCount;

    // Evaluate newly unlocked achievements
    const unlocked = new Set(s.unlockedAchievementKeys);
    let newlyUnlocked: Achievement | null = null;
    for (const ach of s.achievements) {
      if (unlocked.has(ach.key)) continue;
      let earned = false;
      if (ach.requirement_type === 'competitions_entered' && nextResults.length >= ach.requirement_value) earned = true;
      if (ach.requirement_type === 'competitions_won' && nextProfile.competition_wins >= ach.requirement_value) earned = true;
      if (ach.requirement_type === 'spl_threshold' && rawSPL >= ach.requirement_value) earned = true;
      if (ach.requirement_type === 'glass_break' && glassCheck.glassBroke) earned = true;
      if (ach.requirement_type === 'failure' && nextFailures >= ach.requirement_value) earned = true;
      if (ach.requirement_type === 'total_earnings' && nextProfile.total_earnings >= ach.requirement_value) earned = true;

      if (earned) {
        unlocked.add(ach.key);
        newlyUnlocked = ach;
      }
    }

    const unlockedArr = Array.from(unlocked);
    set({
      profile: nextProfile,
      competitionResults: nextResults,
      unlockedAchievementKeys: unlockedArr,
      failuresCount: nextFailures,
      competitionStage: 'results',
      competitionGlassShattered: glassCheck.glassBroke,
      toastAchievement: newlyUnlocked ?? s.toastAchievement,
      lastCompetitionResult: {
        categoryName: cat.name,
        userSPL: rawSPL,
        rank,
        prizeWon,
        netEarnings,
        aiScores,
        glassShattered: glassCheck.glassBroke,
        failure,
      },
    });

    persistFromState(get(), {
      profile: nextProfile,
      competitionResults: nextResults,
      unlockedAchievementKeys: unlockedArr,
      failuresCount: nextFailures,
    });
  },

  dismissCompetitionResults: () =>
    set({
      competitionStage: 'idle',
      activeCompetition: null,
      lastCompetitionResult: null,
      competitionProgress: 0,
      competitionFailure: null,
    }),

  clearToastAchievement: () => set({ toastAchievement: null }),

  showToast: (msg) => {
    set({ toastMessage: msg });
    setTimeout(() => {
      if (get().toastMessage === msg) {
        set({ toastMessage: null });
      }
    }, 3200);
  },
}));
