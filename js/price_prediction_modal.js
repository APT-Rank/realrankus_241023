/**
 * 2026-12-02: 리얼랭커스 가격예측 상세 분석 모달 (Phase 3)
 * - 좌측: 선택 평형 3D 평면도 임베드 + 단지/평형 핵심 스펙
 * - 우측: 매매 / 전세 / 월세 시세 및 3대 시나리오(현재·낙관적·부정적) 예측 그래프 + 수치 근거 패널
 * - 보안: 프로덕션에서는 Firebase ID Token(Bearer)으로 Cloudflare Worker(Private R2) 호출
 * - 로컬 테스트: Worker URL 미설정/로컬호스트 환경에서는 로드된 aptData 기반 GLI 007 실시간 미리보기 자동 산출
 */

(function () {
  // 배포된 Cloudflare Worker URL (배포 후 이 값만 채우면 즉시 실서버 Private R2 연동)
  window.PREDICTION_API_BASE = window.PREDICTION_API_BASE || "";

  var predModalChart = null;
  var predValueChartInst = null;
  var predState = {
    payload: null,
    selectedAreaIdx: 0,
    activeTrade: "sales",      // "sales" | "jeonse" | "wolse"
    activeScenario: "current", // "current" | "optimistic" | "pessimistic"
    isPreviewMode: false
  };

  var cachedBizMap = null;
  var cachedMacroInfo = null;

  function getRootPrefix() {
    return window.location.pathname.indexOf("/en/") >= 0 ? "../" : "./";
  }

  async function ensureBizAndMacroLoaded() {
    var prefix = getRootPrefix();
    if (!cachedBizMap) {
      try {
        var bRes = await fetch(prefix + "biz/BIZ_Valuated_202610.json");
        if (bRes.ok) {
          var bRaw = await bRes.json();
          var bArr = Array.isArray(bRaw) ? bRaw : (bRaw && Array.isArray(bRaw.data) ? bRaw.data : []);
          var bMap = Object.create(null);
          var lastScore = function (val, def) {
            if (Array.isArray(val) && val.length) {
              var last = val[val.length - 1];
              return Number(Array.isArray(last) ? last[0] : val[0]) || def;
            }
            return Number(val) || def;
          };
          for (var i = 0; i < bArr.length; i++) {
            var r = bArr[i];
            if (!r) continue;
            var optSup = Number(r["적정공급물량"] || 0);
            var mv = Array.isArray(r["입주물량"]) ? r["입주물량"] : [];
            var up2y = mv.length >= 2 ? ((Number(mv[0] || 0) + Number(mv[1] || 0)) / 2) : 0;
            var supRatio = optSup > 0 ? up2y / optSup : 1.0;
            var unsold = Array.isArray(r["미분양현황"]) && r["미분양현황"].length ? String(r["미분양현황"][0]) : "위험 없음";
            var pir = 9.0;
            if (Array.isArray(r["PIRBP"]) && r["PIRBP"].length >= 2 && Array.isArray(r["PIRBP"][1]) && r["PIRBP"][1].length) {
              pir = Number(r["PIRBP"][1][r["PIRBP"][1].length - 1]) || 9.0;
            }
            var regs = Array.isArray(r["규제현황"]) ? r["규제현황"] : [];
            var regCnt = regs.filter(function (x) { return String(x).trim() === "적용"; }).length;
            var parsed = {
              sigungu: String(r["시군구"] || ""),
              link: String(r["Link"] || ""),
              total_score: Number(lastScore(r["총점"], 50).toFixed(1)),
              supply_score: Number(lastScore(r["공급량점수"], 50).toFixed(1)),
              jeonse_score: Number(lastScore(r["전세점수"], 50).toFixed(1)),
              trade_score: Number(lastScore(r["거래량점수"], 50).toFixed(1)),
              pop_score: Number(lastScore(r["인구점수"], 50).toFixed(1)),
              supply_ratio: Number(supRatio.toFixed(2)),
              unsold_label: unsold,
              pir: Number(pir.toFixed(2)),
              reg_count: regCnt
            };
            if (parsed.link) bMap[parsed.link] = parsed;
            if (parsed.sigungu) bMap[parsed.sigungu.replace(/\s+/g, "")] = parsed;
          }
          cachedBizMap = bMap;
        }
      } catch (e) {
        cachedBizMap = Object.create(null);
      }
    }

    if (!cachedMacroInfo) {
      cachedMacroInfo = { bok_interest: 3.0, bok_bond5y: 3.8, bok_m2_yoy_pct: 5.5 };
      try {
        var r2MonthlyUrl = "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev/moneyflow/market_monthly_info.json";
        var mRes = await fetch(r2MonthlyUrl);
        if (mRes.ok) {
          var mJson = await mRes.json();
          var toOrderedArr = function (colObj) {
            if (Array.isArray(colObj)) return colObj;
            if (colObj && typeof colObj === "object") {
              return Object.keys(colObj)
                .sort(function (a, b) { return Number(a) - Number(b); })
                .map(function (k) { return colObj[k]; });
            }
            return [];
          };
          var lastValidNum = function (arr) {
            for (var i = arr.length - 1; i >= 0; i--) {
              var n = Number(arr[i]);
              if (arr[i] !== null && arr[i] !== "" && isFinite(n)) return n;
            }
            return null;
          };
          var rateVal = lastValidNum(toOrderedArr(mJson["BOK_Standard_Interest"]));
          var bond5Val = lastValidNum(toOrderedArr(mJson["BOK_BondYield05"]));
          if (rateVal !== null) cachedMacroInfo.bok_interest = Number(rateVal.toFixed(2));
          if (bond5Val !== null) cachedMacroInfo.bok_bond5y = Number(bond5Val.toFixed(2));

          var m2Arr = toOrderedArr(mJson["BOK_M2"]).map(Number).filter(function (v) { return isFinite(v) && v > 0; });
          if (m2Arr.length >= 13) {
            var cM2 = m2Arr[m2Arr.length - 1];
            var pM2 = m2Arr[m2Arr.length - 13];
            cachedMacroInfo.bok_m2_yoy_pct = Number((((cM2 / pM2) - 1) * 100).toFixed(2));
          }
        }
      } catch (e) {}
    }
  }

  function findBizForComplex(targetItem) {
    var fallback = {
      total_score: 50, supply_score: 50, jeonse_score: 50, trade_score: 50, pop_score: 50,
      supply_ratio: 1.0, unsold_label: "위험 없음", pir: 9.0, reg_count: 0
    };
    if (!cachedBizMap) return fallback;
    if (typeof selectedRegion !== "undefined" && selectedRegion && cachedBizMap[selectedRegion]) {
      return cachedBizMap[selectedRegion];
    }
    var addr = String(targetItem["법정동주소"] || "");
    var tokens = addr.split(" ");
    if (tokens.length >= 2) {
      var key2 = (tokens[0] + tokens[1]).replace(/특별시|광역시|특별자치시|특별자치도/g, "시").replace(/\s+/g, "");
      if (cachedBizMap[key2]) return cachedBizMap[key2];
      var gungu = tokens[1];
      var keys = Object.keys(cachedBizMap);
      for (var i = 0; i < keys.length; i++) {
        if (keys[i].indexOf(gungu) !== -1) return cachedBizMap[keys[i]];
      }
    }
    return fallback;
  }

  function isLocalHostEnv() {
    var h = window.location.hostname;
    return h === "localhost" || h === "127.0.0.1" || h === "[::1]";
  }

  function getFloorplanBasePath() {
    return window.location.pathname.indexOf("/en/") >= 0 ? "../floorplan3d/index.html" : "./floorplan3d/index.html";
  }

  function ensureModalDom() {
    if (document.getElementById("pricePredictionModal")) return;
    var modalHtml = [
      "<div id='pricePredictionModal' class='predModalOverlay' role='dialog' aria-modal='true' aria-labelledby='predModalTitle'>",
      "  <div class='predModalDialog'>",
      "    <div class='predModalHeader'>",
      "      <div class='predModalHeaderLeft'>",
      "        <span class='predModalBadge'>AI GLI 예측</span>",
      "        <h5 id='predModalTitle' class='predModalTitle'>가격예측 분석</h5>",
      "        <span id='predModalModeTag' class='predModalModeTag' style='display:none;'></span>",
      "      </div>",
      "      <button type='button' class='predModalCloseBtn' id='predModalCloseBtn' aria-label='닫기'>",
      "        <i class='fa-solid fa-xmark'></i>",
      "      </button>",
      "    </div>",
      "    <div id='predModalBody' class='predModalBody'>",
      "      <div class='predModalLeft'>",
      "        <div class='pred3dCard'>",
      "          <div class='pred3dHeader'>",
      "            <span id='pred3dTypeLabel' class='pred3dTypeLabel'>평형 3D 평면도</span>",
      "            <button type='button' id='pred3dFullBtn' class='pred3dFullBtn' style='display:none;'>",
      "              <i class='fa-solid fa-up-right-from-square'></i> 크게 보기",
      "            </button>",
      "          </div>",
      "          <div id='pred3dViewport' class='pred3dViewport'></div>",
      "        </div>",
      "        <div id='predSpecGrid' class='predSpecGrid'></div>",
      "        <div id='predScoreChartCard' class='predScoreChartCard'>",
      "          <div class='predScoreChartWrap'><canvas id='predValueChart'></canvas></div>",
      "        </div>",
      "      </div>",
      "      <div class='predModalRight'>",
      "        <div class='predTradeTabRow'>",
      "          <div class='predTradeTabs' role='tablist'>",
      "            <button type='button' class='predTradeTab is-active' data-trade='sales'>매매</button>",
      "            <button type='button' class='predTradeTab' data-trade='jeonse'>전세</button>",
      "            <button type='button' class='predTradeTab' data-trade='wolse'>월세</button>",
      "          </div>",
      "          <div id='predAreaSelectorWrap' class='predAreaSelectorWrap'></div>",
      "        </div>",
      "        <div class='predChartCard'>",
      "          <div class='predChartMetaRow'>",
      "            <span id='predChartHeading' class='predChartHeading'>매매 시세 및 3대 시나리오 예측</span>",
      "            <span class='predChartLegend'>",
      "              <span class='lgDot is-opt'></span>낙관",
      "              <span class='lgDot is-cur'></span>기준",
      "              <span class='lgDot is-pes'></span>부정",
      "            </span>",
      "          </div>",
      "          <div class='predChartCanvasWrap'><canvas id='predScenarioChart'></canvas></div>",
      "        </div>",
      "        <div id='predScenarioCards' class='predScenarioCards'></div>",
      "        <div id='predEvidenceBox' class='predEvidenceBox'></div>",
      "      </div>",
      "    </div>",
      "  </div>",
      "</div>"
    ].join("\n");

    document.body.insertAdjacentHTML("beforeend", modalHtml);

    var overlay = document.getElementById("pricePredictionModal");
    var closeBtn = document.getElementById("predModalCloseBtn");
    closeBtn.addEventListener("click", closePricePredictionModal);
    overlay.addEventListener("click", function (ev) {
      if (ev.target === overlay) closePricePredictionModal();
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && overlay.classList.contains("is-open")) {
        closePricePredictionModal();
      }
    });

    var tabBtns = overlay.querySelectorAll(".predTradeTab");
    for (var i = 0; i < tabBtns.length; i++) {
      tabBtns[i].addEventListener("click", function () {
        var nextTrade = this.getAttribute("data-trade");
        if (!nextTrade || nextTrade === predState.activeTrade) return;
        predState.activeTrade = nextTrade;
        for (var j = 0; j < tabBtns.length; j++) {
          tabBtns[j].classList.toggle("is-active", tabBtns[j].getAttribute("data-trade") === nextTrade);
        }
        renderRightPanel();
      });
    }
  }

  function closePricePredictionModal() {
    var overlay = document.getElementById("pricePredictionModal");
    if (!overlay) return;
    overlay.classList.remove("is-open");
    // iframe 메모리 해제
    var vp = document.getElementById("pred3dViewport");
    if (vp) vp.innerHTML = "";
    if (predModalChart && typeof predModalChart.destroy === "function") {
      predModalChart.destroy();
      predModalChart = null;
    }
    if (predValueChartInst && typeof predValueChartInst.destroy === "function") {
      predValueChartInst.destroy();
      predValueChartInst = null;
    }
  }

  // 로컬 테스트/미리보기용: 현재 로드된 aptData에서 GLI 007 로직으로 실시간 예측 페이로드 산출
  function buildLocalPreviewPayload(complexCode, requestedAreaIdx) {
    if (typeof aptData === "undefined" || !aptData || !Array.isArray(aptData.data)) {
      return null;
    }
    var targetItem = null;
    for (var i = 0; i < aptData.data.length; i++) {
      var item = aptData.data[i];
      if (String(item["검색코드"] || "") === String(complexCode)) {
        targetItem = item;
        break;
      }
    }
    if (!targetItem) return null;

    var addr = String(targetItem["법정동주소"] || "");
    var addrParts = addr.split(" ");
    var dong = "미분류";
    for (var a = 0; a < addrParts.length; a++) {
      if (/[동읍면가]$/.test(addrParts[a])) {
        dong = addrParts[a];
        break;
      }
    }

    // 동 내 단지 수집 (간이 다중/단순 회귀로 실제 GLI 007 지표 근사)
    var dongPoints = [];
    for (var d = 0; d < aptData.data.length; d++) {
      var row = aptData.data[d];
      var rAddr = String(row["법정동주소"] || "");
      if (dong !== "미분류" && rAddr.indexOf(dong) === -1) continue;
      var g = Number(row["가치 총점"] || 0);
      var pp = Number(row["평단가"] || 0);
      var age = Number(row["준공년차"] || 0);
      var hh = Number(String(row["세대수"] || "0").replace(/[^0-9.]/g, "")) || 0;
      if (g > 0 && pp > 0) {
        dongPoints.push({ gli: g, pp: pp, age: age, hh: hh });
      }
    }
    if (dongPoints.length < 2) {
      dongPoints.push({
        gli: Number(targetItem["가치 총점"] || 60),
        pp: Number(targetItem["평단가"] || 3000),
        age: Number(targetItem["준공년차"] || 10),
        hh: Number(String(targetItem["세대수"] || "500").replace(/[^0-9.]/g, "")) || 500
      });
    }

    var n = dongPoints.length;
    var meanG = 0, meanP = 0, meanAge = 0, meanHh = 0;
    for (var k = 0; k < n; k++) {
      meanG += dongPoints[k].gli;
      meanP += dongPoints[k].pp;
      meanAge += dongPoints[k].age;
      meanHh += dongPoints[k].hh;
    }
    meanG /= n; meanP /= n; meanAge /= n; meanHh /= n;

    var cov = 0, varG = 0, varP = 0;
    for (var m = 0; m < n; m++) {
      var dg = dongPoints[m].gli - meanG;
      var dp = dongPoints[m].pp - meanP;
      cov += dg * dp;
      varG += dg * dg;
      varP += dp * dp;
    }
    var slope = varG > 0 ? cov / varG : 25;
    var intercept = meanP - slope * meanG;
    var rSimple = (varG > 0 && varP > 0) ? cov / Math.sqrt(varG * varP) : 0.65;

    // 3변수 다중회귀 (1, GLI, 준공년차, 세대수 -> 평단가) : 007.py와 동일
    var multiBeta = null;
    if (n >= 4) {
      var XtX = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
      var Xty = [0, 0, 0, 0];
      for (var pIdx = 0; pIdx < n; pIdx++) {
        var rowX = [1, dongPoints[pIdx].gli, dongPoints[pIdx].age, dongPoints[pIdx].hh];
        var rowY = dongPoints[pIdx].pp;
        for (var r1 = 0; r1 < 4; r1++) {
          Xty[r1] += rowX[r1] * rowY;
          for (var c1 = 0; c1 < 4; c1++) XtX[r1][c1] += rowX[r1] * rowX[c1];
        }
      }
      // 미세 릿지(1e-6)로 특이행렬 방지 후 가우스 소거법
      for (var dIdx = 1; dIdx < 4; dIdx++) XtX[dIdx][dIdx] += 1e-6;
      var aug = [];
      for (var a1 = 0; a1 < 4; a1++) aug.push([XtX[a1][0], XtX[a1][1], XtX[a1][2], XtX[a1][3], Xty[a1]]);
      var singular = false;
      for (var piv = 0; piv < 4; piv++) {
        var maxRow = piv;
        for (var sr = piv + 1; sr < 4; sr++) {
          if (Math.abs(aug[sr][piv]) > Math.abs(aug[maxRow][piv])) maxRow = sr;
        }
        if (Math.abs(aug[maxRow][piv]) < 1e-10) { singular = true; break; }
        var tmpRow = aug[piv]; aug[piv] = aug[maxRow]; aug[maxRow] = tmpRow;
        var diag = aug[piv][piv];
        for (var sc2 = piv; sc2 < 5; sc2++) aug[piv][sc2] /= diag;
        for (var er = 0; er < 4; er++) {
          if (er === piv) continue;
          var f = aug[er][piv];
          for (var ec = piv; ec < 5; ec++) aug[er][ec] -= f * aug[piv][ec];
        }
      }
      if (!singular) multiBeta = [aug[0][4], aug[1][4], aug[2][4], aug[3][4]];
    }

    var residuals = [];
    var ssRes = 0;
    var apeSum = 0;
    for (var r = 0; r < n; r++) {
      var predP = multiBeta
        ? (multiBeta[0] + multiBeta[1] * dongPoints[r].gli + multiBeta[2] * dongPoints[r].age + multiBeta[3] * dongPoints[r].hh)
        : (intercept + slope * dongPoints[r].gli);
      var resVal = dongPoints[r].pp - predP;
      residuals.push(resVal);
      ssRes += resVal * resVal;
      if (dongPoints[r].pp > 0) apeSum += Math.abs(resVal) / dongPoints[r].pp;
    }
    var r2Raw = varP > 0 ? Math.max(0, 1 - (ssRes / varP)) : (rSimple * rSimple);
    var rSqPct = Math.max(15, Math.min(96, Number((r2Raw * 100).toFixed(1))));
    var mapePct = Number(Math.max(2.0, Math.min(35.0, (apeSum / Math.max(1, n)) * 100)).toFixed(1));
    var priceFitPct = Number(Math.max(65.0, Math.min(98.0, 100 - mapePct)).toFixed(1));

    residuals.sort(function (x, y) { return x - y; });
    var stdErr = Math.max(120, Math.round(Math.sqrt(ssRes / Math.max(1, residuals.length))));
    var p95 = residuals.length ? residuals[Math.min(residuals.length - 1, Math.floor(residuals.length * 0.95))] : stdErr * 1.3;
    var p05 = residuals.length ? residuals[Math.max(0, Math.floor(residuals.length * 0.05))] : -stdErr * 1.3;

    var biz = findBizForComplex(targetItem);
    var macro = cachedMacroInfo || { bok_interest: 3.0, bok_bond5y: 3.8, bok_m2_yoy_pct: 5.5 };
    var bokRate = Number(macro.bok_interest || 3.0);
    var m2Yoy = Number(macro.bok_m2_yoy_pct || 5.5);
    var macroBaseAdj = Math.max(-0.04, Math.min(0.04, ((m2Yoy - 5.5) * 0.006) - ((bokRate - 3.0) * 0.015)));
    var bizFundAdj = Math.max(-0.04, Math.min(0.04, ((biz.supply_score - 50) * 0.0004) + ((biz.jeonse_score - 50) * 0.0004)));

    var regionScore = biz.total_score || 50.0;
    var shift = Math.round((p95 + stdErr * 0.5) * ((regionScore - 50) / 50));

    var areaList = String(targetItem["area_info"] || "").split(",");
    var salesHistAll = targetItem["sales_history_price"] || [];
    if (salesHistAll.length > 0 && !Array.isArray(salesHistAll[0])) {
      salesHistAll = [salesHistAll];
    }
    var dates = Array.isArray(targetItem["매매실거래날짜목록"]) ? targetItem["매매실거래날짜목록"] : [];
    var rentRatioArr = String(targetItem["rent_ratio"] || "").split(",");
    var roomArr = String(targetItem["room"] || "").split(",");
    var bathArr = String(targetItem["bath"] || "").split(",");
    var maintArr = String(targetItem["maintenance"] || "").split(",");

    var gliVal = Number(targetItem["가치 총점"] || 0);
    var conAge = Number(targetItem["준공년차"] || 0);
    var hhCount = Number(String(targetItem["세대수"] || "0").replace(/[^0-9.]/g, "")) || 0;
    var ageSizeCorr = Math.round((meanAge - conAge) * 18 + (hhCount - meanHh) * 0.08);
    var parkingPerHh = targetItem["세대당주차수"] || targetItem["주차"] || "";
    var heatingType = targetItem["난방"] || targetItem["난방방식"] || "";
    var entranceType = targetItem["현관구조"] || targetItem["현관타입"] || "";
    var nearStation = targetItem["가까운역이름"] || "";
    var nearStationDist = targetItem["가까운역거리"] || "";
    var exclusiveRate = targetItem["전용률"] || "";

    var types = [];
    for (var idx = 0; idx < areaList.length; idx++) {
      var aText = areaList[idx].trim();
      var pyMatch = aText.match(/(\d+(?:\.\d+)?)\s*평/);
      var pyNum = pyMatch ? parseFloat(pyMatch[1]) : 32;
      var m2Match = aText.match(/\(([^)]+)\)/);
      var exclMatch = m2Match ? m2Match[1].match(/(\d+(?:\.\d+)?)/) : null;
      var exclM2 = exclMatch ? parseFloat(exclMatch[1]) : Number((pyNum * 3.3058 * 0.75).toFixed(1));

      var series = Array.isArray(salesHistAll[idx]) ? salesHistAll[idx] : [];
      var latestTotal = 0;
      for (var z = series.length - 1; z >= 0; z--) {
        if (Number(series[z]) > 0) { latestTotal = Number(series[z]); break; }
      }
      if (latestTotal <= 0) continue;

      var curUnit = Math.round(latestTotal / pyNum);
      var curEok = Number((latestTotal / 10000).toFixed(2));
      var baseUnit = Math.round(intercept + slope * gliVal + ageSizeCorr * 0.35 + shift * 0.25);
      // 3단계 결합 [기준 시나리오]: GLI 적정단가 + BIZ 지역수급 * 현재 거시(금리/M2) 계수
      var estUnitRaw = curUnit * 0.45 + Math.max(curUnit * 0.75, Math.min(curUnit * 1.35, baseUnit)) * 0.55;
      var estUnit = Math.round(estUnitRaw * (1 + macroBaseAdj + bizFundAdj));

      // [낙관적 시나리오]: BIZ(공급 희소성 35%, 전세 20%, 거래/인구 15%) + GLI 탄력성 30% + 금리인하(-0.5%p)/M2확장
      var gliRelScore = Math.max(10, Math.min(100, 50 + (gliVal - meanG) * 2.5));
      var supplyScarcity = Math.max(0, Math.min(100, biz.supply_score * 0.7 + Math.max(0, (1.5 - biz.supply_ratio) * 60) * 0.3));
      var tradePop = (biz.trade_score + biz.pop_score) / 2;
      var upsideIndex = Number((supplyScarcity * 0.35 + gliRelScore * 0.30 + biz.jeonse_score * 0.20 + tradePop * 0.15).toFixed(1));
      var optBoostPct = 0.04 + (upsideIndex / 100) * 0.14;
      var optUnit = Math.round(estUnit * (1 + optBoostPct));

      // [부정적 시나리오]: BIZ(PIR 부담 30%, 미분양/입주과잉 30%, 규제/거래위축 20%) + 금리인상/M2둔화 20% - (GLI+전세 방어력 최대 40%)
      var pirRisk = Math.max(0, Math.min(100, (biz.pir - 6.0) * 14));
      var unsoldBase = (biz.unsold_label.indexOf("위험") >= 0 && biz.unsold_label.indexOf("없음") === -1) ? 75 : 20;
      var supplyOverRisk = Math.max(0, Math.min(100, unsoldBase * 0.55 + Math.max(0, (biz.supply_ratio - 0.8) * 60) * 0.45));
      var regTradeRisk = Math.max(0, Math.min(100, biz.reg_count * 18 + (100 - biz.trade_score) * 0.4));
      var macroStress = Math.max(20, Math.min(90, 45 + (bokRate - 2.5) * 15 + Math.max(0, 6.0 - m2Yoy) * 5));
      var rawDownsideRisk = pirRisk * 0.30 + supplyOverRisk * 0.30 + regTradeRisk * 0.20 + macroStress * 0.20;
      var defenseRatio = Math.max(0.08, Math.min(0.40, ((gliRelScore * 0.55 + biz.jeonse_score * 0.45) / 100) * 0.40));
      var downsideIndex = Number((rawDownsideRisk * (1 - defenseRatio)).toFixed(1));
      var defensePct = Number((defenseRatio * 100).toFixed(1));
      var pesDropPct = 0.04 + (downsideIndex / 100) * 0.12;
      var pesUnit = Math.round(Math.max(curUnit * 0.60, estUnit * (1 - pesDropPct)));

      var estEok = Number(((estUnit * pyNum) / 10000).toFixed(2));
      var optEok = Number(((optUnit * pyNum) / 10000).toFixed(2));
      var pesEok = Number(((pesUnit * pyNum) / 10000).toFixed(2));

      var jrParsed = parseFloat(rentRatioArr[idx]);
      var jrBase = (isFinite(jrParsed) && jrParsed >= 15 && jrParsed <= 100) ? jrParsed / 100 : 0.55;
      var jCur = Number((estEok * jrBase).toFixed(2));
      var jOpt = Number((optEok * Math.min(0.9, jrBase + 0.02)).toFixed(2));
      var jPes = Number((pesEok * Math.max(0.3, jrBase - 0.02)).toFixed(2));

      var stdDep = Math.round(((jCur * 10000) * 0.2) / 1000) * 1000;
      var wCur = Math.round(Math.max(0, jCur * 10000 - stdDep) * 0.05 / 12);
      var wOpt = Math.round(Math.max(0, jOpt * 10000 - stdDep) * 0.055 / 12);
      var wPes = Math.round(Math.max(0, jPes * 10000 - stdDep) * 0.045 / 12);

      // 전월세 시계열이 로컬 JSON에 없을 때는 매매 시계열 × 전세가율/전환율로 프리뷰 곡선 생성
      var jeonseHist = {};
      var wolseHist = {};
      for (var h = Math.max(0, dates.length - 36); h < dates.length; h++) {
        var sp = Number(series[h] || 0);
        if (sp > 0 && dates[h]) {
          var ym = String(dates[h]).slice(0, 4) + "-" + String(dates[h]).slice(4, 6);
          var jp = Math.round(sp * jrBase);
          jeonseHist[ym] = jp;
          wolseHist[ym] = [stdDep, Math.round(Math.max(0, jp - stdDep) * 0.05 / 12)];
        }
      }

      var pct = function (t, b) { return b > 0 ? Number((((t / b) - 1) * 100).toFixed(1)) : 0; };
      var divPct = Math.max(5, Math.min(95, Number((50 + ((estUnit - curUnit) / Math.max(1, stdErr)) * 28).toFixed(1))));
      var dynGrowthOpt = 0.035 + (upsideIndex / 100) * 0.055;
      var targetDateStr = function (targetU, gRate) {
        if (targetU <= curUnit) return "도달완료";
        var yrs = Math.log(targetU / curUnit) / Math.log(1 + (gRate || 0.05));
        var mos = Math.max(1, Math.min(60, Math.round(yrs * 12)));
        var dt = new Date(2026, 11 + mos, 1);
        return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0");
      };
      var estDate = targetDateStr(estUnit, 0.05);
      var optDate = targetDateStr(optUnit, dynGrowthOpt);
      var pesDate = targetDateStr(pesUnit, 0.05);

      types.push({
        area_idx: idx,
        pyung_type: aText,
        pyung: pyNum,
        excl_m2: exclM2,
        spec: {
          rooms: (roomArr[idx] || "").trim(),
          baths: (bathArr[idx] || "").trim(),
          maintenance: (maintArr[idx] || "").trim()
        },
        history: {
          sales: series,
          jeonse: jeonseHist,
          wolse: wolseHist
        },
        scenarios: {
          sales: {
            latest_eok: curEok,
            latest_unit_man: curUnit,
            current: { total_eok: estEok, unit_man: estUnit, change_pct: pct(estEok, curEok), target_date: estDate },
            optimistic: { total_eok: optEok, unit_man: optUnit, change_pct: pct(optEok, curEok), target_date: optDate },
            pessimistic: { total_eok: pesEok, unit_man: pesUnit, change_pct: pct(pesEok, curEok), target_date: pesDate }
          },
          jeonse: {
            ratio_used_pct: Number((jrBase * 100).toFixed(1)),
            current: { total_eok: jCur },
            optimistic: { total_eok: jOpt },
            pessimistic: { total_eok: jPes }
          },
          wolse: {
            std_deposit_man: stdDep,
            conversion_rate_pct: 5.0,
            current: { deposit_man: stdDep, monthly_man: wCur },
            optimistic: { deposit_man: stdDep, monthly_man: wOpt },
            pessimistic: { deposit_man: stdDep, monthly_man: wPes }
          }
        },
        evidence: {
          metrics: {
            gli_score: Number(gliVal.toFixed(1)),
            price_per_gli_point: Math.abs(Number(slope.toFixed(1))),
            age_size_correction_man: ageSizeCorr,
            dong_avg_age: Number(meanAge.toFixed(1)),
            dong_avg_households: Math.round(meanHh),
            region_total_score: regionScore,
            region_supply_shift_man: shift,
            r_simple: Number(rSimple.toFixed(3)),
            r_squared_pct: rSqPct,
            mape_pct: mapePct,
            price_fit_pct: priceFitPct,
            std_err_man: stdErr,
            divergence_pct: divPct,
            p95_residual_man: Math.round(p95),
            p05_residual_man: Math.round(p05),
            growth_rate_pct: 5.0,
            bok_interest_pct: bokRate,
            bok_m2_yoy_pct: m2Yoy,
            biz_supply_score: biz.supply_score,
            biz_jeonse_score: biz.jeonse_score,
            biz_trade_score: biz.trade_score,
            biz_pir: biz.pir,
            biz_unsold_label: biz.unsold_label,
            upside_index: upsideIndex,
            downside_index: downsideIndex,
            defense_pct: defensePct
          },
          rationale: {
            current: "현재 기준금리(" + bokRate + "%)와 시중 통화량(M2 전년비 " + (m2Yoy >= 0 ? "+" : "") + m2Yoy + "%) 흐름이 유지된다고 볼 때, 이 단지의 입지/생활 점수(" + gliVal.toFixed(1) + "점), 연식과 규모 보정(" + (ageSizeCorr >= 0 ? "+" : "") + ageSizeCorr.toLocaleString() + "만원/평), 지역 BIZ 공급(" + biz.supply_score + "점)과 전세 수요(" + biz.jeonse_score + "점)를 종합한 적정 가격입니다.",
            optimistic: "기준금리가 지금보다 0.5%p 낮아지고 시중 자금(M2)이 늘어나는 국면에서, 지역 공급 희소성(공급점수 " + biz.supply_score + "점), 전세 밀어올림(전세점수 " + biz.jeonse_score + "점), 단지 입지 탄력성이 맞물린 상승 시나리오입니다 (상승 동력 " + upsideIndex + "점, 예상 도달 " + optDate + ").",
            pessimistic: "금리가 0.5%p 더 오르거나 자금이 줄어들어 소득 대비 집값 부담(PIR " + biz.pir + "배)과 거래 위축이 겹칠 때를 대비한 보수적 가격입니다. 다만 이 단지의 입지 점수와 전세 수요가 하락 폭의 약 " + defensePct + "%를 방어하는 것으로 계산되었습니다."
          }
        }
      });
    }

    if (!types.length) return null;
    return {
      version: "local_preview_v1",
      complex_code: String(complexCode),
      complex_name: String(targetItem["아파트명"] || ""),
      dong: dong,
      complex_info: {
        gli_score: Number(gliVal.toFixed(1)),
        construction_age: conAge,
        household_count: hhCount,
        region_total_score: regionScore,
        parking_per_hh: parkingPerHh,
        heating: heatingType,
        entrance: entranceType,
        near_station: nearStation,
        near_station_dist: nearStationDist,
        exclusive_rate: exclusiveRate,
        living_score: Number(targetItem["주거총점"] || 0),
        transport_score: Number(targetItem["교통총점"] || 0),
        infra_score: Number(targetItem["인프라총점"] || 0),
        edu_score: Number(targetItem["학군총점"] || 0)
      },
      dates: dates,
      types: types
    };
  }

  function getActiveTypeObj() {
    if (!predState.payload || !predState.payload.types || !predState.payload.types.length) return null;
    for (var i = 0; i < predState.payload.types.length; i++) {
      if (predState.payload.types[i].area_idx === predState.selectedAreaIdx) {
        return predState.payload.types[i];
      }
    }
    return predState.payload.types[0];
  }

  function renderLeftPanel() {
    var payload = predState.payload;
    var typeObj = getActiveTypeObj();
    if (!payload || !typeObj) return;

    var labelEl = document.getElementById("pred3dTypeLabel");
    var fullBtn = document.getElementById("pred3dFullBtn");
    var viewport = document.getElementById("pred3dViewport");
    var specGrid = document.getElementById("predSpecGrid");

    labelEl.textContent = typeObj.pyung_type + " (3D 평면도)";
    fullBtn.style.display = "none";
    viewport.innerHTML = "<div class='pred3dPlaceholder'><div class='spinner-border spinner-border-sm text-secondary'></div><span>3D 평면도 확인 중...</span></div>";

    var cpxCode = String(payload.complex_code || "");
    if (typeof loadFloorplan3dCatalog === "function" && cpxCode) {
      loadFloorplan3dCatalog().then(function (map) {
        var cpx = map && map[cpxCode] ? map[cpxCode] : null;
        if (cpx && Array.isArray(cpx.types) && cpx.types.length > 0) {
          var matchedTid = typeof matchFloorplanTypeForArea === "function"
            ? matchFloorplanTypeForArea(cpx.types, typeObj.pyung_type)
            : cpx.types[0].id;
          var iframeUrl = getFloorplanBasePath() + "?code=" + encodeURIComponent(cpxCode) + "&type=" + encodeURIComponent(matchedTid) + "&embed=1";
          viewport.innerHTML = "<iframe class='pred3dIframe' src='" + iframeUrl + "' loading='lazy' title='3D 평면도'></iframe>";
          fullBtn.style.display = "inline-flex";
          fullBtn.onclick = function () {
            if (typeof openFloorplan3d === "function") openFloorplan3d(cpxCode, matchedTid);
          };
        } else {
          viewport.innerHTML = "<div class='pred3dPlaceholder is-empty'><i class='fa-solid fa-cube'></i><strong>3D 평면도 준비 중</strong><span>" + typeObj.pyung_type + " (전용 " + typeObj.excl_m2 + "㎡)</span></div>";
        }
      });
    } else {
      viewport.innerHTML = "<div class='pred3dPlaceholder is-empty'><i class='fa-solid fa-cube'></i><strong>3D 평면도 준비 중</strong><span>" + typeObj.pyung_type + "</span></div>";
    }

    var info = payload.complex_info || {};
    var sp = typeObj.spec || {};
    var maintStr = sp.maintenance && !isNaN(Number(sp.maintenance)) && Number(sp.maintenance) > 0
      ? Number(sp.maintenance).toLocaleString() + "원"
      : "—";
    var roomBathStr = (sp.rooms || sp.baths) ? (sp.rooms || "-") + " / " + (sp.baths || "-") : "—";
    var supplyM2Est = typeObj.pyung ? (typeObj.pyung * 3.3058).toFixed(1) + "㎡" : "-";
    var exclRateStr = info.exclusive_rate && !isNaN(parseFloat(info.exclusive_rate))
      ? parseFloat(info.exclusive_rate).toFixed(1) + "%"
      : (typeObj.pyung && typeObj.excl_m2 ? ((typeObj.excl_m2 / (typeObj.pyung * 3.3058)) * 100).toFixed(1) + "%" : "-");
    var parkingStr = info.parking_per_hh && String(info.parking_per_hh).trim() !== ""
      ? (isNaN(Number(info.parking_per_hh)) ? String(info.parking_per_hh) : Number(info.parking_per_hh).toFixed(2) + "대")
      : "—";
    var heatEntParts = [];
    if (info.heating && String(info.heating).trim() !== "" && String(info.heating) !== "nan") heatEntParts.push(String(info.heating).trim());
    if (info.entrance && String(info.entrance).trim() !== "" && String(info.entrance) !== "nan") heatEntParts.push(String(info.entrance).trim());
    var heatEntStr = heatEntParts.length ? heatEntParts.join(" / ") : "—";
    var stationStr = info.near_station && String(info.near_station).trim() !== "" && String(info.near_station) !== "nan"
      ? String(info.near_station).trim() + (info.near_station_dist ? ", " + String(info.near_station_dist).trim() : "")
      : "—";

    specGrid.innerHTML = [
      "<div class='predSpecItem'><span>전용면적</span><strong>" + typeObj.excl_m2 + "㎡</strong></div>",
      "<div class='predSpecItem'><span>공급면적 / 전용률</span><strong>" + supplyM2Est + " / " + exclRateStr + "</strong></div>",
      "<div class='predSpecItem'><span>방/욕실</span><strong>" + roomBathStr + "</strong></div>",
      "<div class='predSpecItem'><span>평균 관리비</span><strong>" + maintStr + "</strong></div>",
      "<div class='predSpecItem'><span>준공년차</span><strong>" + (info.construction_age || "-") + "년차</strong></div>",
      "<div class='predSpecItem'><span>난방/현관구조</span><strong>" + heatEntStr + "</strong></div>"
    ].join("");

    renderLeftScoreChart(payload);
  }

  function renderLeftScoreChart(payload) {
    var card = document.getElementById("predScoreChartCard");
    var canvas = document.getElementById("predValueChart");
    if (!card || !canvas || typeof Chart === "undefined") return;

    if (predValueChartInst && typeof predValueChartInst.destroy === "function") {
      predValueChartInst.destroy();
      predValueChartInst = null;
    }

    var info = (payload && payload.complex_info) || {};
    var living = Number(info.living_score || 0);
    var transport = Number(info.transport_score || 0);
    var infra = Number(info.infra_score || 0);
    var edu = Number(info.edu_score || 0);

    // 서버 JSON에 세부 점수가 아직 없으면 현재 페이지의 aptData에서 검색코드로 보강
    if ((living <= 0 && infra <= 0 && edu <= 0) && typeof aptData !== "undefined" && aptData && Array.isArray(aptData.data)) {
      var codeStr = String((payload && payload.complex_code) || "");
      for (var i = 0; i < aptData.data.length; i++) {
        if (String(aptData.data[i]["검색코드"] || "") === codeStr) {
          living = Number(aptData.data[i]["주거총점"] || 0);
          transport = Number(aptData.data[i]["교통총점"] || 0);
          infra = Number(aptData.data[i]["인프라총점"] || 0);
          edu = Number(aptData.data[i]["학군총점"] || 0);
          break;
        }
      }
    }

    if (living <= 0 && transport <= 0 && infra <= 0 && edu <= 0) {
      card.style.display = "none";
      return;
    }
    card.style.display = "block";

    var labels = ["주거", "교통", "인프라", "교육"];
    var values = [living, transport, infra, edu];
    if (!isFinite(transport) || transport <= 0) {
      labels = ["주거", "인프라", "교육"];
      values = [living, infra, edu];
    }

    var pluginsArr = (typeof scoreBarStylePlugin !== "undefined") ? [scoreBarStylePlugin] : [];
    var barAnims = (typeof HORIZONTAL_BAR_ANIMATIONS !== "undefined") ? HORIZONTAL_BAR_ANIMATIONS : {
      x: {
        type: "number",
        duration: 450,
        easing: "easeOutQuart",
        from: function (ctx) {
          return ctx.chart && ctx.chart.scales && ctx.chart.scales.x
            ? ctx.chart.scales.x.getPixelForValue(0)
            : 0;
        }
      },
      y: false,
      height: false,
      base: false
    };

    predValueChartInst = new Chart(canvas.getContext("2d"), {
      type: "bar",
      plugins: pluginsArr,
      data: {
        labels: labels,
        datasets: [{
          data: values,
          backgroundColor: "#111111",
          borderRadius: 999,
          borderSkipped: false,
          barThickness: 4.5
        }]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 14, left: 2, right: 2, bottom: 0 } },
        plugins: {
          legend: { display: false },
          datalabels: { display: false },
          tooltip: { enabled: false }
        },
        animations: barAnims,
        scales: {
          x: {
            type: "linear",
            position: "bottom",
            min: 0,
            max: 100,
            ticks: {
              stepSize: 20,
              color: "#8993a2",
              padding: 4,
              font: { size: 10 }
            },
            grid: { display: false, drawBorder: false, drawTicks: false }
          },
          y: {
            display: false,
            grid: { display: false },
            ticks: { display: false }
          }
        }
      }
    });
  }

  function renderAreaSelector() {
    var wrap = document.getElementById("predAreaSelectorWrap");
    if (!wrap || !predState.payload || !predState.payload.types) return;
    var types = predState.payload.types;
    var activeType = getActiveTypeObj();
    var opts = types.map(function (t) {
      var sel = activeType && t.area_idx === activeType.area_idx ? " selected" : "";
      return "<option value='" + t.area_idx + "'" + sel + ">" + t.pyung_type + "</option>";
    }).join("");
    wrap.innerHTML = "<select id='predAreaSelect' class='predAreaSelect'>" + opts + "</select>";
    document.getElementById("predAreaSelect").addEventListener("change", function () {
      predState.selectedAreaIdx = Number(this.value);
      renderLeftPanel();
      renderRightPanel();
    });
  }

  function renderPredictionChart(typeObj) {
    var canvas = document.getElementById("predScenarioChart");
    if (!canvas || typeof Chart === "undefined") return;
    if (predModalChart && typeof predModalChart.destroy === "function") {
      predModalChart.destroy();
      predModalChart = null;
    }

    var trade = predState.activeTrade;
    var hist = typeObj.history || {};
    var sc = typeObj.scenarios || {};
    var dates = predState.payload.dates || [];

    var histLabels = [];
    var histValues = [];

    if (trade === "sales") {
      var sArr = Array.isArray(hist.sales) ? hist.sales : [];
      var sliceStart = Math.max(0, sArr.length - 36);
      for (var i = sliceStart; i < sArr.length; i++) {
        var dStr = String(dates[i] || "");
        histLabels.push(dStr.length >= 6 ? "'" + dStr.slice(2, 4) + "." + dStr.slice(4, 6) : "");
        var v = Number(sArr[i] || 0);
        histValues.push(v > 0 ? Number((v / 10000).toFixed(2)) : null);
      }
    } else if (trade === "jeonse") {
      var jMap = hist.jeonse || {};
      var jKeys = Object.keys(jMap).sort().slice(-36);
      for (var j = 0; j < jKeys.length; j++) {
        histLabels.push("'" + jKeys[j].slice(2, 4) + "." + jKeys[j].slice(5, 7));
        histValues.push(Number((Number(jMap[jKeys[j]]) / 10000).toFixed(2)));
      }
    } else {
      var wMap = hist.wolse || {};
      var wKeys = Object.keys(wMap).sort().slice(-36);
      for (var w = 0; w < wKeys.length; w++) {
        histLabels.push("'" + wKeys[w].slice(2, 4) + "." + wKeys[w].slice(5, 7));
        var pair = wMap[wKeys[w]];
        histValues.push(Array.isArray(pair) ? Number(pair[1]) : Number(pair));
      }
    }

    var lastActual = null;
    for (var la = histValues.length - 1; la >= 0; la--) {
      if (histValues[la] !== null && isFinite(histValues[la])) {
        lastActual = histValues[la];
        break;
      }
    }

    var unitSuffix = trade === "wolse" ? "만" : "억";
    var curTarget, optTarget, pesTarget;
    if (trade === "sales") {
      curTarget = sc.sales.current.total_eok;
      optTarget = sc.sales.optimistic.total_eok;
      pesTarget = sc.sales.pessimistic.total_eok;
    } else if (trade === "jeonse") {
      curTarget = sc.jeonse.current.total_eok;
      optTarget = sc.jeonse.optimistic.total_eok;
      pesTarget = sc.jeonse.pessimistic.total_eok;
    } else {
      curTarget = sc.wolse.current.monthly_man;
      optTarget = sc.wolse.optimistic.monthly_man;
      pesTarget = sc.wolse.pessimistic.monthly_man;
    }
    if (lastActual === null) lastActual = curTarget;

    var fmtShortDate = function (raw) {
      if (!raw || raw === "-") return "";
      if (raw === "도달완료") return "도달";
      var dm = String(raw).match(/^(\d{4})-(\d{2})$/);
      if (dm) return "'" + dm[1].slice(2) + "." + dm[2];
      return String(raw);
    };

    var curDateRaw = sc.sales && sc.sales.current ? sc.sales.current.target_date : "-";
    var optDateRaw = sc.sales && sc.sales.optimistic ? sc.sales.optimistic.target_date : "-";
    var pesDateRaw = sc.sales && sc.sales.pessimistic ? sc.sales.pessimistic.target_date : "-";
    var branchDates = [null, fmtShortDate(optDateRaw), fmtShortDate(curDateRaw), fmtShortDate(pesDateRaw)];

    // 기준 연월 파악 (실거래 마지막 날짜 기준, 없으면 2026-12)
    var baseYear = 2026;
    var baseMonth = 12;
    if (dates.length > 0) {
      var lastDStr = String(dates[dates.length - 1] || "");
      if (lastDStr.length >= 6) {
        var py = parseInt(lastDStr.slice(0, 4), 10);
        var pm = parseInt(lastDStr.slice(4, 6), 10);
        if (isFinite(py) && isFinite(pm) && py >= 2020 && pm >= 1 && pm <= 12) {
          baseYear = py;
          baseMonth = pm;
        }
      }
    }

    var addMonthsShort = function (m) {
      var d = new Date(baseYear, (baseMonth - 1) + m, 1);
      return "'" + String(d.getFullYear()).slice(2) + "." + String(d.getMonth() + 1).padStart(2, "0");
    };

    var parseTargetMonths = function (raw, fallbackMonths) {
      if (!raw || raw === "-") return fallbackMonths;
      if (raw === "도달완료") return 6;
      var dm = String(raw).match(/^(\d{4})-(\d{2})$/);
      if (dm) {
        var diff = (parseInt(dm[1], 10) - baseYear) * 12 + (parseInt(dm[2], 10) - baseMonth);
        return Math.max(2, Math.min(60, diff));
      }
      return fallbackMonths;
    };

    var optMonths = parseTargetMonths(optDateRaw, 18);
    var curMonths = parseTargetMonths(curDateRaw, 12);
    var pesMonths = parseTargetMonths(pesDateRaw, 12);
    var maxMonths = Math.max(optMonths, curMonths, pesMonths, 12);
    var stepMonths = maxMonths <= 24 ? 1 : (maxMonths <= 48 ? 2 : 3);
    var forecastCount = Math.max(6, Math.ceil(maxMonths / stepMonths));

    var optSteps = Math.max(2, Math.min(forecastCount, Math.round(optMonths / stepMonths)));
    var curSteps = Math.max(2, Math.min(forecastCount, Math.round(curMonths / stepMonths)));
    var pesSteps = Math.max(2, Math.min(forecastCount, Math.round(pesMonths / stepMonths)));

    var forecastSteps = [];
    for (var fm = 1; fm <= forecastCount; fm++) {
      forecastSteps.push(addMonthsShort(fm * stepMonths));
    }
    var fullLabels = histLabels.concat(forecastSteps);
    var padNulls = function (len) { return Array.apply(null, Array(len)).map(function () { return null; }); };

    // 과거 월별 변동성 산출 (실제 단지 변동 폭 반영)
    var relMoves = [];
    for (var mv = 1; mv < histValues.length; mv++) {
      if (histValues[mv] > 0 && histValues[mv - 1] > 0) {
        relMoves.push(Math.abs((histValues[mv] - histValues[mv - 1]) / histValues[mv - 1]));
      }
    }
    var avgRelVol = relMoves.length
      ? relMoves.reduce(function (a, b) { return a + b; }, 0) / relMoves.length
      : 0.012;
    var waveAmp = Math.max(0.008, Math.min(0.026, avgRelVol * 1.15));

    var actualSeries = histValues.concat(padNulls(forecastCount));
    var baseAnchorIdx = Math.max(0, histValues.length - 1);
    var branchEndIndices = [
      baseAnchorIdx,
      baseAnchorIdx + optSteps,
      baseAnchorIdx + curSteps,
      baseAnchorIdx + pesSteps
    ];

    var makeFluctuatingBranch = function (targetVal, branchSteps, phaseShift, cycleBias) {
      var prefix = padNulls(baseAnchorIdx);
      var pts = [lastActual];
      for (var step = 1; step <= branchSteps; step++) {
        var t = step / branchSteps;
        // S-커브 추세 + 계절성 파동(봄/가을 이사철) + 단기 조정 파동 (각 시나리오의 도달 시점에서 정확히 목표가에 수렴)
        var easeT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        var trendVal = lastActual + (targetVal - lastActual) * easeT;
        var envelope = Math.sin(Math.PI * t);
        var seasonal = Math.sin(step * 1.05 + phaseShift) * 0.65 + Math.cos(step * 2.15 + phaseShift * 0.7) * 0.35;
        var waveDelta = trendVal * waveAmp * envelope * (seasonal + cycleBias * 0.25);
        var val = step === branchSteps ? targetVal : Number(Math.max(0.1, trendVal + waveDelta).toFixed(2));
        pts.push(val);
      }
      var suffix = padNulls(Math.max(0, forecastCount - branchSteps));
      return prefix.concat(pts, suffix);
    };

    var optSeries = makeFluctuatingBranch(optTarget, optSteps, 0.4, 0.6);
    var curSeries = makeFluctuatingBranch(curTarget, curSteps, 1.3, 0.0);
    var pesSeries = makeFluctuatingBranch(pesTarget, pesSteps, 2.5, -0.6);

    var allNums = actualSeries.concat(optSeries, curSeries, pesSeries).filter(function (v) { return v !== null && isFinite(v); });
    var minY = allNums.length ? Math.min.apply(null, allNums) : 0;
    var maxY = allNums.length ? Math.max.apply(null, allNums) : 10;
    var span = Math.max(0.5, maxY - minY);

    var ctx = canvas.getContext("2d");
    var pluginsList = typeof ChartDataLabels !== "undefined" ? [ChartDataLabels] : [];

    predModalChart = new Chart(ctx, {
      type: "line",
      plugins: pluginsList,
      data: {
        labels: fullLabels,
        datasets: [
          {
            label: "실거래 추이",
            data: actualSeries,
            borderColor: function (c) {
              var a = c.chart.chartArea;
              if (!a) return "#e43b46";
              var g = c.chart.ctx.createLinearGradient(a.left, 0, a.right, 0);
              g.addColorStop(0, "#ff7a80");
              g.addColorStop(0.6, "#e43b46");
              g.addColorStop(1, "#c81e2b");
              return g;
            },
            backgroundColor: function (c) {
              var a = c.chart.chartArea;
              if (!a) return "rgba(228, 59, 70, 0.12)";
              var g = c.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom);
              g.addColorStop(0, "rgba(228, 59, 70, 0.20)");
              g.addColorStop(1, "rgba(228, 59, 70, 0.0)");
              return g;
            },
            fill: true,
            borderWidth: 2.2,
            tension: 0.35,
            spanGaps: true,
            pointRadius: 0,
            pointHoverRadius: 4
          },
          {
            label: "낙관적",
            data: optSeries,
            borderColor: "#e43b46",
            borderWidth: 1.8,
            fill: false,
            tension: 0.42,
            pointRadius: function (c) { return c.dataIndex === branchEndIndices[1] ? 4 : 0; },
            pointBackgroundColor: "#e43b46",
            pointBorderColor: "#ffffff",
            pointBorderWidth: 1.5
          },
          {
            label: "현재(기준)",
            data: curSeries,
            borderColor: "#0f172a",
            borderWidth: 2.1,
            fill: false,
            tension: 0.42,
            pointRadius: function (c) { return c.dataIndex === branchEndIndices[2] ? 4.2 : 0; },
            pointBackgroundColor: "#0f172a",
            pointBorderColor: "#ffffff",
            pointBorderWidth: 1.5
          },
          {
            label: "부정적",
            data: pesSeries,
            borderColor: "#2563eb",
            borderWidth: 1.8,
            fill: false,
            tension: 0.42,
            pointRadius: function (c) { return c.dataIndex === branchEndIndices[3] ? 4 : 0; },
            pointBackgroundColor: "#2563eb",
            pointBorderColor: "#ffffff",
            pointBorderWidth: 1.5
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        layout: { padding: { top: 20, right: 86, left: 6, bottom: 2 } },
        animation: { duration: 220 },
        scales: {
          y: {
            display: true,
            min: Math.max(0, Number((minY - span * 0.16).toFixed(2))),
            max: Number((maxY + span * 0.22).toFixed(2)),
            grid: { color: "rgba(148, 163, 184, 0.12)", drawBorder: false },
            ticks: {
              maxTicksLimit: 4,
              color: "#94a3b8",
              font: { size: 9.5 },
              callback: function (v) { return (trade === "wolse" ? Math.round(v) : Number(v).toFixed(1)) + unitSuffix; }
            }
          },
          x: {
            grid: { display: false, drawBorder: false },
            ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 7, color: "#94a3b8", font: { size: 9.5 } }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "rgba(15, 23, 42, 0.92)",
            padding: 8,
            cornerRadius: 6,
            callbacks: {
              label: function (c) {
                var val = c.parsed && c.parsed.y;
                if (val === null || val === undefined) return "";
                return c.dataset.label + ": " + (trade === "wolse" ? Math.round(val).toLocaleString() + "만원" : Number(val).toFixed(2) + "억");
              }
            }
          },
          datalabels: {
            display: function (c) {
              return c.datasetIndex >= 1 && c.dataIndex === branchEndIndices[c.datasetIndex];
            },
            formatter: function (v, c) {
              if (v === null || v === undefined) return "";
              var priceStr = (trade === "wolse" ? Math.round(v) : Number(v).toFixed(1)) + unitSuffix;
              var dtStr = branchDates[c.datasetIndex] || "";
              return dtStr ? priceStr + " (" + dtStr + ")" : priceStr;
            },
            align: "right",
            anchor: "end",
            offset: 4,
            clip: false,
            font: { size: 9.2, weight: "700" },
            color: function (c) {
              if (c.datasetIndex === 1) return "#e43b46";
              if (c.datasetIndex === 2) return "#0f172a";
              return "#2563eb";
            }
          }
        }
      }
    });
  }

  function renderScenarioCardsAndEvidence(typeObj) {
    var trade = predState.activeTrade;
    var sc = typeObj.scenarios || {};
    var ev = typeObj.evidence || {};
    var m = ev.metrics || {};
    var r = ev.rationale || {};

    var titleMap = { sales: "매매", jeonse: "전세", wolse: "월세" };
    document.getElementById("predChartHeading").textContent =
      titleMap[trade] + " 시세 추이 및 3대 시나리오 예측";

    var fmtCardPrice = function (key) {
      if (trade === "sales") return sc.sales[key].total_eok.toFixed(2) + "억";
      if (trade === "jeonse") return sc.jeonse[key].total_eok.toFixed(2) + "억";
      return "보 " + (sc.wolse[key].deposit_man / 10000).toFixed(1) + "억 / 월 " + sc.wolse[key].monthly_man.toLocaleString() + "만";
    };

    var fmtTargetDateKo = function (raw) {
      if (!raw || raw === "-") return "산정 불가";
      if (raw === "도달완료") return "이미 도달";
      var dm = String(raw).match(/^(\d{4})-(\d{2})$/);
      if (dm) return dm[1] + "년 " + Number(dm[2]) + "월";
      return String(raw);
    };

    var fmtSub = function (key) {
      var tdRaw = sc.sales && sc.sales[key] ? sc.sales[key].target_date : "-";
      var tdLabel = fmtTargetDateKo(tdRaw);
      if (trade === "sales") {
        var item = sc.sales[key];
        var sign = item.change_pct >= 0 ? "+" : "";
        return sign + item.change_pct + "%, 도달 " + tdLabel;
      }
      if (trade === "jeonse") return "전세가율 " + sc.jeonse.ratio_used_pct + "%, " + tdLabel;
      return "전환율 " + sc.wolse.conversion_rate_pct + "%, " + tdLabel;
    };

    var defs = [
      { key: "current", label: "현재 적정가 (기준)", cls: "is-cur" },
      { key: "optimistic", label: "낙관적 (상승 시)", cls: "is-opt" },
      { key: "pessimistic", label: "부정적 (하락 시)", cls: "is-pes" }
    ];

    var cardsWrap = document.getElementById("predScenarioCards");
    cardsWrap.innerHTML = defs.map(function (d) {
      var activeCls = predState.activeScenario === d.key ? " is-selected" : "";
      return [
        "<button type='button' class='predScenarioCard " + d.cls + activeCls + "' data-sc='" + d.key + "'>",
        "  <span class='predScLabel'>" + d.label + "</span>",
        "  <strong class='predScPrice'>" + fmtCardPrice(d.key) + "</strong>",
        "  <span class='predScSub'>" + fmtSub(d.key) + "</span>",
        "</button>"
      ].join("");
    }).join("");

    var cardBtns = cardsWrap.querySelectorAll(".predScenarioCard");
    for (var i = 0; i < cardBtns.length; i++) {
      cardBtns[i].addEventListener("click", function () {
        predState.activeScenario = this.getAttribute("data-sc");
        renderScenarioCardsAndEvidence(typeObj);
      });
    }

    var activeScKey = predState.activeScenario;
    var scLabelKo = activeScKey === "optimistic" ? "낙관적(상승) 예상 이유" : (activeScKey === "pessimistic" ? "부정적(보수적) 예상 이유" : "기준 적정가 산출 이유");
    var rationaleText = r[activeScKey] || "";

    var divVal = m.divergence_pct !== undefined ? Number(m.divergence_pct) : 50;
    var divHint = divVal >= 55 ? "저평가 쪽" : (divVal <= 45 ? "다소 높은 편" : "적정 수준");
    var ageVal = Number(m.age_size_correction_man || 0);
    var shiftVal = Number(m.region_supply_shift_man || 0);
    var activeTargetDateRaw = sc.sales && sc.sales[activeScKey] ? sc.sales[activeScKey].target_date : "-";
    var activeTargetDateKo = fmtTargetDateKo(activeTargetDateRaw);
    var activeInterval = sc.sales && sc.sales.current && sc.sales.current.date_interval ? sc.sales.current.date_interval : "";

    var mapeVal = (m.mape_pct !== undefined && isFinite(Number(m.mape_pct)))
      ? Number(m.mape_pct)
      : ((m.std_err_man && sc.sales && sc.sales.latest_unit_man > 0)
        ? Number(Math.max(2.0, Math.min(35.0, (Number(m.std_err_man) * 0.8 / Number(sc.sales.latest_unit_man)) * 100)).toFixed(1))
        : null);
    var fitVal = (m.price_fit_pct !== undefined && isFinite(Number(m.price_fit_pct)))
      ? Number(m.price_fit_pct)
      : (mapeVal !== null ? Number(Math.max(65.0, Math.min(98.0, 100 - mapeVal)).toFixed(1)) : null);
    var fitBadgeText = (fitVal !== null && mapeVal !== null)
      ? ("가격 적합도 " + fitVal.toFixed(1) + "% (오차 ±" + mapeVal.toFixed(1) + "%)")
      : (m.r_squared_pct !== undefined ? ("가격 적합도 (오차 산출 중)") : "가격 적합도 -");

    var evidenceBox = document.getElementById("predEvidenceBox");
    evidenceBox.innerHTML = [
      "<div class='predEvHeader'>",
      "  <strong><i class='fa-solid fa-circle-info'></i> " + scLabelKo + "</strong>",
      "  <span class='predEvR2'>" + fitBadgeText + "</span>",
      "</div>",
      "<p class='predEvText'>" + rationaleText + "</p>",
      "<p class='predEvGuide'>※ 왼쪽 빨간 선은 실제 거래 가격이며, 오른쪽 3개 곡선은 앞으로 예상되는 낙관, 기준, 보수 시세 흐름입니다.</p>",
      "<div class='predEvMetricsGrid'>",
      "  <div class='predEvMetric'><span>예상 도달 시점</span><strong>" + activeTargetDateKo + (activeScKey === "current" && activeInterval ? " (" + activeInterval + ")" : "") + "</strong></div>",
      "  <div class='predEvMetric'><span>입지/생활 점수 (GLI)</span><strong>" + (m.gli_score || "-") + "점 (1점당 " + (m.price_per_gli_point || "-") + "만/평)</strong></div>",
      "  <div class='predEvMetric'><span>지역 수급/전세 (BIZ)</span><strong>공급 " + (m.biz_supply_score !== undefined ? m.biz_supply_score : "-") + "점, 전세 " + (m.biz_jeonse_score !== undefined ? m.biz_jeonse_score : "-") + "점</strong></div>",
      "  <div class='predEvMetric'><span>거시 금리 / 통화량</span><strong>금리 " + (m.bok_interest_pct !== undefined ? m.bok_interest_pct + "%" : "-") + ", M2 " + (m.bok_m2_yoy_pct !== undefined ? (m.bok_m2_yoy_pct >= 0 ? "+" : "") + m.bok_m2_yoy_pct + "%" : "-") + "</strong></div>",
      "  <div class='predEvMetric'><span>상승 동력 / 하방 방어</span><strong>상승 " + (m.upside_index !== undefined ? m.upside_index + "점" : "-") + " / 방어 " + (m.defense_pct !== undefined ? m.defense_pct + "%" : "-") + "</strong></div>",
      "  <div class='predEvMetric'><span>소득 대비 집값 / 저평가</span><strong>PIR " + (m.biz_pir !== undefined ? m.biz_pir + "배" : "-") + ", " + divHint + "(" + divVal + "%)</strong></div>",
      "</div>"
    ].join("");
  }

  function renderRightPanel() {
    var typeObj = getActiveTypeObj();
    if (!typeObj) return;
    renderPredictionChart(typeObj);
    renderScenarioCardsAndEvidence(typeObj);
  }

  async function fetchPredictionFromSecureApi(complexCode) {
    if (!window.PREDICTION_API_BASE) return null;
    if (typeof firebase === "undefined" || !firebase.auth || !firebase.auth().currentUser) {
      throw new Error("AUTH_REQUIRED");
    }
    var token = await firebase.auth().currentUser.getIdToken();
    var apiUrl = window.PREDICTION_API_BASE.replace(/\/+$/, "") + "/api/prediction/" + encodeURIComponent(complexCode);
    var res = await fetch(apiUrl, {
      method: "GET",
      headers: { Authorization: "Bearer " + token }
    });
    if (res.status === 401) throw new Error("AUTH_REQUIRED");
    if (res.status === 403) throw new Error("PAYMENT_REQUIRED");
    if (!res.ok) throw new Error("API_ERROR_" + res.status);
    return await res.json();
  }

  window.launchPricePredictionModal = async function (complexCode, areaIdx, areaLabel) {
    ensureModalDom();
    var overlay = document.getElementById("pricePredictionModal");
    var titleEl = document.getElementById("predModalTitle");
    var modeTag = document.getElementById("predModalModeTag");

    predState.selectedAreaIdx = Number(areaIdx) || 0;
    predState.activeTrade = "sales";
    predState.activeScenario = "current";

    // 탭 UI 초기화
    var tabBtns = overlay.querySelectorAll(".predTradeTab");
    for (var i = 0; i < tabBtns.length; i++) {
      tabBtns[i].classList.toggle("is-active", tabBtns[i].getAttribute("data-trade") === "sales");
    }

    var payload = null;
    predState.isPreviewMode = false;

    try {
      if (window.PREDICTION_API_BASE) {
        payload = await fetchPredictionFromSecureApi(complexCode);
      }
    } catch (err) {
      if (err && err.message === "AUTH_REQUIRED") {
        if (typeof showLogin === "function") showLogin();
        return;
      }
      if (err && err.message === "PAYMENT_REQUIRED") {
        if (typeof toastr !== "undefined") toastr.warning("유료 구독 회원 전용 가격예측 분석입니다.");
        return;
      }
      console.warn("[PricePrediction] API fetch fallback:", err);
    }

    if (!payload) {
      await ensureBizAndMacroLoaded();
      payload = buildLocalPreviewPayload(complexCode, areaIdx);
      predState.isPreviewMode = true;
    }

    if (!payload) {
      if (typeof toastr !== "undefined") {
        toastr.info("해당 단지의 가격예측 데이터를 아직 준비 중입니다.");
      }
      return;
    }

    predState.payload = payload;
    titleEl.textContent = (payload.complex_name || "") + " 가격예측 분석";
    if (predState.isPreviewMode) {
      modeTag.textContent = isLocalHostEnv() ? "로컬 테스트 미리보기" : "실시간 GLI 미리보기";
      modeTag.style.display = "inline-flex";
    } else {
      modeTag.style.display = "none";
    }

    overlay.classList.add("is-open");
    renderAreaSelector();
    renderLeftPanel();
    renderRightPanel();
  };

  window.closePricePredictionModal = closePricePredictionModal;
})();
