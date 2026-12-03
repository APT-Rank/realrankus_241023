# RealRankus 가격예측 카카오톡 이미지카드 Worker (`realrankus-pred-share`)

## 1. 최초 1회 R2 버킷 생성 및 배포
```powershell
cd d:\APT-Rank_Git\workers\pred-share-card
npx wrangler r2 bucket create realrankus-share-cards
npx wrangler deploy
```

## 2. R2 30일 자동 삭제(Lifecycle Rule) 설정
Cloudflare 대시보드 → **R2** → `realrankus-share-cards` → **Settings** → **Object lifecycle rules** → Add rule:
- Prefix: `share/`
- Action: **Delete objects after 30 days**

## 3. 프론트엔드 연동 URL 확인
배포 후 출력되는 `https://realrankus-pred-share.<your-subdomain>.workers.dev` 주소를
`js/pred_ticket_manager.js`의 `PRED_SHARE_WORKER_URL`에 입력하면 바로 연동됩니다.
