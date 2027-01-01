# APT-Rank_Git (RealRankus) 작업 규칙

## 1. 다국어(i18n) 번역 관리 원칙 (필수)
- **원본(Source of Truth)**은 항상 `i18n/ko.json`과 `i18n/en.json`입니다.
- 번역 키를 추가하거나 수정할 때는 반드시 `i18n/ko.json` 및 `i18n/en.json`을 직접 편집한 뒤, 루트에서 `python export_translations.py`를 실행해 `i18n/translations.csv`를 동기화합니다.
- `i18n/translations.csv`를 편집해 `i18n/json_export.py`나 `import_translations.py`로 JSON을 덮어쓰는 방식은 구버전 CSV로 최신 번역이 유실될 위험이 있으므로 원칙적으로 금지합니다.
- 불가피하게 CSV에서 JSON으로 반영해야 할 때는 반드시 `--merge` 옵션을 사용해 기존 JSON 키 유실을 방지해야 하며, 누락 키가 있으면 스크립트가 자동 차단합니다.

## 2. UI 문구 작성 원칙
- 사용자에게 노출되는 모든 한글/영문 UI 텍스트, 번역 JSON/CSV, 리포트 문구에는 가운데점을 절대 사용하지 않습니다. 대신 `/`, 공백, 괄호 등을 사용합니다.
