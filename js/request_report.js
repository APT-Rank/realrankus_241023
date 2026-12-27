/*
 * [RealRankus 업데이트 이력 (2026-12-16 ~ 2026-12-21)]
 * - 2026-12-20: 리얼리포트 2.0 4단계 위저드(기본정보·예산 / 위치·희망지역 / 우선순위 / 최종정보확인) 리디자인, 3단계 예산 매칭 기준, 1글자 실시간 카카오 장소 후보 드롭다운, 개편 행정구역(전남광주시·전북도) 및 1→4 동적 지역 추가/삭제 개선, 관리자 자동 생성 엔진 직결
 * - 2026-12-21: 토스트/안내 문구 격식체 통일, 일반 유저 배너 숨김(관리자 및 로컬 서버 전용 노출 + ?as_user=1 미리보기) 및 관리자 로그인 후 리스트 배너(.report_banner) 3번째 카드(.listBox2) 뒤 위치 보정 적용
 */
/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-13: resolve chart/search bugs, guard CDN/SDK init, add local jQuery fallback and inline notices
 */
function tSafe(key, fallback) {
  return (typeof t === 'function') ? t(key, fallback) : fallback;
}
var tRegionSafe = function(code, name) {
  return (typeof tRegion === 'function') ? tRegion(code, name) : name;
};
var tDistrictSafe = function(code, name) {
  return (typeof tDistrict === 'function') ? tDistrict(code, name) : name;
};
function formatBudget(value) {
  if (typeof window.LANG !== 'undefined' && window.LANG === 'en') {
    return Number(value).toLocaleString('en-US') + " KRW";
  }
  return numberToKorean(value) + " 원";
}

/* Report Data Variables */
var report_text = ""
var complex_value_div = []
var complex_raw_list = []
var customer_name = ""

var req_detailMap = ""
var req_detailMarker = ""
var req_detailMap2 = ""
var req_detailMarker2 = ""

var fav_point_x = 127.0473774
var fav_point_y = 37.51733193
var fav_point2_enabled = false
var fav_point2_x = 127.1105633
var fav_point2_y = 37.3947613

var budget_cash = 0
var budget_loan = 0

var fav_point_address = ""
var fav_point2_address = ""

var movingMethod = 'public'
var movingMethod2 = 'public'
var fav_point_balance = 'balanced'

var priority_living = 100
var priority_trans = 100
var priority_infra = 100
var priority_edu = 100

var wanted_region = [["Seoul","1168000000_Seoul_Gangnam"]]
var wanted_region_str = ["서울시 강남구"]

var report_banner_text = [
  "나의 소득과 예산에 딱 맞는 단지, 맞춤형 리포트로 확인하세요.",
  "내 생애주기를 분석해 최적의 아파트를 추천하는 1:1 전용 보고서",
  "\"현금 8억, 대출 4억\" 내 자금 상황에서 갈 수 있는 최선의 단지는?",
  "나를 위한, 나에게만 최적화된 단지 추천 리스트를 받아보세요",
  "가족 구성과 연소득을 분석해 도출한 우리 가족 최적의 입지 분석",
  "남들의 추천 말고, 당신의 라이프스타일에 맞춘 아파트 추천 리포트",
  "커리어 상승기, 당신의 생애주기에 최적화된 단지를 골라드립니다",
  "예산 12억 원으로 매수 가능한 '최고 등급 단지', 리포트로 정리해 드립니다",
  "주거·교통·인프라·교육, 당신의 중심에 맞춘 단지 추천 리포트",
  "내가 원하는 지역에서 예산에 딱 맞는 아파트 10곳을 추천해 드립니다",
  "단순 순위가 아닌, 당신의 예산을 반영한 '예상 도달 가격' 분석 리포트",
  "2,000세대 대단지부터 초품아까지, 당신의 조건으로 필터링한 결과 보고서",
  "당신의 정보를 데이터 파이프라인으로 분석한 정밀 단지 추천 리포트",
  "\"어디 살아야 할까?\" 고민된다면, 당신의 상황을 반영한 리포트를 발행해 보세요",
  "당신의 예산과 생애주기에 맞는 단지만 추천하는 리포트",
  "리얼랭커스 AI가 당신의 데이터를 분석해 작성한 1:1 주거 전략 보고서",
  "내 집 마련의 막막함, 내 조건을 반영한 맞춤형 보고서로 해결하세요",
  "가용 예산 내에서 누릴 수 있는 최고의 입지를 리포트로 제안합니다",
  "지금 내 상황에 맞는 '아파트 추천 리포트' 발행하기",
  "나만의 조건 입력하고 1:1 맞춤형 단지 분석 보고서 받기",
  "당신만을 위한 '리얼랭커스 추천 보고서'를 지금 바로 확인해 보세요",
  "복잡한 부동산 고민, 당신의 정보를 반영한 단 한 권의 리포트로 끝내세요",
  "내 가족의 미래를 위한 현명한 선택, 맞춤형 추천 리포트로 확인하세요",
  "내 예산에 맞는 최고 등급 단지 추천 리포트",
  "당신의 정보를 분석한 1:1 아파트 보고서",
  "상황 맞춤형 단지 큐레이션 리포트 서비스",
  "예산과 생애주기에 최적화된 아파트 보고서",  
]

var age_description = [
  "사회초년, 결혼준비",
  "신혼, 자녀출산",
  "커리어상승, 자녀양육",
  "커리어최고, 자녀학령",
  "관리/임원급, 자녀성년",
  "커리어하강/은퇴, 자녀독립",
  "노후, 후대양성",
]
/* Report Data Variables End*/

if (typeof window.isRealRankusAdminUser !== 'function') {
  window.isRealRankusAdminUser = function () {
    try {
      if (localStorage.getItem('rr_master_as_normal_user') === '1') {
        return false;
      }
      var qs = new URLSearchParams(window.location.search || '');
      if (qs.get('as_user') === '1' || qs.get('admin') === '0' || qs.get('guest') === '1') {
        return false;
      }
    } catch (e) {}
    var host = (window.location && window.location.hostname ? window.location.hostname : '').toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') {
      return true;
    }
    var user = null;
    try {
      if (typeof firebase !== 'undefined' && firebase.auth) {
        user = firebase.auth().currentUser;
      }
    } catch (e) {}
    if (!user) return false;
    var uid = String(user.uid || '').trim();
    var email = String(user.email || '').trim().toLowerCase();
    if (!email && Array.isArray(user.providerData)) {
      for (var p = 0; p < user.providerData.length; p++) {
        if (user.providerData[p] && user.providerData[p].email) {
          email = String(user.providerData[p].email).trim().toLowerCase();
          break;
        }
      }
    }
    var allowedUids = ['HbfdqhikSZfwzW44MO7Mzng8Fsi2'];
    var allowedEmails = ['aptranking@gmail.com', 'anitooni@gmail.com', 'anitooni82@naver.com'];
    if (uid && allowedUids.indexOf(uid) !== -1) return true;
    if (email && allowedEmails.indexOf(email) !== -1) return true;
    return false;
  };
}

var report_banner_html = ""
function reportBannerHtml(){
  var short_region_name = $("#gungu option:selected").text();
  //short_region_name이 2 단어 이상인 경우, 마지막 단어만 추출
  if(short_region_name.indexOf(" ") != -1){
    var name_parts = short_region_name.split(" ");
    short_region_name = name_parts[name_parts.length - 1];
  }

  if (typeof window.LANG !== 'undefined' && window.LANG === 'en') {
    var bannerTemplate = tSafe('ui.report.banner_template', 'The standard for buying your first home in {region}, Real Report (29,900 KRW)');
    var bannerTemplateMobile = tSafe('ui.report.banner_template_mobile', 'The standard for buying your first home in {region},<br/>Real Report (29,900 KRW)');
    var bannerMapTemplate = tSafe('ui.report.banner_map_template', 'The standard for buying your first home in {region}, Real Report');
    var bannerMapTemplateMobile = tSafe('ui.report.banner_map_template_mobile', 'The standard for buying your first home in {region},<br/>Real Report');

    var currentTemplate = isMobile ? bannerTemplateMobile : bannerTemplate;
    random_banner_text = currentTemplate.replace('{region}', short_region_name);

    var currentMapTemplate = isMobile ? bannerMapTemplateMobile : bannerMapTemplate;
    random_banner_text_map = currentMapTemplate.replace('{region}', short_region_name);
  } else {
    random_banner_text = short_region_name + "에서 처음 집 살 때 실패하지 않는 기준, 리얼 리포트 (29,900원)"
    random_banner_text_map = random_banner_text

    if(isMobile && random_banner_text.length > 30){
      //random_banner_text를 두 줄로 나누기
      var mid_index = Math.floor(random_banner_text.length / 2)
      var split_index = random_banner_text.indexOf(" ", mid_index)
      if(split_index == -1){
        split_index = mid_index
      }
      random_banner_text = random_banner_text.substring(0, split_index) + "<br/>" + random_banner_text.substring(split_index + 1)
    }

    if(isMobile && random_banner_text_map.length > 18){
      //random_banner_text를 두 줄로 나누기
      random_banner_text_map = random_banner_text_map.replace(" (29,900원)", "")
      var mid_index = Math.floor(random_banner_text_map.length / 2)
      var split_index = random_banner_text_map.indexOf(" ", mid_index)
      if(split_index == -1){
        split_index = mid_index
      }
      random_banner_text_map = random_banner_text_map.substring(0, split_index) + "<br/>" + random_banner_text_map.substring(split_index + 1)
    }  
  }

  var isAdminUser = typeof window.isRealRankusAdminUser === "function" && window.isRealRankusAdminUser();
  report_banner_html = isAdminUser
    ? `
  <div class="report_banner" onClick="openReportRequestModal()">
      ${random_banner_text}
  </div>
  `
    : "";

  $("#map_banner").html(random_banner_text_map)
  if (!isAdminUser) {
    $("#map_banner").hide();
    $(".report_banner").hide();
  }
}

(function bindAdminRealReportBannerSync() {
  if (typeof window === "undefined") return;
  function syncRealReportAdminVisibility() {
    var isAdmin = typeof window.isRealRankusAdminUser === "function" && window.isRealRankusAdminUser();
    if (isAdmin) {
      if (!report_banner_html && typeof reportBannerHtml === "function") {
        reportBannerHtml();
      }
      if (!isMobile || (typeof mobile_mode !== "undefined" && mobile_mode === "map")) {
        if (typeof selectedSubRegion === "undefined" || (selectedSubRegion !== "1000000000_Korea" && !String(selectedSubRegion).endsWith("_Top300"))) {
          $("#map_banner").show();
        }
      }
      var dataListEl = document.getElementById("dataList");
      if (report_banner_html && dataListEl) {
        var visibleCards = [];
        var currentCards = dataListEl.querySelectorAll(".listBox2");
        for (var v = 0; v < currentCards.length; v++) {
          if (currentCards[v].style.display !== "none") {
            visibleCards.push(currentCards[v]);
          }
        }
        var existingBanner = dataListEl.querySelector(".report_banner");
        if (visibleCards.length > 0) {
          if (!existingBanner) {
            var tempWrap = document.createElement("div");
            tempWrap.innerHTML = report_banner_html.trim();
            existingBanner = tempWrap.firstElementChild;
          }
          if (existingBanner) {
            var blankListEl = document.getElementById("blankList");
            if (visibleCards.length >= 3) {
              visibleCards[2].insertAdjacentElement("afterend", existingBanner);
            } else if (blankListEl && blankListEl.parentNode === dataListEl) {
              dataListEl.insertBefore(existingBanner, blankListEl);
            } else {
              dataListEl.appendChild(existingBanner);
            }
          }
        }
      }
      if (typeof window.$ === "function") {
        $(".report_banner").show();
      }
    } else {
      if (typeof window.$ === "function") {
        $("#map_banner").hide();
        $(".report_banner").hide();
      }
    }
  }
  window.addEventListener("load", function () {
    syncRealReportAdminVisibility();
    try {
      if (typeof firebase !== "undefined" && firebase.auth) {
        firebase.auth().onAuthStateChanged(function () {
          setTimeout(syncRealReportAdminVisibility, 120);
        });
      }
    } catch (e) {}
  });
})();

function requestReportModal(){
  reportBannerHtml()
  //console.log("requestReport called")
  
  var tInfo = tSafe('ui.report.step_customer_info', '① 고객 정보');
  var tDesc = tSafe('ui.report.step_customer_desc', '고객님의 부동산 맞춤 리포트를 작성하기 위해 아래 정보를 입력해 주세요.<br/> 고객님의 이름은 리포트 발행 전, 입금 계좌 일치 여부 확인에 사용되며, 이메일 주소는 발행되는 리포트를 받는 데 사용됩니다.<br/> 리포트 발행 비용은 29,900원이며, 입금 확인 후 24시간 이내에 리포트가 발행되어 이메일로 전송됩니다.');
  var tName = tSafe('ui.report.customer_name', '고객이름');
  var tEmail = tSafe('ui.report.customer_email', '이메일');
  var tEnterDomain = tSafe('ui.report.enter_domain', '직접 입력');
  var tAge = tSafe('ui.report.customer_age', '고객연령');
  var tFamily = tSafe('ui.report.customer_family', '가족구성');
  var tChildren = tSafe('ui.report.customer_children', '자녀구성');
  var tChildrenType = tSafe('ui.report.customer_children_type', '자녀구성구분');
  var tIncome = tSafe('ui.report.customer_income', '가족연소득');

  var tBudget = tSafe('ui.report.step_budget', '② 예산 설정');
  var tBudgetDesc = tSafe('ui.report.step_budget_desc', '\'사용 가능 예산\'은 고객님이 실제로 사용할 수 있는 예산을 의미하고, \'대출 가능 금액\'은 고객님이 대출을 통해 추가로 사용할 수 있는 금액을 의미합니다.<br/> 예를 들어, 고객님의 사용 가능 예산이 3억원이고, 대출 가능 금액이 2억원인 경우, 총 5억원의 예산으로 부동산이 추천됩니다.');
  var tBudgetCash = tSafe('ui.report.budget_cash', '사용 가능 예산');
  var tBudgetLoan = tSafe('ui.report.budget_loan', '대출 가능 금액');
  var tWon = tSafe('ui.report.currency_unit', '원');
  
  var tLocation = tSafe('ui.report.step_location', '③ 자주 가는 위치');
  var tLocationDesc = tSafe('ui.report.step_location_desc', '먼저 "대중교통이동" 또는 "자차이동" 중 하나는 선택한 뒤, 아래 지도에서 자주 가는 위치를 설정해 주세요.<br/> 자주 가는 위치는 일반적으로 직장의 위치를 의미하며, 설정된 위치를 기준으로 선택된 대중교통 또는 자차로의 이동 시간을 고려한 단지가 추천됩니다.');
  var tPublic = tSafe('ui.report.public_transport', '대중교통이동');
  var tDriving = tSafe('ui.report.driving', '자차이동');
  var tSearchMap = tSafe('ui.report.search_map', '지도이동');

  var tDistricts = tSafe('ui.report.step_preferred_districts', '④ 원하는 지역');
  var tDistrictsDesc = tSafe('ui.report.step_preferred_districts_desc', '고객님께서 선호하는 지역을 군구 단위로 최대 4곳까지 선택해 주세요. 선택된 지역에서 예산 내의 단지가 우선적으로 추천됩니다.');
  var tAddRegion = tSafe('ui.report.add_region', '+ 지역추가');

  var tPriorities = tSafe('ui.report.step_priorities', '⑤ 중요도 선정');
  var tPrioritiesDesc = tSafe('ui.report.step_priorities_desc', '고객님께서 중요하게 생각하시는 항목들의 우선순위를 설정해 주세요. 각 항목의 중요도에 따라 단지 추천 시 반영됩니다.<br/> 단, 모든 항목의 중요도를 동일하게 설정할 경우, 균형 잡힌 단지 추천이 이루어집니다.');
  
  var tLivingLabel = tSafe('ui.weight_living', '주거');
  var tTransLabel = tSafe('ui.weight_transport', '교통');
  var tInfraLabel = tSafe('ui.weight_infra', '인프라');
  var tEduLabel = tSafe('ui.weight_edu', '교육');

  var request_html = `
  <div id="reqWizardBar" class="req-wizard-bar">
    <button type="button" class="req-wizard-step is-active" data-step="1" onclick="goReqWizardStep(1)"><span class="num">1</span><span>기본 정보 / 예산</span></button>
    <button type="button" class="req-wizard-step" data-step="2" onclick="goReqWizardStep(2)"><span class="num">2</span><span>위치 / 희망 지역</span></button>
    <button type="button" class="req-wizard-step" data-step="3" onclick="goReqWizardStep(3)"><span class="num">3</span><span>우선순위</span></button>
    <button type="button" class="req-wizard-step" data-step="4" onclick="goReqWizardStep(4)"><span class="num">4</span><span>최종정보확인</span></button>
  </div>
  <div id="reqReportBox">
          <div class="req-wizard-pane is-active" data-step="1">
          <div id="req_step0">
            <div class="req_stepInfo">${tInfo}</div>
            <div class='req_description'>${tDesc}</div>
            <div class="req_customer_input">
              <div class="req_step1Title">${tName}</div>
              <div id="div_customer_name"><input class='req_text_input' id='customer_name' type="text" placeholder="이름을 입력하세요"></div>
              <div></div>
            </div>

            <div class="req_customer_input">
              <div class="req_step1Title">${tEmail}</div>
              <div style="grid-column: 2 / -1;">
                <input class='req_text_input' id='customer_email_single' type="email" placeholder="example@gmail.com" style="width:100%; text-align:left;" oninput="syncSingleEmailToLegacy(this.value)" />
                <div style="display:none;">
                  <input id='customer_email' type="text" />
                  <select id="customer_email_domain" onChange="changeEmailDomain(this.value)">
                    <option value='naver'>naver.com</option>
                    <option value='gmail' selected>gmail.com</option>
                    <option value='daum'>daum.net</option>
                    <option value='hanmail'>hanmail.net</option>
                    <option value='nate'>nate.com</option>
                    <option value='custom'>${tEnterDomain}</option>
                  </select>
                  <div id="customer_email_domain_input"><input id='customer_email_domain_custom' type="text" /></div>
                </div>
              </div>
            </div>

            <div class="req_customer_input">
              <div class="req_step1Title">${tAge}</div>
              <div>
                <select class='req_gungu' id="customer_age" onChange="changeAge(this.value)">
                  <option value=0>${tSafe('ui.report.age_0', '20~26세')}</option>
                  <option value=1>${tSafe('ui.report.age_1', '27~32세')}</option>
                  <option value=2 selected>${tSafe('ui.report.age_2', '33~40세')}</option>
                  <option value=3>${tSafe('ui.report.age_3', '41~50세')}</option>
                  <option value=4>${tSafe('ui.report.age_4', '51~60세')}</option>
                  <option value=5>${tSafe('ui.report.age_5', '61~70세')}</option>
                  <option value=6>${tSafe('ui.report.age_6', '71세~')}</option>
                </select>
              </div>
              <div id="req_ageDescription"></div>
            </div>

            <div class="req_customer_input">
              <div class="req_step1Title">${tFamily}</div>
              <div id="div_customer_family">
                <select class='req_gungu' id="customer_family" onChange="changeFamily(this.value)">
                  <option value=1>${tSafe('ui.report.family_1', '1인')}</option>
                  <option value=2>${tSafe('ui.report.family_2', '2인')}</option>
                  <option value=3 selected>${tSafe('ui.report.family_3', '3인')}</option>
                  <option value=4>${tSafe('ui.report.family_4', '4인')}</option>
                  <option value=5>${tSafe('ui.report.family_5', '5인')}</option>
                  <option value=6>${tSafe('ui.report.family_6', '6인 이상')}</option>
                </select>
              </div>
            </div>

            <div class="req_customer_input">
              <div class="req_step1Title">${tChildren}</div>
              <div>
                <select class='req_gungu' id="customer_children" onChange="">                
                  <option value=0>${tSafe('ui.report.children_0', '없음')}</option>
                  <option value=1 selected>${tSafe('ui.report.children_1', '1자녀')}</option>
                  <option value=2>${tSafe('ui.report.children_2', '2자녀')}</option>
                  <option value=3>${tSafe('ui.report.children_3', '3자녀')}</option>
                  <option value=4>${tSafe('ui.report.children_4', '4자녀 이상')}</option>                
                </select>
              </div>
              <div>
                <select class='req_gungu' id="customer_children_type" onChange="">
                  <option value=0>${tSafe('ui.report.children_type_0', '---')}</option>
                  <option value=1 selected>${tSafe('ui.report.children_type_1', '미성년')}</option>
                  <option value=2>${tSafe('ui.report.children_type_2', '성년')}</option>
                  <option value=3>${tSafe('ui.report.children_type_3', '미성년 + 성년')}</option>
                </select>
              </div>
            </div>

            <div class="req_customer_input">
              <div class="req_step1Title">${tIncome}</div>
              <div id="div_customer_income">
                <select class='req_gungu' id="customer_income" onChange="">
                  <option value='income_00'>${tSafe('ui.report.income_00', '2,000만원 이하')}</option>
                  <option value='income_01'>${tSafe('ui.report.income_01', '2,001만원 ~ 3,000만원')}</option>
                  <option value='income_02'>${tSafe('ui.report.income_02', '3,001만원 ~ 5,000만원')}</option>
                  <option value='income_03'>${tSafe('ui.report.income_03', '5,001만원 ~ 8,000만원')}</option>
                  <option value='income_04'>${tSafe('ui.report.income_04', '8,001만원 ~ 9,999만원')}</option>
                  <option value='income_05' selected>${tSafe('ui.report.income_05', '1.00억원 ~ 1.50억원')}</option>
                  <option value='income_06'>${tSafe('ui.report.income_06', '1.51억원 ~ 3.00억원')}</option>
                  <option value='income_07'>${tSafe('ui.report.income_07', '3.01억원 ~ 5.00억원')}</option>
                  <option value='income_08'>${tSafe('ui.report.income_08', '5.01억원 ~ 10.0억원')}</option>
                  <option value='income_09'>${tSafe('ui.report.income_09', '10.1억원 ~ 30.0억원')}</option>
                  <option value='income_10'>${tSafe('ui.report.income_10', '30.1억원 ~ 50.0억원')}</option>
                  <option value='income_11'>${tSafe('ui.report.income_11', '50.1억원 ~')}</option>
                </select>
              </div>
            </div>            
          </div>
          
          <div id="req_step1">
            <div class="req_stepInfo">${tBudget}</div>
            <div class='req_description'>${tBudgetDesc}</div>
            <div id="req_step1Content">
              <div class="req_budget_input">
                <div class="req_step1Title">${tBudgetCash}</div>
                <div><input class='req_number_input' id='budget_cash' type="text" placeholder="0" oninput="changeNumberFormat(1, this)" onfocus="numInputFocusBlur(1, 'focus')" onblur="numInputFocusBlur(1, 'blur')"/></div>
                <div class='req_number_input_sub' id='req_number_input_won1'>${tWon}</div>
                <div id="req_budget_kor1">0 ${tWon}</div>
              </div>

              <div class="req_budget_input">
                <div class="req_step1Title">${tBudgetLoan}</div>
                <div><input class='req_number_input' id='budget_loan' type="text" placeholder="0" oninput="changeNumberFormat(2, this)" onfocus="numInputFocusBlur(2, 'focus')" onblur="numInputFocusBlur(2, 'blur')"/></div>
                <div class='req_number_input_sub' id='req_number_input_won2'>${tWon}</div>
                <div id="req_budget_kor2">0 ${tWon}</div>
              </div>

              <div id="reqTotalBudgetBar" class="req-total-budget-bar" style="display:none;"></div>

              <div class="req_budget_match_box" style="margin-top:12px; padding:12px 14px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px;">
                <div style="font-size:0.82rem; font-weight:700; color:#0f172a; margin-bottom:6px;">예산 매칭 기준 (실거래가 대비 시장 호가 괴리 대응)</div>
                <div style="font-size:0.76rem; color:#475569; line-height:1.5; margin-bottom:10px;">
                  본 리포트의 단지 선정은 국토교통부 최근 실거래가 기준입니다. 시장 상황에 따라 실제 매물 호가는 최근 실거래가보다 <strong>높거나 낮게(약 ±5~15%)</strong> 형성될 수 있으므로 원하시는 매칭 성향을 선택해 주세요.
                </div>
                <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:6px;">
                  <label style="display:flex; align-items:flex-start; gap:6px; padding:8px; background:#fff; border:1px solid #cbd5e1; border-radius:8px; font-size:0.75rem; cursor:pointer;">
                    <input type="radio" name="budgetMatchMode" value="real_trade" checked onchange="updateReqTotalBudgetSummary()" style="margin-top:2px;" />
                    <span><strong style="display:block; color:#0f172a;">실거래가 기준</strong>예산 70~105% 매칭</span>
                  </label>
                  <label style="display:flex; align-items:flex-start; gap:6px; padding:8px; background:#fff; border:1px solid #cbd5e1; border-radius:8px; font-size:0.75rem; cursor:pointer;">
                    <input type="radio" name="budgetMatchMode" value="conservative" onchange="updateReqTotalBudgetSummary()" style="margin-top:2px;" />
                    <span><strong style="display:block; color:#0f172a;">보수적 매칭</strong>상승장/호가 우위 (65~95%)</span>
                  </label>
                  <label style="display:flex; align-items:flex-start; gap:6px; padding:8px; background:#fff; border:1px solid #cbd5e1; border-radius:8px; font-size:0.75rem; cursor:pointer;">
                    <input type="radio" name="budgetMatchMode" value="aggressive" onchange="updateReqTotalBudgetSummary()" style="margin-top:2px;" />
                    <span><strong style="display:block; color:#0f172a;">적극적 매칭</strong>하락장/급매 네고 (75~115%)</span>
                  </label>
                </div>
              </div>
            </div>
          </div>
          </div>

          <div class="req-wizard-pane" data-step="2">
          <div id="req_step2">
            <div class="req_stepInfo">${tLocation}</div>
            <div class='req_description'>${tLocationDesc}</div>
            <div id="req_movingMethod">
              <div><input type="radio" class="btn-check" name="btnTransport" autocomplete="off" id="movingPublic" onchange="changeMovingMethod('public')" checked/><label class="btn btn-outline-danger" for="movingPublic">${tPublic}</label></div>
              <div><input type="radio" class="btn-check" name="btnTransport" autocomplete="off" id="movingDriving" onchange="changeMovingMethod('driving')"/><label class="btn btn-outline-danger" for="movingDriving">${tDriving}</label></div>                
            </div>
            <div class="req-search-wrap">
              <div id="req_map_search">
                <div class="req-search-field">
                  <i class="fa-solid fa-magnifying-glass req-search-icon" aria-hidden="true"></i>
                  <input type='text' id='req_input_search' autocomplete="off" placeholder="예: 강남역, 판교테크노밸리, 서울특별시청" onkeyup="searchFindKey(event)">
                  <button type="button" id="req_input_del_all" aria-label="검색어 지우기" onclick="clearReqSearchInput()"><i class="fa-solid fa-circle-xmark"></i></button>
                </div>
                <button type="button" id='req_run_search' onclick="searchAndMove(false)">${tSearchMap}</button>
              </div>
              <div id="req_search_results" class="req-search-results" style="display:none;"></div>
            </div>
            <div id="req_map"></div>

            <div id="req_add_fav2_wrap" class="req-add-fav2-wrap">
              <button type="button" id="req_add_fav2_btn" class="req_add_region" onclick="toggleSecondFavLocation(true)">+ 자주 가는 위치 추가 (맞벌이 등 최대 2곳)</button>
            </div>

            <div id="req_fav2_section" class="req-fav2-section" style="display:none;">
              <div class="req-fav2-header">
                <span class="req-fav2-title">자주 가는 위치 2</span>
                <button type="button" class="req-fav2-remove-btn" onclick="toggleSecondFavLocation(false)">위치 2 삭제</button>
              </div>
              <div id="req_movingMethod2" class="req-moving-method-grid">
                <div><input type="radio" class="btn-check" name="btnTransport2" autocomplete="off" id="movingPublic2" onchange="changeMovingMethod2('public')" checked/><label class="btn btn-outline-danger" for="movingPublic2">${tPublic}</label></div>
                <div><input type="radio" class="btn-check" name="btnTransport2" autocomplete="off" id="movingDriving2" onchange="changeMovingMethod2('driving')"/><label class="btn btn-outline-danger" for="movingDriving2">${tDriving}</label></div>
              </div>
              <div class="req-search-wrap req-search-wrap-2">
                <div id="req_map_search2" class="req-map-search-row">
                  <div class="req-search-field">
                    <i class="fa-solid fa-magnifying-glass req-search-icon" aria-hidden="true"></i>
                    <input type='text' id='req_input_search2' autocomplete="off" placeholder="예: 판교역, 여의도역, 광화문" onkeyup="searchFindKey2(event)">
                    <button type="button" id="req_input_del_all2" class="req-search-clear-btn" aria-label="검색어 지우기" onclick="clearReqSearchInput2()"><i class="fa-solid fa-circle-xmark"></i></button>
                  </div>
                  <button type="button" id='req_run_search2' class="req-run-search-btn" onclick="searchAndMove2(false)">${tSearchMap}</button>
                </div>
                <div id="req_search_results2" class="req-search-results" style="display:none;"></div>
              </div>
              <div id="req_map2" class="req-map-box"></div>

              <div class="req-fav-balance-box">
                <div class="req-fav-balance-label">두 위치 간 통근 비중</div>
                <div class="req-fav-balance-options">
                  <label><input type="radio" name="favPointBalance" value="balanced" checked onchange="changeFavBalance(this.value)" /><span>균등 (50:50)</span></label>
                  <label><input type="radio" name="favPointBalance" value="loc1" onchange="changeFavBalance(this.value)" /><span>위치 1 우선 (70:30)</span></label>
                  <label><input type="radio" name="favPointBalance" value="loc2" onchange="changeFavBalance(this.value)" /><span>위치 2 우선 (30:70)</span></label>
                </div>
              </div>
            </div>
          </div>

          <div id="req_step3">
            <div class="req_stepInfo">${tDistricts}</div>
            <div class='req_description'>${tDistrictsDesc}</div>
            <div id="req_fav_regions">
              <div class="req_fav_region" id="req_fav_region1">
                <div><select class='req_sido' id="req_sido1" onChange="req_sidoChange(1)"></select></div>
                <div><select class='req_gungu' id="req_gungu1" onChange="req_gunguChange(1)"></select></div>
                <button type="button" class="req_fav_remove" id='req_fav_remove1' aria-label="지역 삭제" onclick="req_regionOff(1)"><i class="fa-solid fa-circle-minus"></i></button>
              </div>

              <div class="req_fav_region is-hidden" id="req_fav_region2">
                <div><select class='req_sido' id="req_sido2" onChange="req_sidoChange(2)"></select></div>
                <div><select class='req_gungu' id="req_gungu2" onChange="req_gunguChange(2)"></select></div>
                <button type="button" class="req_fav_remove" id='req_fav_remove2' aria-label="지역 삭제" onclick="req_regionOff(2)"><i class="fa-solid fa-circle-minus"></i></button>
              </div>

              <div class="req_fav_region is-hidden" id="req_fav_region3">
                <div><select class='req_sido' id="req_sido3" onChange="req_sidoChange(3)"></select></div>
                <div><select class='req_gungu' id="req_gungu3" onChange="req_gunguChange(3)"></select></div>
                <button type="button" class="req_fav_remove" id='req_fav_remove3' aria-label="지역 삭제" onclick="req_regionOff(3)"><i class="fa-solid fa-circle-minus"></i></button>
              </div>

              <div class="req_fav_region is-hidden" id="req_fav_region4">
                <div><select class='req_sido' id="req_sido4" onChange="req_sidoChange(4)"></select></div>
                <div><select class='req_gungu' id="req_gungu4" onChange="req_gunguChange(4)"></select></div>
                <button type="button" class="req_fav_remove" id='req_fav_remove4' aria-label="지역 삭제" onclick="req_regionOff(4)"><i class="fa-solid fa-circle-minus"></i></button>
              </div>

              <div id="req_add_region_wrap">
                <button type="button" class='req_add_region' id="req_add_region_btn" onclick="req_addNextRegion()">${tAddRegion} (1/4)</button>
              </div>
            </div>
          </div>
          </div>

          <div class="req-wizard-pane" data-step="3">
          <div id="req_step4">
            <div class="req_stepInfo">${tPriorities}</div>
            <div class='req_description'>${tPrioritiesDesc}</div>
            <div class="req-preset-row">
              <button type="button" class="req-preset-btn is-active" data-preset="balanced" onclick="applyReqPriorityPreset('balanced')">균형형</button>
              <button type="button" class="req-preset-btn" data-preset="transport" onclick="applyReqPriorityPreset('transport')">출퇴근(교통) 중시</button>
              <button type="button" class="req-preset-btn" data-preset="education" onclick="applyReqPriorityPreset('education')">학군(교육) 중시</button>
              <button type="button" class="req-preset-btn" data-preset="living" onclick="applyReqPriorityPreset('living')">신축(주거) 중시</button>
            </div>
            <div id="req_step4Content">
              <div class='req_priority_range'>
                <div><label for="range_living" class="form-label">${tLivingLabel}</label></div>
                <div><input type="range" class="form-range req-modern-range" min="0" max="100" step="5" id="range_living" value="100" style="--range-pct:100%;" oninput="update_range_val('Living', this)"></div>
                <div class='req_range_val' id="range_living_val">100</div>
              </div>

              <div class='req_priority_range'>
                <div><label for="range_trans" class="form-label">${tTransLabel}</label></div>
                <div><input type="range" class="form-range req-modern-range" min="0" max="100" step="5" id="range_trans" value="100" style="--range-pct:100%;" oninput="update_range_val('Trans', this)"></div>
                <div class='req_range_val' id="range_trans_val">100</div>
              </div>

              <div class='req_priority_range'>
                <div><label for="range_infra" class="form-label">${tInfraLabel}</label></div>
                <div><input type="range" class="form-range req-modern-range" min="0" max="100" step="5" id="range_infra" value="100" style="--range-pct:100%;" oninput="update_range_val('Infra', this)"></div>
                <div class='req_range_val' id="range_infra_val">100</div>
              </div>
              <div class='req_priority_range'>
                <div><label for="range_edu" class="form-label">${tEduLabel}</label></div>
                <div><input type="range" class="form-range req-modern-range" min="0" max="100" step="5" id="range_edu" value="100" style="--range-pct:100%;" oninput="update_range_val('Edu', this)"></div>
                <div class='req_range_val' id="range_edu_val">100</div>
              </div>

            </div>
          </div>
          </div>

          <div class="req-wizard-pane" data-step="4">
            <div id="reqStep4ConfirmBody"></div>
          </div>
        </div>
  `

  var tModalTitle = tSafe('ui.report.modal_title', '리얼리포트 요청');
  var tViewSample = tSafe('ui.report.view_sample', '샘플보기: 홍길동님을 위한 리얼랭커스 추천 보고서.pdf');
  var tTempSave = tSafe('ui.report.temp_save', '임시저장');
  var tLoadTempFull = tSafe('ui.report.load_temp_full', '임시저장 불러오기');
  var tConfirmInfo = tSafe('ui.report.confirm_info', '요청 정보 확인');

  var tConfirmTitle = tSafe('ui.report.confirm_title', '리얼리포트 요청 정보 확인');
  var tAccountNo = tSafe('ui.report.account_no', '계좌번호 : 신협 137-015-668232');
  var tAccountHolder = tSafe('ui.report.account_holder', '예금주 : 원ㅇ정');
  var tAccountPrice = tSafe('ui.report.account_price', '가격 : 29,900원');
  var tCopyBtn = tSafe('ui.report.copy_btn', '[복사하기]');
  var tCopiedAccount = tSafe('ui.report.copied_account', '계좌번호가 복사되었습니다.');

  var tCashReceipt = tSafe('ui.report.cash_receipt', '현금영수증');
  var tReceiptNo = tSafe('ui.report.receipt_no', '미발행');
  var tReceiptYes = tSafe('ui.report.receipt_yes', '발행 (');
  var tPhoneNo = tSafe('ui.report.receipt_phone', '휴대폰번호');
  var tBack = tSafe('ui.report.btn_back', '이전');
  var tSubmit = tSafe('ui.report.btn_submit', '리포트 요청하기');
  var tClose = tSafe('ui.report.btn_close', '닫기');

  var request_modal_html = `
  <div class="modal fade" id="requestReportModal" tabindex="-1" aria-labelledby="requestReportModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-md modal-dialog-centered modal-dialog-scrollable">
      <div class="modal-content" id="requestReportModalContent">
        <div class="modal-header" id="requestReportModalHeader">
          <div>
            <h5 class="modal-title" id="requestReportModalLabel">${tModalTitle}</h5>
            <div id='reportSample' onClick='openOuterLink("https://drive.google.com/file/d/1I3Ld69J1p9iVTZEtfoqr-E7Xwo7D63fh/view?usp=sharing")'><a href="#">${tViewSample}</a></div>
          </div>
          <div style="text-align:center;">
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
        </div>
        <div class="modal-body" id="requestReportModalBody">
          ` + request_html + `
        </div> 
        <div class="modal-footer" id="requestReportModalFooter">
          <div class="req-footer-left">
            <button type="button" id="req_btn_temp_save" onclick="reportTempSave()">${tTempSave}</button>
            <button type="button" id="req_btn_temp_load" onclick="reportTempLoad()">${tLoadTempFull}</button>
          </div>
          <div class="req-footer-right">
            <button type="button" id="req_btn_prev_step" onclick="moveReqWizardStep(-1)" style="display:none;">이전</button>
            <button type="button" id="req_btn_next_step" onclick="moveReqWizardStep(1)">다음 단계</button>
            <button type="button" id="req_btn_final_confirm" onclick="submitReportRequest()" style="display:none;">${tSubmit}</button>
          </div>
        </div>
      </div>

      <div class="modal-content" id="requestReportConfirmModalContent" style="display:none;"></div>

    </div>
  </div>
  `
  $("body").append(request_modal_html)  
  $("#requestReportConfirmModalContent").hide()

  req_showMap(37.51733193, 127.0473774)
  var req_option = "";
  if (typeof regions !== "undefined" && Array.isArray(regions)) {
    for (i = 1; i < regions.length; i++) {
      req_option += "<option value='" + regions[i][1] + "'>" + tRegionSafe(regions[i][1], regions[i][0]) + "</option>";
    }
  }
  $("#req_sido1").html(req_option);
  $("#req_sido2").html(req_option);
  $("#req_sido3").html(req_option);
  $("#req_sido4").html(req_option);

  start_num = 0
  if(currentMenu == "aptrank_price"){
     start_num = 1
  }

  var req_subOption = ""
  if (typeof inSeoul !== "undefined" && Array.isArray(inSeoul)) {
    for (var i = start_num; i < inSeoul.length; i++) {
      req_subOption += "<option value='" + inSeoul[i][1] + "'>" + tDistrictSafe(inSeoul[i][1], inSeoul[i][0]) + "</option>";    
    }
  }
  $("#req_gungu1").html(req_subOption);
  $("#req_gungu2").html(req_subOption);
  $("#req_gungu3").html(req_subOption);
  $("#req_gungu4").html(req_subOption);

  reqActiveRegionCount = 1;
  syncReqRegionsUI();

  changeAge( $("#customer_age option:selected").val() )

  /* Request Report Init End */

  //report_banner의 텍스트 5초 간격으로 텍스트만 변경
  /*
  setInterval(function(){
    random_banner_text = report_banner_text[Math.floor(Math.random() * report_banner_text.length)]
    $(".report_banner").html(random_banner_text)    
  },5000);
  */

  $("#requestReportFinalConfirmModalFooter").css({"background-color":"#ddd", "border-top":"1px solid #aaa"})

  if(isMobile){
    $("#mobile_map_list").css({"bottom":"120px"})
    $("#map_banner2").hide()
    if(isEn){
      $("#map_banner").css({"bottom":"60px", "font-size":"0.8em"})
    }
    else{
      $("#map_banner").css({"bottom":"60px", "font-size":"0.8em", "padding-left":"5px", "padding-right":"5px"})
    }    

    $(".req_description").css({"font-size":"0.75em"})
    $("#req_description_notice").css({"font-size":"0.75em"})

    $("#reportSample").css({"font-size":"0.8em"})

    $("#req_step0, #req_step1, #req_step2, #req_step3, #req_step4").css({"padding-left":"10px", "padding-right":"10px"})
    $(".req_customer_input, .req_budget_input").css({"grid-template-columns":"70px 1fr 1fr", "column-gap":"5px"})
    $("#req_step0 > div:nth-child(6)").css({"grid-template-columns":"70px 0.6fr 1fr", "column-gap":"10px"})
    $("#div_customer_name, #div_customer_family, #div_customer_income").css({"grid-column":"2/4"})    

    $("#req_step1Content").css({"grid-template-columns":"1fr", "row-gap":"10px"})
    $(".req_budget_input").css({"grid-template-columns":"100px 1fr"})
    $("#req_map").css({"width":"none"})

    $("#req_fav_regions").css({"grid-template-columns":"1fr", "row-gap":"10px"})
    $(".req_fav_region").css({"grid-template-columns":"120px 1fr auto", "column-gap":"5px"})

    $("#req_receipt_option").css({"grid-template-columns":"1fr", "row-gap":"5px"})

    $("#requestReportModalFooter").css({"font-size":"0.85em"})
    $("#req_btn_temp_load").text(tSafe('ui.report.load_temp', '불러오기'))
  }
}

function confirmReportModal(){  
  var confirm_modal_html = `
  <div class="modal fade" id="requestReportFinalConfirmModal" tabindex="-1" aria-labelledby="requestReportFinalConfirmModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-md modal-dialog-centered modal-dialog-scrollable">
      <div class="modal-content">
        <div class="modal-header" id="requestReportFinalConfirmModalHeader">
          <h5 class="modal-title" id="requestReportFinalConfirmModalLabel">리얼리포트 요청 정보 확인</h5>
          <div style="text-align:center;">
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
        </div>
        <div class="modal-body" id="requestReportFinalConfirmModalBody"></div> 
        <div class="modal-footer" style='display:grid; grid-template-columns:1fr;'>
        <div class='req_description_notice' style="text-align:left; font-size: 1em; font-weight:600;">
          <ul>
            <li onClick="CopyToClipboard('신협 123-456-789', '계좌번호가 복사되었습니다.')">계좌번호 : 신협 123-456-789 <span style='color:#aaa'>[복사하기]</span></li>
            <li>예금주 : 홍길동</li>
            <li>가격 : 29,900원</li>
          </ul>
        </div>
        <div style='display:grid; grid-template-columns:1fr 3fr; column-gap:10px;'>          
          <div class="generate"><button id="req_btn_final_cancel" data-bs-dismiss="modal">닫기</button></div>
          <div class="generate"><button id="req_btn_final_confirm" onclick="submitReportRequest()">리포트 요청하기</button></div>
        </div>
      </div>
    </div>
  </div>  
  `
  $("body").append(confirm_modal_html)  
}

function changeAge(val){
  //console.log("changeAge called : " + val)
  var ageDescs = tSafe('ui.report.age_descriptions', age_description);
  $("#req_ageDescription").html(ageDescs[val])
}

function changeFamily(val){
  //console.log("changeFamily called : " + val)
  if(val == 1){
    $("#customer_children option[value = 0]").prop('selected', true)
    $("#customer_children_type option[value = 0]").prop('selected', true)
    $("#customer_children").prop('disabled', true)
    $("#customer_children_type").prop('disabled', true)
  }
  else{
    $("#customer_children").prop('disabled', false)
    $("#customer_children_type").prop('disabled', false)
  }
}

function syncReqRangeTrack(el) {
  if (!el) return;
  var min = Number(el.min || 0);
  var max = Number(el.max || 100);
  var val = Number(el.value || 0);
  var pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
  el.style.setProperty("--range-pct", pct + "%");
}

function update_range_val(category, obj){
  syncReqRangeTrack(obj);
  if(category == "Living"){
    $("#range_living_val").html(obj.value)
    priority_living = obj.value
  }
  if(category == "Trans"){
    $("#range_trans_val").html(obj.value)
    priority_trans = obj.value
  }
  if(category == "Infra"){
    $("#range_infra_val").html(obj.value)
    priority_infra = obj.value
  }
  if(category == "Edu"){
    $("#range_edu_val").html(obj.value)
    priority_edu = obj.value
  }
}

function receiptOptionChanged(){
  if($("#receiptYes").is(":checked")){
    $("#receipt_phone").prop('disabled', false)
  }
  else{
    $("#receipt_phone").prop('disabled', true)
  }
}


function changeNumberFormat(index, obj){      
  obj.value = obj.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');      
  if(obj.value > 999999999999){
    obj.value = 999999999999
  }
  pureNum = obj.value
  formattedNum = Number(obj.value).toLocaleString('ko-KR')
  obj.value = formattedNum

  $("#req_budget_kor" + index).html(formatBudget(pureNum))

  if(index == 1){
    budget_cash = pureNum
  }
  if(index == 2){
    budget_loan = pureNum
  }
  if (typeof updateReqTotalBudgetSummary === "function") {
    updateReqTotalBudgetSummary();
  }
}

var reqWizardCurrentStep = 1;

function goReqWizardStep(step) {
  var target = Math.max(1, Math.min(4, Number(step) || 1));
  if (target === 4) {
    var ok = resultConfirm(true);
    if (!ok) {
      return;
    }
  }
  reqWizardCurrentStep = target;
  $("#reqWizardBar .req-wizard-step").each(function () {
    var s = Number($(this).attr("data-step"));
    $(this).toggleClass("is-active", s === target);
    $(this).toggleClass("is-done", s < target);
  });
  $("#reqReportBox .req-wizard-pane").each(function () {
    var s = Number($(this).attr("data-step"));
    $(this).toggleClass("is-active", s === target);
  });
  $("#req_btn_prev_step").toggle(target > 1);
  $("#req_btn_next_step").toggle(target < 4);
  $("#req_btn_next_step").text(target === 3 ? "최종정보확인" : "다음 단계");
  $("#req_btn_final_confirm").toggle(target === 4);

  var bodyEl = document.getElementById("requestReportModalBody");
  if (bodyEl) bodyEl.scrollTop = 0;

  if (target === 2) {
    setTimeout(function () {
      try {
        window.dispatchEvent(new Event("resize"));
        if (typeof req_showMap === "function") {
          var y = typeof fav_point_y !== "undefined" && fav_point_y ? fav_point_y : 37.5665;
          var x = typeof fav_point_x !== "undefined" && fav_point_x ? fav_point_x : 126.978;
          req_showMap(y, x);
        }
        if (fav_point2_enabled && typeof req_showMap2 === "function") {
          var y2 = typeof fav_point2_y !== "undefined" && fav_point2_y ? fav_point2_y : 37.3947613;
          var x2 = typeof fav_point2_x !== "undefined" && fav_point2_x ? fav_point2_x : 127.1105633;
          req_showMap2(y2, x2);
        }
      } catch (e) {}
    }, 80);
  }
}

function moveReqWizardStep(delta) {
  goReqWizardStep(reqWizardCurrentStep + delta);
}

function syncSingleEmailToLegacy(rawEmail) {
  var val = String(rawEmail || "").trim();
  var parts = val.split("@");
  $("#customer_email").val(parts[0] || "");
  if (parts.length === 2 && parts[1]) {
    var dom = parts[1].trim();
    var domSelect = document.getElementById("customer_email_domain");
    if (domSelect) {
      var matched = false;
      for (var i = 0; i < domSelect.options.length; i++) {
        if (domSelect.options[i].text === dom || domSelect.options[i].value === dom) {
          domSelect.selectedIndex = i;
          matched = true;
          break;
        }
      }
      if (!matched) {
        $("#customer_email_domain").val("custom");
        $("#customer_email_domain_custom").val(dom);
      }
    }
  }
}

function updateReqTotalBudgetSummary() {
  var bar = document.getElementById("reqTotalBudgetBar");
  if (!bar) return;
  var c = Number(String($("#budget_cash").val() || "0").replace(/[^0-9]/g, "")) || 0;
  var l = Number(String($("#budget_loan").val() || "0").replace(/[^0-9]/g, "")) || 0;
  var total = c + l;
  if (total <= 0) {
    bar.style.display = "none";
    return;
  }
  var mode = $("input[name='budgetMatchMode']:checked").val() || "real_trade";
  var minR = mode === "conservative" ? 0.65 : mode === "aggressive" ? 0.75 : 0.70;
  var maxR = mode === "conservative" ? 0.95 : mode === "aggressive" ? 1.15 : 1.05;
  var minEok = ((total * minR) / 100000000).toFixed(2);
  var maxEok = ((total * maxR) / 100000000).toFixed(2);
  bar.innerHTML =
    "<span>총 가용 예산 <strong>" +
    formatBudget(total) +
    "</strong></span><span>추천 매칭 실거래 구간 <strong>" +
    minEok +
    "억 ~ " +
    maxEok +
    "억</strong></span>";
  bar.style.display = "flex";
}

function applyReqPriorityPreset(preset) {
  var map = {
    balanced: { l: 100, t: 100, i: 100, e: 100 },
    transport: { l: 70, t: 100, i: 70, e: 50 },
    education: { l: 70, t: 50, i: 70, e: 100 },
    living: { l: 100, t: 50, i: 85, e: 50 },
  };
  var cfg = map[preset] || map.balanced;
  var setRange = function (id, cat, val) {
    var el = document.getElementById(id);
    if (!el) return;
    el.value = val;
    update_range_val(cat, el);
  };
  setRange("range_living", "Living", cfg.l);
  setRange("range_trans", "Trans", cfg.t);
  setRange("range_infra", "Infra", cfg.i);
  setRange("range_edu", "Edu", cfg.e);
  $(".req-preset-btn").each(function () {
    $(this).toggleClass("is-active", $(this).attr("data-preset") === preset);
  });
}

function numInputFocusBlur(num, status){
  if(status == 'focus'){
    $("#req_number_input_won" + num).css("border-bottom", "1px solid #0820a8")
  }
  if(status == 'blur'){
    $("#req_number_input_won" + num).css("border-bottom", "1px solid #aaa")
  }
}

var reqActiveRegionCount = 1;

function rebuildWantedRegions() {
  wanted_region = [];
  wanted_region_str = [];
  for (var i = 1; i <= reqActiveRegionCount; i++) {
    var sidoVal = $("#req_sido" + i + " option:selected").val();
    var gunguVal = $("#req_gungu" + i + " option:selected").val();
    var sidoTxt = $("#req_sido" + i + " option:selected").text();
    var gunguTxt = $("#req_gungu" + i + " option:selected").text();
    if (sidoVal && gunguVal) {
      wanted_region.push([sidoVal, gunguVal]);
      wanted_region_str.push(sidoTxt + " " + gunguTxt);
    }
  }
}

function syncReqRegionsUI() {
  if (reqActiveRegionCount < 1) reqActiveRegionCount = 1;
  if (reqActiveRegionCount > 4) reqActiveRegionCount = 4;

  for (var i = 1; i <= 4; i++) {
    var $row = $("#req_fav_region" + i);
    var $rem = $("#req_fav_remove" + i);
    if (i <= reqActiveRegionCount) {
      $row.removeClass("is-hidden");
      if (reqActiveRegionCount > 1) {
        $rem.removeClass("is-hidden");
      } else {
        $rem.addClass("is-hidden");
      }
    } else {
      $row.addClass("is-hidden");
      $rem.addClass("is-hidden");
    }
  }

  var $addWrap = $("#req_add_region_wrap");
  var $addBtn = $("#req_add_region_btn");
  if (reqActiveRegionCount >= 4) {
    $addWrap.addClass("is-hidden");
  } else {
    $addWrap.removeClass("is-hidden");
    var tAddRegion = tSafe('ui.report.add_region', '+ 지역추가');
    $addBtn.text(tAddRegion + " (" + reqActiveRegionCount + "/4)");
  }

  rebuildWantedRegions();
}

function req_addNextRegion() {
  if (reqActiveRegionCount >= 4) return;
  reqActiveRegionCount += 1;
  syncReqRegionsUI();
}

function req_regionOn(index) {
  var target = Number(index) || (reqActiveRegionCount + 1);
  if (target > 4) target = 4;
  if (target > reqActiveRegionCount) {
    reqActiveRegionCount = target;
  }
  syncReqRegionsUI();
}

function req_regionOff(index) {
  var idx = Number(index);
  if (reqActiveRegionCount <= 1 || idx < 1 || idx > reqActiveRegionCount) return;

  for (var i = idx; i < reqActiveRegionCount; i++) {
    var nextSido = $("#req_sido" + (i + 1)).val();
    var nextGungu = $("#req_gungu" + (i + 1)).val();
    $("#req_sido" + i).val(nextSido);
    req_optionChange(i);
    $("#req_gungu" + i).val(nextGungu);
  }

  reqActiveRegionCount -= 1;
  syncReqRegionsUI();
}

function req_showMap(coord_y, coord_x){
  if (typeof naver === "undefined" || !naver || !naver.maps || typeof naver.maps.LatLng !== "function") {
    console.warn("req_showMap skipped: Naver Maps SDK not loaded");
    var mapEl = document.getElementById("req_map");
    if (mapEl) {
      var isEnLang = (typeof isEn !== "undefined" && isEn) || (typeof window !== "undefined" && window.LANG === "en");
      var msg = isEnLang
        ? "Unable to load map. Please refresh and try again."
        : "지도를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.";
      mapEl.innerHTML = "<div style='display:flex;align-items:center;justify-content:center;width:100%;height:300px;padding:16px;text-align:center;font-size:13px;color:#64748b;background:#f8fafc;border-radius:8px;'>" + msg + "</div>";
    }
    return;
  }
  var dh = 300;
  var mapElForW = document.getElementById("req_map");
  var window_width = window.innerWidth || document.documentElement.clientWidth || document.body.clientWidth;
  var dw = (mapElForW && mapElForW.clientWidth > 0)
    ? mapElForW.clientWidth
    : (isMobile ? Math.max(240, window_width - 56) : Math.round(dh * 7.2 / 3));
  
  var req_detailMapOptions = {
      center: new naver.maps.LatLng(Number(coord_y), Number(coord_x)),
      size: new naver.maps.Size(dw, 300),
      zoom: 16, //지도의 초기 줌 레벨
      zoomControl: true, //줌 컨트롤의 표시 여부
      draggable: true,
      pinchZoom: true,
      scrollWheel: true,
      keyboardShortcuts: true,
      disableDoubleTapZoom: false,
      disableDoubleClickZoom: false,
      disableTwoFingerTapZoom: false,
      tileTransition: true,
    };

    req_detailMap = new naver.maps.Map("req_map", req_detailMapOptions);
    req_detailMarker = new naver.maps.Marker({
      position: new naver.maps.LatLng(Number(coord_y), Number(coord_x)),
      map: req_detailMap,
      title: 'urlMarker',
      //animation: naver.maps.Animation.BOUNCE
    });

    naver.maps.Event.addListener(req_detailMap, 'click', function(e) {
        req_detailMarker.setPosition(e.coord);
        fav_point_x = e.coord.x
        fav_point_y = e.coord.y
    });
}

function toggleSecondFavLocation(enable) {
  fav_point2_enabled = !!enable;
  if (fav_point2_enabled) {
    $("#req_add_fav2_wrap").hide();
    $("#req_fav2_section").show();
    setTimeout(function () {
      try {
        req_showMap2(fav_point2_y || 37.3947613, fav_point2_x || 127.1105633);
      } catch (e) {}
    }, 60);
  } else {
    $("#req_fav2_section").hide();
    $("#req_add_fav2_wrap").show();
    hideReqSearchResults2();
  }
}

function changeMovingMethod2(type) {
  movingMethod2 = type === "driving" ? "driving" : "public";
}

function changeFavBalance(val) {
  fav_point_balance = val || "balanced";
}

function req_showMap2(coord_y, coord_x) {
  if (typeof naver === "undefined" || !naver || !naver.maps || typeof naver.maps.LatLng !== "function") {
    return;
  }
  var mapEl = document.getElementById("req_map2");
  if (!mapEl) return;
  var dh2 = 260;
  var window_width = window.innerWidth || document.documentElement.clientWidth || document.body.clientWidth;
  var dw2 = (mapEl && mapEl.clientWidth > 0)
    ? mapEl.clientWidth
    : (isMobile ? Math.max(240, window_width - 56) : 720);

  req_detailMap2 = new naver.maps.Map("req_map2", {
    center: new naver.maps.LatLng(Number(coord_y), Number(coord_x)),
    size: new naver.maps.Size(dw2, dh2),
    zoom: 16,
    zoomControl: true,
    draggable: true,
    pinchZoom: true,
    scrollWheel: true,
    keyboardShortcuts: true,
    tileTransition: true,
  });
  req_detailMarker2 = new naver.maps.Marker({
    position: new naver.maps.LatLng(Number(coord_y), Number(coord_x)),
    map: req_detailMap2,
    title: "favMarker2",
  });
  naver.maps.Event.addListener(req_detailMap2, "click", function (e) {
    req_detailMarker2.setPosition(e.coord);
    fav_point2_x = e.coord.x;
    fav_point2_y = e.coord.y;
  });
}

var reqSearchDebounceTimer2 = null;
var reqSearchCandidates2 = [];

function hideReqSearchResults2() {
  $("#req_search_results2").hide().empty();
}

function clearReqSearchInput2() {
  $("#req_input_search2").val("").focus();
  reqSearchCandidates2 = [];
  hideReqSearchResults2();
}

function selectReqSearchCandidate2(idx) {
  var doc = reqSearchCandidates2[idx];
  if (!doc) return;
  fav_point2_x = doc.x;
  fav_point2_y = doc.y;
  fav_point2_address = doc.road_address_name || doc.address_name || doc.place_name || "";
  if (typeof naver !== "undefined" && naver && naver.maps && req_detailMap2 && req_detailMarker2) {
    var nc = new naver.maps.LatLng(doc.y, doc.x);
    req_detailMap2.setCenter(nc);
    req_detailMarker2.setPosition(nc);
  }
  $("#req_input_search2").val(doc.place_name || fav_point2_address);
  hideReqSearchResults2();
}

function renderReqSearchCandidates2(docs) {
  reqSearchCandidates2 = Array.isArray(docs) ? docs : [];
  var $box = $("#req_search_results2");
  if (!$box.length) return;
  if (!reqSearchCandidates2.length) {
    $box
      .html('<div class="req-search-empty">' + escapeReqHtml(tSafe('ui.report.no_search_result', '검색 결과가 없습니다.')) + '</div>')
      .show();
    return;
  }
  var html = reqSearchCandidates2
    .map(function (doc, idx) {
      var title = doc.place_name || doc.address_name || "";
      var addr = doc.road_address_name || doc.address_name || "";
      var cat = doc.category_group_name || "";
      return (
        '<button type="button" class="req-search-item" onclick="selectReqSearchCandidate2(' +
        idx +
        ')">' +
        '<div class="req-search-item-top">' +
        '<span class="req-search-item-name">' + escapeReqHtml(title) + "</span>" +
        (cat ? '<span class="req-search-item-cat">' + escapeReqHtml(cat) + "</span>" : "") +
        "</div>" +
        (addr ? '<div class="req-search-item-addr">' + escapeReqHtml(addr) + "</div>" : "") +
        "</button>"
      );
    })
    .join("");
  $box.html(html).show();
}

function searchAndMove2(isLiveTyping) {
  var input_text = ($("#req_input_search2").val() || "").trim();
  if (!input_text) {
    hideReqSearchResults2();
    return;
  }
  $.ajax({
    type: "GET",
    headers: { Authorization: "KakaoAK a9beb4e1299d7fac7e38fdecb8f8038e" },
    url: "https://dapi.kakao.com/v2/local/search/keyword.json?size=10&query=" + encodeURIComponent(input_text),
    async: true,
    success: function (response) {
      var docs = (response && Array.isArray(response.documents)) ? response.documents : [];
      if (docs.length === 0) {
        if (!isLiveTyping) renderReqSearchCandidates2([]);
        else hideReqSearchResults2();
        return;
      }
      if (!isLiveTyping && docs.length === 1) {
        reqSearchCandidates2 = docs;
        selectReqSearchCandidate2(0);
        return;
      }
      renderReqSearchCandidates2(docs);
    },
  });
}

function searchFindKey2(e) {
  if (e.keyCode == 13) {
    if (reqSearchDebounceTimer2) clearTimeout(reqSearchDebounceTimer2);
    searchAndMove2(false);
    return;
  }
  if (e.keyCode == 27) {
    hideReqSearchResults2();
    return;
  }
  if (reqSearchDebounceTimer2) clearTimeout(reqSearchDebounceTimer2);
  reqSearchDebounceTimer2 = setTimeout(function () {
    searchAndMove2(true);
  }, 280);
}

function getAddressTextByKakao(map_x, map_y) {
  var resolved = "";
  try {
    $.ajax({
      type: "GET",
      headers: { Authorization: "KakaoAK a9beb4e1299d7fac7e38fdecb8f8038e" },
      url: "https://dapi.kakao.com/v2/local/geo/coord2address.json?x=" + map_x + "&y=" + map_y,
      async: false,
      success: function (response) {
        if (response && Array.isArray(response.documents) && response.documents.length > 0) {
          var d = response.documents[0];
          resolved =
            (d.road_address && d.road_address.address_name) ||
            (d.address && d.address.address_name) ||
            "";
        }
      },
    });
  } catch (e) {}
  return resolved;
}

var reqSearchDebounceTimer = null;
var reqSearchCandidates = [];

function escapeReqHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function hideReqSearchResults() {
  $("#req_search_results").hide().empty();
}

function clearReqSearchInput() {
  $("#req_input_search").val("").focus();
  reqSearchCandidates = [];
  hideReqSearchResults();
}

function selectReqSearchCandidate(idx) {
  var doc = reqSearchCandidates[idx];
  if (!doc) return;
  var map_x = doc.x;
  var map_y = doc.y;
  var address = doc.road_address_name || doc.address_name || doc.place_name || "";

  fav_point_x = map_x;
  fav_point_y = map_y;
  fav_point_address = address;

  if (typeof naver !== "undefined" && naver && naver.maps && req_detailMap && req_detailMarker) {
    var new_center = new naver.maps.LatLng(map_y, map_x);
    req_detailMap.setCenter(new_center);
    req_detailMarker.setPosition(new_center);
  }

  $("#req_input_search").val(doc.place_name || address);
  hideReqSearchResults();
}

function renderReqSearchCandidates(docs) {
  reqSearchCandidates = Array.isArray(docs) ? docs : [];
  var $box = $("#req_search_results");
  if (!$box.length) return;

  if (!reqSearchCandidates.length) {
    $box
      .html('<div class="req-search-empty">' + escapeReqHtml(tSafe('ui.report.no_search_result', '검색 결과가 없습니다.')) + '</div>')
      .show();
    return;
  }

  var html = reqSearchCandidates
    .map(function (doc, idx) {
      var title = doc.place_name || doc.address_name || "";
      var addr = doc.road_address_name || doc.address_name || "";
      var cat = doc.category_group_name || "";
      return (
        '<button type="button" class="req-search-item" onclick="selectReqSearchCandidate(' +
        idx +
        ')">' +
        '<div class="req-search-item-top">' +
        '<span class="req-search-item-name">' +
        escapeReqHtml(title) +
        "</span>" +
        (cat ? '<span class="req-search-item-cat">' + escapeReqHtml(cat) + "</span>" : "") +
        "</div>" +
        (addr ? '<div class="req-search-item-addr">' + escapeReqHtml(addr) + "</div>" : "") +
        "</button>"
      );
    })
    .join("");

  $box.html(html).show();
}

function searchAndMove(isLiveTyping) {
  var input_text = ($("#req_input_search").val() || "").trim();
  if (!input_text) {
    hideReqSearchResults();
    return;
  }

  $.ajax({
    type: "GET",
    headers: {
      Authorization: "KakaoAK a9beb4e1299d7fac7e38fdecb8f8038e",
    },
    url:
      "https://dapi.kakao.com/v2/local/search/keyword.json?size=10&query=" +
      encodeURIComponent(input_text),
    async: true,
    success: function (response) {
      var docs = (response && Array.isArray(response.documents)) ? response.documents : [];
      if (docs.length === 0) {
        if (!isLiveTyping) {
          renderReqSearchCandidates([]);
        } else {
          hideReqSearchResults();
        }
        return;
      }
      if (!isLiveTyping && docs.length === 1) {
        reqSearchCandidates = docs;
        selectReqSearchCandidate(0);
        return;
      }
      renderReqSearchCandidates(docs);
    },
    error: function () {
      if (!isLiveTyping) {
        alert("장소 검색 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
      }
    },
  });
}

function getAddress_by_kakao(map_x, map_y){
  //console.log("getAddress_by_kakao called : ", map_x, map_y)
  $.ajax({
    type : "GET",
    headers : {
      "Authorization" : "KakaoAK a9beb4e1299d7fac7e38fdecb8f8038e",
    },
    url : "https://dapi.kakao.com/v2/local/geo/coord2address.json",
    data: {
      x: map_x, // 경도
      y: map_y  // 위도
    },
    async : false,
    success: function (response) {
      if (response.documents.length === 0) {
        alert(tSafe('ui.report.no_address_found', "주소를 찾을 수 없습니다."));
        return;
      }

      const doc = response.documents[0];

      // 도로명 주소 우선, 없으면 지번
      const address = doc.road_address
        ? doc.road_address.address_name
        : doc.address.address_name;

      //console.log("주소:", address);

      // 기존 변수 활용 가능
      fav_point_address = address;

      $("#req_input_search").val(address);
      //return address;
    },
    error: function (err) {
      console.error("주소 변환 실패", err);
    }
  }); 
}

function searchFindKey(e){
  if(e.keyCode == 13){
    if (reqSearchDebounceTimer) clearTimeout(reqSearchDebounceTimer);
    searchAndMove(false);
    return;
  }
  if(e.keyCode == 27){
    hideReqSearchResults();
    return;
  }
  if (reqSearchDebounceTimer) clearTimeout(reqSearchDebounceTimer);
  reqSearchDebounceTimer = setTimeout(function () {
    searchAndMove(true);
  }, 280);
}

$(document).on("click", function (e) {
  if (!$(e.target).closest(".req-search-wrap").length) {
    hideReqSearchResults();
    hideReqSearchResults2();
  }
});

function req_gunguChange(index) {
  rebuildWantedRegions();
}

function req_sidoChange(index) {
  req_optionChange(index);
}

function req_optionChange(index) {
  req_regionName = $("#req_sido" + index + " option:selected").val();
  req_selectedRegion = req_regionName;
  var req_changeItem = [];
  if (req_regionName == "Korea") {
    req_changeItem = inKorea;
  }
  if (req_regionName == "Seoul") {
    req_changeItem = inSeoul;
  }
  if (req_regionName == "Busan") {
    req_changeItem = inBusan;
  }
  if (req_regionName == "Incheon") {
    req_changeItem = inIncheon;
  }
  if (req_regionName == "Daegu") {
    req_changeItem = inDaegu;
  }
  if (req_regionName == "Gwangju") {
    req_changeItem = inGwangju;
  }
  if (req_regionName == "Daejeon") {
    req_changeItem = inDaejeon;
  }
  if (req_regionName == "Ulsan") {
    req_changeItem = inUlsan;
  }
  if (req_regionName == "Sejong") {
    req_changeItem = inSejong;
  }
  if (req_regionName == "Gyeonggi") {
    req_changeItem = inGyeonggi;
  }
  if (req_regionName == "Gangwondo") {
    req_changeItem = typeof inNewGangwondo !== "undefined" ? inNewGangwondo : inGangwondo;
  }
  if (req_regionName == "Chungcheongbukdo") {
    req_changeItem = inChungcheongbukdo;
  }
  if (req_regionName == "Chungcheongnamdo") {
    req_changeItem = inChungcheongnamdo;
  }
  if (req_regionName == "Jeollabukdo") {
    req_changeItem = typeof inNewJeollabukdo !== "undefined" ? inNewJeollabukdo : inJeollabukdo;
  }
  if (req_regionName == "Jeonamgwangju" || req_regionName == "Jeollanamdo") {
    req_changeItem = inJeollanamdo;
  }
  if (req_regionName == "Gyeongsangbukdo") {
    req_changeItem = inGyeongsangbukdo;
  }
  if (req_regionName == "Gyeongsangnamdo") {
    req_changeItem = inGyeongsangnamdo;
  }
  if (req_regionName == "Jejudo") {
    req_changeItem = inJejudo;
  }
  if (!Array.isArray(req_changeItem)) {
    req_changeItem = [];
  }
  $("#req_gungu" + index).empty();

  start_num = 0
  if(currentMenu == "aptrank_price"){
     start_num = 1
  }

  for (var i = start_num; i < req_changeItem.length; i++) {
    var subOption = $("<option value='" + req_changeItem[i][1] + "'>" + tDistrictSafe(req_changeItem[i][1], req_changeItem[i][0]) + "</option>" );    
    $("#req_gungu" + index).append(subOption);
  }

  rebuildWantedRegions();
}

function changeMovingMethod(type){
  movingMethod = type
}

var report_obj = {}

function resultConfirm(inlineStepMode){
  getAddress_by_kakao(fav_point_x, fav_point_y)
  if (fav_point2_enabled) {
    var addr2 = getAddressTextByKakao(fav_point2_x, fav_point2_y);
    if (addr2) fav_point2_address = addr2;
  }

  confirmed_name_val = $("#customer_name").val()
  confirmed_email_val = $("#customer_email").val()

  confirmed_domain_val = $("#customer_email_domain option:selected").val()
  confirmed_domain_txt = $("#customer_email_domain option:selected").text()
  confirmed_domain_idx = $("#customer_email_domain option:selected").index()
  
  if(confirmed_domain_idx == 5){ //직접입력일 경우
    confirmed_email_custom_domain_val = $("#customer_email_domain_custom").val()
  }
  else{
    confirmed_email_custom_domain_val = ""
  }

  confirmed_email_full = confirmed_email_val + "@" + (confirmed_email_custom_domain_val == "" ? confirmed_domain_txt : confirmed_email_custom_domain_val)
 
  confirmed_age_val = $("#customer_age option:selected").val()
  confirmed_age_txt = $("#customer_age option:selected").text()
  confirmed_age_idx = $("#customer_age option:selected").index()
  
  confirmed_family_val = $("#customer_family option:selected").val()
  confirmed_family_txt = $("#customer_family option:selected").text()
  confirmed_family_idx = $("#customer_family option:selected").index()

  confirmed_children_val = $("#customer_children option:selected").val()
  confirmed_children_txt = $("#customer_children option:selected").text()
  confirmed_children_idx = $("#customer_children option:selected").index()

  confirmed_children_type_val = $("#customer_children_type option:selected").val()
  confirmed_children_type_txt = $("#customer_children_type option:selected").text()
  confirmed_children_type_idx = $("#customer_children_type option:selected").index()

  confirmed_income_val = $("#customer_income option:selected").val()
  confirmed_income_txt = $("#customer_income option:selected").text()
  confirmed_income_idx = $("#customer_income option:selected").index()

  confirmed_budget_cash = budget_cash
  confirmed_budget_loan = budget_loan

  confirmed_trans_method = movingMethod
  confirmed_fav_point_x = fav_point_x
  confirmed_fav_point_y = fav_point_y
  confirmed_fav_point_address = fav_point_address

  confirmed_wanted_region = wanted_region
  confirmed_wanted_region_str = wanted_region_str
  confirmed_priority_living = priority_living
  confirmed_priority_trans = priority_trans
  confirmed_priority_infra = priority_infra
  confirmed_priority_edu = priority_edu

  var confirmed_budget_match_mode = $("input[name='budgetMatchMode']:checked").val() || "real_trade";
  var budgetMatchLabelMap = {
    real_trade: "실거래가 기준 (가용 예산 70~105%)",
    conservative: "보수적 매칭 / 상승장, 호가 우위 대비 (65~95%)",
    aggressive: "적극적 매칭 / 하락장, 급매 네고 대비 (75~115%)",
  };
  var confirmed_budget_match_label = budgetMatchLabelMap[confirmed_budget_match_mode] || budgetMatchLabelMap.real_trade;

  //모든 변수 하나의 배열로 만들어 로컬스토리지에 저장
  report_obj = {
    name_val: confirmed_name_val,
    email_val: confirmed_email_val,

    domain_val: confirmed_domain_val,
    domain_txt: confirmed_domain_txt,
    domain_idx: confirmed_domain_idx,

    custom_domain_val : confirmed_email_custom_domain_val,
    email_full: confirmed_email_full,    
    
    age_val : confirmed_age_val,
    age_txt : confirmed_age_txt,
    age_idx : confirmed_age_idx,

    family_val: confirmed_family_val,
    family_txt: confirmed_family_txt,
    family_idx: confirmed_family_idx,
    
    children_val: confirmed_children_val,
    children_txt: confirmed_children_txt,
    children_idx: confirmed_children_idx,

    children_type_val: confirmed_children_type_val,
    children_type_txt: confirmed_children_type_txt,
    children_type_idx: confirmed_children_type_idx,
    
    income_val: confirmed_income_val,
    income_txt: confirmed_income_txt,
    income_idx: confirmed_income_idx,

    budget_cash: confirmed_budget_cash,
    budget_loan: confirmed_budget_loan,
    budget_match_mode: confirmed_budget_match_mode,
    budget_match_label: confirmed_budget_match_label,

    trans_method: confirmed_trans_method,
    trans_method2: movingMethod2,
    fav_point2_enabled: !!fav_point2_enabled,
    fav_point2_x: fav_point2_enabled ? fav_point2_x : "",
    fav_point2_y: fav_point2_enabled ? fav_point2_y : "",
    fav_point2_address: fav_point2_enabled ? (fav_point2_address || "") : "",
    fav_point_balance: fav_point_balance || "balanced",

    fav_point_x: confirmed_fav_point_x,
    fav_point_y: confirmed_fav_point_y,
    fav_point_address: confirmed_fav_point_address,

    wanted_region: confirmed_wanted_region,
    wanted_region_str: confirmed_wanted_region_str,

    priority_living: confirmed_priority_living,
    priority_trans: confirmed_priority_trans,
    priority_infra: confirmed_priority_infra,
    priority_edu: confirmed_priority_edu
  }

  //이름이 반드시 입력되었는지 확인
  if(confirmed_name_val == ""){
    toastMessage(tSafe('ui.report.err_name', "고객 이름을 입력해 주십시오."), 2000)
    if (inlineStepMode) goReqWizardStep(1);
    return false;
  }
  //이메일 주소가 반드시 입력되었는지 확인
  if($("#customer_email").val() == ""){
    toastMessage(tSafe('ui.report.err_email', "이메일 주소를 입력해 주십시오."), 2000)
    if (inlineStepMode) goReqWizardStep(1);
    return false;
  }

  //confirmed_email이 이메일 정규식을 통과하는지 확인
  email_regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if(!email_regex.test(confirmed_email_full)){
    toastMessage(tSafe('ui.report.err_email_invalid', "올바른 이메일 주소를 입력해 주십시오."), 2000)
    if (inlineStepMode) goReqWizardStep(1);
    return false;
  }  
  
  //현금 예산이 반드시 입력되었는지 확인
  if(confirmed_budget_cash == 0 && confirmed_budget_loan == 0){
    toastMessage(tSafe('ui.report.err_budget', "사용 가능 예산을 입력해 주십시오."), 2000)
    if (inlineStepMode) goReqWizardStep(1);
    return false;
  }

  loadReportFinalConfirmModal(report_obj);
  return true;
}

function reportTempSave(){
  confirmed_name = $("#customer_name").val()
  confirmed_email = $("#customer_email").val()

  confirmed_domain = $("#customer_email_domain option:selected").val()
  confirmed_domain_idx = $("#customer_email_domain option:selected").index()
  
  if(confirmed_domain_idx == 5){ //직접입력일 경우
    confirmed_email_custom_domain = $("#customer_email_domain_custom").val()
  }
  else{
    confirmed_email_custom_domain = ""
  }

  confirmed_age = $("#customer_age option:selected").val()
  confirmed_age_idx = $("#customer_age option:selected").index()

  confirmed_family = $("#customer_family option:selected").val()
  confirmed_family_idx = $("#customer_family option:selected").index()

  confirmed_children = $("#customer_children option:selected").val()
  confirmed_children_idx = $("#customer_children option:selected").index()

  confirmed_children_type = $("#customer_children_type option:selected").val()
  confirmed_children_type_idx = $("#customer_children_type option:selected").index()

  confirmed_income = $("#customer_income option:selected").val()
  confirmed_income_idx = $("#customer_income option:selected").index()

  confirmed_budget_cash = budget_cash
  confirmed_budget_loan = budget_loan

  confirmed_trans_method = movingMethod
  confirmed_fav_point_x = fav_point_x
  confirmed_fav_point_y = fav_point_y
  confirmed_fav_point_address = getAddress_by_kakao(fav_point_x, fav_point_y)

  confirmed_wanted_region = wanted_region
  confirmed_wanted_region_str = wanted_region_str
  confirmed_priority_living = priority_living
  confirmed_priority_trans = priority_trans
  confirmed_priority_infra = priority_infra
  confirmed_priority_edu = priority_edu

  //모든 변수 하나의 배열로 만들어 로컬스토리지에 저장
  temp_report_obj = {
    name: confirmed_name,
    email: confirmed_email,
    domain : confirmed_domain,
    domain_idx: confirmed_domain_idx,
    email_custom_domain: confirmed_email_custom_domain,
    age: confirmed_age_idx,
    family: confirmed_family,
    children: confirmed_children_idx,
    children_type: confirmed_children_type_idx,
    income: confirmed_income_idx,
    budget_cash: confirmed_budget_cash,
    budget_loan: confirmed_budget_loan,
    trans_method: confirmed_trans_method,
    trans_method2: movingMethod2,
    fav_point2_enabled: !!fav_point2_enabled,
    fav_point2_x: fav_point2_x,
    fav_point2_y: fav_point2_y,
    fav_point2_address: fav_point2_enabled ? (getAddressTextByKakao(fav_point2_x, fav_point2_y) || fav_point2_address) : "",
    fav_point_balance: fav_point_balance || "balanced",
    fav_point_x: confirmed_fav_point_x,
    fav_point_y: confirmed_fav_point_y,
    fav_point_address: confirmed_fav_point_address,
    wanted_region: confirmed_wanted_region,
    priority_living: confirmed_priority_living,
    priority_trans: confirmed_priority_trans,
    priority_infra: confirmed_priority_infra,
    priority_edu: confirmed_priority_edu
  }
  localStorage.setItem("temp_report_obj", JSON.stringify(temp_report_obj))

  toastMessage(tSafe('ui.report.saved_temp', "임시저장이 완료되었습니다."), 2000)
}

function reportTempLoad(){
  //console.log("reportTempLoad called")
  temp_report_str = localStorage.getItem("temp_report_obj")
  if(temp_report_str == null){
    toastMessage(tSafe('ui.report.no_temp_data', "저장된 임시 데이터가 없습니다."), 2000)
    return
  }
  temp_report_obj = JSON.parse(temp_report_str)
  //console.log(temp_report_obj)

  $("#customer_name").val(temp_report_obj.name)
  $("#customer_email").val(temp_report_obj.email)

  $("#customer_email_domain option[value = " + temp_report_obj.domain + "]").prop('selected', true)

  if(temp_report_obj.domain_idx == 5){ //직접입력일 경우
    changeEmailDomain("custom")
    $("#customer_email_domain_custom").val(temp_report_obj.email_custom_domain)    
  }  

  $("#customer_age option[value = " + temp_report_obj.age + "]").prop('selected', true)
  changeAge(temp_report_obj.age)
  
  $("#customer_family option[value = " + temp_report_obj.family + "]").prop('selected', true)
  changeFamily(temp_report_obj.family)
  
  $("#customer_children option[value = " + temp_report_obj.children + "]").prop('selected', true)
  $("#customer_children_type option[value = " + temp_report_obj.children_type + "]").prop('selected', true)
  $("#customer_income option[value = " + temp_report_obj.income + "]").prop('selected', true)

  budget_cash = Number(temp_report_obj.budget_cash)
  budget_loan = Number(temp_report_obj.budget_loan)
  $("#budget_cash").val(budget_cash.toLocaleString('ko-KR'))
  $("#budget_loan").val(budget_loan.toLocaleString('ko-KR'))
  changeNumberFormat(1, $("#budget_cash")[0])
  changeNumberFormat(2, $("#budget_loan")[0])

  movingMethod = temp_report_obj.trans_method
  if(movingMethod == 'public'){
    $("#movingPublic").prop("checked", true)
  }
  else{
    $("#movingDriving").prop("checked", true)
  }

  fav_point_x = temp_report_obj.fav_point_x
  fav_point_y = temp_report_obj.fav_point_y
  fav_point_address = temp_report_obj.fav_point_address
  req_detailMarker.setPosition(new naver.maps.LatLng(Number(fav_point_y), Number(fav_point_x)));
  req_detailMap.setCenter(new naver.maps.LatLng(Number(fav_point_y), Number(fav_point_x)));

  if (temp_report_obj.fav_point2_enabled) {
    fav_point2_x = temp_report_obj.fav_point2_x || 127.1105633;
    fav_point2_y = temp_report_obj.fav_point2_y || 37.3947613;
    fav_point2_address = temp_report_obj.fav_point2_address || "";
    movingMethod2 = temp_report_obj.trans_method2 === "driving" ? "driving" : "public";
    fav_point_balance = temp_report_obj.fav_point_balance || "balanced";
    $("#movingPublic2").prop("checked", movingMethod2 !== "driving");
    $("#movingDriving2").prop("checked", movingMethod2 === "driving");
    $("input[name='favPointBalance'][value='" + fav_point_balance + "']").prop("checked", true);
    toggleSecondFavLocation(true);
  } else {
    toggleSecondFavLocation(false);
  }

  wanted_region_load = temp_report_obj.wanted_region || [];
  reqActiveRegionCount = Math.min(4, Math.max(1, wanted_region_load.length));

  for(var i=1; i<=reqActiveRegionCount; i++){
    if (wanted_region_load[i-1]) {
      $("#req_sido" + i + " option[value='" + wanted_region_load[i-1][0] + "']").prop('selected', true)
      req_optionChange(i)
      $("#req_gungu" + i + " option[value='" + wanted_region_load[i-1][1] + "']").prop('selected', true)
    }
  }
  syncReqRegionsUI();

  $("#range_living").val(temp_report_obj.priority_living)
  $("#range_living_val").html(temp_report_obj.priority_living)
  priority_living = temp_report_obj.priority_living
  syncReqRangeTrack(document.getElementById("range_living"))
  $("#range_trans").val(temp_report_obj.priority_trans)
  $("#range_trans_val").html(temp_report_obj.priority_trans)
  priority_trans = temp_report_obj.priority_trans
  syncReqRangeTrack(document.getElementById("range_trans"))
  $("#range_infra").val(temp_report_obj.priority_infra)
  $("#range_infra_val").html(temp_report_obj.priority_infra)
  priority_infra = temp_report_obj.priority_infra
  syncReqRangeTrack(document.getElementById("range_infra"))
  $("#range_edu").val(temp_report_obj.priority_edu)
  $("#range_edu_val").html(temp_report_obj.priority_edu)
  priority_edu = temp_report_obj.priority_edu
  syncReqRangeTrack(document.getElementById("range_edu"))

  toastMessage(tSafe('ui.report.loaded_temp', "임시저장 데이터를 불러왔습니다."), 2000)
}

function changeEmailDomain(val){
  if(val == "custom"){
    $("#customer_email_domain_input").show()
    $("#customer_email_domain_input").val("")
    $("#customer_email_domain_input").focus()
  }
  else{
    $("#customer_email_domain_input").hide()
  }
}

function reportBack(){
  $("#requestReportModal .modal-dialog").removeClass("modal-md").addClass("modal-lg")
  $("#requestReportModalContent").show()
  $("#requestReportConfirmModalContent").hide()
}

function closeAllModals(){
  $('.modal').modal('hide')
  $('.modal-backdrop').remove()
  modalStack = []
}

function openReportRequestModal(){  
  if (!(typeof window.isRealRankusAdminUser === "function" && window.isRealRankusAdminUser())) {
    if (typeof toastMessage === "function") {
      toastMessage("현재 리얼리포트 서비스는 관리자 점검 중입니다.", 2500);
    }
    return;
  }
  closeAllModals()
  $("#requestReportModalContent").show()
  $("#requestReportConfirmModalContent").hide()
  $("#requestReportModal .modal-dialog").removeClass("modal-md").addClass("modal-lg")
  goReqWizardStep(1)
  // 로그인 사용자 이름/이메일 자동 채움 (비어있을 때만)
  try {
    var curUser = (typeof firebase !== "undefined" && firebase.auth) ? firebase.auth().currentUser : null;
    if (curUser) {
      if (curUser.displayName && !$("#customer_name").val()) {
        $("#customer_name").val(curUser.displayName);
      }
      if (curUser.email && !$("#customer_email_single").val()) {
        $("#customer_email_single").val(curUser.email);
        syncSingleEmailToLegacy(curUser.email);
      }
    }
  } catch (e) {}
  updateReqTotalBudgetSummary();
  openModal("requestReportModal")
  $(".modal-backdrop").css({"width":"100%"})
}

function loadReportFinalConfirmModal(report_obj){
  $(".modal-backdrop").css({"width":"100%"})
  //console.log("loadReportFinalConfirmModal called")
  //console.log(report_obj)  

  customer_name = report_obj.name_val
  customer_email = report_obj.email_full
  customer_age = report_obj.age_txt
  customer_family = report_obj.family_txt
  customer_children = report_obj.children_txt
  customer_children_type = report_obj.children_type_txt
  customer_income = report_obj.income_txt
  customer_budget_cash = formatBudget(report_obj.budget_cash)
  customer_budget_loan = formatBudget(report_obj.budget_loan)
  customer_fav_point_address = report_obj.fav_point_address
  customer_wanted_region_str = (report_obj.wanted_region_str).join(",")
  customer_wanted_region_str = customer_wanted_region_str.replaceAll(",", ", ")
  customer_priority_living = report_obj.priority_living
  customer_priority_trans = report_obj.priority_trans
  customer_priority_infra = report_obj.priority_infra
  customer_priority_edu = report_obj.priority_edu

  var tConfirmDesc1 = tSafe('ui.report.confirm_desc_1', '고객님의 입력 정보를 최종 확인 후, \'리포트 요청하기\' 버튼을 누르시면 리포트 요청이 완료됩니다.');
  var tConfirmDesc2 = tSafe('ui.report.confirm_desc_2', '리포트 요청 완료 후, 입금이 확인되면 리포트 제작이 시작되며, 24시간 이내에 이메일로 리포트가 발송됩니다.');
  var tConfirmDesc3 = tSafe('ui.report.confirm_desc_3', '문의사항은 <a href="http://pf.kakao.com/_vESNb/chat" target="_blank">카카오톡 채널 \'리얼랭커스\'</a>로 문의해 주세요.');

  var tCustInfoTitle = tSafe('ui.report.customer_info', '고객 정보');
  var tCustNameLabel = tSafe('ui.report.customer_name', '이름');
  var tCustEmailLabel = tSafe('ui.report.customer_email', '이메일 주소');
  var tCustAgeLabel = tSafe('ui.report.customer_age', '연령대');
  var tCustFamilyLabel = tSafe('ui.report.customer_family', '가족구성');
  var tCustChildrenLabel = tSafe('ui.report.customer_children', '자녀구성');
  var tCustIncomeLabel = tSafe('ui.report.customer_income', '가족연소득');

  var tBudgetTitle = tSafe('ui.report.step_budget', '예산');
  var tBudgetCashLabel = tSafe('ui.report.budget_cash', '사용 가능 예산');
  var tBudgetLoanLabel = tSafe('ui.report.budget_loan', '대출 가능 금액');

  var tLocationTitle = tSafe('ui.report.step_location', '선호 위치 및 중요도');
  var tFavLocationLabel = tSafe('ui.report.customer_fav_point_address', '자주 가는 위치');
  var tWantedRegionLabel = tSafe('ui.report.customer_wanted_region_str', '원하는 지역');
  var tPriorityLabel = tSafe('ui.report.customer_priority', '중요도');

  var tLivingText = tSafe('ui.weight_living', '주거');
  var tTransText = tSafe('ui.weight_transport', '교통');
  var tInfraText = tSafe('ui.weight_infra', '인프라');
  var tEduText = tSafe('ui.weight_edu', '교육');

  var isAdminBeta =
    typeof window.isRealRankusAdminUser === "function" && window.isRealRankusAdminUser();

  var tCopiedAccount = tSafe('ui.report.copied_account', '계좌번호가 복사되었습니다.');
  var tAccountNo = tSafe('ui.report.account_no', '입금 계좌번호 : 신협 137-015-668232');
  var tCopyBtn = tSafe('ui.report.copy_btn', '[복사하기]');
  var tAccountHolder = tSafe('ui.report.account_holder', '예금주 : 리얼랭커스(이주호)');
  var tAccountPrice = tSafe('ui.report.account_price', '금액 : 29,900원');
  var tCashReceipt = tSafe('ui.report.cash_receipt', '현금영수증 발행 여부');
  var tReceiptNo = tSafe('ui.report.receipt_no', '미발행');
  var tReceiptYes = tSafe('ui.report.receipt_yes', '발행 (');
  var tPhoneNo = tSafe('ui.report.phone_no', '휴대폰 번호');

  var paymentCardHtml = isAdminBeta
    ? ""
    : `
    <div class="req-confirm-card">
      <div class="req_final_confirm_title">입금 및 현금영수증 안내</div>
      <div class='req_description_notice' style="text-align:left; font-size:0.84rem; font-weight:600; margin-bottom:10px;">
        <ul style="margin:0; padding-left:18px;">
          <li style="cursor:pointer;" onClick="CopyToClipboard('신협 137015668232', '${tCopiedAccount}')">${tAccountNo} <span style='color:#4f46e5;'>${tCopyBtn}</span></li>
          <li>${tAccountHolder}</li>
          <li>${tAccountPrice}</li>
        </ul>
      </div>
      <div id="req_receipt_request" style="font-size:0.82rem; font-weight:600;">
        <div style="margin-bottom:6px; color:#334155;">${tCashReceipt}</div>
        <div id="req_receipt_option" style="display:flex; flex-wrap:wrap; align-items:center; gap:12px;">
          <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer;"><input class="form-check-input" type="radio" name="btnReceipt" autocomplete="off" id="receiptNo" value="no" onChange="receiptOptionChanged()" checked> ${tReceiptNo}</label>
          <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer;"><input class="form-check-input" type="radio" name="btnReceipt" autocomplete="off" id="receiptYes" value="yes" onChange="receiptOptionChanged()"/> ${tReceiptYes} ${tPhoneNo} : <input id='receipt_phone' type="tel" placeholder="01012345678" style="width:150px !important; display:inline-block; padding:4px 8px !important;" disabled> )</label>
        </div>
      </div>
    </div>
    `;

  var noticeHtml = isAdminBeta
    ? "<ul><li>입력 정보를 최종 확인하신 뒤 아래 버튼을 누르시면 리얼리포트가 즉시 자동 생성됩니다.</li></ul>"
    : `<ul><li>${tConfirmDesc1}</li><li>${tConfirmDesc2}</li><li>${tConfirmDesc3}</li></ul>`;

  var confirm_html = `
    <div id="req_description_notice" style="margin-bottom:4px;">
      ${noticeHtml}
    </div>

    <div class="req-confirm-card">
      <div class="req_final_confirm_title">${tCustInfoTitle}</div>
      <div class="req_final_confirm_table">
        <div>${tCustNameLabel}</div>
        <div class="req_final_confirm_value">` + customer_name + `</div>

        <div>${tCustEmailLabel}</div>
        <div class="req_final_confirm_value">` + customer_email + `</div>

        <div>${tCustAgeLabel}</div>
        <div class="req_final_confirm_value">` + customer_age + `</div>

        <div>${tCustFamilyLabel}</div>
        <div class="req_final_confirm_value">` + customer_family + `</div>

        <div>${tCustChildrenLabel}</div>
        <div class="req_final_confirm_value">` + customer_children + ` (` + customer_children_type + `)</div>

        <div>${tCustIncomeLabel}</div>
        <div class="req_final_confirm_value">` + customer_income + `</div>
      </div>
    </div>

    <div class="req-confirm-card">
      <div class="req_final_confirm_title">${tBudgetTitle}</div>
      <div class="req_final_confirm_table">
        <div>${tBudgetCashLabel}</div>
        <div class="req_final_confirm_value">` + customer_budget_cash + `</div>

        <div>${tBudgetLoanLabel}</div>
        <div class="req_final_confirm_value">` + customer_budget_loan + `</div>

        <div>예산 매칭 기준</div>
        <div class="req_final_confirm_value">` + (report_obj.budget_match_label || "실거래가 기준 (가용 예산 70~105%)") + `</div>
      </div>
    </div>

    <div class="req-confirm-card">
      <div class="req_final_confirm_title">${tLocationTitle}</div>
      <div class="req_final_confirm_table">
        <div>${report_obj.fav_point2_enabled ? '자주 가는 위치 1' : tFavLocationLabel}</div>
        <div class="req_final_confirm_value">` + customer_fav_point_address + ` (${report_obj.trans_method === 'driving' ? '자차' : '대중교통'})</div>
        ${
          report_obj.fav_point2_enabled
            ? `<div>자주 가는 위치 2</div>
               <div class="req_final_confirm_value">` +
              (report_obj.fav_point2_address || '지정 위치 2') +
              ` (${report_obj.trans_method2 === 'driving' ? '자차' : '대중교통'})</div>
               <div>통근 비중</div>
               <div class="req_final_confirm_value">` +
              (report_obj.fav_point_balance === 'loc1'
                ? '위치 1 우선 (70:30)'
                : report_obj.fav_point_balance === 'loc2'
                ? '위치 2 우선 (30:70)'
                : '균등 (50:50)') +
              `</div>`
            : ''
        }

        <div>${tWantedRegionLabel}</div>
        <div class="req_final_confirm_value">` + customer_wanted_region_str + `</div>

        <div>${tPriorityLabel}</div>
        <div class="req_final_confirm_value" style="display:grid; grid-template-columns:1fr 1fr; row-gap:5px;">
          <div>${tLivingText} : ` + customer_priority_living + `</div>
          <div>${tTransText} : ` + customer_priority_trans + `</div>
          <div>${tInfraText} : ` + customer_priority_infra + `</div>
          <div>${tEduText} : ` + customer_priority_edu + `</div>
        </div>
      </div>
    </div>

    ${paymentCardHtml}
  `;

  $("#reqStep4ConfirmBody").html(confirm_html);
  $("#req_btn_final_confirm").text(isAdminBeta ? "맞춤 리포트 보기" : tSafe('ui.report.submit', '리포트 요청하기'));

  if(isMobile){
    $("#req_description_notice").css("font-size", "0.75em")
  }
}

function submitReportRequest(){
  //report_obj에 requestDate 추가
  var today = new Date();
  var year = today.getFullYear();
  var month = String(today.getMonth() + 1).padStart(2, '0');
  var day = String(today.getDate()).padStart(2, '0');
  var hours = String(today.getHours()).padStart(2, '0');
  var minutes = String(today.getMinutes()).padStart(2, '0');
  var seconds = String(today.getSeconds()).padStart(2, '0');
  var formattedDate = year + '-' + month + '-' + day + ' ' + hours + ':' + minutes + ':' + seconds;
  var str_now = year + month + day + "_" + hours + minutes + seconds

  report_obj.requestDateStr = formattedDate
  report_obj.requestDate = today
  report_obj.paid = false
  report_obj.progress = "Pending"

  //현금영수증 발급 요청 여부 및 전화/사업자번호    
  var receipt_requested = $("#receiptYes").is(":checked") ? true : false
  var receipt_phone = $("#receipt_phone").val()

  //텔레그램 메시지 작성
  var is_en = (typeof window.LANG !== 'undefined' && window.LANG === 'en');
  var telegram_message = "";
  if (is_en) {
    telegram_message = `[Real Report Request Notification]<br>
 ㆍName : ` + report_obj.name_val + `<br>
 ㆍEmail : ` + report_obj.email_full + `<br>
 ㆍAge : ` + report_obj.age_txt + `<br>
 ㆍRequest Date : ` + report_obj.requestDateStr + `<br>
 ㆍBudget : Cash ` + formatBudget(report_obj.budget_cash) + `, Loan ` + formatBudget(report_obj.budget_loan) + `<br>
 ㆍPreferred Location : ` + report_obj.fav_point_address + `<br>
 ㆍPreferred Districts : ` + (report_obj.wanted_region_str).join(", ") + `<br>
 ㆍPriority - Residence : ` + report_obj.priority_living + `, Transport: ` + report_obj.priority_trans + `, Infra: ` + report_obj.priority_infra + `, Edu: ` + report_obj.priority_edu + `<br>
 ㆍCash Receipt Requested : ` + (receipt_requested ? "Yes (Phone/Business No: " + receipt_phone + ")" : "No") + `<br>
 ----------------------------------------`;
  } else {
    telegram_message = `[리얼리포트 요청 알림]<br>
 ㆍ이름 : ` + report_obj.name_val + `<br>
 ㆍ이메일 : ` + report_obj.email_full + `<br>
 ㆍ연령 : ` + report_obj.age_txt + `<br>
 ㆍ요청일시 : ` + report_obj.requestDateStr + `<br>
 ㆍ예산 : 현금 ` + numberToKorean(report_obj.budget_cash) + `원, 대출 ` + numberToKorean(report_obj.budget_loan) + `원<br>
 ㆍ선호 위치 : ` + report_obj.fav_point_address + `<br>
 ㆍ원하는 지역 : ` + (report_obj.wanted_region_str).join(", ") + `<br>
 ㆍ중요도 - 주거 : ` + report_obj.priority_living + `, 교통: ` + report_obj.priority_trans + `, 인프라: ` + report_obj.priority_infra + `, 교육: ` + report_obj.priority_edu + `<br>
 ㆍ현금영수증 발급 요청 : ` + (receipt_requested ? "예 (전화/사업자번호: " + receipt_phone + ")" : "아니오") + `<br>
 ----------------------------------------`;
  }

  //sendTelegram_single_message(telegram_message)

  db_domain_txt = report_obj.email_full.replace(/[@.#$\[\]\/]/g, "_")

  //Firebase Realtime Database에 저장할 데이터 형식으로 변환
  var requestData = {
      name_val: report_obj.name_val,
      email_val: report_obj.email_val,

      domain_val: report_obj.domain_val,
      domain_txt: report_obj.domain_txt,
      domain_idx: report_obj.domain_idx,

      custom_domain_val : report_obj.custom_domain_val,
      email_full: report_obj.email_full,    
      
      age_val : report_obj.age_val,
      age_txt : report_obj.age_txt,
      age_idx : report_obj.age_idx,

      family_val: report_obj.family_val,
      family_txt: report_obj.family_txt,
      family_idx: report_obj.family_idx,
      
      children_val: report_obj.children_val,
      children_txt: report_obj.children_txt,
      children_idx: report_obj.children_idx,

      children_type_val: report_obj.children_type_val,
      children_type_txt: report_obj.children_type_txt,
      children_type_idx: report_obj.children_type_idx,
      
      income_val: report_obj.income_val,
      income_txt: report_obj.income_txt,
      income_idx: report_obj.income_idx,

      budget_cash: report_obj.budget_cash,
      budget_loan: report_obj.budget_loan,
      budget_match_mode: report_obj.budget_match_mode || "real_trade",
      budget_match_label: report_obj.budget_match_label || "실거래가 기준 (가용 예산 70~105%)",
      uid: (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) ? firebase.auth().currentUser.uid : "",
      payment_status: "pending_payment",

      trans_method: report_obj.trans_method,
      trans_method2: report_obj.trans_method2 || "public",
      fav_point2_enabled: !!report_obj.fav_point2_enabled,
      fav_point2_x: report_obj.fav_point2_x || "",
      fav_point2_y: report_obj.fav_point2_y || "",
      fav_point2_address: report_obj.fav_point2_address || "",
      fav_point_balance: report_obj.fav_point_balance || "balanced",

      fav_point_x: report_obj.fav_point_x,
      fav_point_y: report_obj.fav_point_y,
      fav_point_address: report_obj.fav_point_address,

      wanted_region: report_obj.wanted_region,
      wanted_region_str: report_obj.wanted_region_str,

      priority_living: report_obj.priority_living,
      priority_trans: report_obj.priority_trans,
      priority_infra: report_obj.priority_infra,
      priority_edu: report_obj.priority_edu,

      receipt_requested: receipt_requested,
      receipt_phone: receipt_phone,

      requestDateStr: report_obj.requestDateStr,
      requestDate: report_obj.requestDate,
      paid: report_obj.paid,
      progress: report_obj.progress
  }

  //requestData의 모든 하위 항목에 undefined 값이 있으면 빈 문자열로 변경
  for (var key in requestData) {
    if (requestData[key] === undefined) {
      requestData[key] = "";
    }
  }

  //현금영수증을 요청했으나, 전화번호가 비어있으면 오류 메시지 출력 후 함수 종료
  if(receipt_requested && (receipt_phone == "" || receipt_phone == null)){
    toastMessage(tSafe('ui.report.err_receipt_phone', "현금영수증 발급을 위해 휴대폰번호 또는 사업자등록번호를 입력해 주십시오."), 2000)
    return
  }

  var fullDbKey = db_domain_txt + "_" + str_now;
  var isAdminAutoRun =
    typeof window.isRealRankusAdminUser === "function" &&
    window.isRealRankusAdminUser() &&
    typeof window.startBackgroundReportGenerator === "function";

  if (isAdminAutoRun) {
    requestData.paid = true;
    requestData.payment_status = "admin_beta";
    requestData.progress = "Generating";
    window.lastReportOrderData = Object.assign({ dbKey: fullDbKey, orderId: fullDbKey }, requestData);

    // RTDB 저장은 비동기로 시도하되, 실패하더라도 관리자 자동 생성 엔진은 즉시 실행
    try {
      if (typeof requestReport_db !== "undefined" && requestReport_db.database) {
        requestReport_db.database().ref(fullDbKey).set(requestData).catch(function (err) {
          console.warn("Admin RTDB log save skipped:", err);
        });
      }
    } catch (e) {}

    closeAllModals();
    window.startBackgroundReportGenerator(fullDbKey);
    return;
  }

  requestReport_db.database().ref(fullDbKey).set(requestData)
  .then(() => {
    sendTelegram_single_message(telegram_message)
    toastMessage(tSafe('ui.report.submit_success', "리포트 요청이 완료되었습니다. 입금 확인 후 리포트 제작이 시작됩니다."), 2000)
    closeAllModals()
  })
  .catch((error) => {
    console.error("Error adding document: ", error);
    toastMessage(tSafe('ui.report.submit_error', "리포트 요청 중 오류가 발생했습니다. 다시 시도해 주십시오."), 2000)
  });
}