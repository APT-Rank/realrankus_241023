/*
 * [RealRankus 업데이트 이력 (2026-12-16 ~ 2026-12-21)]
 * - 2026-12-20: 매수/매도 전략 리포트 모달(Admin Prototype) 신규 구현 (일반/재건축·입주권/분양권 분기, 3D 단지 조감도 정오 고정 및 3D 평면도 임베드, 가격예측·비교단지 차트, A4 인쇄/PDF 머릿글·바닥글·워터마크·용어안내/면책고지)
 * - 2026-12-21: 상승장/하락장 용어 통일, Pretendard Variable 폰트 통일, PDF 저장 파일명({시군구}_{단지명}_리얼랭커스_{매수/매도}전략리포트_YYYYMMDD_HHMMSS) 및 비관리자 미리보기(?as_user=1) 지원 / 스트리밍 로딩 문구 깜빡임 제거 및 문구 정리, SVG 닫기 버튼 정중앙 정렬, 발행한 리포트 보관함 자동 저장·재열람(타이틀/대상단지 실거래가 보정) 연동
 */
/*
 * RealRankus 매수/매도 전략 리포트 모달 (Admin Prototype)
 * - 관리자 계정 로그인 시에만 단지 모달 '랭크 시뮬레이션' 상단에 버튼 노출
 * - Cloudflare Worker(realrankus-ai-diagnosis) + Private R2 GLI 2.0(SSOT) + SSE 스트리밍
 * - 3D 단지 조감도, 3D 평면도, 가격예측/비교단지 차트, 입지 가치 프로파일 통합 리포트
 */

(function () {
  window.AI_DIAGNOSIS_API_BASE =
    window.AI_DIAGNOSIS_API_BASE || "https://realrankus-ai-diagnosis.anitooni.workers.dev";

  var ADMIN_ALLOWED_EMAILS = [
    "aptranking@gmail.com",
    "anitooni@gmail.com",
    "anitooni82@naver.com",
  ];
  var ADMIN_ALLOWED_UIDS = ["HbfdqhikSZfwzW44MO7Mzng8Fsi2"];

  var state = {
    complex: null,
    dataList: null,
    index: -1,
    category: "general", // "general" | "reconstruction" | "presale"
    mode: "sell", // "sell" | "buy" | "reconstruction" | "presale"
    action: "sell", // "sell" | "buy"
    areas: [],
    lastComps: [],
    lastBizSummary: null,
    lastPickedArea: null,
    lastMeta: null,
    lastSources: [],
    abortCtrl: null,
    rawMarkdown: "",
    bizCache: null,
    macroCache: null,
    focusGuardInstalled: false,
    scenarioChartInst: null,
    compChartInst: null,
    progressTimer: null,
    progressPct: 0,
  };

  function stopProgressTimer() {
    if (state.progressTimer) {
      clearInterval(state.progressTimer);
      state.progressTimer = null;
    }
  }

  function setLoadingProgress(pct, label, subText) {
    var nextPct = Math.max(0, Math.min(100, Math.round(pct)));
    var pctChanged = state.progressPct !== nextPct || state.progressLabel !== label;
    state.progressPct = nextPct;
    state.progressLabel = label;
    var titleEl = document.getElementById("aiDiagLoadingTitle");
    var fillEl = document.getElementById("aiDiagLoadingFill");
    var subEl = document.getElementById("aiDiagLoadingSub");
    var statusTextEl = document.getElementById("aiDiagStatusText");
    if (titleEl && pctChanged) {
      titleEl.innerHTML = escapeHtml(label) + " <span class='pct'>" + state.progressPct + "%</span>";
    }
    if (fillEl && pctChanged) {
      fillEl.style.width = state.progressPct + "%";
    }
    if (subEl && subText !== undefined && subEl.textContent !== subText) {
      subEl.textContent = subText;
    }
    if (statusTextEl && pctChanged) {
      statusTextEl.textContent = label + " " + state.progressPct + "%";
    }
  }

  function startLoadingProgress(useWebSearch) {
    stopProgressTimer();
    var card = document.getElementById("aiDiagLoadingCard");
    if (card) card.classList.add("is-visible");
    setLoadingProgress(
      6,
      "전략 분석 중입니다...",
      "리얼랭커스 실거래 및 가격예측 데이터를 불러오는 중입니다."
    );

    state.progressTimer = setInterval(function () {
      var cur = state.progressPct;
      if (cur < 28) {
        setLoadingProgress(cur + 4, "전략 분석 중입니다...", "리얼랭커스 실거래 및 가격예측 데이터를 불러오는 중입니다.");
      } else if (cur < 58) {
        setLoadingProgress(
          cur + 3,
          "전략 분석 중입니다...",
          useWebSearch
            ? "최신 지역 호재, 교통/개발 뉴스 기사를 검색하고 있습니다."
            : "인근 비교단지 가격과 지역 수급(BIZ) 지표를 교차 분석 중입니다."
        );
      } else if (cur < 88) {
        setLoadingProgress(cur + 2, "전략 분석 중입니다...", "적정 가격대, 시나리오별 손익, 실전 행동 전략을 도출 중입니다.");
      } else if (cur < 95) {
        setLoadingProgress(cur + 1, "전략 분석 중입니다...", "리포트를 최종 정리하고 있습니다.");
      }
    }, 450);
  }

  // Bootstrap 5 #baseModal의 FocusTrap이 #aiDiagnosisModal 입력창 포커스를 가로채는 현상 방지
  function installFocusTrapBypass() {
    if (state.focusGuardInstalled) return;
    state.focusGuardInstalled = true;
    document.addEventListener(
      "focusin",
      function (ev) {
        var modal = document.getElementById("aiDiagnosisModal");
        if (modal && modal.classList.contains("is-open") && modal.contains(ev.target)) {
          ev.stopImmediatePropagation();
        }
      },
      true
    );
  }

  function toggleBaseModalFocusTrap(enable) {
    try {
      var baseEl = document.getElementById("baseModal");
      if (!baseEl || typeof bootstrap === "undefined" || !bootstrap.Modal) return;
      var inst = bootstrap.Modal.getInstance(baseEl);
      if (inst && inst._focustrap) {
        if (enable) inst._focustrap.activate();
        else inst._focustrap.deactivate();
      }
    } catch (e) {}
  }

  function getCurrentFirebaseUser() {
    try {
      if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) {
        return firebase.auth().currentUser;
      }
    } catch (e) {}
    return null;
  }

  window.isRealRankusAdminUser = function () {
    try {
      if (localStorage.getItem("rr_master_as_normal_user") === "1") {
        return false;
      }
      var qs = new URLSearchParams(window.location.search || "");
      if (qs.get("as_user") === "1" || qs.get("admin") === "0" || qs.get("guest") === "1") {
        return false;
      }
    } catch (e) {}
    var host = (window.location && window.location.hostname ? window.location.hostname : "").toLowerCase();
    if (host === "localhost" || host === "127.0.0.1") {
      return true;
    }
    var user = getCurrentFirebaseUser();
    if (!user) return false;
    var uid = String(user.uid || "").trim();
    var email = String(user.email || "").trim().toLowerCase();
    if (!email && Array.isArray(user.providerData)) {
      for (var p = 0; p < user.providerData.length; p++) {
        if (user.providerData[p] && user.providerData[p].email) {
          email = String(user.providerData[p].email).trim().toLowerCase();
          break;
        }
      }
    }
    if (uid && ADMIN_ALLOWED_UIDS.indexOf(uid) !== -1) return true;
    if (email && ADMIN_ALLOWED_EMAILS.indexOf(email) !== -1) return true;
    return false;
  };

  function getRootPrefix() {
    var p = window.location.pathname || "";
    return p.indexOf("/en/") >= 0 || p.indexOf("/price/") >= 0 ? "../" : "./";
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeReportText(md) {
    return String(md || "")
      .replace(/\[(nearby_comps|ssotScenario|computedMetrics|compScenarios|bizSummary|comparable_complexes|gli_prediction_scenario|precomputed_financials|regional_supply_biz)\]/gi, "")
      .replace(/\s*·\s*/g, ", ");
  }

  function parseAreasFromComplex(item) {
    var rawAreas = String((item && item["area_info"]) || "")
      .split(",")
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean);
    var rawSales = String((item && item["sales_info"]) || "")
      .split(",")
      .map(function (s) {
        return s.trim();
      });

    if (!rawAreas.length) {
      var fallbackLabel =
        (item && item["전용면적(평)"] ? item["전용면적(평)"] : "") +
        (item && item["전용면적(m2)"] ? "(" + item["전용면적(m2)"] + ")" : "");
      return [
        {
          areaIdx: 0,
          label: fallbackLabel || "대표 평형",
          exclM2: Number((item && item["전용면적(m2)"]) || 0) || 0,
          saleText: item && item["매매실거래가"] ? (Number(item["매매실거래가"]) / 10000).toFixed(2) + "억" : "-",
        },
      ];
    }

    return rawAreas.map(function (lbl, i) {
      var m = lbl.match(/\(([\d.]+)\)/);
      return {
        areaIdx: i,
        label: lbl,
        exclM2: m ? Number(m[1]) : 0,
        saleText: rawSales[i] || "",
      };
    });
  }

  function isReconstructionComplex(item) {
    var t = String((item && item["매매타입"]) || "");
    var name = String((item && item["아파트명"]) || "");
    return /재건축|재개발|JGC/i.test(t) || /재건축|재개발|정비사업/.test(name);
  }

  function isPresaleComplex(item) {
    var t = String((item && item["매매타입"]) || "");
    return /분양/i.test(t);
  }

  function getComplexCategory(item) {
    if (isReconstructionComplex(item)) return "reconstruction";
    if (isPresaleComplex(item)) return "presale";
    return "general";
  }

  function extractDongFromAddress(addr) {
    var parts = String(addr || "").trim().split(/\s+/);
    for (var i = parts.length - 1; i >= 0; i--) {
      if (/[동읍면]$/.test(parts[i])) return parts[i];
    }
    return parts[2] || "";
  }

  function extractSigunguFromAddress(addr) {
    var parts = String(addr || "").trim().split(/\s+/);
    return parts.slice(0, 2).join(" ");
  }

  function extractNearbyComps(dataList, targetItem) {
    if (!Array.isArray(dataList) || !targetItem) return [];
    var targetCode = String(targetItem["검색코드"] || "");
    var targetDong = extractDongFromAddress(targetItem["법정동주소"]);

    var others = dataList.filter(function (row) {
      return row && String(row["검색코드"] || "") !== targetCode && Number(row["매매실거래가"] || 0) > 0;
    });

    var sameDong = others
      .filter(function (row) {
        return targetDong && String(row["법정동주소"] || "").indexOf(targetDong) >= 0;
      })
      .sort(function (a, b) {
        return Number(b["가치 총점"] || 0) - Number(a["가치 총점"] || 0);
      })
      .slice(0, 4);

    var topSigungu = others
      .slice()
      .sort(function (a, b) {
        return Number(b["가치 총점"] || 0) - Number(a["가치 총점"] || 0);
      })
      .slice(0, 6);

    var merged = [];
    var seen = Object.create(null);
    sameDong.concat(topSigungu).forEach(function (r) {
      var code = String(r["검색코드"] || "");
      if (!code || seen[code]) return;
      seen[code] = true;
      var tradeMan = Number(r["매매실거래가"] || 0);
      var tradeEok = Number((tradeMan / 10000).toFixed(2));
      merged.push({
        code: code,
        name: r["아파트명"] || "",
        dong: extractDongFromAddress(r["법정동주소"]),
        type: r["매매타입"] || "",
        households: Number(r["세대수"] || 0),
        completion: r["준공년월"] || "",
        age: Number(r["준공년차"] || 0),
        gli_score: Number(Number(r["가치 총점"] || 0).toFixed(2)),
        rank: Number(r["rank"] || 0),
        latestTradeMan: tradeMan,
        latestTradeEok: tradeEok,
        pricePerPyung: Math.round(Number(r["평단가"] || 0)),
        jeonseRatio: Number(r["전세가율"] || 0),
      });
    });

    return merged.slice(0, 8);
  }

  async function loadBizAndMacro(sigungu) {
    var prefix = getRootPrefix();
    if (!state.bizCache) {
      state.bizCache = Object.create(null);
      try {
        var bRes = await fetch(prefix + "biz/BIZ_Valuated_202610.json");
        if (bRes.ok) {
          var bRaw = await bRes.json();
          var bArr = Array.isArray(bRaw) ? bRaw : bRaw && Array.isArray(bRaw.data) ? bRaw.data : [];
          var lastScore = function (val) {
            if (Array.isArray(val) && val.length) {
              var last = val[val.length - 1];
              return Number(Array.isArray(last) ? last[0] : val[0]) || null;
            }
            return Number(val) || null;
          };
          bArr.forEach(function (r) {
            if (!r || !r["시군구"]) return;
            var key = String(r["시군구"]).replace(/\s+/g, "");
            var pirArr = Array.isArray(r["PIRBP"]) && r["PIRBP"].length >= 2 ? r["PIRBP"][1] : [];
            state.bizCache[key] = {
              sigungu: r["시군구"],
              total_score: lastScore(r["총점"]),
              supply_score: lastScore(r["공급량점수"]),
              jeonse_score: lastScore(r["전세점수"]),
              trade_score: lastScore(r["거래량점수"]),
              opt_supply: Number(r["적정공급물량"] || 0),
              move_in_list: Array.isArray(r["입주물량"]) ? r["입주물량"] : [],
              unsold_info: Array.isArray(r["미분양현황"]) ? r["미분양현황"] : [],
              pir: pirArr.length ? pirArr[pirArr.length - 1] : null,
            };
          });
        }
      } catch (e) {}
    }

    if (!state.macroCache) {
      state.macroCache = { bok_interest_pct: 3.0, bok_m2_yoy_pct: 5.5 };
      try {
        var mRes = await fetch(
          "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev/moneyflow/market_monthly_info.json"
        );
        if (mRes.ok) {
          var mJson = await mRes.json();
          var pickLast = function (col) {
            if (!col) return null;
            if (Array.isArray(col)) return Number(col[col.length - 1]);
            var keys = Object.keys(col).sort(function (a, b) {
              return Number(a) - Number(b);
            });
            return keys.length ? Number(col[keys[keys.length - 1]]) : null;
          };
          var ir = pickLast(mJson["기준금리"]);
          if (Number.isFinite(ir) && ir > 0) state.macroCache.bok_interest_pct = ir;
        }
      } catch (e) {}
    }

    var lookupKey = String(sigungu || "").replace(/\s+/g, "");
    var bizMatch = state.bizCache[lookupKey] || null;
    if (!bizMatch && lookupKey) {
      var allKeys = Object.keys(state.bizCache);
      for (var i = 0; i < allKeys.length; i++) {
        if (allKeys[i].indexOf(lookupKey) >= 0 || lookupKey.indexOf(allKeys[i]) >= 0) {
          bizMatch = state.bizCache[allKeys[i]];
          break;
        }
      }
    }

    return { bizSummary: bizMatch, macroSummary: state.macroCache };
  }

  function renderMarkdownToHtml(md) {
    var text = sanitizeReportText(md).replace(/\r\n/g, "\n");
    var lines = text.split("\n");
    var html = [];
    var inUl = false;
    var inSubUl = false;
    var inOl = false;
    var inTable = false;
    var inStrategyCard = false;
    var inSection = false;
    var strategyCardCount = 0;
    var tableRows = [];

    function closeSection() {
      if (inSection) {
        closeStrategyCard();
        flushLists();
        flushTable();
        html.push("</section>");
        inSection = false;
      }
    }

    function openSection(h3Text) {
      closeSection();
      // 2번(핵심 정량 근거)은 분량이 길어 내부 항목 단위로 분할, 1/3/4번은 섹션 전체를 한 덩어리로 유지
      var isLongSec = /^2\./.test(h3Text.trim());
      html.push("<section class='ai-diag-section" + (isLongSec ? "" : " is-keep-together") + "'>");
      html.push("<h3>" + inlineFormat(h3Text) + "</h3>");
      inSection = true;
    }

    function flushSubUl() {
      if (inSubUl) {
        html.push("</ul>");
        inSubUl = false;
      }
    }

    function closeStrategyCard() {
      if (inStrategyCard) {
        flushLists();
        flushTable();
        html.push("</div></div>");
        inStrategyCard = false;
      }
    }

    function openStrategyCard(rawHeading) {
      closeStrategyCard();
      strategyCardCount += 1;
      var tierCls = strategyCardCount === 2 ? " is-tier-2" : strategyCardCount >= 3 ? " is-tier-3" : "";
      var badgeText = "";
      var titleText = rawHeading;
      var recMatch = rawHeading.match(/\((추천도\s*:\s*[^)]+)\)\s*$/);
      if (recMatch) {
        badgeText = recMatch[1].trim();
        titleText = rawHeading.slice(0, recMatch.index).trim();
      }
      html.push("<div class='ai-diag-strategy-card" + tierCls + "'>");
      html.push("<div class='ai-diag-strategy-head'>");
      html.push("<span class='ai-diag-strategy-title'>" + inlineFormat(titleText) + "</span>");
      if (badgeText) {
        html.push("<span class='ai-diag-strategy-badge'>" + escapeHtml(badgeText) + "</span>");
      }
      html.push("</div><div class='ai-diag-strategy-body'>");
      inStrategyCard = true;
    }

    function inlineFormat(s) {
      var out = escapeHtml(s);
      out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
      out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
      return out;
    }

    function flushLists() {
      flushSubUl();
      if (inUl) {
        html.push("</ul>");
        inUl = false;
      }
      if (inOl) {
        html.push("</ol>");
        inOl = false;
      }
    }

    function flushTable() {
      if (!inTable || !tableRows.length) return;
      var headerCells = tableRows[0];
      var bodyRows = tableRows.slice(1).filter(function (row) {
        return !row.every(function (c) {
          return /^:?-{2,}:?$/.test(c.trim());
        });
      });
      var t = ["<div class='ai-diag-table-scroll'><table><thead><tr>"];
      headerCells.forEach(function (c) {
        t.push("<th>" + inlineFormat(c.trim()) + "</th>");
      });
      t.push("</tr></thead><tbody>");
      bodyRows.forEach(function (row) {
        t.push("<tr>");
        row.forEach(function (c) {
          t.push("<td>" + inlineFormat(c.trim()).replace(/&lt;br\s*\/?&gt;/gi, "<br>") + "</td>");
        });
        t.push("</tr>");
      });
      t.push("</tbody></table></div>");
      html.push(t.join(""));
      inTable = false;
      tableRows = [];
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var trimmed = line.trim();

      if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
        flushLists();
        inTable = true;
        var cells = trimmed.slice(1, -1).split("|");
        tableRows.push(cells);
        continue;
      } else if (inTable) {
        flushTable();
      }

      if (!trimmed) {
        flushLists();
        continue;
      }
      if (/^---+$/.test(trimmed)) {
        closeStrategyCard();
        flushLists();
        html.push("<hr style='border:none;border-top:1px solid #e2e8f0;margin:14px 0'>");
        continue;
      }
      if (trimmed.startsWith("#### ")) {
        var h4Text = trimmed.slice(5).trim();
        if (/^전략\s*[A-Z0-9가-힣]/i.test(h4Text)) {
          openStrategyCard(h4Text);
        } else {
          closeStrategyCard();
          flushLists();
          html.push("<h4>" + inlineFormat(h4Text) + "</h4>");
        }
        continue;
      }
      if (trimmed.startsWith("### ")) {
        openSection(trimmed.slice(4));
        continue;
      }
      if (trimmed.startsWith("## ")) {
        closeSection();
        flushLists();
        html.push("<h2>" + inlineFormat(trimmed.slice(3)) + "</h2>");
        continue;
      }
      if (trimmed.startsWith("> ")) {
        closeStrategyCard();
        flushLists();
        html.push("<blockquote>" + inlineFormat(trimmed.slice(2)) + "</blockquote>");
        continue;
      }
      // 혹시 모델이 '- **전략 A. ...**' 형태로 출력해도 자동으로 전략 카드로 승격
      var stratBulletMatch = trimmed.match(/^(?:[-*]|\d+\.)\s+\*{0,2}(전략\s*[A-Z0-9가-힣][^*]*?)\*{0,2}\s*$/);
      if (stratBulletMatch) {
        openStrategyCard(stratBulletMatch[1].trim());
        continue;
      }
      if (/^[-*]\s+/.test(trimmed)) {
        var leadingSpaces = (line.match(/^(\s*)/) || ["", ""])[1].replace(/\t/g, "  ").length;
        var itemContent = trimmed.replace(/^[-*]\s+/, "");
        if (leadingSpaces >= 2 && (inUl || inOl)) {
          if (!inSubUl) {
            html.push("<ul class='ai-diag-sublist'>");
            inSubUl = true;
          }
          html.push("<li>" + inlineFormat(itemContent) + "</li>");
        } else {
          flushSubUl();
          if (inOl) {
            html.push("</ol>");
            inOl = false;
          }
          if (!inUl) {
            html.push("<ul>");
            inUl = true;
          }
          html.push("<li>" + inlineFormat(itemContent) + "</li>");
        }
        continue;
      }
      if (/^\d+\.\s+/.test(trimmed)) {
        flushSubUl();
        if (inUl) {
          html.push("</ul>");
          inUl = false;
        }
        if (!inOl) {
          html.push("<ol>");
          inOl = true;
        }
        html.push("<li>" + inlineFormat(trimmed.replace(/^\d+\.\s+/, "")) + "</li>");
        continue;
      }

      flushLists();
      html.push("<p style='margin:6px 0'>" + inlineFormat(trimmed) + "</p>");
    }

    closeSection();
    closeStrategyCard();
    flushLists();
    flushTable();
    return html.join("");
  }

  function destroyCharts() {
    if (state.scenarioChartInst) {
      try {
        state.scenarioChartInst.destroy();
      } catch (e) {}
      state.scenarioChartInst = null;
    }
    if (state.compChartInst) {
      try {
        state.compChartInst.destroy();
      } catch (e) {}
      state.compChartInst = null;
    }
  }

  function matchFloorplanTypeId(types, pyungLabel, exclM2) {
    if (!Array.isArray(types) || !types.length) return "";
    var targetExcl = Number(exclM2 || 0);
    if (targetExcl > 0) {
      var best = types[0];
      var bestDiff = Infinity;
      for (var i = 0; i < types.length; i++) {
        var t = types[i];
        var tStr = typeof t === "string" ? t : String(t.id || t.type || t.name || "");
        var m = tStr.match(/(\d+(?:\.\d+)?)/);
        var val = m ? Number(m[1]) : 0;
        var diff = val > 0 ? Math.abs(val - targetExcl) : 9999;
        if (diff < bestDiff) {
          bestDiff = diff;
          best = t;
        }
      }
      return typeof best === "string" ? best : String(best.id || best.type || best.name || "");
    }
    var first = types[0];
    return typeof first === "string" ? first : String(first.id || first.type || first.name || "");
  }

  function mount3dViewers(item, pickedArea) {
    var cpxCode = String((item && item["검색코드"]) || "");
    var prefix = getRootPrefix();

    // 1) 3D 단지 조감도
    var c3dWrap = document.getElementById("aiDiagComplex3dWrap");
    var c3dBtn = document.getElementById("aiDiagComplex3dFullBtn");
    if (c3dWrap && cpxCode) {
      var regionCode = "";
      try {
        var sel = document.getElementById("gungu");
        if (sel && sel.value) regionCode = sel.value;
      } catch (e) {}
      var payload3d = { searchCode: cpxCode, aptData: item, regionCode: regionCode };
      try {
        sessionStorage.setItem("complex3dData", JSON.stringify(payload3d));
        localStorage.setItem("complex3dDataLaunch", JSON.stringify(payload3d));
      } catch (e) {}

      var c3dUrl = prefix + "complex3d/index.html?embedded=1&clean=1&daytime=1&v=20261220_04";
      c3dWrap.innerHTML =
        "<iframe src='" + escapeHtml(c3dUrl) + "' loading='lazy' title='3D 단지 조감도'></iframe>";
      if (c3dBtn) {
        c3dBtn.style.display = "inline-block";
        c3dBtn.onclick = function () {
          if (typeof window.openComplex3dMap === "function") {
            window.openComplex3dMap(cpxCode);
          } else {
            window.open(prefix + "complex3d/index.html", "_blank");
          }
        };
      }
    }

    // 2) 3D 평면도
    var fpWrap = document.getElementById("aiDiagFloorplan3dWrap");
    var fpBtn = document.getElementById("aiDiagFloorplan3dFullBtn");
    if (fpWrap) {
      fpWrap.innerHTML =
        "<div class='ai-diag-placeholder'><strong>3D 평면도 불러오는 중</strong><span>" +
        escapeHtml(pickedArea ? pickedArea.label : "") +
        "</span></div>";
      if (fpBtn) fpBtn.style.display = "none";

      var loadCatalog =
        typeof window.loadFloorplan3dCatalog === "function"
          ? window.loadFloorplan3dCatalog()
          : fetch(prefix + "floorplan3d/catalog.json")
              .then(function (r) {
                return r.ok ? r.json() : null;
              })
              .catch(function () {
                return null;
              });

      Promise.resolve(loadCatalog).then(function (catalog) {
        var map = catalog && catalog.complexes ? catalog.complexes : catalog;
        var entry = map && cpxCode && map[cpxCode] ? map[cpxCode] : null;
        if (entry && Array.isArray(entry.types) && entry.types.length > 0) {
          var tid = matchFloorplanTypeId(
            entry.types,
            pickedArea ? pickedArea.label : "",
            pickedArea ? pickedArea.exclM2 : 0
          );
          var fpUrl =
            prefix +
            "floorplan3d/index.html?code=" +
            encodeURIComponent(cpxCode) +
            "&type=" +
            encodeURIComponent(tid) +
            "&embed=1";
          fpWrap.innerHTML =
            "<iframe src='" + escapeHtml(fpUrl) + "' loading='lazy' title='3D 평면도'></iframe>";
          if (fpBtn) {
            fpBtn.style.display = "inline-block";
            fpBtn.onclick = function () {
              if (typeof window.openFloorplan3d === "function") {
                window.openFloorplan3d(cpxCode, tid);
              } else {
                window.open(fpUrl.replace("&embed=1", ""), "_blank");
              }
            };
          }
        } else {
          fpWrap.innerHTML =
            "<div class='ai-diag-placeholder'><strong>3D 평면도 미지원 단지</strong><span>" +
            escapeHtml((item && item["아파트명"]) || "") +
            (pickedArea && pickedArea.label ? ", " + escapeHtml(pickedArea.label) : "") +
            "</span></div>";
        }
      });
    }
  }

  function resolveRankBadgeHtml(score) {
    var s = Number(score || 0);
    if (!Number.isFinite(s) || s <= 0) return "";
    var sym = "";
    if (typeof window.setGrade === "function") {
      try {
        sym = String(window.setGrade(s) || "").trim();
      } catch (e) {}
    }
    if (!sym) {
      if (s >= 85) sym = "S+";
      else if (s >= 75) sym = "S";
      else if (s >= 65) sym = "A+";
      else if (s >= 55) sym = "A";
      else if (s >= 45) sym = "B+";
      else if (s >= 35) sym = "B";
      else sym = "C";
    }
    var bg = "#d97706";
    if (sym.indexOf("S") === 0 || s >= 75) bg = "#991b1b";
    else if (sym.indexOf("A") === 0 || s >= 60) bg = "#dc2626";
    else if (sym.indexOf("B") === 0 || s >= 45) bg = "#ea580c";
    return "<span class='ai-diag-rank-pill' style='background:" + bg + "'>" + escapeHtml(sym) + "</span>";
  }

  function renderVisualChartsAndScores(meta, item, comps, bizSummary) {
    var visualSection = document.getElementById("aiDiagVisualSection");
    if (!visualSection) return;
    visualSection.style.display = "block";

    // 1) 입지 가치 프로파일 바 (점수 우측에 공식 랭크 배지 표시)
    var scoreWrap = document.getElementById("aiDiagScoreBars");
    if (scoreWrap && item) {
      var bizTotal = bizSummary && bizSummary.total_score ? Number(bizSummary.total_score) : null;
      var scores = [
        { label: "종합 가치 (GLI)", val: Number(item["가치 총점"] || 0) },
        { label: "주거 환경", val: Number(item["주거총점"] || 0) },
        { label: "생활 인프라", val: Number(item["인프라총점"] || 0) },
        { label: "학군 점수", val: Number(item["학군총점"] || 0) },
        { label: "교통 접근성", val: Number(item["교통총점"] || 0) },
        { label: "지역 수급 (BIZ)", val: bizTotal !== null ? bizTotal : 0, empty: bizTotal === null },
      ];
      scoreWrap.innerHTML = scores
        .map(function (s) {
          var clamped = Math.max(0, Math.min(100, Number(s.val || 0)));
          var valText = s.empty ? "-" : clamped.toFixed(1) + "점";
          var rankHtml = s.empty ? "" : resolveRankBadgeHtml(clamped);
          return [
            "<div class='ai-diag-score-item'>",
            "  <div class='ai-diag-score-row'><span>" + escapeHtml(s.label) + "</span><span class='ai-diag-score-valwrap'><span>" + escapeHtml(valText) + "</span>" + rankHtml + "</span></div>",
            "  <div class='ai-diag-score-track'><div class='ai-diag-score-fill' style='width:" + clamped + "%'></div></div>",
            "</div>",
          ].join("");
        })
        .join("");
    }

    // 2) Chart.js 그래프 2종 (채도 다운 + 막대 상단/우측 가격 라벨 직접 표시)
    if (typeof Chart === "undefined") return;
    destroyCharts();

    var sc = meta && meta.ssotScenario;
    var cm = meta && meta.computedMetrics;

    var verticalValueLabelPlugin = {
      id: "aiDiagVerticalValueLabels",
      afterDatasetsDraw: function (chart) {
        var ctx = chart.ctx;
        var metaDs = chart.getDatasetMeta(0);
        if (!metaDs || !metaDs.data) return;
        ctx.save();
        ctx.font = "700 11px -apple-system, BlinkMacSystemFont, Pretendard, sans-serif";
        ctx.fillStyle = "#334155";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        metaDs.data.forEach(function (bar, idx) {
          var val = chart.data.datasets[0].data[idx];
          if (val === null || val === undefined) return;
          ctx.fillText(Number(val).toFixed(2) + "억", bar.x, bar.y - 5);
        });
        ctx.restore();
      },
    };

    var horizontalValueLabelPlugin = {
      id: "aiDiagHorizontalValueLabels",
      afterDatasetsDraw: function (chart) {
        var ctx = chart.ctx;
        var metaDs = chart.getDatasetMeta(0);
        if (!metaDs || !metaDs.data) return;
        ctx.save();
        ctx.font = "700 11px -apple-system, BlinkMacSystemFont, Pretendard, sans-serif";
        ctx.fillStyle = "#334155";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        metaDs.data.forEach(function (bar, idx) {
          var val = chart.data.datasets[0].data[idx];
          if (val === null || val === undefined) return;
          ctx.fillText(Number(val).toFixed(2) + "억", bar.x + 6, bar.y);
        });
        ctx.restore();
      },
    };

    // 차트 A: 가격예측 시나리오 vs 내 기준가 (채도 낮춘 차분한 톤)
    var scCanvas = document.getElementById("aiDiagScenarioChart");
    if (scCanvas) {
      var scLabels = [];
      var scValues = [];
      var scColors = [];

      if (sc && sc.latest_eok) {
        scLabels.push("최근 실거래");
        scValues.push(Number(sc.latest_eok));
        scColors.push("#8b95a5");
      }

      var userBaseEok = 0;
      var userBaseLabel = "내 기준가";
      if (cm) {
        if (cm.mode === "reconstruction" && cm.totalAcquisitionEok > 0) {
          userBaseEok = Number(cm.totalAcquisitionEok);
          userBaseLabel = "총매입가";
        } else if (cm.mode === "presale" && cm.totalPriceEok > 0) {
          userBaseEok = Number(cm.totalPriceEok);
          userBaseLabel = "총가격";
        } else if (cm.mode === "sell" && cm.buyPriceEok > 0) {
          userBaseEok = Number(cm.buyPriceEok);
          userBaseLabel = "내 매수가";
        } else if (cm.mode === "buy" && cm.targetAskEok > 0) {
          userBaseEok = Number(cm.targetAskEok);
          userBaseLabel = "검토 호가";
        }
      }
      if (userBaseEok > 0) {
        scLabels.push(userBaseLabel);
        scValues.push(userBaseEok);
        scColors.push("#c69c6d");
      }

      if (sc && sc.pessimistic && sc.pessimistic.total_eok) {
        scLabels.push("하락장 예측");
        scValues.push(Number(sc.pessimistic.total_eok));
        scColors.push("#b87373");
      }
      if (sc && sc.current && sc.current.total_eok) {
        scLabels.push("기본 예측");
        scValues.push(Number(sc.current.total_eok));
        scColors.push("#5c6b9c");
      }
      if (sc && sc.optimistic && sc.optimistic.total_eok) {
        scLabels.push("상승장 예측");
        scValues.push(Number(sc.optimistic.total_eok));
        scColors.push("#5d9382");
      }

      if (scValues.length > 0) {
        var maxSc = Math.max.apply(null, scValues);
        state.scenarioChartInst = new Chart(scCanvas.getContext("2d"), {
          type: "bar",
          data: {
            labels: scLabels,
            datasets: [
              {
                label: "가격 (억원)",
                data: scValues,
                backgroundColor: scColors,
                borderRadius: 6,
                maxBarThickness: 40,
              },
            ],
          },
          plugins: [verticalValueLabelPlugin],
          options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: {
              padding: { top: 24, right: 8, left: 4, bottom: 0 },
            },
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: function (ctx) {
                    return ctx.parsed.y.toFixed(2) + "억원";
                  },
                },
              },
            },
            scales: {
              y: {
                beginAtZero: true,
                suggestedMax: Math.ceil(maxSc * 1.18),
                ticks: {
                  callback: function (v) {
                    return v + "억";
                  },
                  font: { size: 11 },
                },
              },
              x: {
                ticks: { font: { size: 11 } },
              },
            },
          },
        });
      }
    }

    // 차트 B: 인근 비교단지 실거래가 비교 (우측 가격 라벨 표시)
    var compCanvas = document.getElementById("aiDiagCompChart");
    if (compCanvas && item) {
      var targetEok =
        sc && Number(sc.latest_eok) > 0
          ? Number(Number(sc.latest_eok).toFixed(2))
          : Number((Number(item["매매실거래가"] || 0) / 10000).toFixed(2));
      var compItems = [
        {
          name: String(item["아파트명"] || "대상 단지").slice(0, 14) + " (대상)",
          eok: targetEok,
          isTarget: true,
        },
      ];
      (comps || []).slice(0, 5).forEach(function (c) {
        if (c && c.latestTradeEok > 0) {
          compItems.push({
            name: String(c.name || "").slice(0, 14),
            eok: Number(c.latestTradeEok),
            isTarget: false,
          });
        }
      });

      var maxComp = Math.max.apply(
        null,
        compItems.map(function (x) {
          return x.eok;
        })
      );

      state.compChartInst = new Chart(compCanvas.getContext("2d"), {
        type: "bar",
        data: {
          labels: compItems.map(function (x) {
            return x.name;
          }),
          datasets: [
            {
              label: "최근 실거래가 (억원)",
              data: compItems.map(function (x) {
                return x.eok;
              }),
              backgroundColor: compItems.map(function (x) {
                return x.isTarget ? "#5c6b9c" : "#9aa5b1";
              }),
              borderRadius: 4,
              barPercentage: 0.65,
              maxBarThickness: 14,
            },
          ],
        },
        plugins: [horizontalValueLabelPlugin],
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          layout: {
            padding: { top: 4, right: 56, left: 4, bottom: 0 },
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: function (ctx) {
                  return ctx.parsed.x.toFixed(2) + "억원";
                },
              },
            },
          },
          scales: {
            x: {
              beginAtZero: true,
              suggestedMax: Math.ceil(maxComp * 1.16),
              ticks: {
                callback: function (v) {
                  return v + "억";
                },
                font: { size: 11 },
              },
            },
            y: {
              ticks: { font: { size: 11 } },
            },
          },
        },
      });
    }
  }

  function ensureModalDom() {
    if (document.getElementById("aiDiagnosisModal")) return;

    var el = document.createElement("div");
    el.id = "aiDiagnosisModal";
    el.className = "ai-diag-overlay";
    el.innerHTML = [
      "<div class='ai-diag-print-watermark' aria-hidden='true'><span>REALRANKUS</span></div>",
      "<div class='ai-diag-dialog' role='dialog' aria-modal='true' aria-labelledby='aiDiagTitle'>",
      "  <div class='ai-diag-header'>",
      "    <div class='ai-diag-title-wrap'>",
      "      <div class='ai-diag-eyebrow'>REALRANKUS STRATEGY <span class='pill'>ADMIN BETA</span></div>",
      "      <h2 class='ai-diag-title' id='aiDiagTitle'>매수/매도 전략</h2>",
      "      <div class='ai-diag-sub' id='aiDiagSub'></div>",
      "    </div>",
      "    <button type='button' class='ai-diag-close' id='aiDiagCloseBtn' aria-label='닫기'><svg width='14' height='14' viewBox='0 0 16 16' fill='none' aria-hidden='true'><path d='M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5' stroke='currentColor' stroke-width='2' stroke-linecap='round'/></svg></button>",
      "  </div>",
      "  <div class='ai-diag-body'>",
      "    <div id='aiDiagError' class='ai-diag-error' style='display:none'></div>",
      "    <div id='aiDiagFormWrap'>",
      "      <div class='ai-diag-tabs' id='aiDiagTabs'></div>",
      "      <div class='ai-diag-card'>",
      "        <div class='ai-diag-grid'>",
      "          <div class='ai-diag-field is-full'>",
      "            <label for='aiDiagAreaSelect'><span>대상 평형 선택</span></label>",
      "            <select id='aiDiagAreaSelect'></select>",
      "          </div>",
      "        </div>",
      "        <div id='aiDiagModeFields' style='margin-top:12px'></div>",
      "        <div id='aiDiagLiveCalc' class='ai-diag-live-calc' style='display:none'></div>",
      "        <div class='ai-diag-submit-row'>",
      "          <button type='button' id='aiDiagRunBtn' class='ai-diag-btn-primary'>적정가 및 전략 리포트 보기</button>",
      "        </div>",
      "      </div>",
      "    </div>",
      "    <div id='aiDiagResultWrap' class='ai-diag-result-wrap'>",
      "      <div id='aiDiagSsotBar' class='ai-diag-ssot-bar' style='display:none'></div>",
      "      <div id='aiDiagVisualSection' style='display:none'>",
      "        <div class='ai-diag-visual-grid'>",
      "          <div class='ai-diag-visual-card'>",
      "            <div class='ai-diag-visual-head'><span>3D 단지 조감도</span><button type='button' class='ai-diag-visual-link' id='aiDiagComplex3dFullBtn' style='display:none'>크게 보기</button></div>",
      "            <div class='ai-diag-iframe-wrap' id='aiDiagComplex3dWrap'></div>",
      "          </div>",
      "          <div class='ai-diag-visual-card'>",
      "            <div class='ai-diag-visual-head'><span>3D 평면도</span><button type='button' class='ai-diag-visual-link' id='aiDiagFloorplan3dFullBtn' style='display:none'>크게 보기</button></div>",
      "            <div class='ai-diag-iframe-wrap' id='aiDiagFloorplan3dWrap'></div>",
      "          </div>",
      "        </div>",
      "        <div class='ai-diag-visual-grid'>",
      "          <div class='ai-diag-visual-card'>",
      "            <div class='ai-diag-visual-head'><span>가격예측 시나리오 vs 내 기준가</span></div>",
      "            <div class='ai-diag-chart-box'><canvas id='aiDiagScenarioChart'></canvas></div>",
      "          </div>",
      "          <div class='ai-diag-visual-card'>",
      "            <div class='ai-diag-visual-head'><span>인근 비교단지 실거래가 비교</span></div>",
      "            <div class='ai-diag-chart-box'><canvas id='aiDiagCompChart'></canvas></div>",
      "          </div>",
      "        </div>",
      "        <div class='ai-diag-score-strip'>",
      "          <div class='ai-diag-score-title'>단지 핵심 입지/수급 가치 프로파일</div>",
      "          <div class='ai-diag-score-bars' id='aiDiagScoreBars'></div>",
      "        </div>",
      "      </div>",
      "      <div id='aiDiagLoadingCard' class='ai-diag-loading-card'>",
      "        <div class='ai-diag-loading-ring'></div>",
      "        <div id='aiDiagLoadingTitle' class='ai-diag-loading-title'>전략 분석 중입니다... <span class='pct'>0%</span></div>",
      "        <div class='ai-diag-loading-bar'><div id='aiDiagLoadingFill' class='ai-diag-loading-fill'></div></div>",
      "        <div id='aiDiagLoadingSub' class='ai-diag-loading-sub'>리얼랭커스 정량 데이터를 불러오는 중입니다.</div>",
      "      </div>",
      "      <div id='aiDiagStatus' class='ai-diag-status' style='display:none'><span class='ai-diag-spinner'></span><span id='aiDiagStatusText'>전략 분석 중입니다...</span></div>",
      "      <div id='aiDiagReport' class='ai-diag-report' style='display:none'></div>",
      "      <div id='aiDiagSources' class='ai-diag-sources'></div>",
      "      <section id='aiDiagDisclaimerPage' class='ai-diag-disclaimer-page'></section>",
      "    </div>",
      "  </div>",
      "  <div id='aiDiagFooter' class='ai-diag-footer'>",
      "    <button type='button' class='ai-diag-btn-secondary' id='aiDiagStopBtn' style='display:none'>생성 중단</button>",
      "    <button type='button' class='ai-diag-btn-secondary' id='aiDiagEditBtn' disabled>조건 수정</button>",
      "    <button type='button' class='ai-diag-btn-pdf' id='aiDiagPdfBtn' disabled>PDF 다운로드</button>",
      "    <button type='button' class='ai-diag-btn-secondary' id='aiDiagPrintBtn' disabled>인쇄하기</button>",
      "  </div>",
      "</div>",
    ].join("");

    document.body.appendChild(el);

    document.getElementById("aiDiagCloseBtn").addEventListener("click", closeModal);
    el.addEventListener("click", function (ev) {
      if (ev.target === el) closeModal();
    });

    document.getElementById("aiDiagRunBtn").addEventListener("click", runDiagnosis);
    document.getElementById("aiDiagEditBtn").addEventListener("click", function () {
      document.getElementById("aiDiagFormWrap").style.display = "block";
      document.getElementById("aiDiagResultWrap").classList.remove("is-visible");
      document.getElementById("aiDiagFooter").classList.remove("is-visible");
    });
    document.getElementById("aiDiagStopBtn").addEventListener("click", function () {
      if (state.abortCtrl) state.abortCtrl.abort();
    });
    function buildStrategyExportFileName() {
      var cItem = state.complex || {};
      var addrTokens = String(cItem["법정동주소"] || "").trim().split(/\s+/).filter(Boolean);
      var sigunguRaw =
        addrTokens.length >= 3 && /구$/.test(addrTokens[2])
          ? addrTokens.slice(0, 3).join("_")
          : addrTokens.slice(0, 2).join("_") || "지역";
      var complexRaw = cItem["아파트명"] || "단지";
      var sideRaw = (state.mode === "buy" || state.action === "buy") ? "매수" : "매도";
      var nowPrint = new Date();
      var tsPrint =
        nowPrint.getFullYear().toString() +
        String(nowPrint.getMonth() + 1).padStart(2, "0") +
        String(nowPrint.getDate()).padStart(2, "0") +
        "_" +
        String(nowPrint.getHours()).padStart(2, "0") +
        String(nowPrint.getMinutes()).padStart(2, "0") +
        String(nowPrint.getSeconds()).padStart(2, "0");
      var sanitizeFilePart = function (s) {
        return String(s || "").trim().replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, "_");
      };
      return (
        sanitizeFilePart(sigunguRaw) +
        "_" +
        sanitizeFilePart(complexRaw) +
        "_리얼랭커스_" +
        sideRaw +
        "전략리포트_" +
        tsPrint
      );
    }

    function prepareHighResPrintSnapshots() {
      // 1) 화면에서는 네이티브 DPR로 시인성 유지, 인쇄/PDF 캡처 직전에만 4배 고해상도 + 표준 A4 2열 비율(360x215)로 스냅샷 후 즉시 원복
      var chartPairs = [
        { id: "aiDiagScenarioChart", inst: state.scenarioChartInst },
        { id: "aiDiagCompChart", inst: state.compChartInst },
      ];
      var nativeDpr = window.devicePixelRatio || 1;
      chartPairs.forEach(function (pair) {
        var cv = document.getElementById(pair.id);
        if (!cv || !cv.parentNode) return;
        var box = cv.parentNode;
        var oldImg = box.querySelector(".ai-diag-print-chart-img");
        if (oldImg) oldImg.remove();
        var prevBoxW = box.style.width;
        var prevBoxH = box.style.height;
        try {
          // 모바일 좁은 화면에서도 데스크톱 인쇄(A4 2열)와 동일한 가로/세로 비율로 차트 스냅샷 생성
          box.style.width = "360px";
          box.style.height = "215px";
          if (pair.inst) {
            pair.inst.options.devicePixelRatio = 4;
            pair.inst.resize(336, 195);
            pair.inst.update("none");
          }
          var dataUrl = cv.toDataURL("image/png", 1.0);
          if (dataUrl && dataUrl.length > 100) {
            var img = document.createElement("img");
            img.className = "ai-diag-print-chart-img";
            img.src = dataUrl;
            img.alt = "차트";
            box.appendChild(img);
          }
        } catch (e) {
        } finally {
          box.style.width = prevBoxW;
          box.style.height = prevBoxH;
          if (pair.inst) {
            pair.inst.options.devicePixelRatio = nativeDpr;
            pair.inst.resize();
            pair.inst.update("none");
          }
        }
      });

      // 2) 3D 단지 조감도, 3D 평면도 WebGL 캔버스 스냅샷 (인쇄/PDF 시 중앙정렬 100% 보존)
      ["aiDiagComplex3dWrap", "aiDiagFloorplan3dWrap"].forEach(function (wid) {
        var wrap = document.getElementById(wid);
        if (!wrap) return;
        wrap.classList.remove("has-print-snapshot");
        var oldSnap = wrap.querySelector(".ai-diag-print-3d-img");
        if (oldSnap) oldSnap.remove();
        var iframe = wrap.querySelector("iframe");
        if (!iframe) return;
        try {
          var win = iframe.contentWindow;
          var doc = iframe.contentDocument;
          if (win && win.viewInstance && win.viewInstance.renderer && win.viewInstance.scene && win.viewInstance.camera) {
            win.viewInstance.renderer.render(win.viewInstance.scene, win.viewInstance.camera);
          }
          var canvas3d = doc ? doc.querySelector("canvas") : null;
          if (canvas3d) {
            var snapUrl = canvas3d.toDataURL("image/png", 1.0);
            if (snapUrl && snapUrl.length > 500) {
              var snapImg = document.createElement("img");
              snapImg.className = "ai-diag-print-3d-img";
              snapImg.src = snapUrl;
              snapImg.alt = "3D 뷰";
              wrap.appendChild(snapImg);
              wrap.classList.add("has-print-snapshot");
            }
          }
        } catch (e) {}
      });
    }

    async function downloadStrategyReportPdf() {
      var JsPDFClass = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF || null;
      if (!JsPDFClass || typeof html2canvas !== "function") {
        if (typeof toastMessage === "function") {
          toastMessage("PDF 생성 라이브러리를 불러오지 못했습니다. 인쇄하기를 이용해 주십시오.", 3000);
        }
        return;
      }

      var pdfBtn = document.getElementById("aiDiagPdfBtn");
      var origHtml = pdfBtn ? pdfBtn.innerHTML : "PDF 다운로드";
      var setPdfPct = function (pct) {
        if (!pdfBtn) return;
        var p = Math.max(0, Math.min(100, Number(pct) || 0));
        pdfBtn.disabled = true;
        pdfBtn.innerHTML = "<span class='ai-diag-btn-spinner' aria-hidden='true'></span><span>PDF 생성중..." + p + "%</span>";
      };

      setPdfPct(5);
      await new Promise(function (resolve) { setTimeout(resolve, 40); });
      prepareHighResPrintSnapshots();

      var dialogEl = document.querySelector("#aiDiagnosisModal .ai-diag-dialog");
      if (!dialogEl) return;

      var fileName = buildStrategyExportFileName() + ".pdf";
      var hostDiv = null;

      try {
        // 캡처 전용 오프스크린 컨테이너 구성 (794px A4 폭 기준, 모바일에서도 데스크톱과 동일한 A4 레이아웃 출력)
        hostDiv = document.createElement("div");
        hostDiv.className = "ai-diag-pdf-capture-host";
        hostDiv.style.cssText =
          "position:fixed;left:-10000px;top:0;width:794px;background:#ffffff;z-index:-1;pointer-events:none;font-family:\"Pretendard Variable\",\"Pretendard\",\"Noto Sans KR\",sans-serif;color:#0f172a;";
        document.body.appendChild(hostDiv);

        var makeBlockClone = function (srcEl) {
          if (!srcEl || srcEl.style.display === "none") return null;
          var clone = srcEl.cloneNode(true);
          // 3D iframe은 스냅샷 img로 대체 (iframe은 html2canvas로 캡처 불가)
          clone.querySelectorAll(".has-print-snapshot iframe").forEach(function (ifr) { ifr.remove(); });
          clone.querySelectorAll(".ai-diag-print-3d-img").forEach(function (img) {
            img.style.display = "block";
            img.style.width = "100%";
            img.style.height = "100%";
            img.style.objectFit = "cover";
          });
          // Chart canvas는 고해상도 스냅샷 img로 대체 (원본 비율 유지: height:auto로 늘림 방지)
          clone.querySelectorAll(".ai-diag-print-chart-img").forEach(function (img) {
            img.style.display = "block";
            img.style.width = "100%";
            img.style.height = "auto";
            if (img.parentNode) {
              img.parentNode.style.height = "auto";
              var cv = img.parentNode.querySelector("canvas");
              if (cv) cv.style.display = "none";
            }
          });
          clone.querySelectorAll(".ai-diag-close, .ai-diag-3d-open").forEach(function (btn) { btn.remove(); });
          clone.querySelectorAll(".ai-diag-table-scroll").forEach(function (tw) {
            tw.style.overflow = "visible";
            tw.style.maxHeight = "none";
            tw.style.border = "none";
          });
          clone.querySelectorAll("th, td").forEach(function (cell) {
            cell.style.position = "static";
            cell.style.boxShadow = "none";
            cell.style.whiteSpace = "normal";
            cell.style.wordBreak = "break-word";
          });
          clone.querySelectorAll("table").forEach(function (tbl) {
            tbl.style.width = "100%";
            tbl.style.tableLayout = "fixed";
            tbl.style.borderCollapse = "collapse";
          });
          return clone;
        };

        // 페이지 단위 블록 구성: [Page 1: 헤더+SSOT+시각자료] / [Page 2~: 리포트 각 섹션 + 출처] / [마지막: 용어안내/면책]
        var blocks = [];
        var page1Wrap = document.createElement("div");
        page1Wrap.style.cssText = "width:794px;background:#ffffff;padding:8px 10px;box-sizing:border-box;";
        var hClone = makeBlockClone(dialogEl.querySelector(".ai-diag-header"));
        if (hClone) {
          hClone.style.borderRadius = "10px";
          hClone.style.marginBottom = "12px";
          page1Wrap.appendChild(hClone);
        }
        var ssotClone = makeBlockClone(document.getElementById("aiDiagSsotBar"));
        if (ssotClone) {
          var sGrid = ssotClone.querySelector(".ai-diag-ssot-grid");
          if (sGrid) sGrid.style.gridTemplateColumns = "repeat(4, minmax(0, 1fr))";
          page1Wrap.appendChild(ssotClone);
        }
        var visClone = makeBlockClone(document.getElementById("aiDiagVisualSection"));
        if (visClone) {
          visClone.style.display = "block";
          // 모든 .ai-diag-visual-grid (3D 뷰 2열 + 그래프 2열 모두) 강제 좌우 2열 배치
          visClone.querySelectorAll(".ai-diag-visual-grid").forEach(function (vGrid) {
            vGrid.style.display = "grid";
            vGrid.style.gridTemplateColumns = "repeat(2, minmax(0, 1fr))";
            vGrid.style.gap = "10px";
          });
          visClone.querySelectorAll(".ai-diag-score-bars").forEach(function (sb) {
            sb.style.display = "grid";
            sb.style.gridTemplateColumns = "repeat(3, minmax(0, 1fr))";
          });
          page1Wrap.appendChild(visClone);
        }
        blocks.push({ el: page1Wrap, forceNewPage: false });

        var reportEl = document.getElementById("aiDiagReport");
        if (reportEl && reportEl.style.display !== "none") {
          var sections = reportEl.querySelectorAll(":scope > .ai-diag-section");
          if (sections.length > 0) {
            sections.forEach(function (sec, sIdx) {
              var secWrap = document.createElement("div");
              secWrap.className = "ai-diag-report";
              secWrap.style.cssText = "width:794px;background:#ffffff;border:none;padding:4px 10px;margin:0;box-sizing:border-box;";
              var sc = makeBlockClone(sec);
              if (sc) {
                secWrap.appendChild(sc);
                blocks.push({ el: secWrap, forceNewPage: sIdx === 0 });
              }
            });
          } else {
            var rClone = makeBlockClone(reportEl);
            if (rClone) {
              rClone.style.width = "794px";
              rClone.style.border = "none";
              blocks.push({ el: rClone, forceNewPage: true });
            }
          }
        }

        var srcEl = document.getElementById("aiDiagSources");
        if (srcEl && srcEl.classList.contains("is-visible")) {
          var srcWrap = document.createElement("div");
          srcWrap.style.cssText = "width:794px;background:#ffffff;padding:6px 10px;box-sizing:border-box;";
          var srClone = makeBlockClone(srcEl);
          if (srClone) {
            srClone.style.display = "block";
            srcWrap.appendChild(srClone);
            blocks.push({ el: srcWrap, forceNewPage: false });
          }
        }

        var discEl = document.getElementById("aiDiagDisclaimerPage");
        if (discEl && discEl.classList.contains("is-visible")) {
          var discWrap = document.createElement("div");
          discWrap.style.cssText = "width:794px;background:#ffffff;padding:8px 10px;box-sizing:border-box;";
          var dcClone = makeBlockClone(discEl);
          if (dcClone) {
            dcClone.style.display = "block";
            discWrap.appendChild(dcClone);
            blocks.push({ el: discWrap, forceNewPage: true });
          }
        }

        var pdf = new JsPDFClass({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
        var pageW = 210;
        var pageH = 297;
        var marginX = 10;
        var marginTop = 16;
        var marginBottom = 16;
        var usableW = pageW - marginX * 2; // 190mm
        var usableH = pageH - marginTop - marginBottom; // 265mm
        var curY = marginTop;

        for (var bIdx = 0; bIdx < blocks.length; bIdx++) {
          var blk = blocks[bIdx];
          hostDiv.innerHTML = "";
          hostDiv.appendChild(blk.el);

          var canvas = await html2canvas(blk.el, {
            scale: 3,
            useCORS: true,
            allowTaint: false,
            backgroundColor: "#ffffff",
            logging: false,
            width: 794,
            windowWidth: 1200,
          });

          var renderW = usableW;
          var renderH = (canvas.height * renderW) / canvas.width;

          if (bIdx > 0 && (blk.forceNewPage || curY + renderH > marginTop + usableH)) {
            pdf.addPage("a4", "portrait");
            curY = marginTop;
          }

          // 단일 블록이 1페이지(usableH)보다 큰 경우 깔끔하게 축소 또는 슬라이스
          if (renderH <= usableH) {
            var imgData = canvas.toDataURL("image/jpeg", 0.96);
            pdf.addImage(imgData, "JPEG", marginX, curY, renderW, renderH, undefined, "FAST");
            curY += renderH + 2.5;
          } else {
            // 긴 섹션은 A4 높이 단위로 세로 분할
            var pxPerMm = canvas.width / renderW;
            var sliceMaxPx = Math.floor(usableH * pxPerMm);
            var offsetPx = 0;
            while (offsetPx < canvas.height) {
              if (offsetPx > 0) {
                pdf.addPage("a4", "portrait");
                curY = marginTop;
              }
              var sliceH = Math.min(sliceMaxPx, canvas.height - offsetPx);
              var sliceCanvas = document.createElement("canvas");
              sliceCanvas.width = canvas.width;
              sliceCanvas.height = sliceH;
              var sCtx = sliceCanvas.getContext("2d");
              sCtx.fillStyle = "#ffffff";
              sCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
              sCtx.drawImage(canvas, 0, offsetPx, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
              var sImg = sliceCanvas.toDataURL("image/jpeg", 0.96);
              var sRenderH = sliceH / pxPerMm;
              pdf.addImage(sImg, "JPEG", marginX, curY, renderW, sRenderH, undefined, "FAST");
              curY += sRenderH + 2;
              offsetPx += sliceH;
            }
          }

          setPdfPct(Math.min(95, Math.round(((bIdx + 1) / blocks.length) * 90) + 5));
        }

        // 전 페이지 머릿글 / 바닥글 / 워터마크 적용
        var totalPages = pdf.getNumberOfPages();
        for (var p = 1; p <= totalPages; p++) {
          pdf.setPage(p);
          pdf.setFont("helvetica", "bold");
          pdf.setFontSize(7.5);
          pdf.setTextColor(100, 116, 139);
          pdf.text("REALRANKUS STRATEGY REPORT", 10, 9);
          pdf.setFont("helvetica", "normal");
          pdf.setTextColor(148, 163, 184);
          pdf.text("www.realrankus.com", 200, 9, { align: "right" });
          pdf.setDrawColor(203, 213, 225);
          pdf.setLineWidth(0.2);
          pdf.line(10, 11.2, 200, 11.2);

          pdf.setDrawColor(226, 232, 240);
          pdf.setLineWidth(0.2);
          pdf.line(10, 285.5, 200, 285.5);
          pdf.setFont("helvetica", "normal");
          pdf.setFontSize(7);
          pdf.setTextColor(148, 163, 184);
          pdf.text("© REALRANKUS / Quantitative Strategy Analysis Report", 10, 290.5);
          pdf.setFont("helvetica", "bold");
          pdf.setFontSize(7.5);
          pdf.setTextColor(71, 85, 105);
          pdf.text(p + " / " + totalPages, 200, 290.5, { align: "right" });

          if (typeof pdf.saveGraphicsState === "function" && typeof pdf.GState === "function") {
            pdf.saveGraphicsState();
            pdf.setGState(new pdf.GState({ opacity: 0.055 }));
            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(54);
            pdf.setTextColor(15, 23, 42);
            pdf.text("REALRANKUS", 105, 165, { align: "center", angle: 32 });
            pdf.restoreGraphicsState();
          }
        }

        setPdfPct(100);
        var savedViaBridge = false;
        try {
          var pdfDataUri = pdf.output("datauristring");
          if (window.Android && typeof window.Android.downloadPdf === "function") {
            window.Android.downloadPdf(pdfDataUri, fileName);
            savedViaBridge = true;
          } else if (
            window.parent &&
            window.parent !== window &&
            window.parent.Android &&
            typeof window.parent.Android.downloadPdf === "function"
          ) {
            window.parent.Android.downloadPdf(pdfDataUri, fileName);
            savedViaBridge = true;
          } else if (
            window.webkit &&
            window.webkit.messageHandlers &&
            window.webkit.messageHandlers.Android &&
            typeof window.webkit.messageHandlers.Android.postMessage === "function"
          ) {
            window.webkit.messageHandlers.Android.postMessage({
              action: "downloadPdf",
              base64Data: pdfDataUri,
              filename: fileName,
            });
            savedViaBridge = true;
          }
        } catch (bridgeErr) {
          console.warn("전략 리포트 네이티브 PDF 브릿지 호출 오류:", bridgeErr);
        }

        if (!savedViaBridge) {
          pdf.save(fileName);
        }
        if (typeof toastMessage === "function") {
          toastMessage("전략 리포트 PDF 다운로드가 완료되었습니다.", 3000);
        }
      } catch (err) {
        console.error("전략 리포트 PDF 생성 오류:", err);
        if (typeof toastMessage === "function") {
          toastMessage("PDF 생성 중 오류가 발생했습니다. 인쇄하기를 이용해 주십시오.", 3000);
        }
      } finally {
        if (hostDiv && hostDiv.parentNode) hostDiv.parentNode.removeChild(hostDiv);
        if (pdfBtn) {
          pdfBtn.disabled = false;
          pdfBtn.innerHTML = origHtml;
        }
      }
    }

    document.getElementById("aiDiagPdfBtn").addEventListener("click", downloadStrategyReportPdf);

    document.getElementById("aiDiagPrintBtn").addEventListener("click", function () {
      prepareHighResPrintSnapshots();

      var origDocTitle = document.title;
      try {
        document.title = buildStrategyExportFileName();
      } catch (e) {}

      var restoreTitle = function () {
        document.title = origDocTitle;
        window.removeEventListener("afterprint", restoreTitle);
      };
      window.addEventListener("afterprint", restoreTitle);

      // 모바일 Safari 등 사용자 제스처 유지를 위해 동기 호출
      try {
        window.print();
      } catch (e) {
        if (typeof toastMessage === "function") {
          toastMessage("현재 브라우저에서는 인쇄를 지원하지 않습니다. PDF 다운로드를 이용해 주십시오.", 3000);
        }
      }
      setTimeout(restoreTitle, 1500);
    });
  }

  function closeModal() {
    stopProgressTimer();
    if (state.abortCtrl) {
      state.abortCtrl.abort();
      state.abortCtrl = null;
    }
    destroyCharts();
    var c3d = document.getElementById("aiDiagComplex3dWrap");
    if (c3d) c3d.innerHTML = "";
    var fp = document.getElementById("aiDiagFloorplan3dWrap");
    if (fp) fp.innerHTML = "";
    var el = document.getElementById("aiDiagnosisModal");
    if (el) el.classList.remove("is-open");
    toggleBaseModalFocusTrap(true);
  }

  function showError(msg) {
    var errEl = document.getElementById("aiDiagError");
    if (!errEl) return;
    if (!msg) {
      errEl.style.display = "none";
      errEl.textContent = "";
    } else {
      errEl.style.display = "block";
      errEl.textContent = msg;
    }
  }

  function parseWonValue(rawVal) {
    if (rawVal === null || rawVal === undefined) return 0;
    var s = String(rawVal).replace(/,/g, "").trim();
    if (!s || s === "-") return 0;
    var n = Number(s);
    return Number.isFinite(n) ? n : 0;
  }

  function parseWonInputToMan(inputId) {
    var el = document.getElementById(inputId);
    if (!el) return 0;
    var won = parseWonValue(el.value);
    return Math.round((won / 10000) * 100) / 100;
  }

  function formatCommaNumberString(rawVal, allowNegative) {
    var str = String(rawVal || "");
    var isNeg = allowNegative && str.trim().startsWith("-");
    var digits = str.replace(/[^0-9]/g, "");
    if (!digits) return isNeg ? "-" : "";
    digits = digits.replace(/^0+(?=\d)/, "");
    var formatted = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (isNeg ? "-" : "") + formatted;
  }

  function formatKoreanWon(rawVal) {
    var n = parseWonValue(rawVal);
    if (!Number.isFinite(n) || n === 0) return "";
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(Math.round(n));
    var eok = Math.floor(abs / 100000000);
    var remAfterEok = abs % 100000000;
    var man = Math.floor(remAfterEok / 10000);
    var won = remAfterEok % 10000;
    var parts = [];
    if (eok > 0) parts.push(eok.toLocaleString() + "억");
    if (man > 0) parts.push(man.toLocaleString() + "만");
    if (won > 0) parts.push(won.toLocaleString());
    if (!parts.length) return "";
    return sign + parts.join(" ") + "원";
  }

  function bindMoneyPreviewInputs(container) {
    if (!container) return;
    var inputs = container.querySelectorAll("input[data-money-won='1']");
    inputs.forEach(function (inp) {
      var allowNeg = inp.getAttribute("data-allow-negative") === "1";
      var updateOne = function () {
        var formatted = formatCommaNumberString(inp.value, allowNeg);
        if (inp.value !== formatted) {
          inp.value = formatted;
        }
        var badge = container.querySelector(".ai-diag-money-badge[data-for='" + inp.id + "']");
        if (!badge) return;
        var wonVal = parseWonValue(inp.value);
        badge.textContent = formatKoreanWon(wonVal);
        badge.classList.toggle("is-negative", wonVal < 0);
      };
      inp.addEventListener("input", updateOne);
      updateOne();
    });
  }

  function refreshMoneyBadge(inputId) {
    var inp = document.getElementById(inputId);
    var badge = document.querySelector(".ai-diag-money-badge[data-for='" + inputId + "']");
    if (!inp || !badge) return;
    var allowNeg = inp.getAttribute("data-allow-negative") === "1";
    inp.value = formatCommaNumberString(inp.value, allowNeg);
    var wonVal = parseWonValue(inp.value);
    badge.textContent = formatKoreanWon(wonVal);
    badge.classList.toggle("is-negative", wonVal < 0);
  }

  function updateLiveCalc() {
    var box = document.getElementById("aiDiagLiveCalc");
    if (!box) return;

    if (state.mode === "reconstruction") {
      var buy = parseWonValue(document.getElementById("aiInBuyPrice")?.value);
      var member = parseWonValue(document.getElementById("aiInMemberPrice")?.value);
      var rights = parseWonValue(document.getElementById("aiInRightsValue")?.value);
      var contrib = parseWonValue(document.getElementById("aiInContribution")?.value);
      var general = parseWonValue(document.getElementById("aiInGeneralPrice")?.value);

      if (!buy && !member && !rights) {
        box.style.display = "none";
        return;
      }

      var totalAcq = buy + contrib;
      var prem = rights > 0 ? buy - rights : null;
      var margin = general > 0 ? general - totalAcq : null;

      var parts = [];
      if (totalAcq > 0) parts.push("<span>총매입가: <strong>" + formatKoreanWon(totalAcq) + "</strong></span>");
      if (prem !== null) parts.push("<span>프리미엄(P): <strong>" + (prem >= 0 ? "+" : "") + formatKoreanWon(prem) + "</strong></span>");
      if (margin !== null) parts.push("<span>일반분양 대비 마진: <strong>" + (margin >= 0 ? "+" : "") + formatKoreanWon(margin) + "</strong></span>");

      box.innerHTML = parts.join("");
      box.style.display = parts.length ? "flex" : "none";
      return;
    }

    if (state.mode === "presale") {
      var salePrice = parseWonValue(document.getElementById("aiInSalePrice")?.value);
      var optionCost = parseWonValue(document.getElementById("aiInOptionCost")?.value);
      var pVal = parseWonValue(document.getElementById("aiInPresalePremium")?.value);
      if (!salePrice) {
        box.style.display = "none";
        return;
      }
      var totalPresale = salePrice + optionCost + pVal;
      var pParts = [
        "<span>총가격(분양가+옵션+P): <strong>" + formatKoreanWon(totalPresale) + "</strong></span>",
        "<span>프리미엄(P): <strong>" + (pVal === 0 ? "0원" : (pVal > 0 ? "+" : "") + formatKoreanWon(pVal)) + "</strong></span>",
      ];
      box.innerHTML = pParts.join("");
      box.style.display = "flex";
      return;
    }

    box.style.display = "none";
  }

  function renderTabsForCategory(category) {
    var tabsEl = document.getElementById("aiDiagTabs");
    if (!tabsEl) return;
    var defs =
      category === "reconstruction"
        ? [
            { mode: "reconstruction", action: "sell", label: "재건축/입주권 매도 전략" },
            { mode: "reconstruction", action: "buy", label: "재건축/입주권 매수 전략" },
          ]
        : category === "presale"
        ? [
            { mode: "presale", action: "sell", label: "분양권 매도 전략" },
            { mode: "presale", action: "buy", label: "분양권 매수 전략" },
          ]
        : [
            { mode: "sell", action: "sell", label: "보유 매도 전략" },
            { mode: "buy", action: "buy", label: "신규 매수 전략" },
          ];

    tabsEl.innerHTML = defs
      .map(function (d) {
        return (
          "<button type='button' class='ai-diag-tab' data-mode='" +
          d.mode +
          "' data-action='" +
          d.action +
          "'>" +
          d.label +
          "</button>"
        );
      })
      .join("");

    tabsEl.querySelectorAll(".ai-diag-tab").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setMode(btn.getAttribute("data-mode"), btn.getAttribute("data-action"));
      });
    });
  }

  function updateModalHeaderTitle() {
    var titleEl = document.getElementById("aiDiagTitle");
    if (!titleEl || !state.complex) return;
    var name = state.complex["아파트명"] || "단지";
    var isBuy = state.mode === "buy" || state.action === "buy";
    var suffix =
      state.mode === "reconstruction"
        ? isBuy
          ? "재건축/입주권 매수 전략"
          : "재건축/입주권 매도 전략"
        : state.mode === "presale"
        ? isBuy
          ? "분양권 매수 전략"
          : "분양권 매도 전략"
        : isBuy
        ? "매수 전략"
        : "매도 전략";
    titleEl.textContent = name + ", " + suffix;
  }

  function setMode(mode, action) {
    state.mode = mode;
    state.action = action || (mode === "buy" ? "buy" : "sell");
    updateModalHeaderTitle();
    var el = document.getElementById("aiDiagnosisModal");
    if (!el) return;

    el.querySelectorAll(".ai-diag-tab").forEach(function (btn) {
      var isMatch =
        btn.getAttribute("data-mode") === state.mode &&
        btn.getAttribute("data-action") === state.action;
      btn.classList.toggle("is-active", isMatch);
    });

  var MEMO_PRESETS = {
    sell: {
      tags: [
        "올수리",
        "부분수리",
        "시스템에어컨",
        "보일러/배관교체",
        "남향/남동향/남서향",
        "로열층/시원한 뷰",
        "로열동(역/학교 인접)",
        "확장형",
        "즉시 입주 가능",
        "갈아타기 예정",
        "급매 고려 중",
      ],
      questions: [
        "수리비 대비 호가 프리미엄을 어느 정도 반영해야 할까요?",
        "지금 매도 vs 6개월~1년 보유 후 매도 중 어느 쪽이 유리할까요?",
      ],
    },
    buy: {
      tags: [
        "올수리 매물",
        "수리 필요(기본형)",
        "남향/남동향/남서향",
        "로열층/시원한 뷰",
        "급매물",
        "전세 승계(갭투자)",
        "실거주(즉시 입주)",
        "주담대 활용",
      ],
      questions: [
        "현재 호가에서 현실적으로 얼마까지 네고를 시도해 볼 수 있을까요?",
        "수리 비용을 감안하면 기본형과 올수리 매물 중 무엇이 유리할까요?",
        "지금 매수하는 것과 하락장 대기 중 어떤 선택이 나을까요?",
      ],
    },
    reconstruction: {
      tags: [
        "대지지분 우위",
        "조합원 입주권",
        "분담금 부담 우려",
        "이주비 대출 활용",
        "안전진단/사업시행 단계",
        "남향/남동향/남서향",
        "로열동/로열층",
      ],
      questions: [
        "예상 분담금과 인근 신축 시세 대비 현재 거래 메리트가 충분한가요?",
        "지금 거래하는 것과 다음 사업 단계까지 대기하는 것 중 무엇이 유리할까요?",
      ],
    },
    presale: {
      tags: [
        "중도금 무이자",
        "발코니 확장 포함",
        "남향/남동향/남서향",
        "로열동/로열층",
        "실거주 의무 있음",
        "입주장 전세 예정",
      ],
      questions: [
        "프리미엄과 단기 양도세를 감안했을 때 지금 매도 vs 입주 후 보유 중 무엇이 유리할까요?",
        "현재 호가 대비 입주장 시세 방어 여력이 충분한가요?",
      ],
    },
  };

  function buildMemoPresetBlockHtml(mode) {
    var cfg = MEMO_PRESETS[mode] || MEMO_PRESETS.sell;
    var tagButtons = cfg.tags
      .map(function (label) {
        return (
          "<button type='button' class='ai-diag-preset-chip' data-tag='" +
          escapeHtml(label) +
          "'>" +
          escapeHtml(label) +
          "</button>"
        );
      })
      .join("");
    var qButtons = cfg.questions
      .map(function (q) {
        return (
          "<button type='button' class='ai-diag-question-chip' data-question='" +
          escapeHtml(q) +
          "'>+ " +
          escapeHtml(q) +
          "</button>"
        );
      })
      .join("");
    return [
      "<div class='ai-diag-preset-wrap'>",
      "  <div class='ai-diag-preset-tags'>" + tagButtons + "</div>",
      "  <div class='ai-diag-preset-questions'>" + qButtons + "</div>",
      "</div>",
    ].join("");
  }

  function bindMemoPresetEvents(container) {
    if (!container) return;
    container.querySelectorAll(".ai-diag-preset-chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        btn.classList.toggle("is-selected");
      });
    });
    container.querySelectorAll(".ai-diag-question-chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var q = btn.getAttribute("data-question") || "";
        var memoEl = document.getElementById("aiInMemo");
        if (!memoEl || !q) return;
        var cur = String(memoEl.value || "").trim();
        if (cur.indexOf(q) === -1) {
          memoEl.value = cur ? cur + "\n" + q : q;
        }
        btn.classList.add("is-used");
        memoEl.focus();
      });
    });
  }

    var container = document.getElementById("aiDiagModeFields");
    if (mode === "sell") {
      container.innerHTML = [
        "<div class='ai-diag-grid'>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInBuyPrice'><span>내 매수가 <span class='hint'>(원)</span></span><span class='ai-diag-money-badge' data-for='aiInBuyPrice'></span></label>",
        "    <input id='aiInBuyPrice' data-money-won='1' type='text' inputmode='numeric' placeholder='예: 450,000,000' />",
        "  </div>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInUrgency'><span>매도 시급성</span></label>",
        "    <select id='aiInUrgency'>",
        "      <option value='normal'>보통 (3~6개월 내 적정가 매도)</option>",
        "      <option value='urgent'>급매 (1~3개월 내 빠른 현금화)</option>",
        "      <option value='relaxed'>여유 (보유 vs 매도 타이밍 비교)</option>",
        "    </select>",
        "  </div>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInOccupancy'><span>거주 / 임대 상태</span></label>",
        "    <select id='aiInOccupancy'>",
        "      <option value='owner_occupied'>실거주 중 (세입자 없음)</option>",
        "      <option value='jeonse_rented'>전세 임대 중 (세입자 있음)</option>",
        "      <option value='monthly_rented'>월세/반전세 임대 중</option>",
        "      <option value='vacant'>공실</option>",
        "    </select>",
        "  </div>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInHoldingYears'><span>보유 기간 <span class='hint'>(선택)</span></span></label>",
        "    <input id='aiInHoldingYears' type='text' placeholder='예: 3년 (비과세 요건 등)' />",
        "  </div>",
        "  <div class='ai-diag-field is-full'>",
        "    <label class='ai-diag-check'><input id='aiInWebSearch' type='checkbox' /> 최신 지역 호재, 뉴스 웹 검색 포함</label>",
        "  </div>",
        "  <div class='ai-diag-field is-full'>",
        "    <label for='aiInMemo'><span>추가 조건 / 질문</span></label>",
        buildMemoPresetBlockHtml("sell"),
        "    <textarea id='aiInMemo' rows='2' placeholder='예: 중층 남향, 기본 상태 또는 올수리'></textarea>",
        "  </div>",
        "</div>",
      ].join("");
    } else if (mode === "buy") {
      container.innerHTML = [
        "<div class='ai-diag-grid'>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInTargetAsk'><span>검토 중인 매물 호가 <span class='hint'>(원)</span></span><span class='ai-diag-money-badge' data-for='aiInTargetAsk'></span></label>",
        "    <input id='aiInTargetAsk' data-money-won='1' type='text' inputmode='numeric' placeholder='예: 520,000,000' />",
        "  </div>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInPurpose'><span>매수 목적</span></label>",
        "    <select id='aiInPurpose'>",
        "      <option value='residence'>실거주 (5년+ 거주 고려)</option>",
        "      <option value='investment'>투자 / 갭투자 (수익률, 환금성 중시)</option>",
        "      <option value='upgrade'>갈아타기 (상급지 이동)</option>",
        "    </select>",
        "  </div>",
        "  <div class='ai-diag-field is-full'>",
        "    <label class='ai-diag-check'><input id='aiInWebSearch' type='checkbox' /> 최신 지역 호재, 뉴스 웹 검색 포함</label>",
        "  </div>",
        "  <div class='ai-diag-field is-full'>",
        "    <label for='aiInMemo'><span>추가 조건 / 질문</span></label>",
        buildMemoPresetBlockHtml("buy"),
        "    <textarea id='aiInMemo' rows='2' placeholder='예: 현금 2억 보유, 주담대 3억 예정. 지금 사도 안전마진이 있는지?'></textarea>",
        "  </div>",
        "</div>",
      ].join("");
    } else if (mode === "presale") {
      var isBuyAct = state.action === "buy";
      container.innerHTML = [
        "<div class='ai-diag-grid'>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInSalePrice'><span>분양가 (공급금액) <span class='hint'>(원)</span></span><span class='ai-diag-money-badge' data-for='aiInSalePrice'></span></label>",
        "    <input id='aiInSalePrice' data-money-won='1' type='text' inputmode='numeric' placeholder='예: 510,000,000' />",
        "  </div>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInOptionCost'><span>발코니 확장/유상옵션비 <span class='hint'>(원, 선택)</span></span><span class='ai-diag-money-badge' data-for='aiInOptionCost'></span></label>",
        "    <input id='aiInOptionCost' data-money-won='1' type='text' inputmode='numeric' placeholder='예: 25,000,000' />",
        "  </div>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInPresalePremium'><span>" + (isBuyAct ? "매도자 요구 프리미엄(P)" : "희망 매도 프리미엄(P)") + " <span class='hint'>(원, 마피 음수)</span></span><span class='ai-diag-money-badge' data-for='aiInPresalePremium'></span></label>",
        "    <input id='aiInPresalePremium' data-money-won='1' data-allow-negative='1' type='text' inputmode='numeric' placeholder='예: 30,000,000 또는 -15,000,000' />",
        "  </div>",
        isBuyAct
          ? "  <div class='ai-diag-field'><label for='aiInLoanInterest'><span>중도금 이자 조건</span></label><select id='aiInLoanInterest'><option value='deferred'>이자 후불제</option><option value='free'>중도금 무이자</option><option value='self'>자납/기타</option></select></div>"
          : "  <div class='ai-diag-field'><label for='aiInMyAcquiredP'><span>내 취득 프리미엄(P) <span class='hint'>(최초 당첨 0원)</span></span><span class='ai-diag-money-badge' data-for='aiInMyAcquiredP'></span></label><input id='aiInMyAcquiredP' data-money-won='1' data-allow-negative='1' type='text' inputmode='numeric' value='0' placeholder='최초 당첨은 0' /></div>",
        !isBuyAct
          ? "  <div class='ai-diag-field'><label for='aiInLoanInterest'><span>중도금 이자 조건</span></label><select id='aiInLoanInterest'><option value='deferred'>이자 후불제</option><option value='free'>중도금 무이자</option><option value='self'>자납/기타</option></select></div>"
          : "",
        "  <div class='ai-diag-field'>",
        "    <label>&nbsp;</label>",
        "    <label class='ai-diag-check'><input id='aiInWebSearch' type='checkbox' checked /> 최신 전매, 입주, 분양권 시세 웹 검색 포함</label>",
        "  </div>",
        "  <div class='ai-diag-field is-full'>",
        "    <label for='aiInMemo'><span>추가 조건 / 질문</span></label>",
        buildMemoPresetBlockHtml("presale"),
        "    <textarea id='aiInMemo' rows='2' placeholder='예: 로열층 남향, 2027년 11월 입주 예정. 지금 매도 vs 입주 후 매도 중 유리한 선택은?'></textarea>",
        "  </div>",
        "</div>",
      ].join("");

      ["aiInSalePrice", "aiInOptionCost", "aiInPresalePremium"].forEach(function (id) {
        var inp = document.getElementById(id);
        if (inp) inp.addEventListener("input", updateLiveCalc);
      });
    } else {
      var isReconBuy = state.action === "buy";
      container.innerHTML = [
        "<div class='ai-diag-grid'>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInBuyPrice'><span>" + (isReconBuy ? "검토 중인 매물 호가" : "내 매수가(희망 매매가)") + " <span class='hint'>(원)</span></span><span class='ai-diag-money-badge' data-for='aiInBuyPrice'></span></label>",
        "    <input id='aiInBuyPrice' data-money-won='1' type='text' inputmode='numeric' placeholder='예: 160,000,000' />",
        "  </div>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInMemberPrice'><span>조합원 분양가 <span class='hint'>(원)</span></span><span class='ai-diag-money-badge' data-for='aiInMemberPrice'></span></label>",
        "    <input id='aiInMemberPrice' data-money-won='1' type='text' inputmode='numeric' placeholder='예: 460,950,000' />",
        "  </div>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInRightsValue'><span>권리가액 <span class='hint'>(원)</span></span><span class='ai-diag-money-badge' data-for='aiInRightsValue'></span></label>",
        "    <input id='aiInRightsValue' data-money-won='1' type='text' inputmode='numeric' placeholder='예: 117,924,440' />",
        "  </div>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInContribution'><span>추가 분담금 <span class='hint'>(자동 계산, 원)</span></span><span class='ai-diag-money-badge' data-for='aiInContribution'></span></label>",
        "    <input id='aiInContribution' data-money-won='1' type='text' inputmode='numeric' placeholder='조합원분양가 - 권리가액' />",
        "  </div>",
        "  <div class='ai-diag-field'>",
        "    <label for='aiInGeneralPrice'><span>예상 일반분양가 <span class='hint'>(원, 선택)</span></span><span class='ai-diag-money-badge' data-for='aiInGeneralPrice'></span></label>",
        "    <input id='aiInGeneralPrice' data-money-won='1' type='text' inputmode='numeric' placeholder='예: 530,000,000' />",
        "  </div>",
        "  <div class='ai-diag-field'>",
        "    <label>&nbsp;</label>",
        "    <label class='ai-diag-check'><input id='aiInWebSearch' type='checkbox' checked /> 정비사업 최신 공정(시공사, 철거, 착공) 웹 검색 포함</label>",
        "  </div>",
        "  <div class='ai-diag-field is-full'>",
        "    <label for='aiInMemo'><span>추가 조건 / 질문</span></label>",
        buildMemoPresetBlockHtml("reconstruction"),
        "    <textarea id='aiInMemo' rows='2' placeholder='예: 신축 84타입 배정 예정, 현재 얼마에 거래하면 적정할지?'></textarea>",
        "  </div>",
        "</div>",
      ].join("");

      var autoFillContrib = function () {
        var m = parseWonValue(document.getElementById("aiInMemberPrice")?.value);
        var r = parseWonValue(document.getElementById("aiInRightsValue")?.value);
        var cEl = document.getElementById("aiInContribution");
        if (m > 0 && r > 0 && cEl) {
          cEl.value = String(Math.max(0, Math.round(m - r)));
          refreshMoneyBadge("aiInContribution");
        }
        updateLiveCalc();
      };

      ["aiInMemberPrice", "aiInRightsValue"].forEach(function (id) {
        var inp = document.getElementById(id);
        if (inp) inp.addEventListener("input", autoFillContrib);
      });
      ["aiInBuyPrice", "aiInContribution", "aiInGeneralPrice"].forEach(function (id) {
        var inp = document.getElementById(id);
        if (inp) inp.addEventListener("input", updateLiveCalc);
      });
    }

    bindMoneyPreviewInputs(container);
    bindMemoPresetEvents(container);
    updateLiveCalc();
  }

  function renderSsotBar(meta) {
    var bar = document.getElementById("aiDiagSsotBar");
    if (!bar) return;
    var sc = meta && meta.ssotScenario;
    var cm = meta && meta.computedMetrics;

    var curText = sc && sc.current ? sc.current.total_eok + "억" : "-";
    var curSub = sc && sc.current ? (sc.current.target_date || "") + " (" + (sc.current.change_pct >= 0 ? "+" : "") + sc.current.change_pct + "%)" : "";
    var optText = sc && sc.optimistic ? sc.optimistic.total_eok + "억" : "-";
    var optSub = sc && sc.optimistic ? sc.optimistic.target_date || "" : "";
    var pesText = sc && sc.pessimistic ? sc.pessimistic.total_eok + "억" : "-";
    var pesSub = sc && sc.pessimistic ? sc.pessimistic.target_date || "" : "";

    var fourthLabel = "최근 실거래가";
    var fourthVal = sc && sc.latest_eok ? sc.latest_eok + "억" : "-";
    var fourthSub = sc && sc.pyung_type ? sc.pyung_type : "";

    if (cm && cm.mode === "reconstruction" && cm.totalAcquisitionMan > 0) {
      fourthLabel = "확정 총매입가 (분담금 포함)";
      fourthVal = cm.totalAcquisitionEok + "억";
      fourthSub =
        cm.premiumMan !== null
          ? "프리미엄 " + (cm.premiumMan >= 0 ? "+" : "") + Math.round(cm.premiumMan).toLocaleString() + "만"
          : "";
    } else if (cm && cm.mode === "presale" && cm.totalPriceMan > 0) {
      fourthLabel = "확정 총가격 (분양가+옵션+P)";
      fourthVal = cm.totalPriceEok + "억";
      fourthSub = "프리미엄 " + (cm.premiumMan >= 0 ? "+" : "") + Math.round(cm.premiumMan).toLocaleString() + "만";
    }

    bar.innerHTML = [
      "<div class='ai-diag-ssot-head'>",
      "  <span class='ai-diag-ssot-tag'>리얼랭커스 가격예측 기준" + (meta.groundingEnabled ? " + 실시간 웹검색" : "") + "</span>",
      "  <span>" + (meta.predUpdated ? "데이터 기준일: " + escapeHtml(meta.predUpdated) : "리얼랭커스 최신 데이터 기준") + "</span>",
      "</div>",
      "<div class='ai-diag-ssot-grid'>",
      "  <div class='ai-diag-kpi'><span>" + fourthLabel + "</span><strong>" + escapeHtml(fourthVal) + "</strong><small>" + escapeHtml(fourthSub) + "</small></div>",
      "  <div class='ai-diag-kpi'><span>기본 예측가</span><strong>" + escapeHtml(curText) + "</strong><small>" + escapeHtml(curSub) + "</small></div>",
      "  <div class='ai-diag-kpi'><span>상승장 예측가</span><strong>" + escapeHtml(optText) + "</strong><small>" + escapeHtml(optSub) + "</small></div>",
      "  <div class='ai-diag-kpi'><span>하락장 예측가</span><strong>" + escapeHtml(pesText) + "</strong><small>" + escapeHtml(pesSub) + "</small></div>",
      "</div>",
    ].join("");
    bar.style.display = "block";
  }

  function renderDisclaimerPage(item, predUpdated) {
    var box = document.getElementById("aiDiagDisclaimerPage");
    if (!box) return;
    var now = new Date();
    var pad = function (n) { return String(n).padStart(2, "0"); };
    var issuedDate = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
    var expDateObj = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    var expDate = expDateObj.getFullYear() + "-" + pad(expDateObj.getMonth() + 1) + "-" + pad(expDateObj.getDate());
    var complexName = (item && item["아파트명"]) || "-";

    box.innerHTML = [
      "<div class='ai-diag-disc-header'>",
      "  <h3 class='ai-diag-disc-title'>핵심 용어 안내 및 법적 면책 고지</h3>",
      "</div>",
      "<div class='ai-diag-disc-meta'>",
      "  <span><strong>대상 단지</strong> " + escapeHtml(complexName) + "</span>",
      "  <span><strong>발행일(데이터 기준)</strong> " + escapeHtml(issuedDate + (predUpdated ? " (" + predUpdated + ")" : "")) + "</span>",
      "  <span><strong>권장 유효기간</strong> 발행일로부터 30일 (~" + escapeHtml(expDate) + ")</span>",
      "</div>",
      "<div class='ai-diag-glossary'>",
      "  <div class='ai-diag-glossary-title'>1. 리포트 핵심 용어 안내</div>",
      "  <ul class='ai-diag-glossary-list'>",
      "    <li><strong>GLI (종합 가치 점수 / 랭크):</strong> 주거 환경, 생활 인프라, 학군, 교통 접근성을 종합해 100점 만점으로 환산한 입지 가치 지표이며, 점수 구간에 따라 S+부터 C까지 랭크가 부여됩니다.</li>",
      "    <li><strong>기본 / 상승장 / 하락장 예측가:</strong> 현재 거시 여건 유지(기본), 금리 완화 및 유동성 확대(상승장), 금리 긴축 및 거래 위축(하락장) 시나리오별 목표가와 예상 도달 시점입니다.</li>",
      "    <li><strong>BIZ 지역 수급 점수:</strong> 해당 시군구의 입주물량(적정 수요 대비 과부족), 미분양 추이, 전세 수요, 거래량 흐름을 종합 평가한 지역 시장 체력 지표입니다.</li>",
      "    <li><strong>PIR (소득 대비 주택가격 비율):</strong> 지역 가구의 연소득 대비 주택 가격이 몇 배인지를 나타내는 지표로, 낮을수록 매수 가격 부담이 적고 가격 접근성이 양호함을 뜻합니다.</li>",
      "    <li><strong>괴리율 / 안전마진:</strong> 현재 실거래가 또는 사용자 기준가와 모델 추정 본질 가치(또는 비교단지 시세) 간의 차이로, 하방 방어력과 가격 경쟁력을 판단하는 기준입니다.</li>",
      "    <li><strong>총매입가 / 프리미엄(P) / BEP:</strong> 재건축은 매수가+분담금, 분양권은 분양가+옵션+P가 총매입가이며, BEP(손익분기점)는 취득세, 중개보수, 금융비용까지 포함한 실질 원가선입니다.</li>",
      "  </ul>",
      "</div>",
      "<div class='ai-diag-disc-sub'>2. 법적 면책 및 이용 고지</div>",
      "<ul class='ai-diag-disc-list'>",
      "  <li><strong>투자 판단 및 책임의 귀속:</strong> 본 리포트는 리얼랭커스 실거래, GLI 2.0 정량 모델 및 사용자 입력값을 기반으로 생성된 참고용 분석이며, 최종 매수/매도 및 투자 판단에 대한 책임은 이용자 본인에게 있습니다.</li>",
      "  <li><strong>리포트 유효기간 안내:</strong> 본 리포트의 가격 분석, 시나리오 예측 및 전략 권고는 발행일로부터 30일 이내 또는 차기 월간 실거래 및 공급 데이터 갱신 시점까지 유효한 참고 자료입니다. 유효기간 경과 후에는 변동된 시세와 수급 여건을 반영하여 재분석하시기 바랍니다.</li>",
      "  <li><strong>발행일 기준 및 정책, 사회 변화 미반영:</strong> 보고서의 모든 결과는 발행일 기준으로 설정된 내용이며, 발행 이후 발생하는 부동산 정책, 세제 개편, 대출 규제, 기준금리 변동 또는 사회적, 거시경제적 상황의 변화를 반영하지 않습니다.</li>",
      "  <li><strong>투자 자문 및 중개 행위 부인:</strong> 본 리포트는 특정 부동산의 매수, 매도 또는 청약을 권유하거나 향후 수익률을 보장하는 투자 자문이나 공인중개 행위가 아닙니다. 실제 거래 가격은 개별 매물의 동/호수, 층수, 향, 수리 상태 및 매도인 사정에 따라 크게 달라질 수 있습니다.</li>",
      "  <li><strong>재건축, 재개발 및 분양권 개별 변수 유의:</strong> 정비사업 입주권 및 분양권은 시공사 변경, 인허가 일정 지연, 공사비 상승에 따른 추가분담금 증액, 이주/철거(멸실) 시점에 따른 취득세율 변동 등 개별 사업 리스크가 존재하므로 반드시 조합 및 관할 지자체의 공식 공고를 별도 확인하시기 바랍니다.</li>",
      "  <li><strong>세무, 법률 및 금융 조건 별도 확인 의무:</strong> 취득세, 양도소득세(비과세 및 중과 요건), 보유세, 주택담보대출 및 DSR 한도는 개인별 보유 주택 수와 소득 조건에 따라 상이하므로, 실제 계약 체결 전 반드시 세무사, 법무사 및 금융기관을 통해 최종 확인하시기 바랍니다.</li>",
      "  <li><strong>저작권 및 무단 배포 금지:</strong> 본 리포트에 포함된 정량 데이터, 그래프, 3D 시각화 및 분석 콘텐츠의 저작권은 리얼랭커스(REALRANKUS)에 귀속되며, 이용자 본인의 의사결정 참고 목적 외 상업적 재배포 및 무단 전재를 금합니다.</li>",
      "</ul>",
      "<div class='ai-diag-disc-footer'>REALRANKUS STRATEGY REPORT / www.realrankus.com</div>",
    ].join("");
    box.classList.add("is-visible");
  }

  async function runDiagnosis() {
    showError("");
    var user = getCurrentFirebaseUser();
    if (!user || !window.isRealRankusAdminUser()) {
      showError("관리자 계정으로 로그인해야 이용할 수 있습니다.");
      return;
    }

    var areaSelect = document.getElementById("aiDiagAreaSelect");
    var areaIdx = Number(areaSelect ? areaSelect.value : 0);
    var pickedArea = state.areas[areaIdx] || state.areas[0] || { areaIdx: 0, label: "", exclM2: 0 };
    state.lastPickedArea = pickedArea;

    var selectedPresetTags = [];
    document.querySelectorAll("#aiDiagModeFields .ai-diag-preset-chip.is-selected").forEach(function (chip) {
      var tagVal = chip.getAttribute("data-tag");
      if (tagVal) selectedPresetTags.push(tagVal);
    });
    var rawMemoText = String(document.getElementById("aiInMemo")?.value || "").trim();
    var combinedMemo = selectedPresetTags.length
      ? "[선택된 매물/조건 특성: " + selectedPresetTags.join(", ") + "]" + (rawMemoText ? "\n" + rawMemoText : "")
      : rawMemoText;

    var userInputs = {
      action: state.action,
      useWebSearch: Boolean(document.getElementById("aiInWebSearch")?.checked),
      selectedTags: selectedPresetTags,
      memo: combinedMemo,
    };

    if (state.mode === "sell") {
      userInputs.buyPriceMan = parseWonInputToMan("aiInBuyPrice");
      userInputs.urgency = String(document.getElementById("aiInUrgency")?.value || "normal");
      userInputs.occupancy = String(document.getElementById("aiInOccupancy")?.value || "owner_occupied");
      userInputs.holdingYears = String(document.getElementById("aiInHoldingYears")?.value || "").trim();
      if (!userInputs.buyPriceMan) {
        showError("매수가(원 단위)를 입력해 주세요.");
        return;
      }
    } else if (state.mode === "buy") {
      userInputs.targetAskMan = parseWonInputToMan("aiInTargetAsk");
      userInputs.purpose = String(document.getElementById("aiInPurpose")?.value || "residence");
      if (!userInputs.targetAskMan) {
        showError("검토 중인 매물 호가(원 단위)를 입력해 주세요.");
        return;
      }
    } else if (state.mode === "presale") {
      userInputs.salePriceMan = parseWonInputToMan("aiInSalePrice");
      userInputs.optionCostMan = parseWonInputToMan("aiInOptionCost");
      userInputs.premiumMan = parseWonInputToMan("aiInPresalePremium");
      userInputs.myAcquiredPremiumMan = parseWonInputToMan("aiInMyAcquiredP");
      userInputs.loanInterestType = String(document.getElementById("aiInLoanInterest")?.value || "deferred");
      if (!userInputs.salePriceMan) {
        showError("분양가(원 단위)를 입력해 주세요.");
        return;
      }
    } else {
      userInputs.buyPriceMan = parseWonInputToMan("aiInBuyPrice");
      userInputs.memberPriceMan = parseWonInputToMan("aiInMemberPrice");
      userInputs.rightsValueMan = parseWonInputToMan("aiInRightsValue");
      userInputs.contributionMan = parseWonInputToMan("aiInContribution");
      userInputs.expectedGeneralPriceMan = parseWonInputToMan("aiInGeneralPrice");
      if (!userInputs.buyPriceMan || !userInputs.contributionMan) {
        showError("매수가와 분담금(또는 조합원분양가, 권리가액)을 입력해 주세요.");
        return;
      }
    }

    var item = state.complex;
    var sigungu = extractSigunguFromAddress(item["법정동주소"]);
    var comps = extractNearbyComps(state.dataList, item);
    state.lastComps = comps;

    document.getElementById("aiDiagFormWrap").style.display = "none";
    document.getElementById("aiDiagResultWrap").classList.add("is-visible");
    document.getElementById("aiDiagFooter").classList.add("is-visible");
    document.getElementById("aiDiagEditBtn").disabled = true;
    document.getElementById("aiDiagPdfBtn").disabled = true;
    document.getElementById("aiDiagPrintBtn").disabled = true;
    document.getElementById("aiDiagSsotBar").style.display = "none";
    document.getElementById("aiDiagVisualSection").style.display = "none";
    var reportEl = document.getElementById("aiDiagReport");
    reportEl.innerHTML = "";
    reportEl.style.display = "none";
    var srcEl = document.getElementById("aiDiagSources");
    srcEl.innerHTML = "";
    srcEl.classList.remove("is-visible");
    var discEl = document.getElementById("aiDiagDisclaimerPage");
    if (discEl) {
      discEl.innerHTML = "";
      discEl.classList.remove("is-visible");
    }
    state.lastPredUpdated = "";
    state.lastMeta = null;
    state.lastSources = [];
    document.getElementById("aiDiagStatus").style.display = "none";
    document.getElementById("aiDiagStopBtn").style.display = "inline-block";

    startLoadingProgress(userInputs.useWebSearch);

    // 3D 단지 조감도와 3D 평면도를 리포트 상단에 즉시 마운트
    mount3dViewers(item, pickedArea);

    state.rawMarkdown = "";
    if (state.abortCtrl) state.abortCtrl.abort();
    state.abortCtrl = new AbortController();

    try {
      var token = await user.getIdToken();
      var bm = await loadBizAndMacro(sigungu);
      state.lastBizSummary = bm.bizSummary;

      var reqBody = {
        mode: state.mode,
        complexCode: String(item["검색코드"] || ""),
        selectedAreaIdx: pickedArea.areaIdx,
        selectedExclM2: pickedArea.exclM2,
        selectedAreaLabel: pickedArea.label,
        complexSummary: {
          name: item["아파트명"] || "",
          type: item["매매타입"] || "",
          address: item["법정동주소"] || "",
          roadAddress: item["도로명주소"] || "",
          households: Number(item["세대수"] || 0),
          completion: item["준공년월"] || "",
          age: Number(item["준공년차"] || 0),
          gli_score: Number(Number(item["가치 총점"] || 0).toFixed(2)),
          rank: Number(item["rank"] || 0),
          living_score: Number(item["주거총점"] || 0),
          infra_score: Number(item["인프라총점"] || 0),
          edu_score: Number(item["학군총점"] || 0),
          transport_score: Number(item["교통총점"] || 0),
          latestTradeMan: Number(item["매매실거래가"] || 0),
          pricePerPyung: Math.round(Number(item["평단가"] || 0)),
          jeonseRatio: Number(item["전세가율"] || 0),
          areaInfo: item["area_info"] || "",
          salesInfo: item["sales_info"] || "",
        },
        comps: comps,
        bizSummary: bm.bizSummary,
        macroSummary: bm.macroSummary,
        userInputs: userInputs,
      };

      var endpoint = window.AI_DIAGNOSIS_API_BASE.replace(/\/+$/, "") + "/api/ai-diagnosis";
      var res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: JSON.stringify(reqBody),
        signal: state.abortCtrl.signal,
      });

      if (!res.ok) {
        var errJson = await res.json().catch(function () {
          return { error: "HTTP_" + res.status };
        });
        throw new Error(errJson.message || errJson.error || "API 호출 실패 (" + res.status + ")");
      }

      var reader = res.body.getReader();
      var decoder = new TextDecoder();
      var buf = "";
      var currentEvent = "";

      while (true) {
        var step = await reader.read();
        if (step.done) break;
        buf += decoder.decode(step.value, { stream: true });

        var lines = buf.split(/\r?\n/);
        buf = lines.pop() || "";

        for (var i = 0; i < lines.length; i++) {
          var line = lines[i];
          if (line.startsWith("event:")) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            var raw = line.slice(5).trim();
            if (!raw) continue;
            var data;
            try {
              data = JSON.parse(raw);
            } catch (e) {
              continue;
            }

            if (currentEvent === "meta") {
              state.lastPredUpdated = data.predUpdated || "";
              state.lastMeta = data;
              renderSsotBar(data);
              renderVisualChartsAndScores(data, item, state.lastComps, state.lastBizSummary);
              if (state.progressPct < 45) {
                setLoadingProgress(
                  45,
                  "전략 분석 중입니다...",
                  data.groundingEnabled
                    ? "최신 지역 호재와 관련 기사를 반영해 전략을 수립 중입니다."
                    : "가격예측 시나리오와 비교단지 데이터를 바탕으로 전략을 수립 중입니다."
                );
              }
            } else if (currentEvent === "chunk" && data.text) {
              // 실제 스트리밍 청크가 수신되기 시작하면 모의 타이머를 중지해 문구 깜빡임(교대 덮어쓰기) 방지
              stopProgressTimer();
              state.rawMarkdown += data.text;
              var estPct = Math.min(99, Math.max(state.progressPct, Math.round(55 + (state.rawMarkdown.length / 2600) * 44)));
              setLoadingProgress(
                estPct,
                "전략 분석 중입니다...",
                "리포트를 작성하고 있습니다. 완료되면 한 번에 표시됩니다."
              );
            } else if (currentEvent === "sources" && Array.isArray(data.sources) && data.sources.length > 0) {
              state.lastSources = data.sources;
              var sHtml = data.sources
                .map(function (s, idx) {
                  return (
                    "<a class='ai-diag-source-chip' href='" +
                    escapeHtml(s.uri) +
                    "' target='_blank' rel='noopener noreferrer'>[" +
                    (idx + 1) +
                    "] " +
                    escapeHtml(s.title) +
                    "</a>"
                  );
                })
                .join("");
              var srcBox = document.getElementById("aiDiagSources");
              srcBox.innerHTML =
                "<div class='ai-diag-sources-title'>참고 기사 및 최신 웹 출처 (" +
                data.sources.length +
                "건)</div><div class='ai-diag-sources-list'>" +
                sHtml +
                "</div>";
              srcBox.classList.add("is-visible");
            } else if (currentEvent === "error") {
              throw new Error(data.message || "스트리밍 오류가 발생했습니다.");
            }
          }
        }
      }

      stopProgressTimer();
      setLoadingProgress(100, "전략 분석 완료", "리포트 생성이 완료되었습니다.");
      var loadCardDone = document.getElementById("aiDiagLoadingCard");
      if (loadCardDone) loadCardDone.classList.remove("is-visible");
      if (state.rawMarkdown) {
        var rptDone = document.getElementById("aiDiagReport");
        rptDone.innerHTML = renderMarkdownToHtml(state.rawMarkdown);
        rptDone.style.display = "block";
        renderDisclaimerPage(item, state.lastPredUpdated);
        saveAiDiagnosisToArchive(item, sigungu, pickedArea);
      }
      document.getElementById("aiDiagStatus").style.display = "none";
      document.getElementById("aiDiagStopBtn").style.display = "none";
      document.getElementById("aiDiagEditBtn").disabled = false;
      document.getElementById("aiDiagPdfBtn").disabled = !state.rawMarkdown;
      document.getElementById("aiDiagPrintBtn").disabled = !state.rawMarkdown;
    } catch (err) {
      stopProgressTimer();
      var loadCardErr = document.getElementById("aiDiagLoadingCard");
      if (loadCardErr) loadCardErr.classList.remove("is-visible");
      document.getElementById("aiDiagStatus").style.display = "none";
      document.getElementById("aiDiagStopBtn").style.display = "none";
      document.getElementById("aiDiagEditBtn").disabled = false;
      document.getElementById("aiDiagPdfBtn").disabled = !state.rawMarkdown;
      document.getElementById("aiDiagPrintBtn").disabled = !state.rawMarkdown;
      if (err && err.name === "AbortError") {
        showError("리포트 생성이 중단되었습니다.");
      } else {
        showError("리포트 생성 중 오류가 발생했습니다: " + (err && err.message ? err.message : String(err)));
      }
    } finally {
      state.abortCtrl = null;
    }
  }

  window.openAiDiagnosisModal = function (dataList, index) {
    if (!window.isRealRankusAdminUser()) {
      alert("현재 관리자 전용 베타 기능입니다.");
      return;
    }
    if (!Array.isArray(dataList) || !dataList[index]) return;

    ensureModalDom();
    showError("");

    state.dataList = dataList;
    state.index = index;
    state.complex = dataList[index];
    state.areas = parseAreasFromComplex(state.complex);

    var subRankBadge = resolveRankBadgeHtml(Number(state.complex["가치 총점"] || 0));
    var hhNum = Number(state.complex["세대수"] || 0);
    var hhText = hhNum > 0 ? hhNum.toLocaleString() : "-";
    document.getElementById("aiDiagSub").innerHTML =
      escapeHtml(state.complex["법정동주소"] || "") +
      (subRankBadge ? " / 랭크 " + subRankBadge : "") +
      " / " +
      escapeHtml(hhText) +
      "세대";

    var areaSel = document.getElementById("aiDiagAreaSelect");
    areaSel.innerHTML = state.areas
      .map(function (a) {
        var extra = a.saleText ? " / 최근 " + a.saleText : "";
        return "<option value='" + a.areaIdx + "'>" + escapeHtml(a.label + extra) + "</option>";
      })
      .join("");

    document.getElementById("aiDiagFormWrap").style.display = "block";
    document.getElementById("aiDiagResultWrap").classList.remove("is-visible");
    document.getElementById("aiDiagFooter").classList.remove("is-visible");

    state.category = getComplexCategory(state.complex);
    renderTabsForCategory(state.category);
    if (state.category === "reconstruction") {
      setMode("reconstruction", "sell");
    } else if (state.category === "presale") {
      setMode("presale", "sell");
    } else {
      setMode("sell", "sell");
    }
    installFocusTrapBypass();
    toggleBaseModalFocusTrap(false);
    document.getElementById("aiDiagnosisModal").classList.add("is-open");
  };

  function saveAiDiagnosisToArchive(item, sigungu, pickedArea) {
    if (!item || !state.rawMarkdown) return;
    try {
      var now = new Date();
      var kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
      var todayStr = kst.toISOString().slice(0, 10);
      var compactTs = kst.toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
      var actionLabel = state.action === "buy" ? "매수" : "매도";
      var cleanCode = String(item["검색코드"] || "complex").replace(/[.#$\/\[\]\s]+/g, "_");
      var archiveKey = "strategy_" + cleanCode + "_" + (state.action || "sell") + "_" + compactTs;

      var uid = "";
      if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) {
        uid = firebase.auth().currentUser.uid;
      }

      var compactComplex = {
        아파트명: item["아파트명"] || "",
        매매타입: item["매매타입"] || "",
        법정동주소: item["법정동주소"] || "",
        도로명주소: item["도로명주소"] || "",
        세대수: Number(item["세대수"] || 0),
        준공년월: item["준공년월"] || "",
        준공년차: item["준공년차"] || "",
        "가치 총점": item["가치 총점"] || 0,
        rank: Number(item["rank"] || 0),
        주거총점: item["주거총점"] || 0,
        인프라총점: item["인프라총점"] || 0,
        학군총점: item["학군총점"] || 0,
        교통총점: item["교통총점"] || 0,
        검색코드: item["검색코드"] || "",
        매매실거래가: Number(item["매매실거래가"] || 0),
        X: item.X,
        Y: item.Y,
        sURL: item.sURL || "",
      };

      var archiveRecord = {
        reportType: "buy_sell_strategy",
        orderId: archiveKey,
        dbKey: archiveKey,
        uid: uid,
        todayStr: todayStr,
        generatedAt: now.toISOString(),
        status: "Completed",
        complexName: compactComplex["아파트명"],
        sigungu: sigungu || extractSigunguFromAddress(compactComplex["법정동주소"]),
        address: compactComplex["법정동주소"],
        areaLabel: (pickedArea && pickedArea.label) || "",
        action: state.action || "sell",
        actionLabel: actionLabel,
        mode: state.mode || "sell",
        category: state.category || "general",
        predUpdated: state.lastPredUpdated || "",
        rawMarkdown: state.rawMarkdown,
        meta: state.lastMeta || null,
        sources: Array.isArray(state.lastSources) ? state.lastSources : [],
        comps: Array.isArray(state.lastComps) ? state.lastComps : [],
        bizSummary: state.lastBizSummary || null,
        pickedArea: pickedArea || null,
        complex: compactComplex,
      };

      // 1. LocalStorage 저장
      try {
        var rawList = localStorage.getItem("realrankus_my_reports");
        var list = rawList ? JSON.parse(rawList) : [];
        if (!Array.isArray(list)) list = [];
        list = list.filter(function (r) {
          return r && r.dbKey !== archiveKey && r.orderId !== archiveKey;
        });
        list.unshift(archiveRecord);
        if (list.length > 20) list = list.slice(0, 20);
        localStorage.setItem("realrankus_my_reports", JSON.stringify(list));
      } catch (lsErr) {
        console.warn("[ai_diagnosis] LocalStorage 보관함 저장 경고:", lsErr);
      }

      // 2. Firebase RTDB 저장 (requestReport_db + 기본 firebase.database)
      if (uid) {
        try {
          if (typeof requestReport_db !== "undefined" && requestReport_db.database) {
            requestReport_db.database().ref("user_reports/" + uid + "/" + archiveKey).set(archiveRecord);
          }
        } catch (dbErr1) {}
        try {
          if (typeof firebase !== "undefined" && firebase.database) {
            firebase.database().ref("user_reports/" + uid + "/" + archiveKey).set(archiveRecord);
          }
        } catch (dbErr2) {}
      }

      // 3. Offcanvas 발행한 리포트 카운트 및 열린 보관함 동기화
      if (window.PredTicketManager && typeof window.PredTicketManager.updateAllTicketBadges === "function") {
        window.PredTicketManager.updateAllTicketBadges();
      }
      var myReportsEl = document.getElementById("myReportsModal");
      if (myReportsEl && myReportsEl.classList.contains("is-open") && typeof window.loadMyReportsList === "function") {
        window.loadMyReportsList(true);
      }
    } catch (err) {
      console.warn("[ai_diagnosis] 보관함 저장 실패:", err);
    }
  }

  window.openArchivedAiDiagnosisReport = function (record) {
    if (!record || !record.rawMarkdown) return;
    ensureModalDom();
    showError("");

    var item = record.complex || {
      아파트명: record.complexName || "",
      법정동주소: record.address || "",
      세대수: 0,
      "가치 총점": 0,
    };

    state.dataList = null;
    state.index = -1;
    state.complex = item;
    state.category = record.category || "general";
    state.mode = record.mode || record.action || "sell";
    state.action = record.action || "sell";
    state.lastPickedArea = record.pickedArea || null;
    state.lastComps = Array.isArray(record.comps) ? record.comps : [];
    state.lastBizSummary = record.bizSummary || null;
    state.lastPredUpdated = record.predUpdated || "";
    state.lastMeta = record.meta || null;
    state.lastSources = Array.isArray(record.sources) ? record.sources : [];
    state.rawMarkdown = record.rawMarkdown || "";

    updateModalHeaderTitle();

    var subRankBadge = resolveRankBadgeHtml(Number(item["가치 총점"] || 0));
    var hhNum = Number(item["세대수"] || 0);
    var hhText = hhNum > 0 ? hhNum.toLocaleString() : "-";
    document.getElementById("aiDiagSub").innerHTML =
      escapeHtml(item["법정동주소"] || record.sigungu || "") +
      (subRankBadge ? " / 랭크 " + subRankBadge : "") +
      " / " +
      escapeHtml(hhText) +
      "세대";

    document.getElementById("aiDiagFormWrap").style.display = "none";
    document.getElementById("aiDiagResultWrap").classList.add("is-visible");
    document.getElementById("aiDiagFooter").classList.add("is-visible");
    var loadCard = document.getElementById("aiDiagLoadingCard");
    if (loadCard) loadCard.classList.remove("is-visible");
    document.getElementById("aiDiagStatus").style.display = "none";
    document.getElementById("aiDiagStopBtn").style.display = "none";
    document.getElementById("aiDiagEditBtn").disabled = true;
    document.getElementById("aiDiagPdfBtn").disabled = false;
    document.getElementById("aiDiagPrintBtn").disabled = false;

    mount3dViewers(item, state.lastPickedArea);

    if (state.lastMeta) {
      renderSsotBar(state.lastMeta);
      renderVisualChartsAndScores(state.lastMeta, item, state.lastComps, state.lastBizSummary);
    } else {
      document.getElementById("aiDiagSsotBar").style.display = "none";
      document.getElementById("aiDiagVisualSection").style.display = "none";
    }

    var rptEl = document.getElementById("aiDiagReport");
    rptEl.innerHTML = renderMarkdownToHtml(state.rawMarkdown);
    rptEl.style.display = "block";

    var srcBox = document.getElementById("aiDiagSources");
    if (state.lastSources.length > 0) {
      var sHtml = state.lastSources
        .map(function (s, idx) {
          return (
            "<a class='ai-diag-source-chip' href='" +
            escapeHtml(s.uri) +
            "' target='_blank' rel='noopener noreferrer'>[" +
            (idx + 1) +
            "] " +
            escapeHtml(s.title) +
            "</a>"
          );
        })
        .join("");
      srcBox.innerHTML =
        "<div class='ai-diag-sources-title'>참고 기사 및 최신 웹 출처 (" +
        state.lastSources.length +
        "건)</div><div class='ai-diag-sources-list'>" +
        sHtml +
        "</div>";
      srcBox.classList.add("is-visible");
    } else {
      srcBox.innerHTML = "";
      srcBox.classList.remove("is-visible");
    }

    renderDisclaimerPage(item, state.lastPredUpdated);

    installFocusTrapBypass();
    toggleBaseModalFocusTrap(false);
    document.getElementById("aiDiagnosisModal").classList.add("is-open");
  };
})();
