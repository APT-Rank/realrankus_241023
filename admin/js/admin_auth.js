/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-07: isolate admin dashboard in /admin and add all-services analytics tracker
 */
var auth_id = 'aptranking@gmail.com';
var auth_uid = 'HbfdqhikSZfwzW44MO7Mzng8Fsi2';
var ADMIN_ALLOWED_EMAILS = [
  'aptranking@gmail.com',
  'anitooni@gmail.com',
  'anitooni82@naver.com'
];
var ADMIN_ALLOWED_UIDS = [
  'HbfdqhikSZfwzW44MO7Mzng8Fsi2'
];

function isAllowedAdminUser(user) {
  if (!user) return false;
  var uid = String(user.uid || '').trim();
  var email = String(user.email || '').trim().toLowerCase();
  if (uid && ADMIN_ALLOWED_UIDS.indexOf(uid) !== -1) return true;
  if (email && ADMIN_ALLOWED_EMAILS.indexOf(email) !== -1) return true;
  return false;
}