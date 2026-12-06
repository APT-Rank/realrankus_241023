/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-05: 분양가 GENERATOR 카카오 위치 검색 모듈 및 단위 테스트 신규 추가
 */
(function (root) {
  "use strict";

  var servicesPromise = null;
  var requestId = 0;

  function loadServices() {
    if (root.kakao && root.kakao.maps && root.kakao.maps.services) {
      return Promise.resolve(root.kakao.maps.services);
    }
    if (servicesPromise) return servicesPromise;

    servicesPromise = new Promise(function (resolve, reject) {
      if (typeof root.kakaoKey !== "string" || !root.kakaoKey) {
        reject(new Error("카카오 지도 API 키가 없습니다."));
        return;
      }

      var script = document.createElement("script");
      var timer = setTimeout(function () {
        script.remove();
        reject(new Error("카카오 지도 검색 서비스를 불러오는 시간이 초과되었습니다."));
      }, 10000);
      function fail() {
        clearTimeout(timer);
        script.remove();
        reject(new Error("카카오 지도 검색 서비스를 불러오지 못했습니다."));
      }
      script.onerror = fail;
      script.onload = function () {
        if (!root.kakao || !root.kakao.maps || typeof root.kakao.maps.load !== "function") {
          fail();
          return;
        }
        root.kakao.maps.load(function () {
          clearTimeout(timer);
          if (!root.kakao.maps.services) {
            fail();
            return;
          }
          resolve(root.kakao.maps.services);
        });
      };
      script.src = "https://dapi.kakao.com/v2/maps/sdk.js?appkey=" +
        encodeURIComponent(root.kakaoKey) + "&libraries=services&autoload=false";
      document.head.appendChild(script);
    }).catch(function (error) {
      servicesPromise = null;
      throw error;
    });
    return servicesPromise;
  }

  function cancel() {
    requestId++;
    var container = root.document && root.document.getElementById("mapSearchResults");
    if (container) {
      container.hidden = true;
      container.replaceChildren();
    }
  }

  function showResults(result, onSelect) {
    var container = document.getElementById("mapSearchResults");
    container.replaceChildren();
    var heading = document.createElement("div");
    heading.className = "pc-search-results-heading";
    heading.textContent = "검색 결과 (" + result.page + " / " + result.lastPage + " 페이지)";
    var close = document.createElement("button");
    close.type = "button";
    close.className = "pc-search-results-close";
    close.textContent = "닫기";
    close.addEventListener("click", cancel);
    heading.appendChild(close);
    container.appendChild(heading);

    var list = document.createElement("div");
    list.className = "pc-search-results-list";
    result.items.forEach(function (item) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "pc-search-result";
      var name = document.createElement("strong");
      name.textContent = item.name;
      button.appendChild(name);
      if (item.address && item.address !== item.name) {
        var address = document.createElement("span");
        address.textContent = item.address;
        button.appendChild(address);
      }
      button.addEventListener("click", function () {
        cancel();
        onSelect(item);
      });
      list.appendChild(button);
    });
    container.appendChild(list);

    if (result.lastPage > 1) {
      var navigation = document.createElement("div");
      navigation.className = "pc-search-results-pages";
      [["이전", result.page - 1], ["다음", result.page + 1]].forEach(function (entry) {
        var button = document.createElement("button");
        button.type = "button";
        button.textContent = entry[0];
        button.disabled = entry[1] < 1 || entry[1] > result.lastPage;
        button.addEventListener("click", function () {
          Array.prototype.forEach.call(navigation.querySelectorAll("button"), function (navButton) {
            navButton.disabled = true;
          });
          result.gotoPage(entry[1]);
        });
        navigation.appendChild(button);
      });
      container.appendChild(navigation);
    }
    container.hidden = false;
  }

  function search(query, callback) {
    var currentId = ++requestId;
    loadServices().then(function (services) {
      if (currentId !== requestId) return;

      function finish(results, status, pagination, allowKeyword) {
        if (currentId !== requestId) return;
        if (status === services.Status.ZERO_RESULT && allowKeyword) {
          new services.Places().keywordSearch(query, function (places, placeStatus, pages) {
            finish(places, placeStatus, pages, false);
          }, { size: 15 });
          return;
        }
        if (status === services.Status.ZERO_RESULT) {
          callback(null, null);
          return;
        }
        if (status !== services.Status.OK || !results || !results.length) {
          callback(new Error("카카오 지도 검색 요청에 실패했습니다."));
          return;
        }
        var items = [];
        for (var i = 0; i < results.length; i++) {
          var lat = Number(results[i].y);
          var lng = Number(results[i].x);
          if (!isFinite(lat) || !isFinite(lng) || !lat || !lng || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
            callback(new Error("카카오 지도 검색 결과의 좌표가 올바르지 않습니다."));
            return;
          }
          var address = results[i].road_address_name || results[i].address_name || "";
          items.push({ lat: lat, lng: lng, name: results[i].place_name || address || query, address: address });
        }
        callback(null, {
          items: items,
          page: pagination ? pagination.current : 1,
          lastPage: pagination ? pagination.last : 1,
          gotoPage: function (page) { pagination.gotoPage(page); }
        });
      }

      new services.Geocoder().addressSearch(query, function (results, status, pages) {
        finish(results, status, pages, true);
      }, { size: 15 });
    }, function (error) {
      if (currentId === requestId) callback(error);
    });
  }

  root.PriceCalSearch = { search: search, cancel: cancel, showResults: showResults };
})(window);
