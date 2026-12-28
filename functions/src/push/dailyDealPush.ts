import * as crypto from 'crypto';
import * as admin from 'firebase-admin';
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';

if (admin.apps.length === 0) {
  admin.initializeApp({
    databaseURL: 'https://aptrank-cc61b-default-rtdb.firebaseio.com',
  });
}

const ADMIN_ALLOWED_EMAILS = new Set([
  'aptranking@gmail.com',
  'anitooni@gmail.com',
  'anitooni82@naver.com',
]);

const ADMIN_ALLOWED_UIDS = new Set([
  'HbfdqhikSZfwzW44MO7Mzng8Fsi2',
]);

const CONFIG_COLLECTION = 'app_config';
const CONFIG_DOC_ID = 'daily_deal_push';

export interface DailyDealPushConfig {
  autoPushEnabled: boolean;
  scheduleEnabled: boolean;
  scheduleTimeKst: string; // "HH:MM" (KST)
  deliveryMode: 'night_queue_only' | 'always_schedule';
  lastFlushedDateKst: string; // "YYYY-MM-DD"
}

const DEFAULT_DAILY_PUSH_CONFIG: DailyDealPushConfig = {
  autoPushEnabled: false,
  scheduleEnabled: false, // 기본 OFF (어드민 푸시 알림 센터에서 활성화 및 시간 설정)
  scheduleTimeKst: '08:30',
  deliveryMode: 'night_queue_only',
  lastFlushedDateKst: '',
};

export interface DailyDealInput {
  dealKey: string;
  complexCode: string;
  complexName: string;
  regionKey: string;
  regionName?: string;
  areaLabel: string;
  py?: string;
  excluM2?: number;
  priceMan: number;
  date: string;
  floor?: number;
  dealType?: string;
  kind?: string;
  isNewHigh?: boolean;
  isNewLow?: boolean;
}

interface IngestDailyDealsPayload {
  runDate?: string;
  baseMonth?: string;
  deals?: DailyDealInput[];
}

function assertAdmin(request: { auth?: { uid?: string; token?: { email?: string } } }) {
  const uid = String(request.auth?.uid || '').trim();
  const email = String(request.auth?.token?.email || '').trim().toLowerCase();
  if (!uid && !email) {
    throw new HttpsError('unauthenticated', '관리자 로그인이 필요합니다.');
  }
  if (!ADMIN_ALLOWED_UIDS.has(uid) && !ADMIN_ALLOWED_EMAILS.has(email)) {
    throw new HttpsError('permission-denied', '푸시 관리 권한이 없습니다.');
  }
  return { uid, email };
}

function verifyBearerSecret(authHeader: string | undefined): boolean {
  const expected = String(process.env.DAILY_DEAL_PUSH_SECRET || '').trim();
  if (!expected) return false;
  const raw = String(authHeader || '').trim();
  if (!raw.toLowerCase().startsWith('bearer ')) return false;
  const provided = raw.slice(7).trim();
  if (provided.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));
  } catch {
    return false;
  }
}

function getKstNowParts(): { dateStr: string; hour: number; minute: number; totalMinutes: number } {
  const kstMs = Date.now() + 9 * 60 * 60 * 1000;
  const d = new Date(kstMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  return {
    dateStr: `${y}-${m}-${day}`,
    hour,
    minute,
    totalMinutes: hour * 60 + minute,
  };
}

function parseScheduleMinutes(timeStr: string): number | null {
  const m = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function isKstNightHours(): boolean {
  const { hour } = getKstNowParts();
  return hour >= 21 || hour < 8;
}

async function loadDailyDealPushConfig(db: admin.firestore.Firestore): Promise<DailyDealPushConfig> {
  try {
    const snap = await db.collection(CONFIG_COLLECTION).doc(CONFIG_DOC_ID).get();
    if (!snap.exists) return { ...DEFAULT_DAILY_PUSH_CONFIG };
    const d = snap.data() || {};
    const scheduleTimeKst =
      typeof d.scheduleTimeKst === 'string' && parseScheduleMinutes(d.scheduleTimeKst) !== null
        ? d.scheduleTimeKst.trim()
        : DEFAULT_DAILY_PUSH_CONFIG.scheduleTimeKst;
    const deliveryMode = d.deliveryMode === 'always_schedule' ? 'always_schedule' : 'night_queue_only';
    return {
      autoPushEnabled: Boolean(d.autoPushEnabled),
      scheduleEnabled: Boolean(d.scheduleEnabled),
      scheduleTimeKst,
      deliveryMode,
      lastFlushedDateKst: String(d.lastFlushedDateKst || '').trim(),
    };
  } catch (err) {
    console.warn('[dailyDealPush] Failed to read app_config/daily_deal_push, falling back to OFF:', err);
    return { ...DEFAULT_DAILY_PUSH_CONFIG };
  }
}

function formatPriceEok(priceMan: number): string {
  const eok = Math.round(Number(priceMan || 0) / 100) / 100;
  return `${eok.toFixed(2)}억`;
}

function formatShortDate(dateStr: string): string {
  const s = String(dateStr || '').trim();
  return s.length >= 10 ? s.slice(2).replace(/-/g, '.') : s;
}

function buildDealPushMessage(deals: DailyDealInput[]): { title: string; body: string; url: string } {
  const sorted = [...deals].sort(
    (a, b) => (b.date || '').localeCompare(a.date || '') || (b.priceMan || 0) - (a.priceMan || 0)
  );
  const primary = sorted[0];
  const pyText = primary.py ? `${primary.py}평` : String(primary.areaLabel || '').split('(')[0];
  const excluText = primary.excluM2 ? `(${Number(primary.excluM2).toFixed(1)}㎡)` : '';
  const floorText = primary.floor ? ` ${primary.floor}층` : '';
  const priceText = formatPriceEok(primary.priceMan);
  const dateText = formatShortDate(primary.date);
  const kindTag = primary.kind === '분양권' ? ' [분양권]' : '';

  const baseUrl = primary.regionKey
    ? `https://www.realrankus.com/?reg=${encodeURIComponent(primary.regionKey)}&code=${encodeURIComponent(primary.complexCode)}`
    : 'https://www.realrankus.com';

  if (sorted.length === 1) {
    return {
      title: `[관심단지 실거래] ${primary.complexName}${kindTag}`,
      body: `${pyText}${excluText} ${priceText}${floorText} (${dateText})`,
      url: baseUrl,
    };
  }

  const uniqueComplexes = Array.from(new Set(sorted.map((d) => d.complexName).filter(Boolean)));
  const titleSuffix = uniqueComplexes.length > 1 ? ` 외 ${uniqueComplexes.length - 1}곳` : ` (${sorted.length}건)`;
  return {
    title: `[관심단지 실거래] ${primary.complexName}${titleSuffix}`,
    body: `${primary.complexName} ${pyText} ${priceText}${floorText} 등 신규 실거래 ${sorted.length}건이 등록되었습니다.`,
    url: baseUrl,
  };
}

function buildHighPriorityPlatformConfigs(): {
  android: admin.messaging.AndroidConfig;
  apns: admin.messaging.ApnsConfig;
} {
  return {
    android: {
      priority: 'high',
      notification: {
        channelId: 'realrankus_push_high',
        sound: 'default',
        defaultSound: true,
        defaultVibrateTimings: true,
        priority: 'max',
        visibility: 'public',
      },
    },
    apns: {
      headers: {
        'apns-priority': '10',
      },
      payload: {
        aps: {
          sound: 'default',
          badge: 1,
        },
      },
    },
  };
}

async function sendMulticastAndClean(
  targets: Array<{ ref: admin.firestore.DocumentReference; token: string }>,
  title: string,
  body: string,
  url: string,
  category: string
): Promise<{ sentCount: number; failureCount: number; cleanedTokens: number }> {
  if (targets.length === 0) {
    return { sentCount: 0, failureCount: 0, cleanedTokens: 0 };
  }
  const platformConfigs = buildHighPriorityPlatformConfigs();
  let sentCount = 0;
  let failureCount = 0;
  let cleanedTokens = 0;

  for (let i = 0; i < targets.length; i += 500) {
    const batch = targets.slice(i, i + 500);
    const response = await admin.messaging().sendEachForMulticast({
      tokens: batch.map((b) => b.token),
      notification: { title, body },
      data: { title, body, url, URL: url, category, priorityMode: 'high' },
      android: platformConfigs.android,
      apns: platformConfigs.apns,
    });

    sentCount += response.successCount;
    failureCount += response.failureCount;

    const deletes: Promise<any>[] = [];
    response.responses.forEach((r, idx) => {
      if (!r.success) {
        const code = r.error?.code || '';
        if (
          code === 'messaging/registration-token-not-registered' ||
          code === 'messaging/invalid-registration-token'
        ) {
          cleanedTokens += 1;
          deletes.push(batch[idx].ref.delete().catch(() => undefined));
        }
      }
    });
    if (deletes.length > 0) {
      await Promise.all(deletes);
    }
  }

  return { sentCount, failureCount, cleanedTokens };
}

async function executePendingFavoriteFlush(
  db: admin.firestore.Firestore,
  sentBy: string
): Promise<{ processed: number; sentCount: number; failureCount: number; cleanedTokens: number }> {
  const pendingSnap = await db
    .collection('pending_favorite_pushes')
    .where('status', '==', 'pending')
    .limit(400)
    .get();

  if (pendingSnap.empty) {
    return { processed: 0, sentCount: 0, failureCount: 0, cleanedTokens: 0 };
  }

  const uids = Array.from(
    new Set(pendingSnap.docs.map((doc) => String(doc.data()?.uid || '').trim()).filter(Boolean))
  );
  const tokensByUid = new Map<string, Array<{ ref: admin.firestore.DocumentReference; token: string }>>();

  for (let i = 0; i < uids.length; i += 30) {
    const chunk = uids.slice(i, i + 30);
    const tokSnap = await db
      .collection('fcm_tokens')
      .where('uid', 'in', chunk)
      .where('masterEnabled', '==', true)
      .get();

    tokSnap.forEach((doc) => {
      const d = doc.data() || {};
      const uid = String(d.uid || '').trim();
      const token = String(d.token || '').trim();
      const prefs = (d.prefs || {}) as Record<string, boolean>;
      if (!uid || !token || prefs.favorite_alert === false) return;
      const list = tokensByUid.get(uid) || [];
      list.push({ ref: doc.ref, token });
      tokensByUid.set(uid, list);
    });
  }

  let totalSent = 0;
  let totalFailed = 0;
  let totalCleaned = 0;

  for (const doc of pendingSnap.docs) {
    const d = doc.data() || {};
    const uid = String(d.uid || '').trim();
    const targets = tokensByUid.get(uid) || [];
    if (targets.length > 0) {
      const r = await sendMulticastAndClean(
        targets,
        String(d.title || ''),
        String(d.body || ''),
        String(d.url || 'https://www.realrankus.com'),
        'favorite_alert'
      );
      totalSent += r.sentCount;
      totalFailed += r.failureCount;
      totalCleaned += r.cleanedTokens;
    }
    await doc.ref.update({
      status: 'sent',
      sentAt: admin.firestore.FieldValue.serverTimestamp(),
      sentBy,
    });
  }

  if (totalSent > 0 || pendingSnap.size > 0) {
    await db.collection('push_logs').add({
      type: 'daily_favorite_flush',
      target: `pending_favorite_pushes (${pendingSnap.size}건)`,
      title: '[자동] 예약/보류 관심단지 실거래 알림 일괄 발송',
      body: `처리 ${pendingSnap.size}건 / 발송 ${totalSent} / 실패 ${totalFailed}`,
      url: 'https://www.realrankus.com',
      sentCount: totalSent,
      failureCount: totalFailed,
      cleanedTokens: totalCleaned,
      sentBy,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  return {
    processed: pendingSnap.size,
    sentCount: totalSent,
    failureCount: totalFailed,
    cleanedTokens: totalCleaned,
  };
}

/**
 * DESKTOP-U3CHENN(08_Daily_Complex_Overlay.py)에서 매일 호출하는 신규 실거래 수신 엔드포인트.
 *
 * - 어드민 `app_config/daily_deal_push` 설정을 실시간으로 따릅니다.
 * - `autoPushEnabled === false` (기본값): 거래 중복원장(`sent_deal_events`)만 기록하고 푸시는 발송하지 않습니다.
 * - `deliveryMode === 'always_schedule'` 이거나 야간(21~08시 KST): `pending_favorite_pushes` 큐에 적재.
 */
export const ingestDailyDeals = onRequest(
  {
    region: 'asia-northeast3',
    timeoutSeconds: 120,
    memory: '512MiB',
    cors: false,
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).json({ ok: false, error: 'Method Not Allowed' });
      return;
    }
    if (!verifyBearerSecret(req.headers.authorization)) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return;
    }

    const payload = (req.body || {}) as IngestDailyDealsPayload;
    const rawDeals = Array.isArray(payload.deals) ? payload.deals : [];
    const runDate = String(payload.runDate || '').trim();
    const baseMonth = String(payload.baseMonth || '').trim();

    if (rawDeals.length === 0) {
      res.status(200).json({ ok: true, inserted: 0, duplicates: 0, matchedUsers: 0, sentCount: 0, queuedCount: 0 });
      return;
    }

    const db = admin.firestore();
    const pushCfg = await loadDailyDealPushConfig(db);
    const newDeals: DailyDealInput[] = [];
    let duplicateCount = 0;

    // 1. 원자적 중복 차단: sent_deal_events/{dealKey}.create()
    for (const raw of rawDeals) {
      const dealKey = String(raw?.dealKey || '').trim();
      const complexCode = String(raw?.complexCode || '').trim();
      if (!dealKey || !complexCode || !(Number(raw?.priceMan) > 0)) continue;

      const docRef = db.collection('sent_deal_events').doc(dealKey);
      try {
        await docRef.create({
          dealKey,
          complexCode,
          complexName: String(raw.complexName || '').trim(),
          regionKey: String(raw.regionKey || '').trim(),
          areaLabel: String(raw.areaLabel || '').trim(),
          py: String(raw.py || '').trim(),
          excluM2: Number(raw.excluM2 || 0),
          priceMan: Number(raw.priceMan || 0),
          date: String(raw.date || '').trim(),
          floor: Number(raw.floor || 0),
          dealType: String(raw.dealType || '').trim(),
          kind: String(raw.kind || '매매').trim(),
          runDate,
          baseMonth,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        newDeals.push(raw);
      } catch (err: any) {
        if (err?.code === 6 || String(err?.message || '').includes('ALREADY_EXISTS')) {
          duplicateCount += 1;
        } else {
          console.error(`[ingestDailyDeals] Failed to record dealKey=${dealKey}:`, err);
        }
      }
    }

    if (newDeals.length === 0) {
      res.status(200).json({
        ok: true,
        inserted: 0,
        duplicates: duplicateCount,
        matchedUsers: 0,
        sentCount: 0,
        queuedCount: 0,
      });
      return;
    }

    if (!pushCfg.autoPushEnabled) {
      res.status(200).json({
        ok: true,
        inserted: newDeals.length,
        duplicates: duplicateCount,
        matchedUsers: 0,
        sentCount: 0,
        queuedCount: 0,
        skippedReason: 'autoPushEnabled=false',
      });
      return;
    }

    // 2. 관심단지 알람 등록 유저 역조회
    const dealsByComplex = new Map<string, DailyDealInput[]>();
    for (const d of newDeals) {
      const code = String(d.complexCode).trim();
      const list = dealsByComplex.get(code) || [];
      list.push(d);
      dealsByComplex.set(code, list);
    }

    const complexCodes = Array.from(dealsByComplex.keys());
    const userDealsMap = new Map<string, DailyDealInput[]>();

    for (let i = 0; i < complexCodes.length; i += 30) {
      const chunk = complexCodes.slice(i, i + 30);
      const favSnap = await db
        .collection('user_favorites')
        .where('complexCode', 'in', chunk)
        .where('alertEnabled', '==', true)
        .get();

      favSnap.forEach((doc) => {
        const data = doc.data() || {};
        const uid = String(data.uid || '').trim();
        const code = String(data.complexCode || '').trim();
        if (!uid || !code) return;
        const matched = dealsByComplex.get(code);
        if (!matched || matched.length === 0) return;
        const existing = userDealsMap.get(uid) || [];
        existing.push(...matched);
        userDealsMap.set(uid, existing);
      });
    }

    const targetUids = Array.from(userDealsMap.keys());
    if (targetUids.length === 0) {
      res.status(200).json({
        ok: true,
        inserted: newDeals.length,
        duplicates: duplicateCount,
        matchedUsers: 0,
        sentCount: 0,
        queuedCount: 0,
      });
      return;
    }

    // 3. 유저별 FCM 토큰 및 알림 설정 조회
    const tokensByUid = new Map<
      string,
      Array<{ ref: admin.firestore.DocumentReference; token: string; nightQuiet: boolean; recordOnly: boolean }>
    >();

    for (let i = 0; i < targetUids.length; i += 30) {
      const chunk = targetUids.slice(i, i + 30);
      const tokSnap = await db
        .collection('fcm_tokens')
        .where('uid', 'in', chunk)
        .where('masterEnabled', '==', true)
        .get();

      tokSnap.forEach((doc) => {
        const d = doc.data() || {};
        const uid = String(d.uid || '').trim();
        const token = String(d.token || '').trim();
        const prefs = (d.prefs || {}) as Record<string, boolean>;
        if (!uid || !token) return;
        if (prefs.favorite_alert === false) return;
        const list = tokensByUid.get(uid) || [];
        list.push({
          ref: doc.ref,
          token,
          nightQuiet: prefs.night_quiet !== false,
          recordOnly: prefs.favorite_deal_record_only === true,
        });
        tokensByUid.set(uid, list);
      });
    }

    const nightNow = isKstNightHours();
    const forceScheduleQueue = pushCfg.deliveryMode === 'always_schedule';
    let totalSent = 0;
    let totalFailed = 0;
    let totalCleaned = 0;
    let totalQueued = 0;

    for (const uid of targetUids) {
      const userTokens = tokensByUid.get(uid) || [];
      if (userTokens.length === 0) continue;

      const userDeals = userDealsMap.get(uid) || [];
      const anyRecordOnly = userTokens.every((t) => t.recordOnly);
      const effectiveDeals = anyRecordOnly
        ? userDeals.filter((d) => Boolean(d.isNewHigh || d.isNewLow))
        : userDeals;
      if (effectiveDeals.length === 0) continue;

      const msg = buildDealPushMessage(effectiveDeals);
      const immediateTargets = forceScheduleQueue
        ? []
        : userTokens.filter((t) => !nightNow || !t.nightQuiet);
      const quietTargets = forceScheduleQueue
        ? userTokens
        : userTokens.filter((t) => nightNow && t.nightQuiet);

      if (immediateTargets.length > 0) {
        const r = await sendMulticastAndClean(
          immediateTargets,
          msg.title,
          msg.body,
          msg.url,
          'favorite_alert'
        );
        totalSent += r.sentCount;
        totalFailed += r.failureCount;
        totalCleaned += r.cleanedTokens;
      }

      if (quietTargets.length > 0) {
        await db.collection('pending_favorite_pushes').add({
          status: 'pending',
          uid,
          title: msg.title,
          body: msg.body,
          url: msg.url,
          dealKeys: userDeals.map((d) => d.dealKey),
          runDate,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        totalQueued += 1;
      }
    }

    if (totalSent > 0 || totalQueued > 0) {
      await db.collection('push_logs').add({
        type: 'daily_favorite_auto',
        target: `favorite_alert (${targetUids.length}명)`,
        title: `[자동] 일간 관심단지 실거래 알림 (${runDate || 'today'})`,
        body: `신규 ${newDeals.length}건 / 발송 ${totalSent} / 예약·야간대기 ${totalQueued}`,
        url: 'https://www.realrankus.com',
        sentCount: totalSent,
        failureCount: totalFailed,
        cleanedTokens: totalCleaned,
        queuedCount: totalQueued,
        sentBy: 'system:ingestDailyDeals',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }

    res.status(200).json({
      ok: true,
      inserted: newDeals.length,
      duplicates: duplicateCount,
      matchedUsers: targetUids.length,
      sentCount: totalSent,
      failureCount: totalFailed,
      cleanedTokens: totalCleaned,
      queuedCount: totalQueued,
    });
  }
);

/**
 * 어드민 `app_config/daily_deal_push` 설정에 따라 동작하는 동적 예약 발송 스케줄러.
 *
 * - 기본값(`scheduleEnabled: false`): 아무것도 발송하지 않고 즉시 종료됩니다.
 * - 어드민에서 `scheduleEnabled: true` + `scheduleTimeKst` (예: "08:30", "09:00")를 저장하면,
 *   해당 KST 시각에 도달했을 때 하루 1회(`lastFlushedDateKst` 가드) 대기 큐를 일괄 발송합니다.
 */
export const flushPendingFavoritePushes = onSchedule(
  {
    schedule: '*/5 * * * *',
    timeZone: 'Asia/Seoul',
    region: 'asia-northeast3',
    timeoutSeconds: 120,
    memory: '256MiB',
  },
  async () => {
    const db = admin.firestore();
    const cfg = await loadDailyDealPushConfig(db);

    // 어드민에서 예약 자동 발송을 켜지 않았으면 즉시 종료 (기본 OFF)
    if (!cfg.scheduleEnabled) return;

    const targetMinutes = parseScheduleMinutes(cfg.scheduleTimeKst);
    if (targetMinutes === null) return;

    const nowKst = getKstNowParts();
    // 이미 오늘 발송 완료된 경우 중복 실행 방지
    if (cfg.lastFlushedDateKst === nowKst.dateStr) return;

    // 설정 시각 도달 여부 체크 (설정 시각 ~ +20분 윈도우 내 최초 1회 실행)
    const diff = nowKst.totalMinutes - targetMinutes;
    if (diff < 0 || diff > 20) return;

    const result = await executePendingFavoriteFlush(
      db,
      `system:schedule(${cfg.scheduleTimeKst})`
    );

    await db
      .collection(CONFIG_COLLECTION)
      .doc(CONFIG_DOC_ID)
      .set(
        {
          lastFlushedDateKst: nowKst.dateStr,
          lastFlushedAt: admin.firestore.FieldValue.serverTimestamp(),
          lastFlushResult: result,
        },
        { merge: true }
      );
  }
);

/**
 * 어드민 푸시 센터에서 예약/보류 대기 중인 관심단지 실거래 알림을 즉시 수동 발송하는 호출 함수.
 */
export const flushPendingFavoritePushesNow = onCall(
  {
    region: 'asia-northeast3',
    timeoutSeconds: 120,
    cors: true,
  },
  async (request) => {
    const caller = assertAdmin(request);
    const db = admin.firestore();
    const result = await executePendingFavoriteFlush(db, caller.email || caller.uid);
    return { ok: true, ...result };
  }
);
