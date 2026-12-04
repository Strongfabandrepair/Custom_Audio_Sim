import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : createClient('https://placeholder.local.supabase.co', 'placeholder-anon-key', {
      auth: { persistSession: false, autoRefreshToken: false },
    });

export type VehicleType = 'sedan' | 'hatchback' | 'suv' | 'truck';
export type EquipmentCategoryName =
  | 'subwoofer'
  | 'amplifier'
  | 'speaker'
  | 'head_unit'
  | 'battery'
  | 'alternator'
  | 'capacitor'
  | 'led_lighting'
  | 'sound_deadening';

export type EnclosureType = 'sealed' | 'ported' | 'bandpass';
export type DemoTrackId = 'slow_low_32' | 'comp_burp_42' | 'trap_808' | 'sine_sweep';

export interface PaintFinish {
  id: string;
  name: string;
  color: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  accent: string;
}

export interface Vehicle {
  id: string;
  name: string;
  type: VehicleType | string;
  trunk_width: number;
  trunk_height: number;
  trunk_depth: number;
  cabin_space: number;
  stock_alternator_amps: number;
  stock_battery_capacity: number;
  base_price: number;
  image_url?: string;
  resonant_freq_hz?: number;
}

export interface EquipmentCategory {
  id: string;
  name: EquipmentCategoryName | string;
  description: string;
}

export interface Equipment {
  id: string;
  category_id: string;
  category_name?: EquipmentCategoryName;
  name: string;
  brand: string;
  price: number;
  power_draw_watts: number;
  rms_watts: number;
  spl_rating: number;
  size_width: number;
  size_height: number;
  size_depth: number;
  weight_kg: number;
  specs: Record<string, string | number | boolean | undefined>;
}

export interface UserProfile {
  id: string;
  username: string;
  cash: number;
  total_earnings: number;
  competition_wins: number;
  created_at: string;
}

export interface UserVehicle {
  id: string;
  user_id: string;
  vehicle_id: string;
  is_active: boolean;
  alternator_amps: number;
  battery_capacity: number;
  purchased_at: string;
}

export interface InstalledEquipment {
  id: string;
  user_vehicle_id: string;
  equipment_id: string;
  position_x: number;
  position_y: number;
  position_z: number;
  rotation: number;
  installed_at: string;
}

export type InstalledEquipmentWithDetails = InstalledEquipment & { equipment: Equipment };

export interface CompetitionCategory {
  id: string;
  name: string;
  min_spl: number;
  max_power_watts: number;
  entry_fee: number;
  prize_money: number;
  difficulty: number;
  description?: string;
}

export interface CompetitionResult {
  id: string;
  user_id: string;
  user_vehicle_id: string;
  category_id: string;
  category_name?: string;
  user_spl: number;
  user_rank: number;
  prize_won: number;
  ai_scores: Array<{ name: string; spl: number }>;
  competed_at: string;
}

export interface Achievement {
  id: string;
  key: string;
  name: string;
  description: string;
  icon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  requirement_type: string;
  requirement_value: number;
}
