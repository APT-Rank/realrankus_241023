/**
 * RealRankus B2B 초세분화 콘트롤 패널 (b2b_controls.js)
 * - 5개 탭: 가중치(Weights) / 필터(Filter) / 세부기준(Logic) / 기간/표시(View) / 비교/출력(Export)
 * - PC: 우측 도킹 슬라이드 Drawer / Mobile: 하단 바텀시트
 */
(function (root) {
  "use strict";

  var activeTab = "weights";
  var lockedWeights = {};
  var isOpen = false;
  var appRef = null;

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  var HELP_TIPS = {
    presets: "미리 구성된 분양성 평가 가중치/기준 세트를 원클릭으로 적용합니다. 현재 설정을 내 프리셋으로 저장할 수도 있습니다.",
    autoNorm: "한 지표의 가중치를 조정하면 잠기지 않은 나머지 활성 지표들의 비중을 자동으로 비례 조절해 합계 100%를 유지합니다.",
    pop: "지역 총인구 규모(기본 10만명=50점, 20만명↑=100점)와 최근 인구 증감률을 결합해 배후 수요 크기를 평가합니다.",
    years: "아파트 평균 노후연차가 높을수록(기본 15년=50점, 30년↑=100점) 신축 갈아타기 교체수요가 크다고 평가합니다.",
    sales_rate: "최근 1개월 환산 상승률과 3개월(또는 선택기간) 상승률을 비교해 매매가격 상승 탄력(모멘텀)을 산출합니다.",
    rent_rate: "전세가격의 단기 가속/감속 흐름을 측정해 실수요 기반 가격 하방 지지력을 평가합니다.",
    deal: "장기 평균 대비 당월 매매 거래량 비율을 측정해 시장 유동성과 매수 심리 회복 정도를 평가합니다.",
    enter_volume: "적정공급량(인구×0.5%~0.6%) 대비 입주/분양 물량의 과부족을 계산합니다. 공급이 부족할수록 높은 점수를 받습니다.",
    non_sales: "연속 미분양 개월수와 증감 추세, 적정공급 대비 미분양 비중을 반영해 미분양 리스크를 감점 평가합니다.",
    PIRBP: "가계 소득 대비 주택가격(PIR)과 대출 상환 부담(K-HAI)의 1년 전 대비 상승폭으로 구매 여력을 평가합니다.",
    reg_penalty_toggle: "규제지역(투기과열지구, 조정대상지역, 분양가상한제, 토지거래허가구역)에 대해 최종 분양성 총점에서 감점 패널티를 적용할지 선택합니다. 기본값은 끄기(미적용)이며, 켜면 항목별 감점 비율을 직접 조정할 수 있습니다.",
    reg_speculative: "투기과열지구 지정 지역에 대해 최종 분양성 총점에서 설정한 비율(%)만큼 감점합니다.",
    reg_adjusted: "조정대상지역 지정 지역에 대해 최종 분양성 총점에서 설정한 비율(%)만큼 감점합니다.",
    reg_priceCap: "분양가상한제 적용 지역에 대한 사업성 감점 비율(%)입니다. (기본 0%)",
    reg_landPermit: "토지거래허가구역 적용 지역에 대한 감점 비율(%)입니다. (기본 0%)",
    filter_master: "활성화하면 아래 조건을 모두 충족하는 시군구만 분양 유망 후보지 보기에 표시하고, 지도에서 미충족 지역을 흐리게(디밍) 처리합니다.",
    filter_scope: "검토 대상 권역(전국/수도권/5대 광역시/지방 도)을 빠르게 제한합니다.",
    filter_grade: "선택한 분양성 등급과 종합 총점 범위 안에 드는 지역만 추출합니다.",
    filter_demo: "최소 배후 인구, 최근 3년 인구 증감률, 구축 노후연차, 평형별 평단가 범위로 타깃 사업지를 필터링합니다.",
    filter_risk: "적정대비 공급비율 상한, 미분양 세대수 상한, 구매력(PIR/K-HAI) 상한 및 규제지역 제외 조건을 설정합니다.",
    logic_supply: "적정공급량 산출 계수(인구×0.4~0.6%)와 평가 연도(당해/2년/3년 평균), 분양물량 합산 여부를 변경합니다.",
    logic_properRate: "연간 적정 신규공급량을 지역 총인구의 몇 %로 산정할지 결정합니다. (0.4% 보수적 / 0.5% 표준 / 0.6% 완화)",
    logic_horizon: "당해 연도 공급만 볼지, 향후 2년 또는 3년 연평균 공급물량으로 수급 부담을 평가할지 선택합니다.",
    logic_includeNew: "체크 시 기존 입주 예정 물량에 향후 분양 예정 물량까지 합산해 공급 부담을 계산합니다.",
    logic_thresh: "인구 기준치, 노후도 기준연차, 가격 모멘텀 구간, 거래량 컷오프, PIR/K-HAI 내부 비중 등 핵심 알고리즘 상수를 조정합니다.",
    logic_popBase: "인구수 점수 50점이 부여되는 기준 인구(만명)입니다. 기준을 낮추면 중소도시 점수가 올라갑니다.",
    logic_popMax: "인구수 점수 만점(100점)이 부여되는 상한 인구(만명)입니다.",
    logic_popRatePeriod: "인구 증감률을 1년 전, 3년 전, 5년 전 중 어느 시점과 비교해 점수에 반영할지 선택합니다.",
    logic_yearsBase: "노후도 점수 50점이 부여되는 평균 연차(년)입니다. 이 연차보다 오래된 지역일수록 교체수요 가점을 받습니다.",
    logic_pricePeriod: "매매/전세 모멘텀 및 표의 매매 상승률을 계산할 비교 구간(3개월/6개월/1년)을 선택합니다.",
    logic_dealCutoff: "장기 평균 월 거래량이 이 건수 이하인 저유동성 지역은 거래량 점수를 0점으로 처리합니다.",
    logic_pirRatio: "PIR/K-HAI 점수 내에서 PIR이 차지하는 비율(%)입니다. 나머지는 K-HAI(부담지수) 비중으로 적용됩니다.",
    logic_nsSafe: "최근 6개월 평균 미분양이 적정공급량의 이 비율(%) 미만이면 '위험 적음(80점)'으로 분류합니다.",
    logic_cutoffs: "종합 총점을 매우좋음/좋음/보통/나쁨/매우나쁨 5단계로 나누는 경계 점수를 커스터마이징합니다.",
    logic_cutVG: "이 점수를 초과하면 '매우좋음' 등급과 진한 초록색이 부여됩니다.",
    logic_cutG: "이 점수를 초과하고 매우좋음 기준 이하이면 '좋음' 등급이 부여됩니다.",
    logic_cutN: "이 점수를 초과하고 좋음 기준 이하이면 '보통' 등급이 부여됩니다.",
    logic_cutB: "이 점수를 초과하고 보통 기준 이하이면 '나쁨', 이 점수 이하이면 '매우나쁨'이 부여됩니다.",
    view_period: "R2 시계열 데이터의 조회 기간(1년~전체 최대치) 또는 특정 사이클(시작월~종료월)을 지정합니다.",
    view_heatmap: "좌측 지도의 색상을 종합 총점 외에 공급/노후도/미분양/평단가 등 단일 지표 기준으로 전환해 봅니다.",
    view_palette: "지도와 신호등 도트의 컬러 테마를 3종 팔레트 중 선택합니다.",
    view_cards: "대시보드에서 불필요한 지표를 숨기거나 필요한 카드만 선택해 리포트 구성을 맞춤화합니다.",
    export_compare: "관심 지역을 최대 3개까지 담아 핵심 지표와 분양성 점수를 한 표에서 나란히 비교합니다.",
    export_report: "PDF/스냅샷 출력 시 전면에 REALRANKUS 반복 워터마크와 출력자 정보가 각인되며, CSV로 후보지 목록을 엑셀 저장할 수 있습니다.",
    export_config: "현재 세팅한 가중치/필터/세부기준을 JSON 파일로 저장해 팀원과 동일한 분석 기준을 공유할 수 있습니다."
  };

  function tipIcon(tipKey) {
    var txt = HELP_TIPS[tipKey];
    if (!txt) return "";
    return "<span class='b2b-help-tip' tabindex='0' data-tip='" + esc(txt) + "' aria-label='" + esc(txt) + "'>?</span>";
  }

  function getCustomPresets(tenantId) {
    try {
      var raw = localStorage.getItem("rr_b2b_presets_" + tenantId);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  function saveCustomPresets(tenantId, list) {
    try {
      localStorage.setItem("rr_b2b_presets_" + tenantId, JSON.stringify(list));
    } catch (e) {}
  }

  function openPanel(tabName, focusKey) {
    var wasOpen = isOpen;
    if (tabName) activeTab = tabName;
    isOpen = true;
    var panel = document.getElementById("b2bControlPanel");
    var backdrop = document.getElementById("b2bControlBackdrop");
    if (panel) panel.classList.add("open");
    if (backdrop) backdrop.classList.add("open");
    document.body.classList.add("b2b-panel-open");
    if (!wasOpen && root.B2BModalHistory) {
      root.B2BModalHistory.push("controlPanel", function () {
        closePanel(true);
      });
    }
    renderPanel();
    if (focusKey) {
      setTimeout(function () {
        var el = document.querySelector("#b2bControlPanel [data-focus-key='" + focusKey + "']");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.classList.add("b2b-highlight-pulse");
          setTimeout(function () { el.classList.remove("b2b-highlight-pulse"); }, 1800);
        }
      }, 120);
    }
  }

  function closePanel(fromPop) {
    var wasOpen = isOpen;
    isOpen = false;
    var panel = document.getElementById("b2bControlPanel");
    var backdrop = document.getElementById("b2bControlBackdrop");
    if (panel) panel.classList.remove("open");
    if (backdrop) backdrop.classList.remove("open");
    document.body.classList.remove("b2b-panel-open");
    if (wasOpen && !fromPop && root.B2BModalHistory) {
      root.B2BModalHistory.popByUI("controlPanel");
    }
  }

  function togglePanel(tabName) {
    if (isOpen && (!tabName || tabName === activeTab)) closePanel();
    else openPanel(tabName || activeTab);
  }

  function adjustWeight(key, newVal) {
    var st = appRef.state;
    newVal = Math.max(0, Math.min(100, Number(newVal) || 0));
    var oldVal = st.weights[key];
    st.weights[key] = newVal;

    if (st.display.autoNormalizeWeights) {
      var delta = newVal - oldVal;
      var adjustable = Object.keys(st.weights).filter(function (k) {
        return k !== key && st.enabled[k] && !lockedWeights[k];
      });
      var sumAdj = adjustable.reduce(function (acc, k) { return acc + st.weights[k]; }, 0);
      if (adjustable.length > 0 && sumAdj > 0 && delta !== 0) {
        var remaining = Math.max(0, 100 - Object.keys(st.weights).reduce(function (acc, k) {
          if (!st.enabled[k]) return acc;
          if (k === key || lockedWeights[k]) return acc + st.weights[k];
          return acc;
        }, 0));
        adjustable.forEach(function (k) {
          st.weights[k] = Number(((st.weights[k] / sumAdj) * remaining).toFixed(1));
        });
      }
    }
    appRef.onStateChanged("weights");
  }

  function renderWeightsTab(st) {
    var cfg = root.B2BConfig;
    var totalW = 0;
    cfg.METRIC_META.forEach(function (m) {
      if (st.enabled[m.key]) totalW += Number(st.weights[m.key]) || 0;
    });

    var presetsHtml = cfg.PRESETS.map(function (p) {
      var act = st.activePresetId === p.id ? " active" : "";
      return "<button type='button' class='b2b-preset-chip" + act + "' data-preset='" + p.id + "' title='" + esc(p.desc) + "'>" + esc(p.name) + "</button>";
    }).join("");

    var customPresets = getCustomPresets(appRef.brand.tenantId);
    var customHtml = customPresets.map(function (cp, idx) {
      return "<span class='b2b-custom-preset-wrap'>" +
        "<button type='button' class='b2b-preset-chip custom' data-custom-preset='" + idx + "'>" + esc(cp.name) + "</button>" +
        "<button type='button' class='b2b-preset-del' data-del-preset='" + idx + "' title='삭제'>×</button>" +
      "</span>";
    }).join("");

    // 선택 지역 실시간 점수 변화 미리보기
    var previewHtml = "";
    var curEv = appRef.getCurrentEvaluated();
    var baseEv = appRef.getCurrentBaselineEvaluated();
    if (curEv && curEv.hasBaseData && baseEv && baseEv.hasBaseData) {
      var diff = curEv.totalScore - baseEv.totalScore;
      var diffStr = (diff > 0.01 ? "+" : "") + diff.toFixed(1) + "점";
      var diffCls = diff > 0.05 ? "up" : (diff < -0.05 ? "down" : "flat");
      previewHtml =
        "<div class='b2b-score-preview'>" +
          "<div class='b2b-sp-title'><i class='fa-solid fa-gauge-high'></i> " + esc(curEv.name) + " 실시간 반영</div>" +
          "<div class='b2b-sp-nums'>" +
            "<span>표준 <strong>" + baseEv.totalScore.toFixed(1) + "</strong></span>" +
            "<i class='fa-solid fa-arrow-right'></i>" +
            "<span>현재 <strong>" + curEv.totalScore.toFixed(1) + "점 (" + curEv.grade + ")</strong></span>" +
            "<span class='b2b-sp-diff " + diffCls + "'>" + diffStr + "</span>" +
          "</div>" +
        "</div>";
    }

    var rowsHtml = cfg.METRIC_META.map(function (m) {
      var isOn = Boolean(st.enabled[m.key]);
      var wVal = Number(st.weights[m.key]) || 0;
      var effPct = (isOn && totalW > 0) ? ((wVal / totalW) * 100) : 0;
      var isLocked = Boolean(lockedWeights[m.key]);
      return (
        "<div class='b2b-ctrl-row" + (isOn ? "" : " disabled") + "' data-focus-key='" + m.key + "'>" +
          "<div class='b2b-ctrl-row-head'>" +
            "<label class='b2b-check-label'>" +
              "<input type='checkbox' class='b2b-metric-toggle' data-key='" + m.key + "' " + (isOn ? "checked" : "") + " />" +
              "<span class='b2b-metric-dot' style='background:" + m.color + "'></span>" +
              "<strong>" + esc(m.label) + "</strong>" + tipIcon(m.key) +
            "</label>" +
            "<div class='b2b-ctrl-row-right'>" +
              "<span class='b2b-eff-pct'>실효 " + effPct.toFixed(1) + "%</span>" +
              "<button type='button' class='b2b-lock-btn" + (isLocked ? " locked" : "") + "' data-lock='" + m.key + "' title='비중 잠금'>" +
                "<i class='fa-solid " + (isLocked ? "fa-lock" : "fa-lock-open") + "'></i>" +
              "</button>" +
              "<input type='number' class='b2b-num-input b2b-weight-num' data-key='" + m.key + "' min='0' max='100' step='1' value='" + wVal.toFixed(0) + "' " + (isOn ? "" : "disabled") + " />" +
              "<span class='b2b-unit'>%</span>" +
            "</div>" +
          "</div>" +
          "<input type='range' class='b2b-range b2b-weight-range' data-key='" + m.key + "' min='0' max='50' step='1' value='" + Math.min(50, wVal) + "' " + (isOn ? "" : "disabled") + " />" +
        "</div>"
      );
    }).join("");

    var reg = st.regulation || cfg.DEFAULT_REGULATION;
    var regOn = Boolean(reg.enabled);
    var regRows = regOn ? [
      { key: "speculative", label: "투기과열지구 감점", tip: "reg_speculative", val: reg.speculative },
      { key: "adjusted", label: "조정대상지역 감점", tip: "reg_adjusted", val: reg.adjusted },
      { key: "priceCap", label: "분양가상한제 감점", tip: "reg_priceCap", val: reg.priceCap },
      { key: "landPermit", label: "토지거래허가 감점", tip: "reg_landPermit", val: reg.landPermit }
    ].map(function (r) {
      return (
        "<div class='b2b-ctrl-row compact' data-focus-key='regulation'>" +
          "<div class='b2b-ctrl-row-head'>" +
            "<span>" + r.label + " " + tipIcon(r.tip) + "</span>" +
            "<div class='b2b-ctrl-row-right'>" +
              "<input type='number' class='b2b-num-input b2b-reg-num' data-reg='" + r.key + "' min='0' max='30' step='1' value='" + r.val + "' />" +
              "<span class='b2b-unit'>%</span>" +
            "</div>" +
          "</div>" +
          "<input type='range' class='b2b-range b2b-reg-range' data-reg='" + r.key + "' min='0' max='30' step='1' value='" + r.val + "' />" +
        "</div>"
      );
    }).join("") : "<div style='font-size:0.75rem;color:#64748B;padding:4px 2px;'>미적용 상태입니다. 감점을 적용하면 규제지역별 총점 감점률을 조정할 수 있습니다.</div>";

    return (
      previewHtml +
      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'>" +
          "<span>시나리오 프리셋 " + tipIcon("presets") + "</span>" +
          "<button type='button' class='b2b-mini-btn' id='b2bSavePresetBtn'><i class='fa-solid fa-bookmark'></i> 현재 저장</button>" +
        "</div>" +
        "<div class='b2b-preset-grid'>" + presetsHtml + customHtml + "</div>" +
      "</div>" +
      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'>" +
          "<span>8대 지표 가중치 <em class='b2b-sum-badge'>합계 " + totalW.toFixed(0) + "%</em></span>" +
          "<div class='b2b-sec-actions'>" +
            "<label class='b2b-inline-toggle'><input type='checkbox' id='b2bAutoNormChk' " + (st.display.autoNormalizeWeights ? "checked" : "") + " /> 100% 자동맞춤 " + tipIcon("autoNorm") + "</label>" +
            "<button type='button' class='b2b-mini-btn' id='b2bResetWeightsBtn'>초기화</button>" +
          "</div>" +
        "</div>" +
        rowsHtml +
      "</div>" +
      "<div class='b2b-ctrl-section' data-focus-key='regulation'>" +
        "<div class='b2b-ctrl-sec-head'>" +
          "<label class='b2b-inline-toggle' style='font-size:inherit;font-weight:inherit;color:inherit;gap:6px;'><input type='checkbox' id='b2bRegPenaltyToggle' " + (regOn ? "checked" : "") + " /> <span>규제지역 감점</span> " + tipIcon("reg_penalty_toggle") + "</label>" +
        "</div>" +
        regRows +
      "</div>"
    );
  }

  function renderFilterTab(st) {
    var f = st.filters;
    var matchCount = appRef.getFilteredSubregionCount();
    var totalCount = appRef.getTotalSubregionCount();
    var grades = ["매우좋음", "좋음", "보통", "나쁨", "매우나쁨"];

    var gradePills = grades.map(function (g) {
      var active = f.grades.indexOf(g) !== -1 ? " active" : "";
      return "<button type='button' class='b2b-grade-pill" + active + "' data-grade='" + g + "'>" + g + "</button>";
    }).join("");

    var scopes = [
      { id: "all", label: "전국 전체" },
      { id: "metro", label: "수도권" },
      { id: "metro5", label: "5대 광역시" },
      { id: "local", label: "지방(도)" }
    ].map(function (sc) {
      return "<button type='button' class='b2b-scope-btn" + (f.regionScope === sc.id ? " active" : "") + "' data-scope='" + sc.id + "'>" + sc.label + "</button>";
    }).join("");

    return (
      "<div class='b2b-filter-banner'>" +
        "<label class='b2b-switch-row'>" +
          "<input type='checkbox' id='b2bFilterEnableChk' " + (f.enabled ? "checked" : "") + " />" +
          "<strong>후보지 스크리닝 필터 활성화</strong> " + tipIcon("filter_master") +
        "</label>" +
        "<div class='b2b-filter-stats'>" +
          "<span>조건 충족: <strong>" + matchCount + "</strong> / " + totalCount + "개 시군구</span>" +
          "<div class='b2b-filter-btns'>" +
            "<button type='button' class='b2b-mini-btn primary' id='b2bShowScreenerBtn'>후보지 보기</button>" +
            "<button type='button' class='b2b-mini-btn' id='b2bResetFilterBtn'>초기화</button>" +
          "</div>" +
        "</div>" +
      "</div>" +

      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'><span>권역 범위 " + tipIcon("filter_scope") + "</span></div>" +
        "<div class='b2b-scope-grid'>" + scopes + "</div>" +
      "</div>" +

      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'><span>종합 등급 & 총점 구간 " + tipIcon("filter_grade") + "</span></div>" +
        "<div class='b2b-grade-grid'>" + gradePills + "</div>" +
        "<div class='b2b-pair-row'>" +
          "<label>최소 총점 <input type='number' class='b2b-f-num' data-fkey='scoreMin' min='0' max='100' value='" + f.scoreMin + "' />점</label>" +
          "<label>최대 총점 <input type='number' class='b2b-f-num' data-fkey='scoreMax' min='0' max='100' value='" + f.scoreMax + "' />점</label>" +
        "</div>" +
      "</div>" +

      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'><span>인구 / 노후도 / 평단가 조건 " + tipIcon("filter_demo") + "</span></div>" +
        "<div class='b2b-pair-row'>" +
          "<label>최소 인구(만명) <input type='number' class='b2b-f-num' data-fkey='popMin' data-scale='10000' min='0' max='1500' step='1' value='" + Math.round(f.popMin / 10000) + "' /></label>" +
          "<label>3년 증감률(%) ≥ <input type='number' class='b2b-f-num' data-fkey='popRateMin' min='-50' max='100' step='0.5' value='" + f.popRateMin + "' /></label>" +
        "</div>" +
        "<div class='b2b-pair-row'>" +
          "<label>평균연차 최소(년) <input type='number' class='b2b-f-num' data-fkey='yearsMin' min='0' max='50' value='" + f.yearsMin + "' /></label>" +
          "<label>평균연차 최대(년) <input type='number' class='b2b-f-num' data-fkey='yearsMax' min='0' max='50' value='" + f.yearsMax + "' /></label>" +
        "</div>" +
        "<div class='b2b-ctrl-row compact'>" +
          "<div class='b2b-ctrl-row-head'><span>평단가 기준 평형</span>" +
            "<select id='b2bPyTypeSel' class='b2b-select-sm'>" +
              "<option value='avg'" + (f.pyPriceType === "avg" ? " selected" : "") + ">전체 평균</option>" +
              "<option value='py20'" + (f.pyPriceType === "py20" ? " selected" : "") + ">20평형</option>" +
              "<option value='py30'" + (f.pyPriceType === "py30" ? " selected" : "") + ">30평형</option>" +
              "<option value='py40'" + (f.pyPriceType === "py40" ? " selected" : "") + ">40평형</option>" +
            "</select>" +
          "</div>" +
          "<div class='b2b-pair-row'>" +
            "<label>최소(만원) <input type='number' class='b2b-f-num' data-fkey='pyPriceMin' min='0' max='20000' step='100' value='" + f.pyPriceMin + "' /></label>" +
            "<label>최대(만원) <input type='number' class='b2b-f-num' data-fkey='pyPriceMax' min='0' max='20000' step='100' value='" + f.pyPriceMax + "' /></label>" +
          "</div>" +
        "</div>" +
      "</div>" +

      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'><span>공급 / 미분양 / 규제 / 구매력 " + tipIcon("filter_risk") + "</span></div>" +
        "<div class='b2b-pair-row'>" +
          "<label>적정대비 공급(%) ≤ <input type='number' class='b2b-f-num' data-fkey='supplyRatioMax' min='0' max='1000' step='10' value='" + f.supplyRatioMax + "' /></label>" +
          "<label>당월 미분양(세대) ≤ <input type='number' class='b2b-f-num' data-fkey='nonSalesMax' min='0' max='50000' step='50' value='" + f.nonSalesMax + "' /></label>" +
        "</div>" +
        "<div class='b2b-pair-row'>" +
          "<label>PIR(년) ≤ <input type='number' class='b2b-f-num' data-fkey='pirMax' min='1' max='50' step='0.5' value='" + f.pirMax + "' /></label>" +
          "<label>K-HAI(%) ≤ <input type='number' class='b2b-f-num' data-fkey='khaiMax' min='10' max='400' step='5' value='" + f.khaiMax + "' /></label>" +
        "</div>" +
        "<div class='b2b-chk-grid'>" +
          "<label><input type='checkbox' class='b2b-f-chk' data-fkey='nonSalesSafeOnly' " + (f.nonSalesSafeOnly ? "checked" : "") + " /> 미분양 안전지역만</label>" +
          "<label><input type='checkbox' class='b2b-f-chk' data-fkey='excludeSpeculative' " + (f.excludeSpeculative ? "checked" : "") + " /> 투기과열 제외</label>" +
          "<label><input type='checkbox' class='b2b-f-chk' data-fkey='excludeAdjusted' " + (f.excludeAdjusted ? "checked" : "") + " /> 조정대상 제외</label>" +
          "<label><input type='checkbox' class='b2b-f-chk' data-fkey='excludePriceCap' " + (f.excludePriceCap ? "checked" : "") + " /> 분상제 제외</label>" +
          "<label><input type='checkbox' class='b2b-f-chk' data-fkey='excludeLandPermit' " + (f.excludeLandPermit ? "checked" : "") + " /> 토허제 제외</label>" +
        "</div>" +
      "</div>"
    );
  }

  function renderLogicTab(st) {
    var th = st.thresholds;
    return (
      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'>" +
          "<span>공급물량 산정 기준 " + tipIcon("logic_supply") + "</span>" +
          "<button type='button' class='b2b-mini-btn' id='b2bResetLogicBtn'>기본값 복원</button>" +
        "</div>" +
        "<div class='b2b-pair-row'>" +
          "<label><span>적정공급 계수(인구×%) " + tipIcon("logic_properRate") + "</span>" +
            "<select class='b2b-select-sm b2b-th-sel' data-th='supplyProperRate' data-type='num'>" +
              "<option value='0.4'" + (th.supplyProperRate === 0.4 ? " selected" : "") + ">0.4% (보수적)</option>" +
              "<option value='0.5'" + (th.supplyProperRate === 0.5 ? " selected" : "") + ">0.5% (표준)</option>" +
              "<option value='0.6'" + (th.supplyProperRate === 0.6 ? " selected" : "") + ">0.6% (두산 원안)</option>" +
            "</select>" +
          "</label>" +
          "<label><span>평가 기간 범위 " + tipIcon("logic_horizon") + "</span>" +
            "<select class='b2b-select-sm b2b-th-sel' data-th='supplyHorizon'>" +
              "<option value='1y'" + (th.supplyHorizon === "1y" ? " selected" : "") + ">당해 연도</option>" +
              "<option value='2y'" + (th.supplyHorizon === "2y" ? " selected" : "") + ">당해+1년 평균</option>" +
              "<option value='3y'" + (th.supplyHorizon === "3y" ? " selected" : "") + ">향후 3년 평균</option>" +
            "</select>" +
          "</label>" +
        "</div>" +
        "<label class='b2b-inline-toggle mt-1'><input type='checkbox' class='b2b-th-chk' data-th='includeNewSupply' " + (th.includeNewSupply ? "checked" : "") + " /> 입주물량 + 분양물량 합산 평가 " + tipIcon("logic_includeNew") + "</label>" +
      "</div>" +

      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'><span>인구 / 노후도 / 가격 / 거래량 임계치 " + tipIcon("logic_thresh") + "</span></div>" +
        "<div class='b2b-pair-row'>" +
          "<label><span>인구 50점 기준(만명) " + tipIcon("logic_popBase") + "</span><input type='number' class='b2b-th-num' data-th='popBase' data-scale='10000' min='3' max='50' value='" + (th.popBase / 10000) + "' /></label>" +
          "<label><span>인구 100점 상한(만명) " + tipIcon("logic_popMax") + "</span><input type='number' class='b2b-th-num' data-th='popMax' data-scale='10000' min='10' max='100' value='" + (th.popMax / 10000) + "' /></label>" +
        "</div>" +
        "<div class='b2b-pair-row'>" +
          "<label><span>인구 증감 비교기간 " + tipIcon("logic_popRatePeriod") + "</span>" +
            "<select class='b2b-select-sm b2b-th-sel' data-th='popRatePeriod'>" +
              "<option value='1y'" + (th.popRatePeriod === "1y" ? " selected" : "") + ">1년 전 대비</option>" +
              "<option value='3y'" + (th.popRatePeriod === "3y" ? " selected" : "") + ">3년 전 대비</option>" +
              "<option value='5y'" + (th.popRatePeriod === "5y" ? " selected" : "") + ">5년 전 대비</option>" +
            "</select>" +
          "</label>" +
          "<label><span>노후도 50점 기준(년) " + tipIcon("logic_yearsBase") + "</span><input type='number' class='b2b-th-num' data-th='yearsBase' min='5' max='30' value='" + th.yearsBase + "' /></label>" +
        "</div>" +
        "<div class='b2b-pair-row'>" +
          "<label><span>가격 모멘텀 구간 " + tipIcon("logic_pricePeriod") + "</span>" +
            "<select class='b2b-select-sm b2b-th-sel' data-th='pricePeriod'>" +
              "<option value='3m'" + (th.pricePeriod === "3m" ? " selected" : "") + ">3개월 비교</option>" +
              "<option value='6m'" + (th.pricePeriod === "6m" ? " selected" : "") + ">6개월 비교</option>" +
              "<option value='1y'" + (th.pricePeriod === "1y" ? " selected" : "") + ">1년 비교</option>" +
            "</select>" +
          "</label>" +
          "<label><span>과소거래 컷오프(건) " + tipIcon("logic_dealCutoff") + "</span><input type='number' class='b2b-th-num' data-th='dealMinAvgCutoff' min='0' max='200' value='" + th.dealMinAvgCutoff + "' /></label>" +
        "</div>" +
        "<div class='b2b-pair-row'>" +
          "<label><span>PIR 내부비중(%) " + tipIcon("logic_pirRatio") + "</span><input type='number' class='b2b-th-num' data-th='pirWeightRatio' min='0' max='100' step='10' value='" + th.pirWeightRatio + "' /></label>" +
          "<label><span>미분양 안전기준(%) " + tipIcon("logic_nsSafe") + "</span><input type='number' class='b2b-th-num' data-th='nonSalesSafeRatio' min='0.5' max='10' step='0.5' value='" + th.nonSalesSafeRatio + "' /></label>" +
        "</div>" +
      "</div>" +

      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'><span>종합 등급 컷오프 점수 " + tipIcon("logic_cutoffs") + "</span></div>" +
        "<div class='b2b-pair-row'>" +
          "<label><span>매우좋음 초과(&gt;) " + tipIcon("logic_cutVG") + "</span><input type='number' class='b2b-th-num' data-th='cutVeryGood' min='50' max='95' value='" + th.cutVeryGood + "' /></label>" +
          "<label><span>좋음 초과(&gt;) " + tipIcon("logic_cutG") + "</span><input type='number' class='b2b-th-num' data-th='cutGood' min='35' max='85' value='" + th.cutGood + "' /></label>" +
        "</div>" +
        "<div class='b2b-pair-row'>" +
          "<label><span>보통 초과(&gt;) " + tipIcon("logic_cutN") + "</span><input type='number' class='b2b-th-num' data-th='cutNormal' min='20' max='70' value='" + th.cutNormal + "' /></label>" +
          "<label><span>나쁨 초과(&gt;) " + tipIcon("logic_cutB") + "</span><input type='number' class='b2b-th-num' data-th='cutBad' min='5' max='50' value='" + th.cutBad + "' /></label>" +
        "</div>" +
      "</div>"
    );
  }

  function renderViewTab(st) {
    var d = st.display;
    var periods = [
      { v: 12, t: "1년" }, { v: 36, t: "3년" }, { v: 60, t: "5년" },
      { v: 84, t: "7년" }, { v: 120, t: "10년" }, { v: 0, t: "전체" }
    ];
    var periodBtns = periods.map(function (p) {
      var act = (!d.customStartYm && !d.customEndYm && d.periodMonths === p.v) ? " active" : "";
      return "<button type='button' class='b2b-scope-btn" + act + "' data-view-period='" + p.v + "'>" + p.t + "</button>";
    }).join("");

    var heatmaps = [
      { v: "total", t: "종합 분양성 총점 (기본)" },
      { v: "enter_volume", t: "공급물량 점수" },
      { v: "years", t: "주택노후도 점수" },
      { v: "non_sales", t: "미분양 안전 점수" },
      { v: "pop", t: "인구 점수" },
      { v: "sales_rate", t: "매매 모멘텀 점수" },
      { v: "rent_rate", t: "전세 모멘텀 점수" },
      { v: "deal", t: "거래량 점수" },
      { v: "PIRBP", t: "PIR / K-HAI 점수" },
      { v: "py_price", t: "평단가 (분양원가 경쟁력)" }
    ].map(function (h) {
      return "<option value='" + h.v + "'" + (d.heatmapMetric === h.v ? " selected" : "") + ">" + h.t + "</option>";
    }).join("");

    var cards = [
      { k: "aiSummary", l: "상단 AI 분양성 종합 평가" },
      { k: "pyPrice", l: "평단가 카드" },
      { k: "years", l: "주택노후 카드" },
      { k: "regulation", l: "규제현황 카드" },
      { k: "pop", l: "인구/세대 카드" },
      { k: "price", l: "매매/전세가 카드" },
      { k: "pirbp", l: "PIR / K-HAI 카드" },
      { k: "deal", l: "거래량 카드" },
      { k: "supply", l: "공급물량 카드" },
      { k: "nonSales", l: "미분양 카드" },
      { k: "rentRatio", l: "전세가율 카드" },
      { k: "aptRank", l: "입지평가 TOP 7" },
      { k: "kbIndex", l: "KB 매매/전세 지수" }
    ].map(function (c) {
      return "<label><input type='checkbox' class='b2b-card-chk' data-card='" + c.k + "' " + (d.visibleCards[c.k] !== false ? "checked" : "") + " /> " + c.l + "</label>";
    }).join("");

    return (
      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'><span>시계열 표시 기간 (R2 최대치 지원) " + tipIcon("view_period") + "</span></div>" +
        "<div class='b2b-scope-grid three'>" + periodBtns + "</div>" +
        "<div class='b2b-pair-row mt-2'>" +
          "<label>시작월(YYYY-MM) <input type='month' id='b2bCustomStartYm' value='" + esc(d.customStartYm) + "' /></label>" +
          "<label>종료월(YYYY-MM) <input type='month' id='b2bCustomEndYm' value='" + esc(d.customEndYm) + "' /></label>" +
        "</div>" +
        "<div class='b2b-sec-actions mt-1'>" +
          "<button type='button' class='b2b-mini-btn primary' id='b2bApplyCustomPeriodBtn'>커스텀 기간 적용</button>" +
          "<button type='button' class='b2b-mini-btn' id='b2bClearCustomPeriodBtn'>커스텀 해제</button>" +
        "</div>" +
      "</div>" +

      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'><span>지도 히트맵 기준 지표 " + tipIcon("view_heatmap") + "</span></div>" +
        "<select id='b2bHeatmapSel' class='b2b-select-full'>" + heatmaps + "</select>" +
      "</div>" +

      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'><span>지도 컬러 팔레트 " + tipIcon("view_palette") + "</span></div>" +
        "<div class='b2b-scope-grid three'>" +
          "<button type='button' class='b2b-scope-btn" + (d.palette === "basic" ? " active" : "") + "' data-pal='basic'>기본</button>" +
          "<button type='button' class='b2b-scope-btn" + (d.palette === "soft" ? " active" : "") + "' data-pal='soft'>소프트</button>" +
          "<button type='button' class='b2b-scope-btn" + (d.palette === "editorial" ? " active" : "") + "' data-pal='editorial'>틸/코랄</button>" +
        "</div>" +
      "</div>" +

      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'><span>대시보드 카드 표시 설정 " + tipIcon("view_cards") + "</span></div>" +
        "<div class='b2b-chk-grid'>" + cards + "</div>" +
      "</div>"
    );
  }

  function renderExportTab() {
    var pins = appRef.pinnedLinks || [];
    var curEv = appRef.getCurrentEvaluated();
    var canPin = curEv && !curEv.isSidoSummary && pins.indexOf(curEv.link) === -1 && pins.length < 3;

    var pinItems = pins.map(function (lnk) {
      var ev = appRef.evaluatedByLink[lnk];
      if (!ev) return "";
      return (
        "<div class='b2b-pin-item'>" +
          "<span><strong>" + esc(ev.name) + "</strong> (" + ev.totalScore.toFixed(1) + "점 / " + ev.grade + ")</span>" +
          "<button type='button' class='b2b-preset-del' data-unpin='" + esc(lnk) + "'>×</button>" +
        "</div>"
      );
    }).join("") || "<div class='b2b-empty-hint'>관심 시군구를 최대 3개까지 담아 비교할 수 있습니다.</div>";

    return (
      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'>" +
          "<span>후보 지역 나란히 비교 (" + pins.length + "/3) " + tipIcon("export_compare") + "</span>" +
          (canPin ? "<button type='button' class='b2b-mini-btn primary' id='b2bPinCurrentBtn'>+ 현재 지역 담기</button>" : "") +
        "</div>" +
        "<div class='b2b-pin-list'>" + pinItems + "</div>" +
        (pins.length >= 2 ? "<button type='button' class='b2b-action-btn primary mt-2' id='b2bOpenCompareBtn'><i class='fa-solid fa-code-compare'></i> " + pins.length + "개 지역 비교 리포트 열기</button>" : "") +
      "</div>" +

      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'><span>워터마크 리포트 출력 (REALRANKUS 각인) " + tipIcon("export_report") + "</span></div>" +
        "<div class='b2b-export-stack'>" +
          "<button type='button' class='b2b-action-btn primary' id='b2bExportPdfBtn'><i class='fa-solid fa-file-pdf'></i> PDF 리포트 저장 (A4 / 워터마크)</button>" +
          "<button type='button' class='b2b-action-btn' id='b2bExportPngBtn'><i class='fa-solid fa-camera'></i> 고해상도 스냅샷 저장 (PNG / 워터마크)</button>" +
          "<button type='button' class='b2b-action-btn' id='b2bExportCsvBtn'><i class='fa-solid fa-file-csv'></i> 필터 충족 후보지 CSV 다운로드</button>" +
        "</div>" +
      "</div>" +

      "<div class='b2b-ctrl-section'>" +
        "<div class='b2b-ctrl-sec-head'><span>분석 설정 공유 / 백업 " + tipIcon("export_config") + "</span></div>" +
        "<div class='b2b-export-stack'>" +
          "<button type='button' class='b2b-action-btn' id='b2bExportConfigBtn'><i class='fa-solid fa-download'></i> 현재 가중치/필터 설정 JSON 저장</button>" +
          "<label class='b2b-action-btn file-label'><i class='fa-solid fa-upload'></i> 설정 JSON 불러오기<input type='file' id='b2bImportConfigInput' accept='.json' hidden /></label>" +
        "</div>" +
      "</div>"
    );
  }

  function renderPanel() {
    var panel = document.getElementById("b2bControlPanel");
    if (!panel || !appRef) return;
    var prevBody = panel.querySelector(".b2b-panel-body");
    var savedScrollTop = prevBody ? prevBody.scrollTop : 0;
    var st = appRef.state;
    var tabs = [
      { id: "weights", icon: "fa-sliders", label: "가중치" },
      { id: "filter", icon: "fa-filter", label: "필터" },
      { id: "logic", icon: "fa-gears", label: "세부기준" },
      { id: "view", icon: "fa-calendar-days", label: "기간/표시" },
      { id: "export", icon: "fa-file-export", label: "비교/출력" }
    ];

    var tabsHtml = tabs.map(function (t) {
      return "<button type='button' class='b2b-tab-btn" + (activeTab === t.id ? " active" : "") + "' data-tab='" + t.id + "'>" +
        "<i class='fa-solid " + t.icon + "'></i><span>" + t.label + "</span></button>";
    }).join("");

    var bodyHtml = "";
    if (activeTab === "weights") bodyHtml = renderWeightsTab(st);
    else if (activeTab === "filter") bodyHtml = renderFilterTab(st);
    else if (activeTab === "logic") bodyHtml = renderLogicTab(st);
    else if (activeTab === "view") bodyHtml = renderViewTab(st);
    else bodyHtml = renderExportTab();

    panel.innerHTML =
      "<div class='b2b-panel-header'>" +
        "<div class='b2b-panel-title'><i class='fa-solid fa-sliders'></i> 상세 설정</div>" +
        "<button type='button' class='b2b-panel-close' id='b2bClosePanelBtn' aria-label='닫기'>×</button>" +
      "</div>" +
      "<div class='b2b-panel-tabs'>" + tabsHtml + "</div>" +
      "<div class='b2b-panel-body'>" + bodyHtml + "</div>";

    var newBody = panel.querySelector(".b2b-panel-body");
    if (newBody && savedScrollTop > 0) {
      newBody.scrollTop = savedScrollTop;
    }

    bindPanelEvents(panel);
  }

  function bindPanelEvents(panel) {
    var st = appRef.state;
    var cfg = root.B2BConfig;

    var closeBtn = panel.querySelector("#b2bClosePanelBtn");
    if (closeBtn) closeBtn.onclick = closePanel;

    panel.querySelectorAll(".b2b-tab-btn").forEach(function (btn) {
      btn.onclick = function () {
        activeTab = btn.getAttribute("data-tab");
        renderPanel();
      };
    });

    // Weights Tab
    panel.querySelectorAll("[data-preset]").forEach(function (btn) {
      btn.onclick = function () {
        var pid = btn.getAttribute("data-preset");
        var p = cfg.PRESETS.find(function (x) { return x.id === pid; });
        if (!p) return;
        st.activePresetId = p.id;
        st.weights = cfg.clone(p.weights);
        st.enabled = cfg.clone(cfg.DEFAULT_ENABLED);
        st.regulation = cfg.clone(p.regulation);
        if (p.thresholds) Object.assign(st.thresholds, p.thresholds);
        lockedWeights = {};
        appRef.onStateChanged("weights");
        renderPanel();
      };
    });

    panel.querySelectorAll("[data-custom-preset]").forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute("data-custom-preset"));
        var list = getCustomPresets(appRef.brand.tenantId);
        if (!list[idx]) return;
        st.activePresetId = "custom_" + idx;
        st.weights = cfg.clone(list[idx].weights);
        st.regulation = cfg.clone(list[idx].regulation);
        st.thresholds = Object.assign(cfg.clone(cfg.DEFAULT_THRESHOLDS), list[idx].thresholds || {});
        appRef.onStateChanged("weights");
        renderPanel();
      };
    });

    panel.querySelectorAll("[data-del-preset]").forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute("data-del-preset"));
        var list = getCustomPresets(appRef.brand.tenantId);
        list.splice(idx, 1);
        saveCustomPresets(appRef.brand.tenantId, list);
        renderPanel();
      };
    });

    var savePresetBtn = panel.querySelector("#b2bSavePresetBtn");
    if (savePresetBtn) {
      savePresetBtn.onclick = function () {
        var name = prompt("저장할 프리셋 이름을 입력하세요 (예: 수도권 재건축 검토)");
        if (!name || !name.trim()) return;
        var list = getCustomPresets(appRef.brand.tenantId);
        list.push({ name: name.trim(), weights: cfg.clone(st.weights), regulation: cfg.clone(st.regulation), thresholds: cfg.clone(st.thresholds) });
        saveCustomPresets(appRef.brand.tenantId, list);
        renderPanel();
      };
    }

    var autoNormChk = panel.querySelector("#b2bAutoNormChk");
    if (autoNormChk) {
      autoNormChk.onchange = function () { st.display.autoNormalizeWeights = autoNormChk.checked; };
    }

    var resetWBtn = panel.querySelector("#b2bResetWeightsBtn");
    if (resetWBtn) {
      resetWBtn.onclick = function () {
        st.activePresetId = "doosan_default";
        st.weights = cfg.clone(cfg.DEFAULT_WEIGHTS);
        st.enabled = cfg.clone(cfg.DEFAULT_ENABLED);
        st.regulation = cfg.clone(cfg.DEFAULT_REGULATION);
        lockedWeights = {};
        appRef.onStateChanged("weights");
        renderPanel();
      };
    }

    panel.querySelectorAll(".b2b-metric-toggle").forEach(function (chk) {
      chk.onchange = function () {
        st.enabled[chk.getAttribute("data-key")] = chk.checked;
        st.activePresetId = "custom";
        appRef.onStateChanged("weights");
        renderPanel();
      };
    });

    panel.querySelectorAll(".b2b-lock-btn").forEach(function (btn) {
      btn.onclick = function () {
        var k = btn.getAttribute("data-lock");
        lockedWeights[k] = !lockedWeights[k];
        renderPanel();
      };
    });

    panel.querySelectorAll(".b2b-weight-range").forEach(function (rng) {
      rng.oninput = function () {
        var k = rng.getAttribute("data-key");
        var numEl = panel.querySelector(".b2b-weight-num[data-key='" + k + "']");
        if (numEl) numEl.value = rng.value;
      };
      rng.onchange = function () {
        st.activePresetId = "custom";
        adjustWeight(rng.getAttribute("data-key"), rng.value);
        renderPanel();
      };
    });

    panel.querySelectorAll(".b2b-weight-num").forEach(function (inp) {
      inp.onchange = function () {
        st.activePresetId = "custom";
        adjustWeight(inp.getAttribute("data-key"), inp.value);
        renderPanel();
      };
    });

    var regToggle = panel.querySelector("#b2bRegPenaltyToggle");
    if (regToggle) {
      regToggle.onchange = function () {
        if (!st.regulation) st.regulation = cfg.clone(cfg.DEFAULT_REGULATION);
        st.regulation.enabled = regToggle.checked;
        if (regToggle.checked && !st.regulation.speculative && !st.regulation.adjusted && !st.regulation.priceCap && !st.regulation.landPermit) {
          st.regulation.speculative = cfg.DEFAULT_REGULATION.speculative;
          st.regulation.adjusted = cfg.DEFAULT_REGULATION.adjusted;
        }
        st.activePresetId = "custom";
        appRef.onStateChanged("weights");
        renderPanel();
      };
    }

    panel.querySelectorAll(".b2b-reg-range").forEach(function (rng) {
      rng.oninput = function () {
        var rk = rng.getAttribute("data-reg");
        var numEl = panel.querySelector(".b2b-reg-num[data-reg='" + rk + "']");
        if (numEl) numEl.value = rng.value;
      };
      rng.onchange = function () {
        var rk = rng.getAttribute("data-reg");
        st.regulation[rk] = Math.max(0, Math.min(30, Number(rng.value) || 0));
        st.activePresetId = "custom";
        appRef.onStateChanged("weights");
        renderPanel();
      };
    });

    panel.querySelectorAll(".b2b-reg-num").forEach(function (inp) {
      inp.onchange = function () {
        var rk = inp.getAttribute("data-reg");
        st.regulation[rk] = Math.max(0, Math.min(30, Number(inp.value) || 0));
        st.activePresetId = "custom";
        appRef.onStateChanged("weights");
        renderPanel();
      };
    });

    // Filter Tab
    var fEnable = panel.querySelector("#b2bFilterEnableChk");
    if (fEnable) {
      fEnable.onchange = function () {
        st.filters.enabled = fEnable.checked;
        appRef.onStateChanged("filters");
        renderPanel();
      };
    }
    var showScreener = panel.querySelector("#b2bShowScreenerBtn");
    if (showScreener) {
      showScreener.onclick = function () {
        st.filters.enabled = true;
        appRef.openScreenerView();
        if (window.innerWidth < 1024) closePanel();
      };
    }
    var resetFBtn = panel.querySelector("#b2bResetFilterBtn");
    if (resetFBtn) {
      resetFBtn.onclick = function () {
        st.filters = cfg.clone(cfg.DEFAULT_FILTERS);
        appRef.onStateChanged("filters");
        renderPanel();
      };
    }
    panel.querySelectorAll("[data-scope]").forEach(function (btn) {
      btn.onclick = function () {
        st.filters.enabled = true;
        st.filters.regionScope = btn.getAttribute("data-scope");
        appRef.onStateChanged("filters");
        renderPanel();
      };
    });
    panel.querySelectorAll("[data-grade]").forEach(function (btn) {
      btn.onclick = function () {
        st.filters.enabled = true;
        var g = btn.getAttribute("data-grade");
        var idx = st.filters.grades.indexOf(g);
        if (idx >= 0) st.filters.grades.splice(idx, 1);
        else st.filters.grades.push(g);
        appRef.onStateChanged("filters");
        renderPanel();
      };
    });
    panel.querySelectorAll(".b2b-f-num").forEach(function (inp) {
      inp.onchange = function () {
        st.filters.enabled = true;
        var k = inp.getAttribute("data-fkey");
        var scale = Number(inp.getAttribute("data-scale")) || 1;
        st.filters[k] = (Number(inp.value) || 0) * scale;
        appRef.onStateChanged("filters");
        renderPanel();
      };
    });
    var pySel = panel.querySelector("#b2bPyTypeSel");
    if (pySel) {
      pySel.onchange = function () {
        st.filters.enabled = true;
        st.filters.pyPriceType = pySel.value;
        appRef.onStateChanged("filters");
        renderPanel();
      };
    }
    panel.querySelectorAll(".b2b-f-chk").forEach(function (chk) {
      chk.onchange = function () {
        st.filters.enabled = true;
        st.filters[chk.getAttribute("data-fkey")] = chk.checked;
        appRef.onStateChanged("filters");
        renderPanel();
      };
    });

    // Logic Tab
    var resetLBtn = panel.querySelector("#b2bResetLogicBtn");
    if (resetLBtn) {
      resetLBtn.onclick = function () {
        st.thresholds = cfg.clone(cfg.DEFAULT_THRESHOLDS);
        appRef.onStateChanged("logic");
        renderPanel();
      };
    }
    panel.querySelectorAll(".b2b-th-sel").forEach(function (sel) {
      sel.onchange = function () {
        var k = sel.getAttribute("data-th");
        st.thresholds[k] = sel.getAttribute("data-type") === "num" ? Number(sel.value) : sel.value;
        st.activePresetId = "custom";
        appRef.onStateChanged("logic");
        renderPanel();
      };
    });
    panel.querySelectorAll(".b2b-th-chk").forEach(function (chk) {
      chk.onchange = function () {
        st.thresholds[chk.getAttribute("data-th")] = chk.checked;
        st.activePresetId = "custom";
        appRef.onStateChanged("logic");
        renderPanel();
      };
    });
    panel.querySelectorAll(".b2b-th-num").forEach(function (inp) {
      inp.onchange = function () {
        var k = inp.getAttribute("data-th");
        var scale = Number(inp.getAttribute("data-scale")) || 1;
        st.thresholds[k] = (Number(inp.value) || 0) * scale;
        st.activePresetId = "custom";
        appRef.onStateChanged("logic");
        renderPanel();
      };
    });

    // View Tab
    panel.querySelectorAll("[data-view-period]").forEach(function (btn) {
      btn.onclick = function () {
        st.display.periodMonths = Number(btn.getAttribute("data-view-period"));
        st.display.customStartYm = "";
        st.display.customEndYm = "";
        appRef.onStateChanged("period");
        renderPanel();
      };
    });
    var applyCustomP = panel.querySelector("#b2bApplyCustomPeriodBtn");
    if (applyCustomP) {
      applyCustomP.onclick = function () {
        st.display.customStartYm = (panel.querySelector("#b2bCustomStartYm").value || "");
        st.display.customEndYm = (panel.querySelector("#b2bCustomEndYm").value || "");
        appRef.onStateChanged("period");
        renderPanel();
      };
    }
    var clearCustomP = panel.querySelector("#b2bClearCustomPeriodBtn");
    if (clearCustomP) {
      clearCustomP.onclick = function () {
        st.display.customStartYm = "";
        st.display.customEndYm = "";
        appRef.onStateChanged("period");
        renderPanel();
      };
    }
    var hmSel = panel.querySelector("#b2bHeatmapSel");
    if (hmSel) {
      hmSel.onchange = function () {
        st.display.heatmapMetric = hmSel.value;
        appRef.onStateChanged("heatmap");
      };
    }
    panel.querySelectorAll("[data-pal]").forEach(function (btn) {
      btn.onclick = function () {
        st.display.palette = btn.getAttribute("data-pal");
        if (typeof bizSetPalette === "function") bizSetPalette(st.display.palette);
        appRef.onStateChanged("heatmap");
        renderPanel();
      };
    });
    panel.querySelectorAll(".b2b-card-chk").forEach(function (chk) {
      chk.onchange = function () {
        st.display.visibleCards[chk.getAttribute("data-card")] = chk.checked;
        appRef.onStateChanged("cards");
      };
    });

    // Export & Compare Tab
    var pinBtn = panel.querySelector("#b2bPinCurrentBtn");
    if (pinBtn) {
      pinBtn.onclick = function () { appRef.pinCurrentRegion(); renderPanel(); };
    }
    panel.querySelectorAll("[data-unpin]").forEach(function (btn) {
      btn.onclick = function () { appRef.unpinRegion(btn.getAttribute("data-unpin")); renderPanel(); };
    });
    var cmpBtn = panel.querySelector("#b2bOpenCompareBtn");
    if (cmpBtn) {
      cmpBtn.onclick = function () { appRef.openCompareModal(); };
    }
    var pdfBtn = panel.querySelector("#b2bExportPdfBtn");
    if (pdfBtn) pdfBtn.onclick = function () { closePanel(); setTimeout(function () { root.B2BExport.exportPDF(appRef); }, 220); };
    var pngBtn = panel.querySelector("#b2bExportPngBtn");
    if (pngBtn) pngBtn.onclick = function () { closePanel(); setTimeout(function () { root.B2BExport.exportSnapshot(appRef); }, 220); };
    var csvBtn = panel.querySelector("#b2bExportCsvBtn");
    if (csvBtn) csvBtn.onclick = function () { appRef.exportFilteredCSV(); };

    var expCfg = panel.querySelector("#b2bExportConfigBtn");
    if (expCfg) {
      expCfg.onclick = function () {
        var blob = new Blob([JSON.stringify(st, null, 2)], { type: "application/json" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "REALRANKUS_설정_" + new Date().toISOString().slice(0, 10) + ".json";
        a.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      };
    }
    var impCfg = panel.querySelector("#b2bImportConfigInput");
    if (impCfg) {
      impCfg.onchange = function () {
        var file = impCfg.files && impCfg.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var loaded = JSON.parse(reader.result);
            if (loaded.weights) st.weights = Object.assign(cfg.clone(cfg.DEFAULT_WEIGHTS), loaded.weights);
            if (loaded.enabled) st.enabled = Object.assign(cfg.clone(cfg.DEFAULT_ENABLED), loaded.enabled);
            if (loaded.regulation) st.regulation = Object.assign(cfg.clone(cfg.DEFAULT_REGULATION), loaded.regulation);
            if (loaded.thresholds) st.thresholds = Object.assign(cfg.clone(cfg.DEFAULT_THRESHOLDS), loaded.thresholds);
            if (loaded.filters) st.filters = Object.assign(cfg.clone(cfg.DEFAULT_FILTERS), loaded.filters);
            appRef.onStateChanged("weights");
            renderPanel();
          } catch (e) {
            alert("올바른 설정 JSON 파일이 아닙니다.");
          }
        };
        reader.readAsText(file);
      };
    }
  }

  var tooltipEl = null;

  function ensureTooltipEl() {
    if (!tooltipEl) {
      tooltipEl = document.createElement("div");
      tooltipEl.id = "b2bFloatingTooltip";
      tooltipEl.className = "b2b-floating-tooltip";
      document.body.appendChild(tooltipEl);
    }
    return tooltipEl;
  }

  function showFloatingTooltip(target) {
    var txt = target && target.getAttribute("data-tip");
    if (!txt) return;
    var tip = ensureTooltipEl();
    tip.textContent = txt;
    tip.style.left = "0px";
    tip.style.top = "0px";
    tip.classList.add("show");

    var rect = target.getBoundingClientRect();
    var tipRect = tip.getBoundingClientRect();
    var margin = 12;

    var left = rect.left + rect.width / 2 - tipRect.width / 2;
    if (left < margin) left = margin;
    if (left + tipRect.width > window.innerWidth - margin) {
      left = window.innerWidth - tipRect.width - margin;
    }

    var top = rect.top - tipRect.height - 10;
    if (top < margin) {
      top = rect.bottom + 10;
    }
    if (top + tipRect.height > window.innerHeight - margin) {
      top = Math.max(margin, window.innerHeight - tipRect.height - margin);
    }

    tip.style.left = Math.round(left) + "px";
    tip.style.top = Math.round(top) + "px";
  }

  function hideFloatingTooltip() {
    if (tooltipEl) tooltipEl.classList.remove("show");
  }

  function bindGlobalTooltipEvents() {
    document.addEventListener("mouseenter", function (e) {
      var t = e.target && e.target.closest ? e.target.closest(".b2b-help-tip") : null;
      if (t) showFloatingTooltip(t);
    }, true);
    document.addEventListener("mouseleave", function (e) {
      var t = e.target && e.target.closest ? e.target.closest(".b2b-help-tip") : null;
      if (t) hideFloatingTooltip();
    }, true);
    document.addEventListener("focusin", function (e) {
      var t = e.target && e.target.closest ? e.target.closest(".b2b-help-tip") : null;
      if (t) showFloatingTooltip(t);
    }, true);
    document.addEventListener("focusout", function (e) {
      var t = e.target && e.target.closest ? e.target.closest(".b2b-help-tip") : null;
      if (t) hideFloatingTooltip();
    }, true);
    document.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest(".b2b-help-tip") : null;
      if (t) {
        e.preventDefault();
        e.stopPropagation();
        showFloatingTooltip(t);
      } else {
        hideFloatingTooltip();
      }
    });
    window.addEventListener("scroll", hideFloatingTooltip, true);
  }

  root.B2BControls = {
    init: function (app) {
      appRef = app;
      var backdrop = document.getElementById("b2bControlBackdrop");
      if (backdrop) backdrop.onclick = closePanel;
      bindGlobalTooltipEvents();
    },
    open: openPanel,
    close: closePanel,
    toggle: togglePanel,
    refresh: function () { if (isOpen) renderPanel(); }
  };
})(window);
