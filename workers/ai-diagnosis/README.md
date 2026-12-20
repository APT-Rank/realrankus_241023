# RealRankus AI 매수·매도 진단 Cloudflare Worker

리얼랭커스 단지 상세 모달에서 **AI 매수·매도 / 재건축 입주권 진단 리포트**를 실시간 스트리밍(SSE)으로 생성하는 Cloudflare Worker입니다.

## 주요 기능
- **Firebase ID Token(RS256 JWT) 검증** + 프로토타입 기간 **관리자 전용 게이트(`REQUIRE_ADMIN_ONLY = "true"`)**
- **Single Source of Truth**: Private R2(`realrankus-predictions-private`)에서 `predictions/{검색코드}.json` 및 인근 비교단지 예측 JSON을 직접 로드
- **서버 측 확정 산술 계산**: 총매입가, 프리미엄(P), 안전마진, 손익분기점(BEP) 등을 Worker에서 계산하여 숫자 환각 방지
- **Gemini 2.5 Flash SSE 스트리밍** + 재건축 모드 시 **Google Search Grounding** 자동 연동

## 배포 방법
```powershell
cd d:\APT-Rank_Git\workers\ai-diagnosis
npx.cmd wrangler secret put GEMINI_API_KEY
npx.cmd wrangler deploy
```
