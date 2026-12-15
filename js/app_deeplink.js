/*
 * [RealRankus 업데이트 이력 (2026-12-14)]
 * - 2026-12-14: 리얼플래너·리얼fly맵·3D 평면도 공유 링크 공용 모바일 앱 딥링크 및 미설치 웹(?web=1) 안전 폴백 모듈 통합
 */
(function () {
  "use strict";
  try {
    var params = new URLSearchParams(window.location.search || "");
    if (params.get("web") === "1" || params.get("embed") === "1" || params.get("embedded") === "1") return;

    var ua = (navigator.userAgent || "").toLowerCase();
    var isIOS = /iphone|ipad|ipod/i.test(ua);
    var isAndroid = /android/i.test(ua);
    if (!isIOS && !isAndroid) return;

    var isOurApp = Boolean(window.Android) || ua.indexOf("_ios_app") > -1 || ua.indexOf("aptrank") > -1;
    if (isOurApp) return;

    // 1) 서비스별 공유 진입 감지 및 앱 호환 쿼리 생성
    var query = "";
    var isSharedEntry = false;

    var sharedRp = window.__SHARED_REALPLANNER__ || null;
    var sharedFly = window.__SHARED_FLY3D__ || null;
    var sharedFp = window.__SHARED_FLOORPLAN__ || null;
    var sharedBiz = window.__SHARED_BIZ__ || null;
    var sharedCc = window.__SHARED_CITYCLASS__ || null;

    if (params.get("share") === "1" || (sharedRp && Array.isArray(sharedRp.codes) && sharedRp.codes.length > 0)) {
      isSharedEntry = true;
      var rawShareQuery = (window.location.search || "").replace(/^\?/, "");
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
    } else if (sharedFly && sharedFly.code) {
      isSharedEntry = true;
      query = "?flyCode=" + encodeURIComponent(sharedFly.code) + (sharedFly.region ? "&flyRegion=" + encodeURIComponent(sharedFly.region) : "");
    } else if ((sharedFp && sharedFp.code) || (location.pathname.indexOf("/floorplan3d") > -1 && params.get("code"))) {
      isSharedEntry = true;
      var fpCode = (sharedFp && sharedFp.code) ? sharedFp.code : params.get("code");
      var fpType = (sharedFp && sharedFp.type) ? sharedFp.type : (params.get("type") || "");
      query = "?fpCode=" + encodeURIComponent(fpCode) + (fpType ? "&fpType=" + encodeURIComponent(fpType) : "");
    } else if (sharedBiz && (sharedBiz.id || sharedBiz.reg)) {
      isSharedEntry = true;
      query = "?bizReg=" + encodeURIComponent(sharedBiz.reg || "Korea")
        + (sharedBiz.sub ? "&bizSub=" + encodeURIComponent(sharedBiz.sub) : "");
    } else if (sharedCc && (sharedCc.id || sharedCc.mode || sharedCc.reg)) {
      isSharedEntry = true;
      query = "?ccMode=" + encodeURIComponent(sharedCc.mode || sharedCc.type || "cityclass")
        + (sharedCc.reg ? "&ccReg=" + encodeURIComponent(sharedCc.reg) : "");
    }

    if (!isSharedEntry) return;

    var isKakao = ua.indexOf("kakaotalk") > -1;
    var isInApp = isKakao || ua.indexOf("naver") > -1 || ua.indexOf("fban") > -1 ||
      ua.indexOf("fbav") > -1 || ua.indexOf("instagram") > -1 ||
      ua.indexOf("line") > -1 || ua.indexOf("band") > -1 || ua.indexOf("everytime") > -1;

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
      var fallbackTarget = isInApp ? (targetUrl + sep + "inappfallback=1") : webFallbackUrl;
      window.location.href =
        "intent://main" + query +
        "#Intent;scheme=realrankus;package=com.aptrank.app;S.URL=" +
        encodeURIComponent(targetUrl) +
        ";S.browser_fallback_url=" + encodeURIComponent(fallbackTarget) + ";end;";
      if (isInApp) {
        setTimeout(function () {
          if (isKakao) window.location.href = "kakaotalk://inappbrowser/close";
          else { try { window.close(); } catch (_) {} }
        }, 500);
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
