/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-14: 최대 5단지 비교 UI 리팩토링, 이미지 캡쳐 및 단축 URL(/c/{id}) OG 공유 추가 / 단지 비교 OG 이미지 compare/img 경로 분리 및 R2 30일 자동삭제 적용 / 리얼플래너·레이더맵·fly맵·가격예측 공용 단축 URL + 동적 OG(30일 자동삭제) + 진행률 Pill 공유 확장
 */
/**
 * [2026-12-14] 리얼랭커스 5대 서비스 공용 단축 URL + 동적 OG 카드 Cloudflare Worker
 * - 지원 서비스:
 *   1) compare : /c/{id}, /en/c/{id}     -> /index.html (+ window.__SHARED_COMPARE__)
 *   2) planner : /realplanner/s/{id}     -> /realplanner/index.html (+ window.__SHARED_REALPLANNER__)
 *   3) radar   : /r/{id}                 -> /radarMap.html (+ window.__SHARED_RADAR__)
 *   4) fly3d   : /f/{id}                 -> /complex3d/index.html (+ window.__SHARED_FLY3D__)
 *   5) pred    : /p/{id}                 -> /index.html (+ window.__SHARED_PRED__)
 * - 저장소: R2 (realrankus-share-cards)
 *   - 이미지: share-img/{type}/{id}.jpg  (R2 Lifecycle Rule로 30일 후 자동삭제)
 *   - 메타:   share-meta/{type}/{id}.json (영구 보존, 30일 후 이미지 만료 시 기본 썸네일 폴백)
 */

import { CPX_REGIONS } from "./cpx_regions.js";

const MAX_IMAGE_BYTES = 650 * 1024;
const SHORT_ID_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

const SERVICE_CONFIG = {
  compare: {
    originPath: "/index.html",
    enOriginPath: "/en/index.html",
    baseHref: "/",
    enBaseHref: "/en/",
    windowVar: "__SHARED_COMPARE__",
    defaultTitle: "리얼랭커스 단지 비교",
    defaultDesc: "주거, 교통, 인프라, 교육, 실거래가 비교 - 리얼랭커스",
    fallbackThumb: "/thumbnail_5.jpg",
    shortPrefix: "/c/",
    enShortPrefix: "/en/c/",
  },
  planner: {
    originPath: "/realplanner/index.html",
    baseHref: "/realplanner/",
    windowVar: "__SHARED_REALPLANNER__",
    defaultTitle: "리얼플래너 현장 답사 코스",
    defaultDesc: "도보/차량 이동 동선과 아파트 임장 코스를 한눈에 확인하세요 - 리얼랭커스",
    fallbackThumb: "/realplanner/thumbnail_rp.jpg",
    shortPrefix: "/realplanner/s/",
  },
  radar: {
    originPath: "/radarMap.html",
    baseHref: "/",
    windowVar: "__SHARED_RADAR__",
    defaultTitle: "리얼레이더맵 입지 분석",
    defaultDesc: "주변 역, 학군, 병원, 공원 입지 환경을 반경별로 확인하세요 - 리얼랭커스",
    fallbackThumb: "/thumbnail_5.jpg",
    shortPrefix: "/r/",
  },
  fly3d: {
    originPath: "/complex3d/index.html",
    baseHref: "/complex3d/",
    windowVar: "__SHARED_FLY3D__",
    defaultTitle: "리얼fly맵 3D 단지 조망",
    defaultDesc: "3D 지도에서 단지 배치와 주변 조망을 입체적으로 확인하세요 - 리얼랭커스",
    fallbackThumb: "/thumbnail_5.jpg",
    shortPrefix: "/f/",
  },
  pred: {
    originPath: "/index.html",
    enOriginPath: "/en/index.html",
    baseHref: "/",
    enBaseHref: "/en/",
    windowVar: "__SHARED_PRED__",
    defaultTitle: "리얼랭커스 가격 예측",
    defaultDesc: "입지/거시지표 기반 시장 가격 예측과 시나리오를 확인하세요 - 리얼랭커스",
    fallbackThumb: "/thumbnail_5.jpg",
    shortPrefix: "/p/",
    enShortPrefix: "/en/p/",
  },
  floorplan: {
    originPath: "/floorplan3d/index.html",
    baseHref: "/floorplan3d/",
    windowVar: "__SHARED_FLOORPLAN__",
    defaultTitle: "리얼랭커스 3D 평면도",
    defaultDesc: "아파트 3D 평면도와 공간 제원을 입체적으로 확인하세요 - 리얼랭커스",
    fallbackThumb: "/thumbnail_5.jpg",
    shortPrefix: "/fp/",
  },
  biz: {
    originPath: "/biz/index.html",
    mobileOriginPath: "/biz/index_m.html",
    baseHref: "/biz/",
    windowVar: "__SHARED_BIZ__",
    defaultTitle: "리얼랭커스 BIZ 부동산 시장 현황",
    defaultDesc: "전국 시군구 공급·전세·거래량·인구·PIR 시장 지표를 한눈에 확인하세요 - 리얼랭커스 BIZ",
    fallbackThumb: "/biz/thumbnail_biz2.png",
    shortPrefix: "/b/",
  },
  doosan: {
    originPath: "/doosanenc.marketing/index.html",
    baseHref: "/doosanenc.marketing/",
    windowVar: "__SHARED_FEASIBILITY__",
    defaultTitle: "두산건설 분양성 검토 리포트",
    defaultDesc: "전국 시군구 8대 지표 기반 분양성 종합 평가 리포트",
    fallbackThumb: "/biz/thumbnail_biz2.png",
    shortPrefix: "/ds/",
  },
  ktestate: {
    originPath: "/ktestate/index.html",
    baseHref: "/ktestate/",
    windowVar: "__SHARED_FEASIBILITY__",
    defaultTitle: "KT estate 분양성 검토 리포트",
    defaultDesc: "전국 시군구 8대 지표 기반 분양성 종합 평가 리포트",
    fallbackThumb: "/biz/thumbnail_biz2.png",
    shortPrefix: "/kt/",
  },
  cityclass: {
    originPath: "/cityclass/index.html",
    mobileOriginPath: "/cityclass/index_m.html",
    baseHref: "/cityclass/",
    windowVar: "__SHARED_CITYCLASS__",
    defaultTitle: "리얼랭커스 CityClass 급지 지도",
    defaultDesc: "전국 동별 아파트 급지 랭킹과 상위 퍼센티지를 지도에서 확인하세요 - 리얼랭커스 CityClass",
    fallbackThumb: "/cityclass/thumbnail_cc.jpg",
    shortPrefix: "/cc/",
  },
  treemap: {
    originPath: "/cityclass/index.html",
    mobileOriginPath: "/cityclass/index_m.html",
    baseHref: "/cityclass/",
    windowVar: "__SHARED_CITYCLASS__",
    defaultTitle: "리얼랭커스 CityClass 시가총액 MAP",
    defaultDesc: "전국 시·도 및 시군구별 아파트 시가총액 비중을 트리맵으로 한눈에 비교하세요 - 리얼랭커스",
    fallbackThumb: "/cityclass/thumbnail_cc.jpg",
    shortPrefix: "/m/",
  },
  classsummary: {
    originPath: "/cityclass/index.html",
    mobileOriginPath: "/cityclass/index_m.html",
    baseHref: "/cityclass/",
    windowVar: "__SHARED_CITYCLASS__",
    defaultTitle: "리얼랭커스 CityClass 지역별 급지요약",
    defaultDesc: "지역별 1급지~하위 급지 분포와 대표 동을 한눈에 비교하세요 - 리얼랭커스 CityClass",
    fallbackThumb: "/cityclass/thumbnail_cc.jpg",
    shortPrefix: "/cs/",
  },
  theme: {
    originPath: "/theme/index.html",
    baseHref: "/theme/",
    windowVar: "__SHARED_THEME__",
    defaultTitle: "리얼랭커스 테마검색",
    defaultDesc: "최고가 대비 변동, 공시가격, 재건축 등 지역별 아파트 테마를 한눈에 비교하세요 - 리얼랭커스",
    fallbackThumb: "/theme/thumbnail_theme.png",
    shortPrefix: "/t/",
  },
  news: {
    originPath: "/newsinfo/index.html",
    baseHref: "/newsinfo/",
    windowVar: "__SHARED_NEWS__",
    defaultTitle: "리얼랭커스 NEWS",
    defaultDesc: "부동산, 정책, 금리, 증시 핵심 주목 뉴스를 한눈에 확인하세요 - 리얼랭커스 NEWS",
    fallbackThumb: "/newsinfo/thumbnail_newsinfo.png",
    shortPrefix: "/n/",
  },
  gli: {
    originPath: "/index.html",
    enOriginPath: "/en/index.html",
    baseHref: "/",
    enBaseHref: "/en/",
    windowVar: "__SHARED_GLI__",
    defaultTitle: "리얼랭커스 동별 저평가 아파트 찾기",
    defaultDesc: "동별 아파트의 가치 대비 가격과 저평가 단지를 한눈에 확인하세요 - 리얼랭커스",
    fallbackThumb: "/thumbnail_5.jpg",
    shortPrefix: "/g/",
    enShortPrefix: "/en/g/",
  },
  apt: {
    originPath: "/index.html",
    enOriginPath: "/en/index.html",
    baseHref: "/",
    enBaseHref: "/en/",
    windowVar: "__SHARED_APT__",
    defaultTitle: "리얼랭커스 아파트 입지 분석",
    defaultDesc: "주거, 교통, 인프라, 교육 입지 분석과 실거래가 정보를 확인하세요 - 리얼랭커스",
    fallbackThumb: "/thumbnail_5.jpg",
    shortPrefix: "/a/",
    enShortPrefix: "/en/a/",
  },
};

function isMobileBrowserUA(ua) {
  const s = String(ua || "");
  if (/kakaotalk-scrap|facebookexternalhit|twitterbot|slackbot|discordbot|telegrambot|yeti|googlebot|bingbot|crawler|spider/i.test(s)) {
    return false;
  }
  return /iPhone|iPod|Android.*Mobile|Windows Phone|BlackBerry|Opera Mini|IEMobile/i.test(s);
}

function buildCorsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowedRaw = String(env.ALLOWED_ORIGINS || "https://www.realrankus.com,https://realrankus.com");
  const allowedList = allowedRaw.split(",").map((s) => s.trim()).filter(Boolean);
  let allowOrigin = "https://www.realrankus.com";
  if (origin && allowedList.some((a) => origin === a || origin.startsWith(a + ":"))) {
    allowOrigin = origin;
  }
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors },
  });
}

function sanitizeText(raw, maxLen) {
  return String(raw || "")
    .replace(/[<>"'\r\n\t]/g, "")
    .trim()
    .slice(0, maxLen || 140);
}

function computeShortId(seedStr) {
  let h1 = 2166136261;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < seedStr.length; i++) {
    const ch = seedStr.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 16777619);
    h2 = Math.imul(h2 ^ (ch + i), 2654435761);
  }
  let n = Math.abs(h1) + Math.abs(h2);
  let out = "";
  for (let i = 0; i < 7; i++) {
    out += SHORT_ID_ALPHABET[n % SHORT_ID_ALPHABET.length];
    n = Math.floor(n / SHORT_ID_ALPHABET.length) + ((h2 >>> (i * 3)) & 31) + i * 7;
  }
  return out;
}

function safeJsonForScript(obj) {
  return JSON.stringify(obj)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

async function handleShareUpload(request, env, cors, forcedType) {
  const siteOrigin = String(env.SITE_ORIGIN || "https://www.realrankus.com").replace(/\/+$/, "");
  const form = await request.formData();
  const type = forcedType || String(form.get("type") || "").trim().toLowerCase();
  const cfg = SERVICE_CONFIG[type];
  if (!cfg) {
    return jsonResponse({ ok: false, error: "invalid_type" }, 400, cors);
  }

  const metaRaw = form.get("meta");
  if (!metaRaw || typeof metaRaw !== "string") {
    return jsonResponse({ ok: false, error: "missing_meta" }, 400, cors);
  }
  const parsed = JSON.parse(metaRaw);
  const lang = parsed.lang === "en" ? "en" : "ko";
  const payload = parsed.payload && typeof parsed.payload === "object" ? parsed.payload : parsed;

  const seed = `${type}|${lang}|${JSON.stringify(payload).slice(0, 1200)}`;
  const id = computeShortId(seed);

  const cleanMeta = {
    id,
    type,
    lang,
    title: sanitizeText(parsed.title || cfg.defaultTitle, 120),
    description: sanitizeText(parsed.description || cfg.defaultDesc, 220),
    payload,
    createdAt: Date.now(),
  };

  // 메타 JSON 저장 (compare 하위호환 포함)
  const metaKey = type === "compare" ? `compare/${id}.json` : `share-meta/${type}/${id}.json`;
  await env.SHARE_BUCKET.put(metaKey, JSON.stringify(cleanMeta), {
    httpMetadata: { contentType: "application/json; charset=utf-8" },
  });

  // OG 이미지 저장 (30일 자동삭제 대상 prefix: share-img/ 또는 compare/img/)
  let hasImage = false;
  const imageFile = form.get("image");
  if (imageFile && typeof imageFile.arrayBuffer === "function") {
    const bytes = await imageFile.arrayBuffer();
    if (bytes.byteLength >= 1024 && bytes.byteLength <= MAX_IMAGE_BYTES) {
      const imgKey = type === "compare" ? `compare/img/${id}.jpg` : `share-img/${type}/${id}.jpg`;
      await env.SHARE_BUCKET.put(imgKey, bytes, {
        httpMetadata: {
          contentType: "image/jpeg",
          cacheControl: "public, max-age=86400",
        },
      });
      hasImage = true;
    }
  }

  const shortPrefix = (lang === "en" && cfg.enShortPrefix) ? cfg.enShortPrefix : cfg.shortPrefix;
  const shareUrl = `${siteOrigin}${shortPrefix}${id}`;
  const imageUrl = hasImage
    ? (type === "compare" ? `${siteOrigin}/c/img/${id}.jpg` : `${siteOrigin}/s-img/${type}/${id}.jpg`)
    : `${siteOrigin}${cfg.fallbackThumb}`;

  return jsonResponse({ ok: true, id, type, shareUrl, imageUrl }, 200, cors);
}

async function handleShortPage(request, env, type, id, isEnRoute) {
  const cfg = SERVICE_CONFIG[type];
  const siteOrigin = String(env.SITE_ORIGIN || "https://www.realrankus.com").replace(/\/+$/, "");
  const ua = request.headers.get("User-Agent") || "RealRankus-Share-OG";
  let originPath = (isEnRoute && cfg.enOriginPath) ? cfg.enOriginPath : cfg.originPath;
  if (!isEnRoute && cfg.mobileOriginPath && isMobileBrowserUA(ua)) {
    originPath = cfg.mobileOriginPath;
  }
  const baseHref = (isEnRoute && cfg.enBaseHref) ? cfg.enBaseHref : cfg.baseHref;

  const originResp = await fetch(`${siteOrigin}${originPath}`, {
    headers: { "User-Agent": ua },
  });

  const metaKey = type === "compare" ? `compare/${id}.json` : `share-meta/${type}/${id}.json`;
  const metaObj = await env.SHARE_BUCKET.get(metaKey);
  if (!metaObj) {
    return originResp;
  }

  const meta = await metaObj.json();
  const dynamicTitle = meta.title || cfg.defaultTitle;
  const dynamicPageTitle = `${dynamicTitle} - ${isEnRoute ? "RealRankus" : "리얼랭커스"}`;
  const dynamicDesc = meta.description || cfg.defaultDesc;
  const imageUrl = type === "compare"
    ? `${siteOrigin}/c/img/${id}.jpg`
    : `${siteOrigin}/s-img/${type}/${id}.jpg`;
  const shortPrefix = (isEnRoute && cfg.enShortPrefix) ? cfg.enShortPrefix : cfg.shortPrefix;
  const canonicalUrl = `${siteOrigin}${shortPrefix}${id}`;

  const injected = meta.payload && typeof meta.payload === "object"
    ? Object.assign({ id: meta.id, type: meta.type || type, lang: meta.lang }, meta.payload)
    : Object.assign({ type: meta.type || type }, meta);

  let hasOgImageTag = false;
  let hasTwitterCardTag = false;

  const rewriter = new HTMLRewriter()
    .on("head", {
      element(el) {
        el.prepend(
          `<base href="${baseHref}" /><script>window.${cfg.windowVar} = ${safeJsonForScript(injected)};</script>`,
          { html: true }
        );
      },
    })
    .on("title", {
      element(el) { el.setInnerContent(dynamicPageTitle); },
    })
    .on('meta[property="og:title"]', {
      element(el) { el.setAttribute("content", dynamicTitle); },
    })
    .on('meta[name="twitter:title"]', {
      element(el) { el.setAttribute("content", dynamicTitle); },
    })
    .on('meta[property="og:description"]', {
      element(el) { el.setAttribute("content", dynamicDesc); },
    })
    .on('meta[name="twitter:description"]', {
      element(el) { el.setAttribute("content", dynamicDesc); },
    })
    .on('meta[name="description"]', {
      element(el) { el.setAttribute("content", dynamicDesc); },
    })
    .on('meta[property="og:image"]', {
      element(el) {
        hasOgImageTag = true;
        el.setAttribute("content", imageUrl);
      },
    })
    .on('meta[name="twitter:image"]', {
      element(el) { el.setAttribute("content", imageUrl); },
    })
    .on('meta[name="twitter:card"]', {
      element(el) {
        hasTwitterCardTag = true;
        el.setAttribute("content", "summary_large_image");
      },
    })
    .on('meta[property="og:url"]', {
      element(el) { el.setAttribute("content", canonicalUrl); },
    })
    .on('meta[name="twitter:url"]', {
      element(el) { el.setAttribute("content", canonicalUrl); },
    })
    .on("head", {
      element(el) {
        el.onEndTag((endTag) => {
          let extra = "";
          if (!hasOgImageTag) {
            extra += `<meta property="og:title" content="${dynamicTitle}" />`
              + `<meta property="og:description" content="${dynamicDesc}" />`
              + `<meta property="og:image" content="${imageUrl}" />`
              + `<meta property="og:url" content="${canonicalUrl}" />`;
          }
          if (!hasTwitterCardTag) {
            extra += `<meta name="twitter:card" content="summary_large_image" />`
              + `<meta name="twitter:title" content="${dynamicTitle}" />`
              + `<meta name="twitter:description" content="${dynamicDesc}" />`
              + `<meta name="twitter:image" content="${imageUrl}" />`;
          }
          if (extra) endTag.before(extra, { html: true });
        });
      },
    });

  return rewriter.transform(originResp);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = buildCorsHeaders(request, env);
    const siteOrigin = String(env.SITE_ORIGIN || "https://www.realrankus.com").replace(/\/+$/, "");

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    // 1) 공용 업로드 API & 기존 compare-share 하위호환
    if (request.method === "POST" && url.pathname === "/api/share-hub") {
      try {
        return await handleShareUpload(request, env, cors, null);
      } catch (err) {
        return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) }, 500, cors);
      }
    }
    if (request.method === "POST" && url.pathname === "/api/compare-share") {
      try {
        return await handleShareUpload(request, env, cors, "compare");
      } catch (err) {
        return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) }, 500, cors);
      }
    }

    // 2) 공용 이미지 서빙: GET /s-img/{type}/{id}.jpg & /c/img/{id}.jpg
    const hubImgMatch = url.pathname.match(/^\/s-img\/([a-z0-9_-]+)\/([a-zA-Z0-9]{5,12})\.jpg$/);
    if (request.method === "GET" && hubImgMatch && SERVICE_CONFIG[hubImgMatch[1]]) {
      const type = hubImgMatch[1];
      const id = hubImgMatch[2];
      const cfg = SERVICE_CONFIG[type];
      const obj = await env.SHARE_BUCKET.get(`share-img/${type}/${id}.jpg`);
      if (!obj) {
        return Response.redirect(`${siteOrigin}${cfg.fallbackThumb}`, 302);
      }
      const headers = new Headers(cors);
      headers.set("Content-Type", "image/jpeg");
      headers.set("Cache-Control", "public, max-age=86400, s-maxage=604800");
      headers.set("ETag", obj.httpEtag);
      return new Response(obj.body, { status: 200, headers });
    }

    const cmpImgMatch = url.pathname.match(/^\/c\/img\/([a-zA-Z0-9]{5,12})\.jpg$/);
    if (request.method === "GET" && cmpImgMatch) {
      const id = cmpImgMatch[1];
      let obj = await env.SHARE_BUCKET.get(`compare/img/${id}.jpg`);
      if (!obj) obj = await env.SHARE_BUCKET.get(`compare/${id}.jpg`);
      if (!obj) return Response.redirect(`${siteOrigin}/thumbnail_5.jpg`, 302);
      const headers = new Headers(cors);
      headers.set("Content-Type", "image/jpeg");
      headers.set("Cache-Control", "public, max-age=86400, s-maxage=604800");
      headers.set("ETag", obj.httpEtag);
      return new Response(obj.body, { status: 200, headers });
    }

    // 3) 서비스별 단축 URL 진입
    const cmpPage = url.pathname.match(/^(\/en)?\/c\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && cmpPage) {
      return handleShortPage(request, env, "compare", cmpPage[2], cmpPage[1] === "/en");
    }

    const plannerPage = url.pathname.match(/^\/realplanner\/s\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && plannerPage) {
      return handleShortPage(request, env, "planner", plannerPage[1], false);
    }

    const radarPage = url.pathname.match(/^\/r\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && radarPage) {
      return handleShortPage(request, env, "radar", radarPage[1], false);
    }

    const flyPage = url.pathname.match(/^\/f\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && flyPage) {
      return handleShortPage(request, env, "fly3d", flyPage[1], false);
    }

    const predPage = url.pathname.match(/^(\/en)?\/p\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && predPage) {
      return handleShortPage(request, env, "pred", predPage[2], predPage[1] === "/en");
    }

    const fpPage = url.pathname.match(/^\/fp\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && fpPage) {
      return handleShortPage(request, env, "floorplan", fpPage[1], false);
    }

    const bizPage = url.pathname.match(/^\/b\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && bizPage) {
      return handleShortPage(request, env, "biz", bizPage[1], false);
    }

    const dsPage = url.pathname.match(/^\/ds\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && dsPage) {
      return handleShortPage(request, env, "doosan", dsPage[1], false);
    }

    const ktPage = url.pathname.match(/^\/kt\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && ktPage) {
      return handleShortPage(request, env, "ktestate", ktPage[1], false);
    }

    const ccPage = url.pathname.match(/^\/cc\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && ccPage) {
      return handleShortPage(request, env, "cityclass", ccPage[1], false);
    }

    const tmPage = url.pathname.match(/^\/m\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && tmPage) {
      return handleShortPage(request, env, "treemap", tmPage[1], false);
    }

    const csPage = url.pathname.match(/^\/cs\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && csPage) {
      return handleShortPage(request, env, "classsummary", csPage[1], false);
    }

    const themePage = url.pathname.match(/^\/t\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && themePage) {
      return handleShortPage(request, env, "theme", themePage[1], false);
    }

    const newsPage = url.pathname.match(/^\/n\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && newsPage) {
      return handleShortPage(request, env, "news", newsPage[1], false);
    }

    const gliPage = url.pathname.match(/^(\/en)?\/g\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && gliPage) {
      return handleShortPage(request, env, "gli", gliPage[2], gliPage[1] === "/en");
    }

    const aptPage = url.pathname.match(/^(\/en)?\/a\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && aptPage) {
      return handleShortPage(request, env, "apt", aptPage[2], aptPage[1] === "/en");
    }

    // 3-b) 실거래가(/price?cpx=...) 동적 지역명 OG 타이틀 치환
    if (request.method === "GET" && (url.pathname === "/price" || url.pathname === "/price/" || url.pathname === "/price/index.html")) {
      const cpx = (url.searchParams.get("cpx") || "").trim();
      const regionName = cpx ? CPX_REGIONS[cpx] : "";
      if (regionName) {
        const originResp = await fetch(`${siteOrigin}/price/index.html`, {
          headers: { "User-Agent": request.headers.get("User-Agent") || "RealRankus-Price-OG" },
        });
        const ct = originResp.headers.get("content-type") || "";
        if (ct.includes("text/html")) {
          const dynamicTitle = `리얼랭커스 Price : ${regionName}`;
          const dynamicDesc = `${regionName} 아파트 실거래가 및 거래량 현황 - 리얼랭커스`;
          const rewriter = new HTMLRewriter()
            .on("head", {
              element(el) { el.prepend('<base href="/price/" />', { html: true }); },
            })
            .on("title", {
              element(el) { el.setInnerContent(dynamicTitle); },
            })
            .on('meta[property="og:title"]', {
              element(el) { el.setAttribute("content", dynamicTitle); },
            })
            .on('meta[name="twitter:title"]', {
              element(el) { el.setAttribute("content", dynamicTitle); },
            })
            .on('meta[property="og:description"]', {
              element(el) { el.setAttribute("content", dynamicDesc); },
            })
            .on('meta[name="twitter:description"]', {
              element(el) { el.setAttribute("content", dynamicDesc); },
            })
            .on('meta[property="og:url"]', {
              element(el) { el.setAttribute("content", url.toString()); },
            });
          const outHeaders = new Headers(originResp.headers);
          outHeaders.set("Cache-Control", "public, max-age=300");
          return new Response(rewriter.transform(originResp).body, {
            status: originResp.status,
            headers: outHeaders,
          });
        }
        return originResp;
      }
    }

    // 4) 헬스체크
    if (request.method === "GET" && (url.pathname === "/api/share-hub/health" || url.pathname === "/api/compare-share/health")) {
      return jsonResponse({ ok: true, service: "realrankus-share-hub", services: Object.keys(SERVICE_CONFIG) }, 200, cors);
    }

    return fetch(request);
  },
};
