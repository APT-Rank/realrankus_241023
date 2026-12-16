import type { ConditionGrade, LifestyleTier, MacroPhase } from './types.ts';

export const INITIAL_CASH = 700_000_000; // 7억 원
export const INITIAL_ANNUAL_INCOME = 50_000_000; // 연봉 5,000만 원
export const INITIAL_MONTHLY_BASE_INCOME = Math.round(INITIAL_ANNUAL_INCOME / 12); // 4,166,667원
export const INITIAL_MONTHLY_LIVING_EXPENSE = 3_000_000; // 300만 원
export const MINIMUM_HOUSING_EXPENSE = 850_000; // 임시거처 최소 주거비
export const MAX_ACTION_POINTS = 6;
export const AP_PER_MONTH = 2;
export const TOTAL_PERIODS = 360; // 30년 (30세 1월 ~ 60세 12월)

export interface MacroRegime {
  phase: MacroPhase;
  label_ko: string;
  weather_emoji: string;
  weather_desc: string;
  annual_inflation: number;
  annual_wage_growth: number;
  base_rate: number;
}

export const MACRO_SCHEDULE: Array<{ start: number; end: number; regime: MacroRegime }> = [
  {
    start: 0,
    end: 59,
    regime: {
      phase: 'RECOVERY',
      label_ko: '회복기',
      weather_emoji: '🌤️',
      weather_desc: '따스한 봄바람이 부는 회복 장세',
      annual_inflation: 0.02,
      annual_wage_growth: 0.015,
      base_rate: 0.0275,
    },
  },
  {
    start: 60,
    end: 119,
    regime: {
      phase: 'BOOM',
      label_ko: '호황기',
      weather_emoji: '☀️',
      weather_desc: '햇살이 가득한 서울 호황 장세',
      annual_inflation: 0.035,
      annual_wage_growth: 0.03,
      base_rate: 0.035,
    },
  },
  {
    start: 120,
    end: 179,
    regime: {
      phase: 'TIGHTENING',
      label_ko: '긴축기',
      weather_emoji: '🍂',
      weather_desc: '금리가 높아지는 서늘한 긴축 장세',
      annual_inflation: 0.025,
      annual_wage_growth: 0.02,
      base_rate: 0.0475,
    },
  },
  {
    start: 180,
    end: 239,
    regime: {
      phase: 'RECESSION',
      label_ko: '침체기',
      weather_emoji: '🌧️',
      weather_desc: '차분히 버티며 기회를 노리는 침체 장세',
      annual_inflation: 0.01,
      annual_wage_growth: 0.005,
      base_rate: 0.0225,
    },
  },
  {
    start: 240,
    end: 299,
    regime: {
      phase: 'RECOVERY',
      label_ko: '회복기',
      weather_emoji: '🌸',
      weather_desc: '다시 활기가 도는 두 번째 회복기',
      annual_inflation: 0.02,
      annual_wage_growth: 0.015,
      base_rate: 0.0275,
    },
  },
  {
    start: 300,
    end: 359,
    regime: {
      phase: 'GROWTH',
      label_ko: '성장기',
      weather_emoji: '🌈',
      weather_desc: '은퇴를 향한 안정적 성장 장세',
      annual_inflation: 0.025,
      annual_wage_growth: 0.02,
      base_rate: 0.0325,
    },
  },
];

export const LIFESTYLE_CONFIG: Record<
  LifestyleTier,
  {
    label_ko: string;
    emoji: string;
    expense_mult: number;
    stress_delta: number;
    qol_delta: number;
    desc: string;
  }
> = {
  FRUGAL: {
    label_ko: '극한 짠테크',
    emoji: '🍙',
    expense_mult: 0.75,
    stress_delta: 6,
    qol_delta: -10,
    desc: '종잣돈·영끌 여력 극대화, 번아웃 주의!',
  },
  STANDARD: {
    label_ko: '표준 생활',
    emoji: '🍱',
    expense_mult: 1.0,
    stress_delta: 0,
    qol_delta: 0,
    desc: '가장 안정적이고 균형 잡힌 서울 생활',
  },
  COMFORT: {
    label_ko: '여유로운 삶',
    emoji: '☕',
    expense_mult: 1.35,
    stress_delta: -4,
    qol_delta: 10,
    desc: '높은 행복도 유지, 스트레스가 스르르',
  },
  LUXURY: {
    label_ko: '풍요로운 삶',
    emoji: '🥂',
    expense_mult: 1.8,
    stress_delta: -8,
    qol_delta: 18,
    desc: '최상위 삶의 질! 든든한 현금흐름 필수',
  },
};

export const CAREER_TITLES = [
  '인턴 새내기',
  '사원',
  '주임',
  '대리',
  '과장',
  '차장',
  '팀장',
  '본부장',
  '임원',
  '마스터 디렉터',
];

export function getMacroRegime(
  period: number,
  shockStartPeriod = 144,
  shockDuration = 12
): MacroRegime & { is_shock: boolean; effective_base_rate: number } {
  const p = Math.max(0, Math.min(TOTAL_PERIODS - 1, Math.floor(period)));
  const entry = MACRO_SCHEDULE.find((m) => p >= m.start && p <= m.end) ?? MACRO_SCHEDULE[0];
  const isShock = p >= shockStartPeriod && p < shockStartPeriod + shockDuration;
  return {
    ...entry.regime,
    is_shock: isShock,
    effective_base_rate: isShock ? entry.regime.base_rate + 0.015 : entry.regime.base_rate,
    label_ko: isShock ? '경제 위기' : entry.regime.label_ko,
    weather_emoji: isShock ? '⛈️' : entry.regime.weather_emoji,
    weather_desc: isShock
      ? '대형 경제 위기! 기준금리 급등 & 소득 일시 감소'
      : entry.regime.weather_desc,
  };
}

/**
 * Monthly compound inflation factor F_inf(t) = prod_{k=0..t} (1 + r_inf_m(k))
 */
export function getInflationFactor(period: number): number {
  const p = Math.max(0, Math.min(TOTAL_PERIODS - 1, Math.floor(period)));
  let factor = 1.0;
  for (let k = 0; k <= p; k++) {
    const reg = MACRO_SCHEDULE.find((m) => k >= m.start && k <= m.end) ?? MACRO_SCHEDULE[0];
    const rMonth = Math.pow(1 + reg.regime.annual_inflation, 1 / 12) - 1;
    factor *= 1 + rMonth;
  }
  return factor;
}

/**
 * Base monthly labor income before career level / life event / burnout multipliers
 */
export function getBaseMonthlyIncome(period: number, extraAnnualWageGrowth = 0): number {
  const p = Math.max(0, Math.min(TOTAL_PERIODS - 1, Math.floor(period)));
  let factor = 1.0;
  for (let k = 0; k <= p; k++) {
    const reg = MACRO_SCHEDULE.find((m) => k >= m.start && k <= m.end) ?? MACRO_SCHEDULE[0];
    const annual = reg.regime.annual_wage_growth + extraAnnualWageGrowth;
    const rMonth = Math.pow(1 + annual, 1 / 12) - 1;
    factor *= 1 + rMonth;
  }
  return Math.round(INITIAL_MONTHLY_BASE_INCOME * factor);
}

export function calculateMonthlyLaborIncome(params: {
  period: number;
  careerLevel: number;
  isBurnout: boolean;
  isShock: boolean;
  careerPath?: 'STABLE' | 'JOB_HOP' | 'STARTUP';
  pensionEnrolled?: boolean;
}): number {
  const extraGrowth = params.careerPath === 'JOB_HOP' && params.period >= 99 ? 0.008 : 0;
  const base = getBaseMonthlyIncome(params.period, extraGrowth);
  const careerMult = 1 + 0.04 * (Math.max(1, Math.min(10, params.careerLevel)) - 1);
  let lifeMult = 1.0;
  // Semi-retirement at age 57 (period >= 324): labor income -20%
  if (params.period >= 324) lifeMult *= 0.8;
  // Startup bonus/volatility in boom/recession
  if (params.careerPath === 'STARTUP' && params.period >= 96) {
    const reg = getMacroRegime(params.period);
    lifeMult *= reg.phase === 'BOOM' || reg.phase === 'GROWTH' ? 1.25 : reg.phase === 'RECESSION' ? 0.85 : 1.08;
  }
  // Pension contribution (53~57)
  if (params.pensionEnrolled && params.period >= 276 && params.period < 336) {
    lifeMult *= 0.9;
  }
  const burnoutMult = params.isBurnout ? 0.9 : 1.0;
  const shockMult = params.isShock ? 0.9 : 1.0;
  return Math.round(base * careerMult * lifeMult * burnoutMult * shockMult);
}

export function calculateMonthlyLivingExpense(params: {
  period: number;
  lifestyleTier: LifestyleTier;
  householdType: 'SINGLE' | 'FAMILY';
  isBurnout: boolean;
  isHomeless: boolean;
}): number {
  const inf = getInflationFactor(params.period);
  const tierMult = LIFESTYLE_CONFIG[params.lifestyleTier].expense_mult;
  const householdMult = params.householdType === 'FAMILY' ? 1.15 : 1.0;
  let total = Math.round(INITIAL_MONTHLY_LIVING_EXPENSE * inf * tierMult * householdMult);
  if (params.isBurnout) total += 500_000;
  if (params.isHomeless) total += Math.round(MINIMUM_HOUSING_EXPENSE * inf);
  return total;
}

export function getConditionGrade(score: number): ConditionGrade {
  if (score >= 90) return 'S';
  if (score >= 75) return 'A';
  if (score >= 55) return 'B';
  return 'C';
}

export function getConditionQolBonus(grade: ConditionGrade): number {
  switch (grade) {
    case 'S':
      return 8;
    case 'A':
      return 4;
    case 'B':
      return 0;
    case 'C':
      return -5;
  }
}

export function formatGameDate(period: number): {
  year: number;
  month: number;
  age: number;
  yearMonthText: string;
  ageText: string;
} {
  const p = Math.max(0, Math.min(TOTAL_PERIODS, Math.floor(period)));
  const startYear = 2026;
  const year = startYear + Math.floor(p / 12);
  const month = (p % 12) + 1;
  const age = 30 + Math.floor(p / 12);
  return {
    year,
    month,
    age,
    yearMonthText: `${year}년 ${month}월`,
    ageText: `${age}세`,
  };
}

export function formatKrwShort(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(Math.round(amount));
  if (abs >= 100_000_000) {
    const eok = Math.floor(abs / 100_000_000);
    const man = Math.round((abs % 100_000_000) / 10_000);
    if (man === 0) return `${sign}${eok}억 원`;
    return `${sign}${eok}억 ${man.toLocaleString('ko-KR')}만 원`;
  }
  if (abs >= 10_000) {
    const man = Math.round(abs / 10_000);
    return `${sign}${man.toLocaleString('ko-KR')}만 원`;
  }
  return `${sign}${abs.toLocaleString('ko-KR')}원`;
}

export function formatKrwExact(amount: number): string {
  return `${Math.round(amount).toLocaleString('ko-KR')}원`;
}

export function getGuMasteryLevel(researchCount: number): number {
  if (researchCount >= 12) return 5;
  if (researchCount >= 8) return 4;
  if (researchCount >= 5) return 3;
  if (researchCount >= 2) return 2;
  if (researchCount >= 1) return 1;
  return 0;
}
