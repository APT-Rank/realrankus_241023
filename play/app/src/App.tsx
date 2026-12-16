import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarClock,
  Compass,
  FastForward,
  Home,
  Map as MapIcon,
  Sparkles,
  Trees,
  Trophy,
  UserCheck,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  MAX_ACTION_POINTS,
  formatGameDate,
  formatKrwShort,
  getMacroRegime,
} from './engine/economy';
import { LIFE_CYCLE_EVENTS } from './engine/events';
import type {
  LifestyleTier,
  PlayerState,
  PropertyCareTier,
  PropertyOwnership,
  SecondaryListing,
  SeoulDistrictSummary,
  SeoulProperty,
} from './engine/types';
import {
  auth,
  onAuthStateChanged,
  signInGoogle,
  signInGuest,
  type User,
} from './services/firebase';
import {
  advancePlayerMonth,
  cancelSecondaryListing,
  createLeaseListing,
  createSecondaryListing,
  ensureSeasonInitialized,
  executeEffortAction,
  executeSecondaryPurchase,
  loadOrCreatePlayer,
  purchasePrimaryProperty,
  submitBuyOffer,
  submitLifeEventChoice,
  subscribePlayerLive,
  subscribeWorldLive,
  toggleWatchlist,
  updateLifestyleTier,
  type WorldLiveState,
} from './services/playService';
import { WelcomeScreen } from './components/WelcomeScreen';
import { SeoulLivingMap } from './components/SeoulLivingMap';
import { PropertyDetailPanel } from './components/PropertyDetailPanel';
import { LifeAssetHub } from './components/LifeAssetHub';
import {
  DistrictsDirectoryView,
  GameGuideView,
  HallOfFameView,
  HomeBriefingView,
  LifeEventModal,
  NeighborsFeedView,
  StorybookModal,
} from './components/SocialAndEndingPanels';
import { MascotAvatar } from './components/MascotAvatar';

type TabId = 'HOME' | 'MAP' | 'DISTRICTS' | 'LIFE' | 'NEIGHBORS' | 'HALL' | 'GUIDE';

export default function App() {
  const [districts, setDistricts] = useState<SeoulDistrictSummary[]>([]);
  const [properties, setProperties] = useState<SeoulProperty[]>([]);
  const [dataReady, setDataReady] = useState(false);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [player, setPlayer] = useState<PlayerState | null>(null);
  const [world, setWorld] = useState<WorldLiveState | null>(null);

  const [activeTab, setActiveTab] = useState<TabId>('MAP');
  const [selectedGu, setSelectedGu] = useState<string | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [showStorybook, setShowStorybook] = useState(false);

  const showToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    window.setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 4200);
  };

  // 1. Load real Seoul 25-district dataset
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('./data/seoul_districts.json').then((r) => r.json()),
      fetch('./data/seoul_properties.json').then((r) => r.json()),
    ])
      .then(([dJson, pJson]) => {
        if (!active) return;
        setDistricts(dJson.districts || []);
        setProperties(pJson.properties || []);
        setDataReady(true);
      })
      .catch(() => {
        if (active) setAuthError('서울 아파트 데이터를 불러오지 못했어요. 새로고침해 주세요.');
      });
    return () => {
      active = false;
    };
  }, []);

  const propertyMap = useMemo(() => {
    const m = new Map<string, SeoulProperty>();
    for (const p of properties) m.set(p.property_id, p);
    return m;
  }, [properties]);

  // 2. Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthChecked(true);
    });
    return () => unsub();
  }, []);

  // 3. Subscribe to live Firebase RTDB World & Player once signed in and data loaded
  useEffect(() => {
    if (!dataReady || !authUser) return;
    let unsubWorld: (() => void) | null = null;
    let unsubPlayer: (() => void) | null = null;

    ensureSeasonInitialized(properties)
      .then(() => {
        unsubWorld = subscribeWorldLive((w) => setWorld(w));
        unsubPlayer = subscribePlayerLive(authUser.uid, (p) => {
          if (p) setPlayer(p);
        });
        return loadOrCreatePlayer(
          authUser.uid,
          authUser.displayName || '서울주민',
          'squirrel',
          propertyMap
        );
      })
      .then((p) => {
        setPlayer(p);
      })
      .catch(() => {
        showToast('서버와 연결하는 중 잠시 문제가 생겼어요. 다시 시도해 주세요.', 'err');
      });

    return () => {
      if (unsubWorld) unsubWorld();
      if (unsubPlayer) unsubPlayer();
    };
  }, [dataReady, authUser, properties, propertyMap]);

  const handleStartGuest = async (nickname: string, avatarId: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const user = await signInGuest();
      await ensureSeasonInitialized(properties);
      const loaded = await loadOrCreatePlayer(user.uid, nickname, avatarId, propertyMap);
      setPlayer(loaded);
      setActiveTab('MAP');
      showToast(`🌿 ${nickname}님, 서울 30년 마을에 오신 걸 환영해요!`);
    } catch {
      setAuthError('마을 입주에 실패했어요. 네트워크 상태를 확인해 주세요.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleStartGoogle = async (nickname: string, avatarId: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const user = await signInGoogle();
      await ensureSeasonInitialized(properties);
      const loaded = await loadOrCreatePlayer(
        user.uid,
        nickname || user.displayName || '서울주민',
        avatarId,
        propertyMap
      );
      setPlayer(loaded);
      setActiveTab('MAP');
      showToast(`✨ ${loaded.nickname}님으로 서울 마을에 연결되었어요!`);
    } catch {
      setAuthError('Google 로그인에 실패했어요. 게스트로 바로 시작해 보세요!');
    } finally {
      setAuthLoading(false);
    }
  };

  const ownedCountByGu = useMemo(() => {
    const map: Record<string, number> = {};
    if (!player) return map;
    for (const o of player.ownerships || []) {
      if (o.status !== 'ACTIVE') continue;
      const p = propertyMap.get(o.property_id);
      if (p) map[p.gu_name] = (map[p.gu_name] || 0) + 1;
    }
    return map;
  }, [player, propertyMap]);

  const ownedGus = useMemo(() => Object.keys(ownedCountByGu), [ownedCountByGu]);

  const selectedProperty = useMemo(
    () => (selectedPropertyId ? propertyMap.get(selectedPropertyId) ?? null : null),
    [selectedPropertyId, propertyMap]
  );

  const activeListings = useMemo(
    () => (world?.listings || []).filter((l) => l.status === 'ACTIVE'),
    [world]
  );

  const selectedPropertyListing = useMemo(
    () =>
      selectedProperty
        ? activeListings.find((l) => l.property_id === selectedProperty.property_id) ?? null
        : null,
    [selectedProperty, activeListings]
  );

  // Pending Life-Cycle Event check
  const pendingLifeEvent = useMemo(() => {
    if (!player) return null;
    return (
      LIFE_CYCLE_EVENTS.find(
        (ev) =>
          player.last_processed_period >= ev.trigger_period &&
          !player.life_event_choices[ev.id]
      ) ?? null
    );
  }, [player]);

  // Loading screen
  if (!dataReady || !authChecked) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <MascotAvatar avatarId="squirrel" mood="happy" size={88} className="animate-float-slow" />
        <h2 className="font-display text-2xl text-[#4A3728] mt-4">
          서울 25개 자치구 마을을 꾸미는 중...
        </h2>
        <p className="text-sm text-[#7B624E] mt-1">
          3,502개 실제 서울 아파트와 한강을 불러오고 있어요 🌿
        </p>
      </div>
    );
  }

  // Onboarding screen if not signed in
  if (!authUser || !player || !world) {
    return (
      <WelcomeScreen
        onStartGuest={handleStartGuest}
        onStartGoogle={handleStartGoogle}
        loading={authLoading}
        error={authError}
      />
    );
  }

  const period = player.last_processed_period;
  const dateInfo = formatGameDate(period);
  const regime = getMacroRegime(
    period,
    world.season.shock_start_period,
    world.season.shock_duration_months
  );

  const runAction = async (fn: () => Promise<string | void>) => {
    setBusy(true);
    try {
      const msg = await fn();
      if (msg) showToast(msg, 'ok');
    } catch (e) {
      const msg = e instanceof Error ? e.message : '요청을 처리하지 못했어요.';
      showToast(msg, 'err');
    } finally {
      setBusy(false);
    }
  };

  const navItems: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'HOME', label: '홈', icon: Home },
    { id: 'MAP', label: '서울 지도', icon: MapIcon },
    { id: 'DISTRICTS', label: '자치구 탐색', icon: Compass },
    { id: 'LIFE', label: '내 인생·자산', icon: Sparkles },
    { id: 'NEIGHBORS', label: '서울 이웃', icon: Users },
    { id: 'HALL', label: '명예의 전당', icon: Trophy },
    { id: 'GUIDE', label: '게임 가이드', icon: BookOpen },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Cozy Game Header */}
      <header className="sticky top-0 z-30 bg-[#FFFDF5]/95 backdrop-blur border-b-2 border-[#DFCAA8] shadow-sm">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          {/* Brand + Live Clock */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveTab('HOME')}
              className="flex items-center gap-2 text-left"
            >
              <div className="w-9 h-9 rounded-2xl bg-[#66BB6A] border-2 border-[#3F8F48] flex items-center justify-center text-white shadow-ac-sm">
                <Trees className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display text-base sm:text-lg text-[#4A3728] leading-none">
                  PLAY 서울 30년
                </div>
                <div className="text-[11px] text-[#357A3B] font-bold flex items-center gap-1 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-[#43A047] inline-block animate-pulse" />
                  서버 실시간 연동
                </div>
              </div>
            </button>

            <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FDF6E3] border-2 border-[#E3D2B4] text-xs font-bold text-[#5D4037]">
              <CalendarClock className="w-4 h-4 text-[#D98200]" />
              <span>
                {dateInfo.yearMonthText} · {dateInfo.ageText}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#FFF3B0] text-[#7A5410]">
                {regime.weather_emoji} {regime.label_ko}
              </span>
            </div>
          </div>

          {/* Center HUD Stats & Month Advance */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 rounded-full bg-[#FFF3B0] border-2 border-[#E6C567] text-xs font-display text-[#7A5410] flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-[#E6A800]" fill="#E6A800" />
              AP {player.action_points_available}/{MAX_ACTION_POINTS}
            </div>

            <div className="px-3 py-1.5 rounded-full bg-[#E8F8E2] border-2 border-[#8DD38E] text-xs font-display text-[#2F6F34] flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5" />
              {formatKrwShort(player.cash_available)}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(async () => {
                  const res = await advancePlayerMonth({
                    player,
                    season: world.season,
                    propertyMap,
                    secondaryPrices: world.secondaryPrices,
                    months: 1,
                  });
                  setPlayer(res.player);
                  return res.summary;
                })
              }
              className="ac-btn ac-btn-sun px-3.5 py-1.5 text-xs"
              title="이번 달 정산하고 다음 달로 넘어가기 (+2 AP)"
            >
              <FastForward className="w-3.5 h-3.5" />
              다음 달 (+1개월)
            </button>

            <button
              type="button"
              onClick={() => setShowNotifDrawer((v) => !v)}
              className="relative p-2 rounded-full bg-[#FFFDF5] border-2 border-[#DFCAA8] text-[#5D4037] hover:bg-[#FAF1DB]"
              title="마을 소식 알림"
            >
              <Bell className="w-4 h-4" />
              {(player.notifications || []).length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#FF7B65] text-white text-[10px] font-bold flex items-center justify-center">
                  {Math.min(9, player.notifications.length)}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('LIFE')}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFDF5] border-2 border-[#DFCAA8] text-xs font-display text-[#4A3728]"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#43A047]" />
              {player.nickname}
            </button>
          </div>
        </div>

        {/* 7-Menu Cozy Tab Bar */}
        <nav className="max-w-[1440px] mx-auto px-3 sm:px-5 pb-2 flex items-center gap-1.5 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-display whitespace-nowrap transition-all flex items-center gap-1.5 border-2 ${
                  active
                    ? 'bg-[#66BB6A] text-white border-[#3F8F48] shadow-ac-sm'
                    : 'bg-[#FDF6E3] text-[#6E5440] border-[#E7D7B9] hover:bg-[#F5E8C7]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Notification Popover Drawer */}
      {showNotifDrawer && (
        <div className="fixed top-24 right-4 z-40 w-80 max-w-[90vw] ac-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-base text-[#4A3728]">🔔 마을 우편함</h4>
            <button
              type="button"
              onClick={() => setShowNotifDrawer(false)}
              className="text-xs text-[#8D6E63] underline"
            >
              닫기
            </button>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {(player.notifications || []).map((n) => (
              <div key={n.id} className="p-2.5 rounded-xl bg-[#FAF3E3] border border-[#E7D7B9] text-xs">
                <div className="font-bold text-[#4A3728]">{n.title}</div>
                <div className="text-[#6E5440] mt-0.5">{n.body}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Toast Feedback Banner */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-md w-[92vw]">
          <div
            className={`px-5 py-3 rounded-full border-2 shadow-lg font-display text-sm text-center ${
              toast.type === 'ok'
                ? 'bg-[#FFFDF5] border-[#58B962] text-[#2F6F34]'
                : 'bg-[#FFF0EE] border-[#F47C7C] text-[#B23A3A]'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-3 sm:p-5">
        {activeTab === 'HOME' && (
          <HomeBriefingView
            player={player}
            season={world.season}
            pulses={world.pulses}
            activeListingsCount={activeListings.length}
            ownedGuCount={ownedGus.length}
            onGoToMap={() => setActiveTab('MAP')}
            onGoToLife={() => setActiveTab('LIFE')}
            onOpenStorybook={() => setShowStorybook(true)}
          />
        )}

        {activeTab === 'MAP' && (
          <div className="grid lg:grid-cols-12 gap-4 items-stretch min-h-[580px]">
            <div className="lg:col-span-7 xl:col-span-8">
              <SeoulLivingMap
                districts={districts}
                properties={properties}
                player={player}
                season={world.season}
                primaryClaimed={world.primaryClaimed}
                activeListings={activeListings}
                pulses={world.pulses}
                secondaryPrices={world.secondaryPrices}
                selectedGu={selectedGu}
                selectedPropertyId={selectedPropertyId}
                onSelectGu={(gu) => setSelectedGu(gu)}
                onSelectProperty={(prop) => setSelectedPropertyId(prop.property_id)}
              />
            </div>
            <div className="lg:col-span-5 xl:col-span-4">
              <PropertyDetailPanel
                property={selectedProperty}
                player={player}
                season={world.season}
                primaryClaimed={world.primaryClaimed}
                activeListing={selectedPropertyListing}
                secondaryPrice={
                  selectedProperty ? world.secondaryPrices[selectedProperty.property_id] ?? null : null
                }
                busy={busy}
                onFieldResearch={(prop) =>
                  runAction(async () => {
                    const res = await executeEffortAction({
                      player,
                      actionType: 'FIELD_RESEARCH',
                      property: prop,
                      propertyMap,
                      secondaryPrices: world.secondaryPrices,
                    });
                    setPlayer(res.player);
                    return res.message;
                  })
                }
                onToggleWatch={(propId) =>
                  runAction(async () => {
                    const updated = await toggleWatchlist(
                      player,
                      propId,
                      propertyMap,
                      world.secondaryPrices
                    );
                    setPlayer(updated);
                    return updated.watchlist.includes(propId)
                      ? '❤️ 관심 단지에 찜했어요!'
                      : '관심 단지에서 해제했어요.';
                  })
                }
                onPurchasePrimary={(prop, loanAmount) =>
                  runAction(async () => {
                    const res = await purchasePrimaryProperty({
                      player,
                      property: prop,
                      loanAmount,
                      season: world.season,
                      propertyMap,
                      secondaryPrices: world.secondaryPrices,
                    });
                    setPlayer(res.player);
                    return res.message;
                  })
                }
                onPurchaseSecondary={(listing, prop, loanAmount) =>
                  runAction(async () => {
                    const res = await executeSecondaryPurchase({
                      buyer: player,
                      listing,
                      property: prop,
                      loanAmount,
                      season: world.season,
                      propertyMap,
                      secondaryPrices: world.secondaryPrices,
                    });
                    setPlayer(res.player);
                    return res.message;
                  })
                }
                onSubmitOffer={(listing, prop, offerPrice) =>
                  runAction(async () => {
                    const res = await submitBuyOffer({
                      buyer: player,
                      listing,
                      property: prop,
                      offerPrice,
                      propertyMap,
                      secondaryPrices: world.secondaryPrices,
                    });
                    setPlayer(res.player);
                    return res.message;
                  })
                }
              />
            </div>
          </div>
        )}

        {activeTab === 'DISTRICTS' && (
          <DistrictsDirectoryView
            districts={districts}
            player={player}
            ownedCountByGu={ownedCountByGu}
            onSelectGuOnMap={(gu) => {
              setSelectedGu(gu);
              setActiveTab('MAP');
            }}
          />
        )}

        {activeTab === 'LIFE' && (
          <LifeAssetHub
            player={player}
            propertyMap={propertyMap}
            secondaryPrices={world.secondaryPrices}
            myActiveListings={activeListings.filter((l) => l.seller_id === player.player_id)}
            busy={busy}
            onCareerStudy={() =>
              runAction(async () => {
                const res = await executeEffortAction({
                  player,
                  actionType: 'CAREER',
                  propertyMap,
                  secondaryPrices: world.secondaryPrices,
                });
                setPlayer(res.player);
                return res.message;
              })
            }
            onRest={() =>
              runAction(async () => {
                const res = await executeEffortAction({
                  player,
                  actionType: 'REST',
                  propertyMap,
                  secondaryPrices: world.secondaryPrices,
                });
                setPlayer(res.player);
                return res.message;
              })
            }
            onChangeLifestyle={(tier: LifestyleTier) =>
              runAction(async () => {
                const updated = await updateLifestyleTier(
                  player,
                  tier,
                  propertyMap,
                  world.secondaryPrices
                );
                setPlayer(updated);
                return '생활 방식을 변경했어요! 다음 달 정산부터 적용돼요.';
              })
            }
            onPropertyCare={(ownershipId: string, tier: PropertyCareTier) =>
              runAction(async () => {
                const res = await executeEffortAction({
                  player,
                  actionType: 'PROPERTY_CARE',
                  ownershipId,
                  careTier: tier,
                  propertyMap,
                  secondaryPrices: world.secondaryPrices,
                });
                setPlayer(res.player);
                return res.message;
              })
            }
            onCreateListing={(own: PropertyOwnership, askingPrice: number) =>
              runAction(async () => {
                const res = await createSecondaryListing({
                  player,
                  ownership: own,
                  askingPrice,
                  propertyMap,
                  secondaryPrices: world.secondaryPrices,
                });
                setPlayer(res.player);
                return `🏷️ ${formatKrwShort(askingPrice)}에 이웃 2차 시장 매물로 등록했어요!`;
              })
            }
            onCancelListing={(listing: SecondaryListing) =>
              runAction(async () => {
                const updated = await cancelSecondaryListing({
                  player,
                  listing,
                  propertyMap,
                  secondaryPrices: world.secondaryPrices,
                });
                setPlayer(updated);
                return '매물 등록을 취소했어요 (수수료 0원).';
              })
            }
            onCreateLease={(own, leaseType, deposit, monthlyRent) =>
              runAction(async () => {
                const res = await createLeaseListing({
                  player,
                  ownership: own,
                  leaseType,
                  deposit,
                  monthlyRent,
                  propertyMap,
                  secondaryPrices: world.secondaryPrices,
                });
                setPlayer(res.player);
                return res.message;
              })
            }
            onGoToMap={() => setActiveTab('MAP')}
          />
        )}

        {activeTab === 'NEIGHBORS' && (
          <NeighborsFeedView
            pulses={world.pulses}
            activeListings={activeListings}
            propertyMap={propertyMap}
            onJumpToProperty={(prop) => {
              setSelectedGu(prop.gu_name);
              setSelectedPropertyId(prop.property_id);
              setActiveTab('MAP');
            }}
          />
        )}

        {activeTab === 'HALL' && (
          <HallOfFameView leaderboard={world.leaderboard} player={player} />
        )}

        {activeTab === 'GUIDE' && <GameGuideView />}
      </main>

      {/* Life-Cycle Choice Modal */}
      {pendingLifeEvent && (
        <LifeEventModal
          event={pendingLifeEvent}
          busy={busy}
          onChoose={(optionId) =>
            runAction(async () => {
              const updated = await submitLifeEventChoice({
                player,
                eventId: pendingLifeEvent.id,
                optionId,
                propertyMap,
                secondaryPrices: world.secondaryPrices,
              });
              setPlayer(updated);
              return '✨ 소중한 인생 선택이 반영되었어요!';
            })
          }
        />
      )}

      {/* 30-Year Storybook Modal */}
      {showStorybook && (
        <StorybookModal
          player={player}
          ownedGus={ownedGus}
          onClose={() => setShowStorybook(false)}
        />
      )}
    </div>
  );
}
