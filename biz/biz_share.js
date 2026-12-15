/*
 * [RealRankus BIZ 공유 모듈 (2026-12-15)]
 * - 1200x630 화이트 톤 OG 카드(현재 지역 SVG 지도 + 시장 종합점수 + 4대 신호등 지표) 생성
 * - 공용 공유 허브(RRShareHub) 연동: 단축 URL(/b/{id}) + 30일 자동삭제 R2 OG 이미지 + OS 공유창/OG 미리보기 모달
 * - 진행률 Pill 애니메이션(썸네일 생성 중입니다 0%~100%) + 공유 링크 진입 시 초기 로딩 순서 보존 복원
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
      var list = (typeof global.listData !== "undefined" && Array.isArray(global.listData)) ? global.listData : null;
      if (!list || !list.length) return null;
      var target = String(subVal || regVal || "");
      for (var i = 0; i < list.length; i++) {
        if (list[i] && String(list[i]["Link"] || "") === target) return list[i];
      }
      var label = getBizRegionLabel().replace(/\s+/g, "");
      for (var j = 0; j < list.length; j++) {
        if (list[j] && String(list[j]["시군구"] || "").replace(/\s+/g, "") === label) return list[j];
      }
      return list[0];
    } catch (_) {
      return null;
    }
  }

  function extractLastNum(val, fallback) {
    if (Array.isArray(val) && val.length) {
      var last = val[val.length - 1];
      var num = Number(Array.isArray(last) ? last[0] : val[0]);
      if (isFinite(num)) return num;
    }
    var n = Number(val);
    return isFinite(n) ? n : fallback;
  }

  function scoreColor(score) {
    if (score >= 65) return "#16a34a";
    if (score >= 45) return "#d97706";
    return "#dc2626";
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

  function rasterizeLiveSvgMap() {
    return new Promise(function (resolve) {
      try {
        var svgEl = document.querySelector("#svg_map svg");
        if (!svgEl) return resolve(null);
        var clone = svgEl.cloneNode(true);
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        var vb = clone.getAttribute("viewBox");
        if (!vb) {
          var rect = svgEl.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            clone.setAttribute("viewBox", "0 0 " + Math.round(rect.width) + " " + Math.round(rect.height));
          }
        }
        clone.setAttribute("width", "520");
        clone.setAttribute("height", "440");
        var xml = new XMLSerializer().serializeToString(clone);
        var blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var img = new Image();
        img.onload = function () {
          URL.revokeObjectURL(url);
          resolve(img);
        };
        img.onerror = function () {
          URL.revokeObjectURL(url);
          resolve(null);
        };
        img.src = url;
      } catch (_) {
        resolve(null);
      }
    });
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
    drawRoundRect(ctx, 28, 28, W - 56, H - 56, 22);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#e2e8f0";
    ctx.stroke();

    // 상단 레드 포인트 라인
    drawRoundRect(ctx, 28, 28, W - 56, 8, 4);
    ctx.fillStyle = "#E43B46";
    ctx.fill();

    // 2) 좌측: 현재 지역 SVG 지도 패널
    var mapBoxX = 56, mapBoxY = 64, mapBoxW = 500, mapBoxH = 472;
    drawRoundRect(ctx, mapBoxX, mapBoxY, mapBoxW, mapBoxH, 16);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.stroke();

    var mapImg = await rasterizeLiveSvgMap();
    if (mapImg && mapImg.width > 0 && mapImg.height > 0) {
      var pad = 22;
      var availW = mapBoxW - pad * 2;
      var availH = mapBoxH - pad * 2;
      var ratio = Math.min(availW / mapImg.width, availH / mapImg.height);
      var dw = mapImg.width * ratio;
      var dh = mapImg.height * ratio;
      var dx = mapBoxX + (mapBoxW - dw) / 2;
      var dy = mapBoxY + (mapBoxH - dh) / 2;
      ctx.drawImage(mapImg, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "700 24px " + FONT_STACK;
      ctx.textAlign = "center";
      ctx.fillText(regionLabel, mapBoxX + mapBoxW / 2, mapBoxY + mapBoxH / 2);
      ctx.textAlign = "left";
    }

    // 3) 우측: 헤더 배지 + 지역명 + 시장 종합 점수 + 4대 핵심 지표
    var rx = 588;
    var rw = W - rx - 56;

    // 브랜드 배지
    drawRoundRect(ctx, rx, 68, 174, 34, 17);
    ctx.fillStyle = "#fef2f2";
    ctx.fill();
    ctx.fillStyle = "#E43B46";
    ctx.font = "700 15px " + FONT_STACK;
    ctx.fillText("리얼랭커스 BIZ", rx + 20, 90);

    // 기준일
    var updateEl = document.getElementById("update_info");
    var updateTxt = updateEl ? String(updateEl.textContent || "").replace(/업데이트\s*:\s*/g, "").trim() : "";
    if (updateTxt) {
      ctx.fillStyle = "#64748b";
      ctx.font = "500 13.5px " + FONT_STACK;
      ctx.fillText(updateTxt.slice(0, 32), rx + 188, 90);
    }

    // 지역명 타이틀
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 40px " + FONT_STACK;
    ctx.fillText(regionLabel.slice(0, 18), rx, 152);

    ctx.fillStyle = "#475569";
    ctx.font = "600 19px " + FONT_STACK;
    ctx.fillText("부동산 시장 종합 현황 리포트", rx, 186);

    // 종합 점수 카드
    var totalScore = record ? extractLastNum(record["총점"], 50) : 50;
    var supplyScore = record ? extractLastNum(record["공급량점수"], 50) : 50;
    var jeonseScore = record ? extractLastNum(record["전세점수"], 50) : 50;
    var tradeScore = record ? extractLastNum(record["거래량점수"], 50) : 50;
    var popScore = record ? extractLastNum(record["인구점수"], 50) : 50;

    drawRoundRect(ctx, rx, 212, rw, 108, 14);
    ctx.fillStyle = "#0f172a";
    ctx.fill();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 15px " + FONT_STACK;
    ctx.fillText("시장 종합 점수 (100점 만점)", rx + 24, 246);

    ctx.fillStyle = "#ffffff";
    ctx.font = "800 44px " + FONT_STACK;
    ctx.fillText(totalScore.toFixed(1) + "점", rx + 24, 298);

    // 점수 바
    var barX = rx + 220, barY = 276, barW = rw - 248, barH = 14;
    drawRoundRect(ctx, barX, barY, barW, barH, 7);
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fill();
    drawRoundRect(ctx, barX, barY, Math.max(14, barW * Math.min(100, Math.max(0, totalScore)) / 100), barH, 7);
    ctx.fillStyle = scoreColor(totalScore);
    ctx.fill();

    // 4대 지표 2x2 그리드
    var metrics = [
      { label: "공급물량", score: supplyScore },
      { label: "전세지수", score: jeonseScore },
      { label: "거래량", score: tradeScore },
      { label: "인구변화", score: popScore }
    ];
    var cardW = (rw - 14) / 2;
    var cardH = 88;
    for (var i = 0; i < metrics.length; i++) {
      var col = i % 2;
      var row = Math.floor(i / 2);
      var cx = rx + col * (cardW + 14);
      var cy = 338 + row * (cardH + 14);
      drawRoundRect(ctx, cx, cy, cardW, cardH, 12);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.stroke();

      var dotColor = scoreColor(metrics[i].score);
      ctx.beginPath();
      ctx.arc(cx + 22, cy + 30, 6, 0, Math.PI * 2);
      ctx.fillStyle = dotColor;
      ctx.fill();

      ctx.fillStyle = "#475569";
      ctx.font = "700 16px " + FONT_STACK;
      ctx.fillText(metrics[i].label, cx + 36, cy + 36);

      ctx.fillStyle = "#0f172a";
      ctx.font = "800 26px " + FONT_STACK;
      ctx.fillText(metrics[i].score.toFixed(1) + "점", cx + 20, cy + 72);
    }

    // 4) 하단 푸터
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 14px " + FONT_STACK;
    ctx.fillText("www.realrankus.com/biz  ·  전국 시군구 부동산 시장 데이터 분석", 56, H - 48);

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
      var totalScore = record ? extractLastNum(record["총점"], 50).toFixed(1) : "";

      var title = "[리얼랭커스 BIZ] " + regionLabel + " 시장 현황";
      var desc = totalScore
        ? (regionLabel + " 종합점수 " + totalScore + "점 · 공급/전세/거래량/인구 및 PIR 지표 한눈에 보기")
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

  // 단축 URL(/b/{id}) 진입 시 초기 로딩 전 공유 상태 반환 (모바일 리다이렉트 sessionStorage 폴백 포함)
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
