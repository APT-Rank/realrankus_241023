#!/usr/bin/env python3
"""
RealRankus App & Growth Metrics Daily Sync
==========================================
Collects daily official metrics from:
  1) Google Play Console (GCS export bucket: installs, uninstalls, active devices)
  2) App Store Connect API (Analytics Reports: downloads, deletions, sessions, active devices)
  3) Google Analytics 4 Data API (daily sessions, bounce rate, avg duration, channels, top pages)

Outputs a single unified JSON file at ./admin/data/app_growth_metrics.json
for upload to Cloudflare R2 and display in /admin/growth_admin.html.

Each source degrades gracefully when its GitHub Secrets are not yet configured,
returning {"status": "unconfigured", ...} without failing the entire pipeline.
"""

from __future__ import annotations

import csv
import gzip
import io
import json
import os
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List

KST = timezone(timedelta(hours=9))
OUTPUT_PATH = Path(__file__).resolve().parents[1] / "data" / "app_growth_metrics.json"


def _now_kst_str() -> str:
    return datetime.now(KST).strftime("%Y-%m-%d %H:%M:%S KST")


def _safe_int(val: Any) -> int:
    try:
        return int(float(str(val or "0").replace(",", "").strip()))
    except Exception:
        return 0


def _safe_float(val: Any) -> float:
    try:
        return round(float(str(val or "0").replace(",", "").strip()), 4)
    except Exception:
        return 0.0


def _load_sa_info(env_key: str, fallback_key: str = "") -> Dict[str, Any] | None:
    raw = (os.environ.get(env_key) or "").strip()
    if not raw and fallback_key:
        raw = (os.environ.get(fallback_key) or "").strip()
    if not raw:
        return None
    try:
        return json.loads(raw)
    except Exception as exc:
        print(f"[WARN] Failed to parse JSON from {env_key}: {exc}")
        return None


# =============================================================================
# 1. Google Play Console (GCS Report Bucket)
# =============================================================================
def fetch_google_play_metrics() -> Dict[str, Any]:
    sa_info = _load_sa_info("GOOGLE_PLAY_SA_JSON")
    bucket_name = (os.environ.get("GOOGLE_PLAY_GCS_BUCKET") or "").strip().replace("gs://", "").strip("/")
    package_name = (os.environ.get("GOOGLE_PLAY_PACKAGE_NAME") or "").strip()

    if not sa_info or not bucket_name or not package_name:
        missing = []
        if not sa_info:
            missing.append("GOOGLE_PLAY_SA_JSON")
        if not bucket_name:
            missing.append("GOOGLE_PLAY_GCS_BUCKET")
        if not package_name:
            missing.append("GOOGLE_PLAY_PACKAGE_NAME")
        return {
            "status": "unconfigured",
            "message": f"GitHub Secrets 미설정: {', '.join(missing)}",
            "daily": [],
            "summary": {},
        }

    try:
        from google.cloud import storage
        from google.oauth2 import service_account

        creds = service_account.Credentials.from_service_account_info(
            sa_info,
            scopes=["https://www.googleapis.com/auth/devstorage.read_only"],
        )
        client = storage.Client(credentials=creds, project=sa_info.get("project_id"))
        bucket = client.bucket(bucket_name)

        now = datetime.now(KST)
        months: List[str] = []
        cur_y, cur_m = now.year, now.month
        for _ in range(4):
            months.append(f"{cur_y}{cur_m:02d}")
            cur_m -= 1
            if cur_m == 0:
                cur_m = 12
                cur_y -= 1

        daily_map: Dict[str, Dict[str, int]] = {}
        found_files = 0
        for ym in reversed(months):
            blob_path = f"stats/installs/installs_{package_name}_{ym}_overview.csv"
            blob = bucket.blob(blob_path)
            if not blob.exists():
                continue
            raw_bytes = blob.download_as_bytes()
            found_files += 1
            text = None
            for enc in ("utf-16", "utf-8-sig", "utf-8"):
                try:
                    text = raw_bytes.decode(enc)
                    break
                except Exception:
                    continue
            if not text:
                continue

            reader = csv.DictReader(io.StringIO(text))
            for row in reader:
                date_str = (row.get("Date") or "").strip()
                if len(date_str) != 10 or date_str[4] != "-":
                    continue
                new_inst = _safe_int(
                    row.get("Daily Device Installs")
                    or row.get("Daily User Installs")
                    or row.get("Install events")
                )
                uninst = _safe_int(
                    row.get("Daily Device Uninstalls")
                    or row.get("Daily User Uninstalls")
                    or row.get("Uninstall events")
                )
                active_dev = _safe_int(
                    row.get("Active Device Installs")
                    or row.get("Active devices")
                )
                upgrades = _safe_int(
                    row.get("Daily Device Upgrades")
                    or row.get("Update events")
                )
                daily_map[date_str] = {
                    "date": date_str,
                    "installs": new_inst,
                    "uninstalls": uninst,
                    "net": new_inst - uninst,
                    "active_devices": active_dev,
                    "updates": upgrades,
                }

        daily_list = [daily_map[d] for d in sorted(daily_map.keys())][-90:]
        latest = daily_list[-1] if daily_list else {}
        return {
            "status": "ok" if daily_list else "empty",
            "message": f"GCS CSV {found_files}개월 수집 완료" if daily_list else "GCS 버킷에서 설치 CSV를 찾지 못했습니다.",
            "package_name": package_name,
            "daily": daily_list,
            "summary": {
                "latest_date": latest.get("date", ""),
                "active_devices": latest.get("active_devices", 0),
                "installs_30d": sum(x["installs"] for x in daily_list[-30:]),
                "uninstalls_30d": sum(x["uninstalls"] for x in daily_list[-30:]),
                "net_30d": sum(x["net"] for x in daily_list[-30:]),
            },
        }
    except Exception as exc:
        print(f"[ERROR] Google Play sync failed: {exc}")
        return {
            "status": "error",
            "message": str(exc)[:240],
            "daily": [],
            "summary": {},
        }


# =============================================================================
# 2. App Store Connect API (Analytics Reports)
# =============================================================================
def _build_asc_jwt(issuer_id: str, key_id: str, private_key_pem: str) -> str:
    import jwt

    now_ts = int(time.time())
    payload = {
        "iss": issuer_id,
        "iat": now_ts,
        "exp": now_ts + 1100,
        "aud": "appstoreconnect-v1",
    }
    headers = {"alg": "ES256", "kid": key_id, "typ": "JWT"}
    key_normalized = private_key_pem.replace("\\n", "\n").strip()
    token = jwt.encode(payload, key_normalized, algorithm="ES256", headers=headers)
    return token if isinstance(token, str) else token.decode("utf-8")


def fetch_app_store_metrics() -> Dict[str, Any]:
    issuer_id = (os.environ.get("ASC_ISSUER_ID") or "").strip()
    key_id = (os.environ.get("ASC_KEY_ID") or "").strip()
    private_key = (os.environ.get("ASC_PRIVATE_KEY") or "").strip()
    app_id = (os.environ.get("ASC_APP_ID") or "").strip()

    if not issuer_id or not key_id or not private_key or not app_id:
        missing = []
        if not issuer_id:
            missing.append("ASC_ISSUER_ID")
        if not key_id:
            missing.append("ASC_KEY_ID")
        if not private_key:
            missing.append("ASC_PRIVATE_KEY")
        if not app_id:
            missing.append("ASC_APP_ID")
        return {
            "status": "unconfigured",
            "message": f"GitHub Secrets 미설정: {', '.join(missing)}",
            "daily": [],
            "summary": {},
        }

    try:
        import requests

        token = _build_asc_jwt(issuer_id, key_id, private_key)
        headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
        base = "https://api.appstoreconnect.apple.com/v1"

        # 1) Lookup existing ONGOING analyticsReportRequest
        req_url = f"{base}/apps/{app_id}/analyticsReportRequests?filter[accessType]=ONGOING"
        resp = requests.get(req_url, headers=headers, timeout=20)
        resp.raise_for_status()
        req_data = resp.json().get("data") or []

        if not req_data:
            # Create ONGOING analytics report request automatically (Apple populates within ~24h)
            create_payload = {
                "data": {
                    "type": "analyticsReportRequests",
                    "attributes": {"accessType": "ONGOING"},
                    "relationships": {"app": {"data": {"type": "apps", "id": app_id}}},
                }
            }
            c_resp = requests.post(f"{base}/analyticsReportRequests", headers=headers, json=create_payload, timeout=20)
            c_resp.raise_for_status()
            return {
                "status": "pending",
                "message": "App Store ONGOING 리포트 요청을 생성했습니다. Apple 서버에서 첫 리포트 생성까지 최대 24시간 소요됩니다.",
                "daily": [],
                "summary": {},
            }

        request_id = req_data[0]["id"]
        # 2) Fetch available reports under this request
        rep_resp = requests.get(
            f"{base}/analyticsReportRequests/{request_id}/reports?limit=50",
            headers=headers,
            timeout=20,
        )
        rep_resp.raise_for_status()
        reports = rep_resp.json().get("data") or []

        daily_map: Dict[str, Dict[str, int]] = {}

        def _ensure_day(d: str) -> Dict[str, int]:
            if d not in daily_map:
                daily_map[d] = {
                    "date": d,
                    "downloads": 0,
                    "deletions": 0,
                    "net": 0,
                    "sessions": 0,
                    "active_devices": 0,
                }
            return daily_map[d]

        target_names = {"App Downloads Standard", "App Store Installation and Deletion Standard", "App Sessions Standard"}
        for rep in reports:
            attrs = rep.get("attributes") or {}
            rep_name = attrs.get("name") or ""
            if rep_name not in target_names:
                continue
            rep_id = rep["id"]
            inst_resp = requests.get(
                f"{base}/analyticsReports/{rep_id}/instances?filter[granularity]=DAILY&limit=90",
                headers=headers,
                timeout=20,
            )
            if inst_resp.status_code != 200:
                continue
            instances = inst_resp.json().get("data") or []
            for inst in instances[-45:]:
                inst_id = inst["id"]
                seg_resp = requests.get(
                    f"{base}/analyticsReportInstances/{inst_id}/segments?limit=5",
                    headers=headers,
                    timeout=20,
                )
                if seg_resp.status_code != 200:
                    continue
                for seg in seg_resp.json().get("data") or []:
                    seg_url = (seg.get("attributes") or {}).get("url")
                    if not seg_url:
                        continue
                    dl = requests.get(seg_url, timeout=30)
                    if dl.status_code != 200:
                        continue
                    raw = dl.content
                    if raw[:2] == b"\x1f\x8b":
                        raw = gzip.decompress(raw)
                    tsv_text = raw.decode("utf-8-sig", errors="replace")
                    reader = csv.DictReader(io.StringIO(tsv_text), delimiter="\t")
                    for row in reader:
                        d = (row.get("Date") or "").strip()[:10]
                        if len(d) != 10 or d[4] != "-":
                            continue
                        bucket_day = _ensure_day(d)
                        cnt = _safe_int(row.get("Counts") or row.get("Total Downloads") or row.get("Sessions") or 0)
                        if rep_name == "App Downloads Standard":
                            dl_type = (row.get("Download Type") or "").lower()
                            if "first" in dl_type or "redownload" in dl_type or not dl_type:
                                bucket_day["downloads"] += cnt
                        elif rep_name == "App Store Installation and Deletion Standard":
                            ev_type = (row.get("Event") or "").lower()
                            if "delete" in ev_type:
                                bucket_day["deletions"] += cnt
                        elif rep_name == "App Sessions Standard":
                            bucket_day["sessions"] += _safe_int(row.get("Sessions") or cnt)
                            bucket_day["active_devices"] += _safe_int(row.get("Unique Devices") or 0)

        for d, rec in daily_map.items():
            rec["net"] = rec["downloads"] - rec["deletions"]

        daily_list = [daily_map[d] for d in sorted(daily_map.keys())][-90:]
        latest = daily_list[-1] if daily_list else {}
        return {
            "status": "ok" if daily_list else "pending",
            "message": "App Store Connect Analytics 수집 완료" if daily_list else "리포트 인스턴스가 아직 준비되지 않았습니다.",
            "app_id": app_id,
            "daily": daily_list,
            "summary": {
                "latest_date": latest.get("date", ""),
                "active_devices": latest.get("active_devices", 0),
                "downloads_30d": sum(x["downloads"] for x in daily_list[-30:]),
                "deletions_30d": sum(x["deletions"] for x in daily_list[-30:]),
                "net_30d": sum(x["net"] for x in daily_list[-30:]),
            },
        }
    except Exception as exc:
        print(f"[ERROR] App Store Connect sync failed: {exc}")
        return {
            "status": "error",
            "message": str(exc)[:240],
            "daily": [],
            "summary": {},
        }


# =============================================================================
# 3. Google Analytics 4 Data API
# =============================================================================
def fetch_ga4_metrics() -> Dict[str, Any]:
    property_id = (os.environ.get("GA4_PROPERTY_ID") or "").strip()
    sa_info = _load_sa_info("GA4_SA_JSON", fallback_key="GOOGLE_PLAY_SA_JSON")

    if not property_id or not sa_info:
        missing = []
        if not property_id:
            missing.append("GA4_PROPERTY_ID")
        if not sa_info:
            missing.append("GA4_SA_JSON")
        return {
            "status": "unconfigured",
            "message": f"GitHub Secrets 미설정: {', '.join(missing)}",
            "daily": [],
            "channels": [],
            "top_pages": [],
            "summary": {},
        }

    try:
        from google.analytics.data_v1beta import BetaAnalyticsDataClient
        from google.analytics.data_v1beta.types import DateRange, Dimension, Metric, OrderBy, RunReportRequest
        from google.oauth2 import service_account

        creds = service_account.Credentials.from_service_account_info(
            sa_info,
            scopes=["https://www.googleapis.com/auth/analytics.readonly"],
        )
        client = BetaAnalyticsDataClient(credentials=creds)
        prop = f"properties/{property_id}"

        # 1) Daily traffic, bounce rate, avg session duration (last 90 days)
        daily_resp = client.run_report(
            RunReportRequest(
                property=prop,
                date_ranges=[DateRange(start_date="90daysAgo", end_date="today")],
                dimensions=[Dimension(name="date")],
                metrics=[
                    Metric(name="activeUsers"),
                    Metric(name="newUsers"),
                    Metric(name="sessions"),
                    Metric(name="engagedSessions"),
                    Metric(name="bounceRate"),
                    Metric(name="averageSessionDuration"),
                    Metric(name="screenPageViews"),
                ],
                order_bys=[OrderBy(dimension=OrderBy.DimensionOrderBy(dimension_name="date"))],
            )
        )
        daily_list: List[Dict[str, Any]] = []
        for row in daily_resp.rows:
            raw_d = row.dimension_values[0].value
            fmt_d = f"{raw_d[:4]}-{raw_d[4:6]}-{raw_d[6:8]}" if len(raw_d) == 8 else raw_d
            mv = row.metric_values
            daily_list.append(
                {
                    "date": fmt_d,
                    "active_users": _safe_int(mv[0].value),
                    "new_users": _safe_int(mv[1].value),
                    "sessions": _safe_int(mv[2].value),
                    "engaged_sessions": _safe_int(mv[3].value),
                    "bounce_rate": round(_safe_float(mv[4].value) * 100, 2),
                    "avg_duration_sec": round(_safe_float(mv[5].value), 1),
                    "page_views": _safe_int(mv[6].value),
                }
            )

        # 2) Acquisition channels (last 30 days)
        ch_resp = client.run_report(
            RunReportRequest(
                property=prop,
                date_ranges=[DateRange(start_date="30daysAgo", end_date="today")],
                dimensions=[Dimension(name="sessionDefaultChannelGroup")],
                metrics=[
                    Metric(name="sessions"),
                    Metric(name="activeUsers"),
                    Metric(name="bounceRate"),
                    Metric(name="averageSessionDuration"),
                ],
                order_bys=[OrderBy(metric=OrderBy.MetricOrderBy(metric_name="sessions"), desc=True)],
                limit=12,
            )
        )
        channels = [
            {
                "channel": r.dimension_values[0].value,
                "sessions": _safe_int(r.metric_values[0].value),
                "active_users": _safe_int(r.metric_values[1].value),
                "bounce_rate": round(_safe_float(r.metric_values[2].value) * 100, 2),
                "avg_duration_sec": round(_safe_float(r.metric_values[3].value), 1),
            }
            for r in ch_resp.rows
        ]

        # 3) Top pages with bounce rate (last 30 days)
        pg_resp = client.run_report(
            RunReportRequest(
                property=prop,
                date_ranges=[DateRange(start_date="30daysAgo", end_date="today")],
                dimensions=[Dimension(name="pagePath")],
                metrics=[
                    Metric(name="sessions"),
                    Metric(name="screenPageViews"),
                    Metric(name="bounceRate"),
                    Metric(name="averageSessionDuration"),
                ],
                order_bys=[OrderBy(metric=OrderBy.MetricOrderBy(metric_name="sessions"), desc=True)],
                limit=15,
            )
        )
        top_pages = [
            {
                "path": r.dimension_values[0].value,
                "sessions": _safe_int(r.metric_values[0].value),
                "page_views": _safe_int(r.metric_values[1].value),
                "bounce_rate": round(_safe_float(r.metric_values[2].value) * 100, 2),
                "avg_duration_sec": round(_safe_float(r.metric_values[3].value), 1),
            }
            for r in pg_resp.rows
        ]

        last30 = daily_list[-30:]
        tot_sess = sum(x["sessions"] for x in last30) or 1
        weighted_bounce = sum(x["bounce_rate"] * x["sessions"] for x in last30) / tot_sess
        weighted_dur = sum(x["avg_duration_sec"] * x["sessions"] for x in last30) / tot_sess

        return {
            "status": "ok",
            "message": "GA4 Data API 90일 수집 완료",
            "property_id": property_id,
            "daily": daily_list,
            "channels": channels,
            "top_pages": top_pages,
            "summary": {
                "sessions_30d": sum(x["sessions"] for x in last30),
                "new_users_30d": sum(x["new_users"] for x in last30),
                "bounce_rate_30d": round(weighted_bounce, 2),
                "avg_duration_sec_30d": round(weighted_dur, 1),
            },
        }
    except Exception as exc:
        print(f"[ERROR] GA4 sync failed: {exc}")
        return {
            "status": "error",
            "message": str(exc)[:240],
            "daily": [],
            "channels": [],
            "top_pages": [],
            "summary": {},
        }


def main() -> None:
    payload = {
        "updated_at": _now_kst_str(),
        "updated_ts": int(time.time() * 1000),
        "google_play": fetch_google_play_metrics(),
        "app_store": fetch_app_store_metrics(),
        "ga4": fetch_ga4_metrics(),
    }
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[OK] Wrote {OUTPUT_PATH}")
    print(
        "  status =>",
        "google_play:", payload["google_play"]["status"],
        "| app_store:", payload["app_store"]["status"],
        "| ga4:", payload["ga4"]["status"],
    )


if __name__ == "__main__":
    main()
