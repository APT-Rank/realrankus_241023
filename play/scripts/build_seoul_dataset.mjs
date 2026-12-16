import fs from 'node:fs';
import path from 'node:path';

const SOURCE_DIR = 'D:/APT-Rank_Git/202612';
const OUTPUT_DIR = 'D:/APT-Rank_Git/play/app/public/data';

const DISTRICT_META = {
  '1111000000': { gu_name: '종로구', zone: '도심권', color: '#F6C6EA' },
  '1114000000': { gu_name: '중구', zone: '도심권', color: '#F9D5A7' },
  '1117000000': { gu_name: '용산구', zone: '한강벨트', color: '#FFD6A5' },
  '1120000000': { gu_name: '성동구', zone: '한강벨트', color: '#CAFFBF' },
  '1121500000': { gu_name: '광진구', zone: '한강벨트', color: '#9BF6FF' },
  '1123000000': { gu_name: '동대문구', zone: '동북권', color: '#C9F4AA' },
  '1126000000': { gu_name: '중랑구', zone: '동북권', color: '#D8F3DC' },
  '1129000000': { gu_name: '성북구', zone: '동북권', color: '#E2ECE9' },
  '1130500000': { gu_name: '강북구', zone: '동북권', color: '#D4E2D4' },
  '1132000000': { gu_name: '도봉구', zone: '동북권', color: '#CDEAC0' },
  '1135000000': { gu_name: '노원구', zone: '동북권', color: '#B7E4C7' },
  '1138000000': { gu_name: '은평구', zone: '서북권', color: '#E4F9F5' },
  '1141000000': { gu_name: '서대문구', zone: '서북권', color: '#D0F4DE' },
  '1144000000': { gu_name: '마포구', zone: '한강벨트', color: '#A9DEF9' },
  '1147000000': { gu_name: '양천구', zone: '서남권', color: '#FCF6BD' },
  '1150000000': { gu_name: '강서구', zone: '서남권', color: '#E9EDC9' },
  '1153000000': { gu_name: '구로구', zone: '서남권', color: '#FAEDCD' },
  '1154500000': { gu_name: '금천구', zone: '서남권', color: '#FDE2E4' },
  '1156000000': { gu_name: '영등포구', zone: '서남권', color: '#BEE1E6' },
  '1159000000': { gu_name: '동작구', zone: '서남권', color: '#DFE7FD' },
  '1162000000': { gu_name: '관악구', zone: '서남권', color: '#EAD5E6' },
  '1165000000': { gu_name: '서초구', zone: '강남권', color: '#FFADAD' },
  '1168000000': { gu_name: '강남구', zone: '강남권', color: '#FFCFD2' },
  '1171000000': { gu_name: '송파구', zone: '강남권', color: '#FFC8DD' },
  '1174000000': { gu_name: '강동구', zone: '강남권', color: '#BDE0FE' },
};

function parseAreaEntry(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  // Format: "24평(82.01)"
  const match = trimmed.match(/([\d.]+)평\(([\d.]+)\)/);
  if (!match) return null;
  const pyeong = Number(match[1]);
  const sqm = Number(match[2]);
  if (!Number.isFinite(sqm) || sqm <= 0) return null;
  return { pyeong, sqm };
}

function parseSalesEntry(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('없음')) return null;
  // Format: "67.0억 (2026-02-12)" or "8.5억 (2025-11-01)"
  const match = trimmed.match(/([\d.]+)\s*억(?:\s*\(([^)]+)\))?/);
  if (!match) return null;
  const eok = Number(match[1]);
  if (!Number.isFinite(eok) || eok <= 0) return null;
  const priceKrw = Math.round(eok * 100_000_000);
  return { price: priceKrw, date: match[2] || null };
}

function extractLegalDong(address) {
  if (!address || typeof address !== 'string') return '';
  const parts = address.trim().split(/\s+/);
  // e.g. "서울시 강남구 청담동 134-18"
  return parts[2] || '';
}

function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const files = fs
    .readdirSync(SOURCE_DIR)
    .filter((f) => /^11\d+_Seoul_.*\.json$/.test(f))
    .sort();

  const properties = [];
  const districtStats = {};
  let droppedNoCoords = 0;
  let normalCount = 0;
  let incompleteCount = 0;
  const seenIds = new Set();

  for (const file of files) {
    const code = file.split('_')[0];
    const meta = DISTRICT_META[code];
    if (!meta) continue;

    const rawJson = JSON.parse(fs.readFileSync(path.join(SOURCE_DIR, file), 'utf8'));
    const rows = Array.isArray(rawJson.data) ? rawJson.data : [];

    if (!districtStats[meta.gu_name]) {
      districtStats[meta.gu_name] = {
        gu_code: code,
        gu_name: meta.gu_name,
        zone: meta.zone,
        color: meta.color,
        total_count: 0,
        normal_count: 0,
        incomplete_count: 0,
        avg_price: 0,
        min_price: Infinity,
        max_price: 0,
        price_sum: 0,
        cx_sum: 0,
        cy_sum: 0,
        dongs: new Set(),
      };
    }
    const stat = districtStats[meta.gu_name];

    for (const row of rows) {
      const x = Number(row.X);
      const y = Number(row.Y);
      if (!Number.isFinite(x) || !Number.isFinite(y) || x === 0 || y === 0) {
        droppedNoCoords++;
        continue;
      }

      const rawCode = row['검색코드'];
      const propertyId = rawCode != null ? String(rawCode).trim() : '';
      if (!propertyId || seenIds.has(propertyId)) continue;
      seenIds.add(propertyId);

      const areaTokens = typeof row.area_info === 'string' ? row.area_info.split(',') : [];
      const salesTokens = typeof row.sales_info === 'string' ? row.sales_info.split(',') : [];

      let repIdx = -1;
      let bestDiff = Infinity;
      let repArea = null;

      for (let i = 0; i < areaTokens.length; i++) {
        const parsed = parseAreaEntry(areaTokens[i]);
        if (!parsed) continue;
        const diff = Math.abs(parsed.sqm - 84.0);
        if (diff < bestDiff) {
          bestDiff = diff;
          repIdx = i;
          repArea = parsed;
        }
      }

      // Strict Zero Fallback: only sales_info[repIdx] is allowed
      const salesAtRep = repIdx >= 0 && repIdx < salesTokens.length ? parseSalesEntry(salesTokens[repIdx]) : null;
      const isNormal = Boolean(repArea && salesAtRep && salesAtRep.price > 0);

      const legalDong = extractLegalDong(row['법정동주소']);
      const householdCount = Number.isFinite(Number(row['세대수'])) ? Math.round(Number(row['세대수'])) : 0;
      const valueScore = Number.isFinite(Number(row['가치 총점'])) ? Number(Number(row['가치 총점']).toFixed(1)) : 50;
      const buildYear = typeof row['준공년월'] === 'string' ? row['준공년월'].slice(0, 4) : '';
      const station = typeof row['가까운역이름'] === 'string' ? row['가까운역이름'] : '';

      const prop = {
        property_id: propertyId,
        complex_name: String(row['아파트명'] || '이름없음').trim(),
        gu_name: meta.gu_name,
        zone: meta.zone,
        legal_dong: legalDong,
        property_status: isNormal ? 'NORMAL' : 'INCOMPLETE',
        tradable: isNormal,
        household_count: householdCount,
        representative_area_sqm: repArea ? repArea.sqm : null,
        representative_area_pyeong: repArea ? repArea.pyeong : null,
        representative_area_index: repIdx >= 0 ? repIdx : null,
        initial_price: isNormal ? salesAtRep.price : null,
        initial_price_date: isNormal ? salesAtRep.date : null,
        x: Number(x.toFixed(6)),
        y: Number(y.toFixed(6)),
        closest_station: station,
        value_score: valueScore,
        build_year: buildYear,
        han_river: Number(row['한강'] || 0) > 0,
      };

      properties.push(prop);
      stat.total_count++;
      stat.cx_sum += x;
      stat.cy_sum += y;
      if (legalDong) stat.dongs.add(legalDong);

      if (isNormal) {
        normalCount++;
        stat.normal_count++;
        stat.price_sum += salesAtRep.price;
        if (salesAtRep.price < stat.min_price) stat.min_price = salesAtRep.price;
        if (salesAtRep.price > stat.max_price) stat.max_price = salesAtRep.price;
      } else {
        incompleteCount++;
        stat.incomplete_count++;
      }
    }
  }

  const districts = Object.values(districtStats).map((s) => ({
    gu_code: s.gu_code,
    gu_name: s.gu_name,
    zone: s.zone,
    color: s.color,
    total_count: s.total_count,
    normal_count: s.normal_count,
    incomplete_count: s.incomplete_count,
    avg_price: s.normal_count > 0 ? Math.round(s.price_sum / s.normal_count) : 0,
    min_price: s.min_price === Infinity ? 0 : s.min_price,
    max_price: s.max_price,
    cx: s.total_count > 0 ? Number((s.cx_sum / s.total_count).toFixed(5)) : 126.978,
    cy: s.total_count > 0 ? Number((s.cy_sum / s.total_count).toFixed(5)) : 37.566,
    dong_count: s.dongs.size,
  }));

  const baseline = {
    source_dataset_version: '202612_SEOUL_25GU',
    generated_at: new Date().toISOString(),
    district_count: districts.length,
    total: properties.length,
    normal: normalCount,
    incomplete: incompleteCount,
    dropped_no_coords: droppedNoCoords,
  };

  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'seoul_districts.json'),
    JSON.stringify({ baseline, districts }, null, 2),
    'utf8'
  );

  // Compact properties file for fast client load
  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'seoul_properties.json'),
    JSON.stringify({ baseline, properties }),
    'utf8'
  );

  console.log('Seoul 25-district dataset built successfully:');
  console.log(JSON.stringify(baseline, null, 2));
}

main();
