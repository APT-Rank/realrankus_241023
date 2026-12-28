/**
 * RealRankus B2B 분양성 검토 메인 앱 오케스트레이터 (b2b_app.js)
 * - 두산E&C / KT Estate 공용 코어 앱
 * - Biz 동일 지도 + R2 시계열 + 실시간 재계산 + AI 최종 평가 요약 + 반응형 UI
 */
(function (root) {
  "use strict";

  var app = {
    brand: null,
    rawData: [],
    evaluatedList: [],
    evaluatedByLink: Object.create(null),
    baselineByLink: Object.create(null),
    selectedRegion: "Korea",
    selectedSubRegion: "1000000000_Korea",
    screenerMode: false,
    pinnedLinks: [],
    revision: 0,
    aiCache: Object.create(null),
    koreaSort: { key: "score", dir: "desc" },
    state: null
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function gradeColor(grade) {
    if (typeof bizGetStatusColor === "function") return bizGetStatusColor(grade).fill;
    var map = { "매우좋음": "#2F9E66", "좋음": "#82C99A", "보통": "#F6D879", "나쁨": "#F29F74", "매우나쁨": "#E05A5A" };
    return map[grade] || "#CBD5E1";
  }

  function gradeTextColor(txt) {
    if (typeof bizGetStatusTextColor === "function") return bizGetStatusTextColor(txt) || "#334155";
    return "#334155";
  }

  function initState() {
    var cfg = root.B2BConfig;
    app.state = {
      activePresetId: "doosan_default",
      weights: cfg.clone(cfg.DEFAULT_WEIGHTS),
      enabled: cfg.clone(cfg.DEFAULT_ENABLED),
      regulation: cfg.clone(cfg.DEFAULT_REGULATION),
      thresholds: cfg.clone(cfg.DEFAULT_THRESHOLDS),
      filters: cfg.clone(cfg.DEFAULT_FILTERS),
      display: cfg.clone(cfg.DEFAULT_DISPLAY)
    };
    try {
      var savedPal = localStorage.getItem("bizMapPalette");
      if (savedPal && typeof BIZ_MAP_PALETTES !== "undefined" && BIZ_MAP_PALETTES[savedPal]) {
        app.state.display.palette = savedPal;
      }
      var savedPeriod = localStorage.getItem("bizSelectedPeriod");
      if (savedPeriod !== null && savedPeriod !== "" && Number.isFinite(Number(savedPeriod))) {
        app.state.display.periodMonths = Number(savedPeriod);
      }
    } catch (e) {}
  }

  function isCustomModelActive() {
    var cfg = root.B2BConfig;
    var regChanged = Boolean(app.state.regulation && app.state.regulation.enabled) !== Boolean(cfg.DEFAULT_REGULATION.enabled)
      || (Boolean(app.state.regulation && app.state.regulation.enabled) && JSON.stringify(app.state.regulation) !== JSON.stringify(cfg.DEFAULT_REGULATION));
    return JSON.stringify(app.state.weights) !== JSON.stringify(cfg.DEFAULT_WEIGHTS)
      || JSON.stringify(app.state.enabled) !== JSON.stringify(cfg.DEFAULT_ENABLED)
      || regChanged
      || JSON.stringify(app.state.thresholds) !== JSON.stringify(cfg.DEFAULT_THRESHOLDS);
  }

  function getActiveModelInfo() {
    var cfg = root.B2BConfig;
    var pid = app.state.activePresetId;
    if (!isCustomModelActive()) {
      return { isDefault: true, isPreset: true, label: "표준 분양성 모델" };
    }
    var builtIn = cfg.PRESETS.find(function (p) { return p.id === pid; });
    if (builtIn) {
      return { isDefault: builtIn.id === "doosan_default", isPreset: true, label: builtIn.name };
    }
    if (pid && String(pid).indexOf("custom_") === 0) {
      var idx = Number(String(pid).replace("custom_", ""));
      try {
        var raw = localStorage.getItem("rr_b2b_presets_" + (app.brand ? app.brand.tenantId : "default"));
        var list = raw ? JSON.parse(raw) : [];
        if (list[idx] && list[idx].name) {
          return { isDefault: false, isPreset: true, label: list[idx].name };
        }
      } catch (e) {}
    }
    return { isDefault: false, isPreset: false, label: "커스텀 가중치" };
  }

  function recomputeAll() {
    if (!app.rawData.length) return;
    var res = root.B2BEngine.evaluateAll(app.rawData, app.state);
    app.evaluatedList = res.list;
    app.evaluatedByLink = res.byLink;
  }

  function computeBaseline() {
    var cfg = root.B2BConfig;
    var baseState = {
      weights: cfg.clone(cfg.DEFAULT_WEIGHTS),
      enabled: cfg.clone(cfg.DEFAULT_ENABLED),
      regulation: cfg.clone(cfg.DEFAULT_REGULATION),
      thresholds: cfg.clone(cfg.DEFAULT_THRESHOLDS)
    };
    app.baselineByLink = root.B2BEngine.evaluateAll(app.rawData, baseState).byLink;
  }

  function getSubregionArray(regionName) {
    var map = {
      Korea: typeof inKorea !== "undefined" ? inKorea : [],
      Seoul: typeof inSeoul !== "undefined" ? inSeoul : [],
      Busan: typeof inBusan !== "undefined" ? inBusan : [],
      Incheon: typeof inIncheon !== "undefined" ? inIncheon : [],
      Daegu: typeof inDaegu !== "undefined" ? inDaegu : [],
      Daejeon: typeof inDaejeon !== "undefined" ? inDaejeon : [],
      Ulsan: typeof inUlsan !== "undefined" ? inUlsan : [],
      Sejong: typeof inSejong !== "undefined" ? inSejong : [],
      Gyeonggi: typeof inGyeonggi !== "undefined" ? inGyeonggi : [],
      Gangwondo: typeof inNewGangwondo !== "undefined" ? inNewGangwondo : [],
      Chungcheongbukdo: typeof inChungcheongbukdo !== "undefined" ? inChungcheongbukdo : [],
      Chungcheongnamdo: typeof inChungcheongnamdo !== "undefined" ? inChungcheongnamdo : [],
      Jeollabukdo: typeof inJeollabukdo !== "undefined" ? inJeollabukdo : [],
      Jeonamgwangju: typeof inJeollanamdo !== "undefined" ? inJeollanamdo : [],
      Gyeongsangbukdo: typeof inGyeongsangbukdo !== "undefined" ? inGyeongsangbukdo : [],
      Gyeongsangnamdo: typeof inGyeongsangnamdo !== "undefined" ? inGyeongsangnamdo : [],
      Jejudo: typeof inJejudo !== "undefined" ? inJejudo : []
    };
    return map[regionName] || map.Korea;
  }

  function populateSidoSelect() {
    var sidoEl = document.getElementById("sido");
    if (!sidoEl || typeof regions === "undefined") return;
    sidoEl.innerHTML = regions.map(function (r) {
      return "<option value='" + r[1] + "'>" + r[0] + "</option>";
    }).join("");
    sidoEl.value = app.selectedRegion;
  }

  function populateGunguSelect(targetSub) {
    var gunguEl = document.getElementById("gungu");
    if (!gunguEl) return;
    var items = getSubregionArray(app.selectedRegion);
    gunguEl.innerHTML = items.map(function (it) {
      return "<option value='" + it[1] + "'>" + it[0] + "</option>";
    }).join("");

    var exists = items.some(function (it) { return it[1] === targetSub; });
    app.selectedSubRegion = exists ? targetSub : (items[0] ? items[0][1] : "1000000000_Korea");
    gunguEl.value = app.selectedSubRegion;
    syncBackButton();
  }

  function syncBackButton() {
    var backBtn = document.querySelector(".go_Korea");
    if (!backBtn) return;
    var sub = app.selectedSubRegion || "";
    var isSubGu = /^41(28[157]|13[135]|11[1357]|27[13]|17[13]|46[135]|19[246]|59[1357])00000_/.test(sub);
    var show = (app.selectedRegion !== "Korea") || isSubGu || Boolean(app.screenerMode);
    backBtn.style.visibility = show ? "visible" : "hidden";
    backBtn.style.display = show ? "flex" : "none";
    backBtn.style.pointerEvents = show ? "auto" : "none";
    backBtn.title = isSubGu ? "상위 시(경기도 지도)로 이동" : "전국 지도로 이동";
  }

  function scrollPageToTop(smooth) {
    if (window.innerWidth <= 767) {
      var beh = smooth ? "smooth" : "auto";
      try { window.scrollTo({ top: 0, behavior: beh }); } catch (e) { window.scrollTo(0, 0); }
      try { document.documentElement.scrollTo({ top: 0, behavior: beh }); } catch (e) { document.documentElement.scrollTop = 0; }
      try { document.body.scrollTo({ top: 0, behavior: beh }); } catch (e) { document.body.scrollTop = 0; }
    } else {
      var sc = document.getElementById("b2bDetailScrollArea");
      if (sc) sc.scrollTop = 0;
    }
  }

  function changeRegion(target) {
    app.screenerMode = false;
    var parts = String(target || "").split("_");
    if (root.B2BTelemetry) {
      var targetLink = target || "Korea";
      var matchedEv = (app.evaluated && app.evaluated.byLink && app.evaluated.byLink[targetLink]) || null;
      root.B2BTelemetry.logEvent("region_view", {
        regionName: matchedEv ? matchedEv.name : targetLink,
        regionLink: targetLink,
        detail: parts.length > 1 ? "시군구 상세 조회" : "시도 대시보드 이동"
      });
    }
    if (parts.length > 1) {
      app.selectedSubRegion = target;
      app.selectedRegion = parts[1];
      var sidoEl = document.getElementById("sido");
      if (sidoEl) sidoEl.value = app.selectedRegion;
      populateGunguSelect(target);
    } else {
      app.selectedRegion = target || "Korea";
      var sidoEl2 = document.getElementById("sido");
      if (sidoEl2) sidoEl2.value = app.selectedRegion;
      populateGunguSelect();
    }
    app.revision++;
    renderAll();
    scrollPageToTop();
  }

  function goBackRegion() {
    if (app.screenerMode) {
      app.screenerMode = false;
      renderAll();
      return;
    }
    var sub = app.selectedSubRegion;
    var parentMap = [
      { match: /^4128[157]00000_/, to: "4128000000_Gyeonggi_Goyang" },
      { match: /^4113[135]00000_/, to: "4113000000_Gyeonggi_Seongnam" },
      { match: /^4111[1357]00000_/, to: "4111000000_Gyeonggi_Suwon" },
      { match: /^4127[13]00000_/, to: "4127000000_Gyeonggi_Ansan" },
      { match: /^4117[13]00000_/, to: "4117000000_Gyeonggi_Anyang" },
      { match: /^4146[135]00000_/, to: "4146000000_Gyeonggi_Yongin" },
      { match: /^4119[246]00000_/, to: "4119000000_Gyeonggi_Bucheon" },
      { match: /^4159[1357]00000_/, to: "4159000000_Gyeonggi_Hwaseong" }
    ];
    for (var i = 0; i < parentMap.length; i++) {
      if (parentMap[i].match.test(sub)) {
        changeRegion(parentMap[i].to);
        return;
      }
    }
    changeRegion("Korea");
  }

  // Biz 동일 SVG 지도 렌더링 + 히트맵 전환 + 필터 디밍
  function renderMap() {
    var svgWrap = document.getElementById("svg_map");
    if (!svgWrap) return;

    var reg = app.selectedRegion;
    var sub = app.selectedSubRegion;
    var searchArray = reg === "Korea" ? regions : getSubregionArray(reg);
    var gyeonggiDetailRe = /^41(28[157]|13[135]|11[1357]|27[13]|17[13]|46[135]|19[246]|59[1357])00000_/;

    var svgMapLookup = {
      Korea: typeof svg_Korea !== "undefined" ? svg_Korea : "",
      Seoul: typeof svg_Seoul !== "undefined" ? svg_Seoul : "",
      Incheon: typeof svg_Incheon !== "undefined" ? svg_Incheon : "",
      Gyeonggi: gyeonggiDetailRe.test(sub) ? (typeof svg_Gyeonggi_detail !== "undefined" ? svg_Gyeonggi_detail : "") : (typeof svg_Gyeonggi !== "undefined" ? svg_Gyeonggi : ""),
      Busan: typeof svg_Busan !== "undefined" ? svg_Busan : "",
      Daegu: typeof svg_Daegu !== "undefined" ? svg_Daegu : "",
      Daejeon: typeof svg_Daejeon !== "undefined" ? svg_Daejeon : "",
      Ulsan: typeof svg_Ulsan !== "undefined" ? svg_Ulsan : "",
      Sejong: typeof svg_Sejong !== "undefined" ? svg_Sejong : "",
      Jejudo: typeof svg_Jejudo !== "undefined" ? svg_Jejudo : "",
      Gangwondo: typeof svg_Gangwondo !== "undefined" ? svg_Gangwondo : "",
      Chungcheongbukdo: typeof svg_Chungcheongbukdo !== "undefined" ? svg_Chungcheongbukdo : "",
      Chungcheongnamdo: typeof svg_Chungcheongnamdo !== "undefined" ? svg_Chungcheongnamdo : "",
      Jeollabukdo: typeof svg_Jeollabukdo !== "undefined" ? svg_Jeollabukdo : "",
      Jeonamgwangju: typeof svg_Jeollanamdo !== "undefined" ? svg_Jeollanamdo : "",
      Gyeongsangbukdo: typeof svg_Gyeongsangbukdo !== "undefined" ? svg_Gyeongsangbukdo : "",
      Gyeongsangnamdo: typeof svg_Gyeongsangnamdo !== "undefined" ? svg_Gyeongsangnamdo : ""
    };

    svgWrap.innerHTML = svgMapLookup[reg] || svgMapLookup.Korea;
    if (typeof bizNormalizeMapSvg === "function") bizNormalizeMapSvg(svgWrap);
    if (typeof bizSyncPaletteUI === "function") bizSyncPaletteUI();

    // 모바일: 지도 실제 viewBox 비율에 따라 지역별로 다른 높이 자동 적용 (BIZ 모바일 기준)
    var syncMobileMapSize = function (attempt) {
      var sEl = svgWrap.querySelector("svg");
      if (!sEl) return;
      if (window.innerWidth <= 767) {
        var vb = sEl.getAttribute("viewBox");
        var parts = vb ? vb.trim().split(/[\s,]+/).map(Number) : [];
        if (parts.length === 4 && parts[2] > 10 && parts[3] > 10) {
          sEl.removeAttribute("width");
          sEl.removeAttribute("height");
          sEl.style.width = "100%";
          sEl.style.height = "auto";
          sEl.style.aspectRatio = parts[2] + " / " + parts[3];
          svgWrap.style.height = "auto";
          return;
        }
        if ((attempt || 0) < 10) {
          setTimeout(function () { syncMobileMapSize((attempt || 0) + 1); }, 60);
        }
      } else {
        sEl.style.aspectRatio = "";
        sEl.style.height = "";
        svgWrap.style.height = "";
      }
    };
    syncMobileMapSize(0);

    var textSizeMap = {
      Korea: "0.9em", Seoul: "0.8em", Incheon: "0.8em", Gyeonggi: "0.8em",
      Busan: "0.8em", Daegu: "1em", Gwangju: "1em", Daejeon: "1.2em",
      Ulsan: "1.2em", Sejong: "1.5em", Jejudo: "1.25em"
    };
    $("#svg_map .TEXT").css({ fill: "#94A3B8", "font-size": textSizeMap[reg] || "0.9em" });

    var hmMetric = app.state.display.heatmapMetric;
    var th = app.state.thresholds;
    var filterOn = app.state.filters.enabled;

    for (var i = 0; i < searchArray.length; i++) {
      var linkId = searchArray[i][1];
      var ev = app.evaluatedByLink[linkId];
      if (!ev) continue;

      var hm = root.B2BEngine.getHeatmapValueAndGrade(ev, hmMetric, th);
      var colorEntry = (typeof bizGetStatusColor === "function")
        ? bizGetStatusColor(hm.grade)
        : { fill: gradeColor(hm.grade), hover: gradeColor(hm.grade) };

      var passed = !filterOn || ev.isSidoSummary || root.B2BEngine.passesFilter(ev, app.state.filters);
      var fillCol = colorEntry.fill;
      var hoverCol = colorEntry.hover;
      var dimOpacity = passed ? "1" : "0.22";

      var $el = $("#svg_map #" + linkId);
      if (!$el.length) continue;

      $el.css({ fill: fillCol, "fill-opacity": dimOpacity })
        .attr("data-base-fill", fillCol)
        .attr("data-hover-fill", hoverCol);
      $el.find("path.biz-map-region").css({ fill: fillCol, "fill-opacity": dimOpacity });
      $("#svg_map #txt_" + linkId).css("fill", passed ? "#1E293B" : "#94A3B8");

      if (linkId !== sub) {
        if (typeof bizMapHoverEnter === "function") {
          $el.on("pointerenter", bizMapHoverEnter).on("pointerleave", bizMapHoverLeave);
        }
        (function (id) {
          $el.on("click", function () { changeRegion(id); });
        })(linkId);
      } else {
        var drillMap = {
          "4113000000_Gyeonggi_Seongnam": "4113500000_Gyeonggi_Seongnam_Bundang",
          "4128000000_Gyeonggi_Goyang": "4128700000_Gyeonggi_Goyang_Ilsanseo",
          "4111000000_Gyeonggi_Suwon": "4111700000_Gyeonggi_Suwon_Yeongtong",
          "4127000000_Gyeonggi_Ansan": "4127300000_Gyeonggi_Ansan_Danwon",
          "4117000000_Gyeonggi_Anyang": "4117300000_Gyeonggi_Anyang_Dongan",
          "4146000000_Gyeonggi_Yongin": "4146500000_Gyeonggi_Yongin_Suji",
          "4119000000_Gyeonggi_Bucheon": "4119200000_Gyeonggi_Bucheon_Wonmi",
          "4159000000_Gyeonggi_Hwaseong": "4159700000_Gyeonggi_Hwaseong_dongtan"
        };
        if (drillMap[sub]) {
          $el.on("click", function () { changeRegion(drillMap[sub]); });
        }
        var svgNode = svgWrap.querySelector("svg");
        var regNode = document.getElementById(sub);
        var txtNode = document.getElementById("txt_" + sub);
        if (regNode) {
          regNode.id = sub + "z";
          if (txtNode) txtNode.id = "txt_" + sub + "z";
          if (typeof bizApplySelectedRegion === "function") bizApplySelectedRegion(svgNode, regNode, txtNode);
        }
      }
    }

    // 히트맵 모드 배지 업데이트 (종합 모드일 때는 시나리오 프리셋/커스텀 명칭 반영, 모바일 지도 접기 시 '평가 기준' 표기)
    var hmBadge = document.getElementById("b2bMapMetricBadge");
    if (hmBadge) {
      var modelLabel = getActiveModelInfo().label;
      var hmNames = { total: modelLabel, pop: "인구", years: "주택노후도", sales_rate: "매매 모멘텀", rent_rate: "전세 모멘텀", deal: "거래량", enter_volume: "공급물량", non_sales: "미분양 안전", PIRBP: "PIR/K-HAI", py_price: "평단가 경쟁력" };
      var mapAreaEl = document.getElementById("map_area");
      var prefix = (mapAreaEl && mapAreaEl.classList.contains("m-collapsed")) ? "평가 기준: " : "지도 기준: ";
      hmBadge.textContent = prefix + (hmNames[hmMetric] || modelLabel) + (filterOn ? " / 필터 적용중" : "");
    }
  }

  function renderActiveChips() {
    var bar = document.getElementById("b2bActiveChips");
    if (!bar) return;
    var chips = [];
    var modelInfo = getActiveModelInfo();
    if (!modelInfo.isDefault) {
      chips.push("<span class='b2b-chip custom' onclick='B2BControls.open(\"weights\")'><i class='fa-solid fa-sliders'></i> " + esc(modelInfo.label) + " 적용중</span>");
    }
    if (app.state.filters.enabled) {
      var cnt = app.getFilteredSubregionCount();
      chips.push("<span class='b2b-chip filter' onclick='B2BControls.open(\"filter\")'><i class='fa-solid fa-filter'></i> 필터 활성 (" + cnt + "개 충족)</span>");
    }
    if (app.state.display.heatmapMetric !== "total") {
      chips.push("<span class='b2b-chip' onclick='B2BControls.open(\"view\")'><i class='fa-solid fa-layer-group'></i> 히트맵: " + app.state.display.heatmapMetric + "</span>");
    }
    if (app.pinnedLinks.length > 0) {
      chips.push("<span class='b2b-chip' onclick='B2BControls.open(\"export\")'><i class='fa-solid fa-thumbtack'></i> 비교함 " + app.pinnedLinks.length + "/3</span>");
    }
    bar.innerHTML = chips.join("");
    bar.style.display = chips.length ? "inline-flex" : "none";
  }

  function renderKoreaOrScreenerView() {
    var isScreener = app.screenerMode || app.state.filters.enabled;
    var rows;
    if (isScreener) {
      rows = app.evaluatedList.filter(function (ev) {
        return !ev.isSidoSummary && ev.hasBaseData && root.B2BEngine.passesFilter(ev, app.state.filters);
      });
    } else {
      rows = [];
      for (var i = 1; i < regions.length; i++) {
        var ev = app.evaluatedByLink[regions[i][1]];
        if (ev) rows.push(ev);
      }
    }

    // 현재 상세 설정 반영 동적 라벨
    var th = app.state.thresholds;
    var flt = app.state.filters;
    var popLabelMap = { "1y": "인구1년", "3y": "인구3년", "5y": "인구5년" };
    var pyLabelMap = { avg: "평균평단가", py20: "20평단가", py30: "30평단가", py40: "40평단가" };
    var priceLabelMap = { "3m": "매매3M", "6m": "매매6M", "1y": "매매1Y" };
    var horizonLabelMap = { "1y": "당해", "2y": "2년", "3y": "3년" };
    var pyKey = flt.pyPriceType || "avg";

    // 정렬
    var sortKey = app.koreaSort.key;
    var dirMul = app.koreaSort.dir === "asc" ? 1 : -1;
    var getSortVal = function (e, k) {
      if (k === "score") return e.totalScore;
      if (k === "pop") return e.metrics.pop.rawValue;
      if (k === "poprate") return e.metrics.pop.rateSelected;
      if (k === "years") return e.metrics.years.rawValue;
      if (k === "py") return e.pyPrices[pyKey] || 0;
      if (k === "sales") return e.metrics.sales_rate.ratePeriod;
      if (k === "deal") return e.metrics.deal.ratioPct;
      if (k === "supply") return e.metrics.enter_volume.supplyPct;
      if (k === "nonsales") return e.metrics.non_sales.current;
      if (k === "pir") return e.metrics.PIRBP.pirCurrent;
      return e.totalScore;
    };
    rows.sort(function (a, b) { return (getSortVal(a, sortKey) - getSortVal(b, sortKey)) * dirMul; });
    app._lastKoreaRows = rows.slice();

    var headerTitle = isScreener
      ? "<div class='b2b-screener-head'><div><strong><i class='fa-solid fa-filter'></i> 분양 유망 후보지 보기</strong> <span class='b2b-cnt-pill'>" + rows.length + "개 시군구</span></div>" +
        "<div class='b2b-screener-actions'>" +
          "<button type='button' class='b2b-mini-btn' onclick='B2BApp.exportFilteredCSV()'><i class='fa-solid fa-file-csv'></i> CSV 저장</button>" +
          "<button type='button' class='b2b-mini-btn' onclick='B2BControls.open(\"filter\")'><i class='fa-solid fa-sliders'></i> 필터 조정</button>" +
        "</div></div>"
      : "";

    var cols = [
      { k: "name", t: "지역명" },
      { k: "score", t: "분양성 총점" },
      { k: "pop", t: "총인구" },
      { k: "poprate", t: popLabelMap[th.popRatePeriod] || "인구3년" },
      { k: "years", t: "노후연차" },
      { k: "py", t: pyLabelMap[pyKey] || "평균평단가" },
      { k: "sales", t: priceLabelMap[th.pricePeriod] || "매매3M" },
      { k: "deal", t: "거래량비" },
      { k: "supply", t: "공급(" + (horizonLabelMap[th.supplyHorizon] || "당해") + "/" + th.supplyProperRate + "%)" },
      { k: "nonsales", t: "미분양" },
      { k: "pir", t: "PIR/K-HAI" }
    ];

    var thHtml = cols.map(function (c) {
      var cls = c.k === "name" ? "" : "b2b-th-sort" + (sortKey === c.k ? (" sort-" + app.koreaSort.dir) : "");
      var click = c.k === "name" ? "" : " onclick=\"B2BApp.sortTable('" + c.k + "')\"";
      return "<th class='" + cls + "'" + click + ">" + c.t + "</th>";
    }).join("");

    var bodyHtml = rows.map(function (ev) {
      var m = ev.metrics;
      var dot = "<span class='b2b-dot-inline' style='background:" + gradeColor(ev.grade) + "'></span>";
      var popRateVal = m.pop.rateSelected;
      var popRateStr = (popRateVal >= 0 ? "<span class='txt-up'>+" : "<span class='txt-down'>") + popRateVal.toFixed(1) + "%</span>";
      var salesStr = (m.sales_rate.ratePeriod >= 0 ? "<span class='txt-up'>+" : "<span class='txt-down'>") + m.sales_rate.ratePeriod.toFixed(2) + "%</span>";
      var supCls = m.enter_volume.supplyPct > 120 ? "txt-risk" : (m.enter_volume.supplyPct < 80 ? "txt-safe" : "");
      var pyVal = ev.pyPrices[pyKey];
      var nsCls = m.non_sales.isSafe ? "" : "txt-risk";
      return (
        "<tr class='b2b-list-row' data-link='" + esc(ev.link) + "' onclick=\"B2BApp.changeRegion('" + esc(ev.link) + "')\" " +
          "onmouseenter=\"if(typeof bizHighlightMapRegion==='function') bizHighlightMapRegion('" + esc(ev.link) + "', true)\" " +
          "onmouseleave=\"if(typeof bizHighlightMapRegion==='function') bizHighlightMapRegion('" + esc(ev.link) + "', false)\">" +
          "<td class='col-name'>" + dot + " <strong>" + esc(ev.name) + "</strong>" + (ev.activeRegs && ev.activeRegs.length > 0 ? "<span class='b2b-reg-tag'>규제</span>" : "") + "</td>" +
          "<td class='col-score'><strong>" + ev.totalScore.toFixed(1) + "</strong> <small>" + ev.grade + "</small></td>" +
          "<td>" + (m.pop.rawValue / 10000).toFixed(1) + "만</td>" +
          "<td>" + popRateStr + "</td>" +
          "<td>" + m.years.rawValue.toFixed(1) + "년</td>" +
          "<td>" + (pyVal ? ("@" + Math.round(pyVal).toLocaleString()) : "--") + "</td>" +
          "<td>" + salesStr + "</td>" +
          "<td>" + m.deal.ratioPct.toFixed(0) + "%</td>" +
          "<td class='" + supCls + "'>" + m.enter_volume.supplyPct.toFixed(0) + "%</td>" +
          "<td class='" + nsCls + "' title='" + esc(m.non_sales.warning) + "'>" + Math.round(m.non_sales.current).toLocaleString() + "</td>" +
          "<td>" + m.PIRBP.pirCurrent.toFixed(1) + " / " + m.PIRBP.bpCurrent.toFixed(0) + "%</td>" +
        "</tr>"
      );
    }).join("") || "<tr><td colspan='11' class='b2b-empty-row'>조건을 충족하는 지역이 없습니다. 필터 기준을 완화해 주세요.</td></tr>";

    // 모바일용 카드 리스트
    var mobileCards = rows.map(function (ev) {
      var m = ev.metrics;
      var pyVal = ev.pyPrices[pyKey];
      return (
        "<div class='b2b-m-row-card' onclick=\"B2BApp.changeRegion('" + esc(ev.link) + "')\">" +
          "<div class='b2b-m-rc-top'>" +
            "<div><span class='b2b-dot-inline' style='background:" + gradeColor(ev.grade) + "'></span> <strong>" + esc(ev.name) + "</strong></div>" +
            "<span class='b2b-m-rc-score' style='background:" + gradeColor(ev.grade) + "'>" + ev.totalScore.toFixed(1) + "점 / " + ev.grade + "</span>" +
          "</div>" +
          "<div class='b2b-m-rc-grid'>" +
            "<div><span>" + (popLabelMap[th.popRatePeriod] || "인구3년") + "</span><strong>" + (m.pop.rawValue / 10000).toFixed(1) + "만 (" + (m.pop.rateSelected >= 0 ? "+" : "") + m.pop.rateSelected.toFixed(1) + "%)</strong></div>" +
            "<div><span>노후 / " + (pyLabelMap[pyKey] || "평균평단가") + "</span><strong>" + m.years.rawValue.toFixed(1) + "년 / " + (pyVal ? "@" + Math.round(pyVal).toLocaleString() : "--") + "</strong></div>" +
            "<div><span>공급(" + (horizonLabelMap[th.supplyHorizon] || "당해") + "/" + th.supplyProperRate + "%)</span><strong>" + m.enter_volume.supplyPct.toFixed(0) + "%</strong></div>" +
            "<div><span>미분양 / PIR</span><strong>" + Math.round(m.non_sales.current).toLocaleString() + " / " + m.PIRBP.pirCurrent.toFixed(1) + "년</strong></div>" +
          "</div>" +
        "</div>"
      );
    }).join("");

    var mSortDefs = [
      { key: "score", label: "총점순" },
      { key: "pop", label: "인구순" },
      { key: "years", label: "노후도순" },
      { key: "py", label: "평단가순" },
      { key: "supply", label: "공급순" },
      { key: "unsold", label: "미분양순" },
      { key: "pir", label: "PIR순" }
    ];
    var mSortHtml = "<div class='b2b-mobile-sort-bar'>" + mSortDefs.map(function (s) {
      var active = app.koreaSort.key === s.key;
      var dirTxt = active ? (app.koreaSort.dir === "desc" ? " ↓" : " ↑") : "";
      return "<button type='button' class='b2b-m-sort-pill" + (active ? " active" : "") + "' onclick=\"B2BApp.sortTable('" + s.key + "')\">" + s.label + dirTxt + "</button>";
    }).join("") + "</div>";

    document.getElementById("dataList").innerHTML =
      headerTitle +
      mSortHtml +
      "<div class='b2b-table-wrap'><table class='b2b-korea-table'><thead><tr>" + thHtml + "</tr></thead><tbody>" + bodyHtml + "</tbody></table></div>" +
      "<div class='b2b-mobile-card-list'>" + mobileCards + "</div>";
    var mBar = document.getElementById("b2bMiniSummaryBar");
    if (mBar) { mBar.classList.remove("is-visible"); mBar.innerHTML = ""; }
  }

  function renderAISummaryCard(ev, aiResult, isLoading) {
    var modelInfo = getActiveModelInfo();
    var miniBar = document.getElementById("b2bMiniSummaryBar");
    if (miniBar) {
      if (ev && ev.hasBaseData) {
        miniBar.innerHTML =
          "<span class='b2b-mini-left'><span class='b2b-dot-inline' style='background:" + gradeColor(ev.grade) + "'></span>" +
          esc(ev.name) + " " + ev.totalScore.toFixed(1) + "점 (" + esc(ev.grade) + ")</span>" +
          "<span class='b2b-mini-right'>" + esc(modelInfo.label) + "</span>";
      } else {
        miniBar.classList.remove("is-visible");
        miniBar.innerHTML = "";
      }
    }

    var slot = document.getElementById("b2bAiSummarySlot");
    if (!slot) return;
    var rule = root.B2BEngine.generateRuleSummary(ev);
    var isPinned = app.pinnedLinks.indexOf(ev.link) !== -1;

    var contentHtml = "";
    if (isLoading) {
      contentHtml =
        "<div class='b2b-ai-loading'>" +
          "<div class='spinner-border spinner-border-sm' role='status'></div>" +
          "<span>" + esc(ev.name) + "의 8대 지표와 수급 리스크를 종합 분석 중...</span>" +
        "</div>";
    } else if (aiResult) {
      contentHtml =
        "<div class='b2b-ai-headline'>" +
          "<span class='b2b-ai-verdict'>" + esc(aiResult.verdictTag || ev.grade) + "</span>" +
          "<strong>" + esc(aiResult.headline) + "</strong>" +
        "</div>" +
        "<div class='b2b-ai-cols'>" +
          "<div class='b2b-ai-col good'><div class='b2b-ai-col-title'><i class='fa-solid fa-circle-check'></i> 핵심 강점 / 기회</div><ul>" +
            (aiResult.strengths || []).map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") +
          "</ul></div>" +
          "<div class='b2b-ai-col risk'><div class='b2b-ai-col-title'><i class='fa-solid fa-triangle-exclamation'></i> 주요 리스크 / 주의</div><ul>" +
            (aiResult.risks || []).map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") +
          "</ul></div>" +
        "</div>" +
        "<div class='b2b-ai-strategy'><strong>제안:</strong> " + esc(aiResult.strategy) + "</div>";
    } else {
      contentHtml =
        "<div class='b2b-ai-headline'>" +
          "<span class='b2b-ai-verdict rule'>정량 종합</span>" +
          "<strong>" + esc(rule.headline) + "</strong>" +
        "</div>" +
        "<ul class='b2b-rule-bullets'>" + rule.bullets.map(function (b) { return "<li>" + esc(b) + "</li>"; }).join("") + "</ul>" +
        "<div class='b2b-ai-strategy b2b-ai-trigger' onclick='B2BApp.requestAISummary(true)' role='button' tabindex='0'>" +
          "<i class='fa-solid fa-circle-exclamation'></i> AI 평가 생성 시, 현재 설정에 대한 종합 평가를 확인할 수 있습니다." +
        "</div>";
    }

    slot.innerHTML =
      "<div class='b2b-summary-card'>" +
        "<div class='b2b-summary-score-box'>" +
          "<div class='b2b-score-circle' style='border-color:" + gradeColor(ev.grade) + "'>" +
            "<div class='b2b-sc-num'>" + (ev.hasBaseData ? ev.totalScore.toFixed(1) : "--") + "</div>" +
            "<div class='b2b-sc-grade' style='color:" + gradeTextColor(ev.grade) + "'>" + ev.grade + "</div>" +
          "</div>" +
          "<div class='b2b-sc-meta'>" +
            (ev.regPenaltyPct > 0
              ? "<span class='b2b-sc-reg'>규제 -" + ev.regPenaltyPct + "%</span>"
              : (ev.activeRegs && ev.activeRegs.length > 0 ? "<span class='b2b-sc-reg'>규제지역</span>" : "<span class='b2b-sc-reg safe'>비규제</span>")) +
            "<button type='button' class='b2b-pin-mini" + (isPinned ? " pinned" : "") + "' onclick='B2BApp.togglePinCurrent()'>" +
              "<i class='fa-solid fa-thumbtack'></i> " + (isPinned ? "비교함 담김" : "비교함 담기") +
            "</button>" +
          "</div>" +
        "</div>" +
        "<div class='b2b-summary-body'>" +
          "<div class='b2b-summary-head'>" +
            "<span class='b2b-ai-badge'><i class='fa-solid fa-sparkles'></i> " + (aiResult ? "AI 최종 평가" : "실시간 분양성 종합 요약") + " / " + esc(modelInfo.label) + "</span>" +
            "<div class='b2b-summary-btns'>" +
              "<button type='button' class='b2b-mini-btn primary' onclick='B2BApp.requestAISummary(true)'><i class='fa-solid fa-wand-magic-sparkles'></i> " + (aiResult ? "AI 재평가" : "AI 평가 생성") + "</button>" +
              "<button type='button' class='b2b-mini-btn' onclick='B2BControls.open(\"weights\")'><i class='fa-solid fa-sliders'></i> 가중치 조절</button>" +
            "</div>" +
          "</div>" +
          contentHtml +
        "</div>" +
      "</div>";
  }

  function requestAISummary(forceOnDemand) {
    var ev = app.getCurrentEvaluated();
    if (!ev || !ev.hasBaseData) return;

    var customActive = isCustomModelActive();
    // 커스텀 모델에서는 슬라이더 과금 폭탄 방지를 위해 사용자가 버튼을 눌렀을 때만 호출
    if (customActive && !forceOnDemand) {
      renderAISummaryCard(ev, null, false);
      return;
    }

    var m = ev.metrics;
    var th = app.state.thresholds;
    var reg = app.state.regulation;
    var metricsSummary = {
      인구: { 총인구: Math.round(m.pop.rawValue), 선택기간증감률: Number(m.pop.rateSelected.toFixed(2)), 비교기간: th.popRatePeriod, 점수: Number(m.pop.score.toFixed(1)), 실효비중: Number(m.pop.weightPct.toFixed(1)), 활성화: m.pop.enabled },
      주택노후도: { 평균연차: Number(m.years.rawValue.toFixed(1)), 기준연차: th.yearsBase, 점수: Number(m.years.score.toFixed(1)), 실효비중: Number(m.years.weightPct.toFixed(1)), 활성화: m.years.enabled },
      평단가_만원: { 평균: ev.pyPrices.avg ? Math.round(ev.pyPrices.avg) : null, "20평형": ev.pyPrices.py20 ? Math.round(ev.pyPrices.py20) : null, "30평형": ev.pyPrices.py30 ? Math.round(ev.pyPrices.py30) : null, "40평형": ev.pyPrices.py40 ? Math.round(ev.pyPrices.py40) : null },
      매매모멘텀: { 비교구간: th.pricePeriod, 흐름: m.sales_rate.flow, 구간상승률: Number(m.sales_rate.ratePeriod.toFixed(2)), 점수: Number(m.sales_rate.score.toFixed(1)), 실효비중: Number(m.sales_rate.weightPct.toFixed(1)), 활성화: m.sales_rate.enabled },
      전세모멘텀: { 비교구간: th.pricePeriod, 흐름: m.rent_rate.flow, 구간상승률: Number(m.rent_rate.ratePeriod.toFixed(2)), 점수: Number(m.rent_rate.score.toFixed(1)), 실효비중: Number(m.rent_rate.weightPct.toFixed(1)), 활성화: m.rent_rate.enabled },
      거래량: { 당월: Math.round(m.deal.curDeal), "평균대비(%)": Number(m.deal.ratioPct.toFixed(1)), 과소컷오프: th.dealMinAvgCutoff, 점수: Number(m.deal.score.toFixed(1)), 실효비중: Number(m.deal.weightPct.toFixed(1)), 활성화: m.deal.enabled },
      공급물량: { 적정계수: th.supplyProperRate + "%", 평가범위: th.supplyHorizon, 분양포함: th.includeNewSupply, 적정공급: Math.round(m.enter_volume.proper), 평가공급: Math.round(m.enter_volume.evalVol), "적정대비(%)": Number(m.enter_volume.supplyPct.toFixed(1)), 점수: Number(m.enter_volume.score.toFixed(1)), 실효비중: Number(m.enter_volume.weightPct.toFixed(1)), 활성화: m.enter_volume.enabled },
      미분양: { 당월: Math.round(m.non_sales.current), 상태: m.non_sales.warning, 안전기준: th.nonSalesSafeRatio + "%", 점수: Number(m.non_sales.score.toFixed(1)), 실효비중: Number(m.non_sales.weightPct.toFixed(1)), 활성화: m.non_sales.enabled },
      PIR_KHAI: { PIR: Number(m.PIRBP.pirCurrent.toFixed(2)), KHAI: Number(m.PIRBP.bpCurrent.toFixed(1)), PIR내부비중: th.pirWeightRatio + "%", 점수: Number(m.PIRBP.score.toFixed(1)), 실효비중: Number(m.PIRBP.weightPct.toFixed(1)), 활성화: m.PIRBP.enabled }
    };

    var appliedSettings = {
      preset: app.state.activePresetId,
      regulationPenalties: reg,
      gradeCutoffs: { 매우좋음: th.cutVeryGood, 좋음: th.cutGood, 보통: th.cutNormal, 나쁨: th.cutBad },
      supplyConfig: { properRatePct: th.supplyProperRate, horizon: th.supplyHorizon, includeNewSupply: th.includeNewSupply },
      pricePeriod: th.pricePeriod,
      popRatePeriod: th.popRatePeriod,
      yearsBase: th.yearsBase,
      disabledMetrics: Object.keys(app.state.enabled).filter(function (k) { return !app.state.enabled[k]; })
    };

    var settingsSig = JSON.stringify(appliedSettings) + "|" + JSON.stringify(app.state.weights);
    var cacheKey = ev.link + "|" + ev.totalScore.toFixed(2) + "|" + settingsSig;
    if (!forceOnDemand && app.aiCache[cacheKey]) {
      if (root.B2BTelemetry) {
        root.B2BTelemetry.logEvent("gemini_call", {
          regionName: ev.name,
          regionLink: ev.link,
          detail: "캐시 히트 (" + (customActive ? "사용자 모델" : "표준 모델") + ")",
          geminiCached: true,
          geminiOk: true,
          latencyMs: 0
        });
      }
      renderAISummaryCard(ev, app.aiCache[cacheKey], false);
      return;
    }

    var rev = app.revision;
    var aiStartedMs = Date.now();
    renderAISummaryCard(ev, null, true);

    var workerUrl = (app.brand && app.brand.aiWorkerUrl) || root.B2BConfig.AI_WORKER_URL;
    return fetch(workerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-B2B-Tenant": app.brand ? app.brand.tenantId : "b2b",
        "X-B2B-Email": (root.B2BAuth && root.B2BAuth.currentUser) ? root.B2BAuth.currentUser.email : ""
      },
      body: JSON.stringify({
        link: ev.link,
        regionName: ev.name,
        dataMonth: root.B2BConfig.DATA_BASE_LABEL,
        totalScore: ev.totalScore,
        grade: ev.grade,
        regPenaltyPct: ev.regPenaltyPct,
        activeRegs: ev.activeRegs,
        isCustomModel: customActive,
        forceRefresh: Boolean(forceOnDemand),
        appliedSettings: appliedSettings,
        metricsSummary: metricsSummary,
        addonSummary: (app.addonByLink && app.addonByLink[ev.link]) ? app.addonByLink[ev.link] : null
      })
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (json) {
      var aiLatency = Date.now() - aiStartedMs;
      var aiSuccess = Boolean(json && json.ok && json.summary);
      if (root.B2BTelemetry) {
        root.B2BTelemetry.logEvent("gemini_call", {
          regionName: ev.name,
          regionLink: ev.link,
          detail: (forceOnDemand ? "재분석 요청" : "자동 AI 분석") + " (" + (customActive ? "사용자 모델" : "표준 모델") + ")",
          geminiCached: Boolean(json && json.cached),
          geminiOk: aiSuccess,
          latencyMs: aiLatency
        });
      }
      if (rev !== app.revision) return null;
      if (aiSuccess) {
        app.aiCache[cacheKey] = json.summary;
        renderAISummaryCard(ev, json.summary, false);
        return json.summary;
      } else {
        renderAISummaryCard(ev, null, false);
        if (forceOnDemand && root.B2BProtect) root.B2BProtect.showToast("AI 평가 응답 처리에 실패했습니다. 다시 시도해 주세요.");
        return null;
      }
    }).catch(function () {
      if (root.B2BTelemetry) {
        root.B2BTelemetry.logEvent("gemini_call", {
          regionName: ev.name,
          regionLink: ev.link,
          detail: "AI 평가 서버 오류",
          geminiCached: false,
          geminiOk: false,
          latencyMs: Date.now() - aiStartedMs
        });
      }
      if (rev !== app.revision) return null;
      renderAISummaryCard(ev, null, false);
      if (forceOnDemand && root.B2BProtect) root.B2BProtect.showToast("AI 평가 서버 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      return null;
    });
  }

  function renderSubregionDashboard(ev) {
    if (typeof bizDestroyAllCharts === "function") bizDestroyAllCharts();
    var m = ev.metrics;
    var r = ev.raw;
    var vis = app.state.display.visibleCards;
    var baseY = root.B2BConfig.DATA_BASE_YEAR;
    var pMonths = app.state.display.periodMonths;
    var hasCustomP = Boolean(app.state.display.customStartYm || app.state.display.customEndYm);

    var qnaBtn = function (k, icon) {
      return "<button type='button' class='subRegion_qna' onclick=\"B2BModal.openGuide('" + k + "', B2BApp)\" title='산출 내역 및 기준 보기'><i class='fa-solid " + (icon || "fa-circle-question") + "'></i></button>";
    };

    var dot = function (grade) {
      return "<span class='b2b-dot-inline' style='background:" + gradeColor(grade) + "'></span>";
    };

    var html = "";

    // 1. 상단 AI 분양성 종합 평가 카드 (고정)
    if (vis.aiSummary !== false) {
      html += "<div id='b2bAiSummarySlot'></div>";
    }

    // 2. 평단가부터 하단 카드 영역만 독립 스크롤
    html += "<div id='b2bDetailScrollArea'>";
    html += "<div id='subRegion_line2'>";
    if (vis.pyPrice !== false) {
      var p = ev.pyPrices;
      var fmtPy = function (v) { return v ? ("@" + Math.round(v).toLocaleString()) : "--"; };
      html += "<div class='subRegion_info'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>평단가 <small>(만원/평)</small></div>" + qnaBtn("py_price", "fa-circle-info") + "</div>" +
        "<div class='b2b-mini-grid cols-6'>" +
          "<div class='mh'>평균</div><div class='mh'>10평</div><div class='mh'>20평</div><div class='mh'>30평</div><div class='mh'>40평</div><div class='mh'>50평↑</div>" +
          "<div class='mv'><strong>" + fmtPy(p.avg) + "</strong></div><div class='mv'>" + fmtPy(p.py10) + "</div><div class='mv'>" + fmtPy(p.py20) + "</div><div class='mv'>" + fmtPy(p.py30) + "</div><div class='mv'>" + fmtPy(p.py40) + "</div><div class='mv'>" + fmtPy(p.py50) + "</div>" +
        "</div></div>";
    }

    if (vis.years !== false) {
      var yrs = Array.isArray(r["년차"]) ? r["년차"] : [0, 0, 0, 0, 0, 0, 0, 0];
      html += "<div class='subRegion_info'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>" + dot(m.years.grade) + " 주택노후 <small>(" + m.years.score.toFixed(1) + "점 / " + m.years.grade + ")</small></div>" + qnaBtn("years") + "</div>" +
        "<div class='b2b-mini-grid cols-7'>" +
          "<div class='mh'>평균</div><div class='mh'>0~5년</div><div class='mh'>6~10</div><div class='mh'>11~15</div><div class='mh'>16~20</div><div class='mh'>21~25</div><div class='mh'>26년↑</div>" +
          "<div class='mv'><strong>" + Math.round(yrs[0]) + "년</strong></div>" +
          "<div class='mv'>" + Math.round(yrs[1] || 0).toLocaleString() + "</div>" +
          "<div class='mv'>" + Math.round(yrs[2] || 0).toLocaleString() + "</div>" +
          "<div class='mv'>" + Math.round(yrs[3] || 0).toLocaleString() + "</div>" +
          "<div class='mv'>" + Math.round(yrs[4] || 0).toLocaleString() + "</div>" +
          "<div class='mv'>" + Math.round(yrs[5] || 0).toLocaleString() + "</div>" +
          "<div class='mv'>" + Math.round((yrs[6] || 0) + (yrs[7] || 0)).toLocaleString() + "</div>" +
        "</div></div>";
    }

    if (vis.regulation !== false) {
      var rg = ev.regulation;
      var rgCell = function (v, danger) {
        return v === "적용" ? ("<span class='b2b-reg-val " + (danger ? "danger" : "warn") + "'>● 적용</span>") : "<span class='txt-muted'>미적용</span>";
      };
      html += "<div class='subRegion_info'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>규제현황" + (ev.regPenaltyPct > 0 ? (" <small>(-" + ev.regPenaltyPct + "% 감점)</small>") : "") + "</div>" + qnaBtn("regulation") + "</div>" +
        "<div class='b2b-mini-grid cols-4'>" +
          "<div class='mh'>투기과열</div><div class='mh'>조정대상</div><div class='mh'>분상제</div><div class='mh'>토허제</div>" +
          "<div class='mv'>" + rgCell(rg[0], true) + "</div><div class='mv'>" + rgCell(rg[1], true) + "</div><div class='mv'>" + rgCell(rg[2], false) + "</div><div class='mv'>" + rgCell(rg[3], false) + "</div>" +
        "</div></div>";
    }
    html += "</div>"; // close #subRegion_line2

    // 4. 핵심 차트 카드 그리드
    html += "<div id='subRegion_line3'>";

    var spinnerOverlay = "<div class='b2b-card-spinner'><div class='spinner-border spinner-border-sm' role='status'></div></div>";

    // 인구/세대
    if (vis.pop !== false) {
      var pop0 = (r["인구정보"] && r["인구정보"][0]) || [0, 0, 0];
      html += "<div class='subRegion_info' data-card-metric='pop'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>" + dot(m.pop.grade) + " 인구/세대 <small>(" + m.pop.score.toFixed(1) + "점 / " + m.pop.grade + ")</small></div>" +
          "<div class='biz-card-legend'><span><i class='ldot' style='background:#162235'></i>인구</span><span><i class='ldot' style='background:#0F766E'></i>세대</span></div>" + qnaBtn("pop") + "</div>" +
        "<div class='b2b-kpi-strip cols-3'>" +
          "<div><span>총인구</span><strong>" + Math.round(pop0[0]).toLocaleString() + "명</strong></div>" +
          "<div><span>세대수</span><strong>" + Math.round(pop0[1]).toLocaleString() + "세대</strong></div>" +
          "<div><span>세대당 인구</span><strong>" + Number(pop0[2] || 0).toFixed(2) + "명</strong></div>" +
        "</div>" +
        "<div class='graph'>" + spinnerOverlay + "<canvas id='popChart'></canvas></div>" +
        "<div class='subRegion_pop_table2 biz-ts-summary'></div>" +
      "</div>";
    }

    // 매매/전세 가격
    if (vis.price !== false) {
      var sCur = ((r["매매가현황"] && r["매매가현황"][0]) || 0) / 100000;
      var rCur = ((r["전세가현황"] && r["전세가현황"][0]) || 0) / 100000;
      var rrCur = (r["전세가율"] && r["전세가율"][1]) || 0;
      html += "<div class='subRegion_info' data-card-metric='sales_rate'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>" + dot(m.sales_rate.grade) + " 매매/전세 <small>(" + m.sales_rate.score.toFixed(0) + "/" + m.rent_rate.score.toFixed(0) + "점)</small></div>" +
          "<div class='biz-card-legend'><span><i class='ldot' style='background:#162235'></i>매매</span><span><i class='ldot' style='background:#0F766E'></i>전세</span></div>" + qnaBtn("price") + "</div>" +
        "<div class='b2b-kpi-strip cols-4'>" +
          "<div><span>매매 평균</span><strong>" + sCur.toFixed(2) + "억</strong></div>" +
          "<div><span>전세 평균</span><strong>" + rCur.toFixed(2) + "억</strong></div>" +
          "<div><span>매매 흐름</span><strong>" + m.sales_rate.flow + "</strong></div>" +
          "<div><span>전세가율</span><strong>" + Number(rrCur).toFixed(1) + "%</strong></div>" +
        "</div>" +
        "<div class='graph'>" + spinnerOverlay + "<canvas id='salesChart'></canvas></div>" +
        "<div class='subRegion_price_table2 biz-ts-summary'></div>" +
      "</div>";
    }

    // PIR / K-HAI
    if (vis.pirbp !== false) {
      html += "<div class='subRegion_info' data-card-metric='PIRBP'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>" + dot(m.PIRBP.grade) + " PIR / K-HAI <small>(" + m.PIRBP.score.toFixed(1) + "점 / " + m.PIRBP.grade + ")</small></div>" +
          "<div class='biz-card-legend'><span><i class='ldot' style='background:#162235'></i>PIR</span><span><i class='ldot' style='background:#D97706'></i>K-HAI</span></div>" + qnaBtn("PIRBP") + "</div>" +
        "<div class='b2b-kpi-strip cols-2'>" +
          "<div><span>최근 PIR (매수연한)</span><strong>" + m.PIRBP.pirCurrent.toFixed(2) + "년</strong></div>" +
          "<div><span>최근 K-HAI (부담지수)</span><strong>" + m.PIRBP.bpCurrent.toFixed(1) + "%</strong></div>" +
        "</div>" +
        "<div class='graph'><canvas id='PIRBPChart'></canvas></div>" +
        "<div class='biz-ts-summary biz-ts-summary-2'>" +
          "<div class='biz-ts-head'>PIR 1년 대비</div><div class='biz-ts-head'>K-HAI 1년 대비</div>" +
          "<div class='biz-ts-cell'><div class='biz-ts-val " + (m.PIRBP.pirGap > 0 ? "biz-ts-risk" : "biz-ts-safe") + "'>" + (m.PIRBP.pirGap >= 0 ? "+" : "") + (m.PIRBP.pirGap || 0).toFixed(2) + "%</div><div class='biz-ts-sub'>전년 동기 대비</div></div>" +
          "<div class='biz-ts-cell'><div class='biz-ts-val " + (m.PIRBP.bpGap > 0 ? "biz-ts-risk" : "biz-ts-safe") + "'>" + (m.PIRBP.bpGap >= 0 ? "+" : "") + (m.PIRBP.bpGap || 0).toFixed(1) + "%p</div><div class='biz-ts-sub'>전년 동기 대비</div></div>" +
        "</div>" +
      "</div>";
    }

    // 거래량
    if (vis.deal !== false) {
      var rVolCur = (r["전월세거래량현황"] && r["전월세거래량현황"][1]) || 0;
      html += "<div class='subRegion_info' data-card-metric='deal'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>" + dot(m.deal.grade) + " 거래량 <small>(" + m.deal.score.toFixed(1) + "점 / " + m.deal.grade + ")</small></div>" +
          "<div class='biz-card-legend'><span><i class='ldot' style='background:#162235'></i>매매</span><span><i class='ldot' style='background:#94A3B8'></i>전월세</span></div>" + qnaBtn("deal") + "</div>" +
        "<div class='b2b-kpi-strip cols-3'>" +
          "<div><span>장기 평균</span><strong>" + Math.round(m.deal.avgDeal).toLocaleString() + "건</strong></div>" +
          "<div><span>당월 (매매/임대)</span><strong>" + Math.round(m.deal.curDeal).toLocaleString() + " / " + Math.round(rVolCur).toLocaleString() + "</strong></div>" +
          "<div><span>평균 대비</span><strong>" + m.deal.ratioPct.toFixed(1) + "%</strong></div>" +
        "</div>" +
        "<div class='graph'>" + spinnerOverlay + "<canvas id='dealChart'></canvas></div>" +
        "<div class='subRegion_deal_table2 biz-ts-summary'></div>" +
      "</div>";
    }

    // 공급물량 (동적 연도 + 향후 3년 적정대비 %)
    var evVol = Array.isArray(r["입주물량"]) ? r["입주물량"] : [0, 0, 0, 0, 0, 0, 0];
    var nwVol = Array.isArray(r["분양물량"]) ? r["분양물량"] : [0, 0, 0, 0, 0, 0, 0];
    if (vis.supply !== false) {
      var supCell = function (val) {
        var pct = m.enter_volume.proper > 0 ? Math.round((val / m.enter_volume.proper) * 100) : 0;
        return "<div class='biz-ts-cell'><div class='biz-ts-val" + (pct > 100 ? " biz-ts-risk" : "") + "'>" + Math.round(val).toLocaleString() + "세대</div><div class='biz-ts-sub'>적정 대비 " + pct + "%</div></div>";
      };
      var diffTxt = m.enter_volume.diff >= 0 ? (Math.round(m.enter_volume.diff).toLocaleString() + " 부족") : (Math.round(-m.enter_volume.diff).toLocaleString() + " 과다");
      html += "<div class='subRegion_info' data-card-metric='enter_volume'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>" + dot(m.enter_volume.grade) + " 공급물량 <small>(" + m.enter_volume.score.toFixed(1) + "점 / " + m.enter_volume.statusTxt + ")</small></div>" +
          "<div class='biz-card-legend'><span><i class='ldot' style='background:rgba(100,116,139,0.55)'></i>입주</span><span><i class='ldot' style='background:rgba(15,118,110,0.65)'></i>분양</span><span><i class='ldot' style='background:rgba(225,29,72,0.58)'></i>과다</span></div>" + qnaBtn("supply") + "</div>" +
        "<div class='b2b-kpi-strip cols-3'>" +
          "<div><span>적정(인구×" + app.state.thresholds.supplyProperRate + "%)</span><strong>" + Math.round(m.enter_volume.proper).toLocaleString() + "</strong></div>" +
          "<div><span>당해 공급</span><strong>" + Math.round(m.enter_volume.thisYearTotal).toLocaleString() + "</strong></div>" +
          "<div><span>적정 대비</span><strong>" + diffTxt + "</strong></div>" +
        "</div>" +
        "<div class='graph'><canvas id='supplyChart'></canvas></div>" +
        "<div class='biz-ts-summary biz-ts-summary-3'>" +
          "<div class='biz-ts-head'>" + (baseY + 1) + "년</div><div class='biz-ts-head'>" + (baseY + 2) + "년</div><div class='biz-ts-head'>" + (baseY + 3) + "년</div>" +
          supCell((evVol[4] || 0) + (nwVol[4] || 0)) + supCell((evVol[5] || 0) + (nwVol[5] || 0)) + supCell((evVol[6] || 0) + (nwVol[6] || 0)) +
        "</div>" +
      "</div>";
    }

    // 미분양
    if (vis.nonSales !== false) {
      html += "<div class='subRegion_info' data-card-metric='non_sales'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>" + dot(m.non_sales.grade) + " 미분양 <small>(" + m.non_sales.score.toFixed(1) + "점 / " + m.non_sales.grade + ")</small></div>" +
          "<div class='biz-card-legend'><span><i class='ldot' style='background:rgba(225,29,72,0.62)'></i>증가</span><span><i class='ldot' style='background:rgba(148,163,184,0.65)'></i>감소/유지</span></div>" + qnaBtn("non_sales") + "</div>" +
        "<div class='b2b-kpi-strip cols-2'>" +
          "<div><span>당월 미분양</span><strong>" + Math.round(m.non_sales.current).toLocaleString() + "세대</strong></div>" +
          "<div><span>위험 판정</span><strong>" + esc(m.non_sales.warning) + "</strong></div>" +
        "</div>" +
        "<div class='graph'>" + spinnerOverlay + "<canvas id='nonSalesChart'></canvas></div>" +
        "<div class='subRegion_non_sales_table2 biz-ts-summary'></div>" +
      "</div>";
    }

    // 전세가율
    if (vis.rentRatio !== false) {
      var rrArr = Array.isArray(r["전세가율"]) ? r["전세가율"] : [0, 0];
      html += "<div class='subRegion_info' data-card-metric='rent_ratio'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>전세가율 추이</div>" +
          "<div class='biz-card-legend'><span><i class='ldot' style='background:rgba(15,118,110,0.78)'></i>평균↑</span><span><i class='ldot' style='background:rgba(148,163,184,0.65)'></i>평균↓</span></div>" + qnaBtn("rent_ratio") + "</div>" +
        "<div class='b2b-kpi-strip cols-2'>" +
          "<div><span>10년 평균</span><strong>" + Number(rrArr[0] || 0).toFixed(1) + "%</strong></div>" +
          "<div><span>당월 전세가율</span><strong>" + Number(rrArr[1] || 0).toFixed(1) + "%</strong></div>" +
        "</div>" +
        "<div class='graph'>" + spinnerOverlay + "<canvas id='rentChart'></canvas></div>" +
        "<div class='subRegion_rent_table2 biz-ts-summary'></div>" +
      "</div>";
    }

    // 입지평가 TOP 7
    var gunguText = ($("#gungu option:selected").text() || "").trim();
    var hasRank = vis.aptRank !== false && ev.link.indexOf("_") !== -1 && !/전체$/.test(gunguText);
    if (hasRank) {
      html += "<div class='subRegion_info subRegion_rank' data-card-metric='aptrank'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>아파트 입지평가 TOP 7</div>" + qnaBtn("aptrank_list") + "</div>" +
        "<div class='aptRankList aptRankHeader'><div class='aptRankNameCol'>단지</div><div>주거</div><div>교통</div><div>인프라</div><div>교육</div><div>총점</div></div>" +
        "<div id='b2bRankBody'><div class='b2b-inline-spinner'><div class='spinner-border spinner-border-sm' role='status'></div></div></div>" +
      "</div>";
    }

    // KB 부동산 매매/전세 지수
    var regFullName = ($("#sido option:selected").text() + " " + gunguText).replace(" 전체", "").trim();
    var hasKb = vis.kbIndex !== false && typeof rateExist !== "undefined" && rateExist.indexOf(regFullName) !== -1;
    if (hasKb) {
      html += "<div class='subRegion_info subRegion_info2' data-card-metric='kb_index'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>KB부동산 매매/전세 지수</div>" +
          "<div class='biz-card-legend'><span><i class='ldot' style='background:#162235'></i>매매</span><span><i class='ldot' style='background:#0F766E'></i>전세</span></div>" + qnaBtn("sales_rent_index") + "</div>" +
        "<div id='bizRateStatus'></div><div class='graph'>" + spinnerOverlay + "<canvas id='priceRateChart'></canvas></div>" +
      "</div>";
    }

    // [월간 자동 고도화 1] 적정 분양가 가이드라인 & 법정동별 미분양 리스크
    var addon = (app.addonByLink && app.addonByLink[ev.link]) ? app.addonByLink[ev.link] : null;
    if (addon && addon.gliFs) {
      var g = addon.gliFs;
      var cc = addon.cityClass;
      var gapSign = g.gapPct > 0 ? "+" : "";
      var gapCls = g.gapPct > 5 ? "biz-ts-risk" : (g.gapPct < -5 ? "biz-ts-safe" : "");
      var riskCls = g.unsoldRiskProb >= 60 ? "biz-ts-risk" : (g.unsoldRiskProb <= 35 ? "biz-ts-safe" : "");
      var dongRowsHtml = (g.topDongs || []).map(function (d) {
        var dGapCls = d.gapPct > 5 ? "txt-risk" : (d.gapPct < -5 ? "txt-safe" : "");
        var dRiskCls = d.riskProb >= 60 ? "txt-risk" : (d.riskProb <= 35 ? "txt-safe" : "");
        return "<tr>" +
          "<td class='b2b-addon-dong'>" + esc(d.dong) + "</td>" +
          "<td>" + d.avgGli.toFixed(1) + "</td>" +
          "<td>@" + d.currentPy.toLocaleString() + "</td>" +
          "<td><strong>@" + d.guidelinePy.toLocaleString() + "</strong></td>" +
          "<td class='" + dGapCls + "'>" + (d.gapPct > 0 ? "+" : "") + d.gapPct.toFixed(1) + "%</td>" +
          "<td class='" + dRiskCls + "'>" + d.riskProb.toFixed(0) + "%</td>" +
        "</tr>";
      }).join("");
      html += "<div class='subRegion_info' data-card-metric='gli_fs'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>적정 분양가 가이드라인 & 동별 리스크</div>" +
          "<div class='biz-card-legend'><span>" + (cc ? esc("평균 " + cc.avgTier + "급지") : ("분석 " + g.complexCount + "개 단지")) + "</span></div>" + qnaBtn("gli_fs") + "</div>" +
        "<div class='b2b-kpi-strip cols-3'>" +
          "<div><span>적정 분양 가이드라인</span><strong>@" + g.fairGuideline.toLocaleString() + "만</strong></div>" +
          "<div><span>예상 미분양 리스크</span><strong class='" + riskCls + "'>" + g.unsoldRiskProb.toFixed(1) + "%</strong></div>" +
          "<div><span>가치 대비 괴리도</span><strong class='" + gapCls + "'>" + gapSign + g.gapPct.toFixed(1) + "%</strong></div>" +
        "</div>" +
        (cc ? "<div class='b2b-addon-subbadge'><strong>급지 포지션:</strong> " + esc(cc.tierLabel) + " (상위 3급지 비중 " + cc.topTierRatio.toFixed(0) + "%)</div>" : "") +
        "<table class='b2b-addon-table'><thead><tr><th>법정동</th><th>입지점수</th><th>현재평단가</th><th>적정가이드</th><th>괴리도</th><th>리스크</th></tr></thead><tbody>" +
          (dongRowsHtml || "<tr><td colspan='6' style='text-align:center;color:#94A3B8;padding:12px;'>동별 상세 데이터 없음</td></tr>") +
        "</tbody></table>" +
      "</div>";
    }

    // [월간 자동 고도화 2] 광역 생활권 공급 전이 & 경쟁 분양예정 단지
    if (addon && (addon.spillover || addon.expectedSupply)) {
      var sp = addon.spillover;
      var ex = addon.expectedSupply;
      var spCls = sp && sp.combinedSupplyPct > 120 ? "biz-ts-risk" : (sp && sp.combinedSupplyPct < 80 ? "biz-ts-safe" : "");
      var nbHtml = (sp && sp.topNeighbors && sp.topNeighbors.length)
        ? sp.topNeighbors.map(function (n) {
            return "<span class='b2b-nb-pill'>" + esc(n.name.replace(/^[^\s]+\s+/, "")) + " (" + n.distKm + "km / " + n.supply1y.toLocaleString() + "세대)</span>";
          }).join("")
        : "<span class='b2b-nb-pill'>인접 12km 내 주요 공급 없음</span>";
      var exRowsHtml = (ex && ex.list && ex.list.length)
        ? ex.list.slice(0, 5).map(function (c) {
            return "<tr>" +
              "<td class='b2b-addon-dong'>" + esc(c.name) + "</td>" +
              "<td>" + esc(c.dong || "-") + "</td>" +
              "<td><strong>" + (c.households ? c.households.toLocaleString() + "세대" : "-") + "</strong></td>" +
              "<td>" + esc(c.moveIn || "예정") + "</td>" +
            "</tr>";
          }).join("")
        : "<tr><td colspan='4' style='text-align:center;color:#94A3B8;padding:12px;'>등록된 경쟁 분양예정 단지 없음</td></tr>";

      html += "<div class='subRegion_info' data-card-metric='spillover_expected'>" +
        "<div class='subRegion_title'><div class='subRegion_name'>광역 공급 전이 & 경쟁 분양예정 단지</div>" +
          "<div class='biz-card-legend'><span>반경 12km 생활권</span></div>" + qnaBtn("spillover_expected") + "</div>" +
        "<div class='b2b-kpi-strip cols-3'>" +
          "<div><span>생활권 합산 공급</span><strong class='" + spCls + "'>" + (sp ? sp.combinedSupplyPct.toFixed(1) + "%" : "-") + "</strong></div>" +
          "<div><span>자체 대비 전이</span><strong>" + (sp ? ((sp.deltaPct >= 0 ? "+" : "") + sp.deltaPct.toFixed(1) + "%p") : "-") + "</strong></div>" +
          "<div><span>분양예정 단지</span><strong>" + (ex ? (ex.count + "개 / " + ex.totalHouseholds.toLocaleString() + "세대") : "0개") + "</strong></div>" +
        "</div>" +
        "<div class='b2b-nb-wrap'>" + nbHtml + "</div>" +
        "<table class='b2b-addon-table'><thead><tr><th>분양예정 단지명</th><th>법정동</th><th>세대수</th><th>입주예정</th></tr></thead><tbody>" +
          exRowsHtml +
        "</tbody></table>" +
      "</div>";
    }

    html += "</div></div>"; // close #subRegion_line3 and #b2bDetailScrollArea

    // 하단 시계열 플로팅 바 (스크롤 영역 바깥)
    var periodBtns = [
      { v: 12, t: "1년" }, { v: 36, t: "3년" }, { v: 60, t: "5년" },
      { v: 84, t: "7년" }, { v: 120, t: "10년" }, { v: 0, t: "전체(최대)" }
    ].map(function (pb) {
      var act = (!hasCustomP && pMonths === pb.v) ? " active" : "";
      return "<button type='button' class='biz-period-btn" + act + "' onclick='B2BApp.setPeriod(" + pb.v + ")'>" + pb.t + "</button>";
    }).join("");

    html += "<div id='bizPeriodBar' class='biz-period-bar'>" +
      "<span class='biz-period-label'>시계열 기간</span>" +
      "<div class='biz-period-buttons'>" + periodBtns +
        "<button type='button' class='biz-period-btn" + (hasCustomP ? " active" : "") + "' onclick='B2BControls.open(\"view\")'>직접설정</button>" +
      "</div>" +
      "<span id='bizPeriodStatus' class='biz-period-status'></span>" +
    "</div>";

    document.getElementById("dataList").innerHTML = html;

    // 차트 렌더링
    var rev = app.revision;
    if (vis.pirbp !== false && document.getElementById("PIRBPChart")) {
      root.B2BCharts.drawPIRBPChart(m.PIRBP.quarters, m.PIRBP.pirs, m.PIRBP.bps, "PIRBPChart");
    }
    if (vis.supply !== false && document.getElementById("supplyChart") && typeof drawSupplyChart === "function") {
      var supLabels = [""];
      for (var yOff = -3; yOff <= 3; yOff++) supLabels.push(String(baseY + yOff).slice(2) + "년");
      supLabels.push("");
      var sArr = [null].concat(evVol.slice(0, 7)).concat([null]);
      var snArr = [null].concat(nwVol.slice(0, 7)).concat([null]);
      var pLine = Array(9).fill(m.enter_volume.proper);
      var sMax = (Math.max.apply(null, evVol) + Math.max.apply(null, nwVol)) * 1.15;
      drawSupplyChart(supLabels, sArr, snArr, "supplyChart", pLine, sMax);
    }

    // R2 시계열 로드 & 적용
    var rrAvg = (r["전세가율"] && Number(r["전세가율"][0])) || 60;
    root.B2BCharts.loadTimeseries(ev.link, {
      dealAvg: m.deal.avgDeal,
      rentRateAvg: rrAvg,
      isCurrent: function () { return rev === app.revision; },
      fallbackRender: function () {}
    }, pMonths, app.state.display.customStartYm, app.state.display.customEndYm);

    // KB 지수 로드
    if (hasKb) {
      var kbUrl = "../" + root.B2BConfig.CURRENT_MONTH + "/Price_Rate/" + encodeURIComponent(regFullName) + ".json";
      root.B2BCharts.loadKbIndex(kbUrl, function () { return rev === app.revision; }, pMonths, app.state.display.customStartYm, app.state.display.customEndYm);
    }

    // TOP 7 로드
    if (hasRank) {
      var rankReg = ev.link;
      if (rankReg.substr(0, 2) === "42") rankReg = rankReg.replace("42", "51");
      else if (rankReg.substr(0, 2) === "45") rankReg = rankReg.replace("45", "52");
      fetch("../" + root.B2BConfig.CURRENT_MONTH + "/" + rankReg + ".json")
        .then(function (res) { if (!res.ok) throw new Error("404"); return res.json(); })
        .then(function (json) {
          if (rev !== app.revision) return;
          var body = document.getElementById("b2bRankBody");
          if (!body || !json || !Array.isArray(json.data)) return;
          body.innerHTML = json.data.slice(0, 7).map(function (it) {
            return "<div class='aptRankList' onclick=\"window.open('" + esc(it.sURL) + "')\">" +
              "<div class='aptRankNameCol'>" + esc(it["아파트명"]) + "</div>" +
              "<div>" + (Number.isFinite(it["주거총점"]) ? it["주거총점"].toFixed(1) : "--") + "</div>" +
              "<div>" + (Number.isFinite(it["교통총점"]) ? it["교통총점"].toFixed(1) : "--") + "</div>" +
              "<div>" + (Number.isFinite(it["인프라총점"]) ? it["인프라총점"].toFixed(1) : "--") + "</div>" +
              "<div>" + (Number.isFinite(it["학군총점"]) ? it["학군총점"].toFixed(1) : "--") + "</div>" +
              "<div><strong>" + (Number.isFinite(it["가치 총점"]) ? it["가치 총점"].toFixed(1) : "--") + "</strong></div>" +
            "</div>";
          }).join("");
        }).catch(function () {
          var box = document.querySelector(".subRegion_rank");
          if (box) box.style.display = "none";
        });
    }

    // 상단 종합 평가 카드 렌더링 (자동 AI 호출 안 함 — 동일 설정 메모리 캐시가 있으면 표시, 없으면 안내 문구 표시)
    if (vis.aiSummary !== false) {
      var thNow = app.state.thresholds;
      var sigNow = JSON.stringify({
        preset: app.state.activePresetId,
        regulationPenalties: app.state.regulation,
        gradeCutoffs: { 매우좋음: thNow.cutVeryGood, 좋음: thNow.cutGood, 보통: thNow.cutNormal, 나쁨: thNow.cutBad },
        supplyConfig: { properRatePct: thNow.supplyProperRate, horizon: thNow.supplyHorizon, includeNewSupply: thNow.includeNewSupply },
        pricePeriod: thNow.pricePeriod,
        popRatePeriod: thNow.popRatePeriod,
        yearsBase: thNow.yearsBase,
        disabledMetrics: Object.keys(app.state.enabled).filter(function (k) { return !app.state.enabled[k]; })
      }) + "|" + JSON.stringify(app.state.weights);
      var cachedKey = ev.link + "|" + ev.totalScore.toFixed(2) + "|" + sigNow;
      renderAISummaryCard(ev, app.aiCache[cachedKey] || null, false);
    }
  }

  function syncScreenerButton() {
    var btn = document.getElementById("b2bScreenerToggleBtn");
    if (!btn) return;
    btn.classList.add("outline");
    btn.classList.remove("screener-on");
    btn.innerHTML = "<i class='fa-solid fa-magnifying-glass-chart'></i> 분양 유망 후보지";
  }

  function renderAll() {
    syncScreenerButton();
    syncBackButton();
    renderActiveChips();
    renderMap();
    var contentBox = document.getElementById("contentBox");
    var isTableView = app.screenerMode || app.selectedRegion === "Korea";
    if (contentBox) {
      contentBox.classList.toggle("is-table-view", isTableView);
      contentBox.classList.toggle("has-floating-period", !isTableView);
    }
    if (isTableView) {
      renderKoreaOrScreenerView();
    } else {
      var ev = app.evaluatedByLink[app.selectedSubRegion];
      if (ev) renderSubregionDashboard(ev);
      else renderKoreaOrScreenerView();
    }
    if (root.B2BControls) root.B2BControls.refresh();
  }

  function loadInterestRates() {
    var base = (typeof R2_DATA_BASE_URL !== "undefined") ? R2_DATA_BASE_URL : "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev";
    fetch(base + "/BOK_standatd_interest.json").then(function (r) { return r.json(); }).then(function (j) {
      var vals = j && j.DATA_VALUE ? Object.values(j.DATA_VALUE) : [];
      var last = vals[vals.length - 1];
      var el = document.getElementById("interest_ko");
      if (el && Number.isFinite(Number(last))) el.textContent = Number(last).toFixed(2) + "%";
    }).catch(function () {});

    fetch(base + "/FED_standatd_interest.json").then(function (r) { return r.json(); }).then(function (j) {
      var vals = j && j.INTEREST ? Object.values(j.INTEREST) : [];
      var last = vals[vals.length - 1];
      var el = document.getElementById("interest_us");
      if (el && Number.isFinite(Number(last))) el.textContent = Number(last).toFixed(2) + "%";
    }).catch(function () {});
  }

  function applyBrandShell(brand) {
    document.title = brand.pageTitle || "부동산 시장현황 분석";
    var titleSlot = document.getElementById("b2bHeaderTitle");
    if (titleSlot) titleSlot.innerHTML = brand.headerLogoHtml || esc(brand.serviceTitle);
    var refSlot = document.getElementById("b2bHeaderRef");
    if (refSlot) {
      refSlot.innerHTML = "<div class='ref-main'>" + esc(brand.contactTeam) + "</div><div class='ref-sub'>" + esc(brand.contactDetail) + "</div>";
    }
    var updSlot = document.getElementById("update_info");
    if (updSlot) {
      updSlot.innerHTML = "업데이트: " + root.B2BConfig.UPDATE_DATE + " <span>(" + root.B2BConfig.DATA_BASE_LABEL + ")</span>";
    }
    var footSlot = document.getElementById("b2bFooterBrand");
    if (footSlot) footSlot.innerHTML = brand.footerHtml || "";
  }

  // Public API
  app.init = function (brandConfig) {
    app.brand = brandConfig;
    initState();
    applyBrandShell(brandConfig);

    // 이메일 + 접속코드 인증 게이트 통과 후 앱 로드
    root.B2BAuth.ensureAuthenticated(brandConfig, function (session) {
      if (root.B2BProtect) root.B2BProtect.init(session.email);
      var shareBtn = document.getElementById("b2bShareBtn");
      if (shareBtn) {
        var canShare = root.B2BProtect && typeof root.B2BProtect.isExempt === "function" && root.B2BProtect.isExempt(session.email);
        shareBtn.style.display = canShare ? "inline-flex" : "none";
      }
      if (root.B2BControls) root.B2BControls.init(app);

      // 공유 링크 파라미터(__SHARED_FEASIBILITY__ 또는 ?region=...) 반영
      var sharedRegion = null;
      try {
        if (root.__SHARED_FEASIBILITY__ && root.__SHARED_FEASIBILITY__.region) {
          sharedRegion = root.__SHARED_FEASIBILITY__.region;
        } else {
          var qRegion = new URLSearchParams(window.location.search).get("region");
          if (qRegion) sharedRegion = qRegion;
        }
      } catch (e) {}
      if (sharedRegion) {
        var sParts = String(sharedRegion).split("_");
        if (sParts.length > 1) {
          app.selectedRegion = sParts[1];
          app.selectedSubRegion = sharedRegion;
        } else {
          app.selectedRegion = sharedRegion;
        }
      }

      populateSidoSelect();
      populateGunguSelect(app.selectedSubRegion);
      loadInterestRates();

      // 모바일 스크롤 시 1줄 총평 미니 바 + 맨 위로 플로팅 버튼 토글
      if (!root.__b2bMiniScrollBound) {
        root.__b2bMiniScrollBound = true;
        var handleMobileScroll = function () {
          var scrollY = Math.max(
            window.pageYOffset || 0,
            document.documentElement ? (document.documentElement.scrollTop || 0) : 0,
            document.body ? (document.body.scrollTop || 0) : 0
          );
          var topBtn = document.getElementById("b2bScrollTopBtn");
          if (topBtn) {
            if (scrollY > 150) topBtn.classList.add("is-visible");
            else topBtn.classList.remove("is-visible");
          }
          var bar = document.getElementById("b2bMiniSummaryBar");
          if (!bar || !bar.innerHTML) return;
          var sumEl = document.getElementById("b2bAiSummarySlot");
          if (!sumEl) { bar.classList.remove("is-visible"); return; }
          var rect = sumEl.getBoundingClientRect();
          if (rect.bottom < 140) bar.classList.add("is-visible");
          else bar.classList.remove("is-visible");
        };
        window.addEventListener("scroll", handleMobileScroll, { passive: true });
        document.addEventListener("scroll", handleMobileScroll, { passive: true, capture: true });
      }

      if (typeof countUp === "function" && brandConfig.pageName) {
        try { countUp(brandConfig.pageName); } catch (e) {}
      }

      // b2b_manifest.json 자동 포인터 로드 → 최신 월간 BIZ JSON + B2B_Addon JSON 병렬 로드
      var manifestUrl = root.B2BConfig.MANIFEST_URL || "../biz/b2b_manifest.json";
      fetch(manifestUrl + "?t=" + Date.now()).then(function (r) {
        return r.ok ? r.json() : null;
      }).catch(function () { return null; }).then(function (manifest) {
        var bizUrl = brandConfig.dataUrl || root.B2BConfig.DATA_URL;
        var addonUrl = root.B2BConfig.ADDON_URL;
        if (manifest && manifest.bizJson) {
          bizUrl = "../biz/" + manifest.bizJson;
          if (manifest.addonJson) addonUrl = "../biz/" + manifest.addonJson;
          if (manifest.updateDate) root.B2BConfig.UPDATE_DATE = manifest.updateDate;
          if (manifest.dataBaseLabel) root.B2BConfig.DATA_BASE_LABEL = manifest.dataBaseLabel;
          var updSlot = document.getElementById("update_info");
          if (updSlot) {
            updSlot.innerHTML = "업데이트: " + root.B2BConfig.UPDATE_DATE + " <span>(" + root.B2BConfig.DATA_BASE_LABEL + ")</span>";
          }
        }
        return Promise.all([
          fetch(bizUrl).then(function (res) { if (!res.ok) throw new Error("HTTP " + res.status); return res.json(); }),
          addonUrl ? fetch(addonUrl).then(function (res) { return res.ok ? res.json() : null; }).catch(function () { return null; }) : Promise.resolve(null)
        ]);
      }).then(function (pair) {
        var json = pair[0];
        var addonJson = pair[1];
        app.rawData = Array.isArray(json.data) ? json.data : [];
        app.addonByLink = (addonJson && addonJson.regions) ? addonJson.regions : {};
        app.macroAddon = (addonJson && addonJson.meta && addonJson.meta.macro) ? addonJson.meta.macro : null;
        computeBaseline();
        recomputeAll();
        var loader = document.getElementById("b2bLoading");
        if (loader) loader.style.display = "none";
        renderAll();
      }).catch(function (err) {
        var list = document.getElementById("dataList");
        if (list) list.innerHTML = "<div class='b2b-empty-row'>데이터를 불러오지 못했습니다. (" + esc(err.message) + ")</div>";
      });
    });
  };

  app.onStateChanged = function (kind) {
    if (kind === "weights" || kind === "logic") {
      recomputeAll();
      renderAll();
    } else if (kind === "filters" || kind === "heatmap" || kind === "cards") {
      renderAll();
    } else if (kind === "period") {
      try { localStorage.setItem("bizSelectedPeriod", String(app.state.display.periodMonths)); } catch (e) {}
      var ev = app.getCurrentEvaluated();
      if (ev && !ev.isSidoSummary) {
        // 버튼 active 동기화
        var bar = document.getElementById("bizPeriodBar");
        if (bar) {
          var hasC = Boolean(app.state.display.customStartYm || app.state.display.customEndYm);
          bar.querySelectorAll(".biz-period-btn").forEach(function (b) {
            var onclickStr = b.getAttribute("onclick") || "";
            if (onclickStr.indexOf("setPeriod(" + app.state.display.periodMonths + ")") !== -1 && !hasC) b.classList.add("active");
            else if (onclickStr.indexOf("open(\"view\")") !== -1 && hasC) b.classList.add("active");
            else b.classList.remove("active");
          });
        }
        root.B2BCharts.applyPeriod(app.state.display.periodMonths, app.state.display.customStartYm, app.state.display.customEndYm);
      }
    }
  };

  app.sidoChange = function () {
    app.screenerMode = false;
    app.selectedRegion = document.getElementById("sido").value;
    populateGunguSelect();
    app.revision++;
    renderAll();
    scrollPageToTop();
  };

  app.gunguChange = function () {
    app.screenerMode = false;
    app.selectedRegion = document.getElementById("sido").value;
    app.selectedSubRegion = document.getElementById("gungu").value;
    app.revision++;
    renderAll();
    scrollPageToTop();
  };

  app.changeRegion = changeRegion;
  app.goBack = goBackRegion;
  app.setPeriod = function (months) {
    app.state.display.periodMonths = Number(months);
    app.state.display.customStartYm = "";
    app.state.display.customEndYm = "";
    app.onStateChanged("period");
    if (root.B2BControls) root.B2BControls.refresh();
  };
  app.setPalette = function (pal) {
    app.state.display.palette = pal;
    if (typeof bizSetPalette === "function") bizSetPalette(pal);
    renderAll();
  };
  app.sortTable = function (key) {
    if (app.koreaSort.key === key) app.koreaSort.dir = app.koreaSort.dir === "desc" ? "asc" : "desc";
    else { app.koreaSort.key = key; app.koreaSort.dir = "desc"; }
    renderKoreaOrScreenerView();
  };
  app.screenerSort = { key: "score", dir: "desc" };
  app.sortScreenerModal = function (key) {
    if (app.screenerSort.key === key) app.screenerSort.dir = app.screenerSort.dir === "desc" ? "asc" : "desc";
    else { app.screenerSort.key = key; app.screenerSort.dir = "desc"; }
    app.openScreenerModal(true);
  };
  app.selectFromScreenerModal = function (link) {
    var modalEl = document.getElementById("b2bDetailModal");
    if (modalEl && typeof bootstrap !== "undefined") {
      var inst = bootstrap.Modal.getInstance(modalEl);
      if (inst) inst.hide();
    }
    changeRegion(link);
  };
  app.openScreenerModal = function (keepOpen) {
    var modalEl = document.getElementById("b2bDetailModal");
    var titleEl = document.getElementById("b2bModalTitle");
    var bodyEl = document.getElementById("b2bModalBody");
    if (!modalEl || !titleEl || !bodyEl) return;

    var dlg = modalEl.querySelector(".modal-dialog");
    if (dlg) {
      dlg.classList.remove("modal-lg");
      dlg.classList.add("modal-xl");
    }
    if (!modalEl.__b2bScreenerResetBound) {
      modalEl.__b2bScreenerResetBound = true;
      modalEl.addEventListener("hidden.bs.modal", function () {
        var d = modalEl.querySelector(".modal-dialog");
        if (d) { d.classList.remove("modal-xl"); d.classList.add("modal-lg"); }
      });
    }

    var rows = app.evaluatedList.filter(function (ev) {
      return !ev.isSidoSummary && ev.hasBaseData && (!app.state.filters.enabled || root.B2BEngine.passesFilter(ev, app.state.filters));
    });

    var th = app.state.thresholds;
    var flt = app.state.filters;
    var popLabelMap = { "1y": "인구1년", "3y": "인구3년", "5y": "인구5년" };
    var pyLabelMap = { avg: "평균평단가", py20: "20평단가", py30: "30평단가", py40: "40평단가" };
    var priceLabelMap = { "3m": "매매3M", "6m": "매매6M", "1y": "매매1Y" };
    var horizonLabelMap = { "1y": "당해", "2y": "2년", "3y": "3년" };
    var pyKey = flt.pyPriceType || "avg";

    var sortKey = app.screenerSort.key;
    var dirMul = app.screenerSort.dir === "asc" ? 1 : -1;
    var getVal = function (e, k) {
      if (k === "score") return e.totalScore;
      if (k === "pop") return e.metrics.pop.rawValue;
      if (k === "poprate") return e.metrics.pop.rateSelected;
      if (k === "years") return e.metrics.years.rawValue;
      if (k === "py") return e.pyPrices[pyKey] || 0;
      if (k === "sales") return e.metrics.sales_rate.ratePeriod;
      if (k === "deal") return e.metrics.deal.ratioPct;
      if (k === "supply") return e.metrics.enter_volume.supplyPct;
      if (k === "nonsales") return e.metrics.non_sales.current;
      if (k === "pir") return e.metrics.PIRBP.pirCurrent;
      return e.totalScore;
    };
    rows.sort(function (a, b) { return (getVal(a, sortKey) - getVal(b, sortKey)) * dirMul; });
    app._lastScreenerRows = rows.slice();

    var cols = [
      { k: "name", t: "지역명" },
      { k: "score", t: "분양성 총점" },
      { k: "pop", t: "총인구" },
      { k: "poprate", t: popLabelMap[th.popRatePeriod] || "인구3년" },
      { k: "years", t: "노후연차" },
      { k: "py", t: pyLabelMap[pyKey] || "평균평단가" },
      { k: "sales", t: priceLabelMap[th.pricePeriod] || "매매3M" },
      { k: "deal", t: "거래량비" },
      { k: "supply", t: "공급(" + (horizonLabelMap[th.supplyHorizon] || "당해") + "/" + th.supplyProperRate + "%)" },
      { k: "nonsales", t: "미분양" },
      { k: "pir", t: "PIR/K-HAI" }
    ];

    var sortPills = [
      { key: "score", label: "총점순" },
      { key: "pop", label: "인구순" },
      { key: "years", label: "노후도순" },
      { key: "py", label: "평단가순" },
      { key: "supply", label: "공급순" },
      { key: "nonsales", label: "미분양순" },
      { key: "pir", label: "PIR순" }
    ].map(function (s) {
      var active = sortKey === s.key;
      var dirTxt = active ? (app.screenerSort.dir === "desc" ? " ↓" : " ↑") : "";
      return "<button type='button' class='b2b-m-sort-pill" + (active ? " active" : "") + "' onclick=\"B2BApp.sortScreenerModal('" + s.key + "')\">" + s.label + dirTxt + "</button>";
    }).join("");

    var thHtml = cols.map(function (c) {
      var cls = c.k === "name" ? "" : "b2b-th-sort" + (sortKey === c.k ? (" sort-" + app.screenerSort.dir) : "");
      var click = c.k === "name" ? "" : " onclick=\"B2BApp.sortScreenerModal('" + c.k + "')\"";
      return "<th class='" + cls + "'" + click + ">" + c.t + "</th>";
    }).join("");

    var bodyHtml = rows.length ? rows.map(function (ev) {
      var m = ev.metrics;
      var dot = "<span class='b2b-dot-inline' style='background:" + gradeColor(ev.grade) + "'></span>";
      var popRateVal = m.pop.rateSelected;
      var popRateStr = (popRateVal >= 0 ? "<span class='txt-up'>+" : "<span class='txt-down'>") + popRateVal.toFixed(1) + "%</span>";
      var salesStr = (m.sales_rate.ratePeriod >= 0 ? "<span class='txt-up'>+" : "<span class='txt-down'>") + m.sales_rate.ratePeriod.toFixed(2) + "%</span>";
      var supCls = m.enter_volume.supplyPct > 120 ? "txt-risk" : (m.enter_volume.supplyPct < 80 ? "txt-safe" : "");
      var pyVal = ev.pyPrices[pyKey];
      var pyStr = pyVal ? ("@" + Math.round(pyVal).toLocaleString()) : "--";
      return (
        "<tr class='b2b-row-click' onclick=\"B2BApp.selectFromScreenerModal('" + esc(ev.link) + "')\">" +
          "<td class='b2b-td-name'>" + dot + " " + esc(ev.name) + "</td>" +
          "<td><strong>" + ev.totalScore.toFixed(1) + "</strong> <span class='b2b-mini-grade' style='color:" + gradeTextColor(ev.grade) + "'>" + ev.grade + "</span></td>" +
          "<td>" + (m.pop.rawValue / 10000).toFixed(1) + "만</td>" +
          "<td>" + popRateStr + "</td>" +
          "<td>" + m.years.rawValue.toFixed(1) + "년</td>" +
          "<td>" + pyStr + "</td>" +
          "<td>" + salesStr + "</td>" +
          "<td>" + m.deal.ratioPct.toFixed(0) + "%</td>" +
          "<td class='" + supCls + "'>" + m.enter_volume.supplyPct.toFixed(0) + "%</td>" +
          "<td>" + Math.round(m.non_sales.current).toLocaleString() + "</td>" +
          "<td>" + m.PIRBP.pirCurrent.toFixed(1) + " / " + m.PIRBP.bpCurrent.toFixed(0) + "%</td>" +
        "</tr>"
      );
    }).join("") : "<tr><td colspan='11' style='text-align:center;padding:28px;color:#64748B;'>현재 필터 조건에 해당하는 지역이 없습니다.</td></tr>";

    var modelLabel = getActiveModelInfo().label;
    titleEl.textContent = "분양 유망 후보지 (" + rows.length + "개 시군구)";
    bodyEl.innerHTML =
      "<div style='display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;'>" +
        "<div style='font-size:0.8rem;color:#475569;font-weight:600;'>적용 기준: <strong style='color:#0F172A;'>" + esc(modelLabel) + "</strong>" + (app.state.filters.enabled ? " / 필터 적용중" : "") + "</div>" +
        "<div style='display:flex;gap:6px;'>" +
          "<button type='button' class='b2b-mini-btn' onclick=\"B2BApp.exportFilteredCSV('screener')\"><i class='fa-solid fa-file-csv'></i> CSV 저장</button>" +
          "<button type='button' class='b2b-mini-btn primary' onclick='bootstrap.Modal.getInstance(document.getElementById(\"b2bDetailModal\")).hide(); B2BControls.open(\"filter\");'><i class='fa-solid fa-filter'></i> 필터 설정</button>" +
        "</div>" +
      "</div>" +
      "<div class='b2b-mobile-sort-bar' style='display:flex;margin-bottom:8px;'>" + sortPills + "</div>" +
      "<div class='b2b-table-wrap' style='display:block;max-height:64vh;overflow:auto;'><table class='b2b-korea-table'><thead><tr>" + thHtml + "</tr></thead><tbody>" + bodyHtml + "</tbody></table></div>";

    if (root.B2BModal && typeof root.B2BModal.bindDetailGuards === "function") {
      root.B2BModal.bindDetailGuards(modalEl);
    }
    if (!keepOpen && typeof bootstrap !== "undefined") {
      bootstrap.Modal.getOrCreateInstance(modalEl, { focus: false }).show();
    }
  };
  app.openScreenerView = function () {
    app.openScreenerModal(false);
  };
  app.toggleScreenerView = function () {
    app.openScreenerModal(false);
  };
  app.getCurrentEvaluated = function () {
    return app.selectedRegion === "Korea" ? null : app.evaluatedByLink[app.selectedSubRegion];
  };
  app.getCurrentBaselineEvaluated = function () {
    return app.selectedRegion === "Korea" ? null : app.baselineByLink[app.selectedSubRegion];
  };
  app.getCurrentRegionTitle = function () {
    if (app.screenerMode) return "분양_유망_후보지";
    if (app.selectedRegion === "Korea") return "전국_분양성_현황";
    var ev = app.getCurrentEvaluated();
    return ev ? ev.name : "분양성_분석";
  };
  app.getTotalSubregionCount = function () {
    return app.evaluatedList.filter(function (e) { return !e.isSidoSummary && e.hasBaseData; }).length;
  };
  app.getFilteredSubregionCount = function () {
    return app.evaluatedList.filter(function (e) { return !e.isSidoSummary && e.hasBaseData && root.B2BEngine.passesFilter(e, app.state.filters); }).length;
  };
  app.pinCurrentRegion = function () {
    var ev = app.getCurrentEvaluated();
    if (!ev || ev.isSidoSummary) return;
    if (app.pinnedLinks.indexOf(ev.link) === -1 && app.pinnedLinks.length < 3) {
      app.pinnedLinks.push(ev.link);
    }
    renderActiveChips();
    renderAISummaryCard(ev, app.aiCache[ev.link + "|" + ev.totalScore.toFixed(2) + "|" + (isCustomModelActive() ? "C" : "S")] || null, false);
  };
  app.togglePinCurrent = function () {
    var ev = app.getCurrentEvaluated();
    if (!ev || ev.isSidoSummary) return;
    var idx = app.pinnedLinks.indexOf(ev.link);
    if (idx >= 0) app.pinnedLinks.splice(idx, 1);
    else if (app.pinnedLinks.length < 3) app.pinnedLinks.push(ev.link);
    else alert("비교함에는 최대 3개 지역까지 담을 수 있습니다.");
    renderActiveChips();
    renderAISummaryCard(ev, app.aiCache[ev.link + "|" + ev.totalScore.toFixed(2) + "|" + (isCustomModelActive() ? "C" : "S")] || null, false);
  };
  app.unpinRegion = function (link) {
    app.pinnedLinks = app.pinnedLinks.filter(function (l) { return l !== link; });
    renderActiveChips();
  };
  app.openCompareModal = function () {
    if (root.B2BModal) root.B2BModal.openCompare(app);
  };
  app.exportFilteredCSV = function (source) {
    var list;
    if (source === "screener" && Array.isArray(app._lastScreenerRows) && app._lastScreenerRows.length > 0) {
      list = app._lastScreenerRows.slice();
    } else if ((app.selectedRegion === "Korea" || app.screenerMode) && Array.isArray(app._lastKoreaRows) && app._lastKoreaRows.length > 0) {
      list = app._lastKoreaRows.slice();
    } else {
      list = app.evaluatedList.filter(function (e) {
        return !e.isSidoSummary && e.hasBaseData && (!app.state.filters.enabled || root.B2BEngine.passesFilter(e, app.state.filters));
      });
      var pyKey = (app.state.filters && app.state.filters.pyPriceType) || "avg";
      var sortKey = (app.koreaSort && app.koreaSort.key) || "score";
      var dirMul = (app.koreaSort && app.koreaSort.dir === "asc") ? 1 : -1;
      var getVal = function (e, k) {
        if (k === "score") return e.totalScore;
        if (k === "pop") return e.metrics.pop.rawValue;
        if (k === "poprate") return e.metrics.pop.rateSelected;
        if (k === "years") return e.metrics.years.rawValue;
        if (k === "py") return e.pyPrices[pyKey] || 0;
        if (k === "sales") return e.metrics.sales_rate.ratePeriod;
        if (k === "deal") return e.metrics.deal.ratioPct;
        if (k === "supply") return e.metrics.enter_volume.supplyPct;
        if (k === "nonsales") return e.metrics.non_sales.current;
        if (k === "pir") return e.metrics.PIRBP.pirCurrent;
        return e.totalScore;
      };
      list.sort(function (a, b) { return (getVal(a, sortKey) - getVal(b, sortKey)) * dirMul; });
    }
    root.B2BEngine.exportToCSV(list, "REALRANKUS_" + (app.brand ? app.brand.tenantId : "B2B") + "_분양후보지.csv");
  };
  app.requestAISummary = requestAISummary;
  app.ensureAISummaryForExport = function () {
    var ev = app.getCurrentEvaluated();
    if (!ev || !ev.hasBaseData || app.screenerMode || app.selectedRegion === "Korea") {
      return Promise.resolve(null);
    }
    var thNow = app.state.thresholds;
    var sigNow = JSON.stringify({
      preset: app.state.activePresetId,
      regulationPenalties: app.state.regulation,
      gradeCutoffs: { 매우좋음: thNow.cutVeryGood, 좋음: thNow.cutGood, 보통: thNow.cutNormal, 나쁨: thNow.cutBad },
      supplyConfig: { properRatePct: thNow.supplyProperRate, horizon: thNow.supplyHorizon, includeNewSupply: thNow.includeNewSupply },
      pricePeriod: thNow.pricePeriod,
      popRatePeriod: thNow.popRatePeriod,
      yearsBase: thNow.yearsBase,
      disabledMetrics: Object.keys(app.state.enabled).filter(function (k) { return !app.state.enabled[k]; })
    }) + "|" + JSON.stringify(app.state.weights);
    var cacheKey = ev.link + "|" + ev.totalScore.toFixed(2) + "|" + sigNow;
    if (app.aiCache[cacheKey]) {
      renderAISummaryCard(ev, app.aiCache[cacheKey], false);
      return Promise.resolve(app.aiCache[cacheKey]);
    }
    var p = requestAISummary(true);
    return p && typeof p.then === "function" ? p : Promise.resolve(null);
  };
  app.getActiveModelLabel = function () {
    return getActiveModelInfo().label;
  };
  app.scrollToTop = function () {
    scrollPageToTop(true);
  };
  app.scrollToSummary = function () {
    var sumEl = document.getElementById("b2bAiSummarySlot");
    if (sumEl) {
      var top = sumEl.getBoundingClientRect().top + window.pageYOffset - 144;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };
  app.toggleMobileMap = function () {
    var mapEl = document.getElementById("map_area");
    if (!mapEl) return;
    var collapsed = mapEl.classList.toggle("m-collapsed");
    var btn = document.getElementById("b2bMobileMapToggleBtn");
    if (btn) {
      var sp = btn.querySelector("span");
      if (sp) sp.textContent = collapsed ? "지도 펼치기" : "지도 접기";
    }
    var hmBadge = document.getElementById("b2bMapMetricBadge");
    if (hmBadge) {
      hmBadge.textContent = collapsed
        ? hmBadge.textContent.replace(/^지도 기준:/, "평가 기준:")
        : hmBadge.textContent.replace(/^평가 기준:/, "지도 기준:");
    }
  };

  root.B2BApp = app;
})(window);
