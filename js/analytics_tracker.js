/**
 * RealRankus All-Services Growth & Pain-Point Analytics Tracker
 * - Works on ALL services (with or without Firebase JS SDK loaded!)
 * - Uses Firebase RTDB SDK when available, or lightweight RTDB REST PATCH fallback
 *   with { ".sv": { "increment": N } } for SDK-less services (realplanner, complex3d, floorplan3d, etc.)
 * - Writes to:
 *   AdminMetrics/daily/{YYYY-MM-DD}/{category}/{key}
 *   AdminMetrics/daily/{YYYY-MM-DD}/service_stats/{serviceKey}/{metric}
 *   AdminMetrics/complex_meta/{complexCode}
 */
(function () {
  "use strict";

  if (window.RRAnalytics) return;

  var RTDB_BASE = "https://aptrank-cc61b-default-rtdb.firebaseio.com";
  var queue = [];
  var flushTimer = null;
  var errorCountInSession = 0;
  var MAX_ERRORS_PER_SESSION = 3;

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function getTodayStr() {
    var d = new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function isExcluded() {
    try {
      if (localStorage.getItem("AppleLogging") || localStorage.getItem("RR_ADMIN_EXCLUDE")) {
        return true;
      }
      var p = (location.pathname || "").toLowerCase();
      if (p.indexOf("admin") > -1) return true;
    } catch (e) {}
    return false;
  }

  function sanitizeKey(raw, maxLen) {
    var s = String(raw == null ? "" : raw)
      .trim()
      .replace(/[.#$\[\]\/\\]/g, "_")
      .replace(/\s+/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!s) return "unknown";
    return s.slice(0, maxLen || 48);
  }

  function isFirebaseReady() {
    return (
      typeof firebase !== "undefined" &&
      firebase.apps &&
      firebase.apps.length > 0 &&
      typeof firebase.database === "function" &&
      firebase.database.ServerValue &&
      typeof firebase.database.ServerValue.increment === "function"
    );
  }

  var restWarned = false;
  function sendViaRest(incMap, setItems) {
    if (typeof fetch !== "function") return;
    var incKeys = Object.keys(incMap);
    if (incKeys.length > 0) {
      var payload = {};
      for (var i = 0; i < incKeys.length; i++) {
        var relPath = incKeys[i].indexOf("AdminMetrics/") === 0 ? incKeys[i].slice(13) : incKeys[i];
        payload[relPath] = { ".sv": { increment: incMap[incKeys[i]] } };
      }
      try {
        fetch(RTDB_BASE + "/AdminMetrics.json", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          keepalive: true,
        }).then(function (res) {
          if (!res.ok && !restWarned) {
            restWarned = true;
            console.warn("[RRAnalytics] RTDB REST PATCH failed:", res.status);
          }
        }).catch(function () {});
      } catch (e) {}
    }

    for (var j = 0; j < setItems.length; j++) {
      var it = setItems[j];
      try {
        fetch(RTDB_BASE + "/" + it.path + ".json", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(it.value),
          keepalive: true,
        }).catch(function () {});
      } catch (e) {}
    }
  }

  function flushQueue() {
    if (!queue.length) return;

    var batch = queue.splice(0, queue.length);
    var incMap = {};
    var setItems = [];

    for (var i = 0; i < batch.length; i++) {
      var item = batch[i];
      if (item.type === "inc") {
        incMap[item.path] = (incMap[item.path] || 0) + (item.delta || 1);
      } else if (item.type === "set") {
        setItems.push(item);
      }
    }

    if (isFirebaseReady()) {
      var inc = firebase.database.ServerValue.increment;
      var rtdbUpdates = {};
      var hasInc = false;
      Object.keys(incMap).forEach(function (path) {
        var relPath = path.indexOf("AdminMetrics/") === 0 ? path.slice(13) : path;
        rtdbUpdates[relPath] = inc(incMap[path]);
        hasInc = true;
      });
      if (hasInc) {
        try {
          firebase.database().ref("AdminMetrics").update(rtdbUpdates).catch(function (err) {
            if (!restWarned) {
              restWarned = true;
              console.warn("[RRAnalytics] AdminMetrics update failed:", err && (err.code || err.message) || err);
            }
          });
        } catch (e) {}
      }
      for (var j = 0; j < setItems.length; j++) {
        try {
          firebase.database().ref(setItems[j].path).update(setItems[j].value).catch(function () {});
        } catch (e) {}
      }
    } else {
      sendViaRest(incMap, setItems);
    }
  }

  function enqueueRawInc(fullPath, delta) {
    if (isExcluded()) return;
    queue.push({ type: "inc", path: fullPath, delta: delta || 1 });
    if (!flushTimer) {
      flushTimer = setTimeout(function () {
        flushTimer = null;
        flushQueue();
      }, 650);
    }
  }

  function enqueueInc(category, key, delta) {
    var safeKey = sanitizeKey(key, 60);
    enqueueRawInc("AdminMetrics/daily/" + getTodayStr() + "/" + category + "/" + safeKey, delta || 1);
  }

  function enqueueServiceStat(serviceKey, metric, delta) {
    var svc = sanitizeKey(serviceKey || detectPageKey(), 32);
    var m = sanitizeKey(metric, 24);
    enqueueRawInc("AdminMetrics/daily/" + getTodayStr() + "/service_stats/" + svc + "/" + m, delta || 1);
  }

  function detectEnvKey() {
    var ua = (navigator.userAgent || "").toLowerCase();
    var isAndroidApp = typeof window !== "undefined" && Boolean(window.Android);
    var isIOSApp = ua.indexOf("_ios_app") > -1;
    if (isAndroidApp) return "app_android";
    if (isIOSApp) return "app_ios";
    if (ua.indexOf("kakaotalk") > -1) return "inapp_kakao";
    if (ua.indexOf("naver") > -1) return "inapp_naver";
    if (ua.indexOf("instagram") > -1 || ua.indexOf("fban") > -1 || ua.indexOf("fbav") > -1) return "inapp_insta";
    if (ua.indexOf("line") > -1 || ua.indexOf("band") > -1 || ua.indexOf("everytime") > -1) return "inapp_other";
    if (/iphone|ipad|ipod|android|mobile/i.test(ua)) return "mobile_web";
    return "pc_web";
  }

  function detectPageKey() {
    if (typeof window.pageName === "string" && window.pageName.trim()) {
      return window.pageName.trim();
    }
    var p = (location.pathname || "/").toLowerCase();
    if (p.indexOf("/realplanner") > -1) return "realplanner";
    if (p.indexOf("/complex3d") > -1) return "complex3d";
    if (p.indexOf("/floorplan3d") > -1) return "floorplan3d";
    if (p.indexOf("radarmap") > -1) return "radarMap";
    if (p.indexOf("/pricecal") > -1) return "aptrank_PriceCal";
    if (p.indexOf("/price") > -1) return "aptrank_PRICE";
    if (p.indexOf("/moneyflow") > -1) return "MoneyFlow";
    if (p.indexOf("/cityclass") > -1) return "cityclass";
    if (p.indexOf("/theme") > -1) return "aptrank_THEME";
    if (p.indexOf("/biz") > -1) return "aptrank_BIZ";
    if (p.indexOf("/newsinfo") > -1) return "aptrank_NEWS";
    if (p.indexOf("/op") > -1) return "aptrank_OP";
    if (p.indexOf("/realreport") > -1) return "realReport";
    if (p.indexOf("/guider") > -1) return "Guider";
    if (p.indexOf("/en/") > -1 || p === "/en") return "en";
    return "aptrank";
  }

  var currentService = detectPageKey();

  var api = {
    getServiceKey: function () {
      return currentService;
    },

    trackPageView: function (customPage) {
      if (isExcluded()) return;
      var pageKey = customPage || detectPageKey();
      currentService = pageKey;
      var envKey = detectEnvKey();
      enqueueInc("pages", pageKey, 1);
      enqueueInc("env", envKey, 1);
      enqueueInc("funnel", "page_view", 1);
      enqueueServiceStat(pageKey, "pv", 1);
      if (envKey.indexOf("inapp_") === 0) {
        enqueueServiceStat(pageKey, "inapp", 1);
      }

      // Flush in-app escape event recorded early by share.js
      try {
        var inappStep = sessionStorage.getItem("rr_inapp_event");
        if (inappStep) {
          sessionStorage.removeItem("rr_inapp_event");
          enqueueInc("inapp", "detected", 1);
          enqueueInc("inapp", inappStep, 1);
        }
      } catch (e) {}
    },

    trackComplexView: function (code, name, sido, gungu, dong) {
      if (isExcluded() || !code) return;
      var cleanCode = sanitizeKey(code, 32);
      enqueueInc("complex_views", cleanCode, 1);
      enqueueInc("funnel", "complex_detail", 1);
      enqueueServiceStat(currentService, "complex_views", 1);

      try {
        var metaFlag = "rr_cmeta_" + cleanCode;
        if (!sessionStorage.getItem(metaFlag) && (name || sido || gungu)) {
          sessionStorage.setItem(metaFlag, "1");
          var metaObj = { updatedAt: Date.now() };
          if (name) metaObj.name = String(name).slice(0, 60);
          if (sido) metaObj.sido = String(sido).replace(/_/g, " ").slice(0, 24);
          if (gungu) metaObj.gungu = String(gungu).replace(/_/g, " ").slice(0, 24);
          if (dong) metaObj.dong = String(dong).replace(/_/g, " ").slice(0, 24);
          queue.push({
            type: "set",
            path: "AdminMetrics/complex_meta/" + cleanCode,
            value: metaObj,
          });
        }
      } catch (e) {}
    },

    trackShare: function (channel) {
      if (isExcluded()) return;
      enqueueInc("shares", channel || "other", 1);
      enqueueInc("funnel", "share_click", 1);
      enqueueServiceStat(currentService, "shares", 1);
    },

    trackFunnel: function (step) {
      if (isExcluded() || !step) return;
      enqueueInc("funnel", step, 1);
    },

    trackUserEvent: function (type, provider) {
      if (isExcluded()) return;
      var t = type === "signup" ? "signup" : "login";
      enqueueInc("users", t, 1);
      enqueueInc("funnel", t + "_success", 1);
      enqueueServiceStat(currentService, t, 1);
      if (provider) {
        enqueueInc("users", t + "_" + sanitizeKey(String(provider).toLowerCase(), 16), 1);
      }
    },

    trackInApp: function (step) {
      if (isExcluded() || !step) return;
      enqueueInc("inapp", step, 1);
    },

    trackZeroSearch: function (query) {
      if (isExcluded()) return;
      var q = String(query || "").trim();
      if (q.length < 2) return;
      enqueueInc("zero_search", sanitizeKey(q, 32), 1);
    },

    trackError: function (tag, message) {
      if (isExcluded()) return;
      if (errorCountInSession >= MAX_ERRORS_PER_SESSION) return;
      errorCountInSession++;
      var svc = currentService || "app";
      var label = svc + "_" + (tag ? tag + ":" : "") + String(message || "unknown").slice(0, 44);
      enqueueInc("errors", sanitizeKey(label, 60), 1);
      enqueueServiceStat(svc, "errors", 1);
    },
  };

  window.RRAnalytics = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      api.trackPageView();
    });
  } else {
    api.trackPageView();
  }

  window.addEventListener("error", function (ev) {
    if (!ev || !ev.message) return;
    if (String(ev.message).indexOf("Script error") === 0) return;
    api.trackError("JS", ev.message);
  });

  window.addEventListener("unhandledrejection", function (ev) {
    var msg = ev && ev.reason ? (ev.reason.message || String(ev.reason)) : "promise_rejection";
    api.trackError("PROMISE", msg);
  });
})();
