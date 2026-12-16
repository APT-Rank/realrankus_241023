export type MacroPhase = 'RECOVERY' | 'BOOM' | 'TIGHTENING' | 'RECESSION' | 'GROWTH';
export type LifestyleTier = 'FRUGAL' | 'STANDARD' | 'COMFORT' | 'LUXURY';
export type HousingStatus = 'OWNER_OCCUPIED' | 'JEONSE_OCCUPIED' | 'RENT_OCCUPIED' | 'HOMELESS';
export type OccupancyStatus = 'OWNER_OCCUPIED' | 'JEONSE_OCCUPIED' | 'RENT_OCCUPIED' | 'VACANT';
export type ConditionGrade = 'S' | 'A' | 'B' | 'C';
export type SupplyPolicy = 'FIXED_ONE' | 'HOUSEHOLD_BASED';
export type RiskTier = 'LOW' | 'NORMAL' | 'HIGH';
export type EffortActionType = 'CAREER' | 'FIELD_RESEARCH' | 'PROPERTY_CARE' | 'REST';
export type PropertyCareTier = 'BASIC' | 'INTERIOR' | 'FULL_REMODEL';

export interface SeoulProperty {
  property_id: string;
  complex_name: string;
  gu_name: string;
  zone: string;
  legal_dong: string;
  property_status: 'NORMAL' | 'INCOMPLETE';
  tradable: boolean;
  household_count: number;
  representative_area_sqm: number | null;
  representative_area_pyeong: number | null;
  representative_area_index: number | null;
  initial_price: number | null;
  initial_price_date: string | null;
  x: number;
  y: number;
  closest_station: string;
  value_score: number;
  build_year: string;
  han_river: boolean;
}

export interface SeoulDistrictSummary {
  gu_code: string;
  gu_name: string;
  zone: string;
  color: string;
  total_count: number;
  normal_count: number;
  incomplete_count: number;
  avg_price: number;
  min_price: number;
  max_price: number;
  cx: number;
  cy: number;
  dong_count: number;
}

export interface PropertyOwnership {
  ownership_id: string;
  season_id: string;
  property_id: string;
  owner_id: string;
  acquisition_price: number;
  acquired_period: number;
  status: 'ACTIVE' | 'SOLD';
  locked_for_sale: boolean;
  occupancy_status: OccupancyStatus;
  condition_score: number; // 0..100
  condition_grade: ConditionGrade;
  last_renovated_period: number | null;
}

export interface PlayLoan {
  loan_id: string;
  season_id: string;
  participant_id: string;
  transaction_id: string;
  property_id: string;
  loan_type: 'MORTGAGE' | 'JEONSE_DEFAULT_PENALTY';
  principal: number;
  outstanding_principal: number;
  interest_rate: number; // annual decimal e.g. 0.0445
  term_months: number;
  remaining_months: number;
  monthly_payment: number;
  annual_debt_service: number;
  status: 'ACTIVE' | 'PAID_OFF' | 'DEFAULTED';
}

export interface SecondaryListing {
  listing_id: string;
  season_id: string;
  property_id: string;
  ownership_id: string;
  seller_id: string;
  seller_nickname: string;
  asking_price: number;
  condition_grade: ConditionGrade;
  status: 'ACTIVE' | 'LOCKED' | 'SOLD' | 'CANCELLED' | 'EXPIRED';
  created_period: number;
  expires_simulation_period: number;
  created_at: number;
  is_forced_sale?: boolean;
}

export interface BuyOffer {
  offer_id: string;
  season_id: string;
  listing_id: string;
  property_id: string;
  buyer_id: string;
  buyer_nickname: string;
  seller_id: string;
  seller_nickname: string;
  offer_price: number;
  counter_price: number | null;
  locked_cash_amount: number;
  status: 'PENDING' | 'COUNTERED' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED';
  expires_period: number;
  created_at: number;
}

export interface LeaseListing {
  lease_offer_id: string;
  season_id: string;
  property_id: string;
  ownership_id: string;
  landlord_id: string;
  landlord_nickname: string;
  lease_type: 'JEONSE' | 'RENT';
  deposit: number;
  monthly_rent: number;
  duration_months: number;
  status: 'ACTIVE' | 'MATCHED' | 'CANCELLED';
  created_period: number;
}

export interface LeaseContract {
  contract_id: string;
  season_id: string;
  property_id: string;
  ownership_id: string;
  landlord_id: string;
  tenant_id: string;
  tenant_nickname: string;
  lease_type: 'JEONSE' | 'RENT';
  deposit: number;
  monthly_rent: number;
  start_period: number;
  end_period: number;
  status: 'ACTIVE' | 'ENDED' | 'DEFAULTED';
  arrears_months: number;
}

export interface FieldResearchRecord {
  property_id: string;
  gu_name: string;
  legal_dong: string;
  researched_period: number;
  expires_period: number;
  discovered_rumors: string[];
}

export interface MarketPulse {
  pulse_id: string;
  season_id: string;
  simulation_period: number;
  market_type: 'PRIMARY' | 'SECONDARY' | 'LEASE';
  property_id: string;
  complex_name: string;
  gu_name: string;
  price: number;
  buyer_nickname: string;
  seller_nickname: string;
  created_at: number;
}

export interface GameNotification {
  id: string;
  category: 'MY_NEWS' | 'WATCHLIST' | 'SEOUL_NEWS' | 'NEIGHBORS';
  title: string;
  body: string;
  period: number;
  created_at: number;
  read: boolean;
}

export interface NotificationPrefs {
  enabled: boolean;
  frequency: 'INSTANT' | 'DAILY' | 'IMPORTANT' | 'OFF';
  categories: {
    MY_NEWS: boolean;
    WATCHLIST: boolean;
    SEOUL_NEWS: boolean;
    NEIGHBORS: boolean;
  };
}

export interface TrajectoryPoint {
  period: number;
  age_years: number;
  net_worth: number;
  cash_total: number;
  property_value: number;
  debt_total: number;
  qol_score: number;
  fire_rate: number;
}

export interface PlayerState {
  player_id: string;
  user_id: string;
  nickname: string;
  avatar_id: string;
  season_id: string;
  participant_type: 'HUMAN' | 'AI';
  joined_at: number;

  // Asset state (cash_total === cash_available + cash_locked)
  cash_total: number;
  cash_available: number;
  cash_locked: number;
  debt_total: number;
  property_count: number;
  property_value: number;
  financial_asset_total: number;
  net_worth: number;
  housing_status: HousingStatus;
  last_processed_period: number;
  last_monthly_income: number;
  last_monthly_passive_income: number;
  last_monthly_expense: number;
  last_monthly_debt_service: number;
  fire_rate: number;
  fire_achieved_age: number | null;
  shock_min_net_worth: number | null;

  // Life state (The Sims x Animal Crossing)
  action_points_available: number; // 0..6
  career_level: number; // 1..10
  career_xp: number;
  lifestyle_tier: LifestyleTier;
  qol_score: number; // 0..100
  qol_cumulative_sum: number;
  qol_months_counted: number;
  stress_score: number; // 0..100
  burnout_remaining_months: number;
  burnout_count: number;
  household_type: 'SINGLE' | 'FAMILY';
  career_path: 'STABLE' | 'JOB_HOP' | 'STARTUP';
  pension_enrolled: boolean;
  unlocked_titles: string[];
  life_event_choices: Record<string, string>;

  // Owned & researched & watched
  ownerships: PropertyOwnership[];
  loans: PlayLoan[];
  researches: Record<string, FieldResearchRecord>;
  gu_mastery: Record<string, number>; // gu_name -> research count
  watchlist: string[];
  leases_as_landlord: LeaseContract[];
  leases_as_tenant: LeaseContract[];

  // History & briefing
  trajectory: TrajectoryPoint[];
  last_briefing_period: number;
  last_briefing_summary: string;
  notification_prefs: NotificationPrefs;
  notifications: GameNotification[];
}

export interface SeasonState {
  season_id: string;
  season_name: string;
  status: 'ACTIVE' | 'ENDED';
  active_region_scope: 'SEOUL_ONLY';
  participant_composition: 'HUMAN_ONLY' | 'HYBRID_AI';
  supply_policy: SupplyPolicy;
  current_simulation_period: number; // 0..359
  shock_start_period: number; // e.g. 144 (year 13)
  shock_duration_months: number; // 12
  ltv_ratio: number; // 0.70
  dsr_limit: number; // 0.50
  cancel_fee_rate: number; // 0
  updated_at: number;
}
