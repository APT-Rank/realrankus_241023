/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-04: 분양가 GENERATOR A4 PNG/PDF 리포트 캡처 모듈 신규 분리 / 분양가 GENERATOR 캡처 리포트 레이아웃 및 지도 화질 개선
 * - 2026-12-05: 분양가 리포트 모바일 이미지 캡처 저장 지원 / 캡처 리포트 차트 색상 네이비 톤 적용 / PC 캡처 버튼 헤더 오버레이 이동, 리포트 문구 정리 및 로딩 텍스트 통일
 */
/**
 * 분양가 GENERATOR 프리미엄 리포트 출력 모듈 (priceCal_report.js)
 * - 카메라 버튼: A4 가로 (1400×990px) 리얼랭커스 프리미엄 애널리틱스 PNG 캡쳐
 * - PDF 버튼: A4 세로 (794×1123px) 상세 분석 리포트 PDF 생성
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PriceCalReport = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // 기존 PNG 캡처(2배)보다 가로·세로 해상도를 1.5배 높인다.
  var PNG_CAPTURE_SCALE = 3;

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function getTodayStamp() {
    var d = new Date();
    return {
      compact: "" + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()),
      fileStamp: "" + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + "_" + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds()),
      dotDate: d.getFullYear() + ". " + pad2(d.getMonth() + 1) + ". " + pad2(d.getDate()) + ". " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds())
    };
  }

  function getGradeInfo(score) {
    var s = Number(score);
    if (!isFinite(s)) return { grade: "A", color: "#F72020", score: 0 };
    var grade =
      typeof setGrade === "function"
        ? setGrade(s)
        : s >= 78.6962
        ? "S"
        : s >= 53.3691
        ? "A"
        : s >= 31.9721
        ? "B"
        : "C";
    var color =
      grade.charAt(0) === "S"
        ? "#a70000"
        : grade.charAt(0) === "A"
        ? "#F72020"
        : grade.charAt(0) === "B"
        ? "#F36637"
        : "#ED8618";
    return { grade: grade, color: color, score: s };
  }

  function collectValidRows(ctx) {
    var rows = [];
    for (var i = 0; i < ctx.slots.length; i++) {
      var sl = ctx.slots[i];
      if (!sl || !sl.code || !sl.result || !sl.result.valid || sl.enabled === false) continue;
      var apt = ctx.findCandidateByCode(sl.code);
      if (!apt) continue;
      rows.push({
        slotNo: i + 1,
        apt: apt,
        calc: sl.result,
        gradeInfo: getGradeInfo(apt["가치 총점"])
      });
    }
    return rows;
  }

  /**
   * 좌측 다크 박스용: 사업지 중심 비교단지 상대 위치 레이더 맵 SVG
   */
  function buildRadarMapSvg(ctx, rows, svgW, svgH, selectedOnly) {
    var st = ctx.state;
    var cx = svgW / 2;
    var cy = svgH / 2;
    var maxR = Math.min(svgW, svgH) * 0.42;

    // 최대 거리 기준 스케일 결정
    var maxDistKm = 1.0;
    for (var i = 0; i < rows.length; i++) {
      var d = Number(rows[i].apt._distanceKm) || 0;
      if (d > maxDistKm) maxDistKm = d;
    }
    var scaleKm = maxDistKm <= 1.2 ? 1.5 : maxDistKm <= 2.5 ? 3.0 : Math.ceil(maxDistKm * 1.15);

    var rings = [scaleKm * 0.33, scaleKm * 0.66, scaleKm];
    var parts = [];
    parts.push("<svg xmlns='http://www.w3.org/2000/svg' width='" + svgW + "' height='" + svgH + "' viewBox='0 0 " + svgW + " " + svgH + "' style='display:block;width:100%;height:100%;'>");
    parts.push("<defs><radialGradient id='radarBg' cx='50%' cy='50%' r='60%'><stop offset='0%' stop-color='#27364f'/><stop offset='100%' stop-color='#151f2e'/></radialGradient></defs>");
    parts.push("<rect width='" + svgW + "' height='" + svgH + "' fill='url(#radarBg)'/>");

    // 십자선
    parts.push("<line x1='" + cx + "' y1='14' x2='" + cx + "' y2='" + (svgH - 14) + "' stroke='rgba(148,163,184,0.18)' stroke-width='1' stroke-dasharray='3,3'/>");
    parts.push("<line x1='14' y1='" + cy + "' x2='" + (svgW - 14) + "' y2='" + cy + "' stroke='rgba(148,163,184,0.18)' stroke-width='1' stroke-dasharray='3,3'/>");

    // 반경 동심원
    for (var rIdx = 0; rIdx < rings.length; rIdx++) {
      var rad = (rings[rIdx] / scaleKm) * maxR;
      var lbl = rings[rIdx] < 1 ? Math.round(rings[rIdx] * 1000) + "m" : rings[rIdx].toFixed(1) + "km";
      parts.push("<circle cx='" + cx + "' cy='" + cy + "' r='" + rad.toFixed(1) + "' fill='none' stroke='rgba(148,163,184,0.28)' stroke-width='1' stroke-dasharray='3,3'/>");
      parts.push("<text x='" + (cx + 4) + "' y='" + (cy - rad + 11) + "' fill='#94a3b8' font-size='9' font-family='Noto Sans KR,sans-serif'>" + lbl + "</text>");
    }

    // 위경도 -> 상대 픽셀 변환
    var cosLat = Math.cos((Number(st.lat) * Math.PI) / 180) || 0.8;
    var project = function (lat, lng) {
      var dyKm = (Number(lat) - Number(st.lat)) * 111.0;
      var dxKm = (Number(lng) - Number(st.lng)) * 111.0 * cosLat;
      var px = cx + (dxKm / scaleKm) * maxR;
      var py = cy - (dyKm / scaleKm) * maxR;
      px = Math.max(16, Math.min(svgW - 16, px));
      py = Math.max(16, Math.min(svgH - 16, py));
      return { x: px, y: py };
    };

    // PDF에서는 전체 후보를 유지하고, 캡처 대체 지도에는 선택 단지만 표시한다.
    if (!selectedOnly) {
      var candidates = (st.scoredCandidates || []).slice(0, 50);
      for (var c = 0; c < candidates.length; c++) {
        var cp = project(candidates[c]["Y"], candidates[c]["X"]);
        parts.push("<circle cx='" + cp.x.toFixed(1) + "' cy='" + cp.y.toFixed(1) + "' r='2.5' fill='rgba(148,163,184,0.45)'/>");
      }
    }

    // 선택된 비교단지 (선 + 파란 원 + 번호/이름)
    for (var j = 0; j < rows.length; j++) {
      var row = rows[j];
      var pt = project(row.apt["Y"], row.apt["X"]);
      var shortNm = String(row.apt["아파트명"] || "").substr(0, 6);
      parts.push("<line x1='" + cx + "' y1='" + cy + "' x2='" + pt.x.toFixed(1) + "' y2='" + pt.y.toFixed(1) + "' stroke='rgba(96,165,250,0.45)' stroke-width='1.2' stroke-dasharray='2,2'/>");
      parts.push("<circle cx='" + pt.x.toFixed(1) + "' cy='" + pt.y.toFixed(1) + "' r='8' fill='#2563eb' stroke='#ffffff' stroke-width='1.8'/>");
      parts.push("<text x='" + pt.x.toFixed(1) + "' y='" + (pt.y + 3.2).toFixed(1) + "' text-anchor='middle' fill='#ffffff' font-size='9' font-weight='800' font-family='Noto Sans KR,sans-serif'>" + (selectedOnly ? (row.slotNo || j + 1) : j + 1) + "</text>");
      var lblX = pt.x > svgW - 70 ? pt.x - 10 : pt.x + 11;
      var anchor = pt.x > svgW - 70 ? "end" : "start";
      parts.push("<text x='" + lblX.toFixed(1) + "' y='" + (pt.y + 3).toFixed(1) + "' text-anchor='" + anchor + "' fill='#e2e8f0' font-size='9.5' font-weight='700' font-family='Noto Sans KR,sans-serif'>" + shortNm + "</text>");
    }

    // 중앙 사업지 핀
    parts.push("<circle cx='" + cx + "' cy='" + cy + "' r='12' fill='rgba(220,38,38,0.28)'/>");
    parts.push("<circle cx='" + cx + "' cy='" + cy + "' r='6' fill='#dc2626' stroke='#ffffff' stroke-width='2'/>");
    parts.push("<rect x='" + (cx - 26) + "' y='" + (cy - 28) + "' width='52' height='16' rx='3' fill='#dc2626'/>");
    if (selectedOnly) parts.push("<path d='M" + (cx - 4) + "," + (cy - 12) + " L" + (cx + 4) + "," + (cy - 12) + " L" + cx + "," + (cy - 7) + " Z' fill='#dc2626'/>");
    parts.push("<text x='" + cx + "' y='" + (cy - 17) + "' text-anchor='middle' fill='#ffffff' font-size='9' font-weight='800' font-family='Noto Sans KR,sans-serif'>사업지</text>");

    // 우측 하단 범례
    parts.push("<text x='" + (svgW - 10) + "' y='" + (svgH - 8) + "' text-anchor='end' fill='#94a3b8' font-size='8.5' font-family='Noto Sans KR,sans-serif'>● 사업지   ● 선택 비교단지(" + rows.length + "개)" + (selectedOnly ? "" : "   ● 주변 후보") + "</text>");
    parts.push("</svg>");
    return parts.join("");
  }

  /**
   * 우측 상단 메인 차트: 기준시점~현재 시세 흐름 + 3대 시나리오(공격적/기준/보수적) SVG 라인 차트
   */
  function buildScenarioChartSvg(ctx, svgW, svgH, historyOnly) {
    var Core = ctx.Core;
    var st = ctx.state;
    var agg = st.lastAgg;
    var targetTotalManwon = agg.validCount > 0 ? agg.avgPyPrice * st.targetPyeong : 0;
    var marginPct = Number(agg.errorMarginPct) || 5.0;
    var baseEok = targetTotalManwon / 10000;
    var bullEok = baseEok * (1 + marginPct / 100);
    var bearEok = baseEok * (1 - marginPct / 100);

    // 지역 월별 지수에서 기준시점 ~ 최신까지 시계열 추출하여 목표 평형 억 단위로 환산
    var histPoints = [];
    var row = st.regionMonthlyRow;
    var startYM = String(st.startYear) + String(st.startMonth);

    if (row && typeof row === "object" && baseEok > 0) {
      var keys = Object.keys(row)
        .filter(function (k) {
          return /^\d{6}$/.test(k) && k >= startYM && Number(row[k]) > 0;
        })
        .sort();

      if (keys.length >= 2) {
        var latestIdxVal = Number(row[keys[keys.length - 1]]);
        // 포인트가 너무 많으면 최대 14개로 균등 샘플링
        var step = Math.max(1, Math.floor((keys.length - 1) / 13));
        for (var i = 0; i < keys.length; i += step) {
          var k = keys[i];
          var scaledEok = baseEok * (Number(row[k]) / latestIdxVal);
          histPoints.push({ ym: k, val: scaledEok });
        }
        var lastK = keys[keys.length - 1];
        if (histPoints[histPoints.length - 1].ym !== lastK) {
          histPoints.push({ ym: lastK, val: baseEok });
        }
      }
    }

    if (histPoints.length < 2) {
      var initEok = baseEok > 0 ? baseEok / (1 + (Number(st.finalRatio) || 0) / 100) : 0;
      histPoints = [
        { ym: startYM, val: initEok },
        { ym: startYM, val: (initEok + baseEok) / 2 },
        { ym: Core.CURRENT_MONTH, val: baseEok }
      ];
    }

    // Y 범위 계산
    var allVals = histPoints.map(function (p) { return p.val; });
    if (!historyOnly) allVals = allVals.concat([bullEok, baseEok, bearEok]);
    var minV = Math.min.apply(null, allVals);
    var maxV = Math.max.apply(null, allVals);
    if (!isFinite(minV) || !isFinite(maxV) || maxV <= 0) {
      minV = 0; maxV = 10;
    }
    var pad = Math.max(0.2, (maxV - minV) * 0.22);
    var yMin = Math.max(0, minV - pad);
    var yMax = maxV + pad;

    var padL = 52, padR = historyOnly ? 40 : 112, padT = 22, padB = 28;
    var plotW = svgW - padL - padR;
    var plotH = svgH - padT - padB;
    var histW = historyOnly ? plotW : plotW * 0.72;
    var scenW = plotW * 0.28;

    var mapY = function (v) {
      return padT + plotH - ((v - yMin) / (yMax - yMin || 1)) * plotH;
    };

    var parts = [];
    parts.push("<svg xmlns='http://www.w3.org/2000/svg' width='" + svgW + "' height='" + svgH + "' viewBox='0 0 " + svgW + " " + svgH + "' style='display:block;width:100%;height:auto;'>");
    parts.push("<defs><linearGradient id='histAreaGrad' x1='0' y1='0' x2='0' y2='1'><stop offset='0%' stop-color='#ef4444' stop-opacity='0.18'/><stop offset='100%' stop-color='#ef4444' stop-opacity='0.01'/></linearGradient></defs>");

    // 가로 눈금선 (4등분)
    for (var g = 0; g <= 3; g++) {
      var gv = yMin + ((yMax - yMin) * g) / 3;
      var gy = mapY(gv);
      parts.push("<line x1='" + padL + "' y1='" + gy.toFixed(1) + "' x2='" + (svgW - padR) + "' y2='" + gy.toFixed(1) + "' stroke='#f1f5f9' stroke-width='1'/>");
      parts.push("<text x='" + (padL - 8) + "' y='" + (gy + 3.5).toFixed(1) + "' text-anchor='end' fill='#94a3b8' font-size='10' font-family='Noto Sans KR,sans-serif'>" + gv.toFixed(1) + "억</text>");
    }

    // 실거래/시세 추이 라인 + 영역
    var lineCoords = [];
    for (var h = 0; h < histPoints.length; h++) {
      var hx = padL + (histW * h) / Math.max(1, histPoints.length - 1);
      var hy = mapY(histPoints[h].val);
      lineCoords.push({ x: hx, y: hy, ym: histPoints[h].ym, val: histPoints[h].val });
    }

    var dLine = lineCoords.map(function (p, idx) { return (idx === 0 ? "M" : "L") + p.x.toFixed(1) + "," + p.y.toFixed(1); }).join(" ");
    var lastHist = lineCoords[lineCoords.length - 1];
    var dArea = dLine + " L" + lastHist.x.toFixed(1) + "," + (padT + plotH) + " L" + padL + "," + (padT + plotH) + " Z";

    parts.push("<path d='" + dArea + "' fill='url(#histAreaGrad)'/>");
    parts.push("<path d='" + dLine + "' fill='none' stroke='#e11d48' stroke-width='2.2' stroke-linejoin='round' stroke-linecap='round'/>");

    // 주요 시점 라벨 (처음, 중간, 끝)
    var labelIndices = [0, Math.floor(lineCoords.length / 2), lineCoords.length - 1];
    var shownIdx = {};
    for (var li = 0; li < labelIndices.length; li++) {
      var idx = labelIndices[li];
      if (shownIdx[idx] || !lineCoords[idx]) continue;
      shownIdx[idx] = true;
      var lp = lineCoords[idx];
      parts.push("<circle cx='" + lp.x.toFixed(1) + "' cy='" + lp.y.toFixed(1) + "' r='3' fill='#e11d48' stroke='#fff' stroke-width='1.2'/>");
      parts.push("<text x='" + lp.x.toFixed(1) + "' y='" + (lp.y - 8).toFixed(1) + "' text-anchor='middle' fill='#334155' font-size='9.5' font-weight='700' font-family='Noto Sans KR,sans-serif'>" + lp.val.toFixed(2) + "억</text>");
      var ymTxt = "'" + lp.ym.substr(2, 2) + "." + lp.ym.substr(4, 2);
      parts.push("<text x='" + lp.x.toFixed(1) + "' y='" + (padT + plotH + 16) + "' text-anchor='middle' fill='#94a3b8' font-size='9.5' font-family='Noto Sans KR,sans-serif'>" + ymTxt + "</text>");
    }

    if (!historyOnly) {
      // 3대 시나리오 분기선 (기준 / 공격적 +5% / 보수적 -5%)
      var endX = padL + histW + scenW;
      var midX = padL + histW + scenW * 0.5;
      var yBase = mapY(baseEok);
      var yBull = mapY(bullEok);
      var yBear = mapY(bearEok);

      // 세로 구분선 (현재 시점)
      parts.push("<line x1='" + lastHist.x.toFixed(1) + "' y1='" + padT + "' x2='" + lastHist.x.toFixed(1) + "' y2='" + (padT + plotH) + "' stroke='#cbd5e1' stroke-width='1' stroke-dasharray='3,3'/>");

      // 공격적 (+marginPct%, 빨강)
      parts.push("<path d='M" + lastHist.x.toFixed(1) + "," + lastHist.y.toFixed(1) + " Q" + midX.toFixed(1) + "," + ((lastHist.y + yBull) / 2).toFixed(1) + " " + endX.toFixed(1) + "," + yBull.toFixed(1) + "' fill='none' stroke='#dc2626' stroke-width='2'/>");
      parts.push("<circle cx='" + endX.toFixed(1) + "' cy='" + yBull.toFixed(1) + "' r='3.5' fill='#dc2626'/>");
      parts.push("<text x='" + (endX + 7).toFixed(1) + "' y='" + (yBull + 3.5).toFixed(1) + "' fill='#dc2626' font-size='10.5' font-weight='800' font-family='Noto Sans KR,sans-serif'>" + bullEok.toFixed(2) + "억 (+" + marginPct.toFixed(1) + "%)</text>");

      // 기준 적정가 (검정)
      parts.push("<line x1='" + lastHist.x.toFixed(1) + "' y1='" + lastHist.y.toFixed(1) + "' x2='" + endX.toFixed(1) + "' y2='" + yBase.toFixed(1) + "' stroke='#0f172a' stroke-width='2.2'/>");
      parts.push("<circle cx='" + endX.toFixed(1) + "' cy='" + yBase.toFixed(1) + "' r='3.5' fill='#0f172a'/>");
      parts.push("<text x='" + (endX + 7).toFixed(1) + "' y='" + (yBase + 3.5).toFixed(1) + "' fill='#0f172a' font-size='10.5' font-weight='800' font-family='Noto Sans KR,sans-serif'>" + baseEok.toFixed(2) + "억 (기준)</text>");

      // 보수적 (-marginPct%, 파랑)
      parts.push("<path d='M" + lastHist.x.toFixed(1) + "," + lastHist.y.toFixed(1) + " Q" + midX.toFixed(1) + "," + ((lastHist.y + yBear) / 2).toFixed(1) + " " + endX.toFixed(1) + "," + yBear.toFixed(1) + "' fill='none' stroke='#2563eb' stroke-width='2'/>");
      parts.push("<circle cx='" + endX.toFixed(1) + "' cy='" + yBear.toFixed(1) + "' r='3.5' fill='#2563eb'/>");
      parts.push("<text x='" + (endX + 7).toFixed(1) + "' y='" + (yBear + 3.5).toFixed(1) + "' fill='#2563eb' font-size='10.5' font-weight='800' font-family='Noto Sans KR,sans-serif'>" + bearEok.toFixed(2) + "억 (-" + marginPct.toFixed(1) + "%)</text>");

      parts.push("<text x='" + endX.toFixed(1) + "' y='" + (padT + plotH + 16) + "' text-anchor='middle' fill='#64748b' font-size='9.5' font-weight='700' font-family='Noto Sans KR,sans-serif'>시나리오</text>");
    }
    parts.push("</svg>");
    return parts.join("");
  }

  function buildCommonStyles() {
    return (
      "<style>" +
      ".pcr-shell{font-family:'Noto Sans KR','Pretendard Variable','Spoqa Han Sans Neo',sans-serif;background:#f5f7fa;color:#0f172a;box-sizing:border-box;word-break:keep-all;display:flex;flex-direction:column;}" +
      ".pcr-shell *{box-sizing:border-box;}" +
      ".pcr-topbar{background:#ffffff;border-bottom:1px solid #e2e8f0;padding:11px 26px;font-size:13px;font-weight:700;color:#334155;}" +
      ".pcr-wrap{padding:16px 26px 12px;flex:1;display:flex;flex-direction:column;}" +
      ".pcr-main-card{background:#ffffff;border:1px solid #e2e8f0;border-radius:6px;box-shadow:0 4px 16px rgba(15,23,42,0.06);overflow:hidden;flex:1;display:flex;flex-direction:column;}" +
      ".pcr-navy-bar{background:#162235;color:#ffffff;padding:13px 20px;display:flex;align-items:center;gap:10px;}" +
      ".pcr-red-pill{background:#e11d48;color:#ffffff;font-size:11px;font-weight:800;padding:3px 10px;border-radius:999px;}" +
      ".pcr-navy-title{font-size:16px;font-weight:800;letter-spacing:-0.02em;}" +
      ".pcr-grid2{display:grid;grid-template-columns:34% 66%;align-items:stretch;flex:1;}" +
      ".pcr-left{padding:9px 11px;background:#f4f6f9;border-right:1px solid #e2e8f0;display:flex;flex-direction:column;gap:5px;}" +
      ".pcr-right{padding:9px 11px;background:#f4f6f9;display:flex;flex-direction:column;gap:5px;}" +
      ".pcr-left>.pcr-info-card:first-child{display:flex;flex-direction:column;flex:1;min-height:0;}" +
      ".pcr-left .pcr-kv-row{font-size:9px;}" +
      ".pcr-left .pcr-kv-sub{font-size:7.5px;}" +
      ".pcr-right .pcr-disclaimer{margin-top:auto;}" +
      ".pcr-info-card{background:#ffffff;border:1px solid #e2e8f0;border-radius:6px;padding:6.5px 10px;}" +
      ".pcr-radar-box{width:100%;min-height:195px;flex:1;border-radius:4px;overflow:hidden;border:1px solid #cbd5e1;background:#e8edf3;}" +
      ".pcr-ic-title{font-size:13.5px;font-weight:900;color:#0f172a;margin-bottom:2px;}" +
      ".pcr-ic-sub{font-size:10px;color:#475569;line-height:1.35;}" +
      ".pcr-ic-addr{font-size:9.5px;color:#94a3b8;line-height:1.3;margin-top:1px;}" +
      ".pcr-cat-head{display:flex;align-items:center;justify-content:space-between;font-size:11.5px;font-weight:800;color:#0f172a;margin-bottom:4px;}" +
      ".pcr-cat-score{font-size:11.5px;font-weight:800;color:#0f172a;}" +
      ".pcr-seg-bar{position:relative;height:5.5px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin-bottom:5px;}" +
      ".pcr-seg-fill{height:100%;background:#162235;border-radius:999px;}" +
      ".pcr-seg-ticks{position:absolute;inset:0;display:grid;grid-template-columns:repeat(5,1fr);}" +
      ".pcr-seg-ticks span{border-right:1.5px solid #ffffff;}" +
      ".pcr-seg-ticks span:last-child{border-right:none;}" +
      ".pcr-kv-list{display:flex;flex-direction:column;gap:2.5px;}" +
      ".pcr-kv-row{display:flex;align-items:baseline;justify-content:space-between;font-size:10px;gap:6px;}" +
      ".pcr-kv-k{color:#475569;white-space:nowrap;}" +
      ".pcr-kv-v{font-weight:700;color:#0f172a;text-align:right;}" +
      ".pcr-kv-sub{display:block;font-size:8.5px;font-weight:500;color:#94a3b8;}" +
      ".pcr-infra-grid{display:grid;grid-template-columns:1fr 1fr;gap:2.5px 10px;margin-top:2px;}" +
      ".pcr-right-top{display:flex;align-items:center;justify-content:space-between;}" +
      ".pcr-mode-pills{display:inline-flex;background:#f1f5f9;padding:3px;border-radius:999px;gap:2px;}" +
      ".pcr-mpill{padding:4px 12px;border-radius:999px;font-size:11px;font-weight:700;color:#64748b;}" +
      ".pcr-mpill.on{background:#162235;color:#ffffff;}" +
      ".pcr-area-chip{border:1px solid #cbd5e1;border-radius:999px;padding:4px 12px;font-size:11.5px;font-weight:700;color:#162235;background:#ffffff;}" +
      ".pcr-comparison{border:1px solid #e2e8f0;border-radius:6px;padding:10px 12px;background:#ffffff;}" +
      ".pcr-history-card,.pcr-area-card{padding:10px 12px;min-width:0;}" +
      ".pcr-comparison-reason{font-size:10px;line-height:1.45;color:#475569;margin-top:8px;padding-top:7px;border-top:1px solid #e2e8f0;}" +
      ".pcr-area-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;gap:8px;}" +
      ".pcr-area-note{font-size:10px;color:#64748b;}" +
      ".pcr-comparison-head{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;}" +
      ".pcr-comparison-note{font-size:10px;color:#64748b;}" +
      ".pcr-comparison-grid{display:grid;gap:7px;}" +
      ".pcr-comparison-item{min-width:0;background:#fff;border:1px solid #e2e8f0;border-radius:5px;padding:7px;}" +
      ".pcr-comparison-name{font-size:11px;font-weight:800;color:#0f172a;overflow-wrap:anywhere;line-height:1.35;min-height:30px;}" +
      ".pcr-comparison-meta{font-size:9.5px;color:#475569;line-height:1.55;margin-top:3px;}" +
      ".pcr-comparison-price{font-size:11.5px;font-weight:800;color:#162235;margin-top:5px;white-space:nowrap;}" +
      ".pcr-comparison-bar{height:6px;border-radius:4px;background:#e2e8f0;margin-top:5px;overflow:hidden;}" +
      ".pcr-comparison-bar span{display:block;height:100%;border-radius:4px;background:#162235;}" +
      ".pcr-comparison-empty{font-size:11px;color:#64748b;padding:12px 0;}" +
      ".pcr-history-scenarios{display:grid;grid-template-columns:minmax(0,62fr) minmax(0,38fr);align-items:center;gap:12px;}" +
      ".pcr-history-scenarios .pcr-scen-grid{grid-template-columns:minmax(0,1fr);gap:5px;}" +
      ".pcr-history-scenarios .pcr-scen-card{padding:6px 10px;min-width:0;}" +
      ".pcr-history-scenarios .pcr-scen-lbl{font-size:10px;line-height:1.35;}" +
      ".pcr-history-scenarios .pcr-scen-val{font-size:16px;margin:1px 0;}" +
      ".pcr-history-scenarios .pcr-scen-sub{font-size:9px;line-height:1.4;}" +
      ".pcr-chart-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:2px;}" +
      ".pcr-chart-title{font-size:13px;font-weight:800;color:#0f172a;}" +
      ".pcr-chart-legend{display:flex;align-items:center;gap:10px;font-size:10.5px;color:#475569;}" +
      ".pcr-scen-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;}" +
      ".pcr-scen-card{border:1px solid #e2e8f0;border-radius:6px;padding:11px 14px;background:#ffffff;}" +
      ".pcr-scen-card.main{border:1.8px solid #0f172a;box-shadow:0 2px 8px rgba(15,23,42,0.06);}" +
      ".pcr-scen-lbl{font-size:11px;font-weight:700;color:#475569;display:flex;align-items:center;gap:5px;}" +
      ".pcr-scen-val{font-size:21px;font-weight:900;color:#0f172a;margin:3px 0 2px;letter-spacing:-0.02em;}" +
      ".pcr-scen-sub{font-size:10.5px;color:#64748b;}" +
      ".pcr-reason-box{background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:11px 14px;font-size:11.5px;color:#334155;line-height:1.6;}" +
      ".pcr-reason-title{font-weight:800;color:#0f172a;margin-bottom:4px;font-size:12px;}" +
      ".pcr-mini-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;}" +
      ".pcr-mini-cell{background:#f8fafc;border:1px solid #eef2f7;border-radius:4px;padding:8px 11px;}" +
      ".pcr-mini-lbl{font-size:10px;color:#64748b;margin-bottom:2px;}" +
      ".pcr-mini-val{font-size:12px;font-weight:800;color:#0f172a;}" +
      ".pcr-badge-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}" +
      ".pcr-pill-pink{background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-size:11px;font-weight:700;padding:4px 10px;border-radius:4px;}" +
      ".pcr-pill-gray{background:#f1f5f9;border:1px solid #cbd5e1;color:#334155;font-size:11px;font-weight:700;padding:4px 10px;border-radius:4px;}" +
      ".pcr-disclaimer{font-size:10px;color:#64748b;line-height:1.5;}" +
      ".pcr-right .pcr-reason-box,.pcr-right .pcr-mini-cell,.pcr-right .pcr-badge-row,.pcr-right .pcr-disclaimer{background:#ffffff;border:1px solid #e2e8f0;border-radius:6px;}" +
      ".pcr-right .pcr-badge-row,.pcr-right .pcr-disclaimer{padding:8px 11px;}" +
      ".pcr-right .pcr-disclaimer .pcr-badge-row{border:0;padding:0;margin-bottom:7px;}" +
      ".pcr-bottom-bar{padding:8px 26px 14px;display:flex;align-items:flex-end;justify-content:space-between;font-size:10.5px;color:#94a3b8;}" +
      ".pcr-brand-foot{font-size:13px;font-weight:800;color:#e11d48;}" +
      ".pcr-brand-foot span{font-weight:500;color:#64748b;font-size:11.5px;margin-left:4px;}" +
      ".pcr-table{width:100%;border-collapse:collapse;font-size:10px;}" +
      ".pcr-table th,.pcr-table td{border:1px solid #e2e8f0;padding:5px 6px;text-align:center;}" +
      ".pcr-table th{background:#f1f5f9;color:#162235;font-weight:700;}" +
      ".pcr-table td.left{text-align:left;font-weight:700;}" +
      ".pcr-table td.num{text-align:right;font-weight:700;color:#162235;}" +
      "</style>"
    );
  }

  function buildSegmentBar(score) {
    var pct = Math.max(0, Math.min(100, Number(score) || 0));
    return (
      "<div class='pcr-seg-bar'>" +
        "<div class='pcr-seg-fill' style='width:" + pct.toFixed(1) + "%'></div>" +
        "<div class='pcr-seg-ticks'><span></span><span></span><span></span><span></span><span></span></div>" +
      "</div>"
    );
  }

  function formatStationLine(rawLine) {
    if (!rawLine) return "";
    if (Array.isArray(rawLine)) return rawLine.join(", ");
    var s = String(rawLine).replace(/[\[\]'"]/g, "").trim();
    return s;
  }

  /**
   * 좌측 입지 분석 5단 카드 (사업지 개요 + 주거/조건 + 교육 + 교통 + 인프라)
   */
  function buildLeftLocationPanel(ctx, rows, repGrade, mapDataUrl) {
    var Core = ctx.Core;
    var st = ctx.state;
    // 사업지 최근접 단지(입지 실측 참조용)
    var refApt =
      (st.rawCandidates && st.rawCandidates[0]) ||
      (rows.length > 0 ? rows[0].apt : {}) ||
      {};

    var livingScore = Number(refApt["주거총점"]) || 0;
    var eduScore = Number(refApt["학군총점"]) || 0;
    var transScore = Number(refApt["교통총점"]) || 0;
    var infraScore = Number(refApt["인프라총점"]) || 0;

    var elemDist = Number(refApt["초등학교거리"]);
    var elemDistStr = isFinite(elemDist) && elemDist > 0 ? Math.round(elemDist) + "m" : "-";
    var midAch = Number(refApt["중학교학업성취도"]);
    var midAchStr = isFinite(midAch) && midAch > 0 ? midAch.toFixed(1) + "%" : "-";
    var aca500 = (Number(refApt["500m이내학원가"]) || 0) + "개 (총 " + (Number(refApt["500m이내학원수"]) || 0) + "개 학원)";
    var aca1km = (Number(refApt["1km이내학원가"]) || 0) + "개 (총 " + (Number(refApt["1km이내학원수"]) || 0) + "개 학원)";
    var harm300 = (Number(refApt["300m이내유흥주점"]) || 0) + (Number(refApt["300m이내단란주점"]) || 0) + (Number(refApt["300m이내모텔"]) || 0);

    var rrP = window.RRTransportHelper;
    var isProvRef = rrP ? rrP.isProvincialTransport(refApt) : false;
    var stName = rrP
      ? rrP.formatNearestNameOnly(refApt, false)
      : (refApt["가까운역이름"] && refApt["가까운역이름"] !== "NA" ? refApt["가까운역이름"] + "역" : "-");
    var stDist = Number(refApt["가까운역거리"]);
    var stDistStr = rrP
      ? (function () {
          var formatted = rrP.formatNearestTransit(refApt, false);
          if (!formatted || formatted === "--" || formatted === stName) return "";
          return formatted.indexOf(stName) === 0 ? formatted.slice(stName.length).trim() : "";
        })()
      : (isFinite(stDist) && stDist > 0 ? "(" + Math.round(stDist) + "m)" : "");
    var stLine = formatStationLine(refApt["역노선"]);
    var key30m = (Number(refApt["30분이내주요거점역"]) || 0) + "개";
    var key1h = (Number(refApt["1시간이내주요거점역"]) || 0) + "개";

    var comm300 = (Number(refApt["300m이내상권"]) || 0) + "개 (총 " + (Number(refApt["300m이내점포수"]) || 0) + "개 지점)";
    var dept3km = (Number(refApt["3km이내백화점수"]) || 0) + "개";
    var outlet5km = (Number(refApt["5km이내아울렛몰수"]) || 0) + "개";
    var mart1km = (Number(refApt["1km이내대형먀트수"]) || 0) + "개";
    var hosp5km = (Number(refApt["5km이내대형병원수"]) || 0) + "개";
    var park500 = (Number(refApt["500m이내공원수"]) || 0) + "개";
    var bigPark = (Number(refApt["800m이내대형공원수"]) || 0) + "개";
    var hosp500 = (Number(refApt["500m이내병원수"]) || 0) + "개";
    var dis3km = (Number(refApt["3km이내혐오시설수"]) || 0) + "개";

    var refName = refApt["아파트명"] || "-";
    var refDist = refApt._distanceKm != null ? Core.formatDistance(refApt._distanceKm) : "";
    var refAddr = refApt["법정동주소"] || ctx.regionLabel;
    var refRoad = refApt["도로명주소"] || "";
    var rSign = st.finalRatio >= 0 ? "+" : "";
    var selectedRows = [];
    for (var slotIdx = 0; slotIdx < ctx.slots.length; slotIdx++) {
      var slot = ctx.slots[slotIdx];
      var selectedApt = slot && slot.code ? ctx.findCandidateByCode(slot.code) : null;
      if (selectedApt) selectedRows.push({ slotNo: slotIdx + 1, apt: selectedApt });
    }
    var radarContent = mapDataUrl
      ? "<img src='" + mapDataUrl + "' style='display:block;width:100%;height:100%;object-fit:cover;' />"
      : buildRadarMapSvg(ctx, selectedRows, 420, 195, true);

    return (
      // 1. 사업지 헤더 카드 + 좌측 상단 지도 주변 환경 이미지
      "<div class='pcr-info-card'>" +
        "<div class='pcr-ic-title'>" + ctx.regionLabel + " 사업지 <span style='color:" + repGrade.color + ";'>(Rank " + repGrade.grade + ")</span></div>" +
        "<div class='pcr-ic-sub'>목표 " + (st.targetHouseholds > 0 ? st.targetHouseholds.toLocaleString() + "세대" : "세대수 무관") + ", " + st.targetPyeong + "평 기준 (기준 " + st.startYear + "-" + st.startMonth + ")</div>" +
        "<div class='pcr-ic-addr' style='margin-bottom:5px;'>(참조) " + refName + (refDist ? " (" + refDist + ")" : "") + (refRoad ? " / " + refRoad : " / " + refAddr) + "</div>" +
        "<div class='pcr-radar-box'>" + radarContent + "</div>" +
      "</div>" +

      // 2. 주거 / 분양 조건 카드
      "<div class='pcr-info-card'>" +
        "<div class='pcr-cat-head'><span>주거 / 사업지 조건</span><span class='pcr-cat-score'>" + livingScore.toFixed(2) + "</span></div>" +
        buildSegmentBar(livingScore) +
        "<div class='pcr-kv-list'>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>목표 세대수</span><span class='pcr-kv-v'>" + (st.targetHouseholds > 0 ? st.targetHouseholds.toLocaleString() + "세대" : "무관") + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>기준시점</span><span class='pcr-kv-v'>" + st.startYear + "년 " + Number(st.startMonth) + "월</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>주택상승 / CPI</span><span class='pcr-kv-v'>" + st.housingRatio.toFixed(1) + "% / " + st.cpiRatio.toFixed(1) + "%</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>임의가중치 / 총상승</span><span class='pcr-kv-v'>" + st.addonRatio.toFixed(1) + "% / " + rSign + st.finalRatio.toFixed(1) + "%</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>건물 감가 기준</span><span class='pcr-kv-v'>" + (st.depMode === "DEP_default" ? "HUG 기본값" : "연 " + st.customDepRate.toFixed(2) + "%") + "</span></div>" +
        "</div>" +
      "</div>" +

      // 3. 교육 카드
      "<div class='pcr-info-card'>" +
        "<div class='pcr-cat-head'><span>교육</span><span class='pcr-cat-score'>" + eduScore.toFixed(2) + "</span></div>" +
        buildSegmentBar(eduScore) +
        "<div class='pcr-kv-list'>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>초등학교 거리</span><span class='pcr-kv-v'>" + elemDistStr + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>중학교 학업성취도</span><span class='pcr-kv-v'>" + midAchStr + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>500m 이내 학원</span><span class='pcr-kv-v'>" + aca500 + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>1km 이내 학원</span><span class='pcr-kv-v'>" + aca1km + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>300m 이내 유흥/모텔</span><span class='pcr-kv-v'>" + harm300 + "개</span></div>" +
        "</div>" +
      "</div>" +

      // 4. 교통 카드
      "<div class='pcr-info-card'>" +
        "<div class='pcr-cat-head'><span>교통</span><span class='pcr-cat-score'>" + transScore.toFixed(2) + "</span></div>" +
        buildSegmentBar(transScore) +
        "<div class='pcr-kv-list'>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>가장 가까운 역</span><span class='pcr-kv-v'>" + stName + stDistStr + (stLine ? "<span class='pcr-kv-sub'>" + stLine + "</span>" : "") + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>30분 이내 도착 주요역</span><span class='pcr-kv-v'>" + key30m + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>1시간 이내 도착 주요역</span><span class='pcr-kv-v'>" + key1h + "</span></div>" +
        "</div>" +
      "</div>" +

      // 5. 인프라 카드
      "<div class='pcr-info-card'>" +
        "<div class='pcr-cat-head'><span>인프라</span><span class='pcr-cat-score'>" + infraScore.toFixed(2) + "</span></div>" +
        buildSegmentBar(infraScore) +
        "<div class='pcr-kv-list'>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>300m 이내 상권</span><span class='pcr-kv-v'>" + comm300 + "</span></div>" +
        "</div>" +
        "<div class='pcr-infra-grid'>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>3km 백화점</span><span class='pcr-kv-v'>" + dept3km + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>5km 아울렛/몰</span><span class='pcr-kv-v'>" + outlet5km + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>1km 대형마트</span><span class='pcr-kv-v'>" + mart1km + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>5km 대형병원</span><span class='pcr-kv-v'>" + hosp5km + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>500m 공원</span><span class='pcr-kv-v'>" + park500 + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>800m 대형공원</span><span class='pcr-kv-v'>" + bigPark + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>500m 병원</span><span class='pcr-kv-v'>" + hosp500 + "</span></div>" +
          "<div class='pcr-kv-row'><span class='pcr-kv-k'>3km 혐오시설</span><span class='pcr-kv-v'>" + dis3km + "</span></div>" +
        "</div>" +
      "</div>"
    );
  }

  function escapeReportText(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch];
    });
  }

  function buildComparisonCards(ctx, rows) {
    if (!rows.length) return "<div class='pcr-comparison-empty'>유효한 비교단지가 없습니다.</div>";
    var maxPrice = Math.max.apply(null, rows.map(function (row) { return Number(row.calc.pricePerPyeong) || 0; })) || 1;
    var cards = rows.map(function (row) {
      var apt = row.apt, calc = row.calc;
      var price = Number(calc.pricePerPyeong) || 0;
      var year = Number(apt._buildYear);
      var households = Number(apt._households);
      var distance = apt._distanceKm == null ? NaN : Number(apt._distanceKm);
      var similarity = apt._matchScore == null ? NaN : Number(apt._matchScore);
      var size = Number(calc.pyeong);
      return "<div class='pcr-comparison-item'>" +
        "<div class='pcr-comparison-name'>" + row.slotNo + ". " + escapeReportText(apt["아파트명"] || "단지명 없음") + "</div>" +
        "<div class='pcr-comparison-meta'>" +
          (year > 0 ? year + "년 준공" : "준공년도 -") + "<br>" +
          (households > 0 ? Math.round(households).toLocaleString() + "세대" : "세대수 -") + ", " + (isFinite(distance) && distance >= 0 ? escapeReportText(ctx.Core.formatDistance(distance)) : "거리 -") + "<br>" +
          (size > 0 ? size + "평" : "평형 -") + ", 유사도 " + (isFinite(similarity) ? similarity + "점" : "-") +
        "</div>" +
        "<div class='pcr-comparison-price'>" + Math.round(price).toLocaleString() + "만원/평</div>" +
        "<div class='pcr-comparison-bar'><span style='width:" + Math.max(0, Math.min(100, price / maxPrice * 100)).toFixed(1) + "%'></span></div>" +
      "</div>";
    });
    return "<div class='pcr-comparison-grid' style='grid-template-columns:repeat(" + cards.length + ",minmax(0,1fr))'>" + cards.join("") + "</div>";
  }

  /**
   * A4 가로 (1400 × 990px) 리얼랭커스 프리미엄 애널리틱스 PNG 템플릿
   */
  function buildLandscapeHtml(ctx, mapDataUrl) {
    var Core = ctx.Core;
    var st = ctx.state;
    var agg = st.lastAgg;
    var rows = collectValidRows(ctx);
    var stamp = getTodayStamp();

    var avgPy = agg.validCount > 0 ? agg.avgPyPrice : 0;
    var marginPct = Number(agg.errorMarginPct) || 5.0;
    var baseManwon = avgPy * st.targetPyeong;
    var bullManwon = baseManwon * (1 + marginPct / 100);
    var bearManwon = baseManwon * (1 - marginPct / 100);
    var rSign = st.finalRatio >= 0 ? "+" : "";

    var avgScore = 0;
    var avgSim = 0;
    for (var i = 0; i < rows.length; i++) {
      avgScore += Number(rows[i].apt["가치 총점"]) || 0;
      avgSim += Number(rows[i].apt._matchScore) || 0;
    }
    if (rows.length > 0) {
      avgScore /= rows.length;
      avgSim /= rows.length;
    }
    var repGrade = getGradeInfo(avgScore || 65);
    var spreadPct = agg.minPyPrice > 0 ? (((agg.maxPyPrice - agg.minPyPrice) / agg.minPyPrice) * 100).toFixed(1) : "0.0";

    var leftPanelHtml = buildLeftLocationPanel(ctx, rows, repGrade, mapDataUrl);
    var chartSvg = buildScenarioChartSvg(ctx, 520, 200, true);
    var comparisonCards = buildComparisonCards(ctx, rows);

    var fmtPy = function (py) {
      return agg.validCount > 0 ? Core.formatEok(avgPy * py) : "--";
    };

    return (
      buildCommonStyles() +
      "<div class='pcr-shell' style='width:1400px;min-height:990px;'>" +
        "<div class='pcr-topbar'>주변 입지 환경 및 적정 분양가 분석 | 리얼랭커스</div>" +
        "<div class='pcr-wrap'>" +
          "<div class='pcr-main-card'>" +
            "<div class='pcr-navy-bar'>" +
              "<span class='pcr-navy-title'>" + ctx.regionLabel + " 적정 분양가 분석</span>" +
            "</div>" +
            "<div class='pcr-grid2'>" +
              // 좌측 열: 리얼랭커스 입지 환경 5단 카드
              "<div class='pcr-left'>" + leftPanelHtml + "</div>" +

              // 우측 열
              "<div class='pcr-right'>" +
                "<div class='pcr-comparison'>" +
                  "<div class='pcr-comparison-head'><div class='pcr-chart-title'>비교 아파트 단지 및 적정 평단가</div><div class='pcr-comparison-note'>유효 " + rows.length + "개 단지, 보정 후 기준 / 막대는 표본 내 상대 크기</div></div>" +
                  comparisonCards +
                  "<div class='pcr-comparison-reason'><strong>기준 적정 분양가 산출 근거</strong><br>" +
                    "• <strong>거시 환경</strong>: 기준시점(" + st.startYear + "년 " + Number(st.startMonth) + "월) 대비 주택상승률 " + st.housingRatio.toFixed(2) + "%, CPI " + st.cpiRatio.toFixed(2) + "%, 임의가중치 " + st.addonRatio.toFixed(2) + "% (총 " + rSign + st.finalRatio.toFixed(2) + "%) 반영<br>" +
                    "• <strong>표본 선정</strong>: 사업지 최근접 100개 중 거리(55%), 신축성(25%), 세대수 유사도(20%) 기준 유효 " + agg.validCount + "개 단지 선정 (재건축 " + (st.excludeReconstruction ? "제외" : "포함") + ")<br>" +
                    "• <strong>보정 및 집계</strong>: " + (st.depMode === "DEP_default" ? "HUG 연차별 신축 환산 계수" : "연 " + st.customDepRate.toFixed(2) + "% 정액 감가") + " 적용 후 " + (st.avgMode === "weighted" ? "유사도 가중평균" : "단순평균") + " 산출" +
                  "</div>" +
                "</div>" +
                "<div class='pcr-info-card pcr-history-card'>" +
                  "<div class='pcr-chart-title'>지역 시세 추이</div>" +
                  "<div class='pcr-history-scenarios'>" +
                    "<div>" + chartSvg + "</div>" +
                    "<div class='pcr-scen-grid'>" +
                      "<div class='pcr-scen-card main'>" +
                        "<div class='pcr-scen-lbl'><span style='color:#0f172a;'>◉</span> 기준 적정 분양가</div>" +
                        "<div class='pcr-scen-val'>" + (baseManwon > 0 ? Core.formatEok(baseManwon) : "--") + "</div>" +
                        "<div class='pcr-scen-sub'>" + (agg.validCount > 0 ? "@" + Math.round(avgPy).toLocaleString() + "만원/평 (±" + marginPct.toFixed(1) + "%)" : "유효 비교단지 없음") + "</div>" +
                      "</div>" +
                      "<div class='pcr-scen-card'>" +
                        "<div class='pcr-scen-lbl'><span style='color:#dc2626;'>●</span> 공격적 시나리오 (+" + marginPct.toFixed(1) + "%)</div>" +
                        "<div class='pcr-scen-val'>" + (bullManwon > 0 ? Core.formatEok(bullManwon) : "--") + "</div>" +
                        "<div class='pcr-scen-sub'>" + (agg.validCount > 0 ? "@" + Math.round(avgPy * (1 + marginPct / 100)).toLocaleString() + "만원/평, 상단 오차범위" : "유효 비교단지 없음") + "</div>" +
                      "</div>" +
                      "<div class='pcr-scen-card'>" +
                        "<div class='pcr-scen-lbl'><span style='color:#2563eb;'>●</span> 보수적 시나리오 (-" + marginPct.toFixed(1) + "%)</div>" +
                        "<div class='pcr-scen-val'>" + (bearManwon > 0 ? Core.formatEok(bearManwon) : "--") + "</div>" +
                        "<div class='pcr-scen-sub'>" + (agg.validCount > 0 ? "@" + Math.round(avgPy * (1 - marginPct / 100)).toLocaleString() + "만원/평, 하단 오차범위" : "유효 비교단지 없음") + "</div>" +
                      "</div>" +
                    "</div>" +
                  "</div>" +
                "</div>" +
                "<div class='pcr-info-card pcr-area-card'>" +
                  "<div class='pcr-area-head'><div class='pcr-chart-title'>평형별 추천 평단가</div><div class='pcr-area-note'>" + (agg.validCount > 0 ? "동일 평단가 적용: @" + Math.round(avgPy).toLocaleString() + "만원/평 / 아래 금액은 평형별 예상 총액" : "유효 비교단지 없음") + "</div></div>" +
                  "<div class='pcr-mini-grid'>" +
                    "<div class='pcr-mini-cell'><div class='pcr-mini-lbl'>소형 (12평 / 17평)</div><div class='pcr-mini-val'>" + fmtPy(12) + " / " + fmtPy(17) + "</div></div>" +
                    "<div class='pcr-mini-cell'><div class='pcr-mini-lbl'>중소형 (24평 / 27평)</div><div class='pcr-mini-val'>" + fmtPy(24) + " / " + fmtPy(27) + "</div></div>" +
                    "<div class='pcr-mini-cell'><div class='pcr-mini-lbl'>국민평형 (30평 / 34평)</div><div class='pcr-mini-val'>" + fmtPy(30) + " / " + fmtPy(34) + "</div></div>" +
                    "<div class='pcr-mini-cell'><div class='pcr-mini-lbl'>중대형 (45평 / 55평)</div><div class='pcr-mini-val'>" + fmtPy(45) + " / " + fmtPy(55) + "</div></div>" +
                    "<div class='pcr-mini-cell'><div class='pcr-mini-lbl'>대형 (60평)</div><div class='pcr-mini-val'>" + fmtPy(60) + "</div></div>" +
                    "<div class='pcr-mini-cell'><div class='pcr-mini-lbl'>표본 평단가 범위</div><div class='pcr-mini-val'>" + (agg.validCount > 0 ? Math.round(agg.minPyPrice).toLocaleString() + " ~ " + Math.round(agg.maxPyPrice).toLocaleString() + "만원/평" : "--") + "</div></div>" +
                  "</div>" +
                "</div>" +
                "<div class='pcr-info-card pcr-disclaimer'>" +
                  "<div class='pcr-badge-row'>" +
                    "<span class='pcr-pill-pink'>표본 평균 유사도 " + avgSim.toFixed(1) + "점 (유효 " + agg.validCount + "개 단지)</span>" +
                    "<span class='pcr-pill-gray'>적정 오차범위 ±" + marginPct.toFixed(1) + "% (추천 " + (agg.validCount > 0 ? "@" + Math.round(avgPy).toLocaleString() + "만원/평" : "--") + ")</span>" +
                  "</div>" +
                  "<div>※ 본 화면의 적정 분양가, 시나리오 가격 및 모든 분석 수치는 과거 실거래가, 입지, 거시 지표를 기반으로 산출된 통계적 추정치이며 단순 참고용입니다. 실제 분양가와 차이가 발생할 수 있으며 최종 의사결정에 대한 책임은 이용자 본인에게 있습니다.</div>" +
                "</div>" +
              "</div>" +
            "</div>" +
          "</div>" +
        "</div>" +
        "<div class='pcr-bottom-bar'>" +
          "<div>Captured at<br>" + stamp.dotDate + "</div>" +
          "<div class='pcr-brand-foot'>리얼랭커스<span>| realrankus.com</span></div>" +
        "</div>" +
      "</div>"
    );
  }

  /**
   * A4 세로 (794 × 1123px) 리얼랭커스 프리미엄 상세 분석 PDF 리포트 템플릿
   */
  function buildPortraitReportHtml(ctx) {
    var Core = ctx.Core;
    var st = ctx.state;
    var agg = st.lastAgg;
    var rows = collectValidRows(ctx);
    var stamp = getTodayStamp();

    var avgPy = agg.validCount > 0 ? agg.avgPyPrice : 0;
    var marginPct = Number(agg.errorMarginPct) || 5.0;
    var baseManwon = avgPy * st.targetPyeong;
    var bullManwon = baseManwon * (1 + marginPct / 100);
    var bearManwon = baseManwon * (1 - marginPct / 100);
    var rSign = st.finalRatio >= 0 ? "+" : "";
    var spreadPct = agg.minPyPrice > 0 ? (((agg.maxPyPrice - agg.minPyPrice) / agg.minPyPrice) * 100).toFixed(1) : "0.0";

    var avgSim = 0;
    for (var i = 0; i < rows.length; i++) avgSim += Number(rows[i].apt._matchScore) || 0;
    if (rows.length > 0) avgSim /= rows.length;

    var radarSvg = buildRadarMapSvg(ctx, rows, 310, 175);
    var chartSvg = buildScenarioChartSvg(ctx, 420, 175);

    var compRows = "";
    for (var j = 0; j < rows.length; j++) {
      var r = rows[j];
      compRows +=
        "<tr>" +
          "<td><span style='color:" + r.gradeInfo.color + ";border:1px solid " + r.gradeInfo.color + ";padding:1px 4px;border-radius:3px;font-weight:800;'>" + r.gradeInfo.grade + "</span></td>" +
          "<td class='left'>" + r.apt["아파트명"] + "</td>" +
          "<td>" + Core.formatDistance(r.apt._distanceKm) + "</td>" +
          "<td>" + r.apt._buildYear + "</td>" +
          "<td>" + r.apt._households.toLocaleString() + "</td>" +
          "<td>" + r.apt._matchScore + "</td>" +
          "<td>" + r.calc.pyeong + "평</td>" +
          "<td class='num'>" + Core.formatEok(r.calc.basePrice) + "</td>" +
          "<td class='num'>" + Core.formatEok(r.calc.newBuildPrice) + "</td>" +
          "<td class='num'>" + Core.formatEok(r.calc.adjustedPrice) + "</td>" +
          "<td class='num' style='color:#dc2626;'>" + Math.round(r.calc.pricePerPyeong).toLocaleString() + "만</td>" +
        "</tr>";
    }

    var fmtPy = function (py) {
      return agg.validCount > 0 ? Core.formatEok(avgPy * py) : "--";
    };

    return (
      buildCommonStyles() +
      "<div class='pcr-shell' style='width:794px;min-height:1123px;'>" +
        "<div class='pcr-topbar' style='padding:9px 20px;font-size:12px;'>리얼랭커스 분양가 적정성 상세 분석 리포트</div>" +
        "<div class='pcr-wrap' style='padding:12px 20px 8px;'>" +
          "<div class='pcr-main-card'>" +
            "<div class='pcr-navy-bar' style='padding:11px 16px;'>" +
              "<span class='pcr-red-pill'>AI 분양가 분석</span>" +
              "<span class='pcr-navy-title' style='font-size:14.5px;'>" + ctx.regionLabel + " 적정 분양가 상세 분석</span>" +
            "</div>" +
            "<div style='padding:14px 16px;display:flex;flex-direction:column;gap:11px;flex:1;'>" +
              // 3대 시나리오
              "<div class='pcr-scen-grid'>" +
                "<div class='pcr-scen-card main' style='padding:9px 11px;'>" +
                  "<div class='pcr-scen-lbl'><span style='color:#0f172a;'>◉</span> 기준 적정 분양가 (" + st.targetPyeong + "평)</div>" +
                  "<div class='pcr-scen-val' style='font-size:18px;'>" + (baseManwon > 0 ? Core.formatEok(baseManwon) : "--") + "</div>" +
                  "<div class='pcr-scen-sub'>@" + Math.round(avgPy).toLocaleString() + "만원/평 (±" + marginPct.toFixed(1) + "%)</div>" +
                "</div>" +
                "<div class='pcr-scen-card' style='padding:9px 11px;'>" +
                  "<div class='pcr-scen-lbl'><span style='color:#dc2626;'>●</span> 공격적 시나리오 (+" + marginPct.toFixed(1) + "%)</div>" +
                  "<div class='pcr-scen-val' style='font-size:18px;'>" + (bullManwon > 0 ? Core.formatEok(bullManwon) : "--") + "</div>" +
                  "<div class='pcr-scen-sub'>@" + Math.round(avgPy * (1 + marginPct / 100)).toLocaleString() + "만원/평</div>" +
                "</div>" +
                "<div class='pcr-scen-card' style='padding:9px 11px;'>" +
                  "<div class='pcr-scen-lbl'><span style='color:#2563eb;'>●</span> 보수적 시나리오 (-" + marginPct.toFixed(1) + "%)</div>" +
                  "<div class='pcr-scen-val' style='font-size:18px;'>" + (bearManwon > 0 ? Core.formatEok(bearManwon) : "--") + "</div>" +
                  "<div class='pcr-scen-sub'>@" + Math.round(avgPy * (1 - marginPct / 100)).toLocaleString() + "만원/평</div>" +
                "</div>" +
              "</div>" +

              // 위치도 + 시나리오 라인차트 나란히
              "<div style='display:grid;grid-template-columns:1fr 1.35fr;gap:10px;align-items:stretch;'>" +
                "<div style='display:flex;flex-direction:column;gap:4px;'>" +
                  "<div style='font-size:11px;font-weight:800;color:#162235;'>1. 주변 비교단지 위치도</div>" +
                  "<div class='pcr-radar-box' style='height:175px;'>" + radarSvg + "</div>" +
                "</div>" +
                "<div style='display:flex;flex-direction:column;gap:4px;'>" +
                  "<div style='font-size:11px;font-weight:800;color:#162235;'>2. 지역 시세 추이 및 3대 시나리오</div>" +
                  "<div style='border:1px solid #e2e8f0;border-radius:4px;padding:4px;background:#fff;'>" + chartSvg + "</div>" +
                "</div>" +
              "</div>" +

              // 산출 근거
              "<div class='pcr-reason-box' style='padding:9px 12px;font-size:10.5px;'>" +
                "<div class='pcr-reason-title' style='font-size:11px;'>ⓘ 적정 분양가 산출 근거 및 전제 조건</div>" +
                "• <strong>거시 환경</strong>: 기준시점(" + st.startYear + "년 " + Number(st.startMonth) + "월) 대비 주택상승률 " + st.housingRatio.toFixed(2) + "%, CPI " + st.cpiRatio.toFixed(2) + "%, 임의가중치 " + st.addonRatio.toFixed(2) + "% (총 " + rSign + st.finalRatio.toFixed(2) + "%)<br>" +
                "• <strong>단지 조건</strong>: 목표 세대수 " + (st.targetHouseholds > 0 ? st.targetHouseholds.toLocaleString() + "세대" : "무관") + ", 재건축 " + (st.excludeReconstruction ? "제외" : "포함") + ", 건물 감가 " + (st.depMode === "DEP_default" ? "HUG 기본값" : "연 " + st.customDepRate.toFixed(2) + "%") + " 적용" +
              "</div>" +

              // 평형별 예상 분양가 2x3
              "<div>" +
                "<div style='font-size:11px;font-weight:800;color:#162235;margin-bottom:5px;'>3. 평형별 예상 분양가 요약 (12평 ~ 60평)</div>" +
                "<div class='pcr-mini-grid'>" +
                  "<div class='pcr-mini-cell'><div class='pcr-mini-lbl'>소형 (12평 / 17평)</div><div class='pcr-mini-val'>" + fmtPy(12) + " / " + fmtPy(17) + "</div></div>" +
                  "<div class='pcr-mini-cell'><div class='pcr-mini-lbl'>중소형 (24평 / 27평)</div><div class='pcr-mini-val'>" + fmtPy(24) + " / " + fmtPy(27) + "</div></div>" +
                  "<div class='pcr-mini-cell'><div class='pcr-mini-lbl'>국민평형 (30평 / 34평)</div><div class='pcr-mini-val'>" + fmtPy(30) + " / " + fmtPy(34) + "</div></div>" +
                  "<div class='pcr-mini-cell'><div class='pcr-mini-lbl'>중대형 (45평 / 55평)</div><div class='pcr-mini-val'>" + fmtPy(45) + " / " + fmtPy(55) + "</div></div>" +
                  "<div class='pcr-mini-cell'><div class='pcr-mini-lbl'>대형 (60평)</div><div class='pcr-mini-val'>" + fmtPy(60) + "</div></div>" +
                  "<div class='pcr-mini-cell'><div class='pcr-mini-lbl'>표본 평단가 범위</div><div class='pcr-mini-val'>" + Math.round(agg.minPyPrice).toLocaleString() + " ~ " + Math.round(agg.maxPyPrice).toLocaleString() + "만</div></div>" +
                "</div>" +
              "</div>" +

              // 비교단지 상세 테이블
              "<div>" +
                "<div style='font-size:11px;font-weight:800;color:#162235;margin-bottom:5px;'>4. 비교 단지별 상세 산출 근거 (" + rows.length + "개)</div>" +
                "<table class='pcr-table'>" +
                  "<thead><tr><th>RANK</th><th>단지명</th><th>거리</th><th>준공</th><th>세대</th><th>유사도</th><th>평형</th><th>기준가</th><th>신축환산</th><th>상승반영</th><th>평단가</th></tr></thead>" +
                  "<tbody>" + (compRows || "<tr><td colspan='11'>유효한 비교단지가 없습니다.</td></tr>") + "</tbody>" +
                "</table>" +
              "</div>" +

              "<div class='pcr-badge-row' style='margin-top:auto;'>" +
                "<span class='pcr-pill-pink'>표본 평균 유사도 " + avgSim.toFixed(1) + "점 (유효 " + agg.validCount + "개 단지)</span>" +
                "<span class='pcr-pill-gray'>표본 편차 ±" + spreadPct + "%</span>" +
              "</div>" +
              "<div class='pcr-disclaimer'>※ 본 리포트의 분석 수치는 과거 실거래가, 입지, 거시 지표를 기반으로 산출된 통계적 추정치이며 단순 참고용입니다. 실제 분양가와 차이가 발생할 수 있으며 최종 판단에 대한 책임은 이용자 본인에게 있습니다.</div>" +
            "</div>" +
          "</div>" +
        "</div>" +
        "<div class='pcr-bottom-bar' style='padding:6px 20px 10px;'>" +
          "<div>Captured at " + stamp.dotDate + "</div>" +
          "<div class='pcr-brand-foot'>리얼랭커스<span>| realrankus.com</span></div>" +
        "</div>" +
      "</div>"
    );
  }

  function renderOffscreenToCanvas(html, widthPx, scale) {
    return new Promise(function (resolve, reject) {
      if (typeof html2canvas === "undefined") {
        reject(new Error("html2canvas 라이브러리가 로드되지 않았습니다."));
        return;
      }
      var host = document.createElement("div");
      host.style.position = "fixed";
      host.style.left = "-99999px";
      host.style.top = "0";
      host.style.width = widthPx + "px";
      host.style.zIndex = "-1";
      host.innerHTML = html;
      document.body.appendChild(host);

      var target = host.querySelector(".pcr-shell") || host;
      setTimeout(function () {
        html2canvas(target, {
          scale: scale || 2,
          useCORS: true,
          backgroundColor: "#f5f7fa",
          width: widthPx,
          windowWidth: widthPx
        })
          .then(function (canvas) {
            host.remove();
            resolve(canvas);
          })
          .catch(function (err) {
            host.remove();
            reject(err);
          });
      }, 90);
    });
  }

  /**
   * 실제 네이버 지도 타일 + radarMap.html 동일 주변 입지 환경 오버레이 합성 스냅샷
   * (상권/학원가 폴리곤, 250m/500m/1km 반경원, 지하철역/초·중학교 거리 점선 & 배지, 인프라 마커, 선택 단지 및 사업지 마커)
   */
  function captureSurroundingMapDataUrl(ctx, boxW, boxH) {
    return new Promise(function (resolve) {
      var st = ctx.state || {};
      var lat = Number(st.lat);
      var lng = Number(st.lng);
      if (
        typeof document === "undefined" ||
        typeof naver === "undefined" ||
        !naver.maps ||
        typeof html2canvas !== "function" ||
        !isFinite(lat) ||
        !isFinite(lng) ||
        lat === 0 ||
        lng === 0
      ) {
        resolve(null);
        return;
      }

      var Core = ctx.Core;
      var rows = collectValidRows(ctx);
      var refApt =
        (st.rawCandidates && st.rawCandidates[0]) ||
        (rows.length > 0 ? rows[0].apt : {}) ||
        {};

      var RADAR_COLORS = {
        "백화점": "#6A5A94",
        "아울렛": "#8B4F2E",
        "마트": "#D4AF00",
        "상권": "#A24034",
        "대형병원": "#336970",
        "대형공원": "#355E35",
        "지하철역": "#3F5682",
        "초등학교": "#C49B00",
        "중학교": "#6D872C",
        "학원가": "#6A4792"
      };

      // radarMap.html 기본 시야(반경 250m/500m/1km가 가장 잘 보이는 줌 레벨 14)
      var zoomLv = 14;

      var host = document.createElement("div");
      host.style.cssText =
        "position:fixed;left:-12000px;top:0;width:" + boxW + "px;height:" + boxH + "px;overflow:hidden;background:#e8edf3;z-index:-1;";
      document.body.appendChild(host);

      var tempMap = null;
      var cleaned = false;
      function cleanup() {
        if (cleaned) return;
        cleaned = true;
        try {
          if (tempMap && typeof tempMap.destroy === "function") tempMap.destroy();
        } catch (e) {}
        try {
          if (host && host.parentNode) host.parentNode.removeChild(host);
        } catch (e) {}
      }

      try {
        var mapOptions = {
          center: new naver.maps.LatLng(lat, lng),
          zoom: zoomLv,
          zoomControl: false,
          scaleControl: false,
          mapDataControl: false,
          logoControl: false
        };
        // Request 2x source tiles for capture even on standard-density displays.
        try {
          var preset = naver.maps.NaverStyleMapTypeOptions;
          if (preset && typeof preset.getMapTypes === "function") {
            mapOptions.mapTypes = preset.getMapTypes({ hd: true });
          }
        } catch (hdErr) {
          // Older SDKs can still capture the default map.
        }
        tempMap = new naver.maps.Map(host, mapOptions);
      } catch (mapErr) {
        cleanup();
        resolve(null);
        return;
      }

      function drawRoundedRect(c2d, x, y, w, h, r) {
        c2d.beginPath();
        c2d.moveTo(x + r, y);
        c2d.lineTo(x + w - r, y);
        c2d.quadraticCurveTo(x + w, y, x + w, y + r);
        c2d.lineTo(x + w, y + h - r);
        c2d.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        c2d.lineTo(x + r, y + h);
        c2d.quadraticCurveTo(x, y + h, x, y + h - r);
        c2d.lineTo(x, y + r);
        c2d.quadraticCurveTo(x, y, x + r, y);
        c2d.closePath();
      }

      function drawBadge(c2d, cx, cy, text, bgColor, textColor, fontPx, padX, padY) {
        c2d.font = "700 " + fontPx + "px 'Noto Sans KR', sans-serif";
        var tw = c2d.measureText(text).width;
        var bw = tw + padX * 2;
        var bh = fontPx + padY * 2;
        var bx = cx - bw / 2;
        var by = cy - bh / 2;
        c2d.save();
        drawRoundedRect(c2d, bx, by, bw, bh, 3);
        c2d.fillStyle = bgColor;
        c2d.fill();
        c2d.fillStyle = textColor;
        c2d.textAlign = "center";
        c2d.textBaseline = "middle";
        c2d.fillText(text, cx, cy + 0.5);
        c2d.restore();
      }

      function drawRadarPin(c2d, px, py, color, symbolTxt, labelTxt) {
        if (px < -10 || px > boxW + 10 || py < -10 || py > boxH + 10) return;
        var sz = 16;
        c2d.save();
        c2d.shadowColor = "rgba(15, 23, 42, 0.28)";
        c2d.shadowBlur = 3;
        c2d.shadowOffsetY = 1;
        drawRoundedRect(c2d, px - sz / 2, py - sz / 2, sz, sz, 4);
        c2d.fillStyle = color;
        c2d.fill();
        c2d.strokeStyle = "#ffffff";
        c2d.lineWidth = 1.4;
        c2d.stroke();
        c2d.restore();

        c2d.save();
        c2d.fillStyle = "#ffffff";
        c2d.font = "800 8px 'Noto Sans KR', sans-serif";
        c2d.textAlign = "center";
        c2d.textBaseline = "middle";
        c2d.fillText(symbolTxt, px, py + 0.5);
        c2d.restore();

        if (labelTxt) {
          var shortLbl = String(labelTxt).length > 8 ? String(labelTxt).substr(0, 8) : String(labelTxt);
          drawBadge(c2d, px, py - 14, shortLbl, "rgba(30, 41, 59, 0.88)", "#ffffff", 7.5, 4, 1.5);
        }
      }

      function drawDashedLink(c2d, cPt, dPt, color, distMeters) {
        c2d.save();
        c2d.beginPath();
        c2d.setLineDash([4, 3]);
        c2d.moveTo(cPt.x, cPt.y);
        c2d.lineTo(dPt.x, dPt.y);
        c2d.strokeStyle = color;
        c2d.lineWidth = 1.5;
        c2d.stroke();
        c2d.restore();

        var distTxt = Math.round(distMeters) + "m";
        var mx = cPt.x + (dPt.x - cPt.x) * 0.52;
        var my = cPt.y + (dPt.y - cPt.y) * 0.52;
        mx = Math.max(22, Math.min(boxW - 22, mx));
        my = Math.max(12, Math.min(boxH - 12, my));
        drawBadge(c2d, mx, my, distTxt, color, "#ffffff", 7.5, 3.5, 1.5);
      }

      function drawGeoPolygon(c2d, rawCoords, toPx, hexColor, fillAlpha) {
        if (!Array.isArray(rawCoords) || rawCoords.length < 3) return;
        c2d.save();
        c2d.beginPath();
        var started = false;
        for (var i = 0; i < rawCoords.length; i++) {
          var c = rawCoords[i];
          if (!c || c.length < 2) continue;
          // radarMap.html 동일: polygon 좌표는 [lng, lat] 순서
          var pt = toPx(Number(c[1]), Number(c[0]));
          if (!started) {
            c2d.moveTo(pt.x, pt.y);
            started = true;
          } else {
            c2d.lineTo(pt.x, pt.y);
          }
        }
        if (started) {
          c2d.closePath();
          c2d.globalAlpha = fillAlpha;
          c2d.fillStyle = hexColor;
          c2d.fill();
          c2d.globalAlpha = 0.85;
          c2d.strokeStyle = hexColor;
          c2d.lineWidth = 1.3;
          c2d.stroke();
        }
        c2d.restore();
      }

      function captureAndComposite() {
        var bounds = null;
        try {
          bounds = tempMap.getBounds();
        } catch (e) {}
        if (!bounds) {
          cleanup();
          resolve(null);
          return;
        }
        var sw = bounds.getSW();
        var ne = bounds.getNE();
        var minLng = sw.lng();
        var maxLng = ne.lng();
        var minLat = sw.lat();
        var maxLat = ne.lat();

        html2canvas(host, {
          scale: PNG_CAPTURE_SCALE,
          useCORS: true,
          allowTaint: false,
          backgroundColor: "#e8edf3",
          width: boxW,
          height: boxH
        })
          .then(function (canvas) {
            try {
              var c2d = canvas.getContext("2d");
              c2d.save();
              // html2canvas가 남긴 오프스크린 위치 변환을 제거하고 캡처 배율만 적용한다.
              c2d.setTransform(PNG_CAPTURE_SCALE, 0, 0, PNG_CAPTURE_SCALE, 0, 0);

              var toPx = function (la, ln) {
                return {
                  x: ((ln - minLng) / (maxLng - minLng)) * boxW,
                  y: ((maxLat - la) / (maxLat - minLat)) * boxH
                };
              };

              var center = toPx(lat, lng);
              var cosLat = Math.cos((lat * Math.PI) / 180) || 0.8;
              var pxPerMeterX = boxW / ((maxLng - minLng) * 111320 * cosLat);
              var pxPerMeterY = boxH / ((maxLat - minLat) * 110540);

              // 1. 상권 폴리곤 (#A24034)
              var marketAreaArr = refApt["상권영역"];
              var marketCoordArr = refApt["상권좌표"];
              if (marketAreaArr) {
                for (var mk in marketAreaArr) {
                  drawGeoPolygon(c2d, marketAreaArr[mk], toPx, RADAR_COLORS["상권"], 0.22);
                }
              }

              // 2. 학원가 폴리곤 (#6A4792)
              var acadAreaArr = refApt["학원가영역_1km"] || refApt["학원가영역_300m"];
              var acadCoordArr = refApt["학원가좌표_1km"] || refApt["학원가좌표_300m"];
              if (acadAreaArr) {
                for (var ak in acadAreaArr) {
                  drawGeoPolygon(c2d, acadAreaArr[ak], toPx, RADAR_COLORS["학원가"], 0.22);
                }
              }

              // 3. 반경 동심원 (250m, 500m, 1km) + 파란 거리 배지
              var ringSpecs = [
                { meters: 1000, label: "1km" },
                { meters: 500, label: "500m" },
                { meters: 250, label: "250m" }
              ];
              for (var r = 0; r < ringSpecs.length; r++) {
                var rx = ringSpecs[r].meters * pxPerMeterX;
                var ry = ringSpecs[r].meters * pxPerMeterY;
                c2d.beginPath();
                c2d.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
                c2d.fillStyle = "rgba(220, 38, 38, 0.025)";
                c2d.fill();
                c2d.strokeStyle = "rgba(220, 38, 38, 0.50)";
                c2d.lineWidth = 1.05;
                c2d.stroke();

                var lbl = ringSpecs[r].label;
                if (center.y - ry > 10 && center.y - ry < boxH - 10) {
                  drawBadge(c2d, center.x, center.y - ry, lbl, "#3b69b8", "#ffffff", 8, 4, 1.8);
                }
                if (center.y + ry > 10 && center.y + ry < boxH - 10) {
                  drawBadge(c2d, center.x, center.y + ry, lbl, "#3b69b8", "#ffffff", 8, 4, 1.8);
                }
                if (center.x + rx > 18 && center.x + rx < boxW - 18) {
                  drawBadge(c2d, center.x + rx, center.y, lbl, "#3b69b8", "#ffffff", 8, 4, 1.8);
                }
                if (center.x - rx > 18 && center.x - rx < boxW - 18) {
                  drawBadge(c2d, center.x - rx, center.y, lbl, "#3b69b8", "#ffffff", 8, 4, 1.8);
                }
              }

              // 4. 지하철역 점선 + 거리 배지 + 마커 (#3F5682)
              if (refApt["역지점좌표"] && refApt["역지점좌표"].length >= 2) {
                var mLat = Number(refApt["역지점좌표"][0]);
                var mLng = Number(refApt["역지점좌표"][1]);
                if (isFinite(mLat) && isFinite(mLng) && mLat !== 0) {
                  var mPt = toPx(mLat, mLng);
                  var mDist = Core.haversineKm(lat, lng, mLat, mLng) * 1000;
                  drawDashedLink(c2d, center, mPt, RADAR_COLORS["지하철역"], mDist);
                  var mIsProv = window.RRTransportHelper ? window.RRTransportHelper.isProvincialTransport(refApt) : false;
                  var mName = window.RRTransportHelper
                    ? window.RRTransportHelper.formatNearestNameOnly(refApt, false)
                    : (refApt["가까운역이름"] ? refApt["가까운역이름"] + "역" : "지하철역");
                  drawRadarPin(c2d, mPt.x, mPt.y, RADAR_COLORS["지하철역"], mIsProv ? "교" : "역", mName);
                }
              }

              // 5. 초등학교 점선 + 거리 배지 + 마커 (#C49B00)
              if (refApt["초등학교좌표"] && refApt["초등학교좌표"].length >= 2) {
                var pLat = Number(refApt["초등학교좌표"][0]);
                var pLng = Number(refApt["초등학교좌표"][1]);
                if (isFinite(pLat) && isFinite(pLng) && pLat !== 0) {
                  var pPt = toPx(pLat, pLng);
                  var pDist = Core.haversineKm(lat, lng, pLat, pLng) * 1000;
                  drawDashedLink(c2d, center, pPt, RADAR_COLORS["초등학교"], pDist);
                  drawRadarPin(c2d, pPt.x, pPt.y, RADAR_COLORS["초등학교"], "초", refApt["초등학교명"] || "초등학교");
                }
              }

              // 6. 중학교 점선 + 거리 배지 + 마커 (#6D872C)
              var mSchoolArr = refApt["중학교정보"];
              if (mSchoolArr) {
                for (var msKey in mSchoolArr) {
                  var ms = mSchoolArr[msKey];
                  if (!ms) continue;
                  var msName = ms["중학교명"] || mSchoolArr["name"] || "";
                  var msLng = Number(ms["x"] || (mSchoolArr["yx"] ? mSchoolArr["yx"][1] : 0));
                  var msLat = Number(ms["y"] || (mSchoolArr["yx"] ? mSchoolArr["yx"][0] : 0));
                  if (!isFinite(msLat) || !isFinite(msLng) || !msLat || !msLng) continue;
                  var msPt = toPx(msLat, msLng);
                  var msDist = Core.haversineKm(lat, lng, msLat, msLng) * 1000;
                  drawDashedLink(c2d, center, msPt, RADAR_COLORS["중학교"], msDist);
                  drawRadarPin(c2d, msPt.x, msPt.y, RADAR_COLORS["중학교"], "중", msName || "중학교");
                  if (Object.prototype.hasOwnProperty.call(mSchoolArr, "distance")) break;
                }
              }

              // 7. 상권 / 학원가 중심 마커
              if (marketCoordArr) {
                for (var mc in marketCoordArr) {
                  var mcPt = toPx(Number(marketCoordArr[mc][0]), Number(marketCoordArr[mc][1]));
                  drawRadarPin(c2d, mcPt.x, mcPt.y, RADAR_COLORS["상권"], "상", "상권");
                }
              }
              if (acadCoordArr) {
                for (var ac in acadCoordArr) {
                  var acPt = toPx(Number(acadCoordArr[ac][0]), Number(acadCoordArr[ac][1]));
                  drawRadarPin(c2d, acPt.x, acPt.y, RADAR_COLORS["학원가"], "학", "학원가");
                }
              }

              // 8. 주요 인프라 마커 (백화점, 마트, 대형병원, 대형공원)
              var drawFacilityList = function (arr, colorKey, sym) {
                if (!arr) return;
                for (var fk in arr) {
                  var it = arr[fk];
                  if (!it || !it[1] || it[1].length < 2) continue;
                  var fLat = Number(it[1][0]);
                  var fLng = Number(it[1][1]);
                  if (!isFinite(fLat) || !isFinite(fLng)) continue;
                  var fPt = toPx(fLat, fLng);
                  if (fPt.x > 6 && fPt.x < boxW - 6 && fPt.y > 6 && fPt.y < boxH - 6) {
                    var fName = Array.isArray(it[0]) ? it[0][0] : it[0];
                    drawRadarPin(c2d, fPt.x, fPt.y, RADAR_COLORS[colorKey], sym, fName);
                  }
                }
              };
              drawFacilityList(refApt["백화점정보"], "백화점", "백");
              drawFacilityList(refApt["대형마트정보"], "마트", "마");
              drawFacilityList(refApt["종합병원정보"], "대형병원", "병");
              drawFacilityList(refApt["대형공원정보"], "대형공원", "공");

              // 선택된 비교단지만 표시한다. 슬롯 번호는 화면과 동일하게 유지한다.
              var selectedSlots = {};
              for (var slotIdx = 0; slotIdx < ctx.slots.length; slotIdx++) {
                var slot = ctx.slots[slotIdx];
                if (slot && slot.code) selectedSlots[String(slot.code)] = slotIdx + 1;
              }
              var candidates = st.scoredCandidates || [];
              for (var ci = 0; ci < candidates.length; ci++) {
                var candidate = candidates[ci];
                var slotNo = selectedSlots[String(candidate["검색코드"])] || 0;
                if (!slotNo) continue;
                var candidateLat = Number(candidate["Y"]);
                var candidateLng = Number(candidate["X"]);
                if (!isFinite(candidateLat) || !isFinite(candidateLng) || !candidateLat || !candidateLng) continue;
                var candidatePt = toPx(candidateLat, candidateLng);
                if (candidatePt.x < 0 || candidatePt.x > boxW || candidatePt.y < 0 || candidatePt.y > boxH) continue;
                var candidateName = String(candidate["아파트명"] || "");
                if (candidateName.length > 6) candidateName = candidateName.substr(0, 6) + "…";
                drawBadge(c2d, candidatePt.x, candidatePt.y, slotNo + ". " + candidateName,
                  "#2563eb", "#ffffff", 10, 6, 3);
              }

              // 사업지: 빨간 원과 이름 말풍선
              c2d.save();
              c2d.beginPath();
              c2d.arc(center.x, center.y, 9, 0, Math.PI * 2);
              c2d.fillStyle = "rgba(220, 38, 38, 0.25)";
              c2d.fill();
              c2d.beginPath();
              c2d.arc(center.x, center.y, 5, 0, Math.PI * 2);
              c2d.fillStyle = "#dc2626";
              c2d.fill();
              c2d.strokeStyle = "#ffffff";
              c2d.lineWidth = 2;
              c2d.stroke();
              c2d.beginPath();
              c2d.moveTo(center.x - 4, center.y - 17);
              c2d.lineTo(center.x + 4, center.y - 17);
              c2d.lineTo(center.x, center.y - 10);
              c2d.closePath();
              c2d.fillStyle = "#dc2626";
              c2d.fill();
              c2d.restore();
              drawBadge(c2d, center.x, center.y - 25, "사업지", "#dc2626", "#ffffff", 11, 7, 3);

              c2d.restore();
              var url = canvas.toDataURL("image/png");
              cleanup();
              resolve(url);
            } catch (drawErr) {
              console.warn("Map composite fallback:", drawErr);
              cleanup();
              resolve(null);
            }
          })
          .catch(function (capErr) {
            console.warn("Map tile capture fallback:", capErr);
            cleanup();
            resolve(null);
          });
      }

      var settled = false;
      function waitTilesThenCapture() {
        if (settled) return;
        settled = true;
        var startTs = Date.now();
        function checkImgs() {
          var imgs = host.getElementsByTagName("img");
          var allDone = imgs.length > 0;
          for (var k = 0; k < imgs.length; k++) {
            if (imgs[k].src && !imgs[k].complete) {
              allDone = false;
              break;
            }
          }
          if (allDone || Date.now() - startTs > 1600) {
            setTimeout(captureAndComposite, 180);
          } else {
            setTimeout(checkImgs, 80);
          }
        }
        checkImgs();
      }

      try {
        naver.maps.Event.once(tempMap, "idle", waitTilesThenCapture);
      } catch (e) {}
      setTimeout(waitTilesThenCapture, 450);
    });
  }

  // 리포트의 실제 레이아웃으로 지도 영역을 측정해 캡처 이미지의 확대/잘림을 방지한다.
  function measureLandscapeMap(ctx) {
    var host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-99999px;top:0;width:1400px;z-index:-1;";
    host.innerHTML = buildLandscapeHtml(ctx, null);
    document.body.appendChild(host);
    try {
      var mapBox = host.querySelector(".pcr-radar-box");
      return { width: mapBox.clientWidth, height: mapBox.clientHeight };
    } finally {
      host.remove();
    }
  }

  var closeImageSavePreview = null;

  function showImageSavePreview(blob, filename) {
    if (closeImageSavePreview) closeImageSavePreview();

    var imageUrl = URL.createObjectURL(blob);
    var previousFocus = document.activeElement;
    var modal = document.createElement("div");
    modal.className = "pc-image-save-overlay";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "캡처 이미지 저장");
    modal.innerHTML =
      "<div class='pc-image-save-card'>" +
        "<p class='pc-image-save-tip'>이미지를 길게 눌러 사진에 저장하거나 저장 / 공유 버튼을 누르세요.</p>" +
        "<img class='pc-image-save-preview' alt='캡처 이미지 미리보기' />" +
        "<p class='pc-image-save-error' role='alert' hidden></p>" +
        "<div class='pc-image-save-actions'>" +
          "<button type='button' class='pc-image-save-share'>저장 / 공유</button>" +
          "<button type='button' class='pc-image-save-close'>닫기</button>" +
        "</div>" +
      "</div>";

    var image = modal.querySelector(".pc-image-save-preview");
    var shareButton = modal.querySelector(".pc-image-save-share");
    var closeButton = modal.querySelector(".pc-image-save-close");
    var errorMessage = modal.querySelector(".pc-image-save-error");
    var shareFile = typeof File === "function" ? new File([blob], filename, { type: "image/png" }) : null;
    var shareData = shareFile ? { files: [shareFile], title: filename } : null;
    var canShare = false;
    if (shareData && navigator.share && navigator.canShare) {
      try {
        canShare = navigator.canShare({ files: shareData.files });
      } catch (err) {
        console.warn("이미지 공유 지원 여부 확인 실패:", err);
      }
    }

    image.src = imageUrl;
    shareButton.hidden = !canShare;
    if (!canShare) {
      modal.querySelector(".pc-image-save-tip").textContent = "이미지를 길게 눌러 사진에 저장하세요.";
    }
    function onShareError(err) {
      if (err && err.name === "AbortError") return;
      console.error("이미지 공유 실패:", err);
      errorMessage.textContent = "공유할 수 없습니다. 이미지를 길게 눌러 사진에 저장하세요.";
      errorMessage.hidden = false;
    }
    shareButton.addEventListener("click", function () {
      try {
        navigator.share(shareData).catch(onShareError);
      } catch (err) {
        onShareError(err);
      }
    });

    function onKeyDown(event) {
      if (event.key === "Escape") closeImageSavePreview();
    }
    closeImageSavePreview = function () {
      document.removeEventListener("keydown", onKeyDown);
      modal.remove();
      URL.revokeObjectURL(imageUrl);
      closeImageSavePreview = null;
      if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
    };
    closeButton.addEventListener("click", closeImageSavePreview);
    document.addEventListener("keydown", onKeyDown);
    document.body.appendChild(modal);
    closeButton.focus();
  }

  function canvasToPngBlob(canvas, dataUrl) {
    return new Promise(function (resolve, reject) {
      if (typeof canvas.toBlob === "function") {
        canvas.toBlob(function (blob) {
          if (blob) resolve(blob);
          else reject(new Error("이미지 파일을 생성하지 못했습니다."));
        }, "image/png");
        return;
      }
      var binary = atob(dataUrl.split(",")[1]);
      var bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      resolve(new Blob([bytes], { type: "image/png" }));
    });
  }

  function saveLandscapeImage(canvas, filename) {
    var dataUrl = canvas.toDataURL("image/png");
    if (!dataUrl || dataUrl === "data:," || dataUrl.indexOf("data:image/png;base64,") !== 0) {
      throw new Error("이미지 데이터를 생성하지 못했습니다.");
    }

    var androidBridge = window.Android;
    if ((!androidBridge || typeof androidBridge.downloadImage !== "function") && window.parent && window.parent !== window) {
      try {
        androidBridge = window.parent.Android;
      } catch (err) {
        if (err.name !== "SecurityError") throw err;
      }
    }
    if (androidBridge && typeof androidBridge.downloadImage === "function") {
      androidBridge.downloadImage(dataUrl, filename);
      return Promise.resolve();
    }

    var handlers = window.webkit && window.webkit.messageHandlers;
    var iosHandler = handlers && (handlers.downloadImage || handlers.saveImage);
    if (iosHandler && typeof iosHandler.postMessage === "function") {
      iosHandler.postMessage({ base64Data: dataUrl, dataUrl: dataUrl, fileName: filename, filename: filename });
      return Promise.resolve();
    }

    var isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent || "") ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var isAndroid = /Android/i.test(navigator.userAgent || "");
    if (isIOS || isAndroid) {
      return canvasToPngBlob(canvas, dataUrl).then(function (blob) {
        if (isIOS) {
          showImageSavePreview(blob, filename);
        } else {
          var blobUrl = URL.createObjectURL(blob);
          var link = document.createElement("a");
          link.download = filename;
          link.href = blobUrl;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(function () { URL.revokeObjectURL(blobUrl); }, 30000);
        }
      });
    }

    var link = document.createElement("a");
    link.download = filename;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return Promise.resolve();
  }

  function exportA4LandscapeImage(ctx) {
    var stamp = getTodayStamp();
    var safeRegion = String(ctx.regionLabel || "분양가").replace(/\s+/g, "_");
    var mapSize = measureLandscapeMap(ctx);
    return captureSurroundingMapDataUrl(ctx, mapSize.width, mapSize.height).then(function (mapDataUrl) {
      var html = buildLandscapeHtml(ctx, mapDataUrl);
      return renderOffscreenToCanvas(html, 1400, PNG_CAPTURE_SCALE).then(function (canvas) {
        return saveLandscapeImage(canvas, "리얼랭커스_분양가분석_" + safeRegion + "_" + stamp.fileStamp + ".png");
      });
    });
  }

  function exportA4PortraitPdf(ctx) {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      return Promise.reject(new Error("jsPDF 라이브러리가 로드되지 않았습니다."));
    }
    var html = buildPortraitReportHtml(ctx);
    var stamp = getTodayStamp();
    var safeRegion = String(ctx.regionLabel || "분양가").replace(/\s+/g, "_");
    return renderOffscreenToCanvas(html, 794).then(function (canvas) {
      var imgData = canvas.toDataURL("image/jpeg", 0.95);
      var jsPDF = window.jspdf.jsPDF;
      var pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      var pageW = 210;
      var pageH = 297;
      var imgH = (canvas.height * pageW) / canvas.width;

      var heightLeft = imgH;
      var position = 0;
      pdf.addImage(imgData, "JPEG", 0, position, pageW, imgH);
      heightLeft -= pageH;

      while (heightLeft > 2) {
        position = heightLeft - imgH;
        pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, position, pageW, imgH);
        heightLeft -= pageH;
      }

      pdf.save("리얼랭커스_분양가_상세리포트_" + safeRegion + "_" + stamp.compact + ".pdf");
    });
  }

  return {
    buildLandscapeHtml: buildLandscapeHtml,
    buildPortraitReportHtml: buildPortraitReportHtml,
    exportA4LandscapeImage: exportA4LandscapeImage,
    exportA4PortraitPdf: exportA4PortraitPdf
  };
});
