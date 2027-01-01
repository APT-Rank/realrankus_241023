/*
 * [RealRankus 업데이트 이력 (2026-12-15 ~ 2026-12-28)]
 * - 2026-12-27 ~ 2026-12-28: 단지 모달 즐겨찾기/알림 액션 및 전월 대비 변경 요약 연동, 내부 이동 sessionStorage 핸드오프(URL 파라미터 숨김), 기본 시작 지역/특정 단지 포커스 진입, 모바일 리얼플래너 iframe 연동(openRealPlannerWithCodes), 필터 뷰모드 잠금 적용
 * - 2026-12-18: guard slider, regions, cpx find_year, and naver resize with 2026-12-18 comments / serve local jQuery, guard aptrank/theme/price/complex3d errors, and catch SW rejections / Eliminate dong_filter flicker and add .stop() across jQuery UI animations
 * - 2026-12-19: Optimize dong_selector O(N), sort likes desc, keep report_banner 3rd, unify aptSearch template / Implement 3-tier responsive PC/narrow layout and fix #weight shadow z-index
 * - 2026-12-21: add buy/sell strategy report prototype and upgrade RealReport 2.0 (2026-12-20 ~ 2026-12-21) / guard early sort/board/cityclass/report calls and expand Safari error whitelist
 * - 2026-12-22: upgrade baseModal footer share/copy/kakao/camera icons to crisp SVGs
 * - 2026-12-23: Unify PC/mobile share sheet, redesign share buttons across all services, and add strategy presets / 동별 저평가 아파트 찾기 UX 개선 및 단축링크·OG 썸네일 공유 인프라 구축 / 고/저평가 진단 캡처 이미지에 저평가 TOP3 텍스트 포함 및 저장 파일명 개선 / unify baseModal share button across web/app/iOS/Android using RRShareHub / resolve share1Html ReferenceError, iOS regex lookbehind SyntaxError, and missing load guards
 * - 2026-12-24: Add dynamic 1200x630 OG card, thumbnail pill motion, and /a/ short URL for complex detail modal share
 * - 2026-12-25: fix recent search dedup/storage bugs and show 24h relative time + KST timestamp
 * - 2026-12-26: Style #baseModal cards flat with 3px radius, ShareHub header, and clean dividers / Show Rank only instead of total score in apartment share OG image / Upgrade modal snapshots with updated UI, 3x hi-res maps/charts, 5-row Price limit, flat header, and Price share outline / Refine Theme/Price/OP/RealRankus snapshots and unify Price/OP modal footer alignment / Composite dual radar/fly map card with Canvas 2D diagonal clip in baseModal snapshot / Update OP/Theme/Price snapshot labels, navy OP capture btn, clean dualMap capture, fix OP notice dismiss, unify noticeModal / Remove 3D floorplan test button from RealRankus notice modal / Unify all auxiliary/BIZ modals, add region snapshots, unify Price brand label, and fix notice cookies / add daily R2 complex price overlay, recent deals modal list, and admin-controlled auto push foundation / carry forward overlay monthly averages and fix pEnd off-by-one in price history summary / 상단 가격예측 배너 툴팁 래퍼·노출 트리거 연동 및 12시간 자동충전 안내 반영
 */
/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-07: open Price Prediction to all users and add slim AI forecast promo banner / add 5 non-honeycomb apartment facade patterns and single zero-flicker modal loader
 * - 2026-12-08: restore original parent/child loader flow with identical visual design / stabilize complex visit and like loading
 * - 2026-12-09: unify complex detail sections and fix chart loading animation / R2 cache architecture, immutable per-pyeong filter, area presets, and modal stability / manage error logs and harden login tracking
 * - 2026-12-10: delay promo strip until list loads, sync mobile filter heights, stack admin error details on mobile / guard offcanvas hide and map resize against uninitialized libraries / guard SDK/modal/login calls, recover empty profile cache, and add master email
 * - 2026-12-13: resolve chart/search bugs, guard CDN/SDK init, add local jQuery fallback and inline notices
 * - 2026-12-14: 최대 5단지 비교 UI 리팩토링, 이미지 캡쳐 및 단축 URL(/c/{id}) OG 공유 추가 / 리얼플래너·레이더맵·fly맵·가격예측 공용 단축 URL + 동적 OG(30일 자동삭제) + 진행률 Pill 공유 확장 / 가격예측 단축 공유 링크(/p/{id}, ?predCode=) 복원 시 launchPricePredictionModal 직접 호출 및 평형 매칭 수정 / 단지비교 공유 링크 진입 시 무한로딩 방지 다단계 Failsafe 및 재시도 UI 추가
 */
/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-09)]
 * - 2026-12-02: 단일 데이터셋 그라데이션 가격 차트 리디자인 및 Chart.js 3.9.1 업그레이드 / 실거래가/주택 테이블 리디자인(가격예측 컬럼 추가) 및 로그인 모달 z-index 수정 / 가격예측 모달(BIZ+GLI+Macro 엔진, 3D 임베드, Worker 보안 게이트웨이) 연동 추가 / 2026년 12월 업데이트 반영 및 가격예측 모달·차트 애니메이션 개선 / 가격예측 모달 모바일 UI, LOOCV·1년 백테스트, 3D 뷰 초기화 및 차트 애니메이션 개선 / 가격예측 준비중 게이트, 폰트 체계 정리, baseModal 톤앤매너 통일 및 차트 라벨 가림 수정 / 가격예측 허용 이메일 추가 및 캐시부스트 갱신
 * - 2026-12-03: 가격예측 공개 출시(Firebase 조회권, R2 카카오 이미지 카드 공유, 다크 CTA 배너) / baseModal 하단 버튼 간격 및 우측 원형 아이콘 디자인 통일
 * - 2026-12-07: 가격예측 전체 사용자 공개 및 메인 프로모션 배너 추가 / 로그인 세션 검증 보강
 * - 2026-12-08: 단지 방문자 및 좋아요 로딩 안정화 / 소셜 로그인 콜백 안정화
 * - 2026-12-09: complex_detail_sections.js 공용화 적용 / IndexedDB 제거 및 R2 커스텀 도메인(data.realrankus.com) HTTP 캐시, 메모리 LRU 캐시, 인접 지역 프리패치 적용 / updateTable O(N^2) DOM 루프 제거 및 load_parrtnership 비동기화 / 모달 닫힘 후 showDetail 순차 실행으로 차트/백드롭 경합 제거 / 평형 필터 10/20/30/40/전체 프리셋 추가
 */
var isEn = (typeof isEn !== "undefined")
  ? !!isEn
  : ((typeof window !== "undefined" && window.LANG === "en") || (location.pathname || "").toLowerCase().indexOf("/en") === 0);

var formatOptionDate = (dateStr) => {
  if (!dateStr || dateStr.length < 6) return dateStr;
  var year = dateStr.substr(2, 2);
  var monthNum = dateStr.substr(4, 2);
  var months = {
    "01": "Jan", "02": "Feb", "03": "Mar", "04": "Apr",
    "05": "May", "06": "Jun", "07": "Jul", "08": "Aug",
    "09": "Sep", "10": "Oct", "11": "Nov", "12": "Dec"
  };
  if (isEn) {
    var monthName = months[monthNum] || monthNum;
    return monthName + " '" + year;
  } else {
    return "'" + year + "." + monthNum;
  }
};

var getGunguText = (name, val) => {
  if (val === "1000000000_Korea") return tSafe("ui.supply_pop_jobs", name);
  if (val === "Living_Top300") return tSafe("ui.top300_living", name);
  if (val === "Trans_Top300") return tSafe("ui.top300_transport", name);
  if (val === "Infra_Top300") return tSafe("ui.top300_infra", name);
  if (val === "Edu_Top300") return tSafe("ui.top300_edu", name);
  if (val === "Balanced_Top300") return tSafe("ui.top300_balanced", name);

  if (!isEn) return name;

  var key = "ui.regions.gungu." + val;
  var translated = tSafe(key, null);
  if (translated) return translated;

  var parts = val.split("_");
  if (parts.length >= 4 && name.indexOf(' ') !== -1) {
    var korParts = name.split(' ');
    if (korParts.length >= 2) {
      var cityEng = parts[2].charAt(0).toUpperCase() + parts[2].slice(1);
      var distEng = parts[3].charAt(0).toUpperCase() + parts[3].slice(1);

      var citySuffix = '';
      if (korParts[0].endsWith('시')) citySuffix = '-si';
      else if (korParts[0].endsWith('군')) citySuffix = '-gun';
      else if (korParts[0].endsWith('구')) citySuffix = '-gu';

      var distSuffix = '';
      if (korParts[1].endsWith('구')) distSuffix = '-gu';
      else if (korParts[1].endsWith('군')) distSuffix = '-gun';
      else if (korParts[1].endsWith('시')) distSuffix = '-si';

      return cityEng + citySuffix + ' ' + distEng + distSuffix;
    }
  }

  var engBase = parts[parts.length - 1];

  if (engBase === "Gijangn") engBase = "Gijang";
  if (engBase === "Namyangju") engBase = "Namyangju";
  if (engBase === "Yeongsut") engBase = "Yeonsu";

  if (name.endsWith("구")) {
    return engBase + "-gu";
  } else if (name.endsWith("군")) {
    return engBase + "-gun";
  } else if (name.endsWith("시")) {
    return engBase + "-si";
  }
  return engBase;
};

/**
 * @function getRegionNameFromLink
 * @description 연결명(예: "1168000000_Seoul_Gangnam")을 "_"로 분할한 뒤 두 번째 단어부터 끝까지 공백(" ")으로 연결하여 반환합니다.
 * @param {string} val - 연결명 코드
 * @returns {string} 변환된 영문 지역명
 */
var getRegionNameFromLink = (val) => {
  if (!val) return "";
  var parts = val.split("_");
  if (parts.length >= 2) {
    return parts.slice(1).join(" ");
  }
  return val;
};

var exchange_rate = 1500; // 1억 KRW 당 USD 환산값 (예시: 1500M KRW = 1M USD)

// 수정일: 2026-10-03 — 10월 데이터 공개에 맞춰 분석 기준월과 초기 선택월을 갱신했습니다.
/** @type {string} 데이터 분석 기준월 (수동 업데이트 대상) */
var thisMonth = "202612"; //수정
/** @type {string} 사용자가 현재 화면에서 선택하여 보고 있는 분석 대상 월 */
var selectedMonth = "202612"; //수정
/** @type {string} 로컬 캐싱용 IndexedDB 데이터베이스 버전명 */
var DB_Date = "202612_01"; //수정
/** @type {string} 선택된 상위 행정구역 시/도 (예: "Seoul") */
var selectedRegion = "Seoul";
/** @type {string} 선택된 하위 행정구역 시/군/구 코드 및 명칭 (예: "1168000000_Seoul_Gangnam") */
var selectedSubRegion = "1168000000_Seoul_Gangnam";
/** @type {string} 사용자가 리스트나 검색을 통해 최종 선택한 단지명 또는 코드 */
var selectedComplex = "";
/** @type {string} 통합검색 시 적용되는 기본 검색 타입 ("global" 또는 "local") */
var searchType = "global";
/** @type {string} JSON 파일 변경 시 브라우저 캐싱을 무력화하기 위한 버전 쿼리 스트링 */
var update_ver = "?v=1.22";

/** @type {string} 접속 로그 측정을 위한 페이지 식별 명칭 */
var pageName = "aptrank"; //20231020

/** @type {string} 현재 선택된 상위 지역의 한글/영문 이름 저장 */
var regionName = "";
/** @type {number} 현재 구역 내 단지들의 입지 총합 점수 누적값 (평균 계산용) */
var valueSum = 0;
/** @type {number} 현재 구역 내 단지들의 주거총점 누적값 (평균 계산용) */
var livingSum = 0;
/** @type {number} 현재 구역 내 단지들의 교통총점 누적값 (평균 계산용) */
var transportSum = 0;
/** @type {number} 현재 구역 내 단지들의 인프라총점 누적값 (평균 계산용) */
var infraSum = 0;
/** @type {number} 현재 구역 내 단지들의 학군(교육)총점 누적값 (평균 계산용) */
var eduSum = 0;

/** @type {number} 전국 시도 테이블의 입지총합 점수 누적값 (전국 평균 계산용) */
var regValueSum = 0;
/** @type {number} 전국 시도 테이블의 지역구공급총점 누적값 (전국 평균 계산용) */
var regSupplySum = 0;
/** @type {number} 전국 시도 테이블의 인구총점 누적값 (전국 평균 계산용) */
var regPopSum = 0;
/** @type {number} 전국 시도 테이블의 일자리총점 누적값 (전국 평균 계산용) */
var regJobSum = 0;
/** @type {string} 특정 시도의 아파트 보기 연계 링크 정보 */
var linked = "";
/** @type {string} 시도 코드를 매핑하여 보관할 임시 변수 */
var regionValue = "";

/** @type {number} 현재 목록에 표시 중인 아파트 단지 또는 시도의 총 개수 */
var itemNum = 0;
/** @type {Object|string} 현재 로드된 지역구의 아파트 단지 목록 원본 JSON 데이터 */
var aptData = "";
/** @type {Object|string} 정렬이나 필터링 전의 원본 아파트 목록 데이터 복사본 */
var aptData_original = "";
/** @type {Object|string} 정렬/필터링 조건이 적용된 결과 아파트 목록 데이터 */
var sortData = "";
/** @type {number} 이전 단계에서 계산된 점수 보관용 임시 변수 */
var prevValue = 0;
/** @type {Object|string} 전국 지자체(시도) 비교 테이블 원본 JSON 데이터 */
var regData = "";
/** @type {Object|string} 정렬/필터링이 적용된 전국 지자체 비교 테이블 데이터 */
var regSortData = "";
/** @type {Object|string} 광고 정보 보관 객체 */
var adData = "";
/** @type {string} 리스트 목록 최하단의 여백 높이 지정 스타일값 */
var blank_height = "3em";

/** @type {Array} 내부 실거래 검색용 색인 캐시 리스트 */
var internalSearching = [];

/** @type {number} 모달창 오픈 여부 및 인덱스 관리 상태값 (0: 닫힘) */
var modalState = 0;
/** @type {number} 통합검색창 활성화 상태값 (0: 비활성, 1: 활성) */
var searchState = 0;
/** @type {Array} 다중 팝업 히스토리 관리를 위한 스택 배열 */
var popupHistory = [];

/** @type {boolean} 앱 진입 시 공지 팝업 노출 여부 제어 */
var startNotice = false;
/** @type {boolean} 공지사항 모달 활성화 여부 */
var noticePop = false;
/** @type {boolean} 정렬 옵션 팝업 활성화 여부 */
var sortingPop = false;
/** @type {string} 정렬 팝업의 항시 노출 옵션 ("on" 또는 "off") */
var alwaysSortingPop = "on";
/** @type {boolean} 지역 선택 팝업 오픈 상태 제어 플래그 */
var regionSelection = false;

/** @type {string} 이전에 선택된 단지 검색코드 */
var prev_selection = "";
/** @type {string} 현재 선택된 단지 검색코드 */
var current_selection = "";
/** @type {string} 현재 선택하여 보고 있는 단지명 */
var current_apt_name = "";
/** @type {Object} 통합검색용 키워드 매핑 데이터 */
var searchingData = {};
/** @type {Object} IndexedDB 저장 및 검증용 임시 데이터 객체 */
var indexedDB_data = {};

/** @type {string|null} 로컬 스토리지에 저장된 마지막 선택 시도 */
var lastRegion = localStorage.getItem("lastRegion");
/** @type {string|null} 로컬 스토리지에 저장된 마지막 선택 군구 */
var lastSubRegion = localStorage.getItem("lastSubRegion");
/** @type {string|null} 로컬 스토리지에 저장된 마지막 선택 조회 월 */
var lastMonth = localStorage.getItem("lastMonth");
/** @type {string|null} 로컬 스토리지에 저장된 최종 공지 알림 일시 */
var lastNoticed = localStorage.getItem("lastNoticed");

/** @type {Array} 상세 팝업의 현재 평형별 역사 실거래 매매가 목록 */
var sales_history_price = [];
/** @type {Array} 상세 팝업의 역사 실거래 매매 거래 일자 목록 */
var sales_history_date = [];
/** @type {Array} 생성된 실거래가 ChartJS 인스턴스 참조 보관용 배열 */
var priceCharts = [];
/** @type {Object.<number, boolean>} 2026-12-02: 평형별 매매가변동 차트 개별 지연 렌더링 완료 맵 */
var priceChartsRenderedMap = {};
/** @type {{sVal: number, eVal: number}} 2026-12-02: 현재 선택된 매매가변동 차트 기간 인덱스 */
var priceChartsRange = { sVal: 0, eVal: 0 };
/** @type {Array} 현재 구역 내의 모든 고유 법정동 목록 및 인덱스 매핑 정보 */
var dongDB = [];
/** @type {string} 현재 선택된 모바일 또는 오프캔버스 메뉴 식별자 */
var currentMenu = "";
/** @type {Array} 맵 화면 렌더링 범위 내에 존재하는 마커 노출 아파트 단지 배열 */
var show_up_complexs = [];
/** @type {string} 모바일에서의 현재 보기 모드 ("map" 또는 "list") */
var mobile_mode = "map";

/** @type {string} 복사 이벤트 성공 시 출력하는 팝업 메시지 내용 */
var popMsg = "클립보드에 복사되었습니다.";

/** @type {Date} 기준이 되는 현재 시간 객체 */
var today = new Date();
/** @type {number} 현재 연도 (YYYY) */
var today_year = today.getFullYear();
/** @type {string} 현재 월 (MM, 2자리) */
var today_month = dateReturn(today.getMonth() + 1);
/** @type {string} 현재 일 (DD, 2자리) */
var today_day = dateReturn(today.getDate());
/** @type {number} 현재 날짜의 숫자 표현식 (YYYYMMDD) */
var today_num = Number("" + today_year + today_month + today_day);
/** @type {string} 현재 날짜의 대시 구분 문자열 표현 (YYYY-MM-DD) */
var today_str = today_year + "-" + today_month + "-" + today_day;

/** @type {number} 최근 방문객 집계 기준일 간격 (30일) */
var ago_days = 30; //최근 30일 동안의 방문자 수만 합침
/** @type {number} 30일 전 날짜의 밀리초 타임스탬프 */
var days_ago_raw = today.setDate(today.getDate() - ago_days);
/** @type {Date} 30일 전 날짜 객체 */
var days_ago = new Date(days_ago_raw);
/** @type {number} 30일 전 연도 */
var days_ago_year = days_ago.getFullYear();
/** @type {string} 30일 전 월 */
var days_ago_month = dateReturn(days_ago.getMonth() + 1);
/** @type {string} 30일 전 일 */
var days_ago_day = dateReturn(days_ago.getDate());
/** @type {number} 30일 전 날짜의 숫자 표현식 (YYYYMMDD) */
var days_ago_num = Number("" + days_ago_year + days_ago_month + days_ago_day);

/** @type {number} 실거래 데이터 조회의 분석 유효 연한 범위 (2년) */
var ago_years = 2; //최근 2년간의 실거래가만으로 필터링 함
/** @type {number} 2년 전 1일의 밀리초 타임스탬프 (오늘 기준 보정) */
var years_ago_raw = today.setFullYear(today.getFullYear() - ago_years);
years_ago_raw = today.setDate(1);
/** @type {Date} 2년 전 날짜 객체 */
var years_ago = new Date(years_ago_raw);
/** @type {number} 2년 전 연도 */
var years_ago_year = years_ago.getFullYear();
/** @type {string} 2년 전 월 */
var years_ago_month = dateReturn(years_ago.getMonth() + 2);
/** @type {string} 2년 전 일 */
var years_ago_day = dateReturn(years_ago.getDate());
/** @type {number} 2년 전 날짜의 숫자 표현식 (YYYYMMDD) */
var years_ago_num = Number("" + years_ago_year + years_ago_month + years_ago_day);

/** @type {Array} 팝업 히스토리 상태 백업 리스트 */
var pop_state = [];

/** @type {boolean} 지도로부터 탐색해 들어온 유입 경로인지 식별하는 플래그 */
var come_from_map = false;
/** @type {Array} 사용자의 최근 검색 단지 기록 저장 배열 */
var recent_search = [];

/** @type {boolean} 평형/가격 필터링 UI 패널이 노출된 상태인지 나타내는 플래그 */
var filter_ui = false;

/** @type {string} 현재 상세 진단 모달에서 열고 있는 단지명 */
let detail_complex = "";
/** @type {string} 현재 상세 진단 모달에서 열고 있는 단지의 고유 검색코드 */
let detail_searchCode = "";

/**
 * @function dateReturn
 * @description 10 미만의 숫자에 앞자리 '0'을 붙여 2자리 문자열로 반환하는 포맷팅 함수.
 * @param {number} n - 입력 숫자
 * @returns {string} 2자리 포맷의 문자열 (예: 9 -> '09')
 */
function dateReturn(n) {
  return n < 10 ? "0" + n : n;
}

var nativeAppReadyNotified = false;

function notifyNativeLoadingState() {
  if (!window.Android || typeof window.Android.setLoadingState !== "function") return;
  var hasLoadedBefore = false;
  try {
    hasLoadedBefore = localStorage.getItem("realrankus.initialDataLoaded") === "true" ||
      localStorage.getItem("lastRegion") !== null ||
      localStorage.getItem("recentSearch") !== null;
  } catch (error) {
    console.warn("Unable to read native loading state", error);
  }
  window.Android.setLoadingState(hasLoadedBefore ? "update" : "initial", !!isEn);
}

function notifyNativeAppReady() {
  if (nativeAppReadyNotified) return;
  nativeAppReadyNotified = true;
  try {
    localStorage.setItem("realrankus.initialDataLoaded", "true");
  } catch (error) {
    console.warn("Unable to persist initial data state", error);
  }
  if (window.Android && typeof window.Android.onAppReady === "function") {
    window.Android.onAppReady();
  }
}

function notifyNativeAppLoadFailed() {
  if (window.Android && typeof window.Android.onAppLoadFailed === "function") {
    window.Android.onAppLoadFailed();
  }
}

/**
 * @description 페이지 로드가 완료되었을 때 실행되는 초기화 이벤트 핸들러.
 * Kakao SDK 초기화, URL 파라미터(apt, reg, sub, mon, complex, sort, cpx) 분석 및 상태 복원,
 * IndexedDB를 통한 로컬 데이터 캐싱 및 지도/마커 초기 렌더링, 모달 여닫기 이벤트 감지 등을 수행합니다.
 */
/*
 * [오류] Android 모바일 웹 등에서 jQuery 미로드 시 app_main_lang.js:341에서 ReferenceError($ is not defined) 발생
 * [개선방안] jQuery 로컬 직접 로드 전환과 함께 최상위 $(document).ready 호출을 typeof $ === "function"으로 가드
 */
if (typeof $ === "function") {
$(document).ready(function () {
  notifyNativeLoadingState();
  $(document).on("ajaxError.nativeStartup", function (_event, _xhr, settings) {
    if (nativeAppReadyNotified || !settings || !/Searching_list|region_map/.test(settings.url || "")) return;
    notifyNativeAppLoadFailed();
  });

  if (typeof Kakao !== "undefined" && Kakao && typeof Kakao.init === "function") {
    try {
      if (typeof Kakao.isInitialized !== "function" || !Kakao.isInitialized()) {
        Kakao.init(kakaoKey);
      }
    } catch (e) {
      console.warn("Kakao.init failed", e);
    }
  }

  countUp(pageName);

  var option = "";
  // 2026-12-18: [원인] menu_select_box.js 로드 실패 시 regions 미정의로 ReferenceError 발생 -> [개선] regions 배열 존재 여부 가드 추가
  if (typeof regions !== "undefined" && Array.isArray(regions)) {
    for (i = 0; i < regions.length; i++) {
      var sidoVal = regions[i][1];
      var sidoText = tSafe("ui.regions." + sidoVal, regions[i][0]);
      option += `<option value='${sidoVal}'>${sidoText}</option>`;
    }
  }
  $("#sido").html(option);
  alwaysSortingPop = localStorage.getItem("lastSortingPop");


  recent_search = JSON.parse(localStorage.getItem("recentSearch"));
  if (recent_search == null) {
    recent_search = [];
  }

  const url = new URL(window.location.href);
  const urlParams = url.searchParams;
  if (urlParams.has("apt")) {
    metatag_apt_name = urlParams.get("apt");
    main_title = "'" + metatag_apt_name + "'" + " 입지분석, 시세, 실거래가 | 표준화된 리얼랭커스 입지분석";
    $(document).attr("title", main_title);
    $("meta[property='og\\:title']").attr("content", main_title);
    $("meta[property='og\\:url']").attr("content", url);

    meta_description = "'" + metatag_apt_name + "'" + "의 주거, 교통, 인프라, 교육 환경 분석 정보를 데이터로 확인하세요.";
    $("meta[property='og\\:description']").attr("content", meta_description);
    $("meta[property='og\\:site_name']").attr("content", "리얼랭커스");

    $("meta[name='twitter\\:card']").attr("content", "summary");
    $("meta[name='twitter\\:url']").attr("content", url);
    $("meta[name='twitter\\:title']").attr("content", main_title);
    $("meta[name='twitter\\:description']").attr("content", meta_description);
  }

  // 2026-12-28: 내부 이동(즐겨찾기/내 활동)은 URL 파라미터 노출 없이 sessionStorage 핸드오프로 수신
  var rrNavTarget = null;
  try {
    var navRaw = sessionStorage.getItem("rr_nav_target_v1");
    if (navRaw) {
      sessionStorage.removeItem("rr_nav_target_v1");
      var navParsed = JSON.parse(navRaw);
      if (navParsed && navParsed.reg && navParsed.sub) {
        rrNavTarget = navParsed;
      }
    }
  } catch (_) {}

  // 2026-12-28: 서브 서비스 즐겨찾기 관리에서 '단지 비교'로 넘어온 경우 비교함 모달 자동 오픈
  try {
    var wantsCompareFav = sessionStorage.getItem("rr_open_compare_fav_v1") === "1" || urlParams.get("openCompareFav") === "1";
    if (wantsCompareFav) {
      sessionStorage.removeItem("rr_open_compare_fav_v1");
      setTimeout(function () {
        try {
          var cartRaw = localStorage.getItem("realrankus.compareCart.v1");
          var cartParsed = cartRaw ? JSON.parse(cartRaw) : null;
          var cartSlots = cartParsed && Array.isArray(cartParsed.slots) ? cartParsed.slots : [];
          if (cartSlots.length > 0 && typeof window.openCompareWithSlots === "function") {
            window.openCompareWithSlots(cartSlots);
          }
        } catch (_) {}
      }, 900);
    }
  } catch (_) {}

  // 2026-12-28: 랭커스톡 푸시 진입(?openTalk=1) 예약 및 기본 시작 지역(homeRegion) 우선 적용
  if (urlParams.get("openTalk") === "1" || (rrNavTarget && rrNavTarget.openTalk)) {
    window._rrPendingOpenTalkOnce = true;
  }
  var rrHomeRegion = null;
  if (!rrNavTarget && !urlParams.has("reg") && !urlParams.has("sub") && !urlParams.has("cpx") && !urlParams.has("code") && !window.__SHARED_APT__ && !window.__SHARED_GLI__) {
    try {
      var hrRaw = localStorage.getItem("rr_home_region_v1");
      if (hrRaw) {
        var hrParsed = JSON.parse(hrRaw);
        if (hrParsed && hrParsed.enabled && hrParsed.reg && hrParsed.sub) {
          rrHomeRegion = hrParsed;
        }
      }
    } catch (_) {}
  }

  if (rrNavTarget && rrNavTarget.reg) {
    selectedRegion = rrNavTarget.reg;
  } else if (urlParams.has("reg")) {
    selectedRegion = urlParams.get("reg");
  } else if (window.__SHARED_APT__ && window.__SHARED_APT__.reg) {
    selectedRegion = String(window.__SHARED_APT__.reg);
  } else if (window.__SHARED_GLI__ && window.__SHARED_GLI__.reg) {
    selectedRegion = String(window.__SHARED_GLI__.reg);
  } else if (rrHomeRegion && rrHomeRegion.reg) {
    selectedRegion = rrHomeRegion.reg;
  } else if (lastRegion != null) {
    selectedRegion = lastRegion;
  }

  if (rrNavTarget && rrNavTarget.sub) {
    selectedSubRegion = rrNavTarget.sub;
    if (rrNavTarget.code) {
      searched_code = String(rrNavTarget.code);
      searched_region = String(rrNavTarget.sub);
    }
  } else if (urlParams.has("sub")) {
    selectedSubRegion = urlParams.get("sub");
  } else if (window.__SHARED_APT__ && window.__SHARED_APT__.sub) {
    selectedSubRegion = String(window.__SHARED_APT__.sub);
  } else if (window.__SHARED_GLI__ && window.__SHARED_GLI__.sub) {
    selectedSubRegion = String(window.__SHARED_GLI__.sub);
  } else if (rrHomeRegion && rrHomeRegion.sub) {
    selectedSubRegion = rrHomeRegion.sub;
    if (rrHomeRegion.complexEnabled && rrHomeRegion.complexCode) {
      searched_code = String(rrHomeRegion.complexCode);
      searched_region = String(rrHomeRegion.sub);
      window._rrHomeFocusOnlyOnce = true;
    }
  } else if (lastSubRegion != null) {
    selectedSubRegion = lastSubRegion;
  }

  // 2026-12-23: 동별 고/저평가 아파트 분석 단축 공유 링크(/g/{id} -> window.__SHARED_GLI__) 또는 ?gliDong= 딥링크 예약
  if (!window._sharedGliHandled) {
    var spGli = (window.__SHARED_GLI__ && (window.__SHARED_GLI__.sub || window.__SHARED_GLI__.dong)) ? window.__SHARED_GLI__ : null;
    if (!spGli && urlParams.has("gliDong")) {
      spGli = {
        reg: urlParams.get("reg") || selectedRegion,
        sub: urlParams.get("sub") || selectedSubRegion,
        dong: urlParams.get("gliDong") || ""
      };
    }
    if (spGli) {
      window._sharedGliHandled = true;
      window.__pendingShortGli = {
        reg: String(spGli.reg || selectedRegion || ""),
        sub: String(spGli.sub || selectedSubRegion || ""),
        dong: String(spGli.dong || "")
      };
    }
  }

  if (urlParams.has("mon")) {
    selectedMonth = urlParams.get("mon");
  } else if (window.__SHARED_APT__ && window.__SHARED_APT__.mon) {
    selectedMonth = String(window.__SHARED_APT__.mon);
  } else if (lastMonth != null) {
    selectedMonth = lastMonth;
  }

  if (urlParams.has("complex")) {
    selectedComplex = urlParams.get("complex");
  } else if (window.__SHARED_APT__ && window.__SHARED_APT__.complex != null) {
    selectedComplex = String(window.__SHARED_APT__.complex);
  }

  if (urlParams.has("sort")) {
    sortSelection = urlParams.get("sort");
  } else if (typeof initSorting === "function") {
    initSorting();
  }

  // 2026-12-28: 즐겨찾기, 내 활동, 실거래/랭커스톡 알림 딥링크(?reg=...&sub=...&code=검색코드&focus=price) 진입 시 해당 단지 자동 오픈 + 주소창 파라미터 정리
  if (urlParams.has("code") && !urlParams.has("cpx")) {
    var directCode = String(urlParams.get("code") || "").trim();
    if (directCode && selectedSubRegion) {
      searched_code = directCode;
      searched_region = selectedSubRegion;
    }
  }
  try {
    var focusParam = String(urlParams.get("focus") || "").trim().toLowerCase();
    var decodedHash = decodeURIComponent(window.location.hash || "").trim();
    if (focusParam === "price" || decodedHash === "#실거래") {
      window._rrPendingBaseModalFocus = "price";
    }
  } catch (_) {}
  if (window.location.search && (urlParams.has("code") || urlParams.has("reg") || urlParams.has("sub") || urlParams.has("openTalk") || urlParams.has("from") || urlParams.has("focus"))) {
    setTimeout(function () {
      try {
        if (window.history && typeof window.history.replaceState === "function") {
          window.history.replaceState(window.history.state, "", window.location.pathname || "/");
        }
      } catch (_) {}
    }, 350);
  }

  if (urlParams.has("cpx")) {
    infoText = urlParams.get("cpx");
    region_code = infoText.substr(0, 4);
    year_code = infoText.substr(4, 1);
    month_code = infoText.substr(5, 1);
    complex_code = infoText.substr(6, 3);

    if (typeof codeMap !== "undefined" && Array.isArray(codeMap)) {
      for (var i = 0; i < codeMap.length; i++) {
        if (codeMap[i][0] == region_code) {
          selectedRegion = codeMap[i][1];
          selectedSubRegion = codeMap[i][2];
          break;
        }
      }
    }
    // 2026-12-18: [원인] 잘못된/만료된 ?cpx 단축코드 진입 시 yearMap/monthMap 미매칭으로 find_year 미선언 ReferenceError 발생 -> [개선] 기본 빈 문자열 초기화 및 매칭 시에만 selectedMonth 갱신
    var find_year = "";
    var find_month = "";
    if (typeof yearMap !== "undefined" && Array.isArray(yearMap)) {
      for (var i = 0; i < yearMap.length; i++) {
        if (yearMap[i][0] == year_code) {
          find_year = yearMap[i][1];
          break;
        }
      }
    }
    if (typeof monthMap !== "undefined" && Array.isArray(monthMap)) {
      for (var i = 0; i < monthMap.length; i++) {
        if (monthMap[i][0] == month_code) {
          find_month = monthMap[i][1];
          break;
        }
      }
    }
    if (find_year && find_month) {
      selectedMonth = find_year + find_month;
    }
    if (complex_code == "") {
      selectedComplex = complex_code;
    } else {
      selectedComplex = Number(complex_code).toString();
    }
  }
  // 2026-12-27: 과거 월 ?cpx= 단축링크(예: 전월 sURL ggicck049) 진입 시 최신 월(thisMonth) 동일 검색코드 단지로 자동 업그레이드 예약
  var _legacyCpxUpgrade = null;
  if (
    urlParams.has("cpx") &&
    selectedMonth &&
    String(selectedMonth) !== String(thisMonth) &&
    selectedComplex !== "" &&
    !isNaN(Number(selectedComplex))
  ) {
    _legacyCpxUpgrade = {
      oldMonth: String(selectedMonth),
      region: String(selectedSubRegion || ""),
      oldIndex: Number(selectedComplex)
    };
  }
  // 2026-10-23: cpx 없이 ?reg= 로 진입 시 lastRegion이 URL reg를 덮어쓰던 버그 제거 (lastRegion 폴백은 위 reg 처리에서 이미 수행)

  var resolvedInitial = resolveMainRegion(selectedRegion, selectedSubRegion);
  selectedRegion = resolvedInitial.reg;
  selectedSubRegion = resolvedInitial.sub;
  if (_legacyCpxUpgrade) {
    _legacyCpxUpgrade.region = selectedSubRegion;
  }

  $("#month").val(selectedMonth).prop("selected", true);
  $("#sido").val(selectedRegion).prop("selected", true);
  $("#gungu").val(selectedSubRegion).prop("selected", true);
  regionName = $("#sido option:selected").val();

  $("#dataList").html("");
  month = selectedMonth;

  $("body").append(
    `<div id='pageLoadingBack'><div class='spinner-grow text-pageLoading' role='status'></div><div style='font-size: 0.85em; color: white'><br>${tSafe("ui.loading_rank", "단지별 랭크를 계산하고 있어요!")}<br><br><div id='loading_reload' onClick='resetReload()'>${tSafe("ui.loading_retry", "로딩이 길다면 여기를 눌러 다시 불러오기!!")}</div></div></div>`,
  );

  if (isEn) {
    searching_url = pathPrefix + selectedMonth + "/Searching_list_EN.json" + update_ver;
    DB_Date = DB_Date + "_EN";
  } else {
    searching_url = pathPrefix + selectedMonth + "/Searching_list.json" + update_ver;
  }
  region_url = pathPrefix + selectedMonth + "/region_map.json?v=2.0" + update_ver;

  // 수정일: 2026-10-26 — URL 목적지가 없으면 마지막 지도 상태를 저장 지역보다 우선 복원합니다.
  function restoreSavedMapViewport() {
    const hasUrlTarget = urlParams.has("cpx") || urlParams.has("reg") || urlParams.has("sub") || urlParams.has("apt") || urlParams.has("complex") || !!window.__SHARED_APT__ || !!window.__SHARED_GLI__;
    const savedLat = localStorage.getItem("lastMapLat");
    const savedLng = localStorage.getItem("lastMapLng");
    if (hasUrlTarget || !savedLat || !savedLng) return;
    come_from_map = true;
    if (lastRegion) return;

    const closestRegion = findClosestRegion(parseFloat(savedLat), parseFloat(savedLng));
    if (!closestRegion) return;
    const targetCode = String(closestRegion["법정동코드"]);
    for (let i = 0; i < codeMap.length; i++) {
      if (!codeMap[i][2].startsWith(targetCode)) continue;
      selectedRegion = codeMap[i][1];
      selectedSubRegion = codeMap[i][2];
      $("#sido").val(selectedRegion).prop("selected", true);
      break;
    }
  }

  // 2026-12-09: R2 커스텀 도메인(data.realrankus.com) 우선 조회 + 과거 월 GitHub 자동 폴백 + 메모리 LRU 캐시
  // 2026-12-26: 최신 월(thisMonth) 조회 시 R2 일간 실거래 오버레이(price/overlay/{region}.json) 병렬 병합 추가
  var R2_MONTHLY_DATA_BASE = "https://data.realrankus.com/data/monthly";
  var R2_PRICE_OVERLAY_BASE = "https://data.realrankus.com/price/overlay";
  var REGION_LRU_MAX = 25;
  var _regionDataCache = window._rrRegionDataCache || (window._rrRegionDataCache = new Map());
  var _regionInFlightMap = window._rrRegionInFlightMap || (window._rrRegionInFlightMap = new Map());
  var _partnershipLoadedOnce = false;

  function fetchDailyOverlaySafe(region) {
    if (!region || !/^\d{10}_/.test(String(region))) return Promise.resolve(null);
    var cacheBucket = Math.floor(Date.now() / 600000);
    var url = R2_PRICE_OVERLAY_BASE + "/" + region + ".json?t=" + cacheBucket;
    return fetch(url, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .catch(function () {
        return null;
      });
  }

  function parseSalesEntryDateNum(entry) {
    if (!entry || entry === "거래 정보 없음") return 0;
    var m = String(entry).match(/\((\d{4})-(\d{2})-(\d{2})\)/);
    if (!m) return 0;
    return Number(m[1] + m[2] + m[3]) || 0;
  }

  function parseLastSalesDateNum(lastSalesStr, fallbackDateNum) {
    var parts = String(lastSalesStr || "").split(",");
    var dStr = String(parts[0] || "").trim();
    var m = dStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) {
      var n = Number(m[1] + m[2] + m[3]);
      if (n > 18000101) return n;
    }
    var fb = Number(fallbackDateNum || 0);
    return fb > 18000101 ? fb : 0;
  }

  function parseRentEokFromEntry(entry) {
    if (!entry || entry === "거래 정보 없음") return 0;
    var m = String(entry).match(/^([\d.]+)억/);
    return m ? Number(m[1]) || 0 : 0;
  }

  function applyDailyPriceOverlay(monthlyJson, overlayJson) {
    if (
      !monthlyJson ||
      !Array.isArray(monthlyJson.data) ||
      !overlayJson ||
      !overlayJson.complexes ||
      typeof overlayJson.complexes !== "object"
    ) {
      return monthlyJson;
    }

    var complexesMap = overlayJson.complexes;
    var overlayUpdatedAt = String(overlayJson.updatedAt || "");

    for (var i = 0; i < monthlyJson.data.length; i++) {
      var item = monthlyJson.data[i];
      if (!item) continue;
      var code = String(item["검색코드"] || "").replace(/\.0$/, "").trim();
      if (!code) continue;
      var ov = complexesMap[code];
      if (!ov) continue;

      if (Array.isArray(ov.recentDeals) && ov.recentDeals.length > 0) {
        item._recent_deals = ov.recentDeals;
        item._overlay_updated_at = overlayUpdatedAt;
      }

      // 1. 평형별(areaLabel 키 매칭) 최신 실거래가 · 평단가 · 전세가율 · 월별 그래프 갱신
      var areaInfoRaw = String(item["area_info"] || "");
      var areaArr = areaInfoRaw ? areaInfoRaw.split(",") : [];
      var salesArr = String(item["sales_info"] || "").split(",");
      var pricePerArr = String(item["price_per"] || "").split(",");
      var rentInfoArr = String(item["rent_info"] || "").split(",");
      var rentRatioArr = String(item["rent_ratio"] || "").split(",");
      var fAreaArr = String(item["f_area_info"] || "").split(",");
      var fSalesPriceArr = String(item["f_sales_price"] || "").split(",");
      var fSalesDateArr = String(item["f_sales_date"] || "").split(",");
      var fChanged = false;
      var areaChanged = false;

      var dateList = Array.isArray(item["매매실거래날짜목록"]) ? item["매매실거래날짜목록"] : null;
      var hist = item["sales_history_price"];
      var isSingleHist = Array.isArray(hist) && hist.length > 0 && !Array.isArray(hist[0]);
      var histMatrix = Array.isArray(hist) ? (isSingleHist ? [hist] : hist) : null;

      if (ov.areas && typeof ov.areas === "object" && areaArr.length > 0) {
        for (var k = 0; k < areaArr.length; k++) {
          var aLabel = String(areaArr[k] || "").trim();
          var aOv = ov.areas[aLabel];
          if (!aOv) continue;

          // 1-a. 평형별 최신 매매가 (최신 날짜 우선 — 중복/역전 방지)
          var curDateNum = parseSalesEntryDateNum(salesArr[k]);
          if (Number(aOv.dateNum) >= curDateNum && Number(aOv.price) > 0 && aOv.date) {
            var eokVal = Number(aOv.price) / 10000;
            salesArr[k] = String(eokVal) + "억 (" + aOv.date + ")";
            if (Number(aOv.pricePer) > 0 && k < pricePerArr.length) {
              pricePerArr[k] = String(aOv.pricePer);
            }
            if (k < rentInfoArr.length && k < rentRatioArr.length) {
              var rentEok = parseRentEokFromEntry(rentInfoArr[k]);
              if (rentEok > 0 && eokVal > 0) {
                rentRatioArr[k] = String(Math.round((rentEok / eokVal) * 10000) / 100);
              }
            }
            areaChanged = true;

            // f_area_info / f_sales_price / f_sales_date 필터 배열 동기화
            if (aOv.py && fAreaArr.length > 0 && fSalesPriceArr.length === fAreaArr.length) {
              var fIdx = fAreaArr.indexOf(String(aOv.py));
              if (fIdx >= 0) {
                var curFDate = Number(fSalesDateArr[fIdx] || 0);
                if (Number(aOv.dateNum) >= curFDate) {
                  fSalesPriceArr[fIdx] = String(Math.round(eokVal * 100) / 100);
                  if (fIdx < fSalesDateArr.length) {
                    fSalesDateArr[fIdx] = String(Number(aOv.dateNum).toFixed(1));
                  }
                  fChanged = true;
                }
              }
            }
          }

          // 1-b. 매매가변동 월별 평균 그래프 (전월·당월 슬롯 Replace + 신규월 Upsert + 이후 무거래 월 Carry-Forward)
          if (dateList && histMatrix && histMatrix[k] && aOv.monthlyAvg && typeof aOv.monthlyAvg === "object") {
            var ymKeys = Object.keys(aOv.monthlyAvg).sort();
            var updatedIndices = {};
            var lastUpdatedIdx = -1;
            var lastUpdatedAvg = 0;

            for (var m = 0; m < ymKeys.length; m++) {
              var ym = ymKeys[m];
              var avgPrice = Number(aOv.monthlyAvg[ym]);
              if (!(avgPrice > 0)) continue;
              var mIdx = dateList.indexOf(ym);
              if (mIdx < 0 && dateList.length > 0 && ym > String(dateList[dateList.length - 1])) {
                // 월 초 새 월간 배포 전 신규 월(예: 202701) 슬롯 추가 (전 평형 동일 길이 유지)
                dateList.push(ym);
                for (var h = 0; h < histMatrix.length; h++) {
                  if (Array.isArray(histMatrix[h])) {
                    var lastVal = histMatrix[h].length > 0 ? histMatrix[h][histMatrix[h].length - 1] : 0;
                    histMatrix[h].push(lastVal);
                  }
                }
                mIdx = dateList.length - 1;
              }
              if (mIdx >= 0 && mIdx < histMatrix[k].length) {
                histMatrix[k][mIdx] = avgPrice;
                updatedIndices[mIdx] = true;
                if (mIdx >= lastUpdatedIdx) {
                  lastUpdatedIdx = mIdx;
                  lastUpdatedAvg = avgPrice;
                }
              }
            }

            // 예: 11월 신규 거래는 있고 12월 거래가 아직 없는 경우, 12월 슬롯이 옛 가격(또는 0)으로 되돌아가지 않도록 보합 이월
            if (lastUpdatedIdx >= 0 && lastUpdatedAvg > 0) {
              for (var t = lastUpdatedIdx + 1; t < histMatrix[k].length; t++) {
                if (!updatedIndices[t]) {
                  histMatrix[k][t] = lastUpdatedAvg;
                }
              }
            }
          }
        }
      }

      if (areaChanged) {
        item["sales_info"] = salesArr.join(",");
        item["price_per"] = pricePerArr.join(",");
        item["rent_ratio"] = rentRatioArr.join(",");
      }
      if (fChanged) {
        item["f_sales_price"] = fSalesPriceArr.join(",");
        item["f_sales_date"] = fSalesDateArr.join(",");
      }

      // 2. 단지 대표 최신 실거래가 (목록/지도/정렬/상세 상단 요약)
      if (ov.latest && Number(ov.latest.price) > 0 && ov.latest.date) {
        var curLatestNum = parseLastSalesDateNum(item["last_sales"], item["매매실거래년"]);
        if (Number(ov.latest.dateNum) >= curLatestNum) {
          item["매매실거래년"] = Number(ov.latest.dateNum);
          item["매매실거래가"] = Number(ov.latest.price);
          item["last_sales"] =
            ov.latest.date + "," + Number(ov.latest.price).toFixed(1) + "," + String(ov.latest.areaLabel || "");
          if (Number(ov.latest.pricePer) > 0) {
            item["last_price_per"] = String(ov.latest.pricePer);
          }
        }
      }
    }

    return monthlyJson;
  }
  window.rrApplyDailyPriceOverlay = applyDailyPriceOverlay;

  function fetchMonthlyJsonWithFallback(month, filename, querySuffix) {
    var suffix = querySuffix || "";
    var r2Url = R2_MONTHLY_DATA_BASE + "/" + month + "/" + filename + suffix;
    var fallbackUrl = pathPrefix + month + "/" + filename + suffix;
    return fetch(r2Url, { cache: "force-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("R2 HTTP " + res.status);
        return res.json();
      })
      .catch(function () {
        return fetch(fallbackUrl, { cache: "force-cache" }).then(function (res) {
          if (!res.ok) throw new Error("Fallback HTTP " + res.status);
          return res.json();
        });
      });
  }
  window.rrFetchMonthlyJson = fetchMonthlyJsonWithFallback;

  function getCachedRegionData(month, region) {
    var key = month + "/" + region;
    if (!_regionDataCache.has(key)) return null;
    var val = _regionDataCache.get(key);
    _regionDataCache.delete(key);
    _regionDataCache.set(key, val);
    return val;
  }
  window.rrGetCachedRegionData = getCachedRegionData;

  function setCachedRegionData(month, region, json) {
    var key = month + "/" + region;
    if (_regionDataCache.has(key)) {
      _regionDataCache.delete(key);
    }
    _regionDataCache.set(key, json);
    while (_regionDataCache.size > REGION_LRU_MAX) {
      var oldestKey = _regionDataCache.keys().next().value;
      _regionDataCache.delete(oldestKey);
    }
  }

  function loadRegionDataCached(month, region) {
    var cached = getCachedRegionData(month, region);
    if (cached) return Promise.resolve(cached);
    var key = month + "/" + region;
    if (_regionInFlightMap.has(key)) return _regionInFlightMap.get(key);

    var isLatestMonth = String(month) === String(thisMonth);
    var monthlyPromise = fetchMonthlyJsonWithFallback(month, region + ".json", update_ver);
    var overlayPromise = isLatestMonth ? fetchDailyOverlaySafe(region) : Promise.resolve(null);

    var req = Promise.all([monthlyPromise, overlayPromise])
      .then(function (results) {
        var merged = applyDailyPriceOverlay(results[0], results[1]);
        setCachedRegionData(month, region, merged);
        return merged;
      })
      .finally(function () {
        _regionInFlightMap.delete(key);
      });
    _regionInFlightMap.set(key, req);
    return req;
  }
  window.rrLoadRegionDataCached = loadRegionDataCached;

  function scheduleAdjacentRegionPrefetch(month, currentRegion) {
    var runPrefetch = function () {
      if (typeof findNearbyRegion !== "function" || typeof codeMap === "undefined") return;
      if (typeof origin_lat === "undefined" || typeof origin_lng === "undefined" || !origin_lat || !origin_lng) return;
      var nearby = findNearbyRegion(origin_lat, origin_lng, 15) || [];
      var targets = [];
      for (var i = 0; i < nearby.length && targets.length < 4; i++) {
        var rCode = nearby[i] && nearby[i]["법정동코드"] != null ? String(nearby[i]["법정동코드"]) : "";
        if (!rCode) continue;
        for (var c = 0; c < codeMap.length; c++) {
          if (codeMap[c][2] && codeMap[c][2].startsWith(rCode)) {
            var subName = codeMap[c][2];
            if (subName !== currentRegion && !getCachedRegionData(month, subName) && targets.indexOf(subName) === -1) {
              targets.push(subName);
            }
            break;
          }
        }
      }
      if (!targets.length) return;
      var cursor = 0;
      var next = function () {
        if (cursor >= targets.length) return;
        var targetSub = targets[cursor++];
        loadRegionDataCached(month, targetSub).catch(function () {}).finally(next);
      };
      next();
      if (targets.length > 1) next();
    };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(runPrefetch, { timeout: 1500 });
    } else {
      window.setTimeout(runPrefetch, 350);
    }
  }
  window.rrScheduleAdjacentRegionPrefetch = scheduleAdjacentRegionPrefetch;

  // 2026-12-09: IndexedDB 제거 -> HTTP 디스크 캐시 + R2 커스텀 도메인 병렬 로드
  // 2026-12-27: 과거 월 ?cpx= 링크 진입 시 검색코드를 추출해 최신 월(thisMonth) + 일간 오버레이로 자동 업그레이드
  var searchingFilename = isEn ? "Searching_list_EN.json" : "Searching_list.json";
  var legacyCpxUpgradePromise = _legacyCpxUpgrade
    ? fetchMonthlyJsonWithFallback(_legacyCpxUpgrade.oldMonth, _legacyCpxUpgrade.region + ".json", update_ver)
        .then(function (oldJson) {
          var rows = oldJson && Array.isArray(oldJson.data) ? oldJson.data : null;
          var oldRow = rows && rows[_legacyCpxUpgrade.oldIndex];
          var resolvedCode = oldRow && oldRow["검색코드"] != null
            ? String(oldRow["검색코드"]).replace(/\.0$/, "").trim()
            : "";
          if (resolvedCode) {
            selectedMonth = thisMonth;
            month = thisMonth;
            $("#month").val(selectedMonth).prop("selected", true);
            searched_code = resolvedCode;
            searched_region = selectedSubRegion;
            selectedComplex = "";
            searching_url = pathPrefix + selectedMonth + "/" + searchingFilename + update_ver;
            region_url = pathPrefix + selectedMonth + "/region_map.json?v=2.0" + update_ver;
          }
        })
        .catch(function () {})
    : Promise.resolve();

  legacyCpxUpgradePromise
    .then(function () {
      return Promise.all([
        fetchMonthlyJsonWithFallback(selectedMonth, searchingFilename, update_ver),
        fetchMonthlyJsonWithFallback(selectedMonth, "region_map.json", "?v=2.0" + update_ver)
      ]);
    })
    .then(function (results) {
      searchingData = results[0] || { data: [] };
      if (typeof rebuildSearchingDataIndex === "function") {
        rebuildSearchingDataIndex(searchingData.data);
      }
      // 2026-12-15: 공유 링크에서 Back 버튼으로 복귀 시(?focusCode=검색코드) 해당 단지가 속한 지역·단지로 홈화면 중심 이동
      try {
        var focusParams = new URLSearchParams(window.location.search || "");
        var focusCode = (focusParams.get("focusCode") || "").trim();
        if (focusCode && searchingData && Array.isArray(searchingData.data)) {
          for (var fi = 0; fi < searchingData.data.length; fi++) {
            var fItem = searchingData.data[fi];
            if (fItem && String(fItem["검색코드"] || "") === focusCode) {
              if (fItem["sido"]) selectedRegion = String(fItem["sido"]);
              if (fItem["gungu"]) {
                selectedSubRegion = String(fItem["gungu"]);
                searched_code = focusCode;
                searched_region = String(fItem["gungu"]);
              }
              break;
            }
          }
        }
      } catch (_) {}
      if (typeof checkAndOpenSharedCompare === "function") {
        checkAndOpenSharedCompare();
      }
      // 2026-12-14: 가격예측 단축 공유 링크(/p/{id} -> window.__SHARED_PRED__) 또는 ?predCode= 딥링크 예약
      // 메인 지도·지역 데이터 초기화 순서를 깨지 않도록 예약만 해두고, updateRegion() 완료 후 로딩 해제와 함께 모달 표시
      if (!window._sharedPredHandled && typeof window.launchPricePredictionModal === "function") {
        var spPred = (window.__SHARED_PRED__ && window.__SHARED_PRED__.code) ? window.__SHARED_PRED__ : null;
        var predUrlParams = null;
        try { predUrlParams = new URLSearchParams(window.location.search || ""); } catch (e) {}
        if (!spPred && predUrlParams) {
          var qPredCode = predUrlParams.get("predCode");
          if (qPredCode) {
            spPred = {
              code: qPredCode,
              gungu: predUrlParams.get("predGungu") || "",
              area: predUrlParams.get("predArea") || "",
              areaIdx: Number(predUrlParams.get("predAreaIdx") || 0),
              name: "",
              ref: predUrlParams.get("ref") || ""
            };
          }
        }
        if (spPred && spPred.code) {
          window._sharedPredHandled = true;
          var spCode = String(spPred.code);
          var spArea = String(spPred.area || "");
          var spAreaIdx = Number(spPred.areaIdx || 0) || 0;
          var spName = String(spPred.name || "");
          var spGungu = String(spPred.gungu || "").trim();
          var spRef = String(spPred.ref || (predUrlParams ? predUrlParams.get("ref") : "") || "").trim();

          if (searchingData && Array.isArray(searchingData.data)) {
            for (var spi = 0; spi < searchingData.data.length; spi++) {
              if (String(searchingData.data[spi]["검색코드"]) === spCode) {
                if (!spGungu && searchingData.data[spi]["gungu"]) {
                  spGungu = String(searchingData.data[spi]["gungu"]).trim();
                }
                if (!spName && searchingData.data[spi]["아파트명"]) {
                  spName = String(searchingData.data[spi]["아파트명"]).trim();
                }
                break;
              }
            }
          }

          if (window.PredTicketManager && typeof window.PredTicketManager.setFreeShareGrant === "function") {
            window.PredTicketManager.setFreeShareGrant({
              shareId: spRef || spPred.id || "short",
              searchCode: spCode,
              areaKey: spArea
            });
          }

          // 2026-12-15: 단축 링크(/p/{id}) 공유에도 ref 포함 시 카카오톡 공유와 동일하게 지인 유입 +3회 리워드 지급
          if (spRef && window.PredTicketManager && typeof window.PredTicketManager.claimReferralOnVisit === "function") {
            setTimeout(function () {
              window.PredTicketManager.claimReferralOnVisit(spRef);
            }, 450);
          }

          window.__pendingShortPred = {
            code: spCode,
            area: spArea,
            areaIdx: spAreaIdx,
            name: spName,
            gungu: spGungu
          };
        }
      }
      regionMapData = (results[1] && results[1].data) ? results[1].data : [];

      for (var i in regionMapData) {
        if (regionMapData[i]["Level"] == "Level0") {
          level0_loc.push(regionMapData[i]);
        }
        if (regionMapData[i]["Level"] == "Level1") {
          level1_loc.push(regionMapData[i]);
        }
        if (regionMapData[i]["Level"] == "Level2") {
          level2_loc.push(regionMapData[i]);
        }
      }
      if (selectedRegion == "Korea") {
        loadMap(127.9564, 36.6778);
      } else {
        region_code = selectedSubRegion.split("_")[0];
        for (var i in level1_loc) {
          if (level1_loc[i]["법정동코드"] + "" == region_code) {
            loadMap(level1_loc[i]["lng"], level1_loc[i]["lat"]);
            break;
          }
        }
      }
      current_pos = defaultMap.getCenterPoint();
      projection = defaultMap.getProjection();
      current_coord = projection.fromPointToCoord(current_pos);

      origin_lat = current_coord["y"];
      origin_lng = current_coord["x"];

      nearby_region = [];
      nearby_region = findNearbyRegion(origin_lat, origin_lng, 15);

      show_up_complexs = [];
      show_up_complexs = defineMarkerList(nearby_region);

      current_zoom = defaultMap.getZoom();

      showHideMarker(current_zoom);
      $("#pageLoadingBack").remove();

      restoreSavedMapViewport();

      optionChange(selectedSubRegion, selectedRegion);
      updateRegion();
    })
    .catch(function (err) {
      console.error("Initial monthly data load failed:", err);
      if (typeof checkAndOpenSharedCompare === "function") {
        checkAndOpenSharedCompare();
      }
      if (window._sharedCompareHandled) {
        try { $("#pageLoadingBack").remove(); } catch (_) {}
      }
      notifyNativeAppLoadFailed();
    });

    filterHtml = "";

    //평형 필터 슬라이더 + 10/20/30/40평형 프리셋
    var filterAreaLabel = tSafe("ui.filter_area", "평형");
    // [오류] filter.js 미로드/지연 시 app_main_lang.js:779에서 ReferenceError(f_area_min is not defined)로 초기화 중단
    // [개선방안] f_area_min / f_area_max 미정의 시 기본 범위(0~90) 폴백 값을 사용해 평형 프리셋 및 이후 초기화를 정상 진행
    var safeAreaMin = typeof f_area_min !== "undefined" ? f_area_min : 0;
    var safeAreaMax = typeof f_area_max !== "undefined" ? f_area_max : 90;
    var areaPresets = [
      { min: 10, max: 19, label: isEn ? "10s py" : "10평형" },
      { min: 20, max: 29, label: isEn ? "20s py" : "20평형" },
      { min: 30, max: 39, label: isEn ? "30s py" : "30평형" },
      { min: 40, max: 49, label: isEn ? "40s py" : "40평형" },
      { min: safeAreaMin, max: safeAreaMax, label: isEn ? "All" : "전체" }
    ];
    var areaPresetButtonsHtml = areaPresets.map(function (p) {
      return `<button type='button' class='areaPresetBtn' data-area-min='${p.min}' data-area-max='${p.max}' onclick='selectAreaPreset(${p.min}, ${p.max})'>${p.label}</button>`;
    }).join("");
    filterHtml += `
          <div class='filterInfo'>
          <div class='filterName'>${filterAreaLabel}</div>
          <div class='filterVal' id='filterName_area'></div>
          </div>
          <div class='areaPresetRow' id='areaPresetRow'>${areaPresetButtonsHtml}</div>
          <div class='filterRange'>
          <div> </div>
          <div id='area_slider'></div>
          <div> </div>
          <div> </div>
          <div id='area_divider'>
        `;
    for (var i = 0; i < 9; i++) {
      if (i == 0) {
        filterHtml += `<div class='sPrice_index'>0</div>`;
      } else {
        var areaTick = isEn ? `${i * 10}py` : `${i * 10}평`;
        filterHtml += `<div class='sPrice_index'>${areaTick}</div>`;
      }
    }
    filterHtml += `
            </div>
            <div> </div>
            </div>
          `;

    filterHtml += `<hr style='margin-top:.5em; margin-bottom:.5em'>`;

    //매매가격 필터 슬라이더
    var filterPriceLabel = tSafe("ui.filter_price", "가격");
    filterHtml += `
          <div class='filterInfo'>
          <div class='filterName'>${filterPriceLabel}</div>
          <div class='filterVal' id='filterName_sPrice'></div>
          </div>
          <div class='filterRange'>
          <div> </div>
          <div id='sPrice_slider'></div>
          <div> </div>
          <div> </div>
          <div id='sPrice_divider'>
        `;
    for (var i = 0; i < 5; i++) {
      if (i == 0) {
        filterHtml += `<div class='sPrice_index'>0</div>`;
      } else {
        var priceTick = isEn ? `${(i * 1000).toLocaleString()}M` : `${i * 10}억`;
        filterHtml += `<div class='sPrice_index'>${priceTick}</div>`;
      }
    }
    filterHtml += `
          </div>
          <div> </div>
          </div>
        `;

    $("#filterSelector").html(filterHtml);
    if (isMobile) {
      filter_ui = false;
    }
    else {
      filter_ui = true;
      $("#filterOnOff").css({
        color: "#fff",
        "background-color": "#940c23",
        border: "2px solid #940c23",
      })
    }

    if (typeof initSlider_sPrice === "function") initSlider_sPrice();
    if (typeof initSlider_area === "function") initSlider_area();

  $("#linkToAptrank_bottom").css({ width: "100%" });
  if (regionName != "Korea") {
    $("#dataList_wrapper").css({
      height: window.innerHeight - $("#linkToAptrank_bottom").height() - $("#titleBar").height() - $("#selections").height() - 90,
      "margin-top": "170px",
    });
  } else {
    $("#dataList_wrapper").css({
      height: window.innerHeight - $("#linkToAptrank_bottom").height() - $("#titleBar").height(),
      "margin-top": "97px",
    });
    $("#dataList_wrapper").css({
      "margin-top": "96px",
      height: window.innerHeight - ($("#titleBar").height() + $("#selections").height() + 23 + $("#linkToAptrank_bottom").height()),
    });
  }

  $(".modal").on("show.bs.modal", function () {
    const modalId = this.id;
    //console.log("Modal opened: " + modalId);

    if (modalId == "commentModifyModal" || modalId == "blogModal" || modalId == "commentModal" || modalId == "loginModal") {
      $("#commentListModal").css({ "z-index": "1050" });
      $(".modal-backdrop").css({ "z-index": "1050" });
    }
    // 2026-12-02: 로그인 모달 표시 시 modal-backdrop이 #baseModal(1055)을 덮고, #loginModal이 최상단(1070)에 위치하도록 z-index 계층 정리
    if (modalId == "loginModal") {
      $("#loginModal").css({ "z-index": "1070" });
      setTimeout(function () {
        $(".modal-backdrop").css({ width: "100%", "z-index": "1060" });
      }, 0);
    }
    if (modalId == "requestReportModal") {
    }
  });

  $(".modal").on("shown.bs.modal", function () {
    if (this.id == "loginModal") {
      $("#loginModal").css({ "z-index": "1070" });
      $(".modal-backdrop").css({ width: "100%", "z-index": "1060" });
    }
    // 2026-12-29: 관심단지 실거래 알림 딥링크(?focus=price 또는 #실거래) 진입 시 실거래 섹션으로 자동 스크롤
    if (this.id == "baseModal" && window._rrPendingBaseModalFocus === "price") {
      window._rrPendingBaseModalFocus = null;
      var modalEl = this;
      setTimeout(function () {
        try {
          var targetHeader = modalEl.querySelector(".realPriceHeaderRow");
          if (!targetHeader) return;
          var scrollHost = modalEl.querySelector(".modal-body");
          if (scrollHost && scrollHost.scrollHeight > scrollHost.clientHeight + 20) {
            var hostRect = scrollHost.getBoundingClientRect();
            var tgtRect = targetHeader.getBoundingClientRect();
            var nextTop = Math.max(0, scrollHost.scrollTop + (tgtRect.top - hostRect.top) - 12);
            scrollHost.scrollTo({ top: nextTop, behavior: "smooth" });
          } else {
            targetHeader.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        } catch (_) {}
      }, 240);
    }
  });

  $(".modal").on("hidden.bs.modal", function () {
    const modalId = this.id;
    //console.log("Modal closed: " + modalId);

    if (modalId == "baseModal") {
      changeMetaTagToDefault();
      current_selection = "";
      current_apt_name = "";
      removeAnimation();
    }
    if (modalId == "noticeModal") {
      $("#baseModal").css({ "z-index": "1055" });
      $(".modal-backdrop").css({ "z-index": "1000" });
    }

    if (modalId == "toggleModal1") {
      $("#baseModal").css({ "z-index": "1055" });
      $(".modal-backdrop").css({ "z-index": "1000" });
    }
    if (modalId == "commentListModal") {
      $("#baseModal").css({ "z-index": "1055" });
      $(".modal-backdrop").css({ "z-index": "1000", width: "600px" });
    }
    if (modalId == "commentModifyModal" || modalId == "blogModal" || modalId == "commentModal" || modalId == "loginModal") {
      $("#commentListModal").css({ "z-index": "1055" });
      if (modalId == "loginModal" && $("#baseModal").hasClass("show")) {
        $("#baseModal").css({ "z-index": "1055" });
        $(".modal-backdrop").css({ "z-index": "1000", width: isMobile ? "100%" : "600px" });
      } else {
        $(".modal-backdrop").css({ "z-index": "1050" });
      }
    }

    // 히스토리도 자동으로 맞추기
    if (history.state?.modal === modalId) {
      history.back();
    }
  });

  if ($.cookie("popCookie") != "202612" && urlParams.has("reg") == false && urlParams.has("cpx") == false && urlParams.get("openLogin") !== "1" && login_status == false) {
    startNotice = true;
    showNotice();
    //초기 진입 시 공지 팝업 표시하는 경우, 변수 startNotice에 true 할당
    openModal("noticeModal");
  }

  // 2026-12-03: 가격예측 카카오톡 공유 딥링크(?pred=1&ref=...) 수신 및 지인 유입 리워드 지급 예약
  if (urlParams.get("pred") === "1" || urlParams.get("ref")) {
    window.__pendingPredShareLink = {
      pred: urlParams.get("pred") === "1",
      ref: urlParams.get("ref") || "",
      code: urlParams.get("code") || "",
      areaIdx: Number(urlParams.get("areaIdx") || 0),
      areaLabel: urlParams.get("area") || "",
    };
    if (window.__pendingPredShareLink.ref) {
      setTimeout(function () {
        if (window.PredTicketManager) {
          window.PredTicketManager.claimReferralOnVisit(window.__pendingPredShareLink.ref);
        }
      }, 450);
    }
  }

  // 2026-11-22: 리얼플래너 공유 딥링크(?rpShare=...) 수신 시 즉시 리얼플래너 공유 화면으로 포워딩
  if (urlParams.get("rpShare")) {
    try {
      var decodedShareQs = decodeURIComponent(urlParams.get("rpShare")).replace(/^\?/, "");
      window.location.replace("./realplanner/index.html?" + decodedShareQs);
      return;
    } catch (e) {}
  }

  // 2026-11-22: 리얼플래너 직접 URL 진입 후 로그인 유도 시 자동 로그인 모달 표시 및 로그인 완료 시 리얼플래너 자동 복귀
  (function handleRealPlannerLoginReturn() {
    var wantsReturn = urlParams.get("returnTo") === "realplanner" || localStorage.getItem("realplannerReturnAfterLogin") === "1";
    var wantsOpenLogin = urlParams.get("openLogin") === "1";
    if (!wantsReturn && !wantsOpenLogin) return;

    if (urlParams.get("returnTo") === "realplanner") {
      try { localStorage.setItem("realplannerReturnAfterLogin", "1"); } catch (e) {}
    }

    function redirectBackToRealPlanner() {
      var target = "./realplanner/index.html";
      try {
        var savedUrl = localStorage.getItem("realplannerReturnUrl");
        if (savedUrl && savedUrl.indexOf("/realplanner/") > -1) {
          target = savedUrl;
        }
        localStorage.removeItem("realplannerReturnAfterLogin");
        localStorage.removeItem("realplannerReturnUrl");
      } catch (e) {}
      window.location.href = target;
    }

    function hasValidNLog() {
      try {
        var raw = localStorage.getItem("nLOG");
        if (!raw) return false;
        var parsed = JSON.parse(raw);
        return !!(parsed && parsed.value && (!parsed.expire || Date.now() <= parsed.expire));
      } catch (e) {
        return false;
      }
    }

    if ((typeof login_status !== "undefined" && login_status) || hasValidNLog()) {
      redirectBackToRealPlanner();
      return;
    }

    if (wantsOpenLogin) {
      setTimeout(function () {
        if ((typeof login_status !== "undefined" && login_status) || hasValidNLog()) {
          redirectBackToRealPlanner();
          return;
        }
        try {
          if (typeof showLogin === "function") showLogin();
          var loginEl = document.getElementById("loginModal");
          if (loginEl && typeof bootstrap !== "undefined" && bootstrap.Modal) {
            bootstrap.Modal.getOrCreateInstance(loginEl).show();
          } else if (typeof $ !== "undefined") {
            $("#loginModal").modal("show");
          }
        } catch (e) {}
      }, 350);
    }

    // 비동기 소셜 로그인(Firebase/Kakao/Naver/Apple) 완료 감지 시 즉시 리얼플래너로 복귀
    var returnWatchCount = 0;
    var returnWatchTimer = setInterval(function () {
      returnWatchCount += 1;
      if (returnWatchCount > 120) {
        clearInterval(returnWatchTimer);
        return;
      }
      if (localStorage.getItem("realplannerReturnAfterLogin") !== "1") {
        clearInterval(returnWatchTimer);
        return;
      }
      if ((typeof login_status !== "undefined" && login_status) || hasValidNLog()) {
        clearInterval(returnWatchTimer);
        redirectBackToRealPlanner();
      }
    }, 500);
  })();

  blank_height = "3em";
  $("#linkToAptrank").css("height", blank_height);
  $("#linkToAptrank").css("line-height", blank_height);

  currentMenu = "aptrank"; //offcanvas

  if (typeof setOffcanvasMenu === "function") setOffcanvasMenu(); //offcanvas

  if (typeof setBottomMenu === "function") setBottomMenu();
  if (typeof setAppDownloadModal === "function") setAppDownloadModal();

  if (typeof requestReportModal === "function") requestReportModal();

  $("#searchingBox").css({
    height: window.innerHeight - ($("#titleBar").height() + $("#selections").height() + $("#weight").height() + 39 + $("#linkToAptrank_bottom").height()),
  });
  $("#searchingBox").hide();
  var inHeight = window.innerHeight;
  $("#commentBox").css({ height: inHeight - 50 - 42 });
  commentBox_height = $("#commentBox").height();
  if (!isMobile) {
    $("#commentBox").css({
      width: "580px",
      bottom: -commentBox_height + 92 + "px",
    });
    $("#mobile_map_list").hide();
  } else {
    $("#noticeDetail").height(window.innerHeight / 3);
    $("#noticeModaloutline").css({
      bottom: (-1 * window.innerHeight) / 7,
    });

    $("#blogDetail").height(window.innerHeight / 1.35);
    $("#blogModaloutline").css({
      bottom: (-1 * window.innerHeight) / 40,
    });

    $("#dataList_wrapper").hide();
    $("#commentBox").css({ bottom: -commentBox_height + 92 + "px" });
    $("#rearrange").css({ visibility: "hidden" });
    $("#mobile_map_list_icon").html("<i class='fa-solid fa-list'></i>");
    $("#mobile_map_list_text").html(tSafe("ui.list_view", "목록"));

    filterSelector_width = window.innerWidth - 80;
    $("#filterSelector").css({ width: filterSelector_width + "px" });
    syncGradeSelectorHeight();
    if (!filter_ui) {
      $("#filterSelector").hide();
      $("#gradeSelector").hide();
    }

    // 2026-11-22: 모바일 상단 좌측 그래프 버튼 & 현장답사 버튼 좌측 시작점(5px), 가로폭(152px) 통일 및 폰트/크기 축소
    $("#graphButtonContainer").css({ top: "123px", left: "5px", transform: "none" });
    $("#graphButton").css({
      width: "152px",
      padding: "4px 10px",
      "font-size": "11px",
      "border-radius": "7px",
      "box-sizing": "border-box",
      "white-space": "nowrap"
    });
  }

  //창 크기 조정 완료 시 (3단계 반응형: >=1280px 600px, 1024~1279px 440px, <=1023px 단일 뷰)
  if (!isMobile) {
    var syncPcResponsiveLayout = function (isInit) {
      var w = window.innerWidth;
      var clientW = document.documentElement.clientWidth || w;
      var h = Math.max(window.innerHeight, 500);
      var bottomH = $("#linkToAptrank_bottom").height() || 50;
      var topChromeH = ($("#titleBar").height() || 0) + ($("#selections").height() || 0) + ($("#weight").height() || 0);
      var dongH = $(".dong_selector").height() || 37;

      if (w < 1024) {
        document.body.classList.add("rr-pc-narrow");
        var inNarrowMap = document.body.classList.contains("rr-pc-narrow-map");
        $("#mobile_map_list_icon").html(inNarrowMap ? "<i class='fa-solid fa-list'></i>" : "<i class='fa-solid fa-map'></i>");
        $("#mobile_map_list_text").html(inNarrowMap ? tSafe("ui.list_view", "목록보기") : tSafe("ui.map_view", "지도보기"));
        dw = clientW;
        dh = Math.max(300, h - topChromeH - bottomH);
      } else {
        document.body.classList.remove("rr-pc-narrow");
        document.body.classList.remove("rr-pc-narrow-map");
        var listW = w >= 1280 ? 600 : 440;
        dw = Math.max(320, clientW - listW);
        dh = Math.max(300, h - bottomH);
        // 1024~1279px 중간 PC 폭에서는 지도 시야 확보를 위해 필터 패널을 기본 접힘으로 유지
        if (w < 1280 && !window.__rrUserToggledFilter && typeof filter_ui !== "undefined" && filter_ui) {
          filter_ui = false;
          $("#filterSelector").hide();
          $("#filterOnOff").css({ background: "#fff", color: "#000" });
        }
      }

      if (typeof naver !== "undefined" && naver.maps && typeof naver.maps.Size === "function" && typeof defaultMap !== "undefined" && defaultMap && typeof defaultMap.setSize === "function") {
        new_window_size = new naver.maps.Size(dw, dh);
        defaultMap.setSize(new_window_size);
      }

      $("#dataList_wrapper").css({
        "margin-top": topChromeH + dongH + 25,
        height: h - (topChromeH + dongH + 23 + bottomH),
      });
    };

    window.syncPcResponsiveLayout = syncPcResponsiveLayout;
    syncPcResponsiveLayout(true);

    $(window).resize(function () {
      clearTimeout(window.resizedFinished);
      window.resizedFinished = setTimeout(function () {
        syncPcResponsiveLayout(false);
      }, 50);
    });
  } else {
    // 2026-12-28: 모바일 검색 시 가상 키보드로 window.innerHeight가 축소된 상태에서 #dataMap 높이가 고정되어 하단이 잘리는 현상 방지
    window.__rrStableViewportH = window.innerHeight || document.documentElement.clientHeight || 0;
    window.__rrStableOrient = (window.innerWidth > window.innerHeight) ? "landscape" : "portrait";

    window.getStableMobileViewportHeight = function () {
      var curW = window.innerWidth || document.documentElement.clientWidth || 0;
      var curH = window.innerHeight || document.documentElement.clientHeight || 0;
      var curOrient = (curW > curH) ? "landscape" : "portrait";
      var activeEl = document.activeElement;
      var isInputFocused = !!(activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || activeEl.isContentEditable));

      if (curOrient !== window.__rrStableOrient) {
        window.__rrStableOrient = curOrient;
        window.__rrStableViewportH = curH;
      } else if (curH >= (window.__rrStableViewportH || 0)) {
        window.__rrStableViewportH = curH;
      } else if (!isInputFocused && curH >= (window.__rrStableViewportH || 0) * 0.85) {
        // 주소창/하단바 토글 수준의 소폭 변화만 반영하고, 키보드 팝업(15% 이상 급축소)은 무시
        window.__rrStableViewportH = curH;
      }
      return Math.max(curH, window.__rrStableViewportH || 0);
    };

    window.syncMobileMapLayout = function () {
      if (!isMobile) return;
      var stableH = window.getStableMobileViewportHeight();
      var w = window.innerWidth || document.documentElement.clientWidth || 360;
      var topChromeH = ($("#titleBar").height() || 0) + ($("#selections").height() || 0) + ($("#weight").height() || 0);
      var bottomBarH = $("#linkToAptrank_bottom").height() || 50;
      var dongH = $(".dong_selector").is(":visible") ? ($(".dong_selector").height() || 37) : 0;

      var mapTop = topChromeH + 20;
      var mapH = Math.max(300, stableH - (topChromeH + bottomBarH + 20));
      $("#dataMap").css({
        "margin-top": mapTop,
        height: mapH,
      });

      var listH = Math.max(240, stableH - (topChromeH + dongH + 23 + bottomBarH));
      $("#dataList_wrapper").css({
        height: listH,
      });

      if (typeof naver !== "undefined" && naver.maps && typeof naver.maps.Size === "function" && typeof defaultMap !== "undefined" && defaultMap && typeof defaultMap.setSize === "function") {
        defaultMap.setSize(new naver.maps.Size(w, mapH));
      }
    };

    var scheduleMobileMapSync = function (delayMs) {
      clearTimeout(window.__rrMobileResizeTimer);
      window.__rrMobileResizeTimer = setTimeout(function () {
        if (typeof window.syncMobileMapLayout === "function") {
          window.syncMobileMapLayout();
        }
      }, delayMs || 120);
    };

    $(window).on("resize", function () {
      scheduleMobileMapSync(120);
    });
    window.addEventListener("orientationchange", function () {
      window.__rrStableViewportH = 0;
      scheduleMobileMapSync(280);
    });
    if (window.visualViewport && typeof window.visualViewport.addEventListener === "function") {
      window.visualViewport.addEventListener("resize", function () {
        scheduleMobileMapSync(120);
      });
    }
  }

  window.addEventListener("popstate", (event) => {
    const container = document.getElementById("radar-container");

    // radar iframe이 열려 있다면 닫기
    if (container && container.style.display === "block") {
      closeRadar();
    }
  });

  $("#commentBack").hide();

  // 2026-11-22: 초기 웹/모바일 플로팅 UI 위치 계산 완료 후 일괄 페이드인 표시 (로딩 중 겹침/깜빡임 방지)
  var revealMainUi = function () {
    document.body.classList.remove("ui-booting");
    document.body.classList.add("ui-ready");
  };
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(function () {
      requestAnimationFrame(revealMainUi);
    });
  } else {
    setTimeout(revealMainUi, 50);
  }
});
}

/**
 * @function writeIdxedDB
 * @description 기존에 생성된 구 버전의 IndexedDB 데이터베이스들을 삭제하고, 새로운 단지 검색 목록 데이터를 'complex' 저장소에 저장하여 캐싱합니다.
 * @param {Array} searchingData - IndexedDB에 저장할 단지별 검색 데이터 배열
 */
function writeIdxedDB(searchingData) {
  /*
  window.indexedDB.deleteDatabase("202512_01");
  window.indexedDB.deleteDatabase("202512_02");
  window.indexedDB.deleteDatabase("202601_01");
  window.indexedDB.deleteDatabase("202601_02");
  window.indexedDB.deleteDatabase("202602_01");
  window.indexedDB.deleteDatabase("202602_02");
  window.indexedDB.deleteDatabase("202602_03");
  window.indexedDB.deleteDatabase("202603_01");
  window.indexedDB.deleteDatabase("202603_02");
  window.indexedDB.deleteDatabase("202603_03");
  window.indexedDB.deleteDatabase("202604_01");
  window.indexedDB.deleteDatabase("202604_02");
  window.indexedDB.deleteDatabase("202604_03");
  window.indexedDB.deleteDatabase("202604_04");
  window.indexedDB.deleteDatabase("202604_05");
  window.indexedDB.deleteDatabase("202605_01");
  window.indexedDB.deleteDatabase("202605_02");
  window.indexedDB.deleteDatabase("202605_03");
  window.indexedDB.deleteDatabase("202605_04");
  window.indexedDB.deleteDatabase("202606_01");
  window.indexedDB.deleteDatabase("202606_02");
  window.indexedDB.deleteDatabase("202606_02_EN");  
  window.indexedDB.deleteDatabase("202606_03");
  window.indexedDB.deleteDatabase("202606_03_EN");
  window.indexedDB.deleteDatabase("202606_04");
  window.indexedDB.deleteDatabase("202606_04_EN");
  window.indexedDB.deleteDatabase("202607_01");
  window.indexedDB.deleteDatabase("202607_01_EN");
  window.indexedDB.deleteDatabase("202607_02");
  window.indexedDB.deleteDatabase("202607_02_EN");
  window.indexedDB.deleteDatabase("202607_03");
  window.indexedDB.deleteDatabase("202607_03_EN");
  window.indexedDB.deleteDatabase("202608_01");
  window.indexedDB.deleteDatabase("202608_01_EN");
  window.indexedDB.deleteDatabase("202608_02");
  window.indexedDB.deleteDatabase("202608_02_EN");
  window.indexedDB.deleteDatabase("202609_01");
  window.indexedDB.deleteDatabase("202609_01_EN");
  window.indexedDB.deleteDatabase("202609_02");
  window.indexedDB.deleteDatabase("202609_02_EN");
  */
  // 수정일: 2026-10-03 — 이전 9월 IndexedDB 데이터베이스 버전을 정리합니다.
  window.indexedDB.deleteDatabase("202609_03");
  window.indexedDB.deleteDatabase("202609_03_EN");
  window.indexedDB.deleteDatabase("202610_01");
  window.indexedDB.deleteDatabase("202610_01_EN");
  window.indexedDB.deleteDatabase("202610_02");
  window.indexedDB.deleteDatabase("202610_02_EN");
  window.indexedDB.deleteDatabase("202610_03");
  window.indexedDB.deleteDatabase("202610_03_EN");
  window.indexedDB.deleteDatabase("202611_01");
  window.indexedDB.deleteDatabase("202611_01_EN");
  window.indexedDB.deleteDatabase("202611_02");
  window.indexedDB.deleteDatabase("202611_02_EN");
  window.indexedDB.deleteDatabase(DB_Date);

  const dbName = DB_Date;
  var request = indexedDB.open(dbName);

  request.onerror = function (event) {
    // Handle errors.
  };
  request.onupgradeneeded = function (event) {
    var db = event.target.result;
    var objectStore = db.createObjectStore("complex", {
      keyPath: "index",
    });
    objectStore.transaction.oncomplete = function (event) {
      // Store values in the newly created objectStore.
      var customerObjectStore = db.transaction("complex", "readwrite").objectStore("complex");

      for (var i = 0; i < searchingData.length; i++) {
        customerObjectStore.add(searchingData[i]);
      }
    };
  };

  request.onsuccess = (e) => {
    var db = request.result;
    const transaction = db.transaction(["complex"], "readwrite");
  };
}

/**
 * 모바일에서 #gradeSelector 높이를 #filterSelector(내용에 따라 가변)와 동일하게 유지합니다.
 */
function syncGradeSelectorHeight() {
  var filterEl = document.getElementById("filterSelector");
  var gradeEl = document.getElementById("gradeSelector");
  if (!filterEl || !gradeEl || !isMobile) return;
  var apply = function () {
    var h = filterEl.offsetHeight;
    if (h > 0) gradeEl.style.height = h + "px";
  };
  apply();
  if (typeof ResizeObserver === "function" && !filterEl._rrGradeSync) {
    filterEl._rrGradeSync = new ResizeObserver(apply);
    filterEl._rrGradeSync.observe(filterEl);
  }
}

/**
 * @function filterOnOff
 * @description 필터 UI 패널(평형, 가격 슬라이더)의 표시 여부를 토글하고, 활성화 상태에 따라 필터 버튼의 텍스트 및 배경 스타일을 업데이트합니다.
 */
function filterOnOff() {
  if (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.getViewMode === "function") {
    var vm = window.RealrankusPersonalization.getViewMode();
    if (vm === "fav") {
      if (typeof toastr !== "undefined") toastr.info("즐겨찾기만 보기에서는 필터를 사용할 수 없어요.");
      return;
    }
    if (vm === "budget") {
      if (typeof toastr !== "undefined") toastr.info("내 예산 단지 보기에서는 설정의 내 예산 조건이 적용됩니다.");
      return;
    }
  }
  window.__rrUserToggledFilter = true;
  if (filter_ui) {
    $("#filterSelector").hide();
    if (isMobile) {
      $("#gradeSelector").hide();
    }
    if (filtered) {
      $("#filterOnOff").html("<i class='fa-solid fa-check'></i>&nbsp" + tSafe('ui.filter', '필터'));
      $("#filterOnOff").css({
        color: "#fff",
        "background-color": "#940c23",
        border: "2px solid #940c23",
      });
    } else {
      $("#filterOnOff").html(tSafe('ui.filter', '필터'));
      $("#filterOnOff").css({
        color: "#000",
        "background-color": "#efefef",
        border: "2px solid #940c23",
      });
    }

    filter_ui = false;
  } else {
    $("#filterSelector").show();
    if (isMobile) {
      $("#gradeSelector").show();
    }

    if (filtered) {
      $("#filterOnOff").html("<i class='fa-solid fa-check'></i>&nbsp" + tSafe('ui.filter', '필터'));
      $("#filterOnOff").css({
        color: "#fff",
        "background-color": "#940c23",
        border: "2px solid #940c23",
      });
    } else {
      $("#filterOnOff").html(tSafe('ui.filter', '필터'));
      $("#filterOnOff").css({
        color: "#fff",
        "background-color": "#940c23",
        border: "2px solid #940c23",
      });
    }

    filter_ui = true;
  }
}

var commentBox_on = false;
/**
 * @function commentbox_animate
 * @description 화면 하단에서 위로 슬라이드되어 올라오는 랭커스톡(댓글창) 토글 애니메이션을 처리합니다.
 * 댓글창이 열릴 때 브라우저 히스토리 해시(#board)를 추가하고, 닫힐 때 해시를 제거하며 스크롤 동작을 제어합니다.
 */
function commentbox_animate() {
  commentBox_height = $("#commentBox").height();
  fixed_loc = -commentBox_height + 92 + "px";
  if (commentBox_on == true) {
    commentBox_on = false;
    $("#comment_title").stop(true, false).animate({ "font-size": "0.85em" }, 350, "easeInCirc");
    $("#comment_light").stop(true, false).animate({ "background-color": "#ddd" }, 350, "easeInCirc");
    $("#commentBox").stop(true, false).animate({ bottom: fixed_loc }, 350, "easeInCirc");
    $("#comment_direction").stop(true, false).animate({ rotate: "0deg" }, 550, "easeInCirc");
    $("#commentBack")
      .stop(true, false)
      .animate({ opacity: "0" }, 350, "linear")
      .promise()
      .done(function () {
        if (commentBox_on) return;
        $("#commentBack").hide();
        $("#commentWrapper").css({ "z-index": "850" });
        $("body").css({ "overflow-y": "auto" });
      });
  } else {
    window.location.hash = "#board";
    window.onhashchange = function () {
      if (!location.hash) {
        commentbox_animate();
      }
    };

    commentBox_on = true;
    $("#commentBack").show();
    $("#commentWrapper").css({ "z-index": "950" });
    $("#comment_title").stop(true, false).animate(
      {
        "font-size": "1.1em",
      },
      350,
      "easeOutCirc",
    );
    $("#comment_light").stop(true, false).animate(
      {
        "background-color": "#E43B46",
      },
      350,
      "easeOutCirc",
    );
    $("#commentBox").stop(true, false).animate(
      {
        bottom: "40px",
      },
      350,
      "easeOutCirc",
    );
    $("#comment_direction").stop(true, false).animate(
      {
        rotate: "180deg",
      },
      550,
      "easeInCirc",
    );
    $("#commentBack")
      .stop(true, false)
      .animate(
        {
          opacity: "0.6",
        },
        350,
        "linear",
      )
      .promise()
      .done(function () {
        if (!commentBox_on) return;
        $("body").css({ "overflow-y": "hidden" });
      });
  }
}

/**
 * @function resetReload
 * @description 로딩이 지연되거나 비정상적일 때 사용되는 초기화 함수.
 * 로컬 스토리지를 기본 지역(서울 강남구)으로 초기화한 후 페이지를 강제 새로고침합니다.
 */
function resetReload() {
  selectedRegion = "Seoul";
  selectedSubRegion = "1168000000_Seoul_Gangnam";

  localStorage.setItem("lastRegion", selectedRegion);
  localStorage.setItem("lastSubRegion", selectedSubRegion);
  // 수정일: 2026-10-26 — 초기화 시 저장된 지도 위치도 지워 강남구 기본 위치로 복귀합니다.
  localStorage.removeItem("lastMapLat");
  localStorage.removeItem("lastMapLng");
  localStorage.removeItem("lastMapZoom");

  location.reload();
}

/**
 * @function showWeight
 * @description 현재 선택된 가중치 정렬 모드(균형, 주거, 교통, 인프라, 교육, 커스텀) 및 가격 필터링 범위 정보를 조합하여 상단 바에 텍스트 정보로 표시합니다.
 */
function showWeight() {
  if (selectedRegion != "Korea") {
    $("#weight").show();

    var sortName = "";
    var priceRange = "";

    if (sortSelection == "sortDefault") {
      sortName = tSafe("ui.report.sort_default", "균형잡힌");
    }
    if (sortSelection == "sortLiving") {
      sortName = tSafe("ui.report.sort_living", "주거우선");
    }
    if (sortSelection == "sortTrans") {
      sortName = tSafe("ui.report.sort_trans", "교통우선");
    }
    if (sortSelection == "sortInfra") {
      sortName = tSafe("ui.report.sort_infra", "인프라우선");
    }
    if (sortSelection == "sortEdu") {
      sortName = tSafe("ui.report.sort_edu", "교육우선");
    }
    if (sortSelection == "sortCustom") {
      sortName = tSafe("ui.report.sort_custom", "커스텀");
    }

    if (minValue == 0 && maxValue == 60) {
      priceRange = isEn ? "All Prices" : "가격 전체";
    } else if (minValue == 0 && maxValue != 60) {
      priceRange = isEn ? ("Price " + (maxValue / 2 * 100).toFixed(0) + "M or under") : ("가격 " + maxValue / 2 + "억 이하");
    } else if (minValue != 0 && maxValue == 60) {
      priceRange = isEn ? ("Price " + (minValue / 2 * 100).toFixed(0) + "M or over") : ("가격 " + minValue / 2 + "억 이상");
    } else {
      priceRange = isEn ? ("Price " + (minValue / 2 * 100).toFixed(0) + "M ~ " + (maxValue / 2 * 100).toFixed(0) + "M") : ("가격 " + minValue / 2 + "억~" + maxValue / 2 + "억");
    }

    var weightInfo = "";
    if (sortSelection == "sortDefault") {
      weightInfo = sortName + tSafe("ui.report.weight_default_suffix", " 가중치 (기본값)");
      weightInfo += `   |   ${priceRange}`;
    } else {
      var livingLabel = isEn ? "Living" : "주거";
      var transLabel = isEn ? "Transit" : "교통";
      var infraLabel = isEn ? "Infra" : "인프라";
      var eduLabel = isEn ? "Edu" : "교육";
      if (supportsTransportPriority(selectedRegion)) {
        weightInfo = sortName + " : " + livingLabel + " " + valLiving + ", " + transLabel + " " + valTrans + ", " + infraLabel + " " + valInfra + ", " + eduLabel + " " + valEdu;
        weightInfo += `   |   ${priceRange}`;
      } else {
        weightInfo = sortName + " : " + livingLabel + " " + valLiving + ", " + infraLabel + " " + valInfra + ", " + eduLabel + " " + valEdu;
        weightInfo += `   ${priceRange}`;
      }
    }
    $("#weight").html(weightInfo);
  } else {
    $("#weight").hide();
  }
}

/**
 * @function radioActive
 * @description 통합검색창 아래의 검색 타입 라디오 버튼(지역 검색 vs 단지명 검색) 활성화 상태에 따라 안내 문구(예시)를 동적으로 변경합니다.
 * @param {string} val - 검색 타입 정보 ('local' 또는 'global')
 */
function radioActive(val) {
  searchType = val;

  if (selectedRegion == "Korea" && selectedSubRegion == "1000000000_Korea" && searchType == "local") {
    $("#unifiedSearchExample").html(tSafe("ui.search_example_korea_local", "예) 강남, 분당, 수지, 해운대"));
  } else {
    radioSelected = $('input[name="options"]:checked').val();
    if (radioSelected == "local") {
      $("#unifiedSearchExample").html(tSafe("ui.search_example_local", "예) 서초동, 래미안, 힐스테이트, 주공"));
    }
    if (radioSelected == "global") {
      $("#unifiedSearchExample").html(tSafe("ui.search_example_global", "예) 강남 래미안, 래미안 힐스테이트, 주공"));
    }
  }

  $("#inputUnifiedSearch").val("");
  goSearchBySearchType();
  $("#inputUnifiedSearch").focus();
}

/**
 * @function sidoChange
 * @description 시/도(특별시, 광역시, 도 등) 선택이 변경되었을 때 실행되는 함수.
 * 하위 지역구(군/구) 리스트를 갱신하고 테이블 및 지도 정보를 리로드합니다.
 */
function sidoChange() {
  regionSelection = true;
  optionChange();
  updateRegion();
}

function resolveMainRegion(reg, sub) {
  var resolvedReg = reg || "";
  var resolvedSub = sub || "";

  // 1. 전국
  if (resolvedSub && resolvedSub.endsWith("_Top300")) {
    return { reg: "Korea", sub: resolvedSub };
  }
  if (resolvedReg === "Korea" || resolvedSub === "1000000000_Korea" || resolvedSub === "Korea" || resolvedReg === "1000000000_Korea") {
    return { reg: "Korea", sub: "1000000000_Korea" };
  }

  // 2. 광주광역시 (BIZ의 Gwangju / 29... 코드를 메인의 Jeonamgwangju / 12... 코드로 매핑)
  if (resolvedReg === "Gwangju" || (resolvedSub && resolvedSub.indexOf("Gwangju") > -1 && resolvedSub.indexOf("Jeonamgwangju") === -1 && resolvedSub.indexOf("Gyeonggi_Gwangju") === -1)) {
    if (resolvedSub === "Gwangju" || resolvedSub === "2900000000_Gwangju" || !resolvedSub) {
      return { reg: "Jeonamgwangju", sub: "1227000000_Jeonamgwangju_Nam" };
    }
    if (resolvedSub.indexOf("2920000000_Gwangju_Gwangsan") > -1) {
      return { reg: "Jeonamgwangju", sub: "1233000000_Jeonamgwangju_Gwangsan" };
    }
    if (resolvedSub.indexOf("2915500000_Gwangju_Nam") > -1) {
      return { reg: "Jeonamgwangju", sub: "1227000000_Jeonamgwangju_Nam" };
    }
    if (resolvedSub.indexOf("2911000000_Gwangju_Dong") > -1) {
      return { reg: "Jeonamgwangju", sub: "1221000000_Jeonamgwangju_Dong" };
    }
    if (resolvedSub.indexOf("2917000000_Gwangju_Buk") > -1) {
      return { reg: "Jeonamgwangju", sub: "1230000000_Jeonamgwangju_Buk" };
    }
    if (resolvedSub.indexOf("2914000000_Gwangju_Seo") > -1) {
      return { reg: "Jeonamgwangju", sub: "1224000000_Jeonamgwangju_Seo" };
    }
    return { reg: "Jeonamgwangju", sub: "1227000000_Jeonamgwangju_Nam" };
  }

  // 3. 특별시 / 광역시 '전체' 코드 보정
  if (resolvedSub === "Seoul" || resolvedSub === "1100000000_Seoul" || (resolvedReg === "Seoul" && (!resolvedSub || resolvedSub === "Seoul"))) {
    return { reg: "Seoul", sub: "1168000000_Seoul_Gangnam" };
  }
  if (resolvedSub === "Busan" || resolvedSub === "2600000000_Busan" || (resolvedReg === "Busan" && (!resolvedSub || resolvedSub === "Busan"))) {
    return { reg: "Busan", sub: "2650000000_Busan_Suyeong" };
  }
  if (resolvedSub === "Daegu" || resolvedSub === "2700000000_Daegu" || (resolvedReg === "Daegu" && (!resolvedSub || resolvedSub === "Daegu"))) {
    return { reg: "Daegu", sub: "2726000000_Daegu_Suseong" };
  }
  if (resolvedSub === "Incheon" || resolvedSub === "2800000000_Incheon" || (resolvedReg === "Incheon" && (!resolvedSub || resolvedSub === "Incheon"))) {
    return { reg: "Incheon", sub: "2818500000_Incheon_Yeonsu" };
  }
  if (resolvedSub === "Daejeon" || resolvedSub === "3000000000_Daejeon" || (resolvedReg === "Daejeon" && (!resolvedSub || resolvedSub === "Daejeon"))) {
    return { reg: "Daejeon", sub: "3020000000_Daejeon_Yuseong" };
  }
  if (resolvedSub === "Ulsan" || resolvedSub === "3100000000_Ulsan" || (resolvedReg === "Ulsan" && (!resolvedSub || resolvedSub === "Ulsan"))) {
    return { reg: "Ulsan", sub: "3114000000_Ulsan_Nam" };
  }
  if (resolvedSub === "Sejong" || resolvedSub === "3600000000_Sejong" || (resolvedReg === "Sejong" && (!resolvedSub || resolvedSub === "Sejong"))) {
    return { reg: "Sejong", sub: "3611000000_Sejong_Sejong" };
  }

  // 4. 경기도 전체 및 시 전체
  if (resolvedSub === "4100000000_Gyeonggi" || resolvedSub === "Gyeonggi" || (resolvedReg === "Gyeonggi" && (!resolvedSub || resolvedSub === "Gyeonggi"))) {
    return { reg: "Gyeonggi", sub: "4113500000_Gyeonggi_Seongnam_Bundang" };
  }
  if (resolvedSub === "4128000000_Gyeonggi_Goyang") {
    return { reg: "Gyeonggi", sub: "4128700000_Gyeonggi_Goyang_Ilsanseo" };
  }
  if (resolvedSub === "4113000000_Gyeonggi_Seongnam") {
    return { reg: "Gyeonggi", sub: "4113500000_Gyeonggi_Seongnam_Bundang" };
  }
  if (resolvedSub === "4111000000_Gyeonggi_Suwon") {
    return { reg: "Gyeonggi", sub: "4111700000_Gyeonggi_Suwon_Yeongtong" };
  }
  if (resolvedSub === "4127000000_Gyeonggi_Ansan") {
    return { reg: "Gyeonggi", sub: "4127100000_Gyeonggi_Ansan_Sangnok" };
  }
  if (resolvedSub === "4117000000_Gyeonggi_Anyang") {
    return { reg: "Gyeonggi", sub: "4117300000_Gyeonggi_Anyang_Dongan" };
  }
  if (resolvedSub === "4146000000_Gyeonggi_Yongin") {
    return { reg: "Gyeonggi", sub: "4146500000_Gyeonggi_Yongin_Suji" };
  }
  if (resolvedSub === "4119000000_Gyeonggi_Bucheon") {
    return { reg: "Gyeonggi", sub: "4119200000_Gyeonggi_Bucheon_Wonmi" };
  }
  if (resolvedSub === "4159000000_Gyeonggi_Hwaseong" || resolvedSub === "4159700000_Gyeonggi_Hwaseong_Dongtan") {
    return { reg: "Gyeonggi", sub: "4159700000_Gyeonggi_Hwaseong_dongtan" };
  }

  // 5. 충청북도 전체 및 청주시 전체
  if (resolvedSub === "4300000000_Chungcheongbukdo" || resolvedSub === "Chungcheongbukdo" || (resolvedReg === "Chungcheongbukdo" && (!resolvedSub || resolvedSub === "Chungcheongbukdo"))) {
    return { reg: "Chungcheongbukdo", sub: "4311100000_Chungcheongbukdo_Cheongju_Sangdang" };
  }
  if (resolvedSub === "4311000000_Chungcheongbukdo_Cheongju") {
    return { reg: "Chungcheongbukdo", sub: "4311100000_Chungcheongbukdo_Cheongju_Sangdang" };
  }

  // 6. 충청남도 전체 및 천안시 전체
  if (resolvedSub === "4400000000_Chungcheongnamdo" || resolvedSub === "Chungcheongnamdo" || (resolvedReg === "Chungcheongnamdo" && (!resolvedSub || resolvedSub === "Chungcheongnamdo"))) {
    return { reg: "Chungcheongnamdo", sub: "4413300000_Chungcheongnamdo_Cheonan_Seobuk" };
  }
  if (resolvedSub === "4413000000_Chungcheongnamdo_Cheonan") {
    return { reg: "Chungcheongnamdo", sub: "4413300000_Chungcheongnamdo_Cheonan_Seobuk" };
  }

  // 7. 강원도 전체
  if (resolvedSub === "5100000000_Gangwondo" || resolvedSub === "4200000000_Gangwondo" || resolvedSub === "Gangwondo" || (resolvedReg === "Gangwondo" && (!resolvedSub || resolvedSub === "Gangwondo"))) {
    return { reg: "Gangwondo", sub: "5113000000_Gangwondo_Wonju" };
  }

  // 8. 전라북도 전체 및 전주시 전체
  if (resolvedSub === "5200000000_Jeollabukdo" || resolvedSub === "4500000000_Jeollabukdo" || resolvedSub === "Jeollabukdo" || (resolvedReg === "Jeollabukdo" && (!resolvedSub || resolvedSub === "Jeollabukdo"))) {
    return { reg: "Jeollabukdo", sub: "5211100000_Jeollabukdo_Jeonju_Wansan" };
  }
  if (resolvedSub === "5211000000_Jeollabukdo_Jeonju" || resolvedSub === "4511000000_Jeollabukdo_Jeonju") {
    return { reg: "Jeollabukdo", sub: "5211100000_Jeollabukdo_Jeonju_Wansan" };
  }

  // 9. 전남광주(전라남도) 전체
  if (resolvedSub === "1200000000_Jeonamgwangju" || resolvedSub === "4600000000_Jeollanamdo" || resolvedSub === "Jeonamgwangju" || (resolvedReg === "Jeonamgwangju" && (!resolvedSub || resolvedSub === "Jeonamgwangju"))) {
    return { reg: "Jeonamgwangju", sub: "1215000000_Jeonamgwangju_Suncheon" };
  }

  // 10. 경상북도 전체 및 포항시 전체
  if (resolvedSub === "4700000000_Gyeongsangbukdo" || resolvedSub === "Gyeongsangbukdo" || (resolvedReg === "Gyeongsangbukdo" && (!resolvedSub || resolvedSub === "Gyeongsangbukdo"))) {
    return { reg: "Gyeongsangbukdo", sub: "4711100000_Gyeongsangbukdo_Pohang_Nam" };
  }
  if (resolvedSub === "4711000000_Gyeongsangbukdo_Pohang" || resolvedSub === "4711000000_Gyeongsangbukdo_Pohang_Nam") {
    return { reg: "Gyeongsangbukdo", sub: "4711100000_Gyeongsangbukdo_Pohang_Nam" };
  }

  // 11. 경상남도 전체 및 창원시 전체
  if (resolvedSub === "4800000000_Gyeongsangnamdo" || resolvedSub === "Gyeongsangnamdo" || (resolvedReg === "Gyeongsangnamdo" && (!resolvedSub || resolvedSub === "Gyeongsangnamdo"))) {
    return { reg: "Gyeongsangnamdo", sub: "4812300000_Gyeongsangnamdo_Changwon_Seongsan" };
  }
  if (resolvedSub === "4812000000_Gyeongsangnamdo_Changwon" || resolvedSub === "4812500000_Gyeongsangnamdo_Changwon") {
    return { reg: "Gyeongsangnamdo", sub: "4812300000_Gyeongsangnamdo_Changwon_Seongsan" };
  }

  // 12. 제주도 전체
  if (resolvedSub === "5000000000_Jejudo" || resolvedSub === "5000000000_Jejudoo" || resolvedSub === "Jejudo" || resolvedSub === "Jejudoo" || (resolvedReg === "Jejudo" && (!resolvedSub || resolvedSub === "Jejudo"))) {
    return { reg: "Jejudo", sub: "5011000000_Jejudo_Jeju" };
  }

  // reg이 없고 sub에 언더스코어가 있는 경우 reg 추출
  if (!resolvedReg && resolvedSub.indexOf("_") > -1) {
    var parts = resolvedSub.split("_");
    if (parts.length >= 2) {
      resolvedReg = parts[1];
    }
  }

  // 최종 fallback: 비어있을 경우 서울 강남
  if (!resolvedReg || !resolvedSub) {
    return { reg: "Seoul", sub: "1168000000_Seoul_Gangnam" };
  }

  return { reg: resolvedReg, sub: resolvedSub };
}

/**
 * @function saveLocalStorage
 * @description 사용자가 최종적으로 선택한 상위 지역(시/도)과 하위 지역(군/구) 코드를 로컬 스토리지에 저장하여 다음 방문 시 상태를 유지합니다.
 */
function saveLocalStorage() {
  var resolved = resolveMainRegion(selectedRegion, selectedSubRegion);
  localStorage.setItem("lastRegion", resolved.reg);
  localStorage.setItem("lastSubRegion", resolved.sub);
}

/**
 * @function scrollUp
 * @description 화면 스크롤을 맨 위(Top)로 부드럽게 끌어올리는 스크롤 이동 함수.
 */
function scrollUp() {
  $("html, body").animate({ scrollTop: 0 }, 50);
}

/**
 * @function optionChange
 * @description 선택된 시/도에 종속된 군/구 셀렉트 옵션을 동적으로 초기화하고 변경합니다.
 * 월별 법정동 변경 이력(예: 강원특별자치도, 전북특별자치도) 및 세션 데이터를 보정하여 반영합니다.
 * @param {string} [subRegion] - 특정 군/구로의 강제 변경이 필요할 경우 지정하는 군/구 코드
 * @param {string} [upperReion] - 특정 시/도로의 강제 변경이 필요할 경우 지정하는 시/도 코드
 */
function optionChange(subRegion, upperReion) {
  var targetReg = upperReion || $("#sido option:selected").val();
  var resolved = resolveMainRegion(targetReg, subRegion);
  selectedRegion = resolved.reg;
  selectedSubRegion = resolved.sub;
  regionName = selectedRegion;
  $("#sido").val(selectedRegion).prop("selected", true);

  var changeItem;

  if (regionName == "Korea") {
    changeItem = inKorea;
  }
  if (regionName == "Seoul") {
    changeItem = inSeoul;
  }
  if (regionName == "Busan") {
    changeItem = inBusan;
  }
  if (regionName == "Incheon") {
    changeItem = inIncheon;
  }
  if (regionName == "Daegu") {
    changeItem = inDaegu;
  }
  if (regionName == "Gwangju") {
    changeItem = inGwangju;
  }
  if (regionName == "Daejeon") {
    changeItem = inDaejeon;
  }
  if (regionName == "Ulsan") {
    changeItem = inUlsan;
  }
  if (regionName == "Sejong") {
    changeItem = inSejong;
  }
  if (regionName == "Gyeonggi") {
    changeItem = inGyeonggi;
  }
  if (regionName == "Gangwondo") {
    if (Number(selectedMonth) >= 202307) {
      changeItem = inNewGangwondo;
    } else {
      changeItem = inGangwondo;
    }
  }
  if (regionName == "Chungcheongbukdo") {
    changeItem = inChungcheongbukdo;
  }
  if (regionName == "Chungcheongnamdo") {
    changeItem = inChungcheongnamdo;
  }
  if (regionName == "Jeollabukdo") {
    if (Number(selectedMonth) >= 202404) {
      changeItem = inNewJeollabukdo;
    } else {
      changeItem = inJeollabukdo;
    }
  }
  if (regionName == "Jeonamgwangju") {
    changeItem = inJeollanamdo;
  }
  if (regionName == "Gyeongsangbukdo") {
    changeItem = inGyeongsangbukdo;
  }
  if (regionName == "Gyeongsangnamdo") {
    changeItem = inGyeongsangnamdo;
  }
  if (regionName == "Jejudo") {
    changeItem = inJejudo;
  }
  $("#gungu").empty();

  for (var i = 0; i < changeItem.length; i++) {
    var gunguVal = changeItem[i][1];
    var gunguText = getGunguText(changeItem[i][0], gunguVal);
    var subOption = $("<option value='" + gunguVal + "'>" + gunguText + "</option>");
    $("#gungu").append(subOption);
  }

  var subFound = false;
  if (changeItem && changeItem.length > 0) {
    for (var i = 0; i < changeItem.length; i++) {
      if (changeItem[i][1] === selectedSubRegion) {
        subFound = true;
        break;
      }
    }
    if (!subFound) {
      selectedSubRegion = changeItem[0][1];
    }
  }
  $("#gungu").val(selectedSubRegion).prop("selected", true);
  //updateRegion()
}

var monthSelect = false;

/**
 * @function updateMonth
 * @description 데이터의 분석 월(Month) 선택이 변경되었을 때 호출되는 함수.
 * 해당 월의 데이터로 리스트를 업데이트하고 통합검색용 JSON 데이터를 새롭게 로드합니다.
 */
function updateMonth() {
  selectedMonth = $("#month option:selected").val();
  updateRegion();
  regionName = $("#sido option:selected").text();
  //saveLocalStorage()

  //통합검색
  if (selectedMonth >= 202211) {
    var searchFile = isEn ? "Searching_list_EN.json" : "Searching_list.json";
    var loader = typeof window.rrFetchMonthlyJson === "function"
      ? window.rrFetchMonthlyJson(selectedMonth, searchFile, update_ver)
      : fetch(pathPrefix + selectedMonth + "/" + searchFile + update_ver, { cache: "force-cache" }).then(function (r) { return r.json(); });
    loader.then(function (json) {
      searchingData = json;
      if (typeof rebuildSearchingDataIndex === "function") {
        rebuildSearchingDataIndex(searchingData.data);
      }
    }).catch(function (err) {
      console.warn("Searching list reload failed:", err);
    });
  }
}
/**
 * @function updateRegion
 * @description 선택된 월과 지역 정보를 토대로 화면 구성을 갱신하고 데이터를 다시 로드하는 핵심 함수.
 * 로딩 인디케이터 표시, 필터 UI 표시 조건 설정, 그리고 일반 지역 테이블/탑랭크 테이블/전국 비교 테이블 업데이트 함수를 선택 실행합니다.
 */
// 수정일: 2026-12-09 — 메모리 캐시 적중 시 전체 화면 로딩 오버레이를 생략해 무로딩 전환을 제공합니다.
function updateRegion() {
  if (!defaultMap) {
    regionUpdatePending = true
    return
  }
  regionUpdatePending = false
  latestRegionDataRequestId++

  $('#pageLoadingBack').remove()
  reportBannerHtml();

  minValue = 0;
  maxValue = 60;

  selectedRegion = $("#sido option:selected").val();
  selectedSubRegion = $("#gungu option:selected").val();
  var resolvedNow = resolveMainRegion(selectedRegion, selectedSubRegion);
  if (resolvedNow.sub !== selectedSubRegion || resolvedNow.reg !== selectedRegion) {
    selectedRegion = resolvedNow.reg;
    selectedSubRegion = resolvedNow.sub;
    $("#sido").val(selectedRegion).prop("selected", true);
    $("#gungu").val(selectedSubRegion).prop("selected", true);
  }

  var isCachedSubRegion = typeof window.rrGetCachedRegionData === "function" && !!window.rrGetCachedRegionData(selectedMonth, selectedSubRegion);
  var isComplexModalSwitch = typeof temp_code !== "undefined" && !!temp_code;
  if (!isCachedSubRegion || isComplexModalSwitch) {
    $("body").append(
      `<div id='pageLoadingBack'><div class='spinner-grow text-pageLoading' role='status'></div><div style='font-size: 0.85em; color: white'><br>${tSafe(isComplexModalSwitch ? "ui.loading_complex" : "ui.loading_region", isComplexModalSwitch ? "단지 정보를 불러오고 있어요!" : "지역 정보를 불러오고 있어요!")}<br><br><div id='loading_reload' onClick='resetReload()'>${tSafe("ui.loading_retry", "로딩이 길다면 여기를 눌러 다시 불러오기!!")}</div></div></div>`,
    );
  }
  if (searched_code && searched_region && searched_region !== selectedSubRegion) {
    searched_code = "";
    searched_region = "";
  }
  // 수정일: 2026-10-05 — 교통우선 미지원 지역으로 이동하면 균형잡힌 설정으로 전환하고 안내합니다.
  resetUnsupportedTransportPriority(true);

  localSearchText = shortRegionName($("#sido option:selected").text() + " " + $("#gungu option:selected").text());
  $("#localSearch").html(isEn ? (localSearchText + " Search") : (localSearchText + " 검색"));

  if (selectedSubRegion != "1000000000_Korea") {
    $("#commentWrapper").show();
    if (selectedSubRegion == "Living_Top300" || selectedSubRegion == "Trans_Top300" || selectedSubRegion == "Infra_Top300" || selectedSubRegion == "Edu_Top300" || selectedSubRegion == "Balanced_Top300") {
      //로딩
      $("#gradeSelector").hide();
      $("#filterOnOff").hide();
      $("#filterSelector").hide();
      $("#graphButtonContainer").hide();
      $("#map_banner").hide();
      $("#map_banner2").hide();
      $("#map_banner3").hide();
      updateTopTable(selectedMonth, selectedSubRegion);
    } else {
      //로딩
      $("#filterOnOff").show();
      if (filter_ui) {
        $("#gradeSelector").show();
        $("#filterSelector").show();
      }
      $("#map_banner2").hide();
      if (!isMobile || mobile_mode === "map") {
        $("#graphButtonContainer").show();
        if (typeof window.isRealRankusAdminUser === "function" && window.isRealRankusAdminUser()) {
          $("#map_banner").show();
        } else {
          $("#map_banner").hide();
        }
        $("#map_banner3").show();
      }
      updateTable(selectedMonth, selectedSubRegion);
    }
  } else {
    $("#gradeSelector").hide();
    $("#filterOnOff").hide();
    $("#filterSelector").hide();
    $("#graphButtonContainer").hide();
    $("#map_banner").hide();
    $("#map_banner2").hide();
    $("#map_banner3").hide();
    updateRegionTable(selectedMonth, selectedSubRegion);
  }
  showWeight();
}

var show_list = [];
var hide_list = [];

/**
 * @function showHideListFiltered
 * @description 현재 설정된 평형(면적) 및 매매/전세 가격 필터링 값을 기준으로 단지 목록의 개별 항목들을 검사하여 화면에서 노출하거나 숨깁니다.
 * 최근 2년 이내의 실거래 데이터 필터링도 함께 반영합니다.
 * @param {Object} aptData - 필터링을 검사할 원본 아파트 데이터 객체
 */
function showHideListFiltered(aptData) {
  show_list = [];
  hide_list = [];
  for (i in aptData.data) {
    list_id = "aptSelect_" + aptData.data[i]["검색코드"];
    area_arr = aptData.data[i]["area_info"].split(",");
    sales_arr = aptData.data[i]["sales_info"].split(",");
    sales_date_arr = aptData.data[i]["sales_info"].split(",");
    rent_arr = aptData.data[i]["rent_info"].split(",");
    ratio_arr = aptData.data[i]["rent_ratio"].split(",");

    for (k in area_arr) {
      area_arr[k] = Number(area_arr[k].split("평")[0]);
      sales_arr[k] = Number(sales_arr[k].split("억")[0]);
      sales_date = sales_date_arr[k].split("(")[1];
      if (sales_date == undefined) {
        sales_date = -1;
      } else {
        sales_date = sales_date.replace(")", "");
        sales_date = sales_date.replaceAll("-", "");
      }
      sales_date_arr[k] = Number(sales_date);
      rent_arr[k] = Number(rent_arr[k].split("억")[0]);
      ratio_arr[k] = Number(ratio_arr[k]);
    }

    var temp_area_info = [];
    var temp_sales_price = [];
    var temp_rent_price = [];
    var temp_sales_date = [];
    var temp_rent_date = [];
    var temp_rent_ratio = [];

    for (i in area_arr) {
      if (i == 0) {
        temp_area_info[i] = area_arr[i];
        temp_sales_price[i] = sales_arr[i];
        temp_rent_price[i] = rent_arr[i];
        temp_rent_ratio[i] = ratio_arr[i];
        temp_sales_date[i] = sales_date_arr[i];
      } else {
        if (area_arr[i] == area_arr[i - 1]) {
          if (sales_date_arr[i] > area_arr[i - 1]) {
            temp_area_info[i] = area_arr[i];
            temp_sales_price[i] = sales_arr[i];
            temp_rent_price[i] = rent_arr[i];
            temp_rent_ratio[i] = ratio_arr[i];
            temp_sales_date[i] = sales_date_arr[i];
          }
        } else {
          temp_area_info[i] = area_arr[i];
          temp_sales_price[i] = sales_arr[i];
          temp_rent_price[i] = rent_arr[i];
          temp_rent_ratio[i] = ratio_arr[i];
          temp_sales_date[i] = sales_date_arr[i];
        }
      }
    }

    new_area_info = [];
    new_sales_price = [];
    new_rent_price = [];
    new_rent_ratio = [];

    for (i in temp_sales_date) {
      if (temp_sales_date[i] > years_ago_num) {
        new_area_info.push(temp_area_info[i]);
        new_sales_price.push(temp_sales_price[i]);
        new_rent_price.push(temp_rent_price[i]);
        new_rent_ratio.push(temp_rent_ratio[i]);
      }
    }

    if (checkListFiltered(new_area_info, new_sales_price, new_rent_price, new_rent_ratio)) {
      $("#" + list_id).show();
      show_list.push(list_id);
    } else {
      $("#" + list_id).hide();
      hide_list.push(list_id);
    }

    if (aptData.data[i] == undefined) {
      continue;
    }

    if (aptData.data[i]["매매타입"] == "분양(예정)" || aptData.data[i]["매매타입"] == "분양") {
      $("#aptSelect_" + aptData.data[i]["검색코드"]).show();
      show_list.push("aptSelect_" + aptData.data[i]["검색코드"]);
    }
  }
}

/**
 * @function checkListFiltered
 * @description 아파트의 평형 배열, 가격 배열, 전세가율 등을 기준으로 최소 하나의 평형 타입이 필터 조건에 부합하는지 여부를 검사합니다.
 * @param {Array} area_arr - 아파트의 평형 목록 배열
 * @param {Array} sales_arr - 아파트의 매매가 목록 배열
 * @param {Array} rent_arr - 아파트의 전세가 목록 배열
 * @param {Array} ratio_arr - 아파트의 전세가율 목록 배열
 * @returns {boolean} 필터링 통과 여부 (true: 노출, false: 숨김)
 */
function checkListFiltered(area_arr, sales_arr, rent_arr, ratio_arr) {
  area_filtered_list = return_area_FilteredData_onList(area_arr, sales_arr, rent_arr, ratio_arr);
  sPrice_filtered_list = return_sPrice_FilteredData_onList(area_filtered_list[0], area_filtered_list[1], area_filtered_list[2], area_filtered_list[3]);

  if (sPrice_filtered_list[0].length == 0) {
    return false;
  } else {
    return true;
  }
}

/**
 * @function return_area_FilteredData_onList
 * @description 평형(면적) 필터 슬라이더 범위 내에 속하는 아파트 타입 정보들만 추출하여 필터링된 배열로 반환합니다.
 * @param {Array} area_arr - 원본 평형 배열
 * @param {Array} sales_arr - 원본 매매가 배열
 * @param {Array} rent_arr - 원본 전세가 배열
 * @param {Array} ratio_arr - 원본 전세가율 배열
 * @returns {Array[]} 필터링된 [평형, 매매가, 전세가, 전세가율] 배열의 집합
 */
function return_area_FilteredData_onList(area_arr, sales_arr, rent_arr, ratio_arr) {
  filtered_area = [];
  filtered_sPrice = [];
  filtered_rPrice = [];
  filtered_ratio = [];

  for (var j in area_arr) {
    if (Number(area_arr[j]) >= area_min && Number(area_arr[j]) <= area_max) {
      filtered_area.push(Number(area_arr[j]));
      filtered_sPrice.push(Number(sales_arr[j]));
      filtered_rPrice.push(Number(rent_arr[j]));
      filtered_ratio.push(Number(ratio_arr[j]));
    }
  }

  return [filtered_area, filtered_sPrice, filtered_rPrice, filtered_ratio];
}

/**
 * @function return_sPrice_FilteredData_onList
 * @description 매매 가격 필터 슬라이더 범위 내에 속하는 아파트 타입 정보들만 추출하여 필터링된 배열로 반환합니다.
 * @param {Array} area_arr - 평형 필터가 적용된 평형 배열
 * @param {Array} sales_arr - 평형 필터가 적용된 매매가 배열
 * @param {Array} rent_arr - 평형 필터가 적용된 전세가 배열
 * @param {Array} ratio_arr - 평형 필터가 적용된 전세가율 배열
 * @returns {Array[]} 필터링된 [평형, 매매가, 전세가, 전세가율] 배열의 집합
 */
function return_sPrice_FilteredData_onList(area_arr, sales_arr, rent_arr, ratio_arr) {
  filtered_area = [];
  filtered_sPrice = [];
  filtered_rPrice = [];
  filtered_ratio = [];

  if (sPrice_max == f_sales_price_max) {
    max_price = 1000;
  }

  no_sales = sales_arr.every((num) => (num = -1));
  if (!filtered && no_sales) {
    filtered_area.push(Number(area_arr[j]));
    filtered_sPrice.push(Number(sales_arr[j]));
    filtered_rPrice.push(Number(rent_arr[j]));
    filtered_ratio.push(Number(ratio_arr[j]));
  }

  for (var j in sales_arr) {
    if (Number(sales_arr[j]) >= sPrice_min && Number(sales_arr[j]) <= max_price) {
      filtered_area.push(Number(area_arr[j]));
      filtered_sPrice.push(Number(sales_arr[j]));
      filtered_rPrice.push(Number(rent_arr[j]));
      filtered_ratio.push(Number(ratio_arr[j]));
    }
  }

  return [filtered_area, filtered_sPrice, filtered_rPrice, filtered_ratio];
}

var svg_loc = "";
var latestRegionDataRequestId = 0;

// 수정일: 2026-10-04 — 지역 정렬 결과에서 가장 높은 단지를 찾아 지도 중심을 이동합니다.
function getTopRankedComplexForMap() {
  var useConfiguredPriority = selectedRegion != "Korea" && sortSelection != "sortDefault";
  var sourceData = useConfiguredPriority ? sortData : aptData;
  return sourceData && sourceData.data && sourceData.data.length ? sourceData.data[0] : null;
}

function moveMapToTopRankedComplex() {
  if (!defaultMap) return false;
  var complex = getTopRankedComplexForMap();
  var latitude = Number(complex && complex["Y"]);
  var longitude = Number(complex && complex["X"]);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
  defaultMap.setCenter(new naver.maps.LatLng(latitude, longitude));
  return true;
}

/**
 * @function updateTable
 * @description 특정 월과 지역(군/구)의 아파트 JSON 데이터(랭크/입지점수/거래정보 등)를 원격 서버에서 페치하여 UI 리스트와 지도 마커를 갱신합니다.
 * 행정구역 동(Dong) 단위의 탭 버튼 필터 생성, 준공년차 보정, 가격 정보 포맷팅, 광고(Partnership) 배너 노출도 함께 처리합니다.
 * @param {string} month - 분석 년월 (예: "202605")
 * @param {string} region - 지역구 법정동 코드 (예: "1168000000_Seoul_Gangnam")
 */
// 수정일: 2026-10-05 — 최신 지역 데이터가 도착한 뒤 검색 단지를 검증해 상세를 엽니다.
function updateTable(month, region) {
  var resolvedTableReg = resolveMainRegion(selectedRegion, region);
  if (resolvedTableReg.sub !== region) {
    region = resolvedTableReg.sub;
    selectedRegion = resolvedTableReg.reg;
    selectedSubRegion = resolvedTableReg.sub;
    $("#sido").val(selectedRegion).prop("selected", true);
    $("#gungu").val(selectedSubRegion).prop("selected", true);
  }
  var requestId = ++latestRegionDataRequestId;
  var requestedSearchedCode = typeof searched_code !== "undefined" && searched_region === region ? searched_code : "";

  if (!come_from_map) {
    removeMarkers();
  }
  $("#rearrangeScore").prop("checked", true);

  $("#sort").css("visibility", "visible");
  $("#rearrange").css("visibility", "visible");
  //initSorting()
  regionCountUp(pageName, region); //20231020

  var hasWarmCache = typeof window.rrGetCachedRegionData === "function" && !!window.rrGetCachedRegionData(month, region);
  if (!hasWarmCache) {
    $("#dataList").html("<div id='tableLoading' style='display: grid; text-align: center; justify-items: center;'><br><br><br><div class='spinner-border text-danger' role='status'></div></div>");
  }

  //강원특별자치도 변경으로 인한 코드 변경
  if (Number(month) < 202307 && region.substr(0, 2) == "51") {
    region = region.replace("51", "42");
  }
  //전북특별자치도 변경으로 인한 코드 변경
  if (Number(month) < 202404 && region.substr(0, 2) == "52") {
    region = region.replace("52", "45");
  }

  //광고정보 비동기 1회 로딩 (동기 블로킹 제거)
  if (!window._rrPartnershipLoadedOnce && typeof load_parrtnership === "function") {
    window._rrPartnershipLoadedOnce = true;
    load_parrtnership(region);
  }

  var regionPromise = typeof window.rrLoadRegionDataCached === "function"
    ? window.rrLoadRegionDataCached(month, region)
    : fetch(pathPrefix + month + "/" + region + ".json" + update_ver, { cache: "force-cache" }).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      });

  regionPromise
    .then(function (json) {
      if (requestId !== latestRegionDataRequestId) return;
      aptData = { schema: json.schema, data: Array.isArray(json.data) ? json.data.slice() : [] };
      aptData_original = { schema: json.schema, data: Array.isArray(json.data) ? json.data.slice() : [] };
      sortData = { schema: json.schema, data: Array.isArray(json.data) ? json.data.slice() : [] };
      itemNum = aptData.data.length;
      valueSum = 0;
      livingSum = 0;
      transportSum = 0;
      infraSum = 0;
      eduSum = 0;

      $("#dataList").html("");
      //광고정보표시 (비동기 로딩 미완료 시 안전 스킵)
      if (typeof show_partnership === "function") {
        try {
          show_partnership();
        } catch (partErr) {
          console.warn("show_partnership skipped:", partErr);
        }
      }

      //동 DB 만들기 (Set 기반 O(N) 수집 + 1회 정렬 + O(1) 인덱스 맵 캐싱)
      var DONG_PROVINCES_WITH_GU = { "경기도": 1, "충청남도": 1, "충청북도": 1, "전북도": 1, "전라북도": 1, "경상북도": 1, "경상남도": 1 };
      var DONG_CITIES_WITH_GU = {
        "고양시": 1, "안양시": 1, "안산시": 1, "수원시": 1, "용인시": 1, "성남시": 1, "부천시": 1,
        "화성시": 1, "천안시": 1, "청주시": 1, "전주시": 1, "포항시": 1, "창원시": 1
      };
      var dongSet = new Set();
      var itemDongNames = new Array(itemNum);
      $("#dataList").append("<div class='dong_selector'><div id='dong_list'></div></div>");
      window.__rrDongSortedByLikes = false;

      for (var j = 0; j < itemNum; j++) {
        var rowData = aptData.data[j];
        var split_addr = String(rowData["법정동주소"] || "").split(" ");
        var law_addr_en = rowData["Law_Addr_EN"] || "";
        var split_addr_en = law_addr_en ? law_addr_en.split(" ") : [];
        var useThirdIdx = !!(DONG_PROVINCES_WITH_GU[split_addr[0]] && DONG_CITIES_WITH_GU[split_addr[1]]);
        var idxPos = useThirdIdx ? 3 : 2;
        var dong_name = isEn ? (split_addr_en[idxPos] || split_addr[idxPos] || "") : (split_addr[idxPos] || "");
        itemDongNames[j] = dong_name;
        if (dong_name) dongSet.add(dong_name);
      }

      var filtered_dongDB = Array.from(dongSet).sort();
      filtered_dongDB.unshift(" <i class='fa-regular fa-thumbs-up'></i>");
      filtered_dongDB.unshift(isEn ? "All" : "전체");

      dongDB = [];
      var dongIndexMap = Object.create(null);
      for (var dongIndex = 0; dongIndex < filtered_dongDB.length; dongIndex++) {
        dongDB.push([filtered_dongDB[dongIndex], dongIndex]);
        if (dongIndex >= 2) {
          dongIndexMap[filtered_dongDB[dongIndex]] = dongIndex;
        }
      }

      let devide_num = 4;
      let dong_cell_width_tunning = 10;
      if (window.innerWidth < 1024) {
        if (isEn) {
          devide_num = 3;
          dong_cell_width_tunning = 0;
        }
        dong_cell_width = (window.innerWidth / devide_num) * (7 / 8);
        btn_width = dong_cell_width - dong_cell_width_tunning + "px";
      } else {
        dong_cell_width = 90;
        btn_width = 90;
        if (isEn) {
          dong_cell_width = 130;
          btn_width = 120;
        }
      }

      var columns = "repeat(" + dongDB.length + ", " + dong_cell_width + "px)";
      $("#dong_list").css({ "grid-template-columns": columns });

      var dongListParts = [];
      for (var dongIndex = 0; dongIndex < dongDB.length; dongIndex++) {
        selection_id = "dong_" + dongDB[dongIndex][1];
        var label_name = dongDB[dongIndex][0];
        if (isEn && dongIndex > 1) {
          label_name = label_name.split("-")[0];
        }
        dongListParts.push(
          `<div><input type='radio' class='btnRadio_tab' name='dong_select' autocomplete='off' id=${selection_id} onClick='dong_filter(this)'><label class='btn btn-outline-danger' id='dong_select_${dongDB[dongIndex][1]}' for='${selection_id}'>#${label_name}</label></div>`
        );
      }
      $("#dong_list").html(dongListParts.join(""));
      $("#dong_0").prop("checked", true);

      selector_width = $(".dong_selector").width();
      inner_width = dong_cell_width * dongDB.length;
      var dongSelectorHeight = 37;

      if (isMobile) {
        $(".dong_selector").css({ height: "37px" });
        $(".btnRadio_tab+label").css({ width: btn_width });
      } else {
        $(".btnRadio_tab+label").css({ width: btn_width });
        if (selector_width < inner_width) {
          dongSelectorHeight = 50;
          $(".dong_selector").css({ height: "50px" });
        } else {
          $(".dong_selector").css({ height: "37px" });
        }
      }

      var topChromeH = $("#titleBar").height() + $("#selections").height() + $("#weight").height();
      var bottomBarH = $("#linkToAptrank_bottom").height();
      var stableViewH = (isMobile && typeof window.getStableMobileViewportHeight === "function")
        ? window.getStableMobileViewportHeight()
        : window.innerHeight;
      $("#dataList_wrapper").css({
        "margin-top": topChromeH + dongSelectorHeight + 25,
        height: stableViewH - (topChromeH + dongSelectorHeight + 23 + bottomBarH),
      });

      if (isMobile) {
        var mobileMapH = Math.max(300, stableViewH - (topChromeH + bottomBarH + 20));
        $("#dataMap").css({
          "margin-top": topChromeH + 20,
          height: mobileMapH,
        });
        if (typeof naver !== "undefined" && naver.maps && typeof naver.maps.Size === "function" && typeof defaultMap !== "undefined" && defaultMap && typeof defaultMap.setSize === "function") {
          defaultMap.setSize(new naver.maps.Size(window.innerWidth || 360, mobileMapH));
        }
      }
      //동 DB 생성 완료

      internalSearching = [];
      var listHtmlParts = [];
      var renderedCardCount = 0;
      var reportBannerInserted = false;

      for (var i = 0; i < itemNum; i++) {
        var aptName = aptData.data[i]["아파트명"];
        var aptName_en = aptData.data[i]["APT_Name_EN"];
        var apt_m = aptData.data[i]["전용면적(m2)"];
        var apt_p = aptData.data[i]["전용면적(평)"];

        var apt_type = aptData.data[i]["매매타입"];

        var aptAddress = aptData.data[i]["법정동주소"];
        var aptAddress2 = aptData.data[i]["도로명주소"];
        var aptAddress_en = aptData.data[i]["Law_Addr_EN"];
        var aptAddress2_en = aptData.data[i]["Road_Addr_EN"];

        var aptValue = Math.round(aptData.data[i]["가치 총점"] * 100) / 100;
        var house_num = aptData.data[i]["세대수"];

        //aptData.data[i]["rank"] 값이 null 또는 undefined인 경우, for문을 건너뛰도록 처리
        if (aptData.data[i]["rank"] == null || aptData.data[i]["rank"] == undefined) {
          aptData.data[i]["rank"] = 0
        }
        var rank = aptData.data[i]["rank"].toFixed();
        var last_sales = aptData.data[i]["last_sales"].split(",");
        var last_sales_date = last_sales[0].toString();
        var last_sales_price = last_sales[1].toString();
        var last_sales_area = last_sales[2];
        last_sales_date_short = last_sales_date.substr(2);

        if (aptAddress_en == undefined || aptAddress_en == null) {
          aptAddress_en = "";
        }

        var compare_dong_name = itemDongNames[i] || "";
        var str_last_sales_price = last_sales_price;

        if (isEn) {
          last_sales_area = last_sales_area.replace("평", "py");
          //str_last_sales_price를 달러로 환산하여 표기
          str_last_sales_price = `${Math.round((last_sales_price * exchange_rate) / 10000) / 100}M$`;

          //str_last_sales_date를 영어권 국가에서 일반적으로 사용하는 날짜 포맷인 "MMM DD YYYY"로 변환하여 표기 (예: "Mar 2023")
          var dateObj = new Date(last_sales_date);
          if (isNaN(dateObj.getTime())) {
            str_last_sales_date = last_sales_date;
          } else {
            var options = { year: "numeric", month: "short", day: "numeric" };
            str_last_sales_date = dateObj.toLocaleDateString("en-US", options);
          }

        } else {
          str_last_sales_price = Math.round(last_sales_price / 100) / 100 + "억";
          str_last_sales_date = last_sales_date_short;
        }

        valueSum += aptData.data[i]["가치 총점"];
        livingSum += aptData.data[i]["주거총점"];
        transportSum += aptData.data[i]["교통총점"];
        infraSum += aptData.data[i]["인프라총점"];
        eduSum += aptData.data[i]["학군총점"];

        var searchCode = aptData.data[i]["검색코드"];

        complex_grade = setGrade(aptValue);
        internalSearching[i] = {
          아파트명: aptName,
          법정동주소: aptAddress2,
          검색코드: searchCode,
          시도: selectedRegion,
          군구: selectedSubRegion,
        };

        //가격필터 적용 시
        if (checkPrice(last_sales[1])) {
          list_id = "aptSelect_" + searchCode;
          var dongIdx = dongIndexMap[compare_dong_name];
          var dongClass = dongIdx !== undefined ? "dong_" + dongIdx : "dong_0";
          var addon_html = "<div class='listBox2 " + dongClass + "' id='" + list_id + "' onClick='showDetail(" + i + ")' value=" + i + ">";


          addon_html += `
              <div class='rank_content'>
              <div class='ranksame'>RANK</div>
              <div class='rank'>${complex_grade}</div>
              </div>
            `;

          addon_html += `<div class='content'>`;
          //addon_html += "<div class='apt_name'>" + aptName + " " + apt_p + "(" + apt_m + ")</div>";


          if (isEn) {
            aptName = aptName_en
          }
          str_years = tSafe("ui.report.years_suffix", "년차");
          str_reconstruction = tSafe("ui.report.reconstruction", "재건축");
          str_pre_sale = tSafe("ui.report.presale", "분양권");
          str_pre_sale_planned = tSafe("ui.report.presale_scheduled", "분양예정");
          str_expected = tSafe("ui.report.presale_expected", "예정");
          str_unknown_house_num = tSafe("ui.report.unknown_house_num", "세대수 미정");
          str_no_sales_info = tSafe("ui.report.no_sales_info", "거래 정보 없음");
          str_house_num = tSafe("ui.report.house_num_unit", "세대");

          if (isEn) {
            var dateObj = new Date(aptData.data[i]["준공년월"]);
            if (isNaN(dateObj.getTime())) {
              str_expected_month = aptData.data[i]["준공년월"];
            } else {
              str_expected_month = dateObj.toLocaleDateString("en-US", { year: "numeric", month: "short" });
            }
          }
          else {
            str_expected_month = aptData.data[i]["준공년월"].substr(0, 7)
          }

          addon_html += `<div class='apt_name'>${aptName}`;

          if (Number(selectedMonth) > 202203) {
            if (apt_type == "아파트") {
              addon_html += `<span class='aptYear'> (${aptData.data[i]["준공년차"]}${str_years})</span></div>`;
            }
            if (apt_type == "재건축") {
              addon_html += `<span class='aptYear'> (${aptData.data[i]["준공년차"]}${str_years}, ${str_reconstruction})</span></div>`;
            }
            if (apt_type == "분양권") {
              addon_html += `<span class='aptYear'> (${str_pre_sale}, ${str_expected_month} ${str_expected})</span></div>`;
            }
            if (apt_type == "분양(예정)") {
              addon_html += `<span class='aptYear'> (${str_pre_sale_planned})</span></div>`;
            }
          } else {
            addon_html += `<span class='aptYear'> (${aptData.data[i]["준공년차"]}${str_years})</span></div>`;
          }

          if (house_num == null || house_num == undefined || house_num == "") {
            addon_html += `<div class='apt_info'>${str_unknown_house_num} / <span class='aptPrice'>${str_no_sales_info}</span></div>`;
          } else {
            if (last_sales_date == "1800-01-01") {
              addon_html += `<div class='apt_info'>${house_num.toLocaleString()}${str_house_num} / <span class='aptPrice'>${str_no_sales_info}</span></div>`;
            } else {
              addon_html += `<div class='apt_info'>${house_num.toLocaleString()}${str_house_num} / <span class='aptPrice'>${str_last_sales_price}, ${last_sales_area}, ${str_last_sales_date}</span></div>`;
            }
          }

          shown_address = "";
          if (isEn) {
            shown_address = aptAddress_en;
          }
          else {
            shown_address = aptAddress;
          }

          if (Number(selectedMonth) > 202203 && (apt_type == "분양권" || apt_type == "분양(예정)")) {
            addon_html += `<div class='apt_address'>${shown_address}</div>`;
          } else {
            addon_html += `<div class='apt_address'>${shown_address}</div>`;
          }

          addon_html += `
              </div>
              <div class='value_score'>
            `;
          //"<div class='value_score'>" + (Math.round(aptValue * 100) / 100).toFixed(2) + "점</div>";
          //"<div class='value_score'></div>";
          addon_html += `
                  <div class='complex_list_like' id='complex_${searchCode}\'>
                  <div><i class='fa-solid fa-thumbs-up'></i></div>
                  <div id='complex_like_num_${searchCode}\'>0</div>
                  </div>
                  </div>
                  </div>
                `;

          listHtmlParts.push(addon_html);
          renderedCardCount++;
          if (
            renderedCardCount === 3 &&
            report_banner_html &&
            typeof window.isRealRankusAdminUser === "function" &&
            window.isRealRankusAdminUser()
          ) {
            listHtmlParts.push(report_banner_html);
            reportBannerInserted = true;
          }
        }
      }

      if (
        !reportBannerInserted &&
        report_banner_html &&
        typeof window.isRealRankusAdminUser === "function" &&
        window.isRealRankusAdminUser()
      ) {
        listHtmlParts.push(report_banner_html);
      }

      listHtmlParts.push("<div id='blank_list' style='height: " + blank_height + "'></div>");
      $("#dataList").append(listHtmlParts.join(""));
      revealPredPromoStrip();
      if (!(minValue == 0 && maxValue == 60)) {
        $(".aptPrice").css({ color: "#fe4040", "font-weight": "600" });
      }

      if (sortSelection != "sortDefault") {
        changeSort();
      }

      if (!come_from_map) {
        region_code = selectedSubRegion.split("_")[0];

        for (var i in level1_loc) {
          if (level1_loc[i]["법정동코드"] + "" == region_code) {
            var topRankedComplex = getTopRankedComplexForMap();
            if (topRankedComplex) {
              new_center = new naver.maps.LatLng(topRankedComplex["Y"], topRankedComplex["X"]);
            }

            defaultMap.setCenter(new_center);
            current_zoom = defaultMap.getZoom();

            if (current_zoom < 14) {
              defaultMap.setZoom(16);
            }

            origin_lat = level1_loc[i]["lat"];
            origin_lng = level1_loc[i]["lng"];


            nearby_region = [];
            nearby_region = findNearbyRegion(origin_lat, origin_lng, 15);

            show_up_complexs = [];
            show_up_complexs = defineMarkerList(nearby_region);

            showHideMarker(current_zoom);
            if (!temp_code) {
              $("#pageLoadingBack").remove();
            }

            break;
          }
        }
      } else {
        come_from_map = false;
        showHideMarker(current_zoom);
        if (!temp_code) {
          $("#pageLoadingBack").remove();
        }
      }

      // 2026-12-28: 지역 기본 지도 이동(defaultMap.setCenter) 및 마커 생성 완료 후 보기 모드 필터 + 일치 단지 위치로 지도 재이동
      if (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.applyQuickFilters === "function" && window.RealrankusPersonalization.getViewMode() !== "all") {
        window.RealrankusPersonalization.applyQuickFilters(true, true);
      }

      var openedDetailFromMarker = false;
      if (temp_code != "") {
        complex_idx = searchAndShow(temp_code);
        if (aptData.data[complex_idx] && defaultMap) {
          var targetLatLng = new naver.maps.LatLng(aptData.data[complex_idx]["Y"], aptData.data[complex_idx]["X"]);
          var curBounds = defaultMap.getBounds && defaultMap.getBounds();
          if (!curBounds || !curBounds.hasLatLng(targetLatLng)) {
            defaultMap.setCenter(targetLatLng);
          }
        }

        temp_code = "";
        temp_coord = "";

        if (aptData.data[complex_idx]) {
          openedDetailFromMarker = true;
          var targetDetailIdx = complex_idx;
          var targetSwitchSeq = window._rrBaseModalSwitchSeq || 0;
          var waitHideBeforeDetail = window._rrBaseModalHidePromise || Promise.resolve();
          waitHideBeforeDetail.then(function () {
            if (targetSwitchSeq && targetSwitchSeq !== window._rrBaseModalSwitchSeq) return;
            showDetail(targetDetailIdx);
          });
        }
      }

      if (selectedComplex != "") {
        $("html").scrollTop(70 * Number(selectedComplex));

        var selectedComplexNum = selectedComplex;

        map_center = {
          lat: aptData.data[selectedComplex]["Y"],
          lng: aptData.data[selectedComplex]["X"],
        };

        setTimeout(function () {
          if (defaultMap) {
            defaultMap.setCenter(map_center);
            showDetail(selectedComplexNum);
          } else {
            setTimeout(function () {
              defaultMap.setCenter(map_center);
              showDetail(selectedComplexNum);
            }, 500);
          }
          // 2026-12-03: 가격예측 공유 딥링크(?pred=1&ref=...) 진입 시 해당 단지·평형 모달 자동 슬라이드업 (비로그인 무료 1건 허용)
          if (window.__pendingPredShareLink && window.__pendingPredShareLink.pred) {
            var pendingPred = window.__pendingPredShareLink;
            window.__pendingPredShareLink = null;
            var targetPredCode = pendingPred.code || (aptData.data[selectedComplexNum] ? String(aptData.data[selectedComplexNum]["검색코드"] || "") : "");
            if (targetPredCode && typeof window.launchPricePredictionModal === "function") {
              if (window.PredTicketManager) {
                window.PredTicketManager.setFreeShareGrant({
                  shareId: pendingPred.ref || "direct",
                  searchCode: targetPredCode,
                  areaKey: pendingPred.areaLabel || "",
                });
              }
              setTimeout(function () {
                window.launchPricePredictionModal(targetPredCode, pendingPred.areaIdx, pendingPred.areaLabel, {
                  fromSharedLink: true,
                });
              }, 260);
            }
          }
        }, 500);

        selectedComplex = "";
      }

      if (typeof complex_list_like_status === "function") {
        complex_list_like_status();
      }
      if (requestedSearchedCode) {
        var searchPosition = searchAndShow(requestedSearchedCode);
        if (searchPosition >= 0 && aptData.data[searchPosition]) {
          $("html").scrollTop(70 * searchPosition);
          if (window._rrHomeFocusOnlyOnce) {
            window._rrHomeFocusOnlyOnce = false;
            var homeRec = aptData.data[searchPosition];
            var hLat = Number(homeRec["Y"]);
            var hLng = Number(homeRec["X"]);
            if (!isNaN(hLat) && !isNaN(hLng) && typeof defaultMap !== "undefined" && defaultMap && typeof naver !== "undefined" && naver.maps) {
              defaultMap.setCenter(new naver.maps.LatLng(hLat, hLng));
              if (typeof defaultMap.setZoom === "function") defaultMap.setZoom(16);
              if (typeof setCenterCoords === "function") {
                try { setCenterCoords(hLat, hLng); } catch (_) {}
              }
            }
          } else {
            showDetail(searchPosition, true);
          }
        } else {
          var notFoundMessage = isEn ? "The selected complex is not available in this month data." : "선택한 단지를 현재 월 데이터에서 찾을 수 없습니다.";
          $("#dataList").prepend("<div class='text-center py-3'>" + notFoundMessage + "</div>");
        }
        if (searched_code === requestedSearchedCode) {
          searched_code = "";
          searched_region = "";
        }
      }
      var pendingShortPred = window.__pendingShortPred || null;
      if (pendingShortPred) {
        window.__pendingShortPred = null;
      }
      var pendingShortGli = window.__pendingShortGli || null;
      if (pendingShortGli) {
        window.__pendingShortGli = null;
      }
      if (!openedDetailFromMarker && !pendingShortPred) {
        $("#pageLoadingBack").remove();
      }
      showHideListFiltered(aptData);
      notifyNativeAppReady();
      if (typeof window.rrScheduleAdjacentRegionPrefetch === "function") {
        window.rrScheduleAdjacentRegionPrefetch(month, region);
      }

      // 2026-12-23: 동별 고/저평가 아파트 분석 단축 공유 링크 진입 시 해당 동 차트 모달 자동 표시
      if (pendingShortGli && typeof showGraphChart === "function") {
        setTimeout(function () {
          showGraphChart(pendingShortGli.dong || "");
        }, 120);
      }

      // 2026-12-14: 메인 지도/목록 초기화가 모두 끝난 뒤, 예약된 가격예측 공유 모달 표시 (로딩 화면 유지 후 자연스럽게 전환)
      if (pendingShortPred && pendingShortPred.code && typeof window.launchPricePredictionModal === "function") {
        var inCurrentAptData = aptData && Array.isArray(aptData.data) && aptData.data.some(function (row) {
          return String(row["검색코드"]) === pendingShortPred.code;
        });
        var launchReadyShortPred = function (districtData) {
          $("#pageLoadingBack").remove();
          window.launchPricePredictionModal(pendingShortPred.code, pendingShortPred.areaIdx, pendingShortPred.area, {
            fromSharedLink: true,
            aptName: pendingShortPred.name,
            rankingData: (districtData && Array.isArray(districtData.data)) ? districtData : undefined
          });
        };
        if (inCurrentAptData || !pendingShortPred.gungu || typeof window.rrFetchMonthlyJson !== "function") {
          launchReadyShortPred(null);
        } else {
          window.rrFetchMonthlyJson(selectedMonth, pendingShortPred.gungu + ".json", update_ver)
            .then(function (districtJson) {
              launchReadyShortPred(districtJson);
            })
            .catch(function () {
              launchReadyShortPred(null);
            });
        }
      }
    }, function (error) {
      if (requestId !== latestRegionDataRequestId) return;
      console.error("Region data load failed:", error);
      notifyNativeAppLoadFailed();
      $("#pageLoadingBack").remove();
      var loadErrorMessage = isEn ? "Failed to load this region. Please try again." : "지역 정보를 불러오지 못했습니다. 다시 시도해 주세요.";
      $("#dataList").html("<div class='text-center py-3'>" + loadErrorMessage + "<br><button type='button' class='btn btn-outline-secondary btn-sm mt-2' onclick='updateRegion()'>" + (isEn ? "Retry" : "다시 시도") + "</button></div>");
    });

  showWeight();
  saveLocalStorage();
}

/**
 * @function searchAndShow
 * @description 통합검색 결과 클릭 혹은 외부 유입 코드를 통해 유입된 경우, 특정 아파트 검색코드를 검색하여 전체 리스트 내에서의 배열 인덱스를 찾아 반환합니다.
 * @param {string} searched_code - 찾고자 하는 아파트 고유 검색코드
 * @returns {number} 현재 데이터 리스트 내에서의 해당 아파트 인덱스
 */
// 수정일: 2026-10-05 — 단지코드와 검색코드를 모두 확인하고 미검색 시 -1을 반환합니다.
function searchAndShow(searched_code) {
  findArray = "";
  if (sortSelection != "sortDefault") {
    findArray = sortData.data;
  } else {
    findArray = aptData.data;
  }

  var itemNums = findArray.length;
  for (var p = 0; p < itemNums; p++) {
    var aptCode = findArray[p]["검색코드"] || findArray[p]["코드"];
    if (String(aptCode) == String(searched_code)) {
      return p;
    }
  }
  return -1;
}

var detail_loading = false;

/**
 * @function showDetail
 * @description 아파트 리스트 아이템 또는 지도 마커 클릭 시 동작하며, 상세 입지 등급(S/A/B/C), 교통(30분/1시간 도착역), 교육(학업성취도, 학원가), 인프라, 실거래 가격 추이 차트, 층간소음 여부 등의 정밀 분석 모달창을 빌드하여 보여줍니다.
 * @param {number} index - 상세 정보를 볼 아파트 데이터의 배열 인덱스
 */
// 수정일: 2026-10-05 — 유효한 단지 데이터만 열고 검색 선택은 해당 단지를 지도 중심에 둡니다.
function showDetail(index, forceMapCenter) {
  index = Number(index);
  if (!sortData || !sortData.data || !Number.isInteger(index) || index < 0 || !sortData.data[index]) {
    detail_loading = false;
    return false;
  }

  if (isMobile) {
    $(".modal-backdrop").css({ width: "100%" });
    $("#baseModal").css({ width: "100%" });
  } else {
    $(".modal-backdrop").css({ width: "600px" });
    $("#baseModal").css({ width: "600px" });
  }

  detail_loading = true;
  titleHtml = "";
  detailHtml = "";
  footerHtml = "";
  var avgTransportScore = 0;

  aptData = sortData;

  var aptName = aptData.data[index]["아파트명"];
  if (isEn) {
    aptName = aptData.data[index]["APT_Name_EN"];
  }
  if (aptData.data[index]["rank"] == null || aptData.data[index]["rank"] == undefined) {
    aptData.data[index]["rank"] = 0;
  }
  var rank = aptData.data[index]["rank"].toFixed();
  var apt_m = aptData.data[index]["전용면적(m2)"];
  var apt_p = aptData.data[index]["전용면적(평)"];
  var apt_type = aptData.data[index]["매매타입"];
  var sidoVal = $("#sido option:selected").val();
  var gunguVal = $("#gungu option:selected").val();
  var aptAddress = aptData.data[index]["도로명주소"];
  if (isEn) {
    aptAddress = aptData.data[index]["Road_Addr_EN"];
  }
  var legalAddress = aptData.data[index]["법정동주소"];
  if (isEn) {
    legalAddress = aptData.data[index]["Law_Addr_EN"];
  }

  var aptValue = Math.round(aptData.data[index]["가치 총점"] * 100) / 100;
  var aptDuration = aptData.data[index]["준공년차"];
  var aptYear = "";
  var short_name = $("#sido option:selected").text() + " " + $("#gungu option:selected").text();

  var aptRank = "";

  complex_grade = setGrade(aptValue);

  changeMetaTag(aptName, legalAddress, rank, $("#gungu option:selected").text(), kakaoShareURL, aptValue);

  //post(aptName, log_date, short_name)

  if (sortSelection == "sortDefault" && rearrangeAPTSelection == "rearrangeScore") {
    aptRank = isEn ? ("Rank " + rank + "/" + aptData.data[itemNum - 1]["rank"]) : (rank + "/" + aptData.data[itemNum - 1]["rank"] + tSafe("ui.report.rank_suffix", "위"));
  } else {
    aptRank = isEn ? ("Rank " + (Number(index) + 1) + "/" + itemNum) : (Number(index) + 1 + "/" + itemNum + tSafe("ui.report.rank_suffix", "위"));
  }

  if (Number(selectedMonth) > 202211) {
    eventURL = aptData.data[index]["sURL"];
  } else {
    eventURL = "";
  }

  gtag("event", "아파트상세", {
    event_category: short_name,
    event_label: aptName + "(" + short_name + ")",
  });

  var tReconstruction = tSafe("ui.report.reconstruction", "재건축");
  var tExpected = tSafe("ui.report.presale_expected", "예정");
  var tPresaleScheduled = tSafe("ui.report.presale_scheduled", "분양예정");
  var tReconstructionEligible = tSafe("ui.report.reconstruction_eligible", "재건축");
  var tYearsSuffix = tSafe("ui.report.years_suffix", "년차");

  //aptData.data[index]["준공년월"]을 영어표기법으로 변환하여 aptYear_en에 저장 (예: "Mar 2023")
  aptYear = aptData.data[index]["준공년월"]
  aptYear_en = new Date(aptData.data[index]["준공년월"]).toLocaleString("en-US", { month: "short", year: "numeric" });
  if (isEn) {
    aptYear = aptYear_en
  }

  if (apt_type == "아파트") {
    aptYear = aptYear + " (" + aptDuration + tYearsSuffix + ")";
  }
  if (apt_type == "재건축") {
    aptYear = aptYear + " (" + aptDuration + tYearsSuffix + ", " + tReconstruction + ")";
  }
  if (apt_type == "분양권") {
    aptYear = "(" + (isEn ? "Pre-sale" : "분양권") + ", " + aptYear + " " + tExpected + ")";
  }
  if (apt_type == "분양(예정)") {
    aptYear = "(" + tPresaleScheduled + ")";
  }

  var tStationSuffix = tSafe("ui.report.station_suffix", "역");
  var tCountSuffix = isEn ? "" : "개";
  var rrTransHelper = window.RRTransportHelper;
  var curAptRow = aptData.data[index];
  var transLabels = rrTransHelper ? rrTransHelper.getTransportLabels(curAptRow, isEn, selectedMonth, tSafe) : null;

  var nearestStation = rrTransHelper
    ? rrTransHelper.formatNearestTransit(curAptRow, isEn, selectedMonth)
    : (isEn
        ? (curAptRow["closest_station"] + " (" + (Math.round(curAptRow["가까운역거리"] * 100) / 100).toFixed() + "m)")
        : (curAptRow["가까운역이름"] + tStationSuffix + "(" + (Math.round(curAptRow["가까운역거리"] * 100) / 100).toFixed() + "m)"));
  var stationArea = curAptRow["역세권여부"];
  var stationPoint_30m = curAptRow["30분이내주요거점역"];
  var stationPoint_1h = curAptRow["1시간이내주요거점역"];
  var departmentStore_3km = aptData.data[index]["3km이내백화점수"] + tCountSuffix;
  var OutletMall_5km = aptData.data[index]["5km이내아울렛몰수"] + tCountSuffix;
  var bigMart_1km = aptData.data[index]["1km이내대형먀트수"] + tCountSuffix;
  var bank_500m = aptData.data[index]["500m이내은행수"] + tCountSuffix;
  var hospital_500m = aptData.data[index]["500m이내병원수"] + tCountSuffix;
  var bigHospital_5km = aptData.data[index]["5km이내대형병원수"] + tCountSuffix;
  var park_500m = aptData.data[index]["500m이내공원수"] + tCountSuffix;
  var big_park_1km = aptData.data[index]["800m이내대형공원수"] + tCountSuffix;
  var harmful_3km = aptData.data[index]["3km이내혐오시설수"] + tCountSuffix;
  var pSchool_edu = aptData.data[index]["초등학교학업성취도"];
  var pSchool_distance = aptData.data[index]["초등학교거리"];
  var mSchool_edu = aptData.data[index]["중학교학업성취도"];
  mSchool_edu = Number(mSchool_edu).toFixed(1) + "%";

  var academyCount = aptData.data[index]["500m이내학원가"];
  var academyTotal = aptData.data[index]["500m이내학원수"];
  var academy_edu = isEn
    ? (academyCount + " area(s) (" + academyTotal + " in total)")
    : (academyCount + "개(총 " + academyTotal + "개 학원)");

  if (Number(selectedMonth) > 202208) {
    var academyCountLong = aptData.data[index]["1km이내학원가"];
    var academyTotalLong = aptData.data[index]["1km이내학원수"];
    var academy_edu_long = isEn
      ? (academyCountLong + " area(s) (" + academyTotalLong + " in total)")
      : (academyCountLong + "개(총 " + academyTotalLong + "개 학원)");
  }

  var marketCount = aptData.data[index]["300m이내상권"];
  var marketTotal = aptData.data[index]["300m이내점포수"];
  var market_infra = isEn
    ? (marketCount + " area(s) (" + marketTotal + " in total)")
    : (marketCount + "개(총 " + marketTotal + "개 지점)");

  var livingScore = (Math.round(aptData.data[index]["주거총점"] * 100) / 100).toFixed(2);
  var transportScore = (Math.round(aptData.data[index]["교통총점"] * 100) / 100).toFixed(2);
  var infraScore = (Math.round(aptData.data[index]["인프라총점"] * 100) / 100).toFixed(2);
  var eduScore = (Math.round(aptData.data[index]["학군총점"] * 100) / 100).toFixed(2);
  var area_info = aptData.data[index]["area_info"];
  if (Number(selectedMonth) > 202203) {
    var maintainance = aptData.data[index]["maintenance"];
  }
  var rooms = aptData.data[index]["room"];
  var baths = aptData.data[index]["bath"];
  var house_num = aptData.data[index]["세대수"];
  if (house_num == null || house_num == undefined || house_num == "") {
    house_num = "--";
  }
  var parking = aptData.data[index]["주차"];
  var heating = aptData.data[index]["난방"];
  var entrance = aptData.data[index]["현관구조"];
  if (isEn) {
    if (parking && typeof parking === 'string') {
      //parking에 데이터가 없으면 "TBD"로 표기
      if (parking == "" || parking == null || parking == undefined || parking == "미정") {
        parking = "TBD";
      }
      else {
        parking = parking.replace("세대당 ", "").replace("대", " per household");
      }
    }
    if (heating && typeof heating === 'string') {
      var heatingDict = {
        "개별난방": "Individual",
        "지역난방": "District",
        "중앙난방": "Central",
        "도시가스": "City Gas",
        "미정": "TBD"
      };
      heating = heatingDict[heating] || heating;
    }
    if (entrance && typeof entrance === 'string') {
      var entranceDict = {
        "계단식": "Staircase",
        "복도식": "Corridor",
        "복합식": "Mixed",
        "미정": "TBD"
      };
      entrance = entranceDict[entrance] || entrance;
    }
  }
  var sales_info = aptData.data[index]["sales_info"];
  var price_per = aptData.data[index]["price_per"];
  var floor_noise = aptData.data[index]["층간소음"];

  var searchCode = aptData.data[index]["검색코드"];
  var coord_y = aptData.data[index]["Y"];
  var coord_x = aptData.data[index]["X"];

  var drink_pub = aptData.data[index]["300m이내유흥주점"];
  var daran_pub = aptData.data[index]["300m이내단란주점"];
  var motel = aptData.data[index]["300m이내모텔"];

  var last_sales = aptData.data[index]["last_sales"].split(",");
  var last_sales_date = last_sales[0].toString();
  var last_sales_price = last_sales[1].toString();
  var last_sales_area = last_sales[2];

  detail_complex = aptName;
  detail_searchCode = searchCode;
  // 2026-12-30: 방문/랭커스톡 로딩은 #aptDetail DOM 주입 완료 후 실행(타 지역구 검색 점프 시 DOM 덮어쓰기 경합 방지)

  var rent_info = aptData.data[index]["rent_info"];
  var rent_ratio = aptData.data[index]["rent_ratio"];
  var last_rent = aptData.data[index]["last_rent"].split(",");
  var last_rent_date = last_rent[0].toString();
  var last_rent_price = last_rent[1].toString();
  var last_rent_area = last_rent[2];

  var floor_rate = aptData.data[index]["용적률"];
  if (floor_rate == "0" || floor_rate == 0 || floor_rate == undefined || isNaN(floor_rate)) {
    floor_rate = "--%";
  } else {
    floor_rate = Number(aptData.data[index]["용적률"]).toFixed(0) + "%";
  }

  var cover_rate = aptData.data[index]["건폐율"];
  if (cover_rate == "0" || cover_rate == 0 || cover_rate == undefined || isNaN(cover_rate)) {
    cover_rate = "--%";
  } else {
    cover_rate = Number(aptData.data[index]["건폐율"]).toFixed(0) + "%";
  }

  var populationScore = Math.round(aptData.data[index]["인구총점"] * 100) / 100;
  var jobScore = Math.round(aptData.data[index]["일자리총점"] * 100) / 100;

  shareURL = aptData.data[index]["sURL"];
  kakaoShareURL = "https://www.realrankus.com" + "?reg=" + selectedRegion + "&sub=" + selectedSubRegion + "&mon=" + selectedMonth + "&complex=" + index + "&sort=" + sortSelection + "&apt=" + short_name + " " + aptName;

  //타이틀
  //titleHtml += "<div class='popupTitle'>" + aptName + " " + apt_p + "(" + apt_m + ")</div>";
  //titleHtml += "<div class='popupTitle'><a href='#' onclick='return false;' style='text-decoration: none; color: black'>" + aptName + "</a></div>";
  titleHtml += `
        <div class='popupTitle'><h1 style='font-size: 1em; font-weight:600'>${aptName}</h1></div>
        <div class='popupSubtitle'>${aptYear}</div>
      `;

  //aptAddress가 null인경우 방어코드 추가
  if (aptAddress == null || aptAddress == undefined) {
    aptAddress = "--";
  }

  if (apt_type == "분양권" || apt_type == "분양(예정)") {
    titleHtml += `<div class='popupSubtitle'>${legalAddress}</div>`;
  } else {
    titleHtml += `
          <div class='popupSubtitle' style='font-size: 0.6em'>${isEn ? "(Road)" : "(신)"} ${aptAddress}</div>
          <div class='popupSubtitle' style='font-size: 0.6em'>${isEn ? "(Jibun)" : "(구)"} ${legalAddress}</div>
        `;
  }

  // 2026-12-03: 가격예측 진입점(최상단 배너 / 실거래가 상단 1줄 티저 / #footer 고정 버튼)용 대표 평형 산출
  var predAreaList = (typeof area_info === "string" && area_info) ? area_info.split(",") : [];
  var predSalesList = (typeof sales_info === "string" && sales_info) ? sales_info.split(",") : [];
  var predDefaultAreaIdx = -1;
  var predDefaultAreaLabel = "";
  if (apt_type != "분양(예정)" && predAreaList.length > 0) {
    var normLastArea = (last_sales_area || "").trim();
    for (var pk = 0; pk < predAreaList.length; pk++) {
      var pSale = (predSalesList[pk] || "").trim();
      if (!pSale || pSale === "거래 정보 없음") continue;
      if (predDefaultAreaIdx === -1) {
        predDefaultAreaIdx = pk;
        predDefaultAreaLabel = (predAreaList[pk] || "").trim();
      }
      if (normLastArea && (predAreaList[pk] || "").indexOf(normLastArea) !== -1) {
        predDefaultAreaIdx = pk;
        predDefaultAreaLabel = (predAreaList[pk] || "").trim();
        break;
      }
    }
  }
  var hasPredEntry = predDefaultAreaIdx >= 0;
  var canUsePredGlobal = canUsePricePredictionFeature();
  var predDefaultAreaDisplay = isEn ? predDefaultAreaLabel.replace(/평/g, "py") : predDefaultAreaLabel;
  var safeDefaultAreaArg = predDefaultAreaDisplay.replace(/'/g, "\\'");
  var tPredEntryName = isEn ? "Price Forecast" : "가격예측";
  var tPredEntrySoon = isEn ? "Soon" : "준비중";

  if (hasPredEntry) {
    var topBannerSub = isEn
      ? "Market price forecast by location & macro data"
      : "입지/거시지표 기반 시장 가격 예측";
    var topBannerCta = canUsePredGlobal
      ? `${isEn ? "View" : "분석 보기"} <i class='fa-solid fa-angle-right'></i>`
      : tPredEntrySoon;
    detailHtml += `
        <div class='baseModalPredTopWrap' data-html2canvas-ignore='true'>
        <button type='button' class='baseModalPredTopBanner${canUsePredGlobal ? "" : " is-soon"}' data-html2canvas-ignore='true' onclick="openPricePredictionModal(${predDefaultAreaIdx}, '${safeDefaultAreaArg}')">
          <div class='baseModalPredTopLeft'>
            <span class='baseModalPredTopIcon'><i class='fa-solid fa-chart-line'></i></span>
            <div class='baseModalPredTopText'>
              <div class='baseModalPredTopTitleRow'>
                <strong class='baseModalPredTopTitle'>${tPredEntryName}</strong>
                ${predDefaultAreaDisplay ? `<span class='baseModalPredTopArea'>${predDefaultAreaDisplay}</span>` : ""}
                <span class='baseModalPredTopTicket' data-pred-ticket-badge='compact'></span>
              </div>
              <div class='baseModalPredTopSub'>${topBannerSub}</div>
            </div>
          </div>
          <span class='baseModalPredTopCta'>${topBannerCta}</span>
        </button>
        </div>
      `;
  }

  // 2026-12-27: 방문 + 좋아요 2줄 슬림 통합 카드 (상단 방문횟수 + 하단 4항목 인라인 버튼)
  var likeColCount = stationArea != "NA" ? 4 : 3;
  detailHtml += `
        <div class='card rr-visit-like-card'>
        <div class='vl-slim-top'>
          <div id='complex_visit_info' data-complex-code='${searchCode}'><div class='spinner-border spinner-border-sm' role='status'></div></div>
        </div>
        <div class='card-body vl-slim-body'>
        <div class='complex_like vl-slim-grid' style='grid-template-columns: repeat(${likeColCount}, 1fr);'>
      `;

  detailHtml += `
              <div class='complex_like_category'>
              <div class='complex_like_living vl-slim-btn' onclick='complex_like_updown("living", "${searchCode}", "${aptName}")'>
              <div class='complex_like_name'>${tSafe('ui.report.living', '주거')}</div>
              <div class='complex_like_num' id='complex_like_living_${searchCode}'>
              <div class='complex_like_thumb'><i class='fa-regular fa-thumbs-up'></i></div>
              <div id='complex_like_num_living_${searchCode}'>##</div>
              </div>
              </div>
              </div>
            `;

  if (stationArea != "NA") {
    detailHtml += `
                <div class='complex_like_category'>
                <div class='complex_like_trans vl-slim-btn' onclick='complex_like_updown("trans", "${searchCode}", "${aptName}")'>
                <div class='complex_like_name'>${tSafe('ui.report.transport', '교통')}</div>
                <div class='complex_like_num' id='complex_like_trans_${searchCode}'>
                <div class='complex_like_thumb'><i class='fa-regular fa-thumbs-up'></i></div>
                <div id='complex_like_num_trans_${searchCode}'>##</div>
                </div>
                </div>
                </div>
              `;
  }

  detailHtml += `
              <div class='complex_like_category'>
              <div class='complex_like_infra vl-slim-btn' onclick='complex_like_updown("infra", "${searchCode}", "${aptName}")'>
              <div class='complex_like_name'>${tSafe('ui.report.infra', '인프라')}</div>
              <div class='complex_like_num' id='complex_like_infra_${searchCode}'>
              <div class='complex_like_thumb'><i class='fa-regular fa-thumbs-up'></i></div>
              <div id='complex_like_num_infra_${searchCode}'>##</div>
              </div>
              </div>
              </div>
            `;

  detailHtml += `
              <div class='complex_like_category'>
              <div class='complex_like_edu vl-slim-btn' onclick='complex_like_updown("edu", "${searchCode}", "${aptName}")'>
              <div class='complex_like_name'>${tSafe('ui.report.education', '교육')}</div>
              <div class='complex_like_num' id='complex_like_edu_${searchCode}'>
              <div class='complex_like_thumb'><i class='fa-regular fa-thumbs-up'></i></div>
              <div id='complex_like_num_edu_${searchCode}'>##</div>
              </div>
              </div>
              </div>
            `;

  detailHtml += `
            </div>
            </div>
            </div>
          `;

  //랭커스톡
  var tCommentPopTitleText = tSafe('ui.report.comment_pop_title', '{count}개의 우리 단지 랭커스톡').replace('{count}', '#');
  detailHtml += `
        <div class='card' onClick='showCommentWindow("${searchCode}")'>
        <div class='card-header'>
        <div class='popTitle' id='comment_popTitle'><div><i class='fa-regular fa-comment'></i>&nbsp&nbsp${tCommentPopTitleText}</div>
        <div></div>
        </div></div>
        <div class='card-body' id='comment_sample'></div>
        </div>
        </div>
      `;

  //총점,순위 (2026-11-07: #baseModal 이미지 캡처 타깃 식별자 data-capture-card 추가)
  detailHtml += `
        <div class='card' data-capture-card='rank'>
        <div class='card-header'>
      `;

  var sortName = "";

  if (sortSelection == "sortDefault") {
    sortName = tSafe("ui.report.sort_default", "균형잡힌");
  }
  if (sortSelection == "sortLiving") {
    sortName = tSafe("ui.report.sort_living", "주거우선");
  }
  if (sortSelection == "sortTrans") {
    sortName = tSafe("ui.report.sort_trans", "교통우선");
  }
  if (sortSelection == "sortInfra") {
    sortName = tSafe("ui.report.sort_infra", "인프라우선");
  }
  if (sortSelection == "sortEdu") {
    sortName = tSafe("ui.report.sort_edu", "교육우선");
  }
  if (sortSelection == "sortCustom") {
    sortName = tSafe("ui.report.sort_custom", "커스텀");
  }

  if (rearrangeAPTSelection == "rearrangeRank") {
    sortName = tSafe("ui.report.rearrange_rank", "순위변동순");
  }
  if (rearrangeAPTSelection == "rearrangePrice") {
    sortName = tSafe("ui.report.rearrange_price", "실거래가순");
  }
  if (rearrangeAPTSelection == "rearrangeNew") {
    sortName = tSafe("ui.report.rearrange_new", "신축순");
  }
  if (rearrangeAPTSelection == "rearrangeHouse") {
    sortName = tSafe("ui.report.rearrange_house", "세대수순");
  }

  detailHtml += `
        <div class='popupSubtitle' style='font-size: 0.75em; text-align: center'>- ${$("#sido option:selected").text()} ${$("#gungu option:selected").text()} -</div>
        <div class='popRank'>Rank ${complex_grade}
      `;

  if (sortSelection == "sortDefault" && (rearrangeAPTSelection == "rearrangeScore" || rearrangeAPTSelection == "rearrangeRank")) {
    detailHtml += `<span class='ranksame'></div></div>`;
  } else {
    detailHtml += `<span class='ranksame'> (${sortName}) </span></div></div>`;
  }
  var value_chart_height = "160px";

  if (isNaN(transportScore) == false) {
    value_chart_height = "180px";
  } else {
    value_chart_height = "160px";
  }

  if (login_status == false) {
    detailHtml += `
            <div class='loginBox'>
            <div id='aptrankLoginGuide'>${tSafe('ui.report.login_guide', '더 자세한 정보와 분석을 확인하세요')}</div>
            <div id='aptrankLoginButton' data-bs-toggle='modal' data-bs-target='#loginModal' onClick='showLogin()'>${tSafe('ui.report.login_button', '리얼랭커스 로그인')}</div>
            </div>
          `;
  } else {
    // 수정일: 2026-10-05 — 상세 모달 그래프에 렌더 완료까지 로딩 상태를 표시합니다.
    detailHtml += `
          <div class='card-body' style='padding-top: 2px'>
          <div class='graph detail-chart-loading is-chart-loading' style='height: 200px'> <canvas id='valueChart'></canvas></div>
          <div class='comment'>${tSafe('ui.report.score_relative_guide', '(지역구의 모든 단지에 대해 100점으로 환산한 상대 점수 입니다.)')}</div>
          </div>
        `;

    detailHtml += `<div class='card-body' style='padding-top: 2px'>`;
    var adminAiDiagBtnHtml =
      typeof window.isRealRankusAdminUser === "function" && window.isRealRankusAdminUser()
        ? `<div id='btn_ai_diagnosis' onclick='openAiDiagnosisModal(aptData.data,${index})'>매수/매도 전략 리포트 <span class='aiDiagAdminBadge'>ADMIN BETA</span></div>`
        : "";
    if (selectedMonth == thisMonth) {
      detailHtml += `
            <div id='advanced_feature'>
            ${adminAiDiagBtnHtml}
            <div class='advanced_feature_row'>
            <div id='rankSimul' onclick='openSimulation(aptData.data,${index})'>${tSafe('ui.report.simul_button', '랭크 시뮬레이션')}</div>
            <div id='btn_complex_compare' onclick='openCompare(aptData.data[${index}])'>${tSafe('ui.report.compare_button', '단지 비교하기')}</div>
            </div>
            <div id='btn_realplanner_start' onclick='openRealPlannerFromComplex(aptData.data[${index}])'>현재 단지부터 답사 코스 만들기 <span id='newFeature'>NEW!!</span></div>
            </div>
          `;
    } else {
      detailHtml += `
            ${adminAiDiagBtnHtml}
            <div id='rankSimul' onclick='openSimulation(aptData.data,${index})'>${tSafe('ui.report.simul_button', '랭크 시뮬레이션')}</div>
            <div id='btn_realplanner_start' onclick='openRealPlannerFromComplex(aptData.data[${index}])'>현재 단지부터 답사 코스 만들기 <span id='newFeature'>NEW!!</span></div>
          `;
    }

    detailHtml += `</div>`;
  }

  detailHtml += `
        <div class='accordion' id='history_accordion'>
        <div class='accordion-item'>
        <button id='btn_history_accordion' class='accordion-button collapsed' type='button' data-bs-toggle='collapse' data-bs-target='#collapseOne' aria-expanded='true' aria-controls='collapseOne'>
        RANK HISTORY</button>
        <div id='collapseOne' class='accordion-collapse collapse' data-bs-parent='#accordionExample'>
        <div class='accordion-body' id='rank_history_area'>
        <div class='graph detail-chart-loading is-chart-loading' style='height: 120px;'> <canvas id='rankChart'></canvas></div>
        </div></div>
        </div></div>
      `;

  detailHtml += `</div></div>`;

  /* [숨김처리: 추후 복원 가능] 기존 리얼레이더맵 단일 카드 & 리얼Fly맵 단독 테스트 카드
  //지도
  detailHtml += `
        <div class='card'>
        <div class='card-header'>
        <div class='popTitle'><i class='fa-solid fa-bullseye'></i>&nbsp&nbsp${tSafe('ui.report.real_radar_map', '리얼레이더맵')}</div>
        </div>
        <div class='card-body' style='padding: 0'>
      `;

  if (apt_type == "분양(예정)") {
    go_url = "https://hogangnono.com/apt/" + searchCode;
  } else {
    if (isMobile) {
      go_url = "https://m.land.naver.com/complex/info/" + searchCode;
    } else {
      go_url = "https://new.land.naver.com/complexes/" + searchCode;
    }
  }
  //detailHtml += "<div id='part_map_wrap' onClick='goMap(go_url)'>";
  detailHtml += `
        <div id='part_map_wrap' onClick='openRadarMap("${searchCode}")'>
        <div id='detail_map'></div>
        </div>
        <div id='aptrankLoginGuide' style='text-align:center; margin-top:5px'>${tSafe('ui.report.map_click_guide', '지도를 선택하면 주변 입지를 확인할 수 있어요!')}</div>
        <div style='padding: 6px 10px 10px 10px;'>
          <button type='button' id='btn_complex_3d_map' data-code='${searchCode}' data-availability='checking' aria-describedby='complex3d_availability_message' disabled onclick='openComplex3dMap("${searchCode}")' style='font-size: 13px; font-weight: 600; padding: 7px 10px; border-radius: 8px; display: flex; align-items: center; justify-content: center; gap: 6px;'>
            <i class='fa-solid fa-cube'></i> ${tSafe('ui.report.complex_3d_btn', '리얼 FLY 맵 [3D BETA]')}
          </button>
          <div id='complex3d_availability_message' role='status' style='margin-top: 5px; text-align: center; font-size: 12px; color: #64748b;'>${isEn ? 'Checking 3D model availability…' : '3D 데이터 확인 중입니다…'}</div>
        </div>
        </div></div></div>
      `;

  //리얼Fly맵 (테스트 카드)
  detailHtml += `
        <div class='card' id='flyMapTestCard'>
        <div class='card-header'>
        <div class='popTitle'><i class='fa-solid fa-cube'></i>&nbsp&nbsp${tSafe('ui.report.real_fly_map', '리얼Fly맵')} <span style='font-size: 11px; font-weight: 700; color: #ffffff; background: #E43B46; padding: 1px 6px; border-radius: 4px; margin-left: 4px; vertical-align: middle;'>TEST</span></div>
        </div>
        <div class='card-body' style='padding: 0'>
          <div id='fly_map_wrap' data-code='${searchCode}' data-availability='checking' onclick='openComplex3dMap("${searchCode}")' style='position: relative; width: 100%; height: 200px; overflow: hidden; cursor: not-allowed; opacity: 0.72; background: linear-gradient(180deg, #f8fafc 0%, #eef2f6 55%, #e2e8f0 100%); display: flex; flex-direction: column; align-items: center; justify-content: center; user-select: none; transition: opacity 0.2s ease, transform 0.2s ease;'>
            <img id='fly_map_preview_img' alt='3D 단지 프리뷰' style='display: none; position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; z-index: 1;' />
            <svg id='fly_map_fallback_svg' viewBox='0 0 360 200' preserveAspectRatio='xMidYMid slice' style='position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;'>
              <defs>
                <linearGradient id='flySkyGrad' x1='0' y1='0' x2='0' y2='1'>
                  <stop offset='0%' stop-color='#2563eb' stop-opacity='0.82'/>
                  <stop offset='55%' stop-color='#38bdf8' stop-opacity='0.65'/>
                  <stop offset='100%' stop-color='#e0f2fe' stop-opacity='0.95'/>
                </linearGradient>
                <radialGradient id='flySunGlow' cx='78%' cy='26%' r='28%'>
                  <stop offset='0%' stop-color='#fef08a' stop-opacity='1'/>
                  <stop offset='45%' stop-color='#fde047' stop-opacity='0.55'/>
                  <stop offset='100%' stop-color='#fde047' stop-opacity='0'/>
                </radialGradient>
              </defs>
              <rect width='360' height='200' fill='url(#flySkyGrad)'/>
              <circle cx='280' cy='52' r='54' fill='url(#flySunGlow)'/>
              <circle cx='280' cy='52' r='13' fill='#fef9c3'/>
              <path d='M0 154 Q90 140 180 152 T360 148 L360 200 L0 200 Z' fill='#a7f3d0' opacity='0.65'/>
              <path d='M0 168 Q110 156 220 168 T360 164 L360 200 L0 200 Z' fill='#6ee7b7' opacity='0.55'/>
              <!-- Stylized 3D isometric apartment blocks -->
              <g transform='translate(72, 66)'>
                <polygon points='0,24 28,10 56,24 28,38' fill='#f8fafc'/>
                <polygon points='0,24 28,38 28,108 0,94' fill='#cbd5e1'/>
                <polygon points='28,38 56,24 56,94 28,108' fill='#94a3b8'/>
                <line x1='8' y1='42' x2='22' y2='49' stroke='#38bdf8' stroke-width='2.5'/>
                <line x1='8' y1='56' x2='22' y2='63' stroke='#38bdf8' stroke-width='2.5'/>
                <line x1='8' y1='70' x2='22' y2='77' stroke='#38bdf8' stroke-width='2.5'/>
                <line x1='34' y1='49' x2='48' y2='42' stroke='#64748b' stroke-width='2.5'/>
                <line x1='34' y1='63' x2='48' y2='56' stroke='#64748b' stroke-width='2.5'/>
                <line x1='34' y1='77' x2='48' y2='70' stroke='#64748b' stroke-width='2.5'/>
              </g>
              <g transform='translate(146, 44)'>
                <polygon points='0,26 34,10 68,26 34,42' fill='#ffffff'/>
                <polygon points='0,26 34,42 34,132 0,116' fill='#e2e8f0'/>
                <polygon points='34,42 68,26 68,116 34,132' fill='#94a3b8'/>
                <line x1='10' y1='48' x2='26' y2='56' stroke='#0284c7' stroke-width='2.8'/>
                <line x1='10' y1='64' x2='26' y2='72' stroke='#0284c7' stroke-width='2.8'/>
                <line x1='10' y1='80' x2='26' y2='88' stroke='#0284c7' stroke-width='2.8'/>
                <line x1='10' y1='96' x2='26' y2='104' stroke='#0284c7' stroke-width='2.8'/>
                <line x1='42' y1='56' x2='58' y2='48' stroke='#475569' stroke-width='2.8'/>
                <line x1='42' y1='72' x2='58' y2='64' stroke='#475569' stroke-width='2.8'/>
                <line x1='42' y1='88' x2='58' y2='80' stroke='#475569' stroke-width='2.8'/>
                <line x1='42' y1='104' x2='58' y2='96' stroke='#475569' stroke-width='2.8'/>
              </g>
              <g transform='translate(228, 76)'>
                <polygon points='0,20 26,8 52,20 26,32' fill='#f8fafc'/>
                <polygon points='0,20 26,32 26,98 0,86' fill='#cbd5e1'/>
                <polygon points='26,32 52,20 52,86 26,98' fill='#94a3b8'/>
                <line x1='7' y1='38' x2='20' y2='44' stroke='#38bdf8' stroke-width='2.2'/>
                <line x1='7' y1='52' x2='20' y2='58' stroke='#38bdf8' stroke-width='2.2'/>
                <line x1='7' y1='66' x2='20' y2='72' stroke='#38bdf8' stroke-width='2.2'/>
              </g>
            </svg>
            <div id='fly_map_overlay_box' style='position: relative; z-index: 2; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 16px; border-radius: 12px; background: rgba(15, 23, 42, 0.56); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); color: #ffffff; box-shadow: 0 6px 18px rgba(15, 23, 42, 0.25);'>
              <div style='font-size: 14px; font-weight: 700; display: flex; align-items: center; gap: 6px;'>
                <i class='fa-solid fa-cube' style='color: #38bdf8;'></i>
                <span>${tSafe('ui.report.fly_map_launch_title', '3D 단지 모형 / 실시간 일조량 보기')}</span>
              </div>
              <div id='fly_map_status_badge' style='font-size: 12px; font-weight: 600; color: #e2e8f0;'>${isEn ? 'Checking 3D model availability…' : '3D 데이터 확인 중입니다…'}</div>
            </div>
            <div id='fly_map_launch_pill' style='display: none; position: absolute; right: 10px; bottom: 10px; z-index: 3; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 999px; background: rgba(15, 23, 42, 0.72); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); color: #ffffff; font-size: 12px; font-weight: 700; box-shadow: 0 4px 12px rgba(15, 23, 42, 0.28); pointer-events: none;'>
              <i class='fa-solid fa-cube' style='color: #38bdf8;'></i>
              <span>${isEn ? 'Open 3D Fly Map →' : '3D 리얼Fly맵 실행 →'}</span>
            </div>
          </div>
          <div id='flyMapGuide' style='text-align:center; margin-top:5px; padding-bottom:5px; font-size:0.85em;'>${tSafe('ui.report.fly_map_click_guide', '3D 지도를 선택하면 일조량, 조망, 동호수를 입체로 확인할 수 있어요!')}</div>
        </div></div>
      `;
  */

  //리얼레이더맵 · 리얼Fly맵 좌우 분할 카드 (대각선 구분 테스트)
  detailHtml += `
        <div class='card' id='dualMapTestCard' style='overflow: hidden;'>
        <div class='card-body' style='padding: 0;'>
          <div id='dual_map_split_box' style='position: relative; width: 100%; height: 190px; overflow: hidden; background: #e5ddd0;'>
            <div id='dual_radar_btn' role='button' tabindex='0' onclick='openRadarMap("${searchCode}")' style='position: absolute; inset: 0; clip-path: polygon(0 0, 56% 0, 44% 100%, 0 100%); -webkit-clip-path: polygon(0 0, 56% 0, 44% 100%, 0 100%); background: #f1f5f9; cursor: pointer; user-select: none; z-index: 1;'>
              <div id='dual_radar_map' style='position: absolute; left: 0; top: 0; width: 56%; height: 100%; pointer-events: none;'></div>
              <div style='position: absolute; top: 10px; left: 10px; z-index: 5; display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 999px; background: rgba(255, 255, 255, 0.88); border: 1px solid rgba(148, 163, 184, 0.35); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); color: #1e293b; font-size: 12px; font-weight: 700; box-shadow: 0 2px 6px rgba(15, 23, 42, 0.12); pointer-events: none;'>
                <i class='fa-solid fa-bullseye' style='color: #1e293b;'></i>
                <span>${tSafe('ui.report.real_radar_map', '리얼레이더맵')}</span>
              </div>
            </div>
            <div id='dual_fly_map_wrap' role='button' tabindex='0' data-code='${searchCode}' data-availability='checking' onclick='openComplex3dMap("${searchCode}")' style='position: absolute; inset: 0; clip-path: polygon(56% 0, 100% 0, 100% 100%, 44% 100%); -webkit-clip-path: polygon(56% 0, 100% 0, 100% 100%, 44% 100%); background: linear-gradient(180deg, #faf6ef 0%, #e5ddd0 100%); cursor: not-allowed; opacity: 0.72; user-select: none; transition: opacity 0.2s ease; z-index: 2;'>
              <img id='dual_fly_preview_img' alt='리얼Fly맵 프리뷰' style='display: none; position: absolute; right: 0; top: 0; width: 58%; height: 100%; object-fit: cover; object-position: right center; pointer-events: none; z-index: 1;' />
              <div id='dual_fly_status_text' style='position: absolute; right: 0; top: 0; width: 52%; height: 100%; display: flex; align-items: center; justify-content: center; z-index: 2; font-size: 11px; font-weight: 600; color: #64748b; text-align: center; padding: 0 8px;'>${isEn ? 'Loading…' : '불러오는 중…'}</div>
              <div style='position: absolute; bottom: 10px; right: 10px; z-index: 5; display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 999px; background: rgba(255, 255, 255, 0.88); border: 1px solid rgba(148, 163, 184, 0.35); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); color: #1e293b; font-size: 12px; font-weight: 700; box-shadow: 0 2px 6px rgba(15, 23, 42, 0.12); pointer-events: none;'>
                <i class='fa-solid fa-cube' style='color: #1e293b;'></i>
                <span>${tSafe('ui.report.real_fly_map', '리얼Fly맵')}</span>
              </div>
            </div>
            <svg viewBox='0 0 100 100' preserveAspectRatio='none' style='position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 4;'>
              <line x1='56' y1='0' x2='44' y2='100' stroke='rgba(255, 255, 255, 0.92)' stroke-width='2.5' vector-effect='non-scaling-stroke' />
            </svg>
          </div>
          <div style='display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 6px 10px 8px 10px; background: #ffffff; border-top: 1px solid #e2e8f0;'>
            <div style='text-align: center; font-size: 11px; color: #64748b; line-height: 1.35;'>${tSafe('ui.report.dual_radar_desc', '걸어서 누리는 동네의 모든 것')}</div>
            <div style='text-align: center; font-size: 11px; color: #64748b; line-height: 1.35;'>${tSafe('ui.report.dual_fly_desc', '집 안으로 들어오는 빛과 풍경')}</div>
          </div>
        </div></div>
      `;

  //주거 (2026-11-07: #baseModal 이미지 캡처 평가 카드 식별자 추가)
  detailHtml += `
        <div class='card' data-capture-card='eval'>
        <div class='card-header' style='display:flex; align-items:center; justify-content:space-between; gap:8px;'>
        <div class='popTitle'><i class='fas fa-home'></i>&nbsp&nbsp${tSafe('ui.report.living', '주거')}</div>
        <button type='button' id='btn_floorplan_header' data-code='${searchCode}' onclick='openFloorplan3d("${searchCode}")' style='display:none; align-items:center; gap:5px; padding:4px 11px; border-radius:999px; border:1px solid #334155; background:#1e293b; color:#ffffff; font-size:12px; font-weight:700; cursor:pointer; white-space:nowrap; box-shadow:0 2px 6px rgba(15,23,42,0.22); transition:all 0.15s ease;' onmouseover='this.style.background="#0f172a";this.style.boxShadow="0 4px 10px rgba(15,23,42,0.32)";this.style.transform="translateY(-1px)";' onmouseout='this.style.background="#1e293b";this.style.boxShadow="0 2px 6px rgba(15,23,42,0.22)";this.style.transform="none";'>
          <i class='fa-regular fa-map' style='color:#e2e8f0;'></i> ${isEn ? 'Floorplan' : '평면도 보기'}
        </button>
        </div>
        <div class='card-body'>
        <div id='popLiving'>
      `;
  if (login_status) {
    detailHtml += `<div class='graph detail-chart-loading is-chart-loading' style='height: 120px'> <canvas id='livingChart'></canvas></div>`;
    if (apt_type == "분양(예정)") {
      detailHtml += `<div class='comment'>${isEn ? "'TBD' items are replaced with averages for calculation,<br>and scores may change with future updates." : "'미정' 항목이 있는 경우 평균치로 대체되어 계산되며,<br>향후 정보 업데이트에 따라 점수가 변경될 수 있습니다."}</div><hr>`;
    }
    if (apt_type == "재건축") {
      detailHtml += `<div class='comment'>${isEn ? "For reconstruction, the score is calculated using FAR and building coverage,<br>considering the future possibility of new construction." : "재건축의 경우, 향후 신축이 될 가능성을 고려하여<br>용적률과 건폐율로 주거 점수를 계산합니다."}</div><hr>`;
    }
  }
  detailHtml += `<div class='popTable'>`;

  var tPremiumApplied = tSafe("ui.report.premium_applied", "적용");
  var tHouseNumLabel = tSafe("ui.report.house_num_label", "세대수");
  var tHouseNumUnit = tSafe("ui.report.house_num_unit", "세대");
  var tUndetermined = tSafe("ui.report.undetermined", "미정");
  var tFloorRateLabel = tSafe("ui.report.floor_rate_label", "용적률");
  var tCoverRateLabel = tSafe("ui.report.cover_rate_label", "건폐율");
  var tParkingLabel = tSafe("ui.report.parking_label", "주차");
  var tHeatingLabel = tSafe("ui.report.heating_label", "난방방식");
  var tEntranceLabel = tSafe("ui.report.entrance_label", "현관구조");

  if (Number(selectedMonth) > 202205 && aptData.data[index]["한강"] > 0) {
    detailHtml += `<div class='popSubTable'><div class='popContent'>${isEn ? "Han River Premium" : "한강 프리미엄"}</div><div class='popResult'>${tPremiumApplied}</div></div>`;
  }
  if (Number(selectedMonth) > 202205 && aptData.data[index]["해운대"] > 0) {
    detailHtml += `<div class='popSubTable'><div class='popContent'>${isEn ? "Haeundae Premium" : "해운대 프리미엄"}</div><div class='popResult'>${tPremiumApplied}</div></div>`;
  }

  if (house_num != null && house_num != undefined && house_num != "") {
    detailHtml += `<div class='popSubTable'><div class='popContent'>${tHouseNumLabel}</div><div class='popResult'>${house_num.toLocaleString()}${tHouseNumUnit}</div></div>`;
  } else {
    detailHtml += `<div class='popSubTable'><div class='popContent'>${tHouseNumLabel}</div><div class='popResult'>${tUndetermined}</div></div>`;
  }

  detailHtml += `
        <div class='popSubTable' id='popSubStation'><div class='popContent'>${tParkingLabel}</div><div class='popResult'>${parking}</div></div>
        <div class='popSubTable'><div class='popContent'>${tHeatingLabel}</div><div class='popResult'>${heating}</div></div>
        <div class='popSubTable'><div class='popContent'>${tEntranceLabel}</div><div class='popResult'>${entrance}</div></div>
        <div class='popSubTable'><div class='popContent'>${tFloorRateLabel} / ${tCoverRateLabel}</div><div class='popResult'>${floor_rate} / ${cover_rate}</div></div>
      `;

  if (apt_type == "분양(예정)") {
  } else {
    var area_array = area_info.split(",");
    var maintainance_array = maintainance.split(",");
    var rooms_array = rooms.split(",");
    var baths_array = baths.split(",");
    detailHtml += window.RealRankusDetailSections.buildLivingSpecTableHtml({
      isEn: isEn,
      t: tSafe,
      areaArray: area_array,
      roomsArray: rooms_array,
      bathsArray: baths_array,
      maintainanceArray: maintainance_array
    });
  }

  if (login_status) {
    detailHtml += `<div class='comment2'>${tSafe('ui.report.living_score_guide', '주거총점 계산을 위한 정보는 네이버 부동산으로 취득하며, 세대수/평형/난방방식 등의 항목을 상대점수로 산정합니다.')}</div>`;
  }
  detailHtml += `</div></div></div></div>`;
  avgLivingScore = Math.round((livingSum / itemNum) * 100) / 100;

  if (Number(selectedMonth) > 202207 && apt_type != "분양(예정)") {
    if (floor_noise == "NA" || floor_noise == "" || floor_noise == null || floor_noise == undefined) {
      //층간소음 정보 미제공
    } else {
      //층간소음
      detailHtml += `
            <div class='card'>
            <div class='card-header'>
            <div class='popTitle'><i class='fa-solid fa-bell-slash'></i>&nbsp&nbsp${tSafe("ui.report.floor_noise_label", "층간소음")}</div>
            </div>
            <div class='card-body' style='padding-top: 5px'>
            <div id='popLiving'>
            <div class='popTable'>
          `;

      noise_level = "";

      if (floor_noise == "좋음" || floor_noise == "우수") {
        noise_level = "<span style='color:#148523'><i class='fa-solid fa-face-laugh'></i>" + tSafe("ui.report.noise_excellent", "우수") + "</span>";
      } else if (floor_noise == "보통") {
        noise_level = "<span style='color:#148185'><i class='fa-solid fa-face-smile'></i>" + tSafe("ui.report.noise_normal", "보통") + "</span>";
      } else {
        noise_level = "<span style='color:black'>" + tSafe("ui.report.no_info", "정보 없음") + "</span>";
      }

      detailHtml += `
            <div class='popSubTable'><div class='popContent'>${tSafe("ui.report.floor_noise_mgmt_label", "층간소음 관리")}</div><div class='popResult'>${noise_level}</div></div>
            <div class='comment2' style='font-size: 0.7em'>${tSafe("ui.report.floor_noise_guide", "층간소음 관리 정보는 층간소음 전문 연구소 주거문화개선연구소/층간소음에 안전한 아파트(앱)에서 제공됩니다.")}</div>
            </div></div></div></div>
          `;
    }
  }

  var hasTransportCard = rrTransHelper ? rrTransHelper.hasTransportData(curAptRow) : (stationArea != "NA");
  if (hasTransportCard) {
    //교통 (2026-11-07: #baseModal 이미지 캡처 평가 카드 식별자 추가 / 2027-01: 수도권+지방 자동 분기)
    var tNearestLbl = transLabels ? transLabels.nearestLabel : tSafe("ui.report.nearest_station_label", "가장 가까운 역");
    var t30mLbl = transLabels ? transLabels.label30m : tSafe("ui.report.station_30m_label", "30분 이내 도착 가능 주요역");
    var t1hLbl = transLabels ? transLabels.label1h : tSafe("ui.report.station_1h_label", "1시간 이내 도착 가능 주요역");
    detailHtml += `
          <div class='card' data-capture-card='eval'>
          <div class='card-header'>
          <div class='popTitle'><i class='fas fa-bus'></i>&nbsp&nbsp${tSafe("ui.report.transport", "교통")}</div>
          </div>
          <div class='card-body'>
          <div id='popTransport'>
        `;
    if (login_status) {
      detailHtml += `<div class='graph detail-chart-loading is-chart-loading' style='height: 120px'> <canvas id='transportChart'></canvas></div>`;
    }
    detailHtml += `
          <div class='popTable'>
          <div class='popSubTable' id='popSubStation'><div class='popContent'>${tNearestLbl}</div><div class='popResult'>${nearestStation}</div></div>
        `;
    if (Number(selectedMonth) > 202211) {
      var subway_line = rrTransHelper
        ? rrTransHelper.formatStationLines(curAptRow, isEn)
        : (isEn ? curAptRow["Line_EN"] : curAptRow["역노선"]);
      if (subway_line) {
        detailHtml += `<div class='stationList'><div></div><div class='stationText'>${subway_line}</div></div>`;
      }
    }

    detailHtml += `<div class='popSubTable'><div class='popContent'>${t30mLbl}</div><div class='popResult'>${stationPoint_30m}${isEn ? "" : "개"}</div></div>`;
    if (stationPoint_30m != 0 && selectedMonth != "202201") {
      var stations_30m = rrTransHelper
        ? rrTransHelper.formatHubNames(curAptRow, "30m", isEn)
        : String(isEn ? curAptRow["Key_stations_30m"] : curAptRow["30분거점역이름"]).replace("[", "").replace("]", "").replace(/\'/g, "");
      if (stations_30m) {
        detailHtml += `<div class='stationList'><div></div><div class='stationText'>${stations_30m}</div></div>`;
      }
    }

    detailHtml += `<div class='popSubTable' id='stationTable'><div class='popContent'>${t1hLbl}</div><div class='popResult'>${stationPoint_1h}${isEn ? "" : "개"}</div></div>`;
    if (stationPoint_1h != 0 && selectedMonth != "202201") {
      var stations_1h = rrTransHelper
        ? rrTransHelper.formatHubNames(curAptRow, "1h", isEn)
        : String(isEn ? curAptRow["Key_stations_1h"] : curAptRow["1시간거점역이름"]).replace("[", "").replace("]", "").replace(/\'/g, "");
      if (stations_1h) {
        detailHtml += `<div class='stationList'><div></div><div class='stationText'>${stations_1h}</div></div><div class='popDivider'></div>`;
      }
    }

    var guideHtml = transLabels
      ? transLabels.guideHtml
      : (Number(selectedMonth) < 202411
          ? tSafe("ui.report.transport_guide_google", "가장 가까운 역은 직선거리로 계산됩니다.<br>주요역은 평일 출근시간대 하차인원이 가장 많은 역을 의미합니다.<br>30분, 1시간 이동 거리는 구글 대중교통 이동 시간 정보를 사용합니다.")
          : tSafe("ui.report.transport_guide_tmap", "가장 가까운 역은 직선거리로 계산됩니다.<br>주요역은 평일 출근시간대 하차인원이 가장 많은 역을 의미합니다.<br>30분, 1시간 이동 거리는 T-MAP 대중교통 이동 시간 정보를 사용합니다."));
    detailHtml += `<div class='comment2'>${guideHtml}</div>`;

    detailHtml += `</div></div></div></div>`;
    avgTransportScore = (Math.round((transportSum / itemNum) * 100) / 100).toFixed(2);
  }

  //인프라 (2026-11-07: #baseModal 이미지 캡처 평가 카드 식별자 추가)
  detailHtml += `
        <div class='card' data-capture-card='eval'>
        <div class='card-header'>
        <div class='popTitle'><i class='fas fa-hospital-user'></i>&nbsp&nbsp${tSafe("ui.report.infra", "인프라")}</div>
        </div>
        <div class='card-body'>
        <div id='popInfra'>
      `;
  if (login_status) {
    detailHtml += `<div class='graph detail-chart-loading is-chart-loading' style='height: 120px'> <canvas id='infraChart'></canvas></div>`;
  }
  detailHtml += `
        <div class='popTable'>
        <div class='popSubTable'><div class='popContent'>${tSafe("ui.report.dept_store_3km_label", "3km 이내 백화점")}</div><div class='popResult'>${departmentStore_3km}</div></div>
        <div class='popSubTable'><div class='popContent'>${tSafe("ui.report.outlet_5km_label", "5km 이내 아울렛/몰")}</div><div class='popResult'>${OutletMall_5km}</div></div>
        <div class='popSubTable'><div class='popContent'>${tSafe("ui.report.mart_1km_label", "1km 이내 대형마트")}</div><div class='popResult'>${bigMart_1km}</div></div>
      `;
  if (Number(selectedMonth) > 202204) {
    if (aptData.data[index]["300m이내상권"] == "0") {
      detailHtml += `<div class='popSubTable' style='grid-template-columns:1fr 1fr'><div class='popContent'>${tSafe("ui.report.market_300m_label", "300m 이내 상권")}</div><div class='popResult'>0${isEn ? "" : "개"}</div></div>`;
    } else {
      detailHtml += `<div class='popSubTable' style='grid-template-columns:1fr 1fr'><div class='popContent'>${tSafe("ui.report.market_300m_label", "300m 이내 상권")}</div><div class='popResult'>${market_infra}</div></div>`;
    }
  }
  detailHtml += `
        <div class='popSubTable'><div class='popContent'>${tSafe("ui.report.bank_500m_label", "500m 이내 은행")}</div><div class='popResult'>${bank_500m}</div></div>
        <div class='popSubTable'><div class='popContent'>${tSafe("ui.report.hospital_500m_label", "500m 이내 병원")}</div><div class='popResult'>${hospital_500m}</div></div>
        <div class='popSubTable'><div class='popContent'>${tSafe("ui.report.big_hospital_5km_label", "5km 이내 대형병원")}</div><div class='popResult'>${bigHospital_5km}</div></div>
        <div class='popSubTable'><div class='popContent'>${tSafe("ui.report.park_500m_label", "500m 이내 공원")}</div><div class='popResult'>${park_500m}</div></div>
      `;
  if (Number(selectedMonth) > 202205) {
    detailHtml += `<div class='popSubTable'><div class='popContent'>${tSafe("ui.report.big_park_1km_label", "1km 이내 대형공원")}</div><div class='popResult'>${big_park_1km}</div></div>`;
  }
  detailHtml += `<div class='popSubTable'><div class='popContent'>${tSafe("ui.report.harmful_3km_label", "3km 이내 혐오시설")}</div><div class='popResult'>${harmful_3km}</div></div>`;
  if (Number(selectedMonth) > 202204) {
    detailHtml += `<div class='comment2'>${tSafe("ui.report.infra_guide_with_market", "인프라 정보는 각 백화점/마트 홈페이지, 은행연합회, 자원순환정보시스템, 공공데이터 포탈의 정보를 기반으로 산정되며, 상권은 호갱노노 정보를 사용합니다.")}</div>`;
  } else {
    detailHtml += `<div class='comment2'>${tSafe("ui.report.infra_guide_base", "인프라 정보는 각 백화점/마트 홈페이지, 은행연합회, 자원순환정보시스템, 공공데이터 포탈의 정보를 기반으로 산정됩니다.")}</div>`;
  }
  detailHtml += `</div></div></div></div>`;
  avgInfraScore = (Math.round((infraSum / itemNum) * 100) / 100).toFixed(2);

  //교육 (2026-11-07: #baseModal 이미지 캡처 평가 카드 식별자 추가)
  detailHtml += `
        <div class='card' data-capture-card='eval'>
        <div class='card-header'>
        <div class='popTitle'><i class='fas fa-graduation-cap'></i>&nbsp&nbsp${tSafe("ui.report.education", "교육")}</div>
        </div>
        <div class='card-body'>
        <div id='popEducation'>
      `;
  if (login_status) {
    detailHtml += `<div class='graph detail-chart-loading is-chart-loading' style='height: 120px'> <canvas id='eduChart'></canvas></div>`;
  }
  detailHtml += `<div class='popTable'>`;
  if (Number(selectedMonth) > 202204) {
    if (pSchool_distance - 100 < 0) {
      minDistance = parseInt(pSchool_distance * 0.8);
    } else {
      minDistance = parseInt(pSchool_distance - 100);
    }
    maxDistance = parseInt(pSchool_distance);
    detailHtml += `<div class='popSubTable'><div class='popContent'>${tSafe("ui.report.pSchool_distance_label", "초등학교 거리")}</div><div class='popResult'>${minDistance.toLocaleString()}~${maxDistance.toLocaleString()}m</div></div>`;
  }

  if (pSchool_edu > 95 && pSchool_edu <= 100) {
    pSchool_edu_result = tSafe("ui.report.transfer_in_heavy", "많은 전입");
  } else if (pSchool_edu >= 92 && pSchool_edu <= 95) {
    pSchool_edu_result = tSafe("ui.report.transfer_in_light", "적은 전입");
  } else if (pSchool_edu >= 88 && pSchool_edu < 92) {
    pSchool_edu_result = tSafe("ui.report.transfer_neutral", "전입/전출 적음");
  } else if (pSchool_edu >= 85 && pSchool_edu < 88) {
    pSchool_edu_result = tSafe("ui.report.transfer_out_light", "적은 전출");
  } else {
    pSchool_edu_result = tSafe("ui.report.transfer_out_heavy", "많은 전출");
  }
  detailHtml += `
        <div class='popSubTable'><div class='popContent'>${tSafe("ui.report.pSchool_change_label", "초등학교 학생증감")}</div><div class='popResult'>${pSchool_edu_result}</div></div>
        <div class='popSubTable'><div class='popContent'>${tSafe("ui.report.mSchool_achievement_label", "중학교 보통 학력 이상")}</div><div class='popResult'>${mSchool_edu}</div></div>
      `;
  if (Number(selectedMonth) > 202204 && Number(selectedMonth) <= 202206) {
    detailHtml += `
          <div class='popSubTable' style='grid-template-columns:1fr 1fr'><div class='popContent'>${isEn ? "Academies within 500m" : "500m 이내 학원가"}</div><div class='popResult'>${academy_edu}</div></div>
          <div class='comment2'>${tSafe("ui.report.edu_guide_with_academy", "교육 정보는 교육통계서비스 정보를 기반으로 산정되며, 학원가는 호갱노노의 정보를 사용합니다.<br>초등학교까지의 거리는 직선거리로 계산됩니다.")}</div>
        `;
  } else if (Number(selectedMonth) > 202206 && Number(selectedMonth) <= 202207) {
    detailHtml += `
          <div class='popSubTable' style='grid-template-columns:1fr 1fr'><div class='popContent'>${isEn ? "Academies within 500m" : "500m 이내 학원가"}</div><div class='popResult'>${academy_edu}</div></div>
          <div class='popSubTable'><div class='popContent'>${tSafe("ui.report.harmful_facility_label", "300m 이내 유흥시설/모텔")}</div><div class='popResult'>${drink_pub + daran_pub + motel}${isEn ? "" : "개"}</div></div>
          <div class='comment2'>${tSafe("ui.report.edu_guide_with_academy_and_harmful", "교육 정보는 교육통계서비스 정보를 기반으로 산정되며,<br>학원가는 호갱노노의 정보를 사용합니다.<br>초등학교까지의 거리는 직선거리로 계산됩니다.<br>유흥시설과 모텔정보는 교육 감점요소로 적용됩니다.")}</div>
        `;
  } else if (Number(selectedMonth) > 202307 && Number(selectedMonth) <= 202208) {
    detailHtml += `
          <div class='popSubTable' style='grid-template-columns:1fr 1fr'><div class='popContent'>${isEn ? "Academies within 300m" : "300m 이내 학원가"}</div><div class='popResult'>${academy_edu}</div></div>
          <div class='popSubTable'><div class='popContent'>${tSafe("ui.report.harmful_facility_label", "300m 이내 유흥시설/모텔")}</div><div class='popResult'>${drink_pub + daran_pub + motel}${isEn ? "" : "개"}</div></div>
          <div class='comment2'>${tSafe("ui.report.edu_guide_with_academy_and_harmful", "교육 정보는 교육통계서비스 정보를 기반으로 산정되며,<br>학원가는 호갱노노의 정보를 사용합니다.<br>초등학교까지의 거리는 직선거리로 계산됩니다.<br>유흥시설과 모텔정보는 교육 감점요소로 적용됩니다.")}</div>
        `;
  } else if (Number(selectedMonth) > 202308) {
    detailHtml += `
          <div class='popSubTable' style='grid-template-columns:1fr 1fr'><div class='popContent'>${isEn ? "Academies within 300m" : "300m 이내 학원가"}</div><div class='popResult'>${academy_edu}</div></div>
          <div class='popSubTable' style='grid-template-columns:1fr 1fr'><div class='popContent'>${isEn ? "Academies within 1km" : "1km 이내 학원가"}</div><div class='popResult'>${academy_edu_long}</div></div>
          <div class='popSubTable'><div class='popContent'>${tSafe("ui.report.harmful_facility_label", "300m 이내 유흥시설/모텔")}</div><div class='popResult'>${drink_pub + daran_pub + motel}${isEn ? "" : "개"}</div></div>
          <div class='comment2'>${tSafe("ui.report.edu_guide_with_academy_and_harmful", "교육 정보는 교육통계서비스 정보를 기반으로 산정되며,<br>학원가는 호갱노노의 정보를 사용합니다.<br>초등학교까지의 거리는 직선거리로 계산됩니다.<br>유흥시설과 모텔정보는 교육 감점요소로 적용됩니다.")}</div>
        `;
  } else {
    detailHtml += `<div class='comment2'>${tSafe("ui.report.edu_guide_base", "교육 정보는 교육통계서비스 정보를 기반으로 산정됩니다.")}</div>`;
  }
  detailHtml += `</div></div></div></div>`;
  avgEduScore = (Math.round((eduSum / itemNum) * 100) / 100).toFixed(2);

  //실거래가 (2026-12-09: complex_detail_sections.js 공용 모듈 사용)
  var rent_info_array = rent_info.split(",");
  var rent_ratio_array = rent_ratio.split(",");

  if (apt_type != "분양(예정)") {
    var sales_info_array = sales_info.split(",");
    var price_per_array = price_per.split(",");
    detailHtml += window.RealRankusDetailSections.buildRealPriceCardHtml({
      isEn: isEn,
      t: tSafe,
      cardClass: "card",
      areaArray: area_array,
      salesInfoArray: sales_info_array,
      rentInfoArray: rent_info_array,
      pricePerArray: price_per_array,
      rentRatioArray: rent_ratio_array,
      showRentCols: Number(selectedMonth) > 202207,
      lastSalesPrice: last_sales_price,
      lastSalesDate: last_sales_date,
      lastSalesArea: last_sales_area,
      recentDeals: aptData.data[index]["_recent_deals"] || [],
      overlayUpdatedAt: aptData.data[index]["_overlay_updated_at"] || "",
      hasPredEntry: hasPredEntry,
      canUsePred: canUsePricePredictionFeature(),
      predDefaultAreaIdx: predDefaultAreaIdx,
      predDefaultAreaLabel: predDefaultAreaLabel,
      predHandler: "openPricePredictionModal",
      passCodeFirst: false
    });
  }

  if (apt_type != "분양(예정)") {
    sales_history_price = aptData.data[index]["sales_history_price"];
    if (sales_history_price[0][0] == undefined) {
      sales_history_price = [sales_history_price];
    }
    sales_history_date = aptData.data[index]["매매실거래날짜목록"];

    priceChartsRenderedMap = {};
    var phBuilt = window.RealRankusDetailSections.buildPriceHistoryCardHtml({
      isEn: isEn,
      t: tSafe,
      idPrefix: "",
      cardClass: "card",
      areaArray: area_array,
      salesHistoryPrice: sales_history_price,
      showGraphHandler: "graphShowHide",
      startChangeHandler: "price_sDateChange",
      endChangeHandler: "price_eDateChange",
      toggleSingleHandler: "toggleSinglePriceGraph"
    });
    detailHtml += phBuilt.html;
    priceCharts = phBuilt.chartIds;
  }

  //지역구
  if (login_status) {
    detailHtml += `
          <div class='card'>
          <div class='card-header'>
          <div class='popTitle'><i class='fas fa-layer-group'></i>&nbsp&nbsp${$("#sido option:selected").text()} ${$("#gungu option:selected").text()}</div>
          </div>
          <div class='card-body'>
          <div id='popEducation'>
          <div class='graph detail-chart-loading is-chart-loading' style='height: 120px'> <canvas id='regionChart'></canvas></div>
          <div class='comment2'>${tSafe("ui.report.region_info_guide", "지역구 정보는 공공데이터포탈 정보를 기반으로 산정됩니다.")}</div>
          </div></div></div>
        `;
  }

  //Footer에 네이버 부동산 버튼
  footerHtml += `<div class='modal-footer'>`;
  //footerHtml += "<div></div>"

  var monthNames = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var monthVal = Number(selectedMonth.substr(4, 2));
  var yearShort = selectedMonth.substr(2, 2);
  if (isEn) {
    shareTitle = `[RealRankus ${monthNames[monthVal]} 20${yearShort}]\n\n`;
  } else {
    shareTitle = `[리얼랭커스 ${yearShort}년 ${monthVal}월]\n\n`;
  }

  shareText = "『" + aptName;
  if (Number(selectedMonth) > 202203) {
    if (apt_type == "재건축") {
      shareText += isEn ? ` (${aptDuration} yrs, Reconstruction)』` : `(${aptDuration}년차, 재건축)』`;
    } else if (apt_type == "분양권") {
      shareText += isEn ? ` (${aptData.data[index]["준공년월"].substr(0, 7)} Expected)』` : `(${aptData.data[index]["준공년월"].substr(0, 7)} 예정)』`;
    } else {
      shareText += isEn ? ` (${aptDuration} yrs)』` : `(${aptDuration}년차)』`;
    }
  } else {
    if (aptDuration >= 30) {
      shareText += isEn ? ` (${aptDuration} yrs, Reconstruction Eligible)』` : `(${aptDuration}년차, 재건축 대상)』`;
    } else {
      shareText += isEn ? ` (${aptDuration} yrs)』` : `(${aptDuration}년차)』`;
    }
  }

  shareText += `\nㆍ${isEn ? "Region" : "지역"} : ${$("#sido option:selected").text()} ${$("#gungu option:selected").text()}`;
  shareText += `\nㆍ${isEn ? "Grade" : "등급"} : Rank ${complex_grade} (${sortName})`;

  if (isNaN(last_sales_price)) {
    shareText += `\nㆍ${isEn ? "Recent Sales : No Transactions" : "최근실거래 : 거래 정보 없음"}`;
  } else {
    var areaText = last_sales_area;
    if (isEn && areaText) {
      areaText = areaText.replace(/평/g, "py");
    }
    var formattedLastSalesPrice = isEn ? ((Math.round(last_sales_price / 100) / 100 * 100).toLocaleString() + "M") : ((Math.round(last_sales_price / 100) / 100) + "억");
    shareText += `\nㆍ${isEn ? "Recent Sales" : "최근실거래"}\n    : ${areaText}, ${formattedLastSalesPrice}, ${last_sales_date.substr(2)}`;
  }
  if (house_num == null) {
    house_num = 0;
  }

  if (apt_type == "재건축") {
    shareText += `\nㆍ${isEn ? "FAR" : "용적률"} : ${floor_rate} \nㆍ${isEn ? "BCR" : "건폐율"} : ${cover_rate}`;
  } else {
    shareText += `\nㆍ${isEn ? "Households" : "세대수"} : ${house_num.toLocaleString()}${isEn ? " households" : "세대"}\nㆍ${isEn ? "Parking" : "주차"} : ${parking}`;
  }

  shareText += `\nㆍ${isEn ? "General Hospitals within 5km" : "5km 이내 대형병원"} : ${bigHospital_5km}\nㆍ${isEn ? "Middle School Achievement Rate" : "중학교 보통 학력 이상"} : ${mSchool_edu}`;

  shareText += `\n\n${shareURL}`;

  var tShowHogangnono = tSafe("ui.report.show_hogangnono", "호갱노노 보기");
  var tShowNaverLand = tSafe("ui.report.show_naver_land", "네이버 부동산 보기");
  var tShowNaverLandShort = isEn ? "Naver Land" : "네이버 부동산";
  var footerPrimaryHtml = "";
  if (apt_type == "분양(예정)") {
    footerPrimaryHtml = `<div><button type='button' class='goLink_HGNN' onclick='openHGNN("${searchCode}")'>${tShowHogangnono}</button></div>`;
  } else if (hasPredEntry) {
    footerPrimaryHtml = `<div class='footerActionGroup'><button type='button' class='goLinkPred${canUsePredGlobal ? "" : " is-soon"}' onclick="openPricePredictionModal(${predDefaultAreaIdx}, '${safeDefaultAreaArg}')"><i class='fa-solid fa-chart-line'></i><span>${tPredEntryName}</span></button><button type='button' class='goLink' onclick='openNaver("${searchCode}")'>${tShowNaverLandShort}</button></div>`;
  } else {
    footerPrimaryHtml = `<div><button type='button' class='goLink' onclick='openNaver("${searchCode}")'>${tShowNaverLand}</button></div>`;
  }

  var svgShare = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`;
  var svgCamera = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`;

  // 2026-12-24: 단지 상세 모달 동적 OG 썸네일 공유 컨텍스트 저장
  window.__currentBaseModalShareCtx = {
    aptName: aptName,
    regionLabel: ($("#sido option:selected").text() + " " + $("#gungu option:selected").text()).trim(),
    aptType: apt_type,
    aptDuration: aptDuration,
    complexGrade: complex_grade,
    sortName: sortName,
    aptValue: parseFloat(aptValue) || 0,
    livingScore: parseFloat(livingScore) || 0,
    transportScore: parseFloat(transportScore) || 0,
    infraScore: parseFloat(infraScore) || 0,
    eduScore: parseFloat(eduScore) || 0,
    houseNum: house_num || 0,
    parking: parking || "",
    lastSalesArea: isNaN(last_sales_price) ? "" : (isEn && last_sales_area ? String(last_sales_area).replace(/평/g, "py") : (last_sales_area || "")),
    lastSalesPrice: isNaN(last_sales_price) ? "" : (isEn ? ((Math.round(last_sales_price / 100) / 100 * 100).toLocaleString() + "M") : ((Math.round(last_sales_price / 100) / 100) + "억")),
    lastSalesDate: isNaN(last_sales_price) ? "" : String(last_sales_date || "").substr(2),
    searchCode: searchCode,
    reg: selectedRegion,
    sub: selectedSubRegion,
    mon: selectedMonth,
    complexIdx: index,
    shareTitle: shareTitle,
    shareText: shareText,
    shareURL: shareURL,
    isEn: !!isEn
  };

  // 2026-12-24: 웹/앱/iOS/안드로이드 전 플랫폼 동적 OG 썸네일 + 공용 공유 모달(RRShareHub.openSheet) 단일 버튼으로 통일
  footerHtml += footerPrimaryHtml;
  footerHtml += `<div class='footerIconBtn is-neutral tShare base-modal-share-btn' id='btnShareBaseModal' title='${isEn ? "Share" : "공유하기"}' onClick='shareBaseModalComplex(this, event)'>${svgShare}</div>`;
  footerHtml += `<div class='footerIconBtn tShare base-modal-capture-btn' id='btnCaptureBaseModal' title='${isEn ? "Save Complex Analysis Image" : "단지 분석 이미지 저장"}' onClick='captureBaseModalDetail(this, event)'>${svgCamera}</div>`;
  footerHtml += `</div>`;

  $("#baseModalLabel").html(titleHtml);
  $("#aptDetail").html(detailHtml);

  // 2026-12-28: 단지 모달 즐겨찾기/알림 액션, 최근 본 단지 기록, 전월 대비 월간 Diff 렌더링 (동기 예외로 모달 오픈 중단 방지)
  var rrComplexMeta = {
    assetType: "apt",
    complexCode: String(searchCode || ""),
    complexName: String(aptName || ""),
    regionKey: String(selectedSubRegion || ""),
    sido: String(selectedRegion || sidoVal || ""),
    gungu: String(selectedSubRegion || gunguVal || ""),
    sidoLabel: $("#sido option:selected").text() || "",
    gunguLabel: $("#gungu option:selected").text() || ""
  };
  try {
    if (window.RealrankusFavorites && typeof window.RealrankusFavorites.mountComplexModalActions === "function") {
      window.RealrankusFavorites.mountComplexModalActions(rrComplexMeta);
    }
  } catch (e) { console.warn("[showDetail] mountComplexModalActions failed:", e); }
  try {
    if (window.RealrankusPrefs && typeof window.RealrankusPrefs.recordRecentComplex === "function") {
      window.RealrankusPrefs.recordRecentComplex(rrComplexMeta);
    }
  } catch (e) { console.warn("[showDetail] recordRecentComplex failed:", e); }
  try {
    if (window.RealrankusMonthlyDiff && typeof window.RealrankusMonthlyDiff.renderInBaseModal === "function") {
      window.RealrankusMonthlyDiff.renderInBaseModal({
        month: selectedMonth,
        regionKey: selectedSubRegion,
        complexCode: String(searchCode || ""),
        currentRecord: aptData.data[index]
      });
    }
  } catch (e) { console.warn("[showDetail] renderInBaseModal failed:", e); }
  if (window._rrPendingOpenTalkOnce && typeof comment_slide === "function") {
    window._rrPendingOpenTalkOnce = false;
    setTimeout(function () {
      try { comment_slide("up"); } catch (_) {}
    }, 450);
  }

  initBaseModalSpyScroll(!!isEn);
  if (window.PredTicketManager) {
    window.PredTicketManager.updateAllTicketBadges();
    if (hasPredEntry && canUsePredGlobal && typeof window.PredTicketManager.scheduleBaseModalNudge === "function") {
      window.PredTicketManager.scheduleBaseModalNudge({
        searchCode: searchCode,
        areaIdx: predDefaultAreaIdx,
        areaLabel: predDefaultAreaDisplay,
      });
    }
  }
  checkComplex3dAvailability(searchCode);
  checkFloorplan3dAvailability(searchCode);
  $("#footer").html(footerHtml);

  // 2026-12-30: #aptDetail DOM이 완전히 마운트된 직후 방문/랭커스톡 로드 실행
  realrankus_visit(searchCode, $("#sido option:selected").text(), short_name, short_name + " " + dong_name, aptName);
  if (typeof comment_db !== "undefined" && comment_db) {
    docRef = comment_db
      .collection("realrankus_comment")
      .doc(selectedSubRegion)
      .collection("complex")
      .doc(searchCode + "");
  }
  if (typeof setWriteBox === "function") setWriteBox();
  if (typeof read_comment === "function") {
    read_comment("top");
  } else {
    let randomIndex = Math.floor(Math.random() * default_comment.length);
    $("#comment_sample").html("<div>" + default_comment[randomIndex] + "</div>");
  }

  //임장기 로딩해서 넣는 함수
  setTimeout(function () {
    complex_blog(searchCode, aptName);
  }, 350);

  //지도 그리는 함수
  if (isMobile) {
    var dw = $(window).innerWidth() - 40;
  } else {
    var dw = 460;
  }
  var dh = 200;

  if (Number(selectedMonth) > 202212) {
    var detailMapOptions = {
      center: new naver.maps.LatLng(Number(coord_y) + 0.0003, Number(coord_x) + 0.0003),
      size: new naver.maps.Size(dw, dh),
      zoom: 16, //지도의 초기 줌 레벨
      zoomControl: false, //줌 컨트롤의 표시 여부
      draggable: false,
      pinchZoom: false,
      scrollWheel: false,
      keyboardShortcuts: false,
      disableDoubleTapZoom: true,
      disableDoubleClickZoom: true,
      disableTwoFingerTapZoom: true,
    };

    var detailMapEl = document.getElementById("detail_map");
    var detailMap = detailMapEl ? new naver.maps.Map("detail_map", detailMapOptions) : null;

    ///////////////////////////////////////
    var last_sales_date = last_sales[0].toString();
    var last_sales_price = last_sales[1].toString();
    var last_sales_area = last_sales[2];

    if (isNaN(last_sales_price)) {
      if (apt_type == "분양(예정)" || apt_type == "분양권") {
        last_sales_price_kor = tSafe("ui.radar_map.presale", "분양");
      } else {
        last_sales_price_kor = tSafe("ui.report.no_info", "정보없음");
      }
      last_sales_area_kor = "--";
    } else {
      if (isEn) {
        last_sales_price_kor = (Math.round(last_sales_price / 100) / 100 * 100).toLocaleString() + "M";
      } else {
        last_sales_price_kor = (Math.round(last_sales_price / 100) / 100).toLocaleString() + "억";
      }

      if (isEn) {
        last_sales_area_kor = last_sales_area.replace("평", "py");
      } else {
        last_sales_area_kor = last_sales_area;
      }
    }

    var svg_color = "#a70000";
    var grade = "";
    if (aptValue >= 70) {
      svg_color = "#a70000";
      grade = "gradeS";
    } else if (aptValue < 70 && aptValue >= 55) {
      svg_color = "#F72020";
      grade = "gradeA";
    } else if (aptValue < 55 && aptValue >= 40) {
      svg_color = "#F36637";
      grade = "gradeB";
    } else {
      svg_color = "#ED8618";
      grade = "gradeC";
    }

    svg_loc_detail = `
        <svg version="1.1" class="detail_marker_${grade}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" x="0px" y="0px"
            viewBox="0 0 35 35" style="enable-background:new 0 0 800 1200;" xml:space="preserve" width="50", height="50">
            
        <defs>
        <style>
        .detail_marker_${grade}{fill:${svg_color}}
        .large_marker_${grade} {stroke:${svg_color}; stroke-width:0.5}      
        .cls-2{fill:#fff;}
        .cls-3_text{fill:#fff; font-size:8px; font-weight:600}
        .cls-4_text{fill:#000; font-size:7px; font-weight:600}            
        .cls-5_text{fill:#000; font-size:5px; font-weight:600}
        .cls-6_text{fill:#000; font-size:4px; font-weight:600}
        </style>
        </defs>
        <g class="svg_loc_large">
        <path class="cls-1 large_marker_${grade}" d="M.12,12.29V8.81A.88.88,0,0,1,.55,8L15.31.47a3.07,3.07,0,0,1,2.83,0L33,8a.85.85,0,0,1,.43.77v3.48Z"/>
        <path class="cls-2 large_marker_${grade}" d="M.13,12.29V26.36c0,1.37.63,2.47,1.4,2.47H3.36L4.52,31l1.16,2.15L6.84,31,8,28.83H32.06c.78,0,1.41-1.1,1.41-2.47V12.29Z"/>
        <text class="cls-3_text" text-anchor="middle" x="16.5" y="10">${complex_grade}</text>
        <text class="cls-4_text" text-anchor="middle" x="17" y="20">${last_sales_price_kor}</text>
        <text class="cls-5_text" text-anchor="middle" x="17" y="26">${last_sales_area_kor}</text>
        </g>
        </svg>
        `;
    if (detailMap) {
      var detailMarker = new naver.maps.Marker({
        position: new naver.maps.LatLng(Number(coord_y), Number(coord_x)),
        icon: {
          content: svg_loc_detail,
          size: new naver.maps.Size(24, 37),
          anchor: new naver.maps.Point(6, 55),
          origin: new naver.maps.Point(Number(coord_y), Number(coord_x)),
        },
        zIndex: 100,
        map: detailMap,
      });

      circle_center = new naver.maps.LatLng(Number(coord_y) + 0.0003, Number(coord_x) + 0.0003);

      // 반경 리스트 (미터 단위)
      radii = [100, 200, 300, 400];

      // 원 색상 및 스타일
      colors = ["#E43B46", "#E43B46", "#E43B46", "#E43B46"];

      // 원 생성
      radii.forEach((radius, index) => {
        // 원 그리기
        window["detailMap_circle_" + radius] = new naver.maps.Circle({
          map: detailMap,
          center: circle_center,
          radius: radius,
          strokeColor: colors[index % colors.length],
          strokeOpacity: 0.6,
          strokeWeight: 1.5,
          fillColor: colors[index % colors.length],
          fillOpacity: 0.0,
        });
      });
    }

    // 좌우 분할 카드용 리얼레이더맵 (지도 및 마커 정중앙 정렬)
    var dualRadarEl = document.getElementById("dual_radar_map");
    if (dualRadarEl) {
      var dualW = dualRadarEl.clientWidth || Math.max(150, Math.round(dw * 0.56));
      var dualH = dualRadarEl.clientHeight || 190;
      var dualCenter = new naver.maps.LatLng(Number(coord_y), Number(coord_x));
      var dualRadarMap = new naver.maps.Map("dual_radar_map", {
        center: dualCenter,
        size: new naver.maps.Size(dualW, dualH),
        zoom: 15,
        zoomControl: false,
        draggable: false,
        pinchZoom: false,
        scrollWheel: false,
        keyboardShortcuts: false,
        disableDoubleTapZoom: true,
        disableDoubleClickZoom: true,
        disableTwoFingerTapZoom: true,
      });
      new naver.maps.Marker({
        position: dualCenter,
        icon: {
          content: svg_loc_detail,
          size: new naver.maps.Size(50, 50),
          anchor: new naver.maps.Point(25, 25),
        },
        zIndex: 100,
        map: dualRadarMap,
      });
      [100, 200, 300].forEach(function (radius) {
        new naver.maps.Circle({
          map: dualRadarMap,
          center: dualCenter,
          radius: radius,
          strokeColor: "#E43B46",
          strokeOpacity: 0.55,
          strokeWeight: 1.2,
          fillColor: "#E43B46",
          fillOpacity: 0.0,
        });
      });
      var dualSmallSvg = `
        <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="22" height="22">
          <path fill="#555" stroke="#222" stroke-width="1" d="M17.89,4.43,9.86.31a1.67,1.67,0,0,0-1.55,0L.36,4.43a.48.48,0,0,0-.24.42v9.58c0,.74.35,1.35.76,1.35h1l2.26,3.35,2.25-3.35h11c.41,0,.75-.61.75-1.35V4.86A.48.48,0,0,0,17.89,4.43Z"/>
          <text fill="#fff" font-size="9" font-weight="600" text-anchor="middle" x="9" y="12">?</text>
        </svg>
      `;
      var placedDualPts = [];
      for (var qIdx = 0; qIdx < 3; qIdx++) {
        var jx = 0, jy = 0;
        for (var attempt = 0; attempt < 20; attempt++) {
          var randAngle = Math.random() * Math.PI * 2;
          var randDist = 0.00055 + Math.random() * 0.00095;
          jx = Math.cos(randAngle) * randDist * 1.15;
          jy = Math.sin(randAngle) * randDist * 0.85;
          var tooClose = placedDualPts.some(function (pt) {
            return Math.hypot(pt.x - jx, pt.y - jy) < 0.00055;
          });
          if (!tooClose) break;
        }
        placedDualPts.push({ x: jx, y: jy });
        new naver.maps.Marker({
          position: new naver.maps.LatLng(Number(coord_y) + jy, Number(coord_x) + jx),
          icon: {
            content: dualSmallSvg,
            size: new naver.maps.Size(22, 22),
            anchor: new naver.maps.Point(11, 11),
          },
          zIndex: 95,
          map: dualRadarMap,
        });
      }
      function syncDualRadarSize() {
        var el = document.getElementById("dual_radar_map");
        if (!el || !dualRadarMap) return;
        var curW = el.clientWidth || dualW;
        var curH = el.clientHeight || 190;
        dualRadarMap.setSize(new naver.maps.Size(curW, curH));
        naver.maps.Event.trigger(dualRadarMap, "resize");
        dualRadarMap.setCenter(dualCenter);
      }
      setTimeout(syncDualRadarSize, 180);
      setTimeout(syncDualRadarSize, 420);
      $("#baseModal").off("shown.bs.modal.dualRadar").on("shown.bs.modal.dualRadar", syncDualRadarSize);
    }

    if (detailMap) {
      random_marker_num = Math.random() * 5 + 4;

      for (var k = 0; k < random_marker_num; k++) {
        let randomNumber1 = Math.floor(Math.random() * 700) + 300;
        let randomNumber2 = Math.floor(Math.random() * 700) + 300;
        randomNumber1 = (randomNumber1 * 1) / 300000;
        randomNumber2 = (randomNumber2 * 1) / 800000;

        if (Math.random() < 0.5) {
          randomNumber1 *= -1;
        }
        if (Math.random() < 0.5) {
          randomNumber2 *= -1;
        }

        svg_loc_small = `            
              <svg version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" x="0px" y="0px"
                viewBox="0 0 20 20" style="enable-background:new 0 0 800 1200;" xml:space="preserve" width="30", height="30">
              <defs>
              <style>
              .detailMap_small_marker{fill:#555; stroke:#222; stroke-width:1}
              .cls-2_small_text{fill:#fff; font-size:9px; font-weight:600}
              </style>
              </defs>              
              <path class="detailMap_small_marker" d="M17.89,4.43,9.86.31a1.67,1.67,0,0,0-1.55,0L.36,4.43a.48.48,0,0,0-.24.42v9.58c0,.74.35,1.35.76,1.35h1l2.26,3.35,2.25-3.35h11c.41,0,.75-.61.75-1.35V4.86A.48.48,0,0,0,17.89,4.43Z"/>
              <text class="cls-2_small_text" text-anchor="middle" x="9" y="12">?</text>
              </svg>
              `;
        new naver.maps.Marker({
          position: new naver.maps.LatLng(Number(coord_y) + randomNumber2, Number(coord_x) + randomNumber1),
          icon: {
            content: svg_loc_small,
            size: new naver.maps.Size(24, 37),
            anchor: new naver.maps.Point(6, 55),
            origin: new naver.maps.Point(Number(coord_y), Number(coord_x)),
          },
          zIndex: 100,
          map: detailMap,
        });
      }
    }
  }

  if (stationArea != "NA") {
    $(".complex_like").css({
      "grid-template-columns": "1fr 1fr 1fr 1fr",
    });
  } else {
    $(".complex_like").css({ "grid-template-columns": "1fr 1fr 1fr" });
  }
  //}
  //else{
  // 2026-12-23: #footer > .modal-footer 좌측 버튼 그룹 + 우측 2개 아이콘(공유, 캡처) 균일 간격(8px) 정렬
  $("#footer > .modal-footer").css({
    "grid-template-columns": "minmax(0, 1fr) 36px 36px",
    "gap": "8px",
    "padding": "10px 12px",
    "text-align": "center",
    "text-align": "-webkit-center",
    "align-items": "center",
  });
  //}

  if (Number(selectedMonth) > 202203) {
    rank_history = aptData.data[index]["rank_history"];
    rankMonth = [];
    rankData = [];
    history_length = 0;
    if (rank_history.length > 12) {
      history_length = 12;
    } else {
      history_length = rank_history.length;
    }



    for (var j = 0; j < history_length; j++) {
      rankMonth.push("'" + rank_history[j][0].substr(2, 2) + "." + rank_history[j][0].substr(4, 2));
      rankData.push(rank_history[j][2]);
    }

    rankMonth.reverse();
    rankData.reverse();
    drawRankChart(rankMonth, rankData, 110);
  }

  if (login_status) {
    drawChart(aptValue.toFixed(2), livingScore, transportScore, infraScore, eduScore);
    drawSubChart(livingScore, avgLivingScore, "주거총점", "지역평균", "#fe4040", "#9f9f9f", "livingChart");
    if (isNaN(transportScore) == false) {
      drawSubChart(transportScore, avgTransportScore, "교통총점", "지역평균", "#fe4040", "#9f9f9f", "transportChart");
    }
    drawSubChart(infraScore, avgInfraScore, "인프라총점", "지역평균", "#fe4040", "#9f9f9f", "infraChart");
    drawSubChart(eduScore, avgEduScore, "교육총점", "지역평균", "#fe4040", "#9f9f9f", "eduChart");
    drawSubChart(eduScore, avgEduScore, "인구총점", "일자리총점", "#fe4040", "#fe4040", "regionChart");
  }

  if (Number(selectedMonth) > 202209) {
    price_sOption = "";
    price_eOption = "";
    for (w = 0; w < sales_history_date.length - 1; w++) {
      var dateLabel = formatOptionDate(sales_history_date[w]);
      price_sOption += `<option value='${w}'>${dateLabel}</option>`;
    }
    for (w = 1; w < sales_history_date.length; w++) {
      var dateLabel = formatOptionDate(sales_history_date[w]);
      price_eOption += `<option value='${w}'>${dateLabel}</option>`;
    }
    $("#pStart").html(price_sOption);
    $("#pStart").val(30).prop("selected", true);

    $("#pEnd").html(price_eOption);
    $("#pEnd")
      .val(sales_history_date.length - 1)
      .prop("selected", true);

    if (apt_type != "분양(예정)") {
      // 2026-12-02: 모달 오픈 시 차트는 지연 렌더링('그래프보기' 또는 개별 토글 시 생성)하여 경량화
      priceChartsRenderedMap = {};
      chartView = [];
    }
  }

  //초기 그래프 표시 안 함 (CSS 아코디언 접힘 상태 유지)
  $(".priceHistoryItem").removeClass("is-expanded");
  $(".priceAreaToggleBtn").attr("aria-expanded", "false");
  price_sDateChange($("#pStart").val());
  setComplexLike(searchCode.toString(), aptName);

  prev_selection = current_selection;
  current_selection = searchCode;
  // 수정일: 2026-10-05 — 지도 밖 단지를 선택해 마커가 다시 만들어져도 선택 애니메이션을 이어갑니다.
  pendingSelectionAnimationCode = String(searchCode);
  current_apt_name = aptName;

  //리스트 선택 시, 지도 아이콘 애니메이션
  mapBounds = defaultMap.getBounds();
  current_zoom = defaultMap.getZoom();
  target_position = { lat: coord_y, lng: coord_x };

  if (forceMapCenter) {
    defaultMap.setCenter(target_position);
  }

  if (mapBounds.hasLatLng(target_position)) {
    marker_obj = null;
    for (var markerIndex = 0; markerIndex < all_markers.length; markerIndex++) {
      if (String(all_markers[markerIndex].code) == String(searchCode)) {
        marker_obj = all_markers[markerIndex];
        break;
      }
    }
    visit_obj = window["visit_obj_" + searchCode];
    if (marker_obj) {
      pendingSelectionAnimationCode = "";
      marker_obj.setZIndex((marker_z_depth += 1));
      keepCurrentLocationMarkerOnTop();
      animateMarker(marker_obj, visit_obj);
    } else if (current_zoom >= zoom_levels[1]) {
      showHideMarker(current_zoom);
      animatePendingSelectionMarker();
    }
  } else {
    defaultMap.setCenter(target_position);
  }

  if (current_zoom < zoom_levels[1]) {
    defaultMap.setZoom(zoom_levels[0]);
  }

  ///////////////////////////////////////////

  ////////////////////////////////////////
  if (window._rrShowDetailOpenTimer) {
    clearTimeout(window._rrShowDetailOpenTimer);
    window._rrShowDetailOpenTimer = null;
  }

  var openSeq = (window._rrShowDetailOpenSeq = (window._rrShowDetailOpenSeq || 0) + 1);
  var waitHide = window._rrBaseModalHidePromise || Promise.resolve();
  waitHide.then(function () {
    if (openSeq !== window._rrShowDetailOpenSeq) return;
    window._rrShowDetailOpenTimer = setTimeout(function () {
      window._rrShowDetailOpenTimer = null;
      if (openSeq !== window._rrShowDetailOpenSeq) return;
      $("#pageLoadingBack").remove();
      $("#aptDetail").scrollTop(0);
      openModal("baseModal");
    }, 30);
  });
}

/**
 * @function changeMetaTag
 * @description 단지 상세 정보를 열었을 때, 카카오톡 공유 및 포털 검색 로봇 최적화를 위해 동적으로 Meta OG(오픈그래프) 태그와 타이틀 태그를 단지 맞춤형 정보로 변경합니다.
 * @param {string} aptName - 아파트 단지명
 * @param {string} addr - 단지 도로명/법정동 주소
 * @param {string} rank - 현재 설정 기준 내의 랭크/순위
 * @param {string} short_name - 시도/군구 축약 지역명
 * @param {string} url - 공유용 표준 캐노니컬 URL
 * @param {number} aptValue - 입지 총점
 */
function changeMetaTag(aptName, addr, rank, short_name, url, aptValue) {
  dong_name = "";
  split_addr = addr.split(" ");
  if (split_addr[1].slice(-1) == "구") {
    dong_name = split_addr[2];
  } else {
    if (split_addr[2].slice(-1) == "구") {
      dong_name = split_addr[3];
    } else {
      dong_name = split_addr[2];
    }
  }

  main_title = "'" + dong_name + " " + aptName + "'" + " 입지분석, 시세, 실거래가 | 표준화된 리얼랭커스 입지분석";
  $(document).attr("title", main_title);

  meta_title = "'" + aptName + "'" + "의 입지 점수는 " + aptValue + "점 | 표준화된 리얼랭커스 입지분석";
  $("meta[property='og\\:title']").attr("content", main_title);

  $("meta[property='og\\:url']").attr("content", url);

  meta_description = "'" + aptName + "'" + "의 주거, 교통, 인프라, 교육 환경 분석 정보를 데이터로 확인하세요.";
  $("meta[property='og\\:description']").attr("content", meta_description);

  $("meta[property='og\\:site_name']").attr("content", "리얼랭커스");

  $("meta[name='twitter\\:card']").attr("content", "summary");
  $("meta[name='twitter\\:url']").attr("content", url);
  $("meta[name='twitter\\:title']").attr("content", meta_title);
  $("meta[name='twitter\\:description']").attr("content", meta_description);

}

/**
 * @function changeMetaTagToDefault
 * @description 상세 정보 모달창이 닫히면 Meta OG 태그 및 문서 타이틀을 리얼랭커스 기본 메인 페이지 값으로 원복시킵니다.
 */
function changeMetaTagToDefault() {
  main_title = "리얼랭커스 - 데이터로 분석된 아파트 입지 순위";
  $(document).attr("title", main_title);

  meta_title = "객관적이고 표준화된 아파트 입지분석 | 리얼랭커스";
  $("meta[property='og\\:title']").attr("content", main_title);

  $("meta[property='og\\:url']").attr("content", "https://www.realrankus.com/");

  meta_description = "데이터로 분석된 대한민국 아파트 입지";
  $("meta[property='og\\:description']").attr("content", meta_description);

  $("meta[property='og\\:site_name']").attr("content", "리얼랭커스");

  $("meta[name='twitter\\:card']").attr("content", "summary");
  $("meta[name='twitter\\:url']").attr("content", "https://www.realrankus.com/");
  $("meta[name='twitter\\:title']").attr("content", meta_title);
  $("meta[name='twitter\\:description']").attr("content", meta_description);
}

/**
 * @function graphShowHide
 * @description 상세 모달창 내부의 실거래 매매가 변동 옵션에서 '그래프보기' 체크박스 체크 상태에 따라 차트 캔버스 영역을 슬라이드 토글(노출/숨김)합니다.
 * @param {HTMLInputElement} obj - 체크박스 엘리먼트 객체
 */
// 2026-12-03: 가격예측 기능 정식 오픈 (전체 사용자 활성화, 조회권은 PredTicketManager에서 관리)
function canUsePricePredictionFeature() {
  return true;
}

// 2026-12-03: 가격예측 버튼 클릭 핸들러 (로그인 확인 + 공유 무료 1건 예외 + Phase 3 예측 모달 연동)
function openPricePredictionModal(areaIdx, areaLabel) {
  var targetCode = (typeof current_selection !== "undefined" && current_selection) ? current_selection : "";
  var isFreeShared = window.PredTicketManager && window.PredTicketManager.isFreeShareMatch(targetCode, areaLabel);
  if (!isFreeShared && (typeof login_status === "undefined" || !login_status)) {
    if (typeof toastr !== "undefined") {
      toastr.info(
        isEn
          ? "Sign in to get 3 free price forecast tickets (auto +1 every 12h)."
          : "로그인하면 가격예측 조회권 3회가 무료로 제공됩니다. (12시간마다 +1 충전)"
      );
    }
    if (typeof showLogin === "function") {
      showLogin();
    } else {
      var loginEl = document.getElementById("loginModal");
      if (loginEl) {
        if (typeof openModal === "function") {
          openModal("loginModal");
        } else {
          $("#loginModal").modal("show");
        }
      }
    }
    return;
  }

  // Phase 3 가격예측 상세 분석 모달(3D 평면도 · 3시나리오 예측 그래프 · 수치 근거) 오픈
  if (typeof window.launchPricePredictionModal === "function") {
    window.launchPricePredictionModal(targetCode, areaIdx, areaLabel, {
      fromSharedLink: !!isFreeShared,
    });
    return;
  }
  if (typeof toastr !== "undefined") {
    var areaMsg = areaLabel ? "[" + areaLabel + "] " : "";
    toastr.info(
      isEn
        ? areaMsg + "Price forecast & 3D floorplan analysis is coming soon."
        : areaMsg + "가격예측 상세 분석 모듈을 불러오는 중입니다."
    );
  }
}

// 2026-12-09: 개별 평형 차트 단건 지연 렌더링 (공용 complex_detail_sections.js 사용)
function ensureSinglePriceChartRendered(p) {
  if (priceChartsRenderedMap[p]) return;
  if (!priceCharts[p] || !sales_history_price[p]) return;
  window.RealRankusDetailSections.renderSinglePriceChart(
    priceCharts[p],
    sales_history_price[p],
    sales_history_date,
    priceChartsRange.sVal,
    priceChartsRange.eVal,
    p,
    isEn
  );
  priceChartsRenderedMap[p] = true;
}

// 2026-12-02: 개별 평형 그래프 부드러운 확장/축소 토글 및 전체 체크박스 동기화
function toggleSinglePriceGraph(p) {
  var $item = $(".priceHistoryItem[data-price-idx='" + p + "']");
  if (!$item.length) return;
  var $btn = $item.find(".priceAreaToggleBtn");
  var willOpen = !$item.hasClass("is-expanded");

  if (willOpen) {
    $item.addClass("is-expanded");
    $btn.attr("aria-expanded", "true");
    ensureSinglePriceChartRendered(p);
    window.requestAnimationFrame(refreshDetailChartsWhenModalShown);
  } else {
    $item.removeClass("is-expanded");
    $btn.attr("aria-expanded", "false");
  }

  var totalItems = $(".priceHistoryItem").length;
  var openItems = $(".priceHistoryItem.is-expanded").length;
  $("#showGraph").prop("checked", totalItems > 0 && openItems === totalItems);
}

function graphShowHide(obj) {
  if (obj.checked) {
    $(".priceHistoryItem").addClass("is-expanded");
    $(".priceAreaToggleBtn").attr("aria-expanded", "true");
    // 2026-12-02: 아직 생성되지 않은 차트만 지연 렌더링
    for (var p = 0; p < priceCharts.length; p++) {
      ensureSinglePriceChartRendered(p);
    }
    // 수정일: 2026-10-05 — 실거래가 그래프 표시 후 차트 크기를 다시 계산합니다.
    window.requestAnimationFrame(refreshDetailChartsWhenModalShown);
  } else {
    $(".priceHistoryItem").removeClass("is-expanded");
    $(".priceAreaToggleBtn").attr("aria-expanded", "false");
  }
}

/**
 * @function price_sDateChange
 * @description 실거래가 그래프 범위의 시작 월 선택이 변경되었을 때 호출되는 이벤트 함수.
 * 종료 월의 최소값 옵션을 조정하고 차트 데이터셋을 갱신합니다.
 * @param {string} val - 선택된 시작 날짜 인덱스
 */
function price_sDateChange(val) {
  startVal = Number(val);
  endVal = Number($("#pEnd").val());

  eDateOption = "";
  for (var w = startVal + 1; w < sales_history_date.length; w++) {
    var dateLabel = formatOptionDate(sales_history_date[w]);
    eDateOption += `<option value='${w}'>${dateLabel}</option>`;
  }
  $("#pEnd").html(eDateOption);

  if (endVal > startVal) {
    $("#pEnd").val(endVal).prop("selected", true);
  } else {
    endVal = Number($("#pEnd").val());
  }

  priceChartUpdate(priceCharts, sales_history_price, sales_history_date, startVal, endVal);
}

/**
 * @function price_eDateChange
 * @description 실거래가 그래프 범위의 종료 월 선택이 변경되었을 때 호출되는 이벤트 함수.
 * 차트 데이터셋을 해당 범위로 업데이트합니다.
 * @param {string} val - 선택된 종료 날짜 인덱스
 */
function price_eDateChange(val) {
  startVal = Number($("#pStart").val());
  endVal = Number(val);

  priceChartUpdate(priceCharts, sales_history_price, sales_history_date, startVal, endVal);
}

// 2026-12-09: 공용 complex_detail_sections.js 위임
function buildSinglePriceSeries(priceRow, sales_history_date) {
  return window.RealRankusDetailSections.buildSinglePriceSeries(priceRow, sales_history_date, isEn);
}

function updatePriceSummaryTexts(p, priceRow, sVal, eVal) {
  window.RealRankusDetailSections.updateSummaryText("", p, priceRow, sVal, eVal, isEn);
}

/**
 * @function priceChartUpdate
 * @description 사용자가 날짜 범위를 드롭다운으로 조절했을 때 ChartJS 데이터 셋의 영역(기존 대비 기간을 회색선/활성선 구분)을 나누어 업데이트하고 시세 증감폭(금액, 퍼센트 비율) 텍스트를 갱신합니다.
 * @param {string[]} priceChart - 갱신할 캔버스 ID 배열
 * @param {number[][]} sales_history_price - 평형별 실거래가 역사 배열
 * @param {string[]} sales_history_date - 실거래가 날짜 목록 배열
 * @param {number} sVal - 선택한 시작 날짜의 인덱스
 * @param {number} eVal - 선택한 종료 날짜의 인덱스
 */
function priceChartUpdate(priceChart, sales_history_price, sales_history_date, sVal, eVal) {
  priceChartsRange = { sVal: Number(sVal), eVal: Number(eVal) };

  for (var p = 0; p < priceChart.length; p++) {
    updatePriceSummaryTexts(p, sales_history_price[p], sVal, eVal);

    if (priceChartsRenderedMap[p] && chartView[p]) {
      updatePriceChartRange(p, priceChartsRange.sVal + 1, priceChartsRange.eVal + 1);
    }
  }
}

/**
 * @function priceChartDraw
 * @description 상세 정보 내 개별 평형별 매매 실거래가 추이를 그리기 위해 단일 연속 데이터셋으로 최종 차트 드로잉 함수(`drawPriceChartSingle`)를 호출합니다.
 * @param {string[]} priceChart - 차트 캔버스 ID 목록 배열
 * @param {number[][]} sales_history_price - 평형별 실거래가 역사 배열
 * @param {string[]} sales_history_date - 실거래가 날짜 목록 배열
 * @param {number} sVal - 시작 인덱스
 * @param {number} eVal - 종료 인덱스
 */
function priceChartDraw(priceChart, sales_history_price, sales_history_date, sVal, eVal) {
  priceChartsRange = { sVal: Number(sVal), eVal: Number(eVal) };

  for (var p = 0; p < priceChart.length; p++) {
    var series = buildSinglePriceSeries(sales_history_price[p], sales_history_date);
    var numericVals = series.values.filter(function (v) {
      return v !== null && isFinite(v);
    });
    priceMax = numericVals.length > 0 ? Math.max.apply(null, numericVals) * 1.3 : 10;
    drawPriceChartSingle(
      series.labels,
      series.values,
      priceChartsRange.sVal + 1,
      priceChartsRange.eVal + 1,
      priceChart[p],
      priceMax,
      p
    );
    priceChartsRenderedMap[p] = true;
    updatePriceSummaryTexts(p, sales_history_price[p], sVal, eVal);
  }
}

/**
 * @function updateRegionTable
 * @description 전국 단위(시/도 비교)가 선택되었을 때 전국 17개 지자체 투자 등급, 아파트 공급 수준, 인구 증감 추이, 일자리수, 평균 소득 등 요약 행렬 정보를 렌더링하고 지도를 전국 중심으로 조정합니다.
 * @param {string} month - 분석 대상 월
 * @param {string} region - 전국 코드 ("1000000000_Korea")
 */
function updateRegionTable(month, region) {
  $("#sort").css("visibility", "visible");
  $("#rearrange").css("visibility", "visible");
  url = pathPrefix + month + "/" + region + ".json" + update_ver;

  var stableRegViewH = (isMobile && typeof window.getStableMobileViewportHeight === "function")
    ? window.getStableMobileViewportHeight()
    : window.innerHeight;

  $("#dataList_wrapper").css({
    "margin-top": "96px",
    height: stableRegViewH - ($("#titleBar").height() + $("#selections").height() + 23 + $("#linkToAptrank_bottom").height()),
  });

  if (isMobile) {
    var regMapH = Math.max(300, stableRegViewH - ($("#titleBar").height() + $("#selections").height() + $("#linkToAptrank_bottom").height()));
    $("#dataMap").css({
      "margin-top": $("#titleBar").height() + $("#selections").height() + 20,
      height: regMapH,
    });
    if (typeof naver !== "undefined" && naver.maps && typeof naver.maps.Size === "function" && typeof defaultMap !== "undefined" && defaultMap && typeof defaultMap.setSize === "function") {
      defaultMap.setSize(new naver.maps.Size(window.innerWidth || 360, regMapH));
    }
  }
  $("#dataList").html("");

  //광고정보 로딩
  if (typeof load_parrtnership === "function") {
    $.ajaxSetup({ async: false });
    load_parrtnership(region);
    $.ajaxSetup({ async: true });
  }

  $.getJSON(url, function (json) {
    regData = json;
    regSortData = regData;
    itemNum = json.data.length;
    regValueSum = 0;
    regSupplySum = 0;
    regPopSum = 0;
    regJobSum = 0;
  }).done(function () {
    //광고정보표시
    show_partnership();

    for (var i = 0; i < itemNum; i++) {
      var regName = regData.data[i]["시도"];
      if (isEn) {
        regName = getRegionNameFromLink(regData.data[i]["연결명"]);
      }

      var regSuplyLevel = regData.data[i]["공급수준"];
      var regPopChange = regData.data[i]["인구증감"];
      var regPop = regData.data[i]["인구수"];
      var regIncome = regData.data[i]["소득수준"];
      var regValue = Math.round(regData.data[i]["가치 총점"] * 100) / 100;
      var regRank = regData.data[i]["rank"];
      var regJob = regData.data[i]["일자리"];

      regValueSum += regData.data[i]["가치 총점"];
      regSupplySum += regData.data[i]["지역구공급총점"];
      regPopSum += regData.data[i]["인구총점"];
      regJobSum += regData.data[i]["일자리총점"];

      var addon_html = "<div class='listBox' id='myModal' onClick='showRegionDetail(" + i + ")'>";

      region_grade = "";

      if (regValue >= 60) {
        region_grade = "S";
      } else if (regValue >= 40 && regValue < 60) {
        region_grade = "A";
      } else if (regValue >= 15 && regValue < 40) {
        region_grade = "B";
      } else {
        region_grade = "C";
      }

      addon_html += `
            <div class='rank_content'>
            <div class='ranksame'>INVEST</div>
            <div class='rank'>${region_grade}</div>
            </div>
          `;

      addon_html += `
            <div class='content'>
            <div class='apt_name'>${regName}</div>
            <div class='reg_subTable'>
          `;

      if (isEn) {
        if (regSuplyLevel == "부족") {
          regSuplyLevel = "shortage";
        }
        else if (regSuplyLevel == "적정") {
          regSuplyLevel = "proper";
        }
        else if (regSuplyLevel == "과다") {
          regSuplyLevel = "excess";
        }
      }

      var supplyLevelTrans = tSafe("ui.supply_level." + regSuplyLevel, regSuplyLevel);
      var supplyText = tSafe("ui.region_table.supply_format", "아파트 공급량 <span style='font-weight:900; color:#0f0f0f'>{level}</span>")
        .replace("{level}", supplyLevelTrans);
      addon_html += `
            <div class='apt_address'>${supplyText}</div>
          `;

      var upDown = "";
      var popChange = "";
      if (regPopChange < 0) {
        upDown = tSafe("ui.pop_change_dir.decrease", "감소");
        popChange = "▼" + Math.abs(regPopChange).toLocaleString();
      } else {
        upDown = tSafe("ui.pop_change_dir.increase", "증가");
        popChange = "▲" + Math.abs(regPopChange).toLocaleString();
      }

      var popText = tSafe("ui.region_table.population", "인구 {pop}명")
        .replace("{pop}", Math.abs(regPop).toLocaleString());
      addon_html += `<div class='apt_address'><span class='regionPop'>${popText}</span>`;
      if (regPopChange >= 0) {
        addon_html += `<span class='regionPopUp'> (${popChange})</span></div>`;
      } else {
        addon_html += `<span class='regionPopDown'> (${popChange})</span></div>`;
      }

      if (isEn) {
        regIncome = Math.round(regIncome / 1000000) + "M";
      }

      var jobText = tSafe("ui.region_table.jobs", "일자리 {job}개")
        .replace("{job}", Number(Number(regJob).toFixed(0)).toLocaleString());
      var incomeText = tSafe("ui.region_table.income", "소득 {income}원")
        .replace("{income}", regIncome.toLocaleString());
      addon_html += `
            <div class='apt_address'><span class='regionJob'>${jobText}</span></div>
            <div class='apt_address'>${incomeText}</div>
            </div></div>
          `;
      //addon_html += "<div class='value_score'>" + (Math.round(regValue * 100) / 100).toFixed(2) + "점</div>";
      addon_html += `
            <div class='value_score'></div>
            </div>
          `;

      $("#dataList").append(addon_html);
    }
    $("#dataList").append("<div style='height: " + blank_height + "'></div>");
    revealPredPromoStrip();

    if (!isMobile) {
      region_center = new naver.maps.LatLng(regData.data[0]["y"], regData.data[0]["x"]);

      if (!defaultMap) {
        setTimeout(function () {
          if (defaultMap) {
            defaultMap.setCenter(region_center);
            defaultMap.setZoom(13);
            $("#pageLoadingBack").remove();
            notifyNativeAppReady();
          }
        }, 1000);
      } else {
        defaultMap.setCenter(region_center);
        defaultMap.setZoom(13);
        $("#pageLoadingBack").remove();
        notifyNativeAppReady();
      }
    } else {
      defaultMap.setCenter({ lat: 36.6778, lng: 127.9564 });
      defaultMap.setZoom(8);
      showHideMarker(8);
      $("#pageLoadingBack").remove();
      notifyNativeAppReady();
    }
  }).fail(function () {
    notifyNativeAppLoadFailed();
  });

  saveLocalStorage();
  $("#pageLoadingBack").remove();
}

/**
 * @function showRegionDetail
 * @description 전국 비교 테이블에서 특정 지자체(시/도) 행을 선택하면 나타나는 지자체 종합 진단 모달(공급물량 과부족, 인근 연계 지자체 공급량, 인구 차트, 일자리 차트, 전세가율/매매지수 차트)을 빌드하고 띄웁니다.
 * @param {number} index - 선택된 시/도의 데이터 인덱스
 */
function showRegionDetail(index) {
  if (isMobile) {
    $(".modal-backdrop").css({ width: "100%" });
    $("#baseModal").css({ width: "100%" });
  } else {
    $(".modal-backdrop").css({ width: "600px" });
    $("#baseModal").css({ width: "600px" });
  }

  titleHtml = "";
  detailHtml = "";
  footerHtml = "";
  var rank_suffix = tSafe("ui.rank_suffix", "위");
  var regRank = isEn
    ? "Rank " + regData.data[index]["rank"] + " of " + regData.data[itemNum - 1]["rank"]
    : regData.data[index]["rank"] + "/" + regData.data[itemNum - 1]["rank"] + rank_suffix;

  var regName = regData.data[index]["시도"];
  var regName_ko = regData.data[index]["시도"];
  if (isEn) {
    regName = getRegionNameFromLink(regData.data[index]["연결명"]);
  }
  var regValue = (Math.round(regData.data[index]["가치 총점"] * 100) / 100).toFixed(2);

  var regSupplyAll = regData.data[index]["총물량"];
  var regSupplyProper = regData.data[index]["적정입주물량"];
  var regSupplyUpDown = Math.abs(regData.data[index]["과부족수"]);

  var regSupplyAll_nearby = regData.data[index]["인근총합공급량"];
  var regSupplyProper_nearby = regData.data[index]["총합적정공급량"];
  var regSupplyUpDown_nearby = Math.abs(regData.data[index]["총합과부족수"]);
  var nearby_info = regData.data[index]["인근지역정보"];

  var regSupplyLevel = regData.data[index]["공급수준"];
  var regSupplyScore = (Math.round(regData.data[index]["지역구공급총점"] * 100) / 100).toFixed(2);

  var regPop = regData.data[index]["인구수"];
  var regPopUpDown = regData.data[index]["인구증감"];
  var regPopScore = (Math.round(regData.data[index]["인구총점"] * 100) / 100).toFixed(2);

  var regJob = regData.data[index]["일자리"];
  var regIncome = regData.data[index]["소득수준"];
  var regJobScore = (Math.round(regData.data[index]["일자리총점"] * 100) / 100).toFixed(2);
  linked = regData.data[index]["연결명"];

  //지도 표시 추가
  var lat = regData.data[index]["y"];
  var lng = regData.data[index]["x"];

  region_center = new naver.maps.LatLng(lat, lng);
  defaultMap.setCenter(region_center);
  defaultMap.setZoom(13);

  //Title
  //titleHtml += "<div class='popupTitle'>" + aptName + " " + apt_p + "(" + apt_m + ")</div>";
  titleHtml += `<div class='popupTitle'>${regName}</div>`;

  //총점,순위
  detailHtml += `
        <div class='card'>
        <div class='card-header'>
      `;

  region_grade = "";
  if (regValue >= 60) {
    region_grade = "S";
  } else if (regValue >= 40 && regValue < 60) {
    region_grade = "A";
  } else if (regValue >= 15 && regValue < 40) {
    region_grade = "B";
  } else {
    region_grade = "C";
  }



  detailHtml += `<div class='popRank'>Invest '${region_grade}'</div></div>`;

  detailHtml += `
        <div class='card-body'>
        <div class='graph detail-chart-loading is-chart-loading' style='height: 200px'> <canvas id='valueChart'></canvas></div>
        <div class='comment'>${tSafe("ui.region_detail.score_comment", "(전국 모든 시군구에 대해 100점으로 환산한 상대 점수 입니다.)")}</div>
      `;



  detailHtml += `</div></div>`;

  //물량
  detailHtml += `
        <div class='card'>
        <div class='card-header'>
      `;
  var start_y = selectedMonth.substr(0, 4);
  var end_y = (Number(start_y) + 1).toString();
  var start_m = selectedMonth.substr(4, 2);
  var duration = "<span style='font-size:0.8em'> (" + start_y + "-" + start_m + " ~ " + end_y + "-" + start_m + ") </span>";
  var supplyTitle = tSafe("ui.region_detail.supply_title", "<i class='fas fa-building'></i>&nbsp&nbsp공급량");
  var supplyComment1 = tSafe("ui.region_detail.supply_comment_1", "2022년 9월 부터 인근 지역의 공급량 총합으로 과부족을 표시합니다.");
  var supplyComment2 = tSafe("ui.region_detail.supply_comment_2", "적정 공급량은 \"인구 X 0.5%\"로 계산됩니다.");

  detailHtml += `
        <div class='popTitle'>${supplyTitle}${duration}</div>
        <div class='comment2'>${supplyComment1}</div>
        <div class='comment2'>${supplyComment2}</div>
        </div>
      `;
  detailHtml += `        
        <div class='card-body'>
        <div id='popLiving'>
        <div class='popTable'>
      `;
  //detailHtml += "<div class='graph' style='height: 120px'> <canvas id='supplyChart'></canvas></div>"

  var totalSupplyLabel = tSafe("ui.region_detail.total_supply", "총 공급량");
  var properSupplyLabel = tSafe("ui.region_detail.proper_supply", "적정 공급량");
  var supplyStatusLabel = tSafe("ui.region_detail.supply_status", "과부족");

  var totalSupplyVal = tSafe("ui.region_detail.households_unit", "{count}세대")
    .replace("{count}", Math.round(regSupplyProper_nearby).toLocaleString());
  var properSupplyVal = tSafe("ui.region_detail.households_unit", "{count}세대")
    .replace("{count}", Math.round(regSupplyAll_nearby).toLocaleString());

  if (isEn) {
    if (regSupplyLevel == "부족") {
      regSupplyLevel = "shortage";
    }
    else if (regSupplyLevel == "적정") {
      regSupplyLevel = "proper";
    }
    else if (regSupplyLevel == "과다") {
      regSupplyLevel = "excess";
    }
  }

  var supplyLevelTrans = tSafe("ui.supply_level." + regSupplyLevel, regSupplyLevel);
  var supplyStatusVal = tSafe("ui.region_detail.status_format_short", "{count}세대 공급 {status}")
    .replace("{count}", Math.round(regSupplyUpDown_nearby).toLocaleString())
    .replace("{status}", supplyLevelTrans);

  detailHtml += `<div class='popSubTable'><div class='popContent'>${totalSupplyLabel}</div>`;
  detailHtml += `<div class='popResult'>${totalSupplyVal}</div></div>`;
  detailHtml += `<div class='popSubTable'><div class='popContent'>${properSupplyLabel}</div>`;
  detailHtml += `<div class='popResult'>${properSupplyVal}</div></div>`;
  detailHtml += `<div class='popSubTable' id='regionSupplyStatus'><div class='popContent'>${supplyStatusLabel}</div>`;
  detailHtml += `<div class='popResult'>${supplyStatusVal}</div></div>`;

  if (isEn) {
    //regName에 마지막 단어만 남기고 제거 (예: "Gyeonggi-do" -> "Gyeonggi")
    var regNameParts = regName.split(" ");
    regName = regNameParts[regNameParts.length - 1];
  }

  detailHtml += `
        <div class='column2'>
        <div class='column_table'>
        <div class='column_table_title'>${regName}</div>
        <div class='column_table_content'>
      `;
  if (regData.data[index]["과부족수"] > 0) {
    vol_info = "shortage";
  } else if (regData.data[index]["과부족수"] < 0) {
    vol_info = "excess";
  } else if (regData.data[index]["과부족수"] == 0) {
    vol_info = "proper";
  }
  var volInfoTrans = tSafe("ui.supply_level." + vol_info, vol_info);
  var supplyResultText = tSafe("ui.region_detail.status_format_short", "{count}세대 공급 {status}")
    .replace("{count}", regSupplyUpDown.toFixed())
    .replace("{status}", volInfoTrans);
  detailHtml += `
        <div class='supplySubTable'><div class='supplyResult'>${supplyResultText}</div></div>
        </div>
        </div>
      `;

  for (var i = 0; i < nearby_info.length; i++) {
    detailHtml += `<div class='column_table'>`;
    region_name_array = nearby_info[i][0].split(" ");

    var short_region_name = "";
    if (isEn) {
      var full_name = nearby_info[i][0];
      var match_item = regData.data.find(item => item["시도"] === full_name);
      if (match_item) {
        short_region_name = getRegionNameFromLink(match_item["연결명"]);
      } else {
        short_region_name = region_name_array.slice(1).join(" ");
      }
    } else {
      for (var k = 1; k < region_name_array.length; k++) {
        short_region_name += region_name_array[k] + " ";
      }
      short_region_name = short_region_name.trim();
    }
    if (isEn) {
      //short_region_name에서 마지막 단어만 남기고 제거 (예: "Gyeonggi-do" -> "Gyeonggi")
      var shortNameParts = short_region_name.split(" ");
      short_region_name = shortNameParts[shortNameParts.length - 1];
    }

    detailHtml += `
          <div class='column_table_title'>${short_region_name}<span style='font-size:0.9em'>(${nearby_info[i][5].toFixed(1)} km)</span>
          </div>
          <div class='column_table_content'>
        `;
    if (nearby_info[i][2] - nearby_info[i][3] > 0) {
      vol_info = "excess";
    } else if (nearby_info[i][2] - nearby_info[i][3] < 0) {
      vol_info = "shortage";
    } else if (nearby_info[i][2] - nearby_info[i][3] == 0) {
      vol_info = "proper";
    }

    var volInfoTransNearby = tSafe("ui.supply_level." + vol_info, vol_info);
    var nearbySupplyText = tSafe("ui.region_detail.status_format_short", "{count}세대 공급 {status}")
      .replace("{count}", Math.abs(nearby_info[i][2] - nearby_info[i][3]).toFixed().toLocaleString())
      .replace("{status}", volInfoTransNearby);

    detailHtml += `<div class='supplySubTable'><div class='supplyResult'>${nearbySupplyText}</div></div>`;
    detailHtml += `
          </div>
          </div>
        `;
  }
  detailHtml += `</div></div></div></div></div>`;

  avgSupplyScore = (Math.round((regSupplySum / itemNum) * 100) / 100).toFixed(2);

  //인구
  var popTitleLabel = tSafe("ui.region_detail.population_title", "<i class='fas fa-user-friends'></i>&nbsp&nbsp인구");
  var popCountLabel = tSafe("ui.region_detail.pop_count", "인구수");
  var popChangeLabel = tSafe("ui.region_detail.pop_change", "인구증가");

  var popCountVal = tSafe("ui.region_detail.pop_count_val", "{count}명")
    .replace("{count}", regPop.toLocaleString());
  var popChangeVal = tSafe("ui.region_detail.pop_change_val", "{count}명")
    .replace("{count}", Math.round(regPopUpDown).toLocaleString());

  detailHtml += `
        <div class='card'>
        <div class='card-header'>
        <div class='popTitle'>${popTitleLabel}</div>
        </div>
        <div class='card-body'>
        <div id='popInfra'>
        <div class='graph' style='height: 120px'> <canvas id='popChart'></canvas></div>
        <div class='popTable'>
        <div class='popSubTable'><div class='popContent'>${popCountLabel}</div><div class='popResult'>${popCountVal}</div></div>
        <div class='popSubTable'><div class='popContent'>${popChangeLabel}</div><div class='popResult'>${popChangeVal}</div></div>
        </div></div></div></div>
      `;
  avgPopScore = (Math.round((regPopSum / itemNum) * 100) / 100).toFixed(2);

  //일자리
  var jobsTitleLabel = tSafe("ui.region_detail.jobs_title", "<i class='fas fa-user-md'></i>&nbsp&nbsp일자리");
  var jobsCountLabel = tSafe("ui.region_detail.jobs_count", "일자리수");
  var avgIncomeLabel = tSafe("ui.region_detail.avg_income", "평균소득");

  var jobCountVal = tSafe("ui.region_detail.job_count_val", "{count}개")
    .replace("{count}", regJob.toLocaleString());
  var incomeVal = tSafe("ui.region_detail.income_val", "{count}원")
    .replace("{count}", regIncome.toLocaleString());

  detailHtml += `
        <div class='card'>
        <div class='card-header'>
        <div class='popTitle'>${jobsTitleLabel}</div>
        </div>
        <div class='card-body'>
        <div id='popEducation'>
        <div class='graph' style='height: 120px'> <canvas id='jobChart'></canvas></div>
        <div class='popTable'>
        <div class='popSubTable'><div class='popContent'>${jobsCountLabel}</div><div class='popResult'>${jobCountVal}</div></div>
        <div class='popSubTable'><div class='popContent'>${avgIncomeLabel}</div><div class='popResult'>${incomeVal}</div></div>
        </div></div></div></div>
      `;
  avgJobScore = (Math.round((regJobSum / itemNum) * 100) / 100).toFixed(2);

  //매매, 전세가격지수
  if (rateExist.includes(regName_ko)) {
    url = "https://www.realrankus.com/" + selectedMonth + "/Price_Rate/" + regName_ko + ".json" + update_ver;

    var priceIndexTitle = tSafe("ui.region_detail.price_index_title", "<i class='fa-solid fa-chart-line'></i>&nbsp&nbsp매매/전세 가격 지수");
    var priceIndexComment = tSafe("ui.region_detail.price_index_comment", "매매/전세 가격 지수는 KB부동산 정보를 참조하며, 2022년 1월의 가격을 100.0으로 설정한 기준으로 산정됩니다. 100초과는 매수우위, 100미만은 매도우위를 의미합니다.");

    detailHtml += `
          <div class='card'>
          <div class='card-header'>
          <div class='popTitle'>${priceIndexTitle}</div>
          </div>
          <div class='card-body'>
          <div id='popEducation'>
          <div class='graph' style='height: 200px;'> <canvas id='priceRateChart'></canvas></div>
          <hr><div class='comment2'>${priceIndexComment}</div>
          </div></div></div>
        `;
  }

  //Footer에 아파트보기 버튼
  var shortName = regName.substring(regName.search(" "), regName.length);
  var rName = regName.substring(0, regName.search(" "));
  for (var i = 0; i < regions.length; i++) {
    if (regions[i][0] == rName) {
      regionValue = regions[i][1];
    } else {
    }
  }

  if (isEn) {
    var nameParts = regName.split(" ");
    //shortName에 마지막 단어만 남기고 제거
    shortName = nameParts[nameParts.length - 1];

  }

  var shareYear = selectedMonth.substr(0, 4);
  var shareMonthVal = Number(selectedMonth.substr(4, 2)).toString();

  if (isEn) {
    var enMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var shareMonthStr = enMonths[Number(shareMonthVal) - 1] || shareMonthVal;
    shareTitle = tSafe("ui.region_detail.share_title_format", "[RealRankus {month}/{year}]\n\n")
      .replace("{month}", shareMonthStr)
      .replace("{year}", shareYear);
  } else {
    shareTitle = tSafe("ui.region_detail.share_title_format", "[리얼랭커스 {year}년 {month}월]\n\n")
      .replace("{year}", selectedMonth.substr(2, 2))
      .replace("{month}", shareMonthVal);
  }

  var supplyLevelTransVal = tSafe("ui.supply_level." + regSupplyLevel, regSupplyLevel);
  var shareTextCountVal = Math.round(regSupplyUpDown).toLocaleString();

  shareText = tSafe("ui.region_detail.share_text_format", "『{regName}』\nㆍ투자등급 : Rank {grade}\nㆍ인구수 : {pop}명\nㆍ공급량 : {supply}세대 {level}\nㆍ일자리 : {job}개\n\n")
    .replace("{regName}", regName)
    .replace("{grade}", region_grade)
    .replace("{pop}", regPop.toLocaleString())
    .replace("{supply}", shareTextCountVal)
    .replace("{level}", supplyLevelTransVal)
    .replace("{job}", regJob.toLocaleString());

  shareURL = "https://www.realrankus.com" + "?reg=" + selectedRegion + "&sub=" + selectedSubRegion + "&mon=" + selectedMonth;

  var viewAptsBtnText = tSafe("ui.region_detail.view_apartments_btn", "{shortName} 아파트 보기")
    .replace("{shortName}", shortName);

  footerHtml += `<div class='modal-footer'>`;
  //footerHtml += "<div></div>"

  var rSvgShare = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`;
  var rSvgCamera = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`;

  // 2026-12-26: 지역 상세 모달 하단 3열(단지보기 + 공용 공유 버튼 + 스냅샷 버튼) 통일
  footerHtml += `<div><button type='button' class='goApt' data-dismiss='modal' onClick='show_apt(selectedMonth, linked, regionValue)'>${viewAptsBtnText}</button></div>`;
  footerHtml += `<div class='footerIconBtn is-neutral tShare' title='${isEn ? "Share" : "공유하기"}' onClick='share(shareTitle, shareText, shareURL)'>${rSvgShare}</div>`;
  footerHtml += `<div class='footerIconBtn tShare base-modal-capture-btn' title='${isEn ? "Save Region Analysis Image" : "지역 입지 분석 이미지 저장"}' onClick='if(typeof captureServiceModalDetail==="function"){captureServiceModalDetail(this, event, { modalId: "baseModal", serviceLabel: "${isEn ? "RealRankus" : "리얼랭커스"}", domainLabel: "realrankus.com", filePrefix: "리얼랭커스_지역분석", headerSubLabel: "${isEn ? "Region Location Analysis" : "지역 입지 분석"}", includeMap: false });}'>${rSvgCamera}</div>`;
  footerHtml += `</div>`;

  $("#baseModalLabel").html(titleHtml);
  $("#baseModalSpyBar").hide().empty();
  $("#aptDetail").html(detailHtml);
  if (window.PredTicketManager) {
    window.PredTicketManager.updateAllTicketBadges();
    if (typeof window.PredTicketManager.dismissBaseModalNudge === "function") {
      window.PredTicketManager.dismissBaseModalNudge(false);
    }
  }
  $("#footer").html(footerHtml);

  //}
  //else{
  // 2026-12-26: 지역 상세 모달 하단 3열(단지보기 + 공용 공유 + 스냅샷 버튼) 균일 간격(8px) 정렬
  $("#footer > .modal-footer").css({
    "grid-template-columns": "minmax(0, 1fr) 36px 36px",
    "gap": "8px",
    "align-items": "center",
    "text-align": "center",
  });
  //}

  if (isEn) {
    $("#regionSupplyStatus").css("grid-template-columns", "1.5fr 1.5fr");
  }



  drawChart(regValue, regSupplyScore, regPopScore, regJobScore, "region");
  var popScoreLabel = tSafe("ui.report.population_score_label", "인구총점");
  var jobScoreLabel = tSafe("ui.report.job_score_label", "일자리총점");
  var nationalAvgLabel = tSafe("ui.report.region_average", "전국평균");

  drawSubChart(regPopScore, avgPopScore, popScoreLabel, nationalAvgLabel, "#fe4040", "#9f9f9f", "popChart");
  drawSubChart(regJobScore, avgJobScore, jobScoreLabel, nationalAvgLabel, "#fe4040", "#9f9f9f", "jobChart");

  if (Number(selectedMonth) > 202203) {
    var dateArray = ["", ""];
    var salesArray = [null, null];
    var rentArray = [null, null];

    $.getJSON(url, function (json) {
      rateData = json;
      for (var i = rateData.data.length - 36; i < rateData.data.length; i++) {
        pushed_date = "'" + rateData.data[i]["Date"].toString().substr(2, 2) + "." + rateData.data[i]["Date"].toString().substr(4, 2);
        dateArray.push(pushed_date);
        salesArray.push(rateData.data[i]["Sales"]);
        rentArray.push(rateData.data[i]["Rent"]);
      }

      dateArray.push("");
      dateArray.push("");
      salesArray.push(null);
      salesArray.push(null);
      rentArray.push(null);
      rentArray.push(null);

      drawPriceRateChart(dateArray, salesArray, rentArray);
    });
  }

  setTimeout(function () {
    closeUnifiedSearch();
    openModal("baseModal");
  }, 150);
}

/**
 * @function show_apt
 * @description 지자체(시/도) 비교 상태에서 특정 지역의 "아파트 보기" 버튼을 누르면, 모달 창들을 모두 닫고 해당 지자체의 하위 지역(군/구) 리스트를 띄우도록 설정하여 화면을 갱신합니다.
 * @param {string} month - 현재 로드된 분석 월
 * @param {string} filename - 타겟 군/구 파일 코드 (예: "1168000000_Seoul_Gangnam")
 * @param {string} sido - 타겟 시/도 한글명 또는 영문명
 */
function show_apt(month, filename, sido) {
  $("#sido").val(sido).prop("selected", true);
  selectedMonth = month;
  selectedSubRegion = filename;
  selectedRegion = $("#sido option:selected").val();

  $("#regionSearchCard").stop(true, false).animate(
    {
      opacity: 0.0,
      top: "-150px",
    },
    400,
    "easeInQuad",
  );
  $("#closeRegionSearch_floating").stop(true, false).animate(
    {
      opacity: 0.0,
      right: "-200px",
    },
    400,
    "easeInQuad",
  );
  $("#regionInputSearch").val("");

  $("#rearrangeRegionCard").stop(true, false).animate(
    {
      opacity: 0.0,
      top: "-150px",
    },
    400,
    "easeInQuad",
  );
  $("#closeRegionRearrange_floating").stop(true, false).animate(
    {
      opacity: 0.0,
      right: "-200px",
    },
    400,
    "easeInQuad",
  );
  rearrangeSelection = "rearrangeRegionScore";


  closeModal("baseModal");
  closeModal("toggleModal1");
  closeModal("toggleModal2");

  optionChange(filename, "");
  updateRegion();
}

var pcDevice = "win16|win32|win64|mac|macintel";

/**
 * @function openNaver
 * @description 선택된 아파트의 모바일 또는 PC용 네이버 부동산 매물 정보 상세 링크를 새 창(또는 iOS 현재창)으로 띄웁니다.
 * @param {string} code - 단지 고유 네이버 부동산 ID 코드
 */
function openNaver(code) {

  if (isMobile) {
    nURL = "https://m.land.naver.com/complex/info/" + code;
  } else {
    nURL = "https://new.land.naver.com/complexes/" + code;
  }
  if (checkMobile() == "ios") {
    window.location.href = nURL;
  } else {
    window.open(nURL);
  }
}

/**
 * @function openHGNN
 * @description 분양 예정 단지 등 네이버에 정보가 부족한 단지 정보를 열람하기 위해 호갱노노 링크를 제공합니다.
 * @param {string} code - 호갱노노 단지 고유 ID 코드
 */
function openHGNN(code) {
  hURL = "https://hogangnono.com/apt/" + code;
  if (checkMobile() == "ios") {
    window.location.href = hURL;
  } else {
    window.open(hURL);
  }
}

/**
 * @function hideOffcanvasSafely
 * @description Bootstrap(defer 로드)이 아직 준비되지 않은 초기 진입 시점에도 TypeError 없이 offcanvas를 닫습니다.
 */
function hideOffcanvasSafely() {
  try {
    if (typeof $.fn.offcanvas === "function") {
      $(".offcanvas").offcanvas("hide");
    } else if (window.bootstrap && window.bootstrap.Offcanvas) {
      document.querySelectorAll(".offcanvas").forEach(function (el) {
        var inst = window.bootstrap.Offcanvas.getInstance(el);
        if (inst) inst.hide();
      });
    }
  } catch (e) {
    console.warn("hideOffcanvasSafely failed", e);
  }
}

/**
 * @function showBlogGuide
 * @description 리얼랭커스 플랫폼 내 블로그 무료 등록(리얼포스팅) 기준과 카카오톡 신청 절차 안내를 공지 모달을 통해 렌더링합니다.
 */
function showBlogGuide() {
  hideOffcanvasSafely(); //offcanvas

  noticePop = true;
  var titleHtml = "<div class='popupTitle'> 리얼포스팅은요... </div>";
  var footerHtml = "";
  var detailHtml = "";
  detailHtml += `
        <ul>
        <li><div class='realPosting'>리얼랭커스의 리얼포스팅 등록은 무료이며, <a href='https://open.kakao.com/me/realrankus' target='_blank'>카카오톡 오픈채팅</a>을 통해 신청 가능합니다.</div>
        <li><div class='realPosting'>오픈채팅으로 <span class='blogFocus'>"리얼포스팅 등록 신청 합니다\'</span> 말씀하시고,포스팅 링크를 보내시면 됩니다.</div>
        <li><div class='realPosting'>리얼랭커스에 등록 가능한 포스팅은 <span class='blogFocus'>반드시 리얼랭커스를 통한 단지의 총평 또는 분석 결과가 스크린샷 이미지와 함께 포함</span>되어야 합니다.</div>
        <li><div class='realPosting'>리얼포스팅 등록을 신청하시면 검토 후, 해당하는 단지 팝업에 표시됩니다.</div>
        <li><div class='realPosting'>리얼포스팅은 각 단지별 최대 3개로 노출되며, 그 이상 되는 경우 무작위로 노출됩니다.</div>
        </ul>
      `;

  $("#noticeModalLabel").html(titleHtml);
  $("#noticeDetail").html(detailHtml);
  $("#noticeFooter").html(footerHtml);

  openModal("noticeModal");
  $("#baseModal").css({ "z-index": "800" });
  $(".modal-backdrop").css({ width: "100%" });
}

/**
 * @function showNotice
 * @description 매월 데이터 업데이트 소식, 리얼랭커스 서비스 취지 및 투자 주의사항, 카카오톡 알림 및 앱 스토어 설치 링크 등이 포함된 공지사항 팝업을 빌드하여 보여줍니다.
 */
function showNotice() {
  hideOffcanvasSafely(); //offcanvas

  noticePop = true;
  var titleHtml = "<div class='popupTitle'> " + t('ui.notice.title', '리얼랭커스에서 알려드립니다') + " </div>";
  var footerHtml = "";
  var detailHtml = "";

  /*
  if (selectedMonth == "202511") {
    detailHtml += `${notice_202511}`;
  }
  if (selectedMonth == "202512") {
    detailHtml += `${notice_202512}`;
  }
  if (selectedMonth == "202601") {
    detailHtml += `${notice_202601}`;
  }
  if (selectedMonth == "202602") {
    detailHtml += `${notice_202602}`;
  }
  if (selectedMonth == "202603") {
    detailHtml += `${notice_202603}`;
  }
  */
  if (selectedMonth == "202604") {
    detailHtml += `${notice_202604}`;
  }
  if (selectedMonth == "202605") {
    detailHtml += `${notice_202605}`;
  }
  if (selectedMonth == "202606") {
    detailHtml += `${notice_202606}`;
  }
  if (selectedMonth == "202607") {
    detailHtml += `${notice_202607}`;
  }
  if (selectedMonth == "202608") {
    detailHtml += `${notice_202608}`;
  }
  if (selectedMonth == "202609") {
    detailHtml += `${notice_202609}`;
  }
  // 수정일: 2026-10-03 — 10월 데이터 선택 시 해당 월의 공지 내용을 표시합니다.
  if (selectedMonth == "202610") {
    detailHtml += `${notice_202610}`;
  }
  if (selectedMonth == "202611") {
    detailHtml += `${notice_202611}`;
  }
  if (selectedMonth == "202612") {
    detailHtml += `${notice_202612}`;
  }

  var coffeeChatTitle = t('ui.notice.coffeechat_title', '{years}년 차를 맞이한 지속 가능한 AI 서비스, 리얼랭커스')
    .replace('{years}', yearsDifference);

  detailHtml += `
        <div class='popupTitle' style='text-align: center; padding-bottom: 1em;'>${coffeeChatTitle}</div>
        <div class='notice'>${t('ui.notice.coffeechat_desc', '<strong>2022년 런칭 이후 1인 기업으로서 꾸준한 데이터 업데이트와 고도화를 통해 시장의 신뢰를 쌓아왔습니다. 서비스의 미래 비전 혹은 협업에 관한 가벼운 커피챗 제안을 기다리고 있습니다.</strong>')}</div>
        <div class='notice' onClick='openOuterLink("https://open.kakao.com/me/realrankus")'>${t('ui.notice.coffeechat_label', '커피챗 : ')}<a href="#">https://open.kakao.com/me/realrankus </a></div>
        <!-- 2026-11-22: 공지사항 커피챗 하단 리얼랭커스 카카오톡 브리핑 공유방 링크 추가 -->
        <div class='notice' onClick='openOuterLink("https://open.kakao.com/o/gJsjPjWf")'>리얼랭커스 카카오톡 브리핑 공유방 : <a href="#">https://open.kakao.com/o/gJsjPjWf</a></div>
        <hr>
      `;

  var connectionStatus = t('ui.notice.connection_status', '{os} {app}으로 접속되었습니다.')
    .replace('{os}', connectionOS)
    .replace('{app}', connectionWebApp);

  detailHtml += `
        <div class='popupTitle' style='text-align: center; padding-bottom: 1em'>${t('ui.notice.what_is_realrankus', '리얼랭커스란?')}</div>
        <div class='notice'>${t('ui.notice.intro_desc1', "리얼랭커스는 '주거', '인프라', '교통', '교육환경'을 AI로 분석하여 점수로 계산하여 입지 정보를 제공하는 서비스 입니다.")}</div>
        <div class='notice'>${t('ui.notice.intro_desc2', '리얼랭커스의 점수는 \'가격\' 및 \'지형고도\'를 제외하고 산정되며, 그 결과는 생각하시는 순위와 크게 다를 수 있습니다.')}</div>
        <div class='notice'>${t('ui.notice.intro_warning', '<strong> 리얼랭커스의 점수는 투자지표가 아님을 말씀드리며, 투자 판단에 대한 모든 책임은 투자자 본인에게 있습니다.</strong>')}</div>
        <div class='notice'>${t('ui.notice.kakao_channel_alert', "업데이트 알림은 <a href='http://pf.kakao.com/_vESNb' target='_blank'>카카오톡 채널</a>을 통해 전달됩니다.")}</div>
        <hr>
        <ul>
        <li><div class='notice'>${t('ui.notice.bullet_1', '리얼랭커스의 점수는 투자지표가 아님을 말씀드립니다. 투자 판단에 대한 모든 책임은 투자자 본인에게 있습니다.')}</div></li>
        <li><div class='notice'>${t('ui.notice.bullet_2', '모든 점수는 환경 요소를 분석한 AI가 선정하며, 일체의 임의적 조작을 가하지 않습니다.')}</div></li>
        <li><div class='notice'>${t('ui.notice.bullet_3', '점수는 해당 지역구의 상대 점수이며, 다른 지역구의 동일 점수와 같은 가치를 나타내지 않습니다.')}</div></li>
        <li><div class='notice'>${t('ui.notice.bullet_4', '80세대 이하의 단지는 통계에서 제외됩니다.')}</div></li>
        <li><div class='notice'>${t('ui.notice.bullet_5', '재건축 단지의 경우, 용적률과 건폐율로 주거 점수를 산정합니다.')}</div></li>
        <li><div class='notice'>${t('ui.notice.bullet_6', '수도권 교통 정보는 지하철역 위치 정보를 기반으로 산정됩니다.')}</div></li>
        <li><div class='notice'>${t('ui.notice.bullet_7', '인프라 정보는 각 백화점/마트 홈페이지, 은행연합회, 자원순환정보시스템, 공공데이터 포탈의 정보를 기반으로 산정됩니다.')}</div></li>
        <li><div class='notice'>${t('ui.notice.bullet_8', '교육 정보는 교육통계서비스 정보를 기반으로 산정됩니다.')}</div></li>
        <li><div class='notice'>${t('ui.notice.bullet_9', '지역구 정보는 공공데이터포탈 정보를 기반으로 산정됩니다.')}</div></li>
        <li><div class='notice'>${t('ui.notice.bullet_10', '모든 정보는 월 1회 업데이트 예정이며, 각 기반 정보의 업데이트 시점에 따라 변동 가능성이 있습니다.')}</div></li>
        <li><div class='notice'>${t('ui.notice.bullet_11', '문의사항, 오류수정, 개선제안은 이메일 또는 카카오톡을 통해 문의해 주세요.')}</div></li>
        <li><div class='notice'>${connectionStatus}</div></li>
        </ul>
      `;

  // 2026-12-26: 마스터 계정 본인에게만 공지사항 하단에 '일반유저 테스트 계정 <-> 마스터 계정' 전환 버튼 표시
  if (typeof window.isRealRankusMasterActual === "function" && window.isRealRankusMasterActual()) {
    var isMasterTestMode = typeof window.isRealRankusTestUserMode === "function" && window.isRealRankusTestUserMode();
    var switchStatusText = isMasterTestMode ? "현재: 일반유저 테스트 모드" : "현재: 마스터 계정";
    var switchBtnLabel = isMasterTestMode ? "마스터 계정으로 전환" : "일반유저 테스트 계정으로 전환";
    var switchBtnBg = isMasterTestMode ? "#E43B46" : "#1e293b";
    var switchBtnIcon = isMasterTestMode ? "fa-solid fa-crown" : "fa-solid fa-user-check";
    detailHtml += `
        <div style='margin-top: 12px; padding-top: 12px; border-top: 1px solid #dce3ec;'>
          <div style='font-size: 11.5px; color: #64748b; text-align: center; margin-bottom: 6px; font-weight: 600;'>${switchStatusText}</div>
          <button type='button' onclick='toggleRealRankusMasterTestMode()' style='width: 100%; padding: 9px 12px; border: none; border-radius: 3px; background: ${switchBtnBg}; color: #ffffff; font-size: 12.5px; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px;'>
            <i class='${switchBtnIcon}'></i><span>${switchBtnLabel}</span>
          </button>
        </div>
      `;
  }

  footerHtml += `
        <div class='modal-footer'>
        <div id='footerCheck'><input class='form-check-input' type='checkbox' value='' id='flexCheckDefault'><label class='form-check-label' for='flexCheckDefault'><span class='notice'>${t('ui.notice.cookie_checkbox', '다음 업데이트까지 보지 않기')}</span></label></div>
      `;
  if (checkMobile() == "ios") {
    footerHtml += ` <div id='footerBtn1'><button type='button' class='goApt' style='font-size: 0.85em' onClick='openOuterLink("https://apps.apple.com/kr/app/id6448044104")'>${t('ui.notice.ios_install', 'iOS 앱 설치')}</button></div>`;
  } else {
    footerHtml += ` <div id='footerBtn1'><button type='button' class='goApt' style='font-size: 0.85em' onClick='openOuterLink("https://play.google.com/store/apps/details?id=com.aptrank.app")'>${t('ui.notice.android_install', 'Android 앱 설치')}</button></div>`;
    footerHtml += ` <div id='footerBtn1'><button type='button' class='goApt' style='font-size: 0.85em' onClick='openOuterLink("https://apps.apple.com/kr/app/id6448044104")'>${t('ui.notice.ios_install', 'iOS 앱 설치')}</button></div>`;
  }
  footerHtml += `
        <div id='footerBtn3'><button type='button' class='gokakao' style='font-size: 0.85em' onClick='openOuterLink("https://pf.kakao.com/_vESNb")'>${t('ui.notice.kakao_channel', '카카오톡 채널')}</button></div>
        <div id='footerBtn3'><button type='button' class='gokakao' style='font-size: 0.85em' onClick='openOuterLink("https://pf.kakao.com/_vESNb/chat")'>${t('ui.notice.kakao_chat', '카카오톡 1:1 문의')}</button></div>
        </div>
      `;

  $("#noticeModalLabel").html(titleHtml);
  $("#noticeDetail").html(detailHtml);
  $("#noticeFooter").html(footerHtml);

  $("#footerCheck").css({ "grid-column": "span 2", height: "2em" });
  if (checkMobile() == "ios") {
    $("#footerBtn1").css({ "grid-column": "span 2" });
  } else {
    $("#footerBtn1").css({ "grid-column": "1fr 1fr" });
  }
  $(".modal-footer").css({ "padding-top": "3px" });

  if ($.cookie("popCookie") != "202612") {
    $("#flexCheckDefault").prop("checked", false);
  } else {
    $("#flexCheckDefault").prop("checked", true);
  }

  $("#flexCheckDefault").change(function () {
    if ($(this).is(":checked")) {
      // 수정일: 2026-10-03 — 10월 공지 확인 상태와 노출 기간을 새 버전으로 갱신합니다.
      // 수정일: 2026-10-26 — 다음 업데이트까지 보지 않기 선택을 45일간 유지합니다.
      $.cookie("popCookie", "202612", { expires: 45, path: "/" });
    } else {
      $.removeCookie("popCookie", { path: "/" });
    }
  });
  openModal("noticeModal");
  $(".modal-backdrop").css({ width: "100%" });
}

/**
 * @function dong_filter
 * @description 법정동 셀렉터 라디오 버튼 변경에 맞춰 해당 동에 속하는 아파트 리스트 아이템만 페이드인 애니메이션 효과와 함께 노출합니다.
 * '좋아요(thumbs-up)' 상태 탭이 선택된 경우, 즐겨찾기(liked)된 아파트만 노출시킵니다.
 * @param {HTMLInputElement} selection - 클릭된 라디오 버튼 객체
 */
function dong_filter(selection) {
  if (!selection || !selection.id) return;
  $("#blank_list").html("");
  $("#blank_list").css({ height: "3em" });
  selected_class = "." + selection.id;

  var hiddenSet = new Set(Array.isArray(hide_list) ? hide_list.map(String) : []);
  var targetId = selection.id;
  var dataListEl = document.getElementById("dataList");
  var blankListEl = document.getElementById("blank_list");
  var cards = Array.prototype.slice.call(document.querySelectorAll(".listBox2"));
  var likedCards = [];

  var getOrigOrder = function (el, fallbackIdx) {
    var v = Number(el.getAttribute("value"));
    return isNaN(v) ? fallbackIdx : v;
  };
  var getLikeCount = function (el) {
    var numEl = el.querySelector("[id^='complex_like_num_']");
    var n = numEl ? parseInt(numEl.textContent, 10) : 0;
    return isNaN(n) ? 0 : n;
  };

  for (var idx = 0; idx < cards.length; idx++) {
    var card = cards[idx];
    var isExcluded = card.id && hiddenSet.has(card.id);
    var shouldShow = false;
    if (!isExcluded) {
      if (targetId === "dong_0") {
        shouldShow = true;
      } else if (targetId === "dong_1") {
        shouldShow = card.classList.contains("liked");
        if (shouldShow) likedCards.push({ el: card, likes: getLikeCount(card), order: getOrigOrder(card, idx) });
      } else {
        shouldShow = card.classList.contains(targetId);
      }
    }
    card.style.opacity = "";
    card.style.display = shouldShow ? "" : "none";
  }

  // '좋아요' 필터 선택 시 좋아요 많은 순(동률이면 기존 랭크 순)으로 정렬하고,
  // 다른 탭으로 돌아갈 때는 원래 랭크 순서로 복원한다.
  if (dataListEl && targetId === "dong_1") {
    if (likedCards.length > 0) {
      likedCards.sort(function (a, b) {
        if (b.likes !== a.likes) return b.likes - a.likes;
        return a.order - b.order;
      });
      var fragLiked = document.createDocumentFragment();
      for (var k = 0; k < likedCards.length; k++) {
        fragLiked.appendChild(likedCards[k].el);
      }
      if (blankListEl && blankListEl.parentNode === dataListEl) {
        dataListEl.insertBefore(fragLiked, blankListEl);
      } else {
        dataListEl.appendChild(fragLiked);
      }
      window.__rrDongSortedByLikes = true;
    }
    if (likedCards.length === 0) {
      $("#blank_list").html("<br>좋아요 단지가 없어요<br><br>가장 먼저 마음에 드는 단지에<br><span style='color:#E43B46'>\"<i class='fa-regular fa-thumbs-up'></i> 좋아요\"</span> 를 해 주시는건 어떨까요?");
      $("#blank_list").css({ height: "10em" });
    } else {
      $("#blank_list").html("");
      $("#blank_list").css({ height: "3em" });
    }
  } else if (dataListEl && window.__rrDongSortedByLikes && cards.length > 0) {
    cards.sort(function (a, b) {
      return getOrigOrder(a, 0) - getOrigOrder(b, 0);
    });
    var fragRestore = document.createDocumentFragment();
    for (var r = 0; r < cards.length; r++) {
      fragRestore.appendChild(cards[r]);
    }
    if (blankListEl && blankListEl.parentNode === dataListEl) {
      dataListEl.insertBefore(fragRestore, blankListEl);
    } else {
      dataListEl.appendChild(fragRestore);
    }
    window.__rrDongSortedByLikes = false;
  }

  // 리얼리포트 배너는 어떤 필터 탭에서든 현재 표시 중인 카드의 3번째 뒤(3개 미만이면 맨 뒤)에 위치시킨다.
  var reportBannerEl = dataListEl ? dataListEl.querySelector(".report_banner") : null;
  if (dataListEl && reportBannerEl) {
    var visibleCards = [];
    var currentCards = dataListEl.querySelectorAll(".listBox2");
    for (var v = 0; v < currentCards.length; v++) {
      if (currentCards[v].style.display !== "none") {
        visibleCards.push(currentCards[v]);
      }
    }
    if (visibleCards.length >= 3) {
      visibleCards[2].insertAdjacentElement("afterend", reportBannerEl);
    } else if (blankListEl && blankListEl.parentNode === dataListEl) {
      dataListEl.insertBefore(reportBannerEl, blankListEl);
    } else {
      dataListEl.appendChild(reportBannerEl);
    }
  }

  if (dataListEl) {
    dataListEl.style.transition = "none";
    dataListEl.style.opacity = "0.55";
    void dataListEl.offsetWidth;
    dataListEl.style.transition = "opacity 0.16s ease-out";
    dataListEl.style.opacity = "1";
  }

  var wrapperEl = document.getElementById("dataList_wrapper");
  if (wrapperEl) wrapperEl.scrollTop = 0;
  $("html").scrollTop(0);
}

/**
 * @function openRadarMap
 * @description 선택 단지의 주변 입지 환경 레이더 맵을 열기 위해 파이어베이스(Firebase Realtime Database)에서 좌표 기반 주위 인프라 스냅샷 데이터를 조회하고 세션 스토리지에 적재한 뒤, 모바일 환경에서는 임베디드 iframe으로, 데스크톱 환경에서는 새 탭 창으로 레이더 맵(radarMap.html)을 기동시킵니다.
 * @param {string} searchCode - 단지 고유 검색 코드
 */
var _rrComplexInfoCache = Object.create(null);

function rrFetchComplexInfo(regionCode, searchCode, timeoutMs) {
  var reg = String(regionCode || "").trim();
  var code = String(searchCode || "").trim();
  var cacheKey = reg + "::" + code;
  if (_rrComplexInfoCache[cacheKey]) {
    return Promise.resolve(_rrComplexInfoCache[cacheKey]);
  }
  if (!reg || !code || typeof firebase === "undefined" || !firebase.database) {
    return Promise.reject(new Error("Firebase database unavailable"));
  }
  var reqPromise = firebase
    .database()
    .ref()
    .child("complex_info")
    .child(reg)
    .child(code)
    .get();
  var wrapped = typeof rrWithTimeout === "function"
    ? rrWithTimeout(reqPromise, "complex_info", timeoutMs || 5000)
    : reqPromise;
  return wrapped.then(function (snapshot) {
    if (snapshot && snapshot.exists() && snapshot.val() != null) {
      var val = snapshot.val();
      _rrComplexInfoCache[cacheKey] = val;
      return val;
    }
    return null;
  });
}

function openRadarMap(searchCode) {
  var regionCode = $("#gungu option:selected").val();
  var radarUrl = isEn ? "../radarMap.html" : "./radarMap.html";
  var preOpenedWindow = null;

  if (isMobile) {
    // 2026-11-06, 2026-11-07: 모바일에서는 모달을 바로 띄우지 않고 로딩 오버레이를 먼저 띄웁니다 (잔상 방지).
    $("#pageLoadingBack").remove();
    const loadingText = typeof tSafe === "function" ? tSafe("ui.loading_radar_env", "주변 환경 정보를 불러오고 있어요!") : "주변 환경 정보를 불러오고 있어요!";
    $("body").append(
      "<div id='pageLoadingBack' style='position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0, 0, 0, 0.7); z-index: 200010; display: grid; justify-items: center; align-content: center;'><div class='spinner-grow text-pageLoading' role='status'></div><div style='font-size: 0.85em; color: white; text-align: center;'><br>" + loadingText + "</div></div>"
    );
  } else {
    // PC 팝업 차단 방지: 사용자 클릭 제스처 안에서 새 탭 핸들을 먼저 확보
    preOpenedWindow = window.open("", "_blank");
  }

  rrFetchComplexInfo(regionCode, searchCode, 5000)
    .then(function (fetchedInfo) {
      if (fetchedInfo == null) {
        if (isMobile) $("#pageLoadingBack").remove();
        if (preOpenedWindow && !preOpenedWindow.closed) preOpenedWindow.close();
        alert("단지 정보를 찾을 수 없습니다.");
        return;
      }
      complex_info = fetchedInfo;
      const dataToSend = {
        aptDataFull: complex_info,
        loginStatus: login_status,
        regionCode: regionCode,
      };
      var serializedRadar = JSON.stringify(dataToSend);
      sessionStorage.setItem("radarMapData", serializedRadar);
      try {
        localStorage.setItem("radarMapDataLaunch", serializedRadar);
      } catch (e) {}

      if (isMobile) {
        openRadarModal();
        if (typeof renderRadarModalView === "function") {
          renderRadarModalView(complex_info);
        }
      } else {
        if (preOpenedWindow && !preOpenedWindow.closed) {
          try {
            preOpenedWindow.sessionStorage.setItem("radarMapData", serializedRadar);
          } catch (e) {}
          preOpenedWindow.location.href = radarUrl;
        } else {
          window.open(radarUrl, "_blank");
        }
      }
    })
    .catch(function (error) {
      console.warn("openRadarMap failed:", error && error.message);
      if (isMobile) {
        $("#pageLoadingBack").remove();
        closeRadarModal();
      }
      if (preOpenedWindow && !preOpenedWindow.closed) preOpenedWindow.close();
      alert(isEn ? "Failed to load surroundings. Please try again." : "주변 환경 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
    });
}
/**
 * @function showRadarIframe
 * @description 모바일 레이더 맵 iframe의 로딩이 완료된 시점에 화면에 완전히 드러나도록 가시성을 활성화(visible)합니다.
 */
function showRadarIframe() {
  const iframe = document.getElementById("radar-iframe");
  if (iframe) iframe.style.visibility = "visible";
}

/**
 * @function closeRadar
 * @description 화면을 덮고 있는 레이더 맵 모달 또는 iframe 컨테이너를 숨겨 시스템 자원을 반환합니다.
 */
function closeRadar() {
  closeRadarModal();
  const container = document.getElementById("radar-container");
  if (container) {
    const iframe = document.getElementById("radar-iframe");
    if (iframe) iframe.src = "";
    container.style.display = "none";
  }
}

// 2026-11-06, 2026-11-07: 풀스크린 레이더 맵 모달 상태 관리 플래그
var isRadarModalOpen = false;
var isRadarModalClosing = false;

/**
 * @function openRadarModal
 * @description 모바일 환경에서 iframe 대신 빈 풀스크린 모달을 표시합니다 (2026-11-06 신규, 2026-11-07: 350ms fadeIn 적용).
 */
function openRadarModal() {
  if (isRadarModalOpen) return;
  isRadarModalClosing = false;
  isRadarModalOpen = true;
  $("#radarModal").stop(true, false).fadeIn(350);
  $("body").css("overflow", "hidden");
  history.pushState({ radarModalOpen: true }, "", "");
}

/**
 * @function closeRadarModal
 * @description 풀스크린 모달을 페이드아웃하며 닫습니다. 하위의 다른 모달(baseModal 등)은 유지합니다 (2026-11-06 신규, 2026-11-07: 350ms fadeOut 및 중복 방지 가드 적용).
 */
function closeRadarModal(fromPopState) {
  $("#pageLoadingBack").remove();

  // 이미 페이드아웃 진행 중인 경우 중복 인터럽트 방지
  if (isRadarModalClosing) {
    return;
  }

  var $modal = $("#radarModal");
  if (!isRadarModalOpen && !$modal.is(":visible") && $modal.css("display") !== "block") {
    return;
  }

  var wasOpen = isRadarModalOpen;
  isRadarModalOpen = false;
  isRadarModalClosing = true; // 350ms fadeOut 애니메이션이 완료될 때까지 재진입 및 .stop() 인터럽트 완벽 차단

  $modal.stop(true, false).fadeOut(350, function () {
    $(this).hide().css({ opacity: 1 });
    isRadarModalClosing = false;
    $("#radarDataList_wrapper").hide();
    if ($(".modal.show").length === 0) {
      $("body").removeClass("modal-open");
      $("body").css("overflow", "");
    } else {
      // baseModal 등 하위 모달이 남아있다면 body 스크롤 방지 및 modal-open 유지
      $("body").addClass("modal-open");
      $("body").css("overflow", "hidden");
      if ($(".modal-backdrop").length === 0) {
        $("body").append('<div class="modal-backdrop fade show"></div>');
      }
    }
    if (typeof radarMapInstance !== 'undefined' && radarMapInstance && typeof radarMapInstance.destroy === 'function') {
      radarMapInstance.destroy();
      radarMapInstance = null;
    }
    $("#radarDataMap").empty();
    $("#radarAptInfoWrap").empty();
    $("#radarDataList").empty();
  });

  if (!fromPopState) {
    if (wasOpen && history.state && history.state.radarModalOpen) {
      history.back();
    }
  }
}

window.addEventListener("popstate", function (e) {
  if (isRadarModalOpen || ($("#radarModal").length && $("#radarModal").is(":visible"))) {
    closeRadarModal(true);
  }
  if (
    isComplex3dModalOpen &&
    complex3dModalHistoryToken &&
    (!e.state || e.state.complex3dModalToken !== complex3dModalHistoryToken)
  ) {
    closeComplex3dModal(true);
  }
  if (
    isRealPlannerModalOpen &&
    realplannerModalHistoryToken &&
    (Date.now() - realplannerOpenedAt > 650) &&
    (!e.state || e.state.realplannerModalToken !== realplannerModalHistoryToken)
  ) {
    closeRealPlannerModal(true);
  }
  if (
    isFloorplan3dModalOpen &&
    floorplan3dModalHistoryToken &&
    (Date.now() - floorplan3dOpenedAt > 600) &&
    (!e.state || e.state.floorplan3dModalToken !== floorplan3dModalHistoryToken)
  ) {
    closeFloorplan3dModal(true);
  }
});

/**
 * ==========================================================================
 * RealRankers 3D 단지 탐색 및 실시간 일조 분석 연동 모듈 (i18n 호환)
 * ==========================================================================
 */
var isComplex3dModalOpen = false;
var complex3dModalViewInstance = null;
var complex3dModalHistoryToken = null;
var complex3dModalHistorySequence = 0;

var complex3dAvailabilityCache = Object.create(null);

function updateComplex3dAvailability(code, state) {
  var button = document.getElementById('btn_complex_3d_map');
  var message = document.getElementById('complex3d_availability_message');
  var flyWrap = document.getElementById('fly_map_wrap');
  var flyBadge = document.getElementById('fly_map_status_badge');

  if (flyWrap && flyWrap.dataset.code === String(code)) {
    flyWrap.dataset.availability = state;
    flyWrap.style.opacity = state === 'available' ? '1' : '0.68';
    flyWrap.style.cursor = state === 'available' ? 'pointer' : 'not-allowed';
    if (flyBadge) {
      if (state === 'available') {
        flyBadge.style.color = '#7dd3fc';
        flyBadge.textContent = isEn ? 'Tap to launch 3D Fly Map →' : '터치하여 리얼Fly맵 실행 →';
      } else if (state === 'checking') {
        flyBadge.style.color = '#e2e8f0';
        flyBadge.textContent = isEn ? 'Checking 3D model availability…' : '3D 데이터 확인 중입니다…';
      } else if (state === 'missing') {
        flyBadge.style.color = '#fca5a5';
        flyBadge.textContent = isEn ? '3D Fly Map data is not available for this complex.' : '단지의 리얼FLY맵 데이터가 없습니다.';
      } else {
        flyBadge.style.color = '#cbd5e1';
        flyBadge.textContent = isEn ? 'Could not verify data. Check connection.' : '데이터 확인 실패, 네트워크를 확인해 주세요.';
      }
    }
  }

  var dualFlyWrap = document.getElementById('dual_fly_map_wrap');
  var dualFlyText = document.getElementById('dual_fly_status_text');
  if (dualFlyWrap && dualFlyWrap.dataset.code === String(code)) {
    dualFlyWrap.dataset.availability = state;
    dualFlyWrap.style.cursor = state === 'available' ? 'pointer' : 'default';
    if (state === 'available') {
      dualFlyWrap.style.opacity = '1';
      dualFlyWrap.style.background = 'linear-gradient(180deg, #faf6ef 0%, #e5ddd0 100%)';
    } else if (state === 'checking') {
      dualFlyWrap.style.opacity = '0.88';
      dualFlyWrap.style.background = 'linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%)';
    } else {
      dualFlyWrap.style.opacity = '1';
      dualFlyWrap.style.background = 'linear-gradient(180deg, #f8fafc 0%, #e9eef5 100%)';
    }
    if (dualFlyText) {
      if (state === 'available') {
        dualFlyText.style.display = 'none';
      } else {
        dualFlyText.style.display = 'flex';
        dualFlyText.style.color = '#64748b';
        if (state === 'checking') {
          dualFlyText.innerHTML = "<div style='display:flex;flex-direction:column;align-items:center;gap:5px;color:#64748b;'><i class='fa-solid fa-cube' style='font-size:18px;color:#94a3b8;'></i><span>" + (isEn ? 'Preparing view…' : '단지 뷰 불러오는 중…') + "</span></div>";
        } else if (state === 'missing') {
          dualFlyText.innerHTML = "<div style='display:flex;flex-direction:column;align-items:center;gap:6px;color:#64748b;'><i class='fa-regular fa-building' style='font-size:20px;color:#94a3b8;'></i><span>" + (isEn ? 'Preparing data' : '데이터 준비 중') + "</span></div>";
        } else {
          dualFlyText.innerHTML = "<div style='display:flex;flex-direction:column;align-items:center;gap:5px;color:#64748b;'><i class='fa-solid fa-circle-exclamation' style='font-size:17px;color:#94a3b8;'></i><span>" + (isEn ? 'Check connection' : '네트워크 확인 필요') + "</span></div>";
        }
      }
    }
  }

  if (!button || button.dataset.code !== String(code)) return;

  button.dataset.availability = state;
  button.disabled = state !== 'available';
  button.style.opacity = state === 'available' ? '1' : '0.55';
  button.style.cursor = state === 'available' ? 'pointer' : 'not-allowed';
  if (!message) return;

  if (state === 'available') {
    message.textContent = '';
    message.style.display = 'none';
  } else {
    message.style.display = '';
    message.style.color = state === 'missing' ? '#b4232d' : '#64748b';
    message.textContent = state === 'checking'
      ? (isEn ? 'Checking 3D model availability…' : '3D 데이터 확인 중입니다…')
      : state === 'missing'
        ? (isEn ? 'Real Fly Map data is not available for this complex.' : '단지의 리얼FLY맵 데이터가 없습니다.')
        : (isEn ? 'Could not verify data. Check your connection and reload.' : '데이터 확인에 실패했습니다. 네트워크 확인 후 다시 불러와 주세요.');
  }
}

function applyComplex3dThumbnail(code, dataUrl, dualDataUrl) {
  var flyWrap = document.getElementById('fly_map_wrap');
  if (flyWrap && flyWrap.dataset.code === String(code) && dataUrl) {
    var previewImg = document.getElementById('fly_map_preview_img');
    var fallbackSvg = document.getElementById('fly_map_fallback_svg');
    var overlayBox = document.getElementById('fly_map_overlay_box');
    var launchPill = document.getElementById('fly_map_launch_pill');

    if (previewImg) {
      previewImg.src = dataUrl;
      previewImg.style.display = 'block';
    }
    if (fallbackSvg) fallbackSvg.style.display = 'none';
    if (overlayBox) overlayBox.style.display = 'none';
    if (launchPill) launchPill.style.display = 'inline-flex';
  }

  var dualFlyWrap = document.getElementById('dual_fly_map_wrap');
  var dualSrc = dualDataUrl || dataUrl;
  if (dualFlyWrap && dualFlyWrap.dataset.code === String(code) && dualSrc) {
    var dualImg = document.getElementById('dual_fly_preview_img');
    var dualText = document.getElementById('dual_fly_status_text');
    if (dualImg) {
      dualImg.src = dualSrc;
      dualImg.style.display = 'block';
    }
    if (dualText) dualText.style.display = 'none';
  }
}

function renderComplex3dThumbnail(code, data3d, opts) {
  try {
    if (!data3d || !Array.isArray(data3d.buildings) || data3d.buildings.length === 0) return null;

    var opt = opts || {};
    var W = opt.width || 760;
    var H = opt.height || 400;
    var zoomScale = opt.zoomScale || 1.0;
    var centerOffsetXRatio = opt.centerOffsetXRatio || 0.5;
    var centerOffsetYRatio = opt.centerOffsetYRatio || 0.52;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    var centerRaw = data3d.center || {};
    var cLat = Number(Array.isArray(centerRaw) ? (centerRaw[0] > 100 ? centerRaw[1] : centerRaw[0]) : (centerRaw.lat || 37.5));
    var cLng = Number(Array.isArray(centerRaw) ? (centerRaw[0] > 100 ? centerRaw[0] : centerRaw[1]) : (centerRaw.lng || 127.0));
    if (!isFinite(cLat) || !isFinite(cLng)) { cLat = 37.5; cLng = 127.0; }

    var latMeters = 111000;
    var lngMeters = 111320 * Math.cos(cLat * Math.PI / 180);
    // 오쏘고널 45도 우측 상단 쿼터뷰
    var theta = -45 * Math.PI / 180;
    var cosT = Math.cos(theta);
    var sinT = Math.sin(theta);
    var tiltY = 0.58;
    var elevScale = 0.78;

    function toRot(lng, lat) {
      var mx = (lng - cLng) * lngMeters;
      var my = (lat - cLat) * latMeters;
      return {
        rx: mx * cosT - my * sinT,
        ry: mx * sinT + my * cosT
      };
    }

    // 1. Primary buildings 파싱
    var primaryList = [];
    for (var i = 0; i < data3d.buildings.length; i++) {
      var b = data3d.buildings[i];
      if (!b || !Array.isArray(b.rings) || !b.rings[0] || b.rings[0].length < 3) continue;
      var ring = b.rings[0];
      var h = Number(b.heightM);
      if (!isFinite(h) || h <= 0) {
        h = (Number(b.floors) > 0 ? Number(b.floors) * 3.0 : 18);
      }
      var pts = [];
      var sumRx = 0, sumRy = 0;
      for (var j = 0; j < ring.length; j++) {
        var pt = toRot(Number(ring[j][0]), Number(ring[j][1]));
        pts.push(pt);
        sumRx += pt.rx;
        sumRy += pt.ry;
      }
      primaryList.push({
        b: b,
        h: h,
        pts: pts,
        cRx: sumRx / pts.length,
        cRy: sumRy / pts.length
      });
    }

    if (primaryList.length === 0) return null;

    var midRx = 0, midRy = 0;
    for (var cIdx = 0; cIdx < primaryList.length; cIdx++) {
      midRx += primaryList[cIdx].cRx;
      midRy += primaryList[cIdx].cRy;
    }
    midRx /= primaryList.length;
    midRy /= primaryList.length;

    // 순수 오쏘고널(직교) 투영
    function rawOrtho(rx, ry, z) {
      return {
        x: rx - midRx,
        y: -((ry - midRy) * tiltY + z * elevScale)
      };
    }

    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var k = 0; k < primaryList.length; k++) {
      var pb = primaryList[k];
      for (var m = 0; m < pb.pts.length; m++) {
        var p0 = rawOrtho(pb.pts[m].rx, pb.pts[m].ry, 0);
        var p1 = rawOrtho(pb.pts[m].rx, pb.pts[m].ry, pb.h);
        if (p0.x < minX) minX = p0.x;
        if (p0.x > maxX) maxX = p0.x;
        if (p0.y < minY) minY = p0.y;
        if (p0.y > maxY) maxY = p0.y;
        if (p1.y < minY) minY = p1.y;
        if (p1.y > maxY) maxY = p1.y;
      }
    }

    var spanX = Math.max(40, maxX - minX);
    var spanY = Math.max(40, maxY - minY);
    var scale = Math.min((W - 64) / spanX, (H - 52) / spanY) * zoomScale;
    var midRawX = (minX + maxX) * 0.5;
    var midRawY = (minY + maxY) * 0.5;
    var offsetX = W * centerOffsetXRatio - midRawX * scale;
    var offsetY = H * centerOffsetYRatio - midRawY * scale;

    function project(rx, ry, z) {
      var rp = rawOrtho(rx, ry, z);
      return {
        x: offsetX + rp.x * scale,
        y: offsetY + rp.y * scale
      };
    }

    // 2. 따스한 파스텔 연녹색 바닥 배경 (건물 웜톤과 대비)
    var bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#eef5eb');
    bgGrad.addColorStop(0.45, '#e2eedd');
    bgGrad.addColorStop(1, '#d6e6d0');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 은은한 웜 햇살 글로우
    var warmSun = ctx.createRadialGradient(W * 0.82, H * 0.14, 10, W * 0.82, H * 0.14, W * 0.55);
    warmSun.addColorStop(0, 'rgba(255, 232, 175, 0.32)');
    warmSun.addColorStop(1, 'rgba(255, 232, 175, 0)');
    ctx.fillStyle = warmSun;
    ctx.fillRect(0, 0, W, H);

    // 은은한 도로/블록 느낌의 연녹색 그리드 라인
    ctx.save();
    ctx.strokeStyle = 'rgba(116, 148, 108, 0.14)';
    ctx.lineWidth = 1;
    var gridStep = 52;
    for (var gx = midRx - 600; gx <= midRx + 600; gx += gridStep) {
      var ga = project(gx, midRy - 600, 0);
      var gb = project(gx, midRy + 600, 0);
      ctx.beginPath();
      ctx.moveTo(ga.x, ga.y);
      ctx.lineTo(gb.x, gb.y);
      ctx.stroke();
    }
    for (var gy = midRy - 600; gy <= midRy + 600; gy += gridStep) {
      var gc = project(midRx - 600, gy, 0);
      var gd = project(midRx + 600, gy, 0);
      ctx.beginPath();
      ctx.moveTo(gc.x, gc.y);
      ctx.lineTo(gd.x, gd.y);
      ctx.stroke();
    }
    ctx.restore();

    // 3. 주변 건물 (반경 280m 이내, 은은한 원경 매스)
    if (Array.isArray(data3d.neighbors) && data3d.neighbors.length > 0) {
      var nbList = [];
      for (var ni = 0; ni < data3d.neighbors.length; ni++) {
        var nb = data3d.neighbors[ni];
        if (!nb || !Array.isArray(nb.rings) || !nb.rings[0] || nb.rings[0].length < 3) continue;
        var nRing = nb.rings[0];
        var nPts = [];
        var nSumRx = 0, nSumRy = 0;
        for (var nj = 0; nj < nRing.length; nj++) {
          var npt = toRot(Number(nRing[nj][0]), Number(nRing[nj][1]));
          nPts.push(npt);
          nSumRx += npt.rx;
          nSumRy += npt.ry;
        }
        var nCRx = nSumRx / nPts.length;
        var nCRy = nSumRy / nPts.length;
        var dRx = nCRx - midRx;
        var dRy = nCRy - midRy;
        if (dRx * dRx + dRy * dRy > 320 * 320) continue;
        var nh = Number(nb.heightM) || (Number(nb.floors) > 0 ? Number(nb.floors) * 3.0 : 15);
        nbList.push({ h: nh, pts: nPts, cRy: nCRy });
      }
      nbList.sort(function (a, b) { return b.cRy - a.cRy; });

      ctx.save();
      ctx.globalAlpha = 0.48;
      for (var nk = 0; nk < nbList.length; nk++) {
        var nItem = nbList[nk];
        drawExtrudedBuilding(ctx, nItem.pts, nItem.h, project, scale, false, true, 0);
      }
      ctx.restore();
    }

    // 4. 주 단지 선명한 대각선 웜 섀도우
    ctx.save();
    ctx.fillStyle = 'rgba(68, 52, 38, 0.22)';
    for (var si = 0; si < primaryList.length; si++) {
      var sb = primaryList[si];
      var shDx = -0.34 * sb.h;
      var shDy = 0.42 * sb.h;
      ctx.beginPath();
      for (var sj = 0; sj < sb.pts.length; sj++) {
        var sp = project(sb.pts[sj].rx + shDx, sb.pts[sj].ry + shDy, 0);
        if (sj === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 5. 주 단지 모던 건축 매스 렌더링 (백투프론트)
    primaryList.sort(function (a, b) { return b.cRy - a.cRy; });
    for (var pi = 0; pi < primaryList.length; pi++) {
      var item = primaryList[pi];
      drawExtrudedBuilding(ctx, item.pts, item.h, project, scale, !!item.b.residential, false, Number(item.b.floors) || 0);
    }

    // 6. 상단 원경 소프트 연녹색 대기 안개
    var topHaze = ctx.createLinearGradient(0, 0, 0, H * 0.26);
    topHaze.addColorStop(0, 'rgba(238, 245, 235, 0.72)');
    topHaze.addColorStop(1, 'rgba(238, 245, 235, 0)');
    ctx.fillStyle = topHaze;
    ctx.fillRect(0, 0, W, H * 0.26);

    return canvas.toDataURL('image/png');
  } catch (e) {
    return null;
  }
}

function drawExtrudedBuilding(ctx, pts, h, project, scale, isResidential, isNeighbor, floors) {
  if (!pts || pts.length < 3) return;

  var signedArea = 0;
  for (var a = 0; a < pts.length - 1; a++) {
    signedArea += (pts[a].rx * pts[a + 1].ry - pts[a + 1].rx * pts[a].ry);
  }
  var ccw = signedArea >= 0;

  var quads = [];
  for (var i = 0; i < pts.length - 1; i++) {
    var p0 = pts[i];
    var p1 = pts[i + 1];
    var dx = p1.rx - p0.rx;
    var dy = p1.ry - p0.ry;
    var len = Math.hypot(dx, dy);
    if (len < 0.05) continue;
    var midRy = (p0.ry + p1.ry) * 0.5;
    var nx = ccw ? (dy / len) : (-dy / len);
    var ny = ccw ? (-dx / len) : (dx / len);
    // 우측 상단에서 비추는 광원 (그림자 좌상/후방 방향과 일치) -> 전면/우측면 밝고 좌측면 음영
    var dot = nx * 0.62 + ny * (-0.78);
    var shade = Math.max(0, Math.min(1, (dot + 1) * 0.5));
    quads.push({ p0: p0, p1: p1, midRy: midRy, shade: shade });
  }
  quads.sort(function (a, b) { return b.midRy - a.midRy; });

  function lerpColor(c1, c2, t) {
    var r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
    var g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
    var b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  for (var q = 0; q < quads.length; q++) {
    var qd = quads[q];
    var b0 = project(qd.p0.rx, qd.p0.ry, 0);
    var b1 = project(qd.p1.rx, qd.p1.ry, 0);
    var t1 = project(qd.p1.rx, qd.p1.ry, h);
    var t0 = project(qd.p0.rx, qd.p0.ry, h);

    if (isNeighbor) {
      ctx.fillStyle = lerpColor([184, 174, 162], [218, 210, 200], qd.shade);
    } else if (isResidential) {
      // 따뜻한 햇살 샌드스톤 · 웜아이보리 건축 매스
      ctx.fillStyle = lerpColor([146, 126, 110], [236, 222, 206], qd.shade);
    } else {
      ctx.fillStyle = lerpColor([152, 140, 128], [216, 206, 194], qd.shade);
    }

    ctx.beginPath();
    ctx.moveTo(b0.x, b0.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.lineTo(t0.x, t0.y);
    ctx.closePath();
    ctx.fill();

    // 아파트 층별 수평 라인 (픽셀 밀도에 맞춰 깔끔하게 표시)
    if (!isNeighbor && isResidential && floors >= 3) {
      var pxH = Math.hypot(t0.x - b0.x, t0.y - b0.y);
      var maxLines = Math.max(2, Math.floor(pxH / 4.2));
      var step = Math.max(1, Math.ceil(floors / maxLines));
      ctx.strokeStyle = qd.shade > 0.5 ? 'rgba(110, 88, 68, 0.24)' : 'rgba(68, 52, 38, 0.26)';
      ctx.lineWidth = 0.85;
      for (var f = step; f < floors; f += step) {
        var fz = (f / floors) * h;
        var fl0 = project(qd.p0.rx, qd.p0.ry, fz);
        var fl1 = project(qd.p1.rx, qd.p1.ry, fz);
        ctx.beginPath();
        ctx.moveTo(fl0.x, fl0.y);
        ctx.lineTo(fl1.x, fl1.y);
        ctx.stroke();
      }
    }

    if (!isNeighbor) {
      ctx.strokeStyle = 'rgba(82, 66, 52, 0.30)';
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
  }

  // 지붕면
  ctx.beginPath();
  for (var r = 0; r < pts.length; r++) {
    var rp = project(pts[r].rx, pts[r].ry, h);
    if (r === 0) ctx.moveTo(rp.x, rp.y);
    else ctx.lineTo(rp.x, rp.y);
  }
  ctx.closePath();
  ctx.fillStyle = isNeighbor ? '#e8e1d6' : (isResidential ? '#fbf7f0' : '#efe8de');
  ctx.fill();
  if (!isNeighbor) {
    ctx.strokeStyle = 'rgba(82, 66, 52, 0.38)';
    ctx.lineWidth = 1.0;
    ctx.stroke();
  }
}

function checkComplex3dAvailability(searchCode) {
  var code = String(searchCode || '');
  if (!code) return;

  var cached = complex3dAvailabilityCache[code];
  if (cached && Date.now() - cached.checkedAt < 5 * 60 * 1000) {
    updateComplex3dAvailability(code, cached.state);
    if (cached.state === 'available' && (cached.dataUrl || cached.dualDataUrl)) {
      applyComplex3dThumbnail(code, cached.dataUrl, cached.dualDataUrl);
    }
    return;
  }

  updateComplex3dAvailability(code, 'checking');
  var encodedCode = encodeURIComponent(code);
  var localUrl = './complex3d/data/3d/' + encodedCode + '.json';
  var remoteUrl = 'https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev/data/3d/' + encodedCode + '.json?v=20261116';
  var isLocalHost = location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.protocol === 'file:';
  var urls = isLocalHost ? [localUrl, remoteUrl] : [remoteUrl, localUrl];
  var hadIndeterminateResponse = false;

  function probe(index) {
    if (index >= urls.length) {
      var state = hadIndeterminateResponse ? 'unverified' : 'missing';
      complex3dAvailabilityCache[code] = { state: state, checkedAt: Date.now() };
      updateComplex3dAvailability(code, state);
      return;
    }

    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timeout = controller ? setTimeout(function () { controller.abort(); }, 8000) : null;
    var options = { method: 'GET', cache: 'default' };
    if (controller) options.signal = controller.signal;

    fetch(urls[index], options).then(function (response) {
      if (response.ok) {
        return response.json().then(function (data3d) {
          var dataUrl = renderComplex3dThumbnail(code, data3d);
          var dualDataUrl = renderComplex3dThumbnail(code, data3d, {
            width: 400,
            height: 360,
            zoomScale: 0.72,
            centerOffsetXRatio: 0.58,
            centerOffsetYRatio: 0.47
          });
          complex3dAvailabilityCache[code] = {
            state: 'available',
            dataUrl: dataUrl,
            dualDataUrl: dualDataUrl,
            checkedAt: Date.now()
          };
          updateComplex3dAvailability(code, 'available');
          if (dataUrl || dualDataUrl) applyComplex3dThumbnail(code, dataUrl, dualDataUrl);
        }).catch(function () {
          complex3dAvailabilityCache[code] = { state: 'available', dataUrl: null, dualDataUrl: null, checkedAt: Date.now() };
          updateComplex3dAvailability(code, 'available');
        });
      }
      if (response.status !== 404) hadIndeterminateResponse = true;
      probe(index + 1);
    }).catch(function () {
      hadIndeterminateResponse = true;
      probe(index + 1);
    }).finally(function () {
      if (timeout) clearTimeout(timeout);
    });
  }

  probe(0);
}

function openComplex3dMap(searchCode) {
  var availabilityButton = document.getElementById('btn_complex_3d_map') || document.getElementById('dual_fly_map_wrap');
  if (availabilityButton && availabilityButton.dataset.code === String(searchCode) &&
    availabilityButton.dataset.availability !== 'available') return;

  var gunguCode = $("#gungu option:selected").val();
  var preOpenedWindow = !isMobile ? window.open("", "_blank") : null;

  // 현재 로드된 aptData 목록에서 단지 정보 탐색
  var aptItem = null;
  if (typeof aptData !== 'undefined' && aptData && aptData.data) {
    aptItem = aptData.data.find(function (d) {
      return String(d['검색코드'] || d.searchCode) === String(searchCode);
    });
  }

  function proceedWith3d(aptDataFull) {
    var dataToSend = {
      searchCode: searchCode,
      aptData: aptDataFull,
      regionCode: gunguCode
    };
    var serialized3d = JSON.stringify(dataToSend);
    sessionStorage.setItem("complex3dData", serialized3d);
    try {
      localStorage.setItem("complex3dDataLaunch", serialized3d);
    } catch (e) {}

    if (isMobile) {
      openComplex3dModal(searchCode, aptDataFull);
    } else if (preOpenedWindow && !preOpenedWindow.closed) {
      try {
        preOpenedWindow.sessionStorage.setItem("complex3dData", serialized3d);
      } catch (e) {}
      preOpenedWindow.location.href = "./complex3d/index.html";
    } else {
      window.open("./complex3d/index.html", "_blank");
    }
  }

  // 주변 입지 3D 마커용 complex_info 조회 (2.5초 타임아웃 -> 지연/장애 시 로컬 aptItem으로 즉시 폴백)
  rrFetchComplexInfo(gunguCode, searchCode, 2500)
    .then(function (complexInfo) {
      var merged = Object.assign({}, aptItem || {}, complexInfo || {});
      proceedWith3d(merged);
    })
    .catch(function () {
      proceedWith3d(aptItem || { "아파트명": "", "검색코드": searchCode });
    });
}

// 2026-11-10: 3D 모달 iframe 내부로부터 닫기 메시지 수신 처리
window.addEventListener("message", function (event) {
  var iframe = document.getElementById("complex3d_iframe");
  if (
    iframe &&
    event.source === iframe.contentWindow &&
    event.data &&
    event.data.type === "closeComplex3dModal"
  ) {
    closeComplex3dModal();
  }
});

function openComplex3dModal(searchCode, aptDataFull) {
  if (isComplex3dModalOpen) return;
  isComplex3dModalOpen = true;

  var aptName = aptDataFull ? (aptDataFull["아파트명"] || "") : "";
  if (aptName) {
    $("#complex3d_modal_loader_title").text(aptName + " 3D 준비 중");
  } else {
    $("#complex3d_modal_loader_title").text("3D 단지 모형 준비 중");
  }

  var iframeUrl = "./complex3d/index.html?embedded=1";

  var $modal = $("#complex3dModal");
  var oldIframe = document.getElementById("complex3d_iframe");
  if (oldIframe) oldIframe.remove();

  var iframe = document.createElement("iframe");
  iframe.id = "complex3d_iframe";
  iframe.src = iframeUrl;
  iframe.allow = "fullscreen";
  iframe.style.cssText = "position: relative; z-index: 2; width: 100%; height: 100%; border: none; background: transparent; display: block;";
  document.getElementById("complex3d_modal_loader").style.display = "flex";
  $modal.append(iframe);
  $modal.stop(true, false).fadeIn(250);

  complex3dModalHistorySequence += 1;
  complex3dModalHistoryToken = Date.now().toString(36) + "-" + complex3dModalHistorySequence;
  var currentHistoryState = history.state && typeof history.state === "object" ? history.state : {};
  history.pushState(
    Object.assign({}, currentHistoryState, {
      complex3dModalOpen: true,
      complex3dModalToken: complex3dModalHistoryToken
    }),
    "",
    ""
  );
}

function closeComplex3dModal(fromPopState) {
  if (!isComplex3dModalOpen) return;
  var closingHistoryToken = complex3dModalHistoryToken;
  isComplex3dModalOpen = false;
  complex3dModalHistoryToken = null;

  var $modal = $("#complex3dModal");
  var iframe = document.getElementById("complex3d_iframe");
  if (iframe) iframe.remove();

  $modal.stop(true, false).fadeOut(200);

  if (
    !fromPopState &&
    closingHistoryToken &&
    history.state &&
    history.state.complex3dModalToken === closingHistoryToken
  ) {
    history.back();
  }
}

/**
 * ==========================================================================
 * 리얼플래너(RealPlanner) 현장답사 코스 연동 모듈 (웹 새창 / 모바일 iframe 모달)
 * ==========================================================================
 */
var isRealPlannerModalOpen = false;
var realplannerModalHistoryToken = null;
var realplannerModalHistorySequence = 0;
var realplannerOpenedAt = 0;

// 2026-11-22: 단지 상세 모달에서 현재 단지부터 답사 코스 만들기 진입 + 비로그인 시 로그인 모달 표시
// 2026-11-26: 모바일에서 baseModal 닫힘 시 발생하는 hidden.bs.modal / history.back()과 충돌하지 않도록 닫힌 뒤 리얼플래너 모달 오픈
function openRealPlannerFromComplex(complexData) {
  if (!complexData) {
    openRealPlanner();
    return;
  }
  var hadBaseOpen = false;
  try {
    var baseModalEl = document.getElementById("baseModal");
    if (baseModalEl && baseModalEl.classList.contains("show")) {
      hadBaseOpen = true;
    }
    if (baseModalEl && typeof bootstrap !== "undefined" && bootstrap.Modal) {
      var bmInstance = bootstrap.Modal.getInstance(baseModalEl);
      if (bmInstance) bmInstance.hide();
    } else if (typeof $ !== "undefined") {
      $("#baseModal").modal("hide");
    }
  } catch (e) {}

  var latNum = Number(complexData["Y"] || complexData.lat);
  var lngNum = Number(complexData["X"] || complexData.lng);
  var startComplex = {
    code: String(complexData["검색코드"] || complexData["단지코드"] || complexData.code || ""),
    name: String(complexData["아파트명"] || complexData.name || ""),
    lat: isFinite(latNum) ? latNum : null,
    lng: isFinite(lngNum) ? lngNum : null,
    gungu: typeof selectedSubRegion !== "undefined" ? selectedSubRegion : ""
  };
  openRealPlanner(startComplex, hadBaseOpen);
}

function openRealPlanner(startComplex, hadModalOpen) {
  if (typeof login_status === "undefined" || !login_status) {
    try {
      if (typeof showLogin === "function") showLogin();
      var loginEl = document.getElementById("loginModal");
      if (loginEl && typeof bootstrap !== "undefined" && bootstrap.Modal) {
        bootstrap.Modal.getOrCreateInstance(loginEl).show();
      } else if (typeof $ !== "undefined") {
        $("#loginModal").modal("show");
      }
    } catch (e) {
      if (typeof $ !== "undefined") $("#loginModal").modal("show");
    }
    return;
  }

  var hadNoticeOpen = false;
  try {
    var noticeEl = document.getElementById("noticeModal");
    if (noticeEl && noticeEl.classList.contains("show")) {
      hadNoticeOpen = true;
    }
    if (noticeEl && typeof bootstrap !== "undefined" && bootstrap.Modal) {
      var noticeInstance = bootstrap.Modal.getInstance(noticeEl);
      if (noticeInstance) noticeInstance.hide();
    } else if (typeof $ !== "undefined") {
      $("#noticeModal").modal("hide");
    }
  } catch (e) {}

  var centerLat = null;
  var centerLng = null;
  var zoomVal = 16;

  if (startComplex && isFinite(startComplex.lat) && isFinite(startComplex.lng) && startComplex.lat !== 0 && startComplex.lng !== 0) {
    centerLat = startComplex.lat;
    centerLng = startComplex.lng;
    zoomVal = 16;
  } else {
    try {
      if (typeof defaultMap !== "undefined" && defaultMap && typeof defaultMap.getCenter === "function") {
        var c = defaultMap.getCenter();
        if (c) {
          centerLat = typeof c.lat === "function" ? c.lat() : c.y;
          centerLng = typeof c.lng === "function" ? c.lng() : c.x;
        }
        zoomVal = defaultMap.getZoom();
      }
    } catch (e) {}
  }

  if (!centerLat || !centerLng) {
    centerLat = parseFloat(localStorage.getItem("lastMapLat")) || 37.4979;
    centerLng = parseFloat(localStorage.getItem("lastMapLng")) || 127.0276;
    zoomVal = parseInt(localStorage.getItem("lastMapZoom"), 10) || 16;
  }

  var launchContext = {
    selectedMonth: typeof selectedMonth !== "undefined" ? selectedMonth : "202611",
    dbName: typeof DB_Date !== "undefined" ? DB_Date : "202611_02",
    selectedRegion: typeof selectedRegion !== "undefined" ? selectedRegion : "Seoul",
    selectedSubRegion: typeof selectedSubRegion !== "undefined" ? selectedSubRegion : "",
    lat: centerLat,
    lng: centerLng,
    zoom: zoomVal,
    loginStatus: typeof login_status !== "undefined" ? !!login_status : false,
    isMobile: typeof isMobile !== "undefined" ? !!isMobile : (window.innerWidth <= 768),
    startComplex: startComplex || null,
    launchedAt: Date.now()
  };

  try {
    sessionStorage.setItem("realplannerLaunchContext", JSON.stringify(launchContext));
    localStorage.setItem("realplannerLaunchContext", JSON.stringify(launchContext));
  } catch (e) {}

  var startCodeParam = (startComplex && startComplex.code) ? encodeURIComponent(startComplex.code) : "";
  if (typeof isMobile !== "undefined" && isMobile) {
    // baseModal / noticeModal 닫힘 애니메이션 및 popstate 처리가 완료된 뒤 모달 오픈
    setTimeout(function () {
      openRealPlannerModal(startCodeParam);
    }, (hadModalOpen || hadNoticeOpen) ? 360 : 0);
  } else {
    var targetUrl = "./realplanner/index.html" + (startCodeParam ? "?startCode=" + startCodeParam : "");
    window.open(targetUrl, "_blank");
  }
}

window.openRealPlannerWithCodes = function (codes, regionKey) {
  var list = Array.isArray(codes) ? codes.map(function (c) { return String(c || "").trim(); }).filter(Boolean).slice(0, 30) : [];
  if (list.length === 0) {
    openRealPlanner();
    return;
  }

  var isFbSignedIn = false;
  try {
    isFbSignedIn = !!(typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser && firebase.auth().currentUser.uid);
  } catch (e) {}
  var isLogged = (typeof login_status !== "undefined" && !!login_status) || isFbSignedIn;

  var centerLat = null;
  var centerLng = null;
  var zoomVal = 15;
  try {
    if (typeof defaultMap !== "undefined" && defaultMap && typeof defaultMap.getCenter === "function") {
      var c = defaultMap.getCenter();
      if (c) {
        centerLat = typeof c.lat === "function" ? c.lat() : c.y;
        centerLng = typeof c.lng === "function" ? c.lng() : c.x;
      }
      zoomVal = defaultMap.getZoom();
    }
  } catch (e) {}
  if (!centerLat || !centerLng) {
    centerLat = parseFloat(localStorage.getItem("lastMapLat")) || 37.4979;
    centerLng = parseFloat(localStorage.getItem("lastMapLng")) || 127.0276;
  }

  var launchContext = {
    selectedMonth: typeof selectedMonth !== "undefined" ? selectedMonth : "202611",
    dbName: typeof DB_Date !== "undefined" ? DB_Date : "202611_02",
    selectedRegion: typeof selectedRegion !== "undefined" ? selectedRegion : "Seoul",
    selectedSubRegion: regionKey || (typeof selectedSubRegion !== "undefined" ? selectedSubRegion : ""),
    lat: centerLat,
    lng: centerLng,
    zoom: zoomVal,
    loginStatus: isLogged,
    isMobile: typeof isMobile !== "undefined" ? !!isMobile : (window.innerWidth <= 768),
    startComplex: null,
    launchedAt: Date.now()
  };

  try {
    sessionStorage.setItem("realplannerLaunchContext", JSON.stringify(launchContext));
    localStorage.setItem("realplannerLaunchContext", JSON.stringify(launchContext));
  } catch (e) {}

  var extraQuery = "&share=1&c=" + encodeURIComponent(list.join(",")) + "&d=1&v=0&m=m";
  if ((typeof isMobile !== "undefined" && isMobile) || window.innerWidth <= 768) {
    openRealPlannerModal("", extraQuery);
  } else {
    window.open("./realplanner/index.html?share=1&c=" + encodeURIComponent(list.join(",")) + "&d=1&v=0&m=m", "_blank");
  }
};

window.addEventListener("message", function (event) {
  var iframe = document.getElementById("realplanner_iframe");
  if (!iframe || event.source !== iframe.contentWindow || !event.data) return;
  if (event.data.type === "closeRealPlannerModal") {
    closeRealPlannerModal();
  } else if (event.data.type === "realplannerReady") {
    var loader = document.getElementById("realplanner_modal_loader");
    if (loader) loader.style.display = "none";
  }
});

function openRealPlannerModal(startCodeParam, extraQuery) {
  if (isRealPlannerModalOpen) return;
  isRealPlannerModalOpen = true;
  realplannerOpenedAt = Date.now();

  var iframeUrl = "./realplanner/index.html?embedded=1" +
    (startCodeParam ? "&startCode=" + startCodeParam : "") +
    (extraQuery ? extraQuery : "");
  var $modal = $("#realplannerModal");
  var oldIframe = document.getElementById("realplanner_iframe");
  if (oldIframe) oldIframe.remove();

  var iframe = document.createElement("iframe");
  iframe.id = "realplanner_iframe";
  iframe.src = iframeUrl;
  iframe.allow = "geolocation; fullscreen";
  iframe.style.cssText = "position: relative; z-index: 2; width: 100%; height: 100%; border: none; background: #ffffff; display: block; -webkit-transform: translateZ(0); transform: translateZ(0); -webkit-backface-visibility: hidden; backface-visibility: hidden;";

  var loader = document.getElementById("realplanner_modal_loader");
  if (loader) loader.style.display = "flex";
  iframe.addEventListener("load", function () {
    setTimeout(function () {
      var ld = document.getElementById("realplanner_modal_loader");
      if (ld) ld.style.display = "none";
    }, 250);
  });

  $modal.append(iframe);
  $modal.stop(true, false).fadeIn(220);

  realplannerModalHistorySequence += 1;
  realplannerModalHistoryToken = Date.now().toString(36) + "-" + realplannerModalHistorySequence;
  var currentHistoryState = history.state && typeof history.state === "object" ? history.state : {};
  history.pushState(
    Object.assign({}, currentHistoryState, {
      realplannerModalOpen: true,
      realplannerModalToken: realplannerModalHistoryToken
    }),
    "",
    ""
  );
}

function closeRealPlannerModal(fromPopState) {
  if (!isRealPlannerModalOpen) return;
  var closingHistoryToken = realplannerModalHistoryToken;
  isRealPlannerModalOpen = false;
  realplannerModalHistoryToken = null;

  var $modal = $("#realplannerModal");
  var iframe = document.getElementById("realplanner_iframe");
  if (iframe) iframe.remove();

  $modal.stop(true, false).fadeOut(180);

  if (
    !fromPopState &&
    closingHistoryToken &&
    history.state &&
    history.state.realplannerModalToken === closingHistoryToken
  ) {
    history.back();
  }
}

/**
 * ==========================================================================
 * 3D 평면도(Floorplan 3D) 연동 모듈 (웹 새창 / 모바일 iframe 풀스크린 모달)
 * ==========================================================================
 */
var isFloorplan3dModalOpen = false;
var floorplan3dModalHistoryToken = null;
var floorplan3dModalHistorySequence = 0;
var floorplan3dOpenedAt = 0;
var FLOORPLAN_R2_INDEX_URL = "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev/data/floorplan_3d/index.json?v=6";
var floorplan3dIndexPromise = null;
var floorplan3dCatalogMap = null;

function loadFloorplan3dCatalog() {
  if (floorplan3dCatalogMap) return Promise.resolve(floorplan3dCatalogMap);
  if (floorplan3dIndexPromise) return floorplan3dIndexPromise;
  floorplan3dIndexPromise = fetch(FLOORPLAN_R2_INDEX_URL)
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (data) {
      var map = Object.create(null);
      var list = (data && Array.isArray(data.complexes)) ? data.complexes : [];
      for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i].code) map[String(list[i].code)] = list[i];
      }
      floorplan3dCatalogMap = map;
      return map;
    })
    .catch(function () {
      floorplan3dIndexPromise = null;
      return null;
    });
  return floorplan3dIndexPromise;
}

function matchFloorplanTypeForArea(types, areaText) {
  if (!Array.isArray(types) || !types.length) return "";
  var raw = String(areaText || "").trim();
  // 1) Exact type ID token inside areaText (e.g. "84A")
  for (var i = 0; i < types.length; i++) {
    var tid = String(types[i].id || "");
    if (tid && raw.toUpperCase().indexOf(tid.toUpperCase()) !== -1) return tid;
  }
  // 2) Match by pyeong (supply area in pyeong -> supply m2 ≈ py * 3.3058) or m2
  var pyMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:평|py)/i);
  var m2Match = raw.match(/(\d+(?:\.\d+)?)\s*(?:㎡|m2|m²)/i);
  var targetSupplyM2 = pyMatch ? parseFloat(pyMatch[1]) * 3.3058 : (m2Match ? parseFloat(m2Match[1]) : NaN);
  if (!isNaN(targetSupplyM2)) {
    var bestId = types[0].id || "";
    var bestDiff = Infinity;
    for (var j = 0; j < types.length; j++) {
      var t = types[j];
      var num = parseFloat(String(t.id || ""));
      if (isNaN(num)) continue;
      var diff = Math.abs(num - targetSupplyM2);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestId = t.id;
      }
    }
    return bestId;
  }
  return types[0].id || "";
}

function checkFloorplan3dAvailability(searchCode) {
  var code = String(searchCode || "").trim();
  if (!code) return;
  loadFloorplan3dCatalog().then(function (map) {
    if (!map || !map[code]) return;
    var cpx = map[code];
    var hdrBtn = document.getElementById("btn_floorplan_header");
    if (hdrBtn && String(hdrBtn.getAttribute("data-code")) === code) {
      hdrBtn.style.display = "inline-flex";
    }
    var fpCols = document.querySelectorAll("#popLiving .fp-col");
    if (!fpCols || !fpCols.length) return;
    for (var i = 0; i < fpCols.length; i++) {
      var cell = fpCols[i];
      cell.style.display = "table-cell";
      var btn = cell.querySelector(".btn-fp-row");
      if (btn) {
        var areaText = cell.getAttribute("data-area") || "";
        var matchedType = matchFloorplanTypeForArea(cpx.types, areaText);
        (function (c, tid) {
          btn.onclick = function (ev) {
            if (ev) ev.stopPropagation();
            openFloorplan3d(c, tid);
          };
        })(code, matchedType);
      }
    }
  });
}

function openFloorplan3d(code, typeId) {
  var hadNoticeOpen = false;
  try {
    var noticeEl = document.getElementById("noticeModal");
    if (noticeEl && $(noticeEl).hasClass("show")) {
      hadNoticeOpen = true;
    }
    if (noticeEl && typeof bootstrap !== "undefined" && bootstrap.Modal) {
      var noticeInstance = bootstrap.Modal.getInstance(noticeEl);
      if (noticeInstance) noticeInstance.hide();
    } else if (typeof $ !== "undefined") {
      $("#noticeModal").modal("hide");
    }
  } catch (e) {}

  var qs = [];
  if (code) qs.push("code=" + encodeURIComponent(code));
  if (typeId) qs.push("type=" + encodeURIComponent(typeId));

  var mobileFlag = (typeof isMobile !== "undefined" && isMobile) || (window.innerWidth <= 768);
  if (mobileFlag) {
    setTimeout(function () {
      openFloorplan3dModal(qs);
    }, hadNoticeOpen ? 320 : 0);
  } else {
    var url = "./floorplan3d/index.html" + (qs.length ? "?" + qs.join("&") : "");
    window.open(url, "_blank");
  }
}

function openFloorplan3dTest(code, typeId) {
  openFloorplan3d(code, typeId);
}

window.addEventListener("message", function (event) {
  var iframe = document.getElementById("floorplan3d_iframe");
  if (!iframe || event.source !== iframe.contentWindow || !event.data) return;
  if (event.data.type === "closeFloorplan3dModal") {
    closeFloorplan3dModal();
  } else if (event.data.type === "downloadFloorplanImage" && event.data.base64Data) {
    var fn = event.data.fileName || "리얼랭커스_평면도.png";
    if (window.Android && typeof window.Android.downloadImage === "function") {
      window.Android.downloadImage(event.data.base64Data, fn);
    } else {
      var link = document.createElement("a");
      link.download = fn;
      link.href = event.data.base64Data;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }
});

function openFloorplan3dModal(qsList) {
  if (isFloorplan3dModalOpen) return;
  isFloorplan3dModalOpen = true;
  floorplan3dOpenedAt = Date.now();

  var params = ["embedded=1"].concat(Array.isArray(qsList) ? qsList : []);
  var iframeUrl = "./floorplan3d/index.html?" + params.join("&");

  // 캐시된 index.html이나 다른 페이지에서 진입해도 #floorplan3dModal이 없으면 동적으로 즉시 생성!
  var modalEl = document.getElementById("floorplan3dModal");
  if (!modalEl) {
    modalEl = document.createElement("div");
    modalEl.id = "floorplan3dModal";
    modalEl.style.cssText = "display:none;position:fixed;top:0;left:0;width:100vw;height:100vh;background-color:#10141c;z-index:100002;overscroll-behavior:none;-webkit-overflow-scrolling:touch;";
    modalEl.innerHTML =
      '<div id="floorplan3d_modal_loader" style="position:absolute;top:0;left:0;width:100%;height:100%;background:radial-gradient(circle at center,#261a24 0%,#10141c 85%);display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:1;color:#fff;pointer-events:none;">' +
      '<div style="font-size:15px;font-weight:700;color:#f8fafc;margin-bottom:4px;">평면도 준비 중</div>' +
      '<div style="font-size:12px;color:#94a3b8;">입체 평면도를 불러오고 있습니다...</div></div>';
    document.body.appendChild(modalEl);
  }

  var $modal = $(modalEl);
  var oldIframe = document.getElementById("floorplan3d_iframe");
  if (oldIframe) oldIframe.remove();

  var iframe = document.createElement("iframe");
  iframe.id = "floorplan3d_iframe";
  iframe.src = iframeUrl;
  iframe.allow = "fullscreen";
  iframe.style.cssText = "position: relative; z-index: 2; width: 100%; height: 100%; border: none; background: transparent; display: block;";

  var loader = document.getElementById("floorplan3d_modal_loader");
  if (loader) loader.style.display = "flex";
  iframe.addEventListener("load", function () {
    setTimeout(function () {
      var ld = document.getElementById("floorplan3d_modal_loader");
      if (ld) ld.style.display = "none";
    }, 250);
  });

  $modal.append(iframe);
  $modal.stop(true, false).fadeIn(220);

  floorplan3dModalHistorySequence += 1;
  floorplan3dModalHistoryToken = Date.now().toString(36) + "-" + floorplan3dModalHistorySequence;
  var currentHistoryState = history.state && typeof history.state === "object" ? history.state : {};
  history.pushState(
    Object.assign({}, currentHistoryState, {
      floorplan3dModalOpen: true,
      floorplan3dModalToken: floorplan3dModalHistoryToken
    }),
    "",
    ""
  );
}

function closeFloorplan3dModal(fromPopState) {
  if (!isFloorplan3dModalOpen) return;
  var closingHistoryToken = floorplan3dModalHistoryToken;
  isFloorplan3dModalOpen = false;
  floorplan3dModalHistoryToken = null;

  var $modal = $("#floorplan3dModal");
  var iframe = document.getElementById("floorplan3d_iframe");
  if (iframe) iframe.remove();

  $modal.stop(true, false).fadeOut(180);

  if (
    !fromPopState &&
    closingHistoryToken &&
    history.state &&
    history.state.floorplan3dModalToken === closingHistoryToken
  ) {
    history.back();
  }
}

/**
 * @function showGraphCarousel
 * @description 현재 설정된 지역의 분석 통계 그래프 리스트를 가져와 부트스트랩 캐러셀 및 이미지 슬라이드 플러그인(PhotoSwipe) 뷰어를 모달 팝업 형식으로 빌드하여 기동합니다.
 */
function showGraphCarousel() {
  graph_url = pathPrefix + "regional_graph/" + selectedSubRegion + "/graph_list.json";
  basePath = pathPrefix + "regional_graph/" + selectedSubRegion + "/";

  $.getJSON(graph_url, function (json) {
    listData = json;
  })
    .done(function () {
      //listData에서 파일명만 추출
      fileList = [];
      listData.forEach((item) => {
        if (item.endsWith(".png") || item.endsWith(".jpg") || item.endsWith(".jpeg")) {
          fileList.push(item);
        }
      });

      const $inner = $("#carouselItems");
      $inner.empty(); // 이전 데이터 삭제

      const $indicators = $("#carouselIndicators");
      $indicators.empty(); // 이전 인디케이터 삭제

      if (fileList.length === 0) {
        alert("표시할 그래프 데이터가 없습니다.");
        return;
      }

      // 1. 파일 리스트를 돌며 Carousel Item 생성
      fileList.forEach((filename, index) => {
        const activeClass = index === 0 ? "active" : ""; // 첫 번째 아이템에만 active 부여
        const imgUrl = basePath + filename;
        const indicatorHtml = `<button type="button" data-bs-target="#regionCarousel" data-bs-slide-to="${index}" class="${activeClass}" aria-current="${activeClass ? "true" : "false"}" aria-label="Slide ${index + 1}"></button>`;
        $("#carouselIndicators").append(indicatorHtml); // 인디케이터 추가

        // 1. 반복문 시작 전, $inner 요소(부모)에 갤러리 기준점이 될 클래스를 부여합니다.
        $inner.addClass("my-pswp-gallery-wrapper");
        const targetAttr = connectionWebApp === "App" ? "" : ""; // 웹앱 환경 고려 (필요시 조건부 복구)

        // [수정됨] id="my-gallery" 및 불필요한 div 래퍼 제거
        const itemHtml = `
                <div class="carousel-item ${activeClass}">
                    <div class="col-12" style="display: flex; justify-content: center; align-items: center;">
                        <a href="${imgUrl}" 
                          data-pswp-width="1800" 
                          data-pswp-height="1200"
                          class="pswp-trigger-link" ${targetAttr}>
                            <img src="${imgUrl}" class="d-block w-100" alt="${filename}" 
                                style="max-height: 80vh; object-fit: contain;">
                        </a>
                    </div>
                </div>
            `;
        $inner.append(itemHtml);

        // 3. [매우 중요] 반복문이 완전히 종료된 **밖에서** 딱 한 번만 init 실행
        if (typeof window.initPhotoSwipe === "function") {
          window.initPhotoSwipe();
        }
      });

      // 2. 모달 띄우기
      openModal("graphModal");
      $("#graphModal").css("z-index", "1056"); // 모달의 z-index를 backdrop보다 높게 설정
      $(".modal-backdrop").css({ width: "100%", "z-index": "1055" });

      // 3. (선택사항) 모달이 닫힐 때 캐러셀 초기화
      $("#graphModal").on("hidden.bs.modal", function () {
        $inner.empty();
        $indicators.empty();
        $("#baseModal").css({ "z-index": "1055" });
        $(".modal-backdrop").css({ "z-index": "1000", width: "600px" });
      });
    })
    .fail(function () {
      console.error("그래프 데이터를 불러오는데 실패했습니다.");
    });
}

/**
 * @description 현재 설정된 지역의 분석 통계 그래프 데이터를 가져와 Chart.js와 GLIChartRenderer를 사용해 동별 시장 진단을 모달 팝업으로 렌더링합니다.
 */
function findGliComplexIndexInSortData(complexName, dongName, households) {
  if (!complexName || typeof sortData === "undefined" || !sortData || !Array.isArray(sortData.data)) return -1;
  var rows = sortData.data;
  var targetName = String(complexName).trim();
  var targetNorm = targetName.replace(/\s+/g, "").toLowerCase();
  var targetDong = String(dongName || "").trim();
  var targetUnits = Number(households) || 0;

  var bestIdx = -1;
  var bestScore = -1;

  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (!r) continue;
    var rName = String(r["아파트명"] || "").trim();
    var rNameEn = String(r["APT_Name_EN"] || "").trim();
    var rNorm = rName.replace(/\s+/g, "").toLowerCase();
    var nameMatch = 0;
    if (rName === targetName || (rNameEn && rNameEn === targetName)) {
      nameMatch = 3;
    } else if (rNorm === targetNorm) {
      nameMatch = 2;
    } else if (rNorm && targetNorm && (rNorm.indexOf(targetNorm) !== -1 || targetNorm.indexOf(rNorm) !== -1)) {
      nameMatch = 1;
    }
    if (!nameMatch) continue;

    var lawAddr = String(r["법정동주소"] || "");
    var dongMatch = (targetDong && lawAddr.indexOf(targetDong) !== -1) ? 2 : 0;
    var rUnits = Number(r["세대수"]) || 0;
    var unitBonus = (targetUnits > 0 && rUnits > 0 && Math.abs(rUnits - targetUnits) <= 20) ? 1 : 0;
    var score = nameMatch * 10 + dongMatch * 3 + unitBonus;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestScore >= 20 ? bestIdx : -1;
}

function showGraphChart(initialDong) {
  const jsonUrl = pathPrefix + "regional_graph/" + selectedSubRegion + "_graph.json";

  $.getJSON(jsonUrl, function (data) {
    if (!data || !data.dongs) {
      alert(isEn ? "No graph data available." : "표시할 그래프 데이터가 없습니다.");
      return;
    }

    const dongs = Object.keys(data.dongs).sort(); // 가나다순 정렬
    if (dongs.length === 0) {
      alert(isEn ? "No graph data available." : "표시할 그래프 데이터가 없습니다.");
      return;
    }

    let activeDong = (initialDong && dongs.indexOf(initialDong) !== -1) ? initialDong : dongs[0];
    let activeTopUndervalued = [];

    function resetSelectedActionBar() {
      var $bar = $("#gliSelectedActionBar");
      if (!$bar.length) return;
      $("#gliTop3Bar .gli-top3-chip").removeClass("is-active");
      $bar.html(
        '<div class="gli-action-placeholder">' +
          '<span>' + (isEn ? 'Select a complex on the chart to view its details.' : '그래프에서 단지를 선택하면 상세 정보를 바로 확인할 수 있습니다.') + '</span>' +
        '</div>'
      ).show();
    }

    function escapeGliHtml(str) {
      return String(str == null ? "" : str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function showSelectedActionBar(pt) {
      var $bar = $("#gliSelectedActionBar");
      if (!$bar.length || !pt || !pt.name) return;

      // 저평가 TOP 3 칩 포커스 동기화 (TOP 3 외 다른 단지 선택 시 포커스 해제)
      $("#gliTop3Bar .gli-top3-chip").each(function () {
        var isMatch = ($(this).attr("data-complex-name") === pt.name);
        $(this).toggleClass("is-active", isMatch);
      });

      var priceText = Math.round(pt.y).toLocaleString() + (isEn ? "k/py" : "만원/평");
      var metaParts = [];
      if (pt.age !== undefined && pt.age !== null && pt.age !== "") {
        metaParts.push(isEn ? (pt.age + "yr") : (pt.age + "년차"));
      }
      if (pt.households !== undefined && pt.households !== null && Number(pt.households) > 0) {
        metaParts.push(Number(pt.households).toLocaleString() + (isEn ? " units" : "세대"));
      }
      var metaHtml = metaParts.length
        ? '<span class="gli-action-meta">' + escapeGliHtml(metaParts.join(" / ")) + '</span>'
        : "";

      var badgeHtml = "";
      if (typeof pt.gapPct === "number" && isFinite(pt.gapPct)) {
        var sign = pt.gapPct > 0 ? "+" : "";
        var cls = pt.zoneKey === "undervalued" ? "is-under" : (pt.zoneKey === "overvalued" ? "is-over" : "is-fair");
        var lbl = pt.zoneKey === "undervalued"
          ? (isEn ? "Undervalued" : "저평가")
          : (pt.zoneKey === "overvalued" ? (isEn ? "Overvalued" : "고평가") : (isEn ? "Fair" : "적정"));
        badgeHtml = '<span class="gli-action-badge ' + cls + '">' + sign + pt.gapPct.toFixed(1) + '% ' + lbl + '</span>';
      }

      var matchedIdx = findGliComplexIndexInSortData(pt.name, activeDong, pt.households);
      var detailBtnHtml = matchedIdx >= 0
        ? '<button type="button" class="gli-action-detail-btn" id="gliGoDetailBtn">' +
            '<span class="gli-detail-label-pc">' + (isEn ? 'View Details' : '단지 상세보기') + ' <i class="fa-solid fa-arrow-right"></i></span>' +
            '<span class="gli-detail-label-mobile">' + (isEn ? 'Details' : '단지 보기') + '</span>' +
          '</button>'
        : '<span class="gli-action-unavailable">' + (isEn ? 'Not in current list' : '현재 목록 미포함') + '</span>';

      $bar.html(
        '<div class="gli-action-info">' +
          '<div class="gli-action-main-row">' +
            '<strong class="gli-action-name">' + escapeGliHtml(pt.name) + '</strong>' +
            badgeHtml +
          '</div>' +
          '<div class="gli-action-sub-row">' +
            '<span class="gli-action-price">' + escapeGliHtml(priceText) + '</span>' +
            (metaHtml ? '<span class="gli-action-sep">/</span>' + metaHtml : '') +
          '</div>' +
        '</div>' +
        '<div class="gli-action-controls">' +
          detailBtnHtml +
        '</div>'
      ).show();

      if (matchedIdx >= 0) {
        $("#gliGoDetailBtn").off("click").on("click", function () {
          var returnDong = activeDong;
          window.__returnToGliModal = { dong: returnDong };
          $("#graphModal").one("hidden.bs.modal.gliToDetail", function () {
            if (typeof showDetail === "function") {
              showDetail(matchedIdx, true);
              $("#baseModal").off("hidden.bs.modal.gliReturn").one("hidden.bs.modal.gliReturn", function () {
                if (window.__returnToGliModal && window.__returnToGliModal.dong) {
                  var backDong = window.__returnToGliModal.dong;
                  window.__returnToGliModal = null;
                  setTimeout(function () {
                    showGraphChart(backDong);
                  }, 120);
                }
              });
            }
          });
          $("#graphModal").modal("hide");
        });
      }
    }

    function renderTop3Bar(topList, highlightFn) {
      var $topBar = $("#gliTop3Bar");
      if (!$topBar.length) return;
      $topBar.empty();
      if (!Array.isArray(topList) || topList.length === 0) {
        $topBar.hide();
        return;
      }

      var hasUnder = topList.some(function (p) { return p.gapPct < 0; });
      var line1 = hasUnder ? (isEn ? "Top" : "저평가") : (isEn ? "Best" : "가성비");
      var line2 = hasUnder ? (isEn ? "Value" : "TOP3") : (isEn ? "Value" : "상위");

      var $label = $(
        '<span class="gli-top3-label">' +
          '<i class="fa-solid fa-fire-flame-curved gli-top3-icon"></i>' +
          '<span class="gli-top3-text-wrap">' +
            '<span class="gli-top3-line1">' + line1 + '</span>' +
            '<span class="gli-top3-line2">' + line2 + '</span>' +
          '</span>' +
        '</span>'
      );
      $topBar.append($label);

      var $chips = $('<div class="gli-top3-chips"></div>');
      topList.forEach(function (pt, i) {
        var sign = pt.gapPct > 0 ? "+" : "";
        var gapText = sign + pt.gapPct.toFixed(1) + "%";
        var chip = document.createElement("button");
        chip.type = "button";
        chip.className = "gli-top3-chip" + (pt.gapPct < 0 ? " is-under" : "");
        chip.setAttribute("data-complex-name", pt.name);
        chip.innerHTML =
          '<span class="gli-top3-rank">' + (i + 1) + '</span>' +
          '<span class="gli-top3-name">' + escapeGliHtml(pt.name) + '</span>' +
          '<span class="gli-top3-gap">' + gapText + '</span>';
        chip.addEventListener("click", function () {
          if (typeof highlightFn === "function") {
            highlightFn(pt.name);
          }
        });
        $chips.append(chip);
      });
      $topBar.append($chips).show();
    }

    function renderDongChart(dongName) {
      activeDong = dongName;
      const dongData = data.dongs[dongName];
      resetSelectedActionBar();

      console.log(`Rendering chart for ${dongName}:`, dongData); // 디버깅 로그

      // 제목 설정
      const titleText = isEn
        ? `${dongName} Apartment Valuation Diagnosis`
        : `${dongName} 아파트 고/저평가 진단`;
      $("#gliChartTitle").text(titleText);

      // 그래프 렌더링
      GLIChartRenderer.render("gliChartContainer", dongData, {
        isEn: isEn,
        pathPrefix: pathPrefix,
        onSelectComplex: function (pt) {
          showSelectedActionBar(pt);
        },
        onRendered: function (_chart, meta) {
          if (meta) {
            activeTopUndervalued = Array.isArray(meta.topUndervalued) ? meta.topUndervalued : [];
            renderTop3Bar(activeTopUndervalued, meta.highlightComplex);
          }
        }
      });

      // 버튼 활성화 스타일 업데이트
      $("#dongSelectionMenu button").removeClass("active");
      $(`#dong-btn-${dongs.indexOf(dongName)}`).addClass("active");
    }

    // 동 선택 그리드 메뉴 빌드
    const $menu = $("#dongSelectionMenu");
    $menu.empty();

    dongs.forEach((dongName, idx) => {
      const btn = document.createElement("button");
      btn.id = `dong-btn-${idx}`;
      btn.className = "gli-dong-btn";
      btn.innerText = dongName;
      btn.addEventListener("click", function () {
        renderDongChart(dongName);
      });
      $menu.append(btn);
    });

    // 2. 모달 띄우기
    openModal("graphModal");
    $("#graphModal").css("z-index", "1056"); // 모달의 z-index를 backdrop보다 높게 설정
    $(".modal-backdrop").css({ width: "100%", "z-index": "1055" });

    // 첫 번째 동 기본 렌더링
    renderDongChart(activeDong);

    // 2026-10-23: 지도 현위치 버튼과 일원화된 Bootstrap 스피너 적용
    $("#gliDownloadBtn").off("click").on("click", function () {
      var $btn = $(this);
      if ($btn.prop("disabled")) return;
      var originalHtml = $btn.html();
      $btn.prop("disabled", true).html('<div class="spinner-border spinner-border-sm text-white" role="status"></div>');
      var now = new Date();
      var pad = function (n) { return String(n).padStart(2, '0'); };
      var dateStr = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate());
      var timeStr = pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());
      var filename = isEn
        ? 'RealRankus_Valuation_' + activeDong + '_' + dateStr + '_' + timeStr + '.png'
        : '리얼랭커스_고저평가진단_' + activeDong + '_' + dateStr + '_' + timeStr + '.png';
      GLIChartRenderer.downloadChartImage('chartWrapper', filename, function () {
        $btn.prop("disabled", false).html(originalHtml);
      }, {
        topUndervalued: activeTopUndervalued,
        isEn: isEn
      });
    });

    // 2026-12-23: 타이틀 우측 (?) 그래프 설명 툴팁 토글 바인딩
    function closeGliHelpTooltip() {
      $("#gliHelpTooltip").removeClass("is-open").attr("aria-hidden", "true");
      $("#gliHelpBtn").attr("aria-expanded", "false");
    }
    closeGliHelpTooltip();

    $("#gliHelpBtn").off("click.gliHelp").on("click.gliHelp", function (e) {
      e.stopPropagation();
      var $tip = $("#gliHelpTooltip");
      var willOpen = !$tip.hasClass("is-open");
      if (willOpen) {
        $tip.addClass("is-open").attr("aria-hidden", "false");
        $(this).attr("aria-expanded", "true");
      } else {
        closeGliHelpTooltip();
      }
    });

    $("#gliHelpCloseBtn").off("click.gliHelp").on("click.gliHelp", function (e) {
      e.stopPropagation();
      closeGliHelpTooltip();
    });

    $("#gliHelpTooltip").off("click.gliHelp").on("click.gliHelp", function (e) {
      e.stopPropagation();
    });

    $(document).off("click.gliHelp").on("click.gliHelp", function () {
      closeGliHelpTooltip();
    });

    // 2026-12-23: 동별 고/저평가 아파트 분석 공유하기 (OG 썸네일 생성 + 단축 URL 발급 + 공용 공유 모달 표시)
    $("#gliShareBtn").off("click").on("click", async function () {
      var $btn = $(this);
      if ($btn.prop("disabled")) return;
      var originalHtml = $btn.html();
      $btn.prop("disabled", true).html('<div class="spinner-border spinner-border-sm text-white" role="status"></div>');
      try {
        var sidoText = ($("#sido option:selected").text() || "").trim();
        var gunguText = ($("#gungu option:selected").text() || "").trim();
        var regionLabel = [sidoText, gunguText].filter(Boolean).join(" ");
        var shareTitle = isEn
          ? activeDong + (gunguText ? " (" + gunguText + ")" : "") + " Apartment Valuation Diagnosis"
          : (gunguText ? gunguText + " " : "") + activeDong + " 아파트 고/저평가 진단";
        var shareDesc = isEn
          ? "Compare apartment value vs. price and find undervalued complexes in " + activeDong + (regionLabel ? ", " + regionLabel : "") + " - RealRankus"
          : (regionLabel ? regionLabel + " " : "") + activeDong + " 아파트의 가치 대비 가격과 저평가 단지를 한눈에 확인하세요 - 리얼랭커스";
        var fallbackBase = isEn ? "https://www.realrankus.com/en/" : "https://www.realrankus.com/";
        var fallbackUrl = fallbackBase
          + "?reg=" + encodeURIComponent(selectedRegion || "")
          + "&sub=" + encodeURIComponent(selectedSubRegion || "")
          + "&gliDong=" + encodeURIComponent(activeDong || "");

        var thumbBlob = (window.GLIChartRenderer && typeof window.GLIChartRenderer.captureShareThumbnailBlob === "function")
          ? await window.GLIChartRenderer.captureShareThumbnailBlob("chartWrapper", {
              dongData: data.dongs[activeDong],
              titleText: $("#gliChartTitle").text(),
              isEn: isEn
            })
          : null;

        var uploaded = (window.RRShareHub && typeof window.RRShareHub.upload === "function")
          ? await window.RRShareHub.upload({
              type: "gli",
              title: shareTitle,
              description: shareDesc,
              lang: isEn ? "en" : "ko",
              payload: {
                reg: selectedRegion || "",
                sub: selectedSubRegion || "",
                dong: activeDong || "",
                sidoName: sidoText,
                gunguName: gunguText
              },
              imageBlob: thumbBlob,
              fallbackUrl: fallbackUrl
            })
          : { ok: false, shareUrl: fallbackUrl, imageUrl: "" };

        if (window.RRShareHub) {
          if (typeof window.RRShareHub.track === "function") {
            window.RRShareHub.track("gli_short");
          }
          if (typeof window.RRShareHub.openSheet === "function") {
            await window.RRShareHub.openSheet({
              title: shareTitle,
              text: shareDesc,
              url: uploaded.shareUrl,
              imageUrl: uploaded.imageUrl,
              headerTitle: isEn ? "Share Valuation Analysis" : "동별 저평가 아파트 찾기 공유"
            });
          }
        } else if (typeof share === "function") {
          share(shareTitle, shareDesc, uploaded.shareUrl);
        }
      } catch (err) {
        console.error("[GLI] 공유 처리 실패:", err);
        alert(isEn ? "Failed to create share link." : "공유 링크 생성 중 오류가 발생했습니다.");
      } finally {
        $btn.prop("disabled", false).html(originalHtml);
      }
    });

    // 3. 모달이 닫힐 때 자원 및 이벤트 해제
    $("#graphModal").off("hidden.bs.modal").on("hidden.bs.modal", function () {
      $("#gliChartContainer").empty();
      $("#gliChartTitle").empty();
      $("#gliTop3Bar").hide().empty();
      $("#gliSelectedActionBar").empty();
      $("#dongSelectionMenu").empty();
      $("#gliDownloadBtn").off("click");
      $("#gliShareBtn").off("click");
      $("#gliHelpBtn").off("click.gliHelp");
      $("#gliHelpCloseBtn").off("click.gliHelp");
      $("#gliHelpTooltip").off("click.gliHelp").removeClass("is-open").attr("aria-hidden", "true");
      $("#gliHelpBtn").attr("aria-expanded", "false");
      $(document).off("click.gliHelp");
      $("#baseModal").css({ "z-index": "1055" });
      $(".modal-backdrop").css({ "z-index": "1000", width: "600px" });
    });
  })
    .fail(function () {
      console.error("그래프 데이터를 불러오는데 실패했습니다.");
      alert(isEn ? "Failed to load graph data." : "그래프 데이터를 불러오는데 실패했습니다.");
    });
}

// Intercept rearrange notice update
var originalShowAPTRearrangeBar = typeof showAPTRearrangeBar === 'function' ? showAPTRearrangeBar : null;
showAPTRearrangeBar = function () {
  if (typeof originalShowAPTRearrangeBar === 'function') {
    originalShowAPTRearrangeBar();
    var sidoText = $('#sido option:selected').text();
    var gunguText = $('#gungu option:selected').text();
    var noticeHtml = isEn ? `Sorting within '${gunguText}, ${sidoText}'` : `'${sidoText} ${gunguText}' 내에서 정렬합니다`;
    $('#rearrangeNotice').html(noticeHtml);
  }
};

var originalShowRegionRearrangeBar = typeof showRegionRearrangeBar === 'function' ? showRegionRearrangeBar : null;
showRegionRearrangeBar = function () {
  if (typeof originalShowRegionRearrangeBar === 'function') {
    originalShowRegionRearrangeBar();
    var noticeHtml = isEn ? tSafe("ui.report.rearrange_region_notice", "Sorting within districts nationwide") : tSafe("ui.report.rearrange_region_notice", "전국 시군구 내에서 정렬합니다");
    $('#rearrangeRegionNotice').html(noticeHtml);
  }
};

// Intercept search notice update
// [오류] search.js 미로드 시 app_main_lang.js:6967에서 ReferenceError(showAptSearchBar is not defined) 발생
// [개선방안] typeof showAptSearchBar === 'function' 체크로 안전하게 원본 함수를 참조
var originalShowAptSearchBar = typeof showAptSearchBar === 'function' ? showAptSearchBar : null;
showAptSearchBar = function () {
  if (typeof originalShowAptSearchBar === 'function') {
    originalShowAptSearchBar();
    var sidoText = $('#sido option:selected').text();
    var gunguText = $('#gungu option:selected').text();
    var noticeHtml = isEn ? `Searching within '${gunguText}, ${sidoText}'` : `'${sidoText} ${gunguText}' 내에서 검색합니다`;
    $('#searchNotice').html(noticeHtml);
  }
};

function formatRecentSearchDate(dateStr, rawTs) {
  if (typeof formatRecentSearchDisplay === "function") {
    return formatRecentSearchDisplay(dateStr, rawTs, !!isEn);
  }
  if (!dateStr) return "";
  if (!isEn) return dateStr + "에 검색";
  var d = String(dateStr).replace("년 ", "/").replace("월 ", "/").replace("일, ", " ").replace("시 ", ":").replace("분", "");
  return d + " (Searched)";
}

showUnifiedAptSearchBar = function () {
  $("#baseModal").css({ 'width': '600px' })
  $("#unifiedSearchCard").animate({
    opacity: 1.0,
    top: '0'
  }, 400, 'easeOutQuad'
  );
  $("#closeUnifiedSearch_floating").animate({
    opacity: 1.0,
    right: '5'
  }, 700, 'easeOutQuad'
  );
  $('#inputUnifiedSearch').focus();

  var noticeText = tSafe("ui.report.unified_search_notice", "빠른 검색 속도를 위해 <br> 두 글자 이상부터 검색할 수 있도록 해 두었어요!");
  var recentHeader = tSafe("ui.report.recent_search", "최근검색");

  var addon_html = "<div style='font-size: 0.9em; font-weight: 600; text-align:center; padding-top: 30px'>" + noticeText + "<br></div>"
  addon_html += "<div id='recent_search_box'>" + recentHeader + "</div>"

  if (recent_search.length > 0) {
    for (var i = 0; i < recent_search.length; i++) {
      var dateHtml = formatRecentSearchDate(recent_search[i][5], recent_search[i][6]);
      addon_html += "<div class='recentListBox'>";
      addon_html += "<div class='recentListBox_complex' onClick='searchingUpdate(\"" + recent_search[i][0] + "\",\"" + recent_search[i][1] + "\",\"" + recent_search[i][2] + "\",\"" + recent_search[i][3] + "\",\"" + recent_search[i][4] + "\")'>"
      addon_html += "<div class='searched_apt_name'>" + recent_search[i][3] + "</div>"
      addon_html += "<div class='searched_apt_info'>" + recent_search[i][4] + "</div>"
      addon_html += "<div class='searched_apt_date'>" + dateHtml + "</div>"
      addon_html += "</div>"
      addon_html += "<div class='deleteRecent' onClick='removeRecent(" + i + ")'><i class='fa-solid fa-circle-xmark'></i></div>"
      addon_html += "</div>"
    }
  }

  $('#searchingBox').html("");
  $('#searchingBox').append(addon_html);
  $("#searchingBox").show()
};

removeRecent = function (index) {
  recent_search.splice(index, 1)
  save_recent_to_LocalStorage(recent_search)

  var noticeText = tSafe("ui.report.unified_search_notice", "빠른 검색 속도를 위해 <br> 두 글자 이상부터 검색할 수 있도록 해 두었어요!");
  var recentHeader = tSafe("ui.report.recent_search", "최근검색");

  var addon_html = "<div style='font-size: 0.9em; font-weight: 600; text-align:center; padding-top: 30px'>" + noticeText + "<br></div>"
  addon_html += "<div id='recent_search_box'>" + recentHeader + "</div>"

  if (recent_search.length > 0) {
    for (var i = 0; i < recent_search.length; i++) {
      var dateHtml = formatRecentSearchDate(recent_search[i][5], recent_search[i][6]);
      addon_html += "<div class='recentListBox'>";
      addon_html += "<div class='recentListBox_complex'  onClick='searchingUpdate(\"" + recent_search[i][0] + "\",\"" + recent_search[i][1] + "\",\"" + recent_search[i][2] + "\",\"" + recent_search[i][3] + "\",\"" + recent_search[i][4] + "\")'>"
      addon_html += "<div class='searched_apt_name'>" + recent_search[i][3] + "</div>"
      addon_html += "<div class='searched_apt_info'>" + recent_search[i][4] + "</div>"
      addon_html += "<div class='searched_apt_date'>" + dateHtml + "</div>"
      addon_html += "</div>"
      addon_html += "<div class='deleteRecent' onClick='removeRecent(" + i + ")'><i class='fa-solid fa-circle-xmark'></i></div>"
      addon_html += "</div>"
    }
  }

  $('#searchingBox').html("");
  $('#searchingBox').append(addon_html);
  $("#searchingBox").show()
};

var unifiedInput = "";
var _rrSearchIndexSrc = null;
var _rrSearchIndexArr = [];
var _rrUnifiedLastMatches = [];
var _rrUnifiedLastTerms = [];
var _rrUnifiedRenderedCount = 0;
var RR_UNIFIED_SEARCH_PAGE_SIZE = 80;

function rrEscapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function rrEscapeHtmlSearch(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function rrEscapeJsArg(str) {
  return String(str == null ? "" : str)
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/"/g, "&quot;");
}

function rrHighlightSearchText(text, terms, clsName) {
  var safeText = rrEscapeHtmlSearch(text);
  if (!terms || terms.length === 0) return safeText;
  var parts = [];
  for (var i = 0; i < terms.length; i++) {
    if (terms[i]) parts.push(rrEscapeRegex(rrEscapeHtmlSearch(terms[i])));
  }
  if (!parts.length) return safeText;
  var re = new RegExp("(" + parts.join("|") + ")", "gi");
  return safeText.replace(re, "<span class='" + clsName + "'>$1</span>");
}

function rrGetUnifiedSearchIndex() {
  if (typeof searchingData === "undefined" || !searchingData || !Array.isArray(searchingData.data)) {
    return null;
  }
  if (_rrSearchIndexSrc === searchingData.data && _rrSearchIndexArr.length === searchingData.data.length) {
    return _rrSearchIndexArr;
  }
  var src = searchingData.data;
  var idx = new Array(src.length);
  for (var i = 0; i < src.length; i++) {
    var row = src[i];
    var nm = String(row["아파트명"] || "");
    var ad = String(row["법정동주소"] || "");
    idx[i] = {
      row: row,
      name: nm,
      addr: ad,
      key: (nm + " " + ad).toLowerCase()
    };
  }
  _rrSearchIndexSrc = src;
  _rrSearchIndexArr = idx;
  return idx;
}

function rrBuildUnifiedResultRowsHtml(matches, startIdx, endIdx, terms) {
  var htmlParts = [];
  var isMulti = terms.length > 1;
  var addrCls = isMulti ? "colorTxt2" : "colorTxt";
  for (var i = startIdx; i < endIdx; i++) {
    var item = matches[i];
    var row = item.row;
    var code = rrEscapeJsArg(row["검색코드"]);
    var sido = rrEscapeJsArg(row["sido"]);
    var gungu = rrEscapeJsArg(row["gungu"]);
    var aptNameArg = rrEscapeJsArg(item.name);
    var aptAddrArg = rrEscapeJsArg(item.addr);
    htmlParts.push(
      "<div class='searchedListBox' onClick='searchingUpdate(\"" + code + "\",\"" + sido + "\",\"" + gungu + "\",\"" + aptNameArg + "\",\"" + aptAddrArg + "\")'>" +
      "<div class='searched_apt_name'>" + rrHighlightSearchText(item.name, terms, "colorTxt") + "</div>" +
      "<div class='searched_apt_info'>" + rrHighlightSearchText(item.addr, terms, addrCls) + "</div>" +
      "</div>"
    );
  }
  return htmlParts.join("");
}

window.rrLoadMoreUnifiedSearch = function () {
  var nextEnd = Math.min(_rrUnifiedLastMatches.length, _rrUnifiedRenderedCount + RR_UNIFIED_SEARCH_PAGE_SIZE);
  if (nextEnd <= _rrUnifiedRenderedCount) return;
  var moreHtml = rrBuildUnifiedResultRowsHtml(_rrUnifiedLastMatches, _rrUnifiedRenderedCount, nextEnd, _rrUnifiedLastTerms);
  _rrUnifiedRenderedCount = nextEnd;
  var $moreWrap = $("#rrUnifiedSearchMoreWrap");
  if ($moreWrap.length) {
    $moreWrap.before(moreHtml);
    if (_rrUnifiedRenderedCount >= _rrUnifiedLastMatches.length) {
      $moreWrap.remove();
    } else {
      var remain = _rrUnifiedLastMatches.length - _rrUnifiedRenderedCount;
      $moreWrap.find("button").text(
        isEn
          ? ("Show more (" + remain.toLocaleString() + " remaining)")
          : ("검색 결과 더 보기 (" + remain.toLocaleString() + "건 남음)")
      );
    }
  }
};

unifiedAptSearch = function () {
  var boxEl = document.getElementById("searchingBox");
  if (!boxEl) return;

  var unifiedInput_base = $('#inputUnifiedSearch').val() || "";
  unifiedInput = unifiedInput_base.trim();
  if (typeof _rrLastUnifiedQuery !== "undefined") {
    _rrLastUnifiedQuery = unifiedInput.length >= 2 ? unifiedInput : null;
  }

  var unifiedInput_arr = [];
  var unifiedInput_arr_base = unifiedInput.split(/\s+/).filter(Boolean);
  if (unifiedInput_arr_base.length === 1) {
    unifiedInput_arr[0] = unifiedInput_arr_base[0];
  } else if (unifiedInput_arr_base.length === 2) {
    unifiedInput_arr[0] = unifiedInput_arr_base[0];
    unifiedInput_arr[1] = unifiedInput_arr_base[1];
  } else if (unifiedInput_arr_base.length > 2) {
    unifiedInput_arr[0] = unifiedInput_arr_base[0];
    unifiedInput_arr[1] = unifiedInput_arr_base.slice(1).join("");
  }

  if (unifiedInput.length >= 2) {
    var searchIdx = rrGetUnifiedSearchIndex();
    if (!searchIdx) {
      boxEl.innerHTML =
        "<div style='display:flex;align-items:center;justify-content:center;gap:8px;padding:28px 12px;color:#475569;font-size:0.9em;font-weight:600;'>" +
        "<span class='spinner-border spinner-border-sm' role='status' aria-hidden='true' style='color:#E43B46;'></span>" +
        "<span>" + tSafe("ui.report.searching_loading", "검색 데이터를 불러오는 중...") + "</span></div>";
      boxEl.style.display = "block";
      return;
    }

    var matches = [];
    if (unifiedInput_arr.length === 1) {
      var q0 = unifiedInput_arr[0].toLowerCase();
      for (var i = 0; i < searchIdx.length; i++) {
        if (searchIdx[i].key.indexOf(q0) >= 0) {
          matches.push(searchIdx[i]);
        }
      }
    } else {
      var qa = unifiedInput_arr[0].toLowerCase();
      var qb = unifiedInput_arr[1].toLowerCase();
      for (var j = 0; j < searchIdx.length; j++) {
        var kStr = searchIdx[j].key;
        if (kStr.indexOf(qa) >= 0 && kStr.indexOf(qb) >= 0) {
          matches.push(searchIdx[j]);
        }
      }
    }

    _rrUnifiedLastMatches = matches;
    _rrUnifiedLastTerms = unifiedInput_arr;

    if (matches.length === 0) {
      boxEl.innerHTML =
        "<div style='font-size:0.9em;font-weight:600;color:#64748b;text-align:center;padding:30px 12px;'>" +
        tSafe("ui.report.no_search_result", "일치하는 단지가 없습니다.") +
        "</div><div style='height:3em'></div>";
      boxEl.style.display = "block";
      if (window.RRAnalytics) {
        clearTimeout(window.__rrZeroSearchTimer);
        var _zeroQuery = unifiedInput;
        window.__rrZeroSearchTimer = setTimeout(function () {
          if ($('#searchingBox .searchedListBox').length === 0) {
            window.RRAnalytics.trackZeroSearch(_zeroQuery);
          }
        }, 1200);
      }
      return;
    }

    clearTimeout(window.__rrZeroSearchTimer);

    var initialEnd = Math.min(matches.length, RR_UNIFIED_SEARCH_PAGE_SIZE);
    _rrUnifiedRenderedCount = initialEnd;

    var outParts = [];
    if (matches.length > RR_UNIFIED_SEARCH_PAGE_SIZE) {
      var summaryTxt = isEn
        ? ("Showing top " + initialEnd + " of " + matches.length.toLocaleString() + " matches (type more to narrow down)")
        : ("총 " + matches.length.toLocaleString() + "건 중 상위 " + initialEnd + "건 표시 (검색어를 더 입력하면 정확해집니다)");
      outParts.push(
        "<div style='padding:7px 12px;background:#f8fafc;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:0.78em;font-weight:600;text-align:center;'>" +
        summaryTxt + "</div>"
      );
    }

    outParts.push(rrBuildUnifiedResultRowsHtml(matches, 0, initialEnd, unifiedInput_arr));

    if (matches.length > initialEnd) {
      var remainCount = matches.length - initialEnd;
      var moreLabel = isEn
        ? ("Show more (" + remainCount.toLocaleString() + " remaining)")
        : ("검색 결과 더 보기 (" + remainCount.toLocaleString() + "건 남음)");
      outParts.push(
        "<div id='rrUnifiedSearchMoreWrap' style='padding:10px 12px;text-align:center;'>" +
        "<button type='button' onclick='rrLoadMoreUnifiedSearch()' style='width:100%;padding:8px 12px;border:1px solid #cbd5e1;border-radius:3px;background:#ffffff;color:#334155;font-size:0.85em;font-weight:700;cursor:pointer;'>" +
        moreLabel + "</button></div>"
      );
    }

    outParts.push("<div style='height: 3em'></div>");
    boxEl.innerHTML = outParts.join("");
    boxEl.style.display = "block";
    boxEl.scrollTop = 0;
  }
  else {
    var noticeText = tSafe("ui.report.unified_search_notice", "빠른 검색 속도를 위해 <br> 두 글자 이상부터 검색할 수 있도록 해 두었어요!");
    var recentHeader = tSafe("ui.report.recent_search", "최근검색");

    var addon_html = "<div style='font-size: 0.9em; font-weight: 600; text-align:center; padding-top: 30px'>" + noticeText + "<br></div>"
    addon_html += "<div id='recent_search_box'>" + recentHeader + "</div>"

    if (recent_search.length > 0) {
      for (var i = 0; i < recent_search.length; i++) {
        var dateHtml = formatRecentSearchDate(recent_search[i][5], recent_search[i][6]);
        addon_html += "<div class='recentListBox'>";
        addon_html += "<div class='recentListBox_complex'  onClick='searchingUpdate(\"" + recent_search[i][0] + "\",\"" + recent_search[i][1] + "\",\"" + recent_search[i][2] + "\",\"" + recent_search[i][3] + "\",\"" + recent_search[i][4] + "\")'>"
        addon_html += "<div class='searched_apt_name'>" + recent_search[i][3] + "</div>"
        addon_html += "<div class='searched_apt_info'>" + recent_search[i][4] + "</div>"
        addon_html += "<div class='searched_apt_date'>" + dateHtml + "</div>"
        addon_html += "</div>"
        addon_html += "<div class='deleteRecent' onClick='removeRecent(" + i + ")'><i class='fa-solid fa-circle-xmark'></i></div>"
        addon_html += "</div>"
      }
    }
    boxEl.innerHTML = addon_html;
    boxEl.style.display = "block";
  }
};

showSearchBar = function () {
  if (selectedRegion == "Korea" && selectedSubRegion == "1000000000_Korea" && searchType == "local") {
    $("#unifiedSearchExample").html(tSafe("ui.search_example_korea_local", "예) 강남, 분당, 수지, 해운대"));
  } else {
    radioSelected = $('input[name="options"]:checked').val();
    if (radioSelected == "local") {
      $("#unifiedSearchExample").html(tSafe("ui.search_example_local", "예) 서초동, 래미안, 힐스테이트, 주공"));
    }
    if (radioSelected == "global") {
      $("#unifiedSearchExample").html(tSafe("ui.search_example_global", "예) 강남 래미안, 래미안 힐스테이트, 주공"));
    }
  }

  if (selectedMonth >= 202211) {
    showUnifiedSearchBar();
  } else {
    if (selectedSubRegion == "1000000000_Korea") {
      showRegionSearchBar();
    } else {
      showAptSearchBar();
    }
  }
};

/**
 * 2026-11-07: #baseModal 단지 상세 모달 핵심 섹션 이미지 캡처 및 저장
 * - 캡처 대상:
 *   1) #baseModal > div > div > div.modal-header (닫기 X 버튼 제외)
 *   2) #aptDetail > div:nth-child(3) > div.card-header (지역명 + Rank)
 *   3) #aptDetail > div:nth-child(3) > div:nth-child(2) (종합 점수 차트 또는 로그인 안내 영역)
 *   4) #aptDetail > div:nth-child(5) ~ div:nth-child(8) (주거, 교통, 인프라, 교육 평가 카드)
 * - 버튼 로딩: 확장 애니메이션 없이 카메라 버튼 제자리 스피너 회전
 */
async function captureBaseModalDetail(btnEl, event) {
  if (event) {
    event.stopPropagation();
    event.preventDefault();
  }
  if (!btnEl || btnEl.getAttribute("data-capturing") === "true") {
    return;
  }
  if (typeof html2canvas === "undefined") {
    alert("이미지 저장 라이브러리를 불러오는 중입니다. 잠시 후 다시 시도해 주세요.");
    return;
  }

  var liveModalContent = document.querySelector("#baseModal > div > div.modal-content") ||
                         document.querySelector("#baseModal .modal-content");
  var liveHeader = document.querySelector("#baseModal > div > div > div.modal-header") ||
                   document.querySelector("#baseModal .modal-header");
  var aptDetailEl = document.getElementById("aptDetail");

  if (!liveModalContent || !liveHeader || !aptDetailEl) {
    return;
  }

  var originalBtnHtml = btnEl.innerHTML;
  btnEl.setAttribute("data-capturing", "true");
  btnEl.classList.add("is-capturing");
  btnEl.innerHTML = '<div class="spinner-border spinner-border-sm base-modal-capture-spinner" role="status" aria-label="저장 중"></div>';

  var stageWrap = null;

  try {
    // 스피너가 화면에 즉시 렌더링되어 회전하도록 프레임 양보
    await new Promise(function (resolve) {
      window.requestAnimationFrame(function () {
        setTimeout(resolve, 45);
      });
    });

    if (typeof refreshDetailChartsWhenModalShown === "function") {
      refreshDetailChartsWhenModalShown();
    }

    var contentRect = liveModalContent.getBoundingClientRect();
    var contentWidth = Math.round(contentRect.width);
    if (!contentWidth || contentWidth < 260) {
      contentWidth = isMobile ? Math.min(window.innerWidth - 16, 480) : 498;
    }

    stageWrap = document.createElement("div");
    stageWrap.id = "baseModalCaptureStage";
    stageWrap.style.cssText =
      "position:fixed; left:-10000px; top:0; width:" + contentWidth + "px; " +
      "background-color:#eef2f6; z-index:-1; pointer-events:none; overflow:visible; box-sizing:border-box;";

    // #baseModal ID를 유지한 래퍼로 감싸 최신 #baseModal UI CSS(공유하기 헤더, 쿨그레이 배경, 3px 플랫 카드)가 100% 동일 적용되도록 보장
    var stageModalShell = document.createElement("div");
    stageModalShell.id = "baseModal";
    stageModalShell.className = "modal show";
    stageModalShell.style.cssText =
      "position:static; display:block; width:100%; height:auto; overflow:visible; background:transparent;";

    var stageContent = document.createElement("div");
    stageContent.className = "modal-content";
    stageContent.style.cssText =
      "width:100%; border:none; border-radius:0; box-shadow:none; background-color:#eef2f6; overflow:visible;";

    // 1. 모달 헤더 복제 (#baseModal > div > div > div.modal-header) 및 우측 닫기(X) 버튼 제거, 상단 라운딩 제거
    var clonedHeader = liveHeader.cloneNode(true);
    clonedHeader.querySelectorAll(".btn-close").forEach(function (closeBtn) {
      closeBtn.remove();
    });
    clonedHeader.style.borderRadius = "0";
    clonedHeader.style.borderTopLeftRadius = "0";
    clonedHeader.style.borderTopRightRadius = "0";
    stageContent.appendChild(clonedHeader);

    // 2. 본문 영역 생성
    var stageBody = document.createElement("div");
    stageBody.className = "modal-body";
    stageBody.style.cssText =
      "padding:10px 10px 4px 10px; overflow:visible; max-height:none; height:auto; background-color:#eef2f6;";

    var pendingImages = [];

    // 원본 Chart.js <canvas> 픽셀을 캡처 순간 3x 고해상도 <img>로 변환하여 복제본 빈 캔버스 및 저해상도 현상 원천 차단
    function replaceCanvasesWithImages(origRoot, cloneRoot) {
      if (!origRoot || !cloneRoot) return;
      cloneRoot.querySelectorAll(".detail-chart-loading").forEach(function (wrap) {
        wrap.classList.remove("is-chart-loading");
      });
      cloneRoot.querySelectorAll(".detail-chart-spinner").forEach(function (sp) {
        sp.remove();
      });

      var origCanvases = origRoot.querySelectorAll("canvas");
      var cloneCanvases = cloneRoot.querySelectorAll("canvas");
      for (var i = 0; i < origCanvases.length && i < cloneCanvases.length; i++) {
        var origC = origCanvases[i];
        var cloneC = cloneCanvases[i];
        cloneC.removeAttribute("id");
        if (origC.width > 0 && origC.height > 0) {
          var chartInst = (typeof Chart !== "undefined" && typeof Chart.getChart === "function") ? Chart.getChart(origC) : null;
          var prevDpr = null;
          var prevAnim = null;
          try {
            var cRect = origC.getBoundingClientRect();
            var cssW = cRect.width > 0 ? cRect.width : (origC.clientWidth || origC.width);
            var cssH = cRect.height > 0 ? cRect.height : (origC.clientHeight || origC.height);

            if (chartInst && chartInst.options) {
              prevDpr = chartInst.options.devicePixelRatio;
              prevAnim = chartInst.options.animation;
              chartInst.options.devicePixelRatio = Math.max(3, window.devicePixelRatio || 2);
              chartInst.options.animation = false;
              chartInst.resize();
            }

            var dataUrl = origC.toDataURL("image/png");
            if (dataUrl && dataUrl !== "data:,") {
              var img = document.createElement("img");
              img.src = dataUrl;
              img.style.cssText =
                "display:block; width:" + cssW + "px; height:" + cssH + "px; max-width:100%; margin:0 auto;";
              cloneC.parentNode.replaceChild(img, cloneC);
              pendingImages.push(
                new Promise(function (res) {
                  if (img.complete) {
                    res();
                  } else {
                    img.onload = res;
                    img.onerror = res;
                  }
                })
              );
            }
          } catch (cErr) {
            console.warn("차트 캔버스 복제 경고:", cErr);
          } finally {
            if (chartInst && chartInst.options) {
              try {
                chartInst.options.devicePixelRatio = prevDpr;
                chartInst.options.animation = prevAnim;
                chartInst.resize();
              } catch (_) {}
            }
          }
        }
      }
    }

    // 3. #aptDetail > div:nth-child(3) > div.card-header 및 div:nth-child(2) 복제
    var rankCard = aptDetailEl.querySelector(':scope > [data-capture-card="rank"]') ||
                   aptDetailEl.querySelector(":scope > div:nth-child(3)");
    if (rankCard) {
      var rankHeader = rankCard.querySelector(":scope > div.card-header");
      var rankSecond = rankCard.querySelector(":scope > div:nth-child(2)");
      if (rankHeader || rankSecond) {
        var clonedRankCard = rankCard.cloneNode(false);
        clonedRankCard.removeAttribute("id");
        if (rankHeader) {
          clonedRankCard.appendChild(rankHeader.cloneNode(true));
        }
        if (rankSecond) {
          var clonedRankSecond = rankSecond.cloneNode(true);
          replaceCanvasesWithImages(rankSecond, clonedRankSecond);
          clonedRankCard.appendChild(clonedRankSecond);
        }
        stageBody.appendChild(clonedRankCard);
      }
    }

    // 3-b. 리얼레이더맵 / 리얼Fly맵 좌우 분할 카드(#dualMapTestCard) 고해상도(3x) 대각선 Canvas 2D 합성 캡처
    // (html2canvas는 CSS clip-path: polygon을 미지원해 우측 #dual_fly_map_wrap 배경이 좌측 지도를 덮는 문제가 있으므로 좌/우 개별 캡처 후 Canvas clip()으로 정확히 합성)
    var liveDualMapCard = aptDetailEl.querySelector("#dualMapTestCard");
    var liveSplitBox = liveDualMapCard ? liveDualMapCard.querySelector("#dual_map_split_box") : null;
    var liveRadarHalf = liveSplitBox ? liveSplitBox.querySelector("#dual_radar_btn") : null;
    var liveFlyHalf = liveSplitBox ? liveSplitBox.querySelector("#dual_fly_map_wrap") : null;
    if (liveDualMapCard && liveSplitBox && liveRadarHalf && liveFlyHalf) {
      var splitRect = liveSplitBox.getBoundingClientRect();
      var splitW = Math.round(splitRect.width || liveSplitBox.clientWidth || 0);
      var splitH = Math.round(splitRect.height || liveSplitBox.clientHeight || 0);
      if (splitW >= 40 && splitH >= 40) {
        try {
          var dualScale = Math.max(3, window.devicePixelRatio || 2);
          var leftCanvas = await html2canvas(liveRadarHalf, {
            scale: dualScale,
            width: splitW,
            height: splitH,
            useCORS: true,
            allowTaint: false,
            backgroundColor: "#f1f5f9",
            logging: false,
            ignoreElements: function (el) {
              return !!(el && el.parentElement === liveRadarHalf && el.id !== "dual_radar_map");
            }
          });
          var rightCanvas = await html2canvas(liveFlyHalf, {
            scale: dualScale,
            width: splitW,
            height: splitH,
            useCORS: true,
            allowTaint: false,
            backgroundColor: "#e5ddd0",
            logging: false,
            ignoreElements: function (el) {
              return !!(el && el.parentElement === liveFlyHalf && el.id !== "dual_fly_preview_img");
            }
          });

          if (leftCanvas && rightCanvas && leftCanvas.width > 0 && rightCanvas.width > 0) {
            var compW = Math.round(splitW * dualScale);
            var compH = Math.round(splitH * dualScale);
            var compCanvas = document.createElement("canvas");
            compCanvas.width = compW;
            compCanvas.height = compH;
            var cctx = compCanvas.getContext("2d");

            // 좌측 영역 대각선 클리핑 (0,0 -> 56%,0 -> 44%,100% -> 0,100%)
            cctx.save();
            cctx.beginPath();
            cctx.moveTo(0, 0);
            cctx.lineTo(compW * 0.56, 0);
            cctx.lineTo(compW * 0.44, compH);
            cctx.lineTo(0, compH);
            cctx.closePath();
            cctx.clip();
            cctx.drawImage(leftCanvas, 0, 0, compW, compH);
            cctx.restore();

            // 우측 영역 대각선 클리핑 (56%,0 -> 100%,0 -> 100%,100% -> 44%,100%)
            cctx.save();
            cctx.beginPath();
            cctx.moveTo(compW * 0.56, 0);
            cctx.lineTo(compW, 0);
            cctx.lineTo(compW, compH);
            cctx.lineTo(compW * 0.44, compH);
            cctx.closePath();
            cctx.clip();
            cctx.drawImage(rightCanvas, 0, 0, compW, compH);
            cctx.restore();

            // 중앙 흰색 대각선 구분선
            cctx.save();
            cctx.beginPath();
            cctx.moveTo(compW * 0.56, 0);
            cctx.lineTo(compW * 0.44, compH);
            cctx.strokeStyle = "rgba(255, 255, 255, 0.94)";
            cctx.lineWidth = 2.5 * dualScale;
            cctx.stroke();
            cctx.restore();

            var dualDataUrl = compCanvas.toDataURL("image/png");
            if (dualDataUrl && dualDataUrl !== "data:,") {
              // 2026-12-26: 스냅샷에서는 리얼레이더맵/리얼Fly맵 뱃지 및 하단 설명 텍스트 제외하고 순수 지도/3D 이미지만 깔끔하게 포함
              var dualWrapCard = document.createElement("div");
              dualWrapCard.className = "card";
              dualWrapCard.style.cssText = "overflow:hidden; padding:0;";
              var dualImg = document.createElement("img");
              dualImg.src = dualDataUrl;
              dualImg.style.cssText = "display:block; width:100%; height:" + splitH + "px; object-fit:cover;";
              dualWrapCard.appendChild(dualImg);
              pendingImages.push(new Promise(function (res) {
                if (dualImg.complete) res();
                else { dualImg.onload = res; dualImg.onerror = res; }
              }));
              stageBody.appendChild(dualWrapCard);
            }
          }
        } catch (dualErr) {
          console.warn("리얼레이더맵/리얼Fly맵 카드 캡처 경고:", dualErr);
        }
      }
    }

    // 4. 입지 평가 카드 복제 (#aptDetail > div:nth-child(5) ~ div:nth-child(8): 주거, 교통, 인프라, 교육)
    var evalCards = Array.prototype.slice.call(
      aptDetailEl.querySelectorAll(':scope > [data-capture-card="eval"]')
    );
    if (evalCards.length === 0) {
      [5, 6, 7, 8].forEach(function (nth) {
        var fallbackCard = aptDetailEl.querySelector(":scope > div:nth-child(" + nth + ")");
        if (fallbackCard) evalCards.push(fallbackCard);
      });
    }

    evalCards.forEach(function (origCard, idx) {
      var clonedCard = origCard.cloneNode(true);
      replaceCanvasesWithImages(origCard, clonedCard);

      // 주거 카드 내 평형/관리비 테이블 스크롤 제한 해제하여 전체 행 깔끔하게 노출
      clonedCard.querySelectorAll(".table-responsive").forEach(function (tblWrap) {
        tblWrap.style.maxHeight = "none";
        tblWrap.style.overflow = "visible";
        tblWrap.style.overflowY = "visible";
      });
      clonedCard.querySelectorAll(".table-striped").forEach(function (tbl) {
        tbl.style.maxHeight = "none";
      });
      clonedCard.querySelectorAll("thead").forEach(function (th) {
        th.style.position = "static";
      });

      if (idx === evalCards.length - 1) {
        clonedCard.style.marginBottom = "4px";
      }
      stageBody.appendChild(clonedCard);
    });

    stageContent.appendChild(stageBody);
    stageModalShell.appendChild(stageContent);
    stageWrap.appendChild(stageModalShell);
    document.body.appendChild(stageWrap);

    if (pendingImages.length > 0) {
      await Promise.all(pendingImages);
    }

    var captureW = Math.max(Math.ceil(stageWrap.offsetWidth), 1);
    var captureH = Math.max(Math.ceil(stageWrap.offsetHeight), 1);

    // 모바일/고해상도 환경 메모리 한계(16MP) 안전 범위 내 고해상도 스케일 산정
    var maxCanvasDim = 14000;
    var maxCanvasArea = 16000000;
    var baseScale = Math.min(Math.max(window.devicePixelRatio || 2, 2.5), 3);
    var scaleByDim = Math.min(maxCanvasDim / captureW, maxCanvasDim / captureH);
    var scaleByArea = Math.sqrt(maxCanvasArea / (captureW * captureH));
    var captureScale = Math.max(1, Math.min(baseScale, scaleByDim, scaleByArea));

    var capturedCanvas = await html2canvas(stageWrap, {
      scale: captureScale,
      width: captureW,
      height: captureH,
      windowWidth: Math.max(window.innerWidth || captureW, captureW),
      windowHeight: captureH,
      x: 0,
      y: 0,
      scrollX: 0,
      scrollY: 0,
      useCORS: true,
      allowTaint: false,
      backgroundColor: "#eef2f6",
      logging: false,
      ignoreElements: function (el) {
        if (!el) return false;
        if (el === stageWrap || stageWrap.contains(el) || el.contains(stageWrap)) {
          return false;
        }
        var tag = el.tagName;
        if (tag === "STYLE" || tag === "LINK" || tag === "HEAD") {
          return false;
        }
        // 배경 네이버 지도(#dataMap) 및 단지 리스트(#dataList) 등 무거운 형제 DOM 전체 스킵
        if (el.parentElement === document.body) {
          return true;
        }
        return false;
      }
    });

    if (!capturedCanvas || capturedCanvas.width <= 0 || capturedCanvas.height <= 0) {
      throw new Error("캡처 캔버스 생성 실패");
    }

    // 5. 리얼랭커스 상/하단 워터마크 합성 (price/index.html 및 radarMap.html 동일 규격)
    var now = new Date();
    var pad2 = function (n) { return String(n).padStart(2, "0"); };
    var yyyy = String(now.getFullYear());
    var mm = pad2(now.getMonth() + 1);
    var dd = pad2(now.getDate());
    var hh = pad2(now.getHours());
    var mi = pad2(now.getMinutes());
    var ss = pad2(now.getSeconds());
    var captureDateTimeStr = yyyy + ". " + mm + ". " + dd + ". " + hh + ":" + mi + ":" + ss;

    var realScale = (capturedCanvas.width / captureW) || captureScale;
    var headerHeight = Math.round(32 * realScale);
    var footerHeight = Math.round(36 * realScale);

    var finalCanvas = document.createElement("canvas");
    finalCanvas.width = capturedCanvas.width;
    finalCanvas.height = capturedCanvas.height + headerHeight + footerHeight;

    var ctx = finalCanvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);

    var padX = 10 * realScale;
    var isEnPage = (typeof currentLang !== "undefined" && currentLang === "en") ||
                   window.location.pathname.indexOf("/en/") !== -1;

    // 상단 타이틀 바
    var headerTitle = isEnPage
      ? (yyyy + "-" + mm + "-" + dd + " Complex Location Analysis | RealRankus")
      : (yyyy + "년 " + mm + "월 " + dd + "일 단지 입지 분석 | 리얼랭커스");
    ctx.font = "600 " + (11.5 * realScale) + 'px "Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = "#64748b";
    ctx.textBaseline = "top";
    ctx.fillText(headerTitle, padX, 10 * realScale);

    ctx.beginPath();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1 * realScale;
    ctx.moveTo(0, headerHeight - 0.5 * realScale);
    ctx.lineTo(finalCanvas.width, headerHeight - 0.5 * realScale);
    ctx.stroke();

    // 본문 캡처 이미지 배치
    ctx.drawImage(capturedCanvas, 0, headerHeight);

    // 하단 점선 구분선
    var lineY = headerHeight + capturedCanvas.height + 2 * realScale;
    ctx.beginPath();
    ctx.setLineDash([4 * realScale, 3 * realScale]);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1 * realScale;
    ctx.moveTo(padX, lineY);
    ctx.lineTo(finalCanvas.width - padX, lineY);
    ctx.stroke();
    ctx.setLineDash([]);

    // 하단 좌측 캡처 시각
    ctx.font = (8 * realScale) + 'px "Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = "#94a3b8";
    ctx.textBaseline = "top";
    ctx.fillText("Captured at", padX, lineY + 7 * realScale);
    ctx.fillText(captureDateTimeStr, padX, lineY + 17 * realScale);

    // 하단 우측 브랜드 워터마크
    var brandLabel = isEnPage ? "RealRankus" : "리얼랭커스";
    var fontBrand = "bold " + (11 * realScale) + 'px "Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    var fontSep = (10 * realScale) + 'px "Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    var fontDomain = (11 * realScale) + 'px "Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

    ctx.font = fontDomain;
    var domainWidth = ctx.measureText("realrankus.com").width;
    ctx.font = fontSep;
    var sepWidth = ctx.measureText("|").width;
    ctx.font = fontBrand;
    var brandWidth = ctx.measureText(brandLabel).width;

    var totalRightWidth = brandWidth + (4 * realScale) + sepWidth + (4 * realScale) + domainWidth;
    var rightStartX = finalCanvas.width - padX - totalRightWidth;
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

    var rawAptName = (typeof current_apt_name === "string" && current_apt_name) ||
                     (typeof detail_complex === "string" && detail_complex) ||
                     ((liveHeader.querySelector(".popupTitle h1") || liveHeader.querySelector(".popupTitle") || {}).textContent) ||
                     "단지";
    var safeAptName = String(rawAptName).trim().replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, "_");
    var filename = "리얼랭커스_" + safeAptName + "_입지분석_" + yyyy + mm + dd + "_" + hh + mi + ss + ".png";

    var base64Data = finalCanvas.toDataURL("image/png");
    if (!base64Data || base64Data.length < 200 || base64Data === "data:,") {
      throw new Error("빈 이미지 데이터 생성");
    }

    if (window.Android && typeof window.Android.downloadImage === "function") {
      window.Android.downloadImage(base64Data, filename);
    } else {
      var link = document.createElement("a");
      link.download = filename;
      link.href = base64Data;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  } catch (err) {
    console.error("#baseModal 입지분석 이미지 캡처 실패:", err);
    alert("이미지 저장 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
  } finally {
    if (stageWrap && stageWrap.parentNode) {
      stageWrap.parentNode.removeChild(stageWrap);
    }
    btnEl.innerHTML = originalBtnHtml;
    btnEl.classList.remove("is-capturing");
    btnEl.removeAttribute("data-capturing");
  }
}

window.captureBaseModalDetail = captureBaseModalDetail;


// 2026-12-07: 메인 초기 화면 AI 가격예측 슬림 프로모션 배너 핸들러
function triggerPredPromoSearch() {
  if (window.RRAnalytics) window.RRAnalytics.trackFunnel("pred_promo_banner_click");
  if (typeof showUnifiedAptSearchBar === "function") {
    showUnifiedAptSearchBar();
  } else if (typeof showAptSearchBar === "function") {
    showAptSearchBar();
  }
  if (typeof toastr !== "undefined") {
    toastr.info(
      typeof isEn !== "undefined" && isEn
        ? "Search any apartment to check its 1-year AI price forecast!"
        : "궁금한 아파트를 검색해 AI 1년 뒤 가격예측을 확인해 보세요!"
    );
  }
}

// 목록(#dataList) 렌더링이 끝난 뒤에 함께 노출해 레이아웃 이동을 막는다.
// 프로모션 배너가 보이는 동안에는 같은 자리의 파트너 광고(.partBox)를 숨기고, 배너를 닫으면 광고를 보여 준다.
function revealPredPromoStrip() {
  var el = document.getElementById("rrPredPromoStrip");
  if (!el) return;
  el.classList.add("is-ready");
  if (el.style.display !== "none") {
    var wrapper = document.getElementById("dataList_wrapper");
    if (wrapper) wrapper.classList.add("has-pred-promo");
  }
}

function dismissPredPromoStrip(ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  var el = document.getElementById("rrPredPromoStrip");
  if (el) el.style.display = "none";
  var wrapper = document.getElementById("dataList_wrapper");
  if (wrapper) wrapper.classList.remove("has-pred-promo");
  try { sessionStorage.setItem("rr_pred_promo_closed", "1"); } catch (e) {}
  // 광고 데이터가 목록 렌더링보다 늦게 로드돼 광고가 없던 경우, 목록 맨 위에 광고를 넣는다.
  if (!document.querySelector("#dataList > .partBox") && typeof show_partnership === "function") {
    try {
      show_partnership();
      $("#dataList > .partBox").prependTo("#dataList");
    } catch (e) {
      console.warn("show_partnership skipped:", e);
    }
  }
}

document.addEventListener("DOMContentLoaded", function () {
  try {
    if (sessionStorage.getItem("rr_pred_promo_closed") === "1") {
      var el = document.getElementById("rrPredPromoStrip");
      if (el) el.style.display = "none";
    }
  } catch (e) {}
});

// 2026-12-24: #baseModal 단지 상세 공유하기 — 1200x630 동적 OG 카드 생성 + 썸네일 생성 중 Pill 모션 + /a/{id} 단축 링크
function startBaseModalSharePill(btnEl, isEn) {
  if (!btnEl) return { set: function () {}, finish: function (cb) { if (cb) cb(); } };
  if (btnEl.getAttribute("data-sharing") === "1") return null;
  btnEl.setAttribute("data-sharing", "1");
  var pill = document.createElement("div");
  pill.className = "rrBaseSharePill";
  pill.innerHTML =
    "<div class='spinner-border spinner-border-sm' role='status'></div>" +
    "<span>" + (isEn ? "Creating card" : "썸네일 생성 중") + " (<span class='rrBaseSharePillPct'>10%</span>)</span>";
  btnEl.appendChild(pill);
  void pill.offsetWidth;
  pill.classList.add("is-expanded");

  var pct = 10;
  var pctEl = pill.querySelector(".rrBaseSharePillPct");
  var timer = setInterval(function () {
    if (pct < 88) {
      pct += Math.max(2, Math.round((88 - pct) * 0.18));
      if (pctEl) pctEl.textContent = pct + "%";
    }
  }, 130);

  return {
    set: function (v) {
      if (v > pct) {
        pct = Math.min(99, Math.round(v));
        if (pctEl) pctEl.textContent = pct + "%";
      }
    },
    finish: function (cb) {
      clearInterval(timer);
      if (pctEl) pctEl.textContent = "100%";
      setTimeout(function () {
        pill.classList.remove("is-expanded");
        setTimeout(function () {
          if (pill.parentNode) pill.parentNode.removeChild(pill);
          btnEl.removeAttribute("data-sharing");
          if (typeof cb === "function") cb();
        }, 210);
      }, 170);
    }
  };
}

function buildBaseModalAptOgBlob(ctx) {
  return new Promise(function (resolve) {
    try {
      var W = 1200, H = 630;
      var canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      var c = canvas.getContext("2d");
      var FONT = "'Pretendard Variable','Pretendard','Noto Sans KR','Malgun Gothic',sans-serif";
      var en = !!ctx.isEn;

      function rrect(x, y, w, h, r) {
        var rad = Math.max(0, Math.min(r, w / 2, h / 2));
        c.beginPath();
        c.moveTo(x + rad, y);
        c.lineTo(x + w - rad, y);
        c.quadraticCurveTo(x + w, y, x + w, y + rad);
        c.lineTo(x + w, y + h - rad);
        c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
        c.lineTo(x + rad, y + h);
        c.quadraticCurveTo(x, y + h, x, y + h - rad);
        c.lineTo(x, y + rad);
        c.quadraticCurveTo(x, y, x + rad, y);
        c.closePath();
      }

      // Outer background
      c.fillStyle = "#f1f5f9";
      c.fillRect(0, 0, W, H);

      // Main white card
      rrect(28, 28, W - 56, H - 56, 24);
      c.fillStyle = "#ffffff";
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = "#e2e8f0";
      c.stroke();

      // Top brand accent bar
      c.save();
      rrect(28, 28, W - 56, H - 56, 24);
      c.clip();
      var barGrad = c.createLinearGradient(28, 28, W - 28, 28);
      barGrad.addColorStop(0, "#0f172a");
      barGrad.addColorStop(0.55, "#312e81");
      barGrad.addColorStop(1, "#e43b46");
      c.fillStyle = barGrad;
      c.fillRect(28, 28, W - 56, 10);
      c.restore();

      // Region badge
      var regText = String(ctx.regionLabel || (en ? "RealRankus" : "리얼랭커스"));
      c.font = "700 18px " + FONT;
      var regW = Math.min(460, c.measureText(regText).width + 38);
      rrect(64, 68, regW, 38, 19);
      c.fillStyle = "#eef2ff";
      c.fill();
      c.fillStyle = "#312e81";
      c.fillText(regText, 83, 93);

      // Brand label top-right
      c.textAlign = "right";
      c.font = "800 20px " + FONT;
      c.fillStyle = "#e43b46";
      c.fillText("REALRANKUS", W - 64, 94);
      c.textAlign = "left";

      // Complex Name
      var nameStr = String(ctx.aptName || "");
      c.font = "800 44px " + FONT;
      while (nameStr.length > 4 && c.measureText(nameStr).width > 640) {
        nameStr = nameStr.slice(0, -1);
      }
      if (nameStr !== String(ctx.aptName || "")) nameStr += "...";
      c.fillStyle = "#0f172a";
      c.fillText(nameStr, 64, 162);

      // Meta subtitle (years / households / parking)
      var metaParts = [];
      if (ctx.aptType === "재건축") {
        metaParts.push(en ? (ctx.aptDuration + " yrs (Reconstruction)") : (ctx.aptDuration + "년차 (재건축)"));
      } else if (ctx.aptType === "분양권") {
        metaParts.push(en ? "Presale" : "분양권");
      } else if (ctx.aptDuration != null && ctx.aptDuration !== "") {
        metaParts.push(en ? (ctx.aptDuration + " yrs") : (ctx.aptDuration + "년차"));
      }
      if (ctx.houseNum) {
        metaParts.push(Number(ctx.houseNum).toLocaleString() + (en ? " households" : "세대"));
      }
      if (ctx.parking && ctx.parking !== "NA" && ctx.parking !== "-") {
        metaParts.push((en ? "Parking " : "주차 ") + ctx.parking);
      }
      c.font = "600 21px " + FONT;
      c.fillStyle = "#475569";
      c.fillText(metaParts.join("  /  "), 64, 206);

      // Left column: Rank only card (no total score)
      var grade = String(ctx.complexGrade || "B");
      var gradeTier = grade.charAt(0).toUpperCase();
      var gradeBg = gradeTier === "S" ? "#a70000" : (gradeTier === "A" ? "#e43b46" : (gradeTier === "B" ? "#2563eb" : "#475569"));
      rrect(64, 240, 510, 140, 18);
      c.fillStyle = "#f8fafc";
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = "#e2e8f0";
      c.stroke();

      rrect(86, 266, 126, 88, 16);
      c.fillStyle = gradeBg;
      c.fill();
      c.textAlign = "center";
      c.fillStyle = "rgba(255,255,255,0.85)";
      c.font = "700 15px " + FONT;
      c.fillText("RANK", 149, 294);
      c.fillStyle = "#ffffff";
      c.font = "900 42px " + FONT;
      c.fillText(grade, 149, 340);
      c.textAlign = "left";

      c.fillStyle = "#64748b";
      c.font = "700 17px " + FONT;
      c.fillText(en ? ("Location Rank (" + (ctx.sortName || "Balanced") + ")") : ("종합 입지 등급 (" + (ctx.sortName || "균형잡힌") + ")"), 234, 298);
      c.fillStyle = "#0f172a";
      c.font = "900 44px " + FONT;
      c.fillText("Rank " + grade, 234, 346);

      // Left bottom: Recent Sales box
      rrect(64, 400, 510, 118, 18);
      c.fillStyle = "#fff1f2";
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = "#fecdd3";
      c.stroke();

      c.fillStyle = "#be123c";
      c.font = "700 17px " + FONT;
      c.fillText(en ? "Recent Transaction" : "최근 실거래가", 88, 434);
      if (ctx.lastSalesPrice) {
        c.fillStyle = "#0f172a";
        c.font = "800 32px " + FONT;
        c.fillText(ctx.lastSalesPrice, 88, 480);
        c.fillStyle = "#475569";
        c.font = "600 19px " + FONT;
        var salesSub = [ctx.lastSalesArea, ctx.lastSalesDate].filter(Boolean).join(" / ");
        c.fillText(salesSub, 88 + c.measureText(ctx.lastSalesPrice).width + 18, 478);
      } else {
        c.fillStyle = "#64748b";
        c.font = "700 22px " + FONT;
        c.fillText(en ? "No recent transaction data" : "최근 실거래 정보 없음", 88, 478);
      }

      // Right column: 4 Pillar Scores
      rrect(604, 240, 532, 278, 18);
      c.fillStyle = "#f8fafc";
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = "#e2e8f0";
      c.stroke();

      c.fillStyle = "#0f172a";
      c.font = "800 20px " + FONT;
      c.fillText(en ? "4 Core Location Pillars" : "4대 입지 분석 점수", 632, 282);

      var pillars = [
        { label: en ? "Living" : "주거", val: ctx.livingScore, color: "#e43b46" },
        { label: en ? "Transit" : "교통", val: ctx.transportScore, color: "#4f46e5" },
        { label: en ? "Infra" : "인프라", val: ctx.infraScore, color: "#0ea5e9" },
        { label: en ? "Education" : "교육", val: ctx.eduScore, color: "#10b981" }
      ];
      for (var p = 0; p < pillars.length; p++) {
        var py = 324 + p * 48;
        var pv = Math.max(0, Math.min(100, Number(pillars[p].val) || 0));
        c.fillStyle = "#334155";
        c.font = "700 18px " + FONT;
        c.fillText(pillars[p].label, 632, py + 18);

        var bx = 716, bw = 318, bh = 16;
        rrect(bx, py + 4, bw, bh, 8);
        c.fillStyle = "#e2e8f0";
        c.fill();

        if (pv > 0) {
          rrect(bx, py + 4, Math.max(16, (bw * pv) / 100), bh, 8);
          c.fillStyle = pillars[p].color;
          c.fill();
        }

        c.textAlign = "right";
        c.fillStyle = "#0f172a";
        c.font = "800 19px " + FONT;
        c.fillText(pv > 0 ? pv.toFixed(1) : "-", 1106, py + 18);
        c.textAlign = "left";
      }

      // Footer
      c.fillStyle = "#94a3b8";
      c.font = "600 16px " + FONT;
      c.fillText(
        en
          ? "www.realrankus.com  /  Living, Transit, Infra, Education Apartment Analysis"
          : "www.realrankus.com  /  주거, 교통, 인프라, 교육 아파트 입지분석",
        64,
        H - 54
      );

      canvas.toBlob(function (blob) { resolve(blob || null); }, "image/jpeg", 0.88);
    } catch (e) {
      console.warn("[BaseModalShare] OG canvas failed:", e);
      resolve(null);
    }
  });
}

var _isBaseModalSharing = false;
async function shareBaseModalComplex(btnEl, ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  var ctx = window.__currentBaseModalShareCtx;
  if (!ctx) {
    if (typeof share === "function") share(shareTitle, shareText, shareURL);
    return;
  }
  if (_isBaseModalSharing) return;
  var targetBtn = btnEl || document.getElementById("btnShareBaseModal");
  var loader = startBaseModalSharePill(targetBtn, !!ctx.isEn);
  if (!loader) return;
  _isBaseModalSharing = true;

  await new Promise(function (resolve) {
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        setTimeout(resolve, 40);
      });
    });
  });

  var finalUrl = ctx.shareURL;
  var finalImageUrl = "";
  var ogTitle = ctx.aptName + " (" + ctx.regionLabel + " Rank " + ctx.complexGrade + ")";
  var ogDesc = ctx.regionLabel + " " + ctx.aptName + (ctx.lastSalesPrice ? (" / 최근 실거래 " + ctx.lastSalesPrice) : "") + " - 리얼랭커스";

  try {
    loader.set(36);
    var blob = await buildBaseModalAptOgBlob(ctx);
    loader.set(68);
    if (window.RRShareHub && typeof window.RRShareHub.upload === "function") {
      var uploaded = await window.RRShareHub.upload({
        type: "apt",
        title: ogTitle,
        description: ogDesc,
        lang: ctx.isEn ? "en" : "ko",
        payload: {
          reg: ctx.reg,
          sub: ctx.sub,
          mon: ctx.mon,
          complex: ctx.complexIdx,
          code: ctx.searchCode
        },
        imageBlob: blob,
        fallbackUrl: ctx.shareURL
      });
      if (uploaded && uploaded.shareUrl) finalUrl = uploaded.shareUrl;
      if (uploaded && uploaded.imageUrl) finalImageUrl = uploaded.imageUrl;
    }
    loader.set(95);
  } catch (e) {
    console.warn("[BaseModalShare] upload failed:", e);
  }

  var updatedText = String(ctx.shareText || "");
  if (ctx.shareURL && finalUrl && finalUrl !== ctx.shareURL) {
    updatedText = updatedText.replace(ctx.shareURL, finalUrl);
  }

  loader.finish(function () {
    _isBaseModalSharing = false;
    if (window.RRShareHub && typeof window.RRShareHub.openSheet === "function") {
      window.RRShareHub.track("apt_short");
      window.RRShareHub.openSheet({
        title: ctx.shareTitle,
        text: updatedText,
        url: finalUrl,
        imageUrl: finalImageUrl,
        en: !!ctx.isEn
      });
    } else if (typeof share === "function") {
      share(ctx.shareTitle, updatedText, finalUrl);
    }
  });
}

// 2026-12-26: 마스터 계정 전용 일반유저 테스트 모드 전환 유틸리티 (공지사항 모달 하단 버튼 전용)
window.isRealRankusMasterActual = function () {
  try {
    var host = (window.location && window.location.hostname ? window.location.hostname : "").toLowerCase();
    if (host === "localhost" || host === "127.0.0.1") {
      return true;
    }
    var user = (typeof firebase !== "undefined" && firebase.auth) ? firebase.auth().currentUser : null;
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
    var masterUids = ["HbfdqhikSZfwzW44MO7Mzng8Fsi2"];
    var masterEmails = ["aptranking@gmail.com", "anitooni@gmail.com", "anitooni82@naver.com"];
    if (uid && masterUids.indexOf(uid) !== -1) return true;
    if (email && masterEmails.indexOf(email) !== -1) return true;
  } catch (e) {}
  return false;
};

window.isRealRankusTestUserMode = function () {
  try {
    if (!window.isRealRankusMasterActual()) return false;
    return localStorage.getItem("rr_master_as_normal_user") === "1";
  } catch (e) {
    return false;
  }
};

window.toggleRealRankusMasterTestMode = function () {
  if (!window.isRealRankusMasterActual()) return;
  try {
    var nextTestMode = localStorage.getItem("rr_master_as_normal_user") !== "1";
    if (nextTestMode) {
      localStorage.setItem("rr_master_as_normal_user", "1");
    } else {
      localStorage.removeItem("rr_master_as_normal_user");
    }
  } catch (e) {}
  window.location.reload();
};

// 2026-12-27: 2줄 슬림 방문+좋아요 카드의 우측 총 좋아요 수 실시간 합산 동기화
var _rrLikeTotalObserver = null;
function initBaseModalVisitLikeTotal(searchCode) {
  if (_rrLikeTotalObserver) {
    try { _rrLikeTotalObserver.disconnect(); } catch (e) {}
    _rrLikeTotalObserver = null;
  }
  var gridEl = document.querySelector("#aptDetail .vl-slim-grid");
  var totalEl = document.getElementById("complex_like_total_" + searchCode);
  if (!gridEl || !totalEl) return;

  function syncTotal() {
    var numEls = gridEl.querySelectorAll("[id^='complex_like_num_']");
    var sum = 0;
    var hasValid = false;
    for (var i = 0; i < numEls.length; i++) {
      var raw = String(numEls[i].textContent || "").replace(/,/g, "").trim();
      var n = parseInt(raw, 10);
      if (!isNaN(n)) {
        sum += n;
        hasValid = true;
      }
    }
    totalEl.textContent = hasValid ? sum.toLocaleString() : "-";
  }

  syncTotal();
  if (typeof MutationObserver !== "undefined") {
    _rrLikeTotalObserver = new MutationObserver(syncTotal);
    _rrLikeTotalObserver.observe(gridEl, { childList: true, subtree: true, characterData: true });
  }
}

// 2026-12-27: #baseModal 타이틀 하단 고정 스파이스크롤 바 (1안: 화이트 배경 + 레드 언더라인)
var _rrSpyScrollHandler = null;
function initBaseModalSpyScroll(isEnMode) {
  var spyBar = document.getElementById("baseModalSpyBar");
  var bodyEl = document.getElementById("aptDetail");
  if (!spyBar || !bodyEl) return;

  if (_rrSpyScrollHandler) {
    bodyEl.removeEventListener("scroll", _rrSpyScrollHandler);
    _rrSpyScrollHandler = null;
  }

  var sections = [];
  function pushSection(key, label, el) {
    if (!el) return;
    var card = el.classList && el.classList.contains("card") ? el : el.closest(".card");
    if (!card) return;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].el === card) return;
    }
    sections.push({ key: key, label: label, el: card });
  }

  pushSection("rank", isEnMode ? "#Summary" : "#종합", bodyEl.querySelector('[data-capture-card="rank"]'));
  pushSection("living", isEnMode ? "#Living" : "#주거", bodyEl.querySelector("#popLiving"));
  pushSection("trans", isEnMode ? "#Transit" : "#교통", bodyEl.querySelector("#popTransport"));
  pushSection("infra", isEnMode ? "#Infra" : "#인프라", bodyEl.querySelector("#popInfra"));

  var eduCards = bodyEl.querySelectorAll('#popEducation');
  if (eduCards.length > 0) {
    for (var eIdx = 0; eIdx < eduCards.length; eIdx++) {
      var eCard = eduCards[eIdx].closest(".card");
      if (!eCard) continue;
      if (eCard.querySelector(".fa-graduation-cap")) {
        pushSection("edu", isEnMode ? "#Edu" : "#교육", eCard);
      } else if (eCard.querySelector(".realPriceHeaderRow")) {
        pushSection("price", isEnMode ? "#Price" : "#실거래", eCard);
      }
    }
  }
  pushSection("history", isEnMode ? "#Trend" : "#매매변동", bodyEl.querySelector("#price_sDate") || bodyEl.querySelector(".priceGraph"));

  if (sections.length < 2) {
    spyBar.style.display = "none";
    spyBar.innerHTML = "";
    return;
  }

  spyBar.innerHTML = sections.map(function (sec, idx) {
    return "<button type='button' class='base-modal-spy-item" + (idx === 0 ? " is-active" : "") + "' data-spy-key='" + sec.key + "'>" + sec.label + "</button>";
  }).join("");
  spyBar.style.display = "flex";
  spyBar.scrollLeft = 0;

  var btns = Array.prototype.slice.call(spyBar.querySelectorAll(".base-modal-spy-item"));
  var activeKey = sections[0].key;
  var lockUntil = 0;

  function setActive(key, centerBtn) {
    if (activeKey === key && !centerBtn) return;
    activeKey = key;
    for (var i = 0; i < btns.length; i++) {
      var isAct = btns[i].getAttribute("data-spy-key") === key;
      btns[i].classList.toggle("is-active", isAct);
      if (isAct && centerBtn) {
        try {
          btns[i].scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        } catch (e) {}
      }
    }
  }

  btns.forEach(function (btn, idx) {
    btn.addEventListener("click", function () {
      var target = sections[idx] && sections[idx].el;
      if (!target) return;
      lockUntil = Date.now() + 550;
      setActive(sections[idx].key, true);
      var targetTop = Math.max(0, target.offsetTop - 8);
      try {
        bodyEl.scrollTo({ top: targetTop, behavior: "smooth" });
      } catch (e) {
        bodyEl.scrollTop = targetTop;
      }
    });
  });

  var ticking = false;
  _rrSpyScrollHandler = function () {
    if (Date.now() < lockUntil || ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      var scrollTop = bodyEl.scrollTop;
      var maxScroll = bodyEl.scrollHeight - bodyEl.clientHeight;
      var currentKey = sections[0].key;
      if (maxScroll > 20 && scrollTop >= maxScroll - 16) {
        currentKey = sections[sections.length - 1].key;
      } else {
        var pivot = scrollTop + 42;
        for (var i = 0; i < sections.length; i++) {
          if (sections[i].el.offsetTop <= pivot) {
            currentKey = sections[i].key;
          }
        }
      }
      if (currentKey !== activeKey) {
        setActive(currentKey, true);
      }
    });
  };

  bodyEl.addEventListener("scroll", _rrSpyScrollHandler, { passive: true });
}
