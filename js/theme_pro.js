/*
 * [RealRankus Theme Pro 확장 모듈 (2026-12-18)]
 * - 리스트 / 네이버 지도 뷰 전환 (필터 결과 핀 표시 + 클릭 시 상세 모달)
 * - 단지 체크박스 선택 (최대 5개) -> 인스턴트 비교 모달 + 리얼플래너(임장 코스) 직결
 * - 1200x630 TOP 5 리포트 카드 PNG 저장 + Share Hub(/t/{id}) 동적 OG 공유
 */
(function (global) {
  "use strict";

  var selectedThemeCompareCodes = [];
  var themeMapInstance = null;
  var themeMapMarkers = [];
  var isThemeMapOpen = false;
  var lastRenderedThemeItems = []; // { dataIdx, name, grade, score, house, year, subInfo, priceText, lat, lng, code }
  var lastRenderedSummary = "";

  var sharedCodeAutoOpened = false;

  function setLastRenderedThemeState(items, summary) {
    lastRenderedThemeItems = Array.isArray(items) ? items : [];
    lastRenderedSummary = String(summary || "");
    if (isThemeMapOpen) {
      renderThemeMapMarkers();
    }
    syncThemeSelectBar();
    if (!sharedCodeAutoOpened) {
      var targetCode = "";
      if (global.__SHARED_THEME__ && global.__SHARED_THEME__.code) {
        targetCode = String(global.__SHARED_THEME__.code).trim();
      } else {
        try {
          targetCode = String(new URLSearchParams(global.location.search).get("code") || "").trim();
        } catch (_) {}
      }
      if (targetCode) {
        var foundIdx = -1;
        for (var i = 0; i < lastRenderedThemeItems.length; i++) {
          if (String(lastRenderedThemeItems[i].code || "").trim() === targetCode) {
            foundIdx = lastRenderedThemeItems[i].dataIdx;
            break;
          }
        }
        if (foundIdx < 0 && global.sortData && Array.isArray(global.sortData.data)) {
          for (var j = 0; j < global.sortData.data.length; j++) {
            if (String(global.sortData.data[j]["코드"] || "").trim() === targetCode) {
              foundIdx = j;
              break;
            }
          }
        }
        if (foundIdx >= 0) {
          sharedCodeAutoOpened = true;
          var targetIdx = foundIdx;
          setTimeout(function () {
            if (typeof global.showDetail === "function") {
              global.showDetail(targetIdx);
              if (global.$ && global.$("#exampleModal").length) {
                global.$("#exampleModal").modal("show");
              }
            }
          }, 150);
        }
      }
    }
  }

  function toggleThemeSelect(ev, code) {
    if (ev && typeof ev.stopPropagation === "function") ev.stopPropagation();
    var c = String(code || "").trim();
    if (!c) return;
    var idx = selectedThemeCompareCodes.indexOf(c);
    var cb = document.querySelector(".themeSelectCb[data-code='" + c + "']");
    if (idx >= 0) {
      selectedThemeCompareCodes.splice(idx, 1);
      if (cb) cb.checked = false;
    } else {
      if (selectedThemeCompareCodes.length >= 5) {
        if (typeof toastr !== "undefined") toastr.warning("최대 5개 단지까지 선택할 수 있습니다.");
        else alert("최대 5개 단지까지 선택할 수 있습니다.");
        if (cb) cb.checked = false;
        return;
      }
      selectedThemeCompareCodes.push(c);
      if (cb) cb.checked = true;
    }
    syncThemeSelectBar();
  }

  function toggleSelectWrap(ev, code) {
    if (ev && typeof ev.stopPropagation === "function") ev.stopPropagation();
    if (ev && ev.target && ev.target.classList && ev.target.classList.contains("themeSelectCb")) {
      return;
    }
    toggleThemeSelect(ev, code);
  }

  function clearThemeSelection() {
    selectedThemeCompareCodes = [];
    document.querySelectorAll(".themeSelectCb").forEach(function (el) { el.checked = false; });
    syncThemeSelectBar();
  }

  function isThemeCodeSelected(code) {
    return selectedThemeCompareCodes.indexOf(String(code || "").trim()) >= 0;
  }

  function syncThemeSelectBar() {
    var existing = document.getElementById("themeSelectActionBar");
    var cnt = selectedThemeCompareCodes.length;
    if (cnt === 0) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      return;
    }
    if (!existing) {
      existing = document.createElement("div");
      existing.id = "themeSelectActionBar";
      existing.className = "themeSelectActionBar";
      document.body.appendChild(existing);
    }
    existing.innerHTML =
      "<span class='themeSelCount'>" + cnt + "개 선택</span>" +
      "<button type='button' class='themeSelBtn primary' onclick='RRThemePro.openCompareModal()'>비교하기</button>" +
      "<button type='button' class='themeSelBtn dark' onclick='RRThemePro.openRealPlanner()'>임장코스</button>" +
      "<button type='button' class='themeSelBtn ghost' onclick='RRThemePro.clearSelection()'>해제</button>";
  }

  function openRealPlannerWithSelected() {
    if (!selectedThemeCompareCodes.length) return;
    var codesParam = encodeURIComponent(selectedThemeCompareCodes.join(","));
    var url = "https://www.realrankus.com/realplanner/?share=1&c=" + codesParam + "&d=1&v=0&m=m";
    window.open(url, "_blank");
  }

  function openCompareModalWithSelected() {
    if (selectedThemeCompareCodes.length < 2) {
      if (typeof toastr !== "undefined") toastr.info("2개 이상 단지를 선택하면 비교할 수 있습니다.");
      else alert("2개 이상 단지를 선택하면 비교할 수 있습니다.");
      return;
    }
    var rows = [];
    if (global.aptData && Array.isArray(global.aptData.data)) {
      for (var ci = 0; ci < selectedThemeCompareCodes.length; ci++) {
        var targetC = selectedThemeCompareCodes[ci];
        for (var i = 0; i < global.aptData.data.length; i++) {
          if (String(global.aptData.data[i]["코드"]) === targetC) {
            rows.push(global.aptData.data[i]);
            break;
          }
        }
      }
    }
    if (rows.length < 2) return;

    var old = document.getElementById("rrThemeCompareModal");
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var metrics = [
      { label: "리얼랭커스 등급", fn: function (r) { return typeof global.setGrade === "function" ? global.setGrade(r["가치 총점"]) : "-"; } },
      { label: "세대수", fn: function (r) { var v = parseFloat(r["세대수"]); return isNaN(v) ? "-" : Math.round(v).toLocaleString() + "세대"; } },
      { label: "준공년차", fn: function (r) { return r["준공년차"] != null ? r["준공년차"] + "년차" : "-"; } },
      { label: "용적률", fn: function (r) { var v = parseFloat(r["용적률"]); return (!v || v <= 0) ? "-" : v + "%"; } },
      { label: "매매가", fn: function (r) { var p = Array.isArray(r["매매실거래가"]) ? r["매매실거래가"].find(function (x) { return Number(x) > 0; }) : r["매매실거래가"]; return Number(p) > 0 ? (Number(p) / 10000).toFixed(1) + "억" : "-"; } },
      { label: "전세가율", fn: function (r) { var p = Array.isArray(r["전세가율"]) ? r["전세가율"].find(function (x) { return x && x !== "0%"; }) : r["전세가율"]; return p ? String(p) : "-"; } },
      { label: "주거/교통", fn: function (r) { var g = typeof global.setGrade === "function" ? global.setGrade : function(v){ return "-"; }; return g(r["주거총점"]) + " / " + g(r["교통총점"]); } },
      { label: "인프라/학군", fn: function (r) { var g = typeof global.setGrade === "function" ? global.setGrade : function(v){ return "-"; }; return g(r["인프라총점"]) + " / " + g(r["학군총점"]); } }
    ];

    var tbl = "<table class='themeCmpTable'><thead><tr><th>항목</th>";
    for (var hi = 0; hi < rows.length; hi++) {
      tbl += "<th>" + String(rows[hi]["아파트명"] || "") + "</th>";
    }
    tbl += "</tr></thead><tbody>";
    for (var mi = 0; mi < metrics.length; mi++) {
      tbl += "<tr><td class='cmpKey'>" + metrics[mi].label + "</td>";
      for (var ri = 0; ri < rows.length; ri++) {
        tbl += "<td>" + metrics[mi].fn(rows[ri]) + "</td>";
      }
      tbl += "</tr>";
    }
    tbl += "</tbody></table>";

    var wrap = document.createElement("div");
    wrap.id = "rrThemeCompareModal";
    wrap.className = "themeCmpOverlay";
    wrap.innerHTML =
      "<div class='themeCmpCard'>" +
      "<div class='themeCmpHead'><span>선택 단지 비교 (" + rows.length + "개)</span>" +
      "<button type='button' class='themeCmpClose' onclick='document.getElementById(\"rrThemeCompareModal\").remove()'>닫기</button></div>" +
      "<div class='themeCmpBody'>" + tbl + "</div>" +
      "<div class='themeCmpFoot'>" +
      "<button type='button' class='themeSelBtn dark' onclick='RRThemePro.openRealPlanner()'>이 단지들로 임장코스 만들기</button>" +
      "</div></div>";
    wrap.addEventListener("click", function (ev) { if (ev.target === wrap) wrap.remove(); });
    document.body.appendChild(wrap);
  }

  // --- 지도 뷰 토글 ---
  function toggleThemeMapView() {
    var mapWrap = document.getElementById("themeMapOverlay");
    if (isThemeMapOpen && mapWrap) {
      mapWrap.style.display = "none";
      isThemeMapOpen = false;
      updateMapToggleBtnText();
      return;
    }
    if (!mapWrap) {
      mapWrap = document.createElement("div");
      mapWrap.id = "themeMapOverlay";
      mapWrap.className = "themeMapOverlay";
      mapWrap.innerHTML =
        "<div class='themeMapHeader'>" +
        "<span id='themeMapTitle'>테마 지도 보기</span>" +
        "<button type='button' class='themeMapCloseBtn' onclick='RRThemePro.toggleMapView()'>리스트보기</button>" +
        "</div>" +
        "<div style='position:relative;flex:1;min-height:0;display:flex;'>" +
        "<div id='themeNaverMap' class='themeNaverMap' style='flex:1;'></div>" +
        "<div id='themeMapEmptyNotice' style='display:none;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:20;background:rgba(15,23,42,0.9);color:#F8FAFC;padding:14px 20px;border-radius:12px;font-size:13px;font-weight:700;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,0.28);pointer-events:none;white-space:nowrap;'>" +
        "<i class='fa-solid fa-circle-info' style='color:#FCA5A5;margin-right:6px;'></i>선택한 조건에 해당하는 단지가 없습니다." +
        "</div>" +
        "</div>";
      document.body.appendChild(mapWrap);
    }
    mapWrap.style.display = "flex";
    isThemeMapOpen = true;
    updateMapToggleBtnText();
    setTimeout(renderThemeMapMarkers, 60);
  }

  function updateMapToggleBtnText() {
    document.querySelectorAll(".themeMapToggleBtn").forEach(function (btn) {
      btn.innerHTML = isThemeMapOpen
        ? "<i class='fa-solid fa-list'></i> 목록"
        : "<i class='fa-solid fa-map-location-dot'></i> 지도";
    });
  }

  function renderThemeMapMarkers() {
    if (typeof naver === "undefined" || !naver.maps) return;
    var mapEl = document.getElementById("themeNaverMap");
    if (!mapEl) return;

    var titleEl = document.getElementById("themeMapTitle");
    if (titleEl) {
      titleEl.textContent = lastRenderedSummary || "테마 지도 보기";
    }

    // 기존 마커는 조건 결과 유무와 무관하게 먼저 모두 제거한다.
    for (var i = 0; i < themeMapMarkers.length; i++) {
      themeMapMarkers[i].setMap(null);
    }
    themeMapMarkers = [];

    var emptyNoticeEl = document.getElementById("themeMapEmptyNotice");
    var pts = lastRenderedThemeItems.filter(function (it) {
      return Number(it.lat) > 30 && Number(it.lng) > 120;
    });
    if (!pts.length) {
      if (emptyNoticeEl) emptyNoticeEl.style.display = "block";
      return;
    }
    if (emptyNoticeEl) emptyNoticeEl.style.display = "none";

    var centerLat = Number(pts[0].lat);
    var centerLng = Number(pts[0].lng);

    if (!themeMapInstance) {
      themeMapInstance = new naver.maps.Map(mapEl, {
        center: new naver.maps.LatLng(centerLat, centerLng),
        zoom: 16,
        zoomControl: true,
        zoomControlOptions: {
          position: naver.maps.Position.TOP_RIGHT,
          style: naver.maps.ZoomControlStyle.SMALL
        }
      });
    } else {
      themeMapInstance.setCenter(new naver.maps.LatLng(centerLat, centerLng));
    }

    var bounds = new naver.maps.LatLngBounds();
    var limit = Math.min(pts.length, 80);
    for (var m = 0; m < limit; m++) {
      (function (item) {
        var pos = new naver.maps.LatLng(Number(item.lat), Number(item.lng));
        bounds.extend(pos);
        var label = String(item.name || "").slice(0, 9);
        var badge = item.grade ? ("<b>" + item.grade + "</b> ") : "";
        var marker = new naver.maps.Marker({
          position: pos,
          map: themeMapInstance,
          icon: {
            content: "<div class='themeMapPin'>" + badge + label + "</div>",
            anchor: new naver.maps.Point(40, 14)
          }
        });
        naver.maps.Event.addListener(marker, "click", function () {
          if (typeof global.showDetail === "function") {
            global.showDetail(item.dataIdx);
            if (global.$ && global.$("#exampleModal").length) {
              global.$("#exampleModal").modal("show");
            }
          }
        });
        themeMapMarkers.push(marker);
      })(pts[m]);
    }
    if (limit > 1) {
      themeMapInstance.fitBounds(bounds, { top: 24, right: 24, bottom: 24, left: 24 });
      var fittedZoom = themeMapInstance.getZoom();
      themeMapInstance.setZoom(Math.min(17, Math.max(fittedZoom + 1, 15)));
      themeMapInstance.setCenter(new naver.maps.LatLng(centerLat, centerLng));
    } else {
      themeMapInstance.setCenter(new naver.maps.LatLng(centerLat, centerLng));
      themeMapInstance.setZoom(16);
    }
  }

  // --- 1200x630 TOP 5 리포트 카드 캔버스 생성 ---
  function drawRoundRect(ctx, x, y, w, h, r) {
    var rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function renderTop5Canvas() {
    var W = 1200, H = 630;
    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");
    var FONT = "'Noto Sans KR', 'Pretendard Variable', 'Spoqa Han Sans Neo', 'Malgun Gothic', sans-serif";

    ctx.fillStyle = "#F5F7FA";
    ctx.fillRect(0, 0, W, H);
    drawRoundRect(ctx, 26, 26, W - 52, H - 52, 22);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#E2E8F0";
    ctx.stroke();

    drawRoundRect(ctx, 26, 26, W - 52, 10, 5);
    ctx.fillStyle = "#E43B46";
    ctx.fill();

    var regLabel = (global.$ ? (global.$("#sido option:selected").text() + " " + global.$("#gungu option:selected").text()) : "").trim();
    var themeLabel = (global.$ ? global.$("#theme option:selected").text() : "테마검색").trim();

    ctx.font = "700 18px " + FONT;
    var badgeTxt = "리얼랭커스 테마 / " + themeLabel;
    var bw = Math.max(200, ctx.measureText(badgeTxt).width + 36);
    drawRoundRect(ctx, 56, 56, bw, 36, 18);
    ctx.fillStyle = "#FEF2F2";
    ctx.fill();
    ctx.fillStyle = "#E43B46";
    ctx.fillText(badgeTxt, 74, 80);

    var now = new Date();
    var dateTxt = now.getFullYear() + "." + String(now.getMonth() + 1).padStart(2, "0") + "." + String(now.getDate()).padStart(2, "0") + " 기준";
    ctx.fillStyle = "#64748B";
    ctx.font = "600 18px " + FONT;
    var dw = ctx.measureText(dateTxt).width;
    ctx.fillText(dateTxt, W - 56 - dw, 80);

    ctx.fillStyle = "#0F172A";
    ctx.font = "800 36px " + FONT;
    ctx.fillText((regLabel + " " + themeLabel + " TOP 5").slice(0, 32), 56, 138);

    if (lastRenderedSummary) {
      ctx.fillStyle = "#475569";
      ctx.font = "600 18px " + FONT;
      ctx.fillText(lastRenderedSummary.slice(0, 58), 56, 170);
    }

    var top5 = lastRenderedThemeItems.slice(0, 5);
    var y = 198;
    for (var i = 0; i < top5.length; i++) {
      var it = top5[i];
      drawRoundRect(ctx, 56, y, W - 112, 66, 12);
      ctx.fillStyle = (i === 0) ? "#FFF5F5" : "#F8FAFC";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = (i === 0) ? "#FECACA" : "#E2E8F0";
      ctx.stroke();

      ctx.fillStyle = "#E43B46";
      ctx.font = "800 22px " + FONT;
      ctx.fillText(String(i + 1), 78, y + 41);

      ctx.fillStyle = "#0F172A";
      ctx.font = "700 22px " + FONT;
      var nameStr = (it.grade ? "[" + it.grade + "] " : "") + String(it.name || "");
      ctx.fillText(nameStr.slice(0, 26), 116, y + 41);

      ctx.fillStyle = "#334155";
      ctx.font = "600 19px " + FONT;
      var infoStr = String(it.subInfo || it.priceText || "").slice(0, 36);
      var iw = ctx.measureText(infoStr).width;
      ctx.fillText(infoStr, W - 78 - iw, y + 41);

      y += 74;
    }

    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 16px " + FONT;
    ctx.fillText("www.realrankus.com/theme / 국토교통부 실거래가 및 리얼랭커스 가치평가 기준", 56, H - 42);
    return canvas;
  }

  function captureThemeTop5Png() {
    if (!lastRenderedThemeItems.length) return;
    var canvas = renderTop5Canvas();
    var regLabel = (global.$ ? (global.$("#sido option:selected").text() + "_" + global.$("#gungu option:selected").text()) : "region").replace(/\s+/g, "");
    var a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "realrankus_theme_" + regLabel + "_" + (global.selectedTheme || "top5") + ".png";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function startSharePillLoading(btnEl) {
    if (!btnEl) return { finish: function (cb) { if (cb) cb(); } };
    if (btnEl.getAttribute("data-sharing") === "1") return null;
    btnEl.setAttribute("data-sharing", "1");
    var alignRight = btnEl.classList.contains("rr-pill-right");
    var pill = document.createElement("div");
    pill.className = "rrThemeSharePill" + (alignRight ? " align-right" : " align-left");
    pill.innerHTML =
      "<div class='spinner-border spinner-border-sm' role='status'></div>" +
      "<span class='rrThemeSharePillTxt'>썸네일 생성 중 (<span class='rrThemeSharePillPct'>10%</span>)</span>";
    btnEl.appendChild(pill);
    void pill.offsetWidth;
    pill.classList.add("is-expanded");

    var pct = 10;
    var pctEl = pill.querySelector(".rrThemeSharePillPct");
    var timer = setInterval(function () {
      if (pct < 88) {
        pct += Math.max(2, Math.round((88 - pct) * 0.16));
        if (pctEl) pctEl.textContent = pct + "%";
      }
    }, 160);

    return {
      finish: function (cb) {
        clearInterval(timer);
        if (pctEl) pctEl.textContent = "100%";
        setTimeout(function () {
          pill.classList.remove("is-expanded");
          setTimeout(function () {
            if (pill.parentNode) pill.parentNode.removeChild(pill);
            btnEl.removeAttribute("data-sharing");
            if (typeof cb === "function") cb();
          }, 220);
        }, 200);
      }
    };
  }

  async function shareThemeShortUrl(btnEl) {
    var targetBtn = btnEl || document.querySelector("#themeShare .tShare");
    var loader = startSharePillLoading(targetBtn);
    if (!loader) return;

    var regLabel = (global.$ ? (global.$("#sido option:selected").text() + " " + global.$("#gungu option:selected").text()) : "").trim();
    var themeLabel = (global.$ ? global.$("#theme option:selected").text() : "테마검색").trim();
    var title = regLabel + " " + themeLabel;
    var desc = lastRenderedSummary || (title + " - 리얼랭커스");
    var fallbackUrl = "https://www.realrankus.com/theme?reg=" + encodeURIComponent(global.selectedRegion || "Seoul") +
      "&sub=" + encodeURIComponent(global.selectedSubRegion || "1168000000_Seoul_Gangnam") +
      "&theme=" + encodeURIComponent(global.selectedTheme || "hPriceRatio");

    var sharePayload = { title: title, text: desc, url: fallbackUrl, imageUrl: "" };
    try {
      var blob = null;
      try {
        var canvas = renderTop5Canvas();
        blob = await new Promise(function (resolve) { canvas.toBlob(resolve, "image/jpeg", 0.86); });
      } catch (_) {}

      if (global.RRShareHub && typeof global.RRShareHub.upload === "function") {
        var res = await global.RRShareHub.upload({
          type: "theme",
          title: title,
          description: desc,
          payload: {
            reg: global.selectedRegion || "Seoul",
            sub: global.selectedSubRegion || "1168000000_Seoul_Gangnam",
            theme: global.selectedTheme || "hPriceRatio"
          },
          imageBlob: blob,
          fallbackUrl: fallbackUrl
        });
        sharePayload.url = res.shareUrl || fallbackUrl;
        sharePayload.imageUrl = res.imageUrl || "";
      }
    } catch (_) {}

    loader.finish(function () {
      if (global.RRShareHub && typeof global.RRShareHub.openSheet === "function") {
        global.RRShareHub.openSheet(sharePayload);
      } else if (navigator.share) {
        navigator.share({ title: sharePayload.title, text: sharePayload.text, url: sharePayload.url }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(sharePayload.url).then(function () {
          if (typeof toastr !== "undefined") toastr.success("공유 링크가 복사되었습니다.");
        });
      }
    });
  }

  function renderComplexOgCanvas(dataIndex) {
    var W = 1200, H = 630;
    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");
    var FONT = "'Noto Sans KR', 'Pretendard Variable', 'Spoqa Han Sans Neo', 'Malgun Gothic', sans-serif";

    var row = (global.sortData && global.sortData.data && global.sortData.data[dataIndex]) || null;
    if (!row && global.aptData && global.aptData.data) row = global.aptData.data[dataIndex];
    row = row || {};

    var regLabel = (global.$ ? (global.$("#sido option:selected").text() + " " + global.$("#gungu option:selected").text()) : "").trim();
    var themeLabel = (global.$ ? global.$("#theme option:selected").text() : "테마검색").trim();
    var aptName = String(row["아파트명"] || "단지 정보");
    var houseNum = Number(row["세대수"] || 0);
    var buildDate = String(row["준공년월"] || "");
    var aptDuration = row["준공년차"] ? (row["준공년차"] + "년차") : "";
    var valScore = parseFloat(row["가치 총점"]) || 0;
    var grade = (typeof global.setGrade === "function") ? global.setGrade(valScore) : "-";
    var gradeColor = valScore >= 70 ? "#a70000" : (valScore >= 55 ? "#F72020" : (valScore >= 40 ? "#F36637" : "#ED8618"));

    var livGrade = (typeof global.setGrade === "function") ? global.setGrade(parseFloat(row["주거총점"]) || 0) : "-";
    var traGrade = (typeof global.setGrade === "function") ? global.setGrade(parseFloat(row["교통총점"]) || 0) : "-";
    var infGrade = (typeof global.setGrade === "function") ? global.setGrade(parseFloat(row["인프라총점"]) || 0) : "-";
    var eduGrade = (typeof global.setGrade === "function") ? global.setGrade(parseFloat(row["학군총점"]) || 0) : "-";

    var metricTitle = "단지 핵심 지표";
    var metricValue = (houseNum > 0 ? houseNum.toLocaleString() + "세대" : "세대수 미정");
    var saleEok = (parseFloat(row["매매실거래가"]) || 0) / 10000.0;
    var jeonseEok = (parseFloat(row["전세실거래가"]) || 0) / 10000.0;
    var curTheme = String(global.selectedTheme || "");
    if (curTheme === "under100M" || curTheme === "under200M" || curTheme === "under300M") {
      metricTitle = "공시가격";
      var minL = ((parseFloat(row["최소공지가"]) || 0) / 100000000).toFixed(2);
      var maxL = ((parseFloat(row["최대공지가"]) || 0) / 100000000).toFixed(2);
      metricValue = minL + "억 ~ " + maxL + "억";
    } else if (curTheme === "rebuild") {
      metricTitle = "재건축 스펙";
      metricValue = "용적률 " + (row["용적률"] || "--") + "% / 건폐율 " + (row["건폐율"] || "--") + "%";
    } else if (curTheme === "hPriceRatio" || curTheme === "valueUndervalued" || curTheme === "nearHigh" || curTheme === "ratioFrom202107") {
      metricTitle = (curTheme === "ratioFrom202107") ? "'21.7월 대비 변동" : "최고가 대비 변동";
      var rArr = Array.isArray(row["등락률"]) ? row["등락률"] : [];
      var cArr = Array.isArray(row["현재가정보"]) ? row["현재가정보"] : [];
      var pArr = Array.isArray(row["전용면적(평)"]) ? row["전용면적(평)"] : [];
      if (rArr.length > 0 && cArr.length > 0 && Array.isArray(cArr[0]) && Number(cArr[0][0]) > 0) {
        var r0 = parseFloat(rArr[0]) || 0;
        var sign = r0 < -0.005 ? "▼" : (r0 > 0.005 ? "▲" : "");
        metricValue = (pArr[0] ? pArr[0] + " " : "") + (Number(cArr[0][0]) / 10000).toFixed(2) + "억 (" + sign + Math.abs(r0).toFixed(1) + "%)";
      }
    } else if (saleEok > 0) {
      metricTitle = "최근 실거래가";
      metricValue = "매매 " + saleEok.toFixed(1) + "억" + (jeonseEok > 0 ? (" / 전세 " + jeonseEok.toFixed(1) + "억") : "");
    }

    ctx.fillStyle = "#F5F7FA";
    ctx.fillRect(0, 0, W, H);
    drawRoundRect(ctx, 26, 26, W - 52, H - 52, 22);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#E2E8F0";
    ctx.stroke();

    drawRoundRect(ctx, 26, 26, W - 52, 10, 5);
    ctx.fillStyle = "#E43B46";
    ctx.fill();

    ctx.font = "700 18px " + FONT;
    var badgeTxt = "리얼랭커스 테마 / " + themeLabel;
    var bw = Math.max(220, ctx.measureText(badgeTxt).width + 36);
    drawRoundRect(ctx, 56, 58, bw, 38, 19);
    ctx.fillStyle = "#FEF2F2";
    ctx.fill();
    ctx.fillStyle = "#E43B46";
    ctx.fillText(badgeTxt, 74, 83);

    // 우측 상단 랭크 배지
    drawRoundRect(ctx, W - 220, 58, 164, 110, 18);
    ctx.fillStyle = gradeColor;
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "700 16px " + FONT;
    var gTitle = "리얼랭커스 등급";
    ctx.fillText(gTitle, W - 138 - ctx.measureText(gTitle).width / 2, 88);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 40px " + FONT;
    var gVal = grade + " 랭크";
    ctx.fillText(gVal, W - 138 - ctx.measureText(gVal).width / 2, 144);

    // 단지명 & 지역/연식/세대수
    ctx.fillStyle = "#0F172A";
    ctx.font = "800 44px " + FONT;
    var displayName = aptName.length > 18 ? (aptName.slice(0, 18) + "…") : aptName;
    ctx.fillText(displayName, 56, 160);

    ctx.fillStyle = "#475569";
    ctx.font = "600 22px " + FONT;
    var subMeta = regLabel + (houseNum > 0 ? " / " + houseNum.toLocaleString() + "세대" : "") + (buildDate ? " / " + buildDate + (aptDuration ? " (" + aptDuration + ")" : "") : "");
    ctx.fillText(subMeta, 56, 206);

    // 핵심 지표 박스
    drawRoundRect(ctx, 56, 240, W - 112, 108, 16);
    ctx.fillStyle = "#F8FAFC";
    ctx.fill();
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#64748B";
    ctx.font = "700 18px " + FONT;
    ctx.fillText(metricTitle, 84, 278);

    ctx.fillStyle = "#E43B46";
    ctx.font = "800 34px " + FONT;
    ctx.fillText(metricValue, 84, 326);

    // 4대 입지 랭크 카드
    var pillars = [
      { label: "주거", val: livGrade },
      { label: "교통", val: traGrade },
      { label: "인프라", val: infGrade },
      { label: "학군", val: eduGrade }
    ];
    var cardW = (W - 112 - 36) / 4;
    for (var p = 0; p < pillars.length; p++) {
      var px = 56 + p * (cardW + 12);
      drawRoundRect(ctx, px, 374, cardW, 136, 16);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.strokeStyle = "#E2E8F0";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#64748B";
      ctx.font = "700 20px " + FONT;
      ctx.fillText(pillars[p].label, px + cardW / 2 - ctx.measureText(pillars[p].label).width / 2, 418);

      ctx.fillStyle = "#0F172A";
      ctx.font = "800 40px " + FONT;
      var vTxt = pillars[p].val + "랭크";
      ctx.fillText(vTxt, px + cardW / 2 - ctx.measureText(vTxt).width / 2, 478);
    }

    ctx.fillStyle = "#94A3B8";
    ctx.font = "600 16px " + FONT;
    ctx.fillText("www.realrankus.com/theme / 국토교통부 실거래가 및 리얼랭커스 가치평가 기준", 56, H - 42);
    return canvas;
  }

  async function shareComplexShortUrl(dataIndex, btnEl) {
    var row = (global.sortData && global.sortData.data && global.sortData.data[dataIndex]) || null;
    if (!row && global.aptData && global.aptData.data) row = global.aptData.data[dataIndex];
    if (!row) return shareThemeShortUrl(btnEl);

    var targetBtn = btnEl || document.querySelector("#footer .toShare");
    var loader = startSharePillLoading(targetBtn);
    if (!loader) return;

    var regLabel = (global.$ ? (global.$("#sido option:selected").text() + " " + global.$("#gungu option:selected").text()) : "").trim();
    var themeLabel = (global.$ ? global.$("#theme option:selected").text() : "테마검색").trim();
    var aptName = String(row["아파트명"] || "");
    var searchCode = String(row["코드"] || "");
    var valScore = parseFloat(row["가치 총점"]) || 0;
    var grade = (typeof global.setGrade === "function") ? global.setGrade(valScore) : "";

    var curReg = (global.$ && global.$("#sido").val()) || global.selectedRegion || "Seoul";
    var curSub = (global.$ && global.$("#gungu").val()) || global.selectedSubRegion || "1168000000_Seoul_Gangnam";
    var curTheme = (global.$ && global.$("#theme").val()) || global.selectedTheme || "hPriceRatio";

    var title = aptName + " (" + regLabel + " " + grade + "랭크)";
    var desc = regLabel + " " + themeLabel + " / " + aptName + " 상세 입지 및 시세 정보";
    var fallbackUrl = "https://www.realrankus.com/theme?reg=" + encodeURIComponent(curReg) +
      "&sub=" + encodeURIComponent(curSub) +
      "&theme=" + encodeURIComponent(curTheme) +
      (searchCode ? ("&code=" + encodeURIComponent(searchCode)) : "");

    var sharePayload = { title: title, text: desc, url: fallbackUrl, imageUrl: "" };
    try {
      var blob = null;
      try {
        var canvas = renderComplexOgCanvas(dataIndex);
        blob = await new Promise(function (resolve) { canvas.toBlob(resolve, "image/jpeg", 0.86); });
      } catch (_) {}

      if (global.RRShareHub && typeof global.RRShareHub.upload === "function") {
        var res = await global.RRShareHub.upload({
          type: "theme",
          title: title,
          description: desc,
          payload: {
            reg: curReg,
            sub: curSub,
            theme: curTheme,
            code: searchCode
          },
          imageBlob: blob,
          fallbackUrl: fallbackUrl
        });
        sharePayload.url = res.shareUrl || fallbackUrl;
        sharePayload.imageUrl = res.imageUrl || "";
      }
    } catch (_) {}

    loader.finish(function () {
      if (global.RRShareHub && typeof global.RRShareHub.openSheet === "function") {
        global.RRShareHub.openSheet(sharePayload);
      } else if (navigator.share) {
        navigator.share({ title: sharePayload.title, text: sharePayload.text, url: sharePayload.url }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(sharePayload.url).then(function () {
          if (typeof toastr !== "undefined") toastr.success("공유 링크가 복사되었습니다.");
        });
      }
    });
  }

  global.RRThemePro = {
    setState: setLastRenderedThemeState,
    toggleSelect: toggleThemeSelect,
    toggleSelectWrap: toggleSelectWrap,
    clearSelection: clearThemeSelection,
    isSelected: isThemeCodeSelected,
    openRealPlanner: openRealPlannerWithSelected,
    openCompareModal: openCompareModalWithSelected,
    toggleMapView: toggleThemeMapView,
    isMapOpen: function () { return !!isThemeMapOpen; },
    capturePng: captureThemeTop5Png,
    shareShortUrl: shareThemeShortUrl,
    shareComplexShortUrl: shareComplexShortUrl
  };
})(window);
