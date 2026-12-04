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
