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

  // -------------------------------------------------------------------------
  // 1) CityClass 메인 급지지도 공유 (/cc/{id})
  // -------------------------------------------------------------------------
  function buildCityClassMainOgBlob(themeKey, themeLabel) {
    var W = 1200, H = 630;
    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");

    drawOgFrame(
      ctx,
      W,
      H,
      "리얼랭커스 CityClass",
      "전국 동별 아파트 급지 지도 (" + themeLabel + ")",
      "상위 퍼센티지 기반 전국 아파트 입지 · 평단가 급지 랭킹"
    );

    var list = (typeof global.region_class !== "undefined" && Array.isArray(global.region_class)) ? global.region_class : [];
    var pctKey = THEME_PCT_KEYS[themeKey] || "평단가_백분률";
    var topRows = list
      .filter(function (r) { return r && r[pctKey] != null && isFinite(Number(r[pctKey])); })
      .slice()
      .sort(function (a, b) { return Number(a[pctKey]) - Number(b[pctKey]); })
      .slice(0, 6);

    var cardW = (W - 112 - 20) / 2;
    var cardH = 104;
    var badgeColors = ["#7c3aed", "#dc2626", "#ea580c", "#d97706", "#059669", "#2563eb"];

    for (var i = 0; i < topRows.length; i++) {
      var row = topRows[i];
      var col = i % 2;
      var rIdx = Math.floor(i / 2);
      var cx = 56 + col * (cardW + 20);
      var cy = 194 + rIdx * (cardH + 14);

      drawRoundRect(ctx, cx, cy, cardW, cardH, 14);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.stroke();

      // 순위 배지
      drawRoundRect(ctx, cx + 18, cy + 28, 46, 46, 12);
      ctx.fillStyle = badgeColors[i % badgeColors.length];
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 20px " + FONT_STACK;
      ctx.textAlign = "center";
      ctx.fillText(String(i + 1), cx + 41, cy + 59);
      ctx.textAlign = "left";

      var dongName = String(row["동"] || row["지역명"] || "");
      var regionSub = (String(row["시도"] || "") + " " + String(row["군구"] || "")).trim();
      ctx.fillStyle = "#0f172a";
      ctx.font = "800 22px " + FONT_STACK;
      ctx.fillText(dongName.slice(0, 14), cx + 80, cy + 48);

      ctx.fillStyle = "#64748b";
      ctx.font = "600 15px " + FONT_STACK;
      ctx.fillText(regionSub.slice(0, 22), cx + 80, cy + 78);

      var pctVal = Number(row[pctKey]);
      var pctTxt = "상위 " + (pctVal <= 0.1 ? "0.1" : pctVal.toFixed(1)) + "%";
      ctx.textAlign = "right";
      ctx.fillStyle = "#E43B46";
      ctx.font = "800 20px " + FONT_STACK;
      ctx.fillText(pctTxt, cx + cardW - 20, cy + 58);
      ctx.textAlign = "left";
    }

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

    try {
      var themeKey = (typeof global.menuSelection === "string" && global.menuSelection) ? global.menuSelection : "menu_select_price";
      var themeLabel = THEME_LABELS[themeKey] || "#평단가";
      var reg = (typeof global.selectedRegion === "string" && global.selectedRegion) ? global.selectedRegion : "Korea";
      var sub = (typeof global.selectedSubRegion === "string" && global.selectedSubRegion) ? global.selectedSubRegion : "1000000000_Korea";

      var title = "[CityClass] 전국 동별 아파트 급지 지도 (" + themeLabel + ")";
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

    try {
      var info = getTreemapScopeInfo();
      var title = "[시가총액 MAP] " + info.label + " 아파트 시가총액 비중";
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

  var isSummarySharing = false;
  async function shareCityClassSummary(btnEl, event) {
    if (event && typeof event.stopPropagation === "function") event.stopPropagation();
    if (isSummarySharing) return;
    isSummarySharing = true;

    var btn = btnEl || document.getElementById("btnShareSummary");
    var prog = startPillProgress(btn);

    try {
      var info = getSummaryScopeInfo();
      var title = "[급지요약] " + info.areaLabel + " " + info.themeLabel + " 급지표";
      var desc = info.areaLabel + " " + info.themeLabel + " 기준 1급지~하위 급지 분포와 대표 동을 한눈에 비교하세요 - 리얼랭커스";
      var fallbackUrl = "https://www.realrankus.com/cityclass/";

      prog.set(32);
      var detailEl = document.getElementById("summaryDetail");
      var capCanvas = await captureElementCanvas(detailEl);
      prog.set(68);

      var blob = await composeCapturedCanvasToOgBlob(
        capCanvas,
        "CityClass 지역별 급지요약",
        info.areaLabel + " (" + info.themeLabel + ")",
        "1급지~8급지 지역별 분포 및 대표 동 한눈에 비교"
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
  global.applyPendingCityClassShare = applyPendingCityClassShare;
})(window);
