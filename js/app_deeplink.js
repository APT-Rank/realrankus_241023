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
    var pathLower = (location.pathname || "").toLowerCase();
    var isB2BAppPage = (pathLower.indexOf("/doosanenc.marketing") > -1 || pathLower.indexOf("/ktestate") > -1);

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
    } else if (isB2BAppPage) {
      // 두산건설 / KT estate 전용 페이지는 모바일 외부·인앱 브라우저 진입 시 리얼랭커스 앱이 설치되어 있으면 앱으로 오픈
      isSharedEntry = true;
      var b2bHref = window.location.href;
      var b2bWebUrl = b2bHref + (b2bHref.indexOf("?") > -1 ? "&" : "?") + "web=1";
      query = "?url=" + encodeURIComponent(b2bWebUrl);
      backHomeUrl = "";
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

    // 3) 모바일 외부 브라우저/인앱 -> 설치된 리얼랭커스 앱 자동 딥링크 실행 (?web=1, PWA 독립 실행, 또는 이미 앱 내부면 건너뜀)
    var isStandalonePwa = (params.get("pwa") === "1") ||
      (window.navigator && window.navigator.standalone === true) ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    if (params.get("web") === "1" || isStandalonePwa) return;

    var ua = (navigator.userAgent || "").toLowerCase();
    var isIOS = /iphone|ipad|ipod/i.test(ua);
    var isAndroid = /android/i.test(ua);
    if (!isIOS && !isAndroid) return;

    var isKakao = ua.indexOf("kakaotalk") > -1;
    var isInApp = isKakao || ua.indexOf("naver") > -1 || ua.indexOf("fban") > -1 ||
      ua.indexOf("fbav") > -1 || ua.indexOf("instagram") > -1 ||
      ua.indexOf("line") > -1 || ua.indexOf("band") > -1 || ua.indexOf("everytime") > -1;

    // 리얼랭커스 자체 앱 WebView 감지 (외부 인앱이 아닌 Android WebView "; wv)" 포함 -> 앱 내부 재호출 ERR_UNKNOWN_URL_SCHEME 원천 차단)
    var isGenericAndroidWebView = isAndroid && (ua.indexOf("; wv)") > -1 || ua.indexOf("version/4.0 chrome/") > -1) && !isInApp;
    var isOurApp = Boolean(window.Android) ||
      Boolean(window.webkit && window.webkit.messageHandlers) ||
      ua.indexOf("_ios_app") > -1 ||
      ua.indexOf("aptrank") > -1 ||
      ua.indexOf("realrankus") > -1 ||
      isGenericAndroidWebView;
    if (isOurApp) return;

    var targetUrl = window.location.href;
    var sep = targetUrl.indexOf("?") > -1 ? "&" : "?";
    var webFallbackUrl = targetUrl + sep + "web=1";

    // [Android 미설치자 인앱 폴백] Chrome 외부 브라우저(?web=1) 실행 후 인앱 닫기
    if (isAndroid && params.get("inappfallback") === "1") {
      var cleanUrl = targetUrl.replace(/([?&])inappfallback=1(&|$)/, "$1").replace(/[?&]$/, "");
      var cleanWebUrl = cleanUrl + (cleanUrl.indexOf("?") > -1 ? "&" : "?") + "web=1";
      var noProto = cleanWebUrl.replace(/^https?:\/\//i, "");
      if (window.history && window.history.replaceState) {
        try { window.history.replaceState(null, "", cleanUrl); } catch (_) {}
      }
      window.location.href = "intent://" + noProto + "#Intent;scheme=https;package=com.android.chrome;end;";
      setTimeout(function () {
        if (isKakao) window.location.href = "kakaotalk://inappbrowser/close";
        else { try { window.close(); } catch (_) {} }
      }, 250);
      return;
    }

    if (isAndroid) {
      // 앱이 S.URL을 WebView로 열 때 다시 딥링크를 재호출하지 않도록 ?web=1이 포함된 webFallbackUrl을 S.URL로 전달
      var fallbackTarget = isInApp ? (targetUrl + sep + "inappfallback=1") : webFallbackUrl;
      var intentUrl =
        "intent://main" + query +
        "#Intent;scheme=realrankus;package=com.aptrank.app;S.URL=" +
        encodeURIComponent(webFallbackUrl) +
        ";S.browser_fallback_url=" + encodeURIComponent(fallbackTarget) + ";end;";

      var appSwitched = false;
      var onVisChange = function () {
        if (document.hidden) appSwitched = true;
      };
      document.addEventListener("visibilitychange", onVisChange);

      window.location.href = intentUrl;

      if (isInApp) {
        setTimeout(function () {
          document.removeEventListener("visibilitychange", onVisChange);
          if (appSwitched) {
            if (isKakao) window.location.href = "kakaotalk://inappbrowser/close";
            else { try { window.close(); } catch (_) {} }
          }
        }, 600);
      }
    } else if (isIOS && isInApp) {
      var clickedAt = Date.now();
      window.location.href = "realrankus://main" + query;
      setTimeout(function () {
        if (Date.now() - clickedAt < 1500) {
          if (isKakao) {
            window.location.href = "kakaotalk://web/openExternal?url=" + encodeURIComponent(webFallbackUrl);
            setTimeout(function () { window.location.href = "kakaoweb://closeBrowser"; }, 200);
          } else {
            try { window.open(webFallbackUrl, "_blank"); } catch (_) {}
          }
        } else if (isKakao) {
          window.location.href = "kakaoweb://closeBrowser";
        }
      }, 450);
    }
  } catch (_) {}
})();
