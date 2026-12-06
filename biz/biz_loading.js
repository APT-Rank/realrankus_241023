/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-05: BIZ 지도 로딩·요청 병합·캐싱 안정화 모듈 및 단위 테스트 신규 추가
 * - 2026-12-06: 광역/전체 집계 지역 TOP 7 랭크 카드 및 404 요청 생략으로 이중 리플로우 방지 / BIZ R2 시계열 조회, 1.5x 고해상도 A4 캡처(PC/모바일 통일) 및 UI 개선
 */
var bizRegionRevision = 0;
var bizDataRequest = null;
var bizFinancialRequests = {};
var bizFinancialCache = {};
var bizInterestPending = {};
var bizTimeseriesCache = {};
var BIZ_PERIOD_STORAGE_KEY = "bizSelectedPeriod";
var BIZ_DEFAULT_PERIOD = 36;
var bizSelectedPeriod = bizReadStoredPeriod();
var bizCurrentTimeseries = null;
var bizCurrentTimeseriesMeta = null;
var bizRegionIndexMap = typeof WeakMap !== "undefined" ? new WeakMap() : null;

function bizReadStoredPeriod() {
  try {
    if (typeof localStorage !== "undefined" && localStorage) {
      var raw = localStorage.getItem(BIZ_PERIOD_STORAGE_KEY);
      if (raw !== null && raw !== "") {
        var parsed = Number(raw);
        if (parsed === 180 || parsed === 240) return 0;
        if (Number.isFinite(parsed) && parsed >= 0) return parsed;
      }
    }
  } catch (e) {}
  return BIZ_DEFAULT_PERIOD;
}

function bizSaveStoredPeriod(periodMonths) {
  try {
    if (typeof localStorage !== "undefined" && localStorage) {
      localStorage.setItem(BIZ_PERIOD_STORAGE_KEY, String(periodMonths));
    }
  } catch (e) {}
}

function bizGetRegionByLink(regionData, link) {
  if (!Array.isArray(regionData) || !link) return null;
  if (bizRegionIndexMap) {
    var index = bizRegionIndexMap.get(regionData);
    if (!index) {
      index = Object.create(null);
      for (var i = 0; i < regionData.length; i++) {
        var row = regionData[i];
        if (row && row.Link) index[row.Link] = row;
      }
      bizRegionIndexMap.set(regionData, index);
    }
    return index[link] || null;
  }
  for (var j = 0; j < regionData.length; j++) {
    if (regionData[j] && regionData[j].Link === link) return regionData[j];
  }
  return null;
}

function bizSetUpdating(selector, active) {
  var target = $(selector);
  if (active) {
    if (typeof target.addClass === "function") target.addClass("biz-updating");
  } else if (typeof target.removeClass === "function") {
    target.removeClass("biz-updating");
  }
}

function bizReportError(label, error) {
  console.error("BIZ " + label, error);
}

function bizRequestJSON(url) {
  return $.ajax({ url: url, dataType: "json", timeout: 20000 });
}

function bizInitIntegrations() {
  try {
    if (typeof Kakao === "undefined") throw new Error("Kakao SDK unavailable");
    Kakao.init(kakaoKey);
  } catch (error) {
    bizReportError("카카오 공유 초기화 실패", error);
  }
  try {
    countUp(pageName);
  } catch (error) {
    bizReportError("방문 집계 실패", error);
  }
}

function bizErrorMessage(target, message, retry) {
  var container = $(target).empty();
  $("<span>").text(message).appendTo(container);
  if (retry) {
    $("<button type='button' class='btn btn-outline-secondary btn-sm ms-2'>")
      .text("다시 시도").on("click", retry).appendTo(container);
  }
}

function bizLoadData(url) {
  if (bizDataRequest) return;
  bizDataRequest = bizRequestJSON(url);
  bizDataRequest.done(function (json) {
    bizDataRequest = null;
    try {
      if (!json || !Array.isArray(json.data)) throw new Error("Invalid BIZ data");
      aptData = json;
      bizRenderData();
    } catch (error) {
      bizShowDataError(error);
    }
  }).fail(function (xhr, status, error) {
    bizDataRequest = null;
    bizShowDataError(error || status);
  });
}

function bizRenderData() {
  if (selectedRegion !== "Korea" && !aptData.data.some(function (item) {
    return item.Link === selectedSubRegion;
  })) {
    throw new Error("BIZ region data not found: " + selectedSubRegion);
  }
  ListUp(aptData.data);
  region_coloring(aptData.data);
  if (!isBizInitialLoaded) {
    isBizInitialLoaded = true;
    if (typeof hideBizLoading === "function") $("#bizLoading").stop(true, true).hide();
    $("#contentBox").removeClass("biz-init-loading").fadeIn(250);
    $("#map_area").fadeIn(250);
  } else {
    $("#map_area").show();
  }
}

function bizShowDataError(error) {
  bizReportError("핵심 데이터 로딩 실패", error);
  aptData = "";
  bizRegionRevision++;
  if (typeof hideBizLoading === "function") $("#bizLoading").stop(true, true).hide();
  $("#map_area").hide();
  $("#contentBox").removeClass("biz-init-loading").show();
  bizErrorMessage("#dataList", "지역 정보를 불러오지 못했습니다. 다시 시도해 주세요.", updateTable);
}

function bizFinancialError(type, message, retry) {
  $("#" + type + "_ago2_value, #" + type + "_ago1_value").text("");
  $("#" + type + "_ago2, #" + type + "_ago1, #" + type + "_recent").text("");
  bizErrorMessage("#" + type + "_recent_value", message, retry);
}

function bizRenderFinancial(type, loc, json, retry) {
  try {
    if (!json || !json.Location) throw new Error("Missing location data");
    var index = Object.values(json.Location).indexOf(loc);
    if (index < 0) {
      bizFinancialError(type, "정보없음", null);
      return;
    }
    var keys = Object.keys(json);
    var columns = type === "PIR" ? [keys[0], keys[1], keys[2]] : [keys[3], keys[2], keys[1]];
    if (columns.some(function (key) { return !key || !json[key]; })) throw new Error("Missing financial columns");
    var names = ["ago2", "ago1", "recent"];
    columns.forEach(function (key, i) {
      var value = Object.values(json[key])[index];
      var valid = value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
      var text = !valid || (type === "PIR" && i === 2 && Number(value) === 0)
        ? "정보없음"
        : type === "PIR" ? Number(value).toFixed(2) + (i === 2 ? "년" : "")
        : String(value) + (i === 2 ? "%" : "");
      $("#" + type + "_" + names[i] + "_value").text(text);
      var date = type === "PIR" ? key.substr(0, 4) + "-" + key.substr(4, 2) : key.substr(3, 4) + "-" + key.substr(8, 2);
      $("#" + type + "_" + names[i]).text("(" + date + ")");
    });
  } catch (error) {
    bizReportError(type + " 데이터 처리 실패", error);
    bizFinancialError(type, "불러오기 실패", retry);
  }
}

function bizLoadFinancial(type, loc) {
  if (!document.getElementById(type + "_recent_value")) return;
  var requestId = (bizFinancialRequests[type] || 0) + 1;
  bizFinancialRequests[type] = requestId;
  var base = typeof R2_DATA_BASE_URL !== "undefined" ? R2_DATA_BASE_URL : "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev";
  var retry = function () {
    delete bizFinancialCache[type];
    bizLoadFinancial(type, loc);
  };
  var areaSelector = "#" + type + "_area";
  if (bizFinancialCache[type]) {
    bizSetUpdating(areaSelector, false);
    bizRenderFinancial(type, loc, bizFinancialCache[type], retry);
    return;
  }
  bizSetUpdating(areaSelector, true);
  bizRequestJSON(base + "/" + type + ".json").done(function (json) {
    if (json && json.Location) {
      bizFinancialCache[type] = json;
    }
    if (bizFinancialRequests[type] !== requestId) return;
    bizSetUpdating(areaSelector, false);
    bizRenderFinancial(type, loc, json, retry);
  }).fail(function (xhr, status, error) {
    if (bizFinancialRequests[type] !== requestId) return;
    bizSetUpdating(areaSelector, false);
    bizReportError(type + " 요청 실패", error || status);
    bizFinancialError(type, "불러오기 실패", retry);
  });
}

function bizLoadInterest(country) {
  var target = "#interest_" + country;
  if (!$(target).length) return;
  var base = typeof R2_DATA_BASE_URL !== "undefined" ? R2_DATA_BASE_URL : "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev";
  var retry = function () { bizLoadInterest(country); };
  var finishInterest = function () {
    delete bizInterestPending[country];
    if (!Object.keys(bizInterestPending).length) {
      bizSetUpdating("#standatd_interest", false);
    }
  };
  bizInterestPending[country] = true;
  bizSetUpdating("#standatd_interest", true);
  $(target).text("");
  bizRequestJSON(base + (country === "ko" ? "/BOK_standatd_interest.json" : "/FED_standatd_interest.json"))
    .done(function (json) {
      finishInterest();
      var data = json && json[country === "ko" ? "DATA_VALUE" : "INTEREST"];
      var values = data && Object.values(data);
      var value = values && values[values.length - 1];
      if (value === undefined || value === null || value === "" || !Number.isFinite(Number(value))) {
        bizReportError("기준금리 데이터 오류", country);
        bizErrorMessage(target, "불러오기 실패", retry);
        return;
      }
      $(target).text(Number(value).toFixed(2) + "%");
    }).fail(function (xhr, status, error) {
      finishInterest();
      bizReportError("기준금리 요청 실패", error || status);
      bizErrorMessage(target, "불러오기 실패", retry);
    });
}

function bizHasRankData(subRegion, subRegionLabel) {
  if (!subRegion || String(subRegion).indexOf("_") === -1) return false;
  if (subRegionLabel && /전체$/.test(String(subRegionLabel).trim())) return false;
  return true;
}

function bizLoadRank(url, revision) {
  var current = function () { return revision === bizRegionRevision; };
  var retry = function () { bizLoadRank(url, revision); };
  $(".subRegion_rank").show();
  bizSetUpdating(".subRegion_rank", true);
  $("#arank0").empty();
  for (var n = 1; n < 7; n++) $("#arank" + n).empty();
  bizRequestJSON(url).done(function (json) {
    if (!current()) return;
    bizSetUpdating(".subRegion_rank", false);
    try {
      if (!json || !Array.isArray(json.data)) throw new Error("Invalid rank data");
      if (!json.data.length) {
        $(".subRegion_rank").hide();
        $("#arank0").empty();
        return;
      }
      json.data.slice(0, 7).forEach(function (item, index) {
        var row = $("<div class='aptRankList'>").on("click", function () { openURL(item.sURL); });
        $("<div id='aptName'>").text(item["아파트명"]).appendTo(row);
        ["주거총점", "교통총점", "인프라총점", "학군총점"].forEach(function (key) {
          var score = item[key];
          $("<div>").text(typeof score === "number" && Number.isFinite(score) ? score.toFixed(1) : "--").appendTo(row);
        });
        var gradeCell = $("<div>");
        $("<span class='aptRankGrade'>").text(setGrade(item["가치 총점"])).appendTo(gradeCell);
        gradeCell.appendTo(row);
        $("#arank" + index).empty().append(row);
      });
    } catch (error) {
      bizReportError("TOP 7 데이터 처리 실패", error);
      bizErrorMessage("#arank0", "불러오기 실패", retry);
    }
  }).fail(function (xhr, status, error) {
    if (!current()) return;
    bizSetUpdating(".subRegion_rank", false);
    if (xhr.status === 404) {
      $(".subRegion_rank").hide();
      $("#arank0").empty();
    } else {
      bizReportError("TOP 7 요청 실패", error || status);
      bizErrorMessage("#arank0", "불러오기 실패", retry);
    }
  });
}

function bizLoadPriceRate(url, revision) {
  var current = function () { return revision === bizRegionRevision; };
  var retry = function () { bizLoadPriceRate(url, revision); };
  bizSetUpdating(".subRegion_info2", true);
  $("#bizRateStatus").empty();
  bizRequestJSON(url).done(function (json) {
    if (!current()) return;
    bizSetUpdating(".subRegion_info2", false);
    try {
      if (!json || !Array.isArray(json.data)) throw new Error("Invalid price index data");
      if (!json.data.length) {
        bizErrorMessage("#bizRateStatus", "정보없음", null);
        return;
      }
      var dates = ["", ""], sales = [null, null], rents = [null, null];
      json.data.slice(-60).forEach(function (item) {
        var date = String(item.Date);
        dates.push("'" + date.substr(2, 2) + "." + date.substr(4, 2));
        sales.push(item.Sales);
        rents.push(item.Rent);
      });
      dates.push("", "");
      sales.push(null, null);
      rents.push(null, null);
      $("#bizRateStatus").empty();
      drawPriceRateChart(dates, sales, rents);
    } catch (error) {
      bizReportError("가격지수 처리 실패", error);
      bizErrorMessage("#bizRateStatus", "불러오기 실패", retry);
    }
  }).fail(function (xhr, status, error) {
    if (!current()) return;
    bizSetUpdating(".subRegion_info2", false);
    if (xhr.status === 404) {
      bizErrorMessage("#bizRateStatus", "정보없음", null);
    } else {
      bizReportError("가격지수 요청 실패", error || status);
      bizErrorMessage("#bizRateStatus", "불러오기 실패", retry);
    }
  });
}

function bizFormatYmLabel(ym) {
  var s = String(ym || "");
  if (s.length === 6) return "'" + s.substr(2, 2) + "." + s.substr(4, 2);
  return s;
}

function bizFormatYmFull(ym) {
  var s = String(ym || "");
  if (s.length === 6) return s.substr(0, 4) + "." + s.substr(4, 2);
  return s;
}

function bizUpdatePeriodButtons(periodMonths) {
  if (typeof document === "undefined" || !document.querySelectorAll) return;
  var buttons = document.querySelectorAll(".biz-period-btn");
  for (var i = 0; i < buttons.length; i++) {
    var btn = buttons[i];
    var val = Number(btn.getAttribute("data-period"));
    if (val === Number(periodMonths)) {
      btn.classList.add("active");
      btn.setAttribute("aria-pressed", "true");
    } else {
      btn.classList.remove("active");
      btn.setAttribute("aria-pressed", "false");
    }
  }
}

function bizSliceTimeseries(ts, periodMonths) {
  var months = Array.isArray(ts && ts.months) ? ts.months : [];
  var total = months.length;
  var count = (periodMonths > 0 && periodMonths < total) ? periodMonths : total;
  var start = Math.max(0, total - count);

  var sliceArr = function (arr) {
    return Array.isArray(arr) ? arr.slice(start) : [];
  };

  var slicedMonths = months.slice(start);
  var labels = slicedMonths.map(bizFormatYmLabel);

  var pop = sliceArr(ts.pop);
  var house = sliceArr(ts.house);
  var salesPrice = sliceArr(ts.sales_price).map(function (v) {
    return v === null || v === undefined ? null : Number((Number(v) / 100000).toFixed(2));
  });
  var rentPrice = sliceArr(ts.rent_price).map(function (v) {
    return v === null || v === undefined ? null : Number((Number(v) / 100000).toFixed(2));
  });
  var rentRatio = sliceArr(ts.rent_ratio);
  var salesVol = sliceArr(ts.sales_vol);
  var rentVol = sliceArr(ts.rent_vol);

  var rawNonSales = sliceArr(ts.non_sales);
  var firstNonNull = -1;
  for (var i = 0; i < rawNonSales.length; i++) {
    if (rawNonSales[i] !== null && rawNonSales[i] !== undefined) {
      firstNonNull = i;
      break;
    }
  }
  var nonSalesLabels = firstNonNull >= 0 ? labels.slice(firstNonNull) : labels;
  var nonSales = firstNonNull >= 0 ? rawNonSales.slice(firstNonNull) : rawNonSales;

  return {
    labels: labels,
    pop: pop,
    house: house,
    salesPrice: salesPrice,
    rentPrice: rentPrice,
    rentRatio: rentRatio,
    salesVol: salesVol,
    rentVol: rentVol,
    nonSalesLabels: nonSalesLabels,
    nonSales: nonSales,
    startYm: slicedMonths[0] || "",
    endYm: slicedMonths[slicedMonths.length - 1] || "",
    count: slicedMonths.length
  };
}

function bizMaxValid(arr, fallback) {
  var max = -Infinity;
  for (var i = 0; i < arr.length; i++) {
    var v = Number(arr[i]);
    if (arr[i] !== null && arr[i] !== undefined && Number.isFinite(v) && v > max) {
      max = v;
    }
  }
  return max === -Infinity ? fallback : max;
}

function bizComputeSeriesStats(arr, labels) {
  if (!Array.isArray(arr) || !arr.length) return null;
  var first = null, last = null, min = null, max = null;
  var sum = 0, count = 0;
  for (var i = 0; i < arr.length; i++) {
    var raw = arr[i];
    if (raw === null || raw === undefined || raw === "") continue;
    var val = Number(raw);
    if (!Number.isFinite(val)) continue;
    var lbl = (Array.isArray(labels) && labels[i]) ? labels[i] : "";
    var item = { val: val, label: lbl };
    if (!first) first = item;
    last = item;
    if (!min || val < min.val) min = item;
    if (!max || val > max.val) max = item;
    sum += val;
    count++;
  }
  if (!count) return null;
  var avg = sum / count;
  var pctChange = (first.val > 0) ? ((last.val - first.val) / first.val) * 100 : null;
  var diffFromPeak = (max.val > 0) ? ((last.val - max.val) / max.val) * 100 : null;
  var diffFromAvg = (avg > 0) ? ((last.val - avg) / avg) * 100 : null;
  return {
    first: first,
    last: last,
    min: min,
    max: max,
    avg: avg,
    count: count,
    pctChange: pctChange,
    diffFromPeak: diffFromPeak,
    diffFromAvg: diffFromAvg
  };
}

function bizFmtSignedPct(pct, digits) {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return "-";
  var d = typeof digits === "number" ? digits : 1;
  var sign = pct > 0.0001 ? "+" : "";
  return sign + pct.toFixed(d) + "%";
}

function bizSignedClass(val, invertRisk) {
  if (val === null || val === undefined || !Number.isFinite(val) || Math.abs(val) < 0.0001) return "";
  if (invertRisk) return val > 0 ? "biz-ts-risk" : "biz-ts-safe";
  return val > 0 ? "biz-ts-up" : "biz-ts-down";
}

function bizFmtPopShort(val) {
  if (val === null || val === undefined || !Number.isFinite(val)) return "-";
  return (val / 10000).toFixed(1) + "만";
}

function bizRenderSummaryGrid(selector, cells) {
  var el = $(selector);
  if (!el || !el.length || typeof el.html !== "function") return;
  if (typeof el.addClass === "function") el.addClass("biz-ts-summary");
  var html = "";
  for (var i = 0; i < cells.length; i++) {
    html += "<div class='biz-ts-head'>" + cells[i].head + "</div>";
  }
  for (var j = 0; j < cells.length; j++) {
    var c = cells[j];
    var cls = c.cls ? " " + c.cls : "";
    html += "<div class='biz-ts-cell'>"
      + "<div class='biz-ts-val" + cls + "'>" + c.val + "</div>"
      + (c.sub ? "<div class='biz-ts-sub'>" + c.sub + "</div>" : "")
      + "</div>";
  }
  el.html(html);
}

function bizUpdateTimeseriesSummaries(sliced) {
  if (!sliced || !sliced.count) return;

  var popStats = bizComputeSeriesStats(sliced.pop, sliced.labels);
  var houseStats = bizComputeSeriesStats(sliced.house, sliced.labels);
  if (popStats) {
    var popFrom = popStats.first.label ? (popStats.first.label + " 부터") : "시작 대비";
    var houseFrom = (houseStats && houseStats.first.label) ? (houseStats.first.label + " 부터") : popFrom;
    bizRenderSummaryGrid(".subRegion_pop_table2", [
      { head: "인구 변동", val: bizFmtSignedPct(popStats.pctChange, 2), cls: bizSignedClass(popStats.pctChange), sub: popFrom },
      { head: "세대 변동", val: houseStats ? bizFmtSignedPct(houseStats.pctChange, 2) : "-", cls: houseStats ? bizSignedClass(houseStats.pctChange) : "", sub: houseFrom },
      { head: "기간 최고", val: bizFmtPopShort(popStats.max.val), sub: popStats.max.label },
      { head: "기간 최저", val: bizFmtPopShort(popStats.min.val), sub: popStats.min.label }
    ]);
  }

  var salesStats = bizComputeSeriesStats(sliced.salesPrice, sliced.labels);
  var rentPStats = bizComputeSeriesStats(sliced.rentPrice, sliced.labels);
  if (salesStats) {
    bizRenderSummaryGrid(".subRegion_price_table2", [
      { head: "매매 변동", val: bizFmtSignedPct(salesStats.pctChange, 1), cls: bizSignedClass(salesStats.pctChange), sub: rentPStats ? ("전세 " + bizFmtSignedPct(rentPStats.pctChange, 1)) : "" },
      { head: "매매 최고", val: salesStats.max.val.toFixed(2) + "억", sub: salesStats.max.label },
      { head: "매매 최저", val: salesStats.min.val.toFixed(2) + "억", sub: salesStats.min.label },
      { head: "고점 대비", val: bizFmtSignedPct(salesStats.diffFromPeak, 1), cls: bizSignedClass(salesStats.diffFromPeak), sub: "최고 대비" }
    ]);
  }

  var dealStats = bizComputeSeriesStats(sliced.salesVol, sliced.labels);
  var rVolStats = bizComputeSeriesStats(sliced.rentVol, sliced.labels);
  if (dealStats) {
    bizRenderSummaryGrid(".subRegion_deal_table2", [
      { head: "매매 월평균", val: Math.round(dealStats.avg).toLocaleString() + "건", sub: rVolStats ? ("전월세 " + Math.round(rVolStats.avg).toLocaleString() + "건") : "" },
      { head: "매매 최대", val: Math.round(dealStats.max.val).toLocaleString() + "건", sub: dealStats.max.label },
      { head: "매매 최소", val: Math.round(dealStats.min.val).toLocaleString() + "건", sub: dealStats.min.label },
      { head: "평균 대비", val: bizFmtSignedPct(dealStats.diffFromAvg, 1), cls: bizSignedClass(dealStats.diffFromAvg), sub: "당월 기준" }
    ]);
  }

  var rentRStats = bizComputeSeriesStats(sliced.rentRatio, sliced.labels);
  if (rentRStats) {
    var deltaP = rentRStats.last.val - rentRStats.first.val;
    var deltaPStr = (deltaP > 0.0001 ? "+" : "") + deltaP.toFixed(1) + "%p";
    var rentFrom = rentRStats.first.label ? (rentRStats.first.label + " 부터") : "시작 대비";
    bizRenderSummaryGrid(".subRegion_rent_table2", [
      { head: "기간 변동", val: deltaPStr, cls: bizSignedClass(deltaP), sub: rentFrom },
      { head: "기간 평균", val: rentRStats.avg.toFixed(1) + "%", sub: "선택 기간" },
      { head: "기간 최고", val: rentRStats.max.val.toFixed(1) + "%", sub: rentRStats.max.label },
      { head: "기간 최저", val: rentRStats.min.val.toFixed(1) + "%", sub: rentRStats.min.label }
    ]);
  }

  var nsStats = bizComputeSeriesStats(sliced.nonSales, sliced.nonSalesLabels);
  if (nsStats) {
    var nsDiff = Math.round(nsStats.last.val - nsStats.first.val);
    var nsDiffStr = (nsDiff > 0 ? "+" : "") + nsDiff.toLocaleString() + "세대";
    var nsFrom = nsStats.first.label ? (nsStats.first.label + " 부터") : "시작 대비";
    bizRenderSummaryGrid(".subRegion_non_sales_table2", [
      { head: "기간 증감", val: nsDiffStr, cls: bizSignedClass(nsDiff, true), sub: nsFrom },
      { head: "기간 평균", val: Math.round(nsStats.avg).toLocaleString() + "세대", sub: "월평균" },
      { head: "기간 최대", val: Math.round(nsStats.max.val).toLocaleString() + "세대", sub: nsStats.max.label },
      { head: "기간 최소", val: Math.round(nsStats.min.val).toLocaleString() + "세대", sub: nsStats.min.label }
    ]);
  }
}

function bizApplyTimeseriesPeriod(periodMonths) {
  bizSelectedPeriod = Number(periodMonths);
  if (!Number.isFinite(bizSelectedPeriod)) bizSelectedPeriod = BIZ_DEFAULT_PERIOD;
  bizUpdatePeriodButtons(bizSelectedPeriod);

  if (!bizCurrentTimeseries || !bizCurrentTimeseriesMeta) return;
  if (bizCurrentTimeseriesMeta.revision !== bizRegionRevision) return;

  var sliced = bizSliceTimeseries(bizCurrentTimeseries, bizSelectedPeriod);
  if (!sliced.count) return;

  var statusText = bizFormatYmFull(sliced.startYm) + " ~ " + bizFormatYmFull(sliced.endYm) + " (" + sliced.count + "개월)";
  $("#bizPeriodStatus").text(statusText);
  $(".biz-period-status").text(statusText);

  var len = sliced.labels.length;
  var dealAvgArr = [];
  var rentAvgArr = [];
  for (var i = 0; i < len; i++) {
    dealAvgArr.push(bizCurrentTimeseriesMeta.deal10yAvg);
    rentAvgArr.push(bizCurrentTimeseriesMeta.rentRate10yAvg);
  }

  if (typeof drawPopChart === "function") {
    var popMax = Math.max(bizMaxValid(sliced.pop, 0), bizMaxValid(sliced.house, 0)) * 1.05;
    drawPopChart(sliced.labels, sliced.pop, sliced.house, "popChart", popMax);
  }
  if (typeof drawSalesChart === "function") {
    var salesMax = Math.max(bizMaxValid(sliced.salesPrice, 0), bizMaxValid(sliced.rentPrice, 0)) * 1.08;
    drawSalesChart(sliced.labels, sliced.salesPrice, sliced.rentPrice, "salesChart", salesMax);
  }
  if (typeof drawDealChart === "function") {
    var dealMax = Math.max(bizMaxValid(sliced.salesVol, 0), bizMaxValid(sliced.rentVol, 0)) * 1.1;
    drawDealChart(sliced.labels, sliced.salesVol, sliced.rentVol, "dealChart", dealMax, dealAvgArr);
  }
  if (typeof drawRentChart === "function") {
    drawRentChart(sliced.labels, sliced.rentRatio, "rentChart", rentAvgArr);
  }
  if (typeof drawNonSalesChart === "function" && sliced.nonSales.length) {
    drawNonSalesChart(sliced.nonSalesLabels, sliced.nonSales, "nonSalesChart");
  }
  bizUpdateTimeseriesSummaries(sliced);
}

function bizSetTimeseriesPeriod(periodMonths) {
  var nextPeriod = Number(periodMonths);
  if (!Number.isFinite(nextPeriod) || nextPeriod < 0) nextPeriod = BIZ_DEFAULT_PERIOD;
  bizSaveStoredPeriod(nextPeriod);
  bizApplyTimeseriesPeriod(nextPeriod);
}

function bizLoadTimeseries(link, revision, meta) {
  bizCurrentTimeseries = null;
  var fallbackRender = meta && typeof meta.fallbackRender === "function" ? meta.fallbackRender : null;
  bizCurrentTimeseriesMeta = {
    link: link,
    revision: revision,
    deal10yAvg: meta && Number.isFinite(Number(meta.deal10yAvg)) ? Number(meta.deal10yAvg) : null,
    rentRate10yAvg: meta && Number.isFinite(Number(meta.rentRate10yAvg)) ? Number(meta.rentRate10yAvg) : null
  };
  bizUpdatePeriodButtons(bizSelectedPeriod);
  if (!link) {
    if (fallbackRender) fallbackRender();
    return;
  }

  if (bizTimeseriesCache[link]) {
    bizCurrentTimeseries = bizTimeseriesCache[link];
    bizApplyTimeseriesPeriod(bizSelectedPeriod);
    return;
  }

  var base = typeof R2_DATA_BASE_URL !== "undefined" ? R2_DATA_BASE_URL : "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev";
  var url = base + "/biz/timeseries/" + encodeURIComponent(link) + ".json";
  $("#bizPeriodStatus").text("시계열 불러오는 중...");
  $(".biz-period-status").text("시계열 불러오는 중...");

  bizRequestJSON(url).done(function (json) {
    if (json && Array.isArray(json.months) && json.months.length) {
      bizTimeseriesCache[link] = json;
    }
    if (revision !== bizRegionRevision) return;
    if (!json || !Array.isArray(json.months) || !json.months.length) {
      $("#bizPeriodStatus").text("요약 데이터 표시 중");
      $(".biz-period-status").text("요약 데이터 표시 중");
      if (fallbackRender) fallbackRender();
      return;
    }
    bizCurrentTimeseries = json;
    bizApplyTimeseriesPeriod(bizSelectedPeriod);
  }).fail(function (xhr, status, error) {
    if (revision !== bizRegionRevision) return;
    bizReportError("시계열 데이터 요청 실패", error || status);
    $("#bizPeriodStatus").text("요약 데이터 표시 중");
    $(".biz-period-status").text("요약 데이터 표시 중");
    if (fallbackRender) fallbackRender();
  });
}
