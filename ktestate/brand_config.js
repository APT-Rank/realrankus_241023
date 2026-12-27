/**
 * kt estate(ktestate) 테넌트 설정
 * - 접속코드 변경 시 SHA-256 해시를 accessCodeHashes 배열에 추가/교체하세요.
 * - 초기 테스트용 코드: ktestate2026 / realrankus2026
 */
window.B2B_BRAND_CONFIG = {
  tenantId: "ktestate",
  pageName: "aptrankBIZ_KT",
  companyName: "kt estate",
  serviceTitle: "부동산 시장현황 분석",
  pageTitle: "kt estate | 부동산 시장현황 분석",
  headerLogoHtml: "<img src='./ktestate_logo.svg?v=20261227_70' alt='kt estate' style='height:24px;' /><span>부동산 시장현황 분석</span>",
  logoHtml: "<img src='./ktestate_logo.svg?v=20261227_70' alt='kt estate' style='height:32px;margin-bottom:6px;' />",
  contactTeam: "데이터 작성: kt estate",
  contactDetail: "(문의: 김희중 과장 / 02-2040-3088)",
  footerHtml: "<img src='./ktestate_logo.svg?v=20261227_70' alt='kt estate' style='height:22px;' />",
  priceCalUrl: "https://www.realrankus.com/priceCal",
  dataUrl: "../biz/BIZ_Valuated_202610.json",
  allowedDomains: [], // 특정 도메인 제한 필요 시 예: ["kt.com", "ktestate.com", "realrankus.com"]
  accessCodeHashes: [
    "90ee743ec17ec26bf9d1ed2326d289dfb437fa6f005a9110affc590daf92f6bd", // ktestate2026
    "4038d87af63dadf28881dd2aace71c8855a9c2d41ddb5b276a486a7ec9462011"  // realrankus2026
  ]
};
