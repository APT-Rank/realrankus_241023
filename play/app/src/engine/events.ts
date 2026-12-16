export interface UrbanDevEvent {
  id: string;
  gu_name: string;
  title: string;
  category: '교통' | '재건축' | '상권' | '공원';
  rumor_period: number;
  review_period: number;
  construction_period: number;
  complete_period: number;
  rumor_hint: string;
  news_headline: string;
  qol_bonus: number;
}

export const SEOUL_URBAN_DEV_EVENTS: UrbanDevEvent[] = [
  {
    id: 'dev_yongsan_park',
    gu_name: '용산구',
    title: '용산 국제업무지구 & 숲공원',
    category: '공원',
    rumor_period: 2,
    review_period: 14,
    construction_period: 36,
    complete_period: 72,
    rumor_hint: '용산 일대 대형 생태 숲공원과 복합 환승역 설계안이 돌고 있어요!',
    news_headline: '용산 국제업무지구·생태공원 조성 행정 검토 공식 착수',
    qol_bonus: 5,
  },
  {
    id: 'dev_seongsu_tech',
    gu_name: '성동구',
    title: '성수 크리에이티브 수변 테크밸리',
    category: '상권',
    rumor_period: 0,
    review_period: 12,
    construction_period: 28,
    complete_period: 60,
    rumor_hint: '성수동 한강변 일대에 글로벌 크리에이티브 캠퍼스 입주 소문이 들려요!',
    news_headline: '성동구 성수 수변 테크밸리 지구단위계획 확정',
    qol_bonus: 4,
  },
  {
    id: 'dev_nowon_gtx',
    gu_name: '노원구',
    title: '동북권 GTX-C 광역급행 환승센터',
    category: '교통',
    rumor_period: 4,
    review_period: 18,
    construction_period: 42,
    complete_period: 84,
    rumor_hint: '창동·노원 일대 광역급행철도 복합 환승센터 조기 착공설이 퍼지고 있어요!',
    news_headline: '노원·동북권 GTX 환승허브 착공 일정 발표',
    qol_bonus: 5,
  },
  {
    id: 'dev_mokdong_redev',
    gu_name: '양천구',
    title: '목동 신시가지 정원도시 재건축',
    category: '재건축',
    rumor_period: 6,
    review_period: 24,
    construction_period: 54,
    complete_period: 108,
    rumor_hint: '목동 일대 정밀안전진단 통과 및 정원형 단지 통합개발 루머가 있어요!',
    news_headline: '양천구 목동 정원도시 마스터플랜 행정 검토 돌입',
    qol_bonus: 4,
  },
  {
    id: 'dev_mapo_river',
    gu_name: '마포구',
    title: '마포 한강 문화산책로 & 트램',
    category: '교통',
    rumor_period: 1,
    review_period: 16,
    construction_period: 34,
    complete_period: 66,
    rumor_hint: '마포·상암~공덕을 잇는 친환경 트램과 수변 산책로 이야기가 나와요!',
    news_headline: '마포 한강 수변 트램 노선 검토 착수',
    qol_bonus: 4,
  },
  {
    id: 'dev_gangnam_gbd',
    gu_name: '강남구',
    title: '영동대로 지하 복합환승 & 광장',
    category: '교통',
    rumor_period: 8,
    review_period: 22,
    construction_period: 48,
    complete_period: 96,
    rumor_hint: '삼성~영동대로 지상 광장화와 6개 노선 통합 환승센터 일정이 앞당겨진대요!',
    news_headline: '강남 영동대로 복합환승센터 본격 착공',
    qol_bonus: 5,
  },
];

export function getUrbanDevStage(
  ev: UrbanDevEvent,
  period: number
): 'HIDDEN' | 'RUMOR' | 'REVIEW' | 'CONSTRUCTION' | 'COMPLETE' {
  if (period >= ev.complete_period) return 'COMPLETE';
  if (period >= ev.construction_period) return 'CONSTRUCTION';
  if (period >= ev.review_period) return 'REVIEW';
  if (period >= ev.rumor_period) return 'RUMOR';
  return 'HIDDEN';
}

export interface LifeEventOption {
  id: string;
  label: string;
  desc: string;
  effectSummary: string;
}

export interface LifeEventDefinition {
  id: string;
  trigger_period: number;
  age_label: string;
  title: string;
  story: string;
  options: LifeEventOption[];
}

export const LIFE_CYCLE_EVENTS: LifeEventDefinition[] = [
  {
    id: 'age_33_household',
    trigger_period: 36,
    age_label: '33세 (3년차)',
    title: '나의 서울 보금자리, 가구 형태를 정해요!',
    story: '서울 생활 3년차! 나 혼자 자유롭게 살지, 따뜻한 가족과 함께 가정을 꾸릴지 결정할 시기가 왔어요.',
    options: [
      {
        id: 'SINGLE',
        label: '1인 가구 유지',
        desc: '가벼운 생활비와 기동성으로 자산을 빠르게 키워요.',
        effectSummary: '생활비 1.0× 유지',
      },
      {
        id: 'FAMILY',
        label: '따뜻한 가족 확장',
        desc: '생활비는 늘지만 넓은 집(84㎡+) 실거주 시 큰 행복 보너스!',
        effectSummary: '생활비 +15%, 행복도 +10 보너스',
      },
    ],
  },
  {
    id: 'age_38_career',
    trigger_period: 96,
    age_label: '38세 (8년차)',
    title: '커리어의 큰 갈림길!',
    story: '어느덧 베테랑이 된 38세! 지금이 커리어 승부수를 띄울 절호의 타이밍이에요.',
    options: [
      {
        id: 'STABLE',
        label: '안정직 롱런',
        desc: '흔들림 없는 월급과 안정된 워라밸을 지켜요.',
        effectSummary: '소득 안정 유지, 스트레스 -10',
      },
      {
        id: 'JOB_HOP',
        label: '과감한 이직 도전',
        desc: '잠시 숨 고르기 후 매년 연봉 성장률이 크게 올라요!',
        effectSummary: '연봉 성장률 +0.8%p 영구 상승',
      },
      {
        id: 'STARTUP',
        label: '나만의 브랜드 창업',
        desc: '5,000만 원을 투자해 호황기에 폭발적 수익을 노려요.',
        effectSummary: '초기 5,000만 원 투자, 경기 연동 소득',
      },
    ],
  },
  {
    id: 'age_45_midlife',
    trigger_period: 180,
    age_label: '45세 (15년차)',
    title: '중년기, 배움과 유동성의 선택',
    story: '인생 반환점 45세! 집중 교육·자기투자로 삶의 깊이를 더할지, 현금을 쥐고 기회를 볼지 선택해요.',
    options: [
      {
        id: 'EDUCATION',
        label: '집중 교육·성장 투자',
        desc: '장기적인 행복도와 명예 칭호를 얻어요.',
        effectSummary: '행복도 +12, 칭호 해금',
      },
      {
        id: 'LIQUIDITY',
        label: '현금 유동성 확보',
        desc: '침체기 기회를 잡기 위해 현금을 든든히 지켜요.',
        effectSummary: '비상금 보너스 +1,500만 원',
      },
    ],
  },
  {
    id: 'age_53_pension',
    trigger_period: 276,
    age_label: '53세 (23년차)',
    title: '은퇴 준비 모드 전환!',
    story: '60세 은퇴가 7년 앞으로 다가왔어요. 안정적인 연금을 쌓을까요, 부동산 리밸런싱에 집중할까요?',
    options: [
      {
        id: 'PENSION',
        label: '퇴직연금 적립 강화',
        desc: '월급 10%를 적립해 58세부터 든든한 연금을 받아요.',
        effectSummary: '58세 이후 월 연금 수령',
      },
      {
        id: 'REBALANCE',
        label: '부동산 포트폴리오 집중',
        desc: '월급 전액을 그대로 두고 임대·매매에 집중해요.',
        effectSummary: '월급 100% 유지',
      },
    ],
  },
];
