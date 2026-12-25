/**
 * [2026-12-26] Price / Theme / OP 단지 상세 모달 공용 스냅샷 캡처 모듈
 * - 버튼 디자인 및 동작: 리얼랭커스 본 서비스(#baseModal .base-modal-capture-btn / captureBaseModalDetail)와 100% 동일
 * - 딥클론 스테이지 방식: 헤더(닫기 X 제거) + 본문 카드(Chart.js 캔버스 PNG 변환, 스크롤 영역 펼침, CORS 타일 지도 카드 제외) + 상/하단 워터마크 합성
 */
(function (global) {
  function injectCaptureBtnStyles() {
    if (document.getElementById("rrModalCaptureBtnStyle")) return;
    var style = document.createElement("style");
    style.id = "rrModalCaptureBtnStyle";
    style.textContent =
      ".base-modal-capture-btn{"
      + "display:inline-flex;align-items:center;justify-content:center;justify-self:center;flex-shrink:0;"
      + "width:36px;height:36px;min-width:36px;min-height:36px;border-radius:10px;"
      + "background-color:#fff1f2;border:1px solid #fecdd3;color:#e43b46;font-size:14px;"
      + "box-shadow:0 1px 2px rgba(228,59,70,0.08);cursor:pointer;user-select:none;"
      + "-webkit-tap-highlight-color:transparent;"
      + "transition:background-color 0.15s ease,border-color 0.15s ease,color 0.15s ease,transform 0.12s ease,box-shadow 0.15s ease;"
      + "}"
      + ".base-modal-capture-btn:hover{"
      + "background-color:#ffe4e6;border-color:#fda4af;color:#be123c;"
      + "box-shadow:0 3px 8px rgba(228,59,70,0.14);"
      + "}"
      + ".base-modal-capture-btn:active{"
      + "background-color:#e43b46;border-color:#e43b46;color:#ffffff;transform:scale(0.93);"
      + "}"
      + ".base-modal-capture-btn.is-capturing{pointer-events:none;cursor:default;transform:none;}"
      + ".base-modal-capture-btn .base-modal-capture-spinner{width:15px;height:15px;border-width:2px;color:currentColor;}";
    document.head.appendChild(style);
  }

  injectCaptureBtnStyles();

  async function captureServiceModalDetail(btnEl, event, opts) {
    if (event) {
      if (event.stopPropagation) event.stopPropagation();
      if (event.preventDefault) event.preventDefault();
    }
    if (!btnEl || btnEl.getAttribute("data-capturing") === "true") return;
    if (typeof html2canvas === "undefined") {
      alert("이미지 저장 라이브러리를 불러오는 중입니다. 잠시 후 다시 시도해 주세요.");
      return;
    }

    opts = opts || {};
    var modalId = opts.modalId || "baseModal";
    var serviceLabel = opts.serviceLabel || "리얼랭커스";
    var filePrefix = opts.filePrefix || "리얼랭커스";
    var headerSubLabel = opts.headerSubLabel || "단지 상세 분석";

    var modalRoot = document.getElementById(modalId);
    if (!modalRoot) return;
    var liveModalContent = modalRoot.querySelector(".modal-content");
    var liveHeader = modalRoot.querySelector(".modal-header");
    var liveBody = modalRoot.querySelector(".modal-body");
    if (!liveModalContent || !liveHeader || !liveBody) return;

    var originalBtnHtml = btnEl.innerHTML;
    btnEl.setAttribute("data-capturing", "true");
    btnEl.classList.add("is-capturing");
    btnEl.innerHTML = '<div class="spinner-border spinner-border-sm base-modal-capture-spinner" role="status" aria-label="저장 중"></div>';

    var stageWrap = null;
    try {
      await new Promise(function (resolve) {
        window.requestAnimationFrame(function () {
          setTimeout(resolve, 45);
        });
      });

      var contentRect = liveModalContent.getBoundingClientRect();
      var contentWidth = Math.round(contentRect.width);
      if (!contentWidth || contentWidth < 260) {
        contentWidth = Math.min(window.innerWidth - 16, 480);
      }

      stageWrap = document.createElement("div");
      stageWrap.id = "rrServiceModalCaptureStage";
      stageWrap.style.cssText =
        "position:fixed; left:-10000px; top:0; width:" + contentWidth + "px; " +
        "background-color:#eef2f6; z-index:-1; pointer-events:none; overflow:visible; box-sizing:border-box;";

      // 실제 모달 ID를 유지한 래퍼에 넣어 #baseModal / #exampleModal CSS가 100% 동일하게 적용되도록 보장
      var stageShell = document.createElement("div");
      stageShell.id = modalId;
      stageShell.className = "modal show";
      stageShell.style.cssText =
        "position:static; display:block; width:100%; height:auto; overflow:visible; background:transparent;";

      var stageContent = document.createElement("div");
      stageContent.className = "modal-content";
      stageContent.style.cssText =
        "width:100%; border:none; border-radius:0; box-shadow:none; background-color:#eef2f6; overflow:visible;";

      // 1. 헤더 복제 (닫기 X 제거)
      var clonedHeader = liveHeader.cloneNode(true);
      clonedHeader.querySelectorAll(".btn-close").forEach(function (el) { el.remove(); });
      stageContent.appendChild(clonedHeader);

      // 2. 본문 복제
      var clonedBody = liveBody.cloneNode(true);
      clonedBody.removeAttribute("id");
      clonedBody.style.cssText =
        "padding:10px 10px 6px 10px; overflow:visible; max-height:none; height:auto; background-color:#eef2f6;";

      // 캡처 제외 요소 제거 (가격예측 배너, html2canvas-ignore, CORS 타일 지도 카드)
      clonedBody.querySelectorAll('[data-html2canvas-ignore="true"], .baseModalPredTopBanner').forEach(function (el) {
        el.remove();
      });
      clonedBody.querySelectorAll("#detail_map, #part_map_wrap").forEach(function (mapEl) {
        var parentCard = mapEl.closest(".card");
        if (parentCard && parentCard.parentNode) {
          parentCard.remove();
        } else if (mapEl.parentNode) {
          mapEl.remove();
        }
      });

      // 스크롤 제한 영역 펼치기 (테이블/평형 리스트 전체 캡처)
      clonedBody.querySelectorAll(".table-responsive, .card-wrapper").forEach(function (el) {
        el.style.maxHeight = "none";
        el.style.height = "auto";
        el.style.overflow = "visible";
      });

      // 원본 Chart.js <canvas> -> 고해상도 <img> 치환
      var pendingImages = [];
      var origCanvases = liveBody.querySelectorAll("canvas");
      var cloneCanvases = clonedBody.querySelectorAll("canvas");
      for (var i = 0; i < origCanvases.length && i < cloneCanvases.length; i++) {
        var origC = origCanvases[i];
        var cloneC = cloneCanvases[i];
        cloneC.removeAttribute("id");
        if (origC.width > 0 && origC.height > 0) {
          try {
            var dataUrl = origC.toDataURL("image/png");
            if (dataUrl && dataUrl !== "data:,") {
              var cRect = origC.getBoundingClientRect();
              var cssW = cRect.width > 0 ? cRect.width : (origC.clientWidth || origC.width);
              var cssH = cRect.height > 0 ? cRect.height : (origC.clientHeight || origC.height);
              var img = document.createElement("img");
              img.src = dataUrl;
              img.style.cssText =
                "display:block; width:" + cssW + "px; height:" + cssH + "px; max-width:100%; margin:0 auto;";
              cloneC.parentNode.replaceChild(img, cloneC);
              pendingImages.push(new Promise(function (res) {
                if (img.complete) res();
                else { img.onload = res; img.onerror = res; }
              }));
            }
          } catch (cErr) {
            console.warn("차트 캔버스 복제 경고:", cErr);
          }
        }
      }

      stageContent.appendChild(clonedBody);
      stageShell.appendChild(stageContent);
      stageWrap.appendChild(stageShell);
      document.body.appendChild(stageWrap);

      if (pendingImages.length > 0) {
        await Promise.all(pendingImages);
      }
      if (document.fonts && document.fonts.ready) {
        try { await document.fonts.ready; } catch (_) {}
      }

      var captureW = Math.ceil(stageWrap.scrollWidth || contentWidth);
      var captureH = Math.ceil(stageWrap.scrollHeight || 600);
      var baseScale = Math.min(window.devicePixelRatio || 2, 2);
      var maxCanvasDim = 14000;
      var maxCanvasArea = 16000000;
      var scaleByDim = Math.min(maxCanvasDim / captureW, maxCanvasDim / captureH);
      var scaleByArea = Math.sqrt(maxCanvasArea / (captureW * captureH));
      var captureScale = Math.max(1, Math.min(baseScale, scaleByDim, scaleByArea));

      var capturedCanvas = await html2canvas(stageWrap, {
        scale: captureScale,
        width: captureW,
        height: captureH,
        windowWidth: Math.max(window.innerWidth || captureW, captureW),
        windowHeight: captureH,
        x: 0,
        y: 0,
        scrollX: 0,
        scrollY: 0,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#eef2f6",
        logging: false,
        ignoreElements: function (el) {
          if (!el) return false;
          if (el === stageWrap || stageWrap.contains(el) || el.contains(stageWrap)) return false;
          var tag = el.tagName;
          if (tag === "STYLE" || tag === "LINK" || tag === "HEAD") return false;
          if (el.parentElement === document.body) return true;
          return false;
        }
      });

      if (!capturedCanvas || capturedCanvas.width <= 0 || capturedCanvas.height <= 0) {
        throw new Error("캡처 캔버스 생성 실패");
      }

      // 상/하단 리얼랭커스 워터마크 합성 (본 서비스 동일 규격)
      var now = new Date();
      var pad2 = function (n) { return String(n).padStart(2, "0"); };
      var yyyy = String(now.getFullYear());
      var mm = pad2(now.getMonth() + 1);
      var dd = pad2(now.getDate());
      var hh = pad2(now.getHours());
      var mi = pad2(now.getMinutes());
      var ss = pad2(now.getSeconds());
      var captureDateTimeStr = yyyy + ". " + mm + ". " + dd + ". " + hh + ":" + mi + ":" + ss;

      var realScale = (capturedCanvas.width / captureW) || captureScale;
      var headerHeight = Math.round(32 * realScale);
      var footerHeight = Math.round(36 * realScale);

      var finalCanvas = document.createElement("canvas");
      finalCanvas.width = capturedCanvas.width;
      finalCanvas.height = capturedCanvas.height + headerHeight + footerHeight;

      var ctx = finalCanvas.getContext("2d");
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);

      var padX = 10 * realScale;
      var fontFamily = '"Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

      // 상단 타이틀 바
      var headerTitle = yyyy + "년 " + mm + "월 " + dd + "일 " + headerSubLabel + " | " + serviceLabel;
      ctx.font = "600 " + (11.5 * realScale) + "px " + fontFamily;
      ctx.fillStyle = "#64748b";
      ctx.textBaseline = "top";
      ctx.fillText(headerTitle, padX, 10 * realScale);

      ctx.beginPath();
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1 * realScale;
      ctx.moveTo(0, headerHeight - 0.5 * realScale);
      ctx.lineTo(finalCanvas.width, headerHeight - 0.5 * realScale);
      ctx.stroke();

      // 본문 이미지
      ctx.drawImage(capturedCanvas, 0, headerHeight);

      // 하단 점선 구분선
      var lineY = headerHeight + capturedCanvas.height + 2 * realScale;
      ctx.beginPath();
      ctx.setLineDash([4 * realScale, 3 * realScale]);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1 * realScale;
      ctx.moveTo(padX, lineY);
      ctx.lineTo(finalCanvas.width - padX, lineY);
      ctx.stroke();
      ctx.setLineDash([]);

      // 하단 좌측 캡처 시각
      ctx.font = (8 * realScale) + "px " + fontFamily;
      ctx.fillStyle = "#94a3b8";
      ctx.textBaseline = "top";
      ctx.fillText("Captured at", padX, lineY + 7 * realScale);
      ctx.fillText(captureDateTimeStr, padX, lineY + 17 * realScale);

      // 하단 우측 브랜드 워터마크
      var brandLabel = serviceLabel;
      var fontBrand = "bold " + (11 * realScale) + "px " + fontFamily;
      var fontSep = (10 * realScale) + "px " + fontFamily;
      var fontDomain = (11 * realScale) + "px " + fontFamily;

      ctx.font = fontDomain;
      var domainWidth = ctx.measureText("realrankus.com").width;
      ctx.font = fontSep;
      var sepWidth = ctx.measureText("|").width;
      ctx.font = fontBrand;
      var brandWidth = ctx.measureText(brandLabel).width;

      var totalRightWidth = brandWidth + (4 * realScale) + sepWidth + (4 * realScale) + domainWidth;
      var rightStartX = finalCanvas.width - padX - totalRightWidth;
      var textY = lineY + 11 * realScale;

      ctx.font = fontBrand;
      ctx.fillStyle = "#E43B46";
      ctx.fillText(brandLabel, rightStartX, textY);

      ctx.font = fontSep;
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText("|", rightStartX + brandWidth + 4 * realScale, textY);

      ctx.font = fontDomain;
      ctx.fillStyle = "#64748b";
      ctx.fillText("realrankus.com", rightStartX + brandWidth + 4 * realScale + sepWidth + 4 * realScale, textY);

      var titleEl = liveHeader.querySelector(".popupTitle h1") || liveHeader.querySelector(".popupTitle");
      var rawAptName = (titleEl && titleEl.textContent) ? titleEl.textContent : "단지";
      var safeAptName = String(rawAptName).trim().replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, "_");
      var filename = filePrefix + "_" + safeAptName + "_" + yyyy + mm + dd + "_" + hh + mi + ss + ".png";

      var base64Data = finalCanvas.toDataURL("image/png");
      if (!base64Data || base64Data.length < 200 || base64Data === "data:,") {
        throw new Error("빈 이미지 데이터 생성");
      }

      if (window.Android && typeof window.Android.downloadImage === "function") {
        window.Android.downloadImage(base64Data, filename);
      } else if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.downloadImage) {
        window.webkit.messageHandlers.downloadImage.postMessage({ data: base64Data, filename: filename });
      } else {
        var link = document.createElement("a");
        link.download = filename;
        link.href = base64Data;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err) {
      console.error("모달 스냅샷 캡처 실패:", err);
      alert("이미지 저장 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      if (stageWrap && stageWrap.parentNode) {
        stageWrap.parentNode.removeChild(stageWrap);
      }
      btnEl.innerHTML = originalBtnHtml;
      btnEl.classList.remove("is-capturing");
      btnEl.removeAttribute("data-capturing");
    }
  }

  global.captureServiceModalDetail = captureServiceModalDetail;
})(window);
