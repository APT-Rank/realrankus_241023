/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-05: BIZ 지도 선택·터치·호버 제어 모듈 및 단위 테스트 신규 추가 / BIZ SVG 지도 경계선 통일, 한강 표시, 포커스 디밍 및 3종 컬러 테마 추가
 * - 2026-12-06: BIZ 요약 텍스트 및 신호등 도트 색상을 활성 지도 팔레트와 동기화
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

function setup() {
  const data = new WeakMap();
  const matrix = { a: 1, b: 0, c: 0, d: 1, e: 5, f: 8 };
  function node(id) {
    return {
      id,
      attributes: {},
      style: {},
      children: [],
      classList: { add(name) { this.name = name; } },
      setAttribute(name, value) { this.attributes[name] = value; },
      removeAttribute(name) { delete this[name]; },
      getAttribute(name) { return name === "data-hover-fill" ? "#D68D7C" : null; },
      querySelectorAll() { return []; },
      appendChild(child) { this.children.push(child); child.parentNode = this; },
      cloneNode() { return node(this.id); },
      remove() { this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1); }
    };
  }
  const parent = { getScreenCTM: () => matrix };
  const svg = node("map");
  svg.getScreenCTM = () => ({ inverse: () => ({ multiply: () => matrix }) });
  const region = node("district");
  region.parentNode = parent;
  region.ownerSVGElement = svg;
  const label = node("txt_district");
  label.parentNode = parent;
  const document = {
    createElementNS: () => node(),
    getElementById: id => id === label.id ? label : null
  };
  const $ = element => ({
    data(key, value) {
      if (value !== undefined) data.set(element, value);
      return data.get(element);
    },
    removeData() { data.delete(element); }
  });
  const context = vm.createContext({ document, $ });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "biz_map.js"), "utf8"), context);
  return { context, region, parent, svg };
}

test("touch does not move the clickable region or create a hover overlay", () => {
  const { context, region, parent, svg } = setup();
  context.bizMapHoverEnter.call(region, { originalEvent: { pointerType: "touch" } });
  assert.equal(region.parentNode, parent);
  assert.equal(svg.children.length, 0);
});

test("mouse hover uses a non-interactive overlay and removes it on leave", () => {
  const { context, region, parent, svg } = setup();
  context.bizMapHoverEnter.call(region, { originalEvent: { pointerType: "mouse" } });
  assert.equal(region.parentNode, parent);
  assert.equal(svg.children.length, 1);
  const layer = svg.children[0];
  assert.equal(layer.attributes["pointer-events"], "none");
  assert.equal(layer.children.length, 2);
  assert.equal(layer.children[0].attributes.transform, "matrix(1 0 0 1 5 8)");
  assert.equal(layer.children[0].children[0].style.fill, "#D68D7C");
  assert.equal(layer.children[0].children[0].id, undefined);
  context.bizMapHoverLeave.call(region);
  assert.equal(svg.children.length, 0);
});

test("bizNormalizeMapSvg tags region paths, closes open paths, and preserves inset frames", () => {
  const { context } = setup();
  function makePath(attrs, style) {
    const classes = new Set();
    return {
      attributes: { ...attrs },
      style: { ...style },
      classList: {
        add(name) { classes.add(name); },
        has(name) { return classes.has(name); }
      },
      hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name); },
      getAttribute(name) { return this.attributes[name] ?? null; },
      setAttribute(name, value) { this.attributes[name] = value; }
    };
  }

  const openRegion = makePath({ id: "1174000000_Seoul_Gangdong", fill: "#DDDDDD", d: "M10,10L20,20L10,10" }, { stroke: "#FFFFFF", strokeWidth: "1" });
  const closedRegion = makePath({ id: "1171000000_Seoul_Songpa", fill: "#DDDDDD", d: "M0,0L10,10z" }, {});
  const insetFrame = makePath({ fill: "#FFFFFF", stroke: "#DDDDDD", d: "M0,0H100V100H0z" }, {});
  const groupChild = makePath({ fill: "#DDDDDD", stroke: "#FFFFFF", d: "M1,1L5,5" }, {});

  const container = {
    querySelectorAll(selector) {
      return selector === "path" ? [openRegion, closedRegion, insetFrame, groupChild] : [];
    }
  };

  context.bizNormalizeMapSvg(container);

  assert.equal(openRegion.classList.has("biz-map-region"), true);
  assert.equal(openRegion.attributes.d, "M10,10L20,20L10,10z");
  assert.equal(openRegion.style.stroke, "");
  assert.equal(openRegion.style.strokeWidth, "");

  assert.equal(closedRegion.classList.has("biz-map-region"), true);
  assert.equal(closedRegion.attributes.d, "M0,0L10,10z");

  assert.equal(insetFrame.classList.has("biz-map-frame"), true);
  assert.equal(insetFrame.classList.has("biz-map-region"), false);

  assert.equal(groupChild.classList.has("biz-map-region"), true);
  assert.equal(groupChild.attributes.d, "M1,1L5,5z");
});

test("hover toggles focus-dimming class and inserts overlay before text/selected nodes", () => {
  const { context, region, svg } = setup();
  const svgClasses = new Set();
  svg.classList = {
    add(name) { svgClasses.add(name); },
    remove(name) { svgClasses.delete(name); },
    has(name) { return svgClasses.has(name); }
  };

  const textGroup = { id: "labels", parentNode: svg, contains: () => false };
  svg.children.push(textGroup);
  svg.querySelector = selector => selector === "text" ? { parentNode: textGroup } : null;
  svg.querySelectorAll = selector => {
    if (selector === ".biz-map-hover-layer") {
      return svg.children.filter(c => c.attributes && c.attributes.class === "biz-map-hover-layer");
    }
    if (selector === "text") return [{ parentNode: textGroup }];
    return [];
  };
  svg.insertBefore = (child, ref) => {
    const idx = svg.children.indexOf(ref);
    svg.children.splice(idx, 0, child);
    child.parentNode = svg;
  };

  context.bizMapHoverEnter.call(region, { originalEvent: { pointerType: "mouse" } });
  assert.equal(svgClasses.has("biz-map-has-hover"), true);
  assert.equal(svg.children.length, 2);
  assert.equal(svg.children[0].attributes.class, "biz-map-hover-layer");
  assert.equal(svg.children[1], textGroup);

  context.bizMapHoverLeave.call(region);
  assert.equal(svgClasses.has("biz-map-has-hover"), false);
  assert.equal(svg.children.length, 1);
});

test("bizApplySelectedRegion marks svg/region/label and places selected region before text labels", () => {
  const { context, region, svg } = setup();
  const svgClasses = new Set();
  const regionClasses = new Set();
  const labelClasses = new Set();

  svg.classList = {
    add(name) { svgClasses.add(name); },
    has(name) { return svgClasses.has(name); }
  };
  region.classList = {
    add(name) { regionClasses.add(name); },
    has(name) { return regionClasses.has(name); }
  };
  const label = {
    id: "txt_districtz",
    classList: {
      add(name) { labelClasses.add(name); },
      has(name) { return labelClasses.has(name); }
    }
  };
  const textGroup = { id: "labels", parentNode: svg, contains: () => false };
  svg.children.push(textGroup);
  svg.querySelectorAll = selector => selector === "text" ? [{ parentNode: textGroup }] : [];
  svg.insertBefore = (child, ref) => {
    const idx = svg.children.indexOf(ref);
    svg.children.splice(idx, 0, child);
    child.parentNode = svg;
  };

  context.bizApplySelectedRegion(svg, region, label);

  assert.equal(svgClasses.has("biz-map-has-selected"), true);
  assert.equal(regionClasses.has("biz-map-selected"), true);
  assert.equal(labelClasses.has("biz-map-selected-label"), true);
  assert.equal(svg.children[0], region);
  assert.equal(svg.children[1], textGroup);
  assert.equal(svg.children[2], label);
});

test("bizApplySelectedRegion keeps inset-box region inside its box above white rect", () => {
  const { context, svg } = setup();
  const svgClasses = new Set();
  svg.classList = { add(n) { svgClasses.add(n); } };

  const earlierMainText = { id: "txt_main", parentNode: svg, contains: () => false };
  const insetBox = {
    id: "yongin_box",
    parentNode: svg,
    children: [],
    contains(el) { return this.children.includes(el); },
    querySelector(sel) { return sel === "text" ? localText : null; },
    insertBefore(child, ref) {
      const oldIdx = this.children.indexOf(child);
      if (oldIdx >= 0) this.children.splice(oldIdx, 1);
      const idx = this.children.indexOf(ref);
      this.children.splice(idx, 0, child);
    },
    appendChild(child) {
      const oldIdx = this.children.indexOf(child);
      if (oldIdx >= 0) this.children.splice(oldIdx, 1);
      this.children.push(child);
    }
  };
  const whiteRect = { id: "rect", parentNode: insetBox };
  const cheoinClasses = new Set();
  const cheoin = {
    id: "cheoinz",
    parentNode: insetBox,
    classList: { add(n) { cheoinClasses.add(n); } },
    compareDocumentPosition(other) {
      if (other === earlierMainText) return 2; // PRECEDING
      if (other === localText) return 4; // FOLLOWING
      return 0;
    }
  };
  const localTextClasses = new Set();
  const localText = {
    id: "txt_cheoinz",
    parentNode: insetBox,
    classList: { add(n) { localTextClasses.add(n); } }
  };

  insetBox.children.push(whiteRect, cheoin, localText);
  svg.children.push(earlierMainText, insetBox);
  svg.querySelectorAll = sel => sel === "text" ? [earlierMainText, localText] : [];

  context.bizApplySelectedRegion(svg, cheoin, localText);

  assert.equal(svg.children[0], earlierMainText);
  assert.equal(svg.children[1], insetBox);
  assert.deepEqual(insetBox.children, [whiteRect, cheoin, localText]);
  assert.equal(cheoinClasses.has("biz-map-selected"), true);
  assert.equal(localTextClasses.has("biz-map-selected-label"), true);
});

test("hover inside inset box clones label when insertTarget is a later inset box", () => {
  const { context, region, svg } = setup();
  const svgClasses = new Set();
  svg.classList = { add(n) { svgClasses.add(n); }, remove(n) { svgClasses.delete(n); } };

  const laterBox = {
    id: "hwaseong_box",
    parentNode: svg,
    contains: () => false,
    compareDocumentPosition: () => 2 // label is PRECEDING laterBox
  };
  svg.children.push(laterBox);
  svg.querySelector = () => null;
  svg.querySelectorAll = sel => sel === "text" ? [{ parentNode: laterBox }] : [];
  svg.insertBefore = (child, ref) => {
    const idx = svg.children.indexOf(ref);
    svg.children.splice(idx, 0, child);
    child.parentNode = svg;
  };

  context.bizMapHoverEnter.call(region, { originalEvent: { pointerType: "mouse" } });
  const layer = svg.children[0];
  assert.equal(layer.attributes.class, "biz-map-hover-layer");
  // Both region overlay and label overlay must be present so text is not hidden
  assert.equal(layer.children.length, 2);
});

test("bizGetStatusTextColor returns readable palette-matched text colors across themes", () => {
  const { context } = setup();
  const storage = {};
  context.localStorage = {
    getItem: k => storage[k] || null,
    setItem: (k, v) => { storage[k] = v; }
  };

  assert.equal(context.bizGetStatusTextColor("강한 상승"), "#1B7A4B");
  assert.equal(context.bizGetStatusTextColor("약한 상승"), "#2F8A56");
  assert.equal(context.bizGetStatusTextColor("보합"), "#A87600");
  assert.equal(context.bizGetStatusTextColor("나쁨"), "#C85D2A");
  assert.equal(context.bizGetStatusTextColor("매우나쁨"), "#C93B3B");
  assert.equal(context.bizGetStatusTextColor("알수없음"), "");

  storage.bizMapPalette = "editorial";
  assert.equal(context.bizGetStatusTextColor("좋음"), "#337A72");
  assert.equal(context.bizGetStatusTextColor("강한 하락"), "#A83A45");
});
