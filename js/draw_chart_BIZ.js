/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-06)]
 * - 2026-12-06: BIZ R2 시계열 조회, 1.5x 고해상도 A4 캡처(PC/모바일 통일) 및 UI 개선
 */
var bizChartInstances = {};

function bizCreateChart(canvasId, config) {
  var canvas = document.getElementById(canvasId);
  if (!canvas) return null;
  if (bizChartInstances[canvasId]) {
    try { bizChartInstances[canvasId].destroy(); } catch (e) {}
    delete bizChartInstances[canvasId];
  }
  if (typeof Chart !== "undefined" && typeof Chart.getChart === "function") {
    var existing = Chart.getChart(canvas);
    if (existing) {
      try { existing.destroy(); } catch (e) {}
    }
  }
  var chart = new Chart(canvas.getContext("2d"), config);
  bizChartInstances[canvasId] = chart;
  return chart;
}

function bizDestroyAllCharts() {
  Object.keys(bizChartInstances).forEach(function (key) {
    try { bizChartInstances[key].destroy(); } catch (e) {}
    delete bizChartInstances[key];
  });
}

function bizIsLongSeries(arr) {
  if (!Array.isArray(arr)) return false;
  var count = 0;
  for (var i = 0; i < arr.length; i++) {
    if (arr[i] !== null && arr[i] !== undefined) count++;
  }
  return count > 10;
}

function bizLongXAxis() {
  return {
    ticks: {
      autoSkip: true,
      maxTicksLimit: 6,
      maxRotation: 0,
      font: { size: 10 },
      color: "#64748B"
    },
    grid: { display: false }
  };
}

function bizCleanLabels(labels) {
  if (!Array.isArray(labels)) return labels;
  return labels.map(function (t) {
    return (t === "(<전)" || t === "(후>)") ? "" : t;
  });
}

function bizIsEndpoint(ctx) {
  var arr = ctx && ctx.dataset && ctx.dataset.data;
  if (!Array.isArray(arr)) return false;
  var first = -1, last = -1;
  for (var i = 0; i < arr.length; i++) {
    if (arr[i] !== null && arr[i] !== undefined && arr[i] !== "") {
      if (first === -1) first = i;
      last = i;
    }
  }
  return ctx.dataIndex === first || ctx.dataIndex === last;
}

function bizIsMilestone(ctx) {
  var arr = ctx && ctx.dataset && ctx.dataset.data;
  if (!Array.isArray(arr)) return false;
  var first = -1, last = -1;
  for (var i = 0; i < arr.length; i++) {
    if (arr[i] !== null && arr[i] !== undefined && arr[i] !== "") {
      if (first === -1) first = i;
      last = i;
    }
  }
  if (first === -1) return false;
  if (ctx.dataIndex === first || ctx.dataIndex === last) return true;
  var span = last - first;
  if (span <= 8) return true;
  var step = Math.max(2, Math.round(span / 6));
  if (last - ctx.dataIndex < Math.ceil(step * 0.5)) return false;
  return (ctx.dataIndex - first) % step === 0;
}

function bizMilestoneRadius(isLong, radius) {
  if (!isLong) return radius;
  return function (ctx) {
    return bizIsMilestone(ctx) ? radius : 0;
  };
}

function bizMilestoneLabelDisplay(isLong) {
  if (!isLong) return 'auto';
  return function (ctx) {
    return bizIsMilestone(ctx) ? 'auto' : false;
  };
}

function bizAreaGradient(topColor, bottomColor) {
  return function (context) {
    var chart = context.chart;
    var area = chart.chartArea;
    if (!area) return topColor;
    var grad = chart.ctx.createLinearGradient(0, area.top, 0, area.bottom);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);
    return grad;
  };
}

function bizModernXAxis(isLong) {
  if (isLong) return bizLongXAxis();
  return {
    grid: { display: false, drawBorder: true, borderColor: "#E2E8F0" },
    ticks: {
      color: "#64748B",
      font: { size: 10 },
      padding: 4
    }
  };
}

function bizModernLegend() {
  return {
    display: false
  };
}

function bizModernTooltip(labelFn) {
  return {
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    titleColor: '#F8FAFC',
    bodyColor: '#F8FAFC',
    padding: 9,
    cornerRadius: 8,
    usePointStyle: true,
    boxWidth: 7,
    boxHeight: 7,
    callbacks: { label: labelFn }
  };
}

function drawPopChart(rankMonth, popData, houseData, id_name, max_val){
  var label = bizCleanLabels(rankMonth);
  var isLong = bizIsLongSeries(popData);

  var myChart = bizCreateChart(id_name, {
    type: 'line',
    plugins:[ChartDataLabels],    
    data:{
      labels: label,
      datasets:[{
        label: '인구',
        data: popData,        
        borderColor: "#162235",
        borderWidth: isLong ? 1.8 : 2.2,
        tension: 0.3,
        fill: true,
        backgroundColor: bizAreaGradient('rgba(22, 34, 53, 0.14)', 'rgba(22, 34, 53, 0.0)'),
        pointRadius: bizMilestoneRadius(isLong, 3.2),
        pointHoverRadius: 5,
        pointBackgroundColor: "#FFFFFF",
        pointBorderColor: "#162235",
        pointBorderWidth: 1.8,
        datalabels: {
          display: bizMilestoneLabelDisplay(isLong),
          color: '#162235',
          align: 'top',
          anchor: 'end',
          offset: 2,
          font: { size: 9.5, weight: '600' },
          formatter: function(value){
            return value == null ? null : (value / 10000).toFixed(1) + "만";
          }
        }
      },
      {
        label: '세대',
        data: houseData,        
        borderColor: "#0F766E",
        borderWidth: isLong ? 1.6 : 1.8,
        tension: 0.3,
        fill: false,
        backgroundColor: "#0F766E",
        pointRadius: bizMilestoneRadius(isLong, 2.8),
        pointHoverRadius: 4.5,
        pointBackgroundColor: "#FFFFFF",
        pointBorderColor: "#0F766E",
        pointBorderWidth: 1.6,
        datalabels: {
          display: bizMilestoneLabelDisplay(isLong),
          color: '#0F766E',
          align: 'top',
          anchor: 'end',
          offset: 2,
          font: { size: 9.5, weight: '600' },
          formatter: function(value){
            return value == null ? null : (value / 10000).toFixed(1) + "만";
          }
        }
      }],
    },
    options: {      
      responsive: true,      
      maintainAspectRatio: false,
      layout: { padding: { top: 6, right: 18, left: 18, bottom: 2 } },
      interaction: {
        mode: 'index',
        intersect: false,
      },
      scales:{
        x: bizModernXAxis(isLong),
        y:{
          display: false,          
          suggestedMax: max_val,
          grace: '18%'
        }
      },
      animation: { duration: 300 },
      plugins: {
        legend: bizModernLegend(),
        title: { display: false },
        tooltip: bizModernTooltip(function(ctx) {
          var v = ctx.parsed.y;
          if (v === null || v === undefined) return ctx.dataset.label + ": -";
          return " " + ctx.dataset.label + ": " + Number(v).toLocaleString() + (ctx.datasetIndex === 0 ? "명" : "세대");
        })
      }
    },
});
}
function drawSalesChart(rankMonth, salesData, rentData, id_name, max_val){
  var label = bizCleanLabels(rankMonth);
  var isLong = bizIsLongSeries(salesData);

  var myChart = bizCreateChart(id_name, {
    type: 'line',
    plugins:[ChartDataLabels],    
    data:{
      labels: label,
      datasets:[{
        label: '매매',
        data: salesData,        
        borderColor: "#162235",
        borderWidth: isLong ? 1.8 : 2.2,
        tension: 0.3,
        fill: true,
        backgroundColor: bizAreaGradient('rgba(22, 34, 53, 0.13)', 'rgba(22, 34, 53, 0.0)'),
        pointRadius: bizMilestoneRadius(isLong, 3.2),
        pointHoverRadius: 5,
        pointBackgroundColor: "#FFFFFF",
        pointBorderColor: "#162235",
        pointBorderWidth: 1.8,
        datalabels: {
          display: bizMilestoneLabelDisplay(isLong),
          color: '#162235',
          align: 'top',
          anchor: 'end',
          offset: 2,
          font: { size: 9.5, weight: '600' },
          formatter: function(value){
            return value == null ? null : Number(value).toFixed(2);
          }
        }
      },
      {
        label: '전세',
        data: rentData,        
        borderColor: "#0F766E",
        borderWidth: isLong ? 1.6 : 1.8,
        tension: 0.3,
        fill: false,
        backgroundColor: "#0F766E",
        pointRadius: bizMilestoneRadius(isLong, 2.8),
        pointHoverRadius: 4.5,
        pointBackgroundColor: "#FFFFFF",
        pointBorderColor: "#0F766E",
        pointBorderWidth: 1.6,
        datalabels: {
          display: bizMilestoneLabelDisplay(isLong),
          color: '#0F766E',
          align: 'top',
          anchor: 'end',
          offset: 2,
          font: { size: 9.5, weight: '600' },
          formatter: function(value){
            return value == null ? null : Number(value).toFixed(2);
          }
        }
      }
    ],
    },
    options: {      
      responsive: true,      
      maintainAspectRatio: false,
      layout: { padding: { top: 6, right: 18, left: 18, bottom: 2 } },
      interaction: {
        mode: 'index',
        intersect: false,
      },
      scales:{
        x: bizModernXAxis(isLong),
        y:{
          display: false,          
          suggestedMax: max_val,
          grace: '18%'
        }
      },
      animation: { duration: 300 },
      plugins: {
        legend: bizModernLegend(),
        title: { display: false },
        tooltip: bizModernTooltip(function(ctx) {
          var v = ctx.parsed.y;
          if (v === null || v === undefined) return ctx.dataset.label + ": -";
          return " " + ctx.dataset.label + ": " + Number(v).toFixed(2) + "억원";
        })
      }
    },
});
}

function drawDealChart(rankMonth, rankData, rankData2, id_name, max_val, avg10){
  var label = bizCleanLabels(rankMonth);
  var data = rankData;
  var isLong = bizIsLongSeries(rankData);

  var myChart = bizCreateChart(id_name, {    
    plugins:[ChartDataLabels],    
    data:{
      labels: label,
      datasets:[{
        type: 'line',
        label: '매매',
        data: data,        
        borderColor: "#162235",
        borderWidth: isLong ? 1.8 : 2.2,
        tension: 0.3,
        fill: false,
        pointRadius: bizMilestoneRadius(isLong, 3.2),
        pointHoverRadius: 5,
        pointBackgroundColor: "#FFFFFF",
        pointBorderColor: "#162235",
        pointBorderWidth: 1.8,
        backgroundColor: "#162235",
        order: 0,
        datalabels: {
          display: bizMilestoneLabelDisplay(isLong),
          color: '#162235',
          align: 'top',
          anchor: 'end',
          offset: 2,
          font: { size: 9.5, weight: '600' },
          formatter: function(value){
            return value == null ? null : Math.round(Number(value)).toLocaleString();
          }
        }
      },
      {
        label: '매매평균',
        type: 'line',
        data: avg10,        
        borderColor: "#94A3B8",
        borderWidth: 1.4,
        pointRadius: 0,
        borderDash: [4, 4],
        backgroundColor: "transparent",
        order: 1,
        datalabels: { display: false }
      },
      {
        label: '전월세',
        type: isLong ? 'line' : 'bar',
        data: rankData2,        
        borderColor: isLong ? "#0F766E" : "rgba(148, 163, 184, 0.45)",
        borderWidth: isLong ? 1.5 : 1,
        borderRadius: isLong ? 0 : 4,
        barPercentage: 0.58,
        tension: isLong ? 0.2 : 0,
        pointRadius: isLong ? bizMilestoneRadius(true, 2.6) : 0,
        pointBackgroundColor: "#FFFFFF",
        pointBorderColor: "#0F766E",
        pointBorderWidth: 1.5,
        pointHoverRadius: 4,
        backgroundColor: isLong ? "#0F766E" : "rgba(148, 163, 184, 0.26)",
        order: 2,
        datalabels: {
          display: bizMilestoneLabelDisplay(isLong),
          color: '#64748B',
          align: 'top',
          anchor: 'end',
          offset: 1,
          font: { size: 9, weight: '600' },
          formatter: function(value){
            return value == null ? null : Math.round(Number(value)).toLocaleString();
          }
        }
      }
    ],
    },
    options: {      
      responsive: true,      
      maintainAspectRatio: false,
      layout: { padding: { top: 6, right: 18, left: 18, bottom: 2 } },
      interaction: {
        mode: 'index',
        intersect: false,
      },
      scales:{
        x: bizModernXAxis(isLong),
        y:{
          display: false,          
          suggestedMax: max_val,
          grace: '12%'
        }
      },
      animation: { duration: 300 },
      plugins: {
        legend: bizModernLegend(),
        title: { display: false },
        tooltip: bizModernTooltip(function(ctx) {
          var v = ctx.parsed.y;
          if (v === null || v === undefined) return ctx.dataset.label + ": -";
          return " " + ctx.dataset.label + ": " + Math.round(Number(v)).toLocaleString() + "건";
        })
      }
    },
});
}

function drawRentChart(rankMonth, rankData, id_name, avg10){
  var label = rankMonth
  var data = rankData
  var isLong = bizIsLongSeries(rankData);

  function isAboveAvg(idx) {
    var v = data && data[idx];
    var a = avg10 && avg10[idx];
    if (v === null || v === undefined || v === "" || a === null || a === undefined || a === "") return false;
    return Number(v) >= Number(a);
  }

  var myChart = bizCreateChart(id_name, {
    plugins:[ChartDataLabels],
    data:{
      labels: isLong ? label : bizCleanLabels(label),
      datasets:[{
        type: 'bar',
        label: '전세가율',
        data: data,
        borderWidth: 0,
        borderSkipped: 'bottom',
        borderRadius: { topLeft: isLong ? 2 : 5, topRight: isLong ? 2 : 5, bottomLeft: 0, bottomRight: 0 },
        backgroundColor: function(ctx) {
          return isAboveAvg(ctx.dataIndex) ? 'rgba(15, 118, 110, 0.72)' : 'rgba(148, 163, 184, 0.45)';
        },
        hoverBackgroundColor: function(ctx) {
          return isAboveAvg(ctx.dataIndex) ? 'rgba(15, 118, 110, 0.92)' : 'rgba(100, 116, 139, 0.72)';
        },
        barPercentage: isLong ? 0.85 : 0.66,
        categoryPercentage: isLong ? 0.9 : 0.8,
        order: 1,
        datalabels: {
          display: isLong ? bizMilestoneLabelDisplay(true) : true,
          color: function(ctx) {
            return isAboveAvg(ctx.dataIndex) ? '#0F766E' : '#475569';
          },
          align: 'top',
          anchor: 'end',
          offset: 2,
          textAlign: 'center',
          font: {
            weight: '600',
            size: isLong ? 9.5 : 10,
          },
          formatter: function(value){
            return (value === null || value === undefined || value === "") ? null : Number(value).toFixed(1);
          }
        },
      },
      {
        type: 'line',
        label: '10년평균',
        data: avg10,
        borderColor: "#162235",
        fill: false,
        borderWidth: 1.5,
        pointRadius: 0,
        borderDash: [4, 3],
        order: 0,
        datalabels: {
          display: false
        }
      }
    ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { top: 18, left: 2, right: 2, bottom: 0 }
      },
      interaction: {
        mode: 'index',
        intersect: false,
      },
      scales:{
        x: bizModernXAxis(isLong),
        y:{
          display: false,
          suggestedMax: 95,
          suggestedMin: 0,
          ticks:{
            stepSize: 20,
          }
        }
      },
      animation: isLong ? { duration: 220 } : { duration: 300 },
      plugins: {
        legend: bizModernLegend(),
        title: {
          display: false,
        },
        tooltip: bizModernTooltip(function(ctx) {
          var v = ctx.parsed.y;
          if (v === null || v === undefined) return " " + ctx.dataset.label + ": -";
          return " " + ctx.dataset.label + ": " + Number(v).toFixed(1) + "%";
        })
      }
    },
});
}

function drawSupplyChart(rankMonth, rankData, rankData2, id_name, avg10, max_val){
  var label = rankMonth
  var data = rankData
  var data2 = rankData2

  function isOverProper(idx) {
    var v1 = Number((data && data[idx]) || 0);
    var v2 = Number((data2 && data2[idx]) || 0);
    var p = Number((avg10 && avg10[idx]) || 0);
    return p > 0 && (v1 + v2) > p;
  }

  function hasNewSupply(idx) {
    var v2 = data2 && data2[idx];
    return v2 !== null && v2 !== undefined && Number(v2) > 0;
  }

  var xAxisCfg = bizModernXAxis(false);
  xAxisCfg.stacked = true;

  var myChart = bizCreateChart(id_name, {
    plugins:[ChartDataLabels],
    data:{
      labels: label,
      datasets:[{
        type: 'bar',
        label: '입주',
        data: data,
        borderWidth: 0,
        borderSkipped: 'bottom',
        borderRadius: function(ctx) {
          return hasNewSupply(ctx.dataIndex)
            ? { topLeft: 0, topRight: 0, bottomLeft: 0, bottomRight: 0 }
            : { topLeft: 5, topRight: 5, bottomLeft: 0, bottomRight: 0 };
        },
        backgroundColor: function(ctx) {
          return isOverProper(ctx.dataIndex) ? 'rgba(225, 29, 72, 0.48)' : 'rgba(100, 116, 139, 0.42)';
        },
        hoverBackgroundColor: function(ctx) {
          return isOverProper(ctx.dataIndex) ? 'rgba(225, 29, 72, 0.72)' : 'rgba(71, 85, 105, 0.68)';
        },
        barPercentage: 0.66,
        categoryPercentage: 0.8,
        order: 1,
        datalabels: {
          display: true,
          color: function(ctx) {
            if (hasNewSupply(ctx.dataIndex)) return '#1E293B';
            return isOverProper(ctx.dataIndex) ? '#BE123C' : '#334155';
          },
          align: function(ctx) {
            return hasNewSupply(ctx.dataIndex) ? 'center' : 'top';
          },
          anchor: function(ctx) {
            return hasNewSupply(ctx.dataIndex) ? 'center' : 'end';
          },
          offset: function(ctx) {
            return hasNewSupply(ctx.dataIndex) ? 0 : 2;
          },
          textAlign: 'center',
          font: {
            weight: '600',
            size: 10,
          },
          formatter: function(value){
            if(value == null) return null;
            return Number(value).toLocaleString();
          }
        },
      },
      {
        type: 'bar',
        label: '분양',
        data: data2,
        borderWidth: 0,
        borderSkipped: 'bottom',
        borderRadius: { topLeft: 5, topRight: 5, bottomLeft: 0, bottomRight: 0 },
        backgroundColor: function(ctx) {
          return isOverProper(ctx.dataIndex) ? 'rgba(217, 119, 6, 0.58)' : 'rgba(15, 118, 110, 0.56)';
        },
        hoverBackgroundColor: function(ctx) {
          return isOverProper(ctx.dataIndex) ? 'rgba(217, 119, 6, 0.82)' : 'rgba(15, 118, 110, 0.82)';
        },
        barPercentage: 0.66,
        categoryPercentage: 0.8,
        order: 1,
        datalabels: {
          display: true,
          color: function(ctx) {
            return isOverProper(ctx.dataIndex) ? '#B45309' : '#0F766E';
          },
          align: 'top',
          anchor: 'end',
          offset: 2,
          textAlign: 'center',
          font: {
            weight: '600',
            size: 10,
          },
          formatter: function(value){
            if(value == null || Number(value) === 0){
              return null;
            }
            return Number(value).toLocaleString();
          }
        },
      },
      {
        type: 'line',
        label: '적정',
        data: avg10,
        borderColor: "#162235",
        fill: false,
        borderWidth: 1.5,
        pointRadius: 0,
        borderDash: [4, 3],
        order: 0,
        datalabels: {
          display: false
        }
      }
    ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { top: 18, left: 2, right: 2, bottom: 0 }
      },
      interaction: {
        mode: 'index',
        intersect: false,
      },
      scales:{
        y:{
          display: false,
          stacked: true,
          suggestedMax: max_val,
        },
        x: xAxisCfg
      },
      animation: { duration: 300 },
      plugins: {
        legend: bizModernLegend(),
        title: {
          display: false,
        },
        tooltip: bizModernTooltip(function(ctx) {
          var v = ctx.parsed.y;
          if (v === null || v === undefined) return " " + ctx.dataset.label + ": -";
          return " " + ctx.dataset.label + ": " + Number(v).toLocaleString() + "세대";
        })
      }
    },
});
}

function drawNonSalesChart(rankMonth, rankData, id_name){
  var label = rankMonth
  var data = rankData
  var isLong = bizIsLongSeries(rankData);

  function isIncreased(idx) {
    var v = data && data[idx];
    if (v === null || v === undefined || v === "") return false;
    var curr = Number(v);
    if (!(curr > 0)) return false;
    for (var j = idx - 1; j >= 0; j--) {
      var prev = data[j];
      if (prev !== null && prev !== undefined && prev !== "") {
        return curr > Number(prev);
      }
    }
    return false;
  }

  var myChart = bizCreateChart(id_name, {
    plugins:[ChartDataLabels],
    data:{
      labels: isLong ? label : bizCleanLabels(label),
      datasets:[{
        type: 'bar',
        label: '미분양',
        data: data,
        borderWidth: 0,
        borderSkipped: 'bottom',
        borderRadius: { topLeft: isLong ? 2 : 5, topRight: isLong ? 2 : 5, bottomLeft: 0, bottomRight: 0 },
        backgroundColor: function(ctx) {
          return isIncreased(ctx.dataIndex) ? 'rgba(225, 29, 72, 0.52)' : 'rgba(148, 163, 184, 0.45)';
        },
        hoverBackgroundColor: function(ctx) {
          return isIncreased(ctx.dataIndex) ? 'rgba(225, 29, 72, 0.76)' : 'rgba(100, 116, 139, 0.72)';
        },
        barPercentage: isLong ? 0.85 : 0.66,
        categoryPercentage: isLong ? 0.9 : 0.8,
        order: 0,
        datalabels: {
          display: isLong ? bizMilestoneLabelDisplay(true) : true,
          color: function(ctx) {
            return isIncreased(ctx.dataIndex) ? '#BE123C' : '#475569';
          },
          align: 'top',
          anchor: 'end',
          offset: 2,
          textAlign: 'center',
          font: {
            weight: '600',
            size: isLong ? 9.5 : 10,
          },
          formatter: function(value){
            if(value === null || value === undefined || value === "") return null;
            return Math.round(Number(value)).toLocaleString();
          }
        },
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { top: 18, left: 2, right: 2, bottom: 0 }
      },
      interaction: {
        mode: 'index',
        intersect: false,
      },
      scales:{
        x: bizModernXAxis(isLong),
        y:{
          display: false,
          suggestedMin: 0,
        }
      },
      animation: isLong ? { duration: 220 } : { duration: 300 },
      plugins: {
        legend: bizModernLegend(),
        title: {
          display: false,
        },
        tooltip: bizModernTooltip(function(ctx) {
          var v = ctx.parsed.y;
          if (v === null || v === undefined) return " 미분양: -";
          return " 미분양: " + Math.round(Number(v)).toLocaleString() + "세대";
        })
      }
    },
});
}

function drawPriceRateChart(dateArray, salesArray, rentArray){
  var label = dateArray
  var salesData = salesArray
  var rentData = rentArray
  var isLong = bizIsLongSeries(salesData);

  var xAxisCfg = bizModernXAxis(isLong);
  if (isLong && xAxisCfg.ticks) {
    xAxisCfg.ticks.maxTicksLimit = 8;
  }

  var allVals = [];
  if (Array.isArray(salesData)) allVals = allVals.concat(salesData);
  if (Array.isArray(rentData)) allVals = allVals.concat(rentData);
  var minVal = Infinity;
  var maxVal = -Infinity;
  for (var i = 0; i < allVals.length; i++) {
    var v = Number(allVals[i]);
    if (allVals[i] !== null && allVals[i] !== undefined && allVals[i] !== "" && Number.isFinite(v)) {
      if (v < minVal) minVal = v;
      if (v > maxVal) maxVal = v;
    }
  }
  var yMin = (minVal !== Infinity && minVal < 80) ? Math.floor((minVal - 2) / 10) * 10 : 80;
  var yMax = (maxVal !== -Infinity && maxVal > 120) ? Math.ceil((maxVal + 2) / 10) * 10 : 120;

  var priceRateChart = bizCreateChart("priceRateChart", {
    plugins:[ChartDataLabels],
    type: 'line',
    data:{
      labels: label,
      datasets:[
      {
        label: "매매",
        data: salesData,
        borderColor: "#162235",
        borderWidth: 2.2,
        tension: 0.28,
        fill: true,
        backgroundColor: bizAreaGradient('rgba(22, 34, 53, 0.12)', 'rgba(22, 34, 53, 0.0)'),
        pointRadius: bizMilestoneRadius(isLong, 3.2),
        pointBackgroundColor: "#FFFFFF",
        pointBorderColor: "#162235",
        pointBorderWidth: 1.8,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: "#162235",
        pointHoverBorderColor: "#FFFFFF",
        pointHoverBorderWidth: 2,
        datalabels: {
          display: bizMilestoneLabelDisplay(isLong),
          color: '#162235',
          align: 'top',
          anchor: 'end',
          offset: 3,
          textAlign: 'center',
          font: {
            size: 10,
            weight: '600',
          },
          formatter: function(value){
            return (value === null || value === undefined || value === "") ? null : Number(value).toFixed(1);
          }
        }
      },
      {
        label: "전세",
        data: rentData,
        borderColor: "#0F766E",
        borderWidth: 2,
        tension: 0.28,
        fill: false,
        pointRadius: bizMilestoneRadius(isLong, 3),
        pointBackgroundColor: "#FFFFFF",
        pointBorderColor: "#0F766E",
        pointBorderWidth: 1.8,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: "#0F766E",
        pointHoverBorderColor: "#FFFFFF",
        pointHoverBorderWidth: 2,
        datalabels: {
          display: bizMilestoneLabelDisplay(isLong),
          color: '#0F766E',
          align: 'bottom',
          anchor: 'start',
          offset: 3,
          textAlign: 'center',
          font: {
            size: 10,
            weight: '600',
          },
          formatter: function(value){
            return (value === null || value === undefined || value === "") ? null : Number(value).toFixed(1);
          }
        }
      }
    ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: { top: 18, right: 8, left: 4, bottom: 8 }
      },
      interaction: {
        mode: 'index',
        intersect: false,
      },
      stacked: false,
      scales:{
        y:{
          display: true,
          min: yMin,
          max: yMax,
          grid: {
            color: 'rgba(148, 163, 184, 0.16)',
            drawBorder: false
          },
          ticks:{
            color: '#64748B',
            font: { size: 10 },
            padding: 6,
            stepSize: 10,
          }
        },
        x: xAxisCfg,
      },
      animation: { duration: 300 },
      plugins: {
        legend: bizModernLegend(),
        title: {
          display: false,
        },
        tooltip: bizModernTooltip(function(ctx) {
          var v = ctx.parsed.y;
          if (v === null || v === undefined) return " " + ctx.dataset.label + ": -";
          return " " + ctx.dataset.label + ": " + Number(v).toFixed(1);
        })
      }
    },
});
}