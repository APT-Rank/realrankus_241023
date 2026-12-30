/*
 * [RealRankus 업데이트 이력 (2026-12-15 ~ 2026-12-26)]
 * - 2026-12-18: guard null oil metrics in MoneyFlow, Naver/defaultMap in CityClass, and Firestore path types in board.js / guard firebase SDK in board.js/share.js and harden apple redirect error handling
 * - 2026-12-21: add auto-retry with backoff and styled retry pill for visit/likes/talk
 * - 2026-12-26: 랭커스톡 작성 티켓 보상 +1장 동적 연동 반영
 */
/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-07: 로그인 세션 검증 보강(abc@abc.com·재로그인 덮어쓰기 수정) 및 랭커스톡 작성 조회권 +3회 직결 적용 / fix 8 comment bugs, block XSS, optimize rendering, and redesign clear white UI / remove blog registration and display area from comment modal / eliminate double dark backdrop on RankusTalk modals / replace Bootstrap comment modals with standalone slide-up/down overlay / add popstate Back-button stack, FocusTrap shield, and loginModal coordination / calm clear-white visit/Talk rotating marker badges with TTL Firebase cache
 * - 2026-12-08: stabilize complex visit and like loading
 * - 2026-12-10: guard SDK/modal/login calls, recover empty profile cache, and add master email
 * - 2026-12-13: resolve chart/search bugs, guard CDN/SDK init, add local jQuery fallback and inline notices
 */
var _rrRegionLikeTotalsCache = Object.create(null); // regionId -> { complex_{code}: { Living, Trans, Infra, Edu } }
var _rrUserRegionLikesCache = Object.create(null);  // uid::regionId -> { [code]: { Living, Trans, Infra, Edu } }
var _rrUserRegionLikesInFlight = Object.create(null);

function _rrPrefetchUserRegionLikes(regionId) {
	var region = String(regionId || "").trim();
	var uidKey = String(typeof temp_uid !== "undefined" ? temp_uid : "").trim();
	if (!region || !login_status || !uidKey || uidKey === "abcdefghijklmnopqrstuvwxyz" || typeof comment_db === "undefined" || !comment_db) {
		return Promise.resolve(null);
	}
	var cacheKey = uidKey + "::" + region;
	if (_rrUserRegionLikesCache[cacheKey]) {
		return Promise.resolve(_rrUserRegionLikesCache[cacheKey]);
	}
	if (_rrUserRegionLikesInFlight[cacheKey]) {
		return _rrUserRegionLikesInFlight[cacheKey];
	}
	var ref = comment_db.collection("user_complex_likes").doc(uidKey).collection("regions").doc(region);
	var p = ref.get().then(function (snap) {
		delete _rrUserRegionLikesInFlight[cacheKey];
		if (snap.exists && snap.data() && snap.data().complexes) {
			_rrUserRegionLikesCache[cacheKey] = snap.data().complexes;
			return _rrUserRegionLikesCache[cacheKey];
		}
		return null;
	}).catch(function () {
		delete _rrUserRegionLikesInFlight[cacheKey];
		return null;
	});
	_rrUserRegionLikesInFlight[cacheKey] = p;
	return p;
}

var _rrRegionLikeTotalsInFlight = Object.create(null);

function complex_list_like_status(){
	if (typeof firebase === "undefined" || !firebase.database) return;
	var current_region_id = selectedSubRegion
	if (!current_region_id) return;

	// 로그인 유저의 해당 지역 좋아요 전체를 1회 프리로드
	_rrPrefetchUserRegionLikes(current_region_id);

	if (!_rrRegionLikeTotalsInFlight[current_region_id]) {
		_rrRegionLikeTotalsInFlight[current_region_id] = firebase.database().ref()
			.child("realrankus_complex_like_total")
			.child(current_region_id)
			.get()
			.then(function (snapshot) {
				delete _rrRegionLikeTotalsInFlight[current_region_id];
				var rawVal = snapshot.exists() ? (snapshot.val() || {}) : {};
				_rrRegionLikeTotalsCache[current_region_id] = rawVal;
				return rawVal;
			})
			.catch(function (error) {
				delete _rrRegionLikeTotalsInFlight[current_region_id];
				console.warn("complex_list_like_status load failed:", error && error.message);
				return null;
			});
	}

	_rrRegionLikeTotalsInFlight[current_region_id].then(function (rawVal) {
		if (!rawVal || current_region_id !== selectedSubRegion) return;
		var complex_list = Object.entries(rawVal);
		complex_list.forEach(function (complexes) {
			var complex_code = complexes[0].split("_")[1];
			var complex_like_num = (Number(complexes[1]['Living']) || 0) + (Number(complexes[1]['Trans']) || 0) + (Number(complexes[1]['Infra']) || 0) + (Number(complexes[1]['Edu']) || 0);
			$("#complex_like_num_" + complex_code).html(complex_like_num);
			if (complex_like_num > 0) {
				$("#complex_" + complex_code).css({'color' : '#E43B46'});
				$("#complex_" + complex_code).parent('div').parent('div').addClass('liked');
			} else {
				$("#complex_" + complex_code).css({'color' : '#999'});
				$("#complex_" + complex_code).parent('div').parent('div').removeClass('liked');
			}
		});
	});
}

non_blog_html = ""
non_blog_html += "<div class='blog_list' onClick='showBlogWindow()'>"
//non_blog_html += "<div class='blog_img_box'><img src=\"./apt-rank-512x512.png\" width='100px'/></div>"
non_blog_html += "<div class='blog_list_blank'>"
non_blog_html += "<div class='blog_title'>단지 블로그를 등록해 주세요!</div>"
non_blog_html += "<div class='blog_sub'>실제 찾아가 눈으로 보고 분석한 소중한 경험을 알려주세요</div>"
non_blog_html += "<div class='blog_sub2'>by 리얼랭커스</div>"
non_blog_html += "</div>"

function changePosting(type, obj){	
	if(type == "title"){		
		if(obj.value == null || obj.value == ""){
			$("#blog_ex_title").html("포스팅 제목이 표시됩니다")
			$("#realPosting_guide_title").css({'color' : '#940c23'})
			$("#realPosting_guide_title").html("<i class='fa-solid fa-circle-exclamation'></i> 제목은 필수 입력항목 이예요")
			return
		}
		else{
			$("#blog_ex_title").html(obj.value)
			$("#realPosting_guide_title").css({'color' : '#108527'})
			$("#realPosting_guide_title").html("<i class='fa-solid fa-circle-exclamation'></i> 문제 없이 입력 되었어요")
		}	
	}

	if(type == "owner"){
		if(obj.value == null || obj.value == ""){
			$("#blog_ex_owner").html("by 작성자")
			$("#realPosting_guide_owner").css({'color' : '#940c23'})
			$("#realPosting_guide_owner").html("<i class='fa-solid fa-circle-exclamation'></i> 작성자는 필수 입력항목 이예요")
		}
		else{
			$("#realPosting_guide_owner").css({'color' : '#108527'})
			$("#realPosting_guide_owner").html("<i class='fa-solid fa-circle-exclamation'></i> 문제 없이 입력 되었어요")
			$("#blog_ex_owner").html("by " + obj.value)
		}		
	}

	if(type == "description"){
		if(obj.value == null || obj.value == ""){
			$("#blog_ex_des").html("포스팅 요약이 표시됩니다")
		}
		$("#blog_ex_des").html(obj.value)
	}

	if(type == "URL"){
		//URL 감지하는 정규식
		if(obj.value == null || obj.value == ""){
			$("#realPosting_guide_url").css({'color' : '#940c23'})
			$("#realPosting_guide_url").html("<i class='fa-solid fa-circle-exclamation'></i> 링크 주소는 필수 입력항목 이예요")
			return
		}
		if(isValidURL(obj.value)){
			//URL에 ? 또는 #이 있을 경우
			//URL을 ? 또는 #으로 나누어서 ? 또는 # 앞의 내용을 가져옴
			if(obj.value.indexOf("?") != -1){
				var url = obj.value.split("?")[0]
				obj.value = url
			}
			if(obj.value.indexOf("#") != -1){
				var url = obj.value.split("#")[0]
				obj.value = url
			}
			$("#realPosting_guide_url").css({'color' : '#108527'})
			$("#realPosting_guide_url").html("<i class='fa-solid fa-circle-exclamation'></i> 문제 없이 입력 되었어요")
		}
		else{
			$("#realPosting_guide_url").css({'color' : '#940c23'})
			$("#realPosting_guide_url").html("<i class='fa-solid fa-circle-exclamation'></i> 정확한 URL을 입력해 주세요")
			return
		}
	}

	if(type == "image"){
		if(obj.value == null || obj.value == ""){
			$("#realPosting_guide_image").css({'color' : '#aaa'})
			$("#realPosting_guide_image").html("<i class='fa-solid fa-circle-exclamation'></i> 이미지의 URL을 입력해 주세요")
			return
		}
		//image 감지하는 정규식
		//이미지 파일 확장자가 포함되어 있다면 이미지 파일로 인식
		if(obj.value.indexOf(".jpg") != -1 || obj.value.indexOf(".jpeg") != -1 || obj.value.indexOf(".png") != -1 || obj.value.indexOf(".gif") != -1){
			$("#blog_ex_image").html("<img src=\"" + obj.value + "\" width='100px'/>")
			$("#realPosting_guide_image").css({'color' : '#108527'})
			$("#realPosting_guide_image").html("<i class='fa-solid fa-circle-exclamation'></i> 문제 없이 입력 되었어요")
		}
		else{
			$("#blog_ex_image").html("<img src=\"./apt-rank-512x512.png\" width='100px'/>")
			$("#realPosting_guide_image").css({'color' : '#940c23'})
			$("#realPosting_guide_image").html("<i class='fa-solid fa-circle-exclamation'></i> 정확한 이미지 URL을 입력해 주세요")
		}
	}
}

function isValidURL(url) {
	//const urlRegex = /^(https?|ftp):\/\/(-\.)?([^\s\/?\.#-]+\.?)+(\/[^\s]*)?$/i;
	const urlRegex = /(ftp|http|https):\/\/(\w+:{0,1}\w*@)?(\S+)(:[0-9]+)?(\/|\/([\w#!:.?+=&%@!\-\/]))?/
	return urlRegex.test(url);
}

function showCommentWindow(region_id, complex_id) {
	try { $(".offcanvas").offcanvas("hide"); } catch (e) {}
	openTalkModal("commentListModal");
}

function showBlogWindow(complex_id) {
	$(".offcanvas").offcanvas("hide") //offcanvas	
	
	noticePop = true;
	var titleHtml = "<div class='popupTitle'>리얼포스팅 등록</div>";
	var footerHtml = "";
	var detailHtml = "";

	detailHtml += "<div class='realPosting_win'>"
		detailHtml += "<div class='realPosting_title'><label for='blog_title'>제목*</label></div>";
		detailHtml += "<div class='realPosting_content'><input type='text' onkeyup='changePosting(\"title\",this)' placeholder='포스팅 제목을 입력하세요' class='realPosting_input' id='blog_title' name='blog_title' required></div>";
		detailHtml += "<div class='realPosting_guide' id='realPosting_guide_title'><i class='fa-solid fa-circle-exclamation'></i> 제목은 필수 입력항목 이예요</div>";
	detailHtml += "</div>"

	detailHtml += "<div class='realPosting_win'>"
		detailHtml += "<div class='realPosting_title'><label for='blog_url'>블로그링크*</label></div>";
		detailHtml += "<div class='realPosting_content'><input type='text' onkeyup='changePosting(\"URL\",this)' placeholder='포스팅 링크 주소를 입력하세요' class='realPosting_input' id='blog_url' name='blog_url' required></div>";
		detailHtml += "<div class='realPosting_guide' id='realPosting_guide_url'><i class='fa-solid fa-circle-exclamation'></i> 링크 주소는 필수 입력항목 이예요</div>";
	detailHtml += "</div>"

	detailHtml += "<div class='realPosting_win'>"
		detailHtml += "<div class='realPosting_title'><label for='blog_owner'>작성자*</label></div>";
		detailHtml += "<div class='realPosting_content'><input type='text' onkeyup='changePosting(\"owner\",this)' placeholder='작성자를 입력하세요' class='realPosting_input' id='blog_owner' name='blog_owner' required></div>";
		detailHtml += "<div class='realPosting_guide' id='realPosting_guide_owner'><i class='fa-solid fa-circle-exclamation'></i> 작성자는 필수 입력항목 이예요</div>";
	detailHtml += "</div>"	

	detailHtml += "<div class='realPosting_win'>"
		detailHtml += "<div class='realPosting_title'><label for='blog_des'>요약</label></div>";
		detailHtml += "<div class='realPosting_content'><input type='text' onkeyup='changePosting(\"description\",this)' placeholder='포스팅 요약 내용을 입력하세요' class='realPosting_input' id='blog_des' name='blog_des'></div>";
		detailHtml += "<div class='realPosting_guide' id='realPosting_guide_des'><i class='fa-solid fa-circle-exclamation'></i> 안 써도 되지만 쓰면 보기 좋아요</div>";
	detailHtml += "</div>"

	/*
	detailHtml += "<div class='realPosting_win'>"
		detailHtml += "<div class='realPosting_title'><label for='blog_image'>이미지링크</label></div>";
		detailHtml += "<div class='realPosting_content'><input type='text' onkeyup='changePosting(\"image\",this)' placeholder='포스팅 이미지 링크 주소를 입력하세요' class='realPosting_input' id='blog_image' name='blog_image'></div>";
		detailHtml += "<div class='realPosting_guide' id='realPosting_guide_image'><i class='fa-solid fa-circle-exclamation'></i> 이미지의 URL을 입력해 주세요</div>";
	detailHtml += "</div>"
	*/

	detailHtml += "<div class='realPosting_title'><label style='padding-left: 5px; margin-bottom:5px'>리얼포스팅이 이렇게 보여져요!</label></div>";
	detailHtml += "<div class='blog_list'>"		
		//detailHtml += "<div class='blog_img_box' id='blog_ex_image'><img src=\"./apt-rank-512x512.png\" width='100px'/></div>"
		detailHtml += "<div class='blog_des'>"
		detailHtml += "<div class='blog_title' id='blog_ex_title'>포스팅 제목이 표시됩니다</div>"
		detailHtml += "<div class='blog_sub' id='blog_ex_des'>포스팅 요약이 표시됩니다</div>"
		detailHtml += "<div class='blog_sub2' id='blog_ex_owner'>by 작성자</div>"
		detailHtml += "</div>"
	detailHtml += "</div>"

	detailHtml += "<hr><div>"
		+"<ul>"
		+"<li><div class='supplyContent'>단지 정보와 무관한 포스팅은 검토 후 임의로 삭제됩니다.</div></li>"
		+"<li><div class='supplyContent'>포스팅 등록 후, 수정/삭제는 <a href='http://pf.kakao.com/_vESNb' target='_blank'>카카오톡 채널</a>로 연락주세요.</div></li>"
		+"<li><div class='supplyContent'>리얼포스팅은 최대 3개까지 보여집니다.</div></li>"
		+"</ul>"
		+"</div>"

	footerHtml += "<div class='realPosting_win'><button class='btn btn-danger' onClick='sendBlog(\"" + current_selection + "\")'>등록하기</button></div>"

	$("#blogModalLabel").html(titleHtml);
	$("#blogDetail").html(detailHtml);
	$("#blogFooter").html(footerHtml);

	//$("#blogModal").modal("show"); //offcanvas
	openModal('blogModal')
	$("#baseModal").css({"z-index":"850"})
	$(".modal-backdrop").css({"width":"100%"})
}

function sendBlog(complex_id){
	var current_region_id = selectedSubRegion
	//var current_region_id = "test_region"
	var blog_title = $("#blog_title").val()
	var blog_url = $("#blog_url").val()
	var blog_owner = $("#blog_owner").val()
	var blog_des = $("#blog_des").val()
	//var blog_image = $("#blog_image").val()

	if(blog_title == "" || blog_title == null){
		toastr.options = {
			closeButton: false,
			progressBar: false,
			showMethod: 'fadeIn',
			closeMethod: 'fadeOut',
			positionClass: "toast-bottom-center",
			timeOut: 1000
		};
		toastr.warning("제목을 입력해 주세요!");
		return
	}
	if(blog_url == "" || blog_url == null){
		toastr.options = {
			closeButton: false,
			progressBar: false,
			showMethod: 'fadeIn',
			closeMethod: 'fadeOut',
			positionClass: "toast-bottom-center",
			timeOut: 1000
		};
		toastr.warning("URL을 입력해 주세요!");
		return
	}
	if(blog_owner == "" || blog_owner == null){
		toastr.options = {
			closeButton: false,
			progressBar: false,
			showMethod: 'fadeIn',
			closeMethod: 'fadeOut',
			positionClass: "toast-bottom-center",
			timeOut: 1000
		};
		toastr.warning("작성자를 입력해 주세요!");
		return
	}

	//blog_url이 URL 형식인지 확인
	//URL 형식이 아니라면 URL 형식이 아닙니다 메시지 출력
	if(!isValidURL(blog_url)){
		toastr.options = {
			closeButton: false,
			progressBar: false,
			showMethod: 'fadeIn',
			closeMethod: 'fadeOut',
			positionClass: "toast-bottom-center",
			timeOut: 1000
		};
		toastr.warning("블로그링크에 올바른 URL 주소를 입력해 주세요!");
		return
	}

	/*
	//blog_image에 파일 확장자가 포함되어 있다면 이미지 파일로 인식
	//이미지 파일이 아니라면 이미지 파일이 아닙니다 메시지 출력
	if(blog_image != "" && ( blog_image.indexOf(".jpg") == -1 && blog_image.indexOf(".jpeg") == -1 && blog_image.indexOf(".png") == -1 && blog_image.indexOf(".gif") == -1 )){
		toastr.options = {
			closeButton: false,
			progressBar: false,
			showMethod: 'fadeIn',
			closeMethod: 'fadeOut',
			positionClass: "toast-bottom-center",
			timeOut: 1000
		};
		toastr.error("이미지링크에 올바른 이미지 주소를 입력해 주세요!");
		console.log(blog_image)
		return
	}
	*/

	var blog_data = {
		'title' : blog_title,
		'url' : blog_url,
		'auth' : blog_owner,
		'description' : blog_des,
		'imgLink' : "",
	}
	
	firebase.database().ref('realrankus_blog/' + current_region_id + '/complex_' + complex_id).child("blog_list").get()
	//blog_list의 blog1이 비어있는지 확인
	.then((snapshot) => {
		if(snapshot.exists()){
			blog_list = snapshot.val()
			blog_list_keys = Object.keys(blog_list)			

			if(blog_list['blog1'] == "" || blog_list['blog1'] == null || blog_list == null){
				firebase.database().ref('realrankus_blog/' + current_region_id + '/complex_' + complex_id + "/blog_list").set({						
					'blog1' : blog_data,									
				})
				.then(() => {
					//$("#blogModal").modal("hide");
					closeModal("blogModal")
					toastr.options = {
						closeButton: false,
						progressBar: false,
						showMethod: 'fadeIn',
						closeMethod: 'fadeOut',
						positionClass: "toast-bottom-center",
						timeOut: 1000
					};
					complex_blog(complex_id, "")
					sendTelegram_blog([current_region_id, "complex_" + complex_id, blog_title, blog_url, blog_owner])
					toastr.success("리얼포스팅이 등록되었습니다!");
				})
			}
			else{
				//blog_list의 'url'이 같은 데이터가 있는지 확인
				//같은 데이터가 있다면 이미 등록된 포스팅입니다 메시지 출력
				for(var i = 0 ; i < blog_list_keys.length ; i++ ){
					if(blog_list[blog_list_keys[i]]['url'] == blog_url){
						toastr.options = {
							closeButton: false,
							progressBar: false,
							showMethod: 'fadeIn',
							closeMethod: 'fadeOut',
							positionClass: "toast-bottom-center",
							timeOut: 1000
						};
						toastr.error("이미 등록된 포스팅입니다!");
						return
					}
				}
				
				//blog_list의 마지막 key를 가져옴
				last_key = blog_list_keys[blog_list_keys.length-1]
				//blog_list의 마지막 key에 1을 더함
				new_key = Number(last_key.split("blog")[1]) + 1
				//새로운 key를 생성
				new_key = "blog" + new_key
				//새로운 key에 데이터를 저장				
				firebase.database().ref('realrankus_blog/' + current_region_id + '/complex_' + complex_id + "/blog_list").update({						
					[new_key] : blog_data,									
				})
				.then(() => {
					//$("#blogModal").modal("hide");
					closeModal("blogModal")
					toastr.options = {
						closeButton: false,
						progressBar: false,
						showMethod: 'fadeIn',
						closeMethod: 'fadeOut',
						positionClass: "toast-bottom-center",
						timeOut: 1000
					};
					complex_blog(complex_id, "")
					sendTelegram_blog([current_region_id, "complex_" + complex_id, blog_title, blog_url, blog_owner])
					toastr.success("리얼포스팅이 등록되었습니다!");
				})
			}
		}
	})
}

function complex_blog(complex_id, aptName){	
	var current_region_id = selectedSubRegion
	//console.log("POSTING!!")
	firebase.database().ref().child("realrankus_blog").child(current_region_id).child("complex_" + complex_id).child("blog_list").get()
	.then((snapshot) => {
		if(snapshot.exists()){
			blog_list = snapshot.val()			
			blog_list_keys = Object.keys(blog_list)

			if(blog_list['blog1'] == "" || blog_list['blog1'] == null || blog_list == null){
				$("#blog_list_area").html(non_blog_html)
				return
			}

			blog_html = ""

			if(blog_list_keys.length > 1){
				//#blog_list_area의 높이를 자동으로 변경
				$("#blog_list_area").css({'height' : 'auto'})
			}

			blog_length = blog_list_keys.length
			if(blog_length > 3){
				blog_length = 3
			}

			for(var i = 0 ; i < blog_length ; i++ ){
				blog_title = blog_list[blog_list_keys[i]]['title']
				blog_des = blog_list[blog_list_keys[i]]['description']
				blog_imgLink = blog_list[blog_list_keys[i]]['imgLink']
				blog_url = blog_list[blog_list_keys[i]]['url']
				blog_auth = blog_list[blog_list_keys[i]]['auth']

				if(i == 0){
					blog_html += "<div class='blog_list' onClick='openOuterLink(\"" + blog_url + "\")'>"
				}

				/*				
				if(blog_imgLink == "" || blog_imgLink == null){
					blog_html += "<div class='blog_img_box'><img src=\"./apt-rank-512x512.png\" width='100px'/></div>"
				}
				else{
					if (blog_imgLink.indexOf('http') != -1) {
						blog_html += "<div class='blog_img_box'><img src=\"" + blog_imgLink + "\" width='100px'/></div>"
					}
					else{
						blog_html += "<div class='blog_img_box'><img src=\"./image/blog/" + blog_imgLink + "\" width='100px'/></div>"
					}
				}
				*/
				blog_html += "<div class='blog_list_wrapper'>"
					blog_html += "<div class='blog_img_box'></div>"
				
					blog_html += "<div class='blog_des'>"
						blog_html += "<div class='blog_title'>" + blog_title + "</div>"
						blog_html += "<div class='blog_sub'>" + blog_des + "</div>"
						blog_html += "<div class='blog_sub2'>by " + blog_auth + "</div>"
					blog_html += "</div>"
				blog_html += "</div>"
			}
			blog_html += "</div>"

			$("#blog_list_area").html(blog_html)
			
			var proxyUrl = 'https://api.allorigins.win/get?url=' + encodeURIComponent(blog_url);			

			$.getJSON(proxyUrl, function(data) {
				var html = data.contents;
				var doc = new DOMParser().parseFromString(html, 'text/html');
				var ogImage = doc.querySelector('meta[property="og:image"]');

				if (ogImage) {
					$('.blog_img_box').html("<div class='spinner-border' role='status' style='opacity:0.2'></div>");
					var originalImage = ogImage.content;
					var proxied = "https://images.weserv.nl/?url=" + encodeURIComponent(originalImage.replace(/^https?:\/\//, ''));					
					$('.blog_img_box').show()
					$('.blog_img_box').html(`<img src="${proxied}" width='100px' height='100px'">`);
					$('.blog_list_wrapper').css({'display':'grid', 'grid-template-columns':'100px 1fr'})
				} else {					
					$('.blog_list_wrapper').css({'display':'grid', 'grid-template-columns':'1fr', 'padding-bottom': '5px'})
					$('.blog_img_box').hide()
				}
			}).fail(function () {
				$('.blog_img_box').show()
				$('.blog_list_wrapper').css({'display':'grid', 'grid-template-columns':'100px 1fr', 'padding-bottom': '0px'})
				$('.blog_img_box').html("<div class='spinner-border' role='status' style='opacity:0.2'></div>");
			});			
		}
		else{
			$("#blog_list_area").html(non_blog_html)		
			firebase.database().ref('realrankus_blog/' + current_region_id + '/complex_' + complex_id).set({						
				'name' : aptName,				
				'blog_list' : "",
			})
			.then(() => {
				firebase.database().ref('realrankus_blog/' + current_region_id + '/complex_' + complex_id + "/blog_list").set({						
					'blog1' : "",									
				})							
			})
		}
	})
}

function _rrPromptLoginModal(titleText, closeTarget, useTalkClose) {
	if (typeof showLogin === "function") {
		showLogin();
		if (titleText) {
			$("#loginModalLabel>.popupTitle").html(titleText);
		}
		if (closeTarget) {
			if (useTalkClose && typeof closeTalkModal === "function") {
				closeTalkModal(closeTarget);
			} else if (typeof closeModal === "function") {
				closeModal(closeTarget);
			}
		}
		if (typeof openModal === "function") {
			openModal("loginModal");
		}
		$(".modal-backdrop").css({ "width": "100%" });
		return;
	}

	try {
		if (window.parent && window.parent !== window && typeof window.parent.showLogin === "function") {
			window.parent.showLogin();
			if (titleText && window.parent.$) {
				window.parent.$("#loginModalLabel>.popupTitle").html(titleText);
			}
			if (typeof window.parent.openModal === "function") {
				window.parent.openModal("loginModal");
			}
			if (window.parent.$) {
				window.parent.$(".modal-backdrop").css({ "width": "100%" });
			}
			return;
		}
	} catch (e) {
		console.warn("_rrPromptLoginModal parent fallback failed", e);
	}

	if (typeof toastr !== "undefined") {
		toastr.options = {
			closeButton: false,
			progressBar: false,
			showMethod: 'fadeIn',
			closeMethod: 'fadeOut',
			positionClass: "toast-bottom-center",
			timeOut: 1500
		};
		toastr.info(titleText || "로그인 후에 이용해 주세요!");
	}
}

var _rrLikeToggleInFlight = Object.create(null);

function complex_like_updown(category, complex_id, aptName){
	var current_region_id = String(selectedSubRegion || "").trim();
	var codeKey = String(complex_id || "").trim();
	var fieldMap = { living: "Living", trans: "Trans", infra: "Infra", edu: "Edu" };
	var fieldName = fieldMap[category];
	if (!fieldName || !current_region_id || !codeKey) return;

	if(!login_status){
		_rrPromptLoginModal("로그인 후에 좋아요를 해 주세요!", "baseModal", false);
		return;
	}
	if(temp_uid == "abcdefghijklmnopqrstuvwxyz"){
		toastr.options = { closeButton: false, progressBar: false, showMethod: 'fadeIn', closeMethod: 'fadeOut', positionClass: "toast-bottom-center", timeOut: 1000 };
		toastr.success("인증 오류가 발생했어요. 재로그인 부탁드립니다!");
		return;
	}
	if(detail_loading || !_rrComplexLikeReady){
		toastr.options = { closeButton: false, progressBar: false, showMethod: 'fadeIn', closeMethod: 'fadeOut', positionClass: "toast-bottom-center", timeOut: 1000 };
		toastr.success("잠시후 다시 시도해 주세요");
		return;
	}

	var lockKey = codeKey + "::" + category;
	if (_rrLikeToggleInFlight[lockKey]) return;
	_rrLikeToggleInFlight[lockKey] = true;

	var cacheKey = temp_uid + "::" + current_region_id;
	if (!_rrUserRegionLikesCache[cacheKey]) _rrUserRegionLikesCache[cacheKey] = {};
	var prevUserEntry = Object.assign({ Living: 0, Trans: 0, Infra: 0, Edu: 0 }, _rrUserRegionLikesCache[cacheKey][codeKey] || {});
	var wasLiked = Number(prevUserEntry[fieldName]) === 1;
	var nextLikedVal = wasLiked ? 0 : 1;
	var delta = nextLikedVal === 1 ? 1 : -1;

	var nextUserEntry = Object.assign({}, prevUserEntry);
	nextUserEntry[fieldName] = nextLikedVal;

	// Optimistic UI & Cache update
	var curDisplayNum = Math.max(0, Number($("#complex_like_num_" + category + "_" + codeKey).text()) || 0);
	var nextDisplayNum = Math.max(0, curDisplayNum + delta);
	$("#complex_like_num_" + category + "_" + codeKey).text(nextDisplayNum);
	$("#complex_like_" + category + "_" + codeKey + " > .complex_like_thumb")
		.html("<i class='fa-" + (nextLikedVal === 1 ? "solid" : "regular") + " fa-thumbs-up'></i>");
	$("#complex_like_" + category + "_" + codeKey).css({ color: nextDisplayNum > 0 ? "#E43B46" : "#999" });

	_rrUserRegionLikesCache[cacheKey][codeKey] = nextUserEntry;
	if (!_rrRegionLikeTotalsCache[current_region_id]) _rrRegionLikeTotalsCache[current_region_id] = {};
	var totalEntry = Object.assign({ Complex: aptName || "", Complex_id: codeKey, Living: 0, Trans: 0, Infra: 0, Edu: 0 }, _rrRegionLikeTotalsCache[current_region_id]["complex_" + codeKey] || {});
	totalEntry[fieldName] = Math.max(0, (Number(totalEntry[fieldName]) || 0) + delta);
	_rrRegionLikeTotalsCache[current_region_id]["complex_" + codeKey] = totalEntry;

	// Write to consolidated user_complex_likes/{uid}/regions/{region} + RTDB totals
	var userRegionRef = comment_db.collection("user_complex_likes").doc(temp_uid).collection("regions").doc(current_region_id);
	var userDocPayload = {
		uid: temp_uid,
		regionId: current_region_id,
		complexes: { [codeKey]: nextUserEntry },
		updatedAt: firebase.firestore.FieldValue.serverTimestamp()
	};
	var rtdbUpdates = {};
	rtdbUpdates["realrankus_complex_like_total/" + current_region_id + "/complex_" + codeKey + "/" + fieldName] = firebase.database.ServerValue.increment(delta);
	if (aptName) {
		rtdbUpdates["realrankus_complex_like_total/" + current_region_id + "/complex_" + codeKey + "/Complex"] = aptName;
		rtdbUpdates["realrankus_complex_like_total/" + current_region_id + "/complex_" + codeKey + "/Complex_id"] = codeKey;
	}

	Promise.all([
		userRegionRef.set(userDocPayload, { merge: true }),
		firebase.database().ref().update(rtdbUpdates)
	]).then(function () {
		background_update(current_region_id, codeKey);
	}).catch(function (error) {
		console.error("Complex like toggle failed:", error);
		// Rollback optimistic UI & cache
		_rrUserRegionLikesCache[cacheKey][codeKey] = prevUserEntry;
		totalEntry[fieldName] = Math.max(0, (Number(totalEntry[fieldName]) || 0) - delta);
		$("#complex_like_num_" + category + "_" + codeKey).text(curDisplayNum);
		$("#complex_like_" + category + "_" + codeKey + " > .complex_like_thumb")
			.html("<i class='fa-" + (wasLiked ? "solid" : "regular") + " fa-thumbs-up'></i>");
		$("#complex_like_" + category + "_" + codeKey).css({ color: curDisplayNum > 0 ? "#E43B46" : "#999" });
	}).finally(function () {
		delete _rrLikeToggleInFlight[lockKey];
	});
}

function background_update(current_region_id, complex_id){
	firebase.database().ref().child("realrankus_complex_like_total").child(current_region_id).child("complex_" + complex_id).get()
	.then((snapshot) => {
		if(snapshot.exists()){						
			complex_list = snapshot.val()
			complex_like_num = complex_list['Living'] + complex_list['Trans'] + complex_list['Infra'] + complex_list['Edu']
			$("#complex_like_num_" + complex_id).html(complex_like_num)

			if(complex_like_num > 0){
				$("#complex_" + complex_id).css({'color' : '#E43B46'})
			}
			else{
				$("#complex_" + complex_id).css({'color' : '#999'})
			}
		}
		else{
			console.log("NO DATA")
		}
	})
}

var _rrComplexLikeReady = false;
var _rrComplexLikeRequest = 0;

function setComplexLike(complexCode, aptName) {
	var request = ++_rrComplexLikeRequest;
	var region = String(selectedSubRegion || "").trim();
	var codeKey = String(complexCode || "").trim();
	var uidKey = String(temp_uid || "").trim();
	if (!region || !codeKey || typeof firebase === "undefined" || !firebase.database) return;

	var hasUser = Boolean(login_status && uidKey && uidKey !== "abcdefghijklmnopqrstuvwxyz" && typeof comment_db !== "undefined" && comment_db);
	var totalRef = firebase.database().ref().child("realrankus_complex_like_total").child(region).child("complex_" + codeKey);
	var $card = $("#complex_like_num_living_" + complexCode).closest(".card");
	var categories = [["living", "Living"], ["trans", "Trans"], ["infra", "Infra"], ["edu", "Edu"]];

	_rrComplexLikeReady = false;
	detail_loading = true;
	$card.find(".rr-like-error").remove();

	function current() {
		return request === _rrComplexLikeRequest && region === selectedSubRegion && $card.length && $card[0].isConnected;
	}
	function renderTotals(totals) {
		var t = totals || {};
		categories.forEach(function (entry) {
			var count = Math.max(0, Number(t[entry[1]]) || 0);
			$("#complex_like_num_" + entry[0] + "_" + complexCode).text(count);
			$("#complex_like_" + entry[0] + "_" + complexCode).css({ color: count > 0 ? "#E43B46" : "#999" });
		});
	}
	function renderUserThumbs(likes) {
		var l = likes || {};
		categories.forEach(function (entry) {
			$("#complex_like_" + entry[0] + "_" + complexCode + " > .complex_like_thumb")
				.html("<i class='fa-" + (Number(l[entry[1]]) === 1 ? "solid" : "regular") + " fa-thumbs-up'></i>");
		});
	}

	// 1) 지역 합계 캐시 즉시 표시 (0ms) — 타 지역 점프 직후 진행 중인 지역 조회 Promise도 재사용
	var cachedRegionTotals = _rrRegionLikeTotalsCache[region];
	var totalsPromise;
	if (cachedRegionTotals !== undefined) {
		renderTotals(cachedRegionTotals["complex_" + codeKey] || {});
		totalsPromise = Promise.resolve(cachedRegionTotals["complex_" + codeKey] || {});
	} else {
		categories.forEach(function (entry) {
			$("#complex_like_num_" + entry[0] + "_" + complexCode).text("...");
		});
		var fetchSingleOrSharedTotals = function () {
			if (_rrRegionLikeTotalsInFlight[region]) {
				return _rrRegionLikeTotalsInFlight[region].then(function (regionMap) {
					if (regionMap) return regionMap["complex_" + codeKey] || {};
					return totalRef.get().then(function (snap) { return snap.exists() ? (snap.val() || {}) : {}; });
				});
			}
			return totalRef.get().then(function (snap) { return snap.exists() ? (snap.val() || {}) : {}; });
		};
		var runTotalQuery = typeof rrRetryWithBackoff === "function"
			? function () {
				return rrRetryWithBackoff(
					fetchSingleOrSharedTotals,
					{ label: "like totals", retries: 2, timeoutMs: 7000, baseDelayMs: 600, isCurrent: current }
				);
			}
			: function () { return rrWithTimeout(fetchSingleOrSharedTotals(), "like totals", 7000); };
		totalsPromise = runTotalQuery().then(function (val) {
			var safeVal = val || {};
			if (!_rrRegionLikeTotalsCache[region]) _rrRegionLikeTotalsCache[region] = {};
			_rrRegionLikeTotalsCache[region]["complex_" + codeKey] = safeVal;
			if (current()) renderTotals(safeVal);
			return safeVal;
		});
	}

	// 2) 유저별 좋아요: 지역 통합 문서(user_complex_likes/{uid}/regions/{region}) 병렬 조회 (캐시 있으면 0ms)
	var userLikesPromise;
	if (!hasUser) {
		renderUserThumbs({});
		userLikesPromise = Promise.resolve({});
	} else {
		var cacheKey = uidKey + "::" + region;
		if (_rrUserRegionLikesCache[cacheKey]) {
			var cachedUserLikes = _rrUserRegionLikesCache[cacheKey][codeKey] || {};
			renderUserThumbs(cachedUserLikes);
			userLikesPromise = Promise.resolve(cachedUserLikes);
		} else {
			var fetchUserLikes = function () {
				return _rrPrefetchUserRegionLikes(region).then(function (regionMap) {
					if (regionMap !== null) {
						return regionMap[codeKey] || {};
					}
					// 마이그레이션 전 레거시 폴백 (1회)
					return comment_db.collection("realrankus_complex_like").doc(region).collection(codeKey).doc(uidKey).get()
						.then(function (legacySnap) {
							var data = legacySnap.exists ? (legacySnap.data() || {}) : {};
							if (!_rrUserRegionLikesCache[cacheKey]) _rrUserRegionLikesCache[cacheKey] = {};
							_rrUserRegionLikesCache[cacheKey][codeKey] = data;
							return data;
						});
				});
			};
			userLikesPromise = (typeof rrRetryWithBackoff === "function"
				? rrRetryWithBackoff(fetchUserLikes, { label: "user likes", retries: 2, timeoutMs: 7000, baseDelayMs: 600, isCurrent: current })
				: rrWithTimeout(fetchUserLikes(), "user likes", 7000)
			).then(function (likes) {
				if (current()) renderUserThumbs(likes);
				return likes;
			});
		}
	}

	Promise.all([totalsPromise, userLikesPromise])
		.then(function () {
			if (!current()) return;
			_rrComplexLikeReady = true;
			detail_loading = false;
		})
		.catch(function (error) {
			console.error("Complex likes load failed:", error);
			if (!current()) return;
			detail_loading = false;
			if (cachedRegionTotals === undefined) {
				categories.forEach(function (entry) {
					$("#complex_like_num_" + entry[0] + "_" + complexCode).text("-");
				});
			}
			var msg = window.LANG === "en" ? "Likes unavailable" : "좋아요를 불러오지 못했어요";
			var $retryNode = typeof rrBuildRetryBar === "function"
				? rrBuildRetryBar(msg, function () { setComplexLike(complexCode, aptName); })
				: $("<button type='button' class='rr-retry-btn'></button>").text(msg).on("click", function () { setComplexLike(complexCode, aptName); });
			$card.find(".complex_like").after($("<div class='rr-like-error'></div>").append($retryNode));
		});
}


/* ============================================================================
 * [RealRankus 랭커스톡(댓글) 엔진 — 2026-12-07 전면 최적화 & 버그 수정]
 * - XSS 차단(HTML 이스케이프) · 금지어 단일 정규식 최적화
 * - 대댓글 작성자/권한/정렬 버그 수정 · 좋아요 문서 참조 통일 & 중복클릭 잠금
 * - 댓글별 독립 공유/복사 맵 · 수정창 원본 텍스트 바인딩
 * - 최신순/공감순 정렬 · 20개 단위 더보기 페이징 · 모던 클리어 화이트 카드 UI
 * ============================================================================ */

var _rrTalkState = {
	items: [],          // normal + hidden(non-deleted) sorted items
	normalCount: 0,
	sortMode: "latest", // "latest" | "likes"
	visibleCount: 20,
	storageMode: "subcollection", // "subcollection" | "legacy"
	lastDocSnap: null,
	hasMoreRemote: false,
	loadingMore: false,
	rawCommentMap: {},  // comment_id -> original raw text
	rawReplyMap: {},    // parent_id + "__" + reply_id -> original raw text
	shareMap: {},       // comment_id -> { title, kakaoText, copyText }
	likedIds: {},       // comment_id / reply_id -> true
	likeInFlight: {},   // id -> true
	submitInFlight: false,
	restrictRegex: null,
	restrictBuilt: false
};

function _rrEscapeHtml(str) {
	return String(str == null ? "" : str)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

function _rrMaskEmail(email) {
	var raw = String(email || "").trim();
	if (!raw) return "익명";
	var local = raw.split("@")[0] || raw;
	if (local.length <= 2) return local.charAt(0) + "***";
	return local.charAt(0) + "***" + local.charAt(local.length - 1);
}

function _rrAvatarInitial(email) {
	var raw = String(email || "R").trim();
	var ch = (raw.split("@")[0] || "R").charAt(0).toUpperCase();
	return ch || "R";
}

function _rrAvatarColor(seed) {
	var palette = ["#0284c7", "#4f46e5", "#059669", "#d97706", "#e11d48", "#7c3aed", "#0f766e", "#2563eb"];
	var s = String(seed || "");
	var hash = 0;
	for (var i = 0; i < s.length; i++) hash = ((hash << 5) - hash) + s.charCodeAt(i);
	return palette[Math.abs(hash) % palette.length];
}

function _rrFormatRelativeTime(dateObj) {
	if (!dateObj || isNaN(dateObj.getTime())) return "";
	var diffSec = Math.floor((Date.now() - dateObj.getTime()) / 1000);
	if (diffSec < 60) return "방금 전";
	if (diffSec < 3600) return Math.floor(diffSec / 60) + "분 전";
	if (diffSec < 86400) return Math.floor(diffSec / 3600) + "시간 전";
	if (diffSec < 86400 * 7) return Math.floor(diffSec / 86400) + "일 전";
	return dateObj.getFullYear() + "." + (dateObj.getMonth() + 1) + "." + dateObj.getDate();
}

function _rrToDate(val) {
	if (!val) return new Date(0);
	if (typeof val.toDate === "function") return val.toDate();
	if (val instanceof Date) return val;
	var d = new Date(val);
	return isNaN(d.getTime()) ? new Date(0) : d;
}

function _rrMaskRestrictWords(escapedText) {
	if (!_rrTalkState.restrictBuilt) {
		_rrTalkState.restrictBuilt = true;
		if (typeof restrict_words !== "undefined" && Array.isArray(restrict_words) && restrict_words.length > 0) {
			var parts = [];
			for (var i = 0; i < restrict_words.length; i++) {
				var w = String(restrict_words[i] || "").trim();
				if (w) parts.push(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
			}
			if (parts.length > 0) {
				try {
					_rrTalkState.restrictRegex = new RegExp(parts.join("|"), "g");
				} catch (e) {
					_rrTalkState.restrictRegex = null;
				}
			}
		}
	}
	if (_rrTalkState.restrictRegex) {
		return escapedText.replace(_rrTalkState.restrictRegex, "***");
	}
	return escapedText;
}

function _rrFormatSafeCommentHtml(rawText) {
	var safe = _rrEscapeHtml(rawText);
	safe = _rrMaskRestrictWords(safe);
	safe = safe.replace(/\r?\n/g, "<br>");
	if (typeof linkifyHtml === "function") {
		try {
			safe = linkifyHtml(safe, {
				defaultProtocol: "https",
				target: "_blank",
				attributes: { rel: "noopener noreferrer" }
			});
		} catch (e) {}
	}
	return safe;
}

function _rrIsMine(ownerUid, ownerEmail) {
	if (!login_status) return false;
	if (temp_uid && temp_uid !== "abcdefghijklmnopqrstuvwxyz" && ownerUid && temp_uid === ownerUid) {
		return true;
	}
	if (temp_email && temp_email !== "abc@abc.com" && ownerEmail && temp_email === ownerEmail) {
		return true;
	}
	return false;
}

function _rrIsBlocked() {
	return blocked === "true" || blocked === true;
}

function setWriteBox() {
	var writebox_html = "";
	var isBlocked = _rrIsBlocked();
	var rewardHint = "";
	if (window.PredTicketManager && typeof window.PredTicketManager.getStatus === "function") {
		var st = window.PredTicketManager.getStatus();
		if (!st.unlimited && !st.hasTalkRewardToday) {
			var talkRewardAmt = (window.PredTicketManager && window.PredTicketManager.TALK_REWARD) || 1;
			rewardHint = "<span class='rr-write-reward-pill'><i class='fa-solid fa-ticket'></i> +" + talkRewardAmt + "회</span>";
		}
	}

	if (login_status) {
		if (isBlocked) {
			writebox_html += "<div id='writeWrapper_none' class='rr-write-bar is-disabled'>";
			writebox_html += "<div id='writing_id' class='rr-write-meta'></div>";
			writebox_html += "<div id='comment_input_wrap_none' class='rr-write-pill is-disabled'><i class='fa-solid fa-ban'></i><span>" + tSafe("ui.report.comment_restricted", "신고에 의해 댓글 사용이 제한되었습니다") + "</span></div>";
			writebox_html += "</div>";
		} else {
			writebox_html += "<div id='writeWrapper' class='rr-write-bar' onclick='write_comment_modal()'>";
			writebox_html += "<div id='writing_id' class='rr-write-meta'></div>";
			writebox_html += "<div id='comment_input_wrap_none' class='rr-write-pill'><i class='fa-solid fa-pen-to-square'></i><span class='rr-write-placeholder'>" + tSafe("ui.report.comment_placeholder", "우리 단지 랭커스톡을 남겨보세요") + "</span>" + rewardHint + "</div>";
			writebox_html += "</div>";
		}
	} else {
		writebox_html += "<div id='writeWrapper' class='rr-write-bar' data-bs-toggle='modal' data-bs-target='#loginModal' onclick='closeTalkModal(\"commentListModal\"); showLogin();'>";
		writebox_html += "<div id='writing_id' class='rr-write-meta'></div>";
		writebox_html += "<div id='comment_input_wrap_none' class='rr-write-pill'><i class='fa-solid fa-lock'></i><span class='rr-write-placeholder'>" + tSafe("ui.report.comment_login_required", "로그인 후 댓글을 작성할 수 있어요") + "</span></div>";
		writebox_html += "</div>";
	}

	$("#writeBox").html(writebox_html);
	if (shown_email) {
		$("#writing_id").html("<span><i class='fa-solid fa-user-pen'></i> " + _rrEscapeHtml(shown_email) + "</span>");
	}
}

default_comment = [
	tSafe("ui.report.default_comment_1", "단지에 대해 어떻게 생각하시나요?"),
	tSafe("ui.report.default_comment_2", "단지의 장점은 무엇인가요?"),
	tSafe("ui.report.default_comment_3", "단지에 살면서 가장 만족스러운 점은 무엇인가요?"),
	tSafe("ui.report.default_comment_4", "아파트 주변의 교통 편의성은 어떤가요?"),
	tSafe("ui.report.default_comment_5", "주변 교육 환경에 대해 어떻게 생각하시나요?"),
	tSafe("ui.report.default_comment_6", "단지의 커뮤니티 시설은 만족스러운가요?"),
	tSafe("ui.report.default_comment_7", "아파트의 보안 시스템에 대해 어떻게 생각하시나요?"),
	tSafe("ui.report.default_comment_8", "단지의 관리 상태는 어떤가요?"),
	tSafe("ui.report.default_comment_9", "아파트의 이웃들은 어떤 분들인가요?"),
	tSafe("ui.report.default_comment_10", "아파트의 가격 대비 가치에 대해 어떻게 생각하시나요?"),
	tSafe("ui.report.default_comment_11", "단지의 자연 환경은 어떤가요?"),
	tSafe("ui.report.default_comment_12", "아파트의 주차 시설은 만족스러운가요?"),
	tSafe("ui.report.default_comment_13", "단지의 소음 수준은 어떤가요?"),
	tSafe("ui.report.default_comment_14", "단지의 편의 시설은 만족스러운가요?"),
	tSafe("ui.report.default_comment_15", "단지의 위치는 생활에 편리한가요?"),
	tSafe("ui.report.default_comment_16", "아파트의 디자인과 건축 품질에 대해 어떻게 생각하시나요?")
];

function retryOnce(promiseFunc, delay = 300) {
	return promiseFunc().catch(err => {
		console.warn("첫 번째 시도 실패. 재시도 중...", err);
		return new Promise((resolve, reject) => {
			setTimeout(() => {
				promiseFunc().then(resolve).catch(reject);
			}, delay);
		});
	});
}

function setTalkSortMode(mode) {
	if (mode !== "latest" && mode !== "likes") return;
	_rrTalkState.sortMode = mode;
	_rrTalkState.visibleCount = 20;
	_rrRenderTalkList();
}

function loadMoreTalkComments() {
	if (_rrTalkState.storageMode === "subcollection" && _rrTalkState.hasMoreRemote && _rrTalkState.lastDocSnap && docRef && !_rrTalkState.loadingMore) {
		_rrTalkState.loadingMore = true;
		var requestedRef = docRef;
		requestedRef.collection("posts")
			.orderBy("written", "desc")
			.startAfter(_rrTalkState.lastDocSnap)
			.limit(20)
			.get()
			.then(function (snap) {
				if (requestedRef !== docRef) return;
				var existingMap = Object.create(null);
				_rrTalkState.items.forEach(function (entry) { existingMap[entry[0]] = true; });
				snap.docs.forEach(function (d) {
					var val = d.data();
					if (val && val.show !== "deleted" && !existingMap[d.id]) {
						_rrTalkState.items.push([d.id, val]);
						if (val.show === "normal") _rrTalkState.normalCount += 1;
					}
				});
				_rrTalkState.lastDocSnap = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
				_rrTalkState.hasMoreRemote = snap.docs.length >= 20;
				_rrTalkState.visibleCount += 20;
				_rrRenderTalkList();
			})
			.catch(function (err) {
				console.error("loadMoreTalkComments failed:", err);
			})
			.finally(function () {
				_rrTalkState.loadingMore = false;
			});
		return;
	}
	_rrTalkState.visibleCount += 20;
	_rrRenderTalkList();
}

function shareTalkComment(commentId, mode) {
	var info = _rrTalkState.shareMap[commentId];
	if (!info) return;
	if (mode === "kakao") {
		if (typeof kakaoShare === "function") {
			kakaoShare(info.title, info.kakaoText, shareURL);
		}
		if (window.RRAnalytics) window.RRAnalytics.trackShare("talk_kakao");
	} else {
		if (typeof CopyToClipboard === "function") {
			CopyToClipboard(info.copyText, typeof popMsg !== "undefined" ? popMsg : "복사되었습니다.");
		}
		if (window.RRAnalytics) window.RRAnalytics.trackShare("talk_copy");
	}
}

function _rrRenderTalkHeader() {
	var cnt = _rrTalkState.normalCount;
	var latestActive = _rrTalkState.sortMode === "latest" ? " is-active" : "";
	var likesActive = _rrTalkState.sortMode === "likes" ? " is-active" : "";
	var titleHtml =
		"<div class='rr-talk-header-wrap'>" +
			"<div class='rr-talk-header-left'>" +
				"<span class='rr-talk-badge'>TALK</span>" +
				"<span class='rr-talk-title-text'>" + _rrEscapeHtml(detail_complex || "우리 단지") + " 랭커스톡</span>" +
				"<span class='rr-talk-count-pill'>" + cnt + "</span>" +
			"</div>" +
			(cnt > 1
				? "<div class='rr-talk-sort-group'>" +
					"<button type='button' class='rr-talk-sort-btn" + latestActive + "' onclick='setTalkSortMode(\"latest\")'>최신순</button>" +
					"<button type='button' class='rr-talk-sort-btn" + likesActive + "' onclick='setTalkSortMode(\"likes\")'>공감순</button>" +
				  "</div>"
				: "") +
		"</div>";
	$("#comment_title").html(titleHtml);
}

function _rrBuildEmptyTalkHtml() {
	var btnHtml = login_status
		? "<button type='button' id='btn_no_comment' class='rr-empty-cta' onClick='write_comment_modal()'><i class='fa-solid fa-pen'></i> " + tSafe("ui.report.comment_write_first", "첫 번째 랭커스톡 쓰기") + "</button>"
		: "<button type='button' id='btn_no_comment' class='rr-empty-cta' data-bs-toggle='modal' data-bs-target='#loginModal' onclick='closeTalkModal(\"commentListModal\"); showLogin();'><i class='fa-solid fa-right-to-bracket'></i> " + tSafe("ui.report.comment_login_write", "로그인 하고 랭커스톡 쓰기") + "</button>";

	return (
		"<div id='no_comment' class='rr-talk-empty'>" +
			"<div class='rr-talk-empty-icon'><i class='fa-regular fa-comments'></i></div>" +
			"<div class='rr-talk-empty-title'>" + tSafe("ui.report.comment_be_first", "첫 번째 랭커스톡의 주인공이 되어주세요!") + "</div>" +
			"<div class='rr-talk-empty-sub'>거주 경험, 교통·학군·커뮤니티 이야기를 이웃과 나눠보세요.</div>" +
			btnHtml +
		"</div>"
	);
}

function _rrRenderTalkList(scroll_pos) {
	_rrRenderTalkHeader();

	var isBlocked = _rrIsBlocked();
	var comment_html = "";
	var items = _rrTalkState.items.slice();

	if (items.length === 0) {
		comment_html += _rrBuildEmptyTalkHtml();
	} else {
		if (_rrTalkState.sortMode === "likes") {
			items.sort(function (a, b) {
				var la = Number(a[1].likeit) || 0;
				var lb = Number(b[1].likeit) || 0;
				if (lb !== la) return lb - la;
				return _rrToDate(b[1].written) - _rrToDate(a[1].written);
			});
		} else {
			items.sort(function (a, b) {
				return _rrToDate(b[1].written) - _rrToDate(a[1].written);
			});
		}

		var visibleItems = items.slice(0, _rrTalkState.visibleCount);
		var index = 0;

		visibleItems.forEach(function (doc) {
			var comment_id = doc[0];
			var data = doc[1] || {};
			var showhide = data.show;

			if (showhide !== "normal") {
				var restriction_text =
					showhide === "accused"
						? tSafe("ui.report.comment_hidden_accused", "신고에 의해 가리기 처리된 글입니다.")
						: tSafe("ui.report.comment_hidden_restricted", "부적절한 표현으로 가리기 처리된 글입니다.");
				comment_html +=
					"<div class='comment_wapper rr-comment-hidden'>" +
						"<div class='rr-hidden-msg'><i class='fa-regular fa-eye-slash'></i> " + restriction_text + "</div>" +
					"</div>";
				index += 1;
				return;
			}

			var ownerEmail = data.email || "";
			var ownerUid = data.uid || "";
			var maskedEmail = _rrMaskEmail(ownerEmail);
			var writtenDate = _rrToDate(data.written);
			var relTime = _rrFormatRelativeTime(writtenDate);
			var rawText = String(data.comment || "");
			var safeHtml = _rrFormatSafeCommentHtml(rawText);
			var likeCount = Number(data.likeit) || 0;
			var isLiked = Boolean(_rrTalkState.likedIds[comment_id]);
			var isMine = _rrIsMine(ownerUid, ownerEmail);

			_rrTalkState.rawCommentMap[comment_id] = rawText;

			var shareTitle = (detail_complex || "우리 단지") + "의 랭커스톡 | 입지분석은 리얼랭커스";
			_rrTalkState.shareMap[comment_id] = {
				title: shareTitle,
				kakaoText: shareTitle + "\n\n" + rawText,
				copyText: shareTitle + "\n\n" + rawText + "\n\n" + (typeof shareURL !== "undefined" ? shareURL : location.href)
			};

			comment_html += "<div class='comment_wapper' data-cid='" + _rrEscapeHtml(comment_id) + "'>";

			// Header line
			comment_html += "<div class='comment_line1'>";
			comment_html +=
				"<div class='rr-author-box'>" +
					"<span class='rr-avatar' style='background:" + _rrAvatarColor(ownerUid || ownerEmail) + ";'>" + _rrEscapeHtml(_rrAvatarInitial(ownerEmail)) + "</span>" +
					"<span class='rr-author-name'>" + _rrEscapeHtml(maskedEmail) + "</span>" +
					(isMine ? "<span class='rr-mine-badge'>내 글</span>" : "") +
					"<span class='rr-time-ago'>" + _rrEscapeHtml(relTime) + "</span>" +
				"</div>";
			comment_html +=
				"<button type='button' class='rr-report-btn' onClick='accuse_modal(\"" + _rrEscapeHtml(comment_id) + "\", \"" + _rrEscapeHtml(maskedEmail) + "\", " + index + ", \"" + _rrEscapeHtml(ownerUid) + "\")'>" +
					"<i class='fa-regular fa-flag'></i> " + tSafe("ui.report.comment_report_abuse", "신고") +
				"</button>";
			comment_html += "</div>";

			// Body line
			comment_html += "<div class='comment_line2'>";
			comment_html += "<div class='comment_content' id='comment_content_" + index + "'>" + safeHtml + "</div>";
			comment_html += "</div>";

			// Action bar
			comment_html += "<div class='comment_line3'>";
			comment_html +=
				"<div class='rr-actions-left'>" +
					"<button type='button' class='comment_options rr-like-btn" + (isLiked ? " is-liked" : "") + "' id='like_" + _rrEscapeHtml(comment_id) + "' onClick='likeit(\"" + _rrEscapeHtml(comment_id) + "\", \"" + _rrEscapeHtml(ownerUid) + "\")'>" +
						"<i class='fa-" + (isLiked ? "solid" : "regular") + " fa-heart'></i>" +
						"<span id='like_num_" + _rrEscapeHtml(comment_id) + "'>" + likeCount + "</span>" +
					"</button>" +
					(login_status
						? (isBlocked
							? "<span class='rr-action-chip is-disabled'><i class='fa-regular fa-comment-dots'></i> 답글 제한</span>"
							: "<button type='button' class='rr-action-chip' onClick='reply_modal(\"" + _rrEscapeHtml(comment_id) + "\")'><i class='fa-regular fa-comment-dots'></i> 답글</button>")
						: "<button type='button' class='rr-action-chip' data-bs-toggle='modal' data-bs-target='#loginModal' onclick='closeTalkModal(\"commentListModal\"); showLogin();'><i class='fa-regular fa-comment-dots'></i> 답글</button>") +
				"</div>";

			comment_html += "<div class='rr-actions-right'>";
			if (isMine) {
				if (isBlocked) {
					comment_html += "<span class='rr-text-btn is-disabled'>" + tSafe("ui.report.comment_edit", "수정") + "</span>";
				} else {
					comment_html += "<button type='button' class='rr-text-btn' onClick='modify_comment_modal(\"" + _rrEscapeHtml(comment_id) + "\")'>" + tSafe("ui.report.comment_edit", "수정") + "</button>";
				}
				comment_html += "<button type='button' class='rr-text-btn is-danger' onClick='delete_comment_question(\"" + _rrEscapeHtml(comment_id) + "\")'>" + tSafe("ui.report.comment_delete", "삭제") + "</button>";
			}
			comment_html += "<button type='button' class='rr-icon-btn' title='카카오톡 공유' onClick='shareTalkComment(\"" + _rrEscapeHtml(comment_id) + "\", \"kakao\")'><img src='./kakao_icon.png' alt='카카오' height='16'></button>";
			comment_html += "<button type='button' class='rr-icon-btn' title='복사' onClick='shareTalkComment(\"" + _rrEscapeHtml(comment_id) + "\", \"copy\")'><i class='fa-regular fa-copy'></i></button>";
			comment_html += "</div>";
			comment_html += "</div>";

			// Replies thread
			var reply_list = data.reply;
			if (reply_list && typeof reply_list === "object") {
				var reply_array = Object.entries(reply_list).filter(function (r) {
					return r[1] && r[1].show !== "deleted";
				});
				reply_array.sort(function (a, b) {
					return _rrToDate(a[1].written) - _rrToDate(b[1].written);
				});

				if (reply_array.length > 0) {
					comment_html += "<div class='comment_reply'>";
					for (var k = 0; k < reply_array.length; k++) {
						var replied_id = reply_array[k][0];
						var rData = reply_array[k][1] || {};
						var rShow = rData.show;

						if (rShow !== "normal") {
							var rRestText =
								rShow === "accused"
									? tSafe("ui.report.comment_hidden_accused", "신고에 의해 가리기 처리된 글입니다.")
									: tSafe("ui.report.comment_hidden_restricted", "부적절한 표현으로 가리기 처리된 글입니다.");
							comment_html +=
								"<div class='rr-reply-card rr-comment-hidden'>" +
									"<div class='rr-hidden-msg'><i class='fa-regular fa-eye-slash'></i> " + rRestText + "</div>" +
								"</div>";
							continue;
						}

						var rEmail = rData.email || "";
						var rUid = rData.uid || "";
						var rMasked = _rrMaskEmail(rEmail);
						var rRelTime = _rrFormatRelativeTime(_rrToDate(rData.written));
						var rRaw = String(rData.comment || "");
						var rSafeHtml = _rrFormatSafeCommentHtml(rRaw);
						var rLike = Number(rData.likeit) || 0;
						var rLiked = Boolean(_rrTalkState.likedIds[replied_id]);
						var rIsMine = _rrIsMine(rUid, rEmail);

						_rrTalkState.rawReplyMap[comment_id + "__" + replied_id] = rRaw;

						comment_html += "<div class='rr-reply-card'>";
						comment_html += "<div class='comment_line1 rr-reply-head'>";
						comment_html +=
							"<div class='rr-author-box'>" +
								"<span class='rr-avatar is-sm' style='background:" + _rrAvatarColor(rUid || rEmail) + ";'>" + _rrEscapeHtml(_rrAvatarInitial(rEmail)) + "</span>" +
								"<span class='rr-author-name'>" + _rrEscapeHtml(rMasked) + "</span>" +
								(rIsMine ? "<span class='rr-mine-badge'>내 답글</span>" : "") +
								"<span class='rr-time-ago'>" + _rrEscapeHtml(rRelTime) + "</span>" +
							"</div>";
						comment_html +=
							"<button type='button' class='rr-report-btn' onClick='accuse_reply_modal(\"" + _rrEscapeHtml(comment_id) + "\", \"" + _rrEscapeHtml(replied_id) + "\", \"" + _rrEscapeHtml(rMasked) + "\", \"" + _rrEscapeHtml(rUid) + "\")'>" +
								"<i class='fa-regular fa-flag'></i> " + tSafe("ui.report.comment_report_abuse", "신고") +
							"</button>";
						comment_html += "</div>";

						comment_html += "<div class='rr-reply-body'><div class='comment_content' id='" + _rrEscapeHtml(comment_id + "__" + replied_id) + "'>" + rSafeHtml + "</div></div>";

						comment_html += "<div class='rr-reply-actions'>";
						comment_html +=
							"<button type='button' class='comment_options rr-like-btn" + (rLiked ? " is-liked" : "") + "' id='like_" + _rrEscapeHtml(replied_id) + "' onClick='reply_likeit(\"" + _rrEscapeHtml(comment_id) + "\", \"" + _rrEscapeHtml(replied_id) + "\", \"" + _rrEscapeHtml(rUid) + "\")'>" +
								"<i class='fa-" + (rLiked ? "solid" : "regular") + " fa-heart'></i>" +
								"<span id='like_num_" + _rrEscapeHtml(replied_id) + "'>" + rLike + "</span>" +
							"</button>";
						if (rIsMine) {
							comment_html += "<div class='rr-actions-right'>";
							if (isBlocked) {
								comment_html += "<span class='rr-text-btn is-disabled'>" + tSafe("ui.report.comment_edit", "수정") + "</span>";
							} else {
								comment_html += "<button type='button' class='rr-text-btn' onClick='modify_reply_modal(\"" + _rrEscapeHtml(comment_id) + "\", \"" + _rrEscapeHtml(replied_id) + "\")'>" + tSafe("ui.report.comment_edit", "수정") + "</button>";
							}
							comment_html += "<button type='button' class='rr-text-btn is-danger' onClick='delete_reply_question(\"" + _rrEscapeHtml(comment_id) + "\", \"" + _rrEscapeHtml(replied_id) + "\")'>" + tSafe("ui.report.comment_delete", "삭제") + "</button>";
							comment_html += "</div>";
						}
						comment_html += "</div>";
						comment_html += "</div>";
					}
					comment_html += "</div>";
				}
			}

			comment_html += "</div>";
			index += 1;
		});

		if (items.length > visibleItems.length || (_rrTalkState.storageMode === "subcollection" && _rrTalkState.hasMoreRemote)) {
			var remain = items.length - visibleItems.length;
			var moreLabel = remain > 0 ? ("랭커스톡 더 보기 (" + remain + "개 남음)") : "랭커스톡 더 보기";
			comment_html +=
				"<div class='rr-load-more-wrap'>" +
					"<button type='button' class='rr-load-more-btn' onclick='loadMoreTalkComments()'>" +
						"<i class='fa-solid fa-chevron-down'></i> " + moreLabel +
					"</button>" +
				"</div>";
		}
	}

	$("#comment_list").html(comment_html);

	if (scroll_pos === "end") {
		$("#comment_list").scrollTop($("#comment_list").prop("scrollHeight"));
	} else if (scroll_pos === "top") {
		$("#comment_list").scrollTop(0);
	}
}

function _rrSyncUserLikedState() {
	if (!login_status || !temp_uid || temp_uid === "abcdefghijklmnopqrstuvwxyz" || !selectedSubRegion) return;
	comment_db
		.collection("realrankus_comment")
		.doc(selectedSubRegion)
		.collection(temp_uid)
		.where("like", "==", true)
		.get()
		.then(function (qs) {
			var map = {};
			qs.forEach(function (d) {
				map[d.id] = true;
				var $btn = $("#like_" + d.id);
				if ($btn.length) {
					$btn.addClass("is-liked");
					$btn.find("i").removeClass("fa-regular").addClass("fa-solid");
				}
			});
			_rrTalkState.likedIds = map;
		})
		.catch(function () {});
}

var _rrCommentRequest = 0;

function read_comment(scroll_pos) {
	if (!docRef || typeof docRef.get !== "function") {
		console.warn("read_comment: docRef is not initialized or invalid. Skipping comment fetch.");
		return;
	}

	_rrTalkState.rawCommentMap = {};
	_rrTalkState.rawReplyMap = {};
	_rrTalkState.shareMap = {};
	if (scroll_pos === "top" || !scroll_pos) {
		_rrTalkState.visibleCount = 20;
	}

	$("#comment_title").html("<div class='rr-talk-header-wrap'><span class='rr-talk-badge'>TALK</span><span class='rr-talk-title-text'>" + _rrEscapeHtml(detail_complex || "우리 단지") + " 랭커스톡</span></div>");

	var requestedRef = docRef;
	var request = ++_rrCommentRequest;
	function current() {
		return request === _rrCommentRequest && requestedRef === docRef;
	}

	$("#comment_popTitle").html(
		"<div><i class='fa-regular fa-comment'></i>&nbsp;&nbsp;" +
		(window.LANG === "en" ? "RankusTalk" : "우리 단지 랭커스톡") +
		"</div>"
	);
	$("#comment_sample").html("<div class='spinner-border spinner-border-sm' role='status'></div>");

	// 내 공감 상태를 댓글 쿼리와 병렬로 미리 동기화
	_rrSyncUserLikedState();

	var fetchPosts = function () {
		return requestedRef.collection("posts").orderBy("written", "desc").limit(20).get().then(function (postsSnap) {
			if (postsSnap && !postsSnap.empty) {
				var entries = postsSnap.docs.map(function (d) { return [d.id, d.data()]; });
				return {
					mode: "subcollection",
					entries: entries,
					lastDocSnap: postsSnap.docs[postsSnap.docs.length - 1],
					hasMoreRemote: postsSnap.docs.length >= 20
				};
			}
			// 마이그레이션 전 레거시 단일 문서 폴백
			return requestedRef.get().then(function (legacySnap) {
				var legacyData = legacySnap.exists && legacySnap.data() ? legacySnap.data() : {};
				var legacyEntries = Object.entries(legacyData).filter(function (entry) {
					return String(entry[0]).indexOf("comment_") === 0 && entry[1] && typeof entry[1] === "object";
				});
				return {
					mode: legacyEntries.length > 0 ? "legacy" : "subcollection",
					entries: legacyEntries,
					lastDocSnap: null,
					hasMoreRemote: false
				};
			});
		});
	};

	var runCommentQuery = typeof rrRetryWithBackoff === "function"
		? rrRetryWithBackoff(
			fetchPosts,
			{ label: "comments", retries: 2, timeoutMs: 7000, baseDelayMs: 600, isCurrent: current }
		)
		: rrWithTimeout(retryOnce(fetchPosts), "comments", 7000);

	runCommentQuery
		.then(function (result) {
			if (!current()) return;
			_rrTalkState.storageMode = result.mode;
			_rrTalkState.lastDocSnap = result.lastDocSnap;
			_rrTalkState.hasMoreRemote = result.hasMoreRemote;

			var rawEntries = result.entries || [];
			var nonDeleted = rawEntries.filter(function (entry) {
				return entry[1] && entry[1].show !== "deleted";
			});
			var normalOnly = nonDeleted.filter(function (entry) {
				return entry[1].show === "normal";
			});

			normalOnly.sort(function (a, b) {
				return _rrToDate(b[1].written) - _rrToDate(a[1].written);
			});

			_rrTalkState.items = nonDeleted;
			_rrTalkState.normalCount = normalOnly.length;
			if (!result.hasMoreRemote) {
				_rrSyncMarkerTalkCount(typeof selectedSubRegion !== "undefined" ? selectedSubRegion : "", typeof detail_searchCode !== "undefined" ? detail_searchCode : "", normalOnly.length);
			}

			if (typeof shortRegionName === "function") {
				localSearchText = shortRegionName($("#sido option:selected").text() + " " + $("#gungu option:selected").text());
			}

			var popIcon = normalOnly.length === 0 ? "fa-regular" : "fa-solid";
			var countLabel = result.hasMoreRemote ? (normalOnly.length + "+") : String(normalOnly.length);
			$("#comment_popTitle").html(
				"<div><i class='" + popIcon + " fa-comment'></i>&nbsp;&nbsp;" +
				tSafe("ui.report.comment_pop_title", "{count}개의 우리 단지 랭커스톡").replace("{count}", countLabel) +
				"</div>"
			);

			// Sample ticker (safe against empty normalOnly -> never renders "undefined")
			var limit_count = isMobile ? 28 : 35;
			var samplePool = [];
			for (var i = 0; i < Math.min(normalOnly.length, 10); i++) {
				var txt = String(normalOnly[i][1].comment || "").replace(/\s+/g, " ").trim();
				if (txt) {
					samplePool.push(txt.length > limit_count ? txt.substring(0, limit_count) + "..." : txt);
				}
			}
			if (samplePool.length === 0) {
				samplePool = default_comment.slice();
			} else if (samplePool.length < 5) {
				var needed = 5 - samplePool.length;
				for (var j = 0; j < needed; j++) {
					samplePool.push(default_comment[Math.floor(Math.random() * default_comment.length)]);
				}
			}

			$("#comment_sample").html("<div>" + _rrEscapeHtml(samplePool[0]) + "</div>");
			clearInterval(window.commentSampleInterval);
			window.commentSampleInterval = setInterval(function () {
				var rIdx = Math.floor(Math.random() * samplePool.length);
				$("#comment_sample").html("<div>" + _rrEscapeHtml(samplePool[rIdx]) + "</div>");
			}, 5000);

			_rrRenderTalkList(scroll_pos);
		})
		.catch(function (error) {
			console.error("Comments load failed:", error);
			if (!current()) return;
			clearInterval(window.commentSampleInterval);
			$("#comment_popTitle").html(
				"<div><i class='fa-regular fa-comment'></i>&nbsp;&nbsp;" +
				(window.LANG === "en" ? "RankusTalk" : "우리 단지 랭커스톡") +
				"</div>"
			);
			var msg = window.LANG === "en" ? "Comments unavailable" : "랭커스톡을 불러오지 못했어요";
			var $retryNode = typeof rrBuildRetryBar === "function"
				? rrBuildRetryBar(msg, function () { read_comment("top"); })
				: $("<button type='button' class='rr-retry-btn'></button>").text(msg).on("click", function (event) {
					event.stopPropagation();
					read_comment("top");
				});
			$("#comment_sample").empty().append($retryNode);
		});

	$("#commentWrapper").show();
}

function _rrToggleLike(targetId, postDocId, subFieldPath, legacyFieldPath) {
	if (!login_status || !temp_uid || temp_uid === "" || temp_uid === "abcdefghijklmnopqrstuvwxyz") {
		_rrPromptLoginModal("로그인 후에 공감(좋아요)을 해 주세요!", "commentListModal", true);
		return;
	}
	if (!docRef || _rrTalkState.likeInFlight[targetId]) return;
	_rrTalkState.likeInFlight[targetId] = true;

	var userLikeRef = comment_db
		.collection("realrankus_comment")
		.doc(selectedSubRegion)
		.collection(temp_uid)
		.doc(targetId);

	var $btn = $("#like_" + targetId);
	var $num = $("#like_num_" + targetId);

	userLikeRef
		.get()
		.then(function (field) {
			var wasLiked = field.exists && Boolean(field.data().like);
			var nextLiked = !wasLiked;
			var delta = nextLiked ? 1 : -1;

			// Optimistic UI update
			var curVal = Math.max(0, Number($num.text()) || 0);
			var nextVal = Math.max(0, curVal + delta);
			$num.text(nextVal);
			if (nextLiked) {
				$btn.addClass("is-liked");
				$btn.find("i").removeClass("fa-regular").addClass("fa-solid");
				_rrTalkState.likedIds[targetId] = true;
			} else {
				$btn.removeClass("is-liked");
				$btn.find("i").removeClass("fa-solid").addClass("fa-regular");
				delete _rrTalkState.likedIds[targetId];
			}

			var targetUpdatePromise = _rrTalkState.storageMode === "subcollection"
				? docRef.collection("posts").doc(postDocId).update({ [subFieldPath]: firebase.firestore.FieldValue.increment(delta) })
				: docRef.update({ [legacyFieldPath]: firebase.firestore.FieldValue.increment(delta) });

			return Promise.all([
				userLikeRef.set({ like: nextLiked, dislike: false }),
				targetUpdatePromise
			]).then(function () {
				if (nextLiked && window.RRAnalytics) window.RRAnalytics.trackFunnel("talk_like");
			}).catch(function (err) {
				// Rollback UI on failure
				$num.text(curVal);
				if (wasLiked) {
					$btn.addClass("is-liked");
					$btn.find("i").removeClass("fa-regular").addClass("fa-solid");
					_rrTalkState.likedIds[targetId] = true;
				} else {
					$btn.removeClass("is-liked");
					$btn.find("i").removeClass("fa-solid").addClass("fa-regular");
					delete _rrTalkState.likedIds[targetId];
				}
				console.error("Like toggle failed:", err);
			});
		})
		.finally(function () {
			delete _rrTalkState.likeInFlight[targetId];
		});
}

function likeit(comment_id, user_id, like_num) {
	_rrToggleLike(comment_id, comment_id, "likeit", comment_id + ".likeit");
}

function reply_likeit(comment_id, reply_id, user_id, like_num) {
	_rrToggleLike(reply_id, comment_id, "reply." + reply_id + ".likeit", comment_id + ".reply." + reply_id + ".likeit");
}

function _rrBindCharCounter(inputSel, counterSel, maxLen, rewardMinChars) {
	var $input = $(inputSel);
	var $counter = $(counterSel);
	$input.off(".rrcount").on("input.rrcount keyup.rrcount paste.rrcount change.rrcount", function () {
		var val = $(this).val() || "";
		var len = val.length;
		var nonSpaceLen = val.replace(/\s/g, "").length;
		var lenHtml = len > maxLen ? "<span style='color:#e11d48;font-weight:700;'>" + len + "</span>" : "<span>" + len + "</span>";
		var extra = "";
		if (rewardMinChars && rewardMinChars > 0) {
			if (nonSpaceLen >= rewardMinChars) {
				extra = " <span class='rr-reward-ok'><i class='fa-solid fa-check'></i> 조회권 리워드 조건 충족</span>";
			} else {
				extra = " <span class='rr-reward-wait'>(공백제외 " + nonSpaceLen + "/" + rewardMinChars + "자)</span>";
			}
		}
		$counter.html(lenHtml + " / " + maxLen + extra);
	});
}

function write_comment_modal() {
	var title_html = "<div class='rr-submodal-title'><span class='rr-talk-badge'>TALK</span> " + tSafe("ui.report.comment_write_title", "우리단지 랭커스톡 작성") + "</div>";

	var talkRewardBannerHtml = "";
	var showRewardGuide = false;
	if (window.PredTicketManager && typeof window.PredTicketManager.getStatus === "function") {
		var tSt = window.PredTicketManager.getStatus();
		if (!tSt.unlimited) {
			var talkRewardAmt = (window.PredTicketManager && window.PredTicketManager.TALK_REWARD) || 1;
			if (tSt.hasTalkRewardToday) {
				talkRewardBannerHtml = "<div class='rr-reward-banner is-done'><i class='fa-solid fa-circle-check'></i> 오늘 랭커스톡 가격예측 조회권(+" + talkRewardAmt + "회) 적립 완료</div>";
			} else {
				showRewardGuide = true;
				talkRewardBannerHtml = "<div class='rr-reward-banner is-active'><i class='fa-solid fa-ticket'></i> 오늘 첫 랭커스톡(20자 이상) 작성 시 가격예측 조회권 +" + talkRewardAmt + "회 지급! (최대 6회)</div>";
			}
		}
	}

	var comment_html =
		"<div class='rr-form-wrap'>" +
			talkRewardBannerHtml +
			"<div id='comment_write_notice' class='rr-notice-card'>" +
				"<div class='rr-notice-title'><i class='fa-solid fa-shield-heart'></i> " + tSafe("ui.report.comment_notice_header", "건강한 랭커스톡을 만들어주세요!") + "</div>" +
				"<ul class='write_notice'>" +
					"<li>" + tSafe("ui.report.comment_notice_item1", "다른 사람 비방, 불쾌감 유발, 욕설은 임의로 삭제됩니다.") + "</li>" +
					"<li>" + tSafe("ui.report.comment_notice_item2", "영리 목적의 게시글은 임의로 삭제됩니다.") + "</li>" +
				"</ul>" +
			"</div>" +
			"<div class='writing_id rr-writer-chip'><i class='fa-solid fa-user-pen'></i> " + _rrEscapeHtml(shown_email || "") + "</div>" +
			"<textarea id='comment_input' class='rr-textarea' rows='5' wrap='soft' maxlength='1000' placeholder='단지의 장점, 교통, 학군, 실거주 후기 등을 자유롭게 남겨주세요.'></textarea>" +
			"<div id='writing_counter' class='rr-counter'>0 / 1000</div>" +
		"</div>";

	var yesno_html =
		"<button type='button' class='btn_no rr-btn-cancel' onClick='closeTalkModal(\"commentModifyModal\")'>" + tSafe("ui.report.comment_cancel", "취소") + "</button>" +
		"<button type='button' id='btnTalkSubmit' class='btn_yes rr-btn-submit' onClick='write_comment()'>" + tSafe("ui.report.comment_submit", "등록") + "</button>";

	$("#commentModifyModalLabel").html(title_html);
	$("#commentModifyModal .rrTalkSubBody, #commentModifyModal .modal-body").html(comment_html).css({ background: "#ffffff" });
	$("#commentModifyModal .rrTalkSubFooter, #commentModifyModal .modal-footer").html(yesno_html).css({ "grid-template-columns": "1fr 1fr" });

	openTalkModal("commentModifyModal");
	setTimeout(function () { $("#comment_input").focus(); }, 180);
	_rrBindCharCounter("#comment_input", "#writing_counter", 1000, showRewardGuide ? 20 : 0);
}

async function _rrResolveVerifiedAuth() {
	var authEmail = "";
	var authUid = "";
	if (typeof window.ensureVerifiedAuth === "function") {
		var authRes = await window.ensureVerifiedAuth();
		if (authRes && authRes.ok && authRes.uid && authRes.email && authRes.email !== "abc@abc.com") {
			authUid = authRes.uid;
			authEmail = authRes.email;
		}
	} else if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) {
		var cu = firebase.auth().currentUser;
		if (cu.uid && cu.uid !== "abcdefghijklmnopqrstuvwxyz" && cu.email && cu.email !== "abc@abc.com") {
			authUid = cu.uid;
			authEmail = cu.email;
		}
	}
	return { uid: authUid, email: authEmail };
}

async function write_comment() {
	if (_rrTalkState.submitInFlight) return;
	var written_comment = ($("#comment_input").val() || "").trim();
	var written_checker = written_comment.replace(/\s/g, "");

	if (written_checker === "") {
		alert(tSafe("ui.report.comment_validation_empty", "랭커스톡 작성 후 등록해 주세요!"));
		$("#comment_input").val("");
		return;
	}
	if (written_comment.length > 1000) {
		alert(tSafe("ui.report.comment_validation_length_1000", "최대 1000글자 까지 등록할 수 있어요!"));
		return;
	}

	_rrTalkState.submitInFlight = true;
	$("#btnTalkSubmit").prop("disabled", true).text("등록 중...");

	try {
		var auth = await _rrResolveVerifiedAuth();
		if (!auth.uid || !auth.email) {
			alert("로그인 세션을 확인할 수 없습니다. 다시 로그인 후 작성해 주세요.");
			closeTalkModal("commentModifyModal");
			if (typeof showLogin === "function") showLogin();
			return;
		}

		var now = new Date();
		var str_now = Number(now);
		var postId = "comment_" + str_now;
		var postPayload = {
			postId: postId,
			regionKey: typeof selectedSubRegion !== "undefined" ? String(selectedSubRegion || "") : "",
			complexCode: String(detail_searchCode || ""),
			email: auth.email,
			uid: auth.uid,
			comment: written_comment,
			written: now,
			likeit: 0,
			show: "normal",
			complex_name: detail_complex,
			complex_code: detail_searchCode
		};

		await docRef.collection("posts").doc(postId).set(postPayload);
		if (typeof sendTelegram_message === "function") sendTelegram_message({ [postId]: postPayload });
		read_comment("top");
		handleTalkTicketRewardAfterPost(written_comment);
		if (window.RRAnalytics) window.RRAnalytics.trackFunnel("talk_post");
		if (window.RealrankusPersonalization && typeof window.RealrankusPersonalization.recordMyTalk === "function") {
			window.RealrankusPersonalization.recordMyTalk({
				talkId: "comment_" + str_now,
				type: "post",
				complexName: detail_complex || "",
				complexCode: String(detail_searchCode || ""),
				regionKey: typeof selectedSubRegion !== "undefined" ? String(selectedSubRegion || "") : "",
				sido: typeof selectedRegion !== "undefined" ? String(selectedRegion || "") : "",
				text: written_comment,
				createdAt: str_now
			});
		}
		closeTalkModal("commentModifyModal");
		$("#comment_input").val("");
	} catch (error) {
		console.error("Error writing comment:", error);
		alert("등록 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.");
	} finally {
		_rrTalkState.submitInFlight = false;
		$("#btnTalkSubmit").prop("disabled", false).text(tSafe("ui.report.comment_submit", "등록"));
	}
}

function handleTalkTicketRewardAfterPost(writtenText) {
	if (!window.PredTicketManager || typeof window.PredTicketManager.grantRankusTalkReward !== "function") return;
	window.PredTicketManager.grantRankusTalkReward(writtenText)
		.then(function (r) {
			if (!r || typeof toastr === "undefined") return;
			if (r.granted && r.added > 0) {
				toastr.success("랭커스톡 등록 완료! 가격예측 조회권 +" + r.added + "회가 지급되었습니다. (보유 " + r.status.total + "회)");
				setWriteBox();
			} else if (r.reason === "too_short" && r.status && !r.status.hasTalkRewardToday && !r.status.unlimited) {
				var talkRewardAmt = (window.PredTicketManager && window.PredTicketManager.TALK_REWARD) || 1;
				toastr.info("랭커스톡이 등록되었습니다. (공백 제외 " + (r.minChars || 20) + "자 이상 작성 시 가격예측 조회권 +" + talkRewardAmt + "회 지급)");
			} else if (r.reason === "already_full") {
				toastr.info("랭커스톡이 등록되었습니다. (보유 조회권이 최대 6회로 가득 차 있습니다)");
			}
		})
		.catch(function () {});
}

function addData(doc, writtenText) {
	return docRef.update(doc).then(function () {
		if (typeof sendTelegram_message === "function") sendTelegram_message(doc);
		read_comment("top");
		handleTalkTicketRewardAfterPost(writtenText);
	});
}

function setData(doc, writtenText) {
	return docRef.set(doc).then(function () {
		if (typeof sendTelegram_message === "function") sendTelegram_message(doc);
		read_comment("top");
		handleTalkTicketRewardAfterPost(writtenText);
	});
}

function reply_modal(comment_id) {
	var title_html = "<div class='rr-submodal-title'><span class='rr-talk-badge'>REPLY</span> " + tSafe("ui.report.comment_reply_title", "답글 작성") + "</div>";

	var comment_html =
		"<div class='rr-form-wrap'>" +
			"<div id='comment_write_notice' class='rr-notice-card'>" +
				"<div class='rr-notice-title'><i class='fa-solid fa-shield-heart'></i> " + tSafe("ui.report.comment_notice_header", "건강한 랭커스톡을 만들어주세요!") + "</div>" +
				"<ul class='write_notice'>" +
					"<li>" + tSafe("ui.report.comment_notice_item1", "다른 사람 비방, 불쾌감 유발, 욕설은 임의로 삭제됩니다.") + "</li>" +
					"<li>" + tSafe("ui.report.comment_notice_item2", "영리 목적의 게시글은 임의로 삭제됩니다.") + "</li>" +
				"</ul>" +
			"</div>" +
			"<div class='writing_id rr-writer-chip'><i class='fa-solid fa-user-pen'></i> " + _rrEscapeHtml(shown_email || "") + "</div>" +
			"<textarea id='comment_input' class='rr-textarea' rows='4' wrap='soft' maxlength='500' placeholder='답글을 입력해 주세요.'></textarea>" +
			"<div id='writing_counter' class='rr-counter'>0 / 500</div>" +
		"</div>";

	var yesno_html =
		"<button type='button' class='btn_no rr-btn-cancel' onClick='closeTalkModal(\"commentModifyModal\")'>" + tSafe("ui.report.comment_cancel", "취소") + "</button>" +
		"<button type='button' id='btnReplySubmit' class='btn_yes rr-btn-submit' onClick='reply_comment(\"" + _rrEscapeHtml(comment_id) + "\")'>" + tSafe("ui.report.comment_submit", "등록") + "</button>";

	$("#commentModifyModalLabel").html(title_html);
	$("#commentModifyModal .rrTalkSubBody, #commentModifyModal .modal-body").html(comment_html).css({ background: "#ffffff" });
	$("#commentModifyModal .rrTalkSubFooter, #commentModifyModal .modal-footer").html(yesno_html).css({ "grid-template-columns": "1fr 1fr" });

	openTalkModal("commentModifyModal");
	setTimeout(function () { $("#comment_input").focus(); }, 180);
	_rrBindCharCounter("#comment_input", "#writing_counter", 500, 0);
}

async function reply_comment(comment_id) {
	if (_rrTalkState.submitInFlight) return;
	var written_comment = ($("#comment_input").val() || "").trim();
	var written_checker = written_comment.replace(/\s/g, "");

	if (written_checker === "") {
		alert(tSafe("ui.report.comment_validation_reply_empty", "댓글 작성 후 등록해 주세요!"));
		$("#comment_input").val("");
		return;
	}
	if (written_comment.length > 500) {
		alert(tSafe("ui.report.comment_validation_length_500", "최대 500글자 까지 등록할 수 있어요!"));
		return;
	}

	_rrTalkState.submitInFlight = true;
	$("#btnReplySubmit").prop("disabled", true).text("등록 중...");

	try {
		var auth = await _rrResolveVerifiedAuth();
		if (!auth.uid || !auth.email) {
			alert("로그인 세션을 확인할 수 없습니다. 다시 로그인 후 작성해 주세요.");
			closeTalkModal("commentModifyModal");
			if (typeof showLogin === "function") showLogin();
			return;
		}

		var now = new Date();
		var str_now = Number(now);
		var docData = {
			email: auth.email,
			uid: auth.uid,
			comment: written_comment,
			written: now,
			likeit: 0,
			show: "normal",
			complex_name: detail_complex,
			complex_code: detail_searchCode
		};

		if (_rrTalkState.storageMode === "subcollection") {
			await docRef.collection("posts").doc(comment_id).update({
				["reply.reply_" + str_now]: docData
			});
		} else {
			await docRef.update({
				[comment_id + ".reply.reply_" + str_now]: docData
			});
		}
		if (window.RRAnalytics) window.RRAnalytics.trackFunnel("talk_reply");
		closeTalkModal("commentModifyModal");
		if (typeof sendTelegram_message === "function") sendTelegram_message(docData);
		read_comment(comment_id);
		$("#comment_input").val("");
	} catch (error) {
		console.error("Error adding reply:", error);
		alert("답글 등록 중 오류가 발생했습니다.");
	} finally {
		_rrTalkState.submitInFlight = false;
		$("#btnReplySubmit").prop("disabled", false).text(tSafe("ui.report.comment_submit", "등록"));
	}
}

function modify_reply_modal(parent_id, reply_id) {
	var raw = _rrTalkState.rawReplyMap[parent_id + "__" + reply_id];
	if (raw === undefined) {
		raw = ($("#" + parent_id + "__" + reply_id).text() || "").trim();
	}

	var title_html = "<div class='rr-submodal-title'><span class='rr-talk-badge'>EDIT</span> " + tSafe("ui.report.comment_edit_reply_title", "답글 수정") + "</div>";
	var modify_html =
		"<div class='rr-form-wrap'>" +
			"<div class='writing_id rr-writer-chip'><i class='fa-solid fa-user-pen'></i> " + _rrEscapeHtml(shown_email || "") + "</div>" +
			"<textarea id='comment_modify_input' class='rr-textarea' rows='4' wrap='soft' maxlength='500'></textarea>" +
			"<div id='modify_counter' class='rr-counter'>" + raw.length + " / 500</div>" +
		"</div>";

	var yesno_html =
		"<button type='button' class='btn_no rr-btn-cancel' onClick='closeTalkModal(\"commentModifyModal\")'>" + tSafe("ui.report.comment_cancel", "취소") + "</button>" +
		"<button type='button' id='btnModifySubmit' class='btn_yes rr-btn-submit' onClick='modify_reply_comment(\"" + _rrEscapeHtml(parent_id) + "\", \"" + _rrEscapeHtml(reply_id) + "\")'>" + tSafe("ui.report.comment_edit", "수정") + "</button>";

	$("#commentModifyModalLabel").html(title_html);
	$("#commentModifyModal .rrTalkSubBody, #commentModifyModal .modal-body").html(modify_html).css({ background: "#ffffff" });
	$("#commentModifyModal .rrTalkSubFooter, #commentModifyModal .modal-footer").html(yesno_html).css({ "grid-template-columns": "1fr 1fr" });

	$("#comment_modify_input").val(raw);
	openTalkModal("commentModifyModal");
	setTimeout(function () { $("#comment_modify_input").focus(); }, 180);
	_rrBindCharCounter("#comment_modify_input", "#modify_counter", 500, 0);
}

function modify_reply_comment(parent_id, reply_id) {
	if (_rrTalkState.submitInFlight) return;
	var updated_comment = ($("#comment_modify_input").val() || "").trim();
	if (!updated_comment.replace(/\s/g, "")) {
		alert(tSafe("ui.report.comment_validation_reply_empty", "댓글 작성 후 등록해 주세요!"));
		return;
	}
	if (updated_comment.length > 500) {
		alert(tSafe("ui.report.comment_validation_length_500", "최대 500글자 까지 등록할 수 있어요!"));
		return;
	}

	_rrTalkState.submitInFlight = true;
	$("#btnModifySubmit").prop("disabled", true).text("수정 중...");

	var now = new Date();
	var updatePromise = _rrTalkState.storageMode === "subcollection"
		? docRef.collection("posts").doc(parent_id).update({
			["reply." + reply_id + ".comment"]: updated_comment,
			["reply." + reply_id + ".written"]: now
		})
		: docRef.update({
			[parent_id + ".reply." + reply_id + ".comment"]: updated_comment,
			[parent_id + ".reply." + reply_id + ".written"]: now
		});
	updatePromise
		.then(function () {
			closeTalkModal("commentModifyModal");
			read_comment(reply_id);
		})
		.catch(function (error) {
			console.error("Error modifying reply:", error);
			alert("수정 중 오류가 발생했습니다.");
		})
		.finally(function () {
			_rrTalkState.submitInFlight = false;
			$("#btnModifySubmit").prop("disabled", false).text(tSafe("ui.report.comment_edit", "수정"));
		});
}

function delete_reply_question(parent_id, reply_id) {
	$("#commentModal .rrTalkHeader, #commentModal .modal-header").hide();
	$("#commentModal .rrTalkConfirmBody, #commentModal .modal-body")
		.css({ "text-align": "center", height: "6.5em", display: "grid", "align-content": "center", "font-weight": "600", color: "#0f172a" })
		.html(tSafe("ui.report.comment_delete_confirm", "정말 삭제할까요?"));

	var yesno_html =
		"<div class='footer_button'><button type='button' class='btn_no rr-btn-cancel' onClick='closeTalkModal(\"commentModal\")'>" + tSafe("ui.report.comment_no", "아니요") + "</button></div>" +
		"<div class='footer_button'><button type='button' class='btn_yes rr-btn-submit' onClick='delete_reply(\"" + _rrEscapeHtml(parent_id) + "\", \"" + _rrEscapeHtml(reply_id) + "\")'>" + tSafe("ui.report.comment_yes", "예") + "</button></div>";

	$("#commentModal .rrTalkSubFooter, #commentModal .modal-footer")
		.css({ display: "grid", "grid-template-columns": "1fr 1fr", "justify-items": "stretch", gap: "8px" })
		.html(yesno_html);
	openTalkModal("commentModal");
}

function delete_reply(parent_id, reply_id) {
	var delPromise = _rrTalkState.storageMode === "subcollection"
		? docRef.collection("posts").doc(parent_id).update({
			["reply." + reply_id]: firebase.firestore.FieldValue.delete()
		})
		: docRef.update({
			[parent_id + ".reply." + reply_id]: firebase.firestore.FieldValue.delete()
		});
	delPromise
		.then(function () {
			closeTalkModal("commentModal");
			read_comment(parent_id);
		})
		.catch(function (error) {
			console.error("Error deleting reply:", error);
		});
}

function modify_comment_modal(comment_id, fallbackComment) {
	var raw = _rrTalkState.rawCommentMap[comment_id];
	if (raw === undefined) {
		raw = String(fallbackComment || "").replace(/<br\s*\/?>/gi, "\n");
	}

	var title_html = "<div class='rr-submodal-title'><span class='rr-talk-badge'>EDIT</span> " + tSafe("ui.report.comment_edit_title", "우리 단지 랭커스톡 수정") + "</div>";
	var modify_html =
		"<div class='rr-form-wrap'>" +
			"<div class='writing_id rr-writer-chip'><i class='fa-solid fa-user-pen'></i> " + _rrEscapeHtml(shown_email || "") + "</div>" +
			"<textarea id='comment_modify_input' class='rr-textarea' rows='5' wrap='soft' maxlength='1000'></textarea>" +
			"<div id='modify_counter' class='rr-counter'>" + raw.length + " / 1000</div>" +
		"</div>";

	var yesno_html =
		"<button type='button' class='btn_no rr-btn-cancel' onClick='closeTalkModal(\"commentModifyModal\")'>" + tSafe("ui.report.comment_cancel", "취소") + "</button>" +
		"<button type='button' id='btnModifySubmit' class='btn_yes rr-btn-submit' onClick='modify_comment(\"" + _rrEscapeHtml(comment_id) + "\")'>" + tSafe("ui.report.comment_edit", "수정") + "</button>";

	$("#commentModifyModalLabel").html(title_html);
	$("#commentModifyModal .rrTalkSubBody, #commentModifyModal .modal-body").html(modify_html).css({ background: "#ffffff" });
	$("#commentModifyModal .rrTalkSubFooter, #commentModifyModal .modal-footer").html(yesno_html).css({ "grid-template-columns": "1fr 1fr" });

	$("#comment_modify_input").val(raw);
	openTalkModal("commentModifyModal");
	setTimeout(function () { $("#comment_modify_input").focus(); }, 180);
	_rrBindCharCounter("#comment_modify_input", "#modify_counter", 1000, 0);
}

function modify_comment(comment_id) {
	if (_rrTalkState.submitInFlight) return;
	var updated_comment = ($("#comment_modify_input").val() || "").trim();
	if (!updated_comment.replace(/\s/g, "")) {
		alert(tSafe("ui.report.comment_validation_empty", "랭커스톡 작성 후 등록해 주세요!"));
		return;
	}
	if (updated_comment.length > 1000) {
		alert(tSafe("ui.report.comment_validation_length_1000", "최대 1000글자 까지 등록할 수 있어요!"));
		return;
	}

	_rrTalkState.submitInFlight = true;
	$("#btnModifySubmit").prop("disabled", true).text("수정 중...");

	var now = new Date();
	var modPromise = _rrTalkState.storageMode === "subcollection"
		? docRef.collection("posts").doc(comment_id).update({
			comment: updated_comment,
			written: now
		})
		: docRef.update({
			[comment_id + ".comment"]: updated_comment,
			[comment_id + ".written"]: now
		});
	modPromise
		.then(function () {
			closeTalkModal("commentModifyModal");
			read_comment(comment_id);
		})
		.catch(function (error) {
			console.error("Error modifying comment:", error);
			alert("수정 중 오류가 발생했습니다.");
		})
		.finally(function () {
			_rrTalkState.submitInFlight = false;
			$("#btnModifySubmit").prop("disabled", false).text(tSafe("ui.report.comment_edit", "수정"));
		});
}

function delete_comment_question(comment_id) {
	$("#commentModal .rrTalkHeader, #commentModal .modal-header").hide();
	$("#commentModal .rrTalkConfirmBody, #commentModal .modal-body")
		.css({ "text-align": "center", height: "6.5em", display: "grid", "align-content": "center", "font-weight": "600", color: "#0f172a" })
		.html(tSafe("ui.report.comment_delete_confirm", "정말 삭제할까요?"));

	var yesno_html =
		"<div class='footer_button'><button type='button' class='btn_no rr-btn-cancel' onClick='closeTalkModal(\"commentModal\")'>" + tSafe("ui.report.comment_no", "아니요") + "</button></div>" +
		"<div class='footer_button'><button type='button' class='btn_yes rr-btn-submit' onClick='delete_comment(\"" + _rrEscapeHtml(comment_id) + "\")'>" + tSafe("ui.report.comment_yes", "예") + "</button></div>";

	$("#commentModal .rrTalkSubFooter, #commentModal .modal-footer")
		.css({ display: "grid", "grid-template-columns": "1fr 1fr", "justify-items": "stretch", gap: "8px" })
		.html(yesno_html);
	openTalkModal("commentModal");
}

function delete_comment(comment_id) {
	var delPromise = _rrTalkState.storageMode === "subcollection"
		? docRef.collection("posts").doc(comment_id).delete()
		: docRef.update({
			[comment_id]: firebase.firestore.FieldValue.delete()
		});
	delPromise
		.then(function () {
			closeTalkModal("commentModal");
			read_comment("top");
		})
		.catch(function (error) {
			console.error("Error deleting comment:", error);
		});
}

function _rrBuildAccuseFormHtml(targetDesc) {
	return (
		"<div class='rr-form-wrap'>" +
			"<div class='writing_id rr-accuse-target'><i class='fa-solid fa-triangle-exclamation'></i> " + targetDesc + "</div>" +
			"<div id='accuse_selection' class='rr-accuse-list'>" +
				"<label class='rr-accuse-option'><input type='radio' class='form-check-input' id='accuse_01' name='accuse' value='욕설 / 비방' checked><span>" + tSafe("ui.report.comment_report_reason_abuse", "욕설 / 비방") + "</span></label>" +
				"<label class='rr-accuse-option'><input type='radio' class='form-check-input' id='accuse_02' name='accuse' value='홍보성'><span>" + tSafe("ui.report.comment_report_reason_promo", "홍보성") + "</span></label>" +
				"<label class='rr-accuse-option'><input type='radio' class='form-check-input' id='accuse_03' name='accuse' value='음란물 / 선정성'><span>" + tSafe("ui.report.comment_report_reason_porn", "음란물 / 선정성") + "</span></label>" +
				"<label class='rr-accuse-option'><input type='radio' class='form-check-input' id='accuse_04' name='accuse' value='같은 내용 반복'><span>" + tSafe("ui.report.comment_report_reason_spam", "같은 내용 반복") + "</span></label>" +
				"<label class='rr-accuse-option'><input type='radio' class='form-check-input' id='accuse_05' name='accuse' value='기타'><span>" + tSafe("ui.report.comment_report_reason_other", "기타") + "</span></label>" +
				"<textarea id='accuse_input' class='rr-textarea' rows='3' wrap='soft' placeholder='기타 신고 사유를 입력해 주세요.' disabled></textarea>" +
			"</div>" +
		"</div>"
	);
}

function accuse_modal(comment_id, user_email, comment_index, user_id) {
	var title_html = "<div class='rr-submodal-title'><span class='rr-talk-badge'>REPORT</span> " + tSafe("ui.report.comment_report_title", "랭커스톡 신고하기") + "</div>";
	var targetDesc = tSafe("ui.report.comment_report_target_desc", "{email}님의 랭커스톡을 신고합니다.").replace("{email}", _rrEscapeHtml(user_email));

	var yesno_html =
		"<button type='button' class='btn_no rr-btn-cancel' onClick='closeTalkModal(\"commentModifyModal\")'>" + tSafe("ui.report.comment_cancel", "취소") + "</button>" +
		"<button type='button' id='btnAccuseSubmit' class='btn_yes rr-btn-submit' onClick='accuse_comment(\"" + _rrEscapeHtml(comment_id) + "\", \"" + _rrEscapeHtml(user_email) + "\", " + comment_index + ", \"" + _rrEscapeHtml(user_id) + "\")'>" + tSafe("ui.report.comment_accuse_btn", "신고") + "</button>";

	$("#commentModifyModalLabel").html(title_html);
	$("#commentModifyModal .rrTalkSubBody, #commentModifyModal .modal-body").html(_rrBuildAccuseFormHtml(targetDesc)).css({ background: "#ffffff" });
	$("#commentModifyModal .rrTalkSubFooter, #commentModifyModal .modal-footer").html(yesno_html).css({ "grid-template-columns": "1fr 1fr" });
	openTalkModal("commentModifyModal");

	$("input[name='accuse']").off("change").on("change", function () {
		var isOther = $("input[name='accuse']:checked").val() === "기타";
		$("#accuse_input").prop("disabled", !isOther);
		if (isOther) $("#accuse_input").focus();
	});
}

function accuse_comment(comment_id, user_email, comment_index, user_id) {
	if (_rrTalkState.submitInFlight) return;
	var accuseRef = comment_db.collection("realrankus_comment").doc("accuse_list");
	var current_region = typeof shortRegionName === "function" ? shortRegionName($("#sido option:selected").text() + " " + $("#gungu option:selected").text()) : "";
	var current_region_id = selectedSubRegion;
	var accuse_type = $("input[name='accuse']:checked").val();
	var accuse_reason = ($("#accuse_input").val() || "").trim();
	var accused_content = _rrTalkState.rawCommentMap[comment_id] || $("#comment_content_" + comment_index).text();

	if (accuse_type === "기타" && !accuse_reason.replace(/\s/g, "")) {
		alert(tSafe("ui.report.comment_report_reason_other_placeholder", "기타 신고 이유를 작성해 주세요."));
		$("#accuse_input").val("");
		return;
	}

	_rrTalkState.submitInFlight = true;
	$("#btnAccuseSubmit").prop("disabled", true).text("접수 중...");

	var now = new Date();
	var str_now = Number(now);
	var accuseData = {
		["accuse_" + str_now]: {
			comment_id: comment_id,
			accuser_email: temp_email,
			accuser_uid: temp_uid,
			accused_email: user_email,
			accused_uid: user_id,
			region_name: current_region,
			region_id: current_region_id,
			accuse_type: accuse_type,
			accuse_reason: accuse_reason,
			written: now,
			accused_content: accused_content,
			in_progress: true
		}
	};

	accuseRef
		.set(accuseData, { merge: true })
		.then(function () {
			if (user_id) {
				firebase.database().ref("users_moved").child(user_id).child("status").child("accused").set(firebase.database.ServerValue.increment(1));
			}
			if (window.RRAnalytics) window.RRAnalytics.trackFunnel("talk_report");
			closeTalkModal("commentModifyModal");

			$("#commentModal .rrTalkHeader, #commentModal .modal-header").hide();
			$("#commentModal .rrTalkConfirmBody, #commentModal .modal-body")
				.css({ "text-align": "center", height: "7em", display: "grid", "align-content": "center" })
				.html("<div>" + tSafe("ui.report.comment_report_success", "{email}님의 랭커스톡이 신고되었습니다. <br> 운영정책 위배 여부 확인 후, 조치 예정입니다.").replace("{email}", _rrEscapeHtml(user_email)) + "</div>");
			$("#commentModal .rrTalkSubFooter, #commentModal .modal-footer")
				.css({ display: "grid", "grid-template-columns": "1fr", "justify-items": "stretch" })
				.html("<div class='footer_button'><button type='button' class='btn_yes rr-btn-submit' onClick='closeTalkModal(\"commentModal\")'>" + tSafe("ui.report.comment_report_confirm", "확인") + "</button></div>");
			openTalkModal("commentModal");
		})
		.catch(function (error) {
			console.error("Error reporting comment:", error);
			alert("신고 접수 중 오류가 발생했습니다.");
		})
		.finally(function () {
			_rrTalkState.submitInFlight = false;
			$("#btnAccuseSubmit").prop("disabled", false).text(tSafe("ui.report.comment_accuse_btn", "신고"));
		});
}

function accuse_reply_modal(parent_id, reply_id, user_email, user_id) {
	var title_html = "<div class='rr-submodal-title'><span class='rr-talk-badge'>REPORT</span> " + tSafe("ui.report.comment_report_reply_title", "랭커스톡 답글 신고하기") + "</div>";
	var targetDesc = tSafe("ui.report.comment_report_reply_target_desc", "{email}님의 랭커스톡 댓글을 신고합니다.").replace("{email}", _rrEscapeHtml(user_email));

	var yesno_html =
		"<button type='button' class='btn_no rr-btn-cancel' onClick='closeTalkModal(\"commentModifyModal\")'>" + tSafe("ui.report.comment_cancel", "취소") + "</button>" +
		"<button type='button' id='btnAccuseSubmit' class='btn_yes rr-btn-submit' onClick='accuse_reply(\"" + _rrEscapeHtml(parent_id) + "\", \"" + _rrEscapeHtml(reply_id) + "\", \"" + _rrEscapeHtml(user_email) + "\", \"" + _rrEscapeHtml(user_id) + "\")'>" + tSafe("ui.report.comment_accuse_btn", "신고") + "</button>";

	$("#commentModifyModalLabel").html(title_html);
	$("#commentModifyModal .rrTalkSubBody, #commentModifyModal .modal-body").html(_rrBuildAccuseFormHtml(targetDesc)).css({ background: "#ffffff" });
	$("#commentModifyModal .rrTalkSubFooter, #commentModifyModal .modal-footer").html(yesno_html).css({ "grid-template-columns": "1fr 1fr" });
	openTalkModal("commentModifyModal");

	$("input[name='accuse']").off("change").on("change", function () {
		var isOther = $("input[name='accuse']:checked").val() === "기타";
		$("#accuse_input").prop("disabled", !isOther);
		if (isOther) $("#accuse_input").focus();
	});
}

function accuse_reply(parent_id, reply_id, user_email, user_id) {
	if (_rrTalkState.submitInFlight) return;
	var accuseRef = comment_db.collection("realrankus_comment").doc("accuse_list");
	var current_region = typeof selectedRegion !== "undefined" ? selectedRegion : "";
	var current_region_id = selectedSubRegion;
	var accuse_type = $("input[name='accuse']:checked").val();
	var accuse_reason = ($("#accuse_input").val() || "").trim();
	var accused_content = _rrTalkState.rawReplyMap[parent_id + "__" + reply_id] || $("#" + parent_id + "__" + reply_id).text();

	if (accuse_type === "기타" && !accuse_reason.replace(/\s/g, "")) {
		alert(tSafe("ui.report.comment_report_reason_other_placeholder", "기타 신고 이유를 작성해 주세요."));
		$("#accuse_input").val("");
		return;
	}

	_rrTalkState.submitInFlight = true;
	$("#btnAccuseSubmit").prop("disabled", true).text("접수 중...");

	var now = new Date();
	var str_now = Number(now);
	var accuseData = {
		["accuse_" + str_now]: {
			comment_id: parent_id,
			reply_id: reply_id,
			accuser_email: temp_email,
			accuser_uid: temp_uid,
			accused_email: user_email,
			accused_uid: user_id,
			region_name: current_region,
			region_id: current_region_id,
			accuse_type: accuse_type,
			accuse_reason: accuse_reason,
			written: now,
			accused_content: accused_content,
			in_progress: true
		}
	};

	accuseRef
		.set(accuseData, { merge: true })
		.then(function () {
			if (user_id) {
				firebase.database().ref("users_moved").child(user_id).child("status").child("accused").set(firebase.database.ServerValue.increment(1));
			}
			if (window.RRAnalytics) window.RRAnalytics.trackFunnel("talk_report");
			closeTalkModal("commentModifyModal");

			$("#commentModal .rrTalkHeader, #commentModal .modal-header").hide();
			$("#commentModal .rrTalkConfirmBody, #commentModal .modal-body")
				.css({ "text-align": "center", height: "7em", display: "grid", "align-content": "center" })
				.html("<div>" + tSafe("ui.report.comment_report_success", "{email}님의 랭커스톡이 신고되었습니다. <br> 운영정책 위배 여부 확인 후, 조치 예정입니다.").replace("{email}", _rrEscapeHtml(user_email)) + "</div>");
			$("#commentModal .rrTalkSubFooter, #commentModal .modal-footer")
				.css({ display: "grid", "grid-template-columns": "1fr", "justify-items": "stretch" })
				.html("<div class='footer_button'><button type='button' class='btn_yes rr-btn-submit' onClick='closeTalkModal(\"commentModal\")'>" + tSafe("ui.report.comment_report_confirm", "확인") + "</button></div>");
			openTalkModal("commentModal");
		})
		.catch(function (error) {
			console.error("Error reporting reply:", error);
			alert("신고 접수 중 오류가 발생했습니다.");
		})
		.finally(function () {
			_rrTalkState.submitInFlight = false;
			$("#btnAccuseSubmit").prop("disabled", false).text(tSafe("ui.report.comment_accuse_btn", "신고"));
		});
}


function _rrSyncMarkerTalkCount(regionId, complexCode, exactCount) {
	if (!regionId || !complexCode) return;
	var codeStr = String(complexCode);
	var countNum = Math.max(0, Number(exactCount) || 0);
	var prevCached = (typeof complex_talk_count_cache !== "undefined" && complex_talk_count_cache[codeStr] !== undefined)
		? Number(complex_talk_count_cache[codeStr])
		: null;

	// 캐시 값과 다를 때만 RTDB에 1회 동기화 (불필요한 쓰기 0회)
	if (prevCached !== countNum && typeof firebase !== "undefined" && firebase.database) {
		firebase.database().ref("realrankus_talk_count/" + regionId + "/" + codeStr).set(countNum).catch(function () {});
	}
	if (typeof complex_talk_count_cache !== "undefined") {
		complex_talk_count_cache[codeStr] = countNum;
	}
	try {
		var lsKey = "rr_talk_cnt_" + regionId;
		var raw = localStorage.getItem(lsKey);
		var parsed = raw ? JSON.parse(raw) : { ts: Date.now(), data: {} };
		parsed.data = parsed.data || {};
		parsed.data[codeStr] = countNum;
		localStorage.setItem(lsKey, JSON.stringify(parsed));
	} catch (e) {}
	if (typeof renderComplexMarkerBadge === "function") {
		renderComplexMarkerBadge("complex_" + codeStr);
	}
}

// ============================================================================
// 2026-12-07: Standalone RankusTalk Modal Engine (No Bootstrap Modal Dependency)
// - 아래에서 위로 부드럽게 슬라이드업 / 닫을 때 슬라이드다운 (가격예측 모달과 동일 방식)
// ============================================================================
var _rrTalkCloseTimers = {};
var _rrTalkHistoryStack = []; // [{ id, token }]

function openTalkModal(modalId) {
	var el = document.getElementById(modalId);
	if (!el) return;
	// Fallback if a sub-page still uses Bootstrap .modal markup
	if (el.classList.contains("modal") && !el.classList.contains("rrTalkOverlay")) {
		$(el).modal("show");
		return;
	}
	if (_rrTalkCloseTimers[modalId]) {
		clearTimeout(_rrTalkCloseTimers[modalId]);
		delete _rrTalkCloseTimers[modalId];
	}
	var alreadyOpen = el.classList.contains("is-open");
	el.classList.add("is-open");
	// Force layout reflow so CSS transition animates smoothly from bottom
	void el.offsetWidth;
	requestAnimationFrame(function () {
		el.classList.add("is-visible");
	});
	document.body.classList.add("rr-talk-modal-open");

	// 브라우저/안드로이드 Back 버튼 지원용 히스토리 토큰 적재 (하위 baseModal 보존)
	if (!alreadyOpen) {
		var token = modalId + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
		_rrTalkHistoryStack.push({ id: modalId, token: token });
		try {
			history.pushState({ rrTalkModalId: modalId, rrTalkToken: token }, "", location.href);
		} catch (e) {}
	}
}

function closeTalkModal(modalId, fromPopState) {
	var el = document.getElementById(modalId);
	if (!el) return;
	if (el.classList.contains("modal") && !el.classList.contains("rrTalkOverlay")) {
		$(el).modal("hide");
		return;
	}
	var wasOpen = el.classList.contains("is-open");
	el.classList.remove("is-visible");
	if (_rrTalkCloseTimers[modalId]) {
		clearTimeout(_rrTalkCloseTimers[modalId]);
	}
	_rrTalkCloseTimers[modalId] = setTimeout(function () {
		el.classList.remove("is-open");
		delete _rrTalkCloseTimers[modalId];
		if (!document.querySelector(".rrTalkOverlay.is-open")) {
			document.body.classList.remove("rr-talk-modal-open");
		}
	}, 280);

	// 스택에서 해당 모달 토큰 제거 및 UI 닫기 시 히스토리 1칸 복원
	var matchedToken = null;
	for (var i = _rrTalkHistoryStack.length - 1; i >= 0; i--) {
		if (_rrTalkHistoryStack[i].id === modalId) {
			matchedToken = _rrTalkHistoryStack[i].token;
			_rrTalkHistoryStack.splice(i, 1);
			break;
		}
	}
	if (!fromPopState && wasOpen && matchedToken && history.state && history.state.rrTalkToken === matchedToken) {
		try {
			history.back();
		} catch (e) {}
	}
}

// share.js popstate 핸들러 최상단에서 호출됨 -> true 반환 시 하위 Bootstrap 모달(baseModal) 유지
function handleTalkModalPopState(event) {
	var order = ["commentModal", "commentModifyModal", "commentListModal"];
	for (var i = 0; i < order.length; i++) {
		var id = order[i];
		var el = document.getElementById(id);
		if (el && el.classList.contains("is-open")) {
			// popstate 이동 후 현재 state가 이 모달 자신의 토큰이 아니면 닫기
			var topEntry = null;
			for (var j = _rrTalkHistoryStack.length - 1; j >= 0; j--) {
				if (_rrTalkHistoryStack[j].id === id) {
					topEntry = _rrTalkHistoryStack[j];
					break;
				}
			}
			if (!topEntry || !(event && event.state && event.state.rrTalkToken === topEntry.token)) {
				closeTalkModal(id, true);
				return true;
			}
		}
	}
	return false;
}

// 하위 Bootstrap 모달(#baseModal)의 FocusTrap이 독립 랭커스톡 입력창 포커스를 가로채지 않도록 차단
document.addEventListener("focusin", function (e) {
	if (e.target && typeof e.target.closest === "function" && e.target.closest(".rrTalkOverlay")) {
		e.stopImmediatePropagation();
	}
}, true);

if (typeof $ === "function") {
	$(document).on("click", ".rrTalkOverlay", function (e) {
		if (e.target === this) {
			closeTalkModal(this.id);
		}
	});

	$(document).on("keydown", function (e) {
		if (e.key !== "Escape") return;
		var openIds = ["commentModal", "commentModifyModal", "commentListModal"];
		for (var i = 0; i < openIds.length; i++) {
			var el = document.getElementById(openIds[i]);
			if (el && el.classList.contains("is-open")) {
				closeTalkModal(openIds[i]);
				break;
			}
		}
	});
}
