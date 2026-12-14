# RealRankus 5단지 비교 단축 URL & 동적 OG Worker

## 역할
- `POST /api/compare-share`: 비교 단지 메타 JSON + 1200×630 OG 카드 JPEG를 R2(`realrankus-share-cards/compare/`)에 저장하고 7자리 단축 URL(`/c/{id}`) 반환
- `GET /c/img/{id}.jpg`: R2에 저장된 OG 카드 이미지 서빙
- `GET /c/{id}`, `GET /en/c/{id}`: `index.html`의 OG 메타태그를 `HTMLRewriter`로 동적 치환하고 `<base href="/">` + `window.__SHARED_COMPARE__`를 주입해 리다이렉트 없이 즉시 비교 UI 복원

## 배포 방법
```bash
cd workers/compare-share-og
npx wrangler deploy
```
배포 후 `wrangler.toml` 주석의 `routes`를 활성화하거나 Cloudflare 대시보드 Workers Routes에서 아래 경로를 연결하세요.
- `www.realrankus.com/c/*`
- `realrankus.com/c/*`
- `www.realrankus.com/en/c/*`
- `www.realrankus.com/api/compare-share*`
