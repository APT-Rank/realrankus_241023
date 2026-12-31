#!/usr/bin/env python3
"""
분양예정/미생성 단지 3D 모델 자동 생성(30층 추정) 및 준공 후 실측 자동 승격(Auto-Upgrade) 스크립트.

기능:
  1. 최신 월 폴더(예: 202612)의 Searching_list.json 및 지역 JSON에서
     - (A) 3D JSON 파일이 없는 미생성 단지 (주로 분양예정/신규 단지)
     - (B) 기존 3D JSON에 `isEstimatedPresale: true` 플래그가 붙은 추정 모델 단지
     를 자동으로 수집합니다.
  2. 각 대상 단지에 대해:
     - 1순위: VWorld 건물 공간정보(WFS)에서 실측 건물 폴리곤·층수가 등록되었는지 확인
              → 등록 시 실측 모델로 자동 승격 (`isEstimatedPresale` 제거)
     - 2순위: OpenStreetMap(Overpass)에서 신축 동 배치 폴리곤 확인
              → 층수 정보가 있으면 실측 생성, 폴리곤만 있으면 **30층(90m) 추정 모델**로 생성
                (`isEstimatedPresale: true`, `estimatedFloors: 30`)
              → 아직 철거 중/공터라 신축 동 폴리곤이 없으면 안전하게 스킵
  3. `--upload-r2` 옵션 지정 시 신규 생성·승격된 JSON만 Cloudflare R2(`3d/<code>.json`)에 차분 업로드.

사용 예시:
  python complex3d/scripts/update_presale_3d_models.py --dry-run
  python complex3d/scripts/update_presale_3d_models.py --limit 20
  python complex3d/scripts/update_presale_3d_models.py --codes gA351,gOl16 --force --upload-r2
"""

import argparse
import datetime
import glob
import json
import math
import os
import sys
import time
import urllib.parse
import urllib.request

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DATA_3D_DIR = os.path.join(ROOT_DIR, "complex3d", "data", "3d")
ESTIMATED_MANIFEST_PATH = os.path.join(ROOT_DIR, "complex3d", "data", "estimated_presale_codes.json")
DEFAULT_ESTIMATED_FLOORS = 30
FLOOR_HEIGHT_M = 3.0


def load_estimated_manifest():
    if not os.path.exists(ESTIMATED_MANIFEST_PATH):
        return set()
    try:
        with open(ESTIMATED_MANIFEST_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        return set(str(x) for x in (data if isinstance(data, list) else []))
    except Exception:
        return set()


def save_estimated_manifest(codes_set):
    os.makedirs(os.path.dirname(ESTIMATED_MANIFEST_PATH), exist_ok=True)
    with open(ESTIMATED_MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(sorted(codes_set), f, ensure_ascii=False, indent=2)


def load_dotenv(env_path):
    env = {}
    if not os.path.exists(env_path):
        return env
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def detect_latest_month_dir():
    candidates = []
    for name in os.listdir(ROOT_DIR):
        full = os.path.join(ROOT_DIR, name)
        if os.path.isdir(full) and len(name) == 6 and name.isdigit():
            if os.path.exists(os.path.join(full, "Searching_list.json")):
                candidates.append(name)
    if not candidates:
        raise FileNotFoundError("Searching_list.json이 포함된 YYYYMM 폴더를 찾을 수 없습니다.")
    candidates.sort()
    return candidates[-1]


def collect_target_complexes(month_dir, force_codes=None, presale_only=False):
    sl_path = os.path.join(ROOT_DIR, month_dir, "Searching_list.json")
    with open(sl_path, "r", encoding="utf-8") as f:
        sl_rows = (json.load(f) or {}).get("data") or []

    # 지역 JSON에서 분양(예정) 여부 매핑
    presale_codes = set()
    for fp in glob.glob(os.path.join(ROOT_DIR, month_dir, "*.json")):
        bn = os.path.basename(fp)
        if bn in ("Searching_list.json", "1000000000_Korea.json"):
            continue
        try:
            with open(fp, "r", encoding="utf-8") as rf:
                rows = (json.load(rf) or {}).get("data") or []
            for r in rows:
                if not isinstance(r, dict):
                    continue
                if "분양(예정)" in str(r.values()):
                    c = str(r.get("검색코드", "")).strip()
                    if c:
                        presale_codes.add(c)
        except Exception:
            pass

    existing_files = set()
    if os.path.isdir(DATA_3D_DIR):
        existing_files = {
            os.path.splitext(fn)[0]
            for fn in os.listdir(DATA_3D_DIR)
            if fn.endswith(".json")
        }
    estimated_codes = load_estimated_manifest()

    targets = []
    for r in sl_rows:
        if not isinstance(r, dict):
            continue
        code = str(r.get("검색코드", "")).strip()
        if not code:
            continue
        lat = r.get("lat")
        lng = r.get("lng")
        if lat is None or lng is None:
            continue

        is_presale = code in presale_codes
        if force_codes is not None:
            if code not in force_codes:
                continue
            reason = "forced"
        else:
            if presale_only and not is_presale:
                continue
            if code not in existing_files:
                reason = "missing_presale" if is_presale else "missing"
            elif code in estimated_codes:
                reason = "upgrade_estimated"
            else:
                continue

        targets.append({
            "searchCode": code,
            "name": str(r.get("아파트명", "")).strip() or code,
            "lawAddr": str(r.get("법정동주소", "")).strip(),
            "lat": float(lat),
            "lng": float(lng),
            "isPresale": is_presale,
            "reason": reason,
        })

    return targets


def polygon_area_m2(ring, ref_lat):
    if not ring or len(ring) < 3:
        return 0.0
    cos_lat = math.cos(math.radians(ref_lat))
    m_per_deg_lat = 111320.0
    m_per_deg_lng = 111320.0 * cos_lat
    area = 0.0
    n = len(ring)
    for i in range(n):
        x1, y1 = ring[i][0] * m_per_deg_lng, ring[i][1] * m_per_deg_lat
        x2, y2 = ring[(i + 1) % n][0] * m_per_deg_lng, ring[(i + 1) % n][1] * m_per_deg_lat
        area += x1 * y2 - x2 * y1
    return abs(area) * 0.5


def ring_centroid(ring):
    if not ring:
        return 0.0, 0.0
    pts = ring[:-1] if len(ring) > 1 and ring[0] == ring[-1] else ring
    lng = sum(p[0] for p in pts) / len(pts)
    lat = sum(p[1] for p in pts) / len(pts)
    return lng, lat


def dist_m(lat1, lng1, lat2, lng2):
    dlat = (lat2 - lat1) * 111320.0
    dlng = (lng2 - lng1) * 111320.0 * math.cos(math.radians((lat1 + lat2) * 0.5))
    return math.hypot(dlat, dlng)


def resolve_vworld_config(env):
    key = env.get("VWORLD_API_KEY") or env.get("VWORLD_KEY") or os.environ.get("VWORLD_API_KEY", "")
    domain = env.get("VWORLD_DOMAIN") or os.environ.get("VWORLD_DOMAIN", "realrankus.com")
    if not key:
        gis_script = r"D:\real_estate_data\99_GIS_Building_shp\01_fetch_3d_from_vworld_api.py"
        if os.path.exists(gis_script):
            try:
                import re
                txt = open(gis_script, "r", encoding="utf-8").read()
                m_k = re.search(r'VWORLD_API_KEY\s*=\s*["\']([^"\']+)["\']', txt)
                m_d = re.search(r'VWORLD_DOMAIN\s*=\s*["\']([^"\']+)["\']', txt)
                if m_k:
                    key = m_k.group(1).strip()
                if m_d:
                    domain = m_d.group(1).strip()
            except Exception:
                pass
    return key, domain


def fetch_vworld_buildings(lat, lng, vworld_key, radius_m=150.0, domain="realrankus.com"):
    if not vworld_key:
        return []
    dlat = radius_m / 111320.0
    dlng = radius_m / (111320.0 * max(0.2, math.cos(math.radians(lat))))
    bbox = f"{lng - dlng:.6f},{lat - dlat:.6f},{lng + dlng:.6f},{lat + dlat:.6f},EPSG:4326"
    feats = []
    for layer_name in ("lt_c_bldginfo", "lt_c_spbd"):
        params = urllib.parse.urlencode({
            "service": "WFS",
            "version": "1.1.0",
            "request": "GetFeature",
            "typeName": layer_name,
            "srsName": "EPSG:4326",
            "output": "application/json",
            "bbox": bbox,
            "key": vworld_key,
            "domain": domain,
        })
        url = f"https://api.vworld.kr/req/wfs?{params}"
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "RealRankus-Complex3D/1.0"})
            with urllib.request.urlopen(req, timeout=12) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            feats = data.get("features") or []
            if feats:
                break
        except Exception:
            continue
    if not feats:
        return []

    out = []
    for idx, feat in enumerate(feats):
        geom = feat.get("geometry") or {}
        props = feat.get("properties") or {}
        gtype = geom.get("type")
        coords = geom.get("coordinates") or []
        rings = []
        if gtype == "Polygon" and coords:
            rings = [coords[0]]
        elif gtype == "MultiPolygon" and coords and coords[0]:
            rings = [coords[0][0]]
        if not rings or len(rings[0]) < 4:
            continue
        area = polygon_area_m2(rings[0], lat)
        if area < 180.0:
            continue
        clng, clat = ring_centroid(rings[0])
        if dist_m(lat, lng, clat, clng) > radius_m:
            continue
        grnd = props.get("grnd_flr") or props.get("gro_flo_co") or 0
        try:
            floors = int(float(grnd))
        except Exception:
            floors = 0
        if floors < 4:
            continue
        dong_nm = str(props.get("dong_nm") or props.get("buld_nm") or f"{idx + 1}동").strip()
        out.append({
            "dong": dong_nm,
            "floors": floors,
            "rings": rings,
            "area": area,
        })
    return out


OVERPASS_MIRRORS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]
_overpass_cursor = 0


def fetch_osm_footprints(lat, lng, radius_m=150.0):
    global _overpass_cursor
    query = (
        f"[out:json][timeout:15];"
        f"(way[\"building\"](around:{int(radius_m)},{lat:.6f},{lng:.6f}););"
        f"out body;>;out skel qt;"
    )
    encoded = urllib.parse.urlencode({"data": query}).encode("utf-8")
    data = None
    n_mirrors = len(OVERPASS_MIRRORS)
    start_idx = _overpass_cursor % n_mirrors
    _overpass_cursor += 1

    for attempt in range(n_mirrors):
        url = OVERPASS_MIRRORS[(start_idx + attempt) % n_mirrors]
        try:
            req = urllib.request.Request(
                url,
                data=encoded,
                headers={"User-Agent": "RealRankus-Complex3D/1.0"},
            )
            with urllib.request.urlopen(req, timeout=16) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                break
        except Exception:
            if attempt < n_mirrors - 1:
                time.sleep(1.5 * (attempt + 1))
            continue

    if data is None:
        return None

    nodes = {}
    ways = []
    for el in data.get("elements") or []:
        if el.get("type") == "node":
            nodes[el["id"]] = (el["lon"], el["lat"])
        elif el.get("type") == "way":
            ways.append(el)

    out = []
    for idx, w in enumerate(ways):
        nds = w.get("nodes") or []
        ring = [list(nodes[nid]) for nid in nds if nid in nodes]
        if len(ring) < 4:
            continue
        if ring[0] != ring[-1]:
            ring.append(ring[0])
        tags = w.get("tags") or {}
        b_type = str(tags.get("building", "")).lower()
        # 단독주택/창고/차고 등 명백한 비아파트 건물 제외
        if b_type in ("house", "detached", "garage", "shed", "hut", "roof", "greenhouse"):
            continue
        area = polygon_area_m2(ring, lat)
        # 아파트 주동 최소 바닥면적 필터 (220㎡ 이상만 채택해 구 빌라 오탐 방지)
        if area < 220.0:
            continue
        clng, clat = ring_centroid(ring)
        if dist_m(lat, lng, clat, clng) > radius_m:
            continue
        raw_lv = tags.get("building:levels")
        try:
            floors = int(float(raw_lv)) if raw_lv else 0
        except Exception:
            floors = 0
        dong_nm = str(tags.get("name") or tags.get("addr:housename") or "").strip()
        out.append({
            "dong": dong_nm,
            "floors": floors,
            "rings": [ring],
            "area": area,
        })
    return out


def estimate_line_count_from_ring(ring, ref_lat):
    """건물 바닥 폴리곤의 장축 길이(m)로 한국 아파트 표준 세대 폭(~12m) 기준 호수 라인(2~6라인) 추정."""
    if not ring or len(ring) < 3:
        return 2
    cos_lat = math.cos(math.radians(ref_lat))
    pts = [(p[0] * 111320.0 * cos_lat, p[1] * 111320.0) for p in ring]
    max_d = 0.0
    n = len(pts)
    for i in range(n):
        x1, y1 = pts[i]
        for j in range(i + 1, n):
            d = math.hypot(pts[j][0] - x1, pts[j][1] - y1)
            if d > max_d:
                max_d = d
    # 한국 아파트 평균 1호 폭 ~12m 기준 (최소 2라인, 최대 6라인)
    return max(2, min(6, int(round(max_d / 12.0))))


def build_complex_3d_json(target, raw_buildings, source_name, is_estimated, estimated_floors=DEFAULT_ESTIMATED_FLOORS):
    code = target["searchCode"]
    name = target["name"]
    buildings = []
    max_floors = 0
    total_hh = 0
    for idx, b in enumerate(raw_buildings):
        fl = b["floors"] if (not is_estimated and b.get("floors", 0) >= 4) else estimated_floors
        if fl > max_floors:
            max_floors = fl
        dong_label = b.get("dong") or (f"예정 {idx + 1}동" if is_estimated else f"{idx + 1}동")
        height_m = round(fl * FLOOR_HEIGHT_M, 1)
        line_cnt = estimate_line_count_from_ring(b["rings"][0], target["lat"])
        est_lines = [
            {"line": f"{li:02d}", "floorMin": 1, "floorMax": fl, "count": fl}
            for li in range(1, line_cnt + 1)
        ]
        b_hh = line_cnt * fl
        total_hh += b_hh
        buildings.append({
            "id": f"bd_{code}_{'est' if is_estimated else 'real'}_{idx + 1}",
            "dong": dong_label,
            "name": f"{name} {dong_label}",
            "usage": "공동주택",
            "residential": True,
            "households": b_hh,
            "floors": fl,
            "floorsBelow": 1,
            "heightM": height_m,
            "approvalDate": "",
            "piloti": False,
            "lines": est_lines,
            "units": [],
            "hardware": {"elevPass": 0, "elevEmerg": 0, "parkSelf": 0, "structure": "철근콘크리트구조"},
            "kind": "primary",
            "selectable": True,
            "label": dong_label,
            "rings": b["rings"],
        })

    payload = {
        "searchCode": code,
        "name": name,
        "lawAddr": target["lawAddr"],
        "center": {"lat": target["lat"], "lng": target["lng"]},
        "specs": {
            "totalDongCount": len(buildings),
            "totalHouseholds": total_hh,
            "maxHeightM": round(max_floors * FLOOR_HEIGHT_M, 1),
            "maxFloors": max_floors,
            "avgFloorHeightM": FLOOR_HEIGHT_M,
            "structure": "철근콘크리트구조",
            "useApprovalDate": "",
            "parking": {"totalSelf": 0, "perHousehold": None},
            "elevators": {"passenger": 0, "emergency": 0, "householdsPerElevator": None},
        },
        "buildings": buildings,
        "neighbors": [],
        "source": source_name,
        "isEstimatedPresale": bool(is_estimated),
        "updatedAt": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    }
    if is_estimated:
        payload["estimatedFloors"] = estimated_floors
    return payload


def upload_files_to_r2(file_paths, env):
    if not file_paths:
        return 0
    try:
        import boto3
        from botocore.config import Config
    except ImportError:
        print("[WARN] boto3 미설치로 R2 업로드를 건너뜁니다.")
        return 0

    endpoint = env.get("R2_ENDPOINT_URL")
    key_id = env.get("R2_ACCESS_KEY_ID")
    secret = env.get("R2_SECRET_ACCESS_KEY")
    bucket = env.get("R2_BUCKET_NAME", "realrankus-data")
    if not (endpoint and key_id and secret):
        print("[WARN] .env에 R2 자격증명이 없어 R2 업로드를 건너뜁니다.")
        return 0

    s3 = boto3.client(
        service_name="s3",
        endpoint_url=endpoint,
        aws_access_key_id=key_id,
        aws_secret_access_key=secret,
        config=Config(signature_version="s3v4"),
        region_name="auto",
    )
    uploaded = 0
    for fp in file_paths:
        key = f"data/3d/{os.path.basename(fp)}"
        s3.upload_file(fp, bucket, key, ExtraArgs={"ContentType": "application/json"})
        uploaded += 1
    return uploaded


def main():
    parser = argparse.ArgumentParser(description="분양예정/미생성 단지 3D 모델 자동 생성(30층 추정) 및 실측 자동 승격")
    parser.add_argument("--month", default="", help="대상 월 폴더 (예: 202612). 생략 시 최신 월 자동 선택")
    parser.add_argument("--codes", default="", help="특정 검색코드 콤마 구분 (예: gA351,gOl16)")
    parser.add_argument("--codes-file", default="", help="검색코드 목록 파일 경로 (1줄당 1코드)")
    parser.add_argument("--sleep", type=float, default=1.2, help="건당 요청 간격(초, 기본: 1.2)")
    parser.add_argument("--force", action="store_true", help="--codes 지정 시 기존 파일도 강제 재빌드")
    parser.add_argument("--presale-only", action="store_true", help="분양(예정) 단지만 필터링")
    parser.add_argument("--estimated-floors", type=int, default=DEFAULT_ESTIMATED_FLOORS, help="추정 모델 기본 층수 (기본: 30)")
    parser.add_argument("--limit", type=int, default=0, help="최대 처리 건수 제한 (0=전체)")
    parser.add_argument("--dry-run", action="store_true", help="대상 목록과 통계만 확인하고 실제 생성/저장 안 함")
    parser.add_argument("--upload-r2", action="store_true", help="생성/승격된 JSON만 Cloudflare R2에 차분 업로드")
    parser.add_argument("--upload-batch-size", type=int, default=30, help="R2 분할 업로드 배치 크기 (기본: 30개마다 업로드)")
    parser.add_argument("--recover-recent", action="store_true", help="최근 18시간 내 로컬 생성 파일을 R2 대기열에 편입")
    parser.add_argument("--vworld-only", action="store_true", help="VWorld WFS만 빠르게 조회 (OSM Overpass 생략)")
    args = parser.parse_args()

    month_dir = args.month or detect_latest_month_dir()
    force_codes = {c.strip() for c in args.codes.split(",") if c.strip()} if args.codes else None
    if args.codes_file and os.path.exists(args.codes_file):
        with open(args.codes_file, "r", encoding="utf-8") as cf:
            file_codes = {line.strip() for line in cf if line.strip()}
        force_codes = (force_codes | file_codes) if force_codes else file_codes
    if force_codes and not args.force:
        print("[INFO] --codes 지정으로 해당 단지만 대상에 포함합니다.")

    targets = collect_target_complexes(month_dir, force_codes=force_codes, presale_only=args.presale_only)
    if args.limit > 0:
        targets = targets[:args.limit]

    missing_pre = sum(1 for t in targets if t["reason"] == "missing_presale")
    missing_other = sum(1 for t in targets if t["reason"] == "missing")
    upgrade_est = sum(1 for t in targets if t["reason"] == "upgrade_estimated")
    print(f"[월={month_dir}] 처리 대상 총 {len(targets)}건 (분양예정 미생성={missing_pre}, 일반 미생성={missing_other}, 추정→실측 승격대기={upgrade_est})")

    if args.dry_run:
        for t in targets[:15]:
            print(f"  - [{t['reason']}] {t['name']} ({t['searchCode']}) | {t['lawAddr']}")
        if len(targets) > 15:
            print(f"  ... 외 {len(targets) - 15}건")
        return

    env = load_dotenv(os.path.join(ROOT_DIR, ".env"))
    vworld_key, vworld_domain = resolve_vworld_config(env)
    print(f"[VWorld] key={'OK' if vworld_key else 'MISSING'}, domain={vworld_domain}", flush=True)
    os.makedirs(DATA_3D_DIR, exist_ok=True)

    upgraded_real = 0
    created_est = 0
    skipped = 0
    api_errors = 0
    pending_upload = []
    total_uploaded = 0
    estimated_manifest = load_estimated_manifest()
    batch_size = max(1, int(args.upload_batch_size or 30))

    # --recover-recent 지정 시 최근 18시간 이내 로컬 생성 파일을 R2 업로드 대기열에 편입
    if args.upload_r2 and args.recover_recent and os.path.isdir(DATA_3D_DIR):
        cutoff_ts = time.time() - 18 * 3600
        for fn in os.listdir(DATA_3D_DIR):
            if not fn.endswith(".json"):
                continue
            fp = os.path.join(DATA_3D_DIR, fn)
            try:
                if os.path.getmtime(fp) >= cutoff_ts:
                    with open(fp, "r", encoding="utf-8") as rf:
                        meta = json.load(rf)
                    src = meta.get("source", "")
                    if src in ("naver_presale_estimated_30f", "osm_auto_upgraded", "vworld_auto_upgraded"):
                        pending_upload.append(fp)
                        if meta.get("isEstimatedPresale"):
                            estimated_manifest.add(os.path.splitext(fn)[0])
            except Exception:
                pass
        if pending_upload:
            print(f"[복구] 직전 생성된 로컬 파일 {len(pending_upload)}건을 R2 업로드 대기열에 편입했습니다.", flush=True)

    def flush_batch_upload():
        nonlocal pending_upload, total_uploaded
        save_estimated_manifest(estimated_manifest)
        if args.upload_r2 and pending_upload:
            cnt = upload_files_to_r2(pending_upload, env)
            total_uploaded += cnt
            print(f"  [R2 배치 업로드] {cnt}개 업로드 완료 (누적 {total_uploaded}개)", flush=True)
            pending_upload = []

    for i, t in enumerate(targets, 1):
        code = t["searchCode"]
        out_path = os.path.join(DATA_3D_DIR, f"{code}.json")

        # 1순위: VWorld 실측 건물(건축물대장) 확인 → 존재 시 실측 모델로 자동 승격
        vw_blds = fetch_vworld_buildings(t["lat"], t["lng"], vworld_key, domain=vworld_domain)
        if vw_blds:
            payload = build_complex_3d_json(t, vw_blds, "vworld_auto_upgraded", is_estimated=False)
            with open(out_path, "w", encoding="utf-8") as wf:
                json.dump(payload, wf, ensure_ascii=False, separators=(",", ":"))
            estimated_manifest.discard(code)
            upgraded_real += 1
            pending_upload.append(out_path)
            print(f"[{i}/{len(targets)}] 실측 승격(VWorld): {t['name']} ({code}) - {len(vw_blds)}개동", flush=True)
            if len(pending_upload) >= batch_size:
                flush_batch_upload()
            time.sleep(0.2)
            continue

        if args.vworld_only:
            skipped += 1
            print(f"[{i}/{len(targets)}] 스킵(VWorld 미등록): {t['name']} ({code})", flush=True)
            time.sleep(0.15)
            continue

        # 2순위: OSM 신축 동 폴리곤 확인 → 층수 있으면 실측, 없으면 30층 추정 모델 생성
        osm_blds = fetch_osm_footprints(t["lat"], t["lng"])
        if osm_blds is None:
            api_errors += 1
            print(f"[{i}/{len(targets)}] API오류(미러 3곳 모두 실패): {t['name']} ({code})", flush=True)
        elif osm_blds:
            has_real_levels = any(b.get("floors", 0) >= 4 for b in osm_blds)
            if has_real_levels:
                payload = build_complex_3d_json(t, osm_blds, "osm_auto_upgraded", is_estimated=False)
                estimated_manifest.discard(code)
                upgraded_real += 1
                tag = "실측 생성(OSM)"
            else:
                payload = build_complex_3d_json(
                    t,
                    osm_blds,
                    "naver_presale_estimated_30f",
                    is_estimated=True,
                    estimated_floors=args.estimated_floors,
                )
                estimated_manifest.add(code)
                created_est += 1
                tag = f"{args.estimated_floors}층 추정 생성"
            with open(out_path, "w", encoding="utf-8") as wf:
                json.dump(payload, wf, ensure_ascii=False, separators=(",", ":"))
            pending_upload.append(out_path)
            print(f"[{i}/{len(targets)}] {tag}: {t['name']} ({code}) - {len(osm_blds)}개동", flush=True)
            if len(pending_upload) >= batch_size:
                flush_batch_upload()
        else:
            skipped += 1
            print(f"[{i}/{len(targets)}] 스킵(동 폴리곤 미등록): {t['name']} ({code})", flush=True)

        time.sleep(max(0.3, float(args.sleep)))

    flush_batch_upload()
    print(f"\n=== 완료 === 실측 승격/생성={upgraded_real}, 30층 추정 생성={created_est}, 스킵={skipped}, API오류={api_errors}, R2 업로드={total_uploaded}", flush=True)


if __name__ == "__main__":
    main()
