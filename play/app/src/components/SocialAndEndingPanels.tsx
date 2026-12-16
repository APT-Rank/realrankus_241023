import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Compass,
  Flag,
  Flame,
  Heart,
  MapPin,
  Shield,
  Sparkles,
  Tag,
  Trophy,
  Users,
} from 'lucide-react';
import {
  formatGameDate,
  formatKrwShort,
  getGuMasteryLevel,
  getMacroRegime,
} from '../engine/economy';
import { SEOUL_URBAN_DEV_EVENTS, getUrbanDevStage, type LifeEventDefinition } from '../engine/events';
import type {
  MarketPulse,
  PlayerState,
  SeasonState,
  SecondaryListing,
  SeoulDistrictSummary,
  SeoulProperty,
} from '../engine/types';
import type { LeaderboardEntry } from '../services/playService';
import { MascotAvatar } from './MascotAvatar';

export const HomeBriefingView: React.FC<{
  player: PlayerState;
  season: SeasonState;
  pulses: MarketPulse[];
  activeListingsCount: number;
  ownedGuCount: number;
  onGoToMap: () => void;
  onGoToLife: () => void;
  onOpenStorybook: () => void;
}> = ({
  player,
  season,
  pulses,
  activeListingsCount,
  ownedGuCount,
  onGoToMap,
  onGoToLife,
  onOpenStorybook,
}) => {
  const period = player.last_processed_period;
  const dateInfo = formatGameDate(period);
  const regime = getMacroRegime(period, season.shock_start_period, season.shock_duration_months);

  return (
    <div className="space-y-4">
      {/* Animal Crossing Morning Briefing Speech Card */}
      <div className="ac-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <MascotAvatar avatarId="squirrel" mood="happy" size={76} className="animate-float-slow" />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-3 py-0.5 rounded-full bg-[#E8F8E2] border border-[#7BC96F] font-display text-xs text-[#2F6F34]">
                📢 서울 모닝 브리핑 · {dateInfo.yearMonthText} ({dateInfo.ageText})
              </span>
              <span className="px-3 py-0.5 rounded-full bg-[#FFF6D6] border border-[#E6C567] font-bold text-xs text-[#7A5410]">
                {regime.weather_emoji} {regime.label_ko} · 기준금리 {(regime.effective_base_rate * 100).toFixed(2)}%
              </span>
            </div>
            <h2 className="font-display text-2xl text-[#4A3728] mb-1">
              안녕하세요, {player.nickname}님! 오늘도 서울 마을이 활기차요~
            </h2>
            <p className="text-sm text-[#6E5440] leading-relaxed">
              {player.last_briefing_summary}
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 mt-5">
          <button type="button" onClick={onGoToMap} className="ac-btn ac-btn-green py-3 text-sm">
            <Compass className="w-4 h-4" />
            서울 25개 구 지도 탐험하기
          </button>
          <button type="button" onClick={onGoToLife} className="ac-btn ac-btn-sun py-3 text-sm">
            <Sparkles className="w-4 h-4" />
            내 인생 · 자산 가꾸기
          </button>
          <button type="button" onClick={onOpenStorybook} className="ac-btn ac-btn-cream py-3 text-sm">
            <BookOpen className="w-4 h-4" />
            나의 30년 스토리북 보기
          </button>
        </div>
      </div>

      {/* Solo Territory Expansion Progress + Urban News */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="ac-card p-5 space-y-3">
          <h3 className="font-display text-lg text-[#4A3728] flex items-center gap-1.5">
            <Flag className="w-5 h-5 text-[#E6A800]" />
            나만의 서울 영역 확장
          </h3>
          <div className="ac-card-soft p-4">
            <div className="flex justify-between text-sm font-bold mb-1.5">
              <span>깃발을 꽂은 서울 자치구</span>
              <span className="text-[#2F6F34]">{ownedGuCount} / 25개 구</span>
            </div>
            <div className="h-3 rounded-full bg-[#EFE3CC] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#FFD966] to-[#66BB6A] rounded-full transition-all"
                style={{ width: `${Math.max(4, (ownedGuCount / 25) * 100)}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 mt-3 text-center text-xs">
              <div className="bg-white rounded-xl p-2 border border-[#E7D7B9]">
                <div className="text-[#7B624E]">보유 아파트</div>
                <div className="font-display text-base text-[#4A3728]">{player.property_count}채</div>
              </div>
              <div className="bg-white rounded-xl p-2 border border-[#E7D7B9]">
                <div className="text-[#7B624E]">임장 완료</div>
                <div className="font-display text-base text-[#2F6F34]">
                  {Object.keys(player.researches).length}곳
                </div>
              </div>
              <div className="bg-white rounded-xl p-2 border border-[#E7D7B9]">
                <div className="text-[#7B624E]">획득 칭호</div>
                <div className="font-display text-base text-[#D98200]">
                  {player.unlocked_titles.length}개
                </div>
              </div>
            </div>
          </div>

          <div className="text-xs text-[#7B624E]">
            현재 서울 2차 시장에 <strong>{activeListingsCount}건</strong>의 이웃 매물이 올라와 있어요!
          </div>
        </div>

        {/* Seoul Urban Development News & Recent Pulses */}
        <div className="ac-card p-5 space-y-3">
          <h3 className="font-display text-lg text-[#4A3728]">📰 서울 마을 소식 & 최근 거래</h3>
          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
            {SEOUL_URBAN_DEV_EVENTS.filter((ev) => {
              const st = getUrbanDevStage(ev, period);
              return st === 'REVIEW' || st === 'CONSTRUCTION' || st === 'COMPLETE';
            }).map((ev) => {
              const st = getUrbanDevStage(ev, period);
              return (
                <div key={ev.id} className="p-2.5 rounded-xl bg-[#FFF8DC] border border-[#E6C567] text-xs">
                  <span className="font-bold text-[#9A6700]">
                    [{ev.gu_name} · {st === 'COMPLETE' ? '완공 ✨' : st === 'CONSTRUCTION' ? '착공 🏗️' : '검토 📋'}]
                  </span>{' '}
                  {ev.news_headline}
                </div>
              );
            })}
            {pulses.slice(0, 5).map((p) => (
              <div key={p.pulse_id} className="p-2.5 rounded-xl bg-[#FAF3E3] border border-[#E7D7B9] text-xs flex justify-between gap-2">
                <span>
                  🏠 <strong>{p.gu_name} {p.complex_name}</strong> ({p.buyer_nickname}님 매수)
                </span>
                <strong className="text-[#2F6F34] shrink-0">{formatKrwShort(p.price)}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const DistrictsDirectoryView: React.FC<{
  districts: SeoulDistrictSummary[];
  player: PlayerState;
  ownedCountByGu: Record<string, number>;
  onSelectGuOnMap: (guName: string) => void;
}> = ({ districts, player, ownedCountByGu, onSelectGuOnMap }) => {
  const zones = ['강남권', '한강벨트', '도심권', '동북권', '서북권', '서남권'];
  return (
    <div className="space-y-4">
      {zones.map((zone) => {
        const list = districts.filter((d) => d.zone === zone);
        if (list.length === 0) return null;
        return (
          <div key={zone} className="ac-card p-4 sm:p-5">
            <h3 className="font-display text-lg text-[#4A3728] mb-3 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#43A047]" />
              {zone} ({list.length}개 자치구)
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {list.map((d) => {
                const owned = ownedCountByGu[d.gu_name] || 0;
                const mastery = getGuMasteryLevel(player.gu_mastery[d.gu_name] || 0);
                return (
                  <button
                    key={d.gu_code}
                    type="button"
                    onClick={() => onSelectGuOnMap(d.gu_name)}
                    className={`p-3 rounded-2xl border-2 text-left transition-all hover:scale-[1.02] ${
                      owned > 0
                        ? 'bg-[#FFF5CC] border-[#E0A11B]'
                        : 'bg-[#FFFDF5] border-[#E7D7B9] hover:bg-[#FAF2DE]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base text-[#4A3728]">{d.gu_name}</span>
                      {owned > 0 ? (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-[#FFB300] text-white font-bold">
                          🚩 {owned}채
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#8D6E63]">숙련 Lv.{mastery}</span>
                      )}
                    </div>
                    <div className="text-xs font-bold text-[#2F6F34] mt-1">
                      평균 {formatKrwShort(d.avg_price)}
                    </div>
                    <div className="text-[11px] text-[#7B624E] mt-0.5">
                      {d.normal_count}개 거래가능 단지 · {d.dong_count}개 법정동
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const NeighborsFeedView: React.FC<{
  pulses: MarketPulse[];
  activeListings: SecondaryListing[];
  propertyMap: Map<string, SeoulProperty>;
  onJumpToProperty: (prop: SeoulProperty) => void;
}> = ({ pulses, activeListings, propertyMap, onJumpToProperty }) => {
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <div className="ac-card p-5">
        <h3 className="font-display text-lg text-[#4A3728] flex items-center gap-1.5 mb-3">
          <Tag className="w-5 h-5 text-[#FF8F75]" />
          이웃이 내놓은 2차 매물 ({activeListings.length}건)
        </h3>
        <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
          {activeListings.map((l) => {
            const prop = propertyMap.get(l.property_id);
            if (!prop) return null;
            return (
              <div
                key={l.listing_id}
                className="ac-card-soft p-3.5 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[#FFE3DB] text-[#C95941] font-bold">
                      {prop.gu_name}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[#FFF3B0] text-[#9A6700] font-bold">
                      컨디션 {l.condition_grade}
                    </span>
                  </div>
                  <div className="font-display text-base text-[#4A3728] mt-1">
                    {prop.complex_name}
                  </div>
                  <div className="text-xs text-[#7B624E]">
                    판매자: {l.seller_nickname} · 호가{' '}
                    <strong className="text-[#2F6F34]">{formatKrwShort(l.asking_price)}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onJumpToProperty(prop)}
                  className="ac-btn ac-btn-green px-3.5 py-2 text-xs shrink-0"
                >
                  보러가기
                </button>
              </div>
            );
          })}
          {activeListings.length === 0 && (
            <div className="text-center py-8 text-sm text-[#8D6E63]">
              현재 등록된 2차 매물이 없어요 🌿
            </div>
          )}
        </div>
      </div>

      <div className="ac-card p-5">
        <h3 className="font-display text-lg text-[#4A3728] flex items-center gap-1.5 mb-3">
          <Users className="w-5 h-5 text-[#43A047]" />
          실시간 서울 이웃 거래 소식
        </h3>
        <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
          {pulses.map((p) => (
            <div key={p.pulse_id} className="p-3 rounded-2xl bg-[#FFFDF5] border border-[#E7D7B9] text-xs">
              <div className="flex justify-between items-center">
                <span className="font-bold text-[#4A3728]">
                  {p.market_type === 'SECONDARY' ? '🤝 이웃 거래' : '🌱 초기 분양'} · {p.gu_name}{' '}
                  {p.complex_name}
                </span>
                <strong className="text-[#2F6F34]">{formatKrwShort(p.price)}</strong>
              </div>
              <div className="text-[#7B624E] mt-1">
                매수: {p.buyer_nickname} ← 매도: {p.seller_nickname}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const HallOfFameView: React.FC<{
  leaderboard: LeaderboardEntry[];
  player: PlayerState;
}> = ({ leaderboard, player }) => {
  const [track, setTrack] = useState<'NET_WORTH' | 'TERRITORY' | 'FIRE' | 'QOL' | 'SURVIVOR'>(
    'NET_WORTH'
  );

  const sorted = [...leaderboard].sort((a, b) => {
    if (track === 'NET_WORTH') return b.net_worth - a.net_worth;
    if (track === 'TERRITORY') return b.territory_gu_count - a.territory_gu_count || b.property_count - a.property_count;
    if (track === 'FIRE') return b.fire_rate - a.fire_rate;
    if (track === 'QOL') return b.avg_qol - a.avg_qol;
    return (b.shock_min_net_worth ?? b.net_worth) - (a.shock_min_net_worth ?? a.net_worth);
  });

  return (
    <div className="space-y-4">
      <div className="ac-card p-5">
        <h3 className="font-display text-xl text-[#4A3728] flex items-center gap-2 mb-3">
          <Trophy className="w-6 h-6 text-[#E6A800]" />
          서울 30년 명예의 전당
        </h3>
        <div className="flex flex-wrap gap-2 mb-4">
          {[
            { id: 'NET_WORTH', label: '자산의 탑', icon: Trophy },
            { id: 'TERRITORY', label: '서울 영역왕', icon: Flag },
            { id: 'FIRE', label: '파이어 클럽', icon: Flame },
            { id: 'QOL', label: '행복한 서울러', icon: Heart },
            { id: 'SURVIVOR', label: '위기의 생존자', icon: Shield },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTrack(t.id as typeof track)}
                className={`ac-btn px-3.5 py-2 text-xs ${
                  track === t.id ? 'ac-btn-sun' : 'ac-btn-cream'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          {sorted.slice(0, 15).map((entry, idx) => {
            const isMe = entry.player_id === player.player_id;
            return (
              <div
                key={entry.player_id}
                className={`p-3 rounded-2xl border-2 flex items-center justify-between gap-3 ${
                  isMe ? 'bg-[#FFF5CC] border-[#E0A11B]' : 'bg-[#FFFDF5] border-[#E7D7B9]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="font-display text-lg w-7 text-center text-[#8D6E63]">
                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}`}
                  </span>
                  <MascotAvatar avatarId={entry.avatar_id} size={42} />
                  <div>
                    <div className="font-display text-sm text-[#4A3728] flex items-center gap-1.5">
                      {entry.nickname}
                      {isMe && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#58B962] text-white">
                          나
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#7B624E]">
                      {entry.age_years}세 · 보유 {entry.property_count}채 · 영역 {entry.territory_gu_count}개 구 · 커리어 Lv.{entry.career_level}
                    </div>
                  </div>
                </div>
                <div className="text-right font-display text-base text-[#2F6F34]">
                  {track === 'NET_WORTH' && formatKrwShort(entry.net_worth)}
                  {track === 'TERRITORY' && `${entry.territory_gu_count}개 구 (${entry.property_count}채)`}
                  {track === 'FIRE' && `FIRE ${entry.fire_rate}%`}
                  {track === 'QOL' && `행복 ${entry.avg_qol}점`}
                  {track === 'SURVIVOR' && formatKrwShort(entry.shock_min_net_worth ?? entry.net_worth)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* My Titles Collection */}
      <div className="ac-card p-5">
        <h3 className="font-display text-lg text-[#4A3728] flex items-center gap-1.5 mb-3">
          <Award className="w-5 h-5 text-[#E6A800]" />
          내가 해금한 칭호 ({player.unlocked_titles.length}개)
        </h3>
        <div className="flex flex-wrap gap-2">
          {player.unlocked_titles.map((title) => (
            <span
              key={title}
              className="px-3.5 py-1.5 rounded-full bg-[#FFF3B0] border-2 border-[#E6C567] font-display text-sm text-[#7A5410]"
            >
              🏅 {title}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

export const GameGuideView: React.FC = () => (
  <div className="ac-card p-6 space-y-4 text-sm text-[#5D4037] leading-relaxed">
    <h2 className="font-display text-2xl text-[#4A3728]">📖 서울 30년 마을 플레이 가이드</h2>
    <div className="grid md:grid-cols-2 gap-4">
      <div className="ac-card-soft p-4 space-y-1.5">
        <h3 className="font-display text-base text-[#2F6F34]">1. 매일의 노력 (행동 에너지 AP)</h3>
        <p>매 게임 월마다 <strong>2 AP</strong>(최대 6 AP 적립)가 주어져요. 자기계발로 연봉을 올리고, 서울 25개 구를 임장해 안개를 걷고, 내 집을 올수리해 컨디션 S등급으로 가꿔보세요!</p>
      </div>
      <div className="ac-card-soft p-4 space-y-1.5">
        <h3 className="font-display text-base text-[#2F6F34]">2. 솔로 영역 확장 & 이웃 P2P 시장</h3>
        <p>1년차에는 초기 분양으로 첫 집을 마련하고, 이후에는 서울 이웃들과 실시간 2차 매매·가격 협상(네고)·전월세 임대를 통해 나만의 서울 영역을 넓혀가요.</p>
      </div>
      <div className="ac-card-soft p-4 space-y-1.5">
        <h3 className="font-display text-base text-[#2F6F34]">3. 주택담보대출 & 거래비용</h3>
        <p>LTV 70%와 DSR 50% 한도 안에서 대출 슬라이더를 자유롭게 조절할 수 있어요. 2차 거래 수수료는 매도자 75%, 매수자 25%로 자동 분담됩니다.</p>
      </div>
      <div className="ac-card-soft p-4 space-y-1.5">
        <h3 className="font-display text-base text-[#2F6F34]">4. 행복도와 번아웃 관리</h3>
        <p>극한 짠테크와 영끌(DSR 35% 초과)은 스트레스를 높여요. 스트레스 90 도달 시 번아웃이 오니 여유로운 생활과 한강 피크닉으로 균형을 지켜주세요!</p>
      </div>
    </div>
  </div>
);

export const LifeEventModal: React.FC<{
  event: LifeEventDefinition;
  busy: boolean;
  onChoose: (optionId: string) => Promise<void>;
}> = ({ event, busy, onChoose }) => (
  <div className="fixed inset-0 z-50 bg-[#3B2B1E]/55 backdrop-blur-sm flex items-center justify-center p-4">
    <div className="ac-card max-w-lg w-full p-6 space-y-4">
      <div className="flex items-center gap-3">
        <MascotAvatar avatarId="squirrel" mood="happy" size={58} />
        <div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#FFF3B0] text-[#9A6700] text-xs font-bold">
            ✨ 인생 분기점 · {event.age_label}
          </span>
          <h3 className="font-display text-xl text-[#4A3728] mt-1">{event.title}</h3>
        </div>
      </div>
      <p className="text-sm text-[#6E5440]">{event.story}</p>
      <div className="space-y-2.5">
        {event.options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            disabled={busy}
            onClick={() => onChoose(opt.id)}
            className="w-full text-left p-3.5 rounded-2xl bg-[#FFFDF5] border-2 border-[#D9C3A0] hover:bg-[#FFF5CC] hover:border-[#E0A11B] transition-all"
          >
            <div className="font-display text-base text-[#4A3728]">{opt.label}</div>
            <div className="text-xs text-[#6E5440] mt-0.5">{opt.desc}</div>
            <div className="text-xs font-bold text-[#2F6F34] mt-1">→ {opt.effectSummary}</div>
          </button>
        ))}
      </div>
    </div>
  </div>
);

export const StorybookModal: React.FC<{
  player: PlayerState;
  ownedGus: string[];
  onClose: () => void;
}> = ({ player, ownedGus, onClose }) => {
  const avgQol =
    player.qol_months_counted > 0
      ? (player.qol_cumulative_sum / player.qol_months_counted).toFixed(1)
      : player.qol_score;
  const persona =
    player.fire_rate >= 80
      ? '월세 파이프라인 건축가'
      : ownedGus.some((g) => ['강남구', '서초구', '송파구', '용산구'].includes(g))
      ? '한강·강남 직진 승부사'
      : Object.keys(player.researches).length >= 5
      ? '신중한 서울 발품파'
      : '워라밸 수호자';

  return (
    <div className="fixed inset-0 z-50 bg-[#3B2B1E]/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="ac-card max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="text-center">
          <span className="px-3 py-1 rounded-full bg-[#FFF3B0] text-[#9A6700] font-display text-xs">
            📖 나의 서울 30년 인생 스토리북
          </span>
          <h2 className="font-display text-2xl text-[#4A3728] mt-2">
            {player.nickname}님의 서울러 타입: <span className="text-[#2F6F34]">{persona}</span>
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div className="ac-card-soft p-3">
            <div className="text-xs text-[#7B624E]">현재 순자산</div>
            <div className="font-display text-base text-[#2F6F34]">{formatKrwShort(player.net_worth)}</div>
          </div>
          <div className="ac-card-soft p-3">
            <div className="text-xs text-[#7B624E]">서울 영역</div>
            <div className="font-display text-base text-[#D98200]">{ownedGus.length}개 구</div>
          </div>
          <div className="ac-card-soft p-3">
            <div className="text-xs text-[#7B624E]">평균 행복도</div>
            <div className="font-display text-base text-[#4A3728]">{avgQol}점</div>
          </div>
          <div className="ac-card-soft p-3">
            <div className="text-xs text-[#7B624E]">FIRE 달성률</div>
            <div className="font-display text-base text-[#E65100]">{player.fire_rate}%</div>
          </div>
        </div>

        <div className="ac-card-soft p-4">
          <div className="font-display text-sm text-[#4A3728] mb-2">🚩 내가 발자취를 남긴 서울 자치구</div>
          {ownedGus.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {ownedGus.map((g) => (
                <span key={g} className="px-2.5 py-1 rounded-full bg-[#E8F8E2] border border-[#7BC96F] text-xs font-bold text-[#2F6F34]">
                  {g}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#7B624E]">아직 첫 내 집을 마련하기 전이에요. 앞으로의 여정이 기대돼요!</p>
          )}
        </div>

        <div className="ac-card-soft p-4">
          <div className="font-display text-sm text-[#4A3728] mb-2">🏅 획득한 칭호</div>
          <div className="flex flex-wrap gap-1.5">
            {player.unlocked_titles.map((t) => (
              <span key={t} className="px-2.5 py-1 rounded-full bg-[#FFF3B0] text-xs font-bold text-[#7A5410]">
                {t}
              </span>
            ))}
          </div>
        </div>

        <button type="button" onClick={onClose} className="ac-btn ac-btn-green w-full py-3 text-base">
          스토리북 덮고 계속 플레이하기
        </button>
      </div>
    </div>
  );
};
