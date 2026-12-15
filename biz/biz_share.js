/*
 * [RealRankus BIZ 공유 모듈 (2026-12-15)]
 * - 1200x630 화이트 톤 OG 카드:
 *   · 좌측 대형 SVG 지도 (getBBox 타이트 크롭 + 선택 지역 포커스 강조 + 서울 한강 수로 색상 보존)
 *   · 우측 실제 서비스 상태 용어('매우좋음'·'좋음'·'보통'·'나쁨'·'매우나쁨') 기반 종합·4대 지표 표시
 * - 공용 공유 허브(RRShareHub) 연동: 단축 URL(/b/{id}) + 30일 자동삭제 R2 OG 이미지 + OS 공유창/OG 미리보기 모달
 */
(function (global) {
  "use strict";

  var FONT_STACK = "'Noto Sans KR', 'Pretendard Variable', 'Spoqa Han Sans Neo', 'Malgun Gothic', sans-serif";

  function getBizRegionLabel() {
    var sidoEl = document.getElementById("sido");
    var gunguEl = document.getElementById("gungu");
    var sidoTxt = (sidoEl && sidoEl.selectedOptions && sidoEl.selectedOptions[0]) ? sidoEl.selectedOptions[0].text.trim() : "";
    var gunguTxt = (gunguEl && gunguEl.selectedOptions && gunguEl.selectedOptions[0]) ? gunguEl.selectedOptions[0].text.trim() : "";
    if (!sidoTxt || sidoTxt === "전국") return "전국";
    if (!gunguTxt || gunguTxt === sidoTxt || gunguTxt === "전체") return sidoTxt;
    return (sidoTxt + " " + gunguTxt).replace(/\s+/g, " ").trim();
  }

  function getCurrentBizPayload() {
    var sidoEl = document.getElementById("sido");
    var gunguEl = document.getElementById("gungu");
    var reg = (sidoEl && sidoEl.value) ? String(sidoEl.value) : (typeof global.selectedRegion === "string" ? global.selectedRegion : "Korea");
    var sub = (gunguEl && gunguEl.value) ? String(gunguEl.value) : (typeof global.selectedSubRegion === "string" ? global.selectedSubRegion : reg);
    var palette = "basic";
    try {
      var activePal = document.querySelector(".biz-palette-btn.active");
      if (activePal && activePal.getAttribute("data-palette")) {
        palette = activePal.getAttribute("data-palette");
      } else if (global.localStorage) {
        palette = global.localStorage.getItem("bizMapPalette") || "basic";
      }
    } catch (_) {}
    return { reg: reg, sub: sub, palette: palette };
  }

  function findCurrentBizRecord(subVal, regVal) {
    try {
      var list = null;
      if (typeof global.aptData !== "undefined" && global.aptData) {
        list = Array.isArray(global.aptData.data) ? global.aptData.data : (Array.isArray(global.aptData) ? global.aptData : null);
      }
      if (!list && typeof global.listData !== "undefined" && Array.isArray(global.listData)) {
        list = global.listData;
      }
      if (!list || !list.length) return null;

      var targetSub = String(subVal || "").trim();
      var targetReg = String(regVal || "").trim();

      if (targetSub) {
        for (var i = 0; i < list.length; i++) {
          if (list[i] && String(list[i]["Link"] || "") === targetSub) return list[i];
        }
      }
      if (targetReg) {
        for (var j = 0; j < list.length; j++) {
          if (list[j] && String(list[j]["Link"] || "") === targetReg) return list[j];
        }
      }
      var label = getBizRegionLabel().replace(/\s+/g, "");
      for (var k = 0; k < list.length; k++) {
        if (list[k] && String(list[k]["시군구"] || "").replace(/\s+/g, "") === label) return list[k];
      }
      return list[0];
    } catch (_) {
      return null;
    }
  }

  // 실제 BIZ JSON 배열에서 최신 상태 라벨 추출 (주의: BIZ 시계열 배열은 index [0]이 최신, 마지막 인덱스가 과거!)
  function extractBizStatus(val) {
    if (!val) return { label: "정보없음", score: null };
    if (Array.isArray(val) && val.length) {
      // 2차원 배열: [[56.5, "보통"], ...] -> [0]이 현재 최신 데이터
      if (Array.isArray(val[0])) {
        var latest = val[0];
        var num = Number(latest && latest[0]);
        var txt = (latest && typeof latest[1] === "string" && latest[1].trim()) ? latest[1].trim() : "";
        return { label: txt || scoreToStatusLabel(num), score: isFinite(num) ? num : null };
      }
      // 1차원 쌍: [56.06, "나쁨"]
      if (typeof val[1] === "string" && val[1].trim()) {
        var n1 = Number(val[0]);
        return { label: val[1].trim(), score: isFinite(n1) ? n1 : null };
      }
      // 문자열 선두: ["위험 없음", 0, ...]
      if (typeof val[0] === "string" && val[0].trim()) {
        return { label: val[0].trim(), score: null };
      }
    }
    if (typeof val === "string" && val.trim()) {
      return { label: val.trim(), score: null };
    }
    var n = Number(val);
    if (isFinite(n)) return { label: scoreToStatusLabel(n), score: n };
    return { label: "정보없음", score: null };
  }

  function scoreToStatusLabel(score) {
    if (!isFinite(score) || score < 0) return "정보없음";
    if (score >= 70) return "매우좋음";
    if (score >= 55) return "좋음";
    if (score >= 45) return "보통";
    if (score >= 35) return "나쁨";
    return "매우나쁨";
  }

  function getStatusVisual(label) {
    var s = String(label || "").replace(/\s+/g, "");
    if (s.indexOf("매우좋음") > -1 || s.indexOf("위험없음") > -1) {
      return { color: "#15803d", bg: "#dcfce7", dot: "#16a34a" };
    }
    if (s.indexOf("좋음") > -1) {
      return { color: "#1d4ed8", bg: "#dbeafe", dot: "#2563eb" };
    }
    if (s.indexOf("보통") > -1) {
      return { color: "#b45309", bg: "#fef3c7", dot: "#d97706" };
    }
    if (s.indexOf("매우나쁨") > -1 || s.indexOf("위험") > -1) {
      return { color: "#b91c1c", bg: "#fee2e2", dot: "#dc2626" };
    }
    if (s.indexOf("나쁨") > -1 || s.indexOf("주의") > -1) {
      return { color: "#c2410c", bg: "#ffedd5", dot: "#ea580c" };
    }
    return { color: "#475569", bg: "#f1f5f9", dot: "#94a3b8" };
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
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

  function waitMs(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function waitNextFrames(count) {
    return new Promise(function (resolve) {
      var n = count || 2;
      function step() {
        if (--n <= 0) resolve();
        else requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  // SVG가 완전히 마운트되고 getBBox가 유효해질 때까지 대기 (최대 1.8초)
  async function waitForReadyBizSvg(maxWaitMs) {
    var deadline = Date.now() + (maxWaitMs || 1800);
    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (_) {}
    }
    while (Date.now() < deadline) {
      var svg = document.querySelector("#svg_map svg");
      if (svg) {
        try {
          var b = typeof svg.getBBox === "function" ? svg.getBBox() : null;
          if (b && b.width > 10 && b.height > 10) {
            await waitNextFrames(2);
            return svg;
          }
        } catch (_) {}
      }
      await waitMs(80);
    }
    return document.querySelector("#svg_map svg");
  }

  function loadImageFromSvgXml(xml) {
    var tryLoad = function (src, revokeAfter) {
      return new Promise(function (resolve) {
        var img = new Image();
        img.onload = function () {
          var finish = function () {
            if (revokeAfter) { try { URL.revokeObjectURL(src); } catch (_) {} }
            resolve(img.naturalWidth > 0 || img.width > 0 ? img : null);
          };
          if (typeof img.decode === "function") {
            img.decode().then(finish).catch(finish);
          } else {
            finish();
          }
        };
        img.onerror = function () {
          if (revokeAfter) { try { URL.revokeObjectURL(src); } catch (_) {} }
          resolve(null);
        };
        img.src = src;
      });
    };

    // 1차: Blob URL (대용량 SVG도 URL 길이 제한 없이 안정적)
    return new Promise(function (resolve) {
      try {
        var blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
        var blobUrl = URL.createObjectURL(blob);
        tryLoad(blobUrl, true).then(function (img) {
          if (img) return resolve(img);
          // 2차 폴백: data URI
          var dataUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
          tryLoad(dataUrl, false).then(resolve);
        });
      } catch (_) {
        var dataUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
        tryLoad(dataUrl, false).then(resolve);
      }
    });
  }

  // live SVG의 계산된 스타일(한강 색상, 선택 지역 포커스, 텍스트)을 그대로 인라인 복사 + getBBox 타이트 크롭 + 2단계 확실한 래스터화
  async function rasterizeLiveSvgMap() {
    for (var attempt = 0; attempt < 2; attempt++) {
      try {
        var liveSvg = await waitForReadyBizSvg(attempt === 0 ? 1800 : 800);
        if (!liveSvg) {
          await waitMs(180);
          continue;
        }

        var hasSelected = liveSvg.classList.contains("biz-map-has-selected") || !!liveSvg.querySelector(".biz-map-selected");
        var bbox = null;
        if (typeof liveSvg.getBBox === "function") {
          try {
            var b = liveSvg.getBBox();
            if (b && b.width > 10 && b.height > 10) bbox = b;
          } catch (_) {}
        }

        var clone = liveSvg.cloneNode(true);
        // 주의: setAttribute("xmlns:xlink")는 기존 xmlns:xlink와 중복되어 엄격한 XML 파서(image/svg+xml)에서 서울시 SVG를 실패시킴
        clone.removeAttribute("xmlns:xlink");
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");

        var liveNodes = liveSvg.querySelectorAll("path, polygon, rect, circle, line, polyline, text, g");
        var clonedNodes = clone.querySelectorAll("path, polygon, rect, circle, line, polyline, text, g");
        var len = Math.min(liveNodes.length, clonedNodes.length);
        var selectedClonedNodes = [];

        for (var i = 0; i < len; i++) {
          var ln = liveNodes[i];
          var cn = clonedNodes[i];
          var tag = (ln.tagName || "").toLowerCase();
          var cs = global.getComputedStyle ? global.getComputedStyle(ln) : null;
          var cls = String(ln.getAttribute("class") || "");
          var parentCls = (ln.parentNode && ln.parentNode.getAttribute) ? String(ln.parentNode.getAttribute("class") || "") : "";
          var isRiver = cls.indexOf("biz-map-river") > -1 || parentCls.indexOf("biz-map-river") > -1 || (ln.id && ln.id.toLowerCase().indexOf("river") > -1);
          var isSelected = cls.indexOf("biz-map-selected") > -1 || parentCls.indexOf("biz-map-selected") > -1;
          var isSelectedLabel = cls.indexOf("biz-map-selected-label") > -1;

          if (tag === "g") {
            cn.style.opacity = "1";
            continue;
          }

          if (tag === "text") {
            var textFill = isSelectedLabel ? "#0f172a" : ((cs && cs.fill && cs.fill !== "none") ? cs.fill : "#1e293b");
            var parsedFs = (cs && cs.fontSize) ? parseFloat(cs.fontSize) : 16;
            if (!isFinite(parsedFs) || parsedFs < 12) parsedFs = 16;
            cn.setAttribute("fill", textFill);
            cn.setAttribute("font-family", "Noto Sans KR, Malgun Gothic, Apple SD Gothic Neo, sans-serif");
            cn.setAttribute("font-size", Math.round(isSelectedLabel ? Math.max(parsedFs, 18) : parsedFs) + "px");
            cn.setAttribute("font-weight", isSelectedLabel ? "800" : "700");
            cn.setAttribute("stroke", "rgba(255,255,255,0.88)");
            cn.setAttribute("stroke-width", "2.4");
            cn.setAttribute("paint-order", "stroke");
            cn.style.fill = textFill;
            cn.style.opacity = (hasSelected && !isSelectedLabel && !isSelected) ? "0.72" : "1";
            continue;
          }

          if (isRiver) {
            // 서울시 한강(.biz-map-river-fill)은 닫힌 면(fill) 폴리곤이므로 하늘색 fill 적용 (검정 기본 fill 방지)
            var isRiverFillPoly = cls.indexOf("biz-map-river-fill") > -1;
            var rFill = (cs && cs.fill && cs.fill !== "none" && cs.fill !== "rgb(0, 0, 0)") ? cs.fill : (isRiverFillPoly ? "#cbe4f9" : "none");
            var rStroke = (cs && cs.stroke && cs.stroke !== "none" && cs.stroke !== "rgb(0, 0, 0)") ? cs.stroke : (isRiverFillPoly ? "none" : "#cbe4f9");
            cn.setAttribute("fill", rFill);
            cn.setAttribute("stroke", rStroke);
            cn.style.fill = rFill;
            cn.style.stroke = rStroke;
            if (!isRiverFillPoly) {
              var rStrokeW = (cs && cs.strokeWidth && cs.strokeWidth !== "0px") ? cs.strokeWidth : "18";
              cn.setAttribute("stroke-width", rStrokeW);
              cn.style.strokeWidth = rStrokeW;
            }
            cn.style.opacity = "1";
            continue;
          }

          var fillVal = (cs && cs.fill && cs.fill !== "rgb(0, 0, 0)") ? cs.fill : (ln.getAttribute("fill") || "#e2e8f0");
          cn.setAttribute("fill", fillVal);
          cn.style.fill = fillVal;

          if (isSelected) {
            cn.setAttribute("stroke", "#0f172a");
            cn.setAttribute("stroke-width", "4.5");
            cn.setAttribute("stroke-linejoin", "round");
            cn.style.stroke = "#0f172a";
            cn.style.strokeWidth = "4.5";
            cn.style.opacity = "1";
            cn.style.fillOpacity = "1";
            selectedClonedNodes.push(cn);
          } else {
            var strokeVal = (cs && cs.stroke && cs.stroke !== "none") ? cs.stroke : "#ffffff";
            var strokeW = (cs && cs.strokeWidth && cs.strokeWidth !== "0px") ? cs.strokeWidth : "1.8";
            cn.setAttribute("stroke", strokeVal);
            cn.setAttribute("stroke-width", strokeW);
            cn.setAttribute("stroke-linejoin", "round");
            cn.style.stroke = strokeVal;
            cn.style.strokeWidth = strokeW;
            cn.style.opacity = hasSelected ? "0.42" : "1";
            cn.style.fillOpacity = "1";
          }
        }

        for (var si = 0; si < selectedClonedNodes.length; si++) {
          var sNode = selectedClonedNodes[si];
          if (sNode && sNode.parentNode) {
            var firstText = sNode.parentNode.querySelector("text");
            if (firstText) sNode.parentNode.insertBefore(sNode, firstText);
            else sNode.parentNode.appendChild(sNode);
          }
        }

        if (bbox) {
          var pad = Math.max(8, Math.max(bbox.width, bbox.height) * 0.025);
          var vbW = bbox.width + pad * 2;
          var vbH = bbox.height + pad * 2;
          clone.setAttribute("viewBox", (bbox.x - pad).toFixed(1) + " " + (bbox.y - pad).toFixed(1) + " " + vbW.toFixed(1) + " " + vbH.toFixed(1));
          clone.setAttribute("preserveAspectRatio", "xMidYMid meet");
          var outW = 1080;
          var outH = Math.max(300, Math.round((vbH / vbW) * outW));
          clone.setAttribute("width", String(outW));
          clone.setAttribute("height", String(outH));
        } else {
          clone.setAttribute("width", "1080");
          clone.setAttribute("height", "900");
        }

        var xml = new XMLSerializer().serializeToString(clone);
        // 중복 xmlns:xlink 속성 등이 남아있으면 XML 파싱 오류 방지를 위해 정제
        xml = xml.replace(/\s+xmlns:xlink="[^"]*"/g, "");
        var img = await loadImageFromSvgXml(xml);
        if (img) return img;
      } catch (_) {}
      await waitMs(220);
    }
    return null;
  }

  // XML 이미지 래스터화가 실패하더라도 Path2D로 SVG 도형/텍스트를 Canvas 2D에 직접 그리는 최후 안전장치
  function drawLiveSvgViaPath2D(ctx, boxX, boxY, boxW, boxH) {
    try {
      if (typeof Path2D === "undefined") return false;
      var liveSvg = document.querySelector("#svg_map svg");
      if (!liveSvg || typeof liveSvg.getBBox !== "function") return false;
      var bbox = liveSvg.getBBox();
      if (!bbox || bbox.width <= 10 || bbox.height <= 10) return false;

      var hasSelected = liveSvg.classList.contains("biz-map-has-selected") || !!liveSvg.querySelector(".biz-map-selected");
      var pad = 14;
      var scale = Math.min((boxW - pad * 2) / bbox.width, (boxH - pad * 2) / bbox.height);
      var offX = boxX + (boxW - bbox.width * scale) / 2 - bbox.x * scale;
      var offY = boxY + (boxH - bbox.height * scale) / 2 - bbox.y * scale;

      ctx.save();
      ctx.translate(offX, offY);
      ctx.scale(scale, scale);

      var paths = liveSvg.querySelectorAll("path");
      var selectedPaths = [];
      for (var i = 0; i < paths.length; i++) {
        var p = paths[i];
        var d = p.getAttribute("d");
        if (!d) continue;
        var cs = global.getComputedStyle ? global.getComputedStyle(p) : null;
        var cls = String(p.getAttribute("class") || "");
        var pCls = (p.parentNode && p.parentNode.getAttribute) ? String(p.parentNode.getAttribute("class") || "") : "";
        var isRiver = cls.indexOf("biz-map-river") > -1 || pCls.indexOf("biz-map-river") > -1;
        var isSel = cls.indexOf("biz-map-selected") > -1 || pCls.indexOf("biz-map-selected") > -1;
        if (isSel) { selectedPaths.push({ p: p, d: d, cs: cs }); continue; }

        var path2d = new Path2D(d);
        if (isRiver) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = (cs && cs.fill && cs.fill !== "none" && cs.fill !== "rgb(0, 0, 0)") ? cs.fill : "#cbe4f9";
          ctx.fill(path2d);
        } else {
          ctx.globalAlpha = hasSelected ? 0.42 : 1;
          ctx.fillStyle = (cs && cs.fill && cs.fill !== "rgb(0, 0, 0)") ? cs.fill : "#e2e8f0";
          ctx.fill(path2d);
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.stroke(path2d);
        }
      }

      for (var s = 0; s < selectedPaths.length; s++) {
        var sp = selectedPaths[s];
        var sp2d = new Path2D(sp.d);
        ctx.globalAlpha = 1;
        ctx.fillStyle = (sp.cs && sp.cs.fill && sp.cs.fill !== "rgb(0, 0, 0)") ? sp.cs.fill : "#cbd5e1";
        ctx.fill(sp2d);
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 4.5;
        ctx.stroke(sp2d);
      }

      var texts = liveSvg.querySelectorAll("text");
      for (var t = 0; t < texts.length; t++) {
        var te = texts[t];
        var txt = String(te.textContent || "").trim();
        if (!txt) continue;
        var tf = String(te.getAttribute("transform") || "");
        var m = tf.match(/matrix\(\s*[-\d.]+[\s,]+[-\d.]+[\s,]+[-\d.]+[\s,]+[-\d.]+[\s,]+([-\d.]+)[\s,]+([-\d.]+)\s*\)/);
        var tr = !m ? tf.match(/translate\(\s*([-\d.]+)(?:[\s,]+([-\d.]+))?\s*\)/) : null;
        var tx = m ? parseFloat(m[1]) : (tr ? parseFloat(tr[1]) : parseFloat(te.getAttribute("x") || "0"));
        var ty = m ? parseFloat(m[2]) : (tr && tr[2] != null ? parseFloat(tr[2]) : parseFloat(te.getAttribute("y") || "0"));
        var isSelLbl = String(te.getAttribute("class") || "").indexOf("biz-map-selected-label") > -1;
        var csT = global.getComputedStyle ? global.getComputedStyle(te) : null;
        var fsT = (csT && csT.fontSize) ? parseFloat(csT.fontSize) : 16;
        if (!isFinite(fsT) || fsT < 13) fsT = 16;
        ctx.globalAlpha = (hasSelected && !isSelLbl) ? 0.72 : 1;
        ctx.font = (isSelLbl ? "800 " : "700 ") + Math.round(isSelLbl ? Math.max(fsT, 18) : fsT) + "px " + FONT_STACK;
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 3;
        ctx.strokeText(txt, tx, ty);
        ctx.fillStyle = isSelLbl ? "#0f172a" : "#1e293b";
        ctx.fillText(txt, tx, ty);
      }

      ctx.restore();
      return true;
    } catch (_) {
      return false;
    }
  }

  async function buildBizOgCardBlob(regionLabel, record) {
    var W = 1200, H = 630;
    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");

    // 1) 화이트-슬레이트 배경
    ctx.fillStyle = "#f5f7fa";
    ctx.fillRect(0, 0, W, H);

    // 외곽 카드
    drawRoundRect(ctx, 24, 24, W - 48, H - 48, 20);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#e2e8f0";
    ctx.stroke();

    // 상단 레드 포인트 바
    drawRoundRect(ctx, 24, 24, W - 48, 8, 4);
    ctx.fillStyle = "#E43B46";
    ctx.fill();

    // 2) 좌측: 대형 지역 SVG 지도 패널 (타이트 크롭 + 선택 지역 포커스 + 한강 색상 보존)
    var mapBoxX = 46, mapBoxY = 52, mapBoxW = 608, mapBoxH = 500;
    drawRoundRect(ctx, mapBoxX, mapBoxY, mapBoxW, mapBoxH, 16);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.stroke();

    var mapImg = await rasterizeLiveSvgMap();
    if (mapImg && mapImg.width > 0 && mapImg.height > 0) {
      var pad = 12;
      var availW = mapBoxW - pad * 2;
      var availH = mapBoxH - pad * 2;
      var ratio = Math.min(availW / mapImg.width, availH / mapImg.height);
      var dw = mapImg.width * ratio;
      var dh = mapImg.height * ratio;
      var dx = mapBoxX + (mapBoxW - dw) / 2;
      var dy = mapBoxY + (mapBoxH - dh) / 2;
      ctx.drawImage(mapImg, dx, dy, dw, dh);
    } else if (!drawLiveSvgViaPath2D(ctx, mapBoxX, mapBoxY, mapBoxW, mapBoxH)) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "700 24px " + FONT_STACK;
      ctx.textAlign = "center";
      ctx.fillText(regionLabel, mapBoxX + mapBoxW / 2, mapBoxY + mapBoxH / 2);
      ctx.textAlign = "left";
    }

    // 3) 우측: 브랜드 배지 + 지역명 + 실제 서비스 용어 기반 종합·4대 지표
    var rx = 682;
    var rw = W - rx - 46;

    drawRoundRect(ctx, rx, 56, 166, 32, 16);
    ctx.fillStyle = "#fef2f2";
    ctx.fill();
    ctx.fillStyle = "#E43B46";
    ctx.font = "700 14.5px " + FONT_STACK;
    ctx.fillText("리얼랭커스 BIZ", rx + 18, 77);

    var updateEl = document.getElementById("update_info");
    var updateTxt = updateEl ? String(updateEl.textContent || "").replace(/업데이트\s*:\s*/g, "").trim() : "";
    if (updateTxt) {
      ctx.fillStyle = "#64748b";
      ctx.font = "500 13px " + FONT_STACK;
      ctx.fillText(updateTxt.slice(0, 26), rx + 178, 77);
    }

    // 지역명
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 38px " + FONT_STACK;
    ctx.fillText(regionLabel.slice(0, 15), rx, 138);

    ctx.fillStyle = "#475569";
    ctx.font = "600 18px " + FONT_STACK;
    ctx.fillText("부동산 시장 종합 현황 리포트", rx, 170);

    var totalSt = extractBizStatus(record && record["총점"]);
    var supplySt = extractBizStatus(record && record["공급량점수"]);
    var jeonseSt = extractBizStatus(record && record["전세점수"]);
    var tradeSt = extractBizStatus(record && record["거래량점수"]);
    var popSt = extractBizStatus(record && record["인구점수"]);
    var totalVis = getStatusVisual(totalSt.label);

    // 종합 시장 판단 카드 (실제 서비스 용어 표시)
    drawRoundRect(ctx, rx, 196, rw, 108, 14);
    ctx.fillStyle = "#0f172a";
    ctx.fill();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 14.5px " + FONT_STACK;
    ctx.fillText("종합 시장 현황", rx + 22, 228);

    // 상태 신호등 점 + 실제 용어('매우좋음'·'좋음'·'보통'·'나쁨'·'매우나쁨')
    ctx.beginPath();
    ctx.arc(rx + 32, 268, 10, 0, Math.PI * 2);
    ctx.fillStyle = totalVis.dot;
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 36px " + FONT_STACK;
    ctx.fillText(totalSt.label, rx + 54, 281);

    // 미분양 위험 수준 우측 보조 태그
    var unsoldSt = extractBizStatus(record && record["미분양현황"]);
    if (unsoldSt.label && unsoldSt.label !== "정보없음") {
      ctx.font = "700 13.5px " + FONT_STACK;
      var ut = "미분양: " + unsoldSt.label;
      var uw = ctx.measureText(ut).width + 22;
      drawRoundRect(ctx, rx + rw - uw - 18, 250, uw, 32, 16);
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(ut, rx + rw - uw - 7, 271);
    }

    // 4대 지표 2x2 그리드 (실제 서비스 용어 + 신호등 색상 배지)
    var metrics = [
      { label: "공급물량", st: supplySt },
      { label: "전세지수", st: jeonseSt },
      { label: "거래량", st: tradeSt },
      { label: "인구변화", st: popSt }
    ];
    var cardW = (rw - 14) / 2;
    var cardH = 104;
    for (var i = 0; i < metrics.length; i++) {
      var col = i % 2;
      var row = Math.floor(i / 2);
      var cx = rx + col * (cardW + 14);
      var cy = 324 + row * (cardH + 14);
      var vis = getStatusVisual(metrics[i].st.label);

      drawRoundRect(ctx, cx, cy, cardW, cardH, 12);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx + 20, cy + 28, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = vis.dot;
      ctx.fill();

      ctx.fillStyle = "#475569";
      ctx.font = "700 15.5px " + FONT_STACK;
      ctx.fillText(metrics[i].label, cx + 33, cy + 33);

      // 상태 라벨 Pill
      ctx.font = "800 22px " + FONT_STACK;
      var stTxt = metrics[i].st.label;
      var pillW = Math.min(cardW - 32, Math.max(92, ctx.measureText(stTxt).width + 26));
      drawRoundRect(ctx, cx + 16, cy + 50, pillW, 38, 10);
      ctx.fillStyle = vis.bg;
      ctx.fill();
      ctx.fillStyle = vis.color;
      ctx.textAlign = "center";
      ctx.fillText(stTxt, cx + 16 + pillW / 2, cy + 77);
      ctx.textAlign = "left";
    }

    // 4) 하단 푸터
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 13.5px " + FONT_STACK;
    ctx.fillText("www.realrankus.com/biz  ·  전국 시군구 부동산 시장 데이터 분석", 46, H - 36);

    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) { resolve(blob || null); }, "image/jpeg", 0.90);
    });
  }

  function startBtnProgress(btnEl) {
    if (!btnEl) return { set: function () {}, stop: function () {} };
    var pctEl = btnEl.querySelector(".biz-share-pct");
    btnEl.classList.add("is-sharing");
    btnEl.disabled = true;
    var pct = 12;
    if (pctEl) pctEl.textContent = pct + "%";
    var timer = setInterval(function () {
      if (pct < 86) {
        pct += Math.max(2, Math.round((88 - pct) * 0.22));
        if (pctEl) pctEl.textContent = pct + "%";
      }
    }, 120);
    return {
      set: function (v) {
        if (v > pct) {
          pct = Math.min(100, Math.round(v));
          if (pctEl) pctEl.textContent = pct + "%";
        }
      },
      stop: function () {
        clearInterval(timer);
        if (pctEl) pctEl.textContent = "100%";
        setTimeout(function () {
          btnEl.classList.remove("is-sharing");
          btnEl.disabled = false;
          if (pctEl) pctEl.textContent = "0%";
        }, 240);
      }
    };
  }

  var isSharingNow = false;

  async function shareBizView(event) {
    if (event && typeof event.stopPropagation === "function") event.stopPropagation();
    if (isSharingNow) return;
    isSharingNow = true;

    var btnEl = document.getElementById("bizShareBtn");
    var prog = startBtnProgress(btnEl);

    try {
      var payload = getCurrentBizPayload();
      var regionLabel = getBizRegionLabel();
      var record = findCurrentBizRecord(payload.sub, payload.reg);
      var totalLabel = extractBizStatus(record && record["총점"]).label;

      var title = "[리얼랭커스 BIZ] " + regionLabel + " 시장 현황";
      var desc = (totalLabel && totalLabel !== "정보없음")
        ? (regionLabel + " 종합 현황 '" + totalLabel + "' · 공급/전세/거래량/인구 및 PIR 지표 한눈에 보기")
        : (regionLabel + " 공급·전세·거래량·인구 및 PIR 시장 지표 한눈에 보기 - 리얼랭커스 BIZ");
      var fallbackUrl = "https://www.realrankus.com/biz/?reg=" + encodeURIComponent(payload.reg) + "&sub=" + encodeURIComponent(payload.sub);

      prog.set(35);
      var blob = await buildBizOgCardBlob(regionLabel, record);
      prog.set(68);

      var uploaded = global.RRShareHub
        ? await global.RRShareHub.upload({
            type: "biz",
            title: title,
            description: desc,
            payload: payload,
            imageBlob: blob,
            fallbackUrl: fallbackUrl
          })
        : { ok: false, shareUrl: fallbackUrl, imageUrl: "" };

      prog.set(100);
      if (global.RRShareHub) {
        global.RRShareHub.track("biz_short");
        prog.stop();
        await global.RRShareHub.openSheet({
          title: title,
          text: desc,
          url: uploaded.shareUrl,
          imageUrl: uploaded.imageUrl,
          headerTitle: "리얼랭커스 BIZ 공유"
        });
      } else {
        prog.stop();
      }
    } catch (err) {
      console.warn("[biz_share] failed:", err);
      prog.stop();
    } finally {
      isSharingNow = false;
    }
  }

  function consumeSharedBizPayload() {
    var payload = null;
    if (global.__SHARED_BIZ__ && (global.__SHARED_BIZ__.reg || global.__SHARED_BIZ__.sub)) {
      payload = global.__SHARED_BIZ__;
    } else {
      try {
        var raw = sessionStorage.getItem("rr_shared_biz_pending");
        if (raw) {
          sessionStorage.removeItem("rr_shared_biz_pending");
          payload = JSON.parse(raw);
        }
      } catch (_) {}
    }
    return payload;
  }

  global.shareBizView = shareBizView;
  global.consumeSharedBizPayload = consumeSharedBizPayload;
})(window);
