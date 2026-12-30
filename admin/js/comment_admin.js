/* RealRankus Comment Admin — Rebuilt Moderation Center */
(function () {
  "use strict";

  var firebaseConfig = {
    apiKey: "AIzaSyAivJVoqhrDQzuslEAoizhb5ByGhpQGHzE",
    authDomain: "aptrank-cc61b.firebaseapp.com",
    databaseURL: "https://aptrank-cc61b-default-rtdb.firebaseio.com",
    projectId: "aptrank-cc61b",
    storageBucket: "aptrank-cc61b.appspot.com",
    messagingSenderId: "987401326011",
    appId: "1:987401326011:web:d5a08de82a2aa2aed7489e",
    measurementId: "G-LSBHV7N1ND"
  };

  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }

  var auth = firebase.auth();
  var db = firebase.firestore();
  var rtdb = firebase.database();

  var PAGE_SIZE = 30;
  var ONE_DAY_MS = 24 * 60 * 60 * 1000;

  var state = {
    initialized: false,
    loading: false,
    activeTab: "feed", // feed | accuse | regions
    feedStatusFilter: "all", // all | today | normal | hidden | deleted
    accuseStatusFilter: "pending", // pending | done | all
    regionFilter: "ALL",
    regionSort: "latest", // latest | count | name
    searchQuery: "",
    visibleLimit: PAGE_SIZE,
    regionNameMap: {},
    comments: [], // normalized top-level comments (each has .replies[])
    commentIndex: {}, // `${docPath}::${commentId}` -> comment obj
    commentById: {}, // `${commentId}` -> comment obj (for report lookup across complex subcollections)
    accuses: [], // normalized accuse_list items
    regionStats: [], // active regions with >= 1 comment
    appFeedbacks: [], // app_feedback collection items
    userStatusMap: {} // uid -> RTDB status obj
  };

  var toastTimer = null;

  /* ---------------- Utilities ---------------- */
  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function toDateSafe(val) {
    if (!val) return null;
    if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
    if (typeof val.toDate === "function") {
      try {
        var d = val.toDate();
        return d instanceof Date && !isNaN(d.getTime()) ? d : null;
      } catch (_) {
        return null;
      }
    }
    if (typeof val === "number" || typeof val === "string") {
      var parsed = new Date(val);
      return isNaN(parsed.getTime()) ? null : parsed;
    }
    return null;
  }

  function formatDateTime(d) {
    if (!d) return "-";
    return (
      d.getFullYear() + "-" +
      pad2(d.getMonth() + 1) + "-" +
      pad2(d.getDate()) + " " +
      pad2(d.getHours()) + ":" +
      pad2(d.getMinutes())
    );
  }

  function formatRelativeTime(d) {
    if (!d) return "";
    var diffMs = Date.now() - d.getTime();
    if (diffMs < 0) return "방금 전";
    var mins = Math.floor(diffMs / 60000);
    if (mins < 1) return "방금 전";
    if (mins < 60) return mins + "분 전";
    var hours = Math.floor(mins / 60);
    if (hours < 24) return hours + "시간 전";
    var days = Math.floor(hours / 24);
    if (days < 30) return days + "일 전";
    return formatDateTime(d);
  }

  function formatRtdbTimestamp(d) {
    return (
      d.getFullYear() + "-" +
      (d.getMonth() + 1) + "-" +
      d.getDate() + " " +
      d.getHours() + ":" +
      d.getMinutes() + ":" +
      d.getSeconds()
    );
  }

  function isWithin24h(d) {
    return !!d && (Date.now() - d.getTime()) <= ONE_DAY_MS;
  }

  function showStatusMeta(showVal) {
    var s = String(showVal || "normal").toLowerCase();
    if (s === "normal") return { key: "normal", label: "정상", cls: "status-normal" };
    if (s === "accused") return { key: "accused", label: "신고 숨김", cls: "status-accused" };
    if (s === "restricted_word") return { key: "restricted_word", label: "금지어 숨김", cls: "status-restricted" };
    if (s === "deleted") return { key: "deleted", label: "삭제됨", cls: "status-deleted" };
    return { key: s, label: s, cls: "status-accused" };
  }

  function showToast(msg) {
    var el = document.getElementById("caToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("is-visible");
    }, 2600);
  }

  function showAlert(msg) {
    var banner = document.getElementById("commentAlertBanner");
    var text = document.getElementById("commentAlertText");
    if (!banner || !text) return;
    text.textContent = msg;
    banner.classList.add("is-visible");
  }

  function hideAlert() {
    var banner = document.getElementById("commentAlertBanner");
    if (banner) banner.classList.remove("is-visible");
  }

  function buildRegionNameMap() {
    var defs = [
      ["서울시", "inSeoul"],
      ["부산시", "inBusan"],
      ["대구시", "inDaegu"],
      ["인천시", "inIncheon"],
      ["광주시", "inGwangju"],
      ["대전시", "inDaejeon"],
      ["울산시", "inUlsan"],
      ["세종시", "inSejong"],
      ["경기도", "inGyeonggi"],
      ["강원도", "inGangwondo"],
      ["강원도", "inNewGangwondo"],
      ["충청북도", "inChungcheongbukdo"],
      ["충청남도", "inChungcheongnamdo"],
      ["전라북도", "inJeollabukdo"],
      ["전라북도", "inNewJeollabukdo"],
      ["전남광주", "inJeollanamdo"],
      ["경상북도", "inGyeongsangbukdo"],
      ["경상남도", "inGyeongsangnamdo"],
      ["제주도", "inJejudo"]
    ];
    var map = {};
    defs.forEach(function (pair) {
      var sido = pair[0];
      var arr = window[pair[1]];
      if (!Array.isArray(arr)) return;
      arr.forEach(function (item) {
        if (Array.isArray(item) && item[1]) {
          map[item[1]] = sido + " " + (item[0] || "");
        }
      });
    });
    state.regionNameMap = map;
  }

  function resolveRegionName(regionId, fallbackName) {
    if (fallbackName && String(fallbackName).trim()) return String(fallbackName).trim();
    if (state.regionNameMap[regionId]) return state.regionNameMap[regionId];
    return regionId || "미지정 지역";
  }

  /* ---------------- Data Loading & Normalization ---------------- */
  function fetchComplexSubcollectionDocs(knownRegionIds) {
    return db
      .collectionGroup("complex")
      .get()
      .then(function (snap) {
        var docs = [];
        snap.forEach(function (d) {
          if (d && d.ref && d.ref.path && d.ref.path.indexOf("realrankus_comment/") === 0) {
            docs.push(d);
          }
        });
        return { docs: docs, via: "collectionGroup" };
      })
      .catch(function (err) {
        console.warn("[comment_admin] collectionGroup('complex') failed, falling back to per-region scan:", err && err.message);
        var uniqueIds = Array.from(new Set(knownRegionIds.filter(Boolean)));
        var docs = [];
        var BATCH = 20;
        var idx = 0;

        function nextBatch() {
          if (idx >= uniqueIds.length) return Promise.resolve({ docs: docs, via: "perRegionFallback" });
          var slice = uniqueIds.slice(idx, idx + BATCH);
          idx += BATCH;
          return Promise.all(
            slice.map(function (rid) {
              return db
                .collection("realrankus_comment")
                .doc(rid)
                .collection("complex")
                .get()
                .then(function (s) {
                  s.forEach(function (d) { docs.push(d); });
                })
                .catch(function () {});
            })
          ).then(nextBatch);
        }

        return nextBatch();
      });
  }

  function setCommentLoading(isLoading) {
    var skel = document.getElementById("commentSkeleton");
    var content = document.getElementById("commentContent");
    if (skel) skel.hidden = !isLoading;
    if (content) content.setAttribute("aria-busy", String(!!isLoading));
  }

  function fetchPostSubcollectionDocs() {
    return db
      .collectionGroup("posts")
      .get()
      .then(function (snap) {
        var docs = [];
        snap.forEach(function (d) {
          if (d && d.ref && d.ref.path && d.ref.path.indexOf("realrankus_comment/") === 0) {
            docs.push(d);
          }
        });
        return { docs: docs, via: "collectionGroupPosts" };
      })
      .catch(function (err) {
        console.warn("[comment_admin] collectionGroup('posts') failed:", err && err.message);
        return { docs: [], via: "collectionGroupPostsError" };
      });
  }

  function loadAllData() {
    if (state.loading) return;
    state.loading = true;
    setCommentLoading(true);
    hideAlert();

    var refreshBtn = document.getElementById("btnRefreshComments");
    var updatedEl = document.getElementById("commentUpdatedText");
    if (refreshBtn) refreshBtn.disabled = true;
    if (updatedEl) updatedEl.textContent = "불러오는 중...";

    var knownRegionIds = Object.keys(state.regionNameMap);

    Promise.all([
      db.collection("realrankus_comment").get(),
      fetchComplexSubcollectionDocs(knownRegionIds),
      fetchPostSubcollectionDocs(),
      db.collection("app_feedback").orderBy("createdAt", "desc").limit(50).get().catch(function () { return null; })
    ])
      .then(function (results) {
        var topSnapshot = results[0];
        var complexResult = results[1] || { docs: [] };
        var postsResult = results[2] || { docs: [] };
        var feedbackSnapshot = results[3];

        var appFeedbacks = [];
        if (feedbackSnapshot && typeof feedbackSnapshot.forEach === "function") {
          feedbackSnapshot.forEach(function (doc) {
            var d = doc.data() || {};
            var tsMs = d.createdAt && d.createdAt.toMillis ? d.createdAt.toMillis() : 0;
            appFeedbacks.push({
              id: doc.id,
              platform: String(d.platform || "-"),
              rating: Number(d.rating) || 0,
              message: String(d.message || ""),
              tsMs: tsMs
            });
          });
        }
        state.appFeedbacks = appFeedbacks;

        var comments = [];
        var commentIndex = {};
        var commentById = {};
        var accuses = [];
        var regionStatMap = {};

        function ensureRegionStat(regionId, regionName) {
          if (!regionStatMap[regionId]) {
            regionStatMap[regionId] = {
              regionId: regionId,
              regionName: regionName,
              commentCount: 0,
              replyCount: 0,
              totalCount: 0,
              todayCount: 0,
              latestTs: 0
            };
          }
          return regionStatMap[regionId];
        }

        function ingestCommentDoc(doc, regionId, complexCodeFromPath) {
          var data = doc.data() || {};
          var docPath = doc.ref.path;
          var regionName = resolveRegionName(regionId);
          var entries = Object.entries(data);
          if (entries.length === 0) return;

          entries.forEach(function (entry) {
            var commentId = entry[0];
            var raw = entry[1];
            if (!raw || typeof raw !== "object") return;
            // Skip non-comment metadata objects if any exist
            if (raw.comment === undefined && raw.written === undefined && raw.email === undefined) return;

            var writtenDate = toDateSafe(raw.written);
            var writtenTs = writtenDate ? writtenDate.getTime() : 0;
            var complexCode = String(raw.complex_code || complexCodeFromPath || "");
            var complexName = String(raw.complex_name || "");

            var st = ensureRegionStat(regionId, regionName);
            if (writtenTs > st.latestTs) st.latestTs = writtenTs;
            if (isWithin24h(writtenDate)) st.todayCount += 1;

            var replies = [];
            if (raw.reply && typeof raw.reply === "object") {
              Object.entries(raw.reply).forEach(function (rEntry) {
                var rId = rEntry[0];
                var rRaw = rEntry[1];
                if (!rRaw || typeof rRaw !== "object") return;
                var rDate = toDateSafe(rRaw.written);
                var rTs = rDate ? rDate.getTime() : 0;
                if (rTs > st.latestTs) st.latestTs = rTs;
                if (isWithin24h(rDate)) st.todayCount += 1;
                replies.push({
                  replyId: rId,
                  commentId: commentId,
                  docPath: docPath,
                  regionId: regionId,
                  regionName: regionName,
                  complexCode: complexCode,
                  complexName: complexName,
                  email: String(rRaw.email || "(이메일 없음)"),
                  uid: String(rRaw.uid || ""),
                  comment: String(rRaw.comment || ""),
                  likeit: Number(rRaw.likeit || 0),
                  show: String(rRaw.show || "normal"),
                  writtenDate: rDate,
                  writtenTs: rTs
                });
              });
              replies.sort(function (a, b) {
                return a.writtenTs - b.writtenTs;
              });
            }

            st.commentCount += 1;
            st.replyCount += replies.length;
            st.totalCount = st.commentCount + st.replyCount;

            var normalized = {
              commentId: commentId,
              docPath: docPath,
              regionId: regionId,
              regionName: regionName,
              complexCode: complexCode,
              complexName: complexName,
              email: String(raw.email || "(이메일 없음)"),
              uid: String(raw.uid || ""),
              comment: String(raw.comment || ""),
              likeit: Number(raw.likeit || 0),
              show: String(raw.show || "normal"),
              writtenDate: writtenDate,
              writtenTs: writtenTs,
              replies: replies
            };

            comments.push(normalized);
            commentIndex[docPath + "::" + commentId] = normalized;
            commentById[commentId] = normalized;
          });
        }

        // 1) Top-level realrankus_comment docs (accuse_list + legacy region docs)
        topSnapshot.forEach(function (doc) {
          var docId = doc.id;
          if (docId === "accuse_list") {
            var data = doc.data() || {};
            Object.entries(data).forEach(function (entry) {
              var accuseId = entry[0];
              var item = entry[1];
              if (!item || typeof item !== "object") return;
              var writtenDate = toDateSafe(item.written) || toDateSafe(item.accused_date);
              var replyId = (item.reply_id === undefined || item.reply_id === null || item.reply_id === "undefined" || item.reply_id === "")
                ? ""
                : String(item.reply_id);
              accuses.push({
                accuseId: accuseId,
                regionId: String(item.region_id || ""),
                regionName: resolveRegionName(String(item.region_id || ""), item.region_name),
                commentId: String(item.comment_id || ""),
                replyId: replyId,
                accuseType: String(item.accuse_type || "신고"),
                accuseReason: String(item.accuse_reason || ""),
                accusedContent: String(item.accused_content || ""),
                accuserEmail: String(item.accuser_email || ""),
                accuserUid: String(item.accuser_uid || ""),
                accusedEmail: String(item.accused_email || ""),
                accusedUid: String(item.accused_uid || ""),
                inProgress: Boolean(item.in_progress),
                writtenDate: writtenDate,
                writtenTs: writtenDate ? writtenDate.getTime() : 0
              });
            });
            return;
          }
          ingestCommentDoc(doc, docId, "");
        });

        // 2) 신규 서브컬렉션 posts 문서 우선 수집: realrankus_comment/{regionId}/complex/{searchCode}/posts/{postId}
        var seenPostIds = Object.create(null);
        postsResult.docs.forEach(function (doc) {
          var parts = (doc.ref && doc.ref.path ? doc.ref.path : "").split("/");
          // ["realrankus_comment", regionId, "complex", complexCode, "posts", postId]
          if (parts.length < 6) return;
          var regionId = parts[1];
          var complexCode = parts[3];
          var postId = parts[5];
          var postData = doc.data();
          if (!postData || typeof postData !== "object") return;
          seenPostIds[regionId + "::" + complexCode + "::" + postId] = true;
          var syntheticDoc = {
            id: postId,
            ref: doc.ref,
            data: function () {
              var wrapped = {};
              wrapped[postId] = postData;
              return wrapped;
            }
          };
          ingestCommentDoc(syntheticDoc, regionId, complexCode);
        });

        // 3) 레거시 Complex 문서 (미이관 항목만 중복 제외 수집): realrankus_comment/{regionId}/complex/{searchCode}
        complexResult.docs.forEach(function (doc) {
          var parts = (doc.ref && doc.ref.path ? doc.ref.path : "").split("/");
          if (parts.length < 4) return;
          var regionId = parts[1];
          var complexCode = parts[3];
          var rawData = doc.data() || {};
          var filtered = {};
          var hasAny = false;
          Object.keys(rawData).forEach(function (k) {
            if (k.indexOf("comment_") !== 0) return;
            if (seenPostIds[regionId + "::" + complexCode + "::" + k]) return;
            filtered[k] = rawData[k];
            hasAny = true;
          });
          if (!hasAny) return;
          ingestCommentDoc({ id: doc.id, ref: doc.ref, data: function () { return filtered; } }, regionId, complexCode);
        });

        var regionStats = Object.keys(regionStatMap).map(function (k) {
          return regionStatMap[k];
        });

        comments.sort(function (a, b) {
          return b.writtenTs - a.writtenTs;
        });

        accuses.sort(function (a, b) {
          if (a.inProgress !== b.inProgress) return a.inProgress ? -1 : 1;
          return b.writtenTs - a.writtenTs;
        });

        state.comments = comments;
        state.commentIndex = commentIndex;
        state.commentById = commentById;
        state.accuses = accuses;
        state.regionStats = regionStats;
        state.visibleLimit = PAGE_SIZE;

        populateRegionDropdown();
        updateKpis();
        renderFilterChips();
        renderActiveView();

        var now = new Date();
        if (updatedEl) {
          updatedEl.textContent = "갱신 " + pad2(now.getHours()) + ":" + pad2(now.getMinutes()) + ":" + pad2(now.getSeconds());
        }

        // Load accused user statuses in parallel
        var uidSet = {};
        accuses.forEach(function (a) {
          if (a.accusedUid) uidSet[a.accusedUid] = true;
        });
        var uids = Object.keys(uidSet);
        if (uids.length > 0) {
          loadUserStatuses(uids).then(function () {
            if (state.activeTab === "accuse") renderActiveView();
          });
        }
      })
      .catch(function (err) {
        console.error("[comment_admin] load failed:", err);
        showAlert("댓글 데이터를 불러오지 못했습니다: " + (err && err.message ? err.message : "권한 또는 네트워크 오류"));
        var content = document.getElementById("commentContentArea");
        if (content) {
          content.innerHTML =
            '<div class="ca-empty"><i class="fa-solid fa-circle-exclamation"></i>' +
            "<div>데이터를 불러오지 못했습니다. 새로고침을 시도해 주세요.</div></div>";
        }
      })
      .finally(function () {
        state.loading = false;
        setCommentLoading(false);
        if (refreshBtn) refreshBtn.disabled = false;
      });
  }

  function loadUserStatuses(uids) {
    return Promise.all(
      uids.map(function (uid) {
        return rtdb
          .ref("users_moved/" + uid + "/status")
          .get()
          .then(function (snap) {
            state.userStatusMap[uid] = snap.exists() ? snap.val() : null;
          })
          .catch(function () {
            state.userStatusMap[uid] = null;
          });
      })
    );
  }

  function fetchSingleUserStatus(uid) {
    if (!uid) return Promise.resolve(null);
    return rtdb
      .ref("users_moved/" + uid + "/status")
      .get()
      .then(function (snap) {
        var val = snap.exists() ? snap.val() : null;
        state.userStatusMap[uid] = val;
        return val;
      })
      .catch(function () {
        return null;
      });
  }

  /* ---------------- KPIs & Controls ---------------- */
  function updateKpis() {
    var topCount = state.comments.length;
    var replyCount = 0;
    var todayCount = 0;
    var hiddenCount = 0;

    state.comments.forEach(function (c) {
      if (isWithin24h(c.writtenDate)) todayCount += 1;
      if (c.show !== "normal") hiddenCount += 1;
      c.replies.forEach(function (r) {
        replyCount += 1;
        if (isWithin24h(r.writtenDate)) todayCount += 1;
        if (r.show !== "normal") hiddenCount += 1;
      });
    });

    var pendingAccuses = state.accuses.filter(function (a) { return a.inProgress; }).length;
    var totalAccuses = state.accuses.length;

    var elTotal = document.getElementById("kpiTotalCount");
    var elTotalSub = document.getElementById("kpiTotalSub");
    var elToday = document.getElementById("kpiTodayCount");
    var elPending = document.getElementById("kpiPendingCount");
    var elPendingSub = document.getElementById("kpiPendingSub");
    var elHidden = document.getElementById("kpiHiddenCount");
    var cardPending = document.getElementById("kpiCardPending");

    if (elTotal) elTotal.textContent = (topCount + replyCount).toLocaleString();
    if (elTotalSub) elTotalSub.textContent = "원글 " + topCount.toLocaleString() + " / 대댓글 " + replyCount.toLocaleString();
    if (elToday) elToday.textContent = todayCount.toLocaleString();
    if (elPending) elPending.textContent = pendingAccuses.toLocaleString();
    if (elPendingSub) elPendingSub.textContent = "전체 신고 " + totalAccuses.toLocaleString() + "건";
    if (elHidden) elHidden.textContent = hiddenCount.toLocaleString();
    if (cardPending) cardPending.classList.toggle("has-alert", pendingAccuses > 0);

    var bFeed = document.getElementById("tabBadgeFeed");
    var bAccuse = document.getElementById("tabBadgeAccuse");
    var bRegions = document.getElementById("tabBadgeRegions");
    var bFeedback = document.getElementById("tabBadgeFeedback");
    if (bFeed) bFeed.textContent = String(topCount + replyCount);
    if (bAccuse) {
      bAccuse.textContent = String(pendingAccuses > 0 ? pendingAccuses : totalAccuses);
      bAccuse.classList.toggle("is-danger", pendingAccuses > 0);
    }
    if (bRegions) bRegions.textContent = String(state.regionStats.length);
    if (bFeedback) bFeedback.textContent = String((state.appFeedbacks || []).length);
  }

  function populateRegionDropdown() {
    var sel = document.getElementById("regionSelectFilter");
    if (!sel) return;
    var prev = state.regionFilter;
    var sorted = state.regionStats.slice().sort(function (a, b) {
      return b.totalCount - a.totalCount;
    });
    var html = '<option value="ALL">전체 지역 (' + sorted.length + '곳)</option>';
    sorted.forEach(function (r) {
      html +=
        '<option value="' + escapeHtml(r.regionId) + '">' +
        escapeHtml(r.regionName) + " (" + r.totalCount + ")</option>";
    });
    sel.innerHTML = html;
    if (prev !== "ALL" && sorted.some(function (r) { return r.regionId === prev; })) {
      sel.value = prev;
    } else {
      sel.value = "ALL";
      state.regionFilter = "ALL";
    }
  }

  function renderFilterChips() {
    var group = document.getElementById("filterChipGroup");
    var regionSel = document.getElementById("regionSelectFilter");
    var regionSort = document.getElementById("regionSortSelect");
    if (!group) return;

    if (state.activeTab === "feed") {
      if (regionSel) regionSel.style.display = "";
      if (regionSort) regionSort.style.display = "none";
      var feedChips = [
        { id: "all", label: "전체" },
        { id: "today", label: "오늘 작성" },
        { id: "normal", label: "정상" },
        { id: "hidden", label: "숨김" },
        { id: "deleted", label: "삭제됨" }
      ];
      group.innerHTML = feedChips
        .map(function (c) {
          return (
            '<button type="button" class="ca-chip' +
            (state.feedStatusFilter === c.id ? " active" : "") +
            '" data-feed-filter="' + c.id + '">' + c.label + "</button>"
          );
        })
        .join("");
    } else if (state.activeTab === "accuse") {
      if (regionSel) regionSel.style.display = "none";
      if (regionSort) regionSort.style.display = "none";
      var accuseChips = [
        { id: "pending", label: "미처리" },
        { id: "done", label: "처리 완료" },
        { id: "all", label: "전체 신고" }
      ];
      group.innerHTML = accuseChips
        .map(function (c) {
          return (
            '<button type="button" class="ca-chip' +
            (state.accuseStatusFilter === c.id ? " active" : "") +
            '" data-accuse-filter="' + c.id + '">' + c.label + "</button>"
          );
        })
        .join("");
    } else {
      if (regionSel) regionSel.style.display = "none";
      if (regionSort) regionSort.style.display = "";
      group.innerHTML = '<span style="font-size:12.5px;font-weight:700;color:#475569;">댓글이 1건 이상 등록된 지역만 표시됩니다</span>';
    }
  }

  /* ---------------- Filtering & Rendering ---------------- */
  function matchesFeedFilter(c) {
    if (state.regionFilter !== "ALL" && c.regionId !== state.regionFilter) return false;

    var status = state.feedStatusFilter;
    if (status === "today") {
      var anyToday = isWithin24h(c.writtenDate) || c.replies.some(function (r) { return isWithin24h(r.writtenDate); });
      if (!anyToday) return false;
    } else if (status === "normal") {
      if (c.show !== "normal") return false;
    } else if (status === "hidden") {
      var anyHidden = (c.show === "accused" || c.show === "restricted_word") ||
        c.replies.some(function (r) { return r.show === "accused" || r.show === "restricted_word"; });
      if (!anyHidden) return false;
    } else if (status === "deleted") {
      var anyDeleted = c.show === "deleted" || c.replies.some(function (r) { return r.show === "deleted"; });
      if (!anyDeleted) return false;
    }

    var q = state.searchQuery.trim().toLowerCase();
    if (q) {
      var hay = [c.regionName, c.regionId, c.complexName, c.complexCode, c.email, c.uid, c.comment, c.commentId]
        .concat(c.replies.map(function (r) { return r.email + " " + r.uid + " " + r.comment; }))
        .join(" ")
        .toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  }

  function renderActiveView() {
    var container = document.getElementById("commentContentArea");
    var countEl = document.getElementById("resultCountText");
    var resetBtn = document.getElementById("btnResetFilters");
    if (!container) return;

    var hasFilter = Boolean(
      state.searchQuery.trim() ||
      (state.activeTab === "feed" && (state.feedStatusFilter !== "all" || state.regionFilter !== "ALL")) ||
      (state.activeTab === "accuse" && state.accuseStatusFilter !== "pending")
    );
    if (resetBtn) resetBtn.style.display = hasFilter ? "" : "none";

    if (state.activeTab === "feed") {
      renderFeedView(container, countEl);
    } else if (state.activeTab === "accuse") {
      renderAccuseView(container, countEl);
    } else if (state.activeTab === "feedback") {
      renderFeedbackView(container, countEl);
    } else {
      renderRegionsView(container, countEl);
    }
  }

  function renderFeedView(container, countEl) {
    var filtered = state.comments.filter(matchesFeedFilter);
    if (countEl) {
      countEl.textContent = "총 " + filtered.length.toLocaleString() + "개 스레드 표시 중";
    }

    if (filtered.length === 0) {
      container.innerHTML =
        '<div class="ca-empty"><i class="fa-regular fa-comment-dots"></i>' +
        "<div>조건에 맞는 댓글이 없습니다.</div></div>";
      return;
    }

    var slice = filtered.slice(0, state.visibleLimit);
    var html = slice.map(renderCommentCard).join("");

    if (filtered.length > state.visibleLimit) {
      var remaining = filtered.length - state.visibleLimit;
      html +=
        '<div class="ca-load-more-wrap">' +
        '<button type="button" class="ca-btn dark" data-action="load-more">더 보기 (' + remaining.toLocaleString() + "건 남음)</button>" +
        "</div>";
    }
    container.innerHTML = html;
  }

  function renderCommentCard(c) {
    var st = showStatusMeta(c.show);
    var cardCls = "ca-card";
    if (st.key === "accused" || st.key === "restricted_word") cardCls += " is-hidden-post";
    if (st.key === "deleted") cardCls += " is-deleted-post";

    var repliesHtml = "";
    if (c.replies.length > 0) {
      repliesHtml =
        '<div class="ca-replies">' +
        c.replies.map(function (r) {
          var rst = showStatusMeta(r.show);
          var rCls = "ca-reply-item";
          if (rst.key === "accused" || rst.key === "restricted_word") rCls += " is-hidden-post";
          if (rst.key === "deleted") rCls += " is-deleted-post";
          return (
            '<div class="' + rCls + '">' +
              '<div class="ca-card-head">' +
                '<div class="ca-author-row">' +
                  '<span class="ca-badge type-reply">대댓글</span>' +
                  '<span class="ca-badge ' + rst.cls + '">' + escapeHtml(rst.label) + "</span>" +
                  '<span class="ca-author-email">' + escapeHtml(r.email) + "</span>" +
                  (r.uid ? '<button type="button" class="ca-uid-chip" data-action="copy" data-copy="' + escapeHtml(r.uid) + '" title="UID 복사">' + escapeHtml(r.uid.slice(0, 10)) + "...</button>" : "") +
                "</div>" +
                '<span class="ca-time num" title="' + escapeHtml(formatDateTime(r.writtenDate)) + '">' + escapeHtml(formatRelativeTime(r.writtenDate)) + "</span>" +
              "</div>" +
              '<div class="ca-reply-body">' + escapeHtml(r.comment) + "</div>" +
              '<div class="ca-card-foot">' +
                '<div class="ca-meta-stats"><span><i class="fa-regular fa-heart"></i> ' + r.likeit + "</span></div>" +
                '<div class="ca-actions">' +
                  (r.show === "normal"
                    ? '<button type="button" class="ca-btn warn" data-action="set-show" data-show="accused" data-doc-path="' + escapeHtml(r.docPath) + '" data-comment-id="' + escapeHtml(r.commentId) + '" data-reply-id="' + escapeHtml(r.replyId) + '">숨김</button>'
                    : '<button type="button" class="ca-btn success" data-action="set-show" data-show="normal" data-doc-path="' + escapeHtml(r.docPath) + '" data-comment-id="' + escapeHtml(r.commentId) + '" data-reply-id="' + escapeHtml(r.replyId) + '">복구</button>') +
                  '<button type="button" class="ca-btn danger" data-action="hard-delete" data-doc-path="' + escapeHtml(r.docPath) + '" data-comment-id="' + escapeHtml(r.commentId) + '" data-reply-id="' + escapeHtml(r.replyId) + '">영구 삭제</button>' +
                  (r.uid ? '<button type="button" class="ca-btn" data-action="open-restrict" data-uid="' + escapeHtml(r.uid) + '" data-email="' + escapeHtml(r.email) + '">제재</button>' : "") +
                "</div>" +
              "</div>" +
            "</div>"
          );
        }).join("") +
        "</div>";
    }

    return (
      '<article class="' + cardCls + '">' +
        '<div class="ca-card-head">' +
          '<div class="ca-card-badges">' +
            '<span class="ca-badge region" data-action="filter-region" data-region-id="' + escapeHtml(c.regionId) + '">' + escapeHtml(c.regionName) + "</span>" +
            (c.complexName ? '<span class="ca-badge complex"><i class="fa-solid fa-building"></i> ' + escapeHtml(c.complexName) + "</span>" : "") +
            '<span class="ca-badge ' + st.cls + '">' + escapeHtml(st.label) + "</span>" +
            (isWithin24h(c.writtenDate) ? '<span class="ca-badge status-normal">NEW</span>' : "") +
          "</div>" +
          '<span class="ca-time num" title="' + escapeHtml(formatDateTime(c.writtenDate)) + '">' +
            escapeHtml(formatRelativeTime(c.writtenDate)) + " (" + escapeHtml(formatDateTime(c.writtenDate)) + ")" +
          "</span>" +
        "</div>" +
        '<div class="ca-author-row">' +
          '<i class="fa-solid fa-user-pen" style="color:#64748b;"></i>' +
          '<span class="ca-author-email">' + escapeHtml(c.email) + "</span>" +
          (c.uid ? '<button type="button" class="ca-uid-chip" data-action="copy" data-copy="' + escapeHtml(c.uid) + '" title="UID 복사">' + escapeHtml(c.uid) + "</button>" : "") +
        "</div>" +
        '<div class="ca-body">' + escapeHtml(c.comment) + "</div>" +
        '<div class="ca-card-foot">' +
          '<div class="ca-meta-stats">' +
            '<span><i class="fa-regular fa-heart"></i> ' + c.likeit + "</span>" +
            '<span><i class="fa-regular fa-comment"></i> 대댓글 ' + c.replies.length + "</span>" +
          "</div>" +
          '<div class="ca-actions">' +
            (c.show === "normal"
              ? '<button type="button" class="ca-btn warn" data-action="set-show" data-show="accused" data-doc-path="' + escapeHtml(c.docPath) + '" data-comment-id="' + escapeHtml(c.commentId) + '">숨김</button>'
              : '<button type="button" class="ca-btn success" data-action="set-show" data-show="normal" data-doc-path="' + escapeHtml(c.docPath) + '" data-comment-id="' + escapeHtml(c.commentId) + '">복구</button>') +
            (c.show !== "deleted"
              ? '<button type="button" class="ca-btn" data-action="set-show" data-show="deleted" data-doc-path="' + escapeHtml(c.docPath) + '" data-comment-id="' + escapeHtml(c.commentId) + '">삭제 표시</button>'
              : "") +
            '<button type="button" class="ca-btn danger" data-action="hard-delete" data-doc-path="' + escapeHtml(c.docPath) + '" data-comment-id="' + escapeHtml(c.commentId) + '">영구 삭제</button>' +
            (c.uid ? '<button type="button" class="ca-btn" data-action="open-restrict" data-uid="' + escapeHtml(c.uid) + '" data-email="' + escapeHtml(c.email) + '">작성자 제재</button>' : "") +
          "</div>" +
        "</div>" +
        repliesHtml +
      "</article>"
    );
  }

  function findTargetComment(docPathOrRegionId, commentId, replyId) {
    var parent =
      state.commentIndex[docPathOrRegionId + "::" + commentId] ||
      state.commentIndex["realrankus_comment/" + docPathOrRegionId + "::" + commentId] ||
      state.commentById[commentId] ||
      null;
    if (!parent) return null;
    if (!replyId) return parent;
    for (var i = 0; i < parent.replies.length; i++) {
      if (parent.replies[i].replyId === replyId) return parent.replies[i];
    }
    return null;
  }

  function renderAccuseView(container, countEl) {
    var q = state.searchQuery.trim().toLowerCase();
    var filtered = state.accuses.filter(function (a) {
      if (state.accuseStatusFilter === "pending" && !a.inProgress) return false;
      if (state.accuseStatusFilter === "done" && a.inProgress) return false;
      if (q) {
        var hay = [a.regionName, a.regionId, a.accuseType, a.accuseReason, a.accusedContent, a.accusedEmail, a.accusedUid, a.accuserEmail]
          .join(" ")
          .toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (countEl) {
      countEl.textContent = "신고 내역 " + filtered.length.toLocaleString() + "건";
    }

    if (filtered.length === 0) {
      var emptyMsg = state.accuseStatusFilter === "pending"
        ? "미처리 신고가 없습니다."
        : "조건에 맞는 신고 내역이 없습니다.";
      container.innerHTML =
        '<div class="ca-empty"><i class="fa-regular fa-circle-check"></i><div>' + escapeHtml(emptyMsg) + "</div></div>";
      return;
    }

    container.innerHTML = filtered.map(function (a) {
      var target = findTargetComment(a.regionId, a.commentId, a.replyId);
      var targetDocPath = target ? target.docPath : (a.regionId ? "realrankus_comment/" + a.regionId : "");
      var targetComplexName = target && target.complexName ? target.complexName : "";
      var targetMeta = target
        ? showStatusMeta(target.show)
        : { key: "missing", label: "원글 없음(삭제됨)", cls: "status-deleted" };
      var uStat = state.userStatusMap[a.accusedUid];
      var isBlocked = uStat && (uStat.blocked === true || uStat.blocked === "true");
      var blockSummary = uStat
        ? (isBlocked
          ? "제한 중 (" + (uStat.block_days || 0) + "일, ~ " + (uStat.block_end || "-") + ")"
          : "정상 (누적 신고 " + (uStat.accused || 0) + "회)")
        : "상태 정보 없음";

      return (
        '<article class="ca-card' + (a.inProgress ? " is-hidden-post" : "") + '">' +
          '<div class="ca-card-head">' +
            '<div class="ca-card-badges">' +
              '<span class="ca-badge ' + (a.inProgress ? "status-pending" : "status-done") + '">' +
                (a.inProgress ? "미처리" : "처리 완료") +
              "</span>" +
              '<span class="ca-badge region">' + escapeHtml(a.regionName) + "</span>" +
              (targetComplexName ? '<span class="ca-badge complex"><i class="fa-solid fa-building"></i> ' + escapeHtml(targetComplexName) + "</span>" : "") +
              '<span class="ca-badge status-accused">' + escapeHtml(a.accuseType) + "</span>" +
            "</div>" +
            '<div class="ca-actions">' +
              '<span class="ca-time num">' + escapeHtml(formatDateTime(a.writtenDate)) + "</span>" +
              (a.inProgress
                ? '<button type="button" class="ca-btn success" data-action="toggle-accuse" data-accuse-id="' + escapeHtml(a.accuseId) + '" data-next="false">처리 완료</button>'
                : '<button type="button" class="ca-btn warn" data-action="toggle-accuse" data-accuse-id="' + escapeHtml(a.accuseId) + '" data-next="true">미처리로 변경</button>') +
            "</div>" +
          "</div>" +
          '<div class="ca-body">' + escapeHtml(a.accusedContent || "(원문 없음)") + "</div>" +
          '<div class="ca-accuse-grid">' +
            '<div class="ca-accuse-box">' +
              '<div class="ca-accuse-box-title"><span>신고 상세 및 원글 조치</span><span class="ca-badge ' + targetMeta.cls + '">' + escapeHtml(targetMeta.label) + "</span></div>" +
              '<div class="ca-kv-row"><span class="ca-kv-key">신고 사유</span><span class="ca-kv-val">' + escapeHtml(a.accuseReason || a.accuseType) + "</span></div>" +
              '<div class="ca-kv-row"><span class="ca-kv-key">신고자</span><span class="ca-kv-val">' + escapeHtml(a.accuserEmail || "-") + "</span></div>" +
              '<div class="ca-kv-row"><span class="ca-kv-key">대상 ID</span><span class="ca-kv-val num">' + escapeHtml(a.commentId + (a.replyId ? " > " + a.replyId : "")) + "</span></div>" +
              '<div class="ca-actions" style="margin-top:4px;">' +
                '<button type="button" class="ca-btn warn" data-action="set-show" data-show="accused" data-doc-path="' + escapeHtml(targetDocPath) + '" data-comment-id="' + escapeHtml(a.commentId) + '" data-reply-id="' + escapeHtml(a.replyId) + '"' + (!target ? " disabled" : "") + ">글 숨김</button>" +
                '<button type="button" class="ca-btn success" data-action="set-show" data-show="normal" data-doc-path="' + escapeHtml(targetDocPath) + '" data-comment-id="' + escapeHtml(a.commentId) + '" data-reply-id="' + escapeHtml(a.replyId) + '"' + (!target ? " disabled" : "") + ">글 복구</button>" +
                '<button type="button" class="ca-btn" data-action="set-show" data-show="deleted" data-doc-path="' + escapeHtml(targetDocPath) + '" data-comment-id="' + escapeHtml(a.commentId) + '" data-reply-id="' + escapeHtml(a.replyId) + '"' + (!target ? " disabled" : "") + ">삭제 표시</button>" +
                '<button type="button" class="ca-btn danger" data-action="hard-delete" data-doc-path="' + escapeHtml(targetDocPath) + '" data-comment-id="' + escapeHtml(a.commentId) + '" data-reply-id="' + escapeHtml(a.replyId) + '"' + (!target ? " disabled" : "") + ">영구 삭제</button>" +
              "</div>" +
            "</div>" +
            '<div class="ca-accuse-box">' +
              '<div class="ca-accuse-box-title"><span>피신고자 상태 및 제재</span></div>' +
              '<div class="ca-kv-row"><span class="ca-kv-key">작성자</span><span class="ca-kv-val">' + escapeHtml(a.accusedEmail || "-") + "</span></div>" +
              '<div class="ca-kv-row"><span class="ca-kv-key">UID</span><span class="ca-kv-val num">' + escapeHtml(a.accusedUid || "-") + "</span></div>" +
              '<div class="ca-kv-row"><span class="ca-kv-key">현재 상태</span><span class="ca-kv-val">' + escapeHtml(blockSummary) + "</span></div>" +
              '<div class="ca-actions" style="margin-top:4px;">' +
                '<button type="button" class="ca-btn success" data-action="quick-restrict" data-uid="' + escapeHtml(a.accusedUid) + '" data-days="0"' + (!a.accusedUid ? " disabled" : "") + ">제한 해제</button>" +
                '<button type="button" class="ca-btn warn" data-action="quick-restrict" data-uid="' + escapeHtml(a.accusedUid) + '" data-days="1"' + (!a.accusedUid ? " disabled" : "") + ">1일</button>" +
                '<button type="button" class="ca-btn warn" data-action="quick-restrict" data-uid="' + escapeHtml(a.accusedUid) + '" data-days="3"' + (!a.accusedUid ? " disabled" : "") + ">3일</button>" +
                '<button type="button" class="ca-btn warn" data-action="quick-restrict" data-uid="' + escapeHtml(a.accusedUid) + '" data-days="7"' + (!a.accusedUid ? " disabled" : "") + ">7일</button>" +
                '<button type="button" class="ca-btn danger" data-action="quick-restrict" data-uid="' + escapeHtml(a.accusedUid) + '" data-days="30"' + (!a.accusedUid ? " disabled" : "") + ">30일</button>" +
              "</div>" +
            "</div>" +
          "</div>" +
        "</article>"
      );
    }).join("");
  }

  function renderRegionsView(container, countEl) {
    var q = state.searchQuery.trim().toLowerCase();
    var list = state.regionStats.filter(function (r) {
      if (!q) return true;
      return r.regionName.toLowerCase().indexOf(q) !== -1 || r.regionId.toLowerCase().indexOf(q) !== -1;
    });

    if (state.regionSort === "count") {
      list.sort(function (a, b) { return b.totalCount - a.totalCount || b.latestTs - a.latestTs; });
    } else if (state.regionSort === "name") {
      list.sort(function (a, b) { return a.regionName.localeCompare(b.regionName, "ko"); });
    } else {
      list.sort(function (a, b) { return b.latestTs - a.latestTs; });
    }

    if (countEl) {
      countEl.textContent = "활성 지역 " + list.length.toLocaleString() + "곳";
    }

    if (list.length === 0) {
      container.innerHTML =
        '<div class="ca-empty"><i class="fa-solid fa-map-location-dot"></i>' +
        "<div>댓글이 등록된 지역이 없습니다.</div></div>";
      return;
    }

    container.innerHTML =
      '<div class="ca-region-grid">' +
      list.map(function (r) {
        return (
          '<button type="button" class="ca-region-card" data-action="filter-region" data-region-id="' + escapeHtml(r.regionId) + '">' +
            '<div class="ca-region-name" title="' + escapeHtml(r.regionName) + '">' + escapeHtml(r.regionName) + "</div>" +
            '<div class="ca-region-id" title="' + escapeHtml(r.regionId) + '">' + escapeHtml(r.regionId) + "</div>" +
            '<div class="ca-region-counts">' +
              '<span class="ca-region-total num">댓글 ' + r.totalCount.toLocaleString() + "건</span>" +
              (r.todayCount > 0 ? '<span class="ca-region-today num">+' + r.todayCount + " 오늘</span>" : "") +
            "</div>" +
            '<div class="ca-region-last num">최근 작성: ' + (r.latestTs ? escapeHtml(formatRelativeTime(new Date(r.latestTs))) : "-") + "</div>" +
          "</button>"
        );
      }).join("") +
      "</div>";
  }

  function renderFeedbackView(container, countEl) {
    var q = state.searchQuery.trim().toLowerCase();
    var list = (state.appFeedbacks || []).filter(function (fb) {
      if (!q) return true;
      return (fb.platform + " " + fb.message + " " + fb.rating).toLowerCase().indexOf(q) !== -1;
    });

    if (countEl) {
      countEl.textContent = "앱 개선 의견 " + list.length.toLocaleString() + "건 (1~3점 내부 피드백)";
    }

    if (list.length === 0) {
      container.innerHTML =
        '<div class="ca-empty"><i class="fa-regular fa-comment-dots"></i>' +
        "<div>접수된 앱 개선 의견이 없습니다.</div></div>";
      return;
    }

    container.innerHTML = list.map(function (fb) {
      var dtText = fb.tsMs ? new Date(fb.tsMs).toLocaleString("ko-KR") : "-";
      var ratingText = fb.rating ? ("★ " + fb.rating + "점") : "-";
      return (
        '<article class="ca-card">' +
          '<div class="ca-card-head">' +
            '<div class="ca-meta-left">' +
              '<span class="ca-badge region">' + escapeHtml(String(fb.platform).toUpperCase()) + "</span>" +
              '<span class="ca-badge" style="background:#fef3c7;color:#b45309;border-color:#fde68a;">' + escapeHtml(ratingText) + "</span>" +
              '<span class="ca-time num">' + escapeHtml(dtText) + "</span>" +
            "</div>" +
            '<div class="ca-actions">' +
              '<button type="button" class="ca-btn danger" data-action="delete-feedback" data-feedback-id="' + escapeHtml(fb.id) + '">삭제</button>' +
            "</div>" +
          "</div>" +
          '<div class="ca-body" style="white-space:pre-wrap;word-break:break-word;">' + escapeHtml(fb.message || "(내용 없음)") + "</div>" +
        "</article>"
      );
    }).join("");
  }

  /* ---------------- Moderation Actions ---------------- */
  function setCommentShow(docPath, commentId, replyId, nextShow) {
    if (!docPath || !commentId) return;
    var isSubPost = docPath.indexOf("/posts/") !== -1;
    var fieldPath = isSubPost
      ? (replyId ? "reply." + replyId + ".show" : "show")
      : (replyId ? commentId + ".reply." + replyId + ".show" : commentId + ".show");

    var updateObj = {};
    updateObj[fieldPath] = nextShow;

    db.doc(docPath)
      .update(updateObj)
      .then(function () {
        var target = findTargetComment(docPath, commentId, replyId);
        if (target) target.show = nextShow;
        updateKpis();
        renderActiveView();
        var meta = showStatusMeta(nextShow);
        showToast("글 상태를 '" + meta.label + "'(으)로 변경했습니다.");
      })
      .catch(function (err) {
        console.error("[comment_admin] setCommentShow failed:", err);
        showAlert("상태 변경에 실패했습니다: " + (err && err.message ? err.message : "오류"));
      });
  }

  function executeHardDelete(docPath, commentId, replyId) {
    if (!docPath || !commentId) return;
    var isSubPost = docPath.indexOf("/posts/") !== -1;
    var deletePromise;
    if (isSubPost) {
      if (replyId) {
        var subUpdate = {};
        subUpdate["reply." + replyId] = firebase.firestore.FieldValue.delete();
        deletePromise = db.doc(docPath).update(subUpdate);
      } else {
        deletePromise = db.doc(docPath).delete();
      }
    } else {
      var fieldPath = replyId ? commentId + ".reply." + replyId : commentId;
      var updateObj = {};
      updateObj[fieldPath] = firebase.firestore.FieldValue.delete();
      deletePromise = db.doc(docPath).update(updateObj);
    }

    deletePromise
      .then(function () {
        closeModal();
        if (replyId) {
          var parent = state.commentIndex[docPath + "::" + commentId];
          if (parent) {
            parent.replies = parent.replies.filter(function (r) { return r.replyId !== replyId; });
          }
        } else {
          state.comments = state.comments.filter(function (c) {
            return !(c.docPath === docPath && c.commentId === commentId);
          });
          delete state.commentIndex[docPath + "::" + commentId];
          delete state.commentById[commentId];
        }
        rebuildRegionStatsFromMemory();
        populateRegionDropdown();
        updateKpis();
        renderActiveView();
        showToast("영구 삭제되었습니다.");
      })
      .catch(function (err) {
        closeModal();
        console.error("[comment_admin] hardDelete failed:", err);
        showAlert("영구 삭제에 실패했습니다: " + (err && err.message ? err.message : "오류"));
      });
  }

  function rebuildRegionStatsFromMemory() {
    var map = {};
    state.comments.forEach(function (c) {
      if (!map[c.regionId]) {
        map[c.regionId] = {
          regionId: c.regionId,
          regionName: c.regionName,
          commentCount: 0,
          replyCount: 0,
          totalCount: 0,
          todayCount: 0,
          latestTs: 0
        };
      }
      var st = map[c.regionId];
      st.commentCount += 1;
      st.replyCount += c.replies.length;
      st.totalCount = st.commentCount + st.replyCount;
      if (c.writtenTs > st.latestTs) st.latestTs = c.writtenTs;
      if (isWithin24h(c.writtenDate)) st.todayCount += 1;
      c.replies.forEach(function (r) {
        if (r.writtenTs > st.latestTs) st.latestTs = r.writtenTs;
        if (isWithin24h(r.writtenDate)) st.todayCount += 1;
      });
    });
    state.regionStats = Object.keys(map).map(function (k) { return map[k]; });
  }

  function toggleAccuseProgress(accuseId, nextInProgress) {
    if (!accuseId) return;
    var updateObj = {};
    updateObj[accuseId + ".in_progress"] = nextInProgress;

    db.collection("realrankus_comment")
      .doc("accuse_list")
      .update(updateObj)
      .then(function () {
        state.accuses.forEach(function (a) {
          if (a.accuseId === accuseId) a.inProgress = nextInProgress;
        });
        state.accuses.sort(function (a, b) {
          if (a.inProgress !== b.inProgress) return a.inProgress ? -1 : 1;
          return b.writtenTs - a.writtenTs;
        });
        updateKpis();
        renderActiveView();
        showToast(nextInProgress ? "미처리 상태로 되돌렸습니다." : "신고를 처리 완료로 표시했습니다.");
      })
      .catch(function (err) {
        console.error("[comment_admin] toggleAccuseProgress failed:", err);
        showAlert("신고 상태 변경에 실패했습니다: " + (err && err.message ? err.message : "오류"));
      });
  }

  function applyUserRestriction(uid, days) {
    if (!uid) return;
    var now = new Date();
    var nowStr = formatRtdbTimestamp(now);
    var payload;

    if (days <= 0) {
      payload = {
        blocked: "false",
        block_days: 0,
        block_end: nowStr
      };
    } else {
      var end = new Date(now.getTime());
      end.setDate(end.getDate() + days);
      payload = {
        blocked: "true",
        block_days: days,
        block_start: nowStr,
        block_end: formatRtdbTimestamp(end)
      };
    }

    rtdb
      .ref("users_moved/" + uid + "/status")
      .update(payload)
      .then(function () {
        var prev = state.userStatusMap[uid] || {};
        state.userStatusMap[uid] = Object.assign({}, prev, payload);
        closeModal();
        if (state.activeTab === "accuse") renderActiveView();
        showToast(days <= 0 ? "사용자 제한을 해제했습니다." : "사용자에게 " + days + "일 작성 제한을 적용했습니다.");
      })
      .catch(function (err) {
        closeModal();
        console.error("[comment_admin] applyUserRestriction failed:", err);
        showAlert("사용자 제재 반영에 실패했습니다: " + (err && err.message ? err.message : "오류"));
      });
  }

  /* ---------------- Modals ---------------- */
  function openModal(title, bodyHtml, footHtml) {
    var backdrop = document.getElementById("caModalBackdrop");
    var titleEl = document.getElementById("caModalTitle");
    var bodyEl = document.getElementById("caModalBody");
    var footEl = document.getElementById("caModalFoot");
    if (!backdrop || !titleEl || !bodyEl || !footEl) return;
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    footEl.innerHTML = footHtml;
    backdrop.classList.add("is-open");
    backdrop.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    var backdrop = document.getElementById("caModalBackdrop");
    if (!backdrop) return;
    backdrop.classList.remove("is-open");
    backdrop.setAttribute("aria-hidden", "true");
  }

  function openHardDeleteModal(docPath, commentId, replyId) {
    var targetLabel = replyId ? "선택한 대댓글" : "선택한 원글 (하위 대댓글 포함)";
    openModal(
      "영구 삭제 확인",
      "<div><strong>" + escapeHtml(targetLabel) + "</strong>을 Firestore에서 영구 삭제합니다.</div>" +
      '<div style="color:#b91c1c;font-weight:600;">영구 삭제 후에는 복구할 수 없습니다.</div>',
      '<button type="button" class="ca-btn" id="btnModalCancel">취소</button>' +
      '<button type="button" class="ca-btn danger" id="btnModalConfirmDelete">영구 삭제</button>'
    );

    var btnCancel = document.getElementById("btnModalCancel");
    var btnConfirm = document.getElementById("btnModalConfirmDelete");
    if (btnCancel) btnCancel.addEventListener("click", closeModal);
    if (btnConfirm) {
      btnConfirm.addEventListener("click", function () {
        executeHardDelete(docPath, commentId, replyId);
      });
    }
  }

  function openRestrictModal(uid, email) {
    openModal(
      "작성자 제재 관리",
      "<div><strong>" + escapeHtml(email || uid) + "</strong></div>" +
      '<div id="modalUserStatusText" style="font-size:12.5px;color:#64748b;">현재 제재 상태 조회 중...</div>' +
      '<div class="ca-restrict-grid">' +
        '<button type="button" class="ca-btn success" data-modal-restrict="0">제한 해제</button>' +
        '<button type="button" class="ca-btn warn" data-modal-restrict="1">1일 제한</button>' +
        '<button type="button" class="ca-btn warn" data-modal-restrict="3">3일 제한</button>' +
        '<button type="button" class="ca-btn warn" data-modal-restrict="7">7일 제한</button>' +
        '<button type="button" class="ca-btn danger" data-modal-restrict="15">15일 제한</button>' +
        '<button type="button" class="ca-btn danger" data-modal-restrict="30">30일 제한</button>' +
      "</div>",
      '<button type="button" class="ca-btn" id="btnModalCancel">닫기</button>'
    );

    var btnCancel = document.getElementById("btnModalCancel");
    if (btnCancel) btnCancel.addEventListener("click", closeModal);

    var bodyEl = document.getElementById("caModalBody");
    if (bodyEl) {
      bodyEl.querySelectorAll("[data-modal-restrict]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var days = Number(btn.getAttribute("data-modal-restrict") || 0);
          applyUserRestriction(uid, days);
        });
      });
    }

    fetchSingleUserStatus(uid).then(function (uStat) {
      var stEl = document.getElementById("modalUserStatusText");
      if (!stEl) return;
      if (!uStat) {
        stEl.textContent = "현재 상태: 기록 없음 (정상)";
        return;
      }
      var isBlocked = uStat.blocked === true || uStat.blocked === "true";
      stEl.textContent = isBlocked
        ? "현재 상태: 제한 중 (" + (uStat.block_days || 0) + "일, ~ " + (uStat.block_end || "-") + ")"
        : "현재 상태: 정상 (누적 신고 " + (uStat.accused || 0) + "회)";
    });
  }

  /* ---------------- Tab Switching & Event Binding ---------------- */
  function switchTab(tab) {
    state.activeTab = tab;
    state.visibleLimit = PAGE_SIZE;

    document.querySelectorAll("#commentMainTabs .tab-btn, #commentMainTabs .ca-tab-btn").forEach(function (btn) {
      var active = btn.getAttribute("data-tab") === tab;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    renderFilterChips();
    renderActiveView();
  }

  function bindEvents() {
    var ham = document.getElementById("btnMobileNavMenu");
    var nav = document.getElementById("adminNavLinks");
    var setMobileNavOpen = function (open) {
      if (!ham || !nav) return;
      nav.classList.toggle("is-menu-open", !!open);
      ham.classList.toggle("is-open", !!open);
      ham.setAttribute("aria-expanded", open ? "true" : "false");
      var icon = ham.querySelector("i");
      if (icon) icon.className = open ? "fa-solid fa-xmark" : "fa-solid fa-bars";
    };
    if (ham && nav) {
      ham.addEventListener("click", function (ev) {
        ev.stopPropagation();
        setMobileNavOpen(!nav.classList.contains("is-menu-open"));
      });
      nav.addEventListener("click", function (ev) {
        if (ev.target.closest(".nav-pill")) setMobileNavOpen(false);
      });
      document.addEventListener("click", function (ev) {
        if (!nav.classList.contains("is-menu-open")) return;
        if (!nav.contains(ev.target) && !ham.contains(ev.target)) {
          setMobileNavOpen(false);
        }
      });
    }

    var logoutBtn = document.getElementById("btnLogout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        auth.signOut().then(function () {
          location.replace("./index.html");
        });
      });
    }

    var refreshBtn = document.getElementById("btnRefreshComments");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", function () {
        loadAllData();
      });
    }

    var dismissBtn = document.getElementById("btnDismissAlert");
    if (dismissBtn) dismissBtn.addEventListener("click", hideAlert);

    document.querySelectorAll(".ca-kpi-card[data-kpi-action]").forEach(function (card) {
      card.addEventListener("click", function () {
        var act = card.getAttribute("data-kpi-action");
        if (act === "all") {
          state.feedStatusFilter = "all";
          state.regionFilter = "ALL";
          switchTab("feed");
        } else if (act === "today") {
          state.feedStatusFilter = "today";
          switchTab("feed");
        } else if (act === "accuse") {
          state.accuseStatusFilter = "pending";
          switchTab("accuse");
        } else if (act === "hidden") {
          state.feedStatusFilter = "hidden";
          switchTab("feed");
        }
      });
    });

    document.querySelectorAll("#commentMainTabs .tab-btn, #commentMainTabs .ca-tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.getAttribute("data-tab"));
      });
    });

    function syncFixedHeaderHeights() {
      var topbar = document.querySelector(".topbar");
      var sidebar = document.querySelector(".dashboard-sidebar");
      if (topbar && topbar.offsetHeight) {
        document.documentElement.style.setProperty("--topbar-height", topbar.offsetHeight + "px");
      }
      if (sidebar && sidebar.offsetHeight && window.innerWidth <= 1024) {
        document.documentElement.style.setProperty("--mobile-sidebar-height", sidebar.offsetHeight + "px");
      }
    }
    syncFixedHeaderHeights();
    window.addEventListener("resize", syncFixedHeaderHeights);
    window.addEventListener("orientationchange", function () {
      setTimeout(syncFixedHeaderHeights, 120);
    });

    var filterBar = document.getElementById("filterBar");
    var filterBackdrop = document.getElementById("mobileFilterBackdrop");
    var floatingWrap = document.getElementById("mobileFloatingFilter");
    var btnOpenSheet = document.getElementById("btnOpenFilterSheet");
    var btnCloseSheet = document.getElementById("btnCloseFilterSheet");
    var btnMobileRefresh = document.getElementById("btnMobileRefresh");
    var btnMobileScrollTop = document.getElementById("btnMobileScrollTop");
    var mobileSummaryEl = document.getElementById("mobileFilterSummary");
    var filterSheetHistoryPushed = false;
    var setFilterSheetOpen = function (open, fromPopState) {
      if (!filterBar || !filterBackdrop) return;
      var wasOpen = filterBar.classList.contains("is-sheet-open");
      var nextOpen = !!open;
      filterBar.classList.toggle("is-sheet-open", nextOpen);
      filterBackdrop.classList.toggle("is-open", nextOpen);
      if (floatingWrap) floatingWrap.classList.toggle("is-sheet-open", nextOpen);
      if (nextOpen && !wasOpen) {
        if (!filterSheetHistoryPushed && window.history && typeof window.history.pushState === "function") {
          window.history.pushState({ adminFilterSheet: true }, "");
          filterSheetHistoryPushed = true;
        }
      } else if (!nextOpen && wasOpen) {
        if (fromPopState) {
          filterSheetHistoryPushed = false;
        } else if (filterSheetHistoryPushed) {
          filterSheetHistoryPushed = false;
          if (window.history && typeof window.history.back === "function") {
            window.history.back();
          }
        }
      }
    };
    window.addEventListener("popstate", function () {
      if (filterBar && filterBar.classList.contains("is-sheet-open")) {
        setFilterSheetOpen(false, true);
      }
    });
    var btnTopRefComments = document.getElementById("btnRefreshComments");
    if (btnTopRefComments) btnTopRefComments.addEventListener("click", function () { setFilterSheetOpen(false); });
    var updateMobileSummary = function () {
      if (!mobileSummaryEl) return;
      var parts = [];
      if (state.regionFilter !== "ALL") {
        parts.push(resolveRegionName(state.regionFilter));
      } else {
        parts.push("전체 지역");
      }
      if (state.searchQuery.trim()) {
        parts.push("검색: " + state.searchQuery.trim().slice(0, 8));
      } else {
        parts.push("검색 필터");
      }
      mobileSummaryEl.textContent = parts.join(" / ");
    };
    if (btnOpenSheet) btnOpenSheet.addEventListener("click", function () { setFilterSheetOpen(true); });
    if (btnCloseSheet) btnCloseSheet.addEventListener("click", function () { setFilterSheetOpen(false); });
    if (filterBackdrop) filterBackdrop.addEventListener("click", function () { setFilterSheetOpen(false); });
    if (btnMobileRefresh) btnMobileRefresh.addEventListener("click", function () { loadAllData(); });
    if (btnMobileScrollTop) {
      btnMobileScrollTop.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    }
    var rSelForSummary = document.getElementById("regionSelectFilter");
    if (rSelForSummary) rSelForSummary.addEventListener("change", function () { setTimeout(updateMobileSummary, 20); setFilterSheetOpen(false); });
    var cSearchForSummary = document.getElementById("commentSearchInput");
    if (cSearchForSummary) cSearchForSummary.addEventListener("input", function () { setTimeout(updateMobileSummary, 140); });
    var cResetForSummary = document.getElementById("btnResetFilters");
    if (cResetForSummary) cResetForSummary.addEventListener("click", function () { setTimeout(updateMobileSummary, 20); });
    updateMobileSummary();

    var chipGroup = document.getElementById("filterChipGroup");
    if (chipGroup) {
      chipGroup.addEventListener("click", function (e) {
        var feedBtn = e.target.closest("[data-feed-filter]");
        if (feedBtn) {
          state.feedStatusFilter = feedBtn.getAttribute("data-feed-filter");
          state.visibleLimit = PAGE_SIZE;
          renderFilterChips();
          renderActiveView();
          return;
        }
        var accBtn = e.target.closest("[data-accuse-filter]");
        if (accBtn) {
          state.accuseStatusFilter = accBtn.getAttribute("data-accuse-filter");
          renderFilterChips();
          renderActiveView();
        }
      });
    }

    var regionSel = document.getElementById("regionSelectFilter");
    if (regionSel) {
      regionSel.addEventListener("change", function () {
        state.regionFilter = regionSel.value || "ALL";
        state.visibleLimit = PAGE_SIZE;
        renderActiveView();
      });
    }

    var regionSort = document.getElementById("regionSortSelect");
    if (regionSort) {
      regionSort.addEventListener("change", function () {
        state.regionSort = regionSort.value || "latest";
        renderActiveView();
      });
    }

    var searchInput = document.getElementById("commentSearchInput");
    if (searchInput) {
      var searchTimer = null;
      searchInput.addEventListener("input", function () {
        if (searchTimer) clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
          state.searchQuery = searchInput.value || "";
          state.visibleLimit = PAGE_SIZE;
          renderActiveView();
        }, 120);
      });
    }

    var resetBtn = document.getElementById("btnResetFilters");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state.feedStatusFilter = "all";
        state.accuseStatusFilter = "pending";
        state.regionFilter = "ALL";
        state.searchQuery = "";
        state.visibleLimit = PAGE_SIZE;
        if (searchInput) searchInput.value = "";
        if (regionSel) regionSel.value = "ALL";
        renderFilterChips();
        renderActiveView();
      });
    }

    var contentArea = document.getElementById("commentContentArea");
    if (contentArea) {
      contentArea.addEventListener("click", function (e) {
        var el = e.target.closest("[data-action]");
        if (!el) return;
        var action = el.getAttribute("data-action");

        if (action === "load-more") {
          state.visibleLimit += PAGE_SIZE;
          renderActiveView();
        } else if (action === "copy") {
          var val = el.getAttribute("data-copy") || "";
          if (val && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(val).then(function () {
              showToast("UID를 복사했습니다.");
            });
          }
        } else if (action === "filter-region") {
          var rid = el.getAttribute("data-region-id") || "ALL";
          state.regionFilter = rid;
          state.feedStatusFilter = "all";
          if (regionSel) regionSel.value = rid;
          switchTab("feed");
        } else if (action === "set-show") {
          setCommentShow(
            el.getAttribute("data-doc-path"),
            el.getAttribute("data-comment-id"),
            el.getAttribute("data-reply-id") || "",
            el.getAttribute("data-show")
          );
        } else if (action === "hard-delete") {
          openHardDeleteModal(
            el.getAttribute("data-doc-path"),
            el.getAttribute("data-comment-id"),
            el.getAttribute("data-reply-id") || ""
          );
        } else if (action === "delete-feedback") {
          var fbId = el.getAttribute("data-feedback-id") || "";
          if (!fbId || !confirm("이 앱 개선 의견을 삭제할까요?")) return;
          db.collection("app_feedback").doc(fbId).delete()
            .then(function () {
              state.appFeedbacks = (state.appFeedbacks || []).filter(function (f) { return f.id !== fbId; });
              var bFb = document.getElementById("tabBadgeFeedback");
              if (bFb) bFb.textContent = String(state.appFeedbacks.length);
              renderActiveView();
              showToast("앱 개선 의견을 삭제했습니다.");
            })
            .catch(function (err) {
              console.error("[comment_admin] delete feedback failed:", err);
              showToast("삭제에 실패했습니다.");
            });
        } else if (action === "toggle-accuse") {
          toggleAccuseProgress(
            el.getAttribute("data-accuse-id"),
            el.getAttribute("data-next") === "true"
          );
        } else if (action === "open-restrict") {
          openRestrictModal(
            el.getAttribute("data-uid"),
            el.getAttribute("data-email")
          );
        } else if (action === "quick-restrict") {
          var uid = el.getAttribute("data-uid");
          var days = Number(el.getAttribute("data-days") || 0);
          applyUserRestriction(uid, days);
        }
      });
    }

    var modalBackdrop = document.getElementById("caModalBackdrop");
    var modalClose = document.getElementById("caModalClose");
    if (modalClose) modalClose.addEventListener("click", closeModal);
    if (modalBackdrop) {
      modalBackdrop.addEventListener("click", function (e) {
        if (e.target === modalBackdrop) closeModal();
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeModal();
    });
  }

  /* ---------------- Bootstrap ---------------- */
  document.addEventListener("DOMContentLoaded", function () {
    buildRegionNameMap();
    bindEvents();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(function () {});
    }

    auth.onAuthStateChanged(function (user) {
      var allowed = typeof isAllowedAdminUser === "function"
        ? isAllowedAdminUser(user)
        : (!!user && typeof auth_uid !== "undefined" && user.uid === auth_uid);

      if (!allowed) {
        location.replace("./index.html");
        return;
      }

      var badge = document.getElementById("adminEmailBadge");
      if (badge && user && user.email) {
        badge.textContent = user.email;
      }
      var gate = document.getElementById("authGate");
      var app = document.getElementById("commentApp");
      if (gate) gate.style.display = "none";
      if (app) app.style.display = "";

      if (!state.initialized) {
        state.initialized = true;
        loadAllData();
      }
    });
  });
})();
