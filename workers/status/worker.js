// RealRankus 서비스 상태 Worker
// offline.html이 도메인(realrankus.com)에 접속할 수 없을 때 점검/장애 안내를 읽어가는 엔드포인트입니다.
// 상태 원본은 환경 변수 STATUS_JSON 이며, 형식이 잘못되면 500을 반환해 클라이언트가 GitHub raw(status.json)로 폴백하게 합니다.

const STATES = ["ok", "maintenance", "incident"];

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function text(value) {
  return typeof value === "string" ? value.trim().slice(0, 300) : "";
}

function normalize(raw) {
  if (!raw || typeof raw !== "object" || !STATES.includes(raw.state)) return null;
  const until = text(raw.until);
  const link = text(raw.link);
  return {
    state: raw.state,
    message_ko: text(raw.message_ko),
    message_en: text(raw.message_en),
    until: until && !Number.isNaN(Date.parse(until)) ? until : "",
    link: link.startsWith("https://") ? link : "",
  };
}

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": status === 200 ? "public, max-age=30" : "no-store",
      "X-Source": "worker",
    },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
    if (request.method !== "GET" && request.method !== "HEAD") {
      return json({ error: "Method Not Allowed" }, 405);
    }

    let status;
    try {
      status = env.STATUS_JSON ? normalize(JSON.parse(env.STATUS_JSON)) : { state: "ok" };
    } catch (err) {
      status = null;
    }
    if (!status) return json({ error: "Invalid STATUS_JSON" }, 500);

    return json(status, 200);
  },
};
