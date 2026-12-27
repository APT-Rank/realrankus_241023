/*
 * [RealRankus 업데이트 이력 (2026-12-15 ~ 2026-12-26)]
 * - 2026-12-21: add 7-year MoneyFlow blended forecast chart and yearly strip / add wave curve fluctuations, short/mid/long zone shading, SVG legend lines, and x-axis zoom / disable chart zoom and pan when prediction modal is locked / show 5-year milestone points and prevent right-edge clipping of 7-year points / replace dashed lines with 3-tier fading solid lines for 7-year forecast / keep zoom reset button on title row without layout shift and dampen mobile pinch zoom speed / add tooltip toggle checkbox (default OFF) at top-right of chart / dynamically update right-edge scenario labels to match zoomed/panned chart edge / allow vertical touch scroll over chart via pan-y and zoom-gated horizontal pan
 * - 2026-12-23: resolve share1Html ReferenceError, iOS regex lookbehind SyntaxError, and missing load guards
 * - 2026-12-24: guard pushState history against base href and Chromium intervention across all modal services + unify handleRealRankusBack
 * - 2026-12-26: 랭커스톡 +1장 보상 연동, 12시간 자동충전 안내 문구 반영 및 잠금 해제 후 공유하기 버튼 상단 티켓 충전 말풍선 추가
 */
/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-07: 로그인 세션 검증 보강(abc@abc.com·재로그인 덮어쓰기 수정) 및 랭커스톡 작성 조회권 +3회 직결 적용
 * - 2026-12-14: Remove AI GLI badge from price prediction modal header / 리얼플래너·레이더맵·fly맵·가격예측 공용 단축 URL + 동적 OG(30일 자동삭제) + 진행률 Pill 공유 확장 / 5대 서비스 공유 시 OS 앱 선택 공유창(navigator.share) 우선 실행 및 OG 미리보기 공유 모달 폴백 적용 / 가격예측 단축 공유 링크(/p/{id}, ?predCode=) 복원 시 launchPricePredictionModal 직접 호출 및 평형 매칭 수정 / 5대 서비스 전체 공유하기 버튼 로딩 문구를 '썸네일 생성 중입니다'로 통일 / 신규 5대 서비스 공유하기 이벤트 전체 RRAnalytics 및 Admin 대시보드 연동
 */
/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-02: BIZ+GLI+Macro 엔진 기반 가격예측 모달 및 3D 평면도 연동 신규 구현 / 2026년 12월 업데이트 반영 및 가격예측 모달·차트 애니메이션 개선 / 가격예측 모달 모바일 UI, LOOCV·1년 백테스트, 3D 뷰 초기화 및 차트 애니메이션 개선 / 가격예측 모달 우측 하단 카메라 버튼 및 3D 평면도 포함 A4 가로 리포트 캡처 추가 / 모바일 예측 모달 3D 평면도 원복, Back 닫기, 줄바꿈 UI 재구성 및 캐시부스트 갱신
 * - 2026-12-03: 가격예측 A4 캡처 Android/iOS 웹앱 다운로드, 모바일 차트 폰트 정상화 및 1.5배 고해상도 적용 / 가격예측 모달 도달예측시점 상시표시, 라디오버튼·개조식 근거·스크롤 초기화·면책고지 추가 및 캐시부스트 갱신 / 가격예측 모달 캡처 Pill 확장·진행률 애니메이션 추가, 가운데점 제거 및 면책고지 문구 정리 / 모바일 예측 모달 라디오버튼 레이아웃 수정 및 웹·모바일 A4 캡처 동일 규격 단일화 / 가격예측 캡처 3배 고해상도 차트 적용, 주소·등급 기호 바 추가 및 방/욕실 정수 표기 / 예측모달 공용 컬러 랭크 배지 확대, 지번/도로명 흑백 아이콘 교체 및 스펙 카드 높이 정렬 / 모바일 가격예측 모달 슬라이드업 애니메이션 개선 및 열림 지연 제거 / 가격예측 공개 출시(Firebase 조회권, R2 카카오 이미지 카드 공유, 다크 CTA 배너) / 카카오 공유 카드에 실예측가 반영 및 차트+시나리오 카드 캡처 적용 / 카카오 공유 상태/문구 다듬기, 전체 A4 공유 카드 이미지 복원 및 공유 링크 평형 전환 잠금
 * - 2026-12-04: RealRankus Price에 공용 가격예측 모달 통합 및 공용 CSS 중복 제거 / 가격예측 모달 독립 3D 평면도 로딩 지원 및 Price 리스트 카드 진입 버튼 추가 / Price 페이지 가격예측 complex_info에 전체 지번/도로명 주소 포함 / RealRankus Price 진입 시 전체 평형 드롭다운 대신 가장 가까운 단일 평형 배지 표시
 * - 2026-12-05: 가격예측 평형 매칭 정확도 개선 및 최근 실거래가 표시 추가
 * - 2026-12-06: 가격예측 모달 부분 블러·명시적 조회권 차감·월간 무료 재열람 및 F12 우회 차단 적용
 */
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
  var predModalHistoryToken = null;
  var predModalCloseTimer = null;
  var pred3dMountTimer = null;
  var predState = {
    payload: null,
    selectedAreaIdx: 0,
    activeTrade: "sales",      // "sales" | "jeonse" | "wolse"
    activeScenario: "current", // "current" | "optimistic" | "pessimistic"
    showChartTooltip: false,   // 2026-12-21: 그래프 툴팁 표시 여부 (디폴트 OFF)
    isPreviewMode: false
  };

  var cachedBizMap = null;
  var cachedMacroInfo = null;

  function getRootPrefix() {
    var p = window.location.pathname || "";
    return (p.indexOf("/en/") >= 0 || p.indexOf("/price/") >= 0) ? "../" : "./";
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
    return getRootPrefix() + "floorplan3d/index.html";
  }

  // 2026-12-04: 메인(app_main_lang.js) 미로드 페이지(/price/ 등)에서도 3D 평면도 카탈로그 및 매칭 자립 동작
  var PRED_FP3D_INDEX_URL = "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev/data/floorplan_3d/index.json?v=6";
  var predFp3dCatalogMap = null;
  var predFp3dIndexPromise = null;

  function ensurePredFloorplanCatalog() {
    if (typeof loadFloorplan3dCatalog === "function") {
      return loadFloorplan3dCatalog();
    }
    if (predFp3dCatalogMap) return Promise.resolve(predFp3dCatalogMap);
    if (predFp3dIndexPromise) return predFp3dIndexPromise;
    predFp3dIndexPromise = fetch(PRED_FP3D_INDEX_URL)
      .then(function (res) {
        if (!res.ok) throw new Error("3D 평형 카탈로그 HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.complexes)) throw new Error("잘못된 3D 평형 카탈로그");
        var map = Object.create(null);
        var list = data.complexes;
        for (var i = 0; i < list.length; i++) {
          if (list[i] && list[i].code) map[String(list[i].code)] = list[i];
        }
        predFp3dCatalogMap = map;
        return map;
      })
      .catch(function (err) {
        console.error("[PricePrediction] 3D 평형 카탈로그 로딩 실패:", err);
        predFp3dIndexPromise = null;
        return null;
      });
    return predFp3dIndexPromise;
  }

  window.loadPricePredictionFloorplanCatalog = ensurePredFloorplanCatalog;

  function resolvePredFloorplanType(types, areaText) {
    if (typeof matchFloorplanTypeForArea === "function") {
      return matchFloorplanTypeForArea(types, areaText);
    }
    if (!Array.isArray(types) || !types.length) return "";
    var raw = String(areaText || "").trim();
    for (var i = 0; i < types.length; i++) {
      var tid = String(types[i].id || "");
      if (tid && raw.toUpperCase().indexOf(tid.toUpperCase()) !== -1) return tid;
    }
    var pyMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:평|py)/i);
    var m2Match = raw.match(/(\d+(?:\.\d+)?)\s*(?:㎡|m2|m²)/i);
    var targetSupplyM2 = pyMatch ? parseFloat(pyMatch[1]) * 3.3058 : (m2Match ? parseFloat(m2Match[1]) : NaN);
    if (!isNaN(targetSupplyM2)) {
      var bestId = types[0].id || "";
      var bestDiff = Infinity;
      for (var j = 0; j < types.length; j++) {
        var num = parseFloat(String(types[j].id || ""));
        if (isNaN(num)) continue;
        var diff = Math.abs(num - targetSupplyM2);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestId = types[j].id;
        }
      }
      return bestId;
    }
    return types[0].id || "";
  }

  function openPredFloorplanFull(cpxCode, matchedTid) {
    if (typeof openFloorplan3d === "function") {
      openFloorplan3d(cpxCode, matchedTid);
      return;
    }
    var url = getFloorplanBasePath() + "?code=" + encodeURIComponent(cpxCode) + (matchedTid ? "&type=" + encodeURIComponent(matchedTid) : "");
    window.open(url, "_blank");
  }

  function ensureModalDom() {
    if (document.getElementById("pricePredictionModal")) return;
    var modalHtml = [
      "<div id='pricePredictionModal' class='predModalOverlay' role='dialog' aria-modal='true' aria-labelledby='predModalTitle'>",
      "  <div class='predModalDialog'>",
      "    <div class='predModalHeader'>",
      "      <div class='predModalHeaderLeft'>",
      "        <h5 id='predModalTitle' class='predModalTitle'>가격예측 분석</h5>",
      "        <span id='predModalModeTag' class='predModalModeTag' style='display:none;'></span>",
      "      </div>",
      "      <div class='predModalHeaderRight'>",
      "        <button type='button' id='predTicketHeaderChip' class='predTicketChip' data-pred-ticket-badge='modal' title='보유 가격예측 조회권' data-html2canvas-ignore='true'>",
      "          <i class='fa-solid fa-ticket'></i> <span>3/3</span>",
      "        </button>",
      "        <button type='button' class='predModalCloseBtn' id='predModalCloseBtn' aria-label='닫기'>",
      "          <i class='fa-solid fa-xmark'></i>",
      "        </button>",
      "      </div>",
      "    </div>",
      "    <div id='predFreeShareBanner' class='predFreeShareBanner' style='display:none;' data-html2canvas-ignore='true'>",
      "      <i class='fa-solid fa-gift'></i> <span>지인이 공유한 가격예측 리포트입니다 (무료 열람)</span>",
      "    </div>",
      "    <div id='predModalBody' class='predModalBody'>",
      "      <div class='predModalLeft'>",
      "        <div id='predAddrRankBar' class='predAddrRankBar'></div>",
      "        <div class='pred3dCard'>",
      "          <div class='pred3dHeader'>",
      "            <span id='pred3dTypeLabel' class='pred3dTypeLabel'>평형 3D 평면도</span>",
      "            <button type='button' id='pred3dFullBtn' class='pred3dFullBtn' style='display:none;'>",
      "              <i class='fa-solid fa-up-right-from-square'></i> 크게 보기",
      "            </button>",
      "          </div>",
      "          <div id='pred3dViewport' class='pred3dViewport'></div>",
      "        </div>",
      "        <div id='predDetailAccordion' class='predDetailAccordion'>",
      "          <button type='button' id='predDetailToggleBtn' class='predDetailToggleBtn' aria-expanded='false' aria-controls='predDetailAccordionBody' data-html2canvas-ignore='true'>",
      "            <span class='predDetailToggleLabel'><i class='fa-solid fa-circle-info'></i> 평형상세정보</span>",
      "            <span class='predDetailToggleRight'><span class='predDetailToggleHint'>스펙/입지점수</span><i class='fa-solid fa-chevron-down predDetailChevron'></i></span>",
      "          </button>",
      "          <div id='predDetailAccordionBody' class='predDetailAccordionBody'>",
      "            <div class='predDetailAccordionInner'>",
      "              <div id='predSpecGrid' class='predSpecGrid'></div>",
      "              <div id='predScoreChartCard' class='predScoreChartCard'>",
      "                <div class='predScoreChartWrap'><canvas id='predValueChart'></canvas></div>",
      "              </div>",
      "            </div>",
      "          </div>",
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
      "            <div class='predChartTitleRow'>",
      "              <span id='predChartHeading' class='predChartHeading'>매매 시세 및 7년 시나리오 예측</span>",
      "              <div class='predChartTitleActions' data-html2canvas-ignore='true'>",
      "                <button type='button' id='predChartZoomResetBtn' class='predChartZoomResetBtn' title='차트 확대/이동 초기화'><i class='fa-solid fa-rotate-left'></i> 초기화</button>",
      "                <label class='predTooltipToggle' title='그래프 마우스오버/터치 툴팁 표시'>",
      "                  <input type='checkbox' id='predTooltipToggleChk' />",
      "                  <span>툴팁 표시</span>",
      "                </label>",
      "              </div>",
      "            </div>",
      "            <div class='predChartLegendWrap'>",
      "              <span class='predChartLegend'>",
      "                <span class='predLgItem'><span class='lgDot is-opt'></span>상승장</span>",
      "                <span class='predLgItem'><span class='lgDot is-cur'></span>현재</span>",
      "                <span class='predLgItem'><span class='lgDot is-pes'></span>조정장</span>",
      "                <span class='predLegendSep'>|</span>",
      "                <span class='predLgItem'><svg class='predLineSvg' width='18' height='8' viewBox='0 0 18 8' aria-hidden='true'><line x1='0' y1='4' x2='18' y2='4' stroke='#1e293b' stroke-width='2.4'/></svg>1~3년</span>",
      "                <span class='predLgItem'><svg class='predLineSvg' width='18' height='8' viewBox='0 0 18 8' aria-hidden='true'><line x1='0' y1='4' x2='18' y2='4' stroke='#1e293b' stroke-opacity='0.52' stroke-width='2.0'/></svg>4~5년</span>",
      "                <span class='predLgItem'><svg class='predLineSvg' width='18' height='8' viewBox='0 0 18 8' aria-hidden='true'><line x1='0' y1='4' x2='18' y2='4' stroke='#1e293b' stroke-opacity='0.24' stroke-width='1.7'/></svg>6~7년</span>",
      "              </span>",
      "            </div>",
      "          </div>",
      "          <div class='predChartCanvasWrap'>",
      "            <canvas id='predScenarioChart'></canvas>",
      "            <div id='predChartBlurMask' class='predChartBlurMask' style='display:none;' data-html2canvas-ignore='true'>",
      "              <span class='predChartBlurPill'><i class='fa-solid fa-lock'></i> 예측 구간</span>",
      "            </div>",
      "          </div>",
      "        </div>",
      "        <div id='predCoreLockWrap' class='predCoreLockWrap'>",
      "          <div id='predScenarioCards' class='predScenarioCards'></div>",
      "          <div id='predYearlyStrip' class='predYearlyStrip'></div>",
      "          <div id='predEvidenceBox' class='predEvidenceBox'></div>",
      "          <div id='predUnlockGate' class='predUnlockGate' style='display:none;' data-html2canvas-ignore='true'>",
      "            <div class='predUnlockCard'>",
      "              <h6 id='predUnlockTitle' class='predUnlockTitle'>가격예측 결과 확인하기</h6>",
      "              <p id='predUnlockDesc' class='predUnlockDesc'></p>",
      "              <div id='predUnlockTimerRow' class='predUnlockTimerRow' style='display:none;'></div>",
      "              <button type='button' id='predUnlockActionBtn' class='predUnlockActionBtn'>",
      "                <i class='fa-solid fa-unlock-keyhole'></i> <span>가격예측 보기</span>",
      "              </button>",
      "              <button type='button' id='predUnlockTalkBtn' class='predUnlockTalkBtn' style='display:none;'>",
      "                <i class='fa-solid fa-pen-to-square'></i> <span>이 단지 랭커스톡 쓰고 즉시 +1회 받기</span>",
      "              </button>",
      "              <div id='predUnlockSubNote' class='predUnlockSubNote'></div>",
      "            </div>",
      "          </div>",
      "        </div>",
      "      </div>",
      "    </div>",
      "    <div id='predShareNudge' class='predShareNudge' role='status' data-html2canvas-ignore='true' style='display:none;'>",
      "      <span class='predShareNudgeIcon'><i class='fa-solid fa-ticket'></i></span>",
      "      <span id='predShareNudgeText' class='predShareNudgeText'></span>",
      "      <button type='button' id='predShareNudgeClose' class='predShareNudgeClose' aria-label='닫기'><i class='fa-solid fa-xmark'></i></button>",
      "      <span class='predShareNudgeArrow' aria-hidden='true'></span>",
      "    </div>",
      "    <button type='button' id='predLinkShareFab' class='predLinkShareFab' title='가격예측 단축 링크 공유하기 (+3회 충전)' aria-label='단축 링크 공유하기' data-html2canvas-ignore='true'>",
      "      <span class='btn_icon_wrap'><i class='fa-solid fa-share-nodes'></i></span>",
      "      <span class='btn_progress_wrap'>",
      "        <span class='spinner-border spinner-border-sm' role='status' aria-hidden='true'></span>",
      "        <span class='pred-share-status'>썸네일 생성 중 (<span class='pred-share-pct'>0%</span>)</span>",
      "      </span>",
      "    </button>",
      "    <button type='button' id='predShareFab' class='predShareFab' title='카카오톡 이미지카드 공유 (+3회 충전)' aria-label='카카오톡 이미지카드 공유' data-html2canvas-ignore='true'>",
      "      <span class='btn_icon_wrap'><i class='fa-solid fa-comment'></i></span>",
      "      <span class='btn_progress_wrap'>",
      "        <span class='spinner-border spinner-border-sm' role='status' aria-hidden='true'></span>",
      "        <span class='pred-share-status'>공유 정보 생성 중...</span>",
      "      </span>",
      "    </button>",
      "    <button type='button' id='predCaptureFab' class='predCaptureFab' title='A4 가로 리포트 이미지 저장' aria-label='가격예측 리포트 캡처' data-html2canvas-ignore='true'>",
      "      <span class='btn_icon_wrap'><i class='fa-solid fa-camera'></i></span>",
      "      <span class='btn_progress_wrap'>",
      "        <span class='spinner-border spinner-border-sm text-white' role='status' aria-hidden='true'></span>",
      "        <span class='pred-capture-status'>이미지 저장 중 (<span class='pred-capture-pct'>0%</span>)</span>",
      "      </span>",
      "    </button>",
      "  </div>",
      "</div>"
    ].join("\n");

    document.body.insertAdjacentHTML("beforeend", modalHtml);

    var overlay = document.getElementById("pricePredictionModal");
    var closeBtn = document.getElementById("predModalCloseBtn");
    closeBtn.addEventListener("click", function () {
      closePricePredictionModal();
    });
    var zoomResetBtn = document.getElementById("predChartZoomResetBtn");
    if (zoomResetBtn) {
      zoomResetBtn.addEventListener("click", function () {
        if (predModalChart && typeof predModalChart.resetZoom === "function") {
          predModalChart.resetZoom();
          zoomResetBtn.classList.remove("is-visible");
        }
      });
    }
    var tooltipToggleChk = document.getElementById("predTooltipToggleChk");
    if (tooltipToggleChk) {
      tooltipToggleChk.checked = !!predState.showChartTooltip;
      tooltipToggleChk.addEventListener("change", function () {
        predState.showChartTooltip = !!this.checked;
        if (predModalChart && predModalChart.options && predModalChart.options.plugins && predModalChart.options.plugins.tooltip) {
          predModalChart.options.plugins.tooltip.enabled = predState.showChartTooltip;
          if (!predState.showChartTooltip && typeof predModalChart.setActiveElements === "function") {
            predModalChart.setActiveElements([]);
          }
          predModalChart.update("none");
        }
      });
    }
    // 2026-12-21: 모바일 두 손가락 핀치 줌 속도 감쇠(천천히 부드럽게 확대/축소)
    var chartCanvasEl = document.getElementById("predScenarioChart");
    if (chartCanvasEl && !chartCanvasEl.dataset.smoothPinchBound) {
      chartCanvasEl.dataset.smoothPinchBound = "1";
      var pinchPrevDist = 0;
      var getTouchDist = function (touches) {
        var dx = touches[0].clientX - touches[1].clientX;
        var dy = touches[0].clientY - touches[1].clientY;
        return Math.sqrt(dx * dx + dy * dy);
      };
      chartCanvasEl.addEventListener("touchstart", function (ev) {
        if (!predState.isLocked && ev.touches && ev.touches.length === 2) {
          pinchPrevDist = getTouchDist(ev.touches);
        } else {
          pinchPrevDist = 0;
        }
      }, { passive: true });
      chartCanvasEl.addEventListener("touchmove", function (ev) {
        if (predState.isLocked || !predModalChart || typeof predModalChart.zoom !== "function") return;
        if (!ev.touches || ev.touches.length !== 2) return;
        ev.preventDefault();
        var curDist = getTouchDist(ev.touches);
        if (pinchPrevDist > 10 && curDist > 10) {
          var rawRatio = curDist / pinchPrevDist;
          // 변화량의 28%만 반영 + 1프레임당 ±6% 상한으로 천천히 확대
          var dampedRatio = Math.max(0.94, Math.min(1.06, 1 + (rawRatio - 1) * 0.28));
          if (Math.abs(dampedRatio - 1) > 0.002) {
            predModalChart.zoom(dampedRatio, "none");
            if (zoomResetBtn && typeof predModalChart.isZoomedOrPanned === "function") {
              zoomResetBtn.classList.toggle("is-visible", predModalChart.isZoomedOrPanned());
            }
          }
        }
        pinchPrevDist = curDist;
      }, { passive: false });
      chartCanvasEl.addEventListener("touchend", function () {
        pinchPrevDist = 0;
      }, { passive: true });
    }
    var captureBtn = document.getElementById("predCaptureFab");
    if (captureBtn) {
      captureBtn.addEventListener("click", function () {
        capturePricePredictionA4(captureBtn);
      });
    }
    var linkShareFab = document.getElementById("predLinkShareFab");
    if (linkShareFab) {
      linkShareFab.addEventListener("click", function () {
        dismissPredShareNudge(true);
        sharePricePredictionShortLink(linkShareFab);
      });
    }
    var shareFab = document.getElementById("predShareFab");
    if (shareFab) {
      shareFab.addEventListener("click", function () {
        dismissPredShareNudge(true);
        sharePricePredictionKakaoCard(shareFab);
      });
    }
    var shareNudgeEl = document.getElementById("predShareNudge");
    var shareNudgeCloseBtn = document.getElementById("predShareNudgeClose");
    if (shareNudgeCloseBtn) {
      shareNudgeCloseBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        dismissPredShareNudge(true);
      });
    }
    if (shareNudgeEl) {
      shareNudgeEl.addEventListener("click", function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest("#predShareNudgeClose")) return;
        dismissPredShareNudge(true);
        if (shareFab) sharePricePredictionKakaoCard(shareFab);
        else if (linkShareFab) sharePricePredictionShortLink(linkShareFab);
      });
    }
    var unlockActionBtn = document.getElementById("predUnlockActionBtn");
    if (unlockActionBtn) {
      unlockActionBtn.addEventListener("click", function () {
        handleUnlockGateAction(unlockActionBtn);
      });
    }
    var unlockTalkBtn = document.getElementById("predUnlockTalkBtn");
    if (unlockTalkBtn) {
      unlockTalkBtn.addEventListener("click", function () {
        openRankusTalkFromPredModal();
      });
    }
    var ticketChip = document.getElementById("predTicketHeaderChip");
    if (ticketChip) {
      ticketChip.addEventListener("click", function () {
        if (!window.PredTicketManager) return;
        var st = window.PredTicketManager.getStatus();
        if (st.unlimited) {
          if (typeof toastr !== "undefined") toastr.info("관리자/테스트 계정으로 가격예측 조회권이 무제한입니다.");
          return;
        }
        if (st.total <= 0) {
          sharePricePredictionKakaoCard(shareFab || ticketChip);
          return;
        }
        var remainStr = st.nextRefillInMs > 0
          ? ", 다음 무료 충전까지 " + window.PredTicketManager.formatRemainDuration(st.nextRefillInMs)
          : "";
        if (typeof toastr !== "undefined") {
          toastr.info("보유 조회권 " + st.total + "회 (최대 6회)" + remainStr + ", 카톡 공유 시 +3회 적립!");
        }
      });
    }
    if (window.PredTicketManager) {
      window.PredTicketManager.updateAllTicketBadges();
    }
    overlay.addEventListener("click", function (ev) {
      if (ev.target === overlay) closePricePredictionModal();
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && overlay.classList.contains("is-open")) {
        closePricePredictionModal();
      }
    });

    var detailToggleBtn = document.getElementById("predDetailToggleBtn");
    var detailAcc = document.getElementById("predDetailAccordion");
    if (detailToggleBtn && detailAcc) {
      detailToggleBtn.addEventListener("click", function () {
        var nextOpen = !detailAcc.classList.contains("is-open");
        detailAcc.classList.toggle("is-open", nextOpen);
        detailToggleBtn.setAttribute("aria-expanded", nextOpen ? "true" : "false");
        if (nextOpen && predValueChartInst) {
          var triggerResize = function () {
            if (!predValueChartInst) return;
            predValueChartInst.resize();
            predValueChartInst.reset();
            predValueChartInst.update();
          };
          if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(triggerResize);
          } else {
            setTimeout(triggerResize, 20);
          }
        }
      });
    }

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

  var predPendingUserActivatedState = null;
  function armPredUserActivatedHistory() {
    if (!predPendingUserActivatedState) return;
    var st = predPendingUserActivatedState;
    predPendingUserActivatedState = null;
    var overlay = document.getElementById("pricePredictionModal");
    if (!overlay || !overlay.classList.contains("is-open")) return;
    try {
      history.pushState(Object.assign({}, st, { userActivated: true }), "", "");
    } catch (_) {}
  }
  window.addEventListener("pointerdown", armPredUserActivatedHistory, { capture: true, passive: true });
  window.addEventListener("touchstart", armPredUserActivatedHistory, { capture: true, passive: true });
  window.addEventListener("keydown", armPredUserActivatedHistory, { capture: true, passive: true });

  window.handlePredModalBack = function () {
    var overlay = document.getElementById("pricePredictionModal");
    if (overlay && overlay.classList.contains("is-open")) {
      predPendingUserActivatedState = null;
      closePricePredictionModal(true);
      return "handled";
    }
    return "none";
  };

  // 2026-12-02: 브라우저/안드로이드 Back 버튼(popstate)으로 예측 모달 닫기 지원
  window.addEventListener("popstate", function () {
    var overlay = document.getElementById("pricePredictionModal");
    if (overlay && overlay.classList.contains("is-open")) {
      if (!predModalHistoryToken || !(history.state && history.state.pricePredictionModalToken === predModalHistoryToken)) {
        closePricePredictionModal(true);
      }
    }
  });

  function closePricePredictionModal(fromPopState) {
    var overlay = document.getElementById("pricePredictionModal");
    if (!overlay) return;
    var wasOpen = overlay.classList.contains("is-open");
    var closingToken = predModalHistoryToken;
    predModalHistoryToken = null;
    dismissPredShareNudge(false);
    if (pred3dMountTimer) {
      clearTimeout(pred3dMountTimer);
      pred3dMountTimer = null;
    }
    if (predModalCloseTimer) {
      clearTimeout(predModalCloseTimer);
      predModalCloseTimer = null;
    }
    // 2026-12-03: 닫기 시에도 아래로 부드럽게 슬라이드 다운 후 DOM 정리
    overlay.classList.remove("is-visible");
    var cleanupAfterHide = function () {
      predModalCloseTimer = null;
      if (overlay.classList.contains("is-visible")) return;
      overlay.classList.remove("is-open");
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
    };
    if (wasOpen) {
      predModalCloseTimer = setTimeout(cleanupAfterHide, 320);
    } else {
      cleanupAfterHide();
    }
    if (
      !fromPopState &&
      wasOpen &&
      closingToken &&
      history.state &&
      history.state.pricePredictionModalToken === closingToken
    ) {
      history.back();
    }
  }

  function findPredictionSourceItem(complexCode, opts) {
    var sourceData = (opts && opts.rankingData && Array.isArray(opts.rankingData.data))
      ? opts.rankingData.data
      : ((typeof aptData !== "undefined" && aptData && Array.isArray(aptData.data)) ? aptData.data : null);
    if (!sourceData) return null;
    for (var i = 0; i < sourceData.length; i++) {
      var item = sourceData[i];
      if (String(item["검색코드"] || "") === String(complexCode)) return item;
    }
    return null;
  }

  // 로컬 테스트/미리보기용: 현재 로드된 aptData에서 GLI 007 로직으로 실시간 예측 페이로드 산출
  function buildLocalPreviewPayload(complexCode, requestedAreaIdx, opts) {
    var sourceData = (opts && opts.rankingData && Array.isArray(opts.rankingData.data))
      ? opts.rankingData.data
      : ((typeof aptData !== "undefined" && aptData && Array.isArray(aptData.data)) ? aptData.data : null);
    if (!sourceData) return null;
    var targetItem = findPredictionSourceItem(complexCode, opts);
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

    // 2026-12-02: 각 단지의 실제 평단가 추출 (offsetBack=0: 최신, offsetBack=12: 12개월 전 백테스트용)
    var extractRowUnitPrice = function (row, offsetBack) {
      var back = offsetBack || 0;
      if (back === 0) {
        var direct = Number(row["평단가"] || 0);
        if (direct > 0) return direct;
      }
      var aList = String(row["area_info"] || "").split(",");
      var sAll = row["sales_history_price"] || [];
      if (sAll.length > 0 && !Array.isArray(sAll[0])) sAll = [sAll];
      var sumP = 0, cntP = 0;
      for (var ai = 0; ai < aList.length; ai++) {
        var pm = aList[ai].match(/(\d+(?:\.\d+)?)\s*평/);
        if (!pm || !Array.isArray(sAll[ai])) continue;
        var py = parseFloat(pm[1]);
        if (!py || py <= 0) continue;
        var arr = sAll[ai];
        var endIdx = Math.max(-1, arr.length - 1 - back);
        var minIdx = back > 0 ? Math.max(0, endIdx - 5) : 0;
        var found = 0;
        for (var zi = endIdx; zi >= minIdx; zi--) {
          if (Number(arr[zi]) > 0) { found = Number(arr[zi]); break; }
        }
        if (found > 0) { sumP += (found / py); cntP++; }
      }
      return cntP > 0 ? Math.round(sumP / cntP) : 0;
    };

    // 동 내 단지 수집 (비선형 다중회귀 + LOOCV 교차검증 + 12개월 과거 백테스트)
    var dongPoints = [];
    for (var d = 0; d < sourceData.length; d++) {
      var row = sourceData[d];
      var rAddr = String(row["법정동주소"] || "");
      if (dong !== "미분류" && rAddr.indexOf(dong) === -1) continue;
      var g = Number(row["가치 총점"] || 0);
      var pp = extractRowUnitPrice(row, 0);
      var pp12 = extractRowUnitPrice(row, 12);
      var age = Number(row["준공년차"] || 0);
      var hh = Number(String(row["세대수"] || "0").replace(/[^0-9.]/g, "")) || 0;
      if (g > 0 && pp > 0) {
        dongPoints.push({ gli: g, pp: pp, pp12: pp12, age: age, hh: hh });
      }
    }
    if (dongPoints.length < 2) {
      dongPoints.push({
        gli: Number(targetItem["가치 총점"] || 60),
        pp: extractRowUnitPrice(targetItem, 0) || 3000,
        pp12: extractRowUnitPrice(targetItem, 12) || 0,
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

    // 2026-12-02: 릿지 비선형 다중회귀 + Hat Matrix 대각원소(h_ii) 동시 산출 -> LOOCV 교차검증 오차 계산
    var solveOLSWithInv = function (Xrows, yVals) {
      var p = Xrows[0].length;
      var XtX = [], Xty = [];
      for (var i = 0; i < p; i++) {
        Xty.push(0);
        var zRow = [];
        for (var j = 0; j < p; j++) zRow.push(0);
        XtX.push(zRow);
      }
      for (var rIdx = 0; rIdx < Xrows.length; rIdx++) {
        var rx = Xrows[rIdx], ry = yVals[rIdx];
        for (var r1 = 0; r1 < p; r1++) {
          Xty[r1] += rx[r1] * ry;
          for (var c1 = 0; c1 < p; c1++) XtX[r1][c1] += rx[r1] * rx[c1];
        }
      }
      for (var dIdx = 1; dIdx < p; dIdx++) XtX[dIdx][dIdx] += 1e-3;
      // [XtX | I | Xty] 가우스-조던으로 역행렬 (XtX)^-1 과 beta 동시 계산
      var aug = [];
      for (var a1 = 0; a1 < p; a1++) {
        var rowAug = XtX[a1].slice();
        for (var id = 0; id < p; id++) rowAug.push(a1 === id ? 1 : 0);
        rowAug.push(Xty[a1]);
        aug.push(rowAug);
      }
      var totalCols = 2 * p + 1;
      for (var piv = 0; piv < p; piv++) {
        var maxRow = piv;
        for (var sr = piv + 1; sr < p; sr++) {
          if (Math.abs(aug[sr][piv]) > Math.abs(aug[maxRow][piv])) maxRow = sr;
        }
        if (Math.abs(aug[maxRow][piv]) < 1e-10) return null;
        var tmpRow = aug[piv]; aug[piv] = aug[maxRow]; aug[maxRow] = tmpRow;
        var diag = aug[piv][piv];
        for (var sc2 = piv; sc2 < totalCols; sc2++) aug[piv][sc2] /= diag;
        for (var er = 0; er < p; er++) {
          if (er === piv) continue;
          var f = aug[er][piv];
          for (var ec = piv; ec < totalCols; ec++) aug[er][ec] -= f * aug[piv][ec];
        }
      }
      var beta = [], inv = [];
      for (var bIdx = 0; bIdx < p; bIdx++) {
        beta.push(aug[bIdx][2 * p]);
        inv.push(aug[bIdx].slice(p, 2 * p));
      }
      return { beta: beta, inv: inv };
    };

    var featRows = [];
    var yRows = [];
    var useNonlinear = n >= 7;
    if (n >= 4) {
      for (var pIdx = 0; pIdx < n; pIdx++) {
        var pt = dongPoints[pIdx];
        featRows.push(useNonlinear
          ? [1, pt.gli, pt.age, (pt.age * pt.age) / 100.0, Math.log(1 + pt.hh)]
          : [1, pt.gli, pt.age, pt.hh]);
        yRows.push(pt.pp);
      }
    }
    var olsRes = n >= 4 ? solveOLSWithInv(featRows, yRows) : null;
    var multiBeta = olsRes ? olsRes.beta : null;

    var residuals = [];
    var loocvApeList = [];
    var ssRes = 0;
    for (var r = 0; r < n; r++) {
      var predP = intercept + slope * dongPoints[r].gli;
      var hii = 0;
      if (olsRes) {
        predP = 0;
        var xr = featRows[r];
        for (var bi = 0; bi < multiBeta.length; bi++) {
          predP += multiBeta[bi] * xr[bi];
          var tmpH = 0;
          for (var bj = 0; bj < multiBeta.length; bj++) tmpH += olsRes.inv[bi][bj] * xr[bj];
          hii += xr[bi] * tmpH;
        }
      } else if (n > 1 && varG > 0) {
        var dg2 = dongPoints[r].gli - meanG;
        hii = (1 / n) + (dg2 * dg2) / varG;
      }
      var resVal = dongPoints[r].pp - predP;
      residuals.push(resVal);
      ssRes += resVal * resVal;
      // 정확한 LOOCV 잔차 = e_i / (1 - h_ii) — 자기 자신을 빼고 예측한 진짜 오차 (인위적 클램프 제거)
      var denom = Math.max(0.15, 1.0 - Math.min(0.85, hii));
      var loocvErr = Math.abs(resVal / denom);
      if (dongPoints[r].pp > 0) loocvApeList.push((loocvErr / dongPoints[r].pp) * 100);
    }
    loocvApeList.sort(function (x, y) { return x - y; });
    var medianLoocvApe = loocvApeList.length ? loocvApeList[Math.floor(loocvApeList.length / 2)] : null;
    var r2Raw = varP > 0 ? Math.max(0, 1 - (ssRes / varP)) : (rSimple * rSimple);
    var rSqPct = Math.max(0, Math.min(99, Number((r2Raw * 100).toFixed(1))));
    var mapePct = medianLoocvApe !== null ? Number(Math.max(0.5, Math.min(50.0, medianLoocvApe)).toFixed(1)) : null;
    var priceFitPct = mapePct !== null ? Number(Math.max(50.0, Math.min(99.5, 100 - mapePct)).toFixed(1)) : null;

    // 2026-12-02: 12개월 과거 Walk-Forward 백테스트 (1년 전 시세로 현재가를 예측해 실제 현재가와 비교)
    var btPts = [];
    for (var bi2 = 0; bi2 < n; bi2++) {
      if (dongPoints[bi2].pp12 > 0 && dongPoints[bi2].pp > 0) btPts.push(dongPoints[bi2]);
    }
    var bt12MapePct = null;
    var bt12FitPct = null;
    if (btPts.length >= 4) {
      var btFeats = [];
      var btY12 = [];
      var btNL = btPts.length >= 7;
      for (var bp = 0; bp < btPts.length; bp++) {
        var bpt = btPts[bp];
        btFeats.push(btNL
          ? [1, bpt.gli, bpt.age, (bpt.age * bpt.age) / 100.0, Math.log(1 + bpt.hh)]
          : [1, bpt.gli, bpt.age, bpt.hh]);
        btY12.push(bpt.pp12);
      }
      var btOls = solveOLSWithInv(btFeats, btY12);
      var btApes = [];
      for (var bk = 0; bk < btPts.length; bk++) {
        var fair12 = btPts[bk].pp12;
        if (btOls) {
          fair12 = 0;
          for (var bb = 0; bb < btOls.beta.length; bb++) fair12 += btOls.beta[bb] * btFeats[bk][bb];
        }
        // 12개월 전 시점의 1년 뒤 예측가: 적정가 방향으로 1년 회귀(30% 수렴) + 연간 기본 성장률(3.5%)
        var predNowFrom12 = (btPts[bk].pp12 + (fair12 - btPts[bk].pp12) * 0.30) * 1.035;
        btApes.push((Math.abs(predNowFrom12 - btPts[bk].pp) / btPts[bk].pp) * 100);
      }
      btApes.sort(function (x, y) { return x - y; });
      var medBt = btApes[Math.floor(btApes.length / 2)];
      bt12MapePct = Number(Math.max(0.5, Math.min(50.0, medBt)).toFixed(1));
      bt12FitPct = Number(Math.max(50.0, Math.min(99.5, 100 - bt12MapePct)).toFixed(1));
    }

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
      var dynDecayPes = 0.04 + (downsideIndex / 100) * 0.05;
      var targetDateStr = function (targetU, gRate, fallbackMos) {
        var mos = fallbackMos || 6;
        if (curUnit > 0 && targetU > 0) {
          var ratio = targetU >= curUnit ? (targetU / curUnit) : (curUnit / targetU);
          if (ratio <= 1.005) {
            mos = fallbackMos || 3;
          } else {
            var yrs = Math.log(ratio) / Math.log(1 + (gRate || 0.05));
            mos = Math.max(3, Math.min(60, Math.round(yrs * 12)));
          }
        }
        var dt = new Date(2026, 11 + mos, 1);
        return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0");
      };
      var estDate = targetDateStr(estUnit, 0.05, 3);
      var optDate = targetDateStr(optUnit, dynGrowthOpt, 12);
      var pesDate = targetDateStr(pesUnit, dynDecayPes, 6);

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
            address: String(targetItem["법정동주소"] || "").trim(),
        road_address: String(targetItem["도로명주소"] || "").trim(),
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
            bt12_mape_pct: bt12MapePct,
            bt12_fit_pct: bt12FitPct,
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
            current: [
              "거시 환경: 기준금리 " + bokRate + "%, 통화량(M2) 전년비 " + (m2Yoy >= 0 ? "+" : "") + m2Yoy + "% 유지 가정",
              "단지 가치: 입지/생활 점수(GLI) " + gliVal.toFixed(1) + "점, 연식/규모 보정 " + (ageSizeCorr >= 0 ? "+" : "") + ageSizeCorr.toLocaleString() + "만원/평 반영",
              "지역 수급: 공급 " + biz.supply_score + "점, 전세 수요 " + biz.jeonse_score + "점 종합 산출"
            ].join("\n"),
            optimistic: [
              "거시 완화: 기준금리 -0.5%p 인하 및 시중 자금(M2) 확대 국면 가정",
              "수급 탄력: 지역 공급 희소성(" + biz.supply_score + "점), 전세 밀어올림(" + biz.jeonse_score + "점) 반영",
              "상승 여력: 상승 동력 " + upsideIndex + "점 기준 예상 도달 시점 " + optDate
            ].join("\n"),
            pessimistic: [
              "거시 긴축: 기준금리 +0.5%p 인상 및 시중 유동성 축소, 거래 위축 가정",
              "하방 압력: 소득 대비 집값 부담(PIR " + biz.pir + "배) 반영 보수적 추정",
              "하방 방어: 단지 입지/전세 수요로 예상 하락 폭의 약 " + defensePct + "% 방어"
            ].join("\n")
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
        address: String(targetItem["법정동주소"] || "").trim(),
        road_address: String(targetItem["도로명주소"] || "").trim(),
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

  function resolveScenarioTargetDate(payload, typeObj, scKey) {
    var sc = (typeObj && typeObj.scenarios && typeObj.scenarios.sales) || {};
    var item = sc[scKey] || {};
    var raw = item.target_date;
    if (raw && /^\d{4}-\d{2}$/.test(String(raw))) {
      return String(raw);
    }
    // API 등에서 "도달완료" 또는 미기재로 내려온 경우에도 현재가 대비 괴리율 기반으로 달성/수렴 예측 시점(YYYY-MM) 산출
    var baseYear = 2026;
    var baseMonth = 12;
    var dates = (payload && Array.isArray(payload.dates)) ? payload.dates : [];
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
    var curVal = Number(sc.latest_eok || sc.latest_unit_man || 0);
    var tgtVal = Number(item.total_eok || item.unit_man || 0);
    var mos = scKey === "optimistic" ? 12 : (scKey === "pessimistic" ? 6 : 3);
    if (curVal > 0 && tgtVal > 0) {
      var ratio = tgtVal >= curVal ? (tgtVal / curVal) : (curVal / tgtVal);
      if (ratio > 1.005) {
        var gRate = scKey === "optimistic" ? 0.065 : (scKey === "pessimistic" ? 0.055 : 0.05);
        var yrs = Math.log(ratio) / Math.log(1 + gRate);
        mos = Math.max(3, Math.min(48, Math.round(yrs * 12)));
      }
    }
    var dt = new Date(baseYear, (baseMonth - 1) + mos, 1);
    return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0");
  }

  function resetPredDetailAccordion() {
    var detailAcc = document.getElementById("predDetailAccordion");
    var detailToggleBtn = document.getElementById("predDetailToggleBtn");
    if (detailAcc) detailAcc.classList.remove("is-open");
    if (detailToggleBtn) detailToggleBtn.setAttribute("aria-expanded", "false");
  }

  function resetPredModalScroll() {
    var overlay = document.getElementById("pricePredictionModal");
    if (!overlay) return;
    overlay.scrollTop = 0;
    var sels = [".predModalDialog", "#predModalBody", ".predModalLeft", ".predModalRight"];
    for (var i = 0; i < sels.length; i++) {
      var el = overlay.querySelector(sels[i]);
      if (el) el.scrollTop = 0;
    }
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

  function renderLeftPanel(defer3dMs) {
    var payload = predState.payload;
    var typeObj = getActiveTypeObj();
    if (!payload || !typeObj) return;

    var labelEl = document.getElementById("pred3dTypeLabel");
    var fullBtn = document.getElementById("pred3dFullBtn");
    var viewport = document.getElementById("pred3dViewport");
    var specGrid = document.getElementById("predSpecGrid");

    if (pred3dMountTimer) {
      clearTimeout(pred3dMountTimer);
      pred3dMountTimer = null;
    }

    // 2026-12-02: 웹/모바일 모두 3D 평면도 노출 원복 (2026-12-03: 모바일 슬라이드업 60fps 보장을 위해 3D iframe만 전환 완료 후 마운트)
    labelEl.textContent = typeObj.pyung_type + " (3D 평면도)";
    fullBtn.style.display = "none";
    viewport.innerHTML = "<div class='pred3dPlaceholder'><div class='spinner-border spinner-border-sm text-secondary'></div><span>3D 평면도 확인 중...</span></div>";

    var cpxCode = String(payload.complex_code || "");
    var mount3dIframe = function () {
      var overlayNow = document.getElementById("pricePredictionModal");
      if (!overlayNow || !overlayNow.classList.contains("is-open")) return;
      if (typeObj.area_info_unverified) {
        viewport.innerHTML = "<div class='pred3dPlaceholder is-empty'><i class='fa-solid fa-cube'></i><strong>3D 평면도 확인 불가</strong><span>상세 유형을 확인할 수 없습니다.</span></div>";
        return;
      }
      if (cpxCode) {
        ensurePredFloorplanCatalog().then(function (map) {
          var cpx = map && map[cpxCode] ? map[cpxCode] : null;
          if (cpx && Array.isArray(cpx.types) && cpx.types.length > 0) {
            var matchedTid = typeObj.floorplan_id || resolvePredFloorplanType(cpx.types, typeObj.pyung_type);
            var iframeUrl = getFloorplanBasePath() + "?code=" + encodeURIComponent(cpxCode) + "&type=" + encodeURIComponent(matchedTid) + "&embed=1";
            viewport.innerHTML = "<iframe class='pred3dIframe' src='" + iframeUrl + "' loading='lazy' title='3D 평면도'></iframe>";
            fullBtn.style.display = "inline-flex";
            fullBtn.onclick = function () {
              openPredFloorplanFull(cpxCode, matchedTid);
            };
          } else {
            viewport.innerHTML = "<div class='pred3dPlaceholder is-empty'><i class='fa-solid fa-cube'></i><strong>3D 평면도 준비 중</strong><span>" + typeObj.pyung_type + " (전용 " + typeObj.excl_m2 + "㎡)</span></div>";
          }
        });
      } else {
        viewport.innerHTML = "<div class='pred3dPlaceholder is-empty'><i class='fa-solid fa-cube'></i><strong>3D 평면도 준비 중</strong><span>" + typeObj.pyung_type + "</span></div>";
      }
    };
    if (defer3dMs && defer3dMs > 0) {
      pred3dMountTimer = setTimeout(function () {
        pred3dMountTimer = null;
        mount3dIframe();
      }, defer3dMs);
    } else {
      mount3dIframe();
    }

    var info = payload.complex_info || {};
    var sp = typeObj.spec || {};

    // 2026-12-03: 평면도 하단 [등급 기호(공용 컬러)] | (지번) 주소 / (도로명) 주소 바 렌더링
    var addrRankBar = document.getElementById("predAddrRankBar");
    if (addrRankBar) {
      var jibunAddr = String(info.address || "").trim();
      var roadAddr = String(info.road_address || "").trim();
      var gliForGrade = Number(info.gli_score || 0);
      if ((!jibunAddr || !roadAddr || gliForGrade <= 0) && typeof aptData !== "undefined" && aptData && Array.isArray(aptData.data)) {
        for (var ai = 0; ai < aptData.data.length; ai++) {
          if (String(aptData.data[ai]["검색코드"] || "") === cpxCode) {
            if (!jibunAddr) jibunAddr = String(aptData.data[ai]["법정동주소"] || "").trim();
            if (!roadAddr) roadAddr = String(aptData.data[ai]["도로명주소"] || "").trim();
            if (gliForGrade <= 0 && aptData.data[ai]["가치 총점"]) {
              gliForGrade = Math.round(Number(aptData.data[ai]["가치 총점"]) * 100) / 100;
            }
            break;
          }
        }
      }
      if (!jibunAddr && payload.dong) jibunAddr = String(payload.dong);
      var gradeSymbol = "";
      if (gliForGrade > 0 && typeof setGrade === "function") {
        gradeSymbol = String(setGrade(gliForGrade) || "").trim();
      }
      // 리얼랭커스 공용 랭크 컬러 (app_main.js / app_main_lang.js 동일)
      var gradeBgColor = "#ED8618";
      if (gradeSymbol.indexOf("S") === 0 || gliForGrade >= 70) {
        gradeBgColor = "#a70000";
      } else if (gradeSymbol.indexOf("A") === 0 || gliForGrade >= 55) {
        gradeBgColor = "#F72020";
      } else if (gradeSymbol.indexOf("B") === 0 || gliForGrade >= 40) {
        gradeBgColor = "#F36637";
      }

      var rankBadgeHtml = gradeSymbol
        ? "<span class='predRankBadge' style='background:" + gradeBgColor + ";' title='입지 랭크'><strong>" + gradeSymbol + "</strong></span><span class='predAddrDivider' aria-hidden='true'></span>"
        : "";
      var addrLines = [];
      if (jibunAddr) {
        addrLines.push("<div class='predAddrLine' title='" + jibunAddr.replace(/'/g, "") + "'><i class='fa-solid fa-location-dot predAddrIcon' aria-hidden='true'></i>" + jibunAddr + "</div>");
      }
      if (roadAddr && roadAddr !== "nan" && roadAddr !== "None") {
        addrLines.push("<div class='predAddrLine' title='" + roadAddr.replace(/'/g, "") + "'><i class='fa-solid fa-road predAddrIcon' aria-hidden='true'></i>" + roadAddr + "</div>");
      }
      if (addrLines.length || rankBadgeHtml) {
        addrRankBar.style.display = "flex";
        addrRankBar.innerHTML = rankBadgeHtml + "<div class='predAddrLines'>" + addrLines.join("") + "</div>";
      } else {
        addrRankBar.style.display = "none";
      }
    }

    var maintStr = sp.maintenance && !isNaN(Number(sp.maintenance)) && Number(sp.maintenance) > 0
      ? Number(sp.maintenance).toLocaleString() + "원"
      : "—";
    // 2026-12-03: 방/욕실 정수 + '개' 형식 (예: 4개 / 2개)
    var fmtCountUnit = function (raw) {
      if (raw === undefined || raw === null) return "";
      var num = parseFloat(String(raw).replace(/[^0-9.]/g, ""));
      return (isFinite(num) && num > 0) ? (Math.round(num) + "개") : "";
    };
    var rCntStr = fmtCountUnit(sp.rooms);
    var bCntStr = fmtCountUnit(sp.baths);
    var roomBathStr = (rCntStr || bCntStr) ? ((rCntStr || "-") + " / " + (bCntStr || "-")) : "—";
    var supplyM2Est = typeObj.supply_m2 ? Number(typeObj.supply_m2).toFixed(2) + "㎡"
      : (typeObj.pyung ? (typeObj.pyung * 3.3058).toFixed(1) + "㎡" : "-");
    var exclRateStr = typeObj.area_info_unverified ? "-"
      : typeObj.supply_m2 && typeObj.excl_m2
      ? ((typeObj.excl_m2 / typeObj.supply_m2) * 100).toFixed(1) + "%"
      : info.exclusive_rate && !isNaN(parseFloat(info.exclusive_rate))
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
      "<div class='predSpecItem'><span>전용면적</span><strong>" + (typeObj.area_info_unverified ? "확인 불가" : typeObj.excl_m2 + "㎡") + "</strong></div>",
      "<div class='predSpecItem'><span>공급면적 / 전용률</span><strong>" + supplyM2Est + " / " + exclRateStr + "</strong></div>",
      "<div class='predSpecItem'><span>방/욕실</span><strong>" + roomBathStr + "</strong></div>",
      "<div class='predSpecItem'><span>평균 관리비</span><strong>" + maintStr + "</strong></div>",
      "<div class='predSpecItem'><span>준공년차</span><strong>" + (info.construction_age || "-") + "년차</strong></div>",
      "<div class='predSpecItem'><span>난방/현관구조</span><strong>" + heatEntStr + "</strong></div>"
    ].join("");

    renderLeftScoreChart(payload);
  }

  // 2026-12-02: 좌측 주거/교통/인프라/교육 수평 막대그래프 (#baseModal scoreBarStylePlugin 공유, 검정색, 두께 6)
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
      numbers: false,
      colors: false,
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
      y: { duration: 0 },
      height: { duration: 0 },
      base: { duration: 0 },
      width: { duration: 0 }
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
          barThickness: 6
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

  function getPayloadDataVersion(payload) {
    if (payload && payload.updated_ym) {
      var u = String(payload.updated_ym).replace(/[^0-9]/g, "");
      if (u.length >= 6) return u.slice(0, 6);
    }
    if (payload && Array.isArray(payload.dates) && payload.dates.length > 0) {
      var lastD = String(payload.dates[payload.dates.length - 1] || "").replace(/[^0-9]/g, "");
      if (lastD.length >= 6) return lastD.slice(0, 6);
    }
    if (window.PredTicketManager && typeof window.PredTicketManager.getCurrentDataVersion === "function") {
      return window.PredTicketManager.getCurrentDataVersion();
    }
    return "";
  }

  function isCurrentAreaUnlocked() {
    if (!window.PredTicketManager || !predState.payload) return true;
    var activeType = getActiveTypeObj();
    if (!activeType) return true;
    return window.PredTicketManager.isUnlocked(
      String(predState.payload.complex_code || ""),
      activeType.pyung_type,
      {
        bypassFreeShare: Boolean(predState.isSharedView),
        dataVersion: getPayloadDataVersion(predState.payload)
      }
    );
  }

  function syncChartBlurMaskPosition() {
    var mask = document.getElementById("predChartBlurMask");
    if (!mask) return;
    if (!predState.isLocked) {
      mask.style.display = "none";
      return;
    }
    var splitX = (predModalChart && typeof predModalChart.$forecastSplitX === "number" && isFinite(predModalChart.$forecastSplitX))
      ? Math.max(0, Math.round(predModalChart.$forecastSplitX))
      : null;
    if (splitX !== null) {
      mask.style.left = splitX + "px";
    } else {
      mask.style.left = "52%";
    }
    mask.style.display = "flex";
  }

  // 2026-12-26: 가격예측 잠금 해제 후 하단 공유하기 버튼 상단 티켓 충전 안내 말풍선
  var PRED_SHARE_NUDGE_KEY = "rr_pred_share_nudge_v1";
  var shareNudgeShowTimer = null;
  var shareNudgeHideTimer = null;
  var shareNudgeSessionShown = { normal: false, empty: false };

  function readShareNudgeStore() {
    try {
      var raw = localStorage.getItem(PRED_SHARE_NUDGE_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function writeShareNudgeStore(obj) {
    try {
      localStorage.setItem(PRED_SHARE_NUDGE_KEY, JSON.stringify(obj || {}));
    } catch (e) {}
  }

  function getShareNudgeKstDate() {
    var d = new Date(Date.now() + 9 * 60 * 60 * 1000);
    return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
  }

  function clearShareNudgeTimers() {
    if (shareNudgeShowTimer) {
      clearTimeout(shareNudgeShowTimer);
      shareNudgeShowTimer = null;
    }
    if (shareNudgeHideTimer) {
      clearTimeout(shareNudgeHideTimer);
      shareNudgeHideTimer = null;
    }
  }

  function dismissPredShareNudge(markDismissed) {
    clearShareNudgeTimers();
    var el = document.getElementById("predShareNudge");
    if (el) {
      el.classList.remove("is-open");
      setTimeout(function () {
        if (el && !el.classList.contains("is-open")) {
          el.style.display = "none";
        }
      }, 190);
    }
    if (markDismissed) {
      var store = readShareNudgeStore();
      store.dismissedDate = getShareNudgeKstDate();
      writeShareNudgeStore(store);
    }
  }

  function buildPredShareNudgeSpec() {
    if (!window.PredTicketManager || typeof window.PredTicketManager.getStatus !== "function") return null;
    var st = window.PredTicketManager.getStatus();
    if (!st || !st.loggedIn || st.unlimited) return null;
    if (st.total >= st.totalMax) return null;
    if (st.dailyRewardTimes >= st.dailyRewardMax) return null;
    if (predState.payload && typeof window.PredTicketManager.isFreeShareMatch === "function") {
      // 2026-12-27: 미정의 getSelectedAreaObj() 호출로 일반 유저 가격예측 열람 시 ReferenceError 33건 발생 -> getActiveTypeObj()로 수정
      var areaObj = getActiveTypeObj();
      var areaLbl = areaObj ? (areaObj.area_label || areaObj.label || "") : "";
      if (window.PredTicketManager.isFreeShareMatch(predState.payload.complex_code, areaLbl)) return null;
    }

    var today = getShareNudgeKstDate();
    var store = readShareNudgeStore();
    if (store.dismissedDate === today) return null;

    var en = typeof window.LANG !== "undefined" && window.LANG === "en";
    var shareAmt = window.PredTicketManager.SHARE_REWARD || 3;

    if (st.total > 0) {
      shareNudgeSessionShown.empty = false;
      if (shareNudgeSessionShown.normal || store.normalDate === today) return null;
      return {
        kind: "normal",
        variant: "is-normal",
        html: en
          ? "Share this forecast to receive <strong>" + shareAmt + " tickets</strong> when a friend visits."
          : "공유 후 지인이 접속하면 티켓 <strong>" + shareAmt + "장</strong>이 충전돼요.",
      };
    }

    var emptyDayCount = store.emptyDate === today ? (Number(store.emptyDayCount) || 0) : 0;
    if (shareNudgeSessionShown.empty || emptyDayCount >= 2) return null;
    return {
      kind: "empty",
      variant: "is-empty",
      html: en
        ? "Last ticket used. Share this forecast to receive <strong>" + shareAmt + " tickets</strong> when a friend visits."
        : "마지막 티켓을 사용했어요. 공유 후 지인이 접속하면 <strong>" + shareAmt + "장</strong>이 충전돼요.",
    };
  }

  function schedulePredShareNudge() {
    clearShareNudgeTimers();
    if (predState.isLocked) {
      dismissPredShareNudge(false);
      return;
    }
    var spec = buildPredShareNudgeSpec();
    if (!spec) return;

    shareNudgeShowTimer = setTimeout(function () {
      var overlay = document.getElementById("pricePredictionModal");
      var el = document.getElementById("predShareNudge");
      var textEl = document.getElementById("predShareNudgeText");
      var shareFab = document.getElementById("predShareFab");
      var linkFab = document.getElementById("predLinkShareFab");
      if (!overlay || !overlay.classList.contains("is-open") || predState.isLocked || !el || !textEl) return;
      if ((shareFab && shareFab.classList.contains("is-sharing")) || (linkFab && linkFab.classList.contains("is-sharing"))) return;

      var latest = buildPredShareNudgeSpec();
      if (!latest) return;

      el.classList.remove("is-normal", "is-empty");
      el.classList.add(latest.variant);
      textEl.innerHTML = latest.html;
      el.style.display = "flex";

      var today = getShareNudgeKstDate();
      var store = readShareNudgeStore();
      if (latest.kind === "normal") {
        shareNudgeSessionShown.normal = true;
        store.normalDate = today;
      } else {
        var prevEmptyDate = store.emptyDate;
        shareNudgeSessionShown.empty = true;
        store.emptyDate = today;
        store.emptyDayCount = (prevEmptyDate === today ? (Number(store.emptyDayCount) || 0) : 0) + 1;
      }
      writeShareNudgeStore(store);

      requestAnimationFrame(function () {
        el.classList.add("is-open");
      });

      shareNudgeHideTimer = setTimeout(function () {
        dismissPredShareNudge(false);
      }, 6000);
    }, 1200);
  }

  function setPredLockState(locked, skipRerender) {
    var dialog = document.querySelector("#pricePredictionModal .predModalDialog");
    var gate = document.getElementById("predUnlockGate");
    var capBtn = document.getElementById("predCaptureFab");
    var prevLocked = !!predState.isLocked;
    predState.isLocked = !!locked;
    if (dialog) dialog.classList.toggle("is-core-locked", !!locked);
    if (capBtn) capBtn.classList.toggle("is-disabled-locked", !!locked);
    // 2026-12-06: 잠금 상태 전환 시 실제 예측 데이터 <-> 마스킹 더미 데이터 즉시 재렌더링 (F12 CSS 블러 제거 우회 차단)
    if (!skipRerender && prevLocked !== predState.isLocked && predState.payload) {
      renderRightPanel();
    }
    syncChartBlurMaskPosition();
    if (!gate) return;
    if (!locked) {
      gate.style.display = "none";
      schedulePredShareNudge();
      return;
    }
    dismissPredShareNudge(false);

    var titleEl = document.getElementById("predUnlockTitle");
    var descEl = document.getElementById("predUnlockDesc");
    var timerEl = document.getElementById("predUnlockTimerRow");
    var actionBtn = document.getElementById("predUnlockActionBtn");
    var talkBtn = document.getElementById("predUnlockTalkBtn");
    var subNote = document.getElementById("predUnlockSubNote");

    var st = window.PredTicketManager ? window.PredTicketManager.getStatus() : { loggedIn: true, total: 3, baseMax: 3, totalMax: 6, nextRefillInMs: 0, dailyRewardTimes: 0, dailyRewardMax: 3, hasTalkRewardToday: false };
    var mode = !st.loggedIn ? "login" : (st.total > 0 ? "unlock" : "exhausted");
    gate.setAttribute("data-lock-mode", mode);
    if (actionBtn) {
      actionBtn.setAttribute("data-lock-mode", mode);
      actionBtn.classList.toggle("is-kakao", mode === "exhausted");
      actionBtn.disabled = false;
    }

    var canOpenTalk = typeof write_comment_modal === "function" &&
      !!document.getElementById("commentModifyModal") &&
      typeof docRef !== "undefined" && !!docRef;
    var showTalkBtn = canOpenTalk && st.loggedIn && !st.unlimited && !st.hasTalkRewardToday && st.total < st.totalMax;
    if (talkBtn) {
      if (showTalkBtn) {
        var talkRewardAmt = (window.PredTicketManager && window.PredTicketManager.TALK_REWARD) || 1;
        talkBtn.style.display = "inline-flex";
        talkBtn.classList.toggle("is-compact", mode === "unlock");
        talkBtn.innerHTML = mode === "exhausted"
          ? "<i class='fa-solid fa-pen-to-square'></i> <span>이 단지 랭커스톡 쓰고 즉시 +" + talkRewardAmt + "회 받기</span>"
          : "<i class='fa-solid fa-pen-to-square'></i> <span>이 단지 랭커스톡 작성하고 +" + talkRewardAmt + "회 무료 적립 (1일 1회)</span>";
      } else {
        talkBtn.style.display = "none";
      }
    }

    if (mode === "login") {
      if (titleEl) titleEl.textContent = "로그인하고 가격예측 결과를 확인하세요";
      if (descEl) descEl.innerHTML = "로그인 시 가격예측 조회권 <strong>기본 3회</strong>가 무료로 제공됩니다.";
      if (timerEl) timerEl.style.display = "none";
      if (actionBtn) actionBtn.innerHTML = "<i class='fa-solid fa-right-to-bracket'></i> <span>로그인하고 무료 3회 받기</span>";
      if (subNote) subNote.textContent = "12시간마다 1회 자동 충전 (최대 3회), 확인한 평형은 다음 업데이트 전까지 무료 재열람";
    } else if (mode === "unlock") {
      var countLabel = st.total > st.baseMax ? (st.total + "/" + st.totalMax) : (st.total + "/" + st.baseMax);
      if (titleEl) titleEl.textContent = "가격예측 결과 확인하기";
      if (descEl) descEl.innerHTML = "보유 조회권 <strong>" + countLabel + "회</strong>, 확인 시 <strong>1회 차감</strong>됩니다.";
      if (timerEl) {
        if (st.nextRefillInMs > 0 && window.PredTicketManager) {
          timerEl.innerHTML = "<i class='fa-regular fa-clock'></i> 다음 무료 충전까지 <strong>" + window.PredTicketManager.formatRemainDuration(st.nextRefillInMs) + "</strong>";
          timerEl.style.display = "inline-flex";
        } else {
          timerEl.style.display = "none";
        }
      }
      if (actionBtn) actionBtn.innerHTML = "<i class='fa-solid fa-unlock-keyhole'></i> <span>가격예측 보기 (1회 차감)</span>";
      if (subNote) subNote.textContent = "한 번 확인한 평형은 다음 데이터 업데이트 전까지 추가 차감 없이 계속 볼 수 있습니다.";
    } else {
      if (titleEl) titleEl.textContent = "보유한 가격예측 조회권을 모두 사용했습니다";
      if (descEl) descEl.innerHTML = "카카오톡 이미지카드로 공유하고 지인이 확인하면 <strong>즉시 +3회</strong> 충전됩니다.";
      if (timerEl && window.PredTicketManager) {
        var remainTxt = st.nextRefillInMs > 0
          ? "다음 무료 충전까지 <strong>" + window.PredTicketManager.formatRemainDuration(st.nextRefillInMs) + "</strong>"
          : "12시간마다 1회 자동 충전";
        timerEl.innerHTML = "<i class='fa-regular fa-clock'></i> " + remainTxt + " &nbsp;|&nbsp; 오늘 공유 충전 " + st.dailyRewardTimes + "/" + st.dailyRewardMax + "회";
        timerEl.style.display = "inline-flex";
      }
      if (actionBtn) actionBtn.innerHTML = "<i class='fa-solid fa-comment'></i> <span>카카오톡 이미지카드로 공유하고 +3회 받기</span>";
      if (subNote) {
        subNote.textContent = (st.dailyRewardTimes >= st.dailyRewardMax)
          ? "오늘의 공유 충전 한도(3명/+9회)를 모두 받았습니다. 다음 자동 충전을 기다려 주세요."
          : "12시간마다 1회 자동 충전 (최대 3회), 공유 적립 최대 보유 6회";
      }
    }
    gate.style.display = "flex";
  }

  // 2026-12-07: 가격예측 모달을 닫지 않고 상위에 랭커스톡 작성 모달을 직결 오픈 -> 작성 즉시 +1회 충전 후 게이트 자동 전환
  async function openRankusTalkFromPredModal() {
    if (typeof window.ensureVerifiedAuth === "function") {
      var authRes = await window.ensureVerifiedAuth();
      if (!authRes || !authRes.ok) {
        if (typeof toastr !== "undefined") toastr.info("로그인 후 랭커스톡을 작성하실 수 있습니다.");
        if (typeof showLogin === "function") showLogin();
        return;
      }
    }
    if (typeof write_comment_modal !== "function" || !document.getElementById("commentModifyModal")) {
      if (typeof toastr !== "undefined") toastr.info("단지 상세 화면의 랭커스톡에서 작성해 주세요.");
      return;
    }
    write_comment_modal();
    var cModal = document.getElementById("commentModifyModal");
    if (cModal) {
      cModal.style.zIndex = "1120";
      setTimeout(function () {
        var backdrops = document.querySelectorAll(".modal-backdrop");
        if (backdrops.length) {
          backdrops[backdrops.length - 1].style.zIndex = "1115";
        }
      }, 30);
    }
  }

  async function handleUnlockGateAction(btnEl) {
    var mode = btnEl ? btnEl.getAttribute("data-lock-mode") : "unlock";
    if (mode === "login") {
      if (typeof showLogin === "function") showLogin();
      return;
    }
    if (mode === "exhausted") {
      sharePricePredictionKakaoCard(btnEl);
      return;
    }
    if (!predState.payload || !window.PredTicketManager) {
      setPredLockState(false);
      return;
    }
    var activeType = getActiveTypeObj();
    if (!activeType) return;
    if (btnEl) btnEl.disabled = true;
    try {
      var res = await window.PredTicketManager.consumeForView(
        String(predState.payload.complex_code || ""),
        activeType.pyung_type,
        {
          bypassFreeShare: Boolean(predState.isSharedView),
          dataVersion: getPayloadDataVersion(predState.payload)
        }
      );
      if (res.allowed) {
        setPredLockState(false);
        renderAreaSelector();
        if (res.reason === "consumed" && typeof toastr !== "undefined") {
          toastr.info("조회권 1회가 사용되었습니다. (잔여 " + res.status.total + "회, 다음 업데이트 전까지 무료 재열람)");
        }
      } else {
        setPredLockState(true);
      }
    } finally {
      if (btnEl) btnEl.disabled = false;
    }
  }

  function renderAreaSelector() {
    var wrap = document.getElementById("predAreaSelectorWrap");
    if (!wrap || !predState.payload || !predState.payload.types) return;
    var types = predState.payload.types;
    var activeType = getActiveTypeObj();
    var cpxCode = String(predState.payload.complex_code || "");

    // 2026-12-03: 지인 공유 링크로 열린 경우 해당 평형만 고정 표시 (다른 평형 조회 차단)
    if (predState.isSharedView && activeType) {
      wrap.innerHTML = "<button type='button' id='predAreaSelectLocked' class='predAreaSelect is-shared-locked' title='공유된 평형만 무료 조회 가능'><i class='fa-solid fa-lock'></i><span>" + activeType.pyung_type + "</span></button>";
      var lockBtn = document.getElementById("predAreaSelectLocked");
      if (lockBtn) {
        lockBtn.addEventListener("click", function () {
          var logged = window.PredTicketManager ? window.PredTicketManager.getStatus().loggedIn : false;
          if (!logged) {
            if (typeof toastr !== "undefined") {
              toastr.info("공유 링크는 해당 평형만 무료 조회됩니다. 다른 평형은 로그인 후 이용해 주세요.");
            }
            if (typeof showLogin === "function") showLogin();
          } else {
            if (typeof toastr !== "undefined") {
              toastr.info("공유 링크는 해당 평형만 표시됩니다. 다른 평형은 단지 상세의 가격예측에서 조회해 주세요.");
            }
          }
        });
      }
      return;
    }

    // 2026-12-04: 실거래가(Price) 등에서 특정 거래 면적으로 열린 경우 가장 근접한 1개 평형만 고정 표시
    if (predState.isSingleAreaMode && activeType) {
      wrap.innerHTML = "<span id='predAreaSinglePill' class='predAreaText'>" + activeType.pyung_type + "</span>";
      return;
    }

    var isUnlim = window.PredTicketManager ? window.PredTicketManager.isUnlimitedUser() : true;
    var curVer = getPayloadDataVersion(predState.payload);
    var opts = types.map(function (t) {
      var sel = activeType && t.area_idx === activeType.area_idx ? " selected" : "";
      var mark = (!isUnlim && window.PredTicketManager && window.PredTicketManager.isUnlocked(cpxCode, t.pyung_type, { dataVersion: curVer })) ? " ✓" : "";
      return "<option value='" + t.area_idx + "'" + sel + ">" + t.pyung_type + mark + "</option>";
    }).join("");
    wrap.innerHTML = "<select id='predAreaSelect' class='predAreaSelect'>" + opts + "</select>";
    document.getElementById("predAreaSelect").addEventListener("change", function () {
      var nextAreaIdx = Number(this.value);
      predState.selectedAreaIdx = nextAreaIdx;
      var nextLocked = !isCurrentAreaUnlocked();
      predState.isLocked = nextLocked;
      renderAreaSelector();
      renderLeftPanel();
      renderRightPanel();
      setPredLockState(nextLocked, true);
    });
  }

  // 2026-12-21: 7년 연도별 통합 예측 리졸버 (JSON yearly_forecast 우선, 구버전/프리뷰는 자동 산출)
  function resolveYearlyForecast(payload, typeObj) {
    if (typeObj && typeObj.yearly_forecast && Array.isArray(typeObj.yearly_forecast.years) && typeObj.yearly_forecast.years.length >= 7) {
      return typeObj.yearly_forecast;
    }
    var sc = (typeObj && typeObj.scenarios) || {};
    var ev = (typeObj && typeObj.evidence) || {};
    var m = ev.metrics || {};
    var dates = (payload && Array.isArray(payload.dates)) ? payload.dates : [];
    var baseYear = 2026;
    if (dates.length > 0) {
      var py = parseInt(String(dates[dates.length - 1] || "").slice(0, 4), 10);
      if (isFinite(py) && py >= 2020) baseYear = py;
    }
    var years = [];
    for (var yk = 1; yk <= 7; yk++) years.push(baseYear + yk);

    var salesSc = sc.sales || {};
    var anchorEok = Number(salesSc.latest_eok || (salesSc.current && salesSc.current.total_eok) || 10);
    var estEok = Number((salesSc.current && salesSc.current.total_eok) || anchorEok);
    var optEok = Number((salesSc.optimistic && salesSc.optimistic.total_eok) || (estEok * 1.1));
    var pesEok = Number((salesSc.pessimistic && salesSc.pessimistic.total_eok) || (estEok * 0.9));

    var mfGapPct = (m.moneyflow_gap_pct !== undefined && m.moneyflow_gap_pct !== null && isFinite(Number(m.moneyflow_gap_pct)))
      ? Number(m.moneyflow_gap_pct) : null;
    var popGate = 0.6;
    var effGapPct = mfGapPct !== null ? (mfGapPct > 0 ? mfGapPct * popGate : mfGapPct) : 0;
    var mfStatus = m.moneyflow_status || (mfGapPct !== null
      ? (mfGapPct < -5 ? "선반영 (기간조정 구간)" : (mfGapPct > 5 ? "저평가 (장기 회귀 여력)" : "통화량 균형 구간"))
      : "통화량 균형 가정");

    var upsideIdx = Number(m.upside_index !== undefined ? m.upside_index : 50);
    var downsideIdx = Number(m.downside_index !== undefined ? m.downside_index : 50);
    var bokCagr = 0.042;
    var baseLongRate = Math.max(0.008, Math.min(0.062, 0.035 + (effGapPct / 100) * 0.08));
    var optLongRate = Math.max(baseLongRate + 0.012, Math.min(0.085, baseLongRate + 0.015 + (upsideIdx / 100) * 0.018));
    var pesLongRate = Math.max(-0.025, Math.min(baseLongRate - 0.012, baseLongRate - 0.018 - (downsideIdx / 100) * 0.015));

    var baseMonth = 12;
    if (dates.length > 0) {
      var pm2 = parseInt(String(dates[dates.length - 1] || "").slice(4, 6), 10);
      if (isFinite(pm2) && pm2 >= 1 && pm2 <= 12) baseMonth = pm2;
    }
    var parseTdYears = function (tdRaw, fallbackYrs) {
      if (!tdRaw || tdRaw === "-") return fallbackYrs;
      if (tdRaw === "도달완료") return 0.5;
      var mTd = String(tdRaw).trim().match(/^(\d{4})-(\d{2})$/);
      if (!mTd) return fallbackYrs;
      var diffM = (parseInt(mTd[1], 10) - baseYear) * 12 + (parseInt(mTd[2], 10) - baseMonth);
      return Math.max(0.25, Math.min(5.0, diffM / 12.0));
    };

    var build7y = function (aEok, tEok, tdRaw, lRate, cagrAnc) {
      var tdYrs = parseTdYears(tdRaw, 1.5);
      var farR = lRate * 0.55 + cagrAnc * 0.45;
      var out = [];
      for (var yr = 1; yr <= 7; yr++) {
        var val;
        if (yr <= tdYrs) {
          // 기존 도달 시점(3년 초과 포함)까지는 기존 목표가(tEok) 경로를 그대로 실선 유지
          var prog = yr / Math.max(0.25, tdYrs);
          val = aEok + (tEok - aEok) * prog;
        } else {
          var prevVal = (yr - 1) < tdYrs ? tEok : out[out.length - 1];
          var dtRem = yr - Math.max(tdYrs, yr - 1);
          var stepR = yr <= 3 ? (0.035 * 0.7 + lRate * 0.3) : (yr <= 5 ? lRate : farR);
          val = prevVal * Math.pow(1 + stepR, dtRem);
        }
        out.push(Number(Math.max(0.1, val).toFixed(2)));
      }
      return out;
    };

    var curTdRaw = resolveScenarioTargetDate(payload, typeObj, "current");
    var optTdRaw = resolveScenarioTargetDate(payload, typeObj, "optimistic");
    var pesTdRaw = resolveScenarioTargetDate(payload, typeObj, "pessimistic");

    var sCur = build7y(anchorEok, estEok, curTdRaw, baseLongRate, bokCagr);
    var sOpt = build7y(anchorEok, optEok, optTdRaw, optLongRate, bokCagr + 0.015);
    var sPes = build7y(anchorEok, pesEok, pesTdRaw, pesLongRate, Math.max(0, bokCagr - 0.025));

    var jrBase = Number((sc.jeonse && sc.jeonse.ratio_used_pct) || 55) / 100;
    var jrOpt = Math.min(0.9, jrBase + 0.02);
    var jrPes = Math.max(0.3, jrBase - 0.02);
    var jCur = sCur.map(function (v) { return Number((v * jrBase).toFixed(2)); });
    var jOpt = sOpt.map(function (v) { return Number((v * jrOpt).toFixed(2)); });
    var jPes = sPes.map(function (v) { return Number((v * jrPes).toFixed(2)); });

    var stdDep = Number((sc.wolse && sc.wolse.std_deposit_man) || 5000);
    var convBase = Number((sc.wolse && sc.wolse.conversion_rate_pct) || 5.0) / 100;
    var convOpt = convBase + 0.005;
    var convPes = Math.max(0.02, convBase - 0.005);
    var toWolse = function (arr, conv) {
      return arr.map(function (v) { return Math.round(Math.max(0, (v * 10000 - stdDep)) * conv / 12); });
    };

    return {
      years: years,
      horizons: { solid_until: 3, dashed_until: 5, light_dashed_until: 7 },
      moneyflow: {
        gap_pct: mfGapPct,
        effective_gap_pct: Number(effGapPct.toFixed(2)),
        pop_gate: popGate,
        status: mfStatus,
        long_growth_pct: Number((baseLongRate * 100).toFixed(2))
      },
      sales: { current: sCur, optimistic: sOpt, pessimistic: sPes },
      jeonse: { current: jCur, optimistic: jOpt, pessimistic: jPes },
      wolse: { current: toWolse(jCur, convBase), optimistic: toWolse(jOpt, convOpt), pessimistic: toWolse(jPes, convPes) }
    };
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
    var isChartLocked = !!predState.isLocked;
    var yf = resolveYearlyForecast(predState.payload, typeObj);
    var yfYears = yf.years || [2027, 2028, 2029, 2030, 2031, 2032, 2033];
    var optYrVals, curYrVals, pesYrVals;

    if (isChartLocked) {
      // 2026-12-06: 잠금 상태에서는 실제 예측값을 차트/캔버스에 전혀 그리지 않고 과거가 기반 더미 곡선만 렌더 (F12 블러 제거 우회 차단)
      var dummyBase = (lastActual !== null && isFinite(lastActual) && lastActual > 0) ? lastActual : (trade === "wolse" ? 100 : 10);
      if (lastActual === null) lastActual = dummyBase;
      optYrVals = [1.04, 1.09, 1.14, 1.20, 1.26, 1.32, 1.38].map(function (m) { return Number((dummyBase * m).toFixed(2)); });
      curYrVals = [1.02, 1.05, 1.08, 1.11, 1.15, 1.19, 1.23].map(function (m) { return Number((dummyBase * m).toFixed(2)); });
      pesYrVals = [0.98, 0.96, 0.94, 0.93, 0.94, 0.96, 0.98].map(function (m) { return Number((dummyBase * m).toFixed(2)); });
    } else {
      var tradeSeries = yf[trade] || yf.sales;
      optYrVals = tradeSeries.optimistic.slice(0, 7);
      curYrVals = tradeSeries.current.slice(0, 7);
      pesYrVals = tradeSeries.pessimistic.slice(0, 7);
      if (lastActual === null) lastActual = curYrVals[0];
    }

    var curDateRaw = isChartLocked ? "-" : resolveScenarioTargetDate(predState.payload, typeObj, "current");
    var optDateRaw = isChartLocked ? "-" : resolveScenarioTargetDate(predState.payload, typeObj, "optimistic");
    var pesDateRaw = isChartLocked ? "-" : resolveScenarioTargetDate(predState.payload, typeObj, "pessimistic");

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

    // 2026-12-21: 7년(분기별 3개월 단위 28스텝) 플럭츄에이션 곡선 + 단기/중기/장기 배경색 + 좌우 줌/팬
    // 기본 1~3년(12스텝) 실선, 4~5년(20스텝) 점선, 6~7년(28스텝) 연한 점선.
    // 단, 기존 도달 시점이 3년 초과(예: 2030~2031년 도달)인 시나리오는 해당 도달 시점까지 실선 유지!
    var optMonths = parseTargetMonths(optDateRaw, 18);
    var curMonths = parseTargetMonths(curDateRaw, 12);
    var pesMonths = parseTargetMonths(pesDateRaw, 12);
    var optSolidSteps = Math.max(12, Math.min(20, Math.round(optMonths / 3)));
    var curSolidSteps = Math.max(12, Math.min(20, Math.round(curMonths / 3)));
    var pesSolidSteps = Math.max(12, Math.min(20, Math.round(pesMonths / 3)));
    var shortEndSteps = 12;    // 단기 1~3년 (12분기)
    var dashedUntilSteps = 20; // 중기 4~5년 (20분기)
    var forecastCount = 28;    // 장기 6~7년 (28분기)

    var forecastSteps = [];
    for (var yi = 0; yi < 7; yi++) {
      var yrShort = String(yfYears[yi]).slice(2);
      forecastSteps.push("'" + yrShort + ".03");
      forecastSteps.push("'" + yrShort + ".06");
      forecastSteps.push("'" + yrShort + ".09");
      forecastSteps.push("'" + yrShort + ".12");
    }
    var fullLabels = histLabels.concat(forecastSteps);
    var padNulls = function (len) { return Array.apply(null, Array(len)).map(function () { return null; }); };

    // 과거 월별 변동성 산출 -> 자연스러운 시장 파동(Fluctuation) 진폭 결정
    var relMoves = [];
    for (var mv = 1; mv < histValues.length; mv++) {
      if (histValues[mv] > 0 && histValues[mv - 1] > 0) {
        relMoves.push(Math.abs((histValues[mv] - histValues[mv - 1]) / histValues[mv - 1]));
      }
    }
    var avgRelVol = relMoves.length
      ? relMoves.reduce(function (a, b) { return a + b; }, 0) / relMoves.length
      : 0.014;
    var waveAmp = Math.max(0.012, Math.min(0.032, avgRelVol * 1.35));

    var actualSeries = histValues.concat(padNulls(forecastCount));
    var baseAnchorIdx = Math.max(0, histValues.length - 1);
    var branchEndIdx = baseAnchorIdx + forecastCount;
    var branchEndIndices = [baseAnchorIdx, branchEndIdx, branchEndIdx, branchEndIdx];
    var endYrLabel = "'" + String(yfYears[6]).slice(2);
    var branchDates = [null, endYrLabel, endYrLabel, endYrLabel];

    var make7YearWaveBranch = function (yrVals, phaseShift, cycleBias) {
      var prefix = padNulls(baseAnchorIdx);
      var pts = [lastActual];
      var prev = lastActual;
      var stepNum = 0;
      for (var y = 0; y < 7; y++) {
        var next = Number(yrVals[y]);
        for (var q = 1; q <= 4; q++) {
          stepNum++;
          var t = q / 4;
          var easeT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          var trendVal = prev + (next - prev) * easeT;
          if (q === 4) {
            pts.push(Number(next.toFixed(2)));
          } else {
            // 분기별 계절성(봄/가을 이사철) + 중기 사이클 파동 (연말 포인트는 정확히 yrVals[y] 통과)
            var env = Math.sin(Math.PI * t);
            var wave = Math.sin(stepNum * 1.25 + phaseShift) * 0.65 + Math.cos(stepNum * 0.55 + phaseShift * 1.3) * 0.35;
            var damp = y >= 5 ? 0.85 : 1.0;
            var delta = trendVal * waveAmp * env * (wave + cycleBias * 0.25) * damp;
            pts.push(Number(Math.max(0.1, trendVal + delta).toFixed(2)));
          }
        }
        prev = next;
      }
      return prefix.concat(pts);
    };

    var optSeries = make7YearWaveBranch(optYrVals, 0.4, 0.5);
    var curSeries = make7YearWaveBranch(curYrVals, 1.5, 0.0);
    var pesSeries = make7YearWaveBranch(pesYrVals, 2.7, -0.5);

    var makeSegmentStyle = function (solidSteps, rgbStr, baseWidth) {
      var w = baseWidth || 2.0;
      return {
        borderColor: function (ctx) {
          var rel = ctx.p1DataIndex - baseAnchorIdx;
          if (rel <= solidSteps) return "rgba(" + rgbStr + ", 1)";
          if (rel <= dashedUntilSteps) return "rgba(" + rgbStr + ", 0.52)";
          return "rgba(" + rgbStr + ", 0.24)";
        },
        borderWidth: function (ctx) {
          var rel = ctx.p1DataIndex - baseAnchorIdx;
          if (rel <= solidSteps) return w;
          if (rel <= dashedUntilSteps) return Math.max(1.5, w - 0.3);
          return Math.max(1.3, w - 0.5);
        }
      };
    };

    var allNums = actualSeries.concat(optSeries, curSeries, pesSeries).filter(function (v) { return v !== null && isFinite(v); });
    var minY = allNums.length ? Math.min.apply(null, allNums) : 0;
    var maxY = allNums.length ? Math.max.apply(null, allNums) : 10;
    var span = Math.max(0.5, maxY - minY);

    var zoomResetBtnEl = document.getElementById("predChartZoomResetBtn");
    if (zoomResetBtnEl) zoomResetBtnEl.classList.remove("is-visible");
    var syncPredZoomResetBtn = function (chart) {
      if (!zoomResetBtnEl) return;
      var isZ = Boolean(chart && typeof chart.isZoomedOrPanned === "function" && chart.isZoomedOrPanned());
      zoomResetBtnEl.classList.toggle("is-visible", isZ);
    };

    var ctx = canvas.getContext("2d");
    var isMobChart = window.matchMedia && window.matchMedia("(max-width: 860px)").matches;

    // 단기(1~3년) · 중기(4~5년) · 장기(6~7년) 배경색 및 구간 캡션 플러그인
    var predHorizonZonesPlugin = {
      id: "predHorizonZones",
      beforeDatasetsDraw: function (chart) {
        var area = chart.chartArea;
        var xScale = chart.scales && chart.scales.x;
        if (!area || !xScale) return;
        var c = chart.ctx;
        var zones = [
          { start: baseAnchorIdx, end: baseAnchorIdx + shortEndSteps, fill: "rgba(37, 99, 235, 0.045)", label: "단기 (1~3년)", color: "rgba(37, 99, 235, 0.68)" },
          { start: baseAnchorIdx + shortEndSteps, end: baseAnchorIdx + dashedUntilSteps, fill: "rgba(245, 158, 11, 0.06)", label: "중기 (4~5년)", color: "rgba(180, 83, 9, 0.72)" },
          { start: baseAnchorIdx + dashedUntilSteps, end: baseAnchorIdx + forecastCount, fill: "rgba(100, 116, 139, 0.075)", label: "장기 (6~7년)", color: "rgba(71, 85, 105, 0.68)" }
        ];
        c.save();
        for (var zi = 0; zi < zones.length; zi++) {
          var z = zones[zi];
          var x1 = Math.max(area.left, Math.min(area.right, xScale.getPixelForValue(z.start)));
          var x2 = Math.max(area.left, Math.min(area.right, xScale.getPixelForValue(z.end)));
          if (x2 <= x1 + 1) continue;
          c.fillStyle = z.fill;
          c.fillRect(x1, area.top, x2 - x1, area.bottom - area.top);

          // 좌측 경계 세로 점선
          if (x1 > area.left + 1 && x1 < area.right - 1) {
            c.beginPath();
            c.setLineDash([3, 3]);
            c.strokeStyle = "rgba(148, 163, 184, 0.42)";
            c.lineWidth = 1;
            c.moveTo(x1, area.top);
            c.lineTo(x1, area.bottom);
            c.stroke();
            c.setLineDash([]);
          }

          // 구간 상단 라벨 (폭이 충분할 때만)
          if (x2 - x1 >= (isMobChart ? 34 : 52)) {
            c.font = (isMobChart ? "600 9px " : "700 10px ") + "'Noto Sans KR', sans-serif";
            c.fillStyle = z.color;
            c.textAlign = "center";
            c.textBaseline = "top";
            c.fillText(z.label, (x1 + x2) / 2, area.top + 4);
          }
        }
        c.restore();
      }
    };

    // 2026-12-21: 확대/이동 시 현재 차트 우측 끝에 걸린 시점의 가격으로 실시간 텍스트 표시
    var predRightEdgeLabelsPlugin = {
      id: "predRightEdgeLabels",
      afterDatasetsDraw: function (chart) {
        var area = chart.chartArea;
        var xScale = chart.scales && chart.scales.x;
        var yScale = chart.scales && chart.scales.y;
        if (!area || !xScale || !yScale) return;

        var rawMax = Number(xScale.max);
        if (!isFinite(rawMax)) return;
        var maxIdxLimit = fullLabels.length - 1;
        var clampedMax = Math.max(0, Math.min(maxIdxLimit, rawMax));
        if (clampedMax < baseAnchorIdx) return;

        var i0 = Math.floor(clampedMax);
        var i1 = Math.min(maxIdxLimit, Math.ceil(clampedMax));
        var frac = clampedMax - i0;
        var nearIdx = Math.max(0, Math.min(maxIdxLimit, Math.round(clampedMax)));
        var isFullRight = (nearIdx >= maxIdxLimit);
        var edgeDateStr = isFullRight ? endYrLabel : (fullLabels[nearIdx] || endYrLabel);

        var dsMeta = [
          { idx: 1, color: "#e43b46" },
          { idx: 2, color: "#0f172a" },
          { idx: 3, color: "#2563eb" }
        ];
        var items = [];
        for (var di = 0; di < dsMeta.length; di++) {
          var dm = dsMeta[di];
          var ds = chart.data.datasets[dm.idx];
          if (!ds || !Array.isArray(ds.data)) continue;
          var v0 = ds.data[i0];
          var v1 = ds.data[i1];
          var val = null;
          if (v0 !== null && v0 !== undefined && isFinite(v0) && v1 !== null && v1 !== undefined && isFinite(v1)) {
            val = v0 + (v1 - v0) * frac;
          } else if (v0 !== null && v0 !== undefined && isFinite(v0)) {
            val = v0;
          } else if (v1 !== null && v1 !== undefined && isFinite(v1)) {
            val = v1;
          }
          if (val === null || !isFinite(val)) continue;
          var py = yScale.getPixelForValue(val);
          if (!isFinite(py)) continue;
          var text = predState.isLocked
            ? ("?.?" + unitSuffix)
            : ((trade === "wolse" ? Math.round(val) : Number(val).toFixed(1)) + unitSuffix + (edgeDateStr ? " (" + edgeDateStr + ")" : ""));
          items.push({ y: py, color: dm.color, text: text });
        }
        if (!items.length) return;

        // 위에서 아래로 정렬 후 최소 간격 충돌 방지
        items.sort(function (a, b) { return a.y - b.y; });
        var minGap = isMobChart ? 13 : 15;
        for (var k = 1; k < items.length; k++) {
          if (items[k].y - items[k - 1].y < minGap) {
            items[k].y = items[k - 1].y + minGap;
          }
        }
        var maxBottom = area.bottom - 4;
        if (items[items.length - 1].y > maxBottom) {
          var overflow = items[items.length - 1].y - maxBottom;
          for (var k2 = 0; k2 < items.length; k2++) items[k2].y -= overflow;
        }
        var minTop = area.top + 8;
        if (items[0].y < minTop) {
          var underflow = minTop - items[0].y;
          for (var k3 = 0; k3 < items.length; k3++) items[k3].y += underflow;
        }

        var c = chart.ctx;
        c.save();
        c.font = (isMobChart ? "700 9.5px " : "700 11.5px ") + "'Noto Sans KR', sans-serif";
        c.textAlign = "left";
        c.textBaseline = "middle";
        var xPos = area.right + 7;
        for (var m = 0; m < items.length; m++) {
          c.fillStyle = items[m].color;
          c.fillText(items[m].text, xPos, items[m].y);
        }
        c.restore();
      }
    };

    var predForecastBlurSyncPlugin = {
      id: "predForecastBlurSync",
      afterLayout: function (chart) {
        if (chart && chart.scales && chart.scales.x) {
          chart.$forecastSplitX = chart.scales.x.getPixelForValue(baseAnchorIdx);
          if (chart === predModalChart) syncChartBlurMaskPosition();
        }
      },
      afterDraw: function (chart) {
        if (chart && chart.scales && chart.scales.x) {
          chart.$forecastSplitX = chart.scales.x.getPixelForValue(baseAnchorIdx);
          if (chart === predModalChart) syncChartBlurMaskPosition();
        }
      }
    };
    var pluginsList = typeof ChartDataLabels !== "undefined"
      ? [predHorizonZonesPlugin, ChartDataLabels, predRightEdgeLabelsPlugin, predForecastBlurSyncPlugin]
      : [predHorizonZonesPlugin, predRightEdgeLabelsPlugin, predForecastBlurSyncPlugin];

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
            tension: 0.38,
            spanGaps: true,
            pointRadius: 0,
            pointHoverRadius: 4
          },
          {
            label: "상승장 가정",
            data: optSeries,
            borderColor: "#e43b46",
            segment: makeSegmentStyle(optSolidSteps, "228, 59, 70", 2.0),
            borderWidth: 2.0,
            fill: false,
            tension: 0.42,
            clip: { left: 0, top: 8, right: 10, bottom: 8 },
            pointRadius: function (c) {
              var rel = c.dataIndex - baseAnchorIdx;
              return (rel === optSolidSteps || rel === dashedUntilSteps || c.dataIndex === branchEndIdx) ? 3.5 : 0;
            },
            pointBackgroundColor: function (c) {
              var rel = c.dataIndex - baseAnchorIdx;
              if (rel <= optSolidSteps) return "rgba(228, 59, 70, 1)";
              if (rel <= dashedUntilSteps) return "rgba(228, 59, 70, 0.58)";
              return "rgba(228, 59, 70, 0.32)";
            },
            pointBorderColor: "#ffffff",
            pointBorderWidth: 1.4
          },
          {
            label: "현재 적정가",
            data: curSeries,
            borderColor: "#0f172a",
            segment: makeSegmentStyle(curSolidSteps, "15, 23, 42", 2.3),
            borderWidth: 2.3,
            fill: false,
            tension: 0.42,
            clip: { left: 0, top: 8, right: 10, bottom: 8 },
            pointRadius: function (c) {
              var rel = c.dataIndex - baseAnchorIdx;
              return (rel === curSolidSteps || rel === dashedUntilSteps || c.dataIndex === branchEndIdx) ? 3.8 : 0;
            },
            pointBackgroundColor: function (c) {
              var rel = c.dataIndex - baseAnchorIdx;
              if (rel <= curSolidSteps) return "rgba(15, 23, 42, 1)";
              if (rel <= dashedUntilSteps) return "rgba(15, 23, 42, 0.58)";
              return "rgba(15, 23, 42, 0.32)";
            },
            pointBorderColor: "#ffffff",
            pointBorderWidth: 1.4
          },
          {
            label: "조정장 가정",
            data: pesSeries,
            borderColor: "#2563eb",
            segment: makeSegmentStyle(pesSolidSteps, "37, 99, 235", 2.0),
            borderWidth: 2.0,
            fill: false,
            tension: 0.42,
            clip: { left: 0, top: 8, right: 10, bottom: 8 },
            pointRadius: function (c) {
              var rel = c.dataIndex - baseAnchorIdx;
              return (rel === pesSolidSteps || rel === dashedUntilSteps || c.dataIndex === branchEndIdx) ? 3.5 : 0;
            },
            pointBackgroundColor: function (c) {
              var rel = c.dataIndex - baseAnchorIdx;
              if (rel <= pesSolidSteps) return "rgba(37, 99, 235, 1)";
              if (rel <= dashedUntilSteps) return "rgba(37, 99, 235, 0.58)";
              return "rgba(37, 99, 235, 0.32)";
            },
            pointBorderColor: "#ffffff",
            pointBorderWidth: 1.4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        layout: { padding: { top: isMobChart ? 18 : 22, right: isMobChart ? 78 : 112, left: 4, bottom: 2 } },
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
              font: { size: isMobChart ? 9.5 : 11.5 },
              callback: function (v) { return (trade === "wolse" ? Math.round(v) : Number(v).toFixed(1)) + unitSuffix; }
            }
          },
          x: {
            grid: { display: false, drawBorder: false },
            ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: isMobChart ? 5 : 7, color: "#94a3b8", font: { size: isMobChart ? 9.5 : 11.5 } }
          }
        },
        plugins: {
          legend: { display: false },
          zoom: {
            limits: {
              x: { min: "original", max: "original", minRange: 6 }
            },
            pan: {
              enabled: !isChartLocked,
              mode: "x",
              threshold: 8,
              onPanStart: function (c) {
                return Boolean(c && c.chart && typeof c.chart.isZoomedOrPanned === "function" && c.chart.isZoomedOrPanned());
              },
              onPanComplete: function (c) { syncPredZoomResetBtn(c.chart); }
            },
            zoom: {
              wheel: { enabled: !isChartLocked, speed: 0.08 },
              pinch: { enabled: false },
              drag: { enabled: false },
              mode: "x",
              onZoomComplete: function (c) { syncPredZoomResetBtn(c.chart); }
            }
          },
          tooltip: {
            enabled: !!predState.showChartTooltip,
            backgroundColor: "rgba(15, 23, 42, 0.92)",
            padding: 8,
            cornerRadius: 6,
            filter: function (tooltipItem) {
              return !predState.isLocked || tooltipItem.datasetIndex === 0;
            },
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
              if (c.datasetIndex >= 1) {
                return false;
              }
              // 2026-12-02: 과거 실거래 곡선(datasetIndex === 0) 픽셀 충돌 방지 기반 주요 지점 숫자 레이블 표시
              var chart = c.chart;
              var area = chart && chart.chartArea;
              if (!area || !chart.scales || !chart.scales.x || !chart.scales.y) return false;
              var cacheKey = Math.round(area.width) + "x" + Math.round(area.height);
              if (chart.$histLabelKey !== cacheKey) {
                chart.$histLabelKey = cacheKey;
                var xs = chart.scales.x;
                var ys = chart.scales.y;
                var validPts = [];
                var maxIdx = -1, minIdx = -1;
                for (var hi = 0; hi < histValues.length; hi++) {
                  var hv = histValues[hi];
                  if (hv !== null && isFinite(hv)) {
                    validPts.push({ idx: hi, val: hv, px: xs.getPixelForValue(hi), py: ys.getPixelForValue(hv) });
                    if (maxIdx === -1 || hv > histValues[maxIdx]) maxIdx = hi;
                    if (minIdx === -1 || hv < histValues[minIdx]) minIdx = hi;
                  }
                }
                var accepted = [];
                var acceptedSet = Object.create(null);
                var tryAccept = function (pt) {
                  if (!pt || acceptedSet[pt.idx]) return;
                  for (var ai = 0; ai < accepted.length; ai++) {
                    var dx = Math.abs(pt.px - accepted[ai].px);
                    var dy = Math.abs(pt.py - accepted[ai].py);
                    var minDx = isMobChart ? 52 : 44;
                    if (dx < minDx || (dx < minDx + 14 && dy < 20)) return;
                  }
                  accepted.push(pt);
                  acceptedSet[pt.idx] = true;
                };
                if (validPts.length > 0) {
                  // 우선순위: 최신 거래점 -> 최고점 -> 최저점 -> 첫 거래점 -> 나머지 균등 배치
                  tryAccept(validPts[validPts.length - 1]);
                  for (var p1 = 0; p1 < validPts.length; p1++) {
                    if (validPts[p1].idx === maxIdx) tryAccept(validPts[p1]);
                  }
                  for (var p2 = 0; p2 < validPts.length; p2++) {
                    if (validPts[p2].idx === minIdx) tryAccept(validPts[p2]);
                  }
                  tryAccept(validPts[0]);
                  for (var p3 = 1; p3 < validPts.length - 1; p3++) {
                    tryAccept(validPts[p3]);
                  }
                }
                chart.$histLabelSet = acceptedSet;
              }
              return Boolean(chart.$histLabelSet && chart.$histLabelSet[c.dataIndex]);
            },
            formatter: function (v, c) {
              if (v === null || v === undefined) return "";
              if (c.datasetIndex >= 1 && predState.isLocked) return "?.?" + unitSuffix;
              var priceStr = (trade === "wolse" ? Math.round(v) : Number(v).toFixed(1)) + unitSuffix;
              if (c.datasetIndex === 0) return priceStr;
              var dtStr = branchDates[c.datasetIndex] || "";
              return dtStr ? priceStr + " (" + dtStr + ")" : priceStr;
            },
            align: function (c) {
              return c.datasetIndex === 0 ? "top" : "right";
            },
            anchor: "end",
            offset: function (c) {
              return c.datasetIndex === 0 ? 3 : 5;
            },
            clip: false,
            font: function (c) {
              if (isMobChart) {
                return c.datasetIndex === 0
                  ? { size: 9, weight: "600" }
                  : { size: 9.5, weight: "700" };
              }
              return c.datasetIndex === 0
                ? { size: 10.5, weight: "600" }
                : { size: 11.5, weight: "700" };
            },
            color: function (c) {
              if (c.datasetIndex === 0) return "#475569";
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
      titleMap[trade] + " 시세 추이 및 7년 시나리오 예측";

    var yearlyStripEl = document.getElementById("predYearlyStrip");

    // 2026-12-06: 잠금 상태에서는 실제 예측 가격·도달시점·근거·지표를 DOM에 아예 삽입하지 않음 (F12 CSS 블러 제거 우회 차단)
    if (predState.isLocked) {
      var lockedCardsWrap = document.getElementById("predScenarioCards");
      if (lockedCardsWrap) {
        lockedCardsWrap.removeAttribute("role");
        lockedCardsWrap.innerHTML = [
          "<div class='predRecentDealCard'><span class='predScContent'><span class='predScLabel'>최근 거래</span><strong class='predScPrice'>-</strong><span class='predScSub'>열람 시 표시</span></span></div>",
          "<div class='predScenarioCard is-cur is-selected'><span class='predScRadio' aria-hidden='true'></span><span class='predScContent'><span class='predScLabel'>현재 적정가</span><strong class='predScPrice'>• • •억</strong><span class='predScSub'>예측 시점 비공개</span></span></div>",
          "<div class='predScenarioCard is-opt'><span class='predScRadio' aria-hidden='true'></span><span class='predScContent'><span class='predScLabel'>상승장 가정</span><strong class='predScPrice'>• • •억</strong><span class='predScSub'>예측 시점 비공개</span></span></div>",
          "<div class='predScenarioCard is-pes'><span class='predScRadio' aria-hidden='true'></span><span class='predScContent'><span class='predScLabel'>조정장 가정</span><strong class='predScPrice'>• • •억</strong><span class='predScSub'>예측 시점 비공개</span></span></div>"
        ].join("");
      }
      if (yearlyStripEl) {
        yearlyStripEl.innerHTML = [
          "<div class='predYearlyHeader'><span>연도별 예측 (향후 7년)</span><span class='predYearlyTag'>1~3년 실선 · 4~5년 점선 · 6~7년 연한점선</span></div>",
          "<div class='predYearlyGrid'>",
          ["2027", "2028", "2029", "2030", "2031", "2032", "2033"].map(function (yr, idx) {
            var cls = idx < 3 ? "is-solid" : (idx < 5 ? "is-dashed" : "is-light");
            return "<div class='predYearlyCell " + cls + "'><span class='predYrLabel'>" + yr + "년</span><strong class='predYrVal'>• •억</strong><span class='predYrPct'>비공개</span></div>";
          }).join(""),
          "</div>"
        ].join("");
      }
      var lockedEvBox = document.getElementById("predEvidenceBox");
      if (lockedEvBox) {
        lockedEvBox.innerHTML = [
          "<div class='predEvHeader'><strong><i class='fa-solid fa-circle-info'></i> 가격예측 산출 이유</strong></div>",
          "<ul class='predEvList'>",
          "  <li>가격예측 보기 클릭 시 해당 평형의 시나리오별 산출 근거와 예상 도달 시점이 공개됩니다.</li>",
          "  <li>입지/생활 점수(GLI), 지역 수급/전세(BIZ), 거시 금리 및 통화량 지표가 함께 제공됩니다.</li>",
          "  <li>교차검증 시세 적합도 및 1년 백테스트 오차율 검증 결과를 확인할 수 있습니다.</li>",
          "</ul>",
          "<div class='predEvMetricsGrid'>",
          "  <div class='predEvMetric'><span>예상 도달 시점</span><strong>비공개</strong></div>",
          "  <div class='predEvMetric'><span>입지/생활 점수 (GLI)</span><strong>비공개</strong></div>",
          "  <div class='predEvMetric'><span>지역 수급/전세 (BIZ)</span><strong>비공개</strong></div>",
          "  <div class='predEvMetric'><span>거시 금리 / 통화량</span><strong>비공개</strong></div>",
          "  <div class='predEvMetric'><span>상승 동력 / 하방 방어</span><strong>비공개</strong></div>",
          "  <div class='predEvMetric'><span>소득 대비 집값 / 저평가</span><strong>비공개</strong></div>",
          "</div>",
          "<div class='predEvBadges'><span class='predEvR2'>시세 적합도(교차검증) --.-%</span><span class='predEvBt12'>1년 백테스트 --.-%</span></div>"
        ].join("");
      }
      return;
    }

    var fmtCardPrice = function (key) {
      if (trade === "sales") return sc.sales[key].total_eok.toFixed(2) + "억";
      if (trade === "jeonse") return sc.jeonse[key].total_eok.toFixed(2) + "억";
      return "보 " + (sc.wolse[key].deposit_man / 10000).toFixed(1) + "억 / 월 " + sc.wolse[key].monthly_man.toLocaleString() + "만";
    };

    var fmtTargetDateKo = function (raw) {
      if (!raw || raw === "-") return "산정 불가";
      var dm = String(raw).match(/^(\d{4})-(\d{2})$/);
      if (dm) return dm[1] + "년 " + Number(dm[2]) + "월";
      return String(raw);
    };

    var fmtSub = function (key) {
      var tdRaw = resolveScenarioTargetDate(predState.payload, typeObj, key);
      var tdLabel = fmtTargetDateKo(tdRaw);
      if (trade === "sales") {
        var item = sc.sales[key];
        var sign = item.change_pct >= 0 ? "+" : "";
        return sign + item.change_pct + "%, 도달 " + tdLabel;
      }
      if (trade === "jeonse") return "전세가율 " + sc.jeonse.ratio_used_pct + "%, " + tdLabel;
      return "전환율 " + sc.wolse.conversion_rate_pct + "%, " + tdLabel;
    };

    // 2026-12-02: B안 시나리오 워딩(현재 적정가 / 상승장 가정 / 조정장 가정) 및 교차검증·1년 백테스트 이중 배지
    var defs = [
      { key: "current", label: "현재 적정가", cls: "is-cur" },
      { key: "optimistic", label: "상승장 가정", cls: "is-opt" },
      { key: "pessimistic", label: "조정장 가정", cls: "is-pes" }
    ];

    var recentPrice = null;
    var recentYear = 0, recentMonth = 0, recentDay = 0;
    var sourceItem = predState.recentTradeSource;
    if (trade === "sales" && predState.recentTransaction) {
      recentPrice = Number(String(predState.recentTransaction.priceMan || "").replace(/,/g, "").trim());
      recentYear = Number(predState.recentTransaction.year);
      recentMonth = Number(predState.recentTransaction.month);
      recentDay = Number(predState.recentTransaction.day);
    } else if (trade !== "wolse" && sourceItem) {
      var sourceAreas = String(sourceItem.area_info || "").split(",");
      var areaIdx = Number(typeObj.area_idx);
      var info = trade === "jeonse" ? sourceItem.rent_info : sourceItem.sales_info;
      if (Number.isInteger(areaIdx) && areaIdx >= 0 &&
          String(sourceAreas[areaIdx] || "").trim() === String(typeObj.pyung_type || "").trim() &&
          typeof info === "string") {
        var entry = info.split(",")[areaIdx] || "";
        var priceMatch = entry.match(/^\s*(\d+(?:\.\d+)?)\s*억/);
        var dateMatch = entry.match(/(\d{4})-(\d{2})-(\d{2})/);
        if (priceMatch) recentPrice = Math.round(Number(priceMatch[1]) * 100000000) / 10000;
        if (dateMatch) {
          recentYear = Number(dateMatch[1]);
          recentMonth = Number(dateMatch[2]);
          recentDay = Number(dateMatch[3]);
        }
      }
    }
    var recentDateText = "거래일 확인 불가";
    var recentDate = new Date(Date.UTC(recentYear, recentMonth - 1, recentDay));
    if (recentYear >= 1000 && recentDate.getUTCFullYear() === recentYear &&
        recentDate.getUTCMonth() === recentMonth - 1 && recentDate.getUTCDate() === recentDay) {
      recentDateText = recentYear + "." + String(recentMonth).padStart(2, "0") + "." + String(recentDay).padStart(2, "0");
    }
    var recentPriceText = "거래 정보 없음";
    if (isFinite(recentPrice) && recentPrice > 0) {
      var eok = Math.floor(recentPrice / 10000);
      var man = recentPrice - eok * 10000;
      recentPriceText = (eok ? eok.toLocaleString() + "억" : "") +
        (man ? (eok ? " " : "") + man.toLocaleString("ko-KR", { maximumFractionDigits: 6 }) + "만" : "");
    }

    var cardsWrap = document.getElementById("predScenarioCards");
    cardsWrap.setAttribute("role", "radiogroup");
    cardsWrap.innerHTML = [
      "<div class='predRecentDealCard'>",
      "  <span class='predScContent'>",
      "    <span class='predScLabel'>최근 거래</span>",
      "    <strong class='predScPrice'>" + recentPriceText + "</strong>",
      "    <span class='predScSub'>" + recentDateText + "</span>",
      "  </span>",
      "</div>"
    ].join("") + defs.map(function (d) {
      var isSel = predState.activeScenario === d.key;
      var activeCls = isSel ? " is-selected" : "";
      return [
        "<button type='button' role='radio' aria-checked='" + (isSel ? "true" : "false") + "' class='predScenarioCard " + d.cls + activeCls + "' data-sc='" + d.key + "'>",
        "  <span class='predScRadio' aria-hidden='true'></span>",
        "  <span class='predScContent'>",
        "    <span class='predScLabel'>" + d.label + "</span>",
        "    <strong class='predScPrice'>" + fmtCardPrice(d.key) + "</strong>",
        "    <span class='predScSub'>" + fmtSub(d.key) + "</span>",
        "  </span>",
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
    var scLabelKo = activeScKey === "optimistic" ? "상승장 가정 산출 이유" : (activeScKey === "pessimistic" ? "조정장 가정 산출 이유" : "현재 적정가 산출 이유");
    var scShortKo = activeScKey === "optimistic" ? "상승장 가정" : (activeScKey === "pessimistic" ? "조정장 가정" : "현재 적정가");

    // 2026-12-21: 7년 연도별 예측 스트립 렌더링
    var yfData = resolveYearlyForecast(predState.payload, typeObj);
    if (yearlyStripEl && yfData && Array.isArray(yfData.years)) {
      var tradeArr = (yfData[trade] && yfData[trade][activeScKey]) || (yfData.sales && yfData.sales[activeScKey]) || [];
      var baseCompareVal = 0;
      if (trade === "sales") baseCompareVal = Number((sc.sales && sc.sales.latest_eok) || 0);
      else if (trade === "jeonse") baseCompareVal = Number((sc.jeonse && sc.jeonse.current && sc.jeonse.current.total_eok) || 0);
      else baseCompareVal = Number((sc.wolse && sc.wolse.current && sc.wolse.current.monthly_man) || 0);

      var activeTdRaw = resolveScenarioTargetDate(predState.payload, typeObj, activeScKey);
      var activeSolidUntilYr = yfData.years[2] || 2029;
      var tdMatch = String(activeTdRaw || "").match(/^(\d{4})-(\d{2})$/);
      if (tdMatch) {
        var tdYr = parseInt(tdMatch[1], 10);
        if (tdYr > activeSolidUntilYr) activeSolidUntilYr = Math.min(yfData.years[4] || 2031, tdYr);
      }

      var mfMeta = yfData.moneyflow || {};
      var mfTagText = mfMeta.status
        ? ("통화량 기준: " + mfMeta.status + (mfMeta.gap_pct !== null && mfMeta.gap_pct !== undefined ? " (" + (mfMeta.gap_pct >= 0 ? "+" : "") + mfMeta.gap_pct + "%)" : ""))
        : "1~3년 실선 · 4~5년 점선 · 6~7년 연한점선";

      yearlyStripEl.innerHTML = [
        "<div class='predYearlyHeader'>",
        "  <span><strong>" + scShortKo + "</strong> 연도별 예상가 (7년)</span>",
        "  <span class='predYearlyTag'>" + mfTagText + "</span>",
        "</div>",
        "<div class='predYearlyGrid'>",
        yfData.years.slice(0, 7).map(function (yr, idx) {
          var val = Number(tradeArr[idx] || 0);
          var valText = trade === "wolse" ? (Math.round(val).toLocaleString() + "만") : (val.toFixed(1) + "억");
          var pctStr = "-";
          var pctCls = "";
          if (baseCompareVal > 0 && val > 0) {
            var diffP = ((val / baseCompareVal) - 1) * 100;
            pctStr = (diffP >= 0 ? "+" : "") + diffP.toFixed(1) + "%";
            pctCls = diffP > 0.2 ? "is-up" : (diffP < -0.2 ? "is-dn" : "");
          }
          var tierCls = (yr <= activeSolidUntilYr) ? "is-solid" : (idx < 5 ? "is-dashed" : "is-light");
          var scCls = activeScKey === "optimistic" ? "is-opt" : (activeScKey === "pessimistic" ? "is-pes" : "is-cur");
          return [
            "<div class='predYearlyCell " + tierCls + " " + scCls + "'>",
            "  <span class='predYrLabel'>" + yr + "년</span>",
            "  <strong class='predYrVal'>" + valText + "</strong>",
            "  <span class='predYrPct " + pctCls + "'>" + pctStr + "</span>",
            "</div>"
          ].join("");
        }).join(""),
        "</div>"
      ].join("");
    }
    var rationaleRaw = r[activeScKey] || "";
    var formatRationaleBulletsHtml = function (rawText) {
      var items = [];
      if (Array.isArray(rawText)) {
        items = rawText;
      } else {
        var str = String(rawText || "").trim();
        if (str.indexOf("\n") >= 0) {
          items = str.split(/\r?\n/);
        } else if (str) {
          // 구버전 단락형 문자열도 자연스럽게 개조식 불릿으로 분리 (iOS 구버전 Safari lookbehind 미지원 대응)
          items = str.replace(/\.\s+/g, ".\n").split(/\n+/).filter(Boolean);
        }
      }
      var clean = items
        .map(function (s) {
          return String(s || "")
            .replace(/^[\s•·\-*]+/, "")
            .replace(/축소·거래/g, "축소, 거래")
            .replace(/\s+·\s+/g, ", ")
            .replace(/·/g, "/")
            .trim();
        })
        .filter(Boolean);
      if (!clean.length) return "";
      return "<ul class='predEvList'>" + clean.map(function (line) {
        var ci = line.indexOf(":");
        if (ci > 0 && ci <= 14) {
          return "<li><strong>" + line.slice(0, ci) + "</strong>: " + line.slice(ci + 1).trim() + "</li>";
        }
        return "<li>" + line + "</li>";
      }).join("") + "</ul>";
    };
    var rationaleHtml = formatRationaleBulletsHtml(rationaleRaw);

    var divVal = m.divergence_pct !== undefined ? Number(m.divergence_pct) : 50;
    var divHint = divVal >= 55 ? "저평가 쪽" : (divVal <= 45 ? "다소 높은 편" : "적정 수준");
    var ageVal = Number(m.age_size_correction_man || 0);
    var shiftVal = Number(m.region_supply_shift_man || 0);
    var activeTargetDateRaw = resolveScenarioTargetDate(predState.payload, typeObj, activeScKey);
    var activeTargetDateKo = fmtTargetDateKo(activeTargetDateRaw);
    var activeAlreadyReached = Boolean(
      sc.sales && sc.sales[activeScKey] && (
        sc.sales[activeScKey].target_date === "도달완료" ||
        (Number(sc.sales.latest_eok || 0) > 0 && Number(sc.sales[activeScKey].total_eok || 0) <= Number(sc.sales.latest_eok || 0))
      )
    );
    var activeInterval = sc.sales && sc.sales.current && sc.sales.current.date_interval ? sc.sales.current.date_interval : "";

    var mapeVal = (m.mape_pct !== null && m.mape_pct !== undefined && isFinite(Number(m.mape_pct)))
      ? Number(m.mape_pct)
      : ((m.std_err_man && sc.sales && sc.sales.latest_unit_man > 0)
        ? Number(Math.max(0.5, Math.min(50.0, (Number(m.std_err_man) * 0.8 / Number(sc.sales.latest_unit_man)) * 100)).toFixed(1))
        : null);
    var fitVal = (m.price_fit_pct !== null && m.price_fit_pct !== undefined && isFinite(Number(m.price_fit_pct)))
      ? Number(m.price_fit_pct)
      : (mapeVal !== null ? Number(Math.max(50.0, Math.min(99.5, 100 - mapeVal)).toFixed(1)) : null);
    var fitBadgeText = (fitVal !== null && mapeVal !== null)
      ? ("시세 적합도(교차검증) " + fitVal.toFixed(1) + "% (오차 ±" + mapeVal.toFixed(1) + "%)")
      : "시세 적합도 산출 중";

    var bt12BadgeHtml = "";
    if (m.bt12_fit_pct !== null && m.bt12_fit_pct !== undefined && isFinite(Number(m.bt12_fit_pct)) && m.bt12_mape_pct !== null && m.bt12_mape_pct !== undefined) {
      bt12BadgeHtml = "<span class='predEvBt12'>1년 백테스트 " + Number(m.bt12_fit_pct).toFixed(1) + "% (오차 ±" + Number(m.bt12_mape_pct).toFixed(1) + "%)</span>";
    }

    var evidenceBox = document.getElementById("predEvidenceBox");
    evidenceBox.innerHTML = [
      "<div class='predEvHeader'>",
      "  <strong><i class='fa-solid fa-circle-info'></i> " + scLabelKo + "</strong>",
      "</div>",
      rationaleHtml,
      "<p class='predEvGuide'>※ 왼쪽 빨간 선은 실제 거래 가격이며, 오른쪽 3개 곡선은 향후 7년(단기 1~3년 진한 선 → 중기 4~5년 중간 선 → 장기 6~7년 연한 선) 예상 시세 흐름입니다. (좌우 확대·이동 가능)</p>",
      "<div class='predEvMetricsGrid'>",
      "  <div class='predEvMetric'><span>예상 도달 시점</span><strong>" + activeTargetDateKo + (activeAlreadyReached ? " (기 도달)" : (activeScKey === "current" && activeInterval ? " (" + activeInterval + ")" : "")) + "</strong></div>",
      "  <div class='predEvMetric'><span>입지/생활 점수 (GLI)</span><strong>" + (m.gli_score || "-") + "점 (1점당 " + (m.price_per_gli_point || "-") + "만/평)</strong></div>",
      "  <div class='predEvMetric'><span>지역 수급/전세 (BIZ)</span><strong>공급 " + (m.biz_supply_score !== undefined ? m.biz_supply_score : "-") + "점, 전세 " + (m.biz_jeonse_score !== undefined ? m.biz_jeonse_score : "-") + "점</strong></div>",
      "  <div class='predEvMetric'><span>거시 금리 / 통화량</span><strong>금리 " + (m.bok_interest_pct !== undefined ? m.bok_interest_pct + "%" : "-") + ", M2 " + (m.bok_m2_yoy_pct !== undefined ? (m.bok_m2_yoy_pct >= 0 ? "+" : "") + m.bok_m2_yoy_pct + "%" : "-") + "</strong></div>",
      "  <div class='predEvMetric'><span>상승 동력 / 하방 방어</span><strong>상승 " + (m.upside_index !== undefined ? m.upside_index + "점" : "-") + " / 방어 " + (m.defense_pct !== undefined ? m.defense_pct + "%" : "-") + "</strong></div>",
      "  <div class='predEvMetric'><span>소득 대비 집값 / 저평가</span><strong>PIR " + (m.biz_pir !== undefined ? m.biz_pir + "배" : "-") + ", " + divHint + "(" + divVal + "%)</strong></div>",
      "</div>",
      "<div class='predEvBadges'><span class='predEvR2'>" + fitBadgeText + "</span>" + bt12BadgeHtml + "</div>",
      "<p class='predEvDisclaimer' style='margin:8px 0 0;font-size:12px;line-height:1.5;color:#334155;font-weight:700;'><strong>※ 유의사항: 단기(1~3년, 진한 선)는 입지(GLI)·지역 수급(BIZ)·현재 금리 기반 추정이며, 중기(4~5년, 중간 선) 및 장기(6~7년, 연한 선) 구간은 한국 총통화량(MoneyFlow) 장기 회귀 추세를 반영한 참고 시뮬레이션입니다. 예측 기간이 길어질수록 금리·정책·공급 변화에 따른 오차 범위가 커질 수 있으며, 모든 수치는 단순 참고용으로 최종 매수/매도 및 투자 판단에 대한 책임은 이용자 본인에게 있습니다.</strong></p>"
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

  window.launchPricePredictionModal = async function (complexCode, areaIdx, areaLabel, opts) {
    opts = opts || {};
    ensureModalDom();
    var overlay = document.getElementById("pricePredictionModal");
    var titleEl = document.getElementById("predModalTitle");
    var modeTag = document.getElementById("predModalModeTag");

    if (predModalCloseTimer) {
      clearTimeout(predModalCloseTimer);
      predModalCloseTimer = null;
    }

    predState.isSharedView = Boolean(opts && opts.fromSharedLink);
    predState.isSingleAreaMode = Boolean(opts && opts.singleAreaMode);
    predState.shareContext = (opts && opts.shareContext) ? opts.shareContext : null;
    predState.recentTransaction = opts.recentTransaction || null;
    predState.recentTradeSource = findPredictionSourceItem(complexCode, opts);
    var freeBanner = document.getElementById("predFreeShareBanner");
    if (freeBanner) {
      freeBanner.style.display = predState.isSharedView ? "flex" : "none";
    }
    setPredLockState(false);

    predState.selectedAreaIdx = Number(areaIdx) || 0;
    predState.activeTrade = "sales";
    predState.activeScenario = "current";

    // 탭 UI 초기화
    var tabBtns = overlay.querySelectorAll(".predTradeTab");
    for (var i = 0; i < tabBtns.length; i++) {
      tabBtns[i].classList.toggle("is-active", tabBtns[i].getAttribute("data-trade") === "sales");
    }

    // 2026-12-03: 탭 즉시 모달을 아래에서 위로 슬라이드 업(0ms 지연) — 네트워크 로딩 대기 전에 애니메이션 즉시 시작
    var quickName = (opts && opts.aptName) ? String(opts.aptName) : "";
    var quickSource = (opts && opts.rankingData && Array.isArray(opts.rankingData.data))
      ? opts.rankingData.data
      : ((typeof aptData !== "undefined" && aptData && Array.isArray(aptData.data)) ? aptData.data : null);
    if (!quickName && quickSource) {
      for (var qi = 0; qi < quickSource.length; qi++) {
        if (String(quickSource[qi]["검색코드"] || "") === String(complexCode)) {
          quickName = String(quickSource[qi]["아파트명"] || "");
          break;
        }
      }
    }
    titleEl.textContent = (quickName ? quickName + " " : "") + "가격예측 분석";
    if (modeTag) {
      modeTag.textContent = "";
      modeTag.style.display = "none";
    }

    var isMobileOpen = window.matchMedia && window.matchMedia("(max-width: 860px)").matches;
    var needsAsyncLoad = Boolean(window.PREDICTION_API_BASE) || !cachedBizMap || !cachedMacroInfo;
    if (needsAsyncLoad) {
      var cardsWrapInit = document.getElementById("predScenarioCards");
      var evBoxInit = document.getElementById("predEvidenceBox");
      if (cardsWrapInit) cardsWrapInit.innerHTML = "";
      if (evBoxInit) evBoxInit.innerHTML = "<div class='predLoadingState'><span class='spinner-border spinner-border-sm text-secondary'></span><span>가격예측 데이터를 분석하는 중입니다...</span></div>";
    }

    overlay.classList.add("is-open");
    resetPredDetailAccordion();
    resetPredModalScroll();
    // 강제 리플로우 후 다음 프레임에 is-visible 추가 -> CSS translateY(100%) -> 0 슬라이드업 확실히 트리거
    void overlay.offsetHeight;
    requestAnimationFrame(function () {
      overlay.classList.add("is-visible");
    });

    // Back 버튼으로 예측 모달만 닫을 수 있도록 히스토리 상태 푸시
    try {
      predModalHistoryToken = "pred_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
      var curHistState = history.state && typeof history.state === "object" ? history.state : {};
      var predHistState = Object.assign({}, curHistState, {
        pricePredictionModalOpen: true,
        pricePredictionModalToken: predModalHistoryToken
      });
      delete predHistState.modal;
      history.pushState(predHistState, "", "");
      var hasPredUserAct = !(navigator && navigator.userActivation && navigator.userActivation.hasBeenActive === false);
      if (!hasPredUserAct) {
        predPendingUserActivatedState = predHistState;
      }
    } catch (e) {}

    var payload = null;
    predState.isPreviewMode = false;

    try {
      if (window.PREDICTION_API_BASE) {
        payload = await fetchPredictionFromSecureApi(complexCode);
      }
    } catch (err) {
      if (err && err.message === "AUTH_REQUIRED") {
        closePricePredictionModal(false);
        if (typeof showLogin === "function") showLogin();
        return;
      }
      if (err && err.message === "PAYMENT_REQUIRED") {
        closePricePredictionModal(false);
        if (typeof toastr !== "undefined") toastr.warning("유료 구독 회원 전용 가격예측 분석입니다.");
        return;
      }
      console.warn("[PricePrediction] API fetch fallback:", err);
    }

    if (!payload) {
      await ensureBizAndMacroLoaded();
      payload = buildLocalPreviewPayload(complexCode, areaIdx, opts);
      predState.isPreviewMode = true;
    }

    // 비동기 로딩 중 사용자가 이미 모달을 닫았으면 중단
    if (!overlay.classList.contains("is-open")) return;

    if (!payload) {
      closePricePredictionModal(false);
      if (opts.matchedArea && typeof opts.onMatchedAreaUnavailable === "function") opts.onMatchedAreaUnavailable();
      if (typeof toastr !== "undefined") {
        toastr.info("해당 단지의 가격예측 데이터를 아직 준비 중입니다.");
      }
      return;
    }

    // 2026-12-04: 실거래가(Price) 등에서 전용면적(㎡) 및 평형을 넘긴 경우 가장 근접한 1개 평형 자동 매칭
    if (opts.matchedArea) {
      var matchedType = Array.isArray(payload.types) ? payload.types.find(function (type) {
        return Number(type.area_idx) === opts.matchedArea.areaIdx &&
          type.pyung_type === opts.matchedArea.areaLabel;
      }) : null;
      if (!matchedType) {
        closePricePredictionModal(false);
        if (typeof opts.onMatchedAreaUnavailable === "function") opts.onMatchedAreaUnavailable();
        if (typeof toastr !== "undefined") toastr.info("연결 가능한 가격예측 평형이 없습니다.");
        return;
      }
      matchedType.excl_m2 = opts.matchedArea.exclusiveM2;
      matchedType.supply_m2 = opts.matchedArea.supplyM2;
      matchedType.floorplan_id = opts.matchedArea.floorplanId;
      matchedType.area_info_unverified = !opts.matchedArea.floorplanId;
      predState.selectedAreaIdx = matchedType.area_idx;
    } else if (opts && (Number(opts.targetAreaM) > 0 || Number(opts.targetPyung) > 0) && Array.isArray(payload.types) && payload.types.length > 0) {
      var wantM = Number(opts.targetAreaM || 0);
      var wantPy = Number(opts.targetPyung || 0);
      var bestIdx = payload.types[0].area_idx;
      var bestScore = Infinity;
      for (var ti = 0; ti < payload.types.length; ti++) {
        var tItem = payload.types[ti];
        var em = Number(tItem.excl_m2 || 0);
        var py = Number(tItem.pyung || 0);
        var score = Infinity;
        if (wantM > 0 && em > 0) {
          score = Math.abs(em - wantM) + (wantPy > 0 && py > 0 ? Math.abs(py - wantPy) * 0.25 : 0);
        } else if (wantPy > 0 && py > 0) {
          score = Math.abs(py - wantPy) * 3.3058;
        }
        if (score < bestScore) {
          bestScore = score;
          bestIdx = tItem.area_idx;
        }
      }
      predState.selectedAreaIdx = bestIdx;
    } else if (areaLabel && Array.isArray(payload.types) && payload.types.length > 0) {
      var targetLabelStr = String(areaLabel).trim();
      var exactLabelType = payload.types.find(function (t) {
        return String(t.pyung_type || "").trim() === targetLabelStr;
      });
      if (exactLabelType) {
        predState.selectedAreaIdx = exactLabelType.area_idx;
      }
    }

    predState.payload = payload;
    titleEl.textContent = (payload.complex_name || "") + " 가격예측 분석";

    // 2026-12-06: 모달 진입 시 조회권을 자동 차감하지 않고, 미열람 평형은 핵심 예측 영역만 블러 + '가격예측 보기' 버튼 표시
    var shouldLock = !isCurrentAreaUnlocked();
    predState.isLocked = shouldLock;
    if (window.PredTicketManager) {
      window.PredTicketManager.updateAllTicketBadges();
    }

    renderAreaSelector();
    // 모바일에서는 360ms 슬라이드업 완료 후 3D iframe을 마운트해 프레임 드랍 방지
    renderLeftPanel(isMobileOpen ? 360 : 0);
    renderRightPanel();
    setPredLockState(shouldLock, true);
    resetPredModalScroll();
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(function () {
        resetPredModalScroll();
      });
    }
  };

  // 2026-12-06: 지인 접속(+3회 충전) 또는 로그인/타이머 갱신 시 잠금 게이트 UI 실시간 갱신 (자동 차감 없이 사용자 선택 존중)
  window.onPredTicketRecharged = function () {
    var overlay = document.getElementById("pricePredictionModal");
    if (!overlay || !overlay.classList.contains("is-open") || !predState.payload) return;
    setPredLockState(!isCurrentAreaUnlocked());
    renderAreaSelector();
  };

  if (typeof window !== "undefined") {
    window.addEventListener("predTicketUpdated", function () {
      var overlay = document.getElementById("pricePredictionModal");
      if (!overlay || !overlay.classList.contains("is-open") || !predState.payload) return;
      setPredLockState(!isCurrentAreaUnlocked());
      renderAreaSelector();
    });
  }

  // 2026-12-03: 페이지 로드 유휴 시점에 BIZ/거시 데이터를 미리 캐싱해 첫 클릭 지연 제거
  if (typeof window !== "undefined") {
    window.addEventListener("load", function () {
      setTimeout(function () {
        ensureBizAndMacroLoaded().catch(function () {});
      }, 1600);
    });
  }

  // 2026-12-02: 3D 평면도 iframe에서 WebGL 스냅샷 이미지 획득 (웹: 라이브 iframe 즉시 캡처 / 모바일: 숨김 iframe 임시 렌더 후 제거)
  function capture3dFloorplanSnapshot(cpxCode, pyungType, floorplanId) {
    return new Promise(function (resolve) {
      var requestFromIframe = function (iframeEl, onDone) {
        if (!iframeEl || !iframeEl.contentWindow) { onDone(null); return; }
        var reqId = "snap_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
        var settled = false;
        var timer = setTimeout(function () {
          if (settled) return;
          settled = true;
          window.removeEventListener("message", onMsg);
          onDone(null);
        }, 2500);
        var onMsg = function (ev) {
          if (!ev.data || ev.data.type !== "RESPONSE_3D_SNAPSHOT" || ev.data.reqId !== reqId) return;
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          window.removeEventListener("message", onMsg);
          var url = ev.data.dataUrl || "";
          if (!url || url.length < 100) { onDone(null); return; }
          var img = new Image();
          img.onload = function () { onDone(img); };
          img.onerror = function () { onDone(null); };
          img.src = url;
        };
        window.addEventListener("message", onMsg);
        try {
          iframeEl.contentWindow.postMessage({ type: "REQUEST_3D_SNAPSHOT", reqId: reqId }, "*");
        } catch (e) {
          clearTimeout(timer);
          window.removeEventListener("message", onMsg);
          onDone(null);
        }
      };

      // 1) 웹에서 이미 로드된 3D 평면도 iframe이 있으면 즉시 스냅샷 요청
      var liveIframe = document.querySelector("#pred3dViewport iframe.pred3dIframe");
      if (liveIframe && liveIframe.contentWindow) {
        requestFromIframe(liveIframe, resolve);
        return;
      }

      // 2) 모바일 등 3D iframe이 없는 경우: 카탈로그 확인 후 임시 숨김 iframe으로 3D 모델 렌더 후 스냅샷
      if (!cpxCode) {
        resolve(null);
        return;
      }
      ensurePredFloorplanCatalog().then(function (map) {
        var cpx = map && map[cpxCode] ? map[cpxCode] : null;
        if (!cpx || !Array.isArray(cpx.types) || cpx.types.length === 0) {
          resolve(null);
          return;
        }
        var matchedTid = floorplanId || resolvePredFloorplanType(cpx.types, pyungType);
        var tmpIframe = document.createElement("iframe");
        tmpIframe.style.cssText = "position:fixed; left:-9999px; top:0; width:550px; height:360px; border:none; opacity:0; pointer-events:none;";
        tmpIframe.src = getFloorplanBasePath() + "?code=" + encodeURIComponent(cpxCode) + "&type=" + encodeURIComponent(matchedTid) + "&embed=1";

        var cleanup = function (img) {
          window.removeEventListener("message", onReady);
          clearTimeout(readyTimer);
          if (tmpIframe.parentNode) tmpIframe.parentNode.removeChild(tmpIframe);
          resolve(img);
        };
        var fired = false;
        var triggerSnap = function () {
          if (fired) return;
          fired = true;
          requestFromIframe(tmpIframe, cleanup);
        };
        var onReady = function (ev) {
          if (ev.source === tmpIframe.contentWindow && ev.data && ev.data.type === "FLOORPLAN3D_READY") {
            setTimeout(triggerSnap, 120);
          }
        };
        var readyTimer = setTimeout(triggerSnap, 4200);
        window.addEventListener("message", onReady);
        document.body.appendChild(tmpIframe);
      }).catch(function () {
        resolve(null);
      });
    });
  }

  // 2026-12-02: 웹 모달 DOM 그대로 오프스크린 데스크톱 복제(html2canvas) -> A4 가로(1754x1240) + 3D 평면도 + 표준 워터마크
  // 2026-12-02: 웹 모달 DOM 오브젝트 사이즈·비율 그대로 유지 + 3D 평면도 포함 A4 가로(1754x1240) 캡처 (웹/모바일 동일)
  // 2026-12-02: 웹 모달 DOM 오브젝트 사이즈·비율 그대로 유지 + 3D 평면도 포함 A4 가로(1754x1240) 캡처 (웹/모바일 동일)
  // 2026-12-02: 웹 모달 DOM 오브젝트 사이즈·비율 그대로 유지 + 3D 평면도 포함 A4 가로(1754x1240) 캡처 (웹/모바일 동일)
  // 2026-12-02: 웹 모달 DOM 오브젝트 사이즈·비율 그대로 유지 + 3D 평면도 포함 A4 가로(1754x1240) 캡처 (웹/모바일 동일)
  async function capturePricePredictionA4(btnEl, captureOpts) {
    captureOpts = captureOpts || {};
    var isShareBlobMode = !!captureOpts.returnShareBlob;
    if (!predState.payload) return null;
    if (!isShareBlobMode && predState.isLocked) {
      if (typeof toastr !== "undefined") {
        toastr.info("먼저 '가격예측 보기'를 눌러 결과를 확인한 뒤 이미지를 저장해 주세요.");
      }
      return null;
    }
    var typeObj = getActiveTypeObj();
    if (!typeObj) return null;
    if (!isShareBlobMode && btnEl && btnEl.getAttribute("data-capturing") === "true") return null;
    if (typeof html2canvas !== "function") {
      if (typeof toastr !== "undefined") toastr.error("캡처 라이브러리가 로드되지 않았습니다.");
      return;
    }

    var pctEl = btnEl ? btnEl.querySelector(".pred-capture-pct") : null;
    var currentPct = 0;
    var creepTimer = null;
    var updateProgress = function (pct) {
      currentPct = Math.max(currentPct, Math.min(100, Math.round(pct)));
      if (pctEl) pctEl.textContent = currentPct + "%";
    };
    var yieldPaint = function () {
      return new Promise(function (res) {
        requestAnimationFrame(function () { setTimeout(res, 16); });
      });
    };

    if (btnEl) {
      if (pctEl) pctEl.textContent = "0%";
      btnEl.setAttribute("data-capturing", "true");
      btnEl.classList.add("is-capturing");
    }

    var stageWrap = null;
    var tempCharts = [];
    var captureSucceeded = false;
    try {
      // Pill 좌측 확장 애니메이션(0.32s)이 매끄럽게 완료된 뒤 무거운 캡처 시작
      await new Promise(function (res) { setTimeout(res, 320); });
      updateProgress(8);
      await yieldPaint();

      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      var payload = predState.payload;
      var isEnPage = (typeof currentLang !== "undefined" && currentLang === "en") ||
                     window.location.pathname.indexOf("/en/") !== -1;
      var FONT_STACK = '"Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

      // 1) 3D 평면도 WebGL 스냅샷 확보 (웹: 라이브 iframe 즉시 / 모바일: 숨김 iframe 임시 렌더)
      updateProgress(16);
      var fp3dImg = typeObj.area_info_unverified ? null
        : await capture3dFloorplanSnapshot(String(payload.complex_code || ""), typeObj.pyung_type, typeObj.floorplan_id);
      updateProgress(32);
      await yieldPaint();

      // 2) 라이브 웹 모달을 고정 데스크톱 규격(1460px) 오프스크린 스테이지로 복제 (웹/모바일 100% 동일 비율·사이즈 유지)
      var liveDialog = document.querySelector("#pricePredictionModal .predModalDialog");
      if (!liveDialog) throw new Error("예측 모달 DOM을 찾을 수 없습니다.");

      stageWrap = document.createElement("div");
      stageWrap.className = "predCaptureStage";
      stageWrap.style.cssText = "position:fixed;left:-99999px;top:0;width:1460px;background:#f8fafc;z-index:-1;pointer-events:none;";

      var cloneDialog = liveDialog.cloneNode(true);
      cloneDialog.classList.remove("is-locked", "is-core-locked");
      cloneDialog.classList.add("is-capture-clone");

      // 캡처 불필요 컨트롤 제거 (닫기 X, 크게 보기, 카메라/공유 플로팅 버튼, 미리보기/조회권/잠금 오버레이, 모바일 평형상세정보 토글)
      ["#predModalCloseBtn", "#pred3dFullBtn", "#predCaptureFab", "#predShareFab", "#predLinkShareFab", "#predShareNudge", "#predModalModeTag", "#predTicketHeaderChip", "#predFreeShareBanner", "#predUnlockGate", "#predChartBlurMask", "#predDetailToggleBtn"].forEach(function (sel) {
        var el = cloneDialog.querySelector(sel);
        if (el && el.parentNode) el.parentNode.removeChild(el);
      });

      // 네이티브 <select>를 깔끔한 텍스트 필로 치환 (html2canvas 잘림 방지)
      var cloneSelect = cloneDialog.querySelector("#predAreaSelect");
      if (cloneSelect && cloneSelect.parentNode) {
        var pill = document.createElement("span");
        pill.className = "predAreaSelect is-capture-pill";
        pill.textContent = typeObj.pyung_type || "";
        cloneSelect.parentNode.replaceChild(pill, cloneSelect);
      }

      // 3D 평면도 영역을 실제 3D 스냅샷 <img>로 교체
      var cloneVp = cloneDialog.querySelector("#pred3dViewport");
      if (cloneVp) {
        if (fp3dImg && fp3dImg.src) {
          cloneVp.innerHTML = "<img src='" + fp3dImg.src + "' style='width:100%;height:100%;object-fit:cover;display:block;' alt='3D 평면도' />";
        } else {
          cloneVp.innerHTML = "<div class='pred3dPlaceholder is-empty'><i class='fa-solid fa-cube'></i><strong>3D 평면도 준비 중</strong><span>" + (typeObj.pyung_type || "") + (typeObj.area_info_unverified ? " (상세 유형 확인 불가)" : " (전용 " + typeObj.excl_m2 + "㎡)") + "</span></div>";
        }
      }

      stageWrap.appendChild(cloneDialog);
      document.body.appendChild(stageWrap);

      // 3) 두 차트 캔버스(#predScenarioChart, #predValueChart)를 웹·모바일 100% 동일 규격(고정 데스크톱 해상도, DPR=2)으로 렌더링
      var syncChartCanvas = function (liveInst, cloneCanvasId, targetW, targetH) {
        var cCanvas = cloneDialog.querySelector("#" + cloneCanvasId);
        if (!cCanvas || !liveInst) return;
        if (typeof Chart !== "undefined" && liveInst.config) {
          // 2026-12-03: 캡처 순간에만 3배 초고해상도(devicePixelRatio:3) 오프스크린 렌더링 후 PNG <img>로 교체해 html2canvas <canvas> 열화 완전 제거
          var hiCanvas = document.createElement("canvas");
          hiCanvas.width = targetW;
          hiCanvas.height = targetH;
          hiCanvas.style.width = targetW + "px";
          hiCanvas.style.height = targetH + "px";
          var origCfg = liveInst.config;
          var clonedData = {
            labels: (origCfg.data.labels || []).slice(),
            datasets: (origCfg.data.datasets || []).map(function (ds) {
              return Object.assign({}, ds, { data: (ds.data || []).slice() });
            })
          };
          var origOpts = origCfg.options || {};
          var clonedOpts = Object.assign({}, origOpts, {
            responsive: false,
            maintainAspectRatio: false,
            animation: false,
            animations: false,
            devicePixelRatio: 3
          });
          if (cloneCanvasId === "predScenarioChart") {
            clonedOpts.layout = { padding: { top: 22, right: 112, left: 6, bottom: 2 } };
            clonedOpts.scales = {
              y: Object.assign({}, origOpts.scales && origOpts.scales.y, {
                ticks: Object.assign({}, origOpts.scales && origOpts.scales.y && origOpts.scales.y.ticks, {
                  font: { size: 11.5 }
                })
              }),
              x: Object.assign({}, origOpts.scales && origOpts.scales.x, {
                ticks: Object.assign({}, origOpts.scales && origOpts.scales.x && origOpts.scales.x.ticks, {
                  maxTicksLimit: 7,
                  font: { size: 11.5 }
                })
              })
            };
            clonedOpts.plugins = Object.assign({}, origOpts.plugins, {
              datalabels: Object.assign({}, origOpts.plugins && origOpts.plugins.datalabels, {
                font: function (c) {
                  return c.datasetIndex === 0
                    ? { size: 10.5, weight: "600" }
                    : { size: 11.5, weight: "700" };
                }
              })
            });
          }
          var pluginsArr = cloneCanvasId === "predScenarioChart"
            ? (typeof ChartDataLabels !== "undefined" ? [ChartDataLabels] : [])
            : (typeof scoreBarStylePlugin !== "undefined" ? [scoreBarStylePlugin] : []);
          var tmpCh = new Chart(hiCanvas.getContext("2d"), {
            type: origCfg.type,
            plugins: pluginsArr,
            data: clonedData,
            options: clonedOpts
          });
          var hiDataUrl = "";
          try {
            hiDataUrl = hiCanvas.toDataURL("image/png");
          } catch (_) {}
          tmpCh.destroy();

          if (hiDataUrl && hiDataUrl.length > 100 && cCanvas.parentNode) {
            var hiImg = document.createElement("img");
            hiImg.src = hiDataUrl;
            hiImg.alt = cloneCanvasId;
            hiImg.style.cssText = "width:" + targetW + "px;height:" + targetH + "px;display:block;object-fit:contain;";
            cCanvas.parentNode.replaceChild(hiImg, cCanvas);
            return new Promise(function (resolve) {
              if (hiImg.complete) { resolve(); return; }
              hiImg.onload = function () { resolve(); };
              hiImg.onerror = function () { resolve(); };
            });
          }
        } else if (liveInst.canvas && liveInst.canvas.width > 0) {
          cCanvas.width = liveInst.canvas.width;
          cCanvas.height = liveInst.canvas.height;
          cCanvas.style.width = "100%";
          cCanvas.style.height = "100%";
          var cctx = cCanvas.getContext("2d");
          cctx.drawImage(liveInst.canvas, 0, 0);
        }
        return Promise.resolve();
      };

      await Promise.all([
        syncChartCanvas(predModalChart, "predScenarioChart", 854, 300),
        syncChartCanvas(predValueChartInst, "predValueChart", 496, 185)
      ]);

      updateProgress(52);
      await new Promise(function (res) { requestAnimationFrame(function () { requestAnimationFrame(res); }); });

      // 4) 오프스크린 데스크톱 모달 전체를 오브젝트 원형 그대로 캡처 (html2canvas 진행 중 부드러운 % 상승)
      creepTimer = setInterval(function () {
        if (currentPct < 82) {
          updateProgress(currentPct + 3);
        }
      }, 180);

      var captureModalH = Math.max(cloneDialog.offsetHeight, 920);
      var capturedModal = await html2canvas(cloneDialog, {
        scale: 2,
        backgroundColor: "#f8fafc",
        useCORS: true,
        allowTaint: false,
        logging: false,
        width: 1460,
        height: captureModalH,
        windowWidth: 1460,
        windowHeight: captureModalH
      });

      if (creepTimer) {
        clearInterval(creepTimer);
        creepTimer = null;
      }
      updateProgress(86);
      await yieldPaint();

      // 5) A4 가로 규격 1.5배 고해상도(2631x1860, 297:210) 캔버스에 비율 왜곡 없이 배치 + 상/하단 표준 워터마크
      var QUALITY_SCALE = 1.5;
      var W = Math.round(1754 * QUALITY_SCALE); // 2631px
      var H = Math.round(1240 * QUALITY_SCALE); // 1860px
      var finalCanvas = document.createElement("canvas");
      finalCanvas.width = W;
      finalCanvas.height = H;
      var ctx = finalCanvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, W, H);

      var now = new Date();
      var pad2 = function (n) { return String(n).padStart(2, "0"); };
      var yyyy = String(now.getFullYear());
      var mm = pad2(now.getMonth() + 1);
      var dd = pad2(now.getDate());
      var hh = pad2(now.getHours());
      var mi = pad2(now.getMinutes());
      var ss = pad2(now.getSeconds());
      var captureDateTimeStr = yyyy + ". " + mm + ". " + dd + ". " + hh + ":" + mi + ":" + ss;

      var realScale = 1.65 * QUALITY_SCALE;
      var headerHeight = Math.round(32 * realScale);
      var footerHeight = Math.round(36 * realScale);
      var padX = Math.round(16 * realScale);

      // 상단 좌측 워터마크 ("리얼랭커스 가격 예측 분석")
      var headerTitle = isEnPage ? "RealRankus Price Forecast Analysis" : "리얼랭커스 가격 예측 분석";
      ctx.font = "600 " + (11.5 * realScale) + "px " + FONT_STACK;
      ctx.fillStyle = "#64748b";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(headerTitle, padX, Math.round(10 * realScale));

      ctx.beginPath();
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = Math.round(1.5 * QUALITY_SCALE);
      ctx.moveTo(0, headerHeight - 1);
      ctx.lineTo(W, headerHeight - 1);
      ctx.stroke();

      // 본문 영역 배경 + 캡처된 웹 모달을 원본 비율 그대로(contain) 중앙 배치
      var bodyTop = headerHeight;
      var bodyH = H - headerHeight - footerHeight;
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(0, bodyTop, W, bodyH);

      var innerPadX = Math.round(24 * QUALITY_SCALE);
      var innerPadY = Math.round(18 * QUALITY_SCALE);
      var availW = W - innerPadX * 2;
      var availH = bodyH - innerPadY * 2;
      var fitScale = Math.min(availW / capturedModal.width, availH / capturedModal.height);
      var drawW = Math.round(capturedModal.width * fitScale);
      var drawH = Math.round(capturedModal.height * fitScale);
      var drawX = Math.round((W - drawW) / 2);
      var drawY = Math.round(bodyTop + (bodyH - drawH) / 2);

      // 미세 외곽 테두리 + 본문 드로잉
      ctx.drawImage(capturedModal, drawX, drawY, drawW, drawH);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.strokeRect(drawX, drawY, drawW, drawH);

      // 하단 표준 워터마크 바 (price/index.html, radarMap.html, #baseModal 동일 규격)
      var lineY = H - footerHeight + Math.round(2 * realScale);
      ctx.beginPath();
      ctx.setLineDash([4 * realScale, 3 * realScale]);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.5;
      ctx.moveTo(padX, lineY);
      ctx.lineTo(W - padX, lineY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = (8 * realScale) + "px " + FONT_STACK;
      ctx.fillStyle = "#94a3b8";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("Captured at", padX, lineY + 7 * realScale);
      ctx.fillText(captureDateTimeStr, padX, lineY + 17 * realScale);

      var brandLabel = isEnPage ? "RealRankus" : "리얼랭커스";
      var fontBrand = "bold " + (11 * realScale) + "px " + FONT_STACK;
      var fontSep = (10 * realScale) + "px " + FONT_STACK;
      var fontDomain = (11 * realScale) + "px " + FONT_STACK;

      ctx.font = fontDomain;
      var domainWidth = ctx.measureText("realrankus.com").width;
      ctx.font = fontSep;
      var sepWidth = ctx.measureText("|").width;
      ctx.font = fontBrand;
      var brandWidth = ctx.measureText(brandLabel).width;

      var totalRightWidth = brandWidth + (4 * realScale) + sepWidth + (4 * realScale) + domainWidth;
      var rightStartX = W - padX - totalRightWidth;
      var textY = lineY + 11 * realScale;

      ctx.font = fontBrand;
      ctx.fillStyle = "#E43B46";
      ctx.fillText(brandLabel, rightStartX, textY);

      ctx.font = fontSep;
      ctx.fillStyle = "#cbd5e1";
      ctx.fillText("|", rightStartX + brandWidth + 4 * realScale, textY);

      ctx.font = fontDomain;
      ctx.fillStyle = "#64748b";
      ctx.fillText("realrankus.com", rightStartX + brandWidth + 4 * realScale + sepWidth + 4 * realScale, textY);

      // 6) 공유 카드 전용 경량 JPEG(1200x848, ~150KB) 반환 모드
      if (isShareBlobMode) {
        var shareW = 1200;
        var shareH = 848;
        var shareCanvas = document.createElement("canvas");
        shareCanvas.width = shareW;
        shareCanvas.height = shareH;
        var sctx = shareCanvas.getContext("2d");
        sctx.imageSmoothingEnabled = true;
        sctx.imageSmoothingQuality = "high";
        sctx.fillStyle = "#ffffff";
        sctx.fillRect(0, 0, shareW, shareH);
        sctx.drawImage(finalCanvas, 0, 0, shareW, shareH);
        captureSucceeded = true;
        return await new Promise(function (resolve) {
          if (typeof shareCanvas.toBlob === "function") {
            shareCanvas.toBlob(function (b) { resolve(b); }, "image/jpeg", 0.82);
          } else {
            resolve(null);
          }
        });
      }

      // 6) 파일 저장 (Android WebApp + iOS WebApp/Safari + 데스크톱 브라우저 전 환경 대응)
      updateProgress(94);
      await yieldPaint();
      var safeAptName = String(payload.complex_name || "단지").trim().replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, "_");
      var filename = "리얼랭커스_" + safeAptName + "_가격예측_" + yyyy + mm + dd + "_" + hh + mi + ss + ".png";
      var base64Data = finalCanvas.toDataURL("image/png");
      if (!base64Data || base64Data.length < 200 || base64Data === "data:,") {
        throw new Error("빈 이미지 데이터 생성");
      }

      var handledNative = false;
      try {
        // 6-1) Android WebApp 브리지
        if (window.Android && typeof window.Android.downloadImage === "function") {
          window.Android.downloadImage(base64Data, filename);
          handledNative = true;
        } else if (window.parent && window.parent !== window && window.parent.Android && typeof window.parent.Android.downloadImage === "function") {
          window.parent.Android.downloadImage(base64Data, filename);
          handledNative = true;
        } else if (window.webkit && window.webkit.messageHandlers) {
          // 6-2) iOS WKWebView 네이티브 브리지 (등록되어 있는 경우 우선 호출)
          var iosHandler = window.webkit.messageHandlers.downloadImage || window.webkit.messageHandlers.saveImage;
          if (iosHandler && typeof iosHandler.postMessage === "function") {
            iosHandler.postMessage({ base64Data: base64Data, dataUrl: base64Data, fileName: filename, filename: filename });
            handledNative = true;
          }
        }
      } catch (_) {}

      if (!handledNative) {
        var blob = await new Promise(function (resolve) {
          if (typeof finalCanvas.toBlob === "function") {
            finalCanvas.toBlob(function (b) { resolve(b); }, "image/png");
          } else {
            resolve(null);
          }
        });
        var downloadUrl = blob ? URL.createObjectURL(blob) : base64Data;
        var isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent || "") || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

        if (isIOS) {
          // 6-3) iOS 웹앱 / 사파리: 네이티브 공유 시트(사진 저장) + 길게 눌러 저장 프리뷰 모달
          var oldIosModal = document.getElementById("ios-capture-save-modal");
          if (oldIosModal && oldIosModal.parentNode) oldIosModal.parentNode.removeChild(oldIosModal);

          var iosModal = document.createElement("div");
          iosModal.id = "ios-capture-save-modal";
          iosModal.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.82);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;";

          var iosCard = document.createElement("div");
          iosCard.style.cssText = "width:100%;max-width:440px;background:#ffffff;border-radius:14px;padding:14px;box-shadow:0 20px 40px rgba(0,0,0,0.4);display:flex;flex-direction:column;gap:10px;";

          var iosTip = document.createElement("div");
          iosTip.textContent = "이미지를 길게 눌러 사진에 저장하거나 아래 '저장 / 공유' 버튼을 누르세요.";
          iosTip.style.cssText = "font-size:12.5px;font-weight:700;color:#1e293b;text-align:center;line-height:1.4;word-break:keep-all;";

          var iosImg = document.createElement("img");
          iosImg.src = downloadUrl;
          iosImg.alt = filename;
          iosImg.style.cssText = "width:100%;max-height:60vh;object-fit:contain;border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;";

          var iosBtnRow = document.createElement("div");
          iosBtnRow.style.cssText = "display:flex;gap:8px;";

          var iosShareBtn = document.createElement("button");
          iosShareBtn.type = "button";
          iosShareBtn.textContent = "저장 / 공유";
          iosShareBtn.style.cssText = "flex:1;height:40px;border:none;border-radius:8px;background:#E43B46;color:#ffffff;font-size:13px;font-weight:700;cursor:pointer;";
          iosShareBtn.onclick = async function () {
            try {
              if (blob && navigator.share) {
                var shareFile = new File([blob], filename, { type: "image/png" });
                if (!navigator.canShare || navigator.canShare({ files: [shareFile] })) {
                  await navigator.share({ files: [shareFile], title: filename });
                  return;
                }
              }
            } catch (shareErr) {
              if (shareErr && shareErr.name === "AbortError") return;
            }
            var a = document.createElement("a");
            a.href = downloadUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          };

          var iosCloseBtn = document.createElement("button");
          iosCloseBtn.type = "button";
          iosCloseBtn.textContent = "닫기";
          iosCloseBtn.style.cssText = "width:84px;height:40px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;color:#334155;font-size:13px;font-weight:700;cursor:pointer;";
          iosCloseBtn.onclick = function () {
            if (blob && downloadUrl) URL.revokeObjectURL(downloadUrl);
            if (iosModal.parentNode) iosModal.parentNode.removeChild(iosModal);
          };

          iosBtnRow.appendChild(iosShareBtn);
          iosBtnRow.appendChild(iosCloseBtn);
          iosCard.appendChild(iosTip);
          iosCard.appendChild(iosImg);
          iosCard.appendChild(iosBtnRow);
          iosModal.appendChild(iosCard);
          document.body.appendChild(iosModal);
        } else {
          // 6-4) PC / 일반 안드로이드 브라우저: Blob URL 다운로드
          var link = document.createElement("a");
          link.download = filename;
          link.href = downloadUrl;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          if (blob && downloadUrl) {
            setTimeout(function () { URL.revokeObjectURL(downloadUrl); }, 4000);
          }
        }
      }
      captureSucceeded = true;
      updateProgress(100);
    } catch (err) {
      console.error("가격예측 A4 캡처 실패:", err);
      if (typeof toastr !== "undefined") {
        toastr.error("이미지 저장 중 오류가 발생했습니다.");
      }
    } finally {
      if (creepTimer) {
        clearInterval(creepTimer);
        creepTimer = null;
      }
      for (var tc = 0; tc < tempCharts.length; tc++) {
        if (tempCharts[tc] && typeof tempCharts[tc].destroy === "function") tempCharts[tc].destroy();
      }
      if (stageWrap && stageWrap.parentNode) {
        stageWrap.parentNode.removeChild(stageWrap);
      }
      if (btnEl) {
        var resetFab = function () {
          btnEl.classList.remove("is-capturing");
          setTimeout(function () {
            if (pctEl) pctEl.textContent = "0%";
            btnEl.removeAttribute("data-capturing");
          }, 340);
        };
        if (captureSucceeded) {
          setTimeout(resetFab, 220);
        } else {
          resetFab();
        }
      }
    }
  }

  // 2026-12-03: 카카오톡 이미지카드 전용 경량 캡처 (상단 탭 + 시세추이/3시나리오 그래프 + 3개 시나리오 카드만 깔끔하게 캡처)
  async function captureKakaoShareChartBlob() {
    if (!predState.payload || typeof html2canvas !== "function") return null;
    var typeObj = getActiveTypeObj();
    if (!typeObj) return null;

    var liveRight = document.querySelector("#pricePredictionModal .predModalRight");
    if (!liveRight) return null;

    var stageWrap = null;
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      var STAGE_W = 920;
      stageWrap = document.createElement("div");
      stageWrap.className = "predCaptureStage";
      stageWrap.style.cssText = "position:fixed;left:-99999px;top:0;width:" + STAGE_W + "px;padding:14px;background:#ffffff;box-sizing:border-box;z-index:-1;pointer-events:none;";

      var cloneRight = liveRight.cloneNode(true);
      cloneRight.style.cssText = "display:flex;flex-direction:column;gap:10px;width:100%;margin:0;padding:0;background:#ffffff;";

      // 근거 박스(#predEvidenceBox)는 제외 — 탭 + 그래프 + 3개 시나리오 카드까지만 유지
      var evEl = cloneRight.querySelector("#predEvidenceBox");
      if (evEl && evEl.parentNode) evEl.parentNode.removeChild(evEl);

      // 네이티브 <select>를 텍스트 필로 치환 (html2canvas 잘림 방지)
      var cloneSelect = cloneRight.querySelector("#predAreaSelect");
      if (cloneSelect && cloneSelect.parentNode) {
        var pill = document.createElement("span");
        pill.className = "predAreaSelect is-capture-pill";
        pill.textContent = typeObj.pyung_type || "";
        cloneSelect.parentNode.replaceChild(pill, cloneSelect);
      }

      // 모바일에서 공유해도 거래 및 시나리오 카드를 가로로 배치
      var scCards = cloneRight.querySelector("#predScenarioCards");
      if (scCards) {
        scCards.style.cssText = "display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;";
      }

      stageWrap.appendChild(cloneRight);
      document.body.appendChild(stageWrap);

      // 시세 예측 차트를 3배 고해상도 오프스크린 렌더링 후 <img>로 치환
      var cCanvas = cloneRight.querySelector("#predScenarioChart");
      if (cCanvas && predModalChart && typeof Chart !== "undefined" && predModalChart.config) {
        var targetW = 860;
        var targetH = 300;
        var DPR = 3;
        var hiCanvas = document.createElement("canvas");
        hiCanvas.width = targetW * DPR;
        hiCanvas.height = targetH * DPR;
        var origCfg = predModalChart.config;
        var clonedData = {
          labels: Array.isArray(origCfg.data.labels) ? origCfg.data.labels.slice() : [],
          datasets: (origCfg.data.datasets || []).map(function (ds) { return Object.assign({}, ds); }),
        };
        var baseOpts = origCfg.options || {};
        var clonedOpts = Object.assign({}, baseOpts, {
          responsive: false,
          maintainAspectRatio: false,
          animation: false,
          devicePixelRatio: DPR,
          plugins: Object.assign({}, baseOpts.plugins || {}, {
            datalabels: Object.assign({}, (baseOpts.plugins && baseOpts.plugins.datalabels) || {}, {
              font: { size: 11, weight: "700" },
            }),
          }),
        });
        var pluginsArr = typeof ChartDataLabels !== "undefined" ? [ChartDataLabels] : [];
        var tmpCh = new Chart(hiCanvas.getContext("2d"), {
          type: origCfg.type,
          plugins: pluginsArr,
          data: clonedData,
          options: clonedOpts,
        });
        var hiDataUrl = "";
        try { hiDataUrl = hiCanvas.toDataURL("image/png"); } catch (_) {}
        tmpCh.destroy();

        if (hiDataUrl && hiDataUrl.length > 100 && cCanvas.parentNode) {
          var hiImg = document.createElement("img");
          hiImg.src = hiDataUrl;
          hiImg.alt = "predScenarioChart";
          hiImg.style.cssText = "width:" + targetW + "px;height:" + targetH + "px;display:block;object-fit:contain;";
          cCanvas.parentNode.replaceChild(hiImg, cCanvas);
          await new Promise(function (resolve) {
            if (hiImg.complete) { resolve(); return; }
            hiImg.onload = function () { resolve(); };
            hiImg.onerror = function () { resolve(); };
          });
        }
      }

      await new Promise(function (res) { requestAnimationFrame(function () { requestAnimationFrame(res); }); });

      var stageH = Math.max(stageWrap.scrollHeight, 440);
      var rawCanvas = await html2canvas(stageWrap, {
        scale: 1.5,
        backgroundColor: "#ffffff",
        useCORS: true,
        allowTaint: false,
        logging: false,
        width: STAGE_W,
        height: stageH,
        windowWidth: STAGE_W,
        windowHeight: stageH,
      });

      // 최대 가로 1200px 비율 유지 리사이즈 + 경량 JPEG(~90~130KB) 변환
      var outW = Math.min(1200, rawCanvas.width);
      var outH = Math.round(rawCanvas.height * (outW / rawCanvas.width));
      var outCanvas = document.createElement("canvas");
      outCanvas.width = outW;
      outCanvas.height = outH;
      var octx = outCanvas.getContext("2d");
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = "high";
      octx.fillStyle = "#ffffff";
      octx.fillRect(0, 0, outW, outH);
      octx.drawImage(rawCanvas, 0, 0, outW, outH);

      var blob = await new Promise(function (resolve) {
        if (typeof outCanvas.toBlob === "function") {
          outCanvas.toBlob(function (b) { resolve(b); }, "image/jpeg", 0.85);
        } else {
          resolve(null);
        }
      });
      return blob ? { blob: blob, width: outW, height: outH } : null;
    } finally {
      if (stageWrap && stageWrap.parentNode) {
        stageWrap.parentNode.removeChild(stageWrap);
      }
    }
  }

  // 2026-12-03: 현재 단지의 가격예측 핵심 이미지(탭+그래프+3시나리오) -> R2 업로드 -> 카카오톡 이미지카드 공유
  async function sharePricePredictionKakaoCard(triggerBtn) {
    if (!predState.payload || !window.PredTicketManager) return;
    if (triggerBtn && triggerBtn.getAttribute("data-sharing") === "true") return;
    var typeObj = getActiveTypeObj();
    if (!typeObj) return;

    var origLockHtml = "";
    var isLockBtn = triggerBtn && (triggerBtn.id === "predUnlockActionBtn" || triggerBtn.id === "predLockShareBtn");
    var setShareStatus = function (msg) {
      if (!triggerBtn) return;
      if (isLockBtn) {
        triggerBtn.innerHTML = "<span class='spinner-border spinner-border-sm' role='status' aria-hidden='true'></span> <span>" + msg + "</span>";
      } else {
        var stEl = triggerBtn.querySelector(".pred-share-status");
        if (stEl) stEl.textContent = msg;
      }
    };

    if (triggerBtn) {
      if (isLockBtn) origLockHtml = triggerBtn.innerHTML;
      triggerBtn.setAttribute("data-sharing", "true");
      triggerBtn.classList.add("is-sharing");
      setShareStatus("공유 정보 생성 중...");
    }

    try {
      var payload = predState.payload;
      var cpxCode = String(payload.complex_code || "");
      var aptName = String(payload.complex_name || "");
      var areaLabel = String(typeObj.pyung_type || "");

      // 2026-12-03: 실제 계산된 현재가 / 적정가 / 상승장가격 / 조정장가격 및 도달시점 추출
      var sc = (typeObj.scenarios && typeObj.scenarios.sales) ? typeObj.scenarios.sales : {};
      var fmtEokVal = function (v) {
        if (v === undefined || v === null || !isFinite(Number(v)) || Number(v) <= 0) return "";
        return Number(v).toFixed(2) + "억";
      };
      var fmtShortYm = function (ymStr) {
        var m = String(ymStr || "").match(/^(\d{4})-(\d{1,2})/);
        if (!m) return "";
        return m[1].slice(2) + "년 " + Number(m[2]) + "월";
      };
      var latestP = fmtEokVal(sc.latest_eok);
      var curP = fmtEokVal(sc.current && sc.current.total_eok);
      var curDt = fmtShortYm(sc.current && sc.current.target_date);
      var optP = fmtEokVal(sc.optimistic && sc.optimistic.total_eok);
      var optDt = fmtShortYm(sc.optimistic && sc.optimistic.target_date);
      var pesP = fmtEokVal(sc.pessimistic && sc.pessimistic.total_eok);
      var pesDt = fmtShortYm(sc.pessimistic && sc.pessimistic.target_date);

      var summaryParts = [];
      var kakaoItems = [];
      if (latestP) {
        summaryParts.push("현재가격 " + latestP);
        kakaoItems.push({ item: "현재가격", itemOp: latestP });
      }
      if (curP) {
        var curStr = curP + (curDt ? " (~" + curDt + ")" : "");
        summaryParts.push("적정가격 " + curStr);
        kakaoItems.push({ item: "적정가격", itemOp: curStr });
      }
      if (optP) {
        var optStr = optP + (optDt ? " (~" + optDt + ")" : "");
        summaryParts.push("상승시 가격 " + optStr);
        kakaoItems.push({ item: "상승시 가격", itemOp: optStr });
      }
      if (pesP) {
        var pesStr = pesP + (pesDt ? " (~" + pesDt + ")" : "");
        summaryParts.push("조정시 가격 " + pesStr);
        kakaoItems.push({ item: "조정시 가격", itemOp: pesStr });
      }
      var summaryText = summaryParts.length > 0
        ? summaryParts.join("\n")
        : "입지/거시지표 기반 시장 가격 예측과 3D 평면도를 확인해 보세요.";

      // 1) 현재 단지 전체 A4 리포트(3D 평면도 + 시세추이 + 근거) 경량 JPEG(1200x848, ~150KB) 생성
      setShareStatus("공유 정보 생성 중...");
      var shareBlob = await capturePricePredictionA4(null, { returnShareBlob: true });
      var imageUrl = "";
      var imageWidth = 1200;
      var imageHeight = 848;
      if (shareBlob) {
        setShareStatus("썸네일 생성 중...");
        try {
          imageUrl = await window.PredTicketManager.uploadShareCardToR2(shareBlob, {
            searchCode: cpxCode,
            areaKey: areaLabel,
            areaLabel: areaLabel,
          });
        } catch (upErr) {
          console.warn("[PricePrediction] R2 share card upload fallback:", upErr);
        }
      }

      // 2) 현재 단지 인덱스 및 지역 정보 수집
      var sc = predState.shareContext || null;
      var complexIdx = (sc && sc.complexIdx !== undefined && sc.complexIdx !== null && sc.complexIdx !== "") ? sc.complexIdx : "";
      if (complexIdx === "" && typeof aptData !== "undefined" && aptData && Array.isArray(aptData.data)) {
        for (var i = 0; i < aptData.data.length; i++) {
          if (String(aptData.data[i]["검색코드"] || "") === cpxCode) {
            complexIdx = i;
            break;
          }
        }
      }
      var meta = {
        reg: (sc && sc.reg) ? sc.reg : (typeof selectedRegion !== "undefined" ? selectedRegion : ""),
        sub: (sc && sc.sub) ? sc.sub : (typeof selectedSubRegion !== "undefined" ? selectedSubRegion : ""),
        mon: (sc && sc.mon) ? sc.mon : (typeof selectedMonth !== "undefined" ? selectedMonth : ""),
        complexIdx: complexIdx,
        searchCode: cpxCode,
        areaIdx: typeObj.area_idx,
        areaLabel: areaLabel,
        areaKey: areaLabel,
        aptName: aptName,
        summaryText: summaryText,
        kakaoItems: kakaoItems,
        imageUrl: imageUrl,
        imageWidth: imageWidth,
        imageHeight: imageHeight,
      };

      // 3) Firebase pred_shares 레코드 생성 + 카카오톡 이미지카드 전송
      setShareStatus("카카오톡 연결 중...");
      var shareCreated = await window.PredTicketManager.createShareRecord(meta);
      window.PredTicketManager.sendKakaoImageCard(meta, imageUrl, shareCreated.shareUrl);
    } catch (err) {
      console.error("[PricePrediction] sharePricePredictionKakaoCard error:", err);
      if (typeof toastr !== "undefined") {
        toastr.error("카카오톡 공유 정보 생성 중 오류가 발생했습니다.");
      }
    } finally {
      if (triggerBtn) {
        if (isLockBtn && origLockHtml) {
          triggerBtn.innerHTML = origLockHtml;
        } else {
          var stElReset = triggerBtn.querySelector(".pred-share-status");
          if (stElReset) stElReset.textContent = "공유 정보 생성 중...";
        }
        triggerBtn.classList.remove("is-sharing");
        triggerBtn.removeAttribute("data-sharing");
      }
    }
  }

  // 2026-12-14: 가격예측 공용 단축 URL(/p/{id}) + 1200x848 동적 OG 공유 (진행률 Pill 동일 적용)
  async function sharePricePredictionShortLink(triggerBtn) {
    if (!predState.payload) return;
    if (triggerBtn && triggerBtn.getAttribute("data-sharing") === "true") return;
    var typeObj = getActiveTypeObj();
    if (!typeObj) return;

    var pctEl = triggerBtn ? triggerBtn.querySelector(".pred-share-pct") : null;
    var pct = 10;
    var pctTimer = null;
    if (triggerBtn) {
      triggerBtn.setAttribute("data-sharing", "true");
      triggerBtn.classList.add("is-sharing");
      if (pctEl) pctEl.textContent = pct + "%";
      pctTimer = setInterval(function () {
        if (pct < 86) {
          pct += Math.max(2, Math.round((86 - pct) * 0.14));
          if (pctEl) pctEl.textContent = pct + "%";
        }
      }, 180);
    }

    var finishLinkShare = function (msg) {
      clearInterval(pctTimer);
      if (pctEl) pctEl.textContent = "100%";
      setTimeout(function () {
        if (triggerBtn) {
          triggerBtn.classList.remove("is-sharing");
          triggerBtn.removeAttribute("data-sharing");
        }
        if (pctEl) pctEl.textContent = "0%";
        if (msg) {
          if (typeof toastr !== "undefined" && typeof toastr.info === "function") toastr.info(msg);
          else alert(msg);
        }
      }, 260);
    };

    try {
      var payload = predState.payload;
      var cpxCode = String(payload.complex_code || "");
      var aptName = String(payload.complex_name || "");
      var areaLabel = String(typeObj.pyung_type || "");
      var gungu = String((predState.complexInfo && predState.complexInfo.gungu) || (typeof selectedSubRegion !== "undefined" ? selectedSubRegion : "") || "");

      var shareBlob = await capturePricePredictionA4(null, { returnShareBlob: true });
      var shareTitle = aptName + (areaLabel ? (" " + areaLabel) : "") + " 가격 예측";
      var shareDesc = aptName + "의 입지, 거시지표 기반 시장 가격 예측과 시나리오를 확인하세요 - 리얼랭커스";

      // 2026-12-15: 일반 단축 링크 공유에도 카카오톡 공유와 동일한 지인 접속 +3회 리워드(pred_shares + ref) 연동
      var refShareId = "";
      if (window.PredTicketManager && typeof window.PredTicketManager.createShareRecord === "function") {
        var complexIdxShort = "";
        var scShort = predState.shareContext || null;
        if (scShort && scShort.complexIdx !== undefined && scShort.complexIdx !== null && scShort.complexIdx !== "") {
          complexIdxShort = scShort.complexIdx;
        } else if (typeof aptData !== "undefined" && aptData && Array.isArray(aptData.data)) {
          for (var si = 0; si < aptData.data.length; si++) {
            if (String(aptData.data[si]["검색코드"] || "") === cpxCode) {
              complexIdxShort = si;
              break;
            }
          }
        }
        try {
          var shortShareCreated = await window.PredTicketManager.createShareRecord({
            channel: "pred_short",
            skipAnalyticsTrack: true,
            reg: (scShort && scShort.reg) ? scShort.reg : (typeof selectedRegion !== "undefined" ? selectedRegion : ""),
            sub: (scShort && scShort.sub) ? scShort.sub : (typeof selectedSubRegion !== "undefined" ? selectedSubRegion : ""),
            mon: (scShort && scShort.mon) ? scShort.mon : (typeof selectedMonth !== "undefined" ? selectedMonth : ""),
            complexIdx: complexIdxShort,
            searchCode: cpxCode,
            areaIdx: Number(typeObj.area_idx) || 0,
            areaLabel: areaLabel,
            areaKey: areaLabel,
            aptName: aptName,
          });
          if (shortShareCreated && shortShareCreated.shareId) {
            refShareId = shortShareCreated.shareId;
          }
        } catch (recErr) {
          console.warn("[PricePrediction] short link createShareRecord fallback:", recErr);
        }
      }

      var shareUrl = "https://www.realrankus.com/?predCode=" + encodeURIComponent(cpxCode)
        + (gungu ? "&predGungu=" + encodeURIComponent(gungu) : "")
        + (areaLabel ? "&predArea=" + encodeURIComponent(areaLabel) : "")
        + (refShareId ? "&ref=" + encodeURIComponent(refShareId) : "");

      var uploaded = window.RRShareHub
        ? await window.RRShareHub.upload({
            type: "pred",
            title: shareTitle,
            description: shareDesc,
            lang: (typeof isEn !== "undefined" && isEn) ? "en" : "ko",
            payload: { code: cpxCode, gungu: gungu, area: areaLabel, areaIdx: Number(typeObj.area_idx) || 0, name: aptName, ref: refShareId },
            imageBlob: shareBlob,
            fallbackUrl: shareUrl
          })
        : { shareUrl: shareUrl, imageUrl: "" };

      finishLinkShare("");
      if (window.RRShareHub) {
        window.RRShareHub.track("pred_short");
        await window.RRShareHub.openSheet({
          title: shareTitle,
          text: shareDesc,
          url: uploaded.shareUrl,
          imageUrl: uploaded.imageUrl
        });
      }
    } catch (err) {
      console.error("[PricePrediction] sharePricePredictionShortLink error:", err);
      finishLinkShare("공유 링크 생성 중 오류가 발생했습니다.");
    }
  }

  window.sharePricePredictionShortLink = sharePricePredictionShortLink;
  window.sharePricePredictionKakaoCard = sharePricePredictionKakaoCard;
  window.capturePricePredictionA4 = capturePricePredictionA4;
  window.closePricePredictionModal = closePricePredictionModal;
})();
