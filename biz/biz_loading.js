var bizRegionRevision = 0;
var bizDataRequest = null;
var bizFinancialRequests = {};
var bizInterestPending = {};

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

function bizLoadFinancial(type, loc) {
  if (!document.getElementById(type + "_recent_value")) return;
  var requestId = (bizFinancialRequests[type] || 0) + 1;
  bizFinancialRequests[type] = requestId;
  var base = typeof R2_DATA_BASE_URL !== "undefined" ? R2_DATA_BASE_URL : "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev";
  var retry = function () { bizLoadFinancial(type, loc); };
  var areaSelector = "#" + type + "_area";
  bizSetUpdating(areaSelector, true);
  bizRequestJSON(base + "/" + type + ".json").done(function (json) {
    if (bizFinancialRequests[type] !== requestId) return;
    bizSetUpdating(areaSelector, false);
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
        $("<div style='font-weight:600'>").text(setGrade(item["가치 총점"])).appendTo(row);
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
