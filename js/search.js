/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-13: resolve chart/search bugs, guard CDN/SDK init, add local jQuery fallback and inline notices
 */
function shortRegionName(rName){
  split_rName = rName.split(" ")
  if(split_rName[1] == "성남시" || split_rName[1] == "안양시" || split_rName[1] == "안산시" || split_rName[1] == "고양시" || split_rName[1] == "수원시" || split_rName[1] == "용인시"
  || split_rName[1] == "청주시" || split_rName[1] == "전주시" | split_rName[1] == "포항시" || split_rName[1] == "창원시" || split_rName[1] == "천안시"){
    return split_rName[1] + " " + split_rName[2]
  }
  else if(split_rName[1] == "세종시"){
    return split_rName[1]
  }
  else if(split_rName[0] == "전국"){
    if(selectedSubRegion == "Living_Top300"){
      return "주거 TOP300"
    }
    else if(selectedSubRegion == "Trans_Top300"){
      return "교통 TOP300"        
    }
    else if(selectedSubRegion == "Infra_Top300"){
      return "인프라 TOP300"        
    }
    else if(selectedSubRegion == "Edu_Top300"){
      return "교육 TOP300"        
    }
    else if(selectedSubRegion == "Balanced_Top300"){
      return "균형 TOP300"        
    }
    else{
      return "시군구"
    }
  }
  else {
    return rName      
  }
}

function showSearchBar(){
  if(selectedRegion=="Korea" && selectedSubRegion=="1000000000_Korea" && searchType == "local"){
    $("#unifiedSearchExample").html("예) 강남, 분당, 수지, 해운대");
  }
  else{    
    radioSelected = $('input[name="options"]:checked').val();
    if(radioSelected == "local"){
      $("#unifiedSearchExample").html("예) 서초동, 래미안, 힐스테이트, 주공");
    }
    if(radioSelected == "global"){
      $("#unifiedSearchExample").html("예) 강남 래미안, 래미안 힐스테이트, 주공");
    }
  }

  if(selectedMonth >= 202211){
    showUnifiedSearchBar()
  }
  else{
    if(selectedSubRegion == "1000000000_Korea"){
      showRegionSearchBar()
    }
    else{
      showAptSearchBar()
    }
  }
}
  function showAptSearchBar(){    
    //$("#searchCard").slideDown();    
    $("#searchCard").stop(true, false).animate({
      opacity: 1.0,
      top: '0'
    }, 400, 'easeOutQuad'
    );
    $("#closeSearch_floating").stop(true, false).animate({
      opacity: 1.0,
      right: '5'
    }, 700, 'easeOutQuad'
    );

    $('#inputSearch').focus();

    var searchNotice = "'" + $('#sido option:selected').text() + " " + $('#gungu option:selected').text() + "' 내에서 검색합니다"
    $('#searchNotice').html(searchNotice)
  }
  function closeSearch(){    
    $("#searchCard").stop(true, false).animate({
      opacity: 0.0,
      top: '-150px'
    }, 400, 'easeInQuad'
    );
    $("#closeSearch_floating").stop(true, false).animate({
      opacity: 0.0,
      right: '-200px'
    }, 400, 'easeInQuad'
    );
    $('#inputSearch').val("")

    if(selectedSubRegion == "Living_Top300" || selectedSubRegion == "Trans_Top300"  || selectedSubRegion == "Infra_Top300" || selectedSubRegion == "Edu_Top300" || selectedSubRegion == "Balanced_Top300"){
      topAptSearch()
    }
    else{
      aptSearch()
    }   
  }
  
  var input = ""
  function checkPrice(last_sales){    
    if(minValue == 0 && maxValue == 60){
      return true
    }
    else if(last_sales >= minValue/2*10000 && last_sales <= maxValue/2*10000){
      return true
    }
    else{
      return false
    }
  }

  function aptSearch(){
    if(selectedSubRegion == "Living_Top300" || selectedSubRegion == "Trans_Top300"  || selectedSubRegion == "Infra_Top300" || selectedSubRegion == "Edu_Top300" || selectedSubRegion == "Balanced_Top300"){
      topAptSearch()
    }
    else{
      // 기존 DOM에 로드된 좋아요 카운트를 스냅샷해 정렬/검색 재렌더 시에도 좋아요 수와 liked 상태를 즉시 유지한다.
      var prevLikeMap = Object.create(null);
      var hadLikeSnapshot = false;
      var likeNodes = document.querySelectorAll("[id^='complex_like_num_']");
      for (var ln = 0; ln < likeNodes.length; ln++) {
        var codeKey = likeNodes[ln].id.replace("complex_like_num_", "");
        var likeVal = parseInt(likeNodes[ln].textContent, 10) || 0;
        prevLikeMap[codeKey] = likeVal;
        if (likeVal > 0) hadLikeSnapshot = true;
      }

      $('#dataList').html("");
      window.__rrDongSortedByLikes = false;
      if(selectedMonth >= 202211){
        input = $('#inputUnifiedSearch').val() || "";
      }
      else{
        input = $('#inputSearch').val() || "";
      }

      //광고정보표시
      if (typeof show_partnership === "function") {
        try { show_partnership(); } catch (e) {}
      }

      //동 셀렉터 복원 (app_main_lang.js와 동일 규격)
      var isEnMode = (typeof isEn !== "undefined" && isEn);
      $("#dataList").append("<div class='dong_selector'><div id='dong_list'></div></div>");

      var devide_num = 4;
      var dong_cell_width_tunning = 10;
      if(window.innerWidth < 1024){
        if (isEnMode) {
          devide_num = 3;
          dong_cell_width_tunning = 0;
        }
        dong_cell_width = (window.innerWidth / devide_num) * (7 / 8);
        btn_width = (dong_cell_width - dong_cell_width_tunning) + "px";
      }
      else{
        dong_cell_width = isEnMode ? 130 : 90;
        btn_width = isEnMode ? 120 : 90;
      }

      var columns = "repeat(" + dongDB.length + ", " + dong_cell_width + "px)";
      $("#dong_list").css({"grid-template-columns" : columns});

      var dongListParts = [];
      var dongIndexMap = Object.create(null);
      for (var dongIndex = 0 ; dongIndex < dongDB.length ; dongIndex++){
        selection_id = 'dong_' + dongDB[dongIndex][1];
        var rawDongLabel = dongDB[dongIndex][0];
        if (dongIndex >= 2) {
          dongIndexMap[rawDongLabel] = dongDB[dongIndex][1];
        }
        var shownDongLabel = (isEnMode && dongIndex > 1) ? String(rawDongLabel).split("-")[0] : rawDongLabel;
        dongListParts.push("<div><input type='radio' class='btnRadio_tab' name='dong_select' autocomplete='off' id=" + selection_id + " onClick='dong_filter(this)'><label class='btn btn-outline-danger' id='dong_select_" + dongDB[dongIndex][1] + "' for='" + selection_id + "'>#" + shownDongLabel + "</label></div>");
      }
      $("#dong_list").html(dongListParts.join(""));
      $("#dong_0").prop('checked', true);

      selector_width = $(".dong_selector").width();
      inner_width = dong_cell_width * dongDB.length;

      if(isMobile){
        $(".dong_selector").css({'height':'37px'});
        $(".btnRadio_tab+label").css({"width" : btn_width});
      }
      else{
        $(".btnRadio_tab+label").css({"width" : btn_width});
        if(selector_width < inner_width){
          $(".dong_selector").css({'height':'50px'});
        }
        else{
          $(".dong_selector").css({'height':'37px'});
        }
      }

      if(sortSelection == "sortDefault"){
        sortData = aptData;
      }

      internalSearching = [];
      var listHtmlParts = [];
      var renderedCardCount = 0;
      var reportBannerInserted = false;
      var hasReportBanner = (typeof report_banner_html !== "undefined" && report_banner_html);
      var DONG_PROVINCES_WITH_GU = { "경기도": 1, "충청남도": 1, "충청북도": 1, "전북도": 1, "전라북도": 1, "경상북도": 1, "경상남도": 1 };
      var DONG_CITIES_WITH_GU = {
        "고양시": 1, "안양시": 1, "안산시": 1, "수원시": 1, "용인시": 1, "성남시": 1, "부천시": 1,
        "화성시": 1, "천안시": 1, "청주시": 1, "전주시": 1, "포항시": 1, "창원시": 1
      };

      var str_years = typeof tSafe === "function" ? tSafe("ui.report.years_suffix", "년차") : "년차";
      var str_reconstruction = typeof tSafe === "function" ? tSafe("ui.report.reconstruction", "재건축") : "재건축";
      var str_pre_sale = typeof tSafe === "function" ? tSafe("ui.report.presale", "분양권") : "분양권";
      var str_pre_sale_planned = typeof tSafe === "function" ? tSafe("ui.report.presale_scheduled", "분양예정") : "분양예정";
      var str_expected = typeof tSafe === "function" ? tSafe("ui.report.presale_expected", "예정") : "예정";
      var str_unknown_house_num = typeof tSafe === "function" ? tSafe("ui.report.unknown_house_num", "세대수 미정") : "세대수 미정";
      var str_no_sales_info = typeof tSafe === "function" ? tSafe("ui.report.no_sales_info", "거래 정보 없음") : "거래 정보 없음";
      var str_house_num = typeof tSafe === "function" ? tSafe("ui.report.house_num_unit", "세대") : "세대";

      var sortName = "";
      if (sortSelection == "sortDefault"){ sortName = "균형잡힌"; }
      if (sortSelection == "sortLiving"){ sortName = "주거우선"; }
      if (sortSelection == "sortTrans"){ sortName = "교통우선"; }
      if (sortSelection == "sortInfra"){ sortName = "인프라우선"; }
      if (sortSelection == "sortEdu"){ sortName = "교육우선"; }
      if (sortSelection == "sortCustom"){ sortName = "커스텀"; }
      if(rearrangeAPTSelection == "rearrangePrice"){ sortName = "실거래가"; }
      if(rearrangeAPTSelection == "rearrangeNew"){ sortName = "신축순"; }
      if(rearrangeAPTSelection == "rearrangeHouse"){ sortName = "세대수순"; }

      var showSortTag = (sortSelection != "sortDefault") || (rearrangeAPTSelection != "rearrangeScore" && rearrangeAPTSelection != "rearrangeRank");

      for(var i = 0 ; i < sortData.data.length ; i++){
            var row = sortData.data[i];
            var aptName = row["아파트명"];
            var aptName_en = row["APT_Name_EN"] || aptName;
            var searchCode = row["검색코드"];
            var lawAddr = String(row["법정동주소"] || "");
            var roadAddr = String(row["도로명주소"] || "");
            var lawAddrEn = String(row["Law_Addr_EN"] || "");
            var roadAddrEn = String(row["Road_Addr_EN"] || "");
            var searchName = aptName + " " + lawAddr + " " + (row["매매타입"] || "");

            internalSearching[i] = {"아파트명" : aptName, "법정동주소": lawAddr, "검색코드": searchCode};

            if(searchName.indexOf(input) >= 0){
              var apt_type = row["매매타입"];
              var aptValue = Math.round(row["가치 총점"] * 100) / 100;
              var house_num = row["세대수"];
              var last_sales = String(row["last_sales"] || "1800-01-01,0,").split(",");
              var last_sales_date = last_sales[0].toString();
              var last_sales_price = last_sales[1].toString();
              var last_sales_area = last_sales[2] || "";
              last_sales_date_short = last_sales_date.substr(2);

              complex_grade = setGrade(aptValue);

              if(checkPrice(last_sales[1])){
                var split_addr = lawAddr.split(" ");
                var split_addr_en = lawAddrEn ? lawAddrEn.split(" ") : [];
                var useThirdIdx = !!(DONG_PROVINCES_WITH_GU[split_addr[0]] && DONG_CITIES_WITH_GU[split_addr[1]]);
                var idxPos = useThirdIdx ? 3 : 2;
                var compareDong = isEnMode ? (split_addr_en[idxPos] || split_addr[idxPos] || "") : (split_addr[idxPos] || "");
                var dongIdx = dongIndexMap[compareDong];
                var dongClass = dongIdx !== undefined ? "dong_" + dongIdx : "dong_0";
                var likeCnt = prevLikeMap[searchCode] || 0;
                var likedClass = likeCnt > 0 ? " liked" : "";
                var likeColor = likeCnt > 0 ? "#E43B46" : "#999";

                var addon_html = "<div class='listBox2 " + dongClass + likedClass + "' id='aptSelect_" + searchCode + "' onClick='showDetail(" + i + ")' value=" + i + ">";

                addon_html += "<div class='rank_content'>";
                addon_html += "<div class='ranksame'>RANK</div>";
                addon_html += "<div class='rank'>" + complex_grade + "</div>";
                if (showSortTag && sortName) {
                  addon_html += "<div class='ranksame' style='color:gray'>(" + sortName + ")</div>";
                }
                addon_html += "</div>";

                addon_html += "<div class='content'>";
                var shownName = isEnMode ? aptName_en : aptName;
                var str_expected_month = String(row["준공년월"] || "").substr(0, 7);
                if (isEnMode) {
                  var dExp = new Date(row["준공년월"]);
                  if (!isNaN(dExp.getTime())) {
                    str_expected_month = dExp.toLocaleDateString("en-US", { year: "numeric", month: "short" });
                  }
                }
                addon_html += "<div class='apt_name'>" + shownName;
                if(Number(selectedMonth) > 202203){
                  if(apt_type == "아파트"){
                    addon_html += "<span class='aptYear'> (" + row["준공년차"] + str_years + ")</span></div>";
                  }
                  else if(apt_type == "재건축"){
                    addon_html += "<span class='aptYear'> (" + row["준공년차"] + str_years + ", " + str_reconstruction + ")</span></div>";
                  }
                  else if(apt_type == "분양권"){
                    addon_html += "<span class='aptYear'> (" + str_pre_sale + ", " + str_expected_month + " " + str_expected + ")</span></div>";
                  }
                  else if(apt_type == "분양(예정)"){
                    addon_html += "<span class='aptYear'> (" + str_pre_sale_planned + ")</span></div>";
                  }
                  else{
                    addon_html += "</div>";
                  }
                }
                else{
                  addon_html += "<span class='aptYear'> (" + row["준공년차"] + str_years + ")</span></div>";
                }

                var str_last_sales_price = Math.round(last_sales_price / 100) / 100 + "억";
                var str_last_sales_date = last_sales_date_short;
                var shownArea = last_sales_area;
                if (isEnMode) {
                  shownArea = last_sales_area.replace("평", "py");
                  if (typeof exchange_rate !== "undefined" && exchange_rate) {
                    str_last_sales_price = (Math.round((last_sales_price * exchange_rate) / 10000) / 100) + "M$";
                  }
                  var dSale = new Date(last_sales_date);
                  if (!isNaN(dSale.getTime())) {
                    str_last_sales_date = dSale.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
                  }
                }

                if(house_num == null){
                  addon_html += "<div class='apt_info'>" + str_unknown_house_num + " / <span class='aptPrice'>" + str_no_sales_info + "</span></div>";
                }
                else{
                  if(last_sales_date == "1800-01-01"){
                    addon_html += "<div class='apt_info'><span class='aptNum'>" + house_num.toLocaleString() + str_house_num + "</span> / <span class='aptPrice'>" + str_no_sales_info + "</span></div>";
                  }
                  else{
                    addon_html += "<div class='apt_info'><span class='aptNum'>"+ house_num.toLocaleString() + str_house_num + "</span> / <span class='aptPrice'>" + str_last_sales_price + ", " + shownArea + ", " + str_last_sales_date + "</span></div>";
                  }
                }

                var shownAddress = (Number(selectedMonth) > 202203 && (apt_type == "분양권" || apt_type == "분양(예정)"))
                  ? (isEnMode ? (lawAddrEn || lawAddr) : lawAddr)
                  : (isEnMode ? (roadAddrEn || lawAddrEn || lawAddr) : lawAddr);
                addon_html += "<div class='apt_address'>" + shownAddress + "</div>";
                addon_html += "</div>";

                addon_html += "<div class='value_score'>"
                  + "<div class='complex_list_like' id='complex_" + searchCode + "' style='color:" + likeColor + "'>"
                  + "<div><i class='fa-solid fa-thumbs-up'></i></div>"
                  + "<div id='complex_like_num_" + searchCode + "'>" + likeCnt + "</div>"
                  + "</div>"
                  + "</div>";
                addon_html += "</div>";

                listHtmlParts.push(addon_html);
                renderedCardCount++;
                if (renderedCardCount === 3 && hasReportBanner) {
                  listHtmlParts.push(report_banner_html);
                  reportBannerInserted = true;
                }
              }
            }
          }

          if (!reportBannerInserted && hasReportBanner) {
            listHtmlParts.push(report_banner_html);
          }
          listHtmlParts.push("<div id='blank_list' style='height: 3em'></div>");
          $('#dataList').append(listHtmlParts.join(""));

          if(rearrangeAPTSelection == "rearrangePrice" || !(minValue == 0 && maxValue == 60)){
            $(".aptPrice").css({'color': '#fe4040', 'font-weight': '600'});
          }
          if(rearrangeAPTSelection == "rearrangeNew"){
            $(".aptYear").css({'color': '#fe4040', 'font-weight': '600'});
          }
          if(rearrangeAPTSelection == "rearrangeHouse"){
            $(".aptNum").css({'color': '#fe4040', 'font-weight': '600'});
          }

          if (!hadLikeSnapshot && typeof complex_list_like_status === "function") {
            try { complex_list_like_status(); } catch (e) {}
          }

          var wrapperEl = document.getElementById("dataList_wrapper");
          if (wrapperEl) wrapperEl.scrollTop = 0;
          $('html').scrollTop(0);
        }
  }

  function topAptSearch(){
    //$('#dataList').html("");
    $('#searchingBox').html("");
    
    if(selectedMonth >= 202211){
      input = $('#inputUnifiedSearch').val()
    }
    else{
      input = $('#regionInputSearch').val()
    }
    regionInput = $('#inputUnifiedSearch').val()

    if(regionInput.length >= 1){    
      for(var i = 0 ; i < sortData.data.length ; i++){
        var aptName = sortData.data[i]["아파트명"]
        var aptAddress2 = sortData.data[i]["법정동주소"]
        var rank = sortData.data[i]["rank"].toFixed()
        var searchName = sortData.data[i]["아파트명"] + " " + sortData.data[i]["법정동주소"]       

        if(searchName.indexOf(input) >= 0){
            var addon_html = "<div class='listBox' id='myModal' onClick='showTopDetail(" + i + ")'>";

            addon_html += "<div class='rank_content'>"
            addon_html += "<div class='ranksame'> TOP </div>"
            addon_html += "<div class='rank'><strong>" + rank + "</strong></div>";
            addon_html += "</div>"
            
            addon_html += "<div class='content'>";
            addon_html += "<div class='searched_region_name'>" + aptName + "</div>";
            addon_html += "<div class='searched_apt_info'>" + aptAddress2 + "</div>";
            addon_html += "</div>"

            //$('#dataList').append(addon_html);
            $('#searchingBox').append(addon_html);
            $('#searchingBox').show()
          }            
        }
        $('#searchingBox').append("<div style='height: 1.5em'></div>");

        $(".searched_region_name:contains('" + regionInput + "')").each(function(){
          var regex = new RegExp(regionInput, 'gi')
          $(this).html( $(this).text().replace(regex, "<span class='colorTxt'>"+regionInput+"</span>") );
        })
        $(".searched_apt_info:contains('" + regionInput + "')").each(function(){
          var regex2 = new RegExp(regionInput, 'gi')
          $(this).html( $(this).text().replace(regex2, "<span class='colorTxt'>"+regionInput+"</span>") );
        })
      }
      $('html').scrollTop(0)
  }

  function showRegionSearchBar(){     
    $("#regionSearchCard").stop(true, false).animate({
      opacity: 1.0,
      top: '0'
    }, 400, 'easeOutQuad'
    );
    $("#closeRegionSearch_floating").stop(true, false).animate({
      opacity: 1.0,
      right: '5'
    }, 700, 'easeOutQuad'
    );

    $('#regionInputSearch').focus();    
  }
  function closeRegionSearch(){    
    $("#regionSearchCard").stop(true, false).animate({
      opacity: 0.0,
      top: '-150px'
    }, 400, 'easeInQuad'
    );
    $("#closeRegionSearch_floating").stop(true, false).animate({
      opacity: 0.0,
      right: '-200px'
    }, 400, 'easeInQuad'
    );
    $('#regionInputSearch').val("")    
    regionSearch()
  }

  var regionInput = ""
  function regionSearch(){
    //$('#dataList').html("");
    $('#searchingBox').html("");
    
    if(selectedMonth >= 202211){
      input = $('#inputUnifiedSearch').val()
    }
    else{
      input = $('#regionInputSearch').val()
    }
    regionInput = $('#inputUnifiedSearch').val() || ""
    if(regionInput.length >= 1 && typeof regSortData !== "undefined" && regSortData && Array.isArray(regSortData.data)){
      var regionCount = regSortData.data.length;
      for(var i = 0 ; i < regionCount ; i++){
        var row = regSortData.data[i];
        var searchName = row && row["시도"] ? String(row["시도"]) : "";
        if (!searchName) continue;

        if(searchName.indexOf(input) >= 0){
          //var addon_html = "<div class='searchedListBox' onClick='searchingUpdate(\"" + code + "\",\"" + sido + "\",\"" + gungu + "\")'>";
          var addon_html = "<div class='searchedListBox' onClick='showRegionDetail(" + i + ")'>";
          addon_html += "<div class='searched_region_name'><br>" + searchName + "<br></div>"
          addon_html += "</div>"

          //$('#dataList').append(addon_html);
          $('#searchingBox').append(addon_html);
          $('#searchingBox').show()
        }

        $(".searched_region_name:contains('" + regionInput + "')").each(function(){
          var regex = new RegExp(regionInput, 'gi')
          $(this).html( $(this).text().replace(regex, "<span class='colorTxt'>"+regionInput+"</span>") );
        })
        $(".searched_region_info:contains('" + regionInput + "')").each(function(){
          var regex2 = new RegExp(regionInput, 'gi')
          $(this).html( $(this).text().replace(regex2, "<span class='colorTxt'>"+regionInput+"</span>") );
        })

        if(rearrangeRegionSelection == "rearrangeRegionPop"){            
          $(".regionPop").css({'color': '#fe4040', 'font-weight': '600'})
        }
        if(rearrangeRegionSelection == "rearrangeRegionPopUpDown"){
          $(".regionPopUp").css({'color': '#fe4040', 'font-weight': '600'})
          $(".regionPopDown").css({'color': 'blue', 'font-weight': '600'})
        }
        if(rearrangeRegionSelection == "rearrangeRegionJob"){
          $(".regionJob").css({'color': '#fe4040', 'font-weight': '600'})
        }
        if(rearrangeRegionSelection == "rearrangeRegionIncome"){
          $(".regionIncome").css({'color': '#fe4040', 'font-weight': '600'})
        }        
      }
    }
    $('html').scrollTop(0)
  }