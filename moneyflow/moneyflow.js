/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-11-30: 모바일 초기 렌더링 전 시장 데이터 선조회/갱신 적용
 */
function get_direction(val){
  val_result = ""

  if(val < 0){
    val_result = "down"
  }
  if(val == 0){
    val_result = "same"
  }
  if(val > 0){
    val_result = "up"
  }
 
  return val_result
}

function get_currency_source(key_prefix) {
  var bok_key = 'BOK_Currency_' + key_prefix;
  var yf_map = { 'US': 'yf_USDKRW', 'JP': 'yf_JPYKRW', 'EU': 'yf_EURKRW' };
  var yf_key = yf_map[key_prefix];
  var data = (typeof daily_market !== 'undefined' && daily_market) ? daily_market[bok_key] : null;
  if (!data || Object.values(data).filter(function(v) { return v !== null && v !== undefined && v !== 0 && v !== "0"; }).length === 0) {
    if (daily_market && yf_key && daily_market[yf_key]) {
      return daily_market[yf_key];
    }
  }
  return data || {};
}

function set_color_tag(val){
  returnVal = ""
  val_result = ""
  share_text_reult = ""

  if(val < 0){
    returnVal = "<span class='valDown'> ▼" + (val*-1).toLocaleString(undefined, {minimumFractionDigits:2})
    val_result = "down"
    share_text_reult = "▼" + (val*-1).toLocaleString(undefined, {minimumFractionDigits:2})
  }
  if(val == 0){
    returnVal = "<span class='valkeep'>" + val.toLocaleString(undefined, {minimumFractionDigits:2})
    val_result = "same"
    share_text_reult = "=" + (val).toLocaleString(undefined, {minimumFractionDigits:2})
  }
  if(val > 0){
    returnVal = "<span class='valUp'> ▲" + val.toLocaleString(undefined, {minimumFractionDigits:2})
    val_result = "up"
    share_text_reult = "▲" + (val).toLocaleString(undefined, {minimumFractionDigits:2})
  }
 
  return [returnVal, val_result, share_text_reult]
}

function set_color_tag_plusminus(val){
  returnVal = ""
  val_result = ""
  share_text_reult = ""

  if(val < 0){
    returnVal = "<span class='valDown'> -" + (val*-1).toLocaleString(undefined, {minimumFractionDigits:2})
    val_result = "down"
    share_text_reult = "-" + (val*-1).toLocaleString(undefined, {minimumFractionDigits:2})
  }
  if(val == 0){
    returnVal = "<span class='valkeep'>" + val.toLocaleString(undefined, {minimumFractionDigits:2})
    val_result = "same"
    share_text_reult = "=" + val.toLocaleString(undefined, {minimumFractionDigits:2})
  }
  if(val > 0){
    returnVal = "<span class='valUp'> +" + val.toLocaleString(undefined, {minimumFractionDigits:2})
    val_result = "up"
    share_text_reult = "+" + val.toLocaleString(undefined, {minimumFractionDigits:2})
  }
 
  return [returnVal, val_result, share_text_reult]
}

function set_color_tag2(val, direction){
  returnVal = ""
  var convert_val = (Number(val)).toLocaleString(undefined, {minimumFractionDigits:2})  

  if(direction == "up"){
    returnVal = "<span class='valUp'>" + convert_val
  }
  if(direction == "same"){
    returnVal = "<span class='valkeep'>" + convert_val
    val_result = "same"
  }
  if(direction == "down"){
    returnVal = "<span class='valDown'>" + convert_val
  }
 
  return returnVal
}

function set_color_tag3(val){
  returnVal = ""
  val_result = ""
  share_text_reult = ""

  if(val < 0){
    returnVal = "<span class='valDown'> ▼" + (Number(val)*-1).toLocaleString()
    val_result = "down"
    share_text_reult = "▼" + (val*-1).toLocaleString()
  }
  if(val == 0){
    returnVal = "<span class='valkeep'>" + Number(val).toLocaleString()
    val_result = "same"
    share_text_reult = val.toLocaleString()
  }
  if(val > 0){
    returnVal = "<span class='valUp'> ▲" + Number(val).toLocaleString()
    val_result = "up"
    share_text_reult = "▲" + Number(val).toLocaleString()
  }
 
  return [returnVal, val_result, share_text_reult]
}

// [오류] R2 market_hourly_info.json 또는 실시간 Worker에서 특정 지표(예: Dubai)의 value/diff/rate가 null로 내려오면 .toFixed() 호출 시 TypeError로 우측 대시보드 전체가 중단됨
// [개선방안] show_hourly_info / show_daily_info 진입 시 모든 hourly_market 항목의 null/NaN 수치를 직전 유효값(monthly_market/daily_market) 또는 0으로 정규화
function getLatestValidSeriesVal(series) {
  if (!Array.isArray(series)) return null;
  for (var i = series.length - 1; i >= 0; i--) {
    var n = Number(series[i]);
    if (series[i] !== null && series[i] !== "" && isFinite(n)) return n;
  }
  return null;
}

function parseMarketNum(val) {
  if (val === null || val === undefined || val === "" || val === "-") return NaN;
  if (typeof val === "number") return val;
  return Number(String(val).replace(/,/g, "").trim());
}

function sanitizeHourlyMarket() {
  if (typeof hourly_market === "undefined" || !hourly_market || typeof hourly_market !== "object") return;
  var fallbackSeriesMap = {
    Dubai: typeof monthly_market !== "undefined" && monthly_market ? monthly_market["BOK_Oil_Dubai"] : null,
    YF_WTI: typeof daily_market !== "undefined" && daily_market ? daily_market["yf_WTI"] : null,
    YF_Brent: typeof daily_market !== "undefined" && daily_market ? daily_market["yf_Brent"] : null,
    YF_Gold: typeof daily_market !== "undefined" && daily_market ? daily_market["yf_Gold"] : null,
    YF_Silver: typeof daily_market !== "undefined" && daily_market ? daily_market["yf_Silver"] : null,
    YF_Copper: typeof daily_market !== "undefined" && daily_market ? daily_market["yf_Copper"] : null
  };
  Object.keys(hourly_market).forEach(function (key) {
    var item = hourly_market[key];
    if (!item || typeof item !== "object") return;
    var parsedVal = parseMarketNum(item.value);
    if (!isFinite(parsedVal)) {
      var fb = getLatestValidSeriesVal(fallbackSeriesMap[key]);
      item.value = fb !== null ? fb : 0;
    } else {
      item.value = parsedVal;
    }
    var parsedDiff = parseMarketNum(item.diff);
    var parsedRate = parseMarketNum(item.rate);
    item.diff = isFinite(parsedDiff) ? parsedDiff : 0;
    item.rate = isFinite(parsedRate) ? parsedRate : 0;
  });
}

function show_hourly_info(){
  sanitizeHourlyMarket();
  popMsg = "'" + hourly_updated + "'" + " 시점의\n시장지표가 복사되었습니다."
  hourly_info_txt = "<div class='mf-hourly-actions'>"
  hourly_info_txt += "<button type='button' class='tShare' title='공유하기' onClick='share(shareTitle, shareText, shareURL)'><svg viewBox='0 0 24 24' width='15' height='15' fill='none' stroke='currentColor' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true' style='vertical-align:-2px;'><circle cx='18' cy='5' r='3'/><circle cx='6' cy='12' r='3'/><circle cx='18' cy='19' r='3'/><line x1='8.59' y1='13.51' x2='15.42' y2='17.49'/><line x1='15.41' y1='6.51' x2='8.59' y2='10.49'/></svg></button>"
  hourly_info_txt += "<button type='button' class='tShare mf-web-snap-btn' title='오늘의 지수 스냅샷 저장' onClick='openMoneyflowSnapshotModalPC(\"hourly\")'><i class='fa-solid fa-camera'></i></button>"
  hourly_info_txt += "</div>"
  hourly_info_txt += "<div></div>"
  hourly_info_txt += "<div class='comment comment_refresh' id='hourly_update_time' onClick='refreshLiveMarket(this)' title='클릭하여 실시간 갱신'><span>" + hourly_updated + "</span> <i class='fa-solid fa-arrows-rotate'></i></div>"
  $('#hourly_info').append(hourly_info_txt); 

  var addon_html = ""
  //국내 증시
  addon_html += "<div class='hourly_container'>"

  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>국내 증시</div>"
  addon_html += "<div class='hourly_sub'>(전일대비)</div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>코스피</div>"
  val_direction = get_direction(hourly_market['KOSPI']['rate'])  
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['KOSPI']['value'].toFixed(2), val_direction) + "</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['KOSPI']['diff'].toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['KOSPI']['rate'].toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>코스닥</div>"
  val_direction = get_direction(hourly_market['KOSDAQ']['rate'])  
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['KOSDAQ']['value'].toFixed(2), val_direction) + "</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['KOSDAQ']['diff'].toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['KOSDAQ']['rate'].toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>코스피200</div>"
  val_direction = get_direction(hourly_market['KOSPI200']['rate'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['KOSPI200']['value'].toFixed(2), val_direction) + "</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['KOSPI200']['diff'].toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['KOSPI200']['rate'].toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"

  shareText += "[국내 증시]\n"
  shareText += "ㆍ코스피 : " + hourly_market['KOSPI']['value'].toLocaleString(undefined, {minimumFractionDigits:2})  + " (" + set_color_tag(hourly_market['KOSPI']['diff'].toFixed(2))[2] + ", " + set_color_tag_plusminus(hourly_market['KOSPI']['rate'].toFixed(2))[2] + "%)\n"
  shareText += "ㆍ코스닥 : " + hourly_market['KOSDAQ']['value'].toLocaleString(undefined, {minimumFractionDigits:2})  + " (" + set_color_tag(hourly_market['KOSDAQ']['diff'].toFixed(2))[2] + ", " + set_color_tag_plusminus(hourly_market['KOSDAQ']['rate'].toFixed(2))[2] + "%)\n"
  shareText += "\n"

  addon_html += "</div>"

  //미국 증시
  addon_html += "<div class='hourly_container'>"

  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>미국 증시</div>"
  addon_html += "<div class='hourly_sub'>(전일대비)</div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>다우존스</div>"
  val_direction = get_direction(hourly_market['DOW']['rate'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['DOW']['value'].toFixed(2), val_direction) + "</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['DOW']['diff'].toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['DOW']['rate'].toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"  

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>나스닥</div>"
  val_direction = get_direction(hourly_market['NAS']['rate'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['NAS']['value'].toFixed(2), val_direction) + "</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['NAS']['diff'].toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['NAS']['rate'].toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>S&P500</div>"
  val_direction = get_direction(hourly_market['SNP']['rate'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['SNP']['value'].toFixed(2), val_direction) + "</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['SNP']['diff'].toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['SNP']['rate'].toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"

  shareText += "[미국 증시]\n"  
  shareText += "ㆍ다우존스 : " + hourly_market['DOW']['value'].toLocaleString(undefined, {minimumFractionDigits:2})  + " (" + set_color_tag(hourly_market['DOW']['diff'].toFixed(2))[2] + ", " + set_color_tag_plusminus(hourly_market['DOW']['rate'].toFixed(2))[2] + "%)\n"
  shareText += "ㆍ나스닥 : " + hourly_market['NAS']['value'].toLocaleString(undefined, {minimumFractionDigits:2})  + " (" + set_color_tag(hourly_market['NAS']['diff'].toFixed(2))[2] + ", " + set_color_tag_plusminus(hourly_market['NAS']['rate'].toFixed(2))[2] + "%)\n"
  shareText += "ㆍS&P500 : " + hourly_market['SNP']['value'].toLocaleString(undefined, {minimumFractionDigits:2})  + " (" + set_color_tag(hourly_market['SNP']['diff'].toFixed(2))[2] + ", " + set_color_tag_plusminus(hourly_market['SNP']['rate'].toFixed(2))[2] + "%)\n"
  shareText += "\n"

  addon_html += "</div>"

  //환율
  addon_html += "<div class='hourly_container'>"

  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>환율</div>"
  addon_html += "<div class='hourly_sub'>(전일대비)</div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>달러→원</div>"
  val_direction = get_direction(hourly_market['USDKRW']['rate'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['USDKRW']['value'].toFixed(2), val_direction) + "</span><span class='unit'> 원</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['USDKRW']['diff'].toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['USDKRW']['rate'].toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"
  
  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>100엔→원</div>"
  val_direction = get_direction(hourly_market['JPYKRW']['rate'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['JPYKRW']['value'].toFixed(2), val_direction) + "</span><span class='unit'> 원</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['JPYKRW']['diff'].toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['JPYKRW']['rate'].toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>유로→원</div>"
  val_direction = get_direction(hourly_market['EURKRW']['rate'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['EURKRW']['value'].toFixed(2), val_direction) + "</span><span class='unit'> 원</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['EURKRW']['diff'].toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['EURKRW']['rate'].toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>위안→원</div>"
  val_direction = get_direction(hourly_market['CNYKRW']['rate'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['CNYKRW']['value'].toFixed(2), val_direction) + "</span><span class='unit'> 원</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['CNYKRW']['diff'].toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['CNYKRW']['rate'].toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<hr class='hr-dashed'/>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>달러 인덱스</div>"
  val_direction = get_direction(hourly_market['Dollar_Index']['rate'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['Dollar_Index']['value'], val_direction) + "</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['Dollar_Index']['diff'])[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['Dollar_Index']['rate'])[0] + "%</span></div>"
  addon_html += "</div>"  

  shareText += "[환율]\n"  
  shareText += "ㆍ달러→원 : " + hourly_market['USDKRW']['value'].toLocaleString(undefined, {minimumFractionDigits:2})  + " 원 (" + set_color_tag(hourly_market['USDKRW']['diff'].toFixed(2))[2] + ", " + set_color_tag_plusminus(hourly_market['USDKRW']['rate'].toFixed(2))[2] + "%)\n"
  shareText += "ㆍ100엔→원 : " + hourly_market['JPYKRW']['value'].toLocaleString(undefined, {minimumFractionDigits:2})  + " 원 (" + set_color_tag(hourly_market['JPYKRW']['diff'].toFixed(2))[2] + ", " + set_color_tag_plusminus(hourly_market['JPYKRW']['rate'].toFixed(2))[2] + "%)\n"
  shareText += "ㆍ유로→원 : " + hourly_market['EURKRW']['value'].toLocaleString(undefined, {minimumFractionDigits:2})  + " 원 (" + set_color_tag(hourly_market['SNP']['diff'].toFixed(2))[2] + ", " + set_color_tag_plusminus(hourly_market['EURKRW']['rate'].toFixed(2))[2] + "%)\n"
  shareText += "\n"  

  addon_html += "</div>"

  //코인
  addon_html += "<div class='hourly_container'>"

  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>코인</div>"
  addon_html += "<div class='hourly_sub'>(전일대비)</div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table3'>"
  addon_html += "<div class = 'item_name'>비트코인</div>"
  val_direction = get_direction(hourly_market['USDT-BTC']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['USDT-BTC']['value'].toFixed(2), val_direction) + "</span><span class='unit'> USDT</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['USDT-BTC']['diff'].toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['USDT-BTC']['rate'].toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table3'>"
  addon_html += "<div class = 'item_name'>이더리움</div>"
  val_direction = get_direction(hourly_market['USDT-ETH']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['USDT-ETH']['value'].toFixed(2), val_direction) + "</span><span class='unit'> USDT</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['USDT-ETH']['diff'].toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['USDT-ETH']['rate'].toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table3'>"
  addon_html += "<div class = 'item_name'>리플</div>"
  val_direction = get_direction(hourly_market['USDT-XRP']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['USDT-XRP']['value'].toFixed(2), val_direction) + "</span><span class='unit'> USDT</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['USDT-XRP']['diff'].toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['USDT-XRP']['rate'].toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"  

  addon_html += "</div>"  

  //금/원자재
  addon_html += "<div class='hourly_container'>"

  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>금 / 원자재</div>"
  addon_html += "<div class='hourly_sub'>(전일대비)</div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table3'>"
  addon_html += "<div class = 'item_name'>금</div>"
  val_direction = get_direction(Number(hourly_market['YF_Gold']['diff']))
  Gold_hourly_val = String(hourly_market['YF_Gold']['value']).replaceAll(",", "")
  addon_html += "<div class = 'current_val'>" + set_color_tag2(Number(Gold_hourly_val).toFixed(2), val_direction) + "</span><span class='unit'> 달러/T온스</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(Number(hourly_market['YF_Gold']['diff']).toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(Number(hourly_market['YF_Gold']['rate']).toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"
  
  addon_html += "<div class='hourly_table3'>"
  addon_html += "<div class = 'item_name'>은</div>"
  val_direction = get_direction(Number(hourly_market['YF_Silver']['diff']))
  addon_html += "<div class = 'current_val'>" + set_color_tag2(Number(hourly_market['YF_Silver']['value']).toFixed(2), val_direction) + "</span><span class='unit'> 달러/T온스</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(Number(hourly_market['YF_Silver']['diff']).toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(Number(hourly_market['YF_Silver']['rate']).toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table3'>"
  addon_html += "<div class = 'item_name'>구리</div>"
  val_direction = get_direction(Number(hourly_market['YF_Copper']['diff']))
  addon_html += "<div class = 'current_val'>" + set_color_tag2(Number(hourly_market['YF_Copper']['value']).toFixed(2), val_direction) + "</span><span class='unit'> 달러/파운드</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(Number(hourly_market['YF_Copper']['diff']).toFixed(2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(Number(hourly_market['YF_Copper']['rate']).toFixed(2))[0] + "%</span></div>"
  addon_html += "</div>"

  shareText += "[금/원자재]\n"  
  shareText += "ㆍ금 : " + Number(Gold_hourly_val).toLocaleString(undefined, {minimumFractionDigits:2})  + " 달러/T온스 (" + set_color_tag(Number(hourly_market['YF_Gold']['diff']).toFixed(2))[2] + ", " + set_color_tag_plusminus(Number(hourly_market['YF_Gold']['rate']).toFixed(2))[2] + "%)\n"
  shareText += "ㆍ은 : " + Number(hourly_market['YF_Silver']['value']).toLocaleString(undefined, {minimumFractionDigits:2})  + " 달러/T온스 (" + set_color_tag(Number(hourly_market['YF_Silver']['diff']).toFixed(2))[2] + ", " + set_color_tag_plusminus(Number(hourly_market['YF_Silver']['rate']).toFixed(2))[2] + "%)\n"
  shareText += "ㆍ구리 : " + Number(hourly_market['YF_Copper']['value']).toLocaleString(undefined, {minimumFractionDigits:2})  + " 달러/파운드 (" + set_color_tag(Number(hourly_market['YF_Copper']['diff']).toFixed(2))[2] + ", " + set_color_tag_plusminus(Number(hourly_market['YF_Copper']['rate']).toFixed(2))[2] + "%)\n"
  shareText += "\n"

  addon_html += "</div>"

  //국제 유가
  addon_html += "<div class='hourly_container'>"

  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>국제 유가</div>"
  addon_html += "<div class='hourly_sub'>(전일대비)</div>"
  addon_html += "</div>"
 
  var _safeFixed = function (v, d) {
    var n = Number(v);
    return (v !== null && v !== undefined && Number.isFinite(n)) ? n.toFixed(d) : "0.00";
  };
  var _safeLocale = function (v, d) {
    var n = Number(v);
    return (v !== null && v !== undefined && Number.isFinite(n)) ? n.toLocaleString(undefined, {minimumFractionDigits: d}) : "-";
  };

  addon_html += "<div class='hourly_table3'>"
  addon_html += "<div class = 'item_name'>서부텍사스유</div>"
  val_direction = get_direction(hourly_market['YF_WTI'] && hourly_market['YF_WTI']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(_safeFixed(hourly_market['YF_WTI'] && hourly_market['YF_WTI']['value'], 2), val_direction) + "</span><span class='unit'> 달러/배럴</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(_safeFixed(hourly_market['YF_WTI'] && hourly_market['YF_WTI']['diff'], 2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(_safeFixed(hourly_market['YF_WTI'] && hourly_market['YF_WTI']['rate'], 2))[0] + "%</span></div>"
  addon_html += "</div>"
  
  addon_html += "<div class='hourly_table3'>"
  addon_html += "<div class = 'item_name'>두바이유</div>"
  val_direction = get_direction(hourly_market['Dubai'] && hourly_market['Dubai']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(_safeFixed(hourly_market['Dubai'] && hourly_market['Dubai']['value'], 2), val_direction) + "</span><span class='unit'> 달러/배럴</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(_safeFixed(hourly_market['Dubai'] && hourly_market['Dubai']['diff'], 2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(_safeFixed(hourly_market['Dubai'] && hourly_market['Dubai']['rate'], 2))[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table3'>"
  addon_html += "<div class = 'item_name'>브렌트유</div>"
  val_direction = get_direction(hourly_market['YF_Brent'] && hourly_market['YF_Brent']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(_safeFixed(hourly_market['YF_Brent'] && hourly_market['YF_Brent']['value'], 2), val_direction) + "</span><span class='unit'> 달러/배럴</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(_safeFixed(hourly_market['YF_Brent'] && hourly_market['YF_Brent']['diff'], 2))[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(_safeFixed(hourly_market['YF_Brent'] && hourly_market['YF_Brent']['rate'], 2))[0] + "%</span></div>"
  addon_html += "</div>"

  shareText += "[국제 유가]\n"  
  shareText += "ㆍ서부텍사스유 : " + _safeLocale(hourly_market['YF_WTI'] && hourly_market['YF_WTI']['value'], 2)  + " 달러/배럴 (" + set_color_tag(_safeFixed(hourly_market['YF_WTI'] && hourly_market['YF_WTI']['diff'], 2))[2] + ", " + set_color_tag_plusminus(_safeFixed(hourly_market['YF_WTI'] && hourly_market['YF_WTI']['rate'], 2))[2] + "%)\n"
  shareText += "ㆍ두바이유 : " + _safeLocale(hourly_market['Dubai'] && hourly_market['Dubai']['value'], 2)  + " 달러/배럴 (" + set_color_tag(_safeFixed(hourly_market['Dubai'] && hourly_market['Dubai']['diff'], 2))[2] + ", " + set_color_tag_plusminus(_safeFixed(hourly_market['Dubai'] && hourly_market['Dubai']['rate'], 2))[2] + "%)\n"
  shareText += "ㆍ브렌트유 : " + _safeLocale(hourly_market['YF_Brent'] && hourly_market['YF_Brent']['value'], 2)  + " 달러/배럴 (" + set_color_tag(_safeFixed(hourly_market['YF_Brent'] && hourly_market['YF_Brent']['diff'], 2))[2] + ", " + set_color_tag_plusminus(_safeFixed(hourly_market['YF_Brent'] && hourly_market['YF_Brent']['rate'], 2))[2] + "%)\n"
  shareText += "\n"   

  addon_html += "</div>"

  //채권 수익률
  addon_html += "<div class='hourly_container'>"

  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>채권 수익률</div>"
  addon_html += "<div class='hourly_sub'>(전일대비)</div>"
  addon_html += "</div>"
 
  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>미국 국채 30년</div>"
  val_direction = get_direction(hourly_market['US30YT_Bond']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['US30YT_Bond']['value'], val_direction) + "</span><span class='unit'> %</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['US30YT_Bond']['diff'])[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['US30YT_Bond']['rate'])[0] + "%</span></div>"
  addon_html += "</div>"
  
  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>미국 국채 10년</div>"
  val_direction = get_direction(hourly_market['US10YT_Bond']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['US10YT_Bond']['value'], val_direction) + "</span><span class='unit'> %</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['US10YT_Bond']['diff'])[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['US10YT_Bond']['rate'])[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>미국 국채 5년</div>"
  val_direction = get_direction(hourly_market['US5YT_Bond']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['US5YT_Bond']['value'], val_direction) + "</span><span class='unit'> %</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['US5YT_Bond']['diff'])[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['US5YT_Bond']['rate'])[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>미국 국채 3년</div>"
  val_direction = get_direction(hourly_market['US3YT_Bond']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['US3YT_Bond']['value'], val_direction) + "</span><span class='unit'> %</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['US3YT_Bond']['diff'])[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['US3YT_Bond']['rate'])[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<hr class='hr-dashed'/>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>한국 국채 30년</div>"
  val_direction = get_direction(hourly_market['KR30YT_Bond']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['KR30YT_Bond']['value'], val_direction) + "</span><span class='unit'> %</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['KR30YT_Bond']['diff'])[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['KR30YT_Bond']['rate'])[0] + "%</span></div>"
  addon_html += "</div>"
  
  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>한국 국채 10년</div>"
  val_direction = get_direction(hourly_market['KR10YT_Bond']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['KR10YT_Bond']['value'], val_direction) + "</span><span class='unit'> %</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['KR10YT_Bond']['diff'])[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['KR10YT_Bond']['rate'])[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>한국 국채 5년</div>"
  val_direction = get_direction(hourly_market['KR5YT_Bond']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['KR5YT_Bond']['value'], val_direction) + "</span><span class='unit'> %</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['KR5YT_Bond']['diff'])[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['KR5YT_Bond']['rate'])[0] + "%</span></div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table'>"
  addon_html += "<div class = 'item_name'>한국 국채 3년</div>"
  val_direction = get_direction(hourly_market['KR3YT_Bond']['diff'])
  addon_html += "<div class = 'current_val'>" + set_color_tag2(hourly_market['KR3YT_Bond']['value'], val_direction) + "</span><span class='unit'> %</span></div>"
  addon_html += "<div class = 'gap_val'>" + set_color_tag(hourly_market['KR3YT_Bond']['diff'])[0] + "</span></div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag_plusminus(hourly_market['KR3YT_Bond']['rate'])[0] + "%</span></div>"
  addon_html += "</div>"   

  addon_html += "</div>"  

  //금리
  // 2026-10-23: [개선안 1] daily_market 지연 로드 대응 안전 참조
  KOR_interest = get_last_value(monthly_market ? monthly_market['BOK_Standard_Interest'] : null);
  US_interest = get_last_value((typeof daily_market !== 'undefined' && daily_market) ? daily_market['FRED_Interest'] : null);

  addon_html += "<div class='hourly_container'>"

  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>금리</div>"
  addon_html += "<div class='hourly_sub'>(한국:전월대비, 미국:전일대비)</div>"
  addon_html += "</div>"

  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>한국은행 기준금리</div>"
  addon_html += "<div class = 'current_val'>" + Number(KOR_interest[0]).toFixed(2) + "%</div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag(KOR_interest[1].toFixed(2))[0] + "%</div>"  
  addon_html += "</div>"

  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>미국 기준금리</div>"
  addon_html += "<div class = 'current_val'>" + Number(US_interest[0]).toFixed(2) + "%</div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag(US_interest[1].toFixed(2))[0] + "%</div>"  
  addon_html += "</div>"

  shareText += "[금리]\n"  
  shareText += "ㆍ한국은행 기준금리 : " + Number(KOR_interest[0]).toFixed(2)  + "%\n"
  shareText += "ㆍ미국 기준금리 : " + Number(US_interest[0]).toFixed(2) + "%\n"  
  shareText += "\n"  

  addon_html += "</div>"

  //통화량/외환보유고
  // 2026-10-23: [개선안 1] daily_market 지연 로드 대응 안전 참조
  KOR_totalasset = get_last_value(monthly_market ? monthly_market['BOK_Total_Asset'] : null);
  US_totalasset = get_last_value((typeof daily_market !== 'undefined' && daily_market) ? daily_market['FRED_Total_Asset'] : null);
  KOR_externalmoney = get_last_value(monthly_market ? monthly_market['BOK_External_Money'] : null);

  addon_html += "<div class='hourly_container'>"  

  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>통화량(M0) / 외환보유고</div>"
  addon_html += "<div class='hourly_sub'>(한국:전월대비, 미국:전주대비)</div>"
  addon_html += "</div>"  

  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>한국 통화량</div>"
  KO_total = ( Number(KOR_totalasset[0]) * 1000000000 ) / 1000000000000
  addon_html += "<div class = 'current_val'>" + KO_total.toFixed(2) + "<span class='unit'> 조 원</span></div>"
  KO_total_gap = ( Number(KOR_totalasset[1]) * 1000000000 ) / 1000000000000
  addon_html += "<div class = 'rate_val'>" + set_color_tag(KO_total_gap)[0] + "</span></div>"  
  addon_html += "</div>"

  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>미국 통화량</div>"
  US_total = (Number(US_totalasset[0]) * 1000000) / 1000000000000
  addon_html += "<div class = 'current_val'>" + US_total.toFixed(2) + "<span class='unit'> 조 달러</span></div>"
  US_total_gap = (Number(US_totalasset[1]) * 1000000) / 1000000000000
  addon_html += "<div class = 'rate_val'>" + set_color_tag(US_total_gap)[0] + "</span></div>"  
  addon_html += "</div>"

  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>한국 외환 보유고</div>"
  external_total = (Number(KOR_externalmoney[0]) * 1000) / 1000000000000
  addon_html += "<div class = 'current_val'>" + external_total.toFixed(2) + "<span class='unit'> 조 달러</span></div>"
  external_total_gap = (Number(KOR_externalmoney[1]) * 1000) / 1000000000000
  addon_html += "<div class = 'rate_val'>" + set_color_tag(external_total_gap)[0] + "</span></div>"  
  addon_html += "</div>"

  shareText += "[통화량(M0) / 외환보유고]\n"  
  shareText += "ㆍ한국 통화량 : " + KO_total.toFixed(2)  + " 조 원 (" + set_color_tag(KO_total_gap)[2] + ")\n"
  shareText += "ㆍ미국 통화량 : " + US_total.toFixed(2)  + " 조 달러 (" + set_color_tag(US_total_gap)[2] + ")\n"
  shareText += "ㆍ한국 외환보유고 : " + external_total.toFixed(2)  + " 조 달러 (" + set_color_tag(external_total_gap)[2] + ")\n"
  shareText += "\n"

  addon_html += "</div>"

  //채권
  KOR_publishedbond = get_last_value(monthly_market['BOK_Bond_Publish'])
  KOR_remainbond = get_last_value(monthly_market['BOK_Bond_Remain'])

  addon_html += "<div class='hourly_container'>"

  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>채권</div>"
  addon_html += "<div class='hourly_sub'>(전월대비)</div>"
  addon_html += "</div>" 

  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>전월 채권 발행액</div>"
  publishedbond_total = ( Number(KOR_publishedbond[0]) * 1000000000 ) / 1000000000000
  addon_html += "<div class = 'current_val'>" + publishedbond_total.toFixed(2) + "<span class='unit'> 조 원</span></div>"
  publishedbond_total_gap = ( Number(KOR_publishedbond[1]) * 1000000000 ) / 1000000000000
  addon_html += "<div class = 'rate_val'>" + set_color_tag(publishedbond_total_gap)[0] + "</span></div>"  
  addon_html += "</div>"

  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>누적 채권 잔액</div>"
  remainbond_total = ( Number(KOR_remainbond[0]) * 1000000000 ) / 1000000000000
  addon_html += "<div class = 'current_val'>" + remainbond_total.toFixed(2) + "<span class='unit'> 조 원</span></div>"
  remainbond_total_gap = ( Number(KOR_remainbond[1]) * 1000000000 ) / 1000000000000
  addon_html += "<div class = 'rate_val'>" + set_color_tag(remainbond_total_gap)[0] + "</span></div>"  
  addon_html += "</div>"

  addon_html += "</div>"

  //무역
  KOR_tradeprofit = get_last_value(monthly_market['BOK_Trade_Profit'])
  KOR_tradein = get_last_value(monthly_market['BOK_Trade_In'])
  KOR_tradeout = get_last_value(monthly_market['BOK_Trade_Out'])

  addon_html += "<div class='hourly_container'>"

  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>무역</div>"
  addon_html += "<div class='hourly_sub'>(전월대비)</div>"
  addon_html += "</div>" 

  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>수출액</div>"
  KOR_tradeout_total = (Number(KOR_tradeout[0]) * 1000) / 100000000
  addon_html += "<div class = 'current_val'>" + KOR_tradeout_total.toFixed(2) + "<span class='unit'> 억 달러</span></div>"
  KOR_tradeout_total_gap = (Number(KOR_tradeout[1]) * 1000) / 100000000
  addon_html += "<div class = 'rate_val'>" + set_color_tag(KOR_tradeout_total_gap.toFixed(2))[0] + "</div>"  
  addon_html += "</div>"

  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>수입액</div>"
  KOR_tradein_total = (Number(KOR_tradein[0]) * 1000) / 100000000
  addon_html += "<div class = 'current_val'>" + KOR_tradein_total.toFixed(2) + "<span class='unit'> 억 달러</span></div>"
  KOR_tradein_total_gap = (Number(KOR_tradein[1]) * 1000) / 100000000
  addon_html += "<div class = 'rate_val'>" + set_color_tag(KOR_tradein_total_gap.toFixed(2))[0] + "</div>"  
  addon_html += "</div>"

  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>경상수지</div>"
  KOR_tradeprofit_total = ( Number(KOR_tradeprofit[0]) * 1000000 ) / 100000000
  addon_html += "<div class = 'current_val'>" + KOR_tradeprofit_total.toFixed(2) + "<span class='unit'> 억 달러</span></div>"
  KOR_tradeprofit_gap = ( Number(KOR_tradeprofit[1]) * 1000000 ) / 100000000
  addon_html += "<div class = 'rate_val'>" + set_color_tag(KOR_tradeprofit_gap.toFixed(2))[0] + "</div>"  
  addon_html += "</div>"

  shareText += "[무역]\n"  
  shareText += "ㆍ수출액 : " + KOR_tradeout_total.toFixed(2)  + " 억 달러 (" + set_color_tag(KOR_tradeout_total_gap)[2] + ")\n"
  shareText += "ㆍ수입액 : " + KOR_tradein_total.toFixed(2)  + " 억 달러 (" + set_color_tag(KOR_tradein_total_gap)[2] + ")\n"
  shareText += "ㆍ경상수지 : " + KOR_tradeprofit_total.toFixed(2)  + " 억 달러 (" + set_color_tag(KOR_tradeprofit_gap)[2] + ")\n"
  shareText += "\n"

  addon_html += "</div>"

  //소득
  KOR_GDP = get_last_value(monthly_market['DATA_VALUE_GDP'])
  KOR_GNI = get_last_value(monthly_market['DATA_VALUE_GNI'])

  addon_html += "<div class='hourly_container'>"  

  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>소득</div>"
  addon_html += "<div class='hourly_sub'>(전년대비)</div>"
  addon_html += "</div>"
  
  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>GDP(국내총생산)</div>"
  KOR_GDP_total = ( Number(KOR_GDP[0]) * 1000000000 ) / 1000000000000  //1000
  addon_html += "<div class = 'current_val'>" + Number(KOR_GDP_total.toFixed(1)).toLocaleString() + "<span class='unit'> 조 원</span></div>"
  KOR_GDP_total_gap = ( Number(KOR_GDP[1]) * 1000000000 ) / 1000000000000
  addon_html += "<div class = 'rate_val'>" + set_color_tag(KOR_GDP_total_gap.toFixed(2))[0] + "</div>"  
  addon_html += "</div>"

  addon_html += "<div class='hourly_table2' style='grid-template-columns: 140px 1.5fr 1fr'>"
  addon_html += "<div class = 'item_name'>1인당 GNI(소득)</div>"
  KOR_GNI_total = ( Number(KOR_GNI[0]) * 10000 )
  addon_html += "<div class = 'current_val'>" + Number(KOR_GNI_total.toFixed(1)).toLocaleString() + "<span class='unit'> 원</span></div>"
  KOR_GNI_gap = ( Number(KOR_GNI[1]) * 10000 )
  addon_html += "<div class = 'rate_val'>" + set_color_tag3(KOR_GNI_gap.toFixed(0))[0] + "</div>"  
  addon_html += "</div>"

  shareText += "[소득]\n"  
  shareText += "ㆍGDP(국내총생산) : " + Number(KOR_GDP_total.toFixed(1)).toLocaleString()  + " 조 원 (" + set_color_tag(KOR_GDP_total_gap.toFixed(2))[2] + ")\n"
  shareText += "ㆍ1인당 GNI(소득) : " + Number(KOR_GNI_total.toFixed(1)).toLocaleString()  + " 원 (" + set_color_tag3(KOR_GNI_gap.toFixed(0))[2] + ")\n"  
  shareText += "\n"  

  addon_html += "</div>"

  //부동산
  KOR_housing_tradeall = get_last_value(monthly_market['BOK_Housing_Trade_All'])
  KOR_housing_tradeapt = get_last_value(monthly_market['BOK_Housing_Trade_Apt'])
  KOR_housing_rentall = get_last_value(monthly_market['BOK_Housing_Rent_All'])  
  KOR_housing_rentapt = get_last_value(monthly_market['BOK_Housing_Rent_Apt'])

  addon_html += "<div class='hourly_container'>"
  
  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>부동산</div>"
  addon_html += "<div class='hourly_sub'>(전월대비)</div>"
  addon_html += "</div>"  

  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>주택 매매가격지수</div>"
  addon_html += "<div class = 'current_val'>" + Number(KOR_housing_tradeall[0]).toFixed(1) + "</div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag(KOR_housing_tradeall[1].toFixed(2))[0] + "</div>"    
  addon_html += "</div>"
  
  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>아파트 매매가격지수</div>"
  addon_html += "<div class = 'current_val'>" + Number(KOR_housing_tradeapt[0]).toFixed(1) + "</div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag(KOR_housing_tradeapt[1].toFixed(2))[0] + "</div>"    
  addon_html += "</div>"

  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>주택 전세가격지수</div>"
  addon_html += "<div class = 'current_val'>" + Number(KOR_housing_rentall[0]).toFixed(1) + "</div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag(KOR_housing_rentall[1].toFixed(2))[0] + "</div>"    
  addon_html += "</div>"
  
  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>아파트 전세가격지수</div>"
  addon_html += "<div class = 'current_val'>" + Number(KOR_housing_rentapt[0]).toFixed(1) + "</div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag(KOR_housing_rentapt[1].toFixed(2))[0] + "</div>"    
  addon_html += "</div>"

  shareText += "[부동산]\n"  
  shareText += "ㆍ주택 매매가격지수 : " + Number(KOR_housing_tradeall[0]).toFixed(1)  + " (" + set_color_tag(KOR_housing_tradeall[1].toFixed(2))[2] + ")\n"
  shareText += "ㆍ아파트 매매가격지수 : " + Number(KOR_housing_tradeapt[0]).toFixed(1)  + " (" + set_color_tag(KOR_housing_tradeapt[1].toFixed(2))[2] + ")\n"
  shareText += "ㆍ주택 전세가격지수 : " + Number(KOR_housing_rentall[0]).toFixed(1)  + " (" + set_color_tag(KOR_housing_rentall[1].toFixed(2))[2] + ")\n"
  shareText += "ㆍ아파트 전세가격지수 : " + Number(KOR_housing_rentapt[0]).toFixed(1)  + " (" + set_color_tag(KOR_housing_rentapt[1].toFixed(2))[2] + ")\n"
  shareText += "\n"

  shareText += shareURL

  addon_html += "</div>"

  //심리지표
  KOR_consumermind = get_last_value(monthly_market['BOK_Mind_Consumer'])
  KOR_economymind = get_last_value(monthly_market['BOK_Mind_Economy'])

  addon_html += "<div class='hourly_container'>"

  addon_html += "<div class='hourly_header'>"
  addon_html += "<div class='hourly_title'>심리지표</div>"
  addon_html += "<div class='hourly_sub'>(전월대비)</div>"
  addon_html += "</div>"   

  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>소비자심리지수</div>"
  addon_html += "<div class = 'current_val'>" + Number(KOR_consumermind[0]).toFixed(1) + "</div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag(KOR_consumermind[1].toFixed(2))[0] + "</div>"    
  addon_html += "</div>"
  
  addon_html += "<div class='hourly_table2'>"
  addon_html += "<div class = 'item_name'>경제심리지수</div>"
  addon_html += "<div class = 'current_val'>" + Number(KOR_economymind[0]).toFixed(1) + "</div>"
  addon_html += "<div class = 'rate_val'>" + set_color_tag(KOR_economymind[1].toFixed(2))[0] + "</div>"    
  addon_html += "</div>"
  addon_html += "</div>"

  if(checkMobile()){
    addon_html += "<div style='height:6em'></div>"
  }

  $('#hourly_area').append(addon_html);
}

// 2026-10-23: [개선안 1] 차트 데이터 지연 로딩 시 obj 미수신 상태에서도 크래시 없이 안전하게 [0, 0, 0] 반환
function get_last_value(obj){
  if (!obj) return [0, 0, 0];
  var arr = Object.values(obj);

  var filtered_arr = arr.filter(function(item) {
    return item !== null && item !== undefined && item !== '';
  });

  if (filtered_arr.length === 0) return [0, 0, 0];
  var last = filtered_arr[filtered_arr.length-1];
  var prev = filtered_arr.length > 1 ? filtered_arr[filtered_arr.length-2] : last;
  var gap = last - prev;
  var rate = (prev !== 0 && prev !== null) ? (1 - last/prev) : 0;
  
  return [last, gap, rate];
}

function return_10year_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = arr_time.length-1 ; i > 0 ; i=i-60){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = "'" + arr_time[i].substr(2, 2) + "." + Number(arr_time[i].substr(5, 2)) + "/" + arr_time[i].substr(8, 2)
      all_arr_time.push(date)
    }    
  }
  return_arr_time = (all_arr_time.reverse()).slice(-60)
  return_arr_val = (all_arr_val.reverse()).slice(-60)

  return [return_arr_time, return_arr_val]
}

function return_10year_weekly_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = arr_time.length-1 ; i > 0 ; i--){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = "'" + arr_time[i].substr(2, 2) + "." + Number(arr_time[i].substr(5, 2))
      all_arr_time.push(date)
    }    
  }
  return_arr_time = all_arr_time.reverse().slice(-(52*10))
  return_arr_val = all_arr_val.reverse().slice(-(52*10))

  return [return_arr_time, return_arr_val]  
}

function return_10year_monthly_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = arr_time.length-1 ; i > 0 ; i = i-2){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = "'" + arr_time[i].substr(2, 2) + "." + Number(arr_time[i].substr(5, 2))
      all_arr_time.push(date)
    }    
  }
  return_arr_time = (all_arr_time.reverse()).slice(-60)
  return_arr_val = (all_arr_val.reverse()).slice(-60)

  return [return_arr_time, return_arr_val]  
}

function return_10year_yearly_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = arr_time.length-1 ; i > 0 ; i--){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = arr_time[i].substr(0, 4)
      all_arr_time.push(date)
    }    
  }
  return_arr_time = (all_arr_time.reverse())
  return_arr_val = (all_arr_val.reverse())

  return [return_arr_time, return_arr_val]  
}

function return_5year_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = arr_time.length-1 ; i > 0 ; i=i-30){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = "'" + arr_time[i].substr(2, 2) + "." + Number(arr_time[i].substr(5, 2)) + "/" + arr_time[i].substr(8, 2)
      all_arr_time.push(date)
    }    
  }
  return_arr_time = (all_arr_time.reverse()).slice(-60)
  return_arr_val = (all_arr_val.reverse()).slice(-60)

  return [return_arr_time, return_arr_val]
}

function return_5year_weekly_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = arr_time.length-1 ; i > 0 ; i--){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = "'" + arr_time[i].substr(2, 2) + "." + Number(arr_time[i].substr(5, 2))
      all_arr_time.push(date)
    }    
  }
  return_arr_time = all_arr_time.reverse().slice(-(52*5))
  return_arr_val = all_arr_val.reverse().slice(-(52*5))

  return [return_arr_time, return_arr_val]  
}

function return_5year_monthly_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = arr_time.length-1 ; i > 0 ; i--){    
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){      
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = "'" + arr_time[i].substr(2, 2) + "." + Number(arr_time[i].substr(5, 2))
      all_arr_time.push(date)
    }    
  }

  return_arr_time = (all_arr_time.reverse()).slice(-60)
  return_arr_val = (all_arr_val.reverse()).slice(-60)

  return [return_arr_time, return_arr_val]  
}


function return_3year_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = arr_time.length-1 ; i > 0 ; i=i-30){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = "'" + arr_time[i].substr(2, 2) + "." + Number(arr_time[i].substr(5, 2)) + "/" + arr_time[i].substr(8, 2)
      all_arr_time.push(date)
    }    
  }
  return_arr_time = (all_arr_time.reverse()).slice(-36)
  return_arr_val = (all_arr_val.reverse()).slice(-36)

  return [return_arr_time, return_arr_val]
}

function return_3year_monthly_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = arr_time.length-1 ; i > 0 ; i--){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = "'" + arr_time[i].substr(2, 2) + "." + Number(arr_time[i].substr(5, 2))
      all_arr_time.push(date)
    }    
  }
  return_arr_time = all_arr_time.reverse().slice(-36)
  return_arr_val = all_arr_val.reverse().slice(-36)

  return [return_arr_time, return_arr_val]  
}

function return_3year_weekly_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = arr_time.length-1 ; i > 0 ; i--){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = "'" + arr_time[i].substr(2, 2) + "." + Number(arr_time[i].substr(5, 2))
      all_arr_time.push(date)
    }    
  }
  return_arr_time = all_arr_time.reverse().slice(-(52*3))
  return_arr_val = all_arr_val.reverse().slice(-(52*3))

  return [return_arr_time, return_arr_val]  
}


function return_1year_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = arr_time.length-1 ; i > 0 ; i=i-6){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = "'" + arr_time[i].substr(2, 2) + "." + Number(arr_time[i].substr(5, 2)) + "/" + arr_time[i].substr(8, 2)
      all_arr_time.push(date)
    }    
  }
  return_arr_time = (all_arr_time.reverse()).slice(-46)
  return_arr_val = (all_arr_val.reverse()).slice(-46)

  return [return_arr_time, return_arr_val]  
}

function return_1year_weekly_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = arr_time.length-1 ; i > 0 ; i--){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = "'" + arr_time[i].substr(2, 2) + "." + Number(arr_time[i].substr(5, 2))
      all_arr_time.push(date)
    }    
  }
  return_arr_time = all_arr_time.reverse().slice(-52)
  return_arr_val = all_arr_val.reverse().slice(-52)

  return [return_arr_time, return_arr_val]  
}

function return_1year_monthly_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = arr_time.length-1 ; i > 0 ; i--){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = "'" + arr_time[i].substr(2, 2) + "." + Number(arr_time[i].substr(5, 2))
      all_arr_time.push(date)
    }    
  }
  return_arr_time = all_arr_time.reverse().slice(-12)
  return_arr_val = all_arr_val.reverse().slice(-12)

  return [return_arr_time, return_arr_val]  
}

function return_6month_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []  

  for(var i = arr_time.length-1 ; i > 0 ; i=i-6){    
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){      
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = "'" + arr_time[i].substr(2, 2) + "." + Number(arr_time[i].substr(5, 2)) + "/" + arr_time[i].substr(8, 2)
      all_arr_time.push(date)
    }
  }  

  return_arr_time = (all_arr_time.reverse()).slice(-25)
  return_arr_val = (all_arr_val.reverse()).slice(-25)

  return [return_arr_time, return_arr_val]
}

function return_3month_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = 0 ; i < arr_time.length ; i++){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = Number(arr_time[i].substr(5, 2)) + "." + arr_time[i].substr(8, 2)
      all_arr_time.push(date)
    }    
  }
  return_arr_time = all_arr_time.slice(-90)
  return_arr_val = all_arr_val.slice(-90)

  return [return_arr_time, return_arr_val]  
}

function return_1month_arr(obj_val, obj_time){
  var arr_val = Object.values(obj_val)
  var arr_time = Object.values(obj_time)

  var all_arr_time = []
  var all_arr_val = []

  for(var i = 0 ; i < arr_time.length ; i++){
    if(Number(arr_val[i]) != 0 || arr_val[i] != undefined || arr_val[i] != null){
      value = Number(arr_val[i])
      all_arr_val.push(value)
      date = Number(arr_time[i].substr(5, 2)) + "." + arr_time[i].substr(8, 2)
      all_arr_time.push(date)
    }    
  }
  return_arr_time = all_arr_time.slice(-30)
  return_arr_val = all_arr_val.slice(-30)

  return [return_arr_time, return_arr_val]  
}

// 2026-10-24: 웹페이지(PC) ScrollSpy 및 멈칫 없는 즉각 스무스 스크롤 최적화
var mfSpyLock = false;
var mfScrollRaf = null;

function goScroll(dest_id){
  if (typeof menu_all === 'undefined' || !menu_all || dest_id >= menu_all.length) return false;
  var targetId = menu_all[dest_id];
  var $target = $('#' + targetId);
  var ga = document.getElementById('graph_area');
  if ($target.length === 0 || !ga) return false;

  // #Currency 등 각 카테고리 헤더(daily_header)의 최상단 타이틀(#daily_title)이 정확히 노출되도록 계산
  var currentGaScroll = ga.scrollTop;
  var topDiff = $target[0].getBoundingClientRect().top - ga.getBoundingClientRect().top - ga.clientTop;
  // margin-top(10px)을 감안하여 헤더 타이틀이 상단에 시원하게 완벽히 노출되도록 4px 여유 적용
  var scrollDest = Math.max(0, Math.round(currentGaScroll + topDiff - 4));

  $("#shortcut_" + targetId).prop("checked", true);

  // 멈칫거림 없는 즉각적인 60fps/120fps easeOutCubic 커스텀 스무스 스크롤 애니메이션
  if (mfScrollRaf) {
    cancelAnimationFrame(mfScrollRaf);
    mfScrollRaf = null;
  }

  var startTop = ga.scrollTop;
  var distance = scrollDest - startTop;

  if (Math.abs(distance) < 2) {
    ga.scrollTop = scrollDest;
    return false;
  }

  mfSpyLock = true;
  var startTime = null;
  var duration = 850; // 850ms: 멈칫 없이 즉각 반응하는 부드러운 스크롤

  function step(currentTime) {
    if (!startTime) startTime = currentTime;
    var elapsed = currentTime - startTime;
    var progress = Math.min(elapsed / duration, 1);
    // easeOutCubic: 출발 프레임부터 최고 속도로 즉각 반응하여 지연/멈칫거림 완전 제거
    var ease = 1 - Math.pow(1 - progress, 3);
    ga.scrollTop = Math.round(startTop + distance * ease);

    if (progress < 1) {
      mfScrollRaf = requestAnimationFrame(step);
    } else {
      ga.scrollTop = scrollDest;
      mfScrollRaf = null;
      setTimeout(function() {
        mfSpyLock = false;
      }, 50);
    }
  }

  mfScrollRaf = requestAnimationFrame(step);
  return false;
}

var menu_all = ['Money_Flow', 'KO_Stock', 'US_Stock', 'Currency', 'Coin', 'Material', 'Oil', 'Bond_Rate', 'Interest', 'External_Money', 'Bond', 'Trade', 'Income', 'Real_Estate', 'Mind']
var menu_position = []
var menu_current_position = []

function show_daily_info(){
  sanitizeHourlyMarket();
  shortcut_html = "<div class='mf-shortcut-bar'>"
  shortcut_html += "<div id='shortcut_menu_pro'>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_Money_Flow' onClick='goScroll(0)' checked><label class='btn btn-outline-danger' id='label_Money_Flow' for='shortcut_Money_Flow'>#MoneyFlow</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_KO_Stock' onClick='goScroll(1)'><label class='btn btn-outline-danger' id='label_KO_Stock' for='shortcut_KO_Stock'>#국내 증시</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_US_Stock' onClick='goScroll(2)'><label class='btn btn-outline-danger' id='label_US_Stock' for='shortcut_US_Stock'>#미국 증시</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_Currency' onClick='goScroll(3)'><label class='btn btn-outline-danger' id='label_Currency' for='shortcut_Currency'>#환율</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_Coin' onClick='goScroll(4)'><label class='btn btn-outline-danger' id='label_Coin' for='shortcut_Coin'>#코인</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_Material' onClick='goScroll(5)'><label class='btn btn-outline-danger' id='label_Material' for='shortcut_Material'>#금 / 원자재</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_Oil' onClick='goScroll(6)'><label class='btn btn-outline-danger' id='label_Oil' for='shortcut_Oil'>#국제 유가</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_Bond_Rate' onClick='goScroll(7)'><label class='btn btn-outline-danger' id='label_Bond_Rate' for='shortcut_Bond_Rate'>#채권 수익률</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_Interest' onClick='goScroll(8)'><label class='btn btn-outline-danger' id='label_Interest' for='shortcut_Interest'>#금리</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_External_Money' onClick='goScroll(9)'><label class='btn btn-outline-danger' id='label_External_Money' for='shortcut_External_Money'>#통화량/외환보유</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_Bond' onClick='goScroll(10)'><label class='btn btn-outline-danger' id='label_Bond' for='shortcut_Bond'>#채권</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_Trade' onClick='goScroll(11)'><label class='btn btn-outline-danger' id='label_Trade' for='shortcut_Trade'>#무역</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_Income' onClick='goScroll(12)'><label class='btn btn-outline-danger' id='label_Income' for='shortcut_Income'>#소득</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_Real_Estate' onClick='goScroll(13)'><label class='btn btn-outline-danger' id='label_Real_Estate' for='shortcut_Real_Estate'>#부동산</label></div>"
    shortcut_html +="<div><input type='radio' class='btnRadioMenu' name='shortcut_menu_list' autocomplete='off' id='shortcut_Mind' onClick='goScroll(14)'><label class='btn btn-outline-danger' id='label_Mind' for='shortcut_Mind'>#심리지표</label></div>"
  shortcut_html +="</div>"
  shortcut_html +="<div class='mf-shortcut-snap-side'><button type='button' class='mf-chart-snap-btn' title='차트 스냅샷 저장' aria-label='차트 스냅샷 저장' onClick='openMoneyflowSnapshotModalPC(\"chart\")'><i class='fa-solid fa-camera'></i></button></div>"
  shortcut_html +="</div>"  
  
  $('#shortcut').append(shortcut_html);

  
  addon_html = ""
  if (typeof buildMoneyFlowHtmlPC === 'function') {
    addon_html += buildMoneyFlowHtmlPC();
  }
  //국내 증시 

    addon_html += "<div class='daily_header' id='KO_Stock'>"
        addon_html += "<div class='daily_title'>국내 증시</div>"
        addon_html += "<div class='daily_sub'>" + daily_updated + "</div>"

        //코스피
        KOR_KOSPI_arr = return_1month_arr(daily_market['yf_KOSPI'], daily_market['TIME'])
        KOR_KOSPI_time_arr = KOR_KOSPI_arr[0]        
        KOR_KOSPI_val_arr = KOR_KOSPI_arr[1]

        KOR_KOSPI_time_arr.push('현재')
        KOR_KOSPI_val_arr.push(hourly_market['KOSPI']['value'])        

        addon_html += "<div class='graph_item'>"
          addon_html += "<div class='subRegion_title'>"
          addon_html += "<div class='subRegion_name'>코스피</div>"
          val_direction = get_direction(hourly_market['KOSPI']['rate'])
            addon_html += "<div class='subValue'>"
              addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['KOSPI']['value'].toFixed(2), val_direction) + "</span></div>"
              addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['KOSPI']['diff'].toFixed(2))[0] + "</span></div>"
              addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['KOSPI']['rate'].toFixed(2))[0] + "%</span></div>"
            addon_html += "</div>"
            addon_html += "<div class='subSelection'>"              
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI' autocomplete='off' id='redraw_1M_KOSPI' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_KOSPI'>1M</label></div>"
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI' autocomplete='off' id='redraw_3M_KOSPI' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_KOSPI'>3M</label></div>"
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI' autocomplete='off' id='redraw_6M_KOSPI' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_KOSPI'>6M</label></div>"
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI' autocomplete='off' id='redraw_1Y_KOSPI' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_KOSPI'>1Y</label></div>"
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI' autocomplete='off' id='redraw_3Y_KOSPI' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_KOSPI'>3Y</label></div>"
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI' autocomplete='off' id='redraw_5Y_KOSPI' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_KOSPI'>5Y</label></div>"
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI' autocomplete='off' id='redraw_10Y_KOSPI' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KOSPI'>10Y</label></div>"
            addon_html += "</div>"
          addon_html += "</div>"

            addon_html += "<div class='graph'> <canvas id='KOSPI_Chart'></canvas></div>"
        
        addon_html += "</div>"

      //코스닥
      KOR_KOSDAQ_arr = return_1month_arr(daily_market['yf_KOSDAQ'], daily_market['TIME'])
      KOR_KOSDAQ_time_arr = KOR_KOSDAQ_arr[0]
      KOR_KOSDAQ_val_arr = KOR_KOSDAQ_arr[1]

      KOR_KOSDAQ_time_arr.push('현재')
      KOR_KOSDAQ_val_arr.push(hourly_market['KOSDAQ']['value'])  

      addon_html += "<div class='graph_item'>"
          addon_html += "<div class='subRegion_title'>"
          addon_html += "<div class='subRegion_name'>코스닥</div>"
          val_direction = get_direction(hourly_market['KOSDAQ']['rate'])
            addon_html += "<div class='subValue'>"
              addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['KOSDAQ']['value'].toFixed(2), val_direction) + "</span></div>"
              addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['KOSDAQ']['diff'].toFixed(2))[0] + "</span></div>"
              addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['KOSDAQ']['rate'].toFixed(2))[0] + "%</span></div>"
            addon_html += "</div>"
            addon_html += "<div class='subSelection'>"              
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSDAQ' autocomplete='off' id='redraw_1M_KOSDAQ' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_KOSDAQ'>1M</label></div>"
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSDAQ' autocomplete='off' id='redraw_3M_KOSDAQ' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_KOSDAQ'>3M</label></div>"
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSDAQ' autocomplete='off' id='redraw_6M_KOSDAQ' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_KOSDAQ'>6M</label></div>"
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSDAQ' autocomplete='off' id='redraw_1Y_KOSDAQ' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_KOSDAQ'>1Y</label></div>"
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSDAQ' autocomplete='off' id='redraw_3Y_KOSDAQ' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_KOSDAQ'>3Y</label></div>"
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSDAQ' autocomplete='off' id='redraw_5Y_KOSDAQ' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_KOSDAQ'>5Y</label></div>"
              addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSDAQ' autocomplete='off' id='redraw_10Y_KOSDAQ' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KOSDAQ'>10Y</label></div>"
            addon_html += "</div>"
          addon_html += "</div>"

            addon_html += "<div class='graph'> <canvas id='KOSDAQ_Chart'></canvas></div>"
        
        addon_html += "</div>"

        //코스피200
        KOR_KOSPI200_arr = return_1month_arr(daily_market['yf_KOSPI200'], daily_market['TIME'])
        KOR_KOSPI200_time_arr = KOR_KOSPI200_arr[0]
        KOR_KOSPI200_val_arr = KOR_KOSPI200_arr[1]

        KOR_KOSPI200_time_arr.push('현재')
        KOR_KOSPI200_val_arr.push(hourly_market['KOSPI200']['value'])         

        addon_html += "<div class='graph_item'>"
            addon_html += "<div class='subRegion_title'>"
            addon_html += "<div class='subRegion_name'>코스피200</div>"
            val_direction = get_direction(hourly_market['KOSPI200']['rate'])
              addon_html += "<div class='subValue'>"
                addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['KOSPI200']['value'].toFixed(2), val_direction) + "</span></div>"
                addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['KOSPI200']['diff'].toFixed(2))[0] + "</span></div>"
                addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['KOSPI200']['rate'].toFixed(2))[0] + "%</span></div>"
              addon_html += "</div>"
              addon_html += "<div class='subSelection'>"              
                addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI200' autocomplete='off' id='redraw_1M_KOSPI200' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_KOSPI200'>1M</label></div>"
                addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI200' autocomplete='off' id='redraw_3M_KOSPI200' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_KOSPI200'>3M</label></div>"
                addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI200' autocomplete='off' id='redraw_6M_KOSPI200' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_KOSPI200'>6M</label></div>"
                addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI200' autocomplete='off' id='redraw_1Y_KOSPI200' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_KOSPI200'>1Y</label></div>"
                addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI200' autocomplete='off' id='redraw_3Y_KOSPI200' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_KOSPI200'>3Y</label></div>"
                addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI200' autocomplete='off' id='redraw_5Y_KOSPI200' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_KOSPI200'>5Y</label></div>"
                addon_html += "<div><input type='radio' class='btnRadio' name='KOR_KOSPI200' autocomplete='off' id='redraw_10Y_KOSPI200' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KOSPI200'>10Y</label></div>"
              addon_html += "</div>"
            addon_html += "</div>"

              addon_html += "<div class='graph'> <canvas id='KOSPI200_Chart'></canvas></div>"
          
          addon_html += "</div>"
    addon_html += "</div>"

  //미국 증시
  //addon_html += "<div class='graph_container' id='US_Stock'>"  

    addon_html += "<div class='daily_header' id='US_Stock'>"
    addon_html += "<div class='daily_title'>미국 증시</div>"
    addon_html += "<div class='daily_sub'>" + daily_updated + "</div>"

    //다우존스
    US_DOW_arr = return_1month_arr(daily_market['yf_DOW'], daily_market['TIME'])
    US_DOW_time_arr = US_DOW_arr[0]
    US_DOW_val_arr = US_DOW_arr[1]

    US_DOW_time_arr.push('현재')
    US_DOW_val_arr.push(hourly_market['DOW']['value'])      

    addon_html += "<div class='graph_item'>"
      addon_html += "<div class='subRegion_title'>"
      addon_html += "<div class='subRegion_name'>다우존스</div>"
      val_direction = get_direction(hourly_market['DOW']['rate'])
        addon_html += "<div class='subValue'>"
          addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['DOW']['value'].toFixed(2), val_direction) + "</span></div>"
          addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['DOW']['diff'].toFixed(2))[0] + "</span></div>"
          addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['DOW']['rate'].toFixed(2))[0] + "%</span></div>"
        addon_html += "</div>"
        addon_html += "<div class='subSelection'>"              
          addon_html += "<div><input type='radio' class='btnRadio' name='US_DOW' autocomplete='off' id='redraw_1M_DOW' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_DOW'>1M</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_DOW' autocomplete='off' id='redraw_3M_DOW' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_DOW'>3M</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_DOW' autocomplete='off' id='redraw_6M_DOW' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_DOW'>6M</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_DOW' autocomplete='off' id='redraw_1Y_DOW' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_DOW'>1Y</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_DOW' autocomplete='off' id='redraw_3Y_DOW' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_DOW'>3Y</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_DOW' autocomplete='off' id='redraw_5Y_DOW' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_DOW'>5Y</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_DOW' autocomplete='off' id='redraw_10Y_DOW' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_DOW'>10Y</label></div>"
        addon_html += "</div>"
      addon_html += "</div>"

      addon_html += "<div class='graph'> <canvas id='DOW_Chart'></canvas></div>"
    
    addon_html += "</div>"

    //나스닥
    US_NASDAQ_arr = return_1month_arr(daily_market['yf_NASDAQ'], daily_market['TIME'])
    US_NASDAQ_time_arr = US_NASDAQ_arr[0]
    US_NASDAQ_val_arr = US_NASDAQ_arr[1]

    US_NASDAQ_time_arr.push('현재')
    US_NASDAQ_val_arr.push(hourly_market['NAS']['value'])        

    addon_html += "<div class='graph_item'>"
      addon_html += "<div class='subRegion_title'>"
      addon_html += "<div class='subRegion_name'>나스닥</div>"
      val_direction = get_direction(hourly_market['NAS']['rate'])
        addon_html += "<div class='subValue'>"
          addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['NAS']['value'].toFixed(2), val_direction) + "</span></div>"
          addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['NAS']['diff'].toFixed(2))[0] + "</span></div>"
          addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['NAS']['rate'].toFixed(2))[0] + "%</span></div>"
        addon_html += "</div>"
        addon_html += "<div class='subSelection'>"              
          addon_html += "<div><input type='radio' class='btnRadio' name='US_NASDAQ' autocomplete='off' id='redraw_1M_NASDAQ' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_NASDAQ'>1M</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_NASDAQ' autocomplete='off' id='redraw_3M_NASDAQ' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_NASDAQ'>3M</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_NASDAQ' autocomplete='off' id='redraw_6M_NASDAQ' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_NASDAQ'>6M</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_NASDAQ' autocomplete='off' id='redraw_1Y_NASDAQ' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_NASDAQ'>1Y</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_NASDAQ' autocomplete='off' id='redraw_3Y_NASDAQ' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_NASDAQ'>3Y</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_NASDAQ' autocomplete='off' id='redraw_5Y_NASDAQ' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_NASDAQ'>5Y</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_NASDAQ' autocomplete='off' id='redraw_10Y_NASDAQ' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_NASDAQ'>10Y</label></div>"
        addon_html += "</div>"
      addon_html += "</div>"

      addon_html += "<div class='graph'> <canvas id='NASDAQ_Chart'></canvas></div>"
    
    addon_html += "</div>"

    //S&P500
    US_SNP_arr = return_1month_arr(daily_market['yf_SNP'], daily_market['TIME'])
    US_SNP_time_arr = US_SNP_arr[0]
    US_SNP_val_arr = US_SNP_arr[1]

    US_SNP_time_arr.push('현재')
    US_SNP_val_arr.push(hourly_market['SNP']['value'])      

    addon_html += "<div class='graph_item'>"
      addon_html += "<div class='subRegion_title'>"
      addon_html += "<div class='subRegion_name'>S&P500</div>"
      val_direction = get_direction(hourly_market['SNP']['rate'])
        addon_html += "<div class='subValue'>"
          addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['SNP']['value'].toFixed(2), val_direction) + "</span></div>"
          addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['SNP']['diff'].toFixed(2))[0] + "</span></div>"
          addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['SNP']['rate'].toFixed(2))[0] + "%</span></div>"
        addon_html += "</div>"
        addon_html += "<div class='subSelection'>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_SNP' autocomplete='off' id='redraw_1M_SNP' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_SNP'>1M</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_SNP' autocomplete='off' id='redraw_3M_SNP' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_SNP'>3M</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_SNP' autocomplete='off' id='redraw_6M_SNP' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_SNP'>6M</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_SNP' autocomplete='off' id='redraw_1Y_SNP' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_SNP'>1Y</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_SNP' autocomplete='off' id='redraw_3Y_SNP' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_SNP'>3Y</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_SNP' autocomplete='off' id='redraw_5Y_SNP' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_SNP'>5Y</label></div>"
          addon_html += "<div><input type='radio' class='btnRadio' name='US_SNP' autocomplete='off' id='redraw_10Y_SNP' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_SNP'>10Y</label></div>"
        addon_html += "</div>"
      addon_html += "</div>"

      addon_html += "<div class='graph'> <canvas id='SNP_Chart'></canvas></div>"
    
    addon_html += "</div>"
  addon_html += "</div>"
  
//환율
addon_html += "<div class='daily_header' id='Currency'>"
addon_html += "<div class='daily_title'>환율</div>"
addon_html += "<div class='daily_sub'>" + daily_updated + "</div>"

//USDKRW
USDKRW_arr = return_1month_arr(get_currency_source('US'), daily_market['TIME'])
USDKRW_time_arr = USDKRW_arr[0]
USDKRW_val_arr = USDKRW_arr[1]

USDKRW_time_arr.push('현재')
USDKRW_val_arr.push(hourly_market['USDKRW']['value'])

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title'>"
  addon_html += "<div class='subRegion_name'>달러→원</div>"
  val_direction = get_direction(hourly_market['USDKRW']['rate'])
    addon_html += "<div class='subValue'>"
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['USDKRW']['value'].toFixed(2), val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['USDKRW']['diff'].toFixed(2))[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['USDKRW']['rate'].toFixed(2))[0] + "%</span></div>"
    addon_html += "</div>"
    addon_html += "<div class='subSelection'>"              
      addon_html += "<div><input type='radio' class='btnRadio' name='USDKRW' autocomplete='off' id='redraw_1M_USDKRW' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_USDKRW'>1M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='USDKRW' autocomplete='off' id='redraw_3M_USDKRW' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_USDKRW'>3M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='USDKRW' autocomplete='off' id='redraw_6M_USDKRW' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_USDKRW'>6M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='USDKRW' autocomplete='off' id='redraw_1Y_USDKRW' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_USDKRW'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='USDKRW' autocomplete='off' id='redraw_3Y_USDKRW' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_USDKRW'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='USDKRW' autocomplete='off' id='redraw_5Y_USDKRW' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_USDKRW'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='USDKRW' autocomplete='off' id='redraw_10Y_USDKRW' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_USDKRW'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='USDKRW_Chart'></canvas></div>"

addon_html += "</div>"

//JPYKRW
JPYKRW_arr = return_1month_arr(get_currency_source('JP'), daily_market['TIME'])
JPYKRW_time_arr = JPYKRW_arr[0]
JPYKRW_val_arr = JPYKRW_arr[1]

JPYKRW_time_arr.push('현재')
JPYKRW_val_arr.push(hourly_market['JPYKRW']['value'])

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title'>"
  addon_html += "<div class='subRegion_name'>100엔→원</div>"
  val_direction = get_direction(hourly_market['JPYKRW']['rate'])
    addon_html += "<div class='subValue'>"
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['JPYKRW']['value'].toFixed(2), val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['JPYKRW']['diff'].toFixed(2))[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['JPYKRW']['rate'].toFixed(2))[0] + "%</span></div>"
    addon_html += "</div>"
    addon_html += "<div class='subSelection'>"              
      addon_html += "<div><input type='radio' class='btnRadio' name='JPYKRW' autocomplete='off' id='redraw_1M_JPYKRW' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_JPYKRW'>1M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='JPYKRW' autocomplete='off' id='redraw_3M_JPYKRW' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_JPYKRW'>3M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='JPYKRW' autocomplete='off' id='redraw_6M_JPYKRW' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_JPYKRW'>6M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='JPYKRW' autocomplete='off' id='redraw_1Y_JPYKRW' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_JPYKRW'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='JPYKRW' autocomplete='off' id='redraw_3Y_JPYKRW' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_JPYKRW'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='JPYKRW' autocomplete='off' id='redraw_5Y_JPYKRW' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_JPYKRW'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='JPYKRW' autocomplete='off' id='redraw_10Y_JPYKRW' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_JPYKRW'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='JPYKRW_Chart'></canvas></div>"

addon_html += "</div>"

//EURKRW
EURKRW_arr = return_1month_arr(get_currency_source('EU'), daily_market['TIME'])
EURKRW_time_arr = EURKRW_arr[0]
EURKRW_val_arr = EURKRW_arr[1]

EURKRW_time_arr.push('현재')
EURKRW_val_arr.push(hourly_market['EURKRW']['value'])

  addon_html += "<div class='graph_item'>"
    addon_html += "<div class='subRegion_title'>"
    addon_html += "<div class='subRegion_name'>유로→원</div>"
    val_direction = get_direction(hourly_market['EURKRW']['rate'])
      addon_html += "<div class='subValue'>"
        addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['EURKRW']['value'].toFixed(2), val_direction) + "</span></div>"
        addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['EURKRW']['diff'].toFixed(2))[0] + "</span></div>"
        addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['EURKRW']['rate'].toFixed(2))[0] + "%</span></div>"
      addon_html += "</div>"
      addon_html += "<div class='subSelection'>"              
        addon_html += "<div><input type='radio' class='btnRadio' name='EURKRW' autocomplete='off' id='redraw_1M_EURKRW' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_EURKRW'>1M</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='EURKRW' autocomplete='off' id='redraw_3M_EURKRW' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_EURKRW'>3M</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='EURKRW' autocomplete='off' id='redraw_6M_EURKRW' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_EURKRW'>6M</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='EURKRW' autocomplete='off' id='redraw_1Y_EURKRW' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_EURKRW'>1Y</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='EURKRW' autocomplete='off' id='redraw_3Y_EURKRW' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_EURKRW'>3Y</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='EURKRW' autocomplete='off' id='redraw_5Y_EURKRW' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_EURKRW'>5Y</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='EURKRW' autocomplete='off' id='redraw_10Y_EURKRW' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_EURKRW'>10Y</label></div>"
      addon_html += "</div>"
    addon_html += "</div>"

    addon_html += "<div class='graph'> <canvas id='EURKRW_Chart'></canvas></div>"

  addon_html += "</div>"

//달러인덱스
Dollar_Index_arr = return_1month_arr(daily_market['yf_Dollar_Index'], daily_market['TIME'])
Dollar_Index_time_arr = Dollar_Index_arr[0]
Dollar_Index_val_arr = Dollar_Index_arr[1]

Dollar_Index_time_arr.push('현재')
Dollar_Index_val_arr.push(hourly_market['Dollar_Index']['value'])

  addon_html += "<div class='graph_item'>"
    addon_html += "<div class='subRegion_title'>"
    addon_html += "<div class='subRegion_name'>달러 인덱스</div>"
    val_direction = get_direction(hourly_market['Dollar_Index']['rate'])
      addon_html += "<div class='subValue'>"
        addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['Dollar_Index']['value'], val_direction) + "</span></div>"
        addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['Dollar_Index']['diff'])[0] + "</span></div>"
        addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['Dollar_Index']['rate'])[0] + "%</span></div>"
      addon_html += "</div>"
      addon_html += "<div class='subSelection'>"              
        addon_html += "<div><input type='radio' class='btnRadio' name='Dollar_Index' autocomplete='off' id='redraw_1M_Dollar_Index' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_Dollar_Index'>1M</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='Dollar_Index' autocomplete='off' id='redraw_3M_Dollar_Index' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_Dollar_Index'>3M</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='Dollar_Index' autocomplete='off' id='redraw_6M_Dollar_Index' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_Dollar_Index'>6M</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='Dollar_Index' autocomplete='off' id='redraw_1Y_Dollar_Index' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_Dollar_Index'>1Y</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='Dollar_Index' autocomplete='off' id='redraw_3Y_Dollar_Index' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_Dollar_Index'>3Y</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='Dollar_Index' autocomplete='off' id='redraw_5Y_Dollar_Index' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_Dollar_Index'>5Y</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='Dollar_Index' autocomplete='off' id='redraw_10Y_Dollar_Index' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_Dollar_Index'>10Y</label></div>"
      addon_html += "</div>"
    addon_html += "</div>"

    addon_html += "<div class='graph'><canvas id='Dollar_Index_Chart'></canvas></div>"

  addon_html += "</div>"  
addon_html += "</div>"


//코인
  //addon_html += "<div class='graph_container'>"  

  addon_html += "<div class='daily_header' id='Coin'>"
  addon_html += "<div class='daily_title'>코인</div>"
  addon_html += "<div class='daily_sub'>" + daily_updated + "</div>"

  //BTCUSD
  BTCUSD_arr = return_1month_arr(daily_market['yf_BTCUSD'], daily_market['TIME'])
  BTCUSD_time_arr = BTCUSD_arr[0]
  BTCUSD_val_arr = BTCUSD_arr[1]

  BTCUSD_time_arr.push('현재')
  BTCUSD_val_arr.push(hourly_market['USDT-BTC']['value'])

  addon_html += "<div class='graph_item'>"
    addon_html += "<div class='subRegion_title'>"
    addon_html += "<div class='subRegion_name'>비트코인</div>"
    val_direction = get_direction(hourly_market['USDT-BTC']['rate'])
      addon_html += "<div class='subValue'>"
        addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['USDT-BTC']['value'].toFixed(2), val_direction) + "</span></div>"
        addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['USDT-BTC']['diff'].toFixed(2))[0] + "</span></div>"
        addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['USDT-BTC']['rate'].toFixed(2))[0] + "%</span></div>"
      addon_html += "</div>"
      addon_html += "<div class='subSelection'>"
        addon_html += "<div><input type='radio' class='btnRadio' name='BTCUSD' autocomplete='off' id='redraw_1M_BTCUSD' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_BTCUSD'>1M</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='BTCUSD' autocomplete='off' id='redraw_3M_BTCUSD' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_BTCUSD'>3M</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='BTCUSD' autocomplete='off' id='redraw_6M_BTCUSD' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_BTCUSD'>6M</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='BTCUSD' autocomplete='off' id='redraw_1Y_BTCUSD' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_BTCUSD'>1Y</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='BTCUSD' autocomplete='off' id='redraw_3Y_BTCUSD' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_BTCUSD'>3Y</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='BTCUSD' autocomplete='off' id='redraw_5Y_BTCUSD' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_BTCUSD'>5Y</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='BTCUSD' autocomplete='off' id='redraw_10Y_BTCUSD' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_BTCUSD'>10Y</label></div>"
      addon_html += "</div>"
    addon_html += "</div>"

    addon_html += "<div class='graph'> <canvas id='BTCUSD_Chart'></canvas></div>"

  addon_html += "</div>"

  //ETHUSD
  ETHUSD_arr = return_1month_arr(daily_market['yf_ETHUSD'], daily_market['TIME'])
  ETHUSD_time_arr = ETHUSD_arr[0]
  ETHUSD_val_arr = ETHUSD_arr[1]

  ETHUSD_time_arr.push('현재')
  ETHUSD_val_arr.push(hourly_market['USDT-ETH']['value'])

  addon_html += "<div class='graph_item'>"
    addon_html += "<div class='subRegion_title'>"
    addon_html += "<div class='subRegion_name'>이더리움</div>"
    val_direction = get_direction(hourly_market['USDT-ETH']['rate'])
      addon_html += "<div class='subValue'>"
        addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['USDT-ETH']['value'].toFixed(2), val_direction) + "</span></div>"
        addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['USDT-ETH']['diff'].toFixed(2))[0] + "</span></div>"
        addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['USDT-ETH']['rate'].toFixed(2))[0] + "%</span></div>"
      addon_html += "</div>"
      addon_html += "<div class='subSelection'>"              
        addon_html += "<div></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='ETHUSD' autocomplete='off' id='redraw_1M_ETHUSD' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_ETHUSD'>1M</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='ETHUSD' autocomplete='off' id='redraw_3M_ETHUSD' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_ETHUSD'>3M</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='ETHUSD' autocomplete='off' id='redraw_6M_ETHUSD' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_ETHUSD'>6M</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='ETHUSD' autocomplete='off' id='redraw_1Y_ETHUSD' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_ETHUSD'>1Y</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='ETHUSD' autocomplete='off' id='redraw_3Y_ETHUSD' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_ETHUSD'>3Y</label></div>"
        addon_html += "<div><input type='radio' class='btnRadio' name='ETHUSD' autocomplete='off' id='redraw_5Y_ETHUSD' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_ETHUSD'>5Y</label></div>"        
      addon_html += "</div>"
    addon_html += "</div>"

    addon_html += "<div class='graph'> <canvas id='ETHUSD_Chart'></canvas></div>"

  addon_html += "</div>"
addon_html += "</div>"

//금/원자재
//addon_html += "<div class='graph_container'>"  

addon_html += "<div class='daily_header' id='Material'>"
addon_html += "<div class='daily_title'>금 / 원자재</div>"
addon_html += "<div class='daily_sub'>" + daily_updated + "</div>"

//Gold
Gold_arr = return_1month_arr(daily_market['yf_Gold'], daily_market['TIME'])
Gold_time_arr = Gold_arr[0]
Gold_val_arr = Gold_arr[1]
Gold_hourly_val = String(hourly_market['YF_Gold']['value']).replaceAll(",", "")

Gold_time_arr.push('현재')
Gold_val_arr.push(Number(Gold_hourly_val))

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title'>"
  addon_html += "<div class='subRegion_name'>금</div>"
  val_direction = get_direction(Number(hourly_market['YF_Gold']['rate']))
    addon_html += "<div class='subValue'>"
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(Number(Gold_hourly_val).toFixed(2), val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(Number(hourly_market['YF_Gold']['diff']).toFixed(2))[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(Number(hourly_market['YF_Gold']['rate']).toFixed(2))[0] + "%</span></div>"
    addon_html += "</div>"
    addon_html += "<div class='subSelection'>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Gold' autocomplete='off' id='redraw_1M_Gold' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_Gold'>1M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Gold' autocomplete='off' id='redraw_3M_Gold' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_Gold'>3M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Gold' autocomplete='off' id='redraw_6M_Gold' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_Gold'>6M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Gold' autocomplete='off' id='redraw_1Y_Gold' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_Gold'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Gold' autocomplete='off' id='redraw_3Y_Gold' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_Gold'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Gold' autocomplete='off' id='redraw_5Y_Gold' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_Gold'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Gold' autocomplete='off' id='redraw_10Y_Gold' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_Gold'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='Gold_Chart'></canvas></div>"

addon_html += "</div>"

//Silver
Silver_arr = return_1month_arr(daily_market['yf_Silver'], daily_market['TIME'])
Silver_time_arr = Silver_arr[0]
Silver_val_arr = Silver_arr[1]

Silver_time_arr.push('현재')
Silver_val_arr.push(Number(hourly_market['YF_Silver']['value']))

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title'>"
  addon_html += "<div class='subRegion_name'>은</div>"
  val_direction = get_direction(hourly_market['YF_Silver']['rate'])
    addon_html += "<div class='subValue'>"
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(Number(hourly_market['YF_Silver']['value']).toFixed(2), val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(Number(hourly_market['YF_Silver']['diff']).toFixed(2))[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(Number(hourly_market['YF_Silver']['rate']).toFixed(2))[0] + "%</span></div>"
    addon_html += "</div>"
    addon_html += "<div class='subSelection'>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='Silver' autocomplete='off' id='redraw_1M_Silver' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_Silver'>1M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Silver' autocomplete='off' id='redraw_3M_Silver' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_Silver'>3M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Silver' autocomplete='off' id='redraw_6M_Silver' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_Silver'>6M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Silver' autocomplete='off' id='redraw_1Y_Silver' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_Silver'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Silver' autocomplete='off' id='redraw_3Y_Silver' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_Silver'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Silver' autocomplete='off' id='redraw_5Y_Silver' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_Silver'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Silver' autocomplete='off' id='redraw_10Y_Silver' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_Silver'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='Silver_Chart'></canvas></div>"

addon_html += "</div>"

//Copper
Copper_arr = return_1month_arr(daily_market['yf_Copper'], daily_market['TIME'])
Copper_time_arr = Copper_arr[0]
Copper_val_arr = Copper_arr[1]

Copper_time_arr.push('현재')
Copper_val_arr.push(hourly_market['YF_Copper']['value'])

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title'>"
  addon_html += "<div class='subRegion_name'>구리</div>"
  val_direction = get_direction(hourly_market['YF_Copper']['rate'])
    addon_html += "<div class='subValue'>"
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(Number(hourly_market['YF_Copper']['value']).toFixed(2), val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(Number(hourly_market['YF_Copper']['diff']).toFixed(2))[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(Number(hourly_market['YF_Copper']['rate']).toFixed(2))[0] + "%</span></div>"
    addon_html += "</div>"
    addon_html += "<div class='subSelection'>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='Copper' autocomplete='off' id='redraw_1M_Copper' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_Copper'>1M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Copper' autocomplete='off' id='redraw_3M_Copper' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_Copper'>3M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Copper' autocomplete='off' id='redraw_6M_Copper' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_Copper'>6M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Copper' autocomplete='off' id='redraw_1Y_Copper' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_Copper'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Copper' autocomplete='off' id='redraw_3Y_Copper' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_Copper'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Copper' autocomplete='off' id='redraw_5Y_Copper' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_Copper'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Copper' autocomplete='off' id='redraw_10Y_Copper' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_Copper'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='Copper_Chart'></canvas></div>"

addon_html += "</div>"
addon_html += "</div>"

//국제 유가
//addon_html += "<div class='graph_container'>"  

addon_html += "<div class='daily_header' id='Oil'>"
addon_html += "<div class='daily_title'>국제 유가</div>"
addon_html += "<div class='daily_sub'>" + daily_updated + "</div>"

//WTI
WTI_arr = return_1month_arr(daily_market['yf_WTI'], daily_market['TIME'])
WTI_time_arr = WTI_arr[0]
WTI_val_arr = WTI_arr[1]

WTI_time_arr.push('현재')
WTI_val_arr.push(hourly_market['YF_WTI']['value'])

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title'>"
  addon_html += "<div class='subRegion_name'>서부텍사스유</div>"
  val_direction = get_direction(hourly_market['YF_WTI']['rate'])
    addon_html += "<div class='subValue'>"
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['YF_WTI']['value'].toFixed(2), val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['YF_WTI']['diff'].toFixed(2))[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['YF_WTI']['rate'].toFixed(2))[0] + "%</span></div>"
    addon_html += "</div>"
    addon_html += "<div class='subSelection'>"
      addon_html += "<div><input type='radio' class='btnRadio' name='WTI' autocomplete='off' id='redraw_1M_WTI' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_WTI'>1M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='WTI' autocomplete='off' id='redraw_3M_WTI' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_WTI'>3M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='WTI' autocomplete='off' id='redraw_6M_WTI' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_WTI'>6M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='WTI' autocomplete='off' id='redraw_1Y_WTI' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_WTI'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='WTI' autocomplete='off' id='redraw_3Y_WTI' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_WTI'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='WTI' autocomplete='off' id='redraw_5Y_WTI' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_WTI'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='WTI' autocomplete='off' id='redraw_10Y_WTI' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_WTI'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='WTI_Chart'></canvas></div>"

addon_html += "</div>"

//Dubai
Dubai_arr = return_1year_monthly_arr(monthly_market['BOK_Oil_Dubai'], monthly_market['TIME'])
Dubai_time_arr = Dubai_arr[0]
Dubai_val_arr = Dubai_arr[1]

Dubai_time_arr.push('현재')
Dubai_val_arr.push(hourly_market['Dubai']['value'])

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title'>"
  addon_html += "<div class='subRegion_name'>두바이유</div>"
  val_direction = get_direction(hourly_market['Dubai']['rate'])
    addon_html += "<div class='subValue'>"
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['Dubai']['value'].toFixed(2), val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['Dubai']['diff'].toFixed(2))[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['Dubai']['rate'].toFixed(2))[0] + "%</span></div>"
    addon_html += "</div>"
    addon_html += "<div class='subSelection'>"      
      addon_html += "<div></div>"
      addon_html += "<div></div>"
      addon_html += "<div></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Dubai' autocomplete='off' id='redraw_1Y_Dubai' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_Dubai'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Dubai' autocomplete='off' id='redraw_3Y_Dubai' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_Dubai'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Dubai' autocomplete='off' id='redraw_5Y_Dubai' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_Dubai'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Dubai' autocomplete='off' id='redraw_10Y_Dubai' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_Dubai'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='Dubai_Chart'></canvas></div>"

addon_html += "</div>"

//Brent
Brent_arr = return_1month_arr(daily_market['yf_Brent'], daily_market['TIME'])
Brent_time_arr = Brent_arr[0]
Brent_val_arr = Brent_arr[1]

Brent_time_arr.push('현재')
Brent_val_arr.push(hourly_market['YF_Brent']['value'])

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title'>"
  addon_html += "<div class='subRegion_name'>브렌트유</div>"
  val_direction = get_direction(hourly_market['YF_Brent']['rate'])
    addon_html += "<div class='subValue'>"
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['YF_Brent']['value'].toFixed(2), val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['YF_Brent']['diff'].toFixed(2))[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['YF_Brent']['rate'].toFixed(2))[0] + "%</span></div>"
    addon_html += "</div>"
    addon_html += "<div class='subSelection'>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='Brent' autocomplete='off' id='redraw_1M_Brent' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_Brent'>1M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Brent' autocomplete='off' id='redraw_3M_Brent' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_Brent'>3M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Brent' autocomplete='off' id='redraw_6M_Brent' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_Brent'>6M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Brent' autocomplete='off' id='redraw_1Y_Brent' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_Brent'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Brent' autocomplete='off' id='redraw_3Y_Brent' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_Brent'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Brent' autocomplete='off' id='redraw_5Y_Brent' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_Brent'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Brent' autocomplete='off' id='redraw_10Y_Brent' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_Brent'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='Brent_Chart'></canvas></div>"

addon_html += "</div>"
addon_html += "</div>"

//채권 수익률
//addon_html += "<div class='graph_container'>"  

addon_html += "<div class='daily_header' id='Bond_Rate'>"
addon_html += "<div class='daily_title'>채권 수익률</div>"
addon_html += "<div class='daily_sub'>" + daily_updated + "</div>"

//미국 채권
US_Bond_30y_arr = return_1month_arr(daily_market['FRED_BondYield30'], daily_market['TIME'])
US_Bond_30y_time_arr = US_Bond_30y_arr[0]
US_Bond_30y_val_arr = US_Bond_30y_arr[1]

US_Bond_30y_time_arr.push('현재')
US_Bond_30y_val_arr.push(hourly_market['US30YT_Bond']['value'])

US_Bond_10y_arr = return_1month_arr(daily_market['FRED_BondYield10'], daily_market['TIME'])
US_Bond_10y_time_arr = US_Bond_10y_arr[0]
US_Bond_10y_val_arr = US_Bond_10y_arr[1]

US_Bond_10y_time_arr.push('현재')
US_Bond_10y_val_arr.push(hourly_market['US10YT_Bond']['value'])

US_Bond_5y_arr = return_1month_arr(daily_market['FRED_BondYield05'], daily_market['TIME'])
US_Bond_5y_time_arr = US_Bond_5y_arr[0]
US_Bond_5y_val_arr = US_Bond_5y_arr[1]

US_Bond_5y_time_arr.push('현재')
US_Bond_5y_val_arr.push(hourly_market['US5YT_Bond']['value'])

US_Bond_3y_arr = return_1month_arr(daily_market['FRED_BondYield03'], daily_market['TIME'])
US_Bond_3y_time_arr = US_Bond_3y_arr[0]
US_Bond_3y_val_arr = US_Bond_3y_arr[1]

US_Bond_3y_time_arr.push('현재')
US_Bond_3y_val_arr.push(hourly_market['US3YT_Bond']['value'])

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title'>"
  addon_html += "<div class='subRegion_name'>미국 국채 30년</div>"
  val_direction = get_direction(hourly_market['US30YT_Bond']['rate'])
    addon_html += "<div class='subValue'>"
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['US30YT_Bond']['value'], val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['US30YT_Bond']['diff'])[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['US30YT_Bond']['rate'])[0] + "%</span></div>"
    addon_html += "</div>"

    addon_html += "<div></div>"

    /*
    addon_html += "<div class='subRegion_name'>미국 국채 10년</div>"
    addon_html += "<div class='subValue'>"      
      val_direction = get_direction(hourly_market['US10YT_Bond']['rate'])
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['US10YT_Bond']['value'], val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['US10YT_Bond']['diff'])[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['US10YT_Bond']['rate'])[0] + "%</span></div>"
    addon_html += "</div>"

    addon_html += "<div></div>"

    addon_html += "<div class='subRegion_name'>미국 국채 5년</div>"
    addon_html += "<div class='subValue'>"      
      val_direction = get_direction(hourly_market['US5YT_Bond']['rate'])
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['US5YT_Bond']['value'], val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['US5YT_Bond']['diff'])[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['US5YT_Bond']['rate'])[0] + "%</span></div>"
    addon_html += "</div>"

    addon_html += "<div></div>"
    */

    addon_html += "<div class='subRegion_name'>미국 국채 3년</div>"
    addon_html += "<div class='subValue'>"      
      val_direction = get_direction(hourly_market['US3YT_Bond']['rate'])    
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['US3YT_Bond']['value'], val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['US3YT_Bond']['diff'])[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['US3YT_Bond']['rate'])[0] + "%</span></div>"
    addon_html += "</div>"

    addon_html += "<div class='subSelection'>"
      addon_html += "<div><input type='radio' class='btnRadio' name='US_Bond_Rate' autocomplete='off' id='redraw_1M_US_Bond_Rate' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_US_Bond_Rate'>1M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='US_Bond_Rate' autocomplete='off' id='redraw_3M_US_Bond_Rate' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_US_Bond_Rate'>3M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='US_Bond_Rate' autocomplete='off' id='redraw_6M_US_Bond_Rate' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_US_Bond_Rate'>6M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='US_Bond_Rate' autocomplete='off' id='redraw_1Y_US_Bond_Rate' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_US_Bond_Rate'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='US_Bond_Rate' autocomplete='off' id='redraw_3Y_US_Bond_Rate' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_US_Bond_Rate'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='US_Bond_Rate' autocomplete='off' id='redraw_5Y_US_Bond_Rate' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_US_Bond_Rate'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='US_Bond_Rate' autocomplete='off' id='redraw_10Y_US_Bond_Rate' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_US_Bond_Rate'>10Y</label></div>"
    addon_html += "</div>"

  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='US_Bond_Rate_Chart'></canvas></div>"

addon_html += "</div>"

//한국 채권
KO_Bond_30y_arr = return_1month_arr(daily_market['BOK_BondYield30'], daily_market['TIME'])
KO_Bond_30y_time_arr = KO_Bond_30y_arr[0]
KO_Bond_30y_val_arr = KO_Bond_30y_arr[1]

KO_Bond_30y_time_arr.push('현재')
KO_Bond_30y_val_arr.push(hourly_market['KR30YT_Bond']['value'])

KO_Bond_10y_arr = return_1month_arr(daily_market['BOK_BondYield10'], daily_market['TIME'])
KO_Bond_10y_time_arr = KO_Bond_10y_arr[0]
KO_Bond_10y_val_arr = KO_Bond_10y_arr[1]

KO_Bond_10y_time_arr.push('현재')
KO_Bond_10y_val_arr.push(hourly_market['KR10YT_Bond']['value'])

KO_Bond_5y_arr = return_1month_arr(daily_market['BOK_BondYield05'], daily_market['TIME'])
KO_Bond_5y_time_arr = KO_Bond_5y_arr[0]
KO_Bond_5y_val_arr = KO_Bond_5y_arr[1]

KO_Bond_5y_time_arr.push('현재')
KO_Bond_5y_val_arr.push(hourly_market['KR5YT_Bond']['value'])

KO_Bond_3y_arr = return_1month_arr(daily_market['BOK_BondYield03'], daily_market['TIME'])
KO_Bond_3y_time_arr = KO_Bond_3y_arr[0]
KO_Bond_3y_val_arr = KO_Bond_3y_arr[1]

KO_Bond_3y_time_arr.push('현재')
KO_Bond_3y_val_arr.push(hourly_market['KR3YT_Bond']['value'])

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title'>"
  addon_html += "<div class='subRegion_name'>한국 국채 30년</div>"
  val_direction = get_direction(hourly_market['KR30YT_Bond']['rate'])
    addon_html += "<div class='subValue'>"
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['KR30YT_Bond']['value'], val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['KR30YT_Bond']['diff'])[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['KR30YT_Bond']['rate'])[0] + "%</span></div>"
    addon_html += "</div>"

    addon_html += "<div></div>"

    /*
    addon_html += "<div class='subRegion_name'>한국 국채 10년</div>"
    addon_html += "<div class='subValue'>"      
      val_direction = get_direction(hourly_market['KR10YT_Bond']['rate'])
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['KR10YT_Bond']['value'], val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['KR10YT_Bond']['diff'])[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['KR10YT_Bond']['rate'])[0] + "%</span></div>"
    addon_html += "</div>"

    addon_html += "<div></div>"

    addon_html += "<div class='subRegion_name'>한국 국채 5년</div>"
    addon_html += "<div class='subValue'>"      
      val_direction = get_direction(hourly_market['KR5YT_Bond']['rate'])
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['KR5YT_Bond']['value'], val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['KR5YT_Bond']['diff'])[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['KR5YT_Bond']['rate'])[0] + "%</span></div>"
    addon_html += "</div>"

    addon_html += "<div></div>"
    */

    addon_html += "<div class='subRegion_name'>한국 국채 3년</div>"
    addon_html += "<div class='subValue'>"      
      val_direction = get_direction(hourly_market['KR3YT_Bond']['rate'])    
      addon_html += "<div class = 'current_val2'>" + set_color_tag2(hourly_market['KR3YT_Bond']['value'], val_direction) + "</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(hourly_market['KR3YT_Bond']['diff'])[0] + "</span></div>"
      addon_html += "<div class = 'rate_val2'>" + set_color_tag_plusminus(hourly_market['KR3YT_Bond']['rate'])[0] + "%</span></div>"
    addon_html += "</div>"

    addon_html += "<div class='subSelection'>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_Bond_Rate' autocomplete='off' id='redraw_1M_KO_Bond_Rate' onClick='redraw_graph(this, \"1M\")' checked><label class='btn btn-outline-danger' id='label_1M' for='redraw_1M_KO_Bond_Rate'>1M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_Bond_Rate' autocomplete='off' id='redraw_3M_KO_Bond_Rate' onClick='redraw_graph(this, \"3M\")'><label class='btn btn-outline-danger' id='label_3M' for='redraw_3M_KO_Bond_Rate'>3M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_Bond_Rate' autocomplete='off' id='redraw_6M_KO_Bond_Rate' onClick='redraw_graph(this, \"6M\")'><label class='btn btn-outline-danger' id='label_6M' for='redraw_6M_KO_Bond_Rate'>6M</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_Bond_Rate' autocomplete='off' id='redraw_1Y_KO_Bond_Rate' onClick='redraw_graph(this, \"1Y\")'><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_KO_Bond_Rate'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_Bond_Rate' autocomplete='off' id='redraw_3Y_KO_Bond_Rate' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_KO_Bond_Rate'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_Bond_Rate' autocomplete='off' id='redraw_5Y_KO_Bond_Rate' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_KO_Bond_Rate'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_Bond_Rate' autocomplete='off' id='redraw_10Y_KO_Bond_Rate' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KO_Bond_Rate'>10Y</label></div>"
    addon_html += "</div>"    

  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='KO_Bond_Rate_Chart'></canvas></div>"

addon_html += "</div>"
addon_html += "</div>"

//금리
//addon_html += "<div class='graph_container'>"  

addon_html += "<div class='daily_header' id='Interest'>"
addon_html += "<div class='daily_title'>금리</div>"
addon_html += "<div class='daily_sub'>한국: " + monthly_updated + " | 미국: " + daily_updated + "</div>"

//한국금리
BOK_interest_arr = return_1year_monthly_arr(monthly_market['BOK_Standard_Interest'], monthly_market['TIME'])
BOK_interest_time_arr = BOK_interest_arr[0]
BOK_interest_val_arr = BOK_interest_arr[1]

BOK_interest_time_arr.push('현재')
BOK_interest_time_len = Object.keys(monthly_market['BOK_Standard_Interest']).length
BOK_interest_val_arr.push(monthly_market['BOK_Standard_Interest'][BOK_interest_time_len-1])

//미국금리
FRED_interest_monthly_arr = []
FRED_time_monthly_arr = []

FRED_interest_daily_arr = Object.values(daily_market['FRED_Interest'])
FRED_time_daily_arr = Object.values(daily_market['TIME'])
monthly_time_arr = Object.values(monthly_market['TIME'])
for (var i = 0 ; i < monthly_time_arr.length ; i++){  
  for (var j = 0 ; j < FRED_time_daily_arr.length ; j++ ){
    if(monthly_time_arr[i] == FRED_time_daily_arr[j]){      
      FRED_interest_monthly_arr.push(FRED_interest_daily_arr[j])
      FRED_time_monthly_arr.push(FRED_time_daily_arr[j])
    }
  }
}
FRED_interest_monthly_arr = Object.assign({}, FRED_interest_monthly_arr)
FRED_time_monthly_arr = Object.assign({}, FRED_time_monthly_arr)
FRED_interest_arr = return_1year_monthly_arr(FRED_interest_monthly_arr, FRED_time_monthly_arr)
FRED_interest_val_arr = FRED_interest_arr[1]

FRED_interest_val_arr.push(FRED_interest_daily_arr[(FRED_time_daily_arr.length)-1])

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title2'>"
    addon_html += "<div class='subRegion_name'>한국 기준금리</div>"    
    addon_html += "<div class = 'current_val3'>" + Number(KOR_interest[0]).toFixed(2) + "%</div>"    
    addon_html += "<div class='subRegion_name'>미국 기준금리</div>"    
    addon_html += "<div class = 'current_val3'>" + Number(US_interest[0]).toFixed(2) + "%</div>"
    addon_html += "<div class='subSelection2'>"      
      addon_html += "<div></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_US_Interest' autocomplete='off' id='redraw_1Y_KO_US_Interest' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_KO_US_Interest'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_US_Interest' autocomplete='off' id='redraw_3Y_KO_US_Interest' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_KO_US_Interest'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_US_Interest' autocomplete='off' id='redraw_5Y_KO_US_Interest' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_KO_US_Interest'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_US_Interest' autocomplete='off' id='redraw_10Y_KO_US_Interest' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KO_US_Interest'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='Interest_Chart'></canvas></div>"

addon_html += "</div>"
addon_html += "</div>"

//통화량/외환보유고
//addon_html += "<div class='graph_container'>"  

addon_html += "<div class='daily_header' id='External_Money'>"
addon_html += "<div class='daily_title'>통화량(M0) / 외환보유고</div>"
addon_html += "<div class='daily_sub'>한국: " + monthly_updated + " | 미국: " + daily_updated + "</div>"

//한국통화량
KO_total_asset_arr = return_1year_monthly_arr(monthly_market['BOK_Total_Asset'], monthly_market['TIME'])
KO_total_asset_time_arr = KO_total_asset_arr[0]
KO_total_asset_val_arr = KO_total_asset_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>한국 통화량</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + KO_total.toFixed(2) + "<span class='unit'> 조 원</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(KO_total_gap)[0] + "</span></div>"      
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_total_asset' autocomplete='off' id='redraw_1Y_KO_total_asset' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_KO_total_asset'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_total_asset' autocomplete='off' id='redraw_3Y_KO_total_asset' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_KO_total_asset'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_total_asset' autocomplete='off' id='redraw_5Y_KO_total_asset' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_KO_total_asset'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_total_asset' autocomplete='off' id='redraw_10Y_KO_total_asset' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KO_total_asset'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='KO_total_asset_Chart'></canvas></div>"

addon_html += "</div>"

//미국통화량
US_total_asset_arr = return_1year_weekly_arr(daily_market['FRED_Total_Asset'], daily_market['TIME'])
US_total_asset_time_arr = US_total_asset_arr[0]
US_total_asset_val_arr = US_total_asset_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>미국 통화량</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + US_total.toFixed(2) + "<span class='unit'> 조 달러</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(US_total_gap)[0] + "</span></div>"  
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"      
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='US_total_asset' autocomplete='off' id='redraw_1Y_US_total_asset' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_US_total_asset'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='US_total_asset' autocomplete='off' id='redraw_3Y_US_total_asset' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_US_total_asset'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='US_total_asset' autocomplete='off' id='redraw_5Y_US_total_asset' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_US_total_asset'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='US_total_asset' autocomplete='off' id='redraw_10Y_US_total_asset' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_US_total_asset'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='US_total_asset_Chart'></canvas></div>"

addon_html += "</div>"

//한국외환보유고
KO_external_money_arr = return_1year_monthly_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])
KO_external_money_time_arr = KO_external_money_arr[0]
KO_external_money_val_arr = KO_external_money_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>한국 외환 보유고</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + external_total.toFixed(2) + "<span class='unit'> 조 달러</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(external_total_gap)[0] + "</span></div>"      
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_external_money' autocomplete='off' id='redraw_1Y_KO_external_money' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_KO_external_money'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_external_money' autocomplete='off' id='redraw_3Y_KO_external_money' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_KO_external_money'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_external_money' autocomplete='off' id='redraw_5Y_KO_external_money' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_KO_external_money'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_external_money' autocomplete='off' id='redraw_10Y_KO_external_money' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KO_external_money'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='KO_external_money_Chart'></canvas></div>"

addon_html += "</div>"
addon_html += "</div>"


//채권
//addon_html += "<div class='graph_container'>"  

addon_html += "<div class='daily_header' id='Bond'>"
addon_html += "<div class='daily_title'>채권</div>"
addon_html += "<div class='daily_sub'>" + monthly_updated + "</div>"

//월별 채권 발행액
KO_bond_published_arr = return_1year_monthly_arr(monthly_market['BOK_Bond_Publish'], monthly_market['TIME'])
KO_bond_published_time_arr = KO_bond_published_arr[0]
KO_bond_published_val_arr = KO_bond_published_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>월별 채권 발행액</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + publishedbond_total + "<span class='unit'> 조 원</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(publishedbond_total_gap)[0] + "</span></div>"      
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_bond_published' autocomplete='off' id='redraw_1Y_KO_bond_published' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_KO_bond_published'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_bond_published' autocomplete='off' id='redraw_3Y_KO_bond_published' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_KO_bond_published'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_bond_published' autocomplete='off' id='redraw_5Y_KO_bond_published' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_KO_bond_published'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_bond_published' autocomplete='off' id='redraw_10Y_KO_bond_published' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KO_bond_published'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='KO_bond_published_Chart'></canvas></div>"

addon_html += "</div>"

//누적 채권 잔액
KO_bond_remain_arr = return_1year_monthly_arr(monthly_market['BOK_Bond_Remain'], monthly_market['TIME'])
KO_bond_remain_time_arr = KO_bond_remain_arr[0]
KO_bond_remain_val_arr = KO_bond_remain_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>누적 채권 잔액</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + remainbond_total.toFixed(2) + "<span class='unit'> 조 원</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(remainbond_total_gap)[0] + "</span></div>"      
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_bond_remain' autocomplete='off' id='redraw_1Y_KO_bond_remain' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_KO_bond_remain'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_bond_remain' autocomplete='off' id='redraw_3Y_KO_bond_remain' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_KO_bond_remain'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_bond_remain' autocomplete='off' id='redraw_5Y_KO_bond_remain' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_KO_bond_remain'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_bond_remain' autocomplete='off' id='redraw_10Y_KO_bond_remain' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KO_bond_remain'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='KO_bond_remain_Chart'></canvas></div>"

addon_html += "</div>"
addon_html += "</div>"


//무역
//addon_html += "<div class='graph_container'>"  

addon_html += "<div class='daily_header' id='Trade'>"
addon_html += "<div class='daily_title'>무역</div>"
addon_html += "<div class='daily_sub'>" + monthly_updated + "</div>"

//수출액
KO_trade_out_arr = return_1year_monthly_arr(monthly_market['BOK_Trade_Out'], monthly_market['TIME'])
KO_trade_out_time_arr = KO_trade_out_arr[0]
KO_trade_out_val_arr = KO_trade_out_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>수출액</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + KOR_tradeout_total.toFixed(2) + "<span class='unit'> 억 달러</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(KOR_tradeout_total_gap.toFixed(2))[0] + "</span></div>"      
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_trade_out' autocomplete='off' id='redraw_1Y_KO_trade_out' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_KO_trade_out'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_trade_out' autocomplete='off' id='redraw_3Y_KO_trade_out' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_KO_trade_out'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_trade_out' autocomplete='off' id='redraw_5Y_KO_trade_out' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_KO_trade_out'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_trade_out' autocomplete='off' id='redraw_10Y_KO_trade_out' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KO_trade_out'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='KO_trade_out_Chart'></canvas></div>"

addon_html += "</div>"

//수입액
KO_trade_in_arr = return_1year_monthly_arr(monthly_market['BOK_Trade_In'], monthly_market['TIME'])
KO_trade_in_time_arr = KO_trade_in_arr[0]
KO_trade_in_val_arr = KO_trade_in_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>수입액</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + KOR_tradein_total.toFixed(2) + "<span class='unit'> 억 달러</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(KOR_tradein_total_gap.toFixed(2))[0] + "</span></div>"     
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_trade_in' autocomplete='off' id='redraw_1Y_KO_trade_in' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_KO_trade_in'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_trade_in' autocomplete='off' id='redraw_3Y_KO_trade_in' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_KO_trade_in'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_trade_in' autocomplete='off' id='redraw_5Y_KO_trade_in' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_KO_trade_in'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_trade_in' autocomplete='off' id='redraw_10Y_KO_trade_in' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KO_trade_in'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='KO_trade_in_Chart'></canvas></div>"

addon_html += "</div>"

//경상수지
KO_trade_profit_arr = return_1year_monthly_arr(monthly_market['BOK_Trade_Profit'], monthly_market['TIME'])
KO_trade_profit_time_arr = KO_trade_profit_arr[0]
KO_trade_profit_val_arr = KO_trade_profit_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>경상수지</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + KOR_tradeprofit_total.toFixed(2) + "<span class='unit'> 억 달러</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(KOR_tradeprofit_gap.toFixed(2))[0] + "</span></div>"     
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_trade_profit' autocomplete='off' id='redraw_1Y_KO_trade_profit' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_KO_trade_profit'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_trade_profit' autocomplete='off' id='redraw_3Y_KO_trade_profit' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_KO_trade_profit'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_trade_profit' autocomplete='off' id='redraw_5Y_KO_trade_profit' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_KO_trade_profit'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_trade_profit' autocomplete='off' id='redraw_10Y_KO_trade_profit' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KO_trade_profit'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='KO_trade_profit_Chart'></canvas></div>"

addon_html += "</div>"
addon_html += "</div>"

//소득
//addon_html += "<div class='graph_container'>"  

addon_html += "<div class='daily_header' id='Income'>"
addon_html += "<div class='daily_title'>소득</div>"
addon_html += "<div class='daily_sub'>" + monthly_updated + "</div>"

//GDP
KO_GDP_arr = return_10year_yearly_arr(monthly_market['DATA_VALUE_GDP'], monthly_market['TIME'])
KO_GDP_time_arr = KO_GDP_arr[0]
KO_GDP_val_arr = KO_GDP_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>GDP(국내총생산)</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + Number(KOR_GDP_total.toFixed(1)).toLocaleString() + "<span class='unit'> 조 원</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(KOR_GDP_total_gap.toFixed(2))[0] + "</span></div>"     
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"    
      addon_html += "<div></div>"
      addon_html += "<div></div>"
      addon_html += "<div></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_GDP' autocomplete='off' id='redraw_10Y_KO_GDP' onClick='redraw_graph(this, \"10Y\")'' checked><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KO_GDP'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='KO_GDP_Chart'></canvas></div>"

addon_html += "</div>"

//GNI
KO_GNI_arr = return_10year_yearly_arr(monthly_market['DATA_VALUE_GNI'], monthly_market['TIME'])
KO_GNI_time_arr = KO_GNI_arr[0]
KO_GNI_val_arr = KO_GNI_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>1인당 GNI(소득)</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + Number(KOR_GNI_total.toFixed(1)).toLocaleString() + "<span class='unit'> 원</span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag3(KOR_GNI_gap.toFixed(0))[0] + "</span></div>"     
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div></div>"
      addon_html += "<div></div>"
      addon_html += "<div></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='KO_GNI' autocomplete='off' id='redraw_10Y_KO_GNI' onClick='redraw_graph(this, \"10Y\")' checked ><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_KO_GNI'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='KO_GNI_Chart'></canvas></div>"

addon_html += "</div>"
addon_html += "</div>"

//부동산
//addon_html += "<div class='graph_container'>"  

addon_html += "<div class='daily_header' id='Real_Estate'>"
addon_html += "<div class='daily_title'>부동산</div>"
addon_html += "<div class='daily_sub'>" + monthly_updated + "</div>"

//주택 매매가격지수
Housing_Trade_All_arr = return_1year_monthly_arr(monthly_market['BOK_Housing_Trade_All'], monthly_market['TIME'])
Housing_Trade_All_time_arr = Housing_Trade_All_arr[0]
Housing_Trade_All_val_arr = Housing_Trade_All_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>주택 매매가격지수</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + Number(KOR_housing_tradeall[0]).toFixed(1) + "<span class='unit'></span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(KOR_housing_tradeall[1].toFixed(2))[0] + "</span></div>"      
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Trade_All' autocomplete='off' id='redraw_1Y_Housing_Trade_All' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_Housing_Trade_All'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Trade_All' autocomplete='off' id='redraw_3Y_Housing_Trade_All' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_Housing_Trade_All'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Trade_All' autocomplete='off' id='redraw_5Y_Housing_Trade_All' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_Housing_Trade_All'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Trade_All' autocomplete='off' id='redraw_10Y_Housing_Trade_All' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_Housing_Trade_All'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='Housing_Trade_All_Chart'></canvas></div>"

addon_html += "</div>"

//아파트 매매가격지수
Housing_Trade_Apt_arr = return_1year_monthly_arr(monthly_market['BOK_Housing_Trade_Apt'], monthly_market['TIME'])
Housing_Trade_Apt_time_arr = Housing_Trade_Apt_arr[0]
Housing_Trade_Apt_val_arr = Housing_Trade_Apt_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>아파트 매매가격지수</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + Number(KOR_housing_tradeapt[0]).toFixed(1) + "<span class='unit'></span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(KOR_housing_tradeapt[1].toFixed(2))[0] + "</span></div>"      
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Trade_Apt' autocomplete='off' id='redraw_1Y_Housing_Trade_Apt' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_Housing_Trade_Apt'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Trade_Apt' autocomplete='off' id='redraw_3Y_Housing_Trade_Apt' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_Housing_Trade_Apt'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Trade_Apt' autocomplete='off' id='redraw_5Y_Housing_Trade_Apt' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_Housing_Trade_Apt'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Trade_Apt' autocomplete='off' id='redraw_10Y_Housing_Trade_Apt' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_Housing_Trade_Apt'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='Housing_Trade_Apt_Chart'></canvas></div>"

addon_html += "</div>"

//주택 전세가격지수
Housing_Rent_All_arr = return_1year_monthly_arr(monthly_market['BOK_Housing_Rent_All'], monthly_market['TIME'])
Housing_Rent_All_time_arr = Housing_Rent_All_arr[0]
Housing_Rent_All_val_arr = Housing_Rent_All_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>주택 전세가격지수</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + Number(KOR_housing_rentall[0]).toFixed(1) + "<span class='unit'></span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(KOR_housing_rentall[1].toFixed(2))[0] + "</span></div>"      
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Rent_All' autocomplete='off' id='redraw_1Y_Housing_Rent_All' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_Housing_Rent_All'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Rent_All' autocomplete='off' id='redraw_3Y_Housing_Rent_All' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_Housing_Rent_All'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Rent_All' autocomplete='off' id='redraw_5Y_Housing_Rent_All' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_Housing_Rent_All'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Rent_All' autocomplete='off' id='redraw_10Y_Housing_Rent_All' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_Housing_Rent_All'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='Housing_Rent_All_Chart'></canvas></div>"

addon_html += "</div>"

//아파트 전세가격지수
Housing_Rent_Apt_arr = return_1year_monthly_arr(monthly_market['BOK_Housing_Rent_Apt'], monthly_market['TIME'])
Housing_Rent_Apt_time_arr = Housing_Rent_Apt_arr[0]
Housing_Rent_Apt_val_arr = Housing_Rent_Apt_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>아파트 전세가격지수</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + Number(KOR_housing_rentapt[0]).toFixed(1) + "<span class='unit'></span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(KOR_housing_rentapt[1].toFixed(2))[0] + "</span></div>"      
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Rent_Apt' autocomplete='off' id='redraw_1Y_Housing_Rent_Apt' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_Housing_Rent_Apt'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Rent_Apt' autocomplete='off' id='redraw_3Y_Housing_Rent_Apt' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_Housing_Rent_Apt'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Rent_Apt' autocomplete='off' id='redraw_5Y_Housing_Rent_Apt' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_Housing_Rent_Apt'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Housing_Rent_Apt' autocomplete='off' id='redraw_10Y_Housing_Rent_Apt' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_Housing_Rent_Apt'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='Housing_Rent_Apt_Chart'></canvas></div>"

addon_html += "</div>"
addon_html += "</div>"

//심리지표
//addon_html += "<div class='graph_container'>"  

addon_html += "<div class='daily_header' id='Mind'>"
addon_html += "<div class='daily_title'>심리지표</div>"
addon_html += "<div class='daily_sub'>" + monthly_updated + "</div>"

//소비자심리지수
Mind_Consumer_arr = return_1year_monthly_arr(monthly_market['BOK_Mind_Consumer'], monthly_market['TIME'])
Mind_Consumer_time_arr = Mind_Consumer_arr[0]
Mind_Consumer_val_arr = Mind_Consumer_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>소비자심리지수</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + Number(KOR_consumermind[0]).toFixed(1) + "<span class='unit'></span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(KOR_consumermind[1].toFixed(2))[0] + "</span></div>"      
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='Mind_Consumer' autocomplete='off' id='redraw_1Y_Mind_Consumer' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_Mind_Consumer'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Mind_Consumer' autocomplete='off' id='redraw_3Y_Mind_Consumer' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_Mind_Consumer'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Mind_Consumer' autocomplete='off' id='redraw_5Y_Mind_Consumer' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_Mind_Consumer'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Mind_Consumer' autocomplete='off' id='redraw_10Y_Mind_Consumer' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_Mind_Consumer'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='Mind_Consumer_Chart'></canvas></div>"

addon_html += "</div>"

//경제심리지수
Mind_Economy_arr = return_1year_monthly_arr(monthly_market['BOK_Mind_Economy'], monthly_market['TIME'])
Mind_Economy_time_arr = Mind_Economy_arr[0]
Mind_Economy_val_arr = Mind_Economy_arr[1]

addon_html += "<div class='graph_item'>"
  addon_html += "<div class='subRegion_title3'>"
  addon_html += "<div class='subRegion_name'>경제심리지수</div>"  
    addon_html += "<div class='subValue2'>"
      addon_html += "<div class = 'current_val2'>" + Number(KOR_economymind[0]).toFixed(1) + "<span class='unit'></span></div>"
      addon_html += "<div class = 'gap_val2'>" + set_color_tag(KOR_economymind[1].toFixed(2))[0] + "</span></div>"      
    addon_html += "</div>"
    addon_html += "<div class='subSelection2'>"
      addon_html += "<div></div>"      
      addon_html += "<div><input type='radio' class='btnRadio' name='Mind_Economy' autocomplete='off' id='redraw_1Y_Mind_Economy' onClick='redraw_graph(this, \"1Y\")' checked><label class='btn btn-outline-danger' id='label_1Y' for='redraw_1Y_Mind_Economy'>1Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Mind_Economy' autocomplete='off' id='redraw_3Y_Mind_Economy' onClick='redraw_graph(this, \"3Y\")'><label class='btn btn-outline-danger' id='label_3Y' for='redraw_3Y_Mind_Economy'>3Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Mind_Economy' autocomplete='off' id='redraw_5Y_Mind_Economy' onClick='redraw_graph(this, \"5Y\")'><label class='btn btn-outline-danger' id='label_5Y' for='redraw_5Y_Mind_Economy'>5Y</label></div>"
      addon_html += "<div><input type='radio' class='btnRadio' name='Mind_Economy' autocomplete='off' id='redraw_10Y_Mind_Economy' onClick='redraw_graph(this, \"10Y\")'><label class='btn btn-outline-danger' id='label_10Y' for='redraw_10Y_Mind_Economy'>10Y</label></div>"
    addon_html += "</div>"
  addon_html += "</div>"

  addon_html += "<div class='graph'> <canvas id='Mind_Economy_Chart'></canvas></div>"

addon_html += "</div>"
addon_html += "</div>"

  $('#graph_area').append(addon_html);

  if (typeof initMoneyFlowUnified === 'function') {
    initMoneyFlowUnified(false);
  }

  drawKOSPIChart(KOR_KOSPI_time_arr, KOR_KOSPI_val_arr, "KOSPI_Chart")
  drawKOSDAQChart(KOR_KOSDAQ_time_arr, KOR_KOSDAQ_val_arr, "KOSDAQ_Chart")
  drawKOSPI200Chart(KOR_KOSPI200_time_arr, KOR_KOSPI200_val_arr, "KOSPI200_Chart")

  drawDOWChart(US_DOW_time_arr, US_DOW_val_arr, "DOW_Chart")
  drawNASDAQChart(US_NASDAQ_time_arr, US_NASDAQ_val_arr, "NASDAQ_Chart")
  drawSNPChart(US_SNP_time_arr, US_SNP_val_arr, "SNP_Chart")
  
  drawUSDKRWChart(USDKRW_time_arr, USDKRW_val_arr, "USDKRW_Chart")
  drawJPYKRWChart(JPYKRW_time_arr, JPYKRW_val_arr, "JPYKRW_Chart")
  drawEURKRWChart(EURKRW_time_arr, EURKRW_val_arr, "EURKRW_Chart")
  drawDollarIndexChart(Dollar_Index_time_arr, Dollar_Index_val_arr, "Dollar_Index_Chart")

  drawBTCUSDChart(BTCUSD_time_arr, BTCUSD_val_arr, "BTCUSD_Chart")
  drawETHUSDChart(ETHUSD_time_arr, ETHUSD_val_arr, "ETHUSD_Chart")

  drawGoldChart(Gold_time_arr, Gold_val_arr, "Gold_Chart")
  drawSilverChart(Silver_time_arr, Silver_val_arr, "Silver_Chart")  
  drawCopperChart(Copper_time_arr, Copper_val_arr, "Copper_Chart")

  drawWTIChart(WTI_time_arr, WTI_val_arr, "WTI_Chart")
  drawDubaiChart(Dubai_time_arr, Dubai_val_arr, "Dubai_Chart")  
  drawBrentChart(Brent_time_arr, Brent_val_arr, "Brent_Chart")

  drawUSBondRateChart(US_Bond_30y_time_arr, US_Bond_30y_val_arr, US_Bond_10y_val_arr, US_Bond_5y_val_arr, US_Bond_3y_val_arr, "US_Bond_Rate_Chart")
  drawKOBondRateChart(KO_Bond_30y_time_arr, KO_Bond_30y_val_arr, KO_Bond_10y_val_arr, KO_Bond_5y_val_arr, KO_Bond_3y_val_arr, "KO_Bond_Rate_Chart")

  drawInterestChart(BOK_interest_time_arr, BOK_interest_val_arr, FRED_interest_val_arr, "Interest_Chart")

  drawKOTotalAssetChart(KO_total_asset_time_arr, KO_total_asset_val_arr, "KO_total_asset_Chart")
  drawUSTotalAssetChart(US_total_asset_time_arr, US_total_asset_val_arr, "US_total_asset_Chart")
  drawKOExternalMoneyChart(KO_external_money_time_arr, KO_external_money_val_arr, "KO_external_money_Chart")

  drawKObondpublishedChart(KO_bond_published_time_arr, KO_bond_published_val_arr, "KO_bond_published_Chart")
  drawKObondremainChart(KO_bond_remain_time_arr, KO_bond_remain_val_arr, "KO_bond_remain_Chart")

  drawKOtradeoutChart(KO_trade_out_time_arr, KO_trade_out_val_arr, "KO_trade_out_Chart")
  drawKOtradeinChart(KO_trade_in_time_arr, KO_trade_in_val_arr, "KO_trade_in_Chart")
  drawKOtradeprofitChart(KO_trade_profit_time_arr, KO_trade_profit_val_arr, "KO_trade_profit_Chart")

  drawGDPChart(KO_GDP_time_arr, KO_GDP_val_arr, "KO_GDP_Chart")
  drawGNIChart(KO_GNI_time_arr, KO_GNI_val_arr, "KO_GNI_Chart")

  drawHousingTradeAllChart(Housing_Trade_All_time_arr, Housing_Trade_All_val_arr, "Housing_Trade_All_Chart")
  drawHousingTradeAptChart(Housing_Trade_Apt_time_arr, Housing_Trade_Apt_val_arr, "Housing_Trade_Apt_Chart")
  drawHousingRentAllChart(Housing_Rent_All_time_arr, Housing_Rent_All_val_arr, "Housing_Rent_All_Chart")
  drawHousingRentAptChart(Housing_Rent_Apt_time_arr, Housing_Rent_Apt_val_arr, "Housing_Rent_Apt_Chart")

  drawMindConsumerChart(Mind_Consumer_time_arr, Mind_Consumer_val_arr, "Mind_Consumer_Chart")
  drawMindEconomyChart(Mind_Economy_time_arr, Mind_Economy_val_arr, "Mind_Economy_Chart")

  for(var k = 0 ; k < menu_all.length ; k++){
    menu_position[k] = $('#' + menu_all[k]).offset().top
    //console.log(menu_position[k])
  }

  $('#graph_area').off('scroll.mfSpy').on('scroll.mfSpy', function() {
    // 2026-10-24: 퀵메뉴 클릭 이동 중에는 선택 상태 변경 생략 (멈칫거림 방지)
    if (mfSpyLock) return;
    var $ga = $(this);
    var gaScrollTop = $ga.scrollTop();
    var gaHeight = $ga.innerHeight();
    var gaScrollHeight = this.scrollHeight;

    // 맨 아래 도달 시 마지막 항목 활성화
    if (gaScrollTop + gaHeight >= gaScrollHeight - 30) {
      $("#shortcut_" + menu_all[menu_all.length - 1]).prop("checked", true);
      return;
    }

    var currentIdx = 0;
    var gaTop = this.getBoundingClientRect().top + this.clientTop;
    for (var k = 0; k < menu_all.length; k++) {
      var $el = $('#' + menu_all[k]);
      if ($el.length > 0) {
        var relTop = $el[0].getBoundingClientRect().top - gaTop;
        if (relTop <= 40) {
          currentIdx = k;
        } else {
          break;
        }
      }
    }
    $("#shortcut_" + menu_all[currentIdx]).prop("checked", true);
  });
}

function redraw_graph(obj, duration){
  duration_cheker = duration
  item_checker = obj.name

  if(item_checker == "KOR_KOSPI"){
    if(duration_cheker == "1M"){
      KOR_KOSPI_arr = return_1month_arr(daily_market['yf_KOSPI'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      KOR_KOSPI_arr = return_3month_arr(daily_market['yf_KOSPI'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      KOR_KOSPI_arr = return_6month_arr(daily_market['yf_KOSPI'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      KOR_KOSPI_arr = return_1year_arr(daily_market['yf_KOSPI'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      KOR_KOSPI_arr = return_3year_arr(daily_market['yf_KOSPI'], daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      KOR_KOSPI_arr = return_5year_arr(daily_market['yf_KOSPI'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      KOR_KOSPI_arr = return_10year_arr(daily_market['yf_KOSPI'], daily_market['TIME'])      
    }
    KOR_KOSPI_time_arr = KOR_KOSPI_arr[0]
    KOR_KOSPI_val_arr = KOR_KOSPI_arr[1]

    KOR_KOSPI_time_arr.push('현재')
    KOR_KOSPI_val_arr.push(hourly_market['KOSPI']['value'])

    myKOSPI_Chart.destroy()
    drawKOSPIChart(KOR_KOSPI_time_arr, KOR_KOSPI_val_arr, "KOSPI_Chart")
  }

  if(item_checker == "KOR_KOSDAQ"){
    if(duration_cheker == "1M"){
      KOR_KOSDAQ_arr = return_1month_arr(daily_market['yf_KOSDAQ'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      KOR_KOSDAQ_arr = return_3month_arr(daily_market['yf_KOSDAQ'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      KOR_KOSDAQ_arr = return_6month_arr(daily_market['yf_KOSDAQ'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      KOR_KOSDAQ_arr = return_1year_arr(daily_market['yf_KOSDAQ'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      KOR_KOSDAQ_arr = return_3year_arr(daily_market['yf_KOSDAQ'], daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      KOR_KOSDAQ_arr = return_5year_arr(daily_market['yf_KOSDAQ'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      KOR_KOSDAQ_arr = return_10year_arr(daily_market['yf_KOSDAQ'], daily_market['TIME'])      
    }
    KOR_KOSDAQ_time_arr = KOR_KOSDAQ_arr[0]
    KOR_KOSDAQ_val_arr = KOR_KOSDAQ_arr[1]

    KOR_KOSDAQ_time_arr.push('현재')
    KOR_KOSDAQ_val_arr.push(hourly_market['KOSDAQ']['value'])      

    myKOSDAQ_Chart.destroy()
    drawKOSDAQChart(KOR_KOSDAQ_time_arr, KOR_KOSDAQ_val_arr, "KOSDAQ_Chart")
  }
  
  if(item_checker == "KOR_KOSPI200"){
    if(duration_cheker == "1M"){
      KOR_KOSPI200_arr = return_1month_arr(daily_market['yf_KOSPI200'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      KOR_KOSPI200_arr = return_3month_arr(daily_market['yf_KOSPI200'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      KOR_KOSPI200_arr = return_6month_arr(daily_market['yf_KOSPI200'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      KOR_KOSPI200_arr = return_1year_arr(daily_market['yf_KOSPI200'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      KOR_KOSPI200_arr = return_3year_arr(daily_market['yf_KOSPI200'], daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      KOR_KOSPI200_arr = return_5year_arr(daily_market['yf_KOSPI200'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      KOR_KOSPI200_arr = return_10year_arr(daily_market['yf_KOSPI200'], daily_market['TIME'])      
    }
    KOR_KOSPI200_time_arr = KOR_KOSPI200_arr[0]
    KOR_KOSPI200_val_arr = KOR_KOSPI200_arr[1]

    KOR_KOSPI200_time_arr.push('현재')
    KOR_KOSPI200_val_arr.push(hourly_market['KOSPI200']['value'])      

    myKOSPI200_Chart.destroy()
    drawKOSPI200Chart(KOR_KOSPI200_time_arr, KOR_KOSPI200_val_arr, "KOSPI200_Chart")
  }

  if(item_checker == "US_DOW"){
    if(duration_cheker == "1M"){
      US_DOW_arr = return_1month_arr(daily_market['yf_DOW'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      US_DOW_arr = return_3month_arr(daily_market['yf_DOW'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      US_DOW_arr = return_6month_arr(daily_market['yf_DOW'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      US_DOW_arr = return_1year_arr(daily_market['yf_DOW'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      US_DOW_arr = return_3year_arr(daily_market['yf_DOW'], daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      US_DOW_arr = return_5year_arr(daily_market['yf_DOW'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      US_DOW_arr = return_10year_arr(daily_market['yf_DOW'], daily_market['TIME'])      
    }
    US_DOW_time_arr = US_DOW_arr[0]
    US_DOW_val_arr = US_DOW_arr[1]

    US_DOW_time_arr.push('현재')
    US_DOW_val_arr.push(hourly_market['DOW']['value'])      

    myDOW_Chart.destroy()
    drawDOWChart(US_DOW_time_arr, US_DOW_val_arr, "DOW_Chart")
  }

  if(item_checker == "US_NASDAQ"){
    if(duration_cheker == "1M"){
      US_NASDAQ_arr = return_1month_arr(daily_market['yf_NASDAQ'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      US_NASDAQ_arr = return_3month_arr(daily_market['yf_NASDAQ'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      US_NASDAQ_arr = return_6month_arr(daily_market['yf_NASDAQ'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      US_NASDAQ_arr = return_1year_arr(daily_market['yf_NASDAQ'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      US_NASDAQ_arr = return_3year_arr(daily_market['yf_NASDAQ'], daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      US_NASDAQ_arr = return_5year_arr(daily_market['yf_NASDAQ'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      US_NASDAQ_arr = return_10year_arr(daily_market['yf_NASDAQ'], daily_market['TIME'])      
    }
    US_NASDAQ_time_arr = US_NASDAQ_arr[0]
    US_NASDAQ_val_arr = US_NASDAQ_arr[1]

    US_NASDAQ_time_arr.push('현재')
    US_NASDAQ_val_arr.push(hourly_market['NAS']['value'])     

    myNASDAQ_Chart.destroy()
    drawNASDAQChart(US_NASDAQ_time_arr, US_NASDAQ_val_arr, "NASDAQ_Chart")
  }
  
  if(item_checker == "US_SNP"){
    if(duration_cheker == "1M"){
      US_SNP_arr = return_1month_arr(daily_market['yf_SNP'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      US_SNP_arr = return_3month_arr(daily_market['yf_SNP'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      US_SNP_arr = return_6month_arr(daily_market['yf_SNP'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      US_SNP_arr = return_1year_arr(daily_market['yf_SNP'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      US_SNP_arr = return_3year_arr(daily_market['yf_SNP'], daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      US_SNP_arr = return_5year_arr(daily_market['yf_SNP'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      US_SNP_arr = return_10year_arr(daily_market['yf_SNP'], daily_market['TIME'])      
    }
    US_SNP_time_arr = US_SNP_arr[0]
    US_SNP_val_arr = US_SNP_arr[1]

    US_SNP_time_arr.push('현재')
    US_SNP_val_arr.push(hourly_market['SNP']['value'])        

    mySNP_Chart.destroy()
    drawSNPChart(US_SNP_time_arr, US_SNP_val_arr, "SNP_Chart")
  }

  if(item_checker == "USDKRW"){
    var us_src = get_currency_source('US');
    if(duration_cheker == "1M"){
      USDKRW_arr = return_1month_arr(us_src, daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      USDKRW_arr = return_3month_arr(us_src, daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      USDKRW_arr = return_6month_arr(us_src, daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      USDKRW_arr = return_1year_arr(us_src, daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      USDKRW_arr = return_3year_arr(us_src, daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      USDKRW_arr = return_5year_arr(us_src, daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      USDKRW_arr = return_10year_arr(us_src, daily_market['TIME'])      
    }
    USDKRW_time_arr = USDKRW_arr[0]
    USDKRW_val_arr = USDKRW_arr[1]

    USDKRW_time_arr.push('현재')
    USDKRW_val_arr.push(hourly_market['USDKRW']['value'])    

    myUSDKRW_Chart.destroy()
    drawUSDKRWChart(USDKRW_time_arr, USDKRW_val_arr, "USDKRW_Chart")
  }

  if(item_checker == "JPYKRW"){
    var jp_src = get_currency_source('JP');
    if(duration_cheker == "1M"){
      JPYKRW_arr = return_1month_arr(jp_src, daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      JPYKRW_arr = return_3month_arr(jp_src, daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      JPYKRW_arr = return_6month_arr(jp_src, daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      JPYKRW_arr = return_1year_arr(jp_src, daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      JPYKRW_arr = return_3year_arr(jp_src, daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      JPYKRW_arr = return_5year_arr(jp_src, daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      JPYKRW_arr = return_10year_arr(jp_src, daily_market['TIME'])      
    }
    JPYKRW_time_arr = JPYKRW_arr[0]
    JPYKRW_val_arr = JPYKRW_arr[1]

    JPYKRW_time_arr.push('현재')
    JPYKRW_val_arr.push(hourly_market['JPYKRW']['value'])    

    myJPYKRW_Chart.destroy()
    drawJPYKRWChart(JPYKRW_time_arr, JPYKRW_val_arr, "JPYKRW_Chart")
  }

  if(item_checker == "EURKRW"){
    var eu_src = get_currency_source('EU');
    if(duration_cheker == "1M"){
      EURKRW_arr = return_1month_arr(eu_src, daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      EURKRW_arr = return_3month_arr(eu_src, daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      EURKRW_arr = return_6month_arr(eu_src, daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      EURKRW_arr = return_1year_arr(eu_src, daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      EURKRW_arr = return_3year_arr(eu_src, daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      EURKRW_arr = return_5year_arr(eu_src, daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      EURKRW_arr = return_10year_arr(eu_src, daily_market['TIME'])      
    }
    EURKRW_time_arr = EURKRW_arr[0]
    EURKRW_val_arr = EURKRW_arr[1]

    EURKRW_time_arr.push('현재')
    EURKRW_val_arr.push(hourly_market['EURKRW']['value'])    

    myEURKRW_Chart.destroy()
    drawEURKRWChart(EURKRW_time_arr, EURKRW_val_arr, "EURKRW_Chart")
  }

  if(item_checker == "Dollar_Index"){
    if(duration_cheker == "1M"){
      Dollar_Index_arr = return_1month_arr(daily_market['yf_Dollar_Index'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      Dollar_Index_arr = return_3month_arr(daily_market['yf_Dollar_Index'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      Dollar_Index_arr = return_6month_arr(daily_market['yf_Dollar_Index'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      Dollar_Index_arr = return_1year_arr(daily_market['yf_Dollar_Index'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      Dollar_Index_arr = return_3year_arr(daily_market['yf_Dollar_Index'], daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      Dollar_Index_arr = return_5year_arr(daily_market['yf_Dollar_Index'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      Dollar_Index_arr = return_10year_arr(daily_market['yf_Dollar_Index'], daily_market['TIME'])      
    }
    Dollar_Index_time_arr = Dollar_Index_arr[0]
    Dollar_Index_val_arr = Dollar_Index_arr[1]

    Dollar_Index_time_arr.push('현재')
    Dollar_Index_val_arr.push(hourly_market['Dollar_Index']['value'])    

    myDollarIndex_Chart.destroy()
    drawDollarIndexChart(Dollar_Index_time_arr, Dollar_Index_val_arr, "Dollar_Index_Chart")
  }  

  if(item_checker == "BTCUSD"){
    if(duration_cheker == "1M"){
      BTCUSD_arr = return_1month_arr(daily_market['yf_BTCUSD'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      BTCUSD_arr = return_3month_arr(daily_market['yf_BTCUSD'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      BTCUSD_arr = return_6month_arr(daily_market['yf_BTCUSD'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      BTCUSD_arr = return_1year_arr(daily_market['yf_BTCUSD'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      BTCUSD_arr = return_3year_arr(daily_market['yf_BTCUSD'], daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      BTCUSD_arr = return_5year_arr(daily_market['yf_BTCUSD'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      BTCUSD_arr = return_10year_arr(daily_market['yf_BTCUSD'], daily_market['TIME'])      
    }
    BTCUSD_time_arr = BTCUSD_arr[0]
    BTCUSD_val_arr = BTCUSD_arr[1]

    BTCUSD_time_arr.push('현재')
    BTCUSD_val_arr.push(hourly_market['USDT-BTC']['value'])    

    myBTCUSD_Chart.destroy()
    drawBTCUSDChart(BTCUSD_time_arr, BTCUSD_val_arr, "BTCUSD_Chart")
  }
  
  if(item_checker == "ETHUSD"){
    if(duration_cheker == "1M"){
      ETHUSD_arr = return_1month_arr(daily_market['yf_ETHUSD'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      ETHUSD_arr = return_3month_arr(daily_market['yf_ETHUSD'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      ETHUSD_arr = return_6month_arr(daily_market['yf_ETHUSD'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      ETHUSD_arr = return_1year_arr(daily_market['yf_ETHUSD'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      ETHUSD_arr = return_3year_arr(daily_market['yf_ETHUSD'], daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      ETHUSD_arr = return_5year_arr(daily_market['yf_ETHUSD'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      ETHUSD_arr = return_10year_arr(daily_market['yf_ETHUSD'], daily_market['TIME'])      
    }
    ETHUSD_time_arr = ETHUSD_arr[0]
    ETHUSD_val_arr = ETHUSD_arr[1]

    ETHUSD_time_arr.push('현재')
    ETHUSD_val_arr.push(hourly_market['USDT-ETH']['value'])    

    myETHUSD_Chart.destroy()
    drawETHUSDChart(ETHUSD_time_arr, ETHUSD_val_arr, "ETHUSD_Chart")
  }

  if(item_checker == "Gold"){
    if(duration_cheker == "1M"){
      Gold_arr = return_1month_arr(daily_market['yf_Gold'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      Gold_arr = return_3month_arr(daily_market['yf_Gold'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      Gold_arr = return_6month_arr(daily_market['yf_Gold'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      Gold_arr = return_1year_arr(daily_market['yf_Gold'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      Gold_arr = return_3year_arr(daily_market['yf_Gold'], daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      Gold_arr = return_5year_arr(daily_market['yf_Gold'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      Gold_arr = return_10year_arr(daily_market['yf_Gold'], daily_market['TIME'])      
    }
    Gold_time_arr = Gold_arr[0]
    Gold_val_arr = Gold_arr[1]

    Gold_time_arr.push('현재')
    Gold_hourly_val = String(hourly_market['YF_Gold']['value']).replaceAll(",", "")
    Gold_val_arr.push(Number(Gold_hourly_val))    

    myGold_Chart.destroy()
    drawGoldChart(Gold_time_arr, Gold_val_arr, "Gold_Chart")
  }

  if(item_checker == "Silver"){
    if(duration_cheker == "1M"){
      Silver_arr = return_1month_arr(daily_market['yf_Silver'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      Silver_arr = return_3month_arr(daily_market['yf_Silver'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      Silver_arr = return_6month_arr(daily_market['yf_Silver'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      Silver_arr = return_1year_arr(daily_market['yf_Silver'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      Silver_arr = return_3year_arr(daily_market['yf_Silver'], daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      Silver_arr = return_5year_arr(daily_market['yf_Silver'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      Silver_arr = return_10year_arr(daily_market['yf_Silver'], daily_market['TIME'])      
    }
    Silver_time_arr = Silver_arr[0]
    Silver_val_arr = Silver_arr[1]

    Silver_time_arr.push('현재')
    Silver_val_arr.push(hourly_market['YF_Silver']['value'])    

    mySilver_Chart.destroy()
    drawSilverChart(Silver_time_arr, Silver_val_arr, "Silver_Chart")
  }

  if(item_checker == "Copper"){
    if(duration_cheker == "1M"){
      Copper_arr = return_1month_arr(daily_market['yf_Copper'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      Copper_arr = return_3month_arr(daily_market['yf_Copper'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      Copper_arr = return_6month_arr(daily_market['yf_Copper'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      Copper_arr = return_1year_arr(daily_market['yf_Copper'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      Copper_arr = return_3year_arr(daily_market['yf_Copper'], daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      Copper_arr = return_5year_arr(daily_market['yf_Copper'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      Copper_arr = return_10year_arr(daily_market['yf_Copper'], daily_market['TIME'])      
    }
    Copper_time_arr = Copper_arr[0]
    Copper_val_arr = Copper_arr[1]

    Copper_time_arr.push('현재')
    Copper_val_arr.push(hourly_market['YF_Copper']['value'])    

    myCopper_Chart.destroy()
    drawCopperChart(Copper_time_arr, Copper_val_arr, "Copper_Chart")
  }

  if(item_checker == "WTI"){
    if(duration_cheker == "1M"){
      WTI_arr = return_1month_arr(daily_market['yf_WTI'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      WTI_arr = return_3month_arr(daily_market['yf_WTI'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      WTI_arr = return_6month_arr(daily_market['yf_WTI'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      WTI_arr = return_1year_arr(daily_market['yf_WTI'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      WTI_arr = return_3year_arr(daily_market['yf_WTI'], daily_market['TIME'])      
    }

    if(duration_cheker == "5Y"){
      WTI_arr = return_5year_arr(daily_market['yf_WTI'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      WTI_arr = return_10year_arr(daily_market['yf_WTI'], daily_market['TIME'])      
    }
    WTI_time_arr = WTI_arr[0]
    WTI_val_arr = WTI_arr[1]

    WTI_time_arr.push('현재')
    WTI_val_arr.push(hourly_market['YF_WTI']['value'])    

    myWTI_Chart.destroy()
    drawWTIChart(WTI_time_arr, WTI_val_arr, "WTI_Chart")
  }

  if(item_checker == "Dubai"){
    /*
    if(duration_cheker == "1M"){
      Dubai_arr = return_1month_arr(monthly_market['BOK_Oil_Dubai'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      Dubai_arr = return_3month_arr(monthly_market['BOK_Oil_Dubai'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      Dubai_arr = return_6month_arr(monthly_market['BOK_Oil_Dubai'], daily_market['TIME'])     
    }
    */
    if(duration_cheker == "1Y"){
      Dubai_arr = return_1year_monthly_arr(monthly_market['BOK_Oil_Dubai'], monthly_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      Dubai_arr = return_3year_monthly_arr(monthly_market['BOK_Oil_Dubai'], monthly_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      Dubai_arr = return_5year_monthly_arr(monthly_market['BOK_Oil_Dubai'], monthly_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      Dubai_arr = return_10year_monthly_arr(monthly_market['BOK_Oil_Dubai'], monthly_market['TIME'])      
    }
    Dubai_time_arr = Dubai_arr[0]
    Dubai_val_arr = Dubai_arr[1]

    Dubai_time_arr.push('현재')
    Dubai_val_arr.push(hourly_market['Dubai']['value'])    

    myDubai_Chart.destroy()
    drawDubaiChart(Dubai_time_arr, Dubai_val_arr, "Dubai_Chart")
  }
  
  if(item_checker == "Brent"){
    if(duration_cheker == "1M"){
      Brent_arr = return_1month_arr(daily_market['yf_Brent'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      Brent_arr = return_3month_arr(daily_market['yf_Brent'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      Brent_arr = return_6month_arr(daily_market['yf_Brent'], daily_market['TIME'])     
    }
    if(duration_cheker == "1Y"){
      Brent_arr = return_1year_arr(daily_market['yf_Brent'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      Brent_arr = return_3year_arr(daily_market['yf_Brent'], daily_market['TIME'])      
    }
    if(duration_cheker == "5Y"){
      Brent_arr = return_5year_arr(daily_market['yf_Brent'], daily_market['TIME'])      
    }
    if(duration_cheker == "10Y"){
      Brent_arr = return_10year_arr(daily_market['yf_Brent'], daily_market['TIME'])      
    }
    Brent_time_arr = Brent_arr[0]
    Brent_val_arr = Brent_arr[1]

    Brent_time_arr.push('현재')
    Brent_val_arr.push(hourly_market['YF_Brent']['value'])    

    myBrent_Chart.destroy()
    drawBrentChart(Brent_time_arr, Brent_val_arr, "Brent_Chart")
  }

  if(item_checker == "US_Bond_Rate"){
    if(duration_cheker == "1M"){
      US_Bond_30y_arr = return_1month_arr(daily_market['FRED_BondYield30'], daily_market['TIME'])
      US_Bond_10y_arr = return_1month_arr(daily_market['FRED_BondYield10'], daily_market['TIME'])
      US_Bond_5y_arr = return_1month_arr(daily_market['FRED_BondYield05'], daily_market['TIME'])
      US_Bond_3y_arr = return_1month_arr(daily_market['FRED_BondYield03'], daily_market['TIME'])
    }
    if(duration_cheker == "3M"){
      US_Bond_30y_arr = return_3month_arr(daily_market['FRED_BondYield30'], daily_market['TIME'])
      US_Bond_10y_arr = return_3month_arr(daily_market['FRED_BondYield10'], daily_market['TIME'])
      US_Bond_5y_arr = return_3month_arr(daily_market['FRED_BondYield05'], daily_market['TIME'])
      US_Bond_3y_arr = return_3month_arr(daily_market['FRED_BondYield03'], daily_market['TIME'])     
    }
    if(duration_cheker == "6M"){
      US_Bond_30y_arr = return_6month_arr(daily_market['FRED_BondYield30'], daily_market['TIME'])
      US_Bond_10y_arr = return_6month_arr(daily_market['FRED_BondYield10'], daily_market['TIME'])
      US_Bond_5y_arr = return_6month_arr(daily_market['FRED_BondYield05'], daily_market['TIME'])
      US_Bond_3y_arr = return_6month_arr(daily_market['FRED_BondYield03'], daily_market['TIME'])
    }
    if(duration_cheker == "1Y"){
      US_Bond_30y_arr = return_1year_arr(daily_market['FRED_BondYield30'], daily_market['TIME'])
      US_Bond_10y_arr = return_1year_arr(daily_market['FRED_BondYield10'], daily_market['TIME'])
      US_Bond_5y_arr = return_1year_arr(daily_market['FRED_BondYield05'], daily_market['TIME'])
      US_Bond_3y_arr = return_1year_arr(daily_market['FRED_BondYield03'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      US_Bond_30y_arr = return_3year_arr(daily_market['FRED_BondYield30'], daily_market['TIME'])
      US_Bond_10y_arr = return_3year_arr(daily_market['FRED_BondYield10'], daily_market['TIME'])
      US_Bond_5y_arr = return_3year_arr(daily_market['FRED_BondYield05'], daily_market['TIME'])
      US_Bond_3y_arr = return_3year_arr(daily_market['FRED_BondYield03'], daily_market['TIME'])
    }
    if(duration_cheker == "5Y"){
      US_Bond_30y_arr = return_5year_arr(daily_market['FRED_BondYield30'], daily_market['TIME'])
      US_Bond_10y_arr = return_5year_arr(daily_market['FRED_BondYield10'], daily_market['TIME'])
      US_Bond_5y_arr = return_5year_arr(daily_market['FRED_BondYield05'], daily_market['TIME'])
      US_Bond_3y_arr = return_5year_arr(daily_market['FRED_BondYield03'], daily_market['TIME'])
    }
    if(duration_cheker == "10Y"){
      US_Bond_30y_arr = return_10year_arr(daily_market['FRED_BondYield30'], daily_market['TIME'])
      US_Bond_10y_arr = return_10year_arr(daily_market['FRED_BondYield10'], daily_market['TIME'])
      US_Bond_5y_arr = return_10year_arr(daily_market['FRED_BondYield05'], daily_market['TIME'])
      US_Bond_3y_arr = return_10year_arr(daily_market['FRED_BondYield03'], daily_market['TIME'])
    }
    US_Bond_30y_time_arr = US_Bond_30y_arr[0]
    US_Bond_30y_val_arr = US_Bond_30y_arr[1]
    US_Bond_10y_val_arr = US_Bond_10y_arr[1]
    US_Bond_5y_val_arr = US_Bond_5y_arr[1]
    US_Bond_3y_val_arr = US_Bond_3y_arr[1]

    US_Bond_30y_time_arr.push('현재')
    US_Bond_30y_val_arr.push(hourly_market['US30YT_Bond']['value'])    
    US_Bond_10y_val_arr.push(hourly_market['US10YT_Bond']['value'])    
    US_Bond_5y_val_arr.push(hourly_market['US5YT_Bond']['value'])    
    US_Bond_3y_val_arr.push(hourly_market['US3YT_Bond']['value'])    

    myUSBondRate_Chart.destroy()
    drawUSBondRateChart(US_Bond_30y_time_arr, US_Bond_30y_val_arr, US_Bond_10y_val_arr, US_Bond_5y_val_arr, US_Bond_3y_val_arr, "US_Bond_Rate_Chart")
  }

  if(item_checker == "KO_Bond_Rate"){
    if(duration_cheker == "1M"){
      KO_Bond_30y_arr = return_1month_arr(daily_market['BOK_BondYield30'], daily_market['TIME'])
      KO_Bond_10y_arr = return_1month_arr(daily_market['BOK_BondYield10'], daily_market['TIME'])
      KO_Bond_5y_arr = return_1month_arr(daily_market['BOK_BondYield05'], daily_market['TIME'])
      KO_Bond_3y_arr = return_1month_arr(daily_market['BOK_BondYield03'], daily_market['TIME'])
    }
    if(duration_cheker == "3M"){
      KO_Bond_30y_arr = return_3month_arr(daily_market['BOK_BondYield30'], daily_market['TIME'])
      KO_Bond_10y_arr = return_3month_arr(daily_market['BOK_BondYield10'], daily_market['TIME'])
      KO_Bond_5y_arr = return_3month_arr(daily_market['BOK_BondYield05'], daily_market['TIME'])
      KO_Bond_3y_arr = return_3month_arr(daily_market['BOK_BondYield03'], daily_market['TIME'])     
    }
    if(duration_cheker == "6M"){
      KO_Bond_30y_arr = return_6month_arr(daily_market['BOK_BondYield30'], daily_market['TIME'])
      KO_Bond_10y_arr = return_6month_arr(daily_market['BOK_BondYield10'], daily_market['TIME'])
      KO_Bond_5y_arr = return_6month_arr(daily_market['BOK_BondYield05'], daily_market['TIME'])
      KO_Bond_3y_arr = return_6month_arr(daily_market['BOK_BondYield03'], daily_market['TIME'])
    }
    if(duration_cheker == "1Y"){
      KO_Bond_30y_arr = return_1year_arr(daily_market['BOK_BondYield30'], daily_market['TIME'])
      KO_Bond_10y_arr = return_1year_arr(daily_market['BOK_BondYield10'], daily_market['TIME'])
      KO_Bond_5y_arr = return_1year_arr(daily_market['BOK_BondYield05'], daily_market['TIME'])
      KO_Bond_3y_arr = return_1year_arr(daily_market['BOK_BondYield03'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      KO_Bond_30y_arr = return_3year_arr(daily_market['BOK_BondYield30'], daily_market['TIME'])
      KO_Bond_10y_arr = return_3year_arr(daily_market['BOK_BondYield10'], daily_market['TIME'])
      KO_Bond_5y_arr = return_3year_arr(daily_market['BOK_BondYield05'], daily_market['TIME'])
      KO_Bond_3y_arr = return_3year_arr(daily_market['BOK_BondYield03'], daily_market['TIME'])
    }
    if(duration_cheker == "5Y"){
      KO_Bond_30y_arr = return_5year_arr(daily_market['BOK_BondYield30'], daily_market['TIME'])
      KO_Bond_10y_arr = return_5year_arr(daily_market['BOK_BondYield10'], daily_market['TIME'])
      KO_Bond_5y_arr = return_5year_arr(daily_market['BOK_BondYield05'], daily_market['TIME'])
      KO_Bond_3y_arr = return_5year_arr(daily_market['BOK_BondYield03'], daily_market['TIME'])
    }
    if(duration_cheker == "10Y"){
      KO_Bond_30y_arr = return_10year_arr(daily_market['BOK_BondYield30'], daily_market['TIME'])
      KO_Bond_10y_arr = return_10year_arr(daily_market['BOK_BondYield10'], daily_market['TIME'])
      KO_Bond_5y_arr = return_10year_arr(daily_market['BOK_BondYield05'], daily_market['TIME'])
      KO_Bond_3y_arr = return_10year_arr(daily_market['BOK_BondYield03'], daily_market['TIME'])
    }
    KO_Bond_30y_time_arr = KO_Bond_30y_arr[0]
    KO_Bond_30y_val_arr = KO_Bond_30y_arr[1]
    KO_Bond_10y_val_arr = KO_Bond_10y_arr[1]
    KO_Bond_5y_val_arr = KO_Bond_5y_arr[1]
    KO_Bond_3y_val_arr = KO_Bond_3y_arr[1]

    KO_Bond_30y_time_arr.push('현재')
    KO_Bond_30y_val_arr.push(hourly_market['KR30YT_Bond']['value'])    
    KO_Bond_10y_val_arr.push(hourly_market['KR10YT_Bond']['value'])    
    KO_Bond_5y_val_arr.push(hourly_market['KR5YT_Bond']['value'])    
    KO_Bond_3y_val_arr.push(hourly_market['KR3YT_Bond']['value'])    

    myKOBondRate_Chart.destroy()
    drawKOBondRateChart(KO_Bond_30y_time_arr, KO_Bond_30y_val_arr, KO_Bond_10y_val_arr, KO_Bond_5y_val_arr, KO_Bond_3y_val_arr, "KO_Bond_Rate_Chart")
  }   

  if(item_checker == "KO_US_Interest"){
    /*
    if(duration_cheker == "1M"){
      Brent_arr = return_1month_arr(daily_market['yf_Brent'], daily_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      Brent_arr = return_3month_arr(daily_market['yf_Brent'], daily_market['TIME'])      
    }
    if(duration_cheker == "6M"){
      Brent_arr = return_6month_arr(daily_market['yf_Brent'], daily_market['TIME'])     
    }
    */
    if(duration_cheker == "1Y"){      
      BOK_interest_arr = return_1year_monthly_arr(monthly_market['BOK_Standard_Interest'], monthly_market['TIME'])
      FRED_interest_arr = return_1year_monthly_arr(FRED_interest_monthly_arr, FRED_time_monthly_arr)
    }
    if(duration_cheker == "3Y"){
      BOK_interest_arr = return_3year_monthly_arr(monthly_market['BOK_Standard_Interest'], monthly_market['TIME'])
      FRED_interest_arr = return_3year_monthly_arr(FRED_interest_monthly_arr, FRED_time_monthly_arr)
    }
    if(duration_cheker == "5Y"){
      BOK_interest_arr = return_5year_monthly_arr(monthly_market['BOK_Standard_Interest'], monthly_market['TIME'])
      FRED_interest_arr = return_5year_monthly_arr(FRED_interest_monthly_arr, FRED_time_monthly_arr)
    }
    if(duration_cheker == "10Y"){
      BOK_interest_arr = return_10year_monthly_arr(monthly_market['BOK_Standard_Interest'], monthly_market['TIME'])
      FRED_interest_arr = return_10year_monthly_arr(FRED_interest_monthly_arr, FRED_time_monthly_arr)
    }
    BOK_interest_time_arr = BOK_interest_arr[0]
    BOK_interest_val_arr = BOK_interest_arr[1]
    FRED_interest_val_arr = FRED_interest_arr[1]

    myInterest_Chart.destroy()
    drawInterestChart(BOK_interest_time_arr, BOK_interest_val_arr, FRED_interest_val_arr, "Interest_Chart")
  }

  if(item_checker == "KO_total_asset"){
    /*
    if(duration_cheker == "1M"){
      KO_total_asset_arr = return_1month_arr(monthly_market['BOK_Total_Asset'], monthly_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      KO_total_asset_arr = return_3month_arr(monthly_market['BOK_Total_Asset'], monthly_market['TIME'])  
    }
    if(duration_cheker == "6M"){
      KO_total_asset_arr = return_6month_arr(monthly_market['BOK_Total_Asset'], monthly_market['TIME'])  
    }
    */
    if(duration_cheker == "1Y"){
      KO_total_asset_arr = return_1year_monthly_arr(monthly_market['BOK_Total_Asset'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      KO_total_asset_arr = return_3year_monthly_arr(monthly_market['BOK_Total_Asset'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      KO_total_asset_arr = return_5year_monthly_arr(monthly_market['BOK_Total_Asset'], monthly_market['TIME'])  
    }
    if(duration_cheker == "10Y"){
      KO_total_asset_arr = return_10year_monthly_arr(monthly_market['BOK_Total_Asset'], monthly_market['TIME'])  
    }
    KO_total_asset_time_arr = KO_total_asset_arr[0]
    KO_total_asset_val_arr = KO_total_asset_arr[1]

    myKO_TotalAsset_Chart.destroy()
    drawKOTotalAssetChart(KO_total_asset_time_arr, KO_total_asset_val_arr, "KO_total_asset_Chart")
  }

  if(item_checker == "US_total_asset"){
    /*
    if(duration_cheker == "1M"){
      US_total_asset_arr = return_1month_arr(monthly_market['BOK_Total_Asset'], monthly_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      US_total_asset_arr = return_3month_arr(monthly_market['BOK_Total_Asset'], monthly_market['TIME'])  
    }
    if(duration_cheker == "6M"){
      US_total_asset_arr = return_6month_arr(monthly_market['BOK_Total_Asset'], monthly_market['TIME'])  
    }
    */
    if(duration_cheker == "1Y"){
      US_total_asset_arr = return_1year_weekly_arr(daily_market['FRED_Total_Asset'], daily_market['TIME'])
    }
    if(duration_cheker == "3Y"){
      US_total_asset_arr = return_3year_weekly_arr(daily_market['FRED_Total_Asset'], daily_market['TIME'])
    }
    if(duration_cheker == "5Y"){
      US_total_asset_arr = return_5year_weekly_arr(daily_market['FRED_Total_Asset'], daily_market['TIME'])
    }
    if(duration_cheker == "10Y"){
      US_total_asset_arr = return_10year_weekly_arr(daily_market['FRED_Total_Asset'], daily_market['TIME'])
    }
    US_total_asset_time_arr = US_total_asset_arr[0]
    US_total_asset_val_arr = US_total_asset_arr[1]

    myUS_TotalAsset_Chart.destroy()
    drawUSTotalAssetChart(US_total_asset_time_arr, US_total_asset_val_arr, "US_total_asset_Chart")
  }

  if(item_checker == "KO_external_money"){
    /*
    if(duration_cheker == "1M"){
      KO_external_money_arr = return_1month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      KO_external_money_arr = return_3month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    if(duration_cheker == "6M"){
      KO_external_money_arr = return_6month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    */
    if(duration_cheker == "1Y"){
      KO_external_money_arr = return_1year_monthly_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      KO_external_money_arr = return_3year_monthly_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      KO_external_money_arr = return_5year_monthly_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    if(duration_cheker == "10Y"){
      KO_external_money_arr = return_10year_monthly_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    KO_external_money_time_arr = KO_external_money_arr[0]
    KO_external_money_val_arr = KO_external_money_arr[1]

    myKO_ExternalMoney_Chart.destroy()
    drawKOExternalMoneyChart(KO_external_money_time_arr, KO_external_money_val_arr, "KO_external_money_Chart")
  }

  if(item_checker == "KO_bond_published"){
    /*
    if(duration_cheker == "1M"){
      KO_external_money_arr = return_1month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      KO_external_money_arr = return_3month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    if(duration_cheker == "6M"){
      KO_external_money_arr = return_6month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    */
    if(duration_cheker == "1Y"){
      KO_bond_published_arr = return_1year_monthly_arr(monthly_market['BOK_Bond_Publish'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      KO_bond_published_arr = return_3year_monthly_arr(monthly_market['BOK_Bond_Publish'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      KO_bond_published_arr = return_5year_monthly_arr(monthly_market['BOK_Bond_Publish'], monthly_market['TIME'])  
    }
    if(duration_cheker == "10Y"){
      KO_bond_published_arr = return_10year_monthly_arr(monthly_market['BOK_Bond_Publish'], monthly_market['TIME'])  
    }
    KO_bond_published_time_arr = KO_bond_published_arr[0]
    KO_bond_published_val_arr = KO_bond_published_arr[1]

    myKO_BondPublished_Chart.destroy()
    drawKObondpublishedChart(KO_bond_published_time_arr, KO_bond_published_val_arr, "KO_bond_published_Chart")
  }

  if(item_checker == "KO_bond_remain"){
    /*
    if(duration_cheker == "1M"){
      KO_external_money_arr = return_1month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      KO_external_money_arr = return_3month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    if(duration_cheker == "6M"){
      KO_external_money_arr = return_6month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    */
    if(duration_cheker == "1Y"){
      KO_bond_remain_arr = return_1year_monthly_arr(monthly_market['BOK_Bond_Remain'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      KO_bond_remain_arr = return_3year_monthly_arr(monthly_market['BOK_Bond_Remain'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      KO_bond_remain_arr = return_5year_monthly_arr(monthly_market['BOK_Bond_Remain'], monthly_market['TIME'])  
    }
    if(duration_cheker == "10Y"){
      KO_bond_remain_arr = return_10year_monthly_arr(monthly_market['BOK_Bond_Remain'], monthly_market['TIME'])  
    }
    KO_bond_remain_time_arr = KO_bond_remain_arr[0]
    KO_bond_remain_val_arr = KO_bond_remain_arr[1]

    myKO_Bondremain_Chart.destroy()
    drawKObondremainChart(KO_bond_remain_time_arr, KO_bond_remain_val_arr, "KO_bond_remain_Chart")
  }

  if(item_checker == "KO_trade_out"){
    /*
    if(duration_cheker == "1M"){
      KO_external_money_arr = return_1month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      KO_external_money_arr = return_3month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    if(duration_cheker == "6M"){
      KO_external_money_arr = return_6month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    */
    if(duration_cheker == "1Y"){
      KO_trade_out_arr = return_1year_monthly_arr(monthly_market['BOK_Trade_Out'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      KO_trade_out_arr = return_3year_monthly_arr(monthly_market['BOK_Trade_Out'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      KO_trade_out_arr = return_5year_monthly_arr(monthly_market['BOK_Trade_Out'], monthly_market['TIME'])  
    }
    if(duration_cheker == "10Y"){
      KO_trade_out_arr = return_10year_monthly_arr(monthly_market['BOK_Trade_Out'], monthly_market['TIME'])  
    }
    KO_trade_out_time_arr = KO_trade_out_arr[0]
    KO_trade_out_val_arr = KO_trade_out_arr[1]

    myKO_TradeOut_Chart.destroy()
    drawKOtradeoutChart(KO_trade_out_time_arr, KO_trade_out_val_arr, "KO_trade_out_Chart")
  }

  if(item_checker == "KO_trade_in"){
    /*
    if(duration_cheker == "1M"){
      KO_external_money_arr = return_1month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      KO_external_money_arr = return_3month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    if(duration_cheker == "6M"){
      KO_external_money_arr = return_6month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    */
    if(duration_cheker == "1Y"){
      KO_trade_in_arr = return_1year_monthly_arr(monthly_market['BOK_Trade_In'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      KO_trade_in_arr = return_3year_monthly_arr(monthly_market['BOK_Trade_In'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      KO_trade_in_arr = return_5year_monthly_arr(monthly_market['BOK_Trade_In'], monthly_market['TIME'])  
    }
    if(duration_cheker == "10Y"){
      KO_trade_in_arr = return_10year_monthly_arr(monthly_market['BOK_Trade_In'], monthly_market['TIME'])  
    }
    KO_trade_in_time_arr = KO_trade_in_arr[0]
    KO_trade_in_val_arr = KO_trade_in_arr[1]

    myKO_TradeIn_Chart.destroy()
    drawKOtradeinChart(KO_trade_in_time_arr, KO_trade_in_val_arr, "KO_trade_in_Chart")
  }

  if(item_checker == "KO_trade_profit"){
    /*
    if(duration_cheker == "1M"){
      KO_external_money_arr = return_1month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      KO_external_money_arr = return_3month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    if(duration_cheker == "6M"){
      KO_external_money_arr = return_6month_arr(monthly_market['BOK_External_Money'], monthly_market['TIME'])  
    }
    */
    if(duration_cheker == "1Y"){
      KO_trade_profit_arr = return_1year_monthly_arr(monthly_market['BOK_Trade_Profit'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      KO_trade_profit_arr = return_3year_monthly_arr(monthly_market['BOK_Trade_Profit'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      KO_trade_profit_arr = return_5year_monthly_arr(monthly_market['BOK_Trade_Profit'], monthly_market['TIME'])  
    }
    if(duration_cheker == "10Y"){
      KO_trade_profit_arr = return_10year_monthly_arr(monthly_market['BOK_Trade_Profit'], monthly_market['TIME'])  
    }
    KO_trade_profit_time_arr = KO_trade_profit_arr[0]
    KO_trade_profit_val_arr = KO_trade_profit_arr[1]

    myKO_TradeProfit_Chart.destroy()
    drawKOtradeprofitChart(KO_trade_profit_time_arr, KO_trade_profit_val_arr, "KO_trade_profit_Chart")
  }

  if(item_checker == "KO_GDP"){
    /*
    if(duration_cheker == "1M"){
      KO_external_money_arr = return_1month_arr(monthly_market['DATA_VALUE_GDP'], monthly_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      KO_external_money_arr = return_3month_arr(monthly_market['DATA_VALUE_GDP'], monthly_market['TIME'])  
    }
    if(duration_cheker == "6M"){
      KO_external_money_arr = return_6month_arr(monthly_market['DATA_VALUE_GDP'], monthly_market['TIME'])  
    }    
    if(duration_cheker == "1Y"){
      KO_GDP_arr = return_1year_monthly_arr(monthly_market['DATA_VALUE_GDP'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      KO_GDP_arr = return_3year_monthly_arr(monthly_market['DATA_VALUE_GDP'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      KO_GDP_arr = return_5year_monthly_arr(monthly_market['DATA_VALUE_GDP'], monthly_market['TIME'])  
    }
    */
    if(duration_cheker == "10Y"){
      KO_GDP_arr = return_10year_yearly_arr(monthly_market['DATA_VALUE_GDP'], monthly_market['TIME'])  
    }
    KO_GDP_time_arr = KO_GDP_arr[0]
    KO_GDP_val_arr = KO_GDP_arr[1]

    myGDP_Chart.destroy()
    drawGDPChart(KO_GDP_time_arr, KO_GDP_val_arr, "KO_GDP_Chart")
  }

  if(item_checker == "KO_GNI"){
    /*
    if(duration_cheker == "1M"){
      KO_external_money_arr = return_1month_arr(monthly_market['DATA_VALUE_GNI'], monthly_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      KO_external_money_arr = return_3month_arr(monthly_market['DATA_VALUE_GNI'], monthly_market['TIME'])  
    }
    if(duration_cheker == "6M"){
      KO_external_money_arr = return_6month_arr(monthly_market['DATA_VALUE_GNI'], monthly_market['TIME'])  
    }    
    if(duration_cheker == "1Y"){
      KO_GNI_arr = return_1year_monthly_arr(monthly_market['DATA_VALUE_GNI'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      KO_GNI_arr = return_3year_monthly_arr(monthly_market['DATA_VALUE_GNI'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      KO_GNI_arr = return_5year_monthly_arr(monthly_market['DATA_VALUE_GNI'], monthly_market['TIME'])  
    }
    */
    if(duration_cheker == "10Y"){
      KO_GNI_arr = return_10year_yearly_arr(monthly_market['DATA_VALUE_GNI'], monthly_market['TIME'])  
    }
    KO_GNI_time_arr = KO_GNI_arr[0]
    KO_GNI_val_arr = KO_GNI_arr[1]

    myGNI_Chart.destroy()
    drawGNIChart(KO_GNI_time_arr, KO_GNI_val_arr, "KO_GNI_Chart")
  }

  if(item_checker == "Housing_Trade_All"){
    /*
    if(duration_cheker == "1M"){
      KO_external_money_arr = return_1month_arr(monthly_market['BOK_Housing_Trade_All'], monthly_market['TIME'])      
    }
    if(duration_cheker == "3M"){
      KO_external_money_arr = return_3month_arr(monthly_market['BOK_Housing_Trade_All'], monthly_market['TIME'])  
    }
    if(duration_cheker == "6M"){
      KO_external_money_arr = return_6month_arr(monthly_market['BOK_Housing_Trade_All'], monthly_market['TIME'])  
    }
    */
    if(duration_cheker == "1Y"){
      Housing_Trade_All_arr = return_1year_monthly_arr(monthly_market['BOK_Housing_Trade_All'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      Housing_Trade_All_arr = return_3year_monthly_arr(monthly_market['BOK_Housing_Trade_All'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      Housing_Trade_All_arr = return_5year_monthly_arr(monthly_market['BOK_Housing_Trade_All'], monthly_market['TIME'])  
    }
    if(duration_cheker == "10Y"){
      Housing_Trade_All_arr = return_10year_monthly_arr(monthly_market['BOK_Housing_Trade_All'], monthly_market['TIME'])  
    }
    Housing_Trade_All_time_arr = Housing_Trade_All_arr[0]
    Housing_Trade_All_val_arr = Housing_Trade_All_arr[1]

    myHousingTradeAll_Chart.destroy()
    drawHousingTradeAllChart(Housing_Trade_All_time_arr, Housing_Trade_All_val_arr, "Housing_Trade_All_Chart")
  }

  if(item_checker == "Housing_Trade_Apt"){
    if(duration_cheker == "1Y"){
      Housing_Trade_Apt_arr = return_1year_monthly_arr(monthly_market['BOK_Housing_Trade_Apt'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      Housing_Trade_Apt_arr = return_3year_monthly_arr(monthly_market['BOK_Housing_Trade_Apt'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      Housing_Trade_Apt_arr = return_5year_monthly_arr(monthly_market['BOK_Housing_Trade_Apt'], monthly_market['TIME'])  
    }
    if(duration_cheker == "10Y"){
      Housing_Trade_Apt_arr = return_10year_monthly_arr(monthly_market['BOK_Housing_Trade_Apt'], monthly_market['TIME'])  
    }
    Housing_Trade_Apt_time_arr = Housing_Trade_Apt_arr[0]
    Housing_Trade_Apt_val_arr = Housing_Trade_Apt_arr[1]

    myHousingTradeApt_Chart.destroy()
    drawHousingTradeAptChart(Housing_Trade_Apt_time_arr, Housing_Trade_Apt_val_arr, "Housing_Trade_Apt_Chart")
  }

  if(item_checker == "Housing_Rent_All"){
    if(duration_cheker == "1Y"){
      Housing_Rent_All_arr = return_1year_monthly_arr(monthly_market['BOK_Housing_Rent_All'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      Housing_Rent_All_arr = return_3year_monthly_arr(monthly_market['BOK_Housing_Rent_All'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      Housing_Rent_All_arr = return_5year_monthly_arr(monthly_market['BOK_Housing_Rent_All'], monthly_market['TIME'])  
    }
    if(duration_cheker == "10Y"){
      Housing_Rent_All_arr = return_10year_monthly_arr(monthly_market['BOK_Housing_Rent_All'], monthly_market['TIME'])  
    }
    Housing_Rent_All_time_arr = Housing_Rent_All_arr[0]
    Housing_Rent_All_val_arr = Housing_Rent_All_arr[1]

    myHousingRentAll_Chart.destroy()
    drawHousingRentAllChart(Housing_Rent_All_time_arr, Housing_Rent_All_val_arr, "Housing_Rent_All_Chart")
  }  

  if(item_checker == "Housing_Rent_Apt"){
    if(duration_cheker == "1Y"){
      Housing_Rent_Apt_arr = return_1year_monthly_arr(monthly_market['BOK_Housing_Rent_Apt'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      Housing_Rent_Apt_arr = return_3year_monthly_arr(monthly_market['BOK_Housing_Rent_Apt'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      Housing_Rent_Apt_arr = return_5year_monthly_arr(monthly_market['BOK_Housing_Rent_Apt'], monthly_market['TIME'])  
    }
    if(duration_cheker == "10Y"){
      Housing_Rent_Apt_arr = return_10year_monthly_arr(monthly_market['BOK_Housing_Rent_Apt'], monthly_market['TIME'])  
    }
    Housing_Rent_Apt_time_arr = Housing_Rent_Apt_arr[0]
    Housing_Rent_Apt_val_arr = Housing_Rent_Apt_arr[1]

    myHousingRentApt_Chart.destroy()
    drawHousingRentAptChart(Housing_Rent_Apt_time_arr, Housing_Rent_Apt_val_arr, "Housing_Rent_Apt_Chart")
  }

  if(item_checker == "Mind_Consumer"){
    if(duration_cheker == "1Y"){
      Mind_Consumer_arr = return_1year_monthly_arr(monthly_market['BOK_Mind_Consumer'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      Mind_Consumer_arr = return_3year_monthly_arr(monthly_market['BOK_Mind_Consumer'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      Mind_Consumer_arr = return_5year_monthly_arr(monthly_market['BOK_Mind_Consumer'], monthly_market['TIME'])  
    }
    if(duration_cheker == "10Y"){
      Mind_Consumer_arr = return_10year_monthly_arr(monthly_market['BOK_Mind_Consumer'], monthly_market['TIME'])  
    }
    Mind_Consumer_time_arr = Mind_Consumer_arr[0]
    Mind_Consumer_val_arr = Mind_Consumer_arr[1]

    myMindConsumer_Chart.destroy()
    drawMindConsumerChart(Mind_Consumer_time_arr, Mind_Consumer_val_arr, "Mind_Consumer_Chart")
  }

  if(item_checker == "Mind_Economy"){
    if(duration_cheker == "1Y"){
      Mind_Economy_arr = return_1year_monthly_arr(monthly_market['BOK_Mind_Economy'], monthly_market['TIME'])  
    }
    if(duration_cheker == "3Y"){
      Mind_Economy_arr = return_3year_monthly_arr(monthly_market['BOK_Mind_Economy'], monthly_market['TIME'])  
    }
    if(duration_cheker == "5Y"){
      Mind_Economy_arr = return_5year_monthly_arr(monthly_market['BOK_Mind_Economy'], monthly_market['TIME'])  
    }
    if(duration_cheker == "10Y"){
      Mind_Economy_arr = return_10year_monthly_arr(monthly_market['BOK_Mind_Economy'], monthly_market['TIME'])  
    }
    Mind_Economy_time_arr = Mind_Economy_arr[0]
    Mind_Economy_val_arr = Mind_Economy_arr[1]

    myMindEconomy_Chart.destroy()
    drawMindEconomyChart(Mind_Economy_time_arr, Mind_Economy_val_arr, "Mind_Economy_Chart")
  }   
}

// ==========================================
// 실시간 시장지표 (Live Market) 갱신 및 폴링 로직
// ==========================================
var LIVE_MARKET_API = "https://realrankus-market-live.anitooni.workers.dev";
var isRefreshingMarket = false;
var lastMarketRefreshTime = 0;
var marketRefreshTimer = null;

function refreshLiveMarket(btnEl, isSilent, deferRender) {
  var now = Date.now();
  // 3초 디바운스 (연타 방지)
  if (isRefreshingMarket || (!isSilent && (now - lastMarketRefreshTime < 3000))) {
    return Promise.resolve(null);
  }
  isRefreshingMarket = true;
  lastMarketRefreshTime = now;

  var $icons = $('#hourly_update_time i, #update_info i, #weight i');
  $icons.addClass('fa-spin');
  $('#update_info, #weight').addClass('is-updating');

  // 실시간 Worker API 또는 캐시 방지 파라미터 적용 R2 URL
  var liveApiUrl = (typeof LIVE_MARKET_API !== 'undefined' && LIVE_MARKET_API)
    ? LIVE_MARKET_API
    : ((typeof hourly_url !== 'undefined' && hourly_url) ? hourly_url : "https://pub-94f5de39bb1c41df96475dfd371c08b2.r2.dev/moneyflow/market_hourly_info.json");
  
  var fetchUrl = liveApiUrl + (liveApiUrl.indexOf('?') >= 0 ? '&' : '?') + 't=' + now + (!isSilent ? '&force=true' : '');

  var request = $.getJSON(fetchUrl)
    .done(function(json) {
      if (json && json["GENERATE"]) {
        hourly_market = json;

        // 서버(Worker) 기준 갱신 시각을 우선 반영하고, 없으면 클라이언트 시각 폴백
        var genVal = json["GENERATE"]["value"];
        if (genVal && String(genVal).length >= 19) {
          hourly_updated = String(genVal).substr(0, 19);
        } else {
          var clientNow = new Date();
          var pad = function(n) { return String(n).padStart(2, '0'); };
          hourly_updated = clientNow.getFullYear() + '-' + pad(clientNow.getMonth() + 1) + '-' + pad(clientNow.getDate()) + ' ' + pad(clientNow.getHours()) + ':' + pad(clientNow.getMinutes()) + ':' + pad(clientNow.getSeconds());
        }
        hourly_year = hourly_updated.substr(2, 2);
        hourly_month = Number(hourly_updated.substr(5, 2));
        hourly_day = Number(hourly_updated.substr(8, 2));
        shareTitle = "MoneyFlow 시장지표 (" + hourly_updated + ")";
        shareText = shareTitle + "\n\n";

        // 1. 오늘의 지수 영역 갱신
        if (!deferRender) {
          $('#hourly_info').html("");
          $('#hourly_area').html("");
          show_hourly_info();

        // 2. 상단 시간 표시 갱신
          if ($('#update_time_span').length) {
            $('#update_time_span').text(hourly_updated);
          }
          if ($('#hourly_update_time span').length) {
            $('#hourly_update_time span').text(hourly_updated);
          }

        // 3. 현재 열려있는 차트의 마지막 '현재' 포인트 값도 실시간으로 갱신
        }
        updateActiveChartsLivePoint();
      }
    })
    .fail(function(err) {
      if (!isSilent) {
        console.warn('Live market refresh failed, keeping current data:', err);
      }
    })
    .always(function() {
      setTimeout(function() {
        $icons.removeClass('fa-spin');
        $('#update_info, #weight').removeClass('is-updating');
        if (typeof document.activeElement !== 'undefined' && document.activeElement && document.activeElement.blur) {
          document.activeElement.blur();
        }
        if ($('#update_time_span').length) {
          $('#update_time_span').text(hourly_updated);
        }
        if ($('#hourly_update_time span').length) {
          $('#hourly_update_time span').text(hourly_updated);
        }
        isRefreshingMarket = false;
      }, 400);
    });
  return request;
}

function updateActiveChartsLivePoint() {
  if (typeof hourly_market === 'undefined' || !hourly_market) return;

  var chartMapping = [
    { getChart: function() { return typeof myKOSPI_Chart !== 'undefined' ? myKOSPI_Chart : null; }, key: 'KOSPI' },
    { getChart: function() { return typeof myKOSDAQ_Chart !== 'undefined' ? myKOSDAQ_Chart : null; }, key: 'KOSDAQ' },
    { getChart: function() { return typeof myKOSPI200_Chart !== 'undefined' ? myKOSPI200_Chart : null; }, key: 'KOSPI200' },
    { getChart: function() { return typeof myDOW_Chart !== 'undefined' ? myDOW_Chart : null; }, key: 'DOW' },
    { getChart: function() { return typeof myNASDAQ_Chart !== 'undefined' ? myNASDAQ_Chart : null; }, key: 'NAS' },
    { getChart: function() { return typeof mySNP_Chart !== 'undefined' ? mySNP_Chart : null; }, key: 'SNP' },
    { getChart: function() { return typeof myUSDKRW_Chart !== 'undefined' ? myUSDKRW_Chart : null; }, key: 'USDKRW' },
    { getChart: function() { return typeof myJPYKRW_Chart !== 'undefined' ? myJPYKRW_Chart : null; }, key: 'JPYKRW' },
    { getChart: function() { return typeof myEURKRW_Chart !== 'undefined' ? myEURKRW_Chart : null; }, key: 'EURKRW' },
    { getChart: function() { return typeof myDollarIndex_Chart !== 'undefined' ? myDollarIndex_Chart : null; }, key: 'Dollar_Index' },
    { getChart: function() { return typeof myBTCUSD_Chart !== 'undefined' ? myBTCUSD_Chart : null; }, key: 'USDT-BTC' },
    { getChart: function() { return typeof myETHUSD_Chart !== 'undefined' ? myETHUSD_Chart : null; }, key: 'USDT-ETH' },
    { getChart: function() { return typeof myGold_Chart !== 'undefined' ? myGold_Chart : null; }, key: 'YF_Gold' },
    { getChart: function() { return typeof mySilver_Chart !== 'undefined' ? mySilver_Chart : null; }, key: 'YF_Silver' },
    { getChart: function() { return typeof myCopper_Chart !== 'undefined' ? myCopper_Chart : null; }, key: 'YF_Copper' },
    { getChart: function() { return typeof myWTI_Chart !== 'undefined' ? myWTI_Chart : null; }, key: 'YF_WTI' },
    { getChart: function() { return typeof myDubai_Chart !== 'undefined' ? myDubai_Chart : null; }, key: 'Dubai' },
    { getChart: function() { return typeof myBrent_Chart !== 'undefined' ? myBrent_Chart : null; }, key: 'YF_Brent' }
  ];

  chartMapping.forEach(function(item) {
    var c = item.getChart();
    if (c && c.data && c.data.labels && c.data.datasets && c.data.datasets.length > 0) {
      var lastIdx = c.data.labels.length - 1;
      if (lastIdx >= 0 && c.data.labels[lastIdx] === '현재') {
        var rawVal = hourly_market[item.key] ? hourly_market[item.key].value : null;
        if (rawVal !== null && typeof rawVal !== 'undefined') {
          if (typeof rawVal === 'string') rawVal = Number(rawVal.replaceAll(',', ''));
          c.data.datasets[0].data[lastIdx] = rawVal;
          c.update('none');
        }
      }
    }
  });
}

function initMarketAutoRefresh(deferFirstRefresh) {
  if (marketRefreshTimer) clearInterval(marketRefreshTimer);
  // Pages that already fetched an hourly snapshot can defer the live request until the first poll.
  if (!deferFirstRefresh && !document.hidden) {
    refreshLiveMarket(null, true);
  }
  // 60초마다 활성 탭일 때만 사일런트 백그라운드 갱신
  marketRefreshTimer = setInterval(function() {
    if (!document.hidden) {
      refreshLiveMarket(null, true);
    }
  }, 60000);
}

// =========================================================================
// 2026-12-25: MoneyFlow PC 웹 스냅샷 항목 다중 체크박스 선택 팝업 & 합성 저장 (A안)
// =========================================================================
var MF_SNAPSHOT_HOURLY_ITEMS_PC = [
  { idx: 0,  label: "국내 증시" },
  { idx: 1,  label: "미국 증시" },
  { idx: 2,  label: "환율" },
  { idx: 3,  label: "코인" },
  { idx: 4,  label: "금/원자재" },
  { idx: 5,  label: "국제유가" },
  { idx: 6,  label: "채권수익률" },
  { idx: 7,  label: "금리" },
  { idx: 8,  label: "통화/외환" },
  { idx: 9,  label: "채권" },
  { idx: 10, label: "무역" },
  { idx: 11, label: "소득" },
  { idx: 12, label: "부동산" },
  { idx: 13, label: "심리지표" }
];

var MF_SNAPSHOT_CHART_ITEMS_PC = [
  { id: "Money_Flow",     label: "MoneyFlow" },
  { id: "KO_Stock",       label: "국내 증시" },
  { id: "US_Stock",       label: "미국 증시" },
  { id: "Currency",       label: "환율" },
  { id: "Coin",           label: "코인" },
  { id: "Material",       label: "금/원자재" },
  { id: "Oil",            label: "국제유가" },
  { id: "Bond_Rate",      label: "채권수익률" },
  { id: "Interest",       label: "금리" },
  { id: "External_Money", label: "통화/외환" },
  { id: "Bond",           label: "채권" },
  { id: "Trade",          label: "무역" },
  { id: "Income",         label: "소득" },
  { id: "Real_Estate",    label: "부동산" },
  { id: "Mind",           label: "심리지표" }
];

var isMfSnapshotting_pc = false;
var currentMfSnapMode_pc = "hourly";
var mfSnapHistoryPushed_pc = false;
var mfSnapClosingByPop_pc = false;
var mfSnapIgnoreNextPop_pc = false;
var mfSnapEventsBound_pc = false;

function bindMfSnapshotHistoryEventsPC() {
  if (mfSnapEventsBound_pc || window.__rrMfSnapHistoryBound) return;
  mfSnapEventsBound_pc = true;
  window.__rrMfSnapHistoryBound = true;

  window.addEventListener("popstate", function (ev) {
    if (mfSnapIgnoreNextPop_pc) {
      mfSnapIgnoreNextPop_pc = false;
      return;
    }
    var modalEl = document.getElementById("mfSnapshotModal");
    if (modalEl && modalEl.classList.contains("show")) {
      mfSnapHistoryPushed_pc = false;
      mfSnapClosingByPop_pc = true;
      $("#mfSnapshotModal").modal("hide");
      mfSnapClosingByPop_pc = false;
      if (ev && typeof ev.stopImmediatePropagation === "function") {
        ev.stopImmediatePropagation();
      }
    }
  }, true);

  $(document).on("hidden.bs.modal", "#mfSnapshotModal", function () {
    if (!mfSnapClosingByPop_pc && mfSnapHistoryPushed_pc) {
      mfSnapHistoryPushed_pc = false;
      mfSnapIgnoreNextPop_pc = true;
      try {
        window.history.back();
      } catch (_) {
        mfSnapIgnoreNextPop_pc = false;
      }
    }
  });
}

function setMfSnapSubmitProgressPC(text) {
  var $submitBtn = $("#mfSnapSubmitBtn");
  if (!$submitBtn.length) return;
  if (!$submitBtn.hasClass("is-capturing")) {
    $submitBtn.addClass("is-capturing");
    $submitBtn.html(
      "<span class='mf-snap-btn-spinner' aria-hidden='true'><span class='spinner-border spinner-border-sm' role='status'></span></span>" +
      "<span class='mf-snap-btn-label' id='mfSnapBtnText'></span>"
    );
  }
  $("#mfSnapBtnText").text(text);
}

function updateMfSnapshotSelectionUIPC() {
  var $checks = $("#mfSnapshotBody .mf-snap-chk");
  var total = $checks.length;
  var checkedCount = $checks.filter(":checked").length;

  $checks.each(function () {
    var $label = $(this).closest(".mf-snap-chk-card");
    $label.toggleClass("is-checked", this.checked);
  });

  var $toggleAllBtn = $("#mfSnapToggleAllBtn");
  if ($toggleAllBtn.length) {
    $toggleAllBtn.text(checkedCount === total ? "전체 해제" : "전체 선택");
  }

  var $submitBtn = $("#mfSnapSubmitBtn");
  if ($submitBtn.length && !isMfSnapshotting_pc) {
    $submitBtn.removeClass("is-capturing");
    $submitBtn.prop("disabled", checkedCount === 0);
    $submitBtn.text(checkedCount > 0 ? ("선택한 " + checkedCount + "개 스냅샷 저장") : "저장할 항목을 선택하세요");
  }
}

function toggleAllMfSnapshotItemsPC() {
  var $checks = $("#mfSnapshotBody .mf-snap-chk");
  var allChecked = $checks.length > 0 && $checks.filter(":checked").length === $checks.length;
  $checks.prop("checked", !allChecked);
  updateMfSnapshotSelectionUIPC();
}

function openMoneyflowSnapshotModalPC(mode) {
  var bodyEl = document.getElementById("mfSnapshotBody");
  var titleEl = document.getElementById("mfSnapshotModalLabel");
  if (!bodyEl) return;

  bindMfSnapshotHistoryEventsPC();

  var isChartMode = (mode === "chart");
  if (isChartMode && typeof isAllowedChartView === "function" && !isAllowedChartView()) {
    if (typeof toastr !== "undefined") {
      toastr.info("차트 스냅샷은 로그인 후 이용 가능합니다.");
    }
    if (typeof showLogin === "function") {
      showLogin();
    }
    return;
  }

  currentMfSnapMode_pc = isChartMode ? "chart" : "hourly";
  if (titleEl) {
    titleEl.textContent = isChartMode ? "차트 스냅샷 저장" : "오늘의 지수 스냅샷 저장";
  }

  var activeSpyIdx = 0;
  if (isChartMode && typeof menu_all !== "undefined" && Array.isArray(menu_all)) {
    for (var m = 0; m < menu_all.length; m++) {
      if ($("#shortcut_" + menu_all[m]).is(":checked")) {
        activeSpyIdx = m;
        break;
      }
    }
  }

  var items = isChartMode ? MF_SNAPSHOT_CHART_ITEMS_PC : MF_SNAPSHOT_HOURLY_ITEMS_PC;

  var html = "";
  html += "<div class='mf-snap-toolbar'>";
  html +=   "<span class='mf-snap-desc'>캡처할 항목을 선택하세요</span>";
  html +=   "<button type='button' id='mfSnapToggleAllBtn' class='mf-snap-select-all' onClick='toggleAllMfSnapshotItemsPC()'>전체 선택</button>";
  html += "</div>";

  html += "<div class='mf-snap-chk-grid'>";
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var val = isChartMode ? item.id : String(item.idx);
    // 오늘의 지수: 국내 증시(0) ~ 통화/외환(8) 기본 체크 / 차트: 현재 ScrollSpy 활성 항목 기본 체크
    var defaultChecked = isChartMode ? (i === activeSpyIdx) : (i <= 8);
    html += "<label class='mf-snap-chk-card" + (defaultChecked ? " is-checked" : "") + "'>";
    html +=   "<input type='checkbox' class='mf-snap-chk' value='" + val + "' data-label='" + item.label + "' " + (defaultChecked ? "checked" : "") + " onChange='updateMfSnapshotSelectionUIPC()' />";
    html +=   "<span class='mf-snap-chk-box' aria-hidden='true'><i class='fa-solid fa-check'></i></span>";
    html +=   "<span class='mf-snap-chk-text'>" + item.label + "</span>";
    html += "</label>";
  }
  html += "</div>";

  html += "<button type='button' id='mfSnapSubmitBtn' class='mf-snap-submit-btn' onClick='captureSelectedMoneyflowSnapshotsPC()'>스냅샷 저장</button>";

  bodyEl.innerHTML = html;
  updateMfSnapshotSelectionUIPC();

  $("#mfSnapshotModal").modal("show");
  if (!mfSnapHistoryPushed_pc && window.history && typeof window.history.pushState === "function") {
    try {
      var basePath = (window.location.pathname || "") + (window.location.search || "");
      window.history.pushState({ mfSnapshotModal: true }, "", basePath + "#mfSnapshotModal");
      mfSnapHistoryPushed_pc = true;
    } catch (_) {}
  }
}

async function captureSelectedMoneyflowSnapshotsPC() {
  if (isMfSnapshotting_pc) return;
  if (typeof html2canvas === "undefined") {
    alert("이미지 저장 라이브러리를 불러오는 중입니다. 잠시 후 다시 시도해 주세요.");
    return;
  }

  var selected = [];
  $("#mfSnapshotBody .mf-snap-chk:checked").each(function () {
    selected.push({
      value: $(this).val(),
      label: $(this).attr("data-label") || ""
    });
  });

  if (!selected.length) {
    if (typeof toastr !== "undefined") toastr.warning("저장할 항목을 1개 이상 선택해 주세요.");
    return;
  }

  isMfSnapshotting_pc = true;
  var $controls = $("#mfSnapshotBody input, #mfSnapshotBody button");
  $controls.prop("disabled", true);
  setMfSnapSubmitProgressPC("스냅샷 준비 중...");

  try {
    var mode = currentMfSnapMode_pc;

    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (_) {}
    }

    var targetEls = [];
    if (mode === "hourly") {
      var hourlyContainers = document.querySelectorAll("#hourly_area .hourly_container");
      for (var i = 0; i < selected.length; i++) {
        var hIdx = Number(selected[i].value);
        if (hourlyContainers[hIdx]) {
          targetEls.push({ el: hourlyContainers[hIdx], label: selected[i].label });
        }
      }
    } else {
      for (var j = 0; j < selected.length; j++) {
        var el = document.getElementById(selected[j].value);
        if (el) {
          targetEls.push({ el: el, label: selected[j].label });
        }
      }
    }

    if (!targetEls.length) {
      throw new Error("선택한 캡처 대상을 찾을 수 없습니다.");
    }

    var captureScale = (mode === "chart" && targetEls.length >= 6) ? 1.4 : ((mode === "chart" && targetEls.length >= 3) ? 1.65 : 2);
    var partCanvases = [];

    for (var k = 0; k < targetEls.length; k++) {
      setMfSnapSubmitProgressPC(targetEls[k].label + " 캡처 중 (" + (k + 1) + "/" + targetEls.length + ")");
      await new Promise(function (r) { requestAnimationFrame(function () { setTimeout(r, 80); }); });

      var partCanvas = await html2canvas(targetEls[k].el, {
        scale: captureScale,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#f1f5f9",
        logging: false,
        ignoreElements: function (el) {
          if (!el) return false;
          if (el.id === "mfSnapshotModal") return true;
          if (el.classList && el.classList.contains("modal-backdrop")) return true;
          return false;
        },
        onclone: function (clonedDoc, clonedEl) {
          var overlays = clonedDoc.querySelectorAll(".modal-backdrop, #mfSnapshotModal");
          overlays.forEach(function (node) { node.style.display = "none"; });

          clonedEl.style.setProperty("margin", "0", "important");
          clonedEl.style.setProperty("opacity", "1", "important");
          clonedEl.style.setProperty("filter", "none", "important");
          clonedEl.style.setProperty("animation", "none", "important");
          clonedEl.style.setProperty("transition", "none", "important");

          var allNodes = clonedEl.querySelectorAll("*");
          for (var n = 0; n < allNodes.length; n++) {
            var node = allNodes[n];
            var cs = clonedDoc.defaultView ? clonedDoc.defaultView.getComputedStyle(node) : null;
            if (cs && cs.display === "none") continue;
            node.style.setProperty("opacity", "1", "important");
            node.style.setProperty("animation", "none", "important");
            node.style.setProperty("transition", "none", "important");
          }
        }
      });
      if (partCanvas && partCanvas.width > 0 && partCanvas.height > 0) {
        partCanvases.push(partCanvas);
      }
    }

    if (!partCanvases.length) {
      throw new Error("캡처된 이미지가 없습니다.");
    }

    setMfSnapSubmitProgressPC("이미지 합성 중...");

    var maxW = 0;
    for (var p = 0; p < partCanvases.length; p++) {
      if (partCanvases[p].width > maxW) maxW = partCanvases[p].width;
    }
    var headerH = Math.round(44 * captureScale);
    var padX = Math.round(14 * captureScale);
    var padTop = Math.round(14 * captureScale);
    var gapY = Math.round(12 * captureScale);
    var footerH = Math.round(28 * captureScale);

    var totalH = headerH + padTop;
    for (var q = 0; q < partCanvases.length; q++) {
      totalH += partCanvases[q].height + (q < partCanvases.length - 1 ? gapY : 0);
    }
    totalH += padTop + footerH;

    var finalCanvas = document.createElement("canvas");
    finalCanvas.width = maxW + padX * 2;
    finalCanvas.height = totalH;
    var ctx = finalCanvas.getContext("2d");
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);

    // 최상단 네이비 MoneyFlow 헤더 바
    ctx.fillStyle = "#162235";
    ctx.fillRect(0, 0, finalCanvas.width, headerH);
    var hdrFontPx = Math.round(19 * captureScale);
    ctx.font = "700 " + hdrFontPx + "px 'Roboto', 'Noto Sans KR', sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("MoneyFlow", Math.round(finalCanvas.width / 2), Math.round(headerH / 2));

    var curY = headerH + padTop;
    for (var r = 0; r < partCanvases.length; r++) {
      var pc = partCanvases[r];
      var dx = padX + Math.round((maxW - pc.width) / 2);
      ctx.drawImage(pc, dx, curY);
      curY += pc.height + gapY;
    }

    var now = new Date();
    var pad = function (n) { return String(n).padStart(2, "0"); };
    var timeStampText = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate()) + " " +
                        pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds());
    var fileTimeStamp = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + "_" +
                        pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());

    var wmY = finalCanvas.height - footerH;
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(0, wmY, finalCanvas.width, footerH);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(0, wmY, finalCanvas.width, Math.max(1, Math.round(captureScale)));

    var wmFontPx = Math.max(11, Math.round(9.5 * captureScale));
    ctx.font = "600 " + wmFontPx + "px 'Noto Sans KR', 'Spoqa Han Sans Neo', sans-serif";
    ctx.fillStyle = "#475569";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText("Captured at " + timeStampText, padX, wmY + Math.round(footerH / 2));
    ctx.textAlign = "right";
    ctx.fillText("리얼랭커스 MoneyFlow | realrankus.com/moneyflow", finalCanvas.width - padX, wmY + Math.round(footerH / 2));

    var modeLabel = mode === "chart" ? "차트" : "오늘의지수";
    var firstSafe = String(selected[0].label || "").replace(/[\\/:*?"<>|\s]+/g, "_");
    var suffix = selected.length === 1 ? firstSafe : (firstSafe + "_외" + (selected.length - 1) + "건");
    var fileName = "리얼랭커스_MoneyFlow_" + modeLabel + "_" + suffix + "_" + fileTimeStamp + ".png";
    var dataUrl = finalCanvas.toDataURL("image/png");

    var link = document.createElement("a");
    link.download = fileName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    $("#mfSnapshotModal").modal("hide");
    if (typeof toastr !== "undefined") {
      toastr.success("선택한 " + selected.length + "개 항목 스냅샷이 저장되었습니다.");
    }
  } catch (err) {
    console.error("[MoneyFlow PC Snapshot] failed:", err);
    if (typeof toastr !== "undefined") {
      toastr.error("스냅샷 저장 중 오류가 발생했습니다.");
    } else {
      alert("스냅샷 저장 중 오류가 발생했습니다.");
    }
  } finally {
    isMfSnapshotting_pc = false;
    $controls.prop("disabled", false);
    updateMfSnapshotSelectionUIPC();
  }
}
