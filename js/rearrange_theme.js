var rearrangeSelection = "rearrangeRank"

function showRearrangeBar(){
  var rearrangeMenu = ""
  if(selectedTheme == "under100M" || selectedTheme == "under200M" || selectedTheme == "under300M"){
    rearrangeMenu = "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeRank' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeRank'>랭크순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangePrice' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangePrice'>공시가순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeHouse' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeHouse'>세대수순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeName' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeName'>이름순</label></div>"
  }
  else if(selectedTheme == "under5floor" || selectedTheme == "over30year" || selectedTheme == "rebuild"){
    rearrangeMenu = "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeRank' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeRank'>랭크순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeRatioAsc' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeRatioAsc'>저용적률순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeHouse' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeHouse'>세대수순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeOld' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeOld'>오래된순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeName' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeName'>이름순</label></div>"
  }
  else if(selectedTheme == "newApt"){
    rearrangeMenu = "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeRank' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeRank'>랭크순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeEnter' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeEnter'>입주예정순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeHouse' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeHouse'>세대수순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeName' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeName'>이름순</label></div>"
  }
  else if(selectedTheme == "hPriceRatio" || selectedTheme == "ratioFrom202107" || selectedTheme == "valueUndervalued" || selectedTheme == "nearHigh"){
    rearrangeMenu = "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeStrong' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeStrong'>강세순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeWeak' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeWeak'>조정순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeRank' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeRank'>랭크순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeName' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeName'>이름순</label></div>"
  }
  else {
    rearrangeMenu = "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeRank' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeRank'>랭크순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeSaleAsc' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeSaleAsc'>매매가순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeHouse' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeHouse'>세대수순</label></div>"
    rearrangeMenu += "<div><input type='radio' class='btn-check' name='btnRearrange' autocomplete='off' id='rearrangeName' onClick='rearrangeList(this)'><label class='btn btn-outline-danger' for='rearrangeName'>이름순</label></div>"
  }

  $('.rearrangeArea').html(rearrangeMenu);
  showAPTRearrangeBar()
}

function showAPTRearrangeBar(){
  $(".btn-outline-danger").css('font-size', '0.85em')
  $(".btn-outline-danger").css('padding', '6px 4px')
  $(".btn-outline-danger").css('border', '1px solid white')
  $('.rearrangeArea').css('grid-template-rows', '2.2em 2.2em')
  $('.rearrangeArea').css('padding-top', '5px')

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
