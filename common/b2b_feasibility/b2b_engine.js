/**
 * RealRankus B2B 분양성 실시간 평가 / 필터링 / 정렬 / CSV 내보내기 엔진
 * - 05_BIZ_valuation_Doosan.py 평가 로직을 클라이언트에서 100% 실시간 계산
 * - Biz 최신 로우데이터(BIZ_Valuated_YYYYMM.json) + Doosan JSON 스키마 모두 호환
 */
(function (root) {
  "use strict";

  var Config = (typeof module !== "undefined" && module.exports)
    ? require("./b2b_config.js")
    : root.B2BConfig;

  function clamp(val, min, max) {
    if (!Number.isFinite(val)) return min;
    return Math.max(min, Math.min(max, val));
  }

  function toNum(val, fallback) {
    var n = Number(val);
    return Number.isFinite(n) ? n : (fallback !== undefined ? fallback : 0);
  }

  function getGrade(score, th) {
    if (score === null || score === undefined || !Number.isFinite(score) || score < 0) {
      return "정보없음";
    }
    if (score > th.cutVeryGood) return "매우좋음";
    if (score > th.cutGood) return "좋음";
    if (score > th.cutNormal) return "보통";
    if (score > th.cutBad) return "나쁨";
    return "매우나쁨";
  }

  // 1. 인구 점수 (05_BIZ_valuation_Doosan.py get_pop_score 기반)
  function calcPopMetric(row, th) {
    var popInfo = Array.isArray(row["인구정보"]) ? row["인구정보"] : [[0, 0, 0]];
    var popRates = Array.isArray(row["인구상승률"]) ? row["인구상승률"] : [0, 0, 0, 0, 0, 0];
    var totalPop = toNum(popInfo[0] && popInfo[0][0], 0);
    var houseCnt = toNum(popInfo[0] && popInfo[0][1], 0);
    var popPerHouse = toNum(popInfo[0] && popInfo[0][2], 0);

    var rateIdx = th.popRatePeriod === "1y" ? 3 : (th.popRatePeriod === "5y" ? 5 : 4);
    var rateLabel = th.popRatePeriod === "1y" ? "1년" : (th.popRatePeriod === "5y" ? "5년" : "3년");
    var popRate = toNum(popRates[rateIdx], 0);

    var baseScore;
    if (totalPop < th.popMin) {
      baseScore = 0;
    } else if (totalPop > th.popMax) {
      baseScore = 100;
    } else {
      baseScore = 50 * (totalPop / Math.max(1, th.popBase));
    }

    var rateAdj = popRate * th.popRateMultiplier;
    var score = clamp(baseScore + rateAdj, 0, 100);
    var grade = getGrade(score, th);

    return {
      score: score,
      grade: grade,
      rawValue: totalPop,
      rate3y: toNum(popRates[4], 0),
      rateSelected: popRate,
      breakdown: {
        steps: [
          { label: "총인구 규모", value: Math.round(totalPop).toLocaleString() + "명 (세대수 " + Math.round(houseCnt).toLocaleString() + " / 세대당 " + popPerHouse.toFixed(2) + "명)" },
          { label: "인구수 기본 점수", value: baseScore.toFixed(2) + "점 (기준 " + (th.popBase / 10000).toFixed(0) + "만명=50점, 하한 " + (th.popMin / 10000).toFixed(0) + "만 / 상한 " + (th.popMax / 10000).toFixed(0) + "만)" },
          { label: rateLabel + " 증감률 가감", value: (popRate >= 0 ? "+" : "") + popRate.toFixed(2) + "% × " + th.popRateMultiplier + " = " + (rateAdj >= 0 ? "+" : "") + rateAdj.toFixed(2) + "점" },
          { label: "최종 인구 점수", value: score.toFixed(2) + "점 (" + grade + ")" }
        ]
      }
    };
  }

  // 2. 주택노후도 점수 (get_years_score 기반)
  function calcYearsMetric(row, th) {
    var yearsArr = Array.isArray(row["년차"]) ? row["년차"] : [0, 0, 0, 0, 0, 0, 0, 0];
    var avgYears = toNum(yearsArr[0], 0);
    if (avgYears <= 0) {
      return {
        score: 50,
        grade: getGrade(50, th),
        rawValue: 0,
        breakdown: { steps: [{ label: "평균연차 데이터", value: "정보없음 (중립 50점 적용)" }] }
      };
    }
    var rawScore = 50 + (avgYears - th.yearsBase) * th.yearsSlope;
    var score = clamp(rawScore, 0, 100);
    var grade = getGrade(score, th);

    var oldUnits = toNum(yearsArr[5], 0) + toNum(yearsArr[6], 0) + toNum(yearsArr[7], 0);
    var totalUnits = 0;
    for (var i = 1; i < yearsArr.length; i++) totalUnits += toNum(yearsArr[i], 0);
    var oldRatio = totalUnits > 0 ? (oldUnits / totalUnits) * 100 : 0;

    return {
      score: score,
      grade: grade,
      rawValue: avgYears,
      oldRatio: oldRatio,
      breakdown: {
        steps: [
          { label: "지역 아파트 평균연차", value: avgYears.toFixed(1) + "년 (21년 이상 구축 비중 " + oldRatio.toFixed(1) + "%)" },
          { label: "기준 연차 대비 편차", value: "50 + (" + avgYears.toFixed(1) + " - " + th.yearsBase + ") × " + th.yearsSlope.toFixed(2) + " = " + rawScore.toFixed(2) + "점" },
          { label: "최종 노후도 점수", value: score.toFixed(2) + "점 (" + grade + ")" }
        ]
      }
    };
  }

  // 3 & 4. 매매/전세 모멘텀 점수 (get_sales_rate_score 기반)
  function calcPriceMomentumMetric(ratesArr, labelPrefix, th) {
    if (!Array.isArray(ratesArr) || ratesArr.length < 4) {
      return {
        score: 50,
        grade: getGrade(50, th),
        flow: "정보없음",
        rate1m: 0,
        ratePeriod: 0,
        breakdown: { steps: [{ label: labelPrefix + " 데이터", value: "정보없음 (중립 50점 적용)" }] }
      };
    }
    // ratesArr: [최근(1m), 1m, 3m, 6m, 1y, 3y, 5y]
    var r1m = toNum(ratesArr[1], 0);
    var mult = th.pricePeriod === "6m" ? 6 : (th.pricePeriod === "1y" ? 12 : 3);
    var periodIdx = th.pricePeriod === "6m" ? 3 : (th.pricePeriod === "1y" ? 4 : 2);
    var periodName = th.pricePeriod === "6m" ? "6개월" : (th.pricePeriod === "1y" ? "1년" : "3개월");

    var recent = r1m * mult;
    var prev = toNum(ratesArr[periodIdx], 0);
    var rateGap = Math.abs(prev - recent);
    var score = 50;
    var flow = "보합";
    var k = th.priceSensitivity;

    if (rateGap <= th.priceNeutralBand) {
      score = 50;
      flow = "보합";
    } else if (recent > prev) {
      if (recent < 0 && prev < 0) {
        score = 50 - (Math.abs(recent - 1) * k);
        flow = "약한 하락";
      } else if (recent >= 0 && prev < 0) {
        score = 50 + ((Math.abs(recent - 1) + Math.abs(prev - 1)) * k);
        flow = "상승 전환";
      } else {
        score = 50 + ((Math.abs(recent - 1) + Math.abs(prev - 1)) * k);
        flow = "강한 상승";
      }
    } else {
      if (recent < 0 && prev < 0) {
        score = 50 - ((Math.abs(prev - 1) + Math.abs(recent - 1)) * k);
        flow = "강한 하락";
      } else if (recent < 0 && prev >= 0) {
        score = 50 - (Math.abs(recent - 1) * k);
        flow = "하락 전환";
      } else {
        score = 50 + (Math.abs(recent - 1) * k);
        flow = "약한 상승";
      }
    }

    score = clamp(score, 0, 100);
    var grade = getGrade(score, th);

    return {
      score: score,
      grade: grade,
      flow: flow,
      rate1m: r1m,
      ratePeriod: prev,
      breakdown: {
        steps: [
          { label: "단기 환산 상승률 (1개월 × " + mult + ")", value: (recent >= 0 ? "+" : "") + recent.toFixed(2) + "% (1개월 " + (r1m >= 0 ? "+" : "") + r1m.toFixed(2) + "%)" },
          { label: "비교 구간(" + periodName + ") 상승률", value: (prev >= 0 ? "+" : "") + prev.toFixed(2) + "% (편차 " + rateGap.toFixed(2) + "%p, 중립 ±" + th.priceNeutralBand + "%)" },
          { label: "흐름 판정", value: flow + " (민감도 계수 " + k + ")" },
          { label: "최종 " + labelPrefix + " 점수", value: score.toFixed(2) + "점 (" + grade + ")" }
        ]
      }
    };
  }

  // 5. 거래량 점수 (get_deal_volume_score 기반)
  function calcDealMetric(row, th) {
    var dealInfo = Array.isArray(row["거래량현황"]) ? row["거래량현황"] : [0, 0];
    // Biz JSON: dealInfo[0] = 10년 평균 (Doosan JSON: 5년 평균), dealInfo[1] = 당월
    var avgDeal = toNum(row["거래량_5년평균"] !== undefined ? row["거래량_5년평균"] : dealInfo[0], 0);
    var curDeal = toNum(dealInfo[1], 0);
    var avgLabel = row["거래량_5년평균"] !== undefined ? "5년 평균" : "장기(10년) 평균";

    if (avgDeal <= 0) {
      return {
        score: 0,
        grade: getGrade(0, th),
        curDeal: curDeal,
        avgDeal: 0,
        ratioPct: 0,
        breakdown: { steps: [{ label: "거래량 데이터", value: "평균 거래량 정보없음 (0점)" }] }
      };
    }

    var ratio = curDeal / avgDeal;
    var ratioPct = ratio * 100;
    var band = th.dealNeutralBand / 100;
    var score;

    if (avgDeal <= th.dealMinAvgCutoff) {
      score = 0;
    } else if (Math.abs(avgDeal - curDeal) <= avgDeal * band) {
      score = 50;
    } else {
      score = 50 + ((ratio - 1) * 100) / 2;
    }

    score = clamp(score, 0, 100);
    var grade = getGrade(score, th);

    return {
      score: score,
      grade: grade,
      curDeal: curDeal,
      avgDeal: avgDeal,
      ratioPct: ratioPct,
      breakdown: {
        steps: [
          { label: avgLabel + " 거래량", value: Math.round(avgDeal).toLocaleString() + "건 (과소 컷오프 " + th.dealMinAvgCutoff + "건)" },
          { label: "당월 매매 거래량", value: Math.round(curDeal).toLocaleString() + "건 (평균 대비 " + ratioPct.toFixed(1) + "%)" },
          { label: "편차 산식 (±" + th.dealNeutralBand + "% 중립)", value: avgDeal <= th.dealMinAvgCutoff ? "평균 거래량 컷오프 이하 → 0점" : ("50 + ((" + ratio.toFixed(2) + " - 1) × 100) / 2 = " + score.toFixed(2) + "점") },
          { label: "최종 거래량 점수", value: score.toFixed(2) + "점 (" + grade + ")" }
        ]
      }
    };
  }

  // 6. 공급물량 점수 (get_enter_volume_score 기반)
  function calcSupplyMetric(row, th) {
    var popInfo = Array.isArray(row["인구정보"]) ? row["인구정보"] : [[0]];
    var totalPop = toNum(popInfo[0] && popInfo[0][0], 0);
    var proper = totalPop > 0
      ? Math.round(totalPop * (th.supplyProperRate / 100))
      : toNum(row["적정공급물량"], 1);
    if (proper <= 0) proper = 1;

    var enterVol = Array.isArray(row["입주물량"]) ? row["입주물량"] : [0, 0, 0, 0, 0, 0, 0];
    var newVol = Array.isArray(row["분양물량"]) ? row["분양물량"] : [0, 0, 0, 0, 0, 0, 0];

    var yearVal = function (idx) {
      return toNum(enterVol[idx], 0) + (th.includeNewSupply ? toNum(newVol[idx], 0) : 0);
    };

    var evalVol, horizonLabel;
    if (th.supplyHorizon === "2y") {
      evalVol = (yearVal(3) + yearVal(4)) / 2;
      horizonLabel = "당해+1년 연평균";
    } else if (th.supplyHorizon === "3y") {
      evalVol = (yearVal(3) + yearVal(4) + yearVal(5)) / 3;
      horizonLabel = "향후 3년 연평균";
    } else {
      evalVol = yearVal(3);
      horizonLabel = "당해 연도";
    }

    var thisYearTotal = yearVal(3);
    var diff = proper - evalVol;
    var gapRatio = diff / Math.abs(proper);
    var supplyPct = (evalVol / proper) * 100;
    var rawScore = 50 + ((gapRatio * 100) / 2);
    var score = clamp(rawScore, 0, 100);
    var grade = getGrade(score, th);

    var statusTxt = grade === "매우나쁨" ? "매우 많음(과다)"
      : grade === "나쁨" ? "많음(과다)"
      : grade === "보통" ? "적정"
      : grade === "좋음" ? "적음(부족)"
      : "매우 적음(부족)";

    return {
      score: score,
      grade: grade,
      statusTxt: statusTxt,
      proper: proper,
      thisYearTotal: thisYearTotal,
      evalVol: evalVol,
      diff: diff,
      supplyPct: supplyPct,
      breakdown: {
        steps: [
          { label: "적정 공급량 (인구 × " + th.supplyProperRate + "%)", value: Math.round(proper).toLocaleString() + "세대" },
          { label: horizonLabel + " 공급물량", value: Math.round(evalVol).toLocaleString() + "세대 (" + (th.includeNewSupply ? "입주+분양 합산" : "입주 단독") + ", 적정 대비 " + supplyPct.toFixed(1) + "%)" },
          { label: "적정 대비 과부족", value: (diff >= 0 ? Math.round(diff).toLocaleString() + "세대 부족 (가점)" : Math.round(-diff).toLocaleString() + "세대 과다 (감점)") },
          { label: "최종 공급물량 점수", value: score.toFixed(2) + "점 (" + grade + " / " + statusTxt + ")" }
        ]
      }
    };
  }

  // 7. 미분양 점수 (05_BIZ_valuation_Doosan.py 연속 미분양 로직 기반)
  function calcNonSalesMetric(row, th, properSupply) {
    var ns = Array.isArray(row["미분양현황"]) ? row["미분양현황"] : [];
    // Biz JSON: [warningStr, cur, 1m, 2m, 3m, 4m, 5m] (len 7)
    // Doosan JSON: [score, warningStr, gradeStr, cur, 1m, 2m, 3m, 4m, 5m] (len 9)
    var vals;
    if (ns.length >= 9 && typeof ns[0] === "number") {
      vals = [toNum(ns[3]), toNum(ns[4]), toNum(ns[5]), toNum(ns[6]), toNum(ns[7]), toNum(ns[8])];
    } else if (ns.length >= 7) {
      vals = [toNum(ns[1]), toNum(ns[2]), toNum(ns[3]), toNum(ns[4]), toNum(ns[5]), toNum(ns[6])];
    } else {
      vals = [0, 0, 0, 0, 0, 0];
    }

    var cur = vals[0], m1 = vals[1], m2 = vals[2], m3 = vals[3], m4 = vals[4], m5 = vals[5];
    var warning = "위험 없음";
    var score = 100;
    var streak = 0;
    for (var i = 0; i < vals.length; i++) {
      if (vals[i] > 0) streak++;
      else break;
    }

    if (cur > 0 && m1 > 0 && m2 > 0) {
      warning = "3개월 미분양" + (m2 <= cur ? " 증가" : " 감소");
      score = m2 <= cur ? 50 : 60;
    }
    if (cur > 0 && m1 > 0 && m2 > 0 && m3 > 0) {
      warning = "4개월 미분양" + (m3 <= cur ? " 증가" : " 감소");
      score = m3 <= cur ? 35 : 45;
    }
    if (cur > 0 && m1 > 0 && m2 > 0 && m3 > 0 && m4 > 0) {
      warning = "5개월 미분양" + (m4 <= cur ? " 증가" : " 감소");
      score = m4 <= cur ? 15 : 25;
    }
    if (cur > 0 && m1 > 0 && m2 > 0 && m3 > 0 && m4 > 0 && m5 > 0) {
      warning = "6개월 미분양" + (m5 <= cur ? " 증가" : " 감소");
      score = m5 <= cur ? 0 : 10;
    }

    var avg6m = (cur + m1 + m2 + m3 + m4 + m5) / 6;
    var safeLimit = properSupply * (th.nonSalesSafeRatio / 100);
    var surgeLimit = properSupply * (th.nonSalesSurgeRatio / 100);

    if (avg6m < safeLimit) {
      if (avg6m === 0) {
        warning = "위험 없음";
        score = 100;
      } else {
        warning = "위험 적음";
        score = 80;
      }
    }
    if (cur - m1 > surgeLimit) {
      warning = "미분양 급증";
      score = 15;
    }

    score = clamp(score, 0, 100);
    var grade = getGrade(score, th);

    return {
      score: score,
      grade: grade,
      warning: warning,
      current: cur,
      history: vals,
      avg6m: avg6m,
      streak: streak,
      isSafe: warning === "위험 없음" || warning === "위험 적음",
      breakdown: {
        steps: [
          { label: "당월 / 6개월 평균 미분양", value: Math.round(cur).toLocaleString() + "세대 / 평균 " + Math.round(avg6m).toLocaleString() + "세대" },
          { label: "연속 미분양 개월", value: streak + "개월 연속 (전월 대비 " + (cur - m1 >= 0 ? "+" : "") + Math.round(cur - m1).toLocaleString() + "세대)" },
          { label: "안전/급증 기준 (적정공급 기준)", value: "안전 기준 " + Math.round(safeLimit).toLocaleString() + "세대(" + th.nonSalesSafeRatio + "%) / 급증 기준 +" + Math.round(surgeLimit).toLocaleString() + "세대(" + th.nonSalesSurgeRatio + "%)" },
          { label: "판정 및 최종 점수", value: warning + " → " + score.toFixed(2) + "점 (" + grade + ")" }
        ]
      }
    };
  }

  // 8. PIR / K-HAI 점수 (get_PIRBP_score 기반)
  function calcPIRBPMetric(row, th) {
    // Biz JSON: PIRBP = [quarters[], pirs[], bps[]]
    // Doosan JSON: PIRBP_year = [pirs[], bps[]], PIRBP = [quarters[], pirs[], bps[]]
    var quarters = [], pirs = [], bps = [];
    if (Array.isArray(row["PIRBP"]) && row["PIRBP"].length >= 3 && Array.isArray(row["PIRBP"][1])) {
      quarters = row["PIRBP"][0] || [];
      pirs = row["PIRBP"][1] || [];
      bps = row["PIRBP"][2] || [];
    } else if (Array.isArray(row["PIRBP_year"]) && row["PIRBP_year"].length >= 2) {
      pirs = row["PIRBP_year"][0] || [];
      bps = row["PIRBP_year"][1] || [];
    }

    if (!pirs.length || !bps.length) {
      return {
        score: 50,
        grade: getGrade(50, th),
        pirCurrent: 0,
        bpCurrent: 0,
        quarters: [],
        pirs: [],
        bps: [],
        breakdown: { steps: [{ label: "PIR / K-HAI 데이터", value: "정보없음 (중립 50점 적용)" }] }
      };
    }

    var pirIdx = pirs.length - 1;
    if (toNum(pirs[pirIdx], 0) === 0 && pirIdx > 0) pirIdx--;
    var pir1yIdx = Math.max(0, pirIdx - 4);
    var pirCur = toNum(pirs[pirIdx], 0);
    var pir1y = toNum(pirs[pir1yIdx], pirCur);

    var pirGap = pir1y > 0 ? ((pirCur / pir1y) - 1) * 100 : 0;
    var pirScore = 50;
    if (pirGap <= 0) pirScore = 100;
    else if (pirGap <= 2) pirScore = 80;
    else if (pirGap <= 4) pirScore = 60;
    else if (pirGap <= 6) pirScore = 30;
    else pirScore = 0;

    var bpIdx = bps.length - 1;
    var bp1yIdx = Math.max(0, bpIdx - 4);
    var bpCur = toNum(bps[bpIdx], 0);
    var bp1y = toNum(bps[bp1yIdx], bpCur);
    var bpGap = bpCur - bp1y;

    var bpScore = 50;
    if (bpGap <= 0) bpScore = 100;
    else if (bpGap <= 2) bpScore = 80;
    else if (bpGap <= 4) bpScore = 60;
    else if (bpGap <= 6) bpScore = 30;
    else bpScore = 0;

    var pirW = clamp(toNum(th.pirWeightRatio, 50), 0, 100) / 100;
    var bpW = 1 - pirW;
    var score = clamp(pirScore * pirW + bpScore * bpW, 0, 100);
    var grade = getGrade(score, th);

    return {
      score: score,
      grade: grade,
      pirCurrent: pirCur,
      bpCurrent: bpCur,
      pirGap: pirGap,
      bpGap: bpGap,
      quarters: quarters,
      pirs: pirs,
      bps: bps,
      breakdown: {
        steps: [
          { label: "PIR (소득대비 주택가격비율)", value: pirCur.toFixed(2) + "년 (1년 전 " + pir1y.toFixed(2) + "년 대비 " + (pirGap >= 0 ? "+" : "") + pirGap.toFixed(2) + "% → " + pirScore + "점)" },
          { label: "K-HAI (주택구입부담지수)", value: bpCur.toFixed(1) + "% (1년 전 " + bp1y.toFixed(1) + "% 대비 " + (bpGap >= 0 ? "+" : "") + bpGap.toFixed(1) + "%p → " + bpScore + "점)" },
          { label: "내부 비중 합산", value: "PIR(" + Math.round(pirW * 100) + "%) × " + pirScore + " + K-HAI(" + Math.round(bpW * 100) + "%) × " + bpScore },
          { label: "최종 PIR/K-HAI 점수", value: score.toFixed(2) + "점 (" + grade + ")" }
        ]
      }
    };
  }

  function extractSidoCode(row) {
    var link = String(row["Link"] || "");
    if (link.indexOf("_") === -1) return link;
    var parts = link.split("_");
    return parts[1] || "";
  }

  function parsePyPrices(row) {
    var arr = Array.isArray(row["평단가"]) ? row["평단가"] : [];
    var parseItem = function (v) {
      if (v === null || v === undefined || v === "거래 없음" || v === "") return null;
      var n = Number(v);
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    return {
      avg: parseItem(arr[0]),
      py10: parseItem(arr[1]),
      py20: parseItem(arr[2]),
      py30: parseItem(arr[3]),
      py40: parseItem(arr[4]),
      py50: parseItem(arr[5])
    };
  }

  function evaluateRegion(row, state) {
    var th = state.thresholds;
    var weights = state.weights;
    var enabled = state.enabled;
    var regCfg = state.regulation;

    // 데이터 없음 여부 판별 (매매가/인구 모두 없거나 기존 총점 null)
    var popInfo = Array.isArray(row["인구정보"]) ? row["인구정보"] : null;
    var hasBaseData = Boolean(popInfo && popInfo[0] && toNum(popInfo[0][0], 0) > 0);

    var mPop = calcPopMetric(row, th);
    var mYears = calcYearsMetric(row, th);
    var mSales = calcPriceMomentumMetric(row["매매상승률"], "매매가", th);
    var mRent = calcPriceMomentumMetric(row["전세상승률"], "전세가", th);
    var mDeal = calcDealMetric(row, th);
    var mSupply = calcSupplyMetric(row, th);
    var mNonSales = calcNonSalesMetric(row, th, mSupply.proper);
    var mPIRBP = calcPIRBPMetric(row, th);

    var metricMap = {
      pop: mPop,
      years: mYears,
      sales_rate: mSales,
      rent_rate: mRent,
      deal: mDeal,
      enter_volume: mSupply,
      non_sales: mNonSales,
      PIRBP: mPIRBP
    };

    // 활성화된 가중치 합계 계산 후 정규화
    var weightSum = 0;
    Object.keys(metricMap).forEach(function (k) {
      if (enabled[k]) weightSum += Math.max(0, toNum(weights[k], 0));
    });

    var weightedTotal = 0;
    Object.keys(metricMap).forEach(function (k) {
      var isOn = Boolean(enabled[k]);
      var rawW = isOn ? Math.max(0, toNum(weights[k], 0)) : 0;
      var normW = weightSum > 0 ? (rawW / weightSum) : 0;
      var contrib = metricMap[k].score * normW;
      metricMap[k].enabled = isOn;
      metricMap[k].weightPct = normW * 100;
      metricMap[k].rawWeight = rawW;
      metricMap[k].contribution = contrib;
      weightedTotal += contrib;
    });

    // 규제 현황 및 선택적 총점 감점 (상세 설정 > 가중치에서 ON 시에만 감점 적용, 기본 OFF)
    var regArr = Array.isArray(row["규제현황"]) ? row["규제현황"] : ["미적용", "미적용", "미적용", "미적용"];
    var regEnabled = Boolean(regCfg && regCfg.enabled);
    var regPenaltyPct = 0;
    var activeRegs = [];
    if (regArr[0] === "적용") { activeRegs.push("투기과열"); if (regEnabled) regPenaltyPct += toNum(regCfg.speculative, 0); }
    if (regArr[1] === "적용") { activeRegs.push("조정대상"); if (regEnabled) regPenaltyPct += toNum(regCfg.adjusted, 0); }
    if (regArr[2] === "적용") { activeRegs.push("분양가상한제"); if (regEnabled) regPenaltyPct += toNum(regCfg.priceCap, 0); }
    if (regArr[3] === "적용") { activeRegs.push("토지거래허가"); if (regEnabled) regPenaltyPct += toNum(regCfg.landPermit, 0); }
    regPenaltyPct = regEnabled ? clamp(regPenaltyPct, 0, 80) : 0;

    var totalScore = hasBaseData ? clamp(weightedTotal * (1 - regPenaltyPct / 100), 0, 100) : -10;
    var grade = getGrade(totalScore, th);
    var pyPrices = parsePyPrices(row);

    return {
      link: row["Link"],
      name: row["시군구"],
      sido: extractSidoCode(row),
      isSidoSummary: String(row["Link"] || "").indexOf("_") === -1,
      raw: row,
      hasBaseData: hasBaseData,
      totalScore: totalScore,
      rawWeightedScore: weightedTotal,
      grade: grade,
      regPenaltyPct: regPenaltyPct,
      activeRegs: activeRegs,
      regulation: regArr,
      pyPrices: pyPrices,
      metrics: metricMap,
      subregionCounts: null // 시도 요약 행에 대해 evaluateAll에서 집계
    };
  }

  function evaluateAll(rawList, state) {
    var evaluated = [];
    var byLink = Object.create(null);
    var sidoCounts = Object.create(null);

    for (var i = 0; i < rawList.length; i++) {
      var res = evaluateRegion(rawList[i], state);
      evaluated.push(res);
      if (res.link) byLink[res.link] = res;

      if (!res.isSidoSummary && res.sido) {
        if (!sidoCounts[res.sido]) sidoCounts[res.sido] = [0, 0, 0, 0, 0, 0];
        var g = res.grade;
        if (g === "매우좋음") sidoCounts[res.sido][0]++;
        else if (g === "좋음") sidoCounts[res.sido][1]++;
        else if (g === "보통") sidoCounts[res.sido][2]++;
        else if (g === "나쁨") sidoCounts[res.sido][3]++;
        else if (g === "매우나쁨") sidoCounts[res.sido][4]++;
        else sidoCounts[res.sido][5]++;
      }
    }

    for (var j = 0; j < evaluated.length; j++) {
      if (evaluated[j].isSidoSummary) {
        evaluated[j].subregionCounts = sidoCounts[evaluated[j].link] || [0, 0, 0, 0, 0, 0];
      }
    }

    return { list: evaluated, byLink: byLink };
  }

  function passesFilter(ev, filters) {
    if (!filters || !filters.enabled) return true;
    if (!ev.hasBaseData) return false;

    // 권역 필터
    var sido = ev.isSidoSummary ? ev.link : ev.sido;
    if (filters.regionScope && filters.regionScope !== "all") {
      var allowed = Config.SIDO_GROUPS[filters.regionScope] || [];
      if (allowed.indexOf(sido) === -1) return false;
    }
    if (Array.isArray(filters.selectedSidos) && filters.selectedSidos.length > 0) {
      if (filters.selectedSidos.indexOf(sido) === -1) return false;
    }

    // 등급 & 총점
    if (Array.isArray(filters.grades) && filters.grades.length > 0 && filters.grades.indexOf(ev.grade) === -1) {
      return false;
    }
    if (ev.totalScore < filters.scoreMin || ev.totalScore > filters.scoreMax) return false;

    // 인구
    var popVal = ev.metrics.pop.rawValue;
    if (popVal < filters.popMin || popVal > filters.popMax) return false;
    var popRate = ev.metrics.pop.rate3y;
    if (popRate < filters.popRateMin || popRate > filters.popRateMax) return false;

    // 평단가
    var pyVal = ev.pyPrices[filters.pyPriceType || "avg"];
    if (filters.pyPriceMin > 0 || filters.pyPriceMax < 20000) {
      if (pyVal === null || pyVal < filters.pyPriceMin || pyVal > filters.pyPriceMax) return false;
    }

    // 노후도
    var yrs = ev.metrics.years.rawValue;
    if (yrs < filters.yearsMin || yrs > filters.yearsMax) return false;

    // 공급비율
    var supPct = ev.metrics.enter_volume.supplyPct;
    if (supPct < filters.supplyRatioMin || supPct > filters.supplyRatioMax) return false;

    // 미분양
    var nsCur = ev.metrics.non_sales.current;
    if (nsCur > filters.nonSalesMax) return false;
    if (filters.nonSalesSafeOnly && !ev.metrics.non_sales.isSafe) return false;

    // 규제 제외
    if (filters.excludeSpeculative && ev.regulation[0] === "적용") return false;
    if (filters.excludeAdjusted && ev.regulation[1] === "적용") return false;
    if (filters.excludePriceCap && ev.regulation[2] === "적용") return false;
    if (filters.excludeLandPermit && ev.regulation[3] === "적용") return false;

    // PIR / K-HAI 상한
    if (ev.metrics.PIRBP.pirCurrent > 0 && ev.metrics.PIRBP.pirCurrent > filters.pirMax) return false;
    if (ev.metrics.PIRBP.bpCurrent > 0 && ev.metrics.PIRBP.bpCurrent > filters.khaiMax) return false;

    return true;
  }

  function getHeatmapValueAndGrade(ev, heatmapMetric, th) {
    if (!ev || !ev.hasBaseData) return { score: -10, grade: "정보없음", display: "--" };
    if (!heatmapMetric || heatmapMetric === "total") {
      return { score: ev.totalScore, grade: ev.grade, display: ev.totalScore.toFixed(1) + "점" };
    }
    if (heatmapMetric === "py_price") {
      var py = ev.pyPrices.avg;
      if (!py) return { score: -10, grade: "정보없음", display: "--" };
      // 평단가 상대 등급화 (1500만 이하 매우좋음 ~ 4500만 이상 매우나쁨, 분양원가 경쟁력 관점)
      var pyScore = clamp(100 - ((py - 1000) / 4000) * 100, 0, 100);
      return { score: pyScore, grade: getGrade(pyScore, th), display: "@" + Math.round(py).toLocaleString() + "만" };
    }
    var m = ev.metrics[heatmapMetric];
    if (!m) return { score: ev.totalScore, grade: ev.grade, display: ev.totalScore.toFixed(1) + "점" };
    return { score: m.score, grade: m.grade, display: m.score.toFixed(1) + "점" };
  }

  function generateRuleSummary(ev) {
    if (!ev || !ev.hasBaseData) {
      return {
        headline: "해당 지역의 평가 데이터가 부족합니다.",
        bullets: ["원천 지표가 확보되는 대로 분양성 평가가 제공됩니다."],
        strengths: [],
        risks: [],
        strategy: ""
      };
    }

    var m = ev.metrics;
    var popStr = Math.round(m.pop.rawValue).toLocaleString() + "명";
    var popRateStr = (m.pop.rate3y >= 0 ? "+" : "") + m.pop.rate3y.toFixed(2) + "%";
    var supplyDiff = m.enter_volume.diff;
    var supplyDiffStr = supplyDiff >= 0
      ? Math.round(supplyDiff).toLocaleString() + "세대 부족"
      : Math.round(-supplyDiff).toLocaleString() + "세대 과다";

    var bullets = [
      ev.name + " 총인구 " + popStr + " (3년 대비 " + popRateStr + "), 평균 노후연차 " + m.years.rawValue.toFixed(1) + "년",
      "매매 흐름 '" + m.sales_rate.flow + "' / 전세 흐름 '" + m.rent_rate.flow + "', 거래량 평균 대비 " + m.deal.ratioPct.toFixed(1) + "% (" + m.deal.grade + ")",
      "공급물량 " + Math.round(m.enter_volume.evalVol).toLocaleString() + "세대 (적정 대비 " + supplyDiffStr + ", " + m.enter_volume.supplyPct.toFixed(0) + "%)",
      "미분양 " + Math.round(m.non_sales.current).toLocaleString() + "세대 (" + m.non_sales.warning + "), PIR " + m.PIRBP.pirCurrent.toFixed(1) + "년 / K-HAI " + m.PIRBP.bpCurrent.toFixed(1) + "%"
    ];

    // 강점 / 리스크 자동 분류
    var sortedMetrics = Config.METRIC_META.map(function (meta) {
      return { meta: meta, data: m[meta.key] };
    }).filter(function (x) { return x.data && x.data.enabled; })
      .sort(function (a, b) { return b.data.score - a.data.score; });

    var strengths = sortedMetrics.slice(0, 2).filter(function (x) { return x.data.score >= 55; }).map(function (x) {
      return x.meta.label + " 우수 (" + x.data.score.toFixed(1) + "점 / " + x.data.grade + ")";
    });
    var risks = sortedMetrics.slice(-2).reverse().filter(function (x) { return x.data.score <= 45; }).map(function (x) {
      return x.meta.label + " 주의 (" + x.data.score.toFixed(1) + "점 / " + x.data.grade + ")";
    });
    if (ev.regPenaltyPct > 0) {
      risks.push("규제 감점 적용 (" + ev.activeRegs.join(", ") + ")");
    }

    var headline = ev.name + " 분양성 종합 '" + ev.grade + "' (" + ev.totalScore.toFixed(1) + "점)";
    return {
      headline: headline,
      bullets: bullets,
      strengths: strengths,
      risks: risks,
      strategy: ev.totalScore >= 55
        ? "수급/수요 지표가 양호하여 주변 시세 대비 경쟁력 있는 분양가 책정 시 양호한 청약 수요가 기대됩니다."
        : "공급/미분양 또는 구매력 부담 요인을 고려해 보수적 분양가 검토 및 실수요 특화 상품 전략이 필요합니다."
    };
  }

  function exportToCSV(evaluatedList, filename) {
    var headers = [
      "지역명", "시도", "종합총점", "등급", "규제현황",
      "인구수", "인구3년증감(%)", "인구점수",
      "평균연차", "노후도점수", "평균평단가(만원)", "30평형평단가(만원)",
      "매매흐름", "매매점수", "전세흐름", "전세점수",
      "당월거래량", "거래량비율(%)", "거래량점수",
      "적정공급", "평가공급량", "적정대비(%)", "공급점수",
      "당월미분양", "미분양상태", "미분양점수",
      "PIR(년)", "K-HAI(%)", "PIR/부담점수"
    ];

    var rows = [headers.join(",")];
    for (var i = 0; i < evaluatedList.length; i++) {
      var ev = evaluatedList[i];
      if (ev.isSidoSummary || !ev.hasBaseData) continue;
      var m = ev.metrics;
      var cols = [
        '"' + String(ev.name || "").replace(/"/g, '""') + '"',
        ev.sido,
        ev.totalScore.toFixed(2),
        ev.grade,
        (ev.activeRegs && ev.activeRegs.length > 0) ? ev.activeRegs.join("/") : "비규제",
        Math.round(m.pop.rawValue),
        m.pop.rate3y.toFixed(2),
        m.pop.score.toFixed(1),
        m.years.rawValue.toFixed(1),
        m.years.score.toFixed(1),
        ev.pyPrices.avg ? Math.round(ev.pyPrices.avg) : "",
        ev.pyPrices.py30 ? Math.round(ev.pyPrices.py30) : "",
        m.sales_rate.flow,
        m.sales_rate.score.toFixed(1),
        m.rent_rate.flow,
        m.rent_rate.score.toFixed(1),
        Math.round(m.deal.curDeal),
        m.deal.ratioPct.toFixed(1),
        m.deal.score.toFixed(1),
        Math.round(m.enter_volume.proper),
        Math.round(m.enter_volume.evalVol),
        m.enter_volume.supplyPct.toFixed(1),
        m.enter_volume.score.toFixed(1),
        Math.round(m.non_sales.current),
        '"' + m.non_sales.warning + '"',
        m.non_sales.score.toFixed(1),
        m.PIRBP.pirCurrent.toFixed(2),
        m.PIRBP.bpCurrent.toFixed(1),
        m.PIRBP.score.toFixed(1)
      ];
      rows.push(cols.join(","));
    }

    var csvContent = "\uFEFF" + rows.join("\r\n");
    if (typeof document !== "undefined") {
      var blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = filename || "REALRANKUS_분양성검토.csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }
    return csvContent;
  }

  var B2BEngine = {
    getGrade: getGrade,
    evaluateRegion: evaluateRegion,
    evaluateAll: evaluateAll,
    passesFilter: passesFilter,
    getHeatmapValueAndGrade: getHeatmapValueAndGrade,
    generateRuleSummary: generateRuleSummary,
    exportToCSV: exportToCSV
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = B2BEngine;
  } else {
    root.B2BEngine = B2BEngine;
  }
})(typeof window !== "undefined" ? window : globalThis);
