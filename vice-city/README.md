# VANTA v2.7 — NOVA CITY 3D Open-World City

Miami / LA sunset beach + expanded **NOVA CITY** downtown skyline open-world driving game. Pure HTML/CSS/JS with vendored Three.js r160 — no build step, served as static files from GitHub Pages.

Live: https://sanghozzang1026.github.io/Hand/vice-city/

> **v2.7 HDRI 하늘 · 평면반사 · 볼류메트릭 라이트 · Shadow Mapping · PBR 강화** — v2.6 기능과 레이아웃(`auditLayout()` **0 overlaps / 542,086 checks**, 콜라이더 1,009)을 그대로 보존한 채 렌더링·조명 파이프라인만 확장:
> - **진짜 HDRI 하늘 (Poly Haven CC0 1K `.hdr` 3종 → `RGBELoader` → `PMREMGenerator`)**: `assets/hdri/sunflowers_puresky_1k.hdr`(낮·맑음), `industrial_sunset_puresky_1k.hdr`(노을), `kloppenheim_02_1k.hdr`(밤·별하늘). r160 `examples/jsm/loaders/RGBELoader.js`를 `vendor/RGBELoader.js`로 벤더링(로컬 `three.module.min.js` import). `js/atmosphere.js`가 3종을 비동기 로드해 **PMREM `envMap` 3종**을 만들고, 로드된 HDR은 극단값(태양·달 원반 10³~10⁵)을 `maxLum`(5/4/3)으로 클램프해 PMREM은 프리셋별 `envGain`(0.62/0.42/0.20)으로 스케일 → 젖은 도로·통유리·차량이 하얗게 날리지 않음. **`GameClock` 낮/노을/밤 가중치**로 HDRI 스카이 돔(`uDay/uDusk/uNight` 블렌딩, 노출·채도·틴트·골든아워 리그레이드·수평선 글로우, 태양 방위각에 맞춘 Y회전 정렬, 밤 별·달)과 `scene.environment`(단계별 PMREM)를 구동. 로드 실패·오프라인 시 기존 절차적 PMREM 하늘로 자동 폴백(콘솔 에러 0).
> - **진짜 평면반사 (Planar Reflection — `js/atmosphere.js`)**: 미러 가상 카메라 + 경사 클립 평면(oblique near-plane, `clipBias 0.003`) + 월드 좌표 투영 텍스처 행렬 + HalfFloat HDR 렌더타깃. ① **바다**: 물 셰이더(`WATER_FRAG`)가 바다 반사 RT를 파도 법선(거리 LOD로 원거리 에일리어싱 제거)·프레넬·2탭 스미어로 샘플링 → 스카이라인·보드워크·노을 하늘이 거꾸로 비침. ② **젖은 도로·물웅덩이**: 도시 도로(384×324)·다운타운 `VANTA BOULEVARD`·`PARK AVENUE`에 반사 오버레이 3개 — 기존 wet 아스팔트 roughness 맵의 웅덩이(rough≈0.05)는 선명한 거울, 젖은 필름은 약한 광택, 마른 곳은 매트(강도 0). 비/천둥번개(`wetness>0.08`)에서만 활성, 맑은 낮엔 꺼짐. 반사 패스에서는 모든 미러·비·빔·갓레이(`userData.noReflect/mirrorSelf`)를 숨겨 재귀 반사를 방지. 해상도는 프리셋 연동: `LOW` 바다 256·도로 OFF, `MEDIUM` 512, `HIGH` 768, `ULTRA` 1024. 활성 시 기존 env-map 웅덩이 원판은 자동 숨김.
> - **볼류메트릭 라이트**: ① **태양 갓레이**(`GodRays` 빌보드 팬, `AdditiveBlending · depthWrite:false · fog:false`, 각도 스트리크 + 샤프트별 rim-fade + 중심 화이트아웃 방지 + 거리/에지 페이드) — 노을·낮에 태양 방향(마천루 사이/바다 위)으로 표시, 밤·흐림·LOW 품질에선 숨김. ② **차량 헤드라이트 빔**(`car_models.js`): 콘 길이 8.2m·개구 1.68m로 확장 + `onBeforeCompile` 셰이더(뷰각 rim-fade·거리 지수 감쇠·비안개 일렁임), 밤/비/노을(`night>0.04 || wetness>0.5 || day<0.52`)에 플레이어·교통·경찰차 전부 표시. ③ **가로등 빛기둥**: v2.6 `pole/bulb` 단위 스케일·낮 숨김 100% 보존하면서 비/안개 산란 시 황갈색(나트륨/앰버) 틴트·부드러운 감쇠로 조율(`downtown.js`, `world.js`).
> - **Shadow Mapping 강화**: `PCFSoftShadowMap`, 프리셋별 해상도 `LOW 1024 / MEDIUM 2048 / HIGH 2048 / ULTRA 4096`(프리셋 전환 즉시 RT 재할당). 태양 `DirectionalLight`가 **플레이어를 따라다니는 타이트 ortho frustum**(좌우 ±64m(HIGH/ULTRA)·±58m(MED)·±50m(LOW), 상단 +1.95×·하단 −1.15×로 낮은 태양의 마천루 그림자 수용, near 36/far 430)을 쓰고, **그림자 맵 텍셀 그리드에 타깃 스냅**해 이동 중 그림자 떨림 제거. `bias −0.00035 / normalBias 0.42`. 플레이어·캐스트·시민(100인 풀)·차량·가로등(다운타운 36+오션 드라이브)·팜·랜드마크·**다운타운 타워 29개 전부**가 캐스터.
> - **PBR Materials 강화**: HDRI `scene.environment`와 맞물려 아스팔트(`bumpScale 1.05→습윤 1.27`, `envMapIntensity 0.42→습윤 +1.95`), 보도블럭(`bump 0.62/1.15`), 통유리 커튼월(`bump 0.82`, `env 1.42`), 금속 프레임(`roughness 0.34 · env 1.22`), 모래(`bumpMap`, roughness 0.86), 차량 페인트(clearcoat 1.0 · clearcoatRoughness 0.035 · metalness 0.60 · env 2.05), 틴티드 유리(env 2.4)를 미세 튜닝.
> - 캐시버스팅 `styles.css?v=2.7` / `js/main.js?v=2.7`(+주요 모듈 쿼리), 타이틀 배지·매니페스트·타이틀 칩 `✨ HDRI 하늘·평면반사` · `v2.7`.
>
> **v2.7 검증**: `auditLayout()` **0 overlaps / 542,086 checks / 1,009 colliders**, **v2.0 회귀 QA 18/18 true**(`work/vanta_v27_qa.json`, 콘솔·페이지 에러 0·HTTP 실패 0), **v2.7 테스트 37/37 true**(`work/vanta_v27_test.json` — 기존 v2.6 17개 항목 + 신규 20항목: HDRI 3종 로드·PMREM 3종·`scene.environment` 바인딩·낮/노을/밤 단계 전환, 바다/젖은 도로 미러 RT 생성·활성·프리셋 해상도·LOW 도로 OFF·갓레이 노을 ON/밤·LOW OFF, 그림자 PCFSoft·프리셋 해상도·타이트 프러스텀·플레이어 추적·캐스터, PBR·헤드라이트 빔 셰이더, `.hdr` 200 응답). 스크린샷: `downloads/vanta-v27-sunset-ocean.png`(노을 HDRI+갓레이+바다 평면반사), `vanta-v27-downtown-day.png`, `vanta-v27-night-rain.png`(폭우 젖은 도로 평면반사+가로등 빛기둥+헤드라이트 빔), `vanta-v27-car-closeup.png`, `vanta-v27-title.png`, 보너스 `vanta-v27-skyline-reflection.png`·`vanta-v27-shadows.png`. (FPS는 SwiftShader 소프트웨어 렌더 기준으로만 측정 — 실제 iPhone GPU FPS 미측정.)
>
> v2.0은 v1.2의 해변·보드워크·스카이라인·7인 3D 캐스트·8종 차량·14개 랜드마크·스트릿 소품·자유 미션 3종·`force-landscape` 모바일 회전을 **그대로 보존**한 채, 아래 대규모 모듈을 바로 그 위에 통합한 업그레이드입니다.

> **v2.6 캐릭터 리디자인 · 가로등 수정 · 차량 파괴→경찰 다중 추격 핫픽스** — v2.5 기능과 레이아웃(겹침 0건 / 542,086검사)을 그대로 보존한 채:
> - **캐릭터 얼굴·어깨 전면 리디자인 (`js/character.js`)**: 로우폴리 머리에 붙여 언캐니했던 3D 돌출 눈·코·입술·눈썹 지오메트리를 전부 제거하고, **512×512 절차적 일러스트 얼굴 텍스처**(부드러운 피부 그라데이션, 클린 알몬드 눈매·홍채 방사 섬유·리무벌 링·듀얼 캐치라이트·윗눈꺼풀 그림자·쌍꺼풀 라인, 테이퍼드 눈썹, 페인팅 코 음영·콧방울, 입꼬리·아랫입술 하이라이트, 블러셔, 캐스트별 고유 피부톤/눈색/눈썹/수염/에비에이터 선글라스)를 매끈한 에그형 머리 로프트에 정면 UV 매핑. 주인공 2인 + 7인 캐스트 + 시민 16종 얼굴 모두 개별 512px 맵(캐시 공유).
> - **볼 어깨 제거**: 마네킹처럼 튀어나오던 델토이드 구를 없애고, 목→어깨→가슴→허리로 이어지는 **하나의 테이퍼드 토르소 로프트 + 납작한 슬리브 헤드**로 연속 실루엣을 재조형(주인공 1·2 포함). 머리카락은 볼륨 덩어리 + 곡면 스트랜드로 다듬고 발밑 소프트 컨택트 섀도 유지.
> - **캐스트 레퍼런스 일치**: 댄니(웨이브 브라운·`M` 그래픽 티·실버 체인·왼팔 시계·**팔짱 포즈**), 소피아(긴 다크 브라운 웨이브·레드 크롭 탑·로우라이즈 데님·링 귀걸이/팔찌), 브래들리(블랙/화이트 베이스볼 자켓 `A` 레터링·그레이 티·목 타투), 빅터(올백 다크 헤어·짙은 수염·블랙 에비에이터·블랙 수트+그레이 오픈 셔츠), 엠마(긴 금발 웨이브·화이트 크롭 탑·블루 데님), 라이언(숏 다크 헤어·에비에이터·네이비 유니폼+`POLICE` 전술 조끼·배지·무전기), 루카스(`24/7` 네이비 캡·연회색 셔츠·`24/7` 앞치마). 여주인공(울프컷·웨더드 봄버·크롭 탑·2단 체인·카고·더블 벨트/허벅지 스트랩·핑거리스 글러브·시계·부츠·목 타투), 남주인공(애쉬 브라운 웨이브·MA-1·헤더 후드·흰 티·흑청진·왼손 시계·스니커즈) 동일 기준.
> - **다운타운 가로등 검은 원뿔 버그 수정 (`js/downtown.js`, `js/world.js`, `js/textures.js`)**: 원인은 볼류메트릭 콘이 아니라 가로등 인스턴스 루프에서 streak용 공유 벡터 `s`(1.9,1,9.5)·`q`가 다음 가로등의 `pole`/`bulb` 인스턴스에 그대로 재사용돼 2번째 가로등부터 **기둥이 3m 검은 기둥으로, 전구가 4.6m 크림 원반으로 확대**된 것. 루프마다 스케일/쿼터니언 리셋으로 수정. 추가로 **낮에는 콘·글로우·할로·스트릭 `visible=false`**, 밤/노을/비에만 `AdditiveBlending` + `depthWrite:false` + `DoubleSide` + **뷰각 rim-fade 셰이더(`onBeforeCompile`)** + 수직 그라데이션 캔버스 텍스처(128×256)로 위가 밝고 아래로 부드럽게 사라지는 진짜 반투명 빛기둥 렌더링(다운타운 36개 + 기존 시내 130개).
> - **차량 파괴 → 즉시 수배·경찰 다수 추격 (`js/props.js`, `js/main.js`, `js/audio.js`)**: 소품은 머지 지오메트리 안의 버텍스 범위를 기록해 두어, 차로 들이받으면 **해당 소품만 분리해 파편 메시로 충격 방향으로 날아가 회전·바운스**(`propsSys.shatter`), 콜라이더 즉시 제거, 스파크·먼지 파티클, Web Audio `smash` 파손음, 카메라 셰이크. **소화전은 물기둥 제트**(Points 70개, 10초)가 분사. 수배는 즉시 ★ 상승(0.28s 쿨다운 + 4초 내 연속 파괴 2개마다 추가 ★ → ★1→★5 빠른 누적), AI 차량 추돌(`trafficCrimeCd` 0.45s)과 보행자 충돌도 즉시 ★ 상승. **★1=2대 / ★2=3대 / ★3=4대 / ★4=5대 / ★5=6대** 경찰차가 수배 상승 순간 시야 밖 뒤쪽·옆 도로에 즉시 스폰되어 사이렌·경광등으로 추격, 거리순으로 **정면 0 / 좌우 ±2.9m / ±5.0m 플랭크 슬롯**을 배정받아 포위, 140m 이상 벌어지면 앞/옆 도로에서 재스폰. ★0 해제 시 전원 디스폰·사이렌 종료.
> - 캐시버스팅 `styles.css?v=2.6` / `js/main.js?v=2.6`(+주요 모듈 쿼리), 타이틀·매니페스트·토스트 `v2.6`.
>
> **v2.6 검증**: `auditLayout()` **0 overlaps / 542,086 checks**, v2.0 회귀 QA **18/18 true**(콘솔·페이지 에러 0), v2.6 전용 테스트 **17/17 true**(`work/vanta_v26_qa.json`: 가로등 인스턴스 단위 스케일·낮 숨김·밤 표시·Additive/rim 셰이더, 512px 얼굴 맵·구 얼굴 파츠 제거·목 타투, 소화전 파괴→★1·경찰 2대·물기둥·콜라이더 −1, 연속 파괴 ★5·경찰 6대, 교통차 추돌 ★2·경찰 3대, ★별 경찰 수 2/3/4/5/6, ★0 해제). 스크린샷: `downloads/vanta-v26-{npcs,title,downtown-day,night-rain,police-chase}.png`.
>
> **v2.5 그래픽 대수술** — 위 기능·레이아웃·겹침 0건(`auditLayout()` 542,086검사 그대로)을 **손대지 않고 보존**한 채 렌더링 파이프라인만 전면 교체:
> - **동적 PMREM 환경 반사**: 하늘 그라데이션·태양 원반·수평선 노을·도시 글로우가 담긴 `scene.environment`를 시간/날씨/계절 변화에 맞춰 **스로틀(≥0.65s, 시그니처 변화 시에만) 재베이킹** → 통유리·차량 페인트·젖은 도로가 실제 하늘을 반사. `ACESFilmicToneMapping` 노출을 일출·낮·골든아워·야간·폭풍에 연동하고, 키 태양광 + 헤미스피어 + 쿨 필 + 반대편 **림라이트**의 4광 구조로 대비 강화.
> - **하늘·구름**: 도메인 워프 FBM 적운 덱(태양이 닿는 밝은 윗면/그늘진 아랫면·실버라이닝) + 권운 스트레이크 + 수평선 골든 글로우 밴드 + 16장 빌보드 구름 스프라이트 레이어 + 태양/달 글로우 스프라이트.
> - **PBR 통유리 마천루**: `textures.js`에 알루미늄 멀리언·스팬드럴·깊은 블루/틸 유리·블라인드/커튼/실내 실루엣·따뜻한 실내등이 들어간 커튼월 생성기(`makeCurtainWallMaps`) 추가 → 기존 117개 건물 12스타일 + 다운타운 29타워 전면 교체. 스타일별 `map / emissive / detail(R=height·G=roughness·B=metalness)`로 bumpMap·roughnessMap·metalnessMap을 묶어 유리(거울 반사)·콘크리트·벽돌·데코 스투코를 구분. 옥상 **파라펫**, **빨간 항공 장애등(점멸)**, 간판/크라운 **네온 글로우**, 1층 **쇼윈도 스트립(인스턴스 1콜)+어닝(1콜)** 추가.
> - **PBR 아스팔트 & 젖은 도로**: 512px 절차적 아스팔트(골재·균열·타르 패치·타이어 자국·맨홀) + dry/wet 2종 detail 맵(마른 날엔 깨끗한 그레인, `wetness`가 임계치를 넘으면 거울 같은 웅덩이 패치 0.05 roughness/0.9 metalness 맵으로 교체). 보도블록 타일 이음매·per-tile 높낮이·석회립(curb) 스트립, 보드워크 플랭크 PBR, 비/뇌우 시 **가로등·간판 반사 스트릭**(애디티브 인스턴스) + 웅덩이 34곳. `wetness`에 따른 roughness/metalness/envMapIntensity 변화는 v2.0 계약 그대로 유지.
> - **다층 글로우(가짜 셀렉티브 블룸)**: 가로등 **볼류메트릭 라이트 콘**(인스턴스 130개), 2겹 램프 글로우(코어 + 와이드 할로), 지면 라이트 풀, 건물 크라운/간판 네온 할로 포인트, 차량 **헤드라이트 원뿔 빔 + 지면 라이트 풀 + DRL/테일 스프라이트**, 슈퍼카 언더글로우, 시네마틱 비네트(2차 CSS 그라데이션). EffectComposer/UnrealBloom 미사용 — SwiftShader/iOS에서도 WebGL 에러 0건인 가벼운 애디티브 레이어만 사용.
> - **캐릭터·NPC**: 100인 시민·7인 캐스트 모델을 로프트 토르소·델토이드·팔꿈치/무릎 관절·테이퍼 팔다리·스니커즈·턱선/코/귀/눈썹/눈(흰자·동공)/입술/선글라스 프레임·레이어드 헤어로 재조형, 옷감 PBR(가죽 leather roughness 0.34 ↔ 데님/면 0.84) 적용. 발밑 **소프트 컨택트 섀도**(라디얼 그라데이션)로 전 캐릭터 접지. 리지드 파트는 머티리얼별 `mergePartsGeo` 배칭으로 NPC 1인당 드로우콜을 대폭 절감(HIGH 드로우콜 562→578). 발 위치를 지면에 정렬(기존 0.13m 부유 수정), 기존 `overlaps: 0`·캐스트 좌표계·애니메이션 API 보존.
> - **차량 8종**: 자동차 페인트 `MeshPhysicalMaterial`(clearcoat 1.0 / roughness 0.22 / envMapIntensity 1.85), 틴티드 리플렉티브 유리(clearcoat, envMapIntensity 2.2), 메탈 디테일/휠 업그레이드, 헤드라이트 빔·지면 풀·테일 글로우 야간 강화.
> - 캐시버스팅 `styles.css?v=2.5` / `js/main.js?v=2.5`, 타이틀·매니페스트·토스트 `v2.5` 표기.
>
> **v2.5 검증**: `git` 커밋 후 Playwright 재검증 — `auditLayout()` **0 overlaps / 542,086 checks**, QA 요약 18/18 `true`(콘솔·페이지 에러 0, 모바일 `force-landscape` 포함), 드로우콜 LOW 561 / MEDIUM 571 / HIGH 578 / ULTRA 843 (v2.0: 545/555/562/764), 삼각형 ~627k, 텍스처 58(2MB 이하 캔버스 절차 생성·외부 이미지 0). 스크린샷: `downloads/vanta-v25-{title,downtown-day,sunset-city,night-rain,car,npcs}.png`.

## Features (v2.0)

### 1. Real-Time World Simulation (`js/worldsim.js`)
- **RealTimeManager / GameClock**: 기기의 현지 날짜·시간대(Asia/Seoul 등) 1:1 연동, 오프라인(앱 종료 중 경과 시간) 보정, 시스템 시간 변경 감지(`systemTimeChanges`).
- **≡ 메뉴 → 🌦 환경/시간** 테스트 미리보기: 시간 슬라이더(0~23시), 빠른 시간 버튼(06/12/17/22/03시), 날씨 8종 버튼, 계절(자동/봄/여름/가을/겨울), **`⏱ 실시간 복귀`** 버튼.
- **SeasonManager**: 마이애미 아열대 4계절(봄 3~5, 여름 6~8, 가을 9~11, 겨울 12~2) — 기온·습도·강수확률·일조량·식생 색조 변화, **겨울에도 눈(snow) 0% — 눈 파티클/눈 날씨 없음**.
- **WeatherManager**: 8종(`CLEAR`, `CLOUDY`, `RAIN`, `HEAVY_RAIN`, `THUNDERSTORM`, `FOG`, `STRONG_WIND`, `TROPICAL_STORM`) — 계절별 확률, 스트릭 비 파티클(최대 1600), 번개 섬광(`#lightning-flash`)·천둥 Web Audio, 강풍 야자수 잎 셰이더 흔들림, 젖은 도로 `roughness`/`metalness` 반영, 안개 밀도, 웅덩이, 폭풍 파도·수면 반사.
- **SolarSystem**: 마이애미 실제 위도·경도 **25.76°N, 80.19°W** 기반 NOAA 일출·일몰·태양 고도·방위각 계산, **달 위상/조도(Moon Phase)**, 900개 별·계절별 별자리(ORION·LEO·CYGNUS·LYRA·PEGASUS) — 태양 계산은 **30초 주기로만 스로틀링**(매 프레임 재계산 금지).
- **LightingManager**: 태양/달 방향광·그림자 각도, 헤미스피어/앰비언트 톤, 노출, 야간 건물 창문·가로등 자동 발광.
- **NPCScheduleManager**: 상점 15곳 영업시간(24/7 상시 + 5-24/9-17/11-23/9-19/8-20/10-22/6-22 등), 시간대별 교통량 배수(새벽 0.52 ~ 저녁 1.28)와 도시 활성도(HIGH/QUIET).
- **EnvironmentManager**: 젖은 아스팔트 반사, 웅덩이, 안개, 바다 폭풍 파도, 구름/오버캐스트, 스타/달 하늘 셰이더.

### 2. DOWNTOWN DISTRICT 대규모 확장 (`js/downtown_data.js`, `js/downtown.js`)
- 기존 도시 동쪽 `x 192.6~334, z ±144`에 **DOWNTOWN DISTRICT** 확장: 고층 타워 **29개**(유리 커튼월 `glass`, 곡면 `curved`, 스텝 `stepped`, 주거 `residential`), 상업/주거 4개 블록, **VANTA CENTRAL PARK**(연못·전망대·벤치·나무 16그루), **NOVA MULTI-LEVEL PARKING**(4층 데크·램프), **VANTA BOULEVARD / PARK AVENUE** 도로·광장.
- 타워는 `InstancedMesh` 크라운/가로등/나무/주차장 기둥과 로우/하이 LOD, `THREE.Frustum` + 거리 컬링으로 렌더링.
- `auditLayout()` 재실행 결과 **0 overlaps** (총 542,086 검사, 콜라이더 1,009개 = 기존 961 + 다운타운 48).

### 3. 100인 NPC AI 시스템 (`js/npc_ai.js`)
- 고유 ID·이름·성별(50/50)·직업 20종·역할 6종·스케줄 7프로필을 가진 **시민 NPC 풀 100명** — 품질별 활성 렌더링 `LOW 28 / MEDIUM 50 / HIGH 75 / ULTRA 100`.
- **7가지 상태 FSM**: `Idle`, `Walking`, `Running`, `Talking`, `Waiting`, `Shopping`, `Reacting` — 7개 showcase keeper로 모든 품질에서 7상태가 상시 실제 활성.
- 기존 보도·보드워크 40개 경로 + 다운타운 블록 순환 경로 4개, 시간대별 상점/공원/해변 방문, 가까운 NPC끼리 대화(💬 버블), 차량 접근 시 `Reacting → Running` 회피, 거리 기반 시뮬레이션 스로틀(근거리 매 프레임 / 40m+ 8Hz / 85m+ 4Hz).
- 기존 **7인 주요 캐스트 3D NPC 전원 보존** (대니·소피아·브래들리·빅터·엠마·라이언·루카스).

### 4. 5챕터 메인 스토리 (`js/story_data.js`, `js/story.js`)
- **세계관**: NOVA CITY (마이애미 해안 대도시) — **VANTA**.
- 5챕터: `RETURN` → `CONNECTION` → `BETRAYAL` → `THE TRUTH` → `FINAL DECISION`.
- 데이터 기반 JSON 스타일 구조(`STORY_CHAPTERS`, `SPEAKERS`, `ENDINGS`)로 대사·선택지·조건부 브랜치 추가 용이.
- **표정 6종 시트 연동**: `assets/cast_sheets/{slug}-expr.jpg` (3×2: 무표정·미소·분노·놀람·결의·걱정)에서 CSS `background-position`으로 실시간 크롭 전환.
- 선택지·호감도(대니/소피아/브래들리/빅터/라이언)·플래그가 후속 대사(브랜치)와 결말에 실제 반영.
- **멀티 엔딩 3종**: `정의의 길`(`justice`) / `도시의 지배자`(`rule`) / `그림자 탈출`(`escape`).

### 5. 이벤트 기반 미션 시스템 & 실제 플레이 가능 메인 미션 5개 (`js/missions_data.js`, `js/missions.js`)
- 8종 유형: `MAIN`, `SUB`, `EXPLORE`, `CHARACTER`, `DRIVE`, `COLLECT`, `RANDOM_EVENT`, `CHOICE`.
- 10개 필수 필드: `id`, `name`, `description`, `startingNpc`, `startingLocation`, `objectives`, `completionConditions`, `failureConditions`, `rewards`, `nextMissionId`.
- 수락·진행·목표 갱신·성공·실패·보상(`$` + 호감도)·취소·재시도, **≡ 메뉴 → 📜 미션** 탭, `localStorage` 저장.
- **메인 미션 5개**: `M1_RETURN` ~ `M5_FINAL` — 이동·대화·운전·수집·10초 추격 생존·최종 선택까지 실제 완료 가능(수집 지점은 랜드마크 출입구 좌표로 접근 가능하게 배치). **사이드 미션 7개** 추가, 기존 자유 미션 3종(레이스/생존/회수) 유지.

### 6. 생활 & 경제 시스템 (`js/economy.js`)
- 화폐(`$`) ↔ 미션 보상·생존 보너스·벌점/체포 벌금 연동.
- 상점 4종: `24/7 편의점`(루카스), `의상 샵`, `차량 딜러십/차고`, `부동산 중개` — 중복 구매 차단, 잔액 부족 안내, 손상 데이터 복구.
- 인벤토리·구매 내역 로그 UI (`≡ 메뉴 → 💼 생활`).
- **의상 변경**: 1번 여자 / 2번 남자 3D 캐릭터 자켓·트림·이너 색상 즉시 변경·저장.
- **차량 8종 구매·차고 영구 소유** + 도색 저장 + 호출(소환).
- **부동산 4종**(아파트·고급 주택·호텔 스위트·오피스 타워) → **실제 사진 기반 내부 탐험 모달(세이프하우스: 사진 전환·핫스팟·3장 썸네일)** + 리스폰/스폰 지정 + 이동.

### 7. 완전 자동 저장 & 이어하기 (`js/save.js`)
- `localStorage` 자동 저장: 5초 주기 + 상태 변경 시 디바운스 + `visibilitychange`(백그라운드) + `beforeunload`/`pagehide` 즉시 저장.
- 복원: 위치·방향·탑승 차량/도색·선택 캐릭터·의상·돈·인벤토리·소유 차/부동산·구매 내역·스토리 챕터/선택/호감도/엔딩·활성 미션/목표/수집·그래픽/오디오/날씨 설정·`lastSavedAt` 기준 오프라인 경과 연속 진행.
- 손상된 JSON `try/catch` 기본값 복구, `≡ 메뉴 → ⚙ 설정 → 🗑 새 게임(초기화)` 확인/취소 버튼.

### 8. 생성 이미지 최적화 통합 (`assets/`)
- **캐스트 스튜디오 시트 14장** (`assets/cast_sheets/{slug}-turn.jpg` 1024px / `{slug}-expr.jpg` 960px 3×2) → `≡ 메뉴 → 👥 인물` 카드 클릭 모달(턴어라운드/표정 6종) + 스토리 대화창 6표정 크롭 연동.
- **경찰서 10종 뷰** (`assets/police/01-front.jpg` ~ `10-rooftop.jpg`, 900px) → 경찰서 랜드마크 모달에서 10뷰 탭 갤러리(정면·측면·후면·입구·로비·작전실·소품·야간·비·옥상).
- **NOVA CITY 아카이브 15장** (`assets/gallery/nova-*.jpg`, 960px) → `≡ 메뉴 → 🌍 갤러리` 카테고리 필터·라이트박스.
- `assets/` 합계 **7.5MB** (65개 파일, JPEG q82~85 리사이즈).
- 다크 글래스모피즘 UI 목업 톤 정돈(중앙 시야 깨끗하게 유지, `force-landscape` 대응 CSS 포함).

### 9. 사운드·성능·검증
- Web Audio: 도시 환경음(바다·바람·먼 도시), 비/천둥, 발소리(모래/보드워크/도로), 차량 엔진·경적·드리프트·사이렌, 대화 블립, UI 클릭, BGM 토글(첫 터치 시 안전 해제).
- **실측 QA**: `work/vanta_v2_qa.json` (최종 코드 기준), **실측 프로파일링**: `work/vanta_v2_perf.json`.
- **최종 스크린샷**: `downloads/vanta-v2-*.png` (title, beach-day, downtown-day, night-rain, story, missions, economy, safehouse, env, cast, gallery, police, npcs, mobile).

## QA Summary (v2.0)
| 항목 | 결과 |
|---|---|
| `auditLayout()` | **PASS · 0 overlaps** / 542,086 checks / 1,009 colliders (기존 961 + 다운타운 48) |
| 실시간 시계·시간대·오프라인 보정 | Asia/Seoul 1:1, `systemTimeChanges` 감지, `advanceOffline(3600)` 반영 |
| 4계절 / 겨울 눈 | 봄·여름·가을·겨울(12~2월) / 모든 계절 `snow: 0`·눈 날씨 없음 |
| 날씨 8종 | 전환 OK · 비 파티클 880~1600 · 젖은 도로 roughness 0.9→0.18 · 금속성 0.08→0.70 · 번개 flash true · 바람 0.15→1.28 |
| 마이애미 태양/달 | 25.76°N 80.19°W · 12:00 고도 40.66°, 방위 173.38° · 일출 07:06 / 일몰 17:39 · 달 Waning Gibbous 83.6% · 별 900개(야간 표시) · 30초 스로틀(재계산 0회/12프레임) |
| 다운타운 | 타워 29(4스타일) · 파크/주차장/불러바드 · LOD HIGH 24~25 high / LOW 0 high·24 low / 해변에서 29 culled |
| 100인 NPC AI | pool 100 · 고유 ID 100/이름 100 · 남녀 50/50 · 직업 20/역할 6/스케줄 7 · 품질별 28/50/75/100 · 7 FSM 전부 활성 · 대화 2쌍 · 차량 회피 · 스로틀 근거리 60스텝 vs 원거리 4스텝/1초 |
| 스토리 | 5챕터 · 표정 6종·셀 0~5 전환·`300% 200%` 크롭 · 호감도 브랜치(4→5 씬) · 엔딩 3종(`정의의 길`/`도시의 지배자`/`그림자 탈출`) |
| 미션 | 메인 5개(M1~M5) 수락→진행→완료→보상 전부 OK · 사이드 7개 · 8유형/10필드 완비 · 실패→재시도→취소 동작 |
| 경제 | 상점 4종 · 중복 차단 · 잔액 부족 안내 · 의상 색상 즉시 반영(`0x11b6c8`, `0x1e63d8`) · 차량 구매/도색/소환 · 부동산 구매→세이프하우스 3장 탐험/스폰 지정 |
| 저장/이어하기 | 새로고침 후 위치·탑승차량·돈 6,432·캐릭터/의상·보유차/부동산·스폰·진행 중 미션/수집·완료 미션·스토리 호감도/엔딩·날씨 프리뷰 유지(오프라인 13.7초 반영) |
| 손상 JSON 복구 / 새 게임 | `{broken json` → 코드 0오류로 부팅·`recovered:true` · 확인/취소 UI 동작 · 확인 시 저장 초기화 후 $1,200 신규 시작 |
| 모바일 390×844 | `force-landscape` true · `matrix(0,1,-1,0,390,0)` · 터치 HUD · 콘솔 에러 0 |
| 콘솔/네트워크 | 에러 0건 · 실패 요청 0건 |

## Measured Performance (`work/vanta_v2_perf.json`)
Measured in Headless Chromium + **ANGLE SwiftShader (software)** at 1280×720, NOVA CITY 다운타운 광장(262,0) 동쪽 시선, 14:00 겨울 CLEAR, 모드 `play` (모든 v2 시스템 활성). **소프트웨어 렌더러 수치는 실제 iPhone/iPad/데스크톱 GPU FPS를 대표하지 않습니다.**

| Preset | PixelRatio | NPC Active | Draw Calls | Triangles | Geometries / Textures | Frame p50 / p95 (ms) | JS Heap |
|---|---|---|---|---|---|---|---|
| LOW | 0.8 | 28 | 545 | 607,854 | 345 / 29 | 49.95 / 483.3 | 99.24 MB |
| MEDIUM | 1 | 50 | 555 | 608,058 | 345 / 29 | 383.3 / 700.0 | 90.85 MB |
| HIGH | 1 | 75 | 562 | 608,226 | 345 / 29 | 466.55 / 899.9 | 86.59 MB |
| ULTRA | 1 | 100 | 764 | 642,750 | 434 / 29 | 516.7 / 950.0 | 87.11 MB |

## Files
```
vice-city/
  index.html, styles.css, manifest.json
  js/
    config.js, layout.js, world.js, downtown_data.js, downtown.js,
    worldsim.js, npc_ai.js, story_data.js, story.js,
    missions_data.js, missions.js, economy.js, save.js, gallery.js,
    character.js, cars.js, car_models.js, props.js, markers.js, fx.js,
    textures.js, audio.js, locations.js, ui.js, main.js
  assets/
    cast_sheets/ (14 JPEG) · police/ (10 JPEG) · gallery/ (15 JPEG)
    cast/ · locations/ (14 JPEG) · vanta-logo/poster/emblem
  vendor/three.module.min.js
```

## Run locally & Debug
`python3 -m http.server 8080` → http://localhost:8080/vice-city/

Debug hooks: `window.__vice.debug` (`snapshot`, `v2`, `audit`, `simulate`, `frameSync`, `teleportCar/Player`, `startMission`, `setQuality`, `setCharacter`, `npcLineup`, `vehiclesLineup`, `placesInfo`, `travelPlace`, `setHour`, `setWeather`, `setPreview`, `returnToRealtime`, `openTab`, `saveNow`, v2.6 `ramProp`·`listProps`·`propStats`·`policeInfo`·`clearDebris` …) and live getters `window.__vice.{worldSim, downtown, npcAI, story, missions, economy, save, gallery}`.

## Known Limitations (honest notes)
- 3D is **stylized low-poly web geometry** (Three.js r160), not photoreal/AAA assets; characters are clean stylized low-poly models with 512px procedural illustration face textures (no photoreal meta-human likeness).
- Property interiors (safehouse) and landmark interiors are **photo-modal exploration views** with hotspots/photo switching — not walkable 3D interiors.
- Performance numbers are from **SwiftShader software rasterization** in headless Chromium; actual device GPU FPS was not measured on a physical iPhone/iPad.
- Audio is synthesized with Web Audio (procedural wave/noise); automated QA verified API calls/unlock paths but **actual speaker output was not listened to**.
- Saves live in `localStorage` (browser profile/domain specific); cross-device cloud sync is not included.
- Real-time clock follows the device's local timezone; Miami solar math uses 25.76°N, 80.19°W and treats local wall clock as Miami EST standard clock for solar position.
- Static GitHub Pages build: no online multiplayer/backend.

## Credits
- Three.js r160 (MIT) — vendored in `vendor/three.module.min.js`.
- VANTA studio logo & cast poster, 7-cast studio sheets, police 10-view set, NOVA CITY concept/asset boards — supplied design assets, resized/optimized for the web.
- Architecture imagery — supplied 14-image modern glass set.
