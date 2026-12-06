/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-05: 분양가 리포트 모바일 이미지 캡처 저장 단위 테스트 신규 추가
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "priceCal_report.js"), "utf8");
const dataUrl = "data:image/png;base64,cG5n";

function createEnvironment(options = {}) {
  const downloads = [];
  const revoked = [];
  const listeners = {};
  const children = [];

  function element(tag) {
    const node = {
      tagName: tag,
      style: {},
      hidden: false,
      events: {},
      setAttribute() {},
      addEventListener(name, callback) { this.events[name] = callback; },
      focus() { document.activeElement = this; },
      click() {
        if (tag === "a") downloads.push({ href: this.href, filename: this.download });
        if (this.events.click) this.events.click();
      },
      remove() {
        const index = children.indexOf(this);
        if (index >= 0) children.splice(index, 1);
      },
      querySelector(selector) {
        if (selector === ".pcr-radar-box") return { clientWidth: 420, clientHeight: 195 };
        if (selector === ".pcr-shell") return this;
        if (!this.parts) this.parts = {};
        if (!this.parts[selector]) {
          this.parts[selector] = element(selector);
          if (selector === ".pc-image-save-error") this.parts[selector].hidden = true;
        }
        return this.parts[selector];
      }
    };
    return node;
  }

  const document = {
    body: { appendChild(node) { children.push(node); } },
    createElement: element,
    addEventListener(name, callback) { listeners[name] = callback; },
    removeEventListener(name) { delete listeners[name]; }
  };
  const canvas = {
    toDataURL() { return options.dataUrl === undefined ? dataUrl : options.dataUrl; },
    toBlob(callback) { callback(options.nullBlob ? null : new Blob(["png"], { type: "image/png" })); }
  };
  if (options.noToBlob) delete canvas.toBlob;
  const navigator = {
    userAgent: options.userAgent || "",
    platform: options.platform || "",
    maxTouchPoints: options.maxTouchPoints || 0,
    share: options.share,
    canShare: options.canShare
  };
  const window = { Android: options.android, webkit: options.webkit };
  window.parent = options.parent || window;
  const url = {
    createObjectURL() { return "blob:test"; },
    revokeObjectURL(value) { revoked.push(value); }
  };
  const timers = [];
  vm.runInNewContext(source, {
    self: window, window, document, navigator, URL: url, Blob, File, Uint8Array, atob,
    Promise, console,
    html2canvas: () => Promise.resolve(canvas),
    setTimeout(callback, delay) {
      if (delay === 90) callback();
      else timers.push(callback);
    }
  });
  const context = {
    Core: { CURRENT_MONTH: "202612" },
    state: {
      lat: 0, lng: 0, targetPyeong: 34, targetHouseholds: 500,
      startYear: 2023, startMonth: "12", finalRatio: 0, housingRatio: 0,
      cpiRatio: 0, addonRatio: 0, depMode: "DEP_default",
      lastAgg: { validCount: 0, avgPyPrice: 0, minPyPrice: 0, maxPyPrice: 0 }
    },
    slots: [], regionLabel: "서울 강남", findCandidateByCode() { return null; }
  };
  return {
    run: () => window.PriceCalReport.exportA4LandscapeImage(context),
    modal: () => children.find((node) => node.className === "pc-image-save-overlay"),
    downloads, revoked, timers, listeners
  };
}

async function run() {
  let nativeCall;
  const android = createEnvironment({
    userAgent: "Android",
    android: { downloadImage(data, filename) { nativeCall = { data, filename }; } }
  });
  await android.run();
  assert.equal(nativeCall.data, dataUrl);
  assert.match(nativeCall.filename, /^리얼랭커스_분양가분석_서울_강남_.*\.png$/);
  assert.equal(android.downloads.length, 0);

  const parentAndroid = createEnvironment({
    android: {},
    parent: { Android: { downloadImage(data) { nativeCall = { data }; } } }
  });
  await parentAndroid.run();
  assert.equal(nativeCall.data, dataUrl);

  let iosNativeCall;
  const iosNative = createEnvironment({
    userAgent: "iPhone",
    webkit: { messageHandlers: { saveImage: { postMessage(data) { iosNativeCall = data; } } } }
  });
  await iosNative.run();
  assert.equal(iosNativeCall.base64Data, dataUrl);
  assert.equal(iosNativeCall.dataUrl, dataUrl);
  assert.match(iosNativeCall.fileName, /\.png$/);
  assert.equal(iosNative.modal(), undefined);

  let shared;
  const ios = createEnvironment({
    userAgent: "iPhone",
    canShare: ({ files }) => files.length === 1,
    share: (data) => { shared = data; return Promise.resolve(); }
  });
  await ios.run();
  const modal = ios.modal();
  assert.ok(modal);
  assert.equal(modal.querySelector(".pc-image-save-preview").src, "blob:test");
  assert.equal(modal.querySelector(".pc-image-save-share").hidden, false);
  modal.querySelector(".pc-image-save-share").click();
  assert.equal(shared.files[0].type, "image/png");
  assert.match(shared.files[0].name, /\.png$/);
  modal.querySelector(".pc-image-save-close").click();
  assert.equal(ios.modal(), undefined);
  assert.deepEqual(ios.revoked, ["blob:test"]);

  const cancelled = createEnvironment({
    userAgent: "iPhone", canShare: () => true,
    share: () => Promise.reject(Object.assign(new Error("cancelled"), { name: "AbortError" }))
  });
  await cancelled.run();
  cancelled.modal().querySelector(".pc-image-save-share").click();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(cancelled.modal().querySelector(".pc-image-save-error").hidden, true);

  const shareFailure = createEnvironment({
    userAgent: "iPhone", canShare: () => true,
    share: () => { throw new Error("share failed"); }
  });
  await shareFailure.run();
  shareFailure.modal().querySelector(".pc-image-save-share").click();
  assert.match(shareFailure.modal().querySelector(".pc-image-save-error").textContent, /길게/);
  assert.equal(shareFailure.modal().querySelector(".pc-image-save-error").hidden, false);

  const ipad = createEnvironment({ platform: "MacIntel", maxTouchPoints: 5 });
  await ipad.run();
  assert.equal(ipad.modal().querySelector(".pc-image-save-share").hidden, true);
  assert.match(ipad.modal().querySelector(".pc-image-save-tip").textContent, /길게/);
  ipad.listeners.keydown({ key: "Escape" });
  assert.equal(ipad.modal(), undefined);

  const noToBlob = createEnvironment({ userAgent: "iPhone", noToBlob: true });
  await noToBlob.run();
  assert.ok(noToBlob.modal());

  const browser = createEnvironment({ userAgent: "Android" });
  await browser.run();
  assert.equal(browser.downloads[0].href, "blob:test");
  browser.timers[0]();
  assert.deepEqual(browser.revoked, ["blob:test"]);

  const inaccessibleParent = {};
  Object.defineProperty(inaccessibleParent, "Android", {
    get() { throw Object.assign(new Error("cross-origin"), { name: "SecurityError" }); }
  });
  const embeddedBrowser = createEnvironment({ userAgent: "Android", parent: inaccessibleParent });
  await embeddedBrowser.run();
  assert.equal(embeddedBrowser.downloads[0].href, "blob:test");

  const desktop = createEnvironment();
  await desktop.run();
  assert.equal(desktop.downloads[0].href, dataUrl);

  await assert.rejects(createEnvironment({ userAgent: "iPhone", nullBlob: true }).run(), /이미지 파일/);
  await assert.rejects(createEnvironment({ dataUrl: "data:," }).run(), /이미지 데이터/);
  await assert.rejects(createEnvironment({
    android: { downloadImage() { throw new Error("bridge failed"); } }
  }).run(), /bridge failed/);
  console.log("priceCal report save tests passed");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
