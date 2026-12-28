/*
 * [RealRankus 전월 대비 월간 변경 내역(Diff) & 관심단지 월간 브리핑 엔진 (2026-12-28)]
 * - 직전 월 JSON을 지역당 1회 비동기 fetch + 메모리 캐싱하여 파이프라인 수정 없이 즉시 전월 대비 Diff 산출
 * - ① 단지 모달 상단 요약 카드 ② 모달 내 인라인 델타 배지 ③ 상세 비교표 ④ 즐겨찾기 모달/월간 푸시 브리핑
 */
(function () {
  "use strict";

  var R2_MONTHLY_BASE = "https://data.realrankus.com/data/monthly";
  var regionCache = {}; // key: "{month}/{regionKey}" -> Promise<Map<code, record>>

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function tipHtml(title, body) {
    if (window.RealrankusTooltip && typeof window.RealrankusTooltip.buttonHtml === "function") {
      return window.RealrankusTooltip.buttonHtml(title, body);
    }
    return "";
  }

  function getPrevMonth(yyyymm) {
    var s = String(yyyymm || "").trim();
    if (!/^\d{6}$/.test(s)) return null;
    var y = parseInt(s.slice(0, 4), 10);
    var m = parseInt(s.slice(4, 6), 10);
    if (m <= 1) {
      y -= 1;
      m = 12;
    } else {
      m -= 1;
    }
    return String(y) + (m < 10 ? "0" + m : String(m));
  }

  function formatMonthLabel(yyyymm) {
    var s = String(yyyymm || "");
    if (!/^\d{6}$/.test(s)) return s;
    return s.slice(0, 4) + "." + s.slice(4, 6);
  }

  function fetchRegionMap(month, regionKey) {
    if (!month || !regionKey || regionKey.indexOf("Top300") > -1 || regionKey === "1000000000_Korea") {
      return Promise.resolve(null);
    }
    var cacheKey = month + "/" + regionKey;
    if (regionCache[cacheKey]) return regionCache[cacheKey];

    var r2Url = R2_MONTHLY_BASE + "/" + month + "/" + regionKey + ".json";
    var localUrl = "/" + month + "/" + regionKey + ".json";

    var toMap = function (json) {
      var arr = json && Array.isArray(json.data) ? json.data : [];
      var map = {};
      for (var i = 0; i < arr.length; i++) {
        var c = arr[i] && arr[i]["검색코드"];
        if (c != null) map[String(c)] = arr[i];
      }
      return map;
    };

    regionCache[cacheKey] = fetch(r2Url, { cache: "force-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("R2 " + res.status);
        return res.json();
      })
      .catch(function () {
        return fetch(localUrl, { cache: "force-cache" }).then(function (res2) {
          if (!res2.ok) return null;
          return res2.json();
        });
      })
      .then(function (json) {
        return json ? toMap(json) : null;
      })
      .catch(function () {
        return null;
      });

    return regionCache[cacheKey];
  }

  function toNum(v) {
    if (v == null || v === "" || v === "NA" || v === "--") return null;
    var n = Number(String(v).replace(/[^0-9.-]/g, ""));
    return isNaN(n) ? null : n;
  }

  function calcGrade(score) {
    if (typeof window.setGrade === "function") {
      try { return String(window.setGrade(score) || ""); } catch (_) {}
    }
    if (score >= 85) return "S";
    if (score >= 70) return "A";
    if (score >= 55) return "B";
    return "C";
  }

  function computeDiff(prevRec, currRec, prevMonth, currMonth) {
    if (!prevRec || !currRec) return null;
    var rows = [];

    function pushNumDiff(cat, label, key, unit, digits, invertGood, minDelta, scale) {
      var pRaw = toNum(prevRec[key]);
      var cRaw = toNum(currRec[key]);
      if (pRaw === null || cRaw === null) return null;
      var factor = typeof scale === "number" ? scale : 1;
      var p = pRaw * factor;
      var c = cRaw * factor;
      var delta = c - p;
      var absD = Math.abs(delta);
      var threshold = typeof minDelta === "number" ? minDelta : (digits > 0 ? 0.05 : 1);
      if (absD < threshold) return null;

      var good = invertGood ? delta < 0 : delta > 0;
      var fmt = function (val) {
        return (digits > 0 ? val.toFixed(digits) : Math.round(val).toLocaleString()) + unit;
      };
      var sign = delta > 0 ? "+" : "";
      var arrow = invertGood ? (delta < 0 ? "▲" : "▼") : (delta > 0 ? "▲" : "▼");
      var deltaStr = invertGood
        ? (arrow + " " + Math.round(absD) + unit)
        : (arrow + " " + sign + (digits > 0 ? delta.toFixed(digits) : Math.round(delta).toLocaleString()) + unit);

      var row = {
        cat: cat,
        label: label,
        key: key,
        prevText: fmt(p),
        currText: fmt(c),
        deltaText: deltaStr,
        deltaNum: delta,
        direction: good ? "up" : "down"
      };
      rows.push(row);
      return row;
    }

    // 1. 종합 순위(랭크 변동 시에만 표시) 및 등급
    var rankRow = pushNumDiff("종합", "지역 순위", "rank", "위", 0, true, 1);

    var prevScore = toNum(prevRec["가치 총점"]);
    var currScore = toNum(currRec["가치 총점"]);
    if (prevScore !== null && currScore !== null) {
      var pg = calcGrade(prevScore);
      var cg = calcGrade(currScore);
      if (pg && cg && pg !== cg) {
        rows.push({
          cat: "종합",
          label: "입지 등급",
          key: "grade",
          prevText: pg + "등급",
          currText: cg + "등급",
          deltaText: pg + " → " + cg,
          direction: currScore > prevScore ? "up" : "down"
        });
      }
    }

    // 2. 6대 영역 점수
    pushNumDiff("입지점수", "주거 총점", "주거총점", "점", 2, false, 0.05);
    pushNumDiff("입지점수", "교통 총점", "교통총점", "점", 2, false, 0.05);
    pushNumDiff("입지점수", "인프라 총점", "인프라총점", "점", 2, false, 0.05);
    pushNumDiff("입지점수", "학군 총점", "학군총점", "점", 2, false, 0.05);
    pushNumDiff("입지점수", "인구 총점", "인구총점", "점", 2, false, 0.05);
    pushNumDiff("입지점수", "일자리 총점", "일자리총점", "점", 2, false, 0.05);

    // 3. 주변 환경 변동 원인
    pushNumDiff("학군", "1km 이내 학원수", "1km이내학원수", "개", 0, false, 1);
    pushNumDiff("학군", "500m 이내 학원수", "500m이내학원수", "개", 0, false, 1);
    pushNumDiff("학군", "중학교 학업성취도", "중학교학업성취도", "%", 1, false, 0.1);
    pushNumDiff("인프라", "300m 이내 점포수", "300m이내점포수", "개", 0, false, 1);
    pushNumDiff("인프라", "500m 이내 병원수", "500m이내병원수", "개", 0, false, 1);
    pushNumDiff("인프라", "500m 이내 공원수", "500m이내공원수", "개", 0, false, 1);
    pushNumDiff("교통", "30분 이내 거점역", "30분이내주요거점역", "개", 0, false, 1);
    pushNumDiff("주거", "준공 연차", "준공년차", "년차", 0, false, 1);

    // 4. 실거래 / 시세 변화 (매매실거래가, 전세실거래가는 만원 단위 -> 억원 환산)
    var saleRow = pushNumDiff("시세", "매매 실거래가", "매매실거래가", "억", 2, false, 0.05, 0.0001);
    pushNumDiff("시세", "평단가", "평단가", "만", 0, false, 10, 1);
    pushNumDiff("시세", "전세 실거래가", "전세실거래가", "억", 2, false, 0.05, 0.0001);
    pushNumDiff("시세", "전세가율", "전세가율", "%", 1, false, 0.5, 1);

    var prevSaleDate = String(prevRec["f_sales_date"] || "").trim();
    var currSaleDate = String(currRec["f_sales_date"] || "").trim();
    var hasNewDeal = Boolean(currSaleDate && prevSaleDate && currSaleDate !== prevSaleDate);
    if (hasNewDeal && !saleRow) {
      rows.push({
        cat: "시세",
        label: "최근 실거래일",
        key: "f_sales_date",
        prevText: prevSaleDate,
        currText: currSaleDate,
        deltaText: "신규 거래",
        direction: "new"
      });
    }

    // 요약 칩 최대 4개 선별 (우선순위: 순위 -> 매매가/신규거래 -> 학군/인프라/교통 -> 나머지 변동 항목으로 보충)
    var chips = [];
    var usedKeys = {};
    function pushChip(key, text, direction) {
      if (chips.length >= 4) return;
      if (key && usedKeys[key]) return;
      if (key) usedKeys[key] = true;
      chips.push({ text: text, direction: direction });
    }

    if (rankRow) pushChip(rankRow.key, "순위 " + rankRow.deltaText, rankRow.direction);
    if (saleRow) {
      pushChip(saleRow.key, "매매가 " + saleRow.deltaText, saleRow.direction);
    } else if (hasNewDeal) {
      pushChip("f_sales_date", "신규 실거래 등록", "new");
    }

    var fillOrder = ["시세", "학군", "인프라", "교통", "종합", "입지점수", "주거"];
    for (var fi = 0; fi < fillOrder.length && chips.length < 4; fi++) {
      var targetCat = fillOrder[fi];
      for (var ri = 0; ri < rows.length && chips.length < 4; ri++) {
        var r = rows[ri];
        if (r.cat === targetCat && !usedKeys[r.key]) {
          pushChip(r.key, r.label + " " + r.deltaText, r.direction);
        }
      }
    }

    return {
      prevMonth: prevMonth,
      currMonth: currMonth,
      complexName: String(currRec["아파트명"] || ""),
      rows: rows,
      chips: chips,
      rankDelta: rankRow ? -rankRow.deltaNum : 0, // 양수 = 순위 상승
      hasNewDeal: hasNewDeal
    };
  }

  /* ========== ③ 상세 비교 모달 오픈 ========== */
  function openDiffDetailModal(diff) {
    if (!diff || !diff.rows || diff.rows.length === 0) return;
    var existing = document.getElementById("rrMdiffModalBackdrop");
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

    var backdrop = document.createElement("div");
    backdrop.id = "rrMdiffModalBackdrop";
    backdrop.className = "rr-mdiff-modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");

    var rowsHtml = diff.rows.map(function (r) {
      var cls = r.direction === "up" ? "rr-mdiff-val-up" : (r.direction === "down" ? "rr-mdiff-val-down" : "rr-mdiff-val-new");
      return [
        "<tr>",
        "  <td><span class='rr-mdiff-cat-pill'>" + escapeHtml(r.cat) + "</span></td>",
        "  <td>" + escapeHtml(r.label) + "</td>",
        "  <td class='is-num'>" + escapeHtml(r.prevText) + "</td>",
        "  <td class='is-num'>" + escapeHtml(r.currText) + "</td>",
        "  <td class='is-num " + cls + "'>" + escapeHtml(r.deltaText) + "</td>",
        "</tr>"
      ].join("");
    }).join("");

    backdrop.innerHTML = [
      "<div class='rr-mdiff-modal'>",
      "  <div class='rr-mdiff-modal-head'>",
      "    <div>",
      "      <h4 class='rr-mdiff-modal-title'>지난달 대비 변경 내역</h4>",
      "      <div class='rr-mdiff-modal-sub'>" + escapeHtml(diff.complexName) + " (" + formatMonthLabel(diff.prevMonth) + " 대비 " + formatMonthLabel(diff.currMonth) + ")</div>",
      "    </div>",
      "    <button type='button' class='rr-mdiff-modal-close' aria-label='닫기'>&times;</button>",
      "  </div>",
      "  <div class='rr-mdiff-modal-body'>",
      "    <table class='rr-mdiff-table'>",
      "      <thead>",
      "        <tr>",
      "          <th>구분</th>",
      "          <th>항목</th>",
      "          <th class='is-num'>" + formatMonthLabel(diff.prevMonth) + "</th>",
      "          <th class='is-num'>" + formatMonthLabel(diff.currMonth) + "</th>",
      "          <th class='is-num'>변동</th>",
      "        </tr>",
      "      </thead>",
      "      <tbody>" + rowsHtml + "</tbody>",
      "    </table>",
      "  </div>",
      "</div>"
    ].join("");

    var isClosingMdiff = false;
    function closeModal(fromPopState) {
      if (isClosingMdiff) return;
      isClosingMdiff = true;
      backdrop.classList.remove("is-open");
      if (!fromPopState && window.history && window.history.state && window.history.state.rrMdiffModalOpen) {
        try { window.history.back(); } catch (_) {}
      }
      setTimeout(function () {
        if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
      }, 170);
    }
    backdrop._rrCloseMdiff = closeModal;

    backdrop.querySelector(".rr-mdiff-modal-close").onclick = function () { closeModal(false); };
    backdrop.addEventListener("click", function (ev) {
      if (ev.target === backdrop) closeModal(false);
    });

    if (window.history && typeof window.history.pushState === "function") {
      try { window.history.pushState({ rrMdiffModalOpen: true }, "", ""); } catch (_) {}
    }

    document.body.appendChild(backdrop);
    void backdrop.offsetHeight;
    backdrop.classList.add("is-open");
  }

  window.addEventListener("popstate", function () {
    var openEl = document.getElementById("rrMdiffModalBackdrop");
    if (openEl && typeof openEl._rrCloseMdiff === "function") {
      openEl._rrCloseMdiff(true);
    }
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Escape") return;
    var openEl = document.getElementById("rrMdiffModalBackdrop");
    if (openEl && typeof openEl._rrCloseMdiff === "function") {
      openEl._rrCloseMdiff(false);
    }
  });

  /* ========== ② 모달 내 각 지표 옆 인라인 델타 배지 주입 ========== */
  function applyInlineDeltas(container, diff) {
    if (!container || !diff || !diff.rows) return;
    var labelMap = {};
    diff.rows.forEach(function (r) {
      labelMap[r.label] = r;
    });

    var matchers = [
      { key: "주거 총점", textTargets: ["주거"] },
      { key: "교통 총점", textTargets: ["교통"] },
      { key: "인프라 총점", textTargets: ["인프라"] },
      { key: "학군 총점", textTargets: ["학군"] },
      { key: "인구 총점", textTargets: ["인구"] },
      { key: "일자리 총점", textTargets: ["일자리"] }
    ];

    var candidates = container.querySelectorAll(".scoreTitle, .popContent, .card-title, .score_title");
    candidates.forEach(function (el) {
      if (el.querySelector(".rr-inline-delta")) return;
      var txt = (el.textContent || "").trim();
      for (var i = 0; i < matchers.length; i++) {
        var row = labelMap[matchers[i].key];
        if (!row) continue;
        if (matchers[i].textTargets.indexOf(txt) > -1) {
          var badge = document.createElement("span");
          badge.className = "rr-inline-delta is-" + row.direction;
          badge.textContent = row.deltaText;
          el.appendChild(badge);
          break;
        }
      }
    });
  }

  /* ========== ① 단지 모달(#baseModal) 상단 요약 카드 렌더링 ========== */
  var activeRenderSeq = 0;

  function renderInBaseModal(opts) {
    if (!opts || !opts.month || !opts.regionKey || !opts.complexCode || !opts.currentRecord) return;
    var prevMonth = getPrevMonth(opts.month);
    if (!prevMonth) return;

    var seq = ++activeRenderSeq;
    fetchRegionMap(prevMonth, opts.regionKey).then(function (prevMap) {
      if (seq !== activeRenderSeq || !prevMap) return;
      var prevRec = prevMap[String(opts.complexCode)];
      var diff = computeDiff(prevRec, opts.currentRecord, prevMonth, opts.month);
      if (!diff || diff.rows.length === 0) return;

      var detailEl = document.getElementById("aptDetail");
      if (!detailEl) return;

      var oldCard = detailEl.querySelector("#rrMonthlyDiffCard");
      if (oldCard && oldCard.parentNode) oldCard.parentNode.removeChild(oldCard);

      var card = document.createElement("div");
      card.id = "rrMonthlyDiffCard";
      card.className = "rr-mdiff-card";
      card.setAttribute("data-html2canvas-ignore", "true");

      var rawChips = (diff.chips.length > 0 ? diff.chips : diff.rows.map(function (r) {
        return { text: r.label + " " + r.deltaText, direction: r.direction };
      })).slice(0, 4);
      var chipsHtml = rawChips.map(function (ch) {
        return "<span class='rr-mdiff-chip is-" + ch.direction + "'>" + escapeHtml(ch.text) + "</span>";
      }).join("");

      card.innerHTML = [
        "<div class='rr-mdiff-head'>",
        "  <div class='rr-mdiff-title-wrap'>",
        "    <span class='rr-mdiff-title'>지난달 대비 변경</span>",
        "    <span class='rr-mdiff-period'>" + formatMonthLabel(prevMonth) + " 대비</span>",
        "  </div>",
        "  <button type='button' id='rrMdiffOpenDetailBtn' class='rr-mdiff-detail-btn'>자세히 보기 (" + diff.rows.length + ")</button>",
        "</div>",
        "<div class='rr-mdiff-chips'>" + chipsHtml + "</div>"
      ].join("");

      // 2026-12-28: 종합점수 그래프(#valueChart)가 들어 있는 영역 바로 아래에 배치
      var valueCanvas = detailEl.querySelector("#valueChart");
      var chartBody = valueCanvas ? valueCanvas.closest(".card-body") : null;
      if (chartBody && chartBody.parentNode) {
        card.style.margin = "8px 14px 12px";
        if (chartBody.nextSibling) {
          chartBody.parentNode.insertBefore(card, chartBody.nextSibling);
        } else {
          chartBody.parentNode.appendChild(card);
        }
      } else {
        var loginBox = detailEl.querySelector(".loginBox");
        if (loginBox && loginBox.parentNode) {
          card.style.margin = "8px 14px 12px";
          loginBox.parentNode.insertBefore(card, loginBox.nextSibling);
        } else {
          var predWrap = detailEl.querySelector(".baseModalPredTopWrap");
          if (predWrap && predWrap.nextSibling) {
            detailEl.insertBefore(card, predWrap.nextSibling);
          } else {
            detailEl.insertBefore(card, detailEl.firstChild);
          }
        }
      }

      var openBtn = card.querySelector("#rrMdiffOpenDetailBtn");
      if (openBtn) {
        openBtn.onclick = function () { openDiffDetailModal(diff); };
      }

      applyInlineDeltas(detailEl, diff);
    });
  }

  /* ========== ④ 즐겨찾기 모달 월간 변화 브리핑 하이드레이션 ========== */
  function resolveLatestMonth() {
    if (typeof window.thisMonth !== "undefined" && /^\d{6}$/.test(String(window.thisMonth))) {
      return String(window.thisMonth);
    }
    if (typeof window.selectedMonth !== "undefined" && /^\d{6}$/.test(String(window.selectedMonth))) {
      return String(window.selectedMonth);
    }
    var monthSel = document.getElementById("month");
    if (monthSel && monthSel.options && monthSel.options.length > 0) {
      var val = String(monthSel.options[0].value || "");
      if (/^\d{6}$/.test(val)) return val;
    }
    return "202612";
  }

  function hydrateFavoritesModal(backdrop, aptItems) {
    if (!backdrop || !Array.isArray(aptItems) || aptItems.length === 0) return;
    var currMonth = resolveLatestMonth();
    var prevMonth = getPrevMonth(currMonth);
    if (!prevMonth) return;

    var uniqueRegions = [];
    aptItems.forEach(function (it) {
      if (it && it.regionKey && uniqueRegions.indexOf(it.regionKey) === -1) {
        uniqueRegions.push(it.regionKey);
      }
    });
    if (uniqueRegions.length === 0) return;

    var briefingBox = backdrop.querySelector("#rrFavBriefingBox");
    var briefingSub = backdrop.querySelector("#rrFavBriefingSub");
    if (briefingBox) briefingBox.style.display = "flex";

    var fetches = uniqueRegions.map(function (rk) {
      return Promise.all([fetchRegionMap(currMonth, rk), fetchRegionMap(prevMonth, rk)])
        .then(function (pair) { return { regionKey: rk, currMap: pair[0], prevMap: pair[1] }; });
    });

    Promise.all(fetches).then(function (results) {
      var byRegion = {};
      results.forEach(function (r) { byRegion[r.regionKey] = r; });

      var changedCount = 0;
      var topRiser = null;

      aptItems.forEach(function (item) {
        var rData = byRegion[item.regionKey];
        if (!rData || !rData.currMap) return;
        var currRec = rData.currMap[item.complexCode];
        var effectiveCode = item.complexCode;

        // 코드 변경 시 같은 지역 내 정규화된 단지명으로 자동 복구(Self-Healing)
        if (!currRec && window.RealrankusFavorites && typeof window.RealrankusFavorites.normalizeComplexName === "function") {
          var normTarget = window.RealrankusFavorites.normalizeComplexName(item.complexName);
          var keys = Object.keys(rData.currMap);
          for (var k = 0; k < keys.length; k++) {
            var cand = rData.currMap[keys[k]];
            if (cand && window.RealrankusFavorites.normalizeComplexName(cand["아파트명"]) === normTarget) {
              currRec = cand;
              effectiveCode = String(cand["검색코드"] || keys[k]);
              if (typeof window.RealrankusFavorites.migrateCode === "function") {
                window.RealrankusFavorites.migrateCode(item.complexCode, effectiveCode, cand["아파트명"]);
              }
              break;
            }
          }
        }

        var slot = backdrop.querySelector("[data-fav-diff-slot='" + item.complexCode + "']");
        if (!currRec) {
          if (slot) {
            slot.innerHTML = "<span class='rr-fav-diff-chip'>현재 월 데이터 미확인</span>";
          }
          return;
        }
        if (!rData.prevMap) return;

        var prevRec = rData.prevMap[effectiveCode] || rData.prevMap[item.complexCode];
        var diff = computeDiff(prevRec, currRec, prevMonth, currMonth);
        if (!diff || diff.rows.length === 0) return;

        changedCount += 1;
        if (diff.rankDelta > 0 && (!topRiser || diff.rankDelta > topRiser.rankDelta)) {
          topRiser = { name: item.complexName, rankDelta: diff.rankDelta };
        }

        if (slot) {
          var miniChips = diff.chips.slice(0, 3).map(function (ch) {
            return "<span class='rr-fav-diff-chip is-" + ch.direction + "'>" + escapeHtml(ch.text) + "</span>";
          }).join("");
          slot.innerHTML = miniChips;
        }
      });

      if (briefingSub) {
        if (changedCount === 0) {
          briefingSub.textContent = formatMonthLabel(currMonth) + " 기준 관심단지 " + aptItems.length + "곳의 주요 변동이 없습니다.";
        } else {
          var highlight = "";
          if (topRiser && topRiser.rankDelta > 0) {
            highlight = " 가장 순위가 크게 오른 단지는 " + topRiser.name + "(▲" + topRiser.rankDelta + "위)입니다.";
          }
          briefingSub.textContent = formatMonthLabel(currMonth) + " 기준 관심단지 " + aptItems.length + "곳 중 " + changedCount + "곳에 변화가 있어요." + highlight;
        }
      }
    });
  }

  /* ========== ④ 월간 업데이트 푸시(?from=monthly_push) 진입 브리핑 배너 ========== */
  function checkMonthlyPushEntryBanner() {
    try {
      var params = new URLSearchParams(window.location.search || "");
      if (params.get("from") !== "monthly_push") return;

      var showBanner = function (favList) {
        if (!Array.isArray(favList) || favList.length === 0) return;
        if (document.getElementById("rrMonthlyPushBanner")) return;

        var banner = document.createElement("div");
        banner.id = "rrMonthlyPushBanner";
        banner.className = "rr-monthly-push-banner";
        banner.innerHTML =
          "<div class='rr-monthly-push-banner-text'>이번 달 내 관심단지 " + favList.length + "곳의 변화를 확인해 보세요</div>" +
          "<button type='button' class='rr-monthly-push-banner-btn'>변화 보기</button>" +
          "<button type='button' class='rr-monthly-push-banner-close' aria-label='닫기'>&times;</button>";

        banner.querySelector(".rr-monthly-push-banner-btn").onclick = function () {
          if (banner.parentNode) banner.parentNode.removeChild(banner);
          if (window.RealrankusFavorites && typeof window.RealrankusFavorites.openModal === "function") {
            window.RealrankusFavorites.openModal();
          }
        };
        banner.querySelector(".rr-monthly-push-banner-close").onclick = function () {
          if (banner.parentNode) banner.parentNode.removeChild(banner);
        };
        document.body.appendChild(banner);
      };

      if (window.RealrankusFavorites && typeof window.RealrankusFavorites.onChange === "function") {
        var existing = window.RealrankusFavorites.getAll();
        if (existing.length > 0) showBanner(existing);
        else window.RealrankusFavorites.onChange(showBanner);
      }
    } catch (_) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", checkMonthlyPushEntryBanner);
  } else {
    checkMonthlyPushEntryBanner();
  }

  window.RealrankusMonthlyDiff = {
    renderInBaseModal: renderInBaseModal,
    hydrateFavoritesModal: hydrateFavoritesModal,
    openDetailModal: openDiffDetailModal
  };
})();
