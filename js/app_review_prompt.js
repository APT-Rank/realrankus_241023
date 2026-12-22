/*
 * [RealRankus 앱 인앱 별점 팝업 모듈 (2026-12-22)]
 * - Android / iOS 앱 환경에서만 사용량(방문 일수 + 핵심 기능 사용 횟수)을 추적합니다.
 * - 조건 충족 후 긍정적 경험 직후(단지 상세/가격예측/AI 진단 모달 종료 시)에 자연스럽게 팝업을 노출합니다.
 * - 신버전 앱은 OS 공식 인앱 리뷰(window.Android.requestInAppReview)를 호출하고,
 *   구버전 앱은 Google Play / Apple App Store 리뷰 페이지로 안전하게 폴백합니다.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "rr_app_review_state_v1";
  var MIN_VISIT_DAYS = 3;
  var MIN_ACTION_COUNT = 3;
  var DISMISS_COOLDOWN_MS = 21 * 24 * 60 * 60 * 1000; // 21일
  var PLAY_STORE_PACKAGE = "com.aptrank.app";
  var IOS_APP_STORE_ID = "6448044104";

  var promptShownInSession = false;
  var syncedAccountUid = null;
  var accountSyncPending = false;

  function getCurrentUid() {
    try {
      if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) {
        return String(firebase.auth().currentUser.uid || "").trim() || null;
      }
    } catch (_) {}
    return null;
  }

  function syncReviewStatusToAccount(st, outcome) {
    var uid = getCurrentUid();
    if (!uid || typeof firebase === "undefined" || !firebase.firestore) return;
    try {
      var payload = {
        uid: uid,
        done: Boolean(st.done),
        lastDismissedAt: Number(st.lastDismissedAt) || 0,
        platform: getAppPlatform() || "web",
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      };
      if (outcome) payload.outcome = outcome;
      firebase.firestore().collection("user_review_status").doc(uid).set(payload, { merge: true }).catch(function () {});
    } catch (_) {}
  }

  function pullReviewStatusFromAccount(uid) {
    if (!uid || syncedAccountUid === uid) return;
    if (typeof firebase === "undefined" || !firebase.firestore) return;
    syncedAccountUid = uid;
    accountSyncPending = true;
    firebase.firestore().collection("user_review_status").doc(uid).get()
      .then(function (doc) {
        var local = loadState();
        if (doc.exists) {
          var remote = doc.data() || {};
          var changed = false;
          if (remote.done && !local.done) {
            local.done = true;
            changed = true;
          }
          var remoteDismiss = Number(remote.lastDismissedAt) || 0;
          if (remoteDismiss > (Number(local.lastDismissedAt) || 0)) {
            local.lastDismissedAt = remoteDismiss;
            changed = true;
          }
          if (changed) saveState(local);
          // 로컬에서 이미 완료했는데 계정에 미반영된 경우 상향 동기화
          if (local.done && !remote.done) {
            syncReviewStatusToAccount(local, "synced");
          }
        } else if (local.done || local.lastDismissedAt) {
          syncReviewStatusToAccount(local, local.done ? "synced" : "dismissed");
        }
      })
      .catch(function () {})
      .finally(function () {
        accountSyncPending = false;
      });
  }

  function getAppPlatform() {
    var ua = (navigator.userAgent || "").toLowerCase();
    if (ua.indexOf("_ios_app") > -1) return "ios";
    if (typeof window !== "undefined" && Boolean(window.Android)) return "android";
    return null;
  }

  function isEnglish() {
    return (location.pathname || "").toLowerCase().indexOf("/en") === 0;
  }

  function getTodayKey() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function loadState() {
    var base = {
      visitDays: [],
      actionCount: 0,
      done: false,
      lastDismissedAt: 0,
      lastPromptedAt: 0
    };
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        base.visitDays = Array.isArray(parsed.visitDays) ? parsed.visitDays.slice(-30) : [];
        base.actionCount = Number(parsed.actionCount) || 0;
        base.done = Boolean(parsed.done);
        base.lastDismissedAt = Number(parsed.lastDismissedAt) || 0;
        base.lastPromptedAt = Number(parsed.lastPromptedAt) || 0;
      }
    } catch (_) {}
    return base;
  }

  function saveState(st) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    } catch (_) {}
  }

  function recordVisitDay() {
    if (!getAppPlatform()) return;
    var st = loadState();
    var today = getTodayKey();
    if (st.visitDays.indexOf(today) === -1) {
      st.visitDays.push(today);
      if (st.visitDays.length > 30) st.visitDays = st.visitDays.slice(-30);
      saveState(st);
    }
  }

  function isEligible(st) {
    if (!getAppPlatform()) return false;
    if (accountSyncPending) return false;
    if (promptShownInSession) return false;
    if (st.done) return false;
    if (st.visitDays.length < MIN_VISIT_DAYS) return false;
    if (st.actionCount < MIN_ACTION_COUNT) return false;
    var now = Date.now();
    if (st.lastDismissedAt && now - st.lastDismissedAt < DISMISS_COOLDOWN_MS) return false;
    return true;
  }

  function triggerNativeOrStoreReview() {
    var platform = getAppPlatform();

    // 1) 신버전 Android / iOS 네이티브 인앱 리뷰 브릿지 우선 호출
    try {
      if (window.Android && typeof window.Android.requestInAppReview === "function") {
        window.Android.requestInAppReview();
        return;
      }
    } catch (_) {}

    // 2) 구버전 앱 폴백: 스토어 리뷰 페이지로 직접 이동
    if (platform === "ios") {
      window.location.href = "https://apps.apple.com/kr/app/id" + IOS_APP_STORE_ID + "?action=write-review";
    } else if (platform === "android") {
      var marketUrl = "market://details?id=" + PLAY_STORE_PACKAGE;
      var webUrl = "https://play.google.com/store/apps/details?id=" + PLAY_STORE_PACKAGE;
      try {
        window.location.href = marketUrl;
      } catch (_) {
        window.open(webUrl, "_blank");
      }
    }
  }

  function saveFeedbackToFirestore(message, rating) {
    var uid = null;
    try {
      if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) {
        uid = firebase.auth().currentUser.uid;
      }
    } catch (_) {}

    if (typeof firebase !== "undefined" && firebase.firestore) {
      try {
        return firebase.firestore().collection("app_feedback").add({
          uid: uid,
          platform: getAppPlatform() || "web",
          rating: typeof rating === "number" ? rating : null,
          message: String(message || "").trim().slice(0, 1000),
          page: location.pathname || "/",
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      } catch (_) {}
    }
    return Promise.resolve();
  }

  var isReviewClosing = false;

  function closeModal(backdrop, fromPopState) {
    var target = backdrop || document.getElementById("rrAppReviewBackdrop");
    if (!target || isReviewClosing) return;
    isReviewClosing = true;
    target.classList.remove("is-open");
    if (!fromPopState && window.history && window.history.state && window.history.state.rrReviewModalOpen) {
      try { window.history.back(); } catch (_) {}
    }
    setTimeout(function () {
      if (target.parentNode) target.parentNode.removeChild(target);
      isReviewClosing = false;
    }, 280);
  }

  function openModal(forcePreview) {
    if (!forcePreview && !getAppPlatform()) return;
    if (document.getElementById("rrAppReviewBackdrop")) return;

    promptShownInSession = true;
    var st = loadState();
    st.lastPromptedAt = Date.now();
    saveState(st);

    var en = isEnglish();
    var backdrop = document.createElement("div");
    backdrop.id = "rrAppReviewBackdrop";
    backdrop.className = "rr-review-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");

    function renderAskView() {
      var feedbackOpen = false;

      backdrop.innerHTML = [
        "<div class='rr-review-card'>",
        "  <button type='button' class='rr-review-close' aria-label='Close'>&times;</button>",
        "  <h3 class='rr-review-title'>" + (en ? "Finding Realrankus helpful?" : "리얼랭커스, 유용하게 쓰고 계신가요?") + "</h3>",
        "  <p class='rr-review-desc'>" + (en
          ? "Your quick feedback helps us keep improving data quality and features."
          : "더 정확한 입지 분석과 빠른 업데이트를 위해\n소중한 의견을 들려주세요.") + "</p>",
        "  <div class='rr-review-feedback-box' id='rrReviewFeedbackBox'>",
        "    <p class='rr-review-feedback-hint'>" + (en
          ? "Tell us what felt disappointing and we'll improve it quickly."
          : "불편하거나 아쉬웠던 점을 적어주시면 운영팀이 직접 확인해 개선하겠습니다.") + "</p>",
        "    <textarea id='rrReviewFeedbackText' class='rr-review-textarea' placeholder='" + (en ? "Write your feedback..." : "개선 아이디어나 불편했던 점을 자유롭게 적어주세요.") + "'></textarea>",
        "  </div>",
        "  <div class='rr-review-actions'>",
        "    <button type='button' class='rr-review-btn rr-review-btn--primary' data-action='primary'>" + (en ? "Yes, It's Helpful!" : "네, 유용해요") + "</button>",
        "    <button type='button' class='rr-review-btn rr-review-btn--secondary' data-action='feedback'>" + (en ? "Could Be Better" : "아쉬운 점이 있어요") + "</button>",
        "    <button type='button' class='rr-review-btn rr-review-btn--ghost' data-action='later'>" + (en ? "Maybe Later" : "나중에 하기") + "</button>",
        "  </div>",
        "</div>"
      ].join("");

      var feedbackBox = backdrop.querySelector("#rrReviewFeedbackBox");
      var feedbackInput = backdrop.querySelector("#rrReviewFeedbackText");
      var primaryBtn = backdrop.querySelector("[data-action='primary']");
      var feedbackBtn = backdrop.querySelector("[data-action='feedback']");

      var dismissAsk = function () {
        var cur = loadState();
        cur.lastDismissedAt = Date.now();
        saveState(cur);
        syncReviewStatusToAccount(cur, "dismissed");
        closeModal(backdrop, false);
      };
      backdrop.querySelector(".rr-review-close").onclick = dismissAsk;
      backdrop.querySelector("[data-action='later']").onclick = dismissAsk;

      feedbackBtn.onclick = function () {
        feedbackOpen = true;
        if (feedbackBox) feedbackBox.classList.add("is-expanded");
        feedbackBtn.style.display = "none";
        if (primaryBtn) primaryBtn.textContent = en ? "Send Feedback" : "의견 보내기";
        if (feedbackInput) {
          setTimeout(function () {
            try { feedbackInput.focus(); } catch (_) {}
          }, 260);
        }
      };

      primaryBtn.onclick = function () {
        if (!feedbackOpen) {
          var cur = loadState();
          cur.done = true;
          saveState(cur);
          syncReviewStatusToAccount(cur, "store");
          closeModal(backdrop, false);
          triggerNativeOrStoreReview();
          return;
        }
        var msg = feedbackInput ? feedbackInput.value.trim() : "";
        if (!msg) {
          if (typeof toastr !== "undefined") {
            toastr.warning(en ? "Please enter your feedback." : "개선 의견을 입력해 주세요.");
          }
          if (feedbackInput) feedbackInput.focus();
          return;
        }
        primaryBtn.disabled = true;
        var curLow = loadState();
        curLow.done = true;
        saveState(curLow);
        syncReviewStatusToAccount(curLow, "feedback");
        saveFeedbackToFirestore(msg, null).finally(function () {
          closeModal(backdrop, false);
          if (typeof toastr !== "undefined") {
            toastr.success(en ? "Thank you for your feedback!" : "소중한 의견 감사합니다. 빠르게 개선하겠습니다!");
          }
        });
      };
    }

    renderAskView();
    backdrop.addEventListener("click", function (ev) {
      if (ev.target === backdrop) {
        var cur = loadState();
        cur.lastDismissedAt = Date.now();
        saveState(cur);
        syncReviewStatusToAccount(cur, "dismissed");
        closeModal(backdrop, false);
      }
    });

    if (window.history && typeof window.history.pushState === "function") {
      try { window.history.pushState({ rrReviewModalOpen: true }, "", ""); } catch (_) {}
    }

    document.body.appendChild(backdrop);
    void backdrop.offsetHeight;
    backdrop.classList.add("is-open");
  }

  window.addEventListener("popstate", function () {
    var openEl = document.getElementById("rrAppReviewBackdrop");
    if (openEl) {
      var cur = loadState();
      cur.lastDismissedAt = Date.now();
      saveState(cur);
      syncReviewStatusToAccount(cur, "dismissed");
      closeModal(openEl, true);
    }
  });

  function trackAction(actionName) {
    if (!getAppPlatform()) return;
    var st = loadState();
    st.actionCount = (Number(st.actionCount) || 0) + 1;
    saveState(st);
  }

  function maybePrompt(delayMs) {
    var st = loadState();
    if (!isEligible(st)) return false;
    setTimeout(function () {
      if (isEligible(loadState())) {
        openModal(false);
      }
    }, typeof delayMs === "number" ? delayMs : 600);
    return true;
  }

  function bindAutoActionHooks() {
    var trackedModalIds = {
      baseModal: true,
      pricePredictionModal: true,
      aiDiagnosisModal: true,
      radarModal: true
    };
    document.addEventListener("hidden.bs.modal", function (ev) {
      var id = ev && ev.target && ev.target.id;
      if (id && trackedModalIds[id]) {
        trackAction(id);
        maybePrompt(700);
      }
    });

    if (getAppPlatform() && typeof firebase !== "undefined" && firebase.auth) {
      try {
        firebase.auth().onAuthStateChanged(function (user) {
          if (user && user.uid) {
            pullReviewStatusFromAccount(String(user.uid).trim());
          }
        });
      } catch (_) {}
    }
  }

  recordVisitDay();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindAutoActionHooks);
  } else {
    bindAutoActionHooks();
  }

  window.RealrankusReviewPrompt = {
    trackAction: trackAction,
    maybePrompt: maybePrompt,
    openModal: openModal,
    getState: loadState,
    resetForTest: function () {
      promptShownInSession = false;
      try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
    }
  };
})();
