// VANTA v2 — event-driven mission definitions (data-driven, easily extensible)
// Every mission carries the 10 required fields:
// id, name, description, startingNpc, startingLocation, objectives, completionConditions, failureConditions, rewards, nextMissionId

export const MISSION_TYPES = {
  MAIN: { id: 'MAIN', label: '메인 스토리', color: '#27f4ff', icon: '◆' },
  SUB: { id: 'SUB', label: '서브 미션', color: '#ffd166', icon: '◇' },
  EXPLORE: { id: 'EXPLORE', label: '탐험', color: '#5dffb0', icon: '🧭' },
  CHARACTER: { id: 'CHARACTER', label: '인물', color: '#ff7ac8', icon: '👤' },
  DRIVE: { id: 'DRIVE', label: '드라이브', color: '#ff9a4d', icon: '🚗' },
  COLLECT: { id: 'COLLECT', label: '수집', color: '#b06bff', icon: '📦' },
  RANDOM_EVENT: { id: 'RANDOM_EVENT', label: '랜덤 이벤트', color: '#ff5f8f', icon: '⚡' },
  CHOICE: { id: 'CHOICE', label: '선택', color: '#ffe066', icon: '⚖' },
};

export const MAIN_CHAIN_ORDER = ['M1_RETURN', 'M2_CONNECTION', 'M3_BETRAYAL', 'M4_THE_TRUTH', 'M5_FINAL'];

export const MISSIONS = {
  M1_RETURN: {
    id: 'M1_RETURN', type: 'MAIN', chapter: 1,
    name: 'CHAPTER 1 · RETURN',
    description: '노바 시티로 돌아온 주인공. 해변가 모퉁이에서 대니를 만나고, 차를 몰아 SUNSET GARAGE로 향한다.',
    startingNpc: 'danny',
    startingLocation: { name: 'OCEAN DRIVE · 대니의 코너', x: -111.05, z: 21.05, radius: 6.0 },
    dialogue: [
      { speaker: 'danny', expr: 'smile', text: 'Bro, 돌아왔구나. 이 도시, 예전 같지 않아. 차부터 챙겨서 차고로 가자.' },
      { speaker: 'danny', expr: 'determined', text: 'SUNSET GARAGE에서 대니가 기다릴게. 시작점은 여기야.' },
    ],
    objectives: [
      { id: 'reach_danny', type: 'reach', text: '대니의 코너로 이동', target: { x: -111.05, z: 21.05 }, radius: 6.5 },
      { id: 'talk_danny', type: 'talk', text: '대니와 대화', target: { x: -111.05, z: 21.05 }, radius: 7.5, npc: 'danny', line: 'Bro, 차고로 가자. 내가 길은 알아.' },
      { id: 'drive_garage', type: 'drive', text: '차를 몰고 SUNSET GARAGE로 이동', target: { x: 29, z: -6 }, radius: 8.0 },
    ],
    completionConditions: ['reach_danny', 'talk_danny', 'drive_garage'],
    failureConditions: { timeLimit: 480, busted: false },
    rewards: { cash: 800, affinity: { danny: 10, ryan: 2 } },
    nextMissionId: 'M2_CONNECTION',
  },
  M2_CONNECTION: {
    id: 'M2_CONNECTION', type: 'MAIN', chapter: 2,
    name: 'CHAPTER 2 · CONNECTION',
    description: '소피아와 손잡고 도시의 연결망을 추적한다. 편의점·병원·레스토랑의 단서 3개를 모아 더 반타 호텔로.',
    startingNpc: 'sophia',
    startingLocation: { name: 'VICE BEACH · 소피아의 코너', x: 51.25, z: 21.25, radius: 6.0 },
    dialogue: [
      { speaker: 'sophia', expr: 'determined', text: "I've got your back. 도시 곳곳에 남겨진 연결 단서 3개를 찾아줘." },
      { speaker: 'sophia', expr: 'worried', text: '레스토랑과 병원, 그리고 편의점. 빅터의 사람들이 벌써 움직이고 있어.' },
    ],
    objectives: [
      { id: 'reach_sophia', type: 'reach', text: '소피아에게 이동', target: { x: 51.25, z: 21.25 }, radius: 6.5 },
      { id: 'talk_sophia', type: 'talk', text: '소피아와 대화', target: { x: 51.25, z: 21.25 }, radius: 7.5, npc: 'sophia', line: '단서 3개는 편의점, 병원, 미라마 레스토랑에 있어.' },
      { id: 'collect_clues', type: 'collect', text: '연결 단서 3개 수집', count: 3, radius: 3.4, points: [
        { x: 39.1, z: 40.1, name: '24/7 편의점 단서' },
        { x: -50.2, z: 51.1, name: '베이프론트 병원 단서' },
        { x: 49.7, z: -51.1, name: '미라마 레스토랑 단서' },
      ] },
      { id: 'reach_hotel', type: 'reach', text: '더 반타 호텔로 이동', target: { x: -30, z: -118 }, radius: 8.0 },
    ],
    completionConditions: ['reach_sophia', 'talk_sophia', 'collect_clues', 'reach_hotel'],
    failureConditions: { timeLimit: 720, busted: false },
    rewards: { cash: 1200, affinity: { sophia: 12 } },
    nextMissionId: 'M3_BETRAYAL',
  },
  M3_BETRAYAL: {
    id: 'M3_BETRAYAL', type: 'MAIN', chapter: 3,
    name: 'CHAPTER 3 · BETRAYAL',
    description: '브래들리의 배신과 경찰의 압박. 은행으로 향한 뒤 경찰 추격을 10초간 버티고 지하철역으로 빠져나간다.',
    startingNpc: 'bradley',
    startingLocation: { name: 'SUNSET GARAGE · 브래들리의 차고', x: 22.4, z: 14.2, radius: 6.0 },
    dialogue: [
      { speaker: 'bradley', expr: 'smile', text: "You're finished. 은행 금고는 이미 우리 차지야." },
      { speaker: 'bradley', expr: 'angry', text: '경찰이 오고 있어. 차에 올라타, 은행으로 가자고!' },
    ],
    objectives: [
      { id: 'reach_bradley', type: 'reach', text: '브래들리에게 이동', target: { x: 22.4, z: 14.2 }, radius: 6.5 },
      { id: 'talk_bradley', type: 'talk', text: '브래들리와 대화', target: { x: 22.4, z: 14.2 }, radius: 7.5, npc: 'bradley', line: '은행으로 가. 경찰이 쫓아와도 흔들리지 마.' },
      { id: 'drive_bank', type: 'drive', text: '차를 몰고 애틀랜틱 은행으로 이동', target: { x: 90, z: 10 }, radius: 8.5 },
      { id: 'survive_chase', type: 'survive', text: '경찰 추격 10초 생존', duration: 10, chaseLevel: 2, chaseRadius: 8.5 },
      { id: 'reach_subway', type: 'reach', text: '오션 드라이브 지하철역으로 탈출', target: { x: -90, z: -118 }, radius: 8.0 },
    ],
    completionConditions: ['reach_bradley', 'talk_bradley', 'drive_bank', 'survive_chase', 'reach_subway'],
    failureConditions: { timeLimit: 600, busted: true },
    rewards: { cash: 1500, affinity: { bradley: 8, ryan: 4 } },
    nextMissionId: 'M4_THE_TRUTH',
  },
  M4_THE_TRUTH: {
    id: 'M4_THE_TRUTH', type: 'MAIN', chapter: 4,
    name: 'CHAPTER 4 · THE TRUTH',
    description: '라이언 경관과 진실을 추적한다. 경찰서에서 출발해 은행·병원·오피스 타워의 증거 3개를 확보하고 다운타운 공원으로.',
    startingNpc: 'ryan',
    startingLocation: { name: 'VCPD 9TH PRECINCT · 라이언 경관', x: 77, z: -51, radius: 7.0 },
    dialogue: [
      { speaker: 'ryan', expr: 'determined', text: 'Stop right there! …내가 찾는 건 범인이 아니야. 진실이야.' },
      { speaker: 'ryan', expr: 'worried', text: '은행, 병원, 오피스 타워에 증거가 남아 있어. 다운타운 공원에서 만나자.' },
    ],
    objectives: [
      { id: 'reach_ryan', type: 'reach', text: 'VCPD 경찰서 · 라이언에게 이동', target: { x: 77, z: -51 }, radius: 8.0 },
      { id: 'talk_ryan', type: 'talk', text: '라이언 경관과 대화', target: { x: 77, z: -51 }, radius: 9.0, npc: 'ryan', line: '증거 3개를 확보하고 다운타운 공원으로 와.' },
      { id: 'collect_evidence', type: 'collect', text: '진실의 증거 3개 수집', count: 3, radius: 3.6, points: [
        { x: 70.4, z: 8.9, name: '은행 거래 장부' },
        { x: -50.2, z: 51.1, name: '병원 기록' },
        { x: 110.3, z: -68.9, name: '오피스 타워 서버 로그' },
      ] },
      { id: 'reach_downtown_park', type: 'reach', text: '다운타운 중앙공원으로 이동', target: { x: 226, z: 99 }, radius: 8.0 },
    ],
    completionConditions: ['reach_ryan', 'talk_ryan', 'collect_evidence', 'reach_downtown_park'],
    failureConditions: { timeLimit: 720, busted: false },
    rewards: { cash: 2000, affinity: { ryan: 15, victor: -5 } },
    nextMissionId: 'M5_FINAL',
  },
  M5_FINAL: {
    id: 'M5_FINAL', type: 'MAIN', chapter: 5,
    name: 'CHAPTER 5 · FINAL DECISION',
    description: '다운타운 광장에서 빅터를 마주하고 최종 결정을 내린다. 선택에 따라 세 가지 엔딩이 열린다.',
    startingNpc: 'victor',
    startingLocation: { name: 'DOWNTOWN DISTRICT · VANTA 광장', x: 262, z: 0, radius: 8.0 },
    dialogue: [
      { speaker: 'victor', expr: 'angry', text: 'This city... is mine. 하지만 네가 어떤 선택을 하든 내가 지켜보고 있지.' },
      { speaker: 'victor', expr: 'neutral', text: '광장에서 결정해라. 정의, 권좌, 아니면 탈출인가.' },
    ],
    objectives: [
      { id: 'reach_victor', type: 'reach', text: '다운타운 광장 · 빅터에게 이동', target: { x: 262, z: 0 }, radius: 9.0 },
      { id: 'reach_park', type: 'reach', text: '반타 중앙공원으로 이동', target: { x: 226, z: 99 }, radius: 8.0 },
      { id: 'choice_final', type: 'choice', text: '최종 결정을 내려라', options: [
        { id: 'justice', text: '정의의 길 — 라이언과 도시를 정화한다', affinity: { ryan: 20, bradley: -10 }, ending: 'justice' },
        { id: 'rule', text: '도시의 지배자 — 빅터와 권좌에 오른다', affinity: { victor: 20, sophia: -10 }, ending: 'rule' },
        { id: 'escape', text: '그림자 탈출 — 소피아·대니와 도시를 떠난다', affinity: { sophia: 15, danny: 15, victor: -10 }, ending: 'escape' },
      ] },
    ],
    completionConditions: ['reach_victor', 'reach_park', 'choice_final'],
    failureConditions: { timeLimit: 720, busted: false },
    rewards: { cash: 5000, affinity: { danny: 5, sophia: 5, bradley: 5, victor: 5, ryan: 5 } },
    nextMissionId: null,
  },

  // ---------- Side missions: exercise the other 6 mission types (SUB / EXPLORE / CHARACTER / DRIVE / COLLECT / RANDOM_EVENT / CHOICE)
  S_SUB_DELIVERY: {
    id: 'S_SUB_DELIVERY', type: 'SUB', name: 'SIDE · 24/7 배달',
    description: '루카스의 부탁으로 24/7 편의점에서 미라마 레스토랑까지 소포를 배달한다.',
    startingNpc: 'lucas', startingLocation: { name: '24/7 편의점 앞', x: 39, z: 40, radius: 5.0 },
    dialogue: [{ speaker: 'lucas', expr: 'smile', text: 'Anything else? …아, 이 소포만 레스토랑에 전해줄래?' }],
    objectives: [
      { id: 'reach_lucas', type: 'reach', text: '24/7 편의점으로 이동', target: { x: 39, z: 40 }, radius: 6.0 },
      { id: 'deliver_restaurant', type: 'reach', text: '미라마 레스토랑에 배달', target: { x: 30, z: -60 }, radius: 7.0 },
    ],
    completionConditions: ['reach_lucas', 'deliver_restaurant'], failureConditions: { timeLimit: 300, busted: false },
    rewards: { cash: 350, affinity: { lucas: 6 } }, nextMissionId: null,
  },
  S_EXPLORE_PARK: {
    id: 'S_EXPLORE_PARK', type: 'EXPLORE', name: 'SIDE · 반타 중앙공원 탐험',
    description: '새로 열린 다운타운 중앙공원의 연못과 전망대를 둘러본다.',
    startingNpc: 'emma', startingLocation: { name: 'OCEAN DRIVE 보드워크', x: -201.3, z: 20.5, radius: 5.0 },
    dialogue: [{ speaker: 'emma', expr: 'smile', text: 'Please… 새 공원 정말 예쁘대! 한번 가봐.' }],
    objectives: [
      { id: 'explore_gate', type: 'reach', text: '다운타운 입구 아치 통과', target: { x: 199, z: 0 }, radius: 7.0 },
      { id: 'explore_pond', type: 'reach', text: '공원 연못에 도착', target: { x: 226, z: 104 }, radius: 7.0 },
      { id: 'explore_gazebo', type: 'reach', text: '공원 전망대에 도착', target: { x: 226, z: 86 }, radius: 6.0 },
    ],
    completionConditions: ['explore_gate', 'explore_pond', 'explore_gazebo'], failureConditions: { timeLimit: 420, busted: false },
    rewards: { cash: 500, affinity: { emma: 8 } }, nextMissionId: null,
  },
  S_CHARACTER_EMMA: {
    id: 'S_CHARACTER_EMMA', type: 'CHARACTER', name: 'SIDE · 엠마의 부탁',
    description: '엠마가 보드워크에서 도움을 기다린다. 가까이 다가가 대화를 듣는다.',
    startingNpc: 'emma', startingLocation: { name: 'OCEAN DRIVE 보드워크', x: -201.3, z: 20.5, radius: 5.0 },
    dialogue: [{ speaker: 'emma', expr: 'worried', text: 'Please… help me. 사람들이 자꾸 나를 따라와요.' }],
    objectives: [
      { id: 'talk_emma', type: 'talk', text: '엠마와 대화', target: { x: -201.3, z: 20.5 }, radius: 5.5, npc: 'emma', line: '고마워요… 조심하세요.' },
      { id: 'walk_boardwalk', type: 'reach', text: '보드워크 북쪽 끝으로 이동', target: { x: -202, z: 60 }, radius: 7.0 },
    ],
    completionConditions: ['talk_emma', 'walk_boardwalk'], failureConditions: { timeLimit: 240, busted: false },
    rewards: { cash: 300, affinity: { emma: 10 } }, nextMissionId: null,
  },
  S_DRIVE_BOULEVARD: {
    id: 'S_DRIVE_BOULEVARD', type: 'DRIVE', name: 'SIDE · VANTA 불러바드 드라이브',
    description: 'VANTA 불러바드를 따라 다운타운 광장까지 차로 달린다.',
    startingNpc: 'danny', startingLocation: { name: 'VANTA 불러바드 서쪽 입구', x: 200, z: 0, radius: 7.0 },
    dialogue: [{ speaker: 'danny', expr: 'smile', text: '새 불러바드 한번 달려봐. 길 엄청 넓어!' }],
    objectives: [
      { id: 'drive_start', type: 'drive', text: 'VANTA 불러바드 입구에서 차로 출발', target: { x: 200, z: 0 }, radius: 9.0 },
      { id: 'drive_plaza', type: 'drive', text: '다운타운 광장(262, 0)까지 주행', target: { x: 262, z: 0 }, radius: 9.0 },
      { id: 'drive_parking', type: 'drive', text: '노바 다층 주차장 앞까지 주행', target: { x: 299, z: 71 }, radius: 9.0 },
    ],
    completionConditions: ['drive_start', 'drive_plaza', 'drive_parking'], failureConditions: { timeLimit: 180, busted: false },
    rewards: { cash: 600, affinity: { danny: 5 } }, nextMissionId: null,
  },
  S_COLLECT_POSTCARDS: {
    id: 'S_COLLECT_POSTCARDS', type: 'COLLECT', name: 'SIDE · NOVA CITY 엽서 수집',
    description: '해변·경찰서·다운타운에 흩어진 NOVA CITY 엽서 3장을 모은다.',
    startingNpc: 'lucas', startingLocation: { name: '24/7 편의점 앞', x: 39, z: 40, radius: 5.0 },
    dialogue: [{ speaker: 'lucas', expr: 'neutral', text: '엽서 3장만 모아 주면 깔끔하게 정리해 줄게.' }],
    objectives: [
      { id: 'collect_postcards', type: 'collect', text: 'NOVA CITY 엽서 3장 수집', count: 3, radius: 3.5, points: [
        { x: -203, z: 55, name: '해변 엽서' }, { x: 77, z: -51, name: '경찰서 엽서' }, { x: 262, z: 0, name: '다운타운 엽서' },
      ] },
    ],
    completionConditions: ['collect_postcards'], failureConditions: { timeLimit: 420, busted: false },
    rewards: { cash: 450, affinity: { lucas: 5 } }, nextMissionId: null,
  },
  S_RANDOM_RADIO: {
    id: 'S_RANDOM_RADIO', type: 'RANDOM_EVENT', name: 'EVENT · 도심 무전 신호',
    description: '도심에 울린 무전 신호를 추적해 다운타운 광장에서 신호원을 찾는다.',
    startingNpc: 'ryan', startingLocation: { name: '다운타운 광장', x: 262, z: 0, radius: 8.0 },
    dialogue: [{ speaker: 'ryan', expr: 'surprised', text: '이상한 무전이 잡혔어. 광장 쪽에서 신호가 나와.' }],
    objectives: [
      { id: 'radio_plaza', type: 'reach', text: '다운타운 광장에서 신호 추적', target: { x: 262, z: 0 }, radius: 9.0 },
      { id: 'radio_parking', type: 'reach', text: '노바 주차장 옥상 신호 확인', target: { x: 299, z: 71 }, radius: 9.0 },
    ],
    completionConditions: ['radio_plaza', 'radio_parking'], failureConditions: { timeLimit: 300, busted: false },
    rewards: { cash: 700, affinity: { ryan: 6 } }, nextMissionId: null,
  },
  S_CHOICE_RUMOR: {
    id: 'S_CHOICE_RUMOR', type: 'CHOICE', name: 'SIDE · 소문의 선택',
    description: '해변에서 들린 소문을 누구에게 전할지 선택한다.',
    startingNpc: 'sophia', startingLocation: { name: 'VICE BEACH · 소피아의 코너', x: 51.25, z: 21.25, radius: 6.0 },
    dialogue: [{ speaker: 'sophia', expr: 'neutral', text: '그 소문, 라이언에게 말할까? 아니면 우리끼리 알고 있을까?' }],
    objectives: [
      { id: 'choice_rumor', type: 'choice', text: '소문을 어떻게 할지 선택', options: [
        { id: 'tell_ryan', text: '라이언에게 알린다', affinity: { ryan: 8, sophia: -2 } },
        { id: 'keep_secret', text: '우리끼리 비밀로 한다', affinity: { sophia: 8, ryan: -2 } },
      ] },
    ],
    completionConditions: ['choice_rumor'], failureConditions: { timeLimit: 180, busted: false },
    rewards: { cash: 250, affinity: {} }, nextMissionId: null,
  },
};

export const MISSION_LIST = Object.values(MISSIONS);
export const MAIN_MISSIONS = MAIN_CHAIN_ORDER.map((id) => MISSIONS[id]);
