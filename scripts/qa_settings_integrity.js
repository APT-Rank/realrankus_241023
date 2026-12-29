#!/usr/bin/env node
/**
 * RealRankus Settings Integrity & Runtime Application QA Suite
 *
 * Verifies:
 *  1. Schema Parity: DEFAULT_PREFS.serviceSettings / cloneServiceSettings() vs getServiceSettings()
 *  2. Firestore Serialization Safety: zero nested arrays, lossless priceFav & serviceSettings round-trip
 *  3. Cross-Service Hook & DOM Target Existence (Desktop + Mobile HTML & JS)
 *  4. Cache-Busting Version Parity across all 13 HTML entrypoints
 *  5. Notification Setting Key Parity across all 3 scopes ("all" | "apt" | "price")
 *  6. Simulated Runtime Persistence & Boot Application in Node VM sandbox
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const failures = [];
const warnings = [];
let passCount = 0;

function pass(msg) {
  passCount++;
  console.log("  [PASS] " + msg);
}
function fail(msg) {
  failures.push(msg);
  console.error("  [FAIL] " + msg);
}
function warn(msg) {
  warnings.push(msg);
  console.warn("  [WARN] " + msg);
}
function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function hasNestedArray(val, insideArray) {
  if (val === null || typeof val !== "object") return false;
  if (Array.isArray(val)) {
    if (insideArray) return true;
    return val.some((item) => hasNestedArray(item, true));
  }
  return Object.keys(val).some((k) => hasNestedArray(val[k], false));
}

/* ============================================================
 * 1. Cross-Service DOM ID & Global Function Target Verification
 * ============================================================ */
console.log("\n=== 1. Cross-Service Hook & DOM Target Verification ===");

const SERVICE_TARGETS = [
  {
    name: "아파트분석 (index.html + js/app_main.js)",
    files: ["index.html", "js/app_main.js", "js/sort.js", "js/search.js", "js/rearrange.js", "js/map_control.js"],
    patterns: [
      { label: "#sido", re: /id=["']sido["']/ },
      { label: "#gungu", re: /id=["']gungu["']/ },
      { label: "#dataList", re: /id=["']dataList["']/ },
      { label: "applySorting()", re: /function\s+applySorting\s*\(/ },
      { label: "showWeight()", re: /function\s+showWeight\s*\(/ },
      { label: "rearrange()", re: /function\s+rearrange\s*\(/ },
      { label: "aptSearch()", re: /function\s+aptSearch\s*\(/ },
      { label: "updateTable()", re: /function\s+updateTable\s*\(/ },
      { label: "refreshMapComplexScores()", re: /(function\s+refreshMapComplexScores|window\.refreshMapComplexScores\s*=)/ }
    ]
  },
  {
    name: "실거래가 (price/index.html)",
    files: ["price/index.html"],
    patterns: [
      { label: "#sido", re: /id=["']sido["']/ },
      { label: "#gungu", re: /id=["']gungu["']/ },
      { label: "#rearrangeAll", re: /id=['"]rearrangeAll['"]/ },
      { label: "#rearrangeHigher", re: /id=['"]rearrangeHigher['"]/ },
      { label: "#rearrangeLower", re: /id=['"]rearrangeLower['"]/ },
      { label: "#rearrangeHighest", re: /id=['"]rearrangeHighest['"]/ },
      { label: "#rearrangeLowest", re: /id=['"]rearrangeLowest['"]/ },
      { label: "simple_and_detail()", re: /function\s+simple_and_detail\s*\(/ },
      { label: "optionChange()", re: /function\s+optionChange\s*\(/ },
      { label: "updateRegion()", re: /function\s+updateRegion\s*\(/ }
    ]
  },
  {
    name: "지역분석 Desktop (biz/index.html + biz/*.js)",
    files: ["biz/index.html", "biz/biz_map.js"],
    optionalFiles: ["biz/biz_chart.js", "biz/biz_main.js"],
    patterns: [
      { label: "#sido", re: /id=["']sido["']/ },
      { label: "#gungu", re: /id=["']gungu["']/ },
      { label: "bizSetPalette()", re: /(function\s+bizSetPalette|window\.bizSetPalette\s*=)/ },
      { label: "optionChange()", re: /function\s+optionChange\s*\(/ },
      { label: "updateRegion()", re: /function\s+updateRegion\s*\(/ }
    ]
  },
  {
    name: "지역분석 Mobile (biz/index_m.html + biz/*.js)",
    files: ["biz/index_m.html", "biz/biz_map.js"],
    patterns: [
      { label: "#sido", re: /id=["']sido["']/ },
      { label: "#gungu", re: /id=["']gungu["']/ },
      { label: "bizSetPalette()", re: /(function\s+bizSetPalette|window\.bizSetPalette\s*=)/ },
      { label: "optionChange()", re: /function\s+optionChange\s*\(/ },
      { label: "updateRegion()", re: /function\s+updateRegion\s*\(/ }
    ]
  },
  {
    name: "급지표 Desktop & Mobile (cityclass/*)",
    files: ["cityclass/index.html", "cityclass/index_m.html", "cityclass/region_class.js", "cityclass/regionMap_class.js"],
    patterns: [
      { label: "#menu_select_price", re: /id=['"]menu_select_price['"]/ },
      { label: "#menu_select_balanced", re: /id=['"]menu_select_balanced['"]/ },
      { label: "#menu_select_edu", re: /id=['"]menu_select_edu['"]/ },
      { label: "#menu_select_infra", re: /id=['"]menu_select_infra['"]/ },
      { label: "#menu_select_living", re: /id=['"]menu_select_living['"]/ },
      { label: "#menu_select_trans", re: /id=['"]menu_select_trans['"]/ },
      { label: "change_menu()", re: /function\s+change_menu\s*\(/ },
      { label: "ccMoveToRegion()", re: /window\.ccMoveToRegion\s*=/ },
      { label: "ccResolvePreferredStartCenter()", re: /window\.ccResolvePreferredStartCenter\s*=/ }
    ]
  },
  {
    name: "테마검색 (theme/index.html)",
    files: ["theme/index.html"],
    patterns: [
      { label: "#sido", re: /id=["']sido["']/ },
      { label: "#gungu", re: /id=["']gungu["']/ },
      { label: "#theme", re: /id=["']theme["']/ },
      { label: "#themeDataList", re: /id=["']themeDataList["']/ },
      { label: "selectThemeFromPicker()", re: /function\s+selectThemeFromPicker\s*\(/ },
      { label: "updateTheme()", re: /function\s+updateTheme\s*\(/ },
      { label: "optionChange()", re: /function\s+optionChange\s*\(/ },
      { label: "updateRegion()", re: /function\s+updateRegion\s*\(/ },
      { label: "boot rr_service_settings_v1 read", re: /rr_service_settings_v1/ }
    ]
  },
  {
    name: "뉴스 (newsinfo/index.html)",
    files: ["newsinfo/index.html"],
    patterns: [
      { label: ".news-topic-tab[data-cat='all']", re: /class="news-topic-tab[^"]*"\s+data-cat="all"/ },
      { label: ".news-topic-tab[data-cat='real_estate']", re: /data-cat="real_estate"/ },
      { label: ".news-topic-tab[data-cat='presale']", re: /data-cat="presale"/ },
      { label: ".news-topic-tab[data-cat='policy']", re: /data-cat="policy"/ },
      { label: ".news-topic-tab[data-cat='macro']", re: /data-cat="macro"/ },
      { label: ".news-topic-tab[data-cat='market']", re: /data-cat="market"/ },
      { label: ".news-topic-tab[data-cat='world']", re: /data-cat="world"/ },
      { label: "#rrNewsInterestToggle", re: /id=['"]rrNewsInterestToggle['"]/ },
      { label: "window.rrSetNewsInterestOnly", re: /window\.rrSetNewsInterestOnly\s*=/ },
      { label: "window.rrRefreshNewsInterestUi", re: /window\.rrRefreshNewsInterestUi\s*=/ }
    ]
  },
  {
    name: "분양가계산 (priceCal/index.html)",
    files: ["priceCal/index.html"],
    patterns: [
      { label: "#sido", re: /id=["']sido["']/ },
      { label: "#gungu", re: /id=["']gungu["']/ },
      { label: "#chkExcludeRecon", re: /id=["']chkExcludeRecon["']/ },
      { label: "#housingPrice_sel", re: /id=["']housingPrice_sel["']/ },
      { label: "#CPI_sel", re: /id=["']CPI_sel["']/ },
      { label: "#DEP_sel", re: /id=["']DEP_sel["']/ },
      { label: "setAvgMode()", re: /function\s+setAvgMode\s*\(/ },
      { label: "setTargetPyeong()", re: /function\s+setTargetPyeong\s*\(/ },
      { label: "setTargetHouseholds()", re: /function\s+setTargetHouseholds\s*\(/ },
      { label: "onTargetCriteriaChanged()", re: /function\s+onTargetCriteriaChanged\s*\(/ },
      { label: "onHousingOptionChange()", re: /function\s+onHousingOptionChange\s*\(/ },
      { label: "onCpiOptionChange()", re: /function\s+onCpiOptionChange\s*\(/ },
      { label: "onDepOptionChange()", re: /function\s+onDepOptionChange\s*\(/ },
      { label: "onSidoChange()", re: /function\s+onSidoChange\s*\(/ },
      { label: "onGunguChange()", re: /function\s+onGunguChange\s*\(/ }
    ]
  },
  {
    name: "오피스텔분석 (op/index.html + op/* + js/sort_op.js)",
    files: ["op/index.html", "js/sort_op.js", "op/search_op_v2.js", "js/rearrange.js"],
    patterns: [
      { label: "#sido", re: /id=["']sido["']/ },
      { label: "#gungu", re: /id=["']gungu["']/ },
      { label: "#dataList", re: /id=["']dataList["']/ },
      { label: "showWeight()", re: /function\s+showWeight\s*\(/ },
      { label: "rearrange()", re: /function\s+rearrange\s*\(/ },
      { label: "aptSearch()", re: /function\s+aptSearch\s*\(/ },
      { label: "updateTable()", re: /function\s+updateTable\s*\(/ },
      { label: "optionChange()", re: /function\s+optionChange\s*\(/ },
      { label: "updateRegion()", re: /function\s+updateRegion\s*\(/ }
    ]
  }
];

// Discover biz palette script if biz/biz_map.js doesn't exist
const bizDirFiles = fs.existsSync(path.join(ROOT, "biz"))
  ? fs.readdirSync(path.join(ROOT, "biz")).filter((f) => f.endsWith(".js")).map((f) => "biz/" + f)
  : [];

for (const svc of SERVICE_TARGETS) {
  let targetFiles = svc.files.slice();
  if (svc.name.startsWith("지역분석")) {
    targetFiles = [svc.files[0]].concat(bizDirFiles);
  }
  const combined = targetFiles
    .filter((f) => fs.existsSync(path.join(ROOT, f)))
    .map((f) => read(f))
    .join("\n");

  const missing = [];
  for (const p of svc.patterns) {
    if (!p.re.test(combined)) missing.push(p.label);
  }
  if (missing.length === 0) {
    pass(svc.name + " (" + svc.patterns.length + " hooks/DOM targets verified)");
  } else {
    fail(svc.name + " missing hooks/DOM targets: " + missing.join(", "));
  }
}

/* ============================================================
 * 2. Cache-Busting Version Parity Across All 13 HTML Entrypoints
 * ============================================================ */
console.log("\n=== 2. Cache-Busting Version Parity ===");

const HTML_FILES = [
  "index.html", "en/index.html", "price/index.html",
  "biz/index.html", "biz/index_m.html",
  "cityclass/index.html", "cityclass/index_m.html",
  "moneyflow/index.html", "moneyflow/index_m.html",
  "theme/index.html", "newsinfo/index.html",
  "priceCal/index.html", "op/index.html"
];

const TRACKED_ASSETS = [
  "user_personalization.js",
  "user_favorites_manager.js",
  "app_notification_settings.js",
  "user_favorites.css"
];

for (const asset of TRACKED_ASSETS) {
  const versionMap = {};
  const missingIn = [];
  const re = new RegExp(asset.replace(".", "\\.") + "\\?v=([^\"'\\s>]+)");
  for (const htmlFile of HTML_FILES) {
    const content = read(htmlFile);
    const m = content.match(re);
    if (!m) {
      missingIn.push(htmlFile);
    } else {
      versionMap[m[1]] = versionMap[m[1]] || [];
      versionMap[m[1]].push(htmlFile);
    }
  }
  const versions = Object.keys(versionMap);
  if (missingIn.length > 0) {
    fail(asset + " missing in: " + missingIn.join(", "));
  } else if (versions.length > 1) {
    fail(asset + " version mismatch across HTML files: " + JSON.stringify(versionMap));
  } else {
    pass(asset + " unified at v=" + versions[0] + " across all " + HTML_FILES.length + " pages");
  }
}

/* ============================================================
 * 3. Notification Key Parity Check
 * ============================================================ */
console.log("\n=== 3. Notification Setting Key Parity ===");

const notiSrc = read("js/app_notification_settings.js");
const defaultStateMatch = notiSrc.match(/var DEFAULT_STATE\s*=\s*\{[\s\S]*?prefs:\s*\{([\s\S]*?)\}\s*\};/);
if (!defaultStateMatch) {
  fail("Could not parse DEFAULT_STATE in js/app_notification_settings.js");
} else {
  const defKeys = new Set();
  for (const m of defaultStateMatch[1].matchAll(/([a-zA-Z0-9_]+)\s*:/g)) {
    defKeys.add(m[1]);
  }
  const allowedExtra = new Set(["masterEnabled", "price_push_direct"]);
  const usedKeys = new Set();
  for (const m of notiSrc.matchAll(/makeRow\(\s*["']([^"']+)["']/g)) {
    usedKeys.add(m[1]);
  }
  const unknown = [...usedKeys].filter((k) => !defKeys.has(k) && !allowedExtra.has(k));
  const unused = [...defKeys].filter((k) => !usedKeys.has(k));
  if (unknown.length > 0) {
    fail("Notification rows referencing undefined pref keys: " + unknown.join(", "));
  } else if (unused.length > 0) {
    warn("Notification DEFAULT_STATE keys not rendered in UI: " + unused.join(", "));
  } else {
    pass("All " + usedKeys.size + " notification row keys match DEFAULT_STATE.prefs");
  }
}

/* ============================================================
 * 4. Runtime VM Sandbox: Schema Parity, Persistence, Firestore
 *    Safety, Reload Round-Trip & Modal Render Smoke Test
 * ============================================================ */
console.log("\n=== 4. Runtime VM Sandbox (Persistence, Schema, Firestore & Boot) ===");

function createMockElement(tag) {
  const attrs = {};
  const listeners = {};
  const classes = new Set();
  const el = {
    tagName: (tag || "DIV").toUpperCase(),
    id: "",
    innerHTML: "",
    textContent: "",
    value: "",
    checked: false,
    disabled: false,
    style: { setProperty() {} },
    children: [],
    parentNode: null,
    classList: {
      add(...cs) { cs.forEach((c) => classes.add(c)); },
      remove(...cs) { cs.forEach((c) => classes.delete(c)); },
      toggle(c, force) {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c); else classes.add(c);
        } else if (force) classes.add(c); else classes.delete(c);
      },
      contains(c) { return classes.has(c); }
    },
    setAttribute(k, v) { attrs[k] = String(v); if (k === "id") el.id = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
    addEventListener(ev, fn) { listeners[ev] = listeners[ev] || []; listeners[ev].push(fn); },
    removeEventListener() {},
    appendChild(child) { if (child) { child.parentNode = el; el.children.push(child); } return child; },
    removeChild(child) { const i = el.children.indexOf(child); if (i >= 0) el.children.splice(i, 1); },
    insertBefore(child) { return el.appendChild(child); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    focus() {},
    blur() {},
    click() {},
    dispatchEvent() {},
    get offsetHeight() { return 100; }
  };
  return el;
}

function buildSandbox(initialStorage, pathname, mockFirestoreState) {
  const storage = Object.assign({}, initialStorage || {});
  const localStorage = {
    getItem(k) { return Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null; },
    setItem(k, v) { storage[k] = String(v); },
    removeItem(k) { delete storage[k]; }
  };
  const sessionStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };

  const lastFirestoreWrites = [];
  const authListeners = [];
  const docById = {};
  const body = createMockElement("body");
  const head = createMockElement("head");

  const document = {
    readyState: "complete",
    body,
    head,
    documentElement: { clientWidth: 1280, clientHeight: 800 },
    createElement: createMockElement,
    getElementById(id) { return docById[id] || null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {}
  };

  const firebase = {
    apps: [{}],
    auth() {
      return {
        currentUser: mockFirestoreState && mockFirestoreState.uid
          ? { uid: mockFirestoreState.uid, email: "qa@realrankus.com" }
          : null,
        onAuthStateChanged(fn) {
          authListeners.push(fn);
          if (mockFirestoreState && mockFirestoreState.uid) {
            fn({ uid: mockFirestoreState.uid, email: "qa@realrankus.com" });
          }
        }
      };
    },
    firestore: Object.assign(
      function () {
        return {
          collection(col) {
            return {
              where() {
                return {
                  get() { return Promise.resolve({ forEach() {} }); }
                };
              },
              doc(id) {
                return {
                  get() {
                    if (col === "user_preferences" && mockFirestoreState && mockFirestoreState.remotePrefs) {
                      return Promise.resolve({ exists: true, data: () => mockFirestoreState.remotePrefs });
                    }
                    return Promise.resolve({ exists: false, data: () => ({}) });
                  },
                  set(payload) {
                    lastFirestoreWrites.push({ col, id, payload });
                    if (hasNestedArray(payload, false)) {
                      return Promise.reject(new Error("Nested arrays are not supported"));
                    }
                    return Promise.resolve();
                  }
                };
              }
            };
          }
        };
      },
      { FieldValue: { serverTimestamp: () => "__SERVER_TS__" } }
    )
  };

  const sandbox = {
    console,
    Date,
    Math,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    RegExp,
    Error,
    Promise,
    URLSearchParams,
    encodeURIComponent,
    decodeURIComponent,
    parseFloat,
    parseInt,
    isNaN,
    setTimeout(fn) { return 1; },
    clearTimeout() {},
    setInterval() { return 1; },
    clearInterval() {},
    localStorage,
    sessionStorage,
    document,
    navigator: { userAgent: "Mozilla/5.0" },
    location: { pathname: pathname || "/", search: "", href: "https://www.realrankus.com" + (pathname || "/") },
    history: { state: null, pushState() {}, back() {} },
    matchMedia: () => ({ matches: false }),
    firebase,
    addEventListener() {},
    __storage: storage,
    __writes: lastFirestoreWrites,
    __docById: docById
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(read("js/user_favorites_manager.js"), ctx, { filename: "user_favorites_manager.js" });
  vm.runInContext(read("js/app_notification_settings.js"), ctx, { filename: "app_notification_settings.js" });
  vm.runInContext(read("js/user_personalization.js"), ctx, { filename: "user_personalization.js" });

  return { sandbox, ctx, storage, lastFirestoreWrites };
}

(async function runRuntimeQa() {
  try {
    // 4a. Schema Parity + Round-Trip Persistence across ALL 7 serviceSettings groups
    const env1 = buildSandbox({}, "/", { uid: "qa_uid_1" });
    const pers1 = env1.sandbox.RealrankusPersonalization;
    const prefsApi1 = env1.sandbox.RealrankusPrefs;

    const testMutations = {
      price: { regionMode: "custom", customReg: "Gyeonggi", customSub: "4146500000_Gyeonggi_Yonginsi_Suji", defaultFilter: "rearrangeHighest", listStyle: "simple" },
      biz: { palette: "editorial", regionMode: "korea", customReg: "Seoul", customSub: "1168000000_Seoul_Gangnam" },
      cityclass: { defaultTab: "menu_select_edu", regionMode: "custom", customReg: "Gyeonggi", customSub: "4113500000_Gyeonggi_Seongnamsi_Bundang", customSidoLabel: "경기도", customGunguLabel: "성남시 분당구" },
      theme: { defaultTheme: "budgetRank", regionMode: "home", customReg: "Seoul", customSub: "1165000000_Seoul_Seocho", applyBudget: true },
      news: { defaultCategory: "policy", defaultKeywordOnly: true },
      priceCal: { avgMode: "weighted", targetPyeong: 45, targetHouseholds: 1000, excludeRecon: false, housingOpt: "Housing_OECD", cpiOpt: "CPI_US", depOpt: "DEP_CUSTOM", regionMode: "custom", customReg: "Seoul", customSub: "1171000000_Seoul_Songpa" },
      op: { viewMode: "fav", regionMode: "home", customReg: "Seoul", customSub: "1168000000_Seoul_Gangnam", sortPreset: "sortCustom", customWeights: { l: 80, t: 40, i: 60, e: 20 } }
    };

    for (const [svcKey, patch] of Object.entries(testMutations)) {
      pers1.patchServiceSettings(svcKey, patch);
    }

    // Also test priceFav nested-array safety
    prefsApi1.update({
      priceFav: [
        ["lv2", "4146500000_Gyeonggi_Yonginsi_Suji", "경기도 용인시 수지구"],
        ["lv1", "1100000000_Seoul", "서울시 전체"]
      ]
    });

    // Verify zero nested arrays in ANY Firestore write
    const badWrites = env1.lastFirestoreWrites.filter((w) => hasNestedArray(w.payload, false));
    if (badWrites.length > 0) {
      fail("Firestore write contained nested array! " + JSON.stringify(badWrites[0]));
    } else {
      pass("Firestore writes verified nested-array free (" + env1.lastFirestoreWrites.length + " writes)");
    }

    // Verify RealrankusPrefs.get().serviceSettings retained ALL mutated keys (catches cloneServiceSettings drops!)
    const prefSs = prefsApi1.get().serviceSettings;
    let schemaErrors = 0;
    for (const [svcKey, expected] of Object.entries(testMutations)) {
      if (!prefSs || !prefSs[svcKey]) {
        fail("cloneServiceSettings() dropped entire service key: " + svcKey);
        schemaErrors++;
        continue;
      }
      for (const [field, val] of Object.entries(expected)) {
        const actual = prefSs[svcKey][field];
        if (JSON.stringify(actual) !== JSON.stringify(val)) {
          fail("Schema drop/mismatch in user_favorites_manager.js for " + svcKey + "." + field + ": expected=" + JSON.stringify(val) + ", actual=" + JSON.stringify(actual));
          schemaErrors++;
        }
      }
    }
    if (schemaErrors === 0) {
      pass("Schema parity 100% intact across all 7 service groups in RealrankusPrefs & cloneServiceSettings()");
    }

    // 4b. Simulate Page Reload on fresh VM with persisted localStorage
    const envReload = buildSandbox(env1.storage, "/theme/", { uid: "qa_uid_1" });
    const reloadedSs = envReload.sandbox.RealrankusPersonalization.getServiceSettings();
    let reloadErrors = 0;
    for (const [svcKey, expected] of Object.entries(testMutations)) {
      for (const [field, val] of Object.entries(expected)) {
        const actual = reloadedSs[svcKey] && reloadedSs[svcKey][field];
        if (JSON.stringify(actual) !== JSON.stringify(val)) {
          fail("Reload persistence mismatch for " + svcKey + "." + field + ": expected=" + JSON.stringify(val) + ", actual=" + JSON.stringify(actual));
          reloadErrors++;
        }
      }
    }
    if (reloadErrors === 0) {
      pass("Page-reload round-trip persistence 100% lossless across all 7 service groups");
    }

    // 4c. Simulate Remote Firestore Sync onto a clean device (empty localStorage)
    const remoteEnv = buildSandbox({}, "/theme/", {
      uid: "qa_uid_remote",
      remotePrefs: {
        serviceSettings: testMutations,
        priceFav: [{ v0: "lv2", v1: "1168000000_Seoul_Gangnam", v2: "서울시 강남구" }]
      }
    });
    await new Promise((r) => setTimeout(r, 20));
    const mirroredLocal = JSON.parse(remoteEnv.storage["rr_service_settings_v1"] || "{}");
    if (mirroredLocal.theme && mirroredLocal.theme.defaultTheme === "budgetRank" && mirroredLocal.price && mirroredLocal.price.defaultFilter === "rearrangeHighest") {
      pass("Remote Firestore sync mirrors all serviceSettings into localStorage(rr_service_settings_v1)");
    } else {
      fail("Remote Firestore sync did NOT mirror serviceSettings into localStorage properly");
    }

    // 4d. Notification renderInto scope smoke test ("all", "apt", "price")
    const notiApi = env1.sandbox.RealrankusNotificationSettings;
    for (const scope of ["all", "apt", "price"]) {
      const host = createMockElement("div");
      notiApi.renderInto(host, { scope });
      const html = host.innerHTML || "";
      if (scope === "all" && (!html.includes("masterEnabled") || !html.includes("price_update") || !html.includes("favorite_alert") || !html.includes("night_quiet"))) {
        fail("Notification scope='all' missing required groups");
      } else if (scope === "apt" && (!html.includes("favorite_alert") || !html.includes("comment_alert") || html.includes("price_update"))) {
        fail("Notification scope='apt' incorrect group filtering");
      } else if (scope === "price" && (!html.includes("price_update") || html.includes("favorite_alert"))) {
        fail("Notification scope='price' incorrect group filtering");
      } else {
        pass("Notification renderInto(scope='" + scope + "') renders exact expected groups");
      }
    }

    // 4e. Simulated Boot Hook Invocation Spy Test for ALL 7 sub-services
    const bootChecks = [
      {
        path: "/theme/",
        label: "Theme boot -> selectThemeFromPicker('budgetRank')",
        setup(sb) {
          sb.__calls = [];
          sb.selectedTheme = "under100M";
          sb.__docById["theme"] = createMockElement("select");
          sb.selectThemeFromPicker = (v) => sb.__calls.push("theme:" + v);
        },
        expect: (sb) => sb.__calls.includes("theme:budgetRank")
      },
      {
        path: "/biz/",
        label: "Biz boot -> bizSetPalette('editorial')",
        setup(sb) {
          sb.__calls = [];
          sb.bizSetPalette = (p) => sb.__calls.push("palette:" + p);
        },
        expect: (sb) => sb.__calls.includes("palette:editorial")
      },
      {
        path: "/cityclass/",
        label: "CityClass boot -> change_menu('menu_select_edu') + ccMoveToRegion('경기도','성남시 분당구')",
        setup(sb) {
          sb.__calls = [];
          const radio = createMockElement("input");
          radio.id = "menu_select_edu";
          sb.__docById["menu_select_edu"] = radio;
          sb._ccLastRegionData = [{}];
          sb.defaultMap = {};
          sb.change_menu = (el) => sb.__calls.push("ccTab:" + el.id);
          sb.ccMoveToRegion = (s, g) => sb.__calls.push("ccMove:" + s + "|" + g);
        },
        expect: (sb) => sb.__calls.includes("ccTab:menu_select_edu") && sb.__calls.includes("ccMove:경기도|성남시 분당구")
      },
      {
        path: "/newsinfo/",
        label: "News boot -> defaultCategory('policy') + rrSetNewsInterestOnly(true)",
        setup(sb) {
          sb.__calls = [];
          const tab = createMockElement("button");
          tab.click = () => sb.__calls.push("newsTab:policy");
          sb.document.querySelector = (sel) => (sel.includes("policy") ? tab : null);
          sb.rrSetNewsInterestOnly = (on) => sb.__calls.push("newsKw:" + on);
        },
        expect: (sb) => sb.__calls.includes("newsTab:policy") && sb.__calls.includes("newsKw:true")
      },
      {
        path: "/priceCal/",
        label: "PriceCal boot -> setAvgMode('weighted') + setTargetPyeong(45) + setTargetHouseholds(1000)",
        setup(sb) {
          sb.__calls = [];
          sb.setAvgMode = (m) => sb.__calls.push("avg:" + m);
          sb.setTargetPyeong = (p) => sb.__calls.push("py:" + p);
          sb.setTargetHouseholds = (h) => sb.__calls.push("hh:" + h);
        },
        expect: (sb) => sb.__calls.includes("avg:weighted") && sb.__calls.includes("py:45") && sb.__calls.includes("hh:1000")
      },
      {
        path: "/price/",
        label: "Price boot -> defaultFilter('rearrangeHighest') + simple_and_detail()",
        setup(sb) {
          sb.__calls = [];
          const btn = createMockElement("input");
          btn.click = () => sb.__calls.push("priceFilter:rearrangeHighest");
          sb.__docById["rearrangeHighest"] = btn;
          sb.document.querySelector = (sel) => (sel === ".compare_price_container" ? createMockElement("div") : null);
          sb.simple_view = 0;
          sb.simple_and_detail = () => sb.__calls.push("priceSimple:1");
        },
        expect: (sb) => sb.__calls.includes("priceFilter:rearrangeHighest") && sb.__calls.includes("priceSimple:1")
      },
      {
        path: "/op/",
        label: "OP boot -> restore sortCustom weights via rearrange()",
        setup(sb) {
          sb.__calls = [];
          sb.selectedRegion = "Seoul";
          sb.sortData = [{}];
          sb.sortSelection = "sortDefault";
          sb.showWeight = () => sb.__calls.push("opWeight");
          sb.rearrange = () => sb.__calls.push("opRearrange:" + sb.sortSelection + ":" + sb.valLiving + "," + sb.valTrans + "," + sb.valInfra + "," + sb.valEdu);
          sb.aptSearch = () => sb.__calls.push("opSearch");
        },
        expect: (sb) => sb.__calls.includes("opRearrange:sortCustom:80,40,60,20")
      }
    ];

    for (const check of bootChecks) {
      const queuedTimers = [];
      const bEnv = buildSandbox(env1.storage, check.path, { uid: "qa_uid_1" });
      // Re-run personalization in a fresh timer-capturing sandbox with spies pre-installed
      const spyStorage = Object.assign({}, env1.storage);
      const localStorage = {
        getItem(k) { return Object.prototype.hasOwnProperty.call(spyStorage, k) ? spyStorage[k] : null; },
        setItem(k, v) { spyStorage[k] = String(v); },
        removeItem(k) { delete spyStorage[k]; }
      };
      const docById = {};
      const body = createMockElement("body");
      const head = createMockElement("head");
      const document = {
        readyState: "complete",
        body,
        head,
        documentElement: { clientWidth: 1280, clientHeight: 800 },
        createElement: createMockElement,
        getElementById(id) { return docById[id] || null; },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        addEventListener() {}
      };
      const sb = {
        console, Date, Math, JSON, Object, Array, Number, String, Boolean, RegExp, Error, Promise,
        URLSearchParams, encodeURIComponent, decodeURIComponent, parseFloat, parseInt, isNaN,
        setTimeout(fn) { queuedTimers.push(fn); return queuedTimers.length; },
        clearTimeout() {},
        setInterval() { return 1; },
        clearInterval() {},
        localStorage,
        sessionStorage: { getItem() { return null; }, setItem() {}, removeItem() {} },
        document,
        navigator: { userAgent: "Mozilla/5.0" },
        location: { pathname: check.path, search: "", href: "https://www.realrankus.com" + check.path },
        history: { state: null, pushState() {}, back() {} },
        matchMedia: () => ({ matches: false }),
        addEventListener() {},
        __docById: docById
      };
      sb.window = sb;
      sb.self = sb;
      check.setup(sb);
      const ctx = vm.createContext(sb);
      vm.runInContext(read("js/user_favorites_manager.js"), ctx, { filename: "user_favorites_manager.js" });
      vm.runInContext(read("js/user_personalization.js"), ctx, { filename: "user_personalization.js" });
      // Drain initial queued boot timers (up to 2 waves)
      let wave = 0;
      while (queuedTimers.length > 0 && wave < 2) {
        const batch = queuedTimers.splice(0, queuedTimers.length);
        batch.forEach((fn) => { try { fn(); } catch (_) {} });
        wave++;
      }
      if (check.expect(sb)) {
        pass(check.label);
      } else {
        fail(check.label + " (captured: " + JSON.stringify(sb.__calls) + ")");
      }
    }
  } catch (err) {
    fail("Runtime VM QA threw uncaught error: " + (err && err.stack ? err.stack : String(err)));
  }

  console.log("\n=== SETTINGS QA SUMMARY ===");
  console.log("Passed:   " + passCount);
  console.log("Warnings: " + warnings.length);
  console.log("Failures: " + failures.length);
  if (failures.length > 0) {
    process.exit(1);
  }
})();
