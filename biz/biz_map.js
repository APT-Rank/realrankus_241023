/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-05: BIZ 지도 선택·터치·호버 제어 모듈 및 단위 테스트 신규 추가 / BIZ SVG 지도 경계선 통일, 한강 표시, 포커스 디밍 및 3종 컬러 테마 추가
 * - 2026-12-06: BIZ 요약 텍스트 및 신호등 도트 색상을 활성 지도 팔레트와 동기화 / BIZ R2 시계열 조회, 1.5x 고해상도 A4 캡처(PC/모바일 통일) 및 UI 개선
 */
var BIZ_MAP_PALETTES = {
  basic: {
    name: "기본",
    nodata: "#E2E8F0",
    nodataMap: "#E2E8F0",
    levels: {
      "매우나쁨": { fill: "#E05A5A", hover: "#CC4545", text: "#C93B3B" },
      "나쁨": { fill: "#F29F74", hover: "#E38859", text: "#C85D2A" },
      "보통": { fill: "#F6D879", hover: "#E8C45A", text: "#A87600" },
      "좋음": { fill: "#82C99A", hover: "#66B581", text: "#2F8A56" },
      "매우좋음": { fill: "#2F9E66", hover: "#238453", text: "#1B7A4B" }
    }
  },
  soft: {
    name: "소프트",
    nodata: "#E5E7EB",
    nodataMap: "#E5E7EB",
    levels: {
      "매우나쁨": { fill: "#D96B70", hover: "#C5555B", text: "#B8424A" },
      "나쁨": { fill: "#F0A58F", hover: "#E08E77", text: "#BC5D45" },
      "보통": { fill: "#F3DCA0", hover: "#E3C780", text: "#9E741E" },
      "좋음": { fill: "#9AD1B3", hover: "#7EBC9B", text: "#3A8261" },
      "매우좋음": { fill: "#3F9173", hover: "#2F7A5E", text: "#256F55" }
    }
  },
  editorial: {
    name: "틸·코랄",
    nodata: "#E8ECEF",
    nodataMap: "#E8ECEF",
    levels: {
      "매우나쁨": { fill: "#C85A64", hover: "#B34751", text: "#A83A45" },
      "나쁨": { fill: "#E89B86", hover: "#D9846E", text: "#B65A42" },
      "보통": { fill: "#F1E6C9", hover: "#E2D3AD", text: "#8F7230" },
      "좋음": { fill: "#7FB8B0", hover: "#64A299", text: "#337A72" },
      "매우좋음": { fill: "#2E7D78", hover: "#226662", text: "#1B5F5B" }
    }
  }
};

function bizGetActivePaletteKey() {
  try {
    var saved = typeof localStorage !== "undefined" ? localStorage.getItem("bizMapPalette") : null;
    if (saved && BIZ_MAP_PALETTES[saved]) return saved;
  } catch (e) {}
  return "basic";
}

function bizGetActivePalette() {
  return BIZ_MAP_PALETTES[bizGetActivePaletteKey()] || BIZ_MAP_PALETTES.basic;
}

function bizGetStatusColor(status) {
  var palette = bizGetActivePalette();
  if (status && palette.levels[status]) return palette.levels[status];
  if (status === "정보없음") return { fill: palette.nodataMap, hover: palette.nodataMap };
  return palette.levels["보통"];
}

function bizGetStatusTextColor(txt) {
  var palette = bizGetActivePalette();
  var status = null;
  if (txt === "강한 상승" || txt === "매우좋음") {
    status = "매우좋음";
  } else if (txt === "약한 상승" || txt === "상승 전환" || txt === "좋음") {
    status = "좋음";
  } else if (txt === "보합" || txt === "보통") {
    status = "보통";
  } else if (txt === "약한 하락" || txt === "하락 전환" || txt === "나쁨") {
    status = "나쁨";
  } else if (txt === "강한 하락" || txt === "매우나쁨") {
    status = "매우나쁨";
  }
  if (!status || !palette.levels[status]) return "";
  return palette.levels[status].text || palette.levels[status].hover || palette.levels[status].fill;
}

function bizSyncPaletteUI() {
  var key = bizGetActivePaletteKey();
  var palette = bizGetActivePalette();

  if (typeof document === "undefined") return;

  var buttons = document.querySelectorAll ? document.querySelectorAll("#bizPaletteSwitcher .biz-palette-btn") : [];
  for (var i = 0; i < buttons.length; i++) {
    var isActive = buttons[i].getAttribute("data-palette") === key;
    if (buttons[i].classList) {
      buttons[i].classList.toggle("active", isActive);
    }
    buttons[i].setAttribute("aria-pressed", isActive ? "true" : "false");
  }

  var selectEl = document.getElementById ? document.getElementById("bizPaletteSelect") : null;
  if (selectEl) selectEl.value = key;

  var svgMap = document.getElementById ? document.getElementById("svg_map") : null;
  if (svgMap && svgMap.style && typeof svgMap.style.setProperty === "function") {
    svgMap.style.setProperty("--biz-nodata-fill", palette.nodataMap);
  }

  var legendBoxes = document.querySelectorAll ? document.querySelectorAll("#legend_area .ledend_color") : [];
  if (legendBoxes.length >= 7) {
    var colors = [
      palette.nodata,
      palette.levels["매우나쁨"].fill,
      palette.levels["나쁨"].fill,
      palette.levels["보통"].fill,
      palette.levels["좋음"].fill,
      palette.levels["매우좋음"].fill
    ];
    for (var c = 0; c < colors.length; c++) {
      legendBoxes[c + 1].style.background = colors[c];
    }
  }
}

function bizSetPalette(key) {
  if (!BIZ_MAP_PALETTES[key]) return;
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem("bizMapPalette", key);
    }
  } catch (e) {}
  bizSyncPaletteUI();
  if (typeof bizRenderData === "function" && typeof aptData !== "undefined" && aptData && aptData.data) {
    bizRenderData();
  }
}

function bizNormalizeMapSvg(container) {
  if (!container || typeof container.querySelectorAll !== "function") return;

  container.querySelectorAll("path").forEach(function (pathEl) {
    var classAttr = (pathEl.getAttribute("class") || "");
    if (classAttr.indexOf("biz-map-river") !== -1) {
      return;
    }

    var hasId = pathEl.hasAttribute ? pathEl.hasAttribute("id") : Boolean(pathEl.id);
    var fillAttr = (pathEl.getAttribute("fill") || "").trim().toLowerCase();
    var isInsetFrame = !hasId && (fillAttr === "#ffffff" || fillAttr === "#fff" || fillAttr === "white");
    if (isInsetFrame) {
      pathEl.classList.add("biz-map-frame");
      return;
    }

    pathEl.classList.add("biz-map-region");
    if (pathEl.style) {
      pathEl.style.stroke = "";
      pathEl.style.strokeWidth = "";
    }

    var d = pathEl.getAttribute("d");
    if (d) {
      var trimmed = d.trim();
      if (trimmed && !/[zZ]$/.test(trimmed)) {
        pathEl.setAttribute("d", trimmed + "z");
      }
    }
  });

  var svgEl = container.tagName && String(container.tagName).toLowerCase() === "svg"
    ? container
    : (typeof container.querySelector === "function" ? container.querySelector("svg") : null);
  var inStage = Boolean(svgEl && typeof svgEl.closest === "function" && svgEl.closest(".biz-map-stage"));
  if (svgEl && inStage) {
    bizFitSvgViewBox(svgEl, 0);
  }
}

function bizFitSvgViewBox(svgEl, attempt) {
  if (!svgEl || typeof svgEl.getBBox !== "function") return;
  if (svgEl.getAttribute && svgEl.getAttribute("data-biz-viewbox-fit") === "1") return;
  try {
    var bbox = svgEl.getBBox();
    if (bbox && bbox.width > 10 && bbox.height > 10) {
      var pad = Math.max(14, Math.max(bbox.width, bbox.height) * 0.035);
      var vbX = (bbox.x - pad).toFixed(1);
      var vbY = (bbox.y - pad).toFixed(1);
      var vbW = (bbox.width + pad * 2).toFixed(1);
      var vbH = (bbox.height + pad * 2).toFixed(1);
      svgEl.setAttribute("viewBox", vbX + " " + vbY + " " + vbW + " " + vbH);
      svgEl.setAttribute("preserveAspectRatio", "xMidYMid meet");
      svgEl.setAttribute("data-biz-viewbox-fit", "1");
      return;
    }
  } catch (e) {}
  if (attempt < 15 && typeof setTimeout === "function") {
    setTimeout(function () {
      bizFitSvgViewBox(svgEl, attempt + 1);
    }, 80);
  }
}

function isNodeAfter(referenceNode, targetNode) {
  if (!referenceNode || !targetNode || referenceNode === targetNode) return false;
  if (typeof referenceNode.compareDocumentPosition === "function") {
    return Boolean(referenceNode.compareDocumentPosition(targetNode) & 4);
  }
  return true;
}

function bizApplySelectedRegion(svg, regionEl, textEl) {
  if (!svg || !regionEl) return;
  regionEl.classList.add("biz-map-selected");
  if (svg.classList && typeof svg.classList.add === "function") {
    svg.classList.add("biz-map-has-selected");
  }

  var parent = regionEl.parentNode;
  if (parent && parent !== svg && typeof parent.querySelector === "function") {
    var localText = parent.querySelector("text");
    if (localText && localText.parentNode === parent && isNodeAfter(regionEl, localText) && typeof parent.insertBefore === "function") {
      parent.insertBefore(regionEl, localText);
      if (textEl) {
        textEl.classList.add("biz-map-selected-label");
        parent.appendChild(textEl);
      }
      return;
    }
  }

  var insertTarget = null;
  if (typeof svg.querySelectorAll === "function") {
    var texts = svg.querySelectorAll("text");
    for (var i = 0; i < texts.length; i++) {
      var node = texts[i];
      while (node.parentNode && node.parentNode !== svg) {
        node = node.parentNode;
      }
      if (node.parentNode !== svg) continue;
      if (node.contains && node.contains(regionEl)) continue;
      if (!isNodeAfter(regionEl, node)) continue;
      insertTarget = node;
      break;
    }
  }

  if (insertTarget && typeof svg.insertBefore === "function") {
    svg.insertBefore(regionEl, insertTarget);
  } else {
    svg.appendChild(regionEl);
  }

  if (textEl) {
    textEl.classList.add("biz-map-selected-label");
    svg.appendChild(textEl);
  }
}

function findHoverInsertTarget(svg, region) {
  if (!svg || typeof svg.querySelector !== "function") return null;
  var candidates = [];
  var selected = svg.querySelector(".biz-map-selected");
  if (selected) candidates.push(selected);
  if (typeof svg.querySelectorAll === "function") {
    var texts = svg.querySelectorAll("text");
    for (var t = 0; t < texts.length; t++) {
      candidates.push(texts[t]);
    }
  } else {
    var firstText = svg.querySelector("text");
    if (firstText) candidates.push(firstText);
  }

  var best = null;
  for (var i = 0; i < candidates.length; i++) {
    var node = candidates[i];
    while (node.parentNode && node.parentNode !== svg) {
      node = node.parentNode;
    }
    if (node.parentNode !== svg) continue;
    if (node.contains && node.contains(region)) continue;
    if (!isNodeAfter(region, node)) continue;
    if (!best || (best.compareDocumentPosition && (node.compareDocumentPosition(best) & 4))) {
      best = node;
    }
  }
  return best;
}

function bizMapHoverEnter(event) {
  if (event.originalEvent.pointerType === "touch") return;

  var region = this;
  var svg = region.ownerSVGElement;
  var existingLayer = $(region).data("bizHoverLayer");
  if (existingLayer) existingLayer.remove();

  var layer = document.createElementNS("http://www.w3.org/2000/svg", "g");
  layer.setAttribute("class", "biz-map-hover-layer");
  layer.setAttribute("pointer-events", "none");
  layer.setAttribute("aria-hidden", "true");

  function addOverlay(element, isRegion) {
    var wrapper = document.createElementNS("http://www.w3.org/2000/svg", "g");
    var matrix = svg.getScreenCTM().inverse().multiply(element.parentNode.getScreenCTM());
    wrapper.setAttribute("transform", "matrix(" +
      [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f].join(" ") + ")");
    var copy = element.cloneNode(true);
    copy.removeAttribute("id");
    copy.querySelectorAll("[id]").forEach(function (child) { child.removeAttribute("id"); });
    if (isRegion) {
      var hoverFill = region.getAttribute("data-hover-fill");
      copy.style.fill = hoverFill;
      copy.style.stroke = "";
      copy.style.strokeWidth = "";
      copy.querySelectorAll("path").forEach(function (child) {
        child.style.fill = hoverFill;
        child.style.stroke = "";
        child.style.strokeWidth = "";
      });
      copy.classList.add("biz-map-hover");
    }
    wrapper.appendChild(copy);
    layer.appendChild(wrapper);
  }

  addOverlay(region, true);
  var insertTarget = findHoverInsertTarget(svg, region);
  var label = document.getElementById("txt_" + region.id);
  var labelIsAbove = Boolean(
    insertTarget && label && (
      insertTarget === label ||
      (insertTarget.contains && insertTarget.contains(label)) ||
      isNodeAfter(insertTarget, label)
    )
  );
  if (label && !labelIsAbove) {
    addOverlay(label, false);
  }
  if (insertTarget && typeof svg.insertBefore === "function") {
    svg.insertBefore(layer, insertTarget);
  } else {
    svg.appendChild(layer);
  }

  if (svg.classList && typeof svg.classList.add === "function") {
    svg.classList.add("biz-map-has-hover");
  }
  $(region).data("bizHoverLayer", layer);
}

function bizMapHoverLeave() {
  var region = this;
  var svg = region.ownerSVGElement;
  var layer = $(region).data("bizHoverLayer");
  if (layer) {
    layer.remove();
    $(region).removeData("bizHoverLayer");
  }
  if (svg && svg.classList && typeof svg.classList.remove === "function") {
    var remaining = typeof svg.querySelectorAll === "function"
      ? svg.querySelectorAll(".biz-map-hover-layer").length
      : 0;
    if (remaining === 0) {
      svg.classList.remove("biz-map-has-hover");
    }
  }
}

function bizHighlightMapRegion(regionId, active) {
  if (!regionId || typeof document === "undefined") return;
  var target = document.querySelector("#svg_map #" + regionId);
  if (!target) return;
  if (active) {
    bizMapHoverEnter.call(target, { originalEvent: { pointerType: "mouse" } });
  } else {
    bizMapHoverLeave.call(target);
  }
}

var bizKoreaSortState = { key: null, dir: "desc" };

function bizSortKoreaTable(sortKey, headerEl) {
  if (typeof document === "undefined") return;
  var list = document.getElementById("dataList");
  if (!list) return;
  var rows = Array.prototype.slice.call(list.querySelectorAll(".region_info"));
  if (!rows.length) return;

  if (bizKoreaSortState.key === sortKey) {
    bizKoreaSortState.dir = bizKoreaSortState.dir === "desc" ? "asc" : "desc";
  } else {
    bizKoreaSortState.key = sortKey;
    bizKoreaSortState.dir = "desc";
  }

  var dirMul = bizKoreaSortState.dir === "asc" ? 1 : -1;
  rows.sort(function (a, b) {
    var va = parseFloat(a.getAttribute("data-sort-" + sortKey));
    var vb = parseFloat(b.getAttribute("data-sort-" + sortKey));
    if (Number.isNaN(va)) va = -Infinity;
    if (Number.isNaN(vb)) vb = -Infinity;
    return (va - vb) * dirMul;
  });

  rows.forEach(function (row) { list.appendChild(row); });

  var headers = list.querySelectorAll("#table_index .biz-sortable");
  for (var i = 0; i < headers.length; i++) {
    headers[i].classList.remove("sort-asc", "sort-desc");
  }
  if (headerEl) {
    headerEl.classList.add(bizKoreaSortState.dir === "asc" ? "sort-asc" : "sort-desc");
  }
}
