/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-06: PC 웹 뷰포트 높이 가변 레이아웃 적용 및 하단 메뉴바 여백 유지
 */
var all_markers = []

var web_level_control = [16, 15, 14, 11, 7]
var mobile_level_control = [15, 14, 13, 10, 7]

function removeMarkers(){
  for(var i in all_markers){
    all_markers[i].setMap(null);
  }
  all_markers = []
}

// 2026-10-23: [지도 마커 fade-out/fade-in 애니메이션] 라디오 탭 전환 시 기존 마커 부드럽게 페이드아웃 후 콜백(새 마커 생성) 실행
function fadeAndRemoveMarkers(callback) {
  var $markers = $('.price_marker');
  if ($markers.length > 0 && typeof view_mode !== 'undefined' && view_mode === 'map') {
    $markers.addClass('marker-fade-out');
    setTimeout(function() {
      removeMarkers();
      if (typeof callback === 'function') callback();
    }, 180);
  } else {
    removeMarkers();
    if (typeof callback === 'function') callback();
  }
}

async function drawMap(region_data, sido_list, gungu_list, _retryCount){
  if (typeof naver === "undefined" || !naver.maps || typeof naver.maps.LatLng !== "function") {
    var tries = _retryCount || 0;
    if (tries < 5) {
      setTimeout(function () {
        drawMap(region_data, sido_list, gungu_list, tries + 1);
      }, 500);
    } else {
      console.warn("[cityclass] Naver Maps SDK 미로드로 지도 초기화를 건너뜁니다.");
    }
    return;
  }
  if(isMobile){
    $("#table_area_m").hide()
    $("#marker_index").css({"bottom":"25px", "right":"5px", "top":"unset"})
  }
  else{
    $("#table_area").hide()
  }  
  coord_y = region_data[0]['lat']
  coord_x = region_data[0]['lng']

  origin_yx = new naver.maps.LatLng(coord_y, coord_x);  
  window._ccLastRegionData = region_data;

  var savedLat = localStorage.getItem('cc_last_lat');
  var savedLng = localStorage.getItem('cc_last_lng');
  var savedZoom = localStorage.getItem('cc_last_zoom');

  if (savedLat && savedLng) {
    coord_y = savedLat;
    coord_x = savedLng;
  }

  var prefCenter = (typeof window.ccResolvePreferredStartCenter === "function")
    ? window.ccResolvePreferredStartCenter(region_data)
    : null;
  if (prefCenter && prefCenter.lat && prefCenter.lng) {
    coord_y = prefCenter.lat;
    coord_x = prefCenter.lng;
    savedZoom = null;
  }

  if(isMobile){
    dw = window.innerWidth    
    dh = window.innerHeight - $("#titleBar_theme_m").height() - $("#update_info_m").height() - $("#menu_selector_m").height() - $("#region_search_m").height() - $("#linkToAptrank_bottom").height()- 8
    zoom_control = true
    zoom_level = 13
    minZoom_limit = 7
  }
  else{
    var webMapSize = getCityClassWebMapSize();
    dw = webMapSize.width
    dh = webMapSize.height
    zoom_control = true
    zoom_level = 14
    minZoom_limit = 7
  }

  if (savedZoom) {
    zoom_level = Number(savedZoom);
  }

  var MapOptions = {
    center: new naver.maps.LatLng(Number(coord_y), Number(coord_x)),
    size: new naver.maps.Size(dw, dh),
    zoom: zoom_level, //지도의 초기 줌 레벨
    minZoom: minZoom_limit,
    zoomControl: zoom_control, //줌 컨트롤의 표시 여부
    zoomControlOptions: {
        style: naver.maps.ZoomControlStyle.SMALL,
        position: naver.maps.Position.TOP_RIGHT
    },
    draggable: true,
    pinchZoom: true,    
    scrollWheel: true,
    keyboardShortcuts: true,
    disableDoubleTapZoom: true,
    disableDoubleClickZoom: true,
    disableTwoFingerTapZoom: true,
  };

  defaultMap = new naver.maps.Map("map_area", MapOptions);

  $("#btn_current_location").remove();
  var locationBtnHtml = '<button id="btn_current_location" class="map-btn-location" type="button" title="Current location" style="position: absolute; top: 80px; right: 6px; background-color: #fff; border: 1px solid rgba(0,0,0,0.3); border-radius: 50%; box-shadow: 0 1px 3px rgba(0,0,0,0.2); width: 38px; height: 38px; cursor: pointer; display: flex; justify-content: center; align-items: center; z-index: 1000; padding: 0; transition: background-color 0.2s, transform 0.1s;">' +
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#333" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<circle cx="12" cy="12" r="7"></circle><circle cx="12" cy="12" r="2"></circle><line x1="12" y1="1" x2="12" y2="5"></line><line x1="12" y1="19" x2="12" y2="23"></line><line x1="1" y1="12" x2="5" y2="12"></line><line x1="19" y1="12" x2="23" y2="12"></line></svg></button>';

  $("#map_area").append(locationBtnHtml);

  $("#btn_current_location").on("click", function () {
    var $btn = $(this);
    if ($btn.hasClass("loading")) return;
    $btn.addClass("loading");
    if (!$btn.data("original-content")) {
      $btn.data("original-content", $btn.html());
    }
    $btn.css({
      "background-color": "#333",
      "border-color": "#333"
    });
    $btn.html('<div class="spinner-border spinner-border-sm text-white" role="status"></div>');
    activateCurrentLocation();
  });

  if(isMobile){
    defaultMap.panBy(new naver.maps.Point(15, 130))
  }

  var bounds = defaultMap.getBounds(),
      southWest = bounds.getSW(),
      northEast = bounds.getNE(),
      lngSpan = northEast.lng() - southWest.lng(),
      latSpan = northEast.lat() - southWest.lat();

  //createAPTMarker(aptData)
  current_zoom = defaultMap.getZoom()
  current_pos = defaultMap.getCenterPoint()

  $("#map_table_icon").html("<i class='fa-solid fa-table'></i>")
  $("#map_table_text").html("표 보기")

  naver.maps.Event.addListener(defaultMap, 'idle', function() {
    removeMarkers()
    showHideMarker(current_zoom)

    var center = defaultMap.getCenter();
    localStorage.setItem('cc_last_lat', center.lat());
    localStorage.setItem('cc_last_lng', center.lng());
    localStorage.setItem('cc_last_zoom', defaultMap.getZoom());
  });

  naver.maps.Event.addListener(defaultMap, 'zoom_changed', function (zoom) {
    //zoom 변경 시 함수
    current_zoom = defaultMap.getZoom()
    //showHideMarker(current_zoom)    
  });

  if(menuSelection == "menu_select_price"){  
    drawDataMap_price(region_data, current_zoom)
  }
  else{
    drawDataMap(region_data)
  }

  // 2026-10-23: 마커 렌더링 완료 시 로딩 오버레이 및 중앙 고정 스피너 부드럽게 페이드아웃
  $('#map_loading_overlay').fadeOut(300, function() { $(this).remove(); });
  $('#cityclass_loading').fadeOut(300, function() { $(this).remove(); });
  if ($('#noticeModal').hasClass('show')) {
    $('#noticeModal').modal('hide');
  }

  //$("#marker_index").show()
  //$("#map_table_m").show()
}

function drawDataMap_price(region_data, zoom){
  var indexList = []
  var min = 0
  var max = 0

  //console.log("region_data", region_data)

  price_markers = []
  var mapBounds = defaultMap.getBounds();

  for(var i = 0 ; i < region_data.length ; i++){
    //만약 zoom이 11이면 전체의 3/4지점만 마커표시
    if(zoom == 11 && i % 2 != 0){ continue }

    //만약 zoom이 10이면 전체의 2/3지점만 마커표시
    if(zoom == 10 && i % 3 != 0){ continue }

    //만약 zoom이 9이하이면 전체의 1/3지점만 마커표시
    if(zoom == 9 && i % 4 != 0){ continue }

    //만약 zoom이 9이하이면 전체의 1/3지점만 마커표시
    if(zoom == 8 && i % 6 != 0){ continue }

    //만약 zoom이 9이하이면 전체의 1/3지점만 마커표시
    if(zoom == 7 && i % 7 != 0){ continue }

    region_point = new naver.maps.LatLng(Number(region_data[i]['lat']), Number(region_data[i]['lng']));      

    if(mapBounds.hasLatLng(region_point) && region_data[i]['평단가'] != 0) {
      full_name = region_data[i]['시도'] + " " + region_data[i]['군구'] + " " + region_data[i]['읍면동']
      dong_name = region_data[i]['읍면동']
      price_per = Number(Number(region_data[i]['평단가']).toFixed(0)).toLocaleString()
      index = region_data[i]['index']
      value_percentage = region_data[i]['평단가_백분률']

      class_name = ""
      if(value_percentage >= 0 && value_percentage < 0.1){ class_name = "CL01" }
      else if(value_percentage >= 0.1 && value_percentage < 0.5){ class_name = "CL02" }
      else if(value_percentage >= 0.5 && value_percentage < 1.0){ class_name = "CL03" }
      else if(value_percentage >= 1.0 && value_percentage < 5.0){ class_name = "CL04" }
      else if(value_percentage >= 5.0 && value_percentage < 10.0){ class_name = "CL05" }
      else if(value_percentage >= 10.0 && value_percentage < 20.0){ class_name = "CL07" }
      else if(value_percentage >= 20.0 && value_percentage < 30.0){ class_name = "CL08" }
      else if(value_percentage >= 30.0 && value_percentage < 40.0){ class_name = "CL09" }
      else if(value_percentage >= 40.0 && value_percentage < 50.0){ class_name = "CL10" }
      else if(value_percentage >= 50.0 && value_percentage < 70.0){ class_name = "CL10" }
      else if(value_percentage >= 70.0){ class_name = " CL11" }


      var price_marker_id = 'price_marker_' + i

      //value_percentage가 1보다 작은 경우 소수점 3자리까지 표시, 10보다 작은 경우 소수점 2자리까지 표시, 그 외는 정수로 표시
      /* 2026-10-23: 마커에 퍼센티지 대신 급지 표시 (퍼센티지 복원 시 아래 주석 해제)
      var str_value_percentage = ""
      if(value_percentage < 0.001){
        str_value_percentage = "< 0.001%"
      } else if(value_percentage < 1){
        str_value_percentage = Number(value_percentage).toFixed(3) + "%"
      } else if(value_percentage < 10){
        str_value_percentage = Number(value_percentage).toFixed(2) + "%"
      } else {
        str_value_percentage = Number(value_percentage).toFixed(1) + "%"
      }
      */
      var str_value_percentage = ""
      if(value_percentage >= 0 && value_percentage < 0.1){ str_value_percentage = "특1급지" }
      else if(value_percentage >= 0.1 && value_percentage < 0.5){ str_value_percentage = "특2급지" }
      else if(value_percentage >= 0.5 && value_percentage < 1.0){ str_value_percentage = "특3급지" }
      else if(value_percentage >= 1.0 && value_percentage < 5.0){ str_value_percentage = "1급지" }
      else if(value_percentage >= 5.0 && value_percentage < 10.0){ str_value_percentage = "2급지" }
      else if(value_percentage >= 10.0 && value_percentage < 20.0){ str_value_percentage = "3급지" }
      else if(value_percentage >= 20.0 && value_percentage < 30.0){ str_value_percentage = "4급지" }
      else if(value_percentage >= 30.0 && value_percentage < 40.0){ str_value_percentage = "5급지" }
      else if(value_percentage >= 40.0 && value_percentage < 50.0){ str_value_percentage = "6급지" }
      else if(value_percentage >= 50.0 && value_percentage < 70.0){ str_value_percentage = "7급지" }
      else if(value_percentage >= 70.0){ str_value_percentage = "8급지" }
      var price_marker_html = `
      <div class='price_marker ${class_name}'>
        <div class='price_marker_dong_name'>${dong_name}</div>        
        <div class='price_marker_percentage'>${str_value_percentage}</div>
        <div class='price_marker_price'>${price_per}만원</div>
      </div>      
      `
      var price_marker_on_map = new naver.maps.Marker({
        position: region_point,
        icon: {
            content: price_marker_html,
            //size: new naver.maps.Size(24, 37),
            //anchor: new naver.maps.Point(8, 45),
            origin: new naver.maps.Point( Number(region_data[i]['lat']), Number(region_data[i]['lng']) ),
        },
        zIndex: 100,
        map: defaultMap,
        index : index,
        //gungu : find_subRegion,        
      });

      all_markers.push(price_marker_on_map)
    }
  }

  for(var i in all_markers){
    index = all_markers[i]['index']
    naver.maps.Event.addListener(all_markers[i], 'click', priceMarkerAction(index));
  }
    
  searchingDB.sort()
  last_zoom_control(zoom)
}

function drawDataMap(region_data, zoom){
  //console.log(region_data)
  var indexList = []
  var min = 0
  var max = 0

  //console.log("region_data", region_data)

  price_markers = []
  var mapBounds = defaultMap.getBounds();

  for(var i = 0 ; i < region_data.length ; i++){
    //만약 zoom이 11이면 전체의 3/4지점만 마커표시
    if(zoom == 11 && i % 2 != 0){ continue }

    //만약 zoom이 10이면 전체의 2/3지점만 마커표시
    if(zoom == 10 && i % 3 != 0){ continue }

    //만약 zoom이 9이하이면 전체의 1/3지점만 마커표시
    if(zoom == 9 && i % 4 != 0){ continue }

    //만약 zoom이 9이하이면 전체의 1/3지점만 마커표시
    if(zoom == 8 && i % 6 != 0){ continue }

    //만약 zoom이 9이하이면 전체의 1/3지점만 마커표시
    if(zoom == 7 && i % 7 != 0){ continue }

    value_percentage = 0
    value_score = 0

    if(menuSelection == "menu_select_balanced"){
      value_percentage = region_data[i]['가치_백분률']
      value_score = region_data[i]['가치총점']
    }
    if(menuSelection == "menu_select_edu"){
      value_percentage = region_data[i]['교육_백분률']
      value_score = region_data[i]['교육총점']
    }
    if(menuSelection == "menu_select_living"){
      value_percentage = region_data[i]['주거_백분률']
      value_score = region_data[i]['주거총점']
    }
    if(menuSelection == "menu_select_infra"){
      value_percentage = region_data[i]['인프라_백분률']
      value_score = region_data[i]['인프라총점']
    }
    if(menuSelection == "menu_select_trans"){
      value_percentage = region_data[i]['교통_백분률']
      value_score = region_data[i]['교통총점']
    }

    region_point = new naver.maps.LatLng(Number(region_data[i]['lat']), Number(region_data[i]['lng']));

    if(mapBounds.hasLatLng(region_point) && value_percentage != "NA") {
      full_name = region_data[i]['시도'] + " " + region_data[i]['군구'] + " " + region_data[i]['읍면동']
      dong_name = region_data[i]['읍면동']
      // 2026-10-23: 평단가가 아닌 경우 0~5% 1급, 5~10% 2급, ~20% 3급, ~30% 4급, ~40% 5급, ~50% 6급, ~70% 7급, ~100% 8급 표시 (퍼센티지 복원 시 아래 주석 해제)
      // str_value_percentage = Number(value_percentage).toFixed(2) + "%"
      str_value_percentage = ""
      if(value_percentage >= 0 && value_percentage < 5.0){ str_value_percentage = "1급" }
      else if(value_percentage >= 5.0 && value_percentage < 10.0){ str_value_percentage = "2급" }
      else if(value_percentage >= 10.0 && value_percentage < 20.0){ str_value_percentage = "3급" }
      else if(value_percentage >= 20.0 && value_percentage < 30.0){ str_value_percentage = "4급" }
      else if(value_percentage >= 30.0 && value_percentage < 40.0){ str_value_percentage = "5급" }
      else if(value_percentage >= 40.0 && value_percentage < 50.0){ str_value_percentage = "6급" }
      else if(value_percentage >= 50.0 && value_percentage < 70.0){ str_value_percentage = "7급" }
      else if(value_percentage >= 70.0){ str_value_percentage = "8급" }
      value_score = value_score.toFixed(2)      
      index = region_data[i]['index']

      class_name = ""
      if(value_percentage >= 0 && value_percentage < 5.0){ class_name = "CL04" }
      else if(value_percentage >= 5.0 && value_percentage < 10.0){ class_name = "CL05" }
      else if(value_percentage >= 10.0 && value_percentage < 20.0){ class_name = "CL06" }
      else if(value_percentage >= 20.0 && value_percentage < 30.0){ class_name = "CL07" }
      else if(value_percentage >= 30.0 && value_percentage < 40.0){ class_name = "CL08" }
      else if(value_percentage >= 40.0 && value_percentage < 50.0){ class_name = "CL09" }
      else if(value_percentage >= 50.0 && value_percentage < 70.0){ class_name = "CL10" }
      else if(value_percentage >= 70.0){ class_name = "CL11" }


      var region_marker_id = 'region_marker_' + i
      var region_marker_html = `
      <div class='price_marker ${class_name}'>
        <div class='price_marker_dong_name'>${dong_name}</div>
        <div class='price_marker_price'>${str_value_percentage}</div>        
      </div>      
      `
      var region_marker_on_map = new naver.maps.Marker({
        position: region_point,
        icon: {
            content: region_marker_html,
            //size: new naver.maps.Size(24, 37),
            //anchor: new naver.maps.Point(8, 45),
            origin: new naver.maps.Point( Number(region_data[i]['lat']), Number(region_data[i]['lng']) ),
        },
        zIndex: 100,
        map: defaultMap,
        index : index,
        //gungu : find_subRegion,        
      });

      all_markers.push(region_marker_on_map)
    }
  }

  for(var i in all_markers){
    index = all_markers[i]['index']
    naver.maps.Event.addListener(all_markers[i], 'click', priceMarkerAction(index));
  }
    
  searchingDB.sort()
  last_zoom_control(zoom)
}

function showHideMarker(zoom){
  if(isMobile){
    zoom_levels = mobile_level_control
    //[16, 15, 13, 10, 6]
  }
  else{
    zoom_levels = web_level_control
    //[15, 14, 13, 10, 6]
  } 
  removeMarkers()

  if(menuSelection == "menu_select_price"){
    drawDataMap_price(region_class, zoom)    
  }
  else{
    drawDataMap(region_class, zoom)    
  }
  
  //setGradeFilter()
}

function last_zoom_control(zoom){
  console.log("zoom_control", zoom)
  if(zoom >= 15){      
    $(".price_marker").css({"width": "80px", "padding-top": "3px", "padding-bottom": "3px"})
    $(".price_marker_dong_name").css({"font-size": "0.75em"})
    $(".price_marker_price").css({"font-size": "0.75em"})
    $(".price_marker_percentage").css({"font-size": "0.75em"})
    $(".price_marker_dong_name").css({"border-bottom": "1px solid rgba(255, 255, 255, 0.4)"});
    console.log("current_zoom 15", zoom)
  }
  else if(zoom == 14){      
    $(".price_marker").css({"width": "70px", "padding-top": "2px", "padding-bottom": "2px"})
    $(".price_marker_dong_name").css({"font-size": "0.7em"})
    $(".price_marker_price").css({"font-size": "0.7em"})
    $(".price_marker_percentage").css({"font-size": "0.7em"})
    $(".price_marker_dong_name").css({"border-bottom": "1px solid rgba(255, 255, 255, 0.4)"});
    console.log("current_zoom 14", zoom)
  }
  else if(zoom == 13){      
    $(".price_marker").css({"width": "60px", "padding-top": "1px", "padding-bottom": "1px"})
    $(".price_marker_dong_name").css({"font-size": "0.65em"})
    $(".price_marker_price").css({"font-size": "0.65em"})
    if(menuSelection == "menu_select_price"){
      $(".price_marker_price").hide()
    }
    $(".price_marker_percentage").css({"border-bottom": "none"});
    $(".price_marker_percentage").css({"font-size": "0.65em"})
    $(".price_marker_dong_name").css({"border-bottom": "1px solid rgba(255, 255, 255, 0.4)"});
    console.log("current_zoom 13", zoom)
  }
  else if(zoom == 12){
    //$(".price_marker").css({"width": "20px", "height": "20px", "border-radius": "10px", "padding-top": "0px", "padding-bottom": "0px"})
    //$(".price_marker_dong_name").html("")
    //$(".price_marker_price").html("")
    //$(".price_marker_percentage").html("")
    //$(".price_marker_dong_name").css({"border-bottom": "none"});
    //$(".price_marker_percentage").css({"border-bottom": "none"});
    $(".price_marker").css({"width": "45px", "padding-top": "1px", "padding-bottom": "1px"})
    $(".price_marker_percentage").css({"font-size": "0.6em"})
    $(".price_marker_percentage").css({"border-bottom": "none"});
    $(".price_marker_dong_name").css({"border-bottom": "1px solid rgba(255, 255, 255, 0.4)"});
    $(".price_marker_dong_name").hide()
    if(menuSelection == "menu_select_price"){
      $(".price_marker_price").hide()      
    }
    else{
      $(".price_marker_price").css({"font-size": "0.6em"})
    }
    console.log("current_zoom 12", zoom)
  }
  else if(zoom == 11){
    $(".price_marker").css({"width": "15px", "height": "15px", "border-radius": "10px", "padding-top": "0px", "padding-bottom": "0px"})
    $(".price_marker_dong_name").html("")
    $(".price_marker_price").html("")
    $(".price_marker_percentage").html("")
    $(".price_marker_dong_name").css({"border-bottom": "none"});
    $(".price_marker_percentage").css({"border-bottom": "none"});
    console.log("current_zoom 11", zoom)
  }
  else if(zoom == 10){
    $(".price_marker").css({"width": "15px", "height": "15px", "border-radius": "10px", "padding-top": "0px", "padding-bottom": "0px"})
    $(".price_marker_dong_name").html("")
    $(".price_marker_price").html("")
    $(".price_marker_percentage").html("")
    $(".price_marker_dong_name").css({"border-bottom": "none"});
    $(".price_marker_percentage").css({"border-bottom": "none"});
    console.log("current_zoom 10", zoom)
  }
  else if(zoom == 9){
    $(".price_marker").css({"width": "12px", "height": "12px", "border-radius": "10px", "padding-top": "0px", "padding-bottom": "0px"})
    $(".price_marker_dong_name").html("")
    $(".price_marker_price").html("")
    $(".price_marker_percentage").html("")
    $(".price_marker_dong_name").css({"border-bottom": "none"});
    $(".price_marker_percentage").css({"border-bottom": "none"});
    console.log("current_zoom 9", zoom)
  }
  else if(zoom <= 8){
    $(".price_marker").css({"width": "10px", "height": "10px", "border-radius": "10px", "padding-top": "0px", "padding-bottom": "0px"})
    $(".price_marker_dong_name").html("")
    $(".price_marker_price").html("")
    $(".price_marker_percentage").html("")
    $(".price_marker_dong_name").css({"border-bottom": "none"});
    $(".price_marker_percentage").css({"border-bottom": "none"});
    console.log("current_zoom 9", zoom)
  }
}

function priceMarkerAction(index){
  return function(e){
    // 2026-10-23: 지도 마커 클릭 시 infoModal 표시 및 불필요한 이중 함수 호출 제거
    showRegionInfo(index);
  }
}

view_mode = "map" //map, table

function mapTableModeChange(){  
  if(view_mode == "map"){
    if(isMobile){
      $("#table_area_m").show()
    }
    else{
      $("#table_area").show()
    }    
    $("#map_area").hide()

    $("#map_table_icon").html("<i class='fa-solid fa-map'></i>")
    $("#map_table_text").html("지도 보기")

    view_mode = "table"
  }
  else if(view_mode == "table"){    
    if(isMobile){
      $("#table_area_m").hide()
    }
    else{
      $("#table_area").hide()
    }
    $("#map_area").show()

    $("#map_table_icon").html("<i class='fa-solid fa-table'></i>")
    $("#map_table_text").html("표 보기")    

    view_mode = "map"
    resizeCityClassWebMap()
  }
}

function getCityClassWebMapSize() {
  var $contentBox = $("#contentBox");
  var $optionArea = $("#option_area");
  var dw = Math.max(300, Math.floor($contentBox.innerWidth() || 1764));
  var dh = Math.max(300, Math.floor(($contentBox.innerHeight() || 850) - ($optionArea.outerHeight(true) || 0)));
  return { width: dw, height: dh };
}

var _ccWebMapResizeRaf = null;
function resizeCityClassWebMap() {
  if (typeof isMobile !== "undefined" && isMobile) return;
  if (typeof defaultMap === "undefined" || !defaultMap || typeof defaultMap.setSize !== "function") return;
  var size = getCityClassWebMapSize();
  defaultMap.setSize(new naver.maps.Size(size.width, size.height));
}

function scheduleCityClassWebMapResize() {
  if (typeof isMobile !== "undefined" && isMobile) return;
  if (_ccWebMapResizeRaf) cancelAnimationFrame(_ccWebMapResizeRaf);
  _ccWebMapResizeRaf = requestAnimationFrame(function () {
    _ccWebMapResizeRaf = null;
    resizeCityClassWebMap();
  });
}

$(window).on("resize.ccWebMap", scheduleCityClassWebMapResize);

$(function () {
  if (typeof isMobile !== "undefined" && isMobile) return;
  var contentBoxEl = document.getElementById("contentBox");
  if (contentBoxEl && typeof ResizeObserver !== "undefined") {
    var ro = new ResizeObserver(scheduleCityClassWebMapResize);
    ro.observe(contentBoxEl);
  }
});

var isCurrentLocationActive = false;
var userCurrentLat = null;
var userCurrentLng = null;
var userCurrentAccuracy = null;
var watchPositionId = null;
var currentLocationMarker = null;

function activateCurrentLocation() {
  function restoreButton() {
    var $btn = $("#btn_current_location");
    if ($btn.length && $btn.hasClass("loading")) {
      $btn.removeClass("loading");
      $btn.css({
        "background-color": "#fff",
        "border-color": "rgba(0,0,0,0.3)"
      });
      if ($btn.data("original-content")) {
        $btn.html($btn.data("original-content"));
      }
    }
  }

  if (watchPositionId !== null) {
    if (userCurrentLat && userCurrentLng) {
      applyCurrentLocation(userCurrentLat, userCurrentLng, userCurrentAccuracy);
    }
    restoreButton();
    return;
  }

  if (navigator.geolocation) {
    watchPositionId = navigator.geolocation.watchPosition(function (position) {
      userCurrentLat = position.coords.latitude;
      userCurrentLng = position.coords.longitude;
      userCurrentAccuracy = position.coords.accuracy;

      updateLocationMarker(userCurrentLat, userCurrentLng);

      if (!isCurrentLocationActive) {
        isCurrentLocationActive = true;
        applyCurrentLocation(userCurrentLat, userCurrentLng, userCurrentAccuracy);
      }
      restoreButton();
    }, function (error) {
      if (typeof toastMessageNotice === "function") {
        toastMessageNotice("위치 정보를 가져올 수 없습니다.", 1500);
      }
      restoreButton();
    }, {
      enableHighAccuracy: true,
      maximumAge: 0
    });
  } else {
    if (typeof toastMessageNotice === "function") {
      toastMessageNotice("현재 브라우저에서는 위치 정보를 지원하지 않습니다.", 1500);
    }
    restoreButton();
  }
}

function updateLocationMarker(lat, lng) {
  if (!defaultMap) return;
  var newLatLng = new naver.maps.LatLng(lat, lng);

  if (currentLocationMarker) {
    currentLocationMarker.setPosition(newLatLng);
  } else {
    currentLocationMarker = new naver.maps.Marker({
      position: newLatLng,
      map: defaultMap,
      icon: {
        content: '<div class="current-location-dot"><div style="position: absolute; top: -15px; left: 50%; transform: translateX(-50%); width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-bottom: 9px solid #E43B46;"></div></div>',
        size: new naver.maps.Size(32, 32),
        anchor: new naver.maps.Point(16, 16)
      },
      zIndex: 1000
    });
  }
}

function applyCurrentLocation(lat, lng, accuracy) {
  var newCenter = new naver.maps.LatLng(lat, lng);
  defaultMap.setCenter(newCenter);
  
  if (typeof toastMessageNotice === "function") {
    var toastMsg = "실제 위치와 약간의 오차가 발생할 수 있습니다.";
    if (accuracy > 1000) {
      toastMsg = "유선 네트워크(PC) 환경에서는 통신사 위치로 잡혀 실제 위치와 크게 다를 수 있습니다.";
    } else if (accuracy > 100) {
      toastMsg = "실내 및 Wi-Fi 환경에서는 실제 위치와 수백 미터의 오차가 발생할 수 있습니다.";
    }
    toastMessageNotice(toastMsg, 2000);
  }
}

function ccNormalizeSidoName(str) {
  return String(str || "").replace(/\s+/g, "").replace(/특별자치시|특별자치도|특별시|광역시|시|도/g, "");
}

function ccFindRegionCentroid(regionData, sidoLabel, gunguLabel) {
  if (!Array.isArray(regionData) || regionData.length === 0) return null;
  var normSido = ccNormalizeSidoName(sidoLabel);
  var normGungu = String(gunguLabel || "").replace(/\s+/g, "");
  var sumLat = 0, sumLng = 0, cnt = 0;
  for (var i = 0; i < regionData.length; i++) {
    var r = regionData[i];
    if (!r || !r.lat || !r.lng) continue;
    var rSido = ccNormalizeSidoName(r["시도"]);
    var rGungu = String(r["군구"] || "").replace(/\s+/g, "");
    var sidoOk = !normSido || rSido === normSido || rSido.indexOf(normSido) > -1 || normSido.indexOf(rSido) > -1;
    var gunguOk = !normGungu || rGungu === normGungu || rGungu.indexOf(normGungu) > -1 || normGungu.indexOf(rGungu) > -1;
    if (sidoOk && gunguOk) {
      sumLat += Number(r.lat);
      sumLng += Number(r.lng);
      cnt++;
    }
  }
  if (cnt === 0) return null;
  return { lat: sumLat / cnt, lng: sumLng / cnt };
}

window.ccResolvePreferredStartCenter = function (regionData) {
  try {
    var rawSvc = JSON.parse(localStorage.getItem("rr_service_settings_v1") || "{}");
    var cc = rawSvc && rawSvc.cityclass ? rawSvc.cityclass : null;
    if (!cc || !cc.regionMode || cc.regionMode === "last") return null;
    var sidoLabel = "", gunguLabel = "";
    if (cc.regionMode === "custom") {
      sidoLabel = cc.customSidoLabel || "";
      gunguLabel = cc.customGunguLabel || "";
    } else if (cc.regionMode === "home") {
      var hr = JSON.parse(localStorage.getItem("rr_home_region_v1") || "{}");
      if (hr && hr.label) {
        var parts = String(hr.label).trim().split(/\s+/);
        sidoLabel = parts[0] || "";
        gunguLabel = parts.slice(1).join(" ");
      }
    }
    if (!sidoLabel && !gunguLabel) return null;
    return ccFindRegionCentroid(regionData, sidoLabel, gunguLabel);
  } catch (_) {
    return null;
  }
};

window.ccMoveToRegion = function (sidoLabel, gunguLabel) {
  if (typeof defaultMap === "undefined" || !defaultMap || typeof naver === "undefined" || !naver.maps) return false;
  var data = window._ccLastRegionData || (typeof price_index !== "undefined" && Array.isArray(price_index) ? price_index : null);
  var center = ccFindRegionCentroid(data, sidoLabel, gunguLabel);
  if (!center) return false;
  defaultMap.setCenter(new naver.maps.LatLng(center.lat, center.lng));
  defaultMap.setZoom(isMobile ? 13 : 14);
  return true;
};