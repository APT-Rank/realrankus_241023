#!/usr/bin/env python3
"""
Generate Google Search Console / Naver Search Advisor compliant
static region SEO pages (/region/), sitemap.xml, and rss.xml
for all public RealRankus services and nationwide districts.

Usage:
    python scripts/generate_seo_files.py
"""

from __future__ import annotations

import json
import os
import re
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from html import escape as html_escape
from pathlib import Path
from typing import Any
from urllib.parse import quote
from xml.sax.saxutils import escape as xml_escape

ROOT_DIR = Path(__file__).resolve().parent.parent
REGION_DIR = ROOT_DIR / "region"
BASE_URL = "https://www.realrankus.com"
GA4_ID = "G-TEV7JMPP7S"
KST = timezone(timedelta(hours=9))
FORBIDDEN_DOTS = ("\u00b7", "\u2022", "\u2219", "\u30fb")

# All public, standalone RealRankus services (ordered by priority / importance).
# Private B2B portals (doosanenc.marketing, ktestate), admin, login callbacks,
# offline fallbacks, and duplicate-canonical pages (Guider, realReport, radarMap, board)
# are intentionally excluded to avoid Soft-404 / duplicate-canonical penalties.
SERVICES = [
    {
        "path": "/",
        "file": "index.html",
        "title": "리얼랭커스 - 입지 분석의 표준 | 아파트 입지 순위, 실거래가",
        "description": "숫자로 보는 대한민국 아파트 입지 분석의 표준, 리얼랭커스. 전국 아파트 입지 순위, 실거래가, AI 가격예측, 단지 비교, 주변 환경 레이더맵을 한눈에 확인하세요.",
        "category": "아파트분석",
        "changefreq": "daily",
        "priority": "1.0",
        "hreflang": [
            ("ko", f"{BASE_URL}/"),
            ("en", f"{BASE_URL}/en/"),
            ("x-default", f"{BASE_URL}/"),
        ],
        "in_rss": True,
    },
    {
        "path": "/region/",
        "file": "region/index.html",
        "title": "전국 지역별 아파트 입지 순위 및 실거래가 | 리얼랭커스",
        "description": "서울, 경기, 인천, 부산 등 전국 시군구별 아파트 입지 순위, 가치 총점, 최근 매매 및 전세 실거래가 TOP 30 데이터를 한눈에 비교하세요.",
        "category": "지역별순위",
        "changefreq": "weekly",
        "priority": "0.95",
        "in_rss": True,
    },
    {
        "path": "/price/",
        "file": "price/index.html",
        "title": "리얼랭커스 PRICE - 보기 편한 전국 아파트 실거래가",
        "description": "전국 아파트 매매 및 전세 실거래가, 신고가 현황, 평형별 시세 변동과 AI 가격예측을 직관적으로 조회할 수 있는 리얼랭커스 PRICE입니다.",
        "category": "실거래가",
        "changefreq": "daily",
        "priority": "0.9",
        "in_rss": True,
    },
    {
        "path": "/biz/",
        "file": "biz/index.html",
        "title": "리얼랭커스 BIZ - 지역단위 부동산 시장 현황 분석",
        "description": "전국 시군구 지역별 아파트 입주물량, 미분양, 전세가율, 매매수급지수 등 분양 및 시장 현황을 정량 데이터로 분석하는 리얼랭커스 BIZ입니다.",
        "category": "지역분석",
        "changefreq": "weekly",
        "priority": "0.9",
        "in_rss": True,
    },
    {
        "path": "/cityclass/",
        "file": "cityclass/index.html",
        "title": "City Class - 전국 부동산 급지표 및 도시별 백분위표",
        "description": "대한민국 전국 도시 및 자치구별 아파트 입지, 시세 급지표와 백분위 분포를 한눈에 비교하는 리얼랭커스 City Class입니다.",
        "category": "부동산 급지표",
        "changefreq": "weekly",
        "priority": "0.9",
        "in_rss": True,
    },
    {
        "path": "/moneyflow/",
        "file": "moneyflow/index.html",
        "title": "Money Flow - 하루 한 번 시장 지표를 읽는 습관",
        "description": "기준금리, 통화량(M2), 환율, 주가지수, 부동산 가격지수 등 핵심 거시경제 및 부동산 시장 지표를 매일 추적하는 리얼랭커스 Money Flow입니다.",
        "category": "경제시장지표",
        "changefreq": "daily",
        "priority": "0.9",
        "in_rss": True,
    },
    {
        "path": "/theme/",
        "file": "theme/index.html",
        "title": "리얼랭커스 Theme - 대한민국 아파트 테마별 검색",
        "description": "공시가격 1억 이하, 5층 이하 저층, 분양권, 재건축 등 다양한 투자 및 실거주 테마별로 전국 아파트를 모아보는 리얼랭커스 Theme입니다.",
        "category": "테마검색",
        "changefreq": "weekly",
        "priority": "0.9",
        "in_rss": True,
    },
    {
        "path": "/newsinfo/",
        "file": "newsinfo/index.html",
        "title": "리얼랭커스 NEWS - 부동산, 금융, 경제 뉴스 모아보기",
        "description": "부동산, 금융, 거시경제 주요 뉴스와 시장 브리핑을 한곳에서 빠르게 확인할 수 있는 리얼랭커스 NEWS입니다.",
        "category": "경제뉴스",
        "changefreq": "daily",
        "priority": "0.8",
        "in_rss": True,
    },
    {
        "path": "/priceCal/",
        "file": "priceCal/index.html",
        "title": "분양가 GENERATOR - 알고리즘 기반 적정 분양가 계산기",
        "description": "주변 비교 단지 시세와 입지 점수를 바탕으로 신규 아파트의 합리적인 적정 분양가를 산출하는 리얼랭커스 분양가 GENERATOR입니다.",
        "category": "분양가계산기",
        "changefreq": "monthly",
        "priority": "0.8",
        "in_rss": True,
    },
    {
        "path": "/op/",
        "file": "op/index.html",
        "title": "오피스텔랭크 - 대한민국 오피스텔 입지 분석 및 실거래가",
        "description": "전국 오피스텔의 입지 점수, 순위, 실거래가 및 수익형 부동산 핵심 지표를 데이터로 분석하는 오피스텔랭크입니다.",
        "category": "오피스텔분석",
        "changefreq": "weekly",
        "priority": "0.8",
        "in_rss": True,
    },
    {
        "path": "/realplanner/",
        "file": "realplanner/index.html",
        "title": "리얼플래너 - 아파트 현장답사(임장) 코스 설계 및 PDF 계획서",
        "description": "관심 아파트 단지를 선택해 도보 및 차량 이동 동선을 최적화하고 PDF 현장답사 계획서까지 바로 제작하는 리얼랭커스 리얼플래너입니다.",
        "category": "현장답사",
        "changefreq": "weekly",
        "priority": "0.8",
        "in_rss": True,
    },
    {
        "path": "/floorplan3d/",
        "file": "floorplan3d/index.html",
        "title": "리얼랭커스 입체 평면도 - 아파트 3D 평면도 탐색",
        "description": "전국 아파트 단지의 평형별 공간 구조와 채광, 동선을 입체적으로 살펴볼 수 있는 리얼랭커스 3D 평면도 서비스입니다.",
        "category": "입체 평면도",
        "changefreq": "weekly",
        "priority": "0.7",
        "in_rss": True,
    },
    {
        "path": "/play/",
        "file": "play/index.html",
        "title": "리얼랭커스 PLAY : 서울 30년 - 부동산 시뮬레이션",
        "description": "지난 30년간의 서울 부동산 시장 흐름을 직접 체험하며 투자 의사결정을 시뮬레이션해 보는 리얼랭커스 PLAY입니다.",
        "category": "콘텐츠",
        "changefreq": "monthly",
        "priority": "0.7",
        "in_rss": True,
    },
    {
        "path": "/mbti/",
        "file": "mbti/index.html",
        "title": "마이리얼MBTI랭커스 - 내 MBTI와 어울리는 아파트 찾기",
        "description": "나의 MBTI 성향과 라이프스타일에 가장 잘 맞는 대한민국 아파트 단지를 추천해 주는 마이리얼MBTI랭커스입니다.",
        "category": "콘텐츠",
        "changefreq": "monthly",
        "priority": "0.7",
        "in_rss": True,
    },
    {
        "path": "/summary/",
        "file": "summary/index.html",
        "title": "요약랭크 - AI가 선정하는 대한민국 아파트 입지 랭크",
        "description": "AI 입지 분석 모델을 기반으로 대한민국 주요 지역 아파트 입지 순위를 핵심만 요약해 제공하는 리얼랭커스 요약랭크입니다.",
        "category": "아파트분석",
        "changefreq": "weekly",
        "priority": "0.7",
        "in_rss": True,
    },
    {
        "path": "/en/",
        "file": "en/index.html",
        "title": "Realrankus (English) - South Korea Apartment Location Analysis & Real Transaction Prices",
        "description": "Data-driven apartment location analysis in South Korea. Explore real transaction prices, living, transport, infrastructure, and education scores on Realrankus.",
        "category": "Global",
        "changefreq": "daily",
        "priority": "0.8",
        "hreflang": [
            ("ko", f"{BASE_URL}/"),
            ("en", f"{BASE_URL}/en/"),
            ("x-default", f"{BASE_URL}/"),
        ],
        "in_rss": True,
    },
    {
        "path": "/common/policy.html",
        "file": "common/policy.html",
        "title": "리얼랭커스 서비스 이용약관",
        "description": "리얼랭커스 웹 및 모바일 앱 서비스 이용약관 안내입니다.",
        "category": "정책",
        "changefreq": "yearly",
        "priority": "0.3",
        "in_rss": False,
    },
    {
        "path": "/common/privacy.html",
        "file": "common/privacy.html",
        "title": "리얼랭커스 개인정보처리방침",
        "description": "리얼랭커스 개인정보처리방침 안내입니다.",
        "category": "정책",
        "changefreq": "yearly",
        "priority": "0.3",
        "in_rss": False,
    },
]

SIDO_DISPLAY_ORDER = [
    "서울시",
    "경기도",
    "인천시",
    "부산시",
    "대구시",
    "대전시",
    "광주시",
    "울산시",
    "세종시",
    "강원도",
    "충청북도",
    "충청남도",
    "전라북도",
    "전라남도",
    "경상북도",
    "경상남도",
    "제주도",
]


def strip_middle_dots(text: str) -> str:
    """Ensure no middle-dot glyphs appear in any generated text."""
    for ch in FORBIDDEN_DOTS:
        text = text.replace(ch, " ")
    return re.sub(r" {2,}", " ", text)


def assert_no_middle_dots(text: str, label: str) -> None:
    for ch in FORBIDDEN_DOTS:
        if ch in text:
            raise ValueError(f"Forbidden middle-dot character {ch!r} detected in {label}")


def get_file_mtime(rel_path: str) -> datetime:
    full_path = ROOT_DIR / rel_path
    if full_path.exists():
        ts = os.path.getmtime(full_path)
        return datetime.fromtimestamp(ts, tz=KST)
    return datetime.now(tz=KST)


def find_latest_month_dir() -> tuple[str, Path]:
    candidates: list[tuple[str, Path]] = []
    for entry in ROOT_DIR.iterdir():
        if entry.is_dir() and re.fullmatch(r"\d{6}", entry.name):
            if (entry / "region_map.json").exists():
                candidates.append((entry.name, entry))
    if not candidates:
        raise FileNotFoundError("No YYYYMM data directory containing region_map.json found.")
    candidates.sort(key=lambda item: item[0], reverse=True)
    return candidates[0]


def format_price_eok(val: Any) -> str:
    """Format price in 10,000 KRW units (만원) into readable 억원 string."""
    if val is None or val == "" or val == "--":
        return "-"
    try:
        num = float(val)
    except (TypeError, ValueError):
        return "-"
    if num <= 0:
        return "-"
    eok = num / 10000.0
    if eok >= 1.0:
        return f"{eok:.2f}억".rstrip("0").rstrip(".") + ("억" if not f"{eok:.2f}".rstrip("0").endswith(".") else "")
    return f"{int(round(num)):,}만원"


def format_price_clean(val: Any) -> str:
    if val is None or val == "" or val == "--":
        return "-"
    try:
        num = float(val)
    except (TypeError, ValueError):
        return "-"
    if num <= 0:
        return "-"
    if num >= 10000:
        eok = num / 10000.0
        formatted = f"{eok:.2f}".rstrip("0").rstrip(".")
        return f"{formatted}억"
    return f"{int(round(num)):,}만원"


def format_score(val: Any) -> str:
    if val is None or val == "":
        return "-"
    try:
        return f"{float(val):.1f}점"
    except (TypeError, ValueError):
        return "-"


def format_households(val: Any) -> str:
    if val is None or val == "":
        return "-"
    try:
        n = int(float(val))
        return f"{n:,}세대" if n > 0 else "-"
    except (TypeError, ValueError):
        return "-"


def extract_dong(addr: Any) -> str:
    if not addr:
        return "-"
    parts = str(addr).strip().split()
    for part in parts:
        if part.endswith(("동", "읍", "면", "가")):
            return strip_middle_dots(part)
    return strip_middle_dots(parts[-1]) if parts else "-"


def extract_station(row: dict[str, Any]) -> str:
    name = row.get("가까운역이름")
    if not name or str(name).strip() in ("", "-", "--", "nan", "None"):
        return "-"
    station_name = strip_middle_dots(str(name).strip())
    dist = row.get("가까운역거리")
    try:
        d = int(round(float(dist)))
        if 0 < d < 5000:
            return f"{station_name}역 ({d}m)"
    except (TypeError, ValueError):
        pass
    return f"{station_name}역"


def safe_slug(stem: str) -> str:
    """Convert '1168000000_Seoul_Gangnam' -> 'seoul-gangnam'."""
    parts = stem.split("_", 1)
    raw = parts[1] if len(parts) > 1 else stem
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", raw).strip("-").lower()
    return slug or stem.lower()


def load_regions(month_str: str, month_dir: Path) -> list[dict[str, Any]]:
    rm_path = month_dir / "region_map.json"
    rm_data = json.loads(rm_path.read_text(encoding="utf-8")).get("data", [])

    level1_by_code: dict[str, dict[str, Any]] = {}
    for row in rm_data:
        if row.get("Level") == "Level1":
            code = str(row.get("법정동코드", "")).strip()
            if code:
                level1_by_code[code] = row

    json_files = sorted(
        p for p in month_dir.glob("[0-9]*_*.json") if not p.stem.endswith("Korea")
    )

    regions: list[dict[str, Any]] = []
    used_slugs: set[str] = set()

    for jf in json_files:
        stem = jf.stem
        code = stem.split("_", 1)[0]
        sido_en = stem.split("_")[1] if "_" in stem else "Korea"

        meta = level1_by_code.get(code, {})
        raw_name_ko = str(meta.get("법정동명", "")).strip()

        payload = json.loads(jf.read_text(encoding="utf-8"))
        rows = payload.get("data", []) if isinstance(payload, dict) else []
        if not rows:
            continue

        if not raw_name_ko:
            # Derive Korean name from first apartment address as fallback
            addr = str(rows[0].get("법정동주소") or rows[0].get("도로명주소") or "").strip()
            addr_parts = addr.split()
            if len(addr_parts) >= 2:
                raw_name_ko = f"{addr_parts[0]} {addr_parts[1]}"
            elif addr_parts:
                raw_name_ko = addr_parts[0]
            else:
                raw_name_ko = stem

        name_ko = strip_middle_dots(raw_name_ko)
        name_parts = name_ko.split()
        sido_ko = name_parts[0] if name_parts else name_ko
        short_name = " ".join(name_parts[1:]) if len(name_parts) > 1 else name_ko

        slug = safe_slug(stem)
        if slug in used_slugs:
            slug = f"{slug}-{code[:5]}"
        used_slugs.add(slug)

        def sort_key(r: dict[str, Any]) -> tuple[float, float]:
            rk = r.get("rank")
            sc = r.get("가치 총점")
            try:
                rk_val = float(rk) if rk is not None else 999999.0
            except (TypeError, ValueError):
                rk_val = 999999.0
            try:
                sc_val = -float(sc) if sc is not None else 0.0
            except (TypeError, ValueError):
                sc_val = 0.0
            return (rk_val, sc_val)

        rows_sorted = sorted(rows, key=sort_key)
        top_apts = rows_sorted[:30]

        scores = []
        prices = []
        for r in rows_sorted:
            try:
                v = float(r.get("가치 총점"))
                if v > 0:
                    scores.append(v)
            except (TypeError, ValueError):
                pass
            try:
                p = float(r.get("매매실거래가"))
                if p > 0:
                    prices.append(p)
            except (TypeError, ValueError):
                pass

        avg_value = meta.get("avg_value")
        if avg_value is None and scores:
            avg_value = sum(scores) / len(scores)

        avg_price = meta.get("avg_price")
        if avg_price is None and prices:
            avg_price = sum(prices) / len(prices)

        mtime = datetime.fromtimestamp(os.path.getmtime(jf), tz=KST)

        regions.append(
            {
                "code": code,
                "stem": stem,
                "slug": slug,
                "sido_en": sido_en,
                "sido_ko": sido_ko,
                "name_ko": name_ko,
                "short_name": short_name,
                "complex_num": len(rows_sorted),
                "avg_value": avg_value,
                "avg_price": avg_price,
                "top_apts": top_apts,
                "month_str": month_str,
                "lastmod": mtime.strftime("%Y-%m-%d"),
            }
        )

    return regions


SHARED_CSS = """
:root {
  --bg: #f8fafc;
  --surface: #ffffff;
  --surface-2: #f1f5f9;
  --border: #e2e8f0;
  --text: #0f172a;
  --muted: #475569;
  --navy: #0f172a;
  --brand: #e43b46;
  --accent: #0284c7;
}
* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  background: var(--bg);
  color: var(--text);
  font-family: 'Noto Sans KR', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
}
a { color: inherit; text-decoration: none; }
.topbar {
  background: var(--navy);
  color: #ffffff;
  padding: 14px 20px;
  position: sticky;
  top: 0;
  z-index: 20;
  border-bottom: 1px solid rgba(255,255,255,0.08);
}
.topbar-inner {
  max-width: 1080px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 800;
  font-size: 16px;
  letter-spacing: -0.02em;
}
.brand-badge {
  background: var(--brand);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
}
.topnav {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 13px;
  color: #cbd5e1;
  flex-wrap: wrap;
}
.topnav a:hover { color: #ffffff; }
.container {
  max-width: 1080px;
  margin: 0 auto;
  padding: 24px 16px 64px;
}
.breadcrumb {
  font-size: 13px;
  color: var(--muted);
  margin-bottom: 14px;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.breadcrumb a { color: var(--accent); font-weight: 500; }
.hero {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 24px 22px;
  margin-bottom: 20px;
  box-shadow: 0 4px 18px rgba(15, 23, 42, 0.04);
}
.hero h1 {
  margin: 0 0 10px;
  font-size: clamp(21px, 3vw, 28px);
  line-height: 1.3;
  letter-spacing: -0.03em;
}
.hero p {
  margin: 0 0 18px;
  color: var(--muted);
  font-size: 14.5px;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin-bottom: 18px;
}
.kpi-card {
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px 14px;
}
.kpi-label { font-size: 12px; color: var(--muted); margin-bottom: 4px; }
.kpi-value { font-size: 19px; font-weight: 800; color: var(--text); }
.cta-row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--brand);
  color: #ffffff;
  font-weight: 700;
  font-size: 14px;
  padding: 11px 18px;
  border-radius: 9px;
}
.btn-primary:hover { opacity: 0.92; }
.btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-2);
  color: var(--text);
  border: 1px solid var(--border);
  font-weight: 600;
  font-size: 14px;
  padding: 11px 16px;
  border-radius: 9px;
}
.btn-secondary:hover { background: #e2e8f0; }
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 20px;
  margin-bottom: 20px;
}
.card h2 {
  margin: 0 0 14px;
  font-size: 18px;
  letter-spacing: -0.02em;
}
.table-wrap {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
  min-width: 640px;
}
th, td {
  padding: 10px 10px;
  border-bottom: 1px solid var(--border);
  text-align: left;
  white-space: nowrap;
}
th {
  background: var(--surface-2);
  font-weight: 700;
  color: var(--muted);
  font-size: 12.5px;
}
tr:hover td { background: #f8fafc; }
.rank-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 24px;
  border-radius: 6px;
  font-weight: 800;
  font-size: 12px;
  background: #e2e8f0;
  color: var(--text);
}
.rank-top { background: var(--brand); color: #ffffff; }
.apt-link {
  color: var(--accent);
  font-weight: 700;
}
.apt-link:hover { text-decoration: underline; }
.score-pill {
  font-weight: 700;
  color: var(--text);
}
.chip-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chip {
  display: inline-block;
  padding: 7px 12px;
  border-radius: 999px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  font-size: 13px;
  font-weight: 500;
}
.chip:hover {
  border-color: var(--accent);
  color: var(--accent);
}
.faq-item {
  padding: 12px 0;
  border-bottom: 1px solid var(--border);
}
.faq-item:last-child { border-bottom: none; }
.faq-q { font-weight: 700; margin: 0 0 6px; font-size: 15px; }
.faq-a { margin: 0; color: var(--muted); font-size: 14px; }
.sido-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
}
.region-card {
  display: block;
  padding: 13px 14px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
}
.region-card:hover {
  border-color: var(--accent);
  background: #f0f9ff;
}
.region-card-title { font-weight: 700; font-size: 14.5px; margin-bottom: 4px; }
.region-card-meta { font-size: 12.5px; color: var(--muted); }
.footer {
  margin-top: 32px;
  padding-top: 20px;
  border-top: 1px solid var(--border);
  font-size: 12.5px;
  color: var(--muted);
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}
.footer-links { display: flex; gap: 14px; flex-wrap: wrap; }
""".strip()


def ga4_snippet() -> str:
    return f"""  <script async src="https://www.googletagmanager.com/gtag/js?id={GA4_ID}"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){{dataLayer.push(arguments);}}
    gtag('js', new Date());
    gtag('config', '{GA4_ID}');
  </script>"""


def render_region_page(
    region: dict[str, Any],
    siblings: list[dict[str, Any]],
) -> str:
    month_str = region["month_str"]
    year_num = month_str[:4]
    month_num = int(month_str[4:6])
    month_label = f"{year_num}년 {month_num}월"

    name_ko = region["name_ko"]
    sido_ko = region["sido_ko"]
    slug = region["slug"]
    canonical_url = f"{BASE_URL}/region/{slug}.html"
    app_region_url = (
        f"{BASE_URL}/?reg={quote(region['sido_en'])}&sub={quote(region['stem'])}"
    )

    top_apts = region["top_apts"]
    top1_name = strip_middle_dots(str(top_apts[0].get("아파트명", ""))) if top_apts else ""
    top1_score = format_score(top_apts[0].get("가치 총점")) if top_apts else "-"
    top1_price = format_price_clean(top_apts[0].get("매매실거래가")) if top_apts else "-"

    avg_score_str = format_score(region["avg_value"])
    avg_price_str = format_price_clean(region["avg_price"])
    complex_num_str = f"{region['complex_num']:,}개"

    title = strip_middle_dots(
        f"{name_ko} 아파트 입지 순위 및 실거래가 TOP 30 ({month_label}) | 리얼랭커스"
    )
    description = strip_middle_dots(
        f"{month_label} 기준 {name_ko} 아파트 {complex_num_str} 입지 분석 순위와 최근 매매, 전세 실거래가입니다. "
        f"1위 {top1_name}({top1_score}) 등 주요 단지 입지 점수와 시세를 리얼랭커스에서 확인하세요."
    )

    # Table rows
    table_rows_html: list[str] = []
    item_list_elements: list[dict[str, Any]] = []

    for idx, apt in enumerate(top_apts, start=1):
        apt_name = strip_middle_dots(str(apt.get("아파트명", "-")))
        dong = extract_dong(apt.get("법정동주소"))
        score = format_score(apt.get("가치 총점"))
        sale_price = format_price_clean(apt.get("매매실거래가"))
        rent_price = format_price_clean(apt.get("전세실거래가"))
        households = format_households(apt.get("세대수"))
        station = extract_station(apt)
        apt_url = str(apt.get("sURL") or app_region_url).strip()
        if not apt_url.startswith("http"):
            apt_url = app_region_url

        rank_cls = "rank-badge rank-top" if idx <= 3 else "rank-badge"
        table_rows_html.append(
            "          <tr>\n"
            f'            <td><span class="{rank_cls}">{idx}</span></td>\n'
            f'            <td><a class="apt-link" href="{html_escape(apt_url)}">{html_escape(apt_name)}</a></td>\n'
            f"            <td>{html_escape(dong)}</td>\n"
            f'            <td><span class="score-pill">{html_escape(score)}</span></td>\n'
            f"            <td>{html_escape(sale_price)}</td>\n"
            f"            <td>{html_escape(rent_price)}</td>\n"
            f"            <td>{html_escape(households)}</td>\n"
            f"            <td>{html_escape(station)}</td>\n"
            "          </tr>"
        )

        if idx <= 20:
            item_list_elements.append(
                {
                    "@type": "ListItem",
                    "position": idx,
                    "name": f"{apt_name} ({name_ko} {dong})",
                    "url": apt_url,
                }
            )

    # Sibling region links
    sibling_chips_html: list[str] = []
    for sib in siblings:
        if sib["slug"] == slug:
            continue
        sib_href = f"./{sib['slug']}.html"
        sib_label = strip_middle_dots(sib["name_ko"])
        sibling_chips_html.append(
            f'        <a class="chip" href="{html_escape(sib_href)}">{html_escape(sib_label)}</a>'
        )

    # FAQ data
    faqs = [
        (
            f"{month_label} 기준 {name_ko} 아파트 입지 순위 1위는 어디인가요?",
            f"리얼랭커스 입지 분석 데이터 기준 {name_ko} 1위 단지는 {top1_name}이며 가치 총점은 {top1_score}, 최근 매매 실거래가는 {top1_price}입니다.",
        ),
        (
            f"{name_ko} 아파트 평균 입지 점수와 평균 실거래가는 얼마인가요?",
            f"{name_ko} 분석 대상 아파트 {complex_num_str}의 평균 입지 점수는 {avg_score_str}, 평균 매매 실거래가는 {avg_price_str}입니다.",
        ),
        (
            f"{name_ko} 아파트의 AI 가격예측과 3D 평면도는 어디서 볼 수 있나요?",
            f"상단 표에서 원하는 단지명을 클릭하거나 리얼랭커스 메인 서비스로 이동하면 {name_ko} 전체 단지의 AI 가격예측, 평형별 실거래가 추이, 3D 평면도, 주변 환경 레이더맵을 무료로 확인할 수 있습니다.",
        ),
    ]

    faq_html = "\n".join(
        f'      <div class="faq-item">\n'
        f'        <p class="faq-q">Q. {html_escape(strip_middle_dots(q))}</p>\n'
        f'        <p class="faq-a">{html_escape(strip_middle_dots(a))}</p>\n'
        f"      </div>"
        for q, a in faqs
    )

    ld_breadcrumb = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "리얼랭커스", "item": f"{BASE_URL}/"},
            {
                "@type": "ListItem",
                "position": 2,
                "name": "전국 지역별 아파트 순위",
                "item": f"{BASE_URL}/region/",
            },
            {
                "@type": "ListItem",
                "position": 3,
                "name": name_ko,
                "item": canonical_url,
            },
        ],
    }

    ld_itemlist = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": f"{name_ko} 아파트 입지 순위 TOP {min(20, len(top_apts))}",
        "numberOfItems": len(item_list_elements),
        "itemListElement": item_list_elements,
    }

    ld_faq = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": strip_middle_dots(q),
                "acceptedAnswer": {"@type": "Answer", "text": strip_middle_dots(a)},
            }
            for q, a in faqs
        ],
    }

    ld_json_str = (
        json.dumps([ld_breadcrumb, ld_itemlist, ld_faq], ensure_ascii=False, separators=(",", ":"))
        .replace("</", "<\\/")
    )

    html_doc = f"""<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{html_escape(title)}</title>
  <meta name="description" content="{html_escape(description)}" />
  <link rel="canonical" href="{html_escape(canonical_url)}" />
  <meta name="robots" content="index, follow" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="리얼랭커스" />
  <meta property="og:title" content="{html_escape(title)}" />
  <meta property="og:description" content="{html_escape(description)}" />
  <meta property="og:url" content="{html_escape(canonical_url)}" />
  <meta property="og:image" content="{BASE_URL}/apt-rank.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{html_escape(title)}" />
  <meta name="twitter:description" content="{html_escape(description)}" />
  <meta name="twitter:image" content="{BASE_URL}/apt-rank.png" />
  <link rel="shortcut icon" href="../apt-rank-192x192.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700;800&display=swap" />
{ga4_snippet()}
  <script type="application/ld+json">{ld_json_str}</script>
  <style>{SHARED_CSS}</style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="brand" href="../">
        <span class="brand-badge">REALRANKUS</span>
        <span>리얼랭커스</span>
      </a>
      <nav class="topnav" aria-label="주요 서비스">
        <a href="../">입지 순위</a>
        <a href="./">전국 지역 목록</a>
        <a href="../price/">실거래가</a>
        <a href="../cityclass/">급지표</a>
        <a href="../biz/">지역분석 BIZ</a>
        <a href="https://blog.realrankus.com/" target="_blank" rel="noopener">블로그</a>
      </nav>
    </div>
  </header>

  <main class="container">
    <nav class="breadcrumb" aria-label="현재 위치">
      <a href="../">홈</a>
      <span>&gt;</span>
      <a href="./">전국 지역별 아파트 순위</a>
      <span>&gt;</span>
      <span>{html_escape(name_ko)}</span>
    </nav>

    <section class="hero">
      <h1>{html_escape(name_ko)} 아파트 입지 순위 및 실거래가 TOP 30</h1>
      <p>{html_escape(month_label)} 최신 공공데이터 기반 {html_escape(name_ko)} 아파트 {html_escape(complex_num_str)} 정량 입지 평가 결과입니다. 주거, 교통, 인프라, 학군, 일자리 점수를 종합해 산출한 순위와 최근 실거래가를 확인하세요.</p>
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">분석 아파트 단지</div>
          <div class="kpi-value">{html_escape(complex_num_str)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">지역 평균 입지 점수</div>
          <div class="kpi-value">{html_escape(avg_score_str)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">평균 매매 실거래가</div>
          <div class="kpi-value">{html_escape(avg_price_str)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">입지 순위 1위 단지</div>
          <div class="kpi-value">{html_escape(top1_name or '-')}</div>
        </div>
      </div>
      <div class="cta-row">
        <a class="btn-primary" href="{html_escape(app_region_url)}">리얼랭커스에서 {html_escape(name_ko)} 전체 단지 및 AI 가격예측 보기</a>
        <a class="btn-secondary" href="../price/">실거래가 상세 보기</a>
        <a class="btn-secondary" href="../cityclass/">전국 급지표 비교</a>
      </div>
    </section>

    <section class="card">
      <h2>{html_escape(name_ko)} 아파트 입지 순위 TOP {len(top_apts)} ({html_escape(month_label)} 기준)</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>순위</th>
              <th>아파트명</th>
              <th>법정동</th>
              <th>입지 점수</th>
              <th>최근 매매가</th>
              <th>최근 전세가</th>
              <th>세대수</th>
              <th>가까운 역</th>
            </tr>
          </thead>
          <tbody>
{chr(10).join(table_rows_html)}
          </tbody>
        </table>
      </div>
    </section>

    <section class="card">
      <h2>{html_escape(name_ko)} 자주 묻는 질문</h2>
{faq_html}
    </section>

    <section class="card">
      <h2>{html_escape(sido_ko)} 다른 지역 아파트 순위 보기</h2>
      <div class="chip-list">
{chr(10).join(sibling_chips_html) if sibling_chips_html else '        <a class="chip" href="./">전국 지역 전체 보기</a>'}
      </div>
    </section>

    <footer class="footer">
      <div>리얼랭커스 (RealRankus) 데이터 기준월: {html_escape(month_label)}</div>
      <div class="footer-links">
        <a href="../">메인 서비스</a>
        <a href="./">전국 지역 목록</a>
        <a href="../common/policy.html">이용약관</a>
        <a href="../common/privacy.html">개인정보처리방침</a>
      </div>
    </footer>
  </main>
</body>
</html>
"""
    html_doc = strip_middle_dots(html_doc)
    assert_no_middle_dots(html_doc, f"region/{slug}.html")
    return html_doc


def render_hub_page(regions: list[dict[str, Any]], month_str: str) -> str:
    year_num = month_str[:4]
    month_num = int(month_str[4:6])
    month_label = f"{year_num}년 {month_num}월"

    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in regions:
        grouped[r["sido_ko"]].append(r)

    ordered_sidos = [s for s in SIDO_DISPLAY_ORDER if s in grouped]
    for s in sorted(grouped.keys()):
        if s not in ordered_sidos:
            ordered_sidos.append(s)

    total_complexes = sum(r["complex_num"] for r in regions)
    title = strip_middle_dots(
        f"전국 {len(regions)}개 시군구 아파트 입지 순위 및 실거래가 ({month_label}) | 리얼랭커스"
    )
    description = strip_middle_dots(
        f"{month_label} 기준 전국 {len(regions)}개 시군구, {total_complexes:,}개 아파트 단지의 입지 순위와 최근 매매, 전세 실거래가를 지역별로 빠르게 확인하세요."
    )
    canonical_url = f"{BASE_URL}/region/"

    sido_nav_html = "\n".join(
        f'        <a class="chip" href="#sido-{idx}">{html_escape(sido)} ({len(grouped[sido])})</a>'
        for idx, sido in enumerate(ordered_sidos, start=1)
    )

    sections_html: list[str] = []
    for idx, sido in enumerate(ordered_sidos, start=1):
        items = sorted(grouped[sido], key=lambda item: item["name_ko"])
        cards = []
        for r in items:
            meta_text = f"단지 {r['complex_num']:,}개 | 평균 {format_score(r['avg_value'])} | 매매 {format_price_clean(r['avg_price'])}"
            cards.append(
                f'        <a class="region-card" href="./{html_escape(r["slug"])}.html">\n'
                f'          <div class="region-card-title">{html_escape(r["name_ko"])}</div>\n'
                f'          <div class="region-card-meta">{html_escape(meta_text)}</div>\n'
                f"        </a>"
            )
        sections_html.append(
            f'    <section class="card" id="sido-{idx}">\n'
            f"      <h2>{html_escape(sido)} 아파트 입지 순위 ({len(items)}개 지역)</h2>\n"
            f'      <div class="sido-grid">\n'
            f"{chr(10).join(cards)}\n"
            f"      </div>\n"
            f"    </section>"
        )

    ld_breadcrumb = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "리얼랭커스", "item": f"{BASE_URL}/"},
            {
                "@type": "ListItem",
                "position": 2,
                "name": "전국 지역별 아파트 순위",
                "item": canonical_url,
            },
        ],
    }
    ld_json_str = json.dumps(ld_breadcrumb, ensure_ascii=False, separators=(",", ":")).replace(
        "</", "<\\/"
    )

    html_doc = f"""<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{html_escape(title)}</title>
  <meta name="description" content="{html_escape(description)}" />
  <link rel="canonical" href="{html_escape(canonical_url)}" />
  <meta name="robots" content="index, follow" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="리얼랭커스" />
  <meta property="og:title" content="{html_escape(title)}" />
  <meta property="og:description" content="{html_escape(description)}" />
  <meta property="og:url" content="{html_escape(canonical_url)}" />
  <meta property="og:image" content="{BASE_URL}/apt-rank.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{html_escape(title)}" />
  <meta name="twitter:description" content="{html_escape(description)}" />
  <meta name="twitter:image" content="{BASE_URL}/apt-rank.png" />
  <link rel="shortcut icon" href="../apt-rank-192x192.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700;800&display=swap" />
{ga4_snippet()}
  <script type="application/ld+json">{ld_json_str}</script>
  <style>{SHARED_CSS}</style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="brand" href="../">
        <span class="brand-badge">REALRANKUS</span>
        <span>리얼랭커스</span>
      </a>
      <nav class="topnav" aria-label="주요 서비스">
        <a href="../">입지 순위</a>
        <a href="./">전국 지역 목록</a>
        <a href="../price/">실거래가</a>
        <a href="../cityclass/">급지표</a>
        <a href="../biz/">지역분석 BIZ</a>
        <a href="https://blog.realrankus.com/" target="_blank" rel="noopener">블로그</a>
      </nav>
    </div>
  </header>

  <main class="container">
    <nav class="breadcrumb" aria-label="현재 위치">
      <a href="../">홈</a>
      <span>&gt;</span>
      <span>전국 지역별 아파트 순위</span>
    </nav>

    <section class="hero">
      <h1>전국 {len(regions)}개 시군구 아파트 입지 순위 및 실거래가</h1>
      <p>{html_escape(month_label)} 기준 전국 {total_complexes:,}개 아파트 단지의 주거, 교통, 인프라, 학군, 일자리 점수와 최근 실거래가를 지역별로 정리했습니다. 관심 지역을 선택해 TOP 30 단지를 확인하세요.</p>
      <div class="chip-list">
{sido_nav_html}
      </div>
    </section>

{chr(10).join(sections_html)}

    <footer class="footer">
      <div>리얼랭커스 (RealRankus) 데이터 기준월: {html_escape(month_label)}</div>
      <div class="footer-links">
        <a href="../">메인 서비스</a>
        <a href="../price/">실거래가</a>
        <a href="../common/policy.html">이용약관</a>
        <a href="../common/privacy.html">개인정보처리방침</a>
      </div>
    </footer>
  </main>
</body>
</html>
"""
    html_doc = strip_middle_dots(html_doc)
    assert_no_middle_dots(html_doc, "region/index.html")
    return html_doc


def generate_region_pages() -> tuple[str, list[dict[str, Any]]]:
    month_str, month_dir = find_latest_month_dir()
    regions = load_regions(month_str, month_dir)

    REGION_DIR.mkdir(parents=True, exist_ok=True)
    # Clean stale html files in region/
    expected_files = {"index.html"} | {f"{r['slug']}.html" for r in regions}
    for old_file in REGION_DIR.glob("*.html"):
        if old_file.name not in expected_files:
            old_file.unlink()

    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in regions:
        grouped[r["sido_ko"]].append(r)

    for r in regions:
        siblings = sorted(grouped[r["sido_ko"]], key=lambda item: item["name_ko"])
        html_content = render_region_page(r, siblings)
        out_path = REGION_DIR / f"{r['slug']}.html"
        out_path.write_text(html_content, encoding="utf-8", newline="\n")

    hub_html = render_hub_page(regions, month_str)
    (REGION_DIR / "index.html").write_text(hub_html, encoding="utf-8", newline="\n")

    return month_str, regions


def build_sitemap(regions: list[dict[str, Any]]) -> str:
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
        '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ]
    for svc in SERVICES:
        loc = f"{BASE_URL}{svc['path']}"
        mtime = get_file_mtime(svc["file"])
        lastmod = mtime.strftime("%Y-%m-%d")

        lines.append("  <url>")
        lines.append(f"    <loc>{xml_escape(loc)}</loc>")
        for lang, href in svc.get("hreflang", []):
            lines.append(
                f'    <xhtml:link rel="alternate" hreflang="{xml_escape(lang)}" href="{xml_escape(href)}" />'
            )
        lines.append(f"    <lastmod>{lastmod}</lastmod>")
        lines.append(f"    <changefreq>{svc['changefreq']}</changefreq>")
        lines.append(f"    <priority>{svc['priority']}</priority>")
        lines.append("  </url>")

    for r in regions:
        loc = f"{BASE_URL}/region/{r['slug']}.html"
        lines.append("  <url>")
        lines.append(f"    <loc>{xml_escape(loc)}</loc>")
        lines.append(f"    <lastmod>{r['lastmod']}</lastmod>")
        lines.append("    <changefreq>monthly</changefreq>")
        lines.append("    <priority>0.8</priority>")
        lines.append("  </url>")

    lines.append("</urlset>")
    sitemap_xml = "\n".join(lines) + "\n"
    assert_no_middle_dots(sitemap_xml, "sitemap.xml")
    return sitemap_xml


def build_rss() -> str:
    now_kst = datetime.now(tz=KST)
    now_rfc822 = format_datetime(now_kst)

    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
        "  <channel>",
        "    <title>리얼랭커스 - 입지 분석의 표준 | 아파트 실거래가</title>",
        f"    <link>{BASE_URL}/</link>",
        "    <description>입지 분석의 표준, 리얼랭커스. 전국 아파트 입지 분석, 실거래가(PRICE), 지역분석(BIZ), 부동산 급지표(City Class), 경제시장지표(Money Flow), 테마검색, 경제뉴스, 분양가계산기, 오피스텔분석, 현장답사 리얼플래너 등 전 서비스 정보를 제공합니다.</description>",
        "    <language>ko</language>",
        f"    <pubDate>{now_rfc822}</pubDate>",
        f"    <lastBuildDate>{now_rfc822}</lastBuildDate>",
        f'    <atom:link href="{BASE_URL}/rss.xml" rel="self" type="application/rss+xml" />',
        "    <image>",
        f"      <url>{BASE_URL}/apt-rank-152x152.png</url>",
        "      <title>리얼랭커스</title>",
        f"      <link>{BASE_URL}/</link>",
        "    </image>",
    ]

    for svc in SERVICES:
        if not svc.get("in_rss", False):
            continue
        loc = f"{BASE_URL}{svc['path']}"
        mtime = get_file_mtime(svc["file"])
        pub_date = format_datetime(mtime)
        svc_title = strip_middle_dots(svc["title"])
        svc_desc = strip_middle_dots(svc["description"])

        lines.append("    <item>")
        lines.append(f"      <title>{xml_escape(svc_title)}</title>")
        lines.append(f"      <link>{xml_escape(loc)}</link>")
        lines.append(f'      <guid isPermaLink="true">{xml_escape(loc)}</guid>')
        lines.append(f"      <description><![CDATA[{svc_desc}]]></description>")
        lines.append(f"      <category>{xml_escape(svc['category'])}</category>")
        lines.append(f"      <pubDate>{pub_date}</pubDate>")
        lines.append("    </item>")

    lines.append("  </channel>")
    lines.append("</rss>")
    rss_xml = "\n".join(lines) + "\n"
    assert_no_middle_dots(rss_xml, "rss.xml")
    return rss_xml


def build_llms_txt(regions: list[dict[str, Any]], month_str: str) -> str:
    year_num = month_str[:4]
    month_num = int(month_str[4:6])
    month_label = f"{year_num}년 {month_num}월"
    total_complexes = sum(r["complex_num"] for r in regions)

    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in regions:
        grouped[r["sido_ko"]].append(r)

    ordered_sidos = [s for s in SIDO_DISPLAY_ORDER if s in grouped]
    for s in sorted(grouped.keys()):
        if s not in ordered_sidos:
            ordered_sidos.append(s)

    lines = [
        "# 리얼랭커스 (RealRankus)",
        "",
        f"> 숫자로 보는 대한민국 아파트 입지 분석 및 실거래가 데이터 플랫폼입니다. ({month_label} 기준 전국 {len(regions)}개 시군구, {total_complexes:,}개 아파트 단지 분석)",
        "",
        "## 핵심 서비스",
        f"- [리얼랭커스 메인 (입지 순위 및 AI 가격예측)]({BASE_URL}/): 전국 아파트 주거, 교통, 인프라, 학군, 일자리 정량 입지 점수, 순위, AI 가격예측, 단지 비교, 주변 환경 레이더맵",
        f"- [전국 지역별 아파트 입지 순위 허브]({BASE_URL}/region/): 전국 {len(regions)}개 시군구 아파트 입지 순위 및 최근 매매, 전세 실거래가 TOP 30 정적 데이터 페이지",
        f"- [리얼랭커스 PRICE (실거래가)]({BASE_URL}/price/): 전국 아파트 매매, 전세 실거래가, 신고가 현황, 평형별 시세 변동",
        f"- [City Class (전국 부동산 급지표)]({BASE_URL}/cityclass/): 전국 도시 및 자치구별 아파트 입지, 시세 급지표 및 백분위 분포",
        f"- [리얼랭커스 BIZ (지역 시장 분석)]({BASE_URL}/biz/): 시군구별 입주물량, 미분양, 전세가율, 매매수급지수 정량 분석",
        f"- [Money Flow (거시경제 시장 지표)]({BASE_URL}/moneyflow/): 기준금리, 통화량(M2), 환율, 주가지수, 부동산 가격지수 추적",
        f"- [리얼랭커스 입체 평면도 (3D 평면도)]({BASE_URL}/floorplan3d/): 전국 아파트 평형별 3D 입체 평면도 탐색",
        f"- [리얼플래너 (현장답사 임장 코스)]({BASE_URL}/realplanner/): 아파트 현장답사 동선 최적화 및 PDF 계획서 제작",
        f"- [리얼랭커스 블로그](https://blog.realrankus.com/): 부동산 시장 데이터 브리핑 및 인사이트 아카이브",
        "",
        "## 크롤링 및 사이트 구조",
        f"- Sitemap: {BASE_URL}/sitemap.xml",
        f"- RSS: {BASE_URL}/rss.xml",
        f"- English Version: {BASE_URL}/en/",
        "",
        f"## 전국 {len(regions)}개 시군구 아파트 입지 순위 및 실거래가 페이지 ({month_label})",
    ]

    for sido in ordered_sidos:
        items = sorted(grouped[sido], key=lambda item: item["name_ko"])
        lines.append("")
        lines.append(f"### {sido}")
        for r in items:
            top1 = strip_middle_dots(str(r["top_apts"][0].get("아파트명", ""))) if r["top_apts"] else ""
            avg_price = format_price_clean(r["avg_price"])
            avg_score = format_score(r["avg_value"])
            summary = f"단지 {r['complex_num']:,}개, 평균 {avg_score}, 매매 평균 {avg_price}"
            if top1:
                summary += f", 1위 {top1}"
            lines.append(
                f"- [{r['name_ko']} 아파트 순위]({BASE_URL}/region/{r['slug']}.html): {summary}"
            )

    content = strip_middle_dots("\n".join(lines) + "\n")
    assert_no_middle_dots(content, "llms.txt")
    return content


def main() -> None:
    month_str, regions = generate_region_pages()
    sitemap_xml = build_sitemap(regions)
    rss_xml = build_rss()
    llms_txt = build_llms_txt(regions, month_str)

    sitemap_path = ROOT_DIR / "sitemap.xml"
    rss_path = ROOT_DIR / "rss.xml"
    llms_path = ROOT_DIR / "llms.txt"

    sitemap_path.write_text(sitemap_xml, encoding="utf-8", newline="\n")
    rss_path.write_text(rss_xml, encoding="utf-8", newline="\n")
    llms_path.write_text(llms_txt, encoding="utf-8", newline="\n")

    rss_count = sum(1 for s in SERVICES if s.get("in_rss", False))
    total_urls = len(SERVICES) + len(regions)
    print(f"Generated {len(regions)} region pages + hub in {REGION_DIR} (month={month_str})")
    print(f"Generated {sitemap_path} ({total_urls} URLs)")
    print(f"Generated {rss_path} ({rss_count} items)")
    print(f"Generated {llms_path} ({len(llms_txt.splitlines())} lines)")


if __name__ == "__main__":
    main()
