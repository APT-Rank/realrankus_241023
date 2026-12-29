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

export type PriceBroadcastTopic = 'all_users' | 'price_update' | 'android_users' | 'ios_users';

const ALLOWED_PRICE_BROADCAST_TOPICS = new Set<PriceBroadcastTopic>([
  'all_users',
  'price_update',
  'android_users',
  'ios_users',
]);

export interface DailyDealPushConfig {
  // 1) 전체 대상 일간 실거래가 업데이트 자동 푸시
  priceBroadcastEnabled: boolean;
  priceBroadcastTimeKst: string; // "HH:MM" (KST)
  priceBroadcastTopic: PriceBroadcastTopic;
  lastPriceIngestDateKst: string; // "YYYY-MM-DD" (실거래가 수집 성공 시 자동 기록)
  lastPriceBroadcastDateKst: string; // "YYYY-MM-DD"
  // 2) 관심단지 신규 실거래 자동 푸시 (favorite_alert)
  autoPushEnabled: boolean;
  scheduleEnabled: boolean;
  scheduleTimeKst: string; // "HH:MM" (KST)
  deliveryMode: 'night_queue_only' | 'always_schedule';
  lastFlushedDateKst: string; // "YYYY-MM-DD"
}

const DEFAULT_DAILY_PUSH_CONFIG: DailyDealPushConfig = {
  priceBroadcastEnabled: false,
  priceBroadcastTimeKst: '08:30',
  priceBroadcastTopic: 'all_users',
  lastPriceIngestDateKst: '',
  lastPriceBroadcastDateKst: '',
  autoPushEnabled: false,
  scheduleEnabled: false,
  scheduleTimeKst: '08:35',
  deliveryMode: 'always_schedule',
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
  diffMan?: number;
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
    const priceBroadcastTimeKst =
      typeof d.priceBroadcastTimeKst === 'string' && parseScheduleMinutes(d.priceBroadcastTimeKst) !== null
        ? d.priceBroadcastTimeKst.trim()
        : DEFAULT_DAILY_PUSH_CONFIG.priceBroadcastTimeKst;
    const scheduleTimeKst =
      typeof d.scheduleTimeKst === 'string' && parseScheduleMinutes(d.scheduleTimeKst) !== null
        ? d.scheduleTimeKst.trim()
        : DEFAULT_DAILY_PUSH_CONFIG.scheduleTimeKst;
    const deliveryMode = d.deliveryMode === 'night_queue_only' ? 'night_queue_only' : 'always_schedule';
    const rawTopic = String(d.priceBroadcastTopic || '').trim() as PriceBroadcastTopic;
    const priceBroadcastTopic: PriceBroadcastTopic = ALLOWED_PRICE_BROADCAST_TOPICS.has(rawTopic)
      ? rawTopic
      : DEFAULT_DAILY_PUSH_CONFIG.priceBroadcastTopic;
    return {
      priceBroadcastEnabled: Boolean(d.priceBroadcastEnabled),
      priceBroadcastTimeKst,
      priceBroadcastTopic,
      lastPriceIngestDateKst: String(d.lastPriceIngestDateKst || '').trim(),
      lastPriceBroadcastDateKst: String(d.lastPriceBroadcastDateKst || '').trim(),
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

function formatPriceKorean(priceMan: number): string {
  const totalMan = Math.max(0, Math.round(Number(priceMan || 0)));
  const eok = Math.floor(totalMan / 10000);
  const man = totalMan % 10000;
  if (eok > 0 && man > 0) {
    return `${eok}억 ${man.toLocaleString('ko-KR')}만`;
  }
  if (eok > 0) {
    return `${eok}억`;
  }
  return `${man.toLocaleString('ko-KR')}만`;
}

function formatDiffMan(diffMan?: number): string {
  const raw = Number(diffMan);
  if (!Number.isFinite(raw) || raw === 0) return '';
  const arrow = raw > 0 ? '▲' : '▼';
  return ` (${arrow} ${formatPriceKorean(Math.abs(raw))})`;
}

function buildDealPushMessage(deals: DailyDealInput[]): { title: string; body: string; url: string } {
  const sorted = [...deals].sort(
    (a, b) => (b.date || '').localeCompare(a.date || '') || (b.priceMan || 0) - (a.priceMan || 0)
  );
  const primary = sorted[0];
  const rawPy = primary.py ? `${primary.py}평` : String(primary.areaLabel || '').split('(')[0].trim();
  const pyText = rawPy || '대표평형';
  const excluPart = primary.excluM2 ? `(${Number(primary.excluM2).toFixed(2)}㎡)` : '';
  const floorPart = primary.floor ? ` / ${primary.floor}층` : '';
  const priceLine = `${formatPriceKorean(primary.priceMan)}${formatDiffMan(primary.diffMan)}`;
  const specLine = `${pyText}${excluPart}${floorPart}`;
  const kindTag = primary.kind === '분양권' ? ' (분양권)' : '';
  const recordTag = primary.isNewHigh ? '[신고가] ' : primary.isNewLow ? '[신저가] ' : '';

  const sido = primary.regionKey ? String(primary.regionKey).split('_')[1] || '' : '';
  const baseUrl = primary.regionKey
    ? `https://www.realrankus.com/?reg=${encodeURIComponent(sido)}&sub=${encodeURIComponent(primary.regionKey)}&code=${encodeURIComponent(primary.complexCode)}&focus=price`
    : 'https://www.realrankus.com';

  if (sorted.length === 1) {
    return {
      title: `${recordTag}${primary.complexName}${kindTag} 실거래 등록`,
      body: `${priceLine}\n${specLine}`,
      url: baseUrl,
    };
  }

  const uniqueComplexes = Array.from(new Set(sorted.map((d) => d.complexName).filter(Boolean)));
  const title =
    uniqueComplexes.length > 1
      ? `${recordTag}${primary.complexName} 외 ${uniqueComplexes.length - 1}곳 실거래 등록`
      : `${recordTag}${primary.complexName} 실거래 ${sorted.length}건 등록`;
  return {
    title,
    body: `${priceLine}\n${specLine} 외 ${sorted.length - 1}건`,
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

    // 오늘자 실거래가 수집 성공 기록 (전체 실거래가 업데이트 자동 푸시의 안전 가드: 관심단지 푸시 OFF여도 기록)
    const todayKst = getKstNowParts().dateStr;
    await db
      .collection(CONFIG_COLLECTION)
      .doc(CONFIG_DOC_ID)
      .set(
        {
          lastPriceIngestDateKst: todayKst,
          lastPriceIngestAt: admin.firestore.FieldValue.serverTimestamp(),
          lastPriceIngestNewCount: newDeals.length,
        },
        { merge: true }
      );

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
        body: `신규 ${newDeals.length}건 / 발송 ${totalSent} / 예약대기 ${totalQueued}`,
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
 * 어드민 `app_config/daily_deal_push` 설정에 따라 5분마다 실행되는 자동 발송 스케줄러.
 *
 * 1) 전체 일간 실거래가 업데이트 자동 푸시 (`price_update` 토픽):
 *    - `priceBroadcastEnabled === true`이고 설정 시각 도달 시, 오늘자 실거래 수집 성공(`lastPriceIngestDateKst === 오늘`)이 확인된 경우에만 1회 발송.
 * 2) 관심단지 신규 실거래 자동 푸시 (`favorite_alert`):
 *    - `autoPushEnabled && scheduleEnabled`이고 설정 시각 도달 시, 대기 중인 관심단지 신규 실거래 큐를 1회 일괄 발송.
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
    const nowKst = getKstNowParts();

    // 1) 전체 대상 일간 실거래가 업데이트 자동 푸시 (오늘자 수집 성공 시에만 발송)
    if (cfg.priceBroadcastEnabled && cfg.lastPriceBroadcastDateKst !== nowKst.dateStr) {
      const priceMinutes = parseScheduleMinutes(cfg.priceBroadcastTimeKst);
      if (priceMinutes !== null) {
        const priceDiff = nowKst.totalMinutes - priceMinutes;
        if (priceDiff >= 0 && priceDiff <= 20 && cfg.lastPriceIngestDateKst === nowKst.dateStr) {
          const kstDate = new Date(Date.now() + 9 * 60 * 60 * 1000);
          const monthNum = kstDate.getUTCMonth() + 1;
          const dayNum = kstDate.getUTCDate();
          const title = `${monthNum}월 ${dayNum}일 아파트 실거래가 데이터가 업데이트되었습니다!`;
          const body = '관심 단지의 최신 거래가와 가격 변동 추이를 리얼랭커스에서 확인해 보세요.';
          const clickUrl = 'https://www.realrankus.com/price/?from=push';
          const platformConfigs = buildHighPriorityPlatformConfigs();

          const targetTopic = cfg.priceBroadcastTopic || 'all_users';
          const messageId = await admin.messaging().send({
            topic: targetTopic,
            notification: { title, body },
            data: {
              title,
              body,
              url: clickUrl,
              URL: clickUrl,
              topic: targetTopic,
              priorityMode: 'high',
            },
            android: platformConfigs.android,
            apns: platformConfigs.apns,
          });

          await db.collection('push_logs').add({
            type: 'daily_price_auto',
            target: targetTopic,
            priorityMode: 'high',
            title,
            body,
            url: clickUrl,
            messageId,
            sentBy: `system:schedule(${cfg.priceBroadcastTimeKst})`,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          });

          await db
            .collection(CONFIG_COLLECTION)
            .doc(CONFIG_DOC_ID)
            .set(
              {
                lastPriceBroadcastDateKst: nowKst.dateStr,
                lastPriceBroadcastAt: admin.firestore.FieldValue.serverTimestamp(),
              },
              { merge: true }
            );
        }
      }
    }

    // 2) 관심단지 신규 실거래 자동 푸시 (지정 시각 일괄 발송)
    if (cfg.autoPushEnabled && cfg.scheduleEnabled && cfg.lastFlushedDateKst !== nowKst.dateStr) {
      const targetMinutes = parseScheduleMinutes(cfg.scheduleTimeKst);
      if (targetMinutes !== null) {
        const diff = nowKst.totalMinutes - targetMinutes;
        if (diff >= 0 && diff <= 20) {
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
      }
    }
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
