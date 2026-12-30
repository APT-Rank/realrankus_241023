import * as admin from 'firebase-admin';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';

if (admin.apps.length === 0) {
  admin.initializeApp({
    databaseURL: 'https://aptrank-cc61b-default-rtdb.firebaseio.com',
  });
}

function isKstNightHours(): boolean {
  const kstHour = (new Date().getUTCHours() + 9) % 24;
  return kstHour >= 21 || kstHour < 8;
}

function extractSidoFromRegionKey(regionKey: string): string {
  const parts = String(regionKey || '').split('_');
  return parts.length >= 2 ? parts[1] : '';
}

function truncatePreview(text: string, maxLen = 68): string {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen) + '...';
}

function buildHighConfigs(): {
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
      headers: { 'apns-priority': '10' },
      payload: { aps: { sound: 'default', badge: 1 } },
    },
  };
}

async function sendToUids(
  db: admin.firestore.Firestore,
  uids: string[],
  prefKey: 'comment_alert' | 'favorite_talk_alert',
  title: string,
  body: string,
  url: string
): Promise<{ sentCount: number; failureCount: number; cleanedTokens: number }> {
  const uniqueUids = Array.from(new Set(uids.map((u) => String(u || '').trim()).filter(Boolean)));
  if (uniqueUids.length === 0) return { sentCount: 0, failureCount: 0, cleanedTokens: 0 };

  const nightNow = isKstNightHours();
  const targets: Array<{ ref: admin.firestore.DocumentReference; token: string }> = [];

  for (let i = 0; i < uniqueUids.length; i += 30) {
    const chunk = uniqueUids.slice(i, i + 30);
    const snap = await db
      .collection('fcm_tokens')
      .where('uid', 'in', chunk)
      .where('masterEnabled', '==', true)
      .get();

    snap.forEach((doc) => {
      const d = doc.data() || {};
      const token = String(d.token || '').trim();
      const prefs = (d.prefs || {}) as Record<string, boolean>;
      if (!token) return;
      if (prefs[prefKey] === false) return;
      if (nightNow && prefs.night_quiet !== false) return;
      targets.push({ ref: doc.ref, token });
    });
  }

  if (targets.length === 0) return { sentCount: 0, failureCount: 0, cleanedTokens: 0 };

  const configs = buildHighConfigs();
  let sentCount = 0;
  let failureCount = 0;
  let cleanedTokens = 0;

  for (let i = 0; i < targets.length; i += 500) {
    const batch = targets.slice(i, i + 500);
    const res = await admin.messaging().sendEachForMulticast({
      tokens: batch.map((b) => b.token),
      notification: { title, body },
      data: { title, body, url, URL: url, category: prefKey, priorityMode: 'high' },
      android: configs.android,
      apns: configs.apns,
    });

    sentCount += res.successCount;
    failureCount += res.failureCount;

    const deletes: Promise<any>[] = [];
    res.responses.forEach((r, idx) => {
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
    if (deletes.length > 0) await Promise.all(deletes);
  }

  return { sentCount, failureCount, cleanedTokens };
}

/**
 * 랭커스톡 신규 글 및 답글 작성 시 실시간 푸시 알림 발송
 * - 원글 작성자 본인에게 새 답글 알림 (comment_alert)
 * - 해당 단지를 즐겨찾기하고 랭커스톡 알림을 켠 유저에게 새 글 알림 (favorite_talk_alert)
 */
export const onRankusTalkWritten = onDocumentWritten(
  {
    document: 'realrankus_comment/{regionKey}/complex/{complexCode}',
    region: 'asia-northeast3',
    timeoutSeconds: 60,
    memory: '256MiB',
  },
  async (event) => {
    const afterData = event.data?.after?.data() as Record<string, any> | undefined;
    if (!afterData) return;
    const beforeData = (event.data?.before?.data() || {}) as Record<string, any>;

    const regionKey = String(event.params.regionKey || '').trim();
    const complexCode = String(event.params.complexCode || '').trim();
    const sido = extractSidoFromRegionKey(regionKey);
    const clickUrl =
      `https://www.realrankus.com/?reg=${encodeURIComponent(sido)}&sub=${encodeURIComponent(regionKey)}&code=${encodeURIComponent(complexCode)}&openTalk=1`;

    const db = admin.firestore();

    // 0. 작성자별 '내가 쓴 랭커스톡' 인덱스(user_talks/{uid}/items) 자동 동기화 (신규/수정/삭제)
    const indexOps: Promise<any>[] = [];
    const allCommentKeys = new Set<string>([...Object.keys(beforeData), ...Object.keys(afterData)]);
    for (const key of allCommentKeys) {
      if (!key.startsWith('comment_')) continue;
      const beforeItem = beforeData[key];
      const afterItem = afterData[key];
      const itemId = `${regionKey}_${complexCode}_${key}`.replace(/[\/\\#?[\]]/g, '_');

      if (!afterItem || typeof afterItem !== 'object' || afterItem.show === 'deleted') {
        const prevUid = String((beforeItem && beforeItem.uid) || (afterItem && afterItem.uid) || '').trim();
        if (prevUid && prevUid !== 'abcdefghijklmnopqrstuvwxyz') {
          indexOps.push(
            db.collection('user_talks').doc(prevUid).collection('items').doc(itemId).delete().catch(() => undefined)
          );
        }
        continue;
      }

      const authorUid = String(afterItem.uid || '').trim();
      if (!authorUid || authorUid === 'abcdefghijklmnopqrstuvwxyz') continue;

      const beforeText = beforeItem && typeof beforeItem === 'object' ? String(beforeItem.comment || '') : null;
      const afterText = String(afterItem.comment || '');
      if (beforeItem && beforeText === afterText && beforeItem.show === afterItem.show) continue;

      const tsFromKey = Number(key.replace('comment_', ''));
      const writtenVal = afterItem.written;
      let createdAtMs = Number.isFinite(tsFromKey) && tsFromKey > 1000000000000 ? tsFromKey : Date.now();
      if (writtenVal && typeof writtenVal.toMillis === 'function') {
        createdAtMs = writtenVal.toMillis();
      } else if (typeof writtenVal === 'number' && Number.isFinite(writtenVal)) {
        createdAtMs = writtenVal;
      }

      indexOps.push(
        db
          .collection('user_talks')
          .doc(authorUid)
          .collection('items')
          .doc(itemId)
          .set(
            {
              uid: authorUid,
              email: String(afterItem.email || '').trim(),
              talkId: key,
              type: 'post',
              complexName: String(afterItem.complex_name || ''),
              complexCode,
              regionKey,
              sido,
              text: afterText,
              createdAtMs,
              updatedAtMs: Date.now(),
            },
            { merge: true }
          )
          .catch(() => undefined)
      );
    }
    if (indexOps.length > 0) {
      await Promise.all(indexOps);
    }

    // 1. 새로 작성된 최상위 랭커스톡 감지 -> 관심단지 랭커스톡 알림
    const newComments: Array<{ uid: string; comment: string; complexName: string }> = [];
    // 2. 새로 작성된 답글 감지 -> 원글 작성자 답글 알림
    const newReplies: Array<{ parentUid: string; replyUid: string; comment: string; complexName: string }> = [];

    for (const key of Object.keys(afterData)) {
      if (!key.startsWith('comment_')) continue;
      const afterItem = afterData[key];
      if (!afterItem || typeof afterItem !== 'object' || afterItem.show === 'deleted') continue;

      const beforeItem = beforeData[key];
      if (!beforeItem) {
        newComments.push({
          uid: String(afterItem.uid || '').trim(),
          comment: String(afterItem.comment || ''),
          complexName: String(afterItem.complex_name || '관심단지'),
        });
        continue;
      }

      const afterReplies = (afterItem.reply && typeof afterItem.reply === 'object') ? afterItem.reply : {};
      const beforeReplies = (beforeItem.reply && typeof beforeItem.reply === 'object') ? beforeItem.reply : {};
      const parentUid = String(afterItem.uid || '').trim();

      for (const rKey of Object.keys(afterReplies)) {
        if (!rKey.startsWith('reply_')) continue;
        if (beforeReplies[rKey]) continue;
        const rItem = afterReplies[rKey];
        if (!rItem || typeof rItem !== 'object' || rItem.show === 'deleted') continue;
        const replyUid = String(rItem.uid || '').trim();
        if (parentUid && parentUid !== replyUid) {
          newReplies.push({
            parentUid,
            replyUid,
            comment: String(rItem.comment || ''),
            complexName: String(rItem.complex_name || afterItem.complex_name || '랭커스톡'),
          });
        }
      }
    }

    // 답글 푸시 발송
    for (const rep of newReplies) {
      const title = `[랭커스톡 답글] ${rep.complexName}`;
      const body = truncatePreview(rep.comment);
      const res = await sendToUids(db, [rep.parentUid], 'comment_alert', title, body, clickUrl);
      if (res.sentCount > 0) {
        await db.collection('push_logs').add({
          type: 'talk_reply_auto',
          target: `comment_alert (${rep.complexName})`,
          title,
          body,
          url: clickUrl,
          sentCount: res.sentCount,
          failureCount: res.failureCount,
          cleanedTokens: res.cleanedTokens,
          sentBy: 'system:onRankusTalkWritten',
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    }

    // 관심단지 새 랭커스톡 푸시 발송
    for (const cmt of newComments) {
      const favSnap = await db
        .collection('user_favorites')
        .where('complexCode', '==', complexCode)
        .where('talkAlertEnabled', '==', true)
        .get();

      const targetUids: string[] = [];
      favSnap.forEach((doc) => {
        const d = doc.data() || {};
        const uid = String(d.uid || '').trim();
        if (uid && uid !== cmt.uid) targetUids.push(uid);
      });

      if (targetUids.length === 0) continue;

      const title = `[관심단지 랭커스톡] ${cmt.complexName}`;
      const body = truncatePreview(cmt.comment);
      const res = await sendToUids(db, targetUids, 'favorite_talk_alert', title, body, clickUrl);
      if (res.sentCount > 0) {
        await db.collection('push_logs').add({
          type: 'talk_favorite_auto',
          target: `favorite_talk_alert (${cmt.complexName}, ${targetUids.length}명)`,
          title,
          body,
          url: clickUrl,
          sentCount: res.sentCount,
          failureCount: res.failureCount,
          cleanedTokens: res.cleanedTokens,
          sentBy: 'system:onRankusTalkWritten',
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    }
  }
);

/**
 * 신규 서브컬렉션 구조(realrankus_comment/{regionKey}/complex/{complexCode}/posts/{postId})
 * 랭커스톡 글/답글 작성·수정·삭제 시 user_talks 동기화 및 실시간 푸시 알림 발송
 */
export const onRankusTalkPostWritten = onDocumentWritten(
  {
    document: 'realrankus_comment/{regionKey}/complex/{complexCode}/posts/{postId}',
    region: 'asia-northeast3',
    timeoutSeconds: 60,
    memory: '256MiB',
  },
  async (event) => {
    const beforeItem = event.data?.before?.data() as Record<string, any> | undefined;
    const afterItem = event.data?.after?.data() as Record<string, any> | undefined;

    const regionKey = String(event.params.regionKey || '').trim();
    const complexCode = String(event.params.complexCode || '').trim();
    const postId = String(event.params.postId || '').trim();
    if (!regionKey || !complexCode || !postId) return;

    const sido = extractSidoFromRegionKey(regionKey);
    const clickUrl =
      `https://www.realrankus.com/?reg=${encodeURIComponent(sido)}&sub=${encodeURIComponent(regionKey)}&code=${encodeURIComponent(complexCode)}&openTalk=1`;
    const db = admin.firestore();
    const itemId = `${regionKey}_${complexCode}_${postId}`.replace(/[\/\\#?[\]]/g, '_');

    // 0. user_talks 인덱스 동기화
    if (!afterItem || afterItem.show === 'deleted') {
      const prevUid = String((beforeItem && beforeItem.uid) || (afterItem && afterItem.uid) || '').trim();
      if (prevUid && prevUid !== 'abcdefghijklmnopqrstuvwxyz') {
        await db.collection('user_talks').doc(prevUid).collection('items').doc(itemId).delete().catch(() => undefined);
      }
      return;
    }

    const authorUid = String(afterItem.uid || '').trim();
    const afterText = String(afterItem.comment || '');
    const beforeText = beforeItem ? String(beforeItem.comment || '') : null;

    if (authorUid && authorUid !== 'abcdefghijklmnopqrstuvwxyz') {
      if (!beforeItem || beforeText !== afterText || beforeItem.show !== afterItem.show) {
        const tsFromKey = Number(postId.replace('comment_', ''));
        const writtenVal = afterItem.written;
        let createdAtMs = Number.isFinite(tsFromKey) && tsFromKey > 1000000000000 ? tsFromKey : Date.now();
        if (writtenVal && typeof writtenVal.toMillis === 'function') {
          createdAtMs = writtenVal.toMillis();
        } else if (typeof writtenVal === 'number' && Number.isFinite(writtenVal)) {
          createdAtMs = writtenVal;
        }
        await db
          .collection('user_talks')
          .doc(authorUid)
          .collection('items')
          .doc(itemId)
          .set(
            {
              uid: authorUid,
              email: String(afterItem.email || '').trim(),
              talkId: postId,
              type: 'post',
              complexName: String(afterItem.complex_name || ''),
              complexCode,
              regionKey,
              sido,
              text: afterText,
              createdAtMs,
              updatedAtMs: Date.now(),
            },
            { merge: true }
          )
          .catch(() => undefined);
      }
    }

    // 마이그레이션 문서 생성 시 푸시 발송 방지 (작성 시각이 10분 이상 과거면 스킵)
    const writtenMs =
      afterItem.written && typeof afterItem.written.toMillis === 'function'
        ? afterItem.written.toMillis()
        : Number(postId.replace('comment_', '')) || Date.now();
    const isFreshPost = Math.abs(Date.now() - writtenMs) < 10 * 60 * 1000;

    // 1. 신규 최상위 랭커스톡 -> 관심단지 알림
    if (!beforeItem && isFreshPost) {
      const favSnap = await db
        .collection('user_favorites')
        .where('complexCode', '==', complexCode)
        .where('talkAlertEnabled', '==', true)
        .get();

      const targetUids: string[] = [];
      favSnap.forEach((doc) => {
        const d = doc.data() || {};
        const uid = String(d.uid || '').trim();
        if (uid && uid !== authorUid) targetUids.push(uid);
      });

      if (targetUids.length > 0) {
        const complexName = String(afterItem.complex_name || '관심단지');
        const title = `[관심단지 랭커스톡] ${complexName}`;
        const body = truncatePreview(afterText);
        const res = await sendToUids(db, targetUids, 'favorite_talk_alert', title, body, clickUrl);
        if (res.sentCount > 0) {
          await db.collection('push_logs').add({
            type: 'talk_favorite_auto',
            target: `favorite_talk_alert (${complexName}, ${targetUids.length}명)`,
            title,
            body,
            url: clickUrl,
            sentCount: res.sentCount,
            failureCount: res.failureCount,
            cleanedTokens: res.cleanedTokens,
            sentBy: 'system:onRankusTalkPostWritten',
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          });
        }
      }
      return;
    }

    // 2. 신규 답글 -> 원글 작성자 알림
    const afterReplies = (afterItem.reply && typeof afterItem.reply === 'object') ? afterItem.reply : {};
    const beforeReplies = (beforeItem && beforeItem.reply && typeof beforeItem.reply === 'object') ? beforeItem.reply : {};
    const parentUid = authorUid;

    for (const rKey of Object.keys(afterReplies)) {
      if (!rKey.startsWith('reply_')) continue;
      if (beforeReplies[rKey]) continue;
      const rItem = afterReplies[rKey];
      if (!rItem || typeof rItem !== 'object' || rItem.show === 'deleted') continue;
      const replyUid = String(rItem.uid || '').trim();
      if (!parentUid || parentUid === replyUid) continue;

      const complexName = String(rItem.complex_name || afterItem.complex_name || '랭커스톡');
      const title = `[랭커스톡 답글] ${complexName}`;
      const body = truncatePreview(String(rItem.comment || ''));
      const res = await sendToUids(db, [parentUid], 'comment_alert', title, body, clickUrl);
      if (res.sentCount > 0) {
        await db.collection('push_logs').add({
          type: 'talk_reply_auto',
          target: `comment_alert (${complexName})`,
          title,
          body,
          url: clickUrl,
          sentCount: res.sentCount,
          failureCount: res.failureCount,
          cleanedTokens: res.cleanedTokens,
          sentBy: 'system:onRankusTalkPostWritten',
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    }
  }
);
