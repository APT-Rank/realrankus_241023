/**
 * kt estate(ktestate) 테넌트 설정
 * - 접속코드 변경 시 SHA-256 해시를 accessCodeHashes 배열에 추가/교체하세요.
 * - 초기 테스트용 코드: KTESTATE2026 / REALRANKUS2026
 */
window.B2B_BRAND_CONFIG = {
  tenantId: "ktestate",
  pageName: "aptrankBIZ_KT",
  companyName: "kt estate",
  serviceTitle: "부동산 시장현황 분석",
  pageTitle: "kt estate | 부동산 시장현황 분석",
  headerLogoHtml: "<img src='./kt estate_logo.png' alt='kt estate' /><span>부동산 시장현황 분석</span>",
  logoHtml: "<img src='./kt estate_logo.png' alt='kt estate' style='height:30px;background:#fff;padding:3px 8px;border-radius:5px;margin-bottom:4px;' />",
  contactTeam: "데이터 작성: kt estate",
  contactDetail: "(문의: 김희중 과장 / 02-2040-3088)",
  footerHtml: "<span>kt estate</span>",
  priceCalUrl: "https://www.realrankus.com/priceCal",
  dataUrl: "../biz/BIZ_Valuated_202610.json",
  allowedDomains: [], // 특정 도메인 제한 필요 시 예: ["kt.com", "ktestate.com", "realrankus.com"]
  accessCodeHashes: [
    "156bd0b38dec5eccad187097627a2a6fd24971ebe20a36c233d956eece55984e", // KTESTATE2026
    "9ed8d06a2de206f978775c4d7386819baf17568d638f93eadb3e4fad258d2f86"  // REALRANKUS2026
  ]
};
