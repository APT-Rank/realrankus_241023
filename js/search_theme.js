function showAptSearchBar(){
  $("#searchCard").stop(true, false).animate({
    opacity: 1.0,
    top: '0'
  }, 300, 'easeOutQuad');
  $("#closeSearch_floating").stop(true, false).animate({
    opacity: 1.0,
    right: '5'
  }, 500, 'easeOutQuad');

  $('#inputSearch').focus();

  var searchNotice = "'" + $('#sido option:selected').text() + " " + $('#gungu option:selected').text() + "' " + $("#theme option:selected").html();
  $('#searchNotice').html(searchNotice);
}

function closeSearch(){
  $("#searchCard").stop(true, false).animate({
    opacity: 0.0,
    top: '-150px'
  }, 300, 'easeInQuad');
  $("#closeSearch_floating").stop(true, false).animate({
    opacity: 0.0,
    right: '-200px'
  }, 300, 'easeInQuad');

  var prevVal = (typeof themeSearchQuery !== "undefined") ? String(themeSearchQuery || "").trim() : "";
  $('#inputSearch').val("");
  if (typeof themeSearchQuery !== "undefined") {
    themeSearchQuery = "";
  }
  // 검색어가 있었을 때만 최신 렌더러로 복원 (불필요한 깜빡임 방지)
  if (prevVal !== "") {
    reRenderCurrentTheme();
  }
}

var _themeSearchTimer = null;
function reRenderCurrentTheme(){
  if (!aptData || !aptData.data) return;
  if (selectedTheme == "hPriceRatio" || selectedTheme == "valueUndervalued" || selectedTheme == "nearHigh") {
    RatioListUp(aptData, selectedTheme);
  } else if (selectedTheme == "ratioFrom202107") {
    Ratio2ListUp(aptData, selectedTheme);
  } else {
    ListUp(aptData, selectedTheme);
  }
}

function aptSearch(){
  var q = String($('#inputSearch').val() || "").trim();
  if (typeof themeSearchQuery !== "undefined" && themeSearchQuery === q) {
    return;
  }
  themeSearchQuery = q;

  if (_themeSearchTimer) clearTimeout(_themeSearchTimer);
  _themeSearchTimer = setTimeout(function(){
    reRenderCurrentTheme();
  }, 120);
}

function regionSearch(){
  // 테마 페이지의 잔존 #regionInputSearch onkeyup 호출 시 ReferenceError 방지
}

function closeRegionSearch(){
  $("#regionSearchCard").stop(true, false).animate({
    opacity: 0.0,
    top: '-150px'
  }, 300, 'easeInQuad');
  $("#closeRegionSearch_floating").stop(true, false).animate({
    opacity: 0.0,
    right: '-200px'
  }, 300, 'easeInQuad');
  $('#regionInputSearch').val("");
  if (typeof regionSearch === "function") {
    regionSearch();
  }
}
