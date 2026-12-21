var rearrangeAPTSelection = "rearrangeScore"
var rearrangeRegionSelection = "rearrangeRegionScore"

var rearrange_on = false;

function showRearrangeBar(){
  rearrange_on = true
  if(selectedRegion == "Korea"){
    showRegionRearrangeBar()
  }
  else{
    showAPTRearrangeBar()
  }
}

  function showAPTRearrangeBar(){
    if(sortSelection != "sortDefault"){
      $("#rearrangeRank").prop("disabled", true)    
      applySorting()      
    }
    else{
      $("#rearrangeRank").prop("disabled", false)
    }
    
    $(".btn-outline-danger").css('font-size', '0.85em')
    $(".btn-outline-danger").css('padding', '6px, 4px, 6px, 4px')
    $(".btn-outline-danger").css('border', '1px solid white')
    $('.rearrangeArea').css('grid-template-rows', '2.2em 2.2em')
    $('.rearrangeArea').css('padding-top', '5px')     

    $("#rearrangeCard").stop(true, false).animate({
      opacity: 1.0,
      top: '0'
    }, 400, 'easeOutQuad'
    );
    $("#closeRearrange_floating").stop(true, false).animate({
      opacity: 1.0,
      right: '5'
    }, 700, 'easeOutQuad'
    );
    var rearrangeAPTNotice = "'" + $('#sido option:selected').text() + " " + $('#gungu option:selected').text() + "' 내에서 정렬합니다"
    $('#rearrangeNotice').html(rearrangeAPTNotice)
  }

  function closeRearrange(){
    $("#rearrangeCard").stop(true, false).animate({
      opacity: 0.0,
      top: '-150px'
    }, 400, 'easeInQuad'
    );
    $("#closeRearrange_floating").stop(true, false).animate({
      opacity: 0.0,
      right: '-200px'
    }, 400, 'easeInQuad'
    );

    rearrangeAPTSelection = "rearrangeScore"
    //$(".aptPrice").css({'color': 'rgb(85, 85, 85)', 'font-weight': '400'})
    //$(".aptYear").css({'color': 'gray', 'font-weight': '400'})
    //$(".aptNum").css({'color': 'rgb(85, 85, 85)', 'font-weight': '400'})
    //updateRegion()
    //applySorting()
  }

  function showRegionRearrangeBar(){
    $(".btn-outline-danger").css('font-size', '0.85em')    
    $(".btn-outline-danger").css('padding', '1px, 1px, 1px, 1px')
    $(".btn-outline-danger").css('border', '1px solid white')
    $('.rearrangeArea').css('grid-template-rows', '2em 2em')
    $('.rearrangeArea').css('padding-top', '3px')
    $('#rearrangeRegionScore').prop("checked", true)

    $("#rearrangeRegionCard").stop(true, false).animate({
      opacity: 1.0,
      top: '0'
    }, 400, 'easeOutQuad'
    );
    $("#closeRegionRearrange_floating").stop(true, false).animate({
      opacity: 1.0,
      right: '5'
    }, 700, 'easeOutQuad'
    );
    var rearrangeRegionNotice = "전국 시군구 내에서 정렬합니다"
    $('#rearrangeRegionNotice').html(rearrangeRegionNotice)
  }

  function closeRegionRearrange(){    
    $("#rearrangeRegionCard").stop(true, false).animate({
      opacity: 0.0,
      top: '-150px'
    }, 400, 'easeInQuad'
    );
    $("#closeRegionRearrange_floating").stop(true, false).animate({
      opacity: 0.0,
      right: '-200px'
    }, 400, 'easeInQuad'
    );

    rearrangeRegionSelection = "rearrangeRegionScore"    
    updateRegion()
  }  

  function rearrangeAPTList(e){
    rearrangeAPTSelection = e.id    

    if(rearrangeAPTSelection == "rearrangeScore"){
      key = "가치 총점"
      type = "desc"      
    }    
    if(rearrangeAPTSelection == "rearrangeRank"){
      key = "rank_gap"
      type = "desc"
    }
    if(rearrangeAPTSelection == "rearrangePrice"){
      key = "매매실거래가"
      type = "desc"      
    }
    if(rearrangeAPTSelection == "rearrangeNew"){      
      key = "준공년차"
      type = "asc"
    }
    if(rearrangeAPTSelection == "rearrangeHouse"){      
      key="세대수" 
      type = "desc"       
    }

    if(sortSelection != "sortDefault" && typeof sortData !== "undefined" && sortData && Array.isArray(sortData.data)){
      data = sortData.data
    }
    else if(typeof aptData !== "undefined" && aptData && Array.isArray(aptData.data)){
      data = aptData.data
    }
    else{
      return;
    }

    var sortJSON = function(data, key, type) {
      if (!Array.isArray(data)) return [];
      if (type == undefined) {
        type = "desc";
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
    if (typeof sortData !== "undefined" && sortData) {
      sortData.data = sortJSON(data, key, type)
    }
    if (typeof aptSearch === "function") aptSearch()       
  }

  function rearrangeRegionList(e){
    rearrangeRegionSelection = e.id    

    if(rearrangeRegionSelection == "rearrangeRegionScore"){
      key = "가치 총점"
      type = "desc"      
    }    
    if(rearrangeRegionSelection == "rearrangeRegionRank"){
      key = "rank_gap"
      type = "desc"
    }
    if(rearrangeRegionSelection == "rearrangeRegionPop"){
      key = "인구수"
      type = "desc"      
    }
    if(rearrangeRegionSelection == "rearrangeRegionPopUpDown"){
      key = "인구증감"
      type = "desc"      
    }
    if(rearrangeRegionSelection == "rearrangeRegionJob"){
      key = "일자리"
      type = "desc"      
    }
    if(rearrangeRegionSelection == "rearrangeRegionIncome"){      
      key = "소득수준"
      type = "desc"
    }

    data = regData.data
    var sortJSON = function(data, key, type) {
      if (type == undefined) {
        type = "desc";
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
    regSortData.data = sortJSON(data, key, type)
    regionSearch()       
  }