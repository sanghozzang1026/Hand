# 👻 1-9반 방탈출 퀴즈 (escape-quiz)

1-9반 공포 방탈출용 문제 풀이 웹앱. 틀리면 귀신 점프스케어, 맞히면 다음 문제.

- 배포 주소: https://sanghozzang1026.github.io/Hand/escape-quiz/
- 외부 라이브러리·CDN 없음 (완전 정적, 오프라인에서도 동작)

## 문제·정답·힌트 바꾸기

`quizzes.js` 파일 하나만 고치면 됩니다.

```js
{
  id: "q1",
  prompt: "입력칸 위 한 줄 질문",
  image: "assets/q1-problem.jpg",
  imageAlt: "문제 이미지 설명",
  answers: ["IN"],              // 대소문자·공백 무시
  placeholder: "두 글자 알파벳",
  hint: {                       // 문제당 딱 1개
    image: "assets/q1-hint.jpg",
    alt: "힌트 이미지 설명",
    caption: "힌트 한 줄 설명"
  }
}
```

- 문제 추가/삭제: `questions` 배열에 넣고 빼면 진행 표시(Q1 / 4, 세그먼트)도 자동으로 맞춰집니다.
- 귀신 순서: `ghosts` 배열 첫 번째가 그 판의 첫 오답에 나오고, 나머지는 섞여서 연속으로 같은 귀신이 나오지 않게 번갈아 나옵니다.

## 파일 구성

- `index.html` — 화면 마크업 (시작 / 퀴즈 / 탈출 성공 / 점프스케어 / 모달)
- `styles.css` — 매트 블랙 + 크림슨 테마, 점프스케어·정답 애니메이션
- `quizzes.js` — 문제·정답·힌트·귀신 데이터
- `app.js` — 퀴즈 진행, 타이머, 힌트, 줌, 점프스케어, 사운드
- `assets/` — 문제·힌트 이미지(JPEG), `ghosts/`(실제 귀신 이미지), `sfx/`(비명·정답음)
