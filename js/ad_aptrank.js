/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-09: R2 cache architecture, immutable per-pyeong filter, area presets, and modal stability
 */
/*
 * [RealRankus 업데이트 이력 (2026-12-09)]
 * - 2026-12-09: load_parrtnership 비동기 전환에 맞춰 show_partnership()에 partData 미로드 방어 코드 추가
 */
var part_default = 
"<div class='partBox' style='border-radius: 8px; background-color: #eee;' onClick=\"goMap('https://forms.gle/7d9Am6RzXfBAsa6e7')\">"
    + "<div id='partDefaultText'>"
        + "<div id='partSub1' style='text-align:center;'>리얼랭커스 광고 문의</div>"
        + "<div id='partTitle' style='text-align:center;'>리얼랭커스의 파트너가 되어 주세요! (광고, 제휴)</div>"
        //+ "<div id='partTitle' style='text-align:center;'>30일 무료 파트너쉽 신청 진행 중! (~2/24일 까지)</div>"
        + "<div id='partInfo' style='text-align:center;'>클릭하면 파트너쉽 신청 양식으로 연결됩니다.</div>"
    + "</div>"
+ "</div>"


var part_info =
"<div class='partBox' id='partSelect'>"
    + "<div id='partContent'>"
        + "<div id='partText'>"
                + "<div id='partSub1'></div>"
                + "<div id='partTitle'></div>"
                + "<div id='partInfo'></div>"
            + "</div>"
            + "<div id='partImage'>"
            + "</div>"
        + "</div>"
    + "</div>"

var part_biz =
"<div class='partBox' id='partSelect'></div>"

var part_pop =
"<div class='partBox' data-bs-toggle='modal' data-bs-target='#toggleModal1' id='partSelect' onClick='showPART()'>"
+ "<div id='partContent'>"
    + "<div id='partText'>"
            + "<div id='partSub1'></div>"
            + "<div id='partTitle'></div>"
            + "<div id='partInfo'></div>"
        + "</div>"
        + "<div id='partImage'>"
        + "</div>"
    + "</div>"
+ "</div>" 

var part_static_pop =
    "<div class='partBox' data-bs-toggle='modal' data-bs-target='#toggleModal1' id='partSelect' onClick='showStaticPART(part_selection)'>"
    + "<div id='partContent'>"
        + "<div id='partText'>"
                + "<div id='partSub1'></div>"
                + "<div id='partTitle'></div>"
                + "<div id='partInfo'></div>"
            + "</div>"
            + "<div id='partImage'>"
            + "</div>"
        + "</div>"
    + "</div>" 

var part_static_pop2 =
    "<div class='partBox' data-bs-toggle='modal' data-bs-target='#toggleModal1' id='partSelect' onClick='showStaticPART2(part_selection)'>"
    + "<div id='partContent'>"
        + "<div id='partText'>"
                + "<div id='partSub1'></div>"
                + "<div id='partTitle'></div>"
                + "<div id='partInfo'></div>"
            + "</div>"
            + "<div id='partImage'>"
            + "</div>"
        + "</div>"        
    + "</div>" 

function callNumber(num){
    window.location.href = "tel:" + num
}

function sendMessage(device, num){    
    window.location.href = 'sms:' + num + (device == 'ios' ? '&' : '?') + 'body='+ encodeURIComponent("리얼랭커스를 통해 연락 드립니다.");
}

function goMap(url){
    if(checkMobile() == "ios"){
    window.location.href = url
    }
    else{
    window.open(url)
    }    
}

function _rrBuildBlogBriefingPartData(metaJson) {
    var list = [];
    if (metaJson && metaJson.posts && typeof metaJson.posts === 'object') {
        Object.keys(metaJson.posts).forEach(function (slug) {
            var item = metaJson.posts[slug];
            if (!item || !item.title) return;
            list.push({ slug: slug, title: String(item.title), date: String(item.date || '') });
        });
    } else if (metaJson && Array.isArray(metaJson.recent)) {
        metaJson.recent.forEach(function (item) {
            if (!item || !item.slug || !item.title) return;
            list.push({ slug: String(item.slug), title: String(item.title), date: String(item.date || '') });
        });
    }
    list.sort(function (a, b) {
        var dc = b.date.localeCompare(a.date);
        if (dc !== 0) return dc;
        var aId = Number((a.slug.match(/(\d+)$/) || [0, 0])[1]) || 0;
        var bId = Number((b.slug.match(/(\d+)$/) || [0, 0])[1]) || 0;
        return bId - aId;
    });
    var top20 = list.slice(0, 20);
    return {
        data: top20.map(function (p, idx) {
            var dm = p.date.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
            var subTitle = dm ? (dm[1] + '년 ' + Number(dm[2]) + '월 ' + Number(dm[3]) + '일 브리핑') : '리얼랭커스 브리핑';
            return {
                index: idx + 1,
                request_type: 'Direct',
                shop_name: '리얼랭커스',
                owner: '리얼랭커스',
                main_title: p.title,
                sub_title: subTitle,
                sub_comment: '리얼랭커스 브리핑',
                cellphone: '1012345678',
                phone: '1012345678',
                start_date: '2023-02-05',
                end_date: '2099-12-31',
                icon: 'icon_apt_rank.png',
                homepage: 'https://blog.realrankus.com/posts/' + encodeURIComponent(p.slug) + '/'
            };
        })
    };
}

function _rrApplyPartnershipJson(part_json) {
    partData = part_json;
    part_detail = partData && Array.isArray(partData.data) ? partData.data : [];
    if (part_detail.length === 0) return;
    part_selection = Math.floor(Math.random() * part_detail.length);

    part_title = part_detail[part_selection]['shop_name'];
    part_type = part_detail[part_selection]['request_type'];
    part_main_title = part_detail[part_selection]['main_title'];
    sub_title = part_detail[part_selection]['sub_title'];
    sub_comment = part_detail[part_selection]['sub_comment'];
    cell_num = "0" + part_detail[part_selection]['cellphone'];
    phone_num = "0" + part_detail[part_selection]['phone'];
    cell_num_with_pyphen = typeof cell_num.phoneNoRep === 'function' ? cell_num.phoneNoRep() : cell_num;
    phone_num_with_pyphen = typeof phone_num.phoneNoRep === 'function' ? phone_num.phoneNoRep() : phone_num;
    img_url = part_detail[part_selection]['icon'];
    part_sDate = part_detail[part_selection]['start_date'];
    part_sDate_Num = Number(String(part_sDate || '2023-02-05').replace(/-/gi, ""));
    part_eDate = part_detail[part_selection]['end_date'];
    part_eDate_Num = Number(String(part_eDate || '2099-12-31').replace(/-/gi, ""));
    page_url = part_detail[part_selection]['homepage'];

    if (document.querySelector('#dataList') && document.querySelector('#dataList').children.length > 0 && !document.querySelector('#dataList > .partBox')) {
        try {
            show_partnership();
            $('#dataList > .partBox').prependTo('#dataList');
        } catch (e) {}
    }
}

function load_parrtnership(region){
    var blogMetaUrl = "https://blog.realrankus.com/posts-meta.json";
    var fallbackUrl = "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev/ad/1000000000_Korea_ad.json" + (typeof update_ver !== 'undefined' ? update_ver : '');
    $.getJSON(blogMetaUrl)
        .done(function (metaJson) {
            var built = _rrBuildBlogBriefingPartData(metaJson);
            if (built.data.length > 0) {
                _rrApplyPartnershipJson(built);
            } else {
                $.getJSON(fallbackUrl, _rrApplyPartnershipJson);
            }
        })
        .fail(function () {
            $.getJSON(fallbackUrl, _rrApplyPartnershipJson);
        });
}

function show_partnership(){
 //광고정보 표시영역
 if (typeof partData === 'undefined' || !partData || !Array.isArray(partData.data) || partData.data.length === 0) return;
 if(partData.data.length > 0 && (today_num >= part_sDate_Num && today_num <= part_eDate_Num) ){
    gtag('event','파트너쉽노출', { 'event_category' : 'View_Partnership', 'event_label' : "리얼랭커스," + today_str + "," + part_title + ",뷰,파트너쉽"});
    if(part_type == 'Direct'){
      $('#dataList').append(part_info);
      $('.partBox').click(function(){
        var ad_click_date = new Date();
        gtag('event','파트너쉽선택', { 'event_category' : 'Click_Partnership', 'event_label' : "리얼랭커스," + today_str + "," + part_title + ",클릭,파트너쉽"});
        if(checkMobile() == "ios"){
          window.location.href = page_url
        }
        else{
          window.open(page_url)
        }              
      })
    }
    if(part_type == 'Pop'){
      $('#dataList').append(part_pop);
    }
    if(part_type == 'Static_Pop'){
      $('#dataList').append(part_static_pop);
    }
    if(part_type == 'Static_Pop2'){
      $('#dataList').append(part_static_pop2);
    }    
    
    var _subMatch = String(sub_title || '').match(/(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일?/);
    var _subLabel = _subMatch
      ? ((String(sub_comment || '리얼랭커스 브리핑').trim() || '리얼랭커스 브리핑') + ' | ' + _subMatch[1] + '년 ' + Number(_subMatch[2]) + '월 ' + Number(_subMatch[3]) + '일')
      : sub_title;
    $('#partSub1').html(_subLabel);
    $('#partTitle').html(part_main_title);
    $('#partInfo').remove();

    if(checkMobile() == 'other'){
        if(isEn){
            $('#partImage').html("<img src='../ad/image/" + img_url + "' height='70px' style='border-radius: 10px;'>")
        }
        else{
            $('#partImage').html("<img src='./ad/image/" + img_url + "' height='70px' style='border-radius: 10px;'>")
        }      
    }
    else{
        if(isEn){
            $('#partImage').html("<img src='../ad/image/" + img_url + "' height='58px' style='border-radius: 10px;'>")
        }
        else{
            $('#partImage').html("<img src='./ad/image/" + img_url + "' height='58px' style='border-radius: 10px;'>")
        }
    }
  }
  else{
    $('#dataList').append(part_default);
    $('.partBox').css({'grid-template-columns':'1fr'})
  }
}

function showPART(){
    console.log(partData)
    shop_name = partData.data[0]['shop_name']
    shop_address = partData.data[0]['address']
    shop_owner = partData.data[0]['owner']
    shop_icon = partData.data[0]['icon']
    shop_comment = partData.data[0]['comment']
    shop_comment = shop_comment.replace(/\n/g, '<br>')
    shop_phone = "0" + partData.data[0]['phone']
    shop_phone_with_hyphen = shop_phone.phoneNoRep()
    shop_cell = "0" + partData.data[0]['cellphone']
    shop_cell_with_hyphen = shop_cell.phoneNoRep()
    shop_home = partData.data[0]['homepage']
    shop_x = Number(partData.data[0]['x'])
    shop_y = Number(partData.data[0]['y'])
    shop_map_url = partData.data[0]['map_url']

    titleHtml = "";
    detailHtml = "";
    footerHtml = "";

    //var ad_click_date = new Date();
    //gtag('event','파트너쉽선택', { 'event_category' : 'Click_Partnership', '파트너쉽선택' : shop_name + "\t" + ad_click_date + "\t" + ($('#sido option:selected').text() + " " + $('#gungu option:selected').text())});	
    gtag('event','파트너쉽선택', { 'event_category' : 'Click_Partnership', 'event_label' : "리얼랭커스," + today_str + "," + shop_name + ",클릭,파트너쉽"});
    
    titleHtml += "<div id='part_title'>"        
        titleHtml += "<div id='part_title_sub'>"
            titleHtml += "<div class='popupTitle' style='font-weight: 600; padding-left: 5px; font-size:1em'>" + shop_name + "</div>"
            titleHtml += "<div style='font-size: 0.6em; padding-left: 5px; color:gray; margin-bottom: 5px'>대표 " + shop_owner + "</div>"
            titleHtml += "<div style='font-size: 0.6em; padding-left: 5px; color:gray'>" + shop_address + "</div>"
            titleHtml += "<div style='font-size: 0.6em; padding-left: 6px; padding-top: 3px; font-weight: 600'>" + shop_cell_with_hyphen + " / " + shop_phone_with_hyphen + "</div>"
        titleHtml += "</div>"
        titleHtml +="<div style='text-align:center; align-self:center'><div class='image_wrap'><img src='./ad/image/" + shop_icon + "' height='70px' alt='' style='clip-path: circle(38%)'></div></div>"
    titleHtml += "</div>"    

    detailHtml += "<div class='notice'>" + shop_comment + "</div>"
    if(shop_x != ""){        
        detailHtml += "<hr>"
        detailHtml += "<div id='part_map_wrap' onClick='goMap(shop_map_url)'>"
            detailHtml += "<div id='part_map'></div>"
        detailHtml += "</div>"
    }

    footerHtml += "<div class='modal-footer'>"    
    if ( navigator.platform ) {
        if ( pcDevice.indexOf(navigator.platform.toLowerCase()) < 0 ) {
            footerHtml += " <div id='partBtn1'><button type='button' class='goApt' onClick='callNumber(shop_cell)' style='font-size: 0.85em'><i class='fa-solid fa-phone'></i>" + ' ' + shop_cell_with_hyphen + "</button></div>"
            footerHtml += " <div id='partBtn2'><button type='button' class='goApt' onClick='sendMessage(checkMobile(), shop_cell)' style='font-size: 0.85em'><i class='fa-regular fa-envelope'></i> 문자보내기 </button></div>"            
        } else {}
    }
    if(shop_home != ""){
        footerHtml += " <div id='partBtn3'><button type='button' class='goApt' onClick='goMap(\"" + shop_home + "\")' style='font-size: 0.85em'><i class='fa-solid fa-house'></i> 홈페이지</button></div>"
    }
    else{
        footerHtml += " <div id='partBtn3'><button type='button' class='goApt' style='font-size: 0.85em' disabled><i class='fa-solid fa-house'></i> 홈페이지 준비 중</button></div>"
    }
    
    footerHtml += "</div>"  

    $('#toggleModalLabel').html(titleHtml);
    $('#simulDetail').html(detailHtml);
    $('#toggle1footer').html(footerHtml);

    $('#partBtn3').css({"grid-column" : "span 2"})
    $('.modal-footer').css({"padding-top" : "3px"})

    if ( pcDevice.indexOf(navigator.platform.toLowerCase()) < 0 ) {
	 var w = $(window).width() - 40;	 
    }
    else{
	 var w = 480;	 
    }    
    var h = 200;
	
    var mapOptions = {
        center: new naver.maps.LatLng(shop_x, shop_y),
	    size: new naver.maps.Size(w, h),
        zoom: 16, //지도의 초기 줌 레벨
        zoomControl: false, //줌 컨트롤의 표시 여부
        draggable: false,
        pinchZoom: false,
        scrollWheel: false,
        keyboardShortcuts: false,
        disableDoubleTapZoom: true,
        disableDoubleClickZoom: true,
        disableTwoFingerTapZoom: true,	
    };

    var map = new naver.maps.Map('part_map', mapOptions);    
    
    var marker = new naver.maps.Marker({
        position: new naver.maps.LatLng(shop_x, shop_y),
        map: map
    });
}

function showStaticPART(part_selection){    
    shop_comment = ""
    shop_name = partData.data[part_selection]['shop_name']
    shop_address = partData.data[part_selection]['address']
    shop_owner = partData.data[part_selection]['owner']
    shop_icon = partData.data[part_selection]['icon']
    shop_comment_list = partData.data[part_selection]['comment']
    for(i = 0; i < shop_comment_list.length ; i++){
        shop_comment += shop_comment_list[i]
    }    
    shop_comment = shop_comment.replace(/\n/g, '<br>')
    shop_phone = "0" + partData.data[part_selection]['phone']
    shop_phone_with_hyphen = shop_phone.phoneNoRep()
    shop_cell = "0" + partData.data[part_selection]['cellphone']
    shop_cell_with_hyphen = shop_cell.phoneNoRep()
    shop_home = partData.data[part_selection]['homepage']
    shop_x = Number(partData.data[part_selection]['x'])
    shop_y = Number(partData.data[part_selection]['y'])
    shop_map_url = partData.data[part_selection]['map_url']

    titleHtml = "";
    detailHtml = "";
    footerHtml = "";

    //var ad_click_date = new Date();
    //gtag('event','파트너쉽선택', { 'event_category' : 'Click_Partnership', '파트너쉽선택' : shop_name + "\t" + ad_click_date + "\t" + ($('#sido option:selected').text() + " " + $('#gungu option:selected').text())});	
    gtag('event','파트너쉽선택', { 'event_category' : 'Click_Partnership', 'event_label' : "리얼랭커스," + today_str + "," + shop_name + ",클릭,파트너쉽"});
    
    titleHtml += "<div id='part_static_title'>"        
        titleHtml += "<div id='part_title_sub'>"
            titleHtml += "<div class='popupTitle' style='font-weight: 600; padding-left: 5px; font-size:1em'>" + shop_name + "</div>"
            titleHtml += "<div style='font-size: 0.6em; padding-left: 5px; color:gray'>" + shop_address + "</div>"
            //titleHtml += "<div style='font-size: 0.6em; padding-left: 6px; padding-top: 3px; font-weight: 600'>" + shop_cell_with_hyphen + " / " + shop_phone_with_hyphen + "</div>"
        titleHtml += "</div>"
        titleHtml +="<div style='text-align:center; align-self:center'><div class='image_wrap'><img src='./ad/image/" + shop_icon + "' height='70px' alt='' style='border-radius: 10px;'></div></div>"
    titleHtml += "</div>"    

    detailHtml += "<div class='notice'>" + shop_comment + "</div>"
    if(shop_x != ""){        
        detailHtml += "<hr>"
        detailHtml += "<div id='part_map_wrap' onClick='goMap(shop_map_url)'>"
            detailHtml += "<div id='part_map'></div>"
        detailHtml += "</div>"
    }

    footerHtml += "<div class='modal-footer'>"
    if(shop_home != ""){
        footerHtml += " <div id='partBtn3'><button type='button' class='goApt' onClick='goMap(\"" + shop_home + "\")' style='font-size: 0.85em'><i class='fa-solid fa-pen-to-square'></i> 상담 예약하기</button></div>"
    }
    else{
        footerHtml += " <div id='partBtn3'><button type='button' class='goApt' style='font-size: 0.85em' disabled><i class='fa-solid fa-pen-to-square'></i> 상담 예약하기</button></div>"
    }
    
    footerHtml += "</div>"  

    $('#toggleModalLabel').html(titleHtml);
    $('#simulDetail').html(detailHtml);
    $('#toggle1footer').html(footerHtml);

    $('#partBtn3').css({"grid-column" : "span 2"})
    $('.modal-footer').css({"padding-top" : "3px"})

    if ( pcDevice.indexOf(navigator.platform.toLowerCase()) < 0 ) {
	 var w = $(window).width() - 40;	 
    }
    else{
	 var w = 480;	 
    }    
    var h = 200;
	
    var mapOptions = {
        center: new naver.maps.LatLng(shop_x, shop_y),
	    size: new naver.maps.Size(w, h),
        zoom: 16, //지도의 초기 줌 레벨
        zoomControl: false, //줌 컨트롤의 표시 여부
        draggable: false,
        pinchZoom: false,
        scrollWheel: false,
        keyboardShortcuts: false,
        disableDoubleTapZoom: true,
        disableDoubleClickZoom: true,
        disableTwoFingerTapZoom: true,	
    };

    var map = new naver.maps.Map('part_map', mapOptions);    
    
    var marker = new naver.maps.Marker({
        position: new naver.maps.LatLng(shop_x, shop_y),
        map: map
    });
}

function showStaticPART2(part_selection){    
    shop_comment = ""
    shop_name = partData.data[part_selection]['shop_name']
    shop_address = partData.data[part_selection]['address']
    shop_owner = partData.data[part_selection]['owner']
    shop_icon = partData.data[part_selection]['icon']
    shop_comment_list = partData.data[part_selection]['comment']
    for(i = 0; i < shop_comment_list.length ; i++){
        shop_comment += shop_comment_list[i]
    }    
    shop_comment = shop_comment.replace(/\n/g, '<br>')
    shop_phone = "0" + partData.data[part_selection]['phone']
    shop_phone_with_hyphen = shop_phone.phoneNoRep()
    shop_cell = "0" + partData.data[part_selection]['cellphone']
    shop_cell_with_hyphen = shop_cell.phoneNoRep()
    shop_home = partData.data[part_selection]['homepage']
    shop_x = Number(partData.data[part_selection]['x'])
    shop_y = Number(partData.data[part_selection]['y'])
    shop_map_url = partData.data[part_selection]['map_url']

    titleHtml = "";
    detailHtml = "";
    footerHtml = "";

    //var ad_click_date = new Date();
    //gtag('event','파트너쉽선택', { 'event_category' : 'Click_Partnership', '파트너쉽선택' : shop_name + "\t" + ad_click_date + "\t" + ($('#sido option:selected').text() + " " + $('#gungu option:selected').text())});	
    gtag('event','파트너쉽선택', { 'event_category' : 'Click_Partnership', 'event_label' : "리얼랭커스," + today_str + "," + shop_name + ",클릭,파트너쉽"});
    
    titleHtml += "<div id='part_static_title'>"        
        titleHtml += "<div id='part_title_sub'>"
            titleHtml += "<div class='popupTitle' style='font-weight: 600; padding-left: 5px; font-size:1em'>" + shop_name + "</div>"
            titleHtml += "<div style='font-size: 0.6em; padding-left: 5px; color:gray'>" + shop_address + "</div>"
            //titleHtml += "<div style='font-size: 0.6em; padding-left: 6px; padding-top: 3px; font-weight: 600'>" + shop_cell_with_hyphen + " / " + shop_phone_with_hyphen + "</div>"
        titleHtml += "</div>"
        titleHtml +="<div style='text-align:center; align-self:center'><div class='image_wrap'><img src='./ad/image/" + shop_icon + "' height='70px' alt='' style='border-radius: 10px;'></div></div>"
    titleHtml += "</div>"    

    detailHtml += "<div class='notice'>" + shop_comment + "</div>"
    if(shop_x != ""){        
        detailHtml += "<hr>"
        detailHtml += "<div id='part_map_wrap' onClick='goMap(shop_map_url)'>"
            detailHtml += "<div id='part_map'></div>"
        detailHtml += "</div>"
    }

    footerHtml += "<div class='modal-footer'>"
    if(shop_home != ""){
        footerHtml += " <div id='partBtn3'><button type='button' class='goApt' onClick='goMap(\"" + shop_home + "\")' style='font-size: 0.85em; background:#0d3529'>ELIF애월 둘러보기</button></div>"
    }
    else{
        footerHtml += " <div id='partBtn3'><button type='button' class='goApt' style='font-size: 0.85em' disabled>ELIF애월 둘러보기</button></div>"
    }
    
    footerHtml += "</div>"  

    $('#toggleModalLabel').html(titleHtml);
    $('#simulDetail').html(detailHtml);
    $('#toggle1footer').html(footerHtml);

    $('#partBtn3').css({"grid-column" : "span 2"})
    $('.modal-footer').css({"padding-top" : "3px"})

    if ( pcDevice.indexOf(navigator.platform.toLowerCase()) < 0 ) {
	 var w = $(window).width() - 40;	 
    }
    else{
	 var w = 480;	 
    }    
    var h = 200;
	
    var mapOptions = {
        center: new naver.maps.LatLng(shop_x, shop_y),
	    size: new naver.maps.Size(w, h),
        zoom: 16, //지도의 초기 줌 레벨
        zoomControl: false, //줌 컨트롤의 표시 여부
        draggable: false,
        pinchZoom: false,
        scrollWheel: false,
        keyboardShortcuts: false,
        disableDoubleTapZoom: true,
        disableDoubleClickZoom: true,
        disableTwoFingerTapZoom: true,	
    };

    var map = new naver.maps.Map('part_map', mapOptions);    
    
    var marker = new naver.maps.Marker({
        position: new naver.maps.LatLng(shop_x, shop_y),
        map: map
    });
}