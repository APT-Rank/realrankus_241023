/**
 * RealRankus B2B 화면 캡처 방지 & 상시 포렌식 워터마크 보호 모듈 (b2b_protect.js)
 * - 화면 전체 반복 REALRANKUS + 접속 이메일 워터마크 오버레이 + MutationObserver 위변조 감시
 * - PrintScreen / 캡처 단축키 / 인쇄 / 개발자도구 / 우클릭 / 텍스트 복사 차단
 * - 포커스 이탈(blur) 시 즉시 보안 블러 가림막 표시
 */
(function (root) {
  "use strict";

  var watermarkId = "rrB2bWatermarkLayer";
  var curtainId = "rrB2bPrivacyCurtain";
  var EXEMPT_EMAILS = ["anitooni@gmail.com"];
  var currentEmail = "";
  var observer = null;
  var toastTimer = null;

  function isExemptEmail(email) {
    var clean = String(email || "").trim().toLowerCase();
    return EXEMPT_EMAILS.indexOf(clean) !== -1;
  }

  function removeProtectionArtifacts() {
    var wm = document.getElementById(watermarkId);
    if (wm && wm.parentNode) wm.parentNode.removeChild(wm);
    var ct = document.getElementById(curtainId);
    if (ct && ct.parentNode) ct.parentNode.removeChild(ct);
    document.body.classList.remove("b2b-blurred");
    document.body.classList.add("b2b-admin-unrestricted");
  }

  function showSecurityToast(msg) {
    var el = document.getElementById("rrB2bSecToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "rrB2bSecToast";
      el.className = "b2b-sec-toast";
      document.body.appendChild(el);
    }
    el.innerHTML = "<i class='fa-solid fa-shield-halved'></i> " + msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }

  function buildWatermarkDataUri(email) {
    var sub = email ? email : "CONFIDENTIAL";
    var svg =
      "<svg xmlns='http://www.w3.org/2000/svg' width='320' height='210'>" +
        "<g transform='rotate(-26 160 105)' fill='rgba(15,23,42,0.045)' font-family='Noto Sans KR, Pretendard, sans-serif' text-anchor='middle'>" +
          "<text x='160' y='98' font-size='22' font-weight='800' letter-spacing='3'>REALRANKUS</text>" +
          "<text x='160' y='120' font-size='10.5' font-weight='600'>" + sub.replace(/[<>&'"]/g, "") + "</text>" +
        "</g>" +
      "</svg>";
    return "url(\"data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg) + "\")";
  }

  function ensureWatermarkLayer() {
    var layer = document.getElementById(watermarkId);
    if (!layer) {
      layer = document.createElement("div");
      layer.id = watermarkId;
      document.body.appendChild(layer);
    }
    layer.setAttribute("aria-hidden", "true");
    layer.style.cssText = [
      "position:fixed",
      "inset:0",
      "z-index:9990",
      "pointer-events:none",
      "user-select:none",
      "opacity:1",
      "display:block",
      "visibility:visible",
      "background-repeat:repeat",
      "background-image:" + buildWatermarkDataUri(currentEmail)
    ].join("!important;") + "!important;";
  }

  function ensurePrivacyCurtain() {
    var curtain = document.getElementById(curtainId);
    if (!curtain) {
      curtain = document.createElement("div");
      curtain.id = curtainId;
      curtain.className = "b2b-privacy-curtain";
      curtain.innerHTML =
        "<div class='b2b-curtain-box'>" +
          "<div class='b2b-curtain-brand'>REALRANKUS</div>" +
          "<div class='b2b-curtain-title'><i class='fa-solid fa-shield-halved'></i> 화면 보안 보호 활성화</div>" +
          "<div class='b2b-curtain-desc'>무단 화면 캡처 및 외부 유출 방지를 위해 창 비활성화 시 화면이 보호됩니다.<br/>공식 출력은 상단 <strong>PDF 저장</strong> 또는 <strong>스냅샷 저장</strong> 기능을 이용해 주세요.</div>" +
        "</div>";
      document.body.appendChild(curtain);
    }
    return curtain;
  }

  function setCurtain(visible) {
    // 인증 게이트가 열려 있거나 PDF/스냅샷 출력 중에는 가림막 비활성
    if (document.body.classList.contains("b2b-locked") || document.body.classList.contains("b2b-exporting")) {
      return;
    }
    var curtain = ensurePrivacyCurtain();
    if (visible) {
      curtain.classList.add("active");
      document.body.classList.add("b2b-blurred");
    } else {
      curtain.classList.remove("active");
      document.body.classList.remove("b2b-blurred");
    }
  }

  function startTamperObserver() {
    if (observer || typeof MutationObserver === "undefined") return;
    observer = new MutationObserver(function () {
      var el = document.getElementById(watermarkId);
      if (!el || el.style.display === "none" || el.style.visibility === "hidden" || Number(el.style.opacity) < 0.9) {
        ensureWatermarkLayer();
        showSecurityToast("REALRANKUS 워터마크 보호 레이어는 제거할 수 없습니다.");
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class"] });
  }

  function bindProtectionEvents() {
    // 우클릭 차단
    document.addEventListener("contextmenu", function (e) {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      e.preventDefault();
      showSecurityToast("보안 정책상 우클릭이 제한됩니다. 상단 PDF/스냅샷 저장을 이용해 주세요.");
    });

    // 텍스트 복사 차단
    document.addEventListener("copy", function (e) {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      e.preventDefault();
      showSecurityToast("보안 정책상 본문 복사가 제한됩니다.");
    });

    // 캡처/인쇄/개발자도구 단축키 차단
    document.addEventListener("keydown", function (e) {
      var key = (e.key || "").toLowerCase();
      var isPrintScreen = key === "printscreen" || e.keyCode === 44;
      var isPrint = (e.ctrlKey || e.metaKey) && key === "p";
      var isCaptureShortcut = (e.ctrlKey || e.metaKey) && e.shiftKey && (key === "s" || key === "3" || key === "4" || key === "5");
      var isDevTools = key === "f12" || ((e.ctrlKey || e.metaKey) && e.shiftKey && (key === "i" || key === "j" || key === "c"));

      if (isPrintScreen || isCaptureShortcut) {
        e.preventDefault();
        setCurtain(true);
        try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText("REALRANKUS 보안 정책에 의해 화면 캡처가 차단되었습니다."); } catch (err) {}
        showSecurityToast("화면 캡처가 차단되었습니다. 상단 PDF/스냅샷 저장 기능을 이용해 주세요.");
        setTimeout(function () { if (document.hasFocus()) setCurtain(false); }, 1800);
        return false;
      }
      if (isPrint) {
        e.preventDefault();
        showSecurityToast("브라우저 인쇄 대신 상단 'PDF 저장' 기능을 이용해 주세요.");
        return false;
      }
      if (isDevTools) {
        e.preventDefault();
        showSecurityToast("보안 정책상 개발자 도구가 제한됩니다.");
        return false;
      }
    }, true);

    // 창 포커스 이탈(캡처 도구 전환 등) 시 즉시 블라인드
    window.addEventListener("blur", function () {
      setCurtain(true);
    });
    window.addEventListener("focus", function () {
      setCurtain(false);
    });
    document.addEventListener("visibilitychange", function () {
      setCurtain(document.hidden);
    });
  }

  root.B2BProtect = {
    isExempt: isExemptEmail,
    init: function (email) {
      currentEmail = email || "";
      if (isExemptEmail(currentEmail)) {
        removeProtectionArtifacts();
        return;
      }
      document.body.classList.remove("b2b-admin-unrestricted");
      ensureWatermarkLayer();
      ensurePrivacyCurtain();
      startTamperObserver();
      bindProtectionEvents();
    },
    updateUser: function (email) {
      currentEmail = email || "";
      if (isExemptEmail(currentEmail)) {
        removeProtectionArtifacts();
        return;
      }
      ensureWatermarkLayer();
    },
    showToast: showSecurityToast
  };
})(window);
