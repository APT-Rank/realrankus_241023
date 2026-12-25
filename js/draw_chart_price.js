// 2026-12-26: 리얼랭커스 본 서비스 매매가변동 차트(draw_chart.js)와 동일한 그라디언트 라인/에어리어/스마트 라벨/크로스헤어 스타일 적용
function _getPriceDetailPalette() {
  return {
    lineStops: ['#ff7a80', '#e43b46', '#c81e2b'],
    fillStops: ['rgba(228, 59, 70, 0.24)', 'rgba(228, 59, 70, 0.07)', 'rgba(228, 59, 70, 0.0)'],
    accent: '#e43b46',
    accentDark: '#c81e2b',
    low: '#2563eb',
    crosshair: 'rgba(228, 59, 70, 0.34)'
  };
}

function _formatPriceDetailVal(val) {
  var num = Number(val);
  if (!isFinite(num)) return '';
  return num.toFixed(1);
}

function _computePriceDetailYBounds(dataArr, fallbackMax) {
  var minVal = Infinity;
  var maxVal = -Infinity;
  if (Array.isArray(dataArr)) {
    for (var i = 0; i < dataArr.length; i++) {
      var v = dataArr[i];
      if (v === null || v === undefined || v === '') continue;
      var num = Number(v);
      if (isFinite(num) && num > 0) {
        if (num < minVal) minVal = num;
        if (num > maxVal) maxVal = num;
      }
    }
  }
  if (!isFinite(minVal) || !isFinite(maxVal)) {
    return { min: 0, max: fallbackMax > 0 ? fallbackMax : 10 };
  }
  if (maxVal === minVal) {
    return {
      min: Math.max(0, Number((minVal * 0.85).toFixed(2))),
      max: Number((maxVal * 1.22).toFixed(2))
    };
  }
  var range = maxVal - minVal;
  return {
    min: Math.max(0, Number((minVal - range * 0.22).toFixed(2))),
    max: Number((maxVal + range * 0.36).toFixed(2))
  };
}

function _computePriceDetailLabelMeta(dataArr, chart) {
  var xScale = chart && chart.scales ? chart.scales.x : null;
  var yScale = chart && chart.scales ? chart.scales.y : null;
  var hasPixels = !!(xScale && yScale && chart.chartArea && chart.chartArea.right > chart.chartArea.left);

  var valid = [];
  if (Array.isArray(dataArr)) {
    for (var i = 0; i < dataArr.length; i++) {
      var raw = dataArr[i];
      if (raw === null || raw === undefined || raw === '') continue;
      var num = Number(raw);
      if (isFinite(num) && num > 0) {
        var text = _formatPriceDetailVal(num);
        var px = hasPixels ? xScale.getPixelForValue(i) : i * 24;
        var py = hasPixels ? yScale.getPixelForValue(num) : num;
        var estW = Math.max(28, text.length * 6.4 + 10);
        valid.push({ idx: i, val: num, px: px, py: py, w: estW });
      }
    }
  }

  var meta = { visible: {}, roles: {} };
  if (valid.length === 0) return meta;

  var first = valid[0];
  var last = valid[valid.length - 1];
  var maxPt = first;
  var minPt = first;
  for (var j = 0; j < valid.length; j++) {
    if (valid[j].val >= maxPt.val) maxPt = valid[j];
    if (valid[j].val <= minPt.val) minPt = valid[j];
  }

  var validByIdx = {};
  for (var vi = 0; vi < valid.length; vi++) {
    validByIdx[valid[vi].idx] = valid[vi];
  }

  var selected = [];
  var chartWidth = hasPixels ? (chart.chartArea.right - chart.chartArea.left) : 340;
  var maxLabelsByWidth = Math.max(4, Math.min(10, Math.floor(chartWidth / 44)));
  var targetCount = Math.min(maxLabelsByWidth, Math.max(4, valid.length));

  function collidesWithSelected(pt) {
    for (var k = 0; k < selected.length; k++) {
      var other = selected[k];
      var minXDist = (pt.w + other.w) / 2 + 7;
      if (Math.abs(pt.px - other.px) < minXDist && Math.abs(pt.py - other.py) < 17) {
        return true;
      }
      if (Math.abs(pt.px - other.px) < Math.min(pt.w, other.w) * 0.58) {
        return true;
      }
    }
    return false;
  }

  function addPoint(idx, role) {
    var pt = validByIdx[idx];
    if (!pt) return false;
    if (meta.visible[idx]) {
      if (!meta.roles[idx] && role) meta.roles[idx] = role;
      return true;
    }
    if (collidesWithSelected(pt)) return false;
    meta.visible[idx] = true;
    if (role) meta.roles[idx] = role;
    selected.push(pt);
    return true;
  }

  addPoint(last.idx, 'last');
  addPoint(maxPt.idx, 'max');
  addPoint(minPt.idx, 'min');
  addPoint(first.idx, 'first');

  var extrema = [];
  for (var m = 1; m < valid.length - 1; m++) {
    var prev = valid[m - 1].val;
    var curr = valid[m].val;
    var next = valid[m + 1].val;
    var isPeak = curr >= prev && curr >= next && (curr > prev || curr > next);
    var isValley = curr <= prev && curr <= next && (curr < prev || curr < next);
    if (isPeak || isValley) {
      extrema.push({ idx: valid[m].idx, prominence: Math.abs(curr - (prev + next) / 2) });
    }
  }
  extrema.sort(function (a, b) { return b.prominence - a.prominence; });
  for (var e = 0; e < extrema.length && selected.length < targetCount; e++) {
    addPoint(extrema[e].idx, 'mid');
  }

  while (selected.length < targetCount) {
    var bestCandidate = -1;
    var bestDist = -1;
    for (var s = 0; s < valid.length; s++) {
      var cand = valid[s];
      if (meta.visible[cand.idx] || collidesWithSelected(cand)) continue;
      var nearest = Infinity;
      for (var c = 0; c < selected.length; c++) {
        var d = Math.abs(selected[c].px - cand.px);
        if (d < nearest) nearest = d;
      }
      if (nearest > bestDist) {
        bestDist = nearest;
        bestCandidate = cand.idx;
      }
    }
    if (bestCandidate === -1) break;
    addPoint(bestCandidate, 'mid');
  }

  return meta;
}

var _priceDetailEnhancerPlugin = {
  id: 'priceDetailEnhancer',
  afterLayout: function (chart) {
    var ds = chart.data && chart.data.datasets ? chart.data.datasets[0] : null;
    if (!ds) return;
    chart.$priceLabelMeta = _computePriceDetailLabelMeta(ds.data, chart);
  },
  beforeDatasetsDraw: function (chart) {
    var ds = chart.data && chart.data.datasets ? chart.data.datasets[0] : null;
    if (!ds) return;
    chart.$priceLabelMeta = _computePriceDetailLabelMeta(ds.data, chart);

    var chartArea = chart.chartArea;
    var meta = chart.getDatasetMeta(0);
    if (!chartArea || !meta || !meta.data || meta.data.length === 0) return;

    var validPts = [];
    for (var i = 0; i < meta.data.length; i++) {
      var p = meta.data[i];
      if (!p || p.skip || !isFinite(p.x) || !isFinite(p.y)) continue;
      validPts.push(p);
    }
    if (validPts.length < 2) return;

    var ctx = chart.ctx;
    var palette = _getPriceDetailPalette();
    var fillGrad = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    fillGrad.addColorStop(0, palette.fillStops[0]);
    fillGrad.addColorStop(0.62, palette.fillStops[1]);
    fillGrad.addColorStop(1, palette.fillStops[2]);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(validPts[0].x, chartArea.bottom);
    ctx.lineTo(validPts[0].x, validPts[0].y);
    for (var k = 1; k < validPts.length; k++) {
      var prev = validPts[k - 1];
      var curr = validPts[k];
      if (isFinite(prev.cp2x) && isFinite(prev.cp2y) && isFinite(curr.cp1x) && isFinite(curr.cp1y)) {
        ctx.bezierCurveTo(prev.cp2x, prev.cp2y, curr.cp1x, curr.cp1y, curr.x, curr.y);
      } else {
        ctx.lineTo(curr.x, curr.y);
      }
    }
    ctx.lineTo(validPts[validPts.length - 1].x, chartArea.bottom);
    ctx.closePath();
    ctx.fillStyle = fillGrad;
    ctx.fill();
    ctx.restore();
  },
  afterDatasetsDraw: function (chart) {
    var tooltip = chart.tooltip;
    if (!tooltip || !tooltip._active || tooltip._active.length === 0) return;
    var activePoint = tooltip._active[0];
    if (!activePoint || !activePoint.element) return;

    var ctx = chart.ctx;
    var chartArea = chart.chartArea;
    if (!chartArea) return;
    var palette = _getPriceDetailPalette();
    var x = activePoint.element.x;

    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = palette.crosshair;
    ctx.moveTo(x, chartArea.top);
    ctx.lineTo(x, chartArea.bottom);
    ctx.stroke();
    ctx.restore();
  }
};

function drawPriceChart(duration, prices, maxVal) {
  var canvas = document.getElementById("priceChart");
  if (!canvas || typeof Chart === 'undefined') return;
  if (typeof Chart.getChart === 'function') {
    var existing = Chart.getChart(canvas);
    if (existing) existing.destroy();
  }

  var numericData = Array.isArray(prices)
    ? prices.map(function (v) {
        var n = Number(v);
        return isFinite(n) && n > 0 ? n : null;
      })
    : [];

  var palette = _getPriceDetailPalette();
  var initBounds = _computePriceDetailYBounds(numericData, maxVal);
  var ctx = canvas.getContext('2d');

  new Chart(ctx, {
    type: 'line',
    plugins: [ChartDataLabels, _priceDetailEnhancerPlugin],
    data: {
      labels: duration,
      datasets: [{
        data: numericData,
        borderColor: function (context) {
          var chart = context.chart;
          var area = chart.chartArea;
          if (!area || area.right <= area.left) return palette.accent;
          var grad = chart.ctx.createLinearGradient(area.left, 0, area.right, 0);
          grad.addColorStop(0, palette.lineStops[0]);
          grad.addColorStop(0.55, palette.lineStops[1]);
          grad.addColorStop(1, palette.lineStops[2]);
          return grad;
        },
        backgroundColor: 'transparent',
        borderWidth: 2.1,
        fill: false,
        tension: 0.35,
        cubicInterpolationMode: 'monotone',
        spanGaps: true,
        pointRadius: function (context) {
          var meta = context.chart.$priceLabelMeta;
          if (!meta) return 0;
          var role = meta.roles[context.dataIndex];
          if (role === 'last') return 3.6;
          if (role === 'max' || role === 'min') return 3.0;
          return meta.visible[context.dataIndex] ? 2.0 : 0;
        },
        pointBackgroundColor: function (context) {
          var meta = context.chart.$priceLabelMeta;
          var role = meta && meta.roles[context.dataIndex];
          if (role === 'last') return palette.accent;
          return '#ffffff';
        },
        pointBorderColor: function (context) {
          var meta = context.chart.$priceLabelMeta;
          var role = meta && meta.roles[context.dataIndex];
          if (role === 'last') return '#ffffff';
          if (role === 'min') return palette.low;
          return palette.accent;
        },
        pointBorderWidth: function (context) {
          var meta = context.chart.$priceLabelMeta;
          var role = meta && meta.roles[context.dataIndex];
          if (role === 'last' || role === 'max' || role === 'min') return 1.8;
          return 1.3;
        },
        pointHoverRadius: 5,
        pointHoverBackgroundColor: '#ffffff',
        pointHoverBorderColor: palette.accent,
        pointHoverBorderWidth: 2.4,
        hitRadius: 12
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      layout: {
        padding: {
          top: 22,
          right: 24,
          left: 10,
          bottom: 2
        }
      },
      scales: {
        y: {
          display: false,
          beginAtZero: false,
          min: initBounds.min,
          max: initBounds.max
        },
        x: {
          grid: {
            display: false,
            drawBorder: false
          },
          ticks: {
            maxRotation: 0,
            autoSkip: true,
            maxTicksLimit: 6,
            color: '#94a3b8',
            padding: 4,
            font: {
              size: 9.5,
              weight: '500'
            }
          }
        }
      },
      animation: {
        duration: 180,
        easing: 'easeOutQuart'
      },
      plugins: {
        legend: {
          display: false
        },
        title: {
          display: false
        },
        tooltip: {
          enabled: true,
          backgroundColor: 'rgba(15, 23, 42, 0.9)',
          titleColor: '#cbd5e1',
          bodyColor: '#ffffff',
          titleFont: { size: 10, weight: '500' },
          bodyFont: { size: 11.5, weight: '700' },
          padding: { top: 6, bottom: 6, left: 9, right: 9 },
          cornerRadius: 8,
          displayColors: false,
          callbacks: {
            title: function (items) {
              return items && items[0] && items[0].label ? items[0].label : '';
            },
            label: function (context) {
              var val = context.parsed && context.parsed.y;
              if (val === null || val === undefined || !isFinite(val)) return '';
              return Number(val).toFixed(2) + '억';
            }
          }
        },
        datalabels: {
          display: function (context) {
            var meta = context.chart.$priceLabelMeta;
            if (!meta || !meta.visible[context.dataIndex]) return false;
            var v = context.dataset.data[context.dataIndex];
            return v !== null && v !== undefined && Number(v) > 0;
          },
          formatter: function (value) {
            return _formatPriceDetailVal(value);
          },
          color: function (context) {
            var meta = context.chart.$priceLabelMeta;
            var role = meta && meta.roles[context.dataIndex];
            if (role === 'last' || role === 'max') return palette.accentDark;
            if (role === 'min') return palette.low;
            return '#475569';
          },
          backgroundColor: null,
          borderRadius: 0,
          padding: { top: 0, bottom: 0, left: 0, right: 0 },
          align: 'top',
          anchor: 'end',
          offset: 4,
          clamp: true,
          clip: false,
          textAlign: 'center',
          font: function (context) {
            var meta = context.chart.$priceLabelMeta;
            var role = meta && meta.roles[context.dataIndex];
            var isKey = role === 'last' || role === 'max' || role === 'min';
            return {
              size: isKey ? 9.5 : 8.8,
              weight: isKey ? '700' : '600'
            };
          }
        }
      }
    }
  });
}

function drawPriceRateChart(dateArray, salesArray, rentArray){
  var label = dateArray
  var salesData = salesArray
  var rentData = rentArray  

  var priceRate_ctx = document.getElementById("priceRateChart").getContext('2d');  
  var priceRateChart = new Chart(priceRate_ctx, {    
    type: 'line',    
    data:{
      labels: label,
      datasets:[
      {
        label: "매매지수",
        data: salesData,        
        borderColor: "#ff3d38",
        borderWidth: 1,
        backgroundColor: "#ff3d38",
        pointRadius: 1
      },
      {
        label: "전세지수",
        data: rentData,
        borderColor: "#5589c9",
        borderWidth: 1,
        backgroundColor: "#5589c9",
        pointRadius: 1
      }
    ],
    },

    options: {      
      responsive: true,      
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false,
      },
      stacked: false,
      scales:{
        yAxes:{
          display: true,
          min: 50,
          max: 150,
          ticks:{            
            stepSize: 50,            
          }
        },
        x: {
          ticks: {                
              maxRotation: 0,
              font: {
                size: 10
              }
          }
        },
      },
      animation: {
        delay: 500, // change delay to suit your needs.
      },
      plugins: {
        legend: {
          display: true,
        },
        title: {
          display: false,          
        }
      }
    },
});
}