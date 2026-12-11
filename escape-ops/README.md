# ESCAPE OPS · 방탈출 통합 원격 관제실

학교 방탈출 현장을 **아이패드 관제실 · 폰 3대(카메라) · 학교 TV(디스플레이)** 로 한 화면에서 묶는 정적 웹앱입니다.
설치도, 유료 API도, 백엔드 서버도 필요 없고 GitHub Pages에서 그대로 동작합니다.

- 배포 주소: `https://sanghozzang1026.github.io/Hand/escape-ops/`
- 룸 코드로만 연결되므로 같은 현장의 기기끼리 섞이지 않습니다. (예: `ROOM-1026`)

## 접속 모드

| 모드 | URL | 하는 일 |
| --- | --- | --- |
| 🎛️ 관제실 | `?mode=control&room=ROOM-1026` | 타이머·6구역 진행·카메라 3대·원격 사운드·힌트 TTS |
| 📱 폰 카메라 | `?mode=cam1` / `cam2` / `cam3` | 1탭으로 카메라 송출 + 효과음·힌트·TTS 수신 |
| 📺 TV | `?mode=tv` | 대형 타이머·현재 구역·힌트/경고 연출 |

관제실 상단 **QR · 링크** 버튼을 누르면 폰 3대와 TV용 QR이 한 번에 나옵니다.

## 동작 방식

- **실시간 동기화**: 공개 MQTT 브로커(`wss://broker.emqx.io:8084/mqtt`, 실패 시 `wss://broker.hivemq.com:8884/mqtt`)를
  룸 코드 기준 토픽으로 사용합니다.
  - `escapeops/v2/{룸}/s` 타이머·진행 구역·힌트·연출
  - `escapeops/v2/{룸}/p/{클라이언트}` 기기 접속 상태(4초 하트비트)
  - `escapeops/v2/{룸}/sig/…` WebRTC 시그널링
- **카메라**: 폰이 `RTCPeerConnection`(STUN `stun.l.google.com:19302`)으로 송출하고 관제실이 수신합니다.
  시그널링은 MQTT로 오가며, 끊기면 15~20초 간격으로 자동 재협상합니다.
- **효과음**: WAV를 브라우저에서 직접 합성(비명·속삭임·철문·심장박동·알림음·사이렌)해
  `<audio>`로 재생합니다. iOS Safari는 첫 탭에서 잠금을 풀고, 이후 탭/명령마다 재점검합니다.
- **힌트**: 공포 폰트 팝업 + 한국어 TTS(`SpeechSynthesis`)를 폰/TV에서 함께 재생합니다.

## 현장 세팅 (3분)

1. 아이패드에서 관제실을 열고 룸 코드를 정합니다.
2. **QR · 링크**로 폰 3대와 TV를 접속합니다.
3. 폰에서 **카메라 · 오디오 시작**을 한 번 탭하고 방에 거치합니다. (화면 꺼짐 방지 자동)
4. TV는 노트북에서 열고 `F` 키로 전체화면, **사운드 켜기**를 한 번 누릅니다.
5. 폰을 블루투스 스피커와 페어링해 두면 효과음·TTS가 방에서 재생됩니다.

> 카메라 화면이 뜨지 않으면 폰과 아이패드를 **같은 공유기(또는 아이패드 핫스팟)** 에 연결하세요.
> 학교 와이파이가 기기 간 통신을 막는 경우가 있습니다.

## 로컬에서 띄우기

```bash
cd work/hand-vision-pages
python3 -m http.server 8080
# http://127.0.0.1:8080/escape-ops/?mode=control&room=ROOM-1026
```

사내 브로커 등 다른 브로커를 쓰려면 `?broker=wss://내브로커:8084/mqtt` 를 붙이면 됩니다.

## 파일

```
escape-ops/
  index.html        랜딩 + 모드 라우팅
  css/style.css     전체 스타일(관제실/폰/TV/연출)
  js/mqtt.js        의존성 없는 MQTT 3.1.1 over WebSocket 클라이언트
  js/bus.js         룸 버스(상태·접속·시그널링 라우팅, 브로커 페일오버)
  js/fx.js          WAV 합성 사운드 엔진 + 화면 연출(플래시/암전/경고/힌트)
  js/control.js     관제실
  js/cam.js         폰 카메라 노드
  js/tv.js          TV 디스플레이
  js/ui.js          공용 유틸(QR, 토스트, 모달, 타이머 동기화)
  js/qrcode.js      QR 생성 (qrcode-generator, MIT © Kazuhiko Arase)
```
