/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-09: improve error diagnostics and mobile charts
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("traffic chart labels use Korean while table and tooltip categories remain unchanged", () => {
  const elements = {
    chartTrafficRegions: {},
    regionSearchInput: { value: "" },
    tbodyTrafficRegions: {},
    envBreakdownList: {}
  };
  let chartOptions;
  const context = {
    firebase: {
      apps: [{}],
      database: () => ({}),
      auth: () => ({ onAuthStateChanged() {} })
    },
    window: { innerWidth: 1200 },
    document: { getElementById: id => elements[id] || null },
    echarts: { init: () => ({ setOption: options => { chartOptions = options; } }) }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync("js\\menu_select_box.js", "utf8"), context);
  const dashboard = fs.readFileSync("admin\\js\\admin_dashboard.js", "utf8")
    .replace(/\}\)\(\);\s*$/, "window.renderTraffic = renderTraffic;})();");
  vm.runInContext(dashboard, context);

  const counts = total => ({ aptrank: total, price: 0, total });
  context.window.renderTraffic({
    menuTotals: {}, envTotals: {},
    regionMap: {
      "1168000000_Seoul_Gangnam": counts(10),
      "Living_Top300": counts(8),
      "미등록 지역": counts(6),
      "Unknown_Region": counts(4)
    }
  }, { regionMap: {} });

  const labels = Array.from(chartOptions.yAxis.data, value =>
    chartOptions.yAxis.axisLabel.formatter(value));
  assert.deepEqual(labels, ["지역명 미확인", "미등록 지역", "주거우선 상위 300", "서울 강남구"]);
  assert.match(chartOptions.yAxis.data[3], /서울 강남구 \(Seoul Gangnam\)/);
  assert.match(elements.tbodyTrafficRegions.innerHTML, /Seoul Gangnam/);
});
