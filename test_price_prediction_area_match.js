/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-05: 가격예측 평형 매칭 유틸리티 및 단위 테스트 신규 추가
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { findMatch } = require("./js/price_prediction_area_match.js");

test("matches the nearest exclusive area to the corresponding prediction type", () => {
  const row = {
    area_info: "30평(101.52),34평(115.54)",
    sales_history_price: [[100], [200]]
  };
  const plans = [{ id: "101", excl: 76.79 }, { id: "115", excl: 84.43 }];
  const result = findMatch(row, plans, 84.43);
  assert.equal(result.areaIdx, 1);
  assert.equal(result.areaLabel, "34평(115.54)");
  assert.equal(result.exclusiveM2, 84.43);
  assert.equal(result.floorplanId, "115");
});

test("prefers verified areas within 1㎡ and otherwise uses a similar pyeong", () => {
  const row = { area_info: "34평(115.54)", sales_history_price: [200] };
  const plans = [{ id: "115", excl: 84.43 }];
  assert.equal(findMatch(row, plans, 85.43).approximate, false);
  assert.equal(findMatch(row, plans, 85.431).approximate, true);
});

test("selects the closest available prediction within the allowed difference", () => {
  const row = {
    area_info: "33평(110.3),34평(114.1)",
    sales_history_price: [[100], [200]]
  };
  const plans = [{ id: "110A", excl: 84 }, { id: "114A", excl: 84.6 }];
  assert.equal(findMatch(row, plans, 84.5).areaIdx, 1);
  row.sales_history_price[1] = [0, null];
  assert.equal(findMatch(row, plans, 84.5).areaIdx, 0);
});

test("selects a similar pyeong without claiming an ambiguous floorplan", () => {
  const row = {
    area_info: "35평(116.65),35평(116.18)",
    sales_history_price: [[100], [200]]
  };
  const plans = [{ id: "116D", excl: 84.75 }, { id: "116A", excl: 84.9 }];
  const match = findMatch(row, plans, 84.9079, 73);
  assert.equal(match.areaLabel, "35평(116.18)");
  assert.equal(match.approximate, true);
  assert.equal(match.exclusiveM2, null);
  assert.equal(match.floorplanId, null);
});

test("uses exact supply areas to match the closest exclusive area and its floorplan", () => {
  const row = {
    area_info: "35평(116.65),35평(116.18),35평(117.25)",
    sales_history_price: [[100], [200], [300]]
  };
  const plans = [
    { id: "116D", excl: 84.75, supply: 116.18 },
    { id: "116A", excl: 84.9, supply: 116.65 },
    { id: "117A3", excl: 84.94, supply: 117.25 }
  ];
  const match = findMatch(row, plans, 84.9079, 73);
  assert.equal(match.areaLabel, "35평(116.65)");
  assert.equal(match.floorplanId, "116A");
  assert.equal(match.exclusiveM2, 84.9);
});

test("does not associate a floorplan whose detailed supply area differs", () => {
  const row = { area_info: "35평(116.65)", sales_history_price: [[100]] };
  const match = findMatch(row, [{ id: "116A", excl: 84.9, supply: 116.18 }], 84.9, 73);
  assert.equal(match.floorplanId, null);
});

test("keeps adjacent hundredth-square-meter supply areas separate", () => {
  const row = { area_info: "36평(120.71),36평(120.72)", sales_history_price: [[100], [200]] };
  const plans = [
    { id: "120A", excl: 84.95, supply: 120.71 },
    { id: "120B", excl: 84.51, supply: 120.72 }
  ];
  const match = findMatch(row, plans, 84.51, 70);
  assert.equal(match.areaLabel, "36평(120.72)");
  assert.equal(match.floorplanId, "120B");
});

test("uses pyeong fallback without a catalog and enforces the 2-pyeong limit", () => {
  const row = { area_info: "32평(108.01),33평(110.2)", sales_history_price: [[100], [200]] };
  assert.equal(findMatch(row, [], 80, 80).areaIdx, 0);
  row.sales_history_price[0] = [0];
  assert.equal(findMatch(row, [], 80, 80), null);
  assert.equal(findMatch(row, [], 80, 0), null);
});

test("prefers a verified exclusive area over a closer estimated pyeong", () => {
  const row = { area_info: "34평(115.54),35평(116.18)", sales_history_price: [[100], [200]] };
  const plans = [{ id: "115", excl: 84.43 }, { id: "116A", excl: 84.9 }, { id: "116D", excl: 84.75 }];
  const match = findMatch(row, plans, 84.9, 73);
  assert.equal(match.areaIdx, 0);
  assert.equal(match.approximate, false);
});
