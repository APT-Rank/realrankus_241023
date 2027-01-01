#!/usr/bin/env python3
import argparse
import os
import sys
from convert_i18n import import_csv_to_json

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(SCRIPT_DIR, 'i18n', 'translations.csv')
I18N_DIR = os.path.join(SCRIPT_DIR, 'i18n')

def main():
    parser = argparse.ArgumentParser(description="CSV 번역 파일을 JSON으로 안전하게 반영합니다.")
    parser.add_argument("--merge", action="store_true", help="CSV에 없는 기존 JSON 키를 보존하며 병합")
    parser.add_argument("--force-overwrite", action="store_true", help="CSV에 없는 기존 JSON 키 삭제 허용")
    args = parser.parse_args()

    print(f"CSV 파일({CSV_PATH})을 읽어서 JSON 번역 파일로 변환합니다...")
    success = import_csv_to_json(CSV_PATH, I18N_DIR, merge=args.merge, force_overwrite=args.force_overwrite)
    if success:
        print("변환이 성공적으로 완료되었습니다!")
        sys.exit(0)
    else:
        print("변환이 안전 가드에 의해 중단되었거나 실패했습니다.")
        sys.exit(1)

if __name__ == '__main__':
    main()
