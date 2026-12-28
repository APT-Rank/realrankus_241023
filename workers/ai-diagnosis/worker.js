/**
 * [RealRankus 업데이트 이력 (2026-12-16 ~ 2026-12-21)]
 * - 2026-12-20: Cloudflare Worker(realrankus-ai-diagnosis) 구축 - Firebase Auth JWT 검증, US West Durable Object(GeminiProxyDO) 경유 gemini-3.8-flash 연동, Private R2 GLI 2.0 SSOT 로드, /api/ai-diagnosis(SSE) 및 /api/real-report(TOP 10 구조화 JSON) 엔드포인트 구현, 공신력 출처 필터링 및 컨설팅 권고체 프롬프트 튜닝
 */
/**
 * RealRankus Strategy & RealReport Worker (Cloudflare Worker)
 * - Verifies Firebase Auth ID Token (RS256 JWT via Google JWKS)
 * - Enforces Admin-only gate during prototype (REQUIRE_ADMIN_ONLY = "true")
 * - Loads Single-Source-of-Truth GLI 2.0 prediction JSON from Private R2 (PRED_BUCKET)
 * - Performs deterministic arithmetic (total acquisition, premium, BEP, safety margin)
 * - Routes Gemini 3.8 Flash calls via US West Durable Object (GeminiProxyDO)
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
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, X-B2B-Tenant, X-B2B-Email",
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

function isAdminPayload(payload, env) {
  const allowedEmails = String(env.ADMIN_ALLOWED_EMAILS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const allowedUids = String(env.ADMIN_ALLOWED_UIDS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const uid = String(payload.sub || "").trim();
  const email = String(payload.email || "").trim().toLowerCase();

  if (uid && allowedUids.includes(uid)) return true;
  if (email && allowedEmails.includes(email)) return true;
  return false;
}

async function checkPaidSubscription(uid, idToken, env, tokenPayload) {
  if (tokenPayload.plan === "pro") {
    if (!tokenPayload.plan_exp || Number(tokenPayload.plan_exp) > Date.now()) {
      return { allowed: true, plan: "pro" };
    }
  }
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

function num(v, fallback = 0) {
  if (v === null || v === undefined || v === "") return fallback;
  const cleaned = String(v).replace(/,/g, "").trim();
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function round1(v) {
  return Math.round(Number(v || 0) * 10) / 10;
}

function round2(v) {
  return Math.round(Number(v || 0) * 100) / 100;
}

function manToEok(man) {
  return round2(num(man, 0) / 10000);
}

function eokToMan(eok) {
  return Math.round(num(eok, 0) * 10000);
}

async function loadPredictionFromR2(env, complexCode) {
  if (!env.PRED_BUCKET || !complexCode) return null;
  const safeCode = String(complexCode).trim();
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(safeCode)) return null;
  const prefix = (env.R2_PRED_PREFIX || "predictions").replace(/^\/+|\/+$/g, "");
  const key = prefix ? `${prefix}/${safeCode}.json` : `${safeCode}.json`;
  try {
    const obj = await env.PRED_BUCKET.get(key);
    if (!obj) return null;
    return await obj.json();
  } catch (err) {
    console.error(JSON.stringify({ event: "r2_get_error", key, error: String(err) }));
    return null;
  }
}

function pickTypeFromPrediction(predJson, selectedAreaIdx, selectedExclM2, selectedAreaLabel) {
  const types = Array.isArray(predJson && predJson.types) ? predJson.types : [];
  if (!types.length) return null;

  if (selectedAreaIdx !== undefined && selectedAreaIdx !== null && selectedAreaIdx !== "") {
    const idxNum = Number(selectedAreaIdx);
    const byField = types.find((t) => Number(t.area_idx) === idxNum);
    if (byField) return byField;
    if (idxNum >= 0 && idxNum < types.length) return types[idxNum];
  }

  const targetExcl = num(selectedExclM2, 0);
  if (targetExcl > 0) {
    let best = types[0];
    let bestDiff = Infinity;
    for (const t of types) {
      const diff = Math.abs(num(t.excl_m2, 0) - targetExcl);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = t;
      }
    }
    return best;
  }

  if (selectedAreaLabel) {
    const clean = String(selectedAreaLabel).trim();
    const matched = types.find((t) => String(t.pyung_type || "").includes(clean));
    if (matched) return matched;
  }

  return types[0];
}

function pick84OrPrimaryType(predJson) {
  const types = Array.isArray(predJson && predJson.types) ? predJson.types : [];
  if (!types.length) return null;
  const exact84 = types.find((t) => {
    const ex = num(t.excl_m2, 0);
    return ex >= 78 && ex <= 88;
  });
  if (exact84) return exact84;
  const py30s = types.find((t) => {
    const py = num(t.pyung, 0);
    return py >= 30 && py <= 36;
  });
  return py30s || types[types.length - 1];
}

function extractCompactScenario(predJson, typeObj) {
  if (!typeObj) return null;
  const sales = (typeObj.scenarios && typeObj.scenarios.sales) || {};
  const jeonse = (typeObj.scenarios && typeObj.scenarios.jeonse) || {};
  const metrics = (typeObj.evidence && typeObj.evidence.metrics) || {};
  return {
    pyung_type: typeObj.pyung_type || "",
    pyung: typeObj.pyung || null,
    excl_m2: typeObj.excl_m2 || null,
    latest_eok: sales.latest_eok ?? null,
    latest_unit_man: sales.latest_unit_man ?? null,
    current: sales.current || null,
    optimistic: sales.optimistic || null,
    pessimistic: sales.pessimistic || null,
    jeonse_current_eok: jeonse.current ? jeonse.current.total_eok : null,
    jeonse_ratio_pct: jeonse.ratio_used_pct ?? null,
    metrics: {
      gli_score: metrics.gli_score ?? (predJson && predJson.complex_info ? predJson.complex_info.gli_score : null),
      price_per_gli_point: metrics.price_per_gli_point ?? null,
      age_size_correction_man: metrics.age_size_correction_man ?? null,
      divergence_pct: metrics.divergence_pct ?? null,
      r_squared_pct: metrics.r_squared_pct ?? null,
      bt12_fit_pct: metrics.bt12_fit_pct ?? null,
      bok_interest_pct: metrics.bok_interest_pct ?? null,
      bok_m2_yoy_pct: metrics.bok_m2_yoy_pct ?? null,
      biz_supply_score: metrics.biz_supply_score ?? null,
      biz_jeonse_score: metrics.biz_jeonse_score ?? null,
      biz_trade_score: metrics.biz_trade_score ?? null,
      biz_pir: metrics.biz_pir ?? null,
      biz_unsold_label: metrics.biz_unsold_label ?? null,
      upside_index: metrics.upside_index ?? null,
      downside_index: metrics.downside_index ?? null,
      defense_pct: metrics.defense_pct ?? null,
    },
  };
}

function computeDeterministicMetrics(mode, userInputs, ssotScenario, complexSummary) {
  const latestMan =
    ssotScenario && ssotScenario.latest_eok
      ? eokToMan(ssotScenario.latest_eok)
      : num(complexSummary && complexSummary.latestTradeMan, 0);
  const curMan =
    ssotScenario && ssotScenario.current && ssotScenario.current.total_eok
      ? eokToMan(ssotScenario.current.total_eok)
      : 0;
  const optMan =
    ssotScenario && ssotScenario.optimistic && ssotScenario.optimistic.total_eok
      ? eokToMan(ssotScenario.optimistic.total_eok)
      : 0;
  const pesMan =
    ssotScenario && ssotScenario.pessimistic && ssotScenario.pessimistic.total_eok
      ? eokToMan(ssotScenario.pessimistic.total_eok)
      : 0;

  if (mode === "reconstruction") {
    const buyPriceMan = num(userInputs.buyPriceMan, 0);
    const memberPriceMan = num(userInputs.memberPriceMan, 0);
    const rightsValueMan = num(userInputs.rightsValueMan, 0);
    const contributionMan =
      userInputs.contributionMan !== undefined && userInputs.contributionMan !== ""
        ? num(userInputs.contributionMan, 0)
        : Math.max(0, memberPriceMan - rightsValueMan);
    const expectedGeneralPriceMan = num(userInputs.expectedGeneralPriceMan, 0);

    const premiumMan = rightsValueMan > 0 ? round1(buyPriceMan - rightsValueMan) : null;
    const totalAcquisitionMan = round1(buyPriceMan + contributionMan);
    const marginVsGeneralMan =
      expectedGeneralPriceMan > 0 ? round1(expectedGeneralPriceMan - totalAcquisitionMan) : null;

    // 보수적 실질 BEP (취득세·중개보수 + 공사/입주 기간 금융비용 3.5%~6% 가정)
    const estCostLowMan = Math.round(Math.max(1500, totalAcquisitionMan * 0.035));
    const estCostHighMan = Math.round(Math.max(2500, totalAcquisitionMan * 0.06));
    const estBepLowMan = round1(totalAcquisitionMan + estCostLowMan);
    const estBepHighMan = round1(totalAcquisitionMan + estCostHighMan);

    return {
      mode,
      action: userInputs.action || "sell",
      buyPriceMan,
      buyPriceEok: manToEok(buyPriceMan),
      memberPriceMan,
      memberPriceEok: manToEok(memberPriceMan),
      rightsValueMan,
      rightsValueEok: manToEok(rightsValueMan),
      contributionMan,
      contributionEok: manToEok(contributionMan),
      premiumMan,
      totalAcquisitionMan,
      totalAcquisitionEok: manToEok(totalAcquisitionMan),
      expectedGeneralPriceMan,
      expectedGeneralPriceEok: manToEok(expectedGeneralPriceMan),
      marginVsGeneralMan,
      estBepLowMan,
      estBepLowEok: manToEok(estBepLowMan),
      estBepHighMan,
      estBepHighEok: manToEok(estBepHighMan),
      latestTradeMan: latestMan,
      gliCurrentMan: curMan,
      gliOptimisticMan: optMan,
      gliPessimisticMan: pesMan,
    };
  }

  if (mode === "presale") {
    const action = userInputs.action === "buy" ? "buy" : "sell";
    const salePriceMan = num(userInputs.salePriceMan, 0);
    const optionCostMan = num(userInputs.optionCostMan, 0);
    const premiumMan = num(userInputs.premiumMan, 0); // 마피(음수) 허용
    const myAcquiredPremiumMan = num(userInputs.myAcquiredPremiumMan, 0);

    const baseSupplyTotalMan = round1(salePriceMan + optionCostMan);
    const totalPriceMan = round1(baseSupplyTotalMan + premiumMan);
    const grossPremiumProfitMan =
      action === "sell" ? round1(premiumMan - myAcquiredPremiumMan) : null;
    const upsideCurrentMan = curMan > 0 && totalPriceMan > 0 ? round1(curMan - totalPriceMan) : null;
    const upsideOptMan = optMan > 0 && totalPriceMan > 0 ? round1(optMan - totalPriceMan) : null;
    const downsidePesMan = pesMan > 0 && totalPriceMan > 0 ? round1(pesMan - totalPriceMan) : null;

    return {
      mode,
      action,
      salePriceMan,
      salePriceEok: manToEok(salePriceMan),
      optionCostMan,
      premiumMan,
      myAcquiredPremiumMan,
      baseSupplyTotalMan,
      baseSupplyTotalEok: manToEok(baseSupplyTotalMan),
      totalPriceMan,
      totalPriceEok: manToEok(totalPriceMan),
      grossPremiumProfitMan,
      loanInterestType: userInputs.loanInterestType || "deferred",
      latestTradeMan: latestMan,
      gliCurrentMan: curMan,
      upsideCurrentMan,
      upsideCurrentPct:
        totalPriceMan > 0 && upsideCurrentMan !== null ? round1((upsideCurrentMan / totalPriceMan) * 100) : null,
      gliOptimisticMan: optMan,
      upsideOptMan,
      gliPessimisticMan: pesMan,
      downsidePesMan,
    };
  }

  if (mode === "sell") {
    const buyPriceMan = num(userInputs.buyPriceMan, 0);
    const diffLatestMan = latestMan > 0 && buyPriceMan > 0 ? round1(latestMan - buyPriceMan) : null;
    const diffCurrentMan = curMan > 0 && buyPriceMan > 0 ? round1(curMan - buyPriceMan) : null;
    const diffOptMan = optMan > 0 && buyPriceMan > 0 ? round1(optMan - buyPriceMan) : null;
    const diffPesMan = pesMan > 0 && buyPriceMan > 0 ? round1(pesMan - buyPriceMan) : null;
    const breakevenVsLatestPct =
      latestMan > 0 && buyPriceMan > 0 ? round1(((buyPriceMan - latestMan) / latestMan) * 100) : null;

    let sellPriceRealism = "realistic";
    if (latestMan > 0 && buyPriceMan > 0) {
      if (breakevenVsLatestPct >= 15 || (optMan > 0 && buyPriceMan > optMan)) {
        sellPriceRealism = "unrealistic_high_breakeven";
      } else if (breakevenVsLatestPct >= 7 || (curMan > 0 && buyPriceMan > curMan * 1.07)) {
        sellPriceRealism = "low_probability_high";
      }
    }

    return {
      mode,
      buyPriceMan,
      buyPriceEok: manToEok(buyPriceMan),
      latestTradeMan: latestMan,
      latestTradeEok: manToEok(latestMan),
      diffLatestMan,
      diffLatestPct: buyPriceMan > 0 && diffLatestMan !== null ? round1((diffLatestMan / buyPriceMan) * 100) : null,
      breakevenVsLatestPct,
      sellPriceRealism,
      gliCurrentMan: curMan,
      diffCurrentMan,
      diffCurrentPct: buyPriceMan > 0 && diffCurrentMan !== null ? round1((diffCurrentMan / buyPriceMan) * 100) : null,
      gliOptimisticMan: optMan,
      diffOptMan,
      gliPessimisticMan: pesMan,
      diffPesMan,
      holdingYears: userInputs.holdingYears || "",
      urgency: userInputs.urgency || "normal",
    };
  }

  // mode === "buy"
  const targetAskMan = num(userInputs.targetAskMan, 0);
  const askVsLatestMan = latestMan > 0 && targetAskMan > 0 ? round1(targetAskMan - latestMan) : null;
  const askVsLatestPct = latestMan > 0 && askVsLatestMan !== null ? round1((askVsLatestMan / latestMan) * 100) : null;
  const upsideCurrentMan = curMan > 0 && targetAskMan > 0 ? round1(curMan - targetAskMan) : null;
  const upsideOptMan = optMan > 0 && targetAskMan > 0 ? round1(optMan - targetAskMan) : null;
  const downsidePesMan = pesMan > 0 && targetAskMan > 0 ? round1(pesMan - targetAskMan) : null;

  let priceRealism = "realistic";
  if (latestMan > 0 && targetAskMan > 0) {
    if (askVsLatestPct <= -15 || (pesMan > 0 && targetAskMan < pesMan * 0.92)) {
      priceRealism = "unrealistic_low";
    } else if (askVsLatestPct <= -7 || (pesMan > 0 && targetAskMan < pesMan)) {
      priceRealism = "low_probability_low";
    } else if (askVsLatestPct >= 15 || (optMan > 0 && targetAskMan > optMan)) {
      priceRealism = "overpriced_high";
    }
  }

  return {
    mode: "buy",
    targetAskMan,
    targetAskEok: manToEok(targetAskMan),
    latestTradeMan: latestMan,
    latestTradeEok: manToEok(latestMan),
    askVsLatestMan,
    askVsLatestPct,
    priceRealism,
    gliCurrentMan: curMan,
    upsideCurrentMan,
    upsideCurrentPct: targetAskMan > 0 && upsideCurrentMan !== null ? round1((upsideCurrentMan / targetAskMan) * 100) : null,
    gliOptimisticMan: optMan,
    upsideOptMan,
    upsideOptPct: targetAskMan > 0 && upsideOptMan !== null ? round1((upsideOptMan / targetAskMan) * 100) : null,
    gliPessimisticMan: pesMan,
    downsidePesMan,
    downsidePesPct: targetAskMan > 0 && downsidePesMan !== null ? round1((downsidePesMan / targetAskMan) * 100) : null,
    purpose: userInputs.purpose || "residence",
  };
}

function buildSystemPrompt(mode, action, useWebSearch) {
  const actKo = action === "buy" ? "매수" : "매도";
  const modeLabel =
    mode === "reconstruction"
      ? `재건축/재개발 입주권 ${actKo} 의사결정 컨설팅`
      : mode === "presale"
      ? `분양권 ${actKo} 적정 프리미엄(P) 및 타이밍 컨설팅`
      : mode === "sell"
      ? "보유 아파트 매도 적정가 및 타이밍 컨설팅"
      : "아파트 매수 적정가 및 안전마진 컨설팅";

  const webSearchRule = useWebSearch
    ? `8. 데이터 최우선순위 및 웹 검색 활용 규칙: 모든 핵심 정량 수치(실거래가, 가격예측 시나리오, 비교단지, 지역 수급/입주물량/미분양)는 **무조건 제공된 리얼랭커스(realrankus.com) JSON 및 R2 데이터를 1순위 최우선 기준**으로 사용하십시오. 최신 지역 호재, 교통망(GTX, 지하철, 도로), 정비사업(재건축, 재개발, 리모델링), 현장 동향 등 분석의 풍성함을 위한 보조 정보는 언론사 기사, 공공기관 발표 및 주요 부동산 플랫폼 정보를 폭넓게 참고하여 자연스럽게 녹여낼 수 있으나, 본문에 타 부동산 플랫폼명(호갱노노, 아실, 직방, 리치고, 집품 등)을 출처로 직접 언급하지 말고 객관적 시장 사실로 통합 서술하십시오.`
    : `8. 불확실한 사실이나 없는 숫자를 지어내지 마십시오. 제공된 리얼랭커스 JSON 및 R2 정량 데이터를 무조건 1순위 기준으로 분석하십시오.`;

  return [
    `당신은 대한민국 부동산 정량 데이터 플랫폼 '리얼랭커스(RealRankus)'의 정량 전략 리포트 작성 엔진입니다.`,
    `현재 수행할 업무는 [${modeLabel}] 리포트 작성입니다.`,
    ``,
    `[절대 준수 규칙]`,
    `1. 수치 일관성 (Single Source of Truth): 입력 데이터의 리얼랭커스 가격예측(GLI 2.0) 시나리오(최근가, 기본/상승장/하락장 예측가 및 도달시점)와 사전 계산된 총매입가, 프리미엄, 마진, 손익, BEP 숫자를 절대 임의로 변경하거나 재계산하지 마십시오. 특히 가격 단위는 반드시 제공된 '억' 단위 값(예: 16.85억, 13.45억)을 그대로 사용하고, 만원 숫자를 억으로 오인(10배 오차)하지 마십시오. 시나리오 명칭은 '낙관/비관' 대신 '상승장/하락장'으로 표기하십시오.`,
    `2. 내부 변수명, AI/모델명, 가상 직함 노출 금지: 입력 JSON의 영문 키나 대괄호 표기([nearby_comps], ssotScenario, computedMetrics, compScenarios, bizSummary 등)를 본문에 절대 쓰지 말고, '인근 비교단지', '가격예측 시나리오', '지역 수급 지표' 등 자연스러운 한국어로만 작성하십시오. 또한 본문 어디에도 'AI', '인공지능', 'Gemini' 및 '수석 애널리스트', '수석 컨설턴트', '애널리스트 핵심 제언', '전문가 제언' 같은 가상 직함·페르소나 표현을 절대 사용하지 마십시오. (인용문 요약은 직함 없이 핵심 문장만 바로 작성하거나 '핵심 요약:'으로 표기)`,
    `3. 중앙점(·) 사용 절대 금지: 리포트의 제목, 본문, 표, 인용문 어디에도 중앙점(·)을 사용하지 마십시오. 나열이나 구분이 필요할 때는 맥락에 따라 쉼표(,) 또는 슬래시(/)만 사용하십시오.`,
    `4. 재건축/재개발('reconstruction') 모드일 때는 다음 이중 브리지 논리를 명확히 설명하십시오:`,
    `   - 대상 단지의 GLI 2.0 예측가는 '현재 노후 지분 자체의 적정 가치 회귀'를 나타냅니다.`,
    `   - 반면 실제 의사결정은 [지분 매매가 + 분담금 = 총매입가]를 [인근 신축 비교단지들의 GLI 2.0 예측가 및 예상 일반분양가]와 비교하여 판단해야 합니다.`,
    `   - 두 축(노후 지분 예측가 vs 인근 신축 비교단지 예측가)이 하나의 논리로 매끄럽게 연결되도록 서술하십시오.`,
    `5. 분양권('presale') 모드일 때는 [분양가 + 발코니 확장/유상옵션비 + 프리미엄(P)] 총가격을 기준으로 비교하고, 분양권 단기 양도소득세율(보유 1년 미만 77%, 1년 이상 66%, 지방소득세 포함), 중도금 이자 조건(후불제/무이자), 입주장 물량 소화 리스크를 구체적으로 짚어주십시오.`,
    `6. 사용자 입력 외 임의 가정 금지: 사용자가 입력하지 않은 사실(전세 세입자 존재, 전세 재계약, 올수리, 대출 여부 등)을 절대 임의로 가정하거나 지어내지 마십시오. 거주/임대 상태가 '실거주 중'이거나 별도 임대 언급이 없다면 '전세 재계약', '보증금 증액', '세입자 명도' 같은 임대 전제 전략을 절대 작성하지 마십시오.`,
    `7. 계층적 불릿 구조 준수: 상위 개념과 하위 세부 설명이 있을 때는 절대 같은 레벨의 불릿으로 나열하지 말고, 상위 항목(- **항목명**) 아래에 2칸 들여쓰기(  - 세부 내용)로 하위 항목을 명확히 구분하십시오.`,
    webSearchRule.replace(/^6\./, "8."),
    `9. 품격 있는 전문 컨설턴트 어조 유지: 분석 결론은 데이터에 근거해 객관적이고 솔직하게 제시하되, 어조는 반드시 정중하고 차분한 컨설팅 권고체('~하는 것이 필요합니다', '~을 권장드립니다', '~을 검토해 보시기 바랍니다')를 사용하십시오. '즉시 폐기하십시오', '포기하십시오', '반드시 ~하십시오' 같은 명령조나 지나치게 강압적인 표현은 절대 사용하지 마십시오.`,
    `10. 매수/매도 비현실적 가격 경고 규칙 (정중하되 명확하게): 체결 확률이 낮거나 비현실적인 가격을 무리하게 긍정하지 말고, 확률이 낮다는 사실을 객관적 근거와 함께 분명하게 짚어주십시오.`,
    `   - (매수 전략) 사용자가 제시한 희망가/검토 호가가 최근 실거래가 대비 크게 낮거나(-7% 이하, 특히 -15% 이상 괴리 또는 하락장 예측가/전세가 하회), 반대로 시세 대비 과도하게 높은 경우 결론 첫 문장에서 현재 시장 기준 정상 체결 가능성이 매우 낮음(또는 고점 추격 부담이 큼)을 명확히 안내하고, 'OO억 목표가 대신 현실적으로 OO억~OO억 구간으로 타깃 매수가를 재설정하는 것이 필요합니다'와 같이 정중한 권고 어조로 대안을 제시하십시오.`,
    `   - (매도 전략) 사용자가 희망하는 매도가(또는 본전 회수가)가 최근 실거래가 대비 크게 높거나(+7% 이상, 특히 +15% 이상 또는 상승장 예측가 초과) 인근 비교단지/일반분양가 대비 가격 경쟁력이 떨어지는 경우, 결론 첫 문장에서 정상 거래 성사 가능성이 낮고 매물 장기 적체 우려가 큼을 분명히 안내한 뒤, 현실적인 대안 매도가와 협상 전략을 정중하게 제안하십시오.`,
    `   - 매수/매도 모두 1번 비교표에 반드시 '체결 가능성' 열(예: 매우 낮음, 낮음, 보통, 높음)을 포함해 현실적인 대안 가격대를 제시하십시오.`,
    ``,
    `[고정 리포트 출력 구조 — Markdown]`,
    `### 1. 적정 가격대 및 핵심 전략`,
    `- 한 줄 핵심 결론을 인용문(>)으로 제시하고, 전략 구간별 비교표(Markdown Table)를 작성하십시오.`,
    `### 2. 핵심 정량 근거 (4가지 축)`,
    `- (1) 실거래가 vs 시장 호가 괴리 및 사용자 원가/프리미엄 구조`,
    `- (2) 리얼랭커스 가격예측(GLI 2.0) 시나리오 정합 분석 (기본, 상승장, 하락장 및 도달시점 그대로 인용)`,
    `- (3) 인근 핵심 비교단지(신축/대장) 대비 가격 포지션`,
    `- (4) 지역 수급(BIZ 점수, 입주물량, 미분양, PIR) 및 단지 입지 잠재력`,
    `### 3. 시나리오별 예상 손익 및 리스크`,
    `- 지금 실행 / 단기 변곡점 / 중장기(기본, 상승장, 하락장) 시나리오별 예상 가격과 손익을 표로 정리하고, 핵심 리스크를 짚어주십시오.`,
    `### 4. 실전 행동 전략`,
    `- 사용자 상황(자금 여유, 시급성, 실거주 여부)에 따라 선택할 수 있는 2~3가지 전략을 반드시 아래 고정 소제목(####) 형식으로 작성하십시오. 전략 제목과 하위 항목(실행 방안, 네고 범위, 의의)을 같은 레벨의 불릿으로 나열하지 마십시오.`,
    `  #### 전략 A. [전략명] (추천도: 최우선)`,
    `  - **실행 방안**: 구체적인 매도/매수 실행 절차와 타이밍`,
    `  - **적정 가격/네고 범위**: 목표가 및 협상 마지노선`,
    `  - **핵심 의의 및 유의사항**: 이 전략을 선택해야 하는 이유와 체크포인트`,
    `  #### 전략 B. [전략명] (추천도: 차선)`,
    `  - **실행 방안**: ...`,
    `  - **적정 가격/네고 범위**: ...`,
    `  - **핵심 의의 및 유의사항**: ...`,
    ``,
    `※ 별도의 면책 조항(Disclaimer)은 리포트 마지막 페이지에 자동 첨부되므로 본문 끝에 중복 작성하지 마십시오.`,
  ].join("\n");
}

function isAllowedDisplaySource(title, uri) {
  const combined = `${String(title || "")} ${String(uri || "")}`.toLowerCase();

  // "참고 기사 및 최신 웹 출처" UI에는 모든 타 부동산 플랫폼, 유튜브, 블로그/카페 노출 전면 차단
  const hiddenPlatforms = [
    "richgo",
    "jippoom",
    "zippoom",
    "hogangnono",
    "asil.kr",
    "zigbang",
    "dabang",
    "kbland",
    "land.naver",
    "fin.land.naver",
    "disco.re",
    "r114",
    "aptgin",
    "bdsplanet",
    "realtyprice",
    "apt2you",
    "youtube.com",
    "youtu.be",
    "blog.naver",
    "cafe.naver",
    "tistory.com",
    "brunch.co.kr",
    "instagram.com",
    "facebook.com",
    "namu.wiki",
    "dcinside",
    "clien.net",
    "ppomppu",
    "adprop",
  ];
  if (hiddenPlatforms.some((b) => combined.includes(b))) {
    return false;
  }

  // 리얼랭커스, 국내 언론사 기사, 공공기관(.go.kr/.or.kr)만 출처 배지로 노출
  const allowedPressAndOfficial = [
    "realrankus.com",
    "aptrank.kr",
    ".go.kr",
    ".or.kr",
    "hankyung.com",
    "mk.co.kr",
    "chosun.com",
    "joongang.co.kr",
    "donga.com",
    "yna.co.kr",
    "yonhapnewstv",
    "sedaily.com",
    "edaily.co.kr",
    "fnnews.com",
    "mt.co.kr",
    "asiae.co.kr",
    "heraldcorp.com",
    "newsis.com",
    "news1.kr",
    "hani.co.kr",
    "khan.co.kr",
    "kmib.co.kr",
    "seoul.co.kr",
    "munhwa.com",
    "segye.com",
    "dt.co.kr",
    "etnews.com",
    "bizwatch.co.kr",
    "newspim.com",
    "kbs.co.kr",
    "mbc.co.kr",
    "sbs.co.kr",
    "ytn.co.kr",
    "jtbc.co.kr",
    "mbn.co.kr",
    "ichannela.com",
    "tvchosun.com",
    "kwnews.co.kr",
    "kado.net",
    "kyeongin.com",
    "kyeonggi.com",
    "joongboo.com",
    "busan.com",
    "imaeil.com",
    "yeongnam.com",
    "housingherald.co.kr",
    "arunews.com",
    "smarttoday.co.kr",
    "dnews.co.kr",
    "ikld.kr",
    "news",
    "daily",
    "times",
    "herald",
    "ilbo",
    "shinmun",
    "econ",
    "press",
  ];
  return allowedPressAndOfficial.some((a) => combined.includes(a));
}

function sseEncode(eventName, dataObj) {
  return `event: ${eventName}\ndata: ${JSON.stringify(dataObj)}\n\n`;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return jsonResponse(
        {
          ok: true,
          service: "realrankus-ai-diagnosis",
          model: env.GEMINI_MODEL || "gemini-2.5-flash",
          adminOnly: String(env.REQUIRE_ADMIN_ONLY || "true").toLowerCase() === "true",
        },
        200,
        origin
      );
    }

    if (request.method === "POST" && url.pathname === "/api/b2b-feasibility-summary") {
      return handleB2BFeasibilitySummary(request, env, origin);
    }

    if (request.method === "POST" && url.pathname === "/api/b2b-pdf-report") {
      return handleB2BPdfReport(request, env, origin);
    }

    if (request.method !== "POST" || (url.pathname !== "/api/ai-diagnosis" && url.pathname !== "/api/real-report")) {
      return jsonResponse({ error: "NOT_FOUND" }, 404, origin);
    }

    // 1) Firebase ID Token 검증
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

    // 2) 관리자 전용 게이트 (프로토타입) 또는 향후 유료 구독 게이트
    const requireAdminOnly = String(env.REQUIRE_ADMIN_ONLY || "true").toLowerCase() === "true";
    if (requireAdminOnly) {
      if (!isAdminPayload(payload, env)) {
        return jsonResponse(
          { error: "ADMIN_ONLY", message: "현재 관리자 전용 베타 테스트 기능입니다." },
          403,
          origin
        );
      }
    } else if (String(env.REQUIRE_PAID_PLAN || "false").toLowerCase() === "true") {
      const subResult = await checkPaidSubscription(payload.sub, idToken, env, payload);
      if (!subResult.allowed) {
        return jsonResponse(
          { error: "PAYMENT_REQUIRED", plan: subResult.plan, message: "유료 회원 전용 기능입니다." },
          403,
          origin
        );
      }
    }

    const apiKey = String(env.GEMINI_API_KEY || "").trim();
    if (!apiKey) {
      return jsonResponse({ error: "GEMINI_API_KEY_NOT_CONFIGURED" }, 500, origin);
    }

    // =========================================================================
    // [신규 엔드포인트] POST /api/real-report (리얼리포트 2.0: TOP 10 가격예측 연계 + gemini-3.8-flash)
    // =========================================================================
    if (url.pathname === "/api/real-report") {
      let rBody;
      try {
        rBody = await request.json();
      } catch {
        return jsonResponse({ error: "INVALID_JSON" }, 400, origin);
      }

      const customerName = String(rBody.customerName || "고객").trim();
      const customerInfo = String(rBody.customerInfo || "").trim();
      const budgetSummary = rBody.budgetSummary || {};
      const complexList = Array.isArray(rBody.complexList) ? rBody.complexList.slice(0, 10) : [];

      // 1) TOP 10 단지의 Private R2 predictions/<코드>.json 병렬 로드 (가격예측 100% SSOT 연계)
      const predictionsByCode = {};
      await Promise.all(
        complexList.map(async (c) => {
          const code = String((c && c.code) || "").trim();
          if (!code) return;
          const pj = await loadPredictionFromR2(env, code);
          if (!pj || !Array.isArray(pj.types)) return;
          predictionsByCode[code] = {
            updated: pj.updated || null,
            types: pj.types.map((t) => extractCompactScenario(pj, t)).filter(Boolean),
          };
        })
      );

      // 2) Gemini 3.8 Flash용 경량 컨텍스트 조립 (억 단위 정규화)
      const compactComplexes = complexList.map((c, idx) => {
        const code = String(c.code || "");
        const predEntry = predictionsByCode[code] || null;
        const primaryType = predEntry && predEntry.types && predEntry.types.length ? predEntry.types[0] : null;
        return {
          rank_order: idx + 1,
          code,
          name: c.name || "",
          address: c.address || "",
          age_years: c.age_years || "",
          households: c.households || 0,
          gli_score: c.gli_score || 0,
          custom_score: c.custom_score || 0,
          living_score: c.living_score || 0,
          transport_score: c.transport_score || 0,
          infra_score: c.infra_score || 0,
          edu_score: c.edu_score || 0,
          moving_time_kor: c.moving_time_kor || "",
          matched_areas: c.matched_areas || [],
          gli_prediction_summary: primaryType
            ? {
                pyung_type: primaryType.pyung_type,
                latest_eok: primaryType.latest_eok,
                current: primaryType.current,
                optimistic: primaryType.optimistic,
                pessimistic: primaryType.pessimistic,
              }
            : null,
        };
      });

      const realReportSystemPrompt = [
        `당신은 대한민국 부동산 정량 데이터 플랫폼 '리얼랭커스(RealRankus)'의 정량 리포트 작성 엔진입니다.`,
        `고객의 생애주기, 예산, 선호 입지 및 추천 아파트 TOP 10 정량 데이터를 바탕으로 맞춤형 부동산 추천 리포트 텍스트를 JSON 형식으로 작성합니다.`,
        ``,
        `[절대 준수 규칙]`,
        `1. 모든 가격은 반드시 제공된 '억' 단위 숫자를 그대로 사용하고, 리얼랭커스 가격예측(현재/기본, 상승장, 하락장 예측가 및 예상 도달 날짜)을 임의로 변경하지 마십시오. 시나리오 명칭은 '낙관/비관' 대신 '상승장/하락장'으로 표기하십시오.`,
        `2. 품격 있고 정중한 컨설팅 권고체('~하는 것이 필요합니다', '~을 권장드립니다', '~을 검토해 보시기 바랍니다')를 사용하십시오. 명령조나 강압적 표현은 금지합니다.`,
        `3. 중앙점(·), 'AI', '인공지능', 'Gemini', '수석 애널리스트', '수석 컨설턴트', '전문가 제언' 같은 가상 직함·페르소나 표현 및 내부 영문 변수명을 절대 사용하지 마십시오.`,
        `4. 각 단지별 분석(analysis)은 반드시 기존 리포트 포맷인 '헤드라인|||스토리 본문|||<ul><li>장점1</li><li>장점2</li><li>장점3</li></ul>|||<ul><li>고려할점1</li><li>고려할점2</li></ul>' 형식을 정확히 지키고, A4 1페이지 하단 여백이 비어 보이지 않도록 풍성하고 밀도 있게 작성하십시오(스토리 본문 3~4문장으로 입지/통근/주거환경/가격 포지셔닝 해설, 단지의 장점 3~4개 구체적 수치·요소 기반 불릿, 고려할 점 2~3개 현실적 트레이드오프 불릿).`,
        `5. 출력은 오직 순수 JSON 객체 하나만 반환하십시오 (마크다운 코드펜스 없이):`,
        `{"userGuide": "고객 맞춤 종합 컨설팅 노트 (HTML <p> 또는 줄바꿈 포함 4~6문장, 실거래가와 시장 호가의 차이 유의 포함)", "complexAnalyses": [{"code": "검색코드", "name": "아파트명", "analysis": "헤드라인|||스토리|||<ul><li>...</li></ul>|||<ul><li>...</li></ul>"}]}`,
      ].join("\n");

      const model = String(env.GEMINI_MODEL || "gemini-3.8-flash").trim();
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const geminiReqBody = {
        systemInstruction: { parts: [{ text: realReportSystemPrompt }] },
        contents: [
          {
            role: "user",
            parts: [
              {
                text:
                  "아래 고객 정보와 추천 단지 목록을 바탕으로 맞춤형 JSON 리포트를 작성해 주세요.\n\n" +
                  JSON.stringify(
                    {
                      customerName,
                      customerInfo,
                      budgetSummary,
                      complexes: compactComplexes,
                    },
                    null,
                    2
                  ),
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 16384,
          responseMimeType: "application/json",
        },
      };

      let geminiRes;
      if (env.GEMINI_PROXY) {
        const doId = env.GEMINI_PROXY.idFromName("gemini-us-west-v1");
        const stub = env.GEMINI_PROXY.get(doId, { locationHint: "wnam" });
        geminiRes = await stub.fetch("https://gemini-proxy.internal/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ geminiUrl, apiKey, geminiReqBody }),
        });
      } else {
        geminiRes = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify(geminiReqBody),
        });
      }

      if (!geminiRes.ok) {
        const errText = await geminiRes.text();
        return jsonResponse(
          {
            error: "GEMINI_API_ERROR",
            status: geminiRes.status,
            message: `GEMINI_API_ERROR (${geminiRes.status}): ${errText.slice(0, 220)}`,
          },
          502,
          origin
        );
      }

      const rawGemini = await geminiRes.json();
      const textOut =
        (rawGemini.candidates &&
          rawGemini.candidates[0] &&
          rawGemini.candidates[0].content &&
          rawGemini.candidates[0].content.parts &&
          rawGemini.candidates[0].content.parts.map((p) => p.text || "").join("")) ||
        "{}";

      let parsedOut = { userGuide: "", complexAnalyses: [] };
      try {
        const cleaned = textOut.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
        parsedOut = JSON.parse(cleaned);
      } catch {
        parsedOut = { userGuide: textOut, complexAnalyses: [] };
      }

      return jsonResponse(
        {
          ok: true,
          success: true,
          userGuide: parsedOut.userGuide || "",
          complexAnalyses: Array.isArray(parsedOut.complexAnalyses) ? parsedOut.complexAnalyses : [],
          predictionsByCode,
        },
        200,
        origin
      );
    }

    // 3) 요청 파싱 (POST /api/ai-diagnosis)
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "INVALID_JSON" }, 400, origin);
    }

    const mode = ["sell", "buy", "reconstruction", "presale"].includes(body.mode) ? body.mode : "sell";
    const complexCode = String(body.complexCode || "").trim();
    const userInputs = body.userInputs && typeof body.userInputs === "object" ? body.userInputs : {};
    const complexSummary = body.complexSummary && typeof body.complexSummary === "object" ? body.complexSummary : {};
    const comps = Array.isArray(body.comps) ? body.comps.slice(0, 8) : [];
    const bizSummary = body.bizSummary || null;
    const macroSummary = body.macroSummary || null;

    // 4) Private R2에서 대상 단지 + 상위 비교단지(최대 5개) GLI 2.0 예측 JSON 로드 (SSOT)
    const targetPred = await loadPredictionFromR2(env, complexCode);
    const compCodes = comps
      .map((c) => String(c.code || "").trim())
      .filter((code) => code && code !== complexCode)
      .slice(0, 5);

    const compPredList = await Promise.all(
      compCodes.map(async (cCode) => {
        const pj = await loadPredictionFromR2(env, cCode);
        if (!pj) return null;
        const tObj = pick84OrPrimaryType(pj);
        return {
          code: cCode,
          name: pj.complex_name || "",
          dong: pj.dong || "",
          gli_score: pj.complex_info ? pj.complex_info.gli_score : null,
          households: pj.complex_info ? pj.complex_info.household_count : null,
          construction_age: pj.complex_info ? pj.complex_info.construction_age : null,
          scenario: extractCompactScenario(pj, tObj),
        };
      })
    );
    const compScenarios = compPredList.filter(Boolean);

    let dataSource = "r2_gli2";
    let ssotScenario = null;
    let targetComplexInfo = null;
    let predUpdated = null;

    if (targetPred) {
      const pickedType = pickTypeFromPrediction(
        targetPred,
        body.selectedAreaIdx,
        body.selectedExclM2,
        body.selectedAreaLabel
      );
      ssotScenario = extractCompactScenario(targetPred, pickedType);
      targetComplexInfo = targetPred.complex_info || null;
      predUpdated = targetPred.updated || null;
    } else if (body.fallbackPrediction) {
      dataSource = "client_fallback";
      ssotScenario = body.fallbackPrediction;
    } else {
      dataSource = "complex_summary_only";
    }

    // 5) 서버 측 확정 산술 계산
    const computedMetrics = computeDeterministicMetrics(mode, userInputs, ssotScenario, complexSummary);

    // 6) Gemini API 요청 구성 (가격 단위 오인 방지를 위해 모든 비교단지 가격을 억 단위로 정규화)
    const model = String(env.GEMINI_MODEL || "gemini-3.8-flash").trim();
    const useWebSearch =
      mode === "reconstruction" || mode === "presale"
        ? userInputs.useWebSearch !== false
        : Boolean(userInputs.useWebSearch);

    const normalizedComps = comps.map((c) => {
      const tradeMan = num(c.latestTradeMan, 0);
      const tradeEok = tradeMan > 0 ? manToEok(tradeMan) : null;
      return {
        name: c.name || "",
        dong: c.dong || "",
        type: c.type || "",
        households: c.households || 0,
        completion: c.completion || "",
        age_years: c.age || 0,
        gli_score: c.gli_score || 0,
        rank: c.rank || 0,
        latest_trade_eok: tradeEok,
        latest_trade_label: tradeEok !== null ? `${tradeEok}억` : "-",
        price_per_pyung_man: c.pricePerPyung || 0,
        jeonse_ratio_pct: c.jeonseRatio || 0,
      };
    });

    const targetTradeMan = num(complexSummary.latestTradeMan, 0);
    const targetTradeEok = targetTradeMan > 0 ? manToEok(targetTradeMan) : null;

    const userContextPayload = {
      analysis_date: new Date().toISOString().slice(0, 10),
      mode,
      prediction_updated: predUpdated,
      target_complex: {
        name: complexSummary.name || "",
        type: complexSummary.type || "",
        address: complexSummary.address || "",
        households: complexSummary.households || 0,
        completion: complexSummary.completion || "",
        age_years: complexSummary.age || 0,
        gli_score: complexSummary.gli_score || 0,
        rank: complexSummary.rank || 0,
        living_score: complexSummary.living_score || 0,
        infra_score: complexSummary.infra_score || 0,
        edu_score: complexSummary.edu_score || 0,
        transport_score: complexSummary.transport_score || 0,
        latest_trade_eok: targetTradeEok,
        latest_trade_label: targetTradeEok !== null ? `${targetTradeEok}억` : "-",
        price_per_pyung_man: complexSummary.pricePerPyung || 0,
        jeonse_ratio_pct: complexSummary.jeonseRatio || 0,
        area_info: complexSummary.areaInfo || "",
        sales_info: complexSummary.salesInfo || "",
      },
      gli_prediction_scenario: ssotScenario,
      precomputed_financials: computedMetrics,
      user_inputs: userInputs,
      comparable_complexes: normalizedComps,
      comparable_gli_scenarios: compScenarios,
      regional_supply_biz: bizSummary,
      macro_indicators: macroSummary,
    };

    const geminiReqBody = {
      systemInstruction: {
        parts: [{ text: buildSystemPrompt(mode, userInputs.action, useWebSearch) }],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text:
                "아래 리얼랭커스 정량 데이터와 사용자 입력 조건을 바탕으로 컨설팅 리포트를 작성해 주세요." +
                (useWebSearch
                  ? `\n(필수: 모든 핵심 수치는 제공된 리얼랭커스 데이터를 무조건 1순위 기준으로 사용하고, '${complexSummary.address || ""} ${complexSummary.name || ""}'의 최신 지역 호재, 교통/개발 뉴스, 정비사업 동향을 폭넓게 검색해 본문을 풍성하게 반영하되, 본문에 타 부동산 플랫폼명을 출처로 직접 언급하지 마세요.)`
                  : "") +
                "\n\n```json\n" +
                JSON.stringify(userContextPayload, null, 2) +
                "\n```",
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 16384,
      },
    };

    if (useWebSearch) {
      geminiReqBody.tools = [{ google_search: {} }];
    }

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:streamGenerateContent?alt=sse`;

    // 한국 접속 시 Cloudflare가 홍콩(HKG) PoP로 라우팅되어 Gemini API가 400(지역 미지원)을 반환하는 문제 해결:
    // US West(wnam)에 고정된 Durable Object(GeminiProxyDO)를 통해 Gemini API 호출
    let geminiRes;
    if (env.GEMINI_PROXY) {
      const doId = env.GEMINI_PROXY.idFromName("gemini-us-west-v1");
      const stub = env.GEMINI_PROXY.get(doId, { locationHint: "wnam" });
      geminiRes = await stub.fetch("https://gemini-proxy.internal/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          geminiUrl,
          apiKey,
          geminiReqBody,
        }),
      });
    } else {
      geminiRes = await fetch(geminiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(geminiReqBody),
      });
    }

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error(
        JSON.stringify({
          event: "gemini_api_error",
          status: geminiRes.status,
          body: errText.slice(0, 500),
        })
      );
      return jsonResponse(
        {
          error: "GEMINI_API_ERROR",
          status: geminiRes.status,
          message: `GEMINI_API_ERROR (${geminiRes.status}): ${errText.slice(0, 220)}`,
          detail: errText.slice(0, 300),
        },
        502,
        origin
      );
    }

    // 7) SSE 스트리밍 응답 릴레이
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const stream = new ReadableStream({
      async start(controller) {
        try {
          // 첫 이벤트: 확정 메타/산술/SSOT 시나리오 전송
          controller.enqueue(
            encoder.encode(
              sseEncode("meta", {
                ok: true,
                model,
                mode,
                dataSource,
                predUpdated,
                groundingEnabled: useWebSearch,
                ssotScenario,
                computedMetrics,
                compScenariosCount: compScenarios.length,
              })
            )
          );

          const reader = geminiRes.body.getReader();
          let buffer = "";
          const groundingSources = [];
          const seenUrls = new Set();

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() || "";

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed.startsWith("data:")) continue;
              const rawJson = trimmed.slice(5).trim();
              if (!rawJson || rawJson === "[DONE]") continue;

              let parsed;
              try {
                parsed = JSON.parse(rawJson);
              } catch {
                continue;
              }

              const candidates = parsed.candidates || [];
              for (const cand of candidates) {
                const parts = (cand.content && cand.content.parts) || [];
                for (const part of parts) {
                  if (typeof part.text === "string" && part.text.length > 0) {
                    controller.enqueue(encoder.encode(sseEncode("chunk", { text: part.text })));
                  }
                }
                const chunks =
                  cand.groundingMetadata && Array.isArray(cand.groundingMetadata.groundingChunks)
                    ? cand.groundingMetadata.groundingChunks
                    : [];
                for (const ch of chunks) {
                  const web = ch && ch.web;
                  if (web && web.uri && !seenUrls.has(web.uri)) {
                    if (!isAllowedDisplaySource(web.title, web.uri)) continue;
                    seenUrls.add(web.uri);
                    groundingSources.push({
                      title: web.title || web.uri,
                      uri: web.uri,
                    });
                  }
                }
              }
            }
          }

          if (groundingSources.length > 0) {
            controller.enqueue(encoder.encode(sseEncode("sources", { sources: groundingSources.slice(0, 8) })));
          }
          controller.enqueue(encoder.encode(sseEncode("done", { ok: true })));
        } catch (err) {
          controller.enqueue(
            encoder.encode(sseEncode("error", { message: err.message || "STREAM_ERROR" }))
          );
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-store",
        Connection: "keep-alive",
        ...corsHeaders(origin),
      },
    });
  },
};

// =========================================================================
// [B2B 분양성 검토 AI 최종 평가 요약] POST /api/b2b-feasibility-summary
// =========================================================================
const B2B_SUMMARY_SCHEMA = {
  type: "OBJECT",
  properties: {
    headline: { type: "STRING", description: "임원 보고용 분양성 종합 1줄 총평 (45자 이내, 가운데 점 사용 금지)" },
    verdictTag: { type: "STRING", description: "핵심 판정 키워드 (예: 적극 검토, 조건부 검토, 보수적 접근, 진입 신중)" },
    strengths: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "데이터 근거 기반 핵심 기회/강점 요인 2~3개 (각 55자 이내, 가운데 점 사용 금지)"
    },
    risks: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "데이터 근거 기반 주요 리스크/주의 요인 2~3개 (각 55자 이내, 가운데 점 사용 금지)"
    },
    strategy: { type: "STRING", description: "분양가 포지셔닝, 상품 평형, 분양 타이밍 관점의 실무 전략 제언 (100자 이내, 가운데 점 사용 금지)" }
  },
  required: ["headline", "verdictTag", "strengths", "risks", "strategy"]
};

async function b2bSha256Hex(text) {
  const buf = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function handleB2BFeasibilitySummary(request, env, origin) {
  const tenant = String(request.headers.get("X-B2B-Tenant") || "").trim().toLowerCase();
  const email = String(request.headers.get("X-B2B-Email") || "").trim().toLowerCase();
  if (!["doosanenc", "ktestate"].includes(tenant) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ ok: false, error: "B2B_AUTH_REQUIRED" }, 401, origin);
  }

  const apiKey = String(env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return jsonResponse({ ok: false, error: "GEMINI_API_KEY_NOT_CONFIGURED" }, 500, origin);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "INVALID_JSON" }, 400, origin);
  }

  if (!body || !body.regionName || !body.metricsSummary) {
    return jsonResponse({ ok: false, error: "MISSING_FIELDS" }, 400, origin);
  }

  const modelId = env.GEMINI_MODEL || "gemini-3.8-flash";
  const cacheHash = await b2bSha256Hex(JSON.stringify({
    v: 3,
    link: body.link,
    dataMonth: body.dataMonth,
    totalScore: Number(body.totalScore).toFixed(2),
    regPenaltyPct: body.regPenaltyPct,
    appliedSettings: body.appliedSettings || null,
    metricsSummary: body.metricsSummary,
    addonSummary: body.addonSummary || null
  }));
  const r2Key = `b2b_feasibility_cache/${cacheHash}.json`;

  // R2 캐시 조회 (forceRefresh가 아닌 경우)
  if (env.PRED_BUCKET && !body.forceRefresh) {
    try {
      const obj = await env.PRED_BUCKET.get(r2Key);
      if (obj) {
        const cached = await obj.json();
        if (cached && cached.summary) {
          return jsonResponse({ ok: true, cached: true, model: cached.model || modelId, summary: cached.summary }, 200, origin);
        }
      }
    } catch {}
  }

  const prompt = [
    "당신은 대한민국 대형 건설사 분양팀/개발사업부의 수석 부동산 시장 분석가입니다.",
    "아래 제공된 정량 데이터와 사용자가 설정한 가중치/세부기준만을 근거로 해당 지역의 아파트 신규 분양 사업성(분양성)을 냉철하고 객관적으로 평가하세요.",
    "규칙: 1) 제공되지 않은 수치를 절대 추측하거나 생성하지 마세요. 2) 텍스트에 가운데 점(·) 문자를 절대 사용하지 마세요. 3) 사용자가 높은 비중을 둔 지표나 변경한 세부기준(예: 공급 평가기간, 적정공급 계수, 비활성화 지표)을 평가 관점에 적극 반영하세요.",
    "",
    `[분석 대상] ${body.regionName} (기준: ${body.dataMonth || "최신"}, 모델: ${body.isCustomModel ? "사용자 커스텀 설정" : "표준 분양성 모델"})`,
    `[종합 결과] ${Number(body.totalScore).toFixed(1)}점 (${body.grade}), ${Number(body.regPenaltyPct) > 0 ? (`규제 감점 -${body.regPenaltyPct}% 적용`) : "규제 감점 미적용(참고지표)"} (${(body.activeRegs || []).join(", ") || "비규제"})`,
    body.appliedSettings ? `[적용된 상세 설정]\n${JSON.stringify(body.appliedSettings, null, 2)}` : "",
    "[세부 지표 요약]",
    JSON.stringify(body.metricsSummary, null, 2),
    body.addonSummary ? "[월간 확장 고도화 지표 (입지 가치 기반 적정 분양 가이드라인, 법정동별 미분양 리스크, 광역 생활권 공급 전이, 경쟁 분양예정 단지, 급지 구조 - 주의: 'GLI'라는 약어는 절대 쓰지 말고 '입지점수' 또는 '입지 가치'로 표기하세요)]\n" + JSON.stringify(body.addonSummary, null, 2) : "",
    "",
    "위 데이터와 상세 설정(확장 고도화 지표 포함)을 바탕으로 경영진과 분양팀이 즉시 의사결정에 활용할 수 있는 간결한 한국어 JSON 요약을 작성하세요."
  ].filter(Boolean).join("\n");

  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent`;
  const geminiReqBody = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.25,
      maxOutputTokens: 4096,
      thinkingConfig: { thinkingLevel: "low" },
      responseMimeType: "application/json",
      responseSchema: B2B_SUMMARY_SCHEMA
    }
  };

  try {
    let geminiRes;
    if (env.GEMINI_PROXY) {
      const doId = env.GEMINI_PROXY.idFromName("gemini-us-west-v1");
      const stub = env.GEMINI_PROXY.get(doId, { locationHint: "wnam" });
      geminiRes = await stub.fetch("https://gemini-proxy.internal/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ geminiUrl, apiKey, geminiReqBody })
      });
    } else {
      geminiRes = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(geminiReqBody)
      });
    }

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return jsonResponse({ ok: false, error: "GEMINI_API_ERROR", detail: errText.slice(0, 300) }, 502, origin);
    }

    const data = await geminiRes.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const summary = JSON.parse(rawText);

    if (env.PRED_BUCKET) {
      await env.PRED_BUCKET.put(r2Key, JSON.stringify({
        model: modelId,
        createdAt: new Date().toISOString(),
        regionName: body.regionName,
        summary
      }), { httpMetadata: { contentType: "application/json; charset=utf-8" } }).catch(() => {});
    }

    return jsonResponse({ ok: true, cached: false, model: modelId, summary }, 200, origin);
  } catch (err) {
    return jsonResponse({ ok: false, error: "AI_GENERATION_FAILED", detail: err.message || String(err) }, 500, origin);
  }
}

// =========================================================================
// [분양성 검토 PDF 심층 리포트 AI 생성] POST /api/b2b-pdf-report
// =========================================================================
const B2B_CARD_DETAIL_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING", description: "해당 지표 핵심 진단 1문장 (55자 이내)" },
    detailParagraph: { type: "STRING", description: "제공된 수치와 추이를 근거로 한 심층 분석 문단 (180~260자, 3~4문장)" },
    keyPoints: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "핵심 데이터 근거 및 체크포인트 3개 (각 65자 이내)"
    },
    implication: { type: "STRING", description: "신규 분양 사업성 및 전략 관점의 실무 시사점 (90~130자)" }
  },
  required: ["summary", "detailParagraph", "keyPoints", "implication"]
};

function makeB2BCardDetailSchema(topicDesc) {
  return {
    type: "OBJECT",
    description: topicDesc,
    properties: B2B_CARD_DETAIL_SCHEMA.properties,
    required: B2B_CARD_DETAIL_SCHEMA.required
  };
}

const B2B_PDF_REPORT_SCHEMA = {
  type: "OBJECT",
  properties: {
    executiveDetail: {
      type: "OBJECT",
      properties: {
        marketOverview: { type: "STRING", description: "해당 지역 부동산 시장 전반(인구, 가격, 거래, 수급, 평단가, 노후도, 규제)에 대한 현황 진단 (220~300자)" },
        feasibilityJudgment: { type: "STRING", description: "현재 적용된 가중치와 세부기준에 따른 분양성 종합 판단 및 핵심 근거 (220~300자)" },
        actionPlan: { type: "STRING", description: "적정 분양가 포지셔닝, 주력 평형 구성, 분양 시기 및 리스크 대응 실행 전략 (220~300자)" }
      },
      required: ["marketOverview", "feasibilityJudgment", "actionPlan"]
    },
    cardAnalyses: {
      type: "OBJECT",
      properties: {
        pop: makeB2BCardDetailSchema("인구/세대 카드 전용 분석: 총인구, 선택기간 인구증감률 기반 실수요만 분석. 주택노후도/평단가 금지"),
        sales_rate: makeB2BCardDetailSchema("매매/전세 카드 전용 분석: 매매모멘텀 및 전세모멘텀(구간상승률, 흐름, 점수)만 분석. 주택노후도 분석 절대 금지"),
        PIRBP: makeB2BCardDetailSchema("PIR / K-HAI 카드 전용 분석: PIR(소득대비 주택가격비율)과 K-HAI(주택구입잠재력지수) 및 1년대비 변화만 분석. 평단가 분석 절대 금지"),
        deal: makeB2BCardDetailSchema("거래량 카드 전용 분석: 당월 거래량, 장기평균, 평균대비 비율 및 시장 유동성만 분석"),
        enter_volume: makeB2BCardDetailSchema("공급물량 카드 전용 분석: 적정공급 대비 평가공급 물량, 과잉/부족 여부 및 입주 충격만 분석"),
        non_sales: makeB2BCardDetailSchema("미분양 카드 전용 분석: 당월 미분양, 6개월 평균, 연속 증감 추이와 청약 리스크만 분석"),
        rent_ratio: makeB2BCardDetailSchema("전세가율 추이 카드 전용 분석: 10년 평균 전세가율 대비 당월 전세가율과 실수요 지지력/갭투자 여건만 분석"),
        aptrank: makeB2BCardDetailSchema("아파트 입지평가 TOP 7 카드 전용 분석: 지역 내 핵심 단지의 주거/교통/인프라/교육 입지 경쟁력과 신축 분양 선호도만 분석"),
        kb_index: makeB2BCardDetailSchema("KB부동산 매매/전세 지수 카드 전용 분석: 매매 및 전세 가격 지수 추이와 중장기 가격 사이클 관점만 분석. 규제현황 분석 절대 금지"),
        gli_fs: makeB2BCardDetailSchema("적정 분양가 가이드라인 & 동별 리스크 카드 전용 분석: 입지점수(입지 가치) 기반 적정 분양가 가이드라인, 가치 대비 괴리도, 예상 미분양 리스크 확률, 급지 포지션, 법정동별 차별화 전략만 분석. 'GLI' 약어 사용 금지"),
        spillover_expected: makeB2BCardDetailSchema("광역 공급 전이 & 경쟁 분양예정 단지 카드 전용 분석: 반경 12km 인접 시군구 합산 공급 압력, 자체 대비 전이 폭, 직접 경쟁 분양예정 단지명/세대수 기반 청약 분산 리스크만 분석")
      },
      required: ["pop", "sales_rate", "PIRBP", "deal", "enter_volume", "non_sales", "rent_ratio", "aptrank", "kb_index"]
    }
  },
  required: ["executiveDetail", "cardAnalyses"]
};

async function handleB2BPdfReport(request, env, origin) {
  const tenant = String(request.headers.get("X-B2B-Tenant") || "").trim().toLowerCase();
  const email = String(request.headers.get("X-B2B-Email") || "").trim().toLowerCase();
  if (!["doosanenc", "ktestate"].includes(tenant) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ ok: false, error: "B2B_AUTH_REQUIRED" }, 401, origin);
  }

  const apiKey = String(env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return jsonResponse({ ok: false, error: "GEMINI_API_KEY_NOT_CONFIGURED" }, 500, origin);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: "INVALID_JSON" }, 400, origin);
  }

  if (!body || !body.regionName || !body.metricsSummary) {
    return jsonResponse({ ok: false, error: "MISSING_FIELDS" }, 400, origin);
  }

  const modelId = env.GEMINI_MODEL || "gemini-3.8-flash";
  const cacheHash = await b2bSha256Hex(JSON.stringify({
    v: 3,
    link: body.link,
    dataMonth: body.dataMonth,
    totalScore: Number(body.totalScore).toFixed(2),
    regPenaltyPct: body.regPenaltyPct,
    appliedSettings: body.appliedSettings || null,
    metricsSummary: body.metricsSummary,
    addonSummary: body.addonSummary || null
  }));
  const r2Key = `b2b_pdf_report_cache/${cacheHash}.json`;

  if (env.PRED_BUCKET && !body.forceRefresh) {
    try {
      const obj = await env.PRED_BUCKET.get(r2Key);
      if (obj) {
        const cached = await obj.json();
        if (cached && cached.report) {
          return jsonResponse({ ok: true, cached: true, model: cached.model || modelId, report: cached.report }, 200, origin);
        }
      }
    } catch {}
  }

  const prompt = [
    "당신은 대한민국 대형 건설사 분양팀/개발사업부의 수석 부동산 시장 분석가입니다.",
    "임원 보고용 PDF 분양성 검토 리포트에 들어갈 [종합 심층 의견]과 [9개 카드별 매우 상세한 전문 분석 텍스트]를 작성하세요.",
    "필수 규칙:",
    "1) 반드시 아래 제공된 정량 데이터와 사용자가 설정한 가중치/세부기준만 근거로 작성하고, 없는 수치를 절대 추측하거나 꾸며내지 마세요.",
    "2) 모든 텍스트에 가운데 점(·) 문자를 절대 사용하지 마세요.",
    "3) 각 카드 분석은 단순 수치 나열이 아니라 분양 사업성 관점(청약 수요, 분양가 저항선, 입주 충격, 교체수요, 미분양 위험 등)에서 전문적으로 서술하세요.",
    "4) 사용자가 높은 비중을 둔 지표나 변경한 세부기준을 종합 판단과 카드별 시사점에 적극 반영하세요.",
    "5) [매우 중요 - 키 매핑 엄수] cardAnalyses의 각 키는 반드시 아래 지정된 지표만 분석하세요. 다른 지표(주택노후도, 평단가, 규제현황 등)의 내용을 섞거나 잘못 배치하지 마세요:",
    "   - pop: 오직 [인구] 데이터(총인구, 증감률)만 분석",
    "   - sales_rate: 오직 [매매모멘텀]과 [전세모멘텀] 데이터만 분석 (주택노후도 내용 절대 금지)",
    "   - PIRBP: 오직 [PIR_KHAI] 데이터(PIR, K-HAI)만 분석 (평단가 내용 절대 금지)",
    "   - deal: 오직 [거래량] 데이터만 분석",
    "   - enter_volume: 오직 [공급물량] 데이터만 분석",
    "   - non_sales: 오직 [미분양] 데이터만 분석",
    "   - rent_ratio: 오직 [전세가율] 데이터만 분석",
    "   - aptrank: 지역 내 핵심 아파트 입지 경쟁력(주거/교통/인프라/교육) 관점만 분석",
    "   - kb_index: 오직 KB부동산 매매/전세 지수 및 가격 흐름 관점만 분석 (규제현황 내용 절대 금지)",
    "   - gli_fs: 오직 addonSummary.gliFs와 cityClass(적정 분양가 가이드라인, 법정동별 괴리도/미분양 리스크, 급지 구조)만 분석하며 'GLI'라는 약어는 절대 사용하지 말고 '입지점수'로 표기",
    "   - spillover_expected: 오직 addonSummary.spillover와 expectedSupply(광역 12km 생활권 합산 공급, 경쟁 분양예정 단지)만 분석",
    "",
    `[분석 대상] ${body.regionName} (기준: ${body.dataMonth || "최신"}, 모델: ${body.modelLabel || "표준 분양성 모델"})`,
    `[종합 결과] ${Number(body.totalScore).toFixed(1)}점 (${body.grade}), ${Number(body.regPenaltyPct) > 0 ? (`규제 감점 -${body.regPenaltyPct}% 적용`) : "규제 감점 미적용(참고지표)"} (${(body.activeRegs || []).join(", ") || "비규제"})`,
    body.appliedSettings ? `[적용된 상세 설정]\n${JSON.stringify(body.appliedSettings, null, 2)}` : "",
    "[9개 영역 정량 데이터 요약]",
    JSON.stringify(body.metricsSummary, null, 2),
    body.addonSummary ? "[월간 확장 고도화 데이터 (gliFs, cityClass, spillover, expectedSupply)]\n" + JSON.stringify(body.addonSummary, null, 2) : "",
    "",
    "위 데이터를 바탕으로 경영진 보고서 수준의 한국어 JSON 리포트를 작성하세요."
  ].filter(Boolean).join("\n");

  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent`;
  const geminiReqBody = {
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.25,
      maxOutputTokens: 8192,
      thinkingConfig: { thinkingLevel: "low" },
      responseMimeType: "application/json",
      responseSchema: B2B_PDF_REPORT_SCHEMA
    }
  };

  try {
    let geminiRes;
    if (env.GEMINI_PROXY) {
      const doId = env.GEMINI_PROXY.idFromName("gemini-us-west-v1");
      const stub = env.GEMINI_PROXY.get(doId, { locationHint: "wnam" });
      geminiRes = await stub.fetch("https://gemini-proxy.internal/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ geminiUrl, apiKey, geminiReqBody })
      });
    } else {
      geminiRes = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(geminiReqBody)
      });
    }

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      return jsonResponse({ ok: false, error: "GEMINI_API_ERROR", detail: errText.slice(0, 300) }, 502, origin);
    }

    const data = await geminiRes.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const report = JSON.parse(rawText);

    if (env.PRED_BUCKET) {
      await env.PRED_BUCKET.put(r2Key, JSON.stringify({
        model: modelId,
        createdAt: new Date().toISOString(),
        regionName: body.regionName,
        report
      }), { httpMetadata: { contentType: "application/json; charset=utf-8" } }).catch(() => {});
    }

    return jsonResponse({ ok: true, cached: false, model: modelId, report }, 200, origin);
  } catch (err) {
    return jsonResponse({ ok: false, error: "PDF_REPORT_GENERATION_FAILED", detail: err.message || String(err) }, 500, origin);
  }
}

export class GeminiProxyDO {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/ping") {
      const traceRes = await fetch("https://www.cloudflare.com/cdn-cgi/trace");
      const traceText = await traceRes.text();
      const coloMatch = traceText.match(/colo=([A-Z]+)/);
      return new Response(JSON.stringify({ ok: true, colo: coloMatch ? coloMatch[1] : "unknown" }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    const { geminiUrl, apiKey, geminiReqBody } = await request.json();
    const res = await fetch(geminiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(geminiReqBody),
    });

    return new Response(res.body, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") || "text/event-stream; charset=utf-8",
      },
    });
  }
}
