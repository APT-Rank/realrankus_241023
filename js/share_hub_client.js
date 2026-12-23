/*
 * [RealRankus 업데이트 이력 (2026-12-22)]
 * - 2026-12-22: PC 웹 전용 공유 모달 리디자인 (Windows 기본 공유창 우회, 링크복사/내용복사 + 카카오톡/텔레그램/쓰레드/X/페이스북/네이버밴드/지메일/QR코드 8채널 그리드)
 * [RealRankus 업데이트 이력 (2026-12-14)]
 * - 2026-12-14: 6대 서비스 공용 단축 URL 업로드(/api/share-hub) 및 OG 미리보기 공유 모달(RRShareHub) 통합 모듈 생성
 */
(function (global) {
  "use strict";

  var SHARE_HUB_ENDPOINT = "https://www.realrankus.com/api/share-hub";
  var activeShareSheetClose = null;
  var ignoringShareSheetPop = false;
  var lastConsumedSharePopEvent = null;

  function injectSharedShareBtnStyles() {
    if (typeof document === "undefined" || document.getElementById("rr-share-trigger-btn-style")) return;
    var style = document.createElement("style");
    style.id = "rr-share-trigger-btn-style";
    style.textContent =
      ".rr-share-btn{"
      + "display:inline-flex;align-items:center;justify-content:center;"
      + "cursor:pointer;box-sizing:border-box;"
      + "transition:background-color 0.15s ease,border-color 0.15s ease,opacity 0.15s ease,transform 0.12s ease;"
      + "}"
      + ".rr-share-btn:hover{opacity:0.86;}"
      + ".rr-share-btn:active{transform:scale(0.92);}"
      + ".rr-share-btn svg{"
      + "width:1.05em;height:1.05em;vertical-align:-0.14em;display:inline-block;flex-shrink:0;"
      + "}"
      + ".rr-share-btn.rr-share-outline-white{"
      + "width:34px;height:34px;min-width:34px;min-height:34px;padding:0;border-radius:10px;"
      + "border:1.5px solid rgba(255,255,255,0.85) !important;"
      + "color:#ffffff;"
      + "}"
      + ".rr-share-btn.rr-share-outline-white:hover{"
      + "background:rgba(255,255,255,0.14);border-color:#ffffff !important;opacity:1;"
      + "}"
      + ".rr-share-btn.rr-share-outline-circle{"
      + "width:35px;height:35px;min-width:35px;min-height:35px;padding:0;border-radius:50%;"
      + "border:1.5px solid rgba(255,255,255,0.85) !important;"
      + "color:#ffffff;"
      + "}"
      + ".rr-share-btn.rr-share-outline-circle:hover{"
      + "border-color:#ffffff !important;opacity:1;"
      + "}"
      + ".rr-share-btn.rr-share-circle-28{"
      + "width:28px;height:28px;min-width:28px;min-height:28px;padding:0;border-radius:50%;"
      + "border:2.5px solid rgba(255,255,255,0.94) !important;background:transparent;color:#ffffff;"
      + "}"
      + ".rr-share-btn.rr-share-circle-28:hover{"
      + "background:rgba(255,255,255,0.16);border-color:#ffffff !important;opacity:1;"
      + "}"
      + ".rr-share-btn.rr-share-circle-28 svg{width:14px;height:14px;}"
      + ".rr-share-btn.rr-share-circle-dark-32{"
      + "width:32px;height:32px;min-width:32px;min-height:32px;padding:0;border-radius:50%;"
      + "border:1.5px solid #334155 !important;background:#ffffff;color:#334155;"
      + "}"
      + ".rr-share-btn.rr-share-circle-dark-32:hover{"
      + "background:#eef2ff;border-color:#312e81 !important;color:#312e81;opacity:1;"
      + "}"
      + ".rr-share-btn.rr-share-circle-dark-32 svg{width:15px;height:15px;}"
      + ".rr-share-btn.rr-share-icon-only{"
      + "width:auto;height:auto;min-width:0;min-height:0;padding:0;border:none !important;background:transparent !important;"
      + "}"
      + ".rr-share-btn.rr-share-icon-only svg{width:1em;height:1em;vertical-align:-0.125em;}";
    (document.head || document.documentElement).appendChild(style);
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", injectSharedShareBtnStyles);
    } else {
      injectSharedShareBtnStyles();
    }
  }

  function handleShareSheetPopState(event) {
    if (event && lastConsumedSharePopEvent === event) {
      return true;
    }
    if (ignoringShareSheetPop) {
      ignoringShareSheetPop = false;
      lastConsumedSharePopEvent = event || null;
      return true;
    }
    if (typeof activeShareSheetClose === "function") {
      var fn = activeShareSheetClose;
      activeShareSheetClose = null;
      lastConsumedSharePopEvent = event || null;
      fn(true);
      return true;
    }
    return false;
  }

  if (typeof window !== "undefined") {
    window.addEventListener("popstate", function (event) {
      handleShareSheetPopState(event);
    });
  }

  function isMobileShareEnv() {
    if (typeof window === "undefined") return false;
    if (window.Android || (window.webkit && window.webkit.messageHandlers)) return true;
    var ua = (navigator.userAgent || "").toLowerCase();
    return /android|iphone|ipad|ipod|mobile/i.test(ua);
  }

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
    if (typeof toastMessage === "function") {
      toastMessage(msg, 2400);
      return;
    }
    if (typeof toastr !== "undefined" && typeof toastr.info === "function") {
      toastr.info(msg);
      return;
    }
    try {
      var t = document.createElement("div");
      t.textContent = msg;
      t.style.cssText = "position:fixed;bottom:26px;left:50%;transform:translateX(-50%);z-index:1000000;background:#0f172a;color:#fff;padding:10px 18px;border-radius:999px;font-size:12.5px;font-weight:700;box-shadow:0 8px 24px rgba(15,23,42,0.32);";
      document.body.appendChild(t);
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2400);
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

  function buildFullCopyText(title, text, url) {
    var parts = [];
    if (title) parts.push(title);
    if (text && text !== title) parts.push(text);
    if (url && (!text || text.indexOf(url) === -1)) parts.push(url);
    return parts.join("\n");
  }

  function buildBodyCopyText(text, url) {
    var parts = [];
    if (text) parts.push(text);
    if (url && (!text || text.indexOf(url) === -1)) parts.push(url);
    return parts.join("\n");
  }

  function openSheet(opts) {
    opts = opts || {};
    var title = String(opts.title || "리얼랭커스").trim();
    var text = String(opts.text || "").replace(/<br\s*\/?>/gi, "\n").trim();
    var url = String(opts.url || window.location.href).trim();
    var imageUrl = String(opts.imageUrl || "").trim();
    var en = opts.en != null
      ? !!opts.en
      : ((typeof document !== "undefined" && document.documentElement && /^en\b/i.test(document.documentElement.lang || "")) ||
         (typeof window !== "undefined" && /^\/en(\/|$)/i.test(window.location.pathname || "")));
    var headerTitle = String(opts.headerTitle || (en ? "Share" : "공유하기"));
    var fullContent = buildFullCopyText(title, text, url);
    var bodyCopyContent = buildBodyCopyText(text, url);

    var showModal = function () {
      var old = document.getElementById("rr-universal-share-sheet");
      if (old && old.parentNode) old.parentNode.removeChild(old);
      activeShareSheetClose = null;

      var isMobileSheet = isMobileShareEnv() || (typeof window !== "undefined" && window.innerWidth <= 640);
      var hasNativeShare = (typeof navigator !== "undefined" && typeof navigator.share === "function");

      var wrap = document.createElement("div");
      wrap.id = "rr-universal-share-sheet";
      wrap.style.cssText = isMobileSheet
        ? "position:fixed;inset:0;z-index:999999;background:rgba(15,23,42,0.58);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);display:flex;align-items:flex-end;justify-content:center;padding:0;box-sizing:border-box;font-family:'Pretendard Variable','Pretendard','Noto Sans KR',-apple-system,BlinkMacSystemFont,'Malgun Gothic',sans-serif;opacity:0;transition:opacity 0.22s ease;"
        : "position:fixed;inset:0;z-index:999999;background:rgba(15,23,42,0.62);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;font-family:'Pretendard Variable','Pretendard','Noto Sans KR',-apple-system,BlinkMacSystemFont,'Malgun Gothic',sans-serif;opacity:0;transition:opacity 0.22s ease;";

      var card = document.createElement("div");
      card.style.cssText = isMobileSheet
        ? "width:100%;max-width:520px;max-height:88vh;display:flex;flex-direction:column;background:#ffffff;border-radius:20px 20px 0 0;overflow:hidden;box-shadow:0 -14px 40px rgba(15,23,42,0.28);color:#0f172a;opacity:1;transform:translate3d(0,100%,0);transition:transform 0.28s cubic-bezier(0.22,1,0.36,1);will-change:transform;"
        : "width:100%;max-width:440px;max-height:90vh;display:flex;flex-direction:column;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 24px 60px rgba(15,23,42,0.34);color:#0f172a;opacity:0;transform:translate3d(0,14px,0) scale(0.985);transition:transform 0.26s cubic-bezier(0.22,1,0.36,1),opacity 0.22s ease;will-change:transform,opacity;";

      var closing = false;
      var historyPushed = false;
      try {
        if (window.history && typeof window.history.pushState === "function") {
          if (!window.history.state || !window.history.state.rrShareSheet) {
            window.history.pushState({ rrShareSheet: true }, "", window.location.href);
          }
          historyPushed = true;
        }
      } catch (_) {}

      var closeModal = function (fromPopState) {
        if (closing) return;
        closing = true;
        if (activeShareSheetClose === closeModal) activeShareSheetClose = null;
        document.removeEventListener("keydown", onEscKey);
        if (!fromPopState && historyPushed) {
          historyPushed = false;
          try {
            if (window.history && window.history.state && window.history.state.rrShareSheet) {
              ignoringShareSheetPop = true;
              window.history.back();
            }
          } catch (_) {
            ignoringShareSheetPop = false;
          }
        }
        wrap.style.opacity = "0";
        wrap.style.pointerEvents = "none";
        if (isMobileSheet) {
          card.style.transform = "translate3d(0,100%,0)";
        } else {
          card.style.opacity = "0";
          card.style.transform = "translate3d(0,10px,0) scale(0.985)";
        }
        setTimeout(function () {
          if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        }, 260);
      };
      activeShareSheetClose = closeModal;
      var onEscKey = function (ev) {
        if (ev.key === "Escape") closeModal(false);
      };
      document.addEventListener("keydown", onEscKey);
      wrap.onclick = function (e) { if (e.target === wrap) closeModal(false); };

      var headerHtml = isMobileSheet
        ? "<div id='rrShareSheetHeader' style='background:linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%);color:#ffffff;padding:8px 18px 13px;touch-action:none;'>"
          + "<div style='width:38px;height:4px;border-radius:999px;background:rgba(255,255,255,0.34);margin:0 auto 10px;'></div>"
          + "<div style='display:flex;align-items:center;justify-content:space-between;'>"
          + "  <span style='font-size:15px;font-weight:800;letter-spacing:-0.01em;'>" + escapeHtml(headerTitle) + "</span>"
          + "  <button type='button' id='rrShareSheetClose' aria-label='닫기' style='width:30px;height:30px;padding:0;border-radius:50%;border:none;background:rgba(255,255,255,0.14);color:#ffffff;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;'><svg viewBox='0 0 24 24' width='14' height='14' fill='none' stroke='currentColor' stroke-width='2.4' stroke-linecap='round' aria-hidden='true' style='display:block;'><line x1='18' y1='6' x2='6' y2='18'/><line x1='6' y1='6' x2='18' y2='18'/></svg></button>"
          + "</div>"
          + "</div>"
        : "<div id='rrShareSheetHeader' style='display:flex;align-items:center;justify-content:space-between;padding:15px 18px;background:linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%);color:#ffffff;'>"
          + "<span style='font-size:15px;font-weight:800;letter-spacing:-0.01em;'>" + escapeHtml(headerTitle) + "</span>"
          + "<button type='button' id='rrShareSheetClose' aria-label='닫기' style='width:30px;height:30px;padding:0;border-radius:50%;border:none;background:rgba(255,255,255,0.14);color:#ffffff;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;'><svg viewBox='0 0 24 24' width='14' height='14' fill='none' stroke='currentColor' stroke-width='2.4' stroke-linecap='round' aria-hidden='true' style='display:block;'><line x1='18' y1='6' x2='6' y2='18'/><line x1='6' y1='6' x2='18' y2='18'/></svg></button>"
          + "</div>";

      var previewHtml = imageUrl
        ? "<div style='background:#f1f5f9;border-bottom:1px solid #e2e8f0;'><img src='" + escapeHtml(imageUrl) + "' alt='미리보기' style='width:100%;aspect-ratio:1200/630;object-fit:cover;display:block;' /></div>"
        : "";

      var channelDefs = [
        {
          id: "kakao",
          label: en ? "KakaoTalk" : "카카오톡",
          bg: "#FEE500",
          border: "none",
          svg: "<svg viewBox='0 0 24 24' width='22' height='22' fill='#191919' aria-hidden='true'><path d='M12 3C6.48 3 2 6.48 2 10.78c0 2.75 1.82 5.17 4.56 6.54l-.93 3.43c-.08.3.26.54.52.37l4.02-2.66c.59.08 1.2.12 1.83.12 5.52 0 10-3.48 10-7.8S17.52 3 12 3z'/></svg>"
        },
        {
          id: "telegram",
          label: en ? "Telegram" : "텔레그램",
          bg: "linear-gradient(135deg,#2AABEE 0%,#229ED9 100%)",
          border: "none",
          svg: "<svg viewBox='0 0 24 24' width='20' height='20' fill='#ffffff' aria-hidden='true'><path d='M21.2 4.3c.3-.1.7.1.6.5l-2.9 14c-.1.5-.6.7-1 .4l-4.2-3.1-2.1 2c-.2.2-.5.2-.7.1l.3-4.3 7.8-7.1c.3-.3-.1-.5-.4-.3l-9.6 6-4.1-1.3c-.5-.2-.5-.8 0-1l16.3-6z'/></svg>"
        },
        {
          id: "threads",
          label: en ? "Threads" : "쓰레드",
          bg: "#111827",
          border: "none",
          svg: "<svg viewBox='0 0 24 24' width='20' height='20' fill='#ffffff' aria-hidden='true'><path d='M16.18 11.17c-.08-.04-.16-.08-.24-.11-.16-2.55-1.56-4.01-3.95-4.03h-.04c-1.42 0-2.61.6-3.34 1.69l1.39.95c.51-.78 1.32-.95 1.95-.95h.03c.79.01 1.39.24 1.78.68.29.33.48.78.57 1.35-.73-.12-1.52-.16-2.36-.11-2.37.14-3.9 1.52-3.8 3.44.05.97.53 1.81 1.36 2.36.7.46 1.6.69 2.53.64 1.24-.07 2.21-.54 2.89-1.41.51-.65.84-1.49.99-2.54.59.36 1.03.83 1.27 1.39.41.96.44 2.53-.85 3.82-1.13 1.13-2.49 1.62-4.55 1.63-2.28-.02-4.01-.75-5.13-2.18-1.05-1.34-1.6-3.27-1.62-5.73.02-2.46.57-4.39 1.62-5.73 1.12-1.43 2.85-2.16 5.13-2.18 2.3.02 4.05.76 5.21 2.2.57.71 1 1.6 1.28 2.64l1.64-.44c-.34-1.27-.88-2.37-1.62-3.29C17.46 2.84 15.27 1.92 12.48 1.9h-.02c-2.78.02-4.95.94-6.44 2.74-1.33 1.61-2.02 3.87-2.04 6.72v.02c.02 2.85.71 5.11 2.04 6.72 1.49 1.8 3.66 2.72 6.44 2.74h.02c2.51-.02 4.29-.67 5.73-2.12 1.89-1.89 1.84-4.24 1.22-5.69-.43-1-1.25-1.81-2.25-1.86zm-4.13 4.22c-1.03.06-2.1-.4-2.15-1.4-.04-.74.53-1.56 2.23-1.66.2-.01.39-.02.58-.02.63 0 1.22.06 1.75.18-.2 2.48-1.37 2.84-2.41 2.9z'/></svg>"
        },
        {
          id: "x",
          label: "X",
          bg: "#0f172a",
          border: "none",
          svg: "<svg viewBox='0 0 24 24' width='18' height='18' fill='#ffffff' aria-hidden='true'><path d='M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z'/></svg>"
        },
        {
          id: "facebook",
          label: en ? "Facebook" : "페이스북",
          bg: "#1877F2",
          border: "none",
          svg: "<svg viewBox='0 0 24 24' width='20' height='20' fill='#ffffff' aria-hidden='true'><path d='M15.12 5.32H17V2.14A26.11 26.11 0 0 0 14.26 2c-2.72 0-4.58 1.66-4.58 4.7v2.62H6.61v3.56h3.07V22h3.68v-9.12h3.06l.46-3.56h-3.52V6.65c0-1.05.29-1.73 1.76-1.73z'/></svg>"
        },
        {
          id: "band",
          label: en ? "BAND" : "네이버밴드",
          bg: "#03C75A",
          border: "none",
          svg: "<svg viewBox='0 0 24 24' width='20' height='20' fill='#ffffff' aria-hidden='true'><path d='M9.2 4.2h2.7v5.4c.7-.6 1.6-1 2.7-1 2.8 0 4.9 2.2 4.9 5.2s-2.1 5.3-4.9 5.3c-1.2 0-2.2-.4-2.9-1.2v.9H9.2V4.2zm5.1 12.4c1.5 0 2.5-1.1 2.5-2.8s-1-2.8-2.5-2.8-2.5 1.1-2.5 2.8 1 2.8 2.5 2.8z'/></svg>"
        },
        {
          id: "gmail",
          label: isMobileSheet ? (en ? "Mail" : "메일") : (en ? "Gmail" : "지메일"),
          bg: "#ffffff",
          border: "1px solid #e2e8f0",
          svg: "<svg viewBox='0 0 24 24' width='22' height='22' aria-hidden='true'><path fill='#4285F4' d='M2.5 8.5v9c0 .83.67 1.5 1.5 1.5H7v-7.1L2.5 8.5z'/><path fill='#34A853' d='M21.5 8.5v9c0 .83-.67 1.5-1.5 1.5H17v-7.1l4.5-3.4z'/><path fill='#FBBC05' d='M21.5 6.08V8.5L17 11.9V6.2l1.95-1.45c1.1-.82 2.55-.03 2.55 1.33z'/><path fill='#EA4335' d='M7 11.9V6.2l5 3.75 5-3.75v5.7l-5 3.75-5-3.75z'/><path fill='#C5221F' d='M2.5 6.08V8.5L7 11.9V6.2L5.05 4.75C3.95 3.93 2.5 4.72 2.5 6.08z'/></svg>"
        },
        (isMobileSheet && hasNativeShare)
          ? {
              id: "native_more",
              label: en ? "More" : "다른 앱",
              bg: "#312e81",
              border: "none",
              svg: "<svg viewBox='0 0 24 24' width='20' height='20' fill='#ffffff' aria-hidden='true'><circle cx='5' cy='12' r='2.1'/><circle cx='12' cy='12' r='2.1'/><circle cx='19' cy='12' r='2.1'/></svg>"
            }
          : {
              id: "qr",
              label: en ? "QR Code" : "QR코드",
              bg: "#312e81",
              border: "none",
              svg: "<svg viewBox='0 0 24 24' width='20' height='20' fill='#ffffff' aria-hidden='true'><path d='M3 3h7v7H3V3zm2 2v3h3V5H5zm9-2h7v7h-7V3zm2 2v3h3V5h-3zM3 14h7v7H3v-7zm2 2v3h3v-3H5zm9-2h2v2h-2v-2zm3 0h4v2h-4v-2zm-3 3h2v4h-2v-4zm3 2h2v2h-2v-2zm2-2h2v4h-2v-4z'/></svg>"
            },
      ];

      var gridHtml = channelDefs
        .map(function (ch) {
          return (
            "<button type='button' class='rr-share-ch-btn' data-ch='" + ch.id + "' style='display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:10px 4px;border-radius:10px;border:1px solid #e2e8f0;background:#ffffff;cursor:pointer;transition:background 0.14s ease,border-color 0.14s ease;'>"
            + "<span style='width:40px;height:40px;border-radius:12px;background:" + ch.bg + ";border:" + ch.border + ";display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(15,23,42,0.12);'>" + ch.svg + "</span>"
            + "<span style='font-size:11.5px;font-weight:700;color:#334155;white-space:nowrap;'>" + ch.label + "</span>"
            + "</button>"
          );
        })
        .join("");

      var showSeparateUrl = url && (!text || text.indexOf(url) === -1);
      var bodyPadBottom = isMobileSheet ? "calc(18px + env(safe-area-inset-bottom, 0px))" : "18px";
      var bodyHtml =
        "<div style='padding:14px 16px " + bodyPadBottom + ";display:flex;flex-direction:column;gap:12px;background:#f8fafc;overflow-y:auto;'>"
        + "<div style='background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:12px 13px;display:flex;flex-direction:column;gap:6px;max-height:" + (isMobileSheet ? "180px" : "240px") + ";overflow-y:auto;'>"
        + "  <div style='font-size:13.5px;font-weight:800;color:#0f172a;line-height:1.4;word-break:keep-all;'>" + escapeHtml(title) + "</div>"
        + (text ? "  <div style='font-size:12.2px;color:#334155;line-height:1.52;white-space:pre-wrap;word-break:keep-all;'>" + escapeHtml(text) + "</div>" : "")
        + (showSeparateUrl ? "  <div style='font-size:11.5px;color:#4f46e5;word-break:break-all;margin-top:2px;'>" + escapeHtml(url) + "</div>" : "")
        + "</div>"
        + "<div style='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;'>"
        + "  <button type='button' id='rrShareSheetCopyAllBtn' style='height:40px;border-radius:9px;border:1px solid #cbd5e1;background:#ffffff;color:#1e293b;font-size:13px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:background 0.14s ease,border-color 0.14s ease;'><svg viewBox='0 0 24 24' width='15' height='15' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'><rect x='9' y='9' width='13' height='13' rx='2.5'/><path d='M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'/></svg><span>" + (en ? "Copy Summary" : "내용 복사") + "</span></button>"
        + "  <button type='button' id='rrShareSheetCopyLinkBtn' style='height:40px;border-radius:9px;border:1px solid #cbd5e1;background:#ffffff;color:#1e293b;font-size:13px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:background 0.14s ease,border-color 0.14s ease;'><svg viewBox='0 0 24 24' width='15' height='15' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'><path d='M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71'/><path d='M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'/></svg><span>" + (en ? "Copy Link" : "링크 복사") + "</span></button>"
        + "</div>"
        + "<div style='display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;'>" + gridHtml + "</div>"
        + "<div id='rrShareQrPanel' style='display:none;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:12px;text-align:center;'>"
        + "  <img id='rrShareQrImg' src='' alt='QR코드' style='width:140px;height:140px;display:block;margin:0 auto 6px;' />"
        + "  <div style='font-size:11.5px;color:#475569;font-weight:600;'>" + (en ? "Scan with your phone camera to open." : "스마트폰 카메라로 스캔하면 바로 열립니다.") + "</div>"
        + "</div>"
        + "</div>";

      card.innerHTML = headerHtml + previewHtml + bodyHtml;
      wrap.appendChild(card);
      document.body.appendChild(wrap);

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
      if (closeBtn) closeBtn.onclick = function () { closeModal(false); };

      if (isMobileSheet) {
        var headerEl = document.getElementById("rrShareSheetHeader");
        if (headerEl) {
          var dragStartY = 0;
          var dragDeltaY = 0;
          headerEl.addEventListener("touchstart", function (e) {
            if (!e.touches || !e.touches.length) return;
            dragStartY = e.touches[0].clientY;
            dragDeltaY = 0;
            card.style.transition = "none";
          }, { passive: true });
          headerEl.addEventListener("touchmove", function (e) {
            if (!e.touches || !e.touches.length) return;
            dragDeltaY = Math.max(0, e.touches[0].clientY - dragStartY);
            card.style.transform = "translate3d(0," + dragDeltaY + "px,0)";
          }, { passive: true });
          headerEl.addEventListener("touchend", function () {
            card.style.transition = "transform 0.28s cubic-bezier(0.22,1,0.36,1)";
            if (dragDeltaY >= 64) {
              closeModal(false);
            } else {
              card.style.transform = "translate3d(0,0,0)";
            }
            dragDeltaY = 0;
          });
        }
      }

      var copyLinkBtn = document.getElementById("rrShareSheetCopyLinkBtn");
      if (copyLinkBtn) {
        copyLinkBtn.onclick = function () {
          track("copy_link");
          copyText(url).then(function () {
            copyLinkBtn.textContent = en ? "Copied!" : "복사 완료";
            if (typeof opts.onCopied === "function") opts.onCopied();
            else showToast(en ? "Share link copied!" : "링크가 클립보드에 복사되었습니다.");
            setTimeout(closeModal, 450);
          });
        };
      }

      var copyAllBtn = document.getElementById("rrShareSheetCopyAllBtn");
      if (copyAllBtn) {
        copyAllBtn.onclick = function () {
          track("copy_content");
          copyText(bodyCopyContent || url).then(function () {
            copyAllBtn.textContent = en ? "Copied!" : "복사 완료";
            showToast(en ? "Summary and link copied!" : "내용과 링크가 복사되었습니다.");
            setTimeout(closeModal, 450);
          });
        };
      }

      var hasKakao = (typeof Kakao !== "undefined" && Kakao.Share && typeof Kakao.Share.sendDefault === "function");
      card.querySelectorAll(".rr-share-ch-btn").forEach(function (btn) {
        btn.onmouseenter = function () {
          btn.style.borderColor = "#818cf8";
          btn.style.background = "#eef2ff";
        };
        btn.onmouseleave = function () {
          btn.style.borderColor = "#e2e8f0";
          btn.style.background = "#ffffff";
        };
        btn.onclick = function () {
          var ch = btn.getAttribute("data-ch");
          track(ch);
          if (ch === "kakao") {
            if (hasKakao) {
              try {
                Kakao.Share.sendDefault({
                  objectType: "feed",
                  content: {
                    title: title,
                    description: text || title,
                    imageUrl: imageUrl || "https://www.realrankus.com/thumbnail_5.jpg",
                    link: { mobileWebUrl: url, webUrl: url }
                  },
                  buttons: [{ title: en ? "Open Link" : "바로 보기", link: { mobileWebUrl: url, webUrl: url } }]
                });
                closeModal();
                return;
              } catch (_) {}
            }
            copyText(fullContent).then(function () {
              showToast("카카오톡에 붙여넣기할 내용이 복사되었습니다.");
              closeModal();
            });
          } else if (ch === "telegram") {
            var tgBody = text ? text.replace(url, "").trim() : "";
            var tgText = title + (tgBody && tgBody !== title ? ("\n" + tgBody) : "");
            var tgUrl = "https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent(tgText);
            window.open(tgUrl, "_blank", "noopener,noreferrer");
            closeModal();
          } else if (ch === "threads") {
            var threadsUrl = "https://www.threads.net/intent/post?text=" + encodeURIComponent(fullContent);
            window.open(threadsUrl, "_blank", "noopener,noreferrer");
            closeModal();
          } else if (ch === "x") {
            var xText = text ? (title + " - " + text) : title;
            var xUrl = "https://twitter.com/intent/tweet?text=" + encodeURIComponent(xText) + "&url=" + encodeURIComponent(url);
            window.open(xUrl, "_blank", "noopener,noreferrer");
            closeModal();
          } else if (ch === "facebook") {
            var fbUrl = "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url);
            window.open(fbUrl, "_blank", "noopener,noreferrer");
            closeModal();
          } else if (ch === "band") {
            var bandBody = title + "\n" + (text ? text + "\n" : "") + url;
            var bandUrl = "https://band.us/plugin/share?body=" + encodeURIComponent(bandBody) + "&route=" + encodeURIComponent("www.realrankus.com");
            window.open(bandUrl, "_blank", "noopener,noreferrer");
            closeModal();
          } else if (ch === "gmail") {
            if (isMobileSheet) {
              var mailtoUrl = "mailto:?subject=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(fullContent);
              window.location.href = mailtoUrl;
            } else {
              var gmailUrl =
                "https://mail.google.com/mail/?view=cm&fs=1&su=" +
                encodeURIComponent(title) +
                "&body=" +
                encodeURIComponent(fullContent);
              window.open(gmailUrl, "_blank", "noopener,noreferrer");
            }
            closeModal();
          } else if (ch === "native_more") {
            if (navigator.share) {
              navigator.share({ title: title, text: text, url: url }).catch(function () {});
            }
            closeModal();
          } else if (ch === "qr") {
            var qrPanel = document.getElementById("rrShareQrPanel");
            var qrImg = document.getElementById("rrShareQrImg");
            if (qrPanel && qrImg) {
              var isShown = qrPanel.style.display === "block";
              if (!isShown) {
                qrImg.src = "https://quickchart.io/qr?size=220&margin=1&text=" + encodeURIComponent(url);
                qrPanel.style.display = "block";
              } else {
                qrPanel.style.display = "none";
              }
            }
          }
        };
      });
    };

    // 2026-12-22: PC(중앙 모달) / 모바일(하단 바텀시트) 전 환경 동일 공용 공유 UI로 통일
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
    copyText: copyText,
    handlePopState: handleShareSheetPopState
  };
  global.openRealRankusShareSheet = openSheet;
  global.handleShareSheetPopState = handleShareSheetPopState;
})(window);
