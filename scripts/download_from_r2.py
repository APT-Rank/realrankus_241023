# [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
# - 2026-11-30: R2 데이터 다운로드 스크립트 신규 추가
import os
import sys

import boto3
from botocore.config import Config


def get_env_var(name, default=None):
    value = os.getenv(name)
    if value:
        return value.strip()

    if os.path.exists('.env'):
        with open('.env', 'r', encoding='utf-8') as env_file:
            for line in env_file:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    key, value = line.split('=', 1)
                    if key.strip() == name:
                        return value.strip()
    return default


def main():
    if len(sys.argv) < 2:
        print("Usage: python download_from_r2.py <file1> <file2> ...")
        sys.exit(2)

    endpoint_url = get_env_var('R2_ENDPOINT_URL')
    access_key_id = get_env_var('R2_ACCESS_KEY_ID')
    secret_access_key = get_env_var('R2_SECRET_ACCESS_KEY')
    bucket_name = get_env_var('R2_BUCKET_NAME', 'realrankus-data')

    if not endpoint_url or not access_key_id or not secret_access_key:
        print("[ERROR] Missing Cloudflare R2 credentials (R2_ENDPOINT_URL, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY)")
        sys.exit(1)

    s3 = boto3.client(
        service_name='s3',
        endpoint_url=endpoint_url,
        aws_access_key_id=access_key_id,
        aws_secret_access_key=secret_access_key,
        config=Config(signature_version='s3v4'),
        region_name='auto',
    )

    failures = []
    for local_path in sys.argv[1:]:
        key = os.path.normpath(local_path).replace('\\', '/').removeprefix('./')
        os.makedirs(os.path.dirname(key) or '.', exist_ok=True)
        try:
            s3.download_file(bucket_name, key, key)
            print(f"[SUCCESS] Downloaded: s3://{bucket_name}/{key} -> {key}")
        except Exception as error:
            print(f"[FAIL] Could not download s3://{bucket_name}/{key}: {error}")
            failures.append(key)

    if failures:
        print(f"[ERROR] Failed to download {len(failures)} required R2 file(s): {', '.join(failures)}")
        sys.exit(1)


if __name__ == '__main__':
    main()
