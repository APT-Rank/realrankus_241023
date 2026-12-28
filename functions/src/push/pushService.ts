import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';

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

const ALLOWED_TOPICS = new Set([
  'all_users',
  'android_users',
  'ios_users',
  'monthly_update',
  'price_update',
  'notice_event',
]);

function assertAdmin(request: { auth?: { uid?: string; token?: { email?: string } } }) {
  const uid = String(request.auth?.uid || '').trim();
  const email = String(request.auth?.token?.email || '').trim().toLowerCase();
  if (!uid && !email) {
    throw new HttpsError('unauthenticated', '관리자 로그인이 필요합니다.');
  }
  if (!ADMIN_ALLOWED_UIDS.has(uid) && !ADMIN_ALLOWED_EMAILS.has(email)) {
    throw new HttpsError('permission-denied', '푸시 발송 권한이 없습니다.');
  }
  return { uid, email };
}

function sanitizeClickUrl(raw?: string): string {
  const fallback = 'https://www.realrankus.com';
  if (!raw || typeof raw !== 'string') return fallback;
  let trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/')) {
    trimmed = `https://www.realrankus.com${trimmed}`;
  } else if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      (host === 'realrankus.com' || host.endsWith('.realrankus.com') || host.endsWith('.realrankus.kr'))
    ) {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function isKstNightHours(): boolean {
  const now = new Date();
  const kstHour = (now.getUTCHours() + 9) % 24;
  return kstHour >= 21 || kstHour < 8;
}

type PushPriorityMode = 'high' | 'quiet';

function buildPlatformPushConfigs(priorityMode: PushPriorityMode): {
  android: admin.messaging.AndroidConfig;
  apns: admin.messaging.ApnsConfig;
} {
  if (priorityMode === 'quiet') {
    return {
      android: {
        priority: 'normal',
        notification: {
          channelId: 'realrankus_push_quiet',
          defaultSound: false,
          defaultVibrateTimings: false,
          priority: 'low',
          visibility: 'public',
        },
      },
      apns: {
        headers: {
          'apns-priority': '5',
        },
        payload: {
          aps: {
            badge: 1,
            'interruption-level': 'passive',
          } as any,
        },
      },
    };
  }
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

interface SendTopicPushRequest {
  topic?: string;
  testToken?: string;
  title: string;
  body: string;
  url?: string;
  priorityMode?: PushPriorityMode;
}

export const sendTopicPush = onCall(
  {
    region: 'asia-northeast3',
    timeoutSeconds: 30,
    cors: true,
  },
  async (request) => {
    const caller = assertAdmin(request);
    const data = (request.data || {}) as SendTopicPushRequest;

    const title = String(data.title || '').trim();
    const body = String(data.body || '').trim();
    let clickUrl = sanitizeClickUrl(data.url);
    const testToken = String(data.testToken || '').trim();
    const topic = String(data.topic || '').trim();
    const priorityMode: PushPriorityMode = data.priorityMode === 'quiet' ? 'quiet' : 'high';

    // 2026-12-28: price_update / monthly_update 토픽 클릭 시 진입 출처 식별 파라미터 자동 부여
    try {
      const parsedClick = new URL(clickUrl);
      if (topic === 'price_update' && parsedClick.pathname.toLowerCase().startsWith('/price') && !parsedClick.searchParams.has('from')) {
        parsedClick.searchParams.set('from', 'push');
        clickUrl = parsedClick.toString();
      } else if (topic === 'monthly_update' && (parsedClick.pathname === '/' || parsedClick.pathname === '/index.html') && !parsedClick.searchParams.has('from')) {
        parsedClick.searchParams.set('from', 'monthly_push');
        clickUrl = parsedClick.toString();
      }
    } catch {
      // ignore invalid URL
    }

    if (!title || !body) {
      throw new HttpsError('invalid-argument', '제목(title)과 내용(body)을 입력해 주세요.');
    }

    if (!testToken && !ALLOWED_TOPICS.has(topic)) {
      throw new HttpsError('invalid-argument', `허용되지 않은 토픽입니다: ${topic}`);
    }

    const platformConfigs = buildPlatformPushConfigs(priorityMode);
    const baseMessage = {
      notification: { title, body },
      data: {
        title,
        body,
        url: clickUrl,
        URL: clickUrl,
        topic: testToken ? 'test_token' : topic,
        priorityMode,
      },
      android: platformConfigs.android,
      apns: platformConfigs.apns,
    };

    const message: admin.messaging.Message = testToken
      ? { ...baseMessage, token: testToken }
      : { ...baseMessage, topic };

    try {
      const messageId = await admin.messaging().send(message);

      await admin.firestore().collection('push_logs').add({
        type: testToken ? 'test_token' : 'topic',
        target: testToken ? `${testToken.slice(0, 14)}...` : topic,
        priorityMode,
        title,
        body,
        url: clickUrl,
        messageId,
        sentBy: caller.email || caller.uid,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      return { ok: true, messageId, target: testToken ? 'test_token' : topic, priorityMode };
    } catch (err: any) {
      console.error('[sendTopicPush] Failed:', err);
      throw new HttpsError('internal', `푸시 발송 실패: ${err?.message || 'Unknown error'}`);
    }
  }
);

interface SendUserPushRequest {
  uids: string[];
  category: 'favorite_alert' | 'comment_alert' | 'monthly_update' | 'price_update' | 'notice_event';
  title: string;
  body: string;
  url?: string;
  ignoreNightQuiet?: boolean;
  priorityMode?: PushPriorityMode;
}

export const sendUserPush = onCall(
  {
    region: 'asia-northeast3',
    timeoutSeconds: 60,
    cors: true,
  },
  async (request) => {
    const caller = assertAdmin(request);
    const data = (request.data || {}) as SendUserPushRequest;

    const uids = Array.isArray(data.uids)
      ? Array.from(new Set(data.uids.map((u) => String(u || '').trim()).filter(Boolean)))
      : [];
    const category = String(data.category || '').trim();
    const title = String(data.title || '').trim();
    const body = String(data.body || '').trim();
    const clickUrl = sanitizeClickUrl(data.url);
    const ignoreNightQuiet = Boolean(data.ignoreNightQuiet);
    const priorityMode: PushPriorityMode = data.priorityMode === 'quiet' ? 'quiet' : 'high';
    const platformConfigs = buildPlatformPushConfigs(priorityMode);

    if (uids.length === 0 || !category || !title || !body) {
      throw new HttpsError('invalid-argument', 'uids, category, title, body가 필요합니다.');
    }

    const nightNow = isKstNightHours();
    const db = admin.firestore();
    const tokenDocs: Array<{ ref: admin.firestore.DocumentReference; token: string }> = [];

    // Firestore 'in' 쿼리는 최대 30개씩 분할 조회
    for (let i = 0; i < uids.length; i += 30) {
      const chunk = uids.slice(i, i + 30);
      const snap = await db
        .collection('fcm_tokens')
        .where('uid', 'in', chunk)
        .where('masterEnabled', '==', true)
        .get();

      snap.forEach((doc) => {
        const d = doc.data() || {};
        const prefs = (d.prefs || {}) as Record<string, boolean>;
        if (prefs[category] === false) return;
        if (nightNow && !ignoreNightQuiet && prefs.night_quiet !== false) return;
        if (typeof d.token === 'string' && d.token.trim()) {
          tokenDocs.push({ ref: doc.ref, token: d.token.trim() });
        }
      });
    }

    if (tokenDocs.length === 0) {
      return { ok: true, sentCount: 0, failureCount: 0, cleanedTokens: 0 };
    }

    let sentCount = 0;
    let failureCount = 0;
    let cleanedTokens = 0;

    for (let i = 0; i < tokenDocs.length; i += 500) {
      const batch = tokenDocs.slice(i, i + 500);
      const response = await admin.messaging().sendEachForMulticast({
        tokens: batch.map((b) => b.token),
        notification: { title, body },
        data: { title, body, url: clickUrl, URL: clickUrl, category, priorityMode },
        android: platformConfigs.android,
        apns: platformConfigs.apns,
      });

      sentCount += response.successCount;
      failureCount += response.failureCount;

      const deletePromises: Promise<any>[] = [];
      response.responses.forEach((r, idx) => {
        if (!r.success) {
          const code = r.error?.code || '';
          if (
            code === 'messaging/registration-token-not-registered' ||
            code === 'messaging/invalid-registration-token'
          ) {
            cleanedTokens += 1;
            deletePromises.push(batch[idx].ref.delete().catch(() => undefined));
          }
        }
      });
      if (deletePromises.length > 0) {
        await Promise.all(deletePromises);
      }
    }

    await db.collection('push_logs').add({
      type: 'user_multicast',
      target: `${category} (${uids.length}명)`,
      title,
      body,
      url: clickUrl,
      sentCount,
      failureCount,
      cleanedTokens,
      sentBy: caller.email || caller.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return { ok: true, sentCount, failureCount, cleanedTokens };
  }
);
