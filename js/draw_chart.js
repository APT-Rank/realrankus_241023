/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-09: unify complex detail sections and fix chart loading animation / R2 cache architecture, immutable per-pyeong filter, area presets, and modal stability
 * - 2026-12-13: resolve chart/search bugs, guard CDN/SDK init, add local jQuery fallback and inline notices
 */
/*
 * [RealRankus 업데이트 이력 (2026-11-30 ~ 2026-12-09)]
 * - 2026-12-02: 단일 데이터셋 그라데이션 가격 차트 리디자인 및 Chart.js 3.9.1 업그레이드 / 2026년 12월 업데이트 반영 및 가격예측 모달·차트 애니메이션 개선 / 가격예측 모달 모바일 UI, LOOCV·1년 백테스트, 3D 뷰 초기화 및 차트 애니메이션 개선 / 차트 라벨 가림 수정
 * - 2026-12-09: 수평 점수 막대 차트 좌에서 우 전용 애니메이션 고정 및 모달 표시 후 지연 마운트 적용 / hidden.bs.modal 시 연결된 대기 캔버스 보호
 */
// 2026-10-25: The promoted /op service uses navy as its chart color; other pages keep the red default.
var SCORE_CHART_COLOR = window.location.pathname.indexOf('/op/') >= 0 ? '#293249' : '#e43b46';

// 2026-12-09: Chart.js 3.9.1 수평 막대 차트가 좌상단→우하단 확대 모션 없이 오직 좌→우(x)로만 확장되도록 고정
var HORIZONTAL_BAR_ANIMATIONS = {
  numbers: false,
  colors: false,
  x: {
    type: 'number',
    duration: 500,
    easing: 'easeOutQuart',
    from: function(ctx) {
      return ctx.chart && ctx.chart.scales && ctx.chart.scales.x
        ? ctx.chart.scales.x.getPixelForValue(0)
        : 0;
    }
  },
  y: false,
  height: false,
  base: false,
  width: false,
  borderWidth: false,
  borderRadius: false
};

var isBaseModalShown = false;
var pendingScoreCharts = new Map();

function ensureDetailChartSpinner(canvas) {
  if (!canvas || !canvas.closest) return null;
  var chartWrapper = canvas.closest('.detail-chart-loading');
  if (!chartWrapper) return null;
  if (!chartWrapper.querySelector('.detail-chart-spinner')) {
    var spinner = document.createElement('div');
    spinner.className = 'spinner-border spinner-border-sm text-secondary detail-chart-spinner';
    spinner.setAttribute('role', 'status');
    spinner.setAttribute('aria-label', '차트 로딩 중');
    chartWrapper.appendChild(spinner);
  }
  return chartWrapper;
}

function hasValidChartLayout(canvas) {
  if (!canvas || !canvas.isConnected) return false;
  var wrapper = canvas.closest ? (canvas.closest('.detail-chart-loading') || canvas.parentElement) : canvas.parentElement;
  var rect = (wrapper || canvas).getBoundingClientRect();
  if (!rect || rect.width < 40 || rect.height < 40) return false;
  if (typeof $ !== 'undefined' && !$(canvas).is(':visible')) return false;
  return true;
}

function showChartUnavailableNotice(canvas) {
  if (!canvas || !canvas.parentElement) return;
  var parent = canvas.parentElement;
  var chartWrapper = canvas.closest ? canvas.closest('.detail-chart-loading') : null;
  if (chartWrapper) {
    chartWrapper.classList.remove('is-chart-loading');
  }
  if (parent.querySelector('.chart-unavailable-notice')) return;
  var msg = (typeof window !== 'undefined' && window.LANG === 'en')
    ? 'Unable to load chart. Please refresh and try again.'
    : '차트를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.';
  var notice = document.createElement('div');
  notice.className = 'chart-unavailable-notice';
  notice.style.cssText = 'display:flex;align-items:center;justify-content:center;width:100%;min-height:90px;padding:12px;text-align:center;font-size:12px;color:#64748b;background:#f8fafc;border-radius:8px;';
  notice.textContent = msg;
  canvas.style.display = 'none';
  parent.appendChild(notice);
}

function instantiateScoreChart(canvas, config) {
  if (!canvas || !canvas.isConnected) return null;
  if (typeof Chart === 'undefined') {
    showChartUnavailableNotice(canvas);
    return null;
  }
  var existing = typeof Chart.getChart === 'function' ? Chart.getChart(canvas) : null;
  if (existing) {
    existing.destroy();
  }
  var chartWrapper = canvas.closest ? canvas.closest('.detail-chart-loading') : null;
  if (chartWrapper) {
    chartWrapper.classList.remove('is-chart-loading');
  }
  var ctx = canvas.getContext('2d');
  return new Chart(ctx, config);
}

function flushPendingScoreCharts() {
  if (!pendingScoreCharts.size) return;
  pendingScoreCharts.forEach(function(config, canvas) {
    if (!canvas || !canvas.isConnected) {
      pendingScoreCharts.delete(canvas);
      return;
    }
    if (!hasValidChartLayout(canvas)) return;
    pendingScoreCharts.delete(canvas);
    instantiateScoreChart(canvas, config);
  });
}

function mountHorizontalScoreChart(canvas, config) {
  if (!canvas || typeof Chart === 'undefined') return null;
  var chartWrapper = ensureDetailChartSpinner(canvas);
  var baseModal = document.getElementById('baseModal');
  var inBaseModal = !!(baseModal && baseModal.contains(canvas));

  if (inBaseModal) {
    if (chartWrapper) {
      chartWrapper.classList.add('is-chart-loading');
    }
    var existing = typeof Chart.getChart === 'function' ? Chart.getChart(canvas) : null;
    if (existing) {
      existing.destroy();
    }
    pendingScoreCharts.set(canvas, config);

    if (isBaseModalShown && hasValidChartLayout(canvas)) {
      window.requestAnimationFrame(function() {
        if (!canvas.isConnected || !pendingScoreCharts.has(canvas)) return;
        if (!hasValidChartLayout(canvas)) return;
        pendingScoreCharts.delete(canvas);
        instantiateScoreChart(canvas, config);
      });
      return null;
    }

    // 안전장치: shown.bs.modal 이벤트를 놓친 경우에도 레이아웃 확정 시 렌더링
    window.setTimeout(function() {
      if (!canvas.isConnected || !pendingScoreCharts.has(canvas)) return;
      if (baseModal && baseModal.classList.contains('show') && hasValidChartLayout(canvas)) {
        isBaseModalShown = true;
        pendingScoreCharts.delete(canvas);
        instantiateScoreChart(canvas, config);
      }
    }, 450);
    return null;
  }

  return instantiateScoreChart(canvas, config);
}

function drawRoundedScoreTrack(ctx, x, y, width, height) {
  var radius = Math.min(height / 2, 5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  ctx.fill();
}

// 수정일: 2026-12-09 — 모달 표시 및 레이아웃 확정 후 상세 그래프의 로딩 표시를 닫습니다.
var detailChartLoadingPlugin = {
  id: 'detailChartLoading',
  beforeInit: function(chart) {
    ensureDetailChartSpinner(chart.canvas);
  },
  afterRender: function(chart) {
    var chartWrapper = chart.canvas.closest('.detail-chart-loading');
    if (!chartWrapper) return;
    if ((chart.width || 0) < 40 || (chart.height || 0) < 40) return;
    if (typeof $ !== 'undefined' && !$(chartWrapper).is(':visible')) return;
    var baseModal = document.getElementById('baseModal');
    if (baseModal && baseModal.contains(chart.canvas)) {
      if (!isBaseModalShown && !baseModal.classList.contains('show')) return;
      if (typeof $ !== 'undefined' && !$(baseModal).is(':visible')) return;
    }
    chartWrapper.classList.remove('is-chart-loading');
  }
};

// 수정일: 2026-12-09 — 모달 표시 후 대기 중인 수평 막대 차트를 최종 크기로 마운트하고 기존 차트를 재측정합니다.
function refreshDetailChartsWhenModalShown() {
  if (typeof Chart === 'undefined') return;
  var baseModal = document.getElementById('baseModal');
  if (!baseModal) return;

  var chartInstances = Chart.instances || {};
  Object.keys(chartInstances).forEach(function(instanceId) {
    var chart = chartInstances[instanceId];
    if (!chart.canvas || !baseModal.contains(chart.canvas)) return;
    if (!chart.canvas.closest('.detail-chart-loading') || !$(chart.canvas).is(':visible')) return;
    chart.resize();
    chart.update('none');
  });

  // 기존 차트 리사이즈 이후 대기 중인 수평 막대 차트를 마운트해 좌→우 1회 애니메이션을 보존합니다.
  flushPendingScoreCharts();

  window.requestAnimationFrame(function() {
    var currentInstances = Chart.instances || {};
    var currentCanvases = new Set(Object.keys(currentInstances).map(function(instanceId) {
      return currentInstances[instanceId].canvas;
    }));
    baseModal.querySelectorAll('.detail-chart-loading.is-chart-loading').forEach(function(chartWrapper) {
      var canvas = chartWrapper.querySelector('canvas');
      if (canvas && pendingScoreCharts.has(canvas)) return;
      if (!canvas || !currentCanvases.has(canvas)) chartWrapper.classList.remove('is-chart-loading');
    });
  });
}

$(function() {
  if (typeof Chart !== 'undefined') {
    // 2026-12-02: 모든 Chart.js 차트 기본 폰트를 Noto Sans KR로 통일
    if (Chart.defaults && Chart.defaults.font) {
      Chart.defaults.font.family = "'Noto Sans KR', 'Pretendard Variable', 'Spoqa Han Sans Neo', -apple-system, BlinkMacSystemFont, sans-serif";
    }
    if (typeof Chart.register === 'function') {
      Chart.register(detailChartLoadingPlugin);
    }
  }
  $('#baseModal')
    .on('show.bs.modal', function() {
      isBaseModalShown = false;
    })
    .on('shown.bs.modal', function() {
      isBaseModalShown = true;
      refreshDetailChartsWhenModalShown();
    })
    .on('hidden.bs.modal', function() {
      isBaseModalShown = false;
      pendingScoreCharts.forEach(function(_cfg, canvas) {
        if (!canvas || !canvas.isConnected) {
          pendingScoreCharts.delete(canvas);
        }
      });
    })
    .on('shown.bs.collapse shown.bs.tab', refreshDetailChartsWhenModalShown);
});

var scoreBarStylePlugin = {
  id: 'scoreBarStyle',
  beforeDatasetsDraw: function(chart) {
    var chartArea = chart.chartArea;
    var xScale = chart.scales.x;
    var firstDataset = chart.getDatasetMeta(0);
    if (!chartArea || !xScale || !firstDataset) return;

    var ctx = chart.ctx;
    var trackStart = xScale.getPixelForValue(0);
    var trackEnd = xScale.getPixelForValue(100);
    ctx.save();
    ctx.fillStyle = '#edf0f3';
    firstDataset.data.forEach(function(bar) {
      var props = bar.getProps ? bar.getProps(['y', 'height'], true) : bar;
      var height = props.height || 9;
      drawRoundedScoreTrack(ctx, trackStart, props.y - height / 2, trackEnd - trackStart, height);
    });
    ctx.restore();
  },
  afterDatasetsDraw: function(chart) {
    var chartArea = chart.chartArea;
    var xScale = chart.scales.x;
    if (!chartArea || !xScale) return;

    var ctx = chart.ctx;
    ctx.save();
    ctx.fillStyle = '#fff';
    [20, 40, 60, 80].forEach(function(tickValue) {
      var tickX = xScale.getPixelForValue(tickValue);
      chart.data.datasets.forEach(function(dataset, datasetIndex) {
        var meta = chart.getDatasetMeta(datasetIndex);
        meta.data.forEach(function(bar) {
          var props = bar.getProps ? bar.getProps(['y', 'height'], true) : bar;
          var height = props.height || 9;
          ctx.fillRect(Math.round(tickX), props.y - height / 2, 1, height);
        });
      });
    });

    chart.data.datasets.forEach(function(dataset, datasetIndex) {
      var meta = chart.getDatasetMeta(datasetIndex);
      meta.data.forEach(function(bar, index) {
        var props = bar.getProps ? bar.getProps(['y', 'height'], true) : bar;
        var height = props.height || 9;
        var labelY = props.y - height / 2 - 5;
        var value = Number(dataset.data[index]);

        ctx.font = '600 12px "Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
        ctx.fillStyle = '#354052';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(normalizeScoreLabel(chart.data.labels[index]), chartArea.left, labelY);

        if (!isFinite(value)) return;
        ctx.font = '700 12px "Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
        ctx.fillStyle = '#273247';
        ctx.textAlign = 'right';
        ctx.fillText(value.toFixed(2), chartArea.right, labelY);
      });
    });
    ctx.restore();
  }
};

function normalizeScoreLabel(label) {
  return String(label).replace(/총점/g, '').trim();
}

function drawChart(aptValue, livingScore, transportScore, infraScore, eduScore, barColor, categoryOrder){
    /*
    var label = ["총점", "주거", "교통", "인프라", "교육"]
    var data = [aptValue, livingScore, transportScore, infraScore, eduScore]    

    if(isNaN(transportScore) || transportScore == 0){
      label = ["총점", "주거", "인프라", "교육"]
      data = [aptValue, livingScore, infraScore, eduScore]        
    }
    if(eduScore == "region"){
      label = ["총점", "공급필요", "인구수", "일자리수"]
      data = [aptValue, livingScore, transportScore, infraScore]        
    }
    */
    var label = (typeof isEn !== 'undefined' && isEn) ? ["Living", "Transport", "Infra", "Education"] : ["주거", "교통", "인프라", "교육"]
    var data = [livingScore, transportScore, infraScore, eduScore]    

    if(isNaN(transportScore) || transportScore == 0){
      label = (typeof isEn !== 'undefined' && isEn) ? ["Living", "Infra", "Education"] : ["주거", "인프라", "교육"]
      data = [livingScore, infraScore, eduScore]        
    }
    if(eduScore == "region"){
      label = (typeof isEn !== 'undefined' && isEn) ? ["Supply", "Population", "Jobs"] : ["공급필요", "인구수", "일자리수"]
      data = [livingScore, transportScore, infraScore]        
    }

    // 2026-10-25: Optional order and color arguments let OP match its reference sequence without changing chart styling.
    if(Array.isArray(categoryOrder) && eduScore !== "region"){
      var scoreByCategory = { "주거": livingScore, "교통": transportScore, "인프라": infraScore, "교육": eduScore };
      var categoryNames = categoryOrder.filter(function (name) {
        return name !== "교통" || (!isNaN(transportScore) && Number(transportScore) !== 0);
      });
      label = categoryNames.map(function (name) {
        if (typeof isEn !== 'undefined' && isEn) {
          return { "주거": "Living", "교통": "Transport", "인프라": "Infra", "교육": "Education" }[name] || name;
        }
        return name;
      });
      data = categoryNames.map(function (name) { return scoreByCategory[name]; });
    }

    var canvas = document.getElementById("valueChart");
    if (!canvas) return;
    mountHorizontalScoreChart(canvas, {
      type: 'bar',
      plugins:[scoreBarStylePlugin],
      data: {          
        labels: label,
        datasets: [{                
          data: data,
          backgroundColor: barColor || SCORE_CHART_COLOR,
          borderRadius: 999,
          borderSkipped: false,
          borderColor: [
              'rgba(255,99,132, 0)',
              'rgba(54, 162, 235, 0)',
          ],                
          barThickness: 9,            
        }]
      },
      options: {
        indexAxis: 'y',
        maintainAspectRatio: false,
        events: [],
        layout: { padding: { top: 14 } },
        plugins: {
          legend: { display: false },
          tooltip: { enabled: false },
          datalabels: { display: false }
        },
        animations: HORIZONTAL_BAR_ANIMATIONS,
        transitions: {
          resize: { animation: { duration: 0 } }
        },
        scales: {
          x: {
            type: 'linear',
            position: 'bottom',
            min: 0,
            max: 100,
            ticks: {
              stepSize: 20,
              color: '#8993a2',
              padding: 6,
              font: { size: 10 }
            },
            grid: { display: false, drawBorder: false, drawTicks: false }
          },
          y: {
            display: false,
            grid: { display: false },
            ticks: { display: false }
          }
        }
      }
    });
}

// 2026-10-25: Removed the unused legacy drawChart_op; OP calls drawChart with an explicit category order.
// 2026-10-25: Allow OP detail charts to specify navy for the score series and gray for the regional average.
function drawSubChart(score, avgScore, label1, label2, color1, color2, className, scoreColor){
  var element = document.getElementById(className);
  if (!element) return;

  var data = [score, avgScore];
  mountHorizontalScoreChart(element, {
    type: 'bar',
    plugins: [scoreBarStylePlugin],
    data: {
      labels: [normalizeScoreLabel(label1), normalizeScoreLabel(label2)],
      datasets: [{
        data: data,
        backgroundColor: [scoreColor || SCORE_CHART_COLOR, color2],
        borderRadius: 999,
        borderSkipped: false,
        barThickness: 9
      }]
    },
    options: {
      indexAxis: 'y',
      maintainAspectRatio: false,
      events: [],
      layout: { padding: { top: 14 } },
      plugins: {
        legend: { display: false },
        tooltip: { enabled: false },
        datalabels: { display: false }
      },
      animations: HORIZONTAL_BAR_ANIMATIONS,
      transitions: {
        resize: { animation: { duration: 0 } }
      },
      scales: {
        x: {
          type: 'linear',
          position: 'bottom',
          min: 0,
          max: 100,
          ticks: {
            stepSize: 20,
            color: '#8993a2',
            padding: 6,
            font: { size: 10 }
          },
          grid: { display: false, drawBorder: false, drawTicks: false }
        },
        y: {
          display: false,
          grid: { display: false },
          ticks: { display: false }
        }
      }
    }
  });
}

function drawSimulSubChart(score, avgScore, label1, label2, color1, color2, className){
  var element = document.getElementById(className);
  if (!element) return;
  var ctx = element.getContext('2d');
  var color = 'white'
  var align = 'start'
  var data = [score, avgScore]

  var colorArray = []
  var alignArray = []
  for (var i = 0; i < data.length ; i++){
    if(data[i] < 85){
      colorArray.push('black')
      alignArray.push('end')
    }
    else{
      colorArray.push('white')
      alignArray.push('start')
    }
  }

  var myChart = new Chart(ctx, {
    type: 'bar',
    plugins:[ChartDataLabels],
    data: {          
      labels: [label1, label2],
      datasets: [{                
        data: data,
        borderColor:[
          color1,
          color2
        ],
        borderWidth:[
          '2',
          '2',
        ],
        backgroundColor: [
            color1,
            color2,
        ],        
        barThickness: 20,            
      }]
    },
    options: {
      indexAxis: 'y',
      maintainAspectRatio: false,        
      plugins:{
        legend:{
          display: false
        },            
        datalabels: {
          display: true,
          color: colorArray,
          align: alignArray,
          anchor: 'end',              
          offset: 2,
          textAlign: 'center',
          font: {
            weight: 'bold'
          },              
        },                      
      },
      animations: HORIZONTAL_BAR_ANIMATIONS,
      scales: {
        x:{
          type: 'linear',
          min: 0,
          max: 100,
        },
        myScale: {              
          position: 'left', // `axis` is determined by the position as `'y'`
        }
      }          
    }
});
}

function drawRankChart(rankMonth, rankData, totalRank){
  var canvas = document.getElementById("rankChart");
  if (!canvas) return;
  if (typeof Chart === 'undefined') {
    showChartUnavailableNotice(canvas);
    return;
  }
  var label = rankMonth
  var data = rankData
  var align_number = 'start'  

  if(rankData[rankData.length-2] > totalRank/3){    
    align_number = 'top'
  }
  else{
    align_number = 'start'
  }

  var ctx = canvas.getContext('2d');
  var myChart = new Chart(ctx, {
    type: 'line',    
    plugins:[ChartDataLabels],    
    data:{
      labels: label,
      datasets:[{
        data: data,        
        borderColor: "#ff3d38",
        borderWidth: 1,
        pointRadius: 1.7,
        backgroundColor: "#ff3d38"
      }],
    },
    options: {     
      responsive: true,      
      maintainAspectRatio: false,
      scales:{
        y:{
          display: false,
          //reverse: false,            
          suggestedMax: totalRank,
          suggestedMin: 0,
          ticks:{            
            stepSize: 1,            
          }
        },
        x: {
          ticks: {                
              maxRotation: 45,
              minRotation: 45,
              font: {
                size: 10
              }
          }
      } 
      },
      animation: {            
        y:{
          from: 1
        }
      },
      plugins: {
        tooltip: {
          callbacks: {
            label: function(context) {              
              return setGrade(context['raw']);
            }
          }
        },
        legend: {
          display: false,
        },
        title: {
          display: false,          
        },
        datalabels: {
          display: 'show',
          color: 'black',
          align: 'top',
          anchor: 'start',
          padding: 6,
          textAlign: 'center',
          font: {
              weight: 'bold',
              size: 12
          },
          formatter: function(value, context) {
            return setGrade(value)
          }
        }
      }
    },
});
}

function drawRankChart_op(rankMonth, rankData, totalRank){
  var canvas = document.getElementById("rankChart");
  if (!canvas) return;
  if (typeof Chart === 'undefined') {
    showChartUnavailableNotice(canvas);
    return;
  }
  var label = rankMonth
  var data = rankData
  var align_number = 'start'  

  if(rankData[rankData.length-2] > totalRank/3){    
    align_number = 'top'
  }
  else{
    align_number = 'start'
  }

  var ctx = canvas.getContext('2d');
  var myChart = new Chart(ctx, {
    type: 'line',
    plugins:[ChartDataLabels],    
    data:{
      labels: label,
      datasets:[{
        data: data,        
        borderColor: "#293249",
        borderWidth: 1,
        pointRadius: 1.7,
        backgroundColor: "#293249"
      }],
    },

    options: {      
      responsive: true,      
      maintainAspectRatio: false,
      scales:{
        y:{
          display: false,
          reverse: true,            
          suggestedMax: totalRank,
          suggestedMin: 1,
          ticks:{            
            stepSize: 1,            
          }
        },
        x: {
          ticks: {                
              maxRotation: 0,
              font: {
                size: 10
              }
          }
      } 
      },
      animation: {            
        y:{
          from: 1
        }
      },
      plugins: {
        legend: {
          display: false,
        },
        title: {
          display: false,          
        },
        datalabels: {
          display: 'auto',       
          color: 'black',
          align: align_number,
          anchor: 'start',
          padding: 6,
          textAlign: 'center',          
          font: {
            weight: 'bold'
          },              
        }
      }
    },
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
        label: (window.LANG === 'en' || sessionStorage.getItem('LANG') === 'en') ? "Sales Index" : "매매지수",
        data: salesData,        
        borderColor: "#ff3d38",
        borderWidth: 1,
        backgroundColor: "#ff3d38",
        pointRadius: 1
      },
      {
        label: (window.LANG === 'en' || sessionStorage.getItem('LANG') === 'en') ? "Rent Index" : "전세지수",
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

var chartView = [];

// 2026-12-02: 매매가변동 차트용 포인트 컬러 기반 그라디언트 팔레트
function getPriceChartPalette() {
  var isNavy = SCORE_CHART_COLOR && SCORE_CHART_COLOR.toLowerCase() === '#293249';
  if (isNavy) {
    return {
      lineStops: ['#64748b', '#293249', '#141b2d'],
      fillStops: ['rgba(41, 50, 73, 0.24)', 'rgba(41, 50, 73, 0.07)', 'rgba(41, 50, 73, 0.0)'],
      accent: '#293249',
      accentDark: '#141b2d',
      accentSoft: 'rgba(41, 50, 73, 0.14)',
      low: '#2563eb',
      crosshair: 'rgba(41, 50, 73, 0.32)'
    };
  }
  return {
    lineStops: ['#ff7a80', '#e43b46', '#c81e2b'],
    fillStops: ['rgba(228, 59, 70, 0.24)', 'rgba(228, 59, 70, 0.07)', 'rgba(228, 59, 70, 0.0)'],
    accent: '#e43b46',
    accentDark: '#c81e2b',
    accentSoft: 'rgba(228, 59, 70, 0.14)',
    low: '#2563eb',
    crosshair: 'rgba(228, 59, 70, 0.34)'
  };
}

// 2026-12-02: 매매가변동 차트 라벨 텍스트 포맷 (한/영 대응)
function formatPriceChartLabelValue(val) {
  var num = Number(val);
  if (!isFinite(num)) return '';
  if (typeof isEn !== 'undefined' && isEn) {
    return Math.round(num).toLocaleString();
  }
  return num.toFixed(1);
}

// 2026-12-02: 단일 데이터셋 활성 구간 내 최고/최저/최신/시작 + 변곡점·균등 분할 지점 자동 선정 (픽셀 충돌 방지)
function computePriceChartLabelMeta(dataArr, chart, activeStart, activeEnd) {
  var xScale = chart && chart.scales ? chart.scales.x : null;
  var yScale = chart && chart.scales ? chart.scales.y : null;
  var hasPixels = !!(xScale && yScale && chart.chartArea && chart.chartArea.right > chart.chartArea.left);
  var visibleMinIdx = hasPixels && isFinite(xScale.min) ? Math.floor(xScale.min) : -Infinity;
  var visibleMaxIdx = hasPixels && isFinite(xScale.max) ? Math.ceil(xScale.max) : Infinity;

  var rangeMin = isFinite(activeStart) ? Math.max(activeStart, visibleMinIdx) : visibleMinIdx;
  var rangeMax = isFinite(activeEnd) ? Math.min(activeEnd, visibleMaxIdx) : visibleMaxIdx;

  var valid = [];
  if (Array.isArray(dataArr)) {
    for (var i = 0; i < dataArr.length; i++) {
      if (i < rangeMin || i > rangeMax) continue;
      var raw = dataArr[i];
      if (raw === null || raw === undefined || raw === '') continue;
      var num = Number(raw);
      if (isFinite(num) && num > 0) {
        var text = formatPriceChartLabelValue(num);
        var px = hasPixels ? xScale.getPixelForValue(i) : i * 24;
        var py = hasPixels ? yScale.getPixelForValue(num) : num;
        var estW = Math.max(28, text.length * 6.4 + 10);
        valid.push({ idx: i, val: num, px: px, py: py, w: estW });
      }
    }
  }

  var meta = {
    visible: {},
    roles: {},
    maxIdx: -1,
    minIdx: -1,
    lastIdx: -1,
    firstIdx: -1
  };
  if (valid.length === 0) return meta;

  var first = valid[0];
  var last = valid[valid.length - 1];
  var maxPt = first;
  var minPt = first;

  for (var j = 0; j < valid.length; j++) {
    if (valid[j].val >= maxPt.val) maxPt = valid[j];
    if (valid[j].val <= minPt.val) minPt = valid[j];
  }

  meta.firstIdx = first.idx;
  meta.lastIdx = last.idx;
  meta.maxIdx = maxPt.idx;
  meta.minIdx = minPt.idx;

  var validByIdx = {};
  for (var vi = 0; vi < valid.length; vi++) {
    validByIdx[valid[vi].idx] = valid[vi];
  }

  var selected = [];
  var chartWidth = hasPixels ? (chart.chartArea.right - chart.chartArea.left) : 340;
  var maxLabelsByWidth = Math.max(4, Math.min(12, Math.floor(chartWidth / 42)));
  var targetCount = Math.min(maxLabelsByWidth, Math.max(4, valid.length));
  var minLabelYGap = 17;
  var minLabelXPad = 7;

  function collidesWithSelected(pt) {
    for (var k = 0; k < selected.length; k++) {
      var other = selected[k];
      var minXDist = (pt.w + other.w) / 2 + minLabelXPad;
      if (Math.abs(pt.px - other.px) < minXDist && Math.abs(pt.py - other.py) < minLabelYGap) {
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

  // 1순위: 최신, 최고가, 최저가, 시작점
  addPoint(last.idx, 'last');
  addPoint(maxPt.idx, 'max');
  addPoint(minPt.idx, 'min');
  addPoint(first.idx, 'first');

  // 2순위: 국소 변곡점(봉우리/골짜기) — 변화 폭이 큰 순서대로 우선 배치
  var extrema = [];
  for (var m = 1; m < valid.length - 1; m++) {
    var prev = valid[m - 1].val;
    var curr = valid[m].val;
    var next = valid[m + 1].val;
    var isPeak = curr >= prev && curr >= next && (curr > prev || curr > next);
    var isValley = curr <= prev && curr <= next && (curr < prev || curr < next);
    if (isPeak || isValley) {
      var prominence = Math.abs(curr - (prev + next) / 2);
      extrema.push({ idx: valid[m].idx, prominence: prominence });
    }
  }
  extrema.sort(function(a, b) { return b.prominence - a.prominence; });
  for (var e = 0; e < extrema.length && selected.length < targetCount; e++) {
    addPoint(extrema[e].idx, 'mid');
  }

  // 3순위: 픽셀 기준으로 가장 넓은 빈 구간의 지점을 채워 겹침 없이 균형 있게 보강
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

// 2026-12-02: 확대/축소 상태에 따라 차트 우상단 초기화 버튼 노출 제어
function syncPriceChartZoomResetBtn(chart) {
  if (!chart || !chart.canvas) return;
  var wrapper = chart.canvas.closest('.priceGraph');
  if (!wrapper) return;
  var btn = wrapper.querySelector('.priceZoomResetBtn');
  if (!btn) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'priceZoomResetBtn';
    btn.title = '확대 초기화';
    btn.innerHTML = "<i class='fa-solid fa-rotate-left'></i>";
    btn.addEventListener('click', function(ev) {
      ev.stopPropagation();
      if (typeof chart.resetZoom === 'function') {
        chart.resetZoom();
      }
      btn.classList.remove('is-visible');
    });
    wrapper.appendChild(btn);
  }
  var zoomed = typeof chart.isZoomedOrPanned === 'function' ? chart.isZoomedOrPanned() : false;
  btn.classList.toggle('is-visible', !!zoomed);
}

// 2026-12-02: 매매가변동 차트 Y축 동적 범위 계산 (0원 제외, 상단 라벨 여백 확보)
function computePriceChartYBounds(dataArr, fallbackMax) {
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

// 2026-12-02: 단일 데이터셋 전용 경량 플러그인 (선택 구간 클립 그라디언트 채우기 + 크로스헤어 + 픽셀 라벨)
var priceChartEnhancerPlugin = {
  id: 'priceChartEnhancer',
  beforeUpdate: function(chart) {
    var ds = chart.data && chart.data.datasets ? chart.data.datasets[0] : null;
    if (!ds) return;
    var bounds = computePriceChartYBounds(ds.data, chart.$fallbackMax || 10);
    if (chart.options && chart.options.scales && chart.options.scales.y) {
      chart.options.scales.y.min = bounds.min;
      chart.options.scales.y.max = bounds.max;
    }
  },
  afterLayout: function(chart) {
    var ds = chart.data && chart.data.datasets ? chart.data.datasets[0] : null;
    if (!ds) return;
    var range = chart.$activeRange || { start: 0, end: ds.data.length - 1 };
    chart.$priceLabelMeta = computePriceChartLabelMeta(ds.data, chart, range.start, range.end);
  },
  beforeDatasetsDraw: function(chart) {
    var ds = chart.data && chart.data.datasets ? chart.data.datasets[0] : null;
    if (!ds) return;
    var range = chart.$activeRange || { start: 0, end: ds.data.length - 1 };
    chart.$priceLabelMeta = computePriceChartLabelMeta(ds.data, chart, range.start, range.end);

    // 선택 구간(activeRange)에만 세로 페이드 에어리어 그라디언트를 1회 클립 드로잉
    var chartArea = chart.chartArea;
    var xScale = chart.scales && chart.scales.x;
    var meta = chart.getDatasetMeta(0);
    if (!chartArea || !xScale || !meta || !meta.data || meta.data.length === 0) return;

    var xStart = xScale.getPixelForValue(range.start);
    var xEnd = xScale.getPixelForValue(range.end);
    var clipLeft = Math.max(chartArea.left, Math.min(xStart, xEnd));
    var clipRight = Math.min(chartArea.right, Math.max(xStart, xEnd));
    if (clipRight <= clipLeft) return;

    var pts = meta.data;
    var validPts = [];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      if (!p || p.skip || !isFinite(p.x) || !isFinite(p.y)) continue;
      validPts.push(p);
    }
    if (validPts.length < 2) return;

    var ctx = chart.ctx;
    var palette = getPriceChartPalette();
    var fillGrad = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    fillGrad.addColorStop(0, palette.fillStops[0]);
    fillGrad.addColorStop(0.62, palette.fillStops[1]);
    fillGrad.addColorStop(1, palette.fillStops[2]);

    ctx.save();
    ctx.beginPath();
    ctx.rect(clipLeft, chartArea.top, clipRight - clipLeft, chartArea.bottom - chartArea.top);
    ctx.clip();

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
  afterDatasetsDraw: function(chart) {
    var tooltip = chart.tooltip;
    if (!tooltip || !tooltip._active || tooltip._active.length === 0) return;
    var activePoint = tooltip._active[0];
    if (!activePoint || !activePoint.element) return;

    var ctx = chart.ctx;
    var chartArea = chart.chartArea;
    if (!chartArea) return;
    var palette = getPriceChartPalette();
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

// 2026-12-02: 단일 데이터셋 초경량 매매가변동 차트 생성 (1회 드로잉)
function drawPriceChartSingle(duration, fullSeries, sIdx, eIdx, id_name, priceMax, n) {
  var canvas = document.getElementById(id_name);
  if (!canvas) return;
  if (typeof Chart === 'undefined') {
    showChartUnavailableNotice(canvas);
    return;
  }
  var ctx = canvas.getContext('2d');

  if (typeof Chart.getChart === 'function') {
    var existing = Chart.getChart(canvas);
    if (existing) existing.destroy();
  } else if (chartView[n] && typeof chartView[n].destroy === 'function') {
    chartView[n].destroy();
  }

  var palette = getPriceChartPalette();
  var inactiveLineColor = 'rgba(148, 163, 184, 0.55)';
  var initBounds = computePriceChartYBounds(fullSeries, priceMax);

  var pluginsList = [ChartDataLabels, priceChartEnhancerPlugin];
  if (typeof ChartZoom !== 'undefined') {
    pluginsList.push(ChartZoom);
  }
  if (typeof detailChartLoadingPlugin !== 'undefined') {
    pluginsList.push(detailChartLoadingPlugin);
  }

  chartView[n] = new Chart(ctx, {
    type: 'line',
    plugins: pluginsList,
    data: {
      labels: duration,
      datasets: [
        {
          data: fullSeries,
          borderColor: function(context) {
            var chart = context.chart;
            var area = chart.chartArea;
            var xScale = chart.scales && chart.scales.x;
            if (!area || !xScale || area.right <= area.left) return palette.accent;

            var range = chart.$activeRange || { start: 0, end: fullSeries.length - 1 };
            var width = area.right - area.left;
            var xStart = xScale.getPixelForValue(range.start);
            var xEnd = xScale.getPixelForValue(range.end);
            if (!isFinite(xStart) || !isFinite(xEnd) || !isFinite(width) || width <= 0) {
              return palette.accent;
            }
            var rStart = Math.max(0, Math.min(1, (xStart - area.left) / width));
            var rEnd = Math.max(rStart, Math.min(1, (xEnd - area.left) / width));
            if (!isFinite(rStart) || !isFinite(rEnd)) {
              return palette.accent;
            }

            var grad = chart.ctx.createLinearGradient(area.left, 0, area.right, 0);
            if (rStart > 0.001) {
              grad.addColorStop(0, inactiveLineColor);
              grad.addColorStop(Math.max(0, rStart - 0.0005), inactiveLineColor);
            }
            if (rEnd > rStart + 0.0005) {
              grad.addColorStop(rStart, palette.lineStops[0]);
              grad.addColorStop(rStart + (rEnd - rStart) * 0.55, palette.lineStops[1]);
              grad.addColorStop(rEnd, palette.lineStops[2]);
            } else {
              grad.addColorStop(rStart, palette.accent);
            }
            if (rEnd < 0.999) {
              grad.addColorStop(Math.min(1, rEnd + 0.0005), inactiveLineColor);
              grad.addColorStop(1, inactiveLineColor);
            }
            return grad;
          },
          backgroundColor: 'transparent',
          borderWidth: 2.1,
          fill: false,
          tension: 0.35,
          cubicInterpolationMode: 'monotone',
          spanGaps: true,
          pointRadius: function(context) {
            var meta = context.chart.$priceLabelMeta;
            if (!meta) return 0;
            var role = meta.roles[context.dataIndex];
            if (role === 'last') return 3.6;
            if (role === 'max' || role === 'min') return 3.0;
            return meta.visible[context.dataIndex] ? 2.0 : 0;
          },
          pointBackgroundColor: function(context) {
            var meta = context.chart.$priceLabelMeta;
            var role = meta && meta.roles[context.dataIndex];
            if (role === 'last') return palette.accent;
            return '#ffffff';
          },
          pointBorderColor: function(context) {
            var meta = context.chart.$priceLabelMeta;
            var role = meta && meta.roles[context.dataIndex];
            if (role === 'last') return '#ffffff';
            if (role === 'min') return palette.low;
            return palette.accent;
          },
          pointBorderWidth: function(context) {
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
        }
      ]
    },
    options: {
      interaction: {
        mode: 'index',
        intersect: false
      },
      responsive: true,
      maintainAspectRatio: false,
      layout: {
        padding: {
          top: 24,
          right: 26,
          left: 12,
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
        zoom: {
          pan: {
            enabled: true,
            mode: 'x',
            onPanComplete: function(ctxObj) {
              if (ctxObj && ctxObj.chart) {
                syncPriceChartZoomResetBtn(ctxObj.chart);
                ctxObj.chart.update('none');
              }
            }
          },
          zoom: {
            wheel: {
              enabled: true
            },
            pinch: {
              enabled: true
            },
            mode: 'x',
            onZoomComplete: function(ctxObj) {
              if (ctxObj && ctxObj.chart) {
                syncPriceChartZoomResetBtn(ctxObj.chart);
                ctxObj.chart.update('none');
              }
            }
          },
          limits: {
            x: {
              min: 'original',
              max: 'original',
              minRange: 4
            }
          }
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
            title: function(items) {
              return items && items[0] && items[0].label ? items[0].label : '';
            },
            label: function(context) {
              var val = context.parsed && context.parsed.y;
              if (val === null || val === undefined || !isFinite(val)) return '';
              if (typeof isEn !== 'undefined' && isEn) {
                return Math.round(Number(val)).toLocaleString() + 'M';
              }
              return Number(val).toFixed(1) + '억';
            }
          }
        },
        datalabels: {
          display: function(context) {
            var meta = context.chart.$priceLabelMeta;
            if (!meta || !meta.visible[context.dataIndex]) return false;
            var v = context.dataset.data[context.dataIndex];
            return v !== null && v !== undefined && Number(v) > 0;
          },
          formatter: function(value) {
            return formatPriceChartLabelValue(value);
          },
          color: function(context) {
            var meta = context.chart.$priceLabelMeta;
            var role = meta && meta.roles[context.dataIndex];
            if (role === 'last' || role === 'max') return palette.accentDark;
            if (role === 'min') return palette.low;
            return '#475569';
          },
          // 2026-12-02: 라벨 배경 박스 제거(투명)로 급등 구간 그래프 선 가림 현상 해소 + clip:false로 우측 끝 라벨 잘림 방지
          backgroundColor: null,
          borderRadius: 0,
          padding: { top: 0, bottom: 0, left: 0, right: 0 },
          align: 'top',
          anchor: 'end',
          offset: 4,
          clamp: true,
          clip: false,
          textAlign: 'center',
          font: function(context) {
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

  chartView[n].$fallbackMax = priceMax;
  chartView[n].$activeRange = {
    start: Math.max(0, Number(sIdx)),
    end: Math.min(fullSeries.length - 1, Number(eIdx))
  };
  chartView[n].update('none');

  // 더블클릭 시 확대/축소 초기화
  canvas.ondblclick = function() {
    if (chartView[n] && typeof chartView[n].resetZoom === 'function') {
      chartView[n].resetZoom();
      syncPriceChartZoomResetBtn(chartView[n]);
    }
  };
}

// 2026-12-02: 기간 변경 시 배열 재생성 없이 선택 범위만 O(1) 갱신
function updatePriceChartRange(n, sIdx, eIdx) {
  var chart = chartView[n];
  if (!chart || !chart.data || !chart.data.datasets || !chart.data.datasets[0]) return;
  var maxLen = chart.data.datasets[0].data.length - 1;
  chart.$activeRange = {
    start: Math.max(0, Number(sIdx)),
    end: Math.min(maxLen, Number(eIdx))
  };
  if (typeof chart.resetZoom === 'function') {
    chart.resetZoom('none');
    syncPriceChartZoomResetBtn(chart);
  }
  chart.update('none');
}

// 레거시 3-데이터셋 호출부(radarMap.js 등) 100% 하위 호환 래퍼 — 내부적으로 단일 데이터셋으로 병합해 1회 드로잉
function drawPriceChart(duration, dataset_front, dataset, dataset_end, id_name, priceMax, n) {
  var len = duration ? duration.length : 0;
  var merged = [];
  var sIdx = -1;
  var eIdx = -1;

  for (var i = 0; i < len; i++) {
    var a = dataset && dataset[i] !== null && dataset[i] !== undefined && Number(dataset[i]) > 0 ? Number(dataset[i]) : null;
    var f = dataset_front && dataset_front[i] !== null && dataset_front[i] !== undefined && Number(dataset_front[i]) > 0 ? Number(dataset_front[i]) : null;
    var e = dataset_end && dataset_end[i] !== null && dataset_end[i] !== undefined && Number(dataset_end[i]) > 0 ? Number(dataset_end[i]) : null;
    if (a !== null) {
      if (sIdx === -1) sIdx = i;
      eIdx = i;
      merged.push(a);
    } else if (f !== null) {
      merged.push(f);
    } else if (e !== null) {
      merged.push(e);
    } else {
      merged.push(null);
    }
  }
  if (sIdx === -1) {
    sIdx = 0;
    eIdx = Math.max(0, len - 1);
  }
  drawPriceChartSingle(duration, merged, sIdx, eIdx, id_name, priceMax, n);
}

// 2026-11-06: 레이더 맵 단일 바 그래프용 리얼랭커스 메인 서비스 스타일 플러그인 (트랙 배경 + 20/40/60/80 눈금선 + 타이틀/점수)
var radarScoreBarStylePlugin = {
  id: 'radarScoreBarStyle',
  beforeDatasetsDraw: function(chart) {
    var chartArea = chart.chartArea;
    var xScale = chart.scales.x;
    var firstDataset = chart.getDatasetMeta(0);
    if (!chartArea || !xScale || !firstDataset || !firstDataset.data || !firstDataset.data[0]) return;

    var ctx = chart.ctx;
    var trackStart = xScale.getPixelForValue(0);
    var trackEnd = xScale.getPixelForValue(100);
    var bar = firstDataset.data[0];
    var props = bar.getProps ? bar.getProps(['y', 'height'], true) : bar;
    var height = props.height || 10;

    ctx.save();
    ctx.fillStyle = '#edf0f3';
    drawRoundedScoreTrack(ctx, trackStart, props.y - height / 2, trackEnd - trackStart, height);
    ctx.restore();
  },
  afterDatasetsDraw: function(chart) {
    var chartArea = chart.chartArea;
    var xScale = chart.scales.x;
    var firstDataset = chart.getDatasetMeta(0);
    if (!chartArea || !xScale || !firstDataset || !firstDataset.data || !firstDataset.data[0]) return;

    var ctx = chart.ctx;
    var bar = firstDataset.data[0];
    var props = bar.getProps ? bar.getProps(['y', 'height'], true) : bar;
    var height = props.height || 10;

    // 흰색 1px 눈금선 (20, 40, 60, 80)
    ctx.save();
    ctx.fillStyle = '#ffffff';
    [20, 40, 60, 80].forEach(function(tickValue) {
      var tickX = xScale.getPixelForValue(tickValue);
      ctx.fillRect(Math.round(tickX), props.y - height / 2, 1, height);
    });

    // 데스크톱: 상단 좌측 타이틀명, 우측 점수 텍스트 렌더링 (리얼랭커스 메인 scoreBarStylePlugin과 동일)
    if (chart.options.plugins && chart.options.plugins.radarHeader) {
      var labelY = props.y - height / 2 - 5;
      var value = Number(chart.data.datasets[0].data[0]);
      var labelText = chart.data.labels && chart.data.labels[0] ? normalizeScoreLabel(chart.data.labels[0]) : '';

      ctx.font = '600 12px "Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
      ctx.fillStyle = '#354052';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(labelText, chartArea.left, labelY);

      if (isFinite(value)) {
        ctx.font = '700 12px "Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
        ctx.fillStyle = '#273247';
        ctx.textAlign = 'right';
        ctx.fillText(value.toFixed(2), chartArea.right, labelY);
      }
    }
    ctx.restore();
  }
};

// 2026-11-06: 레이더 맵 데스크톱 총점 그래프 렌더링 함수 (트랙 눈금 배경 및 타이틀/점수 헤더 적용)
function drawRadarChart(score, label1, color1, className){
    var element = document.getElementById(className);
    if (!element) return;
    var ctx = element.getContext('2d');
    var chartColor = color1 || (typeof SCORE_CHART_COLOR !== 'undefined' ? SCORE_CHART_COLOR : '#e43b46');

    var myChart = new Chart(ctx, {
      type: 'bar',
      plugins: [radarScoreBarStylePlugin],
      data: {          
        labels: [label1],
        datasets: [{                
          data: [score],
          backgroundColor: chartColor,
          borderRadius: 999,
          borderSkipped: false,
          barThickness: 10,            
        }]
      },
      options: {
        indexAxis: 'y',
        maintainAspectRatio: false,
        layout: {
          padding: { top: 16 }
        },
        plugins: {
          legend: {
            display: false
          },            
          datalabels: {
            display: false
          },
          radarHeader: true
        },
        animations: HORIZONTAL_BAR_ANIMATIONS,
        scales: {
          x: {
            type: 'linear',
            position: 'bottom',
            min: 0,
            max: 100,
            ticks: {
              stepSize: 20,
              color: '#8993a2',
              padding: 6,
              font: { size: 10 }
            },
            grid: { display: false, drawBorder: false, drawTicks: false }
          },
          y: {              
            display: false,
            grid: { display: false },
            ticks: { display: false }
          }
        }          
      }
  });  
}

// 2026-11-06: 레이더 맵 모바일 총점 그래프 렌더링 함수 (미니멀 바 스타일 및 우측 점수 레이블 표시)
function drawRadarChart_mobile(score, label1, color1, className){
    var element = document.getElementById(className);
    if (!element) return;
    var ctx = element.getContext('2d');
    var chartColor = color1 || (typeof SCORE_CHART_COLOR !== 'undefined' ? SCORE_CHART_COLOR : '#e43b46');

    var myChart = new Chart(ctx, {
      type: 'bar',
      plugins: [radarScoreBarStylePlugin, ChartDataLabels],
      data: {          
        labels: [""],
        datasets: [{                
          data: [score],
          backgroundColor: chartColor,
          borderRadius: 999,
          borderSkipped: false,
          barThickness: 9,            
        }]
      },
      options: {
        indexAxis: 'y',
        maintainAspectRatio: false,
        layout: {
          padding: { right: 35 } // 우측 점수 레이블 공간 확보
        },
        plugins: {
          legend: {
            display: false
          },            
          datalabels: {
            display: true,
            color: '#1e293b',
            align: 'end',
            anchor: 'end',              
            offset: 4,
            textAlign: 'right',
            formatter: function(val) {
              return Number(val).toFixed(2);
            },
            font: {
              family: '"Noto Sans KR", "Pretendard Variable", "Spoqa Han Sans Neo", sans-serif',
              weight: '700',
              size: 11
            },              
          },
          radarHeader: false
        },
        animations: HORIZONTAL_BAR_ANIMATIONS,
        scales: {
          x: {
            display: true,
            type: 'linear',
            min: 0,
            max: 100,
            ticks: {
              display: false
            },
            grid: { display: false, drawBorder: false }
          },
          y: {
            display: false,
            grid: { display: false }
          },
        }          
      }
  });  
}
