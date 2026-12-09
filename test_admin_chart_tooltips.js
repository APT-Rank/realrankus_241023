const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("chart tooltips remain within the viewport when the chart is partly off-screen", () => {
  let chartRect = { left: 25, top: -180 };
  let theme;
  const context = {
    firebase: {
      apps: [{}],
      database: () => ({}),
      auth: () => ({ onAuthStateChanged() {} })
    },
    window: { innerWidth: 375, innerHeight: 700 },
    document: { getElementById: () => ({ getBoundingClientRect: () => chartRect }) },
    echarts: { init: (element, chartTheme) => { theme = chartTheme; return {}; } }
  };
  const source = fs.readFileSync("admin\\js\\admin_dashboard.js", "utf8")
    .replace(/\}\)\(\);\s*$/, "window.getChart = getOrCreateChart;})();");
  vm.createContext(context);
  vm.runInContext(source, context);
  context.window.getChart("chart");

  assert.equal(theme.tooltip.appendToBody, true);
  assert.equal(theme.tooltip.confine, false);
  assert.ok(theme.tooltip.textStyle.fontSize >= 11);
  const position = theme.tooltip.position;
  for (const rect of [{ left: 25, top: -180 }, { left: 25, top: 650 }, { left: -100, top: 200 }]) {
    chartRect = rect;
    for (const point of [[0, 0], [300, 240]]) {
      const [x, y] = position(point, null, null, null, { contentSize: [150, 100] });
      assert.ok(x + rect.left >= 8 && x + rect.left + 150 <= 367);
      assert.ok(y + rect.top >= 8 && y + rect.top + 100 <= 692);
    }
  }
});

test("mobile pie chart displays every legend item and can toggle each series", () => {
  function element() {
    return {
      style: {}, children: [], attributes: {}, handlers: {},
      replaceChildren() { this.children = []; },
      append(...children) { this.children.push(...children); },
      appendChild(child) { this.children.push(child); },
      setAttribute(name, value) { this.attributes[name] = value; },
      addEventListener(name, callback) { this.handlers[name] = callback; }
    };
  }
  const legend = element();
  const elements = {
    chartTrafficEnv: {},
    legendTrafficEnv: legend,
    regionSearchInput: { value: "" },
    tbodyTrafficRegions: {},
    envBreakdownList: {}
  };
  let options;
  const selected = {};
  const context = {
    firebase: {
      apps: [{}],
      database: () => ({}),
      auth: () => ({ onAuthStateChanged() {} })
    },
    window: { innerWidth: 320 },
    document: { getElementById: id => elements[id] || null, createElement: element },
    echarts: { init: () => ({
      setOption: value => { options = value; },
      getVisual: (finder) => `color-${finder.dataIndex}`,
      dispatchAction: action => { selected[action.name] = selected[action.name] === false; },
      getOption: () => ({ legend: [{ selected }] })
    }) }
  };
  const source = fs.readFileSync("admin\\js\\admin_dashboard.js", "utf8")
    .replace(/\}\)\(\);\s*$/, "window.renderTraffic = renderTraffic; window.renderChartLegend = renderChartLegend;})();");
  vm.createContext(context);
  vm.runInContext(source, context);
  context.window.renderTraffic({
    menuTotals: {}, regionMap: {},
    envTotals: { pc_web: 8, mobile_web: 7, app_android: 6, app_ios: 5, inapp_kakao: 4, inapp_naver: 3, inapp_insta: 2, inapp_other: 1 }
  }, { regionMap: {} });

  const pie = options.series[0];
  const pieBottom = parseFloat(pie.center[1]) + parseFloat(pie.radius[1]) / 2;
  assert.ok(pieBottom < 70);
  assert.equal(options.legend.show, false);
  assert.equal(pie.labelLayout.hideOverlap, true);
  assert.equal(legend.children.length, 8);
  assert.equal(legend.children[0].children[1].textContent, "PC 웹");
  assert.equal(legend.children[0].children[0].style.backgroundColor, "color-0");
  legend.children[0].handlers.click();
  assert.equal(selected["PC 웹"], false);
  assert.equal(legend.children[0].attributes["aria-pressed"], "false");
  legend.children[0].handlers.click();
  assert.equal(selected["PC 웹"], true);
  assert.equal(legend.children[0].attributes["aria-pressed"], "true");

  const seriesLegend = element();
  elements.seriesLegend = seriesLegend;
  const seriesSelected = {};
  const seriesChart = {
    getVisual: finder => `series-${finder.seriesIndex}`,
    dispatchAction: action => { seriesSelected[action.name] = false; },
    getOption: () => ({ legend: [{ selected: seriesSelected }] })
  };
  context.window.renderChartLegend("seriesLegend", seriesChart, [{ name: "접속" }, { name: "공유" }], true);
  assert.equal(seriesLegend.children[1].children[0].style.backgroundColor, "series-1");
  seriesLegend.children[1].handlers.click();
  assert.equal(seriesSelected["공유"], false);
  assert.equal(seriesLegend.children[1].attributes["aria-pressed"], "false");
});
