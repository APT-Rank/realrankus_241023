/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-05: 가격예측 평형 매칭 유틸리티 및 단위 테스트 신규 추가
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PricePredictionAreaMatch = factory();
})(typeof window !== "undefined" ? window : this, function () {
  "use strict";

  function findMatch(row, floorplanTypes, targetArea, usingArea) {
    var target = Number(targetArea);
    if (!row || !isFinite(target) || target <= 0) return null;
    if (!Array.isArray(floorplanTypes)) floorplanTypes = [];

    var areas = String(row.area_info || "").split(",");
    var history = row.sales_history_price || [];
    if (history.length && !Array.isArray(history[0])) history = [history];
    var areaGroups = Object.create(null);
    var planGroups = Object.create(null);

    areas.forEach(function (text, index) {
      var match = text.trim().match(/^(\d+(?:\.\d+)?)\s*평\s*\(\s*(\d+(?:\.\d+)?)\s*\)$/);
      if (!match) return;
      var supply = Number(match[2]);
      var key = Math.floor(supply);
      if (!areaGroups[key]) areaGroups[key] = [];
      areaGroups[key].push({ index: index, label: text.trim(), supply: supply, pyung: Number(match[1]) });
    });

    floorplanTypes.forEach(function (type) {
      var id = String(type && type.id || "").trim();
      var match = id.match(/^(\d+(?:\.\d+)?)(?:[a-z][a-z0-9_-]*)?$/i);
      var exclusive = Number(type && type.excl);
      if (!match) return;
      var key = Math.floor(Number(match[1]));
      if (!planGroups[key]) planGroups[key] = [];
      planGroups[key].push({ id: id, exclusive: exclusive, supply: Number(type.supply) });
    });

    var rate = Number(usingArea);
    var estimatedPyung = usingArea == null || usingArea === ""
      ? target / 3.3058 + (target >= 84 ? 8 : 7)
      : (isFinite(rate) && rate > 0 && rate <= 100 ? target * 100 / rate / 3.3058 : NaN);
    var targetPyung = Math.round(estimatedPyung);
    var estimatedSupply = estimatedPyung * 3.3058;
    var best = null;
    var fallback = null;
    Object.keys(areaGroups).forEach(function (key) {
      var candidates = areaGroups[key];
      var plans = planGroups[key];
      candidates.forEach(function (candidate) {
        var series = history[candidate.index];
        if (!Array.isArray(series) || !series.some(function (value) { return Number(value) > 0; })) return;
        var matchingPlans = (plans || []).filter(function (item) {
          return isFinite(item.exclusive) && item.exclusive > 0 &&
            (isFinite(item.supply) && item.supply > 0
              ? Math.abs(item.supply - candidate.supply) < 0.005
              : candidates.length === 1 && plans.length === 1);
        });
        matchingPlans.sort(function (a, b) {
          return Math.abs(a.exclusive - target) - Math.abs(b.exclusive - target);
        });
        var plan = matchingPlans[0] || null;
        var difference = plan ? Math.abs(plan.exclusive - target) : null;
        var result = {
          areaIdx: candidate.index,
          areaLabel: candidate.label,
          supplyM2: candidate.supply,
          exclusiveM2: plan ? plan.exclusive : null,
          floorplanId: plan ? plan.id : null,
          difference: difference,
          approximate: false
        };
        if (plan && difference <= 1 + 1e-9 && (!best || difference < best.difference)) best = result;

        var pyungDifference = Math.abs(candidate.pyung - targetPyung);
        var supplyDifference = Math.abs(candidate.supply - estimatedSupply);
        if (isFinite(pyungDifference) && pyungDifference <= 2 &&
            (!fallback || pyungDifference < fallback.pyungDifference ||
              (pyungDifference === fallback.pyungDifference && supplyDifference < fallback.supplyDifference))) {
          result.approximate = true;
          fallback = { result: result, pyungDifference: pyungDifference, supplyDifference: supplyDifference };
        }
      });
    });
    if (best) {
      best.approximate = false;
      return best;
    }
    return fallback ? fallback.result : null;
  }

  return { findMatch: findMatch };
});
