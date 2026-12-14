/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-14: 리얼플래너·레이더맵·fly맵·가격예측 공용 단축 URL + 동적 OG(30일 자동삭제) + 진행률 Pill 공유 확장 / 5대 서비스 공유 시 OS 앱 선택 공유창(navigator.share) 우선 실행 및 OG 미리보기 공유 모달 폴백 적용 / 리얼fly맵 공유 버튼 크기 통일 및 앵커 고정, 리얼플래너 OG 지도/마커 캡쳐·버튼 앵커·단축링크 앱 딥링크 수정 / 5대 서비스 전체 공유하기 버튼 로딩 문구를 '썸네일 생성 중입니다'로 통일 / 신규 5대 서비스 공유하기 이벤트 전체 RRAnalytics 및 Admin 대시보드 연동
 */
/**
 * ==========================================================================
 * realcrew_app.js
 * 리얼크루(RealCrew) 상태 관리, 자동/수동 코스 워크플로우, 리스트 편집(삭제/이동/중간추가),
 * 하단 요약 바 및 모바일 바텀시트 제어
 * ==========================================================================
 */
(function (global) {
  "use strict";

  var DWELL_MINUTES_PER_STOP = 15;
  var MAX_COURSE_STOPS = 30;
  var CAR_THRESHOLD_METERS = 600;
  var CAR_SPEED_M_PER_MIN = 417; // 도심 평균 약 25 km/h

  var state = {
    mode: null,             // null | "auto" | "manual"
    course: [],             // Complex[]
    segments: [],           // Segment[]
    routeVersion: 0,
    insertAfterIndex: null, // null | number (index after which to insert; course.length - 1 means append)
    isDrawingBox: false,
    activeStopCode: null,
    dwellEnabled: true,
    carOver600Enabled: false,
    dragSourceIndex: null,
    viewerMode: false
  };

  var toastTimer = null;

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toCircled(n) {
    if (global.RealCrewRoute && typeof global.RealCrewRoute.formatCircledNumber === "function") {
      return global.RealCrewRoute.formatCircledNumber(n);
    }
    return String(n);
  }

  function showToast(msg) {
    var el = $("rcToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("is-show");
    }, 2600);
  }

  var sheetCollapseTimer = null;

  function getMobileCollapsedHeight() {
    var handleEl = $("rcSheetHandle");
    var summaryBar = $("rcSummaryBar");
    var hHandle = handleEl ? (handleEl.getBoundingClientRect().height || 24) : 24;
    var hSummary = summaryBar ? (summaryBar.getBoundingClientRect().height || 74) : 74;
    return Math.round(hHandle + hSummary);
  }

  function setMobileSheetCollapsed(collapsed) {
    var sidebar = $("rcSidebar");
    if (!sidebar) return;
    if (sheetCollapseTimer) {
      clearTimeout(sheetCollapseTimer);
      sheetCollapseTimer = null;
    }

    if (window.innerWidth > 820) {
      sidebar.style.height = "";
      sidebar.classList.remove("is-collapsed", "is-dark-handle");
      return;
    }

    var currentH = Math.round(sidebar.getBoundingClientRect().height);
    var collapsedH = getMobileCollapsedHeight();
    var expandedH = Math.round(window.innerHeight * 0.54);

    if (collapsed) {
      sidebar.style.height = currentH + "px";
      void sidebar.offsetHeight; // 강제 리플로우로 시작 높이 확정
      sidebar.classList.add("is-dark-handle"); // 내려가는 동안 배경색이 부드럽게 크로스페이드
      sidebar.style.height = collapsedH + "px";
      sheetCollapseTimer = setTimeout(function () {
        sidebar.classList.add("is-collapsed");
        sidebar.style.height = "";
        sheetCollapseTimer = null;
      }, 280);
    } else {
      sidebar.style.height = currentH + "px";
      sidebar.classList.remove("is-collapsed", "is-dark-handle"); // 올라가는 동안 화이트로 부드럽게 전환
      void sidebar.offsetHeight; // 강제 리플로우로 시작 높이 확정
      sidebar.style.height = expandedH + "px";
    }
  }

  function isComplexInCourse(code) {
    for (var i = 0; i < state.course.length; i++) {
      if (state.course[i].code === code) return i;
    }
    return -1;
  }

  function getFocusedIndex() {
    if (!state.activeStopCode) return -1;
    return isComplexInCourse(state.activeStopCode);
  }

  function setFocusedStop(code, shouldPan) {
    state.activeStopCode = code || null;
    renderCourseList();
    global.RealCrewMap.renderRoute(state.segments, getFocusedIndex());
    if (shouldPan && code) {
      var cpx = global.RealCrewData.complexByCode[code];
      if (cpx) global.RealCrewMap.panToComplex(cpx);
    }
  }

  function getSegmentModeInfo(seg) {
    if (!seg) return { isCar: false, minutes: 0, distanceMeters: 0 };
    return {
      isCar: !!seg.isCar,
      minutes: seg.displayMinutes != null ? seg.displayMinutes : (seg.durationMinutes || 0),
      distanceMeters: seg.distanceMeters || 0
    };
  }

  function setRouteLoading(visible, message) {
    var loader = $("rcLoading");
    if (!loader) return;
    if (visible) {
      var textEl = loader.querySelector(".rc-loading-text");
      if (textEl) textEl.textContent = message || "실제 이동 경로를 탐색하는 중...";
      loader.style.display = "flex";
    } else {
      loader.style.display = "none";
    }
  }

  /* ------------------------------------------------------------------------
   * 경로 재계산 (즉시 추정 렌더 -> OSRM 보행로/차량도로 비동기 업그레이드 + 로딩 표시)
   * 2026-11-22: 새 계산/순서 변경 시 이전 미완료 OSRM 요청 즉시 abort + 연타 디바운스(180ms)
   * ------------------------------------------------------------------------ */
  var routeFetchDebounceTimer = null;

  function recalculateRoute() {
    state.routeVersion += 1;
    var myVersion = state.routeVersion;
    var routeOptions = { carOver600: state.carOver600Enabled };

    if (routeFetchDebounceTimer) {
      clearTimeout(routeFetchDebounceTimer);
      routeFetchDebounceTimer = null;
    }
    if (global.RealCrewRoute && typeof global.RealCrewRoute.cancelActiveRequests === "function") {
      global.RealCrewRoute.cancelActiveRequests();
    }

    // 1) 즉시 추정값(또는 캐시/역방향 캐시)으로 0ms 반영
    state.segments = global.RealCrewRoute.computeInstantSegments(state.course, routeOptions);
    global.RealCrewMap.updateCourse(state.course, state.segments, getFocusedIndex());
    renderCourseList();
    renderSummary();

    // 2) 실제 도보(foot) 또는 차량(driving) 경로(OSRM) 비동기 보강 + 로딩 진행률 표시
    if (state.course.length >= 2) {
      var totalSegs = state.course.length - 1;
      var uncachedCount = typeof global.RealCrewRoute.countUncachedSegments === "function"
        ? global.RealCrewRoute.countUncachedSegments(state.course, routeOptions)
        : totalSegs;

      if (uncachedCount === 0) {
        setRouteLoading(false);
      } else {
        setRouteLoading(true, "실제 이동 경로 탐색 중... (0 / " + totalSegs + " 구간)");
        var courseSnapshot = state.course.slice();
        routeFetchDebounceTimer = setTimeout(function () {
          routeFetchDebounceTimer = null;
          if (myVersion !== state.routeVersion) return;

          global.RealCrewRoute.fetchDetailedSegments(courseSnapshot, routeOptions, function (partialSegments, completed, total) {
            if (myVersion !== state.routeVersion) return;
            state.segments = partialSegments;
            global.RealCrewMap.renderRoute(state.segments, getFocusedIndex());
            renderCourseList();
            renderSummary();
            setRouteLoading(true, "실제 이동 경로 탐색 중... (" + completed + " / " + total + " 구간)");
          }).then(function (detailedSegments) {
            if (myVersion !== state.routeVersion) return;
            state.segments = detailedSegments;
            global.RealCrewMap.renderRoute(state.segments, getFocusedIndex());
            renderCourseList();
            renderSummary();
            setRouteLoading(false);
          }).catch(function () {
            if (myVersion === state.routeVersion) {
              setRouteLoading(false);
            }
          });
        }, 180);
      }
    } else {
      setRouteLoading(false);
    }

    // 3) 세대수 / 준공일(년차) 상세 정보 비동기 보강
    if (state.course.length > 0 && typeof global.RealCrewData.enrichCourseDetails === "function") {
      global.RealCrewData.enrichCourseDetails(state.course).then(function (updated) {
        if (updated && myVersion === state.routeVersion) {
          renderCourseList();
        }
      });
    }
  }

  function setResetButtonsVisible(visible) {
    var displayVal = visible ? "inline-flex" : "none";
    var desktopBtn = $("rcResetBtn");
    var mobileBtn = $("rcMobileResetBtn");
    if (desktopBtn) desktopBtn.style.display = displayVal;
    if (mobileBtn) mobileBtn.style.display = displayVal;
  }

  /* ------------------------------------------------------------------------
   * 모드 전환 및 상태 UI 갱신
   * ------------------------------------------------------------------------ */
  function enterMode(mode) {
    state.mode = mode;
    state.insertAfterIndex = null;

    $("rcModeHome").style.display = "none";
    $("rcWorkspace").style.display = "flex";
    setResetButtonsVisible(true);

    if (mode === "auto") {
      activateBoxDrawing();
    } else {
      deactivateBoxDrawing();
      global.RealCrewMap.clearSelectionBoxOverlay();
      if (state.course.length === 0) {
        showToast("우측 지도에서 시작 단지를 클릭해 주세요.");
        setMobileSheetCollapsed(true);
      }
    }

    updateModeUI();
    renderCourseList();
    renderSummary();
  }

  function resetToHome() {
    // 2026-11-22: 초기화 시 진행 중인 이동경로 탐색 요청/타이머/캐시/로딩 오버레이 전체 완전 초기화
    state.routeVersion += 1;
    if (routeFetchDebounceTimer) {
      clearTimeout(routeFetchDebounceTimer);
      routeFetchDebounceTimer = null;
    }
    if (global.RealCrewRoute && typeof global.RealCrewRoute.cancelActiveRequests === "function") {
      global.RealCrewRoute.cancelActiveRequests();
    }
    if (global.RealCrewRoute && typeof global.RealCrewRoute.clearRouteCache === "function") {
      global.RealCrewRoute.clearRouteCache();
    }
    setRouteLoading(false);

    state.mode = null;
    state.course = [];
    state.segments = [];
    state.insertAfterIndex = null;
    state.activeStopCode = null;
    deactivateBoxDrawing();
    global.RealCrewMap.clearSelectionBoxOverlay();
    global.RealCrewMap.updateCourse([], []);

    $("rcModeHome").style.display = "flex";
    $("rcWorkspace").style.display = "none";
    setResetButtonsVisible(false);
    setMobileSheetCollapsed(false);
    updateModeUI();
    renderSummary();
  }

  function activateBoxDrawing() {
    state.insertAfterIndex = null;
    state.isDrawingBox = true;
    global.RealCrewMap.setBoxDrawMode(true);
    setMobileSheetCollapsed(true);
    updateModeUI();
  }

  function deactivateBoxDrawing() {
    state.isDrawingBox = false;
    global.RealCrewMap.setBoxDrawMode(false);
    updateModeUI();
  }

  function startInsertAfter(index) {
    if (state.insertAfterIndex === index) {
      cancelInsertMode();
      return;
    }
    if (state.course.length >= MAX_COURSE_STOPS) {
      showToast("최대 " + MAX_COURSE_STOPS + "개 단지까지 선택할 수 있습니다.");
      return;
    }
    deactivateBoxDrawing();
    state.insertAfterIndex = index;
    setMobileSheetCollapsed(true);
    updateModeUI();
    renderCourseList();
  }

  function cancelInsertMode() {
    state.insertAfterIndex = null;
    updateModeUI();
    renderCourseList();
  }

  function updateModeUI() {
    var tabAuto = $("tabModeAuto");
    var tabManual = $("tabModeManual");
    var btnRedraw = $("btnRedrawBox");
    var guideBanner = $("rcGuideBanner");
    var guideText = $("rcGuideText");
    var guideCancel = $("rcGuideCancelBtn");
    var mapBanner = $("rcMapBanner");
    var mapBannerIcon = $("rcMapBannerIcon");
    var mapBannerText = $("rcMapBannerText");
    var mapBannerCancel = $("rcMapBannerCancel");

    tabAuto.classList.toggle("is-active", state.mode === "auto");
    tabManual.classList.toggle("is-active", state.mode === "manual");

    btnRedraw.style.display = state.mode === "auto" ? "inline-flex" : "none";
    btnRedraw.classList.toggle("is-drawing", state.isDrawingBox);
    btnRedraw.innerHTML = state.isDrawingBox
      ? '<i class="fa-solid fa-xmark"></i> 취소'
      : '<i class="fa-solid fa-crop-simple"></i> 영역';

    // 우선순위 1: 중간/끝 삽입 대기 모드
    if (state.insertAfterIndex !== null) {
      var isAppend = state.insertAfterIndex >= state.course.length - 1;
      var msg = isAppend
        ? "코스 끝에 추가할 단지를 지도에서 선택하세요."
        : toCircled(state.insertAfterIndex + 1) + "번과 " + toCircled(state.insertAfterIndex + 2) + "번 사이에 추가할 단지를 지도에서 선택하세요.";

      guideBanner.style.display = "flex";
      guideBanner.classList.add("is-insert");
      guideText.textContent = msg;
      guideCancel.style.display = "inline-block";

      mapBanner.style.display = "flex";
      mapBannerIcon.innerHTML = '<i class="fa-solid fa-plus-circle"></i>';
      mapBannerText.textContent = msg;
      mapBannerCancel.style.display = "inline-block";
      return;
    }

    // 우선순위 2: 자동 모드 사각박스 드래그 중
    if (state.isDrawingBox) {
      var boxMsg = "지도 위를 드래그하여 답사할 사각 영역을 선택하세요.";
      guideBanner.style.display = "flex";
      guideBanner.classList.remove("is-insert");
      guideText.textContent = boxMsg;
      guideCancel.style.display = "inline-block";

      mapBanner.style.display = "flex";
      mapBannerIcon.innerHTML = '<i class="fa-solid fa-vector-square"></i>';
      mapBannerText.textContent = boxMsg;
      mapBannerCancel.style.display = "inline-block";
      return;
    }

    // 우선순위 3: 수동 모드
    if (state.mode === "manual") {
      var manualMsg = state.course.length === 0
        ? "지도에서 시작 단지(" + toCircled(1) + ")를 클릭하세요."
        : "지도에서 다음 단지를 클릭하면 코스에 순서대로 추가됩니다.";
      guideBanner.style.display = "flex";
      guideBanner.classList.remove("is-insert");
      guideText.textContent = manualMsg;
      guideCancel.style.display = "none";

      mapBanner.style.display = "flex";
      mapBannerIcon.innerHTML = '<i class="fa-solid fa-hand-pointer"></i>';
      mapBannerText.textContent = manualMsg;
      mapBannerCancel.style.display = "none";
      return;
    }

    guideBanner.style.display = "none";
    mapBanner.style.display = "none";
  }

  /* ------------------------------------------------------------------------
   * 지도 인터랙션 콜백
   * ------------------------------------------------------------------------ */
  function handleBoxSelected(bounds) {
    var inBox = global.RealCrewData.getComplexesInBounds(
      bounds.south,
      bounds.west,
      bounds.north,
      bounds.east
    );

    if (inBox.length === 0) {
      global.RealCrewMap.clearSelectionBoxOverlay();
      activateBoxDrawing();
      showToast("선택한 영역 안에 단지가 없습니다. 다시 영역을 드래그해 주세요.");
      return;
    }

    if (inBox.length > MAX_COURSE_STOPS) {
      global.RealCrewMap.clearSelectionBoxOverlay();
      activateBoxDrawing();
      showToast("선택 영역에 " + inBox.length + "개 단지가 있습니다. 최대 " + MAX_COURSE_STOPS + "개 이하로 다시 영역을 선택해 주세요.");
      return;
    }

    state.isDrawingBox = false;
    updateModeUI();

    var built = global.RealCrewRoute.buildAutoCourse(inBox);
    state.course = built.course;
    state.activeStopCode = null; // 초기 생성 시 전체 경로 표시

    recalculateRoute();
    global.RealCrewMap.fitCourseBounds(state.course);
    setMobileSheetCollapsed(false);

    showToast("영역 내 " + built.course.length + "개 단지로 자동 코스를 생성했습니다.");
  }

  function handleMapComplexClick(cpx) {
    if (!cpx) return;

    var existingIdx = isComplexInCourse(cpx.code);

    // 2026-11-22: 비로그인 공유 링크 뷰어 모드에서는 코스에 포함된 단지의 경로 포커스 토글만 허용
    if (state.viewerMode) {
      if (existingIdx !== -1) {
        var vFocus = state.activeStopCode === cpx.code ? null : cpx.code;
        setFocusedStop(vFocus, false);
        if (vFocus) {
          var vCard = document.querySelector('.rc-stop-card[data-code="' + cpx.code + '"]');
          if (vCard) vCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
          showToast(toCircled(existingIdx + 1) + " '" + cpx.name + "' 앞/뒤 경로만 표시합니다.");
        } else {
          showToast("전체 이동 경로를 표시합니다.");
        }
      }
      return;
    }

    // 아직 모드 선택 전이면 수동 모드로 자연스럽게 시작
    if (!state.mode) {
      state.mode = "manual";
      $("rcModeHome").style.display = "none";
      $("rcWorkspace").style.display = "flex";
      setResetButtonsVisible(true);
    }

    // 1) 중간 추가(+) 또는 끝 추가 대기 모드
    if (state.insertAfterIndex !== null) {
      if (existingIdx !== -1) {
        showToast("이미 " + toCircled(existingIdx + 1) + "번에 포함된 단지입니다.");
        return;
      }
      if (state.course.length >= MAX_COURSE_STOPS) {
        showToast("최대 " + MAX_COURSE_STOPS + "개 단지까지 선택할 수 있습니다.");
        cancelInsertMode();
        return;
      }
      var insertPos = Math.min(state.course.length, state.insertAfterIndex + 1);
      state.course.splice(insertPos, 0, cpx);
      state.activeStopCode = null;
      state.insertAfterIndex = null;
      updateModeUI();
      recalculateRoute();
      setMobileSheetCollapsed(false);
      showToast(toCircled(insertPos + 1) + "번 위치에 '" + cpx.name + "' 단지를 추가했습니다.");
      return;
    }

    // 2) 수동 모드: 클릭 시 순서대로 추가 (이미 포함된 단지 클릭 시 해당 단지 전/후 경로만 포커스 토글)
    if (state.mode === "manual") {
      if (existingIdx !== -1) {
        var nextFocus = state.activeStopCode === cpx.code ? null : cpx.code;
        setFocusedStop(nextFocus, false);
        if (nextFocus) {
          var mCard = document.querySelector('.rc-stop-card[data-code="' + cpx.code + '"]');
          if (mCard) mCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
          showToast(toCircled(existingIdx + 1) + " '" + cpx.name + "' 앞/뒤 경로만 표시합니다. (다시 클릭 시 전체 경로)");
        } else {
          showToast("전체 이동 경로를 표시합니다.");
        }
        return;
      }
      if (state.course.length >= MAX_COURSE_STOPS) {
        showToast("최대 " + MAX_COURSE_STOPS + "개 단지까지 선택할 수 있습니다.");
        return;
      }
      state.course.push(cpx);
      state.activeStopCode = null;
      updateModeUI();
      recalculateRoute();
      showToast(toCircled(state.course.length) + " '" + cpx.name + "' 추가됨");
      return;
    }

    // 3) 자동 모드 일반 상태: 이미 코스에 있는 단지 클릭 시 앞/뒤 경로 포커스 토글, 없는 단지 클릭 시 끝에 추가
    if (existingIdx !== -1) {
      var nextAutoFocus = state.activeStopCode === cpx.code ? null : cpx.code;
      setFocusedStop(nextAutoFocus, false);
      if (nextAutoFocus) {
        var cardEl = document.querySelector('.rc-stop-card[data-code="' + cpx.code + '"]');
        if (cardEl) cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        showToast(toCircled(existingIdx + 1) + " '" + cpx.name + "' 앞/뒤 경로만 표시합니다. (다시 클릭 시 전체 경로)");
      } else {
        showToast("전체 이동 경로를 표시합니다.");
      }
    } else {
      if (state.course.length >= MAX_COURSE_STOPS) {
        showToast("최대 " + MAX_COURSE_STOPS + "개 단지까지 선택할 수 있습니다.");
        return;
      }
      state.course.push(cpx);
      state.activeStopCode = null;
      recalculateRoute();
      showToast(toCircled(state.course.length) + " '" + cpx.name + "' 코스에 추가됨");
    }
  }

  /* ------------------------------------------------------------------------
   * 리스트 편집 (삭제 / 순서 이동 / 드래그 앤 드롭)
   * ------------------------------------------------------------------------ */
  function removeStop(index) {
    if (index < 0 || index >= state.course.length) return;
    var removed = state.course.splice(index, 1)[0];
    if (state.insertAfterIndex !== null) {
      state.insertAfterIndex = null;
    }
    if (state.activeStopCode === removed.code) {
      state.activeStopCode = null;
    }
    updateModeUI();
    recalculateRoute();
    showToast("'" + removed.name + "' 단지를 코스에서 삭제했습니다.");
  }

  function moveStop(fromIndex, toIndex) {
    if (fromIndex === toIndex) return;
    if (fromIndex < 0 || fromIndex >= state.course.length) return;
    if (toIndex < 0 || toIndex >= state.course.length) return;

    var moved = state.course.splice(fromIndex, 1)[0];
    state.course.splice(toIndex, 0, moved);
    state.activeStopCode = moved.code;
    state.insertAfterIndex = null;
    updateModeUI();
    recalculateRoute();
  }

  function buildComplexMetaLine(cpx) {
    var parts = [];
    if (cpx.households && cpx.households > 0) {
      parts.push(cpx.households.toLocaleString() + "세대");
    }
    if (cpx.builtDate) {
      var yearSuffix = (cpx.builtYears != null && isFinite(cpx.builtYears))
        ? " (" + Math.round(cpx.builtYears) + "년차)"
        : "";
      parts.push(cpx.builtDate + yearSuffix);
    }
    if (parts.length > 0) {
      return parts.join(" / ");
    }
    // 지역구 JSON 로드 전 또는 정보 부재 시 폴백
    return cpx.score.toFixed(1) + "점 / " + cpx.priceText + (cpx.areaText ? " (" + cpx.areaText + ")" : "");
  }

  function getNaverLandUrl(code) {
    var isMobileView = window.innerWidth <= 820 || (global.RealCrewData.context && global.RealCrewData.context.isMobile);
    if (isMobileView) {
      return "https://m.land.naver.com/complex/info/" + encodeURIComponent(code);
    }
    return "https://new.land.naver.com/complexes/" + encodeURIComponent(code);
  }

  /* ------------------------------------------------------------------------
   * 좌측 코스 리스트 렌더링 (참조 이미지 스타일 적용)
   * ------------------------------------------------------------------------ */
  function renderCourseList() {
    var listEl = $("rcCourseList");
    var listNote = $("rcListNote");
    var emptyEl = $("rcEmptyState");
    var appendWrap = $("rcAppendWrap");
    var emptyTitle = $("rcEmptyTitle");
    var emptyDesc = $("rcEmptyDesc");

    if (!state.course.length) {
      listEl.innerHTML = "";
      if (listNote) listNote.style.display = "none";
      emptyEl.style.display = "block";
      appendWrap.style.display = "none";

      if (state.mode === "auto") {
        emptyTitle.textContent = "지도에서 사각 영역을 선택해 주세요";
        emptyDesc.textContent = "우측 지도 위를 드래그해 사각 박스를 그리면 최고 점수 단지부터 도보 최소거리 순으로 코스가 생성됩니다.";
      } else {
        emptyTitle.textContent = "지도에서 시작 단지를 선택해 주세요";
        emptyDesc.textContent = "우측 지도에서 첫 번째 단지를 클릭한 뒤, 방문할 단지를 하나씩 클릭해 추가할 수 있습니다.";
      }
      return;
    }

    if (listNote) {
      listNote.style.display = state.course.length >= 2 ? "flex" : "none";
    }
    emptyEl.style.display = "none";
    appendWrap.style.display = "block";
    var appendBtn = $("btnAppendComplex");
    if (appendBtn) {
      var isAppendActive = state.insertAfterIndex === state.course.length - 1;
      appendBtn.classList.toggle("is-active", isAppendActive);
      appendBtn.innerHTML = isAppendActive
        ? '<i class="fa-solid fa-xmark"></i> 추가 대기 취소'
        : '<i class="fa-solid fa-plus"></i> 코스 끝에 단지 추가하기';
    }

    var html = [];
    for (var i = 0; i < state.course.length; i++) {
      var cpx = state.course[i];
      var isActive = state.activeStopCode === cpx.code;
      var metaLine = buildComplexMetaLine(cpx);
      var naverUrl = getNaverLandUrl(cpx.code);

      html.push(
        '<div class="rc-stop-row" draggable="' + (state.viewerMode ? 'false' : 'true') + '" data-index="' + i + '" data-code="' + escapeHtml(cpx.code) + '">' +
          '<div class="rc-stop-card' + (isActive ? ' is-active' : '') + '" data-code="' + escapeHtml(cpx.code) + '">' +
            '<div class="rc-drag-handle" title="드래그하여 순서 변경"><i class="fa-solid fa-grip-vertical"></i></div>' +
            '<div class="rc-stop-info">' +
              '<div class="rc-stop-title-row">' +
                '<span class="rc-stop-order-inline">' + toCircled(i + 1) + '</span>' +
                '<span class="rc-stop-name">' + escapeHtml(cpx.name) + '</span>' +
                '<span class="rc-grade-pill ' + cpx.gradeClass + '">' + escapeHtml(cpx.grade) + '</span>' +
              '</div>' +
              '<div class="rc-stop-meta">' + escapeHtml(metaLine) + '</div>' +
              (cpx.address ? '<div class="rc-stop-addr">' + escapeHtml(cpx.address) + '</div>' : '') +
            '</div>' +
          '</div>' +
          '<div class="rc-stop-side">' +
            '<a href="' + naverUrl + '" target="_blank" rel="noopener noreferrer" class="rc-naver-btn" title="네이버 부동산에서 보기">N부동산</a>' +
            '<div class="rc-stop-actions">' +
              '<button type="button" class="rc-mini-btn rc-btn-up" data-index="' + i + '" title="위로 이동"' + (i === 0 ? ' disabled' : '') + '><i class="fa-solid fa-chevron-up"></i></button>' +
              '<button type="button" class="rc-mini-btn rc-btn-down" data-index="' + i + '" title="아래로 이동"' + (i === state.course.length - 1 ? ' disabled' : '') + '><i class="fa-solid fa-chevron-down"></i></button>' +
              '<button type="button" class="rc-mini-btn rc-mini-btn--del rc-btn-del" data-index="' + i + '" title="삭제"><i class="fa-solid fa-xmark"></i></button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );

      // 리스트와 리스트 사이: 기본 도보 (600m 이상 차량 이동 체크 시 600m 이상 구간만 🚗) + 우측 (+) 중간 추가 버튼
      if (i < state.course.length - 1) {
        var seg = state.segments[i];
        var segInfo = getSegmentModeInfo(seg);
        var segDist = seg ? global.RealCrewRoute.formatDistance(segInfo.distanceMeters) : "-";
        var segMin = seg ? segInfo.minutes + "분" : "";
        var isCar = segInfo.isCar;
        var modeIcon = isCar ? "fa-car" : "fa-person-walking";
        var modeTitle = isCar ? "차량 이동 (600m 이상)" : "도보 이동";
        var isInsertingHere = state.insertAfterIndex === i;
        var segColor = (global.RealCrewMap && typeof global.RealCrewMap.getSegmentColor === "function")
          ? global.RealCrewMap.getSegmentColor(i)
          : "#9ca3af";

        html.push(
          '<div class="rc-segment-row' + (isInsertingHere ? ' is-inserting' : '') + '">' +
            '<div class="rc-segment-center">' +
              '<span class="rc-segment-dist">' + segDist + '</span>' +
              '<span class="rc-segment-bar" style="background:' + (isInsertingHere ? '#2563eb' : segColor) + ';"></span>' +
              '<span class="rc-segment-mode' + (isCar ? ' is-car' : '') + '" title="' + modeTitle + '">' +
                '<i class="fa-solid ' + modeIcon + '"></i>' +
                (segMin ? '<span class="rc-segment-time">' + segMin + '</span>' : '') +
              '</span>' +
            '</div>' +
            '<button type="button" class="rc-insert-btn" data-after-index="' + i + '" title="' + (i + 1) + '번과 ' + (i + 2) + '번 사이에 단지 추가">' +
              '<i class="fa-solid ' + (isInsertingHere ? 'fa-xmark' : 'fa-plus') + '"></i>' +
            '</button>' +
          '</div>'
        );
      }
    }

    listEl.innerHTML = html.join("");
    bindListItemEvents();
  }

  function bindListItemEvents() {
    var listEl = $("rcCourseList");
    if (!listEl) return;

    var rows = listEl.querySelectorAll(".rc-stop-row");
    for (var i = 0; i < rows.length; i++) {
      (function (row) {
        var idx = Number(row.getAttribute("data-index"));
        var code = row.getAttribute("data-code");
        var card = row.querySelector(".rc-stop-card");

        if (card) {
          card.addEventListener("click", function () {
            if (state.suppressCardClickUntil && Date.now() < state.suppressCardClickUntil) return;
            var nextFocus = state.activeStopCode === code ? null : code;
            setFocusedStop(nextFocus, !!nextFocus);
          });
        }

        // 2026-11-26: 모바일 터치 드래그 앤 드롭으로 리스트 순서 변경 지원
        var handle = row.querySelector(".rc-drag-handle");
        if (handle && !state.viewerMode && state.course.length > 1) {
          (function (dragHandle, dragRow, sourceIdx) {
            var touchActive = false;
            var ghostEl = null;
            var targetIdx = sourceIdx;
            var offsetY = 0;
            var startX = 0;

            function clearTouchDragState() {
              touchActive = false;
              if (ghostEl && ghostEl.parentNode) ghostEl.parentNode.removeChild(ghostEl);
              ghostEl = null;
              dragRow.classList.remove("is-dragging");
              var overs = listEl.querySelectorAll(".rc-stop-row.is-drag-over");
              for (var m = 0; m < overs.length; m++) overs[m].classList.remove("is-drag-over");
            }

            dragHandle.addEventListener("touchstart", function (e) {
              if (!e.touches || e.touches.length !== 1) return;
              e.preventDefault();
              e.stopPropagation();

              var touch = e.touches[0];
              var rect = dragRow.getBoundingClientRect();
              touchActive = true;
              targetIdx = sourceIdx;
              offsetY = touch.clientY - rect.top;
              startX = rect.left;

              dragRow.classList.add("is-dragging");

              ghostEl = dragRow.cloneNode(true);
              ghostEl.classList.remove("is-dragging");
              ghostEl.classList.add("rc-touch-drag-ghost");
              ghostEl.style.width = rect.width + "px";
              ghostEl.style.height = rect.height + "px";
              ghostEl.style.left = startX + "px";
              ghostEl.style.top = rect.top + "px";
              document.body.appendChild(ghostEl);
            }, { passive: false });

            dragHandle.addEventListener("touchmove", function (e) {
              if (!touchActive || !e.touches || e.touches.length !== 1) return;
              e.preventDefault();
              e.stopPropagation();

              var touch = e.touches[0];
              var clientY = touch.clientY;
              if (ghostEl) {
                ghostEl.style.top = (clientY - offsetY) + "px";
              }

              // 리스트 영역 상/하단 근접 시 자동 스크롤
              var listRect = listEl.getBoundingClientRect();
              if (clientY < listRect.top + 44) {
                listEl.scrollTop -= 10;
              } else if (clientY > listRect.bottom - 44) {
                listEl.scrollTop += 10;
              }

              // 현재 손가락 위치에 해당하는 타깃 행 판별
              var allRows = listEl.querySelectorAll(".rc-stop-row");
              var nextTarget = sourceIdx;
              for (var r = 0; r < allRows.length; r++) {
                allRows[r].classList.remove("is-drag-over");
                var rr = allRows[r].getBoundingClientRect();
                if (clientY >= rr.top - 14 && clientY <= rr.bottom + 14) {
                  nextTarget = Number(allRows[r].getAttribute("data-index"));
                }
              }
              if (nextTarget !== sourceIdx && allRows[nextTarget]) {
                allRows[nextTarget].classList.add("is-drag-over");
              }
              targetIdx = nextTarget;
            }, { passive: false });

            function finishTouchDrag(e) {
              if (!touchActive) return;
              if (e) {
                e.preventDefault();
                e.stopPropagation();
              }
              var finalTarget = targetIdx;
              clearTouchDragState();
              state.suppressCardClickUntil = Date.now() + 320;
              if (finalTarget !== null && finalTarget !== sourceIdx) {
                moveStop(sourceIdx, finalTarget);
              }
            }

            dragHandle.addEventListener("touchend", finishTouchDrag, { passive: false });
            dragHandle.addEventListener("touchcancel", function () {
              if (!touchActive) return;
              clearTouchDragState();
            });
          })(handle, row, idx);
        }

        row.addEventListener("dragstart", function (e) {
          state.dragSourceIndex = idx;
          row.classList.add("is-dragging");
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", String(idx));
          }
        });

        row.addEventListener("dragend", function () {
          state.dragSourceIndex = null;
          row.classList.remove("is-dragging");
          var all = listEl.querySelectorAll(".rc-stop-row.is-drag-over");
          for (var k = 0; k < all.length; k++) all[k].classList.remove("is-drag-over");
        });

        row.addEventListener("dragover", function (e) {
          e.preventDefault();
          if (state.dragSourceIndex === null || state.dragSourceIndex === idx) return;
          row.classList.add("is-drag-over");
        });

        row.addEventListener("dragleave", function () {
          row.classList.remove("is-drag-over");
        });

        row.addEventListener("drop", function (e) {
          e.preventDefault();
          row.classList.remove("is-drag-over");
          if (state.dragSourceIndex === null || state.dragSourceIndex === idx) return;
          moveStop(state.dragSourceIndex, idx);
        });
      })(rows[i]);
    }

    var upBtns = listEl.querySelectorAll(".rc-btn-up");
    for (var u = 0; u < upBtns.length; u++) {
      upBtns[u].addEventListener("click", function (e) {
        e.stopPropagation();
        var idx = Number(this.getAttribute("data-index"));
        moveStop(idx, idx - 1);
      });
    }

    var downBtns = listEl.querySelectorAll(".rc-btn-down");
    for (var d = 0; d < downBtns.length; d++) {
      downBtns[d].addEventListener("click", function (e) {
        e.stopPropagation();
        var idx = Number(this.getAttribute("data-index"));
        moveStop(idx, idx + 1);
      });
    }

    var delBtns = listEl.querySelectorAll(".rc-btn-del");
    for (var x = 0; x < delBtns.length; x++) {
      delBtns[x].addEventListener("click", function (e) {
        e.stopPropagation();
        var idx = Number(this.getAttribute("data-index"));
        removeStop(idx);
      });
    }

    var insertBtns = listEl.querySelectorAll(".rc-insert-btn");
    for (var p = 0; p < insertBtns.length; p++) {
      insertBtns[p].addEventListener("click", function (e) {
        e.stopPropagation();
        var afterIdx = Number(this.getAttribute("data-after-index"));
        startInsertAfter(afterIdx);
      });
    }
  }

  /* ------------------------------------------------------------------------
   * 좌측 하단 고정 결과 요약 바
   * ------------------------------------------------------------------------ */
  function renderSummary() {
    var count = state.course.length;
    var totalDistMeters = 0;
    var totalWalkMinutes = 0;

    for (var i = 0; i < state.segments.length; i++) {
      var sInfo = getSegmentModeInfo(state.segments[i]);
      totalDistMeters += sInfo.distanceMeters;
      totalWalkMinutes += sInfo.minutes;
    }

    var dwellTotal = state.dwellEnabled ? (count * DWELL_MINUTES_PER_STOP) : 0;
    var totalMinutes = count > 0 ? (totalWalkMinutes + dwellTotal) : 0;

    $("rcTotalCount").textContent = String(count);
    $("rcTotalTime").textContent = global.RealCrewRoute.formatDuration(totalMinutes);
    $("rcTotalDist").textContent = global.RealCrewRoute.formatDistance(totalDistMeters);
    $("rcWalkTime").textContent = global.RealCrewRoute.formatDuration(totalWalkMinutes);
  }

  /* ------------------------------------------------------------------------
   * 이벤트 바인딩 & 초기화
   * ------------------------------------------------------------------------ */
  function bindGlobalControls() {
    $("btnStartAuto").addEventListener("click", function () {
      enterMode("auto");
    });

    $("btnStartManual").addEventListener("click", function () {
      enterMode("manual");
    });

    $("tabModeAuto").addEventListener("click", function () {
      if (state.mode !== "auto") {
        enterMode("auto");
      } else if (!state.isDrawingBox) {
        activateBoxDrawing();
      }
    });

    $("tabModeManual").addEventListener("click", function () {
      enterMode("manual");
    });

    $("btnRedrawBox").addEventListener("click", function () {
      if (state.isDrawingBox) {
        deactivateBoxDrawing();
      } else {
        activateBoxDrawing();
      }
    });

    var isExporting = false;

    function runExport(type) {
      if (isExporting) return;
      if (!state.course || state.course.length === 0) {
        showToast("먼저 답사 코스를 생성해 주세요.");
        return;
      }
      if (!global.RealPlannerExport) {
        showToast("내보내기 모듈을 불러오는 중입니다.");
        return;
      }

      isExporting = true;
      var imgBtn = $("btnExportImage");
      var pdfBtn = $("btnExportPdf");
      if (imgBtn) imgBtn.disabled = true;
      if (pdfBtn) pdfBtn.disabled = true;

      var exportOpts = {
        dwellEnabled: state.dwellEnabled,
        carOver600Enabled: state.carOver600Enabled
      };

      var task = type === "pdf"
        ? global.RealPlannerExport.exportCoursePdf(state.course, state.segments, exportOpts, function (msg) {
            setRouteLoading(true, msg);
          })
        : global.RealPlannerExport.exportCourseScreenshot(state.course, state.segments, exportOpts, function (msg) {
            setRouteLoading(true, msg);
          });

      task
        .then(function () {
          showToast(type === "pdf" ? "답사북 PDF 저장이 완료되었습니다." : "A4 가로 스크린샷 저장이 완료되었습니다.");
        })
        .catch(function (err) {
          console.error("내보내기 오류:", err);
          showToast(type === "pdf" ? "PDF 생성 중 오류가 발생했습니다." : "스크린샷 저장 중 오류가 발생했습니다.");
        })
        .finally(function () {
          isExporting = false;
          setRouteLoading(false);
          if (imgBtn) imgBtn.disabled = false;
          if (pdfBtn) pdfBtn.disabled = false;
        });
    }

    var exportImgBtn = $("btnExportImage");
    if (exportImgBtn) {
      exportImgBtn.addEventListener("click", function () {
        runExport("image");
      });
    }

    var exportPdfBtn = $("btnExportPdf");
    if (exportPdfBtn) {
      exportPdfBtn.addEventListener("click", function () {
        runExport("pdf");
      });
    }

    $("rcResetBtn").addEventListener("click", function () {
      resetToHome();
    });

    var mobileResetBtn = $("rcMobileResetBtn");
    if (mobileResetBtn) {
      mobileResetBtn.addEventListener("click", function () {
        resetToHome();
      });
    }

    $("btnAppendComplex").addEventListener("click", function () {
      if (state.course.length === 0) return;
      startInsertAfter(state.course.length - 1);
    });

    $("rcGuideCancelBtn").addEventListener("click", function () {
      if (state.insertAfterIndex !== null) cancelInsertMode();
      else if (state.isDrawingBox) deactivateBoxDrawing();
    });

    $("rcMapBannerCancel").addEventListener("click", function () {
      if (state.insertAfterIndex !== null) cancelInsertMode();
      else if (state.isDrawingBox) deactivateBoxDrawing();
    });

    $("rcDwellCheckbox").addEventListener("change", function () {
      state.dwellEnabled = !!this.checked;
      renderSummary();
    });

    var carChk = $("rcCarOver600Checkbox");
    if (carChk) {
      carChk.addEventListener("change", function () {
        state.carOver600Enabled = !!this.checked;
        recalculateRoute();
      });
    }

    // 2026-11-22: 코스 대표 지역명('{서울시 강남구}' 형식) 추출 및 공유 URL 생성
    function extractShareRegionLabel() {
      var addr = "";
      for (var i = 0; i < state.course.length; i++) {
        if (state.course[i] && state.course[i].address) {
          addr = String(state.course[i].address).trim();
          break;
        }
      }
      if (!addr) return "";
      var parts = addr.split(/\s+/).filter(Boolean);
      if (!parts.length) return "";
      var sidoMap = {
        "서울특별시": "서울시",
        "부산광역시": "부산시",
        "인천광역시": "인천시",
        "대구광역시": "대구시",
        "광주광역시": "광주시",
        "대전광역시": "대전시",
        "울산광역시": "울산시",
        "세종특별자치시": "세종시",
        "제주특별자치도": "제주도",
        "강원특별자치도": "강원도",
        "전북특별자치도": "전북도"
      };
      var first = sidoMap[parts[0]] || parts[0];
      if (parts.length >= 3 && (parts[2].endsWith("구") || parts[2].endsWith("군"))) {
        return first + " " + parts[1] + " " + parts[2];
      }
      if (parts.length >= 2) {
        return first + " " + parts[1];
      }
      return first;
    }

    function buildCourseShareUrl(regionLabel) {
      var codes = [];
      for (var i = 0; i < state.course.length; i++) {
        if (state.course[i] && state.course[i].code) codes.push(state.course[i].code);
      }
      var isProdHost = /realrankus\.com$/i.test(window.location.hostname);
      var baseUrl = isProdHost
        ? "https://www.realrankus.com/realplanner/index.html"
        : (window.location.origin + window.location.pathname);
      var qs =
        "?share=1" +
        "&c=" + encodeURIComponent(codes.join(",")) +
        "&d=" + (state.dwellEnabled ? "1" : "0") +
        "&v=" + (state.carOver600Enabled ? "1" : "0") +
        "&m=" + (state.mode === "auto" ? "a" : "m") +
        (regionLabel ? "&r=" + encodeURIComponent(regionLabel) : "");
      return baseUrl + qs;
    }

    function copyTextToClipboard(text) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        return navigator.clipboard.writeText(text);
      }
      return new Promise(function (resolve, reject) {
        try {
          var ta = document.createElement("textarea");
          ta.value = text;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          var ok = document.execCommand("copy");
          document.body.removeChild(ta);
          if (ok) resolve();
          else reject(new Error("COPY_FAILED"));
        } catch (e) {
          reject(e);
        }
      });
    }

    function renderPlannerOgCanvas(shareTitle, totalMin, totalDist, mapCanvas) {
      var canvas = document.createElement("canvas");
      var W = 1200, H = 630;
      canvas.width = W;
      canvas.height = H;
      var ctx = canvas.getContext("2d");
      var F = '"Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

      function rr(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
      }

      ctx.fillStyle = "#F6F7F9";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#E43B46";
      ctx.fillRect(0, 0, W, 8);

      // 상단 배지 & 제목
      ctx.fillStyle = "#E43B46";
      rr(56, 40, 186, 34, 6);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 18px " + F;
      ctx.fillText("REALPLANNER", 78, 64);

      ctx.fillStyle = "#64748B";
      ctx.font = "600 20px " + F;
      ctx.fillText("리얼랭커스 현장 답사 코스", 258, 64);

      ctx.fillStyle = "#1E293B";
      ctx.font = "700 36px " + F;
      ctx.fillText(shareTitle.slice(0, 28), 56, 126);

      // KPI 3칸
      var kpis = [
        ["총 답사 단지", state.course.length + "개 단지"],
        ["예상 소요시간", global.RealCrewRoute.formatDuration(totalMin)],
        ["총 이동거리", global.RealCrewRoute.formatDistance(totalDist)]
      ];
      kpis.forEach(function (kp, idx) {
        var kx = 56 + idx * 368;
        ctx.fillStyle = "#FFFFFF";
        rr(kx, 152, 348, 76, 10);
        ctx.fill();
        ctx.strokeStyle = "#E2E8F0";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "#64748B";
        ctx.font = "600 15px " + F;
        ctx.fillText(kp[0], kx + 20, 180);
        ctx.fillStyle = "#1E293B";
        ctx.font = "700 24px " + F;
        ctx.fillText(kp[1], kx + 20, 212);
      });

      // 좌측 단지 순번 리스트 카드
      ctx.fillStyle = "#FFFFFF";
      rr(56, 248, 600, 304, 12);
      ctx.fill();
      ctx.strokeStyle = "#E2E8F0";
      ctx.stroke();

      var maxList = Math.min(state.course.length, 7);
      for (var i = 0; i < maxList; i++) {
        var c = state.course[i];
        var ly = 286 + i * 38;
        ctx.fillStyle = "#E43B46";
        ctx.beginPath();
        ctx.arc(88, ly - 6, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "700 13px " + F;
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1), 88, ly - 1);
        ctx.textAlign = "left";

        ctx.fillStyle = "#1E293B";
        ctx.font = "700 18px " + F;
        var nm = String(c.name || "");
        if (nm.length > 22) nm = nm.slice(0, 21) + "…";
        ctx.fillText(nm, 114, ly);
      }
      if (state.course.length > maxList) {
        ctx.fillStyle = "#64748B";
        ctx.font = "600 15px " + F;
        ctx.fillText("외 " + (state.course.length - maxList) + "개 단지 포함", 114, 536);
      }

      // 우측 실제 네이버 지도 + 경로/마커 스냅샷 (미지원 시 좌표 벡터 미니맵 폴백)
      ctx.save();
      rr(676, 248, 468, 304, 12);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.clip();

      if (mapCanvas && mapCanvas.width > 0 && mapCanvas.height > 0) {
        var mScale = Math.max(468 / mapCanvas.width, 304 / mapCanvas.height);
        var dw = mapCanvas.width * mScale;
        var dh = mapCanvas.height * mScale;
        ctx.drawImage(mapCanvas, 676 + (468 - dw) / 2, 248 + (304 - dh) / 2, dw, dh);
      } else {
        // 벡터 미니맵 폴백 (배경 격자 + 경로선 + 1개 이상 마커)
        ctx.fillStyle = "#EEF2F7";
        ctx.fillRect(676, 248, 468, 304);
        ctx.strokeStyle = "#E2E8F0";
        ctx.lineWidth = 1;
        for (var gx = 716; gx < 1144; gx += 48) {
          ctx.beginPath(); ctx.moveTo(gx, 248); ctx.lineTo(gx, 552); ctx.stroke();
        }
        for (var gy = 284; gy < 552; gy += 48) {
          ctx.beginPath(); ctx.moveTo(676, gy); ctx.lineTo(1144, gy); ctx.stroke();
        }
        var pts = state.course.filter(function (x) { return isFinite(Number(x.lat)) && isFinite(Number(x.lng)); });
        if (pts.length >= 1) {
          var minLat = Math.min.apply(null, pts.map(function (p) { return Number(p.lat); }));
          var maxLat = Math.max.apply(null, pts.map(function (p) { return Number(p.lat); }));
          var minLng = Math.min.apply(null, pts.map(function (p) { return Number(p.lng); }));
          var maxLng = Math.max.apply(null, pts.map(function (p) { return Number(p.lng); }));
          var spanLng = Math.max(0.002, maxLng - minLng);
          var spanLat = Math.max(0.002, maxLat - minLat);
          var mapX = function (lng) { return pts.length === 1 ? 910 : (724 + ((Number(lng) - minLng) / spanLng) * 372); };
          var mapY = function (lat) { return pts.length === 1 ? 400 : (508 - ((Number(lat) - minLat) / spanLat) * 216); };

          if (pts.length >= 2) {
            ctx.beginPath();
            ctx.strokeStyle = "#E43B46";
            ctx.lineWidth = 4;
            pts.forEach(function (p, idx) {
              var px = mapX(p.lng), py = mapY(p.lat);
              if (idx === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            ctx.stroke();
          }

          pts.forEach(function (p, idx) {
            var px = mapX(p.lng), py = mapY(p.lat);
            ctx.fillStyle = idx === 0 ? "#E43B46" : "#2B3648";
            ctx.beginPath();
            ctx.arc(px, py, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#FFFFFF";
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.fillStyle = "#FFFFFF";
            ctx.font = "700 12px " + F;
            ctx.textAlign = "center";
            ctx.fillText(String(idx + 1), px, py + 4);
            ctx.textAlign = "left";
          });
        }
      }
      ctx.restore();
      rr(676, 248, 468, 304, 12);
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#64748B";
      ctx.font = "600 18px " + F;
      ctx.fillText("지도에서 전체 동선 및 단지별 상세 확인 →", 56, 594);
      ctx.fillStyle = "#1E293B";
      ctx.font = "700 18px " + F;
      ctx.textAlign = "right";
      ctx.fillText("realrankus.com/realplanner", W - 56, 594);
      ctx.textAlign = "left";

      return canvas;
    }

    function handleShareCourse() {
      if (!state.course || state.course.length === 0) {
        showToast("먼저 답사 코스를 생성해 주세요.");
        return;
      }
      var shareBtnEl = $("btnShareCourse");
      if (shareBtnEl && shareBtnEl.dataset.busy === "1") return;

      var origBtnHtml = shareBtnEl ? shareBtnEl.innerHTML : "";
      var pct = 10;
      var pctTimer = null;
      if (shareBtnEl) {
        shareBtnEl.dataset.busy = "1";
        shareBtnEl.classList.add("is-busy");
        shareBtnEl.innerHTML = "<span class='rc-share-spinner'></span><span class='rc-share-status'>썸네일 생성 중입니다 (10%)</span>";
        pctTimer = setInterval(function () {
          if (pct < 88) {
            pct += Math.max(2, Math.round((88 - pct) * 0.18));
            var st = shareBtnEl.querySelector(".rc-share-status");
            if (st) st.textContent = "썸네일 생성 중입니다 (" + pct + "%)";
          }
        }, 150);
      }

      var finishBtn = function () {
        clearInterval(pctTimer);
        if (shareBtnEl) {
          var st = shareBtnEl.querySelector(".rc-share-status");
          if (st) st.textContent = "썸네일 생성 중입니다 (100%)";
          setTimeout(function () {
            shareBtnEl.classList.remove("is-busy");
            shareBtnEl.dataset.busy = "0";
            shareBtnEl.innerHTML = origBtnHtml;
          }, 260);
        }
      };

      var ensureAddrPromise = (state.course[0] && !state.course[0].address && typeof global.RealCrewData.enrichCourseDetails === "function")
        ? global.RealCrewData.enrichCourseDetails([state.course[0]]).catch(function () {})
        : Promise.resolve();

      ensureAddrPromise.then(async function () {
        try {
          var regionLabel = extractShareRegionLabel();
          var fallbackUrl = buildCourseShareUrl(regionLabel);
          var totalDist = 0;
          var totalMoveMin = 0;
          for (var i = 0; i < state.segments.length; i++) {
            var seg = state.segments[i];
            totalDist += seg.distanceMeters || 0;
            totalMoveMin += seg.displayMinutes != null ? seg.displayMinutes : (seg.durationMinutes || 0);
          }
          var dwellMin = state.dwellEnabled ? state.course.length * 15 : 0;
          var totalMin = totalMoveMin + dwellMin;
          var namesPreview = state.course.slice(0, 5).map(function (c, idx) {
            return toCircled(idx + 1) + " " + c.name;
          }).join(" → ") + (state.course.length > 5 ? " 외 " + (state.course.length - 5) + "곳" : "");

          var shareTitle = regionLabel
            ? (regionLabel + " 현장 답사 코스")
            : ("현장 답사 코스 (총 " + state.course.length + "단지)");
          var shareText =
            namesPreview + "\n" +
            "총 " + state.course.length + "단지 / 예상 " + global.RealCrewRoute.formatDuration(totalMin) +
            " 소요 / 이동 " + global.RealCrewRoute.formatDistance(totalDist);

          // 1200x630 동적 OG 카드 생성 (실제 네이버 지도 + 마커 캡쳐 포함) + 공용 Share Hub 업로드
          var shareUrl = fallbackUrl;
          var ogImageUrl = "";
          try {
            var snappedMapCanvas = null;
            if (global.RealPlannerExport && typeof global.RealPlannerExport.captureMapSnapshot === "function") {
              try {
                if (global.RealCrewMap) {
                  if (typeof global.RealCrewMap.renderMarkers === "function") global.RealCrewMap.renderMarkers();
                  if (typeof global.RealCrewMap.renderRoute === "function") global.RealCrewMap.renderRoute(state.segments, -1);
                }
                var snapRes = await global.RealPlannerExport.captureMapSnapshot(null, 1.0);
                if (snapRes && snapRes.canvas) snappedMapCanvas = snapRes.canvas;
              } catch (_) {}
            }
            var ogCanvas = renderPlannerOgCanvas(shareTitle, totalMin, totalDist, snappedMapCanvas);
            var blob = await new Promise(function (resolve) {
              if (typeof ogCanvas.toBlob === "function") ogCanvas.toBlob(function (b) { resolve(b); }, "image/jpeg", 0.86);
              else resolve(null);
            });
            var codes = [];
            for (var ci = 0; ci < state.course.length; ci++) {
              if (state.course[ci] && state.course[ci].code) codes.push(state.course[ci].code);
            }
            var form = new FormData();
            form.append("type", "planner");
            form.append("meta", JSON.stringify({
              title: shareTitle,
              description: "총 " + state.course.length + "단지, 예상 " + global.RealCrewRoute.formatDuration(totalMin) + " 소요, 이동 " + global.RealCrewRoute.formatDistance(totalDist) + " - 리얼랭커스",
              lang: "ko",
              payload: {
                codes: codes,
                d: state.dwellEnabled ? 1 : 0,
                v: state.carOver600Enabled ? 1 : 0,
                m: state.mode === "auto" ? "a" : "m",
                r: regionLabel || ""
              }
            }));
            if (blob) form.append("image", blob, "og.jpg");
            var resp = await fetch("https://www.realrankus.com/api/share-hub", { method: "POST", body: form });
            if (resp.ok) {
              var resJson = await resp.json();
              if (resJson && resJson.ok && resJson.shareUrl) {
                shareUrl = resJson.shareUrl;
                ogImageUrl = resJson.imageUrl || "";
              }
            }
          } catch (_) {}

          var openPlannerShareModal = function () {
            var old = document.getElementById("rp-share-sheet-modal");
            if (old && old.parentNode) old.parentNode.removeChild(old);
            var wrap = document.createElement("div");
            wrap.id = "rp-share-sheet-modal";
            wrap.style.cssText = "position:fixed;inset:0;z-index:999999;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;padding:16px;";
            wrap.onclick = function (e) { if (e.target === wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap); };
            var card = document.createElement("div");
            card.style.cssText = "width:100%;max-width:360px;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 20px 44px rgba(15,23,42,0.28);color:#273247;";
            card.innerHTML = "<div style='display:flex;align-items:center;justify-content:space-between;padding:13px 16px;border-bottom:1px solid #eef2f6;'><span style='font-size:14px;font-weight:700;'>코스 공유하기</span><button type='button' id='rpShareClose' style='border:none;background:transparent;font-size:18px;color:#64748b;cursor:pointer;'>×</button></div>"
              + (ogImageUrl ? "<div style='background:#f6f7f9;border-bottom:1px solid #eef2f6;'><img src='" + ogImageUrl + "' style='width:100%;aspect-ratio:1200/630;object-fit:cover;display:block;' /></div>" : "")
              + "<div style='padding:14px 16px;display:flex;flex-direction:column;gap:10px;'>"
              + "<div style='font-size:13px;font-weight:700;'>" + shareTitle + "</div>"
              + "<div style='font-size:11.5px;color:#64748b;word-break:break-all;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;'>" + shareUrl + "</div>"
              + (navigator.share ? "<button type='button' id='rpShareNative' style='width:100%;padding:10px;border-radius:8px;border:none;background:#E43B46;color:#fff;font-size:13px;font-weight:700;cursor:pointer;'>앱 선택해서 공유하기</button>" : "")
              + "<button type='button' id='rpShareCopy' style='width:100%;padding:9px;border-radius:8px;border:1px solid #dce2eb;background:#f8fafc;color:#273247;font-size:12.5px;font-weight:700;cursor:pointer;'>링크 복사</button>"
              + "</div>";
            wrap.appendChild(card);
            document.body.appendChild(wrap);
            var closeFn = function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); };
            $("rpShareClose").onclick = closeFn;
            if ($("rpShareNative")) {
              $("rpShareNative").onclick = function () {
                navigator.share({ title: shareTitle, text: shareText, url: shareUrl }).then(closeFn).catch(function (e) { if (e && e.name === "AbortError") closeFn(); });
              };
            }
            $("rpShareCopy").onclick = function () {
              copyTextToClipboard(shareUrl).then(function () { showToast("단축 공유 링크가 복사되었습니다."); closeFn(); });
            };
          };

          if (global.RRAnalytics && typeof global.RRAnalytics.trackShare === "function") {
            global.RRAnalytics.trackShare("planner_short");
          }

          if (navigator.share) {
            navigator.share({
              title: shareTitle,
              text: shareText,
              url: shareUrl
            }).catch(function (err) {
              if (err && err.name === "AbortError") return;
              openPlannerShareModal();
            });
          } else {
            openPlannerShareModal();
          }
        } finally {
          finishBtn();
        }
      });
    }

    var shareBtn = $("btnShareCourse");
    if (shareBtn) {
      shareBtn.addEventListener("click", handleShareCourse);
    }

    $("rcLocationBtn").addEventListener("click", function () {
      global.RealCrewMap.locateUser(function (errMsg) {
        showToast(errMsg);
      });
    });

    function handleCloseAction() {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "closeRealPlannerModal" }, "*");
      } else {
        window.close();
      }
    }

    $("rcBackBtn").addEventListener("click", handleCloseAction);
    var mobileBackBtn = $("rcMobileBackBtn");
    if (mobileBackBtn) {
      mobileBackBtn.addEventListener("click", handleCloseAction);
    }

    var sheetHandle = $("rcSheetHandle");
    if (sheetHandle) {
      bindMobileSheetDrag(sheetHandle);
    }

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (state.insertAfterIndex !== null) cancelInsertMode();
        else if (state.isDrawingBox) deactivateBoxDrawing();
      }
    });
  }

  function bindMobileSheetDrag(handleEl) {
    var sidebar = $("rcSidebar");
    if (!sidebar) return;

    var activePointerId = null;
    var dragging = false;
    var moved = false;
    var startY = 0;
    var startHeight = 0;
    var lastY = 0;
    var lastTime = 0;
    var velocityY = 0;

    function getCollapsedHeight() {
      return getMobileCollapsedHeight();
    }

    function onStart(e) {
      if (window.innerWidth > 820) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      activePointerId = e.pointerId;
      dragging = true;
      moved = false;
      startY = e.clientY;
      lastY = startY;
      lastTime = Date.now();
      velocityY = 0;
      startHeight = sidebar.getBoundingClientRect().height;
      // 단순 클릭(탭)에서는 transition을 끄지 않도록, 실제 드래그 감지 시에만 is-dragging-sheet 부여
      if (typeof handleEl.setPointerCapture === "function") {
        try { handleEl.setPointerCapture(e.pointerId); } catch (err) {}
      }
    }

    function onMove(e) {
      if (!dragging || e.pointerId !== activePointerId) return;
      var curY = e.clientY;
      var deltaY = startY - curY; // 위로 드래그 시 양수
      if (!moved && Math.abs(deltaY) > 6) {
        moved = true;
        sidebar.classList.add("is-dragging-sheet");
      }
      if (!moved) return;

      if (e.cancelable) e.preventDefault();

      var now = Date.now();
      var dt = Math.max(1, now - lastTime);
      velocityY = (lastY - curY) / dt; // 양수: 위로 스와이프, 음수: 아래로 스와이프
      lastY = curY;
      lastTime = now;

      var minH = getCollapsedHeight();
      var maxH = Math.max(minH + 120, window.innerHeight - 62);
      var nextH = Math.max(minH, Math.min(maxH, startHeight + deltaY));

      if (nextH > minH + 8) {
        sidebar.classList.remove("is-collapsed", "is-dark-handle");
      } else {
        sidebar.classList.add("is-dark-handle");
      }
      sidebar.style.height = Math.round(nextH) + "px";
    }

    function onEnd(e) {
      if (!dragging || e.pointerId !== activePointerId) return;
      dragging = false;
      activePointerId = null;

      if (typeof handleEl.releasePointerCapture === "function") {
        try { handleEl.releasePointerCapture(e.pointerId); } catch (err) {}
      }

      // 단순 탭(클릭): transition이 켜진 상태 그대로 부드럽게 토글
      if (!moved) {
        var isCollapsed = sidebar.classList.contains("is-collapsed");
        setMobileSheetCollapsed(!isCollapsed);
        return;
      }

      // 드래그 종료 후 transition 복구 -> 다음 프레임에 스냅 애니메이션 실행
      var minH = getCollapsedHeight();
      var maxH = Math.max(minH + 120, window.innerHeight - 62);
      var curH = sidebar.getBoundingClientRect().height;
      var finalVelocity = velocityY;

      sidebar.classList.remove("is-dragging-sheet");
      void sidebar.offsetHeight;

      requestAnimationFrame(function () {
        // 빠르게 아래로 스와이프하거나 최소 높이에 가까우면 최소화(#rcSummaryBar만 표시)
        if (finalVelocity < -0.55 || curH <= minH + 55) {
          setMobileSheetCollapsed(true);
          return;
        }

        // 빠르게 위로 스와이프하면 최대 높이로 스냅
        if (finalVelocity > 0.55) {
          sidebar.classList.remove("is-collapsed");
          sidebar.style.height = Math.round(maxH) + "px";
          return;
        }

        // 그 외에는 사용자가 놓은 높이 그대로 유지
        sidebar.classList.remove("is-collapsed");
        sidebar.style.height = Math.round(Math.max(minH + 80, Math.min(maxH, curH))) + "px";
      });
    }

    handleEl.addEventListener("pointerdown", onStart);
    handleEl.addEventListener("pointermove", onMove);
    handleEl.addEventListener("pointerup", onEnd);
    handleEl.addEventListener("pointercancel", onEnd);
  }

  function bootstrap() {
    var ctx = global.RealCrewData.getLaunchContext();
    if (ctx.embedded) {
      document.body.classList.add("is-embedded");
    }

    // 2026-11-22: 직접 URL 진입 시 비로그인 상태이면 로그인 유도 오버레이 표시 (단, 공유 링크(?share=1)는 비로그인 뷰어 모드 허용)
    var isSharedEntry = !!(ctx.shareSpec && ctx.shareSpec.codes && ctx.shareSpec.codes.length > 0);
    if (!ctx.loginStatus && !isSharedEntry) {
      var gateEl = $("rcLoginGate");
      var loaderEl = $("rcLoading");
      if (loaderEl) loaderEl.style.display = "none";
      if (gateEl) gateEl.style.display = "flex";
      var loginBtn = $("btnRcGateLogin");
      if (loginBtn) {
        loginBtn.addEventListener("click", function () {
          try {
            localStorage.setItem("realplannerReturnAfterLogin", "1");
          } catch (e) {}
          if (ctx.embedded && window.parent && window.parent !== window) {
            window.parent.postMessage({ type: "closeRealPlannerModal" }, "*");
          } else {
            window.location.href = "../index.html?openLogin=1&returnTo=realplanner";
          }
        });
      }
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "realplannerReady" }, "*");
      }
      return;
    }

    if (isSharedEntry && !ctx.loginStatus) {
      state.viewerMode = true;
      document.body.classList.add("is-viewer-mode");
      var viewerBanner = $("rcViewerBanner");
      if (viewerBanner) viewerBanner.style.display = "flex";
      var viewerLoginBtn = $("btnViewerLogin");
      if (viewerLoginBtn) {
        viewerLoginBtn.addEventListener("click", function () {
          try {
            localStorage.setItem("realplannerReturnAfterLogin", "1");
            localStorage.setItem("realplannerReturnUrl", window.location.href);
          } catch (e) {}
          window.location.href = "../index.html?openLogin=1&returnTo=realplanner";
        });
      }
    }

    bindGlobalControls();
    renderSummary();

    global.RealCrewData.loadAll()
      .then(function () {
        global.RealCrewMap.init({
          onComplexClick: handleMapComplexClick,
          onBoxSelected: handleBoxSelected,
          onMapEmptyClick: function () {
            if (state.activeStopCode) {
              setFocusedStop(null, false);
            }
          }
        });

        // 2026-11-22: 공유 링크(?share=1) 복원 — 단지 순서, 체류시간/차량 옵션, 모드, 경로 100% 동일하게 재현
        if (isSharedEntry) {
          if (ctx.shareSpec.regionLabel) {
            var dynamicPageTitle = ctx.shareSpec.regionLabel + " 현장 답사 코스";
            document.title = dynamicPageTitle + " - 리얼랭커스";
            var ogTitleMeta = document.querySelector('meta[property="og:title"]');
            if (ogTitleMeta) ogTitleMeta.setAttribute("content", dynamicPageTitle);
          }
          state.dwellEnabled = ctx.shareSpec.dwellEnabled;
          state.carOver600Enabled = ctx.shareSpec.carOver600Enabled;
          var dwellChkEl = $("rcDwellCheckbox");
          if (dwellChkEl) dwellChkEl.checked = state.dwellEnabled;
          var carChkEl = $("rcCarOver600Checkbox");
          if (carChkEl) carChkEl.checked = state.carOver600Enabled;

          var restoredCourse = [];
          for (var si = 0; si < ctx.shareSpec.codes.length; si++) {
            var codeKey = ctx.shareSpec.codes[si];
            var foundCpx = global.RealCrewData.complexByCode[codeKey];
            if (foundCpx) restoredCourse.push(foundCpx);
          }
          if (restoredCourse.length > 0) {
            state.course = restoredCourse;
            state.mode = ctx.shareSpec.mode || "manual";
            $("rcModeHome").style.display = "none";
            $("rcWorkspace").style.display = "flex";
            setResetButtonsVisible(!state.viewerMode);
            updateModeUI();
            recalculateRoute();
            global.RealCrewMap.fitCourseBounds(state.course);
            if (state.viewerMode) {
              showToast("공유된 현장답사 코스입니다. (보기 전용)");
            } else {
              showToast("공유된 현장답사 코스를 불러왔습니다. (" + state.course.length + "개 단지)");
            }
          }
        } else if (ctx.startComplex) {
          var matched = null;
          if (ctx.startComplex.code && global.RealCrewData.complexByCode[ctx.startComplex.code]) {
            matched = global.RealCrewData.complexByCode[ctx.startComplex.code];
          }
          if (!matched && ctx.startComplex.lat && ctx.startComplex.lng) {
            var bestDist = 180;
            for (var sc = 0; sc < global.RealCrewData.complexes.length; sc++) {
              var cand = global.RealCrewData.complexes[sc];
              var d = global.RealCrewRoute.haversineMeters(ctx.startComplex.lat, ctx.startComplex.lng, cand.lat, cand.lng);
              if (d < bestDist && (!ctx.startComplex.name || cand.name === ctx.startComplex.name || d < 40)) {
                bestDist = d;
                matched = cand;
              }
            }
          }
          if (matched) {
            state.course = [matched];
            enterMode("manual");
            recalculateRoute();
            global.RealCrewMap.panToComplex(matched);
            showToast("① " + matched.name + "부터 시작합니다. 지도에서 다음 단지를 선택해 주세요.");
          }
          try {
            var rawCtx = sessionStorage.getItem("realplannerLaunchContext") || localStorage.getItem("realplannerLaunchContext");
            if (rawCtx) {
              var parsedCtx = JSON.parse(rawCtx);
              if (parsedCtx && parsedCtx.startComplex) {
                delete parsedCtx.startComplex;
                sessionStorage.setItem("realplannerLaunchContext", JSON.stringify(parsedCtx));
                localStorage.setItem("realplannerLaunchContext", JSON.stringify(parsedCtx));
              }
            }
          } catch (e) {}
        }

        var loader = $("rcLoading");
        if (loader) loader.style.display = "none";

        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: "realplannerReady" }, "*");
        }
      })
      .catch(function (err) {
        console.error("리얼플래너 초기화 오류:", err);
        var loader = $("rcLoading");
        if (loader) {
          loader.innerHTML =
            '<div style="text-align:center;padding:20px;">' +
              '<div style="font-size:15px;font-weight:700;color:#dc2626;margin-bottom:8px;">단지 데이터를 불러오지 못했습니다.</div>' +
              '<button type="button" onclick="location.reload()" style="padding:8px 16px;border:none;border-radius:8px;background:#E43B46;color:#fff;font-weight:700;cursor:pointer;">다시 시도</button>' +
            '</div>';
        }
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})(window);
