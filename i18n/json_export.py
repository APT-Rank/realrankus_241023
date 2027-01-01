#!/usr/bin/env python3
"""
[안전 가드 적용]
이 스크립트는 구버전 translations.csv로 최신 ko.json/en.json이 덮어쓰여 번역이 유실되는 사고를 막기 위해
루트 convert_i18n.import_csv_to_json의 키 유실 차단 가드를 그대로 사용합니다.

일반적인 번역 추가/수정 시에는 i18n/ko.json, i18n/en.json을 직접 수정한 뒤
루트의 'python export_translations.py'를 실행해 translations.csv를 최신화하세요.
"""
import argparse
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from convert_i18n import import_csv_to_json


def main():
    parser = argparse.ArgumentParser(description="translations.csv -> ko.json/en.json 안전 변환기")
    parser.add_argument("--merge", action="store_true", help="CSV에 없는 기존 JSON 키를 보존하며 병합")
    parser.add_argument("--force-overwrite", action="store_true", help="CSV에 없는 기존 JSON 키 삭제 허용")
    args = parser.parse_args()

    csv_path = os.path.join(SCRIPT_DIR, "translations.csv")
    success = import_csv_to_json(csv_path, SCRIPT_DIR, merge=args.merge, force_overwrite=args.force_overwrite)
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()
