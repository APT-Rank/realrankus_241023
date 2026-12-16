import {
  ref,
  get,
  set,
  update,
  push,
  onValue,
  runTransaction,
  type Unsubscribe,
} from 'firebase/database';
import { httpsCallable } from 'firebase/functions';
import { rtdb, functions } from './firebase';
import {
  AP_PER_MONTH,
  INITIAL_CASH,
  INITIAL_MONTHLY_BASE_INCOME,
  INITIAL_MONTHLY_LIVING_EXPENSE,
  LIFESTYLE_CONFIG,
  MAX_ACTION_POINTS,
  TOTAL_PERIODS,
  calculateMonthlyLaborIncome,
  calculateMonthlyLivingExpense,
  formatGameDate,
  formatKrwShort,
  getConditionGrade,
  getConditionQolBonus,
  getInflationFactor,
  getMacroRegime,
} from '../engine/economy';
import { calculateTransactionFee } from '../engine/feeCalculator';
import {
  calculateDsrPercent,
  calculateMaxLoan,
  calculateMonthlyMortgagePayment,
} from '../engine/loan';
import { SEOUL_URBAN_DEV_EVENTS, getUrbanDevStage } from '../engine/events';
import type {
  BuyOffer,
  EffortActionType,
  GameNotification,
  LeaseContract,
  LeaseListing,
  LifestyleTier,
  MarketPulse,
  PlayerState,
  PlayLoan,
  PropertyCareTier,
  PropertyOwnership,
  SeasonState,
  SecondaryListing,
  SeoulProperty,
} from '../engine/types';

export const SEASON_ID = 'season_1_seoul';
const ROOT = `play_seoul_v1/seasons/${SEASON_ID}`;

export interface LeaderboardEntry {
  player_id: string;
  nickname: string;
  avatar_id: string;
  participant_type: 'HUMAN' | 'AI';
  age_years: number;
  net_worth: number;
  property_count: number;
  territory_gu_count: number;
  territory_gus: string[];
  fire_rate: number;
  fire_achieved_age: number | null;
  avg_qol: number;
  burnout_count: number;
  shock_min_net_worth: number | null;
  career_level: number;
  unlocked_titles_count: number;
  updated_at: number;
}

export interface WorldLiveState {
  season: SeasonState;
  primaryClaimed: Record<string, { owner_id: string; nickname: string; price: number; period: number }>;
  listings: SecondaryListing[];
  offers: BuyOffer[];
  leases: LeaseListing[];
  pulses: MarketPulse[];
  leaderboard: LeaderboardEntry[];
  secondaryPrices: Record<string, { price: number; period: number }>;
}

const DEFAULT_SEASON: SeasonState = {
  season_id: SEASON_ID,
  season_name: '서울 30년 · 시즌 1',
  status: 'ACTIVE',
  active_region_scope: 'SEOUL_ONLY',
  participant_composition: 'HYBRID_AI',
  supply_policy: 'FIXED_ONE',
  current_simulation_period: 0,
  shock_start_period: 144,
  shock_duration_months: 12,
  ltv_ratio: 0.7,
  dsr_limit: 0.5,
  cancel_fee_rate: 0,
  updated_at: Date.now(),
};

function sanitizeForRtdb<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Backstage invisible telemetry logger (Spec 6.2: never blocks or rolls back game actions)
 * Writes to RTDB research_events and mirrors to Firestore RESEARCH_EVENTS via Cloud Functions.
 */
export function logBackstageTelemetry(
  playerId: string,
  period: number,
  eventType: string,
  payload: Record<string, unknown>
): void {
  const evtRef = push(ref(rtdb, `${ROOT}/research_events`));
  set(
    evtRef,
    sanitizeForRtdb({
      season_id: SEASON_ID,
      player_id: playerId,
      period,
      event_type: eventType,
      payload,
      ts: Date.now(),
    })
  ).catch(() => {
    // Silent backstage failure: never interrupt gameplay
  });

  httpsCallable(functions, 'playLogExposure')({
    event_type: eventType,
    period,
    payload,
  }).catch(() => {
    // Non-blocking mirror to Firestore Cloud Function
  });
}

function mirrorJoinToFirestore(nickname: string, avatarId: string): void {
  httpsCallable(functions, 'playJoinSeason')({ nickname, avatar_id: avatarId }).catch(() => {});
}

function mirrorPlayerToFirestore(player: PlayerState): void {
  httpsCallable(functions, 'playSyncPlayerSnapshot')({
    player: {
      cash_total: player.cash_total,
      cash_available: player.cash_available,
      cash_locked: player.cash_locked,
      debt_total: player.debt_total,
      property_count: player.property_count,
      property_value: player.property_value,
      net_worth: player.net_worth,
      housing_status: player.housing_status,
      last_processed_period: player.last_processed_period,
      fire_rate: player.fire_rate,
      action_points_available: player.action_points_available,
      career_level: player.career_level,
      career_xp: player.career_xp,
      lifestyle_tier: player.lifestyle_tier,
      qol_score: player.qol_score,
      stress_score: player.stress_score,
      burnout_remaining_months: player.burnout_remaining_months,
      burnout_count: player.burnout_count,
      household_type: player.household_type,
      unlocked_titles: player.unlocked_titles,
    },
  }).catch(() => {});
}

function mirrorTransactionToFirestore(tx: Record<string, unknown>): void {
  httpsCallable(functions, 'playRecordTransaction')({ transaction: tx }).catch(() => {});
}

export function recalcPlayerMetrics(
  player: PlayerState,
  propertyMap: Map<string, SeoulProperty>,
  secondaryPrices: Record<string, { price: number; period: number }>
): PlayerState {
  const activeOwnerships = (player.ownerships || []).filter((o) => o.status === 'ACTIVE');
  const activeLoans = (player.loans || []).filter((l) => l.status === 'ACTIVE');

  let propVal = 0;
  for (const own of activeOwnerships) {
    const sec = secondaryPrices[own.property_id];
    const prop = propertyMap.get(own.property_id);
    propVal += sec?.price ?? own.acquisition_price ?? prop?.initial_price ?? 0;
  }

  const debtTotal = activeLoans.reduce((sum, l) => sum + Math.max(0, Math.round(l.outstanding_principal)), 0);
  const cashTotal = Math.max(0, Math.round(player.cash_available + player.cash_locked));
  const netWorth = Math.round(cashTotal + propVal + (player.financial_asset_total || 0) - debtTotal);

  const hasOwnerOccupied = activeOwnerships.some((o) => o.occupancy_status === 'OWNER_OCCUPIED');
  const activeTenantLease = (player.leases_as_tenant || []).find((c) => c.status === 'ACTIVE');
  const housingStatus = hasOwnerOccupied
    ? 'OWNER_OCCUPIED'
    : activeTenantLease
    ? activeTenantLease.lease_type === 'JEONSE'
      ? 'JEONSE_OCCUPIED'
      : 'RENT_OCCUPIED'
    : activeOwnerships.length > 0
    ? 'OWNER_OCCUPIED'
    : 'HOMELESS';

  const fireRate =
    player.last_monthly_expense > 0
      ? Number(((player.last_monthly_passive_income / player.last_monthly_expense) * 100).toFixed(1))
      : 0;

  return {
    ...player,
    cash_total: cashTotal,
    property_count: activeOwnerships.length,
    property_value: propVal,
    debt_total: debtTotal,
    net_worth: netWorth,
    housing_status: housingStatus,
    fire_rate: fireRate,
  };
}

export function createInitialPlayerState(
  uid: string,
  nickname: string,
  avatarId: string
): PlayerState {
  return {
    player_id: uid,
    user_id: uid,
    nickname,
    avatar_id: avatarId,
    season_id: SEASON_ID,
    participant_type: 'HUMAN',
    joined_at: Date.now(),

    cash_total: INITIAL_CASH,
    cash_available: INITIAL_CASH,
    cash_locked: 0,
    debt_total: 0,
    property_count: 0,
    property_value: 0,
    financial_asset_total: 0,
    net_worth: INITIAL_CASH,
    housing_status: 'HOMELESS',
    last_processed_period: 0,
    last_monthly_income: INITIAL_MONTHLY_BASE_INCOME,
    last_monthly_passive_income: 0,
    last_monthly_expense: INITIAL_MONTHLY_LIVING_EXPENSE,
    last_monthly_debt_service: 0,
    fire_rate: 0,
    fire_achieved_age: null,
    shock_min_net_worth: null,

    action_points_available: AP_PER_MONTH,
    career_level: 1,
    career_xp: 0,
    lifestyle_tier: 'STANDARD',
    qol_score: 72,
    qol_cumulative_sum: 72,
    qol_months_counted: 1,
    stress_score: 18,
    burnout_remaining_months: 0,
    burnout_count: 0,
    household_type: 'SINGLE',
    career_path: 'STABLE',
    pension_enrolled: false,
    unlocked_titles: ['서울 새내기'],
    life_event_choices: {},

    ownerships: [],
    loans: [],
    researches: {},
    gu_mastery: {},
    watchlist: [],
    leases_as_landlord: [],
    leases_as_tenant: [],

    trajectory: [
      {
        period: 0,
        age_years: 30,
        net_worth: INITIAL_CASH,
        cash_total: INITIAL_CASH,
        property_value: 0,
        debt_total: 0,
        qol_score: 72,
        fire_rate: 0,
      },
    ],
    last_briefing_period: 0,
    last_briefing_summary:
      '서울 마을에 오신 걸 환영해요! 종잣돈 7억 원과 행동 에너지 2 AP로 나만의 서울 30년을 시작해 보세요.',
    notification_prefs: {
      enabled: true,
      frequency: 'INSTANT',
      categories: {
        MY_NEWS: true,
        WATCHLIST: true,
        SEOUL_NEWS: true,
        NEIGHBORS: true,
      },
    },
    notifications: [
      {
        id: makeId('notif'),
        category: 'MY_NEWS',
        title: '서울 30년 입주 완료!',
        body: '종잣돈 7억 원이 통장에 입금되었어요. 지도에서 첫 임장을 떠나볼까요?',
        period: 0,
        created_at: Date.now(),
        read: false,
      },
    ],
  };
}

function buildLeaderboardEntry(
  player: PlayerState,
  propertyMap: Map<string, SeoulProperty>
): LeaderboardEntry {
  const gus = new Set<string>();
  for (const o of player.ownerships || []) {
    if (o.status === 'ACTIVE') {
      const p = propertyMap.get(o.property_id);
      if (p) gus.add(p.gu_name);
    }
  }
  const avgQol =
    player.qol_months_counted > 0
      ? Number((player.qol_cumulative_sum / player.qol_months_counted).toFixed(1))
      : player.qol_score;

  return {
    player_id: player.player_id,
    nickname: player.nickname,
    avatar_id: player.avatar_id || 'squirrel',
    participant_type: player.participant_type,
    age_years: formatGameDate(player.last_processed_period).age,
    net_worth: player.net_worth,
    property_count: player.property_count,
    territory_gu_count: gus.size,
    territory_gus: Array.from(gus),
    fire_rate: player.fire_rate,
    fire_achieved_age: player.fire_achieved_age,
    avg_qol: avgQol,
    burnout_count: player.burnout_count,
    shock_min_net_worth: player.shock_min_net_worth,
    career_level: player.career_level,
    unlocked_titles_count: (player.unlocked_titles || []).length,
    updated_at: Date.now(),
  };
}

/**
 * Ensures season_1 exists in Firebase RTDB and seeds lively AI neighbors once if empty.
 */
export async function ensureSeasonInitialized(properties: SeoulProperty[]): Promise<void> {
  const seasonSnap = await get(ref(rtdb, `${ROOT}/meta`));
  if (seasonSnap.exists()) return;

  await set(ref(rtdb, `${ROOT}/meta`), DEFAULT_SEASON);

  // Pick 6 affordable-to-mid real Seoul properties to seed initial AI neighbor listings & pulses
  const normalProps = properties.filter(
    (p) => p.tradable && p.initial_price && p.initial_price >= 450_000_000 && p.initial_price <= 1_300_000_000
  );
  const picks: SeoulProperty[] = [];
  const usedGus = new Set<string>();
  for (const p of normalProps) {
    if (!usedGus.has(p.gu_name)) {
      usedGus.add(p.gu_name);
      picks.push(p);
      if (picks.length >= 6) break;
    }
  }

  const aiNeighbors = [
    { id: 'ai_darami', name: '다람이네', avatar: 'squirrel', nw: 745_000_000, qol: 78, fire: 24, lv: 3 },
    { id: 'ai_mapofox', name: '마포산책여우', avatar: 'fox', nw: 810_000_000, qol: 82, fire: 38, lv: 4 },
    { id: 'ai_seongsubear', name: '성수카페곰', avatar: 'bear', nw: 780_000_000, qol: 74, fire: 31, lv: 3 },
    { id: 'ai_nowonbunny', name: '노원성실토끼', avatar: 'bunny', nw: 725_000_000, qol: 85, fire: 28, lv: 2 },
    { id: 'ai_gangnamcat', name: '강남고양이', avatar: 'cat', nw: 920_000_000, qol: 70, fire: 45, lv: 5 },
  ];

  const updates: Record<string, unknown> = {};

  aiNeighbors.forEach((ai, idx) => {
    const prop = picks[idx];
    if (!prop || !prop.initial_price) return;
    const listingId = `seed_listing_${ai.id}`;
    const pulseId = `seed_pulse_${ai.id}`;
    const askPrice = Math.round(prop.initial_price * (1 + (idx % 2 === 0 ? 0.03 : -0.02)));

    updates[`${ROOT}/primary_claimed/${prop.property_id}`] = {
      owner_id: ai.id,
      nickname: ai.name,
      price: prop.initial_price,
      period: 0,
    };

    updates[`${ROOT}/listings/${listingId}`] = {
      listing_id: listingId,
      season_id: SEASON_ID,
      property_id: prop.property_id,
      ownership_id: `seed_own_${ai.id}`,
      seller_id: ai.id,
      seller_nickname: ai.name,
      asking_price: askPrice,
      condition_grade: idx % 2 === 0 ? 'A' : 'S',
      status: 'ACTIVE',
      created_period: 0,
      expires_simulation_period: 12,
      created_at: Date.now() - idx * 60_000,
    } satisfies SecondaryListing;

    updates[`${ROOT}/pulses/${pulseId}`] = {
      pulse_id: pulseId,
      season_id: SEASON_ID,
      simulation_period: 0,
      market_type: 'PRIMARY',
      property_id: prop.property_id,
      complex_name: prop.complex_name,
      gu_name: prop.gu_name,
      price: prop.initial_price,
      buyer_nickname: ai.name,
      seller_nickname: '서울 초기 분양',
      created_at: Date.now() - idx * 90_000,
    } satisfies MarketPulse;

    updates[`${ROOT}/leaderboard/${ai.id}`] = {
      player_id: ai.id,
      nickname: ai.name,
      avatar_id: ai.avatar,
      participant_type: 'AI',
      age_years: 30,
      net_worth: ai.nw,
      property_count: 1,
      territory_gu_count: 1,
      territory_gus: [prop.gu_name],
      fire_rate: ai.fire,
      fire_achieved_age: null,
      avg_qol: ai.qol,
      burnout_count: 0,
      shock_min_net_worth: null,
      career_level: ai.lv,
      unlocked_titles_count: 2,
      updated_at: Date.now(),
    } satisfies LeaderboardEntry;

    if (idx < 3) {
      const leaseId = `seed_lease_${ai.id}`;
      updates[`${ROOT}/leases/${leaseId}`] = {
        lease_offer_id: leaseId,
        season_id: SEASON_ID,
        property_id: prop.property_id,
        ownership_id: `seed_own_${ai.id}`,
        landlord_id: ai.id,
        landlord_nickname: ai.name,
        lease_type: idx === 0 ? 'JEONSE' : 'RENT',
        deposit: idx === 0 ? Math.round(prop.initial_price * 0.55) : 50_000_000,
        monthly_rent: idx === 0 ? 0 : Math.round((prop.initial_price * 0.003) / 10_000) * 10_000,
        duration_months: 24,
        status: 'ACTIVE',
        created_period: 0,
      } satisfies LeaseListing;
    }
  });

  await update(ref(rtdb), sanitizeForRtdb(updates));
}

export async function loadOrCreatePlayer(
  uid: string,
  nickname: string,
  avatarId: string,
  propertyMap: Map<string, SeoulProperty>
): Promise<PlayerState> {
  const playerRef = ref(rtdb, `${ROOT}/players/${uid}`);
  const snap = await get(playerRef);
  if (snap.exists()) {
    const raw = snap.val() as Partial<PlayerState>;
    const base = createInitialPlayerState(uid, raw.nickname || nickname, raw.avatar_id || avatarId);
    const merged: PlayerState = {
      ...base,
      ...raw,
      ownerships: Array.isArray(raw.ownerships) ? raw.ownerships : [],
      loans: Array.isArray(raw.loans) ? raw.loans : [],
      researches: raw.researches || {},
      gu_mastery: raw.gu_mastery || {},
      watchlist: Array.isArray(raw.watchlist) ? raw.watchlist : [],
      leases_as_landlord: Array.isArray(raw.leases_as_landlord) ? raw.leases_as_landlord : [],
      leases_as_tenant: Array.isArray(raw.leases_as_tenant) ? raw.leases_as_tenant : [],
      unlocked_titles: Array.isArray(raw.unlocked_titles) ? raw.unlocked_titles : ['서울 새내기'],
      life_event_choices: raw.life_event_choices || {},
      trajectory: Array.isArray(raw.trajectory) ? raw.trajectory : base.trajectory,
      notifications: Array.isArray(raw.notifications) ? raw.notifications : base.notifications,
    };
    return merged;
  }

  const fresh = createInitialPlayerState(uid, nickname, avatarId);
  await set(playerRef, sanitizeForRtdb(fresh));
  await set(
    ref(rtdb, `${ROOT}/leaderboard/${uid}`),
    sanitizeForRtdb(buildLeaderboardEntry(fresh, propertyMap))
  );
  mirrorJoinToFirestore(nickname, avatarId);
  logBackstageTelemetry(uid, 0, 'JOIN_SEASON', { nickname, avatarId });
  return fresh;
}

export async function savePlayerState(
  player: PlayerState,
  propertyMap: Map<string, SeoulProperty>,
  secondaryPrices: Record<string, { price: number; period: number }>
): Promise<PlayerState> {
  const updated = recalcPlayerMetrics(player, propertyMap, secondaryPrices);
  const updates: Record<string, unknown> = {
    [`${ROOT}/players/${updated.player_id}`]: updated,
    [`${ROOT}/leaderboard/${updated.player_id}`]: buildLeaderboardEntry(updated, propertyMap),
  };
  await update(ref(rtdb), sanitizeForRtdb(updates));
  mirrorPlayerToFirestore(updated);
  return updated;
}

export function subscribeWorldLive(
  onChange: (world: WorldLiveState) => void
): Unsubscribe {
  const worldRef = ref(rtdb, ROOT);
  return onValue(worldRef, (snap) => {
    const val = snap.val() || {};
    const season: SeasonState = val.meta || DEFAULT_SEASON;
    const primaryClaimed = val.primary_claimed || {};
    const listings: SecondaryListing[] = Object.values(val.listings || {});
    const offers: BuyOffer[] = Object.values(val.offers || {});
    const leases: LeaseListing[] = Object.values(val.leases || {});
    const pulses: MarketPulse[] = (Object.values(val.pulses || {}) as MarketPulse[]).sort(
      (a, b) => b.created_at - a.created_at
    );
    const leaderboard: LeaderboardEntry[] = Object.values(val.leaderboard || {});
    const secondaryPrices: Record<string, { price: number; period: number }> =
      val.secondary_prices || {};

    onChange({
      season,
      primaryClaimed,
      listings,
      offers,
      leases,
      pulses: pulses.slice(0, 40),
      leaderboard,
      secondaryPrices,
    });
  });
}

export function subscribePlayerLive(
  uid: string,
  onChange: (player: PlayerState | null) => void
): Unsubscribe {
  const playerRef = ref(rtdb, `${ROOT}/players/${uid}`);
  return onValue(playerRef, (snap) => {
    if (!snap.exists()) {
      onChange(null);
      return;
    }
    const raw = snap.val() as Partial<PlayerState>;
    const base = createInitialPlayerState(uid, raw.nickname || '서울주민', raw.avatar_id || 'squirrel');
    onChange({
      ...base,
      ...raw,
      ownerships: Array.isArray(raw.ownerships) ? raw.ownerships : [],
      loans: Array.isArray(raw.loans) ? raw.loans : [],
      researches: raw.researches || {},
      gu_mastery: raw.gu_mastery || {},
      watchlist: Array.isArray(raw.watchlist) ? raw.watchlist : [],
      leases_as_landlord: Array.isArray(raw.leases_as_landlord) ? raw.leases_as_landlord : [],
      leases_as_tenant: Array.isArray(raw.leases_as_tenant) ? raw.leases_as_tenant : [],
      unlocked_titles: Array.isArray(raw.unlocked_titles) ? raw.unlocked_titles : ['서울 새내기'],
      life_event_choices: raw.life_event_choices || {},
      trajectory: Array.isArray(raw.trajectory) ? raw.trajectory : base.trajectory,
      notifications: Array.isArray(raw.notifications) ? raw.notifications : base.notifications,
    });
  });
}

function appendNotification(
  player: PlayerState,
  category: GameNotification['category'],
  title: string,
  body: string
): GameNotification[] {
  const list = [...(player.notifications || [])];
  list.unshift({
    id: makeId('notif'),
    category,
    title,
    body,
    period: player.last_processed_period,
    created_at: Date.now(),
    read: false,
  });
  return list.slice(0, 30);
}

function addTitle(titles: string[], title: string): string[] {
  if (titles.includes(title)) return titles;
  return [...titles, title];
}

/**
 * Effort Actions (Spec 2.2.2): CAREER / FIELD_RESEARCH / PROPERTY_CARE / REST
 */
export async function executeEffortAction(params: {
  player: PlayerState;
  actionType: EffortActionType;
  property?: SeoulProperty;
  ownershipId?: string;
  careTier?: PropertyCareTier;
  propertyMap: Map<string, SeoulProperty>;
  secondaryPrices: Record<string, { price: number; period: number }>;
}): Promise<{ player: PlayerState; message: string }> {
  const { player, actionType, propertyMap, secondaryPrices } = params;
  const period = player.last_processed_period;
  const inf = getInflationFactor(period);

  if (player.action_points_available < 1) {
    throw new Error('행동 에너지(AP)가 부족해요! 다음 달로 넘어가면 2 AP가 충전돼요.');
  }

  let next: PlayerState = {
    ...player,
    action_points_available: player.action_points_available - 1,
  };
  let message = '';

  if (actionType === 'CAREER') {
    if (player.burnout_remaining_months > 0) {
      throw new Error('번아웃 상태에서는 커리어 자기계발을 할 수 없어요. 먼저 휴식을 취해 주세요!');
    }
    const cost = Math.round(500_000 * inf);
    if (next.cash_available < cost) {
      throw new Error(`교육비(${formatKrwShort(cost)})가 부족해요.`);
    }
    next.cash_available -= cost;
    next.career_xp += 40;
    next.stress_score = Math.min(100, next.stress_score + 6);
    if (next.career_xp >= 100 && next.career_level < 10) {
      next.career_xp -= 100;
      next.career_level += 1;
      if (next.career_level >= 10) {
        next.unlocked_titles = addTitle(next.unlocked_titles, '커리어 마스터(Lv.10)');
      }
      message = `축하해요! 커리어 Lv.${next.career_level}로 승급했어요! 월급이 영구 +4% 올랐습니다.`;
      next.notifications = appendNotification(next, 'MY_NEWS', `커리어 Lv.${next.career_level} 승급!`, message);
    } else {
      message = `자기계발 완료! 커리어 경험치가 40 올랐어요 (${next.career_xp}/100).`;
    }
  } else if (actionType === 'FIELD_RESEARCH') {
    const prop = params.property;
    if (!prop) throw new Error('임장할 단지를 먼저 선택해 주세요.');
    const cost = Math.round(100_000 * inf);
    if (next.cash_available < cost) {
      throw new Error(`임장비(${formatKrwShort(cost)})가 부족해요.`);
    }
    next.cash_available -= cost;

    const rumors: string[] = [];
    for (const dev of SEOUL_URBAN_DEV_EVENTS) {
      if (dev.gu_name === prop.gu_name) {
        const stage = getUrbanDevStage(dev, period);
        if (stage !== 'HIDDEN') {
          rumors.push(`[${dev.category}] ${dev.rumor_hint}`);
        }
      }
    }

    next.researches = {
      ...next.researches,
      [prop.property_id]: {
        property_id: prop.property_id,
        gu_name: prop.gu_name,
        legal_dong: prop.legal_dong,
        researched_period: period,
        expires_period: period + 12,
        discovered_rumors: rumors,
      },
    };
    const prevMastery = next.gu_mastery[prop.gu_name] || 0;
    next.gu_mastery = {
      ...next.gu_mastery,
      [prop.gu_name]: prevMastery + 1,
    };
    const totalResearches = Object.keys(next.researches).length;
    if (totalResearches >= 5) {
      next.unlocked_titles = addTitle(next.unlocked_titles, '서울 임장왕');
    }
    message = `${prop.complex_name} 현장 임장 완료! 12개월간 안개가 걷히고 심층 정보가 열렸어요.`;
    if (rumors.length > 0) {
      message += ` (✨ 개발 루머 포착!)`;
    }
  } else if (actionType === 'PROPERTY_CARE') {
    const tier = params.careTier || 'BASIC';
    const costMap: Record<PropertyCareTier, number> = {
      BASIC: 2_000_000,
      INTERIOR: 15_000_000,
      FULL_REMODEL: 35_000_000,
    };
    const gainMap: Record<PropertyCareTier, number> = {
      BASIC: 12,
      INTERIOR: 28,
      FULL_REMODEL: 45,
    };
    const cost = Math.round(costMap[tier] * inf);
    if (next.cash_available < cost) {
      throw new Error(`시공비(${formatKrwShort(cost)})가 부족해요.`);
    }
    const idx = next.ownerships.findIndex(
      (o) => o.ownership_id === params.ownershipId && o.status === 'ACTIVE'
    );
    if (idx < 0) throw new Error('가꿀 보유 주택을 찾을 수 없어요.');

    next.cash_available -= cost;
    const target = { ...next.ownerships[idx] };
    target.condition_score = Math.min(100, Number((target.condition_score + gainMap[tier]).toFixed(1)));
    target.condition_grade = getConditionGrade(target.condition_score);
    target.last_renovated_period = period;
    const copy = [...next.ownerships];
    copy[idx] = target;
    next.ownerships = copy;
    if (target.condition_grade === 'S') {
      next.unlocked_titles = addTitle(next.unlocked_titles, '올수리 장인');
    }
    message = `내 집 가꾸기 완료! 컨디션이 ${target.condition_grade}등급(${Math.round(target.condition_score)}점)으로 반짝반짝해졌어요!`;
  } else if (actionType === 'REST') {
    const cost = Math.round(300_000 * inf);
    if (next.cash_available < cost) {
      throw new Error(`여가비(${formatKrwShort(cost)})가 부족해요.`);
    }
    next.cash_available -= cost;
    next.stress_score = Math.max(0, next.stress_score - 25);
    next.qol_score = Math.min(100, next.qol_score + 6);
    if (next.burnout_remaining_months > 0) {
      next.burnout_remaining_months = Math.max(0, next.burnout_remaining_months - 2);
    }
    message = '한강 공원 피크닉과 꿀휴식! 스트레스가 25 줄고 행복도가 6 올랐어요.';
  }

  const saved = await savePlayerState(next, propertyMap, secondaryPrices);
  logBackstageTelemetry(player.player_id, period, `EFFORT_${actionType}`, {
    property_id: params.property?.property_id ?? null,
  });
  return { player: saved, message };
}

/**
 * Primary Market Purchase (Atomic RTDB Transaction on primary_claimed/{property_id})
 */
export async function purchasePrimaryProperty(params: {
  player: PlayerState;
  property: SeoulProperty;
  loanAmount: number;
  season: SeasonState;
  propertyMap: Map<string, SeoulProperty>;
  secondaryPrices: Record<string, { price: number; period: number }>;
}): Promise<{ player: PlayerState; message: string }> {
  const { player, property, season, propertyMap, secondaryPrices } = params;
  const period = player.last_processed_period;

  if (!property.tradable || !property.initial_price) {
    throw new Error('이 단지는 초기 분양 대상이 아니에요.');
  }
  if (period > 11) {
    throw new Error('초기 분양(1차 시장) 기간이 종료되었어요. 이웃 간 2차 매물을 확인해 보세요!');
  }

  const price = property.initial_price;
  const fee = calculateTransactionFee(price, property.representative_area_sqm ?? 84, 'PRIMARY');
  const regime = getMacroRegime(period, season.shock_start_period, season.shock_duration_months);
  const existingAnnualDebt = (player.loans || [])
    .filter((l) => l.status === 'ACTIVE')
    .reduce((s, l) => s + l.annual_debt_service, 0);
  const annualIncome = player.last_monthly_income * 12;

  const loanCalc = calculateMaxLoan({
    propertyPrice: price,
    transactionFee: fee.buyer_fee,
    annualIncome,
    existingAnnualDebtService: existingAnnualDebt,
    baseRate: regime.effective_base_rate,
    currentPeriod: period,
    ltvRatio: season.ltv_ratio,
    dsrLimitRatio: season.dsr_limit,
  });

  const safeLoan = Math.max(0, Math.min(Math.round(params.loanAmount), loanCalc.max_loan));
  const cashNeeded = price + fee.buyer_fee - safeLoan;
  if (cashNeeded > player.cash_available) {
    throw new Error(`가용 현금이 부족해요. 필요 현금: ${formatKrwShort(cashNeeded)}`);
  }

  // Atomic claim in RTDB to prevent double-purchase in multiplayer!
  const claimRef = ref(rtdb, `${ROOT}/primary_claimed/${property.property_id}`);
  const txResult = await runTransaction(claimRef, (current) => {
    if (current !== null) return undefined; // Already claimed!
    return {
      owner_id: player.player_id,
      nickname: player.nickname,
      price,
      period,
    };
  });

  if (!txResult.committed) {
    throw new Error('아쉽지만 방금 다른 서울 이웃이 이 단지를 분양받았어요!');
  }

  const txId = makeId('tx');
  const ownership: PropertyOwnership = {
    ownership_id: makeId('own'),
    season_id: SEASON_ID,
    property_id: property.property_id,
    owner_id: player.player_id,
    acquisition_price: price,
    acquired_period: period,
    status: 'ACTIVE',
    locked_for_sale: false,
    occupancy_status: player.ownerships.some((o) => o.status === 'ACTIVE' && o.occupancy_status === 'OWNER_OCCUPIED')
      ? 'VACANT'
      : 'OWNER_OCCUPIED',
    condition_score: 76,
    condition_grade: 'A',
    last_renovated_period: null,
  };

  const nextLoans = [...player.loans];
  if (safeLoan > 0) {
    const monthlyPay = calculateMonthlyMortgagePayment(
      safeLoan,
      loanCalc.interest_rate,
      loanCalc.term_months
    );
    const newLoan: PlayLoan = {
      loan_id: makeId('loan'),
      season_id: SEASON_ID,
      participant_id: player.player_id,
      transaction_id: txId,
      property_id: property.property_id,
      loan_type: 'MORTGAGE',
      principal: safeLoan,
      outstanding_principal: safeLoan,
      interest_rate: loanCalc.interest_rate,
      term_months: loanCalc.term_months,
      remaining_months: loanCalc.term_months,
      monthly_payment: monthlyPay,
      annual_debt_service: monthlyPay * 12,
      status: 'ACTIVE',
    };
    nextLoans.push(newLoan);
  }

  let nextTitles = addTitle(player.unlocked_titles, '첫 내 집 마련');
  if (['강남구', '서초구', '송파구', '용산구'].includes(property.gu_name)) {
    nextTitles = addTitle(nextTitles, '상급지 도약');
  }

  const nextPlayer: PlayerState = {
    ...player,
    cash_available: player.cash_available - cashNeeded,
    ownerships: [...player.ownerships, ownership],
    loans: nextLoans,
    unlocked_titles: nextTitles,
    notifications: appendNotification(
      player,
      'MY_NEWS',
      `${property.complex_name} 입주 완료!`,
      `${property.gu_name}에 내 영역이 넓어졌어요! (매수가 ${formatKrwShort(price)})`
    ),
  };

  const saved = await savePlayerState(nextPlayer, propertyMap, secondaryPrices);

  // Publish live map pulse to RTDB
  const pulse: MarketPulse = {
    pulse_id: txId,
    season_id: SEASON_ID,
    simulation_period: period,
    market_type: 'PRIMARY',
    property_id: property.property_id,
    complex_name: property.complex_name,
    gu_name: property.gu_name,
    price,
    buyer_nickname: player.nickname,
    seller_nickname: '서울 초기 분양',
    created_at: Date.now(),
  };
  await set(ref(rtdb, `${ROOT}/pulses/${txId}`), sanitizeForRtdb(pulse));
  mirrorTransactionToFirestore({
    transaction_id: txId,
    simulation_period: period,
    market_type: 'PRIMARY',
    property_id: property.property_id,
    seller_id: 'PRIMARY_POOL',
    execution_price: price,
    total_fee: fee.total_fee,
    buyer_fee: fee.buyer_fee,
    seller_fee: fee.seller_fee,
    loan_amount: safeLoan,
  });
  logBackstageTelemetry(player.player_id, period, 'PURCHASE_PRIMARY', {
    property_id: property.property_id,
    price,
    loan_amount: safeLoan,
    fee: fee.buyer_fee,
  });

  return {
    player: saved,
    message: `🎉 ${property.complex_name} 분양 완료! ${property.gu_name}에 내 집 깃발이 꽂혔어요!`,
  };
}

/**
 * Create Secondary P2P Listing
 */
export async function createSecondaryListing(params: {
  player: PlayerState;
  ownership: PropertyOwnership;
  askingPrice: number;
  propertyMap: Map<string, SeoulProperty>;
  secondaryPrices: Record<string, { price: number; period: number }>;
}): Promise<{ player: PlayerState; listing: SecondaryListing }> {
  const { player, ownership, askingPrice, propertyMap, secondaryPrices } = params;
  if (ownership.locked_for_sale) {
    throw new Error('이미 매물로 등록된 주택이에요.');
  }
  const safePrice = Math.max(50_000_000, Math.round(askingPrice));
  const listingId = makeId('list');
  const listing: SecondaryListing = {
    listing_id: listingId,
    season_id: SEASON_ID,
    property_id: ownership.property_id,
    ownership_id: ownership.ownership_id,
    seller_id: player.player_id,
    seller_nickname: player.nickname,
    asking_price: safePrice,
    condition_grade: ownership.condition_grade,
    status: 'ACTIVE',
    created_period: player.last_processed_period,
    expires_simulation_period: player.last_processed_period + 12,
    created_at: Date.now(),
  };

  await set(ref(rtdb, `${ROOT}/listings/${listingId}`), sanitizeForRtdb(listing));

  const updatedOwnerships = player.ownerships.map((o) =>
    o.ownership_id === ownership.ownership_id ? { ...o, locked_for_sale: true } : o
  );
  const saved = await savePlayerState(
    { ...player, ownerships: updatedOwnerships },
    propertyMap,
    secondaryPrices
  );
  return { player: saved, listing };
}

/**
 * Cancel Active Secondary Listing
 */
export async function cancelSecondaryListing(params: {
  player: PlayerState;
  listing: SecondaryListing;
  propertyMap: Map<string, SeoulProperty>;
  secondaryPrices: Record<string, { price: number; period: number }>;
}): Promise<PlayerState> {
  const { player, listing, propertyMap, secondaryPrices } = params;
  const listRef = ref(rtdb, `${ROOT}/listings/${listing.listing_id}`);
  const tx = await runTransaction(listRef, (cur) => {
    if (!cur || cur.status !== 'ACTIVE') return undefined;
    return { ...cur, status: 'CANCELLED' };
  });
  if (!tx.committed) {
    throw new Error('이미 체결되었거나 취소할 수 없는 매물이에요.');
  }
  const updatedOwnerships = player.ownerships.map((o) =>
    o.ownership_id === listing.ownership_id ? { ...o, locked_for_sale: false } : o
  );
  return savePlayerState({ ...player, ownerships: updatedOwnerships }, propertyMap, secondaryPrices);
}

/**
 * Execute Secondary P2P Purchase (Atomic RTDB Transaction on listings/{listing_id})
 */
export async function executeSecondaryPurchase(params: {
  buyer: PlayerState;
  listing: SecondaryListing;
  property: SeoulProperty;
  loanAmount: number;
  season: SeasonState;
  propertyMap: Map<string, SeoulProperty>;
  secondaryPrices: Record<string, { price: number; period: number }>;
}): Promise<{ player: PlayerState; message: string }> {
  const { buyer, listing, property, season, propertyMap, secondaryPrices } = params;
  const period = buyer.last_processed_period;

  if (listing.seller_id === buyer.player_id) {
    throw new Error('내가 올린 매물은 내가 살 수 없어요!');
  }

  const price = listing.asking_price;
  const fee = calculateTransactionFee(price, property.representative_area_sqm ?? 84, 'SECONDARY');
  const regime = getMacroRegime(period, season.shock_start_period, season.shock_duration_months);
  const existingAnnualDebt = (buyer.loans || [])
    .filter((l) => l.status === 'ACTIVE')
    .reduce((s, l) => s + l.annual_debt_service, 0);

  const loanCalc = calculateMaxLoan({
    propertyPrice: price,
    transactionFee: fee.buyer_fee,
    annualIncome: buyer.last_monthly_income * 12,
    existingAnnualDebtService: existingAnnualDebt,
    baseRate: regime.effective_base_rate,
    currentPeriod: period,
    ltvRatio: season.ltv_ratio,
    dsrLimitRatio: season.dsr_limit,
  });

  const safeLoan = Math.max(0, Math.min(Math.round(params.loanAmount), loanCalc.max_loan));
  const cashNeeded = price + fee.buyer_fee - safeLoan;
  if (cashNeeded > buyer.cash_available) {
    throw new Error(`가용 현금이 부족해요. 필요 현금: ${formatKrwShort(cashNeeded)}`);
  }

  // Atomic lock & sell on RTDB listing
  const listRef = ref(rtdb, `${ROOT}/listings/${listing.listing_id}`);
  const tx = await runTransaction(listRef, (cur) => {
    if (!cur || cur.status !== 'ACTIVE') return undefined;
    return { ...cur, status: 'SOLD' };
  });
  if (!tx.committed) {
    throw new Error('방금 다른 이웃이 이 매물을 계약했어요!');
  }

  const txId = makeId('tx2');
  const newOwnership: PropertyOwnership = {
    ownership_id: makeId('own'),
    season_id: SEASON_ID,
    property_id: property.property_id,
    owner_id: buyer.player_id,
    acquisition_price: price,
    acquired_period: period,
    status: 'ACTIVE',
    locked_for_sale: false,
    occupancy_status: buyer.ownerships.some((o) => o.status === 'ACTIVE' && o.occupancy_status === 'OWNER_OCCUPIED')
      ? 'VACANT'
      : 'OWNER_OCCUPIED',
    condition_score: listing.condition_grade === 'S' ? 92 : listing.condition_grade === 'A' ? 80 : 65,
    condition_grade: listing.condition_grade,
    last_renovated_period: null,
  };

  const nextLoans = [...buyer.loans];
  if (safeLoan > 0) {
    const monthlyPay = calculateMonthlyMortgagePayment(
      safeLoan,
      loanCalc.interest_rate,
      loanCalc.term_months
    );
    nextLoans.push({
      loan_id: makeId('loan'),
      season_id: SEASON_ID,
      participant_id: buyer.player_id,
      transaction_id: txId,
      property_id: property.property_id,
      loan_type: 'MORTGAGE',
      principal: safeLoan,
      outstanding_principal: safeLoan,
      interest_rate: loanCalc.interest_rate,
      term_months: loanCalc.term_months,
      remaining_months: loanCalc.term_months,
      monthly_payment: monthlyPay,
      annual_debt_service: monthlyPay * 12,
      status: 'ACTIVE',
    });
  }

  let nextTitles = addTitle(buyer.unlocked_titles, '첫 내 집 마련');
  if (['강남구', '서초구', '송파구', '용산구'].includes(property.gu_name)) {
    nextTitles = addTitle(nextTitles, '상급지 도약');
  }

  const updatedBuyer: PlayerState = {
    ...buyer,
    cash_available: buyer.cash_available - cashNeeded,
    ownerships: [...buyer.ownerships, newOwnership],
    loans: nextLoans,
    unlocked_titles: nextTitles,
    notifications: appendNotification(
      buyer,
      'MY_NEWS',
      `${property.complex_name} 이웃 거래 성사!`,
      `${listing.seller_nickname}님과 ${formatKrwShort(price)}에 거래가 완료되었어요!`
    ),
  };

  // Credit human seller if seller exists in RTDB players
  if (!listing.seller_id.startsWith('ai_')) {
    const sellerRef = ref(rtdb, `${ROOT}/players/${listing.seller_id}`);
    const sellerSnap = await get(sellerRef);
    if (sellerSnap.exists()) {
      const seller = sellerSnap.val() as PlayerState;
      const sellerProceeds = Math.max(0, price - fee.seller_fee);
      const sellerUpdated: PlayerState = {
        ...seller,
        cash_available: (seller.cash_available || 0) + sellerProceeds,
        ownerships: (seller.ownerships || []).map((o) =>
          o.ownership_id === listing.ownership_id
            ? { ...o, status: 'SOLD', locked_for_sale: false }
            : o
        ),
        notifications: appendNotification(
          seller,
          'MY_NEWS',
          `${property.complex_name} 매도 완료!`,
          `${buyer.nickname}님께 매도되어 ${formatKrwShort(sellerProceeds)}이 입금되었어요.`
        ),
      };
      await savePlayerState(sellerUpdated, propertyMap, secondaryPrices);
    }
  }

  // Record authoritative secondary market price & pulse
  const nextSecondaryPrices = {
    ...secondaryPrices,
    [property.property_id]: { price, period },
  };
  await set(ref(rtdb, `${ROOT}/secondary_prices/${property.property_id}`), { price, period });
  await set(
    ref(rtdb, `${ROOT}/pulses/${txId}`),
    sanitizeForRtdb({
      pulse_id: txId,
      season_id: SEASON_ID,
      simulation_period: period,
      market_type: 'SECONDARY',
      property_id: property.property_id,
      complex_name: property.complex_name,
      gu_name: property.gu_name,
      price,
      buyer_nickname: buyer.nickname,
      seller_nickname: listing.seller_nickname,
      created_at: Date.now(),
    } satisfies MarketPulse)
  );

  const saved = await savePlayerState(updatedBuyer, propertyMap, nextSecondaryPrices);
  mirrorTransactionToFirestore({
    transaction_id: txId,
    simulation_period: period,
    market_type: 'SECONDARY',
    property_id: property.property_id,
    seller_id: listing.seller_id,
    execution_price: price,
    total_fee: fee.total_fee,
    buyer_fee: fee.buyer_fee,
    seller_fee: fee.seller_fee,
    loan_amount: safeLoan,
  });
  logBackstageTelemetry(buyer.player_id, period, 'PURCHASE_SECONDARY', {
    property_id: property.property_id,
    price,
    loan_amount: safeLoan,
  });

  return {
    player: saved,
    message: `🤝 ${listing.seller_nickname}님의 ${property.complex_name} 매수 완료!`,
  };
}

/**
 * Submit P2P Price Offer (Spec 2.3.3: -15% ~ +5% of asking price, cash escrow lock)
 */
export async function submitBuyOffer(params: {
  buyer: PlayerState;
  listing: SecondaryListing;
  property: SeoulProperty;
  offerPrice: number;
  propertyMap: Map<string, SeoulProperty>;
  secondaryPrices: Record<string, { price: number; period: number }>;
}): Promise<{ player: PlayerState; message: string }> {
  const { buyer, listing, property, offerPrice, propertyMap, secondaryPrices } = params;
  if (listing.seller_id === buyer.player_id) {
    throw new Error('본인 매물에는 가격 제안을 할 수 없어요.');
  }
  const minOffer = Math.round(listing.asking_price * 0.85);
  const maxOffer = Math.round(listing.asking_price * 1.05);
  const safeOffer = Math.round(offerPrice);
  if (safeOffer < minOffer || safeOffer > maxOffer) {
    throw new Error('가격 제안은 호가의 -15% ~ +5% 범위에서만 가능해요.');
  }

  const fee = calculateTransactionFee(safeOffer, property.representative_area_sqm ?? 84, 'SECONDARY');
  const escrowLock = Math.min(buyer.cash_available, Math.round(safeOffer * 0.1) + fee.buyer_fee);
  if (buyer.cash_available < escrowLock) {
    throw new Error('계약금 에스크로 잠금을 위한 가용 현금이 부족해요.');
  }

  const offerId = makeId('offer');
  const isAiSeller = listing.seller_id.startsWith('ai_');
  const ratio = safeOffer / listing.asking_price;

  // AI neighbor responds immediately with realistic negotiation personality!
  let status: BuyOffer['status'] = 'PENDING';
  let counterPrice: number | null = null;
  let resultMsg = `💌 ${listing.seller_nickname}님께 ${formatKrwShort(safeOffer)} 가격 제안을 보냈어요!`;

  if (isAiSeller) {
    if (ratio >= 0.96) {
      status = 'ACCEPTED';
      resultMsg = `🎉 ${listing.seller_nickname}님이 ${formatKrwShort(safeOffer)} 제안을 흔쾌히 수락했어요!`;
    } else if (ratio >= 0.90) {
      status = 'COUNTERED';
      counterPrice = Math.round((safeOffer + listing.asking_price) / 2);
      resultMsg = `💬 ${listing.seller_nickname}님이 ${formatKrwShort(counterPrice)}으로 역제안을 보냈어요!`;
    } else {
      status = 'REJECTED';
      resultMsg = `😅 ${listing.seller_nickname}님이 제안가가 너무 낮아 정중히 거절했어요.`;
    }
  }

  const offer: BuyOffer = {
    offer_id: offerId,
    season_id: SEASON_ID,
    listing_id: listing.listing_id,
    property_id: property.property_id,
    buyer_id: buyer.player_id,
    buyer_nickname: buyer.nickname,
    seller_id: listing.seller_id,
    seller_nickname: listing.seller_nickname,
    offer_price: safeOffer,
    counter_price: counterPrice,
    locked_cash_amount: status === 'REJECTED' || status === 'ACCEPTED' ? 0 : escrowLock,
    status,
    expires_period: buyer.last_processed_period + 3,
    created_at: Date.now(),
  };

  await set(ref(rtdb, `${ROOT}/offers/${offerId}`), sanitizeForRtdb(offer));

  let nextPlayer = { ...buyer };
  if (status === 'ACCEPTED') {
    // Execute immediate P2P deal at agreed offerPrice (cash-based or auto-loan if needed)
    const cashRequired = safeOffer + fee.buyer_fee;
    if (nextPlayer.cash_available >= cashRequired) {
      await update(ref(rtdb, `${ROOT}/listings/${listing.listing_id}`), { status: 'SOLD' });
      const newOwn: PropertyOwnership = {
        ownership_id: makeId('own'),
        season_id: SEASON_ID,
        property_id: property.property_id,
        owner_id: buyer.player_id,
        acquisition_price: safeOffer,
        acquired_period: buyer.last_processed_period,
        status: 'ACTIVE',
        locked_for_sale: false,
        occupancy_status: 'OWNER_OCCUPIED',
        condition_score: 82,
        condition_grade: listing.condition_grade,
        last_renovated_period: null,
      };
      nextPlayer.cash_available -= cashRequired;
      nextPlayer.ownerships = [...nextPlayer.ownerships, newOwn];
      nextPlayer.unlocked_titles = addTitle(nextPlayer.unlocked_titles, '협상의 달인');
      await set(ref(rtdb, `${ROOT}/secondary_prices/${property.property_id}`), {
        price: safeOffer,
        period: buyer.last_processed_period,
      });
    } else {
      resultMsg = `🎉 제안을 수락받았지만 현금이 부족해 즉시 매수 화면에서 대출을 설정해 주세요!`;
    }
  } else if (status !== 'REJECTED') {
    nextPlayer.cash_available -= escrowLock;
    nextPlayer.cash_locked += escrowLock;
  }

  nextPlayer.notifications = appendNotification(nextPlayer, 'MY_NEWS', '가격 협상 소식', resultMsg);
  const saved = await savePlayerState(nextPlayer, propertyMap, secondaryPrices);
  return { player: saved, message: resultMsg };
}

/**
 * Create Lease Offer (전세 / 월세)
 */
export async function createLeaseListing(params: {
  player: PlayerState;
  ownership: PropertyOwnership;
  leaseType: 'JEONSE' | 'RENT';
  deposit: number;
  monthlyRent: number;
  propertyMap: Map<string, SeoulProperty>;
  secondaryPrices: Record<string, { price: number; period: number }>;
}): Promise<{ player: PlayerState; message: string }> {
  const { player, ownership, leaseType, deposit, monthlyRent, propertyMap, secondaryPrices } = params;
  const leaseId = makeId('lease');
  const listing: LeaseListing = {
    lease_offer_id: leaseId,
    season_id: SEASON_ID,
    property_id: ownership.property_id,
    ownership_id: ownership.ownership_id,
    landlord_id: player.player_id,
    landlord_nickname: player.nickname,
    lease_type: leaseType,
    deposit: Math.max(0, Math.round(deposit)),
    monthly_rent: leaseType === 'RENT' ? Math.max(0, Math.round(monthlyRent)) : 0,
    duration_months: 24,
    status: 'MATCHED',
    created_period: player.last_processed_period,
  };

  await set(ref(rtdb, `${ROOT}/leases/${leaseId}`), sanitizeForRtdb(listing));

  // Match with a lively Seoul neighbor tenant immediately for crisp solo-territory cashflow feel!
  const contract: LeaseContract = {
    contract_id: makeId('contract'),
    season_id: SEASON_ID,
    property_id: ownership.property_id,
    ownership_id: ownership.ownership_id,
    landlord_id: player.player_id,
    tenant_id: `neighbor_${Math.floor(Math.random() * 900 + 100)}`,
    tenant_nickname: ['한강러너', '성수디자이너', '강남개발자', '마포바리스타', '여의도직장인'][
      Math.floor(Math.random() * 5)
    ],
    lease_type: leaseType,
    deposit: listing.deposit,
    monthly_rent: listing.monthly_rent,
    start_period: player.last_processed_period,
    end_period: player.last_processed_period + 24,
    status: 'ACTIVE',
    arrears_months: 0,
  };

  const updatedOwnerships = player.ownerships.map((o) =>
    o.ownership_id === ownership.ownership_id
      ? { ...o, occupancy_status: leaseType === 'JEONSE' ? ('JEONSE_OCCUPIED' as const) : ('RENT_OCCUPIED' as const) }
      : o
  );

  let titles = [...player.unlocked_titles];
  if (leaseType === 'RENT') {
    titles = addTitle(titles, '현금흐름 건축가');
  }

  const nextPlayer: PlayerState = {
    ...player,
    cash_available: player.cash_available + listing.deposit,
    ownerships: updatedOwnerships,
    leases_as_landlord: [...player.leases_as_landlord, contract],
    unlocked_titles: titles,
    notifications: appendNotification(
      player,
      'MY_NEWS',
      leaseType === 'JEONSE' ? '전세 계약 체결!' : '월세 계약 체결!',
      `${contract.tenant_nickname}님과 보증금 ${formatKrwShort(listing.deposit)}${
        leaseType === 'RENT' ? ` / 월세 ${formatKrwShort(listing.monthly_rent)}` : ''
      } 계약이 성사되었어요!`
    ),
  };

  const saved = await savePlayerState(nextPlayer, propertyMap, secondaryPrices);
  return {
    player: saved,
    message: `🏠 ${contract.tenant_nickname}님과 ${leaseType === 'JEONSE' ? '전세' : '월세'} 계약이 체결되었어요!`,
  };
}

/**
 * Update Lifestyle Tier
 */
export async function updateLifestyleTier(
  player: PlayerState,
  tier: LifestyleTier,
  propertyMap: Map<string, SeoulProperty>,
  secondaryPrices: Record<string, { price: number; period: number }>
): Promise<PlayerState> {
  const next = { ...player, lifestyle_tier: tier };
  return savePlayerState(next, propertyMap, secondaryPrices);
}

/**
 * Toggle Watchlist
 */
export async function toggleWatchlist(
  player: PlayerState,
  propertyId: string,
  propertyMap: Map<string, SeoulProperty>,
  secondaryPrices: Record<string, { price: number; period: number }>
): Promise<PlayerState> {
  const exists = player.watchlist.includes(propertyId);
  const nextWatch = exists
    ? player.watchlist.filter((id) => id !== propertyId)
    : [...player.watchlist, propertyId];
  return savePlayerState({ ...player, watchlist: nextWatch }, propertyMap, secondaryPrices);
}

/**
 * Submit Life Event Choice (Spec 2.2.4)
 */
export async function submitLifeEventChoice(params: {
  player: PlayerState;
  eventId: string;
  optionId: string;
  propertyMap: Map<string, SeoulProperty>;
  secondaryPrices: Record<string, { price: number; period: number }>;
}): Promise<PlayerState> {
  const { player, eventId, optionId, propertyMap, secondaryPrices } = params;
  const next: PlayerState = {
    ...player,
    life_event_choices: {
      ...player.life_event_choices,
      [eventId]: optionId,
    },
  };

  if (eventId === 'age_33_household') {
    next.household_type = optionId === 'FAMILY' ? 'FAMILY' : 'SINGLE';
    if (optionId === 'FAMILY') next.qol_score = Math.min(100, next.qol_score + 10);
  } else if (eventId === 'age_38_career') {
    next.career_path = optionId as 'STABLE' | 'JOB_HOP' | 'STARTUP';
    if (optionId === 'STABLE') next.stress_score = Math.max(0, next.stress_score - 10);
    if (optionId === 'STARTUP' && next.cash_available >= 50_000_000) {
      next.cash_available -= 50_000_000;
    }
  } else if (eventId === 'age_45_midlife') {
    if (optionId === 'EDUCATION') {
      next.qol_score = Math.min(100, next.qol_score + 12);
      next.unlocked_titles = addTitle(next.unlocked_titles, '균형 잡힌 인생');
    } else {
      next.cash_available += 15_000_000;
    }
  } else if (eventId === 'age_53_pension') {
    next.pension_enrolled = optionId === 'PENSION';
  }

  logBackstageTelemetry(player.player_id, player.last_processed_period, 'LIFE_EVENT_CHOICE', {
    eventId,
    optionId,
  });
  return savePlayerState(next, propertyMap, secondaryPrices);
}

/**
 * Advance 1 Game Month (Full Economic Settlement per Spec 3.2 ~ 4.4)
 */
export async function advancePlayerMonth(params: {
  player: PlayerState;
  season: SeasonState;
  propertyMap: Map<string, SeoulProperty>;
  secondaryPrices: Record<string, { price: number; period: number }>;
  months?: number;
}): Promise<{ player: PlayerState; summary: string }> {
  const { season, propertyMap, secondaryPrices } = params;
  const stepCount = Math.max(1, Math.min(12, params.months ?? 1));
  let cur = { ...params.player };
  let lastSummary = '';

  for (let s = 0; s < stepCount; s++) {
    if (cur.last_processed_period >= TOTAL_PERIODS - 1) {
      lastSummary = '축하해요! 60세 은퇴, 서울 30년 여정을 완주했어요!';
      break;
    }

    const nextPeriod = cur.last_processed_period + 1;
    const regime = getMacroRegime(nextPeriod, season.shock_start_period, season.shock_duration_months);
    const isBurnout = cur.burnout_remaining_months > 0;

    // 1. Income: labor + passive (monthly rent + pension)
    const laborIncome = calculateMonthlyLaborIncome({
      period: nextPeriod,
      careerLevel: cur.career_level,
      isBurnout,
      isShock: regime.is_shock,
      careerPath: cur.career_path,
      pensionEnrolled: cur.pension_enrolled,
    });

    const activeRentIncome = (cur.leases_as_landlord || [])
      .filter((c) => c.status === 'ACTIVE' && c.lease_type === 'RENT')
      .reduce((sum, c) => sum + c.monthly_rent, 0);
    const pensionIncome = cur.pension_enrolled && nextPeriod >= 336 ? 1_200_000 : 0;
    const passiveIncome = activeRentIncome + pensionIncome;

    // 2. Living Expense
    const isHomeless = cur.housing_status === 'HOMELESS';
    const livingExpense = calculateMonthlyLivingExpense({
      period: nextPeriod,
      lifestyleTier: cur.lifestyle_tier,
      householdType: cur.household_type,
      isBurnout,
      isHomeless,
    });

    // 3. Loan Monthly Amortization
    let totalDebtService = 0;
    const nextLoans: PlayLoan[] = (cur.loans || []).map((loan) => {
      if (loan.status !== 'ACTIVE' || loan.remaining_months <= 0) return loan;
      const monthlyRate = loan.interest_rate / 12;
      const interestPart = Math.round(loan.outstanding_principal * monthlyRate);
      const payment = Math.min(loan.monthly_payment, loan.outstanding_principal + interestPart);
      const principalPart = Math.max(0, payment - interestPart);
      totalDebtService += payment;
      const remainingPrincipal = Math.max(0, loan.outstanding_principal - principalPart);
      const remainingMonths = Math.max(0, loan.remaining_months - 1);
      return {
        ...loan,
        outstanding_principal: remainingPrincipal,
        remaining_months: remainingMonths,
        status: remainingPrincipal <= 0 || remainingMonths <= 0 ? ('PAID_OFF' as const) : ('ACTIVE' as const),
      };
    });

    // 4. Lease maturity & Jeonse reverse-deposit penalty loan (Spec 4.4)
    const nextLandlordLeases: LeaseContract[] = [];
    for (const c of cur.leases_as_landlord || []) {
      if (c.status === 'ACTIVE' && nextPeriod >= c.end_period) {
        // Return deposit
        if (cur.cash_available >= c.deposit) {
          cur.cash_available -= c.deposit;
        } else {
          const shortfall = c.deposit - cur.cash_available;
          cur.cash_available = 0;
          const penaltyRate = regime.effective_base_rate + 0.115;
          const penaltyPay = calculateMonthlyMortgagePayment(shortfall, penaltyRate, 60);
          nextLoans.push({
            loan_id: makeId('jpen'),
            season_id: SEASON_ID,
            participant_id: cur.player_id,
            transaction_id: c.contract_id,
            property_id: c.property_id,
            loan_type: 'JEONSE_DEFAULT_PENALTY',
            principal: shortfall,
            outstanding_principal: shortfall,
            interest_rate: penaltyRate,
            term_months: 60,
            remaining_months: 60,
            monthly_payment: penaltyPay,
            annual_debt_service: penaltyPay * 12,
            status: 'ACTIVE',
          });
        }
        nextLandlordLeases.push({ ...c, status: 'ENDED' });
      } else {
        nextLandlordLeases.push(c);
      }
    }

    // 5. Net cashflow settlement
    const netCashflow = laborIncome + passiveIncome - livingExpense - totalDebtService;
    cur.cash_available = Math.max(0, cur.cash_available + netCashflow);

    // 6. Property condition depreciation (-0.4 / month)
    let bestOccupiedGradeBonus = 0;
    let urbanDevBonus = 0;
    const nextOwnerships = (cur.ownerships || []).map((own) => {
      if (own.status !== 'ACTIVE') return own;
      const newScore = Math.max(0, Number((own.condition_score - 0.4).toFixed(1)));
      const newGrade = getConditionGrade(newScore);
      if (own.occupancy_status === 'OWNER_OCCUPIED') {
        bestOccupiedGradeBonus = Math.max(bestOccupiedGradeBonus, getConditionQolBonus(newGrade));
        const p = propertyMap.get(own.property_id);
        if (p) {
          for (const ev of SEOUL_URBAN_DEV_EVENTS) {
            if (ev.gu_name === p.gu_name && getUrbanDevStage(ev, nextPeriod) === 'COMPLETE') {
              urbanDevBonus += ev.qol_bonus;
            }
          }
        }
      }
      return { ...own, condition_score: newScore, condition_grade: newGrade };
    });

    // 7. Stress, QoL, Burnout (Spec 2.2.3)
    const lifestyle = LIFESTYLE_CONFIG[cur.lifestyle_tier];
    const currentDsr = calculateDsrPercent(totalDebtService * 12, Math.max(1, laborIncome * 12));
    const yeongkkeulStress = currentDsr > 35 ? (currentDsr - 35) * 0.4 : 0;
    const housingStress = isHomeless ? 10 : 0;
    const housingQol =
      cur.housing_status === 'OWNER_OCCUPIED'
        ? 8
        : cur.housing_status === 'JEONSE_OCCUPIED'
        ? 2
        : cur.housing_status === 'RENT_OCCUPIED'
        ? 0
        : -20;

    let nextStress = Math.max(
      0,
      Math.min(100, Math.round(cur.stress_score + lifestyle.stress_delta + yeongkkeulStress + housingStress))
    );
    let burnoutRemaining = Math.max(0, cur.burnout_remaining_months - 1);
    let burnoutCount = cur.burnout_count;

    if (nextStress >= 90 && burnoutRemaining === 0) {
      burnoutRemaining = 3;
      burnoutCount += 1;
      cur.notifications = appendNotification(
        cur,
        'MY_NEWS',
        '번아웃 주의보!',
        '스트레스가 90을 넘어 번아웃이 왔어요. 휴식(1 AP)으로 재충전해 주세요!'
      );
    }

    const targetQol = Math.max(
      10,
      Math.min(100, 62 + lifestyle.qol_delta + housingQol + bestOccupiedGradeBonus + urbanDevBonus - (burnoutRemaining > 0 ? 15 : 0))
    );
    const nextQol = Math.round(cur.qol_score * 0.7 + targetQol * 0.3);

    // 8. AP recharge (+2, max 6)
    const nextAp = Math.min(MAX_ACTION_POINTS, cur.action_points_available + AP_PER_MONTH);

    // 9. Update state & titles
    cur = {
      ...cur,
      last_processed_period: nextPeriod,
      action_points_available: nextAp,
      last_monthly_income: laborIncome,
      last_monthly_passive_income: passiveIncome,
      last_monthly_expense: livingExpense,
      last_monthly_debt_service: totalDebtService,
      ownerships: nextOwnerships,
      loans: nextLoans,
      leases_as_landlord: nextLandlordLeases,
      stress_score: nextStress,
      qol_score: nextQol,
      qol_cumulative_sum: cur.qol_cumulative_sum + nextQol,
      qol_months_counted: cur.qol_months_counted + 1,
      burnout_remaining_months: burnoutRemaining,
      burnout_count: burnoutCount,
    };

    cur = recalcPlayerMetrics(cur, propertyMap, secondaryPrices);

    if (cur.fire_rate >= 100 && cur.fire_achieved_age === null) {
      cur.fire_achieved_age = formatGameDate(nextPeriod).age;
      cur.unlocked_titles = addTitle(cur.unlocked_titles, '조기 은퇴자(FIRE)');
    }
    if (regime.is_shock) {
      cur.shock_min_net_worth =
        cur.shock_min_net_worth === null
          ? cur.net_worth
          : Math.min(cur.shock_min_net_worth, cur.net_worth);
    } else if (nextPeriod === season.shock_start_period + season.shock_duration_months) {
      cur.unlocked_titles = addTitle(cur.unlocked_titles, '폭풍의 생존자');
    }

    // Record trajectory point every 3 months (or first 12 months / final month)
    if (nextPeriod <= 12 || nextPeriod % 3 === 0 || nextPeriod === TOTAL_PERIODS - 1) {
      const dateInfo = formatGameDate(nextPeriod);
      cur.trajectory = [
        ...(cur.trajectory || []),
        {
          period: nextPeriod,
          age_years: dateInfo.age,
          net_worth: cur.net_worth,
          cash_total: cur.cash_total,
          property_value: cur.property_value,
          debt_total: cur.debt_total,
          qol_score: cur.qol_score,
          fire_rate: cur.fire_rate,
        },
      ].slice(-140);
    }

    const d = formatGameDate(nextPeriod);
    lastSummary = `${d.yearMonthText} (${d.ageText}) 정산 완료! 월급 ${formatKrwShort(
      laborIncome
    )}${passiveIncome > 0 ? ` + 임대·연금 ${formatKrwShort(passiveIncome)}` : ''}, 지출 ${formatKrwShort(
      livingExpense + totalDebtService
    )} · AP ${nextAp}/${MAX_ACTION_POINTS}`;
    cur.last_briefing_period = nextPeriod;
    cur.last_briefing_summary = lastSummary;
  }

  const saved = await savePlayerState(cur, propertyMap, secondaryPrices);
  logBackstageTelemetry(cur.player_id, cur.last_processed_period, 'ADVANCE_MONTH', {
    steps: stepCount,
    net_worth: saved.net_worth,
    qol: saved.qol_score,
  });
  return { player: saved, summary: lastSummary };
}
