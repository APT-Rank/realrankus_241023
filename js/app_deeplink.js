/*
 * [RealRankus 업데이트 이력 (2026-12-14 ~ 2026-12-15)]
 * - 2026-12-14: 리얼플래너·리얼fly맵·3D 평면도 공유 링크 공용 모바일 앱 딥링크 및 미설치 웹(?web=1) 안전 폴백 모듈 통합
 * - 2026-12-15: BIZ·CityClass·레이더맵 딥링크 확장 및 공유 링크 앱 진입 시 Back 버튼 앱 종료 방지 → 해당 단지/지역 중심 홈화면 이동 가드 추가
 */
(function () {
  "use strict";
  try {
    var params = new URLSearchParams(window.location.search || "");
    if (params.get("embed") === "1" || params.get("embedded") === "1") return;

    // 1) 서비스별 공유 진입 감지 및 앱 호환 쿼리 + Back 이동 대상 홈 URL 계산
    var query = "";
    var isSharedEntry = false;
    var backHomeUrl = "";
    var siteOrigin = "https://www.realrankus.com";

    var sharedRp = window.__SHARED_REALPLANNER__ || null;
    var sharedFly = window.__SHARED_FLY3D__ || null;
    var sharedFp = window.__SHARED_FLOORPLAN__ || null;
    var sharedRadar = window.__SHARED_RADAR__ || null;
    var sharedBiz = window.__SHARED_BIZ__ || null;
    var sharedCc = window.__SHARED_CITYCLASS__ || null;

    if (params.get("share") === "1" || (sharedRp && Array.isArray(sharedRp.codes) && sharedRp.codes.length > 0)) {
      isSharedEntry = true;
      var rawShareQuery = (window.location.search || "").replace(/^\?/, "");
      var firstRpCode = "";
      if (sharedRp && Array.isArray(sharedRp.codes) && sharedRp.codes.length > 0) {
        firstRpCode = String(sharedRp.codes[0] || "").trim();
      } else if (params.get("c")) {
        firstRpCode = String(params.get("c")).split(",")[0].trim();
      }
      if (!rawShareQuery && sharedRp && Array.isArray(sharedRp.codes)) {
        rawShareQuery =
          "share=1" +
          "&c=" + encodeURIComponent(sharedRp.codes.join(",")) +
          "&d=" + (sharedRp.d !== 0 ? "1" : "0") +
          "&v=" + (sharedRp.v === 1 ? "1" : "0") +
          "&m=" + (sharedRp.m === "a" ? "a" : "m") +
          (sharedRp.r ? "&r=" + encodeURIComponent(sharedRp.r) : "");
      }
      query = "?rpShare=" + encodeURIComponent(rawShareQuery);
      backHomeUrl = firstRpCode
        ? (siteOrigin + "/?focusCode=" + encodeURIComponent(firstRpCode))
        : (siteOrigin + "/");
    } else if (sharedFly && sharedFly.code) {
      isSharedEntry = true;
      query = "?flyCode=" + encodeURIComponent(sharedFly.code) + (sharedFly.region ? "&flyRegion=" + encodeURIComponent(sharedFly.region) : "");
      backHomeUrl = siteOrigin + "/?focusCode=" + encodeURIComponent(sharedFly.code);
    } else if ((sharedFp && sharedFp.code) || (location.pathname.indexOf("/floorplan3d") > -1 && params.get("code"))) {
      isSharedEntry = true;
      var fpCode = (sharedFp && sharedFp.code) ? sharedFp.code : params.get("code");
      var fpType = (sharedFp && sharedFp.type) ? sharedFp.type : (params.get("type") || "");
      query = "?fpCode=" + encodeURIComponent(fpCode) + (fpType ? "&fpType=" + encodeURIComponent(fpType) : "");
      backHomeUrl = siteOrigin + "/?focusCode=" + encodeURIComponent(fpCode);
    } else if (sharedRadar && (sharedRadar.code || sharedRadar.id)) {
      isSharedEntry = true;
      var rdCode = String(sharedRadar.code || "").trim();
      query = rdCode ? ("?radarCode=" + encodeURIComponent(rdCode)) : "";
      backHomeUrl = rdCode
        ? (siteOrigin + "/?focusCode=" + encodeURIComponent(rdCode))
        : (siteOrigin + "/");
    } else if (sharedBiz && (sharedBiz.id || sharedBiz.reg)) {
      isSharedEntry = true;
      var bReg = String(sharedBiz.reg || "").trim();
      var bSub = String(sharedBiz.sub || "").trim();
      query = "?bizReg=" + encodeURIComponent(bReg || "Korea")
        + (bSub ? "&bizSub=" + encodeURIComponent(bSub) : "");
      backHomeUrl = (bReg && bReg !== "Korea")
        ? (siteOrigin + "/?reg=" + encodeURIComponent(bReg) + (bSub ? "&sub=" + encodeURIComponent(bSub) : ""))
        : (siteOrigin + "/");
    } else if (sharedCc && (sharedCc.id || sharedCc.mode || sharedCc.reg)) {
      isSharedEntry = true;
      var cReg = String(sharedCc.reg || "").trim();
      var cSub = String(sharedCc.sub || "").trim();
      query = "?ccMode=" + encodeURIComponent(sharedCc.mode || sharedCc.type || "cityclass")
        + (cReg ? "&ccReg=" + encodeURIComponent(cReg) : "");
      backHomeUrl = (cReg && cReg !== "Korea")
        ? (siteOrigin + "/?reg=" + encodeURIComponent(cReg) + (cSub ? "&sub=" + encodeURIComponent(cSub) : ""))
        : (siteOrigin + "/");
    }

    if (!isSharedEntry) return;

    // 2) [앱/모바일 Back 버튼 UX 개선] 공유 링크로 직접 진입 시 히스토리 1단계(앱 종료)를 방지하고
    //    열린 모달이 있으면 모달을 먼저 닫고, 그 다음 Back 시 해당 단지/지역 중심의 홈화면으로 부드럽게 이동
    if (backHomeUrl && window.history && typeof window.history.pushState === "function" && !window._rrShareBackGuardInstalled) {
      window._rrShareBackGuardInstalled = true;
      try {
        window.history.replaceState({ rrShareBackBase: true, rrHomeUrl: backHomeUrl }, "", window.location.href);
        window.history.pushState({ rrShareBackActive: true }, "", window.location.href);
      } catch (_) {}

      window.addEventListener("popstate", function (ev) {
        var st = ev && ev.state;
        if (!st || !st.rrShareBackBase) return;

        // 공유 시트나 Bootstrap 모달이 열려 있으면 모달 닫기를 우선 처리
        var shareSheet = document.getElementById("rr-universal-share-sheet");
        if (shareSheet && shareSheet.parentNode) {
          shareSheet.parentNode.removeChild(shareSheet);
          try { window.history.pushState({ rrShareBackActive: true }, "", window.location.href); } catch (_) {}
          return;
        }
        var openModal = document.querySelector(".modal.show");
        if (openModal) {
          try {
            if (typeof window.$ === "function") window.$(openModal).modal("hide");
          } catch (_) {}
          try { window.history.pushState({ rrShareBackActive: true }, "", window.location.href); } catch (_) {}
          return;
        }

        // 부드러운 페이드아웃 후 해당 단지/지역 중심 리얼랭커스 홈으로 이동
        var dest = st.rrHomeUrl || backHomeUrl || (siteOrigin + "/");
        try {
          if (document.body) {
            document.body.style.transition = "opacity 0.18s ease";
            document.body.style.opacity = "0";
          }
        } catch (_) {}
        setTimeout(function () {
          window.location.replace(dest);
        }, 140);
      });
    }

    // 3) 모바일 외부 브라우저/인앱 -> 강제 리다이렉트 대신 안전한 하단 "앱으로 보기" 플로팅 버튼 표시
    //    (Android WebView / 인앱 브라우저에서 자동 intent:// 리다이렉트 시 net::ERR_UNKNOWN_URL_SCHEME 오류 방지)
    if (params.get("web") === "1") return;

    var ua = (navigator.userAgent || "").toLowerCase();
    var isIOS = /iphone|ipad|ipod/i.test(ua);
    var isAndroid = /android/i.test(ua);
    if (!isIOS && !isAndroid) return;

    var isOurApp = Boolean(window.Android) || ua.indexOf("_ios_app") > -1 || ua.indexOf("aptrank") > -1;
    if (isOurApp) return;

    var isKakao = ua.indexOf("kakaotalk") > -1;
    var targetUrl = window.location.href;
    var sep = targetUrl.indexOf("?") > -1 ? "&" : "?";
    var webFallbackUrl = targetUrl + sep + "web=1";

    function triggerAppOpen() {
      if (isAndroid) {
        window.location.href =
          "intent://main" + query +
          "#Intent;scheme=realrankus;package=com.aptrank.app;S.URL=" +
          encodeURIComponent(targetUrl) +
          ";S.browser_fallback_url=" + encodeURIComponent(webFallbackUrl) + ";end;";
      } else if (isIOS) {
        var clickedAt = Date.now();
        window.location.href = "realrankus://main" + query;
        setTimeout(function () {
          if (Date.now() - clickedAt < 1500) {
            if (isKakao) {
              window.location.href = "kakaotalk://web/openExternal?url=" + encodeURIComponent(webFallbackUrl);
            } else {
              window.location.href = webFallbackUrl;
            }
          }
        }, 650);
      }
    }

    function mountOpenAppBanner() {
      if (document.getElementById("rr-app-open-banner")) return;
      var bar = document.createElement("div");
      bar.id = "rr-app-open-banner";
      bar.style.cssText =
        "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:999990;" +
        "display:flex;align-items:center;gap:8px;padding:8px 10px 8px 16px;" +
        "background:#0f172a;color:#ffffff;border-radius:999px;" +
        "box-shadow:0 10px 28px rgba(15,23,42,0.32);" +
        "font-family:'Noto Sans KR','Malgun Gothic',sans-serif;font-size:13px;font-weight:700;" +
        "white-space:nowrap;max-width:calc(100vw - 24px);";

      var openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.textContent = "리얼랭커스 앱으로 보기";
      openBtn.style.cssText =
        "border:none;background:transparent;color:#ffffff;font:inherit;cursor:pointer;padding:2px 4px;";
      openBtn.addEventListener("click", triggerAppOpen);

      var closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.setAttribute("aria-label", "닫기");
      closeBtn.textContent = "×";
      closeBtn.style.cssText =
        "border:none;background:rgba(255,255,255,0.16);color:#ffffff;width:24px;height:24px;" +
        "border-radius:999px;font-size:15px;line-height:24px;cursor:pointer;padding:0;text-align:center;";
      closeBtn.addEventListener("click", function () {
        if (bar.parentNode) bar.parentNode.removeChild(bar);
      });

      bar.appendChild(openBtn);
      bar.appendChild(closeBtn);
      if (document.body) {
        document.body.appendChild(bar);
      }
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", mountOpenAppBanner);
    } else {
      mountOpenAppBanner();
    }
  } catch (_) {}
})();
