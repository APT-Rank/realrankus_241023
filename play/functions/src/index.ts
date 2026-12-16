import * as admin from 'firebase-admin';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onCall, HttpsError } from 'firebase-functions/v2/https';

setGlobalOptions({ region: 'asia-northeast3' });

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const rtdb = admin.database();
const SEASON_ID = 'season_1_seoul';

/**
 * 1. Join Season (Firestore PLAY_PLAYER / PLAY_PLAYER_ASSET / PLAY_PLAYER_LIFE_STATE + RTDB presence)
 */
export const playJoinSeason = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  }
  const uid = request.auth.uid;
  const nickname = String(request.data?.nickname || '서울주민').slice(0, 16);
  const avatarId = String(request.data?.avatar_id || 'squirrel');

  const docId = `${SEASON_ID}_${uid}`;
  const playerRef = db.collection('PLAY_PLAYER').doc(docId);
  const existing = await playerRef.get();
  if (existing.exists) {
    return { status: 'ALREADY_JOINED', player_id: uid };
  }

  const now = admin.firestore.FieldValue.serverTimestamp();
  const batch = db.batch();

  batch.set(
    db.collection('PLAY_SEASON').doc(SEASON_ID),
    {
      season_id: SEASON_ID,
      status: 'ACTIVE',
      active_region_scope: 'SEOUL_ONLY',
      participant_composition: 'HYBRID_AI',
      supply_policy: 'FIXED_ONE',
      updated_at: now,
    },
    { merge: true }
  );

  batch.set(playerRef, {
    player_id: uid,
    user_id: uid,
    research_participant_id: `RP_${uid.slice(0, 12)}`,
    nickname,
    avatar_id: avatarId,
    season_id: SEASON_ID,
    participant_type: 'HUMAN',
    status: 'ACTIVE',
    joined_at: now,
  });

  batch.set(db.collection('PLAY_PLAYER_ASSET').doc(docId), {
    player_id: uid,
    season_id: SEASON_ID,
    cash_total: 700_000_000,
    cash_available: 700_000_000,
    cash_locked: 0,
    debt_total: 0,
    property_count: 0,
    property_value: 0,
    financial_asset_total: 0,
    net_worth: 700_000_000,
    housing_status: 'HOMELESS',
    last_processed_period: 0,
    updated_at: now,
  });

  batch.set(db.collection('PLAY_PLAYER_LIFE_STATE').doc(docId), {
    player_id: uid,
    season_id: SEASON_ID,
    action_points_available: 2,
    career_level: 1,
    career_xp: 0,
    lifestyle_tier: 'STANDARD',
    qol_score: 72,
    qol_cumulative_sum: 72,
    stress_score: 18,
    burnout_remaining_months: 0,
    burnout_count: 0,
    household_type: 'SINGLE',
    unlocked_titles: ['서울 새내기'],
    life_event_choices: {},
    updated_at: now,
  });

  await batch.commit();

  await rtdb.ref(`play_seoul_v1/seasons/${SEASON_ID}/presence/${uid}`).set({
    nickname,
    avatar_id: avatarId,
    online_at: Date.now(),
  });

  return { status: 'JOINED', player_id: uid };
});

/**
 * 2. Sync Player Asset & Life Snapshot to Firestore (Server-authoritative mirror from RTDB/Client)
 */
export const playSyncPlayerSnapshot = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  }
  const uid = request.auth.uid;
  const p = request.data?.player;
  if (!p || typeof p !== 'object') {
    throw new HttpsError('invalid-argument', 'player 데이터가 필요합니다.');
  }

  const docId = `${SEASON_ID}_${uid}`;
  const now = admin.firestore.FieldValue.serverTimestamp();
  const batch = db.batch();

  batch.set(
    db.collection('PLAY_PLAYER_ASSET').doc(docId),
    {
      player_id: uid,
      season_id: SEASON_ID,
      cash_total: Math.max(0, Math.round(Number(p.cash_total || 0))),
      cash_available: Math.max(0, Math.round(Number(p.cash_available || 0))),
      cash_locked: Math.max(0, Math.round(Number(p.cash_locked || 0))),
      debt_total: Math.max(0, Math.round(Number(p.debt_total || 0))),
      property_count: Math.max(0, Math.round(Number(p.property_count || 0))),
      property_value: Math.max(0, Math.round(Number(p.property_value || 0))),
      net_worth: Math.round(Number(p.net_worth || 0)),
      housing_status: String(p.housing_status || 'HOMELESS'),
      last_processed_period: Math.max(0, Math.round(Number(p.last_processed_period || 0))),
      fire_rate: Number(p.fire_rate || 0),
      updated_at: now,
    },
    { merge: true }
  );

  batch.set(
    db.collection('PLAY_PLAYER_LIFE_STATE').doc(docId),
    {
      player_id: uid,
      season_id: SEASON_ID,
      action_points_available: Math.max(0, Math.min(6, Math.round(Number(p.action_points_available || 0)))),
      career_level: Math.max(1, Math.min(10, Math.round(Number(p.career_level || 1)))),
      career_xp: Math.max(0, Math.round(Number(p.career_xp || 0))),
      lifestyle_tier: String(p.lifestyle_tier || 'STANDARD'),
      qol_score: Math.max(0, Math.min(100, Math.round(Number(p.qol_score || 70)))),
      stress_score: Math.max(0, Math.min(100, Math.round(Number(p.stress_score || 0)))),
      burnout_remaining_months: Math.max(0, Math.round(Number(p.burnout_remaining_months || 0))),
      burnout_count: Math.max(0, Math.round(Number(p.burnout_count || 0))),
      household_type: String(p.household_type || 'SINGLE'),
      unlocked_titles: Array.isArray(p.unlocked_titles) ? p.unlocked_titles.slice(0, 30) : [],
      updated_at: now,
    },
    { merge: true }
  );

  await batch.commit();
  return { ok: true };
});

/**
 * 3. Record Immutable Property Transaction to Firestore Ledger
 */
export const playRecordTransaction = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  }
  const uid = request.auth.uid;
  const tx = request.data?.transaction;
  if (!tx || typeof tx !== 'object') {
    throw new HttpsError('invalid-argument', 'transaction 데이터가 필요합니다.');
  }

  const txId = String(tx.transaction_id || `tx_${Date.now()}`);
  await db
    .collection('PLAY_PROPERTY_TRANSACTION')
    .doc(txId)
    .set({
      transaction_id: txId,
      season_id: SEASON_ID,
      simulation_period: Math.round(Number(tx.simulation_period || 0)),
      market_type: String(tx.market_type || 'PRIMARY'),
      property_id: String(tx.property_id || ''),
      buyer_id: uid,
      seller_id: String(tx.seller_id || 'PRIMARY_POOL'),
      execution_price: Math.round(Number(tx.execution_price || 0)),
      total_fee: Math.round(Number(tx.total_fee || 0)),
      buyer_fee: Math.round(Number(tx.buyer_fee || 0)),
      seller_fee: Math.round(Number(tx.seller_fee || 0)),
      loan_amount: Math.round(Number(tx.loan_amount || 0)),
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });

  return { ok: true, transaction_id: txId };
});

/**
 * 4. Backstage Non-blocking Research Telemetry Collector (DLQ-backed)
 */
export const playLogExposure = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', '로그인이 필요합니다.');
  }
  const uid = request.auth.uid;
  const eventType = String(request.data?.event_type || 'SCREEN_VIEW');
  const period = Math.round(Number(request.data?.period || 0));
  const payload = request.data?.payload || {};

  try {
    await db.collection('RESEARCH_EVENTS').add({
      season_id: SEASON_ID,
      player_id: uid,
      period,
      event_type: eventType,
      payload,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });
  } catch (err) {
    await db.collection('RESEARCH_EVENTS_DLQ').add({
      season_id: SEASON_ID,
      player_id: uid,
      period,
      event_type: eventType,
      payload,
      error: String(err),
      created_at: admin.firestore.FieldValue.serverTimestamp(),
    });
  }
  return { ok: true };
});
