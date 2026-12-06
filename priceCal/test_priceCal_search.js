/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-05: 분양가 GENERATOR 카카오 위치 검색 모듈 및 단위 테스트 신규 추가
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "priceCal_search.js"), "utf8");

function createSearch(services) {
  const window = { kakao: { maps: { services } } };
  vm.runInNewContext(source, { window, Promise, isFinite, setTimeout, clearTimeout });
  return window.PriceCalSearch;
}

async function run() {
  const status = { OK: "OK", ZERO_RESULT: "ZERO_RESULT", ERROR: "ERROR" };
  const pending = {};
  const services = {
    Status: status,
    Geocoder: function () {
      this.addressSearch = (query, callback) => { pending["address:" + query] = callback; };
    },
    Places: function () {
      this.keywordSearch = (query, callback) => { pending["keyword:" + query] = callback; };
    }
  };
  const search = createSearch(services);
  const results = [];

  search.search("주소", (error, result) => results.push({ error, result }));
  await Promise.resolve();
  pending["address:주소"]([
    { x: "127.1", y: "37.5", address_name: "서울 주소 1" },
    { x: "127.2", y: "37.6", address_name: "서울 주소 2" }
  ], status.OK);
  assert.equal(results[0].result.items.length, 2);
  assert.equal(results[0].result.items[0].lat, 37.5);
  assert.equal(results[0].result.items[1].name, "서울 주소 2");
  assert.equal(pending["keyword:주소"], undefined);

  search.search("장소", (error, result) => results.push({ error, result }));
  await Promise.resolve();
  pending["address:장소"]([], status.ZERO_RESULT);
  let requestedPage;
  const pages = { current: 1, last: 2, gotoPage: (page) => { requestedPage = page; } };
  pending["keyword:장소"]([{ x: "126.9", y: "37.6", place_name: "장소명", road_address_name: "도로명 주소" }], status.OK, pages);
  assert.equal(results[1].result.items[0].lat, 37.6);
  assert.equal(results[1].result.items[0].lng, 126.9);
  assert.equal(results[1].result.items[0].name, "장소명");
  assert.equal(results[1].result.items[0].address, "도로명 주소");
  assert.equal(results[1].result.lastPage, 2);
  results[1].result.gotoPage(2);
  assert.equal(requestedPage, 2);

  search.search("없음", (error, result) => results.push({ error, result }));
  await Promise.resolve();
  pending["address:없음"]([], status.ZERO_RESULT);
  pending["keyword:없음"]([], status.ZERO_RESULT);
  assert.equal(results[2].error, null);
  assert.equal(results[2].result, null);

  search.search("실패", (error) => results.push({ error }));
  await Promise.resolve();
  pending["address:실패"]([], status.ERROR);
  assert.match(results[3].error.message, /실패/);
  assert.equal(pending["keyword:실패"], undefined);

  search.search("잘못된 좌표", (error) => results.push({ error }));
  await Promise.resolve();
  pending["address:잘못된 좌표"]([{ x: "bad", y: "37.5" }], status.OK);
  assert.match(results[4].error.message, /좌표/);

  search.search("이전", () => { throw new Error("오래된 검색 결과가 적용되었습니다."); });
  await Promise.resolve();
  search.search("최신", (error, result) => results.push({ error, result }));
  await Promise.resolve();
  pending["address:이전"]([{ x: "127", y: "37" }], status.OK);
  pending["address:최신"]([{ x: "128", y: "38" }], status.OK);
  assert.equal(results.length, 6);
  assert.equal(results[5].result.items[0].lng, 128);

  search.search("취소", () => { throw new Error("취소된 검색 결과가 적용되었습니다."); });
  await Promise.resolve();
  search.cancel();
  pending["address:취소"]([{ x: "127", y: "37" }], status.OK);
  assert.equal(results.length, 6);

  const noKeyWindow = {};
  vm.runInNewContext(source, { window: noKeyWindow, Promise, isFinite, setTimeout, clearTimeout });
  let loadError;
  noKeyWindow.PriceCalSearch.search("주소", (error) => { loadError = error; });
  await new Promise((resolve) => setImmediate(resolve));
  assert.match(loadError.message, /API 키/);

  console.log("priceCal search tests passed");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
