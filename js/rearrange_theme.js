var rearrangeSelection = "rearrangeRank"

function buildThemeSortItem(id, label) {
  return "<div class='rr-sort-item'><input type='radio' class='rr-sort-input' name='btnRearrange' autocomplete='off' id='" + id + "' onClick='rearrangeList(this)'><label class='rr-sort-chip' for='" + id + "'>" + label + "</label></div>";
}

function showRearrangeBar(){
  var rearrangeMenu = ""
  if(selectedTheme == "under100M" || selectedTheme == "under200M" || selectedTheme == "under300M"){
    rearrangeMenu = buildThemeSortItem('rearrangeRank', '랭크순')
      + buildThemeSortItem('rearrangePrice', '공시가순')
      + buildThemeSortItem('rearrangeHouse', '세대수순')
      + buildThemeSortItem('rearrangeName', '이름순')
  }
  else if(selectedTheme == "under5floor" || selectedTheme == "over30year" || selectedTheme == "rebuild"){
    rearrangeMenu = buildThemeSortItem('rearrangeRank', '랭크순')
      + buildThemeSortItem('rearrangeRatioAsc', '저용적률순')
      + buildThemeSortItem('rearrangeHouse', '세대수순')
      + buildThemeSortItem('rearrangeOld', '오래된순')
      + buildThemeSortItem('rearrangeName', '이름순')
  }
  else if(selectedTheme == "newApt"){
    rearrangeMenu = buildThemeSortItem('rearrangeRank', '랭크순')
      + buildThemeSortItem('rearrangeEnter', '입주예정순')
      + buildThemeSortItem('rearrangeHouse', '세대수순')
      + buildThemeSortItem('rearrangeName', '이름순')
  }
  else if(selectedTheme == "hPriceRatio" || selectedTheme == "ratioFrom202107" || selectedTheme == "valueUndervalued" || selectedTheme == "nearHigh"){
    rearrangeMenu = buildThemeSortItem('rearrangeStrong', '강세순')
      + buildThemeSortItem('rearrangeWeak', '조정순')
      + buildThemeSortItem('rearrangeRank', '랭크순')
      + buildThemeSortItem('rearrangeName', '이름순')
  }
  else {
    rearrangeMenu = buildThemeSortItem('rearrangeRank', '랭크순')
      + buildThemeSortItem('rearrangeSaleAsc', '매매가순')
      + buildThemeSortItem('rearrangeHouse', '세대수순')
      + buildThemeSortItem('rearrangeName', '이름순')
  }

  $('.rearrangeArea').attr({ role: 'radiogroup', 'aria-label': '테마 정렬 기준' }).html(rearrangeMenu);
  showAPTRearrangeBar()
}

function showAPTRearrangeBar(){
  if(rearrangeSelection && $('#' + rearrangeSelection).length){
    $('#' + rearrangeSelection).prop("checked", true)
  } else if($('#rearrangeStrong').length){
    $('#rearrangeStrong').prop("checked", true)
  } else {
    $('#rearrangeRank').prop("checked", true)
  }

  $("#rearrangeCard").stop(true, false).animate({
    opacity: 1.0,
    top: '0'
  }, 400, 'easeOutQuad');
  $("#closeRearrange_floating").stop(true, false).animate({
    opacity: 1.0,
    right: '5'
  }, 700, 'easeOutQuad');

  var rearrangeAPTNotice = "'" + $('#sido option:selected').text() + " " + $('#gungu option:selected').text() + "'"
  if(selectedTheme == "under100M") rearrangeAPTNotice += " 공시가격 1억 이하 아파트"
  if(selectedTheme == "under200M") rearrangeAPTNotice += " 공시가격 2억 이하 아파트"
  if(selectedTheme == "under300M") rearrangeAPTNotice += " 공시가격 3억 이하 아파트"
  if(selectedTheme == "under5floor") rearrangeAPTNotice += " 5층 이하 아파트"
  if(selectedTheme == "over30year") rearrangeAPTNotice += " 30년 이상 아파트"
  if(selectedTheme == "newApt") rearrangeAPTNotice += " 분양권 아파트"
  if(selectedTheme == "rebuild") rearrangeAPTNotice += " 재건축 아파트"
  if(selectedTheme == "hPriceRatio") rearrangeAPTNotice += " 최고가 대비 변동률"
  if(selectedTheme == "ratioFrom202107") rearrangeAPTNotice += " '21년 7월 대비 변동률"

  $('#rearrangeNotice').html(rearrangeAPTNotice)
}

function closeRearrange(){
  $("#rearrangeCard").stop(true, false).animate({
    opacity: 0.0,
    top: '-150px'
  }, 400, 'easeInQuad');
  $("#closeRearrange_floating").stop(true, false).animate({
    opacity: 0.0,
    right: '-200px'
  }, 400, 'easeInQuad');
}

function rearrangeList(e){
  rearrangeSelection = (typeof e === "string") ? e : e.id

  if(rearrangeSelection == "rearrangeStrong" || rearrangeSelection == "rearrangeWeak"){
    if(selectedTheme == 'hPriceRatio' || selectedTheme == 'valueUndervalued' || selectedTheme == 'nearHigh'){
      RatioListUp(aptData, selectedTheme)
    }
    else if(selectedTheme == 'ratioFrom202107'){
      Ratio2ListUp(aptData, selectedTheme)
    }
    return
  }

  var key = "가치 총점"
  var type = "desc"

  if(rearrangeSelection == "rearrangeRank"){ key = "가치 총점"; type = "desc"; }
  else if(rearrangeSelection == "rearrangeName"){ key = "아파트명"; type = "asc"; }
  else if(rearrangeSelection == "rearrangeYear"){ key = "준공년차"; type = "asc"; }
  else if(rearrangeSelection == "rearrangeHouse"){ key = "세대수"; type = "desc"; }
  else if(rearrangeSelection == "rearrangePrice"){ key = "최대공지가"; type = "asc"; }
  else if(rearrangeSelection == "rearrangeOld"){ key = "준공년차"; type = "desc"; }
  else if(rearrangeSelection == "rearrangeEnter"){ key = "준공년월"; type = "asc"; }
  else if(rearrangeSelection == "rearrangeRatioAsc"){ key = "용적률"; type = "asc"; }
  else if(rearrangeSelection == "rearrangeSaleAsc"){ key = "매매실거래가"; type = "asc"; }

  var data = aptData.data
  data.sort(function(a, b) {
    var x = a[key];
    var y = b[key];
    if (key == "가치 총점" || key == "세대수" || key == "준공년차" || key == "최대공지가") {
      var nx = parseFloat(x) || 0;
      var ny = parseFloat(y) || 0;
      return type == "desc" ? (ny - nx) : (nx - ny);
    }
    if (key == "매매실거래가") {
      var sx1 = parseFloat(x);
      var sy1 = parseFloat(y);
      if (!sx1 || sx1 <= 0) sx1 = 999999999;
      if (!sy1 || sy1 <= 0) sy1 = 999999999;
      return type == "asc" ? (sx1 - sy1) : (sy1 - sx1);
    }
    if (key == "용적률") {
      var fx = parseFloat(x);
      var fy = parseFloat(y);
      if (!fx || fx <= 0) fx = 99999;
      if (!fy || fy <= 0) fy = 99999;
      return type == "asc" ? (fx - fy) : (fy - fx);
    }
    if (key == "아파트명") {
      var sx = String(x || "");
      var sy = String(y || "");
      return type == "desc" ? sy.localeCompare(sx, "ko") : sx.localeCompare(sy, "ko");
    }
    var ax = String(x || "9999-99");
    var ay = String(y || "9999-99");
    return type == "desc" ? ay.localeCompare(ax) : ax.localeCompare(ay);
  });

  sortData.data = data
  aptData.data = data

  if(selectedTheme == 'hPriceRatio' || selectedTheme == 'valueUndervalued' || selectedTheme == 'nearHigh'){
    RatioListUp(aptData, selectedTheme)
  }
  else if(selectedTheme == 'ratioFrom202107'){
    Ratio2ListUp(aptData, selectedTheme)
  }
  else{
    ListUp(aptData, selectedTheme)
  }
}
