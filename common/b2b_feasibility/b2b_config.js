/**
 * RealRankus B2B 분양성 검토 공용 설정 (Doosan E&C / KT Estate 공통)
 * - 05_BIZ_valuation_Doosan.py 로직 기반 기본 가중치 / 세부 기준 / 5종 프리셋 정의
 */
(function (root) {
  "use strict";

  var B2BConfig = {
    MANIFEST_URL: "../biz/b2b_manifest.json",
    DATA_URL: "../biz/BIZ_Valuated_202610.json",
    ADDON_URL: "../biz/B2B_Addon_202610.json",
    CURRENT_MONTH: "202612",
    DATA_BASE_YEAR: 2026,
    UPDATE_DATE: "2026-12-02",
    DATA_BASE_LABEL: "2026년 10월 데이터 기준",
    AI_WORKER_URL: "https://realrankus-ai-diagnosis.anitooni.workers.dev/api/b2b-feasibility-summary",
    AI_PDF_REPORT_URL: "https://realrankus-ai-diagnosis.anitooni.workers.dev/api/b2b-pdf-report",

    METRIC_META: [
      { key: "pop", label: "인구", shortLabel: "인구", color: "#0C4EA2", source: "행정안전부" },
      { key: "years", label: "주택노후도", shortLabel: "노후도", color: "#475569", source: "네이버 부동산 / 건축물대장" },
      { key: "sales_rate", label: "매매가 모멘텀", shortLabel: "매매", color: "#1D4ED8", source: "한국부동산원" },
      { key: "rent_rate", label: "전세가 모멘텀", shortLabel: "전세", color: "#0F766E", source: "한국부동산원" },
      { key: "deal", label: "거래량", shortLabel: "거래량", color: "#0369A1", source: "한국부동산원" },
      { key: "enter_volume", label: "공급물량", shortLabel: "공급", color: "#7C3AED", source: "아실 / 부동산R114 / 한국부동산원" },
      { key: "non_sales", label: "미분양", shortLabel: "미분양", color: "#E11D48", source: "한국부동산원" },
      { key: "PIRBP", label: "PIR / K-HAI", shortLabel: "PIR/부담", color: "#D97706", source: "주택금융통계시스템" }
    ],

    DEFAULT_WEIGHTS: {
      pop: 10,
      years: 10,
      sales_rate: 12,
      rent_rate: 12,
      deal: 12,
      enter_volume: 20,
      non_sales: 10,
      PIRBP: 14
    },

    DEFAULT_ENABLED: {
      pop: true,
      years: true,
      sales_rate: true,
      rent_rate: true,
      deal: true,
      enter_volume: true,
      non_sales: true,
      PIRBP: true
    },

    DEFAULT_REGULATION: {
      enabled: false,  // 규제지역 총점 감점 ON/OFF (기본 OFF)
      speculative: 15, // 투기과열지구 감점(%)
      adjusted: 10,    // 조정대상지역 감점(%)
      priceCap: 0,     // 분양가상한제 감점(%)
      landPermit: 0    // 토지거래허가/고분양가심사 감점(%)
    },

    DEFAULT_THRESHOLDS: {
      // 1. 인구
      popMin: 50000,
      popBase: 100000,
      popMax: 200000,
      popRatePeriod: "3y",     // "1y" | "3y" | "5y"
      popRateMultiplier: 5,

      // 2. 주택노후도
      yearsBase: 15,           // 평균연차 15년 = 50점
      yearsSlope: 10 / 3,      // 30년 = 100점, 0년 = 0점

      // 3 & 4. 매매/전세 모멘텀
      pricePeriod: "3m",       // "3m" | "6m" | "1y"
      priceNeutralBand: 0.03,
      priceSensitivity: 10,

      // 5. 거래량
      dealNeutralBand: 5,      // ±5%
      dealMinAvgCutoff: 30,    // 평균 30건 이하 0점

      // 6. 공급물량
      supplyProperRate: 0.5,   // 인구 × 0.5% (0.5 또는 0.6 선택 가능)
      supplyHorizon: "1y",     // "1y"(당해) | "2y"(당해+1년) | "3y"(향후 3년 평균)
      includeNewSupply: true,

      // 7. 미분양
      nonSalesSafeRatio: 1,    // 적정공급량의 1% 이하 시 위험 적음(80점)
      nonSalesSurgeRatio: 3,   // 전월대비 적정공급량의 3% 초과 급증 시 15점

      // 8. PIR / K-HAI
      pirWeightRatio: 50,      // PIR 50% : K-HAI 50%

      // 등급 컷오프
      cutVeryGood: 70,
      cutGood: 55,
      cutNormal: 40,
      cutBad: 20
    },

    DEFAULT_FILTERS: {
      enabled: false,
      regionScope: "all",      // "all" | "metro" | "metro5" | "local"
      selectedSidos: [],       // 빈 배열 = 전체
      grades: ["매우좋음", "좋음", "보통", "나쁨", "매우나쁨"],
      scoreMin: 0,
      scoreMax: 100,
      popMin: 0,
      popMax: 15000000,
      popRateMin: -50,
      popRateMax: 100,
      pyPriceType: "avg",      // "avg" | "py10" | "py20" | "py30" | "py40" | "py50"
      pyPriceMin: 0,
      pyPriceMax: 20000,
      yearsMin: 0,
      yearsMax: 50,
      supplyRatioMin: 0,       // 적정공급 대비 당해 공급 비율(%)
      supplyRatioMax: 1000,
      nonSalesMax: 50000,
      nonSalesSafeOnly: false, // 위험 없음/위험 적음만
      excludeSpeculative: false,
      excludeAdjusted: false,
      excludePriceCap: false,
      excludeLandPermit: false,
      pirMax: 50,
      khaiMax: 400
    },

    DEFAULT_DISPLAY: {
      periodMonths: 36,        // 12, 36, 60, 84, 120, 0(전체)
      customStartYm: "",
      customEndYm: "",
      heatmapMetric: "total",  // "total" | "pop" | "years" | "sales_rate" | "rent_rate" | "deal" | "enter_volume" | "non_sales" | "PIRBP" | "py_price"
      palette: "basic",
      autoNormalizeWeights: true,
      visibleCards: {
        aiSummary: true,
        pyPrice: true,
        years: true,
        regulation: true,
        pop: true,
        price: true,
        pirbp: true,
        deal: true,
        supply: true,
        nonSales: true,
        rentRatio: true,
        aptRank: true,
        kbIndex: true
      }
    },

    PRESETS: [
      {
        id: "doosan_default",
        name: "표준 분양성 모델",
        desc: "05_BIZ_valuation_Doosan 표준 가중치 (공급 20% / PIR 14% / 가격/거래 12%)",
        weights: { pop: 10, years: 10, sales_rate: 12, rent_rate: 12, deal: 12, enter_volume: 20, non_sales: 10, PIRBP: 14 },
        regulation: { enabled: false, speculative: 15, adjusted: 10, priceCap: 0, landPermit: 0 },
        thresholds: { supplyProperRate: 0.5, supplyHorizon: "1y" }
      },
      {
        id: "supply_shortage",
        name: "공급부족 집중형",
        desc: "향후 입주 공백기와 미분양 리스크 최소화를 최우선 검토",
        weights: { pop: 10, years: 12, sales_rate: 8, rent_rate: 8, deal: 10, enter_volume: 30, non_sales: 14, PIRBP: 8 },
        regulation: { enabled: false, speculative: 15, adjusted: 10, priceCap: 5, landPermit: 0 },
        thresholds: { supplyProperRate: 0.5, supplyHorizon: "3y" }
      },
      {
        id: "aging_replacement",
        name: "노후교체 수요형",
        desc: "구축 밀집/신축 희소 지역의 갈아타기 수요 및 인구 기반 집중",
        weights: { pop: 16, years: 24, sales_rate: 10, rent_rate: 10, deal: 10, enter_volume: 16, non_sales: 8, PIRBP: 6 },
        regulation: { enabled: false, speculative: 10, adjusted: 5, priceCap: 0, landPermit: 0 },
        thresholds: { supplyProperRate: 0.5, supplyHorizon: "2y" }
      },
      {
        id: "stable_demand",
        name: "실수요/안정형",
        desc: "미분양 회피, 가계 구매력(PIR/K-HAI), 전세가 하방 지지력 중시",
        weights: { pop: 12, years: 8, sales_rate: 8, rent_rate: 14, deal: 10, enter_volume: 16, non_sales: 16, PIRBP: 16 },
        regulation: { enabled: false, speculative: 15, adjusted: 10, priceCap: 0, landPermit: 5 },
        thresholds: { supplyProperRate: 0.6, supplyHorizon: "2y" }
      },
      {
        id: "price_momentum",
        name: "가격/거래 모멘텀형",
        desc: "매매/전세 상승 탄력과 거래량 회복세가 뚜렷한 지역 발굴",
        weights: { pop: 8, years: 8, sales_rate: 22, rent_rate: 16, deal: 20, enter_volume: 12, non_sales: 6, PIRBP: 8 },
        regulation: { enabled: false, speculative: 15, adjusted: 10, priceCap: 0, landPermit: 0 },
        thresholds: { supplyProperRate: 0.5, supplyHorizon: "1y" }
      }
    ],

    SIDO_GROUPS: {
      metro: ["Seoul", "Gyeonggi", "Incheon"],
      metro5: ["Busan", "Daegu", "Daejeon", "Ulsan", "Jeonamgwangju", "Gwangju"],
      local: ["Sejong", "Gangwondo", "Chungcheongbukdo", "Chungcheongnamdo", "Jeollabukdo", "Jeonamgwangju", "Gyeongsangbukdo", "Gyeongsangnamdo", "Jejudo"]
    },

    SIDO_PREFIX_MAP: {
      "서울시": "Seoul",
      "부산시": "Busan",
      "대구시": "Daegu",
      "인천시": "Incheon",
      "광주시": "Jeonamgwangju",
      "대전시": "Daejeon",
      "울산시": "Ulsan",
      "세종시": "Sejong",
      "경기도": "Gyeonggi",
      "강원도": "Gangwondo",
      "강원특별자치도": "Gangwondo",
      "충청북도": "Chungcheongbukdo",
      "충청남도": "Chungcheongnamdo",
      "전북도": "Jeollabukdo",
      "전북특별자치도": "Jeollabukdo",
      "전라북도": "Jeollabukdo",
      "전라남도": "Jeonamgwangju",
      "전남광주": "Jeonamgwangju",
      "경상북도": "Gyeongsangbukdo",
      "경상남도": "Gyeongsangnamdo",
      "제주도": "Jejudo",
      "제주특별자치도": "Jejudo"
    },

    clone: function (obj) {
      return JSON.parse(JSON.stringify(obj));
    }
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = B2BConfig;
  } else {
    root.B2BConfig = B2BConfig;
  }
})(typeof window !== "undefined" ? window : globalThis);
