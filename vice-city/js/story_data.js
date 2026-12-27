// VANTA v2 — main story data (5 chapters, data-driven JSON-like structure, 6 expressions, choices, affinity, 3 endings)
export const STORY_WORLD = 'NOVA CITY — 마이애미 해안 대도시 · VANTA';

export const EXPRESSION_KEYS = ['neutral', 'smile', 'angry', 'surprised', 'determined', 'worried'];
export const EXPRESSIONS = EXPRESSION_KEYS;
export const EXPRESSION_KR = { neutral: '무표정', smile: '미소', angry: '분노', surprised: '놀람', determined: '결의', worried: '걱정' };
export const EXPRESSION_INDEX = { neutral: 0, smile: 1, angry: 2, surprised: 3, determined: 4, worried: 5 };

export const SPEAKERS = {
  danny:   { id: 'danny',   name: 'Daniel "Danny" Miller', role: 'FRIEND',         slug: '01-danny',   color: '#ff7a59' },
  sophia:  { id: 'sophia',  name: 'Sophia Martinez',       role: 'KEY ALLY',       slug: '02-sophia',  color: '#ff4f8f' },
  bradley: { id: 'bradley', name: 'Bradley Harris',        role: 'RIVAL',          slug: '03-bradley', color: '#ffb347' },
  victor:  { id: 'victor',  name: 'Victor Moretti',        role: 'MAIN VILLAIN',   slug: '04-victor',  color: '#b06bff' },
  emma:    { id: 'emma',    name: 'Emma Wilson',           role: 'CIVILIAN',       slug: '05-emma',    color: '#ffd166' },
  ryan:    { id: 'ryan',    name: 'Officer Ryan Davis',    role: 'POLICE OFFICER', slug: '06-ryan',    color: '#4f8dff' },
  lucas:   { id: 'lucas',   name: 'Lucas Taylor',          role: 'SHOP EMPLOYEE',  slug: '07-lucas',   color: '#42d6a4' },
};

export const AFFINITY_KEYS = ['danny', 'sophia', 'bradley', 'victor', 'ryan'];
export const AFFINITY_META = {
  danny: { name: 'Danny', color: '#ff7a59' }, sophia: { name: 'Sophia', color: '#ff4f8f' },
  bradley: { name: 'Bradley', color: '#ffb347' }, victor: { name: 'Victor', color: '#b06bff' },
  ryan: { name: 'Ryan', color: '#4f8dff' },
};

export const ENDINGS = {
  justice: {
    id: 'justice', title: '정의의 길', en: 'THE PATH OF JUSTICE', color: '#4f8dff', icon: '⚖',
    summary: '라이언 경관과 함께 빅터의 범죄망을 공개하고, 노바 시티는 다시 푸른 아침을 맞는다.',
    scenes: [
      { speaker: 'ryan', expr: 'determined', text: '증거는 충분해. 이 도시를 우리 손으로 되돌리자.' },
      { speaker: 'danny', expr: 'smile', text: 'Bro, 이제야 네가 돌아온 이유를 알겠어.' },
      { speaker: 'narrator', text: '빅터의 그림자가 걷히자 노바 시티의 해안에 다시 햇살이 내려앉는다. — 엔딩: 정의의 길' },
    ],
  },
  rule: {
    id: 'rule', title: '도시의 지배자', en: 'RULER OF THE CITY', color: '#b06bff', icon: '👑',
    summary: '빅터와 손을 잡고 노바 시티의 새로운 권좌에 오른다. 화려한 밤이 영원히 계속될 것처럼 보인다.',
    scenes: [
      { speaker: 'victor', expr: 'smile', text: 'This city... is ours now. 네가 왕좌의 주인이야.' },
      { speaker: 'sophia', expr: 'worried', text: '이 선택이 정말 맞는 걸까…?' },
      { speaker: 'narrator', text: '네온 불빛 아래 노바 시티가 무릎을 꿇는다. 그러나 그림자 속에서 또 다른 시선이 느껴진다. — 엔딩: 도시의 지배자' },
    ],
  },
  escape: {
    id: 'escape', title: '그림자 탈출', en: 'SHADOW ESCAPE', color: '#5dffb0', icon: '🌙',
    summary: '소피아와 대니를 데리고 노바 시티를 떠난다. 해안도로 너머에는 자유와 새로운 삶이 기다린다.',
    scenes: [
      { speaker: 'sophia', expr: 'smile', text: "I've got your back. 이제 어디로든 갈 수 있어." },
      { speaker: 'danny', expr: 'smile', text: "Let's roll, bro. 이 도시는 이제 안녕." },
      { speaker: 'narrator', text: '차창 밖으로 노바 시티의 스카이라인이 멀어진다. 세 사람은 새벽 고속도로 위로 달려간다. — 엔딩: 그림자 탈출' },
    ],
  },
};

export const STORY_CHAPTERS = [
  {
    id: 'CH1', number: 1, title: 'RETURN', subtitle: 'CHAPTER 1 · RETURN',
    location: 'OCEAN DRIVE · 해변 보드워크', startNpc: 'danny', focus: ['danny'],
    summary: '몇 년 만에 노바 시티로 돌아온 주인공. 해변 모퉁이에서 대니가 반갑게 맞이하지만, 도시의 공기는 예전과 다르다.',
    scenes: [
      { speaker: 'danny', expr: 'surprised', text: 'Bro?! 진짜 돌아왔네! 연락도 없이 어디 갔었어?' },
      { speaker: 'danny', expr: 'smile', text: "여긴 노바 시티, 예전과 똑같이 화려해 보이지만 밤만 되면 빅터의 사람들이 거리를 주름잡아." },
      { speaker: 'narrator', text: '파도 소리 사이로 사이렌이 멀리서 울린다. 대니의 표정이 굳는다.' },
      { speaker: 'danny', expr: 'worried', text: '차고에 내 차가 있어. 올라타, 브래들리와 소피아가 기다리고 있어.' },
    ],
    choice: {
      prompt: '돌아온 이유를 대니에게 어떻게 말할까?',
      options: [
        { id: 'friend', text: '“널 돕고 도시를 되찾으러 왔어.”', affinity: { danny: 8, ryan: 2 }, flags: ['loyal_friend'], response: [
          { speaker: 'danny', expr: 'smile', text: '그 말만 들으면 돼. Bro, 내가 끝까지 같이 갈게.' },
          { speaker: 'danny', expr: 'determined', text: 'SUNSET GARAGE로 가자. 거기서 작전부터 짜자고.' },
        ] },
        { id: 'money', text: '“돈이 필요해서 돌아왔어.”', affinity: { danny: -3, bradley: 4 }, flags: ['mercenary'], response: [
          { speaker: 'danny', expr: 'neutral', text: '돈이라… 그래도 이 도시를 아는 건 너뿐이야.' },
          { speaker: 'danny', expr: 'worried', text: '브래들리 녀석은 기회만 보면 달려들 거야. 조심해.' },
        ] },
      ],
    },
  },
  {
    id: 'CH2', number: 2, title: 'CONNECTION', subtitle: 'CHAPTER 2 · CONNECTION',
    location: 'VICE BEACH · SUNSET GARAGE', startNpc: 'sophia', focus: ['sophia', 'lucas'],
    summary: '소피아와 루카스를 통해 도시의 연결망을 조사한다. 편의점·병원·레스토랑에 빅터의 자금 흐름이 남아 있다.',
    scenes: [
      { speaker: 'sophia', expr: 'determined', text: "I've got your back. 대니가 말했지? 도시 곳곳에 단서가 남아 있어." },
      { speaker: 'lucas', expr: 'neutral', text: 'Anything else? …편의점 물류 기록에도 수상한 숫자가 찍혀 있어.' },
      { speaker: 'sophia', expr: 'neutral', text: '빅터는 은행, 병원, 레스토랑을 오가며 자금을 세탁해. 우리가 직접 연결을 따라갈 거야.' },
      { speaker: 'narrator', text: '유리 커튼월에 해 질 녘 불빛이 반사된다. 소피아가 지도를 펼쳐 보인다.' },
    ],
    choice: {
      prompt: '소피아와 어떤 방식으로 움직일까?',
      options: [
        { id: 'together', text: '“같이 움직여. 내가 앞에 설게.”', affinity: { sophia: 10, ryan: 2 }, flags: ['trust_sophia'], response: [
          { speaker: 'sophia', expr: 'smile', text: '좋아. 그럼 우리가 만든 연결망부터 확인하자.' },
          { speaker: 'sophia', expr: 'determined', text: '더 반타 호텔에서 다음 증거를 만나기로 하자.' },
        ] },
        { id: 'solo', text: '“난 혼자 움직일 테니 정보만 줘.”', affinity: { sophia: -4, victor: 3 }, flags: ['lone_wolf'], response: [
          { speaker: 'sophia', expr: 'worried', text: '…알았어. 하지만 혼자 감당하려 하지 마.' },
          { speaker: 'narrator', text: '소피아가 한숨을 쉬며 접힌 쪽지를 건넨다. 어딘가에서 누군가 지켜보고 있다.' },
        ] },
      ],
    },
  },
  {
    id: 'CH3', number: 3, title: 'BETRAYAL', subtitle: 'CHAPTER 3 · BETRAYAL',
    location: 'DOWNTOWN · ATLANTIC TRUST BANK', startNpc: 'bradley', focus: ['bradley', 'ryan'],
    summary: '브래들리가 약속을 어기고 은행 자금을 가로채 도망친다. 경찰의 압박 속에서 진실의 실마리가 드러난다.',
    scenes: [
      { speaker: 'bradley', expr: 'smile', text: "You're finished. 처음부터 넌 내 부하일 뿐이었어." },
      { speaker: 'bradley', expr: 'angry', text: '은행 안의 비밀 장부, 내가 먼저 챙긴다. 경찰이 와도 넌 혼자 남을 거야.' },
      { speaker: 'narrator', text: '사이렌 소리가 가까워진다. 붉고 푸른 불빛이 유리벽을 번쩍인다.' },
      { speaker: 'ryan', expr: 'determined', text: 'Stop right there! 손 들어! …잠깐, 너는 빅터 쪽 사람이 아니군.' },
    ],
    choice: {
      prompt: '경찰의 추격 속에서 어떻게 할까?',
      options: [
        { id: 'confront', text: '브래들리를 쫓아 장부를 되찾는다', affinity: { bradley: -6, ryan: 6 }, flags: ['chased_bradley'], response: [
          { speaker: 'bradley', expr: 'angry', text: '좋아, 한번 해보자고! 하지만 장부는 내가 먼저 챙긴다!' },
          { speaker: 'ryan', expr: 'determined', text: '도망쳐! …내가 아니야, 빅터의 사람들이 너를 노리고 있어.' },
        ] },
        { id: 'cooperate', text: '라이언 경관의 지시에 따른다', affinity: { ryan: 9, bradley: 2 }, flags: ['trust_ryan'], response: [
          { speaker: 'ryan', expr: 'surprised', text: '…이해가 빠르네. 지하철역으로 가, 거기서 진실을 알려줄게.' },
          { speaker: 'narrator', text: '라이언이 수갑 대신 증거 봉투를 내민다. 표정은 여전히 경계하고 있다.' },
        ] },
      ],
    },
  },
  {
    id: 'CH4', number: 4, title: 'THE TRUTH', subtitle: 'CHAPTER 4 · THE TRUTH',
    location: 'VCPD 9TH PRECINCT · VANTA ONE', startNpc: 'ryan', focus: ['ryan', 'emma'],
    summary: '라이언 경관과 함께 빅터의 진짜 계획을 추적한다. 은행·병원·오피스 타워의 증거가 다운타운 중앙공원으로 이어진다.',
    scenes: [
      { speaker: 'ryan', expr: 'neutral', text: '빅터는 도시의 부동산과 항만까지 손에 넣으려 해. 우린 아직 반도 못 쫓아갔어.' },
      { speaker: 'emma', expr: 'worried', text: 'Please… help me. 어제 밤에도 괴한들이 공원 쪽을 뒤졌어요.' },
      { speaker: 'ryan', expr: 'determined', text: '은행 거래 장부, 병원 기록, 오피스 타워의 서버 로그. 이 세 가지가 열쇠야.' },
      { speaker: 'narrator', text: '경찰서 로비의 푸른 경광등이 조용히 회전한다. 이제 선택을 증명할 시간이다.' },
    ],
    branches: [
      { condition: { affinity: { ryan: 10 } }, scenes: [
        { speaker: 'ryan', expr: 'smile', text: '솔직히 말하면… 이제야 널 믿기 시작했어. 같이 끝내자.' },
      ] },
      { condition: { affinity: { danny: 15 } }, scenes: [
        { speaker: 'danny', expr: 'smile', text: 'Bro, 내가 어디선가 널 돕고 있어. 다운타운 공원에서 만나!' },
      ] },
    ],
    choice: {
      prompt: '증거를 손에 넣은 뒤, 누구를 우선으로 믿을까?',
      options: [
        { id: 'truth', text: '증거를 모두 공개해 시민과 경찰에 알린다', affinity: { ryan: 8, victor: -5 }, flags: ['public_truth'], response: [
          { speaker: 'ryan', expr: 'determined', text: '좋아. 다운타운 공원에서 모든 걸 공개하자.' },
          { speaker: 'narrator', text: '메시지가 도시 전역으로 퍼져나간다. 빅터의 심복들이 움직이기 시작한다.' },
        ] },
        { id: 'leverage', text: '증거를 무기로 빅터와 협상한다', affinity: { victor: 8, ryan: -4 }, flags: ['holding_leverage'], response: [
          { speaker: 'victor', expr: 'smile', text: '흥미롭군. 증거를 가진 자가 결국 이 도시의 주인이지.' },
          { speaker: 'ryan', expr: 'worried', text: '…그 선택, 후회하지 않길 바랄게.' },
        ] },
      ],
    },
  },
  {
    id: 'CH5', number: 5, title: 'FINAL DECISION', subtitle: 'CHAPTER 5 · FINAL DECISION',
    location: 'DOWNTOWN DISTRICT · VANTA 광장', startNpc: 'victor', focus: ['victor', 'danny', 'sophia', 'bradley', 'ryan'], final: true,
    summary: '다운타운 광장에서 빅터와 마주한다. 지금까지의 선택과 호감도가 운명을 가른다. 세 가지 엔딩 중 하나를 선택하라.',
    scenes: [
      { speaker: 'victor', expr: 'angry', text: 'This city... is mine. 네가 어떤 선택을 하든, 이 도시는 내 손안에 있어.' },
      { speaker: 'victor', expr: 'neutral', text: '하지만 너도 알겠지. 진짜 권력은 누구와 손을 잡느냐에 달렸다는 걸.' },
      { speaker: 'narrator', text: '다운타운 광장에 네온 불빛이 쏟아진다. 동료들의 시선이 모두 너를 향한다.' },
    ],
    branches: [
      { condition: { affinity: { ryan: 25 } }, scenes: [
        { speaker: 'ryan', expr: 'determined', text: '널 믿어. 정의의 길을 택하면 내가 전력으로 돕겠어.' },
      ] },
      { condition: { affinity: { sophia: 18 } }, scenes: [
        { speaker: 'sophia', expr: 'smile', text: "I've got your back. 어떤 선택이든… 하지만 우리가 함께라면 어디든 갈 수 있어." },
      ] },
      { condition: { affinity: { victor: 15 } }, scenes: [
        { speaker: 'victor', expr: 'smile', text: '네 안에 이미 답이 보이는군. 권좌는 비어 있지 않아.' },
      ] },
    ],
    choice: {
      prompt: 'FINAL DECISION — 노바 시티의 운명을 결정하라',
      final: true,
      options: [
        { id: 'justice', text: '정의의 길 — 라이언과 도시를 정화한다', affinity: { ryan: 20, bradley: -10 }, flags: ['ending_justice'], ending: 'justice' },
        { id: 'rule', text: '도시의 지배자 — 빅터와 권좌에 오른다', affinity: { victor: 20, sophia: -10 }, flags: ['ending_rule'], ending: 'rule' },
        { id: 'escape', text: '그림자 탈출 — 소피아·대니와 도시를 떠난다', affinity: { sophia: 15, danny: 15, victor: -10 }, flags: ['ending_escape'], ending: 'escape' },
      ],
    },
  },
];
