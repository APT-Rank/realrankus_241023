# PLAY: 서울 30년 — 통합 마스터 게임 개발 명세서 (Greenfield v2.0)
> **부제: 서울특별시 25개 자치구 위에서 펼치는 심즈(The Sims) × 심시티(SimCity)형 30년 인생·부동산 경영 게임**
> *(백스테이지: 플레이어에게 완전히 보이지 않는 행동경제학 데이터 파이프라인 내장)*

- **문서 상태**: GREENFIELD MASTER SPECIFICATION (Development-Ready)
- **개발 방침**: **기존 프로토타입(`/play/` 레거시 코드, 수지구 파일럿 데이터, jQuery/Bootstrap 구조 등) 전면 폐기 후 완전 신규 구축(Clean-Slate Greenfield)**
- **대상 지역**: **서울특별시 25개 자치구 전용 (`SEOUL_ONLY`)**
- **핵심 UX 원칙**: **사용자는 이것이 사회적 실험이라는 사실을 전혀 인지하지 못하고, 오직 '심즈 × 심시티 같은 순수한 게임의 재미와 노력–보상'만 경험해야 한다.**

---

## 목차 (Table of Contents)

1. [제품 비전과 프론트스테이지/백스테이지 분리 원칙](#1-제품-비전과-프론트스테이지백스테이지-분리-원칙)
2. [게임의 재미와 노력–보상 설계 (The Sims × SimCity)](#2-게임의-재미와-노력보상-설계-the-sims--simcity)
3. [경제·금융·대출·수수료 엔진 수식 명세](#3-경제금융대출수수료-엔진-수식-명세)
4. [서울시 25개 자치구 부동산 모델 및 순수 P2P 시장·임대차 엔진](#4-서울시-25개-자치구-부동산-모델-및-순수-p2p-시장임대차-엔진)
5. [순수 게임 UX, 정보 구조(IA) 및 엔드투엔드 플레이어 플로우](#5-순수-게임-ux-정보-구조ia-및-엔드투엔드-플레이어-플로우)
6. [백스테이지 비노출 리서치 텔레메트리 아키텍처 (운영자 전용)](#6-백스테이지-비노출-리서치-텔레메트리-아키텍처-운영자-전용)
7. [Greenfield 시스템 아키텍처, DB 스키마, API 계약 및 신뢰성·보안](#7-greenfield-시스템-아키텍처-db-스키마-api-계약-및-신뢰성보안)
8. [Greenfield 단계별 신규 구축 로드맵 (Phase 1 ~ Phase 5)](#8-greenfield-단계별-신규-구축-로드맵-phase-1--phase-5)

---

# 1. 제품 비전과 프론트스테이지/백스테이지 분리 원칙

## 1.1 게임 한 문장 정의 (플레이어 관점)
> **「PLAY: 서울 30년」**은 30세·종잣돈 7억 원·연봉 5,000만 원으로 시작해 **실제 서울특별시 25개 자치구 아파트 지도** 위에서 **60세 은퇴까지 30년(360개월)**을 살아가며, **커리어·임장·내 집 가꾸기·생활 관리·대출·협상·임대·갈아타기**를 통해 나만의 인생과 자산을 만들어가는 **실시간 온라인 서울 인생·부동산 경영 게임**이다.

## 1.2 철저한 프론트스테이지 / 백스테이지 분리 (Zero-Lab-Vibe Rule)
이 프로젝트의 가장 중요한 설계 철학은 **표면(게임)과 이면(사회실험 데이터)의 완전한 분리**다.

| 계층 | 대상 | 노출 내용 및 톤앤매너 | 절대 금지 사항 |
|---|---|---|---|
| **Front-Stage**<br>(플레이어 화면) | 모든 일반 사용자 | 100% **심즈 × 심시티 감성의 몰입형 게임**. 살아 움직이는 서울 지도, 내 캐릭터의 30년 인생(30세→60세), 매일의 노력(AP)과 성장·발견·협상의 손맛, 서울 이웃들과의 치열한 부동산 거래, 30년 인생 결산 스토리북. | - "실험", "행동경제학", "리서치", "피험자", "통제 변수" 같은 학술·연구 용어 노출 **절대 금지**<br>- "왜 이 집을 샀나요?" 같은 설문/사유 태그 팝업으로 몰입 깨기 **금지**<br>- `Period 148/360`, `COMPLEX`, `LISTING` 같은 내부 개발 용어 노출 **금지** |
| **Back-Stage**<br>(서버·BigQuery) | 운영자·연구자 전용 | 모든 플레이어가 동일한 출발선(7억 원, 30세, 서울 25개 구, 동일 거시국면·충격)에서 내린 모든 선택과 결과를 **비동기 무손실 파이프라인(`RESEARCH_EVENTS + DLQ → BigQuery`)**으로 조용히 축적. | - 게임 경험을 해치는 측정 로직 삽입 금지<br>- 리서치 로깅 실패가 게임 거래를 롤백하거나 지연시키는 행위 금지 |

*(법적·윤리적 고지: 일반 온라인 게임과 동일하게 가입 시 서비스 이용약관 및 개인정보 처리방침에 익명화된 플레이 데이터 통계·분석 활용 항목을 표준 문구로 포함하되, 게임 플레이 UI 안에서는 실험 프레이밍을 일절 노출하지 않는다.)*

## 1.3 완전 신규 구축(Greenfield) 원칙
기존 RealRankus 및 `/play/` 레거시 프로토타입에서 검증된 **경제 수식·시장 불변식·서버 권위 아키텍처의 교훈**만 계승하고, **코드베이스·프론트엔드·인프라·데이터셋은 처음부터 100% 새로 만든다.**
- **폐기 대상**: 기존 `play/js/play_app.js` (jQuery/Bootstrap 기반), `suji_properties.json`(용인 수지구 파일럿), 중복 Cloud Tasks 큐, 빈 `d04.test.ts` 스캐폴드, 레거시 RealRankers CSS/DOM 의존성 전부 폐기.
- **신규 구축 기준**: 현대적 TypeScript 모노레포 (`apps/web` + `apps/functions` + `packages/shared`), **서울특별시 25개 자치구 전용 데이터셋**, 처음부터 게임성(The Sims × SimCity)을 중심으로 설계된 UI/UX 및 단일 표준 백엔드.

## 1.4 변하지 않는 핵심 규칙 (재미와 진정성을 지키는 4대 원칙)
1. **진짜 서울, 진짜 시장**: 서울 25개 자치구 실제 아파트 단지 데이터로 시작하되, 시즌 개시 후 시세는 오직 **플레이어 간 실제 P2P 거래**로만 움직인다. 시스템이 가짜 가격을 만들거나 NPC가 가짜로 사주지 않는다.
2. **정답 없는 자유도**: 시스템은 절대 "여기를 사라/팔라"고 훈수 두지 않는다. 짠테크 영끌로 강남을 노릴지, 여유롭게 살며 월세 파이프라인을 깔지, 커리어에 올인할지는 오직 플레이어의 선택이다.
3. **노력하면 반드시 돌아오는 보상**: 매일 접속해 발품(임장) 팔고, 자기계발하고, 집을 가꾸고, 협상하는 플레이어에게는 **정보 우위·소득 성장·대출 여력·주거 행복도·매도 프리미엄**이라는 확실하고 합리적인 보상이 주어진다.
4. **내가 잠든 사이에도 살아있는 서울**: 현실 1일 = 게임 4개월(6시간마다 1개월 경과). 오프라인 중에도 월급·생활비·이자·임대료가 정산되고 서울 이웃들의 거래가 이어지므로, 다시 접속할 때마다 "그사이 서울에 무슨 일이?"라는 설렘이 생긴다.

---

# 2. 게임의 재미와 노력–보상 설계 (The Sims × SimCity)

## 2.1 3계층 게임플레이 루프 (Micro / Meso / Macro)

### (1) 일간 마이크로 루프 (1회 접속 3~10분, 게임 1~4개월)
```text
[접속 → 「서울 모닝 브리핑」 (부재중 1~4개월 요약)]
  "그사이 서울에서 142건의 거래가 성사됐어요! 마포구 호가가 들썩이고, 월급과 월세가 입금됐습니다."
        │
        ▼
[내 인생 상태 점검 (The Sims)]
  나이(예: 34세 5월) · 현금 · 월 현금흐름 · 행복도(QoL) · 스트레스 · 이번 달 행동 에너지(⚡ AP) 확인
        │
        ▼
[노력 투입: 행동 에너지(AP) 사용하기]
  ① 커리어 자기계발(연봉↑)  ② 서울 임장(안개 걷기·루머 포착)  ③ 내 집 인테리어/관리(컨디션↑)  ④ 휴식(번아웃 예방)
        │
        ▼
[살아있는 서울 지도 탐색 & 발견 (The SimCity)]
  임장으로 열린 심층 시그널 + 지도 위 거래 맥박(Pulse) + 개발 호재 단계 확인
        │
        ▼
[의사결정 & 손맛 있는 실행]
  매수(대출 슬라이더) / 매도 / P2P 가격 제안·역제안(협상) / 전세·월세 놓기 / 관망
        │
        ▼
[즉각적 보상 체감 & 다음 호기심]
  자산·내 집·행복도 변화 확인 → "내일이면 내가 넣은 가격 제안에 집주인이 답하겠지?" → 재방문
```

### (2) 중기 메조 루프 (현실 1~3주, 게임 3~10년)
- **서울 부동산 사다리 타기**: 종잣돈 7억 원(+대출)으로 서울 외곽·중저가 권역(노도강·금관구·은평·구로 등)에서 첫 내 집을 마련하거나, 전세로 거주하며 커리어와 현금을 키워 **마용성·한강벨트 → 강남3구·용산**으로 갈아타는 짜릿한 성취감.
- **거시경제 파도타기**: 회복 → 호황 → 긴축 → 침체로 흐르는 30년 경기 사이클과 **시즌 중 1회 찾아오는 대형 경제 위기(Shock)**를 버텨내고 기회를 잡는 서바이벌 쾌감.

### (3) 장기 매크로 루프 (현실 90일, 게임 30년 / 30세 → 60세 은퇴)
- 30세 사회초년/신혼기부터 60세 은퇴까지 360개월 완주.
- 은퇴 시점 **「나의 서울 30년 인생 스토리북」** 공개: 내가 살았던 집들의 발자취, 30년 자산·행복도 곡선, 인생을 바꾼 결정적 거래 TOP 3, 획득한 칭호와 명예의 전당 기록.

---

## 2.2 The Sims 레이어: 「내 인생 30년」 노력과 보상 시스템

### 2.2.1 행동 에너지 (Action Points, AP)
- 매 게임 월(현실 6시간)마다 모든 플레이어에게 **동일하게 `2 AP`**가 충전된다.
- 바쁜 직장인도 매일 한 번만 접속해 몰아서 플레이할 수 있도록 미사용 AP는 **최대 `6 AP`**까지 적립(이월)된다.

### 2.2.2 4대 노력 행동(Effort Actions)과 확실한 보상

| 노력 행동 | 소모 자원 | 플레이어의 게임 플레이 | 체감 보상 (Reward) |
|---|---|---|---|
| **1. 커리어 자기계발**<br>(`CAREER`) | `1 AP` + 교육비 `50만 원` (물가 연동) | 자격증·프로젝트·네트워킹·사이드잡 중 선택해 커리어 경험치(`career_xp`) 축적 | - 경험치 달성 시 **커리어 레벨(Lv.1 → Lv.10)** 승급 연출 (사원→대리→과장→팀장→임원/전문가)<br>- 레벨당 **월급 영구 보너스 `+4%`** (Lv.10 달성 시 기본급 대비 **`+36%`**)<br>- 연봉 상승 → **DSR 대출 한도 자동 확대** (더 좋은 서울 아파트 매수 가능!) |
| **2. 서울 현장 임장**<br>(`FIELD_RESEARCH`) | `1 AP` + 교통/임장비 `10만 원` | 지도에서 서울 25개 자치구 중 원하는 **법정동** 또는 **아파트 단지**에 직접 발품(임장) 투입 | - 해당 단지의 **정보 안개(Fog of War) 12개월간 해제**<br>- **숨겨진 심층 정보 오픈**: ① 최근 6개월 호가-실거래가 격차 ② 이 단지를 찜(Watch)한 서울 이웃 수 ③ 전세/월세 대기 수요 강도 ④ 단지 컨디션 및 **미공개 도시 개발 루머 단서**<br>- 누적 임장 시 **자치구 숙련도(Lv.1~5)** 상승 → 해당 구 협상 시 상대방 가격 민감도 힌트 제공 |
| **3. 내 집 가꾸기 / 리모델링**<br>(`PROPERTY_CARE`) | `1 AP` + 시공비<br>(`정비 200만` / `인테리어 1,500만` / `올수리 3,500만`) | 시간 경과로 노후화되는 보유 아파트 컨디션(`0~100`, 월 `-0.4` 감가)을 관리·업그레이드 | - **컨디션 등급(`C → B → A → S`)** 상승<br>- **실거주 시**: 매월 **행복도(QoL) 보너스**(`S:+8, A:+4, B:0, C:-5`)<br>- **임대 시**: 임차인 선호도 상승 → 더 높은 월세/전세 체결 및 공실 단축<br>- **매도 시**: 매물 카드에 **`✨ S등급 올수리`** 프리미엄 배지 부착 → 매수자 관심 집중 |
| **4. 휴식 & 라이프케어**<br>(`REST`) | `1 AP` + 여가비 `30만 원` | 영끌 대출·짠테크·잦은 거래로 쌓인 스트레스를 풀고 재충전 | - **스트레스 `-25` 감소**, **행복도(QoL) `+6` 회복**<br>- **번아웃(Burnout)** 예방 및 조기 탈출 |

### 2.2.3 생활 수준(Lifestyle Tier), 행복도(QoL) 및 번아웃(Burnout)
플레이어는 언제든 자신의 월간 생활 방식을 바꿀 수 있으며, 다음 게임 월 정산부터 즉시 반영된다.

| 생활 방식 | 월 기본 생활비 배율 | 월 스트레스 변화 | 월 행복도(QoL) 보정 | 전략적 선택의 재미 |
|---|---|---|---|---|
| **극한 짠테크** | `0.75×` (초기 월 225만 원) | `+6 / 월` | `-10` | 종잣돈·영끌 여력 극대화, 단 방치 시 번아웃 위험 |
| **표준 생활** | `1.00×` (초기 월 300만 원) | `0 / 월` | `0` | 가장 안정적인 균형 |
| **여유로운 삶** | `1.35×` (초기 월 405만 원) | `-4 / 월` | `+10` | 높은 행복도 유지, 저축 속도 다소 완만 |
| **풍요로운 삶** | `1.80×` (초기 월 540만 원) | `-8 / 월` | `+18` | 최상위 삶의 질, 강력한 임대/자산 현금흐름 필수 |

- **주거와 부채가 삶에 미치는 리얼한 영향**:
  - **영끌 스트레스**: `DSR > 35%`를 넘기면 매월 스트레스 추가 상승(`+(DSR - 35) × 0.4 / 월`).
  - **주거 안정 보너스**: `내 집 실거주` → 행복도 `+8`, `전세` → `+2`, `월세` → `0`, `무주택/퇴거(임시거처)` → `-20` & 스트레스 `+10/월`.
- **번아웃(Burnout) 페널티**:
  - `stress >= 90` 도달 시 **번아웃** 발동 (3개월 지속 또는 `휴식` 2회로 조기 회복).
  - 번아웃 동안 **커리어 자기계발 불가**, 월급 `-10%` 감소, 병원/회복비 월 `50만 원` 지출.
  - → *"무조건 짠테크+영끌만 하면 이기는"* 단순 계산기 게임을 막고, **돈과 행복의 균형**을 잡는 심즈형 재미를 만든다.

### 2.2.4 30년 인생 분기 이벤트 (Life-Cycle Choices)
특정 나이가 되면 모든 서울 시민에게 동일한 시점에 인생의 갈림길이 찾아온다. 정답은 없으며 각자의 전략에 맞춰 선택한다.
1. **33세 (3년차) — 가구 형태 선택**: 1인 가구 유지 vs 가족 확장(생활비 `+15%`, 행복도 상한 `+15`, 전용 84㎡ 이상 실거주 시 행복 보너스).
2. **38세 (8년차) — 커리어 승부수**: 안정직 유지 vs 이직 도전(3개월 소득 공백 후 연봉 성장률 `+0.8%p`) vs 소규모 창업(초기 `5,000만 원` 투자, 경기 국면 연동 사업소득).
3. **45세 (15년차) — 중년기 교육·투자**: 집중 교육 투자(36개월간 월 `100만 원`, 장기 행복도·명예 보상) vs 현금 유동성 확보.
4. **53세 (23년차) — 은퇴 준비 전환**: 퇴직연금 적립 강화(월급 10% 자동 적립 → 58세 이후 연금 수령) vs 부동산 리밸런싱.
5. **57세 (27년차) — 준은퇴기 진입**: 근로소득 `-20%` 점진 축소 시작 → **월세/자산 현금흐름(파이어 지수)**의 진가가 드러나는 클라이맥스!

---

## 2.3 The SimCity 레이어: 「살아있는 서울 25개 자치구」

### 2.3.1 살아 움직이는 서울 지도 (Living Seoul Map)
서울 수천 개 아파트 단지를 쾌적하고 역동적으로 탐색할 수 있도록 **3단계 LOD(Level of Detail)**와 **실시간 맥박 시각화**를 적용한다.
- **줌 아웃 (광역 서울)**: 25개 자치구 경계 + 자치구별 최근 거래량·평균가 변동·열기 색상.
- **중간 줌 (자치구·법정동)**: 법정동 클러스터 버블 + 개발 호재 구역 오버레이.
- **줌 인 (개별 단지)**: 아파트 단지 핀 + **실시간 거래 맥박(Pulse) 링** + **임장 깃발/정보 안개** + **내 집 불빛(실거주/임대중 아이콘)** + **활성 매물 표시**.
- **지도 레이어 토글**: `실거래 맥박`, `임장 완료 단지`, `내 자산 & 찜`, `전세/월세 수요`, `도시 개발 구역`.
- **거시경제 분위기(Atmosphere)**: 경기 국면(회복·호황·긴축·침체)과 대형 경제 위기 시 상단 서울 경제 티커와 지도 분위기 톤이 자연스럽게 변화해 살아있는 도시를 체감하게 한다.

### 2.3.2 4단계 도시 개발 이벤트 (임장 노력의 짜릿한 보상!)
시즌 동안 서울 곳곳에 교통(지하철 연장·GTX), 학군, 상권, 재건축·리모델링 개발 이벤트가 **4단계**로 진행된다.
1. **1단계: 현장 루머** — 해당 자치구·동을 **임장(`FIELD_RESEARCH`)한 플레이어에게만** 먼저 포착되는 현장 단서!
2. **2단계: 행정 검토** — 서울 뉴스 피드에 공개.
3. **3단계: 확정·착공** — 서울 지도 위에 개발 구역 오버레이 점등.
4. **4단계: 완공** — 해당 권역 단지의 **거주 행복도 보너스**와 **임대 수요 매력도**가 영구 상승 (단, 아파트 매매 가격은 시스템이 올리지 않고 오직 플레이어들의 P2P 거래로만 결정!).

### 2.3.3 P2P 가격 협상 (Offer & Counter-Offer)
2차 시장 매물은 **즉시 매수(정가)**와 **가격 제안(네고)** 두 가지 방식으로 거래한다.
- **가격 제안(Offer)**: 활성 매물에 호가 대비 `-15% ~ +5%` 범위로 가격과 유효기간(최대 게임 3개월)을 제시 (`제안가 + 매수자 수수료` 에스크로 잠금).
- **집주인 응답**: 실시간 알림 수신 → **① 수락(즉시 체결) ② 거절(잠금 해제) ③ 역제안(Counter-Offer, 1회 수정가 제시)**.
- 이 쫄깃한 밀당 과정이 부동산 거래 게임 특유의 손맛을 극대화한다.

---

## 2.4 다차원 성취, 게임 칭호 및 「나의 서울 30년」 엔딩
단순 "돈 제일 많은 1등" 줄세우기나 임의 종합 점수를 배제하고, 다양한 플레이 스타일이 모두 주인공이 되는 **5개 명예의 전당 트랙**과 **사실 기반 칭호**를 제공한다.

- **5개 명예의 전당 트랙**:
  1. **자산의 탑 (순자산 성장)** — 7억 원에서 30년간 얼마나 키웠는가
  2. **파이어(FIRE) 클럽** — 비근로소득으로 필수 생활비 100%를 가장 빨리 달성한 나이
  3. **행복한 서울러 (누적 행복도)** — 30년 평균 행복도 & 번아웃 무경험
  4. **위기의 생존자** — 대형 경제 위기(Shock) 구간 자산 방어력
  5. **투자의 안목** — 매수·매도 후 3년/5년 시점 수익 실현 정확도
- **해금 칭호 (Titles)**: `서울 임장왕`, `상급지 도약`, `조기 은퇴자(FIRE)`, `현금흐름 건축가`, `폭풍의 생존자`, `균형 잡힌 인생`, `커리어 마스터(Lv.10)`, `협상의 달인`, `첫 내 집 마련`, `올수리 장인`.
- **시즌 종료 「나의 서울 30년 인생 스토리북」**: 내가 거쳐 온 서울 자치구 지도 발자취, 30년 자산·행복도 타임라인, 인생을 바꾼 결정적 순간 TOP 3, 나만의 서울러 타입 카드(예: *신중한 발품파*, *강남 직진 승부사*, *월세 파이프라인 건축가*, *워라밸 수호자*).

---

# 3. 경제·금융·대출·수수료 엔진 수식 명세

*(모든 경제 계산은 클라이언트 위변조를 원천 차단하기 위해 100% 서버 권위 순수 함수 `packages/shared/economy` + `apps/functions`에서 실행되며, 정수 원화 `Math.round`를 적용한다.)*

## 3.1 시간 및 시즌 클럭
- **1 게임 월(Period)** = `period ∈ [0, 359]` (총 30년 = 360개월, 30세 1월 ~ 60세 12월).
- **실시간 시즌 속도**: 현실 1일 = 게임 4개월 (6시간마다 1개월 배치 정산) → **현실 약 90일 = 30년 시즌 완주**.
- **글로벌 동기화**: 같은 시즌의 모든 서울 시민은 동일한 게임 날짜(년·월)와 거시경제 국면을 공유한다.
- **운영자 전용 타임슬립 테스트 모드**: 일반 사용자 화면에는 완전히 숨겨지며, 운영자 RBAC 계정으로만 `RUN / PAUSE / STEP / STOP` 및 `1x / 5x / 20x / 100x` 서버 Cloud Tasks 루프로 30년 리허설을 검증한다.

## 3.2 6단계 거시경제 사이클 & 월 복리 수식
| 연차 (나이) | Period | 경기 국면 | 연간 물가상승률 ($r_{\text{inf}, y}$) | 기준 연간 임금성장률 ($r_{\text{inf}, y} - 0.5\%\text{p}$) | 시즌 기준금리 (설정값) |
|---|---|---|---|---|---|
| 1~5년차 (30~34세) | `0 – 59` | **회복기** | `2.0%` | `1.5%` | `2.75%` |
| 6~10년차 (35~39세) | `60 – 119` | **호황기** | `3.5%` | `3.0%` | `3.50%` |
| 11~15년차 (40~44세) | `120 – 179` | **긴축기** | `2.5%` | `2.0%` | `4.75%` |
| 16~20년차 (45~49세) | `180 – 239` | **침체기** | `1.0%` | `0.5%` | `2.25%` |
| 21~25년차 (50~54세) | `240 – 299` | **회복기** | `2.0%` | `1.5%` | `2.75%` |
| 26~30년차 (55~59세) | `300 – 359` | **성장기** | `2.5%` | `2.0%` | `3.25%` |

- **월 복리 변환 (단순 `/12` 금지)**:
  $$r_{\text{inf}, m}(t) = (1 + r_{\text{inf}, y}(t))^{1/12} - 1, \quad F_{\text{inf}}(t) = \prod_{k=0}^{t} (1 + r_{\text{inf}, m}(k))$$
  $$r_{\text{inc}, m}(t) = (1 + (r_{\text{inf}, y}(t) - 0.005))^{1/12} - 1$$
- **실제 월 근로소득 (초기 연봉 5,000만 원 = 월 `4,166,667원`)**:
  $$\text{Income}_{\text{labor}}(t) = \text{round}\Big(\text{BaseIncome}(t) \times (1 + 0.04 \times (\text{career\_level} - 1)) \times M_{\text{life\_event}}(t) \times M_{\text{burnout}}(t)\Big)$$
- **실제 월 생활비 (초기 기준 `3,000,000원`)**:
  $$\text{LivingExpense}(t) = \text{round}\Big(3,000,000 \times F_{\text{inf}}(t) \times M_{\text{lifestyle\_tier}} \times M_{\text{household}}\Big)$$
- **시즌 대형 경제 위기 (Economic Shock — 시즌당 1회)**:
  - 사전 시드된 단일 시점(예: 12~14년차 중 1회)에 12개월간 발동: 기준금리 `+1.5%p` 급등, 근로소득 `-10%`, 임대 공실 경고 등 전 서울 시민 동일 적용.

## 3.3 현금흐름, 순자산 및 파이어(FIRE) 지수
- **불변식**: `cash_total = cash_available + cash_locked` (`cash_total >= 0`)
- **순자산**: `net_worth = cash_total + property_value + financial_asset_total - debt_total`
  *(권위 있는 2차 체결가가 없는 보유 단지는 초기 매수가/기준가와 구분하여 표시하며, 가짜 평가액을 만들지 않는다.)*
- **파이어(FIRE) 지수 (내부: `economic_freedom_rate`)**: `(비근로소득 / 필수생활비) × 100%`
- **비상금 버퍼 (`cash_buffer`)**: `가용 현금 / 월 필수지출` (개월 수)

## 3.4 주택담보대출 엔진 (LTV · DSR · 원리금균등상환)
- **대출 금리**: `LoanRate = BaseRate(t) + 1.50% + RiskSpread` (`LOW 0%` / `NORMAL 0.20%` / `HIGH 0.50%`)
- **동적 대출 만기**: `n = min(360, 360 - current_period)` (시즌 종료 시점 내 상환 구조)
- **원리금균등 월 상환액**:
  $$M = \begin{cases} P \cdot \dfrac{r(1+r)^n}{(1+r)^n - 1} & (r > 0) \\ \dfrac{P}{n} & (r = 0) \end{cases}, \quad r = \frac{\text{LoanRate}}{12}$$
- **LTV 한도**: `PropertyPrice × SeasonLTVRatio` (시즌 1 기본 `70%`)
- **DSR 한도 (`MAX 50%`)**: `(기존 연간 원리금 + 신규 연간 원리금) / 현재 연소득 <= 50%`
- **최대 대출 가능액**: `MAX_LOAN = min(LTV_Limit, DSR_Limit, PropertyPrice + TransactionFee)`
- **UI 표기 강제**: 월 상환액은 절대 `0.0억/월` 축약 금지 → 반드시 **정수 원화 콤마 표기(예: `2,345,678원/월`)** + `금리 X.XX% · 상환기간 N개월`. 연속 슬라이더(`0 ~ MAX_LOAN`, `25/50/75/100%` 눈금)로 실시간 미리보기 제공 후 서버에서 최종 재검증.

## 3.5 확정 거래 비용(수수료) 공식 (`packages/shared/feeCalculator.ts`)
| 거래 가격 (`price`) | 전용면적 (`exclusive_area_sqm`) | 총 거래비용 요율 |
|---|---|---|
| `≤ 6억 원` | `≤ 85㎡` / `> 85㎡` | **`1.1%`** / **`1.3%`** |
| `6억 초과 ~ 9억 이하` | 면적 무관 | **`2.2% + ((price - 6억) / 3억) × 0.2%`** (선형 보간: 7.5억→2.3%, 9억→2.4%) |
| `> 9억 원` | `≤ 85㎡` / `> 85㎡` | **`3.3%`** / **`3.5%`** |

- **1차 시장(초기 분양/공급)**: 매수자 `100%` 부담.
- **2차 시장(이웃 간 거래)**: 동일 총 수수료를 **매도자 `75%` / 매수자 `25%`** 분담 (결정론적 정수 반올림).
- **매물 취소 수수료**: 시즌 설정 변수(`cancel_fee_rate`), 시즌 1 기본 `0%`.

---

# 4. 서울시 25개 자치구 부동산 모델 및 순수 P2P 시장·임대차 엔진

## 4.1 서울특별시 25개 자치구 스냅샷 모델 (`SEOUL_ONLY`)
- **대상 범위**: **서울특별시 25개 자치구 전체** (강남·강동·강북·강서·관악·광진·구로·금천·노원·도봉·동대문·동작·마포·서대문·서초·성동·성북·송파·양천·영등포·용산·은평·종로·중·중랑구). 서울 외 경기도(수지구 포함)·인천·지방 데이터는 전면 제외.
- **원본 소스**: `D:\real_estate_data\91_Complex_Valuation\서울특별시 *_Valuated_YYYYMM.csv` (`cp949` 인코딩, 25개 자치구 일괄 적재).
- **1회 스냅샷 불변 원칙**: 시즌 생성 시 단 1회 `PLAY_PROPERTY_MASTER`에 적재하고, 시즌 `ACTIVE` 이후에는 외부 실거래가 API나 CSV를 다시 읽지 않는다.
- **자산 ID 및 대표 면적 매핑**:
  - **1 아파트 단지 = 1 PLAY 부동산 자산** (`property_id = complex_id = String(검색코드)`). 선행 `0` 및 영숫자 코드 보존을 위해 문자열 고정.
  - `area_info`에서 `abs(area_sqm - 84.0)` 최소 인덱스 `representative_area_index`를 선택하고, 인덱스 정렬 불변식에 따라 `initial_price = sales_info[representative_area_index].price`만 사용.
  - **Zero Fallback**: `last_sales`, 타 면적대 가격, 평균가, AI 추정가, `0원` 거래가능 처리 일절 금지.
- **`NORMAL` vs `INCOMPLETE` 정책**:
  - 유일한 제외(Drop) 조건은 **좌표(`X`, `Y`) 누락**.
  - 좌표는 있으나 대표 면적 또는 해당 인덱스 실거래가가 없는 단지는 `property_status = "INCOMPLETE"`, `tradable = false`, `initial_price = null`로 보존하고 공급·거래에서 제외한다.
  - 시즌 초기화 시 확정된 `property_master_baseline` (`total = normal + incomplete`)을 `PLAY_SEASON`에 잠금 기록하여 `runReconciliation`의 검증 기준선으로 사용한다.

## 4.2 시즌 공급 정책 (`supply_policy`)
- **`FIXED_ONE` (시즌 1 기본)**: `NORMAL` 단지당 `total_supply = 1`, `remaining_supply = 1` (`household_count` 미사용·미노출). 1회 분양 완료 시 이후 거래는 100% 2차 시장(이웃 간 거래)으로 전환.
- **`HOUSEHOLD_BASED` (대규모 확장 시즌용)**: `max(1, floor(household_count × primary_supply_ratio))` — 단일 카운터 문서로 관리.
- 미정의 정책값 입력 시 **Fail-Closed** 오류 발생.

## 4.3 1차 시장(초기 공급) vs 순수 P2P 2차 시장
- **1차 시장 (`PRIMARY`)**:
  - 모든 서울 시민이 무주택(0채)으로 시작하는 콜드 스타트 해소용 초기 공급 시장.
  - 운영 기간: **초기 12 게임 월 (`Period 0..11`)**, `remaining_supply == 0 OR period > 11` 시 자동 종료. 가격 = `initial_price`.
- **순수 P2P 2차 시장 (`SECONDARY`)**:
  - **참가자 ↔ 참가자 100% 순수 거래** (NPC 마켓메이커·가짜 체결 금지, `quantity = 1`, 부분 체결 없음).
  - **자산 잠금**: 매도 등록 시 `locked_for_sale = true` (단지당 최대 1개 `ACTIVE` 매물); 매수 주문·가격 제안 시 `제안가 + 매수자 수수료`를 `cash_available → cash_locked` 잠금.
  - **매물 상태 전이**: `ACTIVE → LOCKED → SOLD`, `ACTIVE → CANCELLED`, `ACTIVE → EXPIRED` (등록 후 **12 게임 월** 경과 시 자동 만료).
  - **체결 우선순위**: 가격 우선 → 시간 우선(서버 타임스탬프) → 동시 경합 시 Firestore Transaction 순서가 절대 권위. 자가 거래(`buyer_id === seller_id`) 금지. 2차 거래는 `PLAY_PRIMARY_SUPPLY`를 절대 변경하지 않는다.
  - **기준가 표시 규칙**: 2차 체결가 존재 시 `최근 실거래가`, 미존재 시 `초기 기준가`로 출처를 명확히 구분 표시.

## 4.4 전세·월세 임대차 시장 및 파산·강제매도 안전망
소유권은 유지한 채 점유(`OWNER_OCCUPIED`, `JEONSE_OCCUPIED`, `RENT_OCCUPIED`, `VACANT`)를 거래하는 순수 P2P 임대차 오더북(`OFFER` / `SEEK`)을 제공한다.
- **전세 (`PLAY_JEONSE_CONTRACT`)**:
  - 전세보증금은 임대인의 **반환 부채**이며 소득이 아니다.
  - **역전세 자동 페널티 대출**: 만기 시 임대인 현금 부족 시 임차인에게는 보증금을 즉시 반환(임차인 게임 연속성 보호)하고, 임대인에게 **`JEONSE_DEFAULT_PENALTY` 대출(일반 금리 + `10%p`)**을 자동 발행한다.
- **월세 (`PLAY_RENT_CONTRACT`)**:
  - 보증금 + 월세 계약. 연체 시 `보증금 차감 → 소진 → 유예기간 → 퇴거 및 해지`.
- **퇴거/임시거처 (`HOMELESS`)**:
  - 게임 오버가 아니라 계속 플레이 가능하되, 악용 방지를 위해 **최소 주거비(`minimum_housing_expense`)**가 매월 자동 차감되며 행복도 `-20` / 스트레스 `+10/월` 페널티가 적용된다.
- **현금 음수 금지 (`cash >= 0`) 및 강제매도**:
  - 현금 고갈 및 유예기간 초과 시 보유 주택을 **실제 2차 시장 매도 매물(Forced Sale)**로 자동 등록한다 (시스템 가짜 매입 금지).

## 4.5 AI 서울 이웃 생태계 (하이브리드 시즌 & 리허설 전용)
소수 플레이어 시즌의 시장 유동성 확보 또는 30년 대규모 부하 테스트 시 AI 이웃을 투입할 수 있다.
- AI 역시 인간과 **100% 동일한 초기 7억 원·동일 규칙·서버 권위 트랜잭션**만 사용하며, AI는 오직 의사결정만 생성한다.
- **5대 성격 아키타입**: `보수형(CONSERVATIVE)`, `성장형(GROWTH)`, `가치형(VALUE)`, `모멘텀형(MOMENTUM)`, `균형형(BALANCED)`.
- **시즌 유형 구분**: `HUMAN_ONLY` (순수 인간 시즌) vs `HYBRID_AI` (인간+AI 혼합 시즌)을 백엔드 `PLAY_SEASON.participant_composition`에 명시적으로 분리 기록한다.

---

# 5. 순수 게임 UX, 정보 구조(IA) 및 엔드투엔드 플레이어 플로우

## 5.1 플레이어 UX 7대 원칙 (순수 게임 관점)
1. **30초 몰입**: 접속 30초 안에 *"나는 30세, 7억 원과 행동 에너지 2 AP를 들고 살아 움직이는 서울 25개 자치구 앞에 서 있다"*를 직관적으로 체감한다.
2. **발견의 즐거움**: 임장할수록 안개가 걷히고 새로운 단서와 기회가 보이는 지속적 발견 루프.
3. **정답 없는 자기 결정**: 어떤 선택도 "정답/오답"으로 훈수 두지 않는다.
4. **즉각적 피드백**: 모든 행동(자기계발·임장·올수리·협상·매매)은 눈에 보이는 변화와 결과를 즉각 돌려준다.
5. **살아있는 서울**: 내가 오프라인일 때도 시간이 흐르고 이웃들이 거래한다.
6. **자연스러운 재방문 (Push)**: 광고가 아니라 "내가 넣은 가격 제안에 답이 왔다 / 내가 찜한 성수동 단지에 새 매물이 나왔다 / 기준금리가 올랐다"는 설레는 알림.
7. **완벽한 한국어 게임 언어**: `WORLD`, `COMPLEX`, `LISTING`, `Period 148`, `실험`, `리서치` 등 내부 코드·학술 용어 노출 **0건**.

## 5.2 레이아웃 및 글로벌 내비게이션
- **데스크톱**: `좌측 60~65% = 살아있는 서울 25개 자치구 지도` | `우측 35~40% = 상황 반응형 게임 패널`
- **모바일**: `상단 = 서울 지도` | `하단 = 상황 패널` (바텀시트/드래그 확장)
- **상단 헤더**:
  - 좌측: **PLAY 서울 30년** 로고 · 게임 시계(`2034년 5월 · 38세 · 호황기`) · 보유 AP(`⚡ 2/6`) · 내 현금
  - 중앙 7대 메뉴:
    1. `홈` (서울 모닝 브리핑 · 부재중 변화 · 거시 날씨 · 내 인생 타임라인)
    2. `서울 지도` (25개 자치구 살아있는 지도 + 레이어 토글 + 상황 패널)
    3. `자치구 탐색` (강남권·한강벨트·도심권·동북권·서북권·서남권 25개 구 KPI · 임장 숙련도)
    4. `내 인생 · 자산` (The Sims 허브: AP 행동 실행 · 커리어 · 생활방식 · 행복도/스트레스 · 보유 주택/대출/임대/협상 관리)
    5. `서울 이웃` (다른 서울 시민들의 공개 거래·활동 피드 — 의도 추론 없이 관측 사실만 표시)
    6. `명예의 전당` (5개 독립 성취 트랙 + 내 칭호 컬렉션)
    7. `게임 가이드` (서울 30년 플레이 방법 · 대출/수수료/임장/전월세 안내 — 투자 조언 없음)
  - 우측 유틸리티: `검색`, `알림(4대 카테고리 ON/OFF + 빈도 설정)`, `설정`, `내 프로필`.

## 5.3 핵심 인터랙션 상태머신 (매수 · 협상 · 매도 · 관리)
```text
[탐색 → 임장 → 매수/협상]
서울 지도 → 자치구 선택 → 아파트 단지 선택
  ├── [임장하기 (1 AP + 10만 원)] → 안개 해제 → 심층 시그널·개발 루머·호가 추이 오픈
  └── [매물 보기] → 매물 상세 (매수는 반드시 매물 상세에서만 진입)
        ├── [찜하기 / 비교하기 / 관망하기]
        ├── [가격 제안하기 (2차 매물)] → 제안가·유효기간 입력 → 에스크로 잠금 → 집주인 응답 대기(Push)
        └── [매수 진행]
              → 자금 & 대출 슬라이더 (0~MAX_LOAN 연속 조작, LTV·DSR≤50%, 정수 원화 월상환액 실시간 계산)
              → 거래 비용 확인 (feeCalculator 확정 요율)
              → 구매 후 예상 미리보기 ('구매 후 예상' 명시, 상태 변경 없음)
              → 최종 매수 확정 → 서버 원자적 실행 → '거래 완료' 축하 화면 → 내 인생·자산 갱신

[보유 주택 관리 → 리모델링 → 임대 / 매도]
내 인생·자산 → 보유 아파트 선택 (strict property_id 조인) → 내 집 상세
  ├── [실거주 / 임대 전환]
  ├── [내 집 가꾸기 (1 AP)] → 정비 / 인테리어 / 올수리 → 컨디션 C→B→A→S 상승
  ├── [전세/월세 내놓기] → 보증금·월세 조건 등록 → 이웃 임차인 매칭 → 계약 체결
  └── [매도하기] → 희망가 입력 → 예상 실수령액(매도자 75% 수수료 반영) 확인 → 2차 시장 매물 등록(소유권 잠금)
        ├── [이웃 즉시 매수] → 즉시 정산 완료
        ├── [이웃 가격 제안 도착(Push)] → 수락 / 거절 / 역제안(1회)
        └── [등록 취소 (ACTIVE만 허용)] → 잠금 해제 (수수료 0%)
```

## 5.4 Push 알림 (4대 카테고리 & 사용자 통제)
- **① 내 소식**: 체결 완료, 가격 제안/역제안 도착, 월급·월세 정산, 임대 만기 예고, 번아웃 경고.
- **② 내 관심 단지**: 찜한 단지 새 매물, 실거래 체결, 임장 정보 만료 예고.
- **③ 서울 소식**: 경기 국면 전환, 기준금리 변동, 도시 개발 단계 진전, 대형 경제 위기 발동.
- **④ 서울 이웃 & 시즌**: 주요 자치구 거래 급증, 시즌 연차 이정표.
- **제어 옵션**: 전체 ON/OFF + 카테고리별 ON/OFF + 빈도(`즉시` / `하루 요약` / `중요 소식만` / `끄기`).

---

# 6. 백스테이지 비노출 리서치 텔레메트리 아키텍처 (운영자 전용)

*(이 섹션의 모든 구조는 플레이어 화면에 단 한 글자도 노출되지 않으며, 오직 백엔드 및 BigQuery 분석 환경에서만 동작한다.)*

## 6.1 보이지 않는 인과 파이프라인
게임 내 모든 자연스러운 인터랙션은 백엔드에서 다음 6단계 표준 인과 사슬로 자동 정규화된다.
```text
R_EXPOSURE (화면/단지/임장 정보 노출)
  → R_DECISION (매수·매도·협상·임장·커리어·생활수준·관망 의사결정)
    → R_ACTION (서버 요청)
      → R_VALIDATION (성공 및 거절 사유 영구 보존: 현금부족, DSR초과, 공급소진, 제안거절 등)
        → R_TRANSACTION (확정 거래 및 1차/2차 시장 구분)
          → R_OUTCOME & R_TRAJECTORY (즉시 및 1년·3년·5년·10년·30년 후 자산·QoL·FIRE 궤적)
```

## 6.2 3계층 데이터 아키텍처 & 무손실 내구성
- **Layer 1 (Firestore RAW — 불변 원천)**: 게임 운영 컬렉션 + `RESEARCH_EVENTS` + `RESEARCH_EVENTS_DLQ`.
- **Layer 2 (BigQuery RESEARCH — 15개 정규화 테이블)**: `R_SEASON`, `R_PARTICIPANT`(익명 `research_participant_id` 분리), `R_PARTICIPANT_BASELINE`, `R_EXPOSURE`, `R_STATE_SNAPSHOT`, `R_DECISION`, `R_ACTION`, `R_VALIDATION`, `R_TRANSACTION`, `R_OUTCOME`, `R_TRAJECTORY`, `R_EXPERIMENT`, `R_EXPERIMENT_EXPOSURE`, `R_PROVENANCE`, `R_SEASON_RESULT`.
- **Layer 3 (BigQuery ANALYTICS)**: 행동 코호트, 인적자본 vs 부동산 배분 패턴, 임장 정보탐색 ROI, 협상 양보폭 분석, 분포 통계(`mean`, `median`, `p10~p90`, `SD`).
- **DLQ 무손실 보장**: 텔레메트리 기록은 반드시 경제 Firestore Transaction **외부**에서 비동기 실행한다. 기록 실패 시 절대 게임 거래를 롤백하지 않고, 결정론적 멱등성 키(`{season_id}_{period}_{player_id}_{event_type}_{request_id}`)와 함께 `RESEARCH_EVENTS_DLQ` 및 Cloud Logging에 보존 후 무손실 재처리한다.
- **비노출 A/B 실험 플래그**: 향후 특정 UI 지표 노출 여부(예: 추가 시장 지표 제공군 vs 기본군) 실험 시 백엔드 Feature Flag로만 제어하며, 실제 렌더링 시점의 `R_EXPOSURE`로 실제 노출 여부를 정확히 판별한다.

---

# 7. Greenfield 시스템 아키텍처, DB 스키마, API 계약 및 신뢰성·보안

## 7.1 완전 신규 독립 모노레포 아키텍처
기존 RealRankus 코드와 **100% 물리적·논리적으로 단절된 신규 프로젝트**로 구축한다.

```text
seoul-play/ (신규 Greenfield 리포지토리 또는 완전 독립 루트)
├── packages/
│   └── shared/                 # 순수 함수·타입·상수 공유 (Client/Server 단일 진실)
│       ├── economy.ts          # 6국면 복리 인플레이션·소득·생활비·번아웃 순수 함수
│       ├── loan.ts             # LTV·DSR·동적만기·원리금균등상환 순수 함수
│       ├── feeCalculator.ts    # 확정 거래비용(1.1~3.5%, 2차 75:25) 순수 함수
│       ├── supplyResolver.ts   # FIXED_ONE / HOUSEHOLD_BASED 공급 해석기
│       └── types.ts            # 전체 Firestore 문서 및 API 요청/응답 TypeScript 스키마
├── apps/
│   ├── web/                    # React + TypeScript + Vite (모던 SPA, 반응형 데스크톱/모바일)
│   │   ├── src/map/            # 살아있는 서울 25개 구 지도 (3단계 LOD·타일·맥박·안개)
│   │   ├── src/life/           # The Sims 레이어 (AP 행동·커리어·생활수준·QoL·생애이벤트)
│   │   ├── src/market/         # 매물·대출 슬라이더·매도·P2P 협상·전월세 UI
│   │   ├── src/social/         # 서울 이웃 피드·명예의 전당·30년 스토리북 엔딩
│   │   └── src/telemetry/      # 비노출 노출(Exposure) 이벤트 버퍼링 클라이언트
│   └── functions/              # Firebase Cloud Functions 2nd Gen (Node.js 22, TypeScript, asia-northeast3)
│       ├── src/api/            # 인증된 클라이언트 Callable API
│       ├── src/batch/          # 단일 표준 Cloud Tasks 분산 배치·청크·Reconciliation·클럭
│       ├── src/telemetry/      # 비동기 리서치 로거 + DLQ + BigQuery 파이프라인
│       └── test/               # 실제 에뮬레이터 동시성·원자성·멱등성·360P 회귀 테스트 스위트
└── scripts/
    └── ingest_seoul_master.ts  # 서울 25개 자치구 CSV(cp949) → PLAY_PROPERTY_MASTER + 타일 빌드
```

## 7.2 Firestore 핵심 컬렉션 스키마 (Greenfield Clean Schema)
| 컬렉션 | 핵심 필드 |
|---|---|
| `PLAY_SEASON` | `season_id`, `status`, `clock_status`, `transaction_status`, `active_region_scope` (`"SEOUL_ONLY"`), `participant_composition` (`HUMAN_ONLY\|HYBRID_AI`), `supply_policy`, `current_simulation_period` (`0..359`), `last_successful_period`, `property_master_baseline` (`total`, `normal`, `incomplete`), `loan_config`, `shock_config`, `urban_dev_schedule`, `life_event_schedule`, `rule_version`, `random_seed` |
| `PLAY_PLAYER` | `player_id`, `user_id`, `research_participant_id`, `nickname`, `season_id`, `participant_type` (`HUMAN\|AI\|HERO`), `ai_strategy`, `status`, `notification_prefs`, `joined_at` |
| `PLAY_PLAYER_ASSET` | `player_id`, `season_id`, `cash_total`, `cash_available`, `cash_locked`, `debt_total`, `property_count`, `property_value`, `financial_asset_total`, `net_worth`, `housing_status`, `last_processed_period`, `last_processed_batch_id`, `processed_batches: string[]` |
| `PLAY_PLAYER_LIFE_STATE` | `player_id`, `season_id`, `action_points_available` (`0..6`), `career_level` (`1..10`), `career_xp`, `lifestyle_tier` (`FRUGAL\|STANDARD\|COMFORT\|LUXURY`), `qol_score` (`0..100`), `qol_cumulative_sum`, `stress_score` (`0..100`), `burnout_remaining_months`, `burnout_count`, `household_type`, `unlocked_titles: string[]`, `life_event_choices: map` |
| `PLAY_FIELD_RESEARCH` | `doc_id` (`{season}_{player}_{property}`), `player_id`, `property_id`, `gu_name`, `legal_dong`, `researched_period`, `expires_period` (`+12`), `gu_mastery_level` (`1..5`), `discovered_rumors: string[]` |
| `PLAY_PROPERTY_MASTER` | `property_id` (`= complex_id` String), `complex_name`, `gu_name`, `legal_dong`, `property_status` (`NORMAL\|INCOMPLETE`), `tradable`, `household_count`, `representative_area_sqm`, `representative_area_pyeong`, `representative_area_index`, `initial_price`, `initial_price_date`, `x`, `y`, `source_dataset_version` |
| `PLAY_PRIMARY_SUPPLY` | `season_id`, `property_id`, `supply_policy`, `total_supply`, `remaining_supply`, `initial_price`, `status` (`OPEN\|CLOSED`), `expires_period` (`11`) |
| `PLAY_PROPERTY_OWNERSHIP` | `ownership_id`, `season_id`, `property_id`, `owner_id`, `acquisition_price`, `acquired_period`, `status` (`ACTIVE\|SOLD`), `locked_for_sale`, `occupancy_status`, `condition_score` (`0..100`), `condition_grade` (`S\|A\|B\|C`), `last_renovated_period` |
| `PLAY_SECONDARY_LISTING` | `listing_id`, `season_id`, `property_id`, `ownership_id`, `seller_id`, `asking_price`, `status` (`ACTIVE\|LOCKED\|SOLD\|CANCELLED\|EXPIRED`), `created_period`, `expires_simulation_period` (`+12`), `created_at` |
| `PLAY_OFFER` | `offer_id`, `season_id`, `listing_id`, `property_id`, `buyer_id`, `seller_id`, `offer_price`, `counter_price`, `locked_cash_amount`, `status` (`PENDING\|COUNTERED\|ACCEPTED\|REJECTED\|EXPIRED\|CANCELLED`), `expires_period`, `created_at` |
| `PLAY_LOAN` | `loan_id`, `season_id`, `participant_id`, `transaction_id`, `property_id`, `loan_type` (`MORTGAGE\|JEONSE_DEFAULT_PENALTY`), `principal`, `outstanding_principal`, `interest_rate`, `term_months`, `remaining_months`, `monthly_payment`, `annual_debt_service`, `status` (`ACTIVE\|PAID_OFF\|DEFAULTED`) |
| `PLAY_JEONSE_CONTRACT` / `PLAY_RENT_CONTRACT` | `contract_id`, `season_id`, `property_id`, `landlord_id`, `tenant_id`, `deposit`, `monthly_rent`, `start_period`, `end_period`, `status`, `arrears_months`, `next_action_period` |
| `PLAY_PROPERTY_TRANSACTION` | `transaction_id`, `season_id`, `simulation_period`, `market_type` (`PRIMARY\|SECONDARY`), `property_id`, `buyer_id`, `seller_id`, `execution_price`, `total_fee`, `buyer_fee`, `seller_fee`, `loan_id`, `created_at` |
| `PLAY_DECISION_LOG` | `season_id`, `player_id`, `simulation_period`, `event_type`, `trace_id`, `request_id`, `before_cash`, `after_cash`, `before_net_worth`, `after_net_worth`, `state_before`, `action`, `state_after` |
| `PLAY_BATCH` / `PLAY_BATCH_CHUNKS` / `PLAY_IDEMPOTENCY_LOGS` | 배치·청크(`target_players: string[]` 고정)·4계층 멱등성 제어 |
| `RESEARCH_EVENTS` / `RESEARCH_EVENTS_DLQ` | 백스테이지 비노출 행동 데이터 원장 및 무손실 DLQ |

## 7.3 API 계약 & 단일 표준 분산 배치 파이프라인
- **클라이언트 Callable API (`onCall`, Firebase Auth 필수)**:
  - 상태·지도: `joinSeason`, `getPlayerState`, `getSeoulMarketSnapshot`, `logClientExposure`
  - 인생·노력: `executeEffortAction`, `updateLifestyleTier`, `submitLifeEventChoice`
  - 매매·협상·임대: `purchasePrimaryProperty`, `createSecondaryListing`, `cancelSecondaryListing`, `executeSecondaryTransaction`, `submitBuyOffer`, `respondToOffer`, `acceptCounterOffer`, `createLeaseOffer`, `acceptLeaseOffer`
  - 운영자 전용(RBAC): `createSeason`, `controlSimulation`, `pauseTransactions`, `resumeTransactions`
- **단일 표준 분산 배치 파이프라인 (Cloud Tasks Native `onTaskDispatched` + OIDC 검증)**:
  `createEconomicBatch` (`ceil(N/100)`, `0→0`) → `dispatchBatchChunks` (`target_players: string[]` 고정 + 단조 상태 전이 트랜잭션) → `processBatchChunk` (플레이어별 개별 Firestore Transaction: 급여·생활비·대출상환·임대료·AP충전·컨디션감가·QoL/번아웃·만료정리 + `PLAY_DECISION_LOG`) → `aggregateBatch` (지연 폴링 Option B) → `runReconciliation` (1원 정밀도·`cash_total == available + locked`·`property_master_baseline`·소유권/잠금 무결성 검증, 불일치 시 즉시 `TRANSACTION_PAUSED` 서킷 브레이커) → `advanceSeasonClock` (OCC 검증 통과 시에만 `P → P+1`).

## 7.4 보안·신뢰성 불가침 규칙
1. **Firestore Rules**: 모든 `PLAY_*`, `RESEARCH_EVENTS*` 컬렉션에 **`allow write: if false;`** 강제.
2. **내부 워커 인증**: 모든 배치/워커는 Google OIDC Bearer 토큰 서명·Audience·서비스 계정 이메일을 검증 (`!request.auth` 우회 금지).
3. **4계층 멱등성**: Request(`PLAY_IDEMPOTENCY_LOGS`), Batch(`{season}_{period}_{type}`), Chunk(`{batch}_chunk_{idx}`), Player(`processed_batches: string[]` + `last_processed_period`).
4. **재해 복구**: Firestore **PITR (7일, 1분 단위)** 필수. 코드 롤백으로 경제 데이터를 되돌리지 않는다.
5. **에러 UX**: 사용자 화면에 Raw Firebase/기술 오류 코드 절대 노출 금지 (친절한 한국어 안내만 표시).

---

# 8. Greenfield 단계별 신규 구축 로드맵 (Phase 1 ~ Phase 5)

기존 레거시 코드를 수정하거나 이식하지 않고, 아래 5단계로 **완전히 새롭게 구축**한다.

## Phase 1: Greenfield 코어 & 서울시 25개 자치구 스냅샷·경제·대출 엔진 (2주)
- 모노레포(`packages/shared`, `apps/web`, `apps/functions`) 초기화 및 `asia-northeast3` Firebase 프로젝트 구성.
- `scripts/ingest_seoul_master.ts` 작성: 서울 25개 자치구 CSV(`cp949`) 일괄 적재 → `PLAY_PROPERTY_MASTER` + `seoul_properties.json` + 서울시 3단계 LOD 타일 생성.
- `packages/shared` 순수 함수(`economy.ts`, `loan.ts`, `feeCalculator.ts`, `supplyResolver.ts`) 및 단일 표준 Cloud Tasks 분산 배치·Reconciliation·서킷 브레이커 구축.
- **완료 게이트**: 서울 25개 구 기준선 Reconciliation 통과 + 360개월 결정론적 리플레이(1원 정밀도) + 1차 매수(현금+대출 LTV/DSR) 에뮬레이터 테스트 **PASS**.

## Phase 2: 순수 P2P 2차 시장, 가격 협상(Offer) & 동시성 검증 (2주)
- `createSecondaryListing`, `cancelSecondaryListing`, `executeSecondaryTransaction` (현금+대출 통합), `PLAY_OFFER` 협상 엔진(`submitBuyOffer`, `respondToOffer`, `acceptCounterOffer`) 구축.
- **실제 동작하는 동시성·원자성·멱등성·롤백·만료 에뮬레이터 테스트 스위트** (N명 동시 매수 경합, 취소 vs 매수 레이스, 자가거래 차단, 1차 공급 격리 등) 전 항목 작성 및 통과.
- **완료 게이트**: 2차 시장 + 협상 전 시나리오 동시성 에뮬레이터 스위트 **100% PASS**.

## Phase 3: The Sims(내 인생 30년) × The SimCity(살아있는 서울 지도) 게임 UI 구현 (3주)
- React/TypeScript 기반 **순수 게임 UI** 전면 신규 제작 (학술·실험 용어 0건, 100% 한국어 게임 UX).
- **살아있는 서울 지도**: 3단계 LOD(자치구→법정동→단지), 거래 맥박(Pulse), 임장 안개 & 깃발, 내 집 불빛, 개발 호재 오버레이, 거시 분위기 티커.
- **내 인생·자산 허브**: 행동 에너지(AP) 4대 노력 행동(커리어·임장·내 집 가꾸기·휴식), 생활 방식 4티어, 행복도/스트레스/번아웃 게이지, 5대 생애주기 선택 이벤트, 대출 슬라이더(정수 원화 표기), 협상 드로어.
- **완료 게이트**: 신규 유저 온보딩(첫 30초) → 임장 → 매수(대출) → 올수리 → 가격 협상 → 매도 전 루프 데스크톱·모바일 브라우저 E2E **PASS**.

## Phase 4: 전세·월세 임대차, 대형 경제 위기(Shock), 알림 & 30년 엔딩 (2주)
- P2P 전세(`JEONSE_DEFAULT_PENALTY` +10%p 자동 대출 포함)·월세(연체→퇴거→`HOMELESS`+최소주거비)·강제매도 구현.
- 시즌 1회 대형 경제 위기(Shock) 및 4단계 도시 개발 이벤트(루머→검토→착공→완공) 연출.
- 4대 카테고리 Push 알림 & 설정, 5개 명예의 전당 트랙, 사실 기반 칭호, **「나의 서울 30년 인생 스토리북」** 엔딩 화면 구현.
- **완료 게이트**: 전세 역전세 페널티·월세 FIRE 100%·경제 위기 생존·30년 엔딩 결산 E2E **PASS**.

## Phase 5: 백스테이지 리서치 파이프라인, AI 360개월 리허설 & 시즌 1 오픈 (1~2주)
- `RESEARCH_EVENTS` + `RESEARCH_EVENTS_DLQ` + BigQuery 15개 테이블 비동기 적재 및 DLQ 재처리 검증.
- 100명 AI 서울 이웃 × 360개월(30년) 풀 시뮬레이션 리허설 통과 (0 무결성 오류, 0 데드락, 1원 정밀도 일치).
- UI 전반 "실험·연구 용어 0건" 블라인드 검수 완료 후 **「PLAY: 서울 30년」 시즌 1 정식 런칭**.
