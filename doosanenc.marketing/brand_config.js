/**
 * 두산건설(doosanenc.marketing) 테넌트 설정
 * - 접속코드 변경 시 SHA-256 해시를 accessCodeHashes 배열에 추가/교체하세요.
 * - 초기 테스트용 코드: doosan2026 / realrankus2026
 */
window.B2B_BRAND_CONFIG = {
  tenantId: "doosanenc",
  pageName: "aptrankBIZ_DS",
  companyName: "두산건설",
  serviceTitle: "부동산 시장현황 분석",
  pageTitle: "부동산 시장현황 분석 | 두산건설 분양성 검토",
  headerLogoHtml: "<img src='./weve_logo.svg' alt=\"We've\" style='height:26px;' /><span>부동산 시장현황 분석</span>",
  logoHtml: "<img src='./weve_logo.svg' alt=\"We've\" style='height:36px;margin-bottom:6px;' /><div class='b2b-auth-brand-text'>두산건설 분양팀</div>",
  contactTeam: "데이터 작성: 두산건설 분양팀",
  contactDetail: "(문의: 김규태 과장 / 02-510-3279)",
  footerHtml: "<img src='./weve_logo.svg' alt=\"We've\" style='height:24px;' />",
  priceCalUrl: "https://www.realrankus.com/priceCal",
  dataUrl: "../biz/BIZ_Valuated_202610.json",
  allowedDomains: [], // 특정 도메인 제한 필요 시 예: ["doosan.com", "realrankus.com"]
  accessCodeHashes: [
    "8a2c3323f5cb1a460eac175380b4bd28e1d64888ba60fb6fdafa525bd5584890", // doosan2026
    "4038d87af63dadf28881dd2aace71c8855a9c2d41ddb5b276a486a7ec9462011"  // realrankus2026
  ]
};
