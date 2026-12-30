import { setGlobalOptions } from 'firebase-functions/v2';

setGlobalOptions({ region: 'asia-northeast3' });

export { generateReportAI } from './report/geminiReportAI';
export { confirmReportPayment } from './payment/confirmPayment';
export { sendTopicPush, sendUserPush } from './push/pushService';
export {
  ingestDailyDeals,
  flushPendingFavoritePushes,
  flushPendingFavoritePushesNow,
} from './push/dailyDealPush';
export { onRankusTalkWritten, onRankusTalkPostWritten } from './push/talkPush';
export {
  rebuildRecentVisitSummaries,
  runDbMigration,
  runLegacyDbCleanup,
} from './maintenance/dbOverhaul';
