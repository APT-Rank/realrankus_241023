/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-04: 분양가 GENERATOR 코어 로직 신규 분리 (RTDB 탐색, 스마트 비교단지, MAD 오차범위)
 * - 2026-12-05: 분양가 계산기 모바일 레이아웃 개선 / 분양가 리포트 모바일 이미지 캡처 저장 지원 / PC 캡처 버튼 헤더 오버레이 이동, 리포트 문구 정리 및 로딩 텍스트 통일
 */
/**
 * 분양가 GENERATOR 공통 코어 엔진 (priceCal_core.js)
 * - Firebase RTDB complex_info 위도(Y) 범위 병렬 쿼리 + 정적 JSON 자동 폴백 + 캐싱
 * - 거리 최우선(55%) + 신축성(25%) + 목표 세대수 유사도(20%) 기반 비교단지 스코어링
 * - 기준시점 실거래가 유효 평형 자동 매칭 (목표 평형 우선)
 * - HUG 감가 / 직접 감가 및 단순평균 / 유사도 가중평균 산출
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PriceCalCore = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var CURRENT_MONTH = "202612";

  var HUG_DEP_TABLE = [
    { maxYears: 5, label: "5년 이하", factor: 1.0 },
    { maxYears: 6, label: "6년차", factor: 1.0244 },
    { maxYears: 7, label: "7년차", factor: 1.0501 },
    { maxYears: 8, label: "8년차", factor: 1.0771 },
    { maxYears: 9, label: "9년차", factor: 1.1055 },
    { maxYears: 10, label: "10년차", factor: 1.1354 },
    { maxYears: 11, label: "11년차", factor: 1.167 },
    { maxYears: 12, label: "12년차", factor: 1.2004 },
    { maxYears: 13, label: "13년차", factor: 1.2358 },
    { maxYears: 14, label: "14년차", factor: 1.2733 },
    { maxYears: 15, label: "15년차", factor: 1.3132 },
    { maxYears: 16, label: "16년차", factor: 1.3557 },
    { maxYears: 17, label: "17년차", factor: 1.401 },
    { maxYears: 18, label: "18년차", factor: 1.4494 },
    { maxYears: 19, label: "19년차", factor: 1.5013 },
    { maxYears: 999, label: "20년 이상", factor: 1.5571 }
  ];

  // 메모리 캐시
  var _forecastCache = null;
  var _regionMonthlyCache = null;
  var _rtdbQueryCache = {};
  var _staticRegionCache = {};

  function getHugDepFactor(years) {
    var y = Math.max(0, Number(years) || 0);
    for (var i = 0; i < HUG_DEP_TABLE.length; i++) {
      if (y <= HUG_DEP_TABLE[i].maxYears) {
        return HUG_DEP_TABLE[i].factor;
      }
    }
    return 1.5571;
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    var a1 = Number(lat1), o1 = Number(lon1), a2 = Number(lat2), o2 = Number(lon2);
    if (!isFinite(a1) || !isFinite(o1) || !isFinite(a2) || !isFinite(o2)) return 9999;
    var R = 6371;
    var dLat = ((a2 - a1) * Math.PI) / 180;
    var dLon = ((o2 - o1) * Math.PI) / 180;
    var a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((a1 * Math.PI) / 180) *
        Math.cos((a2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function getQuarterFromMonth(monthStr) {
    var m = Number(monthStr);
    if (m >= 1 && m <= 3) return "1Q";
    if (m >= 4 && m <= 6) return "2Q";
    if (m >= 7 && m <= 9) return "3Q";
    return "4Q";
  }

  function formatEok(manwon) {
    var num = Number(manwon);
    if (!isFinite(num) || num <= 0) return "--";
    if (num >= 10000) {
      return (num / 10000).toFixed(2) + "억";
    }
    return Math.round(num).toLocaleString() + "만원";
  }

  function formatWonToEok(won) {
    var num = Number(won);
    if (!isFinite(num) || num <= 0) return "--";
    var manwon = num / 10000;
    return formatEok(manwon);
  }

  function formatDistance(km) {
    var d = Number(km);
    if (!isFinite(d) || d >= 999) return "--";
    if (d < 1) {
      return Math.round(d * 1000) + "m";
    }
    return d.toFixed(2) + "km";
  }

  function getSubRegionListByCode(regionVal) {
    if (typeof window === "undefined") return [];
    var map = {
      Korea: typeof inKorea !== "undefined" ? inKorea : [],
      Seoul: typeof inSeoul !== "undefined" ? inSeoul : [],
      Busan: typeof inBusan !== "undefined" ? inBusan : [],
      Incheon: typeof inIncheon !== "undefined" ? inIncheon : [],
      Daegu: typeof inDaegu !== "undefined" ? inDaegu : [],
      Gwangju: typeof inGwangju !== "undefined" ? inGwangju : [],
      Daejeon: typeof inDaejeon !== "undefined" ? inDaejeon : [],
      Ulsan: typeof inUlsan !== "undefined" ? inUlsan : [],
      Sejong: typeof inSejong !== "undefined" ? inSejong : [],
      Gyeonggi: typeof inGyeonggi !== "undefined" ? inGyeonggi : [],
      Gangwondo: typeof inNewGangwondo !== "undefined" ? inNewGangwondo : [],
      Chungcheongbukdo: typeof inChungcheongbukdo !== "undefined" ? inChungcheongbukdo : [],
      Chungcheongnamdo: typeof inChungcheongnamdo !== "undefined" ? inChungcheongnamdo : [],
      Jeollabukdo: typeof inNewJeollabukdo !== "undefined" ? inNewJeollabukdo : [],
      Jeonamgwangju: typeof inJeollanamdo !== "undefined" ? inJeollanamdo : [],
      Gyeongsangbukdo: typeof inGyeongsangbukdo !== "undefined" ? inGyeongsangbukdo : [],
      Gyeongsangnamdo: typeof inGyeongsangnamdo !== "undefined" ? inGyeongsangnamdo : [],
      Jejudo: typeof inJejudo !== "undefined" ? inJejudo : []
    };
    return map[regionVal] || [];
  }

  function parseAreaList(areaInfoStr) {
    if (!areaInfoStr || typeof areaInfoStr !== "string") return [];
    var parts = areaInfoStr.split(",");
    var list = [];
    for (var i = 0; i < parts.length; i++) {
      var raw = parts[i].trim();
      var pyIdx = raw.indexOf("평");
      var py = pyIdx > 0 ? Number(raw.substr(0, pyIdx)) : NaN;
      list.push({
        index: i,
        label: raw,
        pyeong: isFinite(py) && py > 0 ? py : NaN
      });
    }
    return list;
  }

  function parseArrayField(raw, isNumeric) {
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === "object") return Object.values(raw);
    if (typeof raw !== "string") return [];
    var s = raw.trim();
    if (!s) return [];
    try {
      // 파이썬 튜플/리스트 문자열 정규화: (...) -> [...], 작은따옴표 -> 큰따옴표, trailing comma 제거
      s = s.replace(/\(/g, "[").replace(/\)/g, "]");
      s = s.replace(/'/g, '"');
      s = s.replace(/,\s*\]/g, "]");
      if (isNumeric) {
        s = s.replace(/\b(None|nan|NaN|null)\b/g, "0");
      }
      var parsed = JSON.parse(s);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function getParsedDates(apt) {
    if (!apt) return [];
    if (!apt._parsedDates) {
      apt._parsedDates = parseArrayField(apt["매매실거래날짜목록"], false).map(function (d) {
        return String(d).trim();
      });
    }
    return apt._parsedDates;
  }

  function getParsedSalesHistory(apt) {
    if (!apt) return [];
    if (!apt._parsedSalesHistory) {
      apt._parsedSalesHistory = parseArrayField(apt["sales_history_price"], true);
    }
    return apt._parsedSalesHistory;
  }

  function getDealPriceAtDate(apt, areaIdx, yyyymm) {
    if (!apt) return 0;
    var dateArray = getParsedDates(apt);
    var salesHistory = getParsedSalesHistory(apt);
    if (!dateArray.length || !salesHistory.length) return 0;
    var dateIdx = dateArray.indexOf(String(yyyymm));
    if (dateIdx < 0) return 0;

    var isMultiArea = Array.isArray(salesHistory[0]);
    var price = 0;
    if (isMultiArea) {
      var row = salesHistory[areaIdx];
      price = Array.isArray(row) ? Number(row[dateIdx]) : 0;
    } else {
      price = Number(salesHistory[dateIdx]);
    }
    return isFinite(price) && price > 0 ? price : 0;
  }

  function findBestAreaForComplex(apt, yyyymm, targetPyeong) {
    var areas = parseAreaList(apt["area_info"]);
    if (areas.length === 0) {
      return { index: 0, label: "--", pyeong: NaN, hasDeal: false, price: 0 };
    }
    var tgt = isFinite(Number(targetPyeong)) && Number(targetPyeong) > 0 ? Number(targetPyeong) : 34;

    var bestWithDeal = null;
    var bestFallback = null;

    for (var i = 0; i < areas.length; i++) {
      var a = areas[i];
      if (!isFinite(a.pyeong) || a.pyeong <= 0) continue;
      var price = getDealPriceAtDate(apt, a.index, yyyymm);
      var diff = Math.abs(a.pyeong - tgt);

      if (price > 0) {
        if (!bestWithDeal || diff < bestWithDeal.diff) {
          bestWithDeal = {
            index: a.index,
            label: a.label,
            pyeong: a.pyeong,
            hasDeal: true,
            price: price,
            diff: diff
          };
        }
      }
      if (!bestFallback || diff < bestFallback.diff) {
        bestFallback = {
          index: a.index,
          label: a.label,
          pyeong: a.pyeong,
          hasDeal: false,
          price: 0,
          diff: diff
        };
      }
    }

    if (bestWithDeal) return bestWithDeal;
    if (bestFallback) return bestFallback;
    return { index: 0, label: areas[0].label, pyeong: areas[0].pyeong, hasDeal: false, price: 0 };
  }

  function getBuildYear(apt, fallbackYear) {
    var raw = apt && apt["준공년월"] ? String(apt["준공년월"]) : "";
    var yr = Number(raw.substr(0, 4));
    if (isFinite(yr) && yr >= 1950 && yr <= 2040) return yr;
    var age = Number(apt && apt["준공년차"]);
    if (isFinite(age) && age >= 0) {
      return (fallbackYear || new Date().getFullYear()) - Math.round(age);
    }
    return fallbackYear || new Date().getFullYear();
  }

  /**
   * 거리 최우선(55%) + 신축성(25%) + 목표 세대수 유사도(20%) 스코어링
   */
  function scoreAndRankComplexes(complexes, options) {
    var opts = options || {};
    var currentYear = opts.currentYear || new Date().getFullYear();
    var targetHH = Number(opts.targetHouseholds) || 0; // 0이면 무관
    var targetPyeong = Number(opts.targetPyeong) || 34;
    var yyyymm = (opts.startYear || "2021") + (opts.startMonth || "07");
    var sortMode = opts.sortMode || "recommended";

    var wDist = targetHH > 0 ? 0.55 : 0.65;
    var wAge = targetHH > 0 ? 0.25 : 0.35;
    var wHH = targetHH > 0 ? 0.2 : 0;

    var scored = [];
    for (var i = 0; i < complexes.length; i++) {
      var apt = complexes[i];
      if (!apt) continue;
      var distKm = isFinite(Number(apt._distanceKm))
        ? Number(apt._distanceKm)
        : isFinite(Number(apt.distance))
        ? Number(apt.distance)
        : 99;
      var buildYear = getBuildYear(apt, currentYear);
      var ageYears = Math.max(0, currentYear - buildYear);
      var households = Number(apt["세대수"]) || 0;
      var isReconstruction = apt["매매타입"] === "재건축";

      var sDist = Math.exp(-distKm / 1.0);
      var sAge = Math.max(0, 1 - ageYears / 30);
      var sHH = 0;
      if (targetHH > 0 && households > 0) {
        sHH = Math.exp(-Math.abs(Math.log(households) - Math.log(targetHH)) / 0.7);
      }

      var rawScore = 100 * (wDist * sDist + wAge * sAge + wHH * sHH);
      var matchScore = Math.round(Math.max(0, Math.min(100, rawScore)));
      var bestArea = findBestAreaForComplex(apt, yyyymm, targetPyeong);

      var item = Object.assign({}, apt, {
        _distanceKm: distKm,
        _buildYear: buildYear,
        _ageYears: ageYears,
        _households: households,
        _isReconstruction: isReconstruction,
        _scoreDist: Math.round(sDist * 100),
        _scoreAge: Math.round(sAge * 100),
        _scoreHH: Math.round(sHH * 100),
        _matchScore: matchScore,
        _bestArea: bestArea
      });
      scored.push(item);
    }

    scored.sort(function (a, b) {
      if (sortMode === "distance") {
        return a._distanceKm - b._distanceKm;
      }
      if (sortMode === "newest") {
        if (b._buildYear !== a._buildYear) return b._buildYear - a._buildYear;
        return a._distanceKm - b._distanceKm;
      }
      if (sortMode === "name") {
        var na = String(a["아파트명"] || "");
        var nb = String(b["아파트명"] || "");
        return na < nb ? -1 : na > nb ? 1 : 0;
      }
      // default: recommended
      if (b._matchScore !== a._matchScore) return b._matchScore - a._matchScore;
      return a._distanceKm - b._distanceKm;
    });

    return scored;
  }

  /**
   * 자동 기본 비교단지 선정
   * - 재건축 제외 옵션 반영
   * - 기준시점 실거래가 존재 + 유효 평형 단지를 우선 채택
   */
  function selectDefaultComplexes(scoredList, count, excludeReconstruction) {
    var limit = count || 4;
    var pool = scoredList.filter(function (item) {
      if (excludeReconstruction && item._isReconstruction) return false;
      return true;
    });

    // 1차: 기준시점 거래가 있고 평형이 유효한 단지 중 추천점수 순
    var withDeal = pool.filter(function (item) {
      return item._bestArea && item._bestArea.hasDeal && isFinite(item._bestArea.pyeong);
    });
    withDeal.sort(function (a, b) {
      if (b._matchScore !== a._matchScore) return b._matchScore - a._matchScore;
      return a._distanceKm - b._distanceKm;
    });

    var selected = withDeal.slice(0, limit);

    // 2차: 부족할 경우 거래없는 상위 단지로 보충
    if (selected.length < limit) {
      var usedCodes = {};
      for (var i = 0; i < selected.length; i++) {
        usedCodes[selected[i]["검색코드"]] = true;
      }
      var rest = pool.filter(function (item) {
        return !usedCodes[item["검색코드"]];
      });
      rest.sort(function (a, b) {
        if (b._matchScore !== a._matchScore) return b._matchScore - a._matchScore;
        return a._distanceKm - b._distanceKm;
      });
      for (var j = 0; j < rest.length && selected.length < limit; j++) {
        selected.push(rest[j]);
      }
    }

    return selected;
  }

  /**
   * 단일 비교단지 적정 평단가 계산
   */
  function calculateComplexPrice(apt, params) {
    if (!apt) {
      return { valid: false, reason: "EMPTY" };
    }
    var startYear = String(params.startYear || "2021");
    var startMonth = String(params.startMonth || "07");
    var yyyymm = startYear + startMonth;
    var areaIdx = Number(params.areaIdx) || 0;
    var finalRatio = Number(params.finalRatio) || 0;
    var depMode = params.depMode || "DEP_default";
    var customDepRate = Number(params.customDepRate) || 3;

    var areas = parseAreaList(apt["area_info"]);
    var areaObj = areas[areaIdx] || areas[0] || { label: "--", pyeong: NaN };
    var basePrice = getDealPriceAtDate(apt, areaIdx, yyyymm);

    if (!basePrice || basePrice <= 0) {
      return {
        valid: false,
        reason: "NO_DEAL",
        basePrice: 0,
        areaLabel: areaObj.label,
        pyeong: areaObj.pyeong
      };
    }

    if (!isFinite(areaObj.pyeong) || areaObj.pyeong <= 0) {
      return {
        valid: false,
        reason: "INVALID_AREA",
        basePrice: basePrice,
        areaLabel: areaObj.label,
        pyeong: NaN
      };
    }

    var buildYear = getBuildYear(apt, Number(startYear));
    var depYears = Math.max(0, Number(startYear) - buildYear);
    var depFactor =
      depMode === "DEP_default"
        ? getHugDepFactor(depYears)
        : 1 + (depYears * customDepRate) / 100;

    var newBuildPrice = basePrice * depFactor;
    var adjustedPrice = newBuildPrice * (1 + finalRatio / 100);
    var pricePerPyeong = adjustedPrice / areaObj.pyeong;

    if (!isFinite(pricePerPyeong) || pricePerPyeong <= 0) {
      return {
        valid: false,
        reason: "CALC_ERROR",
        basePrice: basePrice,
        areaLabel: areaObj.label,
        pyeong: areaObj.pyeong
      };
    }

    return {
      valid: true,
      basePrice: basePrice,
      buildYear: buildYear,
      depYears: depYears,
      depFactor: depFactor,
      depPct: (depFactor - 1) * 100,
      newBuildPrice: newBuildPrice,
      finalRatio: finalRatio,
      adjustedPrice: adjustedPrice,
      pyeong: areaObj.pyeong,
      areaLabel: areaObj.label,
      pricePerPyeong: Number(pricePerPyeong.toFixed(2)),
      matchScore: apt._matchScore || 50
    };
  }

  /**
   * 비교단지 결과 종합 집계 (단순평균 / 유사도 가중평균)
   */
  function aggregateResults(slotResults, avgMode) {
    var mode = avgMode || "simple";
    var validItems = [];
    for (var i = 0; i < slotResults.length; i++) {
      var r = slotResults[i];
      if (r && r.enabled !== false && r.valid && isFinite(r.pricePerPyeong) && r.pricePerPyeong > 0) {
        validItems.push(r);
      }
    }

    if (validItems.length === 0) {
      return {
        validCount: 0,
        avgPyPrice: 0,
        minPyPrice: 0,
        maxPyPrice: 0,
        stdDev: 0,
        errorMarginPct: 0,
        mode: mode
      };
    }

    var minVal = Infinity;
    var maxVal = -Infinity;
    var weightedSum = 0;
    var weightTotal = 0;
    var simpleSum = 0;

    for (var j = 0; j < validItems.length; j++) {
      var val = validItems[j].pricePerPyeong;
      var w = Math.max(1, Number(validItems[j].matchScore) || 50);
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
      simpleSum += val;
      weightedSum += val * w;
      weightTotal += w;
    }

    var avgPyPrice =
      mode === "weighted" && weightTotal > 0
        ? weightedSum / weightTotal
        : simpleSum / validItems.length;

    // 합리적 오차범위 산출 (이상치에 강한 MAD 기반 로버스트 표준오차, 시공사 허용 한계 1.5% ~ 5.0% 이내)
    var variance = 0;
    if (validItems.length >= 2) {
      if (mode === "weighted" && weightTotal > 0) {
        for (var v1 = 0; v1 < validItems.length; v1++) {
          var w1 = Math.max(1, Number(validItems[v1].matchScore) || 50);
          var diff1 = validItems[v1].pricePerPyeong - avgPyPrice;
          variance += w1 * diff1 * diff1;
        }
        variance = variance / weightTotal;
      } else {
        for (var v2 = 0; v2 < validItems.length; v2++) {
          var diff2 = validItems[v2].pricePerPyeong - avgPyPrice;
          variance += diff2 * diff2;
        }
        variance = variance / validItems.length;
      }
    }
    var stdDev = Math.sqrt(Math.max(0, variance));
    var errorMarginPct = 5.0;
    if (validItems.length >= 2 && avgPyPrice > 0) {
      var sortedPrices = [];
      for (var pIdx = 0; pIdx < validItems.length; pIdx++) {
        sortedPrices.push(validItems[pIdx].pricePerPyeong);
      }
      sortedPrices.sort(function (a, b) {
        return a - b;
      });
      var midIdx = Math.floor(sortedPrices.length / 2);
      var medianPrice =
        sortedPrices.length % 2 === 1
          ? sortedPrices[midIdx]
          : (sortedPrices[midIdx - 1] + sortedPrices[midIdx]) / 2;

      var absDevs = [];
      for (var dIdx = 0; dIdx < sortedPrices.length; dIdx++) {
        absDevs.push(Math.abs(sortedPrices[dIdx] - medianPrice));
      }
      absDevs.sort(function (a, b) {
        return a - b;
      });
      var mad =
        absDevs.length % 2 === 1
          ? absDevs[midIdx]
          : (absDevs[midIdx - 1] + absDevs[midIdx]) / 2;

      // MAD 기반 로버스트 표준편차 (정규분포 일관성 계수 1.4826), MAD가 0이면 일반 stdDev 사용
      var robustSigma = mad > 0 ? 1.4826 * mad : stdDev;
      var robustSe = robustSigma / Math.sqrt(validItems.length);
      var rawMargin = ((0.84 * robustSe) / avgPyPrice) * 100;
      errorMarginPct = Math.max(1.5, Math.min(5.0, rawMargin));
    }

    return {
      validCount: validItems.length,
      avgPyPrice: Number(avgPyPrice.toFixed(2)),
      minPyPrice: Number(minVal.toFixed(2)),
      maxPyPrice: Number(maxVal.toFixed(2)),
      stdDev: Number(stdDev.toFixed(2)),
      errorMarginPct: Number(errorMarginPct.toFixed(1)),
      mode: mode
    };
  }

  /**
   * Forecast_Base.json 로더 (카테고리 명칭 매칭 + 메모리 캐시)
   */
  function loadForecastData() {
    if (_forecastCache) {
      return Promise.resolve(_forecastCache);
    }
    return fetch("../biz/Forecast_Base.json")
      .then(function (res) {
        if (!res.ok) throw new Error("Forecast_Base HTTP " + res.status);
        return res.json();
      })
      .then(function (json) {
        var byCategory = {};
        if (json && Array.isArray(json.data)) {
          for (var i = 0; i < json.data.length; i++) {
            var row = json.data[i];
            if (row && row.Category && row.Category !== "NA") {
              byCategory[row.Category] = row;
            }
          }
        }
        _forecastCache = byCategory;
        return byCategory;
      });
  }

  /**
   * Apt_sales_price_monthly.json 로더 (메모리 캐시)
   */
  function loadKoreaRegionMonthly() {
    if (_regionMonthlyCache) {
      return Promise.resolve(_regionMonthlyCache);
    }
    return fetch("./Apt_sales_price_monthly.json")
      .then(function (res) {
        if (!res.ok) throw new Error("Apt_sales_price_monthly HTTP " + res.status);
        return res.json();
      })
      .then(function (json) {
        _regionMonthlyCache = json && Array.isArray(json.data) ? json.data : [];
        return _regionMonthlyCache;
      });
  }

  function getLatestCPIValue(cpiObj) {
    if (!cpiObj || typeof cpiObj !== "object") return 0;
    var vals = Object.values(cpiObj);
    for (var j = vals.length - 1; j > 0; j--) {
      var n = Number(vals[j]);
      if (vals[j] !== "NA" && vals[j] !== null && vals[j] !== "" && isFinite(n)) {
        return Number(n.toFixed(2));
      }
    }
    return 0;
  }

  function getLatestHousingRate(obj, isRegionMonthly, startYear, startMonth, startQuater) {
    if (!obj || typeof obj !== "object") return 0;
    var baseRaw = isRegionMonthly
      ? obj[String(startYear) + String(startMonth)]
      : obj[String(startYear) + "-" + String(startQuater)];
    var baseNum = Number(baseRaw);
    if (baseRaw == null || baseRaw === "NA" || baseRaw === "" || !isFinite(baseNum) || baseNum <= 0) {
      return 0;
    }

    if (isRegionMonthly) {
      var monthKeys = Object.keys(obj)
        .filter(function (k) {
          return /^\d{6}$/.test(k);
        })
        .sort();
      for (var m = monthKeys.length - 1; m >= 0; m--) {
        var mv = Number(obj[monthKeys[m]]);
        if (obj[monthKeys[m]] != null && obj[monthKeys[m]] !== "NA" && isFinite(mv) && mv > 0) {
          return Number(((mv / baseNum - 1) * 100).toFixed(2));
        }
      }
      return 0;
    }

    var vals = Object.values(obj);
    for (var j = vals.length - 1; j > 0; j--) {
      var qv = Number(vals[j]);
      if (vals[j] !== "NA" && vals[j] !== null && vals[j] !== "" && isFinite(qv) && qv > 0) {
        return Number(((qv / baseNum - 1) * 100).toFixed(2));
      }
    }
    return 0;
  }

  /**
   * 대상 시군구 + 인접 시군구 중 가까운 순으로 조회할 지역 목록 선별
   */
  function getTargetRegionsForQuery(subRegionCode, maxNearby) {
    var result = [{ code: subRegionCode, name: subRegionCode, dist: 0 }];
    if (typeof nearby_findings === "undefined" || !Array.isArray(nearby_findings)) {
      return result;
    }
    for (var i = 0; i < nearby_findings.length; i++) {
      if (nearby_findings[i][1] === subRegionCode) {
        result[0].name = nearby_findings[i][0];
        var nearList = (nearby_findings[i][3] || []).slice();
        nearList.sort(function (a, b) {
          return (Number(a[2]) || 999) - (Number(b[2]) || 999);
        });
        var take = Math.min(nearList.length, maxNearby || 6);
        for (var k = 0; k < take; k++) {
          result.push({ code: nearList[k][1], name: nearList[k][0], dist: Number(nearList[k][2]) || 0 });
        }
        break;
      }
    }
    return result;
  }

  function queryRtdbRegionByLatRange(regionCode, minLat, maxLat, timeoutMs) {
    return new Promise(function (resolve) {
      if (typeof firebase === "undefined" || !firebase.database) {
        resolve({ ok: false, items: [] });
        return;
      }
      var settled = false;
      var timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          resolve({ ok: false, items: [] });
        }
      }, timeoutMs || 5500);

      try {
        firebase
          .database()
          .ref("complex_info/" + regionCode)
          .orderByChild("Y")
          .startAt(minLat)
          .endAt(maxLat)
          .once("value")
          .then(function (snap) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            var val = snap.val();
            if (!val) {
              resolve({ ok: true, items: [] });
              return;
            }
            var items = [];
            var keys = Object.keys(val);
            for (var i = 0; i < keys.length; i++) {
              var obj = val[keys[i]];
              if (obj && typeof obj === "object") {
                if (!obj["검색코드"]) obj["검색코드"] = keys[i];
                obj._regionCode = regionCode;
                items.push(obj);
              }
            }
            resolve({ ok: true, items: items });
          })
          .catch(function () {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve({ ok: false, items: [] });
          });
      } catch (e) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve({ ok: false, items: [] });
        }
      }
    });
  }

  function fetchStaticRegionJson(regionCode) {
    if (_staticRegionCache[regionCode]) {
      return Promise.resolve(_staticRegionCache[regionCode]);
    }
    return fetch("../" + CURRENT_MONTH + "/" + regionCode + ".json")
      .then(function (res) {
        if (!res.ok) return [];
        return res.json();
      })
      .then(function (json) {
        var list = json && Array.isArray(json.data) ? json.data : [];
        for (var i = 0; i < list.length; i++) {
          list[i]._regionCode = regionCode;
        }
        _staticRegionCache[regionCode] = list;
        return list;
      })
      .catch(function () {
        return [];
      });
  }

  function dedupeAndSortByDistance(rawItems, lat, lng, limit) {
    var seen = {};
    var unique = [];
    for (var i = 0; i < rawItems.length; i++) {
      var item = rawItems[i];
      if (!item) continue;
      var code = String(item["검색코드"] || item["아파트명"] + "_" + item["Y"] + "_" + item["X"]);
      if (seen[code]) continue;
      seen[code] = true;
      var dist = haversineKm(lat, lng, item["Y"], item["X"]);
      if (!isFinite(dist) || dist >= 999) continue;
      item._distanceKm = dist;
      item.distance = dist;
      unique.push(item);
    }
    unique.sort(function (a, b) {
      return a._distanceKm - b._distanceKm;
    });
    return unique.slice(0, limit || 100);
  }

  /**
   * 초고속 주변 단지 100개 로더
   * 1순위: Firebase RTDB complex_info/{region} 위도(Y) 범위 병렬 쿼리 (1차 ±2.4km → 부족 시 ±6km)
   * 2순위 폴백: 정적 JSON 병렬 로드 + 메모리 캐시
   */
  function loadNearbyComplexes(params) {
    var subRegionCode = params.subRegionCode;
    var lat = Number(params.lat);
    var lng = Number(params.lng);
    var limit = params.limit || 100;
    var onProgress = typeof params.onProgress === "function" ? params.onProgress : function () {};

    var cacheKey = subRegionCode + "_" + lat.toFixed(3) + "_" + lng.toFixed(3) + "_" + limit;
    if (_rtdbQueryCache[cacheKey]) {
      return Promise.resolve({
        source: _rtdbQueryCache[cacheKey].source,
        items: _rtdbQueryCache[cacheKey].items.slice()
      });
    }

    var regionsToQuery = getTargetRegionsForQuery(subRegionCode, 6);
    onProgress("주변 단지 정보 불러오는 중...");

    // 1차 RTDB 위도 범위 병렬 쿼리 (±0.022° ≈ ±2.4km)
    var runRtdbPass = function (deltaLat) {
      var minLat = lat - deltaLat;
      var maxLat = lat + deltaLat;
      var promises = regionsToQuery.map(function (r) {
        return queryRtdbRegionByLatRange(r.code, minLat, maxLat, 5500);
      });
      return Promise.all(promises).then(function (results) {
        var anyOk = false;
        var merged = [];
        for (var i = 0; i < results.length; i++) {
          if (results[i].ok) anyOk = true;
          if (results[i].items.length > 0) {
            merged = merged.concat(results[i].items);
          }
        }
        return { anyOk: anyOk, merged: merged };
      });
    };

    var runStaticFallback = function () {
      onProgress("주변 단지 정보 불러오는 중...");
      var promises = regionsToQuery.map(function (r) {
        return fetchStaticRegionJson(r.code);
      });
      return Promise.all(promises).then(function (lists) {
        var merged = [];
        for (var i = 0; i < lists.length; i++) {
          merged = merged.concat(lists[i]);
        }
        var top = dedupeAndSortByDistance(merged, lat, lng, limit);
        _rtdbQueryCache[cacheKey] = { source: "static", items: top };
        return { source: "static", items: top.slice() };
      });
    };

    return runRtdbPass(0.022).then(function (pass1) {
      if (!pass1.anyOk) {
        return runStaticFallback();
      }
      var top1 = dedupeAndSortByDistance(pass1.merged, lat, lng, limit);
      if (top1.length >= 30) {
        _rtdbQueryCache[cacheKey] = { source: "rtdb", items: top1 };
        return { source: "rtdb", items: top1.slice() };
      }
      // 반경 내 후보가 적으면 ±0.06° (약 ±6.6km)로 2차 확장
      onProgress("주변 단지 정보 불러오는 중...");
      return runRtdbPass(0.06).then(function (pass2) {
        var top2 = dedupeAndSortByDistance(pass2.merged, lat, lng, limit);
        if (top2.length > 0) {
          _rtdbQueryCache[cacheKey] = { source: "rtdb", items: top2 };
          return { source: "rtdb", items: top2.slice() };
        }
        return runStaticFallback();
      });
    });
  }

  function getManualHtml() {
    return (
      "<div class='pc-manual-body'>" +
        "<div class='pc-m-sec'>" +
          "<h3 class='pc-m-h3'><span class='pc-step-num'>0</span> 분양가 GENERATOR 핵심 원리</h3>" +
          "<p style='margin:0 0 8px;'>신규 분양 예정 단지의 적정 분양가는 <strong>주변 유사 아파트의 과거 기준시점 실거래가</strong>를 출발점으로 삼아, <strong>① 신축 가치로 감가 역보정</strong>하고 <strong>② 현재까지의 시장 상승률</strong>을 반영한 뒤 평당 가격으로 환산하여 산출합니다.</p>" +
          "<div class='pc-m-formula'>" +
            "<div class='pc-m-fbox'><strong>① 기준 매매가</strong><span>선택 시점 실거래가</span></div>" +
            "<span class='pc-m-farrow'>×</span>" +
            "<div class='pc-m-fbox'><strong>② 신축 환산</strong><span>건물 연차 감가 역보정</span></div>" +
            "<span class='pc-m-farrow'>×</span>" +
            "<div class='pc-m-fbox'><strong>③ 상승 반영</strong><span>주택상승 + CPI + 가중치</span></div>" +
            "<span class='pc-m-farrow'>÷ 평형 =</span>" +
            "<div class='pc-m-fbox final'><strong>적정 평단가</strong><span>비교단지 평균 산출</span></div>" +
          "</div>" +
          "<div class='pc-m-diagram'>" +
            "<div style='font-size:calc(0.74rem - var(--pc-font-reduction, 0px));font-weight:700;color:#162235;margin-bottom:6px;'>화면 구성 한눈에 보기</div>" +
            "<div style='background:#ffffff;border:1px solid #cbd5e1;border-radius:4px;padding:7px 10px;margin-bottom:8px;font-size:calc(0.74rem - var(--pc-font-reduction, 0px));'>" +
              "<strong>상단 고정 요약 바:</strong> [시/도, 시/군/구] / <strong>추천 평단가</strong> / 목표 평형 예상 분양가 / 최저~최고 범위 / <strong>12~60평 예상가 스트립 + 맞춤 평형</strong>" +
            "</div>" +
            "<div class='pc-m-ui-mock'>" +
              "<div class='pc-m-mock-box'>" +
                "<div class='pc-m-mock-title'><span class='pc-step-num' style='width:18px;height:18px;font-size:calc(0.68rem - var(--pc-font-reduction, 0px));'>1</span> 사업지 위치 지도</div>" +
                "<div style='color:#475569;'>• 주소/단지명 검색 및 빨간 핀 이동<br>• 지도 상단 <strong>재계산 버튼</strong>으로 주변 100개 단지 탐색<br>• 파란 캡슐(선택) / 회색 캡슐(후보) 클릭해 추가, 제거</div>" +
              "</div>" +
              "<div style='display:flex;flex-direction:column;gap:8px;'>" +
                "<div class='pc-m-mock-box'>" +
                  "<div class='pc-m-mock-title'><span class='pc-step-num' style='width:18px;height:18px;font-size:calc(0.68rem - var(--pc-font-reduction, 0px));'>2</span> 단지 조건, 시장 환경, 건물 감가</div>" +
                  "<div style='color:#475569;'>목표 세대수, 재건축 제외, 기준시점, 주택가격상승률, CPI, 임의가중치, HUG/직접 감가 설정</div>" +
                "</div>" +
                "<div class='pc-m-mock-box'>" +
                  "<div class='pc-m-mock-title'><span class='pc-step-num' style='width:18px;height:18px;font-size:calc(0.68rem - var(--pc-font-reduction, 0px));'>3</span> 비교 단지 설정 (최대 6개) + <span class='pc-step-num' style='width:18px;height:18px;font-size:calc(0.68rem - var(--pc-font-reduction, 0px));'>4</span> 평단가 분포</div>" +
                  "<div style='color:#475569;'>리얼랭커스 RANK, 유사도, 체크박스 일시 제외, 단계별 계산 근거(i 툴팁), 최저~최고 분포 차트</div>" +
                "</div>" +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +

        "<div class='pc-m-sec'>" +
          "<h3 class='pc-m-h3'><span class='pc-step-num'>1</span> 사업지 위치 지정 및 주변 단지 탐색</h3>" +
          "<ol class='pc-m-list'>" +
            "<li><strong>지역 선택 또는 주소 검색</strong>: 상단 시/도, 시/군/구 드롭다운을 선택하거나, 지도 검색창에 분양 예정지의 도로명 주소, 동 이름, 인근 단지명을 입력합니다.</li>" +
            "<li><strong>사업지 핀 미세 조정</strong>: 지도의 원하는 지점을 클릭하면 빨간 핀이 이동하고, 지도 상단 중앙의 <strong>[선택한 핀 위치로 분양가 계산하기]</strong> 버튼이 빨간색으로 활성화됩니다.</li>" +
            "<li><strong>주변 100개 단지 탐색</strong>: 버튼을 누르면 해당 좌표에서 가장 가까운 100개 단지를 불러와 <strong>거리 최우선(55%) + 신축성(25%) + 목표 세대수 유사도(20%)</strong> 기준으로 유사도를 계산하고 상위 4개 유효 단지를 자동 선정합니다.</li>" +
            "<li><strong>지도 캡슐 인터랙션</strong>: 회색 캡슐(후보)이나 파란 캡슐(선택됨)에 마우스를 올리면 요약 정보가 표시되고, <strong>클릭</strong>하면 [비교단지로 추가 / 제거] 버튼으로 표본을 즉시 조정할 수 있습니다.</li>" +
          "</ol>" +
        "</div>" +

        "<div class='pc-m-sec'>" +
          "<h3 class='pc-m-h3'><span class='pc-step-num'>2</span> 각 설정의 의미와 최종 분양가에 미치는 영향</h3>" +
          "<table class='pc-m-table'>" +
            "<thead><tr><th style='width:125px;'>설정 항목</th><th>의미 및 역할</th><th style='width:185px;'>최종 분양가 영향</th></tr></thead>" +
            "<tbody>" +
              "<tr>" +
                "<td><strong>목표 세대수</strong><br>(300~1,000+ / 무관)</td>" +
                "<td>분양 예정 단지의 규모입니다. 입력한 세대수와 비슷한 규모의 주변 단지에 높은 유사도 점수를 부여합니다. (<code>무관</code> 선택 시 거리 65%, 신축성 35%로 재배분)</td>" +
                "<td><span class='pc-m-impact-var'>비교 표본 변경</span><br>대단지일수록 대단지 시세가 반영되어 단가가 높아지는 경향</td>" +
              "</tr>" +
              "<tr>" +
                "<td><strong>재건축 제외</strong></td>" +
                "<td>매매타입이 '재건축'인 단지를 자동선정에서 제외합니다. 재건축 단지는 미래 가치 프리미엄이 섞여 있어 일반 신축 분양가 기준을 왜곡할 수 있습니다.</td>" +
                "<td><span class='pc-m-impact-var'>이상치 왜곡 방지</span><br>해제 시 고가 재건축 단지가 포함되어 분양가가 과대 산정될 수 있음</td>" +
              "</tr>" +
              "<tr>" +
                "<td><strong>기준시점</strong><br>(1/3/5/7/10년전)</td>" +
                "<td>비교단지의 실거래가를 조회할 기준 연월입니다. 기본값은 <strong>3년전</strong>이며, 해당 시점부터 최신까지의 시세 상승률이 자동 계산됩니다.</td>" +
                "<td><span class='pc-m-impact-var'>기준가 + 상승률 동시 변동</span><br>특정 시점에 '거래없음'이 많으면 시점이나 평형을 조정하세요.</td>" +
              "</tr>" +
              "<tr>" +
                "<td><strong>주택가격상승률</strong><br>(지역/KR/OECD/US)</td>" +
                "<td>선택한 기준시점 대비 현재까지의 주택가격 변동률입니다. 기본값은 선택 시군구의 월별 아파트 매매지수 상승률입니다.</td>" +
                "<td><span class='pc-m-impact-up'>양(+)의 비례 영향</span><br>상승률이 1%p 오르면 최종 분양가도 약 1% 상승</td>" +
              "</tr>" +
              "<tr>" +
                "<td><strong>인플레이션 (CPI)</strong></td>" +
                "<td>한국/OECD/미국 소비자물가 상승률(또는 직접설정)을 반영해 건축비, 자재비, 물가 상승분을 보정합니다.</td>" +
                "<td><span class='pc-m-impact-up'>양(+)의 비례 영향</span><br>CPI가 높을수록 신축 분양가 산출액 상승</td>" +
              "</tr>" +
              "<tr>" +
                "<td><strong>임의가중치</strong><br>(-15% ~ +15%)</td>" +
                "<td>입지 호재, 브랜드 프리미엄, 분양가 상한제 할인율 등 정성적 요인을 슬라이더로 직접 가감하는 시뮬레이션 변수입니다.</td>" +
                "<td><span class='pc-m-impact-up'>직접 가감 반영</span><br>예: 분양가 상한제 -10% 또는 하이엔드 브랜드 +5% 테스트</td>" +
              "</tr>" +
              "<tr>" +
                "<td><strong>건물 감가</strong><br>(HUG / 직접설정)</td>" +
                "<td>구축 비교단지의 가격을 <strong>기준시점 신축 가격</strong>으로 역보정합니다. HUG 기본값은 5년 이하 100% ~ 20년 이상 155.71%를 적용하며, <code>?</code> 버튼으로 연차별 계수를 확인할 수 있습니다.</td>" +
                "<td><span class='pc-m-impact-up'>감가율 ↑ → 분양가 ↑</span><br>연차가 오래된 구축일수록 신축 환산 시 더 크게 상향 보정됨</td>" +
              "</tr>" +
            "</tbody>" +
          "</table>" +
        "</div>" +

        "<div class='pc-m-sec'>" +
          "<h3 class='pc-m-h3'><span class='pc-step-num'>3</span> 비교 단지 카드 및 결과 해석 팁</h3>" +
          "<ul class='pc-m-list'>" +
            "<li><strong>리얼랭커스 RANK 뱃지</strong>: 카드 좌측의 <code>RANK S+/S/A/B/C</code>는 리얼랭커스 종합 입지 가치 등급입니다. 분양 예정지와 입지 급지가 비슷한 단지를 고를수록 정확도가 높아집니다.</li>" +
            "<li><strong>체크박스 일시 제외</strong>: 특정 비교단지가 지나치게 높거나 낮아 평균을 흔들 때, 단지를 지우지 않고 좌측 체크박스만 해제해 즉시 제외한 결과를 비교해 볼 수 있습니다.</li>" +
            "<li><strong>단계별 계산 근거 (i 툴팁)</strong>: 각 카드의 <code>기준매매가 &gt; 신축환산 &gt; 상승반영</code> 옆 <code>i</code> 아이콘에 마우스를 올리면 해당 금액이 나온 근거 문장을 바로 확인할 수 있습니다.</li>" +
            "<li><strong>단순평균 vs 유사도 가중</strong>: 상단 요약 바에서 전환할 수 있습니다. 모바일에서는 요약 카드의 <strong>평균 방식 · 맞춤 평형</strong>을 펼쳐 설정합니다. <strong>단순평균</strong>은 선택 단지를 동일 비중으로 평균하고, <strong>유사도 가중</strong>은 거리, 신축, 세대수 유사도가 높은 단지에 더 큰 비중을 둡니다.</li>" +
            "<li><strong>평형별 분양가 스트립 &amp; 분포 차트</strong>: 상단 12~60평 카드를 클릭하면 해당 평형이 목표 평형으로 강조되며, 하단 4번 분포 그래프로 표본 간 편차(최저~최고)를 한눈에 점검할 수 있습니다.</li>" +
            "<li><strong>모바일 이미지 저장</strong>: 카메라 버튼으로 이미지를 생성합니다. iOS에서 미리보기가 나타나면 저장 / 공유 버튼을 누르거나 이미지를 길게 눌러 사진에 저장하세요.</li>" +
          "</ul>" +
          "<div class='pc-m-callout'>" +
            "<strong>실무 활용 팁:</strong> 먼저 기본 추천 4개 단지로 시세를 확인한 뒤, <strong>① 입지 급지(RANK)가 비슷한 신축, 준신축 단지</strong> 위주로 4~6개를 구성하고, <strong>② 상단 카메라(A4 가로 이미지) / PDF(A4 세로 상세 리포트)</strong> 버튼으로 시나리오별 분양가 리포트를 즉시 출력해 의사결정 근거로 활용하세요." +
          "</div>" +
        "</div>" +

        "<div class='pc-m-sec'>" +
          "<h3 class='pc-m-h3'><span class='pc-step-num'>4</span> 적정 오차범위 (±1.5% ~ ±5.0%) 산출 근거</h3>" +
          "<p style='margin:0 0 8px;'>상단 요약 바의 추천 평단가 우측에 표시되는 <strong>오차범위(±%)</strong>는 임의의 고정값이 아니라, 선택된 비교단지 평단가 분포의 통계적 산포와 분양 실무 허용 한계를 결합해 산출합니다.</p>" +
          "<div class='pc-m-formula'>" +
            "<div class='pc-m-fbox'><strong>① MAD 산출</strong><span>중앙값 절대편차</span></div>" +
            "<span class='pc-m-farrow'>→</span>" +
            "<div class='pc-m-fbox'><strong>② 로버스트 표준오차</strong><span>1.4826 × MAD ÷ √n</span></div>" +
            "<span class='pc-m-farrow'>→</span>" +
            "<div class='pc-m-fbox'><strong>③ 상대 오차율</strong><span>0.84 × SE ÷ 평균가</span></div>" +
            "<span class='pc-m-farrow'>→</span>" +
            "<div class='pc-m-fbox final'><strong>±1.5% ~ ±5.0%</strong><span>실무 허용 한계 보정</span></div>" +
          "</div>" +
          "<ul class='pc-m-list' style='margin-top:8px;'>" +
            "<li><strong>이상치(Outlier) 왜곡 방지</strong>: 일반 표준편차는 원거리 고가 단지 1개만 섞여도 오차가 크게 튀는 단점이 있습니다. 중앙값 절대편차(MAD) 기반 로버스트 추정치를 사용해 극단적 이상치에 흔들리지 않는 안정적인 오차범위를 계산합니다.</li>" +
            "<li><strong>실무 허용 구간 (±1.5% ~ ±5.0%)</strong>: 실거래가 표본의 동, 층, 향별 기본 편차를 고려해 최소 하한을 <code>±1.5%</code>로 두고, 시공사 및 시행사 분양가 심사에서 수용 가능한 최대 오차 한계인 <code>±5.0%</code> 이내로 상한을 제한합니다. (단일 비교단지 선택 시 표본 부족을 반영해 <code>±5.0%</code> 적용)</li>" +
            "<li><strong>리포트 시나리오 연동</strong>: 산출된 오차범위는 A4 가로 요약 이미지 및 A4 세로 PDF 리포트의 <strong>공격적 시나리오(+오차%)</strong>와 <strong>보수적 시나리오(-오차%)</strong> 기준 가격에 그대로 반영됩니다.</li>" +
          "</ul>" +
        "</div>" +
      "</div>"
    );
  }

  function closeGuideOverlay() {
    if (typeof document === "undefined") return;
    var existing = document.getElementById("pcGuideOverlay");
    if (existing) existing.remove();
    if (_guideEscHandler) {
      document.removeEventListener("keydown", _guideEscHandler);
      _guideEscHandler = null;
    }
    if (_guideResizeHandler) {
      window.removeEventListener("resize", _guideResizeHandler);
      _guideResizeHandler = null;
    }
  }

  var _guideEscHandler = null;
  var _guideResizeHandler = null;

  function openGuideOverlay(items) {
    if (typeof document === "undefined") return;
    if (document.getElementById("pcGuideOverlay")) {
      closeGuideOverlay();
      return;
    }

    var overlay = document.createElement("div");
    overlay.id = "pcGuideOverlay";
    overlay.className = "pc-guide-overlay";
    overlay.onclick = closeGuideOverlay;

    var banner = document.createElement("div");
    banner.className = "pc-guide-banner";
    banner.textContent = "화면 아무 곳이나 클릭하거나 ESC를 누르면 가이드가 닫힙니다";
    overlay.appendChild(banner);

    var vw = window.innerWidth;
    var vh = window.innerHeight;

    for (var i = 0; i < items.length; i++) {
      var cfg = items[i];
      var el = document.querySelector(cfg.selector);
      if (!el) continue;
      var rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (rect.bottom < 0 || rect.top > vh) continue;

      // 현재 뷰포트 안에 실제로 보이는 영역(visibleRect) 계산
      var vLeft = Math.max(4, rect.left);
      var vTop = Math.max(4, rect.top);
      var vRight = Math.min(vw - 4, rect.right);
      var vBottom = Math.min(vh - 4, rect.bottom);
      var vWidth = Math.max(0, vRight - vLeft);
      var vHeight = Math.max(0, vBottom - vTop);
      if (vWidth < 20 || vHeight < 20) continue;

      // 하이라이트 테두리 (가시 영역에 정확히 맞춤)
      var ring = document.createElement("div");
      ring.className = "pc-guide-ring";
      ring.style.left = Math.max(2, vLeft - 2) + "px";
      ring.style.top = Math.max(2, vTop - 2) + "px";
      ring.style.width = Math.min(vw - 4, vWidth + 4) + "px";
      ring.style.height = Math.min(vh - 4, vHeight + 4) + "px";
      overlay.appendChild(ring);

      // 말풍선 카드 생성 후 실제 렌더 크기 측정
      var callout = document.createElement("div");
      callout.className = "pc-guide-callout";
      var maxW = Math.min(cfg.maxWidth || 320, vw - 24);
      callout.style.maxWidth = maxW + "px";
      callout.innerHTML =
        "<div class='pc-guide-callout-title'><span class='pc-guide-num'>" + (i + 1) + "</span>" + cfg.title + "</div>" +
        "<div class='pc-guide-callout-desc'>" + cfg.desc + "</div>";
      callout.style.left = "0px";
      callout.style.top = "0px";
      overlay.appendChild(callout);

      var cw = callout.offsetWidth;
      var ch = callout.offsetHeight;

      var pos = cfg.pos || "visible-center";
      var leftPos = vLeft + (vWidth - cw) / 2;
      var topPos = vTop + (vHeight - ch) / 2;

      if (pos === "inside-left") {
        leftPos = vLeft + 14;
        topPos = vTop + Math.max(4, (vHeight - ch) / 2);
      } else if (pos === "inside-right") {
        leftPos = vRight - cw - 14;
        topPos = vTop + Math.max(4, (vHeight - ch) / 2);
      } else if (pos === "inside-top-center") {
        leftPos = vLeft + (vWidth - cw) / 2;
        topPos = vTop + 14;
      } else if (pos === "below") {
        leftPos = vLeft + (vWidth - cw) / 2;
        topPos = vBottom + 8;
      }

      // 뷰포트 안전 경계 보정
      leftPos = Math.max(10, Math.min(leftPos, vw - cw - 10));
      topPos = Math.max(48, Math.min(topPos, vh - ch - 10));

      callout.style.left = Math.round(leftPos) + "px";
      callout.style.top = Math.round(topPos) + "px";
    }

    document.body.appendChild(overlay);

    _guideEscHandler = function (e) {
      if (e.key === "Escape") closeGuideOverlay();
    };
    _guideResizeHandler = function () {
      closeGuideOverlay();
    };
    document.addEventListener("keydown", _guideEscHandler);
    window.addEventListener("resize", _guideResizeHandler);
  }

  return {
    CURRENT_MONTH: CURRENT_MONTH,
    HUG_DEP_TABLE: HUG_DEP_TABLE,
    getManualHtml: getManualHtml,
    openGuideOverlay: openGuideOverlay,
    closeGuideOverlay: closeGuideOverlay,
    getHugDepFactor: getHugDepFactor,
    haversineKm: haversineKm,
    getQuarterFromMonth: getQuarterFromMonth,
    formatEok: formatEok,
    formatWonToEok: formatWonToEok,
    formatDistance: formatDistance,
    getSubRegionListByCode: getSubRegionListByCode,
    parseAreaList: parseAreaList,
    getDealPriceAtDate: getDealPriceAtDate,
    findBestAreaForComplex: findBestAreaForComplex,
    getBuildYear: getBuildYear,
    scoreAndRankComplexes: scoreAndRankComplexes,
    selectDefaultComplexes: selectDefaultComplexes,
    calculateComplexPrice: calculateComplexPrice,
    aggregateResults: aggregateResults,
    loadForecastData: loadForecastData,
    loadKoreaRegionMonthly: loadKoreaRegionMonthly,
    getLatestCPIValue: getLatestCPIValue,
    getLatestHousingRate: getLatestHousingRate,
    loadNearbyComplexes: loadNearbyComplexes
  };
});
