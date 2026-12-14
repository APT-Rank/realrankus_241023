/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-08: stabilize social login callbacks
 * - 2026-12-09: manage error logs and harden login tracking
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const legacy = fs.readFileSync("js\\login_240308.js", "utf8");
const current = fs.readFileSync("js\\login_260522.js", "utf8");
const naverPage = fs.readFileSync("login\\callback.html", "utf8");
const kakaoPage = fs.readFileSync("login\\kcallback.html", "utf8");
const inlineScript = page => page.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const flush = () => new Promise(resolve => setImmediate(resolve));

function harness(options = {}) {
  const values = new Map(Object.entries(options.storage || {}));
  const sessionValues = new Map();
  const elements = {
    loginMessage: { textContent: "" },
    loginReturn: { hidden: true }
  };
  const redirects = [];
  const timers = new Map();
  let nextTimer = 1;
  let load;
  let statusCallback;
  let initializations = 0;
  const location = {
    search: options.search || "",
    replace: url => redirects.push(url)
  };
  const state = {
    console: { error() {}, log() {} },
    document: { getElementById: id => elements[id] || null },
    window: { location, addEventListener: (event, fn) => { if (event === "load") load = fn; } },
    location,
    localStorage: {
      getItem: key => values.has(key) ? values.get(key) : null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: key => values.delete(key)
    },
    sessionStorage: {
      setItem: (key, value) => {
        if (options.sessionFailure) throw new Error("storage unavailable");
        sessionValues.set(key, value);
      }
    },
    URLSearchParams,
    AbortController,
    fetch: options.fetch || (() => Promise.resolve({ ok: true, json: () => Promise.resolve({ access_token: "test-token" }) })),
    setTimeout: fn => { const id = nextTimer++; timers.set(id, fn); return id; },
    clearTimeout: id => timers.delete(id),
    alert() {}
  };
  if (options.naver) {
    state.naver = { LoginWithNaverId: function () {
      this.init = () => { initializations++; };
      this.getLoginStatus = fn => { statusCallback = fn; };
      this.reprompt = () => { redirects.push("reprompt"); };
      this.user = {
        getNickName: () => options.nickname === undefined ? "nickname" : options.nickname,
        getId: () => "test-id",
        getEmail: () => "test@example.invalid"
      };
    } };
  }
  vm.createContext(state);
  vm.runInContext(legacy, state);
  return {
    state, values, sessionValues, elements, redirects, timers,
    run: page => vm.runInContext(inlineScript(page), state),
    load: () => load(),
    status: value => statusCallback(value),
    get initializations() { return initializations; }
  };
}

test("Naver callback initializes once and returns to the selected page", () => {
  const h = harness({ naver: true, storage: { pageName: "aptrank_Guider" } });
  h.run(naverPage);
  h.load();
  h.status(true);
  assert.equal(h.initializations, 1);
  assert.deepEqual(h.redirects, ["https://www.realrankus.com/Guider"]);
  assert.equal(h.timers.size, 0);
});

test("Naver failure and timeout stop without redirect; late results are ignored", () => {
  const failed = harness({ naver: true });
  failed.run(naverPage);
  failed.load();
  failed.status(false);
  assert.equal(failed.elements.loginReturn.hidden, false);
  assert.match(failed.elements.loginMessage.textContent, /확인하지 못했습니다/);
  assert.deepEqual(failed.redirects, []);

  const timed = harness({ naver: true });
  timed.run(naverPage);
  timed.load();
  [...timed.timers.values()][0]();
  timed.status(true);
  assert.match(timed.elements.loginMessage.textContent, /초과/);
  assert.deepEqual(timed.redirects, []);
});

test("Naver asks for nickname consent and defaults unknown destinations to main", () => {
  const consent = harness({ naver: true, nickname: null });
  consent.run(naverPage);
  consent.load();
  consent.status(true);
  assert.deepEqual(consent.redirects, ["reprompt"]);

  const unknown = harness({ naver: true, storage: { pageName: "unknown" } });
  unknown.run(naverPage);
  unknown.load();
  unknown.status(true);
  assert.deepEqual(unknown.redirects, ["https://www.realrankus.com"]);
});

test("main login and callback agree on Guider and unknown return destinations", () => {
  const start = current.indexOf("function setLogoutDest(pageName)");
  const end = current.indexOf("// [피드백 반영:", start);
  const state = {};
  vm.createContext(state);
  vm.runInContext(current.slice(start, end), state);
  const legacyState = harness().state;
  for (const page of ["aptrank_Guider", "unknown", null]) {
    assert.equal(state.setLogoutDest(page), legacyState.setLogoutDest(page));
    assert.notEqual(state.setLogoutDest(page), "");
  }
});

test("missing Naver SDK still checks other login providers and displays the login modal", () => {
  const start = current.indexOf("function login_checker() {");
  const end = current.indexOf("function handleAppleLoginState()", start);
  const messages = [];
  let appleChecks = 0;
  const storage = { getItem: () => null };
  const state = {
    firebase: { auth() {} },
    window: { localStorage: storage },
    localStorage: storage,
    isLocalAutoLoginHost: false,
    naverLogin: null,
    getItemWithExpireTime: () => null,
    handleAppleLoginState: () => { appleChecks++; },
    console: { warn: message => messages.push(message) }
  };
  vm.createContext(state);
  vm.runInContext(current.slice(start, end), state);
  state.login_checker();
  assert.equal(appleChecks, 1);
  assert.match(messages[0], /네이버 로그인 SDK/);

  const modalStart = current.indexOf("function showLogin() {");
  const modalEnd = current.indexOf("// [유저 권한", modalStart);
  let click, shown, alertMessage;
  const jquery = () => ({
    css() {}, html() {}, show() {},
    on: (event, callback) => { click = callback; }
  });
  const modal = {
    $: jquery, naverLogin: null,
    tSafe: (key, fallback) => fallback,
    console: { warn() {} },
    alert: message => { alertMessage = message; },
    openModal: id => { shown = id; }
  };
  vm.createContext(modal);
  vm.runInContext(current.slice(modalStart, modalEnd), modal);
  modal.showLogin();
  assert.equal(shown, "loginModal");
  click();
  assert.match(alertMessage, /네이버 로그인을 사용할 수 없습니다/);
});

test("Naver admin credentials are saved before returning, and storage failure is visible", () => {
  const admin = harness({ naver: true, storage: { rr_admin_naver_return: "1" } });
  admin.run(naverPage);
  admin.load();
  admin.status(true);
  assert.deepEqual(admin.redirects, ["../admin/index.html"]);
  assert.equal(JSON.parse(admin.sessionValues.get("rr_admin_naver_cred")).id, "test-id");
  assert.equal(admin.values.has("rr_admin_naver_return"), false);

  const failed = harness({ naver: true, sessionFailure: true, storage: { rr_admin_naver_return: "1" } });
  failed.run(naverPage);
  failed.load();
  failed.status(true);
  assert.equal(failed.elements.loginReturn.hidden, false);
  assert.deepEqual(failed.redirects, []);
  assert.equal(failed.values.get("rr_admin_naver_return"), "1");
});

test("Kakao valid token is stored and missing destination returns to main", async () => {
  const h = harness({ search: "?code=example" });
  h.run(kakaoPage);
  await flush();
  assert.equal(h.values.get("kToken"), "test-token");
  assert.deepEqual(h.redirects, ["https://www.realrankus.com"]);
  assert.equal(h.timers.size, 0);
});

test("Kakao missing code and invalid token responses never redirect or write a token", async () => {
  const missing = harness();
  missing.run(kakaoPage);
  assert.equal(missing.elements.loginReturn.hidden, false);
  assert.deepEqual(missing.redirects, []);

  for (const fetch of [
    () => Promise.resolve({ ok: false }),
    () => Promise.resolve({ ok: true, json: () => Promise.resolve({ error: "invalid_grant" }) }),
    () => Promise.reject(new Error("network error"))
  ]) {
    const h = harness({ search: "?code=example", fetch });
    h.run(kakaoPage);
    await flush();
    assert.equal(h.values.has("kToken"), false);
    assert.equal(h.elements.loginReturn.hidden, false);
    assert.deepEqual(h.redirects, []);
    assert.equal(h.timers.size, 0);
  }
});

test("Kakao token request timeout displays an error rather than redirecting", async () => {
  const h = harness({
    search: "?code=example",
    fetch: (url, options) => new Promise((resolve, reject) => {
      options.signal.addEventListener("abort", () => reject(new Error("aborted")));
    })
  });
  h.run(kakaoPage);
  [...h.timers.values()][0]();
  await flush();
  assert.equal(h.elements.loginReturn.hidden, false);
  assert.equal(h.values.has("kToken"), false);
  assert.deepEqual(h.redirects, []);
});

test("Kakao profile failure does not start another authorization", () => {
  const start = current.indexOf("function getkakaouserinfo()");
  const end = current.indexOf("function kakaoLogout()", start);
  let requested;
  let authCalls = 0;
  let message;
  const state = {
    Kakao: { API: { request: request => { requested = request; } } },
    kakaoLogin: () => { authCalls++; },
    login_status: true,
    console: { error() {} },
    alert: value => { message = value; }
  };
  vm.createContext(state);
  vm.runInContext(current.slice(start, end), state);
  state.getkakaouserinfo();
  requested.fail({ code: -1 });
  assert.equal(authCalls, 0);
  assert.equal(state.login_status, false);
  assert.match(message, /다시 로그인/);
});
