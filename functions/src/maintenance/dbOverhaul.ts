import * as admin from 'firebase-admin';
import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';

if (admin.apps.length === 0) {
  admin.initializeApp({
    databaseURL: 'https://aptrank-cc61b-default-rtdb.firebaseio.com',
  });
}

const RTDB_BASE_URL = 'https://aptrank-cc61b-default-rtdb.firebaseio.com';
const ADMIN_UIDS = new Set(['HbfdqhikSZfwzW44MO7Mzng8Fsi2']);
const ADMIN_EMAILS = new Set([
  'aptranking@gmail.com',
  'anitooni@gmail.com',
  'anitooni82@naver.com',
]);

async function verifyAdminRequest(req: any): Promise<{ ok: boolean; email?: string; error?: string }> {
  const authHeader = String(req.headers?.authorization || req.headers?.Authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { ok: false, error: 'Missing Authorization Bearer token' };
  }
  try {
    const decoded = await admin.auth().verifyIdToken(token);
    const uid = String(decoded.uid || '');
    const email = String(decoded.email || '').toLowerCase();
    if (ADMIN_UIDS.has(uid) || ADMIN_EMAILS.has(email)) {
      return { ok: true, email };
    }
    return { ok: false, error: 'Admin permission required' };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Invalid ID token' };
  }
}

function formatKstDateDaysAgo(daysAgo: number): { dateStr: string; dateNum: number } {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  kst.setUTCDate(kst.getUTCDate() - daysAgo);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(kst.getUTCDate()).padStart(2, '0');
  return {
    dateStr: `${y}-${m}-${d}`,
    dateNum: Number(`${y}${m}${d}`),
  };
}

async function fetchRtdbShallowKeys(path: string, accessToken: string): Promise<string[]> {
  const cleanPath = path.replace(/^\/+|\/+$/g, '');
  const url = `${RTDB_BASE_URL}/${cleanPath}.json?shallow=true&access_token=${encodeURIComponent(accessToken)}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  if (!data || typeof data !== 'object') return [];
  return Object.keys(data);
}

async function buildComplexToRegionMap(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const rtdb = admin.database();

  // 1) Fast index written by realrankus_visit
  try {
    const idxSnap = await rtdb.ref('realrankus_visit_region_index').get();
    if (idxSnap.exists()) {
      const val = idxSnap.val() || {};
      for (const [code, regionId] of Object.entries(val)) {
        if (code && typeof regionId === 'string' && regionId) {
          map.set(String(code), regionId);
        }
      }
    }
  } catch (_) {}

  // 2) Shallow key scan of complex_info/{regionId}/{complexCode}
  try {
    const cred = admin.app().options.credential;
    const tokenObj = cred ? await cred.getAccessToken() : null;
    const accessToken = tokenObj?.access_token || '';
    if (accessToken) {
      const regionIds = await fetchRtdbShallowKeys('complex_info', accessToken);
      const CONCURRENCY = 12;
      for (let i = 0; i < regionIds.length; i += CONCURRENCY) {
        const batch = regionIds.slice(i, i + CONCURRENCY);
        await Promise.all(
          batch.map(async (regionId) => {
            const codes = await fetchRtdbShallowKeys(`complex_info/${encodeURIComponent(regionId)}`, accessToken);
            for (const code of codes) {
              if (!map.has(code)) {
                map.set(code, regionId);
              }
            }
          })
        );
      }
    }
  } catch (err) {
    console.warn('[buildComplexToRegionMap] shallow scan warning:', err);
  }

  return map;
}

/**
 * Rebuild rolling 30-day visit summaries into:
 * - realrankus_visit_region/{regionId}/{complexCode}: number
 * - realrankus_visit_summary/regions/{regionKey}: number
 * - realrankus_visit_summary/meta: { updatedAt, cutoffDate, complexCount, regionCount, unmappedCount }
 */
export async function rebuildRecentVisitSummariesCore(dryRun = false) {
  const rtdb = admin.database();
  const { dateStr: cutoffDate, dateNum: cutoffNum } = formatKstDateDaysAgo(30);

  const [visitSnap, complexToRegion] = await Promise.all([
    rtdb.ref('realrankus_visit').get(),
    buildComplexToRegionMap(),
  ]);

  const rawVisits = (visitSnap.exists() ? visitSnap.val() : {}) as Record<string, Record<string, any>>;
  const byRegion: Record<string, Record<string, number>> = {};
  const regionSummary: Record<string, number> = {};
  let complexCount = 0;
  let regionCount = 0;
  let unmappedCount = 0;

  for (const [visitKey, dateMap] of Object.entries(rawVisits)) {
    if (!dateMap || typeof dateMap !== 'object') continue;
    let sum = 0;
    for (const [dateKey, cnt] of Object.entries(dateMap)) {
      const numericDate = Number(String(dateKey).replace(/-/g, ''));
      if (Number.isFinite(numericDate) && numericDate >= cutoffNum) {
        sum += Number(cnt) || 0;
      }
    }
    if (sum <= 0) continue;

    if (visitKey.startsWith('complex_')) {
      const code = visitKey.slice('complex_'.length);
      const regionId = complexToRegion.get(code);
      if (regionId) {
        if (!byRegion[regionId]) byRegion[regionId] = {};
        byRegion[regionId][code] = sum;
        complexCount += 1;
      } else {
        unmappedCount += 1;
      }
    } else {
      regionSummary[visitKey] = sum;
      regionCount += 1;
    }
  }

  if (!dryRun) {
    await Promise.all([
      rtdb.ref('realrankus_visit_region').set(byRegion),
      rtdb.ref('realrankus_visit_summary').set({
        regions: regionSummary,
        meta: {
          updatedAt: Date.now(),
          cutoffDate,
          complexCount,
          regionCount,
          unmappedCount,
        },
      }),
    ]);
  }

  return {
    dryRun,
    cutoffDate,
    regionBuckets: Object.keys(byRegion).length,
    complexCount,
    regionCount,
    unmappedCount,
  };
}

/**
 * Migrate legacy Firestore `realrankus_complex_like/{regionId}/{complexCode}/{uid}`
 * into consolidated `user_complex_likes/{uid}/regions/{regionId}` documents.
 */
async function migrateUserLikesCore(dryRun = false) {
  const db = admin.firestore();
  const regionDocs = await db.collection('realrankus_complex_like').listDocuments();

  // uid -> regionId -> complexCode -> { Living, Trans, Infra, Edu }
  const aggregated = new Map<string, Map<string, Record<string, Record<string, number>>>>();
  let legacyDocs = 0;

  for (const regionDocRef of regionDocs) {
    const regionId = regionDocRef.id;
    const complexCols = await regionDocRef.listCollections();
    for (const complexCol of complexCols) {
      const complexCode = complexCol.id;
      const snap = await complexCol.get();
      snap.forEach((userDoc) => {
        const uid = String(userDoc.id || '').trim();
        if (!uid || uid === 'abcdefghijklmnopqrstuvwxyz') return;
        const d = userDoc.data() || {};
        const living = Number(d.Living) === 1 ? 1 : 0;
        const trans = Number(d.Trans) === 1 ? 1 : 0;
        const infra = Number(d.Infra) === 1 ? 1 : 0;
        const edu = Number(d.Edu) === 1 ? 1 : 0;
        legacyDocs += 1;
        if (!living && !trans && !infra && !edu) return;

        if (!aggregated.has(uid)) aggregated.set(uid, new Map());
        const userRegions = aggregated.get(uid)!;
        if (!userRegions.has(regionId)) userRegions.set(regionId, {});
        userRegions.get(regionId)![complexCode] = {
          Living: living,
          Trans: trans,
          Infra: infra,
          Edu: edu,
        };
      });
    }
  }

  let migratedUsers = 0;
  let migratedRegionDocs = 0;
  let migratedEntries = 0;

  if (!dryRun) {
    let batch = db.batch();
    let opCount = 0;
    const commitBatch = async () => {
      if (opCount > 0) {
        await batch.commit();
        batch = db.batch();
        opCount = 0;
      }
    };

    for (const [uid, regionsMap] of aggregated.entries()) {
      migratedUsers += 1;
      for (const [regionId, complexes] of regionsMap.entries()) {
        const ref = db.collection('user_complex_likes').doc(uid).collection('regions').doc(regionId);
        batch.set(
          ref,
          {
            uid,
            regionId,
            complexes,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        migratedRegionDocs += 1;
        migratedEntries += Object.keys(complexes).length;
        opCount += 1;
        if (opCount >= 400) await commitBatch();
      }
    }
    await commitBatch();
  } else {
    migratedUsers = aggregated.size;
    for (const regionsMap of aggregated.values()) {
      migratedRegionDocs += regionsMap.size;
      for (const complexes of regionsMap.values()) {
        migratedEntries += Object.keys(complexes).length;
      }
    }
  }

  return {
    dryRun,
    legacyRegionDocs: regionDocs.length,
    legacyDocs,
    migratedUsers,
    migratedRegionDocs,
    migratedEntries,
  };
}

function normalizeWrittenTimestamp(writtenVal: any, key: string): admin.firestore.Timestamp {
  if (writtenVal && typeof writtenVal.toDate === 'function') {
    return writtenVal as admin.firestore.Timestamp;
  }
  if (writtenVal instanceof Date && !isNaN(writtenVal.getTime())) {
    return admin.firestore.Timestamp.fromDate(writtenVal);
  }
  if (typeof writtenVal === 'number' && Number.isFinite(writtenVal)) {
    return admin.firestore.Timestamp.fromMillis(writtenVal);
  }
  if (typeof writtenVal === 'string') {
    const parsed = new Date(writtenVal);
    if (!isNaN(parsed.getTime())) {
      return admin.firestore.Timestamp.fromDate(parsed);
    }
  }
  const tsFromKey = Number(String(key).replace(/^(comment_|reply_)/, ''));
  if (Number.isFinite(tsFromKey) && tsFromKey > 1000000000000) {
    return admin.firestore.Timestamp.fromMillis(tsFromKey);
  }
  return admin.firestore.Timestamp.now();
}

/**
 * Migrate legacy map fields `comment_*` on `realrankus_comment/{regionId}/complex/{complexCode}`
 * into subcollection `realrankus_comment/{regionId}/complex/{complexCode}/posts/{commentId}`.
 */
async function migrateTalksToSubcollectionCore(dryRun = false) {
  const db = admin.firestore();
  const complexSnap = await db.collectionGroup('complex').get();

  let legacyComplexDocs = 0;
  let legacyComments = 0;
  let migratedPosts = 0;
  let skippedAlreadyMigrated = 0;

  let batch = db.batch();
  let opCount = 0;
  const commitBatch = async () => {
    if (!dryRun && opCount > 0) {
      await batch.commit();
      batch = db.batch();
      opCount = 0;
    }
  };

  for (const docSnap of complexSnap.docs) {
    const docPath = docSnap.ref.path;
    if (!docPath.startsWith('realrankus_comment/')) continue;
    const segments = docPath.split('/');
    // ["realrankus_comment", regionId, "complex", complexCode]
    if (segments.length !== 4) continue;

    const regionKey = segments[1];
    const complexCode = segments[3];
    const data = docSnap.data() || {};
    const commentKeys = Object.keys(data).filter((k) => k.startsWith('comment_'));
    if (commentKeys.length === 0) continue;

    legacyComplexDocs += 1;
    legacyComments += commentKeys.length;

    const existingPostsSnap = await docSnap.ref.collection('posts').get();
    const existingIds = new Set<string>();
    existingPostsSnap.forEach((p) => existingIds.add(p.id));

    for (const cKey of commentKeys) {
      const item = data[cKey];
      if (!item || typeof item !== 'object') continue;

      if (existingIds.has(cKey)) {
        skippedAlreadyMigrated += 1;
        continue;
      }

      const postPayload = {
        ...item,
        postId: cKey,
        regionKey,
        complexCode,
        written: normalizeWrittenTimestamp(item.written, cKey),
        likeit: Number(item.likeit) || 0,
        show: String(item.show || 'normal'),
      };

      if (!dryRun) {
        const postRef = docSnap.ref.collection('posts').doc(cKey);
        batch.set(postRef, postPayload, { merge: true });
        opCount += 1;
        if (opCount >= 350) await commitBatch();
      }
      migratedPosts += 1;
    }

    if (!dryRun) {
      batch.set(
        docSnap.ref,
        {
          _migratedToPosts: true,
          _migratedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      opCount += 1;
      if (opCount >= 350) await commitBatch();
    }
  }

  await commitBatch();

  return {
    dryRun,
    legacyComplexDocs,
    legacyComments,
    migratedPosts,
    skippedAlreadyMigrated,
  };
}

/**
 * Cleanup legacy DB data AFTER verifying migration & cutover.
 */
async function cleanupLegacyVisitsCore(dryRun = false, keepDays = 35) {
  const rtdb = admin.database();
  const { dateStr: cutoffDate, dateNum: cutoffNum } = formatKstDateDaysAgo(keepDays);
  const snap = await rtdb.ref('realrankus_visit').get();
  if (!snap.exists()) {
    return { dryRun, cutoffDate, removedDateKeys: 0, affectedNodes: 0 };
  }

  const raw = snap.val() as Record<string, Record<string, any>>;
  const updates: Record<string, null> = {};
  let removedDateKeys = 0;
  let affectedNodes = 0;

  for (const [visitKey, dateMap] of Object.entries(raw)) {
    if (!dateMap || typeof dateMap !== 'object') continue;
    let nodeTouched = false;
    for (const dateKey of Object.keys(dateMap)) {
      const numericDate = Number(String(dateKey).replace(/-/g, ''));
      if (Number.isFinite(numericDate) && numericDate < cutoffNum) {
        updates[`${visitKey}/${dateKey}`] = null;
        removedDateKeys += 1;
        nodeTouched = true;
      }
    }
    if (nodeTouched) affectedNodes += 1;
  }

  if (!dryRun && removedDateKeys > 0) {
    const keys = Object.keys(updates);
    for (let i = 0; i < keys.length; i += 2000) {
      const chunk: Record<string, null> = {};
      for (const k of keys.slice(i, i + 2000)) chunk[k] = null;
      await rtdb.ref('realrankus_visit').update(chunk);
    }
  }

  return { dryRun, cutoffDate, removedDateKeys, affectedNodes };
}

async function cleanupLegacyLikesCore(dryRun = false) {
  const db = admin.firestore();
  const regionDocs = await db.collection('realrankus_complex_like').listDocuments();
  let deletedDocs = 0;

  let batch = db.batch();
  let opCount = 0;
  const commitBatch = async () => {
    if (!dryRun && opCount > 0) {
      await batch.commit();
      batch = db.batch();
      opCount = 0;
    }
  };

  for (const regionDocRef of regionDocs) {
    const complexCols = await regionDocRef.listCollections();
    for (const complexCol of complexCols) {
      const snap = await complexCol.get();
      for (const docSnap of snap.docs) {
        deletedDocs += 1;
        if (!dryRun) {
          batch.delete(docSnap.ref);
          opCount += 1;
          if (opCount >= 400) await commitBatch();
        }
      }
    }
    if (!dryRun) {
      batch.delete(regionDocRef);
      opCount += 1;
      if (opCount >= 400) await commitBatch();
    }
  }
  await commitBatch();

  return { dryRun, deletedDocs, legacyRegions: regionDocs.length };
}

async function cleanupLegacyTalkMapFieldsCore(dryRun = false) {
  const db = admin.firestore();
  const complexSnap = await db.collectionGroup('complex').get();

  let cleanedDocs = 0;
  let removedFields = 0;
  let skippedUnverified = 0;

  let batch = db.batch();
  let opCount = 0;
  const commitBatch = async () => {
    if (!dryRun && opCount > 0) {
      await batch.commit();
      batch = db.batch();
      opCount = 0;
    }
  };

  for (const docSnap of complexSnap.docs) {
    if (!docSnap.ref.path.startsWith('realrankus_comment/')) continue;
    const data = docSnap.data() || {};
    const commentKeys = Object.keys(data).filter((k) => k.startsWith('comment_'));
    if (commentKeys.length === 0) continue;

    // Safety check: verify every comment_* key exists in posts subcollection before deleting
    const postsSnap = await docSnap.ref.collection('posts').get();
    const postIds = new Set<string>();
    postsSnap.forEach((p) => postIds.add(p.id));

    const allVerified = commentKeys.every((k) => postIds.has(k));
    if (!allVerified) {
      skippedUnverified += 1;
      continue;
    }

    const delUpdate: Record<string, any> = {};
    for (const k of commentKeys) {
      delUpdate[k] = admin.firestore.FieldValue.delete();
      removedFields += 1;
    }
    cleanedDocs += 1;

    if (!dryRun) {
      batch.update(docSnap.ref, delUpdate);
      opCount += 1;
      if (opCount >= 350) await commitBatch();
    }
  }

  await commitBatch();
  return { dryRun, cleanedDocs, removedFields, skippedUnverified };
}

/**
 * Daily KST 04:00 scheduled job: rebuild rolling 30-day visit summaries
 * and purge visit date buckets older than 35 days.
 */
export const rebuildRecentVisitSummaries = onSchedule(
  {
    schedule: '0 4 * * *',
    timeZone: 'Asia/Seoul',
    region: 'asia-northeast3',
    memory: '512MiB',
    timeoutSeconds: 540,
  },
  async () => {
    const summaryResult = await rebuildRecentVisitSummariesCore(false);
    const purgeResult = await cleanupLegacyVisitsCore(false, 35);
    console.log('[rebuildRecentVisitSummaries] completed:', { summaryResult, purgeResult });
  }
);

/**
 * Admin-only HTTP endpoint to run DB migration tasks:
 * ?task=visits|likes|talks|all&dryRun=0|1
 */
export const runDbMigration = onRequest(
  {
    region: 'asia-northeast3',
    memory: '1GiB',
    timeoutSeconds: 540,
    cors: true,
  },
  async (req, res) => {
    const auth = await verifyAdminRequest(req);
    if (!auth.ok) {
      res.status(403).json({ ok: false, error: auth.error });
      return;
    }

    const task = String(req.query.task || 'all').toLowerCase();
    const dryRun = String(req.query.dryRun || '0') === '1';

    try {
      const result: Record<string, any> = { ok: true, task, dryRun, executedBy: auth.email };
      if (task === 'visits' || task === 'all') {
        result.visits = await rebuildRecentVisitSummariesCore(dryRun);
      }
      if (task === 'likes' || task === 'all') {
        result.likes = await migrateUserLikesCore(dryRun);
      }
      if (task === 'talks' || task === 'all') {
        result.talks = await migrateTalksToSubcollectionCore(dryRun);
      }
      res.status(200).json(result);
    } catch (err: any) {
      console.error('[runDbMigration] failed:', err);
      res.status(500).json({ ok: false, error: err?.message || String(err) });
    }
  }
);

/**
 * Admin-only HTTP endpoint to cleanup legacy DB data after cutover verification:
 * ?task=visits_old|likes|talks|all&dryRun=0|1&confirm=DELETE_LEGACY_DATA
 */
export const runLegacyDbCleanup = onRequest(
  {
    region: 'asia-northeast3',
    memory: '1GiB',
    timeoutSeconds: 540,
    cors: true,
  },
  async (req, res) => {
    const auth = await verifyAdminRequest(req);
    if (!auth.ok) {
      res.status(403).json({ ok: false, error: auth.error });
      return;
    }

    const task = String(req.query.task || 'all').toLowerCase();
    const dryRun = String(req.query.dryRun || '1') === '1';
    const confirm = String(req.query.confirm || '');

    if (!dryRun && confirm !== 'DELETE_LEGACY_DATA') {
      res.status(400).json({
        ok: false,
        error: 'Pass confirm=DELETE_LEGACY_DATA (or dryRun=1 to preview)',
      });
      return;
    }

    try {
      const result: Record<string, any> = { ok: true, task, dryRun, executedBy: auth.email };
      if (task === 'visits_old' || task === 'all') {
        result.visits_old = await cleanupLegacyVisitsCore(dryRun, 35);
      }
      if (task === 'likes' || task === 'all') {
        result.likes = await cleanupLegacyLikesCore(dryRun);
      }
      if (task === 'talks' || task === 'all') {
        result.talks = await cleanupLegacyTalkMapFieldsCore(dryRun);
      }
      res.status(200).json(result);
    } catch (err: any) {
      console.error('[runLegacyDbCleanup] failed:', err);
      res.status(500).json({ ok: false, error: err?.message || String(err) });
    }
  }
);
