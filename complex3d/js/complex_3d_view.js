/*
 * [RealRankus 업데이트 이력 (2026-12-16 ~ 2026-12-21)]
 * - 2026-12-20: 전략 리포트 임베드용 clean/daytime=1 정오(12:30) 고정 모드 및 동호수 hover/클릭 비활성화(__COMPLEX3D_FORCE_DAYTIME, __COMPLEX3D_DISABLE_PICK) 추가
 */
/*
 * [RealRankus 업데이트 이력 (2026-12-07 ~ 2026-12-14)]
 * - 2026-12-07: upgrade to procedural PBR facades (day/sunset/night), IBL env maps, and 3D rooftop modeling / guard syncArchitecturalTimeTextures before PBR materials initialize / add DEM terrain normal map, anisotropy, and context building PBR/Fake-AO/skirts / remove diagonal rooftop grid/facade mapping on apartments and surrounding buildings / align rooftop parapets/penthouse to per-line max floors on stepped buildings and fix 1-floor facade UV / normalize arc-length side UVs, vary night window lights, and unify seamless loading screen / add 5 non-honeycomb apartment facade patterns and single zero-flicker modal loader
 * - 2026-12-08: add infra labels toggle, normal map text toggle, and mobile dong/infra label toggles
 * - 2026-12-10: remove rooftop penthouse boxes and add camera-distance dynamic dong label decluttering / anchor dong labels above roofs and eliminate camera-move label flickering with hysteresis fade
 * - 2026-12-14: complex3d: 지형 드레이핑, 기단부 옹벽 스커트, 정오 컬러 튜닝, 지하철역/학교 시각화 개선 / complex3d: 포토리얼 유리 인테리어 패럴랙스 셰이더, 3D 조경 수목, 4K 그림자 적용
 */
/**
 * ==========================================================================
 * RealRankers 3D Complex View & Solar Simulation Engine (Complex3dView)
 * [Makoto Shinkai Anime Aesthetic Edition - 톤앤매너 마스터피스 파인튜닝]
 * 
 * 1. 배경: 신카이 마코토(Makoto Shinkai) 감독 시그니처 여름 청량 하늘 & 웅장한 적란운 돔
 * 2. 지반: 애니메이션풍 웜 아스팔트/민트 조경 프로시저럴 텍스처 + 네이버 지도 소프트라이트 블렌딩
 * 3. 단지: 극장판 애니메이션 셀 작화풍 윤곽선(Cel Outline) & 파스텔 시세 밴드 (민트/아주르/코랄)
 * 4. 원경: 공기원근법(Atmospheric Perspective)을 적용한 파스텔 미스트 슬레이트 주변 건물
 * 5. 조명: 5400K 골든 햇살 + 푸른 하늘 반사광(Hemisphere Fill) + 지평선 소프트 포그
 * ==========================================================================
 */

var complex3d_instance = null;

function renderComplex3dView(containerId, data3d, aptRankInfo) {
  var container = typeof containerId === 'string' ? document.getElementById(containerId) : containerId;
  if (!container || !data3d) return;

  if (complex3d_instance && typeof complex3d_instance.destroy === 'function') {
    complex3d_instance.destroy();
  }

  container.innerHTML = "";

  var centerRaw = data3d.center || [127.0, 37.5];
  var center = { lat: 37.5, lng: 127.0 };
  if (Array.isArray(centerRaw) && centerRaw.length >= 2) {
    var a = Number(centerRaw[0]), b = Number(centerRaw[1]);
    // 한국 좌표 특성: 경도(lng)는 항상 100 초과 (~124-132), 위도(lat)는 100 미만 (~33-39)
    if (a > 100) {
      center.lng = a;
      center.lat = b;
    } else {
      center.lat = a;
      center.lng = b;
    }
  } else if (centerRaw && typeof centerRaw === 'object') {
    center.lat = Number(centerRaw.lat !== undefined ? centerRaw.lat : (centerRaw.y || 37.5));
    center.lng = Number(centerRaw.lng !== undefined ? centerRaw.lng : (centerRaw.x || 127.0));
  }
  if (!isFinite(center.lat)) center.lat = 37.5;
  if (!isFinite(center.lng)) center.lng = 127.0;

  var latMeters = 111000;
  var lngMeters = 111320 * Math.cos(center.lat * Math.PI / 180);

  function toLocalXY(lng, lat) {
    return {
      x: (lng - center.lng) * lngMeters,
      y: (lat - center.lat) * latMeters
    };
  }

  // --- 1. Three.js Scene, Camera, Renderer ---
  var scene = new THREE.Scene();
  window.debugScene = scene;

  var width = container.clientWidth || window.innerWidth;
  var height = container.clientHeight || window.innerHeight;

  var camera = new THREE.PerspectiveCamera(40, width / height, 2, 12000);
  window.debugCamera = camera;

  var renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92; // 시간대별 동적 노출 기본값 (정오 백탁 억제)
  renderer.outputEncoding = THREE.sRGBEncoding;
  container.appendChild(renderer.domElement);
  container.style.touchAction = 'none';
  renderer.domElement.style.touchAction = 'none';

  // [오류] 카카오톡 iOS 인앱 브라우저(WebView) 등에서 메모리 제약/백그라운드 전환으로 WebGL 컨텍스트가 손실되면 three.min.js 내부에서 TypeError 발생 및 3D 화면 멈춤
  // [개선방안] webglcontextlost / webglcontextrestored 리스너로 렌더 루프를 일시 정지·복구하고, 손실 시 사용자에게 새로고침 안내 배너 표시
  var isWebglContextLost = false;
  var webglLostBanner = null;
  function showWebglLostNotice() {
    if (webglLostBanner || !container) return;
    webglLostBanner = document.createElement('div');
    webglLostBanner.style.cssText = 'position:absolute;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:20px;background:rgba(15,23,42,0.82);color:#f8fafc;text-align:center;font-size:13px;';
    webglLostBanner.innerHTML = '<div style="font-weight:700;font-size:15px;">3D 그래픽 컨텍스트가 일시 중단되었습니다</div><div style="color:#cbd5e1;">모바일 메모리 제한으로 화면이 멈췄습니다. 아래 버튼으로 다시 불러와 주세요.</div><button type="button" style="margin-top:4px;padding:8px 16px;border:none;border-radius:8px;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;" onclick="location.reload()">3D 다시 불러오기</button>';
    container.appendChild(webglLostBanner);
  }
  renderer.domElement.addEventListener('webglcontextlost', function (e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    isWebglContextLost = true;
    showWebglLostNotice();
  }, false);
  renderer.domElement.addEventListener('webglcontextrestored', function () {
    isWebglContextLost = false;
    if (webglLostBanner && webglLostBanner.parentNode) {
      webglLostBanner.parentNode.removeChild(webglLostBanner);
      webglLostBanner = null;
    }
  }, false);

  // =========================================================================
  // ★ [고품질 PBR 건축 텍스처 & IBL 환경맵 엔진 (주간 · 노을 · 야간 연동)] ★
  // - floorplan3d급 프로시저럴 PBR(Diffuse/Bump/Roughness/Emissive) 공유 머티리얼
  // - 모바일 512px / 데스크톱 1024px 자동 분기, 포스트프로세싱 없이 고성능 유지
  // =========================================================================
  var IS_MOBILE_PBR = (window.innerWidth <= 768) || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
  var MAX_ANISO = Math.min(8, (renderer.capabilities && renderer.capabilities.getMaxAnisotropy) ? renderer.capabilities.getMaxAnisotropy() : 4);

  function configurePBRTex(canvas, isColor, repeatX, repeatY, offsetX) {
    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (repeatX && repeatY) tex.repeat.set(repeatX, repeatY);
    if (offsetX) tex.offset.x = offsetX;
    tex.anisotropy = MAX_ANISO;
    if (isColor) tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  // ExtrudeGeometry 기본 WorldUVGenerator(X/Y 축 투영)로 인한 대각선 벽면 텍스처 늘어짐/불균질 제거:
  // 각 측면 삼각형의 실제 벽면 접선 방향(Arc-Length)을 u, 실제 층 높이(y - minY)를 v로 정규화
  function normalizeExtrudeSideUVs(geom) {
    if (!geom || !geom.attributes || !geom.attributes.position || !geom.attributes.normal || !geom.attributes.uv) return geom;
    var pos = geom.attributes.position;
    var norm = geom.attributes.normal;
    var uv = geom.attributes.uv;
    var count = pos.count;
    var minY = Infinity;
    for (var i = 0; i < count; i++) {
      var py = pos.getY(i);
      if (py < minY) minY = py;
    }
    if (!isFinite(minY)) minY = 0;
    for (var ti = 0; ti + 2 < count; ti += 3) {
      var nx = (norm.getX(ti) + norm.getX(ti + 1) + norm.getX(ti + 2)) / 3;
      var ny = (norm.getY(ti) + norm.getY(ti + 1) + norm.getY(ti + 2)) / 3;
      var nz = (norm.getZ(ti) + norm.getZ(ti + 1) + norm.getZ(ti + 2)) / 3;
      if (Math.abs(ny) >= 0.72) continue;
      var hLen = Math.hypot(nx, nz);
      if (hLen < 1e-4) continue;
      var tx = -nz / hLen;
      var tz = nx / hLen;
      for (var k = 0; k < 3; k++) {
        var vi = ti + k;
        uv.setXY(vi, pos.getX(vi) * tx + pos.getZ(vi) * tz, pos.getY(vi) - minY);
      }
    }
    uv.needsUpdate = true;
    return geom;
  }

  function createArchitecturalEnvMaps() {
    if (typeof THREE.PMREMGenerator !== 'function') return null;
    try {
      var pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();

      function bakeEnv(stops, sunColor, sunX, sunY, sunR) {
        var ec = document.createElement('canvas');
        ec.width = 256;
        ec.height = 128;
        var ectx = ec.getContext('2d');
        var g = ectx.createLinearGradient(0, 0, 0, 128);
        for (var i = 0; i < stops.length; i++) {
          g.addColorStop(stops[i][0], stops[i][1]);
        }
        ectx.fillStyle = g;
        ectx.fillRect(0, 0, 256, 128);
        if (sunColor) {
          var sg = ectx.createRadialGradient(sunX, sunY, 1, sunX, sunY, sunR);
          sg.addColorStop(0, sunColor);
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          ectx.fillStyle = sg;
          ectx.fillRect(0, 0, 256, 128);
        }
        var eqTex = new THREE.CanvasTexture(ec);
        eqTex.mapping = THREE.EquirectangularReflectionMapping;
        eqTex.encoding = THREE.sRGBEncoding;
        var rt = pmrem.fromEquirectangular(eqTex);
        eqTex.dispose();
        return rt;
      }

      var envDayRT = bakeEnv([
        [0.0, '#3b82f6'],
        [0.35, '#93c5fd'],
        [0.50, '#f1f5f9'],
        [0.54, '#cbd5e1'],
        [1.0, '#64748b']
      ], 'rgba(255,250,235,0.95)', 180, 32, 42);

      var envSunsetRT = bakeEnv([
        [0.0, '#1e1b4b'],
        [0.30, '#6d28d9'],
        [0.47, '#fb923c'],
        [0.52, '#fdba74'],
        [0.62, '#78350f'],
        [1.0, '#1e293b']
      ], 'rgba(255,190,110,0.95)', 195, 58, 48);

      var envNightRT = bakeEnv([
        [0.0, '#020617'],
        [0.42, '#0f172a'],
        [0.52, '#1e293b'],
        [0.65, '#0f172a'],
        [1.0, '#020617']
      ], 'rgba(147,197,253,0.45)', 70, 34, 34);

      pmrem.dispose();
      return {
        day: envDayRT,
        sunset: envSunsetRT,
        night: envNightRT
      };
    } catch (e) {
      return null;
    }
  }

  // 5가지 하이엔드 한국 신축 아파트 건축 입면 패턴 (화이트 수직 프레임 + 딥 차콜 유리 커튼월)
  var APT_FACADE_STYLE_DEFS = [
    // 0: 하이엔드 수직 커튼월 트윈 베이 (광진/한강뷰 타워형 스타일)
    { slabRatio: 0.11, winTopPad: 0.04, winH: 0.78, windows: [{ x0: 0.11, x1: 0.45, mullions: [0.5] }, { x0: 0.55, x1: 0.89, mullions: [0.5] }] },
    // 1: 와이드 파노라마 커튼월 (신축 판상형)
    { slabRatio: 0.12, winTopPad: 0.04, winH: 0.76, windows: [{ x0: 0.12, x1: 0.88, mullions: [0.33, 0.67] }] },
    // 2: 3베이 수직 리듬 커튼월 (화이트 필라스터 강조)
    { slabRatio: 0.11, winTopPad: 0.04, winH: 0.78, windows: [{ x0: 0.10, x1: 0.30, mullions: [] }, { x0: 0.37, x1: 0.63, mullions: [0.5] }, { x0: 0.70, x1: 0.90, mullions: [] }] },
    // 3: 모던 슬림 리본 커튼월 (타워형 수평+수직 프레임)
    { slabRatio: 0.16, winTopPad: 0.04, winH: 0.68, windows: [{ x0: 0.10, x1: 0.90, mullions: [0.25, 0.5, 0.75] }] },
    // 4: 비대칭 광폭 거실창 + 마스터룸 창호
    { slabRatio: 0.12, winTopPad: 0.04, winH: 0.76, windows: [{ x0: 0.11, x1: 0.57, mullions: [0.5] }, { x0: 0.67, x1: 0.89, mullions: [] }] }
  ];

  function createAptFacadePBR(styleIdx) {
    var def = APT_FACADE_STYLE_DEFS[styleIdx % APT_FACADE_STYLE_DEFS.length];
    var size = 512;
    var dayC = document.createElement('canvas');
    var sunsetC = document.createElement('canvas');
    var nightC = document.createElement('canvas');
    var emC = document.createElement('canvas');
    var bumpC = document.createElement('canvas');
    var roughC = document.createElement('canvas');
    dayC.width = sunsetC.width = nightC.width = emC.width = bumpC.width = roughC.width = size;
    dayC.height = sunsetC.height = nightC.height = emC.height = bumpC.height = roughC.height = size;

    var dCtx = dayC.getContext('2d');
    var sCtx = sunsetC.getContext('2d');
    var nCtx = nightC.getContext('2d');
    var eCtx = emC.getContext('2d');
    var bCtx = bumpC.getContext('2d');
    var rCtx = roughC.getContext('2d');

    // 1) 베이스 외벽 도장 (하이엔드 건축 화이트 / 아이보리 프레임)
    dCtx.fillStyle = '#f8fafc';
    dCtx.fillRect(0, 0, size, size);
    sCtx.fillStyle = '#f6efe7';
    sCtx.fillRect(0, 0, size, size);
    nCtx.fillStyle = '#929eb3';
    nCtx.fillRect(0, 0, size, size);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = 'rgb(185,185,185)';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = 'rgb(210,210,210)';
    rCtx.fillRect(0, 0, size, size);

    // 미세 콘크리트/스터코 입자 노이즈
    var seed = 4219 + (styleIdx || 0) * 791;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    var grainCount = IS_MOBILE_PBR ? 900 : 1800;
    for (var g = 0; g < grainCount; g++) {
      var gx = rand() * size;
      var gy = rand() * size;
      var gw = 1 + rand() * 2.2;
      var ga = 0.018 + rand() * 0.028;
      var bright = rand() > 0.5 ? 255 : 145;
      dCtx.fillStyle = 'rgba(' + bright + ',' + bright + ',' + bright + ',' + ga + ')';
      dCtx.fillRect(gx, gy, gw, gw);
      sCtx.fillStyle = 'rgba(' + bright + ',' + bright + ',' + bright + ',' + ga + ')';
      sCtx.fillRect(gx, gy, gw, gw);
      var bv = Math.floor(158 + rand() * 20);
      bCtx.fillStyle = 'rgb(' + bv + ',' + bv + ',' + bv + ')';
      bCtx.fillRect(gx, gy, gw, gw);
    }

    // 1개층 높이 × 2세대 폭 (20m × 2.85m): 좌/우 세대 중 1세대 야간 점등 -> offset 0 / 0.5로 층별 분산
    var slabH = Math.round(size * def.slabRatio);
    dCtx.fillStyle = '#e3e7ed';
    dCtx.fillRect(0, 0, size, slabH);
    dCtx.fillStyle = 'rgba(15,23,42,0.12)';
    dCtx.fillRect(0, slabH, size, Math.max(2, Math.round(size * 0.016)));

    sCtx.fillStyle = '#e6ddd4';
    sCtx.fillRect(0, 0, size, slabH);
    sCtx.fillStyle = 'rgba(67,20,7,0.16)';
    sCtx.fillRect(0, slabH, size, Math.max(2, Math.round(size * 0.016)));

    nCtx.fillStyle = '#6f7a8f';
    nCtx.fillRect(0, 0, size, slabH);
    nCtx.fillStyle = 'rgba(2,6,23,0.32)';
    nCtx.fillRect(0, slabH, size, Math.max(2, Math.round(size * 0.016)));

    bCtx.fillStyle = 'rgb(225,225,225)';
    bCtx.fillRect(0, 0, size, slabH);
    bCtx.fillStyle = 'rgb(115,115,115)';
    bCtx.fillRect(0, slabH, size, Math.max(2, Math.round(size * 0.018)));
    rCtx.fillStyle = 'rgb(195,195,195)';
    rCtx.fillRect(0, 0, size, slabH);

    var warmPalettes = [
      ['#ffe5a8', '#f5b864'],
      ['#fff2cc', '#ffd180'],
      ['#ffdf9e', '#e8a856'],
      ['#dbeafe', '#93c5fd']
    ];
    var unitW = size / 2;
    var winY = slabH + Math.round(size * def.winTopPad);
    var winH = Math.round(size * def.winH);
    var frameT = Math.max(3, Math.round(size * 0.008));

    for (var uIdx = 0; uIdx < 2; uIdx++) {
      var ux0 = uIdx * unitW;
      // 하이엔드 수직 화이트 구조 프레임(필라스터) 강조 — 원경에서도 타워 수직 실루엣이 또렷하게 돋보임
      var colW = Math.max(8, Math.round(unitW * 0.06));
      dCtx.fillStyle = '#ffffff';
      dCtx.fillRect(ux0, 0, colW, size);
      dCtx.fillRect(ux0 + unitW - colW, 0, colW, size);
      dCtx.fillStyle = 'rgba(30,41,59,0.14)';
      dCtx.fillRect(ux0, 0, 2, size);
      sCtx.fillStyle = '#faf3eb';
      sCtx.fillRect(ux0, 0, colW, size);
      sCtx.fillRect(ux0 + unitW - colW, 0, colW, size);
      sCtx.fillStyle = 'rgba(30,41,59,0.14)';
      sCtx.fillRect(ux0, 0, 2, size);
      nCtx.fillStyle = '#a3aec2';
      nCtx.fillRect(ux0, 0, colW, size);
      nCtx.fillRect(ux0 + unitW - colW, 0, colW, size);
      nCtx.fillStyle = 'rgba(2,6,23,0.28)';
      nCtx.fillRect(ux0, 0, 2, size);
      bCtx.fillStyle = 'rgb(238,238,238)';
      bCtx.fillRect(ux0, 0, colW, size);
      bCtx.fillRect(ux0 + unitW - colW, 0, colW, size);

      var isUnitLit = (uIdx === 0);
      var pal = warmPalettes[(styleIdx + uIdx) % warmPalettes.length];

      for (var wi = 0; wi < def.windows.length; wi++) {
        var wSpec = def.windows[wi];
        var winX = Math.round(ux0 + wSpec.x0 * unitW);
        var winW = Math.round((wSpec.x1 - wSpec.x0) * unitW);

        // 다크 아노다이징 알루미늄 커튼월 프레임
        dCtx.fillStyle = '#1e293b';
        dCtx.fillRect(winX - frameT, winY - frameT, winW + frameT * 2, winH + frameT * 2);
        sCtx.fillStyle = '#2c2832';
        sCtx.fillRect(winX - frameT, winY - frameT, winW + frameT * 2, winH + frameT * 2);
        nCtx.fillStyle = '#0f172a';
        nCtx.fillRect(winX - frameT, winY - frameT, winW + frameT * 2, winH + frameT * 2);
        bCtx.fillStyle = 'rgb(198,198,198)';
        bCtx.fillRect(winX - frameT, winY - frameT, winW + frameT * 2, winH + frameT * 2);
        rCtx.fillStyle = 'rgb(88,88,88)';
        rCtx.fillRect(winX - frameT, winY - frameT, winW + frameT * 2, winH + frameT * 2);

        // 1) 주간 유리창 (딥 차콜-슬레이트 로이 커튼월 유리 -> 화이트 프레임과 선명한 하이엔드 대비)
        var dayGlass = dCtx.createLinearGradient(winX, winY, winX + winW * 0.2, winY + winH);
        dayGlass.addColorStop(0.0, '#364d63');
        dayGlass.addColorStop(0.42, '#213245');
        dayGlass.addColorStop(1.0, '#141f2d');
        dCtx.fillStyle = dayGlass;
        dCtx.fillRect(winX, winY, winW, winH);

        // 2) 노을 유리창
        var sunGlass = sCtx.createLinearGradient(winX, winY, winX, winY + winH);
        sunGlass.addColorStop(0.0, '#9a3412');
        sunGlass.addColorStop(0.38, '#ea580c');
        sunGlass.addColorStop(0.68, '#fb923c');
        sunGlass.addColorStop(1.0, '#312e81');
        sCtx.fillStyle = sunGlass;
        sCtx.fillRect(winX, winY, winW, winH);

        // 3) 야간 유리창 + 실내등 발광
        if (isUnitLit) {
          var litGrad = nCtx.createLinearGradient(winX, winY, winX, winY + winH);
          litGrad.addColorStop(0.0, pal[0]);
          litGrad.addColorStop(0.55, pal[1]);
          litGrad.addColorStop(1.0, '#b47432');
          nCtx.fillStyle = litGrad;
          nCtx.fillRect(winX, winY, winW, winH);

          var emGrad = eCtx.createLinearGradient(winX, winY, winX, winY + winH);
          emGrad.addColorStop(0.0, pal[0]);
          emGrad.addColorStop(0.60, pal[1]);
          emGrad.addColorStop(1.0, '#9a5b24');
          eCtx.fillStyle = emGrad;
          eCtx.fillRect(winX, winY, winW, winH);

          eCtx.fillStyle = 'rgba(0,0,0,0.20)';
          eCtx.fillRect(winX, winY, winW * 0.12, winH);
          eCtx.fillRect(winX + winW * 0.88, winY, winW * 0.12, winH);
        } else {
          var darkGlass = nCtx.createLinearGradient(winX, winY, winX, winY + winH);
          darkGlass.addColorStop(0.0, '#131f38');
          darkGlass.addColorStop(0.55, '#0b1324');
          darkGlass.addColorStop(1.0, '#070d1a');
          nCtx.fillStyle = darkGlass;
          nCtx.fillRect(winX, winY, winW, winH);
        }

        bCtx.fillStyle = 'rgb(74,74,74)';
        bCtx.fillRect(winX, winY, winW, winH);
        rCtx.fillStyle = 'rgb(24,24,24)';
        rCtx.fillRect(winX, winY, winW, winH);

        // 내부 멀리언
        var mullionW = Math.max(2, Math.round(size * 0.005));
        for (var mi = 0; mi < wSpec.mullions.length; mi++) {
          var mx = Math.round(winX + winW * wSpec.mullions[mi]);
          dCtx.fillStyle = '#334155'; dCtx.fillRect(mx, winY, mullionW, winH);
          sCtx.fillStyle = '#3b333a'; sCtx.fillRect(mx, winY, mullionW, winH);
          nCtx.fillStyle = '#1e293b'; nCtx.fillRect(mx, winY, mullionW, winH);
          eCtx.fillStyle = '#000000'; eCtx.fillRect(mx, winY, mullionW, winH);
          bCtx.fillStyle = 'rgb(185,185,185)'; bCtx.fillRect(mx, winY, mullionW, winH);
          rCtx.fillStyle = 'rgb(95,95,95)'; rCtx.fillRect(mx, winY, mullionW, winH);
        }

        // 하단 강화유리 발코니 난간 + 슬림 핸드레일
        var railY = Math.round(winY + winH * 0.68);
        var railH = Math.max(2, Math.round(winH * 0.04));
        dCtx.fillStyle = 'rgba(203,213,225,0.20)';
        dCtx.fillRect(winX, railY, winW, winY + winH - railY);
        dCtx.fillStyle = '#475569';
        dCtx.fillRect(winX, railY, winW, railH);

        sCtx.fillStyle = 'rgba(253,186,116,0.16)';
        sCtx.fillRect(winX, railY, winW, winY + winH - railY);
        sCtx.fillStyle = '#475569';
        sCtx.fillRect(winX, railY, winW, railH);

        nCtx.fillStyle = 'rgba(15,23,42,0.42)';
        nCtx.fillRect(winX, railY, winW, winY + winH - railY);
        nCtx.fillStyle = '#1e293b';
        nCtx.fillRect(winX, railY, winW, railH);
        eCtx.fillStyle = 'rgba(0,0,0,0.42)';
        eCtx.fillRect(winX, railY, winW, winY + winH - railY);
        eCtx.fillStyle = '#000000';
        eCtx.fillRect(winX, railY, winW, railH);

        bCtx.fillStyle = 'rgb(208,208,208)';
        bCtx.fillRect(winX, railY, winW, railH);
        rCtx.fillStyle = 'rgb(75,75,75)';
        rCtx.fillRect(winX, railY, winW, railH);
      }
    }

    var rx = 1 / 20.0;
    var ry = 1 / 2.85;
    var variantOffsets = [0, 0.5];
    return {
      mapDay: configurePBRTex(dayC, true, rx, ry, 0),
      mapSunset: configurePBRTex(sunsetC, true, rx, ry, 0),
      mapNightVariants: variantOffsets.map(function (ox) { return configurePBRTex(nightC, true, rx, ry, ox); }),
      emissiveVariants: variantOffsets.map(function (ox) { return configurePBRTex(emC, true, rx, ry, ox); }),
      bumpMap: configurePBRTex(bumpC, false, rx, ry, 0),
      roughnessMap: configurePBRTex(roughC, false, rx, ry, 0)
    };
  }

  function createStoneBaseFacadePBR() {
    var size = IS_MOBILE_PBR ? 512 : 512;
    var dayC = document.createElement('canvas');
    var sunsetC = document.createElement('canvas');
    var nightC = document.createElement('canvas');
    var emC = document.createElement('canvas');
    var bumpC = document.createElement('canvas');
    var roughC = document.createElement('canvas');
    dayC.width = sunsetC.width = nightC.width = emC.width = bumpC.width = roughC.width = size;
    dayC.height = sunsetC.height = nightC.height = emC.height = bumpC.height = roughC.height = size;

    var dCtx = dayC.getContext('2d');
    var sCtx = sunsetC.getContext('2d');
    var nCtx = nightC.getContext('2d');
    var eCtx = emC.getContext('2d');
    var bCtx = bumpC.getContext('2d');
    var rCtx = roughC.getContext('2d');

    // 포천석/화강석 기단부 석재 패널 (4x3 석재 블록)
    var seed = 8831;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, size, size);

    var sRows = 4, sCols = 4;
    var bw = size / sCols, bh = size / sRows;
    for (var r = 0; r < sRows; r++) {
      for (var c = 0; c < sCols; c++) {
        var delta = Math.floor((rand() - 0.5) * 18);
        var dBase = 138 + delta;
        dCtx.fillStyle = 'rgb(' + (dBase + 4) + ',' + (dBase + 2) + ',' + dBase + ')';
        dCtx.fillRect(c * bw, r * bh, bw, bh);

        sCtx.fillStyle = 'rgb(' + (dBase + 16) + ',' + (dBase + 2) + ',' + (dBase - 8) + ')';
        sCtx.fillRect(c * bw, r * bh, bw, bh);

        var nBase = 62 + Math.floor(delta * 0.5);
        nCtx.fillStyle = 'rgb(' + nBase + ',' + (nBase + 5) + ',' + (nBase + 14) + ')';
        nCtx.fillRect(c * bw, r * bh, bw, bh);

        bCtx.fillStyle = 'rgb(' + (175 + Math.floor(delta * 0.4)) + ',' + (175 + Math.floor(delta * 0.4)) + ',' + (175 + Math.floor(delta * 0.4)) + ')';
        bCtx.fillRect(c * bw, r * bh, bw, bh);

        rCtx.fillStyle = 'rgb(' + (185 + Math.floor(delta * 0.6)) + ',' + (185 + Math.floor(delta * 0.6)) + ',' + (185 + Math.floor(delta * 0.6)) + ')';
        rCtx.fillRect(c * bw, r * bh, bw, bh);

        // 석재 메지 줄눈
        dCtx.strokeStyle = 'rgba(30,41,59,0.28)';
        dCtx.lineWidth = 2;
        dCtx.strokeRect(c * bw, r * bh, bw, bh);
        sCtx.strokeStyle = 'rgba(30,41,59,0.32)';
        sCtx.lineWidth = 2;
        sCtx.strokeRect(c * bw, r * bh, bw, bh);
        nCtx.strokeStyle = 'rgba(2,6,23,0.45)';
        nCtx.lineWidth = 2;
        nCtx.strokeRect(c * bw, r * bh, bw, bh);
        bCtx.strokeStyle = 'rgb(85,85,85)';
        bCtx.lineWidth = 2;
        bCtx.strokeRect(c * bw, r * bh, bw, bh);
      }
    }

    // 기단부 로비/저층 대형 유리창 (중앙 1베이)
    var lx = Math.round(size * 0.22), lw = Math.round(size * 0.56);
    var ly = Math.round(size * 0.24), lh = Math.round(size * 0.58);
    dCtx.fillStyle = '#1e293b';
    dCtx.fillRect(lx - 4, ly - 4, lw + 8, lh + 8);
    dCtx.fillStyle = '#2b445f';
    dCtx.fillRect(lx, ly, lw, lh);
    sCtx.fillStyle = '#3b333a';
    sCtx.fillRect(lx - 4, ly - 4, lw + 8, lh + 8);
    sCtx.fillStyle = '#c2410c';
    sCtx.fillRect(lx, ly, lw, lh);
    nCtx.fillStyle = '#1e293b';
    nCtx.fillRect(lx - 4, ly - 4, lw + 8, lh + 8);
    nCtx.fillStyle = '#ffd996';
    nCtx.fillRect(lx, ly, lw, lh);
    eCtx.fillStyle = '#ffcf7d';
    eCtx.fillRect(lx, ly, lw, lh);
    bCtx.fillStyle = 'rgb(65,65,65)';
    bCtx.fillRect(lx, ly, lw, lh);
    rCtx.fillStyle = 'rgb(22,22,22)';
    rCtx.fillRect(lx, ly, lw, lh);

    // 로비 유리 멀리언
    var mx = Math.round(lx + lw * 0.5);
    [dCtx, sCtx, nCtx].forEach(function (c2) {
      c2.fillStyle = '#1e293b';
      c2.fillRect(mx - 2, ly, 4, lh);
    });
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(mx - 2, ly, 4, lh);

    var rx = 1 / 4.2;
    var ry = 1 / 3.0;
    return {
      mapDay: configurePBRTex(dayC, true, rx, ry),
      mapSunset: configurePBRTex(sunsetC, true, rx, ry),
      mapNight: configurePBRTex(nightC, true, rx, ry),
      emissiveMapNight: configurePBRTex(emC, true, rx, ry),
      bumpMap: configurePBRTex(bumpC, false, rx, ry),
      roughnessMap: configurePBRTex(roughC, false, rx, ry)
    };
  }

  function createRooftopPBR() {
    var size = 512;
    var diffC = document.createElement('canvas');
    var bumpC = document.createElement('canvas');
    var roughC = document.createElement('canvas');
    diffC.width = bumpC.width = roughC.width = size;
    diffC.height = bumpC.height = roughC.height = size;
    var dCtx = diffC.getContext('2d');
    var bCtx = bumpC.getContext('2d');
    var rCtx = roughC.getContext('2d');

    // 차분한 건축 콘크리트/방수 옥상 바닥
    dCtx.fillStyle = '#cfd6de';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = 'rgb(165,165,165)';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = 'rgb(212,212,212)';
    rCtx.fillRect(0, 0, size, size);

    var seed = 3191;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    for (var i = 0; i < 1600; i++) {
      var x = rand() * size, y = rand() * size, w = 1 + rand() * 3;
      var v = Math.floor(195 + rand() * 25);
      dCtx.fillStyle = 'rgba(' + v + ',' + (v + 3) + ',' + (v + 6) + ',0.25)';
      dCtx.fillRect(x, y, w, w);
      var bv = Math.floor(150 + rand() * 30);
      bCtx.fillStyle = 'rgb(' + bv + ',' + bv + ',' + bv + ')';
      bCtx.fillRect(x, y, w, w);
    }

    var rxy = 1 / 6.0;
    return {
      map: configurePBRTex(diffC, true, rxy, rxy),
      bumpMap: configurePBRTex(bumpC, false, rxy, rxy),
      roughnessMap: configurePBRTex(roughC, false, rxy, rxy)
    };
  }

  function createNeighborFacadePBR() {
    var size = 512;
    var diffC = document.createElement('canvas');
    var emC = document.createElement('canvas');
    var bumpC = document.createElement('canvas');
    diffC.width = emC.width = bumpC.width = size;
    diffC.height = emC.height = bumpC.height = size;
    var dCtx = diffC.getContext('2d');
    var eCtx = emC.getContext('2d');
    var bCtx = bumpC.getContext('2d');

    // 따뜻한 건축 콘크리트/스터코 외벽 베이스
    dCtx.fillStyle = '#dddad3';
    dCtx.fillRect(0, 0, size, size);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = 'rgb(180,180,180)';
    bCtx.fillRect(0, 0, size, size);

    // 미세 콘크리트/벽돌 입자 질감
    var nSeed = 5173;
    function nRand() {
      nSeed = (nSeed * 16807) % 2147483647;
      return (nSeed - 1) / 2147483646;
    }
    for (var g = 0; g < 1400; g++) {
      var gx = nRand() * size, gy = nRand() * size, gw = 1 + nRand() * 3;
      var v = nRand() > 0.5 ? 245 : 130;
      dCtx.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.045)';
      dCtx.fillRect(gx, gy, gw, gw);
    }

    // 실사풍 주변 건물 입면 (4개층 × 3베이: 슬래브 라인 + 창틀 깊이 + 딥 슬레이트 유리)
    var nRows = 4, nCols = 3;
    var cw = size / nCols, ch = size / nRows;
    for (var r = 0; r < nRows; r++) {
      // 층간 슬래브 & 하단 음영
      dCtx.fillStyle = '#eae7e0';
      dCtx.fillRect(0, r * ch, size, Math.round(ch * 0.14));
      dCtx.fillStyle = 'rgba(30,41,59,0.16)';
      dCtx.fillRect(0, r * ch + Math.round(ch * 0.14), size, 3);
      bCtx.fillStyle = 'rgb(220,220,220)';
      bCtx.fillRect(0, r * ch, size, Math.round(ch * 0.14));

      for (var c = 0; c < nCols; c++) {
        var padX = Math.round(cw * 0.14);
        var wx = Math.round(c * cw + padX);
        var wy = Math.round(r * ch + ch * 0.24);
        var ww = Math.round(cw - padX * 2);
        var wh = Math.round(ch * 0.56);

        // 창틀 외곽
        dCtx.fillStyle = '#475569';
        dCtx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
        // 창유리 그라데이션 (어두운 실내+하늘 반사)
        var wg = dCtx.createLinearGradient(wx, wy, wx, wy + wh);
        wg.addColorStop(0.0, '#647991');
        wg.addColorStop(0.5, '#46586d');
        wg.addColorStop(1.0, '#364557');
        dCtx.fillStyle = wg;
        dCtx.fillRect(wx, wy, ww, wh);
        // 중앙 멀리언
        dCtx.fillStyle = 'rgba(226,232,240,0.35)';
        dCtx.fillRect(Math.round(wx + ww * 0.5) - 1, wy, 2, wh);

        bCtx.fillStyle = 'rgb(108,108,108)';
        bCtx.fillRect(wx, wy, ww, wh);
        if ((r + c) % 3 === 0) {
          eCtx.fillStyle = r % 2 === 0 ? '#ffd89b' : '#cbd5e1';
          eCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
        }
      }
    }

    var rx = 1 / 14.0, ry = 1 / 11.4;
    return {
      map: configurePBRTex(diffC, true, rx, ry),
      emissiveMap: configurePBRTex(emC, true, rx, ry),
      bumpMap: configurePBRTex(bumpC, false, rx, ry)
    };
  }

  var archEnvMaps = createArchitecturalEnvMaps();
  if (archEnvMaps && archEnvMaps.day) {
    scene.environment = archEnvMaps.day.texture;
  }
  var aptFacadePBRStyles = [0, 1, 2, 3, 4].map(function (si) { return createAptFacadePBR(si); });
  var aptFacadePBR = aptFacadePBRStyles[0];
  var stoneBasePBR = createStoneBaseFacadePBR();
  var rooftopPBR = createRooftopPBR();
  var neighborFacadePBR = createNeighborFacadePBR();
  var currentArchTimePhase = 'day';

  var controls = new THREE.OrbitControls(camera, renderer.domElement);
  window.debugControls = controls;
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 45;       // 최소 줌인 한계: 건물 벽체 뚫림 방지
  controls.maxDistance = 1050;     // 최대 줌아웃 한계: [대책 4] 1km 생활권 반경원(1000m)을 정밀하게 조망하면서 바닥판 외곽선 노출 방지
  controls.minPolarAngle = 0.05;   // 수직 짐벌락 방지 (~2.8도)
  controls.maxPolarAngle = 1.455;  // 초기 동적 틸트 기본값 (~83.4도)

  // =========================================================================
  // ★ [방안 2 & 대책 4] 카메라 거리 연동 동적 틸트 앵글 & 줌 락 시스템 (Dynamic Angle & Zoom Clamp) ★
  // - 근거리(50m~180m): 단지 안에서 고층 빌딩과 하늘/태양을 올려다볼 수 있도록 최대 83.4°까지 시원하게 개방
  // - 원거리(800m~980m): 멀어질수록 최대 틸트각을 56.4°(조감도 각도)로 부드럽게 유도하여 바닥 끝선/한계점 노출 원천 차단
  // =========================================================================
  function getDynamicMaxPolarAngle(dist) {
    var nearDist = 180;   // 근거리 임계치 (m)
    var farDist = 980;    // [대책 4] 원거리 임계치 (m): 최대 줌아웃(1050m) 도달 전 980m부터 조감도 앵글(56.4°) 완벽 고정
    var maxAngle = 1.455; // 근거리 최대 틸트: ~83.4° (Math.PI / 2 - 0.116)
    var minAngle = 0.985; // 원거리 최대 틸트: ~56.4° (조감도 앵글)

    if (dist <= nearDist) return maxAngle;
    if (dist >= farDist) return minAngle;

    var t = (dist - nearDist) / (farDist - nearDist);
    // Smoothstep Hermite 보간으로 부드러운 가변 전환 (3t^2 - 2t^3)
    var s = t * t * (3 - 2 * t);
    return maxAngle - s * (maxAngle - minAngle);
  }

  function updateDynamicCameraClamp() {
    if (!controls || !controls.enabled) return;
    var dist = camera.position.distanceTo(controls.target);
    var cosPolarAngle = (camera.position.y - controls.target.y) / Math.max(0.001, dist);
    var currentPolarAngle = Math.acos(Math.max(-1, Math.min(1, cosPolarAngle)));
    if (isPOVMode) {
      controls.minDistance = Math.min(45, Math.max(5, dist * 0.5));
      controls.maxPolarAngle = Math.max(1.455, Math.min(Math.PI * 0.495, currentPolarAngle + 0.02));
      return;
    }
    var maxPolarAngle = getDynamicMaxPolarAngle(dist);
    controls.maxPolarAngle = Math.max(maxPolarAngle, currentPolarAngle);
  }

  controls.addEventListener('change', updateDynamicCameraClamp);

  // --- 2. 신카이 마코토(Makoto Shinkai) 스타일 애니메이션 하늘 돔 ---
  var skyCanvas = document.createElement('canvas');
  skyCanvas.width = 2048;
  skyCanvas.height = 1024;
  window.debugSkyCanvas = skyCanvas;
  var skyCtx = skyCanvas.getContext('2d');
  var skyTexture = new THREE.CanvasTexture(skyCanvas);
  skyTexture.encoding = THREE.sRGBEncoding;

  // 2026-12-14: A안 정식 적용 (상단 하늘 파노라마 + 360도 원통 스카이라인 + 도넛형 외곽 지반 + 카메라 거리 포그 제거)
  var horizonFogColor = new THREE.Color(0xe6e4dc);
  scene.fog = null;
  var bgTestOuterApron = null;
  var bgTestApronCanvas = null;
  var bgTestApronTex = null;
  var bgTestSkylineMesh = null;
  var bgTestSkylineMat = null;

  function updateBgTestEnvironmentColors(isNight, isTwilight) {
    if (bgTestApronCanvas && bgTestApronTex) {
      var actx = bgTestApronCanvas.getContext('2d');
      var aw = bgTestApronCanvas.width;
      var ah = bgTestApronCanvas.height;
      var g = actx.createRadialGradient(aw / 2, ah / 2, aw * 0.22, aw / 2, ah / 2, aw * 0.495);
      if (isNight) {
        g.addColorStop(0.0, '#162238');
        g.addColorStop(0.6, '#172540');
        g.addColorStop(1.0, '#192948');
      } else if (isTwilight) {
        g.addColorStop(0.0, '#d8c3ae');
        g.addColorStop(0.6, '#e5b592');
        g.addColorStop(1.0, '#eda97c');
      } else {
        g.addColorStop(0.0, '#dce5ee');
        g.addColorStop(0.55, '#d1e3f2');
        g.addColorStop(1.0, '#c6dff2');
      }
      actx.fillStyle = g;
      actx.fillRect(0, 0, aw, ah);
      bgTestApronTex.needsUpdate = true;
    }
    if (bgTestSkylineMat) {
      if (isNight) {
        bgTestSkylineMat.color.setHex(0x283c5e);
        bgTestSkylineMat.opacity = 0.85;
      } else if (isTwilight) {
        bgTestSkylineMat.color.setHex(0xf2bfa0);
        bgTestSkylineMat.opacity = 0.96;
      } else {
        bgTestSkylineMat.color.setHex(0xffffff);
        bgTestSkylineMat.opacity = 0.98;
      }
      bgTestSkylineMat.needsUpdate = true;
    }
  }
  var daySkyTexture = null;
  var twilightOverlay;
  var nightStarField = [];
  for (var nightStarIndex = 0; nightStarIndex < 360; nightStarIndex++) {
    var starColorVariation = Math.random();
    nightStarField.push({
      x: Math.random(),
      y: Math.random() * 0.72,
      radius: 0.5 + Math.random() * 0.5,
      alpha: 0.72 + Math.random() * 0.28,
      color: starColorVariation > 0.88 ? '255, 240, 218' : (starColorVariation < 0.2 ? '210, 232, 255' : '248, 251, 255'),
      sparkle: Math.random() < 0.03,
      sparkleLength: 2.4 + Math.random() * 1.2
    });
  }

  function renderShinkaiSky(hour) {
    var w = skyCanvas.width, h = skyCanvas.height;
    var isTwilight = (hour >= 16.75 && hour <= 18.5) || (hour >= 6.5 && hour <= 7.5);
    var isNightSky = typeof isNightMode === 'boolean' ? isNightMode : (hour < 6.5 || hour >= 18.5);

    if (isNightSky) {
      if (twilightOverlay) twilightOverlay.visible = false;
      var nightGrad = skyCtx.createLinearGradient(0, 0, 0, h);
      nightGrad.addColorStop(0.0, '#030817');
      nightGrad.addColorStop(0.38, '#0b1730');
      nightGrad.addColorStop(0.72, '#172747');
      nightGrad.addColorStop(1.0, '#263653');
      skyCtx.fillStyle = nightGrad;
      skyCtx.fillRect(0, 0, w, h);

      for (var starIndex = 0; starIndex < nightStarField.length; starIndex++) {
        var star = nightStarField[starIndex];
        var starX = Math.round(star.x * w);
        var starY = Math.round(star.y * h);
        skyCtx.fillStyle = 'rgba(' + star.color + ', ' + star.alpha.toFixed(2) + ')';

        if (star.sparkle) {
          var sparkleLength = star.sparkleLength;
          var sparkleWidth = 0.45;
          skyCtx.beginPath();
          skyCtx.moveTo(starX, starY - sparkleLength);
          skyCtx.lineTo(starX + sparkleWidth, starY - sparkleWidth);
          skyCtx.lineTo(starX + sparkleLength, starY);
          skyCtx.lineTo(starX + sparkleWidth, starY + sparkleWidth);
          skyCtx.lineTo(starX, starY + sparkleLength);
          skyCtx.lineTo(starX - sparkleWidth, starY + sparkleWidth);
          skyCtx.lineTo(starX - sparkleLength, starY);
          skyCtx.lineTo(starX - sparkleWidth, starY - sparkleWidth);
          skyCtx.closePath();
          skyCtx.fill();
        } else {
          skyCtx.beginPath();
          skyCtx.arc(starX, starY, star.radius, 0, Math.PI * 2);
          skyCtx.fill();
        }
      }

      updateBgTestEnvironmentColors(true, false);
      skyTexture.needsUpdate = true;
      if (scene.fog) scene.fog.color.setHex(0x172747);
      scene.background = new THREE.Color(0x030817);
      if (skyDome && skyMat) {
        skyMat.map = skyTexture;
        skyMat.needsUpdate = true;
        skyDome.visible = true;
      }
      return;
    }

    // 1. 대기 그라데이션 (신카이 마코토 특유의 깊고 채도 높은 서머 블루)
    var skyGrad = skyCtx.createLinearGradient(0, 0, 0, h);
    if (isTwilight) {
      // 황혼 노을 (카타와레도키)
      skyGrad.addColorStop(0.0, '#161942');
      skyGrad.addColorStop(0.24, '#2f2c69');
      skyGrad.addColorStop(0.48, '#693f77');
      skyGrad.addColorStop(0.68, '#bf5567');
      skyGrad.addColorStop(0.84, '#f88c52');
      skyGrad.addColorStop(0.96, '#fed384');
      skyGrad.addColorStop(1.0, '#ffe8ba');
      if (scene.fog) scene.fog.color.setHex(0xf88c52);
    } else {
      // 눈부시게 푸르고 선명한 코발트 사파이어 -> 여름 아주르 블루
      skyGrad.addColorStop(0.0, '#063d75');  // 깊은 사파이어 블루
      skyGrad.addColorStop(0.25, '#126bb8'); // 선명한 코발트
      skyGrad.addColorStop(0.50, '#2998e8'); // 아주르 블루
      skyGrad.addColorStop(0.70, '#56bdfa'); // 청량한 터콰이즈
      skyGrad.addColorStop(0.88, '#9fe1fd'); // 밝은 대기 헤이즈
      skyGrad.addColorStop(1.0, '#dff3fe');  // 지평선 수채화 블룸
      if (scene.fog) scene.fog.color.setHex(0xe6e4dc);
    }
    skyCtx.fillStyle = skyGrad;
    skyCtx.fillRect(0, 0, w, h);

    // 2. 신카이 마코토 시그니처: 지평선 위로 우뚝 솟은 조형적인 적란운(뭉게구름 타워)
    // 수채화/디지털 매트페인팅 기법의 다중 볼륨 셰이딩 (라벤더 섀도우 -> 파스텔 스카이 -> 순백 림)
    function drawShinkaiCloudTower(cx, cy, scale) {
      skyCtx.save();

      var puffs = [
        // 기단부 (좌우 베이스)
        { dx: -110, dy: 65, r: 90 },
        { dx: 110, dy: 70, r: 85 },
        { dx: -55, dy: 45, r: 105 },
        { dx: 55, dy: 50, r: 100 },
        // 중앙 볼륨
        { dx: -40, dy: -15, r: 115 },
        { dx: 40, dy: -10, r: 120 },
        { dx: 0, dy: -55, r: 130 },
        // 중간 상단 볼륨
        { dx: -30, dy: -125, r: 105 },
        { dx: 30, dy: -130, r: 110 },
        // 최상단 솟아오른 크라운 (우뚝 선 적란운 봉우리)
        { dx: -15, dy: -195, r: 95 },
        { dx: 20, dy: -205, r: 100 },
        { dx: 0, dy: -260, r: 85 }
      ];

      // Layer 1: 몽환적인 라벤더/바이올렛 페리윙클 언더섀도우 (입체감과 애니메이션 감성의 핵심)
      skyCtx.fillStyle = isTwilight ? '#4a2c52' : '#556d92';
      puffs.forEach(function (p) {
        skyCtx.beginPath();
        skyCtx.arc(cx + p.dx * scale, cy + (p.dy + 32) * scale, p.r * scale * 1.06, 0, Math.PI * 2);
        skyCtx.fill();
      });
      skyCtx.beginPath();
      skyCtx.ellipse(cx, cy + 100 * scale, 180 * scale, 50 * scale, 0, 0, Math.PI * 2);
      skyCtx.fill();

      // Layer 2: 중간 파스텔 스카이 톤 (부드러운 볼륨감)
      skyCtx.fillStyle = isTwilight ? '#8a5c7c' : '#9ec9f5';
      puffs.forEach(function (p) {
        skyCtx.beginPath();
        skyCtx.arc(cx + p.dx * scale, cy + (p.dy + 12) * scale, p.r * scale * 0.98, 0, Math.PI * 2);
        skyCtx.fill();
      });

      // Layer 3: 내부 볼륨 하이라이트 (햇빛을 머금은 팽창하는 솜사탕 입체감)
      skyCtx.fillStyle = isTwilight ? '#d498aa' : '#d8ebfd';
      puffs.forEach(function (p) {
        skyCtx.beginPath();
        skyCtx.arc(cx + (p.dx - 8) * scale, cy + (p.dy - 4) * scale, p.r * scale * 0.88, 0, Math.PI * 2);
        skyCtx.fill();
      });

      // Layer 4: 햇빛을 직접 받는 순백 림 볼륨 (하이라이트)
      skyCtx.fillStyle = isTwilight ? '#ffddb8' : '#ffffff';
      puffs.forEach(function (p) {
        skyCtx.beginPath();
        skyCtx.arc(cx + (p.dx - 12) * scale, cy + (p.dy - 16) * scale, p.r * scale * 0.78, 0, Math.PI * 2);
        skyCtx.fill();
      });

      // Layer 5: 눈부신 은빛 림 라이트 (최상단 크라운 봉우리)
      skyCtx.fillStyle = '#ffffff';
      [puffs[7], puffs[8], puffs[9], puffs[10], puffs[11]].forEach(function (p) {
        skyCtx.beginPath();
        skyCtx.arc(cx + (p.dx - 16) * scale, cy + (p.dy - 26) * scale, p.r * scale * 0.65, 0, Math.PI * 2);
        skyCtx.fill();
      });

      skyCtx.restore();
    }

    // 신카이 구도: 화면 중앙 좌측 상공에 웅장한 적란운 타워와 우측 타워 배치
    drawShinkaiCloudTower(w * 0.20, h * 0.64, 1.30);
    drawShinkaiCloudTower(w * 0.62, h * 0.60, 1.45);
    drawShinkaiCloudTower(w * 0.88, h * 0.66, 1.15);

    // 3. 상공 권운(비행기운 / Cirrus Streaks)
    skyCtx.save();
    skyCtx.strokeStyle = isTwilight ? 'rgba(255, 220, 190, 0.45)' : 'rgba(255, 255, 255, 0.75)';
    skyCtx.lineWidth = 14;
    skyCtx.lineCap = 'round';
    for (var i = 0; i < 7; i++) {
      var sx = (i * 310) % w;
      var sy = 70 + (i * 35);
      skyCtx.beginPath();
      skyCtx.moveTo(sx, sy);
      skyCtx.bezierCurveTo(sx + 100, sy - 25, sx + 200, sy + 22, sx + 320, sy - 15);
      skyCtx.stroke();
    }
    skyCtx.restore();

    // 4. 대기를 관통하는 신카이 시그니처 빛줄기(God-Rays / Crepuscular Rays)
    var sunX = isTwilight ? w * 0.74 : w * 0.76;
    var sunY = isTwilight ? h * 0.48 : h * 0.25;
    skyCtx.save();
    skyCtx.globalCompositeOperation = 'screen';
    for (var r = 0; r < 7; r++) {
      var angle = 0.52 + (r * 0.15);
      var rayLen = 950;
      var gradRay = skyCtx.createLinearGradient(sunX, sunY, sunX + Math.cos(angle) * rayLen, sunY + Math.sin(angle) * rayLen);
      gradRay.addColorStop(0.0, isTwilight ? 'rgba(255, 200, 140, 0.32)' : 'rgba(255, 250, 230, 0.28)');
      gradRay.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
      skyCtx.fillStyle = gradRay;
      skyCtx.beginPath();
      skyCtx.moveTo(sunX, sunY);
      skyCtx.arc(sunX, sunY, rayLen, angle - 0.045, angle + 0.045);
      skyCtx.closePath();
      skyCtx.fill();
    }
    skyCtx.restore();

    // 5. 찬란한 태양 렌즈 플레어 & 코로나 버스트
    var sunGrad = skyCtx.createRadialGradient(sunX, sunY, 15, sunX, sunY, 360);
    sunGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    sunGrad.addColorStop(0.14, isTwilight ? 'rgba(255, 215, 130, 0.95)' : 'rgba(255, 248, 225, 0.98)');
    sunGrad.addColorStop(0.40, isTwilight ? 'rgba(255, 120, 80, 0.38)' : 'rgba(180, 235, 255, 0.42)');
    sunGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    skyCtx.fillStyle = sunGrad;
    skyCtx.beginPath();
    skyCtx.arc(sunX, sunY, 360, 0, Math.PI * 2);
    skyCtx.fill();

    updateBgTestEnvironmentColors(false, isTwilight);

    skyTexture.needsUpdate = true;
    if (scene.fog) scene.fog.color.setHex(isTwilight ? 0xf88c52 : 0xe6e4dc);
    if (daySkyTexture) {
      scene.background = daySkyTexture;
      if (skyDome) skyDome.visible = false;
    } else if (skyDome) {
      skyDome.visible = true;
    }
    if (twilightOverlay) {
      twilightOverlay.visible = !!daySkyTexture && isTwilight;
      twilightOverlay.material.opacity = twilightOverlay.visible ? 0.31 : 0;
    }
  }

  renderShinkaiSky(14.0);

  // 3D 스카이 돔 지오메트리: 반경 5500으로 배치하여 1km+ 확장 지반을 완전히 감쌈
  var skyGeo = new THREE.SphereGeometry(5500, 48, 32);
  var skyMat = new THREE.MeshBasicMaterial({
    map: skyTexture,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false // 하늘 돔 자체는 포그에 가려지지 않음
  });
  var skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);
  twilightOverlay = new THREE.Mesh(
    new THREE.SphereGeometry(5480, 48, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    })
  );
  twilightOverlay.visible = false;
  scene.add(twilightOverlay);

  // 사용자가 지정한 '햇살 비추는 도시의 하늘' 4096x2048 고해상도 파노라마 텍스처 로드 (sunlit_city_sky_4096.jpg)
  // 카메라 줌에 상관없이 배경 이미지가 항상 동일한 원근/스케일로 유지되도록 scene.background(Equirectangular) 적용
  var skyTexLoader = new THREE.TextureLoader();
  skyTexLoader.load('assets/images/sunlit_city_sky_4096.jpg', function (loadedTex) {
    if (loadedTex.image) {
      var img = loadedTex.image;
      var iw = img.naturalWidth || img.width || 4096;
      var ih = img.naturalHeight || img.height || 2048;

      // 1) 상단 순수 하늘+구름 영역(0~45.8%)만 추출한 깨끗한 배경 파노라마 생성 (거대 2D 아파트 벽 제거)
      var cleanSkyCanvas = document.createElement('canvas');
      cleanSkyCanvas.width = 2048;
      cleanSkyCanvas.height = 1024;
      var cCtx = cleanSkyCanvas.getContext('2d');
      cCtx.drawImage(img, 0, 0, iw, Math.round(ih * 0.458), 0, 0, 2048, 520);
      var hGrad = cCtx.createLinearGradient(0, 445, 0, 525);
      hGrad.addColorStop(0.0, 'rgba(198, 223, 242, 0)');
      hGrad.addColorStop(1.0, '#c6dff2');
      cCtx.fillStyle = hGrad;
      cCtx.fillRect(0, 445, 2048, 85);
      cCtx.fillStyle = '#c6dff2';
      cCtx.fillRect(0, 520, 2048, 504);

      var cleanSkyTex = new THREE.CanvasTexture(cleanSkyCanvas);
      cleanSkyTex.encoding = THREE.sRGBEncoding;
      cleanSkyTex.mapping = THREE.EquirectangularReflectionMapping;
      cleanSkyTex.minFilter = THREE.LinearFilter;
      cleanSkyTex.magFilter = THREE.LinearFilter;
      daySkyTexture = cleanSkyTex;

      // 2) 산능선+아파트 스카이라인 띠(45.0%~52.6%)만 크롭해 360도 원통(반경 2,400m, 높이 185m)에 실제 비율로 밀착 매핑
      var bandCanvas = document.createElement('canvas');
      bandCanvas.width = 2048;
      bandCanvas.height = 256;
      var bCtx = bandCanvas.getContext('2d');
      var srcY = Math.round(ih * 0.450);
      var srcH = Math.round(ih * 0.076);
      bCtx.drawImage(img, 0, srcY, iw, srcH, 0, 0, 2048, 256);
      // 상단 0~24% 부드러운 알파 페이드아웃 (하늘 배경과 이음새 없이 융합)
      bCtx.globalCompositeOperation = 'destination-in';
      var alphaGrad = bCtx.createLinearGradient(0, 0, 0, 256);
      alphaGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
      alphaGrad.addColorStop(0.24, 'rgba(0,0,0,1)');
      alphaGrad.addColorStop(1.0, 'rgba(0,0,0,1)');
      bCtx.fillStyle = alphaGrad;
      bCtx.fillRect(0, 0, 2048, 256);
      bCtx.globalCompositeOperation = 'source-over';

      var bandTex = new THREE.CanvasTexture(bandCanvas);
      bandTex.encoding = THREE.sRGBEncoding;
      bandTex.wrapS = THREE.RepeatWrapping;
      bandTex.wrapT = THREE.ClampToEdgeWrapping;
      bandTex.repeat.set(2, 1); // 가로 2회 반복으로 아파트 폭을 실제 비율에 맞게 슬림화
      bandTex.minFilter = THREE.LinearFilter;
      bandTex.magFilter = THREE.LinearFilter;

      if (bgTestSkylineMat) {
        bgTestSkylineMat.map = bandTex;
        bgTestSkylineMat.needsUpdate = true;
      }
      renderShinkaiSky(currentHour);
      return;
    }

    loadedTex.encoding = THREE.sRGBEncoding;
    loadedTex.mapping = THREE.EquirectangularReflectionMapping;
    loadedTex.minFilter = THREE.LinearFilter;
    loadedTex.magFilter = THREE.LinearFilter;
    loadedTex.generateMipmaps = true;
    daySkyTexture = loadedTex;
    renderShinkaiSky(currentHour);
  }, undefined, function (err) {
    console.warn("[3D View] Sunlit city sky texture fallback:", err);
  });

  // --- 3. 조명 & 태양 일조 시뮬레이션 ---
  // 빛은 약간 부드럽게 완화하고 반사광(간접광)을 대폭 낮추어 건물 그림자가 짙고 강렬하게 드리워지도록 세팅
  var hemiLight = new THREE.HemisphereLight(0xd4e6f8, 0xa39e93, 0.28);
  scene.add(hemiLight);

  var ambientLight = new THREE.AmbientLight(0xf3f1eb, 0.06);
  scene.add(ambientLight);

  // 직사 태양광: 0.92로 정오 하이라이트 클리핑을 억제하고 그림자와의 명암 대비(Contrast)를 확보
  var sunLight = new THREE.DirectionalLight(0xfff5e4, 0.92);
  sunLight.castShadow = true;
  var shadowRes = IS_MOBILE_PBR ? 2048 : 4096;
  sunLight.shadow.mapSize.width = shadowRes;
  sunLight.shadow.mapSize.height = shadowRes;
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 2800;
  var d = 700; // 대단지(헬리오시티 등) 전체를 커버하는 넓은 그림자 뷰볼륨
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.00018;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  var now = new Date();
  var __c3dQs = new URLSearchParams(window.location.search || '');
  var __c3dForceDaytime = Boolean(window.__COMPLEX3D_FORCE_DAYTIME) || __c3dQs.get('daytime') === '1' || __c3dQs.get('clean') === '1';
  var currentHour = __c3dForceDaytime ? 12.5 : (now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600);
  var currentSeason = 'equinox';
  var isNightMode = false;
  var currentWireframeHex = 0x1e293b;
  var celestialBody = 'sun';

  // --- 3-1. 3D 태양 아이콘 오브젝트 (눈부심 없는 정갈한 ☀️ 그래픽 태양 아이콘 - 2배 크기 & 고해상도) ---
  function createSunIconTexture() {
    var c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    var ctx = c.getContext('2d');
    var cx = 256, cy = 256;

    // 1. 은은하고 부드러운 외곽 온기 링 (눈부신 백색 플레어 제거, 절제된 황금빛 아우라)
    var auraGrad = ctx.createRadialGradient(cx, cy, 64, cx, cy, 176);
    auraGrad.addColorStop(0.0, 'rgba(251, 191, 36, 0.40)');
    auraGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.15)');
    auraGrad.addColorStop(1.0, 'rgba(245, 158, 11, 0.0)');
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 176, 0, Math.PI * 2);
    ctx.fill();

    // 2. 8개의 정갈한 태양 광선 (모던 그래픽 아이콘 스타일 - 선명한 굵기)
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    for (var i = 0; i < 8; i++) {
      var angle = (i * Math.PI) / 4;
      var r1 = 96;
      var r2 = 132;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
      ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2);
      ctx.stroke();
    }

    // 3. 단정하고 선명한 황금빛 태양 원반 코어 (눈부시지 않은 따뜻한 앰버 골드)
    var coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 72);
    coreGrad.addColorStop(0.0, '#fffbeb'); // 부드러운 웜 화이트 중심
    coreGrad.addColorStop(0.45, '#fef08a'); // 따스한 레몬 골드
    coreGrad.addColorStop(0.85, '#f59e0b'); // 선명한 앰버 골드
    coreGrad.addColorStop(1.0, '#d97706'); // 단정한 오렌지 골드 림
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 72, 0, Math.PI * 2);
    ctx.fill();

    // 4. 또렷한 외곽 라인
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 70, 0, Math.PI * 2);
    ctx.stroke();

    return new THREE.CanvasTexture(c);
  }

  var sunSpriteMat = new THREE.SpriteMaterial({
    map: createSunIconTexture(),
    color: 0xffffff,
    transparent: true,
    blending: THREE.NormalBlending, // AdditiveBlending 제거! 배경 하늘을 탈색시키지 않고 아이콘만 얹힘
    depthWrite: false
  });
  var sunSprite = new THREE.Sprite(sunSpriteMat);
  sunSprite.scale.set(260, 260, 1); // 요청에 따라 2배 크기로 확대 (기존 130 -> 260)
  sunSprite.renderOrder = 9995; // 궤적 튜브보다 앞쪽에 그려지도록 높은 우선순위 부여
  scene.add(sunSprite);

  var sunUnitDir = new THREE.Vector3(0, 1, 0);
  var moonUnitDir = new THREE.Vector3(0, 1, 0);

  function createMoonIconTexture() {
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    var ctx = canvas.getContext('2d');
    var cx = 256, cy = 256;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 132, 0, Math.PI * 2);
    ctx.clip();
    var moonGrad = ctx.createRadialGradient(cx - 36, cy - 40, 8, cx, cy, 142);
    moonGrad.addColorStop(0, '#ffffff');
    moonGrad.addColorStop(0.7, '#e0e7ff');
    moonGrad.addColorStop(1, '#a5b4fc');
    ctx.fillStyle = moonGrad;
    ctx.fillRect(cx - 140, cy - 140, 280, 280);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(30, 41, 59, 0.78)';
    ctx.beginPath();
    ctx.arc(cx + 68, cy - 12, 112, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 132, 0, Math.PI * 2);
    ctx.stroke();
    return new THREE.CanvasTexture(canvas);
  }

  var moonSpriteMat = new THREE.SpriteMaterial({
    map: createMoonIconTexture(),
    color: 0xffffff,
    transparent: true,
    depthWrite: false
  });
  var moonSprite = new THREE.Sprite(moonSpriteMat);
  moonSprite.visible = false;
  moonSprite.scale.set(330, 330, 1);
  moonSprite.renderOrder = 9995;
  scene.add(moonSprite);

  function getSunDirectionForTime(hour, season) {
    var declMap = { winter: -23.44, equinox: 0.0, summer: 23.44 };
    var decl = (declMap[season] || 0.0) * Math.PI / 180;
    var lat = center.lat * Math.PI / 180;
    var hourAngle = (hour - 12.0) * 15 * Math.PI / 180;

    var sinAlt = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle);
    var alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));

    var cosAz = (Math.sin(decl) - Math.sin(lat) * sinAlt) / (Math.cos(lat) * Math.cos(alt));
    var az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
    if (hourAngle > 0) az = 2 * Math.PI - az;

    return {
      altitude: alt,
      direction: new THREE.Vector3(
        Math.cos(alt) * Math.sin(az),
        Math.sin(alt),
        -Math.cos(alt) * Math.cos(az)
      ).normalize()
    };
  }

  function updateSun() {
    var solarPosition = getSunDirectionForTime(currentHour, currentSeason);
    var alt = solarPosition.altitude;
    sunUnitDir.copy(solarPosition.direction);
    isNightMode = alt <= 0.0;
    celestialBody = isNightMode ? 'moon' : 'sun';
    moonUnitDir.copy(sunUnitDir).negate();

    var activeCelestialDir = isNightMode ? moonUnitDir : sunUnitDir;
    var sunDist = 950;
    sunLight.position.set(
      activeCelestialDir.x * sunDist,
      Math.max(30, activeCelestialDir.y * sunDist),
      activeCelestialDir.z * sunDist
    );
    sunLight.target.position.set(0, 0, 0);

    if (isNightMode) {
      sunSprite.visible = false;
      moonSprite.visible = true;
      sunLight.castShadow = false;
      sunLight.intensity = 0.08;
      sunLight.color.setHex(0x9caee8);
      hemiLight.intensity = 0.28;
      hemiLight.color.setHex(0x52648f);
      hemiLight.groundColor.setHex(0x28334d);
      ambientLight.intensity = 0.12;
      renderer.toneMappingExposure = 1.08;
    } else {
      moonSprite.visible = false;
      sunSprite.visible = true;
      sunLight.castShadow = true;
      if (alt <= 0.14) {
        sunSpriteMat.color.setHex(0xf97316); // 노을 오렌지
        sunSprite.scale.set(290, 290, 1); // 2배 크기 (기존 145 -> 290)
        sunLight.intensity = 0.45;
        sunLight.color.setHex(0xf97316);
        hemiLight.intensity = 0.20;
        hemiLight.color.setHex(0xb26b91);
        hemiLight.groundColor.setHex(0xfcd34d);
        ambientLight.intensity = 0.10;
        renderer.toneMappingExposure = 1.04;
      } else if (alt < 0.30) {
        sunSpriteMat.color.setHex(0xfbbf24); // 황금빛
        sunSprite.scale.set(270, 270, 1); // 2배 크기 (기존 135 -> 270)
        sunLight.intensity = 0.72;
        sunLight.color.setHex(0xfbbf24);
        hemiLight.intensity = 0.25;
        hemiLight.color.setHex(0x72b4f5);
        hemiLight.groundColor.setHex(0xcbd5e1);
        ambientLight.intensity = 0.08;
        renderer.toneMappingExposure = 0.96;
      } else {
        var highSunT = Math.max(0, Math.min(1, (alt - 0.30) / 0.45));
        sunSpriteMat.color.setHex(0xffffff); // 단정하고 깔끔한 아이콘 본래 색상
        sunSprite.scale.set(250, 250, 1); // 2배 크기 (기존 125 -> 250)
        sunLight.intensity = 0.92; // 자연스러운 직사광 (정오 하이라이트 클리핑 억제)
        sunLight.color.setHex(0xfff5e4);
        hemiLight.intensity = 0.28; // 따뜻한 건축 조감도 음영 밸런스
        hemiLight.color.setHex(0xd4e6f8);
        hemiLight.groundColor.setHex(0xa39e93);
        ambientLight.intensity = 0.06;
        renderer.toneMappingExposure = 0.94 - highSunT * 0.08; // 0.94 -> 0.86 (정오 백탁 억제)
      }
    }

    // 야간 및 황혼/노을(태양 고도 15° 미만) 시 건물 외곽선 및 주간/노을/야간 PBR 파사드 텍스처 전환
    var altDegForWireframe = Math.round(Math.asin(Math.max(-1, Math.min(1, alt))) * 180 / Math.PI);
    var isTwilightOrNight = isNightMode || altDegForWireframe < 15;
    var wireframeHex = isTwilightOrNight ? 0x94a3b8 : 0x1e293b;
    currentWireframeHex = wireframeHex;
    if (typeof celLineMat !== 'undefined' && celLineMat && celLineMat.color) {
      celLineMat.color.setHex(wireframeHex);
    }
    if (typeof celLineFocusMat !== 'undefined' && celLineFocusMat && celLineFocusMat.color) {
      celLineFocusMat.color.setHex(wireframeHex);
    }
    if (typeof celLineDimMat !== 'undefined' && celLineDimMat && celLineDimMat.color) {
      celLineDimMat.color.setHex(wireframeHex);
    }
    if (typeof syncArchitecturalTimeTextures === 'function') {
      syncArchitecturalTimeTextures(alt, isNightMode);
    }
    if (typeof photorealShaderUniforms !== 'undefined' && photorealShaderUniforms) {
      photorealShaderUniforms.uSunDir.value.set(
        activeCelestialDir.x,
        Math.max(0.08, activeCelestialDir.y),
        activeCelestialDir.z
      ).normalize();
      if (isNightMode) {
        photorealShaderUniforms.uTimePhase.value = 2.0;
        photorealShaderUniforms.uSkyHorizonColor.value.setHex(0x1e3a5f);
        photorealShaderUniforms.uSkyZenithColor.value.setHex(0x091124);
      } else if (alt < 0.22) {
        photorealShaderUniforms.uTimePhase.value = 1.0;
        photorealShaderUniforms.uSkyHorizonColor.value.setHex(0xfb923c);
        photorealShaderUniforms.uSkyZenithColor.value.setHex(0x6d28d9);
      } else {
        photorealShaderUniforms.uTimePhase.value = 0.0;
        photorealShaderUniforms.uSkyHorizonColor.value.setHex(0x93c5fd);
        photorealShaderUniforms.uSkyZenithColor.value.setHex(0x2563eb);
      }
    }

    renderShinkaiSky(currentHour);

    if (typeof window.onComplex3dSunUpdate === 'function') {
      var bodyDirection = isNightMode ? moonUnitDir : sunUnitDir;
      var azDeg = Math.round((Math.atan2(bodyDirection.x, -bodyDirection.z) * 180 / Math.PI + 360) % 360);
      var altDeg = Math.round(Math.asin(Math.max(-1, Math.min(1, bodyDirection.y))) * 180 / Math.PI);
      var dirText = "정남";
      if (azDeg >= 337.5 || azDeg < 22.5) dirText = "정북";
      else if (azDeg >= 22.5 && azDeg < 67.5) dirText = "북동";
      else if (azDeg >= 67.5 && azDeg < 112.5) dirText = "정동";
      else if (azDeg >= 112.5 && azDeg < 157.5) dirText = "남동";
      else if (azDeg >= 157.5 && azDeg < 202.5) dirText = "정남";
      else if (azDeg >= 202.5 && azDeg < 247.5) dirText = "남서";
      else if (azDeg >= 247.5 && azDeg < 292.5) dirText = "정서";
      else if (azDeg >= 292.5 && azDeg < 337.5) dirText = "북서";

      window.onComplex3dSunUpdate({
        hour: currentHour,
        season: currentSeason,
        azimuthDeg: azDeg,
        altitudeDeg: altDeg,
        dirText: dirText,
        isDaylight: !isNightMode,
        isNightMode: isNightMode,
        celestialBody: celestialBody
      });
    }

    if (sunTrajectoryGroup && sunTrajectoryGroup.visible) {
      updateSunTrajectory();
    }
    updateDirectSunlightIndex();
  }

  // --- 3-2. [아실/직방 3D 벤치마크] 창밖조망 시간별 태양 궤적 (Sun Trajectory Arc HUD) ---
  var sunTrajectoryGroup = new THREE.Group();
  sunTrajectoryGroup.name = "sunTrajectoryGroup";
  sunTrajectoryGroup.visible = false; // 기본은 숨김 (창밖조망 시에만 활성화)
  scene.add(sunTrajectoryGroup);

  var sunHourNodeSprites = [];

  // --- 3-3. 가상 발코니 유리 프레임 (3D 모델링 완전 삭제: 2D 이미지/SVG 오버레이로 완전 대체) ---
  var balconyGlassFrameGroup = new THREE.Group();
  balconyGlassFrameGroup.name = "balconyGlassFrameGroup";
  balconyGlassFrameGroup.visible = false;
  // 3D 메쉬 모델링은 완전히 삭제하고, 오직 2D SVG 뷰포트 오버레이(#balcony-2d-frame-overlay)만 사용
  var isBalconyFrameEnabled = true; // 기본 ON

  function updateBalconyGlassFrame(eyePos) {
    // 3D 프레임 모델링 완전 제거됨 (2D 프레임 오버레이만 사용)
  }

  function createSunHourBadgeTexture(dh, isActive, isMoon) {
    var canvas = document.createElement('canvas');
    // Retina 2x 고해상도 (512x192)로 선명하게 렌더링
    canvas.width = 512;
    canvas.height = 192;
    var ctx = canvas.getContext('2d');
    ctx.scale(2, 2); // 내부 256x96 좌표계를 2배 스케일로 정밀 렌더링

    // 1. 천체 아이콘 (중심 x: 42, y: 48)
    var cx = 42, cy = 48;
    if (isActive) {
      var aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 38);
      aura.addColorStop(0.0, isMoon ? 'rgba(224, 231, 255, 0.95)' : 'rgba(254, 240, 138, 0.95)');
      aura.addColorStop(0.45, isMoon ? 'rgba(129, 140, 248, 0.68)' : 'rgba(245, 158, 11, 0.75)');
      aura.addColorStop(1.0, isMoon ? 'rgba(129, 140, 248, 0.0)' : 'rgba(245, 158, 11, 0.0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, 38, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isMoon) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = isActive ? '#ffffff' : '#c7d2fe';
      ctx.fillRect(cx - 16, cy - 16, 32, 32);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(30, 41, 59, 0.76)';
      ctx.beginPath();
      ctx.arc(cx + 8, cy - 2, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#e0e7ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      var rayLen = isActive ? 24 : 20;
      var rayBase = isActive ? 14 : 12;
      ctx.fillStyle = isActive ? '#fef08a' : '#f59e0b';
      for (var i = 0; i < 8; i++) {
        var angle = i * Math.PI / 4;
        var tipX = cx + Math.cos(angle) * rayLen;
        var tipY = cy + Math.sin(angle) * rayLen;
        var p1Angle = angle + 0.22;
        var p2Angle = angle - 0.22;
        var p1X = cx + Math.cos(p1Angle) * rayBase;
        var p1Y = cy + Math.sin(p1Angle) * rayBase;
        var p2X = cx + Math.cos(p2Angle) * rayBase;
        var p2Y = cy + Math.sin(p2Angle) * rayBase;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(p1X, p1Y);
        ctx.lineTo(p2X, p2Y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = isActive ? '#ffffff' : '#fbbf24';
      ctx.beginPath();
      ctx.arc(cx, cy, isActive ? 12 : 11, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. 시간 텍스트 라벨 (예: 'AM 11:00', 'PM 12:00')
    var label = dh.label;
    var fullText = label;

    ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, "Pretendard", "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    // 텍스트 외곽 테두리 (어떤 하늘 배경에서도 100% 가독성 보장)
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.90)';
    ctx.strokeText(fullText, 76, cy + 1);

    // 텍스트 본문 채우기
    ctx.fillStyle = isActive ? '#fef08a' : '#ffffff';
    ctx.fillText(fullText, 76, cy + 1);

    var tex = new THREE.CanvasTexture(canvas);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function updateSunTrajectory() {
    // 기존 궤적 메쉬 및 스프라이트 정리
    while (sunTrajectoryGroup.children.length > 0) {
      var child = sunTrajectoryGroup.children[0];
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (child.material.map) child.material.map.dispose();
        child.material.dispose();
      }
      sunTrajectoryGroup.remove(child);
    }
    sunHourNodeSprites = [];

    var lat = (center.lat || 37.5665) * Math.PI / 180;
    var decl = 0;
    if (currentSeason === 'summer') decl = 23.44 * Math.PI / 180;
    else if (currentSeason === 'winter') decl = -23.44 * Math.PI / 180;

    // 창밖 조망 시 세대 발코니 시점(balconyEyePos)을 기준으로 실제 천문학적 태양 궤적 형성
    var anchor = (isPOVMode && balconyEyePos) ? balconyEyePos : (camera ? camera.position : new THREE.Vector3());
    var sunDist = 580; // 3D 하늘 궤적 시야 반경

    var trajectoryIsMoon = isNightMode;
    var trajectoryStart = trajectoryIsMoon ? 17 : 5;
    var trajectoryEnd = trajectoryIsMoon ? 31 : 19;
    var curvePoints = [];
    for (var h = trajectoryStart; h <= trajectoryEnd; h += 0.20) {
      var normalizedHour = h % 24;
      var hourAngle = (normalizedHour - 12.0) * 15 * Math.PI / 180;
      var sinAlt = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle);
      var alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
      if (trajectoryIsMoon ? alt < -0.01 : alt > 0.01) {
        var cosAz = (Math.sin(decl) - Math.sin(lat) * sinAlt) / (Math.cos(lat) * Math.cos(alt));
        var az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
        if (hourAngle > 0) az = 2 * Math.PI - az;

        var bodyAlt = trajectoryIsMoon ? -alt : alt;
        var bodyAz = trajectoryIsMoon ? (az + Math.PI) % (Math.PI * 2) : az;
        var ptX = anchor.x + sunDist * Math.cos(bodyAlt) * Math.sin(bodyAz);
        var ptY = anchor.y + sunDist * Math.sin(bodyAlt);
        var ptZ = anchor.z - sunDist * Math.cos(bodyAlt) * Math.cos(bodyAz);
        curvePoints.push(new THREE.Vector3(ptX, ptY, ptZ));
      }
    }

    if (curvePoints.length >= 2) {
      var curve = new THREE.CatmullRomCurve3(curvePoints);
      var tubeGeo = new THREE.TubeGeometry(curve, 72, 2.6, 8, false);
      var tubeMat = new THREE.MeshBasicMaterial({
        color: trajectoryIsMoon ? 0xa5b4fc : 0xf59e0b,
        transparent: true,
        opacity: 0.85,
        depthTest: true,
        depthWrite: false
      });
      var tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      tubeMesh.renderOrder = 500; // 궤적 튜브는 중간 우선순위 (배지 스프라이트보다 먼저 렌더링)
      sunTrajectoryGroup.add(tubeMesh);
    }

    var DISPLAY_HOURS = trajectoryIsMoon ? [
      { h: 18.0, label: '18:00' },
      { h: 20.0, label: '20:00' },
      { h: 22.0, label: '22:00' },
      { h: 0.0, label: '00:00' },
      { h: 2.0, label: '02:00' },
      { h: 4.0, label: '04:00' },
      { h: 6.0, label: '06:00' }
    ] : [
      { h: 6.0, label: '06:00' },
      { h: 8.0, label: '08:00' },
      { h: 9.0, label: '09:00' },
      { h: 12.0, label: '12:00' },
      { h: 14.0, label: '14:00' },
      { h: 16.0, label: '16:00' },
      { h: 18.0, label: '18:00' }
    ];

    // 현재 시각과 가장 가까운 시간대 배지 감지
    var minDiff = 999;
    var closestHour = null;
    DISPLAY_HOURS.forEach(function (dh) {
      var rawDiff = Math.abs(currentHour - dh.h);
      var diff = Math.min(rawDiff, 24 - rawDiff);
      if (diff < minDiff) {
        minDiff = diff;
        closestHour = dh.h;
      }
    });

    // ★ [요청사항 1] 태양 아이콘 및 시간표시가 궤적 곡선 뒤에 가려지지 않도록 관찰자 쪽으로 25m 앞으로 전진 배치 ★
    var nodeDist = sunDist - 25; // 궤적(580m)보다 25m 앞선 555m에 배치

    DISPLAY_HOURS.forEach(function (dh) {
      var hourAngle = (dh.h - 12.0) * 15 * Math.PI / 180;
      var sinAlt = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle);
      var alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
      if (trajectoryIsMoon ? alt >= -0.01 : alt <= 0.01) return;

      var cosAz = (Math.sin(decl) - Math.sin(lat) * sinAlt) / (Math.cos(lat) * Math.cos(alt));
      var az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
      if (hourAngle > 0) az = 2 * Math.PI - az;

      var bodyAlt = trajectoryIsMoon ? -alt : alt;
      var bodyAz = trajectoryIsMoon ? (az + Math.PI) % (Math.PI * 2) : az;
      var nx = anchor.x + nodeDist * Math.cos(bodyAlt) * Math.sin(bodyAz);
      var ny = anchor.y + nodeDist * Math.sin(bodyAlt);
      var nz = anchor.z - nodeDist * Math.cos(bodyAlt) * Math.cos(bodyAz);

      var isActive = (dh.h === closestHour && minDiff <= 0.75);
      var spMat = new THREE.SpriteMaterial({
        map: createSunHourBadgeTexture(dh, isActive, trajectoryIsMoon),
        depthTest: false,
        depthWrite: false
      });
      var sp = new THREE.Sprite(spMat);
      sp.position.set(nx, ny, nz);
      sp.scale.set(140, 52, 1); // ★ [요청사항 1] 현재의 2배 크기로 확대 (기존 70, 26 -> 140, 52) ★
      sp.renderOrder = 9999;    // ★ [요청사항 1] 궤적 튜브(renderOrder 500)보다 훨씬 높게 지정하여 항상 최상단/앞쪽에 렌더링 ★
      sp.userData = { isSunHourNode: true, hour: dh.h };
      sunTrajectoryGroup.add(sp);
      sunHourNodeSprites.push(sp);
    });
  }

  updateSun();

  // --- 4. 바닥: 신카이풍 애니메이션 조경 + 네이버 지도 소프트 블렌딩 ---
  // 원형 지반(CircleGeometry)으로 모서리 각진 경계를 완전히 제거하고 하늘 돔 안에서 자연스럽게 포그와 융합
  // ★ 1km 반경원(1000m)을 여유롭게 수용하도록 1280px (반경 약 1,212m) 광역 3D 지반 뷰 구축 ★
  var mapZoom = 16;
  var metersPerPixel = (156543.03392 * Math.cos(center.lat * Math.PI / 180)) / Math.pow(2, mapZoom);
  var groundPixelSize = 1280;
  var exactSpanMeters = groundPixelSize * metersPerPixel;
  var exactRadius = exactSpanMeters / 2; // 지반 반경 (~1,212m, 1km 반경원 완벽 커버)
  var groundRadius = exactRadius;
  var groundGeo = new THREE.CircleGeometry(groundRadius, 64);

  // 기본 프로시저럴 애니메이션 지반 텍스처 생성기 (따뜻한 아스팔트 + 산뜻한 민트 조경)
  var groundCanvas = document.createElement('canvas');
  groundCanvas.width = groundPixelSize;
  groundCanvas.height = groundPixelSize;
  var gCtx = groundCanvas.getContext('2d');

  function renderAnimeProceduralGround() {
    var gw = groundCanvas.width, gh = groundCanvas.height;

    // 1. 따스한 햇빛을 머금은 웜 슬레이트 도로/아스팔트 베이스
    gCtx.fillStyle = '#cbd5e1';
    gCtx.fillRect(0, 0, gw, gh);

    // 2. 도시 블록 및 공원/조경 구역 타일링 (애니메이션풍 정갈한 녹지 분할)
    var cellSize = 128;
    for (var x = 0; x < gw; x += cellSize) {
      for (var y = 0; y < gh; y += cellSize) {
        // 블록 내부 인도 및 조경 (도로 여백 16px)
        var margin = 16;
        var bw = cellSize - margin * 2;
        var bh = cellSize - margin * 2;

        // 보도 블록 베이스 (밝은 아이보리)
        gCtx.fillStyle = '#f1f5f9';
        gCtx.fillRect(x + margin, y + margin, bw, bh);

        // 녹지 및 잔디 (프레시 민트 에메랄드)
        var isPark = ((x / cellSize) + (y / cellSize)) % 2 === 0;
        gCtx.fillStyle = isPark ? '#bbf7d0' : '#86efac';
        gCtx.fillRect(x + margin + 8, y + margin + 8, bw - 16, bh - 16);

        // 정갈한 단지 내 산책로 십자선
        gCtx.fillStyle = '#f8fafc';
        gCtx.fillRect(x + margin + bw / 2 - 2, y + margin, 4, bh);
        gCtx.fillRect(x + margin, y + margin + bh / 2 - 2, bw, 4);
      }
    }

    // 도로 중앙선 (부드러운 화이트 점선)
    gCtx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    gCtx.lineWidth = 4;
    for (var rx = cellSize; rx < gw; rx += cellSize) {
      gCtx.beginPath();
      gCtx.moveTo(rx - 8, 0);
      gCtx.lineTo(rx - 8, gh);
      gCtx.stroke();
    }
    for (var ry = cellSize; ry < gh; ry += cellSize) {
      gCtx.beginPath();
      gCtx.moveTo(0, ry - 8);
      gCtx.lineTo(gw, ry - 8);
      gCtx.stroke();
    }

    // 3. 지반 가장자리 원형 비네팅 (지평선 포그 색상 #d6e8f6과 완벽하게 페이드아웃)
    var radGrad = gCtx.createRadialGradient(gw / 2, gh / 2, gw * 0.38, gw / 2, gh / 2, gw * 0.495);
    radGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.0)');
    radGrad.addColorStop(1.0, '#d6e8f6');
    gCtx.fillStyle = radGrad;
    gCtx.fillRect(0, 0, gw, gh);
  }
  renderAnimeProceduralGround();

  var groundTex = new THREE.CanvasTexture(groundCanvas);
  groundTex.encoding = THREE.sRGBEncoding;
  groundTex.wrapS = THREE.ClampToEdgeWrapping;
  groundTex.wrapT = THREE.ClampToEdgeWrapping;
  groundTex.anisotropy = MAX_ANISO;

  var groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.84,
    metalness: 0.02,
    envMapIntensity: 0.16
  });
  var terrainNormalTex = null;
  var contextBuildingsMat = null;

  var ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.2, 0);
  ground.receiveShadow = true;
  scene.add(ground);

  // 2026-12-14: A안 — 도넛형 외곽 확장 지반(1.2km~2.48km) + 360도 원경 아파트·산 스카이라인 원통(반경 2,400m)
  {
    var skylineRadius = 2400;
    var skylineHeight = 185;

    bgTestApronCanvas = document.createElement('canvas');
    bgTestApronCanvas.width = 512;
    bgTestApronCanvas.height = 512;
    bgTestApronTex = new THREE.CanvasTexture(bgTestApronCanvas);
    bgTestApronTex.encoding = THREE.sRGBEncoding;

    // 1.2km 네이버 지도 + DEM 지형 내부를 절대 가리지 않도록 중앙이 완전히 뚫린 RingGeometry 사용
    var apronInnerR = Math.max(100, groundRadius - 24);
    var apronGeo = new THREE.RingGeometry(apronInnerR, skylineRadius + 80, 72, 1);
    var apronMat = new THREE.MeshBasicMaterial({
      map: bgTestApronTex,
      fog: false,
      depthWrite: true
    });
    bgTestOuterApron = new THREE.Mesh(apronGeo, apronMat);
    bgTestOuterApron.rotation.x = -Math.PI / 2;
    bgTestOuterApron.position.set(0, -1.5, 0);
    bgTestOuterApron.renderOrder = -1;
    scene.add(bgTestOuterApron);

    // 360도 산능선 + 아파트 스카이라인 원통 (밑면이 외곽 지반에 밀착, 실제 25~30층 비율)
    var skylineGeo = new THREE.CylinderGeometry(skylineRadius, skylineRadius, skylineHeight, 96, 1, true);
    bgTestSkylineMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      fog: false
    });
    bgTestSkylineMesh = new THREE.Mesh(skylineGeo, bgTestSkylineMat);
    bgTestSkylineMesh.position.set(0, skylineHeight * 0.5 - 10, 0);
    scene.add(bgTestSkylineMesh);

    var isInitNight = typeof isNightMode === 'boolean' ? isNightMode : (currentHour < 6.5 || currentHour >= 18.5);
    var isInitTw = (currentHour >= 16.75 && currentHour <= 18.5) || (currentHour >= 6.5 && currentHour <= 7.5);
    updateBgTestEnvironmentColors(isInitNight, isInitTw);
  }

  // --- 4-1. 3D 지형 고저차 (AWS Mapzen Terrarium DEM 타일 기반, 기본값 ON) ---
  var terrainEnabled = true;
  var terrainDemState = 'idle'; // 'idle' | 'loading' | 'ready' | 'error'
  var terrainDemData = null;
  var terrainDemSize = 768; // 3x3 tiles (256px * 3)
  var terrainDemZoom = 13;
  var terrainDemOriginTileX = 0;
  var terrainDemOriginTileY = 0;
  var terrainCenterElev = 0;

  function lngLatToTileFloat(lng, lat, z) {
    var n = Math.pow(2, z);
    var tx = ((lng + 180) / 360) * n;
    var latRad = lat * Math.PI / 180;
    var ty = (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n;
    return { tx: tx, ty: ty };
  }

  function decodeTerrariumPixel(px, py) {
    if (!terrainDemData) return 0;
    var ix = Math.max(0, Math.min(terrainDemSize - 1, px));
    var iy = Math.max(0, Math.min(terrainDemSize - 1, py));
    var idx = (iy * terrainDemSize + ix) * 4;
    var r = terrainDemData[idx];
    var g = terrainDemData[idx + 1];
    var b = terrainDemData[idx + 2];
    return (r * 256 + g + b / 256) - 32768;
  }

  function sampleTerrainRawElev(worldX, worldZ) {
    if (!terrainDemData) return 0;
    var lng = center.lng + worldX / lngMeters;
    var lat = center.lat - worldZ / latMeters;
    var tf = lngLatToTileFloat(lng, lat, terrainDemZoom);
    var px = (tf.tx - terrainDemOriginTileX) * 256;
    var py = (tf.ty - terrainDemOriginTileY) * 256;
    var x0 = Math.floor(px), y0 = Math.floor(py);
    var fx = px - x0, fy = py - y0;
    var e00 = decodeTerrariumPixel(x0, y0);
    var e10 = decodeTerrariumPixel(x0 + 1, y0);
    var e01 = decodeTerrariumPixel(x0, y0 + 1);
    var e11 = decodeTerrariumPixel(x0 + 1, y0 + 1);
    var e0 = e00 + (e10 - e00) * fx;
    var e1 = e01 + (e11 - e01) * fx;
    return e0 + (e1 - e0) * fy;
  }

  function getTerrainY(worldX, worldZ) {
    if (!terrainEnabled || terrainDemState !== 'ready' || !terrainDemData) return 0;
    return sampleTerrainRawElev(worldX, worldZ) - terrainCenterElev;
  }

  function buildTerrainCircleGeometry(radius, radialSegs, ringSegs) {
    var geom = new THREE.BufferGeometry();
    var positions = [];
    var uvs = [];
    var indices = [];

    // 중심점 (index 0)
    positions.push(0, 0, 0);
    uvs.push(0.5, 0.5);

    for (var rIdx = 1; rIdx <= ringSegs; rIdx++) {
      // 비선형 반경 분포(r^1.35): 단지 인접(0~450m) 지형 삼각형 밀도를 높여 경사면 건물 들뜸 오차 최소화
      var rFrac = Math.pow(rIdx / ringSegs, 1.35);
      var r = radius * rFrac;
      for (var aIdx = 0; aIdx <= radialSegs; aIdx++) {
        var theta = (aIdx / radialSegs) * Math.PI * 2;
        var vx = r * Math.cos(theta);
        var vy = r * Math.sin(theta);
        positions.push(vx, vy, 0);
        uvs.push(0.5 + vx / (2 * radius), 0.5 + vy / (2 * radius));
      }
    }

    var stride = radialSegs + 1;
    // 첫 번째 링 삼각형 팬
    for (var a0 = 0; a0 < radialSegs; a0++) {
      indices.push(0, 1 + a0, 1 + a0 + 1);
    }
    // 나머지 링 쿼드
    for (var r1 = 1; r1 < ringSegs; r1++) {
      var rowA = 1 + (r1 - 1) * stride;
      var rowB = 1 + r1 * stride;
      for (var a1 = 0; a1 < radialSegs; a1++) {
        var i00 = rowA + a1;
        var i01 = rowA + a1 + 1;
        var i10 = rowB + a1;
        var i11 = rowB + a1 + 1;
        indices.push(i00, i10, i01);
        indices.push(i01, i10, i11);
      }
    }

    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }

  function buildTerrainNormalMapTexture() {
    var sz = IS_MOBILE_PBR ? 128 : 256;
    var nc = document.createElement('canvas');
    nc.width = sz;
    nc.height = sz;
    var nctx = nc.getContext('2d');
    var img = nctx.createImageData(sz, sz);
    var data = img.data;
    var sx = ground.scale.x || 1;
    var sy = ground.scale.y || 1;
    var gx = ground.position.x || 0;
    var gz = ground.position.z || 0;
    var stepM = (2 * groundRadius * Math.max(sx, sy)) / sz;
    var strength = 1.65;

    for (var py = 0; py < sz; py++) {
      var v = 1.0 - (py + 0.5) / sz;
      var vy = (v - 0.5) * 2 * groundRadius;
      var wz = gz - vy * sy;
      for (var px = 0; px < sz; px++) {
        var u = (px + 0.5) / sz;
        var vx = (u - 0.5) * 2 * groundRadius;
        var wx = gx + vx * sx;

        var hL = getTerrainY(wx - stepM, wz);
        var hR = getTerrainY(wx + stepM, wz);
        var hD = getTerrainY(wx, wz + stepM);
        var hU = getTerrainY(wx, wz - stepM);

        var dx = ((hR - hL) / (2 * stepM)) * strength;
        var dy = ((hU - hD) / (2 * stepM)) * strength;
        var nx = -dx;
        var ny = -dy;
        var nz = 1.0;
        var invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx *= invLen;
        ny *= invLen;
        nz *= invLen;

        var idx = (py * sz + px) * 4;
        data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
        data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        data[idx + 3] = 255;
      }
    }
    nctx.putImageData(img, 0, 0);
    var nTex = new THREE.CanvasTexture(nc);
    nTex.wrapS = THREE.ClampToEdgeWrapping;
    nTex.wrapT = THREE.ClampToEdgeWrapping;
    nTex.needsUpdate = true;
    return nTex;
  }

  function applyTerrainToGround() {
    if (!ground) return;
    if (ground.geometry) ground.geometry.dispose();
    if (!terrainEnabled || terrainDemState !== 'ready') {
      ground.geometry = new THREE.CircleGeometry(groundRadius, 64);
      if (groundMat.normalMap) {
        groundMat.normalMap = null;
        groundMat.needsUpdate = true;
      }
      return;
    }
    var tGeom = buildTerrainCircleGeometry(groundRadius, 84, 56);
    var posAttr = tGeom.getAttribute('position');
    var sx = ground.scale.x || 1;
    var sy = ground.scale.y || 1;
    var gx = ground.position.x || 0;
    var gz = ground.position.z || 0;
    for (var i = 0; i < posAttr.count; i++) {
      var vx = posAttr.getX(i);
      var vy = posAttr.getY(i);
      var wx = gx + vx * sx;
      var wz = gz - vy * sy;
      posAttr.setZ(i, getTerrainY(wx, wz));
    }
    posAttr.needsUpdate = true;
    tGeom.computeVertexNormals();
    ground.geometry = tGeom;

    if (terrainNormalTex) terrainNormalTex.dispose();
    terrainNormalTex = buildTerrainNormalMapTexture();
    groundMat.normalMap = terrainNormalTex;
    groundMat.needsUpdate = true;
  }

  function applyTerrainToSceneObjects() {
    // 1. 주 단지 층별 메쉬 + 와이어프레임 + 동 라벨
    interactiveFloors.forEach(function (m) {
      if (m.userData._origBaseY === undefined) m.userData._origBaseY = m.position.y;
      var dongKey = m.userData.dong;
      var dc = dongKey && dongCenters[dongKey];
      var gy = dc ? getTerrainY(dc.x, dc.z) : 0;
      m.position.y = m.userData._origBaseY + gy;
      if (m.userData.edgeLine) {
        if (m.userData.edgeLine.userData._origBaseY === undefined) {
          m.userData.edgeLine.userData._origBaseY = m.userData.edgeLine.position.y;
        }
        m.userData.edgeLine.position.y = m.userData.edgeLine.userData._origBaseY + gy;
      }
    });
    // 1-1. 비주거 부대시설(관리소, 노인정, 상가 등) 단일 메쉬 지형 고도 반영
    auxBuildingMeshes.forEach(function (am) {
      var dongKey = am.userData && am.userData.dong;
      var dc = dongKey && dongCenters[dongKey];
      var gy = dc ? getTerrainY(dc.x, dc.z) : 0;
      am.position.y = gy;
      if (am.userData && am.userData.edgeLine) {
        am.userData.edgeLine.position.y = gy;
      }
    });
    // 1-2. 3D 옥상 파라펫/옥탑 코어 지형 고도 반영
    rooftopDetailMeshes.forEach(function (rm) {
      if (rm.userData._origBaseY === undefined) rm.userData._origBaseY = rm.position.y;
      var dongKey = rm.userData && rm.userData.dong;
      var dc = dongKey && dongCenters[dongKey];
      var gy = dc ? getTerrainY(dc.x, dc.z) : 0;
      rm.position.y = rm.userData._origBaseY + gy;
    });
    // 1-3. 주 단지·부대시설 경사지 기단부 옹벽 스커트(Foundation Skirt) 동적 연장
    var isTerrainReadyNow = !!(terrainEnabled && terrainDemState === 'ready');
    if (foundationSkirtMeshes && foundationSkirtMeshes.length) {
      foundationSkirtMeshes.forEach(function (sm) {
        if (!isTerrainReadyNow) {
          sm.visible = false;
          return;
        }
        var dongKey = sm.userData && sm.userData.dong;
        var dc = dongKey && dongCenters[dongKey];
        var centerGy = dc ? getTerrainY(dc.x, dc.z) : 0;
        var minCornerGy = centerGy;
        var fpts = (sm.userData && sm.userData.footprintPts) ? sm.userData.footprintPts : null;
        if (fpts && fpts.length) {
          for (var fi = 0; fi < fpts.length; fi++) {
            var cgy = getTerrainY(fpts[fi].x, fpts[fi].z);
            if (cgy < minCornerGy) minCornerGy = cgy;
          }
        }
        var skirtH = Math.max(4.5, (centerGy - minCornerGy) + 4.0);
        sm.position.y = centerGy + 0.08;
        sm.scale.y = skirtH;
        sm.visible = true;
      });
    }
    scene.traverse(function (obj) {
      if (obj.isSprite && obj.userData && obj.userData.isDongLabel) {
        if (obj.userData._origBaseY === undefined) obj.userData._origBaseY = obj.position.y;
        obj.position.y = obj.userData._origBaseY + getTerrainY(obj.position.x, obj.position.z);
      }
    });

    // 2. VWorld 주변 건물 메쉬/라인
    if (neighborGroup && neighborGroup.children) {
      var meshYMap = [];
      neighborGroup.children.forEach(function (child) {
        if (child.userData && child.userData.isOpenFreeMapContext) return;
        if (child.isMesh && child.geometry) {
          if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
          var bb = child.geometry.boundingBox;
          if (bb) {
            var gy = getTerrainY((bb.min.x + bb.max.x) * 0.5, (bb.min.z + bb.max.z) * 0.5);
            child.position.y = gy;
            meshYMap.push(gy);
          }
        }
      });
      Object.keys(neighborObjectKeys).forEach(function (k) {
        var ent = neighborObjectKeys[k];
        if (ent && ent.mesh && ent.line) {
          ent.line.position.y = ent.mesh.position.y;
        }
      });
    }

    // 3. OpenFreeMap 배경 건물 1-draw-call 재빌드
    if (contextBuildingsMesh) {
      neighborGroup.remove(contextBuildingsMesh);
      if (contextBuildingsMesh.geometry) contextBuildingsMesh.geometry.dispose();
      if (contextBuildingsMesh.material) contextBuildingsMesh.material.dispose();
      contextBuildingsMesh = null;
    }
    if (cachedOpenFreeMapBuildings && neighborGroup.visible) {
      buildMergedOpenFreeMapContextBuildings(cachedOpenFreeMapBuildings);
    }

    // 4. 인프라 라벨/마커 + 거리선/상권·학원가 구역 지형 드레이핑
    Object.keys(infraGroups).forEach(function (cat) {
      var grp = infraGroups[cat];
      if (!grp || !grp.children) return;
      grp.children.forEach(function (ch) {
        if (ch.userData && ch.userData.isTerrainDashline) {
          ch.position.y = 0;
          if (typeof drapeDashline === 'function') drapeDashline(ch);
          return;
        }
        if (ch.userData && ch.userData.isTerrainZoneArea) {
          ch.position.y = 0;
          if (typeof drapeGroundZoneArea === 'function') drapeGroundZoneArea(ch);
          return;
        }
        if (ch.userData._origBaseY === undefined) ch.userData._origBaseY = ch.position.y;
        ch.position.y = ch.userData._origBaseY + getTerrainY(ch.position.x, ch.position.z);
      });
    });

    // 5. 생활권 반경원 (250m, 500m, 1km) 지형 드레이핑
    if (typeof drapeRadiusRings === 'function') {
      drapeRadiusRings();
    }

    // 6. 단지 내 조경·공원 3D 수목(InstancedMesh) & 단지 조경 대지 패드 지형 고도 정렬
    if (typeof drapeComplexSitePad === 'function') {
      drapeComplexSitePad();
    }
    if (typeof updateLandscapeTreesTerrain === 'function') {
      updateLandscapeTreesTerrain();
    }

    if (typeof invalidateDirectSunlight === 'function') {
      invalidateDirectSunlight(true);
    }
  }

  function loadTerrariumDEMAndApply() {
    if (terrainDemState === 'ready') {
      applyTerrainToGround();
      applyTerrainToSceneObjects();
      return;
    }
    if (terrainDemState === 'loading') return;
    terrainDemState = 'loading';

    var cTile = lngLatToTileFloat(center.lng, center.lat, terrainDemZoom);
    var cTx = Math.floor(cTile.tx);
    var cTy = Math.floor(cTile.ty);
    terrainDemOriginTileX = cTx - 1;
    terrainDemOriginTileY = cTy - 1;

    var demCanvas = document.createElement('canvas');
    demCanvas.width = terrainDemSize;
    demCanvas.height = terrainDemSize;
    var demCtx = demCanvas.getContext('2d');

    var jobs = [];
    for (var dy = -1; dy <= 1; dy++) {
      for (var dx = -1; dx <= 1; dx++) {
        (function (ox, oy) {
          var tileUrl = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + terrainDemZoom + '/' + (cTx + ox) + '/' + (cTy + oy) + '.png';
          var p = (typeof fetch === 'function' && typeof createImageBitmap === 'function')
            ? fetch(tileUrl, { mode: 'cors' })
                .then(function (resp) {
                  if (!resp.ok) throw new Error('HTTP ' + resp.status);
                  return resp.blob();
                })
                .then(function (blob) { return createImageBitmap(blob); })
                .then(function (bmp) {
                  demCtx.drawImage(bmp, (ox + 1) * 256, (oy + 1) * 256, 256, 256);
                  if (bmp && typeof bmp.close === 'function') bmp.close();
                  return true;
                })
                .catch(function () { return false; })
            : new Promise(function (resolve) {
                var img = new Image();
                img.crossOrigin = 'anonymous';
                img.onload = function () {
                  demCtx.drawImage(img, (ox + 1) * 256, (oy + 1) * 256, 256, 256);
                  resolve(true);
                };
                img.onerror = function () { resolve(false); };
                img.src = tileUrl;
              });
          jobs.push(p);
        })(dx, dy);
      }
    }

    Promise.all(jobs).then(function (results) {
      if (!results.some(Boolean)) {
        terrainDemState = 'error';
        window.debugTerrainStatus = { state: 'error', reason: 'no_tiles_loaded' };
        console.warn('[3D Terrain] DEM tile load failed.');
        return;
      }
      terrainDemData = demCtx.getImageData(0, 0, terrainDemSize, terrainDemSize).data;
      terrainCenterElev = sampleTerrainRawElev(0, 0);
      terrainDemState = 'ready';
      window.debugTerrainStatus = {
        state: 'ready',
        enabled: terrainEnabled,
        centerElev: Math.round(terrainCenterElev * 10) / 10
      };
      if (terrainEnabled) {
        applyTerrainToGround();
        applyTerrainToSceneObjects();
      }
    }).catch(function (err) {
      terrainDemState = 'error';
      window.debugTerrainStatus = { state: 'error', reason: String(err) };
      console.warn('[3D Terrain] DEM error:', err);
    });
  }


  // MapLibre GL JS 동적 로더 (OpenFreeMap 무료 벡터 타일 기반 일반 지도 & 배경 건물 추출 공용)
  function ensureMapLibreLoaded(cb) {
    if (typeof window.maplibregl !== 'undefined') { cb(true); return; }
    if (window.__loadingMapLibrePromise) {
      window.__loadingMapLibrePromise.then(cb);
      return;
    }
    window.__loadingMapLibrePromise = new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js';
      s.async = true;
      s.onload = function () { resolve(typeof window.maplibregl !== 'undefined'); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
    window.__loadingMapLibrePromise.then(cb);
  }

  var cachedOpenFreeMapBuildings = null;
  var contextBuildingsState = 'idle'; // 'idle' | 'loading' | 'done'
  var contextBuildingsMesh = null;
  var infraHighlightPOIs = []; // [{ category, x, y, colorHex }]
  var contextBuildingColorMeta = []; // [{ startVertex, count, category, colorHex }]
  var neighborColorMeta = []; // [{ mesh, category, colorHex }]
  var neighborHighlightMats = {}; // { colorHex: THREE.MeshStandardMaterial }
  var CONTEXT_DEFAULT_COLOR = new THREE.Color(0xdbe2ea);

  var neighborTransparencyPct = 45; // 선택 단지 외 모든 주변건물 기본 투명도 45% (창밖 조망 시 무조건 0%)

  function getEffectiveNeighborOpacity(forceOpaque) {
    if (forceOpaque || (typeof wasInPOVOutward !== 'undefined' && wasInPOVOutward)) return 1.0;
    var pct = Math.max(0, Math.min(85, Number(neighborTransparencyPct) || 0));
    return Math.max(0.15, Math.min(1.0, 1.0 - pct / 100));
  }

  function applyNeighborTransparency(forceOpaque) {
    var effOpacity = getEffectiveNeighborOpacity(forceOpaque);
    var isTrans = effOpacity < 0.995;
    if (typeof neighborTopMat !== 'undefined' && neighborTopMat) {
      neighborTopMat.transparent = isTrans;
      neighborTopMat.opacity = effOpacity;
      neighborTopMat.needsUpdate = true;
    }
    if (typeof neighborMat !== 'undefined' && neighborMat) {
      neighborMat.transparent = isTrans;
      neighborMat.opacity = effOpacity;
      neighborMat.needsUpdate = true;
    }
    if (typeof nonAptNeighborMatPairs !== 'undefined' && nonAptNeighborMatPairs) {
      nonAptNeighborMatPairs.forEach(function (pair) {
        if (pair && pair[0]) {
          pair[0].transparent = isTrans;
          pair[0].opacity = effOpacity;
          pair[0].needsUpdate = true;
        }
      });
    }
    if (typeof contextBuildingsMat !== 'undefined' && contextBuildingsMat) {
      contextBuildingsMat.transparent = isTrans;
      contextBuildingsMat.opacity = effOpacity;
      contextBuildingsMat.needsUpdate = true;
    }
    if (typeof neighborHighlightMats !== 'undefined' && neighborHighlightMats) {
      Object.keys(neighborHighlightMats).forEach(function (hk) {
        var pair = neighborHighlightMats[hk];
        if (Array.isArray(pair)) {
          pair.forEach(function (m) {
            if (m) {
              m.transparent = isTrans;
              m.opacity = effOpacity;
              m.needsUpdate = true;
            }
          });
        } else if (pair) {
          pair.transparent = isTrans;
          pair.opacity = effOpacity;
          pair.needsUpdate = true;
        }
      });
    }
    if (typeof neighborLineMat !== 'undefined' && neighborLineMat) {
      neighborLineMat.transparent = true;
      neighborLineMat.opacity = isTrans ? Math.max(0.08, effOpacity * 0.34) : 0.65;
    }
  }

  function getInfraHighlightMat(colorHex) {
    if (!neighborHighlightMats[colorHex]) {
      var effOpacity = getEffectiveNeighborOpacity(false);
      var isTrans = effOpacity < 0.995;
      var topM = new THREE.MeshStandardMaterial({
        color: colorHex,
        map: rooftopPBR.map,
        bumpMap: rooftopPBR.bumpMap,
        bumpScale: 0.10,
        roughnessMap: rooftopPBR.roughnessMap,
        roughness: 0.88,
        metalness: 0.03,
        envMapIntensity: 0.24,
        transparent: isTrans,
        opacity: effOpacity
      });
      var sideM = new THREE.MeshStandardMaterial({
        color: colorHex,
        map: neighborFacadePBR.map,
        bumpMap: neighborFacadePBR.bumpMap,
        bumpScale: 0.14,
        emissive: new THREE.Color(0xffd28a),
        emissiveMap: neighborFacadePBR.emissiveMap,
        emissiveIntensity: currentArchTimePhase === 'night' ? 0.36 : (currentArchTimePhase === 'sunset' ? 0.12 : 0.0),
        roughness: 0.82,
        metalness: 0.04,
        envMapIntensity: 0.26,
        transparent: isTrans,
        opacity: effOpacity
      });
      neighborHighlightMats[colorHex] = [topM, sideM];
    }
    return neighborHighlightMats[colorHex];
  }

  function isPointInPolygon2D(px, py, pts) {
    var inside = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var xi = pts[i].x, yi = pts[i].y;
      var xj = pts[j].x, yj = pts[j].y;
      var intersect = ((yi > py) !== (yj > py)) &&
        (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-12) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  var primaryBuildingFootprints = [];
  (data3d.buildings || []).forEach(function (b) {
    if (!b || !b.rings || !b.rings[0] || b.rings[0].length < 3) return;
    var pts = [];
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < b.rings[0].length; i++) {
      var pt = b.rings[0][i];
      if (!pt || pt.length < 2) continue;
      var xy = toLocalXY(Number(pt[0]), Number(pt[1]));
      if (!isFinite(xy.x) || !isFinite(xy.y)) continue;
      pts.push(xy);
      if (xy.x < minX) minX = xy.x;
      if (xy.x > maxX) maxX = xy.x;
      if (xy.y < minY) minY = xy.y;
      if (xy.y > maxY) maxY = xy.y;
    }
    if (pts.length < 3 || !isFinite(minX)) return;
    var area = Math.max(1, (maxX - minX) * (maxY - minY));
    primaryBuildingFootprints.push({
      pts: pts,
      minX: minX,
      maxX: maxX,
      minY: minY,
      maxY: maxY,
      area: area
    });
  });

  function overlapsPrimaryComplexBuilding(localPts, minX, maxX, minY, maxY, cx, cy) {
    if (!primaryBuildingFootprints.length) return false;
    var candArea = Math.max(1, (maxX - minX) * (maxY - minY));
    for (var i = 0; i < primaryBuildingFootprints.length; i++) {
      var pb = primaryBuildingFootprints[i];
      if (maxX < pb.minX - 2 || minX > pb.maxX + 2 || maxY < pb.minY - 2 || minY > pb.maxY + 2) continue;

      if (cx >= pb.minX && cx <= pb.maxX && cy >= pb.minY && cy <= pb.maxY && isPointInPolygon2D(cx, cy, pb.pts)) {
        return true;
      }

      var ix = Math.max(0, Math.min(maxX, pb.maxX) - Math.max(minX, pb.minX));
      var iy = Math.max(0, Math.min(maxY, pb.maxY) - Math.max(minY, pb.minY));
      if (ix * iy >= 0.25 * Math.min(candArea, pb.area)) {
        return true;
      }

      if (localPts && localPts.length) {
        for (var vi = 0; vi < localPts.length; vi++) {
          var v = localPts[vi];
          if (v.x >= pb.minX && v.x <= pb.maxX && v.y >= pb.minY && v.y <= pb.maxY && isPointInPolygon2D(v.x, v.y, pb.pts)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  function collectNeighborCandidateEntries() {
    var list = [];
    if (!neighborGroup || !neighborGroup.children) return list;
    neighborGroup.children.forEach(function (child) {
      if (!child.isMesh || !child.geometry) return;
      if (child.userData && child.userData.isOpenFreeMapContext) return;
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      var bb = child.geometry.boundingBox;
      if (!bb) return;
      var minX = bb.min.x, maxX = bb.max.x;
      var minY = -bb.max.z, maxY = -bb.min.z;
      list.push({
        mesh: child,
        localPts: (child.userData && child.userData.localPts) || null,
        height: Math.max(0, bb.max.y - bb.min.y),
        minX: minX,
        maxX: maxX,
        minY: minY,
        maxY: maxY,
        cx: (minX + maxX) / 2,
        cy: (minY + maxY) / 2,
        matchedPoi: null
      });
    });
    return list;
  }

  function matchInfraPOIsToCandidates(candidates) {
    for (var ci = 0; ci < candidates.length; ci++) {
      candidates[ci].matchedPoi = null;
    }
    for (var pi = 0; pi < infraHighlightPOIs.length; pi++) {
      var poi = infraHighlightPOIs[pi];
      var hitEntry = null;
      for (var ei = 0; ei < candidates.length; ei++) {
        var ent = candidates[ei];
        if (poi.x >= ent.minX && poi.x <= ent.maxX && poi.y >= ent.minY && poi.y <= ent.maxY) {
          if (!ent.localPts || isPointInPolygon2D(poi.x, poi.y, ent.localPts)) {
            hitEntry = ent;
            break;
          }
        }
      }
      if (!hitEntry) {
        var isSchoolCat = (poi.category === 'elementary' || poi.category === 'middle');
        var maxEdgeDist = isSchoolCat ? 80 : 55;
        var maxEdgeDistSq = maxEdgeDist * maxEdgeDist;
        var bestEdgeDistSq = maxEdgeDistSq;
        var bestCentroidDistSq = Infinity;
        for (var ei2 = 0; ei2 < candidates.length; ei2++) {
          var ent2 = candidates[ei2];
          // 초/중학교는 저층(보통 3~5층, 26m 이하)이므로 인접 고층 아파트/상가 타워 오매칭 방지
          if (isSchoolCat && isFinite(ent2.height) && ent2.height > 26) continue;
          var dxBox = Math.max(0, ent2.minX - poi.x, poi.x - ent2.maxX);
          var dyBox = Math.max(0, ent2.minY - poi.y, poi.y - ent2.maxY);
          var edgeDistSq = dxBox * dxBox + dyBox * dyBox;
          if (edgeDistSq > maxEdgeDistSq) continue;
          var dcx = ent2.cx - poi.x;
          var dcy = ent2.cy - poi.y;
          var cDistSq = dcx * dcx + dcy * dcy;
          if (edgeDistSq < bestEdgeDistSq - 1e-3 || (Math.abs(edgeDistSq - bestEdgeDistSq) <= 1e-3 && cDistSq < bestCentroidDistSq)) {
            bestEdgeDistSq = edgeDistSq;
            bestCentroidDistSq = cDistSq;
            hitEntry = ent2;
          }
        }
      }
      if (hitEntry) {
        if (!hitEntry.matchedPoi) hitEntry.matchedPoi = poi;
        if (poi.category === 'elementary' || poi.category === 'middle') {
          for (var si = 0; si < candidates.length; si++) {
            var sib = candidates[si];
            if (sib === hitEntry || sib.matchedPoi) continue;
            // 학교 본관/체육관 등 저층(26m 이하) 교내 건물만 8m 이내에서 함께 강조 (인접 아파트 단지 제외)
            if (isFinite(sib.height) && sib.height > 26) continue;
            var sdx = Math.max(0, hitEntry.minX - sib.maxX, sib.minX - hitEntry.maxX);
            var sdy = Math.max(0, hitEntry.minY - sib.maxY, sib.minY - hitEntry.maxY);
            if (sdx * sdx + sdy * sdy <= 8 * 8) {
              var pdx = Math.max(0, sib.minX - poi.x, poi.x - sib.maxX);
              var pdy = Math.max(0, sib.minY - poi.y, poi.y - sib.maxY);
              if (pdx * pdx + pdy * pdy <= 80 * 80) {
                sib.matchedPoi = poi;
              }
            }
          }
        }
      }
    }
  }

  function refreshOpenFreeMapInfraColors() {
    if (contextBuildingsMesh && contextBuildingsMesh.geometry && contextBuildingColorMeta.length) {
      var colorAttr = contextBuildingsMesh.geometry.getAttribute('color');
      if (colorAttr && colorAttr.array) {
        var arr = colorAttr.array;
        var tmpColor = new THREE.Color();
        for (var mi = 0; mi < contextBuildingColorMeta.length; mi++) {
          var meta = contextBuildingColorMeta[mi];
          var isCatVisible = Boolean(infraGroups && infraGroups[meta.category] && infraGroups[meta.category].visible);
          if (isCatVisible) {
            tmpColor.setHex(meta.colorHex);
          } else {
            tmpColor.copy(CONTEXT_DEFAULT_COLOR);
          }
          var endV = meta.startVertex + meta.count;
          for (var v = meta.startVertex; v < endV; v++) {
            var idx = v * 3;
            arr[idx] = tmpColor.r;
            arr[idx + 1] = tmpColor.g;
            arr[idx + 2] = tmpColor.b;
          }
        }
        colorAttr.needsUpdate = true;
      }
    }
    if (neighborColorMeta.length) {
      for (var ni = 0; ni < neighborColorMeta.length; ni++) {
        var nMeta = neighborColorMeta[ni];
        var isNCatVisible = Boolean(infraGroups && infraGroups[nMeta.category] && infraGroups[nMeta.category].visible);
        nMeta.mesh.material = isNCatVisible ? getInfraHighlightMat(nMeta.colorHex) : (nMeta.mesh.userData && nMeta.mesh.userData.defaultMatPair ? nMeta.mesh.userData.defaultMatPair : neighborMatPair);
      }
    }
  }

  function buildMergedOpenFreeMapContextBuildings(features) {
    if (contextBuildingsMesh || !features || !features.length) return;

    // 기존 단지(primary) 및 기존 주변단지/건물(neighborGroup) 바운딩박스 수집 -> 중복 압출 방지
    var occupiedBoxes = [];
    (data3d.buildings || []).forEach(function (b) {
      if (!b.rings || !b.rings[0]) return;
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      b.rings[0].forEach(function (pt) {
        var xy = toLocalXY(Number(pt[0]), Number(pt[1]));
        if (xy.x < minX) minX = xy.x;
        if (xy.x > maxX) maxX = xy.x;
        if (xy.y < minY) minY = xy.y;
        if (xy.y > maxY) maxY = xy.y;
      });
      if (isFinite(minX)) {
        occupiedBoxes.push({ minX: minX - 4, maxX: maxX + 4, minY: minY - 4, maxY: maxY + 4 });
      }
    });
    neighborGroup.children.forEach(function (child) {
      if (!child.isMesh || !child.geometry) return;
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      var bb = child.geometry.boundingBox;
      if (bb) {
        // ExtrudeGeometry rotateX(-PI/2) 후 local y -> -z 대응
        occupiedBoxes.push({
          minX: bb.min.x - 3,
          maxX: bb.max.x + 3,
          minY: -bb.max.z - 3,
          maxY: -bb.min.z + 3
        });
      }
    });

    var buildingEntries = [];
    var totalFloats = 0;
    var seenCentroids = Object.create(null);
    var maxRadiusSq = Math.pow(groundRadius * 0.99, 2);
    var countAdded = 0;

    function processPolygonRings(rings, h) {
      if (!rings || !rings[0] || rings[0].length < 3) return;
      var outer = rings[0];
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      var sumX = 0, sumY = 0;
      var localPts = [];
      for (var i = 0; i < outer.length; i++) {
        var lng = Number(outer[i][0]);
        var lat = Number(outer[i][1]);
        if (!isFinite(lng) || !isFinite(lat)) continue;
        var xy = toLocalXY(lng, lat);
        localPts.push(xy);
        sumX += xy.x;
        sumY += xy.y;
        if (xy.x < minX) minX = xy.x;
        if (xy.x > maxX) maxX = xy.x;
        if (xy.y < minY) minY = xy.y;
        if (xy.y > maxY) maxY = xy.y;
      }
      if (localPts.length < 3 || !isFinite(minX)) return;
      if ((maxX - minX) < 2.2 || (maxY - minY) < 2.2) return;

      var cx = sumX / localPts.length;
      var cy = sumY / localPts.length;
      if (cx * cx + cy * cy > maxRadiusSq) return;

      var dedupKey = Math.round(cx / 4) + ',' + Math.round(cy / 4);
      if (seenCentroids[dedupKey]) return;
      seenCentroids[dedupKey] = true;

      if (overlapsPrimaryComplexBuilding(localPts, minX, maxX, minY, maxY, cx, cy)) {
        return;
      }

      for (var bi = 0; bi < occupiedBoxes.length; bi++) {
        var ob = occupiedBoxes[bi];
        if (cx >= ob.minX && cx <= ob.maxX && cy >= ob.minY && cy <= ob.maxY) {
          return;
        }
      }

      var shape = new THREE.Shape();
      shape.moveTo(localPts[0].x, localPts[0].y);
      for (var j = 1; j < localPts.length; j++) {
        shape.lineTo(localPts[j].x, localPts[j].y);
      }
      shape.closePath();

      var skirtDepth = 3.5;
      if (terrainEnabled && terrainDemState === 'ready') {
        var cGy = getTerrainY(cx, -cy);
        var minCornerGy = cGy;
        for (var lpi = 0; lpi < localPts.length; lpi++) {
          var pGy = getTerrainY(localPts[lpi].x, -localPts[lpi].y);
          if (pGy < minCornerGy) minCornerGy = pGy;
        }
        skirtDepth = Math.max(6.5, (cGy - minCornerGy) + 4.5);
      }
      var geom = new THREE.ExtrudeGeometry(shape, { depth: h + skirtDepth, bevelEnabled: false });
      geom.rotateX(-Math.PI / 2);
      geom.translate(0, -skirtDepth, 0);
      var nonIdx = geom.index ? geom.toNonIndexed() : geom;
      normalizeExtrudeSideUVs(nonIdx);
      var posAttr = nonIdx.attributes.position;
      var normAttr = nonIdx.attributes.normal;
      var uvAttr = nonIdx.attributes.uv;
      if (posAttr && normAttr && posAttr.array.length > 0) {
        buildingEntries.push({
          posArray: new Float32Array(posAttr.array),
          normArray: new Float32Array(normAttr.array),
          uvArray: uvAttr ? new Float32Array(uvAttr.array) : new Float32Array((posAttr.array.length / 3) * 2),
          localPts: localPts,
          height: h,
          minX: minX,
          maxX: maxX,
          minY: minY,
          maxY: maxY,
          cx: cx,
          cy: cy,
          matchedPoi: null
        });
        totalFloats += posAttr.array.length;
        countAdded++;
      }
      if (nonIdx !== geom) nonIdx.dispose();
      geom.dispose();
    }

    for (var fi = 0; fi < features.length; fi++) {
      var feat = features[fi];
      if (!feat || !feat.geometry) continue;
      var props = feat.properties || {};
      var h = Number(props.render_height || props.height);
      if (!isFinite(h) || h <= 0) {
        var lv = Number(props['building:levels'] || props.levels);
        h = (isFinite(lv) && lv > 0) ? lv * 3.0 : 9.0;
      }
      h = Math.max(3.0, Math.min(250.0, h));

      if (feat.geometry.type === 'Polygon') {
        processPolygonRings(feat.geometry.coordinates, h);
      } else if (feat.geometry.type === 'MultiPolygon') {
        var polys = feat.geometry.coordinates || [];
        for (var pi = 0; pi < polys.length; pi++) {
          processPolygonRings(polys[pi], h);
        }
      }
      if (countAdded >= 9000) break;
    }

    if (totalFloats === 0) return;

    // VWorld 주변건물(neighborGroup) + OpenFreeMap 배경건물을 통합 후보로 매칭 (중복 방지 + 정확한 건물 타겟팅)
    var neighborEntries = collectNeighborCandidateEntries();
    var allCandidates = neighborEntries.concat(buildingEntries);
    matchInfraPOIsToCandidates(allCandidates);

    neighborColorMeta = [];
    for (var nei = 0; nei < neighborEntries.length; nei++) {
      var ne = neighborEntries[nei];
      if (ne.matchedPoi) {
        neighborColorMeta.push({
          mesh: ne.mesh,
          category: ne.matchedPoi.category,
          colorHex: ne.matchedPoi.colorHex
        });
      } else {
        var defaultPair = (ne.mesh.userData && ne.mesh.userData.defaultMatPair) ? ne.mesh.userData.defaultMatPair : neighborMatPair;
        if (ne.mesh.material !== defaultPair) {
          ne.mesh.material = defaultPair;
        }
      }
    }

    var mergedPos = new Float32Array(totalFloats);
    var mergedNorm = new Float32Array(totalFloats);
    var mergedColor = new Float32Array(totalFloats);
    var mergedUv = new Float32Array((totalFloats / 3) * 2);
    contextBuildingColorMeta = [];
    var offset = 0;
    var uvOffset = 0;
    for (var ci = 0; ci < buildingEntries.length; ci++) {
      var entry = buildingEntries[ci];
      var len = entry.posArray.length;
      mergedPos.set(entry.posArray, offset);
      var bldgGroundY = (terrainEnabled && terrainDemState === 'ready') ? getTerrainY(entry.cx, -entry.cy) : 0;
      if (bldgGroundY !== 0) {
        for (var yi = offset + 1; yi < offset + len; yi += 3) {
          mergedPos[yi] += bldgGroundY;
        }
      }
      mergedNorm.set(entry.normArray, offset);
      if (entry.uvArray) {
        mergedUv.set(entry.uvArray, uvOffset);
      }

      // 높이별 도시 건축 매스 톤 분화 + 한국 도심 실제 옥상 팔레트(초록 우레탄 방수·테라코타·웜 콘크리트·슬레이트) + Fake AO
      var bH = Math.max(3.0, entry.height || 9.0);
      var toneR = CONTEXT_DEFAULT_COLOR.r;
      var toneG = CONTEXT_DEFAULT_COLOR.g;
      var toneB = CONTEXT_DEFAULT_COLOR.b;
      var roofR = toneR, roofG = toneG, roofB = toneB;
      if (bH <= 28.0) {
        // 아파트가 아닌 주택·빌라·상가건물(1~9층): 저채도 6종 도심 옥상 팔레트 (테라코타·세이지·슬레이트블루·웜스톤·차콜·콘크리트)
        var wallHash = Math.abs(Math.floor(entry.cx * 7.3 + entry.cy * 19.1)) % 3;
        if (wallHash === 0) { toneR = 0.84; toneG = 0.82; toneB = 0.79; }
        else if (wallHash === 1) { toneR = 0.81; toneG = 0.79; toneB = 0.76; }
        else { toneR = 0.82; toneG = 0.82; toneB = 0.82; }

        var roofHash = Math.abs(Math.floor(entry.cx * 13.7 + entry.cy * 29.3)) % 6;
        if (roofHash === 0) { roofR = 0.66; roofG = 0.52; roofB = 0.46; }      // 저채도 뮤트 테라코타/적갈색
        else if (roofHash === 1) { roofR = 0.52; roofG = 0.62; roofB = 0.55; } // 저채도 세이지/우레탄 그린
        else if (roofHash === 2) { roofR = 0.54; roofG = 0.61; roofB = 0.66; } // 저채도 슬레이트 블루
        else if (roofHash === 3) { roofR = 0.69; roofG = 0.64; roofB = 0.58; } // 웜 브라운/베이지 스톤
        else if (roofHash === 4) { roofR = 0.53; roofG = 0.54; roofB = 0.56; } // 차분한 차콜 슬레이트
        else { roofR = 0.75; roofG = 0.73; roofB = 0.69; }                     // 웜 라이트 콘크리트
      } else {
        // 주변 아파트/고층 타워: 통일된 깔끔한 라이트 그레이 건축 매스
        toneR = 0.83; toneG = 0.84; toneB = 0.86;
        roofR = 0.79; roofG = 0.81; roofB = 0.83;
      }

      var vertexStart = offset / 3;
      var vertexCount = len / 3;
      for (var vi = 0; vi < len; vi += 3) {
        var ny = entry.normArray[vi + 1];
        var localY = entry.posArray[vi + 1];
        var ao = 1.0;
        var baseR = toneR, baseG = toneG, baseB = toneB;
        if (ny > 0.5) {
          ao = 1.04; // 옥상면은 약간 밝게 + 옥상 UV를 단색 영역(0.01, 0.01)으로 고정해 창호/사선 매핑 제거
          baseR = roofR; baseG = roofG; baseB = roofB;
          var uIdx = uvOffset + (vi / 3) * 2;
          mergedUv[uIdx] = 0.01;
          mergedUv[uIdx + 1] = 0.01;
        } else {
          var hRatio = Math.max(0, Math.min(1, localY / bH));
          ao = 0.78 + 0.24 * hRatio; // 지면 접지부 Fake AO
        }
        mergedColor[offset + vi] = Math.min(1, baseR * ao);
        mergedColor[offset + vi + 1] = Math.min(1, baseG * ao);
        mergedColor[offset + vi + 2] = Math.min(1, baseB * ao);
      }
      if (entry.matchedPoi) {
        contextBuildingColorMeta.push({
          startVertex: vertexStart,
          count: vertexCount,
          category: entry.matchedPoi.category,
          colorHex: entry.matchedPoi.colorHex
        });
      }
      offset += len;
      uvOffset += (len / 3) * 2;
    }

    var mergedGeom = new THREE.BufferGeometry();
    mergedGeom.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
    mergedGeom.setAttribute('normal', new THREE.BufferAttribute(mergedNorm, 3));
    mergedGeom.setAttribute('color', new THREE.BufferAttribute(mergedColor, 3));
    mergedGeom.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));
    mergedGeom.computeBoundingSphere();

    var ctxEffOpacity = getEffectiveNeighborOpacity(false);
    var contextMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: neighborFacadePBR.map,
      bumpMap: neighborFacadePBR.bumpMap,
      bumpScale: 0.12,
      emissive: new THREE.Color(0xffd28a),
      emissiveMap: neighborFacadePBR.emissiveMap,
      emissiveIntensity: currentArchTimePhase === 'night' ? 0.34 : (currentArchTimePhase === 'sunset' ? 0.12 : 0.0),
      roughness: 0.88,
      metalness: 0.03,
      envMapIntensity: currentArchTimePhase === 'night' ? 0.30 : (currentArchTimePhase === 'sunset' ? 0.42 : 0.24),
      transparent: ctxEffOpacity < 0.995,
      opacity: ctxEffOpacity
    });
    contextBuildingsMat = contextMat;
    contextBuildingsMesh = new THREE.Mesh(mergedGeom, contextMat);
    refreshOpenFreeMapInfraColors();
    contextBuildingsMesh.castShadow = true;
    contextBuildingsMesh.receiveShadow = true;
    contextBuildingsMesh.userData = {
      isNeighbor: true,
      isOpenFreeMapContext: true
    };
    neighborGroup.add(contextBuildingsMesh);
    directSunlightOccluderMeshes = null;
    if (typeof invalidateDirectSunlight === 'function') {
      invalidateDirectSunlight(true);
    }
  }

  function ensureOpenFreeMapContextBuildings() {
    if (contextBuildingsState === 'done') {
      if (!contextBuildingsMesh && cachedOpenFreeMapBuildings) {
        buildMergedOpenFreeMapContextBuildings(cachedOpenFreeMapBuildings);
      }
      return;
    }
    if (contextBuildingsState === 'loading') return;
    if (cachedOpenFreeMapBuildings) {
      contextBuildingsState = 'done';
      buildMergedOpenFreeMapContextBuildings(cachedOpenFreeMapBuildings);
      return;
    }

    contextBuildingsState = 'loading';
    ensureMapLibreLoaded(function (ok) {
      if (!ok) {
        contextBuildingsState = 'idle';
        return;
      }
      try {
        var offId = 'openfreemap_context_bld_cache';
        var oldEl = document.getElementById(offId);
        if (oldEl && oldEl.parentNode) oldEl.parentNode.removeChild(oldEl);

        var offDiv = document.createElement('div');
        offDiv.id = offId;
        offDiv.style.cssText = 'position:fixed; left:-9999px; top:-9999px; width:1280px; height:1280px; pointer-events:none; visibility:hidden;';
        document.body.appendChild(offDiv);

        var mlMap = new window.maplibregl.Map({
          container: offDiv,
          style: 'https://tiles.openfreemap.org/styles/positron',
          center: [center.lng, center.lat],
          zoom: 15,
          interactive: false,
          attributionControl: false,
          fadeDuration: 0
        });

        var finished = false;
        var timer = setTimeout(function () {
          if (!finished) {
            finished = true;
            contextBuildingsState = 'idle';
            try { mlMap.remove(); } catch (e) {}
            if (offDiv.parentNode) offDiv.parentNode.removeChild(offDiv);
          }
        }, 9000);

        mlMap.on('error', function () {
          if (!finished) {
            finished = true;
            clearTimeout(timer);
            contextBuildingsState = 'idle';
            try { mlMap.remove(); } catch (e) {}
            if (offDiv.parentNode) offDiv.parentNode.removeChild(offDiv);
          }
        });

        mlMap.once('idle', function () {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          try {
            var feats = mlMap.querySourceFeatures('openmaptiles', { sourceLayer: 'building' }) || [];
            cachedOpenFreeMapBuildings = feats;
            contextBuildingsState = 'done';
            buildMergedOpenFreeMapContextBuildings(feats);
          } catch (err) {
            contextBuildingsState = 'idle';
          } finally {
            try { mlMap.remove(); } catch (e) {}
            if (offDiv.parentNode) offDiv.parentNode.removeChild(offDiv);
          }
        });
      } catch (err) {
        contextBuildingsState = 'idle';
      }
    });
  }

  var normalMapLabelsVisible = false;
  var normalMapGroundCache = { withLabels: null, withoutLabels: null };
  var currentGroundMapType = 'normal';
  var infraLabelsVisible = true;

  // 네이버 지도 및 가상 조경 지반 로드 (CORS 클린 로더 & 신카이 가상 조경 지원)
  function loadNaverMapGroundTexture(mapType, customHex) {
    currentGroundMapType = mapType || 'normal';
    // 1. 가상 지반 옵션: 9종 상호 연결 모듈러 타일 (도로 & 연두색 평지 블록)
    if (mapType === 'virtual') {
      console.warn("[3D View] Loading 9-Tile Interconnected Modular Ground Texture (Roads & Light-Green Grounds)...");
      var virtualLoader = new THREE.TextureLoader();
      virtualLoader.load('assets/images/shinkai_9tile_modular_ground_feathered.jpg', function (tex) {
        tex.encoding = THREE.sRGBEncoding;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;

        groundMat.map = tex;
        groundMat.roughness = 0.85;
        groundMat.needsUpdate = true;
        window.debugNaverStatus = { called: true, mapType: 'virtual', updated: true, tileCount: 0 };
        console.warn("[3D View] 9-Tile Interconnected Modular Ground Texture successfully loaded!");
      }, undefined, function (err) {
        console.warn("[3D View] Virtual ground texture fallback:", err);
      });
      return;
    }

    // 1-2. 사용자 지정 단색(컬러피커) 또는 파스텔 연녹색 바닥 스킨
    if (mapType === 'pastel_green' || mapType === 'custom_color') {
      var baseCol = new THREE.Color(customHex || '#BBD59A');
      var centerCol = baseCol.clone().lerp(new THREE.Color('#ffffff'), 0.22);
      var edgeCol = baseCol.clone().lerp(new THREE.Color('#000000'), 0.06);
      var gridCol = baseCol.clone().lerp(new THREE.Color('#000000'), 0.25);

      var pgCanvas = document.createElement('canvas');
      pgCanvas.width = 1280;
      pgCanvas.height = 1280;
      var pgCtx = pgCanvas.getContext('2d');
      var pgGrad = pgCtx.createRadialGradient(640, 640, 80, 640, 640, 640);
      pgGrad.addColorStop(0.0, '#' + centerCol.getHexString());
      pgGrad.addColorStop(0.55, '#' + baseCol.getHexString());
      pgGrad.addColorStop(1.0, '#' + edgeCol.getHexString());
      pgCtx.fillStyle = pgGrad;
      pgCtx.fillRect(0, 0, 1280, 1280);

      // 은은한 건축 그리드 라인
      pgCtx.strokeStyle = 'rgba(' + Math.round(gridCol.r * 255) + ',' + Math.round(gridCol.g * 255) + ',' + Math.round(gridCol.b * 255) + ',0.16)';
      pgCtx.lineWidth = 1.5;
      var pgStep = 64;
      for (var px = 0; px <= 1280; px += pgStep) {
        pgCtx.beginPath();
        pgCtx.moveTo(px, 0);
        pgCtx.lineTo(px, 1280);
        pgCtx.stroke();
      }
      for (var py = 0; py <= 1280; py += pgStep) {
        pgCtx.beginPath();
        pgCtx.moveTo(0, py);
        pgCtx.lineTo(1280, py);
        pgCtx.stroke();
      }

      // 지평선 포그(#d6e8f6)와 자연스럽게 페이드아웃
      var pgEdge = pgCtx.createRadialGradient(640, 640, 525, 640, 640, 640);
      pgEdge.addColorStop(0.0, 'rgba(214, 232, 246, 0.0)');
      pgEdge.addColorStop(1.0, '#d6e8f6');
      pgCtx.fillStyle = pgEdge;
      pgCtx.fillRect(0, 0, 1280, 1280);

      var pgTex = new THREE.CanvasTexture(pgCanvas);
      pgTex.encoding = THREE.sRGBEncoding;
      pgTex.wrapS = THREE.ClampToEdgeWrapping;
      pgTex.wrapT = THREE.ClampToEdgeWrapping;

      groundMat.map = pgTex;
      groundMat.roughness = 0.88;
      groundMat.needsUpdate = true;
      ground.scale.set(1, 1, 1);
      ground.position.set(0, -0.2, 0);
      if (terrainEnabled && terrainDemState === 'ready') {
        applyTerrainToGround();
      }
      window.debugNaverStatus = { called: true, mapType: mapType, updated: true, tileCount: 0 };
      return;
    }

    // 1-3. 일반 지도('normal') & 위성+도로('hybrid'): MapLibre 오프스크린 1회 캡처 (텍스트 ON/OFF 완벽 제어, 실패 시 네이버 지도 폴백)
    if (mapType === 'normal' || mapType === 'hybrid' || !mapType) {
      var isHybridSkin = (mapType === 'hybrid');
      var cacheKey = (isHybridSkin ? 'hybrid_' : 'normal_') + (normalMapLabelsVisible ? 'withLabels' : 'withoutLabels');
      if (normalMapGroundCache[cacheKey] && normalMapGroundCache[cacheKey].tex) {
        var cachedEntry = normalMapGroundCache[cacheKey];
        groundMat.map = cachedEntry.tex;
        groundMat.roughness = 0.88;
        groundMat.needsUpdate = true;
        ground.scale.set(cachedEntry.scaleX, cachedEntry.scaleY, 1);
        ground.position.set(cachedEntry.posX, -0.2, cachedEntry.posZ);
        if (terrainEnabled && terrainDemState === 'ready') {
          applyTerrainToGround();
        }
        return;
      }
      ensureMapLibreLoaded(function (ok) {
        if (!ok) {
          tryInit();
          return;
        }
        try {
          var offId = 'openfreemap_3d_ground_cache';
          var oldEl = document.getElementById(offId);
          if (oldEl && oldEl.parentNode) oldEl.parentNode.removeChild(oldEl);

          var offDiv = document.createElement('div');
          offDiv.id = offId;
          offDiv.style.cssText = 'position:fixed; left:-9999px; top:-9999px; width:1280px; height:1280px; pointer-events:none; visibility:hidden;';
          document.body.appendChild(offDiv);

          var mlMap = new window.maplibregl.Map({
            container: offDiv,
            style: 'https://tiles.openfreemap.org/styles/positron',
            center: [center.lng, center.lat],
            zoom: 15, // MapLibre 512px 기준 z15 == 256px 기준 z16 (1280px == 2 * groundRadius)
            interactive: false,
            attributionControl: false,
            preserveDrawingBuffer: true,
            fadeDuration: 0,
            pixelRatio: 1.5
          });

          // 전체 지도 하이엔드 건축 조감도(ArchViz) 스타일 커스터마이징
          // (웜 아이보리 대지 + 세이지 공원 녹지 + 진한 아스팔트 도로 & 백색 차선 + 차분한 하천 블루)
          mlMap.once('styledata', function () {
            try {
              var st = mlMap.getStyle();
              var layers = (st && st.layers) || [];
              var firstSymbolId = null;
              var firstRoadOrWaterId = null;
              var firstNonBgLayerId = null;
              var roadSourceId = 'openmaptiles';
              for (var li = 0; li < layers.length; li++) {
                var lyr = layers[li];
                if (!lyr || !lyr.id) continue;
                var srcLayer = lyr['source-layer'] || '';
                var id = lyr.id;
                if (!firstNonBgLayerId && lyr.type !== 'background') {
                  firstNonBgLayerId = id;
                }
                if (srcLayer === 'transportation' && lyr.source) {
                  roadSourceId = lyr.source;
                }
                if (!firstRoadOrWaterId && (srcLayer === 'water' || srcLayer === 'waterway' || srcLayer === 'transportation' || srcLayer === 'park')) {
                  firstRoadOrWaterId = id;
                }
                if (lyr.type === 'symbol' && !firstSymbolId) {
                  firstSymbolId = id;
                }
                try {
                  if (lyr.type === 'background') {
                    mlMap.setPaintProperty(id, 'background-color', '#efece4');
                  } else if (lyr.type === 'symbol') {
                    if (!normalMapLabelsVisible) {
                      mlMap.setLayoutProperty(id, 'visibility', 'none');
                      continue;
                    }
                    // 지도 위 모든 텍스트 크기를 위치 유지한 채 1/2로 축소 (MapLibre top-level zoom 규칙 준수)
                    if (lyr.layout && lyr.layout['text-field'] !== undefined) {
                      var curTextSize = lyr.layout['text-size'];
                      var scaledTextSize = null;
                      if (curTextSize === undefined) {
                        scaledTextSize = 8;
                      } else if (typeof curTextSize === 'number') {
                        scaledTextSize = Math.max(4, curTextSize * 0.5);
                      } else if (curTextSize && typeof curTextSize === 'object' && Array.isArray(curTextSize.stops)) {
                        scaledTextSize = Object.assign({}, curTextSize, {
                          stops: curTextSize.stops.map(function (stItem) {
                            return [stItem[0], typeof stItem[1] === 'number' ? Math.max(4, stItem[1] * 0.5) : stItem[1]];
                          })
                        });
                      } else if (Array.isArray(curTextSize) && curTextSize.length >= 4) {
                        var op = curTextSize[0];
                        if (op === 'interpolate' || op === 'interpolate-hcl' || op === 'interpolate-lab') {
                          scaledTextSize = curTextSize.slice();
                          for (var si = 4; si < scaledTextSize.length; si += 2) {
                            if (typeof scaledTextSize[si] === 'number') {
                              scaledTextSize[si] = Math.max(4, scaledTextSize[si] * 0.5);
                            }
                          }
                        } else if (op === 'step') {
                          scaledTextSize = curTextSize.slice();
                          if (typeof scaledTextSize[2] === 'number') {
                            scaledTextSize[2] = Math.max(4, scaledTextSize[2] * 0.5);
                          }
                          for (var sj = 4; sj < scaledTextSize.length; sj += 2) {
                            if (typeof scaledTextSize[sj] === 'number') {
                              scaledTextSize[sj] = Math.max(4, scaledTextSize[sj] * 0.5);
                            }
                          }
                        }
                      }
                      if (scaledTextSize !== null) {
                        mlMap.setLayoutProperty(id, 'text-size', scaledTextSize);
                      }
                      if (isHybridSkin) {
                        mlMap.setPaintProperty(id, 'text-color', '#f8fafc');
                        mlMap.setPaintProperty(id, 'text-halo-color', 'rgba(15, 23, 42, 0.88)');
                        mlMap.setPaintProperty(id, 'text-halo-width', 1.4);
                      } else {
                        mlMap.setPaintProperty(id, 'text-color', '#3b4554');
                        mlMap.setPaintProperty(id, 'text-halo-color', 'rgba(243, 241, 235, 0.92)');
                        mlMap.setPaintProperty(id, 'text-halo-width', 1.2);
                      }
                    }
                  } else if (isHybridSkin) {
                    // 위성+도로 모드: 위성 사진 위에 깔끔한 도로선만 남기고 기존 벡터 면(fill)은 모두 숨김
                    if (srcLayer === 'transportation' && lyr.type === 'line') {
                      if (/rail|transit/i.test(id)) {
                        mlMap.setPaintProperty(id, 'line-color', 'rgba(203, 213, 225, 0.55)');
                      } else if (/casing|outline/i.test(id)) {
                        mlMap.setPaintProperty(id, 'line-color', 'rgba(15, 23, 42, 0.45)');
                      } else if (/motorway|trunk/i.test(id)) {
                        mlMap.setPaintProperty(id, 'line-color', 'rgba(251, 191, 36, 0.72)');
                      } else if (/major|primary|secondary/i.test(id)) {
                        mlMap.setPaintProperty(id, 'line-color', 'rgba(248, 250, 252, 0.65)');
                      } else if (/minor|service|street|link|road|highway/i.test(id)) {
                        mlMap.setPaintProperty(id, 'line-color', 'rgba(226, 232, 240, 0.38)');
                      }
                    } else if (lyr.type === 'fill' || lyr.type === 'line') {
                      mlMap.setLayoutProperty(id, 'visibility', 'none');
                    }
                  } else if (srcLayer === 'water' || srcLayer === 'waterway' || /water/i.test(id)) {
                    if (lyr.type === 'fill') {
                      mlMap.setPaintProperty(id, 'fill-color', '#a8d2e6');
                      mlMap.setPaintProperty(id, 'fill-opacity', 1);
                    } else if (lyr.type === 'line') {
                      mlMap.setPaintProperty(id, 'line-color', '#94c4dc');
                      mlMap.setPaintProperty(id, 'line-opacity', 1);
                    }
                  } else if (srcLayer === 'park' && lyr.type === 'fill') {
                    mlMap.setPaintProperty(id, 'fill-color', '#a9cf7c');
                    mlMap.setPaintProperty(id, 'fill-opacity', 1);
                  } else if ((id === 'landcover_wood' || /wood|forest/i.test(id)) && lyr.type === 'fill') {
                    mlMap.setPaintProperty(id, 'fill-color', '#8ab667');
                    mlMap.setPaintProperty(id, 'fill-opacity', 1);
                  } else if (/grass|meadow|scrub|park/i.test(id) && lyr.type === 'fill') {
                    mlMap.setPaintProperty(id, 'fill-color', '#a9cf7c');
                    mlMap.setPaintProperty(id, 'fill-opacity', 1);
                  } else if (/sand|soil|farmland|pitch|playground/i.test(id) && lyr.type === 'fill') {
                    mlMap.setPaintProperty(id, 'fill-color', '#e2d6c1');
                    mlMap.setPaintProperty(id, 'fill-opacity', 1);
                  } else if (srcLayer === 'landuse' && lyr.type === 'fill') {
                    mlMap.setPaintProperty(id, 'fill-color', '#ebe7de');
                    mlMap.setPaintProperty(id, 'fill-opacity', 1);
                  } else if (srcLayer === 'building' && lyr.type === 'fill') {
                    mlMap.setPaintProperty(id, 'fill-color', '#d5d1c7');
                    mlMap.setPaintProperty(id, 'fill-opacity', 0.55);
                  } else if (srcLayer === 'transportation' && lyr.type === 'line') {
                    if (/rail|transit/i.test(id)) {
                      mlMap.setPaintProperty(id, 'line-color', '#646b75');
                    } else if (/casing|outline/i.test(id)) {
                      mlMap.setPaintProperty(id, 'line-color', '#dfdcd3');
                    } else if (/motorway|trunk|primary/i.test(id)) {
                      mlMap.setPaintProperty(id, 'line-color', '#7c828a');
                    } else if (/major|secondary|tertiary/i.test(id)) {
                      mlMap.setPaintProperty(id, 'line-color', '#91979f');
                    } else if (/path|track|footway|cycleway/i.test(id)) {
                      mlMap.setPaintProperty(id, 'line-color', '#e3dfd5');
                    } else if (/minor|service|street|link|road|highway/i.test(id)) {
                      mlMap.setPaintProperty(id, 'line-color', '#b5b9bf');
                    }
                  }
                } catch (pErr) {}
              }

              // 일반 지도: 카테고리별 은은한 심리스(64x64) 건축 모형 패턴 등록 + 정밀 토지이용/지피 레이어 추가
              if (!isHybridSkin && roadSourceId) {
                // OSM 토지이용 태그가 누락된 빈 땅(하천 둔치·주차장·철도변 등)에만 은은하게 위성 지면 톤(28%) 보강
                try {
                  if (!mlMap.getSource('archviz_bg_aerial_src')) {
                    mlMap.addSource('archviz_bg_aerial_src', {
                      type: 'raster',
                      tiles: [
                        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
                      ],
                      tileSize: 256,
                      maxzoom: 18
                    });
                  }
                  if (!mlMap.getLayer('archviz_bg_aerial_layer')) {
                    mlMap.addLayer({
                      id: 'archviz_bg_aerial_layer',
                      type: 'raster',
                      source: 'archviz_bg_aerial_src',
                      paint: {
                        'raster-opacity': 0.28,
                        'raster-saturation': -0.15,
                        'raster-brightness-min': 0.22,
                        'raster-contrast': 0.04
                      }
                    }, firstNonBgLayerId || firstRoadOrWaterId || firstSymbolId || undefined);
                  }
                } catch (bgAerErr) {}
                var makeSeamlessPattern = function (baseHex, mode, seedVal) {
                  var ps = 64;
                  var pc = document.createElement('canvas');
                  pc.width = ps;
                  pc.height = ps;
                  var pctx = pc.getContext('2d');
                  pctx.fillStyle = baseHex;
                  pctx.fillRect(0, 0, ps, ps);
                  var s = seedVal || 1337;
                  function prand() {
                    s = (s * 16807) % 2147483647;
                    return (s - 1) / 2147483646;
                  }
                  if (mode === 'grass') {
                    // 공원/잔디: 은은한 잔디 결 점묘
                    for (var gi = 0; gi < 260; gi++) {
                      var gx = Math.floor(prand() * ps);
                      var gy = Math.floor(prand() * ps);
                      var gl = 1 + Math.floor(prand() * 2);
                      pctx.fillStyle = prand() > 0.5 ? 'rgba(220,242,178,0.22)' : 'rgba(116,158,76,0.18)';
                      pctx.fillRect(gx, gy, 1, gl);
                    }
                  } else if (mode === 'wood') {
                    // 산림/숲: 부드러운 유기적 수관 군락 점묘 (토러스 래핑으로 심리스 보장)
                    for (var wi = 0; wi < 42; wi++) {
                      var wx = prand() * ps;
                      var wy = prand() * ps;
                      var wr = 2.5 + prand() * 4.5;
                      pctx.fillStyle = prand() > 0.45 ? 'rgba(98,142,66,0.24)' : 'rgba(176,208,132,0.18)';
                      for (var ox = -ps; ox <= ps; ox += ps) {
                        for (var oy = -ps; oy <= ps; oy += ps) {
                          pctx.beginPath();
                          pctx.arc(wx + ox, wy + oy, wr, 0, Math.PI * 2);
                          pctx.fill();
                        }
                      }
                    }
                  } else if (mode === 'soil') {
                    // 학교 운동장/흙/모래: 미세한 모래·토양 알갱이
                    for (var si2 = 0; si2 < 320; si2++) {
                      var sx = Math.floor(prand() * ps);
                      var sy = Math.floor(prand() * ps);
                      pctx.fillStyle = prand() > 0.5 ? 'rgba(255,248,235,0.22)' : 'rgba(168,145,114,0.18)';
                      pctx.fillRect(sx, sy, 1 + (si2 % 2), 1);
                    }
                  } else {
                    // 일반 평지/주거/상업 대지: 초미세 트래버틴 석재 그레인
                    for (var ti = 0; ti < 180; ti++) {
                      var tx = Math.floor(prand() * ps);
                      var ty = Math.floor(prand() * ps);
                      pctx.fillStyle = prand() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(155,148,136,0.10)';
                      pctx.fillRect(tx, ty, 2, 1);
                    }
                  }
                  var imgData = pctx.getImageData(0, 0, ps, ps);
                  return { width: ps, height: ps, data: new Uint8Array(imgData.data.buffer) };
                };

                try {
                  if (!mlMap.hasImage('archviz_pat_grass')) mlMap.addImage('archviz_pat_grass', makeSeamlessPattern('#a9cf7c', 'grass', 101));
                  if (!mlMap.hasImage('archviz_pat_wood')) mlMap.addImage('archviz_pat_wood', makeSeamlessPattern('#8ab667', 'wood', 202));
                  if (!mlMap.hasImage('archviz_pat_soil')) mlMap.addImage('archviz_pat_soil', makeSeamlessPattern('#e2d6c1', 'soil', 303));
                  if (!mlMap.hasImage('archviz_pat_stone_res')) mlMap.addImage('archviz_pat_stone_res', makeSeamlessPattern('#ebe7de', 'stone', 404));
                  if (!mlMap.hasImage('archviz_pat_stone_com')) mlMap.addImage('archviz_pat_stone_com', makeSeamlessPattern('#e3dfd7', 'stone', 505));
                } catch (patErr) {}

                // 기존 공원·산림 레이어에도 패턴 적용
                for (var pli = 0; pli < layers.length; pli++) {
                  var pLyr = layers[pli];
                  if (!pLyr || pLyr.type !== 'fill') continue;
                  var pSrc = pLyr['source-layer'] || '';
                  try {
                    if (pSrc === 'park' || /grass|meadow|scrub|park/i.test(pLyr.id)) {
                      mlMap.setPaintProperty(pLyr.id, 'fill-pattern', 'archviz_pat_grass');
                    } else if (pLyr.id === 'landcover_wood' || /wood|forest/i.test(pLyr.id)) {
                      mlMap.setPaintProperty(pLyr.id, 'fill-pattern', 'archviz_pat_wood');
                    }
                  } catch (plErr) {}
                }

                var insertBeforeRoad = firstRoadOrWaterId || firstSymbolId || undefined;
                var archvizLandLayers = [
                  {
                    id: 'archviz_lu_residential',
                    sourceLayer: 'landuse',
                    filter: ['in', 'class', 'residential', 'neighbourhood', 'suburb'],
                    pattern: 'archviz_pat_stone_res'
                  },
                  {
                    id: 'archviz_lu_commercial',
                    sourceLayer: 'landuse',
                    filter: ['in', 'class', 'commercial', 'retail', 'industrial', 'hospital'],
                    pattern: 'archviz_pat_stone_com'
                  },
                  {
                    id: 'archviz_lu_soil_school',
                    sourceLayer: 'landuse',
                    filter: ['in', 'class', 'school', 'university', 'college', 'kindergarten', 'pitch', 'stadium', 'playground', 'construction'],
                    pattern: 'archviz_pat_soil'
                  },
                  {
                    id: 'archviz_lc_sand',
                    sourceLayer: 'landcover',
                    filter: ['in', 'class', 'sand', 'farmland'],
                    pattern: 'archviz_pat_soil'
                  },
                  {
                    id: 'archviz_lc_grass',
                    sourceLayer: 'landcover',
                    filter: ['in', 'class', 'grass', 'wetland'],
                    pattern: 'archviz_pat_grass'
                  },
                  {
                    id: 'archviz_lc_wood',
                    sourceLayer: 'landcover',
                    filter: ['==', 'class', 'wood'],
                    pattern: 'archviz_pat_wood'
                  }
                ];
                archvizLandLayers.forEach(function (al) {
                  try {
                    if (!mlMap.getLayer(al.id)) {
                      mlMap.addLayer({
                        id: al.id,
                        type: 'fill',
                        source: roadSourceId,
                        'source-layer': al.sourceLayer,
                        filter: al.filter,
                        paint: {
                          'fill-pattern': al.pattern,
                          'fill-opacity': 1.0
                        }
                      }, insertBeforeRoad);
                    }
                  } catch (alErr) {}
                });
              }

              // 위성+도로 모드일 때 도로 레이어 아래에 고해상도 실사 위성사진 배치 (텍스트 없음)
              if (isHybridSkin) {
                try {
                  if (!mlMap.getSource('hybrid_satellite_src')) {
                    mlMap.addSource('hybrid_satellite_src', {
                      type: 'raster',
                      tiles: [
                        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
                      ],
                      tileSize: 256,
                      maxzoom: 18
                    });
                  }
                  if (!mlMap.getLayer('hybrid_satellite_layer')) {
                    mlMap.addLayer({
                      id: 'hybrid_satellite_layer',
                      type: 'raster',
                      source: 'hybrid_satellite_src',
                      paint: {
                        'raster-opacity': 1.0
                      }
                    }, firstRoadOrWaterId || firstSymbolId || undefined);
                  }
                } catch (hybErr) {}
              }

              // 전체 지도 간선도로/고속도로 중앙 백색 점선(차선) 오버레이 추가
              try {
                if (roadSourceId && !mlMap.getLayer('archviz_road_centerline')) {
                  mlMap.addLayer({
                    id: 'archviz_road_centerline',
                    type: 'line',
                    source: roadSourceId,
                    'source-layer': 'transportation',
                    filter: ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary'],
                    layout: {
                      'line-cap': 'butt',
                      'line-join': 'round'
                    },
                    paint: {
                      'line-color': 'rgba(248, 250, 252, 0.82)',
                      'line-width': ['interpolate', ['linear'], ['zoom'], 13, 0.6, 15, 1.15, 17, 1.8],
                      'line-dasharray': [4, 4]
                    }
                  }, firstSymbolId || undefined);
                }
              } catch (clErr) {}
            } catch (sErr) {}
          });

          var captured = false;
          var fallbackTimer = setTimeout(function () {
            if (!captured) {
              captured = true;
              try { mlMap.remove(); } catch (e) {}
              if (offDiv.parentNode) offDiv.parentNode.removeChild(offDiv);
              tryInit();
            }
          }, 9000);

          mlMap.on('error', function () {
            if (!captured) {
              captured = true;
              clearTimeout(fallbackTimer);
              try { mlMap.remove(); } catch (e) {}
              if (offDiv.parentNode) offDiv.parentNode.removeChild(offDiv);
              tryInit();
            }
          });

          mlMap.once('idle', function () {
            if (captured) return;
            captured = true;
            clearTimeout(fallbackTimer);
            try {
              var srcCanvas = mlMap.getCanvas();
              var outSize = srcCanvas.width || 1920;
              var pCanvas = document.createElement('canvas');
              pCanvas.width = outSize;
              pCanvas.height = outSize;
              var pCtx = pCanvas.getContext('2d');
              pCtx.drawImage(srcCanvas, 0, 0, outSize, outSize);

              // 지평선 포그(#d6e8f6)와 자연스럽게 페더링
              var halfOut = outSize / 2;
              var pRad = pCtx.createRadialGradient(halfOut, halfOut, halfOut * 0.84, halfOut, halfOut, halfOut);
              pRad.addColorStop(0.0, 'rgba(214, 232, 246, 0.0)');
              pRad.addColorStop(1.0, '#d6e8f6');
              pCtx.fillStyle = pRad;
              pCtx.fillRect(0, 0, outSize, outSize);

              var posTex = new THREE.CanvasTexture(pCanvas);
              posTex.encoding = THREE.sRGBEncoding;
              posTex.wrapS = THREE.ClampToEdgeWrapping;
              posTex.wrapT = THREE.ClampToEdgeWrapping;
              posTex.anisotropy = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;

              groundMat.map = posTex;
              groundMat.roughness = 0.88;
              groundMat.needsUpdate = true;

              // MapLibre 실제 지리 경계(getBounds)를 3D 미터 좌표계에 정확히 1:1 정렬
              try {
                var mlBounds = mlMap.getBounds();
                if (mlBounds) {
                  var swXY = toLocalXY(mlBounds.getWest(), mlBounds.getSouth());
                  var neXY = toLocalXY(mlBounds.getEast(), mlBounds.getNorth());
                  var spanX = Math.abs(neXY.x - swXY.x);
                  var spanY = Math.abs(neXY.y - swXY.y);
                  var baseDiam = groundRadius * 2;
                  if (spanX > 10 && spanY > 10 && baseDiam > 10) {
                    ground.scale.set(spanX / baseDiam, spanY / baseDiam, 1);
                    ground.position.set((swXY.x + neXY.x) * 0.5, -0.2, -(swXY.y + neXY.y) * 0.5);
                    if (terrainEnabled && terrainDemState === 'ready') {
                      applyTerrainToGround();
                    }
                  }
                  normalMapGroundCache[cacheKey] = {
                    tex: posTex,
                    scaleX: ground.scale.x,
                    scaleY: ground.scale.y,
                    posX: ground.position.x,
                    posZ: ground.position.z
                  };
                  window.debugNaverStatus = {
                    called: true,
                    mapType: 'normal_openfreemap',
                    updated: true,
                    spanX: Math.round(spanX),
                    spanY: Math.round(spanY),
                    baseDiam: Math.round(baseDiam)
                  };
                }
              } catch (bErr) {
                ground.scale.set(1, 1, 1);
                ground.position.set(0, -0.2, 0);
                window.debugNaverStatus = { called: true, mapType: 'normal_openfreemap', updated: true };
              }

              // 이미 로드된 MapLibre 인스턴스에서 일반 건물 3D 데이터도 함께 캐싱
              if (!cachedOpenFreeMapBuildings) {
                try {
                  cachedOpenFreeMapBuildings = mlMap.querySourceFeatures('openmaptiles', { sourceLayer: 'building' }) || [];
                  if (neighborGroup.visible && contextBuildingsState === 'idle') {
                    contextBuildingsState = 'done';
                    buildMergedOpenFreeMapContextBuildings(cachedOpenFreeMapBuildings);
                  }
                } catch (qErr) {}
              }
            } catch (err) {
              tryInit();
            } finally {
              try { mlMap.remove(); } catch (e) {}
              if (offDiv.parentNode) offDiv.parentNode.removeChild(offDiv);
            }
          });
        } catch (err) {
          tryInit();
        }
      });
      return;
    }

    var retryCount = 0;
    function tryInit() {
      if (typeof naver === 'undefined' || !naver.maps) {
        retryCount++;
        if (retryCount <= 25) {
          setTimeout(tryInit, 300);
        } else {
          console.log("[3D View] Naver Maps API timed out. Using curated Anime Procedural Ground.");
        }
        return;
      }

      console.warn("[3D View] Naver Maps API ready! Initializing 3D ground tile capture...");
      var offscreen = document.getElementById('naver_3d_ground_cache');
      if (!offscreen) {
        offscreen = document.createElement('div');
        offscreen.id = 'naver_3d_ground_cache';
        offscreen.style.cssText = 'position:fixed; left:-9999px; top:-9999px; width:1280px; height:1280px; overflow:hidden; z-index:-1000;';
        document.body.appendChild(offscreen);
      } else {
        offscreen.style.width = '1280px';
        offscreen.style.height = '1280px';
        offscreen.innerHTML = "";
      }

      var selectedMapTypeId = naver.maps.MapTypeId.NORMAL;
      if (mapType === 'satellite') selectedMapTypeId = naver.maps.MapTypeId.SATELLITE;
      if (mapType === 'hybrid') selectedMapTypeId = naver.maps.MapTypeId.HYBRID;

      var mapZoom = 16; // 줌 16: 1280px가 약 2,425m를 커버하여 1km 반경원 전체와 광역 인프라를 1:1 매칭
      var metersPerPixel = (156543.03392 * Math.cos(center.lat * Math.PI / 180)) / Math.pow(2, mapZoom);
      var exactSpanMeters = 1280 * metersPerPixel;
      var exactRadius = exactSpanMeters / 2; // 지반 반경 (~1,212m)
      groundRadius = exactRadius;

      // 지반 지오메트리를 실제 네이버 지도 커버리지와 1:1로 일치시킴
      if (ground.geometry) ground.geometry.dispose();
      ground.geometry = new THREE.CircleGeometry(exactRadius, 64);

      try {
        var tempMap = new naver.maps.Map(offscreen, {
          center: new naver.maps.LatLng(center.lat, center.lng),
          zoom: mapZoom,
          mapTypeId: selectedMapTypeId,
          scaleControl: false,
          logoControl: false,
          mapDataControl: false,
          zoomControl: false,
          disableKineticPan: true
        });

        var hasRenderedMap = false;
        window.debugNaverStatus = { called: false, error: null, tileCount: 0, updated: false, mapType: mapType || 'normal' };

        function applyCleanNaverTiles() {
          if (hasRenderedMap) return;
          var imgs = offscreen.querySelectorAll('img');
          window.debugNaverStatus.tileCount = imgs.length;
          if (imgs.length === 0) return;

          var offRect = offscreen.getBoundingClientRect();
          var tilePositions = [];
          imgs.forEach(function (img) {
            var r = img.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && img.src) {
              tilePositions.push({
                src: img.src,
                dx: r.left - offRect.left,
                dy: r.top - offRect.top,
                dw: r.width,
                dh: r.height
              });
            }
          });

          if (tilePositions.length === 0) return;
          hasRenderedMap = true;
          window.debugNaverStatus.called = true;
          console.warn("[Naver Map] Loading clean CORS tiles for WebGL ground. Tile count:", tilePositions.length, "MapType:", mapType || 'normal');

          var canvas = document.createElement('canvas');
          canvas.width = 1280;
          canvas.height = 1280;
          var ctx = canvas.getContext('2d');

          // 기본 아스팔트 베이스
          ctx.fillStyle = (mapType === 'hybrid' || mapType === 'satellite') ? '#1e293b' : '#f1f5f9';
          ctx.fillRect(0, 0, 1280, 1280);

          // CORS 깨끗한 새 이미지 객체로 비동기 로딩 (WebGL texImage2D SecurityError 원천 방지)
          var loadPromises = tilePositions.map(function (tp) {
            return new Promise(function (resolve) {
              var cleanImg = new Image();
              cleanImg.crossOrigin = 'anonymous';
              cleanImg.onload = function () {
                resolve({ img: cleanImg, tp: tp });
              };
              cleanImg.onerror = function () {
                resolve(null);
              };
              cleanImg.src = tp.src;
            });
          });

          Promise.all(loadPromises).then(function (results) {
            var drawnCount = 0;
            results.forEach(function (res) {
              if (res && res.img) {
                ctx.drawImage(res.img, res.tp.dx, res.tp.dy, res.tp.dw, res.tp.dh);
                drawnCount++;
              }
            });
            window.debugNaverStatus.drawnCount = drawnCount;

            // ★ 네이버 지도 고유의 선명한 도로명/건물명/지형 식별성을 유지하면서 지평선과 자연스럽게 융합 ★
            // 1. 과도한 워시아웃 제거: 아주 은은한 웜 틴트만 살짝 부여 (5% 불투명도)
            ctx.save();
            ctx.globalCompositeOperation = 'soft-light';
            ctx.fillStyle = 'rgba(255, 248, 235, 0.25)';
            ctx.fillRect(0, 0, 1280, 1280);

            // 2. 지반 가장자리 원형 비네팅 포그 결합: 중심부 1km 지도는 100% 선명하게 보이고, 최외곽만 지평선 안개와 페더링
            ctx.globalCompositeOperation = 'source-over';
            var halfSize = 640;
            var rad = ctx.createRadialGradient(halfSize, halfSize, halfSize * 0.82, halfSize, halfSize, halfSize);
            rad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
            rad.addColorStop(1.0, '#d6e8f6');
            ctx.fillStyle = rad;
            ctx.fillRect(0, 0, 1280, 1280);
            ctx.restore();

            window.debugNaverCanvas = canvas;

            var naverTex = new THREE.CanvasTexture(canvas);
            naverTex.encoding = THREE.sRGBEncoding;
            naverTex.wrapS = THREE.ClampToEdgeWrapping;
            naverTex.wrapT = THREE.ClampToEdgeWrapping;

            groundMat.map = naverTex;
            groundMat.roughness = 0.85; // 지도의 텍스트와 라인이 또렷하게 보이도록 조명 난반사 억제
            groundMat.needsUpdate = true;
            ground.scale.set(1, 1, 1);
            ground.position.set(0, -0.2, 0);
            if (terrainEnabled && terrainDemState === 'ready') {
              applyTerrainToGround();
            }
            window.debugNaverStatus.updated = true;
            console.warn("[3D View] Ground texture successfully updated with CRISP 1:1 Naver Map tiles! Drawn:", drawnCount);
          }).catch(function (err) {
            window.debugNaverStatus.error = String(err);
            console.error("NAVER TEXTURE PROMISE ERROR:", err);
          });
        }

        // 타일이 offscreen에 비동기 배치되는 즉시 캐치하는 타이머
        var checkAttempts = 0;
        var tileCheckTimer = setInterval(function () {
          checkAttempts++;
          var imgs = offscreen.querySelectorAll('img');
          if (imgs.length >= 8 || checkAttempts > 20) {
            clearInterval(tileCheckTimer);
            if (imgs.length > 0) {
              applyCleanNaverTiles();
            }
          }
        }, 350);

        naver.maps.Event.once(tempMap, 'tilesloaded', function () {
          clearInterval(tileCheckTimer);
          setTimeout(applyCleanNaverTiles, 200);
        });
      } catch (err) {
        console.warn("Naver map init note:", err);
      }
    }

    tryInit();
  }

  // 바닥 지반 기본값: 일반 지도(OpenFreeMap Positron)를 디폴트로 로드
  loadNaverMapGroundTexture('normal');

  // --- 5. Extrude Helper ---
  function createShapeFromRing(ring) {
    if (!ring || ring.length < 3) return null;
    var shape = new THREE.Shape();
    var pts = [];
    var sumY = 0;
    for (var i = 0; i < ring.length; i++) {
      if (!ring[i] || ring[i].length < 2) continue;
      var lng = Number(ring[i][0]);
      var lat = Number(ring[i][1]);
      if (!isFinite(lng) || !isFinite(lat)) continue;
      var p = toLocalXY(lng, lat);
      if (!isFinite(p.x) || !isFinite(p.y)) continue;
      pts.push(p);
      sumY += p.y;
    }
    if (pts.length < 3) return null;

    // toLocalXY(lng, lat)는 +x=동쪽, +y=북쪽이며, ExtrudeGeometry 후 rotateX(-PI/2)는 (x, y) -> (x, -y)로 변환함.
    // 따라서 shape에 pts[j].y를 그대로 넣어야 모든 동과 세대의 위치(-y = 북쪽 -Z) 및 방위/형상이 지도와 1:1 정방향으로 일치함.
    var transformedPts = [];
    for (var j = 0; j < pts.length; j++) {
      var sy = pts[j].y;
      transformedPts.push({ x: pts[j].x, y: sy });
      if (j === 0) shape.moveTo(pts[j].x, sy);
      else shape.lineTo(pts[j].x, sy);
    }
    shape.closePath();
    shape.transformedPts = transformedPts;
    return shape;
  }

  // 폴리곤 점 배열로부터 THREE.Shape 생성
  function createShapeFromPts(pts) {
    if (!pts || pts.length < 3) return null;
    var shape = new THREE.Shape();
    shape.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) {
      shape.lineTo(pts[i].x, pts[i].y);
    }
    shape.closePath();
    return shape;
  }

  function createShapesFromUnitSlice(slice, centerY) {
    var shapes = [];
    var primaryPoints = null;
    var primaryArea = 0;
    var polygons = slice && Array.isArray(slice.polygons) ? slice.polygons : [];
    polygons.forEach(function (polygon) {
      var ring = Array.isArray(polygon) ? polygon : polygon && Array.isArray(polygon.outer) ? polygon.outer : [];
      if (!Array.isArray(ring) || ring.length < 3) return;
      var points = [];
      ring.forEach(function (coordinate) {
        if (!coordinate || coordinate.length < 2) return;
        var lng = Number(coordinate[0]);
        var lat = Number(coordinate[1]);
        if (!isFinite(lng) || !isFinite(lat)) return;
        var local = toLocalXY(lng, lat);
        if (isFinite(local.x) && isFinite(local.y)) {
          points.push({ x: local.x, y: local.y });
        }
      });
      if (points.length > 1 && Math.abs(points[0].x - points[points.length - 1].x) < 1e-6 &&
          Math.abs(points[0].y - points[points.length - 1].y) < 1e-6) {
        points.pop();
      }
      var shape = createShapeFromPts(points);
      if (!shape) return;
      var holes = polygon && !Array.isArray(polygon) && Array.isArray(polygon.holes) ? polygon.holes : [];
      holes.forEach(function (holeRing) {
        if (!Array.isArray(holeRing) || holeRing.length < 3) return;
        var holePoints = [];
        holeRing.forEach(function (coordinate) {
          if (!coordinate || coordinate.length < 2) return;
          var local = toLocalXY(Number(coordinate[0]), Number(coordinate[1]));
          if (isFinite(local.x) && isFinite(local.y)) {
            holePoints.push({ x: local.x, y: local.y });
          }
        });
        if (holePoints.length > 1 && Math.abs(holePoints[0].x - holePoints[holePoints.length - 1].x) < 1e-6 &&
            Math.abs(holePoints[0].y - holePoints[holePoints.length - 1].y) < 1e-6) {
          holePoints.pop();
        }
        if (holePoints.length < 3) return;
        var holePath = new THREE.Path();
        holePath.moveTo(holePoints[0].x, holePoints[0].y);
        for (var holeIndex = 1; holeIndex < holePoints.length; holeIndex++) {
          holePath.lineTo(holePoints[holeIndex].x, holePoints[holeIndex].y);
        }
        holePath.closePath();
        shape.holes.push(holePath);
      });
      shapes.push(shape);
      var area = getPolygonArea2D(points);
      if (area > primaryArea) {
        primaryArea = area;
        primaryPoints = points;
      }
    });
    return { shapes: shapes, primaryPoints: primaryPoints };
  }

  function toSunlightFootprint(points) {
    return (points || []).map(function (point) {
      return { x: point.x, z: -point.y };
    });
  }

  // 최소 면적 회전 외접 사각형의 장축을 사용해 주동 방향과 평행하게 세대 분할
  function computePolygonOrientedAxes(pts) {
    if (!pts || pts.length < 3) return { ux: 1, uy: 0, sMin: 0, sMax: 1, L: 1 };
    var n = pts.length;
    var bestAxis = null;

    for (var edgeIndex = 0; edgeIndex < n; edgeIndex++) {
      var edgeStart = pts[edgeIndex];
      var edgeEnd = pts[(edgeIndex + 1) % n];
      var edgeX = edgeEnd.x - edgeStart.x;
      var edgeY = edgeEnd.y - edgeStart.y;
      var edgeLength = Math.sqrt(edgeX * edgeX + edgeY * edgeY);
      if (edgeLength < 1e-4) continue;

      var axisX = edgeX / edgeLength;
      var axisY = edgeY / edgeLength;
      var perpendicularX = -axisY;
      var perpendicularY = axisX;
      var axisMin = Infinity, axisMax = -Infinity;
      var perpendicularMin = Infinity, perpendicularMax = -Infinity;

      for (var pointIndex = 0; pointIndex < n; pointIndex++) {
        var axisProjection = pts[pointIndex].x * axisX + pts[pointIndex].y * axisY;
        var perpendicularProjection = pts[pointIndex].x * perpendicularX + pts[pointIndex].y * perpendicularY;
        axisMin = Math.min(axisMin, axisProjection);
        axisMax = Math.max(axisMax, axisProjection);
        perpendicularMin = Math.min(perpendicularMin, perpendicularProjection);
        perpendicularMax = Math.max(perpendicularMax, perpendicularProjection);
      }

      var spanAlongEdge = axisMax - axisMin;
      var spanAcrossEdge = perpendicularMax - perpendicularMin;
      var rectangleArea = spanAlongEdge * spanAcrossEdge;
      if (!bestAxis || rectangleArea < bestAxis.area) {
        bestAxis = {
          x: spanAlongEdge >= spanAcrossEdge ? axisX : perpendicularX,
          y: spanAlongEdge >= spanAcrossEdge ? axisY : perpendicularY,
          area: rectangleArea
        };
      }
    }

    var ux = bestAxis ? bestAxis.x : -1;
    var uy = bestAxis ? bestAxis.y : 0;
    // 라인 번호 방향을 동쪽에서 서쪽으로 정렬해 단지 간 번호 방향을 일관되게 유지
    if (ux > 1e-4 || (Math.abs(ux) <= 1e-4 && uy > 0)) {
      ux = -ux;
      uy = -uy;
    }

    var sMin = Infinity, sMax = -Infinity;
    var vx = -uy, vy = ux;
    var tMin = Infinity, tMax = -Infinity;
    for (var i = 0; i < n; i++) {
      var s = pts[i].x * ux + pts[i].y * uy;
      var t = pts[i].x * vx + pts[i].y * vy;
      if (s < sMin) sMin = s;
      if (s > sMax) sMax = s;
      if (t < tMin) tMin = t;
      if (t > tMax) tMax = t;
    }
    var L = Math.max(1, sMax - sMin);
    return {
      ux: ux,
      uy: uy,
      sMin: sMin,
      sMax: sMax,
      L: L,
      tMin: tMin,
      tMax: tMax,
      T: Math.max(1, tMax - tMin)
    };
  }

  function getPolygonArea2D(pts) {
    if (!pts || pts.length < 3) return 0;
    var area = 0;
    for (var i = 0; i < pts.length; i++) {
      var next = pts[(i + 1) % pts.length];
      area += pts[i].x * next.y - next.x * pts[i].y;
    }
    return Math.abs(area) * 0.5;
  }

  function clipPolygonIntoLineCells(polygon, axes, lineWeights, rowCounts) {
    var totalWeight = lineWeights.reduce(function (sum, weight) { return sum + weight; }, 0);
    var sourceArea = getPolygonArea2D(polygon);
    var clippedArea = 0;
    var result = [];
    var lineIndex = 0;
    var tStart = axes.tMin;
    var perpendicularX = -axes.uy;
    var perpendicularY = axes.ux;

    function clipBounds(sMin, sMax, tMin, tMax) {
      var clipped = clipPolygonWithSlab(polygon, axes.ux, axes.uy, sMin, sMax);
      return clipPolygonWithSlab(clipped, perpendicularX, perpendicularY, tMin, tMax);
    }

    function findAreaBoundary(axis, min, max, targetArea, sMin, sMax, tMin, tMax) {
      var low = min;
      var high = max;
      for (var iteration = 0; iteration < 28; iteration++) {
        var middle = (low + high) / 2;
        var clipped = axis === 's'
          ? clipBounds(sMin, middle, tMin, tMax)
          : clipBounds(sMin, sMax, tMin, middle);
        if (getPolygonArea2D(clipped) < targetArea) low = middle;
        else high = middle;
      }
      return (low + high) / 2;
    }

    function hasSelfIntersection(points) {
      function orientation(a, b, c) {
        return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
      }

      for (var first = 0; first < points.length; first++) {
        var firstNext = (first + 1) % points.length;
        for (var second = first + 2; second < points.length; second++) {
          var secondNext = (second + 1) % points.length;
          if (first === 0 && secondNext === 0) continue;

          var firstSideA = orientation(points[first], points[firstNext], points[second]);
          var firstSideB = orientation(points[first], points[firstNext], points[secondNext]);
          var secondSideA = orientation(points[second], points[secondNext], points[first]);
          var secondSideB = orientation(points[second], points[secondNext], points[firstNext]);
          if (firstSideA * firstSideB < -1e-8 && secondSideA * secondSideB < -1e-8) return true;
        }
      }

      return false;
    }

    if (sourceArea <= 0 || totalWeight <= 0) return null;
    var cumulativeRowWeight = 0;
    for (var row = 0; row < rowCounts.length; row++) {
      var cellsInRow = rowCounts[row];
      var rowWeight = 0;
      for (var cell = 0; cell < cellsInRow; cell++) {
        rowWeight += lineWeights[lineIndex + cell];
      }

      cumulativeRowWeight += rowWeight;
      var tEnd = row === rowCounts.length - 1
        ? axes.tMax
        : findAreaBoundary('t', axes.tMin, axes.tMax, sourceArea * cumulativeRowWeight / totalWeight,
          axes.sMin, axes.sMax, axes.tMin, axes.tMax);
      var rowArea = getPolygonArea2D(clipBounds(axes.sMin, axes.sMax, tStart, tEnd));
      var sStart = axes.sMin;
      var cumulativeCellWeight = 0;

      for (var cell = 0; cell < cellsInRow; cell++) {
        var cellWeight = lineWeights[lineIndex];
        cumulativeCellWeight += cellWeight;
        var sEnd = cell === cellsInRow - 1
          ? axes.sMax
          : findAreaBoundary('s', sStart, axes.sMax, rowArea * cumulativeCellWeight / rowWeight,
            sStart, axes.sMax, tStart, tEnd);
        var clipped = clipBounds(sStart, sEnd, tStart, tEnd);
        var cellArea = getPolygonArea2D(clipped);
        var expectedArea = sourceArea * cellWeight / totalWeight;
        if (!clipped || clipped.length < 3 || hasSelfIntersection(clipped) || cellArea <= 0.01 || expectedArea <= 0) return null;
        if (Math.abs(cellArea - expectedArea) / expectedArea > 0.2) return null;

        clippedArea += cellArea;
        result.push(clipped);
        sStart = sEnd;
        lineIndex++;
      }
      tStart = tEnd;
    }

    if (result.length !== lineWeights.length || Math.abs(clippedArea - sourceArea) / sourceArea > 0.03) return null;
    return result;
  }

  // Sutherland-Hodgman 알고리즘 기반 2D 슬래브 클리핑 (주축 s방향 [sMin, sMax] 범위 내 폴리곤 슬라이스)
  function clipPolygonWithSlab(polygon, ux, uy, sMin, sMax) {
    function clipHalfPlane(pts, sign, boundary) {
      if (!pts || pts.length < 3) return [];
      var out = [];
      var len = pts.length;
      for (var i = 0; i < len; i++) {
        var p1 = pts[i];
        var p2 = pts[(i + 1) % len];
        var s1 = p1.x * ux + p1.y * uy;
        var s2 = p2.x * ux + p2.y * uy;
        var in1 = (sign * (s1 - boundary) >= -1e-5);
        var in2 = (sign * (s2 - boundary) >= -1e-5);
        if (in1 && in2) {
          out.push(p2);
        } else if (in1 && !in2) {
          var t = (boundary - s1) / (s2 - s1);
          out.push({
            x: p1.x + t * (p2.x - p1.x),
            y: p1.y + t * (p2.y - p1.y)
          });
        } else if (!in1 && in2) {
          var t = (boundary - s1) / (s2 - s1);
          out.push({
            x: p1.x + t * (p2.x - p1.x),
            y: p1.y + t * (p2.y - p1.y)
          });
          out.push(p2);
        }
      }
      return out;
    }

    var step1 = clipHalfPlane(polygon, 1, sMin);   // s >= sMin
    var step2 = clipHalfPlane(step1, -1, sMax);   // s <= sMax
    return step2;
  }

  // --- 6. 주변 건물 (Neighbor Buildings): 저채도·반투명 건축 매스 PBR 파사드 (선택 단지 부각) ---
  var initNeighborOpacity = getEffectiveNeighborOpacity(false);
  var neighborTopMat = new THREE.MeshStandardMaterial({
    color: 0xd4d6d9,
    map: rooftopPBR.map,
    bumpMap: rooftopPBR.bumpMap,
    bumpScale: 0.10,
    roughnessMap: rooftopPBR.roughnessMap,
    roughness: 0.92,
    metalness: 0.02,
    envMapIntensity: 0.20,
    transparent: initNeighborOpacity < 0.995,
    opacity: initNeighborOpacity
  });
  var neighborMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce0,
    map: neighborFacadePBR.map,
    bumpMap: neighborFacadePBR.bumpMap,
    bumpScale: 0.12,
    emissive: new THREE.Color(0xffd28a),
    emissiveMap: neighborFacadePBR.emissiveMap,
    emissiveIntensity: 0.0,
    roughness: 0.84,
    metalness: 0.03,
    envMapIntensity: 0.24,
    transparent: initNeighborOpacity < 0.995,
    opacity: initNeighborOpacity
  });
  var neighborMatPair = [neighborTopMat, neighborMat];

  // 비아파트 주변 건물(주택·빌라·상가) 전용 저채도 6종 옥상 머티리얼 공유 풀
  var NON_APT_ROOF_HEXES = [0x9e7362, 0x6f8c78, 0x738899, 0x9c8c7b, 0x6d7278, 0xb5aea3];
  var nonAptNeighborMatPairs = NON_APT_ROOF_HEXES.map(function (hex) {
    var topM = new THREE.MeshStandardMaterial({
      color: hex,
      map: rooftopPBR.map,
      bumpMap: rooftopPBR.bumpMap,
      bumpScale: 0.10,
      roughnessMap: rooftopPBR.roughnessMap,
      roughness: 0.90,
      metalness: 0.02,
      envMapIntensity: 0.18,
      transparent: initNeighborOpacity < 0.995,
      opacity: initNeighborOpacity
    });
    return [topM, neighborMat];
  });

  function setNeighborRoofPoolOpacity(isOpaque) {
    applyNeighborTransparency(isOpaque);
  }

  var neighborLineMat = new THREE.LineBasicMaterial({
    color: 0xb0b3b8,
    transparent: true,
    opacity: 0.28
  });

  // 주변 건물 전용 그룹 (기본값: 표시/ON - 사용자가 체크박스로 Off 가능)
  var neighborGroup = new THREE.Group();
  neighborGroup.name = "neighborBuildingsGroup";
  neighborGroup.visible = true;
  scene.add(neighborGroup);
  var directSunlightOccluderMeshes = null;

  var neighborObjectKeys = Object.create(null);
  var genericNeighborSignatures = Object.create(null);
  var apartmentNeighborLabels = Object.create(null);
  function getNeighborFootprintSignature(ring) {
    var points = [];
    (ring || []).forEach(function (coordinate) {
      if (!coordinate || coordinate.length < 2) return;
      var point = toLocalXY(Number(coordinate[0]), Number(coordinate[1]));
      if (isFinite(point.x) && isFinite(point.y)) {
        points.push([Math.round(point.x * 10) / 10, Math.round(point.y * 10) / 10]);
      }
    });
    if (points.length > 1 && points[0][0] === points[points.length - 1][0] && points[0][1] === points[points.length - 1][1]) {
      points.pop();
    }
    points.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    return points.length >= 3 ? JSON.stringify(points) : '';
  }

  function removeNeighborBuilding(objectKey) {
    var entry = neighborObjectKeys[objectKey];
    if (!entry || entry.isApartmentNeighbor) return;
    neighborGroup.remove(entry.mesh);
    neighborGroup.remove(entry.line);
    entry.mesh.geometry.dispose();
    entry.line.geometry.dispose();
    delete neighborObjectKeys[objectKey];
    directSunlightOccluderMeshes = null;
  }

  function getNeighborBuildingHeight(building) {
    var height = Number(building.heightM);
    if (isFinite(height) && height > 0) return height;
    var floors = Number(building.floors);
    return isFinite(floors) && floors > 0 ? floors * 2.8 : 15;
  }

  function addNeighborBuilding(n, apartmentCode) {
    if (!n.rings || !n.rings[0]) return;
    var objectKey = String(apartmentCode || '') + ':' + String(n.id || n.dong || neighborGroup.children.length);
    if (neighborObjectKeys[objectKey]) return neighborObjectKeys[objectKey].mesh;
    var footprintSignature = getNeighborFootprintSignature(n.rings[0]);
    if (apartmentCode && footprintSignature) {
      (genericNeighborSignatures[footprintSignature] || []).forEach(removeNeighborBuilding);
    }
    var shape = createShapeFromRing(n.rings[0]);
    if (!shape) return;
    if (shape.transformedPts && shape.transformedPts.length >= 3) {
      var nMinX = Infinity, nMaxX = -Infinity, nMinY = Infinity, nMaxY = -Infinity;
      var nSumX = 0, nSumY = 0;
      for (var ni = 0; ni < shape.transformedPts.length; ni++) {
        var np = shape.transformedPts[ni];
        nSumX += np.x;
        nSumY += np.y;
        if (np.x < nMinX) nMinX = np.x;
        if (np.x > nMaxX) nMaxX = np.x;
        if (np.y < nMinY) nMinY = np.y;
        if (np.y > nMaxY) nMaxY = np.y;
      }
      var nCx = nSumX / shape.transformedPts.length;
      var nCy = nSumY / shape.transformedPts.length;
      if (overlapsPrimaryComplexBuilding(shape.transformedPts, nMinX, nMaxX, nMinY, nMaxY, nCx, nCy)) {
        return;
      }
    }

    var height = getNeighborBuildingHeight(n);
    var neighborSkirt = 10.0; // 경사지에서도 주변 건물 하단이 공중에 뜨지 않도록 지하 기단부 10m 연장
    var geom = new THREE.ExtrudeGeometry(shape, { depth: height + neighborSkirt, bevelEnabled: false });
    geom.rotateX(-Math.PI / 2);
    geom.translate(0, -neighborSkirt, 0);
    normalizeExtrudeSideUVs(geom);
    geom.computeBoundingBox();

    var nLabel = String(n.name || n.dong || '');
    var looksLikeApt = !!apartmentCode || /(아파트|맨션|타운|푸르지오|래미안|자이|힐스테이트|아이파크|더샵|롯데캐슬|편한세상|호반|중흥|우미린|포레나|위브|스위첸|센트레빌|홈타운|주공|^\d+동$)/i.test(nLabel);
    var isNonAptLowRise = !looksLikeApt && height <= 36.0;
    var assignedMatPair = neighborMatPair;
    if (isNonAptLowRise && nonAptNeighborMatPairs.length) {
      var bbC = geom.boundingBox;
      var hSeed = bbC ? Math.abs(Math.floor((bbC.min.x + bbC.max.x) * 6.8 + (bbC.min.z + bbC.max.z) * 14.3)) : 0;
      assignedMatPair = nonAptNeighborMatPairs[hSeed % nonAptNeighborMatPairs.length];
    }

    var mesh = new THREE.Mesh(geom, assignedMatPair);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    directSunlightOccluderMeshes = null;
    mesh.userData = {
      isNeighbor: true,
      isApartmentNeighbor: !!apartmentCode,
      complexCode: apartmentCode || '',
      name: n.name || n.dong || '',
      localPts: shape.transformedPts || null,
      defaultMatPair: assignedMatPair
    };
    neighborGroup.add(mesh);

    // 미세한 원경 펜선
    var edges = new THREE.EdgesGeometry(geom, 35);
    var line = new THREE.LineSegments(edges, neighborLineMat);
    line.position.copy(mesh.position);
    neighborGroup.add(line);
    neighborObjectKeys[objectKey] = {
      mesh: mesh,
      line: line,
      isApartmentNeighbor: !!apartmentCode
    };
    if (!apartmentCode && footprintSignature) {
      if (!genericNeighborSignatures[footprintSignature]) genericNeighborSignatures[footprintSignature] = [];
      genericNeighborSignatures[footprintSignature].push(objectKey);
    }
    return mesh;
  }

  (data3d.neighbors || []).forEach(function (neighbor) {
    addNeighborBuilding(neighbor, '');
  });

  // --- 7. 대상 단지 아파트 (Target Complex): 극장판 애니메이션 셀 작화풍 ---
  var constantScreenBillboards = [];
  var interactiveFloors = [];
  var auxBuildingMeshes = [];
  var rooftopDetailMeshes = [];
  var foundationSkirtMeshes = [];
  var foundationSkirtMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.90,
    metalness: 0.04,
    envMapIntensity: 0.24
  });
  var dongLabelSprites = [];
  var dongLabelsUserVisible = true;
  var auxBuildingMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: stoneBasePBR.mapDay,
    bumpMap: stoneBasePBR.bumpMap,
    bumpScale: 0.14,
    roughnessMap: stoneBasePBR.roughnessMap,
    roughness: 0.88,
    metalness: 0.06,
    envMapIntensity: 0.85
  });
  var dongMeshes = {};
  var dongCenters = {};
  var dongBBoxes = {};
  var dongTotalFloors = {};

  // =========================================================================
  // ★ [1) 커스텀 색상 설정 변수] 아파트 층별(저층, 중층, 고층) 외벽 색상 변수 ★
  // 사용자가 원하는 색상 코드(HEX: '#475569' 등)로 쉽게 변경 가능합니다.
  // =========================================================================
  var APT_COLOR_LOW  = '#edf1f6'; // 저층 (1~5층) — 하이엔드 건축 화이트 톤
  var APT_COLOR_MID  = '#f4f7fa'; // 중층 (6~10층)
  var APT_COLOR_HIGH = '#ffffff'; // 고층 (11층+)

  // 외부 전역(window.APT_FLOOR_COLORS) 설정이 사전에 정의되어 있는 경우 우선 적용
  if (typeof window !== 'undefined' && window.APT_FLOOR_COLORS) {
    if (window.APT_FLOOR_COLORS.low)  APT_COLOR_LOW  = window.APT_FLOOR_COLORS.low;
    if (window.APT_FLOOR_COLORS.mid)  APT_COLOR_MID  = window.APT_FLOOR_COLORS.mid;
    if (window.APT_FLOOR_COLORS.high) APT_COLOR_HIGH = window.APT_FLOOR_COLORS.high;
  }

  // 아파트 저층/중층/고층 3단 그레이스케일 컬러 맵
  var bandColors = {
    low: new THREE.Color(APT_COLOR_LOW),   // 1~5층 저층
    mid: new THREE.Color(APT_COLOR_MID),   // 6~10층 중층
    high: new THREE.Color(APT_COLOR_HIGH)  // 11층+ 고층
  };

  // 층간 화이트 몰딩 슬래브 색상
  var slabColor = new THREE.Color(0xf8fafc);

  // 셀 작화(Cel Outline) 펜선 공유 머티리얼 (은은한 건축 음영선으로 PBR 파사드 강조)
  var celLineMat = new THREE.LineBasicMaterial({
    color: currentWireframeHex,
    transparent: true,
    opacity: 0.18
  });
  var celLineFocusMat = new THREE.LineBasicMaterial({
    color: currentWireframeHex,
    transparent: true,
    opacity: 0.28
  });
  var celLineDimMat = new THREE.LineBasicMaterial({
    color: currentWireframeHex,
    transparent: true,
    opacity: 0.06
  });

  // =========================================================================
  // ★ 공유 PBR 아파트 머티리얼 풀 (대단지에서도 머티리얼 수천 개 복제 제거) ★
  // =========================================================================
  var aptTopRoofMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    map: rooftopPBR.map,
    bumpMap: rooftopPBR.bumpMap,
    bumpScale: 0.12,
    roughnessMap: rooftopPBR.roughnessMap,
    roughness: 0.92,
    metalness: 0.04,
    envMapIntensity: 0.70
  });
  var aptTopSlabMat = new THREE.MeshStandardMaterial({
    color: 0xdce2ea,
    roughness: 0.82,
    metalness: 0.04,
    envMapIntensity: 0.55
  });

  // =========================================================================
  // ★ 포토리얼 건축 파사드 셰이더 (인테리어 패럴랙스 + 유리 프레넬 반사 + 태양광 글린트 + 슬래브 Micro-AO) ★
  // =========================================================================
  var photorealShaderUniforms = {
    uSunDir: { value: new THREE.Vector3(0.35, 0.80, 0.48) },
    uSkyHorizonColor: { value: new THREE.Color(0x93c5fd) },
    uSkyZenithColor: { value: new THREE.Color(0x2563eb) },
    uTimePhase: { value: 0.0 } // 0: day, 1: sunset, 2: night
  };

  function applyPhotorealFacadeShader(mat) {
    if (!mat) return mat;
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uSunDir = photorealShaderUniforms.uSunDir;
      shader.uniforms.uSkyHorizonColor = photorealShaderUniforms.uSkyHorizonColor;
      shader.uniforms.uSkyZenithColor = photorealShaderUniforms.uSkyZenithColor;
      shader.uniforms.uTimePhase = photorealShaderUniforms.uTimePhase;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vPhotoWorldPos;\nvarying vec3 vPhotoWorldNormal;'
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvec4 _photoWp = modelMatrix * vec4(transformed, 1.0);\nvPhotoWorldPos = _photoWp.xyz;\nvPhotoWorldNormal = normalize(mat3(modelMatrix) * objectNormal);'
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          [
            '#include <common>',
            'uniform vec3 uSunDir;',
            'uniform vec3 uSkyHorizonColor;',
            'uniform vec3 uSkyZenithColor;',
            'uniform float uTimePhase;',
            'varying vec3 vPhotoWorldPos;',
            'varying vec3 vPhotoWorldNormal;',
            'float _photoHash21(vec2 p) {',
            '  p = fract(p * vec2(123.34, 456.21));',
            '  p += dot(p, p + 45.32);',
            '  return fract(p.x * p.y);',
            '}'
          ].join('\n')
        )
        .replace(
          '#include <dithering_fragment>',
          [
            'vec3 _pN = normalize(vPhotoWorldNormal);',
            'vec3 _pV = normalize(cameraPosition - vPhotoWorldPos);',
            'float _ndotv = max(dot(_pN, _pV), 0.001);',
            // roughnessMap에서 유리창(0.07~0.16)과 콘크리트 외벽(0.75~0.92)을 자동 분리
            'float _glassMask = smoothstep(0.38, 0.16, roughnessFactor);',
            'if (_glassMask > 0.01) {',
            '  vec3 _pT = normalize(cross(vec3(0.0, 1.0, 0.0), _pN) + vec3(0.0001, 0.0, 0.0001));',
            '  float _uCoord = dot(vPhotoWorldPos, _pT) / 3.4;',
            '  float _vCoord = vPhotoWorldPos.y / 2.85;',
            '  vec2 _roomCell = floor(vec2(_uCoord, _vCoord));',
            '  vec2 _roomUv = fract(vec2(_uCoord, _vCoord));',
            '  float _vx = dot(_pV, _pT);',
            '  float _vy = _pV.y;',
            // 시선 각도에 따라 창 안쪽 1.5m 깊이의 실내 천장·벽·커튼이 이동하는 인테리어 패럴랙스
            '  vec2 _parUv = _roomUv - vec2(_vx, _vy) * (0.30 / max(_ndotv, 0.28));',
            '  float _roomRnd = _photoHash21(_roomCell);',
            '  float _curtain = smoothstep(0.14, 0.04, abs(_parUv.x - 0.08)) + smoothstep(0.14, 0.04, abs(_parUv.x - 0.92));',
            '  float _depthShade = mix(0.45, 0.95, clamp(_parUv.y, 0.0, 1.0));',
            '  vec3 _dayInterior = mix(vec3(0.10, 0.14, 0.20), vec3(0.24, 0.26, 0.30), _depthShade * (0.65 + 0.35 * _roomRnd));',
            '  _dayInterior = mix(_dayInterior, vec3(0.55, 0.56, 0.58), clamp(_curtain * 0.45, 0.0, 0.45));',
            // 물리 프레넬(Schlick) 하늘 반사 + 태양광 유리 글린트
            '  float _fresnel = pow(1.0 - _ndotv, 3.2);',
            '  vec3 _pR = reflect(-_pV, _pN);',
            '  vec3 _skyRefl = mix(uSkyHorizonColor, uSkyZenithColor, clamp(_pR.y * 0.85 + 0.25, 0.0, 1.0));',
            '  float _sunGlint = pow(max(dot(_pR, normalize(uSunDir)), 0.0), 42.0) * (1.0 - smoothstep(1.2, 1.9, uTimePhase));',
            '  vec3 _glintCol = mix(vec3(1.0, 0.96, 0.88), vec3(1.0, 0.65, 0.32), clamp(uTimePhase, 0.0, 1.0));',
            '  float _dayFactor = 1.0 - smoothstep(1.1, 1.9, uTimePhase);',
            '  vec3 _glassCol = mix(gl_FragColor.rgb, _dayInterior, 0.42 * _dayFactor);',
            '  _glassCol = mix(_glassCol, _skyRefl, clamp(0.14 + _fresnel * 0.56, 0.0, 0.72) * (0.35 + 0.65 * _dayFactor));',
            '  _glassCol += _glintCol * _sunGlint * 0.68;',
            '  gl_FragColor.rgb = mix(gl_FragColor.rgb, _glassCol, _glassMask);',
            '}',
            // 콘크리트 외벽: 층간 슬래브 하단 미세 음영(Micro-AO)으로 입체감 강화
            'float _wallMask = 1.0 - _glassMask;',
            'if (_wallMask > 0.01) {',
            '  float _floorFrac = fract(vPhotoWorldPos.y / 2.85);',
            '  float _slabAO = mix(0.89, 1.0, smoothstep(0.0, 0.20, 1.0 - _floorFrac));',
            '  gl_FragColor.rgb *= mix(1.0, _slabAO, _wallMask);',
            '}',
            '#include <dithering_fragment>'
          ].join('\n')
        );
    };
    mat.customProgramCacheKey = function () { return 'photoreal_apt_facade_v1'; };
    return mat;
  }

  function makeAptSidePBRMat(tintColor, styleIdx, variantIdx) {
    var pbr = aptFacadePBRStyles[styleIdx % aptFacadePBRStyles.length];
    var vi = variantIdx || 0;
    return applyPhotorealFacadeShader(new THREE.MeshStandardMaterial({
      color: tintColor.clone(),
      map: pbr.mapDay,
      bumpMap: pbr.bumpMap,
      bumpScale: 0.16,
      roughnessMap: pbr.roughnessMap,
      roughness: 1.0,
      metalness: 0.14,
      envMapIntensity: 1.15,
      emissive: new THREE.Color(0xffd699),
      emissiveMap: pbr.emissiveVariants[vi],
      emissiveIntensity: 0.0
    }));
  }

  var aptSideBaseMat = applyPhotorealFacadeShader(new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    map: stoneBasePBR.mapDay,
    bumpMap: stoneBasePBR.bumpMap,
    bumpScale: 0.20,
    roughnessMap: stoneBasePBR.roughnessMap,
    roughness: 1.0,
    metalness: 0.10,
    envMapIntensity: 0.95,
    emissive: new THREE.Color(0xffd596),
    emissiveMap: stoneBasePBR.emissiveMapNight,
    emissiveIntensity: 0.0
  }));
  // 5가지 입면 스타일 × (low/mid/high) × 2가지 야간 오프셋 공유 풀
  var aptSideStyleMats = [0, 1, 2, 3, 4].map(function (si) {
    return {
      low: [0, 1].map(function (vi) { return makeAptSidePBRMat(bandColors.low, si, vi); }),
      mid: [0, 1].map(function (vi) { return makeAptSidePBRMat(bandColors.mid, si, vi); }),
      high: [0, 1].map(function (vi) { return makeAptSidePBRMat(bandColors.high, si, vi); })
    };
  });
  var aptSideBandMats = aptSideStyleMats[0];
  var aptDimMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.80,
    metalness: 0.02,
    transparent: true,
    opacity: 0.22
  });
  var aptHoverMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    map: aptFacadePBR.mapDay,
    roughness: 0.45,
    metalness: 0.08,
    emissive: new THREE.Color(0xca8a04),
    emissiveIntensity: 0.35
  });
  var aptActivePOVMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    map: aptFacadePBR.mapDay,
    roughness: 0.42,
    metalness: 0.10,
    emissive: new THREE.Color(0xd97706),
    emissiveIntensity: 0.52
  });
  var rooftopParapetMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.72,
    metalness: 0.06,
    envMapIntensity: 0.80
  });
  var rooftopCoreMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee7,
    bumpMap: rooftopPBR.bumpMap,
    bumpScale: 0.10,
    roughness: 0.78,
    metalness: 0.06,
    envMapIntensity: 0.80
  });
  var rooftopCapMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.48,
    metalness: 0.22,
    envMapIntensity: 1.05
  });

  function restoreUnitVisualState(mesh) {
    if (!mesh || !mesh.userData) return;
    if (mesh === activePOVFloor) {
      mesh.material = [aptActivePOVMat, aptActivePOVMat];
      return;
    }
    if (activeFocusedDong && activeFocusedDong !== 'all' && mesh.userData.dong !== activeFocusedDong) {
      mesh.material = [aptDimMat, aptDimMat];
      if (mesh.userData.edgeLine) mesh.userData.edgeLine.material = celLineDimMat;
    } else {
      mesh.material = mesh.userData.defaultMaterial;
      if (mesh.userData.edgeLine) {
        mesh.userData.edgeLine.material = (activeFocusedDong && activeFocusedDong !== 'all') ? celLineFocusMat : celLineMat;
      }
    }
  }

  function syncArchitecturalTimeTextures(alt, isNight) {
    if (!aptSideBandMats || !aptSideBaseMat || !auxBuildingMat || !aptTopRoofMat) return;
    var phase = isNight ? 'night' : (alt < 0.22 ? 'sunset' : 'day');
    var twilightT = (!isNight && alt < 0.22) ? Math.max(0, Math.min(1, 1 - alt / 0.22)) : 0;

    if (archEnvMaps && currentArchTimePhase !== phase) {
      if (phase === 'night' && archEnvMaps.night) scene.environment = archEnvMaps.night.texture;
      else if (phase === 'sunset' && archEnvMaps.sunset) scene.environment = archEnvMaps.sunset.texture;
      else if (archEnvMaps.day) scene.environment = archEnvMaps.day.texture;
    }

    var targetBaseMap = phase === 'night' ? stoneBasePBR.mapNight : (phase === 'sunset' ? stoneBasePBR.mapSunset : stoneBasePBR.mapDay);
    var aptEmissiveInt = phase === 'night' ? 1.35 : (phase === 'sunset' ? (0.14 + twilightT * 0.52) : 0.0);
    var baseEmissiveInt = phase === 'night' ? 1.15 : (phase === 'sunset' ? (0.18 + twilightT * 0.55) : 0.0);
    var aptEnvInt = phase === 'night' ? 0.65 : (phase === 'sunset' ? 1.15 : 0.78);

    for (var si = 0; si < aptSideStyleMats.length; si++) {
      var styleGroup = aptSideStyleMats[si];
      var stylePbr = aptFacadePBRStyles[si];
      ['low', 'mid', 'high'].forEach(function (k) {
        var list = styleGroup[k];
        if (!Array.isArray(list)) return;
        for (var vi = 0; vi < list.length; vi++) {
          var m = list[vi];
          if (!m) continue;
          var vMap = phase === 'night' ? stylePbr.mapNightVariants[vi] : (phase === 'sunset' ? stylePbr.mapSunset : stylePbr.mapDay);
          if (m.map !== vMap) {
            m.map = vMap;
            m.needsUpdate = true;
          }
          m.emissiveIntensity = aptEmissiveInt;
          m.envMapIntensity = aptEnvInt;
        }
      });
    }

    if (aptSideBaseMat.map !== targetBaseMap) {
      aptSideBaseMat.map = targetBaseMap;
      aptSideBaseMat.needsUpdate = true;
    }
    aptSideBaseMat.emissiveIntensity = baseEmissiveInt;
    aptSideBaseMat.envMapIntensity = phase === 'night' ? 0.55 : (phase === 'sunset' ? 1.00 : 0.68);

    if (auxBuildingMat.map !== targetBaseMap) {
      auxBuildingMat.map = targetBaseMap;
      auxBuildingMat.needsUpdate = true;
    }

    if (neighborMat) {
      neighborMat.emissiveIntensity = phase === 'night' ? 0.42 : (phase === 'sunset' ? twilightT * 0.22 : 0.0);
      neighborMat.envMapIntensity = phase === 'night' ? 0.35 : (phase === 'sunset' ? 0.52 : 0.28);
    }
    if (contextBuildingsMat) {
      contextBuildingsMat.emissiveIntensity = phase === 'night' ? 0.38 : (phase === 'sunset' ? twilightT * 0.20 : 0.0);
      contextBuildingsMat.envMapIntensity = phase === 'night' ? 0.35 : (phase === 'sunset' ? 0.48 : 0.28);
    }
    if (neighborHighlightMats) {
      Object.keys(neighborHighlightMats).forEach(function (hk) {
        var pair = neighborHighlightMats[hk];
        if (Array.isArray(pair) && pair[1]) {
          pair[1].emissiveIntensity = phase === 'night' ? 0.36 : (phase === 'sunset' ? twilightT * 0.18 : 0.0);
        }
      });
    }
    if (groundMat) {
      if (phase === 'night') {
        groundMat.color.setHex(0x8896b0);
        groundMat.envMapIntensity = 0.25;
      } else if (phase === 'sunset') {
        groundMat.color.setHex(0xf4dcc8);
        groundMat.envMapIntensity = 0.24;
      } else {
        groundMat.color.setHex(0xf5f7fa);
        groundMat.envMapIntensity = 0.16;
      }
    }

    if (phase === 'night') {
      aptTopRoofMat.color.setHex(0x283447);
      rooftopParapetMat.color.setHex(0x7c8aa3);
      rooftopCoreMat.color.setHex(0x52627a);
      rooftopCapMat.color.setHex(0x1e293b);
    } else if (phase === 'sunset') {
      aptTopRoofMat.color.setHex(0x5a5256);
      rooftopParapetMat.color.setHex(0xf3e6d8);
      rooftopCoreMat.color.setHex(0xdcc9b8);
      rooftopCapMat.color.setHex(0x574c4f);
    } else {
      aptTopRoofMat.color.setHex(0x4a5568);
      rooftopParapetMat.color.setHex(0xf8fafc);
      rooftopCoreMat.color.setHex(0xd8dee7);
      rooftopCapMat.color.setHex(0x334155);
    }

    currentArchTimePhase = phase;
  }
  var initArchSolar = getSunDirectionForTime(currentHour, currentSeason);
  syncArchitecturalTimeTextures(initArchSolar.altitude, initArchSolar.altitude <= 0.0);

  var buildings = data3d.buildings || [];
  var complexMinX = 999999, complexMaxX = -999999, complexMinZ = 999999, complexMaxZ = -999999;
  var complexMaxHeight = 30;

  buildings.forEach(function (b, bIdx) {
    if (!b.rings || !b.rings[0]) return;
    var baseShape = createShapeFromRing(b.rings[0]);
    if (!baseShape) return;

    var totalFloors = b.floors || 15;
    var floorHeight = 2.85;
    var dongKey = b.dong || b.name || "건물";
    var dongList = [];

    var bldgHeight = totalFloors * floorHeight;
    if (bldgHeight > complexMaxHeight) complexMaxHeight = bldgHeight;

    // ★ 건물의 실제 3D 지오메트리 footprint 기반 정밀 중심 좌표 및 단지 바운딩박스 계산 ★
    // 기존 -p.y 부호 반전으로 인한 Z좌표 불일치를 완벽히 수정: 실제 3D 버텍스 좌표계와 100% 동기화
    var sampleGeom = new THREE.ExtrudeGeometry(baseShape, { depth: 0.1, bevelEnabled: false });
    sampleGeom.rotateX(-Math.PI / 2);
    sampleGeom.computeBoundingBox();
    var bBox = sampleGeom.boundingBox;
    var center3DX = (bBox.min.x + bBox.max.x) / 2;
    var center3DZ = (bBox.min.z + bBox.max.z) / 2;

    var spanX = bBox.max.x - bBox.min.x;
    var spanZ = bBox.max.z - bBox.min.z;
    var minSpan = Math.min(spanX, spanZ);
    var approxFootprintArea = spanX * spanZ;

    // ★ [방안 A] 초소형 노이즈/환기탑/경비초소/GIS 기호 등 바닥면적 25㎡ 미만 또는 가로·세로 최소 폭 3.0m 미만 구조물 완전 제거 ★
    // 주거동이나 상가로서의 기능이 없는 초소형 파편 및 바늘탑 원인 구조물을 3D 씬에서 원천 배제합니다.
    if (approxFootprintArea < 25.0 || minSpan < 3.0) {
      sampleGeom.dispose();

    // 경사지 건물 들뜸 방지용 기단부 석재 옹벽 스커트 (지형 고저차 ON 시 바닥 꼭짓점 최저 고도까지 자동 연장)
    var skirtGeom = new THREE.ExtrudeGeometry(baseShape, { depth: 1.0, bevelEnabled: false });
    skirtGeom.rotateX(-Math.PI / 2);
    skirtGeom.translate(0, -1.0, 0);
    var skirtMesh = new THREE.Mesh(skirtGeom, foundationSkirtMat);
    skirtMesh.receiveShadow = true;
    skirtMesh.visible = false;
    skirtMesh.userData = {
      dong: dongKey,
      isFoundationSkirt: true,
      footprintPts: (baseShape.transformedPts || []).map(function (pt) { return { x: pt.x, z: -pt.y }; })
    };
    scene.add(skirtMesh);
    foundationSkirtMeshes.push(skirtMesh);
      return;
    }

    // ★ [데이터 무결성 방어] 25㎡ 이상 ~ 65㎡ 미만 소형 부속 구조물(경비실, 관리동 등) 바늘탑 방지 보정 ★
    // 정상 주거용 아파트 동은 가로/세로 최소 폭이 6.5m 이상이고 바닥 면적이 65㎡ 이상이어야 합니다.
    // 65㎡ 미만인 소형 구조물에 대장 매칭 오류로 고층이 지정된 경우,
    // 최대 2층으로 강제 보정하고 다중 라인 분할을 해제하여 현실적인 단지 시설물 형태로 렌더링합니다.
    var isAuxiliaryStructure = (approxFootprintArea < 65 || minSpan < 6.5);
    if (isAuxiliaryStructure && totalFloors > 2) {
      totalFloors = Math.min(totalFloors, 2);
      b.lines = [];
      b.residential = false;
      b.selectable = false;
    }

    bldgHeight = totalFloors * floorHeight;
    if (bldgHeight > complexMaxHeight) complexMaxHeight = bldgHeight;

    dongCenters[dongKey] = new THREE.Vector3(center3DX, bldgHeight / 2, center3DZ);
    dongBBoxes[dongKey] = {
      minX: bBox.min.x, maxX: bBox.max.x,
      minZ: bBox.min.z, maxZ: bBox.max.z,
      spanX: spanX,
      spanZ: spanZ
    };

    if (bBox.min.x < complexMinX) complexMinX = bBox.min.x;
    if (bBox.max.x > complexMaxX) complexMaxX = bBox.max.x;
    if (bBox.min.z < complexMinZ) complexMinZ = bBox.min.z;
    if (bBox.max.z > complexMaxZ) complexMaxZ = bBox.max.z;

    sampleGeom.dispose();

    // 경사지 건물 들뜸 방지용 기단부 석재 옹벽 스커트 (지형 고저차 ON 시 바닥 꼭짓점 최저 고도까지 자동 연장)
    var skirtGeom = new THREE.ExtrudeGeometry(baseShape, { depth: 1.0, bevelEnabled: false });
    skirtGeom.rotateX(-Math.PI / 2);
    skirtGeom.translate(0, -1.0, 0);
    var skirtMesh = new THREE.Mesh(skirtGeom, foundationSkirtMat);
    skirtMesh.receiveShadow = true;
    skirtMesh.visible = false;
    skirtMesh.userData = {
      dong: dongKey,
      isFoundationSkirt: true,
      footprintPts: (baseShape.transformedPts || []).map(function (pt) { return { x: pt.x, z: -pt.y }; })
    };
    scene.add(skirtMesh);
    foundationSkirtMeshes.push(skirtMesh);

    // 비주거 부대시설(관리소, 노인정, 경비실, 상가 등)은 층/라인 분할 및 베벨 없이 단일 매스로 압출해 폴리곤 절감
    var auxNameRe = /(경비|관리|노인|경로당|주차|상가|유치원|어린이집|근린|펌프|전기|변전|발전|기계|보일러|창고|쓰레기|분리|화장실|주민|커뮤니티|복지|문고|독서|헬스|테니스|정자|공공|문주|스포츠|체육)/;
    var isNonResidentialAux = (b.residential === false) || isAuxiliaryStructure ||
      (auxNameRe.test(dongKey) && (!b.households || b.households <= 0) && totalFloors <= 4);
    if (isNonResidentialAux) {
      dongTotalFloors[dongKey] = totalFloors;
      var auxGeom = new THREE.ExtrudeGeometry(baseShape, { depth: Math.max(2.5, bldgHeight), bevelEnabled: false });
      auxGeom.rotateX(-Math.PI / 2);
      normalizeExtrudeSideUVs(auxGeom);
      var auxMesh = new THREE.Mesh(auxGeom, [aptTopRoofMat, auxBuildingMat]);
      auxMesh.castShadow = true;
      auxMesh.receiveShadow = true;
      auxMesh.userData = {
        dong: dongKey,
        dongName: b.name || dongKey,
        isAuxiliary: true,
        isFloor: false
      };
      scene.add(auxMesh);
      auxBuildingMeshes.push(auxMesh);
      dongList.push(auxMesh);

      var auxEdges = new THREE.EdgesGeometry(auxGeom, 35);
      var auxLine = new THREE.LineSegments(auxEdges, celLineMat);
      scene.add(auxLine);
      auxMesh.userData.edgeLine = auxLine;
      dongMeshes[dongKey] = dongList;
      return;
    }

    // ★ [핵심 혁신] 라인별 층수 단차 및 호수별(Unit) 3D 분할 압출 시스템 ★
    var lines = Array.isArray(b.lines) ? b.lines.filter(function (l) { return l && l.line; }) : [];
    var buildingAxes = null;
    var basePts = baseShape.transformedPts || [];

    if (lines.length > 0) {
      var fMax = -1;
      lines.forEach(function (l) {
        var lf = l.floorMax || totalFloors;
        if (lf > fMax) fMax = lf;
      });
      if (fMax > 0) {
        totalFloors = Math.max(totalFloors, fMax);
      }
      bldgHeight = totalFloors * floorHeight;
      if (bldgHeight > complexMaxHeight) complexMaxHeight = bldgHeight;

      // 라인별 면적 가중치 계산 (supply > exclusive > 1.0)
      var lineWeights = [];
      lines.forEach(function (l) {
        var weight = Number(l.supply || l.exclusive || 1.0);
        lineWeights.push(isFinite(weight) && weight > 0 ? weight : 1.0);
      });
      buildingAxes = computePolygonOrientedAxes(basePts);
    }

    dongTotalFloors[dongKey] = totalFloors;

    // 각 라인별 2D 슬라이스 형상 및 ExtrudeGeometry 사전 생성 (동일 라인은 층간 지오메트리 공유로 극강의 렌더링 성능 확보)
    var sliceHeight = floorHeight - 0.22;
    var lineGeomCache = [];
    var lineEdgesCache = [];
    var linePolygonCache = null;
    var lineShapesCache = null;
    var hasValidUnitSlices = false;
    var sunlightBuildingFootprint = toSunlightFootprint(basePts);

    if (lines.length > 1 && basePts.length >= 3 && buildingAxes) {
      var baseCenterY = basePts.reduce(function (sum, point) { return sum + point.y; }, 0) / basePts.length;
      var normLineKey = function (val) {
        var s = String(val == null ? '' : val).trim();
        return s.replace(/^0+(?=\d)/, '');
      };
      var requiresManualUnitSliceReview = b.unitSliceStatus === 'needs-review' || b.unitSliceStatus === 'validation-failed';
      var savedUnitSlices = !requiresManualUnitSliceReview && Array.isArray(b.unitSlices) ? b.unitSlices : null;
      var matchedOrderedSlices = null;
      if (savedUnitSlices && savedUnitSlices.length === lines.length) {
        var sliceByKey = {};
        savedUnitSlices.forEach(function (sl) {
          if (sl && sl.line != null) sliceByKey[normLineKey(sl.line)] = sl;
        });
        var tempOrdered = lines.map(function (ln) {
          return sliceByKey[normLineKey(ln.line)] || null;
        });
        if (tempOrdered.every(function (sl) { return !!sl; })) {
          matchedOrderedSlices = tempOrdered;
        }
      }

      if (matchedOrderedSlices) {
        linePolygonCache = [];
        lineShapesCache = [];
        matchedOrderedSlices.forEach(function (slice) {
          if (!linePolygonCache || !lineShapesCache) return;
          var converted = createShapesFromUnitSlice(slice, baseCenterY);
          if (!converted.shapes.length || !converted.primaryPoints) {
            linePolygonCache = null;
            lineShapesCache = null;
            return;
          }
          linePolygonCache.push(converted.primaryPoints);
          lineShapesCache.push(converted.shapes);
        });
        if (!linePolygonCache || linePolygonCache.length !== lines.length) {
          linePolygonCache = null;
          lineShapesCache = null;
        }
      }

      if (!linePolygonCache && !requiresManualUnitSliceReview) {
        linePolygonCache = clipPolygonIntoLineCells(basePts, buildingAxes, lineWeights, [lines.length]);
        if (linePolygonCache) {
          lineShapesCache = linePolygonCache.map(function (points) { return [createShapeFromPts(points)]; });
        }
      }

      if (linePolygonCache && lineShapesCache) {
        hasValidUnitSlices = true;
        for (var li = 0; li < lineShapesCache.length; li++) {
          var sGeom = new THREE.ExtrudeGeometry(lineShapesCache[li], {
            depth: sliceHeight,
            bevelEnabled: true,
            bevelSegments: 1,
            steps: 1,
            bevelSize: 0.08,
            bevelThickness: 0.08
          });
          sGeom.rotateX(-Math.PI / 2);
          normalizeExtrudeSideUVs(sGeom);
          lineGeomCache.push(sGeom);
          lineEdgesCache.push(new THREE.EdgesGeometry(sGeom, 26));
        }
      } else {
        var unslicedGeom = new THREE.ExtrudeGeometry(baseShape, {
          depth: sliceHeight,
          bevelEnabled: true,
          bevelSegments: 1,
          steps: 1,
          bevelSize: 0.08,
          bevelThickness: 0.08
        });
        unslicedGeom.rotateX(-Math.PI / 2);
        normalizeExtrudeSideUVs(unslicedGeom);
        lineGeomCache.push(unslicedGeom);
        lineEdgesCache.push(new THREE.EdgesGeometry(unslicedGeom, 26));
      }
    } else {
      var singleGeom = new THREE.ExtrudeGeometry(baseShape, {
        depth: sliceHeight,
        bevelEnabled: true,
        bevelSegments: 1,
        steps: 1,
        bevelSize: 0.08,
        bevelThickness: 0.08
      });
      singleGeom.rotateX(-Math.PI / 2);
      normalizeExtrudeSideUVs(singleGeom);
      lineGeomCache.push(singleGeom);
      lineEdgesCache.push(new THREE.EdgesGeometry(singleGeom, 26));
    }
    var sunlightUnitFootprints = linePolygonCache
      ? linePolygonCache.map(toSunlightFootprint)
      : [sunlightBuildingFootprint];

    for (var f = 1; f <= totalFloors; f++) {
      var band = 'mid';
      var bandLabel = '중층';
      if (f <= 5) {
        band = 'low';
        bandLabel = '저층';
      } else if (f >= 11) {
        band = 'high';
        bandLabel = '고층';
      }
      // 한 동(건물)에는 5가지 패턴 중 1가지만 결정론적 랜덤 고정 적용
      var dongStyleHash = 0;
      var dongHashStr = String(dongKey || '') + '_' + (bIdx || 0);
      for (var hi = 0; hi < dongHashStr.length; hi++) {
        dongStyleHash = ((dongStyleHash * 31) + dongHashStr.charCodeAt(hi)) | 0;
      }
      var bldgStyleIdx = Math.abs(dongStyleHash) % aptSideStyleMats.length;
      var bldgStyleGroup = aptSideStyleMats[bldgStyleIdx];

      var baseColor = bandColors[band].clone();
      var isStoneBaseFloor = (totalFloors >= 4 && f <= 2);
      var isRoofFloor = (f === totalFloors);
      var floorTopMat = isRoofFloor ? aptTopRoofMat : aptTopSlabMat;
      var floorVariantIdx = (f + (bIdx || 0)) % 2;
      var floorSideMat = isStoneBaseFloor ? aptSideBaseMat : bldgStyleGroup[band][floorVariantIdx];
      var floorMatPair = [floorTopMat, floorSideMat];

      if (lines.length > 1 && buildingAxes && hasValidUnitSlices) {
        for (var li = 0; li < lines.length; li++) {
          var lineObj = lines[li];
          var lineMin = lineObj.floorMin || 1;
          var lineMax = lineObj.floorMax || totalFloors;
          if (f < lineMin || f > lineMax) continue; // 해당 라인은 이 층에 존재하지 않음 (단차 자동 반영)

          var geom = lineGeomCache[li];
          var edgesGeom = lineEdgesCache[li];
          if (!geom) continue;

          var lineNum = parseInt(lineObj.line, 10);
          var hoName = f + ('0' + lineNum).slice(-2) + '호';
          var unitTopMat = (f === lineMax) ? aptTopRoofMat : floorTopMat;
          var unitVarIdx = (f + (bIdx || 0) + li) % 2;
          var unitSideMat = isStoneBaseFloor ? aptSideBaseMat : bldgStyleGroup[band][unitVarIdx];
          var unitDefaultMat = [unitTopMat, unitSideMat];

          var unitMesh = new THREE.Mesh(geom, unitDefaultMat);
          unitMesh.position.y = (f - 1) * floorHeight;
          unitMesh.castShadow = true;
          unitMesh.receiveShadow = true;

          unitMesh.userData = {
            dong: dongKey,
            dongName: b.name || dongKey,
            floor: f,
            line: lineObj.line,
            lineNum: lineNum,
            lineIndex: li,
            hoName: hoName,
            supply: lineObj.supply,
            exclusive: lineObj.exclusive,
            totalFloors: totalFloors,
            band: band,
            bandLabel: bandLabel,
            baseColor: baseColor,
            defaultMaterial: unitDefaultMat,
            isFloor: true,
            isUnit: true,
            directSunlightFootprint: sunlightUnitFootprints[li] || sunlightBuildingFootprint,
            directSunlightBuildingFootprint: sunlightBuildingFootprint,
            lineDesc: hoName
          };

          scene.add(unitMesh);
          interactiveFloors.push(unitMesh);
          dongList.push(unitMesh);

          var line = new THREE.LineSegments(edgesGeom, celLineMat);
          line.position.copy(unitMesh.position);
          scene.add(line);
          unitMesh.userData.edgeLine = line;
        }
      } else {
        var geom = lineGeomCache[0];
        var edgesGeom = lineEdgesCache[0];
        var floorMesh = new THREE.Mesh(geom, floorMatPair);
        floorMesh.position.y = (f - 1) * floorHeight;
        floorMesh.castShadow = true;
        floorMesh.receiveShadow = true;

        var hasUnitLineData = lines.length <= 1;
        var hoName = hasUnitLineData ? f + '01호' : '';
        floorMesh.userData = {
          dong: dongKey,
          dongName: b.name || dongKey,
          floor: f,
          line: hasUnitLineData ? '01' : null,
          lineNum: hasUnitLineData ? 1 : null,
          lineIndex: 0,
          hoName: hasUnitLineData ? hoName : null,
          totalFloors: totalFloors,
          band: band,
          bandLabel: bandLabel,
          baseColor: baseColor,
          defaultMaterial: floorMatPair,
          isFloor: true,
          isUnit: hasUnitLineData,
          directSunlightFootprint: sunlightUnitFootprints[0] || sunlightBuildingFootprint,
          directSunlightBuildingFootprint: sunlightBuildingFootprint,
          lineDesc: hasUnitLineData ? hoName : '세대 분할 정보 없음'
        };

        scene.add(floorMesh);
        interactiveFloors.push(floorMesh);
        dongList.push(floorMesh);

        var line = new THREE.LineSegments(edgesGeom, celLineMat);
        line.position.copy(floorMesh.position);
        scene.add(line);
        floorMesh.userData.edgeLine = line;
      }
    }

    // ★ 3D 옥상 파라펫 테두리: 단차(라인별 최고층) 반영 깔끔한 평지붕 마감 ★
    if (totalFloors >= 4 && dongCenters[dongKey]) {
      var useLineParapets = (lines.length > 1 && hasValidUnitSlices && lineShapesCache && lineShapesCache.length === lines.length);

      if (useLineParapets) {
        for (var pli = 0; pli < lines.length; pli++) {
          var lMax = lines[pli].floorMax || totalFloors;
          if (lMax < 2 || !lineShapesCache[pli]) continue;
          var lRoofY = lMax * floorHeight;
          var lParapetGeom = new THREE.ExtrudeGeometry(lineShapesCache[pli], {
            depth: 0.48,
            bevelEnabled: true,
            bevelSegments: 1,
            steps: 1,
            bevelSize: 0.08,
            bevelThickness: 0.08
          });
          lParapetGeom.rotateX(-Math.PI / 2);
          var lParapetMesh = new THREE.Mesh(lParapetGeom, [aptTopRoofMat, rooftopParapetMat]);
          lParapetMesh.position.y = lRoofY;
          lParapetMesh.castShadow = true;
          lParapetMesh.receiveShadow = true;
          lParapetMesh.userData = {
            dong: dongKey,
            totalFloors: lMax,
            baseOffsetY: 0,
            _origBaseY: lRoofY,
            defaultMaterial: [aptTopRoofMat, rooftopParapetMat]
          };
          scene.add(lParapetMesh);
          rooftopDetailMeshes.push(lParapetMesh);
        }
      } else {
        var roofBaseY = totalFloors * floorHeight;
        var parapetGeom = new THREE.ExtrudeGeometry(baseShape, {
          depth: 0.48,
          bevelEnabled: true,
          bevelSegments: 1,
          steps: 1,
          bevelSize: 0.08,
          bevelThickness: 0.08
        });
        parapetGeom.rotateX(-Math.PI / 2);
        var parapetMesh = new THREE.Mesh(parapetGeom, [aptTopRoofMat, rooftopParapetMat]);
        parapetMesh.position.y = roofBaseY;
        parapetMesh.castShadow = true;
        parapetMesh.receiveShadow = true;
        parapetMesh.userData = {
          dong: dongKey,
          totalFloors: totalFloors,
          baseOffsetY: 0,
          _origBaseY: roofBaseY,
          defaultMaterial: [aptTopRoofMat, rooftopParapetMat]
        };
        scene.add(parapetMesh);
        rooftopDetailMeshes.push(parapetMesh);
      }
    }

    dongMeshes[dongKey] = dongList;

    // ★ 동 호수 배지: 투명한 프로스트 글래스모피즘 HUD 배지 (주거동 위주로 정갈하게 배치) ★
    var isResidential = b.residential !== false && !dongKey.includes('근린생활') && !dongKey.includes('상가') && !isAuxiliaryStructure;
    if (isResidential) {
      var isMobileDongLabel = window.matchMedia && window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;
      var dongLabelScale = isMobileDongLabel ? 0.8 : 1;
      var canvas = document.createElement('canvas');
      canvas.width = Math.round(180 * dongLabelScale);
      canvas.height = Math.round(72 * dongLabelScale);
      var ctx = canvas.getContext('2d');
      var labelInset = 4 * dongLabelScale;
      var labelRadius = 18 * dongLabelScale;

      // 라운드 글래스 필
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(labelInset, labelInset, canvas.width - labelInset * 2, canvas.height - labelInset * 2, labelRadius);
        ctx.fill();
      } else {
        ctx.fillRect(labelInset, labelInset, canvas.width - labelInset * 2, canvas.height - labelInset * 2);
      }
      // 스카이블루 아웃라인
      ctx.lineWidth = 4 * dongLabelScale;
      ctx.strokeStyle = '#38bdf8';
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(labelInset, labelInset, canvas.width - labelInset * 2, canvas.height - labelInset * 2, labelRadius);
        ctx.stroke();
      } else {
        ctx.strokeRect(labelInset, labelInset, canvas.width - labelInset * 2, canvas.height - labelInset * 2);
      }

      // 딥 네이비 타이포그래피
      ctx.fillStyle = '#0f172a';
      var dongLabelFontSize = Math.round(28 * dongLabelScale);
      ctx.font = 'bold ' + dongLabelFontSize + 'px "Spoqa Han Sans Neo", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (isMobileDongLabel) {
        var maxDongLabelWidth = canvas.width - labelInset * 6;
        while (dongLabelFontSize > 15 && ctx.measureText(dongKey).width > maxDongLabelWidth) {
          dongLabelFontSize--;
          ctx.font = 'bold ' + dongLabelFontSize + 'px "Spoqa Han Sans Neo", sans-serif';
        }
        ctx.fillText(dongKey, canvas.width / 2, canvas.height / 2, maxDongLabelWidth);
      } else {
        ctx.fillText(dongKey, 90, 36);
      }

      var spriteMap = new THREE.CanvasTexture(canvas);
      spriteMap.encoding = THREE.sRGBEncoding;
      var spriteMat = new THREE.SpriteMaterial({
        map: spriteMap,
        transparent: true,
        depthTest: true, // 깊이 테스트 활성화: 원거리 건물의 배지가 전방 건물을 뚫고 잘못 투과되어 보이는 현상 방지
        depthWrite: false
      });
      var sprite = new THREE.Sprite(spriteMat);
      // 하단 앵커(center.y = 0) + 옥상 상단 +4.0m 배치 -> 줌 거리와 무관하게 지붕과 절대 겹치지 않음
      sprite.center.set(0.5, 0.0);
      sprite.position.set(dongCenters[dongKey].x, bldgHeight + 4.0, dongCenters[dongKey].z);
      sprite.scale.set(16, 6.4, 1);
      sprite.renderOrder = 1001;
      sprite.userData = {
        isDongLabel: true,
        dongKey: dongKey,
        baseOpacity: 1.0,
        _declutterShown: true,
        _stableOrder: dongLabelSprites.length
      };
      scene.add(sprite);
      dongLabelSprites.push(sprite);
      registerConstantScreenBillboard(
        sprite,
        isMobileDongLabel ? 24 : 34,
        canvas.width / canvas.height,
        isMobileDongLabel
      );
    }
  });

  // --- 8. 시네마틱 버드아이 조감 앵글 (Grand Anime Vista) ---
  // 화면 상단 50%에 찬란한 신카이 구름 하늘과 태양이 웅장하게 펼쳐지고, 하단 50%에 아파트 단지가 당당하게 솟아오르는 신카이 마코토 시그니처 앵글
  var defaultCamPos = new THREE.Vector3();
  var defaultTarget = new THREE.Vector3();
  var complexCenterX = 0, complexCenterZ = 0, complexMaxSpan = 250;

  if (complexMinX < complexMaxX && complexMinZ < complexMaxZ) {
    complexCenterX = (complexMinX + complexMaxX) / 2;
    complexCenterZ = (complexMinZ + complexMaxZ) / 2;
    var spanX = complexMaxX - complexMinX;
    var spanZ = complexMaxZ - complexMinZ;
    complexMaxSpan = Math.max(spanX, spanZ, 250);

    // 타겟: 단지 중간 높이 (하늘과 단지의 완벽한 수평선 균형)
    defaultTarget.set(complexCenterX, complexMaxHeight * 0.45, complexCenterZ);

    var camDist = complexMaxSpan * 1.35;
    var camHeight = complexMaxHeight * 1.45 + 30;
    var initialOffset = new THREE.Vector3(
      camDist * 0.65,
      camHeight - defaultTarget.y,
      camDist * 0.80
    );
    var viewDirection = initialOffset.clone().normalize();
    var viewForward = viewDirection.clone().negate();
    var worldUp = new THREE.Vector3(0, 1, 0);
    var viewRight = new THREE.Vector3().crossVectors(viewForward, worldUp).normalize();
    var viewUp = new THREE.Vector3().crossVectors(viewRight, viewForward).normalize();
    var tanHalfVerticalFov = Math.tan(camera.fov * Math.PI / 360);
    var tanHalfHorizontalFov = tanHalfVerticalFov * Math.max(0.1, camera.aspect);
    var fitDistance = 0;

    [complexMinX, complexMaxX].forEach(function (x) {
      [0, complexMaxHeight].forEach(function (y) {
        [complexMinZ, complexMaxZ].forEach(function (z) {
          var relativeCorner = new THREE.Vector3(x - defaultTarget.x, y - defaultTarget.y, z - defaultTarget.z);
          var towardCamera = relativeCorner.dot(viewDirection);
          var horizontalExtent = Math.abs(relativeCorner.dot(viewRight));
          var verticalExtent = Math.abs(relativeCorner.dot(viewUp));
          fitDistance = Math.max(
            fitDistance,
            towardCamera + horizontalExtent / tanHalfHorizontalFov,
            towardCamera + verticalExtent / tanHalfVerticalFov
          );
        });
      });
    });

    var cameraDistance = Math.max(100, fitDistance * 1.15);
    defaultCamPos.copy(defaultTarget).addScaledVector(viewDirection, cameraDistance);
    controls.maxDistance = Math.max(controls.maxDistance, cameraDistance * 1.1);

    controls.target.copy(defaultTarget);
    camera.position.copy(defaultCamPos);
    camera.lookAt(controls.target);
    controls.update();
    updateDynamicFog();
  }

  function updateDynamicFog() {
    if (!scene || !scene.fog || !camera || !controls) return;
    if (isPOVMode && currentPOVSubMode === 'outward') {
      scene.fog.near = 1000;
      scene.fog.far = 2600;
      return;
    }
    var camDist = camera.position.distanceTo(controls.target);
    var span = Math.max(250, complexMaxSpan || 250);
    var near = Math.max(1000, camDist + span * 0.6);
    var far = Math.max(2600, near + Math.max(1600, span * 1.6));
    scene.fog.near = near;
    scene.fog.far = far;
    if (camera.far < far + 2000) {
      camera.far = far + 2000;
      camera.updateProjectionMatrix();
    }
  }

  // --- 8-1. Constant Screen-Size Camera-Facing 2D Billboards (Method 1) ---
  // 카메라 거리(Zoom) 및 각도와 무관하게 항상 카메라 정면을 바라보며 화면 픽셀 크기를 일정하게 유지하는 고해상도 2D 빌보드 라벨 시스템
  function registerConstantScreenBillboard(sprite, baseHeightPx, aspect, useBaseHeight, sizeScale) {
    if (!sprite) return;
    constantScreenBillboards.push({
      sprite: sprite,
      baseHeightPx: baseHeightPx || 34,
      aspect: aspect || 4.0,
      useBaseHeight: !!useBaseHeight,
      sizeScale: sizeScale || 1.0
    });
  }

  // --- 8-B. 아파트 중심 기준 생활권 반경원 (250m, 500m, 1km 동심원) ---
  var radiusRingsGroup = new THREE.Group();
  radiusRingsGroup.name = "radiusRingsGroup";
  scene.add(radiusRingsGroup);

  var RADIUS_CONFIGS = [
    {
      radius: 250,
      label: '250m (도보 3분)',
      colorHex: 0xE43B46, // 리얼랭커스 시그니처 레드 (도보 초근접 생활권)
      ringWidth: 1.8,     // 1px 더 또렷하고 굵은 링 라인
      opacity: 0.78
    },
    {
      radius: 500,
      label: '500m (도보 7분)',
      colorHex: 0xE43B46, // 전 반경원 통일 레드 (#E43B46)
      ringWidth: 2.2,     // 1px 더 또렷하고 굵은 링 라인
      opacity: 0.72
    },
    {
      radius: 1000,
      label: '1km (도보 15분)',
      colorHex: 0xE43B46, // 전 반경원 통일 레드 (#E43B46)
      ringWidth: 3.2,     // 1px 더 또렷하고 굵은 링 라인
      opacity: 0.68
    }
  ];

  RADIUS_CONFIGS.forEach(function (cfg) {
    // 1) 3D 수평 원형 링 메시 (지형 고저차 ON 시 정점별 DEM 드레이핑, OFF 시 y=0.38 밀착)
    var ringGeom = new THREE.RingGeometry(cfg.radius - cfg.ringWidth / 2, cfg.radius + cfg.ringWidth / 2, 180);
    var ringMat = new THREE.MeshBasicMaterial({
      color: cfg.colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: cfg.opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    var ringMesh = new THREE.Mesh(ringGeom, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(complexCenterX, 0.38, complexCenterZ);
    ringMesh.renderOrder = 3;
    ringMesh.userData = {
      isRadiusRingMesh: true,
      centerX: complexCenterX,
      centerZ: complexCenterZ
    };
    radiusRingsGroup.add(ringMesh);

    // 2) 2D 빌보드 거리 배지 (동남쪽 135도 각도 상에 일목요연하게 배치)
    var angleRad = (135 * Math.PI) / 180;
    var badgeX = complexCenterX + Math.cos(angleRad) * cfg.radius;
    var badgeZ = complexCenterZ + Math.sin(angleRad) * cfg.radius;

    var canvas = document.createElement('canvas');
    canvas.width = 280;
    canvas.height = 72;
    var ctx = canvas.getContext('2d');

    // 라운드 글래스 배경
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(4, 4, 272, 64, 18);
      ctx.fill();
    } else {
      ctx.fillRect(4, 4, 272, 64);
    }
    // 컬러 테두리 (1px 굵게 강조)
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#E43B46';
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(4, 4, 272, 64, 18);
      ctx.stroke();
    } else {
      ctx.strokeRect(4, 4, 272, 64);
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "Spoqa Han Sans Neo", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('반경 ' + cfg.label, 140, 36);

    var spriteMap = new THREE.CanvasTexture(canvas);
    spriteMap.encoding = THREE.sRGBEncoding;
    var spriteMat = new THREE.SpriteMaterial({
      map: spriteMap,
      depthTest: false,
      depthWrite: false
    });
    var badgeSprite = new THREE.Sprite(spriteMat);
    badgeSprite.position.set(badgeX, 1.2, badgeZ);
    badgeSprite.scale.set(22, 5.6, 1);
    badgeSprite.userData = {
      isRadiusRingBadge: true,
      _origBaseY: 1.2
    };
    radiusRingsGroup.add(badgeSprite);

    registerConstantScreenBillboard(badgeSprite, 30, 280 / 72);
  });

  function drapeRadiusRings() {
    if (!radiusRingsGroup || !radiusRingsGroup.children) return;
    var isTerrainActive = !!(terrainEnabled && terrainDemState === 'ready');
    radiusRingsGroup.children.forEach(function (ch) {
      if (ch.userData && ch.userData.isRadiusRingMesh && ch.geometry) {
        var posAttr = ch.geometry.getAttribute('position');
        if (!posAttr) return;
        var cx = ch.userData.centerX || 0;
        var cz = ch.userData.centerZ || 0;
        for (var i = 0; i < posAttr.count; i++) {
          if (isTerrainActive) {
            var vx = posAttr.getX(i);
            var vy = posAttr.getY(i);
            // RingGeometry is rotated -PI/2 around X: local (vx, vy, vz) -> world (cx + vx, 0.38 + vz, cz - vy)
            var gy = getTerrainY(cx + vx, cz - vy);
            posAttr.setZ(i, gy + 1.15);
          } else {
            posAttr.setZ(i, 0);
          }
        }
        posAttr.needsUpdate = true;
        ch.geometry.computeBoundingSphere();
      } else if (ch.userData && ch.userData.isRadiusRingBadge) {
        var baseY = ch.userData._origBaseY !== undefined ? ch.userData._origBaseY : 1.2;
        ch.position.y = isTerrainActive
          ? (getTerrainY(ch.position.x, ch.position.z) + 2.8)
          : baseY;
      }
    });
  }
  if (terrainEnabled && terrainDemState === 'ready') {
    drapeRadiusRings();
  }

  // --- 8. 주변 입지 인프라 3D 시각화 (초등학교, 중학교, 백화점/몰, 마트, 지하철역, 상권, 학원가, 병원, 공원, 은행, 주변건물 11종 세분화) ---
  var infraGroups = {
    elementary: new THREE.Group(),
    middle: new THREE.Group(),
    dept_mall: new THREE.Group(),
    mart: new THREE.Group(),
    subway: new THREE.Group(),
    commercial: new THREE.Group(),
    academy: new THREE.Group(),
    hospital: new THREE.Group(),
    park: new THREE.Group(),
    bank: new THREE.Group(),
    neighbors: neighborGroup
  };
  infraGroups.elementary.name = "infra_elementary";
  infraGroups.middle.name = "infra_middle";
  infraGroups.dept_mall.name = "infra_dept_mall";
  infraGroups.mart.name = "infra_mart";
  infraGroups.subway.name = "infra_subway";
  infraGroups.commercial.name = "infra_commercial";
  infraGroups.academy.name = "infra_academy";
  infraGroups.hospital.name = "infra_hospital";
  infraGroups.park.name = "infra_park";
  infraGroups.bank.name = "infra_bank";

  scene.add(infraGroups.elementary);
  scene.add(infraGroups.middle);
  scene.add(infraGroups.dept_mall);
  scene.add(infraGroups.mart);
  scene.add(infraGroups.subway);
  scene.add(infraGroups.commercial);
  scene.add(infraGroups.academy);
  scene.add(infraGroups.hospital);
  scene.add(infraGroups.park);
  scene.add(infraGroups.bank);

  function toWorldPos(v1, v2) {
    var lat, lng;
    if (v1 > 100) {
      lng = v1; lat = v2;
    } else {
      lat = v1; lng = v2;
    }
    var p = toLocalXY(lng, lat);
    return new THREE.Vector3(p.x, 0, -p.y);
  }

  function getDistanceString(worldVec) {
    var d = Math.round(Math.sqrt(worldVec.x * worldVec.x + worldVec.z * worldVec.z));
    return d >= 1000 ? (d / 1000).toFixed(1) + 'km' : d + 'm';
  }

  // ★ 3D 표시되는 반경 밖의 시설물은 씬에 표시하지 않음 (지반 원형 반경 기준 필터) ★
  function isWithinVisibleRadius(worldVec) {
    if (!worldVec) return false;
    var dSq = worldVec.x * worldVec.x + worldVec.z * worldVec.z;
    return dSq <= (groundRadius * groundRadius);
  }

  // --- 8-1. 고해상도 레티나 2D 필(Pill) 라벨 뱃지 캔버스 텍스처 생성기 (명칭 + 연회색 거리/상세) ---
  // 3) 이름표의 우측 거리표시가 있는 경우: 박스 제거하고 이름과 동일한 35px 크기의 연회색(#cbd5e1) 글자만 기재
  // 4) 전체 이름표 좌측의 원형 아이콘 삭제, 이름표 폰트크기 35px
  function createPillBadgeCanvas(icon, title, distStr, borderColor, bgColor) {
    var hasDist = !!distStr;
    var canvas = document.createElement('canvas');
    var ctx = canvas.getContext('2d');

    var fontStyle = 'bold 35px "Noto Sans KR", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.font = fontStyle;

    var displayTitle = title || '';
    var titleMetrics = ctx.measureText(displayTitle);
    var distMetrics = hasDist ? ctx.measureText(distStr) : { width: 0 };

    if (hasDist) {
      // 명칭 + 18px 간격 + 거리 + 좌우 여백(24px씩) + 캔버스 마진(16px)
      var idealW = Math.ceil(titleMetrics.width + 18 + distMetrics.width + 48 + 16);
      canvas.width = Math.max(280, Math.min(520, idealW));
    } else {
      // 명칭 단독 (거리 없음, 예: 주요 학원가, 상권 밀집구역)
      var idealW = Math.ceil(titleMetrics.width + 56 + 16);
      canvas.width = Math.max(220, Math.min(420, idealW));
    }
    canvas.height = 110;

    var borderCol = borderColor || '#38bdf8';
    var bgCol = bgColor || 'rgba(15, 23, 42, 0.94)';

    // 1. 부드러운 외곽 그림자
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4;

    // 2. 메인 필(Pill) 바디
    ctx.fillStyle = bgCol;
    ctx.beginPath();
    var pillWidth = canvas.width - 16;
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(8, 8, pillWidth, 94, 22);
    } else {
      ctx.rect(8, 8, pillWidth, 94);
    }
    ctx.fill();

    // 그림자 리셋
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    // 외곽 테두리
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // 텍스트 스타일 재지정 (캔버스 크기 재할당 후 복원)
    ctx.font = fontStyle;
    ctx.textBaseline = 'middle';

    if (hasDist) {
      // ★ 3) 우측 거리표시: 박스 제거하고 이름과 동일한 35px 크기의 연회색(#cbd5e1) 글자만 우측 정렬 기재 ★
      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'right';
      ctx.fillText(distStr, canvas.width - 24, 56);

      // 4. 좌측 명칭 텍스트 (거리 텍스트와 겹치지 않도록 동적 자르기)
      var rightDistW = ctx.measureText(distStr).width;
      var maxTitleW = (canvas.width - 24 - rightDistW - 16) - 24;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      while (ctx.measureText(displayTitle).width > maxTitleW && displayTitle.length > 2) {
        displayTitle = displayTitle.slice(0, -2) + '…';
      }
      ctx.fillText(displayTitle, 24, 56);
    } else {
      // 거리 표시가 없는 경우 (주요학원가, 상권밀집구역 등): 중앙 정렬
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      var maxTitleWNoDist = canvas.width - 48;
      while (ctx.measureText(displayTitle).width > maxTitleWNoDist && displayTitle.length > 2) {
        displayTitle = displayTitle.slice(0, -2) + '…';
      }
      ctx.fillText(displayTitle, canvas.width / 2, 56);
    }

    return canvas;
  }

  // 3D 플로팅 명칭 라벨 (카메라 정면 응시 + 화면 크기 일정 유지 2D 빌보드 스프라이트)
  function createFloatingLabel(icon, title, subText, borderColor, bgColor) {
    var canvas = createPillBadgeCanvas(icon, title, subText, borderColor, bgColor);
    var texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;

    var mat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false
    });
    var sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 999;
    var aspect = canvas.width / canvas.height;
    sprite.scale.set(10 * aspect, 10, 1);

    // 카메라 거리와 무관하게 화면상 일정 크기 유지 등록
    registerConstantScreenBillboard(sprite, 34, aspect);
    return sprite;
  }

  function createApartmentNeighborLabel(title) {
    return createFloatingLabel(null, title, null, '#fbbf24', 'rgba(30, 41, 59, 0.96)');
  }

  // 1. 학교: OpenFreeMap 배경 건물과 중복을 피하기 위해 3D 건물 모델링 대신 이름표만 표시 (건물 색상은 OpenFreeMap 폴리곤에 반영)
  function createSchool3DModel(name, distStr) {
    var group = new THREE.Group();
    var label = createFloatingLabel('🏫', name, distStr, '#38bdf8');
    label.position.set(0, 32, 0);
    group.add(label);
    return group;
  }

  // 2. 대형병원: 이름표만 표시 (건물 색상은 OpenFreeMap 폴리곤에 반영)
  function createHospital3DModel(name, distStr) {
    var group = new THREE.Group();
    var label = createFloatingLabel('🏥', name, distStr, '#10b981');
    label.position.set(0, 38, 0);
    group.add(label);
    return group;
  }

  // 3. 마트 및 복합몰: 이름표만 표시 (건물 색상은 OpenFreeMap 폴리곤에 반영)
  function createMart3DModel(name, distStr, isMall) {
    var group = new THREE.Group();
    var label = createFloatingLabel(isMall ? '🏬' : '🛒', name, distStr, isMall ? '#818cf8' : '#f59e0b');
    label.position.set(0, 34, 0);
    group.add(label);
    return group;
  }

  // 4. 백화점: 이름표만 표시 (건물 색상은 OpenFreeMap 폴리곤에 반영)
  function createDeptStore3DModel(name, distStr) {
    var group = new THREE.Group();
    var label = createFloatingLabel('🏬', name, distStr, '#d97706');
    label.position.set(0, 40, 0);
    group.add(label);
    return group;
  }

  // 5. 2D 지상 랜드마크 핀 (카메라 정면 응시 + 화면 크기 일정 유지 2D 빌보드 뱃지 - Method 1)
  function createLandmarkPin3D(icon, title, distStr, colorHex, lineColor, opts) {
    var group = new THREE.Group();

    var col = colorHex || 0x38bdf8;
    var lineCol = lineColor || '#38bdf8';
    var stemH = (opts && opts.stemHeight) ? opts.stemHeight : 14;
    var sizeScale = (opts && opts.sizeScale) ? opts.sizeScale : 1.0;
    var useLightBeam = !!(opts && opts.lightBeam);
    var beaconR = (opts && opts.beaconRadius) ? opts.beaconRadius : 3.2;

    if (useLightBeam) {
      // 1-A) 넓은 바닥 영역 채움 원판 (Subway Ground Beacon Area)
      var areaGeom = new THREE.CircleGeometry(beaconR, 36);
      var areaMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      var areaDisc = new THREE.Mesh(areaGeom, areaMat);
      areaDisc.rotation.x = -Math.PI / 2;
      areaDisc.position.y = 0.65;
      areaDisc.renderOrder = 3;
      group.add(areaDisc);

      // 외곽 강조 링
      var outerRingGeom = new THREE.RingGeometry(beaconR * 0.80, beaconR * 1.02, 36);
      var outerRingMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      var outerRing = new THREE.Mesh(outerRingGeom, outerRingMat);
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.position.y = 0.70;
      outerRing.renderOrder = 4;
      group.add(outerRing);

      // 내부 이중 링
      var innerRingGeom = new THREE.RingGeometry(beaconR * 0.30, beaconR * 0.44, 28);
      var innerRingMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.70,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      var innerRing = new THREE.Mesh(innerRingGeom, innerRingMat);
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.72;
      innerRing.renderOrder = 4;
      group.add(innerRing);

      // 중심 코어 도트
      var centerDot = new THREE.Mesh(
        new THREE.CircleGeometry(beaconR * 0.17, 20),
        new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
      );
      centerDot.rotation.x = -Math.PI / 2;
      centerDot.position.y = 0.75;
      centerDot.renderOrder = 5;
      group.add(centerDot);

      // 2-A) 중심 코어 빛줄기 (굵은 수직 지주 코어)
      var coreStemGeom = new THREE.CylinderGeometry(0.95, 1.55, stemH, 12);
      var coreStemMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      });
      var coreStem = new THREE.Mesh(coreStemGeom, coreStemMat);
      coreStem.position.y = stemH / 2 + 0.65;
      coreStem.renderOrder = 7;
      group.add(coreStem);
    } else {
      // 1) 지면 접지 앵커 링 (Ground Anchor Beacon Ring)
      var ringGeom = new THREE.RingGeometry(1.2, 3.2, 24);
      var ringMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide
      });
      var ring = new THREE.Mesh(ringGeom, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.2;
      group.add(ring);

      // 내부 중심 화이트 점 (Center white beacon dot)
      var dot = new THREE.Mesh(
        new THREE.CircleGeometry(1.1, 16),
        new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
      );
      dot.rotation.x = -Math.PI / 2;
      dot.position.y = 0.22;
      group.add(dot);

      // 2) 수직 앵커 지주 침 (Slim Vertical Anchor Stem)
      var stemGeom = new THREE.CylinderGeometry(0.35, 0.35, stemH, 8);
      var stemMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.75
      });
      var stem = new THREE.Mesh(stemGeom, stemMat);
      stem.position.y = stemH / 2;
      group.add(stem);
    }

    // 3) 상단 2D 빌보드 라벨 뱃지 (Pill Badge Sprite - Constant Screen Size)
    var canvas = createPillBadgeCanvas(icon, title, distStr, lineCol);
    var texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;

    var spriteMat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false
    });
    var sprite = new THREE.Sprite(spriteMat);
    sprite.renderOrder = sizeScale > 1 ? 1005 : 999;
    sprite.position.y = stemH + 3 * sizeScale;
    var aspect = canvas.width / canvas.height;
    sprite.scale.set(10 * aspect * sizeScale, 10 * sizeScale, 1);
    group.add(sprite);

    // 카메라 거리와 무관하게 화면상 일정 크기 유지 등록 (Method 1)
    registerConstantScreenBillboard(sprite, Math.round(34 * sizeScale), aspect, false, sizeScale);

    return group;
  }

  // 6. 단지-시설 간 지상 보행 연결 점선 (Dashed Polyline, 지형 드레이핑 지원)
  function drapeDashline(line) {
    if (!line || !line.geometry || !line.userData || !line.userData.isTerrainDashline) return;
    var ud = line.userData;
    var posAttr = line.geometry.getAttribute('position');
    if (!posAttr) return;
    var isTerrainActive = !!(terrainEnabled && terrainDemState === 'ready');
    var count = posAttr.count;
    for (var i = 0; i < count; i++) {
      var t = count > 1 ? (i / (count - 1)) : 0;
      var wx = ud.startX + (ud.endX - ud.startX) * t;
      var wz = ud.startZ + (ud.endZ - ud.startZ) * t;
      var wy = isTerrainActive ? (getTerrainY(wx, wz) + 2.2) : 0.4;
      posAttr.setXYZ(i, wx, wy, wz);
    }
    posAttr.needsUpdate = true;
    line.geometry.computeBoundingSphere();
    line.computeLineDistances();
  }

  function createConnectingDashline(startVec, endVec, colorHex) {
    var curve = new THREE.LineCurve3(
      new THREE.Vector3(startVec.x, 0.4, startVec.z),
      new THREE.Vector3(endVec.x, 0.4, endVec.z)
    );
    var geom = new THREE.BufferGeometry().setFromPoints(curve.getPoints(48));
    var mat = new THREE.LineDashedMaterial({
      color: colorHex || 0xec4899,
      linewidth: 3,
      scale: 1,
      dashSize: 8,
      gapSize: 5
    });
    var line = new THREE.Line(geom, mat);
    line.renderOrder = 4;
    line.userData = {
      isTerrainDashline: true,
      startX: startVec.x,
      startZ: startVec.z,
      endX: endVec.x,
      endZ: endVec.z
    };
    if (terrainEnabled && terrainDemState === 'ready') {
      drapeDashline(line);
    } else {
      line.computeLineDistances();
    }
    return line;
  }

  // 7. 지반 위 발광 바닥 폴리곤 구역 (상권 & 학원가, 지형 드레이핑 + 경계 리본 지원)
  function drapeGroundZoneArea(group) {
    if (!group || !group.userData || !group.userData.isTerrainZoneArea) return;
    var ud = group.userData;
    var isTerrainActive = !!(terrainEnabled && terrainDemState === 'ready');

    // 7-1) 내부 채움 폴리곤 정점 고도 드레이핑
    if (ud.fillMesh && ud.fillMesh.geometry) {
      var fillPos = ud.fillMesh.geometry.getAttribute('position');
      if (fillPos) {
        for (var i = 0; i < fillPos.count; i++) {
          var fx = fillPos.getX(i);
          var fz = fillPos.getZ(i);
          var fy = isTerrainActive ? (getTerrainY(fx, fz) + 1.05) : 0.25;
          fillPos.setY(i, fy);
        }
        fillPos.needsUpdate = true;
        ud.fillMesh.geometry.computeBoundingSphere();
      }
      ud.fillMesh.position.y = 0;
    }

    // 7-2) 세분화된 외곽 경계선(LineLoop) & 수직 반투명 경계 리본(Fence) 지형 드레이핑
    var perim = ud.perimeterPts;
    if (perim && perim.length >= 3) {
      var n = perim.length;
      if (ud.outlineLine && ud.outlineLine.geometry) {
        var linePos = ud.outlineLine.geometry.getAttribute('position');
        if (linePos && linePos.count === n) {
          for (var p = 0; p < n; p++) {
            var px = perim[p].x;
            var pz = perim[p].z;
            var py = isTerrainActive ? (getTerrainY(px, pz) + 1.45) : 0.27;
            linePos.setXYZ(p, px, py, pz);
          }
          linePos.needsUpdate = true;
          ud.outlineLine.geometry.computeBoundingSphere();
        }
        ud.outlineLine.position.y = 0;
      }

      if (ud.fenceMesh && ud.fenceMesh.geometry) {
        var fencePos = ud.fenceMesh.geometry.getAttribute('position');
        // 각 세그먼트마다 2개 정점 (하단, 상단), 마지막 닫힘 포함 (n + 1) * 2
        if (fencePos && fencePos.count === (n + 1) * 2) {
          var ribbonH = isTerrainActive ? 4.6 : 2.2;
          for (var q = 0; q <= n; q++) {
            var pt = perim[q % n];
            var baseY = isTerrainActive ? (getTerrainY(pt.x, pt.z) + 0.3) : 0.26;
            fencePos.setXYZ(q * 2, pt.x, baseY, pt.z);
            fencePos.setXYZ(q * 2 + 1, pt.x, baseY + ribbonH, pt.z);
          }
          fencePos.needsUpdate = true;
          ud.fenceMesh.geometry.computeBoundingSphere();
        }
        ud.fenceMesh.visible = isTerrainActive;
        ud.fenceMesh.position.y = 0;
      }
    }

    // 7-3) 중심 지주침/링/도트/배지 고도 정렬
    if (ud.anchorParts && ud.anchorParts.length > 0) {
      var centerGy = isTerrainActive ? getTerrainY(ud.centerLocalX, ud.centerLocalZ) : 0;
      var groundPad = isTerrainActive ? 0.55 : 0;
      ud.anchorParts.forEach(function (part) {
        if (!part || !part.obj) return;
        part.obj.position.y = part.baseY + centerGy + (part.isGroundDisc ? groundPad : 0);
      });
    }
  }

  function createGroundPolygonArea(coordsLatLng, fillColorHex, strokeColorHex, badgeIcon, badgeTitle, badgeSub) {
    if (!coordsLatLng) return null;
    // GeoJSON Polygon 링 중첩 배열 unwrap: [[[lng, lat], ...]]
    while (Array.isArray(coordsLatLng) && coordsLatLng.length === 1 && Array.isArray(coordsLatLng[0])) {
      coordsLatLng = coordsLatLng[0];
    }
    if (!Array.isArray(coordsLatLng) || coordsLatLng.length < 3) return null;

    var group = new THREE.Group();
    var shape = new THREE.Shape();

    function parseLocalPt(pt) {
      if (!pt || pt.length < 2) return null;
      var a = Number(pt[0]), b = Number(pt[1]);
      if (isNaN(a) || isNaN(b)) return null;
      if (a > 100) {
        return toLocalXY(a, b); // a is lng, b is lat
      } else {
        return toLocalXY(b, a); // b is lng, a is lat
      }
    }

    var validPts = [];
    for (var i = 0; i < coordsLatLng.length; i++) {
      var lp = parseLocalPt(coordsLatLng[i]);
      if (lp) validPts.push(lp);
    }
    if (validPts.length < 3) return null;

    shape.moveTo(validPts[0].x, validPts[0].y);
    var centerLocalX = validPts[0].x;
    var centerLocalZ = -validPts[0].y;

    for (var j = 1; j < validPts.length; j++) {
      shape.lineTo(validPts[j].x, validPts[j].y);
      centerLocalX += validPts[j].x;
      centerLocalZ += -validPts[j].y;
    }
    shape.closePath();

    centerLocalX /= validPts.length;
    centerLocalZ /= validPts.length;

    // ★ 3D 표시되는 반경 밖의 구역은 표시하지 않음 ★
    if (centerLocalX * centerLocalX + centerLocalZ * centerLocalZ > groundRadius * groundRadius) {
      return null;
    }

    // 경계선 12m 단위 세분화 (지형 능선/경사를 부드럽게 추종)
    var perimeterPts = [];
    var stepLenM = 12;
    for (var ei = 0; ei < validPts.length; ei++) {
      var p0 = validPts[ei];
      var p1 = validPts[(ei + 1) % validPts.length];
      var x0 = p0.x, z0 = -p0.y;
      var x1 = p1.x, z1 = -p1.y;
      var dist = Math.hypot(x1 - x0, z1 - z0);
      if (dist < 0.1) continue;
      var segs = Math.max(1, Math.min(24, Math.ceil(dist / stepLenM)));
      for (var s = 0; s < segs; s++) {
        var t = s / segs;
        perimeterPts.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t });
      }
    }
    if (perimeterPts.length < 3) {
      for (var k = 0; k < validPts.length; k++) {
        perimeterPts.push({ x: validPts[k].x, z: -validPts[k].y });
      }
    }

    var polyGeom = new THREE.ShapeGeometry(shape);
    polyGeom.rotateX(-Math.PI / 2);

    var polyMat = new THREE.MeshBasicMaterial({
      color: fillColorHex,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    var mesh = new THREE.Mesh(polyGeom, polyMat);
    mesh.position.y = 0.25;
    mesh.renderOrder = 1;
    group.add(mesh);

    // 세분화된 지형 추종 외곽 경계선 (LineLoop)
    var outlinePositions = new Float32Array(perimeterPts.length * 3);
    for (var op = 0; op < perimeterPts.length; op++) {
      outlinePositions[op * 3] = perimeterPts[op].x;
      outlinePositions[op * 3 + 1] = 0.27;
      outlinePositions[op * 3 + 2] = perimeterPts[op].z;
    }
    var outlineGeom = new THREE.BufferGeometry();
    outlineGeom.setAttribute('position', new THREE.BufferAttribute(outlinePositions, 3));
    var lineMat = new THREE.LineBasicMaterial({
      color: strokeColorHex,
      transparent: true,
      opacity: 0.9,
      linewidth: 2
    });
    var outlineLine = new THREE.LineLoop(outlineGeom, lineMat);
    outlineLine.renderOrder = 3;
    group.add(outlineLine);

    // 지형 고저차 ON 시 경사면/언덕에서도 구역 경계가 뚜렷하게 보이도록 수직 반투명 경계 리본 추가
    var pCount = perimeterPts.length;
    var fencePositions = new Float32Array((pCount + 1) * 2 * 3);
    var fenceIndices = [];
    for (var fi = 0; fi <= pCount; fi++) {
      var fp = perimeterPts[fi % pCount];
      fencePositions[(fi * 2) * 3] = fp.x;
      fencePositions[(fi * 2) * 3 + 1] = 0.26;
      fencePositions[(fi * 2) * 3 + 2] = fp.z;
      fencePositions[(fi * 2 + 1) * 3] = fp.x;
      fencePositions[(fi * 2 + 1) * 3 + 1] = 2.46;
      fencePositions[(fi * 2 + 1) * 3 + 2] = fp.z;
      if (fi < pCount) {
        var b0 = fi * 2;
        var t0 = fi * 2 + 1;
        var b1 = (fi + 1) * 2;
        var t1 = (fi + 1) * 2 + 1;
        fenceIndices.push(b0, b1, t0, t0, b1, t1);
      }
    }
    var fenceGeom = new THREE.BufferGeometry();
    fenceGeom.setAttribute('position', new THREE.BufferAttribute(fencePositions, 3));
    fenceGeom.setIndex(fenceIndices);
    var fenceMat = new THREE.MeshBasicMaterial({
      color: strokeColorHex,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    var fenceMesh = new THREE.Mesh(fenceGeom, fenceMat);
    fenceMesh.visible = false;
    fenceMesh.renderOrder = 2;
    group.add(fenceMesh);

    var anchorParts = [];
    if (badgeTitle) {
      // ★ 2) 상권밀집구역, 주요학원가의 하단부에 다른 이름표와 같이 바닥으로 연결되는 선(지주침) 및 접지 링 추가 ★
      var col = new THREE.Color(strokeColorHex);

      // 1) 지면 접지 앵커 링 & 중심 도트 (다른 입간판과 동일 스타일)
      var ringGeom = new THREE.RingGeometry(1.2, 3.2, 24);
      var ringMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide
      });
      var ring = new THREE.Mesh(ringGeom, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(centerLocalX, 0.3, centerLocalZ);
      ring.renderOrder = 3;
      group.add(ring);
      anchorParts.push({ obj: ring, baseY: 0.3, isGroundDisc: true });

      var dot = new THREE.Mesh(
        new THREE.CircleGeometry(1.1, 16),
        new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
      );
      dot.rotation.x = -Math.PI / 2;
      dot.position.set(centerLocalX, 0.32, centerLocalZ);
      dot.renderOrder = 4;
      group.add(dot);
      anchorParts.push({ obj: dot, baseY: 0.32, isGroundDisc: true });

      // 2) 수직 앵커 지주 침 (Slim Vertical Anchor Stem - 다른 입간판과 동일한 실린더 지주 침)
      var stemH = 30.5;
      var stemGeom = new THREE.CylinderGeometry(0.35, 0.35, stemH, 8);
      var stemMat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.85
      });
      var stem = new THREE.Mesh(stemGeom, stemMat);
      stem.position.set(centerLocalX, stemH / 2 + 0.3, centerLocalZ);
      stem.renderOrder = 10;
      group.add(stem);
      anchorParts.push({ obj: stem, baseY: stemH / 2 + 0.3, isGroundDisc: false });

      // 3) 상단 이름표 라벨 (Y=32m, 최상단 renderOrder=999)
      var badge = createFloatingLabel(null, badgeTitle, null, strokeColorHex);
      badge.position.set(centerLocalX, 32, centerLocalZ);
      badge.renderOrder = 999;
      group.add(badge);
      anchorParts.push({ obj: badge, baseY: 32, isGroundDisc: false });
    }

    group.userData = {
      isTerrainZoneArea: true,
      fillMesh: mesh,
      outlineLine: outlineLine,
      fenceMesh: fenceMesh,
      perimeterPts: perimeterPts,
      centerLocalX: centerLocalX,
      centerLocalZ: centerLocalZ,
      anchorParts: anchorParts
    };

    if (terrainEnabled && terrainDemState === 'ready') {
      drapeGroundZoneArea(group);
    }

    return group;
  }

  // 8. 데이터 적재 및 3D 공간 배치 (11종 세부 레이어 분할 및 3D 반경 내 시설물 필터링)
  function buildSurroundingInfrastructure() {
    var data = aptRankInfo || {};
    var isHeliocity = (data3d.searchCode === '111515' || (data3d.name && data3d.name.indexOf('헬리오') !== -1));

    // A-1. 초등학교 (이름표 + OpenFreeMap 건물 색상 강조)
    var pSchoolCoord = data["초등학교좌표"];
    var pSchoolName = data["초등학교명"] || "초등학교";
    if (pSchoolCoord && pSchoolCoord[0] && pSchoolCoord[1]) {
      var pos = toWorldPos(Number(pSchoolCoord[0]), Number(pSchoolCoord[1]));
      if (isWithinVisibleRadius(pos)) {
        var m = createSchool3DModel(pSchoolName, getDistanceString(pos));
        m.position.copy(pos);
        infraGroups.elementary.add(m);
        infraHighlightPOIs.push({ category: 'elementary', x: pos.x, y: -pos.z, colorHex: 0x3b82b6 });

        var dash = createConnectingDashline(new THREE.Vector3(complexCenterX, 0, complexCenterZ), pos, 0x3b82b6);
        infraGroups.elementary.add(dash);
      }
    } else if (isHeliocity) {
      // 헬리오시티 대표 초품아: 가락초, 해누리초
      var hGarakCho = toWorldPos(37.4971, 127.1035);
      if (isWithinVisibleRadius(hGarakCho)) {
        var m1 = createSchool3DModel("서울가락초등학교", getDistanceString(hGarakCho));
        m1.position.copy(hGarakCho);
        infraGroups.elementary.add(m1);
        infraHighlightPOIs.push({ category: 'elementary', x: hGarakCho.x, y: -hGarakCho.z, colorHex: 0x3b82b6 });
        infraGroups.elementary.add(createConnectingDashline(new THREE.Vector3(complexCenterX, 0, complexCenterZ), hGarakCho, 0x3b82b6));
      }

      var hHaenuriCho = toWorldPos(37.4962, 127.1102);
      if (isWithinVisibleRadius(hHaenuriCho)) {
        var m2 = createSchool3DModel("서울해누리초등학교", getDistanceString(hHaenuriCho));
        m2.position.copy(hHaenuriCho);
        infraGroups.elementary.add(m2);
        infraHighlightPOIs.push({ category: 'elementary', x: hHaenuriCho.x, y: -hHaenuriCho.z, colorHex: 0x3b82b6 });
      }
    }

    // A-2. 중학교 (이름표 + OpenFreeMap 건물 색상 강조)
    var mSchoolArr = data["중학교정보"];
    if (mSchoolArr && mSchoolArr.length) {
      mSchoolArr.forEach(function (ms) {
        var mName = ms['중학교명'] || ms['name'];
        var mx = Number(ms['x'] || (ms['yx'] ? ms['yx'][1] : 0));
        var my = Number(ms['y'] || (ms['yx'] ? ms['yx'][0] : 0));
        if (mx && my) {
          var mPos = toWorldPos(my, mx);
          if (isWithinVisibleRadius(mPos)) {
            var scm = createSchool3DModel(mName, getDistanceString(mPos));
            scm.position.copy(mPos);
            infraGroups.middle.add(scm);
            infraHighlightPOIs.push({ category: 'middle', x: mPos.x, y: -mPos.z, colorHex: 0x2b6cb0 });
          }
        }
      });
    } else if (isHeliocity) {
      var hGarakJung = toWorldPos(37.4988, 127.1158);
      if (isWithinVisibleRadius(hGarakJung)) {
        var ms1 = createSchool3DModel("가락중학교", getDistanceString(hGarakJung));
        ms1.position.copy(hGarakJung);
        infraGroups.middle.add(ms1);
        infraHighlightPOIs.push({ category: 'middle', x: hGarakJung.x, y: -hGarakJung.z, colorHex: 0x2b6cb0 });
      }

      var hHaenuriJung = toWorldPos(37.4962, 127.1102);
      if (isWithinVisibleRadius(hHaenuriJung)) {
        var ms2 = createSchool3DModel("해누리중학교", getDistanceString(hHaenuriJung));
        ms2.position.copy(hHaenuriJung);
        infraGroups.middle.add(ms2);
        infraHighlightPOIs.push({ category: 'middle', x: hHaenuriJung.x, y: -hHaenuriJung.z, colorHex: 0x2b6cb0 });
      }
    }

    // B-1. 대형마트 (이름표 + OpenFreeMap 건물 색상 강조)
    var martArr = data["대형마트정보"];
    if (martArr && martArr.length) {
      martArr.forEach(function (it) {
        if (it[1] && it[1][0] && it[1][1]) {
          var wPos = toWorldPos(Number(it[1][0]), Number(it[1][1]));
          if (isWithinVisibleRadius(wPos)) {
            var mm = createMart3DModel(it[0], getDistanceString(wPos), false);
            mm.position.copy(wPos);
            infraGroups.mart.add(mm);
            infraHighlightPOIs.push({ category: 'mart', x: wPos.x, y: -wPos.z, colorHex: 0xf59e0b });
          }
        }
      });
    } else if (isHeliocity) {
      var hLotteMart = toWorldPos(37.4928, 127.1155);
      if (isWithinVisibleRadius(hLotteMart)) {
        var mm1 = createMart3DModel("롯데마트 송파점", getDistanceString(hLotteMart), false);
        mm1.position.copy(hLotteMart);
        infraGroups.mart.add(mm1);
        infraHighlightPOIs.push({ category: 'mart', x: hLotteMart.x, y: -hLotteMart.z, colorHex: 0xf59e0b });
      }
    }

    // B-2. 백화점 및 복합쇼핑몰 (이름표 + OpenFreeMap 건물 색상 강조)
    var deptArr = (data["백화점정보"] || []).concat(data["아울렛몰정보"] || []);
    if (deptArr && deptArr.length) {
      deptArr.forEach(function (it) {
        if (it[1] && it[1][0] && it[1][1]) {
          var dPos = toWorldPos(Number(it[1][0]), Number(it[1][1]));
          if (isWithinVisibleRadius(dPos)) {
            var isMall = (it[0] && (it[0].indexOf('몰') !== -1 || it[0].indexOf('아울렛') !== -1));
            var dm = isMall ? createMart3DModel(it[0], getDistanceString(dPos), true) : createDeptStore3DModel(it[0], getDistanceString(dPos));
            dm.position.copy(dPos);
            infraGroups.dept_mall.add(dm);
            infraHighlightPOIs.push({ category: 'dept_mall', x: dPos.x, y: -dPos.z, colorHex: isMall ? 0x818cf8 : 0xd97706 });
          }
        }
      });
    } else if (isHeliocity) {
      var hLotteDept = toWorldPos(37.5139, 127.1006);
      if (isWithinVisibleRadius(hLotteDept)) {
        var dm1 = createDeptStore3DModel("롯데백화점 잠실점", getDistanceString(hLotteDept));
        dm1.position.copy(hLotteDept);
        infraGroups.dept_mall.add(dm1);
        infraHighlightPOIs.push({ category: 'dept_mall', x: hLotteDept.x, y: -hLotteDept.z, colorHex: 0xd97706 });
      }

      var hGarakMall = toWorldPos(37.4945, 127.1142);
      if (isWithinVisibleRadius(hGarakMall)) {
        var mm2 = createMart3DModel("가락몰 복합유통센터", getDistanceString(hGarakMall), true);
        mm2.position.copy(hGarakMall);
        infraGroups.dept_mall.add(mm2);
        infraHighlightPOIs.push({ category: 'dept_mall', x: hGarakMall.x, y: -hGarakMall.z, colorHex: 0x818cf8 });
      }
    }

    // B-3. 대형병원 / 종합병원 (이름표 + OpenFreeMap 건물 색상 강조)
    var bigHospArr = data["종합병원정보"];
    if (bigHospArr && bigHospArr.length) {
      bigHospArr.forEach(function (it) {
        if (it[1] && it[1][0] && it[1][1]) {
          var hPos = toWorldPos(Number(it[1][0]), Number(it[1][1]));
          if (isWithinVisibleRadius(hPos)) {
            var hm = createHospital3DModel(it[0], getDistanceString(hPos));
            hm.position.copy(hPos);
            infraGroups.hospital.add(hm);
            infraHighlightPOIs.push({ category: 'hospital', x: hPos.x, y: -hPos.z, colorHex: 0x10b981 });
          }
        }
      });
    } else if (isHeliocity) {
      var hPoliceHosp = toWorldPos(37.4958, 127.1235);
      if (isWithinVisibleRadius(hPoliceHosp)) {
        var hm1 = createHospital3DModel("국립경찰병원 (종합병원)", getDistanceString(hPoliceHosp));
        hm1.position.copy(hPoliceHosp);
        infraGroups.hospital.add(hm1);
        infraHighlightPOIs.push({ category: 'hospital', x: hPoliceHosp.x, y: -hPoliceHosp.z, colorHex: 0x10b981 });
      }
    }

    // VWorld 주변건물(data3d.neighbors)이 먼저 생성된 경우에도 즉시 인프라 색상 반영
    var initNeighborEntries = collectNeighborCandidateEntries();
    if (initNeighborEntries.length && infraHighlightPOIs.length) {
      matchInfraPOIsToCandidates(initNeighborEntries);
      neighborColorMeta = [];
      for (var ini = 0; ini < initNeighborEntries.length; ini++) {
        if (initNeighborEntries[ini].matchedPoi) {
          neighborColorMeta.push({
            mesh: initNeighborEntries[ini].mesh,
            category: initNeighborEntries[ini].matchedPoi.category,
            colorHex: initNeighborEntries[ini].matchedPoi.colorHex
          });
        }
      }
      refreshOpenFreeMapInfraColors();
    }

    // C. 지하철역 / 광역교통 (2D 입간판 및 보행선)
    var subwayPinOpts = { stemHeight: 72, sizeScale: 1.5, lightBeam: true, beaconRadius: 18 };
    var metroCoord = data["역지점좌표"];
    var c3dHelper = window.RRTransportHelper;
    var c3dIsProv = c3dHelper ? c3dHelper.isProvincialTransport(data) : false;
    var metroLabel = c3dHelper
      ? c3dHelper.formatNearestNameOnly(data, false)
      : ((data["가까운역이름"] || "지하철역") + "역");
    if (metroCoord && metroCoord[0] && metroCoord[1]) {
      var subPos = toWorldPos(Number(metroCoord[0]), Number(metroCoord[1]));
      if (isWithinVisibleRadius(subPos)) {
        var spin = createLandmarkPin3D(c3dIsProv ? '🚗' : '🚇', metroLabel, getDistanceString(subPos), 0xec4899, '#ec4899', subwayPinOpts);
        spin.position.copy(subPos);
        infraGroups.subway.add(spin);

        var sLine = createConnectingDashline(new THREE.Vector3(complexCenterX, 0, complexCenterZ), subPos, 0xec4899);
        infraGroups.subway.add(sLine);
      }
    } else if (isHeliocity) {
      // 헬리오시티 직결 송파역 (8호선)
      var hSongpaStation = toWorldPos(37.4997, 127.1122);
      if (isWithinVisibleRadius(hSongpaStation)) {
        var sp1 = createLandmarkPin3D('🚇', "송파역 (8호선 직결)", getDistanceString(hSongpaStation), 0xec4899, '#f472b6', subwayPinOpts);
        sp1.position.copy(hSongpaStation);
        infraGroups.subway.add(sp1);
        infraGroups.subway.add(createConnectingDashline(new THREE.Vector3(complexCenterX, 0, complexCenterZ), hSongpaStation, 0xec4899));
      }

      // 가락시장역 (3·8호선 환승)
      var hGarakStation = toWorldPos(37.4925, 127.1182);
      if (isWithinVisibleRadius(hGarakStation)) {
        var sp2 = createLandmarkPin3D('🚇', "가락시장역 (3·8호선 환승)", getDistanceString(hGarakStation), 0xf97316, '#fb923c', subwayPinOpts);
        sp2.position.copy(hGarakStation);
        infraGroups.subway.add(sp2);
      }

      // 석촌역 (8·9호선 급행 환승)
      var hSeokchonStation = toWorldPos(37.5054, 127.1069);
      if (isWithinVisibleRadius(hSeokchonStation)) {
        var sp3 = createLandmarkPin3D('🚇', "석촌역 (9호선 급행 환승)", getDistanceString(hSeokchonStation), 0xeab308, '#facc15', subwayPinOpts);
        sp3.position.copy(hSeokchonStation);
        infraGroups.subway.add(sp3);
      }
    }

    // D-1. 공원 (2D 입간판 + 3D 수목 군락 중심 수집)
    var parkArr = data["공원정보"] || data["대형공원정보"];
    if (parkArr && parkArr.length) {
      parkArr.slice(0, 5).forEach(function (it) {
        if (it[1] && it[1][0] && it[1][1]) {
          var pPos = toWorldPos(Number(it[1][0]), Number(it[1][1]));
          if (isWithinVisibleRadius(pPos)) {
            var pp = createLandmarkPin3D('🌳', it[0], getDistanceString(pPos), 0x10b981, '#34d399');
            pp.position.copy(pPos);
            infraGroups.park.add(pp);
            parkTreeCenters.push({ x: pPos.x, z: pPos.z });
          }
        }
      });
    } else if (isHeliocity) {
      var hTancheon = toWorldPos(37.4948, 127.0988);
      if (isWithinVisibleRadius(hTancheon)) {
        var pp1 = createLandmarkPin3D('🌳', "탄천 수변생태공원", getDistanceString(hTancheon), 0x10b981, '#34d399');
        pp1.position.copy(hTancheon);
        infraGroups.park.add(pp1);
        parkTreeCenters.push({ x: hTancheon.x, z: hTancheon.z });
      }

      var hSeokchonLake = toWorldPos(37.5085, 127.1030);
      if (isWithinVisibleRadius(hSeokchonLake)) {
        var pp2 = createLandmarkPin3D('🌲', "석촌호수 (송파나루공원)", getDistanceString(hSeokchonLake), 0x059669, '#10b981');
        pp2.position.copy(hSeokchonLake);
        infraGroups.park.add(pp2);
        parkTreeCenters.push({ x: hSeokchonLake.x, z: hSeokchonLake.z });
      }
    }

    // D-2. 은행 (2D 입간판)
    var bankArr = data["은행정보"];
    if (bankArr && bankArr.length) {
      bankArr.slice(0, 4).forEach(function (it) {
        if (it[1] && it[1][0] && it[1][1]) {
          var bPos = toWorldPos(Number(it[1][0]), Number(it[1][1]));
          if (isWithinVisibleRadius(bPos)) {
            var bp = createLandmarkPin3D('🏦', it[0], getDistanceString(bPos), 0x2563eb, '#60a5fa');
            bp.position.copy(bPos);
            infraGroups.bank.add(bp);
          }
        }
      });
    } else if (isHeliocity) {
      var hShinhanBank = toWorldPos(37.4991, 127.1115);
      if (isWithinVisibleRadius(hShinhanBank)) {
        var bp1 = createLandmarkPin3D('🏦', "신한은행 헬리오시티점", getDistanceString(hShinhanBank), 0x2563eb, '#60a5fa');
        bp1.position.copy(hShinhanBank);
        infraGroups.bank.add(bp1);
      }
    }

    // E-1. 상권 바닥 폴리곤 구역 (Ground Polygons)
    var marketAreas = data["상권영역"];
    if (marketAreas && marketAreas.length) {
      marketAreas.forEach(function (poly, idx) {
        var mPoly = createGroundPolygonArea(poly, 0xf59e0b, '#f59e0b', null, '상권 밀집구역', null);
        if (mPoly) infraGroups.commercial.add(mPoly);
      });
    } else if (isHeliocity) {
      var hMarketPoly = [
        [37.4920, 127.1130],
        [37.4958, 127.1120],
        [37.4965, 127.1170],
        [37.4930, 127.1190],
        [37.4918, 127.1160]
      ];
      var mPoly1 = createGroundPolygonArea(hMarketPoly, 0xf59e0b, '#f59e0b', null, "가락몰·송파 중심상권", null);
      if (mPoly1) infraGroups.commercial.add(mPoly1);
    }

    // E-2. 학원가 바닥 폴리곤 구역 (Ground Polygons)
    var academyAreas = data["학원가영역_1km"] || data["학원가영역_300m"];
    if (academyAreas && academyAreas.length) {
      academyAreas.forEach(function (poly, idx) {
        var aPoly = createGroundPolygonArea(poly, 0x3b82f6, '#60a5fa', null, '주요 학원가', null);
        if (aPoly) infraGroups.academy.add(aPoly);
      });
    } else if (isHeliocity) {
      var hAcademyPoly = [
        [37.5015, 127.1085],
        [37.5065, 127.1075],
        [37.5072, 127.1135],
        [37.5020, 127.1145]
      ];
      var aPoly1 = createGroundPolygonArea(hAcademyPoly, 0x3b82f6, '#60a5fa', null, "송파·석촌 학원가", null);
      if (aPoly1) infraGroups.academy.add(aPoly1);
    }
  }

  // 초기 주변 입지 3D 오브젝트 빌드
  var parkTreeCenters = [];
  var landscapeTreeData = [];
  var landscapeTreeTrunkInst = null;
  var landscapeTreeCrownInst = null;
  buildSurroundingInfrastructure();

  // --- 8-B2. 하이엔드 단지 전용 조경 대지 패드 (Convex Hull 잔디·보행광장·수경 포인트, DEM 지형 드레이핑) ---
  var complexSitePadMesh = null;
  var complexSitePadMeta = null;

  function computeConvexHull2D(points) {
    if (!points || points.length < 3) return points || [];
    var pts = points.slice().sort(function (a, b) {
      return a.x === b.x ? a.z - b.z : a.x - b.x;
    });
    function cross(o, a, b) {
      return (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
    }
    var lower = [];
    for (var i = 0; i < pts.length; i++) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pts[i]) <= 0) {
        lower.pop();
      }
      lower.push(pts[i]);
    }
    var upper = [];
    for (var j = pts.length - 1; j >= 0; j--) {
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pts[j]) <= 0) {
        upper.pop();
      }
      upper.push(pts[j]);
    }
    upper.pop();
    lower.pop();
    return lower.concat(upper);
  }

  function drapeComplexSitePad() {
    if (!complexSitePadMesh || !complexSitePadMeta || !complexSitePadMesh.geometry) return;
    var posAttr = complexSitePadMesh.geometry.getAttribute('position');
    if (!posAttr) return;
    var isTerrainActive = !!(terrainEnabled && terrainDemState === 'ready');
    var cx = complexSitePadMeta.cx;
    var cz = complexSitePadMeta.cz;
    for (var i = 0; i < posAttr.count; i++) {
      var lx = posAttr.getX(i);
      var ly = posAttr.getY(i);
      // PlaneGeometry rotated -PI/2 around X: local (lx, ly, lz) -> world (cx + lx, 0.12 + lz, cz - ly)
      if (isTerrainActive) {
        var gy = getTerrainY(cx + lx, cz - ly);
        posAttr.setZ(i, gy + 0.36);
      } else {
        posAttr.setZ(i, 0);
      }
    }
    posAttr.needsUpdate = true;
    complexSitePadMesh.geometry.computeVertexNormals();
    complexSitePadMesh.geometry.computeBoundingSphere();
  }

  function buildComplexLandscapeSitePad() {
    if (!primaryBuildingFootprints || !primaryBuildingFootprints.length) return;
    var allPts = [];
    for (var i = 0; i < primaryBuildingFootprints.length; i++) {
      var fp = primaryBuildingFootprints[i];
      if (!fp || !fp.pts) continue;
      for (var j = 0; j < fp.pts.length; j++) {
        allPts.push({ x: fp.pts[j].x, z: -fp.pts[j].y });
      }
    }
    if (allPts.length < 3) return;
    var hull = computeConvexHull2D(allPts);
    if (hull.length < 3) return;

    // 외곽 13m 확장 (단지 조경 경계)
    var expandM = 13.0;
    var padHull = hull.map(function (p) {
      var dx = p.x - complexCenterX;
      var dz = p.z - complexCenterZ;
      var len = Math.hypot(dx, dz) || 1;
      return { x: p.x + (dx / len) * expandM, z: p.z + (dz / len) * expandM };
    });

    var minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    padHull.forEach(function (p) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    });
    var padMargin = 8;
    minX -= padMargin; maxX += padMargin;
    minZ -= padMargin; maxZ += padMargin;
    var spanX = Math.max(40, maxX - minX);
    var spanZ = Math.max(40, maxZ - minZ);
    var cx = (minX + maxX) * 0.5;
    var cz = (minZ + maxZ) * 0.5;

    var texSize = IS_MOBILE_PBR ? 512 : 1024;
    var c = document.createElement('canvas');
    c.width = texSize;
    c.height = texSize;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, texSize, texSize);

    function toCanvasXY(wx, wz) {
      return {
        x: ((wx - minX) / spanX) * texSize,
        y: ((wz - minZ) / spanZ) * texSize
      };
    }

    ctx.save();
    ctx.beginPath();
    padHull.forEach(function (p, idx) {
      var cp = toCanvasXY(p.x, p.z);
      if (idx === 0) ctx.moveTo(cp.x, cp.y);
      else ctx.lineTo(cp.x, cp.y);
    });
    ctx.closePath();
    ctx.clip();

    // 1) 베이스 공원형 세이지 잔디 (하이엔드 조감도 톤)
    var lawnGrad = ctx.createLinearGradient(0, 0, texSize, texSize);
    lawnGrad.addColorStop(0.0, '#9cc47d');
    lawnGrad.addColorStop(0.5, '#8fb970');
    lawnGrad.addColorStop(1.0, '#9ec780');
    ctx.fillStyle = lawnGrad;
    ctx.fillRect(0, 0, texSize, texSize);

    // 미세 잔디 질감
    var lSeed = 91823;
    function lRand() {
      lSeed = (lSeed * 16807) % 2147483647;
      return (lSeed - 1) / 2147483646;
    }
    var patchN = IS_MOBILE_PBR ? 180 : 420;
    for (var pi = 0; pi < patchN; pi++) {
      var px = lRand() * texSize;
      var py = lRand() * texSize;
      var pr = 4 + lRand() * 18;
      ctx.fillStyle = lRand() > 0.5 ? 'rgba(122,168,94,0.20)' : 'rgba(182,214,148,0.18)';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2) 단지 중앙 석재 보행 산책로 & 순환 동선 (밝은 트래버틴 석재)
    var cCenter = toCanvasXY(complexCenterX, complexCenterZ);
    ctx.strokeStyle = '#e5e2d9';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(10, texSize * 0.028);
    ctx.beginPath();
    ctx.moveTo(texSize * 0.14, texSize * 0.52);
    ctx.quadraticCurveTo(cCenter.x, cCenter.y - texSize * 0.08, texSize * 0.86, texSize * 0.48);
    ctx.stroke();

    ctx.lineWidth = Math.max(8, texSize * 0.022);
    ctx.beginPath();
    ctx.moveTo(texSize * 0.48, texSize * 0.14);
    ctx.quadraticCurveTo(cCenter.x + texSize * 0.06, cCenter.y, texSize * 0.52, texSize * 0.86);
    ctx.stroke();

    // 중앙 소광장 원형 석재 데크
    ctx.fillStyle = '#e8e5dc';
    ctx.beginPath();
    ctx.arc(cCenter.x, cCenter.y, texSize * 0.055, 0, Math.PI * 2);
    ctx.fill();

    // 3) 포인트 수경시설(거울 연못 1개, 건물과 겹치지 않는 중심 부근)
    if (isPointClearOfPrimaryBuildings(complexCenterX + 10, complexCenterZ + 6, 4.5)) {
      var wp = toCanvasXY(complexCenterX + 10, complexCenterZ + 6);
      ctx.fillStyle = '#6db6cf';
      ctx.strokeStyle = '#e5e2d9';
      ctx.lineWidth = Math.max(3, texSize * 0.006);
      ctx.beginPath();
      ctx.ellipse(wp.x, wp.y, texSize * 0.032, texSize * 0.018, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 4) 단지 외곽 깔끔한 화강석 보행 경계석
    ctx.strokeStyle = '#dcd9d0';
    ctx.lineWidth = Math.max(10, texSize * 0.024);
    ctx.beginPath();
    padHull.forEach(function (p, idx) {
      var cp = toCanvasXY(p.x, p.z);
      if (idx === 0) ctx.moveTo(cp.x, cp.y);
      else ctx.lineTo(cp.x, cp.y);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    var padTex = new THREE.CanvasTexture(c);
    padTex.encoding = THREE.sRGBEncoding;
    padTex.anisotropy = MAX_ANISO;
    padTex.needsUpdate = true;

    var gridSegs = IS_MOBILE_PBR ? 20 : 28;
    var padGeom = new THREE.PlaneGeometry(spanX, spanZ, gridSegs, gridSegs);
    var padMat = new THREE.MeshStandardMaterial({
      map: padTex,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.14,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });

    complexSitePadMesh = new THREE.Mesh(padGeom, padMat);
    complexSitePadMesh.rotation.x = -Math.PI / 2;
    complexSitePadMesh.position.set(cx, 0.12, cz);
    complexSitePadMesh.receiveShadow = true;
    complexSitePadMesh.renderOrder = 1;
    complexSitePadMeta = { cx: cx, cz: cz };

    if (terrainEnabled && terrainDemState === 'ready') {
      drapeComplexSitePad();
    }
    scene.add(complexSitePadMesh);
  }

  // --- 8-C. 포토리얼 단지 조경 & 공원 3D 수목 (InstancedMesh 2 Draw Calls) ---
  function buildMergedTreeCrownGeometry() {
    // 3개의 유기적 다면체 엽관(Lobe)을 1개 BufferGeometry로 병합 + 상하 버텍스 AO 음영
    var lobes = [
      { r: 1.85, x: 0.0, y: 4.1, z: 0.0, sx: 1.05, sy: 0.92, sz: 1.05 },
      { r: 1.38, x: 0.95, y: 3.45, z: 0.55, sx: 1.0, sy: 0.85, sz: 1.0 },
      { r: 1.28, x: -0.85, y: 3.55, z: -0.50, sx: 1.0, sy: 0.88, sz: 1.0 }
    ];
    var posArr = [];
    var normArr = [];
    var colArr = [];
    lobes.forEach(function (lb) {
      var g = new THREE.IcosahedronGeometry(lb.r, 1);
      var nonIdx = g.index ? g.toNonIndexed() : g;
      nonIdx.computeVertexNormals();
      var p = nonIdx.attributes.position;
      var n = nonIdx.attributes.normal;
      for (var i = 0; i < p.count; i++) {
        var vx = p.getX(i) * lb.sx + lb.x;
        var vy = p.getY(i) * lb.sy + lb.y;
        var vz = p.getZ(i) * lb.sz + lb.z;
        posArr.push(vx, vy, vz);
        normArr.push(n.getX(i), n.getY(i), n.getZ(i));
        // 수관 하단은 어둡게(0.66), 상단 햇빛 면은 화사하게(1.12)
        var ao = Math.max(0.64, Math.min(1.12, 0.66 + ((vy - 2.2) / 3.6) * 0.46));
        colArr.push(ao, ao, ao);
      }
      if (nonIdx !== g) nonIdx.dispose();
      g.dispose();
    });
    var merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    merged.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
    merged.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
    return merged;
  }

  function isPointClearOfPrimaryBuildings(wx, wz, padM) {
    var lx = wx;
    var ly = -wz;
    for (var i = 0; i < primaryBuildingFootprints.length; i++) {
      var fp = primaryBuildingFootprints[i];
      if (lx < fp.minX - padM || lx > fp.maxX + padM || ly < fp.minY - padM || ly > fp.maxY + padM) {
        continue;
      }
      if (isPointInPolygon2D(lx, ly, fp.pts)) return false;
      // 4방향 패딩 체크로 건물 벽면 밀착 침투 방지
      if (
        isPointInPolygon2D(lx + padM, ly, fp.pts) ||
        isPointInPolygon2D(lx - padM, ly, fp.pts) ||
        isPointInPolygon2D(lx, ly + padM, fp.pts) ||
        isPointInPolygon2D(lx, ly - padM, fp.pts)
      ) {
        return false;
      }
    }
    return true;
  }

  function updateLandscapeTreesTerrain() {
    if (!landscapeTreeTrunkInst || !landscapeTreeCrownInst || !landscapeTreeData.length) return;
    var dummy = new THREE.Object3D();
    var isTerrainActive = !!(terrainEnabled && terrainDemState === 'ready');
    for (var i = 0; i < landscapeTreeData.length; i++) {
      var td = landscapeTreeData[i];
      var gy = isTerrainActive ? getTerrainY(td.x, td.z) : 0;
      dummy.position.set(td.x, gy - 0.15, td.z);
      dummy.rotation.set(0, td.rotY, 0);
      dummy.scale.set(td.scale, td.scale * td.scaleY, td.scale);
      dummy.updateMatrix();
      landscapeTreeTrunkInst.setMatrixAt(i, dummy.matrix);
      landscapeTreeCrownInst.setMatrixAt(i, dummy.matrix);
    }
    landscapeTreeTrunkInst.instanceMatrix.needsUpdate = true;
    landscapeTreeCrownInst.instanceMatrix.needsUpdate = true;
  }

  function buildPhotorealLandscapeTrees() {
    if (!isFinite(complexMinX) || !isFinite(complexMaxX)) return;
    var seed = 82431;
    function tRand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }

    var targetComplexTrees = IS_MOBILE_PBR ? 85 : 170;
    var maxParkTrees = IS_MOBILE_PBR ? 55 : 110;
    var pad = 28;
    var spanX = Math.max(80, (complexMaxX - complexMinX) + pad * 2);
    var spanZ = Math.max(80, (complexMaxZ - complexMinZ) + pad * 2);
    var minX = complexMinX - pad;
    var minZ = complexMinZ - pad;

    function isFarEnoughFromOtherTrees(x, z, minDistSq) {
      for (var k = 0; k < landscapeTreeData.length; k++) {
        var dx = landscapeTreeData[k].x - x;
        var dz = landscapeTreeData[k].z - z;
        if (dx * dx + dz * dz < minDistSq) return false;
      }
      return true;
    }

    // 1) 단지 내부 조경 및 외곽 가로수 군락 배치
    var attempts = 0;
    while (landscapeTreeData.length < targetComplexTrees && attempts < targetComplexTrees * 14) {
      attempts++;
      var cx = minX + tRand() * spanX;
      var cz = minZ + tRand() * spanZ;
      if (!isPointClearOfPrimaryBuildings(cx, cz, 5.2)) continue;
      if (!isFarEnoughFromOtherTrees(cx, cz, 32)) continue;

      // 자연스러운 군락(1~3그루) 형성
      var clusterN = 1 + Math.floor(tRand() * 3);
      for (var ci = 0; ci < clusterN && landscapeTreeData.length < targetComplexTrees; ci++) {
        var tx = ci === 0 ? cx : cx + (tRand() - 0.5) * 14;
        var tz = ci === 0 ? cz : cz + (tRand() - 0.5) * 14;
        if (ci > 0 && (!isPointClearOfPrimaryBuildings(tx, tz, 4.8) || !isFarEnoughFromOtherTrees(tx, tz, 20))) continue;
        landscapeTreeData.push({
          x: tx,
          z: tz,
          scale: 0.78 + tRand() * 0.62,
          scaleY: 0.88 + tRand() * 0.30,
          rotY: tRand() * Math.PI * 2,
          toneIdx: Math.floor(tRand() * 5)
        });
      }
    }

    // 2) 주변 공원 수목 군락 배치
    var parkAdded = 0;
    for (var pi = 0; pi < parkTreeCenters.length && parkAdded < maxParkTrees; pi++) {
      var pc = parkTreeCenters[pi];
      var perPark = Math.min(18, Math.ceil(maxParkTrees / Math.max(1, parkTreeCenters.length)));
      for (var pti = 0; pti < perPark * 3 && parkAdded < maxParkTrees; pti++) {
        var ang = tRand() * Math.PI * 2;
        var rad = 6 + Math.sqrt(tRand()) * 36;
        var px = pc.x + Math.cos(ang) * rad;
        var pz = pc.z + Math.sin(ang) * rad;
        if (px * px + pz * pz > (groundRadius - 40) * (groundRadius - 40)) continue;
        if (!isPointClearOfPrimaryBuildings(px, pz, 6.0)) continue;
        if (!isFarEnoughFromOtherTrees(px, pz, 26)) continue;
        landscapeTreeData.push({
          x: px,
          z: pz,
          scale: 0.92 + tRand() * 0.78,
          scaleY: 0.90 + tRand() * 0.32,
          rotY: tRand() * Math.PI * 2,
          toneIdx: Math.floor(tRand() * 5)
        });
        parkAdded++;
      }
    }

    if (!landscapeTreeData.length) return;

    var trunkGeom = new THREE.CylinderGeometry(0.18, 0.34, 2.9, 6);
    trunkGeom.translate(0, 1.45, 0);
    var trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c4433,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.18
    });

    var crownGeom = buildMergedTreeCrownGeometry();
    var crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.22
    });

    var count = landscapeTreeData.length;
    landscapeTreeTrunkInst = new THREE.InstancedMesh(trunkGeom, trunkMat, count);
    landscapeTreeCrownInst = new THREE.InstancedMesh(crownGeom, crownMat, count);
    landscapeTreeTrunkInst.castShadow = true;
    landscapeTreeTrunkInst.receiveShadow = true;
    landscapeTreeCrownInst.castShadow = true;
    landscapeTreeCrownInst.receiveShadow = true;

    // 한국 조경수 자연 녹음 + 봄 벚꽃 포인트 팔레트 (느티나무·소나무·단풍·벚꽃)
    var foliagePalette = [
      new THREE.Color(0x4b7d42),
      new THREE.Color(0x3a693f),
      new THREE.Color(0x5c8d4a),
      new THREE.Color(0x6b9852),
      new THREE.Color(0x4f7846)
    ];
    var blossomColors = [
      new THREE.Color(0xf2c2cd),
      new THREE.Color(0xf8dce3)
    ];
    for (var ti = 0; ti < count; ti++) {
      // 단지 내부 수목 중 약 14%에 화사한 벚꽃 포인트 배치
      var isComplexTree = ti < targetComplexTrees;
      if (isComplexTree && (ti % 7 === 2)) {
        landscapeTreeCrownInst.setColorAt(ti, blossomColors[ti % blossomColors.length]);
      } else {
        landscapeTreeCrownInst.setColorAt(ti, foliagePalette[landscapeTreeData[ti].toneIdx % foliagePalette.length]);
      }
    }
    if (landscapeTreeCrownInst.instanceColor) {
      landscapeTreeCrownInst.instanceColor.needsUpdate = true;
    }

    updateLandscapeTreesTerrain();
    scene.add(landscapeTreeTrunkInst);
    scene.add(landscapeTreeCrownInst);
  }

  buildComplexLandscapeSitePad();
  buildPhotorealLandscapeTrees();

  // --- 9. Raycaster & Interactive Hover/Tooltip ---
  var raycaster = new THREE.Raycaster();
  var mouse = new THREE.Vector2(-999, -999);
  var hoveredFloor = null;
  var activeFocusedDong = 'all';
  var dimColor = new THREE.Color(0xb0b8c4);

  var tooltip = document.getElementById('complex3d_tooltip');
  var ttDong = document.getElementById('complex3d_tt_dong');
  var ttFloor = document.getElementById('complex3d_tt_floor');

  function onMouseMove(event) {
    var rect = container.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    if (tooltip) {
      tooltip.style.left = (event.clientX + 14) + 'px';
      tooltip.style.top = (event.clientY + 14) + 'px';
    }
  }
  container.addEventListener('mousemove', onMouseMove);

  function checkHover() {
    if (window.__COMPLEX3D_DISABLE_PICK) {
      if (tooltip) tooltip.style.display = 'none';
      return;
    }
    // ★ 창밖 조망 모드에서는 다른 동/층 호버, 롤오버, 툴팁 일체 차단 ★
    if (isPOVMode && currentPOVSubMode === 'outward') {
      if (hoveredFloor) {
        if (hoveredFloor !== activePOVFloor) {
          restoreUnitVisualState(hoveredFloor);
        }
        hoveredFloor = null;
      }
      if (tooltip) tooltip.style.display = 'none';
      if (container) container.style.cursor = isDraggingPOVLook ? 'grabbing' : 'grab';
      return;
    }

    raycaster.setFromCamera(mouse, camera);
    // 2) 특정 동 포커스 시 다른 동들은 마우스 액션 차단: 포커스된 동의 층만 후보로 추출
    var candidateFloors = interactiveFloors;
    if (activeFocusedDong && activeFocusedDong !== 'all') {
      candidateFloors = interactiveFloors.filter(function (m) {
        return m.userData.dong === activeFocusedDong;
      });
    }
    var intersects = raycaster.intersectObjects(candidateFloors);

    if (intersects.length > 0) {
      var hit = intersects[0].object;
      if (hoveredFloor !== hit) {
        if (hoveredFloor && hoveredFloor !== activePOVFloor) {
          restoreUnitVisualState(hoveredFloor);
        }
        hoveredFloor = hit;
        // 호버 시 황금빛 햇살 하이라이트 발광
        hoveredFloor.material = [aptHoverMat, aptHoverMat];

        if (tooltip && ttDong && ttFloor) {
          var u = hit.userData;
          ttDong.innerText = u.dongName + ' (' + u.totalFloors + '층 중)';
          var lineSuffix = u.hoName ? ' · ' + u.hoName : (u.lineDesc ? ' · ' + u.lineDesc : '');
          ttFloor.innerText = u.floor + '층 (' + u.bandLabel + ')' + lineSuffix;
          tooltip.style.display = 'block';
        }
      }
    } else {
      if (hoveredFloor) {
        if (hoveredFloor !== activePOVFloor) {
          restoreUnitVisualState(hoveredFloor);
        }
        hoveredFloor = null;
        if (tooltip) tooltip.style.display = 'none';
      }
    }
  }

  // =========================================================================
  // ★ [기능 2] 세대 조망권 뷰 (Floor POV) & 일조 시뮬레이션 시스템 ★
  // 특정 층 클릭 시 해당 층의 눈높이(1.6m) 창가/발코니로 1인칭 이동하여 전방 조망 조망
  // =========================================================================
  var isPOVMode = false;
  var previousCameraState = null;
  var activePOVFloor = null;
  var currentPOVSubMode = 'focus';
  var currentPOVFOV = 85; // 기본 화각: 85도 (기존 90도에서 5도 낮춤, UI 옵션으로 75~95도 선택 가능)
  var prevRadiusRingsVisible = true;
  var balconyEyePos = new THREE.Vector3();
  var povYaw = 0;   // 창문 정면(남향 +Z) 기준 좌우 시선 회전각 (rad)
  var povPitch = -0.04; // 상하 시선 회전각 (rad)
  var isDraggingPOVLook = false;
  var wasInPOVOutward = false;
  var prevNeighborVisible = false;
  var hiddenOutwardDongItems = [];

  function restoreOutwardHiddenDong() {
    if (!hiddenOutwardDongItems.length) return;
    for (var i = 0; i < hiddenOutwardDongItems.length; i++) {
      var item = hiddenOutwardDongItems[i];
      if (item && item.obj) {
        if (item.obj.userData && item.obj.userData.isFoundationSkirt) {
          item.obj.visible = !!(terrainEnabled && terrainDemState === 'ready');
        } else {
          item.obj.visible = item.prevVisible;
        }
      }
    }
    hiddenOutwardDongItems = [];
  }

  function hideOutwardSelectedDong(targetDong) {
    restoreOutwardHiddenDong();
    if (!targetDong) return;
    var seen = new Set();
    function hideObj(obj) {
      if (!obj || seen.has(obj)) return;
      seen.add(obj);
      hiddenOutwardDongItems.push({ obj: obj, prevVisible: obj.visible });
      obj.visible = false;
    }
    if (dongMeshes && dongMeshes[targetDong]) {
      dongMeshes[targetDong].forEach(function (m) {
        hideObj(m);
        if (m && m.userData && m.userData.edgeLine) hideObj(m.userData.edgeLine);
      });
    }
    if (rooftopDetailMeshes && rooftopDetailMeshes.length) {
      rooftopDetailMeshes.forEach(function (rm) {
        if (rm && rm.userData && rm.userData.dong === targetDong) hideObj(rm);
      });
    }
    if (foundationSkirtMeshes && foundationSkirtMeshes.length) {
      foundationSkirtMeshes.forEach(function (sm) {
        if (sm && sm.userData && sm.userData.dong === targetDong) hideObj(sm);
      });
    }
  }
  var povCameraTransitionId = null;
  var cameraAnimationFrames = {};
  var cameraAnimationSerial = 0;
  var isCameraAnimating = false;

  // 발코니 세대 좌/우 호수 이동 관리 시스템
  var currentFloorUnits = [];
  var currentBalconyUnitIdx = 0;
  var balconyShiftAnimId = null;

  function getFloorUnits(dong, floor) {
    var units = [];
    interactiveFloors.forEach(function (m) {
      if (m.userData && m.userData.dong === dong && m.userData.floor === floor) {
        units.push(m);
      }
    });
    // 호수 순서대로 정렬 (lineNum 오름차순: 1호, 2호, 3호, 4호...)
    units.sort(function (a, b) {
      return (a.userData.lineNum || 0) - (b.userData.lineNum || 0);
    });
    return units;
  }

  var UNIT_ORIENTATIONS = {
    W:  { key: 'W',  label: '서향',   directionIndex: 6, normalX: -1,             normalZ: 0,              yaw: -Math.PI / 2 },
    SW: { key: 'SW', label: '남서향', directionIndex: 5, normalX: -Math.SQRT1_2, normalZ: Math.SQRT1_2,  yaw: -Math.PI / 4 },
    S:  { key: 'S',  label: '남향',   directionIndex: 4, normalX: 0,              normalZ: 1,              yaw: 0 },
    SE: { key: 'SE', label: '남동향', directionIndex: 3, normalX: Math.SQRT1_2,  normalZ: Math.SQRT1_2,  yaw: Math.PI / 4 },
    E:  { key: 'E',  label: '동향',   directionIndex: 2, normalX: 1,              normalZ: 0,              yaw: Math.PI / 2 },
    NE: { key: 'NE', label: '북동향', directionIndex: 1, normalX: Math.SQRT1_2,  normalZ: -Math.SQRT1_2, yaw: 3 * Math.PI / 4 },
    N:  { key: 'N',  label: '북향',   directionIndex: 0, normalX: 0,              normalZ: -1,             yaw: Math.PI },
    NW: { key: 'NW', label: '북서향', directionIndex: 7, normalX: -Math.SQRT1_2, normalZ: -Math.SQRT1_2, yaw: -3 * Math.PI / 4 }
  };

  function getDefaultUnitOrientationKey(unitMesh) {
    if (!unitMesh) return 'S';
    unitMesh.updateMatrixWorld(true);
    var unitBox = new THREE.Box3().setFromObject(unitMesh);
    var ewSpan = Math.max(0.5, (isFinite(unitBox.max.x) && isFinite(unitBox.min.x)) ? (unitBox.max.x - unitBox.min.x) : 2);
    var nsSpan = Math.max(0.5, (isFinite(unitBox.max.z) && isFinite(unitBox.min.z)) ? (unitBox.max.z - unitBox.min.z) : 2);
    var userData = unitMesh.userData || {};
    var bFp = userData.directSunlightBuildingFootprint;
    if (Array.isArray(bFp) && bFp.length >= 3) {
      var bMinX = Infinity, bMaxX = -Infinity, bMinZ = Infinity, bMaxZ = -Infinity;
      for (var bi = 0; bi < bFp.length; bi++) {
        if (bFp[bi].x < bMinX) bMinX = bFp[bi].x;
        if (bFp[bi].x > bMaxX) bMaxX = bFp[bi].x;
        if (bFp[bi].z < bMinZ) bMinZ = bFp[bi].z;
        if (bFp[bi].z > bMaxZ) bMaxZ = bFp[bi].z;
      }
      if (isFinite(bMinX) && isFinite(bMaxX) && isFinite(bMinZ) && isFinite(bMaxZ)) {
        ewSpan = Math.max(0.5, bMaxX - bMinX);
        nsSpan = Math.max(0.5, bMaxZ - bMinZ);
      }
    } else if (userData.dongKey && dongBBoxes[userData.dongKey]) {
      ewSpan = Math.max(0.5, dongBBoxes[userData.dongKey].spanX || ewSpan);
      nsSpan = Math.max(0.5, dongBBoxes[userData.dongKey].spanZ || nsSpan);
    }
    return nsSpan > ewSpan ? 'E' : 'S';
  }

  function getEffectiveUnitOrientation(unitMesh) {
    var userData = (unitMesh && unitMesh.userData) || {};
    var defaultKey = getDefaultUnitOrientationKey(unitMesh);
    var manualKey = userData.manualOrientationKey;
    var activeKey = (manualKey && UNIT_ORIENTATIONS[manualKey]) ? manualKey : defaultKey;
    var spec = UNIT_ORIENTATIONS[activeKey] || UNIT_ORIENTATIONS.S;
    return {
      key: spec.key,
      label: spec.label,
      defaultKey: defaultKey,
      isManual: Boolean(manualKey && UNIT_ORIENTATIONS[manualKey]),
      directionIndex: spec.directionIndex,
      normalX: spec.normalX,
      normalZ: spec.normalZ,
      yaw: spec.yaw
    };
  }

  function getBalconyEyePosition(unitMesh) {
    unitMesh.updateMatrixWorld(true);
    var unitBox = new THREE.Box3().setFromObject(unitMesh);
    var orientation = getEffectiveUnitOrientation(unitMesh);
    var geometryPosition = unitMesh.geometry && unitMesh.geometry.attributes && unitMesh.geometry.attributes.position;
    var eyeY = unitMesh.position.y + 1.6;
    var centerX = (unitBox.min.x + unitBox.max.x) / 2;
    var centerZ = (unitBox.min.z + unitBox.max.z) / 2;
    var spanX = Math.max(0.5, unitBox.max.x - unitBox.min.x);
    var spanZ = Math.max(0.5, unitBox.max.z - unitBox.min.z);
    var nx = orientation.normalX;
    var nz = orientation.normalZ;

    if (geometryPosition && geometryPosition.count > 0) {
      var vertex = new THREE.Vector3();
      var maxProj = -Infinity;
      for (var i = 0; i < geometryPosition.count; i++) {
        vertex.set(
          geometryPosition.getX(i),
          geometryPosition.getY(i),
          geometryPosition.getZ(i)
        ).applyMatrix4(unitMesh.matrixWorld);
        var proj = vertex.x * nx + vertex.z * nz;
        if (proj > maxProj) maxProj = proj;
      }

      if (isFinite(maxProj)) {
        var directionalSpan = Math.abs(nx) * spanX + Math.abs(nz) * spanZ;
        var tol = Math.max(0.12, directionalSpan * 0.03);
        var sumX = 0;
        var sumZ = 0;
        var count = 0;
        for (var j = 0; j < geometryPosition.count; j++) {
          vertex.set(
            geometryPosition.getX(j),
            geometryPosition.getY(j),
            geometryPosition.getZ(j)
          ).applyMatrix4(unitMesh.matrixWorld);
          var p = vertex.x * nx + vertex.z * nz;
          if (p >= maxProj - tol) {
            sumX += vertex.x;
            sumZ += vertex.z;
            count++;
          }
        }
        if (count > 0) {
          var edgeX = sumX / count;
          var edgeZ = sumZ / count;
          var inset = Math.min(0.45, Math.max(0.15, directionalSpan * 0.15));
          return new THREE.Vector3(edgeX - nx * inset, eyeY, edgeZ - nz * inset);
        }
      }
    }

    var fallbackInsetX = Math.min(0.45, spanX * 0.25);
    var fallbackInsetZ = Math.min(0.45, spanZ * 0.25);
    return new THREE.Vector3(
      centerX + nx * Math.max(0, spanX * 0.5 - fallbackInsetX),
      eyeY,
      centerZ + nz * Math.max(0, spanZ * 0.5 - fallbackInsetZ)
    );
  }

  var directSunlightRaycaster = new THREE.Raycaster();

  var directSunlightDirectionNames = ['북향', '북동향', '동향', '남동향', '남향', '남서향', '서향', '북서향'];
  var excludedDirectSunlightDirections = { 0: true, 1: true, 7: true };

  function isPointInSunlightFootprint(x, z, polygon) {
    var inside = false;
    for (var i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      var first = polygon[i];
      var second = polygon[j];
      var crosses = ((first.z > z) !== (second.z > z)) &&
        (x < (second.x - first.x) * (z - first.z) / ((second.z - first.z) || 1e-9) + first.x);
      if (crosses) inside = !inside;
    }
    return inside;
  }

  function getDirectSunlightFacade(unitMesh) {
    var userData = unitMesh && unitMesh.userData;
    if (!userData) return { status: 'unknown', directionLabel: '방향 미확인' };
    var orientation = getEffectiveUnitOrientation(unitMesh);
    if (userData.directSunlightFacade && userData.directSunlightFacade.orientationKey === orientation.key) {
      return userData.directSunlightFacade;
    }

    unitMesh.updateMatrixWorld(true);
    var unitBox = new THREE.Box3().setFromObject(unitMesh);
    var minX = isFinite(unitBox.min.x) ? unitBox.min.x : -1;
    var maxX = isFinite(unitBox.max.x) ? unitBox.max.x : 1;
    var minZ = isFinite(unitBox.min.z) ? unitBox.min.z : -1;
    var maxZ = isFinite(unitBox.max.z) ? unitBox.max.z : 1;
    var midX = (minX + maxX) / 2;
    var midZ = (minZ + maxZ) / 2;
    var spanX = Math.max(0.5, maxX - minX);
    var spanZ = Math.max(0.5, maxZ - minZ);

    var segments;
    if (orientation.key === 'E') {
      segments = [{
        start: { x: maxX, z: minZ },
        end: { x: maxX, z: maxZ },
        length: spanZ,
        normalX: orientation.normalX,
        normalZ: orientation.normalZ
      }];
    } else if (orientation.key === 'W') {
      segments = [{
        start: { x: minX, z: minZ },
        end: { x: minX, z: maxZ },
        length: spanZ,
        normalX: orientation.normalX,
        normalZ: orientation.normalZ
      }];
    } else if (orientation.key === 'SE') {
      segments = [
        {
          start: { x: midX, z: maxZ },
          end: { x: maxX, z: maxZ },
          length: spanX * 0.5,
          normalX: orientation.normalX,
          normalZ: orientation.normalZ
        },
        {
          start: { x: maxX, z: maxZ },
          end: { x: maxX, z: midZ },
          length: spanZ * 0.5,
          normalX: orientation.normalX,
          normalZ: orientation.normalZ
        }
      ];
    } else if (orientation.key === 'SW') {
      segments = [
        {
          start: { x: minX, z: midZ },
          end: { x: minX, z: maxZ },
          length: spanZ * 0.5,
          normalX: orientation.normalX,
          normalZ: orientation.normalZ
        },
        {
          start: { x: minX, z: maxZ },
          end: { x: midX, z: maxZ },
          length: spanX * 0.5,
          normalX: orientation.normalX,
          normalZ: orientation.normalZ
        }
      ];
    } else if (orientation.key === 'NE') {
      segments = [
        {
          start: { x: midX, z: minZ },
          end: { x: maxX, z: minZ },
          length: spanX * 0.5,
          normalX: orientation.normalX,
          normalZ: orientation.normalZ
        },
        {
          start: { x: maxX, z: minZ },
          end: { x: maxX, z: midZ },
          length: spanZ * 0.5,
          normalX: orientation.normalX,
          normalZ: orientation.normalZ
        }
      ];
    } else if (orientation.key === 'N') {
      segments = [{
        start: { x: minX, z: minZ },
        end: { x: maxX, z: minZ },
        length: spanX,
        normalX: orientation.normalX,
        normalZ: orientation.normalZ
      }];
    } else if (orientation.key === 'NW') {
      segments = [
        {
          start: { x: minX, z: midZ },
          end: { x: minX, z: minZ },
          length: spanZ * 0.5,
          normalX: orientation.normalX,
          normalZ: orientation.normalZ
        },
        {
          start: { x: minX, z: minZ },
          end: { x: midX, z: minZ },
          length: spanX * 0.5,
          normalX: orientation.normalX,
          normalZ: orientation.normalZ
        }
      ];
    } else {
      segments = [{
        start: { x: minX, z: maxZ },
        end: { x: maxX, z: maxZ },
        length: spanX,
        normalX: orientation.normalX,
        normalZ: orientation.normalZ
      }];
    }

    var result = {
      status: 'eligible',
      orientationKey: orientation.key,
      directionIndex: orientation.directionIndex,
      directionLabel: orientation.label,
      segments: segments
    };
    userData.directSunlightFacade = result;
    return result;
  }

  function isMeshActiveSunlightOccluder(object) {
    var node = object;
    while (node) {
      if (node === neighborGroup && !node.visible) return false;
      node = node.parent;
    }
    return true;
  }

  function getDirectSunlightOccluders() {
    if (directSunlightOccluderMeshes) return directSunlightOccluderMeshes;
    directSunlightOccluderMeshes = [];
    scene.traverse(function (object) {
      if (object.isMesh && object.castShadow && isMeshActiveSunlightOccluder(object)) {
        directSunlightOccluderMeshes.push(object);
      }
    });
    return directSunlightOccluderMeshes;
  }

  function invalidateDirectSunlight(recompute) {
    directSunlightOccluderMeshes = null;
    directSunTimelineCacheKey = null;
    directSunTimelineCacheValues = null;
    directSunTimelinePendingKey = null;
    directSunTimelineRequestId++;
    if (recompute && isPOVMode && activePOVFloor) {
      updateDirectSunlightIndex();
    }
  }

  function calculateDirectSunlightIndex(unitMesh, direction, nightMode) {
    var sampleCount = 49;
    var rayDirection = direction || sunUnitDir;
    var isNight = typeof nightMode === 'boolean' ? nightMode : isNightMode;
    var facade = getDirectSunlightFacade(unitMesh);
    var baseResult = {
      exposedCount: 0,
      sampleCount: sampleCount,
      isNightMode: isNight,
      direction: facade.directionLabel,
      status: facade.status
    };
    if (!unitMesh || !unitMesh.geometry || facade.status !== 'eligible') {
      baseResult.value = null;
      return baseResult;
    }

    var sampleOrigins = unitMesh.userData.directSunlightSampleOrigins;
    if (!sampleOrigins) {
      unitMesh.updateMatrixWorld(true);
      var unitBox = new THREE.Box3().setFromObject(unitMesh);
      var height = unitBox.max.y - unitBox.min.y;
      var totalFacadeLength = facade.segments.reduce(function (sum, segment) { return sum + segment.length; }, 0);
      if (height <= 0 || totalFacadeLength <= 0) {
        baseResult.value = null;
        baseResult.status = 'unknown';
        baseResult.direction = '방향 미확인';
        return baseResult;
      }

      sampleOrigins = [];
      var sampleNormals = [];
      var yFractions = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];
      for (var xi = 0; xi < 7; xi++) {
        var targetDistance = totalFacadeLength * (xi + 0.5) / 7;
        var segment = facade.segments[facade.segments.length - 1];
        var segmentStartDistance = 0;
        for (var segmentIndex = 0; segmentIndex < facade.segments.length; segmentIndex++) {
          var candidate = facade.segments[segmentIndex];
          if (targetDistance <= segmentStartDistance + candidate.length) {
            segment = candidate;
            break;
          }
          segmentStartDistance += candidate.length;
        }
        var segmentFraction = Math.max(0, Math.min(1, (targetDistance - segmentStartDistance) / segment.length));
        var sampleX = segment.start.x + (segment.end.x - segment.start.x) * segmentFraction + segment.normalX * 0.15;
        var sampleZ = segment.start.z + (segment.end.z - segment.start.z) * segmentFraction + segment.normalZ * 0.15;
        for (var yi = 0; yi < yFractions.length; yi++) {
          sampleOrigins.push(new THREE.Vector3(
            sampleX,
            unitBox.min.y + height * yFractions[yi],
            sampleZ
          ));
          sampleNormals.push(new THREE.Vector2(segment.normalX, segment.normalZ));
        }
      }
      unitMesh.userData.directSunlightSampleOrigins = sampleOrigins;
      unitMesh.userData.directSunlightSampleNormals = sampleNormals;
    }

    if (isNight || rayDirection.y <= 0.01) {
      baseResult.value = 0;
      return baseResult;
    }
    var occluders = getDirectSunlightOccluders();
    var exposedCount = 0;
    var sampleNormals = unitMesh.userData.directSunlightSampleNormals || [];
    directSunlightRaycaster.near = 0.01;
    directSunlightRaycaster.far = 3000;

    for (var sampleIndex = 0; sampleIndex < sampleOrigins.length; sampleIndex++) {
      var sampleNormal = sampleNormals[sampleIndex];
      if (!sampleNormal || rayDirection.x * sampleNormal.x + rayDirection.z * sampleNormal.y <= 0.01) continue;
      directSunlightRaycaster.set(sampleOrigins[sampleIndex], rayDirection);
      var intersections = directSunlightRaycaster.intersectObjects(occluders, false);
      var isBlocked = intersections.some(function (hit) {
        return hit.object !== unitMesh && hit.distance > 0.02;
      });
      if (!isBlocked) exposedCount++;
    }

    return {
      value: Math.round(exposedCount / sampleCount * 100),
      exposedCount: exposedCount,
      sampleCount: sampleCount,
      isNightMode: isNight,
      direction: facade.directionLabel,
      status: facade.status
    };
  }

  var directSunTimelineRequestId = 0;
  var directSunTimelinePendingKey = null;
  var directSunTimelineCacheKey = null;
  var directSunTimelineCacheValues = null;

  function updateDirectSunlightTimeline(unitMesh) {
    if (!isPOVMode || !unitMesh || !unitMesh.geometry) return;
    var facade = getDirectSunlightFacade(unitMesh);
    var cacheKey = unitMesh.uuid + ':' + currentSeason + ':' + (facade.orientationKey || 'auto');
    if (facade.status !== 'eligible') {
      directSunTimelineRequestId++;
      directSunTimelinePendingKey = null;
      if (typeof window.onComplex3dSunlightTimelineUpdate === 'function') {
        window.onComplex3dSunlightTimelineUpdate({
          status: 'unavailable',
          key: cacheKey,
          reason: facade.status === 'excluded' ? '북향 계열은 직달일조 계산에서 제외됩니다.' : '세대 방향을 신뢰성 있게 추정할 수 없어 시간별 계산을 생략합니다.'
        });
      }
      return;
    }
    if (directSunTimelineCacheKey === cacheKey && directSunTimelineCacheValues) {
      if (directSunTimelinePendingKey && directSunTimelinePendingKey !== cacheKey) {
        directSunTimelineRequestId++;
        directSunTimelinePendingKey = null;
      }
      if (typeof window.onComplex3dSunlightTimelineUpdate === 'function') {
        window.onComplex3dSunlightTimelineUpdate({ status: 'complete', key: cacheKey, values: directSunTimelineCacheValues });
      }
      return;
    }
    if (directSunTimelinePendingKey === cacheKey) return;

    directSunTimelinePendingKey = cacheKey;
    var requestId = ++directSunTimelineRequestId;
    var season = currentSeason;
    var values = [];
    var intervalCount = 48;
    if (typeof window.onComplex3dSunlightTimelineUpdate === 'function') {
      window.onComplex3dSunlightTimelineUpdate({ status: 'start' });
    }

    function calculateNextInterval(index) {
      if (requestId !== directSunTimelineRequestId || !isPOVMode || activePOVFloor !== unitMesh || currentSeason !== season) return;
      var hour = index * 0.5;
      var solarPosition = getSunDirectionForTime(hour, season);
      values.push(calculateDirectSunlightIndex(unitMesh, solarPosition.direction, solarPosition.altitude <= 0).value);

      if (index + 1 < intervalCount) {
        setTimeout(function () { calculateNextInterval(index + 1); }, 0);
        return;
      }

      values.push(values[0]);
      directSunTimelineCacheKey = cacheKey;
      directSunTimelineCacheValues = values;
      directSunTimelinePendingKey = null;
      if (typeof window.onComplex3dSunlightTimelineUpdate === 'function') {
        window.onComplex3dSunlightTimelineUpdate({ status: 'complete', key: cacheKey, values: values });
      }
    }

    calculateNextInterval(0);
  }

  function updateDirectSunlightIndex() {
    if (!isPOVMode || !activePOVFloor) return;
    updateDirectSunlightTimeline(activePOVFloor);
    var result = calculateDirectSunlightIndex(activePOVFloor);
    if (typeof window.onComplex3dSunlightIndexUpdate === 'function') {
      window.onComplex3dSunlightIndexUpdate(result);
    }
  }

  function getUnitInfo(unitMesh) {
    if (!unitMesh || !unitMesh.userData) {
      return { key: 'unit', label: '세대', shortLabel: '세대', hoName: '세대', lineNum: 1, mesh: null };
    }
    var u = unitMesh.userData;
    var label = u.hoName || (u.floor + '층');
    return {
      key: u.hoName || (u.floor + '01호'),
      label: label,
      shortLabel: u.hoName || (u.floor + '01호'),
      hoName: u.hoName,
      lineNum: u.lineNum,
      mesh: unitMesh
    };
  }

  function shiftBalconyUnit(direction) {
    if (!isPOVMode || currentPOVSubMode !== 'outward' || !activePOVFloor) return;
    if (!currentFloorUnits || currentFloorUnits.length === 0) return;
    var nextIdx = Math.max(0, Math.min(currentFloorUnits.length - 1, currentBalconyUnitIdx + direction));
    if (nextIdx === currentBalconyUnitIdx) return;
    setBalconyUnit(nextIdx);
  }

  function setBalconyUnit(index) {
    if (!isPOVMode || currentPOVSubMode !== 'outward' || !activePOVFloor) return;
    if (!currentFloorUnits || currentFloorUnits.length === 0) return;
    index = Math.max(0, Math.min(currentFloorUnits.length - 1, index));
    currentBalconyUnitIdx = index;
    var targetMesh = currentFloorUnits[currentBalconyUnitIdx];
    if (!targetMesh) return;

    activePOVFloor = targetMesh;

    // 타겟 호수의 3D 바운딩박스 중심 및 전면 발코니 좌표 산출
    var targetEyePos = getBalconyEyePosition(targetMesh);
    var startEyePos = balconyEyePos.clone();

    if (balconyShiftAnimId) cancelAnimationFrame(balconyShiftAnimId);
    var startTime = performance.now();
    var duration = 380; // 부드럽고 신속한 380ms 슬라이딩 이동

    function updateShift(now) {
      var elapsed = now - startTime;
      var progress = Math.min(1.0, elapsed / duration);
      var ease = 1 - Math.pow(1 - progress, 3);
      balconyEyePos.lerpVectors(startEyePos, targetEyePos, ease);
      camera.position.copy(balconyEyePos);

      // 시선 방향 유지
      var lookX = Math.sin(povYaw) * Math.cos(povPitch);
      var lookY = Math.sin(povPitch);
      var lookZ = Math.cos(povYaw) * Math.cos(povPitch);
      var targetPt = new THREE.Vector3(
        balconyEyePos.x + lookX * 50,
        balconyEyePos.y + lookY * 50,
        balconyEyePos.z + lookZ * 50
      );
      camera.lookAt(targetPt);
      controls.target.copy(targetPt);

      if (typeof window.onPOVLookChange === 'function') {
        window.onPOVLookChange(povYaw, povPitch);
      }

      if (progress < 1.0) {
        balconyShiftAnimId = requestAnimationFrame(updateShift);
      } else {
        balconyShiftAnimId = null;
        if (sunTrajectoryGroup && sunTrajectoryGroup.visible) {
          updateSunTrajectory();
        }
      }
    }
    balconyShiftAnimId = requestAnimationFrame(updateShift);

    var unitInfo = getUnitInfo(targetMesh);
    if (typeof window.onBalconyUnitChange === 'function') {
      window.onBalconyUnitChange({
        unit: unitInfo,
        index: currentBalconyUnitIdx,
        total: currentFloorUnits.length,
        hasPrev: currentBalconyUnitIdx > 0,
        hasNext: currentBalconyUnitIdx < currentFloorUnits.length - 1
      });
    }
  }

  function cancelPOVCameraTransition() {
    if (povCameraTransitionId !== null) {
      cancelAnimationFrame(povCameraTransitionId);
      povCameraTransitionId = null;
    }
  }

  function cancelCameraAnimation() {
    Object.keys(cameraAnimationFrames).forEach(function (animationId) {
      cancelAnimationFrame(cameraAnimationFrames[animationId]);
      delete cameraAnimationFrames[animationId];
    });
    isCameraAnimating = false;
  }

  function animatePOVCameraTo(endPos, endTarget, duration, targetFOV) {
    cancelPOVCameraTransition();
    if (balconyShiftAnimId !== null) {
      cancelAnimationFrame(balconyShiftAnimId);
      balconyShiftAnimId = null;
    }
    cancelCameraAnimation();

    var startPos = balconyEyePos.clone();
    var startTarget = controls.target.clone();
    var startFOV = camera.fov;
    var endFOV = (typeof targetFOV === 'number') ? targetFOV : startFOV;
    var destination = endPos.clone();
    var destinationTarget = endTarget.clone();
    var startTime = performance.now();
    controls.enabled = false;

    function step(now) {
      if (!isPOVMode || currentPOVSubMode !== 'outward') {
        povCameraTransitionId = null;
        return;
      }

      var progress = Math.min(1, (now - startTime) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      balconyEyePos.lerpVectors(startPos, destination, eased);
      camera.position.copy(balconyEyePos);
      controls.target.lerpVectors(startTarget, destinationTarget, eased);
      if (startFOV !== endFOV) {
        camera.fov = startFOV + (endFOV - startFOV) * eased;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(controls.target);

      if (progress < 1) {
        povCameraTransitionId = requestAnimationFrame(step);
        return;
      }

      balconyEyePos.copy(destination);
      camera.position.copy(destination);
      controls.target.copy(destinationTarget);
      if (startFOV !== endFOV) {
        camera.fov = endFOV;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(controls.target);
      povCameraTransitionId = null;
      if (sunTrajectoryGroup && sunTrajectoryGroup.visible) updateSunTrajectory();
    }

    povCameraTransitionId = requestAnimationFrame(step);
  }

  function viewFloorPOV(floorMesh, subMode) {
    if (!floorMesh || !floorMesh.userData) return;
    var isOutwardUnitSwitch = isPOVMode && currentPOVSubMode === 'outward' && (!subMode || subMode === 'outward');
    if (!isOutwardUnitSwitch) cancelPOVCameraTransition();
    var u = floorMesh.userData;
    var dong = u.dong;
    var floor = u.floor;
    var dongCenter = dongCenters[dong] || new THREE.Vector3();
    var bBox = dongBBoxes[dong] || { minX: dongCenter.x - 20, maxX: dongCenter.x + 20, minZ: dongCenter.z - 10, maxZ: dongCenter.z + 10, spanX: 40, spanZ: 20 };

    if (subMode) {
      currentPOVSubMode = subMode;
    } else if (!isPOVMode) {
      currentPOVSubMode = 'focus';
    }

    // 1) 이전 카메라 상태 저장 (조망 뷰 최초 진입 시 1회 저장)
    if (!isPOVMode) {
      previousCameraState = {
        position: camera.position.clone(),
        target: controls.target.clone()
      };
      isPOVMode = true;
    }

    // 2) 선택된 호수 황금빛 하이라이트 유지 및 이전 하이라이트 복원
    if (activePOVFloor && activePOVFloor !== floorMesh) {
      var prevPOV = activePOVFloor;
      activePOVFloor = null;
      restoreUnitVisualState(prevPOV);
    }
    activePOVFloor = floorMesh;
    activePOVFloor.material = [aptActivePOVMat, aptActivePOVMat];

    if (currentPOVSubMode === 'outward' && currentFloorUnits.length) {
      currentFloorUnits.forEach(function (unitMesh) {
        unitMesh.visible = true;
        if (unitMesh.userData && unitMesh.userData.edgeLine) {
          unitMesh.userData.edgeLine.visible = true;
        }
      });
    }

    // 해당 층의 모든 호수 목록 갱신
    currentFloorUnits = getFloorUnits(dong, floor);
    var foundIdx = currentFloorUnits.indexOf(floorMesh);
    currentBalconyUnitIdx = foundIdx >= 0 ? foundIdx : 0;
    var activeUnit = currentFloorUnits[currentBalconyUnitIdx] || floorMesh;

    // 3) 카메라 위치 & 타겟 계산
    var eyeY = activeUnit.position.y + 1.6;
    var camPos, camTarget;

    if (currentPOVSubMode === 'outward') {
      // [창밖 조망 모드]:
      // ★ 1. 생활권 반경원 자동 Hide ★
      if (radiusRingsGroup) {
        if (!wasInPOVOutward) prevRadiusRingsVisible = radiusRingsGroup.visible;
        radiusRingsGroup.visible = false;
      }
      // ★ 2. 아실/직방형 3D 시간별 태양 궤적 표시 ★
      if (sunTrajectoryGroup) {
        sunTrajectoryGroup.visible = true;
        updateSunTrajectory();
      }
      if (balconyGlassFrameGroup) {
        balconyGlassFrameGroup.visible = false;
      }
      // ★ 3. 주변건물 레이어 자동 ON 및 화사하고 단정한 연한 회색 불투명 렌더링 전환 ★
      if (!wasInPOVOutward) {
        prevNeighborVisible = neighborGroup ? neighborGroup.visible : false;
        wasInPOVOutward = true;
      }
      if (neighborGroup) {
        neighborGroup.visible = true;
        ensureOpenFreeMapContextBuildings();
      }
      neighborMat.color.setHex(0xd4d8df);
      neighborMat.roughness = 0.72;
      neighborLineMat.color.setHex(0x94a3b8);
      applyNeighborTransparency(true); // 창밖 조망 시 모든 주변건물 무조건 투명도 0% (완전 불투명)

      // ★ 4. 아파트 실내 안쪽에서 외부를 바라보도록 타겟 호수의 3D 좌표 기준 카메라 배치 ★
      var targetEyePos = getBalconyEyePosition(activeUnit);
      var unitOrientation = getEffectiveUnitOrientation(activeUnit);

      // 직방/호갱노노 3D 실측 앵글: 하향 약 -8도(pitch -0.14 rad), 선택 향 기준 시야
      if (!isOutwardUnitSwitch) {
        povYaw = unitOrientation.yaw;
        povPitch = -0.14;
        balconyEyePos.copy(targetEyePos);
      }
      camPos = targetEyePos;
      var lookX = Math.sin(povYaw) * Math.cos(povPitch);
      var lookY = Math.sin(povPitch);
      var lookZ = Math.cos(povYaw) * Math.cos(povPitch);
      camTarget = new THREE.Vector3(targetEyePos.x + lookX * 80.0, targetEyePos.y + lookY * 80.0, targetEyePos.z + lookZ * 80.0);

      // 선택 동 전체(전 층·옥상·기단부·펜선) 은폐 (창밖 조망 시 위·아래층/ㄱ자 날개 Near-Plane 깨짐 원천 차단)
      hideOutwardSelectedDong(dong);
    } else {
      // [외관·일조 포커스 모드]:
      if (sunTrajectoryGroup) sunTrajectoryGroup.visible = false;
      if (balconyGlassFrameGroup) balconyGlassFrameGroup.visible = false;
      if (radiusRingsGroup) radiusRingsGroup.visible = prevRadiusRingsVisible;

      // 선택 동 가시성 복원
      restoreOutwardHiddenDong();
      currentFloorUnits.forEach(function (uMesh) {
        uMesh.visible = true;
        if (uMesh.userData && uMesh.userData.edgeLine) {
          uMesh.userData.edgeLine.visible = true;
        }
      });

      // 창밖 조망에서 복귀한 경우 주변건물 머티리얼 및 가시성 원복
      if (wasInPOVOutward) {
        wasInPOVOutward = false;
        neighborMat.color.setHex(0xd8dce0);
        neighborMat.roughness = 0.84;
        neighborLineMat.color.setHex(0xb0b3b8);
        applyNeighborTransparency(false);
        if (neighborGroup) neighborGroup.visible = prevNeighborVisible;
      }
      controls.enabled = true;
      if (container) container.style.cursor = 'default';

      var dist = Math.max(50, bBox.spanX * 1.35);
      var selectedUnitBox = new THREE.Box3().setFromObject(activeUnit);
      camTarget = new THREE.Vector3(
        (selectedUnitBox.min.x + selectedUnitBox.max.x) / 2,
        eyeY,
        (selectedUnitBox.min.z + selectedUnitBox.max.z) / 2
      );
      var buildingCenterZ = (bBox.minZ + bBox.maxZ) / 2;
      camPos = new THREE.Vector3(
        camTarget.x + dist * 0.40,
        camTarget.y + dist * 0.30,
        camTarget.z + bBox.maxZ - buildingCenterZ + dist * 0.90
      );
    }

    // 부드러운 시네마틱 카메라 이동 (750ms)
    var targetFOV = (currentPOVSubMode === 'outward') ? currentPOVFOV : 40;
    if (isOutwardUnitSwitch) {
      animatePOVCameraTo(camPos, camTarget, 750, targetFOV);
    } else {
      complex3d_instance.animateCameraTo(camPos, camTarget, 750, targetFOV);
    }

    var unitInfo = getUnitInfo(activeUnit);
    var activeOrientation = getEffectiveUnitOrientation(activeUnit);

    // UI 콜백 (상단 플로팅 HUD 배너 표출)
    updateDirectSunlightIndex();
    if (typeof window.onFloorPOVStart === 'function') {
      window.onFloorPOVStart({
        dong: dong,
        dongName: u.dongName || dong,
        floor: floor,
        totalFloors: u.totalFloors,
        bandLabel: u.bandLabel,
        lineDesc: u.lineDesc,
        activeLines: u.activeLines,
        subMode: currentPOVSubMode,
        unit: unitInfo,
        unitIndex: currentBalconyUnitIdx,
        totalUnits: currentFloorUnits ? currentFloorUnits.length : 1,
        povYaw: povYaw,
        povPitch: povPitch,
        fov: currentPOVFOV,
        orientationKey: activeOrientation.key,
        defaultOrientationKey: activeOrientation.defaultKey,
        isManualOrientation: activeOrientation.isManual,
        orientationLabel: activeOrientation.label
      });
    }
    if (currentPOVSubMode === 'outward' && typeof window.onPOVLookChange === 'function') {
      window.onPOVLookChange(povYaw, povPitch);
    }
  }

  function setPOVSubMode(mode) {
    if (!isPOVMode || !activePOVFloor) return;
    viewFloorPOV(activePOVFloor, mode);
  }

  function exitFloorPOV() {
    if (!isPOVMode) return;
    isPOVMode = false;
    controls.minDistance = 45;
    directSunTimelineRequestId++;
    directSunTimelinePendingKey = null;
    if (typeof window.onComplex3dSunlightTimelineUpdate === 'function') {
      window.onComplex3dSunlightTimelineUpdate({ status: 'clear' });
    }
    cancelPOVCameraTransition();
    if (balconyShiftAnimId) {
      cancelAnimationFrame(balconyShiftAnimId);
      balconyShiftAnimId = null;
    }

    // 태양 궤적 숨김
    if (sunTrajectoryGroup) {
      sunTrajectoryGroup.visible = false;
    }
    if (balconyGlassFrameGroup) {
      balconyGlassFrameGroup.visible = false;
    }

    // 생활권 반경원 복원
    if (radiusRingsGroup) {
      radiusRingsGroup.visible = prevRadiusRingsVisible;
    }

    // 선택 동 가시성 복원
    restoreOutwardHiddenDong();

    // 주변건물 원복
    if (wasInPOVOutward) {
      wasInPOVOutward = false;
      neighborMat.color.setHex(0xd8dce0);
      neighborMat.roughness = 0.84;
      neighborLineMat.color.setHex(0xb0b3b8);
      applyNeighborTransparency(false);
      if (neighborGroup) neighborGroup.visible = prevNeighborVisible;
    }
    controls.enabled = true;
    if (container) container.style.cursor = 'default';

    // 선택된 층 전 세대 가시성 및 하이라이트 복원
    if (currentFloorUnits && currentFloorUnits.length > 0) {
      currentFloorUnits.forEach(function (uMesh) {
        uMesh.visible = true;
        if (uMesh.userData && uMesh.userData.edgeLine) {
          uMesh.userData.edgeLine.visible = true;
        }
      });
    }
    if (activePOVFloor) {
      var prevExitPOV = activePOVFloor;
      activePOVFloor = null;
      prevExitPOV.visible = true;
      if (prevExitPOV.userData && prevExitPOV.userData.edgeLine) {
        prevExitPOV.userData.edgeLine.visible = true;
      }
      restoreUnitVisualState(prevExitPOV);
    }

    // 이전 카메라 뷰포인트로 복원 (기본 FOV 40도 복귀)
    if (previousCameraState) {
      complex3d_instance.animateCameraTo(previousCameraState.position, previousCameraState.target, 700, 40);
      previousCameraState = null;
    }

    // UI 콜백 (상단 플로팅 배너 닫기)
    if (typeof window.onFloorPOVExit === 'function') {
      window.onFloorPOVExit();
    }
  }

  // 마우스 클릭(Pointer Down/Up) 및 창밖 조망 시선 회전 감지
  var pointerDownInfo = { x: 0, y: 0, time: 0 };
  var povDragStart = { x: 0, y: 0 };

  function onPointerDown(e) {
    pointerDownInfo = { x: e.clientX, y: e.clientY, time: performance.now() };
    if (isPOVMode && currentPOVSubMode === 'outward') {
      isDraggingPOVLook = true;
      povDragStart.x = e.clientX;
      povDragStart.y = e.clientY;
      if (e.target && e.target.setPointerCapture) {
        try { e.target.setPointerCapture(e.pointerId); } catch (err) {}
      }
      if (container) container.style.cursor = 'grabbing';
      return;
    }
  }

  function onPointerMovePOV(e) {
    if (!isPOVMode || currentPOVSubMode !== 'outward' || !isDraggingPOVLook) return;
    var dx = e.clientX - povDragStart.x;
    var dy = e.clientY - povDragStart.y;
    povDragStart.x = e.clientX;
    povDragStart.y = e.clientY;

    // 모바일 터치 및 마우스 드래그 감도 최적화 (터치 환경에서는 반응성을 높여 시야 이동을 매끄럽게 지원)
    var isTouch = (e.pointerType === 'touch') || ('ontouchstart' in window && window.innerWidth <= 768);
    var lookSpeed = isTouch ? 0.0065 : 0.0035;

    // 좌우 회전 (Yaw): 자유롭고 넓은 시야 이동 지원 (360° 전방위 파노라마 조망 가능)
    povYaw -= dx * lookSpeed;
    if (povYaw > Math.PI) povYaw -= Math.PI * 2;
    else if (povYaw < -Math.PI) povYaw += Math.PI * 2;

    // 상하 회전 (Pitch): -78도 ~ +78도 (하늘과 바닥까지 넓게 탐색 가능)
    povPitch = Math.max(-1.36, Math.min(1.36, povPitch - dy * lookSpeed));

    // 카메라는 발코니에 100% 고정된 채 시선 방향만 회전
    camera.position.copy(balconyEyePos);
    var lookX = Math.sin(povYaw) * Math.cos(povPitch);
    var lookY = Math.sin(povPitch);
    var lookZ = Math.cos(povYaw) * Math.cos(povPitch);
    var targetPt = new THREE.Vector3(
      balconyEyePos.x + lookX * 50,
      balconyEyePos.y + lookY * 50,
      balconyEyePos.z + lookZ * 50
    );
    camera.lookAt(targetPt);
    if (typeof window.onPOVLookChange === 'function') {
      window.onPOVLookChange(povYaw, povPitch);
    }
    controls.target.copy(targetPt);
  }

  function onPointerUp(e) {
    if (e.target && e.target.releasePointerCapture) {
      try { e.target.releasePointerCapture(e.pointerId); } catch (err) {}
    }
    isDraggingPOVLook = false;
    if (window.__COMPLEX3D_DISABLE_PICK) return;
    // ★ 창밖 조망 시 다른 동/층 클릭 일체 차단 (단, 태양 궤적 노드 클릭은 지원) ★
    if (isPOVMode && currentPOVSubMode === 'outward') {
      var dx = e.clientX - pointerDownInfo.x;
      var dy = e.clientY - pointerDownInfo.y;
      var dt = performance.now() - pointerDownInfo.time;
      if (Math.hypot(dx, dy) <= 6 && dt <= 400 && e.button === 0) {
        var rect = container.getBoundingClientRect();
        var clickMouse = new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        var ray = new THREE.Raycaster();
        ray.setFromCamera(clickMouse, camera);
        var hits = ray.intersectObjects(sunHourNodeSprites);
        if (hits.length > 0 && typeof hits[0].object.userData.hour === 'number') {
          complex3d_instance.setTime(hits[0].object.userData.hour);
        }
      }
      if (container) container.style.cursor = 'grab';
      return;
    }

    if (e.button !== 0) return; // 좌클릭만 처리
    var dx = e.clientX - pointerDownInfo.x;
    var dy = e.clientY - pointerDownInfo.y;
    var dt = performance.now() - pointerDownInfo.time;
    if (Math.hypot(dx, dy) > 6 || dt > 400) return; // 드래그/시선회전 조작은 클릭 무시

    var rect = container.getBoundingClientRect();
    var clickMouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    var clickRaycaster = new THREE.Raycaster();
    clickRaycaster.setFromCamera(clickMouse, camera);

    var candidateFloors = interactiveFloors;
    if (activeFocusedDong && activeFocusedDong !== 'all') {
      candidateFloors = interactiveFloors.filter(function (m) {
        return m.userData.dong === activeFocusedDong;
      });
    }
    var intersects = clickRaycaster.intersectObjects(candidateFloors);
    if (intersects.length > 0) {
      var hit = intersects[0].object;
      viewFloorPOV(hit, 'focus');
    }
  }
  // 창밖 조망 시 마우스 휠로 사용자 맞춤형 화각(FOV 55도~105도) 미세조정 지원
  function onWheelPOV(e) {
    if (!isPOVMode || currentPOVSubMode !== 'outward') return;
    e.preventDefault();
    var delta = e.deltaY > 0 ? 2 : -2;
    var newFOV = Math.max(55, Math.min(105, camera.fov + delta));
    if (newFOV !== camera.fov) {
      camera.fov = newFOV;
      camera.updateProjectionMatrix();
      currentPOVFOV = newFOV;
      if (typeof window.onPOVFOVChange === 'function') {
        window.onPOVFOVChange(newFOV);
      }
    }
  }

  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointermove', onPointerMovePOV);
  container.addEventListener('pointerup', onPointerUp);
  container.addEventListener('pointercancel', onPointerUp);
  container.addEventListener('wheel', onWheelPOV, { passive: false });

  function onKeyDown(e) {
    if (e.key === 'Escape' && isPOVMode) {
      exitFloorPOV();
    } else if (isPOVMode && currentPOVSubMode === 'outward') {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        shiftBalconyUnit(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        shiftBalconyUnit(1);
      }
    }
  }
  window.addEventListener('keydown', onKeyDown);

  // =========================================================================
  // ★ [기능 3] 층별 입체 단면 분해 뷰 (Exploded View) 애니메이션 엔진 ★
  // 층간 수직 간격을 0.0m ↔ 1.2m로 부드러운 Tween(600ms)으로 전개하여 층별 단면 구조 조망
  // =========================================================================
  var currentExplodeGap = 0.0;
  var explodeAnimId = null;
  var isExplodedState = false;

  function animateExplodeGap(targetGap, duration) {
    duration = duration || 600;
    if (explodeAnimId) cancelAnimationFrame(explodeAnimId);
    var startGap = currentExplodeGap;
    var startTime = performance.now();

    function step(now) {
      var p = Math.min(1.0, (now - startTime) / duration);
      // EaseInOutCubic
      var t = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      currentExplodeGap = startGap + (targetGap - startGap) * t;

      var floorH = 2.85;
      interactiveFloors.forEach(function (m) {
        var f = m.userData.floor;
        var newY = (f - 1) * (floorH + currentExplodeGap);
        m.position.y = newY;
        if (m.userData.edgeLine) {
          m.userData.edgeLine.position.y = newY;
        }
      });

      // 옥상 파라펫/옥탑 코어 디테일도 층 분해 간격에 맞춰 함께 상승
      rooftopDetailMeshes.forEach(function (rm) {
        var dongKey = rm.userData.dong;
        var dc = dongKey && dongCenters[dongKey];
        var gy = dc ? getTerrainY(dc.x, dc.z) : 0;
        var totalFloors = rm.userData.totalFloors || 15;
        var baseBldgH = totalFloors * floorH;
        var extraH = (totalFloors - 1) * currentExplodeGap;
        rm.position.y = baseBldgH + extraH + (rm.userData.baseOffsetY || 0) + gy;
      });

      // 옥상 동 라벨 스프라이트도 층 분해 간격에 맞춰 함께 상승
      scene.traverse(function (obj) {
        if (obj.isSprite && obj.userData && obj.userData.isDongLabel) {
          var dongKey = obj.userData.dongKey;
          var totalFloors = dongTotalFloors[dongKey] || 15;
          var baseBldgH = totalFloors * floorH;
          var extraH = (totalFloors - 1) * currentExplodeGap;
          obj.position.y = baseBldgH + extraH + 4.0;
        }
      });

      if (p < 1.0) {
        explodeAnimId = requestAnimationFrame(step);
      } else {
        explodeAnimId = null;
      }
    }
    explodeAnimId = requestAnimationFrame(step);
  }

  // --- 10. Animation Loop ---
  var isAnimating = true;
  var isRenderPaused = false;
  var _dongLabelProjVec = new THREE.Vector3();
  var _lastDongDeclutterMs = 0;
  function updateDynamicDongLabels(forceRecalc) {
    if (!dongLabelSprites.length) return;
    if (!dongLabelsUserVisible) {
      for (var hi = 0; hi < dongLabelSprites.length; hi++) {
        dongLabelSprites[hi].userData._declutterShown = false;
        dongLabelSprites[hi].material.opacity = 0;
        dongLabelSprites[hi].visible = false;
      }
      return;
    }

    var nowMs = performance.now();
    // 1) 충돌 판정은 140ms 간격으로 쓰로틀링 + 히스테리시스(유지 우선 + 여유 밴드)로 깜빡임 원천 차단
    if (forceRecalc || (nowMs - _lastDongDeclutterMs >= 140)) {
      _lastDongDeclutterMs = nowMs;
      var vW = container.clientWidth || window.innerWidth || 1280;
      var vH = container.clientHeight || window.innerHeight || 800;
      var isMob = vW <= 768;
      var camDist = controls && controls.target ? camera.position.distanceTo(controls.target) : camera.position.length();

      var distSpread = 1.0 + Math.min(1.0, Math.max(0, (camDist - 260) / 360) * 0.95);
      var baseBoxW = (isMob ? 56 : 74) * distSpread;
      var baseBoxH = (isMob ? 24 : 30) * distSpread;
      var hasFocus = !!(activeFocusedDong && activeFocusedDong !== 'all');

      var cands = [];
      for (var i = 0; i < dongLabelSprites.length; i++) {
        var sp = dongLabelSprites[i];
        sp.getWorldPosition(_dongLabelProjVec);
        _dongLabelProjVec.project(camera);
        if (_dongLabelProjVec.z > 1.0 || _dongLabelProjVec.x < -1.15 || _dongLabelProjVec.x > 1.15 || _dongLabelProjVec.y < -1.15 || _dongLabelProjVec.y > 1.15) {
          sp.userData._declutterShown = false;
          continue;
        }
        var sx = (_dongLabelProjVec.x * 0.5 + 0.5) * vW;
        var sy = (-_dongLabelProjVec.y * 0.5 + 0.5) * vH;
        var isFocused = hasFocus && sp.userData && sp.userData.dongKey === activeFocusedDong;
        var wasShown = !!(sp.userData && sp.userData._declutterShown);
        var stableOrder = (sp.userData && typeof sp.userData._stableOrder === 'number') ? sp.userData._stableOrder : i;
        cands.push({ sprite: sp, sx: sx, sy: sy, isFocused: isFocused, wasShown: wasShown, stableOrder: stableOrder });
      }

      // 안정적 우선순위: (1) 포커스 동 -> (2) 현재 표시 중인 라벨(Sticky) -> (3) 고정 동 순서
      // 카메라 회전 시 거리 역전으로 라벨끼리 자리를 빼앗으며 깜빡이는 현상 제거
      cands.sort(function (a, b) {
        if (a.isFocused !== b.isFocused) return a.isFocused ? -1 : 1;
        if (a.wasShown !== b.wasShown) return a.wasShown ? -1 : 1;
        return a.stableOrder - b.stableOrder;
      });

      var accepted = [];
      for (var ci = 0; ci < cands.length; ci++) {
        var c = cands[ci];
        var overlaps = false;
        if (!c.isFocused) {
          // 히스테리시스: 이미 보이던 라벨은 0.82배까지 버티고, 새로 나타날 라벨은 1.18배 여유가 있을 때만 진입
          var factor = c.wasShown ? 0.82 : 1.18;
          var reqW = baseBoxW * factor;
          var reqH = baseBoxH * factor;
          for (var ai = 0; ai < accepted.length; ai++) {
            var ac = accepted[ai];
            if (Math.abs(c.sx - ac.sx) < reqW && Math.abs(c.sy - ac.sy) < reqH) {
              overlaps = true;
              break;
            }
          }
        }
        if (!overlaps) {
          c.sprite.userData._declutterShown = true;
          accepted.push(c);
        } else {
          c.sprite.userData._declutterShown = false;
        }
      }
    }

    // 2) 매 프레임 부드러운 opacity 페이드 인/아웃 보간 (하드 깜빡임 제거)
    for (var fi = 0; fi < dongLabelSprites.length; fi++) {
      var fsp = dongLabelSprites[fi];
      var baseOp = (fsp.userData && typeof fsp.userData.baseOpacity === 'number') ? fsp.userData.baseOpacity : 1.0;
      var targetOp = fsp.userData._declutterShown ? baseOp : 0.0;
      var curOp = fsp.material.opacity;
      if (Math.abs(targetOp - curOp) < 0.015) {
        fsp.material.opacity = targetOp;
      } else {
        fsp.material.opacity = curOp + (targetOp - curOp) * 0.18;
      }
      fsp.visible = fsp.material.opacity > 0.02;
    }
  }

  function animate() {
    if (!isAnimating) return;
    requestAnimationFrame(animate);
    if (isRenderPaused) return;

    // 창밖 조망 모드에서는 카메라 좌표를 발코니 난간에 엄격히 고정
    if (isPOVMode && currentPOVSubMode === 'outward') {
      camera.position.copy(balconyEyePos);
    } else {
      updateDynamicCameraClamp();
      if (!isCameraAnimating) controls.update();
    }

    updateDynamicDongLabels();

    // ★ 카메라 거리(Zoom) 및 각도와 무관하게 화면상 항상 일정한 크기를 유지하는 2D 빌보드 라벨 스케일 동기화 (Method 1) ★
    if (constantScreenBillboards.length > 0) {
      var vHeight = container.clientHeight || window.innerHeight || 800;
      var fovFactor = 2 * Math.tan((camera.fov * Math.PI) / 360);
      var camPos = camera.position;
      var targetH = Math.max(26, Math.min(36, vHeight * 0.042));
      var worldPos = new THREE.Vector3();

      for (var bIdx = 0; bIdx < constantScreenBillboards.length; bIdx++) {
        var item = constantScreenBillboards[bIdx];
        var sp = item.sprite;
        if (!sp) continue;

        // 부모 레이어 그룹이 꺼져 있거나 본인이 꺼져 있으면 스킵
        var isVis = sp.visible;
        var pNode = sp.parent;
        while (pNode && isVis) {
          if (pNode.visible === false) { isVis = false; break; }
          pNode = pNode.parent;
        }
        if (!isVis) continue;

        sp.getWorldPosition(worldPos);
        var dist = camPos.distanceTo(worldPos);
        dist = Math.max(10, Math.min(dist, 2500));

        var screenHeight = (item.useBaseHeight ? item.baseHeightPx : targetH) * (item.sizeScale || 1.0);
        var worldH = dist * fovFactor * (screenHeight / vHeight);
        var worldW = worldH * item.aspect;

        sp.scale.set(worldW, worldH, 1);
      }
    }

    // 태양 아이콘만 원근 왜곡 없이 천구에 항상 맺히도록 관측자 위치 동기화
    if (sunSprite && sunSprite.visible) {
      sunSprite.position.copy(camera.position).addScaledVector(sunUnitDir, 3200);
    }
    if (moonSprite && moonSprite.visible) {
      moonSprite.position.copy(camera.position).addScaledVector(moonUnitDir, 3200);
    }

    // 나침반 및 화면 4면 실시간 16방위 방향지시표 연동 콜백
    if (typeof window.onComplex3dCameraRotate === 'function') {
      var forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      // Three.js 좌표계: -Z는 북쪽(N), +X는 동쪽(E), +Z는 남쪽(S), -X는 서쪽(W)
      var headingRad = Math.atan2(forward.x, -forward.z);
      var headingDeg = ((headingRad * 180 / Math.PI) + 360) % 360;
      window.onComplex3dCameraRotate(controls.getAzimuthalAngle(), controls.getPolarAngle(), headingDeg);
    }

    // 화면 기준 태양 위치 & 오프스크린 지시표(화살표+태양 아이콘) 연동 콜백
    if (typeof window.onComplex3dSunScreenUpdate === 'function') {
      var bodyUnitDir = isNightMode ? moonUnitDir : sunUnitDir;
      var sunWorld = camera.position.clone().addScaledVector(bodyUnitDir, 1000);
      var proj = sunWorld.clone().project(camera);
      var camFwd = new THREE.Vector3();
      camera.getWorldDirection(camFwd);
      var isBehind = bodyUnitDir.dot(camFwd) < 0;

      window.onComplex3dSunScreenUpdate({
        ndcX: isBehind ? -proj.x : proj.x,
        ndcY: isBehind ? -proj.y : proj.y,
        isBehind: isBehind,
        onScreen: !isBehind && proj.x >= -0.88 && proj.x <= 0.88 && proj.y >= -0.82 && proj.y <= 0.82,
        celestialBodyVisible: isNightMode ? moonSprite.visible : sunSprite.visible
      });
    }

    checkHover();
    updateDynamicFog();
    // [오류] WebGL 컨텍스트 손실 직후 renderer.render() 호출 시 three.min.js:6:275392에서 TypeError 전파
    // [개선방안] 컨텍스트 손실 플래그 확인 및 try/catch 방어로 루프 크래시 방지
    if (!isWebglContextLost) {
      try {
        renderer.render(scene, camera);
      } catch (renderErr) {
        console.warn('[Complex3D] renderer.render failed:', renderErr);
        isWebglContextLost = true;
        showWebglLostNotice();
      }
    }
  }
  animate();
  if (terrainEnabled) {
    loadTerrariumDEMAndApply();
  }

  function onResize() {
    if (!container) return;
    var w = container.clientWidth || window.innerWidth;
    var h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  // --- 11. Public Controls Instance ---
  complex3d_instance = {
    scene: scene,
    camera: camera,
    controls: controls,
    renderer: renderer,
    setTime: function (hour) {
      currentHour = ((parseFloat(hour) % 24) + 24) % 24;
      updateSun();
    },
    setSeason: function (season) {
      currentSeason = season;
      updateSun();
    },
    setGroundMapType: function (type, customHex) {
      loadNaverMapGroundTexture(type, customHex);
    },
    setGroundColor: function (hex) {
      loadNaverMapGroundTexture('custom_color', hex);
    },
    setRenderPaused: function (paused) {
      isRenderPaused = !!paused;
      if (!isRenderPaused) {
        renderer.render(scene, camera);
      }
    },
    lookDirection: function (dir) {
      // 1) 동서남북 버튼 클릭 시: 카메라 뷰포인트(타겟 위치, 관측 고도 h, 관측 거리 d)는 100% 유지하고 수평 방향만 해당 방향을 전방으로 회전
      var target = controls.target.clone();
      var h = Math.max(15, camera.position.y - target.y);
      var dx = camera.position.x - target.x;
      var dz = camera.position.z - target.z;
      var d = Math.max(30, Math.sqrt(dx * dx + dz * dz));

      var newPos = target.clone();
      if (dir === 'N') {
        // 북쪽 전방(화면 위쪽이 북쪽): 카메라는 타겟의 남쪽(+Z)에 위치하여 북쪽(-Z)을 바라봄
        newPos.set(target.x, target.y + h, target.z + d);
      } else if (dir === 'S') {
        // 남쪽 전방(화면 위쪽이 남쪽): 카메라는 타겟의 북쪽(-Z)에 위치하여 남쪽(+Z)을 바라봄
        newPos.set(target.x, target.y + h, target.z - d);
      } else if (dir === 'E') {
        // 동쪽 전방(화면 위쪽이 동쪽): 카메라는 타겟의 서쪽(-X)에 위치하여 동쪽(+X)을 바라봄
        newPos.set(target.x - d, target.y + h, target.z);
      } else if (dir === 'W') {
        // 서쪽 전방(화면 위쪽이 서쪽): 카메라는 타겟의 동쪽(+X)에 위치하여 서쪽(-X)을 바라봄
        newPos.set(target.x + d, target.y + h, target.z);
      }
      this.animateCameraTo(newPos, target, 650);
    },
    lookAtSun: function () {
      var target = controls.target.clone();
      var currentDist = camera.position.distanceTo(target);
      var dist = Math.max(350, Math.min(1300, currentDist));

      // 태양의 수평 단위 벡터 (XZ 평면)
      var bodyUnitDir = isNightMode ? moonUnitDir : sunUnitDir;
      var horiz = new THREE.Vector2(bodyUnitDir.x, bodyUnitDir.z).normalize();
      var altRad = Math.asin(Math.max(0.1, bodyUnitDir.y));

      // 카메라는 태양의 반대편에 서서 낮은 시점에서 하늘을 올려다봄
      var camH = dist * 0.18;
      var camD = dist * 0.90;

      var newPos = new THREE.Vector3(
        target.x - horiz.x * camD,
        target.y + camH,
        target.z - horiz.y * camD
      );

      // 시선(Target)을 태양 고도 방향 상공으로 충분히 틸트업하여, 단지와 태양(☀️)이 한 화면 상단 1/3 지점에 완벽히 안착하도록 배치
      var tiltH = dist * Math.tan(altRad * 0.78);
      var newTarget = new THREE.Vector3(
        target.x,
        target.y + tiltH,
        target.z
      );

      this.animateCameraTo(newPos, newTarget, 800);
    },
    zoomIn: function () {
      this.zoomCamera(0.72);
    },
    zoomOut: function () {
      this.zoomCamera(1.38);
    },
    zoomReset: function () {
      this.viewReset();
    },
    viewReset: function () {
      // 3) 새로고침 뷰를 디폴트 뷰로 설정 (부드러운 감속 복귀)
      this.animateCameraTo(defaultCamPos, defaultTarget, 650);
    },
    viewTop: function () {
      // 4) 상단뷰: 현재 카메라의 수평 방위(azimuth)를 부드럽게 유지하며 튀는 현상(Gimbal Lock) 없이 수직 탑뷰로 전환
      var curOffset = new THREE.Vector3().subVectors(camera.position, controls.target);
      var horiz = new THREE.Vector2(curOffset.x, curOffset.z);
      if (horiz.lengthSq() < 0.001) horiz.set(0, 1);
      horiz.normalize();

      var polarAngle = Math.max(controls.minPolarAngle + 0.01, 0.06);
      var viewDirection = new THREE.Vector3(
        horiz.x * Math.sin(polarAngle),
        Math.cos(polarAngle),
        horiz.y * Math.sin(polarAngle)
      ).normalize();
      var viewForward = viewDirection.clone().negate();
      var worldUp = new THREE.Vector3(0, 1, 0);
      var viewRight = new THREE.Vector3().crossVectors(viewForward, worldUp).normalize();
      var viewUp = new THREE.Vector3().crossVectors(viewRight, viewForward).normalize();
      var target = new THREE.Vector3(complexCenterX, complexMaxHeight * 0.25, complexCenterZ);
      var tanHalfVerticalFov = Math.tan(camera.fov * Math.PI / 360);
      var tanHalfHorizontalFov = tanHalfVerticalFov * Math.max(0.1, camera.aspect);
      var fitDistance = 0;

      [complexMinX, complexMaxX].forEach(function (x) {
        [0, complexMaxHeight].forEach(function (y) {
          [complexMinZ, complexMaxZ].forEach(function (z) {
            var relativeCorner = new THREE.Vector3(x - target.x, y - target.y, z - target.z);
            var towardCamera = relativeCorner.dot(viewDirection);
            var horizontalExtent = Math.abs(relativeCorner.dot(viewRight));
            var verticalExtent = Math.abs(relativeCorner.dot(viewUp));
            fitDistance = Math.max(
              fitDistance,
              towardCamera + horizontalExtent / tanHalfHorizontalFov,
              towardCamera + verticalExtent / tanHalfVerticalFov
            );
          });
        });
      });

      var cameraDistance = Math.max(100, fitDistance * 1.15);
      controls.maxDistance = Math.max(controls.maxDistance, cameraDistance * 1.1);
      // OrbitControls의 최소 극각보다 여유를 둔 거의 수직 각도로 이동해 시야각 제한에 의한 카메라 튐을 방지
      var newPos = target.clone().addScaledVector(viewDirection, cameraDistance);
      this.animateCameraTo(newPos, target, 750);
    },
    viewBirdEye: function () {
      // 4) 위에서 아래로 내려다보는 뷰: 약 58~60도 고각 조감도 뷰
      var target = new THREE.Vector3(complexCenterX, complexMaxHeight * 0.25, complexCenterZ);
      var pitch = 58 * Math.PI / 180;
      var viewDirection = new THREE.Vector3(
        Math.cos(pitch) * 0.40,
        Math.sin(pitch),
        Math.cos(pitch) * 0.90
      ).normalize();
      var viewForward = viewDirection.clone().negate();
      var worldUp = new THREE.Vector3(0, 1, 0);
      var viewRight = new THREE.Vector3().crossVectors(viewForward, worldUp).normalize();
      var viewUp = new THREE.Vector3().crossVectors(viewRight, viewForward).normalize();
      var tanHalfVerticalFov = Math.tan(camera.fov * Math.PI / 360);
      var tanHalfHorizontalFov = tanHalfVerticalFov * Math.max(0.1, camera.aspect);
      var fitDistance = 0;

      [complexMinX, complexMaxX].forEach(function (x) {
        [0, complexMaxHeight].forEach(function (y) {
          [complexMinZ, complexMaxZ].forEach(function (z) {
            var relativeCorner = new THREE.Vector3(x - target.x, y - target.y, z - target.z);
            var towardCamera = relativeCorner.dot(viewDirection);
            var horizontalExtent = Math.abs(relativeCorner.dot(viewRight));
            var verticalExtent = Math.abs(relativeCorner.dot(viewUp));
            fitDistance = Math.max(
              fitDistance,
              towardCamera + horizontalExtent / tanHalfHorizontalFov,
              towardCamera + verticalExtent / tanHalfVerticalFov
            );
          });
        });
      });

      var cameraDistance = Math.max(100, fitDistance * 1.15);
      controls.maxDistance = Math.max(controls.maxDistance, cameraDistance * 1.1);
      var newPos = target.clone().addScaledVector(viewDirection, cameraDistance);
      this.animateCameraTo(newPos, target, 750);
    },
    zoomCamera: function (factor) {
      var dir = new THREE.Vector3().subVectors(camera.position, controls.target);
      var targetDist = dir.length() * factor;
      targetDist = Math.max(40, Math.min(3800, targetDist));
      dir.setLength(targetDist);
      var newPos = new THREE.Vector3().addVectors(controls.target, dir);
      this.animateCameraTo(newPos, controls.target, 320);
    },
    animateCameraTo: function (newPos, newTarget, duration, targetFOV) {
      cancelCameraAnimation();
      duration = duration || 650;
      var animationId = ++cameraAnimationSerial;
      var startPos = camera.position.clone();
      var startTarget = controls.target.clone();
      var startFOV = camera.fov;
      var endFOV = (typeof targetFOV === 'number') ? targetFOV : camera.fov;
      var endPos = newPos.clone();
      var endTarget = newTarget ? newTarget.clone() : controls.target.clone();
      var startTime = performance.now();

      // 애니메이션 중 OrbitControls와의 프레임별 내부 경합 방지 (부드러운 카메라 전환)
      controls.enabled = false;
      isCameraAnimating = true;

      function step(now) {
        var progress = Math.min(1.0, (now - startTime) / duration);
        var t = 1 - Math.pow(1 - progress, 3); // Ease out cubic
        camera.position.lerpVectors(startPos, endPos, t);
        controls.target.lerpVectors(startTarget, endTarget, t);
        if (startFOV !== endFOV) {
          camera.fov = startFOV + (endFOV - startFOV) * t;
          camera.updateProjectionMatrix();
        }
        camera.lookAt(controls.target);

        if (progress < 1.0) {
          cameraAnimationFrames[animationId] = requestAnimationFrame(step);
        } else {
          delete cameraAnimationFrames[animationId];
          camera.position.copy(endPos);
          controls.target.copy(endTarget);
          if (startFOV !== endFOV) {
            camera.fov = endFOV;
            camera.updateProjectionMatrix();
          }
          camera.lookAt(controls.target);
          isCameraAnimating = false;
          if (!isPOVMode || currentPOVSubMode !== 'outward') {
            var finalPosition = endPos.clone();
            var finalTarget = endTarget.clone();
            var finalDist = Math.max(0.001, finalPosition.distanceTo(finalTarget));
            var cosFinalPolar = (finalPosition.y - finalTarget.y) / finalDist;
            var finalPolarAngle = Math.acos(Math.max(-1, Math.min(1, cosFinalPolar)));
            controls.minDistance = isPOVMode ? Math.min(45, Math.max(5, finalDist * 0.5)) : 45;
            if (isPOVMode) {
              controls.maxPolarAngle = Math.max(1.455, Math.min(Math.PI * 0.495, finalPolarAngle + 0.02));
            } else {
              controls.maxPolarAngle = Math.max(getDynamicMaxPolarAngle(finalDist), finalPolarAngle);
            }
            var dampingEnabled = controls.enableDamping;
            controls.enableDamping = false;
            controls.target.copy(finalTarget);
            camera.position.copy(finalPosition);
            controls.update();
            controls.enableDamping = dampingEnabled;
            camera.lookAt(controls.target);
            controls.enabled = true;
            if (container) container.style.cursor = 'default';
          }
        }
      }
      cameraAnimationFrames[animationId] = requestAnimationFrame(step);
    },
    getSunInfo: function () {
      var declMap = { winter: -23.44, equinox: 0.0, summer: 23.44 };
      var decl = (declMap[currentSeason] || 0.0) * Math.PI / 180;
      var lat = center.lat * Math.PI / 180;
      var hourAngle = (currentHour - 12.0) * 15 * Math.PI / 180;
      var sinAlt = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hourAngle);
      var alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
      var cosAz = (Math.sin(decl) - Math.sin(lat) * sinAlt) / (Math.cos(lat) * Math.cos(alt));
      var az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
      if (hourAngle > 0) az = 2 * Math.PI - az;
      var nightMode = alt <= 0;
      var bodyAz = nightMode ? (az + Math.PI) % (Math.PI * 2) : az;
      var bodyAlt = nightMode ? -alt : alt;
      return {
        azimuthDeg: Math.round((bodyAz * 180 / Math.PI) % 360),
        altitudeDeg: Math.round(bodyAlt * 180 / Math.PI),
        hour: currentHour,
        season: currentSeason,
        isNightMode: nightMode,
        celestialBody: nightMode ? 'moon' : 'sun'
      };
    },
    // ★ [기능 3] 층별 입체 단면 분해 뷰 (Exploded View) 토글 및 상태 확인 메서드 ★
    toggleExplode: function (forceState) {
      if (isPOVMode) exitFloorPOV(); // 조망 뷰 모드 중 단면 분해 시 조망 뷰 우선 안전 종료
      if (forceState !== undefined) {
        isExplodedState = !!forceState;
      } else {
        isExplodedState = !isExplodedState;
      }
      var targetGap = isExplodedState ? 1.2 : 0.0;
      animateExplodeGap(targetGap, 600);
      return isExplodedState;
    },
    isExploded: function () {
      return isExplodedState;
    },
    // ★ [기능 2] 세대 조망권 뷰 (Floor POV) 제어 메서드 ★
    viewFloorPOV: function (floorMesh, subMode) {
      viewFloorPOV(floorMesh, subMode);
    },
    setPOVSubMode: function (mode) {
      setPOVSubMode(mode);
    },
    exitFloorPOV: function () {
      exitFloorPOV();
    },
    isPOVMode: function () {
      return isPOVMode;
    },
    setUnitOrientation: function (orientationKey) {
      if (!isPOVMode || !activePOVFloor) return null;
      var targetUnit = activePOVFloor;
      if (!targetUnit.userData) targetUnit.userData = {};
      if (!orientationKey || orientationKey === 'auto' || !UNIT_ORIENTATIONS[orientationKey]) {
        targetUnit.userData.manualOrientationKey = null;
      } else {
        targetUnit.userData.manualOrientationKey = orientationKey;
      }
      targetUnit.userData.directSunlightFacade = null;
      targetUnit.userData.directSunlightSampleOrigins = null;
      directSunTimelineCacheKey = null;
      directSunTimelineCacheValues = null;
      directSunTimelinePendingKey = null;

      var orientation = getEffectiveUnitOrientation(targetUnit);
      updateDirectSunlightIndex();

      if (currentPOVSubMode === 'outward') {
        povYaw = orientation.yaw;
        povPitch = -0.14;
        var targetEyePos = getBalconyEyePosition(targetUnit);
        var lookX = Math.sin(povYaw) * Math.cos(povPitch);
        var lookY = Math.sin(povPitch);
        var lookZ = Math.cos(povYaw) * Math.cos(povPitch);
        var camTarget = new THREE.Vector3(
          targetEyePos.x + lookX * 80.0,
          targetEyePos.y + lookY * 80.0,
          targetEyePos.z + lookZ * 80.0
        );
        animatePOVCameraTo(targetEyePos, camTarget, 420, currentPOVFOV);
        if (typeof window.onPOVLookChange === 'function') {
          window.onPOVLookChange(povYaw, povPitch);
        }
      }

      return {
        orientationKey: orientation.key,
        defaultOrientationKey: orientation.defaultKey,
        isManualOrientation: orientation.isManual,
        orientationLabel: orientation.label,
        povYaw: povYaw,
        povPitch: povPitch
      };
    },
    focusDong: function (dongKey) {
      activeFocusedDong = dongKey || 'all';

      // 3) 카메라 각도(각도/방향/거리)는 100% 그대로 유지하고, 포커스된 대상을 화면 중앙에 위치하도록 카메라 팬(Pan) 이동
      var curOffset = new THREE.Vector3().subVectors(camera.position, controls.target);

      if (!dongKey || dongKey === 'all') {
        // 전체 복원
        interactiveFloors.forEach(function (m) {
          restoreUnitVisualState(m);
        });
        rooftopDetailMeshes.forEach(function (rm) {
          rm.material = rm.userData.defaultMaterial;
        });
        scene.traverse(function (obj) {
          if (obj.isSprite && obj.userData && obj.userData.isDongLabel) {
            obj.userData.baseOpacity = 1.0;
          }
        });
        updateDynamicDongLabels(true);

        // 단지 중앙으로 부드럽게 복귀 (카메라 각도 유지)
        var newTarget = new THREE.Vector3(complexCenterX, complexMaxHeight * 0.40, complexCenterZ);
        var newCamPos = new THREE.Vector3().addVectors(newTarget, curOffset);
        this.animateCameraTo(newCamPos, newTarget, 600);
      } else {
        var centerPos = dongCenters[dongKey];
        if (centerPos) {
          // 특정 동 선택: 선택된 동만 원본 PBR 재질 유지, 나머지 모든 동은 투명 회색(dim) 처리
          interactiveFloors.forEach(function (m) {
            restoreUnitVisualState(m);
          });
          rooftopDetailMeshes.forEach(function (rm) {
            rm.material = (rm.userData.dong === dongKey)
              ? rm.userData.defaultMaterial
              : (Array.isArray(rm.userData.defaultMaterial) ? [aptDimMat, aptDimMat] : aptDimMat);
          });

          // 동 라벨: 선택된 동 배지만 1.0 유지, 나머지 동 배지는 0.20으로 dim
          scene.traverse(function (obj) {
            if (obj.isSprite && obj.userData && obj.userData.isDongLabel) {
              obj.userData.baseOpacity = (obj.userData.dongKey === dongKey) ? 1.0 : 0.20;
            }
          });
          updateDynamicDongLabels(true);

          // 카메라 각도는 온전히 유지한 채, 선택된 동의 3D 중심을 화면 정중앙(target)으로 부드럽게 이동
          var newTarget = new THREE.Vector3(centerPos.x, centerPos.y, centerPos.z);
          var newCamPos = new THREE.Vector3().addVectors(newTarget, curOffset);
          this.animateCameraTo(newCamPos, newTarget, 600);
        }
      }
    },
    getDongList: function () {
      return Object.keys(dongMeshes).sort(function (a, b) {
        return a.localeCompare(b, 'ko', { numeric: true });
      });
    },
    getPOVUnitOptions: function () {
      return interactiveFloors.map(function (mesh) {
        var unit = mesh.userData || {};
        return {
          dong: String(unit.dong || ''),
          dongName: unit.dongName || String(unit.dong || ''),
          floor: Number(unit.floor) || 1,
          hoName: unit.hoName || '',
          lineNum: Number(unit.lineNum) || 0
        };
      }).filter(function (unit) {
        return unit.dong && unit.hoName;
      }).sort(function (a, b) {
        return a.dong.localeCompare(b.dong, 'ko', { numeric: true }) ||
          a.floor - b.floor || a.lineNum - b.lineNum;
      });
    },
    selectPOVUnit: function (dongKey, floor, hoName) {
      if (!isPOVMode) return false;
      var selectedUnit = interactiveFloors.find(function (mesh) {
        var unit = mesh.userData || {};
        return String(unit.dong) === String(dongKey) &&
          Number(unit.floor) === Number(floor) &&
          unit.hoName === hoName;
      });
      if (!selectedUnit) return false;
      viewFloorPOV(selectedUnit, currentPOVSubMode);
      return true;
    },
    // 아파트 층별 저층/중층/고층 색상 동적 변경 및 조회 메서드
    setFloorColors: function (low, mid, high) {
      if (low) bandColors.low.set(low);
      if (mid) bandColors.mid.set(mid);
      if (high) bandColors.high.set(high);
      if (Array.isArray(aptSideStyleMats)) {
        aptSideStyleMats.forEach(function (sg) {
          if (low && Array.isArray(sg.low)) sg.low.forEach(function (m) { m.color.copy(bandColors.low); });
          if (mid && Array.isArray(sg.mid)) sg.mid.forEach(function (m) { m.color.copy(bandColors.mid); });
          if (high && Array.isArray(sg.high)) sg.high.forEach(function (m) { m.color.copy(bandColors.high); });
        });
      }
      interactiveFloors.forEach(function (m) {
        var b = m.userData.band;
        m.userData.baseColor.copy(bandColors[b]);
      });
    },
    getFloorColors: function () {
      return {
        low: '#' + bandColors.low.getHexString(),
        mid: '#' + bandColors.mid.getHexString(),
        high: '#' + bandColors.high.getHexString()
      };
    },
    scene: scene,
    camera: camera,
    controls: controls,
    infraGroups: infraGroups,
    neighborGroup: neighborGroup,
    setApartmentNeighborModels: function (models) {
      (models || []).forEach(function (model) {
        var complexCode = String(model.searchCode || model.code || '');
        var complexName = model.name || '';
        if (!complexCode || !complexName || apartmentNeighborLabels[complexCode]) return;

        var cObj = model.center;
        var cLng = null, cLat = null;
        if (Array.isArray(cObj) && cObj.length >= 2) {
          cLng = Number(cObj[0]) > 100 ? Number(cObj[0]) : Number(cObj[1]);
          cLat = Number(cObj[0]) > 100 ? Number(cObj[1]) : Number(cObj[0]);
        } else if (cObj && typeof cObj === 'object') {
          cLng = Number(cObj.lng !== undefined ? cObj.lng : cObj.x);
          cLat = Number(cObj.lat !== undefined ? cObj.lat : cObj.y);
        }
        if (!isFinite(cLng) || !isFinite(cLat)) return;

        var xy = toLocalXY(cLng, cLat);
        var label = createApartmentNeighborLabel(complexName);
        label.position.set(xy.x, 45, -xy.y);
        label.userData.isApartmentNeighborLabel = true;
        label.userData.complexCode = complexCode;
        label.visible = infraLabelsVisible;
        neighborGroup.add(label);
        apartmentNeighborLabels[complexCode] = label;
      });
    },
    toggleInfraLayer: function (layerKey, visible) {
      if (layerKey === 'neighbors' && neighborGroup) {
        var nextVisible = !!visible;
        var changed = neighborGroup.visible !== nextVisible;
        neighborGroup.visible = nextVisible;
        if (nextVisible) ensureOpenFreeMapContextBuildings();
        if (changed) invalidateDirectSunlight(true);
        return;
      }
      // 하위 호환 레거시 그룹 키 지원
      if (layerKey === 'school') {
        if (infraGroups.elementary) infraGroups.elementary.visible = !!visible;
        if (infraGroups.middle) infraGroups.middle.visible = !!visible;
        refreshOpenFreeMapInfraColors();
        return;
      }
      if (layerKey === 'shopping') {
        if (infraGroups.dept_mall) infraGroups.dept_mall.visible = !!visible;
        if (infraGroups.mart) infraGroups.mart.visible = !!visible;
        refreshOpenFreeMapInfraColors();
        return;
      }
      if (layerKey === 'transit') {
        if (infraGroups.subway) infraGroups.subway.visible = !!visible;
        return;
      }
      if (layerKey === 'polygon') {
        if (infraGroups.commercial) infraGroups.commercial.visible = !!visible;
        if (infraGroups.academy) infraGroups.academy.visible = !!visible;
        return;
      }
      if (layerKey === 'amenity') {
        if (infraGroups.hospital) infraGroups.hospital.visible = !!visible;
        if (infraGroups.park) infraGroups.park.visible = !!visible;
        if (infraGroups.bank) infraGroups.bank.visible = !!visible;
        refreshOpenFreeMapInfraColors();
        return;
      }
      // 11종 세부 레이어 키 직접 토글
      if (infraGroups && infraGroups[layerKey]) {
        infraGroups[layerKey].visible = !!visible;
        refreshOpenFreeMapInfraColors();
      }
    },
    setNeighborsVisible: function (visible) {
      if (!neighborGroup) return;
      var nextVisible = !!visible;
      var changed = neighborGroup.visible !== nextVisible;
      neighborGroup.visible = nextVisible;
      if (nextVisible) ensureOpenFreeMapContextBuildings();
      if (changed) invalidateDirectSunlight(true);
    },
    getNeighborsVisible: function () {
      return neighborGroup ? neighborGroup.visible : false;
    },
    setDongLabelsVisible: function (visible) {
      dongLabelsUserVisible = !!visible;
      updateDynamicDongLabels(true);
    },
    setInfraLabelsVisible: function (visible) {
      infraLabelsVisible = !!visible;
      if (infraGroups) {
        Object.keys(infraGroups).forEach(function (k) {
          var grp = infraGroups[k];
          if (!grp) return;
          grp.traverse(function (obj) {
            if (obj.isSprite) {
              obj.visible = infraLabelsVisible;
            }
          });
        });
      }
      if (neighborGroup) {
        neighborGroup.traverse(function (obj) {
          if (obj.isSprite && obj.userData && obj.userData.isApartmentNeighborLabel) {
            obj.visible = infraLabelsVisible;
          }
        });
      }
    },
    getInfraLabelsVisible: function () {
      return infraLabelsVisible;
    },
    setNormalMapLabelsVisible: function (visible) {
      var nextVal = !!visible;
      if (normalMapLabelsVisible === nextVal) return;
      normalMapLabelsVisible = nextVal;
      if (currentGroundMapType === 'normal' || currentGroundMapType === 'hybrid') {
        loadNaverMapGroundTexture(currentGroundMapType);
      }
    },
    getNormalMapLabelsVisible: function () {
      return normalMapLabelsVisible;
    },
    setNeighborTransparency: function (pct) {
      var clamped = Math.max(0, Math.min(85, Number(pct) || 0));
      neighborTransparencyPct = clamped;
      applyNeighborTransparency(false);
    },
    getNeighborTransparency: function () {
      return neighborTransparencyPct;
    },
    shiftBalconyUnit: shiftBalconyUnit,
    setBalconyUnit: setBalconyUnit,
    getBalconyUnitInfo: function () {
      var curUnit = currentFloorUnits[currentBalconyUnitIdx] || activePOVFloor;
      return {
        units: currentFloorUnits,
        currentIndex: currentBalconyUnitIdx,
        currentUnit: getUnitInfo(curUnit)
      };
    },
    setPOVFOV: function (fov) {
      currentPOVFOV = Math.max(55, Math.min(105, fov));
      if (isPOVMode && currentPOVSubMode === 'outward') {
        camera.fov = currentPOVFOV;
        camera.updateProjectionMatrix();
      }
      if (typeof window.onPOVFOVChange === 'function') {
        window.onPOVFOVChange(currentPOVFOV);
      }
    },
    getPOVFOV: function () {
      return currentPOVFOV;
    },
    toggleBalconyFrame: function () {
      isBalconyFrameEnabled = !isBalconyFrameEnabled;
      var overlay = document.getElementById('balcony-2d-frame-overlay');
      if (overlay) {
        overlay.style.display = (isBalconyFrameEnabled && isPOVMode && currentPOVSubMode === 'outward') ? 'block' : 'none';
      }
      return isBalconyFrameEnabled;
    },
    setBalconyFrameVisible: function (visible) {
      isBalconyFrameEnabled = !!visible;
      var overlay = document.getElementById('balcony-2d-frame-overlay');
      if (overlay) {
        overlay.style.display = (isBalconyFrameEnabled && isPOVMode && currentPOVSubMode === 'outward') ? 'block' : 'none';
      }
    },
    isBalconyFrameVisible: function () {
      return isBalconyFrameEnabled;
    },
    setRadiusRingsVisible: function (visible) {
      if (radiusRingsGroup) radiusRingsGroup.visible = !!visible;
    },
    getRadiusRingsVisible: function () {
      return radiusRingsGroup ? radiusRingsGroup.visible : true;
    },
    setTerrainEnabled: function (enabled) {
      terrainEnabled = !!enabled;
      if (terrainEnabled) {
        loadTerrariumDEMAndApply();
      } else {
        applyTerrainToGround();
        applyTerrainToSceneObjects();
      }
    },
    getTerrainEnabled: function () {
      return terrainEnabled;
    },
    renderOnce: function () {
      renderer.render(scene, camera);
    },
    prepareCaptureViewport: function (targetW, targetH) {
      var curW = container.clientWidth || window.innerWidth;
      var curH = container.clientHeight || window.innerHeight;
      var w = Number(targetW) || curW;
      var h = Number(targetH) || curH;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
      return { width: curW, height: curH };
    },
    captureWebGLFrame: function (targetW, targetH, targetScale) {
      var curW = container.clientWidth || window.innerWidth;
      var curH = container.clientHeight || window.innerHeight;
      var curDpr = renderer.getPixelRatio();
      var w = Number(targetW) || curW;
      var h = Number(targetH) || curH;
      var s = Number(targetScale) || 1.5;
      try {
        renderer.setPixelRatio(s);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      } finally {
        renderer.setPixelRatio(curDpr);
        camera.aspect = curW / curH;
        camera.updateProjectionMatrix();
        renderer.setSize(curW, curH, true);
        renderer.render(scene, camera);
      }
    },
    restoreCaptureViewport: function () {
      var curW = container.clientWidth || window.innerWidth;
      var curH = container.clientHeight || window.innerHeight;
      camera.aspect = curW / curH;
      camera.updateProjectionMatrix();
      renderer.setSize(curW, curH, true);
      renderer.render(scene, camera);
    },
    captureScreenshot: function () {
      try {
        renderer.render(scene, camera);
        var dataUrl = renderer.domElement.toDataURL('image/png');
        var rawName = String((data3d && (data3d.complexName || data3d.name)) || '리얼Fly맵').trim();
        var safeName = rawName.replace(/[\\/:*?"<>|]/g, '_');
        var now = new Date();
        var pad = function (n) { return String(n).padStart(2, '0'); };
        var ts = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '_' + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());
        var filename = safeName + '_리얼Fly맵_' + ts + '.png';
        var link = document.createElement('a');
        link.download = filename;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return { ok: true, filename: filename };
      } catch (err) {
        console.error('[Complex3DView] 스크린캡쳐 실패:', err);
        return { ok: false, error: err && err.message ? err.message : String(err) };
      }
    },
    getInfraStats: function () {
      return {
        elementary: infraGroups.elementary ? infraGroups.elementary.children.length : 0,
        middle: infraGroups.middle ? infraGroups.middle.children.length : 0,
        dept_mall: infraGroups.dept_mall ? infraGroups.dept_mall.children.length : 0,
        mart: infraGroups.mart ? infraGroups.mart.children.length : 0,
        subway: infraGroups.subway ? infraGroups.subway.children.length : 0,
        commercial: infraGroups.commercial ? infraGroups.commercial.children.length : 0,
        academy: infraGroups.academy ? infraGroups.academy.children.length : 0,
        hospital: infraGroups.hospital ? infraGroups.hospital.children.length : 0,
        park: infraGroups.park ? infraGroups.park.children.length : 0,
        bank: infraGroups.bank ? infraGroups.bank.children.length : 0,
        neighbors: neighborGroup ? Math.floor(neighborGroup.children.length / 2) : 0
      };
    },
    destroy: function () {
      isAnimating = false;
      constantScreenBillboards = [];
      window.removeEventListener('resize', onResize);
      container.removeEventListener('mousemove', onMouseMove);
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMovePOV);
      container.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('wheel', onWheelPOV);
      window.removeEventListener('keydown', onKeyDown);
      renderer.dispose();
      container.innerHTML = "";
    }
  };

  return complex3d_instance;
}
