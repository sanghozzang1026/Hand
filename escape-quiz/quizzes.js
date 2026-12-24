/* ============================================================
   👻 1-9반 방탈출 퀴즈 — 문제 데이터 (quizzes.js)
   ------------------------------------------------------------
   문제·정답·힌트를 바꾸려면 이 파일만 수정하면 됩니다.
   (수정 후 저장 → 새로고침. 이미지는 assets/ 안에 넣으세요.)

   · prompt  : 입력칸 위에 보여 줄 한 줄 질문 (없으면 "정답 입력" 표시)
   · image   : 문제 이미지 경로
   · answers : 정답 목록. 대소문자와 공백은 자동으로 무시됩니다.
               (예: "IN" → in / In / " i n " 모두 정답 처리)
   · hint    : 문제당 딱 1개. { image, caption, alt }
   · placeholder : 입력칸 안내 문구

   ghosts : 틀렸을 때 무작위로 번갈아 나오는 귀신 이미지 목록
            (연속으로 같은 귀신이 나오지 않게 섞여서 등장)
   ============================================================ */

window.ESCAPE_QUIZ = {
  title: "1-9반 방탈출 퀴즈",

  questions: [
    /* ---------- Q1. 3507 ↔ (?) M ---------- */
    {
      id: "q1",
      name: "3507 ↔ (?) M",
      prompt: "다음 암호를 풀고 (?)에 들어갈 두 글자 알파벳을 맞혀 보세요.",
      image: "assets/q1-problem.jpg",
      imageAlt: "칠판에 적힌 3507 ↔ (?) M. (?)에 들어갈 두 글자 알파벳을 묻는 문제.",
      answers: ["IN"],
      placeholder: "두 글자 알파벳",
      hint: {
        image: "assets/q1-hint.jpg",
        alt: "힌트 1 쪽지 — 디지털 숫자와 알파벳을 정면 그대로만 보지 말고, 화면을 180도 거꾸로 뒤집어 보라고 적혀 있다.",
        caption: "디지털 숫자와 알파벳을 정면 그대로만 보지 마세요. 화면을 180도 거꾸로 뒤집어 보면 숨겨진 영어 단어가 보일 겁니다."
      }
    },

    /* ---------- Q2. 동그라미 개수 ---------- */
    {
      id: "q2",
      name: "동그라미 개수",
      prompt: "보기 ①~④가 나타내는 숫자를 순서대로 이어 붙여, 네 자리 비밀번호를 만드세요.",
      image: "assets/q2-problem.jpg",
      imageAlt: "피 묻은 초록 칠판에 적힌 숫자 등식들(8806 = 6, 7111 = 0 …)과 보기 ① 7112 ② 8608 ③ 5503 ④ 6597.",
      answers: ["0612"],
      placeholder: "네 자리 숫자",
      hint: {
        image: "assets/q2-hint.jpg",
        alt: "힌트 1 쪽지 — 수학 계산이 아니라 숫자 자체의 모양을 유심히 살펴보라고 적혀 있다.",
        caption: "수학 계산(덧셈·뺄셈)이 아닙니다. 숫자의 값이나 크기가 아니라 숫자 자체의 ‘모양’을 유심히 살펴보세요."
      }
    },

    /* ---------- Q3. 암호학자 K의 갈색 관 ---------- */
    {
      id: "q3",
      name: "암호학자 K의 갈색 관",
      prompt: "관 위의 격자 3개가 가리키는 자물쇠의 세 자리 숫자는?",
      image: "assets/q3-problem.jpg",
      imageAlt: "CRYPTOGRAPHER K 라고 새겨진 갈색 관과 3×3 격자 3개. 옆의 쪽지에 상황 설명과 ‘자물쇠의 세 자리 숫자는?’ 질문이 적혀 있다.",
      answers: ["710"],
      placeholder: "세 자리 숫자",
      hint: {
        image: "assets/q3-hint.jpg",
        alt: "힌트 1 쪽지 — 관 위의 격자 3개를 정면에서 가로로만 보지 말고, 고개를 옆으로 90도 꺾어 바라보라고 적혀 있다.",
        caption: "관 위의 격자 3개를 정면에서 가로로만 보지 마세요. 고개를 옆으로 90도 꺾어 바라보면 익숙한 숫자의 형태가 보입니다."
      }
    },

    /* ---------- Q4. WASD 쪽지 ---------- */
    {
      id: "q4",
      name: "WASD 쪽지",
      prompt: "쪽지의 규칙을 따라 교실 뒷문 도어락의 네 자리 비밀번호를 입력하세요.",
      image: "assets/q4-problem.jpg",
      imageAlt: "낡은 책상 위 쪽지 두 장. 왼쪽에는 SAWD·AWDSSA·DSASD·DSADSA 알파벳 줄과 W·A·S·D 키 그림, 오른쪽에는 1-9반 교실 뒷문 도어락을 열어야 한다는 상황과 질문이 적혀 있다.",
      answers: ["0923"],
      placeholder: "네 자리 숫자",
      hint: {
        image: "assets/q4-hint.jpg",
        alt: "힌트 1 쪽지 — 알파벳을 영어 단어로 읽지 말고, 키보드 그림(W·A·S·D)이 무엇을 뜻하는지 떠올려 보라고 적혀 있다.",
        caption: "알파벳을 영어 단어로 읽으려 하지 마세요. 그려진 키보드 그림(W·A·S·D)이 무엇을 뜻하는지 떠올려 보세요."
      }
    }
  ],

  /* 틀렸을 때 나오는 진짜 귀신들 (escape-ops에 있던 실제 공포 이미지)
     - 첫 번째(blood_tears.jpg)는 세션의 첫 오답에서 나오고,
       그 뒤로는 섞인 순서대로 하나씩 번갈아 나옵니다. */
  ghosts: [
    "assets/ghosts/blood_tears.jpg",
    "assets/ghosts/boiled_one.jpg",
    "assets/ghosts/hood_smile.webp",
    "assets/ghosts/red_skull.jpg",
    "assets/ghosts/doorway_stare.webp",
    "assets/ghosts/stare.jpg",
    "assets/ghosts/sliding_door.webp",
    "assets/ghosts/red_dog.jpg",
    "assets/ghosts/crawl_corridor.webp",
    "assets/ghosts/noise_ghost.webp"
  ]
};
