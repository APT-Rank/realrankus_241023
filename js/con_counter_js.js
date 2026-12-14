/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-13: resolve chart/search bugs, guard CDN/SDK init, add local jQuery fallback and inline notices
 */
// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAivJVoqhrDQzuslEAoizhb5ByGhpQGHzE",
  authDomain: "aptrank-cc61b.firebaseapp.com",
  databaseURL: "https://aptrank-cc61b-default-rtdb.firebaseio.com",
  projectId: "aptrank-cc61b",
  storageBucket: "aptrank-cc61b.appspot.com",
  messagingSenderId: "987401326011",
  appId: "1:987401326011:web:d5a08de82a2aa2aed7489e",
  measurementId: "G-LSBHV7N1ND"
};

var default_db = null;
var sub01_db = null;
var sub02_db = null;
var sub03_db = null;
var sub04_db = null;
var sub05_db = null;
var sub06_db = null;
var requestReport_db = null;
var db_list = [];
var comment_db = null;
var database = null;
var dbRef = null;
var docRef = "";

if (typeof firebase !== "undefined" && firebase && typeof firebase.initializeApp === "function") {
  try {
    default_db = firebase.apps && firebase.apps.length ? firebase.app() : firebase.initializeApp(firebaseConfig);
    sub01_db = firebase.initializeApp({
      databaseURL: "https://realrankus-sub01.firebaseio.com/"
    }, 'sub01_db');
    sub02_db = firebase.initializeApp({
      databaseURL: "https://realrankus-sub02.firebaseio.com/"
    }, 'sub02_db');
    sub03_db = firebase.initializeApp({
      databaseURL: "https://realrankus-sub03.firebaseio.com/"
    }, 'sub03_db');
    sub04_db = firebase.initializeApp({
      databaseURL: "https://realrankus-sub04.firebaseio.com/"
    }, 'sub04_db');
    sub05_db = firebase.initializeApp({
      databaseURL: "https://realrankus-sub05.firebaseio.com/"
    }, 'sub05_db');
    sub06_db = firebase.initializeApp({
      databaseURL: "https://realrankus-sub06.firebaseio.com/"
    }, 'sub06_db');
    requestReport_db = firebase.initializeApp({
      databaseURL: "https://realrankus-report.firebaseio.com/"
    }, 'requestReport_db');

    db_list = [sub01_db, sub02_db, sub03_db, sub04_db, sub05_db];

    if (typeof firebase.firestore === "function") {
      comment_db = firebase.firestore();
    }
    if (typeof firebase.database === "function") {
      database = firebase.database();
      dbRef = database.ref();
    }
  } catch (e) {
    console.warn("con_counter_js firebase init failed", e);
  }
}

var today = new Date()
var today_year = today.getFullYear();
var today_month = dateReturn((today.getMonth() + 1))
var today_day = dateReturn(today.getDate());
var today_num = Number("" + today_year + today_month + today_day)
var today_str = today_year + "-" + today_month + "-" + today_day

function dateReturn(n) {
  return n < 10 ? "0" + n : n
}

function checkCounter() {
  if (!dbRef) return;
  var AppleLogging = localStorage.getItem("AppleLogging");
  if (AppleLogging) { }
  else {
    dbRef.child("DailyConnection").child(today_str).get().then((snapshot) => {
      if (snapshot.exists()) {
        //countUp(pageName)
      } else {
        addDB()
      }
    }).catch((error) => {
      console.error(error);
    });
  }
}

function addDB() {
  // 데이터 저장
  var aptrank_region_list = {}
  for (var i = 0; i < inSeoul.length; i++) {
    aptrank_region_list[inSeoul[i][1]] = 0
  }
  for (var i = 0; i < inBusan.length; i++) {
    aptrank_region_list[inBusan[i][1]] = 0
  }
  for (var i = 0; i < inDaegu.length; i++) {
    aptrank_region_list[inDaegu[i][1]] = 0
  }
  for (var i = 0; i < inIncheon.length; i++) {
    aptrank_region_list[inIncheon[i][1]] = 0
  }
  for (var i = 0; i < inGwangju.length; i++) {
    aptrank_region_list[inGwangju[i][1]] = 0
  }
  for (var i = 0; i < inUlsan.length; i++) {
    aptrank_region_list[inUlsan[i][1]] = 0
  }
  for (var i = 0; i < inSejong.length; i++) {
    aptrank_region_list[inSejong[i][1]] = 0
  }
  for (var i = 0; i < inGyeonggi.length; i++) {
    aptrank_region_list[inGyeonggi[i][1]] = 0
  }
  for (var i = 0; i < inNewGangwondo.length; i++) {
    aptrank_region_list[inNewGangwondo[i][1]] = 0
  }
  for (var i = 0; i < inChungcheongbukdo.length; i++) {
    aptrank_region_list[inChungcheongbukdo[i][1]] = 0
  }
  for (var i = 0; i < inChungcheongnamdo.length; i++) {
    aptrank_region_list[inChungcheongnamdo[i][1]] = 0
  }
  for (var i = 0; i < inJeollabukdo.length; i++) {
    aptrank_region_list[inJeollabukdo[i][1]] = 0
  }
  for (var i = 0; i < inJeollanamdo.length; i++) {
    aptrank_region_list[inJeollanamdo[i][1]] = 0
  }
  for (var i = 0; i < inGyeongsangbukdo.length; i++) {
    aptrank_region_list[inGyeongsangbukdo[i][1]] = 0
  }
  for (var i = 0; i < inGyeongsangnamdo.length; i++) {
    aptrank_region_list[inGyeongsangnamdo[i][1]] = 0
  }
  for (var i = 0; i < inJejudo.length; i++) {
    aptrank_region_list[inJejudo[i][1]] = 0
  }

  database.ref("DailyConnection/" + today_str + "/aptrank").set({
    "DayCount": 0,
    "region": aptrank_region_list
  })
  database.ref("DailyConnection/" + today_str + "/aptrank_PRICE").set({
    "DayCount": 0,
    "region": aptrank_region_list
  })
  database.ref("DailyConnection/" + today_str + "/aptrank_THEME").set({
    "DayCount": 0,
  })
  database.ref("DailyConnection/" + today_str + "/aptrank_BIZ").set({
    "DayCount": 0,
  })
  database.ref("DailyConnection/" + today_str + "/aptrank_NEWS").set({
    "DayCount": 0,
  })
  database.ref("DailyConnection/" + today_str + "/aptrank_OP").set({
    "DayCount": 0,
  })
  database.ref("DailyConnection/" + today_str + "/MoneyFlow").set({
    "DayCount": 0,
  })
  database.ref("DailyConnection/" + today_str + "/cityclass").set({
    "DayCount": 0,
  })
  database.ref("DailyConnection/" + today_str + "/aptrank_PriceCal").set({
    "DayCount": 0,
  })
  database.ref("DailyConnection/" + today_str + "/aptrankBIZ_DS").set({
    "DayCount": 0,
  })
  database.ref("DailyConnection/" + today_str + "/aptrankBIZ_DS_PriceCal").set({
    "DayCount": 0,
  })
  database.ref("DailyConnection/" + today_str + "/aptrankBIZ_KT").set({
    "DayCount": 0,
  })
  database.ref("DailyConnection/" + today_str + "/aptrankBIZ_KT_PriceCal").set({
    "DayCount": 0,
  })
}

function countUp(pageName) {
  if (typeof firebase === "undefined" || !firebase || !firebase.apps || !firebase.apps.length || typeof firebase.database !== "function") {
    return;
  }
  try {
    const updates = {};
    updates["DailyConnection/" + today_str + "/" + pageName + "/DayCount"] = firebase.database.ServerValue.increment(1);
    firebase.database().ref().update(updates);
  } catch (e) {
    console.warn("countUp failed", e);
  }
}

function regionCountUp(pageName, regionName) {
  if (typeof firebase === "undefined" || !firebase || !firebase.apps || !firebase.apps.length || typeof firebase.database !== "function") {
    return;
  }
  try {
    const updates = {};
    updates["DailyConnection/" + today_str + "/" + pageName + "/region/" + regionName] = firebase.database.ServerValue.increment(1);
    firebase.database().ref().update(updates);
  } catch (e) {
    console.warn("regionCountUp failed", e);
  }
}

checkCounter()