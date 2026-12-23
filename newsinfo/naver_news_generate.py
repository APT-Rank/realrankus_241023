# 네이버 검색 API 예제 - 블로그 검색
import os
import sys
import re
import html
import json
import urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from difflib import SequenceMatcher
import requests
import datetime
from dateutil.relativedelta import *
import time
import pandas as pd
from urllib import parse
from fredapi import Fred
from pykrx import stock
from pykrx import bond
from bs4 import BeautifulSoup
import yfinance as yf
import pyupbit as ubt

client_id = "bK1kR34Gm1z0E39bibv1"
client_secret = "NiHhMup_9q"

path = os.path.dirname( os.path.abspath(__file__) )
temp_path = path.split('\\')

fred_key = "a7d5a17c8b520a7802d3c905fca10131"
bok_key = "570IL3KK1XG2THUF38RC"

#기준시점 선정
utcnow = datetime.datetime.now(datetime.timezone.utc)
now = utcnow + datetime.timedelta(hours=9)

date_7days_ago = now - datetime.timedelta(days=7)
date_3years_ago = now - relativedelta(years=3)
date_10years_ago = now - relativedelta(years=10)

str_now = now.strftime("%Y%m%d")
str_date_7days_ago = date_7days_ago.strftime("%Y%m%d")
str_date_10years_ago = date_10years_ago.strftime("%Y%m%d")

str_now_yf = now.strftime("%Y-%m-%d")
str_date_7days_ago_yf = date_7days_ago.strftime("%Y-%m-%d")
str_date_10years_ago_yf = date_10years_ago.strftime("%Y-%m-%d")

str_now_m = now.strftime("%Y%m")
str_date_3years_ago_m = date_3years_ago.strftime("%Y%m")
str_date_10years_ago_m = date_10years_ago.strftime("%Y%m")

str_now_y = now.strftime("%Y")
str_date_3years_ago_y = date_3years_ago.strftime("%Y")
str_date_10years_ago_y = date_10years_ago.strftime("%Y")

def check_similarity(original, compare):
    return SequenceMatcher(None, original, compare).ratio()

NEWS_TOPICS = [
    {
        "id": "real_estate",
        "label": "#부동산, 시세",
        "naver_query": "부동산 아파트 집값 전세 실거래가",
        "google_query": "부동산 OR 아파트 집값 OR 전세 실거래가",
        "max_items": 28,
    },
    {
        "id": "presale",
        "label": "#청약, 분양, 재건축",
        "naver_query": "아파트 청약 분양 재건축 재개발",
        "google_query": "아파트 청약 OR 분양 OR 재건축 OR 재개발",
        "max_items": 24,
    },
    {
        "id": "policy",
        "label": "#정책, 대출, 세금",
        "naver_query": "부동산 정책 주담대 DSR 종부세 취득세",
        "google_query": "부동산 정책 OR 주담대 OR DSR OR 종부세",
        "max_items": 24,
    },
    {
        "id": "macro",
        "label": "#금리, 환율, 거시",
        "naver_query": "기준금리 한국은행 연준 환율 물가",
        "google_query": "기준금리 OR 한국은행 OR 연준 OR 환율",
        "max_items": 22,
    },
    {
        "id": "market",
        "label": "#증시, 자산시장",
        "naver_query": "코스피 나스닥 증시 금값 비트코인",
        "google_query": "코스피 OR 나스닥 OR 증시 OR 비트코인 OR 금값",
        "max_items": 22,
    },
    {
        "id": "world",
        "label": "#세계정세, 금융",
        "naver_query": "국제금융시장 세계정세",
        "naver_queries": [
            "국제금융시장 뉴욕증시",
            "국제정세 지정학",
        ],
        "google_query": "국제금융시장 OR 뉴욕증시 OR 월가 OR 세계정세 OR 국제정세 OR 지정학",
        "google_queries": [
            "국제금융시장 OR 뉴욕증시 OR 월가 OR 미 국채 OR 글로벌 증시",
            "세계정세 OR 국제정세 OR 지정학 리스크 OR 미중 갈등 OR 중동 정세",
        ],
        "max_items": 22,
    },
]

MAJOR_MEDIA_MAP = {
    "hankyung.com": "한국경제",
    "mk.co.kr": "매일경제",
    "sedaily.com": "서울경제",
    "edaily.co.kr": "이데일리",
    "mt.co.kr": "머니투데이",
    "fnnews.com": "파이낸셜뉴스",
    "heraldcorp.com": "헤럴드경제",
    "asiae.co.kr": "아시아경제",
    "chosun.com": "조선일보",
    "joongang.co.kr": "중앙일보",
    "donga.com": "동아일보",
    "yna.co.kr": "연합뉴스",
    "yonhapnewstv.co.kr": "연합뉴스TV",
    "news1.kr": "뉴스1",
    "newsis.com": "뉴시스",
    "sbs.co.kr": "SBS",
    "kbs.co.kr": "KBS",
    "mbc.co.kr": "MBC",
    "ytn.co.kr": "YTN",
    "hankookilbo.com": "한국일보",
    "khan.co.kr": "경향신문",
    "hani.co.kr": "한겨레",
    "etnews.com": "전자신문",
    "biz.chosun.com": "조선비즈",
    "economist.co.kr": "이코노미스트",
}

MAJOR_MEDIA_NAMES = set(MAJOR_MEDIA_MAP.values())


def _clean_text(text):
    if not text:
        return ""
    s = html.unescape(str(text))
    s = re.sub(r"<[^>]+>", "", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def _norm_title(title):
    s = _clean_text(title)
    s = re.sub(r"\[[^\]]*\]", " ", s)
    s = re.sub(r"[^\w가-힣\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip().lower()


def _extract_source_from_url(url_str):
    try:
        host = parse.urlparse(url_str).netloc.lower()
        if host.startswith("www."):
            host = host[4:]
        for dom, name in MAJOR_MEDIA_MAP.items():
            if host == dom or host.endswith("." + dom):
                return name
        if "news.naver.com" in host:
            return "네이버뉴스"
        return host.split(".")[0] if host else "뉴스"
    except Exception:
        return "뉴스"


def _extract_keywords(title, desc, max_k=4):
    txt = _clean_text(title) + " " + _clean_text(desc)
    stopwords = {
        "기자", "뉴스", "보도", "관련", "대한", "통해", "위해", "따라", "이번", "올해", "내년",
        "최근", "지난", "오늘", "내일", "시장", "경우", "가운데", "것으로", "있는", "없는",
        "하는", "된다", "했다", "한다", "있다", "없다", "에서", "으로", "까지", "부터", "하며",
        "주요", "언론", "원문", "기사", "상세", "내용", "확인"
    }
    words = re.findall(r"[가-힣A-Za-z0-9]{2,10}", txt)
    freq = {}
    for w in words:
        if w.isdigit() or w in stopwords:
            continue
        freq[w] = freq.get(w, 0) + 1
    ranked = sorted(freq.items(), key=lambda x: (-x[1], -len(x[0])))
    return [w for w, _ in ranked[:max_k]]


def _has_mojibake(text):
    if not text:
        return False
    # UTF-8 바이트가 ISO-8859-1(Latin-1)로 잘못 디코딩된 깨짐 패턴 감지
    latin_ext = len(re.findall(r"[\u00C0-\u00FF]", text))
    return latin_ext >= 4 and (latin_ext / max(1, len(text))) > 0.08


def _decode_html_bytes(raw_bytes, header_encoding=None):
    # [오류] Content-Type에 charset이 없는 언론사 응답을 requests.text로 읽으면 ISO-8859-1로 오디코딩되어 한글 깨짐(mojibake) 발생
    # [개선방안] raw bytes를 UTF-8 우선 → <meta charset> / cp949 / euc-kr 순으로 안전 디코딩
    for enc in ("utf-8", "cp949", "euc-kr"):
        try:
            return raw_bytes.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw_bytes.decode(header_encoding or "utf-8", errors="ignore")


def _fetch_og_preview(url_str):
    if not url_str or "news.google.com" in url_str:
        return "", ""
    try:
        resp = requests.get(url_str, headers={"User-Agent": "Mozilla/5.0"}, timeout=3)
        if resp.status_code != 200:
            return "", ""
        head_html = _decode_html_bytes(resp.content[:40000], resp.encoding)
        soup = BeautifulSoup(head_html, "html.parser")
        og_img = ""
        og_desc = ""
        img_tag = soup.find("meta", property="og:image") or soup.find("meta", attrs={"name": "twitter:image"})
        if img_tag and img_tag.get("content"):
            og_img = str(img_tag.get("content")).strip()
            if og_img.startswith("//"):
                og_img = "https:" + og_img
            elif not og_img.startswith("http"):
                og_img = ""
        desc_tag = soup.find("meta", property="og:description") or soup.find("meta", attrs={"name": "description"})
        if desc_tag and desc_tag.get("content"):
            cand_desc = _clean_text(desc_tag.get("content"))
            if not _has_mojibake(cand_desc):
                og_desc = cand_desc
        return og_img, og_desc
    except Exception:
        return "", ""


def _parse_pub_ts(pub_date_str):
    if not pub_date_str:
        return 0
    try:
        dt = parsedate_to_datetime(pub_date_str)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.timezone(datetime.timedelta(hours=9)))
        return int(dt.timestamp() * 1000)
    except Exception:
        return 0


def _fetch_naver_news(query, sort="sim", display=40):
    enc_text = urllib.parse.quote(query)
    url = f"https://openapi.naver.com/v1/search/news.json?query={enc_text}&start=1&display={display}&sort={sort}"
    try:
        req = urllib.request.Request(url)
        req.add_header("X-Naver-Client-Id", client_id)
        req.add_header("X-Naver-Client-Secret", client_secret)
        with urllib.request.urlopen(req, timeout=10) as resp:
            if resp.getcode() != 200:
                return []
            data = json.loads(resp.read().decode("utf-8"))
            out = []
            for idx, item in enumerate(data.get("items", [])):
                title = _clean_text(item.get("title", ""))
                desc = _clean_text(item.get("description", ""))
                orig_link = str(item.get("originallink") or "").strip()
                naver_link = str(item.get("link") or "").strip().replace("http://", "https://")
                primary_link = naver_link if "news.naver" in naver_link else (orig_link or naver_link)
                if not title or not primary_link:
                    continue
                pub_date = item.get("pubDate", "")
                source = _extract_source_from_url(orig_link or naver_link)
                out.append({
                    "title": title,
                    "description": desc,
                    "link": primary_link,
                    "originallink": orig_link or primary_link,
                    "pubDate": pub_date,
                    "pubTs": _parse_pub_ts(pub_date),
                    "source": source,
                    "originType": "naver",
                    "rankBonus": max(0, 18 - idx) if sort == "sim" else max(0, 8 - idx // 2),
                })
            return out
    except Exception as e:
        print(f"[NaverNews] fetch failed ({query}, {sort}):", e)
        return []


def _fetch_google_news_rss(query, max_items=30):
    enc_text = urllib.parse.quote(query)
    url = f"https://news.google.com/rss/search?q={enc_text}&hl=ko&gl=KR&ceid=KR:ko"
    try:
        resp = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=10)
        if resp.status_code != 200:
            return []
        root = ET.fromstring(resp.content)
        out = []
        items = root.findall(".//item")[:max_items]
        for idx, elem in enumerate(items):
            raw_title = _clean_text(elem.findtext("title", ""))
            source_el = elem.find("source")
            source_name = _clean_text(source_el.text) if (source_el is not None and source_el.text) else ""
            # Google News 제목 끝의 " - 언론사명" 제거
            if source_name and raw_title.endswith(" - " + source_name):
                title = raw_title[: -(len(source_name) + 3)].strip()
            else:
                parts = raw_title.rsplit(" - ", 1)
                if len(parts) == 2 and len(parts[1]) <= 20:
                    title = parts[0].strip()
                    if not source_name:
                        source_name = parts[1].strip()
                else:
                    title = raw_title
            link = (elem.findtext("link", "") or "").strip()
            desc = _clean_text(elem.findtext("description", ""))
            # Google RSS description이 제목과 거의 같으면 간결화
            if desc and source_name and desc.endswith(source_name):
                desc = desc[: -len(source_name)].strip()
            if not desc or check_similarity(title, desc) > 0.85:
                desc = f"{source_name or '주요 언론'} 보도, 원문 기사에서 상세 내용을 확인하세요."
            pub_date = elem.findtext("pubDate", "") or ""
            if not title or not link:
                continue
            out.append({
                "title": title,
                "description": desc,
                "link": link,
                "originallink": link,
                "pubDate": pub_date,
                "pubTs": _parse_pub_ts(pub_date),
                "source": source_name or "구글뉴스",
                "originType": "google",
                "rankBonus": max(0, 22 - idx),
            })
        return out
    except Exception as e:
        print(f"[GoogleRSS] fetch failed ({query}):", e)
        return []


def generateMultiSourceNews():
    now_ts = int(now.timestamp() * 1000)
    all_curated = []
    global_seen_norm = []

    for topic in NEWS_TOPICS:
        cat_id = topic["id"]
        cat_label = topic["label"]
        candidates = []
        naver_queries = topic.get("naver_queries") or [topic["naver_query"]]
        google_queries = topic.get("google_queries") or [topic["google_query"]]
        per_naver_sim = max(18, 35 // len(naver_queries))
        per_naver_date = max(14, 25 // len(naver_queries))
        per_google = max(18, 30 // len(google_queries))
        for nq in naver_queries:
            candidates.extend(_fetch_naver_news(nq, sort="sim", display=per_naver_sim))
            candidates.extend(_fetch_naver_news(nq, sort="date", display=per_naver_date))
        for gq in google_queries:
            candidates.extend(_fetch_google_news_rss(gq, max_items=per_google))

        # 1) 유사 제목 클러스터링으로 중복 제거 + 동시 보도(주목도) 카운트 누적
        clusters = []
        for cand in candidates:
            norm = _norm_title(cand["title"])
            if len(norm) < 4:
                continue
            matched = None
            for cl in clusters:
                if check_similarity(norm, cl["_norm"]) >= 0.48:
                    matched = cl
                    break
            if matched is not None:
                matched["relatedCount"] += 1
                matched["_rankBonus"] = max(matched["_rankBonus"], cand["rankBonus"])
                if len(matched["relatedArticles"]) < 4:
                    rel_link = cand["link"] or cand["originallink"]
                    if rel_link and rel_link != matched["link"] and all(r["link"] != rel_link for r in matched["relatedArticles"]):
                        matched["relatedArticles"].append({
                            "title": cand["title"],
                            "source": cand["source"],
                            "link": rel_link,
                        })
                # 요약 본문이 더 풍부한 네이버 기사로 대표 기사 보강
                if matched["originType"] == "google" and cand["originType"] == "naver" and len(cand["description"]) > len(matched["description"]):
                    matched["description"] = cand["description"]
                    matched["link"] = cand["link"]
                    matched["originallink"] = cand["originallink"]
                    if cand["source"] in MAJOR_MEDIA_NAMES:
                        matched["source"] = cand["source"]
                if cand["pubTs"] > matched["pubTs"]:
                    matched["pubTs"] = cand["pubTs"]
                    matched["pubDate"] = cand["pubDate"]
            else:
                entry = dict(cand)
                entry["_norm"] = norm
                entry["_rankBonus"] = cand["rankBonus"]
                entry["relatedCount"] = 1
                entry["relatedArticles"] = []
                entry["category"] = cat_id
                entry["categoryLabel"] = cat_label
                clusters.append(entry)

        # 2) 주목도 점수(Attention Score) 계산: 동시보도 수 + 주요 언론사 + 검색 랭크 + 최신성
        for cl in clusters:
            age_hours = max(0.0, (now_ts - cl["pubTs"]) / 3600000.0) if cl["pubTs"] > 0 else 48.0
            recency_score = max(0.0, 30.0 - age_hours * 0.65)
            cluster_score = min(45.0, (cl["relatedCount"] - 1) * 16.0)
            media_score = 12.0 if cl["source"] in MAJOR_MEDIA_NAMES else 4.0
            total_score = round(cl["_rankBonus"] + recency_score + cluster_score + media_score, 1)
            cl["attentionScore"] = total_score
            cl["isHot"] = (cl["relatedCount"] >= 2) or (total_score >= 52.0)

        clusters.sort(key=lambda x: (x["attentionScore"], x["pubTs"]), reverse=True)

        # 3) 카테고리 간 중복 제거하며 상위 max_items 선별
        picked = 0
        for cl in clusters:
            if any(check_similarity(cl["_norm"], seen) >= 0.55 for seen in global_seen_norm):
                continue
            global_seen_norm.append(cl["_norm"])
            all_curated.append({
                "title": cl["title"],
                "description": cl["description"],
                "ogDescription": "",
                "image": "",
                "keywords": _extract_keywords(cl["title"], cl["description"]),
                "link": cl["link"],
                "originallink": cl["originallink"],
                "pubDate": cl["pubDate"],
                "pubTs": cl["pubTs"],
                "category": cl["category"],
                "categoryLabel": cl["categoryLabel"],
                "source": cl["source"],
                "originType": cl["originType"],
                "relatedCount": cl["relatedCount"],
                "relatedArticles": cl.get("relatedArticles", []),
                "attentionScore": cl["attentionScore"],
                "isHot": cl["isHot"],
            })
            picked += 1
            if picked >= topic["max_items"]:
                break

    all_curated.sort(key=lambda x: (x["attentionScore"], x["pubTs"]), reverse=True)

    # 상위 주목 기사 35건에 대해 경량 OG 썸네일·확장 요약 보강
    for item in all_curated[:35]:
        og_img, og_desc = _fetch_og_preview(item["link"] or item["originallink"])
        if og_img:
            item["image"] = og_img
        if og_desc and len(og_desc) > len(item["description"]):
            item["ogDescription"] = og_desc

    payload = {
        "lastBuildDate": now.strftime("%a, %d %b %Y %H:%M:%S +0900"),
        "categories": [{"id": "all", "label": "#전체"}] + [{"id": t["id"], "label": t["label"]} for t in NEWS_TOPICS],
        "total": len(all_curated),
        "items": all_curated,
    }

    with open(path + '/news.json', 'w', encoding='utf-8') as f:
        json.dump(payload, f, ensure_ascii=False, indent=4)
    print(f"[MultiSourceNews] saved {len(all_curated)} curated items across {len(NEWS_TOPICS)} topics.")


def generateNews(type, searchText):
    encText = urllib.parse.quote(searchText)

    if(type == "News"):
        url = "https://openapi.naver.com/v1/search/news.json?query=" + encText + "&start=1&display=100&sort=date" # JSON 결과
        #url = "https://openapi.naver.com/v1/search/news.json?query=" + encText + "&start=1&display=30&sort=sim" # JSON 결과
    if(type == "Blog"):
        #url = "https://openapi.naver.com/v1/search/blog.json?query=" + encText + "&start=1&display=30&sort=date" # JSON 결과
        url = "https://openapi.naver.com/v1/search/blog.json?query=" + encText + "&start=1&display=100&sort=sim" # JSON 결과
    
    # url = "https://openapi.naver.com/v1/search/blog.xml?query=" + encText # XML 결과

    request = urllib.request.Request(url)
    request.add_header("X-Naver-Client-Id",client_id)
    request.add_header("X-Naver-Client-Secret",client_secret)
    response = urllib.request.urlopen(request)
    rescode = response.getcode()

    cleared_news = []

    if(rescode==200):
        response_body = response.read()
        #print(response_body.decode('utf-8'))
        json_obj = json.loads(response_body.decode('utf-8'))

        content_length = len(json_obj['items'])
        for i in range(content_length):
            link_name = str(json_obj['items'][i]['link'])
            if 'news.naver' in link_name:
                cleared_title = str(json_obj['items'][i]['title'])
                cleared_title = cleared_title.replace("&apos;", "")
                cleared_title = cleared_title.replace("&quot;", "")
                cleared_title = cleared_title.replace("&lt;", "")
                cleared_title = cleared_title.replace("&gt;", "")
                cleared_title = cleared_title.replace("<b>", "")
                cleared_title = cleared_title.replace("</b>", "")
                #print(cleared_title)
                if i == 0:
                    cleared_news.append(json_obj['items'][i])

                else:
                    compare_result = []
                    for k in range(i):
                        compare_title = str(json_obj['items'][k]['title'])
                        compare_title = compare_title.replace("&apos;", "")
                        compare_title = compare_title.replace("&quot;", "")
                        compare_title = compare_title.replace("&lt;", "")
                        compare_title = compare_title.replace("&gt;", "")
                        compare_title = compare_title.replace("<b>", "")
                        compare_title = compare_title.replace("</b>", "")

                        compare_ratio = check_similarity(cleared_title, compare_title)
                        compare_result.append(compare_ratio)

                    print(max(compare_result))

                    if max(compare_result) < 0.45:
                        print(json_obj['items'][i]['title'])
                        cleared_news.append(json_obj['items'][i])

                    #print(cleared_news)

                    if len(cleared_news) == 30:
                        json_obj['items'] = cleared_news
                        break;
            else:
                None
        
        #print(json_obj['items'])

        if(type == "News"):
            with open(path + '/news.json', 'w', encoding='utf-8') as f:
                json.dump(json_obj, f, ensure_ascii=False, indent=4)

        if(type == "Blog"):
            with open(path + '/blogs.json', 'w', encoding='utf-8') as f:
                json.dump(json_obj, f, ensure_ascii=False, indent=4)

    else:
        print("Error Code:" + rescode)
    

generateMultiSourceNews()
generateNews("Blog", "부동산, 아파트, 아파트랭크")



########## 여기서부터는 시장현황 시간단위 업데이트 ###############
def save_RealTime_currency_info():
    currency_url = 'https://quotation-api-cdn.dunamu.com/v1/forex/recent?codes=FRX.KRWUSD,FRX.KRWJPY,FRX.KRWEUR'
    response = requests.get(currency_url)
    result = json.loads(response.text)

    currency_USD = result[0]['basePrice']
    currency_JPY = result[1]['basePrice']
    currency_EUR = result[2]['basePrice']

    return currency_USD, currency_JPY, currency_EUR

def save_RealTime_KOR_Stock_info(stock):
    stock_url = 'https://polling.finance.naver.com/api/realtime?query=SERVICE_INDEX:KOSPI,KOSDAQ,KPI200'
    response = requests.get(stock_url)
    result = json.loads(response.text)    
    if stock == "KOSPI":
        KOR_stock_num = (result['result']['areas'][0]['datas'][0]['nv']) / 100
        KOR_stock_updown = (result['result']['areas'][0]['datas'][0]['cv']) / 100
        KOR_stock_updown_percent = (result['result']['areas'][0]['datas'][0]['cr'])
    if stock == "KOSDAQ":
        KOR_stock_num = (result['result']['areas'][0]['datas'][1]['nv']) / 100
        KOR_stock_updown = (result['result']['areas'][0]['datas'][1]['cv']) / 100
        KOR_stock_updown_percent = (result['result']['areas'][0]['datas'][1]['cr'])
    if stock == "KOSPI200":
        KOR_stock_num = (result['result']['areas'][0]['datas'][2]['nv']) / 100
        KOR_stock_updown = (result['result']['areas'][0]['datas'][2]['cv']) / 100
        KOR_stock_updown_percent = (result['result']['areas'][0]['datas'][2]['cr'])                

    return KOR_stock_num, KOR_stock_updown, KOR_stock_updown_percent, stock

def save_RealTime_KOR_Currency_info(symbol):
    if symbol == "USDKRW":
        code = 'FX_USDKRW'
    elif symbol == "JPYKRW":
        code = 'FX_JPYKRW'
    elif symbol == "EURKRW":
        code = 'FX_EURKRW'
    elif symbol == "CNYKRW":
        code = 'FX_CNYKRW'        
    else:
        code = symbol

    url = f'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=exchange&reutersCode={code}'
    try:
        response = requests.get(url)
        result = response.json()
        if result.get('isSuccess') == True:
            num = float(result['result']['closePrice'].replace(',', ''))
            updown = float(result['result']['fluctuations'].replace(',', ''))
            updown_percent = float(result['result']['fluctuationsRatio'].replace(',', ''))
            if result['result']['fluctuationsType']['name'] == 'FALLING':
                updown = -updown
                updown_percent = -updown_percent
        else:
            num, updown, updown_percent = 0.0, 0.0, 0.0
    except:
        num, updown, updown_percent = 0.0, 0.0, 0.0

    return num, updown, updown_percent, symbol

def _safe_naver_float(val, default=0.0):
    if val is None:
        return default
    s = str(val).replace(',', '').strip()
    if not s or s == '-':
        return default
    try:
        return float(s)
    except ValueError:
        return default

def save_RealTime_KOR_Oil_info(symbol):
    if symbol == "Dubai":
        url = 'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=energy&reutersCode=DCBc1'
        try:
            # [오류] 네이버 두바이유(DCBc1) API가 closePrice는 정상 반환하나 fluctuations/fluctuationsRatio를 '-', fluctuationsType을 null로 반환 시 float('-') ValueError로 closePrice까지 0.0으로 유실됨
            # [개선방안] 각 필드를 개별 안전 파싱(_safe_naver_float)하고 fluctuationsType None 가드를 적용해 현재가(closePrice)를 정상 보존
            response = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=10)
            result = response.json()
            if result.get('isSuccess') == True and isinstance(result.get('result'), dict):
                res_data = result['result']
                num = _safe_naver_float(res_data.get('closePrice'), 0.0)
                updown = _safe_naver_float(res_data.get('fluctuations'), 0.0)
                updown_percent = _safe_naver_float(res_data.get('fluctuationsRatio'), 0.0)
                fluct_type = (res_data.get('fluctuationsType') or {}).get('name')
                if fluct_type == 'FALLING':
                    updown = -abs(updown)
                    updown_percent = -abs(updown_percent)
            else:
                num, updown, updown_percent = 0.0, 0.0, 0.0
            return round(num, 2), round(updown, 2), round(updown_percent, 2), symbol
        except Exception as e:
            print("Dubai oil fetch error:", e)
            return 0.0, 0.0, 0.0, symbol

    if symbol == "WTI" or symbol == "YF_WTI":
        yf_symbol = 'CL=F'
    elif symbol == "Brent" or symbol == "YF_Brent":
        yf_symbol = 'BZ=F'
    else:
        return 0.0, 0.0, 0.0, symbol

    ticker = yf.Ticker(yf_symbol)
    info = ticker.info
    num = info.get('regularMarketPrice', 0.0)
    updown = info.get('regularMarketChange', 0.0)
    updown_percent = info.get('regularMarketChangePercent', 0.0)
    
    return round(num, 2), round(updown, 2), round(updown_percent, 2), symbol

def save_RealTime_US_Stock_info(symbol):
    if symbol == "DOW":
        yf_symbol = '^DJI'
    elif symbol == "NAS":
        yf_symbol = '^IXIC'
    elif symbol == "SNP":
        yf_symbol = '^GSPC'
    else:
        yf_symbol = symbol

    ticker = yf.Ticker(yf_symbol)
    info = ticker.info
    num = info.get('regularMarketPrice', 0.0)
    updown = info.get('regularMarketChange', 0.0)
    updown_percent = info.get('regularMarketChangePercent', 0.0)

    return round(num, 2), round(updown, 2), round(updown_percent, 2), symbol
   
"""   
def save_YF_realtime_info(symbol):
    symbols = yf.Ticker(symbol)    
    relatime = symbols.info
    relatime_current = relatime['ask']
    relatime_prev = relatime['previousClose']
    realtime_gap = relatime_prev - relatime_current
    realtime_percentage = (1-relatime_current/relatime_prev) * 100

    symbol_name = ""

    if symbol == "GC=F":
        symbol_name = "YF_Gold"
    if symbol == "SI=F":
        symbol_name = "YF_Silver"
    if symbol == "HG=F":
        symbol_name = "YF_Copper"
    if symbol == "CL=F":
        symbol_name = "YF_WTI"
    if symbol == "BZ=F":
        symbol_name = "YF_Brent"
    if symbol == "DX-Y.NYB":
        symbol_name = "YF_Dollar_Index"

    return relatime_current, round(realtime_gap, 2), round(realtime_percentage, 2), symbol_name
"""

def save_YF_realtime_info(symbol):
    if symbol == "GC=F":
        url = 'https://finance.yahoo.com/quote/GC=F'
        symbol_name = "YF_Gold"

    if symbol == "SI=F":
        url = 'https://finance.yahoo.com/quote/SI=F'
        symbol_name = "YF_Silver"

    if symbol == "HG=F":
        url = 'https://finance.yahoo.com/quote/HG=F'
        symbol_name = "YF_Copper"

    if symbol == "CL=F":
        url = 'https://finance.yahoo.com/quote/CL=F'
        symbol_name = "YF_WTI"

    if symbol == "BZ=F":
        url = 'https://finance.yahoo.com/quote/BZ=F'
        symbol_name = "YF_Brent"

    if symbol == "DX-Y.NYB":
        url = 'https://finance.yahoo.com/quote/DX-Y.NYB'
        symbol_name = "YF_Dollar_Index"        

    response = requests.get(url)
    if response.status_code == 200:
        html = response.text
        soup = BeautifulSoup(html, 'html.parser')
        val_tag = soup.find('div', {'id': 'quote-header-info'})
        val = val_tag.find('fin-streamer', {'data-field': 'regularMarketPrice'})        
        diff = val_tag.find('fin-streamer', {'data-field': 'regularMarketChange'})
        rate = val_tag.find('fin-streamer', {'data-field': 'regularMarketChangePercent'})
        txt = rate.string
        txt = txt.replace("(", " ")
        txt = txt.replace(")", "")        
        txt = txt.replace("%", "")

        val_txt = val.string
        val_txt = val_txt.replace(",", "")

        current_val = float(val_txt)
        current_diff = float(diff.string)
        current_rate = float(txt)

    return current_val, current_diff, current_rate, symbol_name 

def save_crypto_currency_info(symbol):
    # 1. Try Upbit API directly with a short timeout (2s)
    try:
        url = f"https://api.upbit.com/v1/ticker?markets={symbol}"
        res = requests.get(url, timeout=2)
        if res.status_code == 200:
            data = res.json()
            if data and len(data) > 0:
                current_price = float(data[0]['trade_price'])
                open_price = float(data[0]['opening_price'])
                price_gap = current_price - open_price
                price_percentage = (1 - open_price / current_price) * 100 if current_price else 0.0
                return round(current_price, 2), float(round(price_gap, 2)), float(round(price_percentage, 2)), symbol
    except Exception:
        pass

    # 2. Try Binance API (fallback for overseas / cloud environments like GitHub Actions where Upbit is blocked)
    try:
        coin = symbol.split('-')[1] if '-' in symbol else symbol
        pair = f"{coin}USDT"
        for b_url in [f"https://api.binance.com/api/v3/ticker/24hr?symbol={pair}", f"https://data-api.binance.vision/api/v3/ticker/24hr?symbol={pair}"]:
            try:
                res = requests.get(b_url, timeout=3)
                if res.status_code == 200:
                    d = res.json()
                    current_price = float(d['lastPrice'])
                    open_price = float(d['openPrice'])
                    price_gap = current_price - open_price
                    price_percentage = (1 - open_price / current_price) * 100 if current_price else 0.0
                    return round(current_price, 2), float(round(price_gap, 2)), float(round(price_percentage, 2)), symbol
            except Exception:
                continue
    except Exception:
        pass

    # 3. Try Yahoo Finance fallback
    try:
        coin = symbol.split('-')[1] if '-' in symbol else symbol
        yf_symbol = f"{coin}-USD"
        ticker = yf.Ticker(yf_symbol)
        current_price = float(ticker.fast_info['last_price'])
        prev_close = float(ticker.fast_info['previous_close'])
        price_gap = current_price - prev_close
        price_percentage = (1 - prev_close / current_price) * 100 if current_price else 0.0
        return round(current_price, 2), float(round(price_gap, 2)), float(round(price_percentage, 2)), symbol
    except Exception:
        pass

    # 4. Fallback to existing value from moneyflow/market_hourly_info.json if available
    try:
        repo_root = os.path.abspath(os.path.join(path, ".."))
        cached_file = os.path.join(repo_root, "moneyflow", "market_hourly_info.json")
        if os.path.exists(cached_file):
            with open(cached_file, 'r', encoding='utf-8') as f:
                cached_data = json.load(f)
                if symbol in cached_data:
                    return float(cached_data[symbol].get('value', 0.0)), float(cached_data[symbol].get('diff', 0.0)), float(cached_data[symbol].get('rate', 0.0)), symbol
    except Exception:
        pass

    return 0.0, 0.0, 0.0, symbol

def save_YF_realtime_Bond(symbol):
    if symbol == "^FVX":
        url = 'https://finance.yahoo.com/quote/^FVX'
        symbol_name = "YF_US_Bond_5y"

    if symbol == "^TNX":
        url = 'https://finance.yahoo.com/quote/^TNX'
        symbol_name = "YF_US_Bond_10y"

    if symbol == "^TYX":
        url = 'https://finance.yahoo.com/quote/^TYX'
        symbol_name = "YF_US_Bond_30y"

    response = requests.get(url)
    if response.status_code == 200:
        html = response.text
        soup = BeautifulSoup(html, 'html.parser')
        val_tag = soup.find('div', {'id': 'quote-header-info'})
        val = val_tag.find('fin-streamer', {'data-field': 'regularMarketPrice'})        
        diff = val_tag.find('fin-streamer', {'data-field': 'regularMarketChange'})
        rate = val_tag.find('fin-streamer', {'data-field': 'regularMarketChangePercent'})
        txt = rate.string
        txt = txt.replace("(", " ")
        txt = txt.replace(")", "")        
        txt = txt.replace("%", "")

        current_val = float(val.string)
        current_diff = float(diff.string)
        current_rate = float(txt)

    return current_val, current_diff, current_rate, symbol_name

def save_RealTime_Naver_Bond_info(symbol):
    if symbol == "KR3YT_Bond":
        url = 'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=bond&reutersCode=KR3YT%3DRR'    

    if symbol == "KR5YT_Bond":
        url = 'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=bond&reutersCode=KR5YT%3DRR'

    if symbol == "KR10YT_Bond":
        url = 'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=bond&reutersCode=KR10YT%3DRR'

    if symbol == "KR30YT_Bond":
        url = 'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=bond&reutersCode=KR30YT%3DRR'

    if symbol == "US3YT_Bond":
        url = 'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=bond&reutersCode=US3YT%3DRR'  

    if symbol == "US5YT_Bond":
        url = 'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=bond&reutersCode=US5YT%3DRR'

    if symbol == "US10YT_Bond":
        url = 'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=bond&reutersCode=US10YT%3DRR'

    if symbol == "US30YT_Bond":
        url = 'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=bond&reutersCode=US30YT%3DRR'

    if symbol == "Dollar_Index":
        url = 'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=exchange&reutersCode=.DXY'        

    response = requests.get(url)
    result = json.loads(response.text)
    val = ""
    diff = ""
    rate =""

    if result['isSuccess'] == True:
        val = result['result']['closePrice']
        diff = result['result']['fluctuations']
        rate = result['result']['fluctuationsRatio']
    
    return val, diff, rate, symbol

def save_RealTime_Naver_Metal_info(symbol):
    if symbol == "YF_Gold":
        url = 'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=metals&reutersCode=GCcv1'    

    if symbol == "YF_Copper":
        url = 'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=metals&reutersCode=HGcv1'

    if symbol == "YF_Silver":
        url = 'https://m.stock.naver.com/front-api/marketIndex/productDetail?category=metals&reutersCode=SIcv1'

    response = requests.get(url)
    result = json.loads(response.text)
    val = ""
    diff = ""
    rate =""

    if result['isSuccess'] == True:
        val = result['result']['closePrice']
        diff = result['result']['fluctuations']
        rate = result['result']['fluctuationsRatio']
    
    return val, diff, rate, symbol

def market_hourly_info():
    df_list = []

    #RealTime_Currency = save_RealTime_currency_info()
    #df_list.append(RealTime_Currency)
    #print("하나은행 환율:", RealTime_Currency)

    RealTime_KOR_Stock_KOSPI = save_RealTime_KOR_Stock_info("KOSPI")
    df_list.append(RealTime_KOR_Stock_KOSPI)
    print("네이버 주식(코스피):", RealTime_KOR_Stock_KOSPI)

    RealTime_KOR_Stock_KOSDAQ = save_RealTime_KOR_Stock_info("KOSDAQ")
    df_list.append(RealTime_KOR_Stock_KOSDAQ)
    print("네이버 주식(코스닥):", RealTime_KOR_Stock_KOSDAQ)

    RealTime_KOR_Stock_KOSPI200 = save_RealTime_KOR_Stock_info("KOSPI200")
    df_list.append(RealTime_KOR_Stock_KOSPI200)
    print("네이버 주식(코스피200):", RealTime_KOR_Stock_KOSPI200)    

    RealTime_US_Stock_DOW = save_RealTime_US_Stock_info("DOW")
    df_list.append(RealTime_US_Stock_DOW)
    print("네이버 크롤링 주식(다우):", RealTime_US_Stock_DOW)

    RealTime_US_Stock_NAS = save_RealTime_US_Stock_info("NAS")
    df_list.append(RealTime_US_Stock_NAS)
    print("네이버 크롤링 주식(나스닥):", RealTime_US_Stock_NAS)

    RealTime_US_Stock_SNP = save_RealTime_US_Stock_info("SNP")
    df_list.append(RealTime_US_Stock_SNP)
    print("네이버 주식(SNP500):", RealTime_US_Stock_SNP)

    RealTime_KOR_Currency_USDKRW = save_RealTime_KOR_Currency_info("USDKRW")
    df_list.append(RealTime_KOR_Currency_USDKRW)
    print("네이버 크롤링 환율(달러):", RealTime_KOR_Currency_USDKRW)

    RealTime_KOR_Currency_JPYKRW = save_RealTime_KOR_Currency_info("JPYKRW")
    df_list.append(RealTime_KOR_Currency_JPYKRW)
    print("네이버 크롤링 환율(엔):", RealTime_KOR_Currency_JPYKRW)

    RealTime_KOR_Currency_EURKRW = save_RealTime_KOR_Currency_info("EURKRW")
    df_list.append(RealTime_KOR_Currency_EURKRW)
    print("네이버 크롤링 환율(유로):", RealTime_KOR_Currency_EURKRW)

    RealTime_KOR_Currency_CNYKRW = save_RealTime_KOR_Currency_info("CNYKRW")
    df_list.append(RealTime_KOR_Currency_CNYKRW)
    print("네이버 크롤링 환율(위안):", RealTime_KOR_Currency_CNYKRW)

    RealTime_KOR_Oil_WTI = save_RealTime_KOR_Oil_info("WTI")
    df_list.append(RealTime_KOR_Oil_WTI)
    print("네이버 크롤링 오일(WTI):", RealTime_KOR_Oil_WTI)

    RealTime_KOR_Oil_Dubai = save_RealTime_KOR_Oil_info("Dubai")
    df_list.append(RealTime_KOR_Oil_Dubai)
    print("네이버 크롤링 오일(Dubai):", RealTime_KOR_Oil_Dubai)

    RealTime_KOR_Oil_Brent = save_RealTime_KOR_Oil_info("Brent")
    df_list.append(RealTime_KOR_Oil_Brent)
    print("네이버 크롤링 오일(Brent):", RealTime_KOR_Oil_Brent)

    RealTime_YF_Metal_Gold = save_RealTime_Naver_Metal_info('YF_Gold')
    df_list.append(RealTime_YF_Metal_Gold)
    print("네이버 크롤링 금시세(달러):", RealTime_YF_Metal_Gold)

    RealTime_YF_Metal_Silver = save_RealTime_Naver_Metal_info('YF_Silver')
    df_list.append(RealTime_YF_Metal_Silver)
    print("네이버 크롤링 은시세(달러):", RealTime_YF_Metal_Silver)

    RealTime_YF_Metal_Copper = save_RealTime_Naver_Metal_info('YF_Copper')
    df_list.append(RealTime_YF_Metal_Copper)
    print("네이버 크롤링 구리시세(달러):", RealTime_YF_Metal_Copper)
    
    #RealTime_YF_Metal_Gold = save_YF_realtime_info('GC=F')
    #df_list.append(RealTime_YF_Metal_Gold)
    #print("아후 금시세(달러):", RealTime_YF_Metal_Gold)

    #RealTime_YF_Metal_Silver = save_YF_realtime_info('SI=F')
    #df_list.append(RealTime_YF_Metal_Silver)
    #print("아후 은시세(달러):", RealTime_YF_Metal_Silver)

    #RealTime_YF_Metal_Copper = save_YF_realtime_info('HG=F')
    #df_list.append(RealTime_YF_Metal_Copper)
    #print("아후 구리시세(달러):", RealTime_YF_Metal_Copper)

    RealTime_YF_Oil_WTI = save_RealTime_KOR_Oil_info("YF_WTI")
    df_list.append(RealTime_YF_Oil_WTI)
    print("네이버 크롤링 오일(WTI):", RealTime_YF_Oil_WTI)

    RealTime_YF_Oil_Brent = save_RealTime_KOR_Oil_info("YF_Brent")
    df_list.append(RealTime_YF_Oil_Brent)
    print("네이버 크롤링 오일(Brent):", RealTime_YF_Oil_Brent)

    #RealTime_YF_Oil_WTI = save_YF_realtime_info('CL=F')
    #df_list.append(RealTime_YF_Oil_WTI)
    #print("아후 오일시세(WTI):", RealTime_YF_Oil_WTI)    

    #RealTime_YF_Oil_Brent = save_YF_realtime_info('BZ=F')
    #df_list.append(RealTime_YF_Oil_Brent)
    #print("아후 오일시세(Brent):", RealTime_YF_Oil_Brent)


    RealTime_UBT_Coin_BTC = save_crypto_currency_info('USDT-BTC')
    df_list.append(RealTime_UBT_Coin_BTC)
    print("업비트 코인시세(BTC):", RealTime_UBT_Coin_BTC)

    RealTime_UBT_Coin_ETH = save_crypto_currency_info('USDT-ETH')
    df_list.append(RealTime_UBT_Coin_ETH)
    print("업비트 코인시세(ETH):", RealTime_UBT_Coin_ETH)

    RealTime_UBT_Coin_XRP = save_crypto_currency_info('USDT-XRP')
    df_list.append(RealTime_UBT_Coin_XRP)
    print("업비트 코인시세(XRP):", RealTime_UBT_Coin_XRP)    

    #RealTime_YF_Dollar_Index = save_YF_realtime_info('DX-Y.NYB')
    #df_list.append(RealTime_YF_Dollar_Index)
    #print("아후 달러인덱스(Point):", RealTime_YF_Dollar_Index)

    RealTime_Naver_Dollar_Index = save_RealTime_Naver_Bond_info('Dollar_Index')
    df_list.append(RealTime_Naver_Dollar_Index)
    print("네이버 크롤링 달러인덱스:", RealTime_Naver_Dollar_Index)     

    RealTime_Naver_US_Bond_3y = save_RealTime_Naver_Bond_info('US3YT_Bond')
    df_list.append(RealTime_Naver_US_Bond_3y)
    print("네이버 크롤링 3년물 미국 국채(%):", RealTime_Naver_US_Bond_3y)

    RealTime_Naver_US_Bond_5y = save_RealTime_Naver_Bond_info('US5YT_Bond')
    df_list.append(RealTime_Naver_US_Bond_5y)
    print("네이버 크롤링 5년물 미국 국채(%):", RealTime_Naver_US_Bond_5y)

    RealTime_Naver_US_Bond_10y = save_RealTime_Naver_Bond_info('US10YT_Bond')
    df_list.append(RealTime_Naver_US_Bond_10y)
    print("네이버 크롤링 10년물 미국 국채(%):", RealTime_Naver_US_Bond_10y)

    RealTime_Naver_US_Bond_30y = save_RealTime_Naver_Bond_info('US30YT_Bond')
    df_list.append(RealTime_Naver_US_Bond_30y)
    print("네이버 크롤링 30년물 미국 국채(%):", RealTime_Naver_US_Bond_30y)

    RealTime_Naver_KO_Bond_3y = save_RealTime_Naver_Bond_info('KR3YT_Bond')
    df_list.append(RealTime_Naver_KO_Bond_3y)
    print("네이버 크롤링 3년물 한국 국채(%):", RealTime_Naver_KO_Bond_3y)

    RealTime_Naver_KO_Bond_5y = save_RealTime_Naver_Bond_info('KR5YT_Bond')
    df_list.append(RealTime_Naver_KO_Bond_5y)
    print("네이버 크롤링 5년물 한국 국채(%):", RealTime_Naver_KO_Bond_5y)

    RealTime_Naver_KO_Bond_10y = save_RealTime_Naver_Bond_info('KR10YT_Bond')
    df_list.append(RealTime_Naver_KO_Bond_10y)
    print("네이버 크롤링 10년물 한국 국채(%):", RealTime_Naver_KO_Bond_10y)

    RealTime_Naver_KO_Bond_30y = save_RealTime_Naver_Bond_info('KR30YT_Bond')
    df_list.append(RealTime_Naver_KO_Bond_30y)
    print("네이버 크롤링 30년물 한국 국채(%):", RealTime_Naver_KO_Bond_30y)    

    '''
    RealTime_YF_Bond_5y = save_YF_realtime_Bond('^FVX')
    df_list.append(RealTime_YF_Bond_5y)
    print("아후 크롤링 5년물 국채(%):", RealTime_YF_Bond_5y)   

    RealTime_YF_Bond_10y = save_YF_realtime_Bond('^TNX')
    df_list.append(RealTime_YF_Bond_10y)
    print("아후 크롤링 10년물 국채(%):", RealTime_YF_Bond_10y)   

    RealTime_YF_Bond_30y = save_YF_realtime_Bond('^TYX')
    df_list.append(RealTime_YF_Bond_30y)
    print("아후 크롤링 30년물 국채(%):", RealTime_YF_Bond_30y)
    '''

    df = pd.DataFrame(df_list, columns=['value', 'diff', 'rate', 'name'])
    df = df.set_index('name')
    df = df.transpose()    
    df['GENERATE'] = str(now)
    #df.to_csv(path + "/market_hourly_info.csv", encoding='cp949')

    repo_root = os.path.abspath(os.path.join(path, ".."))
    output_path = os.path.join(repo_root, "moneyflow", "market_hourly_info.json")
    df.to_json(output_path, force_ascii=False, indent=4)

    #with open(path + '/blogs.json', 'w', encoding='utf-8') as f:
    #    json.dump(json_obj, f, ensure_ascii=False, indent=4)

market_hourly_info()
