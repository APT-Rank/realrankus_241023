/*
 * [RealRankus 업데이트 이력 (2026-12-15 ~ 2026-12-26)]
 * - 2026-12-18: sync bidirectional deletion between error types and debug detail logs / add member management with withdrawn archive and multi-admin accounts / sanitize null indicators; polish Theme/BIZ/radarMap UI and update admin rules snippet
 * - 2026-12-20: show refresh button in mobile filter sheet and add Back button close support
 * - 2026-12-23: 동별 저평가 아파트 찾기 UX 개선 및 단축링크·OG 썸네일 공유 인프라 구축
 * - 2026-12-26: add live auto-refill ticket calculation, unlock distribution, and share vs talk reward separation / 실시간 자동충전 주기 12시간 동기화
 */
/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-07: isolate admin dashboard in /admin and add all-services analytics tracker / add mobile-first UX and Naver OAuth login for admin dashboard / switch admin login and dashboard to modern clear white theme / eliminate mobile horizontal overflow and switch font to Noto Sans KR / fix mobile select height, chart legend spacing, and KO/EN region labels / add PWA install support, 2-line KO/EN regions, and mobile-optimized comment/DB admin
 * - 2026-12-09: surface RTDB permission errors, scope AdminMetrics writes, and complete rules snippet / improve error diagnostics and mobile charts / manage error logs and harden login tracking / add dashboard loading skeletons
 * - 2026-12-10: delay promo strip until list loads, sync mobile filter heights, stack admin error details on mobile
 * - 2026-12-13: fixed sidebar, mobile floating filter sheet, clickable insights, and scroll-top button / collapse mobile nav-links into top-right hamburger menu
 * - 2026-12-14: 신규 5대 서비스 공유하기 이벤트 전체 RRAnalytics 및 Admin 대시보드 연동
 */
(function () {
  "use strict";

  const firebaseConfig = {
    apiKey: "AIzaSyAivJVoqhrDQzuslEAoizhb5ByGhpQGHzE",
    authDomain: "aptrank-cc61b.firebaseapp.com",
    databaseURL: "https://aptrank-cc61b-default-rtdb.firebaseio.com",
    projectId: "aptrank-cc61b",
    storageBucket: "aptrank-cc61b.appspot.com",
    messagingSenderId: "987401326011",
    appId: "1:987401326011:web:d5a08de82a2aa2aed7489e",
    measurementId: "G-LSBHV7N1ND",
  };

  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
  const db = firebase.database();

  // =========================================================================
  // Global State & Caches
  // =========================================================================
  const state = {
    startDate: "",
    endDate: "",
    dates: [],
    prevDates: [],
    activeTab: "overview",
    selectedService: "ALL",
    charts: {},
    errorLogEntries: [],
    deletingErrorLogs: new Set(),
    errorDetailRecords: [],
    deletingErrorDetails: new Set(),
    cache: {
      usersLoaded: false,
      users: {},
      predSharesLoaded: false,
      predShares: {},
      likesLoaded: false,
      complexLikes: {},
      complexMetaLoaded: false,
      complexMeta: {},
      legacyVisitsLoaded: false,
      legacyVisits: null, // { complexCode: { 'YYYY-MM-DD': count } }
      dailyConnection: {}, // date -> snapshot val
      adminMetrics: {}, // date -> snapshot val
      errorDetails: {}, // date -> recent error records
    },
    readErrors: {}, // path -> error message
    computed: {
      regions: [],
      complexes: [],
      viralComplexes: [],
      services: [],
    },
  };

  let rangeRequest = 0;
  let rangeLoading = false;
  let viewRequest = 0;
  let viewLoading = false;
  const scheduledViewUpdates = new Set();

  function updateDashboardLoading() {
    const loading = rangeLoading || viewLoading;
    document.getElementById("dashboardSkeleton").hidden = !loading;
    document.getElementById("dashboardContent").setAttribute("aria-busy", String(loading));
  }

  function scheduleDashboardUpdate(callback) {
    scheduledViewUpdates.add(callback);
    const request = ++viewRequest;
    viewLoading = true;
    updateDashboardLoading();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (request !== viewRequest) return;
      try {
        const callbacks = Array.from(scheduledViewUpdates);
        scheduledViewUpdates.clear();
        callbacks.forEach((update) => update());
      } catch (err) {
        console.error("[AdminDashboard] View update failed:", err);
        showToast("화면을 갱신하지 못했습니다. 다시 시도해 주세요.");
      } finally {
        viewLoading = false;
        updateDashboardLoading();
      }
    }));
  }

  function isCurrentRangeRequest(request) {
    return request === undefined || request === rangeRequest;
  }

  const EXCLUDED_SERVICES = new Set([
    "mbti",
    "play",
    "summary",
    "aptrankBIZ_DS",
    "aptrankBIZ_DS_PriceCal",
    "aptrankBIZ_KT",
    "aptrankBIZ_KT_PriceCal",
  ]);

  const MENU_LABELS = {
    aptrank: "리얼랭커스",
    aptrank_PRICE: "실거래가",
    aptrank_THEME: "테마",
    aptrank_BIZ: "BIZ",
    aptrank_NEWS: "뉴스",
    aptrank_OP: "오피스텔",
    MoneyFlow: "머니플로우",
    cityclass: "시티클래스",
    aptrank_PriceCal: "분양가계산기",
    realplanner: "리얼플래너",
    complex3d: "단지 3D",
    floorplan3d: "평면도 3D",
    radarMap: "레이더맵",
    realReport: "리얼리포트",
    Guider: "가이더 (Guider)",
    en: "영문판 (EN)",
  };

  const ENV_LABELS = {
    pc_web: "PC 웹",
    mobile_web: "모바일 웹",
    app_android: "자체 앱 (Android)",
    app_ios: "자체 앱 (iOS)",
    inapp_kakao: "카카오톡 인앱",
    inapp_naver: "네이버 인앱",
    inapp_insta: "인스타/페북 인앱",
    inapp_other: "기타 인앱",
  };

  const CHANNEL_LABELS = {
    pred_card: "가격예측 카드 공유",
    pred_short: "가격예측 링크 공유",
    compare_short: "단지비교 공유",
    compare_kakao: "단지비교 카카오 공유",
    radar_short: "리얼레이더맵 공유",
    planner_short: "리얼플래너 공유",
    fly3d_short: "리얼fly맵 3D 공유",
    floorplan_short: "3D 평면도 공유",
    biz_short: "리얼랭커스 BIZ 공유",
    cityclass_short: "CityClass 급지지도 공유",
    treemap_short: "CityClass 시총MAP 공유",
    classsummary_short: "CityClass 급지요약 공유",
    gli_short: "고/저평가 분석 공유",
    talk_kakao: "단지톡 카카오 공유",
    talk_copy: "단지톡 링크 복사",
    kakao: "카카오톡 공유",
    native_share: "모바일 네이티브 공유",
    url_copy: "URL 복사",
    fallback_dialog: "공유 팝업 열기",
  };

  // Build Korean + English region label map from ../js/menu_select_box.js
  const REGION_INFO_MAP = {};
  (function buildRegionMap() {
    const groups = [
      ["", typeof inKorea !== "undefined" ? inKorea : null],
      ["서울", typeof inSeoul !== "undefined" ? inSeoul : null],
      ["부산", typeof inBusan !== "undefined" ? inBusan : null],
      ["대구", typeof inDaegu !== "undefined" ? inDaegu : null],
      ["인천", typeof inIncheon !== "undefined" ? inIncheon : null],
      ["광주", typeof inGwangju !== "undefined" ? inGwangju : null],
      ["울산", typeof inUlsan !== "undefined" ? inUlsan : null],
      ["세종", typeof inSejong !== "undefined" ? inSejong : null],
      ["경기", typeof inGyeonggi !== "undefined" ? inGyeonggi : null],
      ["강원", typeof inNewGangwondo !== "undefined" ? inNewGangwondo : null],
      ["충북", typeof inChungcheongbukdo !== "undefined" ? inChungcheongbukdo : null],
      ["충남", typeof inChungcheongnamdo !== "undefined" ? inChungcheongnamdo : null],
      ["전북", typeof inJeollabukdo !== "undefined" ? inJeollabukdo : null],
      ["전남", typeof inJeollanamdo !== "undefined" ? inJeollanamdo : null],
      ["경북", typeof inGyeongsangbukdo !== "undefined" ? inGyeongsangbukdo : null],
      ["경남", typeof inGyeongsangnamdo !== "undefined" ? inGyeongsangnamdo : null],
      ["제주", typeof inJejudo !== "undefined" ? inJejudo : null],
    ];
    groups.forEach(([sido, arr]) => {
      if (!Array.isArray(arr)) return;
      arr.forEach((item) => {
        if (!Array.isArray(item) || item.length < 2) return;
        const ko = sido ? `${sido} ${item[0]}` : String(item[0]);
        const key = String(item[1]);
        const enClean = key.replace(/^\d+_/, "").replace(/_/g, " ");
        REGION_INFO_MAP[key] = { ko, en: enClean };
      });
    });
  })();

  function getRegionDisplay(rawKey) {
    const info = REGION_INFO_MAP[rawKey];
    if (info) return info;
    const enClean = String(rawKey || "").replace(/^\d+_/, "").replace(/_/g, " ");
    return { ko: "", en: enClean || String(rawKey || "") };
  }

  function formatRegionHtml(rawKey) {
    const d = getRegionDisplay(rawKey);
    if (d.ko) {
      return `<div style="line-height:1.3;"><div><strong>${escapeHtml(d.ko)}</strong></div><div style="color:var(--text-muted);font-size:11px;">${escapeHtml(d.en)}</div></div>`;
    }
    return `<strong>${escapeHtml(d.en)}</strong>`;
  }

  function formatRegionText(rawKey) {
    const d = getRegionDisplay(rawKey);
    return d.ko ? `${d.ko} (${d.en})` : d.en;
  }

  // =========================================================================
  // Utility Helpers
  // =========================================================================
  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function formatDate(d) {
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function parseDateStr(str) {
    const parts = str.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function addDays(dateStr, delta) {
    const d = parseDateStr(dateStr);
    d.setDate(d.getDate() + delta);
    return formatDate(d);
  }

  function getDateRangeArray(startStr, endStr) {
    const res = [];
    let cur = parseDateStr(startStr);
    const end = parseDateStr(endStr);
    let guard = 0;
    while (cur <= end && guard < 180) {
      res.push(formatDate(cur));
      cur.setDate(cur.getDate() + 1);
      guard++;
    }
    return res;
  }

  function tsToDateStr(ts) {
    if (!ts) return null;
    const n = Number(ts);
    if (!isFinite(n) || n <= 0) return null;
    const d = new Date(n);
    return formatDate(d);
  }

  function fmtNum(v) {
    const n = Number(v) || 0;
    return n.toLocaleString("ko-KR");
  }

  function fmtPct(v, digits) {
    const n = Number(v) || 0;
    return n.toFixed(digits !== undefined ? digits : 1) + "%";
  }

  function calcDelta(cur, prev) {
    const c = Number(cur) || 0;
    const p = Number(prev) || 0;
    if (p === 0 && c === 0) return { pct: 0, dir: "flat", text: "0.0%" };
    if (p === 0) return { pct: 100, dir: "up", text: "NEW" };
    const pct = ((c - p) / p) * 100;
    const dir = pct > 0.5 ? "up" : pct < -0.5 ? "down" : "flat";
    const sign = pct > 0 ? "+" : "";
    return { pct, dir, text: sign + pct.toFixed(1) + "%" };
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const box = document.getElementById("toastBox");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toast-item";
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s";
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  function setStatus(text) {
    const el = document.getElementById("loadStatusText");
    if (el) {
      el.textContent = text;
      el.title = text;
    }
  }

  async function copyErrorDetail(index) {
    const entry = Number.isInteger(index) ? state.errorDetailRecords[index] : null;
    if (!entry) {
      console.warn("[AdminDashboard] Error detail no longer available:", index);
      showToast("로그를 찾을 수 없습니다. 새로고침해 주세요.");
      return;
    }
    if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
      console.warn("[AdminDashboard] Clipboard API unavailable");
      showToast("클립보드를 사용할 수 없습니다. HTTPS와 브라우저 권한을 확인해 주세요.");
      return;
    }
    const timestamp = Number(entry.record.timestamp);
    const date = new Date(timestamp);
    const occurredAt = Number.isFinite(timestamp) && timestamp > 0 && !Number.isNaN(date.getTime())
      ? date.toISOString() : null;
    try {
      await navigator.clipboard.writeText(JSON.stringify({
        log_date: entry.date,
        log_id: entry.id,
        occurred_at_utc: occurredAt,
        record: entry.record,
      }, null, 2));
      showToast("오류 로그를 복사했습니다.");
    } catch (err) {
      console.warn("[AdminDashboard] Error detail copy failed:", err);
      showToast("로그 복사에 실패했습니다. 브라우저 권한을 확인해 주세요.");
    }
  }

  // 2026-12-18: [원인] '에러 유형/메시지'와 '디버그 상세 내용' 삭제가 별도 동작해 한쪽을 지워도 다른 쪽에 잔여 스택이 남는 불일치 발생
  // -> [개선] analytics_tracker.js와 동일한 키 정규화 헬퍼(deriveErrorAggregateKey)를 도입해 양방향 동시 삭제/감소 연동
  function sanitizeErrorKey(raw, maxLen) {
    const s = String(raw == null ? "" : raw)
      .trim()
      .replace(/[.#$\[\]\/\\]/g, "_")
      .replace(/\s+/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!s) return "unknown";
    return s.slice(0, maxLen || 60);
  }

  function deriveErrorAggregateKey(rec) {
    if (!rec || typeof rec !== "object") return "";
    const svc = sanitizeErrorKey(rec.service || "unknown", 32);
    const tag = sanitizeErrorKey(rec.tag || "ERR", 24);
    const msg = String(rec.message || "message omitted").slice(0, 44);
    return sanitizeErrorKey(`${svc}_${tag}:${msg}`, 60);
  }

  async function deleteErrorDetail(index) {
    const entry = Number.isInteger(index) ? state.errorDetailRecords[index] : null;
    if (!entry) {
      console.warn("[AdminDashboard] Error detail no longer available:", index);
      showToast("로그를 찾을 수 없습니다. 새로고침해 주세요.");
      return;
    }
    const key = `${entry.date}/${entry.id}`;
    if (state.deletingErrorDetails.has(key)) return;
    if (!window.confirm("이 상세 로그를 영구 삭제하시겠습니까?\n연동된 에러 유형/메시지 집계 건수도 함께 감소(또는 삭제)됩니다.")) return;

    state.deletingErrorDetails.add(key);
    renderErrorDetails();
    try {
      const aggKey = deriveErrorAggregateKey(entry.record);
      const updates = {};
      updates[`error_details/${key}`] = null;

      // 연동된 daily/{date}/errors/{aggKey} 집계 건수도 1 감소 (0 이하가 되면 키 삭제)
      const daily = state.cache.adminMetrics[entry.date];
      if (aggKey && daily && daily.errors && Object.prototype.hasOwnProperty.call(daily.errors, aggKey)) {
        const curCount = Number(daily.errors[aggKey]) || 0;
        const nextCount = curCount - 1;
        updates[`daily/${entry.date}/errors/${aggKey}`] = nextCount > 0 ? nextCount : null;
      }

      await db.ref("AdminMetrics").update(updates);

      const cached = state.cache.errorDetails[entry.date];
      if (cached) delete cached[entry.id];
      if (aggKey && daily && daily.errors && Object.prototype.hasOwnProperty.call(daily.errors, aggKey)) {
        const nextCount = (Number(daily.errors[aggKey]) || 0) - 1;
        if (nextCount > 0) daily.errors[aggKey] = nextCount;
        else delete daily.errors[aggKey];
      }
      showToast("상세 로그와 연동된 에러 유형 집계를 함께 정리했습니다.");
    } catch (err) {
      console.warn("[AdminDashboard] Error detail delete failed:", err && (err.code || err.message) || err);
      showToast("상세 로그 삭제에 실패했습니다. RTDB 권한과 연결을 확인해 주세요.");
    } finally {
      state.deletingErrorDetails.delete(key);
      renderAll();
    }
  }

  async function deleteErrorLog(index) {
    const entry = Number.isInteger(index) ? state.errorLogEntries[index] : null;
    if (!entry || !state.dates.length) {
      console.warn("[AdminDashboard] Error aggregate no longer available:", index);
      showToast("에러 집계를 찾을 수 없습니다. 새로고침해 주세요.");
      return;
    }
    const key = entry[0];
    if (state.deletingErrorLogs.has(key)) return;
    const dates = state.dates.slice();
    if (!window.confirm(`선택 기간(${dates[0]} ~ ${dates[dates.length - 1]})의 이 에러 유형 집계와\n연동된 디버그 상세 로그를 모두 영구 삭제하시겠습니까?`)) return;

    state.deletingErrorLogs.add(key);
    renderErrorLogs(aggregatePeriod(state.dates).errorTotals);

    const updates = {};
    const matchedDetails = [];
    dates.forEach((date) => {
      updates[`daily/${date}/errors/${key}`] = null;
      const detailsMap = state.cache.errorDetails[date];
      if (detailsMap && typeof detailsMap === "object") {
        Object.entries(detailsMap).forEach(([id, rec]) => {
          if (deriveErrorAggregateKey(rec) === key) {
            updates[`error_details/${date}/${id}`] = null;
            matchedDetails.push([date, id]);
          }
        });
      }
    });

    try {
      await db.ref("AdminMetrics").update(updates);
    } catch (err) {
      console.warn("[AdminDashboard] Error aggregate delete failed:", err && (err.code || err.message) || err);
      state.deletingErrorLogs.delete(key);
      renderErrorLogs(aggregatePeriod(state.dates).errorTotals);
      showToast("에러 집계 삭제에 실패했습니다. RTDB 권한과 연결을 확인해 주세요.");
      return;
    }

    dates.forEach((date) => {
      const daily = state.cache.adminMetrics[date];
      if (daily && daily.errors) delete daily.errors[key];
    });
    matchedDetails.forEach(([date, id]) => {
      if (state.cache.errorDetails[date]) delete state.cache.errorDetails[date][id];
    });

    state.deletingErrorLogs.delete(key);
    renderAll();
    showToast(`에러 유형 집계와 연동된 상세 로그 ${matchedDetails.length}건을 함께 삭제했습니다.`);
  }

  function isMobileViewport() {
    return typeof window !== "undefined" && window.innerWidth <= 768;
  }

  const CHART_THEME = {
    tooltip: {
      appendToBody: true,
      confine: false,
      className: "rr-chart-tooltip",
      padding: 8,
      textStyle: { fontSize: 12 },
      enterable: true,
      extraCssText: "z-index:110;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;",
    },
  };

  function getOrCreateChart(id) {
    const dom = document.getElementById(id);
    if (!dom) return null;
    if (!state.charts[id]) {
      const tooltip = {
        ...CHART_THEME.tooltip,
        position: (point, params, tooltipDom, rect, size) => {
          const chartRect = dom.getBoundingClientRect();
          const x = Math.max(8 - chartRect.left, Math.min(point[0] + 12, window.innerWidth - 8 - chartRect.left - size.contentSize[0]));
          const y = Math.max(8 - chartRect.top, Math.min(point[1] + 12, window.innerHeight - 8 - chartRect.top - size.contentSize[1]));
          return [x, y];
        },
      };
      state.charts[id] = echarts.init(dom, { tooltip }, { renderer: "canvas" });
    }
    return state.charts[id];
  }

  function renderChartLegend(containerId, chart, data, seriesMode = false) {
    const container = document.getElementById(containerId);
    container.replaceChildren();
    data.forEach((item, index) => {
      const button = document.createElement("button");
      const swatch = document.createElement("span");
      const label = document.createElement("span");
      button.type = "button";
      button.setAttribute("aria-pressed", "true");
      swatch.className = "chart-legend-swatch";
      const finder = seriesMode ? { seriesIndex: index } : { seriesIndex: 0, dataIndex: index };
      swatch.style.backgroundColor = chart.getVisual(finder, "color");
      swatch.setAttribute("aria-hidden", "true");
      label.textContent = item.name;
      button.append(swatch, label);
      button.addEventListener("click", () => {
        chart.dispatchAction({ type: "legendToggleSelect", name: item.name });
        const selected = chart.getOption().legend[0].selected || {};
        button.setAttribute("aria-pressed", String(selected[item.name] !== false));
      });
      container.appendChild(button);
    });
  }

  function resizeVisibleCharts() {
    Object.keys(state.charts).forEach((id) => {
      const ch = state.charts[id];
      if (ch && !ch.isDisposed()) {
        try { ch.resize(); } catch (e) {}
      }
    });
  }

  function exportCsv(filename, headers, rows) {
    const esc = (val) => {
      const s = String(val == null ? "" : val).replace(/"/g, '""');
      return '"' + s + '"';
    };
    const lines = [headers.map(esc).join(",")].concat(
      rows.map((r) => r.map(esc).join(","))
    );
    const bom = "\uFEFF";
    const blob = new Blob([bom + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // =========================================================================
  // Auth Guard
  // =========================================================================
  firebase.auth().onAuthStateChanged((user) => {
    const expectedUid = typeof auth_uid !== "undefined" ? auth_uid : "";
    const allowed = typeof isAllowedAdminUser === "function"
      ? isAllowedAdminUser(user)
      : (!!user && user.uid === expectedUid);

    if (!allowed) {
      window.location.replace("./index.html");
      return;
    }

    document.getElementById("adminEmailBadge").textContent = user.email;
    document.getElementById("authGate").style.display = "none";
    document.getElementById("dashboardApp").style.display = "block";
    initDashboard();
  });

  // =========================================================================
  // Initialization & Event Wiring
  // =========================================================================
  function initDashboard() {
    bindUIEvents();
    setupPwaInstall();
    populateSecurityRulesSnippet();
    applyPreset("7d");
  }

  function setupPwaInstall() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {});
    }
    const installBtn = document.getElementById("btnInstallPwa");
    if (!installBtn) return;

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    if (isStandalone) return;

    let deferredPrompt = null;
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredPrompt = e;
      installBtn.style.display = "inline-flex";
    });

    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || "");
    if (isIOS) {
      installBtn.style.display = "inline-flex";
    }

    installBtn.addEventListener("click", async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const res = await deferredPrompt.userChoice;
        if (res && res.outcome === "accepted") {
          installBtn.style.display = "none";
          showToast("리얼랭커스 Admin 앱이 설치되었습니다.");
        }
        deferredPrompt = null;
      } else if (isIOS) {
        showToast("Safari 하단 [공유] 버튼 → [홈 화면에 추가]를 누르면 앱으로 설치됩니다.");
      } else {
        showToast("브라우저 주소창 우측의 설치 아이콘 또는 메뉴 → '앱 설치'를 이용해 주세요.");
      }
    });
  }

  function syncTopbarHeightVar() {
    const topbar = document.querySelector(".topbar");
    if (topbar) {
      const h = Math.ceil(topbar.getBoundingClientRect().height || topbar.offsetHeight || 54);
      document.documentElement.style.setProperty("--topbar-height", h + "px");
    }
    const filterBar = document.getElementById("filterBar");
    if (filterBar && window.innerWidth > 768) {
      const fh = Math.ceil(filterBar.getBoundingClientRect().height || filterBar.offsetHeight || 54);
      document.documentElement.style.setProperty("--filterbar-height", fh + "px");
    } else {
      document.documentElement.style.setProperty("--filterbar-height", "0px");
    }
    const sidebar = document.querySelector(".dashboard-sidebar");
    if (sidebar && window.innerWidth <= 1024) {
      const sh = Math.ceil(sidebar.getBoundingClientRect().height || sidebar.offsetHeight || 48);
      document.documentElement.style.setProperty("--mobile-sidebar-height", sh + "px");
    }
  }

  function syncMobileFilterSummary() {
    const summaryEl = document.getElementById("mobileFilterSummary");
    if (!summaryEl) return;
    const activePreset = document.querySelector("#datePresets .preset-btn.active");
    let dateLabel = "";
    if (activePreset) {
      dateLabel = activePreset.textContent.trim();
    } else {
      const s = (document.getElementById("startDate") || {}).value || state.startDate || "";
      const e = (document.getElementById("endDate") || {}).value || state.endDate || "";
      if (s && e) {
        dateLabel = s === e ? s.slice(5) : s.slice(5) + "~" + e.slice(5);
      } else {
        dateLabel = "기간 선택";
      }
    }
    const svcKey = state.selectedService || "ALL";
    const svcLabel = svcKey === "ALL" ? "전체" : (MENU_LABELS[svcKey] || svcKey);
    summaryEl.textContent = dateLabel + " / " + svcLabel;
  }

  let _mobileFilterSheetHistoryPushed = false;

  function setMobileFilterSheetOpen(open, fromPopState) {
    const bar = document.getElementById("filterBar");
    const backdrop = document.getElementById("mobileFilterBackdrop");
    const floating = document.getElementById("mobileFloatingFilter");
    if (!bar) return;
    const wasOpen = bar.classList.contains("is-sheet-open");
    const nextOpen = !!open;
    bar.classList.toggle("is-sheet-open", nextOpen);
    if (backdrop) backdrop.classList.toggle("is-open", nextOpen);
    if (floating) floating.classList.toggle("is-sheet-open", nextOpen);

    if (nextOpen && !wasOpen) {
      if (!_mobileFilterSheetHistoryPushed && window.history && typeof window.history.pushState === "function") {
        window.history.pushState({ adminFilterSheet: true }, "");
        _mobileFilterSheetHistoryPushed = true;
      }
    } else if (!nextOpen && wasOpen) {
      if (fromPopState) {
        _mobileFilterSheetHistoryPushed = false;
      } else if (_mobileFilterSheetHistoryPushed) {
        _mobileFilterSheetHistoryPushed = false;
        if (window.history && typeof window.history.back === "function") {
          window.history.back();
        }
      }
    }
  }

  window.addEventListener("popstate", () => {
    const bar = document.getElementById("filterBar");
    if (bar && bar.classList.contains("is-sheet-open")) {
      setMobileFilterSheetOpen(false, true);
    }
  });

  function switchDashboardTab(tab, options) {
    if (!tab) return;
    const opts = options || {};
    Object.values(state.charts).forEach((chart) => {
      try { chart.dispatchAction({ type: "hideTip" }); } catch (e) {}
    });
    state.activeTab = tab;
    let activeBtn = null;
    document.querySelectorAll("#viewTabs .tab-btn").forEach((b) => {
      const isMatch = b.dataset.tab === tab;
      b.classList.toggle("active", isMatch);
      if (isMatch) activeBtn = b;
    });
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    const targetPanel = document.getElementById("tab-" + tab);
    if (targetPanel) targetPanel.classList.add("active");

    if (activeBtn && window.innerWidth <= 1024 && typeof activeBtn.scrollIntoView === "function") {
      activeBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
    scheduleDashboardUpdate(resizeVisibleCharts);

    if (opts.scrollTarget) {
      window.requestAnimationFrame(() => {
        const rawEl = document.querySelector(opts.scrollTarget);
        const cardEl = rawEl ? (rawEl.closest(".panel-card") || rawEl) : targetPanel;
        if (!cardEl) return;
        const topbar = document.querySelector(".topbar");
        const filterBar = document.getElementById("filterBar");
        const sidebar = document.querySelector(".dashboard-sidebar");
        const filterH = window.innerWidth > 768 && filterBar ? filterBar.offsetHeight : 0;
        const offset = (topbar ? topbar.offsetHeight : 54) + filterH + (window.innerWidth <= 1024 && sidebar ? sidebar.offsetHeight : 0) + 14;
        const top = Math.max(0, cardEl.getBoundingClientRect().top + window.scrollY - offset);
        window.scrollTo({ top, behavior: "smooth" });
        cardEl.classList.remove("insight-target-flash");
        void cardEl.offsetWidth;
        cardEl.classList.add("insight-target-flash");
      });
    } else if (opts.scrollTop) {
      const mainCol = document.querySelector(".dashboard-main-col");
      if (mainCol) {
        const topbar = document.querySelector(".topbar");
        const filterBar = document.getElementById("filterBar");
        const sidebar = document.querySelector(".dashboard-sidebar");
        const filterH = window.innerWidth > 768 && filterBar ? filterBar.offsetHeight : 0;
        const offset = (topbar ? topbar.offsetHeight : 54) + filterH + (window.innerWidth <= 1024 && sidebar ? sidebar.offsetHeight : 0) + 10;
        const targetTop = Math.max(0, mainCol.getBoundingClientRect().top + window.scrollY - offset);
        if (window.scrollY > targetTop + 40) {
          window.scrollTo({ top: targetTop, behavior: "smooth" });
        }
      }
    }
  }

  function bindUIEvents() {
    syncTopbarHeightVar();
    window.addEventListener("resize", syncTopbarHeightVar);

    // Date presets
    document.querySelectorAll("#datePresets .preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#datePresets .preset-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        applyPreset(btn.dataset.range);
        syncMobileFilterSummary();
        setMobileFilterSheetOpen(false);
      });
    });

    document.getElementById("btnApplyRange").addEventListener("click", () => {
      const s = document.getElementById("startDate").value;
      const e = document.getElementById("endDate").value;
      if (!s || !e || s > e) {
        showToast("올바른 시작일과 종료일을 선택해 주세요.");
        return;
      }
      document.querySelectorAll("#datePresets .preset-btn").forEach((b) => b.classList.remove("active"));
      loadRangeData(s, e, false);
      syncMobileFilterSummary();
      setMobileFilterSheetOpen(false);
    });

    document.getElementById("btnRefreshAll").addEventListener("click", () => {
      // Clear date caches so fresh data is pulled
      state.cache.dailyConnection = {};
      state.cache.adminMetrics = {};
      state.cache.errorDetails = {};
      state.cache.predSharesLoaded = false;
      state.cache.usersLoaded = false;
      state.cache.complexMetaLoaded = false;
      loadRangeData(state.startDate, state.endDate, true);
      setMobileFilterSheetOpen(false);
    });

    // Mobile floating filter capsule & sheet
    const btnOpenFilter = document.getElementById("btnOpenFilterSheet");
    const btnCloseFilter = document.getElementById("btnCloseFilterSheet");
    const filterBackdrop = document.getElementById("mobileFilterBackdrop");
    const btnMobileRefresh = document.getElementById("btnMobileRefresh");
    if (btnOpenFilter) {
      btnOpenFilter.addEventListener("click", () => {
        const bar = document.getElementById("filterBar");
        setMobileFilterSheetOpen(!(bar && bar.classList.contains("is-sheet-open")));
      });
    }
    if (btnCloseFilter) {
      btnCloseFilter.addEventListener("click", () => setMobileFilterSheetOpen(false));
    }
    if (filterBackdrop) {
      filterBackdrop.addEventListener("click", () => setMobileFilterSheetOpen(false));
    }
    if (btnMobileRefresh) {
      btnMobileRefresh.addEventListener("click", () => {
        const refreshBtn = document.getElementById("btnRefreshAll");
        if (refreshBtn) refreshBtn.click();
      });
    }
    // Mobile top-right hamburger menu for nav-links
    const btnMobileNavMenu = document.getElementById("btnMobileNavMenu");
    const adminNavLinks = document.getElementById("adminNavLinks");
    const setMobileNavMenuOpen = (open) => {
      if (!btnMobileNavMenu || !adminNavLinks) return;
      adminNavLinks.classList.toggle("is-menu-open", !!open);
      btnMobileNavMenu.classList.toggle("is-open", !!open);
      btnMobileNavMenu.setAttribute("aria-expanded", open ? "true" : "false");
      const icon = btnMobileNavMenu.querySelector("i");
      if (icon) {
        icon.className = open ? "fa-solid fa-xmark" : "fa-solid fa-bars";
      }
    };
    if (btnMobileNavMenu && adminNavLinks) {
      btnMobileNavMenu.addEventListener("click", (ev) => {
        ev.stopPropagation();
        setMobileNavMenuOpen(!adminNavLinks.classList.contains("is-menu-open"));
      });
      adminNavLinks.addEventListener("click", (ev) => {
        if (ev.target.closest(".nav-pill")) {
          setMobileNavMenuOpen(false);
        }
      });
      document.addEventListener("click", (ev) => {
        if (!adminNavLinks.classList.contains("is-menu-open")) return;
        if (!adminNavLinks.contains(ev.target) && !btnMobileNavMenu.contains(ev.target)) {
          setMobileNavMenuOpen(false);
        }
      });
    }

    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        setMobileFilterSheetOpen(false);
        setMobileNavMenuOpen(false);
      }
    });
    window.requestAnimationFrame(syncTopbarHeightVar);
    const svcSelect = document.getElementById("serviceFilter");
    if (svcSelect) {
      svcSelect.addEventListener("change", () => {
        syncMobileFilterSummary();
      });
    }
    syncMobileFilterSummary();

    // Tabs
    document.querySelectorAll("#viewTabs .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchDashboardTab(btn.dataset.tab, { scrollTop: true });
      });
    });

    // Insight accordion toggle (mobile default open, collapsible)
    const btnToggleInsight = document.getElementById("btnToggleInsight");
    const insightAccordion = document.getElementById("insightAccordion");
    if (btnToggleInsight && insightAccordion) {
      btnToggleInsight.addEventListener("click", () => {
        const collapsed = insightAccordion.classList.toggle("is-collapsed");
        btnToggleInsight.setAttribute("aria-expanded", collapsed ? "false" : "true");
      });
    }

    // Mobile scroll-to-top floating button
    const btnMobileScrollTop = document.getElementById("btnMobileScrollTop");
    if (btnMobileScrollTop) {
      btnMobileScrollTop.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    // Insight strip click navigation
    const insightStrip = document.getElementById("insightStrip");
    if (insightStrip) {
      insightStrip.addEventListener("click", (ev) => {
        const chip = ev.target.closest(".insight-chip[data-action], .insight-chip[data-tab]");
        if (!chip) return;
        const action = chip.dataset.action || "";
        if (action === "securityModal") {
          const secModal = document.getElementById("securityModal");
          if (secModal) secModal.classList.add("open");
          return;
        }
        const tab = chip.dataset.tab;
        const target = chip.dataset.target || "";
        if (tab) {
          switchDashboardTab(tab, { scrollTarget: target || undefined, scrollTop: !target });
        }
      });
    }

    // Logout
    document.getElementById("btnLogout").addEventListener("click", () => {
      firebase.auth().signOut().then(() => {
        window.location.replace("./index.html");
      });
    });

    // Security Rules Modal
    const modal = document.getElementById("securityModal");
    document.getElementById("btnSecurityGuide").addEventListener("click", () => modal.classList.add("open"));
    document.getElementById("btnCloseSecurityModal").addEventListener("click", () => modal.classList.remove("open"));
    modal.addEventListener("click", (ev) => {
      if (ev.target === modal) modal.classList.remove("open");
    });
    document.getElementById("btnCopyRules").addEventListener("click", () => {
      const txt = document.getElementById("rtdbRulesSnippet").textContent;
      navigator.clipboard.writeText(txt).then(() => showToast("RTDB 보안 규칙이 클립보드에 복사되었습니다."));
    });
    document.getElementById("tbodyErrorDetails").addEventListener("click", (ev) => {
      const button = ev.target.closest("button[data-error-index], button[data-delete-error-index]");
      if (!button) return;
      if (button.dataset.deleteErrorIndex !== undefined) deleteErrorDetail(Number(button.dataset.deleteErrorIndex));
      else copyErrorDetail(Number(button.dataset.errorIndex));
    });
    document.getElementById("tbodyErrorLogs").addEventListener("click", (ev) => {
      const button = ev.target.closest("button[data-delete-error-log-index]");
      if (button) deleteErrorLog(Number(button.dataset.deleteErrorLogIndex));
    });

    // Table filters
    document.getElementById("serviceFilter").addEventListener("change", (ev) => {
      state.selectedService = ev.target.value || "ALL";
      scheduleDashboardUpdate(renderAll);
    });
    document.getElementById("regionSearchInput").addEventListener("input", renderRegionTable);
    document.getElementById("complexSearchInput").addEventListener("input", renderComplexTable);
    document.getElementById("complexSortSelect").addEventListener("change", renderComplexTable);

    // CSV exports
    document.getElementById("btnExportServicesCsv").addEventListener("click", () => {
      const rows = state.computed.services.map((s, i) => [
        i + 1, s.label, s.key, s.pv, s.sharePct.toFixed(1) + "%", s.dailyAvg, s.prevPv, s.delta.text, s.shares, s.inapp, s.errors
      ]);
      exportCsv(`realrankus_all_services_${state.startDate}_${state.endDate}.csv`,
        ["순위", "서비스명", "키", "기간접속(PV)", "비중", "일평균", "이전기간접속", "증감률", "공유수", "인앱진입", "에러수"], rows);
    });

    document.getElementById("btnExportRegionCsv").addEventListener("click", () => {
      const rows = state.computed.regions.map((r, i) => [
        i + 1, r.name, r.aptrank, r.price, r.total, r.prevTotal, r.delta.text
      ]);
      exportCsv(`realrankus_regions_${state.startDate}_${state.endDate}.csv`,
        ["순위", "지역", "리얼랭커스", "실거래가", "합계", "이전기간합계", "증감률"], rows);
    });

    document.getElementById("btnExportViralComplexCsv").addEventListener("click", () => {
      const rows = state.computed.viralComplexes.map((c, i) => [
        i + 1, c.aptName, c.areaLabel, c.shares, c.visitors, c.ratio.toFixed(2)
      ]);
      exportCsv(`realrankus_viral_complexes_${state.startDate}_${state.endDate}.csv`,
        ["순위", "단지명", "평형", "공유수", "지인유입", "공유당유입"], rows);
    });

    const btnExportViralSvc = document.getElementById("btnExportViralServiceCsv");
    if (btnExportViralSvc) {
      btnExportViralSvc.addEventListener("click", () => {
        const rows = (state.computed.viralServices || []).map((s) => [
          s.label, s.shares, s.visits, s.kFactor.toFixed(2), s.sharePct.toFixed(1) + "%"
        ]);
        exportCsv(`realrankus_viral_services_${state.startDate}_${state.endDate}.csv`,
          ["서비스", "공유생성", "링크유입", "유입/공유(K)", "공유비중"], rows);
      });
    }

    document.getElementById("btnExportComplexCsv").addEventListener("click", () => {
      const rows = state.computed.complexes.map((c, i) => [
        i + 1, c.name, c.code, c.region, c.views, c.prevViews, c.delta.text, c.shares, c.visitors, c.likes
      ]);
      exportCsv(`realrankus_complex_demand_${state.startDate}_${state.endDate}.csv`,
        ["순위", "단지명", "코드", "지역", "기간조회수", "이전기간조회수", "증감률", "공유수", "지인유입", "누적좋아요"], rows);
    });

    // On-demand legacy visit scan
    document.getElementById("btnScanLegacyVisits").addEventListener("click", scanLegacyVisits);

    let mobileViewport = isMobileViewport();
    const updateChartLayout = () => {
      if (mobileViewport !== isMobileViewport()) {
        mobileViewport = isMobileViewport();
        renderAll();
      }
      resizeVisibleCharts();
    };
    window.addEventListener("resize", updateChartLayout);
    window.addEventListener("orientationchange", () => {
      setTimeout(updateChartLayout, 250);
    });
  }

  function applyPreset(preset) {
    const todayStr = formatDate(new Date());
    let startStr = todayStr;
    let endStr = todayStr;

    if (preset === "yesterday") {
      startStr = addDays(todayStr, -1);
      endStr = startStr;
    } else if (preset === "7d") {
      startStr = addDays(todayStr, -6);
    } else if (preset === "14d") {
      startStr = addDays(todayStr, -13);
    } else if (preset === "30d") {
      startStr = addDays(todayStr, -29);
    }

    document.getElementById("startDate").value = startStr;
    document.getElementById("endDate").value = endStr;
    loadRangeData(startStr, endStr, false);
  }

  // =========================================================================
  // Data Fetching Layer
  // =========================================================================
  async function fetchDateNodes(dates, request) {
    const dcPromises = dates.map(async (d) => {
      if (state.cache.dailyConnection[d] !== undefined) return;
      try {
        const snap = await db.ref("DailyConnection/" + d).once("value");
        if (!isCurrentRangeRequest(request)) return;
        state.cache.dailyConnection[d] = snap.val() || null;
      } catch (e) {
        if (!isCurrentRangeRequest(request)) return;
        state.cache.dailyConnection[d] = null;
      }
    });

    const amPromises = dates.map(async (d) => {
      if (state.cache.adminMetrics[d] !== undefined) return;
      try {
        const snap = await db.ref("AdminMetrics/daily/" + d).once("value");
        if (!isCurrentRangeRequest(request)) return;
        state.cache.adminMetrics[d] = snap.val() || null;
        delete state.readErrors["AdminMetrics/daily"];
      } catch (e) {
        if (!isCurrentRangeRequest(request)) return;
        console.warn("[AdminDashboard] AdminMetrics/daily/" + d + " read failed:", e && (e.code || e.message) || e);
        state.readErrors["AdminMetrics/daily"] = (e && (e.code || e.message)) || "read_failed";
        state.cache.adminMetrics[d] = null;
      }
    });

    await Promise.all([...dcPromises, ...amPromises]);
  }

  async function fetchErrorDetails(dates, request) {
    await Promise.all(dates.map(async (d) => {
      if (state.cache.errorDetails[d] !== undefined) return;
      try {
        const snap = await db.ref("AdminMetrics/error_details/" + d).orderByKey().limitToLast(100).once("value");
        if (!isCurrentRangeRequest(request)) return;
        state.cache.errorDetails[d] = snap.val() || {};
      } catch (e) {
        if (!isCurrentRangeRequest(request)) return;
        console.warn("[AdminDashboard] error details read failed:", d, e && (e.code || e.message) || e);
        state.cache.errorDetails[d] = null;
      }
    }));
  }

  async function ensureStaticCollections(request) {
    const tasks = [];

    if (!state.cache.predSharesLoaded) {
      tasks.push(
        db.ref("pred_shares").once("value").then((snap) => {
          if (!isCurrentRangeRequest(request)) return;
          state.cache.predShares = snap.val() || {};
          state.cache.predSharesLoaded = true;
          delete state.readErrors["pred_shares"];
        }).catch((e) => {
          if (!isCurrentRangeRequest(request)) return;
          console.warn("[AdminDashboard] pred_shares read failed:", e && (e.code || e.message) || e);
          state.readErrors["pred_shares"] = (e && (e.code || e.message)) || "read_failed";
          state.cache.predShares = {};
          state.cache.predSharesLoaded = true;
        })
      );
    }

    if (!state.cache.usersLoaded) {
      tasks.push(
        db.ref("users_moved").once("value").then((snap) => {
          if (!isCurrentRangeRequest(request)) return;
          state.cache.users = snap.val() || {};
          state.cache.usersLoaded = true;
          delete state.readErrors["users_moved"];
        }).catch((e) => {
          if (!isCurrentRangeRequest(request)) return;
          console.warn("[AdminDashboard] users_moved read failed:", e && (e.code || e.message) || e);
          state.readErrors["users_moved"] = (e && (e.code || e.message)) || "read_failed";
          state.cache.users = {};
          state.cache.usersLoaded = true;
        })
      );
    }

    if (!state.cache.complexMetaLoaded) {
      tasks.push(
        db.ref("AdminMetrics/complex_meta").once("value").then((snap) => {
          if (!isCurrentRangeRequest(request)) return;
          state.cache.complexMeta = snap.val() || {};
          state.cache.complexMetaLoaded = true;
          delete state.readErrors["AdminMetrics/complex_meta"];
        }).catch((e) => {
          if (!isCurrentRangeRequest(request)) return;
          console.warn("[AdminDashboard] AdminMetrics/complex_meta read failed:", e && (e.code || e.message) || e);
          state.readErrors["AdminMetrics/complex_meta"] = (e && (e.code || e.message)) || "read_failed";
          state.cache.complexMeta = {};
          state.cache.complexMetaLoaded = true;
        })
      );
    }

    if (!state.cache.likesLoaded) {
      tasks.push(
        db.ref("realrankus_complex_like_total").once("value").then((snap) => {
          if (!isCurrentRangeRequest(request)) return;
          state.cache.complexLikes = snap.val() || {};
          state.cache.likesLoaded = true;
          delete state.readErrors["realrankus_complex_like_total"];
        }).catch((e) => {
          if (!isCurrentRangeRequest(request)) return;
          console.warn("[AdminDashboard] realrankus_complex_like_total read failed:", e && (e.code || e.message) || e);
          state.readErrors["realrankus_complex_like_total"] = (e && (e.code || e.message)) || "read_failed";
          state.cache.complexLikes = {};
          state.cache.likesLoaded = true;
        })
      );
    }

    await Promise.all(tasks);
  }

  async function scanLegacyVisits() {
    const btn = document.getElementById("btnScanLegacyVisits");
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 레거시 스캔 중...';
    setStatus("과거 realrankus_visit 스캔 중...");

    try {
      const snap = await db.ref("realrankus_visit").once("value");
      const raw = snap.val() || {};
      const parsed = {};
      Object.keys(raw).forEach((k) => {
        if (k.startsWith("complex_")) {
          const code = k.slice(8);
          parsed[code] = raw[k] || {};
        }
      });
      state.cache.legacyVisits = parsed;
      state.cache.legacyVisitsLoaded = true;
      showToast(`레거시 단지 조회 데이터 ${fmtNum(Object.keys(parsed).length)}개 단지 병합 완료`);
      document.getElementById("complexSourceNote").textContent =
        "신규 날짜 역인덱스(AdminMetrics) + 과거 레거시(realrankus_visit) 병합 표시 중입니다.";
      renderAll();
    } catch (err) {
      console.error(err);
      showToast("레거시 조회수 스캔 중 오류가 발생했습니다.");
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-check"></i> 레거시 병합 완료';
      setStatus("정상 동기화됨");
    }
  }

  async function loadRangeData(startStr, endStr, forceToast) {
    const request = ++rangeRequest;
    rangeLoading = true;
    updateDashboardLoading();
    state.startDate = startStr;
    state.endDate = endStr;
    state.dates = getDateRangeArray(startStr, endStr);
    const span = state.dates.length;
    const prevEnd = addDays(startStr, -1);
    const prevStart = addDays(prevEnd, -(span - 1));
    state.prevDates = getDateRangeArray(prevStart, prevEnd);

    setStatus(`데이터 불러오는 중... (${startStr} ~ ${endStr})`);
    try {
      await Promise.all([
        fetchDateNodes([...state.dates, ...state.prevDates], request),
        fetchErrorDetails(state.dates, request),
        ensureStaticCollections(request),
      ]);
      if (!isCurrentRangeRequest(request)) return;
      renderAll();
      setStatus(`조회 완료 (${span}일간)`);
      document.getElementById("lastUpdatedAt").textContent =
        "갱신 " + new Date().toLocaleTimeString("ko-KR", { hour12: false });
      if (forceToast) showToast("최신 데이터로 새로고침했습니다.");
    } catch (err) {
      if (!isCurrentRangeRequest(request)) return;
      console.error(err);
      setStatus("데이터 로드 오류");
      showToast("일부 데이터를 불러오지 못했습니다.");
    } finally {
      if (isCurrentRangeRequest(request)) {
        rangeLoading = false;
        updateDashboardLoading();
      }
    }
  }

  // =========================================================================
  // Aggregation Engine
  // =========================================================================
  function aggregatePeriod(dates) {
    const dateSet = new Set(dates);
    const menuTotals = {};
    const menuDaily = {}; // menu -> [val per date]
    const totalPvByDate = dates.map(() => 0);
    const regionMap = {}; // region -> { aptrank, price, total }
    const envTotals = {};
    const inappTotals = {};
    const funnelTotals = {};
    const shareChannelTotals = {};
    const shareVisitTotals = {};
    const complexViewTotals = {};
    const userDaily = {
      signup: dates.map(() => 0),
      login: dates.map(() => 0),
    };
    const zeroSearchTotals = {};
    const errorTotals = {};
    const serviceStats = {}; // serviceKey -> { pv, shares, inapp, errors, complex_views, login, signup }

    let totalPv = 0;
    let totalSignups = 0;
    let totalLogins = 0;
    let totalComplexViews = 0;
    let totalPricePredRuns = 0;

    dates.forEach((d, idx) => {
      const dc = state.cache.dailyConnection[d] || {};
      const am = state.cache.adminMetrics[d] || {};

      // 1) DailyConnection menus + regions
      Object.keys(dc).forEach((menu) => {
        if (EXCLUDED_SERVICES.has(menu)) return;
        const node = dc[menu];
        const cnt = Number(node && node.DayCount) || 0;
        if (!menuDaily[menu]) menuDaily[menu] = dates.map(() => 0);
        menuDaily[menu][idx] += cnt;
        menuTotals[menu] = (menuTotals[menu] || 0) + cnt;
        totalPv += cnt;
        totalPvByDate[idx] += cnt;

        if (node && node.region && typeof node.region === "object") {
          Object.keys(node.region).forEach((reg) => {
            const rv = Number(node.region[reg]) || 0;
            if (rv <= 0) return;
            if (!regionMap[reg]) regionMap[reg] = { aptrank: 0, price: 0, total: 0 };
            if (menu === "aptrank") regionMap[reg].aptrank += rv;
            else if (menu === "aptrank_PRICE") regionMap[reg].price += rv;
            regionMap[reg].total += rv;
          });
        }
      });

      // 2) AdminMetrics extra pages + per-service stats
      if (am.pages) {
        Object.keys(am.pages).forEach((pg) => {
          if (EXCLUDED_SERVICES.has(pg)) return;
          const cnt = Number(am.pages[pg]) || 0;
          if (!dc[pg]) {
            if (!menuDaily[pg]) menuDaily[pg] = dates.map(() => 0);
            menuDaily[pg][idx] += cnt;
            menuTotals[pg] = (menuTotals[pg] || 0) + cnt;
            totalPv += cnt;
            totalPvByDate[idx] += cnt;
          }
        });
      }

      if (am.service_stats) {
        Object.keys(am.service_stats).forEach((svc) => {
          if (EXCLUDED_SERVICES.has(svc)) return;
          const st = am.service_stats[svc] || {};
          if (!serviceStats[svc]) {
            serviceStats[svc] = { pv: 0, shares: 0, inapp: 0, errors: 0, complex_views: 0, login: 0, signup: 0 };
          }
          serviceStats[svc].pv += Number(st.pv) || 0;
          serviceStats[svc].shares += Number(st.shares) || 0;
          serviceStats[svc].inapp += Number(st.inapp) || 0;
          serviceStats[svc].errors += Number(st.errors) || 0;
          serviceStats[svc].complex_views += Number(st.complex_views) || 0;
          serviceStats[svc].login += Number(st.login) || 0;
          serviceStats[svc].signup += Number(st.signup) || 0;
        });
      }

      // 3) Environment
      if (am.env) {
        Object.keys(am.env).forEach((k) => {
          envTotals[k] = (envTotals[k] || 0) + (Number(am.env[k]) || 0);
        });
      }

      // 4) In-app escape
      if (am.inapp) {
        Object.keys(am.inapp).forEach((k) => {
          inappTotals[k] = (inappTotals[k] || 0) + (Number(am.inapp[k]) || 0);
        });
      }

      // 5) Funnel
      if (am.funnel) {
        Object.keys(am.funnel).forEach((k) => {
          const v = Number(am.funnel[k]) || 0;
          funnelTotals[k] = (funnelTotals[k] || 0) + v;
        });
        totalPricePredRuns += Number(am.funnel.price_pred_run) || 0;
      }

      // 6) Shares (non-pred + pred channels) & short-link visits
      if (am.shares) {
        Object.keys(am.shares).forEach((k) => {
          shareChannelTotals[k] = (shareChannelTotals[k] || 0) + (Number(am.shares[k]) || 0);
        });
      }
      if (am.share_visits) {
        Object.keys(am.share_visits).forEach((k) => {
          shareVisitTotals[k] = (shareVisitTotals[k] || 0) + (Number(am.share_visits[k]) || 0);
        });
      }

      // 7) Complex views (AdminMetrics fast reverse index)
      if (am.complex_views) {
        Object.keys(am.complex_views).forEach((code) => {
          const v = Number(am.complex_views[code]) || 0;
          complexViewTotals[code] = (complexViewTotals[code] || 0) + v;
          totalComplexViews += v;
        });
      }

      // 8) Users daily
      if (am.users) {
        const su = Number(am.users.signup) || 0;
        const li = Number(am.users.login) || 0;
        userDaily.signup[idx] = su;
        userDaily.login[idx] = li;
        totalSignups += su;
        totalLogins += li;
      }

      // 9) Zero search
      if (am.zero_search) {
        Object.keys(am.zero_search).forEach((k) => {
          zeroSearchTotals[k] = (zeroSearchTotals[k] || 0) + (Number(am.zero_search[k]) || 0);
        });
      }

      // 10) Errors
      if (am.errors) {
        Object.keys(am.errors).forEach((k) => {
          errorTotals[k] = (errorTotals[k] || 0) + (Number(am.errors[k]) || 0);
        });
      }
    });

    // Optional merge of legacy realrankus_visit if user scanned it
    if (state.cache.legacyVisitsLoaded && state.cache.legacyVisits) {
      const legacy = state.cache.legacyVisits;
      Object.keys(legacy).forEach((code) => {
        const dayObj = legacy[code];
        let legacySum = 0;
        dates.forEach((d) => {
          if (dayObj[d]) legacySum += Number(dayObj[d]) || 0;
        });
        if (legacySum > 0) {
          // Take max of reverse-index vs legacy so we never double-count
          const prevVal = complexViewTotals[code] || 0;
          if (legacySum > prevVal) {
            totalComplexViews += (legacySum - prevVal);
            complexViewTotals[code] = legacySum;
          }
        }
      });
    }

    // pred_shares aggregation for this date range
    const shareDailyCreated = dates.map(() => 0);
    const shareDailyVisitors = dates.map(() => 0);
    const dateIdxMap = {};
    dates.forEach((d, i) => { dateIdxMap[d] = i; });

    let predShareCount = 0;
    let predCardShareCount = 0;
    let predShortShareCount = 0;
    let activePredShareCount = 0;
    let predVisitorCount = 0;
    let predCardVisitorCount = 0;
    let predShortVisitorCount = 0;
    const viralComplexMap = {};
    const powerSharerMap = {};
    const predSharesByComplex = {};

    Object.keys(state.cache.predShares).forEach((sid) => {
      const rec = state.cache.predShares[sid];
      if (!rec) return;
      const recChan = rec.channel === "pred_short" ? "pred_short" : "pred_card";
      const cDate = tsToDateStr(rec.createdAt);
      const visitorsObj = rec.visitors || {};
      const visitorIds = Object.keys(visitorsObj);

      if (cDate && dateSet.has(cDate)) {
        predShareCount++;
        if (recChan === "pred_short") predShortShareCount++;
        else predCardShareCount++;
        const di = dateIdxMap[cDate];
        shareDailyCreated[di]++;

        const vCount = visitorIds.length;
        if (vCount > 0) activePredShareCount++;

        const cCode = String(rec.searchCode || "");
        const key = (cCode || rec.aptName || "unknown") + "::" + (rec.areaLabel || "");
        if (!viralComplexMap[key]) {
          viralComplexMap[key] = {
            code: cCode,
            aptName: rec.aptName || cCode || "(이름없음)",
            areaLabel: rec.areaLabel || "-",
            shares: 0,
            visitors: 0,
          };
        }
        viralComplexMap[key].shares++;
        viralComplexMap[key].visitors += vCount;

        if (cCode) {
          if (!predSharesByComplex[cCode]) predSharesByComplex[cCode] = { shares: 0, visitors: 0, aptName: rec.aptName || "" };
          predSharesByComplex[cCode].shares++;
          predSharesByComplex[cCode].visitors += vCount;
        }

        if (rec.sharerUid) {
          if (!powerSharerMap[rec.sharerUid]) {
            powerSharerMap[rec.sharerUid] = { uid: rec.sharerUid, shares: 0, visitors: 0 };
          }
          powerSharerMap[rec.sharerUid].shares++;
          powerSharerMap[rec.sharerUid].visitors += vCount;
        }
      }

      // Count visitor clicks by visitor timestamp date
      visitorIds.forEach((vid) => {
        const vDate = tsToDateStr(visitorsObj[vid]);
        if (vDate && dateSet.has(vDate)) {
          predVisitorCount++;
          if (recChan === "pred_short") predShortVisitorCount++;
          else predCardVisitorCount++;
          shareDailyVisitors[dateIdxMap[vDate]]++;
        }
      });
    });

    // Combine pred_shares into share channels if not already tracked (카드 / 링크 채널 구분 유지)
    if (predCardShareCount > 0 && !shareChannelTotals.pred_card) {
      shareChannelTotals.pred_card = predCardShareCount;
    }
    if (predShortShareCount > 0 && !shareChannelTotals.pred_short) {
      shareChannelTotals.pred_short = predShortShareCount;
    }
    const totalSharesAllChannels = Object.values(shareChannelTotals).reduce((a, b) => a + b, 0);
    const totalShareVisitsAll = Object.values(shareVisitTotals).reduce((a, b) => a + b, 0);

    return {
      totalPv,
      totalPvByDate,
      menuTotals,
      menuDaily,
      regionMap,
      envTotals,
      inappTotals,
      funnelTotals,
      shareChannelTotals,
      shareVisitTotals,
      totalSharesAllChannels,
      totalShareVisitsAll,
      predShareCount,
      predCardShareCount,
      predShortShareCount,
      activePredShareCount,
      predVisitorCount,
      predCardVisitorCount,
      predShortVisitorCount,
      shareDailyCreated,
      shareDailyVisitors,
      viralComplexMap,
      powerSharerMap,
      predSharesByComplex,
      complexViewTotals,
      totalComplexViews,
      totalPricePredRuns,
      userDaily,
      totalSignups,
      totalLogins,
      zeroSearchTotals,
      errorTotals,
      serviceStats,
    };
  }

  // =========================================================================
  // Master Render
  // =========================================================================
  function renderAll() {
    const cur = aggregatePeriod(state.dates);
    const prev = aggregatePeriod(state.prevDates);

    renderInsights(cur, prev);
    renderOverview(cur, prev);
    renderTraffic(cur, prev);
    renderViral(cur, prev);
    renderComplexDemand(cur, prev);
    renderUsers(cur, prev);
    renderPainRadar(cur);
    setTimeout(resizeVisibleCharts, 60);
  }

  // =========================================================================
  // Auto Growth & Pain-Point Insights Strip
  // =========================================================================
  function renderInsights(cur, prev) {
    const strip = document.getElementById("insightStrip");
    const chips = [];

    const failedPaths = Object.keys(state.readErrors || {});
    if (failedPaths.length > 0) {
      chips.push({
        cls: "danger",
        icon: "fa-shield-halved",
        action: "securityModal",
        text: `RTDB 읽기 권한 오류(${failedPaths.join(", ")}) — 상단 '보안 규칙' 버튼의 규칙을 Firebase Console에 반영해 주세요`,
      });
    }

    const pvDelta = calcDelta(cur.totalPv, prev.totalPv);
    if (cur.totalPv > 0) {
      const cls = pvDelta.dir === "up" ? "positive" : pvDelta.dir === "down" ? "warning" : "info";
      chips.push({
        cls,
        icon: pvDelta.dir === "up" ? "fa-arrow-trend-up" : "fa-arrow-trend-down",
        tab: "traffic",
        text: `전체 접속량 이전 동기간 대비 ${pvDelta.text} (${fmtNum(cur.totalPv)}회)`,
      });
    }

    const kFactor = cur.predShareCount > 0 ? cur.predVisitorCount / cur.predShareCount : 0;
    if (cur.predShareCount > 0) {
      chips.push({
        cls: kFactor >= 1 ? "positive" : "info",
        icon: "fa-share-nodes",
        tab: "viral",
        text: `가격예측 바이럴 K-Factor ${kFactor.toFixed(2)} (공유 ${fmtNum(cur.predShareCount)}건 → 지인 유입 ${fmtNum(cur.predVisitorCount)}명)`,
      });
    }

    const errSum = Object.values(cur.errorTotals).reduce((a, b) => a + b, 0);
    if (errSum > 0) {
      chips.push({
        cls: "danger",
        icon: "fa-triangle-exclamation",
        tab: "pain",
        target: "#tbodyErrorLogs",
        text: `클라이언트/API 에러 ${fmtNum(errSum)}건 감지 — '페인포인트 레이더' 확인 필요`,
      });
    }

    const zeroSum = Object.values(cur.zeroSearchTotals).reduce((a, b) => a + b, 0);
    if (zeroSum > 0) {
      chips.push({
        cls: "warning",
        icon: "fa-magnifying-glass-minus",
        tab: "pain",
        target: "#tbodyZeroSearch",
        text: `검색 실패(0건) ${fmtNum(zeroSum)}회 발생 — 누락 단지/동의어 보강 기회`,
      });
    }

    if (!state.cache.legacyVisitsLoaded && cur.totalComplexViews === 0) {
      chips.push({
        cls: "info",
        icon: "fa-circle-info",
        tab: "complex",
        text: "신규 트래커(AdminMetrics)는 배포 시점부터 자동 적재됩니다. 과거 단지 조회수는 '4. 단지별 조회'에서 레거시 스캔으로 확인하세요.",
      });
    }

    const accordionEl = document.getElementById("insightAccordion");
    const countBadgeEl = document.getElementById("insightCountBadge");
    if (countBadgeEl) countBadgeEl.textContent = String(chips.length);
    if (accordionEl) accordionEl.style.display = chips.length > 0 ? "" : "none";

    strip.innerHTML = chips
      .map((c) => {
        const attrs = [
          c.action ? `data-action="${escapeHtml(c.action)}"` : "",
          c.tab ? `data-tab="${escapeHtml(c.tab)}"` : "",
          c.target ? `data-target="${escapeHtml(c.target)}"` : "",
        ]
          .filter(Boolean)
          .join(" ");
        return `<button type="button" class="insight-chip ${c.cls} is-clickable" ${attrs}><span>${escapeHtml(c.text)}</span><i class="fa-solid fa-chevron-right insight-arrow" aria-hidden="true"></i></button>`;
      })
      .join("");
    syncMobileFilterSummary();
  }

  // =========================================================================
  // TAB 1: Overview
  // =========================================================================
  function renderOverview(cur, prev) {
    const selSvc = state.selectedService || "ALL";
    const isFiltered = selSvc !== "ALL";
    const span = Math.max(1, state.dates.length);

    // Populate Service Filter dropdown while preserving selection
    const allServiceKeys = new Set([
      ...Object.keys(MENU_LABELS),
      ...Object.keys(cur.menuTotals),
      ...Object.keys(prev.menuTotals),
      ...Object.keys(cur.serviceStats),
    ]);
    const svcRows = Array.from(allServiceKeys)
      .map((key) => {
        const pv = cur.menuTotals[key] || (cur.serviceStats[key] && cur.serviceStats[key].pv) || 0;
        const prevPv = prev.menuTotals[key] || (prev.serviceStats[key] && prev.serviceStats[key].pv) || 0;
        const st = cur.serviceStats[key] || {};
        return {
          key,
          label: MENU_LABELS[key] || key,
          pv,
          prevPv,
          dailyAvg: Math.round(pv / span),
          delta: calcDelta(pv, prevPv),
          shares: st.shares || 0,
          inapp: st.inapp || 0,
          errors: st.errors || 0,
          sharePct: cur.totalPv > 0 ? (pv / cur.totalPv) * 100 : 0,
        };
      })
      .sort((a, b) => b.pv - a.pv || a.label.localeCompare(b.label, "ko"));
    state.computed.services = svcRows;

    const filterEl = document.getElementById("serviceFilter");
    if (filterEl) {
      const optsHtml =
        `<option value="ALL">🌐 전체 서비스 통합 (${svcRows.filter((s) => s.pv > 0).length}개 활성)</option>` +
        svcRows
          .map(
            (s) =>
              `<option value="${escapeHtml(s.key)}">${escapeHtml(s.label)} (${fmtNum(s.pv)})</option>`
          )
          .join("");
      filterEl.innerHTML = optsHtml;
      filterEl.value = selSvc;
    }

    // Render All-Services Scorecard Table
    const tbodySvc = document.getElementById("tbodyAllServices");
    if (tbodySvc) {
      tbodySvc.innerHTML = svcRows
        .map((s, i) => {
          let badge = `<span class="tag-badge cyan">정상</span>`;
          if (s.errors > 0) badge = `<span class="tag-badge rose">에러 ${s.errors}</span>`;
          else if (s.pv === 0) badge = `<span class="tag-badge" style="opacity:0.6;">대기</span>`;
          else if (s.delta.pct >= 20) badge = `<span class="tag-badge emerald">급상승</span>`;
          else if (s.delta.pct <= -20) badge = `<span class="tag-badge amber">하락주의</span>`;

          const rowStyle = selSvc === s.key ? "cursor:pointer;background:#f0f9ff;" : "cursor:pointer;";
          return `
            <tr data-svc-key="${escapeHtml(s.key)}" style="${rowStyle}">
              <td><span class="rank-pill ${i < 3 ? "top3" : ""}">${i + 1}</span></td>
              <td><strong>${escapeHtml(s.label)}</strong> <span style="color:var(--text-muted);font-size:11px;">(${escapeHtml(s.key)})</span></td>
              <td class="right num"><strong>${fmtNum(s.pv)}</strong></td>
              <td class="right num">${fmtPct(s.sharePct)}</td>
              <td class="right num">${fmtNum(s.dailyAvg)}</td>
              <td class="right"><span class="delta-badge ${s.delta.dir} num">${escapeHtml(s.delta.text)}</span></td>
              <td class="right num">${fmtNum(s.shares)}</td>
              <td class="right num">${fmtNum(s.inapp)}</td>
              <td class="right num" style="${s.errors > 0 ? "color:#e11d48;font-weight:700;" : ""}">${fmtNum(s.errors)}</td>
              <td>${badge}</td>
            </tr>`;
        })
        .join("");

      tbodySvc.querySelectorAll("tr[data-svc-key]").forEach((tr) => {
        tr.addEventListener("click", () => {
          const k = tr.getAttribute("data-svc-key");
          state.selectedService = state.selectedService === k ? "ALL" : k;
          scheduleDashboardUpdate(renderAll);
        });
      });
    }

    const totalUsers = Object.keys(state.cache.users).length;
    const kFactor = cur.predShareCount > 0 ? cur.predVisitorCount / cur.predShareCount : 0;
    const prevK = prev.predShareCount > 0 ? prev.predVisitorCount / prev.predShareCount : 0;

    const dispPv = isFiltered ? (cur.menuTotals[selSvc] || 0) : cur.totalPv;
    const dispPrevPv = isFiltered ? (prev.menuTotals[selSvc] || 0) : prev.totalPv;
    const dispPvSeries = isFiltered
      ? (cur.menuDaily[selSvc] || state.dates.map(() => 0))
      : cur.totalPvByDate;
    const svcTitlePrefix = isFiltered ? `[${MENU_LABELS[selSvc] || selSvc}] ` : "";

    const kpis = [
      {
        label: svcTitlePrefix + "기간 총 접속 (PV)",
        val: fmtNum(dispPv),
        delta: calcDelta(dispPv, dispPrevPv),
        sub: `일평균 ${fmtNum(Math.round(dispPv / span))}`,
        //icon: "fa-chart-simple",
        color: "#06b6d4",
      },
      {
        label: "누적 회원 / 기간 로그인",
        val: fmtNum(totalUsers),
        delta: calcDelta(cur.totalLogins, prev.totalLogins),
        sub: `기간 신규 +${fmtNum(cur.totalSignups)} · 로그인 ${fmtNum(cur.totalLogins)}`,
        //icon: "fa-users",
        color: "#6366f1",
      },
      {
        label: "공유 생성 (전체 채널)",
        val: fmtNum(cur.totalSharesAllChannels),
        delta: calcDelta(cur.totalSharesAllChannels, prev.totalSharesAllChannels),
        sub: `가격예측 공유 ${fmtNum(cur.predShareCount)}건 (카드 ${fmtNum(cur.predCardShareCount)} / 링크 ${fmtNum(cur.predShortShareCount)})`,
        //icon: "fa-share-from-square",
        color: "#10b981",
      },
      {
        label: "공유 지인 유입 (K-Factor)",
        val: fmtNum(cur.predVisitorCount),
        delta: calcDelta(kFactor, prevK),
        sub: `K-Factor ${kFactor.toFixed(2)} (활성률 ${fmtPct(cur.predShareCount ? (cur.activePredShareCount / cur.predShareCount) * 100 : 0)})`,
        //icon: "fa-bolt",
        color: "#f59e0b",
      },
      {
        label: "단지 상세 조회수",
        val: fmtNum(cur.totalComplexViews),
        delta: calcDelta(cur.totalComplexViews, prev.totalComplexViews),
        sub: `고유 단지 ${fmtNum(Object.keys(cur.complexViewTotals).length)}개`,
        //icon: "fa-building",
        color: "#38bdf8",
      },
      {
        label: "가격예측 실행",
        val: fmtNum(cur.totalPricePredRuns),
        delta: calcDelta(cur.totalPricePredRuns, prev.totalPricePredRuns),
        sub: `예측 모달 오픈 ${fmtNum(cur.funnelTotals.price_pred_open || 0)}회`,
        //icon: "fa-wand-magic-sparkles",
        color: "#8b5cf6",
      },
      {
        label: "검색 실패 (Zero-Result)",
        val: fmtNum(Object.values(cur.zeroSearchTotals).reduce((a, b) => a + b, 0)),
        delta: calcDelta(
          Object.values(cur.zeroSearchTotals).reduce((a, b) => a + b, 0),
          Object.values(prev.zeroSearchTotals).reduce((a, b) => a + b, 0)
        ),
        sub: `고유 실패 키워드 ${fmtNum(Object.keys(cur.zeroSearchTotals).length)}종`,
        //icon: "fa-magnifying-glass-minus",
        color: "#f59e0b",
      },
      {
        label: "감지된 에러",
        val: fmtNum(Object.values(cur.errorTotals).reduce((a, b) => a + b, 0)),
        delta: calcDelta(
          Object.values(cur.errorTotals).reduce((a, b) => a + b, 0),
          Object.values(prev.errorTotals).reduce((a, b) => a + b, 0)
        ),
        sub: `유형 ${fmtNum(Object.keys(cur.errorTotals).length)}종`,
        //icon: "fa-bug",
        color: "#f43f5e",
      },
    ];

    document.getElementById("kpiGrid").innerHTML = kpis
      .map(
        (k) => `
      <div class="kpi-card">
        <div class="kpi-head">
          <span class="kpi-label">${escapeHtml(k.label)}</span>

        </div>
        <div class="kpi-value num">${escapeHtml(k.val)}</div>
        <div class="kpi-foot">
          <span>${escapeHtml(k.sub)}</span>
          <span class="delta-badge ${k.delta.dir} num">${escapeHtml(k.delta.text)}</span>
        </div>
      </div>`
      )
      .join("");

    // Chart: Overview Trend
    const chTrend = getOrCreateChart("chartOverviewTrend");
    if (chTrend) {
      const mob = isMobileViewport();
      chTrend.setOption({
        backgroundColor: "transparent",
        textStyle: { fontFamily: "'Noto Sans KR', sans-serif" },
        tooltip: { trigger: "axis" },
        legend: { show: false },
        grid: {
          left: mob ? 8 : 52,
          right: mob ? 8 : 52,
          top: mob ? 68 : 44,
          bottom: 24,
          containLabel: mob,
        },
        xAxis: {
          type: "category",
          data: state.dates.map((d) => d.slice(5)),
          axisLabel: { color: "#475569", fontSize: mob ? 10.5 : 12 },
          axisLine: { lineStyle: { color: "#cbd5e1" } },
        },
        yAxis: [
          {
            type: "value",
            name: mob ? "PV" : "접속(PV)",
            nameGap: mob ? 8 : 12,
            nameTextStyle: { color: "#475569", fontSize: mob ? 10.5 : 12, align: "left" },
            axisLabel: { color: "#475569", fontSize: mob ? 10.5 : 12 },
            splitLine: { lineStyle: { color: "#eef2f6" } },
          },
          {
            type: "value",
            name: mob ? "공유" : "공유/유입",
            nameGap: mob ? 8 : 12,
            nameTextStyle: { color: "#475569", fontSize: mob ? 10.5 : 12, align: "right" },
            axisLabel: { color: "#475569", fontSize: mob ? 10.5 : 12 },
            splitLine: { show: false },
          },
        ],
        series: [
          {
            name: svcTitlePrefix + "접속량",
            type: "bar",
            yAxisIndex: 0,
            data: dispPvSeries,
            itemStyle: { color: "rgba(6, 182, 212, 0.55)", borderRadius: [4, 4, 0, 0] },
          },
          {
            name: "예측 공유 생성",
            type: "line",
            yAxisIndex: 1,
            smooth: true,
            data: cur.shareDailyCreated,
            itemStyle: { color: "#10b981" },
            lineStyle: { width: 2.5 },
          },
          {
            name: "공유 지인 유입",
            type: "line",
            yAxisIndex: 1,
            smooth: true,
            data: cur.shareDailyVisitors,
            itemStyle: { color: "#f59e0b" },
            lineStyle: { width: 2.5 },
          },
        ],
      }, true);
      renderChartLegend("legendOverviewTrend", chTrend, chTrend.getOption().series, true);
    }

    // Chart: Overview Menu Share
    const menuEntries = Object.entries(cur.menuTotals)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);

    const chMenu = getOrCreateChart("chartOverviewMenuShare");
    if (chMenu) {
      const mob = isMobileViewport();
      const chartData = menuEntries.slice(0, 10).map(([k, v]) => ({
        name: MENU_LABELS[k] || k,
        value: v,
      }));
      chMenu.setOption({
        backgroundColor: "transparent",
        tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
        legend: { show: false },
        series: [
          {
            type: "pie",
            radius: mob ? ["34%", "56%"] : ["44%", "72%"],
            center: mob ? ["50%", "36%"] : ["50%", "44%"],
            itemStyle: { borderColor: "#ffffff", borderWidth: 2 },
            label: { color: "#1e293b", fontSize: 11, formatter: "{b}\n{d}%" },
            labelLayout: { hideOverlap: true },
            data: chartData,
          },
        ],
      }, true);
      renderChartLegend("legendOverviewMenuShare", chMenu, chartData);
    }

    // Overview Top 15 Regions
    const regionsSorted = Object.entries(cur.regionMap)
      .map(([name, o]) => ({ name, ...o }))
      .sort((a, b) => b.total - a.total);
    const regionSum = regionsSorted.reduce((s, r) => s + r.total, 0) || 1;
    document.getElementById("tbodyOverviewTopRegion").innerHTML = regionsSorted.length
      ? regionsSorted.slice(0, 15).map((r, i) => `
          <tr>
            <td><span class="rank-pill ${i < 3 ? "top3" : ""}">${i + 1}</span></td>
            <td>${formatRegionHtml(r.name)}</td>
            <td class="right num">${fmtNum(r.total)}</td>
            <td class="right num">${fmtPct((r.total / regionSum) * 100)}</td>
          </tr>`).join("")
      : `<tr><td colspan="4" class="empty-note">선택 기간의 지역 접속 데이터가 없습니다.</td></tr>`;
  }

  // =========================================================================
  // TAB 2: Traffic & Regions & Env
  // =========================================================================
  function renderTraffic(cur, prev) {
    const chDaily = getOrCreateChart("chartTrafficMenuDaily");
    const menusSorted = Object.entries(cur.menuTotals)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([k]) => k);

    if (chDaily) {
      chDaily.setOption({
        backgroundColor: "transparent",
        tooltip: { trigger: "axis" },
        legend: { show: false },
        dataZoom: [{ type: "inside" }, { type: "slider", height: 18, bottom: 4, textStyle: { color: "#475569" } }],
        grid: { left: 52, right: 24, top: 44, bottom: 48 },
        xAxis: {
          type: "category",
          data: state.dates,
          axisLabel: { color: "#475569" },
          axisLine: { lineStyle: { color: "#cbd5e1" } },
        },
        yAxis: {
          type: "value",
          axisLabel: { color: "#475569" },
          splitLine: { lineStyle: { color: "#eef2f6" } },
        },
        series: menusSorted.slice(0, 10).map((m) => ({
          name: MENU_LABELS[m] || m,
          type: "line",
          smooth: true,
          showSymbol: state.dates.length <= 14,
          data: cur.menuDaily[m] || state.dates.map(() => 0),
        })),
      }, true);
      renderChartLegend("legendTrafficMenuDaily", chDaily, chDaily.getOption().series, true);
    }

    // Regions table & chart
    const regionRows = Object.keys(cur.regionMap)
      .map((name) => {
        const c = cur.regionMap[name];
        const p = prev.regionMap[name] ? prev.regionMap[name].total : 0;
        return {
          name,
          aptrank: c.aptrank,
          price: c.price,
          total: c.total,
          prevTotal: p,
          delta: calcDelta(c.total, p),
        };
      })
      .sort((a, b) => b.total - a.total);

    state.computed.regions = regionRows;
    renderRegionTable();

    const chReg = getOrCreateChart("chartTrafficRegions");
    const top20 = regionRows.slice(0, 20).reverse();
    if (chReg) {
      const mob = isMobileViewport();
      chReg.setOption({
        backgroundColor: "transparent",
        textStyle: { fontFamily: "'Noto Sans KR', sans-serif" },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
        grid: { left: mob ? 8 : 110, right: mob ? 14 : 26, top: 10, bottom: 24, containLabel: mob },
        xAxis: { type: "value", axisLabel: { color: "#475569" }, splitLine: { lineStyle: { color: "#eef2f6" } } },
        yAxis: {
          type: "category",
          data: top20.map((r) => formatRegionText(r.name)),
          axisLabel: {
            color: "#1e293b",
            fontSize: 11,
            formatter: (value) => {
              const row = top20.find((r) => formatRegionText(r.name) === value);
              const region = row ? getRegionDisplay(row.name) : { ko: "", en: value };
              const korean = region.ko || (/^[가-힣ㄱ-ㅎㅏ-ㅣ0-9\s]+$/.test(region.en) ? region.en : "지역명 미확인");
              return korean.replace(/\bTOP\b/gi, "상위");
            },
          },
        },
        series: [
          {
            name: "리얼랭커스",
            type: "bar",
            stack: "reg",
            data: top20.map((r) => r.aptrank),
            itemStyle: { color: "#06b6d4" },
          },
          {
            name: "실거래가",
            type: "bar",
            stack: "reg",
            data: top20.map((r) => r.price),
            itemStyle: { color: "#6366f1", borderRadius: [0, 4, 4, 0] },
          },
        ],
      }, true);
    }

    // Environment breakdown
    const envEntries = Object.entries(cur.envTotals)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);
    const chEnv = getOrCreateChart("chartTrafficEnv");
    if (chEnv) {
      const mob = isMobileViewport();
      const chartData = envEntries.length
        ? envEntries.map(([k, v]) => ({ name: ENV_LABELS[k] || k, value: v }))
        : [{ name: "수집 대기 중 (트래커 배포 후 집계)", value: 1, itemStyle: { color: "#eef2f6" } }];
      chEnv.setOption({
        backgroundColor: "transparent",
        tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
        legend: { show: false },
        series: [
          {
            type: "pie",
            radius: mob ? ["34%", "56%"] : ["45%", "72%"],
            center: mob ? ["50%", "36%"] : ["50%", "44%"],
            itemStyle: { borderColor: "#ffffff", borderWidth: 2 },
            label: { color: "#1e293b", fontSize: 11 },
            labelLayout: { hideOverlap: true },
            data: chartData,
          },
        ],
      }, true);
      renderChartLegend("legendTrafficEnv", chEnv, chartData);
    }

    const envTotalSum = envEntries.reduce((s, [, v]) => s + v, 0) || 1;
    document.getElementById("envBreakdownList").innerHTML = envEntries.length
      ? `<table class="data-table"><thead><tr><th>접속 환경</th><th class="right">건수</th><th class="right">비중</th></tr></thead><tbody>` +
        envEntries
          .map(
            ([k, v]) =>
              `<tr><td>${escapeHtml(ENV_LABELS[k] || k)}</td><td class="right num">${fmtNum(v)}</td><td class="right num">${fmtPct((v / envTotalSum) * 100)}</td></tr>`
          )
          .join("") +
        `</tbody></table>`
      : `<div class="empty-note">신규 트래커(js/analytics_tracker.js)가 배포되면 PC/모바일/자체앱/인앱 브라우저 비중이 실시간으로 집계됩니다.</div>`;
  }

  function renderRegionTable() {
    const q = (document.getElementById("regionSearchInput").value || "").trim().toLowerCase();
    const list = state.computed.regions.filter((r) => {
      if (!q) return true;
      const disp = formatRegionText(r.name).toLowerCase();
      return r.name.toLowerCase().includes(q) || disp.includes(q);
    });
    document.getElementById("tbodyTrafficRegions").innerHTML = list.length
      ? list
          .slice(0, 120)
          .map(
            (r, i) => `
          <tr>
            <td><span class="rank-pill ${i < 3 ? "top3" : ""}">${i + 1}</span></td>
            <td>${formatRegionHtml(r.name)}</td>
            <td class="right num">${fmtNum(r.aptrank)}</td>
            <td class="right num">${fmtNum(r.price)}</td>
            <td class="right num"><strong>${fmtNum(r.total)}</strong></td>
            <td class="right"><span class="delta-badge ${r.delta.dir} num">${escapeHtml(r.delta.text)}</span></td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="6" class="empty-note">검색 조건에 맞는 지역이 없습니다.</td></tr>`;
  }

  // =========================================================================
  // TAB 3: Growth & Viral
  // =========================================================================
  function renderViral(cur, prev) {
    const activeRate = cur.predShareCount > 0 ? (cur.activePredShareCount / cur.predShareCount) * 100 : 0;
    const prevActiveRate = prev.predShareCount > 0 ? (prev.activePredShareCount / prev.predShareCount) * 100 : 0;
    const kFactor = cur.predShareCount > 0 ? cur.predVisitorCount / cur.predShareCount : 0;
    const prevK = prev.predShareCount > 0 ? prev.predVisitorCount / prev.predShareCount : 0;

    const kpis = [
      { label: "전체 공유 생성 (10대 서비스)", val: fmtNum(cur.totalSharesAllChannels), delta: calcDelta(cur.totalSharesAllChannels, prev.totalSharesAllChannels), sub: `가격예측 ${fmtNum(cur.predShareCount)}건 · 기타 ${fmtNum(Math.max(0, cur.totalSharesAllChannels - cur.predShareCount))}건`, icon: "fa-paper-plane", color: "#06b6d4" },
      { label: "활성 공유율 (가격예측 1명+)", val: fmtPct(activeRate), delta: calcDelta(activeRate, prevActiveRate), sub: `활성 ${fmtNum(cur.activePredShareCount)}건 / ${fmtNum(cur.predShareCount)}건`, icon: "fa-fire", color: "#10b981" },
      { label: "지인 유입 수 (고유/단축링크)", val: fmtNum(cur.predVisitorCount + cur.totalShareVisitsAll), delta: calcDelta(cur.predVisitorCount + cur.totalShareVisitsAll, prev.predVisitorCount + prev.totalShareVisitsAll), sub: `가격예측 ${fmtNum(cur.predVisitorCount)}명 · 단축링크 ${fmtNum(cur.totalShareVisitsAll)}건`, icon: "fa-user-group", color: "#f59e0b" },
      { label: "바이럴 계수 (K-Factor)", val: kFactor.toFixed(2), delta: calcDelta(kFactor, prevK), sub: "1.0 이상 시 자생 확산", icon: "fa-rocket", color: "#8b5cf6" },
    ];

    // 2026-12-15: 10대 서비스별 공유 생성 vs 단축링크 유입 현황 집계 및 렌더링
    const VIRAL_SERVICE_DEFS = [
      { key: "pred", label: "가격예측", channels: ["pred_card", "pred_short"], visitKey: "pred", extraVisits: cur.predVisitorCount || 0 },
      { key: "compare", label: "단지비교", channels: ["compare_short", "compare_kakao"], visitKey: "compare" },
      { key: "planner", label: "리얼플래너", channels: ["planner_short"], visitKey: "planner" },
      { key: "radar", label: "레이더맵", channels: ["radar_short"], visitKey: "radar" },
      { key: "fly3d", label: "리얼fly맵", channels: ["fly3d_short"], visitKey: "fly3d" },
      { key: "floorplan", label: "3D 평면도", channels: ["floorplan_short"], visitKey: "floorplan" },
      { key: "biz", label: "BIZ", channels: ["biz_short"], visitKey: "biz" },
      { key: "cityclass", label: "CityClass", channels: ["cityclass_short"], visitKey: "cityclass" },
      { key: "treemap", label: "시총MAP", channels: ["treemap_short"], visitKey: "treemap" },
      { key: "classsummary", label: "급지요약", channels: ["classsummary_short"], visitKey: "classsummary" },
      { key: "gli", label: "고/저평가 분석", channels: ["gli_short"], visitKey: "gli" },
    ];
    const svcSharesTotal = VIRAL_SERVICE_DEFS.reduce((acc, def) => {
      const sc = def.channels.reduce((s, ch) => s + (Number(cur.shareChannelTotals[ch]) || 0), 0);
      return acc + sc;
    }, 0);
    const viralServices = VIRAL_SERVICE_DEFS.map((def) => {
      const shares = def.channels.reduce((s, ch) => s + (Number(cur.shareChannelTotals[ch]) || 0), 0);
      const visits = (Number(cur.shareVisitTotals && cur.shareVisitTotals[def.visitKey]) || 0) + (def.extraVisits || 0);
      const kVal = shares > 0 ? visits / shares : 0;
      const pct = svcSharesTotal > 0 ? (shares / svcSharesTotal) * 100 : 0;
      return { key: def.key, label: def.label, shares, visits, kFactor: kVal, sharePct: pct };
    });
    state.computed.viralServices = viralServices;

    const chViralSvc = getOrCreateChart("chartViralByService");
    if (chViralSvc) {
      chViralSvc.setOption({
        backgroundColor: "transparent",
        textStyle: { fontFamily: "'Noto Sans KR', sans-serif" },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
        legend: { show: false },
        grid: { left: 42, right: 16, top: 24, bottom: 48 },
        xAxis: {
          type: "category",
          data: viralServices.map((s) => s.label),
          axisLabel: { color: "#475569", fontSize: 11, interval: 0, rotate: isMobileViewport() ? 35 : 20 },
        },
        yAxis: {
          type: "value",
          axisLabel: { color: "#475569" },
          splitLine: { lineStyle: { color: "#eef2f6" } },
        },
        series: [
          { name: "공유 생성", type: "bar", barMaxWidth: 20, data: viralServices.map((s) => s.shares), itemStyle: { color: "#2563eb", borderRadius: [3, 3, 0, 0] } },
          { name: "링크 유입", type: "bar", barMaxWidth: 20, data: viralServices.map((s) => s.visits), itemStyle: { color: "#10b981", borderRadius: [3, 3, 0, 0] } },
        ],
      }, true);
      renderChartLegend("legendViralByService", chViralSvc, chViralSvc.getOption().series, true);
    }

    const tbodySvc = document.getElementById("tbodyViralByService");
    if (tbodySvc) {
      tbodySvc.innerHTML = viralServices
        .slice()
        .sort((a, b) => b.shares - a.shares || b.visits - a.visits)
        .map((s) => `
          <tr>
            <td><strong>${escapeHtml(s.label)}</strong></td>
            <td class="right num">${fmtNum(s.shares)}</td>
            <td class="right num"><strong>${fmtNum(s.visits)}</strong></td>
            <td class="right num">${s.kFactor.toFixed(2)}x</td>
            <td class="right num">${s.sharePct.toFixed(1)}%</td>
          </tr>`)
        .join("");
    }

    document.getElementById("viralKpiGrid").innerHTML = kpis
      .map(
        (k) => `
      <div class="kpi-card" style="--kpi-accent:${k.color};">
        <div class="kpi-head"><span class="kpi-label">${escapeHtml(k.label)}</span></div>
        <div class="kpi-value num">${escapeHtml(k.val)}</div>
        <div class="kpi-foot"><span>${escapeHtml(k.sub)}</span><span class="delta-badge ${k.delta.dir} num">${escapeHtml(k.delta.text)}</span></div>
      </div>`
      )
      .join("");

    // Funnel chart
    const chFunnel = getOrCreateChart("chartViralFunnel");
    if (chFunnel) {
      chFunnel.setOption({
        backgroundColor: "transparent",
        tooltip: { trigger: "item", formatter: "{b}: {c}" },
        series: [
          {
            type: "funnel",
            left: "10%",
            width: "80%",
            top: 20,
            bottom: 20,
            sort: "none",
            gap: 6,
            label: { show: true, position: "inside", color: "#fff", fontWeight: 700, formatter: "{b} ({c})" },
            data: [
              { name: "1. 전체 공유 시도", value: Math.max(cur.totalSharesAllChannels, cur.predShareCount), itemStyle: { color: "#06b6d4" } },
              { name: "2. 가격예측 공유 생성", value: cur.predShareCount, itemStyle: { color: "#6366f1" } },
              { name: "3. 1명 이상 클릭된 공유", value: cur.activePredShareCount, itemStyle: { color: "#10b981" } },
              { name: "4. 지인 유입(방문자)", value: cur.predVisitorCount, itemStyle: { color: "#f59e0b" } },
            ],
          },
        ],
      }, true);
    }

    // Daily viral chart
    const chDaily = getOrCreateChart("chartViralDaily");
    if (chDaily) {
      const kSeries = state.dates.map((_, i) =>
        cur.shareDailyCreated[i] > 0 ? Number((cur.shareDailyVisitors[i] / cur.shareDailyCreated[i]).toFixed(2)) : 0
      );
      chDaily.setOption({
        backgroundColor: "transparent",
        tooltip: { trigger: "axis" },
        legend: { show: false },
        grid: { left: 46, right: 46, top: 58, bottom: 26 },
        xAxis: { type: "category", data: state.dates.map((d) => d.slice(5)), axisLabel: { color: "#475569" } },
        yAxis: [
          { type: "value", name: "건수", nameTextStyle: { color: "#475569" }, axisLabel: { color: "#475569" }, splitLine: { lineStyle: { color: "#eef2f6" } } },
          { type: "value", name: "K", nameTextStyle: { color: "#475569" }, axisLabel: { color: "#475569" }, splitLine: { show: false } },
        ],
        series: [
          { name: "공유 생성", type: "bar", data: cur.shareDailyCreated, itemStyle: { color: "#06b6d4", borderRadius: [3, 3, 0, 0] } },
          { name: "지인 유입", type: "bar", data: cur.shareDailyVisitors, itemStyle: { color: "#10b981", borderRadius: [3, 3, 0, 0] } },
          { name: "K-Factor", type: "line", yAxisIndex: 1, smooth: true, data: kSeries, itemStyle: { color: "#f59e0b" }, lineStyle: { width: 2.5 } },
        ],
      }, true);
      renderChartLegend("legendViralDaily", chDaily, chDaily.getOption().series, true);
    }

    // Viral complexes TOP 30
    const vList = Object.values(cur.viralComplexMap)
      .map((x) => ({ ...x, ratio: x.shares > 0 ? x.visitors / x.shares : 0 }))
      .sort((a, b) => b.visitors - a.visitors || b.shares - a.shares);
    state.computed.viralComplexes = vList;

    document.getElementById("tbodyViralComplex").innerHTML = vList.length
      ? vList
          .slice(0, 30)
          .map(
            (c, i) => `
          <tr>
            <td><span class="rank-pill ${i < 3 ? "top3" : ""}">${i + 1}</span></td>
            <td><strong>${escapeHtml(c.aptName)}</strong></td>
            <td><span class="tag-badge cyan">${escapeHtml(c.areaLabel)}</span></td>
            <td class="right num">${fmtNum(c.shares)}</td>
            <td class="right num"><strong>${fmtNum(c.visitors)}</strong></td>
            <td class="right num">${c.ratio.toFixed(2)}x</td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="6" class="empty-note">선택 기간 내 가격예측 공유 기록이 없습니다.</td></tr>`;

    // Share channels chart
    const chChan = getOrCreateChart("chartShareChannels");
    const chanEntries = Object.entries(cur.shareChannelTotals)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);
    if (chChan) {
      const mob = isMobileViewport();
      chChan.setOption({
        backgroundColor: "transparent",
        textStyle: { fontFamily: "'Noto Sans KR', sans-serif" },
        tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
        legend: { show: false },
        series: [
          {
            type: "pie",
            radius: mob ? ["34%", "56%"] : ["45%", "74%"],
            center: mob ? ["50%", "36%"] : ["50%", "50%"],
            itemStyle: { borderColor: "#ffffff", borderWidth: 2 },
            label: { show: false },
            data: chanEntries.length
              ? chanEntries.map(([k, v]) => ({ name: CHANNEL_LABELS[k] || k, value: v }))
              : [{ name: "공유 데이터 없음", value: 1, itemStyle: { color: "#eef2f6" } }],
          },
        ],
      }, true);
      renderChartLegend("legendShareChannels", chChan, chChan.getOption().series[0].data);
    }

    // Power sharers
    const sharers = Object.values(cur.powerSharerMap)
      .sort((a, b) => b.visitors - a.visitors || b.shares - a.shares)
      .slice(0, 20);
    document.getElementById("tbodyPowerSharers").innerHTML = sharers.length
      ? sharers
          .map((s, i) => {
            const u = state.cache.users[s.uid] && state.cache.users[s.uid].profile;
            const label = u ? `${u.user_nick_name || "-"} (${u.email || s.uid.slice(0, 8)})` : s.uid.slice(0, 12);
            const eff = s.shares > 0 ? (s.visitors / s.shares).toFixed(2) + "x" : "0x";
            return `
              <tr>
                <td><span class="rank-pill ${i < 3 ? "top3" : ""}">${i + 1}</span></td>
                <td>${escapeHtml(label)}</td>
                <td class="right num">${fmtNum(s.shares)}</td>
                <td class="right num"><strong>${fmtNum(s.visitors)}</strong></td>
                <td class="right num">${eff}</td>
              </tr>`;
          })
          .join("")
      : `<tr><td colspan="5" class="empty-note">선택 기간 내 전파자 데이터가 없습니다.</td></tr>`;
  }

  // =========================================================================
  // TAB 4: Complex Demand & 4-Quadrant
  // =========================================================================
  function renderComplexDemand(cur, prev) {
    const allCodes = new Set([
      ...Object.keys(cur.complexViewTotals),
      ...Object.keys(cur.predSharesByComplex),
    ]);

    const rows = [];
    allCodes.forEach((code) => {
      const views = cur.complexViewTotals[code] || 0;
      const prevViews = prev.complexViewTotals[code] || 0;
      const shareObj = cur.predSharesByComplex[code] || { shares: 0, visitors: 0, aptName: "" };
      const meta = state.cache.complexMeta[code] || {};
      const likeNode = state.cache.complexLikes[code] || state.cache.complexLikes["complex_" + code];
      const likes = typeof likeNode === "number" ? likeNode : Number(likeNode && (likeNode.like || likeNode.count)) || 0;

      const name = meta.name || shareObj.aptName || `단지 #${code}`;
      // sido/gungu/dong은 누적 표기("서울 강남구 역삼동")이므로 가장 마지막 값만 사용
      const region = meta.dong || meta.gungu || meta.sido || "-";
      const delta = calcDelta(views, prevViews);
      const engagement = shareObj.shares + shareObj.visitors + Math.min(likes, 50);

      rows.push({
        code,
        name,
        region,
        views,
        prevViews,
        delta,
        shares: shareObj.shares,
        visitors: shareObj.visitors,
        likes,
        engagement,
      });
    });

    rows.sort((a, b) => b.views - a.views || b.shares - a.shares);
    state.computed.complexes = rows;

    // Also populate Overview Top 15 Hot Complexes
    document.getElementById("tbodyOverviewTopComplex").innerHTML = rows.length
      ? rows
          .slice(0, 15)
          .map(
            (c, i) => `
          <tr>
            <td><span class="rank-pill ${i < 3 ? "top3" : ""}">${i + 1}</span></td>
            <td><strong>${escapeHtml(c.name)}</strong> <span style="color:var(--text-muted);font-size:11px;">(${escapeHtml(c.code)})</span></td>
            <td>${escapeHtml(c.region)}</td>
            <td class="right num">${fmtNum(c.views)}</td>
            <td class="right num">${fmtNum(c.shares)}</td>
            <td class="right num">${fmtNum(c.visitors)}</td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="6" class="empty-note">조회/공유된 단지 데이터가 없습니다. (과거 데이터는 '4. 단지별 조회'에서 레거시 스캔 클릭)</td></tr>`;

    renderComplexTable();

    // 4-Quadrant Scatter Chart
    const chQuad = getOrCreateChart("chartComplexQuadrant");
    const scatterData = rows
      .filter((r) => r.views > 0 || r.shares > 0)
      .slice(0, 80)
      .map((r) => ({
        name: r.name,
        value: [r.views, r.shares + r.visitors, r.likes, r.region],
      }));

    if (chQuad) {
      chQuad.setOption({
        backgroundColor: "transparent",
        tooltip: {
          formatter: (p) => {
            const v = p.data.value;
            return `<strong>${escapeHtml(p.data.name)}</strong> (${escapeHtml(v[3])})<br/>조회수: ${fmtNum(v[0])}<br/>공유+유입: ${fmtNum(v[1])}<br/>누적 좋아요: ${fmtNum(v[2])}`;
          },
        },
        grid: { left: 56, right: 32, top: 24, bottom: 42 },
        xAxis: {
          name: "기간 조회수",
          nameLocation: "middle",
          nameGap: 26,
          nameTextStyle: { color: "#475569" },
          axisLabel: { color: "#475569" },
          splitLine: { lineStyle: { color: "#eef2f6" } },
        },
        yAxis: {
          name: "공유 + 지인유입",
          nameTextStyle: { color: "#475569" },
          axisLabel: { color: "#475569" },
          splitLine: { lineStyle: { color: "#eef2f6" } },
        },
        series: [
          {
            type: "scatter",
            symbolSize: (val) => Math.max(10, Math.min(34, 10 + Math.sqrt(val[0] + val[1] * 5))),
            itemStyle: {
              color: (params) => {
                const v = params.data.value;
                if (v[1] >= 3) return "#10b981"; // hot viral
                if (v[0] >= 20 && v[1] === 0) return "#f43f5e"; // high view, 0 share -> pain point!
                return "#06b6d4";
              },
              opacity: 0.85,
            },
            data: scatterData,
          },
        ],
      }, true);
    }
  }

  function renderComplexTable() {
    const q = (document.getElementById("complexSearchInput").value || "").trim().toLowerCase();
    const sortBy = document.getElementById("complexSortSelect").value;
    let list = state.computed.complexes.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
    );

    list = [...list].sort((a, b) => {
      if (sortBy === "shares") return b.shares - a.shares || b.views - a.views;
      if (sortBy === "visitors") return b.visitors - a.visitors || b.shares - a.shares;
      if (sortBy === "likes") return b.likes - a.likes;
      if (sortBy === "delta") return b.delta.pct - a.delta.pct;
      return b.views - a.views || b.shares - a.shares;
    });

    const maxViews = list.length ? Math.max(...list.map((x) => x.views), 1) : 1;
    document.getElementById("tbodyComplexRanking").innerHTML = list.length
      ? list
          .slice(0, 100)
          .map(
            (c, i) => `
          <tr>
            <td><span class="rank-pill ${i < 3 ? "top3" : ""}">${i + 1}</span></td>
            <td><strong>${escapeHtml(c.name)}</strong></td>
            <td class="num" style="color:var(--text-muted);">${escapeHtml(c.code)}</td>
            <td>${escapeHtml(c.region)}</td>
            <td class="right num">
              <strong>${fmtNum(c.views)}</strong>
              <span class="bar-inline"><span class="bar-inline-fill" style="width:${Math.round((c.views / maxViews) * 100)}%"></span></span>
            </td>
            <td class="right"><span class="delta-badge ${c.delta.dir} num">${escapeHtml(c.delta.text)}</span></td>
            <td class="right num">${fmtNum(c.shares)}</td>
            <td class="right num">${fmtNum(c.visitors)}</td>
            <td class="right num">${fmtNum(c.likes)}</td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="9" class="empty-note">표시할 단지 데이터가 없습니다.</td></tr>`;
  }

  // =========================================================================
  // TAB 5: Users & Prediction Tickets
  // =========================================================================
  const PRED_TICKET_BASE_MAX = 3;
  const PRED_TICKET_REFILL_MS = 12 * 60 * 60 * 1000;

  function computeLivePredTicket(rawTicket, nowTs) {
    const now = nowTs || Date.now();
    const src = rawTicket && typeof rawTicket === "object" ? rawTicket : {};
    const hasRecord = !!(rawTicket && typeof rawTicket === "object");
    const rawBaseCount = typeof src.baseCount === "number" && isFinite(src.baseCount)
      ? Math.max(0, Math.min(PRED_TICKET_BASE_MAX, Math.floor(src.baseCount)))
      : PRED_TICKET_BASE_MAX;
    const bonusCount = typeof src.bonusCount === "number" && isFinite(src.bonusCount)
      ? Math.max(0, Math.floor(src.bonusCount))
      : 0;
    const lastRefillAt = typeof src.lastRefillAt === "number" && isFinite(src.lastRefillAt) ? src.lastRefillAt : 0;

    let baseCount = rawBaseCount;
    if (hasRecord && rawBaseCount < PRED_TICKET_BASE_MAX && lastRefillAt > 0) {
      const elapsed = Math.max(0, now - lastRefillAt);
      const gained = Math.floor(elapsed / PRED_TICKET_REFILL_MS);
      if (gained > 0) {
        baseCount = Math.min(PRED_TICKET_BASE_MAX, rawBaseCount + gained);
      }
    }

    return {
      hasRecord,
      rawBaseCount,
      baseCount,
      bonusCount,
      rawTotal: rawBaseCount + bonusCount,
      liveTotal: baseCount + bonusCount,
      autoRefilledDelta: Math.max(0, baseCount - rawBaseCount),
    };
  }

  function buildShareVisitorsByUid(predShares) {
    const map = Object.create(null);
    const shares = predShares && typeof predShares === "object" ? predShares : {};
    Object.keys(shares).forEach((sid) => {
      const rec = shares[sid];
      if (!rec || !rec.sharerUid) return;
      const vCount = rec.visitors && typeof rec.visitors === "object" ? Object.keys(rec.visitors).length : 0;
      if (vCount > 0) {
        map[rec.sharerUid] = (map[rec.sharerUid] || 0) + vCount;
      }
    });
    return map;
  }

  function renderUsers(cur, prev) {
    const users = state.cache.users || {};
    const uids = Object.keys(users);
    const now = Date.now();
    const shareVisitorsByUid = buildShareVisitorsByUid(state.cache.predShares);

    const providerCounts = {};
    const ageGenderCounts = {};
    const genderTotals = { 남성: 0, 여성: 0, 미상: 0 };

    let initializedHolders = 0;
    let idleTicketHolders = 0;
    let unlockedUsers = 0;
    let unlockedTotal = 0;
    let unlocked3Plus = 0;
    let unlocked4Plus = 0;

    // 열람 건수 구간 분포 (실열람 유저 기준)
    const unlockBuckets = { "1건": 0, "2건": 0, "3건": 0, "4~6건": 0, "7건+": 0 };

    // 실시간 잔여 상태 (실열람 유저 기준, 상호 배타적 4구간)
    let liveDepleted = 0;        // 현재 0회
    let liveCharging = 0;        // 현재 1~2회 (자동충전 진행중)
    let liveFullBase = 0;        // 현재 3회 (기본 여유)
    let liveWithBonus = 0;       // 현재 4회+ (보너스 보유)

    // 소진 경험 & 리워드 출처 분리 (전체 회원 기준)
    let everDepleted = 0;
    let shareRewardUsers = 0;
    let talkRewardUsers = 0;
    let bothRewardUsers = 0;
    let bonusHoldingUsers = 0;
    let rewardedAnyUsers = 0;

    uids.forEach((uid) => {
      const u = users[uid] || {};
      const p = u.profile || {};
      const prov = (p.provider || "기타").toLowerCase();
      const provLabel = prov.includes("kakao")
        ? "카카오"
        : prov.includes("naver")
        ? "네이버"
        : prov.includes("apple")
        ? "애플"
        : prov || "기타";
      providerCounts[provLabel] = (providerCounts[provLabel] || 0) + 1;

      const age = p.age && p.age !== "정보 없음" ? String(p.age).trim() : "미상";
      const rawG = String(p.gender || "").trim().toLowerCase();
      const genderKey =
        rawG === "m" || rawG === "male" || rawG === "남" || rawG === "남성" || rawG === "남자"
          ? "남성"
          : rawG === "f" || rawG === "female" || rawG === "여" || rawG === "여성" || rawG === "여자"
          ? "여성"
          : "미상";
      if (!ageGenderCounts[age]) {
        ageGenderCounts[age] = { 남성: 0, 여성: 0, 미상: 0, total: 0 };
      }
      ageGenderCounts[age][genderKey] += 1;
      ageGenderCounts[age].total += 1;
      genderTotals[genderKey] += 1;

      const shareVisitors = shareVisitorsByUid[uid] || 0;
      const t = u.pred_ticket && typeof u.pred_ticket === "object" ? u.pred_ticket : null;
      const liveTk = computeLivePredTicket(t, now);
      const unlockedCount = t && t.unlocked && typeof t.unlocked === "object" ? Object.keys(t.unlocked).length : 0;

      const shareRewarded =
        shareVisitors > 0 ||
        (t && ((Number(t.shareRewardTotal) || 0) > 0 || (Number(t.dailyRewardTimes) || 0) > 0 || (Number(t.unseenShareAdded) || 0) > 0));
      const talkRewarded =
        !!(t && ((Number(t.talkRewardTotal) || 0) > 0 || !!t.talkRewardDate || (Number(t.lastTalkRewardAt) || 0) > 0));

      if (shareRewarded) shareRewardUsers++;
      if (talkRewarded) talkRewardUsers++;
      if (shareRewarded && talkRewarded) bothRewardUsers++;
      if (liveTk.bonusCount > 0) bonusHoldingUsers++;
      if (shareRewarded || talkRewarded || liveTk.bonusCount > 0) rewardedAnyUsers++;

      if (t) {
        initializedHolders++;
        const hadDepleted = liveTk.rawTotal <= 0 || (Number(t.depletedCount) || 0) > 0;
        if (hadDepleted) everDepleted++;

        if (unlockedCount > 0) {
          unlockedUsers++;
          unlockedTotal += unlockedCount;
          if (unlockedCount >= 3) unlocked3Plus++;
          if (unlockedCount >= 4) unlocked4Plus++;

          if (unlockedCount === 1) unlockBuckets["1건"]++;
          else if (unlockedCount === 2) unlockBuckets["2건"]++;
          else if (unlockedCount === 3) unlockBuckets["3건"]++;
          else if (unlockedCount <= 6) unlockBuckets["4~6건"]++;
          else unlockBuckets["7건+"]++;

          if (liveTk.liveTotal <= 0) liveDepleted++;
          else if (liveTk.liveTotal <= 2) liveCharging++;
          else if (liveTk.liveTotal === 3) liveFullBase++;
          else liveWithBonus++;
        } else {
          idleTicketHolders++;
        }
      }
    });

    const avgUnlocked = unlockedUsers > 0 ? (unlockedTotal / unlockedUsers).toFixed(2) : "0.00";

    const kpis = [
      { label: "누적 전체 회원", val: fmtNum(uids.length), delta: { dir: "flat", text: "RTDB" }, sub: "users_moved 기준", icon: "fa-users", color: "#06b6d4" },
      { label: "기간 신규 가입 (DNU)", val: fmtNum(cur.totalSignups), delta: calcDelta(cur.totalSignups, prev.totalSignups), sub: `기간 활성 로그인 ${fmtNum(cur.totalLogins)}`, icon: "fa-user-plus", color: "#10b981" },
      { label: "가격예측 실제 열람 유저", val: fmtNum(unlockedUsers) + "명", delta: { dir: "flat", text: `평균 ${avgUnlocked}건` }, sub: `누적 ${fmtNum(unlockedTotal)}건 · 3건+ ${fmtNum(unlocked3Plus)} / 4건+ ${fmtNum(unlocked4Plus)}명`, icon: "fa-ticket", color: "#f59e0b" },
      { label: "리워드 획득 (공유 / 톡)", val: `${fmtNum(shareRewardUsers)} / ${fmtNum(talkRewardUsers)}`, delta: { dir: "up", text: fmtPct(unlockedUsers ? (rewardedAnyUsers / unlockedUsers) * 100 : 0) }, sub: `실시간 0회 ${fmtNum(liveDepleted)}명 · 소진경험 ${fmtNum(everDepleted)}명 (미열람 ${fmtNum(idleTicketHolders)}명 제외)`, icon: "fa-gift", color: "#8b5cf6" },
    ];

    document.getElementById("userKpiGrid").innerHTML = kpis
      .map(
        (k) => `
      <div class="kpi-card" style="--kpi-accent:${k.color};">
        <div class="kpi-head"><span class="kpi-label">${escapeHtml(k.label)}</span><span class="kpi-icon"><i class="fa-solid ${k.icon}"></i></span></div>
        <div class="kpi-value num">${escapeHtml(k.val)}</div>
        <div class="kpi-foot"><span>${escapeHtml(k.sub)}</span><span class="delta-badge ${k.delta.dir} num">${escapeHtml(k.delta.text)}</span></div>
      </div>`
      )
      .join("");

    // Provider donut
    const chProv = getOrCreateChart("chartUserProvider");
    if (chProv) {
      const mob = isMobileViewport();
      chProv.setOption({
        backgroundColor: "transparent",
        tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
        legend: { show: false },
        series: [
          {
            type: "pie",
            radius: mob ? ["34%", "56%"] : ["45%", "72%"],
            center: mob ? ["50%", "36%"] : ["50%", "42%"],
            itemStyle: { borderColor: "#ffffff", borderWidth: 2 },
            label: { color: "#1e293b", fontSize: 11 },
            labelLayout: { hideOverlap: true },
            data: Object.entries(providerCounts).map(([name, value]) => ({ name, value })),
          },
        ],
      }, true);
      renderChartLegend("legendUserProvider", chProv, chProv.getOption().series[0].data);
    }

    // Age / Gender stacked bar
    const chDemo = getOrCreateChart("chartUserDemo");
    const parseAgeOrder = (label) => {
      if (label === "미상") return 999;
      const m = String(label).match(/\d+/);
      return m ? Number(m[0]) : 500;
    };
    const formatAgeAxisLabel = (label, isMob) => {
      if (!isMob || label === "미상") return label;
      const m = String(label).match(/^(\d{2})/);
      return m ? `${m[1]}대` : label;
    };
    const ageEntries = Object.entries(ageGenderCounts)
      .sort((a, b) => {
        const oa = parseAgeOrder(a[0]);
        const ob = parseAgeOrder(b[0]);
        if (oa !== ob) return oa - ob;
        return b[1].total - a[1].total;
      })
      .slice(0, 8);
    if (chDemo) {
      const mob = isMobileViewport();
      const rawAgeLabels = ageEntries.map(([k]) => k);
      const axisAgeLabels = rawAgeLabels.map((k) => formatAgeAxisLabel(k, mob));
      const ageTotals = ageEntries.map(([, v]) => v.total);
      chDemo.setOption({
        backgroundColor: "transparent",
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
          formatter: (params) => {
            if (!Array.isArray(params) || !params.length) return "";
            const idx = params[0].dataIndex;
            const fullLabel = rawAgeLabels[idx] || params[0].axisValue;
            const validParams = params.filter((p) => p.seriesName !== "합계");
            const total = validParams.reduce((s, p) => s + (Number(p.value) || 0), 0);
            const lines = [`<strong>${escapeHtml(fullLabel)}</strong> (총 ${total.toLocaleString()}명)`];
            validParams.forEach((p) => {
              const val = Number(p.value) || 0;
              if (val > 0) {
                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : "0.0";
                lines.push(`${p.marker} ${escapeHtml(p.seriesName)}: ${val.toLocaleString()}명 (${pct}%)`);
              }
            });
            return lines.join("<br/>");
          },
        },
        legend: { show: false, data: ["남성", "여성", "미상"] },
        grid: { left: mob ? 36 : 44, right: 12, top: 24, bottom: 26 },
        xAxis: {
          type: "category",
          data: axisAgeLabels,
          axisLabel: {
            color: "#475569",
            fontSize: mob ? 10.5 : 11,
            interval: 0,
          },
        },
        yAxis: {
          type: "value",
          axisLabel: { color: "#475569", fontSize: mob ? 10 : 11 },
          splitLine: { lineStyle: { color: "#eef2f6" } },
        },
        series: [
          {
            name: "남성",
            type: "bar",
            stack: "demo",
            barMaxWidth: 28,
            data: ageEntries.map(([, v]) => v.남성),
            itemStyle: { color: "#3b82f6" },
          },
          {
            name: "여성",
            type: "bar",
            stack: "demo",
            barMaxWidth: 28,
            data: ageEntries.map(([, v]) => v.여성),
            itemStyle: { color: "#f43f5e" },
          },
          {
            name: "미상",
            type: "bar",
            stack: "demo",
            barMaxWidth: 28,
            data: ageEntries.map(([, v]) => v.미상),
            itemStyle: { color: "#94a3b8", borderRadius: [4, 4, 0, 0] },
          },
          {
            name: "합계",
            type: "bar",
            stack: "demo",
            barMaxWidth: 28,
            silent: true,
            tooltip: { show: false },
            data: ageEntries.map(() => 0),
            itemStyle: { color: "transparent" },
            label: {
              show: true,
              position: "top",
              color: "#334155",
              fontSize: mob ? 10 : 11,
              fontWeight: 700,
              formatter: (p) => {
                const tot = ageTotals[p.dataIndex] || 0;
                return tot > 0 ? tot.toLocaleString() : "";
              },
            },
          },
        ],
      }, true);

      const demoLegendEl = document.getElementById("legendUserDemo");
      if (demoLegendEl) {
        demoLegendEl.replaceChildren();
        const demoTotal = (genderTotals.남성 || 0) + (genderTotals.여성 || 0) + (genderTotals.미상 || 0);
        const legendItems = [
          { name: "남성", count: genderTotals.남성 || 0, color: "#3b82f6" },
          { name: "여성", count: genderTotals.여성 || 0, color: "#f43f5e" },
          { name: "미상", count: genderTotals.미상 || 0, color: "#94a3b8" },
        ];
        legendItems.forEach((item) => {
          const pct = demoTotal > 0 ? ((item.count / demoTotal) * 100).toFixed(1) : "0.0";
          const btn = document.createElement("button");
          btn.type = "button";
          btn.setAttribute("aria-pressed", "true");
          const sw = document.createElement("span");
          sw.className = "chart-legend-swatch";
          sw.style.backgroundColor = item.color;
          sw.setAttribute("aria-hidden", "true");
          const lbl = document.createElement("span");
          lbl.textContent = `${item.name} ${item.count.toLocaleString()}명 (${pct}%)`;
          btn.append(sw, lbl);
          btn.addEventListener("click", () => {
            chDemo.dispatchAction({ type: "legendToggleSelect", name: item.name });
            const selected = (chDemo.getOption().legend && chDemo.getOption().legend[0] && chDemo.getOption().legend[0].selected) || {};
            btn.setAttribute("aria-pressed", String(selected[item.name] !== false));
          });
          demoLegendEl.appendChild(btn);
        });
      }
    }

    // Ticket donut (실제 열람 유저 기준, 12시간 자동충전 반영 상호배타 구간)
    const chTicket = getOrCreateChart("chartUserTicket");
    if (chTicket) {
      const mob = isMobileViewport();
      const ticketData = [
        { name: "현재 0회(실시간 소진)", value: liveDepleted, itemStyle: { color: "#f43f5e" } },
        { name: "1~2회(충전 진행중)", value: liveCharging, itemStyle: { color: "#f59e0b" } },
        { name: "3회(기본 풀충전)", value: liveFullBase, itemStyle: { color: "#06b6d4" } },
        { name: "4회+(보너스 보유)", value: liveWithBonus, itemStyle: { color: "#10b981" } },
      ];
      chTicket.setOption({
        backgroundColor: "transparent",
        tooltip: { trigger: "item", formatter: "{b}: {c}명 ({d}%)" },
        legend: { show: false },
        series: [
          {
            type: "pie",
            radius: mob ? ["34%", "56%"] : ["45%", "72%"],
            center: mob ? ["50%", "36%"] : ["50%", "42%"],
            itemStyle: { borderColor: "#ffffff", borderWidth: 2 },
            label: { color: "#1e293b", fontSize: 11 },
            labelLayout: { hideOverlap: true },
            data: ticketData,
          },
        ],
      }, true);
      renderChartLegend("legendUserTicket", chTicket, chTicket.getOption().series[0].data);
    }

    // Unlock count distribution bar chart (1건 / 2건 / 3건 / 4~6건 / 7건+)
    const chUnlockDist = getOrCreateChart("chartUserUnlockDist");
    if (chUnlockDist) {
      const bucketLabels = ["1건", "2건", "3건", "4~6건", "7건+"];
      const bucketColors = ["#94a3b8", "#38bdf8", "#f59e0b", "#8b5cf6", "#ec4899"];
      chUnlockDist.setOption({
        backgroundColor: "transparent",
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
          formatter: (params) => {
            const p0 = Array.isArray(params) ? params[0] : params;
            const v = Number(p0 && p0.value) || 0;
            const pct = unlockedUsers > 0 ? ((v / unlockedUsers) * 100).toFixed(1) : "0.0";
            return `${p0.name}: <strong>${fmtNum(v)}명</strong> (${pct}%)`;
          },
        },
        grid: { left: 44, right: 16, top: 22, bottom: 28 },
        xAxis: { type: "category", data: bucketLabels, axisLabel: { color: "#475569", fontSize: 11 } },
        yAxis: { type: "value", axisLabel: { color: "#475569" }, splitLine: { lineStyle: { color: "#eef2f6" } } },
        series: [
          {
            type: "bar",
            barMaxWidth: 42,
            label: { show: true, position: "top", color: "#334155", fontSize: 11, formatter: "{c}명" },
            data: bucketLabels.map((lbl, idx) => ({
              value: unlockBuckets[lbl] || 0,
              itemStyle: { color: bucketColors[idx], borderRadius: [5, 5, 0, 0] },
            })),
          },
        ],
      }, true);
    }

    // Reward source separation & depletion comparison bar chart
    const chRewardSrc = getOrCreateChart("chartUserRewardSource");
    if (chRewardSrc) {
      const rewardItems = [
        { name: "공유 리워드", value: shareRewardUsers, color: "#10b981" },
        { name: "랭커스톡 리워드", value: talkRewardUsers, color: "#3b82f6" },
        { name: "현재 보너스 보유", value: bonusHoldingUsers, color: "#06b6d4" },
        { name: "소진 경험(DB 0회)", value: everDepleted, color: "#f59e0b" },
        { name: "실시간 0회(현재)", value: liveDepleted, color: "#f43f5e" },
      ];
      chRewardSrc.setOption({
        backgroundColor: "transparent",
        tooltip: {
          trigger: "axis",
          axisPointer: { type: "shadow" },
          formatter: (params) => {
            const p0 = Array.isArray(params) ? params[0] : params;
            const v = Number(p0 && p0.value) || 0;
            const pct = unlockedUsers > 0 ? ((v / unlockedUsers) * 100).toFixed(1) : "0.0";
            return `${p0.name}: <strong>${fmtNum(v)}명</strong> (실열람 대비 ${pct}%)`;
          },
        },
        grid: { left: 108, right: 44, top: 12, bottom: 20 },
        xAxis: { type: "value", axisLabel: { color: "#475569", fontSize: 11 }, splitLine: { lineStyle: { color: "#eef2f6" } } },
        yAxis: { type: "category", inverse: true, data: rewardItems.map((it) => it.name), axisLabel: { color: "#334155", fontSize: 11 } },
        series: [
          {
            type: "bar",
            barMaxWidth: 22,
            label: { show: true, position: "right", color: "#334155", fontSize: 11, formatter: "{c}명" },
            data: rewardItems.map((it) => ({
              value: it.value,
              itemStyle: { color: it.color, borderRadius: [0, 5, 5, 0] },
            })),
          },
        ],
      }, true);
    }

    // Daily Signups & Logins
    const chUserDaily = getOrCreateChart("chartUserDaily");
    if (chUserDaily) {
      chUserDaily.setOption({
        backgroundColor: "transparent",
        tooltip: { trigger: "axis" },
        legend: { show: false },
        grid: { left: 48, right: 24, top: 34, bottom: 26 },
        xAxis: { type: "category", data: state.dates.map((d) => d.slice(5)), axisLabel: { color: "#475569" } },
        yAxis: { type: "value", axisLabel: { color: "#475569" }, splitLine: { lineStyle: { color: "#eef2f6" } } },
        series: [
          { name: "신규 가입(DNU)", type: "bar", data: cur.userDaily.signup, itemStyle: { color: "#10b981", borderRadius: [4, 4, 0, 0] } },
          { name: "활성 로그인", type: "line", smooth: true, data: cur.userDaily.login, itemStyle: { color: "#6366f1" }, lineStyle: { width: 2.5 } },
        ],
      }, true);
      renderChartLegend("legendUserDaily", chUserDaily, chUserDaily.getOption().series, true);
    }
  }

  // =========================================================================
  // TAB 6: Pain Point Radar
  // =========================================================================
  function renderPainRadar(cur) {
    const f = cur.funnelTotals;
    const steps = [
      { name: "1. 페이지 진입", value: Math.max(f.page_view || 0, cur.totalPv) },
      { name: "2. 단지 상세 조회", value: Math.max(f.complex_detail || 0, cur.totalComplexViews) },
      { name: "3. 가격예측 모달 오픈", value: f.price_pred_open || 0 },
      { name: "4. 가격예측 실행", value: f.price_pred_run || 0 },
      { name: "5. 로그인 완료", value: Math.max(f.login_success || 0, cur.totalLogins) },
      { name: "6. 공유 실행", value: Math.max(f.share_click || 0, cur.totalSharesAllChannels) },
    ];

    const chFunnel = getOrCreateChart("chartPainFunnel");
    if (chFunnel) {
      const mob = isMobileViewport();
      chFunnel.setOption({
        backgroundColor: "transparent",
        textStyle: { fontFamily: "'Noto Sans KR', sans-serif" },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
        grid: { left: mob ? 8 : 150, right: mob ? 56 : 56, top: 16, bottom: 24, containLabel: mob },
        xAxis: { type: "value", axisLabel: { color: "#475569" }, splitLine: { lineStyle: { color: "#eef2f6" } } },
        yAxis: {
          type: "category",
          inverse: true,
          data: steps.map((s) => s.name),
          axisLabel: { color: "#0f172a", fontWeight: 600 },
        },
        series: [
          {
            type: "bar",
            data: steps.map((s, idx) => ({
              value: s.value,
              itemStyle: {
                color: ["#06b6d4", "#38bdf8", "#6366f1", "#8b5cf6", "#10b981", "#f59e0b"][idx],
                borderRadius: [0, 5, 5, 0],
              },
            })),
            label: {
              show: true,
              position: "right",
              color: "#1e293b",
              formatter: (p) => {
                const base = steps[0].value || 1;
                const pct = ((p.value / base) * 100).toFixed(1);
                return `${fmtNum(p.value)} (${pct}%)`;
              },
            },
          },
        ],
      }, true);
    }

    // In-app browser escape
    const ia = cur.inappTotals;
    const chInApp = getOrCreateChart("chartPainInApp");
    if (chInApp) {
      const mob = isMobileViewport();
      const iaData = [
        { name: "인앱 진입 감지", value: ia.detected || 0, color: "#f59e0b" },
        { name: "안드로이드 앱/크롬 전환", value: ia.escape_android || 0, color: "#06b6d4" },
        { name: "iOS 앱/사파리 전환", value: ia.escape_ios || 0, color: "#6366f1" },
        { name: "크롬 폴백 실행", value: ia.fallback_chrome || 0, color: "#10b981" },
      ];
      chInApp.setOption({
        backgroundColor: "transparent",
        tooltip: { trigger: "axis" },
        grid: { left: mob ? 36 : 48, right: mob ? 8 : 16, top: 20, bottom: mob ? 60 : 38 },
        xAxis: {
          type: "category",
          data: iaData.map((d) => d.name),
          axisLabel: {
            color: "#334155",
            fontSize: mob ? 10 : 11,
            interval: mob ? 0 : "auto",
            formatter: mob ? (value, index) => ["인앱 진입\n감지", "안드로이드\n앱/크롬\n전환", "iOS 앱/\n사파리 전환", "크롬 폴백\n실행"][index] : undefined,
          },
        },
        yAxis: { type: "value", axisLabel: { color: "#475569" }, splitLine: { lineStyle: { color: "#eef2f6" } } },
        series: [
          {
            type: "bar",
            barWidth: "46%",
            data: iaData.map((d) => ({ value: d.value, itemStyle: { color: d.color, borderRadius: [4, 4, 0, 0] } })),
          },
        ],
      }, true);
    }

    // Zero search table
    const zeroList = Object.entries(cur.zeroSearchTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30);
    document.getElementById("tbodyZeroSearch").innerHTML = zeroList.length
      ? zeroList
          .map(
            ([term, cnt], i) => `
          <tr>
            <td><span class="rank-pill ${i < 3 ? "top3" : ""}">${i + 1}</span></td>
            <td><strong>${escapeHtml(term.replace(/_/g, " "))}</strong></td>
            <td class="right num">${fmtNum(cnt)}</td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="3" class="empty-note">선택 기간 내 검색 결과 없음(0건) 기록이 없습니다.</td></tr>`;

    // Error log table
    renderErrorLogs(cur.errorTotals);
    renderErrorDetails();
  }

  function renderErrorLogs(errorTotals) {
    const errList = Object.entries(errorTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 40);
    state.errorLogEntries = errList;
    document.getElementById("tbodyErrorLogs").innerHTML = errList.length
      ? errList
          .map(
            ([msg, cnt], index) => `
          <tr>
            <td style="word-break:break-all;"><span class="tag-badge rose">ERR</span> ${escapeHtml(msg.replace(/_/g, " "))}</td>
            <td class="right num"><strong>${fmtNum(cnt)}</strong></td>
            <td><button type="button" class="btn-secondary-sm" data-delete-error-log-index="${index}" aria-label="에러 유형 집계 삭제"${state.deletingErrorLogs.has(msg) ? " disabled" : ""}>${state.deletingErrorLogs.has(msg) ? "삭제 중" : "삭제"}</button></td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="3" class="empty-note">선택 기간 내 기록된 클라이언트/API 에러가 없습니다.</td></tr>`;
  }

  function renderErrorDetails() {
    const failedDates = state.dates.filter((d) => state.cache.errorDetails[d] === null);
    const records = state.dates.flatMap((date) =>
      Object.entries(state.cache.errorDetails[date] || {}).map(([id, record]) => ({ date, id, record })))
      .filter((entry) => entry.record && typeof entry.record === "object")
      .sort((a, b) => (Number(b.record.timestamp) || 0) - (Number(a.record.timestamp) || 0))
      .slice(0, 100);
    state.errorDetailRecords = records;
    document.getElementById("errorDetailsStatus").textContent = failedDates.length
      ? `상세 로그를 읽지 못한 날짜: ${failedDates.join(", ")}. RTDB 권한을 확인하고 새로고침하세요.`
      : "날짜별 최근 100건 중 최대 100건 표시. 상세 수집 이전 로그는 집계만 표시됩니다.";
    document.getElementById("tbodyErrorDetails").innerHTML = records.length
      ? records.map(({ date: logDate, id, record }, index) => {
          const time = Number(record.timestamp);
          const date = Number.isFinite(time) && time > 0 ? new Date(time).toLocaleString("ko-KR") : "-";
          const details = [
            `유형: ${record.tag || "-"} / ${record.name || "-"}`,
            `메시지: ${record.message || "-"}`,
            `환경: ${record.environment || "-"} / ${record.platform || "-"} / ${record.browser || "-"}`,
            `위치: ${record.source || "-"}`,
            `호출 위치:\n${record.stack || "-"}`,
          ].join("\n");
          const deleting = state.deletingErrorDetails.has(`${logDate}/${id}`);
          return `<tr><td class="error-detail-actions"><button type="button" class="btn-secondary-sm" data-error-index="${index}" aria-label="오류 상세 로그 복사">복사</button> <button type="button" class="btn-secondary-sm" data-delete-error-index="${index}" aria-label="오류 상세 로그 삭제"${deleting ? " disabled" : ""}>${deleting ? "삭제 중" : "삭제"}</button></td><td class="error-detail-time">${escapeHtml(date)}</td><td class="error-detail-service">${escapeHtml(String(record.service || "-"))}</td><td class="error-detail-text"><pre style="white-space:pre-wrap;word-break:break-all;margin:0;font:inherit;">${escapeHtml(details)}</pre></td></tr>`;
        }).join("")
      : `<tr><td colspan="4" class="empty-note">${failedDates.length ? "상세 로그를 불러오지 못했습니다." : "선택 기간 내 상세 로그가 없습니다."}</td></tr>`;
  }

  // =========================================================================
  // Security Rules Snippet
  // =========================================================================
  function populateSecurityRulesSnippet() {
    const uid = typeof auth_uid !== "undefined" ? auth_uid : "YOUR_ADMIN_UID";
    const adminRule = `auth != null && (auth.uid === '${uid}' || auth.token.email === 'aptranking@gmail.com' || auth.token.email === 'anitooni@gmail.com' || auth.token.email === 'anitooni82@naver.com')`;
    const snippet = `{
  "rules": {
    "AdminMetrics": {
      ".read": "${adminRule}",
      "daily": {
        "$date": {
          "service_stats": {
            "$service": {
              "$metric": {
                ".write": true,
                ".validate": "newData.isNumber()"
              }
            }
          },
          "errors": {
            "$key": {
              ".write": "newData.exists() || (${adminRule})",
              ".validate": "newData.isNumber()"
            }
          },
          "$category": {
            "$key": {
              ".write": true,
              ".validate": "newData.isNumber()"
            }
          }
        }
      },
      "complex_meta": {
        "$code": {
          ".write": true
        }
      },
      "error_details": {
        "$date": {
          "$event": {
            ".write": "(!data.exists() && newData.exists()) || (data.exists() && !newData.exists() && (${adminRule}))",
            ".validate": "newData.hasChildren(['timestamp', 'service', 'tag', 'name', 'message', 'environment', 'browser', 'platform', 'source', 'stack'])",
            "timestamp": { ".validate": "newData.isNumber()" },
            "service": { ".validate": "newData.isString() && newData.val().length <= 32" },
            "tag": { ".validate": "newData.isString() && newData.val().length <= 24" },
            "name": { ".validate": "newData.isString() && newData.val().length <= 24" },
            "message": { ".validate": "newData.isString() && newData.val().length <= 200" },
            "environment": { ".validate": "newData.isString() && newData.val().length <= 24" },
            "browser": { ".validate": "newData.isString() && newData.val().length <= 40" },
            "platform": { ".validate": "newData.isString() && newData.val().length <= 24" },
            "source": { ".validate": "newData.isString() && newData.val().length <= 150" },
            "stack": { ".validate": "newData.isString() && newData.val().length <= 1500" },
            "$other": { ".validate": false }
          }
        }
      }
    },
    "pred_shares": {
      ".read": "${adminRule}",
      "$shareId": {
        ".read": true,
        ".write": "auth != null || !data.exists()",
        "visitors": {
          "$visitorId": {
            ".write": true
          }
        }
      }
    },
    "users_moved": {
      ".read": "${adminRule}",
      "$uid": {
        ".read": "auth != null && (auth.uid === $uid || auth.uid === '${uid}' || auth.token.email === 'aptranking@gmail.com' || auth.token.email === 'anitooni@gmail.com' || auth.token.email === 'anitooni82@naver.com')",
        ".write": "auth != null && (auth.uid === $uid || auth.uid === '${uid}' || auth.token.email === 'aptranking@gmail.com' || auth.token.email === 'anitooni@gmail.com' || auth.token.email === 'anitooni82@naver.com')"
      }
    },
    "users_withdrawn": {
      ".read": "${adminRule}",
      ".write": "${adminRule}"
    }
  }
}`;
    document.getElementById("rtdbRulesSnippet").textContent = snippet;
  }
})();
