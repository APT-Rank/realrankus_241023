/**
 * RealRankus 2027 Nationwide Transport Display Helper
 * - Automatically branches between Metro/Gwangyeoksi (SUBWAY/Transit) and Provincial 135 Sigungu (CAR/Wide-Transit)
 * - 100% backward compatible for historical months (selectedMonth < 202701)
 * - Zero middle dots across all formatted UI strings
 */
(function (global) {
  "use strict";

  var PROVINCIAL_LINE_MARKERS = [
    "고속도로 IC",
    "KTX/SRT",
    "버스터미널",
    "공항/광역",
    "Highway IC",
    "Bus Terminal",
    "Airport"
  ];

  var METRO_REGION_NAMES = {
    Seoul: true,
    Gyeonggi: true,
    Incheon: true,
    Busan: true,
    Daegu: true,
    Daejeon: true,
    Gwangju: true
  };

  function getSelectedMonth(explicitMonth) {
    if (explicitMonth !== undefined && explicitMonth !== null && explicitMonth !== "") {
      return Number(explicitMonth) || 0;
    }
    if (typeof global.selectedMonth !== "undefined" && global.selectedMonth) {
      return Number(global.selectedMonth) || 0;
    }
    return 0;
  }

  function isEnglish(explicitIsEn) {
    if (typeof explicitIsEn === "boolean") return explicitIsEn;
    if (typeof global.isEn !== "undefined") return !!global.isEn;
    try {
      if (global.location && global.location.pathname && global.location.pathname.indexOf("/en/") !== -1) {
        return true;
      }
      if (global.localStorage && global.localStorage.getItem("selectedLanguage") === "en") {
        return true;
      }
    } catch (e) {}
    return false;
  }

  function tr(key, fallback, tFn) {
    var fn = typeof tFn === "function"
      ? tFn
      : (typeof global.tSafe === "function" ? global.tSafe : (typeof global.t === "function" ? global.t : null));
    if (fn) {
      try {
        var val = fn(key, fallback);
        if (val && val !== key) return val;
      } catch (e) {}
    }
    return fallback;
  }

  function cleanBracketList(val) {
    if (val === undefined || val === null) return "";
    if (Array.isArray(val)) {
      return val.filter(function (v) {
        return v !== null && v !== undefined && String(v).trim() !== "" && String(v).trim().toUpperCase() !== "NA";
      }).join(", ");
    }
    var s = String(val).trim();
    if (!s || s.toUpperCase() === "NA" || s === "null" || s === "undefined") return "";
    return s.replace(/^\[|\]$/g, "").replace(/'/g, "").replace(/"/g, "").replace(/\s*,\s*/g, ", ").trim();
  }

  function hasTransportData(item) {
    if (!item || typeof item !== "object") return false;
    var sa = item["역세권여부"];
    if (sa !== undefined && sa !== null) {
      var saStr = String(sa).trim();
      if (saStr !== "" && saStr.toUpperCase() !== "NA" && saStr !== "null" && saStr !== "undefined") {
        return true;
      }
    }
    var st = item["가까운역이름"];
    if (st !== undefined && st !== null) {
      var stStr = String(st).trim();
      if (stStr !== "" && stStr.toUpperCase() !== "NA" && stStr !== "null" && stStr !== "undefined") {
        return true;
      }
    }
    var score = Number(item["교통총점"]);
    if (isFinite(score) && score > 0) return true;
    return false;
  }

  function isProvincialTransport(item, explicitMonth) {
    if (!item || typeof item !== "object") return false;
    var ym = getSelectedMonth(explicitMonth);
    if (ym > 0 && ym < 202701) return false;

    var sa = String(item["역세권여부"] || "").trim();
    if (sa.indexOf("자차") === 0) return true;

    var lineStr = cleanBracketList(item["역노선"]) + " " + cleanBracketList(item["Line_EN"]);
    for (var i = 0; i < PROVINCIAL_LINE_MARKERS.length; i++) {
      if (lineStr.indexOf(PROVINCIAL_LINE_MARKERS[i]) !== -1) {
        return true;
      }
    }
    return false;
  }

  function getProvincialMarkerType(item) {
    var lineStr = cleanBracketList(item && item["역노선"]) + " " + cleanBracketList(item && item["Line_EN"]);
    if (lineStr.indexOf("KTX") !== -1 || lineStr.indexOf("SRT") !== -1) return "KTX";
    if (lineStr.indexOf("고속도로") !== -1 || lineStr.indexOf("IC") !== -1) return "IC";
    if (lineStr.indexOf("터미널") !== -1 || lineStr.indexOf("Bus") !== -1) return "BUS";
    return "CAR";
  }

  function extractDriveMinutes(item) {
    var sa = String((item && item["역세권여부"]) || "");
    var m = sa.match(/(\d+(?:\.\d+)?)\s*분/);
    return m ? Number(m[1]) : null;
  }

  function formatDistance(distMeters, isProv) {
    var n = Number(distMeters);
    if (!isFinite(n) || n <= 0) return "";
    if (isProv && n >= 1000) {
      return (n / 1000).toFixed(1) + "km";
    }
    return Math.round(n) + "m";
  }

  function formatNearestNameOnly(item, explicitIsEn, explicitMonth) {
    if (!item || !hasTransportData(item)) return "--";
    var en = isEnglish(explicitIsEn);
    var prov = isProvincialTransport(item, explicitMonth);

    var rawKo = String(item["가까운역이름"] || "").trim();
    var rawEn = String(item["closest_station"] || "").trim();
    if (!rawKo || rawKo.toUpperCase() === "NA") rawKo = "";
    if (!rawEn || rawEn.toUpperCase() === "NA") rawEn = "";

    if (prov) {
      return en ? (rawEn || rawKo || "--") : (rawKo || "--");
    }

    if (en) {
      return rawEn || rawKo || "--";
    }
    if (!rawKo) return "--";
    var suffix = tr("ui.report.station_suffix", "역");
    if (suffix && rawKo.slice(-suffix.length) === suffix) return rawKo;
    return rawKo + suffix;
  }

  function formatNearestTransit(item, explicitIsEn, explicitMonth) {
    if (!item || !hasTransportData(item)) return "--";
    var en = isEnglish(explicitIsEn);
    var prov = isProvincialTransport(item, explicitMonth);
    var name = formatNearestNameOnly(item, en, explicitMonth);
    var distStr = formatDistance(item["가까운역거리"], prov);

    if (prov) {
      var mins = extractDriveMinutes(item);
      var parts = [];
      if (mins !== null && isFinite(mins)) {
        parts.push(en ? (Math.round(mins) + " min drive") : ("자차 " + Math.round(mins) + "분"));
      }
      if (distStr) parts.push(distStr);
      return parts.length ? (name + " (" + parts.join(", ") + ")") : name;
    }

    if (distStr) {
      return en ? (name + " (" + distStr + ")") : (name + "(" + distStr + ")");
    }
    return name;
  }

  function formatStationLines(item, explicitIsEn) {
    if (!item) return "";
    var en = isEnglish(explicitIsEn);
    var raw = en ? (item["Line_EN"] || item["역노선"]) : item["역노선"];
    return cleanBracketList(raw);
  }

  function formatHubNames(item, slot, explicitIsEn) {
    if (!item) return "";
    var en = isEnglish(explicitIsEn);
    var raw = slot === "30m"
      ? (en ? (item["Key_stations_30m"] || item["30분거점역이름"]) : item["30분거점역이름"])
      : (en ? (item["Key_stations_1h"] || item["1시간거점역이름"]) : item["1시간거점역이름"]);
    return cleanBracketList(raw);
  }

  function getTransportLabels(item, explicitIsEn, explicitMonth, tFn) {
    var en = isEnglish(explicitIsEn);
    var ym = getSelectedMonth(explicitMonth);
    var prov = isProvincialTransport(item, ym);
    var isV2 = (ym === 0 || ym >= 202701);

    if (prov) {
      return {
        isProvincial: true,
        markerType: getProvincialMarkerType(item),
        nearestLabel: tr("ui.report.nearest_wide_transit_label", en ? "Nearest Transit Hub" : "가장 가까운 광역교통", tFn),
        nearestShortLabel: en ? "Transit Hub" : "광역교통",
        label30m: tr("ui.report.car_30m_label", en ? "Work Hubs within 30 min (Car)" : "자차 30분 이내 출근 거점", tFn),
        shortLabel30m: en ? "30m (Car)" : "자차30분",
        label1h: tr("ui.report.car_1h_label", en ? "Regional Hubs within 1 hr (Car)" : "자차 1시간 이내 광역 거점", tFn),
        shortLabel1h: en ? "1h (Car)" : "자차1시간",
        areaLabel: tr("ui.wide_transit_access_label", en ? "Transit Access" : "광역교통 접근성", tFn),
        guideHtml: tr(
          "ui.report.transport_guide_provincial",
          en
            ? "Nearest regional transit (KTX/SRT, Highway IC, Bus Terminal) and commuting hubs are based on weekday rush-hour driving times (Thu 08:00 departure).<br>Measured data is refreshed every 6 months."
            : "가장 가까운 광역교통(KTX/SRT, 고속도로 IC, 버스터미널) 및 주요 출근 거점은 평일 출근시간(목요일 08:00 출발) 자차 이동 기준입니다.<br>실측 데이터는 6개월 주기로 갱신됩니다.",
          tFn
        )
      };
    }

    var guideHtml;
    if (ym > 0 && ym < 202411) {
      guideHtml = tr(
        "ui.report.transport_guide_google",
        en
          ? "Nearest station is calculated by straight-line distance.<br>Key stations represent stations with high disembarking volume in weekday rush hours.<br>Travel times are based on Google transit data."
          : "가장 가까운 역은 직선거리로 계산됩니다.<br>주요역은 평일 출근시간대 하차인원이 가장 많은 역을 의미합니다.<br>30분, 1시간 이동 거리는 구글 대중교통 이동 시간 정보를 사용합니다.",
        tFn
      );
    } else if (isV2) {
      guideHtml = tr(
        "ui.report.transport_guide_v2027",
        en
          ? "Nearest station is calculated by straight-line distance.<br>Key hubs represent major business and tech employment centers, measured by weekday rush-hour (08:00 departure) T-MAP public transit times."
          : "가장 가까운 역은 직선거리로 계산됩니다.<br>주요 거점은 수도권과 광역시 핵심 업무지구 및 첨단 일자리 거점을 의미하며, 평일 출근시간(08:00 출발) T-MAP 대중교통 이동 시간 정보를 사용합니다.",
        tFn
      );
    } else {
      guideHtml = tr(
        "ui.report.transport_guide_tmap",
        en
          ? "Nearest station is calculated by straight-line distance.<br>Key stations represent stations with high disembarking volume in weekday rush hours.<br>Travel times are based on T-MAP transit data."
          : "가장 가까운 역은 직선거리로 계산됩니다.<br>주요역은 평일 출근시간대 하차인원이 가장 많은 역을 의미합니다.<br>30분, 1시간 이동 거리는 T-MAP 대중교통 이동 시간 정보를 사용합니다.",
        tFn
      );
    }

    return {
      isProvincial: false,
      markerType: "SUBWAY",
      nearestLabel: tr("ui.report.nearest_station_label", en ? "Nearest Station" : "가장 가까운 역", tFn),
      nearestShortLabel: en ? "Station" : "가까운역",
      label30m: isV2
        ? tr("ui.report.hub_30m_label", en ? "Key Hubs within 30 min" : "30분 이내 도착 가능 주요 거점", tFn)
        : tr("ui.report.station_30m_label", en ? "Key stations within 30 min" : "30분 이내 도착 가능 주요역", tFn),
      shortLabel30m: en ? "30m" : "30분거점",
      label1h: isV2
        ? tr("ui.report.hub_1h_label", en ? "Key Hubs within 1 hour" : "1시간 이내 도착 가능 주요 거점", tFn)
        : tr("ui.report.station_1h_label", en ? "Key stations within 1 hour" : "1시간 이내 도착 가능 주요역", tFn),
      shortLabel1h: en ? "1h" : "1시간거점",
      areaLabel: tr("ui.station_area_label", en ? "Station Area Status" : "역세권 여부", tFn),
      guideHtml: guideHtml
    };
  }

  function supportsTransportForDataset(regionName, dataArr, explicitMonth) {
    if (regionName && METRO_REGION_NAMES[regionName]) return true;
    var ym = getSelectedMonth(explicitMonth);
    if (ym > 0 && ym < 202701) return false;
    var list = Array.isArray(dataArr)
      ? dataArr
      : (dataArr && Array.isArray(dataArr.data) ? dataArr.data : null);
    if (!list) {
      if (global.aptData && Array.isArray(global.aptData.data)) list = global.aptData.data;
      else if (global.jsonData && Array.isArray(global.jsonData.data)) list = global.jsonData.data;
    }
    if (!list || !list.length) return false;
    var checkLen = Math.min(list.length, 30);
    for (var i = 0; i < checkLen; i++) {
      if (hasTransportData(list[i])) return true;
    }
    return false;
  }

  global.RRTransportHelper = {
    hasTransportData: hasTransportData,
    isProvincialTransport: isProvincialTransport,
    getProvincialMarkerType: getProvincialMarkerType,
    extractDriveMinutes: extractDriveMinutes,
    cleanBracketList: cleanBracketList,
    formatDistance: formatDistance,
    formatNearestNameOnly: formatNearestNameOnly,
    formatNearestTransit: formatNearestTransit,
    formatStationLines: formatStationLines,
    formatHubNames: formatHubNames,
    getTransportLabels: getTransportLabels,
    supportsTransportForDataset: supportsTransportForDataset
  };
})(typeof window !== "undefined" ? window : globalThis);
