const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createHarness() {
  const elements = new Map();
  const requests = [];
  function element(selector) {
    if (!elements.has(selector)) elements.set(selector, { text: "", children: [], visible: true, classes: new Set() });
    return elements.get(selector);
  }
  function $(selector) {
    const node = typeof selector === "string" && selector.startsWith("<") ? { text: "", children: [], classes: new Set() } : element(selector);
    return {
      length: 1,
      empty() { node.text = ""; node.children = []; return this; },
      text(value) { if (value === undefined) return node.text; node.text = value; return this; },
      on(event, handler) { node[event] = handler; return this; },
      appendTo(target) { target._node.children.push(node); return this; },
      append(child) { node.children.push(child); return this; },
      addClass(name) { node.classes.add(name); return this; },
      removeClass(name) { node.classes.delete(name); return this; },
      fadeIn() { node.visible = true; return this; },
      show() { node.visible = true; return this; },
      hide() { node.visible = false; return this; },
      stop() { return this; },
      _node: node
    };
  }
  $.ajax = function ({ url, timeout }) {
    assert.equal(timeout, 20000);
    const request = {
      url,
      done(callback) { this.success = callback; return this; },
      fail(callback) { this.failure = callback; return this; },
      resolve(value) { this.success(value); },
      reject(status = 0) { this.failure({ status }, "error", "network"); }
    };
    requests.push(request);
    return request;
  };
  const context = {
    $, document: { getElementById: () => ({}) }, console: { error() {} },
    selectedRegion: "Korea", selectedSubRegion: "1000000000_Korea",
    aptData: "", isBizInitialLoaded: false, updateTable() { context.bizLoadData("data.json"); }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "biz_loading.js"), "utf8"), context);
  return { context, elements, requests, element };
}

test("core requests coalesce and failure offers a working retry", () => {
  const { context, requests, element } = createHarness();
  let renders = 0;
  context.bizRenderData = () => { renders++; };
  context.bizLoadData("data.json");
  context.bizLoadData("data.json");
  assert.equal(requests.length, 1);
  requests[0].reject();
  assert.match(element("#dataList").children[0].text, /불러오지 못했습니다/);
  element("#dataList").children[1].click();
  assert.equal(requests.length, 2);
  requests[1].resolve({ data: [] });
  assert.equal(renders, 1);
});

test("render errors clear cached data so retry can fetch it again", () => {
  const { context, requests, element } = createHarness();
  context.bizRenderData = () => { throw new Error("invalid region"); };
  context.bizLoadData("data.json");
  requests[0].resolve({ data: [] });
  assert.equal(context.aptData, "");
  assert.equal(element("#map_area").visible, false);
  element("#dataList").children[1].click();
  assert.equal(requests.length, 2);
});

test("financial values ignore older region responses and distinguish missing locations", () => {
  const { context, requests, element } = createHarness();
  const data = {
    202501: { 0: 1, 1: 2 },
    202502: { 0: 3, 1: 4 },
    202503: { 0: 5, 1: 6 },
    Location: { 0: "서울시", 1: "부산시" }
  };
  context.bizLoadFinancial("PIR", "서울시");
  context.bizLoadFinancial("PIR", "부산시");
  requests[1].resolve(data);
  requests[0].resolve(data);
  assert.equal(element("#PIR_recent_value").text, "6.00년");
  context.bizLoadFinancial("PIR", "없는 지역");
  requests[2].resolve(data);
  assert.equal(element("#PIR_recent_value").children[0].text, "정보없음");
});

test("bizHasRankData skips city-wide and 전체 aggregate regions", () => {
  const { context } = createHarness();
  assert.equal(context.bizHasRankData("Seoul", "전체"), false);
  assert.equal(context.bizHasRankData("Incheon", "전체"), false);
  assert.equal(context.bizHasRankData("4128000000_Gyeonggi_Goyang", "고양시 전체"), false);
  assert.equal(context.bizHasRankData("1168000000_Seoul_Gangnam", "강남구"), true);
  assert.equal(context.bizHasRankData("2818500000_Incheon_Yeonsu", "연수구"), true);
});

test("rank failures distinguish missing data and ignore an older region", () => {
  const { context, requests, element } = createHarness();
  context.bizRegionRevision = 1;
  context.bizLoadRank("old.json", 1);
  assert.equal(element(".subRegion_rank").classes.has("biz-updating"), true);
  context.bizRegionRevision = 2;
  context.bizLoadRank("new.json", 2);
  requests[1].reject(404);
  assert.equal(element(".subRegion_rank").classes.has("biz-updating"), false);
  requests[0].reject(0);
  assert.equal(element(".subRegion_rank").visible, false);
  assert.equal(element("#arank0").children.length, 0);
  context.bizLoadRank("empty.json", 2);
  assert.equal(element(".subRegion_rank").visible, true);
  assert.equal(element(".subRegion_rank").classes.has("biz-updating"), true);
  requests[2].resolve({ data: [] });
  assert.equal(element(".subRegion_rank").classes.has("biz-updating"), false);
  assert.equal(element(".subRegion_rank").visible, false);
  context.bizLoadRank("new.json", 2);
  assert.equal(element(".subRegion_rank").visible, true);
  requests[3].reject(0);
  assert.equal(element(".subRegion_rank").classes.has("biz-updating"), false);
  assert.equal(element("#arank0").children[0].text, "불러오기 실패");
  assert.equal(element("#arank0").children[1].text, "다시 시도");
});

test("price chart uses only the current region and supports short series", () => {
  const { context, requests, element } = createHarness();
  let plotted;
  context.drawPriceRateChart = (dates, sales, rents) => { plotted = { dates, sales, rents }; };
  context.bizRegionRevision = 1;
  context.bizLoadPriceRate("old.json", 1);
  assert.equal(element(".subRegion_info2").classes.has("biz-updating"), true);
  context.bizRegionRevision = 2;
  context.bizLoadPriceRate("new.json", 2);
  requests[1].resolve({ data: [{ Date: 202601, Sales: 5, Rent: 6 }] });
  assert.equal(element(".subRegion_info2").classes.has("biz-updating"), false);
  requests[0].resolve({ data: [{ Date: 202501, Sales: 1, Rent: 2 }] });
  assert.deepEqual(Array.from(plotted.dates), ["", "", "'26.01", "", ""]);
  assert.deepEqual(Array.from(plotted.sales), [null, null, 5, null, null]);
});

test("service worker uses cached offline page only for failed navigation", async () => {
  const handlers = {};
  const fallback = { status: 200 };
  const context = {
    URL, Response,
    self: {
      location: { origin: "https://example.com" },
      registration: { scope: "https://example.com/biz/" },
      addEventListener(name, callback) { handlers[name] = callback; }
    },
    fetch: () => Promise.reject(new Error("offline")),
    caches: { match: async (url) => {
      assert.equal(url, "https://example.com/offline.html");
      return fallback;
    } }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "serviceWorker_biz.js"), "utf8"), context);
  let response;
  handlers.fetch({
    request: { mode: "navigate", url: "https://example.com/biz/?reg=Seoul" },
    respondWith(promise) { response = promise; }
  });
  assert.equal(await response, fallback);
  response = undefined;
  handlers.fetch({ request: { mode: "cors", url: "https://example.com/biz/data.json" }, respondWith(promise) { response = promise; } });
  assert.equal(response, undefined);
});
