// MARS: THE LAST SIGNAL — static game data (crew, regions, chapters, references)

export const CREW = [
  {
    id: 1,
    name: 'ELENA VOSS',
    tag: 'CREW 01',
    role: 'ENGINEER',
    roleKo: '엔지니어',
    face: 'assets/crew/crew-1.jpg',
    ref: 'IMG_0034',
    accent: '#ffb347',
    desc: '붉은빛 올림머리와 푸른 눈. ARES-1의 전력망과 시설을 설계한 수석 엔지니어. 고장 난 기지를 다시 깨우는 일을 맡는다.',
    traits: ['전력 시스템 복구 +40%', '시설 수리 속도 +40%', '장비 제작 비용 −20%'],
    duty: '전력 시스템 복구 · 시설 수리 · 장비 제작 · 기지 관리'
  },
  {
    id: 2,
    name: 'CLARA VANCE',
    tag: 'CREW 02',
    role: 'SCIENTIST',
    roleKo: '과학자',
    face: 'assets/crew/crew-2.jpg',
    ref: 'IMG_0033',
    accent: '#6fe3c8',
    desc: '짙은 갈색 머리와 회녹색 눈. 토양과 광물, 얼음을 분석해 화성의 비밀을 데이터로 읽어 내는 지질학자.',
    traits: ['샘플 분석 속도 +50%', '스캔 데이터 +1', '연구 해금 부스트'],
    duty: '화성 토양 분석 · 광물 조사 · 얼음 탐사 · 연구 데이터 수집'
  },
  {
    id: 3,
    name: 'LEO BRIGHT',
    tag: 'CREW 03',
    role: 'PILOT',
    roleKo: '파일럿',
    face: 'assets/crew/crew-3.jpg',
    ref: 'IMG_0032',
    accent: '#7fb6ff',
    desc: '갈색 머리의 젊은 파일럿, 연한 푸른 눈. 6륜 탐사차와 정찰 드론을 몰고 장거리 탐사 항로를 개척한다.',
    traits: ['로버 속도·효율 +25%', '웨이포인트 3개', '통신 장비 수리'],
    duty: '탐사차 운전 · 항법 관리 · 장거리 탐사 · 통신 장비 관리'
  },
  {
    id: 4,
    name: 'ADRIAN COLE',
    tag: 'CREW 04',
    role: 'MEDIC',
    roleKo: '메딕',
    face: 'assets/crew/crew-4.jpg',
    ref: 'IMG_0031',
    accent: '#ff7d6b',
    desc: '검은 웨이브 머리와 초록 눈. 극한의 화성에서 대원들의 생명 유지 수치를 관리하는 비상의학 전문의.',
    traits: ['동료 응급 치료', '체온·산소 소모 −20%', '의료 모듈 운영'],
    duty: '플레이어 건강 관리 · 의료 시설 운영 · 응급 장비 관리 · 생존 지원'
  }
];

export const REGIONS = [
  {
    id: 'ares1', name: 'ARES-1 기지', en: 'ARES-1 BASE', x: 42, y: 46,
    color: '#ffb347', elev: '−2.4 km', biome: '아르시스 평원 · 거주 구역',
    content: '시작 지역 · 생존 거점 · 기지 건설 · 발사대 · 착륙장',
    fact: '아르시스 평원은 화성 북반구의 비교적 평탄한 화산 평원 지대로, 자기장이 없는 화성에서도 지하 방사선 차폐에 유리한 위치로 연구된다.',
    fiction: 'ARES-1 기지, 팔각 가압 복도, AETHELRED 발사체, 착륙선, 6륜 로버는 모두 이 게임을 위한 창작물이다.'
  },
  {
    id: 'olympus', name: '올림푸스 몬스', en: 'OLYMPUS MONS', x: 14, y: 40,
    color: '#ff8a5c', elev: '＋21.9 km', biome: '거대 순상 화산 · 6 km 절벽',
    content: '거대 화산 탐사 · 고도별 기압·기온 저하 · 희귀 광물',
    fact: '태양계에서 가장 높은 화산(약 21.9 km). 지름 약 600 km로, 프랑스만 한 크기이며 정상부에는 칼데라가 있다.',
    fiction: '게임에서는 월드 스케일을 1/100 이하로 압축해 등반 가능한 구역으로 재구성한다.'
  },
  {
    id: 'valles', name: '마리너 계곡', en: 'VALLES MARINERIS', x: 28, y: 52,
    color: '#f2c14e', elev: '−7.0 km', biome: '거대 열곡 · 지층 절벽',
    content: '협곡 탐험 · 로버 다리 건설 · 지하 얼음 · 지층 샘플',
    fact: '길이 약 4,000 km, 깊이 최대 7 km의 거대 열곡계. 벽면에는 화성의 지질 역사가 층층이 드러나 있다.',
    fiction: '협곡 바닥의 통신 중계기와 다리 건설 퍼즐은 창작 콘텐츠다.'
  },
  {
    id: 'utopia', name: '유토피아 평원', en: 'UTOPIA PLANITIA', x: 62, y: 30,
    color: '#7fe0a0', elev: '−4.2 km', biome: '광활한 평원 · 빙퇴석 지대',
    content: '지하 얼음 조사 · 대형 탐사기지 터 · 물 자원 확보',
    fact: '지름 약 3,300 km의 거대 충돌 분지로, 표면 아래에 다량의 물 얼음이 매장되어 있을 가능성이 높다.',
    fiction: '얼음 추출기와 지하 프로브는 창작 장비다.'
  },
  {
    id: 'polar', name: '극지방 얼음지대', en: 'POLAR ICE CAP', x: 52, y: 8,
    color: '#9fd8ff', elev: '＋2 km', biome: '극관 · 드라이아이스 승화',
    content: '물·CO₂ 자원 · 최장 낮/밤 · 극저온 생존 시험',
    fact: '극관은 물 얼음과 드라이아이스(고체 CO₂)가 섞여 있으며, 계절에 따라 이산화탄소 얼음이 승화해 대기압이 변한다.',
    fiction: '극지 탐사 비콘과 얼음 코어 샘플러는 창작이다.'
  },
  {
    id: 'crater', name: '고대 충돌구', en: 'ANCIENT CRATER', x: 72, y: 62,
    color: '#c792ea', elev: '−5.6 km', biome: '대형 충돌구 · 테라스',
    content: '희귀 광물 · 운석 조사 · 샘플 퀘스트',
    fact: '화성 남반구는 고원 지대로 큰 충돌구가 많다. 헬라 분지는 깊이 약 7 km로 태양계 최대급 충돌구 중 하나다.',
    fiction: '충돌구 중앙의 외계 신호원은 게임 스토리의 창작 요소다.'
  },
  {
    id: 'lab', name: '폐쇄된 연구시설', en: 'ABANDONED LAB', x: 85, y: 44,
    color: '#ff6a3d', elev: '−1.8 km', biome: '모래에 묻힌 구 연구 복합체',
    content: 'CHAPTER 3 핵심 구역 · 과거 기록 회수 · 코어 데이터 복호화',
    fact: '실제 화성에 유인 연구시설은 존재하지 않는다.',
    fiction: '2089년 설정의 구 연구시설과 대원들의 기록은 CHAPTER 3~5의 핵심 창작 스토리다.'
  }
];

export const CHAPTERS = [
  { n: 1, en: 'ALONE', ko: '홀로 남겨지다', desc: 'ARES-1 기지에서 생존을 시작한다. 산소·전력을 복구하고, 첫 토양 샘플과 통신 비컨을 확인한다.', state: 'ACTIVE' },
  { n: 2, en: 'THE UNKNOWN', ko: '미지의 영역', desc: '탐사차를 복구하고 주변 연구시설을 조사한다. 새로운 자원과 이상한 통신 신호를 발견한다.', state: 'LOCKED' },
  { n: 3, en: 'THE TRUTH', ko: '진실', desc: '폐쇄된 연구시설에서 과거 대원들의 기록을 발견한다.', state: 'LOCKED' },
  { n: 4, en: 'THE LAST WINTER', ko: '마지막 겨울', desc: '대규모 먼지 폭풍에 대비하고 연쇄 고장이 난 기지를 복구한다. 지구 통신 복구를 시도한다.', state: 'LOCKED' },
  { n: 5, en: 'HOME', ko: '귀환', desc: '구조 신호를 수신하고 귀환선을 확보한다. 마지막 선택과 엔딩이 결정된다.', state: 'LOCKED' }
];

export const REF_BOARD = [
  { n: 1, img: 'assets/refs/ref-01-suit-eva.jpg', tag: 'SUIT', title: 'EVA 장갑 슈트 (IMG_0030)', note: '흰색 하드쉘 · 어두운 주름 관절 · 투명 버블 헬멧 · 청/호박 HUD' },
  { n: 2, img: 'assets/refs/ref-02-suit-under.jpg', tag: 'SUIT', title: 'Hab 언더슈트 (IMG_0029)', note: '흰/검 끈 장식 · 흉부 제어박스 · 호흡 튜브' },
  { n: 3, img: 'assets/refs/ref-03-crew-1.jpg', tag: 'CREW', title: 'Crew 1 얼굴 (IMG_0034)', note: '붉은기 올림머리 · 파란 눈 → ENGINEER ELENA VOSS' },
  { n: 4, img: 'assets/refs/ref-04-crew-2.jpg', tag: 'CREW', title: 'Crew 2 얼굴 (IMG_0033)', note: '갈색 긴 머리 · 회녹색 눈 → SCIENTIST CLARA VANCE' },
  { n: 5, img: 'assets/refs/ref-05-crew-3.jpg', tag: 'CREW', title: 'Crew 3 얼굴 (IMG_0032)', note: '젊은 남성 · 연한 파란 눈 → PILOT LEO BRIGHT' },
  { n: 6, img: 'assets/refs/ref-06-crew-4.jpg', tag: 'CREW', title: 'Crew 4 얼굴 (IMG_0031)', note: '검은 웨이브 머리 · 초록 눈 → MEDIC ADRIAN COLE' },
  { n: 7, img: 'assets/refs/ref-07-ui-gameplay.jpg', tag: 'UI', title: '게임플레이 스타일 (IMG_0021)', note: '1인칭 바이저 HUD · 육각 에어록 · 6륜 로버 · 4인 협동' },
  { n: 8, img: 'assets/refs/ref-08-map.jpg', tag: 'MAP', title: 'MOLA 지형도 · 7개 지역 (IMG_0025)', note: 'NASA MOLA 고도 지도 기반 지역 구성' },
  { n: 9, img: 'assets/refs/ref-09-chapter45.jpg', tag: 'STORY', title: 'CHAPTER 4·5 (IMG_0022)', note: 'THE LAST WINTER · HOME · 엔딩 시스템' },
  { n: 10, img: 'assets/refs/ref-10-chapter12.jpg', tag: 'STORY', title: 'CHAPTER 1·2 (IMG_0023)', note: 'ALONE · THE UNKNOWN' },
  { n: 11, img: 'assets/refs/ref-11-systems.jpg', tag: 'SYSTEM', title: '생존 시스템 5종 (IMG_0026)', note: '산소 · 식량 · 전력 · 탐사 · 통신' },
  { n: 12, img: 'assets/refs/ref-12-lander.jpg', tag: '3D', title: '원추형 착륙선 (IMG_0042)', note: '흰/검 원추형 · 빨간 띠 · 금색 MLI · 4개 다리 · 사다리' },
  { n: 13, img: 'assets/refs/ref-13-drone.jpg', tag: '3D', title: '델타윙 정찰 드론 (IMG_0039)', note: '델타윙 · 후방 쌍발 스러스터 → ARES-1 상공 선회' },
  { n: 14, img: 'assets/refs/ref-14-satellite.jpg', tag: '3D', title: '궤도 통신 위성 (IMG_0038)', note: '쌍 태양전지판 · 안테나 · 원통 모듈 → 궤도 중계위성' },
  { n: 15, img: 'assets/refs/ref-15-rocket.jpg', tag: '3D', title: 'AETHELRED 발사체 (IMG_0041)', note: '매트 다크 로켓 · 겐트리 타워 · 청백색 조명' },
  { n: 16, img: 'assets/refs/ref-16-corridor.jpg', tag: '3D', title: '팔각 가압 복도 (IMG_0040)', note: '흰/파랑 프레임 · LED 스트립 · 콘솔 → 실제로 걸어 들어가는 ARES-1 복도' }
];

export const SPEC_META = {
  title: 'PHASE 01 — ARCHITECTURE & PRODUCTION SPEC',
  version: 'v1.0 · 2026-12-25',
  docPath: 'docs/PHASE-01-SPEC.md',
  sections: [
    { id: 's1', label: '01 개요' }, { id: 's2', label: '02 콘셉트' }, { id: 's3', label: '03 과학 vs 창작' },
    { id: 's4', label: '04 지도' }, { id: 's5', label: '05 기술 스택' }, { id: 's6', label: '06 폴더 구조' },
    { id: 's7', label: '07 12모듈' }, { id: 's8', label: '08 네트워크' }, { id: 's9', label: '09 데이터 스키마' },
    { id: 's10', label: '10 게임플레이' }, { id: 's11', label: '11 레퍼런스' }, { id: 's12', label: '12 파일·의존성' },
    { id: 's13', label: '13 로드맵' }, { id: 's14', label: '14 웹 vs 설계' }, { id: 's16', label: '16 다음 단계' }
  ]
};

export const OBJECTIVES = [
  { id: 'samples', label: 'Collect regolith samples', ko: '토양 샘플 3개 채집', target: 3 },
  { id: 'beacon', label: 'Activate comms beacon', ko: '통신 비컨 작동', target: 1 },
  { id: 'lander', label: 'Drive rover to the lander', ko: '로버로 착륙선 도착', target: 1 }
];

export const TEAMMATE_PATROL = [
  { crew: 1, points: [[-4.2, 3.4], [3.2, 1.8], [-1.5, -4.5]] },
  { crew: 2, points: [[5.4, 2.6], [8.4, -1.5], [4.0, 5.2]] },
  { crew: 3, points: [[-7.5, 7.5], [-10.5, 3.5], [-6.0, 10.5]] }
];
