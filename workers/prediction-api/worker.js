/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-02: 가격예측 API Cloudflare Worker 보안 게이트웨이 신규 추가
 */
/**
 * RealRankus Price Prediction Security Gateway (Cloudflare Worker)
 * - Verifies Firebase Auth ID Token (RS256 JWT) using Google's official JWKS
 * - Blocks unauthenticated and anonymous users
 * - Built-in paid-tier subscription gate (REQUIRE_PAID_PLAN = "true" to enable)
 * - Serves per-complex prediction JSON from a Private R2 bucket (PRED_BUCKET)
 */

const GOOGLE_JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

const ALLOWED_ORIGINS = [
  "https://www.realrankus.com",
  "https://realrankus.com",
  "https://aptrank.kr",
  "https://www.aptrank.kr",
  "https://apt-rank.github.io",
];

let cachedJwks = null;
let cachedJwksExp = 0;

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return false;
}

function corsHeaders(origin) {
  const allowOrigin = isAllowedOrigin(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(body, status, origin, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(origin),
      ...extraHeaders,
    },
  });
}

function base64UrlToUint8Array(b64url) {
  const pad = "=".repeat((4 - (b64url.length % 4)) % 4);
  const b64 = (b64url + pad).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

function decodeJwtPart(b64url) {
  const bytes = base64UrlToUint8Array(b64url);
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function getGoogleJwks() {
  const now = Date.now();
  if (cachedJwks && now < cachedJwksExp) {
    return cachedJwks;
  }
  const res = await fetch(GOOGLE_JWKS_URL);
  if (!res.ok) throw new Error("Failed to fetch Google JWKS");
  const cc = res.headers.get("cache-control") || "";
  const match = cc.match(/max-age=(\d+)/i);
  const maxAgeMs = match ? Number(match[1]) * 1000 : 3600 * 1000;
  cachedJwks = await res.json();
  cachedJwksExp = now + Math.min(maxAgeMs, 6 * 3600 * 1000);
  return cachedJwks;
}

async function verifyFirebaseIdToken(token, projectId) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("INVALID_TOKEN_FORMAT");

  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeJwtPart(headerB64);
  const payload = decodeJwtPart(payloadB64);

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("INVALID_TOKEN_ALG");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) throw new Error("TOKEN_EXPIRED");
  if (!payload.iat || payload.iat > nowSec + 300) throw new Error("INVALID_IAT");
  if (payload.aud !== projectId) throw new Error("INVALID_AUD");
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error("INVALID_ISS");
  }
  if (!payload.sub || typeof payload.sub !== "string") {
    throw new Error("INVALID_SUB");
  }

  // 익명 로그인 차단 (정식 소셜/이메일 로그인 사용자만 허용)
  const provider = payload.firebase && payload.firebase.sign_in_provider;
  if (provider === "anonymous") {
    throw new Error("ANONYMOUS_NOT_ALLOWED");
  }

  const jwks = await getGoogleJwks();
  const jwk = (jwks.keys || []).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("UNKNOWN_KID");

  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const signature = base64UrlToUint8Array(sigB64);
  const isValid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    signature,
    signingInput
  );
  if (!isValid) throw new Error("INVALID_SIGNATURE");

  return payload;
}

async function checkPaidSubscription(uid, idToken, env, tokenPayload) {
  // 1) Custom Claim 우선 확인 (추후 Firebase Admin으로 발급 시 즉시 통과)
  if (tokenPayload.plan === "pro") {
    if (!tokenPayload.plan_exp || Number(tokenPayload.plan_exp) > Date.now()) {
      return { allowed: true, plan: "pro" };
    }
  }

  // 2) Firebase Realtime Database users_moved/{uid}/subscription 조회
  const dbUrl = (env.FIREBASE_DATABASE_URL || "").replace(/\/+$/, "");
  if (!dbUrl) return { allowed: false, plan: "free" };

  const subRes = await fetch(
    `${dbUrl}/users_moved/${encodeURIComponent(uid)}/subscription.json?auth=${encodeURIComponent(idToken)}`
  );
  if (!subRes.ok) return { allowed: false, plan: "free" };
  const sub = await subRes.json();
  if (!sub || typeof sub !== "object") return { allowed: false, plan: "free" };

  const isPro = sub.plan === "pro" && sub.status === "active";
  const notExpired = !sub.expiresAt || Number(sub.expiresAt) > Date.now();
  return { allowed: isPro && notExpired, plan: isPro && notExpired ? "pro" : "free" };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (request.method !== "GET") {
      return jsonResponse({ error: "METHOD_NOT_ALLOWED" }, 405, origin);
    }

    const url = new URL(request.url);
    // 경로 형식: GET /api/prediction/{complexCode}
    const match = url.pathname.match(/^\/api\/prediction\/([A-Za-z0-9_-]{1,32})$/);
    if (!match) {
      return jsonResponse({ error: "NOT_FOUND" }, 404, origin);
    }
    const complexCode = match[1];

    // 1) Bearer Firebase ID Token 검증
    const authHeader = request.headers.get("Authorization") || "";
    const tokenMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!tokenMatch) {
      return jsonResponse({ error: "AUTH_REQUIRED", message: "로그인이 필요합니다." }, 401, origin);
    }
    const idToken = tokenMatch[1].trim();

    let payload;
    try {
      payload = await verifyFirebaseIdToken(idToken, env.FIREBASE_PROJECT_ID);
    } catch (err) {
      return jsonResponse(
        { error: "AUTH_INVALID", detail: err.message || "TOKEN_VERIFY_FAILED" },
        401,
        origin
      );
    }

    // 2) 향후 유료화 스위치 (REQUIRE_PAID_PLAN = "true" 설정 시 유료 구독자만 허용)
    const requirePaid = String(env.REQUIRE_PAID_PLAN || "false").toLowerCase() === "true";
    let userPlan = "member";
    if (requirePaid) {
      const subResult = await checkPaidSubscription(payload.sub, idToken, env, payload);
      if (!subResult.allowed) {
        return jsonResponse(
          { error: "PAYMENT_REQUIRED", plan: subResult.plan, message: "유료 구독 회원 전용 기능입니다." },
          403,
          origin
        );
      }
      userPlan = subResult.plan;
    }

    // 3) Private R2 버킷에서 단지별 예측 JSON 조회
    const prefix = (env.R2_PRED_PREFIX || "predictions").replace(/^\/+|\/+$/g, "");
    const objectKey = prefix ? `${prefix}/${complexCode}.json` : `${complexCode}.json`;

    if (!env.PRED_BUCKET) {
      return jsonResponse({ error: "BUCKET_NOT_BOUND" }, 500, origin);
    }

    const obj = await env.PRED_BUCKET.get(objectKey);
    if (!obj) {
      return jsonResponse(
        { error: "PREDICTION_NOT_FOUND", complex_code: complexCode },
        404,
        origin
      );
    }

    return new Response(obj.body, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "private, max-age=300",
        "X-User-Plan": userPlan,
        ...corsHeaders(origin),
      },
    });
  },
};
