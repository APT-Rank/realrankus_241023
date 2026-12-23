/*
 * [RealRankus CityClass 통합 공유 모듈 (2026-12-15)]
 * - 3가지 모드 지원:
 *   1) CityClass 메인 급지지도 (/cc/{id}, type: "cityclass")
 *   2) 시가총액 MAP (/m/{id}, type: "treemap") + 이미지 저장
 *   3) 지역별 급지요약 (/cs/{id}, type: "classsummary")
 * - 공용 공유 허브(RRShareHub) 연동: 1200x630 동적 OG 카드 + 30일 자동삭제 R2 + 진행률 Pill + OS 공유창/OG 모달
 * - 초기화 완료 후 자연스러운 상태 복원 (깜빡임/점프 원천 방지)
 */
(function (global) {
  "use strict";

  var FONT_STACK = "'Noto Sans KR', 'Pretendard Variable', 'Spoqa Han Sans Neo', 'Malgun Gothic', sans-serif";

  var THEME_LABELS = {
    menu_select_price: "#평단가",
    menu_select_balanced: "#균형잡힌",
    menu_select_edu: "#교육우선",
    menu_select_infra: "#인프라우선",
    menu_select_living: "#주거우선",
    menu_select_trans: "#출퇴근 교통"
  };

  var THEME_PCT_KEYS = {
    menu_select_price: "평단가_백분률",
    menu_select_balanced: "가치_백분률",
    menu_select_edu: "교육_백분률",
    menu_select_infra: "인프라_백분률",
    menu_select_living: "주거_백분률",
    menu_select_trans: "교통_백분률"
  };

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

  function waitNextPaint() {
    return new Promise(function (resolve) {
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            setTimeout(resolve, 45);
          });
        });
      } else {
        setTimeout(resolve, 50);
      }
    });
  }

  function startPillProgress(btnEl) {
    if (!btnEl) return { set: function () {}, stop: function () {} };
    var pctEl = btnEl.querySelector(".cc-share-pct");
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

  function drawOgFrame(ctx, W, H, badgeText, titleText, subText, footerText) {
    ctx.fillStyle = "#f5f7fa";
    ctx.fillRect(0, 0, W, H);

    drawRoundRect(ctx, 28, 28, W - 56, H - 56, 22);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#e2e8f0";
    ctx.stroke();

    // 상단 포인트 바
    drawRoundRect(ctx, 28, 28, W - 56, 8, 4);
    ctx.fillStyle = "#E43B46";
    ctx.fill();

    // 배지
    ctx.font = "700 15px " + FONT_STACK;
    var bw = Math.max(150, ctx.measureText(badgeText).width + 34);
    drawRoundRect(ctx, 56, 58, bw, 34, 17);
    ctx.fillStyle = "#fef2f2";
    ctx.fill();
    ctx.fillStyle = "#E43B46";
    ctx.fillText(badgeText, 73, 80);

    // 제목
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 34px " + FONT_STACK;
    ctx.fillText(String(titleText || "").slice(0, 32), 56, 134);

    if (subText) {
      ctx.fillStyle = "#64748b";
      ctx.font = "600 17px " + FONT_STACK;
      ctx.fillText(String(subText || "").slice(0, 56), 56, 166);
    }

    // 하단 푸터
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 14px " + FONT_STACK;
    ctx.fillText(footerText || "www.realrankus.com/cityclass  ·  전국 동별 아파트 급지 분석", 56, H - 46);
  }

  function composeCapturedCanvasToOgBlob(srcCanvas, badgeText, titleText, subText) {
    var W = 1200, H = 630;
    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");

    drawOgFrame(ctx, W, H, badgeText, titleText, subText);

    var boxX = 56, boxY = 186, boxW = W - 112, boxH = 368;
    drawRoundRect(ctx, boxX, boxY, boxW, boxH, 14);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.stroke();

    if (srcCanvas && srcCanvas.width > 0 && srcCanvas.height > 0) {
      ctx.save();
      drawRoundRect(ctx, boxX + 2, boxY + 2, boxW - 4, boxH - 4, 12);
      ctx.clip();
      var scaleW = (boxW - 12) / srcCanvas.width;
      var scaleH = (boxH - 12) / srcCanvas.height;
      // 가로가 넓은 캡처는 비율 유지 맞춤, 세로가 긴 표는 상단 핵심 구간 우선 크롭
      var scale = (srcCanvas.height / srcCanvas.width > 1.15) ? scaleW : Math.min(scaleW, scaleH);
      var dw = srcCanvas.width * scale;
      var dh = srcCanvas.height * scale;
      var dx = boxX + (boxW - dw) / 2;
      var dy = (srcCanvas.height / srcCanvas.width > 1.15) ? (boxY + 8) : (boxY + (boxH - dh) / 2);
      ctx.drawImage(srcCanvas, dx, dy, dw, dh);
      ctx.restore();
    }

    return new Promise(function (resolve) {
      canvas.toBlob(function (b) { resolve(b || null); }, "image/jpeg", 0.90);
    });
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

  // 네이버 지도 타일 이미지 + 웹폰트가 완전히 로드될 때까지 대기 (최대 2.2초)
  async function waitForMapTilesAndFonts(containerEl, maxWaitMs) {
    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (_) {}
    }
    var deadline = Date.now() + (maxWaitMs || 2200);
    while (Date.now() < deadline) {
      var imgs = containerEl ? containerEl.querySelectorAll("img") : [];
      var pending = 0;
      for (var i = 0; i < imgs.length; i++) {
        var im = imgs[i];
        if (im.src && (!im.complete || im.naturalWidth === 0)) {
          pending++;
        }
      }
      if (pending === 0) break;
      await waitMs(90);
    }
    await waitNextFrames(2);
  }

  // 현재 화면에 보이는 모든 .price_marker를 정확한 픽셀 좌표로 Canvas 2D에 직접 합성 (html2canvas translate3d 누락 원천 차단)
  function drawLivePriceMarkersOverlay(ctx, mapRect, dx, dy, scale) {
    try {
      var markers = document.querySelectorAll("#map_area .price_marker, #map .price_marker");
      if (!markers || !markers.length) return;
      for (var i = 0; i < markers.length; i++) {
        var el = markers[i];
        var r = el.getBoundingClientRect();
        if (!r || r.width < 4 || r.height < 4) continue;
        // 지도 영역 밖 마커 제외
        if (r.right < mapRect.left || r.left > mapRect.right || r.bottom < mapRect.top || r.top > mapRect.bottom) {
          continue;
        }
        var cs = global.getComputedStyle ? global.getComputedStyle(el) : null;
        if (cs && (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0)) continue;

        var mx = dx + (r.left - mapRect.left) * scale;
        var my = dy + (r.top - mapRect.top) * scale;
        var mw = r.width * scale;
        var mh = r.height * scale;
        var radius = cs && cs.borderRadius ? Math.min(mh / 2, parseFloat(cs.borderRadius) * scale || 6) : Math.min(mh / 2, 6);

        var bgColor = (cs && cs.backgroundColor && cs.backgroundColor !== "rgba(0, 0, 0, 0)") ? cs.backgroundColor : "#1e293b";
        var borderColor = (cs && cs.borderColor && cs.borderColor !== "rgba(0, 0, 0, 0)") ? cs.borderColor : "rgba(255,255,255,0.85)";
        var textColor = (cs && cs.color) ? cs.color : "#ffffff";

        ctx.save();
        drawRoundRect(ctx, mx, my, mw, mh, radius);
        ctx.fillStyle = bgColor;
        ctx.fill();
        ctx.lineWidth = Math.max(1, 1.2 * scale);
        ctx.strokeStyle = borderColor;
        ctx.stroke();

        // 마커 내부 텍스트(줄바꿈 지원)
        var rawLines = String(el.innerText || el.textContent || "")
          .split(/\r?\n/)
          .map(function (s) { return s.trim(); })
          .filter(Boolean);
        if (rawLines.length > 0) {
          ctx.fillStyle = textColor;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          var firstChild = el.firstElementChild;
          var childCs = (firstChild && global.getComputedStyle) ? global.getComputedStyle(firstChild) : cs;
          var domFs = (childCs && childCs.fontSize) ? (parseFloat(childCs.fontSize) * scale) : 0;
          var maxByHeight = (mh / (rawLines.length + 0.45)) * 0.82;
          var baseFs = (domFs > 0 && isFinite(domFs))
            ? Math.max(12, Math.min(domFs, maxByHeight))
            : Math.max(12, maxByHeight);
          var lineStep = Math.min(mh / (rawLines.length + 0.25), baseFs * 1.22);
          var padX = Math.max(6, Math.round(5 * scale));
          for (var li = 0; li < rawLines.length; li++) {
            var lineFs = Math.max(11, Math.round(baseFs * (li === 0 ? 1 : 0.88)));
            ctx.font = (li === 0 ? "700 " : "600 ") + lineFs + "px " + FONT_STACK;
            var ly = my + (mh - lineStep * (rawLines.length - 1)) / 2 + li * lineStep;
            ctx.fillText(rawLines[li].slice(0, 14), mx + mw / 2, ly, Math.max(20, mw - padX * 2));
          }
        }
        ctx.restore();
      }
    } catch (_) {}
  }

  // -------------------------------------------------------------------------
  // 1) CityClass 메인 급지지도 공유 (/cc/{id}) — 네이버 지도 타일 대기 + 마커 Canvas 직접 합성
  // -------------------------------------------------------------------------
  async function buildCityClassMainOgBlob(themeKey, themeLabel) {
    var W = 1200, H = 630;
    var mapEl = document.getElementById("map") || document.getElementById("map_area");
    var mapRect = mapEl ? mapEl.getBoundingClientRect() : null;
    var capCanvas = null;

    if (mapEl && mapRect && mapRect.width > 40 && mapRect.height > 40 && typeof global.html2canvas === "function") {
      // 타일 및 폰트 로드 완료 대기
      await waitForMapTilesAndFonts(mapEl, 2200);
      var capW = Math.round(mapRect.width);
      var capH = Math.round(mapRect.height);

      for (var attempt = 0; attempt < 2; attempt++) {
        try {
          capCanvas = await global.html2canvas(mapEl, {
            scale: 1.5,
            useCORS: true,
            allowTaint: false,
            backgroundColor: "#e8eef5",
            logging: false,
            width: capW,
            height: capH,
            x: 0,
            y: 0,
            scrollX: 0,
            scrollY: 0,
            ignoreElements: function (el) {
              if (!el) return false;
              if (el.getAttribute && el.getAttribute("data-html2canvas-ignore") === "true") return true;
              // 마커는 아래에서 Canvas 2D로 정확한 좌표에 직접 합성하므로 이중 렌더링/누락 방지
              if (el.classList && el.classList.contains("price_marker")) return true;
              if (el.id === "cityclass_loading" || el.id === "map_table" || el.id === "map_table_m") return true;
              if (el.getAttribute && (el.getAttribute("title") === "확대" || el.getAttribute("title") === "축소")) return true;
              return false;
            }
          });
          if (capCanvas && capCanvas.width > 40 && capCanvas.height > 40) break;
        } catch (_) {
          capCanvas = null;
        }
        await waitMs(260);
      }
    }

    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");

    if (capCanvas && mapRect && capCanvas.width > 40 && capCanvas.height > 40) {
      ctx.fillStyle = "#e8eef5";
      ctx.fillRect(0, 0, W, H);
      var scale = Math.max(W / mapRect.width, H / mapRect.height);
      var dw = mapRect.width * scale;
      var dh = mapRect.height * scale;
      var dx = (W - dw) / 2;
      var dy = (H - dh) / 2;
      ctx.drawImage(capCanvas, 0, 0, capCanvas.width, capCanvas.height, dx, dy, dw, dh);

      // 현재 화면의 모든 급지 마커를 정확한 좌표로 선명하게 오버레이 합성
      drawLivePriceMarkersOverlay(ctx, mapRect, dx, dy, scale);

      // 하단 반투명 그라데이션 + 깔끔한 타이틀 오버레이
      var grad = ctx.createLinearGradient(0, H - 150, 0, H);
      grad.addColorStop(0, "rgba(15, 23, 42, 0)");
      grad.addColorStop(1, "rgba(15, 23, 42, 0.84)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, H - 150, W, 150);

      ctx.font = "700 15px " + FONT_STACK;
      var badgeTxt = "리얼랭커스 CityClass  ·  " + themeLabel;
      var bw = Math.max(220, ctx.measureText(badgeTxt).width + 34);
      drawRoundRect(ctx, 28, 26, bw, 38, 19);
      ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(badgeTxt, 45, 50);

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 32px " + FONT_STACK;
      ctx.fillText("전국 동별 아파트 급지 지도 (" + themeLabel + ")", 32, H - 48);

      ctx.fillStyle = "rgba(255,255,255,0.82)";
      ctx.font = "600 15px " + FONT_STACK;
      ctx.fillText("www.realrankus.com/cityclass", 32, H - 20);

      return new Promise(function (resolve) {
        canvas.toBlob(function (b) { resolve(b || null); }, "image/jpeg", 0.90);
      });
    }

    drawOgFrame(
      ctx,
      W,
      H,
      "리얼랭커스 CityClass",
      "전국 동별 아파트 급지 지도 (" + themeLabel + ")",
      "상위 퍼센티지 기반 전국 아파트 입지 · 평단가 급지 랭킹"
    );
    return new Promise(function (resolve) {
      canvas.toBlob(function (b) { resolve(b || null); }, "image/jpeg", 0.90);
    });
  }

  var isMainSharing = false;
  async function shareCityClassView(btnEl, event) {
    if (event && typeof event.stopPropagation === "function") event.stopPropagation();
    if (isMainSharing) return;
    isMainSharing = true;

    var btn = btnEl || document.getElementById("ccShareBtn") || document.getElementById("ccShareBtn_m");
    var prog = startPillProgress(btn);
    await waitNextPaint();

    try {
      var themeKey = (typeof global.menuSelection === "string" && global.menuSelection) ? global.menuSelection : "menu_select_price";
      var themeLabel = THEME_LABELS[themeKey] || "#평단가";
      var reg = (typeof global.selectedRegion === "string" && global.selectedRegion) ? global.selectedRegion : "Korea";
      var sub = (typeof global.selectedSubRegion === "string" && global.selectedSubRegion) ? global.selectedSubRegion : "1000000000_Korea";

      var title = "전국 동별 아파트 급지 지도 (" + themeLabel + ")";
      var desc = themeLabel + " 기준 전국 동별 아파트 급지 랭킹과 상위 퍼센티지를 지도에서 확인하세요 - 리얼랭커스";
      var fallbackUrl = "https://www.realrankus.com/cityclass/?reg=" + encodeURIComponent(reg) + "&sub=" + encodeURIComponent(sub);

      prog.set(38);
      var blob = await buildCityClassMainOgBlob(themeKey, themeLabel);
      prog.set(72);

      var uploaded = global.RRShareHub
        ? await global.RRShareHub.upload({
            type: "cityclass",
            title: title,
            description: desc,
            payload: { mode: "map", reg: reg, sub: sub, theme: themeKey },
            imageBlob: blob,
            fallbackUrl: fallbackUrl
          })
        : { ok: false, shareUrl: fallbackUrl, imageUrl: "" };

      prog.set(100);
      if (global.RRShareHub) {
        global.RRShareHub.track("cityclass_short");
        prog.stop();
        await global.RRShareHub.openSheet({
          title: title,
          text: desc,
          url: uploaded.shareUrl,
          imageUrl: uploaded.imageUrl,
          headerTitle: "CityClass 급지 지도 공유"
        });
      } else {
        prog.stop();
      }
    } catch (err) {
      console.warn("[cityclass_share] main failed:", err);
      prog.stop();
    } finally {
      isMainSharing = false;
    }
  }

  // -------------------------------------------------------------------------
  // 2) 시가총액 MAP 공유 (/m/{id}) + 이미지 저장
  // -------------------------------------------------------------------------
  function getTreemapScopeInfo() {
    var sel = document.getElementById("sidogungu_m") || document.getElementById("sidogungu");
    var val = sel ? String(sel.value || "Korea_upper") : "Korea_upper";
    var label = (sel && sel.selectedOptions && sel.selectedOptions[0]) ? sel.selectedOptions[0].text.trim() : "전국 시·도";
    return { scope: val, label: label };
  }

  async function captureElementCanvas(targetEl) {
    if (!targetEl || typeof global.html2canvas !== "function") return null;
    try {
      return await global.html2canvas(targetEl, {
        scale: 1.5,
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false
      });
    } catch (_) {
      return null;
    }
  }

  var isTreemapSharing = false;
  async function shareCityClassTreemap(btnEl, event) {
    if (event && typeof event.stopPropagation === "function") event.stopPropagation();
    if (isTreemapSharing) return;
    isTreemapSharing = true;

    var btn = btnEl || document.getElementById("btnShareTreemap");
    var prog = startPillProgress(btn);
    await waitNextPaint();

    try {
      var info = getTreemapScopeInfo();
      var title = info.label + " 아파트 시가총액 비중";
      var desc = info.label + " 아파트 시가총액 트리맵과 지역별 비중을 한눈에 비교하세요 - 리얼랭커스 CityClass";
      var fallbackUrl = "https://www.realrankus.com/cityclass/";

      prog.set(30);
      var detailEl = document.getElementById("costDetail");
      var capCanvas = await captureElementCanvas(detailEl);
      prog.set(66);

      var blob = await composeCapturedCanvasToOgBlob(
        capCanvas,
        "CityClass 시가총액 MAP",
        info.label + " 아파트 시가총액 비중",
        "지역별 아파트 시가총액 규모 · 비중 한눈에 비교"
      );
      prog.set(82);

      var uploaded = global.RRShareHub
        ? await global.RRShareHub.upload({
            type: "treemap",
            title: title,
            description: desc,
            payload: { mode: "treemap", scope: info.scope },
            imageBlob: blob,
            fallbackUrl: fallbackUrl
          })
        : { ok: false, shareUrl: fallbackUrl, imageUrl: "" };

      prog.set(100);
      if (global.RRShareHub) {
        global.RRShareHub.track("treemap_short");
        prog.stop();
        await global.RRShareHub.openSheet({
          title: title,
          text: desc,
          url: uploaded.shareUrl,
          imageUrl: uploaded.imageUrl,
          headerTitle: "시가총액 MAP 공유"
        });
      } else {
        prog.stop();
      }
    } catch (err) {
      console.warn("[cityclass_share] treemap failed:", err);
      prog.stop();
    } finally {
      isTreemapSharing = false;
    }
  }

  async function captureCityClassTreemap(btnEl, event) {
    if (event && typeof event.stopPropagation === "function") event.stopPropagation();
    var detailEl = document.getElementById("costDetail");
    if (!detailEl || typeof global.html2canvas !== "function") return;
    if (btnEl) btnEl.disabled = true;
    try {
      var info = getTreemapScopeInfo();
      var capCanvas = await captureElementCanvas(detailEl);
      if (!capCanvas) return;
      var dataUrl = capCanvas.toDataURL("image/png");
      var fileName = "리얼랭커스_시가총액MAP_" + info.label.replace(/\s+/g, "_") + ".png";
      if (global.Android && typeof global.Android.saveBase64Image === "function") {
        global.Android.saveBase64Image(dataUrl.split(",")[1], fileName);
      } else {
        var a = document.createElement("a");
        a.href = dataUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      if (typeof global.toastr !== "undefined" && typeof global.toastr.success === "function") {
        global.toastr.success("시가총액 MAP 이미지가 저장되었습니다.");
      }
    } catch (err) {
      console.warn("[cityclass_share] treemap capture failed:", err);
    } finally {
      if (btnEl) btnEl.disabled = false;
    }
  }

  // -------------------------------------------------------------------------
  // 3) 지역별 급지요약 공유 (/cs/{id})
  // -------------------------------------------------------------------------
  function getSummaryScopeInfo() {
    var sidoEl = document.getElementById("summarySido");
    var gunguEl = document.getElementById("summaryGungu");
    var themeEl = document.getElementById("summaryTheme");

    var sido = sidoEl ? String(sidoEl.value || "서울시") : "서울시";
    var gungu = gunguEl ? String(gunguEl.value || "ALL") : "ALL";
    var theme = themeEl ? String(themeEl.value || "menu_select_price") : "menu_select_price";

    var sidoLabel = (sidoEl && sidoEl.selectedOptions && sidoEl.selectedOptions[0]) ? sidoEl.selectedOptions[0].text.trim() : sido;
    var gunguLabel = (gunguEl && gunguEl.selectedOptions && gunguEl.selectedOptions[0]) ? gunguEl.selectedOptions[0].text.trim() : "";
    var areaLabel = (sido === "ALL")
      ? (gungu === "GUNGU" ? "전국 시군구" : "전국 시도별")
      : (gungu === "ALL" ? (sidoLabel + " 전체") : (sidoLabel + " " + gunguLabel));
    var themeLabel = THEME_LABELS[theme] || "#평단가";

    return { sido: sido, gungu: gungu, theme: theme, areaLabel: areaLabel, themeLabel: themeLabel };
  }

  function composeSummaryTableToOgBlob(srcCanvas, titleText, subText) {
    var W = 1200, H = 630;
    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");

    ctx.fillStyle = "#f5f7fa";
    ctx.fillRect(0, 0, W, H);

    // 상단 컴팩트 헤더바 (표 영역을 최대화해 급지표 상단이 크게 보이도록 구성)
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, 92);
    ctx.fillStyle = "#E43B46";
    ctx.fillRect(0, 0, W, 6);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(0, 91, W, 1);

    drawRoundRect(ctx, 28, 28, 174, 34, 17);
    ctx.fillStyle = "#fef2f2";
    ctx.fill();
    ctx.fillStyle = "#E43B46";
    ctx.font = "700 14.5px " + FONT_STACK;
    ctx.fillText("CityClass 급지요약", 46, 50);

    ctx.fillStyle = "#0f172a";
    ctx.font = "800 26px " + FONT_STACK;
    ctx.fillText(String(titleText || "").slice(0, 30), 218, 54);

    if (subText) {
      ctx.textAlign = "right";
      ctx.fillStyle = "#64748b";
      ctx.font = "600 14px " + FONT_STACK;
      ctx.fillText("www.realrankus.com/cityclass", W - 28, 51);
      ctx.textAlign = "left";
    }

    // 실제 급지표의 표 상단을 가로 꽉 차게 상단 정렬(dy=0)로 배치
    var boxX = 24, boxY = 104, boxW = W - 48, boxH = H - 122;
    drawRoundRect(ctx, boxX, boxY, boxW, boxH, 12);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.stroke();

    if (srcCanvas && srcCanvas.width > 0 && srcCanvas.height > 0) {
      ctx.save();
      drawRoundRect(ctx, boxX + 1, boxY + 1, boxW - 2, boxH - 2, 11);
      ctx.clip();
      var scaleW = (boxW - 8) / srcCanvas.width;
      var dw = srcCanvas.width * scaleW;
      var dh = srcCanvas.height * scaleW;
      ctx.drawImage(srcCanvas, boxX + 4, boxY + 4, dw, dh);
      ctx.restore();
    }

    return new Promise(function (resolve) {
      canvas.toBlob(function (b) { resolve(b || null); }, "image/jpeg", 0.90);
    });
  }

  var isSummarySharing = false;
  async function shareCityClassSummary(btnEl, event) {
    if (event && typeof event.stopPropagation === "function") event.stopPropagation();
    if (isSummarySharing) return;
    isSummarySharing = true;

    var btn = btnEl || document.getElementById("btnShareSummary");
    var prog = startPillProgress(btn);
    await waitNextPaint();

    try {
      var info = getSummaryScopeInfo();
      var title = info.areaLabel + " " + info.themeLabel + " 급지표";
      var desc = info.areaLabel + " " + info.themeLabel + " 기준 1급지~하위 급지 분포와 대표 동을 한눈에 비교하세요 - 리얼랭커스";
      var fallbackUrl = "https://www.realrankus.com/cityclass/";

      prog.set(32);
      // 배너를 제외하고 실제 급지표(<table>)의 상단 영역만 직접 캡처
      var tableEl = document.querySelector("#summaryDetail .summary-matrix-table, #summaryDetail .summary-single-table")
        || document.getElementById("summaryDetail");
      var capCanvas = null;
      if (tableEl && typeof global.html2canvas === "function") {
        try {
          var capW = Math.min(Math.max(tableEl.scrollWidth || tableEl.offsetWidth || 960, 680), 1280);
          var capH = Math.min(Math.max(tableEl.scrollHeight || tableEl.offsetHeight || 520, 320), 760);
          capCanvas = await global.html2canvas(tableEl, {
            scale: 1.5,
            useCORS: true,
            backgroundColor: "#ffffff",
            logging: false,
            scrollX: 0,
            scrollY: 0,
            width: capW,
            height: capH,
            windowWidth: capW,
            windowHeight: capH
          });
        } catch (_) {
          capCanvas = await captureElementCanvas(document.getElementById("summaryDetail"));
        }
      }
      prog.set(68);

      var blob = await composeSummaryTableToOgBlob(
        capCanvas,
        info.areaLabel + " (" + info.themeLabel + ")",
        "1급지~8급지 지역별 분포"
      );
      prog.set(84);

      var uploaded = global.RRShareHub
        ? await global.RRShareHub.upload({
            type: "classsummary",
            title: title,
            description: desc,
            payload: { mode: "summary", sido: info.sido, gungu: info.gungu, theme: info.theme },
            imageBlob: blob,
            fallbackUrl: fallbackUrl
          })
        : { ok: false, shareUrl: fallbackUrl, imageUrl: "" };

      prog.set(100);
      if (global.RRShareHub) {
        global.RRShareHub.track("classsummary_short");
        prog.stop();
        await global.RRShareHub.openSheet({
          title: title,
          text: desc,
          url: uploaded.shareUrl,
          imageUrl: uploaded.imageUrl,
          headerTitle: "지역별 급지요약 공유"
        });
      } else {
        prog.stop();
      }
    } catch (err) {
      console.warn("[cityclass_share] summary failed:", err);
      prog.stop();
    } finally {
      isSummarySharing = false;
    }
  }

  // -------------------------------------------------------------------------
  // 3-B) 지역 상세 모달 공유 (/cc/{id}, mode: "region") - 동적 OG 이미지 + 단축 URL
  // -------------------------------------------------------------------------
  function composeRegionModalOgBlob(capCanvas, meta) {
    var W = 1200, H = 630;
    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");

    // 배경
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(0, 0, W, H);

    // 외곽 흰색 카드
    drawRoundRect(ctx, 26, 26, W - 52, H - 52, 20);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#e2e8f0";
    ctx.stroke();

    // 좌측 정보 패널 (x: 56 ~ 630)
    var lx = 58;
    // 배지
    var badgeText = "CityClass 지역 급지 분석";
    ctx.font = "700 15px " + FONT_STACK;
    var bw = Math.max(170, ctx.measureText(badgeText).width + 32);
    drawRoundRect(ctx, lx, 58, bw, 34, 17);
    ctx.fillStyle = "#fef2f2";
    ctx.fill();
    ctx.fillStyle = "#E43B46";
    ctx.fillText(badgeText, lx + 16, 80);

    // 지역명 타이틀
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 38px " + FONT_STACK;
    ctx.fillText(String(meta.dong || "").slice(0, 14), lx, 148);

    ctx.fillStyle = "#475569";
    ctx.font = "600 22px " + FONT_STACK;
    ctx.fillText(String((meta.sido || "") + " " + (meta.gungu || "")).trim().slice(0, 24), lx, 186);

    // 급지 + 테마 배지
    var gradeLabel = String(meta.grade || "");
    ctx.font = "800 20px " + FONT_STACK;
    var gw = Math.max(88, ctx.measureText(gradeLabel).width + 32);
    drawRoundRect(ctx, lx, 214, gw, 40, 20);
    ctx.fillStyle = meta.gradeColor || "#162235";
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(gradeLabel, lx + 16, 241);

    var themeLabel = String(meta.themeLabel || "#평단가");
    ctx.font = "700 18px " + FONT_STACK;
    var tw = Math.max(84, ctx.measureText(themeLabel).width + 28);
    drawRoundRect(ctx, lx + gw + 10, 214, tw, 40, 20);
    ctx.fillStyle = "#e2e8f0";
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.fillText(themeLabel, lx + gw + 24, 240);

    // 상위 퍼센트 강조
    ctx.fillStyle = "#334155";
    ctx.font = "700 22px " + FONT_STACK;
    ctx.fillText("전국 상위", lx, 304);
    ctx.fillStyle = meta.gradeColor || "#E43B46";
    ctx.font = "800 42px " + FONT_STACK;
    ctx.fillText(String(meta.pctText || ""), lx + 104, 308);

    // 핵심 지표 요약 박스
    drawRoundRect(ctx, lx, 340, 540, 176, 14);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.stroke();

    var rows = [
      { k: "평균 평단가", v: meta.priceText || "-" },
      { k: "시가총액", v: meta.capText || "-" },
      { k: "규모", v: meta.scaleText || "-" }
    ];
    for (var ri = 0; ri < rows.length; ri++) {
      var ry = 384 + ri * 50;
      ctx.fillStyle = "#64748b";
      ctx.font = "600 18px " + FONT_STACK;
      ctx.fillText(rows[ri].k, lx + 22, ry);
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 21px " + FONT_STACK;
      ctx.textAlign = "right";
      ctx.fillText(rows[ri].v, lx + 518, ry);
      ctx.textAlign = "left";
      if (ri < rows.length - 1) {
        ctx.strokeStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.moveTo(lx + 20, ry + 18);
        ctx.lineTo(lx + 520, ry + 18);
        ctx.stroke();
      }
    }

    // 푸터 (중간점 미사용)
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 15px " + FONT_STACK;
    ctx.fillText("www.realrankus.com/cityclass | 전국 동별 아파트 급지 분석", lx, H - 52);

    // 우측 캡처 카드 영역 (x: 636 ~ 1144, y: 50 ~ 580)
    var rx = 636, ry0 = 50, rw = 508, rh = 530;
    drawRoundRect(ctx, rx, ry0, rw, rh, 14);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (capCanvas && capCanvas.width > 0 && capCanvas.height > 0) {
      ctx.save();
      drawRoundRect(ctx, rx + 2, ry0 + 2, rw - 4, rh - 4, 12);
      ctx.clip();
      var scale = Math.min((rw - 12) / capCanvas.width, (rh - 12) / capCanvas.height);
      var dw = capCanvas.width * scale;
      var dh = capCanvas.height * scale;
      var dx = rx + (rw - dw) / 2;
      var dy = ry0 + (rh - dh) / 2;
      ctx.drawImage(capCanvas, dx, dy, dw, dh);
      ctx.restore();
    }

    return new Promise(function (resolve) {
      canvas.toBlob(function (b) { resolve(b || null); }, "image/jpeg", 0.90);
    });
  }

  var isRegionModalSharing = false;
  async function shareCityClassRegion(btnEl, index, event) {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    if (isRegionModalSharing) return;
    isRegionModalSharing = true;

    var origHtml = btnEl ? btnEl.innerHTML : "";
    if (btnEl) {
      btnEl.innerHTML = "<div class='spinner-border spinner-border-sm text-white' role='status'></div>";
      btnEl.style.pointerEvents = "none";
    }

    try {
      var rows = global.region_class;
      var item = (Array.isArray(rows) && rows[index]) ? rows[index] : null;
      if (!item) return;

      var activeMenu = global.menuSelection || "menu_select_price";
      var sido = item["시도"] || "";
      var gungu = item["군구"] || "";
      var dong = item["읍면동"] || "";
      var pctKey = THEME_PCT_KEYS[activeMenu] || "평단가_백분률";
      var themeLabel = THEME_LABELS[activeMenu] || "#평단가";
      var pctVal = Number(item[pctKey]);
      if (isNaN(pctVal)) pctVal = 0;
      var pctText = (typeof global.setPercentage === "function") ? global.setPercentage(pctVal) : (pctVal.toFixed(2) + "%");

      var grade = "8급지", gradeColor = "#777777";
      if (activeMenu === "menu_select_price") {
        if (pctVal < 0.1) { grade = "특1급지"; gradeColor = "#800000"; }
        else if (pctVal < 0.5) { grade = "특2급지"; gradeColor = "#991111"; }
        else if (pctVal < 1.0) { grade = "특3급지"; gradeColor = "#B22222"; }
        else if (pctVal < 5.0) { grade = "1급지"; gradeColor = "#CC3333"; }
        else if (pctVal < 10.0) { grade = "2급지"; gradeColor = "#1D2F4A"; }
        else if (pctVal < 20.0) { grade = "3급지"; gradeColor = "#2B4976"; }
        else if (pctVal < 30.0) { grade = "4급지"; gradeColor = "#2B4976"; }
        else if (pctVal < 40.0) { grade = "5급지"; gradeColor = "#3A63A3"; }
        else if (pctVal < 50.0) { grade = "6급지"; gradeColor = "#4170B9"; }
        else if (pctVal < 70.0) { grade = "7급지"; gradeColor = "#555555"; }
      } else {
        if (pctVal < 5.0) { grade = "1급지"; gradeColor = "#CC3333"; }
        else if (pctVal < 10.0) { grade = "2급지"; gradeColor = "#1D2F4A"; }
        else if (pctVal < 20.0) { grade = "3급지"; gradeColor = "#2B4976"; }
        else if (pctVal < 30.0) { grade = "4급지"; gradeColor = "#2B4976"; }
        else if (pctVal < 40.0) { grade = "5급지"; gradeColor = "#3A63A3"; }
        else if (pctVal < 50.0) { grade = "6급지"; gradeColor = "#4170B9"; }
        else if (pctVal < 70.0) { grade = "7급지"; gradeColor = "#555555"; }
      }

      var pyeong = Math.round(Number(item["평단가"]) || 0);
      var totalAmt = Math.round(Number(item["총액"]) || 0) * 100000000;
      var capText = (typeof global.setPrice === "function") ? ("약 " + global.setPrice(totalAmt)) : "-";
      var complexNum = Number(item["단지수"]) || 0;
      var houseNum = Number(item["세대수"]) || 0;
      var priceText = "평당 " + pyeong.toLocaleString() + "만원";
      var scaleText = complexNum.toLocaleString() + "개 단지 / " + houseNum.toLocaleString() + "세대";

      var capCanvas = (typeof global.captureRegionModalCanvas === "function")
        ? await global.captureRegionModalCanvas(index, { withWatermark: false, scale: 2 })
        : null;

      var ogBlob = await composeRegionModalOgBlob(capCanvas, {
        sido: sido,
        gungu: gungu,
        dong: dong,
        grade: grade,
        gradeColor: gradeColor,
        themeLabel: themeLabel,
        pctText: pctText,
        priceText: priceText,
        capText: capText,
        scaleText: scaleText
      });

      var title = sido + " " + gungu + " " + dong + " " + grade + " (" + themeLabel + ")";
      var desc = "전국 상위 " + pctText + " | " + priceText + " | 시가총액 " + capText + " - 리얼랭커스 CityClass";
      var fallbackUrl = "https://www.realrankus.com/cityclass/";

      var uploaded = global.RRShareHub
        ? await global.RRShareHub.upload({
            type: "cityclass",
            title: title,
            description: desc,
            payload: {
              mode: "region",
              theme: activeMenu,
              sido: sido,
              gungu: gungu,
              dong: dong,
              idx: index
            },
            imageBlob: ogBlob,
            fallbackUrl: fallbackUrl
          })
        : { ok: false, shareUrl: fallbackUrl, imageUrl: "" };

      var shareBody =
        "CityClass " + themeLabel + " 급지 분석\n" +
        sido + " " + gungu + " " + dong + "\n\n" +
        "급지: " + grade + " (상위 " + pctText + ")\n" +
        "평균 평단가: " + priceText + "\n" +
        "시가총액: " + capText + "\n" +
        "규모: " + scaleText + "\n\n" +
        uploaded.shareUrl;

      if (global.RRShareHub) {
        global.RRShareHub.track("cityclass_short");
        await global.RRShareHub.openSheet({
          title: title,
          text: shareBody,
          url: uploaded.shareUrl,
          imageUrl: uploaded.imageUrl,
          headerTitle: "지역 급지 분석 공유"
        });
      }
    } catch (err) {
      console.warn("[cityclass_share] region modal share failed:", err);
    } finally {
      if (btnEl) {
        btnEl.innerHTML = origHtml;
        btnEl.style.pointerEvents = "";
      }
      isRegionModalSharing = false;
    }
  }

  // -------------------------------------------------------------------------
  // 4) 공유 링크(/cc/{id}, /m/{id}, /cs/{id}) 진입 시 초기화 완료 후 자연 복원
  // -------------------------------------------------------------------------
  var sharedApplied = false;

  function consumeSharedCityClassPayload() {
    if (global.__SHARED_CITYCLASS__ && typeof global.__SHARED_CITYCLASS__ === "object") {
      return global.__SHARED_CITYCLASS__;
    }
    try {
      var raw = sessionStorage.getItem("rr_shared_cityclass_pending");
      if (raw) {
        sessionStorage.removeItem("rr_shared_cityclass_pending");
        return JSON.parse(raw);
      }
    } catch (_) {}
    return null;
  }

  function applyPendingCityClassShare() {
    if (sharedApplied) return;
    var sp = consumeSharedCityClassPayload();
    if (!sp) return;
    sharedApplied = true;

    var mode = sp.mode || sp.type || "map";

    if (mode === "treemap") {
      var openSharedTreemap = function () {
        var selId = global.isMobile ? "#sidogungu_m" : "#sidogungu";
        if (sp.scope && global.$ && global.$(selId).length) {
          global.$(selId).val(sp.scope);
        }
        if (typeof global.showCostsum === "function") {
          global.showCostsum();
        }
      };
      if (typeof global.loadAuxiliaryDataInBackground === "function" && !global.auxDataLoaded) {
        global.loadAuxiliaryDataInBackground().then(function () {
          setTimeout(openSharedTreemap, 120);
        });
      } else {
        setTimeout(openSharedTreemap, 120);
      }
      return;
    }

    if (mode === "summary" || mode === "classsummary") {
      var openSharedSummary = function () {
        if (typeof global.showClassSummary !== "function") return;
        global.showClassSummary();
        if (global.$) {
          if (sp.sido && global.$("#summarySido").length) {
            global.$("#summarySido").val(sp.sido);
            if (typeof global.populateSummaryGunguDropdown === "function") {
              global.populateSummaryGunguDropdown();
            }
          }
          if (sp.gungu && global.$("#summaryGungu").length) {
            global.$("#summaryGungu").val(sp.gungu);
          }
          if (sp.theme && global.$("#summaryTheme").length) {
            global.$("#summaryTheme").val(sp.theme);
          }
          if (typeof global.renderClassSummary === "function") {
            global.renderClassSummary();
          }
        }
      };
      setTimeout(openSharedSummary, 160);
      return;
    }

    if (mode === "region") {
      var openSharedRegion = function () {
        var rows = global.region_class;
        if (!Array.isArray(rows) || !rows.length) return;
        var targetIdx = -1;
        for (var i = 0; i < rows.length; i++) {
          if (rows[i] && rows[i]["시도"] === sp.sido && rows[i]["군구"] === sp.gungu && rows[i]["읍면동"] === sp.dong) {
            targetIdx = i;
            break;
          }
        }
        if (targetIdx < 0 && Number.isInteger(sp.idx) && rows[sp.idx]) {
          targetIdx = sp.idx;
        }
        if (targetIdx < 0) return;
        var row = rows[targetIdx];
        if (global.map && global.naver && global.naver.maps && row.lat && row.lng) {
          try {
            global.map.setCenter(new global.naver.maps.LatLng(Number(row.lat), Number(row.lng)));
          } catch (_) {}
        }
        if (typeof global.showRegionInfo === "function") {
          global.showRegionInfo(targetIdx, sp.theme || "menu_select_price");
        }
      };

      var applyThemeThenOpen = function () {
        if (sp.theme && sp.theme !== "menu_select_price") {
          var radio = document.getElementById(sp.theme);
          if (radio) {
            radio.checked = true;
            if (typeof global.change_menu === "function") {
              global.change_menu(radio);
            }
          }
        }
        setTimeout(openSharedRegion, 220);
      };

      if (sp.theme && sp.theme !== "menu_select_price" && typeof global.loadAuxiliaryDataInBackground === "function" && !global.auxDataLoaded) {
        global.loadAuxiliaryDataInBackground().then(applyThemeThenOpen);
      } else {
        applyThemeThenOpen();
      }
      return;
    }

    // mode === "map" | "cityclass"
    if (sp.theme && sp.theme !== "menu_select_price") {
      var applyTheme = function () {
        var radio = document.getElementById(sp.theme);
        if (radio) {
          radio.checked = true;
          if (typeof global.change_menu === "function") {
            global.change_menu(radio);
          }
        }
      };
      if (typeof global.loadAuxiliaryDataInBackground === "function" && !global.auxDataLoaded) {
        global.loadAuxiliaryDataInBackground().then(applyTheme);
      } else {
        applyTheme();
      }
    }
  }

  global.shareCityClassView = shareCityClassView;
  global.shareCityClassTreemap = shareCityClassTreemap;
  global.captureCityClassTreemap = captureCityClassTreemap;
  global.shareCityClassSummary = shareCityClassSummary;
  global.shareCityClassRegion = shareCityClassRegion;
  global.applyPendingCityClassShare = applyPendingCityClassShare;
})(window);
