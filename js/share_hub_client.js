/*
 * [RealRankus 업데이트 이력 (2026-12-14)]
 * - 2026-12-14: 6대 서비스 공용 단축 URL 업로드(/api/share-hub) 및 OG 미리보기 공유 모달(RRShareHub) 통합 모듈 생성
 */
(function (global) {
  "use strict";

  var SHARE_HUB_ENDPOINT = "https://www.realrankus.com/api/share-hub";

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopy(text);
      });
    }
    return fallbackCopy(text);
  }

  function fallbackCopy(text) {
    return new Promise(function (resolve) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      } catch (_) {}
      resolve();
    });
  }

  function showToast(msg) {
    if (!msg) return;
    if (typeof toastr !== "undefined" && typeof toastr.info === "function") {
      toastr.info(msg);
      return;
    }
    try {
      var t = document.createElement("div");
      t.textContent = msg;
      t.style.cssText = "position:fixed;bottom:26px;left:50%;transform:translateX(-50%);z-index:1000000;background:#1e293b;color:#fff;padding:9px 16px;border-radius:999px;font-size:12.5px;font-weight:700;box-shadow:0 6px 20px rgba(0,0,0,0.28);";
      document.body.appendChild(t);
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2200);
    } catch (_) {}
  }

  async function upload(opts) {
    opts = opts || {};
    var shareUrl = String(opts.fallbackUrl || window.location.href);
    var imageUrl = "";
    var ok = false;

    try {
      var form = new FormData();
      form.append("type", String(opts.type || ""));
      form.append("meta", JSON.stringify({
        title: String(opts.title || "리얼랭커스"),
        description: String(opts.description || ""),
        lang: opts.lang === "en" ? "en" : "ko",
        payload: opts.payload || {}
      }));
      if (opts.imageBlob) {
        form.append("image", opts.imageBlob, "og.jpg");
      }
      var resp = await fetch(SHARE_HUB_ENDPOINT, { method: "POST", body: form });
      if (resp.ok) {
        var resJson = await resp.json();
        if (resJson && resJson.ok && resJson.shareUrl) {
          shareUrl = resJson.shareUrl;
          imageUrl = resJson.imageUrl || "";
          ok = true;
        }
      }
    } catch (_) {}

    return { ok: ok, shareUrl: shareUrl, imageUrl: imageUrl };
  }

  function openSheet(opts) {
    opts = opts || {};
    var title = String(opts.title || "리얼랭커스");
    var text = String(opts.text || "");
    var url = String(opts.url || "");
    var imageUrl = String(opts.imageUrl || "");
    var en = !!opts.en;
    var headerTitle = String(opts.headerTitle || (en ? "Share" : "공유하기"));

    var showModal = function () {
      var old = document.getElementById("rr-universal-share-sheet");
      if (old && old.parentNode) old.parentNode.removeChild(old);

      var wrap = document.createElement("div");
      wrap.id = "rr-universal-share-sheet";
      wrap.style.cssText = "position:fixed;inset:0;z-index:999999;background:rgba(15,23,42,0.56);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;font-family:'Noto Sans KR','Pretendard Variable','Spoqa Han Sans Neo','Malgun Gothic',sans-serif;opacity:0;transition:opacity 0.24s ease;";

      var card = document.createElement("div");
      card.style.cssText = "width:100%;max-width:360px;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 20px 44px rgba(15,23,42,0.28);color:#273247;opacity:0;transform:translate3d(0,16px,0) scale(0.985);transition:transform 0.28s cubic-bezier(0.22,1,0.36,1),opacity 0.24s ease;will-change:transform,opacity;";

      var closing = false;
      var closeModal = function () {
        if (closing) return;
        closing = true;
        wrap.style.opacity = "0";
        wrap.style.pointerEvents = "none";
        card.style.opacity = "0";
        card.style.transform = "translate3d(0,12px,0) scale(0.985)";
        setTimeout(function () {
          if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        }, 250);
      };
      wrap.onclick = function (e) { if (e.target === wrap) closeModal(); };

      var headerHtml = "<div style='display:flex;align-items:center;justify-content:space-between;padding:13px 16px;border-bottom:1px solid #eef2f6;'>"
        + "<span style='font-size:14px;font-weight:700;'>" + escapeHtml(headerTitle) + "</span>"
        + "<button type='button' id='rrShareSheetClose' style='border:none;background:transparent;font-size:18px;color:#64748b;cursor:pointer;line-height:1;'>×</button>"
        + "</div>";

      var previewHtml = imageUrl
        ? "<div style='background:#f6f7f9;border-bottom:1px solid #eef2f6;'><img src='" + escapeHtml(imageUrl) + "' alt='OG Preview' style='width:100%;aspect-ratio:1200/630;object-fit:cover;display:block;' /></div>"
        : "";

      var hasKakao = (typeof Kakao !== "undefined" && Kakao.Share && typeof Kakao.Share.sendDefault === "function");
      var bodyHtml = "<div style='padding:14px 16px;display:flex;flex-direction:column;gap:10px;'>"
        + "<div style='font-size:13px;font-weight:700;line-height:1.35;'>" + escapeHtml(title) + "</div>"
        + "<div style='font-size:11.5px;color:#64748b;word-break:break-all;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;'>" + escapeHtml(url) + "</div>"
        + "<div style='display:flex;flex-direction:column;gap:8px;margin-top:2px;'>"
        + (navigator.share
          ? "<button type='button' id='rrShareSheetNativeBtn' style='width:100%;padding:10px 12px;border-radius:8px;border:none;background:#E43B46;color:#ffffff;font-size:13px;font-weight:700;cursor:pointer;'>" + (en ? "Choose App to Share" : "앱 선택해서 공유하기") + "</button>"
          : "")
        + "<div style='display:flex;gap:8px;'>"
        + (hasKakao
          ? "<button type='button' id='rrShareSheetKakaoBtn' style='flex:1;padding:9px 10px;border-radius:8px;border:1px solid #e6cf00;background:#FEE500;color:#191919;font-size:12.5px;font-weight:700;cursor:pointer;'>" + (en ? "KakaoTalk" : "카카오톡") + "</button>"
          : "")
        + "<button type='button' id='rrShareSheetCopyBtn' style='flex:1;padding:9px 10px;border-radius:8px;border:1px solid #dce2eb;background:#f8fafc;color:#273247;font-size:12.5px;font-weight:700;cursor:pointer;'>" + (en ? "Copy Link" : "링크 복사") + "</button>"
        + "</div></div></div>";

      card.innerHTML = headerHtml + previewHtml + bodyHtml;
      wrap.appendChild(card);
      document.body.appendChild(wrap);

      // 부드러운 페이드+슬라이드업 열림 애니메이션 (깜빡임 방지 2프레임 rAF)
      void wrap.offsetHeight;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          if (!closing) {
            wrap.style.opacity = "1";
            card.style.opacity = "1";
            card.style.transform = "translate3d(0,0,0) scale(1)";
          }
        });
      });

      var closeBtn = document.getElementById("rrShareSheetClose");
      if (closeBtn) closeBtn.onclick = closeModal;

      var nativeBtn = document.getElementById("rrShareSheetNativeBtn");
      if (nativeBtn) {
        nativeBtn.onclick = function () {
          navigator.share({ title: title, text: text, url: url })
            .then(closeModal)
            .catch(function (e) { if (e && e.name === "AbortError") closeModal(); });
        };
      }
      var kakaoBtn = document.getElementById("rrShareSheetKakaoBtn");
      if (kakaoBtn && hasKakao) {
        kakaoBtn.onclick = function () {
          Kakao.Share.sendDefault({
            objectType: "feed",
            content: {
              title: title,
              description: text,
              imageUrl: imageUrl || "https://www.realrankus.com/thumbnail_5.jpg",
              link: { mobileWebUrl: url, webUrl: url }
            },
            buttons: [{ title: en ? "Open Link" : "바로 보기", link: { mobileWebUrl: url, webUrl: url } }]
          });
          closeModal();
        };
      }
      var copyBtn = document.getElementById("rrShareSheetCopyBtn");
      if (copyBtn) {
        copyBtn.onclick = function () {
          copyText(url).then(function () {
            if (typeof opts.onCopied === "function") opts.onCopied();
            else showToast(en ? "Share link copied!" : "공유 링크가 복사되었습니다.");
            closeModal();
          });
        };
      }
    };

    if (navigator.share) {
      return navigator.share({ title: title, text: text, url: url })
        .catch(function (err) {
          if (err && err.name === "AbortError") return;
          showModal();
        });
    }
    showModal();
    return Promise.resolve();
  }

  function track(channel) {
    if (global.RRAnalytics && typeof global.RRAnalytics.trackShare === "function") {
      global.RRAnalytics.trackShare(channel);
    }
  }

  global.RRShareHub = {
    upload: upload,
    openSheet: openSheet,
    track: track,
    copyText: copyText
  };
  global.openRealRankusShareSheet = openSheet;
})(window);
