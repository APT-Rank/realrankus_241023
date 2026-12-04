function bizMapHoverEnter(event) {
  if (event.originalEvent.pointerType === "touch") return;

  var region = this;
  var svg = region.ownerSVGElement;
  var layer = document.createElementNS("http://www.w3.org/2000/svg", "g");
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
      copy.style.fill = region.getAttribute("data-hover-fill");
      copy.style.stroke = "";
      copy.style.strokeWidth = "";
      copy.classList.add("biz-map-hover");
    }
    wrapper.appendChild(copy);
    layer.appendChild(wrapper);
  }

  addOverlay(region, true);
  var label = document.getElementById("txt_" + region.id);
  if (label) addOverlay(label, false);
  svg.appendChild(layer);
  $(region).data("bizHoverLayer", layer);
}

function bizMapHoverLeave() {
  var layer = $(this).data("bizHoverLayer");
  if (layer) {
    layer.remove();
    $(this).removeData("bizHoverLayer");
  }
}
