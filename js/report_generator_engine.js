/*
 * [RealRankus 업데이트 이력 (2026-12-16 ~ 2026-12-21)]
 * - 2026-12-20: Cloudflare Worker(/api/real-report) + Private R2 GLI 2.0 가격예측 연동, R2 우선 시세 로드, 3단계 예산 매칭 필터, 지역별 균등 라운드 로빈 TOP 10 선정, PDF QR코드 URI 링크 삽입 및 전 페이지 머릿글/바닥글/워터마크 추가
 * - 2026-12-21: 상승장/하락장 용어 통일, 인쇄/PDF 전용 4x 고해상도(PNG) 캡처, Pretendard Variable 폰트 통일, QR 새창 열기, 표지 점선 제거 및 R로고 중앙 보정, 내 리포트 보관함/뷰어 독립 오버레이 및 Back History 연동, 무깜빡임 새로고침, 휴지통 삭제 확인 팝업, 매수/매도 전략 리포트 보관함 통합 열람/삭제 지원
 */
/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-02: 폰트 체계 정리
 */
/**
 * report_generator_engine.js
 * 리얼랭커스 실시간 맞춤형 부동산 추천 리포트 생성 백그라운드 엔진 (Step 3)
 */

(function (window, $) {
  'use strict';

  // 전역 상태 관리
  window.reportEngineState = {
    isRunning: false,
    currentDbKey: null,
    percent: 0,
    stepText: '',
    detailLog: '',
    reportData: null,
    error: null,
  };

  /**
   * 점수 기반 등급 환산 함수
   */
  function setGrade_overide(score) {
    var s = Number(score) || 0;
    if (s >= 87.9769) return 'S+';
    if (s >= 78.6962) return 'S';
    if (s >= 68.6018) return 'A+';
    if (s >= 62.3136) return 'A';
    if (s >= 53.3691) return 'A-';
    if (s >= 46.7447) return 'B+';
    if (s >= 38.6711) return 'B';
    if (s >= 31.9721) return 'B-';
    if (s >= 25.5973) return 'C+';
    if (s >= 17.8501) return 'C';
    return 'C-';
  }

  /**
   * 202107 최고점 대비 예상도달가격 산출
   */
  function getTargetPrice(date_array, price_array, compare_price) {
    if (!Array.isArray(date_array) || !Array.isArray(price_array)) {
      return compare_price || 0;
    }
    var targetDate = '202107';
    var date_index = date_array.indexOf(targetDate);
    if (date_index === -1) {
      return compare_price || 0;
    }
    var target_price_temp = price_array[date_index];
    if (!target_price_temp || target_price_temp === 0) {
      return 0;
    }
    return target_price_temp >= compare_price ? target_price_temp : compare_price;
  }

  /**
   * 위도/경도 기반 직선거리(km) 계산 (하버사인)
   */
  function getDistanceKm(lat1, lon1, lat2, lon2) {
    var R = 6371; // 지구 반경 km
    var dLat = ((lat2 - lat1) * Math.PI) / 180;
    var dLon = ((lon2 - lon1) * Math.PI) / 180;
    var a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  function sanitizeNoMiddleDot(text) {
    if (typeof text !== 'string') return text;
    return text.replace(/\s*[·ㆍ]\s*/g, ', ');
  }

  function syncReportFloatingBadgeVisibility() {
    var progressOpen = $('#reportProgressModal').hasClass('show');
    var viewerOpen = $('#reportViewerModal').hasClass('is-open') || $('#reportViewerModal').hasClass('show');
    if (progressOpen || viewerOpen || (window.reportEngineState && window.reportEngineState.floatingDismissed)) {
      $('#reportFloatingProgress').hide();
      return;
    }
    if (window.reportEngineState.isRunning || window.reportEngineState.percent >= 100) {
      $('#reportFloatingProgress').show();
    } else {
      $('#reportFloatingProgress').hide();
    }
  }

  window.dismissFloatingReportBadge = function (ev) {
    if (ev) {
      ev.stopPropagation();
      ev.preventDefault();
    }
    if (window.reportEngineState) {
      window.reportEngineState.floatingDismissed = true;
    }
    $('#reportFloatingProgress').hide();
  };

  function formatSavedAtTimestamp(rawTs, fallbackDateStr) {
    var d = null;
    if (rawTs) {
      if (typeof rawTs === 'string' && /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}$/.test(rawTs.trim())) {
        return rawTs.trim();
      }
      var parsed = new Date(rawTs);
      if (!isNaN(parsed.getTime())) {
        d = parsed;
      }
    }
    if (!d) {
      if (fallbackDateStr && /^\d{4}-\d{2}-\d{2}$/.test(String(fallbackDateStr).trim())) {
        return String(fallbackDateStr).trim() + ' 00:00:00';
      }
      d = new Date();
    }
    var yyyy = d.getFullYear();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    var hh = String(d.getHours()).padStart(2, '0');
    var mi = String(d.getMinutes()).padStart(2, '0');
    var ss = String(d.getSeconds()).padStart(2, '0');
    return yyyy + '-' + mm + '-' + dd + ' ' + hh + ':' + mi + ':' + ss;
  }

  /**
   * Progress UI 갱신 함수 (아이콘 없음, Gemini/AI 용어 없음)
   */
  function updateProgressUI(percent, stepText, detailLog) {
    window.reportEngineState.percent = percent;
    window.reportEngineState.stepText = stepText;
    window.reportEngineState.detailLog = detailLog;

    // 1. 모달 내부 게이지 & 문구 업데이트 (매수/매도 전략 모달과 동일한 중앙 스피너 + 프로그레스 컨셉)
    var cleanStepText = String(stepText || '리포트 생성 중입니다...').replace(/\s*\(\d+%\)\s*$/, '');
    $('#rpmProgressBar').css('width', percent + '%').attr('aria-valuenow', percent);
    $('#rpmPercentText').text(percent + '%');
    $('#rpmStepText').text(cleanStepText);
    $('#rpmDetailLog').text(detailLog);
    $('#rpmMainSpinner').toggle(percent < 100);

    // 2. 상단 플로팅 뱃지 텍스트 업데이트 (진행 모달이 떠 있는 동안은 미표시)
    $('#rfpSpinner').show();
    $('#rfpCheck').hide();
    $('#rfpCloseBtn').hide();
    $('#rfpText').text('리포트 생성 중... ' + percent + '%');

    // 100% 완료 상태 처리
    if (percent >= 100) {
      $('#rpmMainSpinner').hide();
      $('#rpmProgressBar').removeClass('is-error').addClass('is-complete');
      $('#rpmStepText').addClass('is-complete').text(cleanStepText);
      $('#rpmPercentText').addClass('is-complete');
      $('#rpmDetailLog').text(detailLog);
      $('#rpmBackgroundBtn').hide();
      $('#rpmCompleteBtn').show();

      $('#rfpSpinner').hide();
      $('#rfpCheck').show();
      $('#rfpCloseBtn').show();
      $('#rfpText').text('리포트 완성! 확인하기');
      $('#reportFloatingProgress').addClass('report-floating-badge-complete');
    }

    syncReportFloatingBadgeVisibility();
  }

  /**
   * 모달 열기/닫기 제어
   */
  $(document).on('show.bs.modal shown.bs.modal', '#reportProgressModal', function () {
    $('.modal-backdrop').css({ width: '100%' });
    $('#reportFloatingProgress').hide();
  });

  $(document).on('hidden.bs.modal', '#reportProgressModal', function () {
    syncReportFloatingBadgeVisibility();
  });

  $(document).on('show.bs.modal shown.bs.modal', '#reportViewerModal', function () {
    $('#reportFloatingProgress').hide();
  });

  window.openReportProgressModal = function () {
    var modalEl = document.getElementById('reportProgressModal');
    if (!modalEl) return;

    // 진행 모달을 여는 즉시 상단 플로팅 배지는 숨김
    $('#reportFloatingProgress').hide();

    // 만약 requestReportModal 등 다른 모달이 열려있다면 안전하게 닫기
    try {
      $('#requestReportModal').modal('hide');
    } catch(e) {}

    // Bootstrap 5 모달 트랜지션 완료 후 확실하게 표시
    setTimeout(function() {
      try {
        if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
          var modalInstance = bootstrap.Modal.getOrCreateInstance 
            ? bootstrap.Modal.getOrCreateInstance(modalEl, { backdrop: 'static', keyboard: false })
            : (bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl, { backdrop: 'static', keyboard: false }));
          modalInstance.show();
        } else {
          $('#reportProgressModal').modal({ backdrop: 'static', keyboard: false, show: true });
        }
      } catch (err) {
        console.warn('모달 표시 예외 처리:', err);
        $('#reportProgressModal').modal('show');
      }

      // PC 상세정보 모달용 600px 제한을 해제하고 전체화면(100%) backdrop 적용
      $('.modal-backdrop').css({ width: '100%' });
      setTimeout(function() {
        $('.modal-backdrop').css({ width: '100%' });
      }, 50);

      $('#reportFloatingProgress').hide();
    }, 200);
  };

  window.closeReportProgressModal = function () {
    var modalEl = document.getElementById('reportProgressModal');
    if (modalEl && typeof bootstrap !== 'undefined' && bootstrap.Modal) {
      var modalInstance = bootstrap.Modal.getInstance(modalEl);
      if (modalInstance) modalInstance.hide();
    } else {
      $('#reportProgressModal').modal('hide');
    }
  };

  /**
   * RTDB에서 주문 데이터 불러오기
   */
  async function fetchOrderData(dbKey) {
    if (window.lastReportOrderData && window.lastReportOrderData.dbKey === dbKey) {
      return window.lastReportOrderData;
    }

    var cleanKey = dbKey.startsWith('/') ? dbKey.substring(1) : dbKey;

    // 1. requestReport_db에서 시도
    if (typeof requestReport_db !== 'undefined' && requestReport_db.database) {
      try {
        var snap = await requestReport_db.database().ref(cleanKey).once('value');
        if (snap.exists() && snap.val()) {
          return snap.val();
        }
      } catch (e) {
        console.warn('requestReport_db 조회 실패, 기본 DB로 폴백:', e);
      }
    }

    // 2. 기본 firebase database에서 시도
    if (typeof firebase !== 'undefined' && firebase.database) {
      try {
        var snap2 = await firebase.database().ref(cleanKey).once('value');
        if (snap2.exists() && snap2.val()) {
          return snap2.val();
        }
      } catch (e2) {
        console.warn('기본 firebase DB 조회 실패:', e2);
      }
    }

    // 3. 임시 로컬 캐시 확인
    var cached = localStorage.getItem('last_report_order_' + cleanKey);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (e3) {}
    }

    // 4. 안전 기본값 폴백 (DB나 캐시가 비어있어도 중단되지 않도록 보호)
    console.warn('주문 데이터 조회 불가 -> 안전 기본 설정값으로 생성 진행:', dbKey);
    return {
      orderId: cleanKey,
      dbKey: cleanKey,
      name_val: "고객",
      email_full: "customer@realrankus.com",
      budget_cash: 800000000,
      budget_loan: 400000000,
      wanted_region: [["Seoul", "1168000000_Seoul_Gangnam"]],
      wanted_region_str: ["서울시 강남구"],
      fav_point_x: 127.0473774,
      fav_point_y: 37.51733193,
      fav_point_address: "서울 강남구 역삼동",
      trans_method: "public",
      priority_living: 100,
      priority_trans: 100,
      priority_infra: 100,
      priority_edu: 100,
      age_val: 2,
      age_txt: "30대 (커리어상승, 자녀양육)",
      family_val: 3,
      family_txt: "3인",
      children_val: 1,
      children_txt: "1명",
      income_val: 3,
      income_txt: "7천만~1억원"
    };
  }

  /**
   * 지역별 아파트 데이터 JSON 다운로드 (Cloudflare R2 우선 + www.realrankus.com 폴백)
   */
  async function fetchRegionData(regionCode, preferredMonth) {
    var curMonth =
      preferredMonth ||
      (typeof window.thisMonth !== 'undefined' && window.thisMonth) ||
      (typeof window.selectedMonth !== 'undefined' && window.selectedMonth) ||
      '202612';
    var monthsToTry = [curMonth, '202612', '202611', '202610'];
    var tried = Object.create(null);
    for (var i = 0; i < monthsToTry.length; i++) {
      var m = String(monthsToTry[i] || '').trim();
      if (!m || tried[m]) continue;
      tried[m] = true;
      var urls = [
        'https://data.realrankus.com/data/monthly/' + m + '/' + regionCode + '.json',
        'https://www.realrankus.com/' + m + '/' + regionCode + '.json',
      ];
      for (var u = 0; u < urls.length; u++) {
        try {
          var res = await fetch(urls[u]);
          if (res.ok) {
            var json = await res.json();
            if (json && Array.isArray(json.data) && json.data.length > 0) {
              return json.data.map(function (item) {
                item.subRegion = regionCode;
                return item;
              });
            }
          }
        } catch (err) {
          console.warn(urls[u] + ' 로드 실패:', err);
        }
      }
    }
    return [];
  }

  /**
   * 카카오 모빌리티 이동시간 단건 조회
   */
  async function fetchKakaoDrivingDuration(startX, startY, destX, destY, departureTime) {
    var kakaoKey = 'a9beb4e1299d7fac7e38fdecb8f8038e';
    var url =
      'https://apis-navi.kakaomobility.com/v1/future/directions?origin=' +
      startX +
      ',' +
      startY +
      '&destination=' +
      destX +
      ',' +
      destY +
      '&priority=RECOMMEND&summary=TRUE&departure_time=' +
      departureTime;

    try {
      var res = await fetch(url, {
        headers: {
          Authorization: 'KakaoAK ' + kakaoKey,
        },
      });
      if (res.ok) {
        var data = await res.json();
        if (data && data.routes && data.routes[0] && data.routes[0].summary) {
          return data.routes[0].summary.duration; // 초 단위
        }
      }
    } catch (e) {
      console.warn('카카오 모빌리티 API 호출 실패:', e);
    }
    return null;
  }

  /**
   * [핵심] 백그라운드 리포트 생성 메인 실행 함수
   */
  window.startBackgroundReportGenerator = async function (
    dbKey,
    onProgress,
    onComplete,
    onError
  ) {
    if (window.reportEngineState.isRunning) {
      console.warn('이미 리포트 생성이 진행 중입니다.');
      openReportProgressModal();
      return;
    }

    window.reportEngineState.isRunning = true;
    window.reportEngineState.currentDbKey = dbKey;
    window.reportEngineState.error = null;
    window.reportEngineState.floatingDismissed = false;
    $('#rfpCloseBtn').hide();

    // 모달 초기 상태 리셋 & 오픈
    $('#rpmMainSpinner').show();
    $('#rpmProgressBar').removeClass('is-complete is-error').css('width', '0%');
    $('#rpmStepText').removeClass('is-complete');
    $('#rpmPercentText').removeClass('is-complete').text('0%');
    $('#reportFloatingProgress').removeClass('report-floating-badge-complete');
    $('#rpmBackgroundBtn').show();
    $('#rpmCompleteBtn').hide();
    openReportProgressModal();

    function reportStep(percent, stepText, detailLog) {
      updateProgressUI(percent, stepText, detailLog);
      if (typeof onProgress === 'function') {
        onProgress(percent, stepText, detailLog);
      }
    }

    var aiSimInterval = null;
    function stopAiSimTicker() {
      if (aiSimInterval) {
        clearInterval(aiSimInterval);
        aiSimInterval = null;
      }
    }

    try {
      // =========================================================================
      // [1단계: 5%] 고객 맞춤 상담 정보 확인
      // =========================================================================
      reportStep(5, '고객 맞춤 상담 정보 확인 중... (5%)', '주문 정보 및 생애주기/예산 설정 데이터를 불러오고 있습니다.');
      var orderData = await fetchOrderData(dbKey);
      console.log('[Step 3 Engine] 주문 데이터 로드 완료:', orderData);

      var customerName = orderData.name_val || '고객';
      $('#rpmCustomerTitle').html(
        `<strong>${customerName}</strong>님의 입력 조건을 기반으로 1:1 맞춤형 보고서를 작성합니다.`
      );

      // =========================================================================
      // [2단계: 10% ~ 16%] 후보 지역 빅데이터 수집
      // =========================================================================
      reportStep(10, '후보 지역 아파트 실거래 빅데이터 수집 중... (10%)', '선택하신 관심 지역의 최신 실거래 및 가치평가 데이터를 병렬 다운로드합니다.');
      
      var targetMonth =
        (typeof window.selectedMonth !== 'undefined' && window.selectedMonth) ||
        (typeof window.thisMonth !== 'undefined' && window.thisMonth) ||
        '202612';

      var wantedRegions = orderData.wanted_region || [];
      if (wantedRegions.length === 0) {
        // 기본값: 서울 강남구
        wantedRegions = [['Seoul', '1168000000_Seoul_Gangnam']];
      }

      var mergedList = [];
      for (var r = 0; r < wantedRegions.length; r++) {
        var rCode = wantedRegions[r][1];
        var rName = orderData.wanted_region_str ? orderData.wanted_region_str[r] : rCode;
        var regPct = 10 + Math.round(((r + 1) / wantedRegions.length) * 6);
        reportStep(
          regPct,
          `후보 지역 아파트 실거래 빅데이터 수집 중... (${regPct}%)`,
          `[${rName || rCode}] 지역 실거래 빅데이터 수집 중... (${r + 1}/${wantedRegions.length})`
        );
        var regData = await fetchRegionData(rCode, targetMonth);
        for (var rd = 0; rd < regData.length; rd++) {
          regData[rd]._regionIdx = r;
          regData[rd]._regionCode = rCode;
          regData[rd]._regionName = rName || rCode;
        }
        mergedList = mergedList.concat(regData);
      }

      // 중복 단지 제거 (검색코드 기준)
      var uniqueMap = {};
      var uniqueComplexes = [];
      for (var u = 0; u < mergedList.length; u++) {
        var code = mergedList[u]['검색코드'];
        if (code && !uniqueMap[code]) {
          uniqueMap[code] = true;
          uniqueComplexes.push(mergedList[u]);
        }
      }

      if (uniqueComplexes.length === 0) {
        throw new Error('선택하신 지역에서 분석 가능한 단지 데이터를 찾을 수 없습니다.');
      }
      console.log(`[Step 3 Engine] 수집된 고유 단지 수: ${uniqueComplexes.length}개`);

      // =========================================================================
      // [3단계: 20%] 예산 및 4대 가치 가중치 필터링 & 정렬
      // =========================================================================
      reportStep(20, '예산 및 우선순위 알고리즘 단지 필터링 중... (20%)', '가용 예산 범위(현금+대출)와 주거, 교통, 인프라, 교육 가중치를 분석합니다.');

      var budgetCash = Number(orderData.budget_cash) || 0;
      var budgetLoan = Number(orderData.budget_loan) || 0;
      var totalBudgetManwon = (budgetCash + budgetLoan) / 10000; // 만원 단위 (예: 12억 -> 120000)

      // 예산 매칭 성향 (실거래가 기준 / 보수적(호가 상승 대비) / 적극적(호가 하락·급매 대비))
      var matchMode = String(orderData.budget_match_mode || 'real_trade');
      var minRatio = 0.70;
      var maxRatio = 1.05;
      if (matchMode === 'conservative') {
        minRatio = 0.65;
        maxRatio = 0.95;
      } else if (matchMode === 'aggressive') {
        minRatio = 0.75;
        maxRatio = 1.15;
      }
      var minBudget = totalBudgetManwon * minRatio;
      var maxBudget = totalBudgetManwon * maxRatio;

      // 예산 필터링 함수
      function filterByBudget(complexes, minB, maxB) {
        var result = [];
        for (var i = 0; i < complexes.length; i++) {
          var item = complexes[i];
          var areaArray = (item['area_info'] || '').split(',');
          var salesInfoArray = (item['sales_info'] || '').split(',');
          var priceHistoryArray = item['sales_history_price'] || [];
          var salesMonthArray = item['매매실거래날짜목록'] || [];

          var possibleSales = [];
          for (var j = 0; j < priceHistoryArray.length; j++) {
            var prices = priceHistoryArray[j];
            if (!Array.isArray(prices) || prices.length === 0) continue;
            var comparePrice = prices[prices.length - 1]; // 최근 실거래가
            if (comparePrice && comparePrice >= minB && comparePrice <= maxB) {
              var targetPrice = getTargetPrice(salesMonthArray, prices, comparePrice);
              possibleSales.push([
                areaArray[j] || '',
                salesInfoArray[j] || '',
                prices,
                comparePrice,
                targetPrice,
              ]);
            }
          }

          if (possibleSales.length > 0) {
            item.possible = possibleSales;
            result.push(item);
          }
        }
        return result;
      }

      var filteredByBudget = filterByBudget(uniqueComplexes, minBudget, maxBudget);

      // 만약 70%~120% 범위 내 단지가 3개 미만이면 50%~150%로 완화
      if (filteredByBudget.length < 3) {
        console.log('예산 범위 완화 (0.5 ~ 1.5배)');
        filteredByBudget = filterByBudget(uniqueComplexes, totalBudgetManwon * 0.5, totalBudgetManwon * 1.5);
      }
      // 그래도 없으면 전체 단지 중 최근 거래가 있는 단지 전체 활용
      if (filteredByBudget.length === 0) {
        filteredByBudget = filterByBudget(uniqueComplexes, 0, 9999999);
      }

      // 4대 가치 가중치 점수 (custom_value) 계산
      var pLiving = Number(orderData.priority_living) || 100;
      var pTrans = Number(orderData.priority_trans) || 100;
      var pInfra = Number(orderData.priority_infra) || 100;
      var pEdu = Number(orderData.priority_edu) || 100;

      for (var f = 0; f < filteredByBudget.length; f++) {
        var comp = filteredByBudget[f];
        var transScore = comp['교통총점'] === 'NA' || !comp['교통총점'] ? 0 : Number(comp['교통총점']);
        var useTrans = comp['교통총점'] !== 'NA' && comp['교통총점'];

        var baseSum = Number(pLiving) + (useTrans ? Number(pTrans) : 0) + Number(pInfra) + Number(pEdu) || 1;
        var wLiving = Number(pLiving) / baseSum;
        var wTrans = useTrans ? Number(pTrans) / baseSum : 0;
        var wInfra = Number(pInfra) / baseSum;
        var wEdu = Number(pEdu) / baseSum;

        comp.custom_value =
          (Number(comp['주거총점']) || 0) * wLiving +
          transScore * wTrans +
          (Number(comp['인프라총점']) || 0) * wInfra +
          (Number(comp['학군총점']) || 0) * wEdu;
        comp.final_rank_score = comp.custom_value;
      }

      var favX = Number(orderData.fav_point_x) || 127.0473774;
      var favY = Number(orderData.fav_point_y) || 37.51733193;
      var transMethod = orderData.trans_method === 'driving' ? 'driving' : 'public';

      var fav2Enabled = !!orderData.fav_point2_enabled && Number(orderData.fav_point2_x) && Number(orderData.fav_point2_y);
      var fav2X = fav2Enabled ? Number(orderData.fav_point2_x) : null;
      var fav2Y = fav2Enabled ? Number(orderData.fav_point2_y) : null;
      var transMethod2 = orderData.trans_method2 === 'driving' ? 'driving' : 'public';
      var favBalance = String(orderData.fav_point_balance || 'balanced');

      function estimateCommuteMinutes(cY, cX, targetY, targetX, method) {
        var dKm = getDistanceKm(cY, cX, targetY, targetX);
        if (method === 'driving') {
          return Math.max(5, Math.round((dKm / 25) * 60));
        }
        return Math.max(8, Math.round(dKm * 2.5 + 8));
      }

      // 자주 가는 위치가 2곳인 경우: 균형 통근 점수(commute_score)와 입지 점수(custom_value)를 결합하여 정렬
      if (fav2Enabled) {
        var alpha = 0.22 + (Math.max(0, Math.min(100, Number(pTrans) || 0)) / 100) * 0.16; // 0.22 ~ 0.38
        for (var f2 = 0; f2 < filteredByBudget.length; f2++) {
          var cp = filteredByBudget[f2];
          var t1 = estimateCommuteMinutes(Number(cp.Y), Number(cp.X), favY, favX, transMethod);
          var t2 = estimateCommuteMinutes(Number(cp.Y), Number(cp.X), fav2Y, fav2X, transMethod2);
          var maxT = Math.max(t1, t2);
          var avgT = (t1 + t2) / 2;
          var effT = 0.6 * maxT + 0.4 * avgT;
          if (favBalance === 'loc1') {
            effT = 0.4 * maxT + 0.6 * (0.7 * t1 + 0.3 * t2);
          } else if (favBalance === 'loc2') {
            effT = 0.4 * maxT + 0.6 * (0.3 * t1 + 0.7 * t2);
          }
          // 20분 이하 100점 -> 90분 이상 20점
          var commuteScore = 100 - ((Math.max(20, Math.min(90, effT)) - 20) / 70) * 80;
          if (maxT > 75) commuteScore -= Math.min(20, (maxT - 75) * 0.8);
          if (Math.abs(t1 - t2) > 40) commuteScore -= 8;
          commuteScore = Math.max(0, Math.min(100, commuteScore));
          cp.commute_score = commuteScore;
          cp.final_rank_score = (1 - alpha) * (cp.custom_value || 0) + alpha * commuteScore;
        }
      }

      // final_rank_score 내림차순 정렬
      filteredByBudget.sort(function (a, b) {
        return (b.final_rank_score || b.custom_value || 0) - (a.final_rank_score || a.custom_value || 0);
      });

      console.log(`[Step 3 Engine] 가중치 정렬 완료. 상위 후보군 추출 (2거점 모드: ${fav2Enabled})`);

      // =========================================================================
      // [4단계: 25%] 자주 가는 위치까지의 이동 시간 분석
      // =========================================================================
      reportStep(
        25,
        '자주 가는 위치까지의 이동 시간 분석 중... (25%)',
        fav2Enabled
          ? '두 곳의 주요 목적지까지의 경로와 균형 소요 시간을 계산합니다.'
          : '출퇴근 및 주요 목적지까지의 경로와 소요 시간을 계산합니다.'
      );

      // 이동시간 계산 기준일: 다가오는 목요일 오전 07:50
      var today = new Date();
      var weekday = today.getDay();
      var dateDelta = weekday < 4 ? 4 - weekday : 4 + 7 - weekday;
      var depDate = new Date(today.getTime() + dateDelta * 24 * 60 * 60 * 1000);
      var depDateStr =
        depDate.getFullYear().toString() +
        String(depDate.getMonth() + 1).padStart(2, '0') +
        String(depDate.getDate()).padStart(2, '0') +
        '0750';

      // 선택된 지역별 균등 분배로 상위 10개 후보 선정 (라운드 로빈)
      var regionBuckets = [];
      for (var rb = 0; rb < wantedRegions.length; rb++) {
        regionBuckets.push([]);
      }
      for (var fb = 0; fb < filteredByBudget.length; fb++) {
        var rIdx = typeof filteredByBudget[fb]._regionIdx === 'number' ? filteredByBudget[fb]._regionIdx : 0;
        if (!regionBuckets[rIdx]) regionBuckets[rIdx] = [];
        regionBuckets[rIdx].push(filteredByBudget[fb]);
      }

      var balancedTop10 = [];
      var bucketPos = regionBuckets.map(function () { return 0; });
      while (balancedTop10.length < 10) {
        var addedInRound = false;
        for (var b = 0; b < regionBuckets.length && balancedTop10.length < 10; b++) {
          if (bucketPos[b] < regionBuckets[b].length) {
            balancedTop10.push(regionBuckets[b][bucketPos[b]]);
            bucketPos[b] += 1;
            addedInRound = true;
          }
        }
        if (!addedInRound) break;
      }

      // 균등 선정된 10개 단지를 최종 점수 내림차순으로 정렬
      balancedTop10.sort(function (a, b) {
        return (b.final_rank_score || b.custom_value || 0) - (a.final_rank_score || a.custom_value || 0);
      });

      var candidatePool = balancedTop10;

      function formatDurationKor(sec) {
        var h = Math.floor(sec / 3600);
        var m = Math.floor((sec % 3600) / 60);
        if (h > 0) return (h + '시간 ' + (m > 0 ? m + '분' : '')).trim();
        return (m > 0 ? m : 5) + '분';
      }

      for (var cIdx = 0; cIdx < candidatePool.length; cIdx++) {
        var cItem = candidatePool[cIdx];
        var cX = Number(cItem.X);
        var cY = Number(cItem.Y);

        var durationSec = null;
        if (transMethod === 'driving') {
          durationSec = await fetchKakaoDrivingDuration(cX, cY, favX, favY, depDateStr);
        }
        if (!durationSec) {
          durationSec = estimateCommuteMinutes(cY, cX, favY, favX, transMethod) * 60;
        }

        cItem.moving_method = transMethod;
        cItem.moving_time_kor = formatDurationKor(durationSec);
        cItem.moving_time_val = durationSec;

        if (fav2Enabled) {
          var durationSec2 = null;
          if (transMethod2 === 'driving') {
            durationSec2 = await fetchKakaoDrivingDuration(cX, cY, fav2X, fav2Y, depDateStr);
          }
          if (!durationSec2) {
            durationSec2 = estimateCommuteMinutes(cY, cX, fav2Y, fav2X, transMethod2) * 60;
          }
          cItem.moving_method2 = transMethod2;
          cItem.moving_time2_kor = formatDurationKor(durationSec2);
          cItem.moving_time2_val = durationSec2;
        }
      }

      // 최종 상위 10개 단지 확정
      var top10 = candidatePool.slice(0, 10);
      console.log(`[Step 3 Engine] 최종 추천 10개 단지 선정 완료:`, top10.map(t => t['아파트명']));

      // =========================================================================
      // [5단계: 30%] 상위 10개 단지 상세 스펙 분석 (complex_info)
      // =========================================================================
      reportStep(30, '상위 10개 추천 단지 상세 스펙 분석 중... (30%)', '단지별 학원가, 상권, 혐오시설, 커뮤니티 등 상세 인프라 데이터를 통합합니다.');

      if (typeof firebase !== 'undefined' && firebase.database) {
        var rtdb = firebase.database();
        var infoPromises = top10.map(function (c) {
          var cCode = c['검색코드'];
          var sReg = c.subRegion;
          return rtdb
            .ref('complex_info')
            .child(sReg)
            .child(cCode)
            .get()
            .then(function (snapshot) {
              if (snapshot.exists()) {
                c.complex_info_data = snapshot.val();
              } else {
                c.complex_info_data = null;
              }
            })
            .catch(function (err) {
              console.warn(`${c['아파트명']} complex_info 로드 실패:`, err);
              c.complex_info_data = null;
            });
        });
        await Promise.all(infoPromises);
      }

      // =========================================================================
      // [6단계: 32% ~ 98%] 맞춤형 종합 리포트 작성 (균등 분할 프로그레스 시뮬레이션)
      // =========================================================================
      var simPercent = 32;
      reportStep(
        simPercent,
        `맞춤형 총평 작성 중... (${simPercent}%)`,
        `리얼랭커스 정량 분석 엔진이 ${customerName}님의 생애주기와 가용 예산을 종합 분석하여 컨설팅 노트를 작성하고 있습니다.`
      );

      // 응답 대기 시간(약 15~30초) 동안 32%에서 98%까지 일정한 간격으로 부드럽게 상승
      aiSimInterval = setInterval(function () {
        if (!window.reportEngineState.isRunning) {
          stopAiSimTicker();
          return;
        }
        if (simPercent < 98) {
          simPercent += 1;
        }

        var simStepTitle = '';
        var simDetailMsg = '';

        if (simPercent < 42) {
          simStepTitle = `맞춤형 총평 작성 중... (${simPercent}%)`;
          simDetailMsg = `리얼랭커스 정량 분석 엔진이 ${customerName}님의 생애주기와 가용 예산을 분석하여 컨설팅 노트를 작성하고 있습니다.`;
        } else if (simPercent < 92 && top10.length > 0) {
          var aptIdx = Math.min(
            top10.length - 1,
            Math.floor(((simPercent - 42) / 50) * top10.length)
          );
          var curAptName = top10[aptIdx]['아파트명'] || `추천 단지 ${aptIdx + 1}`;
          simStepTitle = `추천 단지별 1:1 정밀 브리핑 작성 중... (${simPercent}%)`;
          simDetailMsg = `[${aptIdx + 1}/${top10.length}] '${curAptName}' 단지의 장점, 고려할 점 및 실거주/투자 가치를 정리하고 있습니다.`;
        } else {
          simStepTitle = `리포트 레이아웃 조립 및 최종 검수 중... (${simPercent}%)`;
          simDetailMsg = `생성된 10개 단지 브리핑과 예상도달가격, 입지 차트 데이터를 보고서 양식으로 통합하고 있습니다.`;
        }

        reportStep(simPercent, simStepTitle, simDetailMsg);
      }, 380);

      var todayStr = new Date().toISOString().slice(0, 10);
      var ageDesList = [
        '사회초년, 결혼준비',
        '신혼, 자녀출산',
        '커리어상승, 자녀양육',
        '커리어최고, 자녀학령',
        '관리/임원급, 자녀성년',
        '커리어하강/은퇴, 자녀독립',
        '노후, 후대양성',
      ];
      var ageIdx = Number(orderData.age_val) || 2;
      var ageDes = ageDesList[ageIdx] || '생애주기 전환기';

      var customerInfoPromptText = `${customerName}님은 ${todayStr} 현재,\n`;
      customerInfoPromptText += `${orderData.age_txt || '30대'}의 연령으로 생애주기에서 '${ageDes}기'를 지나고 있습니다.\n\n`;
      customerInfoPromptText += `가족 구성은 총 ${orderData.family_txt || '3인'}으로 자녀는 ${orderData.children_txt || '1명'}이고, ${orderData.children_type_txt || '영유아/미취학'}이네요.\n`;
      customerInfoPromptText += `가족의 평균 연소득은 ${orderData.income_txt || '7천만~1억원'}으로 가정 경제를 운영하고 계십니다.`;

      var aiResult = {
        userGuide: '',
        complexAnalyses: [],
        predictionsByCode: {},
      };

      try {
        var workerBase =
          (window.AI_DIAGNOSIS_API_BASE || 'https://realrankus-ai-diagnosis.anitooni.workers.dev').replace(/\/+$/, '');
        var curAuthUser =
          typeof firebase !== 'undefined' && firebase.auth ? firebase.auth().currentUser : null;
        if (!curAuthUser) {
          throw new Error('AUTH_REQUIRED');
        }
        var idToken = await curAuthUser.getIdToken();

        var workerComplexPayload = top10.map(function (c) {
          var matchedAreas = (c.possible || []).map(function (p) {
            return {
              area: p[0] || '',
              salesText: p[1] || '',
              latestTradeEok: Number(((Number(p[3]) || 0) / 10000).toFixed(2)),
            };
          });
          return {
            code: String(c['검색코드'] || ''),
            name: c['아파트명'] || '',
            address: c['법정동주소'] || c['도로명주소'] || '',
            age_years: c['준공년차'] || '',
            households: Number(c['세대수'] || 0),
            gli_score: Number(Number(c['가치 총점'] || 0).toFixed(2)),
            custom_score: Number(Number(c.custom_value || 0).toFixed(2)),
            living_score: Number(c['주거총점'] || 0),
            transport_score: c['교통총점'] === 'NA' ? 0 : Number(c['교통총점'] || 0),
            infra_score: Number(c['인프라총점'] || 0),
            edu_score: Number(c['학군총점'] || 0),
            moving_time_kor: c.moving_time_kor || '',
            moving_time2_kor: c.moving_time2_kor || '',
            matched_areas: matchedAreas,
          };
        });

        var workerRes = await fetch(workerBase + '/api/real-report', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + idToken,
          },
          body: JSON.stringify({
            customerName: customerName,
            customerInfo: customerInfoPromptText,
            budgetSummary: {
              totalBudgetEok: Number((totalBudgetManwon / 10000).toFixed(2)),
              cashEok: Number((budgetCash / 100000000).toFixed(2)),
              loanEok: Number((budgetLoan / 100000000).toFixed(2)),
              matchMode: matchMode,
              matchLabel: orderData.budget_match_label || '실거래가 기준',
            },
            complexList: workerComplexPayload,
          }),
        });

        if (!workerRes.ok) {
          throw new Error('REAL_REPORT_WORKER_' + workerRes.status);
        }
        var wJson = await workerRes.json();
        if (wJson && wJson.success) {
          aiResult.userGuide = wJson.userGuide || '';
          aiResult.complexAnalyses = wJson.complexAnalyses || [];
          aiResult.predictionsByCode = wJson.predictionsByCode || {};
          console.log('[Step 3 Engine] Cloudflare Worker 리얼리포트 응답 수신 성공');
        }
      } catch (aiErr) {
        console.warn('Cloudflare Worker 리얼리포트 호출 오류, 폴백 생성:', aiErr);
        aiResult.userGuide = `${customerName}님의 생애주기(${ageDes}기)와 예산(${(totalBudgetManwon / 10000).toFixed(2)}억원)에 최적화된 상위 ${top10.length}개 단지 추천 리포트입니다.`;
        aiResult.complexAnalyses = top10.map(function (c) {
          return {
            code: String(c['검색코드'] || ''),
            name: c['아파트명'],
            analysis: `${c['아파트명']} 1:1 맞춤 분석|||가용 예산 내에서 우수한 입지 가치와 거주 만족도를 누릴 수 있는 단지입니다.|||<ul><li>우수한 가치 총점 (${Number(c['가치 총점']).toFixed(1)}점)</li><li>안정적인 대단지 환경</li></ul>|||<ul><li>실제 매물 호가와 실거래가 괴리 및 주변 호재 추이 확인 권장</li></ul>`,
          };
        });
      } finally {
        stopAiSimTicker();
      }

      // =========================================================================
      // [7단계: 100%] 리포트 데이터 구성 완료 및 RTDB 보관
      // =========================================================================
      reportStep(100, '리포트 완성! (100%)', '고객님만을 위한 1:1 맞춤형 부동산 추천 리포트가 완성되었습니다.');

      // 각 단지별 등급, 분석 코멘트 및 Private R2 가격예측 시나리오 바인딩
      for (var k = 0; k < top10.length; k++) {
        var cCode = String(top10[k]['검색코드'] || '');
        top10[k].grade = setGrade_overide(top10[k]['가치 총점']);
        top10[k].custom_grade = setGrade_overide(top10[k].custom_value);
        if (aiResult.predictionsByCode && cCode && aiResult.predictionsByCode[cCode]) {
          top10[k].prediction = aiResult.predictionsByCode[cCode];
        }
        var matchedAnalysis =
          (aiResult.complexAnalyses || []).find(function (a) {
            return a && ((a.code && String(a.code) === cCode) || a.name === top10[k]['아파트명']);
          }) || aiResult.complexAnalyses[k];
        if (matchedAnalysis && matchedAnalysis.analysis) {
          top10[k].ai_analysis = matchedAnalysis.analysis;
        }
      }

      var finalReportData = {
        orderId: orderData.orderId || dbKey,
        dbKey: dbKey,
        customerName: customerName,
        customerEmail: orderData.email_full || '',
        customerInfoText: customerInfoPromptText,
        todayStr: todayStr,
        orderData: orderData,
        top10: top10,
        userGuide: aiResult.userGuide,
        complexAnalyses: aiResult.complexAnalyses,
        generatedAt: new Date().toISOString(),
        status: 'Completed',
      };

      // 전역 상태에 저장
      window.lastGeneratedReportData = finalReportData;
      window.reportEngineState.reportData = finalReportData;
      window.reportEngineState.isRunning = false;

      // RTDB 및 로컬 보관함 자동 아카이빙 (Step 4 & Step 5 연동)
      saveReportToArchive(finalReportData);

      if (typeof onComplete === 'function') {
        onComplete(finalReportData);
      }

      // 100% 달성 시 0.9초 후 리포트 열람 뷰어 모달 자동 오픈
      setTimeout(function () {
        window.openCompletedReportModal(finalReportData);
      }, 900);
    } catch (error) {
      stopAiSimTicker();
      console.error('[Step 3 Engine] 리포트 생성 실패:', error);
      window.reportEngineState.isRunning = false;
      window.reportEngineState.error = error;

      reportStep(
        window.reportEngineState.percent,
        '리포트 생성 오류 발생',
        '오류: ' + (error.message || '알 수 없는 오류가 발생했습니다.')
      );

      $('#rpmProgressBar')
        .removeClass('is-complete')
        .addClass('is-error');

      if (typeof onError === 'function') {
        onError(error);
      }
    }
  };

  // ===========================================================================
  // [Step 4] 리포트 결과 뷰어 렌더링, PDF 변환 다운로드 & Firebase Storage 보관
  // ===========================================================================

  var userReportCharts = {};

  /**
   * 숫자(원)를 한글 금액으로 변환 (numberToKorean 폴백 포함)
   */
  function formatKoreanCurrency(num) {
    var n = Number(num) || 0;
    if (n <= 0) return '0';
    if (typeof numberToKorean === 'function') {
      return numberToKorean(n);
    }
    var eok = Math.floor(n / 100000000);
    var man = Math.floor((n % 100000000) / 10000);
    var str = '';
    if (eok > 0) str += eok.toLocaleString() + '억 ';
    if (man > 0) str += man.toLocaleString() + '만';
    return str.trim() || n.toLocaleString();
  }

  /**
   * 상단 플로팅 뱃지 클릭 핸들러 (100% 완료 시 뷰어 모달, 진행 중일 때 진행 모달)
   */
  window.handleFloatingBadgeClick = function () {
    if (
      window.reportEngineState &&
      window.reportEngineState.percent >= 100 &&
      window.lastGeneratedReportData
    ) {
      window.openCompletedReportModal(window.lastGeneratedReportData);
    } else {
      window.openReportProgressModal();
    }
  };

  /**
   * 리포트 뷰어 모달 오픈 시에도 backdrop 100% 보장
   */
  $(document).on('show.bs.modal shown.bs.modal', '#reportViewerModal', function () {
    $('.modal-backdrop').css({ width: '100%' });
  });

  /**
   * 네이버 미니맵 + 등급 마커 렌더링
   */
  function drawUserMinimap(divId, aptValue, coordY, coordX) {
    var container = document.getElementById(divId);
    if (!container || typeof naver === 'undefined' || !naver.maps) return;

    var complexGrade = setGrade_overide(aptValue);
    var detailMapOptions = {
      center: new naver.maps.LatLng(Number(coordY), Number(coordX)),
      size: new naver.maps.Size(280, 260),
      zoom: 16,
      zoomControl: false,
      draggable: false,
      pinchZoom: false,
      scrollWheel: false,
      keyboardShortcuts: false,
      disableDoubleTapZoom: true,
      disableDoubleClickZoom: true,
      disableTwoFingerTapZoom: true,
      tileTransition: false,
    };

    var miniMap = new naver.maps.Map(divId, detailMapOptions);

    var svgColor = '#CC0000';
    var strokeColor = '#8F0000';
    var gradeClass = 'gradeS';
    if (aptValue >= 70) {
      svgColor = '#CC0000';
      strokeColor = '#8F0000';
      gradeClass = 'gradeS';
    } else if (aptValue >= 55) {
      svgColor = '#F72020';
      strokeColor = '#C50707';
      gradeClass = 'gradeA';
    } else if (aptValue >= 40) {
      svgColor = '#F36637';
      strokeColor = '#D43E0C';
      gradeClass = 'gradeB';
    } else {
      svgColor = '#ED8618';
      strokeColor = '#AB5E0D';
      gradeClass = 'gradeC';
    }

    var svgLocSmall = `
      <svg version="1.1" class="small_marker ${gradeClass}" xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 20 20" width="40" height="50">
        <g class="svg_loc_small">
          <path fill="${svgColor}" stroke="${strokeColor}" stroke-width="1" d="M17.89,4.43,9.86.31a1.67,1.67,0,0,0-1.55,0L.36,4.43a.48.48,0,0,0-.24.42v9.58c0,.74.35,1.35.76,1.35h1l2.26,3.35,2.25-3.35h11c.41,0,.75-.61.75-1.35V4.86A.48.48,0,0,0,17.89,4.43Z"/>
          <text fill="#ffffff" font-size="9px" font-weight="600" text-anchor="middle" x="9" y="12">${complexGrade}</text>
        </g>
      </svg>
    `;

    new naver.maps.Marker({
      position: new naver.maps.LatLng(Number(coordY), Number(coordX)),
      icon: {
        content: svgLocSmall,
        size: new naver.maps.Size(24, 37),
        anchor: new naver.maps.Point(12, 42),
      },
      zIndex: 100,
      map: miniMap,
    });
  }

  /**
   * 4대 가치 점수 가로 막대 그래프 (Chart.js) 렌더링
   */
  function drawUserScoreGraph(canvasId, livingScore, transportScore, infraScore, eduScore) {
    var canvasEl = document.getElementById(canvasId);
    if (!canvasEl || typeof Chart === 'undefined') return;

    if (userReportCharts[canvasId]) {
      try {
        userReportCharts[canvasId].destroy();
      } catch (e) {}
    }

    var lScore = Number(livingScore || 0).toFixed(2);
    var tScore = transportScore === 'NA' || isNaN(Number(transportScore)) ? 0 : Number(transportScore).toFixed(2);
    var iScore = Number(infraScore || 0).toFixed(2);
    var eScore = Number(eduScore || 0).toFixed(2);

    var labels = ['주거', '교통', '인프라', '교육'];
    var data = [lScore, tScore, iScore, eScore];
    var barColors = ['#5c6b9c', '#5d9382', '#c69c6d', '#7b8794'];

    if (Number(tScore) === 0) {
      labels = ['주거', '인프라', '교육'];
      data = [lScore, iScore, eScore];
      barColors = ['#5c6b9c', '#c69c6d', '#7b8794'];
    }

    var colorArray = [];
    var alignArray = [];
    for (var i = 0; i < data.length; i++) {
      if (Number(data[i]) < 85) {
        colorArray.push('#334155');
        alignArray.push('end');
      } else {
        colorArray.push('#ffffff');
        alignArray.push('start');
      }
    }

    var pluginsList = typeof ChartDataLabels !== 'undefined' ? [ChartDataLabels] : [];
    var ctx = canvasEl.getContext('2d');
    userReportCharts[canvasId] = new Chart(ctx, {
      type: 'bar',
      plugins: pluginsList,
      data: {
        labels: labels,
        datasets: [
          {
            data: data,
            backgroundColor: barColors,
            borderRadius: 5,
            barThickness: 14,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          datalabels: {
            display: true,
            color: colorArray,
            align: alignArray,
            anchor: 'end',
            offset: 3,
            textAlign: 'center',
            font: { weight: '700', size: 11 },
          },
        },
        animation: { duration: 0 },
        scales: {
          x: {
            type: 'linear',
            min: 0,
            max: 100,
            grid: { color: '#e2e8f0' },
            ticks: { font: { size: 10 }, color: '#64748b' },
          },
          y: {
            grid: { display: false },
            ticks: { font: { size: 11, weight: '600' }, color: '#334155' },
          },
        },
      },
    });
  }

  /**
   * 리포트 데이터를 HTML로 조립하여 #user_report_area에 렌더링
   */
  function renderReportIntoViewer(reportData) {
    if (!reportData) return;

    var customerName = reportData.customerName || '고객';
    var todayStr = reportData.todayStr || new Date().toISOString().slice(0, 10);
    var orderData = reportData.orderData || {};
    var top10 = reportData.top10 || [];
    var userGuide = sanitizeNoMiddleDot(reportData.userGuide || '');
    var complexAnalyses = reportData.complexAnalyses || [];

    var dateParts = todayStr.split('-');
    var reportTodayKor =
      dateParts.length === 3
        ? `${dateParts[0]}년 ${Number(dateParts[1])}월 ${Number(dateParts[2])}일`
        : todayStr;

    // 1. 모달 헤더 타이틀
    $('#reportViewerTitle').text(`${customerName}님을 위한 리얼랭커스 추천 보고서 (${todayStr})`);

    // 2. 표지 (Cover Page)
    var coverTopHtml = `<div><span style="color:#0b1279">${customerName}</span>님을 위한 <br> 리얼랭커스 추천 보고서</div>`;
    var coverMiddleHtml = `<div id="user_cover_page_CI"><img src="./apt-rank.png" id="user_cover_page_img" crossorigin="anonymous" onerror="this.src='https://www.realrankus.com/apt-rank.png'"></div>`;
    var coverBottomHtml = `<div><span style="font-size: 1.4em">${todayStr}</span><br><span style="font-weight:700; font-size: 1.9em">리얼랭커스</span></div>`;

    $('#user_cover_page_top').html(coverTopHtml);
    $('#user_cover_page_middle').html(coverMiddleHtml);
    $('#user_cover_page_bottom').html(coverBottomHtml);

    // 3. 고객 정보 및 예산/희망지역 요약
    var ageDesList = [
      '사회초년, 결혼준비',
      '신혼, 자녀출산',
      '커리어상승, 자녀양육',
      '커리어최고, 자녀학령',
      '관리/임원급, 자녀성년',
      '커리어하강/은퇴, 자녀독립',
      '노후, 후대양성',
    ];
    var ageIdx = Number(orderData.age_val) !== undefined ? Number(orderData.age_val) : 2;
    var ageDes = ageDesList[ageIdx] || '커리어상승, 자녀양육';
    var ageTxt = orderData.age_txt || '30대';
    var familyTxt = orderData.family_txt || '3인';
    var childrenTxt = orderData.children_txt || '1명';
    var childrenTypeTxt = orderData.children_type_txt || '영유아/미취학';
    var incomeTxt = orderData.income_txt || '7천만~1억원';

    var customerInfoHtml =
      `<div>${customerName}님은 ${reportTodayKor} 현재,<br>` +
      `${ageTxt}의 연령으로 생애주기에서 <span class="reportFocus">'${ageDes}기'</span>를 지나고 있습니다.<br><br>` +
      `가족 구성은 총 ${familyTxt}으로 자녀는 ${childrenTxt}이고, ${childrenTypeTxt}이네요.<br>` +
      `가족의 평균 연소득은 ${incomeTxt}으로 가정 경제를 운영하고 계십니다.</div>`;

    var cashNum = Number(orderData.budget_cash) || 0;
    var loanNum = Number(orderData.budget_loan) || 0;
    var totalNum = cashNum + loanNum;

    var cashKor = formatKoreanCurrency(cashNum);
    var loanKor = formatKoreanCurrency(loanNum);
    var totalKor = formatKoreanCurrency(totalNum);

    var budgetHtml =
      `<div>${reportTodayKor} 현재 사용가능한 예산은<br>` +
      `즉시 사용 가능한 현금성 <span class="reportFocus">'${cashKor}원'</span> 과, ` +
      `대출 가능한 <span class="reportFocus">'${loanKor}원'</span>을 합쳐<br>` +
      `<span class="reportFocus">총 '${totalKor}원'</span>으로 확인됩니다.</div>`;

    var wantedRegionStrList = orderData.wanted_region_str || ['서울시 강남구'];
    var regionHtml = `<div>매수를 원하시는 지역은 아래와 같이 총 ${wantedRegionStrList.length}개 지역 이고요,<br>`;
    for (var r = 0; r < wantedRegionStrList.length; r++) {
      regionHtml += `<span class="reportFocus">(${r + 1}) ${wantedRegionStrList[r]}</span><br>`;
    }
    regionHtml += `</div>`;

    var movingMethodKor = orderData.trans_method === 'driving' ? '자가운전' : '대중교통';
    var favAddr = orderData.fav_point_address || '주요 목적지';

    // 4. TOP 10 추천 단지 카드 조립
    var complexIntroLineHtml = `<div style="margin-top: 16px;"><span class="reportFocus">${totalKor}원 으로 추천 드리는 단지는 다음과 같습니다.</span></div>`;
    var complexHtml = '';

    for (var i = 0; i < top10.length; i++) {
      var c = top10[i];
      var aptName = c['아파트명'] || '추천 단지';
      var aptYears = c['준공년차'] || '';
      var houseNum = c['세대수'] || '';
      var aptAddr = c['법정동주소'] || c['도로명주소'] || '';
      var aptValue = Number(c['가치 총점']) || 0;
      var grade = c.grade || setGrade_overide(aptValue);
      var movingTimeKor = c.moving_time_kor || '약 30분';
      var movingIcon = c.moving_method === 'driving' ? 'fa-car-side' : 'fa-van-shuttle';
      var rawSUrl = String(c['sURL'] || '').trim();
      var sUrl = rawSUrl ? (/^https?:\/\//i.test(rawSUrl) ? rawSUrl : 'https://' + rawSUrl) : 'https://www.realrankus.com';

      // 평형별 실거래 및 가격예측(GLI 2.0: 현재/낙관/비관 + 예상 도달 날짜) 연계
      var pyListHtml = '';
      var possibleArr = c.possible || [];
      var predTypes = c.prediction && Array.isArray(c.prediction.types) ? c.prediction.types : [];
      var nowDate = new Date();
      var minDate = new Date('2021-07-30');

      function matchPredTypeForArea(areaLabel) {
        if (!predTypes.length) return null;
        var m = String(areaLabel || '').match(/\(([\d.]+)\)/);
        var excl = m ? Number(m[1]) : 0;
        if (excl > 0) {
          var best = predTypes[0];
          var bestDiff = Infinity;
          for (var ti = 0; ti < predTypes.length; ti++) {
            var d = Math.abs(Number(predTypes[ti].excl_m2 || 0) - excl);
            if (d < bestDiff) {
              bestDiff = d;
              best = predTypes[ti];
            }
          }
          return best;
        }
        return predTypes[0];
      }

      for (var pIdx = 0; pIdx < possibleArr.length; pIdx++) {
        var pItem = possibleArr[pIdx];
        var areaText = pItem[0] || '';
        var salesText = pItem[1] || '';
        var comparePrice = Number(pItem[3]) || 0;
        var targetPriceVal = Number(pItem[4]) || 0;

        var matchedPred = matchPredTypeForArea(areaText);
        var targetPriceHtml = '';

        if (matchedPred && matchedPred.current && matchedPred.current.total_eok) {
          var curEok = Number(matchedPred.current.total_eok).toFixed(2) + '억';
          var curDate = matchedPred.current.target_date ? '(' + matchedPred.current.target_date + ')' : '';
          var optEok = matchedPred.optimistic && matchedPred.optimistic.total_eok ? Number(matchedPred.optimistic.total_eok).toFixed(2) + '억' : '-';
          var optDate = matchedPred.optimistic && matchedPred.optimistic.target_date ? '(' + matchedPred.optimistic.target_date + ')' : '';
          var pesEok = matchedPred.pessimistic && matchedPred.pessimistic.total_eok ? Number(matchedPred.pessimistic.total_eok).toFixed(2) + '억' : '-';
          var pesDate = matchedPred.pessimistic && matchedPred.pessimistic.target_date ? '(' + matchedPred.pessimistic.target_date + ')' : '';

          targetPriceHtml =
            `<span style="color:#334155; font-size:0.92em;">` +
            `<strong style="color:#5c6b9c;">현재 ${curEok}${curDate}</strong> / ` +
            `<strong style="color:#4f8371;">상승장 ${optEok}${optDate}</strong> / ` +
            `<strong style="color:#a85d5d;">하락장 ${pesEok}${pesDate}</strong>` +
            `</span>`;
        } else {
          var targetPriceEok =
            targetPriceVal > 0
              ? (targetPriceVal / 10000).toFixed(2) + '억'
              : (comparePrice / 10000).toFixed(2) + '억';

          var lastDateStr = salesText.slice(-11, salesText.length - 1);
          var compareDate = new Date(lastDateStr);
          var monthDiff = !isNaN(compareDate.getTime())
            ? Math.ceil((nowDate - compareDate) / (24 * 60 * 60 * 1000 * 30))
            : 0;

          var targetPriceKor = `→ 예상도달가격 : ${targetPriceEok}`;
          if (monthDiff > 12) {
            if (compareDate < minDate) {
              targetPriceKor = `<i class="fa-solid fa-triangle-exclamation"></i> → 예상도달가격 예측 정보 부족`;
            } else {
              targetPriceKor = `<i class="fa-solid fa-triangle-exclamation"></i> → 예상도달가격 : ${targetPriceEok}`;
            }
          }
          targetPriceHtml = `<span style="color: #b61313">${targetPriceKor}</span>`;
        }

        pyListHtml += `<div><strong>${areaText}</strong> / 실거래 ${salesText} <span style="margin-left:4px;">${targetPriceHtml}</span></div>`;
      }

      if (possibleArr.length > 0) {
        pyListHtml += `<div style="grid-column:1/-1; font-size:0.78em; color:#64748b; margin-top:2px;">위 가격은 국토교통부 최근 실거래가 및 리얼랭커스 가격예측 기준이며, 실제 시장 호가는 시장 상황 및 매물 조건에 따라 높거나 낮게 형성될 수 있습니다.</div>`;
      }

      var pyMultiColClass = possibleArr.length >= 4 ? 'py_multi_col' : '';

      // Gemini AI 분석 코멘트 분리 (headline ||| story ||| strength ||| weakness)
      var rawAi =
        c.ai_analysis ||
        (complexAnalyses[i] && complexAnalyses[i].analysis) ||
        `${aptName} 맞춤형 분석|||우수한 입지 밸런스를 갖춘 추천 단지입니다.|||<ul><li>우수한 가치 총점 (${aptValue.toFixed(1)}점)</li></ul>|||<ul><li>실거래 추이 확인 권장</li></ul>`;
      var aiParts = String(rawAi).replace(/\n/g, '').split('|||');
      var aiHeadline = sanitizeNoMiddleDot(aiParts[0] || `${aptName} 1:1 입지 브리핑`);
      var aiStory = sanitizeNoMiddleDot(aiParts[1] || '');
      var aiStrength = sanitizeNoMiddleDot(aiParts[2] || '');
      var aiWeakness = sanitizeNoMiddleDot(aiParts[3] || '');

      var favAddr2 = orderData.fav_point2_address || '';
      var hasFav2 = !!orderData.fav_point2_enabled && !!(c.moving_time2_kor || favAddr2);
      var movingMethod2Kor = (c.moving_method2 || orderData.trans_method2) === 'driving' ? '자동차' : '대중교통';
      var movingIcon2 = (c.moving_method2 || orderData.trans_method2) === 'driving' ? 'fa-car' : 'fa-bus';
      var movingTime2Kor = c.moving_time2_kor || '';
      var fav2InfoRowHtml = hasFav2
        ? `<div><i class="fa-solid ${movingIcon2}"></i></div>
            <div>${favAddr2 || '자주 가는 위치 2'}까지 <span class="reportFocus">${movingMethod2Kor}으로 약 ${movingTime2Kor} 소요 예상</span></div>`
        : '';

      complexHtml += `
        <div class="report_apt">
          <div class="report_apt_name">${aptName} <span class="aptYear">(${aptYears}년차)</span></div>
          <div class="report_apt_info">
            <div><i class="fa-solid fa-circle-info"></i></div>
            <div>RANK ${grade} / ${houseNum}세대 / ${aptAddr}</div>
            <div><i class="fa-solid ${movingIcon}"></i></div>
            <div>${favAddr}까지 <span class="reportFocus">${movingMethodKor}으로 약 ${movingTimeKor} 소요 예상</span></div>
            ${fav2InfoRowHtml}
          </div>
          <div class="report_py_info ${pyMultiColClass}">
            ${pyListHtml}
          </div>
          <div class="complex_value">
            <div class="complex_map" id="user_complex_map_${i}"></div>
            <div class="complex_score">
              <div class="graph"><canvas id="user_complex_score_${i}"></canvas></div>
              <div class="report_info">
                <a class="complex_QR_link" href="${sUrl}" target="_blank" rel="noopener noreferrer" onclick="window.open(this.href, '_blank', 'noopener,noreferrer'); return false;"><div class="complex_QR" id="user_complex_QR_${i}"></div></a>
                <div class="complex_QR_notice">
                  <ul>
                    <li>입지 점수의 분석 결과는 리얼랭커스 QR코드를 통해 확인할 수 있습니다.</li>
                    <li>QR코드는 발행일로부터 3개월간 유효합니다.</li>
                    <li>PDF파일의 경우 QR코드를 클릭하시면 리얼랭커스 분석 결과 페이지로 이동합니다.</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
          <div class="complex_comment">
            <div class="complex_headline" id="user_complex_headline_${i}">${aiHeadline}</div>
            <div class="complex_content" id="user_complex_story_${i}">${aiStory}</div>
            <div class="complex_strength">단지의 장점</div>
            <div class="complex_content" id="user_complex_strength_${i}">${aiStrength}</div>
            <div class="complex_weakness">고려할 점</div>
            <div class="complex_content" id="user_complex_weakness_${i}">${aiWeakness}</div>
          </div>
        </div>
      `;
    }

    var printAreaHtml = `
      <div id="user_intro_page" class="pdf_page_section">
        ${customerInfoHtml}
        <hr>
        ${budgetHtml}
        <hr>
        ${regionHtml}
        <hr>
        <div id="user_consulting_note_wrapper">
          <div id="user_consulting_note_title">Consulting Note</div>
          <div id="user_consulting_note">${userGuide}</div>
        </div>
        ${complexIntroLineHtml}
      </div>
      ${complexHtml}
    `;

    $('#user_print_area').html(printAreaHtml);

    // 5. 맺음말 (End of Document)
    var eodTopHtml = `
      <div>
        <div style="font-size:0.95em; font-weight:800; color:#0f172a; margin-bottom:8px;">이용 안내 및 면책 고지</div>
        <ul style="margin:0; padding-left:18px;">
          <li>리얼랭커스의 추천 보고 결과는 투자 권유나 수익 보장이 아니며, 최종 매수/매도 및 계약 체결에 대한 모든 판단과 책임은 이용자 본인에게 있습니다.</li>
          <li>본 리포트의 분석 수치 및 예상 도달 가격은 발행일로부터 30일(또는 차기 월간 데이터 갱신 시점)까지 유효한 참고 자료입니다.</li>
          <li>보고서의 모든 결과는 발행일 기준으로 작성되었으며, 발행 이후 발생하는 부동산 정책, 대출 규제, 금리, 세제 또는 사회적 상황의 변화를 반영하지 않습니다.</li>
          <li>단지 선정 및 가격은 국토교통부 최근 실거래가와 리얼랭커스 가격예측(현재, 상승장, 하락장) 기준이며, 실제 매물 호가는 시장 상황에 따라 실거래가보다 높거나 낮게 형성될 수 있습니다.</li>
          <li>실제 매물의 권리관계, 등기부등본, 건물 하자, 관리비 및 재건축 분담금 등은 반드시 현장 답사와 전문가 확인을 거쳐 최종 판단하시기 바랍니다.</li>
          <li>대중교통 이동시간은 직선거리 기반 추정치이며, 자차 이동시간은 실제 도로 교통 상황에 따라 차이가 발생할 수 있습니다. 추천 단지는 최대 10개까지 표시됩니다.</li>
          <li>본 리포트의 저작권은 리얼랭커스에 있으며, 무단 복제, 재배포 및 상업적 이용을 금합니다.</li>
        </ul>
      </div>
    `;
    var eodMiddleHtml = `<div>감사합니다.</div>`;
    var eodBottomHtml = `<div><span style="font-size: 1.4em">${todayStr}</span><br><span style="font-weight:700; font-size: 1.9em">리얼랭커스</span></div>`;

    $('#user_eod_top').html(eodTopHtml);
    $('#user_eod_middle').html(eodMiddleHtml);
    $('#user_eod_bottom').html(eodBottomHtml);
  }

  /**
   * 모달 오픈 후 미니맵, 점수 차트, QR코드 일괄 초기화
   */
  function initReportMapsAndCharts(reportData) {
    if (!reportData || !Array.isArray(reportData.top10)) return;
    var top10 = reportData.top10;
    var todayStr = reportData.todayStr || new Date().toISOString().slice(0, 10);

    for (var k = 0; k < top10.length; k++) {
      var item = top10[k];
      var mapDivId = 'user_complex_map_' + k;
      var scoreCanvasId = 'user_complex_score_' + k;
      var qrDivId = 'user_complex_QR_' + k;

      drawUserMinimap(mapDivId, Number(item['가치 총점']) || 0, item.Y, item.X);
      drawUserScoreGraph(
        scoreCanvasId,
        item['주거총점'],
        item['교통총점'],
        item['인프라총점'],
        item['학군총점']
      );

      var rawQrUrl = String(item['sURL'] || '').trim();
      var qrUrl = rawQrUrl ? (/^https?:\/\//i.test(rawQrUrl) ? rawQrUrl : 'https://' + rawQrUrl) : 'https://www.realrankus.com';
      var qrImgSrc = 'https://quickchart.io/qr?size=260&margin=1&text=' + encodeURIComponent(qrUrl);
      $('#' + qrDivId).html(
        `<img src="${qrImgSrc}" width="84" height="84" style="display:block;width:84px;height:84px;" crossorigin="anonymous" /><span class="complex_QR_date">${todayStr}</span>`
      );
    }
  }

  var reportViewerOverlayBound = false;

  window.closeReportViewerModalSafe = function (fromPopState) {
    var viewerEl = document.getElementById('reportViewerModal');
    if (!viewerEl) return;
    var wasOpen = viewerEl.classList.contains('is-open');
    viewerEl.classList.remove('is-open');
    viewerEl.setAttribute('aria-hidden', 'true');
    syncReportFloatingBadgeVisibility();

    if (wasOpen && !fromPopState && history.state && history.state.reportViewerOverlay) {
      if (typeof ignoreOffcanvasPopstateCount !== 'undefined') {
        ignoreOffcanvasPopstateCount++;
      }
      try {
        history.back();
      } catch (e) {}
    }
  };

  /**
   * [핵심] 완성된 리포트 열람 독립 오버레이 오픈 (Step 4)
   */
  window.openCompletedReportModal = function (customReportData) {
    var reportData =
      customReportData ||
      window.lastGeneratedReportData ||
      (window.reportEngineState && window.reportEngineState.reportData);

    if (!reportData) {
      if (typeof toastMessage === 'function') {
        toastMessage('표시할 리포트 데이터가 없습니다. 먼저 리포트를 생성해 주세요.', 3000);
      } else {
        alert('표시할 리포트 데이터가 없습니다.');
      }
      return;
    }

    window.lastGeneratedReportData = reportData;

    // 진행 모달 닫기
    window.closeReportProgressModal();
    $('#reportFloatingProgress').hide();

    // 보관함에서 기존 저장 리포트를 열었을 때는 저장 시각 표시, 신규 생성 시에는 자동 저장 진행 문구 표시
    if (reportData._isArchivedView) {
      var savedTsText = formatSavedAtTimestamp(
        reportData.generatedAt || reportData.savedAt || (reportData.orderData && reportData.orderData.requestDateStr),
        reportData.todayStr
      );
      $('#reportStorageStatusBadge')
        .removeClass('badge bg-secondary bg-success')
        .addClass('rr-storage-status-text')
        .text(savedTsText + '에 저장된 리포트');
    } else {
      $('#reportStorageStatusBadge')
        .removeClass('badge bg-secondary bg-success')
        .addClass('rr-storage-status-text')
        .text('보관함 자동 저장 중...');
    }

    // 리포트 DOM 렌더링
    renderReportIntoViewer(reportData);

    var viewerEl = document.getElementById('reportViewerModal');
    if (!viewerEl) return;

    if (!reportViewerOverlayBound) {
      reportViewerOverlayBound = true;
      viewerEl.addEventListener('click', function (ev) {
        if (ev.target === viewerEl) {
          window.closeReportViewerModalSafe(false);
        }
      });
      document.addEventListener(
        'keydown',
        function (ev) {
          if (ev.key === 'Escape' && viewerEl.classList.contains('is-open')) {
            ev.stopPropagation();
            ev.preventDefault();
            window.closeReportViewerModalSafe(false);
          }
        },
        true
      );
    }

    var alreadyOpen = viewerEl.classList.contains('is-open');
    viewerEl.classList.add('is-open');
    viewerEl.setAttribute('aria-hidden', 'false');

    var viewerBody = document.getElementById('reportViewerBody');
    if (viewerBody) viewerBody.scrollTop = 0;

    if (!alreadyOpen && (!history.state || !history.state.reportViewerOverlay)) {
      try {
        history.pushState({ reportViewerOverlay: true }, '', '#reportViewerModal');
      } catch (e) {}
    }

    // 오버레이가 화면에 그려진 뒤 네이버 미니맵과 Chart.js 렌더링
    setTimeout(function () {
      initReportMapsAndCharts(reportData);

      // 미니맵 타일 및 차트 렌더링이 안정화된 뒤 백그라운드 Storage 업로드 실행 (기존 보관 리포트 재열람 시 생략)
      if (!reportData._isArchivedView) {
        setTimeout(function () {
          uploadReportPDFToStorage(reportData);
        }, 900);
      }
    }, 220);
  };

  /**
   * RTDB 및 LocalStorage에 완성된 리포트 아카이브 영구 저장 (Step 4 & Step 5 연동)
   */
  function saveReportToArchive(reportData) {
    if (!reportData) return;

    var cleanDbKey = String(reportData.dbKey || reportData.orderId || 'report_' + Date.now());
    if (cleanDbKey.startsWith('/')) cleanDbKey = cleanDbKey.substring(1);

    var uid = '';
    if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) {
      uid = firebase.auth().currentUser.uid;
    } else if (reportData.orderData && reportData.orderData.uid) {
      uid = reportData.orderData.uid;
    }

    // 재열람에 필요한 핵심 단지 데이터 경량화 직렬화
    var compactTop10 = (reportData.top10 || []).map(function (c) {
      return {
        아파트명: c['아파트명'] || '',
        준공년차: c['준공년차'] || '',
        세대수: c['세대수'] || '',
        법정동주소: c['법정동주소'] || '',
        도로명주소: c['도로명주소'] || '',
        '가치 총점': c['가치 총점'] || 0,
        prediction: c.prediction || null,
        주거총점: c['주거총점'] || 0,
        교통총점: c['교통총점'] || 0,
        인프라총점: c['인프라총점'] || 0,
        학군총점: c['학군총점'] || 0,
        X: c.X,
        Y: c.Y,
        sURL: c.sURL || '',
        검색코드: c['검색코드'] || '',
        subRegion: c.subRegion || '',
        grade: c.grade || setGrade_overide(c['가치 총점']),
        custom_value: c.custom_value || 0,
        moving_method: c.moving_method || 'public',
        moving_time_kor: c.moving_time_kor || '',
        possible: c.possible || [],
        ai_analysis: c.ai_analysis || '',
      };
    });

    var archiveRecord = {
      orderId: reportData.orderId || cleanDbKey,
      dbKey: cleanDbKey,
      uid: uid,
      customerName: reportData.customerName || '고객',
      customerEmail: reportData.customerEmail || '',
      todayStr: reportData.todayStr || new Date().toISOString().slice(0, 10),
      generatedAt: reportData.generatedAt || new Date().toISOString(),
      status: 'Completed',
      pdfUrl: reportData.pdfUrl || '',
      top10Names: compactTop10.map(function (t) {
        return t['아파트명'];
      }),
      orderData: reportData.orderData || {},
      userGuide: reportData.userGuide || '',
      complexAnalyses: reportData.complexAnalyses || [],
      top10: compactTop10,
    };

    // 1. LocalStorage 보관함 저장 (비로그인/게스트 및 즉시 열람용)
    try {
      var localListRaw = localStorage.getItem('realrankus_my_reports');
      var localList = localListRaw ? JSON.parse(localListRaw) : [];
      localList = localList.filter(function (item) {
        return item.dbKey !== cleanDbKey && item.orderId !== archiveRecord.orderId;
      });
      localList.unshift(archiveRecord);
      if (localList.length > 15) localList = localList.slice(0, 15);
      localStorage.setItem('realrankus_my_reports', JSON.stringify(localList));
    } catch (lsErr) {
      console.warn('LocalStorage 리포트 아카이브 저장 경고:', lsErr);
    }

    // 2. Firebase RTDB 저장
    try {
      var rtdbPayload = {
        progress: 'Completed',
        generatedAt: archiveRecord.generatedAt,
        top10Names: archiveRecord.top10Names,
        reportArchive: archiveRecord,
      };

      if (typeof requestReport_db !== 'undefined' && requestReport_db.database) {
        requestReport_db.database().ref(cleanDbKey).update(rtdbPayload);
        if (uid) {
          requestReport_db
            .database()
            .ref('user_reports/' + uid + '/' + cleanDbKey)
            .set(archiveRecord);
        }
      }
      if (typeof firebase !== 'undefined' && firebase.database) {
        firebase.database().ref(cleanDbKey).update(rtdbPayload);
        if (uid) {
          firebase
            .database()
            .ref('user_reports/' + uid + '/' + cleanDbKey)
            .set(archiveRecord);
        }
      }
    } catch (dbErr) {
      console.warn('RTDB 아카이브 업데이트 경고:', dbErr);
    }

    $('#reportStorageStatusBadge')
      .removeClass('badge bg-secondary bg-success')
      .addClass('rr-storage-status-text')
      .html('<span class="rr-archive-link-slot">내 보관함</span> 자동 저장 완료');
  }

  /**
   * 단지 카드(.report_apt)의 가로 폭은 100%(730px -> PDF 190mm)로 동일하게 고정한 채,
   * 세로 높이가 A4 1페이지 허용치(maxDomH)를 초과할 경우 내부 여백과 폰트 크기만 단계적으로 조여
   * 모든 단지 박스의 가로 크기가 완벽히 동일하게 유지되도록 보정합니다.
   */
  function fitAptBoxHeightKeepingWidth(aptEl, maxDomH) {
    var savedStyles = [];
    function setTempStyle(el, prop, val) {
      if (!el) return;
      savedStyles.push({ el: el, prop: prop, oldVal: el.style[prop] });
      el.style[prop] = val;
    }

    // 1. 모든 단지 카드의 가로 박스 크기를 동일하게 고정
    setTempStyle(aptEl, 'width', '730px');
    setTempStyle(aptEl, 'minWidth', '730px');
    setTempStyle(aptEl, 'maxWidth', '730px');
    setTempStyle(aptEl, 'boxSizing', 'border-box');
    setTempStyle(aptEl, 'marginBottom', '0px');

    if (aptEl.offsetHeight <= maxDomH) {
      return function restore() {
        for (var i = savedStyles.length - 1; i >= 0; i--) {
          var s = savedStyles[i];
          s.el.style[s.prop] = s.oldVal;
        }
      };
    }

    // 2. 세로 높이가 길 경우 내부 평형표 2단 전환 및 여백/지도 높이 1차 축소 (가로 폭은 730px 고정)
    var pyEl = aptEl.querySelector('.report_py_info');
    if (pyEl && pyEl.children && pyEl.children.length >= 3) {
      setTempStyle(pyEl, 'gridTemplateColumns', '1fr 1fr');
      setTempStyle(pyEl, 'columnGap', '10px');
      setTempStyle(pyEl, 'rowGap', '2px');
      setTempStyle(pyEl, 'fontSize', '11.5px');
      setTempStyle(pyEl, 'margin', '4px 0');
      setTempStyle(pyEl, 'paddingBottom', '5px');
    }

    setTempStyle(aptEl, 'padding', '12px 16px');
    var infoEl = aptEl.querySelector('.report_apt_info');
    if (infoEl) {
      setTempStyle(infoEl, 'margin', '4px 0');
      setTempStyle(infoEl, 'paddingBottom', '5px');
      setTempStyle(infoEl, 'rowGap', '3px');
      setTempStyle(infoEl, 'fontSize', '12.5px');
    }

    var valEl = aptEl.querySelector('.complex_value');
    if (valEl) {
      setTempStyle(valEl, 'margin', '6px 0');
    }
    var mapEl = aptEl.querySelector('.complex_map');
    if (mapEl) {
      setTempStyle(mapEl, 'height', '215px');
    }
    var graphEl = aptEl.querySelector('.complex_score .graph');
    if (graphEl) {
      setTempStyle(graphEl, 'height', '128px');
    }

    // 3. 여전히 maxDomH를 초과하면 코멘트 영역 폰트 크기/줄간격 단계별 축소
    var fontSteps = [
      { fontSize: '12.5px', lineHeight: '1.46', margin: '6px' },
      { fontSize: '11.8px', lineHeight: '1.38', margin: '4px' },
      { fontSize: '11.0px', lineHeight: '1.30', margin: '3px' },
      { fontSize: '10.2px', lineHeight: '1.24', margin: '2px' },
    ];

    var commentEl = aptEl.querySelector('.complex_comment');
    var contentEls = aptEl.querySelectorAll('.complex_content');
    var liEls = aptEl.querySelectorAll('.complex_content ul li');
    var headEl = aptEl.querySelector('.complex_headline');
    var strEls = aptEl.querySelectorAll('.complex_strength, .complex_weakness');

    for (var step = 0; step < fontSteps.length; step++) {
      if (aptEl.offsetHeight <= maxDomH) break;
      var cfg = fontSteps[step];
      if (commentEl) setTempStyle(commentEl, 'marginTop', cfg.margin);
      if (headEl) {
        setTempStyle(headEl, 'marginTop', cfg.margin);
        setTempStyle(headEl, 'marginBottom', cfg.margin);
        setTempStyle(headEl, 'paddingTop', cfg.margin);
        setTempStyle(headEl, 'fontSize', '14px');
      }
      for (var cIdx = 0; cIdx < contentEls.length; cIdx++) {
        setTempStyle(contentEls[cIdx], 'fontSize', cfg.fontSize);
        setTempStyle(contentEls[cIdx], 'lineHeight', cfg.lineHeight);
        setTempStyle(contentEls[cIdx], 'marginBottom', cfg.margin);
      }
      for (var lIdx = 0; lIdx < liEls.length; lIdx++) {
        setTempStyle(liEls[lIdx], 'marginBottom', '2px');
      }
      for (var sIdx = 0; sIdx < strEls.length; sIdx++) {
        setTempStyle(strEls[sIdx], 'marginTop', cfg.margin);
        setTempStyle(strEls[sIdx], 'marginBottom', '2px');
        setTempStyle(strEls[sIdx], 'fontSize', '13px');
      }
    }

    // 4. 극단적으로 긴 텍스트일 경우에도 가로 폭(730px)은 절대 줄이지 않고 높이를 maxDomH로 제한
    if (aptEl.offsetHeight > maxDomH) {
      setTempStyle(aptEl, 'maxHeight', maxDomH + 'px');
      setTempStyle(aptEl, 'overflow', 'hidden');
    }

    return function restore() {
      for (var r = savedStyles.length - 1; r >= 0; r--) {
        var st = savedStyles[r];
        st.el.style[st.prop] = st.oldVal;
      }
    };
  }

  /**
   * [핵심] 단지별 1페이지(1-Page-Per-Complex) + 모든 단지 박스 가로폭 100% 동일 + 마지막 맺음말 별도 1페이지 PDF 생성
   * - Page 1: 표지 (#user_cover_page)
   * - Page 2: 고객 정보 + 예산 + 희망지역 + Consulting Note (#user_intro_page)
   * - Page 3 ~ N+2: 추천 단지 1번 ~ 10번 (.report_apt 각각 1페이지, 모든 단지 페이지의 박스 가로 크기 190mm로 100% 동일)
   * - 마지막 별도 Page: 감사합니다 / 리얼랭커스 맺음말 (#user_end_of_document)
   */
  async function buildReportPdfPerPage(onPageProgress) {
    var JsPDFClass =
      (window.jspdf && window.jspdf.jsPDF) ||
      window.jsPDF ||
      null;

    if (!JsPDFClass || typeof html2canvas !== 'function') {
      return null;
    }

    var viewerBody = document.getElementById('reportViewerBody');
    var prevScrollTop = viewerBody ? viewerBody.scrollTop : 0;
    if (viewerBody) viewerBody.scrollTop = 0;

    // 인쇄/PDF 캡처 시에만 Chart.js 해상도 3배 임시 상향 (화면 시인성 유지)
    function setAllUserChartsDpr(dprValue) {
      for (var cid in userReportCharts) {
        if (!Object.prototype.hasOwnProperty.call(userReportCharts, cid)) continue;
        var ch = userReportCharts[cid];
        if (!ch || !ch.options) continue;
        try {
          ch.options.devicePixelRatio = dprValue;
          ch.resize();
          ch.update('none');
        } catch (e) {}
      }
    }

    var isNativeWebView =
      (typeof window.Android !== 'undefined' && window.Android && typeof window.Android.downloadPdf === 'function') ||
      (window.parent && window.parent !== window && window.parent.Android && typeof window.parent.Android.downloadPdf === 'function') ||
      (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.Android);

    var nativeDpr = window.devicePixelRatio || 1;
    var reportAreaEl = document.getElementById('user_report_area');
    if (reportAreaEl) {
      reportAreaEl.classList.add('rr-pdf-desktop-mode');
    }
    setAllUserChartsDpr(isNativeWebView ? 3 : 4);
    await new Promise(function (resolve) { setTimeout(resolve, 60); });

    try {
      var pdf = new JsPDFClass({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      var pageNodes = [];
      var coverEl = document.getElementById('user_cover_page');
      if (coverEl) pageNodes.push({ el: coverEl, type: 'cover', fullBleed: true });

      var introEl = document.getElementById('user_intro_page');
      if (introEl) pageNodes.push({ el: introEl, type: 'intro', fullBleed: false });

      var aptEls = document.querySelectorAll('#user_report_area .report_apt');
      for (var i = 0; i < aptEls.length; i++) {
        pageNodes.push({ el: aptEls[i], type: 'apt', fullBleed: false });
      }

      var eodEl = document.getElementById('user_end_of_document');
      if (eodEl) pageNodes.push({ el: eodEl, type: 'eod', fullBleed: true });

      var pageW = 210;
      var pageH = 297;

      if (typeof onPageProgress === 'function') {
        onPageProgress(5);
      }

      for (var idx = 0; idx < pageNodes.length; idx++) {
        var item = pageNodes[idx];
        var targetEl = item.el;
        if (!targetEl) continue;

        if (idx > 0) {
          pdf.addPage('a4', 'portrait');
        }

        var marginX = item.fullBleed ? 0 : 10;
        var marginY = 14;
        var maxW = pageW - marginX * 2; // 190mm (일반/단지 페이지) 또는 210mm (표지/맺음말)
        var maxH = pageH - marginY * 2; // 269mm (전 페이지 머리글/바닥글 공간 확보)

        var restoreFn = null;
        var prevEodBorder = '';
        var prevEodMinH = '';
        var prevEodH = '';
        var prevCoverBorder = '';
        var prevCoverMinH = '';
        var prevCoverH = '';
        var qrLinkMeta = null;

        if (item.type === 'cover') {
          prevCoverBorder = targetEl.style.borderBottom;
          prevCoverMinH = targetEl.style.minHeight;
          prevCoverH = targetEl.style.height;
          targetEl.style.borderBottom = 'none';
          targetEl.style.minHeight = '1020px';
          targetEl.style.height = '1020px';
        } else if (item.type === 'apt') {
          // 가로 폭 730px 기준 A4 1페이지 최대 허용 픽셀 높이 (~1064px)
          var maxDomH = Math.floor(730 * (maxH / maxW));
          restoreFn = fitAptBoxHeightKeepingWidth(targetEl, maxDomH);

          // QR 코드 클릭 링크 좌표 사전 측정 (fit 적용 상태 기준)
          var qrAnchor = targetEl.querySelector('a.complex_QR_link, .report_info a[href]');
          if (qrAnchor && qrAnchor.href) {
            var tRect = targetEl.getBoundingClientRect();
            var qRect = qrAnchor.getBoundingClientRect();
            if (tRect.width > 0 && tRect.height > 0 && qRect.width > 0 && qRect.height > 0) {
              qrLinkMeta = {
                url: qrAnchor.href,
                rx: (qRect.left - tRect.left) / tRect.width,
                ry: (qRect.top - tRect.top) / tRect.height,
                rw: qRect.width / tRect.width,
                rh: qRect.height / tRect.height,
              };
            }
          }
        } else if (item.type === 'eod') {
          // 마지막 페이지(Disclaimer 상단 고정 + 감사합니다 중앙 + 서명 하단)
          prevEodBorder = targetEl.style.borderTop;
          prevEodMinH = targetEl.style.minHeight;
          prevEodH = targetEl.style.height;
          targetEl.style.borderTop = 'none';
          targetEl.style.minHeight = '1020px';
          targetEl.style.height = '1020px';
        }

        var captureScale = isNativeWebView ? 2.4 : (item.type === 'apt' ? 4 : 3);
        var canvas = await html2canvas(targetEl, {
          scale: captureScale,
          useCORS: true,
          allowTaint: false,
          backgroundColor: '#ffffff',
          logging: false,
          windowWidth: 1200,
          onclone: function (clonedDoc) {
            var clonedArea = clonedDoc.getElementById('user_report_area');
            if (clonedArea) {
              clonedArea.classList.add('rr-pdf-desktop-mode');
              clonedArea.style.width = '794px';
              clonedArea.style.minWidth = '794px';
              clonedArea.style.maxWidth = '794px';
            }
            var clonedModal = clonedDoc.getElementById('reportViewerModal');
            if (clonedModal) {
              clonedModal.style.position = 'static';
              clonedModal.style.overflow = 'visible';
              clonedModal.style.height = 'auto';
            }
            var clonedBody = clonedDoc.getElementById('reportViewerBody');
            if (clonedBody) {
              clonedBody.scrollTop = 0;
              clonedBody.style.overflow = 'visible';
              clonedBody.style.maxHeight = 'none';
              clonedBody.style.height = 'auto';
            }
          },
        });

        if (restoreFn) {
          restoreFn();
        }
        if (item.type === 'cover') {
          targetEl.style.borderBottom = prevCoverBorder;
          targetEl.style.minHeight = prevCoverMinH;
          targetEl.style.height = prevCoverH;
        }
        if (item.type === 'eod') {
          targetEl.style.borderTop = prevEodBorder;
          targetEl.style.minHeight = prevEodMinH;
          targetEl.style.height = prevEodH;
        }

        var usePng = !isNativeWebView && item.type === 'apt';
        var imgData = usePng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', isNativeWebView ? 0.92 : 0.98);
        var imgFmt = usePng ? 'PNG' : 'JPEG';

        // [핵심] 모든 아파트 단지 페이지(type === 'apt')는 가로 크기(renderW)를 maxW(190mm)로 100% 동일하게 고정!
        var renderW = maxW;
        var renderH = (canvas.height * renderW) / canvas.width;

        if (item.type === 'apt') {
          // fitAptBoxHeightKeepingWidth를 통해 이미 renderH <= maxH 이므로 가로 폭(190mm)을 절대 줄이지 않음
          if (renderH > maxH) {
            renderH = maxH;
          }
        } else if (renderH > maxH) {
          renderH = maxH;
          renderW = (canvas.width * renderH) / canvas.height;
        }

        var offsetX = item.type === 'apt' ? marginX : marginX + (maxW - renderW) / 2;
        var offsetY = marginY;

        pdf.addImage(imgData, imgFmt, offsetX, offsetY, renderW, renderH, undefined, 'FAST');

        // PDF 내 QR 코드 영역에 실제 클릭 가능한 URI 링크 주석 삽입
        if (qrLinkMeta && typeof pdf.link === 'function') {
          var linkX = offsetX + qrLinkMeta.rx * renderW;
          var linkY = offsetY + qrLinkMeta.ry * renderH;
          var linkW = qrLinkMeta.rw * renderW;
          var linkH = qrLinkMeta.rh * renderH;
          pdf.link(linkX, linkY, linkW, linkH, { url: qrLinkMeta.url });
        }

        // 머리글 / 바닥글 (첫 페이지·마지막 페이지 포함 전 페이지 적용) + 워터마크 (본문 페이지)
        try {
          // 1) 상단 머리글
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(7.5);
          pdf.setTextColor(100, 116, 139);
          pdf.text('REALRANKUS REAL REPORT', 10, 8.2);
          pdf.setFont('helvetica', 'normal');
          pdf.setTextColor(148, 163, 184);
          pdf.text('www.realrankus.com', 200, 8.2, { align: 'right' });
          pdf.setDrawColor(203, 213, 225);
          pdf.setLineWidth(0.2);
          pdf.line(10, 10.2, 200, 10.2);

          // 2) 하단 바닥글
          pdf.setDrawColor(226, 232, 240);
          pdf.setLineWidth(0.2);
          pdf.line(10, 286.5, 200, 286.5);
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7);
          pdf.setTextColor(148, 163, 184);
          pdf.text('© REALRANKUS / Quantitative Real Estate Analysis Report', 10, 291.2);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(7.5);
          pdf.setTextColor(71, 85, 105);
          pdf.text((idx + 1) + ' / ' + pageNodes.length, 200, 291.2, { align: 'right' });

          // 3) 중앙 대각선 워터마크 (본문 페이지)
          if (!item.fullBleed && typeof pdf.saveGraphicsState === 'function' && typeof pdf.GState === 'function') {
            pdf.saveGraphicsState();
            pdf.setGState(new pdf.GState({ opacity: 0.055 }));
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(54);
            pdf.setTextColor(15, 23, 42);
            pdf.text('REALRANKUS', 105, 165, { align: 'center', angle: 32 });
            pdf.restoreGraphicsState();
          }
        } catch (wmErr) {}

        if (typeof onPageProgress === 'function' && pageNodes.length > 0) {
          var pct = Math.min(99, Math.round(((idx + 1) / pageNodes.length) * 100));
          onPageProgress(pct);
        }
      }

      if (typeof onPageProgress === 'function') {
        onPageProgress(100);
      }

      return pdf;
    } finally {
      if (reportAreaEl) {
        reportAreaEl.classList.remove('rr-pdf-desktop-mode');
      }
      setAllUserChartsDpr(nativeDpr);
      if (viewerBody) viewerBody.scrollTop = prevScrollTop;
    }
  }

  /**
   * 백그라운드에서 PDF Blob을 생성하여 Firebase Storage에 자동 업로드 (단지별 1페이지)
   */
  async function uploadReportPDFToStorage(reportData) {
    if (!reportData || reportData._storageUploaded) return;
    if (typeof firebase === 'undefined' || typeof firebase.storage !== 'function') return;

    var element = document.getElementById('user_report_area');
    if (!element) return;

    reportData._storageUploaded = true;

    try {
      var uid =
        firebase.auth && firebase.auth().currentUser
          ? firebase.auth().currentUser.uid
          : (reportData.orderData && reportData.orderData.uid) || 'guest';
      var cleanOrderId = String(reportData.orderId || reportData.dbKey || 'REP_' + Date.now()).replace(
        /[^a-zA-Z0-9_-]/g,
        '_'
      );

      var pdfBlob = null;
      var pdfDoc = await buildReportPdfPerPage();
      if (pdfDoc) {
        pdfBlob = pdfDoc.output('blob');
      } else if (typeof html2pdf !== 'undefined') {
        var opt = {
          margin: 0,
          image: { type: 'jpeg', quality: 0.95 },
          html2canvas: { scale: 2, useCORS: true, allowTaint: false, logging: false, scrollY: 0 },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: {
            mode: ['css', 'legacy'],
            after: ['#user_cover_page', '#user_intro_page', '.report_apt'],
            before: ['#user_end_of_document'],
            avoid: ['.report_apt'],
          },
        };
        pdfBlob = await html2pdf().set(opt).from(element).outputPdf('blob');
      }

      if (!pdfBlob) return;

      var storagePath = `user_reports/${uid}/${cleanOrderId}.pdf`;
      var storageRef = firebase.storage().ref().child(storagePath);

      var uploadSnap = await storageRef.put(pdfBlob, {
        contentType: 'application/pdf',
        customMetadata: {
          customerName: reportData.customerName || '고객',
          orderId: cleanOrderId,
        },
      });

      var downloadUrl = await uploadSnap.ref.getDownloadURL();
      reportData.pdfUrl = downloadUrl;
      console.log('[Step 4] Firebase Storage 단지별 1페이지 PDF 업로드 성공:', downloadUrl);

      // URL 업데이트 저장
      saveReportToArchive(reportData);
    } catch (storageErr) {
      console.info('[Step 4] Storage PDF 클라우드 업로드 참고 (DB 아카이브는 정상 완료됨):', storageErr.message || storageErr);
    }
  }

  /**
   * [1클릭 PDF 파일 다운로드] 단지별로 정확히 1페이지씩 구성된 로컬 PDF 파일 다운로드
   */
  window.downloadUserReportPDF = async function () {
    var element = document.getElementById('user_report_area');
    if (!element) {
      alert('출력할 리포트 영역을 찾을 수 없습니다.');
      return;
    }

    var reportData = window.lastGeneratedReportData || {};
    var customerName = reportData.customerName || '고객';
    var now = new Date();
    var tsStr =
      now.getFullYear().toString() +
      String(now.getMonth() + 1).padStart(2, '0') +
      String(now.getDate()).padStart(2, '0') +
      '_' +
      String(now.getHours()).padStart(2, '0') +
      String(now.getMinutes()).padStart(2, '0') +
      String(now.getSeconds()).padStart(2, '0');
    var fileName = `${customerName}님을_위한_리얼랭커스_추천보고서_${tsStr}.pdf`;

    var $btn = $('#btnDownloadReportPdf');
    var origHtml = $btn.html();
    var updatePdfBtnProgress = function (pct) {
      var p = Math.max(0, Math.min(100, Number(pct) || 0));
      $btn
        .prop('disabled', true)
        .html('<span class="rr-btn-spinner" aria-hidden="true"></span><span>PDF 생성중...' + p + '%</span>');
    };
    updatePdfBtnProgress(0);

    try {
      var pdfDoc = await buildReportPdfPerPage(updatePdfBtnProgress);
      if (pdfDoc) {
        var savedViaBridge = false;
        try {
          var pdfDataUri = pdfDoc.output('datauristring');
          if (window.Android && typeof window.Android.downloadPdf === 'function') {
            window.Android.downloadPdf(pdfDataUri, fileName);
            savedViaBridge = true;
          } else if (
            window.parent &&
            window.parent !== window &&
            window.parent.Android &&
            typeof window.parent.Android.downloadPdf === 'function'
          ) {
            window.parent.Android.downloadPdf(pdfDataUri, fileName);
            savedViaBridge = true;
          } else if (
            window.webkit &&
            window.webkit.messageHandlers &&
            window.webkit.messageHandlers.Android &&
            typeof window.webkit.messageHandlers.Android.postMessage === 'function'
          ) {
            window.webkit.messageHandlers.Android.postMessage({
              action: 'downloadPdf',
              base64Data: pdfDataUri,
              filename: fileName,
            });
            savedViaBridge = true;
          }
        } catch (bridgeErr) {
          console.warn('리얼리포트 네이티브 PDF 브릿지 호출 오류:', bridgeErr);
        }

        if (!savedViaBridge) {
          pdfDoc.save(fileName);
        }
        $btn.prop('disabled', false).html(origHtml);
        if (typeof toastMessage === 'function') {
          toastMessage('단지별 1페이지 PDF 파일 다운로드가 완료되었습니다.', 3000);
        }
        return;
      }

      if (typeof html2pdf !== 'undefined') {
        var options = {
          margin: 0,
          filename: fileName,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2, useCORS: true, allowTaint: false, logging: false, scrollY: 0 },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak: {
            mode: ['css', 'legacy'],
            after: ['#user_cover_page', '#user_intro_page', '.report_apt'],
            before: ['#user_end_of_document'],
            avoid: ['.report_apt'],
          },
        };
        await html2pdf().set(options).from(element).save();
        $btn.prop('disabled', false).html(origHtml);
        if (typeof toastMessage === 'function') {
          toastMessage('PDF 파일 다운로드가 완료되었습니다.', 3000);
        }
        return;
      }

      $btn.prop('disabled', false).html(origHtml);
      window.openPrintReportWindow();
    } catch (err) {
      console.error('PDF 다운로드 오류:', err);
      $btn.prop('disabled', false).html(origHtml);
      window.openPrintReportWindow();
    }
  };

  /**
   * [고화질 A4 인쇄 / 벡터 PDF 저장] 지도 타일과 벡터 폰트가 100% 보존되며 단지별 1페이지로 구성된 인쇄창 호출
   */
  window.openPrintReportWindow = function () {
    var reportData = window.lastGeneratedReportData;
    if (!reportData) {
      alert('출력할 리포트 데이터가 없습니다.');
      return;
    }

    var customerName = reportData.customerName || '고객';
    var todayStr = (reportData.todayStr || new Date().toISOString().slice(0, 10)).replace(/-/g, '');
    var docTitle = `${customerName}님을_위한_리얼랭커스_추천보고서_${todayStr}`;

    var reportHtmlContent = document.getElementById('user_report_area').innerHTML;

    // 현재 Chart.js 캔버스들을 이미지 데이터 URL로 추출하여 인쇄창에 그대로 주입
    var canvasDataMap = {};
    var top10 = reportData.top10 || [];
    var prevNativeDpr = window.devicePixelRatio || 1;
    var printAreaNode = document.getElementById('user_report_area');
    if (printAreaNode) printAreaNode.classList.add('rr-pdf-desktop-mode');
    for (var i = 0; i < top10.length; i++) {
      var cidKey = 'user_complex_score_' + i;
      var chInst = userReportCharts[cidKey];
      if (chInst && chInst.options) {
        try {
          chInst.options.devicePixelRatio = 4;
          chInst.resize();
          chInst.update('none');
        } catch (e) {}
      }
      var cEl = document.getElementById(cidKey);
      if (cEl && cEl.toDataURL) {
        try {
          canvasDataMap[cidKey] = cEl.toDataURL('image/png', 1.0);
        } catch (e) {}
      }
      if (chInst && chInst.options) {
        try {
          chInst.options.devicePixelRatio = prevNativeDpr;
          chInst.resize();
          chInst.update('none');
        } catch (e) {}
      }
    }
    if (printAreaNode) printAreaNode.classList.remove('rr-pdf-desktop-mode');

    var printWin = window.open('', '_blank', 'width=900,height=1000');
    if (!printWin) {
      alert('팝업 차단이 설정되어 있습니다. 브라우저의 팝업 차단을 해제해 주세요.');
      return;
    }

    var printDoc = `
      <!DOCTYPE html>
      <html lang="ko">
      <head>
        <meta charset="utf-8" />
        <title>${docTitle}</title>
        <link rel="stylesheet" as="style" crossorigin href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;600;700;900&display=swap" rel="stylesheet">
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" />
        <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.1.3/dist/css/bootstrap.min.css" rel="stylesheet" />
        <script type="text/javascript" src="https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=kgh4ynr4a1"></script>
        <style>
          body {
            margin: 0;
            padding: 0;
            background: #fff;
            font-family: "Pretendard Variable", "Pretendard", "Noto Sans KR", -apple-system, BlinkMacSystemFont, "Malgun Gothic", sans-serif;
            color: #111;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #user_report_area {
            width: 194mm;
            margin: 0 auto;
            background: #fff;
          }
          hr { border: none; border-top: 1px solid #e2e8f0; margin: 16px 0; }
          .reportFocus { font-weight: 700; color: #312e81; }
          #user_cover_page {
            width: 100%;
            height: 252mm;
            display: grid;
            grid-template-rows: 1fr 2.2fr 1fr;
            padding: 32px 35px;
            box-sizing: border-box;
            page-break-after: always;
            break-after: page;
          }
          #user_cover_page_top { font-size: 2.4em; font-weight: 900; padding-left: 10px; padding-top: 40px; line-height: 1.38; }
          #user_cover_page_middle { display: grid; align-content: center; justify-content: center; }
          #user_cover_page_CI {
            width: 145px; height: 145px; border-radius: 15px;
            background: linear-gradient(50deg, rgba(212,20,90,1) 3%, rgba(237,28,36,1) 70%, rgba(237,28,36,1) 100%);
            display: flex; align-items: center; justify-content: center;
            overflow: hidden; box-sizing: border-box;
          }
          #user_cover_page_img {
            display: block; width: 88%; height: 88%; object-fit: contain;
            transform: translateX(2.6%);
          }
          #user_cover_page_bottom { display: grid; align-items: end; text-align: center; margin-bottom: 40px; }
          #user_print_area { padding: 10px 0; font-size: 13.8px; line-height: 1.58; width: 100%; box-sizing: border-box; }
          #user_intro_page {
            width: 100%;
            box-sizing: border-box;
            padding: 10px 15px;
            page-break-after: always;
            break-after: page;
            page-break-inside: avoid;
            break-inside: avoid;
          }
          #user_consulting_note_wrapper {
            margin: 16px 0; padding: 18px; background: #f8fafc;
            border: 1px solid #e2e8f0; border-radius: 6px;
          }
          #user_consulting_note_title { font-size: 1.2em; font-weight: 700; font-style: italic; margin-bottom: 10px; color: #162235; }
          #user_consulting_note { font-size: 0.94em; line-height: 1.6em; color: #334155; }
          .report_apt {
            width: 100%;
            box-sizing: border-box;
            margin-bottom: 0; border-radius: 8px; border: 1px solid #cbd5e1;
            padding: 14px 18px; background: #fff;
            page-break-before: always; break-before: page;
            page-break-after: always; break-after: page;
            page-break-inside: avoid; break-inside: avoid;
          }
          .report_apt_name { font-weight: 800; font-size: 1.18em; color: #0f172a; margin-bottom: 6px; }
          .aptYear { font-size: 0.82em; color: #64748b; font-weight: 500; }
          .report_apt_info {
            display: grid; grid-template-columns: 28px 1fr; row-gap: 4px;
            margin: 5px 0; padding-bottom: 6px; border-bottom: 1px solid #ddd; align-items: center; font-size: 0.88em;
          }
          .report_py_info {
            display: grid; grid-template-columns: 1fr; row-gap: 3px;
            margin: 5px 0; padding-bottom: 6px; border-bottom: 1px solid #ddd; font-size: 0.86em;
          }
          .report_py_info.py_multi_col {
            grid-template-columns: 1fr 1fr;
            column-gap: 12px;
            row-gap: 2px;
            font-size: 0.81em;
          }
          .complex_value { display: grid; grid-template-columns: 280px 1fr; column-gap: 14px; margin: 8px 0; align-items: center; }
          .complex_map { width: 280px; height: 240px; border-radius: 6px; overflow: hidden; border: 1px solid #ddd; }
          .complex_score { display: grid; row-gap: 6px; }
          .complex_score .graph { height: 145px; width: 100%; }
          .report_info { display: grid; grid-template-columns: 95px 1fr; column-gap: 10px; border-top: 1px solid #ddd; padding-top: 6px; align-items: center; }
          .complex_QR { text-align: center; font-size: 0.7em; display: flex; flex-direction: column; align-items: center; line-height: 1; }
          .complex_QR_link { text-decoration: none !important; color: #334155 !important; display: inline-flex; flex-direction: column; align-items: center; }
          .complex_QR_date { display: block; margin-top: 2px; font-size: 10.5px; font-weight: 600; line-height: 1.1; color: #334155 !important; text-decoration: none !important; }
          .complex_QR_notice { font-size: 0.72em; color: #666; line-height: 1.38; }
          .complex_QR_notice ul { padding-left: 16px; margin-bottom: 0; }
          .complex_comment { font-size: 0.88em; color: #333; margin-top: 6px; }
          .complex_headline {
            font-size: 1.08em; font-weight: 700; margin-top: 8px; font-style: italic;
            margin-bottom: 6px; text-align: center; border-top: 1px solid #ddd; padding-top: 8px; color: #162235;
          }
          .complex_strength, .complex_weakness { font-size: 0.95em; font-weight: 700; margin-top: 8px; margin-bottom: 4px; color: #1e293b; }
          .complex_content { line-height: 1.54em; margin-bottom: 6px; font-size: 0.92em; }
          #user_end_of_document {
            width: 100%; height: 252mm; display: grid; grid-template-rows: auto 1fr auto;
            padding: 20px 30px; box-sizing: border-box; page-break-before: always; break-before: page;
          }
          #user_eod_top { font-size: 0.84em; color: #475569; line-height: 1.68; text-align: left; align-self: start; }
          #user_eod_middle { font-size: 2.4em; font-weight: 900; text-align: center; display: grid; align-content: center; justify-content: center; }
          #user_eod_bottom { display: grid; align-items: end; text-align: center; margin-bottom: 16px; }
          .rr-print-watermark { display: none; }
          @page {
            size: A4 portrait;
            margin: 20mm 10mm 20mm 10mm;
            @top-left {
              content: "REALRANKUS REAL REPORT";
              font-family: "Pretendard Variable", "Pretendard", "Noto Sans KR", -apple-system, BlinkMacSystemFont, sans-serif;
              font-size: 8pt;
              font-weight: 700;
              color: #64748b;
              letter-spacing: 0.04em;
              vertical-align: top;
              padding-top: 6mm;
              padding-bottom: 3pt;
              margin-bottom: 6mm;
              border-bottom: 0.5pt solid #cbd5e1;
            }
            @top-right {
              content: "www.realrankus.com";
              font-family: "Pretendard Variable", "Pretendard", "Noto Sans KR", -apple-system, BlinkMacSystemFont, sans-serif;
              font-size: 8pt;
              font-weight: 600;
              color: #94a3b8;
              vertical-align: top;
              padding-top: 6mm;
              padding-bottom: 3pt;
              margin-bottom: 6mm;
              border-bottom: 0.5pt solid #cbd5e1;
            }
            @bottom-left {
              content: "© REALRANKUS / 본 리포트는 참고용 정량 분석 자료입니다.";
              font-family: "Pretendard Variable", "Pretendard", "Noto Sans KR", -apple-system, BlinkMacSystemFont, sans-serif;
              font-size: 7.5pt;
              color: #94a3b8;
              vertical-align: bottom;
              padding-top: 3pt;
              padding-bottom: 6mm;
              margin-top: 6mm;
              border-top: 0.5pt solid #e2e8f0;
            }
            @bottom-right {
              content: counter(page) " / " counter(pages);
              font-family: "Pretendard Variable", "Pretendard", "Noto Sans KR", -apple-system, BlinkMacSystemFont, sans-serif;
              font-size: 8pt;
              font-weight: 700;
              color: #475569;
              vertical-align: bottom;
              padding-top: 3pt;
              padding-bottom: 6mm;
              margin-top: 6mm;
              border-top: 0.5pt solid #e2e8f0;
            }
          }
          @media print {
            #printActionHeader { display: none !important; }
            .rr-print-watermark {
              display: flex !important;
              position: fixed !important;
              inset: 0 !important;
              align-items: center !important;
              justify-content: center !important;
              pointer-events: none !important;
              z-index: 9999 !important;
            }
            .rr-print-watermark span {
              font-size: 62px !important;
              font-weight: 900 !important;
              letter-spacing: 0.2em !important;
              color: rgba(15, 23, 42, 0.055) !important;
              transform: rotate(-32deg) !important;
              white-space: nowrap !important;
              user-select: none !important;
            }
          }
        </style>
      </head>
      <body>
        <div class="rr-print-watermark" aria-hidden="true"><span>REALRANKUS</span></div>
        <div id="printActionHeader" style="position: sticky; top: 0; z-index: 999; background: #162235; color: #fff; padding: 12px 24px; display: flex; justify-content: space-between; align-items: center;">
          <div><strong>🖨️ 인쇄 / PDF로 저장</strong> (인쇄 대상에서 <strong>'PDF로 저장'</strong>을 선택하시면 초고화질 원본 PDF로 저장됩니다)</div>
          <button onclick="window.print()" style="background: #E43B46; color: #fff; border: none; padding: 8px 20px; border-radius: 6px; font-weight: 700; cursor: pointer;">지금 인쇄 / PDF 저장</button>
        </div>
        <div id="user_report_area">${reportHtmlContent}</div>
        <script>
          var canvasImages = ${JSON.stringify(canvasDataMap)};
          var top10Data = ${JSON.stringify(
            top10.map(function (c) {
              return { Y: c.Y, X: c.X, score: c['가치 총점'], grade: c.grade };
            })
          )};

          window.onload = function() {
            // 1. 캔버스 차트 이미지 복원
            for (var cid in canvasImages) {
              var cEl = document.getElementById(cid);
              if (cEl && cEl.parentNode) {
                var img = document.createElement('img');
                img.src = canvasImages[cid];
                img.style.width = '100%';
                img.style.height = '150px';
                img.style.objectFit = 'contain';
                cEl.parentNode.replaceChild(img, cEl);
              }
            }

            // 2. 네이버 미니맵 렌더링
            for (var i = 0; i < top10Data.length; i++) {
              var d = top10Data[i];
              var mapEl = document.getElementById('user_complex_map_' + i);
              if (mapEl && typeof naver !== 'undefined' && naver.maps) {
                mapEl.innerHTML = '';
                var m = new naver.maps.Map(mapEl, {
                  center: new naver.maps.LatLng(Number(d.Y), Number(d.X)),
                  size: new naver.maps.Size(280, 250),
                  zoom: 16,
                  zoomControl: false,
                  draggable: false,
                  tileTransition: false
                });
                var svgPin = '<div style="background:#CC0000;color:#fff;font-weight:700;font-size:11px;padding:4px 7px;border-radius:6px;border:1.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);">' + (d.grade || 'S') + '</div>';
                new naver.maps.Marker({
                  position: new naver.maps.LatLng(Number(d.Y), Number(d.X)),
                  icon: { content: svgPin, anchor: new naver.maps.Point(16, 16) },
                  map: m
                });
              }
            }

            setTimeout(function() {
              window.print();
            }, 900);
          };
        <\/script>
      </body>
      </html>
    `;

    printWin.document.open();
    printWin.document.write(printDoc);
    printWin.document.close();
  };

  /**
   * 브라우저 콘솔에서 즉시 테스트할 수 있는 헬퍼 함수
   */
  window.testRunReportGenerator = function (customDbKey) {
    var key = customDbKey || 'RR_TEST_' + Date.now();
    var mockData = {
      orderId: key,
      dbKey: key,
      name_val: '테스트고객',
      email_full: 'test@realrankus.com',
      age_val: 2,
      age_txt: '30대',
      family_val: 3,
      family_txt: '3인',
      children_val: 1,
      children_txt: '1명',
      children_type_val: 1,
      children_type_txt: '영유아/미취학',
      income_val: 3,
      income_txt: '7천만~1억원',
      budget_cash: 800000000,
      budget_loan: 400000000,
      trans_method: 'public',
      fav_point_x: 127.0473774,
      fav_point_y: 37.51733193,
      fav_point_address: '서울 강남구 역삼동',
      wanted_region: [['Seoul', '1168000000_Seoul_Gangnam']],
      wanted_region_str: ['서울시 강남구'],
      priority_living: 100,
      priority_trans: 100,
      priority_infra: 100,
      priority_edu: 100,
      paid: true,
      progress: 'Paid',
    };

    window.lastReportOrderData = mockData;
    console.log('[Step 3 Test] 모의 주문 데이터로 백그라운드 리포트 생성 엔진을 가동합니다:', mockData);

    window.startBackgroundReportGenerator(
      key,
      function (p, s, d) {
        console.log(`[진행 ${p}%] ${s} - ${d}`);
      },
      function (res) {
        console.log('[테스트 완료! 생성된 리포트 데이터]:', res);
      },
      function (err) {
        console.error('[테스트 에러]:', err);
        alert('리포트 생성 중 오류 발생: ' + err.message);
      }
    );
  };

  // ===========================================================================
  // [Step 5] 내 리포트 보관함 (My Report Archive) 연동 및 관리 함수
  // ===========================================================================

  window._archivedReportsMap = window._archivedReportsMap || {};

  function hideModalSafe(modalId) {
    var el = document.getElementById(modalId);
    if (!el) return;
    try {
      if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
        var inst = bootstrap.Modal.getInstance(el) || bootstrap.Modal.getOrCreateInstance(el);
        if (inst) {
          inst.hide();
          return;
        }
      }
    } catch (e) {}
    try {
      $('#' + modalId).modal('hide');
    } catch (e2) {}
  }

  var myReportsOverlayBound = false;

  window.closeMyReportsModalSafe = function (fromPopState) {
    var modalEl = document.getElementById('myReportsModal');
    if (!modalEl) return;
    var wasOpen = modalEl.classList.contains('is-open');
    modalEl.classList.remove('is-open');
    modalEl.setAttribute('aria-hidden', 'true');

    if (wasOpen && !fromPopState && history.state && history.state.myReportsOverlay) {
      if (typeof ignoreOffcanvasPopstateCount !== 'undefined') {
        ignoreOffcanvasPopstateCount++;
      }
      try {
        history.back();
      } catch (e) {}
    }
  };

  function normalizeArchivedReport(rep) {
    if (!rep || typeof rep !== 'object') return null;
    var data = rep.reportArchive && typeof rep.reportArchive === 'object' ? rep.reportArchive : rep;
    if (data.top10 && !Array.isArray(data.top10) && typeof data.top10 === 'object') {
      data = Object.assign({}, data, { top10: Object.values(data.top10) });
    }
    return data;
  }

  function hasValidTop10(rep) {
    var norm = normalizeArchivedReport(rep);
    if (!norm) return false;
    if (norm.reportType === 'buy_sell_strategy' && norm.rawMarkdown) return true;
    return !!(Array.isArray(norm.top10) && norm.top10.length > 0);
  }

  /**
   * 보관함에서 저장된 모든 리포트 목록 로드 (LocalStorage 및 Firebase RTDB 병합)
   */
  window.loadMyReportsList = async function (forceRefresh) {
    var $container = $('#myReportsListContainer');
    if ($container.length === 0) return;

    var hasExistingContent = $container.children('.my-report-card, .my-report-empty').length > 0;
    var $refreshBtn = $('#myReportsModal .my-report-refresh-btn');

    if (hasExistingContent) {
      if ($refreshBtn.length) {
        $refreshBtn.prop('disabled', true).text('새로고침 중...');
      }
    } else {
      $container.html(`
        <div class="text-center py-5">
          <div class="spinner-border text-danger" role="status"></div>
          <div class="mt-2 text-muted" style="font-size: 13px;">내 리포트 보관함을 불러오는 중입니다...</div>
        </div>
      `);
    }

    try {
      var reportsMap = {};

      // 1. LocalStorage에서 로드
      try {
        var localRaw = localStorage.getItem('realrankus_my_reports');
        if (localRaw) {
          var localList = JSON.parse(localRaw);
          if (Array.isArray(localList)) {
            localList.forEach(function (item) {
              var k = item.dbKey || item.orderId;
              if (k) {
                var cleanK = String(k).replace(/^\/+/, '');
                reportsMap[cleanK] = Object.assign({}, item, { _archiveKey: cleanK });
              }
            });
          }
        }
      } catch (e) {
        console.warn('LocalStorage 리포트 목록 로드 오류:', e);
      }

      // 2. Firebase Auth 로그인 사용자일 경우 RTDB의 user_reports/{uid} 에서 추가 로드
      var uid = '';
      if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) {
        uid = firebase.auth().currentUser.uid;
      }

      if (uid) {
        var rtdbRefs = [];
        if (typeof requestReport_db !== 'undefined' && requestReport_db.database) {
          rtdbRefs.push(requestReport_db.database().ref('user_reports/' + uid));
        }
        if (typeof firebase !== 'undefined' && firebase.database) {
          rtdbRefs.push(firebase.database().ref('user_reports/' + uid));
        }

        for (var rIdx = 0; rIdx < rtdbRefs.length; rIdx++) {
          try {
            var snap = await rtdbRefs[rIdx].once('value');
            if (snap.exists() && snap.val()) {
              var dbReports = snap.val();
              Object.keys(dbReports).forEach(function (k) {
                var r = dbReports[k];
                if (r && typeof r === 'object') {
                  var cleanK = String(k).replace(/^\/+/, '');
                  reportsMap[cleanK] = Object.assign({}, reportsMap[cleanK] || {}, r, { _archiveKey: cleanK });
                }
              });
            }
          } catch (dbErr) {
            console.warn('RTDB 내 리포트 목록 동기화 오류:', dbErr);
          }
        }
      }

      window._archivedReportsMap = reportsMap;
      var reportList = Object.values(reportsMap);

      // 최신 생성순 정렬
      reportList.sort(function (a, b) {
        var timeA = new Date(a.generatedAt || a.todayStr || 0).getTime();
        var timeB = new Date(b.generatedAt || b.todayStr || 0).getTime();
        return timeB - timeA;
      });

      $('#myReportsCountBadge').text(reportList.length + '개');
      var $offReportCnt = $('#offcanvasMyReportsCount');
      if ($offReportCnt.length) {
        $offReportCnt.text(reportList.length + '개').toggleClass('is-has-items', reportList.length > 0);
      }

      if (reportList.length === 0) {
        $container.html(`
          <div class="my-report-empty">
            <div class="my-report-empty-title">보관된 리포트가 없습니다</div>
            <p class="my-report-empty-desc">소득과 가용 예산에 맞춘 1:1 맞춤형 부동산 리포트를 발행해 보세요.</p>
            <button type="button" class="my-report-btn-primary" onclick="closeMyReportsModalSafe(); openReportRequestModal();">새 리포트 발행하기</button>
          </div>
        `);
        return;
      }

      var html = '';
      for (var i = 0; i < reportList.length; i++) {
        var rep = reportList[i];
        var key = String(rep._archiveKey || rep.dbKey || rep.orderId || ('report_' + i)).replace(/'/g, "\\'");
        var dStr = rep.todayStr || (rep.generatedAt ? rep.generatedAt.slice(0, 10) : '최근');
        var isStrategy = rep.reportType === 'buy_sell_strategy';

        if (isStrategy) {
          var sTitle = (rep.complexName || '단지') + ' ' + (rep.actionLabel || '매수/매도') + ' 전략 리포트';
          var sTarget = [rep.sigungu || rep.address || '-', rep.areaLabel || ''].filter(Boolean).join(' / ');
          var sModeLabel = (rep.actionLabel || '매도') + ' 전략 분석';

          html += `
            <div class="my-report-card" id="my_report_card_${i}">
              <div class="my-report-card-top">
                <span class="my-report-date">${dStr} 발행</span>
                <button type="button" class="my-report-btn-delete" onclick="deleteArchivedReport('${key}')" aria-label="리포트 삭제" title="삭제">
                  <i class="fa-regular fa-trash-can" aria-hidden="true"></i>
                </button>
              </div>
              <div class="my-report-title">${sTitle}</div>
              <div class="my-report-summary">
                <div class="my-report-meta-row">
                  <span class="my-report-meta-label">대상 단지</span>
                  <span class="my-report-meta-val"><strong>${sTarget}</strong></span>
                </div>
                <div class="my-report-meta-row">
                  <span class="my-report-meta-label">전략 유형</span>
                  <span class="my-report-meta-val"><strong>${sModeLabel}</strong></span>
                </div>
              </div>
              <div class="my-report-actions">
                <button type="button" class="my-report-btn-primary" onclick="viewArchivedReport('${key}')">리포트 열람</button>
              </div>
            </div>
          `;
          continue;
        }

        var cName = rep.customerName || '고객';
        var order = rep.orderData || {};

        var cashNum = Number(order.budget_cash) || 0;
        var loanNum = Number(order.budget_loan) || 0;
        var totalStr = formatKoreanCurrency(cashNum + loanNum);
        var regList = order.wanted_region_str || ['서울'];
        var regSummary = Array.isArray(regList) ? regList.join(', ') : String(regList || '서울');

        var pdfDownloadBtn = '';
        if (rep.pdfUrl) {
          pdfDownloadBtn = `
            <a href="${rep.pdfUrl}" target="_blank" download class="my-report-btn-secondary">PDF 다운로드</a>
          `;
        }

        html += `
          <div class="my-report-card" id="my_report_card_${i}">
            <div class="my-report-card-top">
              <span class="my-report-date">${dStr} 발행</span>
              <button type="button" class="my-report-btn-delete" onclick="deleteArchivedReport('${key}')" aria-label="리포트 삭제" title="삭제">
                <i class="fa-regular fa-trash-can" aria-hidden="true"></i>
              </button>
            </div>
            <div class="my-report-title">${cName}님을 위한 맞춤형 추천 보고서</div>
            <div class="my-report-summary">
              <div class="my-report-meta-row">
                <span class="my-report-meta-label">가용 예산</span>
                <span class="my-report-meta-val"><strong>${totalStr}원</strong> <span class="my-report-meta-sub">(현금 ${formatKoreanCurrency(cashNum)}원 + 대출 ${formatKoreanCurrency(loanNum)}원)</span></span>
              </div>
              <div class="my-report-meta-row">
                <span class="my-report-meta-label">희망 지역</span>
                <span class="my-report-meta-val"><strong>${regSummary}</strong></span>
              </div>
            </div>
            <div class="my-report-actions">
              <button type="button" class="my-report-btn-primary" onclick="viewArchivedReport('${key}')">리포트 열람</button>
              ${pdfDownloadBtn}
            </div>
          </div>
        `;
      }

      $container.html(html);
    } finally {
      if ($refreshBtn.length) {
        $refreshBtn.prop('disabled', false).text('새로고침');
      }
    }
  };

  /**
   * 보관함 오버레이 오픈 함수 (Offcanvas 및 리포트 뷰어와 독립적으로 중첩 유지)
   */
  window.openMyReportsModal = function () {
    var modalEl = document.getElementById('myReportsModal');
    if (!modalEl) return;

    if (!myReportsOverlayBound) {
      myReportsOverlayBound = true;
      modalEl.addEventListener('click', function (ev) {
        if (ev.target === modalEl) {
          window.closeMyReportsModalSafe(false);
        }
      });
      document.addEventListener(
        'keydown',
        function (ev) {
          var viewerOpen = $('#reportViewerModal').hasClass('is-open');
          var deleteConfirmOpen = $('#myReportDeleteConfirmOverlay').hasClass('is-open');
          if (ev.key === 'Escape' && modalEl.classList.contains('is-open') && !viewerOpen && !deleteConfirmOpen && $('.modal.show').length === 0) {
            ev.stopPropagation();
            ev.preventDefault();
            window.closeMyReportsModalSafe(false);
          }
        },
        true
      );
    }

    var alreadyOpen = modalEl.classList.contains('is-open');
    modalEl.classList.add('is-open');
    modalEl.setAttribute('aria-hidden', 'false');

    if (!alreadyOpen && (!history.state || !history.state.myReportsOverlay)) {
      try {
        history.pushState({ myReportsOverlay: true }, '', '#myReportsModal');
      } catch (e) {}
    }

    window.loadMyReportsList();
  };

  /**
   * 보관된 특정 리포트 열람 (ID로 조회 후 모달 렌더링)
   */
  window.viewArchivedReport = async function (reportKey) {
    if (!reportKey) return;

    var cleanKey = String(reportKey).replace(/^\/+/, '');
    var targetReport = null;

    // 1. 메모리 캐시(loadMyReportsList 결과)에서 우선 검색
    if (window._archivedReportsMap) {
      targetReport = window._archivedReportsMap[reportKey] || window._archivedReportsMap[cleanKey] || null;
      if (!targetReport) {
        var cachedValues = Object.values(window._archivedReportsMap);
        for (var ci = 0; ci < cachedValues.length; ci++) {
          var item = cachedValues[ci];
          if (item && (String(item.dbKey || '').replace(/^\/+/, '') === cleanKey || String(item.orderId || '') === cleanKey)) {
            targetReport = item;
            break;
          }
        }
      }
    }

    // 2. LocalStorage 검색
    if (!hasValidTop10(targetReport)) {
      try {
        var localRaw = localStorage.getItem('realrankus_my_reports');
        if (localRaw) {
          var localList = JSON.parse(localRaw);
          if (Array.isArray(localList)) {
            var foundLocal = localList.find(function (r) {
              return String(r.dbKey || '').replace(/^\/+/, '') === cleanKey || String(r.orderId || '') === cleanKey;
            });
            if (foundLocal) targetReport = foundLocal;
          }
        }
      } catch (e) {}
    }

    // 3. 찾았으면 보관함을 유지한 채 리포트 뷰어 즉시 열기
    if (hasValidTop10(targetReport)) {
      var normalized = normalizeArchivedReport(targetReport);
      if (normalized && normalized.reportType === 'buy_sell_strategy' && typeof window.openArchivedAiDiagnosisReport === 'function') {
        window.openArchivedAiDiagnosisReport(normalized);
        return;
      }
      normalized._isArchivedView = true;
      window.openCompletedReportModal(normalized);
      return;
    }

    // 4. 없으면 RTDB(requestReport_db 우선, 기본 firebase.database 폴백)에서 단건 조회 후 열기
    if (typeof toastMessage === 'function') {
      toastMessage('클라우드에서 리포트 상세 데이터를 불러오는 중입니다...', 2500);
    }

    var uid = '';
    if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) {
      uid = firebase.auth().currentUser.uid;
    }

    var candidates = [];
    if (typeof requestReport_db !== 'undefined' && requestReport_db.database) {
      if (uid) candidates.push(requestReport_db.database().ref('user_reports/' + uid + '/' + cleanKey));
      candidates.push(requestReport_db.database().ref(cleanKey));
    }
    if (typeof firebase !== 'undefined' && firebase.database) {
      if (uid) candidates.push(firebase.database().ref('user_reports/' + uid + '/' + cleanKey));
      candidates.push(firebase.database().ref(cleanKey));
    }

    var fetchedData = null;
    for (var idx = 0; idx < candidates.length; idx++) {
      try {
        var snap = await candidates[idx].once('value');
        if (snap.exists() && snap.val()) {
          var norm = normalizeArchivedReport(snap.val());
          if (norm) {
            fetchedData = norm;
            if (hasValidTop10(norm)) break;
          }
        }
      } catch (err) {
        console.warn('리포트 단건 조회 시도 실패:', err);
      }
    }

    if (fetchedData) {
      if (fetchedData.reportType === 'buy_sell_strategy' && typeof window.openArchivedAiDiagnosisReport === 'function') {
        window.openArchivedAiDiagnosisReport(fetchedData);
        return;
      }
      fetchedData._isArchivedView = true;
      window.openCompletedReportModal(fetchedData);
    } else {
      alert('해당 리포트의 상세 데이터를 찾을 수 없습니다.');
    }
  };

  var pendingDeleteReportKey = null;

  function ensureDeleteConfirmModal() {
    var overlay = document.getElementById('myReportDeleteConfirmOverlay');
    if (overlay) return overlay;

    overlay = document.createElement('div');
    overlay.id = 'myReportDeleteConfirmOverlay';
    overlay.className = 'my-report-confirm-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = [
      '<div class="my-report-confirm-card">',
      '  <div class="my-report-confirm-title">리포트를 삭제할까요?</div>',
      '  <div class="my-report-confirm-desc" id="myReportDeleteConfirmDesc">삭제된 리포트는 내 보관함에서 제거되며 복구할 수 없습니다.</div>',
      '  <div class="my-report-confirm-actions">',
      '    <button type="button" class="my-report-confirm-btn my-report-confirm-btn--cancel" id="myReportDeleteCancelBtn">취소</button>',
      '    <button type="button" class="my-report-confirm-btn my-report-confirm-btn--danger" id="myReportDeleteOkBtn">삭제</button>',
      '  </div>',
      '</div>',
    ].join('');
    document.body.appendChild(overlay);

    var closeConfirm = function () {
      pendingDeleteReportKey = null;
      overlay.classList.remove('is-open');
      overlay.setAttribute('aria-hidden', 'true');
    };

    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) closeConfirm();
    });
    document.getElementById('myReportDeleteCancelBtn').addEventListener('click', closeConfirm);
    document.getElementById('myReportDeleteOkBtn').addEventListener('click', function () {
      var keyToDelete = pendingDeleteReportKey;
      closeConfirm();
      if (keyToDelete) {
        executeDeleteArchivedReport(keyToDelete);
      }
    });
    document.addEventListener(
      'keydown',
      function (ev) {
        if (ev.key === 'Escape' && overlay.classList.contains('is-open')) {
          ev.stopPropagation();
          ev.preventDefault();
          closeConfirm();
        }
      },
      true
    );

    return overlay;
  }

  function executeDeleteArchivedReport(reportKey) {
    if (!reportKey) return;
    var cleanKey = String(reportKey).replace(/^\/+/, '');

    if (window._archivedReportsMap) {
      delete window._archivedReportsMap[reportKey];
      delete window._archivedReportsMap[cleanKey];
    }

    // 1. LocalStorage 삭제
    try {
      var localRaw = localStorage.getItem('realrankus_my_reports');
      if (localRaw) {
        var localList = JSON.parse(localRaw);
        if (Array.isArray(localList)) {
          localList = localList.filter(function (r) {
            return String(r.dbKey || '').replace(/^\/+/, '') !== cleanKey && String(r.orderId || '') !== cleanKey;
          });
          localStorage.setItem('realrankus_my_reports', JSON.stringify(localList));
        }
      }
    } catch (e) {}

    // 2. RTDB 삭제 (requestReport_db + 기본 firebase.database 모두 반영)
    var uid = '';
    if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) {
      uid = firebase.auth().currentUser.uid;
    }
    if (uid) {
      if (typeof requestReport_db !== 'undefined' && requestReport_db.database) {
        try {
          requestReport_db.database().ref('user_reports/' + uid + '/' + cleanKey).remove();
        } catch (e1) {}
      }
      if (typeof firebase !== 'undefined' && firebase.database) {
        try {
          firebase.database().ref('user_reports/' + uid + '/' + cleanKey).remove();
        } catch (e2) {}
      }
    }

    if (typeof toastMessage === 'function') {
      toastMessage('리포트가 보관함에서 삭제되었습니다.', 2000);
    }
    window.loadMyReportsList(true);
  }

  /**
   * 보관된 특정 리포트 삭제 (커스텀 확인 팝업 표시)
   */
  window.deleteArchivedReport = function (reportKey) {
    if (!reportKey) return;
    pendingDeleteReportKey = reportKey;

    var overlay = ensureDeleteConfirmModal();
    var cleanKey = String(reportKey).replace(/^\/+/, '');
    var rep = window._archivedReportsMap && (window._archivedReportsMap[reportKey] || window._archivedReportsMap[cleanKey]);
    var descEl = document.getElementById('myReportDeleteConfirmDesc');
    if (descEl) {
      var cName = rep
        ? (rep.reportType === 'buy_sell_strategy'
            ? (rep.complexName || '선택한 단지') + ' ' + (rep.actionLabel || '매수/매도') + ' 전략 리포트'
            : (rep.customerName ? rep.customerName + '님의 리포트' : '선택한 리포트'))
        : '선택한 리포트';
      descEl.textContent = cName + '가 내 보관함에서 영구 삭제됩니다.';
    }
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
  };
})(window, jQuery);


