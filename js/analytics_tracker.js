/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-07: isolate admin dashboard in /admin and add all-services analytics tracker
 * - 2026-12-09: surface RTDB permission errors, scope AdminMetrics writes, and complete rules snippet / improve error diagnostics and mobile charts / manage error logs and harden login tracking
 * - 2026-12-14: 신규 5대 서비스 공유하기 이벤트 전체 RRAnalytics 및 Admin 대시보드 연동
 */
/**
 * RealRankus All-Services Growth & Pain-Point Analytics Tracker
 * - Works on ALL services (with or without Firebase JS SDK loaded!)
 * - Uses Firebase RTDB SDK when available, or lightweight RTDB REST PATCH fallback
 *   with { ".sv": { "increment": N } } for SDK-less services (realplanner, complex3d, floorplan3d, etc.)
 * - Writes to:
 *   AdminMetrics/daily/{YYYY-MM-DD}/{category}/{key}
 *   AdminMetrics/daily/{YYYY-MM-DD}/service_stats/{serviceKey}/{metric}
 *   AdminMetrics/complex_meta/{complexCode}
 *   AdminMetrics/error_details/{YYYY-MM-DD}/{eventId}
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
    if (typeof fetch !== "function") {
      console.warn("[RRAnalytics] RTDB REST unavailable: fetch is not supported");
      return;
    }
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
        }).then(function (res) {
          if (!res.ok) console.warn("[RRAnalytics] detail update failed:", res.status);
        }).catch(function (err) {
          console.warn("[RRAnalytics] detail update failed:", err && err.message || err);
        });
      } catch (e) {
        console.warn("[RRAnalytics] detail update failed:", e && e.message || e);
      }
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
          firebase.database().ref(setItems[j].path).update(setItems[j].value).catch(function (err) {
            console.warn("[RRAnalytics] detail update failed:", err && (err.code || err.message) || err);
          });
        } catch (e) {
          console.warn("[RRAnalytics] detail update failed:", e && e.message || e);
        }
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
    if (p.indexOf("/complex3d") > -1 || p.indexOf("/f/") === 0) return "complex3d";
    if (p.indexOf("/floorplan3d") > -1 || p.indexOf("/fp/") === 0) return "floorplan3d";
    if (p.indexOf("radarmap") > -1 || p.indexOf("/r/") === 0) return "radarMap";
    if (p.indexOf("/pricecal") > -1) return "aptrank_PriceCal";
    if (p.indexOf("/price") > -1) return "aptrank_PRICE";
    if (p.indexOf("/moneyflow") > -1) return "MoneyFlow";
    if (p.indexOf("/cityclass") > -1 || p.indexOf("/cc/") === 0 || p.indexOf("/m/") === 0 || p.indexOf("/cs/") === 0) return "cityclass";
    if (p.indexOf("/theme") > -1) return "aptrank_THEME";
    if (p.indexOf("/biz") > -1 || p.indexOf("/b/") === 0) return "aptrank_BIZ";
    if (p.indexOf("/newsinfo") > -1) return "aptrank_NEWS";
    if (p.indexOf("/op") > -1) return "aptrank_OP";
    if (p.indexOf("/realreport") > -1) return "realReport";
    if (p.indexOf("/guider") > -1) return "Guider";
    if (p.indexOf("/en/") > -1 || p === "/en") return "en";
    return "aptrank";
  }

  var currentService = detectPageKey();

  // Only retain known browser-generated messages; arbitrary exception text can contain user data.
  // 2026-12-18: [원인] iOS Safari/WebKit 표준 에러 문구와 Firebase 에러 코드가 화이트리스트에서 누락되어 "message omitted"로 생략됨 -> [개선] 개인정보 없는 WebKit 표준 에러 및 Firebase/HTTP 에러 코드 허용 추가
  // 2026-12-19: [원인] setting 속성, 숫자 인덱스(reading '0'), DOMException(Failed to execute), JSON/Syntax 표준 에러가 화이트리스트에서 탈락해 "message omitted"로 집계됨 -> [개선] 개인정보 없는 표준 브라우저/DOM 에러 패턴 확장
  function safeErrorMessage(message) {
    var text = String(message || "").trim().slice(0, 200);
    if (/^(?:(?:Uncaught )?(?:TypeError|ReferenceError|SyntaxError|RangeError|DOMException|Error): )?(?:[A-Za-z_$][\w$]{0,40} is not defined|[A-Za-z_$][\w$.\[\]'"]{0,80} is not a (?:function|constructor|iterable)|Cannot (?:read|set) propert(?:ies|y) (?:of (?:undefined|null) \((?:reading|setting) '[A-Za-z0-9_$-]{1,50}'\)|'[A-Za-z0-9_$-]{1,50}' of (?:undefined|null))|Cannot convert undefined or null to object|Cannot destructure property '[A-Za-z0-9_$]{1,40}' of '(?:undefined|null)' as it is (?:undefined|null)\.?|(?:undefined|null) is not an object \(evaluating '[A-Za-z0-9_$.\[\]()'\"]{1,80}'\)|Can't find variable: [A-Za-z_$][\w$]{0,40}|Maximum call stack size exceeded|Invalid regular expression(?:: [A-Za-z0-9 _()-]{1,80})?|Unexpected (?:end of JSON input|token [^\s]{1,20}(?: in JSON at position \d+)?|identifier)|Failed to execute '[A-Za-z0-9_]{1,40}' on '[A-Za-z0-9_]{1,40}': [A-Za-z0-9 _().,:'-]{1,100}|ResizeObserver loop (?:completed with undelivered notifications|limit exceeded)\.?|Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.?|The operation was aborted\.?|The Internet connection appears to be offline\.?|cancelled|Script error\.?)$/.test(text)) return text;
    if (/^(?:API_ERROR_\d{3}|(?:FIREBASE:)?[a-z0-9_-]{2,24}\/[a-z0-9_-]{2,48}|PERMISSION_DENIED|NETWORK_ERROR|TIMEOUT|AbortError|QuotaExceededError|NotAllowedError|SecurityError|InvalidStateError|NotFoundError|promise_rejection)$/.test(text)) return text;
    return "message omitted";
  }

  function errorLocation(url, line, column) {
    var match = String(url || "").split(/[?#]/)[0].match(/(?:^|\/)([A-Za-z0-9_.-]{1,100}\.(?:js|html))$/i);
    if (!match) return "";
    var result = match[1];
    if (Number(line) > 0) result += ":" + Math.floor(Number(line));
    if (Number(column) > 0) result += ":" + Math.floor(Number(column));
    return result;
  }

  // 2026-12-18: [원인] Safari/WebKit 스택 라인 끝 공백 및 func@url:line:col 포맷 일부 미매칭 -> [개선] 라인 trim 후 Chrome/Safari 공용 파싱
  function safeStack(stack) {
    return String(stack || "").split("\n").slice(0, 21).map(function (line) {
      var trimmed = line.trim();
      var match = trimmed.match(/((?:https?:\/\/|\/)[^\s()]+?):(\d+):(\d+)\)?$/);
      return match ? errorLocation(match[1], match[2], match[3]) : "";
    }).filter(Boolean).slice(0, 10).join("\n");
  }

  function browserVersion() {
    var ua = navigator.userAgent || "";
    var match = ua.match(/(?:Edg|OPR|Chrome|Firefox|Version)\/[\d.]+/);
    return match ? match[0].slice(0, 40) : "unknown";
  }

  function platformName() {
    var ua = navigator.userAgent || "";
    if (/iPhone|iPad|iPod/i.test(ua)) return "iOS";
    if (/Android/i.test(ua)) return "Android";
    if (/Windows/i.test(ua)) return "Windows";
    if (/Macintosh|Mac OS X/i.test(ua)) return "macOS";
    if (/Linux/i.test(ua)) return "Linux";
    return "unknown";
  }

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

      // 2026-12-19: 유입 채널(acq), 신규/재방문·앱 최초실행(visitor), 리텐션(retention), 세션 이탈률(session) 집계
      try {
        var today = getTodayStr();
        // 1) 세션 단위 유입 채널 & 다중 페이지 여부
        var sessPv = Number(sessionStorage.getItem("rr_sess_pv") || "0") + 1;
        sessionStorage.setItem("rr_sess_pv", String(sessPv));
        if (sessPv === 1) {
          enqueueInc("session", "started", 1);
          if (envKey === "app_android") enqueueInc("session", "started_android", 1);
          else if (envKey === "app_ios") enqueueInc("session", "started_ios", 1);

          var acqChannel = "direct";
          var searchStr = (window.location && window.location.search) || "";
          var utmMatch = searchStr.match(/[?&]utm_source=([^&]+)/i);
          var utmSrc = utmMatch ? decodeURIComponent(utmMatch[1]).toLowerCase() : "";
          var refHost = "";
          if (document.referrer) {
            try { refHost = new URL(document.referrer).hostname.toLowerCase(); } catch (e) {}
          }
          var ownHost = (window.location && window.location.hostname || "").toLowerCase();
          var isExternalRef = refHost && refHost !== ownHost && refHost.indexOf("realrankus.com") === -1;

          if (window.__SHARED_COMPARE__ || window.__SHARED_REALPLANNER__ || window.__SHARED_RADAR__ || window.__SHARED_FLY3D__ || window.__SHARED_PRED__ || window.__SHARED_FLOORPLAN__ || window.__SHARED_BIZ__ || window.__SHARED_CITYCLASS__ || window.__SHARED_THEME__ || window.__SHARED_NEWS__ || window.__SHARED_GLI__) {
            acqChannel = "share_link";
          } else if (utmSrc.indexOf("kakao") >= 0 || refHost.indexOf("kakao") >= 0 || envKey === "inapp_kakao") {
            acqChannel = "kakao";
          } else if (utmSrc.indexOf("naver") >= 0 || refHost.indexOf("naver.com") >= 0 || envKey === "inapp_naver") {
            acqChannel = "naver";
          } else if (utmSrc.indexOf("google") >= 0 || refHost.indexOf("google.") >= 0) {
            acqChannel = "google";
          } else if (/insta|thread|facebook|fb|youtube|youtu\.be|tiktok|twitter|x\.com/.test(utmSrc + " " + refHost) || envKey === "inapp_instagram") {
            acqChannel = "social";
          } else if (isExternalRef) {
            acqChannel = "referral";
          } else if (envKey === "app_android" || envKey === "app_ios") {
            acqChannel = "app_direct";
          }
          enqueueInc("acq", acqChannel, 1);
        } else if (sessPv === 2) {
          enqueueInc("session", "multi_page", 1);
        }

        // 2) 일별 신규/재방문, 앱 최초실행(설치 근사), D1/D7/D30 리텐션
        var firstSeen = localStorage.getItem("rr_first_seen");
        var lastSeen = localStorage.getItem("rr_last_seen");
        if (!firstSeen) {
          localStorage.setItem("rr_first_seen", today);
          localStorage.setItem("rr_last_seen", today);
          enqueueInc("visitor", "new", 1);
          if (envKey === "app_android") enqueueInc("visitor", "app_first_android", 1);
          else if (envKey === "app_ios") enqueueInc("visitor", "app_first_ios", 1);
        } else if (lastSeen !== today) {
          localStorage.setItem("rr_last_seen", today);
          enqueueInc("visitor", "returning", 1);
          if (envKey === "app_android") enqueueInc("visitor", "app_ret_android", 1);
          else if (envKey === "app_ios") enqueueInc("visitor", "app_ret_ios", 1);
          var tFirst = Date.parse(firstSeen + "T00:00:00Z");
          var tNow = Date.parse(today + "T00:00:00Z");
          if (isFinite(tFirst) && isFinite(tNow) && tNow > tFirst) {
            var diffDays = Math.round((tNow - tFirst) / 86400000);
            if (diffDays === 1) enqueueInc("retention", "d1", 1);
            if (diffDays === 7) enqueueInc("retention", "d7", 1);
            if (diffDays === 30) enqueueInc("retention", "d30", 1);
            if (diffDays >= 1 && diffDays <= 7) enqueueInc("retention", "w1", 1);
          }
        }
      } catch (e) {}

      // Flush in-app escape event recorded early by share.js
      try {
        var inappStep = sessionStorage.getItem("rr_inapp_event");
        if (inappStep) {
          sessionStorage.removeItem("rr_inapp_event");
          enqueueInc("inapp", "detected", 1);
          enqueueInc("inapp", inappStep, 1);
        }
      } catch (e) {}

      // 2026-12-15: 10대 서비스 단축 공유 링크 유입 자동 기록 (세션당 1회 중복 제거)
      try {
        var sharedType = "";
        var sharedId = "";
        if (window.__SHARED_COMPARE__) { sharedType = "compare"; sharedId = window.__SHARED_COMPARE__.id || "1"; }
        else if (window.__SHARED_REALPLANNER__) { sharedType = "planner"; sharedId = window.__SHARED_REALPLANNER__.id || "1"; }
        else if (window.__SHARED_RADAR__) { sharedType = "radar"; sharedId = window.__SHARED_RADAR__.id || "1"; }
        else if (window.__SHARED_FLY3D__) { sharedType = "fly3d"; sharedId = window.__SHARED_FLY3D__.id || "1"; }
        else if (window.__SHARED_PRED__) { sharedType = "pred"; sharedId = window.__SHARED_PRED__.id || "1"; }
        else if (window.__SHARED_FLOORPLAN__) { sharedType = "floorplan"; sharedId = window.__SHARED_FLOORPLAN__.id || "1"; }
        else if (window.__SHARED_BIZ__) { sharedType = "biz"; sharedId = window.__SHARED_BIZ__.id || "1"; }
        else if (window.__SHARED_CITYCLASS__) {
          sharedType = window.__SHARED_CITYCLASS__.type || (window.__SHARED_CITYCLASS__.mode === "treemap" ? "treemap" : (window.__SHARED_CITYCLASS__.mode === "summary" ? "classsummary" : "cityclass"));
          sharedId = window.__SHARED_CITYCLASS__.id || "1";
        }
        else if (window.__SHARED_GLI__) { sharedType = "gli"; sharedId = window.__SHARED_GLI__.id || "1"; }
        if (sharedType) {
          var svKey = "rr_sv_" + sharedType + "_" + sharedId;
          if (!sessionStorage.getItem(svKey)) {
            sessionStorage.setItem(svKey, "1");
            api.trackShareVisit(sharedType);
          }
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
        if (!sessionStorage.getItem(metaFlag) && name) {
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

    trackShareVisit: function (serviceType) {
      if (isExcluded() || !serviceType) return;
      enqueueInc("share_visits", sanitizeKey(serviceType, 32), 1);
      enqueueInc("funnel", "share_visit", 1);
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

    // API failures must be reported explicitly, e.g. trackError("API", "API_ERROR_500").
    trackError: function (tag, message, details) {
      if (isExcluded()) return;
      details = details || {};
      // 2026-12-27: iOS Firefox 내장 리더(__firefox__) 및 브라우저 확장프로그램(inpage.js 등) 외부 노이즈 제외
      var rawMsg = String(message || "");
      var rawStack = String(details.stack || "");
      var rawSrc = String(details.source || "");
      if (
        rawMsg.indexOf("__firefox__") !== -1 ||
        rawMsg.indexOf("The database connection is closing") !== -1 ||
        rawStack.indexOf("inpage.js") !== -1 ||
        rawSrc.indexOf("inpage.js") !== -1 ||
        rawStack.indexOf("chrome-extension://") !== -1 ||
        rawStack.indexOf("moz-extension://") !== -1 ||
        rawSrc.indexOf("chrome-extension://") !== -1 ||
        rawSrc.indexOf("moz-extension://") !== -1
      ) {
        return;
      }
      if (errorCountInSession >= MAX_ERRORS_PER_SESSION) return;
      errorCountInSession++;
      var svc = sanitizeKey(currentService || "app", 32);
      var safeTag = /^[A-Za-z0-9_-]{1,24}$/.test(tag || "") ? tag : "ERROR";
      var safeMessage = safeErrorMessage(message);
      var resolvedSource = errorLocation(details.source, details.line, details.column) || "unknown";
      var resolvedStack = safeStack(details.stack) || "unavailable";
      if (safeMessage === "message omitted" && resolvedSource === "unknown" && resolvedStack === "unavailable") {
        return;
      }
      var label = svc + "_" + safeTag + ":" + safeMessage.slice(0, 44);
      enqueueInc("errors", sanitizeKey(label, 60), 1);
      enqueueServiceStat(svc, "errors", 1);
      var now = Date.now();
      var errorName = /^(?:Error|TypeError|ReferenceError|SyntaxError|RangeError|URIError|EvalError|AggregateError)$/.test(details.name || "") ? details.name : "Error";
      var record = {
        timestamp: now,
        service: svc,
        tag: safeTag,
        name: errorName,
        message: safeMessage,
        environment: detectEnvKey(),
        browser: browserVersion(),
        platform: platformName(),
        source: resolvedSource,
        stack: resolvedStack,
      };
      queue.push({
        type: "set",
        path: "AdminMetrics/error_details/" + getTodayStr() + "/" + now + "_" + Math.random().toString(36).slice(2, 12),
        value: record,
      });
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
    api.trackError("JS", ev.message, {
      name: ev.error && ev.error.name,
      stack: ev.error && ev.error.stack,
      source: ev.filename,
      line: ev.lineno,
      column: ev.colno,
    });
  });

  // 2026-12-18: [원인] unhandledrejection 시 Firebase code/HTTP status가 유실되어 message omitted·unavailable로 집계됨 -> [개선] code/status 우선 추출 및 안전한 source 보강
  window.addEventListener("unhandledrejection", function (ev) {
    var reason = ev && ev.reason;
    if (reason === undefined || reason === null || reason === "") return;
    var msg = "promise_rejection";
    if (reason && typeof reason === "object") {
      if (typeof reason.code === "string" && /^[a-z0-9_-]{2,24}\/[a-z0-9_-]{2,48}$/i.test(reason.code)) {
        msg = "FIREBASE:" + reason.code.toLowerCase();
      } else if (typeof reason.status === "number" && reason.status >= 400 && reason.status <= 599) {
        msg = "API_ERROR_" + Math.floor(reason.status);
      } else if (reason.message) {
        msg = String(reason.message);
      } else if (reason.name) {
        msg = String(reason.name);
      }
    } else if (reason) {
      msg = String(reason);
    }
    api.trackError("PROMISE", msg, {
      name: reason && reason.name,
      stack: reason && reason.stack,
      source: (reason && reason.fileName) || (window.location && window.location.pathname) || "",
      line: reason && reason.lineNumber,
      column: reason && reason.columnNumber,
    });
  });
})();
