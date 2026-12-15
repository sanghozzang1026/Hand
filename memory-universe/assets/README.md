# public/assets

3D 월드는 **절차적 생성**(GLSL 셰이더 + 프리미티브 + InstancedMesh)으로 만들어져
외부 모델/텍스처 파일에 의존하지 않습니다. 번들 크기를 줄이고 라이선스 문제를 피하기 위함입니다.

## 폴더 규칙
- `models/` — (선택) glTF/GLB 캐릭터·소품. 추가 시 `useGLTF` + `Suspense`로 lazy 로드
- `textures/` — (선택) 환경 텍스처. HDR은 `drei`의 `Environment`로 교체 가능
- `audio/` — 대륙별 배경 음악(현재 미포함, `config.music.file`만 정의됨)
- `images/` — UI 일러스트·아이콘. Next `Image`는 `unoptimized`로 설정됨

파일을 추가하면 `src/world/<region>/config.ts`의 `assets` 항목과 함께 문서화해 주세요.
