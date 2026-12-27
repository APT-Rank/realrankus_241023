/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-09: unify complex detail sections and fix chart loading animation
 */
/**
 * 2026-12-09: 리얼랭커스 본 서비스(baseModal) 및 레이더맵(radarMap.html / #radarModal)
 * 주거 평형 표, 실거래가 카드, 매매가변동 카드/차트 단일 공용 모듈 (Single Source of Truth)
 */
(function () {
  function isEnglishMode(opts) {
    if (opts && typeof opts.isEn === "boolean") return opts.isEn;
    if (typeof isEn !== "undefined") return !!isEn;
    if (typeof LANG !== "undefined" && LANG === "en") return true;
    try {
      if (sessionStorage.getItem("LANG") === "en") return true;
    } catch (e) {}
    return false;
  }

  function tr(opts, key, fallback) {
    if (opts && typeof opts.t === "function") return opts.t(key, fallback);
    if (typeof tSafe === "function") return tSafe(key, fallback);
    if (typeof window.t === "function") return window.t(key, fallback);
    return fallback;
  }

  function formatOptionDateShared(rawDate) {
    var s = String(rawDate || "").trim();
    if (!s) return "";
    if (/^\d{6}$/.test(s)) {
      return "'" + s.slice(2, 4) + "." + s.slice(4, 6);
    }
    var m = s.match(/^20(\d{2})[.\-/](\d{1,2})/);
    if (m) {
      return "'" + m[1] + "." + (m[2].length === 1 ? "0" + m[2] : m[2]);
    }
    return s;
  }

  function formatAreaCell(rawArea) {
    var text = String(rawArea || "").trim();
    var m = text.match(/^([^(]+)\(([^)]+)\)$/);
    if (m) {
      return "<span class='rpAreaMain'>" + m[1].trim() + "</span><span class='rpAreaSub'>" + m[2].trim() + "</span>";
    }
    return "<span class='rpAreaMain'>" + text + "</span>";
  }

  function formatRpMeta(rawMeta, en) {
    if (!rawMeta) return "";
    var s = String(rawMeta).trim().replace(/^\(/, "").replace(/\)$/, "").trim();
    if (en) s = s.replace(/층/g, "F");
    s = s.replace(/^20(\d{2})[.\-/](\d{2})[.\-/](\d{2})/, "$1.$2.$3").replace(/\s*,\s*/g, ", ");
    return s;
  }

  function escapeAttrArg(val) {
    return String(val || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  }

  // =========================================================================
  // 1. 주거 평형 표 HTML 생성 (baseModal / radarMap 공용)
  // =========================================================================
  function buildLivingSpecTableHtml(opts) {
    opts = opts || {};
    var en = isEnglishMode(opts);
    var areaArray = Array.isArray(opts.areaArray) ? opts.areaArray : [];
    var roomsArray = Array.isArray(opts.roomsArray) ? opts.roomsArray : [];
    var bathsArray = Array.isArray(opts.bathsArray) ? opts.bathsArray : [];
    var maintArray = Array.isArray(opts.maintainanceArray) ? opts.maintainanceArray : [];
    if (!areaArray.length) return "";

    var html = "";
    html += "<div class='table-responsive livingSpecTableWrap'>";
    html += "<table class='livingSpecTable'>";
    html += "<thead><tr>";
    html += "<th scope='col' class='col-ls-area'>" + tr(opts, "ui.report.area_label", "평형") + "</th>";
    html += "<th scope='col' class='col-ls-room'>" + tr(opts, "ui.report.rooms_baths_label", "방수/욕실수") + "</th>";
    html += "<th scope='col' class='col-ls-maint'>" + tr(opts, "ui.report.maintenance_label", "평균 관리비") + "</th>";
    html += "<th scope='col' class='fp-col col-ls-plan' style='display:none;'>" + (en ? "Plan" : "평면도") + "</th>";
    html += "</tr></thead><tbody>";

    for (var k = 0; k < areaArray.length; k++) {
      var areaVal = String(areaArray[k] || "");
      if (en) areaVal = areaVal.replace(/평/g, "py");
      var roomNum = parseInt(roomsArray[k], 10);
      var bathNum = parseInt(bathsArray[k], 10);
      var roomBathHtml = (isNaN(roomNum) && isNaN(bathNum))
        ? "<span class='lsEmpty'>—</span>"
        : "<span class='lsNum'>" + (isNaN(roomNum) ? "-" : roomNum) + "</span><span class='lsSlash'>/</span><span class='lsNum'>" + (isNaN(bathNum) ? "-" : bathNum) + "</span>";

      html += "<tr>";
      html += "<td class='col-ls-area'>" + formatAreaCell(areaVal) + "</td>";
      html += "<td class='col-ls-room'>" + roomBathHtml + "</td>";
      var mVal = maintArray[k];
      if (isNaN(mVal) || mVal === "" || mVal == null) {
        html += "<td class='col-ls-maint lsEmpty'>—</td>";
      } else {
        html += "<td class='col-ls-maint'><span class='lsMaintVal'>" + Number(mVal).toLocaleString() + tr(opts, "ui.report.won_unit", "원") + "</span></td>";
      }
      html += "<td class='fp-col col-ls-plan' data-area='" + String(areaArray[k] || "").replace(/'/g, "") + "' style='display:none;'><button type='button' class='btn-fp-row'>" + (en ? "View" : "보기") + "</button></td>";
      html += "</tr>";
    }
    html += "</tbody></table></div>";
    return html;
  }

  // =========================================================================
  // 2. 실거래가 카드 HTML 생성 (baseModal / radarMap 공용)
  // =========================================================================
  function buildRealPriceCardHtml(opts) {
    opts = opts || {};
    var en = isEnglishMode(opts);
    var areaArray = Array.isArray(opts.areaArray) ? opts.areaArray : [];
    var salesInfoArray = Array.isArray(opts.salesInfoArray) ? opts.salesInfoArray : [];
    var rentInfoArray = Array.isArray(opts.rentInfoArray) ? opts.rentInfoArray : [];
    var pricePerArray = Array.isArray(opts.pricePerArray) ? opts.pricePerArray : [];
    var rentRatioArray = Array.isArray(opts.rentRatioArray) ? opts.rentRatioArray : [];
    var showRentCols = opts.showRentCols !== false;
    var cardClass = opts.cardClass || "card";
    var predHandler = opts.predHandler || "openPricePredictionModal";
    var searchCode = String(opts.searchCode || "");
    var passCodeFirst = Boolean(opts.passCodeFirst);
    var canUsePred = opts.canUsePred !== false;
    var hasPredEntry = Boolean(opts.hasPredEntry);

    var tRecentLegend = en ? "Last 1M" : "최근 1개월";
    var tNoSalesInfo = tr(opts, "ui.report.no_sales_info", "거래 정보 없음");
    var tNoSalesShort = en ? "No data" : "거래 없음";
    var tSaleTag = en ? "S" : "매";
    var tRentTag = en ? "R" : "전";
    var tPredCol = en ? "Forecast" : "가격예측";
    var tPredBtn = en ? "View" : "예측";
    var tPredSoon = en ? "Soon" : "준비중";
    var tPredEntryName = en ? "Price Forecast" : "가격예측";

    var makePredOnClick = function (idx, areaLabel) {
      var safeArea = escapeAttrArg(areaLabel);
      if (passCodeFirst) {
        return predHandler + "('" + escapeAttrArg(searchCode) + "', " + idx + ", '" + safeArea + "')";
      }
      return predHandler + "(" + idx + ", '" + safeArea + "')";
    };

    var startDate = new Date();
    startDate.setMonth(startDate.getMonth() - 1);

    var html = "";
    html += "<div class='" + cardClass + "'>";
    html += "<div class='card-header'>";
    html += "<div class='popTitle realPriceHeaderRow'>";
    html += "<span><i class='fa-solid fa-coins'></i>&nbsp&nbsp" + tr(opts, "ui.report.actual_price_label", "실거래가") + "</span>";
    html += "<span class='realPriceLegend'><span class='realPriceDot'></span>" + tRecentLegend + "</span>";
    html += "</div></div>";
    html += "<div class='card-body' style='padding: 6px;'>";
    html += "<div id='popEducation'><div class='popTable'>";

    if (hasPredEntry) {
      var defIdx = Number(opts.predDefaultAreaIdx) || 0;
      var defLabel = opts.predDefaultAreaLabel || (areaArray[defIdx] || "");
      html += "<button type='button' class='realPricePredTeaser" + (canUsePred ? "" : " is-soon") + "' data-html2canvas-ignore='true' onclick=\"" + makePredOnClick(defIdx, defLabel) + "\">";
      html += "<span class='rpTeaserLeft'>";
      html += "<span class='rpTeaserBadge'><i class='fa-solid fa-chart-line'></i> " + tPredEntryName + "</span>";
      html += "<span class='rpTeaserText'>" + (en ? "Check fair value & market scenarios" : "현재 적정가, 상승장/조정장 시나리오 확인") + "</span>";
      html += "</span>";
      html += "<span class='rpTeaserAction'>" + (canUsePred ? ((en ? "Open" : "보기") + " <i class='fa-solid fa-angle-right'></i>") : tPredSoon) + "</span>";
      html += "</button>";
    }

    // 2026-12-27: recentDeals / salesInfoArray와 교차 검증하여 .realPriceSummaryBar가 항상 최신 거래를 표시하도록 방어
    var sortedRecentDeals = Array.isArray(opts.recentDeals)
      ? opts.recentDeals.slice().sort(function (a, b) {
          var da = String((a && a.d) || "").replace(/[^\d]/g, "");
          var db = String((b && b.d) || "").replace(/[^\d]/g, "");
          if (db !== da) return db.localeCompare(da);
          var pa = Number((a && a.p) || 0);
          var pb = Number((b && b.p) || 0);
          if (pb !== pa) return pb - pa;
          return Number((b && b.f) || 0) - Number((a && a.f) || 0);
        })
      : [];

    var lastSalesPrice = opts.lastSalesPrice;
    var lastSalesDate = String(opts.lastSalesDate || "");
    var lastSalesArea = String(opts.lastSalesArea || "");

    var summaryDateNum = (function (rawD) {
      var m = String(rawD || "").match(/^(\d{4})[.\-/](\d{2})[.\-/](\d{2})/);
      if (!m) return 0;
      var n = Number(m[1] + m[2] + m[3]);
      return n > 18000101 ? n : 0;
    })(lastSalesDate);

    if (sortedRecentDeals.length > 0 && sortedRecentDeals[0]) {
      var topRd = sortedRecentDeals[0];
      var rdNum = Number(String(topRd.d || "").replace(/[^\d]/g, "")) || 0;
      if (rdNum >= summaryDateNum && Number(topRd.p) > 0 && topRd.d) {
        summaryDateNum = rdNum;
        lastSalesDate = String(topRd.d);
        lastSalesPrice = Number(topRd.p);
        if (topRd.a) lastSalesArea = String(topRd.a);
      }
    }

    for (var sk = 0; sk < salesInfoArray.length; sk++) {
      var se = String(salesInfoArray[sk] || "");
      if (!se || se === "거래 정보 없음") continue;
      var sm = se.match(/^([\d.]+)억\s*\((\d{4}-\d{2}-\d{2})\)/);
      if (!sm) continue;
      var sNum = Number(sm[2].replace(/-/g, "")) || 0;
      var sMan = Math.round(Number(sm[1]) * 10000);
      if (sNum > summaryDateNum && sMan > 0) {
        summaryDateNum = sNum;
        lastSalesDate = sm[2];
        lastSalesPrice = sMan;
        if (areaArray[sk]) lastSalesArea = String(areaArray[sk]);
      }
    }

    html += "<div class='realPriceSummaryBar'>";
    html += "<span class='realPriceSummaryLabel'>" + tr(opts, "ui.report.recent_sales_label", "최근 매매") + "</span>";
    if (isNaN(lastSalesPrice) || !lastSalesPrice || summaryDateNum === 0) {
      html += "<div class='realPriceSummaryVal is-empty'>" + tNoSalesInfo + "</div></div>";
    } else {
      var cmpDate = new Date(Number(lastSalesDate.substr(0, 4)), Number(lastSalesDate.substr(5, 2)) - 1, Number(lastSalesDate.substr(8, 2)));
      var areaText = en ? lastSalesArea.replace(/평/g, "py") : lastSalesArea;
      var formattedLastPrice = en
        ? ((Math.round(Number(lastSalesPrice) / 100) / 100 * 100).toLocaleString() + "M")
        : ((Math.round(Number(lastSalesPrice) / 100) / 100) + "억");
      var isRecentSummary = cmpDate > startDate;
      html += "<div class='realPriceSummaryVal'>";
      html += "<span class='realPriceSummaryArea'>" + areaText + "</span>";
      html += "<strong class='realPriceSummaryPrice" + (isRecentSummary ? " is-recent" : "") + "'>" + (isRecentSummary ? "<span class='realPriceDot'></span>" : "") + formattedLastPrice + "</strong>";
      html += "<span class='realPriceSummaryDate'>" + lastSalesDate.substr(2) + "</span>";
      html += "</div></div>";
    }

    html += "<div class='realPriceTableWrap'><table class='realPriceTable'><thead><tr>";
    if (showRentCols) {
      html += "<th scope='col' class='col-area'>" + tr(opts, "ui.report.area_label", "평형") + "</th>";
      html += "<th scope='col' class='col-price'>" + tr(opts, "ui.report.sales_price_label", "매매") + " / " + tr(opts, "ui.report.rent_price_label", "전세") + "</th>";
      html += "<th scope='col' class='col-sub'>" + tr(opts, "ui.report.price_per_py_label", "평단가") + " / " + tr(opts, "ui.report.rent_ratio_label", "전세가율") + "</th>";
      html += "<th scope='col' class='col-pred'>" + tPredCol + "</th>";
    } else {
      html += "<th scope='col' class='col-area'>" + tr(opts, "ui.report.area_label", "평형") + "</th>";
      html += "<th scope='col' class='col-price'>" + tr(opts, "ui.report.actual_price_label", "실거래가") + "</th>";
      html += "<th scope='col' class='col-sub'>" + tr(opts, "ui.report.price_per_py_label", "평단가") + "</th>";
      html += "<th scope='col' class='col-pred'>" + tPredCol + "</th>";
    }
    html += "</tr></thead><tbody>";

    for (var k = 0; k < areaArray.length; k++) {
      var rowArea = String(areaArray[k] || "");
      if (en) rowArea = rowArea.replace(/평/g, "py");
      var isRecentSale = false;
      var isRecentRent = false;
      var hasSaleData = Boolean(salesInfoArray[k] && salesInfoArray[k] !== "거래 정보 없음");
      var saleLineHtml = "";
      var rentLineHtml = "";

      if (!hasSaleData) {
        saleLineHtml = "<div class='rpLine'><span class='rpTag is-sale'>" + tSaleTag + "</span><span class='rpEmpty'>" + tNoSalesShort + "</span></div>";
        if (showRentCols) {
          rentLineHtml = "<div class='rpLine'><span class='rpTag is-rent'>" + tRentTag + "</span><span class='rpEmpty'>" + tNoSalesShort + "</span></div>";
        }
      } else {
        var salesSplit = String(salesInfoArray[k]).split("억");
        var sMetaRaw = salesSplit[1] || "";
        var sCmpDate = new Date(Number(sMetaRaw.substr(2, 4)), Number(sMetaRaw.substr(7, 2)) - 1, Number(sMetaRaw.substr(10, 2)));
        isRecentSale = sCmpDate > startDate;
        var sValNum = Number(salesSplit[0]);
        var sPriceFmt = en ? ((sValNum * 100).toLocaleString() + "M") : ((Math.round(sValNum * 100) / 100).toFixed(2) + "억");
        saleLineHtml = "<div class='rpLine'><span class='rpTag is-sale'>" + tSaleTag + "</span><strong class='rpVal" + (isRecentSale ? " is-recent" : "") + "'>" + sPriceFmt + "</strong><span class='rpMeta'>" + formatRpMeta(sMetaRaw, en) + "</span></div>";

        if (showRentCols) {
          var rentSplit = String(rentInfoArray[k] || "거래 정보 없음").split("억");
          if (rentSplit[0] === "거래 정보 없음" || !rentSplit[1]) {
            rentLineHtml = "<div class='rpLine'><span class='rpTag is-rent'>" + tRentTag + "</span><span class='rpEmpty'>" + tNoSalesShort + "</span></div>";
          } else {
            var rMetaRaw = rentSplit[1];
            var rCmpDate = new Date(Number(rMetaRaw.substr(2, 4)), Number(rMetaRaw.substr(7, 2)) - 1, Number(rMetaRaw.substr(10, 2)));
            isRecentRent = rCmpDate > startDate;
            var rValNum = Number(rentSplit[0]);
            var rPriceFmt = en ? ((rValNum * 100).toLocaleString() + "M") : ((Math.round(rValNum * 100) / 100).toFixed(2) + "억");
            rentLineHtml = "<div class='rpLine'><span class='rpTag is-rent'>" + tRentTag + "</span><strong class='rpVal is-rent-val" + (isRecentRent ? " is-recent" : "") + "'>" + rPriceFmt + "</strong><span class='rpMeta'>" + formatRpMeta(rMetaRaw, en) + "</span></div>";
          }
        }
      }

      var pricePerHtml = "";
      if (pricePerArray[k] == "nan" || pricePerArray[k] == 0 || !pricePerArray[k]) {
        pricePerHtml = "<div class='rpSubLine is-empty'>—</div>";
      } else {
        var ppInt = Math.floor(Number(pricePerArray[k]));
        var ppFmt = en ? ((ppInt * 10).toLocaleString() + "K") : (ppInt.toLocaleString() + "만");
        pricePerHtml = "<div class='rpSubLine" + (isRecentSale ? " is-recent" : "") + "'>" + ppFmt + "</div>";
      }

      var rentRatioHtml = "";
      if (showRentCols) {
        if (rentRatioArray[k] == "정보 없음" || !rentRatioArray[k]) {
          rentRatioHtml = "<div class='rpRatioLine is-empty'>—</div>";
        } else {
          var ratioFmt = (Math.round(Number(rentRatioArray[k]) * 10) / 10).toFixed(1) + "%";
          rentRatioHtml = "<div class='rpRatioLine" + (isRecentRent ? " is-recent" : "") + "'>" + ratioFmt + "</div>";
        }
      }

      var predCellHtml = "";
      if (!hasSaleData) {
        predCellHtml = "<span class='rpPredDisabled'>—</span>";
      } else if (canUsePred) {
        predCellHtml = "<button type='button' class='rpPredBtn is-unlocked' onClick=\"" + makePredOnClick(k, rowArea) + "\"><span>" + tPredBtn + "</span><i class='fa-solid fa-angle-right'></i></button>";
      } else {
        predCellHtml = "<button type='button' class='rpPredBtn is-soon' disabled title='" + (en ? "Price forecast coming soon" : "가격예측 기능 준비중") + "'><span>" + tPredSoon + "</span></button>";
      }

      html += "<tr>";
      html += "<td class='col-area'>" + formatAreaCell(rowArea) + "</td>";
      html += "<td class='col-price'>" + saleLineHtml + rentLineHtml + "</td>";
      html += "<td class='col-sub'>" + pricePerHtml + rentRatioHtml + "</td>";
      html += "<td class='col-pred'>" + predCellHtml + "</td>";
      html += "</tr>";
    }
    html += "</tbody></table></div>";

    // 2026-12-26: 일간 실거래 오버레이 기반 최근 개별 실거래 내역 (위쪽=신규 거래, 아래쪽=오래된 거래)
    var recentDeals = sortedRecentDeals;
    if (recentDeals.length > 0) {
      var maxInitial = 5;
      var updatedShort = "";
      if (opts.overlayUpdatedAt) {
        var um = String(opts.overlayUpdatedAt).match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (um) updatedShort = um[1].slice(2) + "." + um[2] + "." + um[3];
      }
      html += "<div class='rrRecentDealsWrap'>";
      html += "<div class='rrRecentDealsHead'>";
      html += "<span class='rrRecentDealsTitle'><i class='fa-solid fa-clock-rotate-left'></i> " + (en ? "Recent Transactions" : "최근 실거래 내역") + " <small>(" + recentDeals.length + (en ? "" : "건") + ")</small></span>";
      if (updatedShort) {
        html += "<span class='rrRecentDealsUpdated'>" + (en ? "Updated " : "일간 반영 ") + updatedShort + "</span>";
      }
      html += "</div>";
      html += "<table class='rrRecentDealsTable'><thead><tr>";
      html += "<th scope='col' class='col-rd-date'>" + (en ? "Date" : "계약일") + "</th>";
      html += "<th scope='col' class='col-rd-area'>" + (en ? "Size" : "평형(전용)") + "</th>";
      html += "<th scope='col' class='col-rd-floor'>" + (en ? "Flr" : "층") + "</th>";
      html += "<th scope='col' class='col-rd-price'>" + (en ? "Price" : "거래가") + "</th>";
      html += "</tr></thead><tbody>";

      for (var rdIdx = 0; rdIdx < recentDeals.length; rdIdx++) {
        var rd = recentDeals[rdIdx] || {};
        var rdDate = String(rd.d || "");
        var rdDateFmt = rdDate.length >= 10 ? rdDate.slice(2).replace(/-/g, ".") : rdDate;
        var rdAreaMain = String(rd.a || "").split("(")[0].trim();
        if (en) rdAreaMain = rdAreaMain.replace(/평/g, "py");
        var rdExclu = rd.e ? Number(rd.e).toFixed(1) + "㎡" : "";
        var rdFloor = rd.f ? (en ? (rd.f + "F") : (rd.f + "층")) : "—";
        var rdPriceNum = Number(rd.p || 0);
        var rdPriceFmt = en
          ? ((Math.round(rdPriceNum / 100) / 100 * 100).toLocaleString() + "M")
          : ((Math.round(rdPriceNum / 100) / 100).toFixed(2) + "억");
        var badges = "";
        if (rd.k === "분양권") {
          badges += "<span class='rrDealBadge is-byg'>" + (en ? "Pre" : "분양권") + "</span>";
        }
        if (rd.t === "직거래") {
          badges += "<span class='rrDealBadge is-direct'>" + (en ? "Direct" : "직거래") + "</span>";
        }
        var hiddenCls = rdIdx >= maxInitial ? " rrRecentDealExtra is-collapsed" : "";
        html += "<tr class='" + hiddenCls.trim() + "'>";
        html += "<td class='col-rd-date'>" + rdDateFmt + "</td>";
        html += "<td class='col-rd-area'><span class='rdAreaMain'>" + rdAreaMain + "</span>" + (rdExclu ? "<span class='rdAreaSub'>" + rdExclu + "</span>" : "") + "</td>";
        html += "<td class='col-rd-floor'>" + rdFloor + "</td>";
        html += "<td class='col-rd-price'><strong>" + rdPriceFmt + "</strong>" + badges + "</td>";
        html += "</tr>";
      }
      html += "</tbody></table>";
      if (recentDeals.length > maxInitial) {
        var moreText = en ? ("Show all " + recentDeals.length + " deals") : ("최근 거래 전체 보기 (" + recentDeals.length + "건)");
        var lessText = en ? "Collapse" : "접기";
        html += "<button type='button' class='rrRecentDealsMoreBtn' data-more-label='" + moreText + "' data-less-label='" + lessText + "' onclick='window.rrToggleRecentDeals(this)'>" + moreText + " <i class='fa-solid fa-angle-down'></i></button>";
      }
      html += "</div>";
    }

    var guideText = recentDeals.length > 0
      ? (en ? "Updated daily with MOLIT transactions & Naver Real Estate." : "실거래가 정보는 국토교통부 일간 실거래 및 네이버 부동산 기준으로 갱신됩니다.")
      : tr(opts, "ui.report.sales_info_guide", "실거래가 정보는 네이버 부동산으로 취득합니다.");
    html += "<div class='comment2'>&nbsp&nbsp" + guideText + "</div>";
    html += "</div></div></div></div>";
    return html;
  }

  window.rrToggleRecentDeals = function (btn) {
    if (!btn) return;
    var wrap = btn.closest ? btn.closest(".rrRecentDealsWrap") : null;
    if (!wrap) return;
    var extras = wrap.querySelectorAll(".rrRecentDealExtra");
    var expanding = btn.getAttribute("data-expanded") !== "true";
    for (var i = 0; i < extras.length; i++) {
      extras[i].classList.toggle("is-collapsed", !expanding);
    }
    btn.setAttribute("data-expanded", expanding ? "true" : "false");
    var label = expanding ? (btn.getAttribute("data-less-label") || "접기") : (btn.getAttribute("data-more-label") || "전체 보기");
    btn.innerHTML = label + " <i class='fa-solid fa-angle-" + (expanding ? "up" : "down") + "'></i>";
  };

  // =========================================================================
  // 3. 매매가변동 카드 HTML + 단일 시리즈 계산/렌더링/토글 공용 컨트롤러
  // =========================================================================
  function buildPriceHistoryCardHtml(opts) {
    opts = opts || {};
    var en = isEnglishMode(opts);
    var prefix = opts.idPrefix || "";
    var cardClass = opts.cardClass || "card";
    var areaArray = Array.isArray(opts.areaArray) ? opts.areaArray : [];
    var historyPrice = Array.isArray(opts.salesHistoryPrice) ? opts.salesHistoryPrice : [];
    var showGraphFn = opts.showGraphHandler || "graphShowHide";
    var startChangeFn = opts.startChangeHandler || "price_sDateChange";
    var endChangeFn = opts.endChangeHandler || "price_eDateChange";
    var toggleSingleFn = opts.toggleSingleHandler || "toggleSinglePriceGraph";
    var tNoSalesInfo = tr(opts, "ui.report.no_sales_info", "거래 정보 없음");

    var chartIds = [];
    var html = "";
    html += "<div class='" + cardClass + "'>";
    html += "<div class='card-header'>";
    html += "<div class='popPriceTitle'><i class='fa-solid fa-chart-line'></i>&nbsp&nbsp" + tr(opts, "ui.report.price_change_label", "매매가변동") + "</div>";
    html += "</div>";
    html += "<div class='card-body' style='padding-top: 5px; padding-left: 5px; padding-right: 5px;'>";
    html += "<div class='priceHistoryOption'>";
    html += "<div class='priceShowAllWrap'><input type='checkbox' id='" + prefix + "showGraph' onChange='" + showGraphFn + "(this)'>";
    html += "<label for='" + prefix + "showGraph'>" + tr(opts, "ui.report.show_graph_label", "그래프보기") + "</label></div>";
    html += "<div style='text-align: right'><select id='" + prefix + "pStart' onChange='" + startChangeFn + "(this.value)'></select> - <select id='" + prefix + "pEnd' onChange='" + endChangeFn + "(this.value)'></select></div>";
    html += "</div>";
    html += "<div id='popEducation'><div class='popTable'>";

    for (var p = 0; p < areaArray.length; p++) {
      if (!historyPrice[p]) break;
      var chartId = prefix + "pChart" + p;
      var changeId = prefix + "pChange" + p;
      var ratioId = prefix + "pRatio" + p;
      var rowNums = historyPrice[p].map(function (v) { return Number(v) || 0; });
      var hasGraph = rowNums.length > 0 && Math.max.apply(null, rowNums) > 0;
      var pArea = String(areaArray[p] || "");
      if (en) pArea = pArea.replace(/평/g, "py");

      html += "<div class='priceHistoryItem' data-price-idx='" + p + "'>";
      html += "<div class='popSubPriceTable'>";
      html += "<button type='button' class='priceAreaToggleBtn' onClick='" + toggleSingleFn + "(" + p + ")' aria-expanded='false' title='개별 그래프 열기/닫기'>";
      html += "<span class='priceResult priceAreaTag'>" + pArea + "</span>";
      html += "<span class='priceToggleCaret' aria-hidden='true'><i class='fa-solid fa-caret-down'></i></span>";
      html += "</button>";
      html += "<div class='popSubPriceTableDetail'>";
      if (hasGraph) {
        html += "<div class='priceResult priceChangeText'><span id='" + changeId + "'></span></div>";
        html += "<div class='priceResult priceRatioWrap'><span id='" + ratioId + "'></span></div>";
      } else {
        html += "<div class='priceResult priceChangeText is-empty'>" + tNoSalesInfo + "</div>";
        html += "<div class='priceResult priceRatioWrap is-empty'>( --- , --- )</div>";
      }
      html += "</div></div>";
      html += "<div class='priceGraphCollapse'><div class='priceGraphCollapseInner'><div class='priceGraph detail-chart-loading is-chart-loading'><canvas id='" + chartId + "'></canvas></div></div></div>";
      html += "</div>";
      chartIds.push(chartId);
    }

    html += "</div></div></div></div>";
    return { html: html, chartIds: chartIds };
  }

  function buildSinglePriceSeriesShared(priceRow, dateList, en) {
    var values = [null];
    var labels = [""];
    for (var y = 0; y < dateList.length; y++) {
      var rawVal = priceRow && priceRow[y] ? Number(priceRow[y]) : 0;
      var chartVal = null;
      if (rawVal > 0) {
        chartVal = en ? Math.round(rawVal / 100) : Number((rawVal / 10000).toFixed(1));
      }
      values.push(chartVal);
      labels.push(formatOptionDateShared(dateList[y]));
    }
    values.push(null);
    labels.push("");
    return { labels: labels, values: values };
  }

  function updateSummaryTextShared(prefix, p, priceRow, sVal, eVal, en) {
    var maxIdx = Array.isArray(priceRow) && priceRow.length > 0 ? priceRow.length - 1 : 0;
    var sIdx = Math.max(0, Math.min(maxIdx, Number(sVal)));
    var eIdx = Math.max(0, Math.min(maxIdx, Number(eVal)));
    var sPrice = priceRow && priceRow[sIdx] ? Number(priceRow[sIdx]) : 0;
    var ePrice = priceRow && priceRow[eIdx] ? Number(priceRow[eIdx]) : 0;
    var priceRatio = sPrice > 0 ? ((ePrice / sPrice - 1) * 100).toFixed(1) : "0.0";

    var changeTxt, ratioTxt;
    if (en) {
      var sM = Math.round(sPrice / 100).toLocaleString();
      var eM = Math.round(ePrice / 100).toLocaleString();
      var gapM = Math.round((ePrice - sPrice) / 100).toLocaleString();
      changeTxt = sM + "M → " + eM + "M";
      if (sPrice == 0) {
        ratioTxt = "<span class='priceRatioBadge is-flat'>---</span>";
      } else {
        var gapLabelEn = ePrice - sPrice >= 0 ? ("+" + gapM + "M") : (gapM + "M");
        if (Number(priceRatio) > 0) ratioTxt = "<span class='priceRatioBadge is-up'>" + gapLabelEn + " ▲" + priceRatio + "%</span>";
        else if (Number(priceRatio) == 0) ratioTxt = "<span class='priceRatioBadge is-flat'>" + gapLabelEn + " 0.0%</span>";
        else ratioTxt = "<span class='priceRatioBadge is-down'>" + gapLabelEn + " ▼" + Math.abs(Number(priceRatio)) + "%</span>";
      }
    } else {
      var gap = ((ePrice - sPrice) / 10000).toFixed(2);
      changeTxt = (sPrice / 10000).toFixed(2) + " → " + (ePrice / 10000).toFixed(2) + "억";
      if (sPrice == 0) {
        ratioTxt = "<span class='priceRatioBadge is-flat'>---</span>";
      } else {
        var gapLabel = Number(gap) >= 0 ? ("+" + gap + "억") : (gap + "억");
        if (Number(priceRatio) > 0) ratioTxt = "<span class='priceRatioBadge is-up'>" + gapLabel + " ▲" + priceRatio + "%</span>";
        else if (Number(priceRatio) == 0) ratioTxt = "<span class='priceRatioBadge is-flat'>" + gapLabel + " 0.0%</span>";
        else ratioTxt = "<span class='priceRatioBadge is-down'>" + gapLabel + " ▼" + Math.abs(Number(priceRatio)) + "%</span>";
      }
    }
    $("#" + prefix + "pChange" + p).html(changeTxt);
    $("#" + prefix + "pRatio" + p).html(ratioTxt);
  }

  function clearChartLoadingState(canvasId) {
    var el = document.getElementById(canvasId);
    if (!el) return;
    var wrap = el.closest(".detail-chart-loading");
    if (wrap) {
      wrap.classList.remove("is-chart-loading");
      wrap.classList.add("is-chart-ready");
    }
  }

  function renderSinglePriceChartShared(canvasId, priceRow, dateList, sVal, eVal, slotIdx, en) {
    if (!canvasId || !priceRow || typeof drawPriceChartSingle !== "function") return null;
    if (typeof window.chartView === "undefined" || !Array.isArray(window.chartView)) {
      window.chartView = [];
    }
    var series = buildSinglePriceSeriesShared(priceRow, dateList, en);
    var numericVals = series.values.filter(function (v) { return v !== null && isFinite(v); });
    var maxVal = numericVals.length > 0 ? Math.max.apply(null, numericVals) * 1.3 : 10;
    drawPriceChartSingle(
      series.labels,
      series.values,
      Number(sVal) + 1,
      Number(eVal) + 1,
      canvasId,
      maxVal,
      slotIdx
    );
    clearChartLoadingState(canvasId);
    return window.chartView[slotIdx] || null;
  }

  window.RealRankusDetailSections = {
    formatOptionDate: formatOptionDateShared,
    formatAreaCell: formatAreaCell,
    formatRpMeta: formatRpMeta,
    buildLivingSpecTableHtml: buildLivingSpecTableHtml,
    buildRealPriceCardHtml: buildRealPriceCardHtml,
    buildPriceHistoryCardHtml: buildPriceHistoryCardHtml,
    buildSinglePriceSeries: buildSinglePriceSeriesShared,
    updateSummaryText: updateSummaryTextShared,
    clearChartLoadingState: clearChartLoadingState,
    renderSinglePriceChart: renderSinglePriceChartShared
  };
})();
