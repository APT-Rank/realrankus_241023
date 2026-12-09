# 리얼랭커스 JS 오류 수정 리포트 (2026-12-09)

## 1. 수정 대상 요약

| # | 오류 | 조치 |
|---|------|------|
| 4 | `ReferenceError: naver is not defined` | 수정 |
| 5 | `SyntaxError: "undefined" is not valid JSON` | 수정 |
| 6 | `TypeError: Cannot read properties of ...` | 5번 수정으로 일부 해소 (메시지가 잘려 전체 확정 불가) |
| 7 | `firebase.auth is not a function` | 방어 코드 추가 |
| 1, 2 | `Failed to connect to MetaMask` | 미수정 (외부 확장 프로그램 노이즈) |
| 3 | `ResizeObserver loop completed...` | 수정 (`priceCal/index.html`) |

## 2. 원인과 수정 내용

### 3. ResizeObserver loop completed with undelivered notifications
- **원인**: `priceCal/index.html`의 `ResizeObserver` 콜백 안에서 같은 프레임에 `mapObj.setSize()`로 지도 크기를 바꿔 다시 리사이즈가 발생. 브라우저가 한 프레임에 알림을 모두 전달하지 못해 경고를 냄. 기능에는 영향 없는 무해한 경고.
- **수정**: 콜백 본문을 `requestAnimationFrame`으로 다음 프레임에 실행하도록 지연하고, 연속 호출은 `cancelAnimationFrame`으로 합침. 기존의 크기 변경 확인(`lastW`/`lastH`)은 유지.
- **결과**: 리사이즈가 관찰 프레임 밖에서 처리되어 경고가 발생하지 않음. `cityclass/regionMap_class.js`는 이미 `requestAnimationFrame`을 사용 중이라 수정 불필요.

### 4. naver is not defined
- **원인**: `js/login_260522.js`가 로드 즉시 `new naver.LoginWithNaverId(...)`를 가드 없이 실행. 네이버 로그인 SDK(`static.nid.naver.com`)가 광고차단, 인앱 브라우저, 네트워크 문제로 로드되지 않으면 스크립트 전체가 중단됨.
- **수정**: `typeof naver !== "undefined" && naver.LoginWithNaverId` 확인 후 생성하고, 아니면 `null`. SDK가 없을 때는 네이버 상태 확인을 건너뛰고 다른 로그인 상태를 확인하며, 로그인 버튼에는 오류 안내를 표시한다. (`login_240308.js`는 이미 생성 가드가 있었음)
- **결과**: SDK 로드 실패 시 다른 로그인/세션 로직을 계속 실행하고, 네이버 로그인 시도 시 안내한다.

### 5. "undefined" is not valid JSON
- **원인**: `localStorage`의 `nLOG`/`profile` 값이 문자열 `"undefined"`로 오염된 경우, `if (!str)` 검사를 통과해 `JSON.parse`가 예외를 던짐. 한 번 오염되면 해당 사용자는 방문할 때마다 오류 발생.
- **수정**:
  - `getItemWithExpireTime` (`login_260522.js`, `login_240308.js`): `try/catch`로 파싱하고, 실패하거나 객체가 아니면 해당 키를 삭제하고 `null` 반환.
  - `login_checker` (두 파일): `profile` 파싱 실패 시 키 삭제 후 비로그인으로 처리. 파싱 결과가 null이면 이후 `profile_obj.xxx` 접근을 하지 않음.
- **결과**: 오염된 저장값이 자동 복구(삭제)되고 오류 없이 비로그인 상태로 진행됨.

### 6. Cannot read properties of ...
- 5번에서 `profile_obj`/`obj`가 null인 상태로 속성에 접근하던 경로가 차단됨. 나머지 원인은 전체 메시지와 스택이 있어야 확정할 수 있음.

### 7. firebase.auth is not a function
- **원인**: `firebase-auth-compat.js`가 로드되지 않았거나 로드 전에 `login_checker()`가 `firebase.auth()`를 호출한 경우. 로그인 콜백 페이지(`login/*callback.html`)처럼 firebase 스크립트가 없는 페이지가 후보.
- **수정**: 두 파일의 `login_checker()` 시작부에 `typeof firebase.auth !== "function"`이면 경고 로그 후 조기 반환.
- **결과**: Promise 에러(`PROMISE:firebase auth is not a function`) 대신 경고만 남기고 페이지가 정상 동작.

## 3. 미수정 항목 및 권고
- **MetaMask (1, 2)**: 저장소에 MetaMask 관련 코드가 없고 사용자 브라우저 확장 프로그램이 주입하는 오류. 에러 수집 쪽 `unhandledrejection` 핸들러에서 해당 메시지를 필터링 권장.
- **ResizeObserver (3)**: 위 2절에서 수정함.
- **보안**: `login/ncallback.html`에 `NAVER_CLIENT_SECRET`이 클라이언트 코드에 하드코딩되어 있음. 서버 측으로 이전 필요.
- 지도 스크립트(`map_control*.js`, `app_main.js` 등)의 `naver.maps` 무가드 사용은 이번 범위에서 제외함.

## 4. 변경 파일
- `js/login_260522.js`
- `js/login_240308.js`
- `priceCal/index.html`

두 파일 모두 `node --check` 구문 검사를 통과했음. 브라우저 실동작 테스트는 수행하지 않았음.
