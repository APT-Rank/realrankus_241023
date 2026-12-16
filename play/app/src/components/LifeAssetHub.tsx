import React, { useState } from 'react';
import {
  Briefcase,
  Coffee,
  Flame,
  Hammer,
  Home,
  KeyRound,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react';
import {
  CAREER_TITLES,
  LIFESTYLE_CONFIG,
  MAX_ACTION_POINTS,
  formatGameDate,
  formatKrwExact,
  formatKrwShort,
  getInflationFactor,
} from '../engine/economy';
import { calculateTransactionFee } from '../engine/feeCalculator';
import type {
  LifestyleTier,
  PlayerState,
  PropertyCareTier,
  PropertyOwnership,
  SecondaryListing,
  SeoulProperty,
} from '../engine/types';
import { AptBuildingSvg, MascotAvatar } from './MascotAvatar';

interface LifeAssetHubProps {
  player: PlayerState;
  propertyMap: Map<string, SeoulProperty>;
  secondaryPrices: Record<string, { price: number; period: number }>;
  myActiveListings: SecondaryListing[];
  busy: boolean;
  onCareerStudy: () => Promise<void>;
  onRest: () => Promise<void>;
  onChangeLifestyle: (tier: LifestyleTier) => Promise<void>;
  onPropertyCare: (ownershipId: string, tier: PropertyCareTier) => Promise<void>;
  onCreateListing: (own: PropertyOwnership, askingPrice: number) => Promise<void>;
  onCancelListing: (listing: SecondaryListing) => Promise<void>;
  onCreateLease: (
    own: PropertyOwnership,
    leaseType: 'JEONSE' | 'RENT',
    deposit: number,
    monthlyRent: number
  ) => Promise<void>;
  onGoToMap: () => void;
}

export const LifeAssetHub: React.FC<LifeAssetHubProps> = ({
  player,
  propertyMap,
  secondaryPrices,
  myActiveListings,
  busy,
  onCareerStudy,
  onRest,
  onChangeLifestyle,
  onPropertyCare,
  onCreateListing,
  onCancelListing,
  onCreateLease,
  onGoToMap,
}) => {
  const [sellTargetId, setSellTargetId] = useState<string | null>(null);
  const [sellPriceInput, setSellPriceInput] = useState<number>(0);
  const [leaseTargetId, setLeaseTargetId] = useState<string | null>(null);
  const [leaseType, setLeaseType] = useState<'RENT' | 'JEONSE'>('RENT');
  const [leaseDeposit, setLeaseDeposit] = useState<number>(50_000_000);
  const [leaseMonthly, setLeaseMonthly] = useState<number>(1_800_000);

  const period = player.last_processed_period;
  const inf = getInflationFactor(period);
  const dateInfo = formatGameDate(period);
  const activeOwnerships = (player.ownerships || []).filter((o) => o.status === 'ACTIVE');
  const activeLoans = (player.loans || []).filter((l) => l.status === 'ACTIVE');

  const mood =
    player.burnout_remaining_months > 0
      ? 'burnout'
      : player.stress_score >= 65
      ? 'tired'
      : player.qol_score >= 70
      ? 'happy'
      : 'normal';

  const careerCost = Math.round(500_000 * inf);
  const restCost = Math.round(300_000 * inf);

  return (
    <div className="space-y-4">
      {/* Top Character & Life Status Row */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* Character Card */}
        <div className="ac-card p-5 flex flex-col justify-between">
          <div className="flex items-center gap-4">
            <MascotAvatar avatarId={player.avatar_id} mood={mood} size={74} />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xl text-[#4A3728]">{player.nickname}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#FFF3B0] text-[#9A6700] text-xs font-bold">
                  {dateInfo.ageText}
                </span>
              </div>
              <div className="text-xs text-[#357A3B] font-bold mt-0.5">
                Lv.{player.career_level} {CAREER_TITLES[player.career_level - 1]} ·{' '}
                {player.household_type === 'FAMILY' ? '👨‍👩‍👧 가족 가구' : '🌱 1인 가구'}
              </div>
              <div className="mt-2 w-40">
                <div className="flex justify-between text-[11px] text-[#7B624E]">
                  <span>커리어 경험치</span>
                  <span>{player.career_xp}/100</span>
                </div>
                <div className="h-2 rounded-full bg-[#EFE3CC] overflow-hidden mt-0.5">
                  <div
                    className="h-full bg-[#66BB6A] rounded-full transition-all"
                    style={{ width: `${Math.min(100, player.career_xp)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Gauges */}
          <div className="mt-4 space-y-2.5">
            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span className="text-[#357A3B]">😊 행복도 (QoL)</span>
                <span>{player.qol_score} / 100</span>
              </div>
              <div className="h-2.5 rounded-full bg-[#EFE3CC] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#7BC96F] to-[#43A047] rounded-full transition-all"
                  style={{ width: `${player.qol_score}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span className={player.stress_score >= 70 ? 'text-[#D84315]' : 'text-[#8D6E63]'}>
                  💦 스트레스 {player.burnout_remaining_months > 0 ? `(번아웃 ${player.burnout_remaining_months}개월)` : ''}
                </span>
                <span>{player.stress_score} / 100</span>
              </div>
              <div className="h-2.5 rounded-full bg-[#EFE3CC] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    player.stress_score >= 75 ? 'bg-[#F47C7C]' : 'bg-[#FFB74D]'
                  }`}
                  style={{ width: `${player.stress_score}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Action Points (Effort Actions) */}
        <div className="ac-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-lg text-[#4A3728] flex items-center gap-1.5">
                <Sparkles className="w-5 h-5 text-[#E6A800]" />
                이번 달 노력 행동
              </h3>
              <span className="px-3 py-1 rounded-full bg-[#FFF3B0] border border-[#E0A11B] font-display text-sm text-[#7A5410]">
                ⚡ {player.action_points_available} / {MAX_ACTION_POINTS} AP
              </span>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={busy || player.action_points_available < 1 || player.burnout_remaining_months > 0}
                onClick={onCareerStudy}
                className="ac-btn ac-btn-green w-full py-2.5 px-4 text-sm justify-between"
              >
                <span className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4" />
                  커리어 자기계발 (연봉 영구↑)
                </span>
                <span className="text-xs opacity-90">1 AP · {formatKrwShort(careerCost)}</span>
              </button>

              <button
                type="button"
                disabled={busy || player.action_points_available < 1}
                onClick={onRest}
                className="ac-btn ac-btn-sky w-full py-2.5 px-4 text-sm justify-between"
              >
                <span className="flex items-center gap-2">
                  <Coffee className="w-4 h-4" />
                  한강 피크닉 & 휴식 (스트레스 -25)
                </span>
                <span className="text-xs opacity-90">1 AP · {formatKrwShort(restCost)}</span>
              </button>

              <button
                type="button"
                onClick={onGoToMap}
                className="ac-btn ac-btn-sun w-full py-2.5 px-4 text-sm justify-between"
              >
                <span className="flex items-center gap-2">
                  <Home className="w-4 h-4" />
                  서울 지도에서 임장 · 매수하기
                </span>
                <span className="text-xs">지도로 이동 →</span>
              </button>
            </div>
          </div>

          <p className="text-[11px] text-[#8D6E63] mt-3">
            매 게임 월마다 2 AP가 충전되며 최대 6 AP까지 모아둘 수 있어요!
          </p>
        </div>

        {/* Cashflow & FIRE Meter */}
        <div className="ac-card p-5 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-lg text-[#4A3728] flex items-center gap-1.5 mb-3">
              <TrendingUp className="w-5 h-5 text-[#43A047]" />
              자산 & 파이어(FIRE) 현황
            </h3>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#7B624E]">총 순자산</span>
                <strong className="font-display text-lg text-[#2F6F34]">
                  {formatKrwShort(player.net_worth)}
                </strong>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[#7B624E]">가용 현금 / 에스크로 잠금</span>
                <strong>
                  {formatKrwShort(player.cash_available)} / {formatKrwShort(player.cash_locked)}
                </strong>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[#7B624E]">보유 부동산 / 총 대출</span>
                <strong>
                  {formatKrwShort(player.property_value)} / {formatKrwShort(player.debt_total)}
                </strong>
              </div>
              <div className="border-t border-[#E8D9BE] my-2 pt-2 flex justify-between text-xs">
                <span className="text-[#7B624E]">월 근로소득 + 임대·연금</span>
                <strong className="text-[#2F6F34]">
                  +{formatKrwExact(player.last_monthly_income + player.last_monthly_passive_income)}
                </strong>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[#7B624E]">월 생활비 + 대출 상환</span>
                <strong className="text-[#C95941]">
                  -{formatKrwExact(player.last_monthly_expense + player.last_monthly_debt_service)}
                </strong>
              </div>
            </div>
          </div>

          <div className="mt-3 p-2.5 rounded-2xl bg-[#FFF6D6] border border-[#E6C567]">
            <div className="flex items-center justify-between text-xs font-bold text-[#7A5410] mb-1">
              <span className="flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-[#E65100]" />
                파이어(FIRE) 달성률
              </span>
              <span>{player.fire_rate}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#F3E2A9] overflow-hidden">
              <div
                className="h-full bg-[#FF8F00] rounded-full transition-all"
                style={{ width: `${Math.min(100, player.fire_rate)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Lifestyle Tier Selector (Spec 2.2.3) */}
      <div className="ac-card p-5">
        <h3 className="font-display text-lg text-[#4A3728] mb-3">
          🏡 나의 서울 생활 방식 (다음 달 정산부터 즉시 반영)
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {(['FRUGAL', 'STANDARD', 'COMFORT', 'LUXURY'] as LifestyleTier[]).map((tier) => {
            const cfg = LIFESTYLE_CONFIG[tier];
            const active = player.lifestyle_tier === tier;
            const estMonthly = Math.round(3_000_000 * inf * cfg.expense_mult);
            return (
              <button
                key={tier}
                type="button"
                disabled={busy}
                onClick={() => onChangeLifestyle(tier)}
                className={`p-3 rounded-2xl border-2 text-left transition-all ${
                  active
                    ? 'bg-[#FFF5CC] border-[#E0A11B] shadow-ac-sm'
                    : 'bg-[#FFFDF5] border-[#E7D7B9] hover:bg-[#FAF2DE]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-base text-[#4A3728]">
                    {cfg.emoji} {cfg.label_ko}
                  </span>
                  {active && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E0A11B] text-white font-bold">
                      적용중
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold text-[#357A3B] mt-1">
                  월 약 {formatKrwShort(estMonthly)}
                </div>
                <div className="text-[11px] text-[#7B624E] mt-0.5">{cfg.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* My Territory Village (Owned Apartments + Remodel + Lease + Sell) */}
      <div className="ac-card p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-lg text-[#4A3728]">
            🚩 내 서울 영역 ({activeOwnerships.length}채 보유 중)
          </h3>
          <button type="button" onClick={onGoToMap} className="ac-btn ac-btn-cream px-3 py-1.5 text-xs">
            + 새 단지 탐색하기
          </button>
        </div>

        {activeOwnerships.length === 0 ? (
          <div className="ac-card-soft p-8 text-center">
            <AptBuildingSvg grade="A" size={68} />
            <p className="font-display text-base text-[#5D4037] mt-2">
              아직 보유 중인 서울 아파트가 없어요!
            </p>
            <p className="text-xs text-[#7B624E] mt-1 mb-4">
              서울 지도에서 마음에 드는 자치구 마을로 들어가 첫 내 집을 마련해 보세요.
            </p>
            <button type="button" onClick={onGoToMap} className="ac-btn ac-btn-green px-5 py-2.5 text-sm">
              서울 지도 열기
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {activeOwnerships.map((own) => {
              const prop = propertyMap.get(own.property_id);
              const listing = myActiveListings.find(
                (l) => l.ownership_id === own.ownership_id && l.status === 'ACTIVE'
              );
              const currentRefPrice =
                secondaryPrices[own.property_id]?.price ?? own.acquisition_price;
              const isSellingThis = sellTargetId === own.ownership_id;
              const isLeasingThis = leaseTargetId === own.ownership_id;
              const sellFeePreview = calculateTransactionFee(
                sellPriceInput || currentRefPrice,
                prop?.representative_area_sqm ?? 84,
                'SECONDARY'
              );

              return (
                <div key={own.ownership_id} className="ac-card-soft p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <AptBuildingSvg grade={own.condition_grade} isOwned size={58} />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs px-2 py-0.5 rounded-full bg-[#E8F8E2] text-[#357A3B] font-bold">
                            {prop?.gu_name || '서울'}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-[#FFF3B0] text-[#9A6700] font-bold">
                            컨디션 {own.condition_grade} ({Math.round(own.condition_score)}점)
                          </span>
                        </div>
                        <div className="font-display text-base text-[#4A3728] mt-0.5">
                          {prop?.complex_name || own.property_id}
                        </div>
                        <div className="text-xs text-[#7B624E]">
                          매수가 {formatKrwShort(own.acquisition_price)} ·{' '}
                          {own.occupancy_status === 'OWNER_OCCUPIED'
                            ? '🏡 실거주 중'
                            : own.occupancy_status === 'RENT_OCCUPIED'
                            ? '💰 월세 임대 중'
                            : own.occupancy_status === 'JEONSE_OCCUPIED'
                            ? '🔑 전세 임대 중'
                            : '🌿 공실'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Property Care Buttons (1 AP) */}
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['BASIC', '정비', 2_000_000],
                        ['INTERIOR', '인테리어', 15_000_000],
                        ['FULL_REMODEL', '✨ 올수리', 35_000_000],
                      ] as const
                    ).map(([tier, label, baseCost]) => (
                      <button
                        key={tier}
                        type="button"
                        disabled={busy || player.action_points_available < 1}
                        onClick={() => onPropertyCare(own.ownership_id, tier)}
                        className="ac-btn ac-btn-cream px-2.5 py-1 text-xs"
                      >
                        <Hammer className="w-3 h-3" />
                        {label} ({formatKrwShort(Math.round(baseCost * inf))})
                      </button>
                    ))}
                  </div>

                  {/* Lease & Sell Controls */}
                  <div className="flex flex-wrap gap-2 pt-1 border-t border-[#E6D6BA]">
                    {listing ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCancelListing(listing)}
                        className="ac-btn ac-btn-peach px-3 py-1.5 text-xs"
                      >
                        매물 등록 취소 ({formatKrwShort(listing.asking_price)})
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setSellTargetId(isSellingThis ? null : own.ownership_id);
                            setLeaseTargetId(null);
                            setSellPriceInput(Math.round(currentRefPrice * 1.05));
                          }}
                          className="ac-btn ac-btn-sun px-3 py-1.5 text-xs"
                        >
                          <Tag className="w-3.5 h-3.5" />
                          2차 시장 매도하기
                        </button>
                        {own.occupancy_status !== 'RENT_OCCUPIED' &&
                          own.occupancy_status !== 'JEONSE_OCCUPIED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setLeaseTargetId(isLeasingThis ? null : own.ownership_id);
                                setSellTargetId(null);
                              }}
                              className="ac-btn ac-btn-sky px-3 py-1.5 text-xs"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              전세/월세 놓기
                            </button>
                          )}
                      </>
                    )}
                  </div>

                  {/* Inline Sell Form */}
                  {isSellingThis && (
                    <div className="p-3 rounded-xl bg-[#FFFDF5] border-2 border-[#E0A11B] space-y-2 text-xs">
                      <label className="block font-bold">희망 매도가 (원)</label>
                      <input
                        type="number"
                        step={10_000_000}
                        value={sellPriceInput}
                        onChange={(e) => setSellPriceInput(Number(e.target.value))}
                        className="w-full px-3 py-1.5 rounded-xl border border-[#D9C3A0] font-bold"
                      />
                      <div className="text-[#7B624E]">
                        매도자 수수료(75%): {formatKrwExact(sellFeePreview.seller_fee)} →{' '}
                        <strong className="text-[#2F6F34]">
                          예상 실수령액 {formatKrwShort(Math.max(0, sellPriceInput - sellFeePreview.seller_fee))}
                        </strong>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          await onCreateListing(own, sellPriceInput);
                          setSellTargetId(null);
                        }}
                        className="ac-btn ac-btn-green w-full py-2 text-xs"
                      >
                        이웃 시장에 매물 올리기
                      </button>
                    </div>
                  )}

                  {/* Inline Lease Form */}
                  {isLeasingThis && (
                    <div className="p-3 rounded-xl bg-[#FFFDF5] border-2 border-[#6AC2E6] space-y-2 text-xs">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setLeaseType('RENT')}
                          className={`flex-1 py-1.5 rounded-xl font-bold border ${
                            leaseType === 'RENT' ? 'bg-[#DCF2FC] border-[#4CA4C7]' : 'bg-white border-[#DFCAA8]'
                          }`}
                        >
                          월세 (현금흐름↑)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLeaseType('JEONSE');
                            setLeaseDeposit(Math.round(currentRefPrice * 0.55));
                          }}
                          className={`flex-1 py-1.5 rounded-xl font-bold border ${
                            leaseType === 'JEONSE' ? 'bg-[#DCF2FC] border-[#4CA4C7]' : 'bg-white border-[#DFCAA8]'
                          }`}
                        >
                          전세 (보증금 확보)
                        </button>
                      </div>
                      <div>
                        <label className="block text-[11px]">보증금 (원)</label>
                        <input
                          type="number"
                          step={10_000_000}
                          value={leaseDeposit}
                          onChange={(e) => setLeaseDeposit(Number(e.target.value))}
                          className="w-full px-3 py-1 rounded-xl border border-[#D9C3A0]"
                        />
                      </div>
                      {leaseType === 'RENT' && (
                        <div>
                          <label className="block text-[11px]">월세 (원/월)</label>
                          <input
                            type="number"
                            step={100_000}
                            value={leaseMonthly}
                            onChange={(e) => setLeaseMonthly(Number(e.target.value))}
                            className="w-full px-3 py-1 rounded-xl border border-[#D9C3A0]"
                          />
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          await onCreateLease(own, leaseType, leaseDeposit, leaseMonthly);
                          setLeaseTargetId(null);
                        }}
                        className="ac-btn ac-btn-sky w-full py-2 text-xs"
                      >
                        이웃 임차인과 24개월 계약 체결하기
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Loans List */}
      {activeLoans.length > 0 && (
        <div className="ac-card p-5">
          <h3 className="font-display text-base text-[#4A3728] mb-2.5">
            🏦 보유 주택담보대출 ({activeLoans.length}건)
          </h3>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {activeLoans.map((l) => {
              const prop = propertyMap.get(l.property_id);
              return (
                <div key={l.loan_id} className="ac-card-soft p-3 text-xs flex justify-between items-center">
                  <div>
                    <div className="font-bold text-[#4A3728]">
                      {prop?.complex_name || l.property_id}{' '}
                      {l.loan_type === 'JEONSE_DEFAULT_PENALTY' && (
                        <span className="text-[#C95941]">(역전세 페널티)</span>
                      )}
                    </div>
                    <div className="text-[#7B624E]">
                      잔액 {formatKrwShort(l.outstanding_principal)} · 금리 {(l.interest_rate * 100).toFixed(2)}% · 잔여 {l.remaining_months}개월
                    </div>
                  </div>
                  <div className="text-right font-bold text-[#C95941]">
                    {formatKrwExact(l.monthly_payment)}/월
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
