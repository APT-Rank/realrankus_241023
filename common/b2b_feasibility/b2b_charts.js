/**
 * RealRankus B2B 시계열 로딩 / 커스텀 기간 슬라이싱 / 차트 렌더링 모듈 (b2b_charts.js)
 * - Biz R2 시계열(최대치 지원) + 커스텀 시작~종료월 슬라이싱
 * - draw_chart_BIZ.js의 최신 차트 스타일 계승 + PIR/K-HAI 전용 듀얼축 차트 추가
 */
(function (root) {
  "use strict";

  var tsCache = Object.create(null);
  var kbCache = Object.create(null);
  var currentTs = null;
  var currentTsMeta = null;
  var currentKbRaw = null;
  var currentPirData = null;

  function subtractMonthsYm(ymStr, monthsBack) {
    var clean = normalizeYm(ymStr);
    if (clean.length !== 6) return "";
    var y = parseInt(clean.slice(0, 4), 10);
    var m = parseInt(clean.slice(4, 6), 10);
    var total = y * 12 + (m - 1) - Math.max(0, monthsBack - 1);
    var ny = Math.floor(total / 12);
    var nm = (total % 12) + 1;
    return String(ny) + (nm < 10 ? "0" + nm : String(nm));
  }

  function quarterToYm(qStr) {
    var s = String(qStr || "").trim();
    var m = s.match(/(20\d{2}|\d{2})\D*([1-4])/);
    if (!m) return "";
    var y = m[1].length === 2 ? ("20" + m[1]) : m[1];
    var qMonth = Number(m[2]) * 3;
    return y + (qMonth < 10 ? "0" + qMonth : String(qMonth));
  }

  function formatYmLabel(ym) {
    var s = String(ym || "");
    if (s.length === 6) return "'" + s.substr(2, 2) + "." + s.substr(4, 2);
    return s;
  }

  function formatYmFull(ym) {
    var s = String(ym || "");
    if (s.length === 6) return s.substr(0, 4) + "." + s.substr(4, 2);
    return s;
  }

  function normalizeYm(input) {
    return String(input || "").replace(/[^0-9]/g, "").slice(0, 6);
  }

  function maxValid(arr, fallback) {
    var m = -Infinity;
    for (var i = 0; i < arr.length; i++) {
      var v = Number(arr[i]);
      if (arr[i] !== null && arr[i] !== undefined && Number.isFinite(v) && v > m) m = v;
    }
    return m === -Infinity ? (fallback || 100) : m;
  }

  function sliceTimeseries(ts, periodMonths, customStart, customEnd) {
    var months = Array.isArray(ts && ts.months) ? ts.months : [];
    var total = months.length;
    if (!total) return { count: 0 };

    var start = 0;
    var end = total;

    var cStart = normalizeYm(customStart);
    var cEnd = normalizeYm(customEnd);
    if (cStart.length === 6 || cEnd.length === 6) {
      start = 0;
      end = total;
      if (cStart.length === 6) {
        for (var i = 0; i < total; i++) {
          if (String(months[i]) >= cStart) { start = i; break; }
        }
      }
      if (cEnd.length === 6) {
        for (var j = total - 1; j >= 0; j--) {
          if (String(months[j]) <= cEnd) { end = j + 1; break; }
        }
      }
      if (end <= start) {
        start = Math.max(0, total - 12);
        end = total;
      }
    } else {
      var count = (periodMonths > 0 && periodMonths < total) ? periodMonths : total;
      start = Math.max(0, total - count);
      end = total;
    }

    var sliceArr = function (arr) {
      return Array.isArray(arr) ? arr.slice(start, end) : [];
    };

    var slicedMonths = months.slice(start, end);
    var labels = slicedMonths.map(formatYmLabel);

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
    for (var k = 0; k < rawNonSales.length; k++) {
      if (rawNonSales[k] !== null && rawNonSales[k] !== undefined) {
        firstNonNull = k;
        break;
      }
    }
    var nonSalesLabels = firstNonNull >= 0 ? labels.slice(firstNonNull) : labels;
    var nonSales = firstNonNull >= 0 ? rawNonSales.slice(firstNonNull) : rawNonSales;

    return {
      months: slicedMonths,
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
      allStartYm: months[0] || "",
      allEndYm: months[total - 1] || "",
      count: slicedMonths.length
    };
  }

  function computeStats(arr, labels) {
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
    return {
      first: first,
      last: last,
      min: min,
      max: max,
      avg: avg,
      count: count,
      pctChange: first.val > 0 ? ((last.val - first.val) / first.val) * 100 : null,
      diffFromPeak: max.val > 0 ? ((last.val - max.val) / max.val) * 100 : null,
      diffFromAvg: avg > 0 ? ((last.val - avg) / avg) * 100 : null
    };
  }

  function fmtSignedPct(pct, digits) {
    if (pct === null || pct === undefined || !Number.isFinite(pct)) return "-";
    var d = typeof digits === "number" ? digits : 1;
    return (pct > 0.0001 ? "+" : "") + pct.toFixed(d) + "%";
  }

  function signedClass(val, invertRisk) {
    if (val === null || val === undefined || !Number.isFinite(val) || Math.abs(val) < 0.0001) return "";
    if (invertRisk) return val > 0 ? "biz-ts-risk" : "biz-ts-safe";
    return val > 0 ? "biz-ts-up" : "biz-ts-down";
  }

  function renderSummaryGrid(selector, cells) {
    var el = document.querySelector(selector);
    if (!el) return;
    el.classList.add("biz-ts-summary");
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
    el.innerHTML = html;
  }

  function updateSummaries(sliced) {
    if (!sliced || !sliced.count) return;

    var popStats = computeStats(sliced.pop, sliced.labels);
    var houseStats = computeStats(sliced.house, sliced.labels);
    if (popStats) {
      var popFrom = popStats.first.label ? (popStats.first.label + " 부터") : "시작 대비";
      renderSummaryGrid(".subRegion_pop_table2", [
        { head: "인구 변동", val: fmtSignedPct(popStats.pctChange, 2), cls: signedClass(popStats.pctChange), sub: popFrom },
        { head: "세대 변동", val: houseStats ? fmtSignedPct(houseStats.pctChange, 2) : "-", cls: houseStats ? signedClass(houseStats.pctChange) : "", sub: popFrom },
        { head: "기간 최고", val: (popStats.max.val / 10000).toFixed(1) + "만", sub: popStats.max.label },
        { head: "기간 최저", val: (popStats.min.val / 10000).toFixed(1) + "만", sub: popStats.min.label }
      ]);
    }

    var salesStats = computeStats(sliced.salesPrice, sliced.labels);
    var rentPStats = computeStats(sliced.rentPrice, sliced.labels);
    if (salesStats) {
      renderSummaryGrid(".subRegion_price_table2", [
        { head: "매매 변동", val: fmtSignedPct(salesStats.pctChange, 1), cls: signedClass(salesStats.pctChange), sub: rentPStats ? ("전세 " + fmtSignedPct(rentPStats.pctChange, 1)) : "" },
        { head: "매매 최고", val: salesStats.max.val.toFixed(2) + "억", sub: salesStats.max.label },
        { head: "매매 최저", val: salesStats.min.val.toFixed(2) + "억", sub: salesStats.min.label },
        { head: "고점 대비", val: fmtSignedPct(salesStats.diffFromPeak, 1), cls: signedClass(salesStats.diffFromPeak), sub: "최고 대비" }
      ]);
    }

    var dealStats = computeStats(sliced.salesVol, sliced.labels);
    var rVolStats = computeStats(sliced.rentVol, sliced.labels);
    if (dealStats) {
      renderSummaryGrid(".subRegion_deal_table2", [
        { head: "매매 월평균", val: Math.round(dealStats.avg).toLocaleString() + "건", sub: rVolStats ? ("전월세 " + Math.round(rVolStats.avg).toLocaleString() + "건") : "" },
        { head: "매매 최대", val: Math.round(dealStats.max.val).toLocaleString() + "건", sub: dealStats.max.label },
        { head: "매매 최소", val: Math.round(dealStats.min.val).toLocaleString() + "건", sub: dealStats.min.label },
        { head: "평균 대비", val: fmtSignedPct(dealStats.diffFromAvg, 1), cls: signedClass(dealStats.diffFromAvg), sub: "당월 기준" }
      ]);
    }

    var rentRStats = computeStats(sliced.rentRatio, sliced.labels);
    if (rentRStats) {
      var deltaP = rentRStats.last.val - rentRStats.first.val;
      var deltaStr = (deltaP > 0.0001 ? "+" : "") + deltaP.toFixed(1) + "%p";
      var rentFrom = rentRStats.first.label ? (rentRStats.first.label + " 부터") : "시작 대비";
      renderSummaryGrid(".subRegion_rent_table2", [
        { head: "기간 변동", val: deltaStr, cls: signedClass(deltaP), sub: rentFrom },
        { head: "기간 평균", val: rentRStats.avg.toFixed(1) + "%", sub: "선택 기간" },
        { head: "기간 최고", val: rentRStats.max.val.toFixed(1) + "%", sub: rentRStats.max.label },
        { head: "기간 최저", val: rentRStats.min.val.toFixed(1) + "%", sub: rentRStats.min.label }
      ]);
    }

    var nsStats = computeStats(sliced.nonSales, sliced.nonSalesLabels);
    if (nsStats) {
      var nsDiff = Math.round(nsStats.last.val - nsStats.first.val);
      var nsDiffStr = (nsDiff > 0 ? "+" : "") + nsDiff.toLocaleString() + "세대";
      var nsFrom = nsStats.first.label ? (nsStats.first.label + " 부터") : "시작 대비";
      renderSummaryGrid(".subRegion_non_sales_table2", [
        { head: "기간 증감", val: nsDiffStr, cls: signedClass(nsDiff, true), sub: nsFrom },
        { head: "기간 평균", val: Math.round(nsStats.avg).toLocaleString() + "세대", sub: "월평균" },
        { head: "기간 최대", val: Math.round(nsStats.max.val).toLocaleString() + "세대", sub: nsStats.max.label },
        { head: "기간 최소", val: Math.round(nsStats.min.val).toLocaleString() + "세대", sub: nsStats.min.label }
      ]);
    }
  }

  // PIR / K-HAI 듀얼축 차트 (Biz 스타일 통일 + 조회기간 필터링 지원)
  function renderPirChartSlice(periodMonths, customStart, customEnd) {
    if (!currentPirData || !document.getElementById(currentPirData.canvasId || "PIRBPChart")) return;
    var quarters = currentPirData.quarters || [];
    var pirs = currentPirData.pirs || [];
    var bps = currentPirData.bps || [];
    var total = Math.max(quarters.length, pirs.length, bps.length);
    if (!total) return;

    var idxs = [];
    var cStart = normalizeYm(customStart);
    var cEnd = normalizeYm(customEnd);
    if (cStart.length === 6 || cEnd.length === 6) {
      for (var i = 0; i < total; i++) {
        var qYm = quarterToYm(quarters[i]);
        if (qYm) {
          if (cStart.length === 6 && qYm < cStart) continue;
          if (cEnd.length === 6 && qYm > cEnd) continue;
        }
        idxs.push(i);
      }
      if (!idxs.length) {
        for (var fb = Math.max(0, total - 4); fb < total; fb++) idxs.push(fb);
      }
    } else if (periodMonths > 0) {
      var qCount = Math.max(2, Math.ceil(periodMonths / 3));
      var start = Math.max(0, total - qCount);
      for (var j = start; j < total; j++) idxs.push(j);
    } else {
      for (var k = 0; k < total; k++) idxs.push(k);
    }

    var sQuarters = idxs.map(function (idx) { return quarters[idx]; });
    var sPirs = idxs.map(function (idx) { return pirs[idx]; });
    var sBps = idxs.map(function (idx) { return bps[idx]; });

    renderPirChartRaw(sQuarters, sPirs, sBps, currentPirData.canvasId);
  }

  function drawPIRBPChart(quarters, pirs, bps, canvasId, periodMonths, customStart, customEnd) {
    currentPirData = {
      quarters: Array.isArray(quarters) ? quarters.slice() : [],
      pirs: Array.isArray(pirs) ? pirs.slice() : [],
      bps: Array.isArray(bps) ? bps.slice() : [],
      canvasId: canvasId || "PIRBPChart"
    };
    if (typeof periodMonths === "number" || customStart || customEnd) {
      renderPirChartSlice(periodMonths || 0, customStart || "", customEnd || "");
    } else {
      renderPirChartRaw(currentPirData.quarters, currentPirData.pirs, currentPirData.bps, currentPirData.canvasId);
    }
  }

  function renderPirChartRaw(quarters, pirs, bps, canvasId) {
    if (typeof bizCreateChart !== "function") return;
    var labels = (quarters && quarters.length) ? quarters.map(function (q) {
      return String(q).replace(/^20/, "'");
    }) : pirs.map(function (_, i) { return "Q" + (i + 1); });

    var cleanPirs = pirs.map(function (v) { var n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; });
    var cleanBps = bps.map(function (v) { var n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; });

    var isLongPir = labels.length > 8;
    var pirPointRadius = typeof bizMilestoneRadius === "function"
      ? bizMilestoneRadius(isLongPir, 3.0)
      : (isLongPir ? 0 : 2.5);
    var bpPointRadius = typeof bizMilestoneRadius === "function"
      ? bizMilestoneRadius(isLongPir, 2.8)
      : (isLongPir ? 0 : 2.5);

    bizCreateChart(canvasId || "PIRBPChart", {
      type: "line",
      plugins: typeof ChartDataLabels !== "undefined" ? [ChartDataLabels] : [],
      data: {
        labels: labels,
        datasets: [
          {
            label: "PIR(년)",
            data: cleanPirs,
            borderColor: "#162235",
            backgroundColor: "rgba(22, 34, 53, 0.12)",
            borderWidth: 2,
            tension: 0.25,
            pointRadius: pirPointRadius,
            pointHoverRadius: 5,
            pointBackgroundColor: "#FFFFFF",
            pointBorderColor: "#162235",
            pointBorderWidth: 1.6,
            yAxisID: "PIR"
          },
          {
            label: "K-HAI(%)",
            data: cleanBps,
            borderColor: "#D97706",
            backgroundColor: "rgba(217, 119, 6, 0.12)",
            borderWidth: 2,
            borderDash: [4, 3],
            tension: 0.25,
            pointRadius: bpPointRadius,
            pointHoverRadius: 4.5,
            pointBackgroundColor: "#FFFFFF",
            pointBorderColor: "#D97706",
            pointBorderWidth: 1.6,
            yAxisID: "KHAI"
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        scales: {
          x: {
            ticks: {
              font: { size: 10 },
              color: "#64748B",
              autoSkip: true,
              maxTicksLimit: 6,
              autoSkipPadding: 14,
              maxRotation: 0,
              minRotation: 0
            },
            grid: { display: false }
          },
          PIR: {
            type: "linear",
            position: "left",
            grid: { color: "rgba(148,163,184,0.16)" },
            ticks: { font: { size: 10 }, color: "#162235", callback: function (v) { return Number(v).toFixed(1); } }
          },
          KHAI: {
            type: "linear",
            position: "right",
            grid: { drawOnChartArea: false },
            ticks: { font: { size: 10 }, color: "#B45309", callback: function (v) { return Math.round(v) + "%"; } }
          }
        },
        plugins: {
          legend: { display: false },
          datalabels: {
            display: "auto",
            font: { size: 9, weight: "600" },
            color: function (ctx) { return ctx.datasetIndex === 0 ? "#162235" : "#B45309"; },
            align: function (ctx) { return ctx.datasetIndex === 0 ? "top" : "bottom"; },
            formatter: function (v, ctx) {
              if (v === null || v === undefined) return "";
              return ctx.datasetIndex === 0 ? Number(v).toFixed(1) : Math.round(v) + "%";
            }
          }
        }
      }
    });
  }

  function hideCardSpinner(canvasId) {
    var canvas = document.getElementById(canvasId);
    if (!canvas || !canvas.parentElement) return;
    var sp = canvas.parentElement.querySelector(".b2b-card-spinner");
    if (sp) sp.remove();
  }

  function renderKbChartForPeriod(periodMonths, customStart, customEnd) {
    if (!currentKbRaw || !Array.isArray(currentKbRaw) || !currentKbRaw.length) return;
    if (typeof drawPriceRateChart !== "function") return;
    if (!document.getElementById("priceRateChart")) return;

    var list = currentKbRaw;
    var cStart = normalizeYm(customStart);
    var cEnd = normalizeYm(customEnd);
    var sliced;
    if (cStart.length === 6 || cEnd.length === 6) {
      sliced = list.filter(function (item) {
        var ym = normalizeYm(item.Date);
        if (cStart.length === 6 && ym < cStart) return false;
        if (cEnd.length === 6 && ym > cEnd) return false;
        return true;
      });
      if (!sliced.length) sliced = list.slice(-52);
    } else if (periodMonths > 0) {
      var latestYm = normalizeYm(list[list.length - 1] && list[list.length - 1].Date);
      var cutoffYm = subtractMonthsYm(latestYm, periodMonths);
      sliced = cutoffYm ? list.filter(function (item) { return normalizeYm(item.Date) >= cutoffYm; }) : list;
      if (!sliced.length) sliced = list;
    } else {
      sliced = list;
    }

    var dates = ["", ""], sales = [null, null], rents = [null, null];
    sliced.forEach(function (item) {
      var d = normalizeYm(item.Date);
      dates.push("'" + d.substr(2, 2) + "." + d.substr(4, 2));
      sales.push(item.Sales);
      rents.push(item.Rent);
    });
    dates.push("", "");
    sales.push(null, null);
    rents.push(null, null);
    hideCardSpinner("priceRateChart");
    drawPriceRateChart(dates, sales, rents);
  }

  function applyPeriod(periodMonths, customStart, customEnd) {
    renderKbChartForPeriod(periodMonths, customStart, customEnd);
    if (currentTs && Array.isArray(currentTs.quarters) && currentTs.quarters.length) {
      currentPirData = {
        quarters: currentTs.quarters.slice(),
        pirs: Array.isArray(currentTs.pir) ? currentTs.pir.slice() : [],
        bps: Array.isArray(currentTs.bp) ? currentTs.bp.slice() : [],
        canvasId: "PIRBPChart"
      };
    }
    renderPirChartSlice(periodMonths, customStart, customEnd);
    if (!currentTs || !currentTsMeta) return null;

    var sliced = sliceTimeseries(currentTs, periodMonths, customStart, customEnd);
    if (!sliced.count) return null;

    var statusText = formatYmFull(sliced.startYm) + " ~ " + formatYmFull(sliced.endYm) + " (" + sliced.count + "개월)";
    var els = document.querySelectorAll(".biz-period-status");
    for (var i = 0; i < els.length; i++) els[i].textContent = statusText;

    var dealAvgArr = [], rentAvgArr = [];
    for (var k = 0; k < sliced.labels.length; k++) {
      dealAvgArr.push(currentTsMeta.dealAvg);
      rentAvgArr.push(currentTsMeta.rentRateAvg);
    }

    if (typeof drawPopChart === "function" && document.getElementById("popChart")) {
      hideCardSpinner("popChart");
      var popMax = Math.max(maxValid(sliced.pop, 0), maxValid(sliced.house, 0)) * 1.05;
      drawPopChart(sliced.labels, sliced.pop, sliced.house, "popChart", popMax);
    }
    if (typeof drawSalesChart === "function" && document.getElementById("salesChart")) {
      hideCardSpinner("salesChart");
      var salesMax = Math.max(maxValid(sliced.salesPrice, 0), maxValid(sliced.rentPrice, 0)) * 1.08;
      drawSalesChart(sliced.labels, sliced.salesPrice, sliced.rentPrice, "salesChart", salesMax);
    }
    if (typeof drawDealChart === "function" && document.getElementById("dealChart")) {
      hideCardSpinner("dealChart");
      var dealMax = Math.max(maxValid(sliced.salesVol, 0), maxValid(sliced.rentVol, 0)) * 1.1;
      drawDealChart(sliced.labels, sliced.salesVol, sliced.rentVol, "dealChart", dealMax, dealAvgArr);
    }
    if (typeof drawRentChart === "function" && document.getElementById("rentChart")) {
      hideCardSpinner("rentChart");
      drawRentChart(sliced.labels, sliced.rentRatio, "rentChart", rentAvgArr);
    }
    if (typeof drawNonSalesChart === "function" && document.getElementById("nonSalesChart") && sliced.nonSales.length) {
      hideCardSpinner("nonSalesChart");
      drawNonSalesChart(sliced.nonSalesLabels, sliced.nonSales, "nonSalesChart");
    }

    updateSummaries(sliced);
    return sliced;
  }

  function loadTimeseries(link, meta, periodMonths, customStart, customEnd, onLoaded) {
    currentTs = null;
    currentTsMeta = meta || {};
    if (!link) {
      if (meta && typeof meta.fallbackRender === "function") meta.fallbackRender();
      return;
    }
    if (tsCache[link]) {
      currentTs = tsCache[link];
      var s = applyPeriod(periodMonths, customStart, customEnd);
      if (typeof onLoaded === "function") onLoaded(s, currentTs);
      return;
    }

    var base = (typeof R2_DATA_BASE_URL !== "undefined") ? R2_DATA_BASE_URL : "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev";
    var url = base + "/biz/timeseries/" + encodeURIComponent(link) + ".json";
    var els = document.querySelectorAll(".biz-period-status");
    for (var i = 0; i < els.length; i++) els[i].textContent = "시계열 불러오는 중...";

    fetch(url).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (json) {
      if (!json || !Array.isArray(json.months) || !json.months.length) {
        throw new Error("Empty timeseries");
      }
      tsCache[link] = json;
      if (meta && meta.isCurrent && !meta.isCurrent()) return;
      currentTs = json;
      var s = applyPeriod(periodMonths, customStart, customEnd);
      if (typeof onLoaded === "function") onLoaded(s, json);
    }).catch(function () {
      if (meta && meta.isCurrent && !meta.isCurrent()) return;
      ["popChart", "salesChart", "dealChart", "rentChart", "nonSalesChart"].forEach(hideCardSpinner);
      var els2 = document.querySelectorAll(".biz-period-status");
      for (var j = 0; j < els2.length; j++) els2[j].textContent = "요약 데이터 표시 중";
      if (meta && typeof meta.fallbackRender === "function") meta.fallbackRender();
    });
  }

  function loadKbIndex(url, isCurrent, periodMonths, customStart, customEnd) {
    currentKbRaw = null;
    var statusEl = document.getElementById("bizRateStatus");
    if (statusEl) statusEl.innerHTML = "";
    if (!url) return;

    if (kbCache[url]) {
      currentKbRaw = kbCache[url];
      renderKbChartForPeriod(periodMonths, customStart, customEnd);
      return;
    }
    fetch(url).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (json) {
      if (!json || !Array.isArray(json.data) || !json.data.length) throw new Error("Empty KB");
      kbCache[url] = json.data;
      if (isCurrent && !isCurrent()) return;
      currentKbRaw = json.data;
      renderKbChartForPeriod(periodMonths, customStart, customEnd);
    }).catch(function () {
      if (isCurrent && !isCurrent()) return;
      hideCardSpinner("priceRateChart");
      if (statusEl) statusEl.innerHTML = "<div class='b2b-empty-hint'>KB부동산 지수 데이터가 없는 지역입니다.</div>";
    });
  }

  root.B2BCharts = {
    drawPIRBPChart: drawPIRBPChart,
    loadTimeseries: loadTimeseries,
    loadKbIndex: loadKbIndex,
    applyPeriod: applyPeriod,
    getCurrentTimeseries: function () { return currentTs; }
  };
})(window);
