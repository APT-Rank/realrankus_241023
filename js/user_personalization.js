/*
 * [RealRankus 통합 설정 & Phase 3 개인화 모듈 (2026-12-28)]
 * - 중앙 모달 1개 안에서 상단 4개 탭(기본 설정 / 즐겨찾기 관리 / 알람 설정 / 내 활동 아카이브)으로 모든 설정 통합
 * - 지도/리스트 보기 모드 라디오 버튼(전체 보기 / 즐겨찾기만 보기 / 내 예산 단지 보기) + 하단 중앙 상태 배너
 * - 랭크 가중치 커스텀 슬라이더(진행률 트랙 채움 + 원형 썸 + 퍼센트 배지)
 * - UI 원칙: 중간점 미사용, '푸시' 용어 미사용, 불필요한 선행 아이콘 지양, ? 툴팁 적용, 중앙 모달
 */
(function () {
  "use strict";

  var STORAGE_HOME_REGION = "rr_home_region_v1";
  var STORAGE_MY_TALKS = "rr_my_talks_v1";

  var SIDO_LIST = [
    ["Seoul", "서울시"],
    ["Gyeonggi", "경기도"],
    ["Incheon", "인천시"],
    ["Busan", "부산시"],
    ["Daegu", "대구시"],
    ["Daejeon", "대전시"],
    ["Ulsan", "울산시"],
    ["Sejong", "세종시"],
    ["Gangwondo", "강원도"],
    ["Chungcheongbukdo", "충청북도"],
    ["Chungcheongnamdo", "충청남도"],
    ["Jeollabukdo", "전북도"],
    ["Jeonamgwangju", "전남광주시"],
    ["Gyeongsangbukdo", "경상북도"],
    ["Gyeongsangnamdo", "경상남도"],
    ["Jejudo", "제주도"]
  ];

  // 'all' | 'fav' | 'budget'
  var currentViewMode = "all";
  var lastRenderedMapSignature = "all";
  var lastAutoCenteredKey = "";

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function tipHtml(title, body) {
    if (window.RealrankusTooltip && typeof window.RealrankusTooltip.buttonHtml === "function") {
      return window.RealrankusTooltip.buttonHtml(title, body);
    }
    return "";
  }

  function notifyToast(type, msg) {
    if (typeof toastr !== "undefined" && typeof toastr[type] === "function") {
      toastr[type](msg);
    }
  }

  function isMainHomePage() {
    var p = (location.pathname || "/").toLowerCase();
    return p === "/" || p === "/index.html" || p === "/en/" || p === "/en/index.html";
  }

  function normalizeSidoKey(key) {
    var alias = {
      Gangwon: "Gangwondo",
      Chungbuk: "Chungcheongbukdo",
      Chungnam: "Chungcheongnamdo",
      Jeonbuk: "Jeollabukdo",
      Gwangju: "Jeonamgwangju",
      Jeonnam: "Jeonamgwangju",
      Gyeongbuk: "Gyeongsangbukdo",
      Gyeongnam: "Gyeongsangnamdo",
      Jeju: "Jejudo"
    };
    return alias[key] || key || "";
  }

  function getSidoList() {
    if (Array.isArray(window.regions) && window.regions.length > 0) {
      var list = [];
      window.regions.forEach(function (r) {
        if (!Array.isArray(r) || !r[1] || r[1] === "Korea") return;
        list.push([r[1], r[0]]);
      });
      if (list.length > 0) return list;
    }
    return SIDO_LIST;
  }

  var menuBoxLoadPromise = null;
  function ensureMenuSelectBoxLoaded() {
    if (Array.isArray(window.inSeoul) && Array.isArray(window.regions)) return Promise.resolve(true);
    if (menuBoxLoadPromise) return menuBoxLoadPromise;
    menuBoxLoadPromise = new Promise(function (resolve) {
      var s = document.createElement("script");
      s.src = "/js/menu_select_box.js?ver=1.32";
      s.onload = function () { resolve(true); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
    return menuBoxLoadPromise;
  }

  function getGunguListForSido(sidoKey) {
    var map = {
      Seoul: window.inSeoul,
      Gyeonggi: window.inGyeonggi,
      Incheon: window.inIncheon,
      Busan: window.inBusan,
      Daegu: window.inDaegu,
      Daejeon: window.inDaejeon,
      Ulsan: window.inUlsan,
      Sejong: window.inSejong,
      Gangwondo: window.inNewGangwondo || window.inGangwondo,
      Gangwon: window.inNewGangwondo || window.inGangwondo,
      Chungcheongbukdo: window.inChungcheongbukdo,
      Chungbuk: window.inChungcheongbukdo,
      Chungcheongnamdo: window.inChungcheongnamdo,
      Chungnam: window.inChungcheongnamdo,
      Jeollabukdo: window.inNewJeollabukdo || window.inJeollabukdo,
      Jeonbuk: window.inNewJeollabukdo || window.inJeollabukdo,
      Jeonamgwangju: window.inJeollanamdo,
      Gwangju: window.inJeollanamdo,
      Jeonnam: window.inJeollanamdo,
      Gyeongsangbukdo: window.inGyeongsangbukdo,
      Gyeongbuk: window.inGyeongsangbukdo,
      Gyeongsangnamdo: window.inGyeongsangnamdo,
      Gyeongnam: window.inGyeongsangnamdo,
      Jejudo: window.inJejudo,
      Jeju: window.inJejudo
    };
    return Array.isArray(map[sidoKey]) ? map[sidoKey] : [];
  }

  function injectStyles() {
    if (document.getElementById("rrPersonalizationStyle")) return;
    var style = document.createElement("style");
    style.id = "rrPersonalizationStyle";
    style.textContent = [
      /* 보기 모드 숨김 클래스 + jQuery .show()의 display:block 덮어쓰기 방어 (3열 grid 유지) */
      ".listBox2.rr-viewmode-hidden { display: none !important; }",
      ".listBox2[style*='display: block']:not(.rr-viewmode-hidden) { display: grid !important; }",
      "#filterOnOff.rr-filter-locked { opacity: 0.42 !important; filter: grayscale(0.6); cursor: not-allowed !important; }",
      "#dong_list .rr-dong-disabled { opacity: 0.32 !important; pointer-events: none !important; }",
      "#dong_list .rr-dong-disabled label { border-color: #cbd5e1 !important; color: #94a3b8 !important; background: #f8fafc !important; }",
      /* 지도 하단 중앙 보기 모드 상태 배너 (하단 고정 메뉴 위로 충분한 여백 확보) */
      ".rr-viewmode-banner { position: fixed; bottom: 84px; left: calc(var(--rr-list-w, 400px) + (100vw - var(--rr-list-w, 400px)) / 2); transform: translateX(-50%); z-index: 940; display: inline-flex; align-items: center; gap: 8px; padding: 10px 18px; border: 1px solid rgba(255,255,255,0.18); border-radius: 999px; background: rgba(15, 23, 42, 0.92); color: #ffffff; font-family: 'Pretendard Variable','Pretendard','Noto Sans KR',sans-serif; font-size: 13px; font-weight: 700; box-shadow: 0 10px 26px rgba(15,23,42,0.28); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); cursor: pointer; white-space: nowrap; transition: transform 0.15s ease, background-color 0.15s ease; }",
      ".rr-viewmode-banner:hover { background: #0f172a; transform: translateX(-50%) translateY(-1px); }",
      ".rr-viewmode-banner-sub { font-size: 11.5px; font-weight: 600; color: #fda4af; }",
      "body.rr-pc-narrow:not(.rr-pc-narrow-map) .rr-viewmode-banner { left: 50%; }",

      /* 중앙 모달 고정 + 탭 전환 시 동일 높이 유지 + 다크 헤더 색상 적용 */
      ".rr-fav-backdrop.rr-center-modal { align-items: center !important; justify-content: center !important; padding: 14px !important; }",
      ".rr-fav-backdrop.rr-center-modal .rr-fav-modal { max-width: 560px; width: 100%; height: min(860px, calc(100vh - 28px)); height: min(860px, calc(100dvh - 28px)); max-height: calc(100vh - 28px); max-height: calc(100dvh - 28px); border-radius: 20px !important; transform: translate3d(0, 10px, 0); }",
      ".rr-fav-backdrop.rr-center-modal.is-open .rr-fav-modal { transform: translate3d(0, 0, 0); }",
      ".rr-fav-backdrop.rr-center-modal .rr-fav-header { background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%); border-bottom: 0; color: #ffffff; }",
      ".rr-fav-backdrop.rr-center-modal .rr-fav-title { color: #ffffff; }",
      ".rr-fav-backdrop.rr-center-modal .rr-fav-close { background: rgba(255, 255, 255, 0.14); border: 1px solid rgba(255, 255, 255, 0.22); border-radius: 10px; color: #ffffff; }",
      ".rr-fav-backdrop.rr-center-modal .rr-fav-close:hover { background: rgba(255, 255, 255, 0.26); color: #ffffff; }",

      /* 비로그인 안내 배너 및 카드 */
      ".rr-guest-banner { flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 11px 13px; border-radius: 12px; background: #fff1f2; border: 1px solid #fecdd3; }",
      ".rr-guest-banner-text { font-size: 12px; color: #9f1239; line-height: 1.45; word-break: keep-all; }",
      ".rr-guest-banner-btn { flex-shrink: 0; border: none; border-radius: 8px; background: #e43b46; color: #ffffff; font-size: 12px; font-weight: 700; padding: 7px 11px; cursor: pointer; white-space: nowrap; }",
      ".rr-guest-gate { flex: 1 1 auto; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 36px 20px; gap: 10px; }",
      ".rr-guest-gate-title { font-size: 16px; font-weight: 700; color: #0f172a; }",
      ".rr-guest-gate-desc { font-size: 13px; color: #64748b; line-height: 1.55; max-width: 340px; word-break: keep-all; }",
      ".rr-guest-gate-btn { margin-top: 8px; min-width: 180px; min-height: 44px; padding: 10px 20px; border: none; border-radius: 12px; background: #e43b46; color: #ffffff; font-size: 14px; font-weight: 700; cursor: pointer; }",
      ".rr-guest-gate-btn:hover { opacity: 0.92; }",

      /* 통합 설정 상단 4탭 바 */
      ".rr-unified-tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 10px 16px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; flex-shrink: 0; }",
      ".rr-unified-tab { border: 1px solid transparent; background: transparent; color: #64748b; font-size: 12.5px; font-weight: 700; padding: 9px 6px; border-radius: 10px; cursor: pointer; text-align: center; white-space: nowrap; transition: all 0.15s ease; }",
      ".rr-unified-tab:hover { color: #0f172a; background: rgba(15,23,42,0.04); }",
      ".rr-unified-tab.is-active { background: #ffffff; border-color: #e43b46; color: #e43b46; box-shadow: 0 2px 6px rgba(228,59,70,0.12); }",

      /* 폼 그룹 및 라디오 카드 */
      ".rr-pers-form-group { flex-shrink: 0; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 14px; display: flex; flex-direction: column; gap: 10px; }",
      ".rr-pers-form-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }",
      ".rr-pers-form-title { font-size: 14px; font-weight: 700; color: #0f172a; display: flex; align-items: center; }",
      ".rr-pers-form-desc { font-size: 12px; color: #64748b; line-height: 1.45; word-break: keep-all; }",
      ".rr-radio-group { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }",
      ".rr-radio-card { position: relative; display: flex; align-items: center; justify-content: center; min-height: 40px; padding: 7px 8px; border: 1px solid #cbd5e1; border-radius: 10px; background: #ffffff; color: #334155; font-size: 12.5px; font-weight: 600; cursor: pointer; text-align: center; transition: all 0.15s ease; }",
      ".rr-radio-card input { position: absolute; opacity: 0; width: 0; height: 0; }",
      ".rr-radio-card.is-checked { background: #e43b46; border-color: #e43b46; color: #ffffff; }",
      ".rr-rank-preset-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }",

      /* 커스텀 가중치 슬라이더 (트랙/핸들 수직 정중앙 정렬) */
      ".rr-rank-slider-list { display: flex; flex-direction: column; gap: 12px; padding: 12px; border-radius: 12px; background: #ffffff; border: 1px solid #e2e8f0; }",
      ".rr-rank-slider-row { display: grid; grid-template-columns: 52px 1fr 48px; align-items: center; gap: 10px; }",
      ".rr-rank-slider-label { font-size: 12.5px; font-weight: 700; color: #334155; }",
      ".rr-rank-slider-val { text-align: center; font-size: 12px; font-weight: 700; color: #e43b46; background: #fff1f2; border: 1px solid #fecdd3; border-radius: 999px; padding: 3px 0; }",
      ".rr-rank-slider-row.is-disabled .rr-rank-slider-val { color: #64748b; background: #f1f5f9; border-color: #e2e8f0; }",
      ".rr-custom-range { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 24px; margin: 0; padding: 0; background: transparent; outline: none; cursor: pointer; }",
      ".rr-custom-range:disabled { cursor: not-allowed; }",
      ".rr-custom-range::-webkit-slider-runnable-track { width: 100%; height: 8px; border-radius: 999px; background: linear-gradient(to right, #e43b46 0%, #e43b46 var(--rr-pct, 0%), #e2e8f0 var(--rr-pct, 0%), #e2e8f0 100%); }",
      ".rr-custom-range:disabled::-webkit-slider-runnable-track { background: linear-gradient(to right, #94a3b8 0%, #94a3b8 var(--rr-pct, 0%), #e2e8f0 var(--rr-pct, 0%), #e2e8f0 100%); }",
      "input[type='range'].rr-custom-range::-webkit-slider-thumb { -webkit-appearance: none !important; appearance: none !important; width: 20px !important; height: 20px !important; margin-top: -6px !important; border-radius: 50% !important; background: #ffffff !important; border: 2.5px solid #e43b46 !important; box-shadow: 0 2px 6px rgba(228, 59, 70, 0.3) !important; cursor: pointer; transition: transform 0.14s ease, box-shadow 0.14s ease; }",
      "input[type='range'].rr-custom-range:not(:disabled)::-webkit-slider-thumb:hover { transform: scale(1.1); background: #ffffff !important; box-shadow: 0 3px 10px rgba(228, 59, 70, 0.42) !important; }",
      "input[type='range'].rr-custom-range:disabled::-webkit-slider-thumb { border-color: #94a3b8 !important; background: #ffffff !important; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.18) !important; cursor: not-allowed; }",
      ".rr-custom-range::-moz-range-track { width: 100%; height: 8px; border-radius: 999px; background: linear-gradient(to right, #e43b46 0%, #e43b46 var(--rr-pct, 0%), #e2e8f0 var(--rr-pct, 0%), #e2e8f0 100%); }",
      ".rr-custom-range:disabled::-moz-range-track { background: linear-gradient(to right, #94a3b8 0%, #94a3b8 var(--rr-pct, 0%), #e2e8f0 var(--rr-pct, 0%), #e2e8f0 100%); }",
      ".rr-custom-range::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%; background: #ffffff; border: 2.5px solid #e43b46; box-shadow: 0 2px 6px rgba(228, 59, 70, 0.3); cursor: pointer; box-sizing: border-box; }",
      ".rr-custom-range:disabled::-moz-range-thumb { border-color: #94a3b8; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.18); cursor: not-allowed; }",

      ".rr-pers-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }",
      ".rr-pers-subbox { margin-top: 2px; padding-top: 10px; border-top: 1px dashed #cbd5e1; display: flex; flex-direction: column; gap: 8px; }",
      ".rr-pers-subbox.is-disabled { opacity: 0.45; pointer-events: none; }",
      ".rr-pers-field label { display: block; font-size: 11.5px; font-weight: 600; color: #475569; margin-bottom: 4px; }",
      ".rr-pers-input, .rr-pers-select { width: 100%; min-height: 38px; padding: 7px 10px; border: 1px solid #cbd5e1; border-radius: 9px; background: #ffffff; color: #0f172a; font-size: 13px; }",
      ".rr-pers-save-btn { flex-shrink: 0; width: 100%; min-height: 44px; border: none; border-radius: 12px; background: #e43b46; color: #ffffff; font-size: 14px; font-weight: 700; cursor: pointer; }",
      ".rr-pers-save-btn:hover { opacity: 0.92; }",
      ".rr-act-subtabs { display: flex; gap: 6px; margin-bottom: 10px; flex-wrap: wrap; }",
      ".rr-act-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 2px 2px; }",
      ".rr-act-count { font-size: 12px; font-weight: 600; color: #64748b; }",
      ".rr-act-clear-btn { border: 1px solid #e2e8f0; background: #ffffff; color: #64748b; font-size: 11.5px; font-weight: 600; padding: 4px 10px; border-radius: 999px; cursor: pointer; transition: all 0.14s ease; }",
      ".rr-act-clear-btn:hover { border-color: #fecdd3; background: #fff1f2; color: #e43b46; }",
      ".rr-act-item { flex-shrink: 0; border: 1px solid #e2e8f0; border-radius: 12px; padding: 11px 13px; background: #ffffff; cursor: pointer; display: flex; flex-direction: column; gap: 4px; }",
      ".rr-act-item:hover { border-color: #cbd5e1; background: #f8fafc; }",
      ".rr-act-item.has-del { flex-direction: row; align-items: center; justify-content: space-between; gap: 10px; }",
      ".rr-act-item-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }",
      ".rr-act-del-btn { flex-shrink: 0; width: 28px; height: 28px; border: none; border-radius: 50%; background: transparent; color: #94a3b8; font-size: 16px; line-height: 1; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; transition: all 0.14s ease; }",
      ".rr-act-del-btn:hover { background: #fff1f2; color: #e43b46; }",
      ".rr-act-title { font-size: 14px; font-weight: 700; color: #0f172a; }",
      ".rr-act-meta { font-size: 12px; color: #64748b; }",
      ".rr-act-text { font-size: 12.5px; color: #334155; line-height: 1.45; word-break: keep-all; }",
      ".rr-act-kw-wrap { display: flex; flex-wrap: wrap; gap: 7px; }",
      ".rr-act-kw-pill { display: inline-flex; align-items: center; border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 999px; overflow: hidden; }",
      ".rr-act-kw-chip { border: none; background: transparent; color: #0f172a; font-size: 12.5px; font-weight: 600; padding: 6px 6px 6px 12px; cursor: pointer; }",
      ".rr-act-kw-del { border: none; background: transparent; color: #94a3b8; font-size: 14px; line-height: 1; padding: 6px 10px 6px 4px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }",
      ".rr-act-kw-del:hover { color: #e43b46; }",

      "@media (max-width: 640px) {",
      "  .rr-viewmode-banner { left: 50%; bottom: calc(116px + env(safe-area-inset-bottom, 0px)); max-width: calc(100vw - 32px); padding: 8px 14px; font-size: 12px; }",
      "  .rr-unified-tabs { padding: 6px 10px; gap: 4px; }",
      "  .rr-unified-tab { font-size: 11.5px; padding: 6px 4px; min-height: 30px; border-radius: 8px; }",
      "  .rr-radio-group { grid-template-columns: repeat(3, 1fr); gap: 5px; }",
      "  .rr-radio-card { min-height: 32px; padding: 4px 4px; border-radius: 8px; font-size: 11.5px; letter-spacing: -0.02em; }",
      "  .rr-rank-preset-grid { grid-template-columns: repeat(3, 1fr); gap: 5px; }",
      "  .rr-pers-grid-2 { grid-template-columns: repeat(2, 1fr); gap: 8px; }",
      "  .rr-pers-input, .rr-pers-select { min-height: 34px; font-size: 12.5px; padding: 4px 8px; border-radius: 8px; }",
      "  .rr-guest-banner-btn { padding: 5px 10px; font-size: 11.5px; }",
      "  .rr-guest-gate-btn { min-height: 36px; padding: 7px 16px; font-size: 13px; }",
      "  .rr-pers-save-btn { min-height: 36px; font-size: 13px; }",
      "  .rr-act-kw-chip { padding: 4px 10px; font-size: 12px; }",
      "  .rr-custom-range { height: 24px; }",
      "  .rr-custom-range::-webkit-slider-thumb { width: 22px; height: 22px; margin-top: -7px; }",
      "  .rr-custom-range::-moz-range-thumb { width: 22px; height: 22px; }",
      "}"
    ].join("\n");
    document.head.appendChild(style);
  }

  function isSpecialNonComplexRegion() {
    var sub = typeof window.selectedSubRegion === "string" ? window.selectedSubRegion : "";
    return sub === "1000000000_Korea" || sub.indexOf("Top300") > -1;
  }

  function resetDongFilterToAll() {
    try {
      var dongAllBtn = document.getElementById("dong_0");
      if (dongAllBtn && !dongAllBtn.checked) {
        dongAllBtn.click();
      }
    } catch (_) {}
  }

  function syncFilterUiForViewMode() {
    if (!isMainHomePage() || isSpecialNonComplexRegion()) return;
    var filterBtn = document.getElementById("filterOnOff");
    var filterPanel = document.getElementById("filterSelector");
    var gradePanel = document.getElementById("gradeSelector");

    if (currentViewMode === "fav") {
      if (filterPanel) filterPanel.style.display = "none";
      if (gradePanel) gradePanel.style.display = "none";
      if (filterBtn) filterBtn.classList.add("rr-filter-locked");
      window.filter_ui = false;
    } else if (currentViewMode === "budget") {
      if (filterPanel) filterPanel.style.display = "none";
      if (gradePanel && !window.isMobile) gradePanel.style.display = "";
      if (filterBtn) filterBtn.classList.add("rr-filter-locked");
      window.filter_ui = false;
    } else {
      if (filterBtn) filterBtn.classList.remove("rr-filter-locked");
      if (gradePanel && !window.isMobile) gradePanel.style.display = "";
    }
  }

  function syncDongButtonsForMatchedDongs(matchedDongSet) {
    var dongList = document.getElementById("dong_list");
    if (!dongList) return;
    var inputs = dongList.querySelectorAll("input[name='dong_select']");
    for (var i = 0; i < inputs.length; i++) {
      var inp = inputs[i];
      var id = inp.id || "";
      var wrap = inp.parentElement;
      if (currentViewMode === "all" || id === "dong_0" || id === "dong_1") {
        inp.disabled = false;
        if (wrap) wrap.classList.remove("rr-dong-disabled");
        continue;
      }
      var hasMatch = Boolean(matchedDongSet && matchedDongSet[id]);
      inp.disabled = !hasMatch;
      if (wrap) wrap.classList.toggle("rr-dong-disabled", !hasMatch);
    }
  }

  /* ========== 지도 하단 중앙 보기 모드 상태 배너 & 상단 톱니바퀴 활성 점 ========== */
  function updateSortGearIndicator() {
    var sortBtn = document.getElementById("sort");
    if (!sortBtn) return;
    var hasCustomRank = typeof window.sortSelection === "string" && window.sortSelection && window.sortSelection !== "sortDefault";
    var isActive = currentViewMode !== "all" || hasCustomRank;
    sortBtn.classList.toggle("has-active-setting", isActive);
  }

  function updateViewModeBanner() {
    updateSortGearIndicator();
    var existing = document.getElementById("rrViewModeBanner");
    if (!isMainHomePage() || currentViewMode === "all" || isSpecialNonComplexRegion()) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      return;
    }

    var label = currentViewMode === "fav"
      ? "즐겨찾기만 보기 중입니다"
      : "내 예산 단지 보기 중입니다";

    if (!existing) {
      existing = document.createElement("button");
      existing.type = "button";
      existing.id = "rrViewModeBanner";
      existing.className = "rr-viewmode-banner";
      existing.onclick = function () { openUnifiedSettingsModal("general"); };
      document.body.appendChild(existing);
    }
    existing.innerHTML = "<span>" + escapeHtml(label) + "</span><span class='rr-viewmode-banner-sub'>변경</span>";
  }

  function doesComplexPassViewMode(code, recOverride) {
    if (currentViewMode === "all") return true;
    var safeCode = String(code || "").trim();
    if (!safeCode) return false;

    if (currentViewMode === "fav") {
      if (window.RealrankusFavorites && window.RealrankusFavorites.isFavorite(safeCode)) return true;
      // 월간 업데이트로 단지 코드가 바뀐 경우 같은 지역 내 단지명으로 자동 복구
      if (recOverride && recOverride["아파트명"] && window.RealrankusFavorites && typeof window.RealrankusFavorites.findByNameInRegion === "function") {
        var curSub = typeof window.selectedSubRegion === "string" ? window.selectedSubRegion : "";
        var matchedFav = window.RealrankusFavorites.findByNameInRegion(curSub, recOverride["아파트명"]);
        if (matchedFav && matchedFav.complexCode !== safeCode) {
          window.RealrankusFavorites.migrateCode(matchedFav.complexCode, safeCode, recOverride["아파트명"]);
          return true;
        }
      }
      return false;
    }

    if (currentViewMode === "budget") {
      var prefs = window.RealrankusPrefs ? window.RealrankusPrefs.get() : {};
      var mb = prefs.myBudget || {};
      var rec = recOverride || null;
      if (!rec && window.sortData && Array.isArray(window.sortData.data)) {
        for (var i = 0; i < window.sortData.data.length; i++) {
          if (window.sortData.data[i] && String(window.sortData.data[i]["검색코드"]) === safeCode) {
            rec = window.sortData.data[i];
            break;
          }
        }
      }
      if (!rec && Array.isArray(window.markers)) {
        for (var j = 0; j < window.markers.length; j++) {
          if (window.markers[j] && String(window.markers[j]["검색코드"]) === safeCode) {
            rec = window.markers[j];
            break;
          }
        }
      }
      if (!rec) return false;
      // 제안 4: 실거래가 없는 분양(예정) 단지 제외
      if (rec["매매타입"] === "분양(예정)") return false;

      var minP = Number(mb.minPriceEok || 0);
      var maxP = Number(mb.maxPriceEok || 0);
      var minPy = Number(mb.minPy || 0);
      var maxPy = Number(mb.maxPy || 0);

      // I-6: 복합 평형(area_info + sales_info) 전체 순회해 조건 일치 평형이 1개라도 있으면 통과
      if (typeof rec["area_info"] === "string" && typeof rec["sales_info"] === "string" && rec["area_info"] && rec["sales_info"]) {
        var areaArr = rec["area_info"].split(",");
        var salesArr = rec["sales_info"].split(",");
        var hasAnyRealDeal = false;
        var len = Math.min(areaArr.length, salesArr.length);
        for (var k = 0; k < len; k++) {
          var sTxt = String(salesArr[k] || "").trim();
          if (!sTxt || sTxt.indexOf("없음") > -1) continue;
          var pVal = parseFloat(sTxt);
          var pyVal = parseFloat(String(areaArr[k] || ""));
          if (isNaN(pVal) || pVal <= 0) continue;
          hasAnyRealDeal = true;
          var priceOk = maxP > 0 ? (pVal >= minP && pVal <= maxP) : (pVal >= minP);
          var pyOk = (maxPy > 0 && !isNaN(pyVal) && pyVal > 0) ? (pyVal >= minPy && pyVal <= maxPy) : true;
          if (priceOk && pyOk) return true;
        }
        if (hasAnyRealDeal) return false;
      }

      // 폴백: 대표 매매실거래가 / 대표 평형 기준
      var rawPrice = Number(rec["매매실거래가"] || 0);
      var priceEok = rawPrice > 1000 ? (rawPrice / 10000) : rawPrice;
      var py = Number(rec["전용면적(평)"] || 0);
      if (priceEok <= 0) return false;
      if (maxP > 0 && (priceEok < minP || priceEok > maxP)) return false;
      if (maxPy > 0 && py > 0 && (py < minPy || py > maxPy)) return false;
      return true;
    }

    return true;
  }

  function applyViewModeToMain(silent, forceRecenter) {
    updateViewModeBanner();
    if (!isMainHomePage() || isSpecialNonComplexRegion()) return;
    if (forceRecenter) lastAutoCenteredKey = "";

    // 옵션 B: 즐겨찾기만 보기 -> 전체 필터 접기/잠금, 내 예산 보기 -> 가격/평형 필터만 접기/잠금 (등급 필터 유지)
    syncFilterUiForViewMode();

    // 제안 2: 즐겨찾기만 보기 시 등급 필터 무시
    if (currentViewMode === "fav" && typeof window.setGradeFilter === "function") {
      try { window.setGradeFilter(); } catch (_) {}
    }

    var recByCode = {};
    if (window.sortData && Array.isArray(window.sortData.data)) {
      for (var i = 0; i < window.sortData.data.length; i++) {
        var r = window.sortData.data[i];
        if (r && r["검색코드"] != null) recByCode[String(r["검색코드"])] = r;
      }
    }

    // 1. 리스트 카드(.listBox2) 필터링
    var listEl = document.getElementById("dataList");
    var oldNotice = document.getElementById("rrViewModeEmptyNotice");
    if (oldNotice && oldNotice.parentNode) oldNotice.parentNode.removeChild(oldNotice);

    var cards = listEl ? listEl.querySelectorAll(".listBox2") : [];
    var visibleCount = 0;
    var matchedRecs = [];
    var matchedDongSet = {};
    for (var c = 0; c < cards.length; c++) {
      var card = cards[c];
      var code = "";
      if (card.id && card.id.indexOf("aptSelect_") === 0) {
        code = card.id.slice("aptSelect_".length);
      } else {
        var likeEl = card.querySelector(".complex_list_like");
        code = likeEl && likeEl.id ? likeEl.id.replace(/^complex_/, "") : "";
      }
      var rec = recByCode[code];
      var pass = currentViewMode === "all" ? true : doesComplexPassViewMode(code, rec);
      card.classList.toggle("rr-viewmode-hidden", !pass);
      if (pass && card.style.display === "block") {
        card.style.display = "";
      }
      if (pass) {
        visibleCount += 1;
        if (rec) matchedRecs.push(rec);
        var dongMatch = String(card.className || "").match(/\bdong_\d+\b/);
        if (dongMatch) matchedDongSet[dongMatch[0]] = true;
      }
    }

    // 일치 단지가 없는 동 버튼은 자동 비활성화 (전체 보기로 돌아오면 모두 복원)
    syncDongButtonsForMatchedDongs(matchedDongSet);

    // 현재 지역에 조건 일치 단지가 0개일 때 안내 카드 표시 (+ 제안 5: 즐겨찾기 있는 지역 바로가기 칩)
    if (listEl && currentViewMode !== "all" && visibleCount === 0 && cards.length > 0) {
      var prefs = window.RealrankusPrefs ? window.RealrankusPrefs.get() : {};
      var mb = prefs.myBudget || {};
      var msgHtml = currentViewMode === "fav"
        ? "이 지역에 저장된 즐겨찾기 단지가 없어요.<br>즐겨찾기 관리에서 다른 지역 단지로 이동하거나 전체 보기로 전환해 보세요."
        : ("이 지역에 설정한 예산 조건(" + (mb.minPriceEok || 0) + "억~" + (mb.maxPriceEok || 0) + "억, " + (mb.minPy || 0) + "평~" + (mb.maxPy || 0) + "평)에 맞는 단지가 없어요.<br>예산 조건을 변경하거나 전체 보기로 전환해 보세요.");

      var favRegionChipsHtml = "";
      if (currentViewMode === "fav" && window.RealrankusFavorites && typeof window.RealrankusFavorites.getAll === "function") {
        var curSub = typeof window.selectedSubRegion === "string" ? window.selectedSubRegion : "";
        var regMap = {};
        window.RealrankusFavorites.getAll().forEach(function (f) {
          if (!f || f.assetType === "op" || !f.regionKey || f.regionKey === curSub) return;
          if (!regMap[f.regionKey]) {
            regMap[f.regionKey] = {
              sido: f.sido || "",
              sub: f.regionKey,
              label: [f.sidoLabel, f.gunguLabel].filter(Boolean).join(" ") || f.gunguLabel || f.regionKey,
              count: 0
            };
          }
          regMap[f.regionKey].count += 1;
        });
        var regList = Object.keys(regMap).map(function (k) { return regMap[k]; }).slice(0, 4);
        if (regList.length > 0) {
          favRegionChipsHtml =
            "<div style='display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-bottom:12px;'>" +
            regList.map(function (rg) {
              return "<button type='button' data-jump-sido='" + escapeHtml(rg.sido) + "' data-jump-sub='" + escapeHtml(rg.sub) + "' style='border:1px solid #fecdd3;background:#ffffff;color:#be123c;font-size:12px;font-weight:700;padding:5px 10px;border-radius:999px;cursor:pointer;'>" + escapeHtml(rg.label) + " (" + rg.count + ")</button>";
            }).join("") +
            "</div>";
        }
      }

      var notice = document.createElement("div");
      notice.id = "rrViewModeEmptyNotice";
      notice.style.cssText = "margin:14px 10px;padding:18px 14px;border:1px solid #fecdd3;border-radius:12px;background:#fff1f2;text-align:center;font-size:13px;color:#881337;line-height:1.55;word-break:keep-all;";
      notice.innerHTML =
        "<div style='font-weight:700;margin-bottom:10px;'>" + msgHtml + "</div>" +
        favRegionChipsHtml +
        "<div style='display:grid;grid-template-columns:1fr 1fr;gap:8px;max-width:300px;margin:0 auto;'>" +
        "  <button type='button' id='rrEmptyResetAllBtn' style='width:100%;height:38px;display:inline-flex;align-items:center;justify-content:center;border:none;background:#e43b46;color:#ffffff;font-size:12.5px;font-weight:700;border-radius:9px;cursor:pointer;'>전체 보기로 전환</button>" +
        "  <button type='button' id='rrEmptyOpenSetBtn' style='width:100%;height:38px;display:inline-flex;align-items:center;justify-content:center;border:1px solid #fda4af;background:#ffffff;color:#9f1239;font-size:12.5px;font-weight:700;border-radius:9px;cursor:pointer;'>설정 변경</button>" +
        "</div>";
      var dongSel = listEl.querySelector(".dong_selector");
      if (dongSel && dongSel.nextSibling) listEl.insertBefore(notice, dongSel.nextSibling);
      else listEl.insertBefore(notice, listEl.firstChild);

      notice.querySelectorAll("[data-jump-sub]").forEach(function (btn) {
        btn.onclick = function () {
          var jSido = btn.getAttribute("data-jump-sido");
          var jSub = btn.getAttribute("data-jump-sub");
          if (jSido && jSub && typeof window.$ === "function" && typeof window.sidoChange === "function") {
            window.$("#sido").val(jSido).prop("selected", true);
            if (typeof window.optionChange === "function") {
              window.optionChange(jSub, jSido);
            }
            window.$("#gungu").val(jSub).prop("selected", true);
            if (typeof window.updateRegion === "function") window.updateRegion();
          }
        };
      });

      notice.querySelector("#rrEmptyResetAllBtn").onclick = function () {
        currentViewMode = "all";
        applyViewModeToMain(true);
      };
      notice.querySelector("#rrEmptyOpenSetBtn").onclick = function () {
        openUnifiedSettingsModal(currentViewMode === "fav" ? "favorites" : "general");
      };
    }

    // 배너 등 부가 요소도 0건일 때 숨겨 빈 상태 화면 깔끔하게 유지
    if (listEl) {
      var reportBanner = listEl.querySelector(".report_banner");
      if (reportBanner) {
        reportBanner.style.display = (currentViewMode !== "all" && visibleCount === 0) ? "none" : "";
      }
    }

    // 2. 네이버 지도 마커 갱신 (보기 모드 또는 예산 조건 변경 시 현재 축척에서 마커 전체 즉시 재생성)
    var mapObj = typeof window.defaultMap !== "undefined" ? window.defaultMap : null;
    var curBudgetForSig = (currentViewMode === "budget" && window.RealrankusPrefs && typeof window.RealrankusPrefs.get === "function")
      ? (window.RealrankusPrefs.get().myBudget || {})
      : null;
    var nextMapSig = currentViewMode === "budget"
      ? ("budget:" + [curBudgetForSig.minPriceEok, curBudgetForSig.maxPriceEok, curBudgetForSig.minPy, curBudgetForSig.maxPy].join(","))
      : currentViewMode;
    if (mapObj && lastRenderedMapSignature !== nextMapSig) {
      lastRenderedMapSignature = nextMapSig;
      if (typeof window.showHideMarker === "function") {
        try { window.showHideMarker(mapObj.getZoom(), true); } catch (_) {}
      }
      if (typeof window.refreshMapComplexScores === "function") {
        try { window.refreshMapComplexScores(false); } catch (_) {}
      }
    }
    var markerPool = [];
    if (Array.isArray(window.all_markers) && window.all_markers.length > 0) {
      markerPool = window.all_markers;
    } else if (Array.isArray(window.onMap_markers) && window.onMap_markers.length > 0) {
      markerPool = window.onMap_markers;
    }
    for (var m = 0; m < markerPool.length; m++) {
      var mk = markerPool[m];
      if (!mk || typeof mk.setMap !== "function") continue;
      var mCode = mk.code != null ? String(mk.code) : "";
      var mPass = currentViewMode === "all" ? true : doesComplexPassViewMode(mCode, recByCode[mCode]);
      if (mPass) {
        if (mapObj && !mk.getMap()) mk.setMap(mapObj);
      } else {
        if (mk.getMap()) mk.setMap(null);
      }
    }

    if (currentViewMode === "all") {
      lastAutoCenteredKey = "";
    } else if (mapObj && matchedRecs.length > 0 && typeof naver !== "undefined" && naver.maps) {
      var curRegKey = typeof window.selectedSubRegion === "string" ? window.selectedSubRegion : "";
      var centerKey = currentViewMode + ":" + curRegKey;
      if (lastAutoCenteredKey !== centerKey) {
        var validCoords = [];
        for (var k = 0; k < matchedRecs.length; k++) {
          var lat = Number(matchedRecs[k]["Y"]);
          var lng = Number(matchedRecs[k]["X"]);
          if (!isNaN(lat) && !isNaN(lng) && lat > 30 && lng > 120) {
            validCoords.push(new naver.maps.LatLng(lat, lng));
          }
        }
        if (validCoords.length === 1 || validCoords.length >= 6) {
          // 제안 3 / I-8: 1곳이거나 6곳 이상(과축소 방지)이면 일치 단지 중 최상위 랭크 1위 좌표로 이동
          lastAutoCenteredKey = centerKey;
          try {
            mapObj.setCenter(validCoords[0]);
            if (typeof mapObj.getZoom === "function" && typeof mapObj.setZoom === "function" && mapObj.getZoom() < 15) {
              mapObj.setZoom(15);
            }
          } catch (_) {}
        } else if (validCoords.length >= 2) {
          // I-3 / 제안 3: 2~5곳은 fitBounds로 모두 표시하되 최소 줌 14 보장
          lastAutoCenteredKey = centerKey;
          try {
            var bounds = new naver.maps.LatLngBounds(validCoords[0], validCoords[0]);
            for (var b = 1; b < validCoords.length; b++) {
              bounds.extend(validCoords[b]);
            }
            if (typeof mapObj.fitBounds === "function") {
              mapObj.fitBounds(bounds, { top: 70, right: 70, bottom: 120, left: 70 });
              setTimeout(function () {
                try {
                  if (typeof mapObj.getZoom === "function" && typeof mapObj.setZoom === "function" && mapObj.getZoom() < 14) {
                    mapObj.setZoom(14);
                  }
                } catch (_) {}
              }, 80);
            } else {
              mapObj.setCenter(bounds.getCenter());
            }
          } catch (_) {}
        }
      }
    }

    if (!silent && currentViewMode !== "all") {
      notifyToast("info", "현재 지역에서 조건에 맞는 단지 " + visibleCount + "곳을 표시하고 있어요.");
    }
  }

  /* ========== 내 활동 아카이브 렌더러 (탭 내부용) ========== */
  function getCurrentAuthUid() {
    try {
      if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) {
        return String(firebase.auth().currentUser.uid || "").trim() || null;
      }
    } catch (_) {}
    return null;
  }

  function makeTalkItemId(entry) {
    var rk = String((entry && entry.regionKey) || "").trim();
    var cc = String((entry && entry.complexCode) || "").trim();
    var tid = String((entry && entry.talkId) || ("comment_" + ((entry && entry.createdAt) || Date.now()))).trim();
    return (rk + "_" + cc + "_" + tid).replace(/[\/\\#?[\]]/g, "_");
  }

  function normalizeTalkItem(raw) {
    if (!raw || !raw.text) return null;
    var created = Number(raw.createdAtMs || raw.createdAt || 0) || Date.now();
    return {
      talkId: String(raw.talkId || ""),
      type: raw.type || "post",
      complexName: String(raw.complexName || ""),
      complexCode: String(raw.complexCode || ""),
      regionKey: String(raw.regionKey || ""),
      sido: String(raw.sido || ""),
      text: String(raw.text || ""),
      createdAt: created
    };
  }

  function dedupeAndSortTalks(list) {
    var seen = {};
    var out = [];
    (list || []).forEach(function (item) {
      var n = normalizeTalkItem(item);
      if (!n) return;
      var key = n.talkId
        ? (n.complexCode + "::" + n.talkId)
        : (n.complexCode + "::" + n.text.slice(0, 40) + "::" + Math.floor(n.createdAt / 5000));
      if (seen[key]) return;
      seen[key] = true;
      out.push(n);
    });
    out.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    return out.slice(0, 50);
  }

  function loadMyTalks() {
    try {
      var arr = JSON.parse(localStorage.getItem(STORAGE_MY_TALKS) || "[]");
      return dedupeAndSortTalks(Array.isArray(arr) ? arr : []);
    } catch (_) {
      return [];
    }
  }

  function fetchMyTalksFromFirestore() {
    var uid = getCurrentAuthUid();
    if (!uid || typeof firebase === "undefined" || !firebase.firestore) {
      return Promise.resolve(loadMyTalks());
    }
    try {
      return firebase.firestore()
        .collection("user_talks")
        .doc(uid)
        .collection("items")
        .orderBy("createdAtMs", "desc")
        .limit(50)
        .get()
        .then(function (snap) {
          var remote = [];
          snap.forEach(function (doc) {
            var d = doc.data() || {};
            if (d.text) remote.push(d);
          });
          var merged = remote.length > 0 ? dedupeAndSortTalks(remote) : loadMyTalks();
          try { localStorage.setItem(STORAGE_MY_TALKS, JSON.stringify(merged)); } catch (_) {}
          return merged;
        })
        .catch(function (err) {
          console.warn("[Activity] user_talks load failed:", err);
          return loadMyTalks();
        });
    } catch (_) {
      return Promise.resolve(loadMyTalks());
    }
  }

  function recordMyTalk(entry) {
    if (!entry || !entry.text) return;
    var normalized = normalizeTalkItem(entry);
    if (!normalized) return;
    var list = dedupeAndSortTalks([normalized].concat(loadMyTalks()));
    try { localStorage.setItem(STORAGE_MY_TALKS, JSON.stringify(list)); } catch (_) {}

    var uid = getCurrentAuthUid();
    if (uid && typeof firebase !== "undefined" && firebase.firestore) {
      try {
        var itemId = makeTalkItemId(normalized);
        var email = "";
        try { email = String((firebase.auth().currentUser && firebase.auth().currentUser.email) || "").trim(); } catch (_) {}
        firebase.firestore()
          .collection("user_talks")
          .doc(uid)
          .collection("items")
          .doc(itemId)
          .set({
            uid: uid,
            email: email,
            talkId: normalized.talkId,
            type: normalized.type,
            complexName: normalized.complexName,
            complexCode: normalized.complexCode,
            regionKey: normalized.regionKey,
            sido: normalized.sido,
            text: normalized.text,
            createdAtMs: normalized.createdAt,
            updatedAtMs: Date.now()
          }, { merge: true })
          .catch(function () {});
      } catch (_) {}
    }
  }

  function renderActivityInto(containerEl, onCloseHost) {
    var subTab = "recent";
    var talksFetchSeq = 0;
    containerEl.innerHTML =
      "<div class='rr-act-subtabs'>" +
      "  <button type='button' class='rr-fav-tab is-active' data-act-tab='recent'>최근 본 단지</button>" +
      "  <button type='button' class='rr-fav-tab' data-act-tab='talks'>내가 쓴 랭커스톡</button>" +
      "  <button type='button' class='rr-fav-tab' data-act-tab='searches'>최근 검색어</button>" +
      "</div>" +
      "<div id='rrActSubBody' style='display:flex;flex-direction:column;gap:10px;'></div>";

    function renderTalksList(body, talks) {
      if (!talks || talks.length === 0) {
        body.innerHTML = "<div class='rr-fav-empty'><div class='rr-fav-empty-title'>작성한 랭커스톡 기록이 없어요</div><div class='rr-fav-empty-desc'>단지 모달에서 랭커스톡을 작성하면 이곳에서 바로 모아볼 수 있습니다.</div></div>";
        return;
      }
      body.innerHTML = talks.map(function (t, i) {
        var dt = t.createdAt ? new Date(t.createdAt).toLocaleDateString("ko-KR") : "";
        return "<div class='rr-act-item' data-act-talk-idx='" + i + "'><div class='rr-act-title'>" + escapeHtml(t.complexName || "단지") + "</div><div class='rr-act-text'>" + escapeHtml(t.text) + "</div><div class='rr-act-meta'>" + escapeHtml(dt) + "</div></div>";
      }).join("");
      body.querySelectorAll("[data-act-talk-idx]").forEach(function (el) {
        el.onclick = function () {
          var t = talks[Number(el.getAttribute("data-act-talk-idx"))];
          if (!t) return;
          try {
            sessionStorage.setItem("rr_nav_target_v1", JSON.stringify({ reg: t.sido || "", sub: t.regionKey || "", code: t.complexCode || "", openTalk: true }));
            window.location.href = "/";
          } catch (_) {
            window.location.href = "/?reg=" + encodeURIComponent(t.sido || "") + "&sub=" + encodeURIComponent(t.regionKey || "") + "&code=" + encodeURIComponent(t.complexCode || "") + "&openTalk=1";
          }
        };
      });
    }

    function renderSub() {
      var body = containerEl.querySelector("#rrActSubBody");
      var prefs = window.RealrankusPrefs ? window.RealrankusPrefs.get() : {};
      containerEl.querySelectorAll("[data-act-tab]").forEach(function (btn) {
        btn.classList.toggle("is-active", btn.getAttribute("data-act-tab") === subTab);
      });

      if (subTab === "recent") {
        var list = Array.isArray(prefs.recentComplexes) ? prefs.recentComplexes : [];
        if (list.length === 0) {
          body.innerHTML = "<div class='rr-fav-empty'><div class='rr-fav-empty-title'>최근 본 단지가 없어요</div><div class='rr-fav-empty-desc'>단지 상세 정보를 확인하면 여기에 자동으로 기록됩니다.</div></div>";
          return;
        }
        body.innerHTML =
          "<div class='rr-act-toolbar'>" +
          "  <span class='rr-act-count'>총 " + list.length + "개</span>" +
          "  <button type='button' class='rr-act-clear-btn' id='rrClearRecentComplexesBtn'>전체 삭제</button>" +
          "</div>" +
          list.map(function (c, i) {
            var regTxt = [c.sidoLabel, c.gunguLabel].filter(Boolean).join(" ") || c.regionKey || "";
            return "<div class='rr-act-item has-del' data-act-recent-idx='" + i + "'>" +
              "<div class='rr-act-item-main'>" +
              "  <div class='rr-act-title'>" + escapeHtml(c.complexName) + "</div>" +
              "  <div class='rr-act-meta'>" + escapeHtml(regTxt) + "</div>" +
              "</div>" +
              "<button type='button' class='rr-act-del-btn' data-act-recent-del='" + i + "' aria-label='삭제' title='삭제'>&times;</button>" +
              "</div>";
          }).join("");

        var clearRecentBtn = body.querySelector("#rrClearRecentComplexesBtn");
        if (clearRecentBtn) {
          clearRecentBtn.onclick = function () {
            if (window.RealrankusPrefs && typeof window.RealrankusPrefs.update === "function") {
              window.RealrankusPrefs.update({ recentComplexes: [] });
            }
            renderSub();
          };
        }
        body.querySelectorAll("[data-act-recent-del]").forEach(function (delBtn) {
          delBtn.onclick = function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            var delIdx = Number(delBtn.getAttribute("data-act-recent-del"));
            var nextList = list.filter(function (_, idx) { return idx !== delIdx; });
            if (window.RealrankusPrefs && typeof window.RealrankusPrefs.update === "function") {
              window.RealrankusPrefs.update({ recentComplexes: nextList });
            }
            renderSub();
          };
        });
        body.querySelectorAll("[data-act-recent-idx]").forEach(function (el) {
          el.onclick = function () {
            var c = list[Number(el.getAttribute("data-act-recent-idx"))];
            if (!c) return;
            if (c.assetType === "op") {
              window.location.href = "/op/?reg=" + encodeURIComponent(c.sido || "") + "&sub=" + encodeURIComponent(c.regionKey || "") + "&code=" + encodeURIComponent(c.complexCode || "");
              return;
            }
            try {
              sessionStorage.setItem("rr_nav_target_v1", JSON.stringify({ reg: c.sido || "", sub: c.regionKey || "", code: c.complexCode || "" }));
              window.location.href = "/";
            } catch (_) {
              window.location.href = "/?reg=" + encodeURIComponent(c.sido || "") + "&sub=" + encodeURIComponent(c.regionKey || "") + "&code=" + encodeURIComponent(c.complexCode || "");
            }
          };
        });
        return;
      }

      if (subTab === "talks") {
        var localTalks = loadMyTalks();
        if (localTalks.length > 0) {
          renderTalksList(body, localTalks);
        } else if (getCurrentAuthUid()) {
          body.innerHTML = "<div class='rr-fav-empty'><div class='rr-fav-empty-desc'>작성한 랭커스톡을 불러오는 중입니다...</div></div>";
        } else {
          renderTalksList(body, []);
          return;
        }
        var mySeq = ++talksFetchSeq;
        fetchMyTalksFromFirestore().then(function (remoteTalks) {
          if (mySeq !== talksFetchSeq || subTab !== "talks") return;
          var curBody = containerEl.querySelector("#rrActSubBody");
          if (curBody) renderTalksList(curBody, remoteTalks);
        });
        return;
      }

      var searches = Array.isArray(prefs.recentSearches) ? prefs.recentSearches.slice() : [];
      try {
        var localRecent = JSON.parse(localStorage.getItem("recentSearch") || "[]");
        if (Array.isArray(localRecent)) {
          localRecent.forEach(function (kw) {
            if (typeof kw === "string" && kw.trim() && searches.indexOf(kw.trim()) === -1) searches.push(kw.trim());
          });
        }
      } catch (_) {}

      if (searches.length === 0) {
        body.innerHTML = "<div class='rr-fav-empty'><div class='rr-fav-empty-title'>최근 검색어가 없어요</div><div class='rr-fav-empty-desc'>단지를 검색하면 최근 검색 이력이 저장됩니다.</div></div>";
        return;
      }
      var visibleSearches = searches.slice(0, 20);
      body.innerHTML =
        "<div class='rr-act-toolbar'>" +
        "  <span class='rr-act-count'>총 " + visibleSearches.length + "개</span>" +
        "  <button type='button' class='rr-act-clear-btn' id='rrClearRecentSearchesBtn'>전체 삭제</button>" +
        "</div>" +
        "<div class='rr-act-kw-wrap'>" + visibleSearches.map(function (kw) {
          return "<span class='rr-act-kw-pill'>" +
            "<button type='button' class='rr-act-kw-chip' data-act-kw='" + escapeHtml(kw) + "'>" + escapeHtml(kw) + "</button>" +
            "<button type='button' class='rr-act-kw-del' data-act-kw-del='" + escapeHtml(kw) + "' aria-label='삭제' title='삭제'>&times;</button>" +
            "</span>";
        }).join("") + "</div>";

      var clearSearchBtn = body.querySelector("#rrClearRecentSearchesBtn");
      if (clearSearchBtn) {
        clearSearchBtn.onclick = function () {
          if (window.RealrankusPrefs && typeof window.RealrankusPrefs.update === "function") {
            window.RealrankusPrefs.update({ recentSearches: [] });
          }
          try {
            var curLocal = JSON.parse(localStorage.getItem("recentSearch") || "[]");
            if (Array.isArray(curLocal)) {
              var keptNonStrings = curLocal.filter(function (x) { return typeof x !== "string"; });
              if (keptNonStrings.length > 0) {
                localStorage.setItem("recentSearch", JSON.stringify(keptNonStrings));
              } else {
                localStorage.removeItem("recentSearch");
              }
            }
          } catch (_) {}
          renderSub();
        };
      }
      body.querySelectorAll("[data-act-kw-del]").forEach(function (delBtn) {
        delBtn.onclick = function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var targetKw = delBtn.getAttribute("data-act-kw-del");
          var nextSearches = (Array.isArray(prefs.recentSearches) ? prefs.recentSearches : []).filter(function (x) {
            return String(x || "").trim() !== String(targetKw || "").trim();
          });
          if (window.RealrankusPrefs && typeof window.RealrankusPrefs.update === "function") {
            window.RealrankusPrefs.update({ recentSearches: nextSearches });
          }
          try {
            var curLocal = JSON.parse(localStorage.getItem("recentSearch") || "[]");
            if (Array.isArray(curLocal)) {
              var filteredLocal = curLocal.filter(function (x) {
                return !(typeof x === "string" && x.trim() === String(targetKw || "").trim());
              });
              localStorage.setItem("recentSearch", JSON.stringify(filteredLocal));
            }
          } catch (_) {}
          renderSub();
        };
      });
      body.querySelectorAll("[data-act-kw]").forEach(function (btn) {
        btn.onclick = function () {
          var kw = btn.getAttribute("data-act-kw");
          if (typeof onCloseHost === "function") onCloseHost();
          var inp = document.getElementById("aptSearch") || document.getElementById("searchInput");
          if (inp) {
            if (typeof window.showSearchBar === "function") {
              try { window.showSearchBar(document.getElementById("search")); } catch (_) {}
            }
            inp.value = kw;
            inp.focus();
            inp.dispatchEvent(new Event("input", { bubbles: true }));
          } else {
            try {
              sessionStorage.setItem("rr_pending_search_kw_v1", kw);
              window.location.href = "/";
            } catch (_) {
              window.location.href = "/";
            }
          }
        };
      });
    }

    containerEl.querySelectorAll("[data-act-tab]").forEach(function (btn) {
      btn.onclick = function () {
        subTab = btn.getAttribute("data-act-tab");
        renderSub();
      };
    });
    renderSub();
  }

  /* ========== 시/군/구별 단지 목록 캐시 로드 (기본 시작 단지 선택용) ========== */
  var homeComplexListCache = {};

  function resolveLatestMonthStr() {
    if (typeof window.thisMonth !== "undefined" && /^\d{6}$/.test(String(window.thisMonth))) {
      return String(window.thisMonth);
    }
    var monthSel = document.getElementById("month");
    if (monthSel && monthSel.options && monthSel.options.length > 0 && /^\d{6}$/.test(String(monthSel.options[0].value || ""))) {
      return String(monthSel.options[0].value);
    }
    return "202612";
  }

  function fetchComplexesForRegion(regionKey) {
    if (!regionKey) return Promise.resolve([]);
    if (homeComplexListCache[regionKey]) return homeComplexListCache[regionKey];
    var m = resolveLatestMonthStr();
    var r2Url = "https://data.realrankus.com/data/monthly/" + m + "/" + regionKey + ".json";
    var localUrl = "/" + m + "/" + regionKey + ".json";

    homeComplexListCache[regionKey] = fetch(r2Url, { cache: "force-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .catch(function () {
        return fetch(localUrl, { cache: "force-cache" }).then(function (r2) { return r2.ok ? r2.json() : null; });
      })
      .then(function (json) {
        var arr = json && Array.isArray(json.data) ? json.data : [];
        return arr
          .filter(function (x) { return x && x["검색코드"] && x["아파트명"]; })
          .map(function (x) { return { code: String(x["검색코드"]), name: String(x["아파트명"]) }; })
          .sort(function (a, b) { return a.name.localeCompare(b.name, "ko"); });
      })
      .catch(function () { return []; });

    return homeComplexListCache[regionKey];
  }

  /* ========== 기본 설정 탭 렌더러 (보기 모드 + 랭크 가중치 + 시작 지역/단지 + 내 예산) ========== */
  function renderGeneralTabInto(containerEl, onCloseHost) {
    var prefs = window.RealrankusPrefs ? window.RealrankusPrefs.get() : {};
    var hr = Object.assign({
      enabled: false,
      reg: "",
      sub: "",
      label: "",
      complexEnabled: false,
      complexCode: "",
      complexName: ""
    }, prefs.homeRegion || {});
    var mb = Object.assign({ enabled: false, minPriceEok: 0, maxPriceEok: 20, minPy: 15, maxPy: 45 }, prefs.myBudget || {});

    var hasRankControls = isMainHomePage() && typeof window.sortSelection !== "undefined" && typeof window.applySorting === "function";
    var supportsTrans = typeof window.supportsTransportPriority === "function" && typeof window.selectedRegion !== "undefined"
      ? window.supportsTransportPriority(window.selectedRegion)
      : true;
    var curSort = hasRankControls ? (window.sortSelection || "sortDefault") : "sortDefault";
    var curL = hasRankControls ? Number(window.valLiving_temp || window.valLiving || 0) : 0;
    var curT = hasRankControls ? Number(window.valTrans_temp || window.valTrans || 0) : 0;
    var curI = hasRankControls ? Number(window.valInfra_temp || window.valInfra || 0) : 0;
    var curE = hasRankControls ? Number(window.valEdu_temp || window.valEdu || 0) : 0;

    var normalizedReg = normalizeSidoKey(hr.reg);
    var sidoOpts = "<option value=''>시/도 선택</option>" + getSidoList().map(function (s) {
      return "<option value='" + escapeHtml(s[0]) + "'" + (normalizedReg === s[0] ? " selected" : "") + ">" + escapeHtml(s[1]) + "</option>";
    }).join("");

    var tipViewMode = tipHtml(
      "지도 및 리스트 보기 모드",
      "전체 보기 대신 즐겨찾기만 보기 또는 내 예산 단지 보기를 선택하면 조건에 맞는 단지만 지도와 리스트에 표시됩니다. 전체 보기가 아닐 때는 지도 아래 가운데 배너를 눌러 언제든 되돌릴 수 있습니다."
    );
    var tipRank = tipHtml(
      "랭크 가중치 설정",
      "주거, 교통, 인프라, 학군 중 원하는 기준에 더 높은 비중을 두어 지역 내 아파트 순위를 다시 계산합니다."
    );
    var tipHome = tipHtml(
      "기본 시작 지역 안내",
      "켜두면 리얼랭커스 메인 화면에 접속할 때 마지막에 본 지역 대신 여기서 지정한 지역으로 바로 열립니다."
    );
    var tipHomeComplex = tipHtml(
      "특정 단지로 바로 시작 안내",
      "켜두면 기본 시작 지역으로 이동한 뒤 선택한 단지의 지도 위치로 바로 이동합니다. 필요할 때만 켜고 끌 수 있습니다."
    );
    var tipBudget = tipHtml(
      "내 예산 조건 안내",
      "희망 매매가(억원)와 전용 평형 범위를 입력해 두면, 위 보기 모드에서 내 예산 단지 보기를 선택할 때 즉시 적용됩니다."
    );

    var rankSectionHtml = "";
    if (hasRankControls) {
      var presets = [
        ["sortDefault", "균형잡힌"],
        ["sortLiving", "주거우선"]
      ];
      if (supportsTrans) presets.push(["sortTrans", "교통우선"]);
      presets.push(["sortInfra", "인프라우선"], ["sortEdu", "교육우선"], ["sortCustom", "사용자정의"]);

      var presetsHtml = presets.map(function (p) {
        var checked = curSort === p[0];
        return "<label class='rr-radio-card" + (checked ? " is-checked" : "") + "' data-rank-preset-card='" + p[0] + "'>" +
          "<input type='radio' name='rrRankPreset' value='" + p[0] + "'" + (checked ? " checked" : "") + ">" +
          "<span>" + p[1] + "</span></label>";
      }).join("");

      var isCustom = curSort === "sortCustom";
      var disRowCls = isCustom ? "" : " is-disabled";
      var makeSliderRow = function (id, valId, label, val) {
        return "<div class='rr-rank-slider-row" + disRowCls + "' data-slider-row>" +
          "<span class='rr-rank-slider-label'>" + label + "</span>" +
          "<input type='range' id='" + id + "' class='rr-custom-range' min='0' max='100' step='5' value='" + val + "' style='--rr-pct:" + val + "%'" + (isCustom ? "" : " disabled") + ">" +
          "<span id='" + valId + "' class='rr-rank-slider-val'>" + val + "%</span>" +
          "</div>";
      };

      rankSectionHtml = [
        "<div class='rr-pers-form-group'>",
        "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>랭크 가중치 설정" + tipRank + "</div></div>",
        "  <div class='rr-rank-preset-grid'>" + presetsHtml + "</div>",
        "  <div class='rr-rank-slider-list'>",
        makeSliderRow("rrRankLiving", "rrRankLivingVal", "주거", curL),
        (supportsTrans ? makeSliderRow("rrRankTrans", "rrRankTransVal", "교통", curT) : ""),
        makeSliderRow("rrRankInfra", "rrRankInfraVal", "인프라", curI),
        makeSliderRow("rrRankEdu", "rrRankEduVal", "학군", curE),
        "  </div>",
        "</div>"
      ].join("");
    }

    var viewModeSectionHtml = isMainHomePage() ? [
      "<div class='rr-pers-form-group'>",
      "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>지도 및 리스트 보기 모드" + tipViewMode + "</div></div>",
      "  <div class='rr-radio-group'>",
      "    <label class='rr-radio-card" + (currentViewMode === "all" ? " is-checked" : "") + "' data-viewmode-card='all'><input type='radio' name='rrViewMode' value='all'" + (currentViewMode === "all" ? " checked" : "") + "><span>전체 보기</span></label>",
      "    <label class='rr-radio-card" + (currentViewMode === "fav" ? " is-checked" : "") + "' data-viewmode-card='fav'><input type='radio' name='rrViewMode' value='fav'" + (currentViewMode === "fav" ? " checked" : "") + "><span>즐겨찾기만 보기</span></label>",
      "    <label class='rr-radio-card" + (currentViewMode === "budget" ? " is-checked" : "") + "' data-viewmode-card='budget'><input type='radio' name='rrViewMode' value='budget'" + (currentViewMode === "budget" ? " checked" : "") + "><span>내 예산 단지 보기</span></label>",
      "  </div>",
      "</div>"
    ].join("") : "";

    var isLoggedIn = isUserLoggedIn();
    var guestBannerHtml = !isLoggedIn ? [
      "<div class='rr-guest-banner'>",
      "  <div class='rr-guest-banner-text'>로그인하면 시작 지역과 내 예산 설정이 계정에 저장되어 기기를 바꿔도 유지됩니다.</div>",
      "  <button type='button' id='rrGeneralLoginBtn' class='rr-guest-banner-btn'>로그인</button>",
      "</div>"
    ].join("") : "";

    containerEl.innerHTML = [
      "<div style='display:flex;flex-direction:column;gap:12px;'>",
      guestBannerHtml,
      viewModeSectionHtml,
      rankSectionHtml,
      "  <div class='rr-pers-form-group'>",
      "    <div class='rr-pers-form-head'>",
      "      <div class='rr-pers-form-title'>내 기본 시작 지역 사용" + tipHome + "</div>",
      "      <label class='rr-fav-mini-switch'><input type='checkbox' id='rrHomeRegionEnabled'" + (hr.enabled ? " checked" : "") + "><span class='rr-fav-mini-slider'></span></label>",
      "    </div>",
      "    <div class='rr-pers-form-desc'>메인 접속 시 항상 원하는 지역으로 시작합니다.</div>",
      "    <div class='rr-pers-grid-2'>",
      "      <div class='rr-pers-field'><label for='rrHomeSido'>시/도</label><select id='rrHomeSido' class='rr-pers-select'>" + sidoOpts + "</select></div>",
      "      <div class='rr-pers-field'><label for='rrHomeGungu'>시/군/구</label><select id='rrHomeGungu' class='rr-pers-select'><option value=''>시/군/구 선택</option></select></div>",
      "    </div>",
      "    <div id='rrHomeComplexBox' class='rr-pers-subbox" + (hr.enabled ? "" : " is-disabled") + "'>",
      "      <div class='rr-pers-form-head'>",
      "        <div class='rr-pers-form-title' style='font-size:13px;'>특정 단지로 바로 시작" + tipHomeComplex + "</div>",
      "        <label class='rr-fav-mini-switch'><input type='checkbox' id='rrHomeComplexEnabled'" + (hr.complexEnabled ? " checked" : "") + "><span class='rr-fav-mini-slider'></span></label>",
      "      </div>",
      "      <div id='rrHomeComplexSelectWrap' class='rr-pers-field' style='display:" + (hr.complexEnabled ? "block" : "none") + ";'>",
      "        <label for='rrHomeComplexSelect'>시작 단지 선택</label>",
      "        <select id='rrHomeComplexSelect' class='rr-pers-select'><option value=''>시/군/구를 먼저 선택해 주세요</option></select>",
      "      </div>",
      "    </div>",
      "  </div>",
      "  <div class='rr-pers-form-group'>",
      "    <div class='rr-pers-form-head'>",
      "      <div class='rr-pers-form-title'>내 예산 조건" + tipBudget + "</div>",
      "    </div>",
      "    <div class='rr-pers-grid-2'>",
      "      <div class='rr-pers-field'><label for='rrBudgetMinPrice'>최소 매매가 (억)</label><input type='number' step='0.5' min='0' id='rrBudgetMinPrice' class='rr-pers-input' value='" + escapeHtml(mb.minPriceEok) + "'></div>",
      "      <div class='rr-pers-field'><label for='rrBudgetMaxPrice'>최대 매매가 (억)</label><input type='number' step='0.5' min='0' id='rrBudgetMaxPrice' class='rr-pers-input' value='" + escapeHtml(mb.maxPriceEok) + "'></div>",
      "      <div class='rr-pers-field'><label for='rrBudgetMinPy'>최소 평형 (평)</label><input type='number' step='1' min='5' id='rrBudgetMinPy' class='rr-pers-input' value='" + escapeHtml(mb.minPy) + "'></div>",
      "      <div class='rr-pers-field'><label for='rrBudgetMaxPy'>최대 평형 (평)</label><input type='number' step='1' min='5' id='rrBudgetMaxPy' class='rr-pers-input' value='" + escapeHtml(mb.maxPy) + "'></div>",
      "    </div>",
      "  </div>",
      "  <div class='rr-noti-foot' style='margin-top:2px;'>변경한 설정은 자동으로 저장 및 반영됩니다.</div>",
      "</div>"
    ].join("");

    // 디바운스 타이머 및 닫힐 때 1회 Firestore 일괄 저장 관리
    var rankDebounceTimer = null;
    var budgetDebounceTimer = null;
    var prefsDebounceTimer = null;
    var pendingPrefsPayload = null;

    function flushPrefsSaveNow() {
      if (prefsDebounceTimer) {
        clearTimeout(prefsDebounceTimer);
        prefsDebounceTimer = null;
      }
      if (!pendingPrefsPayload) return;
      var payload = pendingPrefsPayload;
      pendingPrefsPayload = null;
      if (payload.homeRegion) {
        try { localStorage.setItem(STORAGE_HOME_REGION, JSON.stringify(payload.homeRegion)); } catch (_) {}
      }
      if (window.RealrankusPrefs && typeof window.RealrankusPrefs.update === "function") {
        window.RealrankusPrefs.update(payload);
      }
    }

    function schedulePrefsSave(partial) {
      pendingPrefsPayload = Object.assign({}, pendingPrefsPayload || {}, partial || {});
      if (partial && partial.homeRegion) {
        try { localStorage.setItem(STORAGE_HOME_REGION, JSON.stringify(partial.homeRegion)); } catch (_) {}
      }
      if (prefsDebounceTimer) clearTimeout(prefsDebounceTimer);
      prefsDebounceTimer = setTimeout(flushPrefsSaveNow, 1200);
    }

    // 모달 닫힐 때 미저장 변경사항이 있으면 즉시 1회 저장
    containerEl._rrFlushOnClose = flushPrefsSaveNow;

    function applyRankWeightsLive(sortKey, lVal, tVal, iVal, eVal) {
      if (!hasRankControls) return;
      if (sortKey === "sortCustom" && (lVal + (supportsTrans ? tVal : 0) + iVal + eVal) <= 0) {
        return;
      }
      window.sortSelection = sortKey;
      window.valLiving_temp = lVal;
      window.valTrans_temp = tVal;
      window.valInfra_temp = iVal;
      window.valEdu_temp = eVal;
      window.valLiving = lVal;
      window.valTrans = tVal;
      window.valInfra = iVal;
      window.valEdu = eVal;

      try {
        if (typeof window.resetUnsupportedTransportPriority === "function") {
          window.resetUnsupportedTransportPriority(false);
        }
        if (typeof window.showWeight === "function") window.showWeight();
        if (sortKey !== "sortDefault") {
          var total = supportsTrans ? (lVal + tVal + iVal + eVal) : (lVal + iVal + eVal);
          if (total > 0 && typeof window.rearrange === "function" && window.sortData) {
            window.rearrange(window.sortData, lVal / total, supportsTrans ? (tVal / total) : 0, iVal / total, eVal / total);
          }
          if (typeof window.aptSearch === "function") window.aptSearch();
        } else {
          window.come_from_map = true;
          if (typeof window.updateTable === "function" && window.selectedMonth && window.selectedSubRegion) {
            window.updateTable(window.selectedMonth, window.selectedSubRegion);
          }
        }
        window.rearrange_on = false;
        if (typeof window.refreshMapComplexScores === "function") {
          window.refreshMapComplexScores(true);
        }
      } catch (_) {}

      updateSortGearIndicator();
      setTimeout(function () { applyViewModeToMain(true); }, 220);
    }

    function scheduleLiveRankApply() {
      if (rankDebounceTimer) clearTimeout(rankDebounceTimer);
      rankDebounceTimer = setTimeout(function () {
        var nL = rL ? Number(rL.value) : 0;
        var nT = rT ? Number(rT.value) : 0;
        var nI = rI ? Number(rI.value) : 0;
        var nE = rE ? Number(rE.value) : 0;
        applyRankWeightsLive(pendingSort, nL, nT, nI, nE);
      }, 350);
    }

    function readCurrentBudgetFromInputs() {
      return {
        enabled: currentViewMode === "budget",
        minPriceEok: Math.max(0, Number(containerEl.querySelector("#rrBudgetMinPrice").value || 0)),
        maxPriceEok: Math.max(0, Number(containerEl.querySelector("#rrBudgetMaxPrice").value || 0)),
        minPy: Math.max(0, Number(containerEl.querySelector("#rrBudgetMinPy").value || 0)),
        maxPy: Math.max(0, Number(containerEl.querySelector("#rrBudgetMaxPy").value || 0))
      };
    }

    function syncViewModeRadiosUi(mode) {
      containerEl.querySelectorAll("input[name='rrViewMode']").forEach(function (r) {
        r.checked = (r.value === mode);
      });
      containerEl.querySelectorAll("[data-viewmode-card]").forEach(function (lbl) {
        lbl.classList.toggle("is-checked", lbl.getAttribute("data-viewmode-card") === mode);
      });
    }

    containerEl.querySelectorAll("input[name='rrViewMode']").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var nextMode = inp.value;
        if (nextMode === "fav") {
          if (!isUserLoggedIn()) {
            syncViewModeRadiosUi(currentViewMode);
            notifyToast("info", "즐겨찾기만 보기는 로그인 후 이용할 수 있어요.");
            openLoginFromSettings(onCloseHost);
            return;
          }
          if (!window.RealrankusFavorites || window.RealrankusFavorites.getAll().length === 0) {
            syncViewModeRadiosUi(currentViewMode);
            notifyToast("info", "저장된 즐겨찾기 단지가 없어요. 단지 모달에서 별표 버튼을 눌러 추가해 주세요.");
            return;
          }
        }
        if (nextMode === "budget") {
          var b = readCurrentBudgetFromInputs();
          if (b.maxPriceEok <= 0 && b.maxPy <= 0) {
            syncViewModeRadiosUi(currentViewMode);
            notifyToast("info", "내 예산 조건(최대 매매가 또는 평형)을 먼저 입력해 주세요.");
            var maxEl = containerEl.querySelector("#rrBudgetMaxPrice");
            if (maxEl) maxEl.focus();
            return;
          }
          if ((b.maxPriceEok > 0 && b.minPriceEok > b.maxPriceEok) || (b.maxPy > 0 && b.minPy > b.maxPy)) {
            syncViewModeRadiosUi(currentViewMode);
            notifyToast("info", "최소값이 최대값보다 작거나 같아야 합니다.");
            return;
          }
          schedulePrefsSave({ myBudget: Object.assign({}, b, { enabled: true }) });
        }
        currentViewMode = nextMode;
        syncViewModeRadiosUi(currentViewMode);
        if (currentViewMode !== "all") {
          resetDongFilterToAll();
        }
        applyViewModeToMain(false);
      });
    });

    var pendingSort = curSort;
    var rL = containerEl.querySelector("#rrRankLiving");
    var rT = containerEl.querySelector("#rrRankTrans");
    var rI = containerEl.querySelector("#rrRankInfra");
    var rE = containerEl.querySelector("#rrRankEdu");
    var vL = containerEl.querySelector("#rrRankLivingVal");
    var vT = containerEl.querySelector("#rrRankTransVal");
    var vI = containerEl.querySelector("#rrRankInfraVal");
    var vE = containerEl.querySelector("#rrRankEduVal");

    function updateOneSlider(inputEl, valEl, value, enabled) {
      if (!inputEl) return;
      inputEl.value = value;
      inputEl.disabled = !enabled;
      inputEl.style.setProperty("--rr-pct", value + "%");
      if (valEl) valEl.textContent = value + "%";
      var row = inputEl.closest ? inputEl.closest("[data-slider-row]") : null;
      if (row) row.classList.toggle("is-disabled", !enabled);
    }

    function syncRankSliders(l, t, inf, e, enabled) {
      updateOneSlider(rL, vL, l, enabled);
      updateOneSlider(rT, vT, t, enabled);
      updateOneSlider(rI, vI, inf, enabled);
      updateOneSlider(rE, vE, e, enabled);
    }

    containerEl.querySelectorAll("input[name='rrRankPreset']").forEach(function (inp) {
      inp.addEventListener("change", function () {
        pendingSort = inp.value;
        containerEl.querySelectorAll("[data-rank-preset-card]").forEach(function (lbl) {
          lbl.classList.toggle("is-checked", lbl.getAttribute("data-rank-preset-card") === pendingSort);
        });
        if (pendingSort === "sortDefault") syncRankSliders(0, 0, 0, 0, false);
        else if (pendingSort === "sortLiving") syncRankSliders(100, supportsTrans ? 20 : 0, supportsTrans ? 40 : 50, supportsTrans ? 40 : 50, false);
        else if (pendingSort === "sortTrans") syncRankSliders(30, 100, 40, 30, false);
        else if (pendingSort === "sortInfra") syncRankSliders(supportsTrans ? 20 : 30, supportsTrans ? 30 : 0, 100, supportsTrans ? 50 : 60, false);
        else if (pendingSort === "sortEdu") syncRankSliders(supportsTrans ? 40 : 50, supportsTrans ? 20 : 0, supportsTrans ? 40 : 50, 100, false);
        else if (pendingSort === "sortCustom") syncRankSliders(rL ? Number(rL.value) : 50, rT ? Number(rT.value) : 50, rI ? Number(rI.value) : 50, rE ? Number(rE.value) : 50, true);
        scheduleLiveRankApply();
      });
    });

    [[rL, vL], [rT, vT], [rI, vI], [rE, vE]].forEach(function (pair) {
      if (pair[0] && pair[1]) {
        pair[0].addEventListener("input", function () {
          var v = Number(pair[0].value || 0);
          pair[0].style.setProperty("--rr-pct", v + "%");
          pair[1].textContent = v + "%";
        });
        pair[0].addEventListener("change", function () {
          scheduleLiveRankApply();
        });
      }
    });

    var homeEnabledEl = containerEl.querySelector("#rrHomeRegionEnabled");
    var homeComplexBox = containerEl.querySelector("#rrHomeComplexBox");
    var homeComplexEnabledEl = containerEl.querySelector("#rrHomeComplexEnabled");
    var homeComplexSelectWrap = containerEl.querySelector("#rrHomeComplexSelectWrap");
    var homeComplexSel = containerEl.querySelector("#rrHomeComplexSelect");
    var sidoEl = containerEl.querySelector("#rrHomeSido");
    var gunguEl = containerEl.querySelector("#rrHomeGungu");

    function persistHomeRegionLive() {
      var homeEnabled = homeEnabledEl ? homeEnabledEl.checked : false;
      var selSido = sidoEl ? sidoEl.value : "";
      var selGungu = gunguEl ? gunguEl.value : "";
      var sidoText = sidoEl && sidoEl.options[sidoEl.selectedIndex] ? sidoEl.options[sidoEl.selectedIndex].text : "";
      var gunguText = gunguEl && gunguEl.options[gunguEl.selectedIndex] ? gunguEl.options[gunguEl.selectedIndex].text : "";
      var cpxEnabled = homeComplexEnabledEl ? homeComplexEnabledEl.checked : false;
      var selCpxCode = homeComplexSel ? homeComplexSel.value : "";
      var selCpxName = (homeComplexSel && homeComplexSel.options[homeComplexSel.selectedIndex] && selCpxCode)
        ? homeComplexSel.options[homeComplexSel.selectedIndex].text
        : "";
      schedulePrefsSave({
        homeRegion: {
          enabled: homeEnabled && Boolean(selSido && selGungu),
          reg: selSido,
          sub: selGungu,
          label: (selSido && selGungu) ? (sidoText + " " + gunguText) : "",
          complexEnabled: Boolean(homeEnabled && selSido && selGungu && cpxEnabled && selCpxCode),
          complexCode: selCpxCode,
          complexName: selCpxName
        }
      });
    }

    function fillHomeComplexes(regionKey, selectedCode) {
      if (!homeComplexSel) return;
      if (!regionKey) {
        homeComplexSel.innerHTML = "<option value=''>시/군/구를 먼저 선택해 주세요</option>";
        return;
      }
      homeComplexSel.innerHTML = "<option value=''>단지 목록을 불러오는 중...</option>";
      fetchComplexesForRegion(regionKey).then(function (list) {
        if (!homeComplexSel) return;
        if (!list || list.length === 0) {
          homeComplexSel.innerHTML = "<option value=''>해당 지역 단지 정보를 찾을 수 없습니다</option>";
          return;
        }
        var favsInReg = (window.RealrankusFavorites && typeof window.RealrankusFavorites.getAll === "function")
          ? window.RealrankusFavorites.getAll().filter(function (f) { return f.assetType !== "op" && f.regionKey === regionKey; })
          : [];
        var opts = "<option value=''>단지 선택</option>";
        if (favsInReg.length > 0) {
          opts += "<optgroup label='내 즐겨찾기 단지'>";
          favsInReg.forEach(function (f) {
            opts += "<option value='" + escapeHtml(f.complexCode) + "'" + (selectedCode === f.complexCode ? " selected" : "") + ">" + escapeHtml(f.complexName) + "</option>";
          });
          opts += "</optgroup>";
        }
        opts += "<optgroup label='전체 단지 (" + list.length + ")'>";
        list.forEach(function (c) {
          opts += "<option value='" + escapeHtml(c.code) + "'" + (selectedCode === c.code ? " selected" : "") + ">" + escapeHtml(c.name) + "</option>";
        });
        opts += "</optgroup>";
        homeComplexSel.innerHTML = opts;
      });
    }

    function fillGungu(sidoKey, selectedSub) {
      var renderList = function () {
        var list = getGunguListForSido(sidoKey);
        var opts = "<option value=''>시/군/구 선택</option>";
        list.forEach(function (g) {
          if (!Array.isArray(g) || !g[1]) return;
          opts += "<option value='" + escapeHtml(g[1]) + "'" + (selectedSub === g[1] ? " selected" : "") + ">" + escapeHtml(g[0]) + "</option>";
        });
        gunguEl.innerHTML = opts;
        if (selectedSub) {
          fillHomeComplexes(selectedSub, hr.complexCode);
        } else {
          fillHomeComplexes("", "");
        }
      };
      if (sidoKey && !Array.isArray(window.inSeoul)) {
        gunguEl.innerHTML = "<option value=''>지역 목록 불러오는 중...</option>";
        ensureMenuSelectBoxLoaded().then(renderList);
      } else {
        renderList();
      }
    }

    if (normalizedReg) fillGungu(normalizedReg, hr.sub);
    sidoEl.addEventListener("change", function () { fillGungu(sidoEl.value, ""); persistHomeRegionLive(); });
    gunguEl.addEventListener("change", function () { fillHomeComplexes(gunguEl.value, ""); persistHomeRegionLive(); });
    if (homeComplexSel) homeComplexSel.addEventListener("change", persistHomeRegionLive);

    if (homeEnabledEl && homeComplexBox) {
      homeEnabledEl.addEventListener("change", function () {
        homeComplexBox.classList.toggle("is-disabled", !homeEnabledEl.checked);
        persistHomeRegionLive();
      });
    }
    if (homeComplexEnabledEl && homeComplexSelectWrap) {
      homeComplexEnabledEl.addEventListener("change", function () {
        homeComplexSelectWrap.style.display = homeComplexEnabledEl.checked ? "block" : "none";
        if (homeComplexEnabledEl.checked && gunguEl.value && homeComplexSel.options.length <= 1) {
          fillHomeComplexes(gunguEl.value, hr.complexCode);
        }
        persistHomeRegionLive();
      });
    }

    // 내 예산 조건 숫자 입력 (디바운스 자동 저장 + 예산 보기 중이면 실시간 재필터링)
    ["#rrBudgetMinPrice", "#rrBudgetMaxPrice", "#rrBudgetMinPy", "#rrBudgetMaxPy"].forEach(function (sel) {
      var inp = containerEl.querySelector(sel);
      if (!inp) return;
      var onBudgetEdit = function () {
        var b = readCurrentBudgetFromInputs();
        schedulePrefsSave({ myBudget: b });
        if (currentViewMode === "budget") {
          if (budgetDebounceTimer) clearTimeout(budgetDebounceTimer);
          budgetDebounceTimer = setTimeout(function () {
            if (window.RealrankusPrefs) window.RealrankusPrefs.update({ myBudget: b });
            applyViewModeToMain(true);
          }, 380);
        }
      };
      inp.addEventListener("input", onBudgetEdit);
      inp.addEventListener("change", onBudgetEdit);
    });

    var genLoginBtn = containerEl.querySelector("#rrGeneralLoginBtn");
    if (genLoginBtn) {
      genLoginBtn.onclick = function () { openLoginFromSettings(onCloseHost); };
    }
  }

  /* ========== 비로그인 판별 및 로그인 모달 유도 헬퍼 ========== */
  function isUserLoggedIn() {
    try {
      if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser && firebase.auth().currentUser.uid) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function openLoginFromSettings(onCloseHost) {
    if (typeof onCloseHost === "function") onCloseHost();
    setTimeout(function () {
      if (typeof window.showLogin === "function") {
        try {
          window.showLogin();
          var loginModal = document.getElementById("loginModal");
          if (loginModal && typeof bootstrap !== "undefined" && bootstrap.Modal) {
            bootstrap.Modal.getOrCreateInstance(loginModal).show();
          } else if (typeof window.$ === "function" && window.$("#loginModal").length) {
            window.$("#loginModal").modal("show");
          }
        } catch (_) {}
      }
    }, 180);
  }

  function renderGuestGateInto(containerEl, title, desc, onCloseHost) {
    containerEl.innerHTML =
      "<div class='rr-guest-gate'>" +
      "  <div class='rr-guest-gate-title'>" + escapeHtml(title) + "</div>" +
      "  <div class='rr-guest-gate-desc'>" + escapeHtml(desc) + "</div>" +
      "  <button type='button' id='rrGuestGateLoginBtn' class='rr-guest-gate-btn'>리얼랭커스 로그인</button>" +
      "</div>";
    var btn = containerEl.querySelector("#rrGuestGateLoginBtn");
    if (btn) btn.onclick = function () { openLoginFromSettings(onCloseHost); };
  }

  /* ========== 통합 설정 중앙 모달 (상단 4개 탭: 기본 설정 / 즐겨찾기 관리 / 알람 설정 / 내 활동) ========== */
  function openUnifiedSettingsModal(initialTab) {
    var existing = document.getElementById("rrUnifiedSettingsBackdrop");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

    var activeTab = initialTab || "general";
    if (["general", "favorites", "alerts", "activity"].indexOf(activeTab) === -1) activeTab = "general";

    var backdrop = document.createElement("div");
    backdrop.id = "rrUnifiedSettingsBackdrop";
    backdrop.className = "rr-fav-backdrop rr-center-modal";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");

    backdrop.innerHTML = [
      "<div class='rr-fav-modal'>",
      "  <div class='rr-fav-header'>",
      "    <div class='rr-fav-title-wrap'><h3 class='rr-fav-title'>리얼랭커스 설정</h3></div>",
      "    <button type='button' class='rr-fav-close' aria-label='닫기'>&times;</button>",
      "  </div>",
      "  <div class='rr-unified-tabs' role='tablist'>",
      "    <button type='button' class='rr-unified-tab' data-utab='general'>기본 설정</button>",
      "    <button type='button' class='rr-unified-tab' data-utab='favorites'>즐겨찾기 관리</button>",
      "    <button type='button' class='rr-unified-tab' data-utab='alerts'>알람 설정</button>",
      "    <button type='button' class='rr-unified-tab' data-utab='activity'>내 활동</button>",
      "  </div>",
      "  <div id='rrUnifiedBody' class='rr-fav-body'></div>",
      "</div>"
    ].join("");

    var isClosingUnified = false;
    function closeModal(fromPopState) {
      if (isClosingUnified) return;
      isClosingUnified = true;
      var body = backdrop.querySelector("#rrUnifiedBody");
      if (body && typeof body._rrFlushOnClose === "function") {
        try { body._rrFlushOnClose(); } catch (_) {}
      }
      if (window.RealrankusTooltip) window.RealrankusTooltip.hide();
      backdrop.classList.remove("is-open");
      if (!fromPopState && window.history && window.history.state && window.history.state.rrUnifiedSettingsOpen) {
        try { window.history.back(); } catch (_) {}
      }
      setTimeout(function () { if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop); }, 180);
    }
    backdrop._rrCloseUnified = closeModal;

    function renderActiveTab() {
      var body = backdrop.querySelector("#rrUnifiedBody");
      if (!body) return;
      if (typeof body._rrFlushOnClose === "function") {
        try { body._rrFlushOnClose(); } catch (_) {}
        body._rrFlushOnClose = null;
      }
      if (window.RealrankusTooltip) window.RealrankusTooltip.hide();

      backdrop.querySelectorAll("[data-utab]").forEach(function (btn) {
        btn.classList.toggle("is-active", btn.getAttribute("data-utab") === activeTab);
      });
      body.scrollTop = 0;

      if (activeTab === "general") {
        renderGeneralTabInto(body, closeModal);
      } else if (activeTab === "favorites") {
        if (!isUserLoggedIn()) {
          renderGuestGateInto(
            body,
            "로그인 후 즐겨찾기를 관리할 수 있어요",
            "관심단지를 저장해 두면 이번 달 순위와 실거래 변화를 한눈에 확인하고, 원하는 단지의 알림을 개별 설정할 수 있습니다.",
            closeModal
          );
        } else if (window.RealrankusFavorites && typeof window.RealrankusFavorites.renderInto === "function") {
          window.RealrankusFavorites.renderInto(body, closeModal);
        } else {
          body.innerHTML = "<div class='rr-fav-empty'><div class='rr-fav-empty-title'>즐겨찾기 모듈을 불러오는 중입니다</div></div>";
        }
      } else if (activeTab === "alerts") {
        if (!isUserLoggedIn()) {
          renderGuestGateInto(
            body,
            "로그인 후 알림을 설정할 수 있어요",
            "로그인하면 관심단지 실거래, 랭커스톡 새 답글, 실거래 알림 지정 지역 바로 이동 설정이 계정에 안전하게 연동됩니다.",
            closeModal
          );
        } else if (window.RealrankusNotificationSettings && typeof window.RealrankusNotificationSettings.renderInto === "function") {
          window.RealrankusNotificationSettings.renderInto(body);
        } else {
          body.innerHTML = "<div class='rr-fav-empty'><div class='rr-fav-empty-title'>알람 설정 모듈을 불러오는 중입니다</div></div>";
        }
      } else if (activeTab === "activity") {
        if (!isUserLoggedIn()) {
          renderGuestGateInto(
            body,
            "로그인 후 내 활동을 확인할 수 있어요",
            "최근 본 단지, 내가 작성한 랭커스톡, 최근 검색어를 계정에 동기화해 언제든 다시 찾아볼 수 있습니다.",
            closeModal
          );
        } else {
          renderActivityInto(body, closeModal);
        }
      }
    }

    backdrop.querySelectorAll("[data-utab]").forEach(function (btn) {
      btn.onclick = function () {
        activeTab = btn.getAttribute("data-utab");
        renderActiveTab();
      };
    });

    backdrop.querySelector(".rr-fav-close").onclick = function () { closeModal(false); };
    backdrop.addEventListener("click", function (ev) { if (ev.target === backdrop) closeModal(false); });

    if (window.history && typeof window.history.pushState === "function") {
      try { window.history.pushState({ rrUnifiedSettingsOpen: true }, "", ""); } catch (_) {}
    }

    document.body.appendChild(backdrop);
    renderActiveTab();
    void backdrop.offsetHeight;
    backdrop.classList.add("is-open");
  }

  window.addEventListener("popstate", function () {
    var openUnified = document.getElementById("rrUnifiedSettingsBackdrop");
    if (openUnified && typeof openUnified._rrCloseUnified === "function") {
      openUnified._rrCloseUnified(true);
    }
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Escape") return;
    var openUnified = document.getElementById("rrUnifiedSettingsBackdrop");
    if (openUnified && typeof openUnified._rrCloseUnified === "function") {
      openUnified._rrCloseUnified(false);
    }
  });

  /* ========== P3-2: 즐겨찾기 -> 단지 비교함 연결 브릿지 ========== */
  window.rrAddFavoriteToCompare = function (favItem) {
    if (!favItem || !favItem.complexCode) return;
    try {
      var key = "rr_compare_slots_v2";
      var raw = localStorage.getItem(key);
      var parsed = raw ? JSON.parse(raw) : { slots: [] };
      var slots = Array.isArray(parsed.slots) ? parsed.slots : [];
      if (!slots.some(function (s) { return s && String(s.code) === String(favItem.complexCode); })) {
        if (slots.length >= 5) {
          notifyToast("info", "단지 비교함은 최대 5개까지 담을 수 있어요.");
          return;
        }
        slots.push({
          code: favItem.complexCode,
          name: favItem.complexName,
          gungu: favItem.regionKey,
          sido: favItem.sido
        });
        localStorage.setItem(key, JSON.stringify({ slots: slots, updatedAt: Date.now() }));
      }
      notifyToast("success", "'" + favItem.complexName + "'을 비교함에 담았습니다.");
    } catch (_) {}
  };

  var dataListObserver = null;
  var observerReapplyTimer = null;

  function bindDataListAutoFilterObserver() {
    if (!isMainHomePage() || dataListObserver || typeof MutationObserver === "undefined") return;
    var listEl = document.getElementById("dataList");
    if (!listEl) return;
    dataListObserver = new MutationObserver(function (mutations) {
      if (currentViewMode === "all") return;
      var hasCardMutation = false;
      for (var i = 0; i < mutations.length; i++) {
        var added = mutations[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (n && n.nodeType === 1 && n.classList && n.classList.contains("listBox2") && !n.classList.contains("rr-viewmode-hidden")) {
            hasCardMutation = true;
            break;
          }
        }
        if (hasCardMutation) break;
      }
      if (!hasCardMutation) return;
      if (observerReapplyTimer) clearTimeout(observerReapplyTimer);
      observerReapplyTimer = setTimeout(function () {
        applyViewModeToMain(true);
      }, 40);
    });
    dataListObserver.observe(listEl, { childList: true });
  }

  function consumePendingSearchKeyword() {
    if (!isMainHomePage()) return;
    try {
      var kw = sessionStorage.getItem("rr_pending_search_kw_v1");
      if (!kw) return;
      sessionStorage.removeItem("rr_pending_search_kw_v1");
      setTimeout(function () {
        if (typeof window.showSearchBar === "function") {
          try { window.showSearchBar(document.getElementById("search")); } catch (_) {}
        }
        var inp = document.getElementById("aptSearch") || document.getElementById("searchInput");
        if (inp) {
          inp.value = kw;
          inp.focus();
          inp.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }, 650);
    } catch (_) {}
  }

  function init() {
    injectStyles();
    bindDataListAutoFilterObserver();
    consumePendingSearchKeyword();
    if (window.RealrankusPrefs && typeof window.RealrankusPrefs.onChange === "function") {
      window.RealrankusPrefs.onChange(function (prefs) {
        if (prefs && prefs.homeRegion) {
          try { localStorage.setItem(STORAGE_HOME_REGION, JSON.stringify(prefs.homeRegion)); } catch (_) {}
        }
      });
    }
    // I-1: 즐겨찾기 실시간 추가/해제 시 현재 즐겨찾기만 보기 화면 즉시 반영 (0개 남으면 전체 보기 복귀)
    if (window.RealrankusFavorites && typeof window.RealrankusFavorites.onChange === "function") {
      window.RealrankusFavorites.onChange(function (list) {
        if (currentViewMode !== "fav") return;
        if (!Array.isArray(list) || list.length === 0) {
          currentViewMode = "all";
          applyViewModeToMain(true);
          notifyToast("info", "즐겨찾기 단지가 없어 전체 보기로 전환했어요.");
        } else {
          applyViewModeToMain(true);
        }
      });
    }
    // I-2: 로그아웃 시 즐겨찾기만 보기 모드 자동 해제
    if (typeof firebase !== "undefined" && firebase.auth) {
      try {
        firebase.auth().onAuthStateChanged(function (user) {
          if (!user && currentViewMode === "fav") {
            currentViewMode = "all";
            applyViewModeToMain(true);
          }
        });
      } catch (_) {}
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.RealrankusPersonalization = {
    openUnifiedSettingsModal: openUnifiedSettingsModal,
    openHomeBudgetModal: function () { openUnifiedSettingsModal("general"); },
    openActivityModal: function () { openUnifiedSettingsModal("activity"); },
    recordMyTalk: recordMyTalk,
    applyQuickFilters: applyViewModeToMain,
    updateSortGearIndicator: updateSortGearIndicator,
    shouldShowComplexOnMap: function (code) { return doesComplexPassViewMode(code, null); },
    getViewMode: function () { return currentViewMode; }
  };
})();
