/*
 * [RealRankus 업데이트 이력 (2026-12-15 ~ 2026-12-26)]
 * - 2026-12-21: Offcanvas 티켓 잔여 표시·안내 툴팁·내 정보 보기 버튼 및 2차 프로필 상단 티켓 카드 추가 / 1차 Offcanvas 티켓 바를 메뉴 상단으로 이동 및 2차 오프캔버스 '← 내 정보' 뒤로가기 타이틀 적용 / 내 정보(2차 Offcanvas) 발행한 리포트 메뉴·개수 표시, 계정 정보 하단 축소 배치 및 최하단 로그아웃 추가 / Unify offcanvas transition, design back button, simplify my reports modal / Unify offcanvas history, independent report overlays with fade, profile menu styling, and global custom toast / Polish cover R logo, admin banner placement, profile nickname/logout, strategy report archive/fade, and add 2026-12-21 changelog headers / add floating badge close button, refresh profile report count on open, show saved timestamp for archived RealReport / replace undefined isReportsMenuAvailable with isUnlimitedUser
 * - 2026-12-22: add app review prompt, granular FCM push settings, update bottom sheet, and admin push console
 * - 2026-12-23: Unify PC/mobile share sheet, redesign share buttons across all services, and add strategy presets
 * - 2026-12-26: add live auto-refill ticket calculation, unlock distribution, and share vs talk reward separation / 랭커스톡 보상 1장·자동충전 12시간 조정, 상단 배너 하단 오버레이 툴팁 및 내 정보 보기 주석형 충전 타이머 추가
 */
/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-07: 로그인 세션 검증 보강(abc@abc.com·재로그인 덮어쓰기 수정) 및 랭커스톡 작성 조회권 +3회 직결 적용 / isolate admin dashboard in /admin and add all-services analytics tracker
 * - 2026-12-10: guard SDK/modal/login calls, recover empty profile cache, and add master email
 */
/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-03: Firebase 기반 가격예측 조회권(티켓) 관리 모듈 신규 추가 / 카카오 공유 카드에 실예측가 반영 및 차트+시나리오 카드 캡처 적용 / 평형 잠금해제 키 점(.) 치환으로 Firebase RTDB 잘못된 키 오류 수정 / 카카오 공유 상태/문구 다듬기, 전체 A4 공유 카드 이미지 복원 및 공유 링크 평형 전환 잠금 / 동일 평형 하위 타입을 단일 조회권으로 그룹화하고 타 평형 전환 시에만 차감
 * - 2026-12-06: 가격예측 모달 부분 블러·명시적 조회권 차감·월간 무료 재열람 및 F12 우회 차단 적용
 */
// 2026-12-03: 리얼랭커스 가격예측 조회권(Firebase RTDB) 및 카카오톡 이미지카드(Cloudflare R2) 공유 리워드 매니저
(function () {
  "use strict";

  var BASE_MAX = 3; // 기본 자동 충전 상한
  var TOTAL_MAX = 6; // 보너스 포함 최대 보유 상한
  var REFILL_MS = 12 * 60 * 60 * 1000; // 12시간마다 1회 자동 충전
  var SHARE_REWARD = 3; // 지인 유입 1명당 +3회
  var DAILY_REWARD_MAX_TIMES = 3; // 1일 최대 3명 = +9회
  var TALK_REWARD = 1; // 단지 랭커스톡 작성 시 +1회 (1일 1회, 미사용 소멸 없음, 최대 6회 상한)
  var TALK_MIN_CHARS = 20; // 도배 방지 최소 글자 수 (공백/줄바꿈 제외)
  var ADMIN_EMAILS = ["anitooni82@naver.com", "anitooni@gmail.com", "aptranking@gmail.com"];
  var DEFAULT_SHARE_WORKER_URL = "https://realrankus-pred-share.anitooni.workers.dev";
  var FALLBACK_OG_IMAGE = "https://www.realrankus.com/thumbnail_5.jpg";

  var serverTimeOffsetMs = 0;
  var activeUid = "";
  var activeRef = null;
  var activeListener = null;
  var cachedTicket = null;
  var prevTotalCount = null;
  var suppressNextShareToast = false;
  var offcanvasTooltipBound = false;
  var cachedMyReportsCount = null;
  var cachedMyReportsUid = "";
  var tickTimer = null;
  var freeShareGrant = null; // { searchCode, areaKey, shareId } - 공유 링크 진입 비로그인 무료 1건 허용
  var nudgeShowTimer = null;
  var nudgeHideTimer = null;
  var nudgeSessionShown = { full: false, empty: false };
  var NUDGE_STORAGE_KEY = "rr_pred_banner_nudge_v1";

  function isEnLang() {
    return typeof window.LANG !== "undefined" && window.LANG === "en";
  }

  function getServerNow() {
    return Date.now() + (Number(serverTimeOffsetMs) || 0);
  }

  function getKstDateInfo(ts) {
    var d = new Date((ts || getServerNow()) + 9 * 60 * 60 * 1000);
    var y = d.getUTCFullYear();
    var m = String(d.getUTCMonth() + 1).padStart(2, "0");
    var day = String(d.getUTCDate()).padStart(2, "0");
    return {
      compact: "" + y + m + day,
      dash: y + "-" + m + "-" + day,
      ym: "" + y + m,
    };
  }

  function getCurrentDataVersion(versionHint) {
    var hint = String(versionHint || "").replace(/[^0-9]/g, "");
    if (hint.length >= 6) return hint.slice(0, 6);
    if (typeof selectedMonth !== "undefined" && selectedMonth) {
      var sm = String(selectedMonth).replace(/[^0-9]/g, "");
      if (sm.length >= 6) return sm.slice(0, 6);
    }
    return getKstDateInfo().ym;
  }

  function sanitizeFirebaseKey(raw) {
    return String(raw || "")
      .trim()
      .replace(/[.#$\/\[\]\s]+/g, "_")
      .replace(/[^0-9a-zA-Z가-힣_-]/g, "")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 64) || "default";
  }

  function normalizeAreaKey(raw) {
    return sanitizeFirebaseKey(raw).slice(0, 32) || "default";
  }

  // 2026-12-03: 동일 단지 내 같은 평수(면적 소폭 상이)는 1개 티켓으로 통합, 평수가 다를 때만 차감
  function normalizeTicketPyungKey(raw) {
    var s = String(raw || "").trim();
    var m = s.match(/(\d+(?:\.\d+)?)\s*[a-zA-Z]?\s*(?:평|py)/i);
    if (m && isFinite(Number(m[1])) && Number(m[1]) > 0) {
      return Math.round(Number(m[1])) + "py";
    }
    return normalizeAreaKey(s);
  }

  function getCurrentUid() {
    // 2026-12-07: Firebase Auth 단일 진실 원천만 신뢰 (localStorage/더미 UID 폴백 원천 차단)
    try {
      if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser && firebase.auth().currentUser.uid) {
        var uid = String(firebase.auth().currentUser.uid).trim();
        if (uid && uid !== "abcdefghijklmnopqrstuvwxyz" && uid !== "local_dev_tester") {
          return uid;
        }
      }
    } catch (e) {}
    return "";
  }

  function isLoggedIn() {
    return !!getCurrentUid();
  }

  function isTestQuotaMode() {
    try {
      if (localStorage.getItem("rr_master_as_normal_user") === "1") return true;
      var sp = new URLSearchParams(window.location.search || "");
      return sp.get("testQuota") === "1";
    } catch (e) {
      return false;
    }
  }

  function isUnlimitedUser() {
    if (isTestQuotaMode()) return false;
    var h = (window.location && window.location.hostname) ? window.location.hostname : "";
    if (h === "localhost" || h === "127.0.0.1" || h === "[::1]") return true;
    var emails = [];
    try {
      if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser && firebase.auth().currentUser.email) {
        emails.push(firebase.auth().currentUser.email);
      }
    } catch (e) {}
    if (typeof user_email !== "undefined" && user_email) emails.push(user_email);
    if (typeof shown_email !== "undefined" && shown_email) emails.push(shown_email);
    try {
      var prof = JSON.parse(localStorage.getItem("profile") || "null");
      if (prof && prof.email) emails.push(prof.email);
    } catch (e) {}
    for (var i = 0; i < emails.length; i++) {
      if (ADMIN_EMAILS.indexOf(String(emails[i] || "").trim().toLowerCase()) !== -1) return true;
    }
    return false;
  }

  function computeRefilledState(raw, now) {
    var kst = getKstDateInfo(now);
    var src = raw && typeof raw === "object" ? raw : {};
    var baseCount = typeof src.baseCount === "number" && isFinite(src.baseCount) ? Math.max(0, Math.min(BASE_MAX, Math.floor(src.baseCount))) : BASE_MAX;
    var bonusCount = typeof src.bonusCount === "number" && isFinite(src.bonusCount) ? Math.max(0, Math.floor(src.bonusCount)) : 0;
    var lastRefillAt = typeof src.lastRefillAt === "number" && isFinite(src.lastRefillAt) ? src.lastRefillAt : now;

    if (baseCount < BASE_MAX) {
      var elapsed = Math.max(0, now - lastRefillAt);
      var gained = Math.floor(elapsed / REFILL_MS);
      if (gained > 0) {
        baseCount = Math.min(BASE_MAX, baseCount + gained);
        lastRefillAt = baseCount >= BASE_MAX ? now : lastRefillAt + gained * REFILL_MS;
      }
    } else {
      lastRefillAt = now;
    }

    if (baseCount + bonusCount > TOTAL_MAX) {
      bonusCount = Math.max(0, TOTAL_MAX - baseCount);
    }

    var dailyRewardDate = src.dailyRewardDate === kst.dash ? kst.dash : kst.dash;
    var dailyRewardTimes = src.dailyRewardDate === kst.dash && typeof src.dailyRewardTimes === "number"
      ? Math.max(0, Math.floor(src.dailyRewardTimes))
      : 0;
    var talkRewardDate = src.talkRewardDate === kst.dash ? kst.dash : "";

    // 현재 데이터 업데이트 월(YYYYMM) 열람 이력 유지 (신규 월간 업데이트 전까지 추가 차감 없이 무료 재열람)
    var unlocked = {};
    var rawUnlocked = src.unlocked && typeof src.unlocked === "object" ? src.unlocked : {};
    var activeVer = getCurrentDataVersion();
    var verPrefix = "v" + activeVer + "_";
    var todayPrefix = kst.compact + "_";
    Object.keys(rawUnlocked).forEach(function (k) {
      if (k.indexOf(verPrefix) === 0 || k.indexOf(todayPrefix) === 0) {
        unlocked[sanitizeFirebaseKey(k)] = rawUnlocked[k];
      }
    });

    // 누적 통계 필드 보존 (기존 정책/차감 로직은 그대로 유지, Admin 정확 집계용)
    var shareRewardTotal = typeof src.shareRewardTotal === "number" && isFinite(src.shareRewardTotal) ? Math.max(0, Math.floor(src.shareRewardTotal)) : 0;
    var talkRewardTotal = typeof src.talkRewardTotal === "number" && isFinite(src.talkRewardTotal) ? Math.max(0, Math.floor(src.talkRewardTotal)) : 0;
    var lastShareRewardAt = typeof src.lastShareRewardAt === "number" && isFinite(src.lastShareRewardAt) ? src.lastShareRewardAt : 0;
    var lastTalkRewardAt = typeof src.lastTalkRewardAt === "number" && isFinite(src.lastTalkRewardAt) ? src.lastTalkRewardAt : 0;
    var depletedCount = typeof src.depletedCount === "number" && isFinite(src.depletedCount) ? Math.max(0, Math.floor(src.depletedCount)) : 0;
    var lastDepletedAt = typeof src.lastDepletedAt === "number" && isFinite(src.lastDepletedAt) ? src.lastDepletedAt : 0;

    var out = {
      baseCount: baseCount,
      bonusCount: bonusCount,
      lastRefillAt: lastRefillAt,
      dailyRewardDate: dailyRewardDate,
      dailyRewardTimes: dailyRewardTimes,
      talkRewardDate: talkRewardDate,
      unlocked: unlocked,
      shareRewardTotal: shareRewardTotal,
      talkRewardTotal: talkRewardTotal,
      lastShareRewardAt: lastShareRewardAt,
      lastTalkRewardAt: lastTalkRewardAt,
      depletedCount: depletedCount,
      lastDepletedAt: lastDepletedAt,
    };
    if (typeof src.updatedByAdminAt === "number" && isFinite(src.updatedByAdminAt)) {
      out.updatedByAdminAt = src.updatedByAdminAt;
    }
    if (src.updatedByAdmin) {
      out.updatedByAdmin = String(src.updatedByAdmin);
    }
    return out;
  }

  function formatRemainDuration(ms) {
    if (!ms || ms <= 0) return "";
    var totalMin = Math.ceil(ms / 60000);
    var h = Math.floor(totalMin / 60);
    var m = totalMin % 60;
    if (isEnLang()) {
      return h > 0 ? h + "h " + m + "m" : m + "m";
    }
    return h > 0 ? h + "시간 " + String(m).padStart(2, "0") + "분" : m + "분";
  }

  function formatRemainCompact(ms) {
    if (!ms || ms <= 0) return "";
    var totalMin = Math.ceil(ms / 60000);
    var h = Math.floor(totalMin / 60);
    var m = totalMin % 60;
    return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
  }

  function getStatus() {
    var now = getServerNow();
    var logged = isLoggedIn();
    var unlimited = isUnlimitedUser();
    if (unlimited) {
      return {
        unlimited: true,
        loggedIn: true,
        total: TOTAL_MAX,
        baseCount: BASE_MAX,
        bonusCount: 0,
        baseMax: BASE_MAX,
        totalMax: TOTAL_MAX,
        nextRefillInMs: 0,
        dailyRewardTimes: 0,
        dailyRewardMax: DAILY_REWARD_MAX_TIMES,
        hasTalkRewardToday: false,
        talkMinChars: TALK_MIN_CHARS,
        unlocked: {},
      };
    }
    var st = computeRefilledState(cachedTicket, now);
    var kstNow = getKstDateInfo(now);
    var total = Math.min(TOTAL_MAX, st.baseCount + st.bonusCount);
    var nextRefillInMs = st.baseCount < BASE_MAX ? Math.max(0, st.lastRefillAt + REFILL_MS - now) : 0;
    return {
      unlimited: false,
      loggedIn: logged,
      total: total,
      baseCount: st.baseCount,
      bonusCount: st.bonusCount,
      baseMax: BASE_MAX,
      totalMax: TOTAL_MAX,
      nextRefillInMs: nextRefillInMs,
      dailyRewardTimes: st.dailyRewardTimes,
      dailyRewardMax: DAILY_REWARD_MAX_TIMES,
      hasTalkRewardToday: st.talkRewardDate === kstNow.dash,
      talkMinChars: TALK_MIN_CHARS,
      unlocked: st.unlocked,
    };
  }

  function makeUnlockKey(searchCode, areaKey, versionHint) {
    var ver = getCurrentDataVersion(versionHint);
    return sanitizeFirebaseKey("v" + ver + "_" + String(searchCode || "").trim() + "_" + normalizeTicketPyungKey(areaKey));
  }

  function isFreeShareMatch(searchCode, areaKey) {
    if (!freeShareGrant) return false;
    var codeMatch = String(freeShareGrant.searchCode || "") === String(searchCode || "");
    if (!codeMatch) return false;
    if (!freeShareGrant.areaKey || !areaKey) return true;
    return normalizeAreaKey(freeShareGrant.areaKey) === normalizeAreaKey(areaKey);
  }

  function isUnlocked(searchCode, areaKey, opts) {
    opts = opts || {};
    if (opts.bypassFreeShare || isFreeShareMatch(searchCode, areaKey)) return true;
    if (isUnlimitedUser()) return true;
    var st = getStatus();
    if (!st.loggedIn) return false;
    var key = makeUnlockKey(searchCode, areaKey, opts.dataVersion);
    if (st.unlocked && st.unlocked[key]) return true;
    // 이전 당일 키(YYYYMMDD_...) 호환
    var kst = getKstDateInfo();
    var legacyKey = sanitizeFirebaseKey(kst.compact + "_" + String(searchCode || "").trim() + "_" + normalizeTicketPyungKey(areaKey));
    return !!(st.unlocked && st.unlocked[legacyKey]);
  }

  function isUnlockedToday(searchCode, areaKey, opts) {
    return isUnlocked(searchCode, areaKey, opts);
  }

  function updateAllTicketBadges() {
    var st = getStatus();
    var en = isEnLang();
    var badges = document.querySelectorAll("[data-pred-ticket-badge]");
    for (var i = 0; i < badges.length; i++) {
      var el = badges[i];
      var mode = el.getAttribute("data-pred-ticket-badge") || "compact";
      el.classList.remove("is-empty", "is-unlimited", "is-bonus");
      if (st.unlimited) {
        el.classList.add("is-unlimited");
        el.innerHTML = "<i class='fa-solid fa-ticket'></i> <span>&infin;</span>";
        el.title = en ? "Unlimited forecast tickets" : "가격예측 조회권 무제한";
        continue;
      }
      if (!st.loggedIn) {
        el.innerHTML = "<i class='fa-solid fa-ticket'></i> <span>" + (en ? "3 Free" : "무료 3회") + "</span>";
        el.title = en ? "Sign in to get 3 free forecast tickets" : "로그인 시 기본 3회 제공 (12시간마다 +1)";
        continue;
      }
      if (st.total <= 0) el.classList.add("is-empty");
      else if (st.total > BASE_MAX) el.classList.add("is-bonus");

      if (mode === "modal") {
        var timerTxt = st.nextRefillInMs > 0 ? ", " + formatRemainCompact(st.nextRefillInMs) + " " + (en ? "+1" : "후 +1") : "";
        var countLabel = st.total > BASE_MAX
          ? st.total + "/" + TOTAL_MAX
          : st.total + "/" + BASE_MAX;
        el.innerHTML = "<i class='fa-solid fa-ticket'></i> <span>" + countLabel + timerTxt + "</span>";
        el.title = en
          ? "Forecast tickets (auto +1 every 12h up to 3, max 6 with share rewards)"
          : "가격예측 조회권 (12시간마다 +1 최대 3회 / 공유 적립 최대 6회)";
      } else {
        var shortLabel = st.total > BASE_MAX ? st.total + "/" + TOTAL_MAX : st.total + "/" + BASE_MAX;
        el.innerHTML = "<i class='fa-solid fa-ticket'></i> <span>" + shortLabel + "</span>";
        el.title = en ? "Remaining forecast tickets" : "보유 가격예측 조회권";
      }
    }

    try {
      syncNudgeRecoveryReset(st);
    } catch (e) {}

    try {
      renderOffcanvasTicketRow(st);
    } catch (e) {}

    try {
      window.dispatchEvent(new CustomEvent("predTicketUpdated", { detail: st }));
    } catch (e) {}
  }

  // 2026-12-21: 로그인한 사용자의 1차 Offcanvas 본문 최상단(아파트분석 메뉴 위)에 잔여티켓 + 내 정보 보기 버튼 표시
  function renderOffcanvasTicketRow(st) {
    var body = document.querySelector("#offcanvasRight > .offcanvas-body");
    if (!body) return;
    var row = document.getElementById("offcanvasTicketRow");
    var isVisible = !!(st && (st.loggedIn || st.unlimited));
    if (!isVisible) {
      if (row) row.style.display = "none";
      return;
    }

    var en = isEnLang();
    if (!row) {
      row = document.createElement("div");
      row.id = "offcanvasTicketRow";
      row.className = "offcanvasTicketRow";
      row.innerHTML = [
        "<button type='button' id='offcanvasTicketIconBtn' class='offcanvasTicketIconBtn' aria-expanded='false' aria-controls='offcanvasTicketTooltip'>",
        "  <i class='fa-solid fa-ticket'></i>",
        "</button>",
        "<div class='offcanvasTicketMeta'>",
        "  <span id='offcanvasTicketCount' class='offcanvasTicketCount'></span>",
        "  <span id='offcanvasTicketTimer' class='offcanvasTicketTimer'></span>",
        "</div>",
        "<button type='button' id='offcanvasProfileBtn' class='offcanvasProfileBtn' style='display:none;'>" + (en ? "My Info" : "내 정보 보기") + "</button>",
        "<div id='offcanvasTicketTooltip' class='offcanvasTicketTooltip' role='tooltip'>",
        "  <div class='offcanvasTicketTooltipHead'>",
        "    <span><i class='fa-solid fa-ticket'></i> " + (en ? "Forecast Ticket Guide" : "가격예측 티켓 안내") + "</span>",
        "    <button type='button' class='offcanvasTicketTooltipClose' aria-label='닫기'><i class='fa-solid fa-xmark'></i></button>",
        "  </div>",
        "  <div class='offcanvasTicketTooltipBody'>",
        "    <div class='ottSectionTitle'>" + (en ? "Where to use" : "사용처") + "</div>",
        "    <ul>",
        "      <li>" + (en ? "Apartment price forecast analysis (1 ticket per floor-plan type)" : "아파트 가격예측 상세 분석 (평형별 1회 차감)") + "</li>",
        "      <li>" + (en ? "Unlocked types stay free until the next monthly data update" : "한 번 확인한 평형은 다음 월간 업데이트 전까지 무료 재열람") + "</li>",
        "    </ul>",
        "    <div class='ottSectionTitle'>" + (en ? "How to recharge" : "충전 방법") + "</div>",
        "    <ul>",
        "      <li>" + (en ? "3 base tickets, auto +1 every 12 hours (up to 3)" : "기본 3장 제공, 12시간마다 +1장 자동 충전 (최대 3장)") + "</li>",
        "      <li>" + (en ? "Post RankusTalk (20+ chars): +1 ticket (1/day)" : "단지 랭커스톡 작성(20자 이상): +1장 지급 (1일 1회)") + "</li>",
        "      <li>" + (en ? "Share forecast link/card & friend visits: +3 tickets (up to 3/day)" : "가격예측 카톡/링크 공유 후 지인 접속 시: +3장 지급 (1일 최대 3명)") + "</li>",
        "      <li>" + (en ? "Max holding limit: 6 tickets (earned tickets never expire)" : "최대 보유 한도: 6장 (적립 티켓 소멸 없음)") + "</li>",
        "    </ul>",
        "  </div>",
        "</div>"
      ].join("");
      body.insertBefore(row, body.firstChild);

      var iconBtn = document.getElementById("offcanvasTicketIconBtn");
      var profileBtn = document.getElementById("offcanvasProfileBtn");
      var tooltip = document.getElementById("offcanvasTicketTooltip");
      var closeBtn = tooltip ? tooltip.querySelector(".offcanvasTicketTooltipClose") : null;
      var setTooltipOpen = function (open) {
        if (!tooltip || !iconBtn) return;
        tooltip.classList.toggle("is-open", !!open);
        iconBtn.setAttribute("aria-expanded", open ? "true" : "false");
      };
      row.addEventListener("click", function (ev) {
        ev.stopPropagation();
      });
      if (iconBtn) {
        iconBtn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          var nextOpen = tooltip ? !tooltip.classList.contains("is-open") : false;
          setTooltipOpen(nextOpen);
        });
      }
      if (profileBtn) {
        profileBtn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          setTooltipOpen(false);
          var rightEl = document.getElementById("offcanvasRight");
          var profileEl = document.getElementById("offcanvasProfile");
          if (rightEl && profileEl && typeof bootstrap !== "undefined" && bootstrap.Offcanvas) {
            var rightInst = bootstrap.Offcanvas.getInstance(rightEl);
            if (rightInst && rightEl.classList.contains("show")) {
              rightInst.hide();
            }
            bootstrap.Offcanvas.getOrCreateInstance(profileEl).show();
          } else {
            var lbl = document.querySelector("#offcanvasRight > .offcanvas-header > #offcanvasRightLabel");
            if (lbl) lbl.click();
          }
        });
      }
      if (closeBtn) {
        closeBtn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          setTooltipOpen(false);
        });
      }
      if (!offcanvasTooltipBound) {
        offcanvasTooltipBound = true;
        document.addEventListener("click", function (ev) {
          var tt = document.getElementById("offcanvasTicketTooltip");
          var rw = document.getElementById("offcanvasTicketRow");
          if (tt && tt.classList.contains("is-open") && rw && !rw.contains(ev.target)) {
            tt.classList.remove("is-open");
            var ib = document.getElementById("offcanvasTicketIconBtn");
            if (ib) ib.setAttribute("aria-expanded", "false");
          }
        });
      }
    }

    row.style.display = "flex";
    row.classList.toggle("is-empty", !st.unlimited && st.total <= 0);
    row.classList.toggle("is-bonus", !st.unlimited && st.total > BASE_MAX);

    var countEl = document.getElementById("offcanvasTicketCount");
    var timerEl = document.getElementById("offcanvasTicketTimer");
    var profileBtnEl = document.getElementById("offcanvasProfileBtn");
    if (profileBtnEl) {
      profileBtnEl.style.display = document.getElementById("offcanvasProfile") ? "inline-flex" : "none";
    }
    if (countEl) {
      if (st.unlimited) {
        countEl.innerHTML = en ? "Tickets <strong>&infin;</strong>" : "잔여 티켓 <strong>&infin;</strong>";
      } else {
        countEl.innerHTML = (en ? "Tickets " : "잔여 티켓 ") + "<strong>" + st.total + "</strong> / " + st.totalMax;
      }
    }
    if (timerEl) {
      if (!st.unlimited && st.nextRefillInMs > 0) {
        timerEl.textContent = formatRemainCompact(st.nextRefillInMs) + (en ? " +1" : " 후 +1");
        timerEl.style.display = "inline-flex";
      } else {
        timerEl.style.display = "none";
      }
    }

    renderOffcanvasProfileTicketSection(st);
  }

  // 2026-12-21: 2차 Offcanvas(#offcanvasProfile) 상단에 티켓 현황 카드 및 즐겨찾기/알람설정 메뉴 영역 렌더링
  function renderOffcanvasProfileTicketSection(st) {
    var body = document.querySelector("#offcanvasProfile > .offcanvas-body");
    if (!body) return;
    var sec = document.getElementById("offcanvasProfileTicketSection");
    if (!st || (!st.loggedIn && !st.unlimited)) {
      if (sec) sec.remove();
      return;
    }

    var en = isEnLang();
    var canUseReports = isUnlimitedUser();
    var ticketBadgeText = st.unlimited
      ? (en ? "Unlimited" : "무제한")
      : (st.total + " / " + st.totalMax + (en ? "" : "장"));
    var ticketBadgeClass = "optMenuBadge" + (st.unlimited || st.total > 0 ? " is-has-items" : " is-empty");
    var reportsBadgeHtml = canUseReports
      ? "<span id='offcanvasMyReportsCount' class='optMenuBadge" + (cachedMyReportsCount > 0 ? " is-has-items" : "") + "'>" + (cachedMyReportsCount !== null ? (en ? cachedMyReportsCount : cachedMyReportsCount + "개") : "-") + "</span>"
      : "<span class='optMenuBadge'>" + (en ? "Soon" : "준비중") + "</span>";

    var ticketTimerCaptionHtml = (!st.unlimited && st.nextRefillInMs > 0)
      ? "<div id='offcanvasMyTicketsCaption' class='optMenuTicketCaption" + (st.total <= 0 ? " is-empty" : "") + "'>"
        + "<i class='fa-regular fa-clock'></i><span>"
        + (en
          ? "Next auto-refill in <strong>" + formatRemainDuration(st.nextRefillInMs) + "</strong> (+1)"
          : "다음 자동충전까지 <strong>" + formatRemainDuration(st.nextRefillInMs) + "</strong> (+1장)")
        + "</span></div>"
      : "";

    var html = [
      "<div id='offcanvasProfileMyMenu' class='offcanvasProfileMyMenu'>",
      "  <button type='button' id='offcanvasMyTickets' class='optMenuBtn optMenuBtn--ticket" + (!st.unlimited && st.total <= 0 ? " is-empty" : "") + "' data-menu='tickets'>",
      "    <span class='optMenuLeft'><i class='fa-solid fa-ticket'></i><span>" + (en ? "My Forecast Tickets" : "보유 가격예측 티켓") + "</span></span>",
      "    <span id='offcanvasMyTicketsCount' class='" + ticketBadgeClass + "'>" + ticketBadgeText + "</span>",
      "  </button>",
      ticketTimerCaptionHtml,
      "  <button type='button' id='offcanvasMyReports' class='optMenuBtn' data-menu='reports'>",
      "    <span class='optMenuLeft'><i class='fa-solid fa-file-lines'></i><span>" + (en ? "Issued Reports" : "발행한 리포트") + "</span></span>",
      "    " + reportsBadgeHtml,
      "  </button>",
      "  <button type='button' id='offcanvasMyFavorites' class='optMenuBtn' data-menu='favorites'>",
      "    <span class='optMenuLeft'><span>" + (en ? "Favorites" : "즐겨찾기 관리") + "</span></span>",
      "    <span id='offcanvasMyFavoritesCount' class='optMenuBadge'>" + (en ? "0" : "0개") + "</span>",
      "  </button>",
      "  <button type='button' id='offcanvasMyAlerts' class='optMenuBtn' data-menu='alerts'>",
      "    <span class='optMenuLeft'><span>" + (en ? "Alert Settings" : "알람 설정") + "</span></span>",
      "    <span id='offcanvasMyAlertsBadge' class='optMenuBadge'>" + (en ? "Alerts" : "설정") + "</span>",
      "  </button>",
      "  <button type='button' id='offcanvasMyActivity' class='optMenuBtn' data-menu='activity'>",
      "    <span class='optMenuLeft'><span>" + (en ? "My Activity" : "내 활동 아카이브") + "</span></span>",
      "    <span class='optMenuBadge'>" + (en ? "View" : "보기") + "</span>",
      "  </button>",
      "  <button type='button' id='offcanvasMyHomeBudget' class='optMenuBtn' data-menu='personal'>",
      "    <span class='optMenuLeft'><span>" + (en ? "RealRankus Settings" : "리얼랭커스 설정") + "</span></span>",
      "    <span class='optMenuBadge'>" + (en ? "Set" : "설정") + "</span>",
      "  </button>",
      "</div>"
    ].join("");

    if (!sec) {
      sec = document.createElement("div");
      sec.id = "offcanvasProfileTicketSection";
      sec.className = "offcanvasProfileTicketSection";
      body.insertBefore(sec, body.firstChild);
    }
    sec.innerHTML = html;

    var ticketsBtn = document.getElementById("offcanvasMyTickets");
    var reportsBtn = document.getElementById("offcanvasMyReports");
    var favBtn = document.getElementById("offcanvasMyFavorites");
    var alertBtn = document.getElementById("offcanvasMyAlerts");
    var activityBtn = document.getElementById("offcanvasMyActivity");
    var personalBtn = document.getElementById("offcanvasMyHomeBudget");
    var notifySoon = function (label) {
      if (typeof toastr !== "undefined") {
        toastr.info(label + " 기능은 곧 오픈 예정입니다.");
      }
    };
    if (ticketsBtn) {
      ticketsBtn.onclick = function () {
        notifySoon(en ? "Ticket Purchase" : "가격예측 티켓 구매");
      };
    }
    if (reportsBtn) {
      reportsBtn.onclick = function () {
        if (!canUseReports) {
          notifySoon(en ? "Issued Reports" : "발행한 리포트");
          return;
        }
        if (typeof window.openMyReportsModal === "function" && document.getElementById("myReportsModal")) {
          window.openMyReportsModal();
        } else if (typeof toastr !== "undefined") {
          toastr.info(en ? "Open issued reports from the main page." : "메인 화면에서 발행한 리포트 보관함을 확인하실 수 있습니다.");
        }
      };
    }
    if (favBtn) {
      favBtn.onclick = function () {
        if (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.openUnifiedSettingsModal === "function") {
          window.RealrankusPersonalization.openUnifiedSettingsModal("favorites");
        } else if (window.RealrankusFavorites && typeof window.RealrankusFavorites.openModal === "function") {
          window.RealrankusFavorites.openModal();
        } else {
          notifySoon(en ? "Favorites" : "즐겨찾기 단지");
        }
      };
    }
    if (alertBtn) {
      alertBtn.onclick = function () {
        if (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.openUnifiedSettingsModal === "function") {
          window.RealrankusPersonalization.openUnifiedSettingsModal("alerts");
        } else if (typeof window.openAppNotificationSettingsModal === "function") {
          window.openAppNotificationSettingsModal();
        } else {
          notifySoon(en ? "Alert Settings" : "알람 설정");
        }
      };
    }
    if (activityBtn) {
      activityBtn.onclick = function () {
        if (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.openUnifiedSettingsModal === "function") {
          window.RealrankusPersonalization.openUnifiedSettingsModal("activity");
        } else {
          notifySoon(en ? "My Activity" : "내 활동 아카이브");
        }
      };
    }
    if (personalBtn) {
      personalBtn.onclick = function () {
        if (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.openUnifiedSettingsModal === "function") {
          window.RealrankusPersonalization.openUnifiedSettingsModal("general");
        } else {
          notifySoon(en ? "RealRankus Settings" : "리얼랭커스 설정");
        }
      };
    }
    if (window.RealrankusFavorites && typeof window.RealrankusFavorites.updateBadge === "function") {
      window.RealrankusFavorites.updateBadge();
    }
    if (window.RealrankusNotificationSettings && typeof window.RealrankusNotificationSettings.updateBadge === "function") {
      window.RealrankusNotificationSettings.updateBadge();
    }

    bindOffcanvasProfileRefresh();
    if (canUseReports) {
      syncOffcanvasMyReportsCount();
    }
  }

  // 2026-12-21: 내정보 Offcanvas(#offcanvasProfile)가 열릴 때마다 발행한 리포트 개수 리프레시
  var offcanvasProfileRefreshBound = false;
  function bindOffcanvasProfileRefresh() {
    if (offcanvasProfileRefreshBound) return;
    var profileEl = document.getElementById("offcanvasProfile");
    if (!profileEl) return;
    offcanvasProfileRefreshBound = true;
    profileEl.addEventListener("show.bs.offcanvas", function () {
      if (isUnlimitedUser()) {
        syncOffcanvasMyReportsCount(true);
      }
    });
  }

  // 2026-12-21: 발행한 리포트 개수 조회 (LocalStorage + Firebase RTDB user_reports/{uid} 병합)
  function syncOffcanvasMyReportsCount(forceRefresh) {
    bindOffcanvasProfileRefresh();
    var badgeEl = document.getElementById("offcanvasMyReportsCount");
    var uid = getCurrentUid();
    var en = isEnLang();
    var applyCount = function (cnt) {
      cachedMyReportsCount = cnt;
      var el = document.getElementById("offcanvasMyReportsCount");
      if (!el) return;
      el.textContent = en ? String(cnt) : (cnt + "개");
      el.classList.toggle("is-has-items", cnt > 0);
    };

    var map = Object.create(null);
    try {
      var localRaw = localStorage.getItem("realrankus_my_reports");
      if (localRaw) {
        var localList = JSON.parse(localRaw);
        if (Array.isArray(localList)) {
          for (var i = 0; i < localList.length; i++) {
            var k = localList[i] && (localList[i].dbKey || localList[i].orderId);
            if (k) map[k] = true;
          }
        }
      }
    } catch (e) {}

    if (cachedMyReportsCount === null || forceRefresh) {
      applyCount(Object.keys(map).length);
    }

    if (!uid) return;
    if (!forceRefresh && cachedMyReportsUid === uid && cachedMyReportsCount !== null) {
      applyCount(cachedMyReportsCount);
      return;
    }
    cachedMyReportsUid = uid;

    var rtdbRef = null;
    try {
      if (typeof requestReport_db !== "undefined" && requestReport_db.database) {
        rtdbRef = requestReport_db.database().ref("user_reports/" + uid);
      } else if (typeof firebase !== "undefined" && firebase.database) {
        rtdbRef = firebase.database().ref("user_reports/" + uid);
      }
    } catch (e) {}

    if (!rtdbRef) return;
    rtdbRef.once("value").then(function (snap) {
      if (snap && snap.exists() && snap.val()) {
        var dbObj = snap.val();
        Object.keys(dbObj).forEach(function (k) {
          if (dbObj[k]) map[k] = true;
        });
      }
      applyCount(Object.keys(map).length);
    }).catch(function () {});
  }

  function detachListener() {
    if (activeRef && activeListener) {
      try {
        activeRef.off("value", activeListener);
      } catch (e) {}
    }
    activeRef = null;
    activeListener = null;
    activeUid = "";
  }

  function bindRealtimeListener() {
    if (typeof firebase === "undefined" || !firebase.database) return;
    var uid = getCurrentUid();
    if (!uid) {
      detachListener();
      cachedTicket = null;
      prevTotalCount = null;
      updateAllTicketBadges();
      return;
    }
    if (uid === activeUid && activeRef) return;

    detachListener();
    activeUid = uid;
    try {
      firebase.database().ref(".info/serverTimeOffset").on("value", function (snap) {
        serverTimeOffsetMs = snap.val() || 0;
        updateAllTicketBadges();
      });
    } catch (e) {}

    activeRef = firebase.database().ref("users_moved/" + uid + "/pred_ticket");
    activeListener = function (snap) {
      var val = snap.val();
      var now = getServerNow();
      var prevBonus = cachedTicket && typeof cachedTicket.bonusCount === "number" ? cachedTicket.bonusCount : 0;
      var unseenShareAdded = val && typeof val.unseenShareAdded === "number" ? Math.max(0, Math.floor(val.unseenShareAdded)) : 0;
      cachedTicket = computeRefilledState(val, now);
      var newTotal = Math.min(TOTAL_MAX, cachedTicket.baseCount + cachedTicket.bonusCount);

      // 2026-12-21: 랭커스톡 지급 시 공유 토스트 중복 차단 + 실제 증가분(+N회) 및 미접속 중 충전분 알림
      var bonusDelta = cachedTicket.bonusCount - prevBonus;
      var shouldNotifyShare = !suppressNextShareToast && (
        unseenShareAdded > 0 || (prevTotalCount !== null && bonusDelta > 0)
      );
      if (suppressNextShareToast && bonusDelta > 0) {
        suppressNextShareToast = false;
      }
      if (shouldNotifyShare) {
        var notifyAdded = unseenShareAdded > 0 ? unseenShareAdded : bonusDelta;
        if (unseenShareAdded > 0 && activeRef) {
          activeRef.child("unseenShareAdded").set(0).catch(function () {});
        }
        if (notifyAdded > 0 && typeof toastr !== "undefined") {
          toastr.success(
            isEnLang()
              ? "A friend opened your shared link! +" + notifyAdded + " forecast ticket(s) added. (" + newTotal + "/" + TOTAL_MAX + ")"
              : "지인이 공유 링크를 확인했습니다! 가격예측 조회권 +" + notifyAdded + "회가 지급되었습니다. (보유 " + newTotal + "회)"
          );
        }
        if (typeof window.onPredTicketRecharged === "function") {
          window.onPredTicketRecharged(getStatus());
        }
      }
      prevTotalCount = newTotal;

      // 최초 생성 사용자라면 DB에 초기 3회 저장
      if (!val && !isUnlimitedUser()) {
        activeRef.set(cachedTicket).catch(function () {});
      }
      updateAllTicketBadges();
    };
    activeRef.on("value", activeListener);
  }

  async function consumeForView(searchCode, areaKey, opts) {
    opts = opts || {};
    if (opts.bypassFreeShare || isFreeShareMatch(searchCode, areaKey)) {
      return { allowed: true, wasFreeReview: true, status: getStatus() };
    }
    if (isUnlimitedUser()) {
      return { allowed: true, wasFreeReview: true, status: getStatus() };
    }

    // 2026-12-07: 실제 Firebase Auth 세션 검증 완료 후 차감 수행
    var uid = getCurrentUid();
    if (!uid && typeof window.ensureVerifiedAuth === "function") {
      var authRes = await window.ensureVerifiedAuth();
      if (authRes && authRes.ok && authRes.uid) {
        uid = authRes.uid;
        bindRealtimeListener();
      }
    }
    if (!uid || typeof firebase === "undefined" || !firebase.database) {
      return { allowed: false, reason: "login_required", status: getStatus() };
    }

    var now = getServerNow();
    if (window.RRAnalytics) window.RRAnalytics.trackFunnel("price_pred_open");
    var unlockKey = makeUnlockKey(searchCode, areaKey, opts.dataVersion);
    var ref = firebase.database().ref("users_moved/" + uid + "/pred_ticket");

    var txResult = { allowed: false, reason: "exhausted", wasFreeReview: false };

    return ref.transaction(function (current) {
      var st = computeRefilledState(current, now);
      if (st.unlocked && st.unlocked[unlockKey]) {
        txResult = { allowed: true, reason: "already_unlocked", wasFreeReview: true };
        return st;
      }
      var total = st.baseCount + st.bonusCount;
      if (total <= 0) {
        txResult = { allowed: false, reason: "exhausted", wasFreeReview: false };
        return st;
      }
      // 기본 조회권(baseCount) 우선 차감 -> 12시간 자동 충전 타이머 즉시 가동
      if (st.baseCount > 0) {
        var wasFull = st.baseCount >= BASE_MAX;
        st.baseCount -= 1;
        if (wasFull) st.lastRefillAt = now;
      } else {
        st.bonusCount = Math.max(0, st.bonusCount - 1);
      }
      if (st.baseCount + st.bonusCount <= 0) {
        st.depletedCount = (Number(st.depletedCount) || 0) + 1;
        st.lastDepletedAt = now;
      }
      st.unlocked[unlockKey] = now;
      txResult = { allowed: true, reason: "consumed", wasFreeReview: false };
      if (window.RRAnalytics) window.RRAnalytics.trackFunnel("price_pred_run");
      return st;
    }).then(function (res) {
      if (res && res.snapshot) {
        cachedTicket = computeRefilledState(res.snapshot.val(), now);
        prevTotalCount = Math.min(TOTAL_MAX, cachedTicket.baseCount + cachedTicket.bonusCount);
        updateAllTicketBadges();
      }
      return {
        allowed: txResult.allowed,
        reason: txResult.reason,
        wasFreeReview: txResult.wasFreeReview,
        status: getStatus(),
      };
    }).catch(function (err) {
      console.warn("[PredTicketManager] consumeForView tx failed:", err);
      return { allowed: false, reason: "db_error", status: getStatus() };
    });
  }

  // 2026-12-07: 단지 랭커스톡 원글 작성 시 당일 1회 +1회 지급 (미사용 소멸 없음, 최대 보유 6회 상한)
  async function grantRankusTalkReward(commentText) {
    var cleanText = String(commentText || "").replace(/\s+/g, "");
    if (cleanText.length < TALK_MIN_CHARS) {
      return { granted: false, reason: "too_short", minChars: TALK_MIN_CHARS, status: getStatus() };
    }
    if (isUnlimitedUser()) {
      return { granted: false, reason: "unlimited", status: getStatus() };
    }

    var uid = getCurrentUid();
    if (!uid && typeof window.ensureVerifiedAuth === "function") {
      var authRes = await window.ensureVerifiedAuth();
      if (authRes && authRes.ok && authRes.uid) {
        uid = authRes.uid;
        bindRealtimeListener();
      }
    }
    if (!uid || typeof firebase === "undefined" || !firebase.database) {
      return { granted: false, reason: "login_required", status: getStatus() };
    }

    var now = getServerNow();
    var kst = getKstDateInfo(now);
    var ref = firebase.database().ref("users_moved/" + uid + "/pred_ticket");
    var txOutcome = { granted: false, reason: "already_claimed_today", added: 0 };

    suppressNextShareToast = true;
    return ref.transaction(function (current) {
      var st = computeRefilledState(current, now);
      if (st.talkRewardDate === kst.dash) {
        txOutcome = { granted: false, reason: "already_claimed_today", added: 0 };
        return st;
      }
      var curTotal = st.baseCount + st.bonusCount;
      var room = Math.max(0, TOTAL_MAX - curTotal);
      if (room <= 0) {
        // 이미 6/6 가득 찬 경우 당일 1회 기회를 소모하지 않음
        txOutcome = { granted: false, reason: "already_full", added: 0 };
        return st;
      }
      var added = Math.min(room, TALK_REWARD);
      st.bonusCount += added;
      st.talkRewardDate = kst.dash;
      st.talkRewardTotal = (Number(st.talkRewardTotal) || 0) + 1;
      st.lastTalkRewardAt = now;
      txOutcome = { granted: true, reason: "granted", added: added };
      return st;
    }).then(function (res) {
      suppressNextShareToast = false;
      if (res && res.snapshot) {
        cachedTicket = computeRefilledState(res.snapshot.val(), now);
        prevTotalCount = Math.min(TOTAL_MAX, cachedTicket.baseCount + cachedTicket.bonusCount);
        updateAllTicketBadges();
      }
      if (txOutcome.granted && typeof window.onPredTicketRecharged === "function") {
        window.onPredTicketRecharged(getStatus());
      }
      return {
        granted: txOutcome.granted,
        reason: txOutcome.reason,
        added: txOutcome.added,
        status: getStatus(),
      };
    }).catch(function (err) {
      suppressNextShareToast = false;
      console.warn("[PredTicketManager] grantRankusTalkReward tx failed:", err);
      return { granted: false, reason: "db_error", added: 0, status: getStatus() };
    });
  }

  function getOrCreateVisitorId() {
    var uid = getCurrentUid();
    if (uid) return "u_" + uid;
    try {
      var vid = localStorage.getItem("rr_pred_visitor_id");
      if (!vid) {
        vid = "v_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10);
        localStorage.setItem("rr_pred_visitor_id", vid);
      }
      return vid;
    } catch (e) {
      return "v_" + Date.now().toString(36);
    }
  }

  function recordMyShareId(shareId) {
    try {
      var arr = JSON.parse(localStorage.getItem("rr_my_pred_shares") || "[]");
      if (!Array.isArray(arr)) arr = [];
      arr.push(shareId);
      if (arr.length > 40) arr = arr.slice(arr.length - 40);
      localStorage.setItem("rr_my_pred_shares", JSON.stringify(arr));
    } catch (e) {}
  }

  function isMyOwnShareId(shareId) {
    try {
      var arr = JSON.parse(localStorage.getItem("rr_my_pred_shares") || "[]");
      return Array.isArray(arr) && arr.indexOf(shareId) !== -1;
    } catch (e) {
      return false;
    }
  }

  function getShareWorkerBase() {
    return String(window.PRED_SHARE_WORKER_URL || DEFAULT_SHARE_WORKER_URL).replace(/\/+$/, "");
  }

  function uploadShareCardToR2(blob, meta) {
    meta = meta || {};
    var kst = getKstDateInfo(getServerNow());
    var ym = encodeURIComponent(meta.ym || kst.ym);
    var code = encodeURIComponent(String(meta.searchCode || "apt"));
    var area = encodeURIComponent(normalizeAreaKey(meta.areaKey || meta.areaLabel || "0"));
    var endpoint = getShareWorkerBase() + "/upload?ym=" + ym + "&code=" + code + "&area=" + area;

    return fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": blob.type || "image/jpeg" },
      body: blob,
    })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        if (data && data.ok && data.imageUrl) return data.imageUrl;
        throw new Error("Invalid upload response");
      });
  }

  function createShareRecord(meta) {
    meta = meta || {};
    var uid = getCurrentUid();
    var shareId = "ps_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
    var baseOrigin = "https://www.realrankus.com";
    var pathPrefix = isEnLang() ? "/en/" : "/";
    var params = new URLSearchParams();
    if (meta.reg) params.set("reg", meta.reg);
    if (meta.sub) params.set("sub", meta.sub);
    if (meta.mon) params.set("mon", meta.mon);
    if (meta.complexIdx !== undefined && meta.complexIdx !== null && meta.complexIdx !== "") {
      params.set("complex", String(meta.complexIdx));
    }
    params.set("pred", "1");
    if (meta.areaIdx !== undefined && meta.areaIdx !== null) params.set("areaIdx", String(meta.areaIdx));
    if (meta.areaLabel) params.set("area", String(meta.areaLabel));
    if (meta.searchCode) params.set("code", String(meta.searchCode));
    params.set("ref", shareId);

    var shareUrl = baseOrigin + pathPrefix + "?" + params.toString();
    recordMyShareId(shareId);

    var shareChannel = String(meta.channel || "pred_card");
    var record = {
      sharerUid: uid || "",
      channel: shareChannel,
      reg: meta.reg || "",
      sub: meta.sub || "",
      mon: meta.mon || "",
      complexIdx: meta.complexIdx !== undefined ? meta.complexIdx : "",
      searchCode: String(meta.searchCode || ""),
      areaIdx: meta.areaIdx !== undefined ? meta.areaIdx : 0,
      areaLabel: String(meta.areaLabel || ""),
      areaKey: normalizeAreaKey(meta.areaKey || meta.areaLabel || ""),
      aptName: String(meta.aptName || ""),
      imageUrl: meta.imageUrl || FALLBACK_OG_IMAGE,
      createdAt: getServerNow(),
    };

    if (typeof firebase !== "undefined" && firebase.database && uid) {
      if (!meta.skipAnalyticsTrack && window.RRAnalytics) window.RRAnalytics.trackShare(shareChannel);
      return firebase.database().ref("pred_shares/" + shareId).set(record).then(function () {
        return { shareId: shareId, shareUrl: shareUrl, record: record };
      }).catch(function () {
        return { shareId: shareId, shareUrl: shareUrl, record: record };
      });
    }
    return Promise.resolve({ shareId: shareId, shareUrl: shareUrl, record: record });
  }

  function claimReferralOnVisit(shareId) {
    if (!shareId || typeof firebase === "undefined" || !firebase.database) {
      return Promise.resolve({ claimed: false, reason: "no_share_id" });
    }
    var shareRef = firebase.database().ref("pred_shares/" + shareId);
    return shareRef.once("value").then(function (snap) {
      var rec = snap.val();
      if (!rec) return { claimed: false, reason: "not_found" };

      // 공유 링크 진입자에게 해당 1개 단지·평형 비로그인 무료 열람 권한 부여
      freeShareGrant = {
        shareId: shareId,
        searchCode: String(rec.searchCode || ""),
        areaKey: normalizeAreaKey(rec.areaKey || rec.areaLabel || ""),
      };

      // 본인 클릭 차단
      var curUid = getCurrentUid();
      if (!rec.sharerUid || isMyOwnShareId(shareId) || (curUid && curUid === rec.sharerUid)) {
        return { claimed: false, reason: "self_visit", shareRecord: rec };
      }

      var visitorId = getOrCreateVisitorId();
      var visitorRef = shareRef.child("visitors/" + visitorId);
      var isFirstVisit = false;
      var now = getServerNow();

      return visitorRef.transaction(function (existing) {
        if (existing) {
          isFirstVisit = false;
          return; // 이미 방문한 지인 -> 중복 지급 차단
        }
        isFirstVisit = true;
        return now;
      }).then(function () {
        if (!isFirstVisit) {
          return { claimed: false, reason: "duplicate_visitor", shareRecord: rec };
        }
        // 공유자(A)에게 +3회 리워드 지급 (1일 최대 3명=+9회, 최대 보유 6회)
        var sharerTicketRef = firebase.database().ref("users_moved/" + rec.sharerUid + "/pred_ticket");
        return sharerTicketRef.transaction(function (curr) {
          var st = computeRefilledState(curr, now);
          if (st.dailyRewardTimes >= DAILY_REWARD_MAX_TIMES) {
            return st;
          }
          var prevB = st.bonusCount;
          st.dailyRewardTimes += 1;
          var room = Math.max(0, TOTAL_MAX - st.baseCount);
          st.bonusCount = Math.min(room, st.bonusCount + SHARE_REWARD);
          var actualAdded = Math.max(0, st.bonusCount - prevB);
          st.shareRewardTotal = (Number(st.shareRewardTotal) || 0) + 1;
          st.lastShareRewardAt = now;
          if (actualAdded > 0) {
            var prevUnseen = curr && typeof curr.unseenShareAdded === "number" ? Math.max(0, Math.floor(curr.unseenShareAdded)) : 0;
            st.unseenShareAdded = prevUnseen + actualAdded;
          }
          return st;
        }).then(function () {
          return { claimed: true, shareRecord: rec };
        });
      });
    }).catch(function (err) {
      console.warn("[PredTicketManager] claimReferralOnVisit error:", err);
      return { claimed: false, reason: "error" };
    });
  }

  function sendKakaoImageCard(meta, imageUrl, shareUrl) {
    var en = isEnLang();
    var aptName = (meta && meta.aptName) || (en ? "Apartment" : "아파트");
    var areaLabel = (meta && meta.areaLabel) || "";
    var title = en
      ? aptName + (areaLabel ? " " + areaLabel : "")
      : aptName + (areaLabel ? " " + areaLabel : "");
    var desc = (meta && meta.summaryText) || (en
      ? "Check fair value, market scenarios & 3D floorplan for free."
      : "현재 적정가, 상승장/조정장 시나리오와 3D 평면도를 바로 확인해 보세요.");
    var finalImg = imageUrl || FALLBACK_OG_IMAGE;

    if (typeof Kakao !== "undefined" && Kakao.Share && typeof Kakao.Share.sendDefault === "function") {
      try {
        var feedPayload = {
          objectType: "feed",
          content: {
            title: title,
            description: desc,
            imageUrl: finalImg,
            imageWidth: (meta && meta.imageWidth) ? meta.imageWidth : 1200,
            imageHeight: (meta && meta.imageHeight) ? meta.imageHeight : 650,
            link: {
              mobileWebUrl: shareUrl,
              webUrl: shareUrl,
            },
          },
          buttons: [
            {
              title: en ? "View RealRankus Price Forecast" : "리얼랭커스 가격예측 보기",
              link: {
                mobileWebUrl: shareUrl,
                webUrl: shareUrl,
              },
            },
          ],
        };
        if (meta && Array.isArray(meta.kakaoItems) && meta.kakaoItems.length > 0) {
          feedPayload.itemContent = {
            items: meta.kakaoItems,
          };
        }
        Kakao.Share.sendDefault(feedPayload);
        return true;
      } catch (e) {
        console.warn("[PredTicketManager] Kakao.Share.sendDefault failed:", e);
      }
    }

    // Kakao SDK 미초기화 시 폴백: 공용 공유 시트(PC 커스텀 모달 / 모바일 OS 공유창) 우선
    if (window.RRShareHub && typeof window.RRShareHub.openSheet === "function") {
      window.RRShareHub.openSheet({
        title: title,
        text: desc,
        url: shareUrl,
        imageUrl: finalImg,
        en: en
      });
      return true;
    }
    if (navigator.share) {
      navigator.share({ title: title, text: desc, url: shareUrl }).catch(function () {});
      return true;
    }
    try {
      navigator.clipboard.writeText(shareUrl);
      if (typeof toastr !== "undefined") {
        toastr.info(en ? "Share link copied!" : "공유 링크가 복사되었습니다. 지인에게 보내면 접속 시 +3회 충전됩니다.");
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  // 2026-12-26: 단지 상세 모달 상단 가격예측 배너 하단 오버레이 툴팁 (풀충전 / 0장 소진 넛지)
  function readNudgeStore() {
    try {
      var raw = localStorage.getItem(NUDGE_STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function writeNudgeStore(obj) {
    try {
      localStorage.setItem(NUDGE_STORAGE_KEY, JSON.stringify(obj || {}));
    } catch (e) {}
  }

  function syncNudgeRecoveryReset(st) {
    if (!st || !st.loggedIn || st.unlimited) return;
    if (st.total > 0) {
      nudgeSessionShown.empty = false;
      var store = readNudgeStore();
      if (store.emptyCycleCount) {
        store.emptyCycleCount = 0;
        writeNudgeStore(store);
      }
    }
  }

  function clearNudgeTimers() {
    if (nudgeShowTimer) {
      clearTimeout(nudgeShowTimer);
      nudgeShowTimer = null;
    }
    if (nudgeHideTimer) {
      clearTimeout(nudgeHideTimer);
      nudgeHideTimer = null;
    }
  }

  function dismissBaseModalNudge(markDismissed) {
    clearNudgeTimers();
    var existing = document.getElementById("baseModalPredNudge");
    if (existing) {
      var kind = existing.getAttribute("data-nudge-kind") || "";
      existing.classList.remove("is-open");
      setTimeout(function () {
        if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      }, 180);
      if (markDismissed && kind === "full") {
        var store = readNudgeStore();
        store.fullMutedUntil = getServerNow() + 24 * 60 * 60 * 1000;
        writeNudgeStore(store);
      }
    }
  }

  function buildBaseModalNudgeSpec(st, opts) {
    opts = opts || {};
    if (!st || !st.loggedIn || st.unlimited) return null;
    if (opts.searchCode && isFreeShareMatch(opts.searchCode, opts.areaLabel || "")) return null;

    var en = isEnLang();
    var now = getServerNow();
    var today = getKstDateInfo(now).dash;
    var store = readNudgeStore();

    // 1) 풀충전 / 다량 보유 (기본 3장 이상 또는 보너스 포함 3장 이상)
    if (st.total >= st.baseMax) {
      if (nudgeSessionShown.full) return null;
      if (store.fullDate === today) return null;
      if (store.fullMutedUntil && now < Number(store.fullMutedUntil)) return null;

      var isExactBaseFull = st.baseCount >= st.baseMax && st.bonusCount <= 0;
      var fullHtml = isExactBaseFull
        ? (en
          ? "<strong>" + st.total + "</strong> tickets are ready. Check <strong>" + st.total + "</strong> price forecasts now."
          : "티켓 <strong>" + st.total + "장</strong>이 가득 찼어요. 지금 바로 <strong>" + st.total + "회</strong> 가격예측을 확인해 보세요.")
        : (en
          ? "You have <strong>" + st.total + "</strong> tickets. Check <strong>" + st.total + "</strong> price forecasts now."
          : "보유 티켓이 <strong>" + st.total + "장</strong>이에요. 지금 바로 <strong>" + st.total + "회</strong> 가격예측을 확인할 수 있어요.");

      return {
        kind: "full",
        variant: "is-full",
        iconClass: "fa-solid fa-ticket",
        html: fullHtml,
      };
    }

    // 2) 티켓 0장 (소진) - 이미 열람 완료한 단지·평형은 제외
    if (st.total <= 0) {
      if (opts.searchCode && isUnlocked(opts.searchCode, opts.areaLabel || "")) return null;
      if (nudgeSessionShown.empty) return null;
      var emptyDayCount = store.emptyDate === today ? (Number(store.emptyDayCount) || 0) : 0;
      if (emptyDayCount >= 2) return null;

      var canTalk = !st.hasTalkRewardToday;
      var canShare = st.dailyRewardTimes < st.dailyRewardMax;
      var talkAmt = TALK_REWARD || 1;
      var shareAmt = SHARE_REWARD || 3;

      if (canTalk && canShare) {
        return {
          kind: "empty",
          variant: "is-empty",
          iconClass: "fa-solid fa-bolt",
          html: en
            ? "<strong>0</strong> tickets remaining. Recharge via 20+ char RankusTalk (+" + talkAmt + ") or forecast share (+" + shareAmt + ")."
            : "보유 티켓이 <strong>0장</strong>이에요. 랭커스톡 <strong>20자(+" + talkAmt + "장)</strong> 또는 예측 <strong>공유(+" + shareAmt + "장)</strong>로 충전할 수 있어요.",
        };
      }
      if (!canTalk && canShare) {
        return {
          kind: "empty",
          variant: "is-empty",
          iconClass: "fa-solid fa-share-nodes",
          html: en
            ? "<strong>0</strong> tickets remaining. Share a forecast link to receive +" + shareAmt + " when a friend visits."
            : "보유 티켓이 <strong>0장</strong>이에요. 가격예측 <strong>공유</strong> 후 지인이 접속하면 <strong>+" + shareAmt + "장</strong>이 충전돼요.",
        };
      }
      if (canTalk && !canShare) {
        return {
          kind: "empty",
          variant: "is-empty",
          iconClass: "fa-solid fa-pen-to-square",
          html: en
            ? "<strong>0</strong> tickets remaining. Post a 20+ char RankusTalk to receive +" + talkAmt + " ticket."
            : "보유 티켓이 <strong>0장</strong>이에요. 랭커스톡을 <strong>20자 이상</strong> 작성하면 <strong>+" + talkAmt + "장</strong>이 충전돼요.",
        };
      }
      var remainText = st.nextRefillInMs > 0 ? formatRemainDuration(st.nextRefillInMs) : (en ? "12h" : "12시간");
      return {
        kind: "empty",
        variant: "is-limit",
        iconClass: "fa-regular fa-clock",
        html: en
          ? "Daily recharge limit reached. Next auto-refill in <strong>" + remainText + "</strong>."
          : "오늘 추가 충전 한도를 모두 사용했어요. 다음 자동충전까지 <strong>" + remainText + "</strong> 남았어요.",
      };
    }

    return null;
  }

  function scheduleBaseModalNudge(opts) {
    opts = opts || {};
    dismissBaseModalNudge(false);

    var wrap = document.querySelector("#aptDetail .baseModalPredTopWrap");
    var banner = wrap ? wrap.querySelector(".baseModalPredTopBanner") : null;
    if (!wrap || !banner || banner.classList.contains("is-soon")) return;

    var st = getStatus();
    var spec = buildBaseModalNudgeSpec(st, opts);
    if (!spec) return;

    nudgeShowTimer = setTimeout(function () {
      var curWrap = document.querySelector("#aptDetail .baseModalPredTopWrap");
      var curBanner = curWrap ? curWrap.querySelector(".baseModalPredTopBanner") : null;
      var modalEl = document.getElementById("baseModal");
      if (!curWrap || !curBanner || !modalEl || !modalEl.classList.contains("show")) return;

      var latestSt = getStatus();
      var latestSpec = buildBaseModalNudgeSpec(latestSt, opts);
      if (!latestSpec) return;

      var tip = document.createElement("div");
      tip.id = "baseModalPredNudge";
      tip.className = "baseModalPredNudge " + latestSpec.variant;
      tip.setAttribute("role", "status");
      tip.setAttribute("data-nudge-kind", latestSpec.kind);
      tip.setAttribute("data-html2canvas-ignore", "true");
      tip.innerHTML = [
        "<span class='baseModalPredNudgeArrow' aria-hidden='true'></span>",
        "<span class='baseModalPredNudgeIcon'><i class='" + latestSpec.iconClass + "'></i></span>",
        "<div class='baseModalPredNudgeText'>" + latestSpec.html + "</div>",
        "<button type='button' class='baseModalPredNudgeClose' aria-label='닫기'><i class='fa-solid fa-xmark'></i></button>",
      ].join("");

      curWrap.appendChild(tip);

      // 화살표 꼬리를 배너 내 티켓 배지 정중앙 아래로 정렬
      try {
        var badgeEl = curBanner.querySelector(".baseModalPredTopTicket");
        var arrowEl = tip.querySelector(".baseModalPredNudgeArrow");
        if (badgeEl && arrowEl) {
          var wRect = curWrap.getBoundingClientRect();
          var bRect = badgeEl.getBoundingClientRect();
          if (wRect.width > 0 && bRect.width > 0) {
            var centerX = Math.round(bRect.left + bRect.width / 2 - wRect.left - 6);
            var clampedX = Math.max(24, Math.min(Math.round(wRect.width - 36), centerX));
            arrowEl.style.left = clampedX + "px";
          }
        }
      } catch (e) {}

      // 노출 빈도 기록
      var now = getServerNow();
      var today = getKstDateInfo(now).dash;
      var store = readNudgeStore();
      if (latestSpec.kind === "full") {
        nudgeSessionShown.full = true;
        store.fullDate = today;
      } else {
        var prevEmptyDate = store.emptyDate;
        nudgeSessionShown.empty = true;
        store.emptyDate = today;
        store.emptyDayCount = (prevEmptyDate === today ? (Number(store.emptyDayCount) || 0) : 0) + 1;
        store.emptyCycleCount = (Number(store.emptyCycleCount) || 0) + 1;
      }
      writeNudgeStore(store);

      requestAnimationFrame(function () {
        tip.classList.add("is-open");
      });

      var closeBtn = tip.querySelector(".baseModalPredNudgeClose");
      if (closeBtn) {
        closeBtn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          dismissBaseModalNudge(true);
        });
      }

      tip.addEventListener("click", function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest(".baseModalPredNudgeClose")) return;
        dismissBaseModalNudge(true);
        if (typeof window.openPricePredictionModal === "function" && typeof opts.areaIdx === "number" && opts.areaIdx >= 0) {
          window.openPricePredictionModal(opts.areaIdx, opts.areaLabel || "");
        } else if (curBanner) {
          curBanner.click();
        }
      });

      // 스크롤 또는 모달 닫힘 시 즉시 정리
      var modalBody = modalEl.querySelector(".modal-body");
      if (modalBody) {
        var onBodyScroll = function () {
          dismissBaseModalNudge(false);
          modalBody.removeEventListener("scroll", onBodyScroll);
        };
        modalBody.addEventListener("scroll", onBodyScroll, { passive: true });
      }
      modalEl.addEventListener("hide.bs.modal", function onModalHide() {
        dismissBaseModalNudge(false);
        modalEl.removeEventListener("hide.bs.modal", onModalHide);
      });

      nudgeHideTimer = setTimeout(function () {
        dismissBaseModalNudge(false);
      }, 6000);
    }, 600);
  }

  function init() {
    // Firebase Auth 상태 변화에 따라 실시간 리스너 자동 연결
    var attachAuth = function () {
      if (typeof firebase !== "undefined" && firebase.auth) {
        try {
          firebase.auth().onAuthStateChanged(function () {
            bindRealtimeListener();
          });
        } catch (e) {}
      }
      bindRealtimeListener();
    };

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () {
        setTimeout(attachAuth, 350);
      });
    } else {
      setTimeout(attachAuth, 350);
    }

    // 1분마다 12시간 충전 카운트다운 및 자동 충전 표시 갱신
    if (!tickTimer) {
      tickTimer = setInterval(function () {
        if (activeUid) updateAllTicketBadges();
      }, 60000);
    }
  }

  window.PredTicketManager = {
    BASE_MAX: BASE_MAX,
    TOTAL_MAX: TOTAL_MAX,
    REFILL_MS: REFILL_MS,
    SHARE_REWARD: SHARE_REWARD,
    DAILY_REWARD_MAX_TIMES: DAILY_REWARD_MAX_TIMES,
    TALK_REWARD: TALK_REWARD,
    TALK_MIN_CHARS: TALK_MIN_CHARS,
    getStatus: getStatus,
    getCurrentDataVersion: getCurrentDataVersion,
    isUnlimitedUser: isUnlimitedUser,
    isUnlocked: isUnlocked,
    isUnlockedToday: isUnlockedToday,
    isFreeShareMatch: isFreeShareMatch,
    setFreeShareGrant: function (grant) { freeShareGrant = grant; },
    consumeForView: consumeForView,
    grantRankusTalkReward: grantRankusTalkReward,
    uploadShareCardToR2: uploadShareCardToR2,
    createShareRecord: createShareRecord,
    claimReferralOnVisit: claimReferralOnVisit,
    sendKakaoImageCard: sendKakaoImageCard,
    updateAllTicketBadges: updateAllTicketBadges,
    scheduleBaseModalNudge: scheduleBaseModalNudge,
    dismissBaseModalNudge: dismissBaseModalNudge,
    formatRemainDuration: formatRemainDuration,
    formatRemainCompact: formatRemainCompact,
    bindRealtimeListener: bindRealtimeListener,
  };

  init();
})();
