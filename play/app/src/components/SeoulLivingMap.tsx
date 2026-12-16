import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CloudFog,
  Compass,
  Flag,
  Heart,
  Home,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { formatKrwShort, getGuMasteryLevel, getMacroRegime } from '../engine/economy';
import { SEOUL_URBAN_DEV_EVENTS, getUrbanDevStage } from '../engine/events';
import type {
  MarketPulse,
  PlayerState,
  SeasonState,
  SecondaryListing,
  SeoulDistrictSummary,
  SeoulProperty,
} from '../engine/types';

interface SeoulLivingMapProps {
  districts: SeoulDistrictSummary[];
  properties: SeoulProperty[];
  player: PlayerState;
  season: SeasonState;
  primaryClaimed: Record<string, { owner_id: string; nickname: string; price: number; period: number }>;
  activeListings: SecondaryListing[];
  pulses: MarketPulse[];
  secondaryPrices: Record<string, { price: number; period: number }>;
  selectedGu: string | null;
  selectedPropertyId: string | null;
  onSelectGu: (guName: string | null) => void;
  onSelectProperty: (prop: SeoulProperty) => void;
}

// Bounding box of Seoul coordinates for clean SVG projection
const SEOUL_MIN_X = 126.78;
const SEOUL_MAX_X = 127.19;
const SEOUL_MIN_Y = 37.43;
const SEOUL_MAX_Y = 37.70;

function projectSeoul(x: number, y: number, w = 860, h = 620) {
  const px = 70 + ((x - SEOUL_MIN_X) / (SEOUL_MAX_X - SEOUL_MIN_X)) * (w - 140);
  const py = h - 60 - ((y - SEOUL_MIN_Y) / (SEOUL_MAX_Y - SEOUL_MIN_Y)) * (h - 120);
  return { px, py };
}

export const SeoulLivingMap: React.FC<SeoulLivingMapProps> = ({
  districts,
  properties,
  player,
  season,
  primaryClaimed,
  activeListings,
  pulses,
  secondaryPrices,
  selectedGu,
  selectedPropertyId,
  onSelectGu,
  onSelectProperty,
}) => {
  const [layerMode, setLayerMode] = useState<'TERRITORY' | 'PULSE' | 'FOG' | 'DEV'>('TERRITORY');
  const [filterMode, setFilterMode] = useState<'ALL' | 'OPEN' | 'SECONDARY' | 'MINE' | 'RESEARCHED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const period = player.last_processed_period;
  const regime = getMacroRegime(period, season.shock_start_period, season.shock_duration_months);

  const ownedPropIds = useMemo(
    () => new Set((player.ownerships || []).filter((o) => o.status === 'ACTIVE').map((o) => o.property_id)),
    [player.ownerships]
  );

  const ownedCountByGu = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of properties) {
      if (ownedPropIds.has(p.property_id)) {
        map[p.gu_name] = (map[p.gu_name] || 0) + 1;
      }
    }
    return map;
  }, [properties, ownedPropIds]);

  const listingByPropId = useMemo(() => {
    const map = new Map<string, SecondaryListing>();
    for (const l of activeListings) {
      if (l.status === 'ACTIVE') map.set(l.property_id, l);
    }
    return map;
  }, [activeListings]);

  const listingCountByGu = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of activeListings) {
      if (l.status !== 'ACTIVE') continue;
      const prop = properties.find((p) => p.property_id === l.property_id);
      if (prop) map[prop.gu_name] = (map[prop.gu_name] || 0) + 1;
    }
    return map;
  }, [activeListings, properties]);

  const guProperties = useMemo(() => {
    if (!selectedGu) return [];
    const q = searchQuery.trim().toLowerCase();
    return properties
      .filter((p) => p.gu_name === selectedGu)
      .filter((p) => {
        if (q && !p.complex_name.toLowerCase().includes(q) && !p.legal_dong.toLowerCase().includes(q)) {
          return false;
        }
        if (filterMode === 'OPEN') {
          return p.tradable && period <= 11 && !primaryClaimed[p.property_id];
        }
        if (filterMode === 'SECONDARY') {
          return listingByPropId.has(p.property_id);
        }
        if (filterMode === 'MINE') {
          return ownedPropIds.has(p.property_id) || player.watchlist.includes(p.property_id);
        }
        if (filterMode === 'RESEARCHED') {
          const rec = player.researches[p.property_id];
          return Boolean(rec && rec.expires_period >= period);
        }
        return true;
      })
      .sort((a, b) => {
        const aMine = ownedPropIds.has(a.property_id) ? 1 : 0;
        const bMine = ownedPropIds.has(b.property_id) ? 1 : 0;
        if (aMine !== bMine) return bMine - aMine;
        const aList = listingByPropId.has(a.property_id) ? 1 : 0;
        const bList = listingByPropId.has(b.property_id) ? 1 : 0;
        if (aList !== bList) return bList - aList;
        return (b.value_score || 0) - (a.value_score || 0);
      });
  }, [
    selectedGu,
    properties,
    searchQuery,
    filterMode,
    period,
    primaryClaimed,
    listingByPropId,
    ownedPropIds,
    player.watchlist,
    player.researches,
  ]);

  // Compute local bounding box for zoomed-in district village view
  const guBounds = useMemo(() => {
    if (!selectedGu || guProperties.length === 0) {
      return { minX: 126.9, maxX: 127.1, minY: 37.48, maxY: 37.58 };
    }
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (const p of guProperties) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const padX = Math.max(0.008, (maxX - minX) * 0.14);
    const padY = Math.max(0.006, (maxY - minY) * 0.16);
    return { minX: minX - padX, maxX: maxX + padX, minY: minY - padY, maxY: maxY + padY };
  }, [selectedGu, guProperties]);

  const myGuCount = Object.keys(ownedCountByGu).length;

  return (
    <div className="ac-card p-3 sm:p-4 flex flex-col h-full">
      {/* Map Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          {selectedGu ? (
            <button
              type="button"
              onClick={() => onSelectGu(null)}
              className="ac-btn ac-btn-cream px-3 py-1.5 text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              서울 전체로
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8F8E2] border-2 border-[#7BC96F] text-[#2F6F34] font-display text-sm">
              <Flag className="w-4 h-4 text-[#E6A800]" />
              내 서울 영역: {myGuCount} / 25개 구
            </div>
          )}

          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF7D6] border border-[#E6C567] text-xs font-bold text-[#6E5023]">
            {regime.weather_emoji} {regime.label_ko} · 기준금리 {(regime.effective_base_rate * 100).toFixed(2)}%
          </span>
        </div>

        {/* Map Layer Toggles */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'TERRITORY', label: '내 영역', icon: Flag },
            { id: 'PULSE', label: '실거래 맥박', icon: Sparkles },
            { id: 'FOG', label: '임장 안개', icon: CloudFog },
            { id: 'DEV', label: '도시 개발', icon: Compass },
          ].map((item) => {
            const Icon = item.icon;
            const active = layerMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setLayerMode(item.id as typeof layerMode)}
                className={`px-2.5 py-1 rounded-full text-xs font-display border-2 transition-all flex items-center gap-1 ${
                  active
                    ? 'bg-[#66BB6A] text-white border-[#3F8F48]'
                    : 'bg-[#FFFDF5] text-[#6B5340] border-[#E3D2B4] hover:bg-[#FAF1DB]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* LEVEL 1: SEOUL 25-DISTRICT ILLUSTRATED ANIMAL CROSSING ISLAND MAP */}
      {!selectedGu ? (
        <div className="relative flex-1 min-h-[420px] sm:min-h-[520px] rounded-[22px] overflow-hidden border-2 border-[#B9DEC2] bg-gradient-to-b from-[#D4F0F7] via-[#DFF5E1] to-[#CBECC9]">
          <svg
            viewBox="0 0 860 620"
            className="w-full h-full select-none"
            preserveAspectRatio="xMidYMid meet"
          >
            {/* Soft mountain hills in North Seoul (Bukhansan) */}
            <path
              d="M 180 95 Q 260 25 350 85 Q 430 15 530 78 Q 620 35 690 100 L 690 140 L 180 140 Z"
              fill="#A8D8A0"
              opacity="0.6"
            />
            {/* Cozy Seoul Island Base Meadow */}
            <path
              d="M 110 270 C 120 140, 290 80, 460 75 C 630 70, 770 150, 775 290 C 780 440, 660 555, 450 565 C 240 575, 95 450, 110 270 Z"
              fill="#C8ECBA"
              stroke="#8BC984"
              strokeWidth="6"
            />
            {/* Winding Han River (한강) */}
            <path
              d="M 60 290 C 180 285, 255 340, 360 355 C 470 370, 560 330, 650 325 C 720 322, 780 295, 830 280"
              fill="none"
              stroke="#7EC8E3"
              strokeWidth="36"
              strokeLinecap="round"
            />
            <path
              d="M 60 290 C 180 285, 255 340, 360 355 C 470 370, 560 330, 650 325 C 720 322, 780 295, 830 280"
              fill="none"
              stroke="#BCE9FA"
              strokeWidth="8"
              strokeDasharray="16 20"
              strokeLinecap="round"
            />
            <text
              x="420"
              y="360"
              textAnchor="middle"
              fill="#2B7291"
              fontSize="13"
              fontWeight="bold"
              className="font-display"
            >
              ⛵ 한강 (Han River)
            </text>

            {/* Cute Namsan Seoul Tower Landmark */}
            <g transform="translate(425, 255)" opacity="0.85">
              <line x1="0" y1="16" x2="0" y2="-10" stroke="#8D6E63" strokeWidth="3" />
              <rect x="-5" y="-6" width="10" height="6" rx="2" fill="#FF9F87" stroke="#6E4E37" strokeWidth="1.2" />
              <line x1="0" y1="-10" x2="0" y2="-17" stroke="#6E4E37" strokeWidth="1.8" />
            </g>

            {/* Decorative Tiny Trees */}
            {[
              [140, 210],
              [715, 210],
              [720, 440],
              [160, 430],
              [430, 100],
            ].map(([tx, ty], i) => (
              <g key={i} transform={`translate(${tx}, ${ty})`} opacity="0.7">
                <rect x="-2" y="4" width="4" height="8" fill="#8D6E63" />
                <circle cx="0" cy="0" r="8" fill="#5DB863" />
                <circle cx="-4" cy="2" r="5" fill="#77CC7C" />
              </g>
            ))}

            {/* 25 District Cozy Island Nodes */}
            {districts.map((d) => {
              const { px, py } = projectSeoul(d.cx, d.cy);
              const myOwned = ownedCountByGu[d.gu_name] || 0;
              const mastery = getGuMasteryLevel(player.gu_mastery[d.gu_name] || 0);
              const guListings = listingCountByGu[d.gu_name] || 0;
              const devEvent = SEOUL_URBAN_DEV_EVENTS.find(
                (ev) => ev.gu_name === d.gu_name && getUrbanDevStage(ev, period) !== 'HIDDEN'
              );
              const recentPulse = pulses.some((pl) => pl.gu_name === d.gu_name);
              const isFoggy = layerMode === 'FOG' && mastery === 0 && myOwned === 0;

              return (
                <g
                  key={d.gu_code}
                  transform={`translate(${px}, ${py})`}
                  onClick={() => onSelectGu(d.gu_name)}
                  className="cursor-pointer group"
                >
                  {/* Pulse ring when recent transaction happened */}
                  {(layerMode === 'PULSE' || recentPulse) && recentPulse && (
                    <circle
                      r="30"
                      fill="none"
                      stroke="#FF8A65"
                      strokeWidth="3"
                      className="animate-pulse-ring"
                    />
                  )}

                  {/* Territory golden aura when player owns property in this district */}
                  {myOwned > 0 && (
                    <circle
                      r="34"
                      fill="#FFD966"
                      opacity="0.45"
                      stroke="#E6A800"
                      strokeWidth="2.5"
                      strokeDasharray="5 4"
                    />
                  )}

                  {/* District Village Pill */}
                  <rect
                    x="-38"
                    y="-22"
                    width="76"
                    height="44"
                    rx="16"
                    fill={myOwned > 0 ? '#FFF3B0' : isFoggy ? '#ECEFF1' : d.color}
                    stroke={myOwned > 0 ? '#D99300' : '#7B5E47'}
                    strokeWidth={myOwned > 0 ? '3' : '2.2'}
                    className="transition-transform duration-150 group-hover:scale-110"
                  />

                  {/* District Name */}
                  <text
                    y="-4"
                    textAnchor="middle"
                    fill="#4A3728"
                    fontSize="12.5"
                    fontWeight="bold"
                    className="font-display"
                  >
                    {d.gu_name}
                  </text>

                  {/* Avg Price or Territory badge */}
                  <text y="12" textAnchor="middle" fill="#6E5440" fontSize="10" fontWeight="600">
                    {myOwned > 0
                      ? `🏠 내집 ${myOwned}채`
                      : d.avg_price > 0
                      ? `${(d.avg_price / 100_000_000).toFixed(1)}억`
                      : `${d.total_count}단지`}
                  </text>

                  {/* Top-right badges */}
                  {myOwned > 0 && (
                    <g transform="translate(30, -20)">
                      <circle r="10" fill="#FFB300" stroke="#7B5E47" strokeWidth="1.5" />
                      <text y="3.5" textAnchor="middle" fontSize="10">
                        🚩
                      </text>
                    </g>
                  )}

                  {!myOwned && guListings > 0 && (
                    <g transform="translate(30, -20)">
                      <circle r="10" fill="#FF8F75" stroke="#7B5E47" strokeWidth="1.5" />
                      <text y="3.5" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="bold">
                        {guListings}
                      </text>
                    </g>
                  )}

                  {/* Development Sparkle */}
                  {layerMode === 'DEV' && devEvent && (
                    <g transform="translate(-30, -20)">
                      <circle r="10" fill="#98DCF5" stroke="#3E8FAE" strokeWidth="1.5" />
                      <text y="3.5" textAnchor="middle" fontSize="10">
                        ✨
                      </text>
                    </g>
                  )}

                  {/* Fog cloud puff */}
                  {isFoggy && (
                    <text x="-28" y="-16" fontSize="14">
                      ☁️
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Bottom floating helper legend */}
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 bg-[#FFFDF5]/92 backdrop-blur px-3.5 py-2 rounded-2xl border-2 border-[#E3D2B4] text-xs text-[#5D4037]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1">🚩 <strong>내 영역</strong></span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-full bg-[#FF8F75] inline-block" /> 이웃 매물
              </span>
              <span className="flex items-center gap-1">✨ 도시 개발 호재</span>
            </div>
            <span className="font-display text-[#3F8F48]">
              자치구 마을을 클릭해 안으로 들어가 보세요!
            </span>
          </div>
        </div>
      ) : (
        /* LEVEL 2 & 3: DISTRICT VILLAGE MAP + REAL APARTMENT COMPLEXES */
        <div className="flex-1 flex flex-col gap-3 min-h-[420px]">
          {/* District Header & Search/Filter */}
          <div className="ac-card-soft p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg text-[#4A3728]">{selectedGu} 마을</h2>
                <span className="text-xs px-2 py-0.5 rounded-full bg-[#E8F8E2] text-[#357A3B] font-bold">
                  숙련도 Lv.{getGuMasteryLevel(player.gu_mastery[selectedGu] || 0)}
                </span>
                {(ownedCountByGu[selectedGu] || 0) > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#FFF3B0] text-[#9A6700] font-bold">
                    🚩 내 영역 {ownedCountByGu[selectedGu]}채
                  </span>
                )}
              </div>
              <p className="text-xs text-[#7B624E]">
                총 {guProperties.length}개 단지 표시 중 · 단지를 눌러 임장하거나 매수/협상할 수 있어요
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8D6E63] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="단지명·동 검색"
                  className="pl-8 pr-3 py-1 rounded-full text-xs bg-[#FFFDF5] border-2 border-[#D9C3A0] focus:outline-none focus:border-[#66BB6A] w-36"
                />
              </div>
              {(
                [
                  ['ALL', '전체'],
                  ['OPEN', '초기분양'],
                  ['SECONDARY', '이웃매물'],
                  ['MINE', '내집/찜'],
                  ['RESEARCHED', '임장완료'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilterMode(id)}
                  className={`px-2.5 py-1 rounded-full text-xs font-display border transition-all ${
                    filterMode === id
                      ? 'bg-[#FFC947] text-[#4A3728] border-[#D99300]'
                      : 'bg-[#FFFDF5] text-[#6E5440] border-[#DFCAA8]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Illustrated District Village Canvas (SVG pins) + Scrollable Complex List */}
          <div className="grid lg:grid-cols-5 gap-3 flex-1 min-h-0">
            {/* Interactive Village Pin Map */}
            <div className="lg:col-span-3 rounded-[20px] border-2 border-[#B9DEC2] bg-gradient-to-br from-[#E4F7DC] via-[#D8F2D1] to-[#CFECEB] relative overflow-hidden min-h-[280px]">
              <svg viewBox="0 0 560 400" className="w-full h-full select-none">
                {/* Cozy village paths */}
                <path
                  d="M 40 200 Q 280 160 520 220"
                  fill="none"
                  stroke="#F5E6C8"
                  strokeWidth="18"
                  strokeLinecap="round"
                />
                <path
                  d="M 280 30 Q 250 200 300 370"
                  fill="none"
                  stroke="#F5E6C8"
                  strokeWidth="14"
                  strokeLinecap="round"
                />

                {guProperties.slice(0, 120).map((p) => {
                  const px =
                    35 + ((p.x - guBounds.minX) / Math.max(0.0001, guBounds.maxX - guBounds.minX)) * 490;
                  const py =
                    365 - ((p.y - guBounds.minY) / Math.max(0.0001, guBounds.maxY - guBounds.minY)) * 330;

                  const isMine = ownedPropIds.has(p.property_id);
                  const isSelected = selectedPropertyId === p.property_id;
                  const listing = listingByPropId.get(p.property_id);
                  const isResearched = Boolean(
                    player.researches[p.property_id] &&
                      player.researches[p.property_id].expires_period >= period
                  );
                  const isOpenPrimary = p.tradable && period <= 11 && !primaryClaimed[p.property_id];

                  const fill = isMine
                    ? '#FFC947'
                    : listing
                    ? '#FF8F75'
                    : isResearched
                    ? '#66BB6A'
                    : isOpenPrimary
                    ? '#7EC8E3'
                    : '#C9C2B8';

                  return (
                    <g
                      key={p.property_id}
                      transform={`translate(${px}, ${py})`}
                      onClick={() => onSelectProperty(p)}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <circle r="15" fill="none" stroke="#4A3728" strokeWidth="2.5" strokeDasharray="3 2" />
                      )}
                      <circle
                        r={isMine || listing || isSelected ? 8.5 : 5.5}
                        fill={fill}
                        stroke="#5D4037"
                        strokeWidth={isSelected ? '2.4' : '1.4'}
                      />
                      {(isMine || isSelected || listing) && (
                        <text
                          y="-12"
                          textAnchor="middle"
                          fill="#4A3728"
                          fontSize="10"
                          fontWeight="bold"
                          className="font-display"
                        >
                          {p.complex_name.slice(0, 8)}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
              <div className="absolute bottom-2 left-2 right-2 bg-[#FFFDF5]/90 px-3 py-1.5 rounded-xl border border-[#DFCAA8] flex flex-wrap gap-2.5 text-[11px] text-[#5D4037]">
                <span>🟡 내 집</span>
                <span>🟠 이웃 매물</span>
                <span>🟢 임장 완료</span>
                <span>🔵 초기 분양</span>
              </div>
            </div>

            {/* Scrollable Real Complex Cards */}
            <div className="lg:col-span-2 overflow-y-auto max-h-[380px] pr-1 space-y-2">
              {guProperties.slice(0, 60).map((p) => {
                const isMine = ownedPropIds.has(p.property_id);
                const isWatched = player.watchlist.includes(p.property_id);
                const listing = listingByPropId.get(p.property_id);
                const isResearched = Boolean(
                  player.researches[p.property_id] &&
                    player.researches[p.property_id].expires_period >= period
                );
                const secPrice = secondaryPrices[p.property_id]?.price;
                const displayPrice = listing?.asking_price ?? secPrice ?? p.initial_price;
                const isSelected = selectedPropertyId === p.property_id;

                return (
                  <button
                    key={p.property_id}
                    type="button"
                    onClick={() => onSelectProperty(p)}
                    className={`w-full text-left p-2.5 rounded-2xl border-2 transition-all ${
                      isSelected
                        ? 'bg-[#FFF5CC] border-[#E0A11B] shadow-ac-sm'
                        : 'bg-[#FFFDF5] border-[#E7D7B9] hover:bg-[#FAF2DE]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-sm text-[#4A3728] flex items-center gap-1">
                          {isMine && <Home className="w-3.5 h-3.5 text-[#E0A11B]" />}
                          {p.complex_name}
                        </div>
                        <div className="text-[11px] text-[#7B624E]">
                          {p.legal_dong} · {p.representative_area_pyeong ? `${p.representative_area_pyeong}평` : '면적 미정'} ·{' '}
                          {p.closest_station ? `${p.closest_station}역` : `${p.household_count}세대`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {isWatched && <Heart className="w-3.5 h-3.5 text-[#F47C7C]" fill="#F47C7C" />}
                        {listing && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#FFE3DB] text-[#C95941] text-[10px] font-bold flex items-center gap-0.5">
                            <Tag className="w-2.5 h-2.5" /> 매물
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between text-xs">
                      <span className="font-bold text-[#357A3B]">
                        {displayPrice ? formatKrwShort(displayPrice) : '거래 제외 단지'}
                      </span>
                      <span className="text-[11px] text-[#8D6E63]">
                        {isMine
                          ? '🚩 내 영역'
                          : isResearched
                          ? '🔍 임장 완료'
                          : p.tradable && period <= 11 && !primaryClaimed[p.property_id]
                          ? '🌱 초기 분양 가능'
                          : '☁️ 안개 속'}
                      </span>
                    </div>
                  </button>
                );
              })}
              {guProperties.length === 0 && (
                <div className="text-center py-8 text-sm text-[#8D6E63]">
                  조건에 맞는 단지가 없어요 🌿
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
