/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-06: BIZ 1.5x 고해상도 A4 캡처(PC/모바일 통일) 모듈 신규 추가 / BIZ 공급물량 하단 적정 대비 비율·연도 표기 추가 및 카드 높이 통일
 */
/**
 * 리얼랭커스 BIZ 고해상도 가로 A4 화면 캡처 모듈
 * - PC 및 모바일 모두 동일한 2단 데스크톱 가로 A4(2480 x 1754, 297:210) 리포트로 합성 저장
 * - 뷰포트 높이 제한을 해제한 오프스크린 1460px 스테이지에서 전체 높이를 측정해 하단 카드 잘림 원천 방지
 * - radarMap.html 동일 버튼 인터랙션(좌측 Pill 확장/진행률/수축), 파일명 규칙,
 *   priceCal/index.html 동일 아웃라인(.pcr-shell / .pcr-topbar / .pcr-main-card / .pcr-navy-bar / .pcr-bottom-bar) 적용
 */
(function () {
  var A4_LANDSCAPE_W = 3720;
  var A4_LANDSCAPE_H = 2631;
  var CAPTURE_STAGE_W = 1600;
  var CAPTURE_STAGE_H = 978;
  var CAPTURE_SCALE = 3;
  var CHART_CAPTURE_W = 354;
  var CHART_CAPTURE_H = 170;
  var FONT_STACK = '"Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  var captureInterestCache = null;

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function bizGetCaptureRegionLabel() {
    var sidoEl = document.getElementById("sido");
    var gunguEl = document.getElementById("gungu");
    var sidoText = (sidoEl && sidoEl.selectedOptions && sidoEl.selectedOptions[0]) ? sidoEl.selectedOptions[0].text.trim() : "";
    var gunguText = (gunguEl && gunguEl.selectedOptions && gunguEl.selectedOptions[0]) ? gunguEl.selectedOptions[0].text.trim() : "";
    if (!sidoText || sidoText === "전국") return "전국";
    if (!gunguText || gunguText === sidoText) return sidoText;
    return (sidoText + " " + gunguText).replace(/\s+/g, " ").trim();
  }

  function bizBuildCaptureFilename(regionLabel, now) {
    var cleanRegion = String(regionLabel || "전국")
      .replace(/[\\/:*?"<>|]/g, "")
      .replace(/\s+/g, "_")
      .trim() || "전국";
    var dateStr = String(now.getFullYear()) + pad2(now.getMonth() + 1) + pad2(now.getDate());
    var timeStr = pad2(now.getHours()) + pad2(now.getMinutes()) + pad2(now.getSeconds());
    return "리얼랭커스BIZ_" + cleanRegion + "_시장현황_" + dateStr + "_" + timeStr + ".png";
  }

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    var rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function bizComposeA4Landscape(sourceCanvas, options) {
    var now = (options && options.now) || new Date();
    var regionLabel = (options && options.regionLabel) || "전국";
    var updateNote = (options && options.updateComment) || "";

    var yyyy = String(now.getFullYear());
    var mm = pad2(now.getMonth() + 1);
    var dd = pad2(now.getDate());
    var hh = pad2(now.getHours());
    var min = pad2(now.getMinutes());
    var ss = pad2(now.getSeconds());
    var captureDateTimeStr = yyyy + "-" + mm + "-" + dd + " " + hh + ":" + min + ":" + ss;

    var finalCanvas = document.createElement("canvas");
    finalCanvas.width = A4_LANDSCAPE_W;
    finalCanvas.height = A4_LANDSCAPE_H;

    var ctx = finalCanvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // priceCal/index.html (.pcr-shell) 기준 스케일: 1400 x 990 -> 2480 x 1754
    var s = A4_LANDSCAPE_W / 1400;

    // 0. 외곽 배경 (#f5f7fa - .pcr-shell 동일)
    ctx.fillStyle = "#f5f7fa";
    ctx.fillRect(0, 0, A4_LANDSCAPE_W, A4_LANDSCAPE_H);

    var padX = Math.round(26 * s);
    var topbarH = Math.round(42 * s);
    var wrapTop = Math.round(14 * s);
    var wrapBottom = Math.round(10 * s);
    var footerH = Math.round(50 * s);

    // 1. 최상단 화이트 탑바 (.pcr-topbar 동일)
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, A4_LANDSCAPE_W, topbarH);

    ctx.beginPath();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = Math.max(1, Math.round(1 * s));
    ctx.moveTo(0, topbarH - 0.5 * s);
    ctx.lineTo(A4_LANDSCAPE_W, topbarH - 0.5 * s);
    ctx.stroke();

    ctx.font = "600 " + (13 * s) + "px " + FONT_STACK;
    ctx.fillStyle = "#334155";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(yyyy + "년 " + mm + "월 " + dd + "일 부동산 시장 현황 분석 | 리얼랭커스BIZ", padX, topbarH / 2);

    // 2. 메인 프레임 카드 (.pcr-main-card: 6px 라운드, #e2e8f0 테두리, 소프트 그림자)
    var cardX = padX;
    var cardY = topbarH + wrapTop;
    var cardW = A4_LANDSCAPE_W - padX * 2;
    var cardH = A4_LANDSCAPE_H - cardY - wrapBottom - footerH;
    var cardRadius = Math.round(6 * s);
    var navyBarH = Math.round(46 * s);

    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, 0.08)";
    ctx.shadowBlur = 16 * s;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4 * s;
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();

    // 카드 내부 클리핑 (상단 네이비 바 + 본문)
    ctx.save();
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.clip();

    // 2-1. 네이비 타이틀 바 (.pcr-navy-bar 동일: #162235)
    ctx.fillStyle = "#162235";
    ctx.fillRect(cardX, cardY, cardW, navyBarH);

    var navyTitleText = regionLabel + " 부동산 시장 현황";
    var navyTitleX = cardX + Math.round(20 * s);
    var navyCenterY = cardY + navyBarH / 2;
    ctx.font = "600 " + (16 * s) + "px " + FONT_STACK;
    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(navyTitleText, navyTitleX, navyCenterY);

    if (updateNote) {
      var titleW = ctx.measureText(navyTitleText).width;
      var sepX = navyTitleX + titleW + Math.round(10 * s);
      ctx.font = "500 " + (12.5 * s) + "px " + FONT_STACK;
      ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
      ctx.fillText("|", sepX, navyCenterY);
      var sepW = ctx.measureText("|").width;
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText(updateNote, sepX + sepW + Math.round(10 * s), navyCenterY);
    }

    // 2-2. 카드 본문 영역 (#E2E8F0 배경 + 비율 유지 중앙 배치, 잘림 없음)
    var bodyX = cardX;
    var bodyY = cardY + navyBarH;
    var bodyW = cardW;
    var bodyH = cardH - navyBarH;
    ctx.fillStyle = "#E2E8F0";
    ctx.fillRect(bodyX, bodyY, bodyW, bodyH);

    var innerPadX = Math.round(10 * s);
    var innerPadY = Math.round(8 * s);
    var availW = bodyW - innerPadX * 2;
    var availH = bodyH - innerPadY * 2;

    var srcW = sourceCanvas.width || 1;
    var srcH = sourceCanvas.height || 1;
    var fitRatio = Math.min(availW / srcW, availH / srcH);
    var drawW = Math.round(srcW * fitRatio);
    var drawH = Math.round(srcH * fitRatio);
    var drawX = Math.round(bodyX + innerPadX + (availW - drawW) / 2);
    var drawY = Math.round(bodyY + innerPadY + (availH - drawH) / 2);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(sourceCanvas, 0, 0, srcW, srcH, drawX, drawY, drawW, drawH);
    ctx.restore();

    // 카드 외곽 테두리 (#e2e8f0)
    ctx.save();
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = Math.max(1, Math.round(1 * s));
    ctx.stroke();
    ctx.restore();

    // 3. 하단 워터마크 바 (.pcr-bottom-bar 동일)
    var footTop = A4_LANDSCAPE_H - footerH;
    ctx.font = (10 * s) + "px " + FONT_STACK;
    ctx.fillStyle = "#94a3b8";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillText("Captured at", padX, footTop + Math.round(6 * s));
    ctx.fillText(captureDateTimeStr, padX, footTop + Math.round(20 * s));

    // 우측 브랜드 워터마크 (리얼랭커스 | realrankus.com)
    var fontBrand = "600 " + (13 * s) + "px " + FONT_STACK;
    var fontSep = (11.5 * s) + "px " + FONT_STACK;
    var fontDomain = "500 " + (11.5 * s) + "px " + FONT_STACK;

    ctx.font = fontDomain;
    var domainWidth = ctx.measureText("realrankus.com").width;
    ctx.font = fontSep;
    var sepWidth = ctx.measureText("|").width;
    ctx.font = fontBrand;
    var brandWidth = ctx.measureText("리얼랭커스").width;

    var gap = Math.round(5 * s);
    var totalRightWidth = brandWidth + gap + sepWidth + gap + domainWidth;
    var rightStartX = A4_LANDSCAPE_W - padX - totalRightWidth;
    var brandY = footTop + Math.round(16 * s);

    ctx.textBaseline = "middle";
    ctx.font = fontBrand;
    ctx.fillStyle = "#E43B46";
    ctx.fillText("리얼랭커스", rightStartX, brandY);

    ctx.font = fontSep;
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("|", rightStartX + brandWidth + gap, brandY);

    ctx.font = fontDomain;
    ctx.fillStyle = "#64748b";
    ctx.fillText("realrankus.com", rightStartX + brandWidth + gap + sepWidth + gap, brandY);

    return finalCanvas;
  }

  function buildOffscreenCaptureStyles() {
    return (
      "#bizCaptureOffscreenHost { position: absolute; left: -10000px; top: 0; width: " + CAPTURE_STAGE_W + "px; height: " + CAPTURE_STAGE_H + "px; background: #E2E8F0; padding: 10px; box-sizing: border-box; font-family: " + FONT_STACK + "; color: #0F172A; z-index: -1; overflow: hidden; }" +
      "#bizCaptureOffscreenHost * { box-sizing: border-box; }" +
      "#bizCaptureOffscreenHost strong, #bizCaptureOffscreenHost b { font-weight: 600 !important; }" +
      "#bizCaptureOffscreenHost .biz-cap-grid { display: grid; grid-template-columns: 430px minmax(0, 1fr); gap: 12px; align-items: stretch; width: 100%; height: 100%; }" +
      "#bizCaptureOffscreenHost #map_area { display: flex !important; flex-direction: column !important; position: relative !important; top: 0 !important; left: 0 !important; right: auto !important; bottom: auto !important; width: 100% !important; height: 100% !important; min-height: 0 !important; background: #FFFFFF !important; border: 1px solid #CBD5E1 !important; border-radius: 6px !important; overflow: hidden !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; }" +
      "#bizCaptureOffscreenHost .biz-cap-map-stage { flex: 1 1 auto; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: 54px 10px 24px 10px; width: 100%; min-height: 0; }" +
      "#bizCaptureOffscreenHost #svg_map { display: flex !important; align-items: center !important; justify-content: center !important; width: 100% !important; height: auto !important; margin: 0 !important; padding: 0 4px !important; overflow: visible !important; }" +
      "#bizCaptureOffscreenHost #svg_map svg { width: 100% !important; height: auto !important; max-width: 100% !important; max-height: 540px !important; display: block !important; }" +
      "#bizCaptureOffscreenHost #legend_area { display: grid !important; grid-template-columns: 20px repeat(6, 1fr) 20px !important; width: 100% !important; height: 38px !important; margin: 0 !important; }" +
      "#bizCaptureOffscreenHost .ledend_color { height: 11px !important; }" +
      "#bizCaptureOffscreenHost .ledend_text { text-align: center; font-size: 13px !important; font-weight: 600; color: #1E293B; padding-top: 3px; white-space: nowrap; }" +
      "#bizCaptureOffscreenHost #standatd_interest { position: absolute !important; top: 12px !important; right: 12px !important; width: 178px !important; height: 54px !important; display: grid !important; grid-template-columns: 1.45fr 0.55fr !important; padding: 0 11px !important; margin: 0 !important; font-size: 13px !important; line-height: 26px !important; font-weight: 600; border-radius: 6px !important; background: #162235 !important; color: #FFFFFF !important; }" +
      "#bizCaptureOffscreenHost #financials { flex: 0 0 auto; display: grid !important; grid-template-columns: 8px 1fr 1fr 8px !important; column-gap: 8px !important; padding-bottom: 10px !important; width: 100% !important; margin: 0 !important; }" +
      "#bizCaptureOffscreenHost #PIR_area, #bizCaptureOffscreenHost #BP_area { border-radius: 6px !important; border: 1px solid #CBD5E1 !important; background: #FFFFFF !important; overflow: hidden !important; margin: 0 !important; padding: 0 !important; }" +
      "#bizCaptureOffscreenHost .PIR_BP_title { font-size: 11.5px !important; font-weight: 600; color: #1E293B; background: #EDF2F7; padding: 5px 4px; text-align: center; border-bottom: 1px solid #E2E8F0; white-space: nowrap; }" +
      "#bizCaptureOffscreenHost #PIR_table, #bizCaptureOffscreenHost #BP_table { display: grid !important; grid-template-columns: 1fr 1fr 1fr !important; text-align: center; padding: 7px 4px !important; font-size: 12px !important; line-height: 1.45 !important; margin: 0 !important; }" +
      "#bizCaptureOffscreenHost #PIR_recent_value, #bizCaptureOffscreenHost #BP_recent_value, #bizCaptureOffscreenHost #PIR_recent, #bizCaptureOffscreenHost #BP_recent { font-weight: 700 !important; color: #0F172A !important; }" +
      "#bizCaptureOffscreenHost #PIR_ago2, #bizCaptureOffscreenHost #PIR_ago1, #bizCaptureOffscreenHost #BP_ago2, #bizCaptureOffscreenHost #BP_ago1, #bizCaptureOffscreenHost #PIR_recent, #bizCaptureOffscreenHost #BP_recent { font-size: 10.5px !important; color: #64748B; }" +
      "#bizCaptureOffscreenHost #contentBox { display: flex !important; flex-direction: column !important; position: relative !important; top: 0 !important; left: 0 !important; right: auto !important; bottom: auto !important; width: 100% !important; height: 100% !important; min-height: 0 !important; overflow: hidden !important; border-radius: 6px !important; border: 1px solid #CBD5E1 !important; background: #EEF2F6 !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; }" +
      "#bizCaptureOffscreenHost .biz-cap-toprow { flex: 0 0 auto; display: flex; align-items: center; gap: 16px; height: 54px; padding: 0 18px; background: #FFFFFF; border-bottom: 1px solid #CBD5E1; }" +
      "#bizCaptureOffscreenHost .biz-cap-select { display: inline-flex; align-items: center; justify-content: space-between; height: 38px; padding: 0 8px 0 4px; font-size: 21px; font-weight: 600; color: #162235; background: #FFFFFF; border-bottom: 1px solid #CBD5E1; line-height: 1.1; }" +
      "#bizCaptureOffscreenHost .biz-cap-select-sido { width: 145px; }" +
      "#bizCaptureOffscreenHost .biz-cap-select-gungu { width: 225px; }" +
      "#bizCaptureOffscreenHost .biz-cap-select-caret { color: #475569; font-size: 13px; margin-left: 8px; }" +
      "#bizCaptureOffscreenHost .biz-cap-update { margin-left: auto; font-size: 12.5px; font-weight: 500; color: #64748B; text-align: right; line-height: 1.35; }" +
      "#bizCaptureOffscreenHost #dataWrapper { flex: 1 1 auto !important; display: flex !important; flex-direction: column !important; width: 100% !important; height: auto !important; min-height: 0 !important; overflow: hidden !important; padding: 10px 12px 12px 12px !important; background: #EEF2F6 !important; margin: 0 !important; }" +
      "#bizCaptureOffscreenHost #dataList { flex: 1 1 auto !important; display: flex !important; flex-direction: column !important; width: 100% !important; height: 100% !important; min-height: 0 !important; overflow: visible !important; margin: 0 !important; padding: 0 !important; }" +
      "#bizCaptureOffscreenHost #subRegion_line1 { position: static !important; top: auto !important; z-index: auto !important; background: transparent !important; flex: 0 0 auto !important; display: grid !important; grid-template-columns: 1fr !important; width: 100% !important; height: auto !important; margin: 0 0 10px 0 !important; padding: 0 !important; }" +
      "#bizCaptureOffscreenHost #region_eval_table { display: grid !important; grid-template-columns: 96px 1fr !important; align-items: center !important; background: #FFFFFF !important; border: 1px solid #CBD5E1 !important; border-radius: 6px !important; padding: 10px 14px !important; gap: 12px !important; height: 96px !important; margin: 0 !important; }" +
      "#bizCaptureOffscreenHost #region_summary { display: grid !important; grid-template-columns: 1fr 1fr !important; column-gap: 16px !important; row-gap: 4px !important; font-size: 13.5px !important; line-height: 1.5 !important; text-align: left !important; margin: 0 !important; padding: 0 0 0 12px !important; }" +
      "#bizCaptureOffscreenHost #subRegion_line2 { flex: 0 0 auto !important; display: grid !important; grid-template-columns: 1.25fr 1.55fr 1.1fr !important; gap: 10px !important; width: 100% !important; margin: 0 0 10px 0 !important; padding: 0 !important; align-items: stretch !important; }" +
      "#bizCaptureOffscreenHost #subRegion_line3 { flex: 1 1 auto !important; display: grid !important; grid-template-columns: 1fr 1fr 1fr !important; grid-template-rows: 1fr 1fr !important; gap: 10px !important; width: 100% !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; }" +
      "#bizCaptureOffscreenHost .subRegion_info { display: flex !important; flex-direction: column !important; justify-content: flex-start !important; width: 100% !important; height: 100% !important; background: #FFFFFF !important; border: 1px solid #CBD5E1 !important; border-radius: 6px !important; overflow: hidden !important; box-shadow: 0 1px 4px rgba(15, 23, 42, 0.05) !important; margin: 0 !important; padding: 0 !important; }" +
      "#bizCaptureOffscreenHost .subRegion_title { flex: 0 0 auto !important; display: flex !important; align-items: center !important; background: #FFFFFF !important; border-bottom: 1px solid #CBD5E1 !important; padding: 0 !important; margin: 0 !important; }" +
      "#bizCaptureOffscreenHost .subRegion_info > .subRegion_name { flex: 0 0 auto !important; background: #FFFFFF !important; border-bottom: 1px solid #CBD5E1 !important; margin: 0 !important; }" +
      "#bizCaptureOffscreenHost .subRegion_name { flex: 1 1 auto !important; font-size: 14px !important; font-weight: 600 !important; color: #0F172A !important; padding-left: 10px !important; height: 34px !important; line-height: 34px !important; border-bottom: none !important; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin: 0 !important; }" +
      "#bizCaptureOffscreenHost .subRegion_qna { display: none !important; }" +
      "#bizCaptureOffscreenHost .biz-card-legend { display: inline-flex !important; align-items: center !important; gap: 7px !important; padding-right: 9px !important; font-size: 11.5px !important; font-weight: 500; color: #475569; white-space: nowrap; }" +
      "#bizCaptureOffscreenHost .biz-card-legend-item { display: inline-flex !important; align-items: center !important; gap: 4px !important; }" +
      "#bizCaptureOffscreenHost .biz-legend-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }" +
      "#bizCaptureOffscreenHost .biz-legend-dash { width: 12px; height: 0; border-top: 1.5px dashed #162235; display: inline-block; }" +
      "#bizCaptureOffscreenHost .graph { flex: 1 1 auto !important; width: 100% !important; min-height: 0 !important; height: " + CHART_CAPTURE_H + "px !important; padding: 2px 4px !important; margin: 0 !important; display: flex !important; align-items: center !important; justify-content: center !important; overflow: hidden !important; }" +
      "#bizCaptureOffscreenHost .graph img.biz-cap-chart-img { width: " + CHART_CAPTURE_W + "px !important; height: " + CHART_CAPTURE_H + "px !important; max-width: 100% !important; display: block !important; }" +
      "#bizCaptureOffscreenHost .subRegion_py_price_table { display: grid !important; grid-template-columns: 1.15fr repeat(5, 1fr) !important; font-size: 12.5px !important; line-height: 29px !important; text-align: center !important; margin: 0 !important; padding: 0 !important; height: auto !important; }" +
      "#bizCaptureOffscreenHost .subRegion_year_table { display: grid !important; grid-template-columns: 1.25fr repeat(7, 1fr) !important; font-size: 12.5px !important; line-height: 29px !important; text-align: center !important; margin: 0 !important; padding: 0 !important; height: auto !important; }" +
      "#bizCaptureOffscreenHost .subRegion_year_table.biz-year-cols-7 { grid-template-columns: 1.25fr repeat(6, 1fr) !important; }" +
      "#bizCaptureOffscreenHost .subRegion_regu_table { display: grid !important; grid-template-columns: repeat(4, 1fr) !important; font-size: 12.5px !important; line-height: 29px !important; text-align: center !important; margin: 0 !important; padding: 0 !important; height: auto !important; }" +
      "#bizCaptureOffscreenHost .subRegion_py_price_table > div, #bizCaptureOffscreenHost .subRegion_year_table > div, #bizCaptureOffscreenHost .subRegion_regu_table > div { white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; padding: 0 2px !important; }" +
      "#bizCaptureOffscreenHost .subRegion_pop_table1, #bizCaptureOffscreenHost .subRegion_deal_table1, #bizCaptureOffscreenHost .subRegion_supply_table1 { flex: 0 0 auto !important; display: grid !important; grid-template-columns: repeat(3, 1fr) !important; font-size: 12.5px !important; line-height: 24px !important; text-align: center !important; border-bottom: 1px solid #E2E8F0 !important; margin: 0 !important; padding: 0 !important; }" +
      "#bizCaptureOffscreenHost .subRegion_price_table1, #bizCaptureOffscreenHost .subRegion_rent_table1, #bizCaptureOffscreenHost .subRegion_non_sales_table1 { flex: 0 0 auto !important; display: grid !important; grid-template-columns: repeat(2, 1fr) !important; font-size: 12.5px !important; line-height: 24px !important; text-align: center !important; border-bottom: 1px solid #E2E8F0 !important; margin: 0 !important; padding: 0 !important; }" +
      "#bizCaptureOffscreenHost .subRegion_supply_table2 { flex: 0 0 auto !important; display: grid !important; grid-template-columns: repeat(3, 1fr) !important; font-size: 12.5px !important; line-height: 25px !important; text-align: center !important; border-top: 1px solid #E2E8F0 !important; margin: 0 !important; padding: 0 !important; }" +
      "#bizCaptureOffscreenHost .table_top { background: #EDF2F7 !important; color: #334155 !important; font-weight: 600 !important; white-space: nowrap !important; }" +
      "#bizCaptureOffscreenHost .biz-ts-summary { flex: 0 0 auto !important; display: grid !important; grid-template-columns: repeat(4, 1fr) !important; border-top: 1px solid #E2E8F0 !important; line-height: 1.3 !important; text-align: center !important; margin: 0 !important; padding: 0 !important; }" +
      "#bizCaptureOffscreenHost .biz-ts-summary.biz-ts-summary-3 { grid-template-columns: repeat(3, 1fr) !important; }" +
      "#bizCaptureOffscreenHost .biz-ts-head { background: #EDF2F7 !important; color: #475569 !important; font-size: 11.5px !important; font-weight: 600 !important; padding: 5px 2px !important; border-bottom: 1px solid #E2E8F0 !important; white-space: nowrap !important; }" +
      "#bizCaptureOffscreenHost .biz-ts-cell { padding: 6px 2px !important; display: flex !important; flex-direction: column !important; align-items: center !important; justify-content: center !important; gap: 2px !important; }" +
      "#bizCaptureOffscreenHost .biz-ts-val { font-size: 13px !important; font-weight: 600 !important; color: #0F172A; white-space: nowrap; }" +
      "#bizCaptureOffscreenHost .biz-ts-sub { font-size: 10.5px !important; font-weight: 500 !important; color: #64748B; white-space: nowrap; }" +
      "#bizCaptureOffscreenHost .biz-ts-up { color: #C83E37 !important; }" +
      "#bizCaptureOffscreenHost .biz-ts-down { color: #2563EB !important; }" +
      "#bizCaptureOffscreenHost .biz-ts-risk { color: #BE123C !important; }" +
      "#bizCaptureOffscreenHost .biz-ts-safe { color: #0F766E !important; }" +
      "#bizCaptureOffscreenHost #table_index { display: grid !important; background: #E8EEF5 !important; border: 1px solid #CBD5E1 !important; border-radius: 6px !important; font-size: 12.5px !important; font-weight: 600 !important; margin-bottom: 6px !important; }" +
      "#bizCaptureOffscreenHost .region_info { background: #FFFFFF !important; border: 1px solid #CBD5E1 !important; border-radius: 6px !important; margin-bottom: 4px !important; }"
    );
  }

  function inlineSvgStylesForCapture(liveSvg, clonedSvg) {
    if (!liveSvg || !clonedSvg || !window.getComputedStyle) return;
    clonedSvg.classList.remove("biz-map-has-selected", "biz-map-has-hover");
    clonedSvg.style.opacity = "1";

    var liveNodes = liveSvg.querySelectorAll("path, polygon, rect, circle, line, polyline, text, g");
    var clonedNodes = clonedSvg.querySelectorAll("path, polygon, rect, circle, line, polyline, text, g");
    var len = Math.min(liveNodes.length, clonedNodes.length);
    for (var i = 0; i < len; i++) {
      var ln = liveNodes[i];
      var cn = clonedNodes[i];
      var tag = (ln.tagName || "").toLowerCase();
      var cs = window.getComputedStyle(ln);
      if (tag === "g") {
        cn.style.opacity = "1";
        cn.style.filter = "none";
        continue;
      }
      if (tag === "text") {
        cn.setAttribute("fill", cs.fill || "#1E293B");
        cn.style.fill = cs.fill || "#1E293B";
        cn.style.opacity = "1";
        cn.style.fontSize = cs.fontSize || "12px";
        cn.style.fontWeight = "600";
        cn.style.fontFamily = FONT_STACK;
        continue;
      }
      var isSelected = (ln.classList && ln.classList.contains("biz-map-selected")) ||
        (ln.parentNode && ln.parentNode.classList && ln.parentNode.classList.contains("biz-map-selected"));
      var fillVal = cs.fill || ln.getAttribute("fill") || "#E2E8F0";
      cn.setAttribute("fill", fillVal);
      cn.setAttribute("fill-opacity", "1");
      cn.style.fill = fillVal;
      cn.style.fillOpacity = "1";
      cn.style.opacity = "1";
      cn.style.filter = "none";

      var strokeVal = isSelected ? "#162235" : (cs.stroke && cs.stroke !== "none" ? cs.stroke : "#FFFFFF");
      var strokeW = isSelected ? "3" : (cs.strokeWidth && cs.strokeWidth !== "0px" ? cs.strokeWidth : "2");
      cn.setAttribute("stroke", strokeVal);
      cn.setAttribute("stroke-width", strokeW);
      cn.setAttribute("stroke-linejoin", "round");
      cn.setAttribute("stroke-linecap", "round");
      cn.style.stroke = strokeVal;
      cn.style.strokeWidth = strokeW;
    }
  }

  function renderHighResChartSnapshot(cv) {
    if (!cv || cv.width <= 0 || cv.height <= 0) return null;
    try {
      var chartInst = (window.bizChartInstances && cv.id && window.bizChartInstances[cv.id])
        || (typeof Chart !== "undefined" && typeof Chart.getChart === "function" ? Chart.getChart(cv) : null);
      if (chartInst && typeof Chart !== "undefined" && chartInst.config) {
        var origCfg = chartInst.config._config || chartInst.config;
        var offCanvas = document.createElement("canvas");
        offCanvas.width = CHART_CAPTURE_W * CAPTURE_SCALE;
        offCanvas.height = CHART_CAPTURE_H * CAPTURE_SCALE;
        offCanvas.style.width = CHART_CAPTURE_W + "px";
        offCanvas.style.height = CHART_CAPTURE_H + "px";

        var clonedOptions = Object.assign({}, origCfg.options || {}, {
          responsive: false,
          maintainAspectRatio: false,
          animation: false,
          devicePixelRatio: CAPTURE_SCALE
        });

        var srcData = origCfg.data || {};
        var clonedData = {
          labels: Array.isArray(srcData.labels) ? srcData.labels.slice() : srcData.labels,
          datasets: Array.isArray(srcData.datasets)
            ? srcData.datasets.map(function (ds) {
                var copy = Object.assign({}, ds);
                if (Array.isArray(ds.data)) copy.data = ds.data.slice();
                return copy;
              })
            : []
        };

        var tempChart = new Chart(offCanvas.getContext("2d"), {
          type: origCfg.type,
          data: clonedData,
          options: clonedOptions,
          plugins: Array.isArray(origCfg.plugins) ? origCfg.plugins : []
        });
        tempChart.resize(CHART_CAPTURE_W, CHART_CAPTURE_H);
        tempChart.update("none");
        var dataUrl = offCanvas.toDataURL("image/png");
        tempChart.destroy();
        if (dataUrl && dataUrl.length > 200) return dataUrl;
      }
    } catch (e) {}
    try {
      return cv.toDataURL("image/png");
    } catch (e2) {
      return null;
    }
  }

  function rasterizeSvgToHighResImg(clonedSvg, targetW, targetH) {
    return new Promise(function (resolve) {
      if (!clonedSvg || typeof XMLSerializer === "undefined" || !targetW || !targetH) {
        resolve(null);
        return;
      }
      try {
        var svgCopy = clonedSvg.cloneNode(true);
        svgCopy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        svgCopy.setAttribute("width", String(targetW * CAPTURE_SCALE));
        svgCopy.setAttribute("height", String(targetH * CAPTURE_SCALE));
        var svgStr = new XMLSerializer().serializeToString(svgCopy);
        var svgUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgStr);
        var img = new Image();
        img.onload = function () {
          try {
            var c = document.createElement("canvas");
            c.width = Math.round(targetW * CAPTURE_SCALE);
            c.height = Math.round(targetH * CAPTURE_SCALE);
            var ctx = c.getContext("2d");
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(img, 0, 0, c.width, c.height);
            var pngUrl = c.toDataURL("image/png");
            if (pngUrl && pngUrl.length > 200) {
              var outImg = document.createElement("img");
              outImg.src = pngUrl;
              outImg.style.width = targetW + "px";
              outImg.style.height = targetH + "px";
              outImg.style.maxWidth = "100%";
              outImg.style.display = "block";
              resolve(outImg);
              return;
            }
          } catch (e) {}
          resolve(null);
        };
        img.onerror = function () { resolve(null); };
        img.src = svgUrl;
      } catch (e) {
        resolve(null);
      }
    });
  }

  function waitForHostAssets(host) {
    var tasks = [];
    if (document.fonts && document.fonts.ready) {
      tasks.push(document.fonts.ready.catch(function () {}));
    }
    var imgs = host ? host.querySelectorAll("img") : [];
    for (var i = 0; i < imgs.length; i++) {
      (function (img) {
        if (img.complete && img.naturalWidth > 0) {
          if (typeof img.decode === "function") {
            tasks.push(img.decode().catch(function () {}));
          }
          return;
        }
        tasks.push(new Promise(function (resolve) {
          var done = function () { resolve(); };
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
          setTimeout(done, 1200);
        }));
      })(imgs[i]);
    }
    return Promise.all(tasks);
  }

  function fetchJsonSafe(url) {
    if (typeof fetch !== "function") return Promise.resolve(null);
    return fetch(url).then(function (res) {
      return res.ok ? res.json() : null;
    }).catch(function () { return null; });
  }

  function extractFinancialCells(type, loc, json) {
    if (!json || !json.Location) return null;
    var locs = Object.values(json.Location);
    var idx = locs.indexOf(loc);
    if (idx < 0) return null;
    var keys = Object.keys(json);
    var cols = type === "PIR" ? [keys[0], keys[1], keys[2]] : [keys[3], keys[2], keys[1]];
    if (cols.some(function (k) { return !k || !json[k]; })) return null;
    var values = [];
    var dates = [];
    for (var i = 0; i < cols.length; i++) {
      var key = cols[i];
      var val = Object.values(json[key])[idx];
      var valid = val !== null && val !== undefined && val !== "" && Number.isFinite(Number(val));
      var txt = !valid || (type === "PIR" && i === 2 && Number(val) === 0)
        ? "정보없음"
        : type === "PIR" ? Number(val).toFixed(2) + (i === 2 ? "년" : "")
        : String(val) + (i === 2 ? "%" : "");
      var date = type === "PIR" ? key.substr(0, 4) + "-" + key.substr(4, 2) : key.substr(3, 4) + "-" + key.substr(8, 2);
      values.push(txt);
      dates.push("(" + date + ")");
    }
    return { values: values, dates: dates };
  }

  function loadMissingMobileExtras() {
    var needInterest = !document.getElementById("standatd_interest");
    var needFinancials = !document.getElementById("financials");
    if (!needInterest && !needFinancials) return Promise.resolve({});

    var base = typeof R2_DATA_BASE_URL !== "undefined" ? R2_DATA_BASE_URL : "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev";
    var sidoEl = document.getElementById("sido");
    var sidoName = (sidoEl && sidoEl.selectedOptions && sidoEl.selectedOptions[0]) ? sidoEl.selectedOptions[0].text.trim() : "전국";
    var result = {};
    var tasks = [];

    if (needInterest) {
      if (captureInterestCache) {
        result.interest = captureInterestCache;
      } else {
        tasks.push(
          Promise.all([
            fetchJsonSafe(base + "/BOK_standatd_interest.json"),
            fetchJsonSafe(base + "/FED_standatd_interest.json")
          ]).then(function (pair) {
            var koVals = pair[0] && pair[0].DATA_VALUE ? Object.values(pair[0].DATA_VALUE) : [];
            var usVals = pair[1] && pair[1].INTEREST ? Object.values(pair[1].INTEREST) : [];
            var ko = koVals.length ? Number(koVals[koVals.length - 1]) : NaN;
            var us = usVals.length ? Number(usVals[usVals.length - 1]) : NaN;
            if (Number.isFinite(ko) || Number.isFinite(us)) {
              captureInterestCache = {
                ko: Number.isFinite(ko) ? ko.toFixed(2) + "%" : "-",
                us: Number.isFinite(us) ? us.toFixed(2) + "%" : "-"
              };
              result.interest = captureInterestCache;
            }
          })
        );
      }
    }

    if (needFinancials) {
      var cache = window.bizFinancialCache || (window.bizFinancialCache = {});
      var pirP = cache.PIR ? Promise.resolve(cache.PIR) : fetchJsonSafe(base + "/PIR.json").then(function (j) {
        if (j && j.Location) cache.PIR = j;
        return j;
      });
      var bpP = cache.BP ? Promise.resolve(cache.BP) : fetchJsonSafe(base + "/BP.json").then(function (j) {
        if (j && j.Location) cache.BP = j;
        return j;
      });
      tasks.push(
        Promise.all([pirP, bpP]).then(function (pair) {
          var pir = extractFinancialCells("PIR", sidoName, pair[0]);
          var bp = extractFinancialCells("BP", sidoName, pair[1]);
          if (pir || bp) {
            result.financials = { pir: pir, bp: bp };
          }
        })
      );
    }

    return Promise.all(tasks).then(function () { return result; });
  }

  function buildSyntheticInterestEl(interest) {
    if (!interest) return null;
    var el = document.createElement("div");
    el.id = "standatd_interest";
    el.innerHTML =
      '<div style="border-bottom: 1px solid #ddd">한국 기준금리</div>' +
      '<div id="interest_ko" style="border-bottom: 1px solid #ddd; text-align: right;"></div>' +
      '<div>미국 기준금리</div>' +
      '<div id="interest_us" style="text-align: right"></div>';
    el.querySelector("#interest_ko").textContent = interest.ko;
    el.querySelector("#interest_us").textContent = interest.us;
    return el;
  }

  function buildSyntheticFinancialsEl(fin) {
    if (!fin || (!fin.pir && !fin.bp)) return null;
    var wrap = document.createElement("div");
    wrap.id = "financials";
    var pirVals = (fin.pir && fin.pir.values) || ["", "", "정보없음"];
    var pirDates = (fin.pir && fin.pir.dates) || ["", "", ""];
    var bpVals = (fin.bp && fin.bp.values) || ["", "", "정보없음"];
    var bpDates = (fin.bp && fin.bp.dates) || ["", "", ""];
    wrap.innerHTML =
      '<div></div>' +
      '<div id="PIR_area">' +
        '<div class="PIR_BP_title">PIR<span style="font-size: 0.9em"> (소득으로 주택매수 가능연한)</span></div>' +
        '<div id="PIR_table">' +
          '<div id="PIR_ago2_value"></div><div id="PIR_ago1_value"></div><div id="PIR_recent_value"></div>' +
          '<div id="PIR_ago2"></div><div id="PIR_ago1"></div><div id="PIR_recent"></div>' +
        '</div>' +
      '</div>' +
      '<div id="BP_area">' +
        '<div class="PIR_BP_title">주택구입 부담지수<span style="font-size: 0.9em"> (대출상환 부담강도)</span></div>' +
        '<div id="BP_table">' +
          '<div id="BP_ago2_value"></div><div id="BP_ago1_value"></div><div id="BP_recent_value"></div>' +
          '<div id="BP_ago2"></div><div id="BP_ago1"></div><div id="BP_recent"></div>' +
        '</div>' +
      '</div>' +
      '<div></div>';
    var pIds = ["PIR_ago2_value", "PIR_ago1_value", "PIR_recent_value", "PIR_ago2", "PIR_ago1", "PIR_recent"];
    var pTexts = pirVals.concat(pirDates);
    var bIds = ["BP_ago2_value", "BP_ago1_value", "BP_recent_value", "BP_ago2", "BP_ago1", "BP_recent"];
    var bTexts = bpVals.concat(bpDates);
    for (var i = 0; i < 6; i++) {
      wrap.querySelector("#" + pIds[i]).textContent = pTexts[i] || "";
      wrap.querySelector("#" + bIds[i]).textContent = bTexts[i] || "";
    }
    return wrap;
  }

  function buildDesktopCaptureHost(updateNote, extras) {
    var old = document.getElementById("bizCaptureOffscreenHost");
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var host = document.createElement("div");
    host.id = "bizCaptureOffscreenHost";

    var styleEl = document.createElement("style");
    styleEl.textContent = buildOffscreenCaptureStyles();
    host.appendChild(styleEl);

    var grid = document.createElement("div");
    grid.className = "biz-cap-grid";

    // 1. 좌측 지도 카드 구성 (PC/모바일 공통)
    var liveMapArea = document.getElementById("map_area");
    var mapCard = document.createElement("div");
    mapCard.id = "map_area";

    var stage = document.createElement("div");
    stage.className = "biz-cap-map-stage";

    var liveSvgWrap = document.getElementById("svg_map");
    if (liveSvgWrap) {
      var liveSvg = liveSvgWrap.querySelector("svg");
      var svgBBox = null;
      if (liveSvg && typeof liveSvg.getBBox === "function") {
        try {
          var b = liveSvg.getBBox();
          if (b && b.width > 10 && b.height > 10) svgBBox = b;
        } catch (e) {}
      }
      var clonedSvgWrap = liveSvgWrap.cloneNode(true);
      clonedSvgWrap.removeAttribute("style");
      var clonedSvg = clonedSvgWrap.querySelector("svg");
      if (clonedSvg) {
        if (liveSvg) {
          inlineSvgStylesForCapture(liveSvg, clonedSvg);
        }
        if (svgBBox) {
          var pad = Math.max(14, Math.max(svgBBox.width, svgBBox.height) * 0.035);
          var vbW = svgBBox.width + pad * 2;
          var vbH = svgBBox.height + pad * 2;
          clonedSvg.setAttribute("viewBox", (svgBBox.x - pad).toFixed(1) + " " + (svgBBox.y - pad).toFixed(1) + " " + vbW.toFixed(1) + " " + vbH.toFixed(1));
          clonedSvg.setAttribute("preserveAspectRatio", "xMidYMid meet");
          var targetSvgW = 392;
          var targetSvgH = Math.min(540, Math.round((vbH / vbW) * targetSvgW));
          clonedSvg.setAttribute("width", String(targetSvgW));
          clonedSvg.setAttribute("height", String(targetSvgH));
        } else if (liveSvg) {
          var r = liveSvg.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            clonedSvg.setAttribute("width", String(Math.round(r.width)));
            clonedSvg.setAttribute("height", String(Math.round(r.height)));
          }
        }
      }
      stage.appendChild(clonedSvgWrap);
    }

    var liveLegend = document.getElementById("legend_area");
    if (liveLegend) {
      var clonedLegend = liveLegend.cloneNode(true);
      clonedLegend.removeAttribute("style");
      stage.appendChild(clonedLegend);
    }
    mapCard.appendChild(stage);

    var liveInterest = document.getElementById("standatd_interest");
    if (liveInterest) {
      mapCard.appendChild(liveInterest.cloneNode(true));
    } else if (extras && extras.interest) {
      var synInterest = buildSyntheticInterestEl(extras.interest);
      if (synInterest) mapCard.appendChild(synInterest);
    }
    var liveFinancials = document.getElementById("financials");
    if (liveFinancials) {
      mapCard.appendChild(liveFinancials.cloneNode(true));
    } else if (extras && extras.financials) {
      var synFin = buildSyntheticFinancialsEl(extras.financials);
      if (synFin) mapCard.appendChild(synFin);
    }
    grid.appendChild(mapCard);

    // 2. 우측 콘텐츠 카드 구성 (PC/모바일 공통 3열 데스크톱 레이아웃)
    var contentBox = document.createElement("div");
    contentBox.id = "contentBox";

    // 2-1. 상단 드롭다운 바 (시도 ▾ | 군구 ▾ | 업데이트 정보)
    var sidoEl = document.getElementById("sido");
    var gunguEl = document.getElementById("gungu");
    var sidoTxt = (sidoEl && sidoEl.selectedOptions && sidoEl.selectedOptions[0]) ? sidoEl.selectedOptions[0].text.trim() : "";
    var gunguTxt = (gunguEl && gunguEl.selectedOptions && gunguEl.selectedOptions[0]) ? gunguEl.selectedOptions[0].text.trim() : "";

    var topRow = document.createElement("div");
    topRow.className = "biz-cap-toprow";

    if (sidoTxt) {
      var sidoBox = document.createElement("div");
      sidoBox.className = "biz-cap-select biz-cap-select-sido";
      sidoBox.innerHTML = "<span></span><span class='biz-cap-select-caret'>▾</span>";
      sidoBox.firstChild.textContent = sidoTxt;
      topRow.appendChild(sidoBox);
    }
    if (gunguTxt) {
      var gunguBox = document.createElement("div");
      gunguBox.className = "biz-cap-select biz-cap-select-gungu";
      gunguBox.innerHTML = "<span></span><span class='biz-cap-select-caret'>▾</span>";
      gunguBox.firstChild.textContent = gunguTxt;
      topRow.appendChild(gunguBox);
    }

    var liveUpdate = document.getElementById("update_info");
    if (liveUpdate) {
      var upd = document.createElement("div");
      upd.className = "biz-cap-update";
      upd.textContent = liveUpdate.textContent.trim();
      topRow.appendChild(upd);
    } else if (updateNote) {
      var upd2 = document.createElement("div");
      upd2.className = "biz-cap-update";
      upd2.textContent = updateNote;
      topRow.appendChild(upd2);
    }
    contentBox.appendChild(topRow);

    // 2-2. 본문 데이터 리스트 클론 + 캔버스 이미지 치환 + 제외 요소 제거
    var dataWrapper = document.createElement("div");
    dataWrapper.id = "dataWrapper";

    var liveDataList = document.getElementById("dataList");
    if (liveDataList) {
      // 라이브 캔버스들을 3x 고해상도 오프스크린 차트 PNG로 스냅샷 (PC/모바일 동일 비율·무손실 선명도)
      var canvasSnapshots = {};
      var liveCanvases = liveDataList.querySelectorAll("canvas");
      for (var c = 0; c < liveCanvases.length; c++) {
        var cv = liveCanvases[c];
        if (cv.id && cv.width > 0 && cv.height > 0) {
          var hiResSnap = renderHighResChartSnapshot(cv);
          if (hiResSnap) {
            canvasSnapshots[cv.id] = hiResSnap;
          }
        }
      }

      var clonedList = liveDataList.cloneNode(true);
      var removeSelectors = "#bizPeriodBar, .subRegion_rank, .subRegion_info2, #linkToAptrank_bottom, .go_Korea";
      var toRemove = clonedList.querySelectorAll(removeSelectors);
      for (var r = 0; r < toRemove.length; r++) {
        if (toRemove[r] && toRemove[r].parentNode) {
          toRemove[r].parentNode.removeChild(toRemove[r]);
        }
      }

      // 모바일 주택노후 테이블(7열: 21-30년 합산)을 캡처 시 PC와 동일한 8열(20-25년 / 26-30년 분리)로 통일
      var yearTables = clonedList.querySelectorAll(".subRegion_year_table");
      for (var y = 0; y < yearTables.length; y++) {
        var headerCount = yearTables[y].querySelectorAll(".table_top").length;
        if (headerCount === 7) {
          var buildYear = null;
          try {
            if (typeof aptData !== "undefined" && aptData && Array.isArray(aptData.data) && typeof selectedSubRegion !== "undefined") {
              var row = (typeof bizGetRegionByLink === "function")
                ? bizGetRegionByLink(aptData.data, selectedSubRegion)
                : aptData.data.find(function (item) { return item && item.Link === selectedSubRegion; });
              if (row && Array.isArray(row["년차"]) && row["년차"].length >= 8) {
                buildYear = row["년차"];
              }
            }
          } catch (e) {}
          if (buildYear) {
            yearTables[y].innerHTML =
              "<div class='table_top'><strong>평균연차</strong></div>" +
              "<div class='table_top'>0-5년</div>" +
              "<div class='table_top'>6-10년</div>" +
              "<div class='table_top'>11-15년</div>" +
              "<div class='table_top'>16-20년</div>" +
              "<div class='table_top'>20-25년</div>" +
              "<div class='table_top'>26-30년</div>" +
              "<div class='table_top'>31년↑</div>" +
              "<div><strong>" + Math.round(Number(buildYear[0])) + "년</strong></div>" +
              "<div>" + Math.round(Number(buildYear[1])).toLocaleString() + "</div>" +
              "<div>" + Math.round(Number(buildYear[2])).toLocaleString() + "</div>" +
              "<div>" + Math.round(Number(buildYear[3])).toLocaleString() + "</div>" +
              "<div>" + Math.round(Number(buildYear[4])).toLocaleString() + "</div>" +
              "<div>" + Math.round(Number(buildYear[5])).toLocaleString() + "</div>" +
              "<div>" + Math.round(Number(buildYear[6])).toLocaleString() + "</div>" +
              "<div>" + Math.round(Number(buildYear[7])).toLocaleString() + "</div>";
          } else {
            yearTables[y].classList.add("biz-year-cols-7");
          }
        }
      }

      var clonedCanvases = clonedList.querySelectorAll("canvas");
      for (var k = 0; k < clonedCanvases.length; k++) {
        var ccv = clonedCanvases[k];
        var snap = ccv.id ? canvasSnapshots[ccv.id] : null;
        if (snap && ccv.parentNode) {
          var img = document.createElement("img");
          img.src = snap;
          img.className = "biz-cap-chart-img";
          ccv.parentNode.replaceChild(img, ccv);
        }
      }
      dataWrapper.appendChild(clonedList);
    }

    contentBox.appendChild(dataWrapper);
    grid.appendChild(contentBox);
    host.appendChild(grid);
    document.body.appendChild(host);
    return host;
  }

  function canvasToPngBlob(canvas, dataUrl) {
    return new Promise(function (resolve) {
      if (canvas && typeof canvas.toBlob === "function") {
        canvas.toBlob(function (blob) { resolve(blob || null); }, "image/png");
        return;
      }
      try {
        var binary = atob(dataUrl.split(",")[1]);
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        resolve(new Blob([bytes], { type: "image/png" }));
      } catch (e) {
        resolve(null);
      }
    });
  }

  function showIosCaptureSaveModal(downloadUrl, blob, filename) {
    var oldModal = document.getElementById("ios-capture-save-modal");
    if (oldModal && oldModal.parentNode) oldModal.parentNode.removeChild(oldModal);

    var modal = document.createElement("div");
    modal.id = "ios-capture-save-modal";
    modal.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.82);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;font-family:" + FONT_STACK + ";";

    var card = document.createElement("div");
    card.style.cssText = "width:100%;max-width:440px;background:#ffffff;border-radius:6px;padding:14px;box-shadow:0 20px 40px rgba(0,0,0,0.4);display:flex;flex-direction:column;gap:10px;";

    var tip = document.createElement("div");
    tip.textContent = "이미지를 길게 눌러 사진에 저장하거나 아래 '저장 / 공유' 버튼을 누르세요.";
    tip.style.cssText = "font-size:12.5px;font-weight:600;color:#1e293b;text-align:center;line-height:1.45;word-break:keep-all;";

    var img = document.createElement("img");
    img.src = downloadUrl;
    img.alt = filename;
    img.style.cssText = "width:100%;max-height:60vh;object-fit:contain;border-radius:6px;border:1px solid #e2e8f0;background:#f8fafc;";

    var btnRow = document.createElement("div");
    btnRow.style.cssText = "display:flex;gap:8px;";

    var shareBtn = document.createElement("button");
    shareBtn.type = "button";
    shareBtn.textContent = "저장 / 공유";
    shareBtn.style.cssText = "flex:1;height:40px;border:none;border-radius:6px;background:#E43B46;color:#ffffff;font-size:13px;font-weight:600;cursor:pointer;";
    shareBtn.onclick = function () {
      try {
        if (blob && navigator.share) {
          var shareFile = new File([blob], filename, { type: "image/png" });
          if (!navigator.canShare || navigator.canShare({ files: [shareFile] })) {
            navigator.share({ files: [shareFile], title: filename }).catch(function () {});
            return;
          }
        }
      } catch (e) {}
      var a = document.createElement("a");
      a.href = downloadUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    };

    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.textContent = "닫기";
    closeBtn.style.cssText = "flex:0 0 84px;height:40px;border:1px solid #cbd5e1;border-radius:6px;background:#ffffff;color:#334155;font-size:13px;font-weight:600;cursor:pointer;";
    var closeModal = function () {
      if (modal.parentNode) modal.parentNode.removeChild(modal);
      if (blob && downloadUrl && downloadUrl.indexOf("blob:") === 0) {
        setTimeout(function () { try { URL.revokeObjectURL(downloadUrl); } catch (e) {} }, 1000);
      }
    };
    closeBtn.onclick = closeModal;
    modal.onclick = function (e) { if (e.target === modal) closeModal(); };

    btnRow.appendChild(shareBtn);
    btnRow.appendChild(closeBtn);
    card.appendChild(tip);
    card.appendChild(img);
    card.appendChild(btnRow);
    modal.appendChild(card);
    document.body.appendChild(modal);
  }

  function triggerDownload(canvas, base64Data, filename) {
    // 1) Android WebApp 네이티브 브리지 (현재 창 및 parent 창)
    var androidBridge = null;
    try {
      if (window.Android && typeof window.Android.downloadImage === "function") {
        androidBridge = window.Android;
      } else if (window.parent && window.parent !== window && window.parent.Android && typeof window.parent.Android.downloadImage === "function") {
        androidBridge = window.parent.Android;
      }
    } catch (e) {}
    if (androidBridge) {
      androidBridge.downloadImage(base64Data, filename);
      return;
    }

    // 2) iOS WKWebView 네이티브 브리지 (현재 창 및 parent 창)
    var iosHandler = null;
    try {
      var handlers = window.webkit && window.webkit.messageHandlers;
      if (handlers) iosHandler = handlers.downloadImage || handlers.saveImage;
      if (!iosHandler && window.parent && window.parent !== window && window.parent.webkit && window.parent.webkit.messageHandlers) {
        var pHandlers = window.parent.webkit.messageHandlers;
        iosHandler = pHandlers.downloadImage || pHandlers.saveImage;
      }
    } catch (e) {}
    if (iosHandler && typeof iosHandler.postMessage === "function") {
      iosHandler.postMessage({
        base64Data: base64Data,
        dataUrl: base64Data,
        fileName: filename,
        filename: filename
      });
      return;
    }

    // 3) 모바일 브라우저(iOS Safari / Android Chrome) 및 일반 웹 다운로드
    var isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent || "") ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var isAndroid = /Android/i.test(navigator.userAgent || "");

    if (isIOS || isAndroid) {
      canvasToPngBlob(canvas, base64Data).then(function (blob) {
        var downloadUrl = blob ? URL.createObjectURL(blob) : base64Data;
        if (isIOS) {
          showIosCaptureSaveModal(downloadUrl, blob, filename);
          return;
        }
        var link = document.createElement("a");
        link.download = filename;
        link.href = downloadUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        if (blob && downloadUrl.indexOf("blob:") === 0) {
          setTimeout(function () { try { URL.revokeObjectURL(downloadUrl); } catch (e) {} }, 30000);
        }
      });
      return;
    }

    var link = document.createElement("a");
    link.download = filename;
    link.href = base64Data;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function captureBizView(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    if (typeof html2canvas === "undefined") {
      alert("캡처 라이브러리(html2canvas)를 로드 중입니다. 잠시 후 다시 시도해 주세요.");
      return;
    }

    var btn = (event && event.currentTarget) || document.getElementById("bizCaptureBtn");
    if (!btn) return;
    if (btn.getAttribute("data-capturing") === "true") return;

    var pctEl = btn.querySelector(".volume-capture-pct");
    if (pctEl) pctEl.textContent = "0%";
    btn.setAttribute("data-capturing", "true");
    btn.classList.add("is-capturing");

    var currentPct = 0;
    function updateProgress(pct) {
      currentPct = Math.max(currentPct, Math.min(100, Math.round(pct)));
      if (pctEl) pctEl.textContent = currentPct + "%";
    }

    var offscreenHost = null;
    function cleanupHost() {
      if (offscreenHost && offscreenHost.parentNode) {
        offscreenHost.parentNode.removeChild(offscreenHost);
      }
      offscreenHost = null;
    }

    function finishButtonState() {
      cleanupHost();
      btn.classList.remove("is-capturing");
      setTimeout(function () {
        if (pctEl) pctEl.textContent = "0%";
        btn.setAttribute("data-capturing", "false");
      }, 340);
    }

    var now = new Date();
    var regionLabel = bizGetCaptureRegionLabel();
    var filename = bizBuildCaptureFilename(regionLabel, now);
    var updateNote = typeof updateComment !== "undefined" ? String(updateComment || "") : "";

    // Pill 확장 애니메이션(0.32s) 완료 후 캡처 시작 (radarMap.html 동일)
    setTimeout(function () {
      var raf = window.requestAnimationFrame || function (cb) { return setTimeout(cb, 16); };
      raf(function () {
        updateProgress(15);
        loadMissingMobileExtras().then(function (extras) {
          try {
            updateProgress(25);
            offscreenHost = buildDesktopCaptureHost(updateNote, extras);
          } catch (buildErr) {
            finishButtonState();
            console.error("BIZ 캡처 스테이지 생성 오류:", buildErr);
            alert("캡처 준비 중 오류가 발생했습니다: " + buildErr.message);
            return;
          }

          // SVG 지도 3x 고해상도 래스터화 + 폰트/차트 이미지 디코딩 완료 대기 후 자연 높이 전체 캡처
          var preparePromise = Promise.resolve();
          var hostSvg = offscreenHost.querySelector("#svg_map svg");
          if (hostSvg) {
            var svgTargetW = Number(hostSvg.getAttribute("width")) || 392;
            var svgTargetH = Number(hostSvg.getAttribute("height")) || 392;
            preparePromise = rasterizeSvgToHighResImg(hostSvg, svgTargetW, svgTargetH).then(function (svgImg) {
              if (svgImg && hostSvg.parentNode) {
                hostSvg.parentNode.replaceChild(svgImg, hostSvg);
              }
            });
          }

          preparePromise.then(function () {
            return waitForHostAssets(offscreenHost);
          }).then(function () {
            raf(function () {
              updateProgress(45);
              var stageW = CAPTURE_STAGE_W;
              var stageH = CAPTURE_STAGE_H;

              html2canvas(offscreenHost, {
                scale: CAPTURE_SCALE,
                useCORS: true,
                allowTaint: false,
                backgroundColor: "#E2E8F0",
                logging: false,
                scrollX: 0,
                scrollY: 0,
                x: 0,
                y: 0,
                width: stageW,
                height: stageH,
                windowWidth: stageW,
                windowHeight: stageH,
                onclone: function (clonedDoc) {
                  if (clonedDoc.defaultView && typeof clonedDoc.defaultView.scrollTo === "function") {
                    clonedDoc.defaultView.scrollTo(0, 0);
                  }
                  if (clonedDoc.documentElement) {
                    clonedDoc.documentElement.scrollTop = 0;
                    clonedDoc.documentElement.scrollLeft = 0;
                    clonedDoc.documentElement.style.margin = "0";
                    clonedDoc.documentElement.style.padding = "0";
                    clonedDoc.documentElement.style.overflow = "hidden";
                  }
                  if (clonedDoc.body) {
                    clonedDoc.body.scrollTop = 0;
                    clonedDoc.body.scrollLeft = 0;
                    clonedDoc.body.style.margin = "0";
                    clonedDoc.body.style.padding = "0";
                    clonedDoc.body.style.overflow = "hidden";
                    clonedDoc.body.style.width = stageW + "px";
                    clonedDoc.body.style.height = stageH + "px";
                  }
                  var clonedHost = clonedDoc.getElementById("bizCaptureOffscreenHost");
                  if (clonedHost) {
                    clonedHost.style.position = "absolute";
                    clonedHost.style.left = "0px";
                    clonedHost.style.top = "0px";
                    clonedHost.style.margin = "0px";
                    clonedHost.style.transform = "none";
                    clonedHost.style.zIndex = "999999";
                  }
                }
              }).then(function (capturedCanvas) {
                updateProgress(85);
                try {
                  var a4Canvas = bizComposeA4Landscape(capturedCanvas, {
                    now: now,
                    regionLabel: regionLabel,
                    updateComment: updateNote
                  });
                  updateProgress(97);

                  var base64Data = a4Canvas.toDataURL("image/png");
                  if (!base64Data || base64Data.length < 200 || base64Data === "data:,") {
                    finishButtonState();
                    alert("생성된 이미지 데이터가 비어 있습니다. 잠시 후 다시 시도해 주세요.");
                    return;
                  }

                  updateProgress(100);
                  setTimeout(function () {
                    triggerDownload(a4Canvas, base64Data, filename);
                    finishButtonState();
                  }, 300);
                } catch (err) {
                  finishButtonState();
                  console.error("BIZ 이미지 변환 오류:", err);
                  alert("이미지 변환에 실패했습니다: " + err.message);
                }
              }).catch(function (err) {
                finishButtonState();
                console.error("BIZ html2canvas 오류:", err);
                alert("캡처에 실패했습니다: " + err.message);
              });
            });
          });
        });
      });
    }, 340);
  }

  window.captureBizView = captureBizView;
  window.bizBuildCaptureFilename = bizBuildCaptureFilename;
})();
