# RealRankus 가격예측 보안 API (Private R2 + Cloudflare Worker)

비로그인 사용자의 직접 URL 접근을 차단하고, **Firebase ID Token 서버 검증** 및 **향후 유료 구독자(`plan: "pro"`) 권한 제어**를 수행하는 Cloudflare Worker입니다.

## 1. Private R2 버킷 생성 (Cloudflare 대시보드)
1. Cloudflare Dashboard → **R2 Object Storage** → **Create bucket**
2. 버킷 이름: `realrankus-predictions-private`
3. **Public Development URL(r2.dev)과 Custom Domain은 연결하지 않습니다** (비공개 유지).
4. **Manage R2 API Tokens** → **Create API Token**:
   - 권한: `Object Read & Write`
   - 적용 버킷: `realrankus-predictions-private` 전용으로 제한
   - 발급된 `Account ID`, `Access Key ID`, `Secret Access Key`를 보관합니다.

## 2. 로컬 파이썬 `.env` 설정 (boto3 자동 업로드용)
`D:\realrankus_white_paper\.env` (또는 `D:\real_estate_data\.env`) 파일을 만들고 아래 내용을 입력합니다. (Git에 올리지 마세요!)

```env
R2_PRED_ACCOUNT_ID=여기에_Cloudflare_Account_ID
R2_PRED_ACCESS_KEY_ID=여기에_R2_Access_Key_ID
R2_PRED_SECRET_ACCESS_KEY=여기에_R2_Secret_Access_Key
R2_PRED_BUCKET=realrankus-predictions-private
R2_PRED_PREFIX=predictions
```

`pip install boto3`가 되어 있다면 `GLI_prediction_model_for_Citizen_007.py` 실행 완료 시 변경된 단지 JSON만 자동으로 Private R2에 병렬 업로드됩니다.

## 3. Cloudflare Worker 배포
```bash
cd d:\APT-Rank_Git\workers\prediction-api
npx wrangler login
npx wrangler deploy
```

배포 후 발급되는 엔드포인트 예:
`https://realrankus-prediction-api.<your-subdomain>.workers.dev/api/prediction/{검색코드}`

## 4. 향후 유료화 전환 방법 (코드 수정 0줄)
- `wrangler.toml` (또는 Cloudflare Dashboard Worker Variables)에서 `REQUIRE_PAID_PLAN = "true"`로 변경 후 재배포합니다.
- Firebase Realtime DB `users_moved/{fb_uid}/subscription`에 아래 형태로 저장된 사용자만 `200 OK`를 받게 됩니다:
```json
{
  "plan": "pro",
  "status": "active",
  "expiresAt": 1798761600000
}
```
