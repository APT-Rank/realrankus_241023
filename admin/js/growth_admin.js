/*
 * RealRankus Admin - App Installs, Acquisition, Churn & Retention Dashboard
 * Sources:
 *   1) Cloudflare R2: /admin/data/app_growth_metrics.json (Google Play, App Store Connect, GA4 daily batch)
 *   2) Firebase RTDB: AdminMetrics/daily/{date}, users_moved, users_withdrawn (real-time)
 */
(function () {
  "use strict";

  var firebaseConfig = {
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

  var R2_GROWTH_URL = "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev/admin/data/app_growth_metrics.json";
  var state = {
    days: 7,
    r2Data: null,
    rtdbDaily: {},
    usersMoved: {},
    usersWithdrawn: {},
    charts: {},
  };

  var ACQ_LABELS = {
    naver: "네이버",
    google: "구글",
    kakao: "카카오톡",
    social: "SNS (인스타/스레드 등)",
    share_link: "공유 링크 유입",
    app_direct: "자체 앱 직접 실행",
    direct: "직접 유입",
    referral: "외부 링크",
  };

  function fmtNum(v) {
    var n = Number(v || 0);
    return isFinite(n) ? n.toLocaleString("ko-KR") : "0";
  }

  function fmtPct(v) {
    var n = Number(v || 0);
    return isFinite(n) ? n.toFixed(1) + "%" : "0.0%";
  }

  function fmtDuration(sec) {
    var s = Math.max(0, Math.round(Number(sec || 0)));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m > 0 ? m + "분 " + r + "초" : r + "초";
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getKstDateKeys(days) {
    var out = [];
    var now = new Date();
    var kstOffsetMs = 9 * 60 * 60 * 1000;
    var kstNow = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + kstOffsetMs);
    for (var i = days - 1; i >= 0; i--) {
      var d = new Date(kstNow.getTime() - i * 86400000);
      var y = d.getFullYear();
      var m = String(d.getMonth() + 1).padStart(2, "0");
      var day = String(d.getDate()).padStart(2, "0");
      out.push(y + "-" + m + "-" + day);
    }
    return out;
  }

  function getChart(id) {
    var el = document.getElementById(id);
    if (!el || typeof echarts === "undefined") return null;
    if (!state.charts[id]) {
      state.charts[id] = echarts.init(el);
    }
    return state.charts[id];
  }

  function renderKpiCards(containerId, cards) {
    var el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = cards
      .map(function (c) {
        return (
          '<div class="kpi-card" style="padding:14px 16px;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">' +
          '<span style="font-size:12px;font-weight:700;color:#64748b;">' + escapeHtml(c.label) + "</span>" +
          '<i class="fa-solid ' + c.icon + '" style="color:' + c.color + ';font-size:14px;"></i>' +
          "</div>" +
          '<div style="font-size:22px;font-weight:800;color:#0f172a;line-height:1.25;">' + escapeHtml(c.val) + "</div>" +
          '<div style="font-size:11.5px;color:#64748b;margin-top:4px;">' + escapeHtml(c.sub) + "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  function setBadge(id, status, label, titleText) {
    var el = document.getElementById(id);
    if (!el) return;
    el.className = "src-badge " + (status === "ok" ? "ok" : status === "pending" ? "pending" : status === "error" ? "error" : "unconfigured");
    el.title = titleText || "";
    var icon = el.querySelector("i") ? el.querySelector("i").outerHTML : "";
    el.innerHTML = icon + " " + escapeHtml(label);
  }

  async function fetchR2GrowthJson() {
    try {
      var res = await fetch(R2_GROWTH_URL + "?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  }

  function setGrowthLoading(isLoading) {
    var skel = document.getElementById("growthSkeleton");
    var content = document.getElementById("growthContent");
    if (skel) skel.hidden = !isLoading;
    if (content) content.setAttribute("aria-busy", String(!!isLoading));
  }

  async function loadAllData() {
    setGrowthLoading(true);
    var updEl = document.getElementById("growthUpdatedText");
    if (updEl) updEl.textContent = "데이터 불러오는 중...";

    try {
      var db = firebase.database();
      var dateKeys = getKstDateKeys(state.days);

      var r2Promise = fetchR2GrowthJson();
      var dailyPromises = dateKeys.map(function (d) {
        return db
          .ref("AdminMetrics/daily/" + d)
          .once("value")
          .then(function (snap) {
            return [d, snap.val() || {}];
          })
          .catch(function () {
            return [d, {}];
          });
      });
      var usersPromise = db
        .ref("users_moved")
        .once("value")
        .then(function (s) {
          return s.val() || {};
        })
        .catch(function () {
          return {};
        });
      var withdrawnPromise = db
        .ref("users_withdrawn")
        .once("value")
        .then(function (s) {
          return s.val() || {};
        })
        .catch(function () {
          return {};
        });

      var results = await Promise.all([r2Promise, Promise.all(dailyPromises), usersPromise, withdrawnPromise]);
      state.r2Data = results[0];
      state.rtdbDaily = {};
      results[1].forEach(function (pair) {
        state.rtdbDaily[pair[0]] = pair[1];
      });
      state.usersMoved = results[2];
      state.usersWithdrawn = results[3];

      if (updEl) {
        var r2Time = state.r2Data && state.r2Data.updated_at ? " / 배치 " + state.r2Data.updated_at : " / 배치 미실행";
        var now = new Date();
        updEl.textContent =
          "조회 완료 (" +
          state.days +
          "일간 / " +
          String(now.getHours()).padStart(2, "0") +
          ":" +
          String(now.getMinutes()).padStart(2, "0") +
          r2Time +
          ")";
      }

      renderAll(dateKeys);
    } finally {
      setGrowthLoading(false);
    }
  }

  function renderStatusBadges() {
    var r2 = state.r2Data;
    var play = r2 && r2.google_play ? r2.google_play : { status: "unconfigured", message: "배치 미실행" };
    var asc = r2 && r2.app_store ? r2.app_store : { status: "unconfigured", message: "배치 미실행" };
    var ga4 = r2 && r2.ga4 ? r2.ga4 : { status: "unconfigured", message: "배치 미실행" };

    setBadge(
      "badgePlay",
      play.status,
      "Google Play " + (play.status === "ok" ? "연동됨" : play.status === "error" ? "오류" : "미설정"),
      play.message
    );
    setBadge(
      "badgeAsc",
      asc.status,
      "App Store " + (asc.status === "ok" ? "연동됨" : asc.status === "pending" ? "생성 대기" : asc.status === "error" ? "오류" : "미설정"),
      asc.message
    );
    setBadge(
      "badgeGa4",
      ga4.status,
      "GA4 " + (ga4.status === "ok" ? "연동됨" : ga4.status === "error" ? "오류" : "미설정"),
      ga4.message
    );
  }

  function renderStoreSection(dateKeys) {
    var play = state.r2Data && state.r2Data.google_play && state.r2Data.google_play.status === "ok" ? state.r2Data.google_play : null;
    var asc = state.r2Data && state.r2Data.app_store && state.r2Data.app_store.status === "ok" ? state.r2Data.app_store : null;

    var rtdbAndroidPv = 0;
    var rtdbIosPv = 0;
    var rtdbFirstAnd = 0;
    var rtdbFirstIos = 0;
    var rtdbTotalEnv = 0;
    var rtdbAndSeries = [];
    var rtdbIosSeries = [];

    dateKeys.forEach(function (d) {
      var day = state.rtdbDaily[d] || {};
      var env = day.env || {};
      var vis = day.visitor || {};
      var a = Number(env.app_android || 0);
      var i = Number(env.app_ios || 0);
      rtdbAndroidPv += a;
      rtdbIosPv += i;
      rtdbFirstAnd += Number(vis.app_first_android || 0);
      rtdbFirstIos += Number(vis.app_first_ios || 0);
      Object.values(env).forEach(function (v) {
        rtdbTotalEnv += Number(v || 0);
      });
      rtdbAndSeries.push(a);
      rtdbIosSeries.push(i);
    });

    var playDailyMap = {};
    var ascDailyMap = {};
    var playInst = 0, playUninst = 0, playActive = 0;
    var ascDl = 0, ascDel = 0, ascActive = 0;

    if (play && Array.isArray(play.daily)) {
      play.daily.forEach(function (r) {
        playDailyMap[r.date] = r;
      });
      dateKeys.forEach(function (d) {
        if (playDailyMap[d]) {
          playInst += Number(playDailyMap[d].installs || 0);
          playUninst += Number(playDailyMap[d].uninstalls || 0);
          if (playDailyMap[d].active_devices) playActive = Number(playDailyMap[d].active_devices);
        }
      });
      if (!playActive && play.summary && play.summary.active_devices) playActive = play.summary.active_devices;
    }

    if (asc && Array.isArray(asc.daily)) {
      asc.daily.forEach(function (r) {
        ascDailyMap[r.date] = r;
      });
      dateKeys.forEach(function (d) {
        if (ascDailyMap[d]) {
          ascDl += Number(ascDailyMap[d].downloads || 0);
          ascDel += Number(ascDailyMap[d].deletions || 0);
          if (ascDailyMap[d].active_devices) ascActive = Number(ascDailyMap[d].active_devices);
        }
      });
      if (!ascActive && asc.summary && asc.summary.active_devices) ascActive = asc.summary.active_devices;
    }

    var appSharePct = rtdbTotalEnv > 0 ? ((rtdbAndroidPv + rtdbIosPv) / rtdbTotalEnv) * 100 : 0;

    renderKpiCards("kpiStoreGrid", [
      {
        label: play ? "Android 설치 / 삭제" : "Android 앱 실행 (RTDB)",
        val: play ? fmtNum(playInst) + " / -" + fmtNum(playUninst) : fmtNum(rtdbAndroidPv),
        sub: play
          ? "순증감 " + (playInst - playUninst >= 0 ? "+" : "") + fmtNum(playInst - playUninst) + " · 활성 기기 " + fmtNum(playActive)
          : "최초 실행(추정) " + fmtNum(rtdbFirstAnd) + " · Play 키 등록 시 공식 수치",
        icon: "fa-brands fa-android",
        color: "#16a34a",
      },
      {
        label: asc ? "iOS 다운로드 / 삭제" : "iOS 앱 실행 (RTDB)",
        val: asc ? fmtNum(ascDl) + " / -" + fmtNum(ascDel) : fmtNum(rtdbIosPv),
        sub: asc
          ? "순증감 " + (ascDl - ascDel >= 0 ? "+" : "") + fmtNum(ascDl - ascDel) + " · 활성 기기 " + fmtNum(ascActive)
          : "최초 실행(추정) " + fmtNum(rtdbFirstIos) + " · ASC 키 등록 시 공식 수치",
        icon: "fa-brands fa-apple",
        color: "#0f172a",
      },
      {
        label: "앱 트래픽 비중 (RTDB)",
        val: fmtPct(appSharePct),
        sub: "앱 합계 " + fmtNum(rtdbAndroidPv + rtdbIosPv) + " / 전체 " + fmtNum(rtdbTotalEnv),
        icon: "fa-mobile-screen",
        color: "#2563eb",
      },
      {
        label: "앱 신규 기기 추정 (RTDB)",
        val: fmtNum(rtdbFirstAnd + rtdbFirstIos),
        sub: "Android " + fmtNum(rtdbFirstAnd) + " · iOS " + fmtNum(rtdbFirstIos),
        icon: "fa-download",
        color: "#7c3aed",
      },
    ]);

    var noteEl = document.getElementById("storeSyncNote");
    if (noteEl) {
      noteEl.textContent =
        play || asc
          ? "공식 스토어 일별 리포트 + 실시간 RTDB 앱 실행 데이터"
          : "스토어 API 시크릿 미설정 상태 · 현재 RTDB 실시간 앱 트래픽으로 표시 중";
    }

    // Chart 1: Store Installs vs Uninstalls
    var chStore = getChart("chartStoreInstalls");
    if (chStore) {
      var shortDates = dateKeys.map(function (d) { return d.slice(5); });
      var metaEl = document.getElementById("storeChartMeta");
      if (play || asc) {
        if (metaEl) metaEl.textContent = (play ? "Play " : "") + (asc ? "AppStore" : "");
        chStore.setOption({
          tooltip: { trigger: "axis" },
          legend: { left: 0, bottom: 0, type: "scroll", textStyle: { fontSize: 11 } },
          grid: { top: 24, left: 12, right: 16, bottom: 44, containLabel: true },
          xAxis: { type: "category", data: shortDates },
          yAxis: { type: "value" },
          series: [
            { name: "Android 설치", type: "bar", stack: "in", data: dateKeys.map(function (d) { return (playDailyMap[d] && playDailyMap[d].installs) || 0; }), itemStyle: { color: "#16a34a" } },
            { name: "iOS 다운로드", type: "bar", stack: "in", data: dateKeys.map(function (d) { return (ascDailyMap[d] && ascDailyMap[d].downloads) || 0; }), itemStyle: { color: "#2563eb" } },
            { name: "Android 삭제", type: "line", smooth: true, data: dateKeys.map(function (d) { return (playDailyMap[d] && playDailyMap[d].uninstalls) || 0; }), itemStyle: { color: "#ef4444" } },
            { name: "iOS 삭제", type: "line", smooth: true, data: dateKeys.map(function (d) { return (ascDailyMap[d] && ascDailyMap[d].deletions) || 0; }), itemStyle: { color: "#f97316" } },
          ],
        }, true);
      } else {
        if (metaEl) metaEl.textContent = "시크릿 설정 대기 중";
        chStore.setOption({
          title: {
            text: "Google Play / App Store API 미연동",
            subtext: "우측 상단 'API 연동 가이드'에서 GitHub Secrets 등록 후 Run workflow 실행",
            left: "center",
            top: "middle",
            textStyle: { fontSize: 14, color: "#475569", fontWeight: 700 },
            subtextStyle: { fontSize: 11.5, color: "#94a3b8" },
          },
          xAxis: { show: false },
          yAxis: { show: false },
          series: [],
        }, true);
      }
    }

    // Chart 2: RTDB App Active Trend
    var chApp = getChart("chartRtdbAppTrend");
    if (chApp) {
      chApp.setOption({
        tooltip: { trigger: "axis" },
        legend: { left: 0, bottom: 0, type: "scroll", textStyle: { fontSize: 11 } },
        grid: { top: 24, left: 12, right: 16, bottom: 44, containLabel: true },
        xAxis: { type: "category", data: dateKeys.map(function (d) { return d.slice(5); }) },
        yAxis: { type: "value" },
        series: [
          { name: "Android 앱", type: "line", smooth: true, areaStyle: { opacity: 0.14 }, data: rtdbAndSeries, itemStyle: { color: "#16a34a" } },
          { name: "iOS 앱", type: "line", smooth: true, areaStyle: { opacity: 0.14 }, data: rtdbIosSeries, itemStyle: { color: "#0f172a" } },
        ],
      }, true);
    }
  }

  function renderTrafficSection(dateKeys) {
    var ga4 = state.r2Data && state.r2Data.ga4 && state.r2Data.ga4.status === "ok" ? state.r2Data.ga4 : null;

    // RTDB aggregation
    var rtdbSess = 0, rtdbMulti = 0, rtdbNew = 0, rtdbRet = 0;
    var rtdbD1 = 0, rtdbD7 = 0, rtdbD30 = 0;
    var rtdbAcqTotals = {};
    var rtdbPageTotals = {};
    var rtdbSessSeries = [];
    var rtdbBounceSeries = [];

    dateKeys.forEach(function (d) {
      var day = state.rtdbDaily[d] || {};
      var sess = day.session || {};
      var vis = day.visitor || {};
      var ret = day.retention || {};
      var acq = day.acq || {};
      var pages = day.pages || {};

      var s = Number(sess.started || 0);
      var m = Number(sess.multi_page || 0);
      rtdbSess += s;
      rtdbMulti += m;
      rtdbNew += Number(vis.new || 0);
      rtdbRet += Number(vis.returning || 0);
      rtdbD1 += Number(ret.d1 || 0);
      rtdbD7 += Number(ret.d7 || 0);
      rtdbD30 += Number(ret.d30 || 0);
      rtdbSessSeries.push(s);
      rtdbBounceSeries.push(s > 0 ? Number((((s - Math.min(s, m)) / s) * 100).toFixed(1)) : 0);

      Object.keys(acq).forEach(function (k) {
        rtdbAcqTotals[k] = (rtdbAcqTotals[k] || 0) + Number(acq[k] || 0);
      });
      Object.keys(pages).forEach(function (k) {
        rtdbPageTotals[k] = (rtdbPageTotals[k] || 0) + Number(pages[k] || 0);
      });
    });

    var ga4Map = {};
    var ga4Sess = 0, ga4New = 0, ga4BounceWeighted = 0, ga4DurWeighted = 0;
    if (ga4 && Array.isArray(ga4.daily)) {
      ga4.daily.forEach(function (r) { ga4Map[r.date] = r; });
      dateKeys.forEach(function (d) {
        var r = ga4Map[d];
        if (!r) return;
        var s = Number(r.sessions || 0);
        ga4Sess += s;
        ga4New += Number(r.new_users || 0);
        ga4BounceWeighted += Number(r.bounce_rate || 0) * s;
        ga4DurWeighted += Number(r.avg_duration_sec || 0) * s;
      });
    }

    var totalVisitors = rtdbNew + rtdbRet;
    var rtdbBouncePct = rtdbSess > 0 ? ((rtdbSess - Math.min(rtdbSess, rtdbMulti)) / rtdbSess) * 100 : 0;

    renderKpiCards("kpiTrafficGrid", [
      {
        label: ga4 ? "기간 세션 (GA4)" : "기간 세션 (RTDB)",
        val: fmtNum(ga4 ? ga4Sess : rtdbSess),
        sub: ga4 ? "신규 사용자 " + fmtNum(ga4New) : "신규 " + fmtNum(rtdbNew) + " · 재방문 " + fmtNum(rtdbRet),
        icon: "fa-arrow-trend-up",
        color: "#2563eb",
      },
      {
        label: ga4 ? "이탈률 (GA4)" : "단일 페이지 이탈률 (RTDB)",
        val: fmtPct(ga4 ? (ga4Sess > 0 ? ga4BounceWeighted / ga4Sess : 0) : rtdbBouncePct),
        sub: ga4 ? "비참여 세션 비율" : "다중 페이지 전환 " + fmtNum(rtdbMulti) + "세션",
        icon: "fa-person-walking-arrow-right",
        color: "#ef4444",
      },
      {
        label: ga4 ? "평균 체류시간 (GA4)" : "재방문자 비율 (RTDB)",
        val: ga4 ? fmtDuration(ga4Sess > 0 ? ga4DurWeighted / ga4Sess : 0) : fmtPct(totalVisitors > 0 ? (rtdbRet / totalVisitors) * 100 : 0),
        sub: ga4 ? "세션당 평균 참여시간" : "전체 방문자 " + fmtNum(totalVisitors) + "명 기준",
        icon: "fa-clock",
        color: "#0ea5e9",
      },
      {
        label: "리텐션 재방문 (D1/D7/D30)",
        val: fmtNum(rtdbD1) + " / " + fmtNum(rtdbD7) + " / " + fmtNum(rtdbD30),
        sub: "트래커 배포 이후 일별 코호트 누적",
        icon: "fa-arrows-spin",
        color: "#8b5cf6",
      },
    ]);

    // Chart 3: Acquisition Channels
    var chAcq = getChart("chartAcqChannels");
    var acqBadge = document.getElementById("acqSourceBadge");
    if (chAcq) {
      var pieData = [];
      if (ga4 && Array.isArray(ga4.channels) && ga4.channels.length) {
        if (acqBadge) acqBadge.textContent = "GA4 (최근 30일)";
        pieData = ga4.channels.map(function (c) { return { name: c.channel, value: c.sessions }; });
      } else {
        if (acqBadge) acqBadge.textContent = "실시간 RTDB";
        pieData = Object.keys(rtdbAcqTotals)
          .filter(function (k) { return rtdbAcqTotals[k] > 0; })
          .map(function (k) { return { name: ACQ_LABELS[k] || k, value: rtdbAcqTotals[k] }; })
          .sort(function (a, b) { return b.value - a.value; });
      }
      if (!pieData.length) {
        pieData = [{ name: "수집 대기 중 (트래커 배포 후 집계)", value: 1, itemStyle: { color: "#e2e8f0" } }];
      }
      chAcq.setOption({
        tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
        legend: { left: 0, bottom: 0, type: "scroll", textStyle: { fontSize: 11 } },
        series: [{ type: "pie", radius: ["40%", "64%"], center: ["50%", "42%"], data: pieData, label: { show: false } }],
      }, true);
    }

    // Chart 4: Sessions & Bounce Rate Trend
    var chBounce = getChart("chartBounceTrend");
    var bounceBadge = document.getElementById("bounceSourceBadge");
    if (chBounce) {
      var sData = ga4 ? dateKeys.map(function (d) { return (ga4Map[d] && ga4Map[d].sessions) || 0; }) : rtdbSessSeries;
      var bData = ga4 ? dateKeys.map(function (d) { return (ga4Map[d] && ga4Map[d].bounce_rate) || 0; }) : rtdbBounceSeries;
      if (bounceBadge) bounceBadge.textContent = ga4 ? "GA4 공식 지표" : "실시간 RTDB";
      chBounce.setOption({
        tooltip: { trigger: "axis" },
        legend: { left: 0, bottom: 0, type: "scroll", textStyle: { fontSize: 11 } },
        grid: { top: 34, left: 12, right: 12, bottom: 44, containLabel: true },
        xAxis: { type: "category", data: dateKeys.map(function (d) { return d.slice(5); }) },
        yAxis: [
          { type: "value", name: "세션" },
          { type: "value", name: "이탈률%", max: 100, axisLabel: { formatter: "{value}%" } },
        ],
        series: [
          { name: "세션 수", type: "bar", data: sData, itemStyle: { color: "#93c5fd", borderRadius: [4, 4, 0, 0] } },
          { name: "이탈률(%)", type: "line", yAxisIndex: 1, smooth: true, data: bData, itemStyle: { color: "#ef4444" } },
        ],
      }, true);
    }

    // Top Pages Table
    var tableWrap = document.getElementById("topPagesTableWrap");
    var topBadge = document.getElementById("topPagesSourceBadge");
    if (tableWrap) {
      if (ga4 && Array.isArray(ga4.top_pages) && ga4.top_pages.length) {
        if (topBadge) topBadge.textContent = "GA4 (최근 30일)";
        tableWrap.innerHTML =
          '<table class="data-table"><thead><tr><th>페이지 경로</th><th class="right">세션</th><th class="right">PV</th><th class="right">이탈률</th><th class="right">평균 체류</th></tr></thead><tbody>' +
          ga4.top_pages
            .map(function (p) {
              return (
                "<tr><td>" + escapeHtml(p.path) + "</td>" +
                '<td class="right num">' + fmtNum(p.sessions) + "</td>" +
                '<td class="right num">' + fmtNum(p.page_views) + "</td>" +
                '<td class="right num">' + fmtPct(p.bounce_rate) + "</td>" +
                '<td class="right num">' + fmtDuration(p.avg_duration_sec) + "</td></tr>"
              );
            })
            .join("") +
          "</tbody></table>";
      } else {
        if (topBadge) topBadge.textContent = "실시간 RTDB 서비스 PV";
        var rows = Object.keys(rtdbPageTotals)
          .map(function (k) { return { path: k, pv: rtdbPageTotals[k] }; })
          .sort(function (a, b) { return b.pv - a.pv; })
          .slice(0, 12);
        tableWrap.innerHTML = rows.length
          ? '<table class="data-table"><thead><tr><th>서비스 키</th><th class="right">기간 PV</th></tr></thead><tbody>' +
            rows.map(function (r) { return "<tr><td>" + escapeHtml(r.path) + '</td><td class="right num">' + fmtNum(r.pv) + "</td></tr>"; }).join("") +
            "</tbody></table>"
          : '<div style="padding:18px;text-align:center;color:#94a3b8;font-size:12.5px;">집계된 페이지 데이터가 없습니다.</div>';
      }
    }
  }

  function extractDateStr(tsOrStr) {
    if (!tsOrStr) return "";
    if (typeof tsOrStr === "number" && tsOrStr > 1e11) {
      var d = new Date(tsOrStr + 9 * 3600000);
      return d.toISOString().slice(0, 10);
    }
    var s = String(tsOrStr).trim();
    var m = s.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
    if (m) return m[1] + "-" + String(m[2]).padStart(2, "0") + "-" + String(m[3]).padStart(2, "0");
    return "";
  }

  function renderMemberSection(dateKeys) {
    var users = state.usersMoved || {};
    var withdrawn = state.usersWithdrawn || {};
    var uids = Object.keys(users);
    var wKeys = Object.keys(withdrawn);

    var dateSet = new Set(dateKeys);
    var joinByDay = {};
    var withdrawByDay = {};
    dateKeys.forEach(function (d) {
      joinByDay[d] = 0;
      withdrawByDay[d] = 0;
    });

    var nowMs = Date.now();
    var dormant30 = 0;
    var active7 = 0;

    uids.forEach(function (uid) {
      var u = users[uid] || {};
      var p = u.profile || {};
      var s = u.status || {};
      var regDate = extractDateStr(p.reg_date || p.created_at || p.createdAt || s.first_login);
      if (regDate && dateSet.has(regDate)) {
        joinByDay[regDate]++;
      }
      var lastTs = Number(s.last_login_ts || p.last_login_ts || 0);
      if (!lastTs && (s.last_login || p.last_login)) {
        var parsed = Date.parse(extractDateStr(s.last_login || p.last_login) + "T00:00:00+09:00");
        if (isFinite(parsed)) lastTs = parsed;
      }
      if (lastTs > 0) {
        var diffDays = (nowMs - lastTs) / 86400000;
        if (diffDays <= 7) active7++;
        if (diffDays >= 30) dormant30++;
      }
    });

    wKeys.forEach(function (k) {
      var w = withdrawn[k] || {};
      var wd = extractDateStr(w.withdrawn_at || w.withdrawnAt);
      if (wd && dateSet.has(wd)) {
        withdrawByDay[wd]++;
      }
    });

    var periodJoins = dateKeys.reduce(function (sum, d) { return sum + joinByDay[d]; }, 0);
    var periodWithdraws = dateKeys.reduce(function (sum, d) { return sum + withdrawByDay[d]; }, 0);
    var netFlow = periodJoins - periodWithdraws;

    renderKpiCards("kpiMemberGrid", [
      { label: "누적 활성 회원", val: fmtNum(uids.length), sub: "최근 7일 접속 확인 " + fmtNum(active7) + "명", icon: "fa-users", color: "#0f172a" },
      { label: "기간 신규 가입", val: "+" + fmtNum(periodJoins), sub: "최근 " + state.days + "일 기준", icon: "fa-user-plus", color: "#059669" },
      { label: "기간 회원 탈퇴", val: "-" + fmtNum(periodWithdraws), sub: "누적 분리보관 " + fmtNum(wKeys.length) + "명 · 순증감 " + (netFlow >= 0 ? "+" : "") + fmtNum(netFlow), icon: "fa-user-minus", color: "#dc2626" },
      { label: "30일+ 미접속 휴면", val: fmtNum(dormant30), sub: "전체 회원 대비 " + fmtPct(uids.length ? (dormant30 / uids.length) * 100 : 0), icon: "fa-bed", color: "#f59e0b" },
    ]);

    var chMem = getChart("chartMemberFlow");
    if (chMem) {
      chMem.setOption({
        tooltip: { trigger: "axis" },
        legend: { left: 0, bottom: 0, type: "scroll", textStyle: { fontSize: 11 } },
        grid: { top: 24, left: 12, right: 16, bottom: 44, containLabel: true },
        xAxis: { type: "category", data: dateKeys.map(function (d) { return d.slice(5); }) },
        yAxis: { type: "value" },
        series: [
          { name: "신규 가입", type: "bar", data: dateKeys.map(function (d) { return joinByDay[d]; }), itemStyle: { color: "#10b981", borderRadius: [4, 4, 0, 0] } },
          { name: "회원 탈퇴", type: "bar", data: dateKeys.map(function (d) { return withdrawByDay[d]; }), itemStyle: { color: "#ef4444", borderRadius: [4, 4, 0, 0] } },
        ],
      }, true);
    }
  }

  function renderAll(dateKeys) {
    renderStatusBadges();
    renderStoreSection(dateKeys);
    renderTrafficSection(dateKeys);
    renderMemberSection(dateKeys);
  }

  function bindUiEvents() {
    var ham = document.getElementById("btnMobileNavMenu");
    var nav = document.getElementById("adminNavLinks");
    var setMobileNavOpen = function (open) {
      if (!ham || !nav) return;
      nav.classList.toggle("is-menu-open", !!open);
      ham.classList.toggle("is-open", !!open);
      ham.setAttribute("aria-expanded", open ? "true" : "false");
      var icon = ham.querySelector("i");
      if (icon) icon.className = open ? "fa-solid fa-xmark" : "fa-solid fa-bars";
    };
    if (ham && nav) {
      ham.addEventListener("click", function (ev) {
        ev.stopPropagation();
        setMobileNavOpen(!nav.classList.contains("is-menu-open"));
      });
      nav.addEventListener("click", function (ev) {
        if (ev.target.closest(".nav-pill")) setMobileNavOpen(false);
      });
      document.addEventListener("click", function (ev) {
        if (!nav.classList.contains("is-menu-open")) return;
        if (!nav.contains(ev.target) && !ham.contains(ev.target)) {
          setMobileNavOpen(false);
        }
      });
    }

    var filterBar = document.getElementById("filterBar");
    var filterBackdrop = document.getElementById("mobileFilterBackdrop");
    var floatingWrap = document.getElementById("mobileFloatingFilter");
    var btnOpenSheet = document.getElementById("btnOpenFilterSheet");
    var btnCloseSheet = document.getElementById("btnCloseFilterSheet");
    var btnMobileRefresh = document.getElementById("btnMobileRefresh");
    var btnMobileScrollTop = document.getElementById("btnMobileScrollTop");
    var mobileSummaryEl = document.getElementById("mobileFilterSummary");
    var activeViewLabel = "전체 보기";
    var filterSheetHistoryPushed = false;

    var setFilterSheetOpen = function (open, fromPopState) {
      if (!filterBar || !filterBackdrop) return;
      var wasOpen = filterBar.classList.contains("is-sheet-open");
      var nextOpen = !!open;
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
    window.addEventListener("popstate", function () {
      if (filterBar && filterBar.classList.contains("is-sheet-open")) {
        setFilterSheetOpen(false, true);
      }
    });
    var updateMobileSummary = function () {
      if (!mobileSummaryEl) return;
      mobileSummaryEl.textContent = "최근 " + state.days + "일 / " + activeViewLabel;
    };
    if (btnOpenSheet) btnOpenSheet.addEventListener("click", function () { setFilterSheetOpen(true); });
    if (btnCloseSheet) btnCloseSheet.addEventListener("click", function () { setFilterSheetOpen(false); });
    if (filterBackdrop) filterBackdrop.addEventListener("click", function () { setFilterSheetOpen(false); });
    if (btnMobileRefresh) btnMobileRefresh.addEventListener("click", loadAllData);
    var btnTopRef = document.getElementById("btnRefreshGrowth");
    if (btnTopRef) btnTopRef.addEventListener("click", function () { setFilterSheetOpen(false); });
    if (btnMobileScrollTop) {
      btnMobileScrollTop.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }

    document.querySelectorAll("#growthViewTabs .tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var view = btn.getAttribute("data-gview") || "all";
        var labelSpan = btn.querySelector("span");
        activeViewLabel = labelSpan ? labelSpan.textContent : "전체 보기";
        updateMobileSummary();
        document.querySelectorAll("#growthViewTabs .tab-btn").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        document.querySelectorAll(".growth-section[data-gsection]").forEach(function (sec) {
          var key = sec.getAttribute("data-gsection");
          sec.hidden = (view !== "all" && key !== view);
        });
        Object.keys(state.charts || {}).forEach(function (k) {
          if (state.charts[k] && typeof state.charts[k].resize === "function") {
            setTimeout(function () { state.charts[k].resize(); }, 30);
          }
        });
      });
    });

    function syncFixedHeaderHeights() {
      var topbar = document.querySelector(".topbar");
      var sidebar = document.querySelector(".dashboard-sidebar");
      if (topbar && topbar.offsetHeight) {
        document.documentElement.style.setProperty("--topbar-height", topbar.offsetHeight + "px");
      }
      if (sidebar && sidebar.offsetHeight && window.innerWidth <= 1024) {
        document.documentElement.style.setProperty("--mobile-sidebar-height", sidebar.offsetHeight + "px");
      }
    }
    syncFixedHeaderHeights();
    window.addEventListener("resize", syncFixedHeaderHeights);
    window.addEventListener("orientationchange", function () {
      setTimeout(syncFixedHeaderHeights, 120);
    });

    document.querySelectorAll("#growthRangeGroup .preset-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.querySelectorAll("#growthRangeGroup .preset-btn").forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        state.days = Number(btn.getAttribute("data-days") || 7);
        updateMobileSummary();
        setFilterSheetOpen(false);
        loadAllData();
      });
    });
    updateMobileSummary();

    var btnRef = document.getElementById("btnRefreshGrowth");
    if (btnRef) btnRef.addEventListener("click", loadAllData);

    var modal = document.getElementById("secretsGuideModal");
    var openModal = function () { if (modal) modal.classList.add("open"); };
    var closeModal = function () { if (modal) modal.classList.remove("open"); };
    var btnG1 = document.getElementById("btnOpenSecretsGuide");
    var btnG2 = document.getElementById("btnGuideInline");
    var btnC = document.getElementById("btnCloseSecretsGuide");
    if (btnG1) btnG1.addEventListener("click", openModal);
    if (btnG2) btnG2.addEventListener("click", openModal);
    if (btnC) btnC.addEventListener("click", closeModal);
    if (modal) {
      modal.addEventListener("click", function (e) {
        if (e.target === modal) closeModal();
      });
    }

    var btnLogout = document.getElementById("btnLogout");
    if (btnLogout) {
      btnLogout.addEventListener("click", function () {
        firebase.auth().signOut().then(function () {
          window.location.replace("./index.html");
        });
      });
    }

    window.addEventListener("resize", function () {
      Object.keys(state.charts).forEach(function (k) {
        if (state.charts[k]) state.charts[k].resize();
      });
    });
  }

  // Admin Auth Gate (admin_auth.js 동일 규칙)
  firebase.auth().onAuthStateChanged(function (user) {
    var expectedUid = typeof auth_uid !== "undefined" ? auth_uid : "";
    var allowed = typeof isAllowedAdminUser === "function"
      ? isAllowedAdminUser(user)
      : (!!user && user.uid === expectedUid);
    if (!allowed) {
      window.location.replace("./index.html");
      return;
    }
    document.getElementById("adminEmailBadge").textContent = user.email || "";
    document.getElementById("authGate").style.display = "none";
    document.getElementById("growthApp").style.display = "block";
    bindUiEvents();
    loadAllData();
  });
})();
