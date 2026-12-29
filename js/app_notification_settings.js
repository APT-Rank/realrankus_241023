/*
 * [RealRankus 앱 푸시 알림 설정 & FCM 토큰 동기화 모듈 (2026-12-28 고도화)]
 * - 전 서비스 내정보 Offcanvas(#offcanvasProfile)의 #offcanvasMyAlerts 버튼과 연동됩니다.
 * - 세부 알림(실거래, 신고가/신저가, 랭커스톡 답글, 관심단지 랭커스톡, Price 지정 지역 직행, 야간 제한)을 지원합니다.
 * - UI 원칙: 중간점 미사용, 글자 앞 불필요한 아이콘 지양, ? 상세 설명 툴팁 적용, 웹/모바일 각각 최적화
 */
(function () {
  "use strict";

  var STORAGE_PREFS_KEY = "rr_push_prefs_v1";
  var STORAGE_TOKEN_KEY = "rr_fcm_token_v1";
  var STORAGE_TOPICS_SYNCED_KEY = "rr_fcm_topics_synced_v1";
  var STORAGE_PRICE_LANDING = "rr_price_push_landing_v1";
  var PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.aptrank.app";
  var APP_STORE_URL = "https://apps.apple.com/kr/app/id6448044104";

  var TOPIC_KEYS = ["monthly_update", "price_update", "notice_event"];
  var DEFAULT_STATE = {
    masterEnabled: true,
    prefs: {
      monthly_update: true,
      price_update: true,
      favorite_alert: true,
      favorite_deal_record_only: false,
      comment_alert: true,
      favorite_talk_alert: true,
      notice_event: false,
      night_quiet: true
    }
  };

  var SIDO_LIST = [
    ["Seoul", "서울시", "1100000000_Seoul"],
    ["Gyeonggi", "경기도", "4100000000_Gyeonggi"],
    ["Incheon", "인천시", "2800000000_Incheon"],
    ["Busan", "부산시", "2600000000_Busan"],
    ["Daegu", "대구시", "2700000000_Daegu"],
    ["Daejeon", "대전시", "3000000000_Daejeon"],
    ["Ulsan", "울산시", "3100000000_Ulsan"],
    ["Sejong", "세종시", "3600000000_Sejong"],
    ["Gangwondo", "강원도", "5100000000_Gangwondo"],
    ["Chungcheongbukdo", "충청북도", "4300000000_Chungcheongbukdo"],
    ["Chungcheongnamdo", "충청남도", "4400000000_Chungcheongnamdo"],
    ["Jeollabukdo", "전북도", "5200000000_Jeollabukdo"],
    ["Jeonamgwangju", "전남광주시", "4600000000_Jeollanamdo"],
    ["Gyeongsangbukdo", "경상북도", "4700000000_Gyeongsangbukdo"],
    ["Gyeongsangnamdo", "경상남도", "4800000000_Gyeongsangnamdo"],
    ["Jejudo", "제주도", "5000000000_Jejudo"]
  ];

  var runtime = {
    token: "",
    platform: "",
    appVersion: "",
    osPermission: "unknown"
  };

  var pendingSyncState = null;
  var firebaseReadyTimer = null;
  var firebaseReadyAttempts = 0;
  var authStateBound = false;

  function isFirebaseReady() {
    try {
      return (
        typeof firebase !== "undefined" &&
        Array.isArray(firebase.apps) &&
        firebase.apps.length > 0 &&
        typeof firebase.firestore === "function"
      );
    } catch (_) {
      return false;
    }
  }

  function ensureAuthBoundAndFlush() {
    if (!isFirebaseReady()) return false;
    if (!authStateBound && typeof firebase.auth === "function") {
      try {
        authStateBound = true;
        firebase.auth().onAuthStateChanged(function () {
          if (detectAppPlatform()) syncFirestore();
        });
      } catch (_) {
        authStateBound = false;
      }
    }
    if (pendingSyncState) {
      var stToFlush = pendingSyncState;
      pendingSyncState = null;
      syncFirestore(stToFlush);
    } else if (detectAppPlatform() && (runtime.token || (function () { try { return !!localStorage.getItem(STORAGE_TOKEN_KEY); } catch (_) { return false; } })())) {
      syncFirestore();
    }
    return true;
  }

  function scheduleFirebaseReadyCheck() {
    if (ensureAuthBoundAndFlush()) return;
    if (firebaseReadyTimer) return;
    firebaseReadyAttempts = 0;
    firebaseReadyTimer = setInterval(function () {
      firebaseReadyAttempts += 1;
      if (ensureAuthBoundAndFlush() || firebaseReadyAttempts >= 60) {
        clearInterval(firebaseReadyTimer);
        firebaseReadyTimer = null;
      }
    }, 300);
  }

  function detectAppPlatform() {
    var ua = (navigator.userAgent || "").toLowerCase();
    if (ua.indexOf("_ios_app") > -1) return "ios";
    if (typeof window !== "undefined" && Boolean(window.Android)) return "android";
    return null;
  }

  function isEnglish() {
    return (location.pathname || "").toLowerCase().indexOf("/en") === 0;
  }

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
    return "<button type='button' class='rr-help-tip-btn' aria-label='도움말' title='" + escapeHtml(body) + "'>?</button>";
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

  function loadPricePushLanding() {
    if (window.RealrankusPrefs && typeof window.RealrankusPrefs.get === "function") {
      var p = window.RealrankusPrefs.get();
      if (p && p.pricePushLanding) return Object.assign({}, p.pricePushLanding);
    }
    try {
      var raw = localStorage.getItem(STORAGE_PRICE_LANDING);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { enabled: false, level: "", preg: "", psub: "", label: "" };
  }

  function savePricePushLanding(nextLanding) {
    var clean = {
      enabled: Boolean(nextLanding && nextLanding.enabled),
      level: String((nextLanding && nextLanding.level) || ""),
      preg: String((nextLanding && nextLanding.preg) || ""),
      psub: String((nextLanding && nextLanding.psub) || ""),
      label: String((nextLanding && nextLanding.label) || "")
    };
    try {
      localStorage.setItem(STORAGE_PRICE_LANDING, JSON.stringify(clean));
    } catch (_) {}
    if (window.RealrankusPrefs && typeof window.RealrankusPrefs.update === "function") {
      window.RealrankusPrefs.update({ pricePushLanding: clean });
    }
    return clean;
  }

  function getSavedPriceFavs() {
    var list = [];
    if (window.RealrankusPrefs && typeof window.RealrankusPrefs.get === "function") {
      var p = window.RealrankusPrefs.get();
      if (p && Array.isArray(p.priceFav) && p.priceFav.length > 0) list = p.priceFav;
    }
    if (list.length === 0) {
      try {
        var raw = JSON.parse(localStorage.getItem("priceFav") || "[]");
        if (Array.isArray(raw)) list = raw;
      } catch (_) {}
    }
    return list;
  }

  var notiMenuBoxPromise = null;
  function ensureNotiMenuBoxLoaded() {
    if (Array.isArray(window.inSeoul) && Array.isArray(window.regions)) return Promise.resolve(true);
    if (notiMenuBoxPromise) return notiMenuBoxPromise;
    notiMenuBoxPromise = new Promise(function (resolve) {
      var s = document.createElement("script");
      s.src = "/js/menu_select_box.js?ver=1.32";
      s.onload = function () { resolve(true); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
    return notiMenuBoxPromise;
  }

  function getGunguListForSido(sidoKey) {
    var map = {
      Seoul: typeof window.inSeoul !== "undefined" ? window.inSeoul : null,
      Gyeonggi: typeof window.inGyeonggi !== "undefined" ? window.inGyeonggi : null,
      Incheon: typeof window.inIncheon !== "undefined" ? window.inIncheon : null,
      Busan: typeof window.inBusan !== "undefined" ? window.inBusan : null,
      Daegu: typeof window.inDaegu !== "undefined" ? window.inDaegu : null,
      Daejeon: typeof window.inDaejeon !== "undefined" ? window.inDaejeon : null,
      Ulsan: typeof window.inUlsan !== "undefined" ? window.inUlsan : null,
      Sejong: typeof window.inSejong !== "undefined" ? window.inSejong : null,
      Gangwondo: typeof window.inNewGangwondo !== "undefined" ? window.inNewGangwondo : (typeof window.inGangwondo !== "undefined" ? window.inGangwondo : null),
      Gangwon: typeof window.inNewGangwondo !== "undefined" ? window.inNewGangwondo : (typeof window.inGangwondo !== "undefined" ? window.inGangwondo : null),
      Chungcheongbukdo: typeof window.inChungcheongbukdo !== "undefined" ? window.inChungcheongbukdo : null,
      Chungbuk: typeof window.inChungcheongbukdo !== "undefined" ? window.inChungcheongbukdo : null,
      Chungcheongnamdo: typeof window.inChungcheongnamdo !== "undefined" ? window.inChungcheongnamdo : null,
      Chungnam: typeof window.inChungcheongnamdo !== "undefined" ? window.inChungcheongnamdo : null,
      Jeollabukdo: typeof window.inNewJeollabukdo !== "undefined" ? window.inNewJeollabukdo : (typeof window.inJeollabukdo !== "undefined" ? window.inJeollabukdo : null),
      Jeonbuk: typeof window.inNewJeollabukdo !== "undefined" ? window.inNewJeollabukdo : (typeof window.inJeollabukdo !== "undefined" ? window.inJeollabukdo : null),
      Jeonamgwangju: typeof window.inJeollanamdo !== "undefined" ? window.inJeollanamdo : null,
      Gwangju: typeof window.inJeollanamdo !== "undefined" ? window.inJeollanamdo : null,
      Jeonnam: typeof window.inJeollanamdo !== "undefined" ? window.inJeollanamdo : null,
      Gyeongsangbukdo: typeof window.inGyeongsangbukdo !== "undefined" ? window.inGyeongsangbukdo : null,
      Gyeongbuk: typeof window.inGyeongsangbukdo !== "undefined" ? window.inGyeongsangbukdo : null,
      Gyeongsangnamdo: typeof window.inGyeongsangnamdo !== "undefined" ? window.inGyeongsangnamdo : null,
      Gyeongnam: typeof window.inGyeongsangnamdo !== "undefined" ? window.inGyeongsangnamdo : null,
      Jejudo: typeof window.inJejudo !== "undefined" ? window.inJejudo : null,
      Jeju: typeof window.inJejudo !== "undefined" ? window.inJejudo : null
    };
    return Array.isArray(map[sidoKey]) ? map[sidoKey] : [];
  }

  function getCurrentUid() {
    try {
      if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) {
        return String(firebase.auth().currentUser.uid || "").trim() || null;
      }
    } catch (_) {}
    return null;
  }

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
        if (shouldSubscribe) window.Android.subscribeTopic(topic);
        else window.Android.unsubscribeTopic(topic);
      } catch (_) {}
    });
  }

  function syncFirestore(st) {
    var token = runtime.token;
    if (!token) {
      try { token = localStorage.getItem(STORAGE_TOKEN_KEY) || ""; } catch (_) {}
    }
    if (!token) return Promise.resolve(false);
    if (!isFirebaseReady()) {
      pendingSyncState = st || loadPrefsState();
      scheduleFirebaseReadyCheck();
      return Promise.resolve(false);
    }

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
      badge.textContent = en ? "Set" : "설정";
      badge.classList.remove("is-has-items");
      return;
    }
    var st = loadPrefsState();
    var isOn = st.masterEnabled && runtime.osPermission !== "denied";
    badge.textContent = isOn ? "ON" : "OFF";
    badge.classList.toggle("is-has-items", isOn);
  }

  window.__onNativeFcmToken = function (token, platform, appVersion) {
    if (!token) return;
    runtime.token = String(token);
    runtime.platform = String(platform || detectAppPlatform() || "");
    runtime.appVersion = String(appVersion || "");
    try { localStorage.setItem(STORAGE_TOKEN_KEY, runtime.token); } catch (_) {}

    var st = loadPrefsState();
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

  window.__onNativeTopicResult = function () {};

  function requestNativeSync() {
    if (!detectAppPlatform() || !window.Android) return;
    try {
      if (typeof window.Android.getPushPermissionStatus === "function") window.Android.getPushPermissionStatus();
      if (typeof window.Android.requestFcmToken === "function") window.Android.requestFcmToken();
      if (typeof window.Android.getAppVersion === "function") window.Android.getAppVersion();
    } catch (_) {}
  }

  var isNotiModalClosing = false;

  function closeModal(backdrop, fromPopState) {
    var target = backdrop || document.getElementById("rrNotiBackdrop");
    if (!target || isNotiModalClosing) return;
    isNotiModalClosing = true;
    if (window.RealrankusTooltip) window.RealrankusTooltip.hide();
    target.classList.remove("is-open");

    if (!fromPopState && window.history && window.history.state && window.history.state.rrNotiModalOpen) {
      try { window.history.back(); } catch (_) {}
    }

    setTimeout(function () {
      if (target.parentNode) target.parentNode.removeChild(target);
      isNotiModalClosing = false;
    }, 190);
  }

  function buildPriceLandingPanelHtml(landing, disabled) {
    var favs = getSavedPriceFavs();
    var favChipsHtml = "";
    if (favs.length > 0) {
      favChipsHtml = "<div class='rr-noti-fav-chips'>" + favs.map(function (entry) {
        var lvl = entry[0] || "lv2";
        var rawId = String(entry[1] || "").replace(/^lv[12]_/, "");
        var lbl = String(entry[2] || rawId);
        var preg = lvl === "lv1" ? "Korea" : (rawId.split("_")[1] || "Korea");
        var selected = landing.psub === rawId;
        return "<button type='button' class='rr-noti-fav-chip" + (selected ? " is-selected" : "") + "' data-price-fav-level='" + escapeHtml(lvl) + "' data-price-fav-preg='" + escapeHtml(preg) + "' data-price-fav-psub='" + escapeHtml(rawId) + "' data-price-fav-label='" + escapeHtml(lbl) + "'>" + escapeHtml(lbl) + "</button>";
      }).join("") + "</div>";
    }

    var sidoOptions = "<option value=''>시/도 선택</option>" + SIDO_LIST.map(function (s) {
      var sel = landing.preg === s[0] || (landing.level === "lv1" && landing.psub === s[2]);
      return "<option value='" + escapeHtml(s[0]) + "'" + (sel ? " selected" : "") + ">" + escapeHtml(s[1]) + "</option>";
    }).join("");

    var summaryText = landing.label
      ? ("현재 지정 지역: " + landing.label)
      : "지정된 지역이 없습니다. 아래에서 지역을 선택해 주세요.";

    return [
      "<div id='rrPriceLandingSubpanel' class='rr-noti-subpanel" + (disabled ? " is-disabled" : "") + "' style='display:" + (landing.enabled ? "flex" : "none") + "'>",
      "  <div id='rrPriceLandingSummary' class='rr-noti-target-summary'>" + escapeHtml(summaryText) + "</div>",
      favChipsHtml,
      "  <div class='rr-noti-select-row'>",
      "    <select id='rrPriceLandingSido' class='rr-noti-select'>" + sidoOptions + "</select>",
      "    <select id='rrPriceLandingGungu' class='rr-noti-select'><option value=''>시/군/구 선택 (전체)</option></select>",
      "  </div>",
      "</div>"
    ].join("");
  }

  function openModal() {
    if (document.getElementById("rrNotiBackdrop")) return;
    isNotiModalClosing = false;

    var en = isEnglish();
    var platform = detectAppPlatform();
    var st = loadPrefsState();
    var landing = loadPricePushLanding();

    if (platform) {
      setTimeout(requestNativeSync, 260);
    }

    var backdrop = document.createElement("div");
    backdrop.id = "rrNotiBackdrop";
    backdrop.className = "rr-noti-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");

    var makeRow = function (key, titleHtml, desc, checked, disabled, extraClass) {
      return [
        "<div class='rr-noti-row" + (extraClass ? " " + extraClass : "") + (disabled ? " is-disabled" : "") + "' data-row-key='" + key + "'>",
        "  <div class='rr-noti-info'>",
        "    <div class='rr-noti-name'>" + titleHtml + "</div>",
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
    var tipPriceDirect = tipHtml(
      "실거래 알림 지정 지역 바로 이동",
      "실거래가 업데이트 알림을 눌러 Price 서비스에 진입할 때, 전국 화면 대신 아래에서 지정한 특정 지역 화면으로 즉시 이동합니다. 일반 메뉴로 접속할 때는 기존처럼 동작합니다."
    );
    var tipRecordOnly = tipHtml(
      "신고가 및 신저가 거래만 받기",
      "관심단지에 등록된 모든 실거래 대신, 직전 최고가를 경신한 신고가 또는 최저가를 기록한 신저가 거래가 발생했을 때만 알림을 받습니다."
    );
    var tipFavTalk = tipHtml(
      "관심단지 새 랭커스톡 알림",
      "즐겨찾기에 등록한 단지 중 랭커스톡 알림이 켜진 단지에 새 글이 올라오면 바로 알림을 받습니다. 단지별로 따로 끌 수도 있습니다."
    );
    var tipNightQuiet = tipHtml(
      "야간 알림 제한 안내",
      "밤 9시부터 다음날 오전 8시 사이에 발생한 관심단지 실거래 및 활동 알림은 즉시 울리지 않고 보관되었다가 다음날 오전에 발송됩니다."
    );

    var webBannerHtml = !platform ? [
      "<div class='rr-noti-web-banner'>",
      "  <div class='rr-noti-os-text'>웹에서 설정한 내용은 계정에 저장되며, 실제 앱 알림은 리얼랭커스 모바일 앱에서 받아볼 수 있습니다.</div>",
      "  <div class='rr-noti-store-btns'>",
      "    <a class='rr-noti-store-btn' href='" + PLAY_STORE_URL + "' target='_blank' rel='noopener'>Google Play</a>",
      "    <a class='rr-noti-store-btn' href='" + APP_STORE_URL + "' target='_blank' rel='noopener'>App Store</a>",
      "  </div>",
      "</div>"
    ].join("") : "";

    var osBannerHtml = platform ? [
      "<div id='rrNotiOsBanner' class='rr-noti-os-banner' style='display:" + (runtime.osPermission === "denied" ? "flex" : "none") + "'>",
      "  <div class='rr-noti-os-text'>기기 알림 권한이 꺼져 있습니다. 설정에서 알림을 켜야 앱 알림을 받을 수 있어요.</div>",
      "  <button type='button' id='rrNotiOpenSettingsBtn' class='rr-noti-os-btn'>설정 열기</button>",
      "</div>"
    ].join("") : "";

    backdrop.innerHTML = [
      "<div class='rr-noti-modal'>",
      "  <div class='rr-noti-header'>",
      "    <h3 class='rr-noti-title'>" + (en ? "Alert Settings" : "알람 설정") + "</h3>",
      "    <button type='button' class='rr-noti-close' aria-label='닫기'>&times;</button>",
      "  </div>",
      "  <div class='rr-noti-body'>",
      osBannerHtml,
      webBannerHtml,
      "    <div class='rr-noti-group rr-noti-group--master'>",
      makeRow("masterEnabled", "전체 알림 받기", "리얼랭커스 앱의 모든 알림을 켜거나 끕니다", st.masterEnabled, false),
      "    </div>",
      "    <div class='rr-noti-group'>",
      "      <div class='rr-noti-group-label'>실거래 알림</div>",
      makeRow("price_update", "실거래가 업데이트 알림", "주요 신고가 및 실거래가 정기 업데이트 소식", st.prefs.price_update, subDisabled),
      makeRow("price_push_direct", "실거래 알림 클릭 시 지정 지역 바로 이동" + tipPriceDirect, "Price 실거래 업데이트 알림 진입 시 지정한 지역으로 바로 이동합니다", landing.enabled, subDisabled || !st.prefs.price_update, "rr-noti-row--sub"),
      buildPriceLandingPanelHtml(landing, subDisabled || !st.prefs.price_update),
      makeRow("favorite_alert", "관심단지 신규 실거래 알림", "즐겨찾기한 단지의 새로운 실거래 등록 알림", st.prefs.favorite_alert, subDisabled),
      makeRow("favorite_deal_record_only", "신고가 및 신저가 거래만 받기" + tipRecordOnly, "관심단지 실거래 중 최고가 또는 최저가 경신 거래만 받습니다", st.prefs.favorite_deal_record_only, subDisabled || !st.prefs.favorite_alert, "rr-noti-row--sub"),
      "    </div>",
      "    <div class='rr-noti-group'>",
      "      <div class='rr-noti-group-label'>랭커스톡 알림</div>",
      makeRow("comment_alert", "내 글과 댓글의 새 답글 알림", "내가 작성한 랭커스톡에 새 답글이 달리면 알려드립니다", st.prefs.comment_alert, subDisabled),
      makeRow("favorite_talk_alert", "관심단지 새 랭커스톡 알림" + tipFavTalk, "즐겨찾기한 단지에 새 랭커스톡 글이 올라오면 알려드립니다", st.prefs.favorite_talk_alert, subDisabled),
      "    </div>",
      "    <div class='rr-noti-group'>",
      "      <div class='rr-noti-group-label'>정기 업데이트 및 소식</div>",
      makeRow("monthly_update", "월간 정기 업데이트 안내", "매월 아파트 랭킹 및 입지 데이터 정기 업데이트 소식", st.prefs.monthly_update, subDisabled),
      makeRow("notice_event", "공지 및 신규 기능 알림", "신규 기능 오픈, 이벤트 및 혜택 안내 (선택)", st.prefs.notice_event, subDisabled),
      "    </div>",
      "    <div class='rr-noti-group'>",
      "      <div class='rr-noti-group-label'>방해 금지</div>",
      makeRow("night_quiet", "야간 알림 제한 (21시~08시)" + tipNightQuiet, "밤 9시부터 다음날 오전 8시까지 알림 발송을 제한합니다", st.prefs.night_quiet, subDisabled),
      "    </div>",
      "    <div class='rr-noti-foot'>변경한 알림 설정은 즉시 자동 저장됩니다.</div>",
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

    var sidoSel = backdrop.querySelector("#rrPriceLandingSido");
    var gunguSel = backdrop.querySelector("#rrPriceLandingGungu");
    var summaryEl = backdrop.querySelector("#rrPriceLandingSummary");
    var subpanelEl = backdrop.querySelector("#rrPriceLandingSubpanel");

    function populateGungu(sidoKey, selectedPsub) {
      if (!gunguSel) return;
      var renderOpts = function () {
        var list = getGunguListForSido(sidoKey);
        var opts = "<option value=''>시/도 전체</option>";
        list.forEach(function (g) {
          if (!Array.isArray(g) || !g[1]) return;
          opts += "<option value='" + escapeHtml(g[1]) + "'" + (selectedPsub === g[1] ? " selected" : "") + ">" + escapeHtml(g[0]) + "</option>";
        });
        gunguSel.innerHTML = opts;
      };
      if (sidoKey && !Array.isArray(window.inSeoul)) {
        gunguSel.innerHTML = "<option value=''>지역 목록 불러오는 중...</option>";
        ensureNotiMenuBoxLoaded().then(renderOpts);
      } else {
        renderOpts();
      }
    }

    function updateLandingSummaryUi(curLanding) {
      if (summaryEl) {
        summaryEl.textContent = curLanding.label
          ? ("현재 지정 지역: " + curLanding.label)
          : "지정된 지역이 없습니다. 아래에서 지역을 선택해 주세요.";
      }
      backdrop.querySelectorAll(".rr-noti-fav-chip").forEach(function (chip) {
        chip.classList.toggle("is-selected", chip.getAttribute("data-price-fav-psub") === curLanding.psub);
      });
    }

    if (sidoSel && gunguSel) {
      if (landing.preg && landing.preg !== "Korea") {
        populateGungu(landing.preg, landing.psub);
      }
      sidoSel.addEventListener("change", function () {
        var sidoKey = sidoSel.value;
        populateGungu(sidoKey, "");
        if (!sidoKey) {
          landing = savePricePushLanding({ enabled: landing.enabled, level: "", preg: "", psub: "", label: "" });
          updateLandingSummaryUi(landing);
          return;
        }
        var found = SIDO_LIST.find(function (s) { return s[0] === sidoKey; });
        var label = found ? found[1] : sidoKey;
        var psub = found ? found[2] : "";
        landing = savePricePushLanding({ enabled: true, level: "lv1", preg: "Korea", psub: psub, label: label + " 전체" });
        updateLandingSummaryUi(landing);
      });
      gunguSel.addEventListener("change", function () {
        var sidoKey = sidoSel.value;
        var gunguVal = gunguSel.value;
        var found = SIDO_LIST.find(function (s) { return s[0] === sidoKey; });
        var sidoName = found ? found[1] : sidoKey;
        if (!gunguVal) {
          landing = savePricePushLanding({ enabled: true, level: "lv1", preg: "Korea", psub: found ? found[2] : "", label: sidoName + " 전체" });
        } else {
          var gunguText = gunguSel.options[gunguSel.selectedIndex] ? gunguSel.options[gunguSel.selectedIndex].text : gunguVal;
          landing = savePricePushLanding({ enabled: true, level: "lv2", preg: sidoKey, psub: gunguVal, label: sidoName + " " + gunguText });
        }
        updateLandingSummaryUi(landing);
      });
    }

    backdrop.querySelectorAll(".rr-noti-fav-chip").forEach(function (chip) {
      chip.onclick = function () {
        landing = savePricePushLanding({
          enabled: true,
          level: chip.getAttribute("data-price-fav-level") || "lv2",
          preg: chip.getAttribute("data-price-fav-preg") || "Korea",
          psub: chip.getAttribute("data-price-fav-psub") || "",
          label: chip.getAttribute("data-price-fav-label") || ""
        });
        updateLandingSummaryUi(landing);
      };
    });

    function refreshRowDisabledStates(cur) {
      backdrop.querySelectorAll(".rr-noti-row[data-row-key]").forEach(function (row) {
        var rk = row.getAttribute("data-row-key");
        if (rk === "masterEnabled") return;
        var dis = !cur.masterEnabled;
        if (rk === "price_push_direct") dis = dis || !cur.prefs.price_update;
        if (rk === "favorite_deal_record_only") dis = dis || !cur.prefs.favorite_alert;
        row.classList.toggle("is-disabled", dis);
      });
      if (subpanelEl) {
        subpanelEl.classList.toggle("is-disabled", !cur.masterEnabled || !cur.prefs.price_update);
      }
    }

    var inputs = backdrop.querySelectorAll("input[data-pref-key]");
    inputs.forEach(function (inp) {
      inp.addEventListener("change", function () {
        var key = inp.getAttribute("data-pref-key");
        if (key === "price_push_direct") {
          landing = savePricePushLanding(Object.assign({}, landing, { enabled: inp.checked }));
          if (subpanelEl) subpanelEl.style.display = inp.checked ? "flex" : "none";
          return;
        }
        var cur = loadPrefsState();
        if (key === "masterEnabled") {
          cur.masterEnabled = inp.checked;
        } else {
          cur.prefs[key] = inp.checked;
        }
        savePrefsState(cur);
        refreshRowDisabledStates(cur);
        applyTopicsToNative(cur);
        syncFirestore(cur);
        updateOffcanvasBadge();
      });
    });

    var closeBtn = backdrop.querySelector(".rr-noti-close");
    if (closeBtn) closeBtn.onclick = function () { closeModal(backdrop, false); };
    backdrop.addEventListener("click", function (ev) {
      if (ev.target === backdrop) closeModal(backdrop, false);
    });

    if (window.history && typeof window.history.pushState === "function") {
      try { window.history.pushState({ rrNotiModalOpen: true }, "", ""); } catch (_) {}
    }

    document.body.appendChild(backdrop);
    void backdrop.offsetHeight;
    backdrop.classList.add("is-open");
  }

  window.addEventListener("popstate", function () {
    var openEl = document.getElementById("rrNotiBackdrop");
    if (openEl) closeModal(openEl, true);
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") {
      var openEl = document.getElementById("rrNotiBackdrop");
      if (openEl) closeModal(openEl, false);
    }
  });

  function bindAuthAndOffcanvas() {
    scheduleFirebaseReadyCheck();

    var profileEl = document.getElementById("offcanvasProfile");
    if (profileEl) {
      profileEl.addEventListener("show.bs.offcanvas", function () {
        updateOffcanvasBadge();
        if (detectAppPlatform()) requestNativeSync();
      });
    }

    requestNativeSync();
    updateOffcanvasBadge();

    window.addEventListener("load", function () {
      scheduleFirebaseReadyCheck();
      if (detectAppPlatform()) {
        setTimeout(function () {
          if (!runtime.token) requestNativeSync();
          else ensureAuthBoundAndFlush();
        }, 1200);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindAuthAndOffcanvas);
  } else {
    bindAuthAndOffcanvas();
  }

  function renderAlertSettingsInto(containerEl, options) {
    if (!containerEl) return;
    var scope = (options && options.scope) ? String(options.scope) : "all";
    var platform = detectAppPlatform();
    var st = loadPrefsState();
    var landing = loadPricePushLanding();

    if (platform) {
      setTimeout(requestNativeSync, 200);
    }

    var makeRow = function (key, titleHtml, desc, checked, disabled, extraClass) {
      return [
        "<div class='rr-noti-row" + (extraClass ? " " + extraClass : "") + (disabled ? " is-disabled" : "") + "' data-row-key='" + key + "'>",
        "  <div class='rr-noti-info'>",
        "    <div class='rr-noti-name'>" + titleHtml + "</div>",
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
    var tipPriceDirect = tipHtml(
      "실거래 알림 지정 지역 바로 이동",
      "실거래가 업데이트 알림을 눌러 Price 서비스에 진입할 때, 전국 화면 대신 아래에서 지정한 특정 지역 화면으로 즉시 이동합니다. 일반 메뉴로 접속할 때는 기존처럼 동작합니다."
    );
    var tipRecordOnly = tipHtml(
      "신고가 및 신저가 거래만 받기",
      "관심단지에 등록된 모든 실거래 대신, 직전 최고가를 경신한 신고가 또는 최저가를 기록한 신저가 거래가 발생했을 때만 알림을 받습니다."
    );
    var tipFavTalk = tipHtml(
      "관심단지 새 랭커스톡 알림",
      "즐겨찾기에 등록한 단지 중 랭커스톡 알림이 켜진 단지에 새 글이 올라오면 바로 알림을 받습니다. 단지별로 따로 끌 수도 있습니다."
    );
    var tipNightQuiet = tipHtml(
      "야간 알림 제한 안내",
      "밤 9시부터 다음날 오전 8시 사이에 발생한 관심단지 실거래 및 활동 알림은 즉시 울리지 않고 보관되었다가 다음날 오전에 발송됩니다."
    );

    var webBannerHtml = !platform ? [
      "<div class='rr-noti-web-banner'>",
      "  <div class='rr-noti-os-text'>웹에서 설정한 내용은 계정에 저장되며, 실제 앱 알림은 리얼랭커스 모바일 앱에서 받아볼 수 있습니다.</div>",
      "  <div class='rr-noti-store-btns'>",
      "    <a class='rr-noti-store-btn' href='" + PLAY_STORE_URL + "' target='_blank' rel='noopener'>Google Play</a>",
      "    <a class='rr-noti-store-btn' href='" + APP_STORE_URL + "' target='_blank' rel='noopener'>App Store</a>",
      "  </div>",
      "</div>"
    ].join("") : "";

    var osBannerHtml = platform ? [
      "<div id='rrNotiOsBanner' class='rr-noti-os-banner' style='display:" + (runtime.osPermission === "denied" ? "flex" : "none") + "'>",
      "  <div class='rr-noti-os-text'>기기 알림 권한이 꺼져 있습니다. 설정에서 알림을 켜야 앱 알림을 받을 수 있어요.</div>",
      "  <button type='button' id='rrNotiOpenSettingsBtn' class='rr-noti-os-btn'>설정 열기</button>",
      "</div>"
    ].join("") : "";

    var masterOffHintHtml = (scope !== "all" && !st.masterEnabled) ? [
      "<div id='rrNotiMasterOffHint' class='rr-noti-os-banner' style='display:flex;'>",
      "  <div class='rr-noti-os-text'>기본설정의 전체 알림 받기가 꺼져 있어 세부 알림이 비활성화되어 있습니다.</div>",
      "  <button type='button' id='rrNotiEnableMasterBtn' class='rr-noti-os-btn'>전체 알림 켜기</button>",
      "</div>"
    ].join("") : "";

    var masterGroupHtml = [
      "  <div class='rr-noti-group rr-noti-group--master'>",
      makeRow("masterEnabled", "전체 알림 받기", "리얼랭커스 앱의 모든 알림을 켜거나 끕니다", st.masterEnabled, false),
      "  </div>"
    ].join("");

    var priceGroupHtml = [
      "  <div class='rr-noti-group'>",
      "    <div class='rr-noti-group-label'>실거래가 알림</div>",
      makeRow("price_update", "실거래가 업데이트 알림", "주요 신고가 및 실거래가 정기 업데이트 소식", st.prefs.price_update, subDisabled),
      makeRow("price_push_direct", "실거래 알림 클릭 시 지정 지역 바로 이동" + tipPriceDirect, "Price 실거래 업데이트 알림 진입 시 지정한 지역으로 바로 이동합니다", landing.enabled, subDisabled || !st.prefs.price_update, "rr-noti-row--sub"),
      buildPriceLandingPanelHtml(landing, subDisabled || !st.prefs.price_update),
      "  </div>"
    ].join("");

    var aptDealGroupHtml = [
      "  <div class='rr-noti-group'>",
      "    <div class='rr-noti-group-label'>관심단지 실거래 알림</div>",
      makeRow("favorite_alert", "관심단지 신규 실거래 알림", "즐겨찾기한 단지의 새로운 실거래 등록 알림", st.prefs.favorite_alert, subDisabled),
      makeRow("favorite_deal_record_only", "신고가 및 신저가 거래만 받기" + tipRecordOnly, "관심단지 실거래 중 최고가 또는 최저가 경신 거래만 받습니다", st.prefs.favorite_deal_record_only, subDisabled || !st.prefs.favorite_alert, "rr-noti-row--sub"),
      "  </div>"
    ].join("");

    var aptTalkGroupHtml = [
      "  <div class='rr-noti-group'>",
      "    <div class='rr-noti-group-label'>랭커스톡 알림</div>",
      makeRow("comment_alert", "내 글과 댓글의 새 답글 알림", "내가 작성한 랭커스톡에 새 답글이 달리면 알려드립니다", st.prefs.comment_alert, subDisabled),
      makeRow("favorite_talk_alert", "관심단지 새 랭커스톡 알림" + tipFavTalk, "즐겨찾기한 단지에 새 랭커스톡 글이 올라오면 알려드립니다", st.prefs.favorite_talk_alert, subDisabled),
      "  </div>"
    ].join("");

    var aptMonthlyGroupHtml = [
      "  <div class='rr-noti-group'>",
      "    <div class='rr-noti-group-label'>월간 정기 업데이트</div>",
      makeRow("monthly_update", "월간 정기 업데이트 안내", "매월 아파트 랭킹 및 입지 데이터 정기 업데이트 소식", st.prefs.monthly_update, subDisabled),
      "  </div>"
    ].join("");

    var allUpdateGroupHtml = [
      "  <div class='rr-noti-group'>",
      "    <div class='rr-noti-group-label'>정기 업데이트 및 소식</div>",
      makeRow("monthly_update", "월간 정기 업데이트 안내", "매월 아파트 랭킹 및 입지 데이터 정기 업데이트 소식", st.prefs.monthly_update, subDisabled),
      makeRow("notice_event", "공지 및 신규 기능 알림", "신규 기능 오픈, 이벤트 및 혜택 안내 (선택)", st.prefs.notice_event, subDisabled),
      "  </div>"
    ].join("");

    var quietGroupHtml = [
      "  <div class='rr-noti-group'>",
      "    <div class='rr-noti-group-label'>방해 금지</div>",
      makeRow("night_quiet", "야간 알림 제한 (21시~08시)" + tipNightQuiet, "밤 9시부터 다음날 오전 8시까지 알림 발송을 제한합니다", st.prefs.night_quiet, subDisabled),
      "  </div>"
    ].join("");

    var groupsHtml = "";
    if (scope === "apt") {
      groupsHtml = masterOffHintHtml + aptDealGroupHtml + aptTalkGroupHtml + aptMonthlyGroupHtml;
    } else if (scope === "price") {
      groupsHtml = masterOffHintHtml + priceGroupHtml;
    } else {
      groupsHtml = masterGroupHtml + priceGroupHtml + aptDealGroupHtml + aptTalkGroupHtml + allUpdateGroupHtml + quietGroupHtml;
    }

    containerEl.innerHTML = [
      "<div style='display:flex;flex-direction:column;gap:12px;'>",
      osBannerHtml,
      webBannerHtml,
      groupsHtml,
      "  <div class='rr-noti-foot'>변경한 알림 설정은 즉시 자동 저장됩니다.</div>",
      "</div>"
    ].join("");

    var enableMasterBtn = containerEl.querySelector("#rrNotiEnableMasterBtn");
    if (enableMasterBtn) {
      enableMasterBtn.onclick = function () {
        var cur = loadPrefsState();
        cur.masterEnabled = true;
        savePrefsState(cur);
        applyTopicsToNative(cur);
        syncFirestore(cur);
        updateOffcanvasBadge();
        renderAlertSettingsInto(containerEl, options);
      };
    }

    var openSettingsBtn = containerEl.querySelector("#rrNotiOpenSettingsBtn");
    if (openSettingsBtn) {
      openSettingsBtn.onclick = function () {
        if (window.Android && typeof window.Android.openNotificationSettings === "function") {
          window.Android.openNotificationSettings();
        }
      };
    }

    var sidoSel = containerEl.querySelector("#rrPriceLandingSido");
    var gunguSel = containerEl.querySelector("#rrPriceLandingGungu");
    var summaryEl = containerEl.querySelector("#rrPriceLandingSummary");
    var subpanelEl = containerEl.querySelector("#rrPriceLandingSubpanel");

    function populateGungu(sidoKey, selectedPsub) {
      if (!gunguSel) return;
      var renderOpts = function () {
        var list = getGunguListForSido(sidoKey);
        var opts = "<option value=''>시/도 전체</option>";
        list.forEach(function (g) {
          if (!Array.isArray(g) || !g[1]) return;
          opts += "<option value='" + escapeHtml(g[1]) + "'" + (selectedPsub === g[1] ? " selected" : "") + ">" + escapeHtml(g[0]) + "</option>";
        });
        gunguSel.innerHTML = opts;
      };
      if (sidoKey && !Array.isArray(window.inSeoul)) {
        gunguSel.innerHTML = "<option value=''>지역 목록 불러오는 중...</option>";
        ensureNotiMenuBoxLoaded().then(renderOpts);
      } else {
        renderOpts();
      }
    }

    function updateLandingSummaryUi(curLanding) {
      if (summaryEl) {
        summaryEl.textContent = curLanding.label
          ? ("현재 지정 지역: " + curLanding.label)
          : "지정된 지역이 없습니다. 아래에서 지역을 선택해 주세요.";
      }
      containerEl.querySelectorAll(".rr-noti-fav-chip").forEach(function (chip) {
        chip.classList.toggle("is-selected", chip.getAttribute("data-price-fav-psub") === curLanding.psub);
      });
    }

    if (sidoSel && gunguSel) {
      if (landing.preg && landing.preg !== "Korea") {
        populateGungu(landing.preg, landing.psub);
      }
      sidoSel.addEventListener("change", function () {
        var sidoKey = sidoSel.value;
        populateGungu(sidoKey, "");
        if (!sidoKey) {
          landing = savePricePushLanding({ enabled: landing.enabled, level: "", preg: "", psub: "", label: "" });
          updateLandingSummaryUi(landing);
          return;
        }
        var found = SIDO_LIST.find(function (s) { return s[0] === sidoKey; });
        var label = found ? found[1] : sidoKey;
        var psub = found ? found[2] : "";
        landing = savePricePushLanding({ enabled: true, level: "lv1", preg: "Korea", psub: psub, label: label + " 전체" });
        updateLandingSummaryUi(landing);
      });
      gunguSel.addEventListener("change", function () {
        var sidoKey = sidoSel.value;
        var gunguVal = gunguSel.value;
        var found = SIDO_LIST.find(function (s) { return s[0] === sidoKey; });
        var sidoName = found ? found[1] : sidoKey;
        if (!gunguVal) {
          landing = savePricePushLanding({ enabled: true, level: "lv1", preg: "Korea", psub: found ? found[2] : "", label: sidoName + " 전체" });
        } else {
          var gunguText = gunguSel.options[gunguSel.selectedIndex] ? gunguSel.options[gunguSel.selectedIndex].text : gunguVal;
          landing = savePricePushLanding({ enabled: true, level: "lv2", preg: sidoKey, psub: gunguVal, label: sidoName + " " + gunguText });
        }
        updateLandingSummaryUi(landing);
      });
    }

    containerEl.querySelectorAll(".rr-noti-fav-chip").forEach(function (chip) {
      chip.onclick = function () {
        landing = savePricePushLanding({
          enabled: true,
          level: chip.getAttribute("data-price-fav-level") || "lv2",
          preg: chip.getAttribute("data-price-fav-preg") || "Korea",
          psub: chip.getAttribute("data-price-fav-psub") || "",
          label: chip.getAttribute("data-price-fav-label") || ""
        });
        updateLandingSummaryUi(landing);
      };
    });

    function refreshRowDisabledStates(cur) {
      containerEl.querySelectorAll(".rr-noti-row[data-row-key]").forEach(function (row) {
        var rk = row.getAttribute("data-row-key");
        if (rk === "masterEnabled") return;
        var dis = !cur.masterEnabled;
        if (rk === "price_push_direct") dis = dis || !cur.prefs.price_update;
        if (rk === "favorite_deal_record_only") dis = dis || !cur.prefs.favorite_alert;
        row.classList.toggle("is-disabled", dis);
      });
      if (subpanelEl) {
        subpanelEl.classList.toggle("is-disabled", !cur.masterEnabled || !cur.prefs.price_update);
      }
    }

    containerEl.querySelectorAll("input[data-pref-key]").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var key = inp.getAttribute("data-pref-key");
        if (key === "price_push_direct") {
          landing = savePricePushLanding(Object.assign({}, landing, { enabled: inp.checked }));
          if (subpanelEl) subpanelEl.style.display = inp.checked ? "flex" : "none";
          return;
        }
        var cur = loadPrefsState();
        if (key === "masterEnabled") cur.masterEnabled = inp.checked;
        else cur.prefs[key] = inp.checked;
        savePrefsState(cur);
        refreshRowDisabledStates(cur);
        applyTopicsToNative(cur);
        syncFirestore(cur);
        updateOffcanvasBadge();
      });
    });
  }

  window.openAppNotificationSettingsModal = openModal;
  window.RealrankusNotificationSettings = {
    open: openModal,
    renderInto: renderAlertSettingsInto,
    getPrefs: loadPrefsState,
    getPricePushLanding: loadPricePushLanding,
    setPricePushLanding: savePricePushLanding,
    updateBadge: updateOffcanvasBadge,
    syncNow: function () { return syncFirestore(loadPrefsState()); }
  };
})();
