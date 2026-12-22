/*
 * [RealRankus 앱 푸시 알림 설정 & FCM 토큰 동기화 모듈 (2026-12-22)]
 * - 내정보 Offcanvas(#offcanvasProfile)의 #offcanvasMyAlerts 버튼과 연동됩니다.
 * - 전체 방송형(월간 업데이트, 실거래가 업데이트, 공지·이벤트)은 FCM 토픽 구독/해제로 동기화하고,
 *   개인 맞춤형(즐겨찾기, 댓글·답글, 야간 제한)은 Firestore fcm_tokens 컬렉션에 저장합니다.
 */
(function () {
  "use strict";

  var STORAGE_PREFS_KEY = "rr_push_prefs_v1";
  var STORAGE_TOKEN_KEY = "rr_fcm_token_v1";
  var STORAGE_TOPICS_SYNCED_KEY = "rr_fcm_topics_synced_v1";
  var PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.aptrank.app";
  var APP_STORE_URL = "https://apps.apple.com/kr/app/id6448044104";

  var TOPIC_KEYS = ["monthly_update", "price_update", "notice_event"];
  var DEFAULT_STATE = {
    masterEnabled: true,
    prefs: {
      monthly_update: true,
      price_update: true,
      favorite_alert: true,
      comment_alert: true,
      notice_event: false,
      night_quiet: true
    }
  };

  var runtime = {
    token: "",
    platform: "",
    appVersion: "",
    osPermission: "unknown"
  };

  function detectAppPlatform() {
    var ua = (navigator.userAgent || "").toLowerCase();
    if (ua.indexOf("_ios_app") > -1) return "ios";
    if (typeof window !== "undefined" && Boolean(window.Android)) return "android";
    return null;
  }

  function isEnglish() {
    return (location.pathname || "").toLowerCase().indexOf("/en") === 0;
  }

  function loadPrefsState() {
    var cloned = {
      masterEnabled: DEFAULT_STATE.masterEnabled,
      prefs: Object.assign({}, DEFAULT_STATE.prefs)
    };
    try {
      var raw = localStorage.getItem(STORAGE_PREFS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          if (typeof parsed.masterEnabled === "boolean") cloned.masterEnabled = parsed.masterEnabled;
          if (parsed.prefs && typeof parsed.prefs === "object") {
            Object.keys(DEFAULT_STATE.prefs).forEach(function (k) {
              if (typeof parsed.prefs[k] === "boolean") cloned.prefs[k] = parsed.prefs[k];
            });
          }
        }
      }
    } catch (_) {}
    return cloned;
  }

  function savePrefsState(st) {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(st));
    } catch (_) {}
  }

  function getCurrentUid() {
    try {
      if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) {
        return String(firebase.auth().currentUser.uid || "").trim() || null;
      }
    } catch (_) {}
    return null;
  }

  // 경량 해시(Firestore 문서 ID용 — 긴 FCM 토큰 문자열 안전 변환)
  function hashToken(token) {
    var h1 = 0xdeadbeef ^ token.length;
    var h2 = 0x41c6ce57 ^ token.length;
    for (var i = 0; i < token.length; i++) {
      var ch = token.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return "tok_" + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + "_" + token.slice(0, 12).replace(/[^a-zA-Z0-9]/g, "");
  }

  function applyTopicsToNative(st) {
    if (!window.Android) return;
    var canSub = typeof window.Android.subscribeTopic === "function";
    var canUnsub = typeof window.Android.unsubscribeTopic === "function";
    if (!canSub || !canUnsub) return;

    TOPIC_KEYS.forEach(function (topic) {
      var shouldSubscribe = Boolean(st.masterEnabled && st.prefs[topic]);
      try {
        if (shouldSubscribe) {
          window.Android.subscribeTopic(topic);
        } else {
          window.Android.unsubscribeTopic(topic);
        }
      } catch (_) {}
    });
  }

  function syncFirestore(st) {
    var token = runtime.token;
    if (!token) {
      try { token = localStorage.getItem(STORAGE_TOKEN_KEY) || ""; } catch (_) {}
    }
    if (!token) return Promise.resolve(false);
    if (typeof firebase === "undefined" || !firebase.firestore) return Promise.resolve(false);

    var state = st || loadPrefsState();
    var docId = hashToken(token);
    var payload = {
      token: token,
      uid: getCurrentUid(),
      platform: runtime.platform || detectAppPlatform() || "unknown",
      appVersion: runtime.appVersion || "",
      osPermission: runtime.osPermission || "unknown",
      masterEnabled: Boolean(state.masterEnabled),
      prefs: Object.assign({}, state.prefs),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      lastSeenAt: firebase.firestore.FieldValue.serverTimestamp()
    };

    try {
      return firebase.firestore().collection("fcm_tokens").doc(docId).set(payload, { merge: true })
        .then(function () { return true; })
        .catch(function (err) {
          console.warn("[PushSettings] Firestore sync failed:", err);
          return false;
        });
    } catch (_) {
      return Promise.resolve(false);
    }
  }

  function updateOffcanvasBadge() {
    var badge = document.getElementById("offcanvasMyAlertsBadge");
    if (!badge) {
      var btn = document.getElementById("offcanvasMyAlerts");
      badge = btn ? btn.querySelector(".optMenuBadge") : null;
    }
    if (!badge) return;
    var en = isEnglish();
    var platform = detectAppPlatform();
    if (!platform) {
      badge.textContent = en ? "App" : "앱 전용";
      badge.classList.remove("is-has-items");
      return;
    }
    var st = loadPrefsState();
    var isOn = st.masterEnabled && runtime.osPermission !== "denied";
    badge.textContent = isOn ? "ON" : "OFF";
    badge.classList.toggle("is-has-items", isOn);
  }

  // 네이티브 → 웹 전역 콜백 등록
  window.__onNativeFcmToken = function (token, platform, appVersion) {
    if (!token) return;
    runtime.token = String(token);
    runtime.platform = String(platform || detectAppPlatform() || "");
    runtime.appVersion = String(appVersion || "");
    try { localStorage.setItem(STORAGE_TOKEN_KEY, runtime.token); } catch (_) {}

    var st = loadPrefsState();
    // 최초 1회(또는 토큰 갱신 시) 토픽 구독 상태 동기화
    try {
      var syncedToken = localStorage.getItem(STORAGE_TOPICS_SYNCED_KEY);
      if (syncedToken !== runtime.token) {
        applyTopicsToNative(st);
        localStorage.setItem(STORAGE_TOPICS_SYNCED_KEY, runtime.token);
      }
    } catch (_) {}

    syncFirestore(st);
    updateOffcanvasBadge();
  };

  window.__onNativePushPermission = function (status) {
    runtime.osPermission = String(status || "unknown");
    updateOffcanvasBadge();
    var banner = document.getElementById("rrNotiOsBanner");
    if (banner) {
      banner.style.display = runtime.osPermission === "denied" ? "flex" : "none";
    }
    syncFirestore();
  };

  window.__onNativeAppInfo = function (info) {
    if (!info || typeof info !== "object") return;
    if (info.platform) runtime.platform = String(info.platform);
    if (info.versionName) runtime.appVersion = String(info.versionName);
  };

  window.__onNativeTopicResult = function () {
    // 필요 시 디버그 로깅용 훅
  };

  function requestNativeSync() {
    if (!detectAppPlatform() || !window.Android) return;
    try {
      if (typeof window.Android.getPushPermissionStatus === "function") {
        window.Android.getPushPermissionStatus();
      }
      if (typeof window.Android.requestFcmToken === "function") {
        window.Android.requestFcmToken();
      }
      if (typeof window.Android.getAppVersion === "function") {
        window.Android.getAppVersion();
      }
    } catch (_) {}
  }

  var isNotiModalClosing = false;

  function closeModal(backdrop, fromPopState) {
    var target = backdrop || document.getElementById("rrNotiBackdrop");
    if (!target || isNotiModalClosing) return;
    isNotiModalClosing = true;
    target.classList.remove("is-open");

    if (!fromPopState && window.history && window.history.state && window.history.state.rrNotiModalOpen) {
      try { window.history.back(); } catch (_) {}
    }

    setTimeout(function () {
      if (target.parentNode) target.parentNode.removeChild(target);
      isNotiModalClosing = false;
    }, 190);
  }

  function openModal() {
    if (document.getElementById("rrNotiBackdrop")) return;
    isNotiModalClosing = false;

    var en = isEnglish();
    var platform = detectAppPlatform();
    var st = loadPrefsState();

    // 모달이 완전히 열린 뒤 네이티브 권한 동기화 (오픈 애니메이션 중 레이아웃 점프/깜빡임 방지)
    if (platform) {
      setTimeout(requestNativeSync, 260);
    }

    var backdrop = document.createElement("div");
    backdrop.id = "rrNotiBackdrop";
    backdrop.className = "rr-noti-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");

    if (!platform) {
      backdrop.innerHTML = [
        "<div class='rr-noti-modal'>",
        "  <div class='rr-noti-header'>",
        "    <h3 class='rr-noti-title'><i class='fa-regular fa-bell'></i><span>" + (en ? "Alert Settings" : "알람 설정") + "</span></h3>",
        "    <button type='button' class='rr-noti-close' aria-label='Close'>&times;</button>",
        "  </div>",
        "  <div class='rr-noti-body'>",
        "    <div class='rr-noti-web-box'>",
        "      <div class='rr-noti-web-icon'><i class='fa-solid fa-mobile-screen-button'></i></div>",
        "      <h4 class='rr-noti-web-title'>" + (en ? "Available in the Realrankus App" : "리얼랭커스 앱에서 알림을 받을 수 있어요") + "</h4>",
        "      <p class='rr-noti-web-desc'>" + (en
          ? "Install the Android or iOS app to receive monthly updates, real-time transaction alerts, favorites, and comment notifications."
          : "월간 랭킹 업데이트, 실거래가 변동, 즐겨찾기 단지, 댓글 알림을 앱 푸시로 가장 빠르게 받아보세요.") + "</p>",
        "      <div class='rr-noti-store-btns'>",
        "        <a class='rr-noti-store-btn' href='" + PLAY_STORE_URL + "' target='_blank' rel='noopener'><i class='fa-brands fa-google-play'></i><span>Google Play</span></a>",
        "        <a class='rr-noti-store-btn' href='" + APP_STORE_URL + "' target='_blank' rel='noopener'><i class='fa-brands fa-apple'></i><span>App Store</span></a>",
        "      </div>",
        "    </div>",
        "  </div>",
        "</div>"
      ].join("");
    } else {
      var makeRow = function (key, title, desc, checked, disabled) {
        return [
          "<div class='rr-noti-row" + (disabled ? " is-disabled" : "") + "' data-row-key='" + key + "'>",
          "  <div class='rr-noti-info'>",
          "    <div class='rr-noti-name'>" + title + "</div>",
          "    <div class='rr-noti-desc'>" + desc + "</div>",
          "  </div>",
          "  <label class='rr-noti-switch'>",
          "    <input type='checkbox' data-pref-key='" + key + "'" + (checked ? " checked" : "") + ">",
          "    <span class='rr-noti-slider'></span>",
          "  </label>",
          "</div>"
        ].join("");
      };

      var subDisabled = !st.masterEnabled;
      backdrop.innerHTML = [
        "<div class='rr-noti-modal'>",
        "  <div class='rr-noti-header'>",
        "    <h3 class='rr-noti-title'><i class='fa-regular fa-bell'></i><span>" + (en ? "Alert Settings" : "알람 설정") + "</span></h3>",
        "    <button type='button' class='rr-noti-close' aria-label='Close'>&times;</button>",
        "  </div>",
        "  <div class='rr-noti-body'>",
        "    <div id='rrNotiOsBanner' class='rr-noti-os-banner' style='display:" + (runtime.osPermission === "denied" ? "flex" : "none") + "'>",
        "      <div class='rr-noti-os-text'>" + (en ? "Device notifications are turned off. Enable them in Settings to receive alerts." : "기기 알림 권한이 꺼져 있습니다. 설정에서 알림을 켜야 푸시를 받을 수 있어요.") + "</div>",
        "      <button type='button' id='rrNotiOpenSettingsBtn' class='rr-noti-os-btn'>" + (en ? "Settings" : "설정 열기") + "</button>",
        "    </div>",
        "    <div class='rr-noti-group rr-noti-group--master'>",
        makeRow("masterEnabled", en ? "All Push Alerts" : "전체 알림 받기", en ? "Turn all Realrankus app notifications on or off" : "리얼랭커스 앱의 모든 푸시 알림을 켜거나 끕니다", st.masterEnabled, false),
        "    </div>",
        "    <div class='rr-noti-group'>",
        "      <div class='rr-noti-group-label'>" + (en ? "DATA & SERVICE UPDATES" : "데이터 및 서비스 소식") + "</div>",
        makeRow("monthly_update", en ? "Monthly Data Updates" : "월간 업데이트 알림", en ? "Monthly apartment ranking & location index updates" : "매월 아파트 랭킹 및 입지 데이터 정기 업데이트 소식", st.prefs.monthly_update, subDisabled),
        makeRow("price_update", en ? "Transaction Price Updates" : "실거래가 업데이트 알림", en ? "Major new highs and real transaction price updates" : "주요 신고가 및 실거래가 업데이트 소식", st.prefs.price_update, subDisabled),
        makeRow("notice_event", en ? "Notices & New Features" : "공지 및 신규 기능 알림", en ? "New feature launches, guides, and events (optional)" : "신규 기능 오픈, 이벤트 및 혜택 안내 (선택)", st.prefs.notice_event, subDisabled),
        "    </div>",
        "    <div class='rr-noti-group'>",
        "      <div class='rr-noti-group-label'>" + (en ? "MY ACTIVITY" : "내 활동 알림") + "</div>",
        makeRow("favorite_alert", en ? "Favorite Complex Alerts" : "즐겨찾기 단지 알림", en ? "Price and transaction changes for saved complexes" : "즐겨찾기한 단지의 시세·실거래가 변동 알림", st.prefs.favorite_alert, subDisabled),
        makeRow("comment_alert", en ? "Comment & Reply Alerts" : "댓글·답글 알림", en ? "New replies on your Rankers Talk posts and comments" : "내가 작성한 랭커스톡 글/댓글의 새 답글 알림", st.prefs.comment_alert, subDisabled),
        "    </div>",
        "    <div class='rr-noti-group'>",
        "      <div class='rr-noti-group-label'>" + (en ? "QUIET HOURS" : "방해 금지") + "</div>",
        makeRow("night_quiet", en ? "Night Quiet Mode (21:00–08:00)" : "야간 알림 제한 (21시~08시)", en ? "Mute non-urgent push notifications overnight" : "밤 9시부터 다음날 오전 8시까지 알림 발송을 제한합니다", st.prefs.night_quiet, subDisabled),
        "    </div>",
        "    <div class='rr-noti-foot'>" + (en ? "Settings are saved automatically." : "변경한 알림 설정은 즉시 자동 저장됩니다.") + "</div>",
        "  </div>",
        "</div>"
      ].join("");

      var openSettingsBtn = backdrop.querySelector("#rrNotiOpenSettingsBtn");
      if (openSettingsBtn) {
        openSettingsBtn.onclick = function () {
          if (window.Android && typeof window.Android.openNotificationSettings === "function") {
            window.Android.openNotificationSettings();
          }
        };
      }

      var inputs = backdrop.querySelectorAll("input[data-pref-key]");
      inputs.forEach(function (inp) {
        inp.addEventListener("change", function () {
          var key = inp.getAttribute("data-pref-key");
          var cur = loadPrefsState();
          if (key === "masterEnabled") {
            cur.masterEnabled = inp.checked;
            backdrop.querySelectorAll(".rr-noti-row[data-row-key]").forEach(function (row) {
              if (row.getAttribute("data-row-key") !== "masterEnabled") {
                row.classList.toggle("is-disabled", !cur.masterEnabled);
              }
            });
          } else {
            cur.prefs[key] = inp.checked;
          }
          savePrefsState(cur);
          applyTopicsToNative(cur);
          syncFirestore(cur);
          updateOffcanvasBadge();
        });
      });
    }

    var closeBtn = backdrop.querySelector(".rr-noti-close");
    if (closeBtn) closeBtn.onclick = function () { closeModal(backdrop, false); };
    backdrop.addEventListener("click", function (ev) {
      if (ev.target === backdrop) closeModal(backdrop, false);
    });

    if (window.history && typeof window.history.pushState === "function") {
      try {
        window.history.pushState({ rrNotiModalOpen: true }, "", "");
      } catch (_) {}
    }

    document.body.appendChild(backdrop);
    void backdrop.offsetHeight;
    backdrop.classList.add("is-open");
  }

  window.addEventListener("popstate", function () {
    var openEl = document.getElementById("rrNotiBackdrop");
    if (openEl) {
      closeModal(openEl, true);
    }
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") {
      var openEl = document.getElementById("rrNotiBackdrop");
      if (openEl) closeModal(openEl, false);
    }
  });

  function bindAuthAndOffcanvas() {
    // 로그인 상태 변경 시 Firestore 토큰 문서에 uid 자동 매핑
    if (typeof firebase !== "undefined" && firebase.auth) {
      try {
        firebase.auth().onAuthStateChanged(function () {
          if (detectAppPlatform()) {
            syncFirestore();
          }
        });
      } catch (_) {}
    }

    var profileEl = document.getElementById("offcanvasProfile");
    if (profileEl) {
      profileEl.addEventListener("show.bs.offcanvas", function () {
        updateOffcanvasBadge();
        if (detectAppPlatform()) requestNativeSync();
      });
    }

    requestNativeSync();
    updateOffcanvasBadge();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindAuthAndOffcanvas);
  } else {
    bindAuthAndOffcanvas();
  }

  window.openAppNotificationSettingsModal = openModal;
  window.RealrankusNotificationSettings = {
    open: openModal,
    getPrefs: loadPrefsState,
    updateBadge: updateOffcanvasBadge,
    syncNow: function () { return syncFirestore(loadPrefsState()); }
  };
})();
