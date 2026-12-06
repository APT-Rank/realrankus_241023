/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-05: BIZ 지도 로딩·요청 병합·캐싱 안정화 모듈 및 단위 테스트 신규 추가
 * - 2026-12-06: 광역/전체 집계 지역 TOP 7 랭크 카드 및 404 요청 생략으로 이중 리플로우 방지 / BIZ R2 시계열 조회, 1.5x 고해상도 A4 캡처(PC/모바일 통일) 및 UI 개선
 */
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

test("financial values ignore older region responses, cache JSON, and distinguish missing locations", () => {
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
  // Cached: no 3rd network request needed when switching regions
  context.bizLoadFinancial("PIR", "서울시");
  assert.equal(requests.length, 2);
  assert.equal(element("#PIR_recent_value").text, "5.00년");
  context.bizLoadFinancial("PIR", "없는 지역");
  assert.equal(requests.length, 2);
  assert.equal(element("#PIR_recent_value").children[0].text, "정보없음");
});

test("bizGetRegionByLink indexes region rows for O(1) lookup", () => {
  const { context } = createHarness();
  const rows = [
    { Link: "Seoul", name: "서울" },
    { Link: "Busan", name: "부산" }
  ];
  assert.equal(context.bizGetRegionByLink(rows, "Busan").name, "부산");
  assert.equal(context.bizGetRegionByLink(rows, "Seoul").name, "서울");
  assert.equal(context.bizGetRegionByLink(rows, "Missing"), null);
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

test("bizLoadTimeseries fetches R2 JSON, slices by period, caches, and ignores stale revisions", () => {
  const { context, requests, element } = createHarness();
  const draws = {};
  context.drawPopChart = (labels, pop, house) => { draws.pop = { labels, pop, house }; };
  context.drawSalesChart = (labels, sales, rent) => { draws.sales = { labels, sales, rent }; };
  context.drawDealChart = (labels, salesVol, rentVol, _id, _max, avg) => { draws.deal = { labels, salesVol, rentVol, avg }; };
  context.drawRentChart = (labels, rentRatio, _id, avg) => { draws.rent = { labels, rentRatio, avg }; };
  context.drawNonSalesChart = (labels, nonSales) => { draws.nonSales = { labels, nonSales }; };

  const sample = {
    months: ["202401", "202402", "202403", "202404"],
    pop: [1000, 1010, 1020, 1030],
    house: [500, 505, 510, 515],
    sales_price: [100000, 105000, 110000, 120000],
    rent_price: [60000, 62000, 64000, 66000],
    rent_ratio: [60.0, 59.0, 58.2, 55.0],
    sales_vol: [10, 12, 15, 20],
    rent_vol: [20, 22, 25, 30],
    non_sales: [null, null, 5, 3]
  };

  context.bizRegionRevision = 1;
  context.bizLoadTimeseries("1168000000_Seoul_Gangnam", 1, { deal10yAvg: 15, rentRate10yAvg: 58.5 });
  assert.equal(requests.length, 1);
  assert.match(requests[0].url, /\/biz\/timeseries\/1168000000_Seoul_Gangnam\.json$/);
  requests[0].resolve(sample);

  assert.equal(element("#bizPeriodStatus").text, "2024.01 ~ 2024.04 (4개월)");
  assert.deepEqual(Array.from(draws.sales.sales), [1, 1.05, 1.1, 1.2]);
  assert.deepEqual(Array.from(draws.nonSales.nonSales), [5, 3]);
  assert.deepEqual(Array.from(draws.nonSales.labels), ["'24.03", "'24.04"]);

  // Switch period to 2 months -> re-renders from memory with no new request
  context.bizSetTimeseriesPeriod(2);
  assert.equal(requests.length, 1);
  assert.deepEqual(Array.from(draws.pop.pop), [1020, 1030]);
  assert.equal(element("#bizPeriodStatus").text, "2024.03 ~ 2024.04 (2개월)");

  // Re-load same region -> served from cache
  context.bizRegionRevision = 2;
  let fallbackCalls = 0;
  context.bizLoadTimeseries("1168000000_Seoul_Gangnam", 2, {
    deal10yAvg: 15,
    rentRate10yAvg: 58.5,
    fallbackRender: () => { fallbackCalls++; }
  });
  assert.equal(requests.length, 1);
  assert.equal(fallbackCalls, 0);

  // Failed timeseries request -> triggers fallbackRender once
  context.bizRegionRevision = 3;
  context.bizLoadTimeseries("9999999999_Missing", 3, {
    deal10yAvg: 15,
    rentRate10yAvg: 58.5,
    fallbackRender: () => { fallbackCalls++; }
  });
  assert.equal(requests.length, 2);
  requests[1].reject({ status: 404 }, "error", "Not Found");
  assert.equal(fallbackCalls, 1);
});

test("bizSelectedPeriod defaults to 36 months (3y) and persists via localStorage", () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); }
  };
  const { context } = createHarness();
  context.localStorage = mockStorage;
  assert.equal(context.bizSelectedPeriod, 36);

  context.bizSetTimeseriesPeriod(84);
  assert.equal(context.bizSelectedPeriod, 84);
  assert.equal(store.get("bizSelectedPeriod"), "84");
  assert.equal(context.bizReadStoredPeriod(), 84);
});

test("bizComputeSeriesStats computes period min/max/avg/change accurately", () => {
  const { context } = createHarness();
  const stats = context.bizComputeSeriesStats([100, 120, 80, 110], ["'23.01", "'23.02", "'23.03", "'23.04"]);
  assert.equal(stats.first.val, 100);
  assert.equal(stats.last.val, 110);
  assert.equal(stats.max.val, 120);
  assert.equal(stats.max.label, "'23.02");
  assert.equal(stats.min.val, 80);
  assert.equal(stats.min.label, "'23.03");
  assert.equal(stats.avg, 102.5);
  assert.ok(Math.abs(stats.pctChange - 10) < 0.001);
  assert.ok(Math.abs(stats.diffFromPeak - (-8.3333)) < 0.01);
});
