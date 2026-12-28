/**
 * RealRankus 분양성 검토 A4 PDF / A4 전체 스냅샷(PNG) 출력 모듈 (b2b_export.js)
 * - PDF 1페이지: 좌측 지도 / 우측 종합평가 + 평단가,주택노후,규제현황 + 하단 AI 심층 종합 분석 텍스트
 * - PDF 2페이지~: 1장당 2개 카드 (좌측 그래프 카드 / 우측 AI 생성 매우 상세한 지표별 분석 텍스트)
 * - 스냅샷: A4 가로 폭(2100px) 기준 현재 보고 있는 전체 화면 콘텐츠를 누락 없이 저장
 * - 모든 출력물 전면에 대각선 반복 'REALRANKUS' 워터마크 + 출력자 이메일/일시 픽셀 합성
 */
(function (root) {
  "use strict";

  var A4_W = 2100;
  var A4_H = 1485;
  var pdfAiCache = Object.create(null);

  function pad2(n) { return n < 10 ? "0" + n : String(n); }
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function formatNow() {
    var d = new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }

  function formatFileStamp() {
    var d = new Date();
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + "_" + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds());
  }

  function buildExportFileName(appRef, ext) {
    var cleanPart = function (s) {
      return String(s || "").trim().replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, "_");
    };
    var stamp = formatFileStamp();
    if (!appRef || appRef.selectedRegion === "Korea") {
      return "부동산시장현황분석_전국_" + stamp + "." + ext;
    }
    var sidoEl = document.getElementById("sido");
    var gunguEl = document.getElementById("gungu");
    var sidoTxt = (sidoEl && sidoEl.selectedIndex >= 0) ? cleanPart(sidoEl.options[sidoEl.selectedIndex].text) : "";
    var gunguTxt = (gunguEl && gunguEl.selectedIndex >= 0) ? cleanPart(gunguEl.options[gunguEl.selectedIndex].text) : "";
    if (sidoTxt && gunguTxt) {
      return "부동산시장현황분석_" + sidoTxt + "_" + gunguTxt + "_" + stamp + "." + ext;
    }
    var fallback = cleanPart(appRef.getCurrentRegionTitle ? appRef.getCurrentRegionTitle() : "지역");
    return "부동산시장현황분석_" + fallback + "_" + stamp + "." + ext;
  }

  function saveImageWithBridge(base64Data, fileName) {
    var handled = false;
    try {
      if (window.Android && typeof window.Android.downloadImage === "function") {
        window.Android.downloadImage(base64Data, fileName);
        handled = true;
      } else if (window.parent && window.parent !== window && window.parent.Android && typeof window.parent.Android.downloadImage === "function") {
        window.parent.Android.downloadImage(base64Data, fileName);
        handled = true;
      } else if (window.webkit && window.webkit.messageHandlers) {
        var iosImg = window.webkit.messageHandlers.downloadImage || window.webkit.messageHandlers.saveImage;
        if (iosImg && typeof iosImg.postMessage === "function") {
          iosImg.postMessage({ base64Data: base64Data, dataUrl: base64Data, data: base64Data, fileName: fileName, filename: fileName });
          handled = true;
        } else if (window.webkit.messageHandlers.Android && typeof window.webkit.messageHandlers.Android.postMessage === "function") {
          window.webkit.messageHandlers.Android.postMessage({ action: "downloadImage", base64Data: base64Data, dataUrl: base64Data, fileName: fileName, filename: fileName });
          handled = true;
        }
      }
    } catch (bridgeErr) {
      console.warn("[B2BExport] 네이티브 이미지 브릿지 호출 오류:", bridgeErr);
    }

    if (!handled) {
      var link = document.createElement("a");
      link.download = fileName;
      link.href = base64Data;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    return handled;
  }

  function savePdfWithBridge(pdf, fileName) {
    var savedViaBridge = false;
    try {
      var pdfDataUri = pdf.output("datauristring");
      if (window.Android && typeof window.Android.downloadPdf === "function") {
        window.Android.downloadPdf(pdfDataUri, fileName);
        savedViaBridge = true;
      } else if (window.parent && window.parent !== window && window.parent.Android && typeof window.parent.Android.downloadPdf === "function") {
        window.parent.Android.downloadPdf(pdfDataUri, fileName);
        savedViaBridge = true;
      } else if (window.webkit && window.webkit.messageHandlers) {
        if (window.webkit.messageHandlers.Android && typeof window.webkit.messageHandlers.Android.postMessage === "function") {
          window.webkit.messageHandlers.Android.postMessage({
            action: "downloadPdf",
            base64Data: pdfDataUri,
            filename: fileName
          });
          savedViaBridge = true;
        } else if (window.webkit.messageHandlers.downloadPdf && typeof window.webkit.messageHandlers.downloadPdf.postMessage === "function") {
          window.webkit.messageHandlers.downloadPdf.postMessage({
            base64Data: pdfDataUri,
            fileName: fileName,
            filename: fileName
          });
          savedViaBridge = true;
        }
      }
    } catch (bridgeErr) {
      console.warn("[B2BExport] 네이티브 PDF 브릿지 호출 오류:", bridgeErr);
    }

    if (!savedViaBridge) {
      pdf.save(fileName);
    }
    return savedViaBridge;
  }

  function burnWatermarkToCanvas(canvas, userEmail, footerLeftText) {
    var ctx = canvas.getContext("2d");
    var w = canvas.width;
    var h = canvas.height;
    var stamp = formatNow();
    var subText = (userEmail || "AUTHORIZED USER") + " / " + stamp;
    var isExempt = root.B2BProtect && typeof root.B2BProtect.isExempt === "function" && root.B2BProtect.isExempt(userEmail);

    if (!isExempt) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate((-28 * Math.PI) / 180);
      var diag = Math.sqrt(w * w + h * h);
      var stepX = Math.max(280, Math.round(w * 0.21));
      var stepY = Math.max(160, Math.round(stepX * 0.56));

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (var y = -diag / 2; y <= diag / 2; y += stepY) {
        for (var x = -diag / 2; x <= diag / 2; x += stepX) {
          ctx.font = "800 " + Math.max(22, Math.round(w * 0.016)) + "px 'Noto Sans KR', sans-serif";
          ctx.fillStyle = "rgba(15, 23, 42, 0.048)";
          ctx.fillText("REALRANKUS", x, y);
          ctx.font = "600 " + Math.max(11, Math.round(w * 0.007)) + "px 'Noto Sans KR', sans-serif";
          ctx.fillStyle = "rgba(15, 23, 42, 0.038)";
          ctx.fillText(subText, x, y + Math.max(20, Math.round(w * 0.013)));
        }
      }
      ctx.restore();
    }

    var barH = 44;
    ctx.save();
    ctx.fillStyle = "#162235";
    ctx.fillRect(0, h - barH, w, barH);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 15px 'Noto Sans KR', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("POWERED BY REALRANKUS  |  " + (footerLeftText || "분양성 검토 리포트"), 24, h - barH / 2);
    ctx.textAlign = "right";
    ctx.font = "500 13px 'Noto Sans KR', sans-serif";
    ctx.fillStyle = "#CBD5E1";
    ctx.fillText("무단 배포 및 브랜드 삭제 금지  |  출력자: " + subText, w - 24, h - barH / 2);
    ctx.restore();

    return canvas;
  }

  var exportProgressTimer = null;
  var exportProgressPct = 0;

  function renderExportOverlay(text, pct) {
    var el = document.getElementById("b2bExportOverlay");
    if (!el) {
      el = document.createElement("div");
      el.id = "b2bExportOverlay";
      el.className = "b2b-export-overlay";
      document.body.appendChild(el);
    }
    var safePct = Math.max(0, Math.min(100, Math.round(pct || 0)));
    exportProgressPct = safePct;
    el.innerHTML =
      "<div class='b2b-export-box' style='min-width:290px;max-width:90vw;padding:22px 26px;background:rgba(15,23,42,0.92);border:1px solid rgba(255,255,255,0.14);border-radius:6px;box-shadow:0 16px 40px rgba(0,0,0,0.42);'>" +
        "<div style='display:flex;align-items:center;justify-content:space-between;width:100%;gap:12px;'>" +
          "<div style='display:flex;align-items:center;gap:10px;'>" +
            "<div class='spinner-border spinner-border-sm text-light' role='status'></div>" +
            "<span id='b2bExportStepText' style='font-size:0.86rem;font-weight:700;color:#FFFFFF;'>" + esc(text) + "</span>" +
          "</div>" +
          "<span id='b2bExportPctText' style='font-size:0.86rem;font-weight:800;color:#38BDF8;min-width:38px;text-align:right;'>" + safePct + "%</span>" +
        "</div>" +
        "<div style='width:100%;height:7px;background:rgba(255,255,255,0.16);border-radius:999px;overflow:hidden;margin-top:4px;'>" +
          "<div id='b2bExportBarFill' style='width:" + safePct + "%;height:100%;background:linear-gradient(90deg,#0099DC,#38BDF8);border-radius:999px;transition:width 0.22s ease;'></div>" +
        "</div>" +
      "</div>";
    el.style.display = "flex";
  }

  function showExportProgress(text, pct) {
    clearInterval(exportProgressTimer);
    renderExportOverlay(text, typeof pct === "number" ? pct : 12);
  }

  function updateExportProgress(text, pct) {
    var el = document.getElementById("b2bExportOverlay");
    if (!el || el.style.display === "none") {
      renderExportOverlay(text, pct);
      return;
    }
    var safePct = Math.max(exportProgressPct, Math.min(100, Math.round(pct || 0)));
    exportProgressPct = safePct;
    var tEl = document.getElementById("b2bExportStepText");
    var pEl = document.getElementById("b2bExportPctText");
    var bEl = document.getElementById("b2bExportBarFill");
    if (tEl && text) tEl.textContent = text;
    if (pEl) pEl.textContent = safePct + "%";
    if (bEl) bEl.style.width = safePct + "%";
  }

  function trickleExportProgress(maxPct, text) {
    clearInterval(exportProgressTimer);
    exportProgressTimer = setInterval(function () {
      if (exportProgressPct < maxPct) {
        var step = Math.max(1, Math.round((maxPct - exportProgressPct) * 0.14));
        updateExportProgress(text, Math.min(maxPct, exportProgressPct + step));
      }
    }, 380);
  }

  function hideExportProgress() {
    clearInterval(exportProgressTimer);
    exportProgressTimer = null;
    exportProgressPct = 0;
    var el = document.getElementById("b2bExportOverlay");
    if (el) el.style.display = "none";
  }

  function captureElement(el, scale, extraCloneClasses, bgColor) {
    if (!el) return Promise.resolve(null);
    return html2canvas(el, {
      scale: scale || 1.5,
      windowWidth: 1920,
      windowHeight: 1200,
      useCORS: true,
      allowTaint: false,
      backgroundColor: bgColor !== undefined ? bgColor : "#FFFFFF",
      logging: false,
      scrollX: 0,
      scrollY: 0,
      onclone: function (clonedDoc) {
        if (clonedDoc && clonedDoc.body) {
          clonedDoc.body.classList.add("b2b-exporting");
          if (Array.isArray(extraCloneClasses)) {
            extraCloneClasses.forEach(function (cls) { clonedDoc.body.classList.add(cls); });
          }
          // 모바일에서 실행해도 PC 웹과 100% 동일한 레이아웃으로 캡처되도록 데스크톱 폭/상태 강제
          var clonedMap = clonedDoc.getElementById("map_area");
          if (clonedMap) {
            clonedMap.classList.remove("m-collapsed");
            clonedMap.style.setProperty("width", "510px", "important");
            clonedMap.style.setProperty("border", "none", "important");
            clonedMap.style.setProperty("box-shadow", "none", "important");
          }
          var clonedSum = clonedDoc.getElementById("b2bAiSummarySlot");
          if (clonedSum && el.id === "b2bAiSummarySlot") {
            clonedSum.style.setProperty("width", "1360px", "important");
          }
          var clonedL2 = clonedDoc.getElementById("subRegion_line2");
          if (clonedL2 && el.id === "subRegion_line2") {
            clonedL2.style.setProperty("width", "1360px", "important");
            clonedL2.style.setProperty("display", "grid", "important");
            clonedL2.style.setProperty("grid-template-columns", "repeat(3, minmax(0, 1fr))", "important");
          }
          if (el.classList && el.classList.contains("b2b-table-wrap")) {
            var clonedWrap = clonedDoc.querySelector("#contentBox .b2b-table-wrap");
            if (clonedWrap) {
              clonedWrap.style.setProperty("width", "1380px", "important");
              clonedWrap.style.setProperty("max-width", "1380px", "important");
              clonedWrap.style.setProperty("height", "auto", "important");
              clonedWrap.style.setProperty("max-height", "none", "important");
              clonedWrap.style.setProperty("overflow", "visible", "important");
              clonedWrap.style.setProperty("flex", "none", "important");
              var tbl = clonedWrap.querySelector("table");
              if (tbl) {
                tbl.style.setProperty("width", "100%", "important");
                tbl.style.setProperty("height", "auto", "important");
              }
            }
          }
          if (el.classList && el.classList.contains("subRegion_info")) {
            var metric = el.getAttribute("data-card-metric");
            var clonedCard = metric ? clonedDoc.querySelector("#subRegion_line3 > .subRegion_info[data-card-metric='" + metric + "']") : null;
            if (clonedCard) {
              clonedCard.style.setProperty("width", "460px", "important");
              clonedCard.style.setProperty("overflow", "hidden", "important");
              var cvs = clonedCard.querySelectorAll("canvas");
              for (var k = 0; k < cvs.length; k++) {
                cvs[k].style.setProperty("width", "100%", "important");
                cvs[k].style.setProperty("max-width", "100%", "important");
                cvs[k].style.setProperty("height", "100%", "important");
              }
            }
          }
        }
      },
      ignoreElements: function (node) {
        return node.id === "rrB2bWatermarkLayer" || node.id === "rrB2bPrivacyCurtain" || node.id === "b2bExportOverlay" || node.getAttribute("data-html2canvas-ignore") === "true";
      }
    }).then(function (srcCanvas) {
      if (!srcCanvas || !srcCanvas.width || !srcCanvas.height) return srcCanvas;
      try {
        var w = srcCanvas.width, h = srcCanvas.height;
        var data = srcCanvas.getContext("2d").getImageData(0, 0, w, h).data;
        var lastY = h - 1, found = false;
        for (var y = h - 1; y >= 0; y--) {
          var rowOff = y * w * 4;
          for (var x = 0; x < w; x += 6) {
            var idx = rowOff + x * 4;
            if (data[idx] < 250 || data[idx + 1] < 250 || data[idx + 2] < 250) {
              lastY = y; found = true; break;
            }
          }
          if (found) break;
        }
        var cropH = Math.min(h, Math.max(240, lastY + 10));
        if (cropH >= h - 4) return srcCanvas;
        var out = document.createElement("canvas");
        out.width = w; out.height = cropH;
        out.getContext("2d").drawImage(srcCanvas, 0, 0, w, cropH, 0, 0, w, cropH);
        return out;
      } catch (e) {
        return srcCanvas;
      }
    });
  }

  function captureTableFull(tableWrapEl, scale) {
    if (!tableWrapEl) return Promise.resolve(null);
    var innerTbl = tableWrapEl.querySelector("table");
    var targetH = Math.max(tableWrapEl.scrollHeight || 0, innerTbl ? (innerTbl.scrollHeight || 0) : 0, 900) + 24;
    return html2canvas(tableWrapEl, {
      scale: scale || 1.4,
      width: 1380,
      height: targetH,
      windowWidth: 1920,
      windowHeight: Math.max(1400, targetH + 200),
      useCORS: true,
      allowTaint: false,
      backgroundColor: "#FFFFFF",
      logging: false,
      scrollX: 0,
      scrollY: 0,
      onclone: function (clonedDoc) {
        if (clonedDoc && clonedDoc.body) clonedDoc.body.classList.add("b2b-exporting");
        var shell = clonedDoc.getElementById("b2bMainShell");
        if (shell) { shell.style.setProperty("height", "auto", "important"); shell.style.setProperty("overflow", "visible", "important"); }
        var ws = clonedDoc.querySelector(".b2b-workspace");
        if (ws) { ws.style.setProperty("height", "auto", "important"); ws.style.setProperty("overflow", "visible", "important"); }
        var cb = clonedDoc.getElementById("contentBox");
        if (cb) { cb.style.setProperty("height", "auto", "important"); cb.style.setProperty("overflow", "visible", "important"); }
        var dl = clonedDoc.getElementById("dataList");
        if (dl) { dl.style.setProperty("height", "auto", "important"); dl.style.setProperty("overflow", "visible", "important"); }
        var clonedWrap = clonedDoc.querySelector("#contentBox .b2b-table-wrap");
        if (clonedWrap) {
          clonedWrap.scrollTop = 0;
          clonedWrap.scrollLeft = 0;
          clonedWrap.style.setProperty("display", "block", "important");
          clonedWrap.style.setProperty("width", "1380px", "important");
          clonedWrap.style.setProperty("max-width", "1380px", "important");
          clonedWrap.style.setProperty("height", "auto", "important");
          clonedWrap.style.setProperty("max-height", "none", "important");
          clonedWrap.style.setProperty("overflow", "visible", "important");
          clonedWrap.style.setProperty("flex", "none", "important");
          var tbl = clonedWrap.querySelector("table");
          if (tbl) {
            tbl.style.setProperty("width", "100%", "important");
            tbl.style.setProperty("height", "auto", "important");
          }
        }
      },
      ignoreElements: function (node) {
        return node.id === "rrB2bWatermarkLayer" || node.id === "rrB2bPrivacyCurtain" || node.id === "b2bExportOverlay" || node.getAttribute("data-html2canvas-ignore") === "true";
      }
    }).then(function (srcCanvas) {
      if (!srcCanvas || !srcCanvas.width || !srcCanvas.height) return srcCanvas;
      try {
        var w = srcCanvas.width, h = srcCanvas.height;
        var data = srcCanvas.getContext("2d").getImageData(0, 0, w, h).data;
        var lastY = h - 1, found = false;
        for (var y = h - 1; y >= 0; y--) {
          var rowOff = y * w * 4;
          for (var x = 0; x < w; x += 6) {
            var idx = rowOff + x * 4;
            if (data[idx] < 250 || data[idx + 1] < 250 || data[idx + 2] < 250) {
              lastY = y; found = true; break;
            }
          }
          if (found) break;
        }
        var cropH = Math.min(h, Math.max(240, lastY + 10));
        if (cropH >= h - 4) return srcCanvas;
        var out = document.createElement("canvas");
        out.width = w; out.height = cropH;
        out.getContext("2d").drawImage(srcCanvas, 0, 0, w, cropH, 0, 0, w, cropH);
        return out;
      } catch (e) {
        return srcCanvas;
      }
    });
  }

  function drawContain(ctx, imgCanvas, x, y, maxW, maxH) {
    if (!imgCanvas || !imgCanvas.width || !imgCanvas.height) return;
    var ratio = Math.min(maxW / imgCanvas.width, maxH / imgCanvas.height);
    var dw = Math.round(imgCanvas.width * ratio);
    var dh = Math.round(imgCanvas.height * ratio);
    var dx = x + Math.round((maxW - dw) / 2);
    var dy = y + Math.round((maxH - dh) / 2);
    ctx.drawImage(imgCanvas, dx, dy, dw, dh);
  }

  function drawTopLeft(ctx, imgCanvas, x, y, maxW, maxH) {
    if (!imgCanvas || !imgCanvas.width || !imgCanvas.height) return;
    var ratio = Math.min(maxW / imgCanvas.width, maxH / imgCanvas.height);
    var dw = Math.round(imgCanvas.width * ratio);
    var dh = Math.round(imgCanvas.height * ratio);
    ctx.drawImage(imgCanvas, x, y, dw, dh);
  }

  function drawA4Header(ctx, title, subtitle) {
    ctx.fillStyle = "#162235";
    ctx.fillRect(0, 0, A4_W, 66);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 23px 'Noto Sans KR', sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(title, 28, 33);
    ctx.font = "500 15px 'Noto Sans KR', sans-serif";
    ctx.fillStyle = "#CBD5E1";
    ctx.textAlign = "right";
    ctx.fillText(subtitle, A4_W - 28, 33);
  }

  function renderHtmlBoxToCanvas(htmlStr, widthPx, minHeightPx, bgColor) {
    var bg = bgColor || "#FFFFFF";
    var host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-99999px;top:0;width:" + widthPx + "px;min-height:" + minHeightPx + "px;height:auto;background:" + bg + ";z-index:-1;";
    host.innerHTML = htmlStr;
    document.body.appendChild(host);
    return captureElement(host, 1.5, null, bg).finally(function () {
      if (host.parentNode) host.parentNode.removeChild(host);
    });
  }

  // PDF 전용 심층 AI 텍스트 요청 (종합 의견 + 9개 카드별 상세 분석)
  function fetchPdfAiReport(ev, appRef) {
    if (!ev || !ev.hasBaseData) return Promise.resolve(null);
    var m = ev.metrics;
    var th = appRef.state.thresholds;
    var reg = appRef.state.regulation;
    var r = ev.raw || {};
    var rrArr = Array.isArray(r["전세가율"]) ? r["전세가율"] : [0, 0];

    var metricsSummary = {
      인구: { 총인구: Math.round(m.pop.rawValue), 선택기간증감률: Number(m.pop.rateSelected.toFixed(2)), 비교기간: th.popRatePeriod, 점수: Number(m.pop.score.toFixed(1)), 실효비중: Number(m.pop.weightPct.toFixed(1)), 활성화: m.pop.enabled },
      주택노후도: { 평균연차: Number(m.years.rawValue.toFixed(1)), 구축21년이상비중: Number((m.years.oldRatio || 0).toFixed(1)), 점수: Number(m.years.score.toFixed(1)), 실효비중: Number(m.years.weightPct.toFixed(1)) },
      평단가_만원: { 평균: ev.pyPrices.avg ? Math.round(ev.pyPrices.avg) : null, "20평형": ev.pyPrices.py20 ? Math.round(ev.pyPrices.py20) : null, "30평형": ev.pyPrices.py30 ? Math.round(ev.pyPrices.py30) : null, "40평형": ev.pyPrices.py40 ? Math.round(ev.pyPrices.py40) : null },
      매매모멘텀: { 비교구간: th.pricePeriod, 흐름: m.sales_rate.flow, 구간상승률: Number(m.sales_rate.ratePeriod.toFixed(2)), 점수: Number(m.sales_rate.score.toFixed(1)), 실효비중: Number(m.sales_rate.weightPct.toFixed(1)) },
      전세모멘텀: { 비교구간: th.pricePeriod, 흐름: m.rent_rate.flow, 구간상승률: Number(m.rent_rate.ratePeriod.toFixed(2)), 점수: Number(m.rent_rate.score.toFixed(1)), 실효비중: Number(m.rent_rate.weightPct.toFixed(1)) },
      거래량: { 당월: Math.round(m.deal.curDeal), 장기평균: Math.round(m.deal.avgDeal), "평균대비(%)": Number(m.deal.ratioPct.toFixed(1)), 점수: Number(m.deal.score.toFixed(1)), 실효비중: Number(m.deal.weightPct.toFixed(1)) },
      공급물량: { 적정계수: th.supplyProperRate + "%", 평가범위: th.supplyHorizon, 분양포함: th.includeNewSupply, 적정공급: Math.round(m.enter_volume.proper), 평가공급: Math.round(m.enter_volume.evalVol), "적정대비(%)": Number(m.enter_volume.supplyPct.toFixed(1)), 점수: Number(m.enter_volume.score.toFixed(1)), 실효비중: Number(m.enter_volume.weightPct.toFixed(1)) },
      미분양: { 당월: Math.round(m.non_sales.current), "6개월평균": Math.round(m.non_sales.avg6m), 연속개월: m.non_sales.streak, 상태: m.non_sales.warning, 점수: Number(m.non_sales.score.toFixed(1)), 실효비중: Number(m.non_sales.weightPct.toFixed(1)) },
      PIR_KHAI: { PIR: Number(m.PIRBP.pirCurrent.toFixed(2)), PIR1년대비: Number((m.PIRBP.pirGap || 0).toFixed(2)), KHAI: Number(m.PIRBP.bpCurrent.toFixed(1)), KHAI1년대비: Number((m.PIRBP.bpGap || 0).toFixed(1)), 점수: Number(m.PIRBP.score.toFixed(1)), 실효비중: Number(m.PIRBP.weightPct.toFixed(1)) },
      전세가율: { "10년평균": Number(rrArr[0] || 0), 당월전세가율: Number(rrArr[1] || 0) }
    };

    var appliedSettings = {
      modelLabel: appRef.getActiveModelLabel ? appRef.getActiveModelLabel() : "표준 분양성 모델",
      regulationPenalties: reg,
      supplyConfig: { properRatePct: th.supplyProperRate, horizon: th.supplyHorizon, includeNewSupply: th.includeNewSupply },
      pricePeriod: th.pricePeriod,
      popRatePeriod: th.popRatePeriod,
      yearsBase: th.yearsBase
    };

    var cacheKey = ev.link + "|" + ev.totalScore.toFixed(2) + "|" + JSON.stringify(appliedSettings) + "|" + JSON.stringify(appRef.state.weights);
    if (pdfAiCache[cacheKey]) return Promise.resolve(pdfAiCache[cacheKey]);

    var url = (appRef.brand && appRef.brand.aiPdfReportUrl) || root.B2BConfig.AI_PDF_REPORT_URL;
    return fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-B2B-Tenant": appRef.brand ? appRef.brand.tenantId : "doosanenc",
        "X-B2B-Email": (root.B2BAuth && root.B2BAuth.currentUser) ? root.B2BAuth.currentUser.email : ""
      },
      body: JSON.stringify({
        link: ev.link,
        regionName: ev.name,
        dataMonth: root.B2BConfig.DATA_BASE_LABEL,
        modelLabel: appliedSettings.modelLabel,
        totalScore: ev.totalScore,
        grade: ev.grade,
        regPenaltyPct: ev.regPenaltyPct,
        activeRegs: ev.activeRegs,
        appliedSettings: appliedSettings,
        metricsSummary: metricsSummary,
        addonSummary: (appRef && appRef.addonByLink && appRef.addonByLink[ev.link]) ? appRef.addonByLink[ev.link] : null
      })
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (json) {
      if (json && json.ok && json.report) {
        pdfAiCache[cacheKey] = json.report;
        return json.report;
      }
      return null;
    }).catch(function () {
      return null;
    });
  }

  // Page 1 하단 종합 분석 결과 박스 HTML
  function buildExecutiveDetailHtml(ev, aiReport, appRef) {
    var exec = aiReport && aiReport.executiveDetail ? aiReport.executiveDetail : null;
    var modelLabel = appRef.getActiveModelLabel ? appRef.getActiveModelLabel() : "표준 분양성 모델";
    var rule = ev ? root.B2BEngine.generateRuleSummary(ev) : { bullets: [], strategy: "" };

    var overviewTxt = exec ? exec.marketOverview : (rule.bullets.join(" ") || "지역 시장 데이터를 기반으로 종합 평가되었습니다.");
    var judgeTxt = exec ? exec.feasibilityJudgment : ("현재 적용 모델(" + modelLabel + ") 기준 종합 " + (ev ? ev.totalScore.toFixed(1) + "점(" + ev.grade + ")" : "") + "으로 평가되었습니다.");
    var actionTxt = exec ? exec.actionPlan : (rule.strategy || "주변 시세와 수급 여건을 고려한 보수적 분양가 검토가 권장됩니다.");

    return (
      "<div style='width:100%;background:#FFFFFF;border:1px solid #CBD5E1;border-radius:3px;padding:18px 22px;display:flex;flex-direction:column;gap:12px;font-family:Noto Sans KR,sans-serif;box-sizing:border-box;'>" +
        "<div style='display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #CBD5E1;padding-bottom:8px;'>" +
          "<div style='font-size:18px;font-weight:800;color:#162235;'>분양성 종합 분석 결과</div>" +
          "<div style='font-size:13px;font-weight:700;color:#475569;'>적용 기준: " + esc(modelLabel) + "</div>" +
        "</div>" +
        "<div style='display:flex;flex-direction:column;gap:10px;'>" +
          "<div style='background:#F8FAFC;border:1px solid #E2E8F0;border-radius:3px;padding:11px 14px;'>" +
            "<div style='font-size:14px;font-weight:800;color:#0F172A;margin-bottom:4px;'>1. 지역 시장 현황</div>" +
            "<div style='font-size:13px;line-height:1.62;color:#334155;word-break:keep-all;'>" + esc(overviewTxt) + "</div>" +
          "</div>" +
          "<div style='background:#F8FAFC;border:1px solid #E2E8F0;border-radius:3px;padding:11px 14px;'>" +
            "<div style='font-size:14px;font-weight:800;color:#0F172A;margin-bottom:4px;'>2. 분양성 종합 판단 및 핵심 근거</div>" +
            "<div style='font-size:13px;line-height:1.62;color:#334155;word-break:keep-all;'>" + esc(judgeTxt) + "</div>" +
          "</div>" +
          "<div style='background:#EFF6FF;border:1px solid #BFDBFE;border-radius:3px;padding:11px 14px;'>" +
            "<div style='font-size:14px;font-weight:800;color:#1E3A8A;margin-bottom:4px;'>3. 분양가 / 상품 / 시기 실행 제안</div>" +
            "<div style='font-size:13px;line-height:1.62;color:#1E293B;word-break:keep-all;'>" + esc(actionTxt) + "</div>" +
          "</div>" +
        "</div>" +
      "</div>"
    );
  }

  // Page 2~N 우측 카드별 분석 결과 박스 HTML
  function buildCardAnalysisHtml(cardEl, ev, aiReport, appRef) {
    var metricKey = cardEl.getAttribute("data-card-metric");
    var titleNode = cardEl.querySelector(".subRegion_name");
    var rawTitle = titleNode ? titleNode.textContent.trim() : "세부 지표";
    var cardTitle = rawTitle.replace(/\s*\([^)]*\)\s*$/, "").trim();
    var aiCard = (aiReport && aiReport.cardAnalyses && metricKey && aiReport.cardAnalyses[metricKey])
      ? aiReport.cardAnalyses[metricKey]
      : null;
    var m = (ev && metricKey && ev.metrics) ? ev.metrics[metricKey] : null;
    var accentColor = (appRef && appRef.brand && appRef.brand.tenantId === "ktestate") ? "#ED1C24" : "#0099DC";

    var headerMeta = m
      ? "<span style='color:#CBD5E1;font-weight:400;margin:0 8px;'>|</span><span style='font-size:15px;font-weight:800;color:" + accentColor + ";'>" + m.score.toFixed(1) + "점 (" + m.grade + ") / 비중 " + (m.enabled ? m.weightPct.toFixed(1) : "0.0") + "%</span>"
      : "<span style='color:#CBD5E1;font-weight:400;margin:0 8px;'>|</span><span style='font-size:14px;font-weight:700;color:" + accentColor + ";'>보조 참조 지표</span>";

    if (aiCard) {
      var ptsHtml = (aiCard.keyPoints || []).map(function (pt) {
        return "<li style='margin-bottom:5px;'>" + esc(pt) + "</li>";
      }).join("");

      return (
        "<div style='width:100%;padding:2px 10px 6px;display:flex;flex-direction:column;gap:11px;background:#F1F5F9;font-family:Noto Sans KR,sans-serif;box-sizing:border-box;'>" +
          "<div style='display:flex;align-items:baseline;flex-wrap:wrap;border-bottom:1px solid #CBD5E1;padding-bottom:8px;'>" +
            "<span style='font-size:19px;font-weight:800;color:#0F172A;'>" + esc(cardTitle) + "</span>" +
            headerMeta +
          "</div>" +
          "<div style='font-size:15px;font-weight:800;color:#162235;line-height:1.45;word-break:keep-all;'>" +
            esc(aiCard.summary) +
          "</div>" +
          "<div style='font-size:13.8px;line-height:1.72;color:#1E293B;word-break:keep-all;'>" +
            esc(aiCard.detailParagraph) +
          "</div>" +
          "<div style='border-top:1px solid #CBD5E1;padding-top:9px;'>" +
            "<div style='font-size:12.5px;font-weight:800;color:#475569;margin-bottom:5px;'>핵심 근거 및 체크포인트</div>" +
            "<ul style='margin:0;padding-left:18px;font-size:13.2px;line-height:1.6;color:#334155;'>" + ptsHtml + "</ul>" +
          "</div>" +
          "<div style='border-top:1px solid #CBD5E1;padding-top:9px;font-size:13.2px;line-height:1.58;color:#0F172A;word-break:keep-all;'>" +
            "<strong style='color:" + accentColor + ";'>제안:</strong> " + esc(aiCard.implication) +
          "</div>" +
        "</div>"
      );
    }

    // 정량 산출 내역 폴백 (배경 흰색 카드 없음)
    var steps = (m && m.breakdown && m.breakdown.steps) ? m.breakdown.steps : [];
    return (
      "<div style='width:100%;padding:2px 10px 6px;display:flex;flex-direction:column;gap:10px;background:#F1F5F9;font-family:Noto Sans KR,sans-serif;box-sizing:border-box;'>" +
        "<div style='display:flex;align-items:baseline;flex-wrap:wrap;border-bottom:1px solid #CBD5E1;padding-bottom:8px;'>" +
          "<span style='font-size:19px;font-weight:800;color:#0F172A;'>" + esc(cardTitle) + "</span>" +
          headerMeta +
        "</div>" +
        "<div style='display:flex;flex-direction:column;gap:8px;'>" +
          steps.map(function (st, i) {
            return "<div style='border-bottom:1px solid #E2E8F0;padding:6px 0;'>" +
              "<div style='font-size:12px;font-weight:700;color:#64748B;'>" + (i + 1) + ". " + esc(st.label) + "</div>" +
              "<div style='font-size:14px;font-weight:700;color:#0F172A;'>" + esc(st.value) + "</div>" +
            "</div>";
          }).join("") +
        "</div>" +
        "<div style='font-size:12px;color:#64748B;'>적용 기준: " + esc(appRef.getActiveModelLabel ? appRef.getActiveModelLabel() : "표준 분양성 모델") + "</div>" +
      "</div>"
    );
  }

  // 스냅샷 마지막 행 빈 칸 채움용: 적용 평가 모델 및 8대 지표 점수 매트릭스 HTML
  function buildSnapshotFillerHtml(ev, appRef, spanCols) {
    if (!ev || !ev.hasBaseData) return "";
    var modelLabel = appRef.getActiveModelLabel ? appRef.getActiveModelLabel() : "표준 분양성 모델";
    var m = ev.metrics;
    var items = [
      { name: "인구 증감", score: m.pop.score, w: m.pop.weightPct, on: m.pop.enabled, sub: (m.pop.rateSelected >= 0 ? "+" : "") + m.pop.rateSelected.toFixed(2) + "%" },
      { name: "매매 흐름", score: m.sales_rate.score, w: m.sales_rate.weightPct, on: m.sales_rate.enabled, sub: (m.sales_rate.ratePeriod >= 0 ? "+" : "") + m.sales_rate.ratePeriod.toFixed(2) + "%" },
      { name: "전세 흐름", score: m.rent_rate.score, w: m.rent_rate.weightPct, on: m.rent_rate.enabled, sub: (m.rent_rate.ratePeriod >= 0 ? "+" : "") + m.rent_rate.ratePeriod.toFixed(2) + "%" },
      { name: "거래량 활성도", score: m.deal.score, w: m.deal.weightPct, on: m.deal.enabled, sub: "평년비 " + m.deal.ratioPct.toFixed(1) + "%" },
      { name: "공급 희소성", score: m.enter_volume.score, w: m.enter_volume.weightPct, on: m.enter_volume.enabled, sub: "적정비 " + m.enter_volume.supplyPct.toFixed(0) + "%" },
      { name: "미분양 안정성", score: m.non_sales.score, w: m.non_sales.weightPct, on: m.non_sales.enabled, sub: Math.round(m.non_sales.current).toLocaleString() + "세대" },
      { name: "PIR / K-HAI", score: m.PIRBP.score, w: m.PIRBP.weightPct, on: m.PIRBP.enabled, sub: "PIR " + m.PIRBP.pirCurrent.toFixed(2) },
      { name: "주택 노후도", score: m.years.score, w: m.years.weightPct, on: m.years.enabled, sub: "평균 " + m.years.rawValue.toFixed(1) + "년" }
    ];
    var barColor = function (s, on) {
      if (!on) return "#CBD5E1";
      if (s >= 75) return "#16A34A";
      if (s >= 55) return "#0284C7";
      if (s >= 40) return "#D97706";
      return "#DC2626";
    };
    var rowsHtml = items.map(function (it) {
      var pct = Math.max(0, Math.min(100, it.score));
      var col = barColor(it.score, it.on);
      return (
        "<div style='display:flex;flex-direction:column;gap:4px;padding:7px 10px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:3px;'>" +
          "<div style='display:flex;justify-content:space-between;align-items:center;font-size:12px;'>" +
            "<span style='font-weight:700;color:#0F172A;'>" + esc(it.name) + " <span style='font-weight:500;color:#64748B;'>(" + (it.on ? it.w.toFixed(1) + "%" : "제외") + ")</span></span>" +
            "<span style='font-weight:800;color:" + col + ";'>" + (it.on ? it.score.toFixed(1) + "점" : "-") + "</span>" +
          "</div>" +
          "<div style='height:6px;background:#E2E8F0;border-radius:2px;overflow:hidden;'>" +
            "<div style='width:" + pct.toFixed(1) + "%;height:100%;background:" + col + ";'></div>" +
          "</div>" +
          "<div style='font-size:11px;color:#475569;text-align:right;'>" + esc(it.sub) + "</div>" +
        "</div>"
      );
    }).join("");

    var regTxt = ev.regPenaltyPct > 0
      ? ("규제 감점 -" + ev.regPenaltyPct.toFixed(0) + "% 적용")
      : ((ev.activeRegs && ev.activeRegs.length > 0) ? ("규제: " + ev.activeRegs.join("/")) : "비규제");
    return (
      "<div style='grid-column:span " + (spanCols || 3) + ";box-sizing:border-box;padding:14px 16px;font-family:\"Noto Sans KR\",sans-serif;color:#0F172A;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:3px;display:flex;flex-direction:column;justify-content:space-between;'>" +
        "<div style='display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #CBD5E1;padding-bottom:8px;'>" +
          "<div style='font-size:14px;font-weight:800;color:#162235;'>8대 지표 정량 점수 및 적용 가중치 요약</div>" +
          "<div style='font-size:12px;font-weight:700;color:#475569;'>" + esc(modelLabel) + "  |  " + esc(regTxt) + "  |  최종 " + ev.totalScore.toFixed(1) + "점 (" + esc(ev.grade) + ")</div>" +
        "</div>" +
        "<div style='display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px;flex:1;align-content:center;'>" +
          rowsHtml +
        "</div>" +
      "</div>"
    );
  }

  // A4 가로 1페이지(2100×1485px) 고속 스냅샷 저장: 단 2회 캡처(#map_area + #dataList 4열 리레이아웃)로 속도 6배 개선
  function exportSnapshot(appRef) {
    if (typeof html2canvas === "undefined") {
      alert("html2canvas 라이브러리가 로드되지 않았습니다.");
      return;
    }
    if (root.B2BTelemetry) {
      var snapLink = (appRef && (appRef.selectedSubRegion || appRef.selectedRegion)) || "Korea";
      root.B2BTelemetry.logEvent("snapshot_export", { regionLink: snapLink, regionName: snapLink, detail: "스냅샷 PNG 저장" });
    }
    var userEmail = (root.B2BAuth && root.B2BAuth.currentUser) ? root.B2BAuth.currentUser.email : "";
    var regionLabel = appRef.getCurrentRegionTitle();
    var modelLabel = appRef.getActiveModelLabel ? appRef.getActiveModelLabel() : "표준 분양성 모델";
    var ev = appRef.getCurrentEvaluated();

    showExportProgress("A4 가로 1페이지 스냅샷을 빠르게 생성 중입니다...");

    var mapEl = document.getElementById("map_area");
    var dataListEl = document.getElementById("dataList");
    var cardCount = document.querySelectorAll("#subRegion_line3 > .subRegion_info").length;
    var remCount = cardCount > 0 ? (cardCount % 4) : 0;
    var remCols = remCount > 0 ? (4 - remCount) : 0;
    var fillerHtml = (remCols >= 2 && ev && ev.hasBaseData) ? buildSnapshotFillerHtml(ev, appRef, remCols) : "";

    var trimCanvasBottom = function (srcCanvas, bgRgb) {
      if (!srcCanvas || !srcCanvas.width || !srcCanvas.height) return srcCanvas;
      try {
        var w = srcCanvas.width;
        var h = srcCanvas.height;
        var sctx = srcCanvas.getContext("2d");
        var data = sctx.getImageData(0, 0, w, h).data;
        var lastY = h - 1;
        var found = false;
        for (var y = h - 1; y >= 0; y--) {
          var rowOff = y * w * 4;
          for (var x = 0; x < w; x += 6) {
            var idx = rowOff + x * 4;
            if (Math.abs(data[idx] - bgRgb[0]) > 5 || Math.abs(data[idx + 1] - bgRgb[1]) > 5 || Math.abs(data[idx + 2] - bgRgb[2]) > 5) {
              lastY = y;
              found = true;
              break;
            }
          }
          if (found) break;
        }
        var cropH = Math.min(h, Math.max(200, lastY + 8));
        if (cropH >= h - 4) return srcCanvas;
        var out = document.createElement("canvas");
        out.width = w;
        out.height = cropH;
        out.getContext("2d").drawImage(srcCanvas, 0, 0, w, cropH, 0, 0, w, cropH);
        return out;
      } catch (e) {
        return srcCanvas;
      }
    };

    var captureRightFast = function () {
      if (!dataListEl) return Promise.resolve(null);
      return html2canvas(dataListEl, {
        scale: 1.2,
        width: 1640,
        height: 2150,
        windowWidth: 2200,
        windowHeight: 2800,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#F1F5F9",
        logging: false,
        scrollX: 0,
        scrollY: 0,
        onclone: function (clonedDoc) {
          if (clonedDoc && clonedDoc.body) clonedDoc.body.classList.add("b2b-exporting");
          var shell = clonedDoc.getElementById("b2bMainShell");
          if (shell) { shell.style.height = "auto"; shell.style.overflow = "visible"; }
          var ws = clonedDoc.querySelector(".b2b-workspace");
          if (ws) { ws.style.height = "auto"; ws.style.overflow = "visible"; }
          var cb = clonedDoc.getElementById("contentBox");
          if (cb) { cb.style.height = "auto"; cb.style.overflow = "visible"; }

          var dl = clonedDoc.getElementById("dataList");
          if (dl) {
            dl.style.setProperty("width", "1640px", "important");
            dl.style.setProperty("max-width", "1640px", "important");
            dl.style.setProperty("height", "auto", "important");
            dl.style.setProperty("max-height", "none", "important");
            dl.style.setProperty("overflow", "visible", "important");
            dl.style.setProperty("padding", "0", "important");
            dl.style.setProperty("background", "#F1F5F9", "important");
          }
          var tw = clonedDoc.querySelector("#dataList .b2b-table-wrap");
          if (tw) {
            tw.scrollTop = 0;
            tw.scrollLeft = 0;
            tw.style.setProperty("display", "block", "important");
            tw.style.setProperty("width", "100%", "important");
            tw.style.setProperty("height", "auto", "important");
            tw.style.setProperty("max-height", "none", "important");
            tw.style.setProperty("overflow", "visible", "important");
            tw.style.setProperty("flex", "none", "important");
            var twTbl = tw.querySelector("table");
            if (twTbl) {
              twTbl.style.setProperty("width", "100%", "important");
              twTbl.style.setProperty("height", "auto", "important");
            }
          }
          var mCards = clonedDoc.querySelector("#dataList .b2b-mobile-card-list");
          if (mCards) mCards.style.setProperty("display", "none", "important");
          var mSort = clonedDoc.querySelector("#dataList .b2b-mobile-sort-bar");
          if (mSort) mSort.style.setProperty("display", "none", "important");
          var sc = clonedDoc.getElementById("b2bDetailScrollArea");
          if (sc) {
            sc.scrollTop = 0;
            sc.style.height = "auto";
            sc.style.maxHeight = "none";
            sc.style.overflow = "visible";
            sc.style.padding = "0";
          }
          var pBar = clonedDoc.getElementById("bizPeriodBar");
          if (pBar) pBar.style.display = "none";

          var l3 = clonedDoc.getElementById("subRegion_line3");
          if (l3) {
            l3.style.display = "grid";
            l3.style.gridTemplateColumns = "repeat(4, minmax(0, 1fr))";
            l3.style.gap = "10px";
            l3.style.width = "100%";
            var wideCards = l3.querySelectorAll(".subRegion_info2");
            for (var i = 0; i < wideCards.length; i++) {
              wideCards[i].style.gridColumn = "span 1";
            }
            var allCards = l3.querySelectorAll(".subRegion_info");
            for (var c = 0; c < allCards.length; c++) {
              allCards[c].style.overflow = "hidden";
              allCards[c].style.minWidth = "0";
            }
            var graphs = l3.querySelectorAll(".graph");
            for (var g = 0; g < graphs.length; g++) {
              graphs[g].style.width = "100%";
              graphs[g].style.maxWidth = "100%";
              graphs[g].style.overflow = "hidden";
            }
            var canvases = l3.querySelectorAll("canvas");
            for (var k = 0; k < canvases.length; k++) {
              canvases[k].style.width = "100%";
              canvases[k].style.maxWidth = "100%";
              canvases[k].style.height = "100%";
              canvases[k].style.display = "block";
            }
            if (fillerHtml) {
              var wrap = clonedDoc.createElement("div");
              wrap.innerHTML = fillerHtml;
              if (wrap.firstChild) l3.appendChild(wrap.firstChild);
            }
          }
        },
        ignoreElements: function (node) {
          return node.id === "rrB2bWatermarkLayer" || node.id === "rrB2bPrivacyCurtain" || node.id === "b2bExportOverlay" || node.id === "bizPeriodBar" || node.getAttribute("data-html2canvas-ignore") === "true";
        }
      }).then(function (c) {
        return trimCanvasBottom(c, [241, 245, 249]);
      });
    };

    var captureMapFast = function () {
      if (!mapEl) return Promise.resolve(null);
      return html2canvas(mapEl, {
        scale: 1.25,
        width: 510,
        height: 1120,
        windowWidth: 2200,
        windowHeight: 1600,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#FFFFFF",
        logging: false,
        scrollX: 0,
        scrollY: 0,
        onclone: function (clonedDoc) {
          if (clonedDoc && clonedDoc.body) clonedDoc.body.classList.add("b2b-exporting");
          var m = clonedDoc.getElementById("map_area");
          if (m) {
            m.classList.remove("m-collapsed");
            m.style.setProperty("width", "510px", "important");
            m.style.setProperty("max-width", "510px", "important");
            m.style.setProperty("height", "1120px", "important");
            m.style.setProperty("min-height", "1120px", "important");
            m.style.setProperty("border", "none", "important");
            m.style.setProperty("box-shadow", "none", "important");
            m.style.setProperty("padding", "12px", "important");
            m.style.setProperty("display", "flex", "important");
            m.style.setProperty("flex-direction", "column", "important");
            m.style.setProperty("justify-content", "space-between", "important");
          }
          var stage = clonedDoc.querySelector(".biz-map-stage");
          if (stage) {
            stage.style.setProperty("flex", "1 1 auto", "important");
            stage.style.setProperty("width", "100%", "important");
            stage.style.setProperty("display", "flex", "important");
            stage.style.setProperty("align-items", "center", "important");
            stage.style.setProperty("justify-content", "center", "important");
            stage.style.setProperty("min-height", "960px", "important");
            stage.style.setProperty("height", "960px", "important");
          }
          var svgBox = clonedDoc.getElementById("svg_map");
          if (svgBox) {
            svgBox.style.setProperty("width", "100%", "important");
            svgBox.style.setProperty("height", "960px", "important");
            svgBox.style.setProperty("min-height", "960px", "important");
          }
          var svgEl = clonedDoc.querySelector("#svg_map svg");
          if (svgEl) {
            svgEl.setAttribute("width", "486");
            svgEl.setAttribute("height", "960");
            svgEl.setAttribute("preserveAspectRatio", "xMidYMid meet");
            svgEl.style.setProperty("width", "100%", "important");
            svgEl.style.setProperty("height", "100%", "important");
            svgEl.style.setProperty("max-width", "100%", "important");
            svgEl.style.setProperty("max-height", "960px", "important");
          }
        },
        ignoreElements: function (node) {
          return node.id === "rrB2bWatermarkLayer" || node.id === "rrB2bPrivacyCurtain" || node.id === "b2bExportOverlay" || node.getAttribute("data-html2canvas-ignore") === "true";
        }
      });
    };

    Promise.all([
      captureMapFast(),
      captureRightFast()
    ]).then(function (results) {
      var mapCanvas = results[0];
      var rightCanvas = results[1];

      var a4 = document.createElement("canvas");
      a4.width = A4_W;
      a4.height = A4_H;
      var ctx = a4.getContext("2d");
      ctx.fillStyle = "#F1F5F9";
      ctx.fillRect(0, 0, A4_W, A4_H);

      drawA4Header(ctx, regionLabel.replace(/_/g, " ") + " 분양성 검토 스냅샷", modelLabel + "  |  " + root.B2BConfig.DATA_BASE_LABEL);

      var pad = 14;
      var gapMid = 14;
      var bodyY = 66 + pad;
      var bodyH = A4_H - 66 - 44 - pad * 2;
      var maxRightW = A4_W - pad * 2 - 430 - gapMid;

      var drawH = bodyH;
      var startY = bodyY;
      var actualMapW = 490;

      if (rightCanvas && rightCanvas.width && rightCanvas.height) {
        var r = Math.min(maxRightW / rightCanvas.width, bodyH / rightCanvas.height);
        var dw = Math.round(rightCanvas.width * r);
        var dh = Math.round(rightCanvas.height * r);
        drawH = Math.max(400, dh);
        startY = bodyY + Math.max(0, Math.round((bodyH - drawH) / 2));
        var rightDrawX = A4_W - pad - dw;
        actualMapW = Math.max(410, rightDrawX - pad - gapMid);
        ctx.drawImage(rightCanvas, rightDrawX, startY, dw, dh);
      }

      if (mapCanvas) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(pad, startY, actualMapW, drawH);
        drawContain(ctx, mapCanvas, pad, startY, actualMapW, drawH);
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 1;
        ctx.strokeRect(pad, startY, actualMapW, drawH);
      }

      burnWatermarkToCanvas(a4, userEmail, regionLabel.replace(/_/g, " ") + " / A4 스냅샷");

      var snapFileName = buildExportFileName(appRef, "png");
      saveImageWithBridge(a4.toDataURL("image/png"), snapFileName);
      hideExportProgress();
      if (root.B2BProtect) root.B2BProtect.showToast("A4 가로 1페이지 스냅샷(PNG)이 저장되었습니다.");
    }).catch(function (err) {
      hideExportProgress();
      alert("스냅샷 생성 중 오류가 발생했습니다: " + (err && err.message ? err.message : err));
    });
  }

  // OG 이미지(1200×630) 고속 생성 + 리얼랭커스 공유 모달 연동 (anitooni@gmail.com 전용)
  function drawRoundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function svgToImage(svgEl) {
    return new Promise(function (resolve) {
      if (!svgEl) return resolve(null);
      try {
        var clone = svgEl.cloneNode(true);
        var box = svgEl.getBoundingClientRect();
        var w = Math.max(200, Math.round(box.width || 400));
        var h = Math.max(200, Math.round(box.height || 400));
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        if (!clone.getAttribute("viewBox")) clone.setAttribute("viewBox", "0 0 " + w + " " + h);
        var xml = new XMLSerializer().serializeToString(clone);
        var blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var img = new Image();
        img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
        img.src = url;
      } catch (e) {
        resolve(null);
      }
    });
  }

  function buildOgCardBlob(ev, appRef) {
    var W = 1200;
    var H = 630;
    var FONT = "'Noto Sans KR', -apple-system, BlinkMacSystemFont, sans-serif";
    var isKt = appRef && appRef.brand && appRef.brand.tenantId === "ktestate";
    var accent = isKt ? "#ED1C24" : "#0099DC";
    var brandName = isKt ? "KT estate 분양성 검토" : "두산건설 분양성 검토";
    var regionTitle = appRef.getCurrentRegionTitle().replace(/_/g, " ");
    var modelLabel = appRef.getActiveModelLabel ? appRef.getActiveModelLabel() : "표준 분양성 모델";
    var svgEl = document.querySelector("#svg_map svg");

    return svgToImage(svgEl).then(function (svgImg) {
      var canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      var ctx = canvas.getContext("2d");

      // 배경
      ctx.fillStyle = "#F1F5F9";
      ctx.fillRect(0, 0, W, H);

      // 상단 헤더 바
      ctx.fillStyle = "#162235";
      ctx.fillRect(0, 0, W, 72);
      ctx.fillStyle = accent;
      ctx.fillRect(0, 68, W, 4);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 24px " + FONT;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillText(brandName, 40, 36);

      ctx.fillStyle = "#CBD5E1";
      ctx.font = "600 16px " + FONT;
      ctx.textAlign = "right";
      ctx.fillText(modelLabel + "  |  " + root.B2BConfig.DATA_BASE_LABEL, W - 40, 36);

      // 좌측 지도 카드
      var mapX = 40, mapY = 98, mapW = 430, mapH = 472;
      drawRoundRectPath(ctx, mapX, mapY, mapW, mapH, 6);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "#CBD5E1";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (svgImg) {
        var r = Math.min((mapW - 36) / svgImg.width, (mapH - 36) / svgImg.height);
        var dw = Math.round(svgImg.width * r);
        var dh = Math.round(svgImg.height * r);
        ctx.drawImage(svgImg, mapX + Math.round((mapW - dw) / 2), mapY + Math.round((mapH - dh) / 2), dw, dh);
      }

      // 우측 요약 영역
      var rx = 498, rw = W - rx - 40;
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#0F172A";
      ctx.font = "800 38px " + FONT;
      ctx.fillText(regionTitle, rx, 140);

      // 종합 점수 다크 카드
      drawRoundRectPath(ctx, rx, 162, rw, 134, 6);
      ctx.fillStyle = "#162235";
      ctx.fill();

      var scoreStr = (ev && ev.hasBaseData) ? ev.totalScore.toFixed(1) + "점" : "전국 현황";
      var gradeStr = (ev && ev.hasBaseData) ? ev.grade : "종합 비교";
      var regStr = (ev && ev.regPenaltyPct > 0)
        ? ("규제 감점 -" + ev.regPenaltyPct.toFixed(0) + "%")
        : ((ev && ev.activeRegs && ev.activeRegs.length > 0) ? ("규제: " + ev.activeRegs.join("/")) : "비규제 지역");

      ctx.fillStyle = "#94A3B8";
      ctx.font = "700 16px " + FONT;
      ctx.fillText("분양성 종합 평가", rx + 26, 198);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 46px " + FONT;
      ctx.fillText(scoreStr, rx + 26, 260);

      var sw = ctx.measureText(scoreStr).width;
      drawRoundRectPath(ctx, rx + 42 + sw, 222, 132, 42, 4);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 22px " + FONT;
      ctx.textAlign = "center";
      ctx.fillText(gradeStr, rx + 42 + sw + 66, 250);

      ctx.textAlign = "right";
      ctx.fillStyle = "#CBD5E1";
      ctx.font = "600 16px " + FONT;
      ctx.fillText(regStr, rx + rw - 24, 252);
      ctx.textAlign = "left";

      // 4대 핵심 지표 2×2 그리드
      var m = (ev && ev.hasBaseData) ? ev.metrics : null;
      var kpis = m ? [
        { label: "공급물량", val: m.enter_volume.statusTxt, sub: "적정 대비 " + m.enter_volume.supplyPct.toFixed(0) + "% (" + m.enter_volume.score.toFixed(0) + "점)" },
        { label: "미분양 현황", val: Math.round(m.non_sales.current).toLocaleString() + "세대", sub: m.non_sales.warning + " (" + m.non_sales.score.toFixed(0) + "점)" },
        { label: "매매 / 전세 흐름", val: m.sales_rate.flow + " / " + m.rent_rate.flow, sub: "매매 " + m.sales_rate.score.toFixed(0) + "점 / 전세 " + m.rent_rate.score.toFixed(0) + "점" },
        { label: "PIR / K-HAI", val: "PIR " + m.PIRBP.pirCurrent.toFixed(2) + " / " + m.PIRBP.bpCurrent.toFixed(1), sub: m.PIRBP.grade + " (" + m.PIRBP.score.toFixed(0) + "점)" }
      ] : [
        { label: "평가 대상", val: "전국 211개 시군구", sub: "실시간 정량 스코어링" },
        { label: "적용 모델", val: modelLabel, sub: "8대 지표 가중치 반영" },
        { label: "기준 데이터", val: root.B2BConfig.DATA_BASE_LABEL, sub: "실거래 및 수급 최신화" },
        { label: "분양성 리포트", val: "PDF / 스냅샷 지원", sub: "상세 설정 맞춤형 분석" }
      ];

      var cw = (rw - 14) / 2;
      var ch = 122;
      for (var i = 0; i < 4; i++) {
        var col = i % 2;
        var row = Math.floor(i / 2);
        var cx = rx + col * (cw + 14);
        var cy = 314 + row * (ch + 14);

        drawRoundRectPath(ctx, cx, cy, cw, ch, 6);
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
        ctx.strokeStyle = "#CBD5E1";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = accent;
        ctx.fillRect(cx, cy + 16, 4, 22);

        ctx.fillStyle = "#475569";
        ctx.font = "700 16px " + FONT;
        ctx.fillText(kpis[i].label, cx + 16, cy + 33);

        ctx.fillStyle = "#0F172A";
        ctx.font = "800 24px " + FONT;
        ctx.fillText(kpis[i].val, cx + 16, cy + 74);

        ctx.fillStyle = "#64748B";
        ctx.font = "600 14px " + FONT;
        ctx.fillText(kpis[i].sub, cx + 16, cy + 104);
      }

      // 하단 푸터
      ctx.fillStyle = "#64748B";
      ctx.font = "600 14px " + FONT;
      ctx.fillText("POWERED BY REALRANKUS  |  분양성 검토 시스템", 40, H - 22);

      return new Promise(function (resolve) {
        canvas.toBlob(function (b) { resolve(b || null); }, "image/jpeg", 0.90);
      });
    });
  }

  var isSharingNow = false;
  function shareCurrentView(appRef) {
    if (isSharingNow) return;
    if (!root.RRShareHub) {
      alert("공유 모듈(RRShareHub)이 로드되지 않았습니다.");
      return;
    }
    if (root.B2BTelemetry) {
      var shLink = (appRef && (appRef.selectedSubRegion || appRef.selectedRegion)) || "Korea";
      root.B2BTelemetry.logEvent("share_link", { regionLink: shLink, regionName: shLink, detail: "공유 링크 생성" });
    }
    isSharingNow = true;
    var ev = appRef.getCurrentEvaluated();
    var regionTitle = appRef.getCurrentRegionTitle().replace(/_/g, " ");
    var modelLabel = appRef.getActiveModelLabel ? appRef.getActiveModelLabel() : "표준 분양성 모델";
    var isKt = appRef && appRef.brand && appRef.brand.tenantId === "ktestate";
    var shareType = isKt ? "ktestate" : "doosan";
    var basePath = isKt ? "/ktestate/" : "/doosanenc.marketing/";
    var regionParam = (ev && ev.link) ? ev.link : (appRef.selectedSubRegion || "1000000000_Korea");
    var fallbackUrl = "https://www.realrankus.com" + basePath + "?region=" + encodeURIComponent(regionParam);

    var title = regionTitle + " 분양성 검토 리포트";
    var desc = (ev && ev.hasBaseData)
      ? (regionTitle + " 종합 " + ev.totalScore.toFixed(1) + "점(" + ev.grade + ") | " + modelLabel + " 기준 공급/미분양/매매/PIR 분석 결과")
      : (regionTitle + " 전국 시군구 8대 지표 기반 분양성 종합 검토 리포트");

    showExportProgress("OG 썸네일 이미지와 공유 링크를 생성 중입니다...");

    buildOgCardBlob(ev, appRef).then(function (blob) {
      return root.RRShareHub.upload({
        type: shareType,
        title: title,
        description: desc,
        payload: { region: regionParam },
        imageBlob: blob,
        fallbackUrl: fallbackUrl
      });
    }).then(function (uploaded) {
      hideExportProgress();
      return root.RRShareHub.openSheet({
        title: title,
        text: desc,
        url: uploaded.shareUrl,
        imageUrl: uploaded.imageUrl,
        headerTitle: "분양성 검토 공유"
      });
    }).catch(function (err) {
      hideExportProgress();
      alert("공유 링크 생성 중 오류가 발생했습니다: " + (err && err.message ? err.message : err));
    }).finally(function () {
      isSharingNow = false;
    });
  }

  // A4 가로 PDF 리포트 저장: 라이브 화면 변경 없이 onclone으로 캡처 + AI 종합/카드별 심층 분석 포함
  function exportPDF(appRef) {
    if (typeof jspdf === "undefined" || !jspdf.jsPDF || typeof html2canvas === "undefined") {
      alert("PDF 라이브러리가 로드되지 않았습니다. 잠시 후 다시 시도해 주세요.");
      return;
    }
    if (root.B2BTelemetry) {
      var pdfLink = (appRef && (appRef.selectedSubRegion || appRef.selectedRegion)) || "Korea";
      root.B2BTelemetry.logEvent("pdf_export", { regionLink: pdfLink, regionName: pdfLink, detail: "PDF 리포트 저장" });
    }
    var userEmail = (root.B2BAuth && root.B2BAuth.currentUser) ? root.B2BAuth.currentUser.email : "";
    var regionLabel = appRef.getCurrentRegionTitle();
    var modelLabel = appRef.getActiveModelLabel ? appRef.getActiveModelLabel() : "표준 분양성 모델";
    var ev = appRef.getCurrentEvaluated();

    showExportProgress("종합 의견 및 지표별 분석 결과를 작성 중입니다...", 6);
    trickleExportProgress(42, "종합 의견 및 지표별 분석 결과를 작성 중입니다...");

    var ensureTopAI = (appRef && typeof appRef.ensureAISummaryForExport === "function")
      ? appRef.ensureAISummaryForExport()
      : Promise.resolve(null);
    var fetchDeepReport = (ev && !appRef.screenerMode && appRef.selectedRegion !== "Korea")
      ? fetchPdfAiReport(ev, appRef)
      : Promise.resolve(null);

    Promise.all([ensureTopAI, fetchDeepReport]).then(function (aiRes) {
      var aiReport = aiRes[1];
      clearInterval(exportProgressTimer);
      updateExportProgress("지표 카드 및 그래프를 캡처 중입니다...", 45);
      return new Promise(function (resolve) { setTimeout(function () { resolve(aiReport); }, 60); });
    }).then(function (aiReport) {
      var mapEl = document.getElementById("map_area");
      var summaryEl = document.getElementById("b2bAiSummarySlot");
      var line2El = document.getElementById("subRegion_line2");
      var tableWrapEl = document.querySelector("#contentBox .b2b-table-wrap");
      var cardEls = Array.prototype.slice.call(document.querySelectorAll("#subRegion_line3 > .subRegion_info"));

      var totalSteps = 5 + cardEls.length;
      var doneSteps = 0;
      var trackStep = function (promise, label) {
        return promise.then(function (val) {
          doneSteps++;
          var pct = 45 + Math.round((doneSteps / totalSteps) * 43);
          updateExportProgress(label + " (" + doneSteps + "/" + totalSteps + ")", pct);
          return val;
        });
      };

      var p1Tasks = [
        trackStep(captureElement(mapEl, 1.5), "지도 영역 캡처 완료"),
        trackStep(summaryEl ? captureElement(summaryEl, 1.5) : Promise.resolve(null), "종합 평가 캡처 완료"),
        trackStep(line2El ? captureElement(line2El, 1.5) : Promise.resolve(null), "평단가/노후/규제 캡처 완료"),
        trackStep(summaryEl ? renderHtmlBoxToCanvas(buildExecutiveDetailHtml(ev, aiReport, appRef), 980, 480) : Promise.resolve(null), "종합 분석 결과 렌더링 완료"),
        trackStep((!summaryEl && tableWrapEl) ? captureTableFull(tableWrapEl, 1.4) : Promise.resolve(null), "요약 테이블 캡처 완료")
      ];

      var cardPairs = cardEls.map(function (cEl, idx) {
        var cPromise = Promise.all([
          captureElement(cEl, 1.5),
          renderHtmlBoxToCanvas(buildCardAnalysisHtml(cEl, ev, aiReport, appRef), 840, 360, "#F1F5F9")
        ]);
        return trackStep(cPromise, "세부 지표 카드 렌더링 중 (" + (idx + 1) + "/" + cardEls.length + ")");
      });

      return Promise.all([Promise.all(p1Tasks), Promise.all(cardPairs)]);
    }).then(function (results) {
      updateExportProgress("A4 PDF 페이지를 합성하고 있습니다...", 92);
      var p1 = results[0];
      var capturedCards = results[1];

      var jsPDF = jspdf.jsPDF;
      var pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      var pdfW = pdf.internal.pageSize.getWidth();
      var pdfH = pdf.internal.pageSize.getHeight();
      var totalPages = 1 + Math.ceil(capturedCards.length / 2);

      // --- Page 1: 좌측 지도 카드(세로 높이 = 우측 총합 높이, 세로 중앙정렬) / 우측 3단 밀착 (전국 화면은 스냅샷과 동일한 좌우 밸런스) ---
      var c1 = document.createElement("canvas");
      c1.width = A4_W;
      c1.height = A4_H;
      var ctx1 = c1.getContext("2d");
      ctx1.fillStyle = "#F1F5F9";
      ctx1.fillRect(0, 0, A4_W, A4_H);
      drawA4Header(ctx1, regionLabel.replace(/_/g, " ") + " 분양성 종합평가", modelLabel + "  |  " + root.B2BConfig.DATA_BASE_LABEL);

      var bodyY = 80;
      var bodyH = A4_H - 66 - 44 - 28;
      var mapX = 24;
      var mapW = 510;
      var rightX = mapX + mapW + 18;
      var rightW = A4_W - rightX - 24;
      var rightTotalH = bodyH;
      var startY = bodyY;

      if (p1[1]) {
        var gap1 = 14;
        var calcFit = function (img, w, maxH) {
          if (!img || !img.width || !img.height) return { dw: 0, dh: 0 };
          var r = Math.min(w / img.width, maxH / img.height);
          return { dw: Math.round(img.width * r), dh: Math.round(img.height * r) };
        };
        var f1 = calcFit(p1[1], rightW, 330);
        var f2 = p1[2] ? calcFit(p1[2], rightW, 180) : { dw: 0, dh: 0 };
        var usedH = f1.dh + (f2.dh ? gap1 + f2.dh : 0);
        var remH = Math.max(240, bodyH - usedH - gap1);
        var f3 = p1[3] ? calcFit(p1[3], rightW, remH) : { dw: 0, dh: 0 };

        rightTotalH = Math.max(400, usedH + (f3.dh ? gap1 + f3.dh : 0));
        startY = bodyY + Math.max(0, Math.round((bodyH - rightTotalH) / 2));

        var curY = startY;
        ctx1.drawImage(p1[1], rightX + Math.round((rightW - f1.dw) / 2), curY, f1.dw, f1.dh);
        curY += f1.dh;
        if (p1[2] && f2.dh) {
          curY += gap1;
          ctx1.drawImage(p1[2], rightX + Math.round((rightW - f2.dw) / 2), curY, f2.dw, f2.dh);
          curY += f2.dh;
        }
        if (p1[3] && f3.dh) {
          curY += gap1;
          ctx1.drawImage(p1[3], rightX + Math.round((rightW - f3.dw) / 2), curY, f3.dw, f3.dh);
        }
      } else if (p1[4]) {
        // 전국 화면: 스냅샷과 동일한 좌우 밀착 + 상하 동일 높이 밸런스
        var padK = 14;
        var gapK = 14;
        var maxRightWK = A4_W - padK * 2 - 430 - gapK;
        var rt = Math.min(maxRightWK / p1[4].width, bodyH / p1[4].height);
        var dwK = Math.round(p1[4].width * rt);
        var dhK = Math.round(p1[4].height * rt);
        rightTotalH = Math.max(420, dhK);
        startY = bodyY + Math.max(0, Math.round((bodyH - rightTotalH) / 2));
        var rightDrawXK = A4_W - padK - dwK;
        mapX = padK;
        mapW = Math.max(410, rightDrawXK - padK - gapK);

        ctx1.fillStyle = "#FFFFFF";
        ctx1.fillRect(rightDrawXK, startY, dwK, rightTotalH);
        ctx1.drawImage(p1[4], rightDrawXK, startY, dwK, dhK);
        ctx1.strokeStyle = "#CBD5E1";
        ctx1.lineWidth = 1;
        ctx1.strokeRect(rightDrawXK, startY, dwK, rightTotalH);
      }

      // 좌측 지도 카드: 전체 블록(startY ~ startY+rightTotalH)과 상하 정렬 + 세로 중앙정렬
      if (p1[0]) {
        ctx1.fillStyle = "#FFFFFF";
        ctx1.fillRect(mapX, startY, mapW, rightTotalH);
        drawContain(ctx1, p1[0], mapX, startY, mapW, rightTotalH);
        ctx1.strokeStyle = "#CBD5E1";
        ctx1.lineWidth = 1;
        ctx1.strokeRect(mapX, startY, mapW, rightTotalH);
      }

      burnWatermarkToCanvas(c1, userEmail, regionLabel.replace(/_/g, " ") + " 종합평가 (1/" + totalPages + "p)");
      pdf.addImage(c1.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, pdfW, pdfH);

      // --- Page 2~N: 1장당 2개 카드 (좌측 카드 5% 축소 / 우측 분석결과 상단 정렬) ---
      for (var i = 0; i < capturedCards.length; i += 2) {
        pdf.addPage();
        var pageNum = 2 + Math.floor(i / 2);
        var cp = document.createElement("canvas");
        cp.width = A4_W;
        cp.height = A4_H;
        var ctx = cp.getContext("2d");
        ctx.fillStyle = "#F1F5F9";
        ctx.fillRect(0, 0, A4_W, A4_H);
        drawA4Header(ctx, regionLabel.replace(/_/g, " ") + " 세부 지표별 분석 결과 (" + pageNum + "/" + totalPages + ")", modelLabel + "  |  " + root.B2BConfig.DATA_BASE_LABEL);

        var rowH = 640;
        var gapY = 26;
        var leftW = Math.round(760 * 0.95);
        var cardMaxH = Math.round(rowH * 0.95);
        var rightColX = 24 + leftW + 28;
        var rightColW = A4_W - rightColX - 24;

        for (var slot = 0; slot < 2; slot++) {
          var pair = capturedCards[i + slot];
          if (!pair) break;
          var ry = 84 + slot * (rowH + gapY);

          // 좌측: 카드 이미지 5% 축소, 상단 정렬
          drawTopLeft(ctx, pair[0], 24, ry, leftW, cardMaxH);
          // 우측: 배경 흰색 카드 없이 페이지 배경 위에 분석결과 상단 정렬
          drawTopLeft(ctx, pair[1], rightColX, ry, rightColW, rowH);

          // 1번과 2번 카드 사이 가는 1px 가로 구분선
          if (slot === 0 && capturedCards[i + 1]) {
            var sepY = ry + rowH + Math.round(gapY / 2);
            ctx.strokeStyle = "#CBD5E1";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(24, sepY);
            ctx.lineTo(A4_W - 24, sepY);
            ctx.stroke();
          }
        }

        burnWatermarkToCanvas(cp, userEmail, regionLabel.replace(/_/g, " ") + " 세부 분석 (" + pageNum + "/" + totalPages + "p)");
        pdf.addImage(cp.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, pdfW, pdfH);
      }

      updateExportProgress("PDF 파일 저장 완료", 100);
      savePdfWithBridge(pdf, buildExportFileName(appRef, "pdf"));
      setTimeout(function () {
        hideExportProgress();
        if (root.B2BProtect) root.B2BProtect.showToast("A4 PDF 리포트(" + totalPages + "페이지)가 저장되었습니다.");
      }, 220);
    }).catch(function (err) {
      document.body.classList.remove("b2b-exporting");
      hideExportProgress();
      alert("PDF 생성 중 오류가 발생했습니다: " + (err && err.message ? err.message : err));
    });
  }

  root.B2BExport = {
    exportSnapshot: exportSnapshot,
    exportPDF: exportPDF,
    shareCurrentView: shareCurrentView
  };
})(window);
