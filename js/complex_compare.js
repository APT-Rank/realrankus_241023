/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-09: align chart style and real-price rows by pyeong band
 * - 2026-12-13: resolve chart/search bugs, guard CDN/SDK init, add local jQuery fallback and inline notices
 * - 2026-12-14: 최대 5단지 비교 UI 리팩토링, 이미지 캡쳐 및 단축 URL(/c/{id}) OG 공유 추가 / 단지 비교 공유/캡쳐 버튼 진행률 Pill 로딩 애니메이션 통일 / 단지비교 검색 드롭다운 높이 고정, br 텍스트 노출 수정, 2/3+단지 동적 모달 가로폭 적용 / 5대 서비스 공유 시 OS 앱 선택 공유창(navigator.share) 우선 실행 및 OG 미리보기 공유 모달 폴백 적용 / 단지비교 이미지 캡쳐 시 SVG 레이더/산점도 2x PNG 사전 래스터화 및 막대 calc() 그라데이션 호환 수정 / 단지비교 평형별 리스트 상단 정렬 및 동일 평형대 좌우 동일 선상 가로 구분선 적용 / 모바일 이전/다음 단지 하단 고정, 검색 팝업 Back 히스토리 연동, 상단 타이틀 및 닫기 버튼 시인성 강화 / 단지비교 공유 링크 진입 시 무한로딩 방지 다단계 Failsafe 및 재시도 UI 추가 / 5대 서비스 전체 공유하기 버튼 로딩 문구를 '썸네일 생성 중입니다'로 통일 / 단지비교하기 진입 시 로컬스토리지 과거 비교단지 복원 제거 및 초기화 / 신규 5대 서비스 공유하기 이벤트 전체 RRAnalytics 및 Admin 대시보드 연동
 */
/*
 * [RealRankus 단지 비교 모듈 (최대 5단지 비교 + 이미지 캡쳐 + 단축 URL OG 공유)]
 * - PC: 좌측 고정(145px) + 2~5열 균등 매트릭스(table-layout:fixed), 최소/최대 자동 보정 4대 가치 레이더맵, 등급 vs 가격 산점도, 다중 평형 실거래가 필터/접기
 * - Mobile: 기존 중앙 대칭(미러) 1:1 레이아웃(54px 중앙 항목) + 상단 라운딩 박스(다크 반전) 2~5번 단지 전환/추가/삭제/교체/기준 전환
 * - 공유/캡쳐: 적색 원형 카메라 캡쳐(html2canvas 오프스크린 고해상도 + Android/iOS/Web 저장), 단축 링크(/c/{id}) + 1200x630 OG 카드 생성 + 카카오톡 공유
 */

// #complex_compare_search는 CSS(visibility:hidden + translate3d(0,100%,0))로 오프스크린 대기 (display:none 사용 시 첫 슬라이드업 모션 스킵 방지)

var COMPARE_MAX_SLOTS = 5;
var COMPARE_MIN_SLOTS = 2;
var COMPARE_STORAGE_KEY = "realrankus.compareSlots.v2";
var COMPARE_SHARE_WORKER_URL = "https://www.realrankus.com";

// 저채도(Muted) 5색 시그니처 팔레트
var COMPARE_SLOT_COLORS = [
  "#C95B63", // 뮤트 로즈
  "#5B7FA6", // 슬레이트 블루
  "#5A9379", // 세이지 그린
  "#B98A4D", // 웜 오커
  "#8470A1"  // 뮤트 플럼
];

var COMPARE_FONT_STACK = '"Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

var compareState = {
  slots: [],          // [{ code, gungu, sido, name, data, deals, loading, error }]
  baseIndex: 0,
  mobileTargetOffset: 0,
  sectionTab: "all",
  mobileSectionTab: "all",
  pyungBand: "all",
  showDiff: false,
  highlightBest: true,
  hoveredIdx: -1,
  expandedPriceBands: {},
  expandedPriceCells: {},
  searchReplaceIdx: null, // null = 추가, number = 교체
  isSharedView: false,
  sharedShortId: "",
  cache: Object.create(null) // key: gungu + "::" + code -> complexInfo
};

function isCompareEn() {
  return typeof isEn !== "undefined" && !!isEn;
}

function isCompareMobileViewport() {
  if (typeof window !== "undefined" && window.innerWidth) {
    return window.innerWidth < 768;
  }
  return typeof isMobile !== "undefined" && !!isMobile;
}

function compareT(key, fallbackKo, fallbackEn) {
  var fb = isCompareEn() ? (fallbackEn || fallbackKo) : fallbackKo;
  if (typeof tSafe === "function") {
    return tSafe(key, fb);
  }
  return fb;
}

function escapeCompareHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showCompareToast(msg) {
  if (typeof toastr !== "undefined" && typeof toastr.info === "function") {
    toastr.info(msg);
    return;
  }
  var el = document.getElementById("compare_inline_toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "compare_inline_toast";
    el.className = "compare-inline-toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("is-show");
  clearTimeout(window._compareToastTimer);
  window._compareToastTimer = setTimeout(function () {
    el.classList.remove("is-show");
  }, 2400);
}

function getCompareSearchingList() {
  if (typeof searchingData !== "undefined" && searchingData && Array.isArray(searchingData.data)) {
    return searchingData.data;
  }
  return [];
}

function findSearchingItemByCode(code) {
  var list = getCompareSearchingList();
  var target = String(code || "");
  for (var i = 0; i < list.length; i++) {
    if (String(list[i]["검색코드"]) === target) {
      return list[i];
    }
  }
  return null;
}

function getCompareAptDisplayName(info, fallbackName) {
  if (!info) return fallbackName || "";
  if (isCompareEn() && info["APT_Name_EN"]) return info["APT_Name_EN"];
  return info["아파트명"] || fallbackName || "";
}

function getCompareAddressText(info, shortenMobile) {
  if (!info) return "--";
  var addr = (isCompareEn() && info["Law_Addr_EN"]) ? info["Law_Addr_EN"] : (info["법정동주소"] || "");
  if (shortenMobile && addr) {
    var parts = String(addr).trim().split(/\s+/);
    if (parts.length >= 3) {
      return parts.slice(2).join(" ");
    }
  }
  return addr || "--";
}

function getCompareRegionShort(info) {
  if (!info) return "";
  var addr = (isCompareEn() && info["Law_Addr_EN"]) ? info["Law_Addr_EN"] : (info["법정동주소"] || "");
  var parts = String(addr).trim().split(/\s+/);
  if (parts.length >= 3) {
    return parts.slice(1, 3).join(" ");
  }
  return addr;
}

function getCompareRankGrade(info) {
  if (!info) return "-";
  var val = info["가치 총점"];
  if (typeof setGrade === "function") {
    return setGrade(val);
  }
  var n = Number(val);
  if (!isFinite(n)) return "-";
  if (n >= 90) return "S";
  if (n >= 85) return "A+";
  if (n >= 80) return "A";
  if (n >= 70) return "B";
  return "C";
}

function getCompareRankTierNum(info) {
  if (!info) return 2;
  var n = Number(info["가치 총점"]);
  if (isFinite(n)) {
    // 내부 산점도 Y축 배치용(화면에는 Rank 등급 라벨만 표시)
    return Math.max(1.0, Math.min(4.6, 1.0 + ((n - 60) / 40) * 3.5));
  }
  return 2.0;
}

function getCompareScore(info, key) {
  if (!info) return null;
  var raw = info[key];
  if (raw === "NA" || raw === undefined || raw === null || raw === "") return null;
  var n = Number(raw);
  if (!isFinite(n)) return null;
  if (key === "교통총점" && n === 0) return null;
  return Math.round(n * 100) / 100;
}

function cleanBracketList(raw) {
  if (raw == null) return "";
  var s = String(raw);
  s = s.replace(/\[/g, "").replace(/\]/g, "").replace(/'/g, "").trim();
  return s;
}

function getSubRegionItemsBySido(regionName) {
  var map = {
    Seoul: typeof inSeoul !== "undefined" ? inSeoul : [],
    Busan: typeof inBusan !== "undefined" ? inBusan : [],
    Incheon: typeof inIncheon !== "undefined" ? inIncheon : [],
    Daegu: typeof inDaegu !== "undefined" ? inDaegu : [],
    Gwangju: typeof inGwangju !== "undefined" ? inGwangju : [],
    Daejeon: typeof inDaejeon !== "undefined" ? inDaejeon : [],
    Ulsan: typeof inUlsan !== "undefined" ? inUlsan : [],
    Sejong: typeof inSejong !== "undefined" ? inSejong : [],
    Gyeonggi: typeof inGyeonggi !== "undefined" ? inGyeonggi : [],
    Gangwondo: typeof inNewGangwondo !== "undefined" ? inNewGangwondo : [],
    Chungcheongbukdo: typeof inChungcheongbukdo !== "undefined" ? inChungcheongbukdo : [],
    Chungcheongnamdo: typeof inChungcheongnamdo !== "undefined" ? inChungcheongnamdo : [],
    Jeollabukdo: typeof inNewJeollabukdo !== "undefined" ? inNewJeollabukdo : [],
    Jeollanamdo: typeof inJeollanamdo !== "undefined" ? inJeollanamdo : [],
    Gyeongsangbukdo: typeof inGyeongsangbukdo !== "undefined" ? inGyeongsangbukdo : [],
    Gyeongsangnamdo: typeof inGyeongsangnamdo !== "undefined" ? inGyeongsangnamdo : [],
    Jejudo: typeof inJejudo !== "undefined" ? inJejudo : []
  };
  return map[regionName] || [];
}

function getCompareSidoOptionsHtml() {
  if (typeof regions === "undefined" || !Array.isArray(regions)) return "";
  var html = "";
  var mobile = isCompareMobileViewport();
  var en = isCompareEn();
  for (var i = 1; i < regions.length; i++) {
    var rName = regions[i][0];
    var rCode = regions[i][1];
    if (en && typeof tRegion === "function") {
      rName = tRegion(rCode, rName);
    } else if (!en && mobile) {
      var shortMap = {
        "충청북도": "충북",
        "충청남도": "충남",
        "전북도": "전북",
        "전남광주시": "전남",
        "경상북도": "경북",
        "경상남도": "경남"
      };
      rName = shortMap[rName] || rName.substr(0, 2);
    }
    html += "<option value='" + escapeCompareHtml(rCode) + "'>" + escapeCompareHtml(rName) + "</option>";
  }
  return html;
}

// =========================================================================
// 진입점 (기존 compareCheck / openCompare 호환 + 공유 링크 진입 지원)
// =========================================================================

function compareCheck() {
  if (typeof login_status === "undefined" || !login_status) {
    $(".modal-backdrop").css({ width: "100%" });
    $("#baseModal").css({ width: "100%" });
    if (typeof openModal === "function") openModal("loginModal");
    if (typeof showLogin === "function") showLogin();
    return;
  }
  var initialComplex = (typeof aptData !== "undefined" && aptData && Array.isArray(aptData.data) && aptData.data[0])
    ? aptData.data[0]
    : null;
  openCompare(initialComplex);
}

function saveCompareSlotsToStorage() {
  if (compareState.isSharedView) return;
  try {
    var compact = compareState.slots.map(function (s) {
      return { code: s.code, gungu: s.gungu, sido: s.sido, name: s.name };
    });
    localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify({
      slots: compact,
      baseIndex: compareState.baseIndex
    }));
  } catch (_) {}
}

function pickDefaultSecondComplex(excludeCode, preferGungu) {
  var list = getCompareSearchingList();
  var candidates = [];
  for (var i = 0; i < list.length; i++) {
    var item = list[i];
    if (String(item["검색코드"]) === String(excludeCode)) continue;
    if (preferGungu && String(item["gungu"] || "").indexOf(preferGungu) >= 0) {
      candidates.push(item);
    }
  }
  if (candidates.length === 0) {
    candidates = list.filter(function (x) { return String(x["검색코드"]) !== String(excludeCode); });
  }
  candidates.sort(function (a, b) { return (Number(b["가치 총점"]) || 0) - (Number(a["가치 총점"]) || 0); });
  return candidates[0] || null;
}

function makeSlotFromSearchingItem(item, fallbackGungu, fallbackSido) {
  if (!item) return null;
  return {
    code: String(item["검색코드"] || ""),
    gungu: String(item["gungu"] || fallbackGungu || (typeof selectedSubRegion !== "undefined" ? selectedSubRegion : "")),
    sido: String(item["sido"] || fallbackSido || (typeof selectedRegion !== "undefined" ? selectedRegion : "Seoul")),
    name: getCompareAptDisplayName(item),
    data: null,
    deals: [],
    loading: true,
    error: false
  };
}

function openCompare(complex_data) {
  compareState.isSharedView = false;
  compareState.sharedShortId = "";
  compareState.sectionTab = "all";
  compareState.mobileSectionTab = "all";
  compareState.pyungBand = "all";
  compareState.mobileTargetOffset = 0;
  compareState.expandedPriceBands = {};
  compareState.expandedPriceCells = {};

  var curSido = typeof selectedRegion !== "undefined" ? selectedRegion : "Seoul";
  var curGungu = typeof selectedSubRegion !== "undefined" ? selectedSubRegion : "";
  var slots = [];
  var seen = {};

  // 1. 현재 단지 모달에서 누른 단지를 최상단에 배치
  if (complex_data && complex_data["검색코드"]) {
    var curCode = String(complex_data["검색코드"]).trim();
    if (curCode) {
      seen[curCode] = true;
      var found1 = findSearchingItemByCode(curCode);
      slots.push(makeSlotFromSearchingItem(found1 || complex_data, curGungu, curSido));
    }
  }

  // 2. 사용자가 '비교함 담기'로 저장한 전용 비교함(realrankus.compareCart.v1) 단지는 항상 함께 포함 (최대 COMPARE_MAX_SLOTS)
  try {
    var savedRaw = localStorage.getItem("realrankus.compareCart.v1");
    if (savedRaw) {
      var savedParsed = JSON.parse(savedRaw);
      var savedSlots = savedParsed && Array.isArray(savedParsed.slots) ? savedParsed.slots : [];
      for (var sIdx = 0; sIdx < savedSlots.length && slots.length < COMPARE_MAX_SLOTS; sIdx++) {
        var sv = savedSlots[sIdx];
        if (!sv || !sv.code) continue;
        var svCode = String(sv.code).trim();
        if (!svCode || seen[svCode]) continue;
        seen[svCode] = true;
        var foundSv = findSearchingItemByCode(svCode);
        if (foundSv) {
          slots.push(makeSlotFromSearchingItem(foundSv, sv.gungu || curGungu, sv.sido || curSido));
        } else {
          slots.push({
            code: svCode,
            gungu: String(sv.gungu || curGungu),
            sido: String(sv.sido || curSido),
            name: String(sv.name || svCode),
            data: null,
            deals: [],
            loading: true,
            error: false
          });
        }
      }
    }
  } catch (_) {}

  // 3. 비교함에 담긴 단지가 전혀 없어 1개뿐일 때만 동일 지역 기본 비교 단지 1개 보완
  while (slots.length < COMPARE_MIN_SLOTS) {
    var firstCode = slots[0] ? slots[0].code : "";
    var firstGungu = slots[0] ? slots[0].gungu : curGungu;
    var nextItem = pickDefaultSecondComplex(firstCode, firstGungu);
    if (!nextItem) break;
    var nextCode = String(nextItem["검색코드"]);
    if (!seen[nextCode]) {
      seen[nextCode] = true;
      slots.push(makeSlotFromSearchingItem(nextItem, firstGungu, curSido));
    } else {
      break;
    }
  }

  compareState.slots = slots;
  compareState.baseIndex = 0;

  showCompareModalShell();
  fetchAllCompareSlots();
}

// 2026-12-28: 비교함에 담은 단지만 그대로 단지 비교하기 모달로 열기 (임의 단지 자동 추가 없음)
window.openCompareWithSlots = function (rawSlots) {
  if (!Array.isArray(rawSlots) || rawSlots.length === 0) return;
  compareState.isSharedView = false;
  compareState.sharedShortId = "";
  compareState.sectionTab = "all";
  compareState.mobileSectionTab = "all";
  compareState.pyungBand = "all";
  compareState.mobileTargetOffset = 0;
  compareState.expandedPriceBands = {};
  compareState.expandedPriceCells = {};

  var curSido = typeof selectedRegion !== "undefined" ? selectedRegion : "Seoul";
  var curGungu = typeof selectedSubRegion !== "undefined" ? selectedSubRegion : "";
  var slots = [];
  var seen = {};

  for (var i = 0; i < rawSlots.length && slots.length < COMPARE_MAX_SLOTS; i++) {
    var r = rawSlots[i];
    if (!r || !r.code) continue;
    var code = String(r.code).trim();
    if (!code || seen[code]) continue;
    seen[code] = true;
    var found = findSearchingItemByCode(code);
    if (found) {
      slots.push(makeSlotFromSearchingItem(found, r.gungu || curGungu, r.sido || curSido));
    } else {
      slots.push({
        code: code,
        gungu: String(r.gungu || curGungu),
        sido: String(r.sido || curSido),
        name: String(r.name || code),
        data: null,
        deals: [],
        loading: true,
        error: false
      });
    }
  }

  compareState.slots = slots;
  compareState.baseIndex = 0;
  showCompareModalShell();
  fetchAllCompareSlots();
};

// 공유 링크 진입 복원 (비로그인 열람 허용)
function openSharedCompare(payload) {
  if (!payload || !Array.isArray(payload.codes) || payload.codes.length === 0) return;

  var uniqueCodes = [];
  var gungus = Array.isArray(payload.gungus) ? payload.gungus : [];
  var slots = [];

  for (var i = 0; i < payload.codes.length && slots.length < COMPARE_MAX_SLOTS; i++) {
    var rawCode = String(payload.codes[i] || "").trim();
    if (!rawCode) continue;
    // "gungu:code" 형태도 허용
    var code = rawCode;
    var gunguHint = gungus[i] ? String(gungus[i]) : "";
    if (rawCode.indexOf(":") > 0) {
      var sp = rawCode.split(":");
      gunguHint = sp[0];
      code = sp[1];
    }
    if (uniqueCodes.indexOf(code) >= 0) continue;
    uniqueCodes.push(code);

    var found = findSearchingItemByCode(code);
    if (found) {
      slots.push(makeSlotFromSearchingItem(found, gunguHint, found["sido"]));
    } else if (gunguHint) {
      slots.push({
        code: code,
        gungu: gunguHint,
        sido: "",
        name: "",
        data: null,
        deals: [],
        loading: true,
        error: false
      });
    }
  }

  if (slots.length === 0) {
    showCompareToast(compareT("ui.compare.invalid_share", "유효한 비교 단지 정보를 찾지 못했습니다.", "Could not find valid compared complexes."));
    return;
  }

  compareState.slots = slots;
  compareState.baseIndex = Math.max(0, Math.min(slots.length - 1, Number(payload.base) || 0));
  compareState.pyungBand = payload.band ? String(payload.band) : "all";
  compareState.sectionTab = payload.tab ? String(payload.tab) : "all";
  compareState.mobileSectionTab = "all";
  compareState.showDiff = String(payload.diff) === "1" || payload.diff === true;
  compareState.mobileTargetOffset = 0;
  compareState.isSharedView = true;
  compareState.sharedShortId = payload.id ? String(payload.id) : "";
  compareState.expandedPriceBands = {};
  compareState.expandedPriceCells = {};

  showCompareModalShell();
  fetchAllCompareSlots();
}

function checkAndOpenSharedCompare() {
  if (window._sharedCompareHandled) return;
  var payload = null;
  if (window.__SHARED_COMPARE__ && Array.isArray(window.__SHARED_COMPARE__.codes)) {
    payload = window.__SHARED_COMPARE__;
  } else {
    try {
      var params = new URLSearchParams(window.location.search);
      if (params.has("compare")) {
        var raw = params.get("compare") || "";
        var codes = raw.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
        if (codes.length > 0) {
          payload = {
            id: "",
            codes: codes,
            base: Number(params.get("base") || 0),
            band: params.get("band") || "all",
            tab: params.get("tab") || "all",
            diff: params.get("diff") === "1"
          };
        }
      }
    } catch (_) {}
  }

  if (payload) {
    window._sharedCompareHandled = true;
    openSharedCompare(payload);
  }
}

function showCompareModalShell() {
  var modalEl = document.getElementById("compareModal");
  if (!modalEl) return;

  $("#compareModalLabel").html("");
  $("#compareFooter").html("").removeClass("is-active");
  $("#compareDetail").html("<div id='compare5_root' class='cmp5-root'></div>");

  // 초기 페이지 로딩 오버레이가 비교 모달을 가리지 않도록 즉시 제거
  try { $("#pageLoadingBack").remove(); } catch (_) {}

  compareState.modalOpen = true;
  compareState._justOpened = true;
  compareState._wasLoading = false;
  modalEl.setAttribute("aria-hidden", "false");
  modalEl.onclick = function (e) {
    if (e.target === modalEl) closeCompareModal();
  };

  // 초기 레이아웃 강제 반영 후 2프레임 rAF로 부드러운 페이드+슬라이드업 트리거
  void modalEl.offsetHeight;
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      if (compareState.modalOpen) {
        modalEl.classList.add("is-open");
      }
    });
  });

  // Back 버튼으로 비교 모달만 닫히도록 자체 히스토리 상태 추가
  if (!compareState.modalHistoryPushed && window.history && typeof window.history.pushState === "function") {
    try {
      window.history.pushState({ compareModalOpen: true }, "", window.location.href);
      compareState.modalHistoryPushed = true;
      var hasUserAct = !(navigator && navigator.userActivation && navigator.userActivation.hasBeenActive === false);
      if (!hasUserAct) {
        compareState.pendingUserActivatedHistory = true;
      }
    } catch (_) {}
  }
}

function closeCompareModal(fromPopState) {
  if (compareState.searchOpen) {
    closeComplexSearch(true);
  }
  if (!compareState.modalOpen) return;
  compareState.modalOpen = false;

  var modalEl = document.getElementById("compareModal");
  if (modalEl) {
    modalEl.classList.remove("is-open");
    modalEl.setAttribute("aria-hidden", "true");
  }

  // 공유 링크 진입 시 모달 닫으면 URL 정리
  if (compareState.isSharedView && window.history && typeof window.history.replaceState === "function") {
    try {
      var u = new URL(window.location.href);
      if (u.pathname.indexOf("/c/") >= 0) {
        var targetPath = isCompareEn() ? "/en/" : "/";
        window.history.replaceState({}, document.title, targetPath);
      } else if (u.searchParams.has("compare")) {
        ["compare", "base", "band", "tab", "diff"].forEach(function (k) { u.searchParams.delete(k); });
        window.history.replaceState({}, document.title, u.pathname + (u.search ? u.search : ""));
      }
    } catch (_) {}
  }

  if (!fromPopState && compareState.modalHistoryPushed) {
    compareState.modalHistoryPushed = false;
    try {
      if (window.history && window.history.state && window.history.state.compareModalOpen) {
        compareState.ignoreNextPopState = true;
        setTimeout(function () { compareState.ignoreNextPopState = false; }, 400);
        window.history.back();
      }
    } catch (_) {}
  } else if (fromPopState) {
    compareState.modalHistoryPushed = false;
  }
}

document.addEventListener("keydown", function (e) {
  if (e.key !== "Escape") return;
  if (compareState.searchOpen) {
    closeComplexSearch();
  } else if (compareState.modalOpen) {
    closeCompareModal();
  }
});

// =========================================================================
// Firebase RTDB 병렬 데이터 로딩 (타임아웃 / 자동 재시도 / 무한로딩 Failsafe)
// =========================================================================

var COMPARE_SLOT_TIMEOUT_MS = 7000;
var COMPARE_SLOW_HINT_MS = 4500;
var COMPARE_HARD_WATCHDOG_MS = 16000;
var _compareFetchRunId = 0;
var _compareSlowTimer = null;
var _compareWatchdogTimer = null;

function clearCompareFetchTimers() {
  if (_compareSlowTimer) {
    clearTimeout(_compareSlowTimer);
    _compareSlowTimer = null;
  }
  if (_compareWatchdogTimer) {
    clearTimeout(_compareWatchdogTimer);
    _compareWatchdogTimer = null;
  }
}

function fetchFirebaseSlotOnce(gungu, code, timeoutMs) {
  return new Promise(function (resolve, reject) {
    var settled = false;
    var timer = setTimeout(function () {
      if (!settled) {
        settled = true;
        reject(new Error("COMPARE_SLOT_TIMEOUT"));
      }
    }, timeoutMs);

    try {
      firebase.database().ref().child("complex_info").child(gungu).child(code).get()
        .then(function (snapshot) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(snapshot);
        })
        .catch(function (err) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(err);
        });
    } catch (syncErr) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(syncErr);
      }
    }
  });
}

function fetchSingleCompareSlot(slot) {
  // gungu 누락 시 검색 데이터에서 1회 보완 조회
  if ((!slot.gungu || !String(slot.gungu).trim()) && slot.code) {
    var fallbackItem = findSearchingItemByCode(slot.code);
    if (fallbackItem && fallbackItem["gungu"]) {
      slot.gungu = String(fallbackItem["gungu"]);
      if (!slot.sido && fallbackItem["sido"]) slot.sido = String(fallbackItem["sido"]);
      if (!slot.name && fallbackItem["아파트명"]) slot.name = String(fallbackItem["아파트명"]);
    }
  }

  var safeGungu = String(slot.gungu || "").trim();
  var safeCode = String(slot.code || "").trim();
  if (!safeGungu || !safeCode) {
    slot.loading = false;
    slot.error = true;
    return Promise.resolve(slot);
  }

  var cacheKey = safeGungu + "::" + safeCode;
  if (compareState.cache[cacheKey]) {
    slot.data = compareState.cache[cacheKey];
    slot.name = getCompareAptDisplayName(slot.data, slot.name);
    slot.deals = buildSlotDeals(slot.data);
    slot.loading = false;
    slot.error = false;
    return Promise.resolve(slot);
  }

  if (typeof firebase === "undefined" || !firebase.database) {
    slot.loading = false;
    slot.error = true;
    return Promise.resolve(slot);
  }

  slot.loading = true;
  slot.error = false;

  var attemptFetch = function (attempt) {
    return fetchFirebaseSlotOnce(safeGungu, safeCode, COMPARE_SLOT_TIMEOUT_MS)
      .then(function (snapshot) {
        if (snapshot && snapshot.exists && snapshot.exists()) {
          var val = snapshot.val();
          if (val) {
            compareState.cache[cacheKey] = val;
            slot.data = val;
            slot.name = getCompareAptDisplayName(val, slot.name);
            slot.deals = buildSlotDeals(val);
            slot.loading = false;
            slot.error = false;
            return slot;
          }
        }
        slot.loading = false;
        slot.error = true;
        return slot;
      })
      .catch(function (err) {
        if (attempt < 1) {
          return new Promise(function (res) { setTimeout(res, 900); }).then(function () {
            return attemptFetch(attempt + 1);
          });
        }
        console.warn("[complex_compare] load failed:", safeCode, err && err.message);
        slot.loading = false;
        slot.error = true;
        return slot;
      });
  };

  return attemptFetch(0);
}

function fetchAllCompareSlots() {
  clearCompareFetchTimers();
  var runId = ++_compareFetchRunId;
  compareState.slowLoading = false;

  // 이미 캐시된 슬롯은 렌더 전에 동기 복원해 로딩 스피너 1프레임 깜빡임 방지
  var allCached = true;
  compareState.slots.forEach(function (slot) {
    var safeGungu = String(slot.gungu || "").trim();
    var safeCode = String(slot.code || "").trim();
    var cacheKey = safeGungu + "::" + safeCode;
    if (safeGungu && safeCode && compareState.cache[cacheKey]) {
      slot.data = compareState.cache[cacheKey];
      slot.name = getCompareAptDisplayName(slot.data, slot.name);
      slot.deals = buildSlotDeals(slot.data);
      slot.loading = false;
      slot.error = false;
    } else if (slot.loading || !slot.data) {
      allCached = false;
    }
  });

  renderCompareView();
  if (allCached) {
    saveCompareSlotsToStorage();
    return;
  }

  // 4.5초 이상 걸리면 지연 안내 + 수동 재시도 버튼 노출
  _compareSlowTimer = setTimeout(function () {
    if (runId !== _compareFetchRunId) return;
    if (compareState.slots.some(function (s) { return s.loading; })) {
      compareState.slowLoading = true;
      renderCompareView();
    }
  }, COMPARE_SLOW_HINT_MS);

  // 16초 하드 워치독: 어떤 예외 상황에서도 무한 스피너 강제 해제
  _compareWatchdogTimer = setTimeout(function () {
    if (runId !== _compareFetchRunId) return;
    var forced = false;
    compareState.slots.forEach(function (s) {
      if (s.loading) {
        s.loading = false;
        if (!s.data) s.error = true;
        forced = true;
      }
    });
    compareState.slowLoading = false;
    if (forced) {
      console.warn("[complex_compare] watchdog released stuck loading state");
      renderCompareView();
    }
  }, COMPARE_HARD_WATCHDOG_MS);

  Promise.all(compareState.slots.map(fetchSingleCompareSlot)).then(function () {
    if (runId !== _compareFetchRunId) return;
    clearCompareFetchTimers();
    compareState.slowLoading = false;
    saveCompareSlotsToStorage();
    renderCompareView();
  });
}

function retryFailedCompareSlots() {
  if (!Array.isArray(compareState.slots) || compareState.slots.length === 0) return;
  compareState.slots.forEach(function (s) {
    if (!s.data || s.error || s.loading) {
      s.error = false;
      s.loading = true;
    }
  });
  fetchAllCompareSlots();
}

function renderCompareLoadingBoxHtml() {
  var en = isCompareEn();
  var html = "<div class='cmp5-loading-box'>";
  html += "<div class='spinner-border text-secondary' role='status'></div>";
  if (compareState.slowLoading) {
    html += "<div class='cmp5-loading-hint'>" + (en ? "Taking longer than usual. Check network or retry." : "데이터 응답이 지연되고 있습니다.") + "</div>";
    html += "<button type='button' class='cmp5-retry-btn' onclick='retryFailedCompareSlots()'><i class='fa-solid fa-rotate-right'></i> " + (en ? "Retry" : "다시 시도") + "</button>";
  }
  html += "</div>";
  return html;
}

function renderCompareErrorBoxHtml() {
  var en = isCompareEn();
  return "<div class='cmp5-error-box'>"
    + "<i class='fa-solid fa-circle-exclamation cmp5-error-ico'></i>"
    + "<div class='cmp5-error-title'>" + (en ? "Failed to load complex data." : "비교 단지 정보를 불러오지 못했습니다.") + "</div>"
    + "<div class='cmp5-error-desc'>" + (en ? "Network may be unstable. Please try again." : "네트워크가 불안정하거나 일시적인 오류입니다. 다시 시도해 주세요.") + "</div>"
    + "<button type='button' class='cmp5-retry-btn' onclick='retryFailedCompareSlots()'><i class='fa-solid fa-rotate-right'></i> " + (en ? "Reload" : "다시 불러오기") + "</button>"
    + "</div>";
}

// =========================================================================
// 실거래가 파싱 (기존 다중 평형대 로직 유지 및 확장)
// =========================================================================

function parseCompareDealItems(area_array, sales_info_array, rent_info_array) {
  var items = [];
  if (!Array.isArray(area_array)) return items;

  for (var k = 0; k < area_array.length; k++) {
    var rawArea = String(area_array[k] || "").trim();
    if (!rawArea) continue;

    var pyungMatch = rawArea.match(/(\d+(?:\.\d+)?)\s*평/);
    var pyungVal = pyungMatch ? parseFloat(pyungMatch[1]) : parseFloat(rawArea);
    var supplyMatch = rawArea.match(/\(\s*(\d+(?:\.\d+)?)/);
    var supplyVal = supplyMatch ? parseFloat(supplyMatch[1]) : 0;

    var bandKey = "other";
    var bandOrder = 9999;
    if (isFinite(pyungVal) && pyungVal > 0) {
      bandOrder = pyungVal < 10 ? 0 : Math.floor(pyungVal / 10) * 10;
      bandKey = String(bandOrder);
    }

    var salesRaw = String(sales_info_array[k] || "거래 정보 없음").trim();
    var rentRaw = String(rent_info_array[k] || "거래 정보 없음").trim();

    var salePriceNum = null;
    var saleDateScore = 0;
    if (salesRaw && salesRaw !== "거래 정보 없음") {
      var sp = salesRaw.split("억");
      var pn = Number(sp[0]);
      if (isFinite(pn) && pn > 0) salePriceNum = pn;
      var sm = sp[1] || "";
      var dm = sm.match(/(\d{4})[.\-/](\d{2})[.\-/](\d{2})/);
      if (dm) saleDateScore = Number(dm[1] + dm[2] + dm[3]);
    }

    items.push({
      rawArea: rawArea,
      pyungVal: isFinite(pyungVal) ? pyungVal : 9999,
      supplyVal: isFinite(supplyVal) ? supplyVal : 0,
      bandKey: bandKey,
      bandOrder: bandOrder,
      salesRaw: salesRaw,
      rentRaw: rentRaw,
      salePriceNum: salePriceNum,
      saleDateScore: saleDateScore
    });
  }
  return items;
}

function buildSlotDeals(info) {
  if (!info) return [];
  var area_array = info["area_info"] ? String(info["area_info"]).split(",") : [];
  var sales_array = info["sales_info"] ? String(info["sales_info"]).split(",") : [];
  var rent_array = info["rent_info"] ? String(info["rent_info"]).split(",") : [];
  return parseCompareDealItems(area_array, sales_array, rent_array);
}

function getCompareBandLabel(bandKey) {
  if (bandKey === "other") {
    return compareT("ui.compare.band_other", "기타", "Other");
  }
  var n = Number(bandKey);
  if (n === 0) return isCompareEn() ? "<10py" : "10평 미만";
  return isCompareEn() ? (n + "py") : (n + "평대");
}

function formatCompareRpAreaCell(rawArea) {
  var text = String(rawArea || "").trim();
  if (isCompareEn()) text = text.replace(/평/g, "py");
  var m = text.match(/^([^(]+)\(([^)]+)\)$/);
  if (m) {
    return "<span class='cmp5-area-main'>" + escapeCompareHtml(m[1].trim()) + "</span> <span class='cmp5-area-sub'>(" + escapeCompareHtml(m[2].trim()) + ")</span>";
  }
  return "<span class='cmp5-area-main'>" + escapeCompareHtml(text) + "</span>";
}

function formatCompareRpMeta(rawMeta) {
  if (!rawMeta) return "";
  var s = String(rawMeta).trim().replace(/^\(/, "").replace(/\)$/, "").trim();
  if (isCompareEn()) s = s.replace(/층/g, "F");
  s = s.replace(/^20(\d{2})[.\-/](\d{2})[.\-/](\d{2})/, "$1.$2.$3").replace(/\s*,\s*/g, ", ");
  return s;
}

function formatDealPricePair(item, isEnMode) {
  var noData = isEnMode ? "No data" : "거래 없음";
  var saleTag = isEnMode ? "S" : "매";
  var rentTag = isEnMode ? "R" : "전";

  var saleHtml = "<span class='cmp5-tag is-sale'>" + saleTag + "</span><span class='cmp5-empty'>" + noData + "</span>";
  var rentHtml = "<span class='cmp5-tag is-rent'>" + rentTag + "</span><span class='cmp5-empty'>" + noData + "</span>";
  var saleMeta = "";
  var rentMeta = "";

  if (item.salesRaw && item.salesRaw !== "거래 정보 없음") {
    var sp = item.salesRaw.split("억");
    var pv = Number(sp[0]);
    if (isFinite(pv) && pv > 0) {
      var fp = isEnMode ? (Math.round(pv * 100).toLocaleString() + "M") : ((Math.round(pv * 100) / 100).toFixed(2) + "억");
      saleMeta = formatCompareRpMeta(sp[1] || "");
      saleHtml = "<span class='cmp5-tag is-sale'>" + saleTag + "</span><strong class='cmp5-price-val'>" + fp + "</strong>";
    }
  }
  if (item.rentRaw && item.rentRaw !== "거래 정보 없음") {
    var rp = item.rentRaw.split("억");
    var rv = Number(rp[0]);
    if (isFinite(rv) && rv > 0 && rp[1]) {
      var fr = isEnMode ? (Math.round(rv * 100).toLocaleString() + "M") : ((Math.round(rv * 100) / 100).toFixed(2) + "억");
      rentMeta = formatCompareRpMeta(rp[1] || "");
      rentHtml = "<span class='cmp5-tag is-rent'>" + rentTag + "</span><span class='cmp5-price-rent'>" + fr + "</span>";
    }
  }

  return {
    saleHtml: saleHtml,
    rentHtml: rentHtml,
    saleMeta: saleMeta,
    rentMeta: rentMeta
  };
}

function getRepresentativeSalePrice(slot, preferBand) {
  var deals = slot.deals || [];
  var candidates = deals.filter(function (d) { return d.salePriceNum != null; });
  if (!candidates.length) return null;

  var bandTarget = (preferBand && preferBand !== "all") ? preferBand : "30";
  var inBand = candidates.filter(function (d) { return d.bandKey === bandTarget; });
  var pool = inBand.length ? inBand : candidates;
  pool = pool.slice().sort(function (a, b) {
    if (b.saleDateScore !== a.saleDateScore) return b.saleDateScore - a.saleDateScore;
    return a.pyungVal - b.pyungVal;
  });
  return pool[0] ? pool[0].salePriceNum : null;
}

// =========================================================================
// 비교 카테고리 / 항목 정의 (PC & 모바일 100% 동일 데이터)
// =========================================================================

function getCompareSectionsDef() {
  var en = isCompareEn();
  var fmtParking = function (info) {
    var p = info["주차"];
    if (!p || p === "미정") return en ? "TBD" : "미정";
    if (en && typeof p === "string") return p.replace("세대당 ", "").replace("대", "/unit");
    return String(p);
  };
  var parseParkingNum = function (info) {
    var p = String(info["주차"] || "");
    var m = p.match(/(\d+(?:\.\d+)?)/);
    return m ? parseFloat(m[1]) : null;
  };
  var fmtHeating = function (info) {
    var h = info["난방"] || "--";
    if (en) {
      var dict = { "개별난방": "Individual", "지역난방": "District", "중앙난방": "Central", "도시가스": "City Gas", "미정": "TBD" };
      h = dict[h] || h;
    }
    return h;
  };
  var fmtEntrance = function (info) {
    var e = info["현관구조"] || "--";
    if (en) {
      var dict = { "계단식": "Staircase", "복도식": "Corridor", "복합식": "Mixed", "미정": "TBD" };
      e = dict[e] || e;
    }
    return e;
  };
  var fmtBuildYears = function (info) {
    var yr = info["준공년차"];
    var t = info["매매타입"] || "";
    var suffix = "";
    if (en) {
      if (t === "재건축") suffix = " (Reconstruction)";
      else if (t === "분양권") suffix = " (Pre-sale)";
      else if (t === "분양(예정)") suffix = " (Planned)";
      return yr + " yrs" + suffix;
    }
    if (t && t !== "아파트") suffix = " (" + t + ")";
    return yr + "년차" + suffix;
  };
  var fmtRatio = function (val) {
    if (val === "0" || val === 0 || val === undefined || val === null || isNaN(val)) return "--%";
    return val + "%";
  };
  var fmtPrimaryTrend = function (info) {
    var v = Number(info["초등학교학업성취도"]);
    if (v > 95 && v <= 100) return compareT("ui.report.transfer_in_heavy", "많은 전입", "High Inflow");
    if (v >= 92 && v <= 95) return compareT("ui.report.transfer_in_light", "적은 전입", "Light Inflow");
    if (v >= 88 && v < 92) return compareT("ui.report.transfer_neutral", "전입/전출 적음", "Stable");
    if (v >= 85 && v < 88) return compareT("ui.report.transfer_out_light", "적은 전출", "Light Outflow");
    return compareT("ui.report.transfer_out_heavy", "많은 전출", "High Outflow");
  };
  var hasTrans = function (info) {
    if (window.RRTransportHelper) return window.RRTransportHelper.hasTransportData(info);
    return !(info["교통총점"] === "NA" || info["교통총점"] === undefined || info["교통총점"] === 0 || info["교통총점"] === null);
  };
  var cmpMonth = (typeof selectedMonth !== "undefined") ? selectedMonth : "";
  var cmpAnyProvincial = false;
  var cmpAllProvincial = false;
  if (window.RRTransportHelper && typeof compareList !== "undefined" && Array.isArray(compareList) && compareList.length > 0) {
    var provCnt = 0;
    var validCnt = 0;
    for (var ci = 0; ci < compareList.length; ci++) {
      var cItem = compareList[ci] && (compareList[ci].info || compareList[ci]);
      if (cItem && hasTrans(cItem)) {
        validCnt++;
        if (window.RRTransportHelper.isProvincialTransport(cItem, cmpMonth)) provCnt++;
      }
    }
    cmpAnyProvincial = provCnt > 0;
    cmpAllProvincial = validCnt > 0 && provCnt === validCnt;
  }

  return [
    {
      id: "living",
      title: compareT("ui.living", "주거 환경", "Living"),
      shortTitle: compareT("ui.living", "주거", "Living"),
      scoreKey: "주거총점",
      comment: compareT("ui.compare.rebuild_comment", "재건축 아파트의 경우 용적률 및 건폐율이 낮아 사업성이 좋을 수 있으므로, 대지지분을 함께 고려해 주거 가치 점수를 산정합니다."),
      rows: [
        {
          label: compareT("ui.compare.address", "주소", "Address"),
          mobLabel: en ? "Addr" : "주소",
          getVal: function () { return null; },
          fmt: function (info, mob) { return escapeCompareHtml(getCompareAddressText(info, mob)); },
          mode: null
        },
        {
          label: compareT("ui.compare.years", "준공년차", "Age"),
          mobLabel: en ? "Age" : "년차",
          getVal: function (info) { var n = Number(info["준공년차"]); return isFinite(n) ? n : null; },
          fmt: function (info) { return escapeCompareHtml(fmtBuildYears(info)); },
          mode: "min",
          unit: en ? "y" : "년"
        },
        {
          label: compareT("ui.compare.house_num", "세대수", "Units"),
          mobLabel: en ? "Units" : "세대수",
          getVal: function (info) { var n = Number(info["세대수"]); return isFinite(n) ? n : null; },
          fmt: function (info) { var n = Number(info["세대수"]) || 0; return n.toLocaleString() + (en ? " units" : "세대"); },
          mode: "max",
          unit: ""
        },
        {
          label: compareT("ui.compare.parking", "주차", "Parking"),
          mobLabel: en ? "Park" : "주차",
          getVal: parseParkingNum,
          fmt: function (info) { return escapeCompareHtml(fmtParking(info)); },
          mode: "max",
          unit: en ? "" : "대"
        },
        {
          label: compareT("ui.compare.heating", "난방 / 현관", "Heat / Entry"),
          mobLabel: en ? "Heat" : "난방/현관",
          getVal: function () { return null; },
          fmt: function (info) { return escapeCompareHtml(fmtHeating(info) + " / " + fmtEntrance(info)); },
          mode: null
        },
        {
          label: compareT("ui.compare.floor_rate", "용적률 / 건폐율", "FAR / BCR"),
          mobLabel: en ? "FAR" : "용적/건폐",
          getVal: function (info) { var n = Number(info["용적률"]); return (isFinite(n) && n > 0) ? n : null; },
          fmt: function (info) { return escapeCompareHtml(fmtRatio(info["용적률"]) + " / " + fmtRatio(info["건폐율"])); },
          mode: "min",
          unit: "%"
        }
      ]
    },
    {
      id: "trans",
      title: compareT("ui.transport", "교통 접근성", "Transport"),
      shortTitle: compareT("ui.transport", "교통", "Trans"),
      scoreKey: "교통총점",
      comment: cmpAllProvincial
        ? compareT("ui.report.transport_guide_provincial", "가장 가까운 광역교통(KTX/SRT, 고속도로 IC, 버스터미널) 및 주요 출근 거점은 평일 출근시간(목요일 08:00 출발) 자차 이동 기준입니다.", "Nearest regional transit and commuting hubs are based on weekday rush-hour driving times (Thu 08:00 departure).")
        : (cmpAnyProvincial
            ? (en
                ? "Metropolitan/major cities use public transit times (T-MAP 08:00), and provincial cities use weekday rush-hour driving times (08:00)."
                : "수도권과 광역시는 평일 출근시간(08:00) T-MAP 대중교통 기준이며, 지방 시군구는 광역교통 및 자차 출근 거점 기준입니다.")
            : compareT("ui.report.transport_guide_v2027", "가장 가까운 역은 직선거리 기준입니다. 주요 거점은 수도권과 광역시 핵심 업무지구 및 첨단 일자리 거점을 의미하며, 평일 출근시간(08:00) T-MAP 대중교통 기준입니다.", "Nearest station uses straight-line distance. Key hubs represent major business and tech employment centers by weekday 08:00 T-MAP transit.")),
      rows: [
        {
          label: cmpAllProvincial
            ? compareT("ui.report.nearest_wide_transit_label", "가장 가까운 광역교통", "Nearest Transit Hub")
            : (cmpAnyProvincial ? (en ? "Nearest Station / Transit Hub" : "가까운 역 / 광역교통") : compareT("ui.compare.nearest_station", "가장 가까운 역", "Nearest Station")),
          mobLabel: cmpAllProvincial ? (en ? "Transit" : "광역교통") : (en ? "Station" : "가까운역"),
          getVal: function (info) {
            if (!hasTrans(info)) return null;
            var d = Number(info["가까운역거리"]);
            return isFinite(d) ? Math.round(d) : null;
          },
          fmt: function (info) {
            if (!hasTrans(info)) return "--";
            var formatted = window.RRTransportHelper
              ? window.RRTransportHelper.formatNearestTransit(info, en, cmpMonth)
              : ((en ? (info["closest_station"] || info["가까운역이름"]) : (info["가까운역이름"] + "역")) + " (" + Math.round(Number(info["가까운역거리"]) || 0) + "m)");
            var line = cleanBracketList(en ? (info["Line_EN"] || info["역노선"]) : info["역노선"]);
            return escapeCompareHtml(formatted) + (line ? "<div class='cmp5-subtext'>" + escapeCompareHtml(line) + "</div>" : "");
          },
          mode: "min",
          unit: "m"
        },
        {
          label: cmpAllProvincial
            ? compareT("ui.report.car_30m_label", "자차 30분 출근 거점", "Work Hubs (30m Car)")
            : compareT("ui.compare.within_30m", "30분 이내 주요 거점", "Hubs (30m)"),
          mobLabel: cmpAllProvincial ? (en ? "30m Car" : "자차30분") : (en ? "30m" : "30분거점"),
          getVal: function (info) { return hasTrans(info) ? (Number(info["30분이내주요거점역"]) || 0) : null; },
          fmt: function (info) {
            if (!hasTrans(info)) return "--";
            var cnt = info["30분이내주요거점역"] + (en ? "" : "개");
            var names = cleanBracketList(en ? (info["Key_stations_30m"] || info["30분거점역이름"]) : info["30분거점역이름"]);
            return escapeCompareHtml(cnt) + (names ? "<div class='cmp5-subtext'>" + escapeCompareHtml(names) + "</div>" : "");
          },
          mode: "max",
          unit: en ? "" : "개"
        },
        {
          label: cmpAllProvincial
            ? compareT("ui.report.car_1h_label", "자차 1시간 광역 거점", "Regional Hubs (1h Car)")
            : compareT("ui.compare.within_1h", "1시간 이내 주요 거점", "Hubs (1h)"),
          mobLabel: cmpAllProvincial ? (en ? "1h Car" : "자차1시간") : (en ? "1h" : "1시간거점"),
          getVal: function (info) { return hasTrans(info) ? (Number(info["1시간이내주요거점역"]) || 0) : null; },
          fmt: function (info) {
            if (!hasTrans(info)) return "--";
            var cnt = info["1시간이내주요거점역"] + (en ? "" : "개");
            var names = cleanBracketList(en ? (info["Key_stations_1h"] || info["1시간거점역이름"]) : info["1시간거점역이름"]);
            return escapeCompareHtml(cnt) + (names ? "<div class='cmp5-subtext'>" + escapeCompareHtml(names) + "</div>" : "");
          },
          mode: "max",
          unit: en ? "" : "개"
        }
      ]
    },
    {
      id: "infra",
      title: compareT("ui.infra", "생활 인프라", "Infra"),
      shortTitle: compareT("ui.infra", "인프라", "Infra"),
      scoreKey: "인프라총점",
      rows: [
        {
          label: compareT("ui.compare.dept_store", "백화점 (3km)", "Dept Store (3km)"),
          mobLabel: en ? "Dept" : "백화점",
          getVal: function (info) { return Number(info["3km이내백화점수"]) || 0; },
          fmt: function (info) { return (Number(info["3km이내백화점수"]) || 0) + (en ? "" : "개"); },
          mode: "max",
          unit: en ? "" : "개"
        },
        {
          label: compareT("ui.compare.outlet", "아울렛/몰 (5km)", "Mall (5km)"),
          mobLabel: en ? "Mall" : "아울렛",
          getVal: function (info) { return Number(info["5km이내아울렛몰수"]) || 0; },
          fmt: function (info) { return (Number(info["5km이내아울렛몰수"]) || 0) + (en ? "" : "개"); },
          mode: "max",
          unit: en ? "" : "개"
        },
        {
          label: compareT("ui.compare.mart", "대형마트 (1km)", "Hypermarket (1km)"),
          mobLabel: en ? "Mart" : "대형마트",
          getVal: function (info) { return Number(info["1km이내대형먀트수"]) || 0; },
          fmt: function (info) { return (Number(info["1km이내대형먀트수"]) || 0) + (en ? "" : "개"); },
          mode: "max",
          unit: en ? "" : "개"
        },
        {
          label: compareT("ui.compare.market_300m", "상권 (300m)", "Retail (300m)"),
          mobLabel: en ? "Retail" : "상권",
          getVal: function (info) { return Number(info["300m이내점포수"]) || 0; },
          fmt: function (info) {
            var c = Number(info["300m이내상권"]) || 0;
            var t = Number(info["300m이내점포수"]) || 0;
            return en ? (c + " areas (" + t + ")") : (c + "개 (총 " + t + "개)");
          },
          mode: "max",
          unit: ""
        },
        {
          label: compareT("ui.compare.bank", "은행 (500m)", "Bank (500m)"),
          mobLabel: en ? "Bank" : "은행",
          getVal: function (info) { return Number(info["500m이내은행수"]) || 0; },
          fmt: function (info) { return (Number(info["500m이내은행수"]) || 0) + (en ? "" : "개"); },
          mode: "max",
          unit: en ? "" : "개"
        },
        {
          label: compareT("ui.compare.hospital", "병원 (500m)", "Clinic (500m)"),
          mobLabel: en ? "Clinic" : "병원",
          getVal: function (info) { return Number(info["500m이내병원수"]) || 0; },
          fmt: function (info) { return (Number(info["500m이내병원수"]) || 0) + (en ? "" : "개"); },
          mode: "max",
          unit: en ? "" : "개"
        },
        {
          label: compareT("ui.compare.big_hospital", "대형병원 (5km)", "Hospital (5km)"),
          mobLabel: en ? "Hosp" : "대형병원",
          getVal: function (info) { return Number(info["5km이내대형병원수"]) || 0; },
          fmt: function (info) { return (Number(info["5km이내대형병원수"]) || 0) + (en ? "" : "개"); },
          mode: "max",
          unit: en ? "" : "개"
        },
        {
          label: compareT("ui.compare.park", "공원 (500m)", "Park (500m)"),
          mobLabel: en ? "Park" : "공원",
          getVal: function (info) { return Number(info["500m이내공원수"]) || 0; },
          fmt: function (info) { return (Number(info["500m이내공원수"]) || 0) + (en ? "" : "개"); },
          mode: "max",
          unit: en ? "" : "개"
        },
        {
          label: compareT("ui.compare.big_park", "대형공원 (1km)", "Big Park (1km)"),
          mobLabel: en ? "BigPark" : "대형공원",
          getVal: function (info) { return Number(info["800m이내대형공원수"]) || 0; },
          fmt: function (info) { return (Number(info["800m이내대형공원수"]) || 0) + (en ? "" : "개"); },
          mode: "max",
          unit: en ? "" : "개"
        },
        {
          label: compareT("ui.compare.harmful", "혐오시설 (3km)", "Disamenity (3km)"),
          mobLabel: en ? "Hazard" : "혐오시설",
          getVal: function (info) { return Number(info["3km이내혐오시설수"]) || 0; },
          fmt: function (info) { return (Number(info["3km이내혐오시설수"]) || 0) + (en ? "" : "개"); },
          mode: "min",
          unit: en ? "" : "개"
        }
      ]
    },
    {
      id: "edu",
      title: compareT("ui.edu", "교육 환경", "Education"),
      shortTitle: compareT("ui.edu", "교육", "Edu"),
      scoreKey: "학군총점",
      rows: [
        {
          label: compareT("ui.compare.pSchool_distance", "초교 거리", "Elem Dist"),
          mobLabel: en ? "Elem" : "초교거리",
          getVal: function (info) { var d = Number(info["초등학교거리"]); return isFinite(d) ? Math.round(d) : null; },
          fmt: function (info) {
            var d = Number(info["초등학교거리"]) || 0;
            var minD = d - 100 < 0 ? parseInt(d * 0.8, 10) : parseInt(d - 100, 10);
            var maxD = parseInt(d, 10);
            return minD.toLocaleString() + "~" + maxD.toLocaleString() + "m";
          },
          mode: "min",
          unit: "m"
        },
        {
          label: compareT("ui.compare.pSchool_change", "초교 학생증감", "Student Trend"),
          mobLabel: en ? "Trend" : "학생증감",
          getVal: function () { return null; },
          fmt: function (info) { return escapeCompareHtml(fmtPrimaryTrend(info)); },
          mode: null
        },
        {
          label: compareT("ui.compare.mSchool_achievement", "중등 학업성취도", "Mid Achievement"),
          mobLabel: en ? "MidAch" : "중등성취",
          getVal: function (info) { var n = Number(info["중학교학업성취도"]); return isFinite(n) ? Number(n.toFixed(1)) : null; },
          fmt: function (info) { var n = Number(info["중학교학업성취도"]); return isFinite(n) ? (n.toFixed(1) + "%") : "--"; },
          mode: "max",
          unit: "%"
        },
        {
          label: compareT("ui.compare.academy_300m", "학원가 (500m)", "Academy (500m)"),
          mobLabel: en ? "Acad500" : "학원500m",
          getVal: function (info) { return Number(info["500m이내학원수"]) || 0; },
          fmt: function (info) {
            var c = Number(info["500m이내학원가"]) || 0;
            var t = Number(info["500m이내학원수"]) || 0;
            return en ? (c + " areas (" + t + ")") : (c + "개 (총 " + t + "개)");
          },
          mode: "max",
          unit: ""
        },
        {
          label: compareT("ui.compare.academy_1km", "학원가 (1km)", "Academy (1km)"),
          mobLabel: en ? "Acad1km" : "학원1km",
          getVal: function (info) { return Number(info["1km이내학원수"]) || 0; },
          fmt: function (info) {
            var c = Number(info["1km이내학원가"]) || 0;
            var t = Number(info["1km이내학원수"]) || 0;
            return en ? (c + " areas (" + t + ")") : (c + "개 (총 " + t + "개)");
          },
          mode: "max",
          unit: ""
        },
        {
          label: compareT("ui.compare.edu_harmful", "유흥/모텔 (300m)", "Harmful (300m)"),
          mobLabel: en ? "Harm" : "유흥/모텔",
          getVal: function (info) {
            return (Number(info["300m이내유흥주점"]) || 0) + (Number(info["300m이내단란주점"]) || 0) + (Number(info["300m이내모텔"]) || 0);
          },
          fmt: function (info) {
            var total = (Number(info["300m이내유흥주점"]) || 0) + (Number(info["300m이내단란주점"]) || 0) + (Number(info["300m이내모텔"]) || 0);
            return total + (en ? "" : "개");
          },
          mode: "min",
          unit: en ? "" : "개"
        }
      ]
    }
  ];
}

// =========================================================================
// 메인 렌더링 (PC 5열 매트릭스 vs 모바일 미러 뷰)
// =========================================================================

function findCompareBestSet(values, mode) {
  var set = Object.create(null);
  if (!compareState.highlightBest || !mode) return set;
  var valid = [];
  for (var i = 0; i < values.length; i++) {
    if (typeof values[i] === "number" && isFinite(values[i])) {
      valid.push({ v: values[i], i: i });
    }
  }
  if (valid.length < 2) return set;
  var target = mode === "max"
    ? Math.max.apply(null, valid.map(function (x) { return x.v; }))
    : Math.min.apply(null, valid.map(function (x) { return x.v; }));
  // 모두 동일하면 강조하지 않음
  var allEqual = valid.every(function (x) { return x.v === target; });
  if (allEqual) return set;
  valid.forEach(function (x) { if (x.v === target) set[x.i] = true; });
  return set;
}

function formatCompareDiff(val, baseVal, mode, unit) {
  if (!compareState.showDiff || typeof val !== "number" || typeof baseVal !== "number" || !isFinite(val) || !isFinite(baseVal)) return "";
  var diff = Math.round((val - baseVal) * 100) / 100;
  if (diff === 0) return "";
  var isGood = mode === "min" ? diff < 0 : diff > 0;
  var sign = diff > 0 ? "+" : "";
  return " <span class='cmp5-diff " + (isGood ? "is-pos" : "is-neg") + "'>(" + sign + diff + (unit || "") + ")</span>";
}

function getCompareActionIconsHtml(isSmall) {
  var sz = isSmall ? "is-sm" : "";
  var en = isCompareEn();
  var html = "<div class='cmp5-icon-group' data-html2canvas-ignore='true'>";
  // 적색 원형 이미지 캡쳐 버튼 (클릭 시 Pill 확장 + 진행률 %)
  html += "<button type='button' class='cmp5-circle-btn is-capture " + sz + "' onclick='captureCompareReport(this)' title='" + (en ? "Save image" : "비교 이미지 캡쳐 저장") + "' aria-label='Capture'>"
    + "<span class='cmp5-btn-icon'><i class='fa-solid fa-camera'></i></span>"
    + "<span class='cmp5-btn-progress'><span class='spinner-border spinner-border-sm' role='status' aria-hidden='true'></span><span class='cmp5-btn-status'>" + (en ? "Saving (" : "이미지 저장 중 (") + "<span class='cmp5-btn-pct'>0%</span>)</span></span>"
    + "</button>";
  // 화이트 원형 공유 버튼 (클릭 시 Pill 확장 + 공유 이미지 생성 중 진행률)
  html += "<button type='button' class='cmp5-circle-btn is-share " + sz + "' onclick='shareCompareLink(\"link\", this)' title='" + (en ? "Copy share link" : "단축 공유 링크 복사") + "' aria-label='Share'>"
    + "<span class='cmp5-btn-icon'><i class='fa-solid fa-share-nodes'></i></span>"
    + "<span class='cmp5-btn-progress'><span class='spinner-border spinner-border-sm' role='status' aria-hidden='true'></span><span class='cmp5-btn-status'>" + (en ? "Creating thumbnail (" : "썸네일 생성 중 (") + "<span class='cmp5-btn-pct'>0%</span>)</span></span>"
    + "</button>";
  // 카카오 원형 공유 버튼 (클릭 시 Pill 확장 + 공유 이미지 생성 중 진행률)
  html += "<button type='button' class='cmp5-circle-btn is-kakao " + sz + "' onclick='shareCompareLink(\"kakao\", this)' title='" + (en ? "Share via KakaoTalk" : "카카오톡 공유하기") + "' aria-label='KakaoTalk'>"
    + "<span class='cmp5-btn-icon'><svg viewBox='0 0 24 24' width='" + (isSmall ? "14" : "16") + "' height='" + (isSmall ? "14" : "16") + "' fill='currentColor'><path d='M12 3C6.48 3 2 6.48 2 10.76c0 2.75 1.83 5.16 4.58 6.53l-.96 3.55c-.08.3.26.54.52.37l4.18-2.77c.55.08 1.11.12 1.68.12 5.52 0 10-3.48 10-7.8C22 6.48 17.52 3 12 3z'/></svg></span>"
    + "<span class='cmp5-btn-progress'><span class='spinner-border spinner-border-sm' role='status' aria-hidden='true'></span><span class='cmp5-btn-status'>" + (en ? "Creating thumbnail (" : "썸네일 생성 중 (") + "<span class='cmp5-btn-pct'>0%</span>)</span></span>"
    + "</button>";
  html += "</div>";
  return html;
}

function startCompareButtonProgress(btnEl) {
  if (!btnEl) return { set: function () {}, stop: function () {} };
  var pctEl = btnEl.querySelector(".cmp5-btn-pct");
  var currentPct = 8;
  btnEl.dataset.busy = "1";
  btnEl.classList.add("is-busy");
  if (pctEl) pctEl.textContent = currentPct + "%";

  var timer = setInterval(function () {
    if (currentPct < 88) {
      currentPct += Math.max(1, Math.round((88 - currentPct) * 0.16));
      if (pctEl) pctEl.textContent = currentPct + "%";
    }
  }, 160);

  return {
    set: function (p) {
      if (p > currentPct) {
        currentPct = Math.min(100, Math.round(p));
        if (pctEl) pctEl.textContent = currentPct + "%";
      }
    },
    stop: function () {
      clearInterval(timer);
      if (pctEl) pctEl.textContent = "100%";
      setTimeout(function () {
        btnEl.classList.remove("is-busy");
        btnEl.dataset.busy = "0";
        if (pctEl) pctEl.textContent = "0%";
      }, 260);
    }
  };
}

function syncCompareModalWidth() {
  var dlg = document.querySelector("#compareModal .compare-modal-dialog");
  if (!dlg) return;
  var cnt = compareState.slots.length;
  dlg.classList.remove("is-cols-2", "is-cols-3plus");
  if (cnt <= 2) {
    dlg.classList.add("is-cols-2");
  } else {
    dlg.classList.add("is-cols-3plus");
  }
}

var _compareRevealTimer = null;

function renderCompareView() {
  var root = document.getElementById("compare5_root");
  if (!root) return;

  if (_compareRevealTimer) {
    clearTimeout(_compareRevealTimer);
    _compareRevealTimer = null;
  }

  syncCompareModalWidth();
  var anyLoading = compareState.slots.some(function (s) { return s.loading; });
  var isMob = isCompareMobileViewport();
  var wasLoading = Boolean(compareState._wasLoading);
  var justOpened = Boolean(compareState._justOpened);
  compareState._wasLoading = anyLoading;
  compareState._justOpened = false;

  var buildHtml = function () {
    var html = "";
    if (compareState.isSharedView) {
      html += "<div class='cmp5-shared-banner' data-html2canvas-ignore='true'>"
        + "<span class='cmp5-shared-pill'>" + (isCompareEn() ? "Shared Comparison" : "공유된 비교 결과") + "</span>"
        + "<span class='cmp5-shared-desc'>" + (isCompareEn() ? "Viewing shared complexes" : "공유 링크로 전달된 비교 화면입니다") + "</span>"
        + "</div>";
    }
    html += isMob ? renderMobileCompareHtml(anyLoading) : renderPCCompareHtml(anyLoading);
    return html;
  };

  var commitAndReveal = function (shouldFadeIn) {
    root.innerHTML = buildHtml();
    renderCompareFooter(isMob, anyLoading);

    if (shouldFadeIn && !anyLoading) {
      var bodyEl = root.querySelector(".cmp5-body, .cmp5-mob-body");
      if (bodyEl) {
        bodyEl.classList.add("is-entering");
        void bodyEl.offsetHeight;
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            if (bodyEl && bodyEl.parentNode) {
              bodyEl.classList.remove("is-entering");
            }
          });
        });
      }
    }
  };

  // 로딩 완료 전환 시: 스피너를 먼저 부드럽게 페이드아웃(160ms)한 뒤 카드를 페이드인(380ms)
  if (wasLoading && !anyLoading) {
    var loaderEl = root.querySelector(".cmp5-loading-box");
    if (loaderEl) {
      loaderEl.classList.add("is-fading-out");
      _compareRevealTimer = setTimeout(function () {
        _compareRevealTimer = null;
        commitAndReveal(true);
      }, 170);
      return;
    }
    commitAndReveal(true);
    return;
  }

  commitAndReveal(justOpened && !anyLoading);
}

function renderCompareFooter(isMob, anyLoading) {
  var footer = document.getElementById("compareFooter");
  if (!footer) return;
  if (!isMob || anyLoading || !Array.isArray(compareState.slots) || compareState.slots.length < 2) {
    footer.innerHTML = "";
    footer.classList.remove("is-active");
    return;
  }
  var en = isCompareEn();
  var targets = getCompareMobileTargets();
  var disableNav = targets.length <= 1 ? " disabled" : "";
  footer.innerHTML = "<div class='cmp5-mob-pager' data-html2canvas-ignore='true'>"
    + "<button type='button' class='cmp5-pager-btn' onclick='stepCompareMobileTarget(-1)'" + disableNav + ">← " + (en ? "Prev" : "이전 단지") + "</button>"
    + "<span class='cmp5-pager-txt'>" + (compareState.mobileTargetOffset + 1) + " / " + Math.max(1, targets.length) + "</span>"
    + "<button type='button' class='cmp5-pager-btn' onclick='stepCompareMobileTarget(1)'" + disableNav + ">" + (en ? "Next" : "다음 단지") + " →</button>"
    + "</div>";
  footer.classList.add("is-active");
}

// -------------------------------------------------------------------------
// PC 5열 매트릭스 렌더링
// -------------------------------------------------------------------------

function renderPCCompareHtml(anyLoading) {
  var slots = compareState.slots;
  var en = isCompareEn();
  var html = "";

  // 1) 상단 Sticky 헤더 (단지 카드 + 글로벌 옵션 + 원형 아이콘 버튼)
  html += "<div class='cmp5-sticky-header'>";
  html += "<div class='cmp5-toolbar'>";
  html += "<div class='cmp5-toolbar-left'>"
    + "<span class='cmp5-toolbar-title'>" + (en ? "Complex Comparison" : "단지 비교") + "</span>"
    + "<span class='cmp5-slot-count'>" + slots.length + " / " + COMPARE_MAX_SLOTS + "</span>"
    + "</div>";
  html += "<div class='cmp5-toolbar-right' data-html2canvas-ignore='true'>"
    + "<label class='cmp5-toggle-chip'><input type='checkbox' " + (compareState.showDiff ? "checked" : "") + " onchange='toggleCompareDiff(this.checked)' /><span>" + (en ? "Diff (±)" : "기준 대비 차이(±)") + "</span></label>"
    + "<label class='cmp5-toggle-chip'><input type='checkbox' " + (compareState.highlightBest ? "checked" : "") + " onchange='toggleCompareBest(this.checked)' /><span>" + (en ? "Highlight Best" : "1위 하이라이트") + "</span></label>"
    + getCompareActionIconsHtml(false)
    + "</div>";
  html += "</div>";

  // 단지 카드 행
  html += "<div class='cmp5-cards-grid'>";
  for (var i = 0; i < slots.length; i++) {
    var s = slots[i];
    var color = COMPARE_SLOT_COLORS[i % COMPARE_SLOT_COLORS.length];
    var isBase = i === compareState.baseIndex;
    var rankTxt = s.data ? ("Rank " + getCompareRankGrade(s.data)) : (s.loading ? "..." : "-");
    var regShort = s.data ? getCompareRegionShort(s.data) : "";

    html += "<div class='cmp5-card " + (isBase ? "is-base" : "") + "' onmouseenter='setCompareHover(" + i + ")' onmouseleave='setCompareHover(-1)'>";
    html += "<div class='cmp5-card-top'>";
    html += "<div class='cmp5-card-name-wrap'>"
      + "<span class='cmp5-dot' style='background:" + color + "'></span>"
      + "<button type='button' class='cmp5-card-name' onclick='openCompareSearchModal(" + i + ")' title='" + escapeCompareHtml(s.name) + "'>" + escapeCompareHtml(s.name || (en ? "Loading..." : "불러오는 중...")) + "</button>"
      + "</div>";
    html += "<div class='cmp5-card-actions' data-html2canvas-ignore='true'>"
      + "<button type='button' class='cmp5-base-btn " + (isBase ? "is-active" : "") + "' onclick='setCompareBase(" + i + ")'>" + (en ? "Base" : "기준") + "</button>"
      + (slots.length > COMPARE_MIN_SLOTS ? "<button type='button' class='cmp5-del-btn' onclick='removeCompareSlot(" + i + ")' aria-label='Remove'>×</button>" : "")
      + "</div>";
    html += "</div>";
    html += "<div class='cmp5-card-bottom'>"
      + "<span class='cmp5-card-region'>" + escapeCompareHtml(regShort) + "</span>"
      + "<span class='cmp5-rank-badge'>" + escapeCompareHtml(rankTxt) + "</span>"
      + "</div>";
    html += "</div>";
  }
  if (slots.length < COMPARE_MAX_SLOTS) {
    html += "<button type='button' class='cmp5-add-card' data-html2canvas-ignore='true' onclick='openCompareSearchModal(null)'>"
      + "<span class='cmp5-add-plus'>+</span>"
      + "<span>" + (en ? ("Add (" + slots.length + "/5)") : ("단지 추가 (" + slots.length + "/5)")) + "</span>"
      + "</button>";
  }
  html += "</div>";

  // 섹션 필터 탭
  var secTabs = [
    { id: "all", label: en ? "All" : "전체 보기" },
    { id: "summary", label: en ? "Charts" : "종합 차트" },
    { id: "living", label: en ? "Living" : "주거" },
    { id: "trans", label: en ? "Transport" : "교통" },
    { id: "infra", label: en ? "Infra" : "인프라" },
    { id: "edu", label: en ? "Education" : "교육" },
    { id: "price", label: en ? "Prices" : "실거래가" }
  ];
  html += "<div class='cmp5-sec-tabs' data-html2canvas-ignore='true'>";
  secTabs.forEach(function (tb) {
    html += "<button type='button' class='cmp5-sec-tab " + (compareState.sectionTab === tb.id ? "is-active" : "") + "' onclick='setCompareSectionTab(\"" + tb.id + "\")'>" + tb.label + "</button>";
  });
  html += "</div>";
  html += "</div>"; // sticky header end

  if (anyLoading) {
    html += renderCompareLoadingBoxHtml();
    return html;
  }

  var hasAnyLoadedPC = slots.some(function (s) { return !!s.data; });
  if (!hasAnyLoadedPC) {
    html += renderCompareErrorBoxHtml();
    return html;
  }

  html += "<div class='cmp5-body'>";
  if (slots.some(function (s) { return s.error || !s.data; })) {
    html += "<div class='cmp5-partial-warn' data-html2canvas-ignore='true'>"
      + "<span>" + (en ? "Some complexes failed to load." : "일부 단지 정보를 불러오지 못했습니다.") + "</span>"
      + "<button type='button' class='cmp5-retry-btn is-sm' onclick='retryFailedCompareSlots()'><i class='fa-solid fa-rotate-right'></i> " + (en ? "Retry" : "다시 시도") + "</button>"
      + "</div>";
  }

  // 2) 종합 차트 (최소/최대 자동 보정 4대 가치 레이더맵 + 등급 vs 가격 산점도)
  if (compareState.sectionTab === "all" || compareState.sectionTab === "summary") {
    html += "<div class='cmp5-charts-grid'>";
    html += renderPCRadarCardHtml();
    html += renderPCScatterCardHtml();
    html += "</div>";
  }

  // 3) 4대 카테고리 매트릭스 (주거/교통/인프라/교육 — table-layout:fixed 동일 가로폭)
  var sections = getCompareSectionsDef();
  var minW = 145 + slots.length * 185;
  var colgroup = buildPCColgroupHtml(slots.length);
  var baseSlot = slots[compareState.baseIndex] || slots[0];

  sections.forEach(function (sec) {
    if (compareState.sectionTab !== "all" && compareState.sectionTab !== sec.id) return;
    var scoreVals = slots.map(function (s) { return s.data ? getCompareScore(s.data, sec.scoreKey) : null; });
    var bestScores = findCompareBestSet(scoreVals, "max");
    var baseScore = baseSlot && baseSlot.data ? getCompareScore(baseSlot.data, sec.scoreKey) : null;

    html += "<div class='cmp5-section-card'>";
    html += "<div class='cmp5-table-scroll'>";
    html += "<table class='cmp5-matrix-table' style='min-width:" + minW + "px'>" + colgroup;
    html += "<thead><tr>";
    html += "<th class='cmp5-sticky-col cmp5-th-title'>" + escapeCompareHtml(sec.title) + "</th>";
    for (var i = 0; i < slots.length; i++) {
      var s = slots[i];
      var color = COMPARE_SLOT_COLORS[i % COMPARE_SLOT_COLORS.length];
      var sc = scoreVals[i];
      var isBest = !!bestScores[i];
      var diffHtml = i === compareState.baseIndex ? "" : formatCompareDiff(sc, baseScore, "max", "");
      var scText = sc === null ? compareT("ui.compare.not_applicable", "해당없음", "N/A") : sc.toFixed(1);
      var barW = sc === null ? 0 : Math.max(0, Math.min(100, sc));

      html += "<th class='cmp5-th-complex " + (isBest ? "is-best" : "") + "'>"
        + "<div class='cmp5-th-head'>"
        + "<span class='cmp5-th-name'>" + escapeCompareHtml(s.name) + "</span>"
        + "<span class='cmp5-th-score " + (isBest ? "is-bold" : "") + "'>" + scText + diffHtml + "</span>"
        + "</div>"
        + "<div class='cmp5-bar-track'><div class='cmp5-bar-fill' style='width:" + barW + "%; background:" + color + "'></div></div>"
        + "</th>";
    }
    html += "</tr></thead><tbody>";

    sec.rows.forEach(function (row) {
      var vals = slots.map(function (s) { return s.data ? row.getVal(s.data) : null; });
      var bestSet = findCompareBestSet(vals, row.mode);
      var baseVal = baseSlot && baseSlot.data ? row.getVal(baseSlot.data) : null;

      html += "<tr>";
      html += "<td class='cmp5-sticky-col cmp5-td-label'>" + escapeCompareHtml(row.label) + "</td>";
      for (var j = 0; j < slots.length; j++) {
        var sl = slots[j];
        var isBestCell = !!bestSet[j];
        var dHtml = j === compareState.baseIndex ? "" : formatCompareDiff(vals[j], baseVal, row.mode, row.unit);
        var cellBody = sl.data ? row.fmt(sl.data, false) : "--";
        html += "<td class='cmp5-td-val " + (isBestCell ? "is-best is-bold" : "") + "'>" + cellBody + dHtml + "</td>";
      }
      html += "</tr>";
    });

    html += "</tbody></table></div>";
    if (sec.comment) {
      html += "<div class='cmp5-sec-comment'>" + escapeCompareHtml(sec.comment) + "</div>";
    }
    html += "</div>";
  });

  // 4) 실거래가 섹션 (동적 평형대 필터 + 다중 타입 접기/펼치기)
  if (compareState.sectionTab === "all" || compareState.sectionTab === "price") {
    html += renderPCPriceSectionHtml(minW, colgroup);
  }

  html += "</div>";
  return html;
}

function buildPCColgroupHtml(count) {
  var cols = "<col style='width:145px;' />";
  for (var i = 0; i < count; i++) {
    cols += "<col style='width:calc((100% - 145px) / " + count + ");' />";
  }
  return "<colgroup>" + cols + "</colgroup>";
}

function renderPCRadarCardHtml() {
  var slots = compareState.slots;
  var en = isCompareEn();
  var axes = [
    { key: "주거총점", label: en ? "Living" : "주거" },
    { key: "교통총점", label: en ? "Trans" : "교통" },
    { key: "인프라총점", label: en ? "Infra" : "인프라" },
    { key: "학군총점", label: en ? "Edu" : "교육" }
  ];

  var allVals = [];
  slots.forEach(function (s) {
    if (!s.data) return;
    axes.forEach(function (ax) {
      var v = getCompareScore(s.data, ax.key);
      if (v !== null) allVals.push(v);
    });
  });

  var rawMin = allVals.length ? Math.min.apply(null, allVals) : 0;
  var rawMax = allVals.length ? Math.max.apply(null, allVals) : 100;
  var scaleMin = Math.max(0, Math.floor((rawMin - 6) / 5) * 5);
  var scaleMax = Math.min(100, Math.ceil((rawMax + 2) / 5) * 5);
  if (scaleMax - scaleMin < 15) scaleMin = Math.max(0, scaleMax - 15);

  var cx = 200, cy = 134, r = 92;
  var angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];

  var rings = "";
  for (var st = 1; st <= 4; st++) {
    var frac = st / 4;
    var tickVal = Math.round(scaleMin + (scaleMax - scaleMin) * frac);
    var pts = angles.map(function (a) {
      return (cx + Math.cos(a) * r * frac).toFixed(1) + "," + (cy + Math.sin(a) * r * frac).toFixed(1);
    }).join(" ");
    rings += "<polygon points='" + pts + "' fill='none' stroke='" + (st === 4 ? "#CBD5E1" : "#E5E9F0") + "' stroke-width='1' stroke-dasharray='" + (st === 4 ? "" : "3 3") + "' />";
    rings += "<text x='" + (cx + 5) + "' y='" + (cy - r * frac + 4).toFixed(1) + "' fill='#8993a2' font-size='11'>" + tickVal + "</text>";
  }
  rings += "<text x='" + cx + "' y='" + (cy + 4) + "' text-anchor='middle' fill='#8993a2' font-size='10'>" + scaleMin + "</text>";

  var axisLines = "";
  angles.forEach(function (a, i) {
    var x2 = cx + Math.cos(a) * r;
    var y2 = cy + Math.sin(a) * r;
    var lx = cx + Math.cos(a) * (r + 24);
    var ly = cy + Math.sin(a) * (r + 20) + 4;
    axisLines += "<line x1='" + cx + "' y1='" + cy + "' x2='" + x2.toFixed(1) + "' y2='" + y2.toFixed(1) + "' stroke='#E2E8F0' stroke-width='1' />";
    axisLines += "<text x='" + lx.toFixed(1) + "' y='" + ly.toFixed(1) + "' text-anchor='middle' fill='#273247' font-size='12' font-weight='700'>" + axes[i].label + "</text>";
  });

  var polys = "";
  slots.forEach(function (s, idx) {
    if (!s.data) return;
    var color = COMPARE_SLOT_COLORS[idx % COMPARE_SLOT_COLORS.length];
    var coords = axes.map(function (ax, ai) {
      var v = getCompareScore(s.data, ax.key);
      var eff = v === null ? scaleMin : v;
      var norm = Math.max(0.05, Math.min(1, (eff - scaleMin) / Math.max(1, scaleMax - scaleMin)));
      var rr = r * norm;
      return { x: cx + Math.cos(angles[ai]) * rr, y: cy + Math.sin(angles[ai]) * rr };
    });
    var pts = coords.map(function (p) { return p.x.toFixed(1) + "," + p.y.toFixed(1); }).join(" ");
    var dots = coords.map(function (p) {
      return "<circle cx='" + p.x.toFixed(1) + "' cy='" + p.y.toFixed(1) + "' r='2.5' fill='" + color + "' stroke='#FFFFFF' stroke-width='1' />";
    }).join("");
    polys += "<g class='cmp5-radar-poly' data-ridx='" + idx + "' onmouseenter='setCompareHover(" + idx + ")' onmouseleave='setCompareHover(-1)'>"
      + "<polygon points='" + pts + "' fill='" + color + "' fill-opacity='0.12' stroke='" + color + "' stroke-width='1.5' />"
      + dots + "</g>";
  });

  var legend = slots.map(function (s, idx) {
    var color = COMPARE_SLOT_COLORS[idx % COMPARE_SLOT_COLORS.length];
    return "<span class='cmp5-legend-item' onmouseenter='setCompareHover(" + idx + ")' onmouseleave='setCompareHover(-1)'>"
      + "<span class='cmp5-dot' style='background:" + color + "'></span>" + escapeCompareHtml(s.name) + "</span>";
  }).join("");

  return "<div class='cmp5-chart-card'>"
    + "<div class='cmp5-chart-head'>"
    + "<div><div class='cmp5-chart-title'>" + (en ? "4-Factor Value Comparison" : "4대 가치 점수 비교") + "</div>"
    + "<div class='cmp5-chart-sub'>" + (en ? "Auto-scaled axis to highlight differences" : "비교 단지 점수 구간에 맞춰 최소/최대 축을 자동 확대했습니다") + "</div></div>"
    + "<span class='cmp5-scale-badge'>" + (en ? (scaleMin + "~" + scaleMax) : ("축 구간 " + scaleMin + "~" + scaleMax + "점")) + "</span>"
    + "</div>"
    + "<div class='cmp5-svg-wrap'><svg viewBox='0 0 400 268' class='cmp5-radar-svg'>" + rings + axisLines + polys + "</svg></div>"
    + "<div class='cmp5-legend-row'>" + legend + "</div>"
    + "</div>";
}

function renderPCScatterCardHtml() {
  var slots = compareState.slots;
  var en = isCompareEn();
  var W = 420, H = 268, padL = 52, padR = 24, padT = 20, padB = 34;
  var plotW = W - padL - padR;
  var plotH = H - padT - padB;

  var pts = [];
  slots.forEach(function (s, idx) {
    if (!s.data) return;
    var price = getRepresentativeSalePrice(s, compareState.pyungBand);
    if (price === null) return;
    pts.push({
      idx: idx,
      name: s.name,
      price: price,
      tier: getCompareRankTierNum(s.data),
      color: COMPARE_SLOT_COLORS[idx % COMPARE_SLOT_COLORS.length]
    });
  });

  var svgBody = "";
  if (pts.length === 0) {
    svgBody = "<div class='cmp5-empty-chart'>" + (en ? "No recent sale data to plot" : "산점도를 표시할 최근 매매 실거래가가 없습니다") + "</div>";
  } else {
    var minP = Math.max(1, Math.floor(Math.min.apply(null, pts.map(function (p) { return p.price; })) - 3));
    var maxP = Math.ceil(Math.max.apply(null, pts.map(function (p) { return p.price; })) + 3);
    if (maxP <= minP) maxP = minP + 5;
    var minT = 1.0, maxT = 4.6;

    var mapX = function (v) { return padL + ((v - minP) / Math.max(1, maxP - minP)) * plotW; };
    var mapY = function (v) { return padT + plotH - ((v - minT) / (maxT - minT)) * plotH; };

    var grid = "<rect x='" + padL + "' y='" + padT + "' width='" + (plotW * 0.48).toFixed(1) + "' height='" + (plotH * 0.46).toFixed(1) + "' fill='#5A9379' fill-opacity='0.08' rx='6' />"
      + "<text x='" + (padL + 8) + "' y='" + (padT + 17) + "' fill='#3D7A63' font-size='11' font-weight='600'>" + (en ? "High Value Zone" : "가성비 우수 존") + "</text>";

    [
      { v: 4.15, label: "Rank S" },
      { v: 3.15, label: "Rank A+" },
      { v: 2.15, label: "Rank A" },
      { v: 1.25, label: "Rank B" }
    ].forEach(function (rt) {
      var y = mapY(rt.v);
      grid += "<line x1='" + padL + "' y1='" + y.toFixed(1) + "' x2='" + (W - padR) + "' y2='" + y.toFixed(1) + "' stroke='#E5E9F0' stroke-dasharray='3 3' />";
      grid += "<text x='" + (padL - 8) + "' y='" + (y + 4).toFixed(1) + "' text-anchor='end' fill='#64748B' font-size='11' font-weight='600'>" + rt.label + "</text>";
    });

    for (var gi = 0; gi <= 4; gi++) {
      var x = padL + (plotW / 4) * gi;
      var pv = Math.round(minP + ((maxP - minP) / 4) * gi);
      grid += "<line x1='" + x.toFixed(1) + "' y1='" + padT + "' x2='" + x.toFixed(1) + "' y2='" + (H - padB) + "' stroke='#E5E9F0' stroke-dasharray='3 3' />";
      grid += "<text x='" + x.toFixed(1) + "' y='" + (H - 10) + "' text-anchor='middle' fill='#64748B' font-size='11'>" + pv + (en ? "B" : "억") + "</text>";
    }

    var dots = pts.map(function (p) {
      var px = mapX(p.price);
      var py = mapY(p.tier);
      var anchor = px > W - 125 ? "end" : "start";
      var dx = anchor === "end" ? -9 : 9;
      return "<g onmouseenter='setCompareHover(" + p.idx + ")' onmouseleave='setCompareHover(-1)' style='cursor:pointer'>"
        + "<circle cx='" + px.toFixed(1) + "' cy='" + py.toFixed(1) + "' r='6.5' fill='" + p.color + "' stroke='#FFFFFF' stroke-width='2' />"
        + "<text x='" + (px + dx).toFixed(1) + "' y='" + (py + 4).toFixed(1) + "' text-anchor='" + anchor + "' fill='#273247' font-size='11' font-weight='600'>" + escapeCompareHtml(p.name) + "</text>"
        + "</g>";
    }).join("");

    svgBody = "<div class='cmp5-svg-wrap'><svg viewBox='0 0 " + W + " " + H + "' class='cmp5-scatter-svg'>" + grid + dots + "</svg></div>";
  }

  var bandTitle = compareState.pyungBand === "all"
    ? (en ? "30py / Latest" : "30평대 기준")
    : getCompareBandLabel(compareState.pyungBand);

  return "<div class='cmp5-chart-card'>"
    + "<div class='cmp5-chart-head'>"
    + "<div><div class='cmp5-chart-title'>" + (en ? "Rank vs Price Positioning" : "등급 vs 가격 포지셔닝") + " (" + escapeCompareHtml(bandTitle) + ")</div>"
    + "<div class='cmp5-chart-sub'>" + (en ? "Top-left indicates stronger value per price" : "좌측 상단일수록 가격 대비 입지 등급이 우수합니다") + "</div></div>"
    + "<span class='cmp5-scale-badge'>X: " + (en ? "Price" : "매매가") + " / Y: RANK</span>"
    + "</div>"
    + svgBody
    + "</div>";
}

function renderPCPriceSectionHtml(minW, colgroup) {
  var slots = compareState.slots;
  var en = isCompareEn();

  // 모든 슬롯의 보유 평형대 동적 수집
  var bandOrderMap = Object.create(null);
  slots.forEach(function (s) {
    (s.deals || []).forEach(function (item) {
      bandOrderMap[item.bandKey] = item.bandOrder;
    });
  });
  var bandKeys = Object.keys(bandOrderMap).sort(function (a, b) {
    return bandOrderMap[a] - bandOrderMap[b];
  });

  if (compareState.pyungBand !== "all" && bandKeys.indexOf(compareState.pyungBand) < 0) {
    compareState.pyungBand = "all";
  }

  var filterHtml = "<button type='button' class='cmp5-band-btn " + (compareState.pyungBand === "all" ? "is-active" : "") + "' onclick='setComparePyungBand(\"all\")'>" + (en ? "All Sizes" : "전체 평형") + "</button>";
  bandKeys.forEach(function (bk) {
    filterHtml += "<button type='button' class='cmp5-band-btn " + (compareState.pyungBand === bk ? "is-active" : "") + "' onclick='setComparePyungBand(\"" + bk + "\")'>" + escapeCompareHtml(getCompareBandLabel(bk)) + "</button>";
  });

  var activeBands = compareState.pyungBand === "all" ? bandKeys : [compareState.pyungBand];
  var html = "<div class='cmp5-section-card'>";
  html += "<div class='cmp5-price-header'>"
    + "<div><div class='cmp5-price-title'>" + compareT("ui.compare.real_price", "실거래가 비교 (평형대별 매매 / 전세)", "Real Prices by Size") + "</div>"
    + "<div class='cmp5-price-sub'>" + (en ? "Click a row to see deal date and floor" : "관심 평형대만 필터링하고, 항목을 클릭해 거래일, 층수를 확인하세요") + "</div></div>"
    + "<div class='cmp5-band-bar' data-html2canvas-ignore='true'>" + filterHtml + "</div>"
    + "</div>";

  html += "<div class='cmp5-table-scroll'><table class='cmp5-matrix-table' style='min-width:" + minW + "px'>" + colgroup;
  html += "<thead><tr><th class='cmp5-sticky-col cmp5-th-title'>" + (en ? "Size Band" : "평형대") + "</th>";
  slots.forEach(function (s, idx) {
    var color = COMPARE_SLOT_COLORS[idx % COMPARE_SLOT_COLORS.length];
    html += "<th class='cmp5-th-price-cpx'><span class='cmp5-dot' style='background:" + color + "'></span><span>" + escapeCompareHtml(s.name) + "</span></th>";
  });
  html += "</tr></thead><tbody>";

  // 최근 실거래 요약 행
  html += "<tr><td class='cmp5-sticky-col cmp5-td-label'>" + compareT("ui.compare.recent_deal", "최근 매매", "Latest Sale") + "</td>";
  slots.forEach(function (s) {
    html += "<td class='cmp5-td-val'>" + formatCompareLatestDeal(s.data, false) + "</td>";
  });
  html += "</tr>";

  if (activeBands.length === 0) {
    html += "<tr><td class='cmp5-sticky-col cmp5-td-label'>-</td><td colspan='" + slots.length + "' class='cmp5-td-val cmp5-empty'>" + (en ? "No deal history" : "평형별 거래 정보가 없습니다") + "</td></tr>";
  } else {
    activeBands.forEach(function (bk) {
      var bandLabel = getCompareBandLabel(bk);
      var bandKey = "band::" + bk;
      var isExpanded = !!compareState.expandedPriceBands[bandKey];

      var perSlotItems = slots.map(function (s) {
        return (s.deals || []).filter(function (d) { return d.bandKey === bk; }).sort(function (a, b) {
          if (a.pyungVal !== b.pyungVal) return a.pyungVal - b.pyungVal;
          return a.supplyVal - b.supplyVal;
        });
      });

      var maxAllInBand = 0;
      perSlotItems.forEach(function (arr) {
        if (arr.length > maxAllInBand) maxAllInBand = arr.length;
      });
      var hasMoreInBand = maxAllInBand > 3;
      var rowCount = Math.max(1, isExpanded ? maxAllInBand : Math.min(3, maxAllInBand));

      for (var r = 0; r < rowCount; r++) {
        var isLastInBand = (r === rowCount - 1);
        html += "<tr class='cmp5-price-row" + (isLastInBand ? " is-band-end" : "") + "'>";

        // 첫 번째 행에만 평형대 라벨(rowspan) 상단 정렬 출력
        if (r === 0) {
          html += "<td class='cmp5-sticky-col cmp5-td-label cmp5-td-band-label' rowspan='" + rowCount + "'>"
            + "<div class='cmp5-band-label-txt'>" + escapeCompareHtml(bandLabel) + "</div>"
            + (hasMoreInBand
              ? "<button type='button' class='cmp5-more-btn is-band-toggle' data-html2canvas-ignore='true' onclick='toggleCompareBandExpand(\"" + escapeCompareHtml(bandKey) + "\")'>"
                + (isExpanded ? (en ? "Less" : "접기") : (en ? ("+" + (maxAllInBand - 3) + " more") : ("+" + (maxAllInBand - 3) + "개 더보기")))
                + "</button>"
              : "")
            + "</td>";
        }

        for (var i = 0; i < slots.length; i++) {
          var s = slots[i];
          var items = perSlotItems[i];

          if (items.length === 0) {
            if (r === 0) {
              html += "<td class='cmp5-td-val cmp5-td-price-cell cmp5-empty is-band-end' rowspan='" + rowCount + "'>" + compareT("ui.compare.no_area", "평형 없음", "No size") + "</td>";
            }
            continue;
          }

          if (r < items.length) {
            var item = items[r];
            var pair = formatDealPricePair(item, en);
            var detailKey = s.code + "::" + bk + "::" + r;
            var showMeta = !!compareState.expandedPriceCells[detailKey];
            html += "<td class='cmp5-td-val cmp5-td-price-cell is-clickable' onclick='toggleComparePriceMeta(\"" + escapeCompareHtml(detailKey) + "\")'>"
              + "<div class='cmp5-deal-area'>" + formatCompareRpAreaCell(item.rawArea) + "</div>"
              + "<div class='cmp5-deal-prices'><div>" + pair.saleHtml + "</div><div>" + pair.rentHtml + "</div></div>"
              + (showMeta && (pair.saleMeta || pair.rentMeta)
                ? "<div class='cmp5-deal-meta'>" + escapeCompareHtml([pair.saleMeta ? ((en ? "S: " : "매: ") + pair.saleMeta) : "", pair.rentMeta ? ((en ? "R: " : "전: ") + pair.rentMeta) : ""].filter(Boolean).join(" / ")) + "</div>"
                : "")
              + "</td>";
          } else {
            html += "<td class='cmp5-td-val cmp5-td-price-cell is-empty-slot'></td>";
          }
        }
        html += "</tr>";
      }
    });
  }

  html += "</tbody></table></div></div>";
  return html;
}

function formatCompareLatestDeal(info, mobile) {
  if (!info || !info["last_sales"]) return compareT("ui.compare.no_deal_history", "거래 이력 없음", "No history");
  var parts = String(info["last_sales"]).split(",");
  var dDate = parts[0] || "";
  var dPrice = parts[1];
  var dArea = parts[2] || "";
  if (!dPrice || isNaN(Number(dPrice))) {
    return compareT("ui.compare.no_deal_history", "거래 이력 없음", "No history");
  }
  if (isCompareEn()) {
    var aEn = dArea.replace(/평/g, "py");
    var pEn = Math.round(Number(dPrice) / 100).toLocaleString() + "M";
    return escapeCompareHtml(aEn + ", " + pEn) + (mobile ? "<br>" : ", ") + "<span class='cmp5-subtext'>" + escapeCompareHtml(dDate.substr(2)) + "</span>";
  }
  var pKo = (Math.round(Number(dPrice) / 100) / 100).toLocaleString() + "억";
  return escapeCompareHtml(dArea + ", " + pKo) + (mobile ? "<br>" : ", ") + "<span class='cmp5-subtext'>" + escapeCompareHtml(dDate.substr(2)) + "</span>";
}

// -------------------------------------------------------------------------
// 모바일: 기존 중앙 대칭(미러) 1:1 비교 유지 + 2~5번 단지 전환/추가/삭제/기준 전환
// -------------------------------------------------------------------------

function getCompareMobileTargets() {
  var list = [];
  for (var i = 0; i < compareState.slots.length; i++) {
    if (i !== compareState.baseIndex) {
      list.push({ slot: compareState.slots[i], idx: i });
    }
  }
  return list;
}

function renderMobileCompareHtml(anyLoading) {
  var slots = compareState.slots;
  var en = isCompareEn();
  var baseIdx = compareState.baseIndex;
  var base = slots[baseIdx] || slots[0];
  var baseColor = COMPARE_SLOT_COLORS[baseIdx % COMPARE_SLOT_COLORS.length];

  var targets = getCompareMobileTargets();
  if (compareState.mobileTargetOffset >= targets.length) compareState.mobileTargetOffset = 0;
  var activeObj = targets[compareState.mobileTargetOffset] || { slot: slots[1] || slots[0], idx: slots[1] ? 1 : 0 };
  var target = activeObj.slot;
  var targetIdx = activeObj.idx;
  var targetColor = COMPARE_SLOT_COLORS[targetIdx % COMPARE_SLOT_COLORS.length];
  var canRemove = slots.length > COMPARE_MIN_SLOTS;

  var html = "";
  html += "<div class='cmp5-mob-sticky'>";

  // 상단 타이틀 + 원형 아이콘(적색 카메라, 공유, 카카오)
  html += "<div class='cmp5-mob-topbar'>"
    + "<span class='cmp5-mob-title'>" + (en ? ("Compare (" + slots.length + ")") : ("단지 비교 (" + slots.length + "개)")) + "</span>"
    + getCompareActionIconsHtml(true)
    + "</div>";

  // 비교 대상 라운딩 박스 행 ('비교대상' 라벨 없음, 선택 시 어두운 반전 #2B3648, + 추가 포함)
  html += "<div class='cmp5-mob-targets' data-html2canvas-ignore='true'>";
  targets.forEach(function (tObj, ti) {
    var col = COMPARE_SLOT_COLORS[tObj.idx % COMPARE_SLOT_COLORS.length];
    var isActive = ti === compareState.mobileTargetOffset;
    html += "<div class='cmp5-mob-target-box " + (isActive ? "is-active" : "") + "' onclick='selectCompareMobileTarget(" + tObj.idx + ")'>"
      + "<span class='cmp5-dot' style='background:" + col + "'></span>"
      + "<span>" + escapeCompareHtml(tObj.slot.name || "...") + "</span>"
      + (canRemove ? "<button type='button' class='cmp5-mob-box-del' onclick='event.stopPropagation(); removeCompareSlot(" + tObj.idx + ")' aria-label='Remove'>×</button>" : "")
      + "</div>";
  });
  if (slots.length < COMPARE_MAX_SLOTS) {
    html += "<button type='button' class='cmp5-mob-add-box' onclick='openCompareSearchModal(null)'>" + (en ? "+ Add" : "+ 추가") + "</button>";
  }
  html += "</div>";

  // 3열 미러 헤더: [기준(좌) | VS | 비교(우)]
  html += "<div class='cmp5-mob-vs-header'>";
  // 좌측 기준
  html += "<div class='cmp5-mob-vs-side is-left'>"
    + "<div class='cmp5-mob-side-top'>"
    + (canRemove ? "<button type='button' class='cmp5-del-btn' data-html2canvas-ignore='true' onclick='removeCompareSlot(" + baseIdx + ")'>×</button>" : "<span></span>")
    + "<span class='cmp5-mob-base-tag'>" + (en ? "Base" : "기준") + "</span>"
    + "</div>"
    + "<button type='button' class='cmp5-mob-cpx-btn is-right' onclick='openCompareSearchModal(" + baseIdx + ")'>"
    + "<span>" + escapeCompareHtml(base ? base.name : "") + "</span><span class='cmp5-dot' style='background:" + baseColor + "'></span>"
    + "</button>"
    + "<div class='cmp5-mob-rank'>Rank " + (base && base.data ? getCompareRankGrade(base.data) : "-") + "</div>"
    + "</div>";

  html += "<div class='cmp5-mob-vs-mid'>VS</div>";

  // 우측 비교
  html += "<div class='cmp5-mob-vs-side is-right'>"
    + "<div class='cmp5-mob-side-top'>"
    + "<span class='cmp5-mob-idx-tag'>" + (en ? "Compare " : "비교 ") + (compareState.mobileTargetOffset + 1) + "/" + Math.max(1, targets.length) + "</span>"
    + "<div class='cmp5-mob-side-btns' data-html2canvas-ignore='true'>"
    + "<button type='button' class='cmp5-mob-promote-btn' onclick='setCompareBase(" + targetIdx + ")'>" + (en ? "Base" : "기준") + "</button>"
    + (canRemove ? "<button type='button' class='cmp5-del-btn' onclick='removeCompareSlot(" + targetIdx + ")'>×</button>" : "")
    + "</div>"
    + "</div>"
    + "<button type='button' class='cmp5-mob-cpx-btn is-left' onclick='openCompareSearchModal(" + targetIdx + ")'>"
    + "<span class='cmp5-dot' style='background:" + targetColor + "'></span><span>" + escapeCompareHtml(target ? target.name : "") + "</span>"
    + "</button>"
    + "<div class='cmp5-mob-rank'>Rank " + (target && target.data ? getCompareRankGrade(target.data) : "-") + "</div>"
    + "</div>";
  html += "</div>";

  // 모바일 카테고리 탭
  var mTabs = [
    { id: "all", label: en ? "All" : "전체" },
    { id: "living", label: en ? "Living" : "주거" },
    { id: "trans", label: en ? "Trans" : "교통" },
    { id: "infra", label: en ? "Infra" : "인프라" },
    { id: "edu", label: en ? "Edu" : "교육" },
    { id: "price", label: en ? "Price" : "실거래가" }
  ];
  html += "<div class='cmp5-sec-tabs is-mob' data-html2canvas-ignore='true'>";
  mTabs.forEach(function (mt) {
    html += "<button type='button' class='cmp5-sec-tab " + (compareState.mobileSectionTab === mt.id ? "is-active" : "") + "' onclick='setCompareMobileSectionTab(\"" + mt.id + "\")'>" + mt.label + "</button>";
  });
  html += "</div>";
  html += "</div>"; // sticky end

  if (anyLoading) {
    html += renderCompareLoadingBoxHtml();
    return html;
  }

  if (!base || !base.data || !target || !target.data) {
    html += renderCompareErrorBoxHtml();
    return html;
  }

  html += "<div class='cmp5-mob-body'>";

  var sections = getCompareSectionsDef();
  sections.forEach(function (sec) {
    if (compareState.mobileSectionTab !== "all" && compareState.mobileSectionTab !== sec.id) return;
    var bScore = getCompareScore(base.data, sec.scoreKey);
    var tScore = getCompareScore(target.data, sec.scoreKey);
    var bBold = bScore !== null && tScore !== null && bScore > tScore;
    var tBold = bScore !== null && tScore !== null && tScore > bScore;

    html += "<div class='cmp5-mob-card'>";
    // 미러 점수 막대 헤더 (54px 중앙 + 6px 세로선 바)
    html += "<div class='cmp5-mob-mirror-head'>"
      + "<div class='cmp5-mob-bar-cell is-left'>"
      + "<div class='cmp5-mob-score " + (bBold ? "is-bold" : "") + "'>" + (bScore === null ? (en ? "N/A" : "해당없음") : bScore.toFixed(1)) + "</div>"
      + "<div class='cmp5-bar-track is-mirror-left'><div class='cmp5-bar-fill' style='width:" + (bScore || 0) + "%; background:" + baseColor + "'></div></div>"
      + "</div>"
      + "<div class='cmp5-mob-mid-title'>" + escapeCompareHtml(sec.shortTitle) + "</div>"
      + "<div class='cmp5-mob-bar-cell is-right'>"
      + "<div class='cmp5-mob-score " + (tBold ? "is-bold" : "") + "'>" + (tScore === null ? (en ? "N/A" : "해당없음") : tScore.toFixed(1)) + "</div>"
      + "<div class='cmp5-bar-track'><div class='cmp5-bar-fill' style='width:" + (tScore || 0) + "%; background:" + targetColor + "'></div></div>"
      + "</div>"
      + "</div>";

    // 미러 항목 행 (1fr 54px 1fr)
    sec.rows.forEach(function (row) {
      var bv = row.getVal(base.data);
      var tv = row.getVal(target.data);
      var bWin = false, tWin = false;
      if (compareState.highlightBest && row.mode && typeof bv === "number" && typeof tv === "number" && bv !== tv) {
        var tIsGood = row.mode === "min" ? tv < bv : tv > bv;
        tWin = tIsGood;
        bWin = !tIsGood;
      }
      html += "<div class='cmp5-mob-mirror-row'>"
        + "<div class='cmp5-mob-cell is-left " + (bWin ? "is-best is-bold" : "") + "'>" + row.fmt(base.data, true) + "</div>"
        + "<div class='cmp5-mob-mid-label'>" + escapeCompareHtml(row.mobLabel || row.label) + "</div>"
        + "<div class='cmp5-mob-cell is-right " + (tWin ? "is-best is-bold" : "") + "'>" + row.fmt(target.data, true) + "</div>"
        + "</div>";
    });
    html += "</div>";
  });

  // 모바일 실거래가 미러 비교
  if (compareState.mobileSectionTab === "all" || compareState.mobileSectionTab === "price") {
    html += renderMobilePriceMirrorHtml(base, target);
  }

  html += "</div>";
  return html;
}

function renderMobilePriceMirrorHtml(base, target) {
  var en = isCompareEn();
  var bandOrderMap = Object.create(null);
  (base.deals || []).concat(target.deals || []).forEach(function (d) {
    bandOrderMap[d.bandKey] = d.bandOrder;
  });
  var bandKeys = Object.keys(bandOrderMap).sort(function (a, b) {
    return bandOrderMap[a] - bandOrderMap[b];
  });

  var html = "<div class='cmp5-mob-card'>";
  html += "<div class='cmp5-mob-price-title'>" + compareT("ui.compare.real_price", "실거래가 (평형대별)", "Real Prices") + "</div>";

  // 최근 매매 미러 행
  html += "<div class='cmp5-mob-mirror-row'>"
    + "<div class='cmp5-mob-cell is-left'>" + formatCompareLatestDeal(base.data, true) + "</div>"
    + "<div class='cmp5-mob-mid-label'>" + (en ? "Latest" : "최근매매") + "</div>"
    + "<div class='cmp5-mob-cell is-right'>" + formatCompareLatestDeal(target.data, true) + "</div>"
    + "</div>";

  bandKeys.forEach(function (bk) {
    var bItems = (base.deals || []).filter(function (d) { return d.bandKey === bk; }).sort(function (a, b) {
      if (a.pyungVal !== b.pyungVal) return a.pyungVal - b.pyungVal;
      return a.supplyVal - b.supplyVal;
    });
    var tItems = (target.deals || []).filter(function (d) { return d.bandKey === bk; }).sort(function (a, b) {
      if (a.pyungVal !== b.pyungVal) return a.pyungVal - b.pyungVal;
      return a.supplyVal - b.supplyVal;
    });

    var mobBandKey = "mob_band::" + bk;
    var isExp = !!compareState.expandedPriceBands[mobBandKey];
    var maxCnt = Math.max(bItems.length, tItems.length);
    var hasMore = maxCnt > 3;
    var rowCount = Math.max(1, isExp ? maxCnt : Math.min(3, maxCnt));

    var fmtMobItem = function (it) {
      var pair = formatDealPricePair(it, en);
      return "<div class='cmp5-mob-deal-item'>"
        + "<div class='cmp5-deal-area'>" + formatCompareRpAreaCell(it.rawArea) + "</div>"
        + "<div>" + pair.saleHtml + "</div>"
        + "<div>" + pair.rentHtml + "</div>"
        + "</div>";
    };

    html += "<div class='cmp5-mob-band-grid'>";
    // 중앙 평형대 라벨 (전체 행 span, 상단 정렬)
    html += "<div class='cmp5-mob-mid-label is-band-mid' style='grid-column:2; grid-row:1 / span " + rowCount + ";'>"
      + "<div>" + escapeCompareHtml(getCompareBandLabel(bk)) + "</div>"
      + (hasMore
        ? "<button type='button' class='cmp5-more-btn is-mob-toggle' data-html2canvas-ignore='true' onclick='toggleCompareBandExpand(\"" + escapeCompareHtml(mobBandKey) + "\")'>"
          + (isExp ? (en ? "Less" : "접기") : ("+" + (maxCnt - 3))) + "</button>"
        : "")
      + "</div>";

    // 좌측(기준) 행별 배치 (좌우 동일 선상 가로선)
    if (bItems.length === 0) {
      html += "<div class='cmp5-mob-cell is-left is-top cmp5-empty' style='grid-column:1; grid-row:1 / span " + rowCount + ";'>" + (en ? "No size" : "평형 없음") + "</div>";
    } else {
      for (var rL = 0; rL < rowCount; rL++) {
        var lastL = (rL === rowCount - 1) ? " is-last-row" : "";
        html += "<div class='cmp5-mob-cell is-left is-top cmp5-mob-price-cell" + lastL + "' style='grid-column:1; grid-row:" + (rL + 1) + ";'>"
          + (rL < bItems.length ? fmtMobItem(bItems[rL]) : "")
          + "</div>";
      }
    }

    // 우측(비교) 행별 배치 (좌우 동일 선상 가로선)
    if (tItems.length === 0) {
      html += "<div class='cmp5-mob-cell is-right is-top cmp5-empty' style='grid-column:3; grid-row:1 / span " + rowCount + ";'>" + (en ? "No size" : "평형 없음") + "</div>";
    } else {
      for (var rR = 0; rR < rowCount; rR++) {
        var lastR = (rR === rowCount - 1) ? " is-last-row" : "";
        html += "<div class='cmp5-mob-cell is-right is-top cmp5-mob-price-cell" + lastR + "' style='grid-column:3; grid-row:" + (rR + 1) + ";'>"
          + (rR < tItems.length ? fmtMobItem(tItems[rR]) : "")
          + "</div>";
      }
    }
    html += "</div>";
  });

  html += "</div>";
  return html;
}

// =========================================================================
// 사용자 인터랙션 핸들러
// =========================================================================

function setCompareBase(idx) {
  if (idx < 0 || idx >= compareState.slots.length) return;
  compareState.baseIndex = idx;
  compareState.mobileTargetOffset = 0;
  saveCompareSlotsToStorage();
  renderCompareView();
}

function removeCompareSlot(idx) {
  if (compareState.isSharedView && (typeof login_status === "undefined" || !login_status)) {
    promptCompareGuestLogin();
    return;
  }
  if (compareState.slots.length <= COMPARE_MIN_SLOTS) {
    showCompareToast(isCompareEn() ? "At least 2 complexes are required." : "최소 2개 이상의 단지가 필요합니다.");
    return;
  }
  compareState.slots.splice(idx, 1);
  if (compareState.baseIndex >= compareState.slots.length) {
    compareState.baseIndex = 0;
  }
  compareState.mobileTargetOffset = 0;
  saveCompareSlotsToStorage();
  renderCompareView();
}

function selectCompareMobileTarget(origIdx) {
  var targets = getCompareMobileTargets();
  for (var i = 0; i < targets.length; i++) {
    if (targets[i].idx === origIdx) {
      compareState.mobileTargetOffset = i;
      renderCompareView();
      return;
    }
  }
}

function stepCompareMobileTarget(delta) {
  var targets = getCompareMobileTargets();
  if (!targets.length) return;
  compareState.mobileTargetOffset = (compareState.mobileTargetOffset + delta + targets.length) % targets.length;
  renderCompareView();
}

function setCompareSectionTab(tab) {
  compareState.sectionTab = tab;
  renderCompareView();
}

function setCompareMobileSectionTab(tab) {
  compareState.mobileSectionTab = tab;
  renderCompareView();
}

function setComparePyungBand(band) {
  compareState.pyungBand = band;
  renderCompareView();
}

function toggleCompareDiff(checked) {
  compareState.showDiff = !!checked;
  renderCompareView();
}

function toggleCompareBest(checked) {
  compareState.highlightBest = !!checked;
  renderCompareView();
}

function toggleCompareBandExpand(key) {
  compareState.expandedPriceBands[key] = !compareState.expandedPriceBands[key];
  renderCompareView();
}

function toggleComparePriceMeta(key) {
  compareState.expandedPriceCells[key] = !compareState.expandedPriceCells[key];
  renderCompareView();
}

function setCompareHover(idx) {
  compareState.hoveredIdx = idx;
  var polys = document.querySelectorAll(".cmp5-radar-poly");
  for (var i = 0; i < polys.length; i++) {
    var ridx = Number(polys[i].getAttribute("data-ridx"));
    var p = polys[i].querySelector("polygon");
    if (idx === -1) {
      polys[i].style.opacity = "1";
      if (p) p.setAttribute("stroke-width", "1.5");
    } else if (ridx === idx) {
      polys[i].style.opacity = "1";
      if (p) p.setAttribute("stroke-width", "2.4");
    } else {
      polys[i].style.opacity = "0.16";
      if (p) p.setAttribute("stroke-width", "1.0");
    }
  }
}

function promptCompareGuestLogin() {
  showCompareToast(isCompareEn() ? "Sign in to add or edit complexes." : "단지를 추가하거나 변경하려면 로그인이 필요합니다.");
  if (typeof openModal === "function") openModal("loginModal");
  if (typeof showLogin === "function") showLogin();
}

// =========================================================================
// 통합 전국 검색 모달 (+ 지역 탐색)
// =========================================================================

var _compareSearchListTimer = null;

function openCompareSearchModal(replaceIdx) {
  if (compareState.isSharedView && (typeof login_status === "undefined" || !login_status)) {
    promptCompareGuestLogin();
    return;
  }
  if (_compareSearchListTimer) {
    clearTimeout(_compareSearchListTimer);
    _compareSearchListTimer = null;
  }
  compareState.searchReplaceIdx = replaceIdx;
  var en = isCompareEn();
  var title = replaceIdx === null
    ? (en ? "Add Complex (Up to 5)" : "비교 단지 추가 (최대 5개)")
    : (en ? "Replace Complex" : "비교 단지 변경");
  $("#compare_search_modal_title").text(title);

  // 시도/시군구 셀렉트 초기화
  var sidoEl = $("#compareSearchSido");
  if (sidoEl.length && sidoEl.children().length === 0) {
    sidoEl.html(getCompareSidoOptionsHtml());
  }
  var defSido = (replaceIdx !== null && compareState.slots[replaceIdx] && compareState.slots[replaceIdx].sido)
    ? compareState.slots[replaceIdx].sido
    : (typeof selectedRegion !== "undefined" && selectedRegion && selectedRegion !== "Korea" ? selectedRegion : "Seoul");
  sidoEl.val(defSido);
  populateCompareSearchGungu(defSido, (replaceIdx !== null && compareState.slots[replaceIdx]) ? compareState.slots[replaceIdx].gungu : (typeof selectedSubRegion !== "undefined" ? selectedSubRegion : ""));

  $("#compareInputSearch").val("");

  // 1단계: 슬라이드업 동안 메인 스레드가 막히지 않도록 경량 로딩 스피너만 먼저 표시
  var listEl = document.getElementById("complex_compare_search_list");
  if (listEl) {
    listEl.classList.remove("is-entering");
    listEl.innerHTML = "<div class='cmp5-search-loading'><div class='spinner-border spinner-border-sm text-secondary' role='status'></div><span>"
      + (en ? "Loading complexes..." : "단지 목록을 불러오는 중...") + "</span></div>";
  }

  // 단일 고정 백드롭 재사용 + CSS 트랜지션(.is-open)
  var bgEl = document.getElementById("complex_compare_search_bg");
  if (!bgEl) {
    bgEl = document.createElement("div");
    bgEl.id = "complex_compare_search_bg";
    bgEl.onclick = function () { closeComplexSearch(); };
    document.body.appendChild(bgEl);
  }
  var searchEl = document.getElementById("complex_compare_search");
  if (searchEl) {
    searchEl.style.display = "";
    searchEl.style.opacity = "";
    searchEl.style.visibility = "";
  }
  // Bootstrap #baseModal FocusTrap이 검색 팝업 입력창(#compareInputSearch)의 포커스를 가로채지 못하도록 캡처 단계에서 차단
  if (!window._cmp5FocusTrapBypassBound) {
    window._cmp5FocusTrapBypassBound = true;
    document.addEventListener("focusin", function (e) {
      if (!compareState.searchOpen && !compareState.modalOpen) return;
      var sEl = document.getElementById("complex_compare_search");
      var mEl = document.getElementById("compareModal");
      if ((sEl && sEl.contains(e.target)) || (mEl && mEl.contains(e.target))) {
        e.stopImmediatePropagation();
      }
    }, true);
  }

  $("#complex_compare_search_list_wrapper").scrollTop(0);
  compareState.searchOpen = true;

  // 2단계: 모달 아래 -> 위 부드러운 슬라이드업 (배경 페이드와 동일 프레임에 동기 시작)
  void bgEl.offsetHeight;
  if (searchEl) void searchEl.offsetHeight;
  requestAnimationFrame(function () {
    requestAnimationFrame(function () {
      if (!compareState.searchOpen) return;
      bgEl.classList.add("is-open");
      if (searchEl) searchEl.classList.add("is-open");
    });
  });

  // Back 버튼으로 검색 팝업만 닫히도록 히스토리 상태 추가
  if (!compareState.searchHistoryPushed && window.history && typeof window.history.pushState === "function") {
    try {
      window.history.pushState({ compareSearchModal: true }, "", window.location.href);
      compareState.searchHistoryPushed = true;
    } catch (_) {}
  }

  // 3단계: 슬라이드업 완료(380ms) 후 단지 리스트를 부드럽게 페이드인
  _compareSearchListTimer = setTimeout(function () {
    _compareSearchListTimer = null;
    if (!compareState.searchOpen) return;
    if (listEl) listEl.classList.add("is-entering");
    renderCompareSearchByRegion();
    if (listEl) {
      void listEl.offsetHeight;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          if (listEl && compareState.searchOpen) {
            listEl.classList.remove("is-entering");
          }
        });
      });
    }
    if (!isCompareMobileViewport()) {
      var inp = document.getElementById("compareInputSearch");
      if (inp) {
        try { inp.focus({ preventScroll: true }); } catch (_) { try { inp.focus(); } catch (__) {} }
      }
    }
  }, 380);
}

function populateCompareSearchGungu(sidoCode, selectGungu) {
  var items = getSubRegionItemsBySido(sidoCode);
  var gunguEl = $("#compareSearchGungu");
  gunguEl.empty();
  var en = isCompareEn();
  var mob = isCompareMobileViewport();
  for (var i = 0; i < items.length; i++) {
    var nm = items[i][0];
    var cd = items[i][1];
    if (en && typeof tDistrict === "function") {
      nm = tDistrict(cd, nm);
    } else if (!en && mob && nm.indexOf(" ") > 0) {
      var arr = nm.split(" ");
      nm = arr[0].replace("시", "") + " " + arr[1].replace("구", "");
    }
    gunguEl.append("<option value='" + escapeCompareHtml(cd) + "'>" + escapeCompareHtml(nm) + "</option>");
  }
  if (selectGungu && gunguEl.find("option[value='" + selectGungu + "']").length) {
    gunguEl.val(selectGungu);
  } else if (items[0]) {
    gunguEl.val(items[0][1]);
  }
}

function compareSearchSidoChange(sidoCode) {
  populateCompareSearchGungu(sidoCode, "");
  if (!$("#compareInputSearch").val().trim()) {
    renderCompareSearchByRegion();
  }
}

function compareSearchGunguChange() {
  if (!$("#compareInputSearch").val().trim()) {
    renderCompareSearchByRegion();
  }
}

function renderCompareSearchByRegion() {
  var gungu = $("#compareSearchGungu").val() || "";
  var list = getCompareSearchingList();
  var matched = [];
  for (var i = 0; i < list.length; i++) {
    if (String(list[i]["gungu"] || "").indexOf(gungu) >= 0) {
      matched.push(list[i]);
    }
  }
  matched.sort(function (a, b) { return (Number(b["가치 총점"]) || 0) - (Number(a["가치 총점"]) || 0); });
  renderCompareSearchResultItems(matched.slice(0, 120), []);
}

function clearInput() {
  $("#compareInputSearch").val("");
  renderCompareSearchByRegion();
}

var _rrCompareSearchTimer = null;

function compareSearchNow() {
  var raw = ($("#compareInputSearch").val() || "").trim();
  if (!raw) {
    renderCompareSearchByRegion();
    return;
  }
  if (raw.length < 2) {
    var noticeRaw = compareT("ui.compare.search_min_length_notice", "빠른 전국 검색을 위해 두 글자 이상 입력해 주세요.", "Enter at least 2 characters to search nationwide.");
    var noticeLines = String(noticeRaw).split(/<br\s*\/?>/i).map(function (s) { return s.trim(); }).filter(Boolean);
    var noticeHtml = noticeLines.map(escapeCompareHtml).join("<br>");
    $("#complex_compare_search_list").html("<div class='cmp5-search-notice'>" + noticeHtml + "</div>");
    return;
  }

  var parts = raw.split(/\s+/).filter(Boolean);
  var kw1 = parts[0].toLowerCase();
  var kw2 = parts.length > 1 ? parts.slice(1).join("").toLowerCase() : "";

  var list = getCompareSearchingList();
  var matched = [];
  for (var i = 0; i < list.length; i++) {
    var item = list[i];
    var hay = item._cmpSearchKey;
    if (hay === undefined) {
      hay = (
        String(item["아파트명"] || "") + " " +
        String(item["법정동주소"] || "") + " " +
        String(item["APT_Name_EN"] || "") + " " +
        String(item["Law_Addr_EN"] || "")
      ).toLowerCase();
      item._cmpSearchKey = hay;
    }

    if (hay.indexOf(kw1) >= 0 && (!kw2 || hay.indexOf(kw2) >= 0)) {
      matched.push(item);
      if (matched.length >= 120) break;
    }
  }
  renderCompareSearchResultItems(matched, kw2 ? [parts[0], parts.slice(1).join(" ")] : [parts[0]]);
}

function compareSearch() {
  var raw = ($("#compareInputSearch").val() || "").trim();
  if (_rrCompareSearchTimer) { clearTimeout(_rrCompareSearchTimer); _rrCompareSearchTimer = null; }
  if (!raw || raw.length < 2) {
    compareSearchNow();
    return;
  }
  $("#complex_compare_search_list").html(
    "<div class='cmp5-search-notice' style='display:flex;align-items:center;justify-content:center;gap:8px;'>" +
    "<span class='spinner-border spinner-border-sm' role='status' aria-hidden='true' style='color:#E43B46;'></span>" +
    "<span>" + (isCompareEn() ? "Searching..." : "검색 중...") + "</span></div>"
  );
  _rrCompareSearchTimer = setTimeout(function () {
    _rrCompareSearchTimer = null;
    compareSearchNow();
  }, 150);
}

function highlightSearchText(text, keywords) {
  var out = escapeCompareHtml(text);
  (keywords || []).forEach(function (kw) {
    if (!kw) return;
    var safeKw = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(safeKw, "gi"), function (m) {
      return "<span class='colorTxt'>" + m + "</span>";
    });
  });
  return out;
}

function renderCompareSearchResultItems(items, keywords) {
  var en = isCompareEn();
  var existingCodes = Object.create(null);
  compareState.slots.forEach(function (s) { existingCodes[s.code] = true; });

  if (!items.length) {
    $("#complex_compare_search_list").html("<div class='cmp5-search-notice'>" + (en ? "No matching complexes found." : "일치하는 단지가 없습니다.") + "</div>");
    return;
  }

  var html = "";
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    var code = String(it["검색코드"] || "");
    var sido = String(it["sido"] || "");
    var gungu = String(it["gungu"] || "");
    var aptName = getCompareAptDisplayName(it);
    var lawAddr = (en && it["Law_Addr_EN"]) ? it["Law_Addr_EN"] : (it["법정동주소"] || "");
    var rankGrade = getCompareRankGrade(it);
    var already = !!existingCodes[code];

    html += "<div class='compare_search_list " + (already ? "is-selected" : "") + "' onclick='" + (already ? "" : "pickCompareSearchComplex(\"" + escapeCompareHtml(code) + "\", \"" + escapeCompareHtml(sido) + "\", \"" + escapeCompareHtml(gungu) + "\")") + "'>"
      + "<div class='cmp5-search-item-main'>"
      + "<div class='searched_apt_name'>" + highlightSearchText(aptName, keywords) + "</div>"
      + "<div class='searched_apt_info'>" + highlightSearchText(lawAddr, keywords) + "</div>"
      + "</div>"
      + "<div class='cmp5-search-item-right'>"
      + "<span class='cmp5-rank-badge'>Rank " + escapeCompareHtml(rankGrade) + "</span>"
      + "<span class='cmp5-search-pick-tag'>" + (already ? (en ? "Added" : "선택됨") : (en ? "Select" : "선택")) + "</span>"
      + "</div>"
      + "</div>";
  }
  html += "<div style='height:2.5em'></div>";
  $("#complex_compare_search_list").html(html);
}

function pickCompareSearchComplex(code, sido, gungu) {
  var exists = compareState.slots.some(function (s) { return s.code === String(code); });
  if (exists) return;

  var found = findSearchingItemByCode(code);
  var newSlot = found ? makeSlotFromSearchingItem(found, gungu, sido) : {
    code: String(code),
    gungu: String(gungu),
    sido: String(sido),
    name: "",
    data: null,
    deals: [],
    loading: true,
    error: false
  };

  if (compareState.searchReplaceIdx === null) {
    if (compareState.slots.length >= COMPARE_MAX_SLOTS) return;
    compareState.slots.push(newSlot);
    // 신규 추가 시 모바일에서 즉시 해당 단지를 비교 대상으로 선택
    var newIdx = compareState.slots.length - 1;
    var targets = getCompareMobileTargets();
    for (var i = 0; i < targets.length; i++) {
      if (targets[i].idx === newIdx) {
        compareState.mobileTargetOffset = i;
        break;
      }
    }
  } else {
    compareState.slots[compareState.searchReplaceIdx] = newSlot;
  }

  closeComplexSearch();
  renderCompareView();
  fetchSingleCompareSlot(newSlot).then(function () {
    saveCompareSlotsToStorage();
    renderCompareView();
  });
}

function closeComplexSearch(fromPopState) {
  if (_compareSearchListTimer) {
    clearTimeout(_compareSearchListTimer);
    _compareSearchListTimer = null;
  }
  if (!compareState.searchOpen) return;
  compareState.searchOpen = false;

  var inp = document.getElementById("compareInputSearch");
  if (inp && typeof inp.blur === "function") inp.blur();

  var searchEl = document.getElementById("complex_compare_search");
  var bgEl = document.getElementById("complex_compare_search_bg");
  if (searchEl) searchEl.classList.remove("is-open");
  if (bgEl) bgEl.classList.remove("is-open");

  if (!fromPopState && compareState.searchHistoryPushed) {
    compareState.searchHistoryPushed = false;
    try {
      if (window.history && window.history.state && window.history.state.compareSearchModal) {
        compareState.ignoreNextPopState = true;
        setTimeout(function () { compareState.ignoreNextPopState = false; }, 400);
        window.history.back();
      }
    } catch (_) {}
  } else if (fromPopState) {
    compareState.searchHistoryPushed = false;
  }
}

// 2026-12-24: 딥링크 자동 오픈 시 Chromium History Manipulation Intervention 대응(최초 터치 시 히스토리 재무장)
function armCompareUserActivatedHistory() {
  if (!compareState.pendingUserActivatedHistory) return;
  compareState.pendingUserActivatedHistory = false;
  if (!compareState.modalOpen) return;
  try {
    window.history.pushState({ compareModalOpen: true, userActivated: true }, "", window.location.href);
  } catch (_) {}
}
window.addEventListener("pointerdown", armCompareUserActivatedHistory, { capture: true, passive: true });
window.addEventListener("touchstart", armCompareUserActivatedHistory, { capture: true, passive: true });
window.addEventListener("keydown", armCompareUserActivatedHistory, { capture: true, passive: true });

window.handleCompareBack = function () {
  if (compareState.searchOpen) {
    closeComplexSearch(true);
    return "handled";
  }
  if (compareState.modalOpen) {
    closeCompareModal(true);
    return "handled";
  }
  return "none";
};

// 모바일/브라우저 Back 버튼으로 검색 팝업 또는 비교 모달 닫기
window.addEventListener("popstate", function () {
  if (compareState.ignoreNextPopState) {
    compareState.ignoreNextPopState = false;
    return;
  }
  if (compareState.searchOpen) {
    closeComplexSearch(true);
    return;
  }
  if (compareState.modalOpen) {
    closeCompareModal(true);
  }
});

// =========================================================================
// 1200x630 화이트 톤 OG 카드 생성 & 단축 URL / 카카오톡 공유
// =========================================================================

function drawCompareOgRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderCompareOgCardCanvas(shortId) {
  var slots = compareState.slots.filter(function (s) { return !!s.data; });
  var en = isCompareEn();
  var canvas = document.createElement("canvas");
  var W = 1200, H = 630;
  canvas.width = W;
  canvas.height = H;
  var ctx = canvas.getContext("2d");

  ctx.fillStyle = "#F6F7F9";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#C95B63";
  ctx.fillRect(0, 0, W, 8);

  // 브랜드 배지
  ctx.fillStyle = "#C95B63";
  drawCompareOgRoundRect(ctx, 56, 44, 174, 34, 6);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 19px " + COMPARE_FONT_STACK;
  ctx.fillText("REALRANKUS", 76, 68);

  var bandLabel = compareState.pyungBand === "all"
    ? (en ? "All Sizes" : "전체 평형")
    : getCompareBandLabel(compareState.pyungBand);

  ctx.fillStyle = "#6B7280";
  ctx.font = "500 21px " + COMPARE_FONT_STACK;
  ctx.fillText((en ? ("Complex Comparison / " + slots.length + " Complexes / ") : ("단지 비교 리포트 / " + slots.length + "개 단지 / ")) + bandLabel, 248, 68);

  ctx.fillStyle = "#273247";
  ctx.font = "700 35px " + COMPARE_FONT_STACK;
  var headline = slots.length <= 2
    ? slots.map(function (s) { return s.name; }).join(" vs ")
    : (slots[0].name + " vs " + slots[1].name + (en ? (" +" + (slots.length - 2)) : (" 외 " + (slots.length - 2) + "곳 비교")));
  ctx.fillText(headline, 56, 134);

  var gap = 18;
  var startX = 56;
  var cardW = (W - 112 - gap * (slots.length - 1)) / Math.max(1, slots.length);
  var cardY = 172;
  var cardH = 362;

  slots.forEach(function (s, idx) {
    var x = startX + idx * (cardW + gap);
    var color = COMPARE_SLOT_COLORS[idx % COMPARE_SLOT_COLORS.length];

    ctx.fillStyle = "#FFFFFF";
    drawCompareOgRoundRect(ctx, x, cardY, cardW, cardH, 10);
    ctx.fill();
    ctx.strokeStyle = idx === compareState.baseIndex ? "#C95B63" : "#E5E7EB";
    ctx.lineWidth = idx === compareState.baseIndex ? 2 : 1;
    ctx.stroke();

    ctx.fillStyle = color;
    drawCompareOgRoundRect(ctx, x, cardY, cardW, 6, 3);
    ctx.fill();

    ctx.fillStyle = "#273247";
    ctx.font = "700 " + (slots.length >= 5 ? 18 : 21) + "px " + COMPARE_FONT_STACK;
    var nm = s.name.length > 9 ? s.name.slice(0, 8) + "…" : s.name;
    ctx.fillText(nm, x + 16, cardY + 46);

    ctx.fillStyle = "#6B7280";
    ctx.font = "400 15px " + COMPARE_FONT_STACK;
    ctx.fillText(getCompareRegionShort(s.data), x + 16, cardY + 72);

    ctx.fillStyle = "#F8F9FA";
    drawCompareOgRoundRect(ctx, x + 16, cardY + 92, 124, 38, 6);
    ctx.fill();
    ctx.strokeStyle = "#E5E7EB";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = "700 21px " + COMPARE_FONT_STACK;
    ctx.fillText("Rank " + getCompareRankGrade(s.data), x + 28, cardY + 119);

    var dims = [
      [en ? "Liv" : "주거", getCompareScore(s.data, "주거총점") || 0],
      [en ? "Trn" : "교통", getCompareScore(s.data, "교통총점") || 0],
      [en ? "Inf" : "인프라", getCompareScore(s.data, "인프라총점") || 0],
      [en ? "Edu" : "교육", getCompareScore(s.data, "학군총점") || 0]
    ];
    dims.forEach(function (d, di) {
      var by = cardY + 172 + di * 30;
      ctx.fillStyle = "#4B5563";
      ctx.font = "500 14px " + COMPARE_FONT_STACK;
      ctx.fillText(d[0], x + 16, by);

      var barX = x + 64;
      var barW = Math.max(40, cardW - 116);
      ctx.fillStyle = "#EDF0F3";
      drawCompareOgRoundRect(ctx, barX, by - 9, barW, 7, 3.5);
      ctx.fill();

      ctx.fillStyle = color;
      drawCompareOgRoundRect(ctx, barX, by - 9, barW * (Math.min(100, d[1]) / 100), 7, 3.5);
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      [0.2, 0.4, 0.6, 0.8].forEach(function (f) {
        ctx.fillRect(Math.round(barX + barW * f), by - 9, 1.5, 7);
      });

      ctx.fillStyle = "#273247";
      ctx.font = "700 13px " + COMPARE_FONT_STACK;
      ctx.fillText(d[1] > 0 ? d[1].toFixed(0) : "-", barX + barW + 7, by);
    });

    var repPrice = getRepresentativeSalePrice(s, compareState.pyungBand);
    ctx.fillStyle = "#F8F9FA";
    drawCompareOgRoundRect(ctx, x + 14, cardY + 302, cardW - 28, 42, 6);
    ctx.fill();
    ctx.fillStyle = "#273247";
    ctx.font = "700 17px " + COMPARE_FONT_STACK;
    var pStr = repPrice !== null
      ? (en ? (Math.round(repPrice * 100).toLocaleString() + "M") : ("대표 " + repPrice.toFixed(1) + "억"))
      : (en ? "No data" : "거래 정보 없음");
    ctx.fillText(pStr, x + 24, cardY + 329);
  });

  ctx.fillStyle = "#6B7280";
  ctx.font = "500 19px " + COMPARE_FONT_STACK;
  ctx.fillText(en ? "Living, Transport, Infra, Education, Real Prices" : "주거, 교통, 인프라, 교육, 실거래가 상세 비교 보기 →", 56, 586);
  ctx.fillStyle = "#273247";
  ctx.font = "600 19px " + COMPARE_FONT_STACK;
  ctx.textAlign = "right";
  ctx.fillText(shortId ? ("realrankus.com/c/" + shortId) : "realrankus.com", W - 56, 586);
  ctx.textAlign = "left";

  return canvas;
}

function buildFallbackShareUrl() {
  var baseOrigin = "https://www.realrankus.com" + (isCompareEn() ? "/en/" : "/");
  var codes = compareState.slots.map(function (s) { return s.gungu + ":" + s.code; }).join(",");
  var qs = "?compare=" + encodeURIComponent(codes)
    + "&base=" + compareState.baseIndex
    + (compareState.pyungBand !== "all" ? "&band=" + encodeURIComponent(compareState.pyungBand) : "")
    + (compareState.showDiff ? "&diff=1" : "");
  return baseOrigin + qs;
}

async function createCompareShortShare(onProgress) {
  var reportProgress = typeof onProgress === "function" ? onProgress : function () {};
  var slots = compareState.slots.filter(function (s) { return !!s.data; });
  var en = isCompareEn();
  var titleNames = slots.length <= 2
    ? slots.map(function (s) { return s.name; }).join(" vs ")
    : (slots[0].name + " vs " + slots[1].name + (en ? (" +" + (slots.length - 2)) : (" 외 " + (slots.length - 2) + "곳")));
  var ogTitle = titleNames;
  var ogDesc = slots.slice(0, 3).map(function (s) {
    return s.name + "(Rank " + getCompareRankGrade(s.data) + ")";
  }).join(", ") + (slots.length > 3 ? (en ? (" +" + (slots.length - 3)) : (" 외 " + (slots.length - 3) + "곳")) : "")
    + (en ? " | RealRankus" : " | 주거, 교통, 인프라, 교육, 실거래가 비교 - 리얼랭커스");

  reportProgress(28);
  await new Promise(function (r) { requestAnimationFrame(r); });
  var ogCanvas = renderCompareOgCardCanvas("");
  reportProgress(55);
  var blob = await new Promise(function (resolve) {
    if (typeof ogCanvas.toBlob === "function") {
      ogCanvas.toBlob(function (b) { resolve(b); }, "image/jpeg", 0.85);
    } else {
      resolve(null);
    }
  });
  reportProgress(70);

  var meta = {
    codes: slots.map(function (s) { return s.code; }),
    gungus: slots.map(function (s) { return s.gungu; }),
    names: slots.map(function (s) { return s.name; }),
    ranks: slots.map(function (s) { return getCompareRankGrade(s.data); }),
    base: compareState.baseIndex,
    band: compareState.pyungBand,
    tab: compareState.sectionTab,
    diff: compareState.showDiff ? 1 : 0,
    lang: en ? "en" : "ko",
    title: ogTitle,
    description: ogDesc
  };

  try {
    var form = new FormData();
    form.append("meta", JSON.stringify(meta));
    if (blob) form.append("image", blob, "og.jpg");

    var resp = await fetch(COMPARE_SHARE_WORKER_URL + "/api/compare-share", {
      method: "POST",
      body: form
    });
    reportProgress(92);
    if (resp.ok) {
      var resJson = await resp.json();
      if (resJson && resJson.ok && resJson.shareUrl) {
        return {
          shareUrl: resJson.shareUrl,
          imageUrl: resJson.imageUrl || "https://www.realrankus.com/thumbnail_5.jpg",
          title: ogTitle,
          description: ogDesc
        };
      }
    }
  } catch (e) {
    console.warn("[complex_compare] short share worker unavailable, using query fallback:", e && e.message);
  }

  return {
    shareUrl: buildFallbackShareUrl(),
    imageUrl: "https://www.realrankus.com/thumbnail_5.jpg",
    title: ogTitle,
    description: ogDesc
  };
}

async function shareCompareLink(mode, btnEl) {
  if (btnEl && btnEl.dataset.busy === "1") return;
  var en = isCompareEn();
  var prog = startCompareButtonProgress(btnEl);
  try {
    var res = await createCompareShortShare(function (p) { prog.set(p); });
    prog.set(100);

    if (mode === "kakao") {
      if (window.RRAnalytics && typeof window.RRAnalytics.trackShare === "function") {
        window.RRAnalytics.trackShare("compare_kakao");
      }
      if (typeof Kakao !== "undefined" && Kakao.Share && typeof Kakao.Share.sendDefault === "function") {
        Kakao.Share.sendDefault({
          objectType: "feed",
          content: {
            title: res.title,
            description: res.description,
            imageUrl: res.imageUrl,
            link: {
              mobileWebUrl: res.shareUrl,
              webUrl: res.shareUrl
            }
          },
          buttons: [
            {
              title: en ? "View Comparison" : "비교 결과 보기",
              link: {
                mobileWebUrl: res.shareUrl,
                webUrl: res.shareUrl
              }
            }
          ]
        });
      } else {
        await copyCompareText(res.shareUrl);
        showCompareToast(en ? "Link copied (Kakao SDK unavailable)." : "공유 링크가 복사되었습니다.");
      }
      return;
    }

    // 2026-12-14: 공용 RRShareHub 모듈로 OS 앱 선택 공유창 및 OG 미리보기 모달 표시
    if (window.RRShareHub) {
      window.RRShareHub.track("compare_short");
      await window.RRShareHub.openSheet({
        title: res.title,
        text: res.description,
        url: res.shareUrl,
        imageUrl: res.imageUrl,
        en: en
      });
    }
  } finally {
    prog.stop();
  }
}

function copyCompareText(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    return navigator.clipboard.writeText(text).catch(function () {
      if (typeof CopyToClipboard === "function") CopyToClipboard(text, "");
    });
  }
  if (typeof CopyToClipboard === "function") {
    CopyToClipboard(text, "");
  }
  return Promise.resolve();
}

// =========================================================================
// 이미지 캡쳐 (적색 원형 카메라 버튼 -> html2canvas 오프스크린 고해상도 저장)
// =========================================================================

async function rasterizeCompareStageSvgs(stageEl) {
  var svgs = stageEl ? stageEl.querySelectorAll("svg") : [];
  if (!svgs || !svgs.length) return;
  var tasks = [];
  for (var i = 0; i < svgs.length; i++) {
    (function (svgEl) {
      tasks.push(new Promise(function (resolve) {
        try {
          var vb = (svgEl.getAttribute("viewBox") || "0 0 400 268").trim().split(/\s+/);
          var w = Number(vb[2]) || 400;
          var h = Number(vb[3]) || 268;
          var clone = svgEl.cloneNode(true);
          clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
          clone.setAttribute("width", String(w));
          clone.setAttribute("height", String(h));
          clone.setAttribute("style", "font-family:" + COMPARE_FONT_STACK + ";");

          var svgStr = new XMLSerializer().serializeToString(clone);
          var svgDataUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgStr);
          var img = new Image();
          img.onload = function () {
            try {
              var c = document.createElement("canvas");
              c.width = w * 2;
              c.height = h * 2;
              var ctx = c.getContext("2d");
              ctx.scale(2, 2);
              ctx.drawImage(img, 0, 0, w, h);
              var pngUrl = c.toDataURL("image/png");
              var outImg = document.createElement("img");
              outImg.src = pngUrl;
              outImg.style.cssText = "width:100%;max-width:" + w + "px;height:auto;display:block;";
              outImg.onload = function () {
                if (svgEl.parentNode) svgEl.parentNode.replaceChild(outImg, svgEl);
                resolve();
              };
              outImg.onerror = function () { resolve(); };
            } catch (_) {
              resolve();
            }
          };
          img.onerror = function () { resolve(); };
          img.src = svgDataUrl;
        } catch (_) {
          resolve();
        }
      }));
    })(svgs[i]);
  }
  await Promise.all(tasks);
}

async function captureCompareReport(btnEl) {
  var en = isCompareEn();
  if (typeof html2canvas !== "function") {
    showCompareToast(en ? "Capture library not loaded." : "캡쳐 기능을 불러오지 못했습니다.");
    return;
  }
  if (btnEl && btnEl.dataset.busy === "1") return;
  var prog = startCompareButtonProgress(btnEl);

  var stageWrap = null;
  try {
    prog.set(22);

    // 모바일에서도 깔끔한 PC 5열 매트릭스 전체 규격으로 오프스크린 렌더링
    stageWrap = document.createElement("div");
    stageWrap.className = "cmp5-capture-stage";
    var captureWidth = Math.max(960, 180 + compareState.slots.length * 210);
    stageWrap.style.width = captureWidth + "px";
    stageWrap.innerHTML = "<div class='cmp5-root is-capture-clone'>" + renderPCCompareHtml(false) + "</div>";
    document.body.appendChild(stageWrap);

    // html2canvas에서 SVG(레이더맵·산점도) 깨짐 방지를 위해 2x PNG 이미지로 사전 래스터화
    await rasterizeCompareStageSvgs(stageWrap);
    await new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); });
    prog.set(45);

    var rawCanvas = await html2canvas(stageWrap, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#F5F6F8",
      logging: false,
      width: captureWidth,
      windowWidth: captureWidth
    });
    prog.set(84);

    // 상/하단 리얼랭커스 표준 워터마크 합성
    var padX = 36;
    var headerH = 64;
    var footerH = 64;
    var finalCanvas = document.createElement("canvas");
    finalCanvas.width = rawCanvas.width + padX * 2;
    finalCanvas.height = rawCanvas.height + headerH + footerH;
    var ctx = finalCanvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);

    var now = new Date();
    var p2 = function (n) { return String(n).padStart(2, "0"); };
    var dtStr = now.getFullYear() + ". " + p2(now.getMonth() + 1) + ". " + p2(now.getDate()) + ". " + p2(now.getHours()) + ":" + p2(now.getMinutes());
    var fileStamp = now.getFullYear() + p2(now.getMonth() + 1) + p2(now.getDate()) + "_" + p2(now.getHours()) + p2(now.getMinutes());

    ctx.fillStyle = "#273247";
    ctx.font = "700 24px " + COMPARE_FONT_STACK;
    ctx.fillText(en ? "RealRankus Complex Comparison" : "리얼랭커스 단지 비교 리포트", padX, 42);
    ctx.fillStyle = "#8993a2";
    ctx.font = "500 18px " + COMPARE_FONT_STACK;
    ctx.textAlign = "right";
    ctx.fillText(dtStr, finalCanvas.width - padX, 42);
    ctx.textAlign = "left";

    ctx.drawImage(rawCanvas, padX, headerH);

    var footY = headerH + rawCanvas.height + 40;
    ctx.fillStyle = "#E43B46";
    ctx.font = "700 22px " + COMPARE_FONT_STACK;
    ctx.fillText(en ? "RealRankus" : "리얼랭커스", padX, footY);
    ctx.fillStyle = "#64748B";
    ctx.font = "500 20px " + COMPARE_FONT_STACK;
    ctx.textAlign = "right";
    ctx.fillText("realrankus.com", finalCanvas.width - padX, footY);
    ctx.textAlign = "left";

    prog.set(95);
    var firstName = (compareState.slots[0] && compareState.slots[0].name ? compareState.slots[0].name : "단지").replace(/[\\/:*?"<>|\s]+/g, "_");
    var filename = (en ? "RealRankus_Compare_" : "리얼랭커스_단지비교_") + firstName + "_" + compareState.slots.length + "_" + fileStamp + ".png";
    var base64Data = finalCanvas.toDataURL("image/png");

    // Android / iOS 네이티브 웹앱 브릿지 우선 호출
    var handled = false;
    try {
      if (window.Android && typeof window.Android.downloadImage === "function") {
        window.Android.downloadImage(base64Data, filename);
        handled = true;
      } else if (window.parent && window.parent !== window && window.parent.Android && typeof window.parent.Android.downloadImage === "function") {
        window.parent.Android.downloadImage(base64Data, filename);
        handled = true;
      } else if (window.webkit && window.webkit.messageHandlers) {
        var iosH = window.webkit.messageHandlers.downloadImage || window.webkit.messageHandlers.saveImage;
        if (iosH && typeof iosH.postMessage === "function") {
          iosH.postMessage({ base64Data: base64Data, dataUrl: base64Data, fileName: filename, filename: filename });
          handled = true;
        }
      }
    } catch (_) {}

    if (!handled) {
      var a = document.createElement("a");
      a.href = base64Data;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    prog.set(100);
    showCompareToast(en ? "Comparison image saved!" : "비교 리포트 이미지를 저장했습니다.");
  } catch (err) {
    console.error("[complex_compare] capture failed:", err);
    showCompareToast(en ? "Failed to capture image." : "이미지 캡쳐 중 오류가 발생했습니다.");
  } finally {
    if (stageWrap && stageWrap.parentNode) stageWrap.parentNode.removeChild(stageWrap);
    prog.stop();
  }
}

// 화면 리사이즈 시 PC <-> 모바일 레이아웃 자동 전환
var _compareResizeTimer = null;
var _compareLastIsMob = isCompareMobileViewport();
window.addEventListener("resize", function () {
  clearTimeout(_compareResizeTimer);
  _compareResizeTimer = setTimeout(function () {
    var nowMob = isCompareMobileViewport();
    if (nowMob !== _compareLastIsMob) {
      _compareLastIsMob = nowMob;
      if (compareState.modalOpen) {
        renderCompareView();
      }
    }
  }, 180);
});

// 2026-12-14: 공유 링크(/c/{id}, ?compare=) 초기 부트 Failsafe
// Searching_list.json 로딩이 지연되거나 실패해도 4.5초 후 공유 비교 모달 자동 복원
(function scheduleSharedCompareBootFailsafe() {
  var hasCompareLink = Boolean(
    (window.__SHARED_COMPARE__ && Array.isArray(window.__SHARED_COMPARE__.codes) && window.__SHARED_COMPARE__.codes.length > 0) ||
    (window.location.search && window.location.search.indexOf("compare=") > -1)
  );
  if (!hasCompareLink) return;
  setTimeout(function () {
    if (!window._sharedCompareHandled && typeof checkAndOpenSharedCompare === "function") {
      try { $("#pageLoadingBack").remove(); } catch (_) {}
      checkAndOpenSharedCompare();
    }
  }, 4500);
})();
