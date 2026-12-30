/*
 * [RealRankus 업데이트 이력 (2026-12-27 ~ 2026-12-28)]
 * - 2026-12-27 ~ 2026-12-28: 즐겨찾기만 보기/내 예산 단지 보기 지도 마커 사전 필터링 및 3단계 축척 스케일링, Level 0/1/2 지역 마커·방문 뱃지 단일 오브젝트 통합 및 증분 갱신(깜빡임 제거), Small Marker 등급별 저채도 컬러 튜닝
 */
/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-07: calm clear-white visit/Talk rotating marker badges with TTL Firebase cache / center visit/Talk badge over marker and alternate with First Talk prompt / change marker visit/Talk badge rotation interval to 60 seconds
 * - 2026-12-08: streamline visit counter storage and reads
 * - 2026-12-09: R2 cache architecture, immutable per-pyeong filter, area presets, and modal stability
 */
/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-09)]
 * - 2026-12-07: 마커 방문자 및 랭커스톡 배지 순환 표시(60초 주기) 및 TTL 캐시 적용
 * - 2026-12-08: 최근 30일 방문자 수 조회 경량화
 * - 2026-12-09: searchingData O(1) 코드/시군구 인덱싱 및 평형별 최신 거래(sdate) 기준 원본 불변 마커 필터 적용 / 타 지역 마커 클릭 시 로딩 표시 및 모달 백드롭 소실 차단(closeBaseModalAndWait) / 현재 모달 단지 마커 1개만 바운스 유지
 */
//var isEn = (window.LANG === 'en') || (sessionStorage.getItem('LANG') === 'en');

var level0_markers = []
var level0_loc = []

var level1_markers = []
var level1_loc = []

var level2_markers = []
var level2_loc = []

var complex_small_markers = []
var complex_large_markers = []
var complex_visit_count_cache = {}
var complex_visit_fetched_at = {}
var complex_visit_badge_animated = {}
var region_visit_cache = Object.create(null)
var visit_requests_in_flight = Object.create(null)
var complex_talk_count_cache = {}
var _talkRegionFetchedAt = {}
var _visitRegionFetchedAt = {}
var _visitSummaryFetchedAt = 0
var _visitRegionSummaryLoaded = Object.create(null)
var _visitSummaryMetaLoaded = false
var _markerBadgePhase = "visit"
var _markerBadgeRotatorTimer = null
var VISIT_CACHE_TTL_MS = 15 * 60 * 1000 // 15분 (지역당 1회 읽기 후 로컬 캐시)
var TALK_CACHE_TTL_MS = 60 * 60 * 1000  // 60분 (지역당 1회 읽기 후 로컬 캐시)

// 2026-12-30: 지역 단위 최근 30일 방문수 1회 일괄 조회 (기존 N+1 마커 개별 쿼리 제거)
function loadRegionVisitCounts(regionId, onComplete) {
  if (!regionId || typeof firebase === "undefined" || !firebase.database) {
    if (typeof onComplete === "function") onComplete(false);
    return;
  }
  var now = Date.now();
  if (_visitRegionFetchedAt[regionId] && (now - _visitRegionFetchedAt[regionId]) < VISIT_CACHE_TTL_MS) {
    if (typeof onComplete === "function") onComplete(!!_visitRegionSummaryLoaded[regionId]);
    return;
  }

  var lsKey = "rr_visit_reg_" + regionId;
  try {
    var raw = localStorage.getItem(lsKey);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.ts && (now - parsed.ts) < VISIT_CACHE_TTL_MS && parsed.data && Object.keys(parsed.data).length > 0) {
        _visitRegionFetchedAt[regionId] = parsed.ts;
        _visitRegionSummaryLoaded[regionId] = true;
        Object.keys(parsed.data).forEach(function (code) {
          var vKey = "complex_" + code;
          var cnt = Number(parsed.data[code]) || 0;
          complex_visit_fetched_at[vKey] = parsed.ts;
          if (cnt >= min_visit) complex_visit_count_cache[vKey] = cnt;
          else complex_visit_count_cache[vKey] = cnt;
        });
        if (typeof onComplete === "function") onComplete(true);
        return;
      }
    }
  } catch (e) {}

  _visitRegionFetchedAt[regionId] = now;
  firebase.database().ref("realrankus_visit_region/" + regionId).get()
    .then(function (snap) {
      var data = snap.exists() ? (snap.val() || {}) : {};
      var keys = Object.keys(data);
      if (keys.length === 0) {
        _visitRegionSummaryLoaded[regionId] = false;
        if (typeof onComplete === "function") onComplete(false);
        return;
      }
      var ts = Date.now();
      _visitRegionFetchedAt[regionId] = ts;
      _visitRegionSummaryLoaded[regionId] = true;
      keys.forEach(function (code) {
        var vKey = "complex_" + code;
        complex_visit_fetched_at[vKey] = ts;
        complex_visit_count_cache[vKey] = Number(data[code]) || 0;
      });
      try {
        localStorage.setItem(lsKey, JSON.stringify({ ts: ts, data: data }));
      } catch (e) {}
      if (typeof onComplete === "function") onComplete(true);
    })
    .catch(function () {
      _visitRegionFetchedAt[regionId] = 0;
      if (typeof onComplete === "function") onComplete(false);
    });
}

function loadRegionSummaryVisits(onComplete) {
  if (typeof firebase === "undefined" || !firebase.database) {
    if (typeof onComplete === "function") onComplete(false);
    return;
  }
  var now = Date.now();
  if (_visitSummaryFetchedAt && (now - _visitSummaryFetchedAt) < VISIT_CACHE_TTL_MS) {
    if (typeof onComplete === "function") onComplete(_visitSummaryMetaLoaded);
    return;
  }

  var lsKey = "rr_visit_summary_regions";
  try {
    var raw = localStorage.getItem(lsKey);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.ts && (now - parsed.ts) < VISIT_CACHE_TTL_MS && parsed.data && Object.keys(parsed.data).length > 0) {
        _visitSummaryFetchedAt = parsed.ts;
        _visitSummaryMetaLoaded = true;
        Object.keys(parsed.data).forEach(function (k) {
          region_visit_cache[k] = { exists: true, count: Number(parsed.data[k]) || 0, fetchedAt: parsed.ts };
        });
        if (typeof onComplete === "function") onComplete(true);
        return;
      }
    }
  } catch (e) {}

  _visitSummaryFetchedAt = now;
  firebase.database().ref("realrankus_visit_summary/regions").get()
    .then(function (snap) {
      var data = snap.exists() ? (snap.val() || {}) : {};
      var keys = Object.keys(data);
      if (keys.length === 0) {
        _visitSummaryMetaLoaded = false;
        if (typeof onComplete === "function") onComplete(false);
        return;
      }
      var ts = Date.now();
      _visitSummaryFetchedAt = ts;
      _visitSummaryMetaLoaded = true;
      keys.forEach(function (k) {
        region_visit_cache[k] = { exists: true, count: Number(data[k]) || 0, fetchedAt: ts };
      });
      try {
        localStorage.setItem(lsKey, JSON.stringify({ ts: ts, data: data }));
      } catch (e) {}
      if (typeof onComplete === "function") onComplete(true);
    })
    .catch(function () {
      _visitSummaryFetchedAt = 0;
      if (typeof onComplete === "function") onComplete(false);
    });
}

function loadRegionTalkCounts(regionId) {
  if (!regionId || typeof firebase === "undefined" || !firebase.database) return;
  var now = Date.now();
  if (_talkRegionFetchedAt[regionId] && (now - _talkRegionFetchedAt[regionId]) < TALK_CACHE_TTL_MS) {
    return;
  }
  _talkRegionFetchedAt[regionId] = now;

  var lsKey = "rr_talk_cnt_" + regionId;
  try {
    var raw = localStorage.getItem(lsKey);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.ts && (now - parsed.ts) < TALK_CACHE_TTL_MS && parsed.data) {
        Object.keys(parsed.data).forEach(function (c) {
          complex_talk_count_cache[c] = Number(parsed.data[c]) || 0;
        });
        refreshVisibleTalkBadges();
        return;
      }
    }
  } catch (e) {}

  firebase.database().ref("realrankus_talk_count/" + regionId).once("value")
    .then(function (snap) {
      var data = snap.val() || {};
      Object.keys(data).forEach(function (c) {
        complex_talk_count_cache[c] = Number(data[c]) || 0;
      });
      try {
        localStorage.setItem(lsKey, JSON.stringify({ ts: Date.now(), data: data }));
      } catch (e) {}
      refreshVisibleTalkBadges();
    })
    .catch(function () {});
}

function renderComplexMarkerBadge(visitKey, phaseOverride) {
  var rawCode = String(visitKey || "").replace(/^complex_/, "");
  var visitCount = complex_visit_count_cache[visitKey] || 0;
  var talkCount = complex_talk_count_cache[rawCode] || 0;
  var hasVisit = visitCount >= min_visit;
  var hasTalk = talkCount > 0;
  var $el = $("#visit_" + visitKey);
  if (!$el.length) return;

  if (!hasVisit && !hasTalk) {
    $el.css({ opacity: 0 }).removeClass("is-talk-mode").empty();
    return;
  }

  var phase = phaseOverride || _markerBadgePhase;
  // 방문수가 있는 단지는 톡이 0개여도 '#명 방문' <-> '첫 Talk 쓰기' 교대 노출로 랭커스톡 인지·참여 유도
  var showTalk = (!hasVisit && hasTalk) || (hasVisit && phase === "talk");
  var talkText = hasTalk
    ? (talkCount.toLocaleString() + (isEn ? " Talks" : "개 Talk"))
    : (isEn ? "First Talk" : "첫 Talk 쓰기");
  var nextHtml = showTalk
    ? talkText
    : (visitCount.toLocaleString() + (isEn ? " visits" : "명 방문"));

  $el.html(nextHtml);
  if (showTalk) $el.addClass("is-talk-mode");
  else $el.removeClass("is-talk-mode");

  if (!complex_visit_badge_animated[visitKey]) {
    $el.stop(true, true).animate({ opacity: "1", marginTop: "0px" }, 250);
    complex_visit_badge_animated[visitKey] = true;
  } else {
    $el.css({ opacity: 1, marginTop: "0px" });
  }
}

function refreshVisibleTalkBadges() {
  Object.keys(complex_talk_count_cache).forEach(function (code) {
    if (complex_talk_count_cache[code] > 0) {
      renderComplexMarkerBadge("complex_" + code);
    }
  });
  ensureMarkerBadgeRotator();
}

function ensureMarkerBadgeRotator() {
  if (_markerBadgeRotatorTimer) return;
  _markerBadgeRotatorTimer = setInterval(function () {
    _markerBadgePhase = _markerBadgePhase === "visit" ? "talk" : "visit";
    var targetKeys = {};
    Object.keys(complex_visit_count_cache).forEach(function (vk) {
      if ((complex_visit_count_cache[vk] || 0) >= min_visit) targetKeys[vk] = true;
    });
    Object.keys(complex_talk_count_cache).forEach(function (code) {
      if ((complex_talk_count_cache[code] || 0) > 0) targetKeys["complex_" + code] = true;
    });
    Object.keys(targetKeys).forEach(function (visitKey) {
      var rawCode = visitKey.replace(/^complex_/, "");
      var hasVisit = (complex_visit_count_cache[visitKey] || 0) >= min_visit;
      // 방문수가 없는 톡 전용 단지는 톡 고정, 방문수가 있는 단지는 방문 <-> 톡 교대
      if (!hasVisit) return;
      var $el = $("#visit_" + visitKey);
      if (!$el.length) return;
      $el.addClass("is-fading");
      setTimeout(function () {
        renderComplexMarkerBadge(visitKey, _markerBadgePhase);
        $el.removeClass("is-fading");
      }, 150);
    });
  }, 60000);
}

var all_markers = []
var _rrLastZoomRedrawAt = 0;
var _rrLastZoomRedrawVal = -1;
var _rrLastZoomCenterLat = 0;
var _rrLastZoomCenterLng = 0;
var _rrActiveRegionTier = "";
var _rrActiveRegionMarkerMap = {};
var defaultMapReady = false
var regionUpdatePending = false

var defaultMap = ""
var regionMapData = ""

var last_zoom = 16

var web_level_control = [16, 15, 14, 11, 7]
var mobile_level_control = [15, 14, 13, 10, 7]

//각 레벨에서 최소 몇 명 이상의 방문자를 표시할 것인지?
var min_level0_visit = 0
var min_level1_visit = 0
var min_level2_visit = 0
var min_small_market_visit = 0
var min_large_market_visit = 0
var min_visit = 0

/*
  if(zoom >= 16){      
    //createLargeMarker(marker_coordinations)
    createLargeMarker(show_up_complexs)
  }
  else if(zoom < 16 && zoom >= 15){      
    createSmallMarker(show_up_complexs)
  }
  else if(zoom < 15 && zoom >= 13){
    createLevel2Marker(level2_loc)
  }
  else if(zoom < 13 && zoom >= 10){      
    createLevel1Marker(level1_loc)
  }
  else if(zoom < 10 && zoom >= 6){      
    createLevel0Marker(level0_loc)
  }

*/
function loadMap(center_x, center_y) {
  defaultMapReady = false
  coord_y = center_y
  coord_x = center_x

  if (isMobile) {
    dw = window.innerWidth
    if (selectedRegion != "Korea") {
      dh = window.innerHeight - $("#linkToAptrank_bottom").height() - $("#titleBar").height() - $("#selections").height() - $("#weight").height()
    }
    else {
      dh = window.innerHeight - $("#linkToAptrank_bottom").height() - $("#titleBar").height() - $("#selections").height()
    }
    zoom_control = true
    zoom_level = 16
  }
  else {
    var mediaW = window.innerWidth;
    var clientW = document.documentElement.clientWidth || mediaW;
    var listW = mediaW >= 1280 ? 600 : (mediaW >= 1024 ? 440 : 0);
    var boundedHeight = Math.max(window.innerHeight, 500);
    dw = Math.max(320, clientW - listW);
    dh = boundedHeight - ($("#linkToAptrank_bottom").height() || 50);
    zoom_control = true
    zoom_level = 16
  }

  if (selectedRegion == "Korea") {
    zoom_level = 8
  }

  var savedLat = localStorage.getItem("lastMapLat");
  var savedLng = localStorage.getItem("lastMapLng");
  var savedZoom = localStorage.getItem("lastMapZoom");

  var urlParams = new URLSearchParams(window.location.search);
  var hasUrlParam = urlParams.has("cpx") || urlParams.has("reg") || urlParams.has("sub") || urlParams.has("apt") || urlParams.has("complex");

  if (!hasUrlParam && savedLat && savedLng) {
    coord_y = parseFloat(savedLat);
    coord_x = parseFloat(savedLng);
  }
  if (!hasUrlParam && savedZoom) {
    zoom_level = parseInt(savedZoom, 10);
  }

  var MapOptions = {
    center: new naver.maps.LatLng(Number(coord_y), Number(coord_x)),
    size: new naver.maps.Size(dw, dh),
    zoom: zoom_level, //지도의 초기 줌 레벨
    zoomControl: zoom_control, //줌 컨트롤의 표시 여부
    zoomControlOptions: {
      style: naver.maps.ZoomControlStyle.SMALL,
      position: naver.maps.Position.TOP_RIGHT
    },
    // 2026-11-23: 모바일 하단 축척(scaleControl) 및 © NAVER Corp.(mapDataControl) 숨김 처리
    scaleControl: !isMobile,
    mapDataControl: !isMobile,
    draggable: true,
    pinchZoom: true,
    scrollWheel: true,
    keyboardShortcuts: true,
    disableDoubleTapZoom: true,
    disableDoubleClickZoom: true,
    disableTwoFingerTapZoom: true,
  };

  defaultMap = new naver.maps.Map("dataMap", MapOptions);
  // 수정일: 2026-10-05 — 지도 idle을 지역 데이터 로딩의 준비 완료 기준으로 사용합니다.

  // Remove any previously added button to prevent duplicates on reload
  $("#btn_current_location").remove();

  var locationBtnHtml = '<button id="btn_current_location" class="map-btn-location" type="button" title="Current location" style="position: absolute; top: 75px; right: -4px; background-color: #fff; border: 1px solid rgba(0,0,0,0.3); border-radius: 50%; box-shadow: 0 1px 3px rgba(0,0,0,0.2); width: 38px; height: 38px; cursor: pointer; display: flex; justify-content: center; align-items: center; z-index: 850; padding: 0; transition: background-color 0.2s, transform 0.1s;">' +
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#333" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<circle cx="12" cy="12" r="7"></circle><circle cx="12" cy="12" r="2"></circle><line x1="12" y1="1" x2="12" y2="5"></line><line x1="12" y1="19" x2="12" y2="23"></line><line x1="1" y1="12" x2="5" y2="12"></line><line x1="19" y1="12" x2="23" y2="12"></line></svg></button>';

  $("#dataMap").append(locationBtnHtml);

  $("#btn_current_location").on("click", function () {
    var $btn = $(this);

    if ($btn.hasClass("loading")) return;

    $btn.addClass("loading");
    if (!$btn.data("original-content")) {
      $btn.data("original-content", $btn.html());
    }

    $btn.css({
      "background-color": "#333",
      "border-color": "#333"
    });
    $btn.html('<div class="spinner-border spinner-border-sm text-white" role="status"></div>');

    activateCurrentLocation();
  });

  var bounds = defaultMap.getBounds(),
    southWest = bounds.getSW(),
    northEast = bounds.getNE(),
    lngSpan = northEast.lng() - southWest.lng(),
    latSpan = northEast.lat() - southWest.lat();

  // 수정일: 2026-10-05 — 지도 이동·확대 후 마커 갱신이 끝나면 선택된 단지 애니메이션을 이어갑니다.
  naver.maps.Event.addListener(defaultMap, 'idle', function () {
    if (!defaultMapReady) {
      defaultMapReady = true
      if (regionUpdatePending) {
        regionUpdatePending = false
        updateRegion()
      }
    }

    if (selectedSubRegion == "Living_Top300" || selectedSubRegion == "Trans_Top300" || selectedSubRegion == "Infra_Top300"
      || selectedSubRegion == "Edu_Top300" || selectedSubRegion == "Balanced_Top300") {
      createTopMarker(top_300_data)
      return
    }

    removeMarkers()

    current_zoom = defaultMap.getZoom()
    current_pos = defaultMap.getCenterPoint()
    projection = defaultMap.getProjection();
    current_coord = projection.fromPointToCoord(current_pos)

    origin_lat = current_coord['y']
    origin_lng = current_coord['x']

    if (origin_lat && origin_lng) {
      localStorage.setItem("lastMapLat", origin_lat);
      localStorage.setItem("lastMapLng", origin_lng);
      localStorage.setItem("lastMapZoom", current_zoom);
    }

    nearby_region = []
    nearby_region = findNearbyRegion(origin_lat, origin_lng, 30)

    show_up_complexs = []
    show_up_complexs = defineMarkerList(nearby_region)
    //getDistanceFromLatLonInKm()

    showHideMarker(current_zoom)
    refreshMapComplexScores(false).then(animatePendingSelectionMarker)
  });

  naver.maps.Event.addListener(defaultMap, 'zoom_changed', function (zoom) {
    current_zoom = defaultMap.getZoom()
  });
}

function showHideMarker(zoom, suppressSelectionAnimation) {
  if (isMobile) {
    zoom_levels = mobile_level_control
    //[16, 15, 13, 10, 6]
  }
  else {
    zoom_levels = web_level_control
    //[15, 14, 13, 10, 6]
  }

  if (selectedSubRegion == "Living_Top300" || selectedSubRegion == "Trans_Top300" || selectedSubRegion == "Infra_Top300"
    || selectedSubRegion == "Edu_Top300" || selectedSubRegion == "Balanced_Top300") {
    return
  }

  var rrViewMode = (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.getViewMode === "function")
    ? window.RealrankusPersonalization.getViewMode()
    : "all";
  var isFavViewMode = rrViewMode === "fav";
  var isBudgetViewMode = rrViewMode === "budget";

  var nextRegionTier = "";
  var lv1ZoomScale = 1;
  if (!isFavViewMode && !isBudgetViewMode) {
    if (zoom < zoom_levels[1] && zoom >= zoom_levels[2]) {
      nextRegionTier = "lv2";
    } else if (zoom < zoom_levels[2] && zoom >= zoom_levels[3]) {
      var lv1TopZoom = zoom_levels[2] - 1;
      if (zoom >= lv1TopZoom) lv1ZoomScale = 0.95;
      else if (zoom === lv1TopZoom - 1) lv1ZoomScale = 0.8;
      else lv1ZoomScale = isMobile ? 0.68 : 0.8;
      nextRegionTier = "lv1_" + lv1ZoomScale;
    } else if (zoom < zoom_levels[3] && zoom >= zoom_levels[4]) {
      nextRegionTier = "lv0";
    }
  }

  // 같은 지역 축척 단계에서 지도를 이동할 때는 기존 마커를 지우지 않고 증분 갱신(깜빡임 방지)
  if (nextRegionTier && nextRegionTier === _rrActiveRegionTier && Object.keys(_rrActiveRegionMarkerMap).length > 0) {
    if (nextRegionTier === "lv2") {
      createLevel2Marker(level2_loc, true);
      min_visit = min_level2_visit;
    } else if (nextRegionTier.indexOf("lv1_") === 0) {
      createLevel1Marker(level1_loc, true, lv1ZoomScale);
      min_visit = min_level1_visit;
    } else if (nextRegionTier === "lv0") {
      createLevel0Marker(level0_loc, true);
      min_visit = min_level0_visit;
    }
    keepCurrentLocationMarkerOnTop();
    return;
  }

  removeMarkers()
  _rrActiveRegionTier = nextRegionTier;

  if (isFavViewMode) {
    // 즐겨찾기만 보기: 전국 전체 데이터(searchingData.data)에서 즐겨찾기 단지(최대 30개)만 직접 추출해 모든 축척에서 Large Marker 유지
    var favPool = (typeof searchingData !== "undefined" && searchingData && Array.isArray(searchingData.data) && searchingData.data.length > 0)
      ? searchingData.data
      : (Array.isArray(show_up_complexs) ? show_up_complexs : []);
    var favOnly = favPool.filter(function (c) {
      if (!c) return false;
      var cCode = c["검색코드"] || c["code"] || "";
      return window.RealrankusPersonalization && window.RealrankusPersonalization.shouldShowComplexOnMap(cCode);
    });
    createLargeMarker(favOnly);
    min_visit = min_large_market_visit;
  }
  else if (isBudgetViewMode) {
    // 내 예산 단지 보기: 축척을 줄여도 보라색 지역 방문자 마커를 노출하지 않고 예산 조건 일치 단지만 표시
    var budgetPool = [];
    if (zoom < 12 && window.sortData && Array.isArray(window.sortData.data)) {
      // 광역 축소 시에는 현재 선택 지역의 예산 일치 단지만 표시해 멈춤 방지
      var curCodeSet = {};
      for (var si = 0; si < window.sortData.data.length; si++) {
        if (window.sortData.data[si] && window.sortData.data[si]["검색코드"] != null) {
          curCodeSet[String(window.sortData.data[si]["검색코드"])] = true;
        }
      }
      var allPool = (typeof searchingData !== "undefined" && searchingData && Array.isArray(searchingData.data))
        ? searchingData.data
        : (Array.isArray(show_up_complexs) ? show_up_complexs : []);
      budgetPool = allPool.filter(function (c) {
        if (!c) return false;
        var cc = String(c["검색코드"] || c["code"] || "");
        return curCodeSet[cc] && window.RealrankusPersonalization && window.RealrankusPersonalization.shouldShowComplexOnMap(cc);
      });
    } else {
      budgetPool = (Array.isArray(show_up_complexs) ? show_up_complexs : []).filter(function (c) {
        return c && window.RealrankusPersonalization && window.RealrankusPersonalization.shouldShowComplexOnMap(c["검색코드"] || c["code"] || "");
      });
    }
    if (zoom >= zoom_levels[0]) {
      createLargeMarker(budgetPool);
    } else {
      createSmallMarker(budgetPool);
    }
    min_visit = min_large_market_visit;
  }
  else if (zoom >= zoom_levels[0]) {
    createLargeMarker(show_up_complexs)
    min_visit = min_large_market_visit
  }
  else if (zoom < zoom_levels[0] && zoom >= zoom_levels[1]) {
    createSmallMarker(show_up_complexs)
    min_visit = min_large_market_visit
  }
  else if (zoom < zoom_levels[1] && zoom >= zoom_levels[2]) {
    createLevel2Marker(level2_loc)
    min_visit = min_level2_visit
  }
  else if (zoom < zoom_levels[2] && zoom >= zoom_levels[3]) {
    createLevel1Marker(level1_loc, false, lv1ZoomScale)
    min_visit = min_level1_visit
  }
  else if (zoom < zoom_levels[3] && zoom >= zoom_levels[4]) {
    createLevel0Marker(level0_loc)
    min_visit = min_level0_visit
  }

  if (current_selection != "" && !suppressSelectionAnimation) {
    for (var i in all_markers) {
      if (all_markers[i]['code'] == current_selection) {
        animateMarker(all_markers[i], window["visit_obj_" + current_selection])
        break;
      }
    }
  }

  setGradeFilter()
  keepCurrentLocationMarkerOnTop()
}

var _rrAnimateMarkerTimer = null;
var _rrActiveAnimatedMarkers = [];

function removeAnimation() {
  if (_rrAnimateMarkerTimer) {
    clearTimeout(_rrAnimateMarkerTimer);
    _rrAnimateMarkerTimer = null;
  }

  for (var a = 0; a < _rrActiveAnimatedMarkers.length; a++) {
    if (_rrActiveAnimatedMarkers[a] && typeof _rrActiveAnimatedMarkers[a].setAnimation === "function") {
      _rrActiveAnimatedMarkers[a].setAnimation(null);
    }
  }
  _rrActiveAnimatedMarkers = [];

  for (var i = 0; i < all_markers.length; i++) {
    if (all_markers[i] && typeof all_markers[i].setAnimation === "function") {
      all_markers[i].setAnimation(null);
    }
  }
}

function animateMarker(marker, visit_marker) {
  removeAnimation();

  _rrAnimateMarkerTimer = setTimeout(function () {
    _rrAnimateMarkerTimer = null;
    removeAnimation();
    if (marker && typeof marker.setAnimation === "function") {
      marker.setAnimation(naver.maps.Animation.BOUNCE);
      _rrActiveAnimatedMarkers.push(marker);
    }
    if (visit_marker && visit_marker !== marker && typeof visit_marker.setAnimation === "function") {
      visit_marker.setAnimation(naver.maps.Animation.BOUNCE);
      _rrActiveAnimatedMarkers.push(visit_marker);
    }
  }, 120);
}

var pendingSelectionAnimationCode = "";

function animatePendingSelectionMarker() {
  if (!pendingSelectionAnimationCode) return;
  if (String(current_selection) != pendingSelectionAnimationCode) {
    pendingSelectionAnimationCode = "";
    return;
  }

  for (var i = 0; i < all_markers.length; i++) {
    if (String(all_markers[i].code) == pendingSelectionAnimationCode) {
      var marker = all_markers[i];
      if (marker.getMap && marker.getMap()) {
        var selectedCode = pendingSelectionAnimationCode;
        pendingSelectionAnimationCode = "";
        animateMarker(marker, window["visit_obj_" + selectedCode]);
      }
      return;
    }
  }
}

var mapComplexScoreCache = new Map();
var mapComplexScoreRequests = new Map();
var mapComplexScoreFailureUntil = new Map();
var mapComplexScoreRefreshVersion = 0;

// 수정일: 2026-10-04 — 월·지역·단지코드를 결합해 메모리 점수 캐시의 고유 키를 만듭니다.
function getMapComplexScoreKey(month, regionCode, complexCode) {
  return month + ":" + regionCode + ":" + complexCode;
}

// 수정일: 2026-10-04, 2026-10-05 — 설정 가중치를 정규화하며 교통우선은 지원 지역에만 반영합니다.
function getMapComplexScoreWeights() {
  var living = Number(valLiving);
  var trans = Number(valTrans);
  var infra = Number(valInfra);
  var edu = Number(valEdu);
  var hasTransportWeight = supportsTransportPriority(selectedRegion);
  var total = living + infra + edu + (hasTransportWeight ? trans : 0);

  if (!Number.isFinite(total) || total <= 0) return null;
  return {
    living: living / total,
    trans: hasTransportWeight ? trans / total : 0,
    infra: infra / total,
    edu: edu / total,
  };
}

// 수정일: 2026-10-04 — 지역·단지별 Firestore 총점과 설정 가중치로 지도 마커 점수를 계산합니다.
function getMapDisplayedComplexValue(complex) {
  var originalValue = Number(complex["가치 총점"]);
  if (sortSelection == "sortDefault" || selectedRegion == "Korea") return originalValue;

  var regionCode = String(complex.gungu || "").split("_", 1)[0];
  var complexCode = String(complex["검색코드"] || "").trim();
  if (!regionCode || !complexCode) return originalValue;

  var score = mapComplexScoreCache.get(getMapComplexScoreKey(selectedMonth, regionCode, complexCode));
  var weights = getMapComplexScoreWeights();
  if (!score || !weights || ![score.livingTotal, score.infraTotal, score.educationTotal].every(Number.isFinite)) {
    return originalValue;
  }

  var value = score.livingTotal * weights.living
    + score.infraTotal * weights.infra
    + score.educationTotal * weights.edu;
  if (weights.trans && Number.isFinite(score.transportTotal)) {
    value += score.transportTotal * weights.trans;
  }
  return Number.isFinite(value) ? value : originalValue;
}

// 수정일: 2026-10-04 — 현재 지도 화면 안에 있는 단지만 골라 점수 조회 대상을 구성합니다.
function getVisibleMapComplexes() {
  if (!defaultMap || !show_up_complexs || !show_up_complexs.length) return [];
  var mapBounds = defaultMap.getBounds();
  return show_up_complexs.filter(function (complex) {
    var lat = Number(complex.lat);
    var lng = Number(complex.lng);
    return Number.isFinite(lat) && Number.isFinite(lng)
      && mapBounds.hasLatLng(new naver.maps.LatLng(lat, lng));
  });
}

// 수정일: 2026-10-04 — Firestore에서 지역별 단지 총점을 묶음 조회해 메모리 캐시에 저장합니다.
function fetchMapComplexScores(complexes, month) {
  var regions = new Map();
  var pendingRequests = new Set();
  var now = Date.now();

  complexes.forEach(function (complex) {
    var regionCode = String(complex.gungu || "").split("_", 1)[0];
    var complexCode = String(complex["검색코드"] || "").trim();
    if (!regionCode || !complexCode) return;

    var scoreKey = getMapComplexScoreKey(month, regionCode, complexCode);
    if (mapComplexScoreCache.has(scoreKey)) return;
    var inFlightRequest = mapComplexScoreRequests.get(scoreKey);
    if (inFlightRequest) {
      pendingRequests.add(inFlightRequest);
      return;
    }
    if ((mapComplexScoreFailureUntil.get(scoreKey) || 0) > now) return;

    if (!regions.has(regionCode)) regions.set(regionCode, new Set());
    regions.get(regionCode).add(complexCode);
  });

  regions.forEach(function (complexCodes, regionCode) {
    var codes = Array.from(complexCodes);
    for (var start = 0; start < codes.length; start += 30) {
      (function (currentRegionCode, batchCodes) {
        var batchKeys = batchCodes.map(function (code) {
          return getMapComplexScoreKey(month, currentRegionCode, code);
        });
        var collection = firebase.firestore()
          .collection("complex_scores").doc(month)
          .collection("regions").doc(currentRegionCode)
          .collection("complexes");
        var request;

        request = collection
          .where(firebase.firestore.FieldPath.documentId(), "in", batchCodes)
          .get()
          .then(function (snapshot) {
            batchKeys.forEach(function (key) { mapComplexScoreCache.set(key, null); });
            snapshot.forEach(function (document) {
              mapComplexScoreCache.set(
                getMapComplexScoreKey(month, currentRegionCode, document.id),
                document.data(),
              );
            });
            return true;
          })
          .catch(function (error) {
            batchKeys.forEach(function (key) {
              mapComplexScoreFailureUntil.set(key, Date.now() + 30000);
            });
            console.warn("Firestore map scores could not be loaded.", error);
            return false;
          })
          .finally(function () {
            batchKeys.forEach(function (key) {
              if (mapComplexScoreRequests.get(key) === request) mapComplexScoreRequests.delete(key);
            });
          });

        batchKeys.forEach(function (key) { mapComplexScoreRequests.set(key, request); });
        pendingRequests.add(request);
      })(regionCode, codes.slice(start, start + 30));
    }
  });

  return Promise.all(Array.from(pendingRequests));
}

// 수정일: 2026-10-04 — 월·지역·정렬·가중치·표시 단지 목록을 묶어 조회 결과의 유효성을 확인합니다.
function getMapComplexScoreContext(complexes) {
  var visibleKeys = complexes.map(function (complex) {
    var regionCode = String(complex.gungu || "").split("_", 1)[0];
    var complexCode = String(complex["검색코드"] || "").trim();
    return getMapComplexScoreKey(selectedMonth, regionCode, complexCode);
  }).sort();
  return JSON.stringify([
    selectedMonth, selectedRegion, sortSelection, valLiving, valTrans, valInfra, valEdu, visibleKeys,
  ]);
}

// 수정일: 2026-10-04 — 현재 지도 화면의 단지 점수를 불러온 뒤 마커를 갱신합니다.
function refreshMapComplexScores(redrawImmediately) {
  var requestVersion = ++mapComplexScoreRefreshVersion;
  var zoomLevels = isMobile ? mobile_level_control : web_level_control;
  var isTop300 = ["Living_Top300", "Trans_Top300", "Infra_Top300", "Edu_Top300", "Balanced_Top300"].includes(selectedSubRegion);

  if (redrawImmediately) showHideMarker(current_zoom, true);
  if (sortSelection == "sortDefault" || selectedRegion == "Korea" || isTop300 || current_zoom < zoomLevels[1]) return Promise.resolve();

  var visibleComplexes = getVisibleMapComplexes();
  var context = getMapComplexScoreContext(visibleComplexes);
  return fetchMapComplexScores(visibleComplexes, selectedMonth).then(function (results) {
    if (results.some(Boolean)
      && requestVersion == mapComplexScoreRefreshVersion
      && context == getMapComplexScoreContext(getVisibleMapComplexes())) {
      showHideMarker(current_zoom, true);
    }
  });
}

var _searchingIndexSource = null;
var _searchingByCodeMap = new Map();
var _searchingByRegionCodeMap = new Map();

function parseDealDateNum(raw) {
  if (raw == null) return 0;
  var digits = String(raw).replace(/[^0-9]/g, "");
  if (digits.length === 6) return Number("20" + digits) || 0;
  if (digits.length === 8) return Number(digits) || 0;
  return 0;
}

function getComplexParsedDeals(complex) {
  if (!complex) return [];
  if (Array.isArray(complex._parsedDeals)) return complex._parsedDeals;

  var areaArr = complex.area != null && complex.area !== "" ? String(complex.area).split(",") : [];
  var sPriceArr = complex.sprice != null && complex.sprice !== "" ? String(complex.sprice).split(",") : [];
  var rPriceArr = complex.rprice != null && complex.rprice !== "" ? String(complex.rprice).split(",") : [];
  var ratioArr = complex.ratio != null && complex.ratio !== "" ? String(complex.ratio).split(",") : [];
  var sDateArr = complex.sdate != null && complex.sdate !== "" ? String(complex.sdate).split(",") : [];

  var len = Math.max(areaArr.length, sPriceArr.length);
  var deals = [];
  for (var idx = 0; idx < len; idx++) {
    var aVal = Number(areaArr[idx]);
    var sVal = Number(sPriceArr[idx]);
    var rVal = Number(rPriceArr[idx]);
    var rtVal = Number(ratioArr[idx]);
    var dRaw = sDateArr[idx] != null ? String(sDateArr[idx]).trim() : "";
    deals.push({
      area: isNaN(aVal) ? -1 : aVal,
      sprice: isNaN(sVal) ? -1 : sVal,
      rprice: isNaN(rVal) ? -1 : rVal,
      ratio: isNaN(rtVal) ? -1 : rtVal,
      sdateRaw: dRaw,
      sdateNum: parseDealDateNum(dRaw)
    });
  }
  complex._parsedDeals = deals;
  return deals;
}

function rebuildSearchingDataIndex(list) {
  _searchingByCodeMap = new Map();
  _searchingByRegionCodeMap = new Map();
  _searchingIndexSource = list || null;
  if (!Array.isArray(list)) return;

  for (var i = 0; i < list.length; i++) {
    var item = list[i];
    if (!item) continue;
    var code = item["검색코드"];
    if (code != null) {
      _searchingByCodeMap.set(String(code), item);
    }
    var gungu = item.gungu ? String(item.gungu) : "";
    var regionCode = gungu ? gungu.split("_", 1)[0] : "";
    if (regionCode) {
      var bucket = _searchingByRegionCodeMap.get(regionCode);
      if (!bucket) {
        bucket = [];
        _searchingByRegionCodeMap.set(regionCode, bucket);
      }
      bucket.push(item);
    }
  }
}

function ensureSearchingDataIndex() {
  if (typeof searchingData === "undefined" || !searchingData || !Array.isArray(searchingData.data)) return;
  if (_searchingIndexSource !== searchingData.data) {
    rebuildSearchingDataIndex(searchingData.data);
  }
}

function defineMarkerList(nearby_region) {
  ensureSearchingDataIndex();
  var result = [];
  var seen = new Set();

  if (_searchingByRegionCodeMap.size > 0 && Array.isArray(nearby_region)) {
    for (var k = 0; k < nearby_region.length; k++) {
      var rCode = nearby_region[k] && nearby_region[k]["법정동코드"] != null
        ? String(nearby_region[k]["법정동코드"])
        : "";
      if (!rCode) continue;
      var bucket = _searchingByRegionCodeMap.get(rCode);
      if (!bucket) continue;
      for (var b = 0; b < bucket.length; b++) {
        var item = bucket[b];
        var key = String(item["검색코드"]);
        if (!seen.has(key)) {
          seen.add(key);
          result.push(item);
        }
      }
    }
  }

  // gungu 매핑이 비어 있는 예외 데이터에 대한 기존 주소 매칭 폴백
  if (result.length === 0 && searchingData && Array.isArray(searchingData.data)) {
    for (var j = 0; j < searchingData.data.length; j++) {
      var complex = searchingData.data[j];
      var address = complex["법정동주소"] || "";
      for (var n = 0; n < nearby_region.length; n++) {
        var searching_address = isEn ? nearby_region[n]["Law_Addr_EN"] : nearby_region[n]["법정동명"];
        if (searching_address && address.includes(searching_address)) {
          var cKey = String(complex["검색코드"]);
          if (!seen.has(cKey)) {
            seen.add(cKey);
            result.push(complex);
          }
          break;
        }
      }
    }
  }

  return result;
}

function findNearbyRegion(origin_lat, origin_lng, area_distance) {
  nearby_result = []
  nearby_regions = []
  for (var i in level1_loc) {
    dest_lat = level1_loc[i]['lat']
    dest_lng = level1_loc[i]['lng']
    distance = getDistanceFromLatLonInKm(origin_lat, origin_lng, dest_lat, dest_lng)

    if (distance < area_distance) {
      nearby_regions.push(level1_loc[i])
    }
  }

  nearby_result = nearby_regions

  if (nearby_result.length == 0) {
    nearby_result = findNearbyRegion(origin_lat, origin_lng, area_distance + 5)
  }

  return nearby_result
}

/**
 * @function findClosestRegion
 * @description 주어진 지도 중심 좌표(origin_lat, origin_lng)를 기준으로 가장 가까운 시군구(level1_loc) 정보를 반환합니다.
 * 지도 드래그 후 앱을 재접속했을 때 마지막에 보고 있던 지도 위치를 기반으로 해당 지역 데이터를 로드하기 위해 사용됩니다.
 * @param {number} origin_lat - 기준이 되는 위도 (마지막 지도의 중심 y좌표)
 * @param {number} origin_lng - 기준이 되는 경도 (마지막 지도의 중심 x좌표)
 * @returns {Object|null} 기준 좌표에서 가장 가까운 거리에 위치한 시군구 객체 (level1_loc 요소). 없으면 null 반환.
 */
function findClosestRegion(origin_lat, origin_lng) {
  var closest_region = null;
  var min_distance = Infinity;

  // 전체 시군구(level1_loc) 배열을 순회하며 주어진 중심 좌표와의 거리를 계산합니다.
  for (var i in level1_loc) {
    var dest_lat = level1_loc[i]['lat'];
    var dest_lng = level1_loc[i]['lng'];
    
    // getDistanceFromLatLonInKm 함수를 이용해 직선거리(km)를 구합니다.
    var distance = getDistanceFromLatLonInKm(origin_lat, origin_lng, dest_lat, dest_lng);

    // 계산된 거리가 기존 최소 거리보다 작다면 최소 거리를 갱신하고 가장 가까운 지역으로 저장합니다.
    if (distance < min_distance) {
      min_distance = distance;
      closest_region = level1_loc[i];
    }
  }

  // 가장 가까운 시군구 정보를 반환합니다.
  return closest_region;
}

var marker_z_depth = 1000

var infoWindow

// 수정일: 2026-10-05 — 단지 선택이나 마커 재생성 후에도 현위치 원형 마커를 항상 최상단에 둡니다.
function keepCurrentLocationMarkerOnTop() {
  if (!currentLocationMarker) return;

  currentLocationMarker.setZIndex(Math.max(1000000, Number(marker_z_depth) || 0) + 1);
}

function showUpInfo(marker_obj) {
  return function (e) {
    marker_z_depth += 1
    zoom = defaultMap.getZoom()
    marker_last_depth = marker_obj.getZIndex()
    marker_obj.setZIndex(marker_z_depth += 1)
    keepCurrentLocationMarkerOnTop()

    var complex_name = marker_obj['apt_name']
    var complex_address = marker_obj['address']

    if (zoom >= 16) {
      infoWindow_position = new naver.maps.Point(20, -5)
    }
    else if (zoom < 16 && zoom >= 15) {
      infoWindow_position = new naver.maps.Point(5, -5)
    }

    infoWindow_content = `
    <div class='complex_info_window'>
      <div id='info_window_complex_name'>${complex_name}</div>
      <div id='info_window_complex_address'>${complex_address}</div>
    </div>
    `
    infoWindow = new naver.maps.InfoWindow({
      content: infoWindow_content,
      borderWidth: 0,
      anchorSize: new naver.maps.Size(0, 0),
      pixelOffset: infoWindow_position
    })
    infoWindow.open(defaultMap, marker_obj);
    naver.maps.Event.addListener(marker_obj, 'mouseout', showDownInfo(infoWindow));

  }
}

function showDownInfo(infoWindow) {
  return function (e) {
    infoWindow.close()
  }
}

function removeMarkers() {
  for (var i in all_markers) {
    all_markers[i].setMap(null);
  }
  if (infoWindow != null) {
    infoWindow.close()
  }
  all_markers = []
  _rrActiveRegionTier = "";
  _rrActiveRegionMarkerMap = {};
}

function rrPruneOutOfBoundsRegionMarkers(mapBounds, levelArr) {
  var kept = [];
  var activeKeys = Object.keys(_rrActiveRegionMarkerMap);
  for (var ai = 0; ai < activeKeys.length; ai++) {
    var rKey = activeKeys[ai];
    var mk = _rrActiveRegionMarkerMap[rKey];
    if (!mk) {
      delete _rrActiveRegionMarkerMap[rKey];
      continue;
    }
    if (!mapBounds.hasLatLng(mk.getPosition())) {
      mk.setMap(null);
      delete _rrActiveRegionMarkerMap[rKey];
      rrShownRegionVisitKeys.delete(rKey);
    } else {
      kept.push(mk);
    }
  }
  if (Array.isArray(levelArr)) {
    levelArr.length = 0;
    for (var ki = 0; ki < kept.length; ki++) levelArr.push(kept[ki]);
  }
  all_markers = kept.slice();
}

var onMap_list = []
var onMap_markers = []
var onMap_visit_markers = []

function updateMarkers(map, markers) {
  var mapBounds = map.getBounds();
  var marker, position;

  onMap_markers = []
  onMap_list = []
  for (var i = 0; i < markers.length; i++) {
    marker = markers[i]
    position = marker.getPosition();

    if (mapBounds.hasLatLng(position)) {
      find_code = marker['code']
      find_obj = getKeyByValue(searchingData.data, find_code)
      onMap_markers.push(marker)
      onMap_list.push(find_obj)
      showMarker(map, marker);
    } else {
      hideMarker(map, marker);
    }
  }

  current_zoom = defaultMap.getZoom()
  var rrVmNow = (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.getViewMode === "function")
    ? window.RealrankusPersonalization.getViewMode()
    : "all";
  if (rrVmNow === "all" && current_zoom >= zoom_levels[1]) {
    showHide_filtered_marker(onMap_list, onMap_markers)
  }
}

function pickBestMatchingDeal(complex) {
  if (!complex) return { matched: false, isByg: false, bestDeal: null };
  if (complex["last_sales"] == "BYG") {
    return { matched: true, isByg: true, bestDeal: null };
  }

  var deals = getComplexParsedDeals(complex);
  var max_price = (sPrice_max == f_sales_price_max) ? 1000 : sPrice_max;
  var candidates = [];

  for (var j = 0; j < deals.length; j++) {
    var d = deals[j];
    if (d.area >= area_min && d.area <= area_max && d.sprice >= sPrice_min && d.sprice <= max_price) {
      candidates.push(d);
    }
  }

  if (candidates.length === 0) {
    var noSales = deals.length === 0 || deals.every(function (d) { return d.sprice <= 0; });
    if (!filtered && noSales) {
      return { matched: true, isByg: false, bestDeal: null };
    }
    return { matched: false, isByg: false, bestDeal: null };
  }

  // 조건을 만족하는 모든 평형 중 가장 최근 거래일(sdateNum) 우선 선택
  var best = candidates[0];
  var hasAnyDate = false;
  for (var c = 0; c < candidates.length; c++) {
    if (candidates[c].sdateNum > 0) hasAnyDate = true;
  }

  if (hasAnyDate) {
    for (var m = 1; m < candidates.length; m++) {
      var cand = candidates[m];
      if (cand.sdateNum > best.sdateNum) {
        best = cand;
      } else if (cand.sdateNum === best.sdateNum && cand.sprice > 0 && best.sprice <= 0) {
        best = cand;
      }
    }
  } else {
    // 구버전 데이터(sdate 미포함) 호환: last_sales 평형이 후보에 있으면 우선, 없으면 마지막 후보
    var lastAreaNum = NaN;
    if (complex["last_sales"] && complex["last_sales"] !== "BYG") {
      var lsParts = String(complex["last_sales"]).split(",");
      if (lsParts[2]) {
        var areaMatch = String(lsParts[2]).match(/\d+/);
        if (areaMatch) lastAreaNum = Number(areaMatch[0]);
      }
    }
    best = candidates[candidates.length - 1];
    if (!isNaN(lastAreaNum)) {
      for (var k = 0; k < candidates.length; k++) {
        if (candidates[k].area === lastAreaNum) {
          best = candidates[k];
          break;
        }
      }
    }
  }

  return { matched: true, isByg: false, bestDeal: best, candidates: candidates };
}

function showHide_filtered_marker(onMap_list, onMap_markers) {
  var matchedByCode = new Map();
  if (Array.isArray(onMap_list)) {
    for (var idx = 0; idx < onMap_list.length; idx++) {
      var complex = onMap_list[idx];
      if (!complex) continue;
      var evalRes = pickBestMatchingDeal(complex);
      if (evalRes.matched) {
        matchedByCode.set(String(complex["검색코드"]), { complex: complex, evalRes: evalRes });
      }
    }
  }

  for (var i = 0; i < onMap_markers.length; i++) {
    var marker = onMap_markers[i];
    var mCode = String(marker["code"]);
    var hit = matchedByCode.get(mCode);

    if (!hit || (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.shouldShowComplexOnMap === "function" && !window.RealrankusPersonalization.shouldShowComplexOnMap(mCode))) {
      marker.setMap(null);
      $("#visit_complex_" + mCode).css({ "visibility": "hidden" });
      continue;
    }

    marker.setMap(defaultMap);
    $("#visit_complex_" + mCode).css({ "visibility": "visible" });

    var targetComplex = hit.complex;
    var bestDeal = hit.evalRes.bestDeal;
    var last_sales_raw = targetComplex["last_sales"];

    if (filtered) {
      if (last_sales_raw == "BYG") {
        sPrice_last = isEn ? "Presale" : "분양";
        area_last = "";
      } else if (bestDeal && bestDeal.sprice > 0) {
        var rawPriceVal = Number(bestDeal.sprice);
        sPrice_last = isEn ? (Math.round(rawPriceVal * 100).toLocaleString() + "M") : (rawPriceVal + "억");
        var rawAreaVal = bestDeal.area;
        area_last = isEn ? (rawAreaVal + "py") : (rawAreaVal + "평");
      } else {
        sPrice_last = isEn ? "No Info" : "정보없음";
        area_last = "--";
      }

      $("#sPrice_" + mCode).html(sPrice_last);
      $("#area_" + mCode).html(area_last);
    } else {
      if (last_sales_raw == "BYG") {
        last_sales_price_kor = isEn ? "Presale" : "분양";
        last_sales_area_kor = "";
      } else {
        var last_sales = String(last_sales_raw || "").split(",");
        var last_sales_price = last_sales[1] != null ? last_sales[1].toString() : "";
        var last_sales_area = last_sales[2];

        if (!last_sales_price || isNaN(last_sales_price)) {
          last_sales_price_kor = isEn ? "No Info" : "정보없음";
          last_sales_area_kor = "--";
        } else {
          if (isEn) {
            last_sales_price_kor = Math.round(last_sales_price / 100).toLocaleString() + "M";
            last_sales_area_kor = last_sales_area ? last_sales_area.toString().replace("평", "py") : "--";
          } else {
            last_sales_price_kor = Math.round(last_sales_price / 100) / 100 + "억";
            last_sales_area_kor = last_sales_area;
          }
        }
      }

      $("#sPrice_" + mCode).html(last_sales_price_kor);
      $("#area_" + mCode).html(last_sales_area_kor);
    }
  }
  showHideListFiltered(aptData);
}

function getKeyByValue(object, value) {
  // searchingData.data 대상일 때는 O(1) Map 조회
  ensureSearchingDataIndex();
  if (typeof searchingData !== "undefined" && searchingData && object === searchingData.data) {
    return _searchingByCodeMap.get(String(value));
  }
  for (var key in object) {
    if (object[key]["검색코드"] == value) {
      return object[key];
    }
  }
}

function returnFilteredData_onMap(onMap_list) {
  var result = [];
  if (!Array.isArray(onMap_list)) return result;
  for (var i = 0; i < onMap_list.length; i++) {
    var complex = onMap_list[i];
    if (!complex) continue;
    var evalRes = pickBestMatchingDeal(complex);
    if (!evalRes.matched) continue;
    if (evalRes.isByg || !evalRes.bestDeal) {
      result.push(complex);
    } else {
      // 원본 변이 없이 얕은 복사본으로 조건 충족 최신 거래만 반영
      result.push(Object.assign({}, complex, {
        area: String(evalRes.bestDeal.area),
        sprice: String(evalRes.bestDeal.sprice),
        rprice: String(evalRes.bestDeal.rprice),
        ratio: String(evalRes.bestDeal.ratio)
      }));
    }
  }
  return result;
}

function updateVisits(map, markers) {
  var mapBounds = map.getBounds();
  var marker, position;
  var show_visit = []

  for (var i = 0; i < markers.length; i++) {
    marker = markers[i]
    position = marker.getPosition();

    if (mapBounds.hasLatLng(position)) {
      show_visit.push(marker['visit_code'] || marker['code'])
      if (!marker['visit_code']) {
        showMarker(map, marker)
      }
    }
    else {
      if (!marker['visit_code']) {
        hideMarker(map, marker);
      }
    }
  }

  if (typeof selectedSubRegion !== "undefined" && selectedSubRegion) {
    loadRegionTalkCounts(selectedSubRegion);
    ensureMarkerBadgeRotator();
    loadRegionVisitCounts(selectedSubRegion, function (hasSummary) {
      if (hasSummary) {
        show_visit.forEach(function (vKey) {
          if (complex_visit_count_cache[vKey] === undefined) {
            complex_visit_fetched_at[vKey] = Date.now();
            complex_visit_count_cache[vKey] = 0;
          }
          renderComplexMarkerBadge(vKey);
        });
        return;
      }
      // 요약 노드 마이그레이션 전 폴백: 모달이 열려 있으면 RTDB 경합 방지를 위해 스킵
      if ($("#baseModal").hasClass("show")) return;
      show_visit_shuffle = shuffle(show_visit).slice(0, 20);
      showVisitInfo(show_visit_shuffle, 0);
    });
    return;
  }

  show_visit_shuffle = shuffle(show_visit).slice(0, 20);
  showVisitInfo(show_visit_shuffle, 0);
}

//동시에 여러개 띄우는 함수임
function showVisitInfo_test(visits) {
  var promises = visits.map(function (visit) {
    return rrRecentVisitQuery(visit).once("value")
  })
  Promise.all(promises).then(function (snapshots) {
    snapshots.forEach(function (snapshot) {
      if (snapshot.exists()) {
        visit_obj = snapshot.val()
        visit_count = 0
        for (var i in visit_obj) {
          //날짜가 30일 이전의 날짜보다 큰 경우만 count
          compare_days = Number(i.replaceAll("-", ""))
          if (days_ago_num <= compare_days) {
            visit_count += visit_obj[i]
          }
        }
        //몇 명 이상 방문해야 보여지는지
        if (visit_count >= min_visit) {
          visit_id = 'visit_' + snapshot.key
          //visit_count = 99
          $("#" + visit_id).html(visit_count.toLocaleString() + (isEn ? " visits" : "명 방문"))
          if (!complex_visit_badge_animated[snapshot.key]) {
            $("#" + visit_id).stop(true, true).animate({ opacity: '1', marginTop: '0px' }, 250)
            complex_visit_badge_animated[snapshot.key] = true
          } else {
            $("#" + visit_id).css({ opacity: 1, marginTop: '0px' })
          }

          if (visit_count < 1000) {
            if (isMobile && current_zoom == 15) {
              $("#" + visit_id).css({ 'width': '53px', 'left': '1px' });
            }
            else {
              $("#" + visit_id).css({ 'width': '60px' });
            }
          }
          else if (visit_count >= 1000 && visit_count < 10000) {
            if (isMobile && current_zoom == 15) {
              $("#" + visit_id).css({ 'width': '70px', 'left': '-6px' });
            }
            else {
              $("#" + visit_id).css({ 'width': '70px', 'left': '-3px' });
            }
          }
          else {
            if (isMobile && current_zoom == 15) {
              $("#" + visit_id).css({ 'width': '80px', 'left': '-11px' });
            }
            else {
              $("#" + visit_id).css({ 'width': '80px', 'left': '-8px' });
            }
          }
        }
      }
    })
  })
}

function getMapVisitSnapshot(visitKey, historyOnly) {
  var requestKey = (historyOnly ? "history:" : "recent:") + visitKey;
  if (!visit_requests_in_flight[requestKey]) {
    visit_requests_in_flight[requestKey] = rrWithTimeout(
      Promise.resolve().then(function () {
        var query = historyOnly
          ? firebase.database().ref("realrankus_visit").child(visitKey).orderByKey().limitToFirst(1)
          : rrRecentVisitQuery(visitKey);
        return query.get();
      }),
      "map visit"
    ).then(function (snapshot) {
      delete visit_requests_in_flight[requestKey];
      return snapshot;
    }, function (error) {
      delete visit_requests_in_flight[requestKey];
      throw error;
    });
  }
  return visit_requests_in_flight[requestKey];
}

function showVisitInfo(visits, visit_check_count) {
  if (visit_check_count == 0 && typeof selectedSubRegion !== "undefined" && selectedSubRegion) {
    loadRegionTalkCounts(selectedSubRegion);
    ensureMarkerBadgeRotator();
  }
  if (visit_check_count >= visits.length) {
    visit_check_count = 0
    return
  }
  else {
    var curVisitKey = visits[visit_check_count];
    var nowTs = Date.now();
    // 30분 TTL 캐시 히트 시 Firebase RTDB 읽기 생략 (과금 최소화)
    if (complex_visit_fetched_at[curVisitKey] && (nowTs - complex_visit_fetched_at[curVisitKey]) < VISIT_CACHE_TTL_MS) {
      renderComplexMarkerBadge(curVisitKey);
      visit_check_count++;
      showVisitInfo(visits, visit_check_count);
      return;
    }

    getMapVisitSnapshot(curVisitKey)
      .then((snapshot) => {
        complex_visit_fetched_at[curVisitKey] = Date.now();
        if (snapshot.exists()) {
          var visit_count = rrRecentVisitCount(snapshot);
          if (visit_count >= min_visit) {
            complex_visit_count_cache[curVisitKey] = visit_count
          } else {
            delete complex_visit_count_cache[curVisitKey]
          }
        } else {
          delete complex_visit_count_cache[curVisitKey]
        }
        renderComplexMarkerBadge(curVisitKey);
        visit_check_count++
        showVisitInfo(visits, visit_check_count)
      })
      .catch(function (error) {
        console.error("Map visit count load failed:", curVisitKey, error);
        showVisitInfo(visits, visit_check_count + 1);
      });
  }
}

var rrShownRegionVisitKeys = new Set();

function buildRegionVisitBadgeHtml(clsName, visitId, regionKey) {
  var cached = region_visit_cache[regionKey];
  if (rrShownRegionVisitKeys.has(regionKey) && cached && cached.exists && cached.count >= min_visit) {
    var txt = cached.count.toLocaleString() + (isEn ? " visits" : "명 방문");
    return `<div class='${clsName}' id="${visitId}" style='position:absolute;bottom:100%;left:50%;transform:translateX(-50%);margin:0 0 4px 0;opacity:1;width:auto;min-width:58px;padding:1px 7px;white-space:nowrap;pointer-events:none;'>${txt}</div>`;
  }
  return `<div class='${clsName}' id="${visitId}" style='position:absolute;bottom:100%;left:50%;transform:translateX(-50%);margin:0 0 -4px 0;white-space:nowrap;pointer-events:none;'></div>`;
}

function updateVisits_lv1_lv2(map, markers) {
  var mapBounds = map.getBounds();
  var marker, position;
  var show_visit = []
  var visibleKeySet = new Set();

  for (var i = 0; i < markers.length; i++) {
    marker = markers[i]
    position = marker.getPosition();

    if (mapBounds.hasLatLng(position)) {
      find_region = marker['region']
      show_visit.push(find_region)
      visibleKeySet.add(find_region);
    }
    else {
      hideMarker(map, marker);
    }
  }
  // 화면 밖으로 나간 마커만 표시 이력에서 제거 (화면에 남아 있는 마커는 재애니메이션하지 않고 유지)
  rrShownRegionVisitKeys.forEach(function (k) {
    if (!visibleKeySet.has(k)) rrShownRegionVisitKeys.delete(k);
  });

  loadRegionSummaryVisits(function (hasSummary) {
    if (hasSummary) {
      show_visit.forEach(function (key) {
        var entry = region_visit_cache[key];
        if (entry && entry.exists && entry.count >= min_visit) {
          renderRegionVisit(key, entry.count);
        }
      });
      return;
    }
    if ($("#baseModal").hasClass("show")) return;
    show_visit_shuffle = shuffle(show_visit).slice(0, 15);
    showVisitInfo_lv1_lv2(show_visit_shuffle, 0);
  });
}

function renderRegionVisit(visitKey, count) {
  if (count < min_visit) return;
  var $visit = $("#visit_" + visitKey);
  $visit.html(count.toLocaleString() + (isEn ? " visits" : "명 방문"));
  $visit.css({ width: 'auto', minWidth: '58px', padding: '1px 7px', whiteSpace: 'nowrap' });
  if (rrShownRegionVisitKeys.has(visitKey)) {
    $visit.stop(true, false).css({ opacity: '1', marginBottom: '4px' });
  } else {
    rrShownRegionVisitKeys.add(visitKey);
    $visit.stop(true, false).animate({ opacity: '1', marginBottom: '4px' }, 500);
  }
}

function showVisitInfo_lv1_lv2(visits, visit_check_count) {
  if (visit_check_count >= visits.length) return;
  var key = visits[visit_check_count];
  var cached = region_visit_cache[key];
  if (cached && Date.now() - cached.fetchedAt < VISIT_CACHE_TTL_MS) {
    if (cached.exists) renderRegionVisit(key, cached.count);
    showVisitInfo_lv1_lv2(visits, visit_check_count + 1);
    return;
  }
  getMapVisitSnapshot(key).then(function (snapshot) {
    if (!snapshot.exists()) {
      return getMapVisitSnapshot(key, true).then(function (history) {
        return { exists: history.exists(), count: 0 };
      });
    }
    return {
      exists: snapshot.exists(),
      count: rrRecentVisitCount(snapshot)
    };
  }).then(function (entry) {
    entry.fetchedAt = Date.now();
    region_visit_cache[key] = entry;
    if (entry.exists) renderRegionVisit(key, entry.count);
    showVisitInfo_lv1_lv2(visits, visit_check_count + 1);
  }).catch(function (error) {
    console.error("Region visit count load failed:", key, error);
    showVisitInfo_lv1_lv2(visits, visit_check_count + 1);
  });
}

function showMarker(map, marker) {
  if (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.shouldShowComplexOnMap === "function") {
    if (!window.RealrankusPersonalization.shouldShowComplexOnMap(marker && marker.code)) {
      if (marker.getMap()) marker.setMap(null);
      return;
    }
  }
  if (marker.getMap()) return;
  marker.setMap(map);
}

function hideMarker(map, marker) {
  if (!marker.getMap()) return;
  marker.setMap(null);
}

var temp_coord = ""
var temp_code = ""
var current_click = ""

function closeBaseModalAndWait() {
  var $m = $("#baseModal");
  var isOpen = $m.hasClass("show") || $m.is(":visible") || $(".modal-backdrop").length > 0;
  if (!isOpen) {
    window._rrBaseModalHidePromise = Promise.resolve();
    return window._rrBaseModalHidePromise;
  }
  window._rrBaseModalHidePromise = new Promise(function (resolve) {
    var settled = false;
    var finish = function () {
      if (settled) return;
      settled = true;
      $m.off("hidden.bs.modal.rrSwitch");
      resolve();
    };
    var waitBackdropGone = function (attempt) {
      if ($(".modal-backdrop").length === 0 || attempt >= 16) {
        finish();
      } else {
        setTimeout(function () { waitBackdropGone(attempt + 1); }, 25);
      }
    };
    if ($m.hasClass("show") || $m.is(":visible")) {
      $m.off("hidden.bs.modal.rrSwitch").one("hidden.bs.modal.rrSwitch", function () {
        waitBackdropGone(0);
      });
      closeModal("baseModal");
      setTimeout(function () { waitBackdropGone(0); }, 450);
    } else {
      waitBackdropGone(0);
    }
  });
  return window._rrBaseModalHidePromise;
}

function showComplexSwitchLoading() {
  if ($("#pageLoadingBack").length) return;
  var msg = typeof tSafe === "function"
    ? tSafe("ui.loading_region", "지역 정보를 불러오고 있어요!")
    : "지역 정보를 불러오고 있어요!";
  var retryMsg = typeof tSafe === "function"
    ? tSafe("ui.loading_retry", "로딩이 길다면 여기를 눌러 다시 불러오기!!")
    : "로딩이 길다면 여기를 눌러 다시 불러오기!!";
  $("body").append(
    "<div id='pageLoadingBack'><div class='spinner-grow text-pageLoading' role='status'></div><div style='font-size: 0.85em; color: white'><br>" + msg + "<br><br><div id='loading_reload' onClick='resetReload()'>" + retryMsg + "</div></div></div>"
  );
}

function complexMarkerAction(marker_obj, visit_obj) {
  return function (e) {
    var switchSeq = (window._rrBaseModalSwitchSeq = (window._rrBaseModalSwitchSeq || 0) + 1);
    var hidePromise = closeBaseModalAndWait();

    animateMarker(marker_obj, visit_obj)
    find_gungu = marker_obj['gungu']

    if (find_gungu == selectedSubRegion) {
      // 동일 지역: #pageLoadingBack 표시 없이 기존 모달/백드롭 완전 종료 후 새 모달 오픈
      complex_code = marker_obj['code']
      temp_code = marker_obj['code']
      for (var i in aptData.data) {
        apt_code = aptData.data[i]['검색코드'] + ""
        if (apt_code == complex_code) {
          (function (targetIdx) {
            hidePromise.then(function () {
              if (switchSeq !== window._rrBaseModalSwitchSeq) return;
              showDetail(targetIdx);
            });
          })(i);
          return;
        }
      }
    }
    else {
      // 타 지역 이동: #pageLoadingBack 표시 후 지역 전환 + 기존 모달/백드롭 완전 종료 후 새 모달 오픈
      showComplexSwitchLoading();
      region_full = find_gungu.split("_")
      sido_name = region_full[1]

      temp_coord = new naver.maps.LatLng(Number(marker_obj['position']['y']), Number(marker_obj['position']['x']))
      temp_code = marker_obj['code']
      come_from_map = true

      $("#sido").val(sido_name).prop("selected", true);
      optionChange(find_gungu)
      updateRegion()

      return;
    }
  }
}

function complexTopMarkerAction(marker_obj) {
  return function (e) {
    //$('#baseModal').modal("hide")
    closeModal("baseModal")

    animateMarker(marker_obj)

    complex_code = marker_obj['code']
    for (var i in aptData.data) {
      apt_code = aptData.data[i]['검색코드'] + ""
      if (apt_code == complex_code) {
        //현재 모달이 띄워져 있으면 숨기고, 0.35초 후에 새로 열기
        if ($('#baseModal').is(':visible')) {
          setTimeout(function () {
            showTopDetail(i);
            //$('#baseModal').modal("show")
            openModal("baseModal")
          }, 350)
        }
        else {
          setTimeout(function () {
            showTopDetail(i);
            //$('#baseModal').modal("show")
            openModal("baseModal")
          }, 350)
        }
        return;
      }
    }
  }
}

function level2MarkerAction(marker_obj) {
  return function (e) {
    //$('#baseModal').modal("hide")
    closeModal("baseModal")
    move_to_center = marker_obj['position']
    move_to_zoom = 16
    sido = marker_obj['sido']
    gungu = marker_obj['gungu']

    if (selectedSubRegion == gungu) {
      defaultMap.setCenter(move_to_center);
      defaultMap.setZoom(move_to_zoom);
      showHideMarker(move_to_zoom)
    }
    else {
      come_from_map = true;
      $("#sido").val(sido).prop("selected", true);
      optionChange(gungu)
      defaultMap.setCenter(move_to_center);
      defaultMap.setZoom(move_to_zoom);
      updateRegion()
    }
  }
}

function level1MarkerAction(marker_obj) {
  return function (e) {
    //$('#baseModal').modal("hide")
    closeModal("baseModal")
    move_to_center = marker_obj['position']
    move_to_zoom = 14
    sido = marker_obj['sido']
    gungu = marker_obj['gungu']

    if (selectedSubRegion == gungu) {
      defaultMap.setCenter(move_to_center);
      defaultMap.setZoom(move_to_zoom);
      showHideMarker(move_to_zoom)
    }
    else {
      come_from_map = true;
      $("#sido").val(sido).prop("selected", true);
      optionChange(gungu)
      defaultMap.setCenter(move_to_center);
      defaultMap.setZoom(move_to_zoom);
      updateRegion()
    }
  }
}

function level0MarkerAction(marker_obj) {
  return function (e) {
    move_to_center = marker_obj['position']
    move_to_zoom = 10

    defaultMap.setCenter(move_to_center);
    defaultMap.setZoom(move_to_zoom);
    showHideMarker(move_to_zoom)

    //여기에 리스트 변경하는거 추가하자
  }
}

function createLargeMarker(markers) {
  //removeMarkers(complex_small_markers)
  complex_large_markers = []
  visit_display = []
  info_windows = []

  //var mobile_level_control = [15, 14, 13, 10, 7]
  var large_marker_size = 35

  if (isMobile && current_zoom == 15) {
    large_marker_size = 45
  }

  var sortModeLabels = {
    sortLiving: "주거",
    sortTrans: "교통",
    sortInfra: "인프라",
    sortEdu: "교육",
    sortCustom: "커스텀"
  }
  var mapBounds = defaultMap.getBounds();
  //markers = markers.reverse()

  for (var k in markers) {
    if (mapBounds.hasLatLng(markers[k])) {
      var aptValue = Math.round(getMapDisplayedComplexValue(markers[k]) * 100) / 100;
      complex_grade = setGrade(aptValue)
      coordi_x = markers[k]['lng']
      coordi_y = markers[k]['lat']

      marker_code = markers[k]['검색코드']

      var last_sales_raw = markers[k]["last_sales"]
      //var isEn = (window.LANG === 'en');

      if (last_sales_raw == "BYG") {
        last_sales_price_kor = isEn ? "Presale" : "분양"
        last_sales_area_kor = ""
      }
      else {
        var last_sales = last_sales_raw.split(",");
        var last_sales_date = last_sales[0].toString();
        var last_sales_price = last_sales[1].toString();
        var last_sales_area = last_sales[2];

        if (isNaN(last_sales_price)) {
          last_sales_price_kor = isEn ? "No Info" : "정보없음"
          last_sales_area_kor = "--"
        } else {
          if (isEn) {
            last_sales_price_kor = Math.round(last_sales_price / 100).toLocaleString() + "M"
            last_sales_area_kor = last_sales_area ? last_sales_area.toString().replace("평", "py") : "--"
          } else {
            last_sales_price_kor = Math.round(last_sales_price / 100) / 100 + "억"
            last_sales_area_kor = last_sales_area
          }
        }
      }

      var svg_color = "#CC0000"
      var grade = ""
      if (aptValue >= 78.6962) {
        svg_color = "#a70000"
        //svg_color = "#5f0bbf"
        grade = "gradeS"
      }
      else if (aptValue < 78.6962 && aptValue >= 53.3691) {
        svg_color = "#F72020"
        //svg_color = "#CC0000"
        grade = "gradeA"
      }
      else if (aptValue < 53.3691 && aptValue >= 31.9721) {
        svg_color = "#F36637"
        grade = "gradeB"
      }
      else {
        svg_color = "#ED8618"
        grade = "gradeC"
      }

      var marker_color = "#fff"
      large_marker_BYG = ""

      if (last_sales_raw == "BYG") {
        marker_color = "#000"
        large_marker_BYG = "BYG"
      }

      var visit_marker_class = "visit_loc_large"
      var visit_marker_anchor_x = 9
      var visit_marker_anchor_y = 80
      var sortModeBadgeLeft = 38
      var sortModeBadgeTop = 71

      var large_marker_anchor_x = 12
      var large_marker_anchor_y = 60

      if (isMobile && current_zoom == 15) {
        visit_marker_class = "visit_loc_mid"
        visit_marker_anchor_x = 12
        visit_marker_anchor_y = 65
        sortModeBadgeLeft = 31
        sortModeBadgeTop = 56

        large_marker_anchor_x = 12
        large_marker_anchor_y = 47
      }

      var large_marker_id = 'large_marker_' + markers[k]['검색코드']
      var sPrice_marker_id = 'sPrice_' + markers[k]['검색코드']
      var area_marker_id = 'area_' + markers[k]['검색코드']
      var sortModeLabel = selectedRegion == "Korea" ? "" : (sortModeLabels[sortSelection] || "")
      var sortModeBadge = sortModeLabel
        ? `<div class="sort-mode-badge" style="padding:0 4px;border-radius:8px;background:#E43B46;color:#fff;font-size:0.55em;font-weight:700;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,.18);">${sortModeLabel}</div>`
        : ""

      svg_loc_large = `
      <svg version="1.1" class='large_marker ${grade}' id="${large_marker_id}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" x="0px" y="0px"
          viewBox="0 0 ${large_marker_size} ${large_marker_size}" style="enable-background:new 0 0 800 1200;" xml:space="preserve" width="68", height="60">
          
      <defs>
      <style>
      .${grade}{fill:${svg_color}}
      .large_marker_${grade} {stroke:${svg_color}; stroke-width:0.5;}
      .cls-2{fill:#fff;}      
      .cls-3_text{fill:#fff; font-size:8px; font-weight:600}
      .cls-4_text{fill:#000; font-size:7px; font-weight:600}
      .cls-5_text{fill:#000; font-size:5px; font-weight:600}
      .cls-6_text{fill:#000; font-size:4px; font-weight:600}
      </style>
      </defs>
      <g class="svg_loc_large">
      <path class="cls-1 large_marker_${grade}" d="M.12,12.29V8.81A.88.88,0,0,1,.55,8L15.31.47a3.07,3.07,0,0,1,2.83,0L33,8a.85.85,0,0,1,.43.77v3.48Z"/>
      <path class="cls-2 large_marker_${grade}" d="M.13,12.29V26.36c0,1.37.63,2.47,1.4,2.47H3.36L4.52,31l1.16,2.15L6.84,31,8,28.83H32.06c.78,0,1.41-1.1,1.41-2.47V12.29Z"/>
      <text class="cls-3_text" text-anchor="middle" x="16.5" y="10">${complex_grade}</text>
      <text class="cls-4_text" id="${sPrice_marker_id}" text-anchor="middle" x="17" y="20">${last_sales_price_kor}</text>
      <text class="cls-5_text" id="${area_marker_id}" text-anchor="middle" x="17" y="26">${last_sales_area_kor}</text>
      </g>
      </svg>
      `
      var visit_code = "complex_" + marker_code
      var visit_large_id = 'visit_' + visit_code
      var cached_visit_count = complex_visit_count_cache[visit_code]
      var cached_visit_text = ""
      var cached_visit_style = ""
      if (cached_visit_count !== undefined && cached_visit_count >= min_visit) {
        cached_visit_text = cached_visit_count.toLocaleString() + (isEn ? " visits" : "명 방문")
        cached_visit_style = ' style="opacity:1;margin-top:0px;"'
      }
      visit_loc_large = `
      <div class='${visit_marker_class} ${grade}' id="${visit_large_id}"${cached_visit_style}>${cached_visit_text}</div>
      `
      var favMarkerScale = 1;
      var isFavModeForScale = window.RealrankusPersonalization && typeof window.RealrankusPersonalization.getViewMode === "function" && window.RealrankusPersonalization.getViewMode() === "fav";
      if (isFavModeForScale) {
        var zNow = typeof current_zoom === "number" ? current_zoom : (defaultMap ? defaultMap.getZoom() : 16);
        var largeThreshold = (Array.isArray(zoom_levels) && zoom_levels[0]) ? zoom_levels[0] : (isMobile ? 15 : 16);
        if (zNow >= largeThreshold) favMarkerScale = 1;
        else if (zNow >= 12) favMarkerScale = 0.8;
        else favMarkerScale = 0.62;
      }
      var favScaleStyle = favMarkerScale !== 1
        ? `transform:scale(${favMarkerScale});transform-origin:${visit_marker_anchor_x}px ${visit_marker_anchor_y}px;`
        : "";
      var badgeCenterX = (visit_marker_anchor_x - large_marker_anchor_x) + 4 + Math.round(16.8 * (60 / large_marker_size));
      var marker_icon_content = `
      <div style="position:relative;width:96px;height:${visit_marker_anchor_y}px;${favScaleStyle}">
        <div style="position:absolute;left:${visit_marker_anchor_x - large_marker_anchor_x}px;top:${visit_marker_anchor_y - large_marker_anchor_y}px;">${svg_loc_large}</div>
        <div style="position:absolute;left:${sortModeBadgeLeft}px;top:${sortModeBadgeTop}px;z-index:2;">${sortModeBadge}</div>
        <div style="position:absolute;left:${badgeCenterX}px;top:0;transform:translateX(-50%);pointer-events:none;">${visit_loc_large}</div>
      </div>
      `

      window["large_marker_obj_" + marker_code] = new naver.maps.Marker({
        position: new naver.maps.LatLng(Number(coordi_y), Number(coordi_x)),
        icon: {
          content: marker_icon_content,
          size: new naver.maps.Size(96, visit_marker_anchor_y),
          anchor: new naver.maps.Point(visit_marker_anchor_x, visit_marker_anchor_y),
          origin: new naver.maps.Point(Number(coordi_y), Number(coordi_x)),
        },
        zIndex: 500 + Number(k),
        map: defaultMap,
        apt_name: isEn ? (markers[k]['아파트명'] || markers[k]['APT_Name_EN']) : markers[k]['아파트명'],
        code: marker_code,
        visit_code: "complex_" + marker_code,
        gungu: markers[k]['gungu'],
        sido: markers[k]['sido'],
        address: isEn ? (markers[k]['Road_Addr_EN'] || markers[k]['Law_Addr_EN'] || markers[k]['법정동주소']) : markers[k]['법정동주소']
      });

      window["visit_obj_" + marker_code] = window["large_marker_obj_" + marker_code]
      visit_display.push(window["large_marker_obj_" + marker_code])
      complex_large_markers.push(window["large_marker_obj_" + marker_code])

      all_markers.push(window["large_marker_obj_" + marker_code])
    }
  }
  updateMarkers(defaultMap, complex_large_markers);
  updateVisits(defaultMap, visit_display);

  for (var i in complex_large_markers) {
    naver.maps.Event.addListener(complex_large_markers[i], 'click', complexMarkerAction(complex_large_markers[i], visit_display[i]));
    naver.maps.Event.addListener(complex_large_markers[i], 'mouseover', showUpInfo(complex_large_markers[i]));
  }
}

function createSmallMarker(markers) {
  complex_small_markers = []
  var mapBounds = defaultMap.getBounds();

  //markers = markers.reverse()

  for (var k in markers) {
    if (mapBounds.hasLatLng(markers[k])) {

      var aptValue = Math.round(getMapDisplayedComplexValue(markers[k]) * 100) / 100;
      complex_grade = setGrade(aptValue)

      coordi_x = markers[k]['lng']
      coordi_y = markers[k]['lat']

      marker_code = markers[k]['검색코드']

      var last_sales_raw = markers[k]["last_sales"]
      //var isEn = (window.LANG === 'en');

      if (last_sales_raw == "BYG") {
        last_sales_price_kor = isEn ? "Presale" : "분양"
        last_sales_area_kor = "--"
      }
      else {
        var last_sales = last_sales_raw.split(",");
        var last_sales_date = last_sales[0].toString();
        var last_sales_price = last_sales[1].toString();
        var last_sales_area = last_sales[2];

        if (isNaN(last_sales_price)) {
          last_sales_price_kor = isEn ? "No Info" : "정보없음"
          last_sales_area_kor = "--"
        } else {
          if (isEn) {
            last_sales_price_kor = Math.round(last_sales_price / 100).toLocaleString() + "M"
            last_sales_area_kor = last_sales_area ? last_sales_area.toString().replace("평", "py") : "--"
          } else {
            last_sales_price_kor = Math.round(last_sales_price / 100) / 100 + "억"
            last_sales_area_kor = last_sales_area
          }
        }
      }

      var svg_color = "#943030"
      var stroke_color = "#ffffff"
      var grade = ""
      if (aptValue >= 78.6962) {
        svg_color = "#943030"
        grade = "gradeS"
      }
      else if (aptValue < 78.6962 && aptValue >= 53.3691) {
        svg_color = "#D95252"
        grade = "gradeA"
      }
      else if (aptValue < 53.3691 && aptValue >= 31.9721) {
        svg_color = "#DA7D5E"
        grade = "gradeB"
      }
      else {
        svg_color = "#D49650"
        grade = "gradeC"
      }

      var small_marker_id = 'small_marker_' + markers[k]['검색코드']

      svg_loc_small = `            
    <svg version="1.1" class='small_marker ${grade}' id="${small_marker_id}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" x="0px" y="0px"
      viewBox="0 0 20 20" style="enable-background:new 0 0 800 1200;" xml:space="preserve" width="30", height="30">
    <defs>
    <style>
    .small_marker.${grade} .cls-1_small{fill:${svg_color}}
    .small_marker_${grade} {stroke:${stroke_color}; stroke-width:0.75}    
    .cls-2_small_text{fill:#fff; font-size:8.5px; font-weight:700}
    </style>
    </defs>
    <g class="svg_loc_small">
    <path class="cls-1_small small_marker_${grade}" d="M17.89,4.43,9.86.31a1.67,1.67,0,0,0-1.55,0L.36,4.43a.48.48,0,0,0-.24.42v9.58c0,.74.35,1.35.76,1.35h1l2.26,3.35,2.25-3.35h11c.41,0,.75-.61.75-1.35V4.86A.48.48,0,0,0,17.89,4.43Z"/>
    <text class="cls-2_small_text" text-anchor="middle" x="9" y="12">${complex_grade}</text>
    </g>
    </svg>
    `
      window["small_marker_obj_" + marker_code] = new naver.maps.Marker({
        position: new naver.maps.LatLng(Number(coordi_y), Number(coordi_x)),
        icon: {
          content: svg_loc_small,
          size: new naver.maps.Size(24, 37),
          anchor: new naver.maps.Point(12, 24),
          origin: new naver.maps.Point(Number(coordi_y), Number(coordi_x)),
        },
        zIndex: 100,
        map: defaultMap,
        apt_name: isEn ? (markers[k]['APT_Name_EN'] || markers[k]['아파트명']) : markers[k]['아파트명'],
        code: markers[k]['검색코드'],
        gungu: markers[k]['gungu'],
        sido: markers[k]['sido'],
        address: isEn ? (markers[k]['Road_Addr_EN'] || markers[k]['Law_Addr_EN'] || markers[k]['법정동주소']) : markers[k]['법정동주소']
      });
      complex_small_markers.push(window["small_marker_obj_" + marker_code])
      all_markers.push(window["small_marker_obj_" + marker_code])
    }
  }

  updateMarkers(defaultMap, complex_small_markers);

  for (var i in complex_small_markers) {
    naver.maps.Event.addListener(complex_small_markers[i], 'click', complexMarkerAction(complex_small_markers[i]));
    naver.maps.Event.addListener(complex_small_markers[i], 'mouseover', showUpInfo(complex_small_markers[i]));
  }
}

function createLevel2Marker(markers, incremental) {

  var mapBounds = defaultMap.getBounds();
  var newlyCreated = [];
  if (incremental) {
    rrPruneOutOfBoundsRegionMarkers(mapBounds, level2_markers);
    visit_lv2_markers = level2_markers.slice();
  } else {
    level2_markers = []
    visit_lv2_markers = []
  }

  for (var i = 0; i < markers.length; i++) {
    full_name = String(markers[i]['법정동명'] || '').trim()
    //console.log(markers[i]['법정동명'])
    full_name_array = full_name.split(/\s+/)
    dong_name = full_name_array[full_name_array.length - 1]

    find_sido = (markers[i]['name_en'].split("_"))[0]
    find_subRegion = markers[i]['find_link'] + "_" + markers[i]['name_en']
    name_en = markers[i]['name_en']

    if (isEn && name_en) {
      var name_en_array = markers[i]['Law_Addr_EN']
      //영문명에서 -dong, -eup, -myeon, -ga이 들어간 단어 추출하여 dong_name으로 설정
      var regex = /([a-zA-Z]+-(dong|eup|myeon|ga))/g;
      var matches = name_en_array.match(regex);
      if (matches) {
        dong_name = matches[matches.length - 1];
      }
      else {
        //추출된 단어가 없는 경우, 기존 방식대로 마지막 단어를 dong_name으로 설정
        dong_name = name_en_array.split(" ")[name_en_array.split(" ").length - 1];
      }

      dong_name = dong_name.replace("-dong", "").replace("-eup", "").replace("-myeon", "")
    }

    if (mapBounds.hasLatLng(markers[i])) {
      full_name = full_name.replace("세종시", "세종시 세종시")
      var region_key_lv2 = full_name.replaceAll(" ", "_")
      if (incremental && _rrActiveRegionMarkerMap[region_key_lv2]) {
        continue;
      }

      var marker_lv2_id = 'large_marker_' + markers[i]['name_en']
      var raw_avg_price = Number(markers[i]['avg_price']);
      var avg_price = "";
      if (isEn) {
        avg_price = Math.round(raw_avg_price / 100).toLocaleString() + "M";
        if (avg_price == "0M") {
          avg_price = "--";
        }
      } else {
        avg_price = (raw_avg_price / 10000).toFixed(2) + "억";
        if (avg_price == "0.00억") {
          avg_price = "--";
        }
      }
      var region_grade = setGrade(Number(markers[i]['avg_value']))
      var visit_lv2_id = 'visit_' + region_key_lv2
      var lv2_marker_html = `
      <div class='rr-region-marker-wrap' style='position:relative;display:inline-block;'>
        ${buildRegionVisitBadgeHtml('visit_loc_lv2', visit_lv2_id, region_key_lv2)}
        <div class='lv2_marker'>
          <div class='lv2_marker_dong_name'>${dong_name}</div>
          <div class='lv2_marker_avg_price'>${avg_price}</div>
        </div>
      </div>
      `
      var complex_marker_lv2 = new naver.maps.Marker({
        position: new naver.maps.LatLng(Number(markers[i]['lat']), Number(markers[i]['lng'])),
        icon: {
          content: lv2_marker_html,
          size: new naver.maps.Size(65, 42),
          anchor: new naver.maps.Point(32, 42),
          origin: new naver.maps.Point(Number(markers[i]['lat']), Number(markers[i]['lng'])),
        },
        zIndex: 100 + Number(i),
        map: defaultMap,
        sido: find_sido,
        gungu: find_subRegion,
        code: name_en,
        region: region_key_lv2
      });

      _rrActiveRegionMarkerMap[region_key_lv2] = complex_marker_lv2
      window["visit_obj_" + name_en] = complex_marker_lv2
      visit_lv2_markers.push(complex_marker_lv2)
      level2_markers.push(complex_marker_lv2)
      all_markers.push(complex_marker_lv2)
      newlyCreated.push(complex_marker_lv2)
    }
  }

  if (incremental) {
    if (newlyCreated.length > 0) {
      updateVisits_lv1_lv2(defaultMap, newlyCreated);
      for (var ni = 0; ni < newlyCreated.length; ni++) {
        naver.maps.Event.addListener(newlyCreated[ni], 'click', level2MarkerAction(newlyCreated[ni]));
      }
    }
  } else {
    updateMarkers(defaultMap, level2_markers);
    updateVisits_lv1_lv2(defaultMap, visit_lv2_markers);
    for (var i in level2_markers) {
      naver.maps.Event.addListener(level2_markers[i], 'click', level2MarkerAction(level2_markers[i]));
    }
  }
}

function createLevel1Marker(markers, incremental, markerScale) {

  var scaleVal = (typeof markerScale === "number" && markerScale > 0) ? markerScale : 1;
  var scaleStyle = scaleVal !== 1 ? `transform:scale(${scaleVal});transform-origin:center bottom;` : "";
  var mapBounds = defaultMap.getBounds();
  var newlyCreated = [];
  if (incremental) {
    rrPruneOutOfBoundsRegionMarkers(mapBounds, level1_markers);
    visit_lv1_markers = level1_markers.slice();
  } else {
    level1_markers = []
    visit_lv1_markers = []
  }

  for (var i in markers) {
    full_name = String(markers[i]['법정동명'] || '').trim()
    //console.log(markers[i]['법정동명'])
    full_name_array = full_name.split(/\s+/)
    dong_name = full_name_array[full_name_array.length - 1]

    find_sido = (markers[i]['name_en'].split("_"))[0]
    find_subRegion = markers[i]['find_link'] + "_" + markers[i]['name_en']
    name_en = markers[i]['name_en']

    if (isEn && name_en) {
      var name_en_array = name_en.split("_");
      dong_name = name_en_array[name_en_array.length - 1];
    }

    if (mapBounds.hasLatLng(markers[i])) {
      var region_key_lv1 = full_name.replaceAll(" ", "_")
      if (incremental && _rrActiveRegionMarkerMap[region_key_lv1]) {
        continue;
      }

      var marker_lv1_id = 'large_marker_' + markers[i]['name_en']
      var raw_avg_price = Number(markers[i]['avg_price']);
      var avg_price = "";
      if (isEn) {
        avg_price = Math.round(raw_avg_price / 100).toLocaleString() + "M";
        if (avg_price == "0M") {
          avg_price = "--";
        }
      } else {
        avg_price = (raw_avg_price / 10000).toFixed(2) + "억";
        if (avg_price == "0.00억") {
          avg_price = "--";
        }
      }
      var region_grade = setGrade(Number(markers[i]['avg_value']))

      var visit_lv1_id = 'visit_' + region_key_lv1
      var lv1_marker_html = `
      <div class='rr-region-marker-wrap' style='position:relative;display:inline-block;${scaleStyle}'>
        ${buildRegionVisitBadgeHtml('visit_loc_lv1', visit_lv1_id, region_key_lv1)}
        <div class='lv1_marker'>
          <div class='lv1_marker_dong_name'>${dong_name}</div>
          <div class='lv1_marker_avg_price'>${avg_price}</div>
        </div>
      </div>
      `

      var complex_marker_lv1 = new naver.maps.Marker({
        position: new naver.maps.LatLng(Number(markers[i]['lat']), Number(markers[i]['lng'])),
        icon: {
          content: lv1_marker_html,
          size: new naver.maps.Size(65, 42),
          anchor: new naver.maps.Point(32, 42),
          origin: new naver.maps.Point(Number(markers[i]['lat']), Number(markers[i]['lng']))
        },
        zIndex: 100 + Number(i),
        map: defaultMap,
        sido: find_sido,
        gungu: find_subRegion,
        code: name_en,
        region: region_key_lv1
      });

      _rrActiveRegionMarkerMap[region_key_lv1] = complex_marker_lv1
      window["visit_obj_" + name_en] = complex_marker_lv1
      visit_lv1_markers.push(complex_marker_lv1)
      level1_markers.push(complex_marker_lv1)
      all_markers.push(complex_marker_lv1)
      newlyCreated.push(complex_marker_lv1)
    }
  }
  if (incremental) {
    if (newlyCreated.length > 0) {
      updateVisits_lv1_lv2(defaultMap, newlyCreated);
      for (var ni = 0; ni < newlyCreated.length; ni++) {
        naver.maps.Event.addListener(newlyCreated[ni], 'click', level1MarkerAction(newlyCreated[ni]));
      }
    }
  } else {
    updateMarkers(defaultMap, level1_markers);
    updateVisits_lv1_lv2(defaultMap, visit_lv1_markers);
    for (var i in level1_markers) {
      naver.maps.Event.addListener(level1_markers[i], 'click', level1MarkerAction(level1_markers[i]));
    }
  }
}

function createLevel0Marker(markers, incremental) {

  var mapBounds = defaultMap.getBounds();
  var newlyCreated = [];
  if (incremental) {
    rrPruneOutOfBoundsRegionMarkers(mapBounds, level0_markers);
    visit_lv0_markers = level0_markers.slice();
  } else {
    level0_markers = []
    visit_lv0_markers = []
  }

  for (var i in markers) {
    full_name = String(markers[i]['법정동명'] || '').trim()
    find_sido = markers[i]['name_en']

    if (isEn && find_sido) {
      full_name = find_sido;
    }

    if (mapBounds.hasLatLng(markers[i])) {
      var region_key_lv0 = full_name.replaceAll(" ", "_")
      if (incremental && _rrActiveRegionMarkerMap[region_key_lv0]) {
        continue;
      }

      var marker_lv0_id = 'large_marker_' + markers[i]['name_en']
      var raw_avg_price = Number(markers[i]['avg_price']);
      var avg_price = "";
      if (isEn) {
        avg_price = Math.round(raw_avg_price / 100).toLocaleString() + "M";
        if (avg_price == "0M") {
          avg_price = "--";
        }
      } else {
        avg_price = (raw_avg_price / 10000).toFixed(2) + "억";
        if (avg_price == "0.00억") {
          avg_price = "--";
        }
      }
      var region_grade = setGrade(Number(markers[i]['avg_value']))

      let short_name_en = full_name

      if (isEn) {
        if (full_name == "Gyeongsangnamdo") {
          short_name_en = "Gyeongnam"
        }
        else if (full_name == "Gyeongsangbukdo") {
          short_name_en = "Gyeongbuk"
        }
        else if (full_name == "Jeollanamdo") {
          short_name_en = "Jeonnam"
        }
        else if (full_name == "Jeollabukdo") {
          short_name_en = "Jeonbuk"
        }
        else if (full_name == "Chungcheongnamdo") {
          short_name_en = "Chungnam"
        }
        else if (full_name == "Chungcheongbukdo") {
          short_name_en = "Chungbuk"
        }
        else if (full_name == "Gangwondo") {
          short_name_en = "Gangwon"
        }
        else if (full_name == "Jejudo") {
          short_name_en = "Jeju"
        }
      }

      var visit_lv0_id = 'visit_' + region_key_lv0
      var lv0_marker_html = `
      <div class='rr-region-marker-wrap' style='position:relative;display:inline-block;'>
        ${buildRegionVisitBadgeHtml('visit_loc_lv0', visit_lv0_id, region_key_lv0)}
        <div class='lv0_marker'>
          <div class='lv0_marker_dong_name'>${isEn ? short_name_en : full_name}</div>
          <div class='lv0_marker_avg_price'>${avg_price}</div>
        </div>
      </div>
      `

      var complex_marker_lv0 = new naver.maps.Marker({
        position: new naver.maps.LatLng(Number(markers[i]['lat']), Number(markers[i]['lng'])),
        icon: {
          content: lv0_marker_html,
          size: new naver.maps.Size(90, 46),
          anchor: new naver.maps.Point(45, 46),
          origin: new naver.maps.Point(Number(markers[i]['lat']), Number(markers[i]['lng']))
        },
        zIndex: 100 + Number(i),
        map: defaultMap,
        sido: find_sido,
        code: find_sido,
        region: region_key_lv0
      });

      _rrActiveRegionMarkerMap[region_key_lv0] = complex_marker_lv0
      window["visit_obj_" + find_sido] = complex_marker_lv0
      visit_lv0_markers.push(complex_marker_lv0)
      level0_markers.push(complex_marker_lv0)
      all_markers.push(complex_marker_lv0)
      newlyCreated.push(complex_marker_lv0)
    }
  }
  if (incremental) {
    if (newlyCreated.length > 0) {
      updateVisits_lv1_lv2(defaultMap, newlyCreated);
      for (var ni = 0; ni < newlyCreated.length; ni++) {
        naver.maps.Event.addListener(newlyCreated[ni], 'click', level0MarkerAction(newlyCreated[ni]));
      }
    }
  } else {
    updateMarkers(defaultMap, level0_markers);
    updateVisits_lv1_lv2(defaultMap, visit_lv0_markers);
    for (var i in level0_markers) {
      naver.maps.Event.addListener(level0_markers[i], 'click', level0MarkerAction(level0_markers[i]));
    }
  }
}

var complex_top_markers = []

function createTopMarker(markers) {
  removeMarkers()

  complex_top_markers = []
  info_windows = []

  var mapBounds = defaultMap.getBounds();

  for (var k in markers) {
    if (mapBounds.hasLatLng(markers[k])) {
      rank = markers[k]['rank']
      coordi_x = markers[k]['lng']
      coordi_y = markers[k]['lat']
      marker_code = markers[k]['검색코드']

      var last_sales_raw = markers[k]["last_sales"]
      //var isEn = (window.LANG === 'en');

      if (last_sales_raw == "BYG") {
        last_sales_price_kor = isEn ? "Presale" : "분양"
        last_sales_area_kor = "--"
      }
      else {
        var last_sales = last_sales_raw.split(",");
        var last_sales_date = last_sales[0].toString();
        var last_sales_price = last_sales[1].toString();
        var last_sales_area = last_sales[2];

        if (isNaN(last_sales_price)) {
          last_sales_price_kor = isEn ? "No Info" : "정보없음"
          last_sales_area_kor = "--"
        } else {
          if (isEn) {
            last_sales_price_kor = Math.round(last_sales_price / 100).toLocaleString() + "M"
            last_sales_area_kor = last_sales_area ? last_sales_area.toString().replace("평", "py") : "--"
          } else {
            last_sales_price_kor = Math.round(last_sales_price / 100) / 100 + "억"
            last_sales_area_kor = last_sales_area
          }
        }
      }

      //stroke_color = "#C50707"

      var svg_color = "#F72020"
      var top_marker_id = 'top_marker_' + markers[k]['검색코드']

      svg_loc_large = `
      <svg version="1.1" class='top_marker' id="${top_marker_id}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" x="0px" y="0px"
          viewBox="0 0 35 35" style="enable-background:new 0 0 800 1200;" xml:space="preserve" width="68", height="60">
          
      <defs>
      <style>
      .cls-1{fill:${svg_color}; stroke:${svg_color}; stroke-width:0.5}
      .cls-2{fill:#fff; stroke:${svg_color}; stroke-width:0.5}
      .cls-3_text{fill:#fff; font-size:8px; font-weight:600}
      .cls-4_text{fill:#000; font-size:7px; font-weight:600}            
      .cls-5_text{fill:#000; font-size:5px; font-weight:600}
      .cls-6_text{fill:#000; font-size:4px; font-weight:600}
      </style>
      </defs>
      <g class="svg_loc_large">
      <path class="cls-1" d="M.12,12.29V8.81A.88.88,0,0,1,.55,8L15.31.47a3.07,3.07,0,0,1,2.83,0L33,8a.85.85,0,0,1,.43.77v3.48Z"/>
      <path class="cls-2" d="M.13,12.29V26.36c0,1.37.63,2.47,1.4,2.47H3.36L4.52,31l1.16,2.15L6.84,31,8,28.83H32.06c.78,0,1.41-1.1,1.41-2.47V12.29Z"/>
      <text class="cls-3_text" text-anchor="middle" x="16.5" y="10">${rank}</text>
      <text class="cls-4_text" text-anchor="middle" x="17" y="20">${last_sales_price_kor}</text>
      <text class="cls-5_text" text-anchor="middle" x="17" y="26">${last_sales_area_kor}</text>
      </g>
      </svg>
      `
      window["top_marker_obj_" + marker_code] = new naver.maps.Marker({
        position: new naver.maps.LatLng(Number(coordi_y), Number(coordi_x)),
        icon: {
          content: svg_loc_large,
          size: new naver.maps.Size(24, 37),
          anchor: new naver.maps.Point(12, 60),
          origin: new naver.maps.Point(Number(coordi_y), Number(coordi_x)),
        },
        zIndex: 100 + Number(k),
        map: defaultMap,
        apt_name: isEn ? (markers[k]['APT_Name_EN'] || markers[k]['아파트명']) : markers[k]['아파트명'],
        code: marker_code,
        rank: rank,
        address: isEn ? (markers[k]['Road_Addr_EN'] || markers[k]['Law_Addr_EN'] || markers[k]['법정동주소']) : markers[k]['법정동주소']
      });
      complex_top_markers.push(window["top_marker_obj_" + marker_code])
      all_markers.push(window["top_marker_obj_" + marker_code])
    }
  }
  updateMarkers(defaultMap, complex_large_markers);

  for (var i in complex_top_markers) {
    naver.maps.Event.addListener(complex_top_markers[i], 'click', complexTopMarkerAction(complex_top_markers[i]));
    naver.maps.Event.addListener(complex_top_markers[i], 'mouseover', showUpInfo(complex_top_markers[i]));
  }
}

function mapListModeChange() {
  if (!isMobile && document.body.classList.contains("rr-pc-narrow")) {
    var inMap = document.body.classList.toggle("rr-pc-narrow-map");
    $("#mobile_map_list_icon").html(inMap ? "<i class='fa-solid fa-list'></i>" : "<i class='fa-solid fa-map'></i>");
    $("#mobile_map_list_text").html(inMap ? tSafe("ui.list_view", "목록보기") : tSafe("ui.map_view", "지도보기"));
    if (inMap && typeof naver !== "undefined" && naver.maps && typeof defaultMap !== "undefined" && defaultMap && typeof defaultMap.setSize === "function") {
      var topH = ($("#titleBar").height() || 0) + ($("#selections").height() || 0) + ($("#weight").height() || 0);
      var botH = $("#linkToAptrank_bottom").height() || 50;
      defaultMap.setSize(new naver.maps.Size(window.innerWidth, Math.max(300, window.innerHeight - topH - botH)));
    }
    return;
  }
  if (mobile_mode == "map") {
    $("#dataList_wrapper").show()
    $("#dataMap").hide()
    $("#rearrange").css({ 'visibility': 'visible' })

    $("#mobile_map_list_icon").html("<i class='fa-solid fa-map'></i>")
    $("#mobile_map_list_text").html(tSafe("ui.map_view", "지도보기"))

    $("#filterOnOff").hide()
    $("#gradeSelector").hide()
    $("#graphButtonContainer").hide()
    // 2026-11-22: 모바일 리스트/지도 전환 시 #map_banner3(현장답사 코스 만들기) 동기화
    $("#map_banner").hide()
    $("#map_banner3").hide()

    mobile_mode = "list"
  }
  else if (mobile_mode == "list") {
    $("#dataList_wrapper").hide()
    $("#dataMap").show()
    $("#rearrange").css({ 'visibility': 'hidden' })

    $("#mobile_map_list_icon").html("<i class='fa-solid fa-list'></i>")
    $("#mobile_map_list_text").html(tSafe("ui.list_view", "목록보기"))

    $("#filterOnOff").show()
    if (filter_ui) {
      $("#gradeSelector").show()
    }
    if (typeof selectedSubRegion !== "undefined" && selectedSubRegion !== "1000000000_Korea" && !selectedSubRegion.endsWith("_Top300")) {
      $("#graphButtonContainer").show()
      if (typeof window.isRealRankusAdminUser === "function" && window.isRealRankusAdminUser()) {
        $("#map_banner").show()
      } else {
        $("#map_banner").hide()
      }
      $("#map_banner3").show()
    }

    mobile_mode = "map"
  }
}

function setGradeFilter() {
  // 제안 2: 즐겨찾기만 보기에서는 등급 체크 여부와 무관하게 즐겨찾기 단지를 항상 표시
  if (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.getViewMode === "function" && window.RealrankusPersonalization.getViewMode() === "fav") {
    $(".gradeS, .gradeA, .gradeB, .gradeC").show();
    return;
  }

  gradeS_checked = $("#check_grade_S").is(':checked')
  gradeA_checked = $("#check_grade_A").is(':checked')
  gradeB_checked = $("#check_grade_B").is(':checked')
  gradeC_checked = $("#check_grade_C").is(':checked')

  if (gradeS_checked) { $(".gradeS").show() }
  else { $(".gradeS").hide() }

  if (gradeA_checked) { $(".gradeA").show() }
  else { $(".gradeA").hide() }

  if (gradeB_checked) { $(".gradeB").show() }
  else { $(".gradeB").hide() }

  if (gradeC_checked) { $(".gradeC").show() }
  else { $(".gradeC").hide() }

}

var isCurrentLocationActive = false;
var userCurrentLat = null;
var userCurrentLng = null;
var userCurrentAccuracy = null;
var PRESERVE_ZOOM_ON_LOCATE = true;
var watchPositionId = null;
var currentLocationMarker = null;

function activateCurrentLocation() {
  function restoreButton() {
    var $btn = $("#btn_current_location");
    if ($btn.length && $btn.hasClass("loading")) {
      $btn.removeClass("loading");
      $btn.css({
        "background-color": "#fff",
        "border-color": "rgba(0,0,0,0.3)"
      });
      if ($btn.data("original-content")) {
        $btn.html($btn.data("original-content"));
      }
    }
  }

  if (watchPositionId !== null) {
    if (userCurrentLat && userCurrentLng) {
      applyCurrentLocation(userCurrentLat, userCurrentLng, userCurrentAccuracy);
    }
    restoreButton();
    return;
  }

  if (navigator.geolocation) {
    watchPositionId = navigator.geolocation.watchPosition(function (position) {
      userCurrentLat = position.coords.latitude;
      userCurrentLng = position.coords.longitude;
      userCurrentAccuracy = position.coords.accuracy;

      updateLocationMarker(userCurrentLat, userCurrentLng);

      if (!isCurrentLocationActive) {
        isCurrentLocationActive = true;
        applyCurrentLocation(userCurrentLat, userCurrentLng, userCurrentAccuracy);
      }
      restoreButton();
    }, function (error) {
      if (typeof toastMessageNotice === "function") {
        toastMessageNotice("위치 정보를 가져올 수 없습니다.", 1500);
      }
      restoreButton();
    }, {
      enableHighAccuracy: true,
      maximumAge: 0
    });
  } else {
    if (typeof toastMessageNotice === "function") {
      toastMessageNotice("현재 브라우저에서는 위치 정보를 지원하지 않습니다.", 1500);
    }
    restoreButton();
  }
}

function updateLocationMarker(lat, lng) {
  if (!defaultMap) return;

  var newLatLng = new naver.maps.LatLng(lat, lng);

  if (currentLocationMarker) {
    currentLocationMarker.setPosition(newLatLng);
  } else {
    currentLocationMarker = new naver.maps.Marker({
      position: newLatLng,
      map: defaultMap,
      icon: {
        content: '<div class="current-location-dot"><div style="position: absolute; top: -15px; left: 50%; transform: translateX(-50%); width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-bottom: 9px solid #E43B46;"></div></div>',
        size: new naver.maps.Size(32, 32),
        anchor: new naver.maps.Point(16, 16)
      },
      zIndex: (Number(marker_z_depth) || 0) + 1
    });
  }

  keepCurrentLocationMarkerOnTop();
}

function applyCurrentLocation(lat, lng, accuracy) {
  if (typeof level1_loc === 'undefined' || level1_loc.length == 0 || typeof level0_loc === 'undefined' || level0_loc.length == 0) return;

  var minDistance = Infinity;
  var nearestLevel1 = null;

  for (var i = 0; i < level1_loc.length; i++) {
    var loc = level1_loc[i];
    if (typeof getDistanceFromLatLonInKm === 'function') {
      var dist = getDistanceFromLatLonInKm(lat, lng, loc.lat, loc.lng);
      if (dist < minDistance) {
        minDistance = dist;
        nearestLevel1 = loc;
      }
    }
  }

  if (nearestLevel1) {
    var parentLevel0 = null;
    for (var j = 0; j < level0_loc.length; j++) {
      if (level0_loc[j]["법정동코드"] == nearestLevel1["find_link"]) {
        parentLevel0 = level0_loc[j];
        break;
      }
    }

    var sidoCode = parentLevel0 ? parentLevel0.name_en : nearestLevel1.name_en.split("_")[0];
    var gunguCode = nearestLevel1["법정동코드"] + "_" + nearestLevel1.name_en;

    var newCenter = new naver.maps.LatLng(lat, lng);
    defaultMap.setCenter(newCenter);

    if (typeof optionChange === 'function') {
      optionChange(gunguCode, sidoCode);
    }

    come_from_map = true; // Prevent map center from jumping to the #1 apartment of the region

    if (typeof updateRegion === 'function') {
      updateRegion();
    }


    if (typeof toastMessageNotice === "function") {
      var toastMsg = "실제 위치와 약간의 오차가 발생할 수 있습니다.";
      if (accuracy > 1000) {
        toastMsg = "유선 네트워크(PC) 환경에서는 통신사 위치로 잡혀 실제 위치와 크게 다를 수 있습니다.";
      } else if (accuracy > 100) {
        toastMsg = "실내 및 Wi-Fi 환경에서는 실제 위치와 수백 미터의 오차가 발생할 수 있습니다.";
      }
      toastMessageNotice(toastMsg, 2000);
    }
  }
}
