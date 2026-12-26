/*
 * [RealRankus 업데이트 이력 (2026-12-15 ~ 2026-12-26)]
 * - 2026-12-18: add member management with withdrawn archive and multi-admin accounts
 * - 2026-12-20: fix mobile hamburger menu and optimize mobile layouts for growth/comment admin / unify member_admin UI to dashboard shell layout / add mobile floating filter sheet and scroll-top to growth/member/comment admin / show refresh button in mobile filter sheet and add Back button close support
 * - 2026-12-21: apply unified ghost skeleton loading across growth, member, and comment pages
 * - 2026-12-26: add live auto-refill ticket calculation, unlock distribution, and share vs talk reward separation / 실시간 자동충전 주기 12시간 동기화 및 툴팁 안내 반영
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

  const TICKET_BASE_MAX = 3;
  const TICKET_REFILL_MS = 12 * 60 * 60 * 1000;

  const state = {
    adminEmail: "",
    mode: "active", // "active" | "withdrawn"
    rawActive: {},
    rawWithdrawn: {},
    rawPredShares: {},
    shareVisitorsByUid: {},
    activeList: [],
    withdrawnList: [],
    filteredList: [],
    search: "",
    provider: "ALL",
    status: "ALL",
    sortField: "recent",
    sortDir: "desc",
    page: 1,
    pageSize: 50,
    selectedUid: null,
  };

  let toastTimer = null;

  function showToast(msg) {
    const el = document.getElementById("memberToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function escHtml(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString("ko-KR");
  }

  function fmtDateTime(ts) {
    if (!ts) return "-";
    const d = new Date(ts);
    if (isNaN(d.getTime())) return "-";
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${y}-${m}-${day} ${hh}:${mm}`;
  }

  function fmtDate(isoOrTs) {
    if (!isoOrTs) return "-";
    const d = new Date(isoOrTs);
    if (isNaN(d.getTime())) return String(isoOrTs);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function normalizeProvider(raw) {
    const s = String(raw || "").trim().toUpperCase();
    if (s === "NAVER" || s === "KAKAO" || s === "APPLE") return s;
    return "UNKNOWN";
  }

  function fmtRemainShort(ms) {
    if (!ms || ms <= 0) return "";
    const totalMin = Math.ceil(ms / 60000);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return h > 0 ? `${h}시간 ${String(m).padStart(2, "0")}분` : `${m}분`;
  }

  function computeLiveTicketState(tk, now) {
    const src = tk && typeof tk === "object" ? tk : {};
    const hasRecord = !!(tk && typeof tk === "object");
    const rawBaseCount = typeof src.baseCount === "number" && isFinite(src.baseCount)
      ? Math.max(0, Math.min(TICKET_BASE_MAX, Math.floor(src.baseCount)))
      : TICKET_BASE_MAX;
    const bonusCount = typeof src.bonusCount === "number" && isFinite(src.bonusCount)
      ? Math.max(0, Math.floor(src.bonusCount))
      : 0;
    const lastRefillAt = typeof src.lastRefillAt === "number" && isFinite(src.lastRefillAt) ? src.lastRefillAt : 0;

    let baseCount = rawBaseCount;
    let effectiveLastRefillAt = lastRefillAt;
    let nextRefillInMs = 0;

    if (hasRecord && rawBaseCount < TICKET_BASE_MAX && lastRefillAt > 0) {
      const elapsed = Math.max(0, now - lastRefillAt);
      const gained = Math.floor(elapsed / TICKET_REFILL_MS);
      if (gained > 0) {
        baseCount = Math.min(TICKET_BASE_MAX, rawBaseCount + gained);
        effectiveLastRefillAt = baseCount >= TICKET_BASE_MAX ? now : lastRefillAt + gained * TICKET_REFILL_MS;
      }
      if (baseCount < TICKET_BASE_MAX) {
        nextRefillInMs = Math.max(0, effectiveLastRefillAt + TICKET_REFILL_MS - now);
      }
    }

    return {
      hasRecord,
      rawBaseCount,
      baseCount,
      bonusCount,
      rawTotalTickets: rawBaseCount + bonusCount,
      totalTickets: baseCount + bonusCount,
      autoRefilledDelta: Math.max(0, baseCount - rawBaseCount),
      lastRefillAt,
      nextRefillInMs,
    };
  }

  function buildShareVisitorsIndex(predShares) {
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

  function parseActiveRecord(uid, raw, nowTs) {
    const now = nowTs || Date.now();
    const data = raw && typeof raw === "object" ? raw : {};
    const p = data.profile && typeof data.profile === "object" ? data.profile : {};
    const st = data.status && typeof data.status === "object" ? data.status : {};
    const tk = data.pred_ticket && typeof data.pred_ticket === "object" ? data.pred_ticket : null;

    const provider = normalizeProvider(p.provider);
    const name = String(p.user_name || "").trim();
    const nickname = String(p.user_nick_name || "").trim();
    const email = String(p.email || "").trim();
    const mobile = String(p.mobile || "").trim();
    const gender = String(p.gender || "").trim();
    const birthyear = String(p.birthyear || "").trim();
    const birthday = String(p.birthday || "").trim();
    const age = String(p.age || "").trim();
    const adminMemo = String(data.admin_memo || "").trim();

    const blocked = st.blocked === true || st.blocked === "true";
    const accused = Number(st.accused || 0) || 0;
    const blockStart = String(st.block_start || "");
    const blockEnd = String(st.block_end || "");
    const blockDays = Number(st.block_days || 0) || 0;

    const liveTk = computeLiveTicketState(tk, now);
    const unlockedCount = tk && tk.unlocked && typeof tk.unlocked === "object" ? Object.keys(tk.unlocked).length : 0;
    const dailyRewardDate = tk ? String(tk.dailyRewardDate || "") : "";
    const dailyRewardTimes = tk ? (Number(tk.dailyRewardTimes || 0) || 0) : 0;
    const talkRewardDate = tk ? String(tk.talkRewardDate || "") : "";
    const shareRewardTotal = tk ? (Number(tk.shareRewardTotal || 0) || 0) : 0;
    const talkRewardTotal = tk ? (Number(tk.talkRewardTotal || 0) || 0) : 0;
    const lastShareRewardAt = tk ? (Number(tk.lastShareRewardAt || 0) || 0) : 0;
    const lastTalkRewardAt = tk ? (Number(tk.lastTalkRewardAt || 0) || 0) : 0;
    const depletedCount = tk ? (Number(tk.depletedCount || 0) || 0) : 0;
    const shareVisitors = state.shareVisitorsByUid[uid] || 0;

    const shareRewarded = shareRewardTotal > 0 || shareVisitors > 0 || dailyRewardTimes > 0 || (tk && (Number(tk.unseenShareAdded) || 0) > 0);
    const talkRewarded = talkRewardTotal > 0 || !!talkRewardDate || lastTalkRewardAt > 0;
    const isLiveDepleted = liveTk.hasRecord && liveTk.totalTickets <= 0;
    const isRawDepleted = liveTk.hasRecord && (liveTk.rawTotalTickets <= 0 || depletedCount > 0);

    const missingProfile = !nickname && !email && provider === "UNKNOWN";

    return {
      uid,
      provider,
      name,
      nickname,
      email,
      mobile,
      gender,
      birthyear,
      birthday,
      age,
      adminMemo,
      blocked,
      accused,
      blockStart,
      blockEnd,
      blockDays,
      rawBaseCount: liveTk.rawBaseCount,
      baseCount: liveTk.baseCount,
      bonusCount: liveTk.bonusCount,
      rawTotalTickets: liveTk.rawTotalTickets,
      totalTickets: liveTk.totalTickets,
      autoRefilledDelta: liveTk.autoRefilledDelta,
      nextRefillInMs: liveTk.nextRefillInMs,
      unlockedCount,
      lastRefillAt: liveTk.lastRefillAt,
      dailyRewardDate,
      dailyRewardTimes,
      talkRewardDate,
      shareRewardTotal,
      talkRewardTotal,
      lastShareRewardAt,
      lastTalkRewardAt,
      shareVisitors,
      shareRewarded,
      talkRewarded,
      depletedCount,
      isLiveDepleted,
      isRawDepleted,
      missingProfile,
      hasTicketRecord: liveTk.hasRecord,
      raw: data,
    };
  }

  function parseWithdrawnRecord(uid, raw) {
    const data = raw && typeof raw === "object" ? raw : {};
    const snap = data.snapshot && typeof data.snapshot === "object" ? data.snapshot : {};
    const p = snap.profile && typeof snap.profile === "object" ? snap.profile : {};
    const tk = snap.pred_ticket && typeof snap.pred_ticket === "object" ? snap.pred_ticket : {};

    const provider = normalizeProvider(p.provider);
    const name = String(p.user_name || "").trim();
    const nickname = String(p.user_nick_name || "").trim();
    const email = String(p.email || "").trim();
    const mobile = String(p.mobile || "").trim();
    const adminMemo = String(snap.admin_memo || "").trim();
    const withdrawnTs = Number(data.withdrawn_ts || 0) || (data.withdrawn_at ? Date.parse(data.withdrawn_at) || 0 : 0);
    const withdrawnAt = data.withdrawn_at || "";
    const retentionUntil = data.retention_until || "";
    const retentionYears = Number(data.retention_years || 0) || 0;
    const withdrawReason = String(data.withdraw_reason || "").trim();
    const processedBy = String(data.processed_by || "").trim();
    const unlockedCount = tk.unlocked && typeof tk.unlocked === "object" ? Object.keys(tk.unlocked).length : 0;

    return {
      uid,
      provider,
      name,
      nickname,
      email,
      mobile,
      adminMemo,
      withdrawnTs,
      withdrawnAt,
      retentionUntil,
      retentionYears,
      withdrawReason,
      processedBy,
      unlockedCount,
      raw: data,
    };
  }

  // =========================================================================
  // Auth Gate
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
    state.adminEmail = user.email || "";
    document.getElementById("adminEmailBadge").textContent = state.adminEmail;
    document.getElementById("authGate").style.display = "none";
    document.getElementById("memberApp").style.display = "block";
    bindEvents();
    loadAllMembers();
  });

  // =========================================================================
  // Data Loading
  // =========================================================================
  function showReadError(messages) {
    const banner = document.getElementById("readErrorBanner");
    if (!banner) return;
    if (!messages.length) {
      banner.style.display = "none";
      banner.innerHTML = "";
      return;
    }
    banner.style.display = "block";
    banner.innerHTML =
      `<strong><i class="fa-solid fa-triangle-exclamation"></i> RTDB 읽기 권한 확인 필요:</strong> ` +
      messages.map(escHtml).join(" / ") +
      ` — 대시보드 상단 <strong>보안 규칙</strong>에서 <code>users_moved</code> 및 <code>users_withdrawn</code> 규칙을 확인해 주세요.`;
  }

  function setMemberLoading(isLoading) {
    const skel = document.getElementById("memberSkeleton");
    const content = document.getElementById("memberContent");
    if (skel) skel.hidden = !isLoading;
    if (content) content.setAttribute("aria-busy", String(!!isLoading));
  }

  function loadAllMembers() {
    setMemberLoading(true);
    document.getElementById("lastLoadedText").textContent = "불러오는 중...";
    const errors = [];

    const pActive = db.ref("users_moved").once("value").then((snap) => {
      state.rawActive = snap.val() || {};
    }).catch((err) => {
      console.warn("[MemberAdmin] users_moved read error:", err);
      errors.push("users_moved(" + (err.code || err.message || "error") + ")");
      state.rawActive = {};
    });

    const pWithdrawn = db.ref("users_withdrawn").once("value").then((snap) => {
      state.rawWithdrawn = snap.val() || {};
    }).catch((err) => {
      console.warn("[MemberAdmin] users_withdrawn read error:", err);
      errors.push("users_withdrawn(" + (err.code || err.message || "error") + ")");
      state.rawWithdrawn = {};
    });

    const pShares = db.ref("pred_shares").once("value").then((snap) => {
      state.rawPredShares = snap.val() || {};
    }).catch((err) => {
      console.warn("[MemberAdmin] pred_shares read skipped:", err);
      state.rawPredShares = {};
    });

    Promise.all([pActive, pWithdrawn, pShares]).then(() => {
      showReadError(errors);
      rebuildLists();
      renderKpis();
      applyFilterAndRender();
      document.getElementById("lastLoadedText").textContent = "갱신: " + fmtDateTime(Date.now());
    }).finally(() => {
      setMemberLoading(false);
    });
  }

  function rebuildLists() {
    const now = Date.now();
    state.shareVisitorsByUid = buildShareVisitorsIndex(state.rawPredShares);
    state.activeList = Object.keys(state.rawActive).map((uid) => parseActiveRecord(uid, state.rawActive[uid], now));
    state.withdrawnList = Object.keys(state.rawWithdrawn).map((uid) => parseWithdrawnRecord(uid, state.rawWithdrawn[uid]));
    document.getElementById("badgeActiveCount").textContent = fmtNum(state.activeList.length);
    document.getElementById("badgeWithdrawnCount").textContent = fmtNum(state.withdrawnList.length);
  }

  function renderKpis() {
    const list = state.activeList;
    let naver = 0, kakao = 0, apple = 0;
    let unlockedUsers = 0, unlockedTotal = 0;
    let unlocked3Plus = 0, unlocked4Plus = 0;
    let bonusUsers = 0, bonusTotal = 0;
    let shareRewardUsers = 0, talkRewardUsers = 0, rewardedAnyUsers = 0;
    let blockedCount = 0, missingCount = 0;

    list.forEach((m) => {
      if (m.provider === "NAVER") naver++;
      else if (m.provider === "KAKAO") kakao++;
      else if (m.provider === "APPLE") apple++;
      if (m.unlockedCount > 0) {
        unlockedUsers++;
        unlockedTotal += m.unlockedCount;
        if (m.unlockedCount >= 3) unlocked3Plus++;
        if (m.unlockedCount >= 4) unlocked4Plus++;
      }
      if (m.bonusCount > 0) {
        bonusUsers++;
        bonusTotal += m.bonusCount;
      }
      if (m.shareRewarded) shareRewardUsers++;
      if (m.talkRewarded) talkRewardUsers++;
      if (m.shareRewarded || m.talkRewarded || m.bonusCount > 0) rewardedAnyUsers++;
      if (m.blocked) blockedCount++;
      if (m.missingProfile) missingCount++;
    });

    const avgUnlocked = unlockedUsers > 0 ? (unlockedTotal / unlockedUsers).toFixed(2) : "0.00";

    document.getElementById("kpiTotal").textContent = fmtNum(list.length) + "명";
    document.getElementById("kpiProviders").textContent = `${fmtNum(naver)} / ${fmtNum(kakao)} / ${fmtNum(apple)}`;
    document.getElementById("kpiProviderSub").textContent = `미상 ${fmtNum(list.length - naver - kakao - apple)}명`;
    document.getElementById("kpiUnlockedUsers").textContent = fmtNum(unlockedUsers) + "명";
    document.getElementById("kpiUnlockedSub").textContent = `누적 ${fmtNum(unlockedTotal)}건(평균 ${avgUnlocked}) · 3건+ ${fmtNum(unlocked3Plus)} / 4건+ ${fmtNum(unlocked4Plus)}명`;
    document.getElementById("kpiBonusUsers").textContent = fmtNum(rewardedAnyUsers) + "명";
    document.getElementById("kpiBonusSub").textContent = `공유 ${fmtNum(shareRewardUsers)}명 · 톡 ${fmtNum(talkRewardUsers)}명 · 보유 ${fmtNum(bonusUsers)}명(+${fmtNum(bonusTotal)})`;
    document.getElementById("kpiIssues").textContent = `${fmtNum(blockedCount)} / ${fmtNum(missingCount)}`;
    document.getElementById("kpiWithdrawn").textContent = fmtNum(state.withdrawnList.length) + "명";
  }

  // =========================================================================
  // Filter, Sort, Render
  // =========================================================================
  function syncToolbarForMode() {
    const statusSel = document.getElementById("statusFilter");
    const sortSel = document.getElementById("sortField");
    if (state.mode === "withdrawn") {
      statusSel.style.display = "none";
      sortSel.innerHTML = `
        <option value="withdrawn_ts">정렬: 탈퇴일시순</option>
        <option value="retention_until">정렬: 보관만료일순</option>
        <option value="nickname">정렬: 닉네임순</option>
        <option value="email">정렬: 이메일순</option>
        <option value="provider">정렬: 로그인 수단순</option>
      `;
      if (!["withdrawn_ts", "retention_until", "nickname", "email", "provider"].includes(state.sortField)) {
        state.sortField = "withdrawn_ts";
      }
      sortSel.value = state.sortField;
    } else {
      statusSel.style.display = "";
      sortSel.innerHTML = `
        <option value="recent">정렬: 최근 활동/리필순</option>
        <option value="nickname">정렬: 닉네임순</option>
        <option value="name">정렬: 이름순</option>
        <option value="email">정렬: 이메일순</option>
        <option value="provider">정렬: 로그인 수단순</option>
        <option value="tickets">정렬: 보유 조회권순</option>
        <option value="unlocked">정렬: 열람 단지 수순</option>
        <option value="accused">정렬: 피신고 수순</option>
      `;
      if (!["recent", "nickname", "name", "email", "provider", "tickets", "unlocked", "accused"].includes(state.sortField)) {
        state.sortField = "recent";
      }
      sortSel.value = state.sortField;
    }
  }

  function applyFilterAndRender() {
    const q = state.search.trim().toLowerCase();
    const prov = state.provider;
    const stFilter = state.status;
    const source = state.mode === "active" ? state.activeList : state.withdrawnList;

    const filtered = source.filter((m) => {
      if (prov !== "ALL" && m.provider !== prov) return false;
      if (state.mode === "active") {
        if (stFilter === "NORMAL" && (m.blocked || m.missingProfile)) return false;
        if (stFilter === "BLOCKED" && !m.blocked) return false;
        if (stFilter === "MISSING_PROFILE" && !m.missingProfile) return false;
        if (stFilter === "UNLOCKED_ANY" && m.unlockedCount <= 0) return false;
        if (stFilter === "UNLOCKED_3PLUS" && m.unlockedCount < 3) return false;
        if (stFilter === "UNLOCKED_4PLUS" && m.unlockedCount < 4) return false;
        if (stFilter === "LIVE_DEPLETED" && !m.isLiveDepleted) return false;
        if (stFilter === "RAW_DEPLETED" && !m.isRawDepleted) return false;
        if (stFilter === "SHARE_REWARDED" && !m.shareRewarded) return false;
        if (stFilter === "TALK_REWARDED" && !m.talkRewarded) return false;
        if (stFilter === "HAS_BONUS" && m.bonusCount <= 0) return false;
        if (stFilter === "HAS_MEMO" && !m.adminMemo) return false;
      }
      if (q) {
        const hay = [
          m.uid,
          m.nickname,
          m.name,
          m.email,
          m.mobile,
          m.adminMemo,
          m.withdrawReason || "",
          m.processedBy || "",
        ].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    const dir = state.sortDir === "asc" ? 1 : -1;
    const field = state.sortField;

    filtered.sort((a, b) => {
      if (field === "recent") return ((a.lastRefillAt || 0) - (b.lastRefillAt || 0)) * dir;
      if (field === "tickets") return (a.totalTickets - b.totalTickets) * dir;
      if (field === "unlocked") return (a.unlockedCount - b.unlockedCount) * dir;
      if (field === "accused") return ((a.accused || 0) - (b.accused || 0)) * dir;
      if (field === "withdrawn_ts") return ((a.withdrawnTs || 0) - (b.withdrawnTs || 0)) * dir;
      if (field === "retention_until") {
        return String(a.retentionUntil || "").localeCompare(String(b.retentionUntil || "")) * dir;
      }
      const va = String(a[field] || "").toLowerCase();
      const vb = String(b[field] || "").toLowerCase();
      return va.localeCompare(vb, "ko") * dir;
    });

    state.filteredList = filtered;
    const totalPages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;

    renderTable();
  }

  function sortIconHtml(field) {
    if (state.sortField !== field) return `<i class="fa-solid fa-sort" style="color:#cbd5e1; margin-left:4px;"></i>`;
    return state.sortDir === "asc"
      ? `<i class="fa-solid fa-sort-up" style="color:#1d4ed8; margin-left:4px;"></i>`
      : `<i class="fa-solid fa-sort-down" style="color:#1d4ed8; margin-left:4px;"></i>`;
  }

  function renderTable() {
    const thead = document.getElementById("memberTableHead");
    const tbody = document.getElementById("memberTableBody");
    const total = state.filteredList.length;
    document.getElementById("filteredCountText").textContent = fmtNum(total);

    if (state.mode === "active") {
      thead.innerHTML = `
        <tr>
          <th class="sortable" data-sort="nickname">닉네임 / 이름 ${sortIconHtml("nickname")}</th>
          <th class="sortable" data-sort="email">이메일 / UID ${sortIconHtml("email")}</th>
          <th class="sortable" data-sort="provider">로그인 ${sortIconHtml("provider")}</th>
          <th class="sortable" data-sort="tickets">조회권 (기본+보너스) ${sortIconHtml("tickets")}</th>
          <th class="sortable" data-sort="unlocked">열람 단지 ${sortIconHtml("unlocked")}</th>
          <th class="sortable" data-sort="accused">상태 / 피신고 ${sortIconHtml("accused")}</th>
          <th class="sortable" data-sort="recent">최근 리필/활동 ${sortIconHtml("recent")}</th>
          <th>관리자 메모</th>
          <th style="text-align:right;">관리</th>
        </tr>
      `;
    } else {
      thead.innerHTML = `
        <tr>
          <th class="sortable" data-sort="nickname">닉네임 / 이름 ${sortIconHtml("nickname")}</th>
          <th class="sortable" data-sort="email">이메일 / UID ${sortIconHtml("email")}</th>
          <th class="sortable" data-sort="provider">로그인 ${sortIconHtml("provider")}</th>
          <th class="sortable" data-sort="withdrawn_ts">탈퇴 처리일시 ${sortIconHtml("withdrawn_ts")}</th>
          <th class="sortable" data-sort="retention_until">법정 보관만료 ${sortIconHtml("retention_until")}</th>
          <th>탈퇴 사유</th>
          <th>처리자</th>
          <th style="text-align:right;">관리</th>
        </tr>
      `;
    }

    const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
    const startIdx = (state.page - 1) * state.pageSize;
    const slice = state.filteredList.slice(startIdx, startIdx + state.pageSize);

    document.getElementById("paginationInfo").textContent =
      total === 0 ? "0명" : `${fmtNum(startIdx + 1)} - ${fmtNum(startIdx + slice.length)} / 총 ${fmtNum(total)}명`;
    document.getElementById("pageNumberText").textContent = `${state.page} / ${totalPages}`;
    document.getElementById("btnPrevPage").disabled = state.page <= 1;
    document.getElementById("btnNextPage").disabled = state.page >= totalPages;

    if (!slice.length) {
      tbody.innerHTML = `<tr><td colspan="9" class="member-empty"><i class="fa-regular fa-folder-open" style="margin-right:6px;"></i>조건에 해당하는 회원이 없습니다.</td></tr>`;
      return;
    }

    if (state.mode === "active") {
      tbody.innerHTML = slice.map((m) => {
        const statusHtml = m.blocked
          ? `<span class="status-pill blocked"><i class="fa-solid fa-ban"></i> 차단 (${m.accused})</span>`
          : m.missingProfile
            ? `<span class="status-pill warn"><i class="fa-solid fa-circle-exclamation"></i> 프로필 누락</span>`
            : `<span class="status-pill ok"><i class="fa-solid fa-check"></i> 정상${m.accused > 0 ? " (신고 " + m.accused + ")" : ""}</span>`;

        return `
          <tr>
            <td>
              <div class="member-name-cell">
                <span class="member-nick">${escHtml(m.nickname || "(닉네임 없음)")}</span>
                <span class="member-sub">${escHtml(m.name || "-")}${m.mobile && m.mobile !== "정보 없음" ? " · " + escHtml(m.mobile) : ""}</span>
              </div>
            </td>
            <td>
              <div class="member-name-cell">
                <span>${escHtml(m.email || "-")}</span>
                <span class="uid-chip" title="${escHtml(m.uid)}">${escHtml(m.uid)}</span>
              </div>
            </td>
            <td><span class="prov-badge prov-${m.provider}">${m.provider === "UNKNOWN" ? "미상" : m.provider}</span></td>
            <td>
              <div style="display:flex; flex-direction:column; gap:3px; align-items:flex-start;">
                <span class="ticket-pill" style="${m.isLiveDepleted ? "background:#fef2f2; color:#dc2626; border-color:#fecaca;" : ""}" title="실시간 12시간 자동충전 반영 (DB 저장값: 기본 ${m.rawBaseCount} + 보너스 ${m.bonusCount})">
                  <i class="fa-solid fa-ticket"></i> ${m.totalTickets}
                  <span style="font-weight:500; font-size:11px; color:${m.isLiveDepleted ? "#dc2626" : "#475569"};">(${m.baseCount}+${m.bonusCount})</span>
                </span>
                ${m.autoRefilledDelta > 0
                  ? `<span style="font-size:10.5px; color:#059669; font-weight:600;">자동충전 +${m.autoRefilledDelta} (DB ${m.rawBaseCount})</span>`
                  : (m.nextRefillInMs > 0
                    ? `<span style="font-size:10.5px; color:#64748b;">${fmtRemainShort(m.nextRefillInMs)} 후 +1</span>`
                    : "")}
              </div>
            </td>
            <td>
              <div style="display:flex; flex-direction:column; gap:2px;">
                <div><strong>${fmtNum(m.unlockedCount)}</strong>건</div>
                ${(m.shareRewarded || m.talkRewarded)
                  ? `<div style="display:flex; gap:3px; flex-wrap:wrap;">
                      ${m.shareRewarded ? `<span style="font-size:10px; padding:1px 5px; border-radius:4px; background:#ecfdf5; color:#047857; font-weight:700;">공유${m.shareVisitors > 0 ? " " + m.shareVisitors : ""}</span>` : ""}
                      ${m.talkRewarded ? `<span style="font-size:10px; padding:1px 5px; border-radius:4px; background:#eff6ff; color:#1d4ed8; font-weight:700;">톡${m.talkRewardTotal > 0 ? " " + m.talkRewardTotal : ""}</span>` : ""}
                    </div>`
                  : ""}
              </div>
            </td>
            <td>${statusHtml}</td>
            <td style="white-space:nowrap; color:#475569;">${fmtDateTime(m.lastRefillAt)}</td>
            <td><div class="memo-preview" title="${escHtml(m.adminMemo)}">${escHtml(m.adminMemo || "-")}</div></td>
            <td style="text-align:right; white-space:nowrap;">
              <button type="button" class="member-btn sm primary btn-open-member" data-uid="${escHtml(m.uid)}">
                <i class="fa-solid fa-sliders"></i> 관리
              </button>
            </td>
          </tr>
        `;
      }).join("");
    } else {
      tbody.innerHTML = slice.map((m) => {
        const isExpired = m.retentionUntil && Date.parse(m.retentionUntil) < Date.now();
        return `
          <tr>
            <td>
              <div class="member-name-cell">
                <span class="member-nick">${escHtml(m.nickname || "(닉네임 없음)")}</span>
                <span class="member-sub">${escHtml(m.name || "-")}</span>
              </div>
            </td>
            <td>
              <div class="member-name-cell">
                <span>${escHtml(m.email || "-")}</span>
                <span class="uid-chip" title="${escHtml(m.uid)}">${escHtml(m.uid)}</span>
              </div>
            </td>
            <td><span class="prov-badge prov-${m.provider}">${m.provider === "UNKNOWN" ? "미상" : m.provider}</span></td>
            <td style="white-space:nowrap;">${fmtDateTime(m.withdrawnTs)}</td>
            <td style="white-space:nowrap;">
              ${isExpired
                ? `<span class="status-pill blocked">${fmtDate(m.retentionUntil)} (만료)</span>`
                : `<span class="status-pill withdrawn">${fmtDate(m.retentionUntil)}</span>`}
            </td>
            <td><div class="memo-preview" title="${escHtml(m.withdrawReason)}">${escHtml(m.withdrawReason || "-")}</div></td>
            <td style="font-size:12px; color:#64748b;">${escHtml(m.processedBy || "-")}</td>
            <td style="text-align:right; white-space:nowrap;">
              <button type="button" class="member-btn sm btn-open-member" data-uid="${escHtml(m.uid)}">
                <i class="fa-solid fa-eye"></i> 상세
              </button>
            </td>
          </tr>
        `;
      }).join("");
    }
  }

  // =========================================================================
  // Detail & Management Modal
  // =========================================================================
  function openMemberModal(uid) {
    state.selectedUid = uid;
    const backdrop = document.getElementById("memberModalBackdrop");
    const body = document.getElementById("memberModalBody");
    const titleEl = document.getElementById("modalMemberTitle");

    if (state.mode === "active") {
      const m = state.activeList.find((x) => x.uid === uid);
      if (!m) return;

      titleEl.innerHTML = `<i class="fa-solid fa-user-gear" style="color:#1d4ed8;"></i> <span>${escHtml(m.nickname || m.email || m.uid)} 관리</span>`;
      body.innerHTML = `
        <div class="modal-section">
          <div class="modal-section-title"><i class="fa-solid fa-id-card" style="color:#2563eb;"></i> 가입자 기본 정보</div>
          <div class="info-grid">
            <div>
              <div class="info-item-label">UID</div>
              <div class="info-item-val">
                ${escHtml(m.uid)}
                <button type="button" class="member-btn sm" id="btnCopyUid" style="margin-left:4px; height:22px; padding:0 6px; font-size:10.5px;">복사</button>
              </div>
            </div>
            <div>
              <div class="info-item-label">로그인 수단</div>
              <div class="info-item-val"><span class="prov-badge prov-${m.provider}">${m.provider}</span></div>
            </div>
            <div>
              <div class="info-item-label">이름 / 연락처</div>
              <div class="info-item-val">${escHtml(m.name || "-")} / ${escHtml(m.mobile || "-")}</div>
            </div>
            <div>
              <div class="info-item-label">성별 / 생년월일 / 연령대</div>
              <div class="info-item-val">${escHtml(m.gender || "-")} / ${escHtml(m.birthyear || "-")}-${escHtml(m.birthday || "-")} / ${escHtml(m.age || "-")}</div>
            </div>
            <div>
              <div class="info-item-label">댓글 상태 / 피신고</div>
              <div class="info-item-val">${m.blocked ? `차단 (${escHtml(m.blockStart)} ~ ${escHtml(m.blockEnd)})` : "정상"} · 피신고 ${m.accused}회</div>
            </div>
            <div>
              <div class="info-item-label">가격예측 열람 / 실시간 티켓</div>
              <div class="info-item-val">
                누적 <strong>${fmtNum(m.unlockedCount)}건</strong> · 실시간 <strong>${m.totalTickets}회</strong> (${m.baseCount}+${m.bonusCount})
                ${m.autoRefilledDelta > 0 ? `<span style="color:#059669; font-size:11.5px;"> [DB ${m.rawBaseCount} → 자동충전 +${m.autoRefilledDelta}]</span>` : ""}
                ${m.nextRefillInMs > 0 ? `<span style="color:#64748b; font-size:11.5px;"> · ${fmtRemainShort(m.nextRefillInMs)} 후 +1</span>` : ""}
                <div style="font-size:11.5px; color:#64748b; margin-top:2px;">
                  최근 리필/차감: ${fmtDateTime(m.lastRefillAt)} · 공유 리워드: ${m.shareRewarded ? `있음(유입 ${m.shareVisitors}명${m.shareRewardTotal ? " / 누적 " + m.shareRewardTotal + "회" : ""})` : "없음"} · 랭커스톡: ${m.talkRewarded ? `있음(${m.talkRewardTotal ? "누적 " + m.talkRewardTotal + "회" : (m.talkRewardDate || "기록됨")})` : "없음"}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="modal-section">
          <div class="modal-section-title"><i class="fa-solid fa-ticket" style="color:#7c3aed;"></i> 가격예측 조회권 수동 지급 / 회수</div>
          <div class="form-grid">
            <div class="form-field">
              <label for="editBaseCount">기본 조회권 (baseCount, 0~3)</label>
              <input type="number" id="editBaseCount" class="form-input" min="0" max="3" value="${m.baseCount}" />
            </div>
            <div class="form-field">
              <label for="editBonusCount">보너스 조회권 (bonusCount, 0~99)</label>
              <input type="number" id="editBonusCount" class="form-input" min="0" max="99" value="${m.bonusCount}" />
            </div>
          </div>
          <div class="quick-ticket-btns">
            <button type="button" class="member-btn sm" data-bonus-delta="1">보너스 +1</button>
            <button type="button" class="member-btn sm" data-bonus-delta="3">보너스 +3</button>
            <button type="button" class="member-btn sm" data-bonus-delta="5">보너스 +5</button>
            <button type="button" class="member-btn sm" data-bonus-delta="-1">보너스 -1</button>
            <button type="button" class="member-btn sm" id="btnRestoreBase3">기본 3회 복구</button>
            <button type="button" class="member-btn sm" id="btnResetBonus0">보너스 0 초기화</button>
          </div>
          <div class="section-actions">
            <button type="button" class="member-btn primary" id="btnSaveTickets"><i class="fa-solid fa-floppy-disk"></i> 조회권 저장</button>
          </div>
        </div>

        <div class="modal-section">
          <div class="modal-section-title"><i class="fa-solid fa-pen-to-square" style="color:#0891b2;"></i> 프로필 보정 &amp; 관리자 메모</div>
          <div class="form-grid">
            <div class="form-field">
              <label for="editNickname">닉네임 (profile.user_nick_name)</label>
              <input type="text" id="editNickname" class="form-input" value="${escHtml(m.nickname)}" placeholder="닉네임 입력" />
            </div>
            <div class="form-field">
              <label for="editEmail">이메일 (profile.email)</label>
              <input type="email" id="editEmail" class="form-input" value="${escHtml(m.email)}" placeholder="이메일 입력" />
            </div>
            <div class="form-field full">
              <label for="editAdminMemo">관리자 전용 메모 (admin_memo)</label>
              <textarea id="editAdminMemo" class="form-textarea" placeholder="CS 이력, VIP/테스터 메모, 특이사항 등을 기록합니다.">${escHtml(m.adminMemo)}</textarea>
            </div>
          </div>
          <div class="section-actions">
            <button type="button" class="member-btn primary" id="btnSaveProfileMemo"><i class="fa-solid fa-check"></i> 프로필 / 메모 저장</button>
          </div>
        </div>

        <div class="modal-section danger-zone">
          <div class="modal-section-title"><i class="fa-solid fa-user-slash"></i> 회원탈퇴 처리 (법규 준수 분리보관)</div>
          <div class="legal-note">
            탈퇴 처리 시 <code>users_moved/${escHtml(m.uid)}</code>에서 즉시 제거되고,
            법정 의무 보관 기간 동안 <code>users_withdrawn/${escHtml(m.uid)}</code> 분리보관 DB로 원자적 이관됩니다.<br/>
            ※ Firebase Authentication 계정 자체의 영구 삭제는 보안상 클라이언트에서 불가하므로 필요 시 Firebase 콘솔에서 별도 삭제해 주세요.
          </div>
          <div class="form-grid">
            <div class="form-field">
              <label for="withdrawRetention">법정 분리보관 기간</label>
              <select id="withdrawRetention" class="form-input">
                <option value="5" selected>5년 (전자상거래/분쟁기록 기본 권장)</option>
                <option value="3">3년 (소비자 불만/분쟁처리 기록)</option>
                <option value="1">1년 (단기 보관)</option>
              </select>
            </div>
            <div class="form-field">
              <label for="withdrawReason">탈퇴 사유</label>
              <input type="text" id="withdrawReason" class="form-input" placeholder="예: 본인 요청 탈퇴, 휴면/약관 위반 등" />
            </div>
            <div class="form-field full">
              <label for="withdrawConfirmInput">확인 입력: 아래 칸에 <strong>탈퇴</strong> 라고 입력해 주세요</label>
              <input type="text" id="withdrawConfirmInput" class="form-input" placeholder="탈퇴" />
            </div>
          </div>
          <div class="section-actions">
            <button type="button" class="member-btn danger" id="btnExecuteWithdraw"><i class="fa-solid fa-box-archive"></i> 탈퇴 및 분리보관 이관</button>
          </div>
        </div>
      `;

      document.getElementById("btnCopyUid").addEventListener("click", () => {
        navigator.clipboard.writeText(m.uid).then(() => showToast("UID가 복사되었습니다."));
      });

      body.querySelectorAll("[data-bonus-delta]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const delta = Number(btn.getAttribute("data-bonus-delta") || 0);
          const input = document.getElementById("editBonusCount");
          const next = Math.max(0, Math.min(99, (Number(input.value) || 0) + delta));
          input.value = String(next);
        });
      });

      document.getElementById("btnRestoreBase3").addEventListener("click", () => {
        document.getElementById("editBaseCount").value = "3";
      });

      document.getElementById("btnResetBonus0").addEventListener("click", () => {
        document.getElementById("editBonusCount").value = "0";
      });

      document.getElementById("btnSaveTickets").addEventListener("click", () => saveMemberTickets(m));
      document.getElementById("btnSaveProfileMemo").addEventListener("click", () => saveMemberProfileAndMemo(m));
      document.getElementById("btnExecuteWithdraw").addEventListener("click", () => executeMemberWithdraw(m));
    } else {
      const m = state.withdrawnList.find((x) => x.uid === uid);
      if (!m) return;

      titleEl.innerHTML = `<i class="fa-solid fa-box-archive" style="color:#dc2626;"></i> <span>탈퇴 분리보관 상세 (${escHtml(m.nickname || m.uid)})</span>`;
      body.innerHTML = `
        <div class="modal-section">
          <div class="modal-section-title"><i class="fa-solid fa-shield-halved" style="color:#475569;"></i> 분리보관 메타 정보</div>
          <div class="info-grid">
            <div><div class="info-item-label">UID</div><div class="info-item-val">${escHtml(m.uid)}</div></div>
            <div><div class="info-item-label">로그인 수단</div><div class="info-item-val"><span class="prov-badge prov-${m.provider}">${m.provider}</span></div></div>
            <div><div class="info-item-label">탈퇴 처리일시</div><div class="info-item-val">${fmtDateTime(m.withdrawnTs)}</div></div>
            <div><div class="info-item-label">법정 보관만료일</div><div class="info-item-val">${fmtDate(m.retentionUntil)} (${m.retentionYears || "-"}년)</div></div>
            <div><div class="info-item-label">탈퇴 사유</div><div class="info-item-val">${escHtml(m.withdrawReason || "-")}</div></div>
            <div><div class="info-item-label">처리 관리자</div><div class="info-item-val">${escHtml(m.processedBy || "-")}</div></div>
          </div>
        </div>

        <div class="modal-section">
          <div class="modal-section-title"><i class="fa-solid fa-id-card" style="color:#2563eb;"></i> 보관된 회원 스냅샷</div>
          <div class="info-grid">
            <div><div class="info-item-label">닉네임</div><div class="info-item-val">${escHtml(m.nickname || "-")}</div></div>
            <div><div class="info-item-label">이름</div><div class="info-item-val">${escHtml(m.name || "-")}</div></div>
            <div><div class="info-item-label">이메일</div><div class="info-item-val">${escHtml(m.email || "-")}</div></div>
            <div><div class="info-item-label">연락처</div><div class="info-item-val">${escHtml(m.mobile || "-")}</div></div>
            <div style="grid-column:1 / -1;"><div class="info-item-label">관리자 메모</div><div class="info-item-val">${escHtml(m.adminMemo || "-")}</div></div>
          </div>
        </div>

        <div class="modal-section danger-zone">
          <div class="modal-section-title"><i class="fa-solid fa-wrench"></i> 분리보관 데이터 처리</div>
          <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px;">
            <button type="button" class="member-btn primary" id="btnRestoreWithdrawn"><i class="fa-solid fa-rotate-left"></i> 활성 회원으로 복구</button>
            <button type="button" class="member-btn danger" id="btnPurgeWithdrawn"><i class="fa-solid fa-trash-can"></i> 보관만료 영구 파기</button>
          </div>
        </div>
      `;

      document.getElementById("btnRestoreWithdrawn").addEventListener("click", () => restoreWithdrawnMember(m));
      document.getElementById("btnPurgeWithdrawn").addEventListener("click", () => purgeWithdrawnMember(m));
    }

    backdrop.classList.add("open");
  }

  function closeMemberModal() {
    document.getElementById("memberModalBackdrop").classList.remove("open");
    state.selectedUid = null;
  }

  // =========================================================================
  // Write Actions (RTDB)
  // =========================================================================
  function saveMemberTickets(member) {
    const baseCount = Math.max(0, Math.min(3, Math.floor(Number(document.getElementById("editBaseCount").value) || 0)));
    const bonusCount = Math.max(0, Math.min(99, Math.floor(Number(document.getElementById("editBonusCount").value) || 0)));
    const now = Date.now();

    const patch = {
      baseCount,
      bonusCount,
      lastRefillAt: now,
      updatedByAdminAt: now,
      updatedByAdmin: state.adminEmail,
    };

    db.ref("users_moved/" + member.uid + "/pred_ticket").update(patch)
      .then(() => {
        if (!state.rawActive[member.uid]) state.rawActive[member.uid] = {};
        state.rawActive[member.uid].pred_ticket = Object.assign({}, state.rawActive[member.uid].pred_ticket || {}, patch);
        rebuildLists();
        renderKpis();
        applyFilterAndRender();
        showToast(`조회권 저장 완료 (기본 ${baseCount} + 보너스 ${bonusCount})`);
      })
      .catch((err) => {
        console.error("[MemberAdmin] saveMemberTickets failed:", err);
        showToast("조회권 저장 실패: " + (err.code || err.message));
      });
  }

  function saveMemberProfileAndMemo(member) {
    const nickname = String(document.getElementById("editNickname").value || "").trim();
    const email = String(document.getElementById("editEmail").value || "").trim();
    const adminMemo = String(document.getElementById("editAdminMemo").value || "").trim();

    const updates = {};
    updates["users_moved/" + member.uid + "/profile/user_nick_name"] = nickname;
    updates["users_moved/" + member.uid + "/profile/email"] = email;
    updates["users_moved/" + member.uid + "/admin_memo"] = adminMemo;

    db.ref().update(updates)
      .then(() => {
        if (!state.rawActive[member.uid]) state.rawActive[member.uid] = {};
        if (!state.rawActive[member.uid].profile) state.rawActive[member.uid].profile = {};
        state.rawActive[member.uid].profile.user_nick_name = nickname;
        state.rawActive[member.uid].profile.email = email;
        state.rawActive[member.uid].admin_memo = adminMemo;
        rebuildLists();
        renderKpis();
        applyFilterAndRender();
        showToast("프로필 및 관리자 메모가 저장되었습니다.");
      })
      .catch((err) => {
        console.error("[MemberAdmin] saveMemberProfileAndMemo failed:", err);
        showToast("저장 실패: " + (err.code || err.message));
      });
  }

  function executeMemberWithdraw(member) {
    const confirmText = String(document.getElementById("withdrawConfirmInput").value || "").trim();
    if (confirmText !== "탈퇴") {
      showToast("확인 입력란에 '탈퇴'를 정확히 입력해 주세요.");
      return;
    }

    const retentionYears = Number(document.getElementById("withdrawRetention").value || 5) || 5;
    const reason = String(document.getElementById("withdrawReason").value || "").trim() || "관리자 탈퇴 처리";
    const now = new Date();
    const until = new Date(now.getTime());
    until.setFullYear(until.getFullYear() + retentionYears);

    const archiveRecord = {
      uid: member.uid,
      withdrawn_at: now.toISOString(),
      withdrawn_ts: now.getTime(),
      retention_years: retentionYears,
      retention_until: until.toISOString(),
      withdraw_reason: reason,
      processed_by: state.adminEmail,
      snapshot: {
        profile: member.raw.profile || null,
        status: member.raw.status || null,
        pred_ticket: member.raw.pred_ticket || null,
        admin_memo: member.raw.admin_memo || "",
      },
    };

    const multiUpdate = {};
    multiUpdate["users_withdrawn/" + member.uid] = archiveRecord;
    multiUpdate["users_moved/" + member.uid] = null;

    db.ref().update(multiUpdate)
      .then(() => {
        delete state.rawActive[member.uid];
        state.rawWithdrawn[member.uid] = archiveRecord;
        rebuildLists();
        renderKpis();
        applyFilterAndRender();
        closeMemberModal();
        showToast("탈퇴 처리 및 users_withdrawn 분리보관 이관이 완료되었습니다.");
      })
      .catch((err) => {
        console.error("[MemberAdmin] executeMemberWithdraw failed:", err);
        showToast("탈퇴 이관 실패: " + (err.code || err.message));
      });
  }

  function restoreWithdrawnMember(member) {
    if (!confirm(`'${member.nickname || member.email || member.uid}' 회원을 활성 회원(users_moved)으로 복구할까요?`)) {
      return;
    }
    const snap = member.raw.snapshot || {};
    const restored = {
      profile: snap.profile || {},
      status: snap.status || {
        accused: 0,
        blocked: "false",
        block_days: 0,
        block_start: "1976-1-1",
        block_end: "1976-1-1",
        like: "",
        dislike: "",
        accusing: "",
      },
      admin_memo: snap.admin_memo || "",
    };
    if (snap.pred_ticket) restored.pred_ticket = snap.pred_ticket;

    const multiUpdate = {};
    multiUpdate["users_moved/" + member.uid] = restored;
    multiUpdate["users_withdrawn/" + member.uid] = null;

    db.ref().update(multiUpdate)
      .then(() => {
        delete state.rawWithdrawn[member.uid];
        state.rawActive[member.uid] = restored;
        rebuildLists();
        renderKpis();
        applyFilterAndRender();
        closeMemberModal();
        showToast("활성 회원으로 복구되었습니다.");
      })
      .catch((err) => {
        console.error("[MemberAdmin] restoreWithdrawnMember failed:", err);
        showToast("복구 실패: " + (err.code || err.message));
      });
  }

  function purgeWithdrawnMember(member) {
    const promptVal = prompt(`보관만료 영구 파기를 진행하려면 대상 UID 앞 6자리(${member.uid.slice(0, 6)})를 입력하세요.`);
    if (promptVal === null) return;
    if (promptVal.trim() !== member.uid.slice(0, 6)) {
      showToast("입력값이 일치하지 않아 취소되었습니다.");
      return;
    }

    db.ref("users_withdrawn/" + member.uid).remove()
      .then(() => {
        delete state.rawWithdrawn[member.uid];
        rebuildLists();
        renderKpis();
        applyFilterAndRender();
        closeMemberModal();
        showToast("분리보관 데이터가 영구 파기되었습니다.");
      })
      .catch((err) => {
        console.error("[MemberAdmin] purgeWithdrawnMember failed:", err);
        showToast("영구 파기 실패: " + (err.code || err.message));
      });
  }

  // =========================================================================
  // CSV Export
  // =========================================================================
  function csvCell(val) {
    const str = String(val == null ? "" : val).replace(/"/g, '""');
    return `"${str}"`;
  }

  function exportFilteredCsv() {
    const rows = state.filteredList;
    if (!rows.length) {
      showToast("내보낼 회원 데이터가 없습니다.");
      return;
    }

    const lines = [];
    if (state.mode === "active") {
      lines.push(["UID", "닉네임", "이름", "이메일", "연락처", "로그인수단", "성별", "출생연도", "실시간기본조회권", "DB기본조회권", "보너스조회권", "실시간총조회권", "열람단지수", "공유리워드", "랭커스톡리워드", "차단여부", "피신고수", "최근활동", "관리자메모"].map(csvCell).join(","));
      rows.forEach((m) => {
        lines.push([
          m.uid, m.nickname, m.name, m.email, m.mobile, m.provider, m.gender, m.birthyear,
          m.baseCount, m.rawBaseCount, m.bonusCount, m.totalTickets, m.unlockedCount,
          m.shareRewarded ? "Y" : "N", m.talkRewarded ? "Y" : "N",
          m.blocked ? "차단" : "정상", m.accused, fmtDateTime(m.lastRefillAt), m.adminMemo
        ].map(csvCell).join(","));
      });
    } else {
      lines.push(["UID", "닉네임", "이름", "이메일", "연락처", "로그인수단", "탈퇴처리일시", "법정보관만료일", "탈퇴사유", "처리관리자", "관리자메모"].map(csvCell).join(","));
      rows.forEach((m) => {
        lines.push([
          m.uid, m.nickname, m.name, m.email, m.mobile, m.provider,
          fmtDateTime(m.withdrawnTs), fmtDate(m.retentionUntil), m.withdrawReason, m.processedBy, m.adminMemo
        ].map(csvCell).join(","));
      });
    }

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    a.href = url;
    a.download = `realrankus_${state.mode === "active" ? "members" : "withdrawn"}_${stamp}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`CSV 파일(${fmtNum(rows.length)}명)을 다운로드했습니다.`);
  }

  // =========================================================================
  // Event Binding
  // =========================================================================
  function bindEvents() {
    const mobileBtn = document.getElementById("btnMobileNavMenu");
    const navLinks = document.getElementById("adminNavLinks");
    const setMobileNavOpen = (open) => {
      if (!mobileBtn || !navLinks) return;
      navLinks.classList.toggle("is-menu-open", !!open);
      mobileBtn.classList.toggle("is-open", !!open);
      mobileBtn.setAttribute("aria-expanded", open ? "true" : "false");
      const icon = mobileBtn.querySelector("i");
      if (icon) icon.className = open ? "fa-solid fa-xmark" : "fa-solid fa-bars";
    };
    if (mobileBtn && navLinks) {
      mobileBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        setMobileNavOpen(!navLinks.classList.contains("is-menu-open"));
      });
      navLinks.addEventListener("click", (ev) => {
        if (ev.target.closest(".nav-pill")) setMobileNavOpen(false);
      });
      document.addEventListener("click", (ev) => {
        if (!navLinks.classList.contains("is-menu-open")) return;
        if (!navLinks.contains(ev.target) && !mobileBtn.contains(ev.target)) {
          setMobileNavOpen(false);
        }
      });
    }

    const syncFixedHeaderHeights = () => {
      const topbar = document.querySelector(".topbar");
      const sidebar = document.querySelector(".dashboard-sidebar");
      if (topbar && topbar.offsetHeight) {
        document.documentElement.style.setProperty("--topbar-height", topbar.offsetHeight + "px");
      }
      if (sidebar && sidebar.offsetHeight && window.innerWidth <= 1024) {
        document.documentElement.style.setProperty("--mobile-sidebar-height", sidebar.offsetHeight + "px");
      }
    };
    syncFixedHeaderHeights();
    window.addEventListener("resize", syncFixedHeaderHeights);
    window.addEventListener("orientationchange", () => setTimeout(syncFixedHeaderHeights, 120));

    const filterBar = document.getElementById("filterBar");
    const filterBackdrop = document.getElementById("mobileFilterBackdrop");
    const floatingWrap = document.getElementById("mobileFloatingFilter");
    const btnOpenSheet = document.getElementById("btnOpenFilterSheet");
    const btnCloseSheet = document.getElementById("btnCloseFilterSheet");
    const btnMobileRefresh = document.getElementById("btnMobileRefresh");
    const btnMobileScrollTop = document.getElementById("btnMobileScrollTop");
    const mobileSummaryEl = document.getElementById("mobileFilterSummary");
    let filterSheetHistoryPushed = false;
    const setFilterSheetOpen = (open, fromPopState) => {
      if (!filterBar || !filterBackdrop) return;
      const wasOpen = filterBar.classList.contains("is-sheet-open");
      const nextOpen = !!open;
      filterBar.classList.toggle("is-sheet-open", nextOpen);
      filterBackdrop.classList.toggle("is-open", nextOpen);
      if (floatingWrap) floatingWrap.classList.toggle("is-sheet-open", nextOpen);
      if (nextOpen && !wasOpen) {
        if (!filterSheetHistoryPushed && window.history && typeof window.history.pushState === "function") {
          window.history.pushState({ adminFilterSheet: true }, "");
          filterSheetHistoryPushed = true;
        }
      } else if (!nextOpen && wasOpen) {
        if (fromPopState) {
          filterSheetHistoryPushed = false;
        } else if (filterSheetHistoryPushed) {
          filterSheetHistoryPushed = false;
          if (window.history && typeof window.history.back === "function") {
            window.history.back();
          }
        }
      }
    };
    window.addEventListener("popstate", () => {
      if (filterBar && filterBar.classList.contains("is-sheet-open")) {
        setFilterSheetOpen(false, true);
      }
    });
    const btnTopRefMembers = document.getElementById("btnRefreshMembers");
    if (btnTopRefMembers) btnTopRefMembers.addEventListener("click", () => setFilterSheetOpen(false));
    const updateMobileSummary = () => {
      if (!mobileSummaryEl) return;
      const provSel = document.getElementById("providerFilter");
      const statSel = document.getElementById("statusFilter");
      const searchInp = document.getElementById("memberSearchInput");
      const parts = [];
      if (provSel && provSel.value !== "ALL") parts.push(provSel.value);
      if (statSel && statSel.value !== "ALL") {
        const opt = statSel.options[statSel.selectedIndex];
        parts.push(opt ? opt.textContent : statSel.value);
      }
      if (searchInp && searchInp.value.trim()) parts.push("검색: " + searchInp.value.trim().slice(0, 8));
      mobileSummaryEl.textContent = parts.length ? parts.join(" / ") : "전체 회원 / 검색 필터";
    };
    if (btnOpenSheet) btnOpenSheet.addEventListener("click", () => setFilterSheetOpen(true));
    if (btnCloseSheet) btnCloseSheet.addEventListener("click", () => setFilterSheetOpen(false));
    if (filterBackdrop) filterBackdrop.addEventListener("click", () => setFilterSheetOpen(false));
    if (btnMobileRefresh) btnMobileRefresh.addEventListener("click", () => loadAllMembers());
    if (btnMobileScrollTop) {
      btnMobileScrollTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    }
    ["providerFilter", "statusFilter"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("change", updateMobileSummary);
    });
    const mSearchEl = document.getElementById("memberSearchInput");
    if (mSearchEl) mSearchEl.addEventListener("input", updateMobileSummary);
    const mClearEl = document.getElementById("btnClearSearch");
    if (mClearEl) mClearEl.addEventListener("click", () => setTimeout(updateMobileSummary, 20));
    updateMobileSummary();

    document.getElementById("btnLogout").addEventListener("click", () => {
      firebase.auth().signOut().then(() => window.location.replace("./index.html"));
    });

    document.getElementById("btnRefreshMembers").addEventListener("click", () => loadAllMembers());
    document.getElementById("btnExportCsv").addEventListener("click", () => exportFilteredCsv());

    document.querySelectorAll(".member-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextMode = btn.getAttribute("data-mode");
        if (nextMode === state.mode) return;
        state.mode = nextMode;
        state.page = 1;
        document.querySelectorAll(".member-tab-btn").forEach((b) => {
          const active = b.getAttribute("data-mode") === nextMode;
          b.classList.toggle("active", active);
          b.setAttribute("aria-selected", String(active));
        });
        syncToolbarForMode();
        applyFilterAndRender();
      });
    });

    const searchInput = document.getElementById("memberSearchInput");
    const clearBtn = document.getElementById("btnClearSearch");
    searchInput.addEventListener("input", () => {
      state.search = searchInput.value;
      clearBtn.style.display = state.search ? "block" : "none";
      state.page = 1;
      applyFilterAndRender();
    });
    clearBtn.addEventListener("click", () => {
      searchInput.value = "";
      state.search = "";
      clearBtn.style.display = "none";
      state.page = 1;
      applyFilterAndRender();
    });

    document.getElementById("providerFilter").addEventListener("change", (e) => {
      state.provider = e.target.value;
      state.page = 1;
      applyFilterAndRender();
    });

    document.getElementById("statusFilter").addEventListener("change", (e) => {
      state.status = e.target.value;
      state.page = 1;
      applyFilterAndRender();
    });

    document.getElementById("sortField").addEventListener("change", (e) => {
      state.sortField = e.target.value;
      state.page = 1;
      applyFilterAndRender();
    });

    const btnSortDir = document.getElementById("btnSortDir");
    btnSortDir.addEventListener("click", () => {
      state.sortDir = state.sortDir === "desc" ? "asc" : "desc";
      btnSortDir.innerHTML = state.sortDir === "desc"
        ? `<i class="fa-solid fa-arrow-down-wide-short"></i> <span>내림차순</span>`
        : `<i class="fa-solid fa-arrow-up-short-wide"></i> <span>오름차순</span>`;
      state.page = 1;
      applyFilterAndRender();
    });

    document.getElementById("pageSizeSelect").addEventListener("change", (e) => {
      state.pageSize = Number(e.target.value || 50);
      state.page = 1;
      applyFilterAndRender();
    });

    document.getElementById("btnPrevPage").addEventListener("click", () => {
      if (state.page > 1) {
        state.page--;
        renderTable();
      }
    });

    document.getElementById("btnNextPage").addEventListener("click", () => {
      const totalPages = Math.max(1, Math.ceil(state.filteredList.length / state.pageSize));
      if (state.page < totalPages) {
        state.page++;
        renderTable();
      }
    });

    document.getElementById("memberTableHead").addEventListener("click", (e) => {
      const th = e.target.closest("th.sortable");
      if (!th) return;
      const field = th.getAttribute("data-sort");
      if (!field) return;
      if (state.sortField === field) {
        state.sortDir = state.sortDir === "desc" ? "asc" : "desc";
      } else {
        state.sortField = field;
        state.sortDir = (field === "nickname" || field === "name" || field === "email" || field === "provider") ? "asc" : "desc";
      }
      document.getElementById("sortField").value = state.sortField;
      btnSortDir.innerHTML = state.sortDir === "desc"
        ? `<i class="fa-solid fa-arrow-down-wide-short"></i> <span>내림차순</span>`
        : `<i class="fa-solid fa-arrow-up-short-wide"></i> <span>오름차순</span>`;
      state.page = 1;
      applyFilterAndRender();
    });

    document.getElementById("memberTableBody").addEventListener("click", (e) => {
      const btn = e.target.closest(".btn-open-member");
      if (!btn) return;
      const uid = btn.getAttribute("data-uid");
      if (uid) openMemberModal(uid);
    });

    document.getElementById("btnCloseMemberModal").addEventListener("click", closeMemberModal);
    document.getElementById("memberModalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "memberModalBackdrop") closeMemberModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMemberModal();
    });
  }
})();
