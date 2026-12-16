# RealRankus 서비스 상태 Worker (`realrankus-status`)

도메인(realrankus.com)에 접속할 수 없을 때 [offline.html](../../offline.html)이 점검/장애 안내를 읽어가는 엔드포인트입니다.
도메인과 분리된 `*.workers.dev`에서 제공하므로 도메인 정지·DNS 장애 중에도 읽을 수 있습니다.

## 조회 순서
1. **B안**: `https://realrankus-status.anitooni.workers.dev/` (이 Worker)
2. **A안**: `https://raw.githubusercontent.com/APT-Rank/realrankus_241023/master/status.json` (B안 실패 시 폴백, 약 5분 캐시)

두 곳의 JSON 형식은 같습니다. 운영 중에는 두 곳을 같은 내용으로 맞춰 두세요.

## 배포
```powershell
cd d:\APT-Rank_Git\workers\status
npx wrangler deploy
```

## 상태 변경
`wrangler.toml`의 `STATUS_JSON` 값(또는 Cloudflare 대시보드의 Worker 변수)을 수정한 뒤 배포합니다. 적용까지 최대 30초가 걸립니다.

```json
{
  "state": "maintenance",
  "message_ko": "서버 점검 중입니다.",
  "message_en": "We're under maintenance.",
  "until": "2026-12-16T12:00:00+09:00",
  "link": "https://example.com/notice"
}
```

| 필드 | 설명 |
|---|---|
| `state` | `ok`(정상), `maintenance`(점검), `incident`(장애) |
| `message_ko`, `message_en` | 선택. 비우면 기본 문구를 사용합니다. |
| `until` | 선택. 점검 종료 예정 시각(ISO 8601). 지나면 표시하지 않습니다. |
| `link` | 선택. `https://`로 시작하는 공지 주소. 안내 화면에 버튼으로 표시됩니다. |

`STATUS_JSON`의 형식이 잘못되면 Worker가 500을 반환하고, 클라이언트는 A안(`status.json`)으로 폴백합니다.

## 주의
- 안내 화면은 서비스 접속이 실패(연결 실패, 15초 초과, 5xx)했을 때만 표시됩니다. 정상 접속되는 사용자에게 점검 화면을 강제로 보여주지는 않습니다.
