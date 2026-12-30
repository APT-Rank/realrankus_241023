var regions = [
  ['전국 시도', 'Korea_upper'], ['전국 시군구', 'Korea_lower'], ['서울시', 'Seoul'], ['경기도', 'Gyeonggi'], ['부산시', 'Busan'], ['대구시', 'Daegu'], ['인천시', 'Incheon'], ['대전시', 'Daejeon'], 
  ['울산시', 'Ulsan'], ['세종시', 'Sejong'], ['강원도', 'Gangwondo'], ['충청북도', 'Chungcheongbukdo'], ['충청남도', 'Chungcheongnamdo'],
  ['전북도', 'Jeollabukdo'], ['전남광주시', 'Jeonamgwangju'], ['경상북도', 'Gyeongsangbukdo'], ['경상남도', 'Gyeongsangnamdo'], ['제주도', 'Jejudo']
]

var searchingDB = []
var is_drilldown_from_korea = false;

function getUniqueList(jsonArrray, finding){  
  const unique = jsonArrray.map(function (val, index) {
    return val[finding];
  }).filter(function (val, index, arr) {
    return arr.indexOf(val) === index;
  });

  return unique
}

var sortJSON = function(data, key, type) {
  if (type == undefined) {
    type = "asc";
  }
  return data.sort(function(a, b) {
    var x = a[key];
    var y = b[key];
    if (type == "desc") {
      return x > y ? -1 : x < y ? 1 : 0;
    } else if (type == "asc") {
      return x < y ? -1 : x > y ? 1 : 0;
    }
  });
};

function reloadTable(){
  $("#table_area").load(location.href + ' #table_area')
}

function changeModalLabel(){
  msg = "<br>데이터 분석 중이예요.."
  $("#modalMsg").html(msg)
}

var menuSelection = "menu_select_price"

function change_menu(menu){
  menu_name = menu.id
  menuSelection = menu_name
  searchingDB = []
  
  // 2026-10-23: [방안 2 적용] 화면 전체를 가리는 모달 팝업 및 고정 오버레이 제거, 테이블 영역 인라인 페이드 전환 적용
  if(isMobile){
    $('#table_area_m').scrollTop(0);
    $('#table_area_m').scrollLeft(0);
    $('#data_table').css({'opacity': 0.4});
  }
  else{
    $('#table_area').scrollTop(0);
    $('#table_area').scrollLeft(0);
    $('#data_table').css({'opacity': 0.4});
  }

  var hasDefaultMap = (typeof defaultMap !== "undefined" && defaultMap && typeof defaultMap.getZoom === "function");
  current_zoom = hasDefaultMap ? defaultMap.getZoom() : (isMobile ? 13 : 14)

  // 2026-10-23: 평단가 여부에 따라 우측 상단 마커 인덱스(#marker_index) 범례 동기화
  if(menu_name == "menu_select_price"){
    $("#marker_index_CL01, #marker_index_CL02, #marker_index_CL03").parent().show();
    $("#marker_index_CL04").text("1급 : 1~5%");
  } else {
    $("#marker_index_CL01, #marker_index_CL02, #marker_index_CL03").parent().hide();
    $("#marker_index_CL04").text("1급 : 0~5%");
  }

  function runMenuAction() {
    // 2026-10-23: [지도 마커 fade-out/fade-in 처리] 지도 상태에서는 기존 마커 fade-out 후 새 마커 fade-in 렌더링
    var applyMap = function() {
      if (typeof defaultMap === "undefined" || !defaultMap) return;
      if(menu_name == "menu_select_price"){        
        drawDataMap_price(region_class, current_zoom);
      }
      if(menu_name == "menu_select_balanced"){
        drawDataMap(region_class, current_zoom);
      }
      if(menu_name == "menu_select_edu"){
        drawDataMap(region_class, current_zoom);
      }
      if(menu_name == "menu_select_living"){
        drawDataMap(region_class, current_zoom);
      }
      if(menu_name == "menu_select_infra"){
        drawDataMap(region_class, current_zoom);
      }
      if(menu_name == "menu_select_trans"){
        drawDataMap(region_class, current_zoom);
      }
    };

    if (typeof fadeAndRemoveMarkers === 'function') {
      fadeAndRemoveMarkers(applyMap);
    } else {
      removeMarkers();
      applyMap();
    }

    if(menu_name == "menu_select_price"){        
      setTimeout(() => drawTable(price_index, sido_list, gungu_list), 180);
    }
    if(menu_name == "menu_select_balanced"){
      setTimeout(() => drawTable(balanced_index, sido_list, gungu_list), 180);
    }
    if(menu_name == "menu_select_edu"){
      setTimeout(() => drawTable(edu_index, sido_list, gungu_list), 180);
    }
    if(menu_name == "menu_select_living"){
      setTimeout(() => drawTable(living_index, sido_list, gungu_list), 180);
    }
    if(menu_name == "menu_select_infra"){
      setTimeout(() => drawTable(infra_index, sido_list, gungu_list), 180);
    }
    if(menu_name == "menu_select_trans"){
      setTimeout(() => drawTable(trans_index, sido_list, gungu_list), 180);
    }
  }

  // 2026-10-23: [지연 로딩 방어 및 인라인 스피너] 백그라운드 수신 중 탭 전환 시 인라인 안내 표시 후 완료 시 안전하게 렌더링
  if (menu_name !== "menu_select_price" && typeof loadAuxiliaryDataInBackground === 'function' && (typeof auxDataLoaded === 'undefined' || !auxDataLoaded)) {
    $('#data_table').html("<div style='display:flex; flex-direction:column; justify-content:center; align-items:center; min-height:260px; gap:12px; color:#475569;'><div class='spinner-border' role='status' style='width:2rem; height:2rem; color:#334155;'></div><div style='font-size:0.88rem; font-weight:600; color:#475569;'>지표 데이터를 불러오는 중입니다...</div></div>").css('opacity', 1);
    Promise.resolve(loadAuxiliaryDataInBackground()).then(runMenuAction).catch(function (err) {
      console.warn("[region_class] auxiliary data load failed:", err && err.message);
      $('#data_table').html("<div style='display:flex; flex-direction:column; justify-content:center; align-items:center; min-height:220px; gap:10px; color:#64748b; font-size:0.88rem;'>지표 데이터를 불러오지 못했습니다. 잠시 후 탭을 다시 선택해 주세요.</div>").css('opacity', 1);
    });
  } else {
    runMenuAction();
  }
}

async function drawTable(indexData, sido_list, gungu_list){
  if(isMobile){
    $('#data_table').css({'text-align' : 'center', 'width':'100%'});    
    $('#table_area_m').css({'height':screen.availHeight-148});
  }

  tableHtml = ""

  tableHtml += "<thead>"
  tableHtml += "<tr>"
  tableHtml += "<th class='constantFixed line1'></th>"
  if(menuSelection == "menu_select_trans"){

  }
  for(var i = 0 ; i < sido_list.length ; i++){
    if(menuSelection == "menu_select_trans"){
      if(sido_list[i] == "서울시" || sido_list[i] == "경기도" || sido_list[i] == "인천시" || sido_list[i] == "부산시" || sido_list[i] == "대구시" || sido_list[i] == "대전시" || sido_list[i] == "광주시" ){
        if(isMobile){
          for (var j = 0 ; j < gungu_list[i].length; j++){
            tableHtml += "<th class='fixedCol line1' scope='col'>" + sido_list[i] + "</th>"
          }
        }
        else{
          tableHtml += "<th class='fixedCol line1' colspan='" + gungu_list[i].length + "'>" + sido_list[i] + "</th>"    
        }
      }
    }
    else{
      if(isMobile){
        for (var j = 0 ; j < gungu_list[i].length; j++){
          tableHtml += "<th class='fixedCol line1' scope='col'>" + sido_list[i] + "</th>"
        }
      }
      else{
        tableHtml += "<th class='fixedCol line1' colspan='" + gungu_list[i].length + "'>" + sido_list[i] + "</th>"    
      }
    }
  }
  tableHtml += "</tr>"  

  tableHtml += "<tr>"
  tableHtml += "<th class='constantFixed line2'></th>"
  for(var i = 0 ; i < sido_list.length ; i++){
    if(menuSelection == "menu_select_trans"){
        if(sido_list[i] == "서울시" || sido_list[i] == "경기도" || sido_list[i] == "인천시" || sido_list[i] == "부산시" || sido_list[i] == "대구시" || sido_list[i] == "대전시" || sido_list[i] == "광주시" ){
          for (var j = 0 ; j < gungu_list[i].length; j++){
            var gunguName = gungu_list[i][j]          
            tableHtml += "<th class='fixedCol line2' scope='col'>" + gunguName + "</th>"
        }
      }
    }
    else{
      for (var j = 0 ; j < gungu_list[i].length; j++){
        var gunguName = gungu_list[i][j]
        if(isMobile){
          if(gungu_list[i][j] == "창원시 마산합포구"){
            gunguName = "창원 마산합포"
          }
          if(gungu_list[i][j] == "창원시 마산회원구"){
            gunguName = "창원 마산회원"
          }
          if(gungu_list[i][j] == "고양시 일산동구"){
            gunguName = "고양 일산동"
          }
          if(gungu_list[i][j] == "고양시 일산서구"){
            gunguName = "고양 일산서"
          }
        }
        tableHtml += "<th class='fixedCol line2' scope='col'>" + gunguName + "</th>"
      }
    }
  }  
  tableHtml += "</tr>"
  tableHtml += "</thead>"

  // 2026-10-23: 고정 로딩 스피너 부드럽게 해제
  $('#cityclass_loading').fadeOut(250, function() { $(this).remove(); });
  $("#data_table").html(tableHtml)

  $("#data_table").append("<tbody>")

  if(menuSelection == "menu_select_price"){  
    drawDataTable_price(indexData, sido_list, gungu_list, "CL01")
    drawDataTable_price(indexData, sido_list, gungu_list, "CL02")
    drawDataTable_price(indexData, sido_list, gungu_list, "CL03")
    drawDataTable_price(indexData, sido_list, gungu_list, "CL04")
    drawDataTable_price(indexData, sido_list, gungu_list, "CL05")
    drawDataTable_price(indexData, sido_list, gungu_list, "CL06")
    drawDataTable_price(indexData, sido_list, gungu_list, "CL07")
    drawDataTable_price(indexData, sido_list, gungu_list, "CL08")
    drawDataTable_price(indexData, sido_list, gungu_list, "CL09")
    drawDataTable_price(indexData, sido_list, gungu_list, "CL10")
    drawDataTable_price(indexData, sido_list, gungu_list, "CL11")
  }
  else{
    drawDataTable(indexData, sido_list, gungu_list, "CL01")
    drawDataTable(indexData, sido_list, gungu_list, "CL02")
    drawDataTable(indexData, sido_list, gungu_list, "CL03")
    drawDataTable(indexData, sido_list, gungu_list, "CL04")
    drawDataTable(indexData, sido_list, gungu_list, "CL05")
    drawDataTable(indexData, sido_list, gungu_list, "CL06")
    drawDataTable(indexData, sido_list, gungu_list, "CL07")
    drawDataTable(indexData, sido_list, gungu_list, "CL08")
    drawDataTable(indexData, sido_list, gungu_list, "CL09")
    drawDataTable(indexData, sido_list, gungu_list, "CL10")
    drawDataTable(indexData, sido_list, gungu_list, "CL11")    
  }

  $("#data_table").append("</tbody>")

  // 2026-10-23: [방안 2 적용] 불필요한 모달 hide 타이머 제거 및 테이블 배경/투명도(opacity: 1) 복원
  $('#data_table').css({'background':'white', 'opacity': 1}) 
  
}

function getMatchedList(data, name){  
  find_list = []

  let dataArr = Object.values(data);

  for(var i = 0 ; i < dataArr.length ; i++){
    if(dataArr[i] == null){
      continue
    }
    else if(dataArr[i][0] == name){
      find_list.push(data[i])      
    }
  }

  return find_list
}

function drawDataTable_price(indexData, sido_list, gungu_list, cl){
  var indexList = []
  var min = 0
  var max = 0
  var classLabel = ""
  // 2026-10-23: 좌측 고정 열에 급지명 및 (상위 min~max%) 병기
  if(cl == "CL01"){ min = 0; max = 0.1; classLabel = "특1급지"; indexList = indexData.data[0] }
  if(cl == "CL02"){ min = 0.1; max = 0.5; classLabel = "특2급지"; indexList = indexData.data[1] }
  if(cl == "CL03"){ min = 0.5; max = 1.0; classLabel = "특3급지"; indexList = indexData.data[2] }
  if(cl == "CL04"){ min = 1.0; max = 5.0; classLabel = "1급지"; indexList = indexData.data[3] }
  if(cl == "CL05"){ min = 5.0; max = 10.0; classLabel = "2급지"; indexList = indexData.data[4] }
  if(cl == "CL06"){ min = 10.0; max = 20.0; classLabel = "3급지"; indexList = indexData.data[5] }
  if(cl == "CL07"){ min = 20.0; max = 30.0; classLabel = "4급지"; indexList = indexData.data[6] }
  if(cl == "CL08"){ min = 30.0; max = 40.0; classLabel = "5급지"; indexList = indexData.data[7] }
  if(cl == "CL09"){ min = 40.0; max = 50.0; classLabel = "6급지"; indexList = indexData.data[8] }
  if(cl == "CL10"){ min = 50.0; max = 70.0; classLabel = "7급지"; indexList = indexData.data[9] }
  if(cl == "CL11"){ min = 70.0; max = 100.0; classLabel = "8급지"; indexList = indexData.data[10] }

  tableHtml = ""

  var dataArr = Object.values(indexList)
  var dataArr_length = 0

  for(var checker = 0 ; checker < dataArr.length ; checker++){
    if(dataArr[checker] == null || dataArr[checker] == undefined || dataArr[checker] == 0){
      dataArr_length = checker
      break
    }
    else{
      dataArr_length = dataArr.length
    }
  }


  for(var lines = 0 ; lines < dataArr_length ; lines++){
    tableHtml += "<tr>"
    if(lines == 0){
      tableHtml += "<td class='fixedCol leftFixed lastCol' scope='row' rowspan=" + dataArr_length + ">" + classLabel + "<br>(상위 " + min + "~" + max + "%)</td>"
    }    
    for(var i = 0 ; i < sido_list.length ; i++){ 
        for (var j = 0 ; j < gungu_list[i].length; j++){
          finding_name = sido_list[i] + " " + gungu_list[i][j]
          findings = getMatchedList(indexList[lines], finding_name)

          if(lines == dataArr_length-1){
            tableHtml += "<td class='dataCol lastCol'>"
          }
          else{
            tableHtml += "<td class='dataCol'>"
          }

          for (var k = 0 ; k < findings.length ; k++){            
            id_name = "dong_" + findings[k][2]
            price_per = region_class[findings[k][2]]["평단가"]
            price_per_floor = ( Number(price_per.toFixed(0)) ).toLocaleString() + "만원"
            // 2026-10-23: matched_dong에 해당 급지(CL01~CL11) 배경색 클래스 적용
            tableHtml += "<div class='matched_dong " + cl + "' id='" + id_name  + "' onClick='showRegionInfo(" + findings[k][2] + ")'><div>" + findings[k][1] + "</div><div class='price_per'>" + price_per_floor + "</div></div>"            
            searchingDB.push([findings[k][0] + " " + findings[k][1], findings[k][2]])
          }
          tableHtml += "</td>"
      }  
    }
    tableHtml += "</tr>"    
  }

  $("#data_table").append(tableHtml)
  searchingDB.sort()
  var table_height = $("#data_table").height() - 121
  
  if(isMobile){
    $("#data_table").css({'height':table_height})    
    $("#table_area_m").css({'height': (screen.availHeight-188)})
    $(".fixedCol").css({'width': "90px", "min-width":"90px", "max-width":"90px"})
    $(".constantFixed.line1").css({'width': "70px", "min-width":"70px", "max-width":"70px"})
    $(".constantFixed.line2").css({'width': "70px", "min-width":"70px", "max-width":"70px", 'top': "20px"})
    $(".fixedCol.leftFixed").css({'width': "70px", "min-width":"70px", "max-width":"70px"})
    $(".matched_dong").css({'font-size': "0.8em", "padding-top":"3px", "padding-bottom":"3px"})
    $("th.fixedCol.line2").css({'font-size': "0.8em", 'top': "20px"})
    $("th.fixedCol.line1").css({'font-size': "0.8em", 'top': "20px"})       
  }
}

// 2026-10-23: 메뉴별 백분위에 따른 급지 색상 클래스(CL01~CL11) 반환 헬퍼
function getDongClassCode(index, fallbackCl){
  if(!region_class || !region_class[index]) return fallbackCl || "CL01";
  var pct = 0;
  if(menuSelection == "menu_select_price") pct = region_class[index]["평단가_백분률"];
  else if(menuSelection == "menu_select_balanced") pct = region_class[index]["가치_백분률"];
  else if(menuSelection == "menu_select_edu") pct = region_class[index]["교육_백분률"];
  else if(menuSelection == "menu_select_living") pct = region_class[index]["주거_백분률"];
  else if(menuSelection == "menu_select_infra") pct = region_class[index]["인프라_백분률"];
  else if(menuSelection == "menu_select_trans") pct = region_class[index]["교통_백분률"];

  if(pct >= 0 && pct < 0.1) return "CL01";
  if(pct >= 0.1 && pct < 0.5) return "CL02";
  if(pct >= 0.5 && pct < 1.0) return "CL03";
  if(pct >= 1.0 && pct < 5.0) return "CL04";
  if(pct >= 5.0 && pct < 10.0) return "CL05";
  if(pct >= 10.0 && pct < 20.0) return "CL06";
  if(pct >= 20.0 && pct < 30.0) return "CL07";
  if(pct >= 30.0 && pct < 40.0) return "CL08";
  if(pct >= 40.0 && pct < 50.0) return "CL09";
  if(pct >= 50.0 && pct < 70.0) return "CL10";
  if(pct >= 70.0) return "CL11";
  return fallbackCl || "CL01";
}

function drawDataTable(indexData, sido_list, gungu_list, cl){  
  var indexList = []
  var min = 0
  var max = 0
  var classLabel = ""
  var colorClass = cl
  // 2026-10-23: 평단가가 아닌 경우 0~5% 1급지, 5~10% 2급지, ~20% 3급지, ~30% 4급지, ~40% 5급지, ~50% 6급지, ~70% 7급지, ~100% 8급지 적용
  if(cl == "CL01"){ min = 0; max = 5.0; classLabel = "1급지"; colorClass = "CL04"; indexList = indexData.data[0] }
  if(cl == "CL02"){ min = 5.0; max = 10.0; classLabel = "2급지"; colorClass = "CL05"; indexList = indexData.data[1] }
  if(cl == "CL03"){ min = 10.0; max = 15.0; classLabel = "3급지"; colorClass = "CL06"; indexList = indexData.data[2] }
  if(cl == "CL04"){ min = 15.0; max = 20.0; classLabel = "3급지"; colorClass = "CL06"; indexList = indexData.data[3] }
  if(cl == "CL05"){ min = 20.0; max = 30.0; classLabel = "4급지"; colorClass = "CL07"; indexList = indexData.data[4] }
  if(cl == "CL06"){ min = 30.0; max = 40.0; classLabel = "5급지"; colorClass = "CL08"; indexList = indexData.data[5] }
  if(cl == "CL07"){ min = 40.0; max = 50.0; classLabel = "6급지"; colorClass = "CL09"; indexList = indexData.data[6] }
  if(cl == "CL08"){ min = 50.0; max = 60.0; classLabel = "7급지"; colorClass = "CL10"; indexList = indexData.data[7] }
  if(cl == "CL09"){ min = 60.0; max = 70.0; classLabel = "7급지"; colorClass = "CL10"; indexList = indexData.data[8] }
  if(cl == "CL10"){ min = 70.0; max = 80.0; classLabel = "8급지"; colorClass = "CL11"; indexList = indexData.data[9] }
  if(cl == "CL11"){ min = 80.0; max = 100.0; classLabel = "8급지"; colorClass = "CL11"; indexList = indexData.data[10] }

  tableHtml = ""

  var dataArr = Object.values(indexList)
  var dataArr_length = 0

  for(var checker = 0 ; checker < dataArr.length ; checker++){
    if(!dataArr[checker] || dataArr[checker].length == undefined){
      dataArr_length = checker
      break
    }
    else{
      dataArr_length = dataArr.length
    }
  }

  for(var lines = 0 ; lines < dataArr_length ; lines++){
    tableHtml += "<tr>"
    if(lines == 0){
      tableHtml += "<td class='fixedCol leftFixed lastCol' scope='row' rowspan=" + dataArr_length + ">" + classLabel + "<br>(상위 " + min + "~" + max + "%)</td>"
    }    
    for(var i = 0 ; i < sido_list.length ; i++){
      if(menuSelection == "menu_select_trans"){
        if(sido_list[i] == "서울시" || sido_list[i] == "경기도" || sido_list[i] == "인천시" || sido_list[i] == "부산시" || sido_list[i] == "대구시" || sido_list[i] == "대전시" || sido_list[i] == "광주시" ){
          for (var j = 0 ; j < gungu_list[i].length; j++){
            finding_name = sido_list[i] + " " + gungu_list[i][j]
            findings = getMatchedList(indexList[lines], finding_name)

            if(lines == dataArr_length-1){
              tableHtml += "<td class='dataCol lastCol'>"
            }
            else{
              tableHtml += "<td class='dataCol'>"
            }

            for (var k = 0 ; k < findings.length ; k++){
              id_name = "dong_" + findings[k][2]
              tableHtml += "<div class='matched_dong " + colorClass + "' id='" + id_name  + "' onClick='showRegionInfo(" + findings[k][2] + ")'>" + findings[k][1] + "</div>"              
              searchingDB.push([findings[k][0] + " " + findings[k][1], findings[k][2]])
            }
            tableHtml += "</td>"
          }
        }
      }
      else{
        for (var j = 0 ; j < gungu_list[i].length; j++){
          finding_name = sido_list[i] + " " + gungu_list[i][j]
          findings = getMatchedList(indexList[lines], finding_name)

          if(lines == dataArr_length-1){
            tableHtml += "<td class='dataCol lastCol'>"
          }
          else{
            tableHtml += "<td class='dataCol'>"
          }

          for (var k = 0 ; k < findings.length ; k++){
            id_name = "dong_" + findings[k][2]
            tableHtml += "<div class='matched_dong " + colorClass + "' id='" + id_name  + "' onClick='showRegionInfo(" + findings[k][2] + ")'>" + findings[k][1] + "</div>"              
            searchingDB.push([findings[k][0] + " " + findings[k][1], findings[k][2]])
          }
          tableHtml += "</td>"
        }
      } 
    }
    tableHtml += "</tr>"    
  }  
  

  $("#data_table").append(tableHtml)
  searchingDB.sort()
  var table_height = $("#data_table").height() - 121
  
  if(isMobile){
    $("#data_table").css({'height':table_height})    
    $("#table_area_m").css({'height': (screen.availHeight-188)})
    $(".fixedCol").css({'width': "90px", "min-width":"90px", "max-width":"90px"})
    $(".constantFixed.line1").css({'width': "70px", "min-width":"70px", "max-width":"70px"})
    $(".constantFixed.line2").css({'width': "70px", "min-width":"70px", "max-width":"70px", 'top': "20px"})
    $(".fixedCol.leftFixed").css({'width': "70px", "min-width":"70px", "max-width":"70px"})
    $(".matched_dong").css({'font-size': "0.8em", "padding-top":"3px", "padding-bottom":"3px"})
    $("th.fixedCol.line2").css({'font-size': "0.8em", 'top': "20px"})
    $("th.fixedCol.line1").css({'font-size': "0.8em", 'top': "20px"})       
  }
}

var shareTitle = ""
var shareText = ""
var shareURL = "https://www.realrankus.com/cityclass"
var popMsg = ""

// 2026-10-23: [방안 2] 지역 상세 정보 데이터 생성 로직 분리 (infoModal 및 summaryBottomSheet 공용)
// 2026-10-23: 점수 필드가 "교육" 또는 "교육총점" 키로 존재하므로 undefined 방어 (toFixed 에러 방지)
function getScoreVal(row, name) {
  var v = row[name];
  if (v === undefined || v === null) v = row[name + "총점"];
  v = Number(v);
  return isNaN(v) ? 0 : v;
}

function getRegionInfoContent(index, themeOverride) {
  var activeMenu = themeOverride || menuSelection || "menu_select_price";
  var sido = region_class[index]["시도"];
  var gungu = region_class[index]["군구"];
  var dong = region_class[index]["읍면동"];
  var sidoLink = region_class[index]["sido_link"];
  var gunguLink = region_class[index]["gungu_link"];

  if (sidoLink && gunguLink) {
    selectedRegion = sidoLink;
    selectedSubRegion = gunguLink;
    if (typeof saveLocalStorage === 'function') {
      saveLocalStorage();
    }
  }

  var percentile = 0;
  var score = 0;
  var selection = "";

  if(activeMenu == "menu_select_price"){
    percentile = region_class[index]["평단가_백분률"];
  }
  if(activeMenu == "menu_select_balanced"){
    percentile = region_class[index]["가치_백분률"];
    score = getScoreVal(region_class[index], "가치");
    selection = "가치";
  }  
  if(activeMenu == "menu_select_edu"){
    percentile = region_class[index]["교육_백분률"];
    score = getScoreVal(region_class[index], "교육");
    selection = "교육";
  }
  if(activeMenu == "menu_select_living"){
    percentile = region_class[index]["주거_백분률"];
    score = getScoreVal(region_class[index], "주거");
    selection = "주거";
  }
  if(activeMenu == "menu_select_infra"){
    percentile = region_class[index]["인프라_백분률"];
    score = getScoreVal(region_class[index], "인프라");
    selection = "인프라";
  }
  if(activeMenu == "menu_select_trans"){
    percentile = region_class[index]["교통_백분률"];
    score = getScoreVal(region_class[index], "교통");
    selection = "교통";
  }

  var complex_num = region_class[index]["단지수"];
  var house_num = region_class[index]["세대수"];
  var pyeong_price = region_class[index]["평단가"];
  var total_amount = region_class[index]["총액"];
  cleared_total_amount = Math.round(total_amount) * 100000000;

  title = "<span style='font-weight: 600'>" + sido + " " + gungu + " " + dong + "</span>";
  popMsg = "'" + sido + " " + gungu + " " + dong+ "'" + " 복사되었습니다.";

  var className = "";
  var classColor = "#162235";
  if(activeMenu == "menu_select_price"){
    if(percentile >= 0 && percentile < 0.1){ className = "특1급지"; classColor = "#800000"; }
    else if(percentile >= 0.1 && percentile < 0.5){ className = "특2급지"; classColor = "#991111"; }
    else if(percentile >= 0.5 && percentile < 1.0){ className = "특3급지"; classColor = "#B22222"; }
    else if(percentile >= 1.0 && percentile < 5.0){ className = "1급지"; classColor = "#CC3333"; }
    else if(percentile >= 5.0 && percentile < 10.0){ className = "2급지"; classColor = "#1D2F4A"; }
    else if(percentile >= 10.0 && percentile < 20.0){ className = "3급지"; classColor = "#2B4976"; }
    else if(percentile >= 20.0 && percentile < 30.0){ className = "4급지"; classColor = "#2B4976"; }
    else if(percentile >= 30.0 && percentile < 40.0){ className = "5급지"; classColor = "#3A63A3"; }
    else if(percentile >= 40.0 && percentile < 50.0){ className = "6급지"; classColor = "#4170B9"; }
    else if(percentile >= 50.0 && percentile < 70.0){ className = "7급지"; classColor = "#555555"; }
    else if(percentile >= 70.0){ className = "8급지"; classColor = "#777777"; }
  }
  else{
    if(percentile >= 0 && percentile < 5.0){ className = "1급지"; classColor = "#CC3333"; }
    else if(percentile >= 5.0 && percentile < 10.0){ className = "2급지"; classColor = "#1D2F4A"; }
    else if(percentile >= 10.0 && percentile < 20.0){ className = "3급지"; classColor = "#2B4976"; }
    else if(percentile >= 20.0 && percentile < 30.0){ className = "4급지"; classColor = "#2B4976"; }
    else if(percentile >= 30.0 && percentile < 40.0){ className = "5급지"; classColor = "#3A63A3"; }
    else if(percentile >= 40.0 && percentile < 50.0){ className = "6급지"; classColor = "#4170B9"; }
    else if(percentile >= 50.0 && percentile < 70.0){ className = "7급지"; classColor = "#555555"; }
    else if(percentile >= 70.0){ className = "8급지"; classColor = "#777777"; }
  }

  var classHtml = "<span style='color: " + classColor + "; font-weight: 700;'>" + className + " (상위 " + setPercentage(percentile) + ")</span>";

  // 2026-12-23: 전국/시도/군구 순위 및 소속 시도 평균 평단가 대비 비율 계산 (메모리 region_class 활용)
  var pctKeyMap = {
    menu_select_price: "평단가_백분률",
    menu_select_balanced: "가치_백분률",
    menu_select_edu: "교육_백분률",
    menu_select_living: "주거_백분률",
    menu_select_infra: "인프라_백분률",
    menu_select_trans: "교통_백분률"
  };
  var themeLabelMap = {
    menu_select_price: "#평단가",
    menu_select_balanced: "#균형잡힌",
    menu_select_edu: "#교육우선",
    menu_select_living: "#주거우선",
    menu_select_infra: "#인프라우선",
    menu_select_trans: "#출퇴근 교통"
  };
  var activePctKey = pctKeyMap[activeMenu] || "평단가_백분률";
  var activeThemeLabel = themeLabelMap[activeMenu] || "#평단가";
  var curPctNum = Number(percentile);
  if (isNaN(curPctNum)) curPctNum = 0;

  var natRank = 1, natTotal = 0;
  var sidoRank = 1, sidoTotal = 0;
  var gunguRank = 1, gunguTotal = 0;
  var sidoPriceSum = 0, sidoPriceCnt = 0;

  if (Array.isArray(region_class) && region_class.length > 0) {
    for (var ri = 0; ri < region_class.length; ri++) {
      var rRow = region_class[ri];
      if (!rRow) continue;
      var rPct = Number(rRow[activePctKey]);
      if (!isNaN(rPct)) {
        natTotal++;
        if (rPct < curPctNum) natRank++;
        if (rRow["시도"] === sido) {
          sidoTotal++;
          if (rPct < curPctNum) sidoRank++;
          if (rRow["군구"] === gungu) {
            gunguTotal++;
            if (rPct < curPctNum) gunguRank++;
          }
        }
      }
      if (rRow["시도"] === sido) {
        var rP = Number(rRow["평단가"]);
        if (!isNaN(rP) && rP > 0) {
          sidoPriceSum += rP;
          sidoPriceCnt++;
        }
      }
    }
  }

  var pyeongRounded = Math.round(Number(pyeong_price) || 0);
  var sidoAvgPrice = sidoPriceCnt > 0 ? (sidoPriceSum / sidoPriceCnt) : 0;
  var priceDiffHtml = "<span class='cc-rd-kpi-sub'>전용 평당 평균</span>";
  if (sidoAvgPrice > 0 && pyeongRounded > 0) {
    var diffPct = ((Number(pyeong_price) - sidoAvgPrice) / sidoAvgPrice) * 100;
    var diffSign = diffPct > 0.05 ? "+" : "";
    var diffCls = diffPct > 0.5 ? "is-up" : (diffPct < -0.5 ? "is-down" : "is-flat");
    priceDiffHtml = "<span class='cc-rd-diff-chip " + diffCls + "'>" + sido + " 평균 대비 " + diffSign + diffPct.toFixed(1) + "%</span>";
  }

  var avgHousePerComplex = (complex_num > 0 && house_num > 0) ? Math.round(house_num / complex_num) : 0;
  var houseSubText = avgHousePerComplex > 0 ? ("단지 평균 " + avgHousePerComplex.toLocaleString() + "세대") : "동 전체 세대 합산";

  var valScore = getScoreVal(region_class[index], "가치");
  var valPct = Number(region_class[index]["가치_백분률"]);
  var getCityClassRank = function (s) {
    var v = Number(s) || 0;
    if (v >= 87.9769) return "S+";
    if (v >= 78.6962) return "S";
    if (v >= 68.6018) return "A+";
    if (v >= 62.3136) return "A";
    if (v >= 53.3691) return "A-";
    if (v >= 46.7447) return "B+";
    if (v >= 38.6711) return "B";
    if (v >= 31.9721) return "B-";
    if (v >= 25.5973) return "C+";
    if (v >= 17.8501) return "C";
    return "C-";
  };
  var valRank = getCityClassRank(valScore);
  var heroSubRight = "";
  if (activeMenu === "menu_select_price" || activeMenu === "menu_select_balanced") {
    heroSubRight = "<div class='cc-rd-hero-score'>종합 가치 <strong>Rank " + valRank + "</strong></div>";
  } else {
    heroSubRight = "<div class='cc-rd-hero-score'>" + selection + " 점수 <strong>" + score.toFixed(2) + "점</strong></div>";
  }

  var gaugePos = Math.max(2, Math.min(98, curPctNum));
  var rankChipsHtml = "";
  if (natTotal > 0) {
    rankChipsHtml += "<span class='cc-rd-rank-chip'>전국 <strong>" + natRank.toLocaleString() + "위</strong> / " + natTotal.toLocaleString() + "</span>";
  }
  if (sidoTotal > 1) {
    rankChipsHtml += "<span class='cc-rd-rank-chip'>" + sido + " <strong>" + sidoRank.toLocaleString() + "위</strong> / " + sidoTotal.toLocaleString() + "</span>";
  }
  if (gunguTotal > 1) {
    rankChipsHtml += "<span class='cc-rd-rank-chip'>" + gungu + " <strong>" + gunguRank.toLocaleString() + "위</strong> / " + gunguTotal.toLocaleString() + "</span>";
  }

  // 4대 입지 역량 프로파일 (주거 / 교통 / 인프라 / 교육) - CityClass 급지 색상 체계 그대로 적용
  var getCityClassPctColor = function (pctVal) {
    if (isNaN(pctVal)) return "#777777";
    if (pctVal >= 0 && pctVal < 5.0) return "#CC3333";
    if (pctVal >= 5.0 && pctVal < 10.0) return "#1D2F4A";
    if (pctVal >= 10.0 && pctVal < 20.0) return "#2B4976";
    if (pctVal >= 20.0 && pctVal < 30.0) return "#2B4976";
    if (pctVal >= 30.0 && pctVal < 40.0) return "#3A63A3";
    if (pctVal >= 40.0 && pctVal < 50.0) return "#4170B9";
    if (pctVal >= 50.0 && pctVal < 70.0) return "#555555";
    return "#777777";
  };
  var profileItems = [
    { key: "주거", menu: "menu_select_living", pctKey: "주거_백분률" },
    { key: "교통", menu: "menu_select_trans",  pctKey: "교통_백분률" },
    { key: "인프라", menu: "menu_select_infra", pctKey: "인프라_백분률" },
    { key: "교육", menu: "menu_select_edu",    pctKey: "교육_백분률" }
  ];
  var profileBarsHtml = "";
  for (var pi = 0; pi < profileItems.length; pi++) {
    var pItem = profileItems[pi];
    var pScore = getScoreVal(region_class[index], pItem.key);
    var pPct = Number(region_class[index][pItem.pctKey]);
    var pBarW = Math.max(2, Math.min(100, pScore));
    var isActiveBar = (activeMenu === pItem.menu);
    var barColor = getCityClassPctColor(pPct);
    var pPctLabel = !isNaN(pPct) ? ("상위 " + Number(pPct).toFixed(1) + "%") : "";
    profileBarsHtml +=
      "<div class='cc-rd-bar-row" + (isActiveBar ? " is-active" : "") + "'>" +
        "<div class='cc-rd-bar-label'>" + pItem.key + "</div>" +
        "<div class='cc-rd-bar-track'>" +
          "<div class='cc-rd-bar-fill' style='width:" + pBarW.toFixed(1) + "%; background-color:" + barColor + ";'></div>" +
          "<span class='cc-rd-bar-div' style='left:20%;'></span>" +
          "<span class='cc-rd-bar-div' style='left:40%;'></span>" +
          "<span class='cc-rd-bar-div' style='left:60%;'></span>" +
          "<span class='cc-rd-bar-div' style='left:80%;'></span>" +
        "</div>" +
        "<div class='cc-rd-bar-val'>" + pScore.toFixed(1) + "점</div>" +
        "<div class='cc-rd-bar-pct'>" + pPctLabel + "</div>" +
      "</div>";
  }

  bodyHtml = "";
  bodyHtml += "<div class='cc-rd-wrap" + (isMobile ? " is-mobile" : "") + "'>";

  // 1) 상단 급지 히어로 카드 + 전국 백분위 위치 표시 바
  bodyHtml +=   "<div class='cc-rd-hero'>";
  bodyHtml +=     "<div class='cc-rd-hero-top'>";
  bodyHtml +=       "<span class='cc-rd-grade-badge' style='background-color:" + classColor + ";'>" + className + "</span>";
  bodyHtml +=       "<span class='cc-rd-theme-tag'>" + activeThemeLabel + "</span>";
  bodyHtml +=     "</div>";
  bodyHtml +=     "<div class='cc-rd-hero-main'>";
  bodyHtml +=       "<div class='cc-rd-hero-pct'>상위 <strong style='color:" + classColor + ";'>" + setPercentage(percentile) + "</strong></div>";
  bodyHtml +=       heroSubRight;
  bodyHtml +=     "</div>";
  if (rankChipsHtml) {
    bodyHtml +=   "<div class='cc-rd-rank-row'>" + rankChipsHtml + "</div>";
  }
  bodyHtml +=     "<div class='cc-rd-gauge-wrap'>";
  bodyHtml +=       "<div class='cc-rd-gauge-pointer-row'>";
  bodyHtml +=         "<span class='cc-rd-gauge-arrow' style='left:" + gaugePos.toFixed(1) + "%; border-top-color:" + classColor + ";'></span>";
  bodyHtml +=       "</div>";
  bodyHtml +=       "<div class='cc-rd-gauge-track'>";
  bodyHtml +=         "<span class='cc-rd-gauge-tick' style='left:" + gaugePos.toFixed(1) + "%; background-color:" + classColor + ";'></span>";
  bodyHtml +=       "</div>";
  bodyHtml +=       "<div class='cc-rd-gauge-labels'><span>상위 0%</span><span>상위 50%</span><span>하위 100%</span></div>";
  bodyHtml +=     "</div>";
  bodyHtml +=   "</div>";

  // 2) 핵심 시장 지표 2x2 KPI 카드
  bodyHtml +=   "<div class='cc-rd-kpi-grid'>";
  bodyHtml +=     "<div class='cc-rd-kpi-card'>";
  bodyHtml +=       "<div class='cc-rd-kpi-title'>평균 평단가</div>";
  bodyHtml +=       "<div class='cc-rd-kpi-value'>" + pyeongRounded.toLocaleString() + "<span class='cc-rd-kpi-unit'>만원</span></div>";
  bodyHtml +=       priceDiffHtml;
  bodyHtml +=     "</div>";
  bodyHtml +=     "<div class='cc-rd-kpi-card'>";
  bodyHtml +=       "<div class='cc-rd-kpi-title'>시가총액</div>";
  bodyHtml +=       "<div class='cc-rd-kpi-value'>약 " + setPrice(cleared_total_amount) + "</div>";
  bodyHtml +=       "<span class='cc-rd-kpi-sub'>동 전체 아파트 합산</span>";
  bodyHtml +=     "</div>";
  bodyHtml +=     "<div class='cc-rd-kpi-card'>";
  bodyHtml +=       "<div class='cc-rd-kpi-title'>단지 수</div>";
  bodyHtml +=       "<div class='cc-rd-kpi-value'>" + complex_num.toLocaleString() + "<span class='cc-rd-kpi-unit'>개</span></div>";
  bodyHtml +=       "<span class='cc-rd-kpi-sub'>분석 대상 단지</span>";
  bodyHtml +=     "</div>";
  bodyHtml +=     "<div class='cc-rd-kpi-card'>";
  bodyHtml +=       "<div class='cc-rd-kpi-title'>총 세대수</div>";
  bodyHtml +=       "<div class='cc-rd-kpi-value'>" + house_num.toLocaleString() + "<span class='cc-rd-kpi-unit'>세대</span></div>";
  bodyHtml +=       "<span class='cc-rd-kpi-sub'>" + houseSubText + "</span>";
  bodyHtml +=     "</div>";
  bodyHtml +=   "</div>";

  // 3) 4대 입지 역량 프로파일 가로 바 차트
  bodyHtml +=   "<div class='cc-rd-profile'>";
  bodyHtml +=     "<div class='cc-rd-profile-head'>";
  bodyHtml +=       "<span class='cc-rd-profile-title'>입지 역량 프로파일</span>";
  bodyHtml +=       "<span class='cc-rd-profile-badge'>종합 가치 Rank " + valRank + " (" + (!isNaN(valPct) ? ("상위 " + setPercentage(valPct)) : "-") + ")</span>";
  bodyHtml +=     "</div>";
  bodyHtml +=     "<div class='cc-rd-profile-bars'>" + profileBarsHtml + "</div>";
  bodyHtml +=   "</div>";

  bodyHtml += "</div>";

  if(activeMenu == "menu_select_price"){
    shareTitle = "CityClass 평단가 급지 분석";    
  }
  else{
    shareTitle = "CityClass " + selection + " 급지 분석";
  }
  shareText = shareTitle;

  shareText += "\n" + "■ " + sido + " " + gungu + " " + dong + " ■\n\n";
  shareText += "▶급지 : " + className + " (상위 " + setPercentage(percentile) + ")\n";

  if(activeMenu != "menu_select_price"){  
    shareText += "▶리얼랭커스 " +  selection + " 점수 : " + score.toFixed(2) + "점\n";
  }
  shareText += "▶평균 평단가 : 평당 " + ( Number(pyeong_price.toFixed(0)) ).toLocaleString() + "만원\n";
  shareText += "▶단지 수: 총 " + complex_num.toLocaleString() + "개 단지\n";
  shareText += "▶총 세대수: 총 " + house_num.toLocaleString() + "세대\n";
  shareText += "▶시가 총액 : 약 " + setPrice(cleared_total_amount) + "\n\n";
  shareText += "https://www.realrankus.com/cityclass\npowered by 리얼랭커스";  
  
  // 2026-12-23: 전 플랫폼 공용 공유 모달(RRShareHub.openSheet) + 좌측 확장형 '썸네일 생성 중' 진행률 Pill 버튼
  var share2Html =
    "<button type='button' class='cc-share-btn cc-region-share-btn' title='공유하기' onClick='shareCityClassRegion(this, " + index + ", event)'>" +
      "<span class='btn_icon_wrap'><svg viewBox='0 0 24 24' width='16' height='16' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'><circle cx='18' cy='5' r='3'/><circle cx='6' cy='12' r='3'/><circle cx='18' cy='19' r='3'/><line x1='8.59' y1='13.51' x2='15.42' y2='17.49'/><line x1='15.41' y1='6.51' x2='8.59' y2='10.49'/></svg></span>" +
      "<span class='btn_progress_wrap'>" +
        "<span class='spinner-border spinner-border-sm text-white' role='status'></span>" +
        "<span class='cc-share-status'>썸네일 생성 중 <span class='cc-share-pct'>0%</span></span>" +
      "</span>" +
    "</button>";
  var share3Html = "<div class='tShare' title='모달 이미지 저장' onClick='downloadRegionModalImage(this, " + index + ", event)'><i class='fa-solid fa-camera'></i></div>";
  var shareContainerCl = isMobile ? "regionShare_m" : "regionShare";

  var RealRankusLink = (typeof getMainAptrankURL === 'function') 
    ? getMainAptrankURL(sidoLink, gunguLink) 
    : ("https://www.realrankus.com/index.html?reg=" + encodeURIComponent(sidoLink) + "&sub=" + encodeURIComponent(gunguLink));

  var resolvedBiz = (typeof resolveMainRegion === 'function') 
    ? resolveMainRegion(sidoLink, gunguLink) 
    : { reg: sidoLink, sub: gunguLink };
  var bizBasePath = isMobile ? "https://www.realrankus.com/biz/index_m.html" : "https://www.realrankus.com/biz/index.html";
  var RealRankusBizLink = bizBasePath + "?reg=" + encodeURIComponent(resolvedBiz.reg) + "&sub=" + encodeURIComponent(resolvedBiz.sub);

  var shortGungu = String(gungu || "").trim().split(/\s+/).pop() || gungu;

  footerHtml = "";
  footerHtml += "<div class='footer_wrapper" + (isMobile ? " is-mobile" : "") + "'>";
  // 2026-10-23: onClick 속성 내 단일 따옴표 이스케이프 버그 수정 (바깥 큰따옴표, 내부 함수인자 작은따옴표로 분리)
  // 2026-12-23: 좌우 1줄 2버튼 레이아웃 + 긴 시·구 지역명(예: 창원시 마산합포구 -> 마산합포구) 축약 표시
  footerHtml += '<div class="goRankus" title="' + gungu + ' 아파트 분석 보기" onClick="goToAptrankFromCityclass(\'' + RealRankusLink + '\', \'' + sidoLink + '\', \'' + gunguLink + '\')">' + shortGungu + ' 아파트 분석</div>';
  footerHtml += '<div class="goRankusBiz" title="' + gungu + ' 시장 분석 보기" onClick="goToBizFromCityclass(\'' + RealRankusBizLink + '\', \'' + sidoLink + '\', \'' + gunguLink + '\')">' + shortGungu + ' 시장 분석</div>';
  footerHtml += "</div>";
  // 2026-12-23: 공유하기/스냅샷 버튼을 하단 분석 버튼 아래로 이동
  footerHtml += "<div class='" + shareContainerCl + "' data-html2canvas-ignore='true'>";
  footerHtml += "<div></div><div id='share1' style='display:none;'></div><div id='share2'>" + share2Html + "</div><div id='share3'>" + share3Html + "</div>";
  footerHtml += "</div>";

  return {
    title: title,
    bodyHtml: bodyHtml,
    footerHtml: footerHtml,
    share1Html: "",
    share2Html: share2Html,
    share3Html: share3Html
  };
}

function showRegionInfo(index, themeOverride){
  var data = getRegionInfoContent(index, themeOverride);
  if (!data) return;

  $("#regionTitle").html(data.title);
  $("#regionDetail").html(data.bodyHtml);
  $("#Infofooter").html(data.footerHtml);
  $('#share2').html(data.share2Html);
  $('#share3').html(data.share3Html);

  if(isMobile){
    $("#infoModal_m").modal('show');
  }
  else{
    $("#infoModal").modal('show');
  }  
}

// 2026-10-23: [방안 2] summaryModal 내부 인라인 바텀시트 / 슬라이드업 상세 카드 열기
function openSummaryBottomSheet(index, themeOverride) {
  var data = getRegionInfoContent(index, themeOverride);
  if (!data) return;

  $("#summarySheetTitle").html(data.title);
  $("#summarySheetDetail").html(data.bodyHtml);
  $("#summarySheetFooter").html(data.footerHtml);

  // 2026-10-23: bodyHtml 내부에 share1, share2, share3가 일원화되어 자동 포함됨

  var $sheet = $("#summaryBottomSheet");
  $sheet.css("display", "flex");
  requestAnimationFrame(function() {
    $sheet.addClass("show");
  });

  pushModalHistoryState("summaryBottomSheet");
}

// 2026-10-23: [방안 2] summaryModal 내부 인라인 바텀시트 닫기
function closeSummaryBottomSheet(fromPopState) {
  var $sheet = $("#summaryBottomSheet");
  if (!$sheet.hasClass("show") && $sheet.css("display") === "none") return;
  $sheet.removeClass("show");
  setTimeout(function() {
    if (!$sheet.hasClass("show")) {
      $sheet.hide();
    }
  }, 280);

  if (!fromPopState) {
    var idx = modalHistoryStack.lastIndexOf("summaryBottomSheet");
    if (idx !== -1) {
      modalHistoryStack.splice(idx, 1);
      suppressHistoryBackCount += 1;
      window.history.back();
    }
  }
}

// 2026-10-22: #infoModal / #infoModal_m 고해상도 이미지 캡쳐 및 다운로드 함수
// 2026-12-23: 지역 상세 모달 공용 캡처 헬퍼 (모바일/웹 동일 460px 규격, 좌우 상단 라운딩 제거, 스냅샷 및 OG 생성 공용)
async function captureRegionModalCanvas(index, opts) {
  opts = opts || {};
  if (typeof html2canvas === 'undefined') return null;

  var modalContentEl = document.querySelector('#summaryBottomSheet.show .summary-sheet-panel') ||
                       document.querySelector(isMobile ? '#infoModal_m .modal-content' : '#infoModal .modal-content');
  if (!modalContentEl) return null;

  var now = new Date();
  var pad = function(n) { return String(n).padStart(2, '0'); };
  var timeStampText = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + ' ' +
                      pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
  var withWatermark = opts.withWatermark !== false;
  var captureScale = opts.scale || 3;

  return await html2canvas(modalContentEl, {
    scale: captureScale,
    useCORS: true,
    allowTaint: false,
    backgroundColor: '#f8fafc',
    logging: false,
    ignoreElements: function(el) {
      if (!el) return false;
      if (el.id === 'summaryModal' && el.contains(modalContentEl)) {
        return false;
      }
      if (el.classList && el.classList.contains('summary-sheet-backdrop')) {
        return true;
      }
      if (el.id === 'map_area' || el.id === 'table_area' || el.id === 'table_area_m' ||
          el.id === 'costModal' || el.id === 'summaryModal' || el.id === 'exampleModal' || el.id === 'noticeModal' ||
          el.id === 'info_area' || el.id === 'title_bar') {
        return true;
      }
      if (el.classList && (el.classList.contains('modal-backdrop') || el.classList.contains('btn-close') || el.classList.contains('summary-sheet-close'))) {
        return true;
      }
      return false;
    },
    onclone: function(clonedDoc, clonedEl) {
      // 모바일/웹 동일 규격(460px) + 좌우 상단 라운딩 박스 완전 제거
      clonedEl.style.setProperty('width', '460px', 'important');
      clonedEl.style.setProperty('max-width', '460px', 'important');
      clonedEl.style.setProperty('min-width', '460px', 'important');
      clonedEl.style.setProperty('border-radius', '0px', 'important');
      clonedEl.style.setProperty('border', 'none', 'important');
      clonedEl.style.setProperty('box-shadow', 'none', 'important');
      clonedEl.style.setProperty('overflow', 'hidden', 'important');
      clonedEl.style.setProperty('background-color', '#f8fafc', 'important');

      // 모바일 전용 축소 클래스 제거 -> 모바일도 PC 웹과 동일한 폰트/여백으로 렌더링
      var mobileWraps = clonedEl.querySelectorAll('.cc-rd-wrap.is-mobile');
      mobileWraps.forEach(function(node) { node.classList.remove('is-mobile'); });

      var modalBodies = clonedEl.querySelectorAll('.modal-body, .summary-sheet-body');
      modalBodies.forEach(function(node) {
        node.style.setProperty('padding', '14px 16px 14px', 'important');
        node.style.setProperty('overflow', 'visible', 'important');
        node.style.setProperty('max-height', 'none', 'important');
        node.style.setProperty('height', 'auto', 'important');
        node.style.setProperty('flex', 'none', 'important');
      });

      clonedEl.style.transform = 'none';
      clonedEl.style.maxHeight = 'none';
      clonedEl.style.height = 'auto';

      var sheetWrap = clonedDoc.getElementById('summaryBottomSheet');
      if (sheetWrap) {
        sheetWrap.style.opacity = '1';
        sheetWrap.style.display = 'flex';
      }

      var hideSelectors = ['.btn-close', '.summary-sheet-close', '.regionShare', '.regionShare_m', '#Infofooter', '#summarySheetFooter'];
      hideSelectors.forEach(function(sel) {
        var els = clonedEl.querySelectorAll(sel);
        els.forEach(function(node) { node.style.display = 'none'; });
      });

      if (withWatermark) {
        var watermark = clonedDoc.createElement('div');
        watermark.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; padding:7px 14px; background:#f1f5f9; border-top:1px solid #e2e8f0; font-size:9.5px; color:#64748b; font-weight:500; white-space:nowrap;';
        watermark.innerHTML = '<span>Captured at ' + timeStampText + '</span><span>리얼랭커스 CityClass | realrankus.com/cityclass</span>';
        clonedEl.appendChild(watermark);
      }
    }
  });
}

async function downloadRegionModalImage(btnEl, index, event) {
  if (event) {
    event.stopPropagation();
    event.preventDefault();
  }

  if (typeof html2canvas === 'undefined') {
    alert('이미지 저장 라이브러리를 불러오는 중입니다. 잠시 후 다시 시도해주세요.');
    return;
  }

  var originalBtnHtml = btnEl.innerHTML;
  btnEl.innerHTML = '<div class="spinner-border spinner-border-sm text-white" role="status"></div>';
  btnEl.style.pointerEvents = 'none';

  try {
    var now = new Date();
    var pad = function(n) { return String(n).padStart(2, '0'); };
    var fileTimeStamp = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '_' +
                        pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());

    var item = (region_class && region_class[index]) ? region_class[index] : {};
    var safeName = function(str) { return (str || '').replace(/[\\/:*?"<>|\s]+/g, '_'); };
    var sidoName = safeName(item["시도"]);
    var gunguName = safeName(item["군구"]);
    var dongName = safeName(item["읍면동"]);
    var fileName = '리얼랭커스_CityClass_' + sidoName + '_' + gunguName + '_' + dongName + '_' + fileTimeStamp + '.png';

    var canvas = await captureRegionModalCanvas(index, { withWatermark: true, scale: 3 });
    if (!canvas) return;

    var dataUrl = canvas.toDataURL('image/png');

    if (window.Android && typeof window.Android.downloadImage === 'function') {
      var base64Data = dataUrl.replace(/^data:image\/png;base64,/, '');
      window.Android.downloadImage(base64Data, fileName);
    } else {
      var link = document.createElement('a');
      link.download = fileName;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  } catch (err) {
    console.error('Modal capture failed:', err);
    alert('이미지 저장 중 오류가 발생했습니다.');
  } finally {
    btnEl.innerHTML = originalBtnHtml;
    btnEl.style.pointerEvents = '';
  }
}

function goToAptrankFromCityclass(url, reg, sub) {
  if (reg && sub) {
    selectedRegion = reg;
    selectedSubRegion = sub;
    if (typeof saveLocalStorage === 'function') {
      saveLocalStorage();
    }
  }
  // 2026-10-23: PC는 새창(openOuterLink), 모바일은 기존 동작 유지
  if (!isMobile && typeof openOuterLink === 'function') {
    openOuterLink(url);
  } else if (typeof openExternalLinkWithLoading === 'function') {
    openExternalLinkWithLoading(url, 'aptrank');
  } else {
    location.href = url;
  }
}

function goToBizFromCityclass(url, reg, sub) {
  if (reg && sub) {
    selectedRegion = reg;
    selectedSubRegion = sub;
    if (typeof saveLocalStorage === 'function') {
      saveLocalStorage();
    }
  }
  // 2026-10-23: PC는 새창(openOuterLink), 모바일은 기존 동작 유지
  if (!isMobile && typeof openOuterLink === 'function') {
    openOuterLink(url);
  } else if (typeof openExternalLinkWithLoading === 'function') {
    openExternalLinkWithLoading(url, 'aptrank_biz');
  } else {
    location.href = url;
  }
}

function setPercentage(percent){
  return_val = ""
  if(percent < 0.0001){
    // 2026-10-23: 모달 내 텍스트 넘침 방지를 위해 '0.0001% 보다 작음' -> '0.0001% 미만'으로 축약
    return_val = "0.0001% 미만"
  }
  else if(percent >= 0.0001 && percent < 0.1){
    return_val = percent.toFixed(4) + "%"
  }
  else if(percent >= 0.1 && percent <= 1){
    return_val = percent.toFixed(3) + "%"
  }
  else{
    return_val = percent.toFixed(2) + "%"
  }

  return return_val
}

function setPrice(number){
  var inputNumber  = number < 0 ? false : number;
  var unitWords    = ['', '만 ', '억 ', '조 ', '경 '];
  var splitUnit    = 10000;
  var splitCount   = unitWords.length;
  var resultArray  = [];
  var resultString = '';

  for (var i = 0; i < splitCount; i++){
       var unitResult = (inputNumber % Math.pow(splitUnit, i + 1)) / Math.pow(splitUnit, i);
      unitResult = Math.floor(unitResult);
      if (unitResult > 0){
          resultArray[i] = unitResult;
      }
  }

  for (var i = 0; i < resultArray.length; i++){
      if(!resultArray[i]) continue;
      resultString = String(resultArray[i]) + unitWords[i] + resultString;
  }

  return resultString;
}

function region_search(){
  if (typeof window.$ !== "function") return;
  var boxEl = document.getElementById("searchingBox");
  if (!boxEl) return;

  var display_limit = isMobile ? 5 : 10;
  unifiedInput = String($('#inputSearch').val() || "").trim();
  if (unifiedInput.length < 1) {
    boxEl.innerHTML = "";
    boxEl.style.display = "none";
    return;
  }

  var safeQuery = unifiedInput.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  var hlRegex = new RegExp("(" + safeQuery + ")", "gi");
  var qLower = unifiedInput.toLowerCase();
  var htmlParts = [];
  var searching_count = 0;

  for (var i = 0; i < searchingDB.length; i++) {
    var regionName = String(searchingDB[i][0] || "");
    var regionIndex = searchingDB[i][1];
    if (regionName.toLowerCase().indexOf(qLower) >= 0) {
      searching_count += 1;
      var highlighted = regionName.replace(hlRegex, "<span class='colorTxt'>$1</span>");
      htmlParts.push(
        "<div class='searchedListBox' onClick='goPosition(" + regionIndex + ")'>" +
        "<div class='searched_reg_name' style='font-size:0.9em;height:3em;line-height:3em;'>" + highlighted + "</div>" +
        "</div>"
      );
    }
  }

  if (searching_count === 0) {
    boxEl.innerHTML = "";
    boxEl.style.display = "none";
    return;
  }

  boxEl.innerHTML = htmlParts.join("");
  boxEl.style.display = "block";
  if (searching_count >= display_limit) {
    boxEl.style.height = "25em";
    boxEl.style.overflowY = "auto";
  } else {
    boxEl.style.height = "auto";
    boxEl.style.overflowY = "hidden";
  }
}
function goPosition(index){
  var sidoLink = region_class[index]["sido_link"];
  var gunguLink = region_class[index]["gungu_link"];
  if (sidoLink && gunguLink) {
    selectedRegion = sidoLink;
    selectedSubRegion = gunguLink;
    if (typeof saveLocalStorage === 'function') {
      saveLocalStorage();
    }
  }
  if(view_mode == "table"){
    goScroll(index)
  }
  else{
    goMapPosition(index)
  }  
}
function goMapPosition(index){
  posY = region_class[index]["lat"]
  posX = region_class[index]["lng"]

  var newPosition = new naver.maps.LatLng(posY, posX);
  defaultMap.setCenter(newPosition)
  if(isMobile){    
    defaultMap.panBy(new naver.maps.Point(20, 180))  
  }

  $('#searchingBox').html("");
  $('#searchingBox').hide()
  $('#inputSearch').val("")
}

function goScroll(index){
  if(isMobile){
    scroll_back = "#table_area_m"
    table_offset_x = 75
    table_offset_y = 185
  }
  else{
    scroll_back = "#table_area"
    table_offset_x = 220
    table_offset_y = 155
  }  

  $('#searchingBox').html("");
  $('#searchingBox').hide()
  $('#inputSearch').val("")

  find_id = "#dong_" + index

  //console.log( $(find_id).text() )
  //console.log( "Y:" , $(find_id).offset().top )
  //console.log( "X:" , $(find_id).offset().left )

  currentX = $(scroll_back).scrollLeft()
  currentY = $(scroll_back).scrollTop()

  offsetX = $(find_id).offset().left - table_offset_x
  offsetY = $(find_id).offset().top - table_offset_y

  destX = Math.abs(currentX + offsetX)
  destY = Math.abs(currentY + offsetY)

  $(scroll_back).animate( { scrollTop : destY, scrollLeft : destX }, 2000, 'easeOutQuart');    
}

var Korea_sido = []
var Korea_gungu = []
var cost_Seoul = []
var cost_Gyeonggi = []
var cost_Busan = []  
var cost_Daegu = []
var cost_Incheon = []
var cost_Gwangju = []
var cost_Daejeon = []
var cost_Ulsan = []
var cost_Sejong = []
var cost_Gangwondo = []
var cost_Chungcheongbukdo = []
var cost_Chungcheongnamdo = []
var cost_Jeollabukdo = []
var cost_Jeollanamdo = []
var cost_Gyeongsangbukdo = []
var cost_Gyeongsangnamdo = []
var cost_Jejudo = []

var cost_region_arr = [
  Korea_sido, Korea_gungu, cost_Seoul, cost_Gyeonggi, cost_Busan, cost_Daegu, cost_Incheon, cost_Gwangju, cost_Daejeon,
  cost_Ulsan, cost_Sejong, cost_Gangwondo, cost_Chungcheongbukdo, cost_Chungcheongnamdo, cost_Jeollabukdo, cost_Jeollanamdo,
  cost_Gyeongsangbukdo, cost_Gyeongsangnamdo, cost_Jejudo
]
var cost_sum_arr = []

function setTreeMap(){
  treemap_data = cost_treemap.data

  var Korea_sido_sum = 0
  var Korea_gungu_sum = 0
  var cost_Seoul_sum = 0
  var cost_Gyeonggi_sum = 0
  var cost_Busan_sum = 0
  var cost_Daegu_sum = 0
  var cost_Incheon_sum = 0
  var cost_Gwangju_sum = 0
  var cost_Daejeon_sum = 0
  var cost_Ulsan_sum = 0
  var cost_Sejong_sum = 0
  var cost_Gangwondo_sum = 0
  var cost_Chungcheongbukdo_sum = 0
  var cost_Chungcheongnamdo_sum = 0
  var cost_Jeollabukdo_sum = 0
  var cost_Jeollanamdo_sum = 0
  var cost_Gyeongsangbukdo_sum = 0
  var cost_Gyeongsangnamdo_sum = 0
  var cost_Jejudo_sum = 0

  var Korea_sido_temp = []
  var Korea_gungu_temp = []
  var cost_Seoul_temp = []
  var cost_Gyeonggi_temp = []
  var cost_Busan_temp = []  
  var cost_Daegu_temp = []
  var cost_Incheon_temp = []
  var cost_Gwangju_temp = []
  var cost_Daejeon_temp = []
  var cost_Ulsan_temp = []
  var cost_Sejong_temp = []
  var cost_Gangwondo_temp = []
  var cost_Chungcheongbukdo_temp = []
  var cost_Chungcheongnamdo_temp = []
  var cost_Jeollabukdo_temp = []
  var cost_Jeollanamdo_temp = []
  var cost_Gyeongsangbukdo_temp = []
  var cost_Gyeongsangnamdo_temp = []
  var cost_Jejudo_temp = []

  for(var i=0 ; i < treemap_data.length; i++){
    if(treemap_data[i]['Level'] == "Level1"){
      Korea_sido_temp.push(treemap_data[i])
      Korea_sido_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Level'] == "Level2"){
      Korea_gungu_temp.push(treemap_data[i])
      Korea_gungu_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Seoul"){
      cost_Seoul_temp.push(treemap_data[i])
      cost_Seoul_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Gyeonggi"){
      cost_Gyeonggi_temp.push(treemap_data[i])
      cost_Gyeonggi_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Busan"){
      cost_Busan_temp.push(treemap_data[i])
      cost_Busan_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Daegu"){
      cost_Daegu_temp.push(treemap_data[i])
      cost_Daegu_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Incheon"){
      cost_Incheon_temp.push(treemap_data[i])
      cost_Incheon_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Gwangju"){
      cost_Gwangju_temp.push(treemap_data[i])
      cost_Gwangju_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Daejeon"){
      cost_Daejeon_temp.push(treemap_data[i])
      cost_Daejeon_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Ulsan"){
      cost_Ulsan_temp.push(treemap_data[i])
      cost_Ulsan_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Sejong"){
      cost_Sejong_temp.push(treemap_data[i])
      cost_Sejong_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Gangwondo"){
      cost_Gangwondo_temp.push(treemap_data[i])
      cost_Gangwondo_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Chungcheongbukdo"){
      cost_Chungcheongbukdo_temp.push(treemap_data[i])
      cost_Chungcheongbukdo_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Chungcheongnamdo"){
      cost_Chungcheongnamdo_temp.push(treemap_data[i])
      cost_Chungcheongnamdo_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Jeollabukdo"){
      cost_Jeollabukdo_temp.push(treemap_data[i])
      cost_Jeollabukdo_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Jeonamgwangju"){
      cost_Jeollanamdo_temp.push(treemap_data[i])
      cost_Jeollanamdo_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Gyeongsangbukdo"){
      cost_Gyeongsangbukdo_temp.push(treemap_data[i])
      cost_Gyeongsangbukdo_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Gyeongsangnamdo"){
      cost_Gyeongsangnamdo_temp.push(treemap_data[i])
      cost_Gyeongsangnamdo_sum += treemap_data[i]['Sum']
    }
    if(treemap_data[i]['Upper_region'] == "Jejudo"){
      cost_Jejudo_temp.push(treemap_data[i])
      cost_Jejudo_sum += treemap_data[i]['Sum']
    }    
  }

  var cost_region_arr_temp = [
    Korea_sido_temp, Korea_gungu_temp, cost_Seoul_temp, cost_Gyeonggi_temp, cost_Busan_temp, cost_Daegu_temp, cost_Incheon_temp, cost_Gwangju_temp,
    cost_Daejeon_temp, cost_Ulsan_temp, cost_Sejong_temp, cost_Gangwondo_temp, cost_Chungcheongbukdo_temp, cost_Chungcheongnamdo_temp,
    cost_Jeollabukdo_temp, cost_Jeollanamdo_temp, cost_Gyeongsangbukdo_temp, cost_Gyeongsangnamdo_temp, cost_Jejudo_temp
  ]

  cost_sum_arr = [
    Korea_sido_sum, Korea_gungu_sum, cost_Seoul_sum, cost_Gyeonggi_sum, cost_Busan_sum, cost_Daegu_sum, cost_Incheon_sum, cost_Gwangju_sum,
    cost_Daejeon_sum, cost_Ulsan_sum, cost_Sejong_sum, cost_Gangwondo_sum, cost_Chungcheongbukdo_sum, cost_Chungcheongnamdo_sum,
    cost_Jeollabukdo_sum, cost_Jeollanamdo_sum, cost_Gyeongsangbukdo_sum, cost_Gyeongsangnamdo_sum, cost_Jejudo_sum
  ]

  for(var k in cost_region_arr_temp){
    cost_region_arr[k] = _.cloneDeep(cost_region_arr_temp[k])
    for(var j in cost_region_arr[k]){
      cost_sum = cost_region_arr[k][j]['Sum']
      cost_percentage = cost_sum / cost_sum_arr[k]
      cost_region_arr[k][j].Percentage = cost_percentage
    }
  }
}

function showCostsum(){
  // 2026-10-23: [시가총액 트리맵 지연 로딩 방어] 백그라운드 수신 완료 전 클릭 시 안전하게 대기
  if ((!cost_treemap || typeof treemap_data === 'undefined') && typeof loadAuxiliaryDataInBackground === 'function' && !auxDataLoaded) {
    // 2026-10-26: 데이터 준비 중에도 모달을 먼저 열어 로딩 상태를 보여준다.
    showCostsumLoading();
    loadAuxiliaryDataInBackground().then(function() {
      showCostsum();
    }).catch(function(error) {
      console.error('[cost map] 시가총액 데이터를 불러오지 못했습니다.', error);
      $("#costDetail .cost-map-loading").html("시가총액 데이터를 불러오지 못했습니다.");
    });
    return;
  }

  if(isMobile){
    current_selection = $("#sidogungu_m option:selected").val()
  }
  else{
    current_selection = $("#sidogungu option:selected").val()
  }
  cost_data = ""
  cost_sum = 0
  
  if (current_selection === "Korea_upper" || current_selection === "Korea_lower") {
    is_drilldown_from_korea = false;
    $("#btn_back_korea").hide();
  } else {
    is_drilldown_from_korea = true;
    $("#btn_back_korea").show();
  }

  /*
  if(current_selection == "Korea_upper"){ cost_data = cost_region_arr[0]; cost_sum = cost_sum_arr[0] }
  if(current_selection == "Korea_lower"){ cost_data = cost_region_arr[1]; cost_sum = cost_sum_arr[1] }
  if(current_selection == "Seoul")      { cost_data = cost_region_arr[2]; cost_sum = cost_sum_arr[2] }
  if(current_selection == "Gyeonggi")   { cost_data = cost_region_arr[3]; cost_sum = cost_sum_arr[3] }
  if(current_selection == "Busan")      { cost_data = cost_region_arr[4]; cost_sum = cost_sum_arr[4] }
  if(current_selection == "Daegu")      { cost_data = cost_region_arr[5]; cost_sum = cost_sum_arr[5] }
  if(current_selection == "Incheon")    { cost_data = cost_region_arr[6]; cost_sum = cost_sum_arr[6] }
  if(current_selection == "Gwangju")    { cost_data = cost_region_arr[7]; cost_sum = cost_sum_arr[7] }
  if(current_selection == "Daejeon")    { cost_data = cost_region_arr[8]; cost_sum = cost_sum_arr[8] }
  if(current_selection == "Ulsan")      { cost_data = cost_region_arr[9]; cost_sum = cost_sum_arr[9] }
  if(current_selection == "Sejong")     { cost_data = cost_region_arr[10]; cost_sum = cost_sum_arr[10] }
  if(current_selection == "Gangwondo")  { cost_data = cost_region_arr[11]; cost_sum = cost_sum_arr[11] }
  if(current_selection == "Chungcheongbukdo"){ cost_data = cost_region_arr[12]; cost_sum = cost_sum_arr[12] }
  if(current_selection == "Chungcheongnamdo"){ cost_data = cost_region_arr[13]; cost_sum = cost_sum_arr[13] }
  if(current_selection == "Jeollabukdo"){ cost_data = cost_region_arr[14]; cost_sum = cost_sum_arr[14] }
  if(current_selection == "Jeollanamdo"){ cost_data = cost_region_arr[15]; cost_sum = cost_sum_arr[15] }
  if(current_selection == "Gyeongsangbukdo"){ cost_data = cost_region_arr[16]; cost_sum = cost_sum_arr[16] }
  if(current_selection == "Gyeongsangnamdo"){ cost_data = cost_region_arr[17]; cost_sum = cost_sum_arr[17] }
  if(current_selection == "Jejudo"){ cost_data = cost_region_arr[18]; cost_sum = cost_sum_arr[18] }
  */
  if(current_selection == "Korea_upper"){ cost_data = cost_region_arr[0]; cost_sum = cost_treemap.data[0]['Sum']; cost_delta = cost_treemap.data[0]['Sum_delta'] }
  if(current_selection == "Korea_lower"){ cost_data = cost_region_arr[1]; cost_sum = cost_treemap.data[0]['Sum']; cost_delta = cost_treemap.data[0]['Sum_delta'] }
  if(current_selection == "Seoul")      { cost_data = cost_region_arr[2]; cost_sum = cost_treemap.data[1]['Sum']; cost_delta = cost_treemap.data[1]['Sum_delta'] }
  if(current_selection == "Gyeonggi")   { cost_data = cost_region_arr[3]; cost_sum = cost_treemap.data[2]['Sum']; cost_delta = cost_treemap.data[2]['Sum_delta'] }
  if(current_selection == "Busan")      { cost_data = cost_region_arr[4]; cost_sum = cost_treemap.data[3]['Sum']; cost_delta = cost_treemap.data[3]['Sum_delta'] }
  if(current_selection == "Daegu")      { cost_data = cost_region_arr[5]; cost_sum = cost_treemap.data[4]['Sum']; cost_delta = cost_treemap.data[4]['Sum_delta'] }
  if(current_selection == "Incheon")    { cost_data = cost_region_arr[6]; cost_sum = cost_treemap.data[5]['Sum']; cost_delta = cost_treemap.data[5]['Sum_delta'] }
  if(current_selection == "Gwangju")    { cost_data = cost_region_arr[7]; cost_sum = cost_treemap.data[6]['Sum']; cost_delta = cost_treemap.data[6]['Sum_delta'] }
  if(current_selection == "Daejeon")    { cost_data = cost_region_arr[8]; cost_sum = cost_treemap.data[7]['Sum']; cost_delta = cost_treemap.data[7]['Sum_delta'] }
  if(current_selection == "Ulsan")      { cost_data = cost_region_arr[9]; cost_sum = cost_treemap.data[8]['Sum']; cost_delta = cost_treemap.data[8]['Sum_delta'] }
  if(current_selection == "Sejong")     { cost_data = cost_region_arr[10]; cost_sum = cost_treemap.data[9]['Sum']; cost_delta = cost_treemap.data[9]['Sum_delta'] }
  if(current_selection == "Gangwondo")  { cost_data = cost_region_arr[11]; cost_sum = cost_treemap.data[10]['Sum']; cost_delta = cost_treemap.data[10]['Sum_delta'] }
  if(current_selection == "Chungcheongbukdo"){ cost_data = cost_region_arr[12]; cost_sum = cost_treemap.data[11]['Sum']; cost_delta = cost_treemap.data[11]['Sum_delta'] }
  if(current_selection == "Chungcheongnamdo"){ cost_data = cost_region_arr[13]; cost_sum = cost_treemap.data[12]['Sum']; cost_delta = cost_treemap.data[12]['Sum_delta'] }
  if(current_selection == "Jeollabukdo"){ cost_data = cost_region_arr[14]; cost_sum = cost_treemap.data[13]['Sum']; cost_delta = cost_treemap.data[13]['Sum_delta'] }
  if(current_selection == "Jeonamgwangju"){ cost_data = cost_region_arr[15]; cost_sum = cost_treemap.data[14]['Sum']; cost_delta = cost_treemap.data[14]['Sum_delta'] }
  if(current_selection == "Gyeongsangbukdo"){ cost_data = cost_region_arr[16]; cost_sum = cost_treemap.data[15]['Sum']; cost_delta = cost_treemap.data[15]['Sum_delta'] }
  if(current_selection == "Gyeongsangnamdo"){ cost_data = cost_region_arr[17]; cost_sum = cost_treemap.data[16]['Sum']; cost_delta = cost_treemap.data[16]['Sum_delta'] }
  if(current_selection == "Jejudo"){ cost_data = cost_region_arr[18]; cost_sum = cost_treemap.data[17]['Sum']; cost_delta = cost_treemap.data[17]['Sum_delta'] }
  
  //console.log("scr_width", scr_width)
  //console.log("scr_height", scr_height)
  str_cost_sum = setPrice(Math.round(cost_sum)*100000000)
  abs_cost_delta = Math.abs(cost_delta)
  str_cost_delta = setPrice(Math.round(abs_cost_delta)*100000000)
  if(cost_delta == 0){
    cost_delta_with_tag = "=" + str_cost_delta
  }
  else if(cost_delta < 0){
    cost_delta_with_tag = "<span style='color:#146af5'>▼ " + str_cost_delta + "</span>"
  }
  else{
    cost_delta_with_tag = "<span style='color:#e8352e'>▲ " + str_cost_delta + "</span>"
  }

  if(isMobile){
    treemapCanvas = "<div id='total_wrapper_m'>"
      treemapCanvas += "<div id='total_sum'>(총액 = " + str_cost_sum + ", " + cost_delta_with_tag + ")</div>"
      treemapCanvas += "<div id='total_sum_update'>" + cost_treemap.data[0]['Update'] + "</div>"
    treemapCanvas += "</div>"
  }
  else{
    treemapCanvas = "<div id='total_wrapper'>"
      treemapCanvas += "<div id='total_sum'>(총액 = " + str_cost_sum + ", " + cost_delta_with_tag + ")</div>"
      treemapCanvas += "<div id='total_sum_update'>업데이트 : " + cost_treemap.data[0]['Update'] + "</div>"
    treemapCanvas += "</div>"
  }
  if(isMobile){
    scr_width = window.innerWidth
    scr_height = window.innerHeight * 0.9
    treemapCanvas += "<div class='graph_m'> <canvas id='treeMapChart' width='"+ scr_width +"' height='" + scr_height + "'></canvas></div>"
  }
  else{
    scr_width = window.innerWidth
    scr_height = window.innerHeight * 0.85
    treemapCanvas += "<div class='graph'> <canvas id='treeMapChart' width='"+ scr_width +"' height='" + scr_height + "'></canvas></div>"
  }
  
  // 2026-10-26: 모달을 먼저 표시하고, 다음 프레임에서 트리맵을 그려 초기 지연을 안내한다.
  $("#costDetail").html(treemapCanvas + "<div class='cost-map-loading' role='status' aria-live='polite'><span class='cost-map-spinner' aria-hidden='true'></span><span>시가총액 지도를 불러오는 중입니다.</span></div>");
  openCostModalSafe();
  requestAnimationFrame(function(){
    requestAnimationFrame(function(){
      try {
        drawTreeMap(cost_data);
      } catch (error) {
        console.error('[cost map] 트리맵을 표시하지 못했습니다.', error);
        $("#costDetail .cost-map-loading").html("시가총액 지도를 불러오지 못했습니다.");
      }
    });
  });
}

// 2026-12-30: Bootstrap 5 / jQuery.fn.modal 미연결 타이밍에도 안전하게 #costModal 오픈
function openCostModalSafe(){
  var modalEl = document.getElementById("costModal");
  if (!modalEl) return;
  try {
    if (typeof bootstrap !== "undefined" && bootstrap && bootstrap.Modal) {
      bootstrap.Modal.getOrCreateInstance(modalEl).show();
      return;
    }
  } catch (e) {}
  if (typeof $ === "function" && $.fn && typeof $.fn.modal === "function") {
    $("#costModal").modal('show');
  }
}

// 2026-10-26: 보조 데이터가 아직 준비되지 않은 경우의 모달 로딩 화면
function showCostsumLoading(){
  $("#costDetail").html("<div class='cost-map-loading cost-map-loading-only' role='status' aria-live='polite'><span class='cost-map-spinner' aria-hidden='true'></span><span>시가총액 데이터를 불러오는 중입니다.</span></div>");
  openCostModalSafe();
}

function drawTreeMap(data){
  data_list = []
  region_name_list = []

  for(var i = 0 ; i < data.length; i++){
    data_list.push(data[i]['Sum'])
    region_name_list.push(data[i]['Region'])
  }

  const ctx = document.getElementById('treeMapChart');

  new Chart(ctx, {    
    type: 'treemap',
    data: {
      datasets: [
        {
          label: region_name_list,        
          tree: data,
          key: 'Sum',
          borderWidth: 1,
          spacing: 0,
          backgroundColor: (ctx) => colorFromRaw(ctx),
          labels: {            
            align: 'center',
            display: 'auto',
            formatter(ctx) {
              if (ctx.type !== 'data') {``
                return;
              }
              total_amount = Math.round(ctx.raw.v)*100000000
              
              total_amount_delta = Math.round(ctx.raw._data.Sum_delta)*100000000
              abs_total_amount_delta = Math.abs(total_amount_delta)
              if(total_amount_delta == 0){
                str_total_amount_delta = "(=" + total_amount_delta + ")"
              }
              else if(total_amount_delta < 0){
                str_total_amount_delta = "(▼" + setPrice(abs_total_amount_delta) + ")"
              }
              else{
                str_total_amount_delta = "(▲" + setPrice(abs_total_amount_delta) + ")"
              }

              str_percentage = (ctx.raw._data.Percentage*100).toFixed(2) + "%" 
              region_name = ctx.raw._data.Region
              shown_name_arr = region_name.split(" ")
              shown_name = shown_name_arr[shown_name_arr.length-1]
              total_amount_short = (total_amount/1000000000000).toFixed(2) + "조"
              if(ctx.raw.w > 100 && ctx.raw.w <= 150){
                return [shown_name, str_percentage, '', total_amount_short, str_total_amount_delta];
              }
              else if(ctx.raw.w > 55 && ctx.raw.w <= 100){
                return [shown_name, str_percentage, total_amount_short];
              }
              else if(ctx.raw.w > 25 && ctx.raw.w <= 55){
                return [shown_name.substr(0, 2)]
              }
              else if(ctx.raw.w <= 25){
                return ""
              }
              else{
                return [shown_name, str_percentage, '', setPrice(total_amount), str_total_amount_delta];
              }
            },
            color: 'white',
            hoverColor: 'white',
            font: (ctx) => {
              if(ctx.raw.w > 100 && ctx.raw.w <= 150){
                return [{size: 20, weight: 'bold'}, {size: 16}, {size: 6}, {size: 14}, {size: 12}]
              }
              else if(ctx.raw.w > 55 && ctx.raw.w <= 100){
                return [{size: 18, weight: 'bold'}, {size: 14}, {size: 12}]
              }
              else if(ctx.raw.w <= 55){
                return ""
              }
              else{
                return [{size: 22, weight: 'bold'}, {size: 20}, {size: 6}, {size: 18}, {size: 12}]
              }
            },
            position: 'center'
          }
        }
      ],
    },
    options: {
      onClick: function(e, elements, chart) {
        if (elements.length > 0) {
          var datasetIndex = elements[0].datasetIndex;
          var index = elements[0].index;
          var dataItem = chart.data.datasets[datasetIndex].data[index];
          
          if (dataItem && dataItem._data) {
            var current_selection = isMobile ? $("#sidogungu_m option:selected").val() : $("#sidogungu option:selected").val();
            
            if (current_selection === "Korea_upper" && dataItem._data.Level === "Level1") {
              var regionEng = dataItem._data.Region_ENG;
              
              is_drilldown_from_korea = true;
              $("#btn_back_korea").show();
              
              if (isMobile) {
                $("#sidogungu_m").val(regionEng);
              } else {
                $("#sidogungu").val(regionEng);
              }
              showCostsum();
            }
          }
        }
      },
      onHover: function(e, elements, chart) {
        var current_selection = isMobile ? $("#sidogungu_m option:selected").val() : $("#sidogungu option:selected").val();
        if (current_selection === "Korea_upper" && elements.length > 0) {
          e.native.target.style.cursor = 'pointer';
        } else {
          e.native.target.style.cursor = 'default';
        }
      },
      animation: {        
          duration: 850,
          onComplete: function(){
            // 2026-10-26: 차트 애니메이션까지 완료된 뒤 로딩 표시를 제거한다.
            $("#costDetail .cost-map-loading").fadeOut(150, function(){ $(this).remove(); });
          }
      },
      plugins:{
        title: {
          display: false, 
        },
        legend:{
          display: false
        },        
        tooltip: {
          yAlign: 'top',
          xAlign: 'left',          
          enabled: true,
          callbacks: {
            title(items) {
              title_txt = items[0].raw._data.Region
              return title_txt;
            },
            label(item) {
              const dataItem = item.raw;
              total_amount = Math.round(dataItem.v)* 100000000              
              str_percentage = ( ( dataItem._data.Percentage)*100 ).toFixed(2)
              total_amount_delta = Math.round(dataItem._data.Sum_delta)*100000000
              abs_total_amount_delta = Math.abs(total_amount_delta)
              if(total_amount_delta == 0){
                str_total_amount_delta = "=" + total_amount_delta
              }
              else if(total_amount_delta < 0){
                str_total_amount_delta = "▼" + setPrice(abs_total_amount_delta)
              }
              else{
                str_total_amount_delta = "▲" + setPrice(abs_total_amount_delta)
              }
              return [" " + str_percentage + "%", '', setPrice(total_amount), "(" + str_total_amount_delta + ")"]
            }
          }
        },
        zoom: {
          zoom: {
            wheel: {
              enabled: true,
            }
          },
          pan: {
            enabled: true,
          }
        }                   
      }         
    }
  });
}

function colorFromRaw(ctx, border) {
  if (ctx.type !== 'data') {
    return 'transparent';
  }
  var percentage = ctx.raw._data.Percentage;
  var sum_delta = ctx.raw._data.Sum_delta;

  var color_r = 179
  var color_g = 19
  var color_b = 19

  //alpha = (1 + Math.log(percentage * 200)) / 5;
  if(sum_delta < 0){
    color_r = 19
    color_g = 19
    color_b = 179
  } 

  alpha = percentage + 0.7

  //converted_r = color_r * (alpha)
  //converted_g = color_g * (alpha)
  //converted_b = color_b * (alpha)

  return "rgba(" + color_r + "," + color_g + "," + color_b + "," + alpha + ")"
}

// 2026-10-23: 다중 모달 중첩 표시(급지요약 위 동 상세 모달) 및 브라우저/모바일 Back 버튼 히스토리 스택 관리
// 2026-12-24: 공유 딥링크(/cc/{id} 등) 진입 시 <base href="/cityclass/"> 경로 이탈 방지 및 Chromium History Manipulation Intervention 대응
var modalHistoryStack = [];
var isClosingFromPopState = false;
var suppressHistoryBackCount = 0;
var pendingUserActivatedModalId = null;
var armedModalPushMap = {};

function getModalHistoryUrl(stateId) {
  var basePath = (window.location && window.location.pathname ? window.location.pathname : "") +
                 (window.location && window.location.search ? window.location.search : "");
  return basePath + "#" + stateId;
}

function armUserActivatedModalHistory() {
  if (!pendingUserActivatedModalId) return;
  var stateId = pendingUserActivatedModalId;
  pendingUserActivatedModalId = null;
  if (modalHistoryStack[modalHistoryStack.length - 1] !== stateId) return;
  try {
    window.history.pushState({ modalState: stateId, depth: modalHistoryStack.length, userActivated: true }, "", getModalHistoryUrl(stateId));
    armedModalPushMap[stateId] = (armedModalPushMap[stateId] || 0) + 1;
  } catch (_) {}
}

window.addEventListener("pointerdown", armUserActivatedModalHistory, { capture: true, passive: true });
window.addEventListener("touchstart", armUserActivatedModalHistory, { capture: true, passive: true });
window.addEventListener("keydown", armUserActivatedModalHistory, { capture: true, passive: true });

function pushModalHistoryState(stateId) {
  if (modalHistoryStack[modalHistoryStack.length - 1] !== stateId) {
    modalHistoryStack.push(stateId);
    try {
      window.history.pushState({ modalState: stateId, depth: modalHistoryStack.length }, "", getModalHistoryUrl(stateId));
    } catch (_) {}
    var hasUserActivation = !(navigator && navigator.userActivation && navigator.userActivation.hasBeenActive === false);
    if (!hasUserActivation) {
      pendingUserActivatedModalId = stateId;
    }
  }
}

// 2026-12-24: 네이티브 앱(Android WebView 등)에서 뒤로가기 직접 위임 시 최상위 모달만 닫고 앱에 머무르도록 헬퍼 제공
window.handleCityClassBack = function() {
  if (typeof window.handleShareSheetPopState === "function" && window.handleShareSheetPopState(null)) {
    return "handled";
  }
  if (modalHistoryStack.length === 0) {
    return "none";
  }
  var topState = modalHistoryStack[modalHistoryStack.length - 1];
  if (topState === "summaryBottomSheet") {
    modalHistoryStack.pop();
    delete armedModalPushMap[topState];
    closeSummaryBottomSheet(true);
    return "handled";
  }
  if (topState === "costModal" && is_drilldown_from_korea) {
    is_drilldown_from_korea = false;
    $("#btn_back_korea").hide();
    if (isMobile) $("#sidogungu_m").val("Korea_upper");
    else $("#sidogungu").val("Korea_upper");
    showCostsum();
    return "handled";
  }
  if (topState === "summaryModal") {
    var curSido = $("#summarySido").val() || "서울시";
    var curGungu = $("#summaryGungu").val() || "ALL";
    if (curSido === "ALL" && curGungu === "GUNGU") {
      $("#summaryGungu").val("SIDO");
      renderClassSummary();
      return "handled";
    } else if (curSido !== "ALL" && curGungu !== "ALL") {
      $("#summaryGungu").val("ALL");
      renderClassSummary();
      return "handled";
    }
  }
  modalHistoryStack.pop();
  delete armedModalPushMap[topState];
  isClosingFromPopState = true;
  $("#" + topState).modal("hide");
  isClosingFromPopState = false;
  return "handled";
};
window.handleRealRankusBack = window.handleCityClassBack;

// 2026-10-23: share.js의 전역 popstate 리스너($('.modal.show').modal('hide'))보다 먼저 실행되도록
// 최상위(Top-level) Capture 단계(true)에서 등록하고 stopImmediatePropagation()으로 하위 모달 동시 닫힘 방지
window.addEventListener('popstate', function(event) {
  // 2026-12-22: 공용 공유 팝업(#rr-universal-share-sheet)이 열려있거나 닫히는 중이면 최우선 소비하여 하위 모달(#costModal/#summaryModal) 보존
  if (typeof window.handleShareSheetPopState === 'function' && window.handleShareSheetPopState(event)) {
    event.stopImmediatePropagation();
    return;
  }

  event.stopImmediatePropagation();

  if (suppressHistoryBackCount > 0) {
    suppressHistoryBackCount -= 1;
    return;
  }

  if (modalHistoryStack.length === 0) {
    return;
  }

  var topState = modalHistoryStack[modalHistoryStack.length - 1];

  // 0) 2026-10-23: [방안 2] summaryBottomSheet가 열려있는 상태에서 뒤로가기 시 바텀시트만 닫기
  if (topState === "summaryBottomSheet") {
    modalHistoryStack.pop();
    closeSummaryBottomSheet(true);
    return;
  }

  // 1) 시가총액 MAP에서 전국 시도 -> 특정 시도로 드릴다운한 경우: 모달을 닫지 않고 전국 시도로 복귀
  if (topState === "costModal" && is_drilldown_from_korea) {
    is_drilldown_from_korea = false;
    $("#btn_back_korea").hide();
    if (isMobile) {
      $("#sidogungu_m").val("Korea_upper");
    } else {
      $("#sidogungu").val("Korea_upper");
    }
    showCostsum();
    try { window.history.pushState({ modalState: "costModal", depth: modalHistoryStack.length }, "", getModalHistoryUrl("costModal")); } catch (_) {}
    return;
  }

  // 2) 급지요약 모달에서 뒤로가기 버튼을 누른 경우 (군구 단독 -> 시도 전체, 또는 전국 군구 -> 전국 시도)
  if (topState === "summaryModal") {
    var curSido = $("#summarySido").val() || "서울시";
    var curGungu = $("#summaryGungu").val() || "ALL";
    if (curSido === "ALL" && curGungu === "GUNGU") {
      $("#summaryGungu").val("SIDO");
      renderClassSummary();
      try { window.history.pushState({ modalState: "summaryModal", depth: modalHistoryStack.length }, "", getModalHistoryUrl("summaryModal")); } catch (_) {}
      return;
    } else if (curSido !== "ALL" && curGungu !== "ALL") {
      $("#summaryGungu").val("ALL");
      renderClassSummary();
      try { window.history.pushState({ modalState: "summaryModal", depth: modalHistoryStack.length }, "", getModalHistoryUrl("summaryModal")); } catch (_) {}
      return;
    }
  }

  // 3) 최상위 모달만 닫기 (예: #infoModal 닫고 하위의 #summaryModal은 그대로 유지)
  modalHistoryStack.pop();
  if (pendingUserActivatedModalId === topState) pendingUserActivatedModalId = null;
  delete armedModalPushMap[topState];
  isClosingFromPopState = true;
  $("#" + topState).modal("hide");
  isClosingFromPopState = false;
}, true);

// 2026-10-23: 다중 모달 중첩 및 닫힘 후 재오픈 시 modal-backdrop z-index 꼬임(전면 가림) 방지 동기화
var activeModalOrder = [];
var openingModalIds = {};
var closingModalIds = {};

function syncModalAndBackdropLayers(ensureFallbackBackdrop) {
  activeModalOrder = activeModalOrder.filter(function(id) {
    if (closingModalIds[id]) return false;
    var el = document.getElementById(id);
    return el && (el.classList.contains("show") || openingModalIds[id]);
  });

  $('div.modal.show').each(function() {
    var id = this.id;
    if (id && !closingModalIds[id] && activeModalOrder.indexOf(id) === -1) {
      activeModalOrder.push(id);
    }
  });

  for (var i = 0; i < activeModalOrder.length; i++) {
    $("#" + activeModalOrder[i]).css("z-index", 1055 + (i * 10));
  }

  var $backdrops = $('.modal-backdrop');
  if (activeModalOrder.length === 0) {
    $backdrops.each(function() {
      if (this.classList.contains("cityclass-shared-backdrop")) {
        $(this).remove();
      } else {
        $(this).css("z-index", 1050).removeClass("modal-stack");
      }
    });
    return;
  }

  if ($backdrops.length > activeModalOrder.length) {
    $('.modal-backdrop.cityclass-shared-backdrop').remove();
    $backdrops = $('.modal-backdrop');
  } else if (ensureFallbackBackdrop && $backdrops.length === 0) {
    $('body').append('<div class="modal-backdrop fade show cityclass-shared-backdrop" style="z-index: 1050;"></div>');
    $backdrops = $('.modal-backdrop');
  }

  var topModalZ = 1055 + ((activeModalOrder.length - 1) * 10);
  var maxBackdropZ = topModalZ - 5;
  var totalBackdrops = $backdrops.length;

  $backdrops.each(function(bIdx) {
    var targetZ = (bIdx === totalBackdrops - 1) ? maxBackdropZ : Math.min(1050 + (bIdx * 10), maxBackdropZ);
    $(this).css("z-index", targetZ).removeClass("modal-stack");
  });
}

function scheduleModalLayerSync(ensureFallback) {
  syncModalAndBackdropLayers(ensureFallback);
  setTimeout(function() { syncModalAndBackdropLayers(ensureFallback); }, 0);
  setTimeout(function() { syncModalAndBackdropLayers(ensureFallback); }, 25);
  setTimeout(function() { syncModalAndBackdropLayers(ensureFallback); }, 100);
}

$(document).ready(function() {
  // 모달 열릴 때: 활성 모달 순서 등록, z-index 동기화 및 히스토리 스택 push
  $('div.modal').on('show.bs.modal', function() {
    var modalId = this.id;
    delete closingModalIds[modalId];
    openingModalIds[modalId] = true;
    var existingIdx = activeModalOrder.indexOf(modalId);
    if (existingIdx !== -1) {
      activeModalOrder.splice(existingIdx, 1);
    }
    activeModalOrder.push(modalId);
    scheduleModalLayerSync(false);

    if (modalId === "exampleModal" || modalId === "noticeModal") {
      return;
    }
    pushModalHistoryState(modalId);
  });

  $('div.modal').on('shown.bs.modal', function() {
    var modalId = this.id;
    delete openingModalIds[modalId];
    scheduleModalLayerSync(true);
  });

  // 모달 닫힐 때(X 버튼 또는 배경 클릭 등): 즉시 레이어 하향 동기화 및 히스토리 스택 동기화
  $('div.modal').on('hide.bs.modal', function() {
    var modalId = this.id;
    delete openingModalIds[modalId];
    closingModalIds[modalId] = true;
    var activeIdx = activeModalOrder.indexOf(modalId);
    if (activeIdx !== -1) {
      activeModalOrder.splice(activeIdx, 1);
    }
    scheduleModalLayerSync(false);

    if (modalId === "exampleModal" || modalId === "noticeModal") {
      return;
    }

    if (modalId === "costModal") {
      is_drilldown_from_korea = false;
      $("#btn_back_korea").hide();
    }

    if (!isClosingFromPopState) {
      var idx = modalHistoryStack.lastIndexOf(modalId);
      if (idx !== -1) {
        modalHistoryStack.splice(idx, 1);
        if (pendingUserActivatedModalId === modalId) pendingUserActivatedModalId = null;
        var extra = armedModalPushMap[modalId] || 0;
        delete armedModalPushMap[modalId];
        suppressHistoryBackCount += 1;
        if (extra > 0) {
          window.history.go(-(1 + extra));
        } else {
          window.history.back();
        }
      }
    }
  });

  // 모달이 완전히 닫힌 뒤: 캐싱된 Bootstrap backdrop의 잔여 인라인 z-index 초기화 및 하위 모달 활성 상태 유지
  $('div.modal').on('hidden.bs.modal', function() {
    var modalId = this.id;
    delete openingModalIds[modalId];
    delete closingModalIds[modalId];
    var activeIdx = activeModalOrder.indexOf(modalId);
    if (activeIdx !== -1) {
      activeModalOrder.splice(activeIdx, 1);
    }
    $(this).css('z-index', '');

    if (typeof bootstrap !== "undefined" && bootstrap.Modal) {
      var bsInst = bootstrap.Modal.getInstance(this);
      if (bsInst && bsInst._backdrop && bsInst._backdrop._element) {
        bsInst._backdrop._element.style.zIndex = "";
        bsInst._backdrop._element.classList.remove("modal-stack");
      }
    }

    scheduleModalLayerSync(activeModalOrder.length > 0);

    // 2026-10-23: [방안 2] summaryModal이 닫힐 경우 내부 바텀시트 잔여 상태 정리
    if (modalId === 'summaryModal') {
      closeSummaryBottomSheet(true);
    }

    if (activeModalOrder.length > 0 || $('.modal.show').length > 0) {
      $('body').addClass('modal-open').css('overflow', 'hidden');
    } else if (Object.keys(closingModalIds).length === 0) {
      $('.modal-backdrop.cityclass-shared-backdrop').remove();
      $('body').removeClass('modal-open').css('overflow', '');
    }
  });
});

function goBackToKorea() {
  if (is_drilldown_from_korea) {
    is_drilldown_from_korea = false;
    $("#btn_back_korea").hide();
    
    if (isMobile) {
      $("#sidogungu_m").val("Korea_upper");
    } else {
      $("#sidogungu").val("Korea_upper");
    }
    showCostsum();
  }
}

// 2026-10-23: 지역별 급지요약 모달 (#summaryModal) 렌더링 및 고해상도 이미지 캡쳐 기능
var summaryInitialized = false;

function getSummaryTiers(theme) {
  if (theme === "menu_select_price") {
    return [
      { id: "T01", label: "특1급지", rangeText: "0~0.1%", min: 0, max: 0.1, cl: "CL01" },
      { id: "T02", label: "특2급지", rangeText: "0.1~0.5%", min: 0.1, max: 0.5, cl: "CL02" },
      { id: "T03", label: "특3급지", rangeText: "0.5~1%", min: 0.5, max: 1.0, cl: "CL03" },
      { id: "T04", label: "1급지", rangeText: "1~5%", min: 1.0, max: 5.0, cl: "CL04" },
      { id: "T05", label: "2급지", rangeText: "5~10%", min: 5.0, max: 10.0, cl: "CL05" },
      { id: "T06", label: "3급지", rangeText: "10~20%", min: 10.0, max: 20.0, cl: "CL06" },
      { id: "T07", label: "4급지", rangeText: "20~30%", min: 20.0, max: 30.0, cl: "CL07" },
      { id: "T08", label: "5급지", rangeText: "30~40%", min: 30.0, max: 40.0, cl: "CL08" },
      { id: "T09", label: "6급지", rangeText: "40~50%", min: 40.0, max: 50.0, cl: "CL09" },
      { id: "T10", label: "7급지", rangeText: "50~70%", min: 50.0, max: 70.0, cl: "CL10" },
      { id: "T11", label: "8급지", rangeText: "70~100%", min: 70.0, max: 100.1, cl: "CL11" }
    ];
  } else {
    return [
      { id: "T04", label: "1급지", rangeText: "0~5%", min: 0, max: 5.0, cl: "CL04" },
      { id: "T05", label: "2급지", rangeText: "5~10%", min: 5.0, max: 10.0, cl: "CL05" },
      { id: "T06", label: "3급지", rangeText: "10~20%", min: 10.0, max: 20.0, cl: "CL06" },
      { id: "T07", label: "4급지", rangeText: "20~30%", min: 20.0, max: 30.0, cl: "CL07" },
      { id: "T08", label: "5급지", rangeText: "30~40%", min: 30.0, max: 40.0, cl: "CL08" },
      { id: "T09", label: "6급지", rangeText: "40~50%", min: 40.0, max: 50.0, cl: "CL09" },
      { id: "T10", label: "7급지", rangeText: "50~70%", min: 50.0, max: 70.0, cl: "CL10" },
      { id: "T11", label: "8급지", rangeText: "70~100%", min: 70.0, max: 100.1, cl: "CL11" }
    ];
  }
}

function getSummaryThemeMeta(theme) {
  if (theme === "menu_select_balanced") return { pctKey: "가치_백분률", valKey: "가치총점", name: "균형" };
  if (theme === "menu_select_edu") return { pctKey: "교육_백분률", valKey: "교육총점", name: "교육" };
  if (theme === "menu_select_living") return { pctKey: "주거_백분률", valKey: "주거총점", name: "주거" };
  if (theme === "menu_select_infra") return { pctKey: "인프라_백분률", valKey: "인프라총점", name: "인프라" };
  if (theme === "menu_select_trans") return { pctKey: "교통_백분률", valKey: "교통총점", name: "출퇴근 교통" };
  return { pctKey: "평단가_백분률", valKey: "평단가", name: "평단가" };
}

function getShortSidoName(sido) {
  if (!sido) return "";
  return sido.replace("특별시", "").replace("광역시", "").replace("특별자치시", "").replace("특별자치도", "").replace("도", "").replace("시", "");
}

function selectSummarySido(sidoName) {
  $("#summarySido").val(sidoName);
  populateSummaryGunguDropdown();
  $("#summaryGungu").val("ALL");
  renderClassSummary();
}

function selectSummaryGunguDirect(sidoName, gunguName) {
  $("#summarySido").val(sidoName);
  populateSummaryGunguDropdown();
  $("#summaryGungu").val(gunguName);
  renderClassSummary();
}

function goBackToNationwide(type) {
  $("#summarySido").val("ALL");
  populateSummaryGunguDropdown();
  $("#summaryGungu").val(type || "SIDO");
  renderClassSummary();
}

function showClassSummary() {
  if (!region_class || !sido_list || sido_list.length === 0) {
    alert("데이터를 불러오는 중입니다. 잠시 후 다시 시도해주세요.");
    return;
  }

  if (!summaryInitialized) {
    var headerHtml = "";
    headerHtml += "<select id='summarySido' class='summary-select' onChange='onSummarySidoChange()'>";
    headerHtml += "<option value='ALL'>전국</option>";
    for (var i = 0; i < sido_list.length; i++) {
      headerHtml += "<option value='" + sido_list[i] + "'>" + sido_list[i] + "</option>";
    }
    headerHtml += "</select>";

    headerHtml += "<select id='summaryGungu' class='summary-select' onChange='onSummaryGunguChange()'></select>";

    headerHtml += "<select id='summaryTheme' class='summary-select' onChange='renderClassSummary()'>";
    headerHtml += "<option value='menu_select_price'>#평단가 기준</option>";
    headerHtml += "<option value='menu_select_balanced'>#균형잡힌 기준</option>";
    headerHtml += "<option value='menu_select_edu'>#교육우선 기준</option>";
    headerHtml += "<option value='menu_select_infra'>#인프라우선 기준</option>";
    headerHtml += "<option value='menu_select_living'>#주거우선 기준</option>";
    headerHtml += "<option value='menu_select_trans'>#출퇴근 교통 기준</option>";
    headerHtml += "</select>";

    $("#summaryTitleWrapper").html(headerHtml);

    // 2026-11-05: 사용자 요구사항 - 드롭다운 기본값은 '서울시 전체'
    $("#summarySido").val("서울시");
    populateSummaryGunguDropdown();
    $("#summaryGungu").val("ALL");
    summaryInitialized = true;
  }

  if (typeof menuSelection !== "undefined" && menuSelection) {
    $("#summaryTheme").val(menuSelection);
  }

  renderClassSummary();
  $("#summaryModal").modal("show");
}

function populateSummaryGunguDropdown() {
  var selectedSido = $("#summarySido").val();
  var gunguHtml = "";
  if (selectedSido === "ALL") {
    gunguHtml += "<option value='SIDO'>시도</option>";
    gunguHtml += "<option value='GUNGU'>군구</option>";
  } else {
    var sidoIdx = sido_list.indexOf(selectedSido);
    var gungus = (sidoIdx !== -1 && gungu_list[sidoIdx]) ? gungu_list[sidoIdx] : [];
    gunguHtml += "<option value='ALL' selected>전체 (구·군 비교)</option>";
    for (var i = 0; i < gungus.length; i++) {
      gunguHtml += "<option value='" + gungus[i] + "'>" + gungus[i] + "</option>";
    }
  }
  $("#summaryGungu").html(gunguHtml);
}

// 2026-10-23: 시도/군구 변경 시 history.back() 호출을 제거하여 모달이 닫히는 현상 원천 차단
function onSummarySidoChange() {
  populateSummaryGunguDropdown();
  renderClassSummary();
}

function onSummaryGunguChange() {
  renderClassSummary();
}

function selectSummaryGungu(gunguName) {
  $("#summaryGungu").val(gunguName);
  onSummaryGunguChange();
}

function openRegionInfoFromSummary(dongIdx) {
  // 2026-10-23: [방안 2] 다중 Bootstrap 모달 충돌 방지 - summaryModal 내부 인라인 바텀시트/상세 팝업 카드 호출
  var summaryTheme = $("#summaryTheme").val() || menuSelection;
  openSummaryBottomSheet(dongIdx, summaryTheme);
}

function renderClassSummary() {
  var selectedSido = $("#summarySido").val() || "서울시";
  var selectedGungu = $("#summaryGungu").val() || (selectedSido === "ALL" ? "SIDO" : "ALL");
  var selectedTheme = $("#summaryTheme").val() || "menu_select_price";

  var themeMeta = getSummaryThemeMeta(selectedTheme);
  var tiers = getSummaryTiers(selectedTheme);
  var isPriceTheme = (selectedTheme === "menu_select_price");

  // 데이터 필터링
  var filteredDongs = [];
  for (var i = 0; i < region_class.length; i++) {
    var row = region_class[i];
    if (selectedSido !== "ALL" && row["시도"] !== selectedSido) continue;
    if (selectedSido !== "ALL" && selectedGungu !== "ALL" && row["군구"] !== selectedGungu) continue;

    var pctVal = row[themeMeta.pctKey];
    var metricVal = row[themeMeta.valKey];
    if (pctVal === "NA" || pctVal === null || pctVal === undefined) continue;
    if (isPriceTheme && (!metricVal || Number(metricVal) === 0)) continue;

    filteredDongs.push(row);
  }

  var updatedDate = (region_class[0] && region_class[0]["updated"]) ? region_class[0]["updated"] : "";

  if (filteredDongs.length === 0) {
    $("#summaryDetail").html(
      "<div style='padding: 40px 20px; text-align: center; font-weight: 600; color: #64748b;'>" +
      (selectedSido === "ALL" ? "전국" : selectedSido) + " 지역은 '" + themeMeta.name + "' 분석 대상 데이터가 없습니다. 다른 기준이나 지역을 선택해주세요." +
      "</div>"
    );
    return;
  }

  // 전체 통계 계산
  var totalComplex = 0;
  var totalHouse = 0;
  var sumMetric = 0;
  for (var d = 0; d < filteredDongs.length; d++) {
    totalComplex += Number(filteredDongs[d]["단지수"] || 0);
    totalHouse += Number(filteredDongs[d]["세대수"] || 0);
    sumMetric += Number(filteredDongs[d][themeMeta.valKey] || 0);
  }
  var avgMetric = sumMetric / filteredDongs.length;
  var avgMetricText = isPriceTheme
    ? ("평균 평단가: 평당 " + Number(avgMetric.toFixed(0)).toLocaleString() + "만원")
    : ("평균 " + themeMeta.name + " 점수: " + avgMetric.toFixed(2) + "점");

  var titleRegionText = "";
  var subStatsText = "";
  if (selectedSido === "ALL") {
    if (selectedGungu === "GUNGU") {
      titleRegionText = "전국 (시·군·구 종합)";
      subStatsText = avgMetricText + " &nbsp;|&nbsp; 전국 252개 시·군·구 (총 " + totalComplex.toLocaleString() + "개 단지)";
    } else {
      titleRegionText = "전국 (16개 시·도)";
      subStatsText = avgMetricText + " &nbsp;|&nbsp; 총 " + totalComplex.toLocaleString() + "개 단지 (" + totalHouse.toLocaleString() + "세대)";
    }
  } else {
    titleRegionText = selectedSido + (selectedGungu === "ALL" ? " 전체" : (" " + selectedGungu));
    subStatsText = avgMetricText + " &nbsp;|&nbsp; 총 " + totalComplex.toLocaleString() + "개 단지 (" + totalHouse.toLocaleString() + "세대)";
  }

  var html = "<div id='summaryCaptureTarget'>";

  // 상단 배너
  html += "<div class='summary-banner'>";
  html += "<div>";
  html += "<div class='summary-banner-title'>" + titleRegionText + ", " + themeMeta.name + " 급지 요약표</div>";
  html += "<div class='summary-banner-meta'>" + subStatsText + "</div>";
  html += "</div>";
  html += "<div class='summary-banner-meta'>업데이트 : " + updatedDate + "</div>";
  html += "</div>";

  var warnSvgHtml = "<svg viewBox='0 0 24 24' width='14' height='14' style='display:block;'><path d='M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z' fill='#facc15' stroke='#854d0e' stroke-width='1.8' stroke-linejoin='round'/><path d='M12 9v4.5' stroke='#1e293b' stroke-width='2.4' stroke-linecap='round'/><circle cx='12' cy='16.8' r='1.3' fill='#1e293b'/></svg>";
  var warnBadgeHtml = "<span class='summary-dong-warn' title='단지 2개 이하 (소수 단지 표본 주의)'>" + warnSvgHtml + "</span>";
  var warnNoticeLineHtml = "<div class='summary-warn-notice'>" + warnSvgHtml + "<span>표시는 단지수가 2개 이하인 동으로, 급지 판단에 주의하세요.</span></div>";

  // CASE 1: 전국 군구 종합 체급표
  if (selectedSido === "ALL" && selectedGungu === "GUNGU") {
    var gunguMap = {};
    for (var k = 0; k < filteredDongs.length; k++) {
      var item = filteredDongs[k];
      var sName = item["시도"];
      var gName = item["군구"];
      var key = sName + "|" + gName;
      if (!gunguMap[key]) {
        gunguMap[key] = { sido: sName, gungu: gName, key: key, dongs: [], sumVal: 0, count: 0 };
      }
      gunguMap[key].dongs.push(item);
      gunguMap[key].sumVal += Number(item[themeMeta.valKey] || 0);
      gunguMap[key].count += 1;
    }

    var gunguArr = Object.values(gunguMap).filter(function(g) { return g.count > 0; });
    gunguArr.forEach(function(g) {
      g.avgVal = g.sumVal / g.count;
    });
    gunguArr.sort(function(a, b) {
      return b.avgVal - a.avgVal;
    });
    gunguArr.forEach(function(g, idx) {
      g.rank = idx + 1;
      g.rankPct = (idx / gunguArr.length) * 100;
    });

    html += "<div style='font-size: 0.76rem; color: #64748b; margin-bottom: 6px; line-height: 1.45; flex-shrink: 0;'>";
    html += "<div data-html2canvas-ignore='true'>시군구 카드를 클릭하면 해당 지역의 동별 급지 요약표로 이동합니다.</div>";
    html += "</div>";

    html += "<div class='summary-table-scroll'><table class='summary-single-table summary-nationwide-gungu-table'><tbody>";
    for (var t = 0; t < tiers.length; t++) {
      var tier = tiers[t];
      var tierGungus = gunguArr.filter(function(g) {
        return g.rankPct >= tier.min && g.rankPct < tier.max;
      });
      if (tierGungus.length === 0) continue;

      html += "<tr>";
      html += "<td class='summary-single-tier-cell'>";
      html += "<div class='summary-tier-badge " + tier.cl + "'>" + tier.label + "</div>";
      html += "<div class='summary-tier-pct'>(상위 " + tier.rangeText + ")</div>";
      html += "<div style='font-size:0.7rem; color:#64748b; margin-top:2px;'>" + tierGungus.length + "개 시군구</div>";
      html += "</td>";
      html += "<td><div class='summary-single-dong-wrap'>";

      for (var n = 0; n < tierGungus.length; n++) {
        var gObj = tierGungus[n];
        var gSub = isPriceTheme
          ? ("평당 " + Number(gObj.avgVal.toFixed(0)).toLocaleString() + "만원")
          : (themeMeta.name + " " + gObj.avgVal.toFixed(2) + "점");
        var shortSido = getShortSidoName(gObj.sido);

        html += "<div class='summary-single-dong-item " + tier.cl + "' style='cursor:pointer;' title='클릭하여 " + gObj.sido + " " + gObj.gungu + " 동별 급지요약 보기' onClick='selectSummaryGunguDirect(\"" + gObj.sido + "\", \"" + gObj.gungu + "\")'>";
        html += "<div class='summary-dong-name'>" +
                  "<span style='font-size:0.75rem; opacity:0.85; margin-right:4px;'>[" + shortSido + "]</span>" +
                  gObj.gungu +
                "</div>";
        html += "<div class='summary-dong-sub'>" +
                  "<span class='summary-sub-val'>" + gSub + "</span>" +
                  "<span class='summary-sub-sep'> · </span>" +
                  "<span class='summary-sub-pct'>전국 " + gObj.rank + "위 (" + setPercentage(gObj.rankPct) + ")</span>" +
                "</div>";
        html += "</div>";
      }

      html += "</div></td></tr>";
    }
    html += "</tbody></table></div>";
  }
  // CASE 2: 전국 16개 시도 비교 급지표 (하위 동 없이 시도 자체의 급지만 표시)
  else if (selectedSido === "ALL" && selectedGungu === "SIDO") {
    var sidoMap = {};
    for (var k2 = 0; k2 < filteredDongs.length; k2++) {
      var item2 = filteredDongs[k2];
      var sName2 = item2["시도"];
      if (!sidoMap[sName2]) {
        sidoMap[sName2] = { name: sName2, dongs: [], sumVal: 0, count: 0, complexCount: 0, houseCount: 0 };
      }
      sidoMap[sName2].dongs.push(item2);
      sidoMap[sName2].sumVal += Number(item2[themeMeta.valKey] || 0);
      sidoMap[sName2].complexCount += Number(item2["단지수"] || 0);
      sidoMap[sName2].houseCount += Number(item2["세대수"] || 0);
      sidoMap[sName2].count += 1;
    }

    var sidoArr = Object.values(sidoMap).filter(function(s) { return s.count > 0; });
    sidoArr.forEach(function(s) {
      s.avgVal = s.sumVal / s.count;
    });
    sidoArr.sort(function(a, b) {
      return b.avgVal - a.avgVal;
    });
    sidoArr.forEach(function(s, idx) {
      s.rank = idx + 1;
      s.rankPct = (idx / sidoArr.length) * 100;
    });

    html += "<div style='font-size: 0.76rem; color: #64748b; margin-bottom: 6px; line-height: 1.45; flex-shrink: 0;'>";
    html += "<div data-html2canvas-ignore='true'>시도 카드를 클릭하면 해당 시도의 구·군별 급지 요약표로 이동합니다.</div>";
    html += "</div>";

    html += "<div class='summary-table-scroll'><table class='summary-single-table'><tbody>";
    for (var t2 = 0; t2 < tiers.length; t2++) {
      var tier2 = tiers[t2];
      var tierSidos = sidoArr.filter(function(s) {
        return s.rankPct >= tier2.min && s.rankPct < tier2.max;
      });
      if (tierSidos.length === 0) continue;

      html += "<tr>";
      html += "<td class='summary-single-tier-cell'>";
      html += "<div class='summary-tier-badge " + tier2.cl + "'>" + tier2.label + "</div>";
      html += "<div class='summary-tier-pct'>(상위 " + tier2.rangeText + ")</div>";
      html += "<div style='font-size:0.7rem; color:#64748b; margin-top:2px;'>" + tierSidos.length + "개 시·도</div>";
      html += "</td>";
      html += "<td><div class='summary-single-dong-wrap'>";

      for (var n2 = 0; n2 < tierSidos.length; n2++) {
        var sObj = tierSidos[n2];
        var sSub = isPriceTheme
          ? ("평당 " + Number(sObj.avgVal.toFixed(0)).toLocaleString() + "만원")
          : (themeMeta.name + " " + sObj.avgVal.toFixed(2) + "점");

        html += "<div class='summary-single-dong-item " + tier2.cl + "' style='cursor:pointer;' title='클릭하여 " + sObj.name + " 구·군별 급지요약 보기' onClick='selectSummarySido(\"" + sObj.name + "\")'>";
        html += "<div class='summary-dong-name'>" + sObj.name + "</div>";
        html += "<div class='summary-dong-sub'>" +
                  "<span class='summary-sub-val'>" + sSub + "</span>" +
                  "<span class='summary-sub-sep'> · </span>" +
                  "<span class='summary-sub-pct'>전국 " + sObj.rank + "위 (" + sObj.count + "개 동)</span>" +
                "</div>";
        html += "</div>";
      }

      html += "</div></td></tr>";
    }
    html += "</tbody></table></div>";
  }
  // CASE 3: 특정 시도 전체 (구·군 비교 매트릭스)
  else if (selectedGungu === "ALL") {
    var gunguMap3 = {};
    for (var k3 = 0; k3 < filteredDongs.length; k3++) {
      var item3 = filteredDongs[k3];
      var gName3 = item3["군구"];
      if (!gunguMap3[gName3]) {
        gunguMap3[gName3] = { name: gName3, dongs: [], sumVal: 0, count: 0 };
      }
      gunguMap3[gName3].dongs.push(item3);
      gunguMap3[gName3].sumVal += Number(item3[themeMeta.valKey] || 0);
      gunguMap3[gName3].count += 1;
    }

    var gunguArr3 = Object.values(gunguMap3);
    gunguArr3.sort(function(a, b) {
      var avgA = a.count > 0 ? (a.sumVal / a.count) : 0;
      var avgB = b.count > 0 ? (b.sumVal / b.count) : 0;
      return avgB - avgA;
    });

    html += "<div style='font-size: 0.76rem; color: #64748b; margin-bottom: 6px; line-height: 1.45; flex-shrink: 0;'>";
    html += "<div style='display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; gap:6px; flex-wrap:wrap;'>";
    html += "<div data-html2canvas-ignore='true'>시군구 또는 동 이름을 클릭하면 상세 정보가 표시됩니다.</div>";
    html += "<button type='button' class='btn btn-sm btn-outline-secondary' style='font-size: 0.75rem; font-weight: 600; padding: 2px 8px;' onClick='goBackToNationwide(\"SIDO\")' data-html2canvas-ignore='true'>← 전국(시도) 비교로</button>";
    html += "</div>";
    html += warnNoticeLineHtml;
    html += "</div>";
    html += "<div class='summary-table-scroll'>";
    html += "<table class='summary-matrix-table'>";
    html += "<thead><tr>";
    html += "<th class='summary-tier-col'>급지<br><span style='font-size:0.68rem; font-weight:600; color:#64748b;'>(상위 %)</span></th>";

    for (var g = 0; g < gunguArr3.length; g++) {
      var gObj3 = gunguArr3[g];
      var gAvg3 = gObj3.count > 0 ? (gObj3.sumVal / gObj3.count) : 0;
      var gSubText3 = isPriceTheme
        ? ("평당 " + Number(gAvg3.toFixed(0)).toLocaleString() + "만")
        : (gAvg3.toFixed(1) + "점");
      html += "<th style='cursor:pointer;' title='클릭하여 " + gObj3.name + " 단독 요약 보기' onClick='selectSummaryGungu(\"" + gObj3.name + "\")'>";
      html += "<div>" + gObj3.name + "</div>";
      html += "<div class='summary-gungu-header-sub'>" + gSubText3 + "</div>";
      html += "</th>";
    }
    html += "</tr></thead><tbody>";

    for (var t3 = 0; t3 < tiers.length; t3++) {
      var tier3 = tiers[t3];
      var hasAnyDongInTier3 = false;
      for (var c3 = 0; c3 < filteredDongs.length; c3++) {
        var p3 = Number(filteredDongs[c3][themeMeta.pctKey]);
        if (p3 >= tier3.min && p3 < tier3.max) {
          hasAnyDongInTier3 = true;
          break;
        }
      }
      if (!hasAnyDongInTier3) continue;

      html += "<tr>";
      html += "<td class='summary-tier-cell'>";
      html += "<div class='summary-tier-badge " + tier3.cl + "'>" + tier3.label + "</div>";
      html += "<div class='summary-tier-pct'>(상위 " + tier3.rangeText + ")</div>";
      html += "</td>";

      for (var g2 = 0; g2 < gunguArr3.length; g2++) {
        var gDongs3 = gunguArr3[g2].dongs.filter(function(dItem) {
          var pItem = Number(dItem[themeMeta.pctKey]);
          return pItem >= tier3.min && pItem < tier3.max;
        });
        gDongs3.sort(function(a, b) {
          return Number(a[themeMeta.pctKey]) - Number(b[themeMeta.pctKey]);
        });

        html += "<td>";
        for (var m3 = 0; m3 < gDongs3.length; m3++) {
          var dObj3 = gDongs3[m3];
          var dSub3 = isPriceTheme
            ? (Number(Number(dObj3["평단가"]).toFixed(0)).toLocaleString() + "만")
            : (Number(dObj3[themeMeta.valKey]).toFixed(1) + "점");
          var isLowComplex3 = Number(dObj3["단지수"] || 0) <= 2;
          html += "<div class='summary-dong-badge " + tier3.cl + "' onClick='openRegionInfoFromSummary(" + dObj3["index"] + ")'>";
          html += "<div>" + dObj3["읍면동"] + "</div>";
          html += "<div class='summary-dong-sub'>" + dSub3 + "</div>";
          if (isLowComplex3) html += warnBadgeHtml;
          html += "</div>";
        }
        html += "</td>";
      }
      html += "</tr>";
    }

    html += "</tbody></table></div>";
  }
  // CASE 4: 특정 시군구 단독 선택 시 (한눈에 들어오는 카드형 요약표)
  else {
    var warnSvgHtml4 = "<svg viewBox='0 0 24 24' width='14' height='14' style='display:block;'><path d='M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z' fill='#facc15' stroke='#854d0e' stroke-width='1.8' stroke-linejoin='round'/><path d='M12 9v4.5' stroke='#1e293b' stroke-width='2.4' stroke-linecap='round'/><circle cx='12' cy='16.8' r='1.3' fill='#1e293b'/></svg>";
    var warnBadgeHtml4 = "<span class='summary-dong-warn' title='단지 2개 이하 (소수 단지 표본 주의)'>" + warnSvgHtml4 + "</span>";

    html += "<div style='margin-bottom: 8px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px; flex-shrink: 0;'>";
    html += "<div style='display:flex; gap:6px;'>";
    html += "<button type='button' class='btn btn-sm btn-outline-secondary' style='font-size: 0.78rem; font-weight: 600;' onClick='selectSummaryGungu(\"ALL\")' data-html2canvas-ignore='true'>← " + selectedSido + " 전체로</button>";
    html += "<button type='button' class='btn btn-sm btn-outline-secondary' style='font-size: 0.78rem; font-weight: 600;' onClick='goBackToNationwide(\"GUNGU\")' data-html2canvas-ignore='true'>← 전국(군구) 요약으로</button>";
    html += "</div>";
    html += "<div class='summary-warn-notice'>" + warnSvgHtml4 + "<span>표시는 단지수가 2개 이하인 동으로, 급지 판단에 주의하세요.</span></div>";
    html += "</div>";

    html += "<div class='summary-table-scroll'><table class='summary-single-table'><tbody>";
    for (var t4 = 0; t4 < tiers.length; t4++) {
      var tier4 = tiers[t4];
      var tierDongs4 = filteredDongs.filter(function(dItem) {
        var p4 = Number(dItem[themeMeta.pctKey]);
        return p4 >= tier4.min && p4 < tier4.max;
      });
      if (tierDongs4.length === 0) continue;

      tierDongs4.sort(function(a, b) {
        return Number(a[themeMeta.pctKey]) - Number(b[themeMeta.pctKey]);
      });

      html += "<tr>";
      html += "<td class='summary-single-tier-cell'>";
      html += "<div class='summary-tier-badge " + tier4.cl + "'>" + tier4.label + "</div>";
      html += "<div class='summary-tier-pct'>(상위 " + tier4.rangeText + ")</div>";
      html += "</td>";
      html += "<td><div class='summary-single-dong-wrap'>";

      for (var n4 = 0; n4 < tierDongs4.length; n4++) {
        var dObj4 = tierDongs4[n4];
        var dSub4 = isPriceTheme
          ? ("평당 " + Number(Number(dObj4["평단가"]).toFixed(0)).toLocaleString() + "만원")
          : (themeMeta.name + " " + Number(dObj4[themeMeta.valKey]).toFixed(2) + "점");
        var isLowComplex4 = Number(dObj4["단지수"] || 0) <= 2;
        html += "<div class='summary-single-dong-item " + tier4.cl + "' onClick='openRegionInfoFromSummary(" + dObj4["index"] + ")'>";
        html += "<div class='summary-dong-name'>" + dObj4["읍면동"] + "</div>";
        html += "<div class='summary-dong-sub'>" +
                  "<span class='summary-sub-val'>" + dSub4 + "</span>" +
                  "<span class='summary-sub-sep'> · </span>" +
                  "<span class='summary-sub-pct'>상위 " + setPercentage(Number(dObj4[themeMeta.pctKey])) + "</span>" +
                "</div>";
        if (isLowComplex4) html += warnBadgeHtml4;
        html += "</div>";
      }

      html += "</div></td></tr>";
    }
    html += "</tbody></table></div>";
  }

  html += "</div>";
  $("#summaryDetail").html(html);
}

async function downloadClassSummaryImage(btnEl, event) {
  if (event) {
    event.stopPropagation();
    event.preventDefault();
  }

  if (typeof html2canvas === "undefined") {
    alert("이미지 저장 라이브러리를 불러오는 중입니다. 잠시 후 다시 시도해주세요.");
    return;
  }

  var targetEl = document.getElementById("summaryCaptureTarget");
  if (!targetEl) return;

  var originalBtnHtml = btnEl.innerHTML;
  var isAllGungu = ($("#summaryGungu").val() || "ALL") === "ALL" || $("#summarySido").val() === "ALL";
  var statusText = isAllGungu ? "고해상도 저장 중" : "이미지 생성 중";
  // 2026-10-23: 스피너(<i>)와 텍스트/퍼센트(<span>) DOM을 분리하여 진행률 갱신 시 스피너 리셋(깜빡임) 및 버튼 가로폭 변동 방지
  // 2026-11-03: 시군구 개별 캡처 시에도 이미지 생성 진행률(%) 실시간 표시
  btnEl.innerHTML = "<div class='spinner-border spinner-border-sm text-white' role='status' style='margin-right: 4px; vertical-align: middle;'></div><span class='summary-capture-status'>" +
    statusText + " (<span class='summary-capture-pct'>0%</span>)" +
    "</span>";
  var statusSpanEl = btnEl.querySelector(".summary-capture-status");
  var pctSpanEl = btnEl.querySelector(".summary-capture-pct");
  var currentPct = 0;
  var updateCaptureProgress = function(pctVal) {
    currentPct = Math.max(currentPct, Math.min(100, Math.round(pctVal)));
    if (!pctSpanEl && statusSpanEl) {
      statusSpanEl.innerHTML = statusText + " (<span class='summary-capture-pct'>0%</span>)";
      pctSpanEl = btnEl.querySelector(".summary-capture-pct");
    }
    if (pctSpanEl) {
      pctSpanEl.textContent = currentPct + "%";
    }
  };
  btnEl.style.pointerEvents = "none";

  // 2026-11-03: 98% 정체 및 훅 점프 완전 차단 - 멈춤 없는 리니어(Linear) 연속 1% 단위 진행률
  var progressInterval = null;
  if (!isAllGungu) {
    progressInterval = setInterval(function() {
      if (currentPct < 85) {
        currentPct = Math.min(85, currentPct + 2);
        updateCaptureProgress(currentPct);
      } else if (currentPct < 99) {
        currentPct = Math.min(99, currentPct + 1);
        updateCaptureProgress(currentPct);
      }
    }, 40);
  }

  var finishCaptureProgress = async function() {
    if (progressInterval) {
      clearInterval(progressInterval);
      progressInterval = null;
    }
    var remaining = 100 - currentPct;
    var stepIntervalMs = remaining > 0 ? Math.max(15, Math.min(38, Math.floor(400 / remaining))) : 30;
    while (currentPct < 100) {
      currentPct++;
      updateCaptureProgress(currentPct);
      await new Promise(function(r) { setTimeout(r, stepIntervalMs); });
    }
    await new Promise(function(resolve) { setTimeout(resolve, 320); });
  };

  var offscreenWrapper = null;

  try {
    await new Promise(function(resolve) { setTimeout(resolve, 40); });

    var now = new Date();
    var pad = function(n) { return String(n).padStart(2, "0"); };
    var timeStampText = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate()) + " " +
                        pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds());
    var fileTimeStamp = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + "_" +
                        pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());

    var selectedSido = $("#summarySido").val() || "서울시";
    var selectedGungu = $("#summaryGungu").val() || (selectedSido === "ALL" ? "SIDO" : "ALL");
    var selectedTheme = $("#summaryTheme").val() || "menu_select_price";
    var themeMeta = getSummaryThemeMeta(selectedTheme);

    var safeName = function(str) { return (str || "").replace(/[\\/:*?"<>|\s]+/g, "_"); };
    var safeSido = (selectedSido === "ALL") ? "전국" : safeName(selectedSido);
    var gunguLabel = "";
    if (selectedSido === "ALL") {
      gunguLabel = (selectedGungu === "GUNGU") ? "군구" : "시도";
    } else {
      gunguLabel = (selectedGungu === "ALL") ? "전체" : safeName(selectedGungu);
    }
    var fileName = "리얼랭커스_급지요약_" + safeSido + "_" + gunguLabel + "_" + safeName(themeMeta.name) + "_" + fileTimeStamp + ".png";

    // 2026-10-23: 오프스크린 복제 컨테이너에서 전체 표를 펼쳐 캡쳐 (모바일 padding:0!important 영향 방지를 위해 setProperty 사용)
    offscreenWrapper = document.createElement("div");
    offscreenWrapper.id = "summaryOffscreenCapture";
    offscreenWrapper.style.cssText = "position:fixed; left:0; top:0; z-index:-9999; background:#ffffff; padding:0; margin:0; width:max-content; max-width:none; overflow:visible; pointer-events:none;";

    var cloneEl = targetEl.cloneNode(true);
    cloneEl.id = "summaryCaptureTarget_clone";
    cloneEl.style.cssText = "background:#ffffff; border-radius:8px; width:max-content; max-width:none; overflow:visible; box-sizing:border-box;";
    cloneEl.style.setProperty("padding", "16px 20px 24px 20px", "important");
    cloneEl.style.setProperty("display", "block", "important");
    cloneEl.style.setProperty("height", "auto", "important");
    cloneEl.style.setProperty("min-height", "auto", "important");
    cloneEl.style.setProperty("max-height", "none", "important");
    cloneEl.style.setProperty("overflow", "visible", "important");

    // 2026-11-03: 시군구 캡처 시 동 카드 2줄 배치(평단가/상위%) 및 가로 3개 동 밀착 배열(620px)
    var dongItems = cloneEl.querySelectorAll(".summary-single-dong-item");
    var isNationwideGungu = (selectedSido === "ALL" && selectedGungu === "GUNGU");
    dongItems.forEach(function(item) {
      if (isNationwideGungu) {
        item.style.setProperty("width", "210px", "important");
      } else {
        item.style.setProperty("width", "140px", "important");
      }
      item.style.setProperty("padding", "6px 9px", "important");
      item.style.setProperty("align-items", "flex-start", "important");
      item.style.setProperty("text-align", "left", "important");

      var dongName = item.querySelector(".summary-dong-name");
      if (dongName) {
        dongName.style.setProperty("font-size", "0.84rem", "important");
        dongName.style.setProperty("font-weight", "700", "important");
        dongName.style.setProperty("margin-bottom", "2px", "important");
      }

      var dongSub = item.querySelector(".summary-dong-sub");
      if (dongSub) {
        dongSub.style.setProperty("font-size", "0.72rem", "important");
        dongSub.style.setProperty("line-height", "1.28", "important");
        dongSub.style.setProperty("width", "100%", "important");
      }

      var subVal = item.querySelector(".summary-sub-val");
      if (subVal) {
        subVal.style.setProperty("display", "block", "important");
        subVal.style.setProperty("white-space", "nowrap", "important");
      }

      var subSep = item.querySelector(".summary-sub-sep");
      if (subSep) subSep.style.setProperty("display", "none", "important");

      var subPct = item.querySelector(".summary-sub-pct");
      if (subPct) {
        subPct.style.setProperty("display", "block", "important");
        subPct.style.setProperty("white-space", "nowrap", "important");
        subPct.style.setProperty("opacity", "0.9", "important");
      }
    });

    var clonedScroll = cloneEl.querySelector(".summary-table-scroll");
    if (clonedScroll) {
      clonedScroll.style.setProperty("display", "block", "important");
      clonedScroll.style.setProperty("overflow", "visible", "important");
      clonedScroll.style.setProperty("overflow-y", "visible", "important");
      clonedScroll.style.setProperty("overflow-x", "visible", "important");
      clonedScroll.style.setProperty("height", "auto", "important");
      clonedScroll.style.setProperty("min-height", "auto", "important");
      clonedScroll.style.setProperty("max-height", "none", "important");
      clonedScroll.style.setProperty("flex", "none", "important");
      clonedScroll.style.setProperty("width", "max-content", "important");
      clonedScroll.style.setProperty("max-width", "none", "important");
    }

    var clonedMatrixTable = cloneEl.querySelector(".summary-matrix-table");
    if (clonedMatrixTable) {
      clonedMatrixTable.style.setProperty("width", "max-content", "important");
      clonedMatrixTable.style.setProperty("table-layout", "auto", "important");
    }

    var clonedSingleTable = cloneEl.querySelector(".summary-single-table");
    if (clonedSingleTable) {
      if (selectedSido === "ALL") {
        clonedSingleTable.style.setProperty("width", "960px", "important");
      } else {
        // 2026-11-03: 시군구 캡처 시 2줄 카드 가로 3개 동 밀착 배치 (620px)
        clonedSingleTable.style.setProperty("width", "620px", "important");
      }
      clonedSingleTable.style.setProperty("max-width", "none", "important");
      clonedSingleTable.style.setProperty("height", "auto", "important");
    }

    // sticky 속성 해제 (html2canvas 캡쳐 시 상단 헤더·좌측 급지 열 겹침 방지)
    var stickyCells = cloneEl.querySelectorAll("thead, thead th, .summary-tier-col, .summary-tier-cell");
    stickyCells.forEach(function(cell) {
      cell.style.setProperty("position", "static", "important");
    });

    // 하단 워터마크 바 추가 (하단 여백 및 테두리 완벽 보존)
    var watermark = document.createElement("div");
    watermark.style.cssText = "display:flex; justify-content:space-between; align-items:center; margin-top:14px; margin-bottom:8px; padding:10px 16px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; font-size:12px; color:#64748b; font-weight:600;";
    watermark.innerHTML = "<span>Captured at " + timeStampText + "</span><span>리얼랭커스 CityClass | realrankus.com/cityclass</span>";
    cloneEl.appendChild(watermark);

    var bottomSpacer = document.createElement("div");
    bottomSpacer.style.cssText = "height:16px; width:100%; display:block;";
    cloneEl.appendChild(bottomSpacer);

    offscreenWrapper.appendChild(cloneEl);
    document.body.appendChild(offscreenWrapper);

    var captureW = Math.ceil(cloneEl.scrollWidth || cloneEl.offsetWidth || 1000);
    var captureH = Math.ceil(cloneEl.scrollHeight || cloneEl.offsetHeight || 800) + 10;
    // 분할 캡쳐 시 레이아웃 흔들림 방지를 위해 고정 픽셀 너비 지정
    cloneEl.style.width = captureW + "px";
    var virtualWinW = Math.max(captureW + 40, 1200);
    var virtualWinH = Math.max(captureH + 40, 900);

    var ignoreFilter = function(el) {
      if (!el) return false;
      if (el.id === "map_area" || el.id === "table_area" || el.id === "table_area_m" ||
          el.id === "costModal" || el.id === "infoModal" || el.id === "infoModal_m" ||
          el.id === "exampleModal" || el.id === "noticeModal" || el.id === "summaryModal") {
        return true;
      }
      if (el.classList && el.classList.contains("modal-backdrop")) {
        return true;
      }
      return false;
    };

    // 1px 단위 가로·세로 교차 스캔라인 샘플링으로 1px 테두리(#cbd5e1)만 있는 희소 타일도 정확히 감지하고 빈 캔버스는 걸러냄
    var isCanvasRendered = function(cvs) {
      if (!cvs || cvs.width === 0 || cvs.height === 0) return false;
      try {
        var ctx = cvs.getContext("2d");
        if (!ctx) return false;
        var sampleYs = [
          Math.floor(cvs.height * 0.2),
          Math.floor(cvs.height * 0.5),
          Math.floor(cvs.height * 0.8)
        ];
        for (var i = 0; i < sampleYs.length; i++) {
          var sy = Math.max(0, Math.min(cvs.height - 1, sampleYs[i]));
          var rowData = ctx.getImageData(0, sy, cvs.width, 1).data;
          for (var p = 0; p < rowData.length; p += 4) {
            if (rowData[p + 3] > 10 && (rowData[p] < 250 || rowData[p + 1] < 250 || rowData[p + 2] < 250)) {
              return true;
            }
          }
        }
        var sampleXs = [
          Math.floor(cvs.width * 0.2),
          Math.floor(cvs.width * 0.5),
          Math.floor(cvs.width * 0.8)
        ];
        for (var j = 0; j < sampleXs.length; j++) {
          var sx = Math.max(0, Math.min(cvs.width - 1, sampleXs[j]));
          var colData = ctx.getImageData(sx, 0, 1, cvs.height).data;
          for (var q = 0; q < colData.length; q += 4) {
            if (colData[q + 3] > 10 && (colData[q] < 250 || colData[q + 1] < 250 || colData[q + 2] < 250)) {
              return true;
            }
          }
        }
        return false;
      } catch (e) {
        return false;
      }
    };

    var canvasToBlobAsync = function(cvs) {
      return new Promise(function(resolve) {
        if (!cvs || !cvs.toBlob) {
          resolve(null);
          return;
        }
        try {
          cvs.toBlob(function(b) { resolve(b); }, "image/png");
        } catch (e) {
          resolve(null);
        }
      });
    };

    var blobToBase64Async = function(blobObj) {
      return new Promise(function(resolve) {
        var reader = new FileReader();
        reader.onloadend = function() {
          var res = reader.result || "";
          resolve(res.replace(/^data:image\/png;base64,/, ""));
        };
        reader.onerror = function() { resolve(null); };
        reader.readAsDataURL(blobObj);
      });
    };

    var renderTileWithRetry = async function(tx, ty, curTileW, curTileH, scaleVal) {
      for (var attempt = 0; attempt < 2; attempt++) {
        if (attempt > 0) {
          await new Promise(function(r) { setTimeout(r, 60); });
        }
        var tCvs = await html2canvas(cloneEl, {
          scale: scaleVal,
          x: tx,
          y: ty,
          width: curTileW,
          height: curTileH,
          windowWidth: virtualWinW,
          windowHeight: virtualWinH,
          scrollX: 0,
          scrollY: 0,
          useCORS: true,
          allowTaint: false,
          backgroundColor: "#ffffff",
          logging: false,
          ignoreElements: ignoreFilter
        });
        if (isCanvasRendered(tCvs)) {
          return tCvs;
        }
      }
      return null;
    };

    // 2026-10-23: 모바일(iOS Safari 단일 캔버스 16.77MP 제한, Android 대용량 캔버스 메모리 제한 등)에서도
    // 경기도 전체(~4,600x2,800px)를 2.5~3.0배율 초고해상도 PNG로 생성할 수 있도록
    // 단일 거대 캔버스를 만들지 않고 가로 밴드(Band) 단위로 타일을 캡쳐해 즉시 PNG(CompressionStream deflate)로 스트리밍 인코딩하는 함수
    var encodeHighResStreamedPngBlob = async function(streamScale) {
      if (typeof CompressionStream === "undefined") return null;
      try {
        var fullW = Math.round(captureW * streamScale);
        var fullH = Math.round(captureH * streamScale);
        var tileStepX = 600;
        var tileStepY = 400;
        var cols = Math.ceil(captureW / tileStepX);
        var rows = Math.ceil(captureH / tileStepY);
        var totalTiles = cols * rows;
        var doneTiles = 0;

        var crcTable = new Uint32Array(256);
        for (var n = 0; n < 256; n++) {
          var c = n;
          for (var k = 0; k < 8; k++) {
            c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
          }
          crcTable[n] = c >>> 0;
        }
        var calcCrc32 = function(buf, start, len) {
          var c = 0xffffffff;
          for (var i = start; i < start + len; i++) {
            c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
          }
          return (c ^ 0xffffffff) >>> 0;
        };
        var makePngChunk = function(typeStr, dataBytes) {
          var len = dataBytes ? dataBytes.length : 0;
          var chunk = new Uint8Array(12 + len);
          var view = new DataView(chunk.buffer);
          view.setUint32(0, len, false);
          for (var i = 0; i < 4; i++) chunk[4 + i] = typeStr.charCodeAt(i);
          if (len > 0) chunk.set(dataBytes, 8);
          view.setUint32(8 + len, calcCrc32(chunk, 4, 4 + len), false);
          return chunk;
        };

        var cs = new CompressionStream("deflate");
        var writer = cs.writable.getWriter();
        var reader = cs.readable.getReader();
        var idatParts = [];
        var readerPromise = (async function() {
          while (true) {
            var res = await reader.read();
            if (res.done) break;
            if (res.value && res.value.length > 0) idatParts.push(res.value);
          }
        })();

        var rowStride = 1 + fullW * 4;
        for (var ty = 0; ty < captureH; ty += tileStepY) {
          var curTileH = Math.min(tileStepY, captureH - ty);
          var destY0 = Math.round(ty * streamScale);
          var destY1 = (ty + tileStepY >= captureH) ? fullH : Math.round((ty + curTileH) * streamScale);
          var bandPxH = destY1 - destY0;
          if (bandPxH <= 0) continue;

          // 현재 가로 밴드(fullW x bandPxH) 버퍼만 할당 후 흰색(#ffffff) 초기화
          var bandBuf = new Uint8Array(bandPxH * rowStride);
          bandBuf.fill(255);
          for (var r = 0; r < bandPxH; r++) {
            bandBuf[r * rowStride] = 0; // PNG Filter 0 (None)
          }

          for (var tx = 0; tx < captureW; tx += tileStepX) {
            var curTileW = Math.min(tileStepX, captureW - tx);
            var pct = Math.round((doneTiles / Math.max(totalTiles, 1)) * 100);
            updateCaptureProgress(pct);
            await new Promise(function(r) { setTimeout(r, 15); });

            var tileCvs = await renderTileWithRetry(tx, ty, curTileW, curTileH, streamScale);
            if (!tileCvs) {
              try { await writer.abort(); } catch (e) {}
              return null;
            }

            var destX0 = Math.round(tx * streamScale);
            var copyW = Math.min(tileCvs.width, fullW - destX0);
            var copyH = Math.min(tileCvs.height, bandPxH);
            if (copyW > 0 && copyH > 0) {
              var tCtx = tileCvs.getContext("2d");
              var imgData = tCtx.getImageData(0, 0, copyW, copyH).data;
              var rowByteLen = copyW * 4;
              for (var py = 0; py < copyH; py++) {
                var srcOff = py * rowByteLen;
                var dstOff = py * rowStride + 1 + destX0 * 4;
                bandBuf.set(imgData.subarray(srcOff, srcOff + rowByteLen), dstOff);
              }
            }
            tileCvs.width = 0;
            tileCvs.height = 0;
            doneTiles++;
          }

          await writer.write(bandBuf);
          bandBuf = null;
        }

        await writer.close();
        await readerPromise;

        var pngSig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
        var ihdr = new Uint8Array(13);
        var ihdrView = new DataView(ihdr.buffer);
        ihdrView.setUint32(0, fullW, false);
        ihdrView.setUint32(4, fullH, false);
        ihdr[8] = 8;
        ihdr[9] = 6;
        ihdr[10] = 0;
        ihdr[11] = 0;
        ihdr[12] = 0;

        var blobParts = [pngSig, makePngChunk("IHDR", ihdr)];
        for (var pIdx = 0; pIdx < idatParts.length; pIdx++) {
          blobParts.push(makePngChunk("IDAT", idatParts[pIdx]));
        }
        blobParts.push(makePngChunk("IEND", null));
        return new Blob(blobParts, { type: "image/png" });
      } catch (streamErr) {
        console.warn("Streamed PNG encode fallback:", streamErr);
        return null;
      }
    };

    var finalBlob = null;
    var finalCanvas = null;
    var isMobileEnv = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || !!(window.Android);

    // 2026-10-23: PC 및 모바일 모두에서 '전체' 보기(또는 대형 표) 캡쳐 시 시간 소요를 감수하더라도 고해상도(2.5~3.0배율)로 캡쳐
    if (selectedGungu === "ALL" || captureW > 1200 || captureH > 1200) {
      if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
      }
      // 1) 모바일 환경이거나 초대형 표(경기도 전체 등)에서 단일 캔버스 제한에 걸릴 가능성이 있는 경우,
      //    단일 캔버스 크기 제한과 무관하게 2.5~3.0배율 원본 해상도를 100% 보장하는 밴드 스트리밍 PNG 인코더를 우선 실행
      if (typeof CompressionStream !== "undefined" && (isMobileEnv || (captureW * captureH > 8000000))) {
        var targetStreamScale = (captureW * captureH > 9000000) ? 2.5 : 3.0;
        finalBlob = await encodeHighResStreamedPngBlob(targetStreamScale);
        if (!finalBlob && targetStreamScale > 2.0) {
          finalBlob = await encodeHighResStreamedPngBlob(2.0);
        }
      }

      // 2) 스트리밍 Blob이 아직 생성되지 않은 경우 2D 타일 병합 캔버스(PC/모바일 공통 고해상도 한도) 실행
      if (!finalBlob) {
        var candidateScales = [3.0, 2.6, 2.4, 2.0, 1.8];
        var maxAllowedDim = 15800;
        var maxAllowedArea = 110000000;

        var chosenScale = 0;
        var stitchedCanvas = null;
        var stitchedCtx = null;

        for (var sIdx = 0; sIdx < candidateScales.length; sIdx++) {
          var testScale = candidateScales[sIdx];
          var testW = Math.round(captureW * testScale);
          var testH = Math.round(captureH * testScale);
          if (testW > maxAllowedDim || testH > maxAllowedDim || (testW * testH) > maxAllowedArea) {
            continue;
          }
          var testCvs = document.createElement("canvas");
          testCvs.width = testW;
          testCvs.height = testH;
          var testCtx = testCvs.getContext("2d");
          if (!testCtx) continue;

          testCtx.fillStyle = "#ffffff";
          testCtx.fillRect(0, 0, testW, testH);
          var cornerPixel = testCtx.getImageData(testW - 1, testH - 1, 1, 1).data;
          if (cornerPixel[3] === 255 && cornerPixel[0] === 255) {
            chosenScale = testScale;
            stitchedCanvas = testCvs;
            stitchedCtx = testCtx;
            break;
          }
        }

        if (chosenScale > 0 && stitchedCanvas && stitchedCtx) {
          var tileStepX2 = isMobileEnv ? 650 : 800;
          var tileStepY2 = isMobileEnv ? 700 : 900;
          var cols2 = Math.ceil(captureW / tileStepX2);
          var rows2 = Math.ceil(captureH / tileStepY2);
          var totalTiles2 = cols2 * rows2;
          var doneTiles2 = 0;
          var allTilesOk = true;

          for (var ty2 = 0; ty2 < captureH; ty2 += tileStepY2) {
            var curTileH2 = Math.min(tileStepY2, captureH - ty2);
            for (var tx2 = 0; tx2 < captureW; tx2 += tileStepX2) {
              var curTileW2 = Math.min(tileStepX2, captureW - tx2);
              var pct2 = Math.round((doneTiles2 / Math.max(totalTiles2, 1)) * 100);
              updateCaptureProgress(pct2);
              await new Promise(function(r) { setTimeout(r, 10); });

              var tileCanvas = await renderTileWithRetry(tx2, ty2, curTileW2, curTileH2, chosenScale);
              if (!tileCanvas) {
                allTilesOk = false;
                break;
              }

              stitchedCtx.drawImage(tileCanvas, Math.round(tx2 * chosenScale), Math.round(ty2 * chosenScale));
              tileCanvas.width = 0;
              tileCanvas.height = 0;
              doneTiles2++;
            }
            if (!allTilesOk) break;
          }

          if (allTilesOk && isCanvasRendered(stitchedCanvas)) {
            finalCanvas = stitchedCanvas;
          }
        }
      }
    }

    // 단일 구·군 소형 표이거나 위 방식이 지원되지 않는 구형 브라우저 폴백
    if (!finalBlob && !finalCanvas) {
      var maxCanvasDim = 7680;
      var maxCanvasArea = 16000000;
      var baseScale = 3.0;
      var scaleByDim = Math.min(maxCanvasDim / Math.max(captureW, 1), maxCanvasDim / Math.max(captureH, 1));
      var scaleByArea = Math.sqrt(maxCanvasArea / Math.max(captureW * captureH, 1));
      var captureScale = Math.max(1, Math.min(baseScale, scaleByDim, scaleByArea));

      finalCanvas = await html2canvas(cloneEl, {
        scale: captureScale,
        width: captureW,
        height: captureH,
        windowWidth: virtualWinW,
        windowHeight: virtualWinH,
        x: 0,
        y: 0,
        scrollX: 0,
        scrollY: 0,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#ffffff",
        logging: false,
        ignoreElements: ignoreFilter
      });
    }

    if (!finalBlob && finalCanvas) {
      finalBlob = await canvasToBlobAsync(finalCanvas);
    }

    // 100% 도달 및 완료 화면 320ms 유지 후 저장 진행
    await finishCaptureProgress();

    if (window.Android && typeof window.Android.downloadImage === "function") {
      var base64Data = null;
      if (finalBlob) {
        base64Data = await blobToBase64Async(finalBlob);
      }
      if (!base64Data && finalCanvas) {
        var dataUrl = finalCanvas.toDataURL("image/png");
        base64Data = dataUrl.replace(/^data:image\/png;base64,/, "");
      }
      if (base64Data) {
        window.Android.downloadImage(base64Data, fileName);
      }
    } else {
      if (finalBlob && finalBlob.size > 1000) {
        var blobUrl = URL.createObjectURL(finalBlob);
        var link = document.createElement("a");
        link.download = fileName;
        link.href = blobUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(function() { URL.revokeObjectURL(blobUrl); }, 20000);
      } else if (finalCanvas) {
        var fallbackUrl = finalCanvas.toDataURL("image/png");
        var fallbackLink = document.createElement("a");
        fallbackLink.download = fileName;
        fallbackLink.href = fallbackUrl;
        document.body.appendChild(fallbackLink);
        fallbackLink.click();
        document.body.removeChild(fallbackLink);
      }
    }
  } catch (err) {
    console.error("Summary capture failed:", err);
    alert("이미지 저장 중 오류가 발생했습니다.");
  } finally {
    if (progressInterval) {
      clearInterval(progressInterval);
      progressInterval = null;
    }
    if (offscreenWrapper && offscreenWrapper.parentNode) {
      offscreenWrapper.parentNode.removeChild(offscreenWrapper);
    }
    btnEl.innerHTML = originalBtnHtml;
    btnEl.style.pointerEvents = "";
  }
}
