/**
 * RealRankus B2B 리디자인 (?) 산출명세 모달 + 지역 비교 모달 (b2b_modal.js)
 * - Tab 1: 선택 지역 실시간 점수 산출 내역 (Live Breakdown)
 * - Tab 2: 현재 콘트롤 패널 설정이 반영된 동적 평가 기준표
 * - 3개 지역 나란히 비교 모달 포함
 */
(function (root) {
  "use strict";

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function gradeColor(grade) {
    if (typeof bizGetStatusColor === "function") return bizGetStatusColor(grade).fill;
    var map = { "매우좋음": "#2F9E66", "좋음": "#82C99A", "보통": "#F6D879", "나쁨": "#F29F74", "매우나쁨": "#E05A5A" };
    return map[grade] || "#94A3B8";
  }

  function buildAlgorithmHtml(key, st) {
    var th = st.thresholds;
    var reg = st.regulation;

    if (key === "pop") {
      return (
        "<div class='b2b-guide-card'>" +
          "<h6>1. 인구수 규모 점수 (현재 기준)</h6>" +
          "<ul>" +
            "<li>기준: 인구수 <strong>" + (th.popBase / 10000).toFixed(0) + "만명 = 50점</strong></li>" +
            "<li>상한: <strong>" + (th.popMax / 10000).toFixed(0) + "만명 이상 = 100점</strong> / 하한: <strong>" + (th.popMin / 10000).toFixed(0) + "만명 미만 = 0점</strong></li>" +
          "</ul>" +
        "</div>" +
        "<div class='b2b-guide-card'>" +
          "<h6>2. 인구 증감률 가감점</h6>" +
          "<ul>" +
            "<li>비교 기간: <strong>" + (th.popRatePeriod === "1y" ? "1년 전" : th.popRatePeriod === "5y" ? "5년 전" : "3년 전") + " 대비 증감률(%) × " + th.popRateMultiplier + "</strong>를 기본 점수에 가감합니다.</li>" +
            "<li>최종 점수는 0~100점 범위로 보정됩니다.</li>" +
          "</ul>" +
        "</div>"
      );
    }

    if (key === "years") {
      return (
        "<div class='b2b-guide-card'>" +
          "<h6>주택노후도 평가 원리 (분양성 관점)</h6>" +
          "<ul>" +
            "<li>분양 시장에서는 기존 아파트가 노후될수록 <strong>신축 갈아타기(교체) 수요</strong>가 높아진다고 판단합니다.</li>" +
            "<li>현재 설정: 평균연차 <strong>" + th.yearsBase + "년 = 50점</strong> 기준, 연차 1년 증감 시 <strong>±" + th.yearsSlope.toFixed(2) + "점</strong> 가감 (0~100점).</li>" +
          "</ul>" +
        "</div>"
      );
    }

    if (key === "sales_rate" || key === "rent_rate" || key === "price") {
      var pLabel = th.pricePeriod === "6m" ? "6개월" : th.pricePeriod === "1y" ? "1년" : "3개월";
      return (
        "<div class='b2b-guide-card'>" +
          "<h6>매매/전세 가격 모멘텀 알고리즘</h6>" +
          "<ul>" +
            "<li>단기 환산 상승률(1개월 상승률 × 비교개월)과 <strong>" + pLabel + " 상승률</strong>의 편차를 비교합니다.</li>" +
            "<li>편차가 중립 밴드(<strong>±" + th.priceNeutralBand + "%</strong>) 이내면 50점(보합)을 부여합니다.</li>" +
          "</ul>" +
          "<table class='b2b-guide-table'>" +
            "<thead><tr><th>단기 가속/감속</th><th>구간 조건</th><th>흐름 판정</th></tr></thead>" +
            "<tbody>" +
              "<tr><td rowspan='3'><strong>단기 가속</strong><br>(단기 &gt; 비교)</td><td>단기 &gt; 0, 비교 &gt; 0</td><td><strong style='color:#15803d'>강한 상승</strong></td></tr>" +
              "<tr><td>단기 ≥ 0, 비교 &lt; 0</td><td><strong style='color:#0f766e'>상승 전환</strong></td></tr>" +
              "<tr><td>단기 &lt; 0, 비교 &lt; 0</td><td><strong style='color:#d97706'>약한 하락</strong></td></tr>" +
              "<tr><td rowspan='3'><strong>단기 감속</strong><br>(단기 &lt; 비교)</td><td>단기 &gt; 0, 비교 &gt; 0</td><td><strong style='color:#2563eb'>약한 상승</strong></td></tr>" +
              "<tr><td>단기 &lt; 0, 비교 ≥ 0</td><td><strong style='color:#ea580c'>하락 전환</strong></td></tr>" +
              "<tr><td>단기 &lt; 0, 비교 &lt; 0</td><td><strong style='color:#dc2626'>강한 하락</strong></td></tr>" +
            "</tbody>" +
          "</table>" +
        "</div>"
      );
    }

    if (key === "deal") {
      return (
        "<div class='b2b-guide-card'>" +
          "<h6>거래량 활성화 평가 기준</h6>" +
          "<ul>" +
            "<li>장기 평균 거래량 대비 당월 매매 거래량 비율로 산출합니다.</li>" +
            "<li>평균 대비 <strong>±" + th.dealNeutralBand + "% 이내 = 50점</strong>, 편차에 따라 0~100점 차등 부여.</li>" +
            "<li>장기 평균 거래량이 <strong>" + th.dealMinAvgCutoff + "건 이하</strong>인 극저유동성 지역은 <strong>0점</strong> 처리합니다.</li>" +
          "</ul>" +
        "</div>"
      );
    }

    if (key === "enter_volume" || key === "supply") {
      var hLabel = th.supplyHorizon === "2y" ? "당해+1년 연평균" : th.supplyHorizon === "3y" ? "향후 3년 연평균" : "당해 연도";
      return (
        "<div class='b2b-guide-card'>" +
          "<h6>공급물량 수급 균형 기준</h6>" +
          "<ul>" +
            "<li>적정 공급량 = <strong>인구수 × " + th.supplyProperRate + "%</strong> (50점 기준)</li>" +
            "<li>평가 공급량 = <strong>" + hLabel + "</strong> (" + (th.includeNewSupply ? "입주물량 + 분양물량 합산" : "입주물량 단독") + ")</li>" +
            "<li>적정 대비 100% 이상 공급 부족 시 <strong>100점</strong>, 100% 이상 공급 과다 시 <strong>0점</strong>.</li>" +
          "</ul>" +
        "</div>"
      );
    }

    if (key === "non_sales") {
      return (
        "<div class='b2b-guide-card'>" +
          "<h6>연속 미분양 리스크 감점표</h6>" +
          "<table class='b2b-guide-table'>" +
            "<thead><tr><th>구분</th><th>감소 추세</th><th>증가 추세</th></tr></thead>" +
            "<tbody>" +
              "<tr><td>6개월 평균 = 0 (위험 없음)</td><td colspan='2'><strong>100점</strong></td></tr>" +
              "<tr><td>6개월 평균 &lt; 적정공급 × " + th.nonSalesSafeRatio + "%</td><td colspan='2'><strong>80점 (위험 적음)</strong></td></tr>" +
              "<tr><td>3개월 연속 미분양</td><td>60점</td><td>50점</td></tr>" +
              "<tr><td>4개월 연속 미분양</td><td>45점</td><td>35점</td></tr>" +
              "<tr><td>5개월 연속 미분양</td><td>25점</td><td>15점</td></tr>" +
              "<tr><td>6개월 연속 미분양</td><td>10점</td><td>0점</td></tr>" +
              "<tr><td>전월 대비 적정공급 × " + th.nonSalesSurgeRatio + "% 초과 급증</td><td colspan='2'><strong style='color:#dc2626'>15점 (미분양 급증 경보)</strong></td></tr>" +
            "</tbody>" +
          "</table>" +
        "</div>"
      );
    }

    if (key === "PIRBP") {
      return (
        "<div class='b2b-guide-card'>" +
          "<h6>PIR & K-HAI (주택구입부담지수) 평가 기준</h6>" +
          "<ul>" +
            "<li><strong>PIR</strong>: 가구 연평균 소득으로 주택을 매수하는 데 걸리는 연수.</li>" +
            "<li><strong>K-HAI</strong>: 중간소득 가구가 표준 대출로 주택 구입 시 원리금 상환 부담 지수 (100 초과 시 부담 과중).</li>" +
            "<li>1년 전 대비 상승폭에 따라 차등 배점: <strong>≤0% (100점) / ≤2% (80점) / ≤4% (60점) / ≤6% (30점) / &gt;6% (0점)</strong></li>" +
            "<li>현재 내부 비중: <strong>PIR " + th.pirWeightRatio + "% : K-HAI " + (100 - th.pirWeightRatio) + "%</strong></li>" +
          "</ul>" +
        "</div>"
      );
    }

    if (key === "regulation") {
      var regStatusHtml = (reg && reg.enabled)
        ? ("<ul>" +
            "<li>투기과열지구: <strong>-" + reg.speculative + "%</strong> / 조정대상지역: <strong>-" + reg.adjusted + "%</strong></li>" +
            "<li>분양가상한제: <strong>-" + reg.priceCap + "%</strong> / 토지거래허가: <strong>-" + reg.landPermit + "%</strong></li>" +
          "</ul>")
        : "<p>현재 규제지역 총점 감점은 <strong>끄기(미적용)</strong> 상태입니다. 상세 설정의 가중치 탭에서 규제지역 패널티를 켜고 감점률을 조정할 수 있습니다.</p>";
      return (
        "<div class='b2b-guide-card'>" +
          "<h6>규제지역 현황 및 패널티 설정</h6>" +
          regStatusHtml +
          "<table class='b2b-guide-table mt-2'>" +
            "<thead><tr><th>구분</th><th>규제지역(조정/투기)</th><th>비규제지역</th></tr></thead>" +
            "<tbody>" +
              "<tr><td>청약 1순위</td><td>가입 24개월 / 무주택/1주택 세대주</td><td>가입 6개월 / 세대원/다주택 가능</td></tr>" +
              "<tr><td>중도금 대출</td><td>세대당 1건 / LTV 40~50%</td><td>세대당 2건 / LTV 60~70%</td></tr>" +
              "<tr><td>세제 / 전매</td><td>양도세 중과 / 실거주/전매제한 강화</td><td>기본세율 / 장특공제 적용</td></tr>" +
            "</tbody>" +
          "</table>" +
        "</div>"
      );
    }

    if (key === "rent_ratio") {
      return (
        "<div class='b2b-guide-card'>" +
          "<h6>전세가율 참고 지표 안내</h6>" +
          "<ul>" +
            "<li>매매가 대비 전세가 비율(전세가율)은 지역 실수요 하방 지지력과 갭투자 여력을 가늠하는 핵심 보조 지표입니다.</li>" +
            "<li>10년 평균선 대비 현재 전세가율이 높고 매매가 상승 전환 시 실수요 기반 분양성이 양호한 신호로 해석합니다.</li>" +
          "</ul>" +
        "</div>"
      );
    }

    if (key === "aptrank_list") {
      return (
        "<div class='b2b-guide-card'>" +
          "<h6>리얼랭커스 아파트 입지평가 TOP 7</h6>" +
          "<table class='b2b-guide-table'>" +
            "<thead><tr><th>영역</th><th>세부 평가 항목</th></tr></thead>" +
            "<tbody>" +
              "<tr><td><strong>주거</strong></td><td>세대수, 연차, 주차대수, 난방, 욕실, 현관구조 (재건축: 용적률/건폐율)</td></tr>" +
              "<tr><td><strong>교통</strong></td><td>역세권, 30분/1시간 내 거점역 도달, 노선 중요도</td></tr>" +
              "<tr><td><strong>인프라</strong></td><td>백화점, 몰, 대형마트, 병원, 공원 (감점: 혐오시설)</td></tr>" +
              "<tr><td><strong>교육</strong></td><td>초등 전출입/거리, 중학교 학업성취도, 학원가 (감점: 유흥시설)</td></tr>" +
            "</tbody>" +
          "</table>" +
        "</div>"
      );
    }

    if (key === "sales_rent_index") {
      return (
        "<div class='b2b-guide-card'>" +
          "<h6>KB부동산 매매/전세 가격지수</h6>" +
          "<ul>" +
            "<li>2022년 1월 기준 <strong>100.0</strong>으로 산출된 월간 부동산 가격지수입니다.</li>" +
            "<li>상단 시계열 기간 선택 바(1년~전체 최대치 및 커스텀 구간)와 연동되어 장기 사이클을 한눈에 파악할 수 있습니다.</li>" +
          "</ul>" +
        "</div>"
      );
    }

    if (key === "gli_fs") {
      return (
        "<div class='b2b-guide-card'>" +
          "<h6>적정 분양가 가이드라인 & 동별 리스크 산출 원리</h6>" +
          "<ul>" +
            "<li><strong>입지점수</strong>: 리얼랭커스 단지별 주거·교통·인프라·교육 종합 평가 점수입니다.</li>" +
            "<li><strong>적정 분양 가이드라인</strong>: 해당 시군구 내 전체 단지의 입지점수와 실거래 평단가 간 회귀분석에 신축 프리미엄(준공 7년 이하 시세 대비)을 보정해 산출한 적정 분양가 상한 기준선입니다.</li>" +
            "<li><strong>가치 대비 괴리도</strong>: 현재 시세가 입지 가치 추정가보다 낮으면 <strong>음수(-, 저평가/분양가 여력)</strong>, 높으면 <strong>양수(+, 고평가/분양가 저항선)</strong>를 의미합니다.</li>" +
            "<li><strong>예상 미분양 리스크(%)</strong>: 관내 미분양 누적 규모·증가 추세, 가치 대비 괴리도, 시세 변동성(잔차 표준편차)을 로지스틱 확률 모형으로 결합해 산출합니다.</li>" +
            "<li><strong>급지 포지션</strong>: 시군구 내 상위 3급지 비중과 평균 급지를 기준으로 하이엔드/중대형 적합 지역과 실수요/분양가 민감 지역을 구분합니다.</li>" +
          "</ul>" +
        "</div>"
      );
    }

    if (key === "spillover_expected") {
      return (
        "<div class='b2b-guide-card'>" +
          "<h6>광역 공급 전이 & 경쟁 분양예정 단지 산출 원리</h6>" +
          "<ul>" +
            "<li><strong>광역 생활권 합산 공급률(%)</strong>: 행정구역 내부 공급만 볼 때 발생하는 착시(예: 자체 공급 0세대이나 바로 옆 행정구 대단지 입주)를 보정하기 위해 <strong>반경 12km 이내 인접 시군구의 공급 물량을 거리 감쇠 가중치로 합산</strong>한 실질 공급 압력 지표입니다.</li>" +
            "<li><strong>자체 대비 전이(+/-%p)</strong>: 자체 공급률 대비 인접 지역 공급으로 인해 추가로 유입되는 공급 압력 변화 폭입니다.</li>" +
            "<li><strong>경쟁 분양예정 단지</strong>: 매월 갱신되는 전국 분양예정 DB에서 해당 시군구 내 향후 직접 청약 경쟁이 예상되는 주요 예정 단지와 세대수를 추출해 표시합니다.</li>" +
          "</ul>" +
        "</div>"
      );
    }

    return "<div class='b2b-guide-card'><p>해당 지표의 상세 설명입니다.</p></div>";
  }

  var MODAL_META = {
    pop: { title: "인구 / 세대수 평가 명세", icon: "fa-users", metricKey: "pop", source: "행정안전부" },
    years: { title: "주택노후도 평가 명세", icon: "fa-building-circle-check", metricKey: "years", source: "네이버 부동산 / 건축물대장" },
    price: { title: "매매 / 전세 가격 모멘텀 명세", icon: "fa-chart-line", metricKey: "sales_rate", source: "한국부동산원" },
    deal: { title: "거래량 활성화 평가 명세", icon: "fa-right-left", metricKey: "deal", source: "한국부동산원" },
    supply: { title: "공급물량 수급 균형 명세", icon: "fa-city", metricKey: "enter_volume", source: "아실 / 부동산R114 / 한국부동산원" },
    non_sales: { title: "미분양 리스크 평가 명세", icon: "fa-triangle-exclamation", metricKey: "non_sales", source: "한국부동산원" },
    PIRBP: { title: "PIR / K-HAI 구매력 평가 명세", icon: "fa-scale-balanced", metricKey: "PIRBP", source: "주택금융통계시스템" },
    regulation: { title: "규제현황 안내", icon: "fa-gavel", metricKey: null, source: "국토교통부" },
    rent_ratio: { title: "전세가율 지표 안내", icon: "fa-percent", metricKey: null, source: "한국부동산원" },
    aptrank_list: { title: "입지평가 TOP 7 안내", icon: "fa-ranking-star", metricKey: null, source: "리얼랭커스(REALRANKUS)" },
    sales_rent_index: { title: "KB부동산 매매/전세 지수 안내", icon: "fa-chart-area", metricKey: null, source: "KB부동산" },
    py_price: { title: "평형별 평단가 상세 분석", icon: "fa-won-sign", metricKey: null, source: "한국부동산원 / 실거래가" },
    gli_fs: { title: "적정 분양가 가이드라인 & 동별 리스크 안내", icon: "fa-bullseye", metricKey: null, source: "리얼랭커스(REALRANKUS) 월간 단지 평가" },
    spillover_expected: { title: "광역 공급 전이 & 경쟁 분양예정 단지 안내", icon: "fa-map-location-dot", metricKey: null, source: "리얼랭커스(REALRANKUS) / 분양예정 DB" }
  };

  function openGuideModal(key, appRef) {
    var meta = MODAL_META[key] || { title: "지표 상세 안내", icon: "fa-circle-info", metricKey: null, source: "REALRANKUS" };
    var st = appRef.state;
    var ev = appRef.getCurrentEvaluated();
    var mKey = meta.metricKey;
    var mData = (ev && mKey && ev.metrics) ? ev.metrics[mKey] : null;
    var defW = mKey ? root.B2BConfig.DEFAULT_WEIGHTS[mKey] : null;

    var badgeHtml = "";
    if (mData) {
      var curW = mData.enabled ? mData.weightPct : 0;
      var wChanged = defW !== null && Math.abs(curW - defW) > 0.2;
      badgeHtml =
        "<div class='b2b-modal-badges'>" +
          "<span class='b2b-score-pill' style='background:" + gradeColor(mData.grade) + "'>" + mData.score.toFixed(1) + "점 / " + mData.grade + "</span>" +
          "<span class='b2b-weight-pill" + (wChanged ? " changed" : "") + "'>적용 비중 " + curW.toFixed(1) + "%" + (wChanged ? " (기본 " + defW + "%)" : "") + "</span>" +
          "<span class='b2b-contrib-pill'>총점 기여 +" + mData.contribution.toFixed(2) + "점</span>" +
        "</div>";
    } else if (key === "gli_fs" && ev && appRef && appRef.addonByLink && appRef.addonByLink[ev.link] && appRef.addonByLink[ev.link].gliFs) {
      var gInfo = appRef.addonByLink[ev.link].gliFs;
      var ccInfo = appRef.addonByLink[ev.link].cityClass;
      breakdownHtml =
        "<div class='b2b-guide-card'>" +
          "<h6>" + esc(ev.name) + " 실시간 회귀 산출 요약 (분석 " + gInfo.complexCount + "개 단지)</h6>" +
          "<div class='b2b-step-list'>" +
            "<div class='b2b-step-item'><span class='b2b-step-num'>1</span><div><div class='b2b-step-lbl'>적정 분양 가이드라인 / 현재 평균 평단가</div><div class='b2b-step-val'>@" + gInfo.fairGuideline.toLocaleString() + "만원 / 현재 @" + gInfo.currentAvgPy.toLocaleString() + "만원</div></div></div>" +
            "<div class='b2b-step-item'><span class='b2b-step-num'>2</span><div><div class='b2b-step-lbl'>가치 대비 괴리도 / 예상 미분양 리스크</div><div class='b2b-step-val'>" + (gInfo.gapPct > 0 ? "+" : "") + gInfo.gapPct.toFixed(1) + "% / 미분양 리스크 " + gInfo.unsoldRiskProb.toFixed(1) + "%</div></div></div>" +
            "<div class='b2b-step-item'><span class='b2b-step-num'>3</span><div><div class='b2b-step-lbl'>입지점수 1점당 가치 / 시장 변동성(표준편차)</div><div class='b2b-step-val'>점당 " + gInfo.pricePerGli.toFixed(1) + "만원 / 변동성 ±" + gInfo.volatility.toLocaleString() + "만원 (R² " + gInfo.r2Pct.toFixed(1) + "%)</div></div></div>" +
            (ccInfo ? "<div class='b2b-step-item'><span class='b2b-step-num'>4</span><div><div class='b2b-step-lbl'>급지 포지션</div><div class='b2b-step-val'>" + esc(ccInfo.tierLabel) + " (평균 " + ccInfo.avgTier + "급지, 상위 3급지 " + ccInfo.topTierRatio.toFixed(0) + "%)</div></div></div>" : "") +
          "</div>" +
        "</div>";
    } else if (key === "spillover_expected" && ev && appRef && appRef.addonByLink && appRef.addonByLink[ev.link]) {
      var spInfo = appRef.addonByLink[ev.link].spillover;
      var exInfo = appRef.addonByLink[ev.link].expectedSupply;
      breakdownHtml =
        "<div class='b2b-guide-card'>" +
          "<h6>" + esc(ev.name) + " 광역 생활권 공급 및 예정 단지 요약</h6>" +
          "<div class='b2b-step-list'>" +
            (spInfo ? "<div class='b2b-step-item'><span class='b2b-step-num'>1</span><div><div class='b2b-step-lbl'>자체 공급률 → 반경 12km 합산 공급률</div><div class='b2b-step-val'>" + spInfo.selfSupplyPct.toFixed(1) + "% → " + spInfo.combinedSupplyPct.toFixed(1) + "% (" + (spInfo.deltaPct >= 0 ? "+" : "") + spInfo.deltaPct.toFixed(1) + "%p, 인접 " + spInfo.neighborCount + "개 시군구)</div></div></div>" : "") +
            (exInfo ? "<div class='b2b-step-item'><span class='b2b-step-num'>2</span><div><div class='b2b-step-lbl'>직접 경쟁 분양예정 단지</div><div class='b2b-step-val'>총 " + exInfo.count + "개 단지 / " + exInfo.totalHouseholds.toLocaleString() + "세대</div></div></div>" : "") +
          "</div>" +
        "</div>";
    } else if (key === "regulation" && ev) {
      var hasReg = ev.activeRegs && ev.activeRegs.length > 0;
      badgeHtml =
        "<div class='b2b-modal-badges'>" +
          "<span class='b2b-score-pill' style='background:" + (hasReg ? "#E05A5A" : "#2F9E66") + "'>" +
            (ev.regPenaltyPct > 0
              ? ("총점 -" + ev.regPenaltyPct + "% 감점 (" + esc(ev.activeRegs.join(", ")) + ")")
              : (hasReg ? ("규제 적용: " + esc(ev.activeRegs.join(", "))) : "비규제 지역")) +
          "</span>" +
        "</div>";
    }

    // Tab 1: Live Breakdown
    var breakdownHtml = "";
    if (key === "py_price" && ev) {
      var p = ev.pyPrices;
      var items = [
        { l: "전체 평균", v: p.avg }, { l: "10평형", v: p.py10 }, { l: "20평형", v: p.py20 },
        { l: "30평형", v: p.py30 }, { l: "40평형", v: p.py40 }, { l: "50평형↑", v: p.py50 }
      ];
      var maxP = Math.max.apply(null, items.map(function (x) { return x.v || 0; })) || 1;
      breakdownHtml =
        "<div class='b2b-guide-card'>" +
          "<h6>" + esc(ev.name) + " 평형별 평단가 비교 (단위: 만원/3.3㎡)</h6>" +
          "<div class='b2b-py-bars'>" +
            items.map(function (it) {
              var pct = it.v ? Math.round((it.v / maxP) * 100) : 0;
              return "<div class='b2b-py-bar-row'>" +
                "<span class='b2b-py-lbl'>" + it.l + "</span>" +
                "<div class='b2b-py-track'><div class='b2b-py-fill' style='width:" + pct + "%'></div></div>" +
                "<span class='b2b-py-val'>" + (it.v ? ("@" + Math.round(it.v).toLocaleString() + "만") : "거래없음") + "</span>" +
              "</div>";
            }).join("") +
          "</div>" +
        "</div>";
    } else if (mData && mData.breakdown && mData.breakdown.steps) {
      var stepsHtml = mData.breakdown.steps.map(function (step, idx) {
        return "<div class='b2b-bd-step'>" +
          "<div class='b2b-bd-num'>" + (idx + 1) + "</div>" +
          "<div class='b2b-bd-body'><div class='b2b-bd-label'>" + esc(step.label) + "</div><div class='b2b-bd-val'>" + esc(step.value) + "</div></div>" +
        "</div>";
      }).join("");

      // price 카드인 경우 전세 산출 내역도 함께 표시
      var extraRentHtml = "";
      if (key === "price" && ev && ev.metrics.rent_rate && ev.metrics.rent_rate.breakdown) {
        var rData = ev.metrics.rent_rate;
        extraRentHtml =
          "<div class='b2b-guide-card mt-2'>" +
            "<h6>전세가 모멘텀 산출 내역 (" + rData.score.toFixed(1) + "점 / " + rData.grade + " / 비중 " + rData.weightPct.toFixed(1) + "%)</h6>" +
            rData.breakdown.steps.map(function (step, idx) {
              return "<div class='b2b-bd-step compact'><div class='b2b-bd-num'>" + (idx + 1) + "</div>" +
                "<div class='b2b-bd-body'><div class='b2b-bd-label'>" + esc(step.label) + "</div><div class='b2b-bd-val'>" + esc(step.value) + "</div></div></div>";
            }).join("") +
          "</div>";
      }

      breakdownHtml =
        "<div class='b2b-guide-card'>" +
          "<h6>" + esc(ev.name) + " 단계별 점수 산출 내역</h6>" +
          "<div class='b2b-score-bar-wrap'>" +
            "<div class='b2b-score-bar-track'><div class='b2b-score-bar-fill' style='width:" + Math.round(mData.score) + "%; background:" + gradeColor(mData.grade) + "'></div></div>" +
            "<div class='b2b-score-bar-ticks'><span>0</span><span>20</span><span>40</span><span>55</span><span>70</span><span>100</span></div>" +
          "</div>" +
          "<div class='b2b-bd-list'>" + stepsHtml + "</div>" +
        "</div>" + extraRentHtml;
    }

    var algoHtml = buildAlgorithmHtml(key, st);
    var hasBreakdown = Boolean(breakdownHtml);

    var bodyHtml =
      badgeHtml +
      (hasBreakdown
        ? "<div class='b2b-modal-tabs'>" +
            "<button type='button' class='b2b-mtab active' data-mtab='bd'>이 지역 산출 내역</button>" +
            "<button type='button' class='b2b-mtab' data-mtab='algo'>평가 알고리즘 / 기준표</button>" +
          "</div>" +
          "<div class='b2b-mpane active' data-mpane='bd'>" + breakdownHtml + "</div>" +
          "<div class='b2b-mpane' data-mpane='algo'>" + algoHtml + "</div>"
        : algoHtml) +
      "<div class='b2b-modal-meta'>" +
        "<span>출처: " + esc(meta.source) + " / 알고리즘: <strong>REALRANKUS</strong></span>" +
        (mKey || key === "regulation"
          ? "<button type='button' class='b2b-mini-btn primary' id='b2bJumpToWeightBtn'><i class='fa-solid fa-sliders'></i> 가중치/기준 조절</button>"
          : "") +
      "</div>";

    var titleEl = document.getElementById("b2bModalTitle");
    var bodyEl = document.getElementById("b2bModalBody");
    if (titleEl) titleEl.textContent = meta.title;
    if (bodyEl) {
      bodyEl.innerHTML = bodyHtml;
      bodyEl.querySelectorAll(".b2b-mtab").forEach(function (btn) {
        btn.onclick = function () {
          var t = btn.getAttribute("data-mtab");
          bodyEl.querySelectorAll(".b2b-mtab").forEach(function (b) { b.classList.toggle("active", b === btn); });
          bodyEl.querySelectorAll(".b2b-mpane").forEach(function (p) { p.classList.toggle("active", p.getAttribute("data-mpane") === t); });
        };
      });
      var jumpBtn = bodyEl.querySelector("#b2bJumpToWeightBtn");
      if (jumpBtn) {
        jumpBtn.onclick = function () {
          closeModal();
          root.B2BControls.open("weights", mKey || "regulation");
        };
      }
    }
    showModal();
  }

  function openCompareModal(appRef) {
    var pins = appRef.pinnedLinks || [];
    var items = pins.map(function (l) { return appRef.evaluatedByLink[l]; }).filter(Boolean);
    if (items.length < 2) return;

    var rows = [
      { label: "종합 분양성 총점", fn: function (e) { return "<strong>" + e.totalScore.toFixed(1) + "점 (" + e.grade + ")</strong>"; } },
      { label: "규제 현황", fn: function (e) { return (e.activeRegs && e.activeRegs.length > 0) ? e.activeRegs.join(", ") : "비규제"; } },
      { label: "총인구 (3년 증감)", fn: function (e) { return Math.round(e.metrics.pop.rawValue).toLocaleString() + "명 (" + (e.metrics.pop.rate3y >= 0 ? "+" : "") + e.metrics.pop.rate3y.toFixed(1) + "%)"; } },
      { label: "평균 평단가 (30평형)", fn: function (e) { return (e.pyPrices.avg ? "@" + Math.round(e.pyPrices.avg).toLocaleString() : "--") + " / " + (e.pyPrices.py30 ? "@" + Math.round(e.pyPrices.py30).toLocaleString() : "--"); } },
      { label: "평균 노후연차", fn: function (e) { return e.metrics.years.rawValue.toFixed(1) + "년 (" + e.metrics.years.score.toFixed(0) + "점)"; } },
      { label: "매매 / 전세 흐름", fn: function (e) { return e.metrics.sales_rate.flow + " / " + e.metrics.rent_rate.flow; } },
      { label: "거래량 (평균 대비)", fn: function (e) { return Math.round(e.metrics.deal.curDeal).toLocaleString() + "건 (" + e.metrics.deal.ratioPct.toFixed(0) + "%)"; } },
      { label: "공급물량 (적정 대비)", fn: function (e) { return Math.round(e.metrics.enter_volume.evalVol).toLocaleString() + "세대 (" + e.metrics.enter_volume.supplyPct.toFixed(0) + "%)"; } },
      { label: "당월 미분양", fn: function (e) { return Math.round(e.metrics.non_sales.current).toLocaleString() + "세대 (" + e.metrics.non_sales.warning + ")"; } },
      { label: "PIR / K-HAI", fn: function (e) { return e.metrics.PIRBP.pirCurrent.toFixed(1) + "년 / " + e.metrics.PIRBP.bpCurrent.toFixed(1) + "%"; } }
    ];

    var html =
      "<div class='b2b-compare-wrap'>" +
        "<table class='b2b-guide-table b2b-compare-table'>" +
          "<thead><tr><th>비교 항목</th>" +
            items.map(function (it) {
              return "<th><span class='b2b-dot-inline' style='background:" + gradeColor(it.grade) + "'></span> " + esc(it.name) + "</th>";
            }).join("") +
          "</tr></thead>" +
          "<tbody>" +
            rows.map(function (r) {
              return "<tr><th>" + r.label + "</th>" + items.map(function (it) { return "<td>" + r.fn(it) + "</td>"; }).join("") + "</tr>";
            }).join("") +
          "</tbody>" +
        "</table>" +
      "</div>";

    var titleEl = document.getElementById("b2bModalTitle");
    var bodyEl = document.getElementById("b2bModalBody");
    if (titleEl) titleEl.textContent = "후보 지역 나란히 비교 (" + items.length + "개 지역)";
    if (bodyEl) bodyEl.innerHTML = html;
    showModal();
  }

  var savedWinScrollY = 0;
  var savedDetailScrollTop = 0;

  function restoreBgScroll() {
    var sc = document.getElementById("b2bDetailScrollArea");
    if (sc && savedDetailScrollTop > 0) sc.scrollTop = savedDetailScrollTop;
    if (savedWinScrollY > 0) {
      window.scrollTo(0, savedWinScrollY);
      if (document.documentElement) document.documentElement.scrollTop = savedWinScrollY;
    }
  }

  // ====== 모든 모달/드로어 공통 브라우저 Back 히스토리 관리 ======
  var modalHistoryStack = [];
  var ignoreNextPopCount = 0;
  var popstateBound = false;

  function ensurePopstateListener() {
    if (popstateBound || !window.history || typeof window.history.pushState !== "function") return;
    popstateBound = true;
    window.addEventListener("popstate", function () {
      if (ignoreNextPopCount > 0) {
        ignoreNextPopCount--;
        return;
      }
      var shareSheet = document.getElementById("rr-universal-share-sheet");
      if (shareSheet && shareSheet.parentNode) {
        shareSheet.parentNode.removeChild(shareSheet);
        return;
      }
      if (modalHistoryStack.length > 0) {
        var top = modalHistoryStack.pop();
        if (top && typeof top.onClose === "function") {
          try { top.onClose(); } catch (e) {}
        }
      }
    });
  }

  var B2BModalHistory = {
    push: function (id, onClose) {
      ensurePopstateListener();
      if (!window.history || typeof window.history.pushState !== "function") return;
      for (var i = 0; i < modalHistoryStack.length; i++) {
        if (modalHistoryStack[i].id === id) {
          modalHistoryStack[i].onClose = onClose;
          return;
        }
      }
      modalHistoryStack.push({ id: id, onClose: onClose });
      try {
        window.history.pushState({ b2bOverlay: id, ts: Date.now() }, "", window.location.href);
      } catch (e) {}
    },
    popByUI: function (id) {
      var idx = -1;
      for (var i = modalHistoryStack.length - 1; i >= 0; i--) {
        if (modalHistoryStack[i].id === id) { idx = i; break; }
      }
      if (idx === -1) return;
      modalHistoryStack.splice(idx, 1);
      try {
        if (window.history && window.history.state && window.history.state.b2bOverlay === id) {
          ignoreNextPopCount++;
          window.history.back();
        }
      } catch (e) {}
    }
  };
  root.B2BModalHistory = B2BModalHistory;

  var detailClosingFromPop = false;
  function bindDetailModalGuards(el) {
    if (!el || el.__b2bScrollGuardBound) return;
    el.__b2bScrollGuardBound = true;
    el.addEventListener("shown.bs.modal", function () {
      requestAnimationFrame(restoreBgScroll);
      B2BModalHistory.push("detailModal", function () {
        detailClosingFromPop = true;
        if (typeof bootstrap !== "undefined" && bootstrap.Modal) {
          var inst = bootstrap.Modal.getInstance(el);
          if (inst) inst.hide();
        } else {
          el.classList.remove("show");
          el.style.display = "none";
        }
      });
    });
    el.addEventListener("hidden.bs.modal", function () {
      requestAnimationFrame(restoreBgScroll);
      if (detailClosingFromPop) {
        detailClosingFromPop = false;
      } else {
        B2BModalHistory.popByUI("detailModal");
      }
    });
  }

  function showModal() {
    var el = document.getElementById("b2bDetailModal");
    if (!el) return;
    savedWinScrollY = window.pageYOffset || (document.documentElement ? document.documentElement.scrollTop : 0) || (document.body ? document.body.scrollTop : 0) || 0;
    var sc = document.getElementById("b2bDetailScrollArea");
    savedDetailScrollTop = sc ? sc.scrollTop : 0;

    bindDetailModalGuards(el);

    if (typeof bootstrap !== "undefined" && bootstrap.Modal) {
      bootstrap.Modal.getOrCreateInstance(el, { focus: false }).show();
      requestAnimationFrame(restoreBgScroll);
    } else {
      el.classList.add("show");
      el.style.display = "block";
    }
  }

  function closeModal() {
    var el = document.getElementById("b2bDetailModal");
    if (!el) return;
    if (typeof bootstrap !== "undefined" && bootstrap.Modal) {
      var inst = bootstrap.Modal.getInstance(el);
      if (inst) inst.hide();
    }
  }

  root.B2BModal = {
    openGuide: openGuideModal,
    openCompare: openCompareModal,
    close: closeModal,
    bindDetailGuards: bindDetailModalGuards
  };
})(window);
