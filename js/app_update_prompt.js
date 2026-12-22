/*
 * [RealRankus 앱 버전 체크 & 업데이트 안내 팝업 모듈 (2026-12-22)]
 * - Firestore `app_config/version` 설정을 읽어 현재 앱 버전과 비교합니다.
 * - 구버전 앱(window.Android.getAppVersion 미존재)과 신버전 앱(getAppVersion 존재) 모두 지원합니다.
 * - 선택 업데이트(forceUpdate: false)는 3일 쿨다운 적용, 강제 업데이트(forceUpdate: true)는 닫기 불가.
 */
(function () {
  "use strict";

  var DISMISS_KEY = "rr_app_update_dismissed_v1";
  var DISMISS_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000; // 3일
  var PLAY_STORE_MARKET = "market://details?id=com.aptrank.app";
  var PLAY_STORE_WEB = "https://play.google.com/store/apps/details?id=com.aptrank.app";
  var APP_STORE_URL = "https://apps.apple.com/kr/app/id6448044104";

  var cachedAppInfo = null;
  var hasChecked = false;

  function detectAppPlatform() {
    var ua = (navigator.userAgent || "").toLowerCase();
    if (ua.indexOf("_ios_app") > -1) return "ios";
    if (typeof window !== "undefined" && Boolean(window.Android)) return "android";
    return null;
  }

  function isEnglish() {
    return (location.pathname || "").toLowerCase().indexOf("/en") === 0;
  }

  // Semver 스타일 문자열 비교 (a < b 이면 -1, 같으면 0, a > b 이면 1)
  function compareVersions(a, b) {
    var pa = String(a || "0").split(".").map(function (n) { return parseInt(n, 10) || 0; });
    var pb = String(b || "0").split(".").map(function (n) { return parseInt(n, 10) || 0; });
    var len = Math.max(pa.length, pb.length);
    for (var i = 0; i < len; i++) {
      var na = pa[i] || 0;
      var nb = pb[i] || 0;
      if (na < nb) return -1;
      if (na > nb) return 1;
    }
    return 0;
  }

  function getCurrentVersionSync() {
    if (cachedAppInfo && cachedAppInfo.versionName) return cachedAppInfo.versionName;
    try {
      if (window.Android && typeof window.Android.getAppVersion === "function") {
        var raw = window.Android.getAppVersion();
        if (typeof raw === "string" && raw.trim().indexOf("{") === 0) {
          var parsed = JSON.parse(raw);
          if (parsed && parsed.versionName) {
            cachedAppInfo = parsed;
            return String(parsed.versionName);
          }
        }
      }
    } catch (_) {}
    return null;
  }

  function isLegacyAppWithoutVersionBridge() {
    var platform = detectAppPlatform();
    if (!platform) return false;
    return !(window.Android && typeof window.Android.getAppVersion === "function");
  }

  function isDismissedRecently(latestVersion) {
    try {
      var raw = localStorage.getItem(DISMISS_KEY);
      if (!raw) return false;
      var data = JSON.parse(raw);
      if (!data || data.version !== latestVersion) return false;
      return Date.now() - (Number(data.at) || 0) < DISMISS_COOLDOWN_MS;
    } catch (_) {
      return false;
    }
  }

  function markDismissed(latestVersion) {
    try {
      localStorage.setItem(DISMISS_KEY, JSON.stringify({ version: latestVersion, at: Date.now() }));
    } catch (_) {}
  }

  function openStore(platform) {
    if (platform === "ios") {
      window.location.href = APP_STORE_URL;
      return;
    }
    try {
      window.location.href = PLAY_STORE_MARKET;
    } catch (_) {
      window.open(PLAY_STORE_WEB, "_blank");
    }
  }

  var isUpdateClosing = false;

  function closeModal(backdrop, fromPopState) {
    var target = backdrop || document.getElementById("rrUpdateBackdrop");
    if (!target || isUpdateClosing) return;
    isUpdateClosing = true;
    target.classList.remove("is-open");
    if (!fromPopState && window.history && window.history.state && window.history.state.rrUpdateModalOpen) {
      try { window.history.back(); } catch (_) {}
    }
    setTimeout(function () {
      if (target.parentNode) target.parentNode.removeChild(target);
      isUpdateClosing = false;
    }, 280);
  }

  function showUpdateModal(options) {
    if (document.getElementById("rrUpdateBackdrop")) return;

    var platform = options.platform || "android";
    var latestVersion = String(options.latestVersion || "");
    var currentVersion = options.currentVersion ? String(options.currentVersion) : "";
    var forceUpdate = Boolean(options.forceUpdate);
    var en = isEnglish();

    var defaultMsg = en
      ? "Update to the latest version for a smoother and better experience."
      : "최신 버전으로 업데이트하고 더 편리하게 이용해 보세요.";
    var message = String(options.message || "").trim() || defaultMsg;

    var storeLabel = platform === "ios"
      ? (en ? "Update on App Store" : "App Store에서 업데이트")
      : (en ? "Update on Google Play" : "Google Play에서 업데이트");
    var storeIcon = platform === "ios" ? "fa-brands fa-apple" : "fa-brands fa-google-play";
    var platformBadge = platform === "ios" ? "iOS 새 버전 출시" : "Android 새 버전 출시";

    var backdrop = document.createElement("div");
    backdrop.id = "rrUpdateBackdrop";
    backdrop.className = "rr-update-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");

    backdrop.innerHTML = [
      "<div class='rr-update-card'>",
      "  <div class='rr-update-badge'>" + (en ? "New Version Available" : platformBadge) + "</div>",
      "  <div class='rr-update-icon'><i class='fa-solid fa-rocket'></i></div>",
      "  <h3 class='rr-update-title'>" + (en ? "Update Realrankus" : "리얼랭커스 업데이트 안내") + "</h3>",
      "  <p class='rr-update-desc'></p>",
      "  <div class='rr-update-actions'>",
      "    <button type='button' class='rr-update-btn rr-update-btn--primary' data-action='update'>",
      "      <i class='" + storeIcon + "'></i><span>" + storeLabel + "</span>",
      "    </button>",
      (!forceUpdate
        ? "    <button type='button' class='rr-update-btn rr-update-btn--ghost' data-action='later'>" + (en ? "Remind Me Later" : "나중에 하기") + "</button>"
        : ""),
      "  </div>",
      "</div>"
    ].join("");

    backdrop.querySelector(".rr-update-desc").textContent = message;

    backdrop.querySelector("[data-action='update']").onclick = function () {
      if (options.isPreview) {
        closeModal(backdrop);
        return;
      }
      openStore(platform);
    };

    var laterBtn = backdrop.querySelector("[data-action='later']");
    if (laterBtn) {
      laterBtn.onclick = function () {
        if (!options.isPreview && latestVersion) {
          markDismissed(latestVersion);
        }
        closeModal(backdrop);
      };
    }

    if (!forceUpdate) {
      backdrop.dataset.forceUpdate = "0";
      backdrop.dataset.latestVersion = latestVersion;
      if (window.history && typeof window.history.pushState === "function") {
        try { window.history.pushState({ rrUpdateModalOpen: true }, "", ""); } catch (_) {}
      }
      backdrop.addEventListener("click", function (ev) {
        if (ev.target === backdrop) {
          if (!options.isPreview && latestVersion) markDismissed(latestVersion);
          closeModal(backdrop, false);
        }
      });
    } else {
      backdrop.dataset.forceUpdate = "1";
    }

    document.body.appendChild(backdrop);
    void backdrop.offsetHeight;
    backdrop.classList.add("is-open");
  }

  window.addEventListener("popstate", function () {
    var openEl = document.getElementById("rrUpdateBackdrop");
    if (openEl && openEl.dataset.forceUpdate !== "1") {
      if (openEl.dataset.latestVersion) markDismissed(openEl.dataset.latestVersion);
      closeModal(openEl, true);
    }
  });

  function evaluateVersionConfig(cfg) {
    var platform = detectAppPlatform();
    if (!platform || !cfg) return;
    var pCfg = cfg[platform];
    if (!pCfg || !pCfg.enabled) return;

    var latestVersion = String(pCfg.latestVersion || "").trim();
    if (!latestVersion) return;

    var forceUpdate = Boolean(pCfg.forceUpdate);
    var isLegacy = isLegacyAppWithoutVersionBridge();
    var currentVersion = isLegacy ? null : getCurrentVersionSync();

    // iOS 신버전은 비동기 콜백으로 버전이 올 수 있으므로, 아직 못 받았으면 스킵(콜백 수신 시 재평가)
    if (!isLegacy && !currentVersion) return;

    var needsUpdate = isLegacy || compareVersions(currentVersion, latestVersion) < 0;
    if (!needsUpdate) return;

    if (!forceUpdate && isDismissedRecently(latestVersion)) return;

    showUpdateModal({
      platform: platform,
      latestVersion: latestVersion,
      currentVersion: currentVersion || "",
      forceUpdate: forceUpdate,
      message: pCfg.message || ""
    });
  }

  function checkAppUpdate() {
    var platform = detectAppPlatform();
    if (!platform || hasChecked) return;
    if (typeof firebase === "undefined" || !firebase.firestore) return;
    hasChecked = true;

    firebase.firestore().collection("app_config").doc("version").get()
      .then(function (doc) {
        if (!doc.exists) return;
        var cfg = doc.data();
        window.__RR_APP_VERSION_CFG__ = cfg;
        evaluateVersionConfig(cfg);
      })
      .catch(function (err) {
        console.warn("[AppUpdatePrompt] version config load failed:", err);
      });
  }

  // 기존 __onNativeAppInfo 콜백과 체이닝
  var prevOnNativeAppInfo = window.__onNativeAppInfo;
  window.__onNativeAppInfo = function (info) {
    if (typeof prevOnNativeAppInfo === "function") {
      try { prevOnNativeAppInfo(info); } catch (_) {}
    }
    if (info && typeof info === "object" && info.versionName) {
      cachedAppInfo = info;
      if (window.__RR_APP_VERSION_CFG__) {
        evaluateVersionConfig(window.__RR_APP_VERSION_CFG__);
      }
    }
  };

  function boot() {
    if (!detectAppPlatform()) return;
    // 페이지 초기 렌더링 완료 후 자연스럽게 체크
    setTimeout(checkAppUpdate, 1600);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  window.RealrankusUpdatePrompt = {
    checkNow: function () { hasChecked = false; checkAppUpdate(); },
    preview: function (platform, opts) {
      var p = platform === "ios" ? "ios" : "android";
      var o = opts || {};
      showUpdateModal({
        platform: p,
        latestVersion: o.latestVersion || (p === "ios" ? "3.0.1" : "1.42"),
        currentVersion: o.currentVersion !== undefined ? o.currentVersion : (p === "ios" ? "3.0.0" : "1.41"),
        forceUpdate: Boolean(o.forceUpdate),
        message: o.message || "최신 버전으로 업데이트하고 더 편리하게 이용해 보세요.",
        isPreview: true
      });
    },
    resetDismiss: function () {
      try { localStorage.removeItem(DISMISS_KEY); } catch (_) {}
    }
  };
})();
