/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-09: improve error diagnostics and mobile charts / manage error logs and harden login tracking
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("js\\analytics_tracker.js", "utf8");

function harness(useFirebase = false, excluded = false) {
  const handlers = {};
  const timers = [];
  const requests = [];
  const warnings = [];
  const database = {
    ref: path => ({
      update: value => {
        requests.push({ path, value });
        return Promise.resolve();
      }
    })
  };
  database.ServerValue = { increment: n => ({ ".sv": { increment: n } }) };
  const context = {
    window: { addEventListener: (name, fn) => { handlers[name] = fn; } },
    document: { readyState: "loading", addEventListener() {} },
    location: { pathname: "/price/index.html" },
    navigator: { userAgent: "Mozilla/5.0 Chrome/123.0.0.0" },
    localStorage: { getItem: () => excluded ? "1" : null },
    sessionStorage: { getItem: () => null },
    setTimeout: fn => { timers.push(fn); return timers.length; },
    console: { warn: (...args) => warnings.push(args) },
    fetch: (url, options) => {
      requests.push({ url, value: JSON.parse(options.body) });
      return Promise.resolve({ ok: true });
    }
  };
  if (useFirebase) context.firebase = { apps: [{}], database: Object.assign(() => database, database) };
  vm.createContext(context);
  vm.runInContext(source, context);
  return {
    handlers, requests, warnings, api: context.window.RRAnalytics,
    flush: () => timers.splice(0).forEach(fn => fn())
  };
}

for (const useFirebase of [false, true]) {
  test(`records useful sanitized error details via ${useFirebase ? "Firebase SDK" : "REST"}`, () => {
    const h = harness(useFirebase);
    h.handlers.error({
      message: "Cannot read properties of undefined (reading 'value')",
      filename: "https://example.test/js/app.js?token=secret",
      lineno: 42, colno: 9,
      error: {
        name: "TypeError",
        stack: "TypeError: private@example.test\n    at run (https://example.test/js/app.js?token=secret:42:9)\n    at https://example.test/js/other.js:10:2"
      }
    });
    h.flush();
    assert.equal(h.requests.length, 2);
    const detailRequest = h.requests.find(r => (r.path || r.url).includes("error_details"));
    assert.ok(detailRequest);
    const detail = detailRequest.value;
    assert.equal(detail.name, "TypeError");
    assert.equal(detail.message, "Cannot read properties of undefined (reading 'value')");
    assert.equal(detail.service, "aptrank_PRICE");
    assert.equal(detail.source, "app.js:42:9");
    assert.equal(detail.stack, "app.js:42:9\nother.js:10:2");
    assert.match(detail.browser, /Chrome\/123/);
    assert.doesNotMatch(JSON.stringify(h.requests), /secret|private@example/);
    const aggregate = h.requests.find(r => !(r.path || r.url).includes("error_details")).value;
    assert.ok(Object.keys(aggregate).some(key => key.includes("/errors/")));
    assert.ok(Object.keys(aggregate).some(key => key.includes("/service_stats/")));
  });
}

test("rejections omit arbitrary messages and preserve the existing three-error limit", () => {
  const h = harness();
  for (let i = 0; i < 4; i++) {
    h.handlers.unhandledrejection({ reason: { name: "Error", message: "user@example.test token=secret", stack: "Error: secret\n    at https://example.test/main.js:5:6" } });
  }
  h.flush();
  const details = h.requests.filter(r => r.url.includes("error_details"));
  assert.equal(details.length, 3);
  assert.ok(details.every(r => r.value.message === "message omitted" && r.value.stack === "main.js:5:6"));
  assert.doesNotMatch(JSON.stringify(h.requests), /secret|user@example/);
});

test("excluded sessions do not record errors", () => {
  const h = harness(false, true);
  h.api.trackError("API", "API_ERROR_500");
  h.flush();
  assert.equal(h.requests.length, 0);
});

test("explicit API errors retain safe status and unknown locations", () => {
  const h = harness();
  h.api.trackError("API", "API_ERROR_503");
  h.flush();
  const detail = h.requests.find(r => r.url.includes("error_details")).value;
  assert.equal(detail.message, "API_ERROR_503");
  assert.equal(detail.source, "unknown");
  assert.equal(detail.stack, "unavailable");
});

test("Firefox-style stacks retain their first frame", () => {
  const h = harness();
  h.handlers.unhandledrejection({ reason: {
    message: "Failed to fetch",
    stack: "run@https://example.test/js/app.js:17:8\nnext@https://example.test/js/other.js:8:2"
  } });
  h.flush();
  const detail = h.requests.find(r => r.url.includes("error_details")).value;
  assert.equal(detail.stack, "app.js:17:8\nother.js:8:2");
});

test("dashboard loads bounded details, escapes content and reports read failures", async () => {
  const elements = {};
  const queries = [];
  const copied = [];
  const toasts = [];
  const removed = [];
  let confirmDelete = false;
  let removeResult = () => Promise.resolve();
  const firebase = {
    apps: [{}],
    auth: () => ({ onAuthStateChanged() {} }),
    database: () => ({
      ref: path => ({
        orderByKey() { return this; },
        limitToLast(limit) { queries.push({ path, limit }); return this; },
        remove() { removed.push(path); return removeResult(); },
        once: () => path.endsWith("2026-12-08")
          ? Promise.reject(new Error("permission denied"))
          : Promise.resolve({ val: () => ({
            one: { timestamp: 1000, service: "<script>", tag: "JS", message: "<img>", stack: "app.js:1:2", extra: "diagnostic" },
            two: { timestamp: 2000, service: "test", message: "newer", stack: "app.js:3:4" }
          }) })
      })
    })
  };
  const context = {
    firebase,
    window: { confirm: () => confirmDelete },
    auth_uid: "test-admin",
    navigator: { clipboard: { writeText: async text => { copied.push(text); } } },
    document: {
      getElementById: id => {
        if (id.startsWith("chart")) return null;
        if (id === "toastBox") return { appendChild: el => toasts.push(el.textContent) };
        if (!elements[id]) elements[id] = {};
        return elements[id];
      },
      createElement: () => ({ style: {} })
    },
    console: { warn() {} },
    setTimeout() {},
    Set, Date, Number, Object
  };
  const dashboard = fs.readFileSync("admin\\js\\admin_dashboard.js", "utf8")
    .replace(/\}\)\(\);\s*$/, "window.testDashboard = { state, fetchErrorDetails, renderPainRadar, copyErrorDetail, deleteErrorDetail, populateSecurityRulesSnippet };})();");
  vm.createContext(context);
  vm.runInContext(dashboard, context);
  const api = context.window.testDashboard;
  api.state.dates = ["2026-12-08", "2026-12-09"];
  await api.fetchErrorDetails(api.state.dates);
  assert.equal(queries.length, 2);
  assert.ok(queries.every(query => query.limit === 100));
  api.renderPainRadar({ funnelTotals: {}, inappTotals: {}, zeroSearchTotals: {}, errorTotals: {} });
  assert.match(elements.errorDetailsStatus.textContent, /2026-12-08/);
  assert.match(elements.tbodyErrorDetails.innerHTML, /&lt;script&gt;/);
  assert.match(elements.tbodyErrorDetails.innerHTML, /&lt;img&gt;/);
  assert.doesNotMatch(elements.tbodyErrorDetails.innerHTML, /<script>|<img>/);
  assert.match(elements.tbodyErrorDetails.innerHTML, /data-error-index="0"/);
  assert.match(elements.tbodyErrorDetails.innerHTML, /data-error-index="1"/);
  await api.copyErrorDetail(1);
  const exported = JSON.parse(copied[0]);
  assert.equal(exported.log_date, "2026-12-09");
  assert.equal(exported.log_id, "one");
  assert.equal(exported.occurred_at_utc, "1970-01-01T00:00:01.000Z");
  assert.equal(exported.record.message, "<img>");
  assert.equal(exported.record.stack, "app.js:1:2");
  assert.equal(exported.record.extra, "diagnostic");
  assert.match(toasts.at(-1), /복사했습니다/);
  await api.copyErrorDetail(0);
  assert.equal(JSON.parse(copied[1]).log_id, "two");
  context.navigator.clipboard.writeText = async () => { throw new Error("denied"); };
  await api.copyErrorDetail(0);
  assert.match(toasts.at(-1), /복사에 실패/);
  context.navigator.clipboard = null;
  await api.copyErrorDetail(0);
  assert.match(toasts.at(-1), /클립보드를 사용할 수 없습니다/);
  assert.match(elements.tbodyErrorDetails.innerHTML, /data-delete-error-index="1"/);
  await api.deleteErrorDetail(1);
  assert.equal(removed.length, 0);
  confirmDelete = true;
  removeResult = () => Promise.reject(new Error("permission denied"));
  await api.deleteErrorDetail(1);
  assert.match(toasts.at(-1), /삭제에 실패/);
  assert.equal(api.state.errorDetailRecords.length, 2);
  assert.match(elements.tbodyErrorDetails.innerHTML, /data-delete-error-index="1"/);
  let finishDelete;
  removeResult = () => new Promise(resolve => { finishDelete = resolve; });
  const pending = api.deleteErrorDetail(1);
  assert.equal(removed.at(-1), "AdminMetrics/error_details/2026-12-09/one");
  assert.match(elements.tbodyErrorDetails.innerHTML, /data-delete-error-index="1"[^>]*disabled/);
  finishDelete();
  await pending;
  assert.match(toasts.at(-1), /집계는 유지/);
  assert.equal(api.state.errorDetailRecords.length, 1);
  assert.equal(api.state.errorDetailRecords[0].id, "two");
  assert.equal(api.state.cache.errorDetails["2026-12-09"].one, undefined);
  assert.doesNotMatch(elements.tbodyErrorDetails.innerHTML, /&lt;img&gt;/);
  api.populateSecurityRulesSnippet();
  const rules = JSON.parse(elements.rtdbRulesSnippet.textContent);
  const writeRule = rules.rules.AdminMetrics.error_details.$date.$event[".write"];
  const allows = (exists, newExists, auth) => vm.runInNewContext(writeRule, {
    data: { exists: () => exists }, newData: { exists: () => newExists }, auth
  });
  assert.equal(allows(false, true, null), true);
  assert.equal(allows(true, false, { uid: "test-admin" }), true);
  assert.equal(allows(true, false, null), false);
  assert.equal(allows(true, false, { uid: "other" }), false);
  assert.equal(allows(true, true, { uid: "test-admin" }), false);
  assert.equal(rules.rules.AdminMetrics.error_details.$date.$event.$other[".validate"], false);
});

test("deletes only the selected error aggregate across the selected dates", async () => {
  const elements = {};
  const updates = [];
  const toasts = [];
  let confirmed = false;
  let write = () => Promise.resolve();
  const context = {
    firebase: {
      apps: [{}],
      auth: () => ({ onAuthStateChanged() {} }),
      database: () => ({ ref: path => ({
        update: values => { updates.push({ path, values }); return write(); }
      }) })
    },
    auth_uid: "test-admin",
    window: { confirm: () => confirmed },
    document: {
      getElementById: id => {
        if (id === "toastBox") return { appendChild: el => toasts.push(el.textContent) };
        if (!elements[id]) elements[id] = {};
        return elements[id];
      },
      createElement: () => ({ style: {} })
    },
    console: { warn() {} },
    setTimeout() {}
  };
  const dashboard = fs.readFileSync("admin\\js\\admin_dashboard.js", "utf8")
    .replace(/\}\)\(\);\s*$/, "window.testDashboard = { state, aggregatePeriod, renderErrorLogs, deleteErrorLog, populateSecurityRulesSnippet, setRenderAll: fn => { renderAll = fn; } };})();");
  vm.createContext(context);
  vm.runInContext(dashboard, context);
  const api = context.window.testDashboard;
  const date1 = "2026-12-08", date2 = "2026-12-09", otherDate = "2026-12-10";
  api.state.dates = [date1, date2];
  api.state.cache.adminMetrics[date1] = { errors: { error_a: 2, error_b: 1 }, service_stats: { app: { errors: 3 } } };
  api.state.cache.adminMetrics[date2] = { errors: { error_a: 4 } };
  api.state.cache.adminMetrics[otherDate] = { errors: { error_a: 8 } };
  api.state.cache.errorDetails[date1] = { detail: { message: "error_a" } };
  api.setRenderAll(() => api.renderErrorLogs(api.aggregatePeriod(api.state.dates).errorTotals));
  api.renderErrorLogs(api.aggregatePeriod(api.state.dates).errorTotals);
  assert.match(elements.tbodyErrorLogs.innerHTML, /data-delete-error-log-index="0"/);

  await api.deleteErrorLog(0);
  assert.equal(updates.length, 0);
  confirmed = true;
  write = () => Promise.reject(new Error("permission denied"));
  await api.deleteErrorLog(0);
  assert.match(toasts.at(-1), /삭제에 실패/);
  assert.equal(api.state.cache.adminMetrics[date1].errors.error_a, 2);
  let finishWrite;
  write = () => new Promise(resolve => { finishWrite = resolve; });
  const pending = api.deleteErrorLog(0);
  assert.equal(updates.at(-1).path, "AdminMetrics/daily");
  assert.deepEqual(JSON.parse(JSON.stringify(updates.at(-1).values)), {
    "2026-12-08/errors/error_a": null,
    "2026-12-09/errors/error_a": null
  });
  assert.match(elements.tbodyErrorLogs.innerHTML, /data-delete-error-log-index="0"[^>]*disabled/);
  finishWrite();
  await pending;
  assert.equal(api.state.cache.adminMetrics[date1].errors.error_a, undefined);
  assert.equal(api.state.cache.adminMetrics[date2].errors.error_a, undefined);
  assert.equal(api.state.cache.adminMetrics[date1].errors.error_b, 1);
  assert.equal(api.state.cache.adminMetrics[otherDate].errors.error_a, 8);
  assert.equal(api.state.cache.adminMetrics[date1].service_stats.app.errors, 3);
  assert.equal(api.state.cache.errorDetails[date1].detail.message, "error_a");
  assert.match(toasts.at(-1), /서비스별 건수는 유지/);
  assert.doesNotMatch(elements.tbodyErrorLogs.innerHTML, /error a/);

  api.populateSecurityRulesSnippet();
  const rules = JSON.parse(elements.rtdbRulesSnippet.textContent);
  const writeRule = rules.rules.AdminMetrics.daily.$date.errors.$key[".write"];
  const allows = (exists, auth) => vm.runInNewContext(writeRule, { newData: { exists: () => exists }, auth });
  assert.equal(allows(true, null), true);
  assert.equal(allows(false, { uid: "test-admin" }), true);
  assert.equal(allows(false, null), false);
  assert.equal(allows(false, { uid: "other" }), false);
});
