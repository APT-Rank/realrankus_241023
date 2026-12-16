import React, { useMemo, useState } from 'react';
import {
  CloudFog,
  Compass,
  Handshake,
  Heart,
  Home,
  Sparkles,
  Tag,
  Wallet,
} from 'lucide-react';
import {
  formatKrwExact,
  formatKrwShort,
  getInflationFactor,
  getMacroRegime,
} from '../engine/economy';
import { calculateTransactionFee } from '../engine/feeCalculator';
import {
  calculateDsrPercent,
  calculateMaxLoan,
  calculateMonthlyMortgagePayment,
} from '../engine/loan';
import type {
  PlayerState,
  SeasonState,
  SecondaryListing,
  SeoulProperty,
} from '../engine/types';
import { AptBuildingSvg } from './MascotAvatar';

interface PropertyDetailPanelProps {
  property: SeoulProperty | null;
  player: PlayerState;
  season: SeasonState;
  primaryClaimed: Record<string, { owner_id: string; nickname: string; price: number; period: number }>;
  activeListing: SecondaryListing | null;
  secondaryPrice: { price: number; period: number } | null;
  busy: boolean;
  onFieldResearch: (prop: SeoulProperty) => Promise<void>;
  onToggleWatch: (propId: string) => Promise<void>;
  onPurchasePrimary: (prop: SeoulProperty, loanAmount: number) => Promise<void>;
  onPurchaseSecondary: (listing: SecondaryListing, prop: SeoulProperty, loanAmount: number) => Promise<void>;
  onSubmitOffer: (listing: SecondaryListing, prop: SeoulProperty, offerPrice: number) => Promise<void>;
}

export const PropertyDetailPanel: React.FC<PropertyDetailPanelProps> = ({
  property,
  player,
  season,
  primaryClaimed,
  activeListing,
  secondaryPrice,
  busy,
  onFieldResearch,
  onToggleWatch,
  onPurchasePrimary,
  onPurchaseSecondary,
  onSubmitOffer,
}) => {
  const [mode, setMode] = useState<'INFO' | 'BUY' | 'OFFER'>('INFO');
  const [loanPercent, setLoanPercent] = useState(50);
  const [offerRatio, setOfferRatio] = useState(95);

  const period = player.last_processed_period;
  const regime = getMacroRegime(period, season.shock_start_period, season.shock_duration_months);
  const researchCost = Math.round(100_000 * getInflationFactor(period));

  const isOwnedByMe = useMemo(
    () =>
      Boolean(
        property &&
          (player.ownerships || []).some(
            (o) => o.status === 'ACTIVE' && o.property_id === property.property_id
          )
      ),
    [property, player.ownerships]
  );

  if (!property) {
    return (
      <div className="ac-card p-6 flex flex-col items-center justify-center text-center h-full min-h-[360px]">
        <AptBuildingSvg grade="S" isOwned size={84} />
        <h3 className="font-display text-xl text-[#4A3728] mt-3 mb-1">
          서울 지도에서 단지를 골라보세요!
        </h3>
        <p className="text-sm text-[#7B624E] max-w-xs leading-relaxed">
          25개 자치구 마을을 눌러 안으로 들어가면 실제 서울 아파트 단지를 임장하고,
          초기 분양을 받거나 이웃과 가격 협상을 할 수 있어요.
        </p>
      </div>
    );
  }

  const research = player.researches[property.property_id];
  const isResearched = Boolean(research && research.expires_period >= period);
  const isWatched = player.watchlist.includes(property.property_id);
  const claimedInfo = primaryClaimed[property.property_id];
  const canBuyPrimary =
    property.tradable &&
    Boolean(property.initial_price) &&
    period <= 11 &&
    !claimedInfo &&
    !isOwnedByMe;
  const canBuySecondary = Boolean(
    activeListing && activeListing.status === 'ACTIVE' && activeListing.seller_id !== player.player_id
  );

  const marketType: 'PRIMARY' | 'SECONDARY' = canBuySecondary ? 'SECONDARY' : 'PRIMARY';
  const tradePrice = canBuySecondary
    ? activeListing!.asking_price
    : property.initial_price ?? 0;

  const fee = calculateTransactionFee(
    tradePrice,
    property.representative_area_sqm ?? 84,
    marketType
  );
  const existingAnnualDebt = (player.loans || [])
    .filter((l) => l.status === 'ACTIVE')
    .reduce((sum, l) => sum + l.annual_debt_service, 0);
  const annualIncome = player.last_monthly_income * 12;

  const loanCalc = calculateMaxLoan({
    propertyPrice: tradePrice,
    transactionFee: fee.buyer_fee,
    annualIncome,
    existingAnnualDebtService: existingAnnualDebt,
    baseRate: regime.effective_base_rate,
    currentPeriod: period,
    ltvRatio: season.ltv_ratio,
    dsrLimitRatio: season.dsr_limit,
  });

  const selectedLoan = Math.round((loanCalc.max_loan * loanPercent) / 100);
  const monthlyPayment = calculateMonthlyMortgagePayment(
    selectedLoan,
    loanCalc.interest_rate,
    loanCalc.term_months
  );
  const cashNeeded = Math.max(0, tradePrice + fee.buyer_fee - selectedLoan);
  const cashAfter = player.cash_available - cashNeeded;
  const dsrAfter = calculateDsrPercent(
    existingAnnualDebt + monthlyPayment * 12,
    Math.max(1, annualIncome)
  );
  const canAfford = cashAfter >= 0;

  const offerPrice = activeListing
    ? Math.round((activeListing.asking_price * offerRatio) / 100 / 100_000) * 100_000
    : 0;

  // Deterministic pseudo-signals unlocked only when researched
  const seedNum = Number(property.property_id.replace(/\D/g, '').slice(-4) || 42);
  const watchNeighbors = 3 + (seedNum % 14);
  const rentalDemand = ['매우 높음 🔥', '활발함 🌿', '보통 ☁️'][seedNum % 3];

  return (
    <div className="ac-card p-4 sm:p-5 flex flex-col gap-3.5 h-full overflow-y-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <AptBuildingSvg
            grade={activeListing?.condition_grade || 'A'}
            isOwned={isOwnedByMe}
            size={60}
          />
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs px-2 py-0.5 rounded-full bg-[#E8F8E2] text-[#357A3B] font-bold">
                {property.gu_name} {property.legal_dong}
              </span>
              {property.han_river && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-[#DCF2FC] text-[#226685] font-bold">
                  🌊 한강변
                </span>
              )}
              {isOwnedByMe && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-[#FFF3B0] text-[#9A6700] font-bold">
                  🚩 내 영역
                </span>
              )}
            </div>
            <h3 className="font-display text-xl text-[#4A3728] mt-1 leading-tight">
              {property.complex_name}
            </h3>
            <p className="text-xs text-[#7B624E]">
              대표 {property.representative_area_pyeong ? `${property.representative_area_pyeong}평 (${property.representative_area_sqm}㎡)` : '정보 없음'} ·{' '}
              {property.closest_station ? `${property.closest_station}역` : ''} · {property.build_year ? `${property.build_year}년 준공` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleWatch(property.property_id)}
          className={`p-2 rounded-full border-2 transition-all ${
            isWatched
              ? 'bg-[#FFE5E5] border-[#F47C7C] text-[#E04B4B]'
              : 'bg-[#FFFDF5] border-[#DFCAA8] text-[#9A816B] hover:bg-[#FAF1DB]'
          }`}
          title="관심 단지 찜하기"
        >
          <Heart className="w-5 h-5" fill={isWatched ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Price Box */}
      <div className="ac-card-soft p-3.5 flex items-center justify-between">
        <div>
          <div className="text-xs text-[#7B624E] font-bold">
            {activeListing
              ? `🏷️ ${activeListing.seller_nickname}님의 2차 매물 호가 (${activeListing.condition_grade}등급)`
              : secondaryPrice
              ? '📊 최근 이웃 실거래가'
              : '🌱 초기 분양 기준가'}
          </div>
          <div className="font-display text-2xl text-[#2F6F34] mt-0.5">
            {tradePrice > 0
              ? formatKrwShort(tradePrice)
              : secondaryPrice
              ? formatKrwShort(secondaryPrice.price)
              : '거래 제외 단지'}
          </div>
        </div>
        <div className="text-right text-xs text-[#7B624E]">
          <div>입지 매력도</div>
          <div className="font-display text-lg text-[#E08A1E]">★ {property.value_score}</div>
        </div>
      </div>

      {/* Fog of War / Field Research Section */}
      <div
        className={`p-3.5 rounded-2xl border-2 ${
          isResearched
            ? 'bg-[#F0FAF0] border-[#8DD38E]'
            : 'bg-[#F4F2EC] border-dashed border-[#CBB89D]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="font-display text-sm text-[#4A3728] flex items-center gap-1.5">
            {isResearched ? (
              <>
                <Sparkles className="w-4 h-4 text-[#43A047]" />
                현장 임장 완료! (안개 해제)
              </>
            ) : (
              <>
                <CloudFog className="w-4 h-4 text-[#8D6E63]" />
                안개 속 단지 — 발품을 팔아볼까요?
              </>
            )}
          </div>
          {!isResearched && (
            <button
              type="button"
              disabled={busy || player.action_points_available < 1}
              onClick={() => onFieldResearch(property)}
              className="ac-btn ac-btn-sky px-3 py-1.5 text-xs"
            >
              <Compass className="w-3.5 h-3.5" />
              임장하기 (1 AP · {formatKrwShort(researchCost)})
            </button>
          )}
        </div>

        {isResearched ? (
          <div className="space-y-1.5 text-xs text-[#4A3728]">
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-white/80 p-2 rounded-xl border border-[#CBE8CB]">
                <span className="text-[#7B624E]">찜한 서울 이웃</span>
                <div className="font-bold text-sm">{watchNeighbors}명 관심</div>
              </div>
              <div className="bg-white/80 p-2 rounded-xl border border-[#CBE8CB]">
                <span className="text-[#7B624E]">전월세 대기 수요</span>
                <div className="font-bold text-sm">{rentalDemand}</div>
              </div>
            </div>
            {research.discovered_rumors.length > 0 ? (
              <div className="bg-[#FFF8DC] p-2.5 rounded-xl border border-[#E6C567] text-[#6E5023]">
                <div className="font-display text-xs mb-0.5">✨ 포착된 도시 개발 루머</div>
                {research.discovered_rumors.map((r, i) => (
                  <div key={i}>{r}</div>
                ))}
              </div>
            ) : (
              <div className="text-[#6E5E4F]">
                현재 이 구역은 조용하고 안정적인 주거 분위기예요. (만료까지 {research.expires_period - period}개월)
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-[#7B624E]">
            임장을 다녀오면 12개월간 숨겨진 전월세 수요, 찜한 이웃 수, 미공개 도시 개발 루머를 확인할 수 있어요!
          </p>
        )}
      </div>

      {/* Action Mode Buttons */}
      {mode === 'INFO' && (
        <div className="space-y-2 mt-auto">
          {isOwnedByMe ? (
            <div className="p-3 rounded-2xl bg-[#FFF6D6] border-2 border-[#E6C567] text-center text-sm font-display text-[#7A5410]">
              🏠 내가 보유 중인 소중한 서울 영역이에요! ‘내 인생·자산’ 탭에서 올수리·임대·매도를 할 수 있어요.
            </div>
          ) : canBuySecondary ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('BUY')}
                className="ac-btn ac-btn-green py-3 text-sm"
              >
                <Home className="w-4 h-4" />
                즉시 매수하기
              </button>
              <button
                type="button"
                onClick={() => setMode('OFFER')}
                className="ac-btn ac-btn-peach py-3 text-sm"
              >
                <Handshake className="w-4 h-4" />
                가격 제안 (네고)
              </button>
            </div>
          ) : canBuyPrimary ? (
            <button
              type="button"
              onClick={() => setMode('BUY')}
              className="ac-btn ac-btn-green py-3.5 text-base w-full"
            >
              <Home className="w-5 h-5" />
              초기 분양 매수 진행하기
            </button>
          ) : (
            <div className="p-3 rounded-2xl bg-[#F3ECE0] border border-[#DFCAA8] text-center text-xs text-[#7B624E]">
              {!property.tradable
                ? '초기 기준 실거래가 정보가 없어 거래에서 제외된 보존 단지예요.'
                : claimedInfo
                ? `이미 ${claimedInfo.nickname}님이 보유 중인 단지예요. 2차 매물이 올라오길 기다려 보세요!`
                : '초기 분양 기간(1년차)이 종료되었어요. 이웃이 내놓은 2차 매물을 찾아보세요!'}
            </div>
          )}
        </div>
      )}

      {/* BUY + LOAN SLIDER PANEL (Spec 3.4 & 3.5) */}
      {mode === 'BUY' && (canBuyPrimary || canBuySecondary) && (
        <div className="p-4 rounded-2xl bg-[#FFFDF5] border-2 border-[#7BC96F] space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-base text-[#2F6F34] flex items-center gap-1.5">
              <Wallet className="w-4 h-4" />
              자금 & 주택담보대출 설정
            </h4>
            <button
              type="button"
              onClick={() => setMode('INFO')}
              className="text-xs text-[#8D6E63] underline"
            >
              취소
            </button>
          </div>

          {/* Loan Slider */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-[#5D4037]">대출 금액 ({loanPercent}%)</span>
              <span className="font-display text-sm text-[#2F6F34]">
                {formatKrwShort(selectedLoan)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={loanPercent}
              onChange={(e) => setLoanPercent(Number(e.target.value))}
              className="w-full accent-[#58B962]"
            />
            <div className="flex justify-between gap-1 mt-1">
              {[0, 25, 50, 75, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setLoanPercent(pct)}
                  className={`flex-1 py-1 rounded-lg text-[11px] font-bold border ${
                    loanPercent === pct
                      ? 'bg-[#E8F8E2] border-[#58B962] text-[#2F6F34]'
                      : 'bg-[#FAF3E3] border-[#E3D2B4] text-[#7B624E]'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
            <div className="text-[11px] text-[#7B624E] mt-1.5">
              최대 대출 한도: <strong>{formatKrwShort(loanCalc.max_loan)}</strong> (LTV 70% · DSR 50% 자동 적용)
            </div>
          </div>

          {/* Exact Integer KRW Monthly Payment (Spec 3.4 Mandatory Rule!) */}
          <div className="p-3 rounded-xl bg-[#F5FBF2] border border-[#C3E6C3] text-xs space-y-1">
            <div className="font-display text-xs text-[#357A3B] mb-1">구매 후 예상 미리보기</div>
            <div className="flex justify-between">
              <span>매수 거래가</span>
              <strong>{formatKrwShort(tradePrice)}</strong>
            </div>
            <div className="flex justify-between">
              <span>매수자 거래비용 ({(fee.total_rate * 100).toFixed(2)}% 기준)</span>
              <strong>{formatKrwExact(fee.buyer_fee)}</strong>
            </div>
            <div className="flex justify-between">
              <span>월 원리금 상환액</span>
              <strong className="text-[#C95941]">
                {formatKrwExact(monthlyPayment)}/월
              </strong>
            </div>
            <div className="text-[11px] text-[#7B624E] text-right">
              금리 {(loanCalc.interest_rate * 100).toFixed(2)}% · 상환기간 {loanCalc.term_months}개월 · 예상 DSR {dsrAfter}%
            </div>
            <div className="border-t border-[#D3EBD3] pt-1.5 mt-1.5 flex justify-between text-sm">
              <span className="font-bold">필요 자기자본</span>
              <strong className={canAfford ? 'text-[#2F6F34]' : 'text-[#C95941]'}>
                {formatKrwShort(cashNeeded)}
              </strong>
            </div>
            <div className="flex justify-between text-[11px]">
              <span>구매 후 예상 가용 현금</span>
              <span className={canAfford ? 'text-[#357A3B] font-bold' : 'text-[#C95941] font-bold'}>
                {canAfford ? formatKrwShort(cashAfter) : `현금 ${formatKrwShort(Math.abs(cashAfter))} 부족`}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={busy || !canAfford}
            onClick={async () => {
              if (canBuySecondary && activeListing) {
                await onPurchaseSecondary(activeListing, property, selectedLoan);
              } else {
                await onPurchasePrimary(property, selectedLoan);
              }
              setMode('INFO');
            }}
            className="ac-btn ac-btn-green py-3 w-full text-base"
          >
            {busy ? '계약 체결 중...' : '최종 매수 확정하기!'}
          </button>
        </div>
      )}

      {/* P2P OFFER (NEGOTIATION) PANEL */}
      {mode === 'OFFER' && canBuySecondary && activeListing && (
        <div className="p-4 rounded-2xl bg-[#FFFDF5] border-2 border-[#FF9F87] space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-base text-[#C95941] flex items-center gap-1.5">
              <Tag className="w-4 h-4" />
              {activeListing.seller_nickname}님께 가격 제안하기
            </h4>
            <button
              type="button"
              onClick={() => setMode('INFO')}
              className="text-xs text-[#8D6E63] underline"
            >
              취소
            </button>
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span>제안 비율 (호가 대비 {offerRatio - 100 >= 0 ? `+${offerRatio - 100}%` : `${offerRatio - 100}%`})</span>
              <strong className="font-display text-sm text-[#C95941]">
                {formatKrwShort(offerPrice)}
              </strong>
            </div>
            <input
              type="range"
              min={85}
              max={105}
              step={1}
              value={offerRatio}
              onChange={(e) => setOfferRatio(Number(e.target.value))}
              className="w-full accent-[#FF8F75]"
            />
            <p className="text-[11px] text-[#7B624E] mt-1">
              호가 대비 -15% ~ +5% 범위로 제안할 수 있어요. 집주인이 수락하거나 역제안을 보낼 수 있습니다!
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              await onSubmitOffer(activeListing, property, offerPrice);
              setMode('INFO');
            }}
            className="ac-btn ac-btn-peach py-3 w-full text-base"
          >
            {busy ? '제안서 보내는 중...' : `${formatKrwShort(offerPrice)}에 네고 제안 보내기`}
          </button>
        </div>
      )}
    </div>
  );
};
