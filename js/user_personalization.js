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

      /* 통합 설정 상단 4탭 바 (레거시 호환) + 2단 통합 설정 레이아웃 (PC 좌측 리스트 + 모바일 4x2 그리드) */
      ".rr-unified-tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 10px 16px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; flex-shrink: 0; }",
      ".rr-unified-tab { border: 1px solid transparent; background: transparent; color: #64748b; font-size: 12.5px; font-weight: 700; padding: 9px 6px; border-radius: 10px; cursor: pointer; text-align: center; white-space: nowrap; transition: all 0.15s ease; }",
      ".rr-unified-tab:hover { color: #0f172a; background: rgba(15,23,42,0.04); }",
      ".rr-unified-tab.is-active { background: #ffffff; border-color: #e43b46; color: #e43b46; box-shadow: 0 2px 6px rgba(228,59,70,0.12); }",

      ".rr-fav-backdrop.rr-center-modal.rr-wide-settings .rr-fav-modal { max-width: 760px; position: relative; }",
      ".rr-unified-shell { flex: 1 1 auto; min-height: 0; display: flex; overflow: hidden; }",
      ".rr-unified-sidebar { width: 172px; flex-shrink: 0; background: #f8fafc; border-right: 1px solid #e2e8f0; padding: 12px 10px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }",
      ".rr-unified-side-label { font-size: 11px; font-weight: 700; color: #94a3b8; padding: 4px 10px 3px; letter-spacing: 0.02em; }",
      ".rr-unified-side-div { height: 1px; background: #e2e8f0; margin: 8px 6px; }",
      ".rr-unified-side-btn { width: 100%; border: 1px solid transparent; background: transparent; color: #475569; font-size: 13px; font-weight: 700; padding: 9px 11px; border-radius: 10px; cursor: pointer; text-align: left; display: flex; align-items: center; justify-content: space-between; gap: 6px; transition: all 0.14s ease; }",
      ".rr-unified-side-btn:hover { background: rgba(15,23,42,0.045); color: #0f172a; }",
      ".rr-unified-side-btn.is-active { background: #ffffff; border-color: #e43b46; color: #e43b46; box-shadow: 0 2px 6px rgba(228,59,70,0.12); }",
      ".rr-unified-cur-dot { width: 6px; height: 6px; border-radius: 50%; background: #e43b46; flex-shrink: 0; }",
      ".rr-unified-main { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; overflow: hidden; }",
      ".rr-unified-subtabs { display: flex; align-items: stretch; gap: 0; padding: 0 12px; background: #ffffff; border-bottom: 1px solid #e2e8f0; flex-shrink: 0; }",
      ".rr-unified-subtab { flex: 1 1 0; min-width: 0; border: none; border-bottom: 2.5px solid transparent; margin-bottom: -1px; background: transparent; color: #64748b; font-size: 13px; font-weight: 600; padding: 11px 6px; border-radius: 0; cursor: pointer; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease; }",
      ".rr-unified-subtab:hover { background: #f8fafc; color: #0f172a; }",
      ".rr-unified-subtab.is-active { background: transparent; border-bottom-color: #e43b46; color: #e43b46; font-weight: 700; }",
      ".rr-unified-mobile-nav { display: none; flex-shrink: 0; background: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 8px 10px; flex-direction: column; gap: 6px; }",
      ".rr-unified-grid-mobile { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; }",
      ".rr-unified-mbtn { border: 1px solid #e2e8f0; background: #ffffff; color: #475569; font-size: 12px; font-weight: 700; padding: 7px 4px; min-height: 33px; border-radius: 8px; cursor: pointer; text-align: center; white-space: nowrap; letter-spacing: -0.02em; transition: all 0.14s ease; }",
      ".rr-unified-mbtn.is-active { background: #e43b46; border-color: #e43b46; color: #ffffff; box-shadow: 0 2px 6px rgba(228,59,70,0.22); }",

      /* 실시간 설정 반영 스피너 오버레이 */
      ".rr-settings-loading { position: absolute; inset: 0; z-index: 40; background: rgba(255, 255, 255, 0.78); backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px); display: none; flex-direction: column; align-items: center; justify-content: center; gap: 10px; border-radius: inherit; }",
      ".rr-settings-loading.is-visible { display: flex; }",
      ".rr-settings-spinner { width: 32px; height: 32px; border-radius: 50%; border: 3px solid #fecdd3; border-top-color: #e43b46; animation: rrSettingsSpin 0.72s linear infinite; }",
      ".rr-settings-loading-txt { font-size: 13px; font-weight: 700; color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0; padding: 6px 14px; border-radius: 999px; box-shadow: 0 4px 14px rgba(15,23,42,0.08); }",
      "@keyframes rrSettingsSpin { to { transform: rotate(360deg); } }",

      /* Offcanvas 헤더 톱니바퀴 버튼 */
      ".rr-offcanvas-gear-btn { display: inline-flex !important; align-items: center !important; justify-content: center !important; width: 32px; height: 32px; margin-left: auto; margin-right: 8px; padding: 0; border: 1px solid rgba(255,255,255,0.24); border-radius: 9px; background: rgba(255,255,255,0.12); color: #ffffff !important; cursor: pointer; flex-shrink: 0; transition: background-color 0.15s ease, transform 0.15s ease; }",
      ".rr-offcanvas-gear-btn:hover { background: rgba(255,255,255,0.24); }",
      ".rr-offcanvas-gear-btn:active { transform: scale(0.92); }",
      "#offcanvasRight .offcanvas-header .btn-close { margin-left: 0 !important; }",

      /* 서브 서비스 상단 헤더 톱니바퀴 버튼 (... 버튼 왼쪽 배치용) */
      ".rr-hdr-gear-btn { display: inline-flex !important; align-items: center !important; justify-content: center !important; width: 34px; height: 34px; padding: 0; border: none; border-radius: 50%; background: transparent; color: #ffffff; cursor: pointer; flex-shrink: 0; transition: opacity 0.14s ease, transform 0.12s ease; vertical-align: middle; }",
      ".rr-hdr-gear-btn:hover { opacity: 0.82; }",
      ".rr-hdr-gear-btn:active { transform: scale(0.9); }",
      ".rr-hdr-gear-btn.is-dark-ink { color: #334155; }",
      ".rr-hdr-gear-btn.is-dark-ink:hover { background: rgba(15,23,42,0.07); opacity: 1; }",
      ".rr-hdr-gear-btn svg { display: block; pointer-events: none; }",

      /* 서비스 설정 내부 보조 컨트롤 */
      ".rr-svc-pill-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }",
      ".rr-svc-pill-grid.cols-2 { grid-template-columns: repeat(2, 1fr); }",
      ".rr-svc-pill-grid.cols-4 { grid-template-columns: repeat(4, 1fr); }",
      ".rr-svc-kw-row { display: flex; gap: 6px; }",
      ".rr-svc-kw-add { flex-shrink: 0; padding: 0 14px; min-height: 38px; border: none; border-radius: 9px; background: #e43b46; color: #ffffff; font-size: 13px; font-weight: 700; cursor: pointer; }",
      ".rr-svc-reset-btn { width: 100%; min-height: 40px; border: 1px solid #fecdd3; border-radius: 10px; background: #fff1f2; color: #be123c; font-size: 13px; font-weight: 700; cursor: pointer; }",
      ".rr-svc-reset-btn:hover { background: #ffe4e6; }",
      ".rr-svc-note { font-size: 11.5px; color: #64748b; line-height: 1.45; word-break: keep-all; }",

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
      "  .rr-unified-sidebar { display: none; }",
      "  .rr-unified-mobile-nav { display: flex; }",
      "  .rr-unified-subtabs { padding: 0 6px; gap: 0; }",
      "  .rr-unified-subtab { font-size: 12px; padding: 10px 4px; letter-spacing: -0.02em; }",
      "  .rr-fav-backdrop.rr-center-modal.rr-wide-settings .rr-fav-modal { max-width: 100%; }",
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

  function renderActivityInto(containerEl, onCloseHost, options) {
    var assetFilter = (options && options.assetFilter) ? String(options.assetFilter) : "all";
    var isOpOnly = assetFilter === "op";
    var subTab = "recent";
    var talksFetchSeq = 0;
    containerEl.innerHTML =
      (!isOpOnly
        ? "<div class='rr-act-subtabs'>" +
          "  <button type='button' class='rr-fav-tab is-active' data-act-tab='recent'>최근 본 단지</button>" +
          "  <button type='button' class='rr-fav-tab' data-act-tab='talks'>내가 쓴 랭커스톡</button>" +
          "  <button type='button' class='rr-fav-tab' data-act-tab='searches'>최근 검색어</button>" +
          "</div>"
        : "") +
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
        var allRecent = Array.isArray(prefs.recentComplexes) ? prefs.recentComplexes : [];
        var list = allRecent.filter(function (c) {
          if (!c) return false;
          if (assetFilter === "op") return c.assetType === "op";
          if (assetFilter === "apt") return c.assetType !== "op";
          return true;
        });
        if (list.length === 0) {
          var emptyT = isOpOnly ? "최근 본 오피스텔이 없어요" : "최근 본 단지가 없어요";
          var emptyD = isOpOnly
            ? "오피스텔 상세 정보를 확인하면 여기에 자동으로 기록됩니다."
            : "단지 상세 정보를 확인하면 여기에 자동으로 기록됩니다.";
          body.innerHTML = "<div class='rr-fav-empty'><div class='rr-fav-empty-title'>" + emptyT + "</div><div class='rr-fav-empty-desc'>" + emptyD + "</div></div>";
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
            var remaining = allRecent.filter(function (c) {
              if (!c) return false;
              if (assetFilter === "op") return c.assetType !== "op";
              if (assetFilter === "apt") return c.assetType === "op";
              return false;
            });
            if (window.RealrankusPrefs && typeof window.RealrankusPrefs.update === "function") {
              window.RealrankusPrefs.update({ recentComplexes: remaining });
            }
            renderSub();
          };
        }
        body.querySelectorAll("[data-act-recent-del]").forEach(function (delBtn) {
          delBtn.onclick = function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            var delIdx = Number(delBtn.getAttribute("data-act-recent-del"));
            var targetItem = list[delIdx];
            var nextList = allRecent.filter(function (x) { return x !== targetItem; });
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
        withSettingsLoading(document.getElementById("rrUnifiedSettingsBackdrop"), function () {
          applyRankWeightsLive(pendingSort, nL, nT, nI, nE);
        });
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
        withSettingsLoading(document.getElementById("rrUnifiedSettingsBackdrop"), function () {
          applyViewModeToMain(false);
        });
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

  /* ========== 9개 서비스 통합 설정 (2-Depth IA) 헬퍼 & 실시간 스피너 ========== */
  var SERVICE_TABS = [
    {
      id: "general",
      label: "기본설정",
      subTabs: [
        { id: "general", label: "일반" },
        { id: "alerts", label: "알람" }
      ]
    },
    {
      id: "apt",
      label: "아파트분석",
      subTabs: [
        { id: "display", label: "시작 및 표시" },
        { id: "favorites", label: "즐겨찾기 관리" },
        { id: "alerts", label: "알람" },
        { id: "activity", label: "내 활동" }
      ]
    },
    {
      id: "price",
      label: "실거래가",
      subTabs: [
        { id: "display", label: "시작 및 표시" },
        { id: "favorites", label: "즐겨찾기 지역" },
        { id: "alerts", label: "알람" }
      ]
    },
    { id: "biz", label: "지역분석", subTabs: [{ id: "display", label: "표시 및 시작" }] },
    { id: "cityclass", label: "급지표", subTabs: [{ id: "display", label: "시작 기준" }] },
    { id: "theme", label: "테마검색", subTabs: [{ id: "display", label: "시작 및 필터" }] },
    {
      id: "news",
      label: "뉴스",
      subTabs: [
        { id: "keywords", label: "관심 키워드" },
        { id: "topic", label: "시작 탭" }
      ]
    },
    {
      id: "priceCal",
      label: "분양가계산",
      subTabs: [
        { id: "criteria", label: "산출 기준" },
        { id: "market", label: "시장 보정" }
      ]
    },
    {
      id: "op",
      label: "오피스텔분석",
      subTabs: [
        { id: "display", label: "시작 및 표시" },
        { id: "favorites", label: "즐겨찾기 관리" },
        { id: "activity", label: "내 활동" }
      ]
    }
  ];

  var PRICE_FILTER_OPTIONS = [
    ["rearrangeAll", "#전체"],
    ["rearrangeHigher", "#상승"],
    ["rearrangeLower", "#하락"],
    ["rearrangeHighest", "#신고가"],
    ["rearrangeLowest", "#신저가"]
  ];

  var THEME_OPTIONS_GROUPS = [
    {
      label: "투자 / 의사결정 큐레이션",
      items: [
        ["budgetRank", "예산별 최고 랭크"],
        ["valueUndervalued", "고랭크 저평가"],
        ["gapRank", "실투자금(갭)별 고랭크"],
        ["jeonseHigh", "전세가율 상위"],
        ["newLarge", "신축 대단지"],
        ["nearHigh", "신고가 / 최고가 근접"]
      ]
    },
    {
      label: "입지 특화",
      items: [
        ["eduTop", "교육 특화 (70점+)"],
        ["transTop", "교통 특화 (85점+)"]
      ]
    },
    {
      label: "실거래가 변동",
      items: [
        ["hPriceRatio", "최고가 대비 변동"],
        ["ratioFrom202107", "'21.7월 대비 변동"]
      ]
    },
    {
      label: "건물 / 공시가 스펙",
      items: [
        ["under100M", "공시가격 1억 이하"],
        ["under200M", "공시가격 2억 이하"],
        ["under5floor", "5층 이하 단지"],
        ["over30year", "30년 이상 단지"],
        ["newApt", "분양권"],
        ["rebuild", "재건축"]
      ]
    }
  ];

  var CITYCLASS_TABS = [
    ["menu_select_price", "#평단가"],
    ["menu_select_balanced", "#균형잡힌"],
    ["menu_select_edu", "#교육우선"],
    ["menu_select_infra", "#인프라우선"],
    ["menu_select_living", "#주거우선"],
    ["menu_select_trans", "#출퇴근 교통"]
  ];

  var NEWS_CATS = [
    ["all", "#전체"],
    ["real_estate", "#부동산, 시세"],
    ["presale", "#청약, 분양, 재건축"],
    ["policy", "#정책, 대출, 세금"],
    ["macro", "#금리, 환율, 거시"],
    ["market", "#증시, 자산시장"],
    ["world", "#세계정세, 금융"]
  ];

  function detectCurrentServiceTab() {
    var p = (location.pathname || "/").toLowerCase();
    if (p.indexOf("/pricecal") === 0) return "priceCal";
    if (p.indexOf("/price") === 0) return "price";
    if (p.indexOf("/biz") === 0) return "biz";
    if (p.indexOf("/cityclass") === 0) return "cityclass";
    if (p.indexOf("/theme") === 0) return "theme";
    if (p.indexOf("/newsinfo") === 0) return "news";
    if (p.indexOf("/op") === 0) return "op";
    if (p === "/" || p === "/index.html" || p.indexOf("/en") === 0) return "apt";
    return "general";
  }

  function getServiceSettings() {
    var localSs = null;
    try {
      var rawLocal = localStorage.getItem("rr_service_settings_v1");
      if (rawLocal) localSs = JSON.parse(rawLocal);
    } catch (_) {}
    var prefs = window.RealrankusPrefs ? window.RealrankusPrefs.get() : {};
    var prefSs = (prefs && prefs.serviceSettings && typeof prefs.serviceSettings === "object") ? prefs.serviceSettings : {};
    var ss = (localSs && typeof localSs === "object" && Object.keys(localSs).length > 0) ? localSs : prefSs;
    var opCfg = Object.assign({ viewMode: "all", regionMode: "last", customReg: "Seoul", customSub: "1168000000_Seoul_Gangnam", sortPreset: "sortDefault", customWeights: { l: 0, t: 0, i: 0, e: 0 } }, ss.op || {});
    opCfg.customWeights = Object.assign({ l: 0, t: 0, i: 0, e: 0 }, opCfg.customWeights || {});
    return {
      price: Object.assign({ regionMode: "korea", customReg: "Seoul", customSub: "1168000000_Seoul_Gangnam", defaultFilter: "rearrangeAll", listStyle: "detail" }, ss.price || {}),
      biz: Object.assign({ palette: "basic", regionMode: "last", customReg: "Korea", customSub: "1000000000_Korea" }, ss.biz || {}),
      cityclass: Object.assign({ defaultTab: "menu_select_price", regionMode: "last", customReg: "Seoul", customSub: "1168000000_Seoul_Gangnam", customSidoLabel: "서울시", customGunguLabel: "강남구" }, ss.cityclass || {}),
      theme: Object.assign({ defaultTheme: "under200M", regionMode: "last", customReg: "Seoul", customSub: "1168000000_Seoul_Gangnam", applyBudget: false }, ss.theme || {}),
      news: Object.assign({ defaultCategory: "all", defaultKeywordOnly: false }, ss.news || {}),
      priceCal: Object.assign({ avgMode: "simple", targetPyeong: 34, targetHouseholds: 500, excludeRecon: true, housingOpt: "Housing_KO_region", cpiOpt: "CPI_KO", depOpt: "DEP_default", regionMode: "last", customReg: "Seoul", customSub: "1168000000_Seoul_Gangnam" }, ss.priceCal || {}),
      op: opCfg
    };
  }

  function patchServiceSettings(serviceKey, partial) {
    var cur = getServiceSettings();
    cur[serviceKey] = Object.assign({}, cur[serviceKey] || {}, partial || {});
    try { localStorage.setItem("rr_service_settings_v1", JSON.stringify(cur)); } catch (_) {}
    if (window.RealrankusPrefs && typeof window.RealrankusPrefs.update === "function") {
      window.RealrankusPrefs.update({ serviceSettings: cur });
    }
    return cur;
  }

  function withSettingsLoading(backdrop, taskFn, message) {
    var overlay = backdrop ? backdrop.querySelector("#rrSettingsLoading") : null;
    var txtEl = overlay ? overlay.querySelector(".rr-settings-loading-txt") : null;
    var startedAt = Date.now();
    if (overlay) {
      if (txtEl) txtEl.textContent = message || "설정 반영 중...";
      overlay.classList.add("is-visible");
    }
    var finish = function () {
      var elapsed = Date.now() - startedAt;
      var remain = Math.max(0, 220 - elapsed);
      setTimeout(function () {
        if (overlay) overlay.classList.remove("is-visible");
      }, remain);
    };
    setTimeout(function () {
      try {
        var ret = typeof taskFn === "function" ? taskFn() : null;
        if (ret && typeof ret.then === "function") {
          ret.then(finish, finish);
        } else {
          finish();
        }
      } catch (err) {
        console.warn("[Settings] live apply error:", err);
        finish();
      }
    }, 35);
  }

  function applyLiveRegionToCurrentService(reg, sub) {
    if (!reg || !sub) return;
    var sidoEl = document.getElementById("sido");
    var gunguEl = document.getElementById("gungu");
    if (!sidoEl || !gunguEl) return;
    var curSvc = detectCurrentServiceTab();
    if (curSvc === "priceCal") {
      sidoEl.value = reg;
      if (typeof window.onSidoChange === "function") {
        try { window.onSidoChange(); } catch (_) {}
      }
      setTimeout(function () {
        gunguEl.value = sub;
        if (typeof window.onGunguChange === "function") {
          try { window.onGunguChange(); } catch (_) {}
        }
      }, 60);
      return;
    }
    if (curSvc === "price" && reg === "Korea") {
      if (typeof window.$ === "function") window.$("#sido").val("Korea").prop("selected", true);
      else sidoEl.value = "Korea";
      if (typeof window.optionChange === "function") {
        try { window.optionChange("1000000000_Korea"); } catch (_) {}
      }
      if (typeof window.updateRegion === "function") {
        setTimeout(function () { try { window.updateRegion(); } catch (_) {} }, 60);
      }
      return;
    }
    if (typeof window.$ === "function") {
      window.$("#sido").val(reg).prop("selected", true);
    } else {
      sidoEl.value = reg;
    }
    if (typeof window.optionChange === "function") {
      try { window.optionChange(sub); } catch (_) {}
    }
    setTimeout(function () {
      if (typeof window.$ === "function") {
        window.$("#gungu").val(sub).prop("selected", true);
      } else {
        gunguEl.value = sub;
      }
      if (typeof window.updateRegion === "function") {
        try { window.updateRegion(); } catch (_) {}
      }
    }, 60);
  }

  function applyThemeBudgetFilterLive() {
    if (detectCurrentServiceTab() !== "theme") return;
    var ss = getServiceSettings();
    var apply = Boolean(ss.theme && ss.theme.applyBudget);
    var listEl = document.getElementById("themeDataList");
    if (!listEl) return;
    var cards = listEl.querySelectorAll(".listBox2, .theme-card, [data-complex-code]");
    if (!apply) {
      cards.forEach(function (el) { el.style.display = ""; });
      var oldBanner = listEl.querySelector("#rrThemeBudgetNotice");
      if (oldBanner && oldBanner.parentNode) oldBanner.parentNode.removeChild(oldBanner);
      return;
    }
    var prefs = window.RealrankusPrefs ? window.RealrankusPrefs.get() : {};
    var b = (prefs && prefs.myBudget) ? prefs.myBudget : { minPriceEok: 0, maxPriceEok: 20, minPy: 15, maxPy: 45 };
    var minP = Number(b.minPriceEok) || 0;
    var maxP = Number(b.maxPriceEok) || 999;
    var minPy = Number(b.minPy) || 0;
    var maxPy = Number(b.maxPy) || 999;
    var shown = 0;
    var total = 0;
    cards.forEach(function (el) {
      total++;
      var txt = el.textContent || "";
      var priceMatch = txt.match(/(\d+(?:\.\d+)?)\s*억/);
      var pyMatch = txt.match(/(\d+(?:\.\d+)?)\s*평/);
      var ok = true;
      if (priceMatch) {
        var pVal = parseFloat(priceMatch[1]);
        if (!isNaN(pVal) && (pVal < minP || pVal > maxP)) ok = false;
      }
      if (ok && pyMatch) {
        var pyVal = parseFloat(pyMatch[1]);
        if (!isNaN(pyVal) && (pyVal < minPy || pyVal > maxPy)) ok = false;
      }
      el.style.display = ok ? "" : "none";
      if (ok) shown++;
    });
    var notice = listEl.querySelector("#rrThemeBudgetNotice");
    if (!notice) {
      notice = document.createElement("div");
      notice.id = "rrThemeBudgetNotice";
      notice.style.cssText = "margin:8px 0;padding:9px 12px;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:12.5px;font-weight:700;display:flex;align-items:center;justify-content:space-between;";
      listEl.insertBefore(notice, listEl.firstChild);
    }
    notice.innerHTML = "<span>내 예산 조건(" + minP + "~" + maxP + "억, " + minPy + "~" + maxPy + "평) 적용 중 (" + shown + "/" + total + "개)</span>" +
      "<button type='button' style='border:none;background:#e43b46;color:#fff;font-size:11.5px;font-weight:700;padding:4px 9px;border-radius:7px;cursor:pointer;'>해제</button>";
    var offBtn = notice.querySelector("button");
    if (offBtn) {
      offBtn.onclick = function () {
        patchServiceSettings("theme", { applyBudget: false });
        applyThemeBudgetFilterLive();
      };
    }
  }

  function applyOpViewModeLive() {
    if (detectCurrentServiceTab() !== "op") return;
    var ss = getServiceSettings();
    var mode = (ss.op && ss.op.viewMode) || "all";
    var listEl = document.getElementById("dataList");
    if (!listEl) return;
    var cards = listEl.querySelectorAll(".listBox2");
    if (mode !== "fav") {
      cards.forEach(function (el) { el.style.display = ""; });
      var oldBanner = listEl.querySelector("#rrOpFavNotice");
      if (oldBanner && oldBanner.parentNode) oldBanner.parentNode.removeChild(oldBanner);
      return;
    }
    var shown = 0;
    cards.forEach(function (el) {
      var idStr = String(el.id || "");
      var code = idStr.indexOf("aptSelect_") === 0 ? idStr.slice(10) : (el.getAttribute("data-code") || "");
      var isFav = window.RealrankusFavorites && typeof window.RealrankusFavorites.isFavorite === "function" && window.RealrankusFavorites.isFavorite(code);
      el.style.display = isFav ? "" : "none";
      if (isFav) shown++;
    });
    var notice = listEl.querySelector("#rrOpFavNotice");
    if (!notice) {
      notice = document.createElement("div");
      notice.id = "rrOpFavNotice";
      notice.style.cssText = "margin:8px 0;padding:9px 12px;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:12.5px;font-weight:700;display:flex;align-items:center;justify-content:space-between;";
      listEl.insertBefore(notice, listEl.firstChild);
    }
    notice.innerHTML = "<span>즐겨찾기 오피스텔만 보기 중 (" + shown + "개)</span>" +
      "<button type='button' style='border:none;background:#e43b46;color:#fff;font-size:11.5px;font-weight:700;padding:4px 9px;border-radius:7px;cursor:pointer;'>전체 보기</button>";
    var offBtn = notice.querySelector("button");
    if (offBtn) {
      offBtn.onclick = function () {
        patchServiceSettings("op", { viewMode: "all" });
        applyOpViewModeLive();
      };
    }
  }

  function renderRegionModeControl(containerEl, prefix, cfg, allowKorea, onChanged) {
    var mode = cfg.regionMode || "last";
    var customReg = normalizeSidoKey(cfg.customReg) || "Seoul";
    var customSub = cfg.customSub || "";
    var sidoOpts = "<option value=''>시/도 선택</option>" + SIDO_LIST.map(function (s) {
      return "<option value='" + escapeHtml(s[0]) + "'" + (customReg === s[0] ? " selected" : "") + ">" + escapeHtml(s[1]) + "</option>";
    }).join("");
    var modes = [
      ["last", "마지막 본 지역"],
      ["home", "기본설정 지역"]
    ];
    if (allowKorea) modes.push(["korea", "전국"]);
    modes.push(["custom", "직접 지정"]);

    var wrap = document.createElement("div");
    wrap.className = "rr-pers-form-group";
    wrap.innerHTML =
      "<div class='rr-pers-form-head'><div class='rr-pers-form-title'>기본 시작 지역</div></div>" +
      "<div class='rr-svc-pill-grid" + (modes.length === 4 ? " cols-2" : "") + "'>" +
      modes.map(function (m) {
        return "<label class='rr-radio-card" + (mode === m[0] ? " is-checked" : "") + "'><input type='radio' name='" + prefix + "_regmode' value='" + m[0] + "'" + (mode === m[0] ? " checked" : "") + "><span>" + m[1] + "</span></label>";
      }).join("") +
      "</div>" +
      "<div class='rr-pers-grid-2' id='" + prefix + "_custom_wrap' style='display:" + (mode === "custom" ? "grid" : "none") + ";margin-top:4px;'>" +
      "  <div class='rr-pers-field'><label>시/도</label><select id='" + prefix + "_sido' class='rr-pers-select'>" + sidoOpts + "</select></div>" +
      "  <div class='rr-pers-field'><label>시/군/구</label><select id='" + prefix + "_gungu' class='rr-pers-select'><option value=''>시/군/구 선택</option></select></div>" +
      "</div>";
    containerEl.appendChild(wrap);

    var customWrap = wrap.querySelector("#" + prefix + "_custom_wrap");
    var sidoSel = wrap.querySelector("#" + prefix + "_sido");
    var gunguSel = wrap.querySelector("#" + prefix + "_gungu");

    function fillGungu(sKey, selSub) {
      var render = function () {
        var list = getGunguListForSido(sKey);
        gunguSel.innerHTML = "<option value=''>시/군/구 선택</option>" + list.map(function (g) {
          return "<option value='" + escapeHtml(g[1]) + "'" + (selSub === g[1] ? " selected" : "") + ">" + escapeHtml(g[0]) + "</option>";
        }).join("");
      };
      if (sKey && !Array.isArray(window.inSeoul)) {
        ensureMenuSelectBoxLoaded().then(render);
      } else {
        render();
      }
    }
    if (customReg) fillGungu(customReg, customSub);

    wrap.querySelectorAll("input[name='" + prefix + "_regmode']").forEach(function (inp) {
      inp.addEventListener("change", function () {
        wrap.querySelectorAll(".rr-radio-card").forEach(function (c) { c.classList.remove("is-checked"); });
        inp.closest(".rr-radio-card").classList.add("is-checked");
        var nextMode = inp.value;
        customWrap.style.display = nextMode === "custom" ? "grid" : "none";
        onChanged({ regionMode: nextMode, customReg: sidoSel.value || customReg, customSub: gunguSel.value || customSub });
      });
    });
    sidoSel.addEventListener("change", function () {
      fillGungu(sidoSel.value, "");
      onChanged({ regionMode: "custom", customReg: sidoSel.value, customSub: "" });
    });
    gunguSel.addEventListener("change", function () {
      onChanged({ regionMode: "custom", customReg: sidoSel.value, customSub: gunguSel.value });
    });
  }

  function renderBasicSettingsInto(containerEl, backdrop, onCloseHost) {
    var prefs = window.RealrankusPrefs ? window.RealrankusPrefs.get() : {};
    var hr = (prefs && prefs.homeRegion) ? prefs.homeRegion : {};
    var b = (prefs && prefs.myBudget) ? prefs.myBudget : { enabled: false, minPriceEok: 0, maxPriceEok: 20, minPy: 15, maxPy: 45 };
    var normalizedReg = normalizeSidoKey(hr.reg);
    var curLang = (localStorage.getItem("selectedLanguage") === "en" || (location.pathname || "").toLowerCase().indexOf("/en") === 0) ? "en" : "ko";

    var sidoOpts = "<option value=''>시/도 선택</option>" + SIDO_LIST.map(function (s) {
      return "<option value='" + escapeHtml(s[0]) + "'" + (normalizedReg === s[0] ? " selected" : "") + ">" + escapeHtml(s[1]) + "</option>";
    }).join("");

    var loggedIn = isUserLoggedIn();
    containerEl.innerHTML = [
      (!loggedIn
        ? "<div class='rr-guest-banner'><div class='rr-guest-banner-text'>비로그인 상태에서는 이 브라우저에만 저장됩니다. 로그인하면 PC와 모바일 앱에서 자동 동기화됩니다.</div><button type='button' id='rrBasicLoginBtn' class='rr-guest-banner-btn'>로그인</button></div>"
        : ""),
      "<div class='rr-pers-form-group'>",
      "  <div class='rr-pers-form-head'>",
      "    <div class='rr-pers-form-title'>내 기본 시작 지역 사용" + tipHtml("내 기본 시작 지역", "전 서비스의 기본 시작 지역으로 활용되며, 아파트분석 접속 시 지정한 지역으로 바로 시작합니다.") + "</div>",
      "    <label class='rr-fav-mini-switch'><input type='checkbox' id='rrBasicHomeEnabled'" + (hr.enabled ? " checked" : "") + "><span class='rr-fav-mini-slider'></span></label>",
      "  </div>",
      "  <div class='rr-pers-grid-2'>",
      "    <div class='rr-pers-field'><label>시/도</label><select id='rrBasicHomeSido' class='rr-pers-select'>" + sidoOpts + "</select></div>",
      "    <div class='rr-pers-field'><label>시/군/구</label><select id='rrBasicHomeGungu' class='rr-pers-select'><option value=''>시/군/구 선택</option></select></div>",
      "  </div>",
      "</div>",
      "<div class='rr-pers-form-group'>",
      "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>내 예산 조건" + tipHtml("내 예산 조건", "아파트분석 '내 예산 단지 보기'와 테마검색 '내 예산 조건 적용'에 실시간으로 연동됩니다.") + "</div></div>",
      "  <div class='rr-pers-grid-2'>",
      "    <div class='rr-pers-field'><label>최소 매매가 (억)</label><input type='number' step='0.5' min='0' id='rrBasicMinPrice' class='rr-pers-input' value='" + escapeHtml(b.minPriceEok != null ? b.minPriceEok : 0) + "'></div>",
      "    <div class='rr-pers-field'><label>최대 매매가 (억)</label><input type='number' step='0.5' min='0' id='rrBasicMaxPrice' class='rr-pers-input' value='" + escapeHtml(b.maxPriceEok != null ? b.maxPriceEok : 20) + "'></div>",
      "    <div class='rr-pers-field'><label>최소 평형 (평)</label><input type='number' step='1' min='5' id='rrBasicMinPy' class='rr-pers-input' value='" + escapeHtml(b.minPy != null ? b.minPy : 15) + "'></div>",
      "    <div class='rr-pers-field'><label>최대 평형 (평)</label><input type='number' step='1' min='5' id='rrBasicMaxPy' class='rr-pers-input' value='" + escapeHtml(b.maxPy != null ? b.maxPy : 45) + "'></div>",
      "  </div>",
      "</div>",
      "<div class='rr-pers-form-group'>",
      "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>표시 언어</div></div>",
      "  <div class='rr-svc-pill-grid cols-2'>",
      "    <label class='rr-radio-card" + (curLang === "ko" ? " is-checked" : "") + "'><input type='radio' name='rrBasicLang' value='ko'" + (curLang === "ko" ? " checked" : "") + "><span>한국어</span></label>",
      "    <label class='rr-radio-card" + (curLang === "en" ? " is-checked" : "") + "'><input type='radio' name='rrBasicLang' value='en'" + (curLang === "en" ? " checked" : "") + "><span>English</span></label>",
      "  </div>",
      "</div>",
      "<div class='rr-pers-form-group'>",
      "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>설정 초기화</div></div>",
      "  <div class='rr-svc-note'>저장된 서비스별 설정, 보기 모드, 내 예산 조건을 기본값으로 되돌립니다. (즐겨찾기 단지는 유지됩니다)</div>",
      "  <button type='button' id='rrResetAllSettingsBtn' class='rr-svc-reset-btn'>전체 설정 기본값으로 초기화</button>",
      "</div>"
    ].join("");

    var loginBtn = containerEl.querySelector("#rrBasicLoginBtn");
    if (loginBtn) loginBtn.onclick = function () { openLoginFromSettings(onCloseHost); };

    var homeEn = containerEl.querySelector("#rrBasicHomeEnabled");
    var sidoEl = containerEl.querySelector("#rrBasicHomeSido");
    var gunguEl = containerEl.querySelector("#rrBasicHomeGungu");

    function saveHome() {
      var curPrefs = window.RealrankusPrefs ? window.RealrankusPrefs.get() : {};
      var curHr = (curPrefs && curPrefs.homeRegion) ? curPrefs.homeRegion : {};
      var sText = sidoEl.options[sidoEl.selectedIndex] ? sidoEl.options[sidoEl.selectedIndex].text : "";
      var gText = gunguEl.options[gunguEl.selectedIndex] ? gunguEl.options[gunguEl.selectedIndex].text : "";
      var nextHr = Object.assign({}, curHr, {
        enabled: Boolean(homeEn.checked),
        reg: sidoEl.value || "",
        sub: gunguEl.value || "",
        label: [sText, gText].filter(function (x) { return x && x.indexOf("선택") === -1; }).join(" ")
      });
      try { localStorage.setItem(STORAGE_HOME_REGION, JSON.stringify(nextHr)); } catch (_) {}
      if (window.RealrankusPrefs) window.RealrankusPrefs.update({ homeRegion: nextHr });
    }

    function fillGungu(sKey, selSub) {
      var render = function () {
        var list = getGunguListForSido(sKey);
        gunguEl.innerHTML = "<option value=''>시/군/구 선택</option>" + list.map(function (g) {
          return "<option value='" + escapeHtml(g[1]) + "'" + (selSub === g[1] ? " selected" : "") + ">" + escapeHtml(g[0]) + "</option>";
        }).join("");
      };
      if (sKey && !Array.isArray(window.inSeoul)) ensureMenuSelectBoxLoaded().then(render);
      else render();
    }
    if (normalizedReg) fillGungu(normalizedReg, hr.sub);
    homeEn.addEventListener("change", saveHome);
    sidoEl.addEventListener("change", function () { fillGungu(sidoEl.value, ""); saveHome(); });
    gunguEl.addEventListener("change", saveHome);

    var bTimer = null;
    ["#rrBasicMinPrice", "#rrBasicMaxPrice", "#rrBasicMinPy", "#rrBasicMaxPy"].forEach(function (sel) {
      var inp = containerEl.querySelector(sel);
      if (!inp) return;
      var onEdit = function () {
        var nextB = {
          enabled: true,
          minPriceEok: Math.max(0, Number(containerEl.querySelector("#rrBasicMinPrice").value) || 0),
          maxPriceEok: Math.max(0, Number(containerEl.querySelector("#rrBasicMaxPrice").value) || 0),
          minPy: Math.max(1, Number(containerEl.querySelector("#rrBasicMinPy").value) || 1),
          maxPy: Math.max(1, Number(containerEl.querySelector("#rrBasicMaxPy").value) || 99)
        };
        if (bTimer) clearTimeout(bTimer);
        bTimer = setTimeout(function () {
          if (window.RealrankusPrefs) window.RealrankusPrefs.update({ myBudget: nextB });
          var curSvc = detectCurrentServiceTab();
          if (curSvc === "apt" && currentViewMode === "budget") {
            withSettingsLoading(backdrop, function () { applyViewModeToMain(true); });
          } else if (curSvc === "theme" && getServiceSettings().theme.applyBudget) {
            withSettingsLoading(backdrop, function () { applyThemeBudgetFilterLive(); });
          }
        }, 320);
      };
      inp.addEventListener("input", onEdit);
      inp.addEventListener("change", onEdit);
    });

    containerEl.querySelectorAll("input[name='rrBasicLang']").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var lang = inp.value;
        withSettingsLoading(backdrop, function () {
          try { localStorage.setItem("selectedLanguage", lang); } catch (_) {}
          if (lang === "en" && (location.pathname === "/" || location.pathname === "/index.html")) {
            window.location.href = "/en/index.html";
          } else if (lang === "ko" && (location.pathname || "").toLowerCase().indexOf("/en") === 0) {
            window.location.href = "/index.html";
          } else {
            notifyToast("info", lang === "en" ? "Language set to English." : "표시 언어가 한국어로 설정되었습니다.");
          }
        }, "언어 설정 반영 중...");
      });
    });

    var resetBtn = containerEl.querySelector("#rrResetAllSettingsBtn");
    if (resetBtn) {
      resetBtn.onclick = function () {
        withSettingsLoading(backdrop, function () {
          currentViewMode = "all";
          try {
            localStorage.removeItem("rr_service_settings_v1");
            localStorage.removeItem(STORAGE_HOME_REGION);
          } catch (_) {}
          if (window.RealrankusPrefs) {
            window.RealrankusPrefs.update({
              homeRegion: { enabled: false, reg: "", sub: "", label: "", complexEnabled: false, complexCode: "", complexName: "" },
              myBudget: { enabled: false, minPriceEok: 0, maxPriceEok: 20, minPy: 15, maxPy: 45 },
              serviceSettings: {}
            });
          }
          if (isMainHomePage()) applyViewModeToMain(true);
          if (detectCurrentServiceTab() === "theme") applyThemeBudgetFilterLive();
          if (detectCurrentServiceTab() === "op") applyOpViewModeLive();
          if (detectCurrentServiceTab() === "biz" && typeof window.bizSetPalette === "function") window.bizSetPalette("basic");
          notifyToast("success", "전체 설정이 기본값으로 초기화되었습니다.");
          renderBasicSettingsInto(containerEl, backdrop, onCloseHost);
        }, "설정 초기화 중...");
      };
    }
  }

  function renderBizSettingsInto(containerEl, backdrop) {
    var cfg = getServiceSettings().biz;
    var palettes = [
      ["basic", "기본 (신호등)"],
      ["soft", "소프트"],
      ["editorial", "틸 / 코랄"]
    ];
    containerEl.innerHTML =
      "<div class='rr-pers-form-group'>" +
      "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>지도 컬러 테마</div></div>" +
      "  <div class='rr-svc-pill-grid'>" +
      palettes.map(function (p) {
        return "<label class='rr-radio-card" + (cfg.palette === p[0] ? " is-checked" : "") + "'><input type='radio' name='rrBizPal' value='" + p[0] + "'" + (cfg.palette === p[0] ? " checked" : "") + "><span>" + p[1] + "</span></label>";
      }).join("") +
      "  </div>" +
      "</div>";

    containerEl.querySelectorAll("input[name='rrBizPal']").forEach(function (inp) {
      inp.addEventListener("change", function () {
        containerEl.querySelectorAll("input[name='rrBizPal']").forEach(function (x) { x.closest(".rr-radio-card").classList.remove("is-checked"); });
        inp.closest(".rr-radio-card").classList.add("is-checked");
        var pal = inp.value;
        withSettingsLoading(backdrop, function () {
          patchServiceSettings("biz", { palette: pal });
          if (detectCurrentServiceTab() === "biz" && typeof window.bizSetPalette === "function") {
            window.bizSetPalette(pal);
          }
        });
      });
    });

    renderRegionModeControl(containerEl, "rrBiz", cfg, true, function (next) {
      withSettingsLoading(backdrop, function () {
        patchServiceSettings("biz", next);
        if (detectCurrentServiceTab() === "biz") {
          if (next.regionMode === "korea") applyLiveRegionToCurrentService("Korea", "1000000000_Korea");
          else if (next.regionMode === "custom" && next.customReg && next.customSub) applyLiveRegionToCurrentService(next.customReg, next.customSub);
          else if (next.regionMode === "home") {
            var hr = (window.RealrankusPrefs ? window.RealrankusPrefs.get().homeRegion : null) || {};
            if (hr.reg && hr.sub) applyLiveRegionToCurrentService(hr.reg, hr.sub);
          }
        }
      });
    });
  }

  function resolveRegionLabels(sidoKey, subKey) {
    var sidoLabel = "";
    for (var i = 0; i < SIDO_LIST.length; i++) {
      if (SIDO_LIST[i][0] === sidoKey) { sidoLabel = SIDO_LIST[i][1]; break; }
    }
    var gunguLabel = "";
    var list = getGunguListForSido(sidoKey);
    for (var j = 0; j < list.length; j++) {
      if (Array.isArray(list[j]) && list[j][1] === subKey) { gunguLabel = list[j][0]; break; }
    }
    return { sidoLabel: sidoLabel, gunguLabel: gunguLabel };
  }

  function renderCityClassSettingsInto(containerEl, backdrop) {
    var cfg = getServiceSettings().cityclass;
    containerEl.innerHTML =
      "<div class='rr-pers-form-group'>" +
      "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>기본 급지 기준 탭</div></div>" +
      "  <div class='rr-svc-note'>급지표 진입 시 기본으로 선택될 급지 산출 기준입니다. 급지표 화면에서는 즉시 전환됩니다.</div>" +
      "  <div class='rr-svc-pill-grid'>" +
      CITYCLASS_TABS.map(function (t) {
        return "<label class='rr-radio-card" + (cfg.defaultTab === t[0] ? " is-checked" : "") + "'><input type='radio' name='rrCcTab' value='" + t[0] + "'" + (cfg.defaultTab === t[0] ? " checked" : "") + "><span>" + t[1] + "</span></label>";
      }).join("") +
      "  </div>" +
      "</div>";

    containerEl.querySelectorAll("input[name='rrCcTab']").forEach(function (inp) {
      inp.addEventListener("change", function () {
        containerEl.querySelectorAll("input[name='rrCcTab']").forEach(function (x) { x.closest(".rr-radio-card").classList.remove("is-checked"); });
        inp.closest(".rr-radio-card").classList.add("is-checked");
        var tabId = inp.value;
        withSettingsLoading(backdrop, function () {
          patchServiceSettings("cityclass", { defaultTab: tabId });
          if (detectCurrentServiceTab() === "cityclass") {
            var radioEl = document.getElementById(tabId);
            if (radioEl) {
              radioEl.checked = true;
              if (typeof window.change_menu === "function") window.change_menu(radioEl);
            }
          }
        });
      });
    });

    renderRegionModeControl(containerEl, "rrCc", cfg, false, function (next) {
      var lbls = resolveRegionLabels(next.customReg, next.customSub);
      var payload = Object.assign({}, next, {
        customSidoLabel: lbls.sidoLabel,
        customGunguLabel: lbls.gunguLabel
      });
      withSettingsLoading(backdrop, function () {
        patchServiceSettings("cityclass", payload);
        if (detectCurrentServiceTab() === "cityclass" && typeof window.ccMoveToRegion === "function") {
          if (payload.regionMode === "custom" && (payload.customSidoLabel || payload.customGunguLabel)) {
            window.ccMoveToRegion(payload.customSidoLabel, payload.customGunguLabel);
          } else if (payload.regionMode === "home") {
            var hr = (window.RealrankusPrefs ? window.RealrankusPrefs.get().homeRegion : null) || {};
            if (hr.label) {
              var parts = String(hr.label).trim().split(/\s+/);
              window.ccMoveToRegion(parts[0] || "", parts.slice(1).join(" "));
            }
          }
        }
      });
    });
  }

  function renderThemeSettingsInto(containerEl, backdrop) {
    var cfg = getServiceSettings().theme;
    var optHtml = THEME_OPTIONS_GROUPS.map(function (grp) {
      return "<optgroup label='" + escapeHtml(grp.label) + "'>" + grp.items.map(function (it) {
        return "<option value='" + escapeHtml(it[0]) + "'" + (cfg.defaultTheme === it[0] ? " selected" : "") + ">" + escapeHtml(it[1]) + "</option>";
      }).join("") + "</optgroup>";
    }).join("");

    containerEl.innerHTML =
      "<div class='rr-pers-form-group'>" +
      "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>기본 시작 테마</div></div>" +
      "  <select id='rrThemeDefaultSel' class='rr-pers-select'>" + optHtml + "</select>" +
      "</div>" +
      "<div class='rr-pers-form-group'>" +
      "  <div class='rr-pers-form-head'>" +
      "    <div class='rr-pers-form-title'>내 예산 조건 자동 적용</div>" +
      "    <label class='rr-fav-mini-switch'><input type='checkbox' id='rrThemeApplyBudget'" + (cfg.applyBudget ? " checked" : "") + "><span class='rr-fav-mini-slider'></span></label>" +
      "  </div>" +
      "  <div class='rr-svc-note'>기본설정에서 지정한 매매가 및 희망 평형 범위에 맞는 테마 단지만 필터링해 표시합니다.</div>" +
      "</div>";

    var themeSel = containerEl.querySelector("#rrThemeDefaultSel");
    themeSel.addEventListener("change", function () {
      var val = themeSel.value;
      withSettingsLoading(backdrop, function () {
        patchServiceSettings("theme", { defaultTheme: val });
        try { localStorage.setItem("lastTheme", val); } catch (_) {}
        if (detectCurrentServiceTab() === "theme") {
          if (typeof window.selectThemeFromPicker === "function") {
            window.selectThemeFromPicker(val);
          } else {
            var el = document.getElementById("theme");
            if (el) el.value = val;
            if (typeof window.updateTheme === "function") window.updateTheme();
          }
        }
      });
    });

    var budgetChk = containerEl.querySelector("#rrThemeApplyBudget");
    budgetChk.addEventListener("change", function () {
      var on = Boolean(budgetChk.checked);
      withSettingsLoading(backdrop, function () {
        patchServiceSettings("theme", { applyBudget: on });
        applyThemeBudgetFilterLive();
      });
    });

    renderRegionModeControl(containerEl, "rrTheme", cfg, false, function (next) {
      withSettingsLoading(backdrop, function () {
        patchServiceSettings("theme", next);
        if (detectCurrentServiceTab() === "theme") {
          if (next.regionMode === "custom" && next.customReg && next.customSub) applyLiveRegionToCurrentService(next.customReg, next.customSub);
          else if (next.regionMode === "home") {
            var hr = (window.RealrankusPrefs ? window.RealrankusPrefs.get().homeRegion : null) || {};
            if (hr.reg && hr.sub) applyLiveRegionToCurrentService(hr.reg, hr.sub);
          }
        }
      });
    });
  }

  function renderPriceSettingsInto(containerEl, backdrop, subTab, onCloseHost) {
    var activeSub = subTab || "display";
    var isPrice = detectCurrentServiceTab() === "price";
    var cfg = getServiceSettings().price;

    if (activeSub === "alerts") {
      if (!isUserLoggedIn()) {
        renderGuestGateInto(
          containerEl,
          "로그인 후 실거래가 알림을 설정할 수 있어요",
          "로그인하면 실거래가 업데이트 알림과 지정 지역 바로 이동 설정이 계정에 안전하게 연동됩니다.",
          onCloseHost
        );
      } else if (window.RealrankusNotificationSettings && typeof window.RealrankusNotificationSettings.renderInto === "function") {
        window.RealrankusNotificationSettings.renderInto(containerEl, { scope: "price" });
      } else {
        containerEl.innerHTML = "<div class='rr-fav-empty'><div class='rr-fav-empty-title'>알람 설정 모듈을 불러오는 중입니다</div></div>";
      }
      return;
    }

    if (activeSub === "favorites") {
      function readPriceFavs() {
        var list = [];
        if (window.RealrankusPrefs && typeof window.RealrankusPrefs.get === "function") {
          var p = window.RealrankusPrefs.get();
          if (p && Array.isArray(p.priceFav) && p.priceFav.length > 0) list = p.priceFav.slice();
        }
        if (list.length === 0) {
          try {
            var raw = JSON.parse(localStorage.getItem("priceFav") || "[]");
            if (Array.isArray(raw)) list = raw.slice();
          } catch (_) {}
        }
        return list.slice(0, 5);
      }

      function savePriceFavs(nextList) {
        var trimmed = (nextList || []).slice(0, 5);
        try { localStorage.setItem("priceFav", JSON.stringify(trimmed)); } catch (_) {}
        if (isPrice) {
          try { window.price_fav = trimmed.slice(); } catch (_) {}
        }
        if (window.RealrankusPrefs && typeof window.RealrankusPrefs.update === "function") {
          window.RealrankusPrefs.update({ priceFav: trimmed });
        }
      }

      function drawPriceFavs() {
        var favs = readPriceFavs();
        var sidoOpts = "<option value=''>시/도 선택</option>" + SIDO_LIST.map(function (s) {
          return "<option value='" + escapeHtml(s[0]) + "'>" + escapeHtml(s[1]) + "</option>";
        }).join("");

        containerEl.innerHTML =
          "<div class='rr-pers-form-group'>" +
          "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>실거래가 관심 지역 (" + favs.length + " / 5)</div></div>" +
          "  <div class='rr-svc-note'>등록한 지역은 실거래가 상단 즐겨찾기 버튼과 알림 지정 지역 선택에서 바로 사용할 수 있습니다.</div>" +
          (favs.length > 0
            ? "<div style='display:flex;flex-direction:column;gap:8px;margin-top:4px;'>" + favs.map(function (entry, idx) {
                var lbl = String(entry[2] || entry[1] || "");
                return "<div class='rr-act-item has-del' data-pfav-go='" + idx + "'>" +
                  "<div class='rr-act-item-main'><div class='rr-act-title'>" + escapeHtml(lbl) + "</div></div>" +
                  "<button type='button' class='rr-act-del-btn' data-pfav-del='" + idx + "' aria-label='삭제' title='삭제'>&times;</button>" +
                  "</div>";
              }).join("") + "</div>"
            : "<div class='rr-fav-empty' style='padding:20px 12px;'><div class='rr-fav-empty-title'>등록된 관심 지역이 없어요</div><div class='rr-fav-empty-desc'>아래에서 시/도 또는 시/군/구를 선택해 최대 5개까지 추가할 수 있습니다.</div></div>") +
          "</div>" +
          "<div class='rr-pers-form-group'>" +
          "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>관심 지역 추가</div></div>" +
          "  <div class='rr-pers-grid-2'>" +
          "    <div class='rr-pers-field'><label>시/도</label><select id='rrPfavAddSido' class='rr-pers-select'>" + sidoOpts + "</select></div>" +
          "    <div class='rr-pers-field'><label>시/군/구</label><select id='rrPfavAddGungu' class='rr-pers-select'><option value=''>시/도 전체</option></select></div>" +
          "  </div>" +
          "  <button type='button' id='rrPfavAddBtn' class='rr-svc-kw-add' style='width:100%;'>관심 지역에 추가</button>" +
          "</div>";

        var addSido = containerEl.querySelector("#rrPfavAddSido");
        var addGungu = containerEl.querySelector("#rrPfavAddGungu");
        var addBtn = containerEl.querySelector("#rrPfavAddBtn");

        addSido.addEventListener("change", function () {
          var sKey = addSido.value;
          var renderG = function () {
            var list = getGunguListForSido(sKey);
            addGungu.innerHTML = "<option value=''>시/도 전체</option>" + list.map(function (g) {
              return "<option value='" + escapeHtml(g[1]) + "'>" + escapeHtml(g[0]) + "</option>";
            }).join("");
          };
          if (sKey && !Array.isArray(window.inSeoul)) ensureMenuSelectBoxLoaded().then(renderG);
          else renderG();
        });

        addBtn.onclick = function () {
          var curFavs = readPriceFavs();
          if (curFavs.length >= 5) {
            notifyToast("info", "실거래가 관심 지역은 최대 5개까지 등록할 수 있어요.");
            return;
          }
          var sKey = addSido.value;
          if (!sKey) {
            notifyToast("info", "시/도를 먼저 선택해 주세요.");
            return;
          }
          var sText = addSido.options[addSido.selectedIndex] ? addSido.options[addSido.selectedIndex].text : sKey;
          var gVal = addGungu.value;
          var newEntry;
          if (!gVal) {
            var sidoCodeMap = {
              Seoul: "1100000000_Seoul", Gyeonggi: "4100000000_Gyeonggi", Incheon: "2800000000_Incheon",
              Busan: "2600000000_Busan", Daegu: "2700000000_Daegu", Daejeon: "3000000000_Daejeon",
              Ulsan: "3100000000_Ulsan", Sejong: "3600000000_Sejong", Gangwondo: "5100000000_Gangwondo",
              Chungcheongbukdo: "4300000000_Chungcheongbukdo", Chungcheongnamdo: "4400000000_Chungcheongnamdo",
              Jeollabukdo: "5200000000_Jeollabukdo", Jeonamgwangju: "4600000000_Jeollanamdo",
              Gyeongsangbukdo: "4700000000_Gyeongsangbukdo", Gyeongsangnamdo: "4800000000_Gyeongsangnamdo",
              Jejudo: "5000000000_Jejudo"
            };
            newEntry = ["lv1", sidoCodeMap[sKey] || sKey, sText + " 전체"];
          } else {
            var gText = addGungu.options[addGungu.selectedIndex] ? addGungu.options[addGungu.selectedIndex].text : gVal;
            newEntry = ["lv2", gVal, sText + " " + gText];
          }
          if (curFavs.some(function (x) { return String(x[1]) === String(newEntry[1]); })) {
            notifyToast("info", "이미 등록된 관심 지역이에요.");
            return;
          }
          curFavs.push(newEntry);
          savePriceFavs(curFavs);
          drawPriceFavs();
        };

        containerEl.querySelectorAll("[data-pfav-del]").forEach(function (btn) {
          btn.onclick = function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            var idx = Number(btn.getAttribute("data-pfav-del"));
            var nextFavs = readPriceFavs().filter(function (_, i) { return i !== idx; });
            savePriceFavs(nextFavs);
            drawPriceFavs();
          };
        });

        containerEl.querySelectorAll("[data-pfav-go]").forEach(function (row) {
          row.onclick = function () {
            var idx = Number(row.getAttribute("data-pfav-go"));
            var entry = readPriceFavs()[idx];
            if (!entry) return;
            var lvl = entry[0] || "lv2";
            var rawId = String(entry[1] || "").replace(/^lv[12]_/, "");
            var preg = lvl === "lv1" ? "Korea" : (rawId.split("_")[1] || "Korea");
            if (typeof onCloseHost === "function") onCloseHost();
            if (isPrice) {
              applyLiveRegionToCurrentService(preg, rawId);
            } else {
              window.location.href = "/price/?preg=" + encodeURIComponent(preg) + "&psub=" + encodeURIComponent(rawId);
            }
          };
        });
      }
      drawPriceFavs();
      return;
    }

    containerEl.innerHTML =
      "<div class='rr-pers-form-group'>" +
      "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>기본 실거래 필터</div></div>" +
      "  <div class='rr-svc-pill-grid'>" +
      PRICE_FILTER_OPTIONS.map(function (f) {
        return "<label class='rr-radio-card" + (cfg.defaultFilter === f[0] ? " is-checked" : "") + "'><input type='radio' name='rrPriceFilter' value='" + f[0] + "'" + (cfg.defaultFilter === f[0] ? " checked" : "") + "><span>" + f[1] + "</span></label>";
      }).join("") +
      "  </div>" +
      "</div>" +
      "<div class='rr-pers-form-group'>" +
      "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>기본 리스트 표시 형태</div></div>" +
      "  <div class='rr-svc-pill-grid cols-2'>" +
      "    <label class='rr-radio-card" + (cfg.listStyle !== "simple" ? " is-checked" : "") + "'><input type='radio' name='rrPriceListStyle' value='detail'" + (cfg.listStyle !== "simple" ? " checked" : "") + "><span>상세 보기</span></label>" +
      "    <label class='rr-radio-card" + (cfg.listStyle === "simple" ? " is-checked" : "") + "'><input type='radio' name='rrPriceListStyle' value='simple'" + (cfg.listStyle === "simple" ? " checked" : "") + "><span>간략 보기</span></label>" +
      "  </div>" +
      "  <div class='rr-svc-note'>모바일 실거래가 리스트에서 직전가/최고가 비교 영역을 펼치거나 접은 상태로 시작합니다.</div>" +
      "</div>";

    containerEl.querySelectorAll("input[name='rrPriceFilter']").forEach(function (inp) {
      inp.addEventListener("change", function () {
        containerEl.querySelectorAll("input[name='rrPriceFilter']").forEach(function (x) { x.closest(".rr-radio-card").classList.remove("is-checked"); });
        inp.closest(".rr-radio-card").classList.add("is-checked");
        var fId = inp.value;
        withSettingsLoading(backdrop, function () {
          patchServiceSettings("price", { defaultFilter: fId });
          if (isPrice) {
            var el = document.getElementById(fId);
            if (el) el.click();
          }
        });
      });
    });

    containerEl.querySelectorAll("input[name='rrPriceListStyle']").forEach(function (inp) {
      inp.addEventListener("change", function () {
        containerEl.querySelectorAll("input[name='rrPriceListStyle']").forEach(function (x) { x.closest(".rr-radio-card").classList.remove("is-checked"); });
        inp.closest(".rr-radio-card").classList.add("is-checked");
        var styleVal = inp.value;
        withSettingsLoading(backdrop, function () {
          patchServiceSettings("price", { listStyle: styleVal });
          if (isPrice && typeof window.simple_and_detail === "function") {
            var isCurSimple = Boolean(window.simple_view);
            if (isCurSimple !== (styleVal === "simple")) {
              window.simple_and_detail();
            }
          }
        });
      });
    });

    renderRegionModeControl(containerEl, "rrPrice", cfg, true, function (next) {
      withSettingsLoading(backdrop, function () {
        patchServiceSettings("price", next);
        if (isPrice) {
          if (next.regionMode === "korea") applyLiveRegionToCurrentService("Korea", "1000000000_Korea");
          else if (next.regionMode === "custom" && next.customReg && next.customSub) applyLiveRegionToCurrentService(next.customReg, next.customSub);
          else if (next.regionMode === "home") {
            var hr = (window.RealrankusPrefs ? window.RealrankusPrefs.get().homeRegion : null) || {};
            if (hr.reg && hr.sub) applyLiveRegionToCurrentService(hr.reg, hr.sub);
          }
        }
      });
    });
  }

  function renderNewsSettingsInto(containerEl, backdrop, subTab) {
    var activeSub = subTab || "keywords";
    var cfg = getServiceSettings().news;
    var prefs = window.RealrankusPrefs ? window.RealrankusPrefs.get() : {};
    var kws = Array.isArray(prefs.newsKeywords) ? prefs.newsKeywords.slice() : [];

    function draw() {
      if (activeSub === "topic") {
        containerEl.innerHTML =
          "<div class='rr-pers-form-group'>" +
          "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>기본 토픽 탭</div></div>" +
          "  <div class='rr-svc-pill-grid cols-2'>" +
          NEWS_CATS.map(function (c) {
            return "<label class='rr-radio-card" + (cfg.defaultCategory === c[0] ? " is-checked" : "") + "'><input type='radio' name='rrNewsCat' value='" + c[0] + "'" + (cfg.defaultCategory === c[0] ? " checked" : "") + "><span>" + c[1] + "</span></label>";
          }).join("") +
          "  </div>" +
          "</div>";

        containerEl.querySelectorAll("input[name='rrNewsCat']").forEach(function (r) {
          r.addEventListener("change", function () {
            cfg.defaultCategory = r.value;
            containerEl.querySelectorAll("input[name='rrNewsCat']").forEach(function (x) { x.closest(".rr-radio-card").classList.remove("is-checked"); });
            r.closest(".rr-radio-card").classList.add("is-checked");
            withSettingsLoading(backdrop, function () {
              patchServiceSettings("news", { defaultCategory: cfg.defaultCategory });
              if (detectCurrentServiceTab() === "news") {
                var tabBtn = document.querySelector(".news-topic-tab[data-cat='" + cfg.defaultCategory + "']");
                if (tabBtn) tabBtn.click();
              }
            });
          });
        });
        return;
      }

      containerEl.innerHTML =
        "<div class='rr-pers-form-group'>" +
        "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>관심 키워드 관리</div></div>" +
        "  <div class='rr-svc-kw-row'>" +
        "    <input type='text' id='rrNewsKwInput' class='rr-pers-input' placeholder='지역, 단지명 또는 키워드 입력 (예: 분당, 재건축)'>" +
        "    <button type='button' id='rrNewsKwAddBtn' class='rr-svc-kw-add'>추가</button>" +
        "  </div>" +
        "  <div class='rr-act-kw-wrap'>" +
        (kws.length > 0
          ? kws.map(function (kw) {
              return "<span class='rr-act-kw-pill'><span class='rr-act-kw-chip' style='cursor:default;'>" + escapeHtml(kw) + "</span><button type='button' class='rr-act-kw-del' data-news-kw-del='" + escapeHtml(kw) + "' aria-label='삭제'>&times;</button></span>";
            }).join("")
          : "<span class='rr-svc-note'>등록된 관심 키워드가 없습니다.</span>") +
        "  </div>" +
        "</div>" +
        "<div class='rr-pers-form-group'>" +
        "  <div class='rr-pers-form-head'>" +
        "    <div class='rr-pers-form-title'>관심 키워드 필터 기본 적용</div>" +
        "    <label class='rr-fav-mini-switch'><input type='checkbox' id='rrNewsKwOnly'" + (cfg.defaultKeywordOnly ? " checked" : "") + "><span class='rr-fav-mini-slider'></span></label>" +
        "  </div>" +
        "  <div class='rr-svc-note'>뉴스 화면 진입 시 등록한 관심 키워드 관련 기사를 우선 필터링해 보여줍니다.</div>" +
        "</div>";

      var inp = containerEl.querySelector("#rrNewsKwInput");
      var addBtn = containerEl.querySelector("#rrNewsKwAddBtn");
      var doAdd = function () {
        var val = (inp.value || "").trim();
        if (!val) return;
        if (kws.indexOf(val) === -1) {
          kws = [val].concat(kws).slice(0, 20);
          withSettingsLoading(backdrop, function () {
            if (window.RealrankusPrefs) window.RealrankusPrefs.update({ newsKeywords: kws });
            if (detectCurrentServiceTab() === "news" && typeof window.rrRefreshNewsInterestUi === "function") {
              window.rrRefreshNewsInterestUi();
            }
            draw();
          });
        } else {
          inp.value = "";
        }
      };
      addBtn.onclick = doAdd;
      inp.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); doAdd(); } });

      containerEl.querySelectorAll("[data-news-kw-del]").forEach(function (btn) {
        btn.onclick = function () {
          var del = btn.getAttribute("data-news-kw-del");
          kws = kws.filter(function (x) { return x !== del; });
          withSettingsLoading(backdrop, function () {
            if (window.RealrankusPrefs) window.RealrankusPrefs.update({ newsKeywords: kws });
            if (detectCurrentServiceTab() === "news" && typeof window.rrRefreshNewsInterestUi === "function") {
              window.rrRefreshNewsInterestUi();
            }
            draw();
          });
        };
      });

      var kwOnly = containerEl.querySelector("#rrNewsKwOnly");
      kwOnly.addEventListener("change", function () {
        cfg.defaultKeywordOnly = Boolean(kwOnly.checked);
        withSettingsLoading(backdrop, function () {
          patchServiceSettings("news", { defaultKeywordOnly: cfg.defaultKeywordOnly });
          if (detectCurrentServiceTab() === "news") {
            if (typeof window.rrSetNewsInterestOnly === "function") {
              window.rrSetNewsInterestOnly(cfg.defaultKeywordOnly);
            } else {
              var fBtn = document.getElementById("rrNewsInterestToggle");
              if (fBtn) fBtn.click();
            }
          }
        });
      });
    }
    draw();
  }

  function renderPriceCalSettingsInto(containerEl, backdrop, subTab) {
    var activeSub = subTab || "criteria";
    var cfg = getServiceSettings().priceCal;
    var pyList = [17, 24, 27, 30, 34, 45, 55];
    var hhList = [[300, "~300"], [500, "500"], [1000, "1,000+"], [0, "무관"]];
    var isPc = detectCurrentServiceTab() === "priceCal";

    if (activeSub === "market") {
      containerEl.innerHTML =
        "<div class='rr-pers-form-group'>" +
        "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>기본 시장 보정 프리셋</div></div>" +
        "  <div class='rr-pers-field'><label>주택가격상승률 기준</label><select id='rrPcHousing' class='rr-pers-select'>" +
        "    <option value='Housing_KO_region'" + (cfg.housingOpt === "Housing_KO_region" ? " selected" : "") + ">선택 지역</option>" +
        "    <option value='Housing_KO'" + (cfg.housingOpt === "Housing_KO" ? " selected" : "") + ">Korea</option>" +
        "    <option value='Housing_OECD'" + (cfg.housingOpt === "Housing_OECD" ? " selected" : "") + ">OECD</option>" +
        "    <option value='Housing_US'" + (cfg.housingOpt === "Housing_US" ? " selected" : "") + ">US</option>" +
        "  </select></div>" +
        "  <div class='rr-pers-grid-2'>" +
        "    <div class='rr-pers-field'><label>소비자물가 (CPI)</label><select id='rrPcCpi' class='rr-pers-select'>" +
        "      <option value='CPI_KO'" + (cfg.cpiOpt === "CPI_KO" ? " selected" : "") + ">Korea</option>" +
        "      <option value='CPI_OECD'" + (cfg.cpiOpt === "CPI_OECD" ? " selected" : "") + ">OECD</option>" +
        "      <option value='CPI_US'" + (cfg.cpiOpt === "CPI_US" ? " selected" : "") + ">US</option>" +
        "    </select></div>" +
        "    <div class='rr-pers-field'><label>연차별 감가 (HUG)</label><select id='rrPcDep' class='rr-pers-select'>" +
        "      <option value='DEP_default'" + (cfg.depOpt === "DEP_default" ? " selected" : "") + ">HUG 기본값</option>" +
        "      <option value='DEP_CUSTOM'" + (cfg.depOpt === "DEP_CUSTOM" ? " selected" : "") + ">직접설정</option>" +
        "    </select></div>" +
        "  </div>" +
        "</div>";

      containerEl.querySelector("#rrPcHousing").addEventListener("change", function (ev) {
        var v = ev.target.value;
        withSettingsLoading(backdrop, function () {
          patchServiceSettings("priceCal", { housingOpt: v });
          if (isPc) {
            var el = document.getElementById("housingPrice_sel");
            if (el) el.value = v;
            if (typeof window.onHousingOptionChange === "function") window.onHousingOptionChange();
          }
        });
      });
      containerEl.querySelector("#rrPcCpi").addEventListener("change", function (ev) {
        var v = ev.target.value;
        withSettingsLoading(backdrop, function () {
          patchServiceSettings("priceCal", { cpiOpt: v });
          if (isPc) {
            var el = document.getElementById("CPI_sel");
            if (el) el.value = v;
            if (typeof window.onCpiOptionChange === "function") window.onCpiOptionChange();
          }
        });
      });
      containerEl.querySelector("#rrPcDep").addEventListener("change", function (ev) {
        var v = ev.target.value;
        withSettingsLoading(backdrop, function () {
          patchServiceSettings("priceCal", { depOpt: v });
          if (isPc) {
            var el = document.getElementById("DEP_sel");
            if (el) el.value = v;
            if (typeof window.onDepOptionChange === "function") window.onDepOptionChange(v);
          }
        });
      });
      return;
    }

    containerEl.innerHTML =
      "<div class='rr-pers-form-group'>" +
      "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>기본 산출 방식</div></div>" +
      "  <div class='rr-svc-pill-grid cols-2'>" +
      "    <label class='rr-radio-card" + (cfg.avgMode === "simple" ? " is-checked" : "") + "'><input type='radio' name='rrPcAvg' value='simple'" + (cfg.avgMode === "simple" ? " checked" : "") + "><span>단순평균</span></label>" +
      "    <label class='rr-radio-card" + (cfg.avgMode === "weighted" ? " is-checked" : "") + "'><input type='radio' name='rrPcAvg' value='weighted'" + (cfg.avgMode === "weighted" ? " checked" : "") + "><span>유사도 가중</span></label>" +
      "  </div>" +
      "</div>" +
      "<div class='rr-pers-form-group'>" +
      "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>목표 평형 및 세대수 기준</div></div>" +
      "  <div class='rr-pers-grid-2'>" +
      "    <div class='rr-pers-field'><label>기본 목표 평형</label><select id='rrPcPyeong' class='rr-pers-select'>" +
      pyList.map(function (p) { return "<option value='" + p + "'" + (Number(cfg.targetPyeong) === p ? " selected" : "") + ">" + p + "평</option>"; }).join("") +
      "    </select></div>" +
      "    <div class='rr-pers-field'><label>목표 세대수</label><select id='rrPcHh' class='rr-pers-select'>" +
      hhList.map(function (h) { return "<option value='" + h[0] + "'" + (Number(cfg.targetHouseholds) === h[0] ? " selected" : "") + ">" + h[1] + "</option>"; }).join("") +
      "    </select></div>" +
      "  </div>" +
      "  <div class='rr-pers-form-head' style='margin-top:4px;'>" +
      "    <div class='rr-pers-form-title' style='font-size:13px;'>재건축 단지 제외</div>" +
      "    <label class='rr-fav-mini-switch'><input type='checkbox' id='rrPcExclRecon'" + (cfg.excludeRecon !== false ? " checked" : "") + "><span class='rr-fav-mini-slider'></span></label>" +
      "  </div>" +
      "</div>";

    containerEl.querySelectorAll("input[name='rrPcAvg']").forEach(function (inp) {
      inp.addEventListener("change", function () {
        containerEl.querySelectorAll("input[name='rrPcAvg']").forEach(function (x) { x.closest(".rr-radio-card").classList.remove("is-checked"); });
        inp.closest(".rr-radio-card").classList.add("is-checked");
        withSettingsLoading(backdrop, function () {
          patchServiceSettings("priceCal", { avgMode: inp.value });
          if (isPc && typeof window.setAvgMode === "function") window.setAvgMode(inp.value);
        });
      });
    });
    containerEl.querySelector("#rrPcPyeong").addEventListener("change", function (ev) {
      var py = Number(ev.target.value) || 34;
      withSettingsLoading(backdrop, function () {
        patchServiceSettings("priceCal", { targetPyeong: py });
        if (isPc && typeof window.setTargetPyeong === "function") window.setTargetPyeong(py);
      });
    });
    containerEl.querySelector("#rrPcHh").addEventListener("change", function (ev) {
      var hh = Number(ev.target.value);
      withSettingsLoading(backdrop, function () {
        patchServiceSettings("priceCal", { targetHouseholds: hh });
        if (isPc && typeof window.setTargetHouseholds === "function") window.setTargetHouseholds(hh);
      });
    });
    containerEl.querySelector("#rrPcExclRecon").addEventListener("change", function (ev) {
      var checked = Boolean(ev.target.checked);
      withSettingsLoading(backdrop, function () {
        patchServiceSettings("priceCal", { excludeRecon: checked });
        if (isPc) {
          var el = document.getElementById("chkExcludeRecon");
          if (el) el.checked = checked;
          if (typeof window.onTargetCriteriaChanged === "function") window.onTargetCriteriaChanged(true);
        }
      });
    });

    renderRegionModeControl(containerEl, "rrPc", cfg, false, function (next) {
      withSettingsLoading(backdrop, function () {
        patchServiceSettings("priceCal", next);
        if (isPc) {
          if (next.regionMode === "custom" && next.customReg && next.customSub) applyLiveRegionToCurrentService(next.customReg, next.customSub);
          else if (next.regionMode === "home") {
            var hr = (window.RealrankusPrefs ? window.RealrankusPrefs.get().homeRegion : null) || {};
            if (hr.reg && hr.sub) applyLiveRegionToCurrentService(hr.reg, hr.sub);
          }
        }
      });
    });
  }

  function renderOpSettingsInto(containerEl, backdrop) {
    var cfg = getServiceSettings().op;
    var isOp = detectCurrentServiceTab() === "op";
    var curOpSort = (typeof window.sortSelection === "string" && isOp && window.sortSelection) ? window.sortSelection : (cfg.sortPreset || localStorage.getItem("rr_op_sort_preset_v1") || "sortDefault");
    var presets = [
      ["sortDefault", "균형잡힌"],
      ["sortLiving", "주거우선"],
      ["sortTrans", "교통우선"],
      ["sortInfra", "인프라우선"],
      ["sortEdu", "교육우선"],
      ["sortCustom", "사용자정의"]
    ];
    var regNow = (isOp && window.selectedRegion) ? window.selectedRegion : "Seoul";
    var supportsTransOp = (regNow === "Seoul" || regNow === "Incheon" || regNow === "Gyeonggi" || regNow === "Busan" || regNow === "Daegu" || regNow === "Daejeon" || regNow === "Gwangju");
    var savedW = cfg.customWeights || {};
    var wL = (isOp && typeof window.valLiving !== "undefined") ? Number(window.valLiving) : Number(savedW.l || 0);
    var wT = (isOp && typeof window.valTrans !== "undefined") ? Number(window.valTrans) : Number(savedW.t || 0);
    var wI = (isOp && typeof window.valInfra !== "undefined") ? Number(window.valInfra) : Number(savedW.i || 0);
    var wE = (isOp && typeof window.valEdu !== "undefined") ? Number(window.valEdu) : Number(savedW.e || 0);
    var slidersDisabled = curOpSort !== "sortCustom";

    containerEl.innerHTML =
      "<div class='rr-pers-form-group'>" +
      "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>오피스텔 보기 모드</div></div>" +
      "  <div class='rr-svc-pill-grid cols-2'>" +
      "    <label class='rr-radio-card" + (cfg.viewMode !== "fav" ? " is-checked" : "") + "'><input type='radio' name='rrOpVm' value='all'" + (cfg.viewMode !== "fav" ? " checked" : "") + "><span>전체 보기</span></label>" +
      "    <label class='rr-radio-card" + (cfg.viewMode === "fav" ? " is-checked" : "") + "'><input type='radio' name='rrOpVm' value='fav'" + (cfg.viewMode === "fav" ? " checked" : "") + "><span>즐겨찾기만 보기</span></label>" +
      "  </div>" +
      "</div>" +
      "<div class='rr-pers-form-group'>" +
      "  <div class='rr-pers-form-head'><div class='rr-pers-form-title'>오피스텔 랭크 가중치</div></div>" +
      "  <div class='rr-rank-preset-grid'>" +
      presets.map(function (p) {
        return "<label class='rr-radio-card" + (curOpSort === p[0] ? " is-checked" : "") + "'><input type='radio' name='rrOpPreset' value='" + p[0] + "'" + (curOpSort === p[0] ? " checked" : "") + "><span>" + p[1] + "</span></label>";
      }).join("") +
      "  </div>" +
      "  <div class='rr-rank-slider-list'>" +
      "    <div class='rr-rank-slider-row" + (slidersDisabled ? " is-disabled" : "") + "'><span class='rr-rank-slider-label'>주거</span><input type='range' id='rrOpRankL' class='rr-custom-range' min='0' max='100' step='10' value='" + wL + "'" + (slidersDisabled ? " disabled" : "") + "><span class='rr-rank-slider-val' id='rrOpRankLVal'>" + wL + "%</span></div>" +
      "    <div class='rr-rank-slider-row" + ((slidersDisabled || !supportsTransOp) ? " is-disabled" : "") + "'><span class='rr-rank-slider-label'>교통</span><input type='range' id='rrOpRankT' class='rr-custom-range' min='0' max='100' step='10' value='" + (supportsTransOp ? wT : 0) + "'" + ((slidersDisabled || !supportsTransOp) ? " disabled" : "") + "><span class='rr-rank-slider-val' id='rrOpRankTVal'>" + (supportsTransOp ? wT : 0) + "%</span></div>" +
      "    <div class='rr-rank-slider-row" + (slidersDisabled ? " is-disabled" : "") + "'><span class='rr-rank-slider-label'>인프라</span><input type='range' id='rrOpRankI' class='rr-custom-range' min='0' max='100' step='10' value='" + wI + "'" + (slidersDisabled ? " disabled" : "") + "><span class='rr-rank-slider-val' id='rrOpRankIVal'>" + wI + "%</span></div>" +
      "    <div class='rr-rank-slider-row" + (slidersDisabled ? " is-disabled" : "") + "'><span class='rr-rank-slider-label'>학군</span><input type='range' id='rrOpRankE' class='rr-custom-range' min='0' max='100' step='10' value='" + wE + "'" + (slidersDisabled ? " disabled" : "") + "><span class='rr-rank-slider-val' id='rrOpRankEVal'>" + wE + "%</span></div>" +
      "  </div>" +
      "</div>";

    var sL = containerEl.querySelector("#rrOpRankL");
    var sT = containerEl.querySelector("#rrOpRankT");
    var sI = containerEl.querySelector("#rrOpRankI");
    var sE = containerEl.querySelector("#rrOpRankE");
    var vL = containerEl.querySelector("#rrOpRankLVal");
    var vT = containerEl.querySelector("#rrOpRankTVal");
    var vI = containerEl.querySelector("#rrOpRankIVal");
    var vE = containerEl.querySelector("#rrOpRankEVal");

    function paintOpSliders(dis) {
      [[sL, vL, dis], [sT, vT, dis || !supportsTransOp], [sI, vI, dis], [sE, vE, dis]].forEach(function (pair) {
        var el = pair[0], valEl = pair[1], isDis = pair[2];
        if (!el) return;
        el.disabled = isDis;
        el.style.setProperty("--rr-pct", Number(el.value) + "%");
        if (valEl) valEl.textContent = Number(el.value) + "%";
        var row = el.closest(".rr-rank-slider-row");
        if (row) row.classList.toggle("is-disabled", isDis);
      });
    }
    paintOpSliders(slidersDisabled);

    function applyOpWeightLive(preset, nL, nT, nI, nE) {
      try { localStorage.setItem("rr_op_sort_preset_v1", preset); } catch (_) {}
      patchServiceSettings("op", {
        sortPreset: preset,
        customWeights: { l: nL, t: supportsTransOp ? nT : 0, i: nI, e: nE }
      });
      if (!isOp) return;
      try {
        window.sortSelection = preset;
        window.valLiving = nL;
        window.valTrans = supportsTransOp ? nT : 0;
        window.valInfra = nI;
        window.valEdu = nE;
        window.valLiving_temp = nL;
        window.valTrans_temp = supportsTransOp ? nT : 0;
        window.valInfra_temp = nI;
        window.valEdu_temp = nE;
        if (typeof window.showWeight === "function") window.showWeight();
        if (preset !== "sortDefault" && typeof window.rearrange === "function" && window.sortData) {
          var tot = Number(window.valLiving || 0) + (supportsTransOp ? Number(window.valTrans || 0) : 0) + Number(window.valInfra || 0) + Number(window.valEdu || 0);
          if (tot > 0) {
            window.rearrange(window.sortData, Number(window.valLiving || 0) / tot, supportsTransOp ? (Number(window.valTrans || 0) / tot) : 0, Number(window.valInfra || 0) / tot, Number(window.valEdu || 0) / tot);
          }
          if (typeof window.aptSearch === "function") window.aptSearch();
        } else if (typeof window.updateTable === "function" && window.selectedMonth && window.selectedSubRegion) {
          window.updateTable(window.selectedMonth, window.selectedSubRegion);
        }
      } catch (err) {
        console.warn("[OP Settings] weight apply failed:", err);
      }
    }

    containerEl.querySelectorAll("input[name='rrOpVm']").forEach(function (inp) {
      inp.addEventListener("change", function () {
        if (inp.value === "fav" && !isUserLoggedIn()) {
          inp.checked = false;
          notifyToast("info", "즐겨찾기만 보기는 로그인 후 이용할 수 있어요.");
          return;
        }
        containerEl.querySelectorAll("input[name='rrOpVm']").forEach(function (x) { x.closest(".rr-radio-card").classList.remove("is-checked"); });
        inp.closest(".rr-radio-card").classList.add("is-checked");
        withSettingsLoading(backdrop, function () {
          patchServiceSettings("op", { viewMode: inp.value });
          applyOpViewModeLive();
        });
      });
    });

    containerEl.querySelectorAll("input[name='rrOpPreset']").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var preset = inp.value;
        containerEl.querySelectorAll("input[name='rrOpPreset']").forEach(function (x) { x.closest(".rr-radio-card").classList.remove("is-checked"); });
        inp.closest(".rr-radio-card").classList.add("is-checked");

        var nL = 0, nT = 0, nI = 0, nE = 0;
        if (preset === "sortLiving") { nL = 100; nT = supportsTransOp ? 40 : 0; nI = 40; nE = 20; }
        else if (preset === "sortTrans") { nL = 30; nT = 100; nI = 50; nE = 20; }
        else if (preset === "sortInfra") { nL = supportsTransOp ? 20 : 60; nT = supportsTransOp ? 60 : 0; nI = 100; nE = 20; }
        else if (preset === "sortEdu") { nL = supportsTransOp ? 40 : 50; nT = supportsTransOp ? 30 : 0; nI = supportsTransOp ? 30 : 50; nE = 100; }
        else if (preset === "sortCustom") {
          nL = Number(sL.value) || 50;
          nT = supportsTransOp ? (Number(sT.value) || 50) : 0;
          nI = Number(sI.value) || 50;
          nE = Number(sE.value) || 50;
        }
        sL.value = nL; sT.value = nT; sI.value = nI; sE.value = nE;
        paintOpSliders(preset !== "sortCustom");

        withSettingsLoading(backdrop, function () {
          applyOpWeightLive(preset, nL, nT, nI, nE);
        });
      });
    });

    var opSlideTimer = null;
    [sL, sT, sI, sE].forEach(function (sl) {
      if (!sl) return;
      sl.addEventListener("input", function () {
        paintOpSliders(false);
        if (opSlideTimer) clearTimeout(opSlideTimer);
        opSlideTimer = setTimeout(function () {
          var nL = Number(sL.value) || 0;
          var nT = supportsTransOp ? (Number(sT.value) || 0) : 0;
          var nI = Number(sI.value) || 0;
          var nE = Number(sE.value) || 0;
          if (nL + nT + nI + nE <= 0) return;
          withSettingsLoading(backdrop, function () {
            applyOpWeightLive("sortCustom", nL, nT, nI, nE);
          });
        }, 280);
      });
    });

    renderRegionModeControl(containerEl, "rrOp", cfg, false, function (next) {
      withSettingsLoading(backdrop, function () {
        patchServiceSettings("op", next);
        if (isOp) {
          if (next.regionMode === "custom" && next.customReg && next.customSub) applyLiveRegionToCurrentService(next.customReg, next.customSub);
          else if (next.regionMode === "home") {
            var hr = (window.RealrankusPrefs ? window.RealrankusPrefs.get().homeRegion : null) || {};
            if (hr.reg && hr.sub) applyLiveRegionToCurrentService(hr.reg, hr.sub);
          }
        }
      });
    });
  }

  /* ========== 통합 설정 중앙 모달 (PC 좌측 9개 리스트 + 모바일 3x3 그리드 + 2-Depth 필 탭) ========== */
  function openUnifiedSettingsModal(initialTab, initialSubTab) {
    var existing = document.getElementById("rrUnifiedSettingsBackdrop");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

    var curService = detectCurrentServiceTab();
    var validServiceIds = SERVICE_TABS.map(function (t) { return t.id; });
    var activeTab = initialTab || curService;
    var activeSubTab = initialSubTab || "";

    // 레거시 숏컷 및 Offcanvas 내 정보 매핑
    if (activeTab === "favorites") {
      if (curService === "op") { activeTab = "op"; activeSubTab = "favorites"; }
      else if (curService === "price") { activeTab = "price"; activeSubTab = "favorites"; }
      else { activeTab = "apt"; activeSubTab = "favorites"; }
    } else if (activeTab === "alerts") {
      if (curService === "price") { activeTab = "price"; activeSubTab = "alerts"; }
      else if (curService === "apt") { activeTab = "apt"; activeSubTab = "alerts"; }
      else { activeTab = "general"; activeSubTab = "alerts"; }
    } else if (activeTab === "activity") {
      if (curService === "op") { activeTab = "op"; activeSubTab = "activity"; }
      else { activeTab = "apt"; activeSubTab = "activity"; }
    }

    if (validServiceIds.indexOf(activeTab) === -1) activeTab = curService;

    function getTabDef(tabId) {
      for (var i = 0; i < SERVICE_TABS.length; i++) {
        if (SERVICE_TABS[i].id === tabId) return SERVICE_TABS[i];
      }
      return SERVICE_TABS[0];
    }

    function ensureValidSubTab(tabId, subId) {
      var def = getTabDef(tabId);
      var subs = def.subTabs || [];
      if (subs.length === 0) return "";
      if (subId && subs.some(function (s) { return s.id === subId; })) return subId;
      return subs[0].id;
    }

    activeSubTab = ensureValidSubTab(activeTab, activeSubTab);

    var backdrop = document.createElement("div");
    backdrop.id = "rrUnifiedSettingsBackdrop";
    backdrop.className = "rr-fav-backdrop rr-center-modal rr-wide-settings";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");

    var sidebarHtml =
      "<div class='rr-unified-side-label'>서비스 설정</div>" +
      SERVICE_TABS.map(function (t) {
        var dot = (t.id === curService && t.id !== "general") ? "<span class='rr-unified-cur-dot' title='현재 페이지'></span>" : "";
        return "<button type='button' class='rr-unified-side-btn' data-utab='" + t.id + "'><span>" + t.label + "</span>" + dot + "</button>";
      }).join("");

    var mobileNavHtml =
      "<div class='rr-unified-grid-mobile' role='tablist'>" +
      SERVICE_TABS.map(function (t) {
        return "<button type='button' class='rr-unified-mbtn' data-utab='" + t.id + "'>" + t.label + "</button>";
      }).join("") +
      "</div>";

    backdrop.innerHTML = [
      "<div class='rr-fav-modal'>",
      "  <div class='rr-fav-header'>",
      "    <div class='rr-fav-title-wrap'><h3 class='rr-fav-title'>리얼랭커스 설정</h3></div>",
      "    <button type='button' class='rr-fav-close' aria-label='닫기'>&times;</button>",
      "  </div>",
      "  <div class='rr-unified-mobile-nav'>" + mobileNavHtml + "</div>",
      "  <div class='rr-unified-shell'>",
      "    <aside class='rr-unified-sidebar' role='tablist'>" + sidebarHtml + "</aside>",
      "    <div class='rr-unified-main'>",
      "      <div id='rrUnifiedSubtabs' class='rr-unified-subtabs' style='display:none;' role='tablist'></div>",
      "      <div id='rrUnifiedBody' class='rr-fav-body'></div>",
      "    </div>",
      "  </div>",
      "  <div id='rrSettingsLoading' class='rr-settings-loading' aria-live='polite'>",
      "    <div class='rr-settings-spinner'></div>",
      "    <div class='rr-settings-loading-txt'>설정 반영 중...</div>",
      "  </div>",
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

    function renderSubtabsBar() {
      var subBar = backdrop.querySelector("#rrUnifiedSubtabs");
      if (!subBar) return;
      var def = getTabDef(activeTab);
      var subs = def.subTabs || [];
      if (subs.length <= 1) {
        subBar.style.display = "none";
        subBar.innerHTML = "";
        return;
      }
      subBar.style.display = "flex";
      subBar.innerHTML = subs.map(function (s) {
        return "<button type='button' class='rr-unified-subtab" + (s.id === activeSubTab ? " is-active" : "") + "' data-usubtab='" + s.id + "'>" + s.label + "</button>";
      }).join("");
      subBar.querySelectorAll("[data-usubtab]").forEach(function (btn) {
        btn.onclick = function () {
          activeSubTab = btn.getAttribute("data-usubtab");
          renderActiveTab();
        };
      });
    }

    function renderActiveTab() {
      var body = backdrop.querySelector("#rrUnifiedBody");
      if (!body) return;
      if (typeof body._rrFlushOnClose === "function") {
        try { body._rrFlushOnClose(); } catch (_) {}
        body._rrFlushOnClose = null;
      }
      if (window.RealrankusTooltip) window.RealrankusTooltip.hide();

      activeSubTab = ensureValidSubTab(activeTab, activeSubTab);
      backdrop.querySelectorAll("[data-utab]").forEach(function (btn) {
        btn.classList.toggle("is-active", btn.getAttribute("data-utab") === activeTab);
      });
      renderSubtabsBar();
      body.scrollTop = 0;

      if (activeTab === "general") {
        if (activeSubTab === "alerts") {
          if (!isUserLoggedIn()) {
            renderGuestGateInto(
              body,
              "로그인 후 알림을 설정할 수 있어요",
              "로그인하면 관심단지 실거래, 랭커스톡 새 답글, 실거래 알림 지정 지역 바로 이동 설정이 계정에 안전하게 연동됩니다.",
              closeModal
            );
          } else if (window.RealrankusNotificationSettings && typeof window.RealrankusNotificationSettings.renderInto === "function") {
            window.RealrankusNotificationSettings.renderInto(body, { scope: "all" });
          } else {
            body.innerHTML = "<div class='rr-fav-empty'><div class='rr-fav-empty-title'>알람 설정 모듈을 불러오는 중입니다</div></div>";
          }
        } else {
          renderBasicSettingsInto(body, backdrop, closeModal);
        }
      } else if (activeTab === "apt") {
        if (activeSubTab === "favorites") {
          if (!isUserLoggedIn()) {
            renderGuestGateInto(
              body,
              "로그인 후 즐겨찾기를 관리할 수 있어요",
              "관심단지를 저장해 두면 이번 달 순위와 실거래 변화를 한눈에 확인하고, 원하는 단지의 알림을 개별 설정할 수 있습니다.",
              closeModal
            );
          } else if (window.RealrankusFavorites && typeof window.RealrankusFavorites.renderInto === "function") {
            window.RealrankusFavorites.renderInto(body, closeModal, { assetFilter: "apt" });
          } else {
            body.innerHTML = "<div class='rr-fav-empty'><div class='rr-fav-empty-title'>즐겨찾기 모듈을 불러오는 중입니다</div></div>";
          }
        } else if (activeSubTab === "alerts") {
          if (!isUserLoggedIn()) {
            renderGuestGateInto(
              body,
              "로그인 후 아파트분석 알림을 설정할 수 있어요",
              "로그인하면 관심단지 신규 실거래, 신고가 알림, 랭커스톡 답글 및 월간 업데이트 알림을 설정할 수 있습니다.",
              closeModal
            );
          } else if (window.RealrankusNotificationSettings && typeof window.RealrankusNotificationSettings.renderInto === "function") {
            window.RealrankusNotificationSettings.renderInto(body, { scope: "apt" });
          } else {
            body.innerHTML = "<div class='rr-fav-empty'><div class='rr-fav-empty-title'>알람 설정 모듈을 불러오는 중입니다</div></div>";
          }
        } else if (activeSubTab === "activity") {
          if (!isUserLoggedIn()) {
            renderGuestGateInto(
              body,
              "로그인 후 내 활동을 확인할 수 있어요",
              "최근 본 단지, 내가 작성한 랭커스톡, 최근 검색어를 계정에 동기화해 언제든 다시 찾아볼 수 있습니다.",
              closeModal
            );
          } else {
            renderActivityInto(body, closeModal, { assetFilter: "apt" });
          }
        } else {
          renderGeneralTabInto(body, closeModal);
        }
      } else if (activeTab === "price") {
        renderPriceSettingsInto(body, backdrop, activeSubTab, closeModal);
      } else if (activeTab === "biz") {
        renderBizSettingsInto(body, backdrop);
      } else if (activeTab === "cityclass") {
        renderCityClassSettingsInto(body, backdrop);
      } else if (activeTab === "theme") {
        renderThemeSettingsInto(body, backdrop);
      } else if (activeTab === "news") {
        renderNewsSettingsInto(body, backdrop, activeSubTab);
      } else if (activeTab === "priceCal") {
        renderPriceCalSettingsInto(body, backdrop, activeSubTab);
      } else if (activeTab === "op") {
        if (activeSubTab === "favorites") {
          if (!isUserLoggedIn()) {
            renderGuestGateInto(
              body,
              "로그인 후 오피스텔 즐겨찾기를 관리할 수 있어요",
              "관심 오피스텔을 저장해 두면 한눈에 모아보고 빠르게 이동할 수 있습니다.",
              closeModal
            );
          } else if (window.RealrankusFavorites && typeof window.RealrankusFavorites.renderInto === "function") {
            window.RealrankusFavorites.renderInto(body, closeModal, { assetFilter: "op" });
          } else {
            body.innerHTML = "<div class='rr-fav-empty'><div class='rr-fav-empty-title'>즐겨찾기 모듈을 불러오는 중입니다</div></div>";
          }
        } else if (activeSubTab === "activity") {
          if (!isUserLoggedIn()) {
            renderGuestGateInto(
              body,
              "로그인 후 내 활동을 확인할 수 있어요",
              "최근 본 오피스텔 단지를 계정에 동기화해 언제든 다시 찾아볼 수 있습니다.",
              closeModal
            );
          } else {
            renderActivityInto(body, closeModal, { assetFilter: "op" });
          }
        } else {
          renderOpSettingsInto(body, backdrop);
        }
      }
    }

    backdrop.querySelectorAll("[data-utab]").forEach(function (btn) {
      btn.onclick = function () {
        activeTab = btn.getAttribute("data-utab");
        activeSubTab = ensureValidSubTab(activeTab, "");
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

  /* ========== Offcanvas 헤더 톱니바퀴 버튼 주입 (전 서비스 공통) ========== */
  function injectOffcanvasSettingsGear() {
    var offcanvas = document.getElementById("offcanvasRight");
    if (!offcanvas) return;
    var header = offcanvas.querySelector(".offcanvas-header");
    if (!header || header.querySelector("#rrOffcanvasGearBtn")) return;
    var closeBtn = header.querySelector(".btn-close");
    var gearBtn = document.createElement("button");
    gearBtn.type = "button";
    gearBtn.id = "rrOffcanvasGearBtn";
    gearBtn.className = "rr-offcanvas-gear-btn";
    gearBtn.title = "리얼랭커스 설정";
    gearBtn.setAttribute("aria-label", "리얼랭커스 설정");
    gearBtn.innerHTML =
      "<svg viewBox='0 0 24 24' width='18' height='18' fill='none' stroke='currentColor' stroke-width='2.1' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>" +
      "<circle cx='12' cy='12' r='3.2'></circle>" +
      "<path d='M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 .92-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51.92H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'></path>" +
      "</svg>";
    gearBtn.onclick = function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      try {
        if (window.bootstrap && window.bootstrap.Offcanvas) {
          var inst = window.bootstrap.Offcanvas.getInstance(offcanvas);
          if (inst) inst.hide();
        }
      } catch (_) {}
      setTimeout(function () {
        openUnifiedSettingsModal();
      }, 160);
    };
    if (closeBtn) {
      header.insertBefore(gearBtn, closeBtn);
    } else {
      header.appendChild(gearBtn);
    }
  }

  /* ========== 각 서비스 초기 진입 시 저장된 서비스별 설정 자동 반영 ========== */
  var bootStartedAtMs = Date.now();
  var lastAppliedBootSig = "";
  var bootObserversBound = {};

  function applyServiceSettingsOnBoot(fromRemoteSync) {
    var curSvc = detectCurrentServiceTab();
    if (curSvc === "general" || curSvc === "apt") return;
    if (fromRemoteSync && (Date.now() - bootStartedAtMs) > 6000) return;

    var ss = getServiceSettings();
    var svcSig = "";
    try { svcSig = JSON.stringify(ss[curSvc] || {}); } catch (_) {}
    if (fromRemoteSync && svcSig && svcSig === lastAppliedBootSig) return;
    lastAppliedBootSig = svcSig;

    var urlParams = new URLSearchParams(window.location.search || "");
    var hasUrlReg = urlParams.has("reg") || urlParams.has("sub") || urlParams.has("preg") || urlParams.has("psub") || urlParams.has("from");

    if (curSvc === "price") {
      var prCfg = ss.price || {};
      if (!hasUrlReg && prCfg.regionMode && prCfg.regionMode !== "last") {
        setTimeout(function () {
          var targetReg = "";
          var targetSub = "";
          if (prCfg.regionMode === "korea") {
            targetReg = "Korea";
            targetSub = "1000000000_Korea";
          } else if (prCfg.regionMode === "custom" && prCfg.customReg && prCfg.customSub) {
            targetReg = prCfg.customReg;
            targetSub = prCfg.customSub;
          } else if (prCfg.regionMode === "home") {
            var hr = (window.RealrankusPrefs ? window.RealrankusPrefs.get().homeRegion : null) || {};
            if (hr.reg && hr.sub) {
              targetReg = hr.reg;
              targetSub = hr.sub;
            }
          }
          if (!targetReg || !targetSub) return;
          // 이미 초기 로딩에서 동일 지역으로 진입한 경우 중복 재로딩 방지
          var curRegEl = document.getElementById("sido");
          var curSubEl = document.getElementById("gungu");
          if (curRegEl && curSubEl && curRegEl.value === targetReg && curSubEl.value === targetSub) {
            return;
          }
          applyLiveRegionToCurrentService(targetReg, targetSub);
        }, 550);
      }
      var tryApplyPriceListPrefs = function (attempt) {
        var appliedAny = false;
        if (prCfg.defaultFilter && prCfg.defaultFilter !== "rearrangeAll") {
          var fEl = document.getElementById(prCfg.defaultFilter);
          if (fEl) {
            if (!fEl.checked) fEl.click();
            appliedAny = true;
          }
        } else {
          appliedAny = Boolean(document.getElementById("rearrangeAll"));
        }
        if (prCfg.listStyle === "simple" && typeof window.simple_and_detail === "function" && !window.simple_view && document.querySelector(".compare_price_container")) {
          try { window.simple_and_detail(); } catch (_) {}
        }
        if (!appliedAny && attempt < 16) {
          setTimeout(function () { tryApplyPriceListPrefs(attempt + 1); }, 300);
        }
      };
      setTimeout(function () { tryApplyPriceListPrefs(0); }, 500);
    } else if (curSvc === "biz") {
      if (ss.biz && ss.biz.palette && ss.biz.palette !== "basic") {
        setTimeout(function () {
          if (typeof window.bizSetPalette === "function") {
            try { window.bizSetPalette(ss.biz.palette); } catch (_) {}
          }
        }, 350);
      }
      if (!hasUrlReg && ss.biz && ss.biz.regionMode && ss.biz.regionMode !== "last") {
        setTimeout(function () {
          if (ss.biz.regionMode === "korea") applyLiveRegionToCurrentService("Korea", "1000000000_Korea");
          else if (ss.biz.regionMode === "custom" && ss.biz.customReg && ss.biz.customSub) applyLiveRegionToCurrentService(ss.biz.customReg, ss.biz.customSub);
          else if (ss.biz.regionMode === "home") {
            var hr = (window.RealrankusPrefs ? window.RealrankusPrefs.get().homeRegion : null) || {};
            if (hr.reg && hr.sub) applyLiveRegionToCurrentService(hr.reg, hr.sub);
          }
        }, 700);
      }
    } else if (curSvc === "cityclass") {
      if (ss.cityclass && ss.cityclass.defaultTab) {
        var tryApplyCc = function (attempt) {
          var radioEl = document.getElementById(ss.cityclass.defaultTab);
          if (radioEl && typeof window.change_menu === "function") {
            if (!radioEl.checked) {
              radioEl.checked = true;
              try { window.change_menu(radioEl); } catch (_) {}
            }
          } else if (attempt < 10) {
            setTimeout(function () { tryApplyCc(attempt + 1); }, 250);
          }
        };
        setTimeout(function () { tryApplyCc(0); }, 450);
      }
      if (ss.cityclass && ss.cityclass.regionMode && ss.cityclass.regionMode !== "last") {
        var tryMoveCc = function (attempt) {
          if (typeof window.ccMoveToRegion === "function" && window._ccLastRegionData && typeof window.defaultMap !== "undefined" && window.defaultMap) {
            if (ss.cityclass.regionMode === "custom") {
              var sLbl = ss.cityclass.customSidoLabel || resolveRegionLabels(ss.cityclass.customReg, ss.cityclass.customSub).sidoLabel;
              var gLbl = ss.cityclass.customGunguLabel || resolveRegionLabels(ss.cityclass.customReg, ss.cityclass.customSub).gunguLabel;
              if (sLbl || gLbl) window.ccMoveToRegion(sLbl, gLbl);
            } else if (ss.cityclass.regionMode === "home") {
              var hr = (window.RealrankusPrefs ? window.RealrankusPrefs.get().homeRegion : null) || {};
              if (hr.label) {
                var parts = String(hr.label).trim().split(/\s+/);
                window.ccMoveToRegion(parts[0] || "", parts.slice(1).join(" "));
              }
            }
          } else if (attempt < 12) {
            setTimeout(function () { tryMoveCc(attempt + 1); }, 300);
          }
        };
        setTimeout(function () { tryMoveCc(0); }, 650);
      }
    } else if (curSvc === "theme") {
      var listEl = document.getElementById("themeDataList");
      if (listEl && typeof MutationObserver !== "undefined" && !bootObserversBound.theme) {
        bootObserversBound.theme = true;
        var tObsTimer = null;
        var tObs = new MutationObserver(function () {
          if (!getServiceSettings().theme.applyBudget) return;
          if (tObsTimer) clearTimeout(tObsTimer);
          tObsTimer = setTimeout(applyThemeBudgetFilterLive, 80);
        });
        tObs.observe(listEl, { childList: true });
      }
      if (!hasUrlReg && ss.theme && ss.theme.regionMode && ss.theme.regionMode !== "last") {
        setTimeout(function () {
          if (ss.theme.regionMode === "custom" && ss.theme.customReg && ss.theme.customSub) applyLiveRegionToCurrentService(ss.theme.customReg, ss.theme.customSub);
          else if (ss.theme.regionMode === "home") {
            var hr = (window.RealrankusPrefs ? window.RealrankusPrefs.get().homeRegion : null) || {};
            if (hr.reg && hr.sub) applyLiveRegionToCurrentService(hr.reg, hr.sub);
          }
        }, 450);
      }
      if (!urlParams.has("theme") && ss.theme && ss.theme.defaultTheme) {
        var tryApplyTheme = function (attempt) {
          var targetTheme = ss.theme.defaultTheme;
          var curSel = document.getElementById("theme");
          if (curSel && typeof window.selectThemeFromPicker === "function") {
            if (String(window.selectedTheme || curSel.value || "") !== String(targetTheme)) {
              try { window.selectThemeFromPicker(targetTheme); } catch (_) {}
            }
          } else if (attempt < 10) {
            setTimeout(function () { tryApplyTheme(attempt + 1); }, 250);
          }
        };
        setTimeout(function () { tryApplyTheme(0); }, 550);
      }
      if (ss.theme && ss.theme.applyBudget) {
        setTimeout(applyThemeBudgetFilterLive, 950);
      }
    } else if (curSvc === "news") {
      if (ss.news && ss.news.defaultCategory && ss.news.defaultCategory !== "all") {
        setTimeout(function () {
          var tabBtn = document.querySelector(".news-topic-tab[data-cat='" + ss.news.defaultCategory + "']");
          if (tabBtn && !tabBtn.classList.contains("active")) tabBtn.click();
        }, 450);
      }
      if (ss.news && ss.news.defaultKeywordOnly) {
        var tryApplyNewsKw = function (attempt) {
          if (typeof window.rrSetNewsInterestOnly === "function") {
            window.rrSetNewsInterestOnly(true);
          } else if (attempt < 12) {
            setTimeout(function () { tryApplyNewsKw(attempt + 1); }, 250);
          }
        };
        setTimeout(function () { tryApplyNewsKw(0); }, 550);
      }
    } else if (curSvc === "priceCal") {
      setTimeout(function () {
        var pc = ss.priceCal || {};
        if (pc.avgMode && pc.avgMode !== "simple" && typeof window.setAvgMode === "function") {
          try { window.setAvgMode(pc.avgMode); } catch (_) {}
        }
        if (pc.targetPyeong && Number(pc.targetPyeong) !== 34 && typeof window.setTargetPyeong === "function") {
          try { window.setTargetPyeong(Number(pc.targetPyeong)); } catch (_) {}
        }
        if (pc.targetHouseholds !== undefined && Number(pc.targetHouseholds) !== 500 && typeof window.setTargetHouseholds === "function") {
          try { window.setTargetHouseholds(Number(pc.targetHouseholds)); } catch (_) {}
        }
        if (pc.excludeRecon === false) {
          var chk = document.getElementById("chkExcludeRecon");
          if (chk && chk.checked) { chk.checked = false; if (typeof window.onTargetCriteriaChanged === "function") window.onTargetCriteriaChanged(true); }
        }
        if (pc.housingOpt && pc.housingOpt !== "Housing_KO_region") {
          var hEl = document.getElementById("housingPrice_sel");
          if (hEl && hEl.value !== pc.housingOpt) { hEl.value = pc.housingOpt; if (typeof window.onHousingOptionChange === "function") window.onHousingOptionChange(); }
        }
        if (pc.cpiOpt && pc.cpiOpt !== "CPI_KO") {
          var cEl = document.getElementById("CPI_sel");
          if (cEl && cEl.value !== pc.cpiOpt) { cEl.value = pc.cpiOpt; if (typeof window.onCpiOptionChange === "function") window.onCpiOptionChange(); }
        }
        if (pc.depOpt && pc.depOpt !== "DEP_default") {
          var dEl = document.getElementById("DEP_sel");
          if (dEl && dEl.value !== pc.depOpt) { dEl.value = pc.depOpt; if (typeof window.onDepOptionChange === "function") window.onDepOptionChange(pc.depOpt); }
        }
        if (!hasUrlReg && pc.regionMode && pc.regionMode !== "last") {
          if (pc.regionMode === "custom" && pc.customReg && pc.customSub) applyLiveRegionToCurrentService(pc.customReg, pc.customSub);
          else if (pc.regionMode === "home") {
            var hr = (window.RealrankusPrefs ? window.RealrankusPrefs.get().homeRegion : null) || {};
            if (hr.reg && hr.sub) applyLiveRegionToCurrentService(hr.reg, hr.sub);
          }
        }
      }, 850);
    } else if (curSvc === "op") {
      var opListEl = document.getElementById("dataList");
      if (opListEl && typeof MutationObserver !== "undefined" && !bootObserversBound.op) {
        bootObserversBound.op = true;
        var oObsTimer = null;
        var oObs = new MutationObserver(function () {
          if (getServiceSettings().op.viewMode !== "fav") return;
          if (oObsTimer) clearTimeout(oObsTimer);
          oObsTimer = setTimeout(applyOpViewModeLive, 80);
        });
        oObs.observe(opListEl, { childList: true });
      }
      if (!hasUrlReg && ss.op && ss.op.regionMode && ss.op.regionMode !== "last") {
        setTimeout(function () {
          if (ss.op.regionMode === "custom" && ss.op.customReg && ss.op.customSub) applyLiveRegionToCurrentService(ss.op.customReg, ss.op.customSub);
          else if (ss.op.regionMode === "home") {
            var hr = (window.RealrankusPrefs ? window.RealrankusPrefs.get().homeRegion : null) || {};
            if (hr.reg && hr.sub) applyLiveRegionToCurrentService(hr.reg, hr.sub);
          }
        }, 650);
      }
      var savedOpPreset = (ss.op && ss.op.sortPreset) || localStorage.getItem("rr_op_sort_preset_v1") || "sortDefault";
      if (savedOpPreset && savedOpPreset !== "sortDefault") {
        var tryApplyOpSort = function (attempt) {
          if (window.sortData && typeof window.rearrange === "function") {
            var regNow = window.selectedRegion || "Seoul";
            var supT = (regNow === "Seoul" || regNow === "Incheon" || regNow === "Gyeonggi" || regNow === "Busan" || regNow === "Daegu" || regNow === "Daejeon" || regNow === "Gwangju");
            var nL = 0, nT = 0, nI = 0, nE = 0;
            if (savedOpPreset === "sortLiving") { nL = 100; nT = supT ? 40 : 0; nI = 40; nE = 20; }
            else if (savedOpPreset === "sortTrans") { nL = 30; nT = 100; nI = 50; nE = 20; }
            else if (savedOpPreset === "sortInfra") { nL = supT ? 20 : 60; nT = supT ? 60 : 0; nI = 100; nE = 20; }
            else if (savedOpPreset === "sortEdu") { nL = supT ? 40 : 50; nT = supT ? 30 : 0; nI = supT ? 30 : 50; nE = 100; }
            else if (savedOpPreset === "sortCustom" && ss.op && ss.op.customWeights) {
              nL = Number(ss.op.customWeights.l || 0);
              nT = supT ? Number(ss.op.customWeights.t || 0) : 0;
              nI = Number(ss.op.customWeights.i || 0);
              nE = Number(ss.op.customWeights.e || 0);
            }
            var tot = nL + (supT ? nT : 0) + nI + nE;
            if (tot > 0 && window.sortSelection !== savedOpPreset) {
              try {
                window.sortSelection = savedOpPreset;
                window.valLiving = nL; window.valTrans = supT ? nT : 0; window.valInfra = nI; window.valEdu = nE;
                window.valLiving_temp = nL; window.valTrans_temp = supT ? nT : 0; window.valInfra_temp = nI; window.valEdu_temp = nE;
                if (typeof window.showWeight === "function") window.showWeight();
                window.rearrange(window.sortData, nL / tot, supT ? (nT / tot) : 0, nI / tot, nE / tot);
                if (typeof window.aptSearch === "function") window.aptSearch();
              } catch (_) {}
            }
          } else if (attempt < 14) {
            setTimeout(function () { tryApplyOpSort(attempt + 1); }, 250);
          }
        };
        setTimeout(function () { tryApplyOpSort(0); }, 700);
      }
      if (ss.op && ss.op.viewMode === "fav") {
        setTimeout(applyOpViewModeLive, 950);
      }
    }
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
    injectOffcanvasSettingsGear();
    bindDataListAutoFilterObserver();
    consumePendingSearchKeyword();
    applyServiceSettingsOnBoot();
    if (window.RealrankusPrefs && typeof window.RealrankusPrefs.onChange === "function") {
      window.RealrankusPrefs.onChange(function (prefs) {
        if (prefs && prefs.homeRegion) {
          try { localStorage.setItem(STORAGE_HOME_REGION, JSON.stringify(prefs.homeRegion)); } catch (_) {}
        }
        applyServiceSettingsOnBoot(true);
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
    getViewMode: function () { return currentViewMode; },
    getServiceSettings: getServiceSettings,
    patchServiceSettings: patchServiceSettings
  };
})();
