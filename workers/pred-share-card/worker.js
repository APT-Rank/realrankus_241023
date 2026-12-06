/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-03: 카카오 공유 카드 이미지 R2 업로드/서빙 Cloudflare Worker 신규 추가
 */
/**
 * 2026-12-03: 리얼랭커스 가격예측 카카오톡 이미지카드 전용 Cloudflare Worker
 * - POST /upload : 브라우저에서 생성한 1200x848 경량 JPEG(~150KB)를 R2에 단지·평형별 1장으로 덮어쓰기 저장
 * - GET  /img/*  : KakaoTalk 및 브라우저에 R2 이미지를 초고속 캐시 헤더로 제공
 */

const MAX_BYTES = 650 * 1024; // 650KB 상한 (경량 JPEG/WebP 전용)

function buildCorsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowedRaw = String(env.ALLOWED_ORIGINS || "https://www.realrankus.com,https://realrankus.com");
  const allowedList = allowedRaw.split(",").map((s) => s.trim()).filter(Boolean);

  let allowOrigin = "https://www.realrankus.com";
  if (origin) {
    const matched = allowedList.some((a) => origin === a || origin.startsWith(a + ":"));
    if (matched) allowOrigin = origin;
  }

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(data, status, corsHeaders) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders,
    },
  });
}

function sanitizeSegment(raw, fallback) {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 48);
  return cleaned || fallback;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = buildCorsHeaders(request, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const prefix = sanitizeSegment(env.SHARE_PREFIX || "share", "share");

    // 1) 이미지 조회: GET /img/{ym}/{filename}
    if (request.method === "GET" && url.pathname.startsWith("/img/")) {
      const relPath = url.pathname.slice("/img/".length).replace(/^\/+/, "");
      if (!relPath || relPath.includes("..") || !/^[a-zA-Z0-9_/-]+\.(jpg|jpeg|webp|png)$/.test(relPath)) {
        return new Response("Invalid image path", { status: 400, headers: cors });
      }
      const key = `${prefix}/${relPath}`;
      const obj = await env.SHARE_BUCKET.get(key);
      if (!obj) {
        return new Response("Not found", { status: 404, headers: cors });
      }
      const headers = new Headers(cors);
      obj.writeHttpMetadata(headers);
      if (!headers.get("Content-Type")) {
        headers.set("Content-Type", relPath.endsWith(".webp") ? "image/webp" : "image/jpeg");
      }
      headers.set("Cache-Control", "public, max-age=86400, s-maxage=604800");
      headers.set("ETag", obj.httpEtag);
      return new Response(obj.body, { status: 200, headers });
    }

    // 2) 이미지 업로드: POST /upload
    if (request.method === "POST" && url.pathname === "/upload") {
      try {
        const contentType = (request.headers.get("Content-Type") || "").toLowerCase();
        let bytes = null;
        let mime = "image/jpeg";
        let ym = "";
        let code = "";
        let area = "";

        if (contentType.includes("multipart/form-data")) {
          const form = await request.formData();
          const file = form.get("file");
          if (!file || typeof file.arrayBuffer !== "function") {
            return jsonResponse({ ok: false, error: "missing_file" }, 400, cors);
          }
          bytes = await file.arrayBuffer();
          mime = file.type || "image/jpeg";
          ym = form.get("ym") || "";
          code = form.get("code") || "";
          area = form.get("area") || "";
        } else {
          // Raw binary body + query params (?ym=...&code=...&area=...)
          bytes = await request.arrayBuffer();
          mime = contentType.split(";")[0] || "image/jpeg";
          ym = url.searchParams.get("ym") || "";
          code = url.searchParams.get("code") || "";
          area = url.searchParams.get("area") || "";
        }

        if (!bytes || bytes.byteLength < 1024) {
          return jsonResponse({ ok: false, error: "empty_image" }, 400, cors);
        }
        if (bytes.byteLength > MAX_BYTES) {
          return jsonResponse({ ok: false, error: "image_too_large", maxBytes: MAX_BYTES }, 413, cors);
        }
        if (!["image/jpeg", "image/jpg", "image/webp"].includes(mime)) {
          return jsonResponse({ ok: false, error: "unsupported_mime" }, 415, cors);
        }

        const now = new Date();
        const defaultYm = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
        const safeYm = sanitizeSegment(ym, defaultYm).slice(0, 6);
        const safeCode = sanitizeSegment(code, "apt");
        const safeArea = sanitizeSegment(area, "0");
        const ext = mime === "image/webp" ? "webp" : "jpg";
        const relPath = `${safeYm}/${safeCode}_${safeArea}.${ext}`;
        const key = `${prefix}/${relPath}`;

        await env.SHARE_BUCKET.put(key, bytes, {
          httpMetadata: {
            contentType: mime === "image/webp" ? "image/webp" : "image/jpeg",
            cacheControl: "public, max-age=86400",
          },
          customMetadata: {
            uploadedAt: String(Date.now()),
          },
        });

        const publicBase = String(env.PUBLIC_R2_BASE || "").replace(/\/+$/, "");
        const imageUrl = publicBase
          ? `${publicBase}/${key}`
          : `${url.origin}/img/${relPath}`;

        return jsonResponse({ ok: true, key, imageUrl, bytes: bytes.byteLength }, 200, cors);
      } catch (err) {
        return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) }, 500, cors);
      }
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return jsonResponse({ ok: true, service: "realrankus-pred-share" }, 200, cors);
    }

    return jsonResponse({ ok: false, error: "not_found" }, 404, cors);
  },
};
