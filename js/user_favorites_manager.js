/*
 * [RealRankus 공용 개인화 / 즐겨찾기 / ? 상세 설명 툴팁 매니저 (2026-12-28)]
 * - Firestore user_favorites/{uid}_{complexCode} (dailyDealPush.ts 100% 호환)
 * - Firestore user_preferences/{uid} (Price 푸시 지정지역, 기본 시작지역, 내 예산, 관심 키워드, 활동 이력)
 * - 전 서비스 공용 ? 도움말 툴팁 (웹: 호버/클릭, 모바일: 탭 + 뷰포트 자동 보정)
 */
(function () {
  "use strict";

  var MAX_FAVORITES = 30;
  var STORAGE_PREFS_CACHE = "rr_user_prefs_v1";
  var STORAGE_FAV_CACHE = "rr_user_favorites_cache_v1";
  var STORAGE_PRICE_LANDING = "rr_price_push_landing_v1";

  var DEFAULT_PREFS = {
    pricePushLanding: {
      enabled: false,
      level: "",
      preg: "",
      psub: "",
      label: ""
    },
    priceFav: [],
    homeRegion: {
      enabled: false,
      reg: "",
      sub: "",
      label: "",
      complexEnabled: false,
      complexCode: "",
      complexName: ""
    },
    myBudget: {
      enabled: false,
      minPriceEok: 0,
      maxPriceEok: 20,
      minPy: 15,
      maxPy: 45
    },
    newsKeywords: [],
    recentSearches: [],
    recentComplexes: [],
    serviceSettings: {
      price: {
        regionMode: "korea", // "korea" | "last" | "home" | "custom"
        customReg: "Seoul",
        customSub: "1168000000_Seoul_Gangnam",
        defaultFilter: "rearrangeAll",
        listStyle: "detail"
      },
      biz: {
        palette: "basic",
        regionMode: "last", // "last" | "home" | "korea" | "custom"
        customReg: "Korea",
        customSub: "1000000000_Korea"
      },
      cityclass: {
        defaultTab: "menu_select_price",
        regionMode: "last", // "last" | "home" | "custom"
        customReg: "Seoul",
        customSub: "1168000000_Seoul_Gangnam"
      },
      theme: {
        defaultTheme: "under200M",
        regionMode: "last", // "last" | "home" | "custom"
        customReg: "Seoul",
        customSub: "1168000000_Seoul_Gangnam",
        applyBudget: false
      },
      news: {
        defaultCategory: "all",
        defaultKeywordOnly: false
      },
      priceCal: {
        avgMode: "simple",
        targetPyeong: 34,
        targetHouseholds: 500,
        excludeRecon: true,
        housingOpt: "Housing_KO_region",
        cpiOpt: "CPI_KO",
        depOpt: "DEP_default",
        regionMode: "last", // "last" | "home" | "custom"
        customReg: "Seoul",
        customSub: "1168000000_Seoul_Gangnam"
      },
      op: {
        viewMode: "all", // "all" | "fav"
        regionMode: "last", // "last" | "home" | "custom"
        customReg: "Seoul",
        customSub: "1168000000_Seoul_Gangnam",
        sortPreset: "sortDefault",
        customWeights: { l: 0, t: 0, i: 0, e: 0 }
      }
    }
  };

  var state = {
    uid: null,
    loadedUid: null,
    favoritesMap: {}, // key: complexCode -> item
    favoritesList: [],
    prefs: clonePrefs(DEFAULT_PREFS),
    listeners: [],
    prefsListeners: [],
    activeModalTab: "all",
    pendingAuthAction: null,
    activeComplexMeta: null
  };

  function decodePriceFavEntry(entry) {
    if (Array.isArray(entry)) {
      return entry.slice(0, 3).map(function (v) { return v == null ? "" : String(v); });
    }
    if (entry && typeof entry === "object" && (entry.v1 || entry.sub || entry.gungu)) {
      return [
        String(entry.v0 != null ? entry.v0 : (entry.reg || entry.sido || "")),
        String(entry.v1 != null ? entry.v1 : (entry.sub || entry.gungu || "")),
        String(entry.v2 != null ? entry.v2 : (entry.label || entry.name || ""))
      ];
    }
    return null;
  }

  function normalizePriceFavList(rawList) {
    if (!Array.isArray(rawList)) return [];
    var out = [];
    for (var i = 0; i < rawList.length && out.length < 5; i++) {
      var tup = decodePriceFavEntry(rawList[i]);
      if (tup && tup[1]) out.push(tup);
    }
    return out;
  }

  function encodePriceFavForFirestore(rawList) {
    return normalizePriceFavList(rawList).map(function (tup) {
      return { v0: tup[0] || "", v1: tup[1] || "", v2: tup[2] || "" };
    });
  }

  function sanitizeFirestoreValue(val, insideArray) {
    if (val === undefined) return null;
    if (val === null || typeof val !== "object") return val;
    if (Array.isArray(val)) {
      var mapped = val.map(function (item) {
        return sanitizeFirestoreValue(item, true);
      });
      return insideArray ? { _items: mapped } : mapped;
    }
    var out = {};
    Object.keys(val).forEach(function (k) {
      if (val[k] !== undefined) {
        out[k] = sanitizeFirestoreValue(val[k], false);
      }
    });
    return out;
  }

  function cloneServiceSettings(src) {
    var s = (src && typeof src === "object") ? src : {};
    var def = DEFAULT_PREFS.serviceSettings;
    var opMerged = Object.assign({}, def.op, s.op || {});
    opMerged.customWeights = Object.assign({}, def.op.customWeights, (s.op && s.op.customWeights) || {});
    return {
      price: Object.assign({}, def.price, s.price || {}),
      biz: Object.assign({}, def.biz, s.biz || {}),
      cityclass: Object.assign({}, def.cityclass, s.cityclass || {}),
      theme: Object.assign({}, def.theme, s.theme || {}),
      news: Object.assign({}, def.news, s.news || {}),
      priceCal: Object.assign({}, def.priceCal, s.priceCal || {}),
      op: opMerged
    };
  }

  function clonePrefs(src) {
    var s = src || {};
    return {
      pricePushLanding: Object.assign({}, DEFAULT_PREFS.pricePushLanding, s.pricePushLanding || {}),
      priceFav: normalizePriceFavList(s.priceFav),
      homeRegion: Object.assign({}, DEFAULT_PREFS.homeRegion, s.homeRegion || {}),
      myBudget: Object.assign({}, DEFAULT_PREFS.myBudget, s.myBudget || {}),
      newsKeywords: Array.isArray(s.newsKeywords) ? s.newsKeywords.slice(0, 20) : [],
      recentSearches: Array.isArray(s.recentSearches) ? s.recentSearches.slice(0, 20) : [],
      recentComplexes: Array.isArray(s.recentComplexes) ? s.recentComplexes.slice(0, 30) : [],
      serviceSettings: cloneServiceSettings(s.serviceSettings)
    };
  }

  function isEnglish() {
    return (location.pathname || "").toLowerCase().indexOf("/en") === 0 || window.LANG === "en";
  }

  function isAppPlatform() {
    var ua = (navigator.userAgent || "").toLowerCase();
    return ua.indexOf("_ios_app") > -1 || Boolean(window.Android);
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function notifyToast(type, msg) {
    if (typeof toastr !== "undefined" && typeof toastr[type] === "function") {
      toastr[type](msg);
    } else if (typeof alert === "function" && type === "warning") {
      alert(msg);
    }
  }

  function getCurrentUid() {
    try {
      if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) {
        return String(firebase.auth().currentUser.uid || "").trim() || null;
      }
    } catch (_) {}
    return null;
  }

  function getFirestore() {
    try {
      if (typeof firebase !== "undefined" && firebase.firestore) {
        return firebase.firestore();
      }
    } catch (_) {}
    return null;
  }

  function makeFavDocId(uid, complexCode) {
    return String(uid) + "_" + String(complexCode).replace(/[\/\\#?[\]]/g, "_");
  }

  function loadLocalPrefsCache() {
    try {
      var raw = localStorage.getItem(STORAGE_PREFS_CACHE);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          state.prefs = clonePrefs(parsed);
        }
      }
      var landingRaw = localStorage.getItem(STORAGE_PRICE_LANDING);
      if (landingRaw) {
        var lParsed = JSON.parse(landingRaw);
        if (lParsed && typeof lParsed === "object") {
          state.prefs.pricePushLanding = Object.assign({}, DEFAULT_PREFS.pricePushLanding, lParsed);
        }
      }
      var ssRaw = localStorage.getItem("rr_service_settings_v1");
      if (ssRaw) {
        var ssParsed = JSON.parse(ssRaw);
        if (ssParsed && typeof ssParsed === "object") {
          state.prefs.serviceSettings = cloneServiceSettings(ssParsed);
        }
      }
    } catch (_) {}
  }

  function saveLocalPrefsCache() {
    try {
      localStorage.setItem(STORAGE_PREFS_CACHE, JSON.stringify(state.prefs));
      localStorage.setItem(STORAGE_PRICE_LANDING, JSON.stringify(state.prefs.pricePushLanding));
      localStorage.setItem("rr_service_settings_v1", JSON.stringify(state.prefs.serviceSettings || DEFAULT_PREFS.serviceSettings));
    } catch (_) {}
  }

  function loadLocalFavCache(uid) {
    if (!uid) return;
    try {
      var raw = localStorage.getItem(STORAGE_FAV_CACHE + "_" + uid);
      if (!raw) return;
      var arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        applyFavoritesArray(arr, false);
      }
    } catch (_) {}
  }

  function saveLocalFavCache(uid) {
    if (!uid) return;
    try {
      localStorage.setItem(STORAGE_FAV_CACHE + "_" + uid, JSON.stringify(state.favoritesList));
    } catch (_) {}
  }

  function applyFavoritesArray(list, emit) {
    var map = {};
    var clean = [];
    (list || []).forEach(function (item) {
      if (!item || !item.complexCode) return;
      var code = String(item.complexCode).trim();
      var normalized = {
        uid: String(item.uid || state.uid || ""),
        assetType: item.assetType === "op" ? "op" : "apt",
        complexCode: code,
        complexName: String(item.complexName || ""),
        regionKey: String(item.regionKey || item.gungu || ""),
        sido: String(item.sido || ""),
        gungu: String(item.gungu || item.regionKey || ""),
        sidoLabel: String(item.sidoLabel || ""),
        gunguLabel: String(item.gunguLabel || ""),
        alertEnabled: item.alertEnabled !== false,
        talkAlertEnabled: item.talkAlertEnabled !== false,
        priceAlertMode: item.priceAlertMode === "record_only" ? "record_only" : "all",
        sortOrder: (typeof item.sortOrder === "number" && !isNaN(item.sortOrder)) ? item.sortOrder : null,
        createdAtMs: Number(item.createdAtMs || Date.now()),
        updatedAtMs: Number(item.updatedAtMs || Date.now())
      };
      map[code] = normalized;
      clean.push(normalized);
    });
    clean.sort(function (a, b) {
      var aHas = typeof a.sortOrder === "number";
      var bHas = typeof b.sortOrder === "number";
      if (aHas && bHas && a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      if (aHas && !bHas) return -1;
      if (!aHas && bHas) return 1;
      return (b.createdAtMs || 0) - (a.createdAtMs || 0);
    });
    state.favoritesMap = map;
    state.favoritesList = clean;
    if (emit !== false) {
      emitFavoritesChange();
    }
  }

  function emitFavoritesChange() {
    updateOffcanvasFavoritesBadge();
    syncActiveComplexModalButtons();
    state.listeners.forEach(function (fn) {
      try { fn(state.favoritesList, state.favoritesMap); } catch (_) {}
    });
  }

  function emitPrefsChange() {
    state.prefsListeners.forEach(function (fn) {
      try { fn(state.prefs); } catch (_) {}
    });
  }

  function updateOffcanvasFavoritesBadge() {
    var btn = document.getElementById("offcanvasMyFavorites");
    if (!btn) return;
    var badge = document.getElementById("offcanvasMyFavoritesCount") || btn.querySelector(".optMenuBadge");
    if (!badge) return;
    var en = isEnglish();
    var cnt = state.favoritesList.length;
    if (!state.uid) {
      badge.textContent = en ? "0" : "0개";
      badge.classList.remove("is-has-items");
      return;
    }
    badge.textContent = en ? String(cnt) : (cnt + "개");
    badge.classList.toggle("is-has-items", cnt > 0);
  }

  /* ========== 공용 ? 상세 설명 툴팁 엔진 ========== */
  var activeTipEl = null;
  var activeTipAnchor = null;

  function hideTooltip() {
    if (activeTipEl && activeTipEl.parentNode) {
      activeTipEl.parentNode.removeChild(activeTipEl);
    }
    if (activeTipAnchor) {
      activeTipAnchor.classList.remove("is-active");
      try {
        if (typeof activeTipAnchor.blur === "function") activeTipAnchor.blur();
      } catch (_) {}
    }
    activeTipEl = null;
    activeTipAnchor = null;
  }

  function showTooltip(anchorEl, title, body) {
    if (!anchorEl) return;
    if (activeTipAnchor === anchorEl && activeTipEl) {
      hideTooltip();
      return;
    }
    hideTooltip();

    var tip = document.createElement("div");
    tip.className = "rr-help-tip-popover";
    tip.setAttribute("role", "tooltip");
    tip.innerHTML =
      (title ? "<div class='rr-help-tip-popover-title'>" + escapeHtml(title) + "</div>" : "") +
      "<div class='rr-help-tip-popover-body'>" + escapeHtml(body) + "</div>";

    document.body.appendChild(tip);
    anchorEl.classList.add("is-active");
    activeTipEl = tip;
    activeTipAnchor = anchorEl;

    var rect = anchorEl.getBoundingClientRect();
    var tipRect = tip.getBoundingClientRect();
    var vw = window.innerWidth || document.documentElement.clientWidth;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var pad = 12;

    var left = rect.left + rect.width / 2 - tipRect.width / 2;
    if (left < pad) left = pad;
    if (left + tipRect.width > vw - pad) left = vw - tipRect.width - pad;

    var top = rect.bottom + 8;
    if (top + tipRect.height > vh - pad) {
      top = rect.top - tipRect.height - 8;
    }
    if (top < pad) top = pad;

    tip.style.left = Math.round(left) + "px";
    tip.style.top = Math.round(top) + "px";

    void tip.offsetHeight;
    tip.classList.add("is-open");
  }

  function buildHelpTipButtonHtml(title, body) {
    return "<button type='button' class='rr-help-tip-btn' aria-label='도움말' data-rr-tip-title='" +
      escapeHtml(title || "") + "' data-rr-tip-body='" + escapeHtml(body || "") + "'>?</button>";
  }

  document.addEventListener("click", function (ev) {
    var btn = ev.target && ev.target.closest ? ev.target.closest(".rr-help-tip-btn") : null;
    if (btn) {
      ev.preventDefault();
      ev.stopPropagation();
      showTooltip(btn, btn.getAttribute("data-rr-tip-title"), btn.getAttribute("data-rr-tip-body"));
      return;
    }
    if (activeTipEl && (!ev.target || !activeTipEl.contains(ev.target))) {
      hideTooltip();
    }
  }, true);

  // 데스크톱 마우스 호버 지원
  document.addEventListener("mouseover", function (ev) {
    if (window.matchMedia && window.matchMedia("(hover: none)").matches) return;
    var btn = ev.target && ev.target.closest ? ev.target.closest(".rr-help-tip-btn") : null;
    if (btn && activeTipAnchor !== btn) {
      showTooltip(btn, btn.getAttribute("data-rr-tip-title"), btn.getAttribute("data-rr-tip-body"));
    }
  });

  document.addEventListener("mouseout", function (ev) {
    if (window.matchMedia && window.matchMedia("(hover: none)").matches) return;
    var btn = ev.target && ev.target.closest ? ev.target.closest(".rr-help-tip-btn") : null;
    if (btn && activeTipAnchor === btn) {
      var rel = ev.relatedTarget;
      if (!rel || (!btn.contains(rel) && (!activeTipEl || !activeTipEl.contains(rel)))) {
        hideTooltip();
      }
    }
  });

  window.addEventListener("scroll", hideTooltip, true);
  window.addEventListener("resize", hideTooltip);

  /* ========== 로그인 유도 헬퍼 ========== */
  function promptLogin(pendingFn) {
    state.pendingAuthAction = typeof pendingFn === "function" ? pendingFn : null;
    notifyToast("info", isEnglish() ? "Please sign in to save favorites and alerts." : "즐겨찾기와 알림 설정을 위해 로그인해 주세요.");
    if (typeof window.showLogin === "function") {
      try {
        window.showLogin();
        var loginModal = document.getElementById("loginModal");
        if (loginModal && typeof bootstrap !== "undefined" && bootstrap.Modal) {
          bootstrap.Modal.getOrCreateInstance(loginModal).show();
        } else if (typeof window.$ === "function" && window.$("#loginModal").length) {
          window.$("#loginModal").modal("show");
        }
      } catch (_) {}
    }
  }

  /* ========== Firestore 동기화 (user_favorites & user_preferences) ========== */
  function syncFromFirestore(uid) {
    var db = getFirestore();
    if (!db || !uid) return Promise.resolve();

    loadLocalFavCache(uid);

    var pFav = db.collection("user_favorites").where("uid", "==", uid).get()
      .then(function (snap) {
        var list = [];
        snap.forEach(function (doc) {
          var d = doc.data() || {};
          var createdMs = d.createdAt && typeof d.createdAt.toMillis === "function" ? d.createdAt.toMillis() : Number(d.createdAtMs || 0);
          var updatedMs = d.updatedAt && typeof d.updatedAt.toMillis === "function" ? d.updatedAt.toMillis() : Number(d.updatedAtMs || 0);
          list.push(Object.assign({}, d, {
            createdAtMs: createdMs || Date.now(),
            updatedAtMs: updatedMs || Date.now()
          }));
        });
        applyFavoritesArray(list, true);
        saveLocalFavCache(uid);
      })
      .catch(function (err) {
        console.warn("[Favorites] Firestore load failed:", err);
      });

    var pPrefs = db.collection("user_preferences").doc(uid).get()
      .then(function (doc) {
        if (doc.exists) {
          var remote = doc.data() || {};
          var merged = clonePrefs(remote);
          // 로컬 priceFav가 있으면 병합 (최대 5개)
          try {
            var localPriceFav = JSON.parse(localStorage.getItem("priceFav") || "[]");
            if (Array.isArray(localPriceFav) && localPriceFav.length > 0) {
              var seen = {};
              var combined = [];
              merged.priceFav.concat(localPriceFav).forEach(function (entry) {
                if (!Array.isArray(entry) || !entry[1] || seen[entry[1]]) return;
                seen[entry[1]] = true;
                if (combined.length < 5) combined.push(entry);
              });
              merged.priceFav = combined;
            }
          } catch (_) {}
          state.prefs = merged;
          if (remote && remote.serviceSettings && typeof remote.serviceSettings === "object") {
            try { localStorage.setItem("rr_service_settings_v1", JSON.stringify(merged.serviceSettings)); } catch (_) {}
          }
          saveLocalPrefsCache();
          emitPrefsChange();
        } else {
          // 최초 동기화: 로컬 priceFav 및 설정을 Firestore에 초기 저장
          try {
            var initPriceFav = JSON.parse(localStorage.getItem("priceFav") || "[]");
            if (Array.isArray(initPriceFav) && initPriceFav.length > 0) {
              state.prefs.priceFav = initPriceFav.slice(0, 5);
            }
          } catch (_) {}
          savePrefsToFirestore(state.prefs);
        }
      })
      .catch(function (err) {
        console.warn("[Prefs] Firestore load failed:", err);
      });

    return Promise.all([pFav, pPrefs]);
  }

  function savePrefsToFirestore(partial) {
    var next = clonePrefs(Object.assign({}, state.prefs, partial || {}));
    state.prefs = next;
    saveLocalPrefsCache();
    emitPrefsChange();

    var uid = state.uid || getCurrentUid();
    var db = getFirestore();
    if (!uid || !db) return Promise.resolve(false);

    try {
      var safeNext = sanitizeFirestoreValue(Object.assign({}, next, {
        priceFav: encodePriceFavForFirestore(next.priceFav)
      }), false);
      var payload = Object.assign({}, safeNext, {
        uid: uid,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      return db.collection("user_preferences").doc(uid).set(payload, { merge: true })
        .then(function () { return true; })
        .catch(function (err) {
          console.warn("[Prefs] Firestore save failed:", err);
          return false;
        });
    } catch (syncErr) {
      console.warn("[Prefs] Firestore sync save failed:", syncErr);
      return Promise.resolve(false);
    }
  }

  /* ========== 즐겨찾기 CRUD ========== */
  function normalizeComplexName(name) {
    return String(name || "").replace(/\s+/g, "").replace(/[()\[\]]/g, "").toLowerCase();
  }

  var migratingCodes = {};
  function migrateFavoriteCode(oldCode, newCode, newName) {
    var uid = state.uid || getCurrentUid();
    var oCode = String(oldCode || "").trim();
    var nCode = String(newCode || "").trim();
    if (!uid || !oCode || !nCode || oCode === nCode) return Promise.resolve(false);
    var migKey = oCode + "->" + nCode;
    if (migratingCodes[migKey]) return Promise.resolve(false);
    var existing = state.favoritesMap[oCode];
    if (!existing) return Promise.resolve(false);
    migratingCodes[migKey] = true;

    var migratedItem = Object.assign({}, existing, {
      complexCode: nCode,
      complexName: newName ? String(newName) : existing.complexName,
      updatedAtMs: Date.now()
    });

    var nextList = state.favoritesList.filter(function (x) { return x.complexCode !== oCode && x.complexCode !== nCode; });
    nextList.unshift(migratedItem);
    applyFavoritesArray(nextList, true);
    saveLocalFavCache(uid);

    var db = getFirestore();
    if (!db) return Promise.resolve(true);

    var oldDocId = makeFavDocId(uid, oCode);
    var newDocId = makeFavDocId(uid, nCode);
    var payload = Object.assign({}, migratedItem, {
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      migratedFromCode: oCode
    });

    return db.collection("user_favorites").doc(newDocId).set(payload, { merge: true })
      .then(function () {
        return db.collection("user_favorites").doc(oldDocId).delete().catch(function () {});
      })
      .then(function () { return true; })
      .catch(function (err) {
        console.warn("[Favorites] Auto code migration failed:", err);
        return false;
      });
  }

  function findByNameInRegion(regionKey, complexName) {
    var normTarget = normalizeComplexName(complexName);
    if (!normTarget) return null;
    for (var i = 0; i < state.favoritesList.length; i++) {
      var f = state.favoritesList[i];
      if (!f || f.assetType === "op") continue;
      if (regionKey && f.regionKey && f.regionKey !== regionKey) continue;
      if (normalizeComplexName(f.complexName) === normTarget) return f;
    }
    return null;
  }

  function resolveInRegionData(favItem, dataArray) {
    if (!favItem || !Array.isArray(dataArray)) return null;
    var targetCode = String(favItem.complexCode || "").trim();
    for (var i = 0; i < dataArray.length; i++) {
      var r = dataArray[i];
      if (r && String(r["검색코드"] || r["코드"] || "") === targetCode) {
        return { index: i, rec: r, migrated: false };
      }
    }
    var normName = normalizeComplexName(favItem.complexName);
    if (!normName) return null;
    for (var j = 0; j < dataArray.length; j++) {
      var r2 = dataArray[j];
      if (r2 && normalizeComplexName(r2["아파트명"]) === normName) {
        var newCode = String(r2["검색코드"] || r2["코드"] || "").trim();
        if (newCode && newCode !== targetCode) {
          migrateFavoriteCode(targetCode, newCode, r2["아파트명"]);
        }
        return { index: j, rec: r2, migrated: true };
      }
    }
    return null;
  }

  function isFavorite(complexCode) {
    if (!complexCode) return false;
    return Boolean(state.favoritesMap[String(complexCode).trim()]);
  }

  function getFavoriteItem(complexCode) {
    if (!complexCode) return null;
    return state.favoritesMap[String(complexCode).trim()] || null;
  }

  function addFavorite(meta) {
    var uid = state.uid || getCurrentUid();
    if (!uid) {
      promptLogin(function () { addFavorite(meta); });
      return Promise.resolve(false);
    }
    var code = String((meta && meta.complexCode) || "").trim();
    if (!code) return Promise.resolve(false);

    if (!state.favoritesMap[code] && state.favoritesList.length >= MAX_FAVORITES) {
      notifyToast("info", "즐겨찾기는 최대 " + MAX_FAVORITES + "개까지 등록할 수 있어요.");
      return Promise.resolve(false);
    }

    var nowMs = Date.now();
    var minSortOrder = null;
    state.favoritesList.forEach(function (x) {
      if (typeof x.sortOrder === "number") {
        minSortOrder = minSortOrder === null ? x.sortOrder : Math.min(minSortOrder, x.sortOrder);
      }
    });
    var item = {
      uid: uid,
      assetType: meta.assetType === "op" ? "op" : "apt",
      complexCode: code,
      complexName: String(meta.complexName || ""),
      regionKey: String(meta.regionKey || meta.gungu || ""),
      sido: String(meta.sido || ""),
      gungu: String(meta.gungu || meta.regionKey || ""),
      sidoLabel: String(meta.sidoLabel || ""),
      gunguLabel: String(meta.gunguLabel || ""),
      alertEnabled: meta.alertEnabled !== false,
      talkAlertEnabled: meta.talkAlertEnabled !== false,
      priceAlertMode: meta.priceAlertMode === "record_only" ? "record_only" : "all",
      sortOrder: minSortOrder !== null ? (minSortOrder - 1) : 0,
      createdAtMs: nowMs,
      updatedAtMs: nowMs
    };

    var nextList = state.favoritesList.filter(function (x) { return x.complexCode !== code; });
    nextList.unshift(item);
    applyFavoritesArray(nextList, true);
    saveLocalFavCache(uid);

    var db = getFirestore();
    if (!db) return Promise.resolve(true);

    var docId = makeFavDocId(uid, code);
    var payload = Object.assign({}, item, {
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    return db.collection("user_favorites").doc(docId).set(payload, { merge: true })
      .then(function () { return true; })
      .catch(function (err) {
        console.warn("[Favorites] Add failed:", err);
        return false;
      });
  }

  function removeFavorite(complexCode) {
    var uid = state.uid || getCurrentUid();
    var code = String(complexCode || "").trim();
    if (!uid || !code) return Promise.resolve(false);

    var nextList = state.favoritesList.filter(function (x) { return x.complexCode !== code; });
    applyFavoritesArray(nextList, true);
    saveLocalFavCache(uid);

    var db = getFirestore();
    if (!db) return Promise.resolve(true);

    var docId = makeFavDocId(uid, code);
    return db.collection("user_favorites").doc(docId).delete()
      .then(function () { return true; })
      .catch(function (err) {
        console.warn("[Favorites] Remove failed:", err);
        return false;
      });
  }

  function persistFavoritesOrder(orderedList) {
    var uid = state.uid || getCurrentUid();
    var nowMs = Date.now();
    var nextList = (orderedList || []).map(function (item, idx) {
      return Object.assign({}, item, { sortOrder: idx, updatedAtMs: nowMs });
    });
    applyFavoritesArray(nextList, true);
    if (uid) saveLocalFavCache(uid);

    var db = getFirestore();
    if (!uid || !db || nextList.length === 0) return Promise.resolve(true);

    try {
      var batch = db.batch();
      nextList.forEach(function (item) {
        var ref = db.collection("user_favorites").doc(makeFavDocId(uid, item.complexCode));
        batch.set(ref, {
          sortOrder: item.sortOrder,
          updatedAtMs: nowMs,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
      });
      return batch.commit()
        .then(function () { return true; })
        .catch(function (err) {
          console.warn("[Favorites] Reorder save failed:", err);
          return false;
        });
    } catch (err) {
      console.warn("[Favorites] Reorder sync failed:", err);
      return Promise.resolve(false);
    }
  }

  function moveFavoriteInSubset(subsetCodes, fromCode, toIndex) {
    var fromIdx = subsetCodes.indexOf(fromCode);
    if (fromIdx < 0 || toIndex < 0 || toIndex >= subsetCodes.length || fromIdx === toIndex) return false;
    var nextSubset = subsetCodes.slice();
    var moved = nextSubset.splice(fromIdx, 1)[0];
    nextSubset.splice(toIndex, 0, moved);

    var subsetSet = {};
    nextSubset.forEach(function (c) { subsetSet[c] = true; });
    var cursor = 0;
    var merged = state.favoritesList.map(function (item) {
      if (subsetSet[item.complexCode]) {
        var nextCode = nextSubset[cursor++];
        return state.favoritesMap[nextCode] || item;
      }
      return item;
    });
    persistFavoritesOrder(merged);
    return true;
  }

  function updateComplexAlerts(complexCode, updates) {
    var uid = state.uid || getCurrentUid();
    var code = String(complexCode || "").trim();
    if (!uid || !code) return Promise.resolve(false);
    var existing = state.favoritesMap[code];
    if (!existing) return Promise.resolve(false);

    var patched = Object.assign({}, existing, updates || {}, { updatedAtMs: Date.now() });
    var nextList = state.favoritesList.map(function (x) {
      return x.complexCode === code ? patched : x;
    });
    applyFavoritesArray(nextList, true);
    saveLocalFavCache(uid);

    var db = getFirestore();
    if (!db) return Promise.resolve(true);

    var docId = makeFavDocId(uid, code);
    var firestoreUpdate = Object.assign({}, updates || {}, {
      updatedAtMs: patched.updatedAtMs,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    return db.collection("user_favorites").doc(docId).set(firestoreUpdate, { merge: true })
      .then(function () { return true; })
      .catch(function (err) {
        console.warn("[Favorites] Update alert failed:", err);
        return false;
      });
  }

  function toggleFavorite(meta) {
    var uid = state.uid || getCurrentUid();
    if (!uid) {
      promptLogin(function () { toggleFavorite(meta); });
      return Promise.resolve(false);
    }
    var code = String((meta && meta.complexCode) || "").trim();
    if (!code) return Promise.resolve(false);

    if (isFavorite(code)) {
      return removeFavorite(code).then(function (ok) {
        if (ok) notifyToast("info", "'" + (meta.complexName || "단지") + "' 즐겨찾기를 해제했어요.");
        return ok;
      });
    }
    return addFavorite(meta).then(function (ok) {
      if (ok) {
        notifyToast("success", "'" + (meta.complexName || "단지") + "' 즐겨찾기에 추가했어요. 실거래와 랭커스톡 알림이 켜졌습니다.");
      }
      return ok;
    });
  }

  /* ========== 단지 모달(#baseModal) 헤더 버튼 마운트 ========== */
  function syncActiveComplexModalButtons() {
    var meta = state.activeComplexMeta;
    var favBtn = document.getElementById("rrModalFavBtn");
    var alertBtn = document.getElementById("rrModalAlertBtn");
    if (!meta || !favBtn || !alertBtn) return;

    var item = getFavoriteItem(meta.complexCode);
    var fav = Boolean(item);
    var alertOn = Boolean(item && (item.alertEnabled || item.talkAlertEnabled));

    favBtn.classList.toggle("is-fav", fav);
    favBtn.setAttribute("aria-pressed", fav ? "true" : "false");
    favBtn.title = fav ? "즐겨찾기 해제" : "즐겨찾기 추가";
    favBtn.innerHTML = fav ? "<i class='fa-solid fa-star'></i>" : "<i class='fa-regular fa-star'></i>";

    alertBtn.classList.toggle("is-alert-on", alertOn);
    alertBtn.setAttribute("aria-pressed", alertOn ? "true" : "false");
    alertBtn.title = "단지 알림 설정";
    alertBtn.innerHTML = alertOn ? "<i class='fa-solid fa-bell'></i>" : "<i class='fa-regular fa-bell'></i>";
  }

  function mountComplexModalActions(meta, modalSelector) {
    state.activeComplexMeta = meta || null;
    var sel = modalSelector || "#baseModal";
    var header = document.querySelector(sel + " .modal-header");
    if (!header || !meta || !meta.complexCode) return;
    header.style.display = "flex";
    header.style.alignItems = "flex-start";
    header.style.gap = "8px";

    var wrap = header.querySelector("#rrModalFavActions");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "rrModalFavActions";
      wrap.className = "rr-modal-fav-actions";
      wrap.setAttribute("data-html2canvas-ignore", "true");
      wrap.innerHTML =
        "<button type='button' id='rrModalFavBtn' class='rr-modal-icon-btn' aria-label='즐겨찾기'></button>" +
        "<button type='button' id='rrModalAlertBtn' class='rr-modal-icon-btn' aria-label='단지 알림 설정'></button>";
      var closeBtn = header.querySelector(".btn-close");
      if (closeBtn) {
        header.insertBefore(wrap, closeBtn);
      } else {
        header.appendChild(wrap);
      }
    }

    var favBtn = wrap.querySelector("#rrModalFavBtn");
    var alertBtn = wrap.querySelector("#rrModalAlertBtn");

    favBtn.onclick = function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      toggleFavorite(state.activeComplexMeta);
    };

    alertBtn.onclick = function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      openComplexAlertPanel(state.activeComplexMeta);
    };

    syncActiveComplexModalButtons();
  }

  /* ========== 단지별 개별 알림 설정 팝오버 / 바텀시트 ========== */
  function openComplexAlertPanel(meta) {
    if (!meta || !meta.complexCode) return;
    var uid = state.uid || getCurrentUid();
    if (!uid) {
      promptLogin(function () { openComplexAlertPanel(meta); });
      return;
    }

    var proceed = function () {
      var item = getFavoriteItem(meta.complexCode);
      if (!item) return;

      var existing = document.getElementById("rrCpxAlertBackdrop");
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

      var appEnv = isAppPlatform();
      var backdrop = document.createElement("div");
      backdrop.id = "rrCpxAlertBackdrop";
      backdrop.className = "rr-cpx-alert-backdrop";
      backdrop.setAttribute("role", "dialog");
      backdrop.setAttribute("aria-modal", "true");

      var regionText = [item.sidoLabel, item.gunguLabel].filter(Boolean).join(" ") || item.regionKey || "";
      var helpMain = buildHelpTipButtonHtml(
        "단지 개별 알림 안내",
        "이 단지의 실거래와 랭커스톡 알림을 따로 켜고 끌 수 있습니다. 실제 앱 알림 수신은 리얼랭커스 앱에서 전체 알림이 켜져 있을 때 동작합니다."
      );
      var helpDeal = buildHelpTipButtonHtml(
        "실거래 등록 알림",
        "이 단지에 새로운 매매 실거래가 등록되면 앱 알림으로 알려드립니다. 야간 알림 제한이 켜져 있으면 다음날 오전에 발송됩니다."
      );
      var helpTalk = buildHelpTipButtonHtml(
        "랭커스톡 새 글 알림",
        "이 단지의 랭커스톡에 다른 사용자가 새 글을 작성하면 앱 알림으로 바로 알려드립니다."
      );

      backdrop.innerHTML = [
        "<div class='rr-cpx-alert-panel'>",
        "  <div class='rr-cpx-alert-head'>",
        "    <div class='rr-cpx-alert-title-wrap'>",
        "      <h4 class='rr-cpx-alert-title'>단지 알림 설정" + helpMain + "</h4>",
        "      <div class='rr-cpx-alert-sub'>" + escapeHtml(item.complexName) + (regionText ? " (" + escapeHtml(regionText) + ")" : "") + "</div>",
        "    </div>",
        "    <button type='button' class='rr-cpx-alert-close' aria-label='닫기'>&times;</button>",
        "  </div>",
        "  <div class='rr-cpx-alert-body'>",
        (!appEnv
          ? "<div class='rr-cpx-alert-notice'>웹에서 변경한 설정은 계정에 자동 저장되며, 실제 앱 알림은 리얼랭커스 모바일 앱에서 받아볼 수 있습니다.</div>"
          : ""),
        "    <div class='rr-cpx-alert-row'>",
        "      <div class='rr-cpx-alert-row-info'>",
        "        <div class='rr-cpx-alert-row-name'>실거래 등록 알림" + helpDeal + "</div>",
        "        <div class='rr-cpx-alert-row-desc'>이 단지의 신규 매매 실거래 소식을 받습니다</div>",
        "      </div>",
        "      <label class='rr-fav-mini-switch'>",
        "        <input type='checkbox' id='rrCpxAlertDeal'" + (item.alertEnabled ? " checked" : "") + ">",
        "        <span class='rr-fav-mini-slider'></span>",
        "      </label>",
        "    </div>",
        "    <div class='rr-cpx-alert-row'>",
        "      <div class='rr-cpx-alert-row-info'>",
        "        <div class='rr-cpx-alert-row-name'>랭커스톡 새 글 알림" + helpTalk + "</div>",
        "        <div class='rr-cpx-alert-row-desc'>이 단지에 새 랭커스톡 글이 올라오면 받습니다</div>",
        "      </div>",
        "      <label class='rr-fav-mini-switch'>",
        "        <input type='checkbox' id='rrCpxAlertTalk'" + (item.talkAlertEnabled ? " checked" : "") + ">",
        "        <span class='rr-fav-mini-slider'></span>",
        "      </label>",
        "    </div>",
        "    <div class='rr-cpx-alert-foot'>",
        "      <button type='button' id='rrCpxOpenGlobalAlert' class='rr-cpx-alert-link-btn'>전체 알림 설정</button>",
        "      <button type='button' id='rrCpxRemoveFav' class='rr-cpx-alert-remove-btn'>즐겨찾기 해제</button>",
        "    </div>",
        "  </div>",
        "</div>"
      ].join("");

      function closePanel() {
        hideTooltip();
        backdrop.classList.remove("is-open");
        setTimeout(function () {
          if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        }, 170);
      }

      backdrop.querySelector(".rr-cpx-alert-close").onclick = closePanel;
      backdrop.addEventListener("click", function (ev) {
        if (ev.target === backdrop) closePanel();
      });

      backdrop.querySelector("#rrCpxAlertDeal").addEventListener("change", function (ev) {
        updateComplexAlerts(item.complexCode, { alertEnabled: ev.target.checked });
      });
      backdrop.querySelector("#rrCpxAlertTalk").addEventListener("change", function (ev) {
        updateComplexAlerts(item.complexCode, { talkAlertEnabled: ev.target.checked });
      });
      backdrop.querySelector("#rrCpxOpenGlobalAlert").onclick = function () {
        closePanel();
        if (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.openUnifiedSettingsModal === "function") {
          window.RealrankusPersonalization.openUnifiedSettingsModal("alerts");
        } else if (typeof window.openAppNotificationSettingsModal === "function") {
          window.openAppNotificationSettingsModal();
        }
      };
      backdrop.querySelector("#rrCpxRemoveFav").onclick = function () {
        removeFavorite(item.complexCode).then(function () {
          notifyToast("info", "'" + item.complexName + "' 즐겨찾기를 해제했어요.");
          closePanel();
        });
      };

      document.body.appendChild(backdrop);
      void backdrop.offsetHeight;
      backdrop.classList.add("is-open");
    };

    if (!isFavorite(meta.complexCode)) {
      addFavorite(meta).then(function (ok) {
        if (ok) {
          notifyToast("success", "'" + (meta.complexName || "단지") + "' 즐겨찾기에 추가했어요.");
          proceed();
        }
      });
    } else {
      proceed();
    }
  }

  /* ========== 즐겨찾기 관리 모달 (#offcanvasMyFavorites) ========== */
  var isFavModalClosing = false;

  function closeFavoritesModal(backdrop, fromPopState) {
    if (backdrop && backdrop._isEmbedded) {
      hideTooltip();
      if (typeof backdrop._closeHost === "function") backdrop._closeHost();
      return;
    }
    var target = backdrop || document.getElementById("rrFavBackdrop");
    if (!target || isFavModalClosing) return;
    isFavModalClosing = true;
    hideTooltip();
    target.classList.remove("is-open");

    if (!fromPopState && window.history && window.history.state && window.history.state.rrFavModalOpen) {
      try { window.history.back(); } catch (_) {}
    }

    setTimeout(function () {
      if (target.parentNode) target.parentNode.removeChild(target);
      isFavModalClosing = false;
    }, 190);
  }

  var COMPARE_KEY = "realrankus.compareCart.v1";

  function loadCompareSlots() {
    try {
      var raw = localStorage.getItem(COMPARE_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      return parsed && Array.isArray(parsed.slots) ? parsed.slots : [];
    } catch (_) {
      return [];
    }
  }

  function saveCompareSlots(slots) {
    try {
      localStorage.setItem(COMPARE_KEY, JSON.stringify({ slots: slots.slice(0, 5), updatedAt: Date.now() }));
    } catch (_) {}
  }

  function isInCompareSlots(code) {
    return loadCompareSlots().some(function (s) { return s && String(s.code) === String(code); });
  }

  function buildComplexUrl(item) {
    if (item.assetType === "op") {
      return "/op/?reg=" + encodeURIComponent(item.sido || "") +
        "&sub=" + encodeURIComponent(item.regionKey || "") +
        "&code=" + encodeURIComponent(item.complexCode || "");
    }
    return "/?reg=" + encodeURIComponent(item.sido || "") +
      "&sub=" + encodeURIComponent(item.regionKey || "") +
      "&code=" + encodeURIComponent(item.complexCode || "");
  }

  function renderFavoritesModalContent(backdrop) {
    var body = backdrop.querySelector("#rrFavBody");
    var countPill = backdrop.querySelector("#rrFavCountPill");
    var tabsWrap = backdrop.querySelector("#rrFavTabs");
    var footerWrap = backdrop.querySelector("#rrFavFooter");
    if (!body) return;

    var allItems = state.favoritesList || [];
    if (countPill) countPill.textContent = allItems.length + " / " + MAX_FAVORITES;

    var forcedAsset = backdrop._assetFilter || null;
    var hasOp = allItems.some(function (x) { return x.assetType === "op"; });
    if (tabsWrap) {
      if (forcedAsset) {
        tabsWrap.style.display = "none";
      } else if (hasOp) {
        tabsWrap.style.display = "flex";
        tabsWrap.innerHTML =
          "<button type='button' class='rr-fav-tab" + (state.activeModalTab === "all" ? " is-active" : "") + "' data-fav-tab='all'>전체 (" + allItems.length + ")</button>" +
          "<button type='button' class='rr-fav-tab" + (state.activeModalTab === "apt" ? " is-active" : "") + "' data-fav-tab='apt'>아파트 (" + allItems.filter(function (x) { return x.assetType !== "op"; }).length + ")</button>" +
          "<button type='button' class='rr-fav-tab" + (state.activeModalTab === "op" ? " is-active" : "") + "' data-fav-tab='op'>오피스텔 (" + allItems.filter(function (x) { return x.assetType === "op"; }).length + ")</button>";
        tabsWrap.querySelectorAll(".rr-fav-tab").forEach(function (btn) {
          btn.onclick = function () {
            state.activeModalTab = btn.getAttribute("data-fav-tab") || "all";
            renderFavoritesModalContent(backdrop);
          };
        });
      } else {
        state.activeModalTab = "all";
        tabsWrap.style.display = "none";
      }
    }

    var effectiveFilter = forcedAsset || state.activeModalTab;
    var filtered = allItems.filter(function (x) {
      if (effectiveFilter === "apt") return x.assetType !== "op";
      if (effectiveFilter === "op") return x.assetType === "op";
      return true;
    });

    if (filtered.length === 0) {
      var emptyTitle = effectiveFilter === "op" ? "저장된 즐겨찾기 오피스텔이 없어요" : "저장된 즐겨찾기 단지가 없어요";
      var emptyDesc = effectiveFilter === "op"
        ? "오피스텔 상세 화면 상단의 별표 버튼을 누르면<br>즐겨찾기 목록에서 바로 모아볼 수 있습니다."
        : "단지 상세 화면 상단의 별표 버튼을 누르면<br>즐겨찾기와 실거래, 랭커스톡 알림을 바로 설정할 수 있습니다.";
      body.innerHTML =
        "<div class='rr-fav-empty'>" +
        "  <div class='rr-fav-empty-title'>" + emptyTitle + "</div>" +
        "  <div class='rr-fav-empty-desc'>" + emptyDesc + "</div>" +
        "</div>";
      if (footerWrap) footerWrap.style.display = "none";
      return;
    }

    var briefingHelp = buildHelpTipButtonHtml(
      "월간 변화 브리핑 안내",
      "현재 최신 월간 데이터와 직전 월 데이터를 비교해 즐겨찾기 단지의 순위, 실거래, 입지 환경 변화를 요약해 드립니다."
    );
    var html = effectiveFilter === "op" ? [] : [
      "<div id='rrFavBriefingBox' class='rr-fav-briefing-box' style='display:none;'>",
      "  <div class='rr-fav-briefing-head'>",
      "    <div class='rr-fav-briefing-title'>이번 달 내 관심단지 변화 요약" + briefingHelp + "</div>",
      "  </div>",
      "  <div id='rrFavBriefingSub' class='rr-fav-briefing-sub'>변화 내역을 불러오는 중입니다...</div>",
      "</div>"
    ];

    var canReorder = filtered.length > 1;
    var subsetCodes = filtered.map(function (x) { return x.complexCode; });
    filtered.forEach(function (item, idx) {
      var regionText = [item.sidoLabel, item.gunguLabel].filter(Boolean).join(" ") || item.regionKey || "";
      var isOp = item.assetType === "op";
      var isFirst = idx === 0;
      var isLast = idx === filtered.length - 1;
      html.push([
        "<div class='rr-fav-card" + (canReorder ? " is-reorderable" : "") + "' data-fav-code='" + escapeHtml(item.complexCode) + "'" + (canReorder ? " draggable='true'" : "") + ">",
        "  <div class='rr-fav-card-top'>",
        "    <div class='rr-fav-card-main' data-fav-open='" + escapeHtml(item.complexCode) + "'>",
        "      <div class='rr-fav-card-name-row'>",
        "        <span class='rr-fav-card-name'>" + escapeHtml(item.complexName || item.complexCode) + "</span>",
        "        <span class='rr-fav-asset-tag" + (isOp ? " is-op" : "") + "'>" + (isOp ? "오피스텔" : "아파트") + "</span>",
        "      </div>",
        "      <div class='rr-fav-card-region'>" + escapeHtml(regionText) + "</div>",
        "      <div class='rr-fav-diff-chips' data-fav-diff-slot='" + escapeHtml(item.complexCode) + "'></div>",
        "    </div>",
        "    <div class='rr-fav-top-btns'>",
        (canReorder
          ? "      <div class='rr-fav-order-btns'>" +
            "        <button type='button' class='rr-fav-order-btn' data-fav-move-up='" + escapeHtml(item.complexCode) + "'" + (isFirst ? " disabled" : "") + " aria-label='위로 이동' title='위로 이동'><i class='fa-solid fa-chevron-up'></i></button>" +
            "        <button type='button' class='rr-fav-order-btn' data-fav-move-down='" + escapeHtml(item.complexCode) + "'" + (isLast ? " disabled" : "") + " aria-label='아래로 이동' title='아래로 이동'><i class='fa-solid fa-chevron-down'></i></button>" +
            "      </div>"
          : ""),
        "      <button type='button' class='rr-fav-remove-btn' data-fav-remove='" + escapeHtml(item.complexCode) + "'>해제</button>",
        "    </div>",
        "  </div>",
        "  <div class='rr-fav-card-controls'>",
        "    <div class='rr-fav-switches'>",
        "      <label class='rr-fav-switch-item'>",
        "        <span>실거래 알림</span>",
        "        <span class='rr-fav-mini-switch'>",
        "          <input type='checkbox' data-fav-alert-deal='" + escapeHtml(item.complexCode) + "'" + (item.alertEnabled ? " checked" : "") + ">",
        "          <span class='rr-fav-mini-slider'></span>",
        "        </span>",
        "      </label>",
        "      <label class='rr-fav-switch-item'>",
        "        <span>랭커스톡 알림</span>",
        "        <span class='rr-fav-mini-switch'>",
        "          <input type='checkbox' data-fav-alert-talk='" + escapeHtml(item.complexCode) + "'" + (item.talkAlertEnabled ? " checked" : "") + ">",
        "          <span class='rr-fav-mini-slider'></span>",
        "        </span>",
        "      </label>",
        "    </div>",
        "    <div class='rr-fav-card-actions'>",
        (!isOp
          ? "<button type='button' class='rr-fav-action-btn" + (isInCompareSlots(item.complexCode) ? " is-in-compare" : "") + "' data-fav-compare='" + escapeHtml(item.complexCode) + "'" + (isInCompareSlots(item.complexCode) ? " style='border-color:#e43b46;background:#fff1f2;color:#e43b46;'" : "") + ">" + (isInCompareSlots(item.complexCode) ? "비교함 담김" : "비교함 담기") + "</button>"
          : ""),
        "      <button type='button' class='rr-fav-action-btn' data-fav-goto='" + escapeHtml(item.complexCode) + "'>단지 보기</button>",
        "    </div>",
        "  </div>",
        "</div>"
      ].join(""));
    });

    body.innerHTML = html.join("");

    // 이벤트 바인딩
    body.querySelectorAll("[data-fav-open], [data-fav-goto]").forEach(function (el) {
      el.onclick = function () {
        var code = el.getAttribute("data-fav-open") || el.getAttribute("data-fav-goto");
        var target = getFavoriteItem(code);
        if (!target) return;
        closeFavoritesModal(backdrop, false);

        // 같은 지역 메인 화면에 이미 있으면 페이지 이동 없이 바로 해당 단지로 이동 + 모달 오픈 (#baseModal 중첩 방지)
        var isMain = (location.pathname === "/" || location.pathname === "/index.html");
        if (isMain && target.assetType !== "op" && typeof window.selectedSubRegion === "string" && window.selectedSubRegion === target.regionKey && typeof window.searchAndShow === "function" && typeof window.showDetail === "function") {
          var openTargetComplex = function () {
            try {
              var idx = window.searchAndShow(target.complexCode);
              if (idx < 0 && window.aptData && Array.isArray(window.aptData.data)) {
                var resolved = resolveInRegionData(target, window.aptData.data);
                if (resolved) idx = resolved.index;
              }
              if (idx >= 0) {
                window.showDetail(idx, true);
                return;
              }
              notifyToast("info", "현재 월 데이터에서 '" + target.complexName + "' 단지를 찾을 수 없어요.");
              return;
            } catch (_) {}
            try {
              sessionStorage.setItem("rr_nav_target_v1", JSON.stringify({ reg: target.sido, sub: target.regionKey, code: target.complexCode, name: target.complexName }));
              window.location.href = "/";
            } catch (_) {
              window.location.href = buildComplexUrl(target);
            }
          };
          var baseModalEl = document.getElementById("baseModal");
          if (baseModalEl && baseModalEl.classList.contains("show") && typeof window.$ === "function") {
            try { window.$("#baseModal").modal("hide"); } catch (_) {}
            setTimeout(openTargetComplex, 240);
          } else {
            setTimeout(openTargetComplex, 120);
          }
          return;
        }
        if (target.assetType !== "op") {
          try {
            sessionStorage.setItem("rr_nav_target_v1", JSON.stringify({ reg: target.sido, sub: target.regionKey, code: target.complexCode }));
            window.location.href = "/";
            return;
          } catch (_) {}
        }
        window.location.href = buildComplexUrl(target);
      };
    });

    body.querySelectorAll("[data-fav-remove]").forEach(function (btn) {
      btn.onclick = function () {
        var code = btn.getAttribute("data-fav-remove");
        var target = getFavoriteItem(code);
        removeFavorite(code).then(function () {
          if (target) notifyToast("info", "'" + target.complexName + "' 즐겨찾기를 해제했어요.");
          renderFavoritesModalContent(backdrop);
        });
      };
    });

    if (canReorder) {
      body.querySelectorAll("[data-fav-move-up]").forEach(function (btn) {
        btn.onclick = function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var code = btn.getAttribute("data-fav-move-up");
          var curIdx = subsetCodes.indexOf(code);
          if (curIdx > 0 && moveFavoriteInSubset(subsetCodes, code, curIdx - 1)) {
            renderFavoritesModalContent(backdrop);
          }
        };
      });
      body.querySelectorAll("[data-fav-move-down]").forEach(function (btn) {
        btn.onclick = function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var code = btn.getAttribute("data-fav-move-down");
          var curIdx = subsetCodes.indexOf(code);
          if (curIdx >= 0 && curIdx < subsetCodes.length - 1 && moveFavoriteInSubset(subsetCodes, code, curIdx + 1)) {
            renderFavoritesModalContent(backdrop);
          }
        };
      });

      var draggedCode = null;
      body.querySelectorAll(".rr-fav-card.is-reorderable").forEach(function (card) {
        card.addEventListener("dragstart", function (ev) {
          draggedCode = card.getAttribute("data-fav-code");
          card.classList.add("is-dragging");
          if (ev.dataTransfer) {
            ev.dataTransfer.effectAllowed = "move";
            try { ev.dataTransfer.setData("text/plain", draggedCode || ""); } catch (_) {}
          }
        });
        card.addEventListener("dragend", function () {
          draggedCode = null;
          card.classList.remove("is-dragging");
          body.querySelectorAll(".rr-fav-card.is-drag-over").forEach(function (c) { c.classList.remove("is-drag-over"); });
        });
        card.addEventListener("dragover", function (ev) {
          if (!draggedCode) return;
          var overCode = card.getAttribute("data-fav-code");
          if (overCode && overCode !== draggedCode) {
            ev.preventDefault();
            if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
            card.classList.add("is-drag-over");
          }
        });
        card.addEventListener("dragleave", function () {
          card.classList.remove("is-drag-over");
        });
        card.addEventListener("drop", function (ev) {
          ev.preventDefault();
          card.classList.remove("is-drag-over");
          var targetCode = card.getAttribute("data-fav-code");
          if (!draggedCode || !targetCode || draggedCode === targetCode) return;
          var targetIdx = subsetCodes.indexOf(targetCode);
          if (targetIdx >= 0 && moveFavoriteInSubset(subsetCodes, draggedCode, targetIdx)) {
            renderFavoritesModalContent(backdrop);
          }
        });
      });
    }

    body.querySelectorAll("[data-fav-alert-deal]").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var code = inp.getAttribute("data-fav-alert-deal");
        updateComplexAlerts(code, { alertEnabled: inp.checked });
      });
    });

    body.querySelectorAll("[data-fav-alert-talk]").forEach(function (inp) {
      inp.addEventListener("change", function () {
        var code = inp.getAttribute("data-fav-alert-talk");
        updateComplexAlerts(code, { talkAlertEnabled: inp.checked });
      });
    });

    body.querySelectorAll("[data-fav-compare]").forEach(function (btn) {
      btn.onclick = function () {
        var code = btn.getAttribute("data-fav-compare");
        var target = getFavoriteItem(code);
        if (!target) return;
        var slots = loadCompareSlots();
        var exists = slots.some(function (s) { return s && String(s.code) === String(target.complexCode); });
        if (exists) {
          slots = slots.filter(function (s) { return !s || String(s.code) !== String(target.complexCode); });
          saveCompareSlots(slots);
          notifyToast("info", "'" + target.complexName + "'을 비교함에서 뺐어요.");
        } else {
          if (slots.length >= 5) {
            notifyToast("info", "단지 비교함은 최대 5개까지 담을 수 있어요.");
            return;
          }
          slots.push({
            code: target.complexCode,
            name: target.complexName,
            gungu: target.regionKey,
            sido: target.sido
          });
          saveCompareSlots(slots);
          notifyToast("success", "'" + target.complexName + "'을 비교함에 담았습니다. 단지 비교 시 비교함에 담긴 단지는 상시 비교단지로 함께 표시됩니다.");
        }
        renderFavoritesModalContent(backdrop);
      };
    });

    var aptItems = filtered.filter(function (x) { return x.assetType !== "op"; });
    var curCompareSlots = loadCompareSlots();
    if (footerWrap) {
      if (aptItems.length > 0) {
        footerWrap.style.display = "flex";
        var cmpBtnLabel = curCompareSlots.length > 0
          ? ("단지 비교 (" + curCompareSlots.length + ")")
          : "관심단지 비교";
        footerWrap.innerHTML =
          "<div class='rr-fav-footer-actions'>" +
          "  <button type='button' id='rrFavRunCompareBtn' class='rr-fav-footer-btn is-primary'>" + cmpBtnLabel + "</button>" +
          (curCompareSlots.length > 0
            ? "  <button type='button' id='rrFavClearCompareBtn' class='rr-fav-footer-btn'>비교함 비우기</button>"
            : "") +
          "</div>" +
          (curCompareSlots.length > 0
            ? "<div class='rr-fav-footer-note'>비교함에 담긴 단지는 다른 단지에서 비교하기를 열 때도 상시 비교단지로 포함됩니다.</div>"
            : "");

        var cmpClearBtn = footerWrap.querySelector("#rrFavClearCompareBtn");
        if (cmpClearBtn) {
          cmpClearBtn.onclick = function () {
            saveCompareSlots([]);
            notifyToast("info", "비교함을 비웠어요.");
            renderFavoritesModalContent(backdrop);
          };
        }

        var cmpRunBtn = footerWrap.querySelector("#rrFavRunCompareBtn");
        if (cmpRunBtn) {
          cmpRunBtn.onclick = function () {
            var slotsToRun = loadCompareSlots();
            if (slotsToRun.length === 0) {
              slotsToRun = aptItems.slice(0, 5).map(function (x) {
                return { code: x.complexCode, name: x.complexName, gungu: x.regionKey, sido: x.sido };
              });
            }
            if (slotsToRun.length === 0) {
              notifyToast("info", "비교할 아파트를 먼저 비교함에 담아 주세요.");
              return;
            }
            closeFavoritesModal(backdrop, false);
            if (typeof window.openCompareWithSlots === "function") {
              setTimeout(function () { window.openCompareWithSlots(slotsToRun); }, 150);
            } else {
              saveCompareSlots(slotsToRun);
              try { sessionStorage.setItem("rr_open_compare_fav_v1", "1"); } catch (_) {}
              window.location.href = "/";
            }
          };
        }
      } else {
        footerWrap.style.display = "none";
      }
    }

    // 월간 변화 브리핑 모듈이 있으면 비동기 하이드레이션
    if (window.RealrankusMonthlyDiff && typeof window.RealrankusMonthlyDiff.hydrateFavoritesModal === "function") {
      window.RealrankusMonthlyDiff.hydrateFavoritesModal(backdrop, aptItems);
    }
  }

  function openFavoritesModal() {
    var uid = state.uid || getCurrentUid();
    if (!uid) {
      promptLogin(function () { openFavoritesModal(); });
      return;
    }
    if (document.getElementById("rrFavBackdrop")) return;
    isFavModalClosing = false;

    var backdrop = document.createElement("div");
    backdrop.id = "rrFavBackdrop";
    backdrop.className = "rr-fav-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");

    backdrop.innerHTML = [
      "<div class='rr-fav-modal'>",
      "  <div class='rr-fav-header'>",
      "    <div class='rr-fav-title-wrap'>",
      "      <h3 class='rr-fav-title'>즐겨찾기 단지</h3>",
      "      <span id='rrFavCountPill' class='rr-fav-count-pill'>0 / " + MAX_FAVORITES + "</span>",
      "    </div>",
      "    <div class='rr-fav-header-right'>",
      "      <button type='button' id='rrFavGlobalAlertBtn' class='rr-fav-global-alert-btn'>전체 알림 설정</button>",
      "      <button type='button' class='rr-fav-close' aria-label='닫기'>&times;</button>",
      "    </div>",
      "  </div>",
      "  <div id='rrFavTabs' class='rr-fav-tabs' style='display:none;'></div>",
      "  <div id='rrFavBody' class='rr-fav-body'></div>",
      "  <div id='rrFavFooter' class='rr-fav-footer' style='display:none;'></div>",
      "</div>"
    ].join("");

    backdrop.querySelector(".rr-fav-close").onclick = function () { closeFavoritesModal(backdrop, false); };
    backdrop.querySelector("#rrFavGlobalAlertBtn").onclick = function () {
      closeFavoritesModal(backdrop, false);
      if (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.openUnifiedSettingsModal === "function") {
        window.RealrankusPersonalization.openUnifiedSettingsModal("alerts");
      } else if (typeof window.openAppNotificationSettingsModal === "function") {
        window.openAppNotificationSettingsModal();
      }
    };
    backdrop.addEventListener("click", function (ev) {
      if (ev.target === backdrop) closeFavoritesModal(backdrop, false);
    });

    if (window.history && typeof window.history.pushState === "function") {
      try { window.history.pushState({ rrFavModalOpen: true }, "", ""); } catch (_) {}
    }

    document.body.appendChild(backdrop);
    renderFavoritesModalContent(backdrop);
    void backdrop.offsetHeight;
    backdrop.classList.add("is-open");
  }

  window.addEventListener("popstate", function () {
    var openEl = document.getElementById("rrFavBackdrop");
    if (openEl) closeFavoritesModal(openEl, true);
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") {
      hideTooltip();
      var cpxAlert = document.getElementById("rrCpxAlertBackdrop");
      if (cpxAlert && cpxAlert.parentNode) {
        cpxAlert.parentNode.removeChild(cpxAlert);
        return;
      }
      var openEl = document.getElementById("rrFavBackdrop");
      if (openEl) closeFavoritesModal(openEl, false);
    }
  });

  /* ========== 최근 본 단지 / 최근 검색어 기록 헬퍼 (Phase 3-8 기반) ========== */
  function recordRecentComplex(meta) {
    if (!meta || !meta.complexCode) return;
    var code = String(meta.complexCode).trim();
    var list = (state.prefs.recentComplexes || []).filter(function (x) {
      return x && String(x.complexCode) !== code;
    });
    list.unshift({
      assetType: meta.assetType === "op" ? "op" : "apt",
      complexCode: code,
      complexName: String(meta.complexName || ""),
      regionKey: String(meta.regionKey || ""),
      sido: String(meta.sido || ""),
      sidoLabel: String(meta.sidoLabel || ""),
      gunguLabel: String(meta.gunguLabel || ""),
      viewedAt: Date.now()
    });
    savePrefsToFirestore({ recentComplexes: list.slice(0, 30) });
  }

  function recordRecentSearch(keyword) {
    var kw = String(keyword || "").trim();
    if (!kw) return;
    var list = (state.prefs.recentSearches || []).filter(function (x) { return x !== kw; });
    list.unshift(kw);
    savePrefsToFirestore({ recentSearches: list.slice(0, 20) });
  }

  /* ========== 초기화 & Auth 바인딩 ========== */
  function init() {
    loadLocalPrefsCache();

    var bindAuth = function () {
      if (typeof firebase === "undefined" || !firebase.auth) return false;
      try {
        firebase.auth().onAuthStateChanged(function (user) {
          var nextUid = user && user.uid ? String(user.uid).trim() : null;
          state.uid = nextUid;
          if (!nextUid) {
            state.loadedUid = null;
            applyFavoritesArray([], true);
            return;
          }
          if (state.loadedUid !== nextUid) {
            state.loadedUid = nextUid;
            syncFromFirestore(nextUid).then(function () {
              if (typeof state.pendingAuthAction === "function") {
                var fn = state.pendingAuthAction;
                state.pendingAuthAction = null;
                try { fn(); } catch (_) {}
              }
            });
          }
        });
        return true;
      } catch (_) {
        return false;
      }
    };

    if (!bindAuth()) {
      var retries = 0;
      var timer = setInterval(function () {
        retries += 1;
        if (bindAuth() || retries > 25) clearInterval(timer);
      }, 250);
    }

    var profileEl = document.getElementById("offcanvasProfile");
    if (profileEl) {
      profileEl.addEventListener("show.bs.offcanvas", function () {
        updateOffcanvasFavoritesBadge();
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.RealrankusTooltip = {
    show: showTooltip,
    hide: hideTooltip,
    buttonHtml: buildHelpTipButtonHtml
  };

  window.RealrankusPrefs = {
    get: function () { return clonePrefs(state.prefs); },
    update: savePrefsToFirestore,
    onChange: function (fn) { if (typeof fn === "function") state.prefsListeners.push(fn); },
    recordRecentComplex: recordRecentComplex,
    recordRecentSearch: recordRecentSearch
  };

  function renderFavoritesInto(containerEl, onCloseHost, options) {
    if (!containerEl) return;
    containerEl.innerHTML =
      "<div id='rrFavTabs' class='rr-fav-tabs' style='display:none;padding:0 0 10px 0;'></div>" +
      "<div id='rrFavBody' style='display:flex;flex-direction:column;gap:12px;'></div>" +
      "<div id='rrFavFooter' class='rr-fav-footer' style='display:none;margin-top:12px;border-radius:12px;border:1px solid #e2e8f0;'></div>";

    var fakeBackdrop = {
      querySelector: function (sel) { return containerEl.querySelector(sel); },
      querySelectorAll: function (sel) { return containerEl.querySelectorAll(sel); },
      _isEmbedded: true,
      _closeHost: onCloseHost,
      _assetFilter: (options && options.assetFilter) ? String(options.assetFilter) : null
    };
    renderFavoritesModalContent(fakeBackdrop);
  }

  window.RealrankusFavorites = {
    MAX_FAVORITES: MAX_FAVORITES,
    isFavorite: isFavorite,
    getItem: getFavoriteItem,
    getAll: function () { return state.favoritesList.slice(); },
    add: addFavorite,
    remove: removeFavorite,
    toggle: toggleFavorite,
    updateAlerts: updateComplexAlerts,
    migrateCode: migrateFavoriteCode,
    findByNameInRegion: findByNameInRegion,
    resolveInRegionData: resolveInRegionData,
    normalizeComplexName: normalizeComplexName,
    mountComplexModalActions: mountComplexModalActions,
    openComplexAlertPanel: openComplexAlertPanel,
    openModal: openFavoritesModal,
    renderInto: renderFavoritesInto,
    updateBadge: updateOffcanvasFavoritesBadge,
    onChange: function (fn) { if (typeof fn === "function") state.listeners.push(fn); }
  };
})();
