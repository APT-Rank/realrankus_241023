#!/usr/bin/env python3
"""
Generate Google Search Console / Naver Search Advisor compliant
sitemap.xml and rss.xml for all public RealRankus services.

Usage:
    python scripts/generate_seo_files.py
"""

from __future__ import annotations

import os
from datetime import datetime, timezone, timedelta
from email.utils import format_datetime
from pathlib import Path
from xml.sax.saxutils import escape

ROOT_DIR = Path(__file__).resolve().parent.parent
BASE_URL = "https://www.realrankus.com"
KST = timezone(timedelta(hours=9))

# All public, standalone RealRankus services (ordered by priority / importance).
# Private B2B portals (doosanenc.marketing, ktestate), admin, login callbacks,
# offline fallbacks, and duplicate-canonical pages (Guider, realReport, radarMap, board)
# are intentionally excluded to avoid Soft-404 / duplicate-canonical penalties.
SERVICES = [
    {
        "path": "/",
        "file": "index.html",
        "title": "리얼랭커스 - 입지 분석의 표준 | 아파트 입지 순위·실거래가",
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
        "path": "/price/",
        "file": "price/index.html",
        "title": "리얼랭커스 PRICE - 보기 편한 전국 아파트 실거래가",
        "description": "전국 아파트 매매·전세 실거래가, 신고가 현황, 평형별 시세 변동과 AI 가격예측을 직관적으로 조회할 수 있는 리얼랭커스 PRICE입니다.",
        "category": "실거래가",
        "changefreq": "daily",
        "priority": "0.9",
        "in_rss": True,
    },
    {
        "path": "/biz/",
        "file": "biz/index.html",
        "title": "리얼랭커스 BIZ - 지역단위 부동산 시장 현황 분석",
        "description": "전국 시·군·구 지역별 아파트 입주물량, 미분양, 전세가율, 매매수급지수 등 분양 및 시장 현황을 정량 데이터로 분석하는 리얼랭커스 BIZ입니다.",
        "category": "지역분석",
        "changefreq": "weekly",
        "priority": "0.9",
        "in_rss": True,
    },
    {
        "path": "/cityclass/",
        "file": "cityclass/index.html",
        "title": "City Class - 전국 부동산 급지표 및 도시별 백분위표",
        "description": "대한민국 전국 도시 및 자치구별 아파트 입지·시세 급지표와 백분위 분포를 한눈에 비교하는 리얼랭커스 City Class입니다.",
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
        "description": "공시가격 1억 이하, 5층 이하 저층, 분양권, 재건축 등 다양한 투자·실거주 테마별로 전국 아파트를 모아보는 리얼랭커스 Theme입니다.",
        "category": "테마검색",
        "changefreq": "weekly",
        "priority": "0.9",
        "in_rss": True,
    },
    {
        "path": "/newsinfo/",
        "file": "newsinfo/index.html",
        "title": "리얼랭커스 NEWS - 부동산·금융·경제 뉴스 모아보기",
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
        "description": "관심 아파트 단지를 선택해 도보·차량 이동 동선을 최적화하고 PDF 현장답사 계획서까지 바로 제작하는 리얼랭커스 리얼플래너입니다.",
        "category": "현장답사",
        "changefreq": "weekly",
        "priority": "0.8",
        "in_rss": True,
    },
    {
        "path": "/floorplan3d/",
        "file": "floorplan3d/index.html",
        "title": "리얼랭커스 입체 평면도 - 아파트 3D 평면도 탐색",
        "description": "전국 아파트 단지의 평형별 공간 구조와 채광·동선을 입체적으로 살펴볼 수 있는 리얼랭커스 3D 평면도 서비스입니다.",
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


def get_file_mtime(rel_path: str) -> datetime:
    full_path = ROOT_DIR / rel_path
    if full_path.exists():
        ts = os.path.getmtime(full_path)
        return datetime.fromtimestamp(ts, tz=KST)
    return datetime.now(tz=KST)


def build_sitemap() -> str:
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
        lines.append(f"    <loc>{escape(loc)}</loc>")
        for lang, href in svc.get("hreflang", []):
            lines.append(
                f'    <xhtml:link rel="alternate" hreflang="{escape(lang)}" href="{escape(href)}" />'
            )
        lines.append(f"    <lastmod>{lastmod}</lastmod>")
        lines.append(f"    <changefreq>{svc['changefreq']}</changefreq>")
        lines.append(f"    <priority>{svc['priority']}</priority>")
        lines.append("  </url>")

    lines.append("</urlset>")
    return "\n".join(lines) + "\n"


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

        lines.append("    <item>")
        lines.append(f"      <title>{escape(svc['title'])}</title>")
        lines.append(f"      <link>{escape(loc)}</link>")
        lines.append(f'      <guid isPermaLink="true">{escape(loc)}</guid>')
        lines.append(f"      <description><![CDATA[{svc['description']}]]></description>")
        lines.append(f"      <category>{escape(svc['category'])}</category>")
        lines.append(f"      <pubDate>{pub_date}</pubDate>")
        lines.append("    </item>")

    lines.append("  </channel>")
    lines.append("</rss>")
    return "\n".join(lines) + "\n"


def main() -> None:
    sitemap_xml = build_sitemap()
    rss_xml = build_rss()

    sitemap_path = ROOT_DIR / "sitemap.xml"
    rss_path = ROOT_DIR / "rss.xml"

    sitemap_path.write_text(sitemap_xml, encoding="utf-8", newline="\n")
    rss_path.write_text(rss_xml, encoding="utf-8", newline="\n")

    rss_count = sum(1 for s in SERVICES if s.get("in_rss", False))
    print(f"Generated {sitemap_path} ({len(SERVICES)} URLs)")
    print(f"Generated {rss_path} ({rss_count} items)")


if __name__ == "__main__":
    main()
