/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-08: stabilize complex visit and like loading / streamline visit counter storage and reads
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const share = fs.readFileSync("js\\share.js", "utf8");
const board = fs.readFileSync("js\\board.js", "utf8");
const map = fs.readFileSync("js\\map_control.js", "utf8");
const timeoutAndVisit = share.slice(share.indexOf("function rrWithTimeout("), share.indexOf("function realrankus_visit("));
const visitCounter = share.slice(share.indexOf("function realrankus_visit("));
const likes = board.slice(board.indexOf("var _rrComplexLikeReady"), board.indexOf("/* ============================================================================", board.indexOf("var _rrComplexLikeReady")));
const comments = board.slice(board.indexOf("var _rrCommentRequest"), board.indexOf("function _rrToggleLike("));
const mapVisits = map.slice(map.indexOf("function getMapVisitSnapshot("), map.indexOf("function updateVisits_lv1_lv2(")) +
  map.slice(map.indexOf("function renderRegionVisit("), map.indexOf("function showMarker("));

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}

function harness() {
  const elements = new Map();
  const card = { isConnected: true, children: [] };
  const visit = { isConnected: true, code: "123", children: [], getAttribute: () => "123" };
  function element(key) {
    if (!elements.has(key)) elements.set(key, { children: [] });
    return elements.get(key);
  }
  function wrap(node) {
    return {
      0: node,
      length: node ? 1 : 0,
      text(value) { if (value === undefined) return node.text; node.text = value; return this; },
      html(value) { node.html = value; return this; },
      empty() { node.children = []; return this; },
      append(child) { node.children.push(child[0]); return this; },
      on(event, handler) { node[event] = handler; return this; },
      css() { return this; },
      animate() { return this; },
      closest() { return wrap(card); },
      find(selector) {
        return selector === ".rr-like-error"
          ? { remove() { card.error = null; } }
          : { after(child) { card.error = child[0]; } };
      },
      after(child) { card.error = child[0]; return this; },
      show() { return this; }
    };
  }
  function $(selector) {
    if (typeof selector !== "string") return wrap(selector);
    if (selector.startsWith("<")) return wrap({ children: [] });
    return wrap(element(selector));
  }
  const state = {
    $, document: { querySelectorAll: () => [visit] },
    window: { LANG: "ko" },
    console: { error() {}, warn() {} },
    setTimeout: (fn, delay) => setTimeout(fn, Math.min(delay, 15)),
    clearTimeout,
    setInterval: () => 1,
    clearInterval() {},
    days_ago_num: 20261201,
    selectedSubRegion: "region",
    login_status: false,
    temp_uid: "",
    detail_loading: true
  };
  vm.createContext(state);
  vm.runInContext(timeoutAndVisit + likes, state);
  return { state, card, visit, element };
}

const flush = () => new Promise(resolve => setTimeout(resolve, 35));
const snapshot = value => ({ exists: () => value !== null, val: () => value });

test("like read failure never writes or retries and user retry restores the counts", async () => {
  const { state, card, element } = harness();
  let calls = 0;
  let writes = 0;
  const ref = {
    child() { return this; },
    get() { calls++; return calls === 1 ? Promise.reject(new Error("denied")) : Promise.resolve(snapshot(null)); },
    transaction() { writes++; }
  };
  state.firebase = { database: () => ({ ref: () => ref }) };
  state.setComplexLike("123", "test");
  await flush();
  assert.equal(calls, 1);
  assert.equal(writes, 0);
  assert.equal(state.detail_loading, false);
  assert.equal(state._rrComplexLikeReady, false);
  assert.equal(element("#complex_like_num_living_123").text, "-");
  card.error.children[0].click();
  await flush();
  assert.equal(element("#complex_like_num_living_123").text, 0);
  assert.equal(state._rrComplexLikeReady, true);
});

test("missing like totals initialize atomically without replacing a concurrent existing value", async () => {
  const { state, element } = harness();
  state.login_status = true;
  state.temp_uid = "user";
  const existing = { Living: 7, Trans: 2, Infra: 0, Edu: 0 };
  const ref = {
    child() { return this; },
    get: () => Promise.resolve(snapshot(null)),
    transaction(update) {
      assert.equal(update(existing), existing);
      assert.equal(update(null).Living, 0);
      return Promise.resolve({ committed: true, snapshot: snapshot(existing) });
    }
  };
  state.firebase = { database: () => ({ ref: () => ref }) };
  const userRef = { collection() { return this; }, doc() { return this; }, get: () => Promise.resolve({ exists: false }) };
  state.comment_db = userRef;
  state.setComplexLike("123", "test");
  await flush();
  assert.equal(element("#complex_like_num_living_123").text, 7);
  assert.equal(state._rrComplexLikeReady, true);
});

test("an older like request cannot overwrite a newer request for the same complex", async () => {
  const { state, element } = harness();
  const old = deferred();
  let calls = 0;
  const ref = {
    child() { return this; },
    get() { return ++calls === 1 ? old.promise : Promise.resolve(snapshot({ Living: 9 })); }
  };
  state.firebase = { database: () => ({ ref: () => ref }) };
  state.setComplexLike("123", "test");
  state.setComplexLike("123", "test");
  await flush();
  old.resolve(snapshot({ Living: 1 }));
  await flush();
  assert.equal(element("#complex_like_num_living_123").text, 9);
});

test("a stalled like read times out without initializing or enabling likes", async () => {
  const { state, card, element } = harness();
  let writes = 0;
  const ref = {
    child() { return this; },
    get: () => new Promise(() => {}),
    transaction() { writes++; }
  };
  state.firebase = { database: () => ({ ref: () => ref }) };
  state.setComplexLike("123", "test");
  await flush();
  assert.equal(writes, 0);
  assert.equal(state.detail_loading, false);
  assert.equal(state._rrComplexLikeReady, false);
  assert.equal(element("#complex_like_num_living_123").text, "-");
  assert.match(card.error.children[0].text, /다시 시도/);
});

test("visit timeout offers retry and a late response cannot replace the retry result", async () => {
  const { state, visit } = harness();
  const old = deferred();
  let calls = 0;
  const ref = {
    child() { return this; },
    orderByKey() { return this; },
    startAt(date) { assert.equal(date, "2026-12-01"); return this; },
    get() { return ++calls === 1 ? old.promise : Promise.resolve(snapshot({ "2026-12-07": 2 })); }
  };
  state.firebase = { database: () => ({ ref: () => ref }) };
  state.rrLoadComplexVisit("123");
  await flush();
  assert.match(visit.children[0].text, /다시 시도/);
  visit.children[0].click();
  await flush();
  assert.match(visit.text, /2번째/);
  old.resolve(snapshot({ "2026-12-07": 20 }));
  await flush();
  assert.match(visit.text, /2번째/);
});

test("visit counters use one atomic update on the default database", async () => {
  const { state } = harness();
  const writes = [];
  const firebaseDatabase = () => ({
    ref(path) {
      return { update(value) { writes.push({ path, value }); return Promise.resolve(); } };
    }
  });
  firebaseDatabase.ServerValue = { increment: amount => ({ increment: amount }) };
  state.firebase = { database: firebaseDatabase };
  state.today_str = "2026-12-08";
  state.rrLoadComplexVisit = () => {};
  vm.runInContext(visitCounter, state);
  state.realrankus_visit("123", "서울", "서울 강남", "서울 강남 역삼");
  assert.equal(writes.length, 1);
  assert.equal(writes[0].path, "realrankus_visit");
  assert.deepEqual(Object.keys(writes[0].value), [
    "complex_123/2026-12-08", "서울/2026-12-08",
    "서울_강남/2026-12-08", "서울_강남_역삼/2026-12-08"
  ]);
  assert.ok(Object.values(writes[0].value).every(value => value.increment === 1));
});

test("duplicate regional keys retain all increments in the atomic update", () => {
  const { state } = harness();
  let updates;
  const firebaseDatabase = () => ({ ref: () => ({ update(value) { updates = value; return Promise.resolve(); } }) });
  firebaseDatabase.ServerValue = { increment: amount => ({ increment: amount }) };
  state.firebase = { database: firebaseDatabase };
  state.today_str = "2026-12-08";
  state.rrLoadComplexVisit = () => {};
  vm.runInContext(visitCounter, state);
  state.realrankus_visit("123", "서울", "서울", "서울");
  assert.equal(updates["서울/2026-12-08"].increment, 3);
});

test("recent visit query preserves the inclusive date cutoff and excludes older data", () => {
  const { state } = harness();
  let start;
  const ref = {
    child(key) { assert.equal(key, "complex_123"); return this; },
    orderByKey() { return this; },
    startAt(value) { start = value; return this; }
  };
  state.firebase = { database: () => ({ ref: path => { assert.equal(path, "realrankus_visit"); return ref; } }) };
  state.rrRecentVisitQuery("complex_123");
  assert.equal(start, "2026-12-01");
  assert.equal(state.rrRecentVisitCount(snapshot({
    "2026-11-30": 100, "2026-12-01": 2, "2026-12-08": 3
  })), 5);
  state.days_ago_num = 20251209;
  state.rrRecentVisitQuery("complex_123");
  assert.equal(start, "2025-12-09");
});

function setupMap(state) {
  state.visit_requests_in_flight = {};
  state.region_visit_cache = {};
  state.complex_visit_fetched_at = {};
  state.complex_visit_count_cache = {};
  state.VISIT_CACHE_TTL_MS = 30 * 60 * 1000;
  state.min_visit = 1;
  state.isEn = false;
  state.renderComplexMarkerBadge = () => {};
  state.loadRegionTalkCounts = () => {};
  state.ensureMarkerBadgeRotator = () => {};
  vm.runInContext(mapVisits, state);
}

test("overlapping map requests share the same in-flight query and cached result", async () => {
  const { state } = harness();
  setupMap(state);
  const pending = deferred();
  let calls = 0;
  state.rrRecentVisitQuery = () => ({ get() { calls++; return pending.promise; } });
  state.showVisitInfo(["complex_123"], 0);
  state.showVisitInfo(["complex_123"], 0);
  await Promise.resolve();
  assert.equal(calls, 1);
  pending.resolve(snapshot({ "2026-12-01": 2, "2026-12-08": 3 }));
  await flush();
  assert.equal(state.complex_visit_count_cache.complex_123, 5);
  state.showVisitInfo(["complex_123"], 0);
  await flush();
  assert.equal(calls, 1);
});

test("map continues after a failed visit query and caches regional results", async () => {
  const { state, element } = harness();
  setupMap(state);
  const calls = [];
  state.rrRecentVisitQuery = key => ({ get() {
    calls.push(key);
    return key === "bad" ? Promise.reject(new Error("denied")) : Promise.resolve(snapshot({ "2026-12-08": 3 }));
  } });
  state.showVisitInfo_lv1_lv2(["bad", "서울_강남"], 0);
  await flush();
  assert.deepEqual(calls, ["bad", "서울_강남"]);
  assert.equal(element("#visit_서울_강남").html, "3명 방문");
  state.showVisitInfo_lv1_lv2(["서울_강남"], 0);
  await flush();
  assert.deepEqual(calls, ["bad", "서울_강남"]);
});

test("region badges distinguish an old-only history from a missing region", async () => {
  const { state, element } = harness();
  setupMap(state);
  state.min_visit = 0;
  let historyReads = 0;
  state.rrRecentVisitQuery = () => ({ get: () => Promise.resolve(snapshot(null)) });
  state.firebase = { database: () => ({ ref: () => ({
    child(key) {
      return {
        orderByKey() { return this; },
        limitToFirst(n) { assert.equal(n, 1); return this; },
        get() {
          historyReads++;
          return Promise.resolve(snapshot(key === "old" ? { "2020-01-01": 1 } : null));
        }
      };
    }
  }) }) };
  state.showVisitInfo_lv1_lv2(["old", "missing"], 0);
  await flush();
  assert.equal(element("#visit_old").html, "0명 방문");
  assert.equal(element("#visit_missing").html, undefined);
  state.showVisitInfo_lv1_lv2(["old", "missing"], 0);
  await flush();
  assert.equal(historyReads, 2);
});

test("comment timeout displays an explicit retry and retries the captured document", async () => {
  const { state, element } = harness();
  let calls = 0;
  state.docRef = { get() { calls++; return new Promise(() => {}); } };
  state.retryOnce = fn => fn();
  state._rrTalkState = {};
  state._rrEscapeHtml = String;
  state.detail_complex = "test";
  vm.runInContext(comments, state);
  state.read_comment("top");
  await flush();
  const button = element("#comment_popTitle").children[0];
  assert.match(button.text, /다시 시도/);
  button.click({ stopPropagation() {} });
  assert.equal(calls, 2);
  await flush();
});
