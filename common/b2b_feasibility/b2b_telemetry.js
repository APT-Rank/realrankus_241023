/**
 * RealRankus B2B Telemetry Module (b2b_telemetry.js)
 * - Self-contained Firestore REST logger for B2B tenant portals (ktestate, doosanenc)
 * - Tracks: active sessions, stay duration, region views, Gemini AI calls (API vs cache), PDF/Snapshot/Share actions
 * - Safe to remove anytime: callers guard with `if (window.B2BTelemetry)`
 */
(function (root) {
  "use strict";

  var PROJECT_ID = "aptrank-cc61b";
  var FS_BASE = "https://firestore.googleapis.com/v1/projects/" + PROJECT_ID + "/databases/(default)/documents";
  var HEARTBEAT_MS = 30000;
  var EXCLUDED_EMAILS = {
    "anitooni@gmail.com": true
  };

  function isExcludedEmail(email) {
    var clean = String(email || "").trim().toLowerCase();
    return Boolean(clean && EXCLUDED_EMAILS[clean]);
  }

  var state = {
    started: false,
    sessionId: "",
    tenantId: "",
    companyName: "",
    email: "",
    startedAtMs: 0,
    activeAccumMs: 0,
    visibleSinceMs: 0,
    pageViews: 0,
    geminiCalls: 0,
    geminiApiCalls: 0,
    exports: 0,
    lastRegion: "Korea",
    hbTimer: null,
    listenersBound: false
  };

  function getKstDateStr(ms) {
    var d = new Date((ms || Date.now()) + 9 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  }

  function detectDevice() {
    var ua = navigator.userAgent || "";
    if (/iPad|Tablet/i.test(ua)) return "Tablet";
    if (/Mobi|Android|iPhone|iPod/i.test(ua)) return "Mobile";
    return "PC";
  }

  function toFsVal(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === "boolean") return { booleanValue: v };
    if (typeof v === "number") {
      return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    }
    return { stringValue: String(v) };
  }

  function toFsFields(obj) {
    var fields = {};
    Object.keys(obj).forEach(function (k) {
      if (obj[k] !== undefined) fields[k] = toFsVal(obj[k]);
    });
    return { fields: fields };
  }

  function fsCreate(collection, obj, useKeepalive) {
    try {
      fetch(FS_BASE + "/" + collection, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toFsFields(obj)),
        keepalive: Boolean(useKeepalive)
      }).catch(function () {});
    } catch (e) {}
  }

  function fsPatch(collection, docId, obj, useKeepalive) {
    try {
      var mask = Object.keys(obj).map(function (k) {
        return "updateMask.fieldPaths=" + encodeURIComponent(k);
      }).join("&");
      fetch(FS_BASE + "/" + collection + "/" + encodeURIComponent(docId) + "?" + mask, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toFsFields(obj)),
        keepalive: Boolean(useKeepalive)
      }).catch(function () {});
    } catch (e) {}
  }

  function computeDurationSec() {
    var now = Date.now();
    var curVisible = state.visibleSinceMs > 0 ? Math.max(0, now - state.visibleSinceMs) : 0;
    return Math.max(0, Math.round((state.activeAccumMs + curVisible) / 1000));
  }

  function flushSession(useKeepalive) {
    if (!state.started || !state.sessionId || isExcludedEmail(state.email)) return;
    var now = Date.now();
    fsPatch("b2b_sessions", state.sessionId, {
      tenantId: state.tenantId,
      companyName: state.companyName,
      email: state.email,
      dateStr: getKstDateStr(state.startedAtMs),
      startedAtMs: state.startedAtMs,
      lastActiveAtMs: now,
      durationSec: computeDurationSec(),
      device: detectDevice(),
      pageViews: state.pageViews,
      geminiCalls: state.geminiCalls,
      geminiApiCalls: state.geminiApiCalls,
      exports: state.exports,
      lastRegion: state.lastRegion,
      userAgent: (navigator.userAgent || "").slice(0, 180)
    }, useKeepalive);
  }

  function bindLifecycle() {
    if (state.listenersBound) return;
    state.listenersBound = true;

    document.addEventListener("visibilitychange", function () {
      if (!state.started) return;
      var now = Date.now();
      if (document.visibilityState === "hidden") {
        if (state.visibleSinceMs > 0) {
          state.activeAccumMs += Math.max(0, now - state.visibleSinceMs);
          state.visibleSinceMs = 0;
        }
        flushSession(true);
      } else {
        state.visibleSinceMs = now;
      }
    });

    window.addEventListener("pagehide", function () {
      if (!state.started) return;
      var now = Date.now();
      if (state.visibleSinceMs > 0) {
        state.activeAccumMs += Math.max(0, now - state.visibleSinceMs);
        state.visibleSinceMs = 0;
      }
      flushSession(true);
    });
  }

  var B2BTelemetry = {
    startSession: function (brand, email, isRestore) {
      if (!brand || !brand.tenantId) return;
      var normalizedEmail = String(email || "anonymous").trim().toLowerCase();
      if (isExcludedEmail(normalizedEmail)) {
        state.started = false;
        state.email = normalizedEmail;
        if (state.hbTimer) {
          clearInterval(state.hbTimer);
          state.hbTimer = null;
        }
        return;
      }
      if (state.started && state.email === normalizedEmail && state.tenantId === brand.tenantId) return;

      var now = Date.now();
      var rand = Math.random().toString(36).slice(2, 8);
      state.started = true;
      state.tenantId = String(brand.tenantId || "b2b");
      state.companyName = String(brand.companyName || brand.tenantId || "B2B");
      state.email = normalizedEmail;
      state.sessionId = "b2b_" + state.tenantId + "_" + now + "_" + rand;
      state.startedAtMs = now;
      state.activeAccumMs = 0;
      state.visibleSinceMs = document.visibilityState === "hidden" ? 0 : now;
      state.pageViews = 1;
      state.geminiCalls = 0;
      state.geminiApiCalls = 0;
      state.exports = 0;
      state.lastRegion = "Korea";

      bindLifecycle();
      flushSession(false);

      this.logEvent(isRestore ? "session_resume" : "login", {
        regionName: "전국",
        regionLink: "Korea",
        detail: isRestore ? "기존 세션 자동 입장" : "이메일/접속코드 신규 로그인"
      });

      if (state.hbTimer) clearInterval(state.hbTimer);
      state.hbTimer = setInterval(function () {
        if (document.visibilityState !== "hidden") {
          flushSession(false);
        }
      }, HEARTBEAT_MS);
    },

    logEvent: function (eventType, opts) {
      if (!state.started || isExcludedEmail(state.email)) return;
      var o = opts || {};
      var now = Date.now();
      var regionName = String(o.regionName || "");
      var regionLink = String(o.regionLink || "");

      if (eventType === "region_view") {
        state.pageViews += 1;
        if (regionName || regionLink) state.lastRegion = regionName || regionLink;
      } else if (eventType === "gemini_call") {
        state.geminiCalls += 1;
        if (!o.geminiCached) state.geminiApiCalls += 1;
      } else if (eventType === "pdf_export" || eventType === "snapshot_export" || eventType === "share_link") {
        state.exports += 1;
      }

      fsCreate("b2b_events", {
        tenantId: state.tenantId,
        companyName: state.companyName,
        email: state.email,
        sessionId: state.sessionId,
        dateStr: getKstDateStr(now),
        createdAtMs: now,
        eventType: String(eventType || "action"),
        regionName: regionName,
        regionLink: regionLink,
        detail: String(o.detail || "").slice(0, 220),
        geminiCached: Boolean(o.geminiCached),
        geminiOk: o.geminiOk === undefined ? true : Boolean(o.geminiOk),
        latencyMs: Number(o.latencyMs) || 0,
        device: detectDevice()
      }, false);

      flushSession(false);
    }
  };

  root.B2BTelemetry = B2BTelemetry;
})(window);
