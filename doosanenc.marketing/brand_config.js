/**
 * 두산건설(doosanenc.marketing) 테넌트 설정
 * - 접속코드 변경 시 SHA-256 해시를 accessCodeHashes 배열에 추가/교체하세요.
 * - 초기 테스트용 코드: DOOSAN2026 / REALRANKUS2026
 */
window.B2B_BRAND_CONFIG = {
  tenantId: "doosanenc",
  pageName: "aptrankBIZ_DS",
  companyName: "두산건설",
  serviceTitle: "부동산 시장현황 분석",
  pageTitle: "부동산 시장현황 분석 | 두산건설 분양성 검토",
  headerLogoHtml: "<span>부동산 시장현황 분석</span>",
  logoHtml: "<div class='b2b-auth-brand-text'>두산건설 분양팀</div>",
  contactTeam: "데이터 작성: 두산건설 분양팀",
  contactDetail: "(문의: 김규태 과장 / 02-510-3279)",
  footerHtml: "<img src='./WEVE_BI_01.jpg' alt='WEVE' />",
  priceCalUrl: "https://www.realrankus.com/priceCal",
  dataUrl: "../biz/BIZ_Valuated_202610.json",
  allowedDomains: [], // 특정 도메인 제한 필요 시 예: ["doosan.com", "realrankus.com"]
  accessCodeHashes: [
    "78cd0ed0e9918ef8d4f8057ec963a02e8dec0765643a58158334ffca185873b4", // DOOSAN2026
    "9ed8d06a2de206f978775c4d7386819baf17568d638f93eadb3e4fad258d2f86"  // REALRANKUS2026
  ]
};
