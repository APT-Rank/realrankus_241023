/**
 * RealRankus GLI Market Diagnosis Chart Renderer
 * - Requires Chart.js (v4.x recommended)
 */

(function (window) {
    const GLIChartRenderer = {};

    // Chart.js CDN 자동 인젝션 헬퍼
    GLIChartRenderer.ensureChartJS = function (callback) {
        if (typeof window.Chart !== 'undefined') {
            callback();
            return;
        }
        console.log("Chart.js가 로드되지 않아 CDN으로부터 동적으로 불러옵니다...");
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/chart.js';
        script.type = 'text/javascript';
        script.onload = callback;
        document.head.appendChild(script);
    };

    /**
     * GLI 시장 진단 그래프를 특정 컨테이너에 렌더링합니다.
     * @param {string} containerId - 차트 Canvas가 생성될 부모 div의 ID
     * @param {object} dongData - 지역 JSON 내의 특정 법정동 데이터 객체 (summary_metrics, chart_boundaries, scatter_points 포함)
     * @param {object} options - 커스텀 옵션 (선택 사항)
     */
    GLIChartRenderer.render = function (containerId, dongData, options = {}) {
        this.ensureChartJS(() => {
            const container = document.getElementById(containerId);
            if (!container) {
                console.error(`컨테이너 ID '${containerId}'를 찾을 수 없습니다.`);
                return;
            }

            const isEn = options.isEn || false;

            // CSS 스타일 동적 인젝션
            const styleId = 'gli-chart-custom-styles';
            if (!document.getElementById(styleId)) {
                const style = document.createElement('style');
                style.id = styleId;
                style.innerHTML = `
                    .gli-chart-legend {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 6px 12px;
                        background: rgba(255, 255, 255, 0.95);
                        border: 1px solid #ddd;
                        padding: 6px 10px;
                        box-shadow: 0 2px 4px rgba(0,0,0,0.05);
                        font-size: 11px;
                        color: #333;
                        margin-top: 6px;
                        justify-content: center;
                        width: 100%;
                        box-sizing: border-box;
                    }
                    .gli-legend-item {
                        display: flex;
                        align-items: center;
                    }
                    .gli-legend-color-box {
                        width: 16px;
                        height: 10px;
                        margin-right: 4px;
                        margin-top: 2px;
                        border-radius: 2px;
                    }
                    .gli-legend-line {
                        width: 16px;
                        height: 0;
                        border-top: 2px dashed;
                        margin-right: 8px;
                    }
                    .gli-legend-circle {
                        width: 11px;
                        height: 11px;
                        border-radius: 50%;
                        margin-right: 5px;
                        margin-left: 4px;
                        margin-top: 1px;
                        border: 1.5px solid #ffffff;
                        box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.16), 0 1px 2px rgba(15, 23, 42, 0.18);
                    }
                    .gli-chart-watermark {
                        position: absolute;
                        bottom: 77px;
                        right: 23px;
                        text-align: right;
                        z-index: 1;
                        pointer-events: none;
                        display: flex;
                        flex-direction: column;
                        align-items: flex-end;
                        opacity: 0.85;
                    }
                    .gli-watermark-logo {
                        height: 33px;
                        margin-bottom: 2px;
                        border-radius: 5px;
                    }
                    .gli-watermark-text {
                        font-size: 9.5px;
                        color: #777;
                        line-height: 1.15;
                    }
                    .gli-chart-legend-mobile {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 6px 12px;
                        background: rgba(255, 255, 255, 0.95);
                        border: 1px solid #ddd;
                        padding: 4px 4px;
                        box-shadow: 0 2px 4px rgba(0,0,0,0.05);
                        font-size: 10px;
                        color: #333;
                        margin-top: 6px;
                        justify-content: flex-start;
                        width: 100%;
                        box-sizing: border-box;
                    }
                    .gli-chart-legend-mobile .gli-legend-item {
                        display: flex;
                        align-items: center;
                    }
                    @media screen and (max-width: 799px) {

                        .gli-legend-color-box {
                            width: 12px;
                            height: 10px;
                            margin-right: 5px;
                            margin-top: 2px;
                        }
                        .gli-legend-line {
                            width: 12px;
                            margin-right: 5px;
                        }
                        .gli-legend-circle {
                            width: 10px;
                            height: 10px;
                            margin-top: 2px;
                            margin-right: 4px;
                            margin-left: 0px;
                        }
                        .gli-chart-watermark {
                            bottom: 53px;
                            right: 20px;
                            left: auto;
                            align-items: flex-end;
                            text-align: right;
                        }
                        .gli-watermark-logo {
                            height: 24px;
                        }
                        .gli-watermark-text {
                            font-size: 8px;
                        }
                    }
                    .gli-og-force-desktop {
                        font-size: 16px !important;
                        line-height: 1.4 !important;
                        -webkit-text-size-adjust: 100% !important;
                        text-size-adjust: 100% !important;
                    }
                    .gli-og-force-desktop .gli-chart-legend {
                        font-size: 11px !important;
                        line-height: 15px !important;
                        padding: 6px 10px !important;
                        gap: 6px 12px !important;
                        justify-content: center !important;
                    }
                    .gli-og-force-desktop .gli-legend-color-box {
                        width: 16px !important;
                        height: 10px !important;
                        margin-right: 4px !important;
                        margin-top: 2px !important;
                    }
                    .gli-og-force-desktop .gli-legend-line {
                        width: 16px !important;
                        margin-right: 8px !important;
                    }
                    .gli-og-force-desktop .gli-legend-circle {
                        width: 10px !important;
                        height: 10px !important;
                        margin-right: 4px !important;
                        margin-left: 4px !important;
                        margin-top: 2px !important;
                    }
                    .gli-og-force-desktop .gli-chart-watermark {
                        bottom: 77px !important;
                        right: 23px !important;
                        left: auto !important;
                        align-items: flex-end !important;
                        text-align: right !important;
                        opacity: 0.78 !important;
                    }
                    .gli-og-force-desktop .gli-watermark-logo {
                        height: 33px !important;
                    }
                    .gli-og-force-desktop .gli-watermark-text {
                        font-size: 9.5px !important;
                        line-height: 11px !important;
                    }
                `;
                document.head.appendChild(style);
            }

            // 기존 차트나 캔버스가 존재하면 제거 (중복 렌더링 방지)
            container.innerHTML = '';

            // 모바일 감지 (forceDesktop 옵션 시 PC 웹 레이아웃 강제)
            const isMobileView = options.forceDesktop ? false : (window.innerWidth < 800);

            // absolute 레이아웃을 위한 래퍼 생성
            const hasFixedSize = !!(options.fixedWidth && options.fixedHeight);
            const wrapper = document.createElement('div');
            wrapper.style.position = 'relative';
            wrapper.style.width = hasFixedSize ? (options.fixedWidth + 'px') : '100%';
            if (hasFixedSize) {
                wrapper.style.height = options.fixedHeight + 'px';
            } else if (isMobileView) {
                wrapper.style.height = 'calc(100% - 76px)';
            } else {
                wrapper.style.height = 'calc(100% - 82px)'; // 범례 + 연차 필터 2단 영역 공간 확보
            }
            container.appendChild(wrapper);

            const canvas = document.createElement('canvas');
            canvas.style.position = 'relative';
            canvas.style.zIndex = '2';
            if (hasFixedSize) {
                canvas.width = options.fixedWidth;
                canvas.height = options.fixedHeight;
                canvas.style.width = options.fixedWidth + 'px';
                canvas.style.height = options.fixedHeight + 'px';
            } else {
                canvas.style.width = '100%';
                canvas.style.height = '100%';
            }
            wrapper.appendChild(canvas);

            const ctx = canvas.getContext('2d');
            const cb = dongData.chart_boundaries;
            const metrics = dongData.summary_metrics;

            // X축 최소/최대값 가져오기 (마진을 위해 5%씩 패딩 추가)
            const gliMin = cb.min_gli;
            const gliMax = cb.max_gli;
            const gliPadding = (gliMax - gliMin) * 0.05 || 1.0;
            const xMinLimit = gliMin - gliPadding;
            const xMaxLimit = gliMax + gliPadding;

            // 입주년차별 색상 정의 (1안 화이트 링 모던 도트 + 3안 파스텔 컬러 캡슐 칩)
            const ageStyles = {
                "신축 (5년미만)": {
                    color: "#ef4444",
                    chipBg: "#fef2f2",
                    chipBorder: "#ef4444",
                    chipText: "#b91c1c",
                    chipDot: "#ef4444",
                    label: isEn ? "New (Under 5yr)" : "신축 (5년 미만)",
                    shortLabel: isEn ? "New" : "신축"
                },
                "준신축 (5~10년)": {
                    color: "#f59e0b",
                    chipBg: "#fffbeb",
                    chipBorder: "#f59e0b",
                    chipText: "#b45309",
                    chipDot: "#f59e0b",
                    label: isEn ? "Semi-New (5~10yr)" : "준신축 (5~10년)",
                    shortLabel: isEn ? "5~10yr" : "준신축"
                },
                "구축 (10~25년)": {
                    color: "#2563eb",
                    chipBg: "#eff6ff",
                    chipBorder: "#2563eb",
                    chipText: "#1d4ed8",
                    chipDot: "#2563eb",
                    label: isEn ? "Established (10~25yr)" : "구축 (10~25년)",
                    shortLabel: isEn ? "10~25yr" : "구축"
                },
                "노후 (25년이상)": {
                    color: "#64748b",
                    chipBg: "#f1f5f9",
                    chipBorder: "#64748b",
                    chipText: "#334155",
                    chipDot: "#64748b",
                    label: isEn ? "Old (Over 25yr)" : "노후 (25년 이상)",
                    shortLabel: isEn ? "25yr+" : "노후"
                }
            };

            // 차트 Y축 범위 계산용 데이터 추출 (배경 채우기 및 축 제한용)
            const prices = dongData.scatter_points.map(p => p.price_per_pyung);
            const dataMin = Math.min(...prices);
            const dataMax = Math.max(...prices);
            const yMinLimit = Math.max(0, dataMin * 0.8);
            const yMaxLimit = dataMax * 1.2;

            // 배경 영역을 그리기 위한 가상의 연장선 데이터 계산 (X축 한계 범위까지 직선 연장)
            function getLineParams(lineData) {
                if (!lineData || lineData.length < 2) return null;
                const p1 = lineData[0];
                const p2 = lineData[1];
                const dx = p2.gli - p1.gli;
                if (!dx) return { slope: 0, intercept: p1.price };
                const slope = (p2.price - p1.price) / dx;
                const intercept = p1.price - slope * p1.gli;
                return { slope, intercept };
            }

            function evalLine(params, gli) {
                if (!params) return null;
                return params.slope * gli + params.intercept;
            }

            function extendLine(lineData) {
                const params = getLineParams(lineData);
                if (!params) return [];
                return [
                    { x: xMinLimit, y: evalLine(params, xMinLimit) },
                    { x: xMaxLimit, y: evalLine(params, xMaxLimit) }
                ];
            }

            const correctedParams = getLineParams(cb.corrected_trendline) || getLineParams(cb.simple_trendline);
            const upperParams = getLineParams(cb.stable_zone_upper);
            const lowerParams = getLineParams(cb.stable_zone_lower);

            function computePointValuation(p) {
                const fairPrice = evalLine(correctedParams, p.gli_score);
                const upperPrice = evalLine(upperParams, p.gli_score);
                const lowerPrice = evalLine(lowerParams, p.gli_score);
                let gapPct = null;
                if (fairPrice && fairPrice > 0) {
                    gapPct = ((p.price_per_pyung - fairPrice) / fairPrice) * 100;
                }
                let zoneKey = 'stable';
                if (lowerPrice !== null && p.price_per_pyung < lowerPrice) {
                    zoneKey = 'undervalued';
                } else if (upperPrice !== null && p.price_per_pyung > upperPrice) {
                    zoneKey = 'overvalued';
                } else if (gapPct !== null) {
                    if (gapPct <= -3) zoneKey = 'undervalued';
                    else if (gapPct >= 3) zoneKey = 'overvalued';
                }
                return { fairPrice, gapPct, zoneKey };
            }

            const extendedUpper = extendLine(cb.stable_zone_upper);
            const extendedLower = extendLine(cb.stable_zone_lower);
            const extendedSimple = extendLine(cb.simple_trendline);
            const extendedCorrected = extendLine(cb.corrected_trendline);
            const extendedZero = [
                { x: xMinLimit, y: 0 },
                { x: xMaxLimit, y: 0 }
            ];

            // 입주년차별로 산점도 데이터 분류
            const enrichedPoints = [];
            const scatterDatasets = Object.keys(ageStyles).map(key => {
                const points = dongData.scatter_points
                    .filter(p => p.age_category === key)
                    .map(p => {
                        const val = computePointValuation(p);
                        const pt = {
                            x: p.gli_score,
                            y: p.price_per_pyung,
                            name: p.complex_name,
                            age: p.construction_age,
                            households: p.household_count,
                            category: key,
                            fairPrice: val.fairPrice,
                            gapPct: val.gapPct,
                            zoneKey: val.zoneKey
                        };
                        enrichedPoints.push(pt);
                        return pt;
                    });

                return {
                    label: ageStyles[key].label,
                    ageKey: key,
                    type: 'scatter',
                    data: points,
                    backgroundColor: ageStyles[key].color,
                    borderColor: '#ffffff',
                    borderWidth: isMobileView ? 1.8 : 2.2,
                    pointRadius: isMobileView ? 6.5 : 8.5,
                    pointHoverRadius: isMobileView ? 9.5 : 11,
                    pointHitRadius: isMobileView ? 14 : 15,
                    pointHoverBorderColor: '#ffffff',
                    pointHoverBorderWidth: 2.5,
                    order: 1,
                    clip: true, // 확대/축소 시 차트 영역 밖의 점 클리핑
                    // 이 데이터셋에만 데이터레이블을 활성화하여 아파트 단지명을 위에 표기
                    datalabels: {
                        display: true,
                        align: 'top',
                        anchor: 'center',
                        offset: isMobileView ? 2 : 4,
                        clip: true, // 라벨 클리핑 추가
                        formatter: function (value) {
                            return value.name;
                        },
                        font: {
                            size: isMobileView ? 10 : 12,
                            weight: 'bold'
                        },
                        color: '#333'
                    }
                };
            }).filter(ds => ds.data.length > 0); // 데이터가 존재하는 년차군만 범례에 표시

            // 2026-12-23: 단지 점을 전체 랜덤 시간차로 등장시키기 위한 Fisher-Yates 셔플 인덱스 부여 (총 500ms)
            const shuffledForAnim = enrichedPoints.slice();
            for (let si = shuffledForAnim.length - 1; si > 0; si--) {
                const sj = Math.floor(Math.random() * (si + 1));
                const tmp = shuffledForAnim[si];
                shuffledForAnim[si] = shuffledForAnim[sj];
                shuffledForAnim[sj] = tmp;
            }
            shuffledForAnim.forEach((pt, idx) => { pt._animIdx = idx; });
            const totalScatterCount = shuffledForAnim.length;

            let initialPopAnimated = false;
            if (!options.noAnimation) {
                scatterDatasets.forEach(ds => {
                    ds.animations = {
                        x: {
                            duration: function (ctx) {
                                return ctx.mode === 'resetZoomFast' ? 400 : 0;
                            }
                        },
                        y: {
                            duration: function (ctx) {
                                return ctx.mode === 'resetZoomFast' ? 400 : 0;
                            }
                        },
                        radius: {
                            from: function (ctx) {
                                if (initialPopAnimated || ctx.type !== 'data' || ctx.mode !== 'default') return undefined;
                                return 0;
                            },
                            duration: function (ctx) {
                                if (initialPopAnimated || ctx.type !== 'data' || ctx.mode !== 'default') return 0;
                                return 200;
                            },
                            easing: 'easeOutBack',
                            delay: function (ctx) {
                                if (initialPopAnimated || ctx.type !== 'data' || ctx.mode !== 'default') return 0;
                                const denom = Math.max(1, totalScatterCount - 1);
                                const animIdx = (ctx.raw && typeof ctx.raw._animIdx === 'number') ? ctx.raw._animIdx : ctx.dataIndex;
                                return Math.round((animIdx / denom) * 300);
                            }
                        }
                    };
                });
                setTimeout(function () { initialPopAnimated = true; }, 560);
            }

            // 다국어 번역 레이블 정의
            const labelOvervalued = isEn ? 'Overvalued Zone' : '고평가 영역';
            const labelStable = isEn ? 'Stable Zone' : '안정적 영역';
            const labelUndervalued = isEn ? 'Undervalued Zone' : '저평가 영역';
            const labelSimpleTrend = isEn ? 'Location Value Baseline' : '입지가치 기준선';
            const labelCorrectedTrend = isEn ? 'Building-Adjusted Baseline' : '건물가치 반영 기준선';
            const r2Simple = Math.round(Math.pow(metrics.r_simple || 0, 2) * 100);
            const r2Multi = Math.round(Math.pow(metrics.r_multi || 0, 2) * 100);
            const simpleTrendFullLabel = isEn
                ? `${labelSimpleTrend} (R² ${r2Simple}%)`
                : `${labelSimpleTrend} (설명력 ${r2Simple}%)`;
            const correctedTrendFullLabel = isEn
                ? `${labelCorrectedTrend} (R² ${r2Multi}%)`
                : `${labelCorrectedTrend} (설명력 ${r2Multi}%)`;

            // 전체 데이터셋 목록 구성
            const datasets = [
                // 1) 고평가 영역 (Red Zone: Upper Boundary 선 위쪽을 붉은색으로 채움)
                {
                    label: labelOvervalued,
                    type: 'line',
                    data: extendedUpper,
                    borderColor: 'rgba(255, 153, 153, 0.2)',
                    borderWidth: 1,
                    pointRadius: 0,
                    fill: 'end', // 차트 상단 영역 채우기
                    backgroundColor: 'rgba(255, 206, 206, 0.4)',
                    order: 10
                },
                // 2) 안정적 영역 (Grey Zone: Lower Boundary와 Upper Boundary 사이를 회색으로 채움)
                {
                    label: labelStable,
                    type: 'line',
                    data: extendedLower,
                    borderColor: 'rgba(220, 220, 220, 0.3)',
                    borderWidth: 1,
                    pointRadius: 0,
                    fill: 0, // 인덱스 0번(stable_zone_upper)까지 채우기
                    backgroundColor: 'rgba(238, 238, 238, 0.5)',
                    order: 11
                },
                // 3) 저평가 영역 (Blue Zone: Zero Baseline부터 Lower Boundary 사이를 푸른색으로 채움)
                {
                    label: labelUndervalued,
                    type: 'line',
                    data: extendedZero,
                    borderColor: 'transparent',
                    borderWidth: 0,
                    pointRadius: 0,
                    fill: 1, // 인덱스 1번(stable_zone_lower)까지 채우기
                    backgroundColor: 'rgba(195, 216, 255, 0.4)',
                    order: 12
                },
                // 4) 입지가치 기준선
                {
                    label: simpleTrendFullLabel,
                    type: 'line',
                    data: extendedSimple,
                    borderColor: '#888888',
                    borderWidth: 1.5,
                    borderDash: [3, 3],
                    pointRadius: 0,
                    fill: false,
                    order: 7
                },
                // 5) 건물가치 반영 기준선
                {
                    label: correctedTrendFullLabel,
                    type: 'line',
                    data: extendedCorrected,
                    borderColor: '#d63031',
                    borderWidth: 1.5,
                    borderDash: [3, 3],
                    pointRadius: 0,
                    fill: false,
                    order: 6
                },
                // 6) 실거래 산점도 점들 추가
                ...scatterDatasets
            ];

            const xAxisTitle = isEn ? 'Location & Value Score' : '입지/가치 점수';
            const yAxisTitle = isEn ? 'Average Price per Pyung' : '단지 평균 평단가';

            // 차트 내부 영역 직관 라벨 플러그인 (좌상단 고평가 / 우하단 저평가)
            const zoneCornerLabelPlugin = {
                id: 'gliZoneCornerLabels',
                afterDraw: function (chart) {
                    const area = chart.chartArea;
                    if (!area) return;
                    const c = chart.ctx;
                    c.save();
                    c.font = (isMobileView ? '700 10px ' : '700 12px ') + '"Pretendard Variable","Pretendard","Noto Sans KR",sans-serif';
                    c.textBaseline = 'top';
                    c.textAlign = 'left';
                    c.fillStyle = 'rgba(185, 28, 28, 0.45)';
                    c.fillText(isEn ? '▲ Overvalued' : '▲ 고평가', area.left + 10, area.top + 8);

                    c.textBaseline = 'bottom';
                    c.textAlign = 'right';
                    c.fillStyle = 'rgba(29, 78, 216, 0.48)';
                    c.fillText(isEn ? '▼ Undervalued' : '▼ 저평가', area.right - 10, area.bottom - 8);
                    c.restore();
                }
            };

            // 1안 화이트 링 모던 도트 은은한 드롭섀도우 플러그인
            const scatterDotShadowPlugin = {
                id: 'gliScatterDotShadow',
                beforeDatasetDraw: function (chart, args) {
                    const ds = chart.data.datasets[args.index];
                    if (ds && ds.type === 'scatter') {
                        const c = chart.ctx;
                        c.save();
                        c.shadowColor = 'rgba(15, 23, 42, 0.24)';
                        c.shadowBlur = 4;
                        c.shadowOffsetX = 0;
                        c.shadowOffsetY = 1.5;
                    }
                },
                afterDatasetDraw: function (chart, args) {
                    const ds = chart.data.datasets[args.index];
                    if (ds && ds.type === 'scatter') {
                        chart.ctx.restore();
                    }
                }
            };

            // 차트 객체 초기화 및 렌더링
            const chartPlugins = [zoneCornerLabelPlugin, scatterDotShadowPlugin];
            if (typeof ChartDataLabels !== 'undefined') {
                chartPlugins.push(ChartDataLabels);
            }
            if (typeof ChartZoom !== 'undefined') {
                chartPlugins.push(ChartZoom);
            }

            let resetZoomBtn = null;
            function updateResetZoomBtnVisibility(chart) {
                if (!resetZoomBtn || !chart) return;
                let isZoomed = false;
                try {
                    if (typeof chart.isZoomedOrPanned === 'function') {
                        isZoomed = chart.isZoomedOrPanned();
                    } else if (typeof chart.getZoomLevel === 'function') {
                        isZoomed = chart.getZoomLevel() > 1.01;
                    }
                } catch (_) {}
                resetZoomBtn.style.display = isZoomed ? 'inline-flex' : 'none';
            }

            const chartInstance = new window.Chart(ctx, {
                plugins: chartPlugins,
                data: {
                    datasets: datasets
                },
                options: {
                    responsive: !hasFixedSize,
                    maintainAspectRatio: false,
                    devicePixelRatio: options.devicePixelRatio || undefined,
                    animation: {
                        duration: 0
                    },
                    transitions: {
                        resetZoomFast: {
                            animation: {
                                duration: 400
                            }
                        }
                    },
                    onClick: function (evt, elements, chart) {
                        if (!elements || elements.length === 0) return;
                        const first = elements[0];
                        const ds = chart.data.datasets[first.datasetIndex];
                        if (!ds || ds.type !== 'scatter') return;
                        const raw = ds.data[first.index];
                        if (raw && typeof options.onSelectComplex === 'function') {
                            options.onSelectComplex(raw);
                        }
                    },
                    scales: {
                        x: {
                            type: 'linear',
                            title: {
                                display: !isMobileView,
                                text: xAxisTitle,
                                font: { size: 12, weight: 'bold' }
                            },
                            min: xMinLimit,
                            max: xMaxLimit,
                            grid: { color: 'rgba(0, 0, 0, 0.05)' },
                            ticks: {
                                font: { size: isMobileView ? 9 : 12 },
                                precision: 0,
                                callback: function (value) {
                                    if (value % 1 === 0) {
                                        return value;
                                    }
                                    return '';
                                }
                            }
                        },
                        y: {
                            type: 'linear',
                            title: {
                                display: !isMobileView,
                                text: yAxisTitle,
                                font: { size: 12, weight: 'bold' }
                            },
                            min: yMinLimit,
                            max: yMaxLimit,
                            grid: { color: 'rgba(0, 0, 0, 0.05)' },
                            ticks: {
                                font: { size: isMobileView ? 9 : 12 },
                                callback: function (value) {
                                    if (isEn) {
                                        if (value >= 100) {
                                            const val = value / 100;
                                            return val.toFixed(val % 1 === 0 ? 0 : 1) + 'M';
                                        }
                                        const val = value * 10;
                                        return val.toFixed(val % 1 === 0 ? 0 : 1) + 'K';
                                    } else {
                                        if (value >= 1000) {
                                            const val = value / 1000;
                                            return val.toFixed(val % 1 === 0 ? 0 : 1) + '천만';
                                        }
                                        if (value >= 100) {
                                            const val = value / 100;
                                            return val.toFixed(val % 1 === 0 ? 0 : 1) + '백만';
                                        }
                                        return value.toFixed(value % 1 === 0 ? 0 : 1) + '만';
                                    }
                                }
                            }
                        }
                    },
                    plugins: {
                        // 기본 레전드는 비활성화
                        legend: {
                            display: false
                        },
                        // 데이터레이블 기본값 설정 (산점도 외에는 그리지 않음)
                        datalabels: {
                            display: false
                        },
                        tooltip: {
                            filter: function (tooltipItem) {
                                // Only show tooltips for scatter points
                                return tooltipItem.dataset.type === 'scatter';
                            },
                            backgroundColor: 'rgba(45, 52, 54, 0.95)',
                            titleFont: { size: 13, weight: 'bold' },
                            bodyFont: { size: 12 },
                            padding: 10,
                            cornerRadius: 6,
                            displayColors: true,
                            callbacks: {
                                title: function () {
                                    return '';
                                },
                                // 호버된 타겟이 산점도 데이터일 때만 커스텀 정보를 표시
                                label: function (context) {
                                    const raw = context.raw;
                                    if (raw && raw.name) {
                                        const py_price = Math.round(raw.y).toLocaleString() + (isEn ? 'k/py' : '만원/평');
                                        const linesOut = [
                                            ` ${raw.name}`,
                                            ` ${py_price}`
                                        ];
                                        if (typeof raw.gapPct === 'number' && isFinite(raw.gapPct)) {
                                            const sign = raw.gapPct > 0 ? '+' : '';
                                            const zoneLabel = raw.zoneKey === 'undervalued'
                                                ? (isEn ? 'Undervalued' : '저평가')
                                                : (raw.zoneKey === 'overvalued'
                                                    ? (isEn ? 'Overvalued' : '고평가')
                                                    : (isEn ? 'Fair' : '적정'));
                                            linesOut.push(
                                                isEn
                                                    ? ` vs. Fair: ${sign}${raw.gapPct.toFixed(1)}% (${zoneLabel})`
                                                    : ` 적정가 대비 ${sign}${raw.gapPct.toFixed(1)}% (${zoneLabel})`
                                            );
                                        }
                                        linesOut.push(
                                            isEn ? ` Built ${raw.age} yrs` : ` ${raw.age}년차`,
                                            isEn ? ` ${raw.households.toLocaleString()} units` : ` ${raw.households.toLocaleString()}세대`
                                        );
                                        return linesOut;
                                    }
                                    return null; // 영역 경계선의 툴팁은 숨김
                                }
                            }
                        },
                        // 핀치 줌 / 휠 줌 설정
                        zoom: {
                            zoom: {
                                wheel: { enabled: true },
                                pinch: { enabled: true },
                                mode: 'xy',
                                onZoomComplete: function ({ chart }) {
                                    updateResetZoomBtnVisibility(chart);
                                }
                            },
                            pan: {
                                enabled: true,
                                mode: 'xy',
                                onPanComplete: function ({ chart }) {
                                    updateResetZoomBtnVisibility(chart);
                                }
                            },
                            limits: {
                                x: { min: xMinLimit, max: xMaxLimit },
                                y: { min: yMinLimit, max: yMaxLimit }
                            }
                        }
                    }
                }
            });

            // 줌 초기화 버튼 (인터랙티브 모드 전용, 캡처 제외 - 그래프 우측 상단 배치)
            if (!options.forceDesktop) {
                const resetHost = container.closest('#chartWrapper') || wrapper;
                const oldResetBtn = resetHost.querySelector('.gli-zoom-reset-btn');
                if (oldResetBtn && oldResetBtn.parentNode) oldResetBtn.parentNode.removeChild(oldResetBtn);
                resetZoomBtn = document.createElement('button');
                resetZoomBtn.type = 'button';
                resetZoomBtn.className = 'gli-zoom-reset-btn';
                resetZoomBtn.setAttribute('data-html2canvas-ignore', 'true');
                resetZoomBtn.innerHTML = '<i class="fa-solid fa-rotate-left"></i><span>' + (isEn ? 'Reset' : '초기화') + '</span>';
                resetZoomBtn.style.display = 'none';
                resetZoomBtn.addEventListener('click', function () {
                    if (typeof chartInstance.resetZoom === 'function') {
                        chartInstance.resetZoom('resetZoomFast');
                    }
                    resetZoomBtn.style.display = 'none';
                });
                resetHost.appendChild(resetZoomBtn);
            }

            // 1. 프리미엄 커스텀 HTML 레전드 렌더링
            const legendDiv = document.createElement('div');
            legendDiv.className = isMobileView ? 'gli-chart-legend-mobile' : 'gli-chart-legend';

            // 영역 목록
            const zones = [
                { color: 'rgba(255, 206, 206, 0.7)', label: labelOvervalued },
                { color: 'rgba(238, 238, 238, 0.9)', label: labelStable },
                { color: 'rgba(195, 216, 255, 0.7)', label: labelUndervalued }
            ];
            zones.forEach(z => {
                const item = document.createElement('div');
                item.className = 'gli-legend-item';
                item.innerHTML = `<div class="gli-legend-color-box" style="background-color: ${z.color}; border: 1px solid rgba(0,0,0,0.15);"></div><span>${z.label}</span>`;
                legendDiv.appendChild(item);
            });

            // 기준선 목록
            const lines = [
                { color: '#888888', label: simpleTrendFullLabel },
                { color: '#d63031', label: correctedTrendFullLabel }
            ];
            lines.forEach(l => {
                const item = document.createElement('div');
                item.className = 'gli-legend-item';
                item.innerHTML = `<div class="gli-legend-line" style="border-top-color: ${l.color};"></div><span>${l.label}</span>`;
                legendDiv.appendChild(item);
            });

            // 준공 년차 목록 (인터랙티브 모드에서는 별도 구분된 연차 필터 버튼 그룹으로 렌더링)
            const legendToggleMap = {};
            let ageTargetContainer = legendDiv;
            if (!options.forceDesktop) {
                const filterGroup = document.createElement('div');
                filterGroup.className = 'gli-age-filter-group';
                legendDiv.appendChild(filterGroup);
                ageTargetContainer = filterGroup;
            }

            Object.keys(ageStyles).forEach(key => {
                const style = ageStyles[key];
                const dsIndex = datasets.findIndex(ds => ds.ageKey === key);
                const item = document.createElement(options.forceDesktop ? 'div' : 'button');
                if (!options.forceDesktop) {
                    item.type = 'button';
                }
                item.className = 'gli-legend-item';
                if (!options.forceDesktop && dsIndex !== -1) {
                    item.classList.add('gli-legend-toggle');
                    item.setAttribute('aria-pressed', 'true');
                    item.title = isEn ? 'Click to toggle filter' : '클릭하여 표시/숨김';
                    const toggleFn = function () {
                        const visible = chartInstance.isDatasetVisible(dsIndex);
                        chartInstance.setDatasetVisibility(dsIndex, !visible);
                        chartInstance.update('none');
                        item.classList.toggle('is-dimmed', visible);
                        item.setAttribute('aria-pressed', visible ? 'false' : 'true');
                    };
                    item.addEventListener('click', toggleFn);
                    legendToggleMap[key] = { dsIndex: dsIndex, itemEl: item };
                } else if (!options.forceDesktop && dsIndex === -1) {
                    item.classList.add('gli-legend-toggle', 'is-empty');
                    item.disabled = true;
                }
                if (!options.forceDesktop) {
                    item.style.setProperty('--gli-chip-bg', style.chipBg);
                    item.style.setProperty('--gli-chip-border', style.chipBorder);
                    item.style.setProperty('--gli-chip-text', style.chipText);
                }
                const dotColor = (!options.forceDesktop && style.chipDot) ? style.chipDot : style.color;
                const displayLabel = (isMobileView && !options.forceDesktop && style.shortLabel) ? style.shortLabel : style.label;
                item.innerHTML = `<div class="gli-legend-circle" style="background-color: ${dotColor};"></div><span>${displayLabel}</span>`;
                ageTargetContainer.appendChild(item);
            });

            container.appendChild(legendDiv);

            // 특정 단지를 차트에서 강조하고 툴팁을 여는 헬퍼
            function highlightComplexByName(complexName) {
                if (!complexName) return null;
                for (let di = 0; di < datasets.length; di++) {
                    const ds = datasets[di];
                    if (ds.type !== 'scatter' || !Array.isArray(ds.data)) continue;
                    const pi = ds.data.findIndex(pt => pt.name === complexName);
                    if (pi !== -1) {
                        // 숨겨져 있던 연차군이면 자동으로 다시 표시
                        if (!chartInstance.isDatasetVisible(di)) {
                            chartInstance.setDatasetVisibility(di, true);
                            if (ds.ageKey && legendToggleMap[ds.ageKey]) {
                                legendToggleMap[ds.ageKey].itemEl.classList.remove('is-dimmed');
                            }
                        }
                        if (typeof chartInstance.isZoomedOrPanned === 'function' && chartInstance.isZoomedOrPanned()) {
                            try { chartInstance.resetZoom('resetZoomFast'); } catch (_) {}
                            if (resetZoomBtn) resetZoomBtn.style.display = 'none';
                        }
                        const active = [{ datasetIndex: di, index: pi }];
                        chartInstance.setActiveElements(active);
                        if (chartInstance.tooltip && typeof chartInstance.tooltip.setActiveElements === 'function') {
                            chartInstance.tooltip.setActiveElements(active, { x: 0, y: 0 });
                        }
                        chartInstance.update('none');
                        const pt = ds.data[pi];
                        if (typeof options.onSelectComplex === 'function') {
                            options.onSelectComplex(pt);
                        }
                        return pt;
                    }
                }
                return null;
            }

            // 저평가 TOP 3 계산 (150세대 이상 일반 아파트 우선 -> 일반 아파트 -> 나머지 폴백, 각 그룹 내 gapPct 오름차순)
            const validGapPoints = enrichedPoints
                .filter(pt => typeof pt.gapPct === 'number' && isFinite(pt.gapPct))
                .sort((a, b) => a.gapPct - b.gapPct);
            const isNonStandardApt = (name) => /주상복합|도시형|오피스텔/.test(String(name || ''));
            const topTier1 = validGapPoints.filter(pt => !isNonStandardApt(pt.name) && (Number(pt.households) || 0) >= 150);
            const topTier2 = validGapPoints.filter(pt => !isNonStandardApt(pt.name) && (Number(pt.households) || 0) < 150);
            const topTier3 = validGapPoints.filter(pt => isNonStandardApt(pt.name));
            const topUndervalued = [...topTier1, ...topTier2, ...topTier3].slice(0, 3);

            // 2. 워터마크 렌더링
            const watermarkDiv = document.createElement('div');
            watermarkDiv.className = 'gli-chart-watermark';

            //현재 언어가 영어이면 ../ 경로로, 아니면 ./ 경로로 설정
            const prefix = isEn ? '../' : './';
            const logoUrl = prefix + 'apr-rank.png';

            const now = new Date();
            const pad = (num) => String(num).padStart(2, '0');
            const formattedDate = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

            watermarkDiv.innerHTML = `
                <img src="${logoUrl}" class="gli-watermark-logo" alt="Realrankus" />
                <div class="gli-watermark-text">powered by Realrankus</div>
                <div class="gli-watermark-text">${formattedDate}</div>
            `;
            wrapper.appendChild(watermarkDiv);

            if (typeof options.onRendered === 'function') {
                options.onRendered(chartInstance, {
                    topUndervalued: topUndervalued,
                    highlightComplex: highlightComplexByName
                });
            }
        });
    };

    /**
     * chartWrapper 영역을 html2canvas로 캡처하여 PNG 이미지로 다운로드합니다.
     * @param {string} wrapperId - 캡처할 래퍼 요소의 ID (기본: 'chartWrapper')
     * @param {string} filename - 다운로드 파일명
     * @param {function} [onComplete] - 완료 콜백
     * @param {object} [options] - { topUndervalued, isEn }
     */
    // 2026-10-23: onComplete 콜백 추가 (다운로드 완료 시 호출)
    // 2026-12-23: 카메라 캡처 이미지에 저평가 TOP3 요약 바 포함 지원
    GLIChartRenderer.downloadChartImage = function (wrapperId, filename, onComplete, options) {
        options = options || {};
        const wrapper = document.getElementById(wrapperId || 'chartWrapper');
        if (!wrapper) {
            console.error('캡처할 래퍼를 찾을 수 없습니다.');
            return;
        }
        if (typeof html2canvas === 'undefined') {
            alert('이미지 캡처 라이브러리를 불러오는 중입니다. 잠시 후 다시 시도해 주세요.');
            return;
        }

        // 캡처 전용 저평가 TOP3 라이트 바 임시 삽입 (흰색 차트 배경에 자연스럽게 조화)
        let tempTop3Strip = null;
        if (Array.isArray(options.topUndervalued) && options.topUndervalued.length > 0) {
            const isEnOpt = !!options.isEn;
            const hasUnder = options.topUndervalued.some(p => typeof p.gapPct === 'number' && p.gapPct < 0);
            const stripLabel = hasUnder
                ? (isEnOpt ? 'Top Undervalued' : '저평가 TOP3')
                : (isEnOpt ? 'Best Value' : '가성비 상위');

            tempTop3Strip = document.createElement('div');
            tempTop3Strip.className = 'gli-capture-top3-strip';
            tempTop3Strip.style.cssText =
                'display:block;text-align:center;margin:2px 0 8px 0;padding:4px 8px;' +
                'font-size:11.5px;line-height:1.5;color:#0f172a;box-sizing:border-box;';

            const lblEl = document.createElement('span');
            lblEl.textContent = '[' + stripLabel + '] ';
            lblEl.style.cssText = 'font-weight:800;color:#1d4ed8;margin-right:4px;';
            tempTop3Strip.appendChild(lblEl);

            options.topUndervalued.forEach(function (pt, idx) {
                if (idx > 0) {
                    const sep = document.createElement('span');
                    sep.textContent = '  |  ';
                    sep.style.cssText = 'color:#cbd5e1;font-weight:400;';
                    tempTop3Strip.appendChild(sep);
                }
                const sign = pt.gapPct > 0 ? '+' : '';
                const gapTxt = (typeof pt.gapPct === 'number' && isFinite(pt.gapPct))
                    ? (' ' + sign + pt.gapPct.toFixed(1) + '%')
                    : '';

                const itemSpan = document.createElement('span');
                itemSpan.style.cssText = 'white-space:nowrap;';

                const nameSpan = document.createElement('span');
                nameSpan.textContent = (idx + 1) + '. ' + (pt.name || '');
                nameSpan.style.cssText = 'font-weight:700;color:#1e293b;';
                itemSpan.appendChild(nameSpan);

                if (gapTxt) {
                    const gapSpan = document.createElement('span');
                    gapSpan.textContent = gapTxt;
                    gapSpan.style.cssText = 'font-weight:800;color:#2563eb;';
                    itemSpan.appendChild(gapSpan);
                }
                tempTop3Strip.appendChild(itemSpan);
            });

            const titleNode = wrapper.querySelector('#gliChartTitle');
            if (titleNode && titleNode.nextSibling) {
                wrapper.insertBefore(tempTop3Strip, titleNode.nextSibling);
            } else {
                wrapper.insertBefore(tempTop3Strip, wrapper.firstChild);
            }
        }

        // 모바일 기기의 좁은 화면에서도 선명한 해상도(가로 약 2000px 이상)를 얻기 위해 배율을 동적으로 계산합니다.
        const targetWidth = 2000;
        const currentWidth = wrapper.offsetWidth || 360;
        const dynamicScale = Math.min(5, Math.max(3, targetWidth / currentWidth)); // 최소 3배, 최대 5배

        // 임시로 차트 해상도(devicePixelRatio)를 높여서 이미지 캡처 대응
        const gliChartContainer = wrapper.querySelector('#gliChartContainer');
        const canvas = gliChartContainer ? gliChartContainer.querySelector('canvas') : null;
        const chart = canvas ? window.Chart.getChart(canvas) : null;
        const originalDPR = chart ? (chart.options.devicePixelRatio || window.devicePixelRatio || 1) : 1;

        if (chart) {
            chart.options.devicePixelRatio = Math.max(window.devicePixelRatio || 1, 3);
            chart.resize();
            chart.update('none');
        }

        function restoreOriginals() {
            if (tempTop3Strip && tempTop3Strip.parentNode) {
                tempTop3Strip.parentNode.removeChild(tempTop3Strip);
            }
            if (chart) {
                chart.options.devicePixelRatio = originalDPR;
                chart.resize();
                chart.update('none');
            }
            // 2026-10-23: 완료 콜백 호출
            if (typeof onComplete === 'function') {
                onComplete();
            }
        }

        // 브라우저 렌더링/리플로우 시간을 주기 위해 150ms 딜레이 후 캡처
        setTimeout(function () {
            html2canvas(wrapper, {
                useCORS: true,
                allowTaint: true,
                backgroundColor: '#ffffff',
                scale: dynamicScale
            }).then(function (canvas) {
                restoreOriginals();

                const base64Data = canvas.toDataURL('image/png');
                const targetFilename = filename || 'GLI_chart.png';

                // 안드로이드 하이브리드 앱 웹뷰 환경인지 검사
                if (window.Android && typeof window.Android.downloadImage === 'function') {
                    // 네이티브 저장 메서드 호출
                    window.Android.downloadImage(base64Data, targetFilename);
                } else {
                    // 일반 웹 브라우저 환경
                    var link = document.createElement('a');
                    link.download = targetFilename;
                    link.href = base64Data;
                    link.click();
                }
            }).catch(function (err) {
                restoreOriginals();
                console.error('이미지 캡처 실패:', err);
                alert('이미지 다운로드에 실패했습니다.');
            });
        }, 150);
    };

    /**
     * 1200x630 OG 썸네일(JPEG Blob)을 생성하여 반환합니다.
     * - options.dongData가 전달되면 모바일/웹 환경과 무관하게 PC 웹 규격(1120px 와이드) 오프스크린 컨테이너에
     *   동일하게 렌더링한 뒤 캡처하여 모바일에서도 웹과 100% 동일한 썸네일을 생성합니다.
     * - R2 업로드 제한(650KB) 이하로 자동 품질 조정
     * @param {string} wrapperId - 폴백 캡처 래퍼 요소 ID (기본: 'chartWrapper')
     * @param {object} [options] - { dongData, titleText, isEn }
     * @returns {Promise<Blob|null>}
     */
    GLIChartRenderer.captureShareThumbnailBlob = function (wrapperId, options) {
        options = options || {};
        return new Promise(function (resolve) {
            if (typeof html2canvas === 'undefined') {
                resolve(null);
                return;
            }

            function encodeOgBlob(ogCanvas, qualities, idx) {
                if (idx >= qualities.length) {
                    resolve(null);
                    return;
                }
                ogCanvas.toBlob(function (blob) {
                    if (!blob) {
                        resolve(null);
                        return;
                    }
                    if (blob.size <= 600 * 1024 || idx === qualities.length - 1) {
                        resolve(blob);
                    } else {
                        encodeOgBlob(ogCanvas, qualities, idx + 1);
                    }
                }, 'image/jpeg', qualities[idx]);
            }

            function compositeToOg(capturedCanvas) {
                const W = 1200;
                const H = 630;
                const pad = 12;
                const ogCanvas = document.createElement('canvas');
                ogCanvas.width = W;
                ogCanvas.height = H;
                const ctx = ogCanvas.getContext('2d');

                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, W, H);
                ctx.fillStyle = '#E43B46';
                ctx.fillRect(0, 0, W, 5);

                const availW = W - pad * 2;
                const availH = H - pad * 2 - 5;
                const srcW = capturedCanvas.width || 1;
                const srcH = capturedCanvas.height || 1;
                const ratio = Math.min(availW / srcW, availH / srcH);
                const drawW = Math.round(srcW * ratio);
                const drawH = Math.round(srcH * ratio);
                const dx = Math.round((W - drawW) / 2);
                const dy = Math.round(5 + pad + (availH - drawH) / 2);

                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(capturedCanvas, dx, dy, drawW, drawH);

                encodeOgBlob(ogCanvas, [0.88, 0.80, 0.72, 0.62], 0);
            }

            // 1) PC 웹 규격 통일 오프스크린 렌더링 경로 (모바일/PC 100% 픽셀 동일 썸네일 보장)
            if (options.dongData) {
                const tempHost = document.createElement('div');
                tempHost.className = 'gli-og-force-desktop';
                tempHost.style.cssText =
                    'position:absolute;left:-99999px;top:0;width:1120px;background:#ffffff;' +
                    'padding:14px 18px 10px;box-sizing:border-box;z-index:-1;pointer-events:none;' +
                    'font-size:16px;line-height:1.4;-webkit-text-size-adjust:100%;text-size-adjust:100%;' +
                    'font-family:"Pretendard Variable","Pretendard","Noto Sans KR",-apple-system,BlinkMacSystemFont,"Malgun Gothic",sans-serif;';

                const titleEl = document.createElement('h5');
                titleEl.textContent = options.titleText || (document.getElementById('gliChartTitle') ? document.getElementById('gliChartTitle').textContent : '');
                titleEl.style.cssText = 'text-align:center;font-weight:700;color:#000000;font-size:20px;line-height:26px;margin:0 0 8px 0;';
                tempHost.appendChild(titleEl);

                const tempChartId = 'gliOgTempContainer_' + Date.now();
                const tempChartDiv = document.createElement('div');
                tempChartDiv.id = tempChartId;
                tempChartDiv.style.cssText = 'position:relative;width:1084px;';
                tempHost.appendChild(tempChartDiv);

                document.body.appendChild(tempHost);

                let tempChartInstance = null;
                function cleanupOffscreen() {
                    try {
                        if (tempChartInstance && typeof tempChartInstance.destroy === 'function') {
                            tempChartInstance.destroy();
                        }
                    } catch (_) {}
                    try {
                        if (tempHost.parentNode) tempHost.parentNode.removeChild(tempHost);
                    } catch (_) {}
                }

                GLIChartRenderer.render(tempChartId, options.dongData, {
                    isEn: !!options.isEn,
                    forceDesktop: true,
                    noAnimation: true,
                    fixedWidth: 1084,
                    fixedHeight: 472,
                    devicePixelRatio: 2,
                    onRendered: function (chartInst) {
                        tempChartInstance = chartInst;
                        const imgEl = tempHost.querySelector('img');
                        const waitImg = (imgEl && !imgEl.complete)
                            ? new Promise(function (imgDone) {
                                var settled = false;
                                var done = function () { if (!settled) { settled = true; imgDone(); } };
                                imgEl.addEventListener('load', done, { once: true });
                                imgEl.addEventListener('error', done, { once: true });
                                setTimeout(done, 600);
                            })
                            : Promise.resolve();

                        waitImg.then(function () {
                            setTimeout(function () {
                                html2canvas(tempHost, {
                                    useCORS: true,
                                    allowTaint: true,
                                    backgroundColor: '#ffffff',
                                    scale: 1.5,
                                    width: 1120,
                                    scrollX: 0,
                                    scrollY: 0,
                                    windowWidth: 1440,
                                    windowHeight: 900
                                }).then(function (capturedCanvas) {
                                    cleanupOffscreen();
                                    compositeToOg(capturedCanvas);
                                }).catch(function (err) {
                                    cleanupOffscreen();
                                    console.error('[GLI] 오프스크린 썸네일 생성 실패:', err);
                                    resolve(null);
                                });
                            }, 120);
                        });
                    }
                });
                return;
            }

            // 2) 폴백: 기존 #chartWrapper 직접 캡처
            const wrapper = document.getElementById(wrapperId || 'chartWrapper');
            if (!wrapper) {
                resolve(null);
                return;
            }

            const targetWidth = 1200;
            const currentWidth = wrapper.offsetWidth || 360;
            const dynamicScale = Math.min(3.5, Math.max(1.8, targetWidth / currentWidth));

            const gliChartContainer = wrapper.querySelector('#gliChartContainer');
            const chartCanvas = gliChartContainer ? gliChartContainer.querySelector('canvas') : null;
            const chart = (chartCanvas && window.Chart && typeof window.Chart.getChart === 'function')
                ? window.Chart.getChart(chartCanvas)
                : null;
            const originalDPR = chart ? (chart.options.devicePixelRatio || window.devicePixelRatio || 1) : 1;

            if (chart) {
                chart.options.devicePixelRatio = Math.max(window.devicePixelRatio || 1, 2);
                chart.resize();
                chart.update('none');
            }

            function restoreChart() {
                if (chart) {
                    chart.options.devicePixelRatio = originalDPR;
                    chart.resize();
                    chart.update('none');
                }
            }

            setTimeout(function () {
                html2canvas(wrapper, {
                    useCORS: true,
                    allowTaint: true,
                    backgroundColor: '#ffffff',
                    scale: dynamicScale
                }).then(function (capturedCanvas) {
                    restoreChart();
                    compositeToOg(capturedCanvas);
                }).catch(function (err) {
                    restoreChart();
                    console.error('[GLI] 썸네일 생성 실패:', err);
                    resolve(null);
                });
            }, 120);
        });
    };

    // 전역 변수로 노출
    window.GLIChartRenderer = GLIChartRenderer;
})(window);
