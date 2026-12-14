/**
 * [2026-12-14] 리얼랭커스 최대 5단지 비교 단축 URL(/c/{id}) + 동적 OG 카드 Cloudflare Worker
 * - POST /api/compare-share : 비교 메타 JSON + 1200x630 JPEG OG 카드를 R2(compare/{id}.json, .jpg)에 저장하고 7자리 단축 URL 반환
 * - GET  /c/img/{id}.jpg    : R2 OG 카드 이미지를 캐시 헤더와 함께 서빙
 * - GET  /c/{id}, /en/c/{id}: R2 메타를 읽어 index.html의 OG 태그를 HTMLRewriter로 동적 치환하고 window.__SHARED_COMPARE__ 주입
 */

const MAX_IMAGE_BYTES = 650 * 1024;
const SHORT_ID_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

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
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...cors,
    },
  });
}

function sanitizeText(raw, maxLen) {
  return String(raw || "")
    .replace(/[<>"'\r\n\t]/g, "")
    .trim()
    .slice(0, maxLen || 120);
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = buildCorsHeaders(request, env);
    const prefix = String(env.COMPARE_PREFIX || "compare").replace(/[^a-zA-Z0-9_-]/g, "") || "compare";
    const siteOrigin = String(env.SITE_ORIGIN || "https://www.realrankus.com").replace(/\/+$/, "");

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    // 1) 단축 공유 생성: POST /api/compare-share
    if (request.method === "POST" && url.pathname === "/api/compare-share") {
      try {
        const form = await request.formData();
        const metaRaw = form.get("meta");
        if (!metaRaw || typeof metaRaw !== "string") {
          return jsonResponse({ ok: false, error: "missing_meta" }, 400, cors);
        }
        const parsed = JSON.parse(metaRaw);
        const codes = Array.isArray(parsed.codes)
          ? parsed.codes.map((c) => String(c || "").trim()).filter(Boolean).slice(0, 5)
          : [];
        const gungus = Array.isArray(parsed.gungus)
          ? parsed.gungus.map((g) => String(g || "").trim()).slice(0, 5)
          : [];
        if (codes.length === 0) {
          return jsonResponse({ ok: false, error: "empty_codes" }, 400, cors);
        }

        const lang = parsed.lang === "en" ? "en" : "ko";
        const base = Math.max(0, Math.min(codes.length - 1, Number(parsed.base) || 0));
        const band = sanitizeText(parsed.band || "all", 16) || "all";
        const tab = sanitizeText(parsed.tab || "all", 16) || "all";
        const diff = parsed.diff ? 1 : 0;

        const seed = `${codes.join(",")}|${base}|${band}|${diff}|${lang}`;
        const id = computeShortId(seed);

        const cleanMeta = {
          id,
          codes,
          gungus,
          base,
          band,
          tab,
          diff,
          lang,
          title: sanitizeText(parsed.title || "[단지 비교] 리얼랭커스", 120),
          description: sanitizeText(parsed.description || "주거, 교통, 인프라, 교육, 실거래가 한눈에 비교 - 리얼랭커스", 220),
          createdAt: Date.now(),
        };

        await env.SHARE_BUCKET.put(`${prefix}/${id}.json`, JSON.stringify(cleanMeta), {
          httpMetadata: { contentType: "application/json; charset=utf-8" },
        });

        let hasImage = false;
        const imageFile = form.get("image");
        if (imageFile && typeof imageFile.arrayBuffer === "function") {
          const bytes = await imageFile.arrayBuffer();
          if (bytes.byteLength >= 1024 && bytes.byteLength <= MAX_IMAGE_BYTES) {
            await env.SHARE_BUCKET.put(`${prefix}/img/${id}.jpg`, bytes, {
              httpMetadata: {
                contentType: "image/jpeg",
                cacheControl: "public, max-age=86400",
              },
            });
            hasImage = true;
          }
        }

        const sharePath = lang === "en" ? `/en/c/${id}` : `/c/${id}`;
        const shareUrl = `${siteOrigin}${sharePath}`;
        const imageUrl = hasImage
          ? `${siteOrigin}/c/img/${id}.jpg`
          : `${siteOrigin}/thumbnail_5.jpg`;

        return jsonResponse({ ok: true, id, shareUrl, imageUrl }, 200, cors);
      } catch (err) {
        return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) }, 500, cors);
      }
    }

    // 2) OG 카드 이미지 서빙: GET /c/img/{id}.jpg (30일 자동삭제 후에는 기본 썸네일로 안전 폴백)
    const imgMatch = url.pathname.match(/^\/c\/img\/([a-zA-Z0-9]{5,12})\.jpg$/);
    if (request.method === "GET" && imgMatch) {
      const id = imgMatch[1];
      let obj = await env.SHARE_BUCKET.get(`${prefix}/img/${id}.jpg`);
      if (!obj) {
        obj = await env.SHARE_BUCKET.get(`${prefix}/${id}.jpg`);
      }
      if (!obj) {
        return Response.redirect(`${siteOrigin}/thumbnail_5.jpg`, 302);
      }
      const headers = new Headers(cors);
      headers.set("Content-Type", "image/jpeg");
      headers.set("Cache-Control", "public, max-age=86400, s-maxage=604800");
      headers.set("ETag", obj.httpEtag);
      return new Response(obj.body, { status: 200, headers });
    }

    // 3) 단축 공유 페이지: GET /c/{id} 또는 /en/c/{id}
    const pageMatch = url.pathname.match(/^(\/en)?\/c\/([a-zA-Z0-9]{5,12})\/?$/);
    if (request.method === "GET" && pageMatch) {
      const isEnRoute = pageMatch[1] === "/en";
      const id = pageMatch[2];
      const originPageUrl = `${siteOrigin}${isEnRoute ? "/en/index.html" : "/index.html"}`;
      const originResp = await fetch(originPageUrl, {
        headers: { "User-Agent": request.headers.get("User-Agent") || "RealRankus-Compare-OG" },
      });

      const metaObj = await env.SHARE_BUCKET.get(`${prefix}/${id}.json`);
      if (!metaObj) {
        return originResp;
      }

      const meta = await metaObj.json();
      const dynamicTitle = meta.title || "[단지 비교] 리얼랭커스";
      const dynamicPageTitle = `${dynamicTitle} - ${isEnRoute ? "RealRankus" : "리얼랭커스"}`;
      const dynamicDesc = meta.description || "주거, 교통, 인프라, 교육, 실거래가 비교 - 리얼랭커스";
      const imageUrl = `${siteOrigin}/c/img/${id}.jpg`;
      const canonicalUrl = `${siteOrigin}${isEnRoute ? "/en" : ""}/c/${id}`;
      const injectedPayload = {
        id: meta.id,
        codes: meta.codes,
        gungus: meta.gungus,
        base: meta.base,
        band: meta.band,
        tab: meta.tab,
        diff: meta.diff,
        lang: meta.lang,
      };
      const baseHref = isEnRoute ? "/en/" : "/";

      return new HTMLRewriter()
        .on("head", {
          element(el) {
            // /c/{id} 경로에서도 상대경로(./js/..., ./css/...)가 정상 로드되도록 base 태그 및 초기 상태 주입
            el.prepend(`<base href="${baseHref}" /><script>window.__SHARED_COMPARE__ = ${safeJsonForScript(injectedPayload)};</script>`, { html: true });
          },
        })
        .on("title", {
          element(el) {
            el.setInnerContent(dynamicPageTitle);
          },
        })
        .on('meta[property="og:title"]', {
          element(el) {
            el.setAttribute("content", dynamicTitle);
          },
        })
        .on('meta[name="twitter:title"]', {
          element(el) {
            el.setAttribute("content", dynamicTitle);
          },
        })
        .on('meta[property="og:description"]', {
          element(el) {
            el.setAttribute("content", dynamicDesc);
          },
        })
        .on('meta[name="twitter:description"]', {
          element(el) {
            el.setAttribute("content", dynamicDesc);
          },
        })
        .on('meta[name="description"]', {
          element(el) {
            el.setAttribute("content", dynamicDesc);
          },
        })
        .on('meta[property="og:image"]', {
          element(el) {
            el.setAttribute("content", imageUrl);
          },
        })
        .on('meta[name="twitter:card"]', {
          element(el) {
            el.setAttribute("content", "summary_large_image");
          },
        })
        .on('meta[property="og:url"]', {
          element(el) {
            el.setAttribute("content", canonicalUrl);
          },
        })
        .on('meta[name="twitter:url"]', {
          element(el) {
            el.setAttribute("content", canonicalUrl);
          },
        })
        .transform(originResp);
    }

    if (request.method === "GET" && url.pathname === "/api/compare-share/health") {
      return jsonResponse({ ok: true, service: "realrankus-compare-share-og" }, 200, cors);
    }

    return fetch(request);
  },
};
