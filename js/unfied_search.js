/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-28)]
 * - 2026-12-07: isolate admin dashboard in /admin and add all-services analytics tracker
 * - 2026-12-28: 지역내검색 라디오 제거 및 항상 전국 통합 검색(unifiedAptSearch)으로 단순화
 */
var _rrUnifiedSearchTimer = null;
var _rrLastUnifiedQuery = null;

function goSearchBySearchType(){
  if(selectedRegion == "Korea"){
    $("#searchingBox").css({'top':'96px'})
  }
  else{
    $("#searchingBox").css({'top':'115px'})
  }

  searchType = "global";
  var rawVal = ($('#inputUnifiedSearch').val() || "").trim();
  if (rawVal.length < 2) {
    if (_rrUnifiedSearchTimer) { clearTimeout(_rrUnifiedSearchTimer); _rrUnifiedSearchTimer = null; }
    _rrLastUnifiedQuery = null;
    unifiedAptSearch();
    return;
  }

  if (rawVal === _rrLastUnifiedQuery) return;
  if (_rrUnifiedSearchTimer) clearTimeout(_rrUnifiedSearchTimer);

  // 입력 중 즉시 검색 중 스피너 표시 후 디바운스 실행 (한글 조합/연속 입력 중 멈춤 방지)
  var loadingMsg = (typeof tSafe === "function")
    ? tSafe("ui.report.searching_loading", "검색 중...")
    : "검색 중...";
  $('#searchingBox').html(
    "<div style='display:flex;align-items:center;justify-content:center;gap:8px;padding:28px 12px;color:#475569;font-size:0.9em;font-weight:600;'>" +
    "<span class='spinner-border spinner-border-sm' role='status' aria-hidden='true' style='color:#E43B46;'></span>" +
    "<span>" + loadingMsg + "</span></div>"
  ).show();

  _rrUnifiedSearchTimer = setTimeout(function () {
    _rrUnifiedSearchTimer = null;
    unifiedAptSearch();
  }, 160);
}

function showUnifiedSearchBar(){  
  showUnifiedAptSearchBar()
}

function showUnifiedAptSearchBar(){  
  $("#baseModal").css({'width' : '600px'})
  //$("#searchCard").slideDown();    
  $("#unifiedSearchCard").stop(true, false).animate({
    opacity: 1.0,
    top: '0'
  }, 400, 'easeOutQuad'
  );
  $("#closeUnifiedSearch_floating").stop(true, false).animate({
    opacity: 1.0,
    right: '5'
  }, 700, 'easeOutQuad'
  );
  $('#inputUnifiedSearch').focus();

  var addon_html = "<div style='font-size: 0.9em; font-weight: 600; text-align:center; padding-top: 30px'>빠른 검색 속도를 위해 <br> 두 글자 이상부터 검색할 수 있도록 해 두었어요!<br></div>"
  addon_html += "<div id='recent_search_box'>최근검색</div>"

  if(recent_search.length > 0){    
    for(var i = 0 ; i < recent_search.length ; i++){
      addon_html += "<div class='recentListBox'>";
      addon_html += "<div class='recentListBox_complex' onClick='searchingUpdate(\"" + recent_search[i][0] + "\",\"" + recent_search[i][1] + "\",\"" + recent_search[i][2] + "\",\"" + recent_search[i][3] + "\",\"" + recent_search[i][4] + "\")'>"
        addon_html += "<div class='searched_apt_name'>" + recent_search[i][3] + "</div>"
        addon_html += "<div class='searched_apt_info'>" + recent_search[i][4] + "</div>"
        addon_html += "<div class='searched_apt_date'>" + formatRecentSearchDisplay(recent_search[i][5], recent_search[i][6], false) + "</div>"
      addon_html += "</div>"
      addon_html += "<div class='deleteRecent' onClick='removeRecent( + \"" + i + "\")'><i class='fa-solid fa-circle-xmark'></i></div>"
      addon_html += "</div>"
    }
  }

  $('#searchingBox').html("");
  $('#searchingBox').append(addon_html);
  $("#searchingBox").show()
}

function removeRecent(index){
  recent_search.splice(index, 1)
  save_recent_to_LocalStorage(recent_search)

  var addon_html = "<div style='font-size: 0.9em; font-weight: 600; text-align:center; padding-top: 30px'>빠른 검색 속도를 위해 <br> 두 글자 이상부터 검색할 수 있도록 해 두었어요!<br></div>"
  addon_html += "<div id='recent_search_box'>최근검색</div>"

  if(recent_search.length > 0){    
    for(var i = 0 ; i < recent_search.length ; i++){
      addon_html += "<div class='recentListBox'>";
      addon_html += "<div class='recentListBox_complex'  onClick='searchingUpdate(\"" + recent_search[i][0] + "\",\"" + recent_search[i][1] + "\",\"" + recent_search[i][2] + "\",\"" + recent_search[i][3] + "\",\"" + recent_search[i][4] + "\")'>"
        addon_html += "<div class='searched_apt_name'>" + recent_search[i][3] + "</div>"
        addon_html += "<div class='searched_apt_info'>" + recent_search[i][4] + "</div>"
        addon_html += "<div class='searched_apt_date'>" + formatRecentSearchDisplay(recent_search[i][5], recent_search[i][6], false) + "</div>"
      addon_html += "</div>"
      addon_html += "<div class='deleteRecent' onClick='removeRecent( + \"" + i + "\")'><i class='fa-solid fa-circle-xmark'></i></div>"
      addon_html += "</div>"
    }
  }

  $('#searchingBox').html("");
  $('#searchingBox').append(addon_html);
  $("#searchingBox").show()
}

function closeUnifiedSearch(){
  if (_rrUnifiedSearchTimer) { clearTimeout(_rrUnifiedSearchTimer); _rrUnifiedSearchTimer = null; }
  _rrLastUnifiedQuery = null;
  $("#unifiedSearchCard").stop(true, false).animate({
    opacity: 0.0,
    top: '-150px'
  }, 400, 'easeInQuad'
  );
  $("#closeUnifiedSearch_floating").stop(true, false).animate({
    opacity: 0.0,
    right: '-200px'
  }, 400, 'easeInQuad'
  );
  $('#inputUnifiedSearch').val("")
  $('#inputUnifiedSearch').blur();
  $('#searchingBox').hide()
  // 2026-12-28: 모바일 가상 키보드가 닫힌 직후 지도/리스트 높이를 전체 화면 크기로 복원
  if (typeof window.syncMobileMapLayout === "function") {
    setTimeout(window.syncMobileMapLayout, 120);
    setTimeout(window.syncMobileMapLayout, 360);
  }
  //updateRegion()
}

function aptSearch2(){
  $('#searchingBox').html("");
  unifiedInput = $('#inputUnifiedSearch').val()

  if(unifiedInput.length >= 1){
    for(var i = 0 ; i < internalSearching.length ; i++){
      var aptName = internalSearching[i]["아파트명"]
      var searchName = internalSearching[i]["아파트명"]// + " " + internalSearching[i]["법정동주소"]

      if(searchName.indexOf(unifiedInput) >= 0){
        var aptName = internalSearching[i]["아파트명"]
        var aptAddress = internalSearching[i]["법정동주소"]        
        var code = internalSearching[i]["검색코드"]
        var sido = internalSearching[i]["시도"]
        var gungu = internalSearching[i]["군구"]        

        var addon_html = "<div class='searchedListBox' onClick='internalSearchingUpdate(\"" + i + "\", \"" + code + "\",\"" + sido + "\",\"" + gungu + "\",\"" + aptName + "\",\"" + aptAddress + "\")'>";        
        addon_html += "<div class='searched_apt_name'>" + aptName + "</div>"
        addon_html += "<div class='searched_apt_info'>" + aptAddress + "</div>";
        addon_html += "</div>"

        //$('#dataList').append(addon_html);
        $('#searchingBox').append(addon_html);
        $('#searchingBox').show()
      }
      $(".searched_apt_name:contains('" + unifiedInput + "')").each(function(){
        var regex = new RegExp(unifiedInput, 'gi')
        $(this).html( $(this).text().replace(regex, "<span class='colorTxt'>"+unifiedInput+"</span>") );
      })
      /*
      $(".searched_apt_info:contains('" + unifiedInput + "')").each(function(){
        var regex2 = new RegExp(unifiedInput, 'gi')
        $(this).html( $(this).text().replace(regex2, "<span class='colorTxt'>"+unifiedInput+"</span>") );
      })
      */    
      //$('html').scrollTop(0)
    }
    $('#searchingBox').append("<div style='height: 3em'></div>");
    if (window.RRAnalytics && $('#searchingBox .searchedListBox').length === 0) {
      clearTimeout(window.__rrZeroSearchTimer);
      var _zeroQuery = unifiedInput;
      window.__rrZeroSearchTimer = setTimeout(function () {
        if ($('#searchingBox .searchedListBox').length === 0) {
          window.RRAnalytics.trackZeroSearch(_zeroQuery);
        }
      }, 1200);
    } else {
      clearTimeout(window.__rrZeroSearchTimer);
    }
  }
}
  
var unifiedInput = ""
function unifiedAptSearch(){
  //$('#dataList').html("");
  $('#searchingBox').html("");
  unifiedInput_base = $('#inputUnifiedSearch').val()
  unifiedInput = unifiedInput_base.trim()

  unifiedInput_arr = []
  unifiedInput_arr_base = unifiedInput.split(" ")
  
  if(unifiedInput_arr_base.length == 1){
    unifiedInput_arr[0] = unifiedInput_arr_base[0]
  }
  else if(unifiedInput_arr_base.length == 2){
    unifiedInput_arr[0] = unifiedInput_arr_base[0]
    unifiedInput_arr[1] = unifiedInput_arr_base[1]
  }
  else{    
    inputStr = ""
    for(var k = 1; k < unifiedInput_arr_base.length ; k++){
      inputStr += unifiedInput_arr_base[k]
    }
    unifiedInput_arr[0] = unifiedInput_arr_base[0]
    unifiedInput_arr[1] = inputStr    
  }

  if(unifiedInput.length >= 2){
      if(unifiedInput_arr.length == 1){
        for(var i = 0 ; i < searchingData.data.length ; i++){
          var aptName = searchingData.data[i]["아파트명"]
          var searchName = searchingData.data[i]["아파트명"] + " " + searchingData.data[i]["법정동주소"]

          if(searchName.indexOf(unifiedInput) >= 0){
            var aptName = searchingData.data[i]["아파트명"]
            var aptAddress = searchingData.data[i]["법정동주소"]
            var code = searchingData.data[i]["검색코드"]
            var sido = searchingData.data[i]["sido"]
            var gungu = searchingData.data[i]["gungu"]

            var addon_html = "<div class='searchedListBox' onClick='searchingUpdate(\"" + code + "\",\"" + sido + "\",\"" + gungu + "\",\"" + aptName + "\",\"" + aptAddress + "\")'>";
            addon_html += "<div class='searched_apt_name'>" + aptName + "</div>"
            addon_html += "<div class='searched_apt_info'>" + aptAddress + "</div>";
            addon_html += "</div>"

            //$('#dataList').append(addon_html);
            $('#searchingBox').append(addon_html);
            $('#searchingBox').show()
          }
        }
        $(".searched_apt_name:contains('" + unifiedInput + "')").each(function(){
          var regex = new RegExp(unifiedInput, 'gi')
          $(this).html( $(this).text().replace(regex, "<span class='colorTxt'>"+unifiedInput+"</span>") );
        })
        $(".searched_apt_info:contains('" + unifiedInput + "')").each(function(){
          var regex2 = new RegExp(unifiedInput, 'gi')
          $(this).html( $(this).text().replace(regex2, "<span class='colorTxt'>"+unifiedInput+"</span>") );
        })
      }
      else{
        for(var i = 0 ; i < searchingData.data.length ; i++){
          var aptName = searchingData.data[i]["아파트명"]
          var searchName = searchingData.data[i]["아파트명"] + " " + searchingData.data[i]["법정동주소"]

          if(searchName.indexOf(unifiedInput_arr[0]) >= 0 && searchName.indexOf(unifiedInput_arr[1]) >= 0){
            
            var aptName = searchingData.data[i]["아파트명"]
            var aptAddress = searchingData.data[i]["법정동주소"]
            var code = searchingData.data[i]["검색코드"]
            var sido = searchingData.data[i]["sido"]
            var gungu = searchingData.data[i]["gungu"]            

            var addon_html = "<div class='searchedListBox' onClick='searchingUpdate(\"" + code + "\",\"" + sido + "\",\"" + gungu + "\",\"" + aptName + "\",\"" + aptAddress + "\")'>";
            addon_html += "<div class='searched_apt_name'>" + aptName + "</div>"
            addon_html += "<div class='searched_apt_info'>" + aptAddress + "</div>";
            addon_html += "</div>"

            //$('#dataList').append(addon_html);
            $('#searchingBox').append(addon_html);
            $('#searchingBox').show()
          }
        }

        $(".searched_apt_name:contains('" + unifiedInput_arr[0] + "')" + "," + ".searched_apt_name:contains('" + unifiedInput_arr[1] + "')").each(function(){
          var regex3 = new RegExp(unifiedInput_arr[0], 'gi')
          var regex4 = new RegExp(unifiedInput_arr[1], 'gi')          
          $(this).html( $(this).text().replace(regex3, "<span class='colorTxt'>"+unifiedInput_arr[0]+"</span>").replace(regex4, "<span class='colorTxt'>"+unifiedInput_arr[1]+"</span>"))          
        })

        $(".searched_apt_info:contains('" + unifiedInput_arr[0] + "')" + "," + ".searched_apt_info:contains('" + unifiedInput_arr[1] + "')").each(function(){
          var regex5 = new RegExp(unifiedInput_arr[0], 'gi')
          var regex6 = new RegExp(unifiedInput_arr[1], 'gi')
          $(this).html( $(this).text().replace(regex5, "<span class='colorTxt2'>"+unifiedInput_arr[0]+"</span>").replace(regex6, "<span class='colorTxt2'>"+unifiedInput_arr[1]+"</span>"))
        })
      }
    $('#searchingBox').append("<div style='height: 3em'></div>");
    if (window.RRAnalytics && $('#searchingBox .searchedListBox').length === 0) {
      clearTimeout(window.__rrZeroSearchTimer);
      var _zeroQuery = unifiedInput;
      window.__rrZeroSearchTimer = setTimeout(function () {
        if ($('#searchingBox .searchedListBox').length === 0) {
          window.RRAnalytics.trackZeroSearch(_zeroQuery);
        }
      }, 1200);
    } else {
      clearTimeout(window.__rrZeroSearchTimer);
    }

  }
  else{      
    var addon_html = "<div style='font-size: 0.9em; font-weight: 600; text-align:center; padding-top: 30px'>빠른 검색 속도를 위해 <br> 두 글자 이상부터 검색할 수 있도록 해 두었어요!<br></div>"
    addon_html += "<div id='recent_search_box'>최근검색</div>"

    if(recent_search.length > 0){    
      for(var i = 0 ; i < recent_search.length ; i++){
        addon_html += "<div class='recentListBox'>";
        addon_html += "<div class='recentListBox_complex'  onClick='searchingUpdate(\"" + recent_search[i][0] + "\",\"" + recent_search[i][1] + "\",\"" + recent_search[i][2] + "\",\"" + recent_search[i][3] + "\",\"" + recent_search[i][4] + "\")'>"
          addon_html += "<div class='searched_apt_name'>" + recent_search[i][3] + "</div>"
          addon_html += "<div class='searched_apt_info'>" + recent_search[i][4] + "</div>"
          addon_html += "<div class='searched_apt_date'>" + formatRecentSearchDisplay(recent_search[i][5], recent_search[i][6], false) + "</div>"
        addon_html += "</div>"
        addon_html += "<div class='deleteRecent' onClick='removeRecent( + \"" + i + "\")'><i class='fa-solid fa-circle-xmark'></i></div>"
        addon_html += "</div>"
      }
    }
    $('#searchingBox').html("");
    $('#searchingBox').append(addon_html);  
  }
}

var searched_code = ""
var searched_region = ""

// 2026-12-25: KST 기준 날짜 파트 및 최근검색 시간 표시 포맷터 (24시간 이내 상대시간 병기, 이전은 날짜+시간)
function getKstDateParts(ts) {
  var d = new Date(Number(ts) + 9 * 3600000);
  return {
    yy: String(d.getUTCFullYear()).slice(-2),
    m: d.getUTCMonth() + 1,
    d: d.getUTCDate(),
    hh: String(d.getUTCHours()).padStart(2, "0"),
    mm: String(d.getUTCMinutes()).padStart(2, "0")
  };
}

function parseRecentSearchTs(dateStr, rawTs) {
  var numTs = Number(rawTs);
  if (isFinite(numTs) && numTs > 0) return numTs;
  var match = String(dateStr || "").match(/(\d{2})년\s*(\d+)월\s*(\d+)일,\s*(\d+)시\s*(\d+)분/);
  if (match) {
    return Date.UTC(2000 + Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]) - 9, Number(match[5]));
  }
  return 0;
}

function formatRecentSearchDisplay(dateStr, rawTs, isEnglish) {
  var ts = parseRecentSearchTs(dateStr, rawTs);
  if (!ts) {
    if (!dateStr) return "";
    return isEnglish ? (String(dateStr) + " (Searched)") : (String(dateStr) + "에 검색");
  }
  var p = getKstDateParts(ts);
  var diffSec = Math.floor((Date.now() - ts) / 1000);
  if (diffSec >= 0 && diffSec < 86400) {
    var rel = "";
    if (diffSec < 60) {
      rel = isEnglish ? "Just now" : "방금 전";
    } else if (diffSec < 3600) {
      var mins = Math.floor(diffSec / 60);
      rel = isEnglish ? (mins + "m ago") : (mins + "분 전");
    } else {
      var hrs = Math.floor(diffSec / 3600);
      rel = isEnglish ? (hrs + "h ago") : (hrs + "시간 전");
    }
    return rel + " (" + p.hh + ":" + p.mm + ")";
  }
  if (isEnglish) {
    return p.yy + "/" + p.m + "/" + p.d + " " + p.hh + ":" + p.mm + " (Searched)";
  }
  return p.yy + "년 " + p.m + "월 " + p.d + "일, " + p.hh + "시 " + p.mm + "분에 검색";
}

function save_recent_to_LocalStorage(recent_search) {
  var recent_search_json = JSON.stringify(recent_search);
  localStorage.setItem("recentSearch", recent_search_json);
}

//var title_loading_html = "<div class='popupTitle'><h1 style='font-size: 1em; font-weight: 600'>데이터를 불러오고 있어요!</h></div>";
// 수정일: 2026-10-05 — 검색·최근 목록을 동일한 데이터 로딩 흐름으로 처리합니다.
// 수정일: 2026-12-25 — 최초 검색 저장 누락, 중복 단지 과거 시간 잔존, 0패딩 누락 수정 및 KST 에포크 타임스탬프 저장
function searchingUpdate(code, sido, gungu, aptName, aptAddress){
  $('#searchingBox').hide()
  //$("#baseModal").modal("hide")
  closeModal("baseModal")

  var nowTs = Date.now();
  var kst = getKstDateParts(nowTs);
  var searchingDateStr = kst.yy + "년 " + kst.m + "월 " + kst.d + "일, " + kst.hh + "시 " + kst.mm + "분";

  if (!Array.isArray(recent_search)) {
    recent_search = [];
  }
  // 동일 단지 코드의 기존 기록을 전체 배열에서 제거해 중복 및 과거 시간 잔존 방지
  recent_search = recent_search.filter(function (row) {
    return Array.isArray(row) && String(row[0]) !== String(code);
  });
  recent_search.unshift([code, sido, gungu, aptName, aptAddress, searchingDateStr, nowTs]);
  if (recent_search.length > 10) {
    recent_search = recent_search.slice(0, 10);
  }
  save_recent_to_LocalStorage(recent_search);

  if (defaultMap && defaultMapReady) {
    removeMarkers()
    defaultMap.setZoom(17)
  }
  
  //$('body').append("<div id='pageLoadingBack'><div class='spinner-grow text-pageLoading' role='status'></div><div id='loadingInfo' style='font-size: 0.85em; color: white'><br>검색 정보를 불러오고 있어요~!</div></div>")
  searched_code = code  
  searched_region = gungu
  selectedRegion = sido
  selectedSubRegion = gungu
  $("#sido").val(sido).prop("selected", true);  
  sortSelection = "sortDefault"  
  optionChange(selectedSubRegion)
  closeUnifiedSearch()  

  updateRegion()
}

// 수정일: 2026-10-05 — 지역 검색 결과도 코드 기준 조회·상세 표시 흐름을 공유합니다.
function internalSearchingUpdate(index, code, sido, gungu, aptName, aptAddress){
  searchingUpdate(code, sido, gungu, aptName, aptAddress)
}
