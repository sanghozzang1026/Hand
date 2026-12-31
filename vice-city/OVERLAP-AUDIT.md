# VANTA v2.9.2 · NOVA CITY Layout & Overlap Audit (v2.0 layout, re-verified in v2.5 → v2.9.2)

Deterministic layout audit (`auditLayout()` in `js/layout.js`) runs in the browser on every boot and is exposed at `window.__vice.audit`. Machine-readable copies: `work/vanta_v29_test.json` (key `audit`), `work/vanta_v29_regress.json`, `work/vanta_v29_shots.json` (v2.8: `work/vanta_v28_test.json`, `vanta_v28_qa.json`, `vanta_v28_regress.json`).

## v2.9.2 — hotfix re-audit (camera rig / camera collision)

**Result — PASSED (0 overlaps), unchanged numbers**: `passed: true` · `overlaps: 0` · **colliderCount 1,204** · **totalChecks 764,191** · buildings 168 · landmarks 8 (+2 classic skyscrapers) · landmarkColliders 10 · minPedClearance 0.394 m. (`work/vanta_v292_test.json` → `audit`.) v2.9.2 changes only camera math (`updateCamera` three-zone pitch rig, `placeLookUpCamera`) and which existing colliders the camera checks (`collideCamera` now also reads `downtown_tower`, `downtown_parking`, `strip_building`, `skyscraper`, `landmark`, boxes and circles) — no collider was added, removed or resized.

## v2.9.1 — hotfix re-audit (camera / geometry / bounds)

**Result — PASSED (0 overlaps), unchanged numbers**: `passed: true` · `overlaps: 0` · **colliderCount 1,204** · **totalChecks 764,191** · buildings 168 · landmarks 8 (+2 classic skyscrapers) · landmarkColliders 10 · minPedClearance 0.394 m. (`work/vanta_v291_test.json` → `audit`.) No collider was added or removed: the v2.9.1 fixes touch camera pitch math, loft cap centres (geometry only), downtown light/instance culling, slab bounds (DOWNTOWN xMin 192.6→192.0, SKY xMin 340→334 — both slabs only meet adjacent ones, no overlap) and the on-foot bounds resolver (`WALK_RECTS`: CITY edge / DOWNTOWN x 191..333.6 |z|≤141.5 / STRIP x 331.5..696.6 z -40..17.2 / SKY+LANDMARKS x 333.2..696.6 z -233.5..-40). Gateway check: colliders intersecting x 190..200, |z| ≤ 6 = **0**.

## v2.9 — WORLD LANDMARK TOWERS (8 bespoke supertalls replace 8 of the 10 skyscraper slots)

**Result — PASSED (0 overlaps)**: `passed: true` · `overlaps: 0` · **colliderCount 1,204** (v2.8 1,202 + 2: v2.8의 마천루 10동 footprint 콜라이더 10개 → 랜드마크 8종 10개(마리나 베이 샌즈는 3개 타워 레그) + 클래식 마천루 2동 2개 = 12개로 sky 콜라이더 86) · **totalChecks 764,191** (v2.8 761,720) · **buildings 168** (117 legacy + 29 downtown + 12 strip + **8 landmarks + 2 skyscrapers**) · min pedestrian clearance **0.394 m** (불변).

| Landmark (kind) | 위치 (x, z) | 높이 (첨탑 포함) | 콜라이더 | 조형 방식 |
|---|---|---|---|---|
| TAIPEI 101 (`taipei101`) | 382, -80 | 218 m | box 17×16 | 8단 대나무 마디 플레어 로프트(초타원 n=8→4) + 골드 코니스 + 제이드 LED 링 + 32개 원형 메달리온(Instanced) + 첨탑 |
| LOTTE WORLD TOWER (`lotte`) | 452, -80 | 240 m | box 18.5×15.5 | 20-스테이션 모프 로프트(둥근 사각 n=7.2 → 원형 n=2.5, 17.4→4.0m 테이퍼) + 다이아그리드 커튼월 + 전망대 밴드 + 랜턴 크라운·슬릿 |
| ORIENTAL PEARL TOWER (`pearl`) | 522, -80 | 205 m | circle r 15.2 | 포디움 + 경사 삼각 다리 3개 + 3개 진주 구체(34×22 / 28×18 / 22×14) + 위도 칼라 토러스 + 첨탑 링 |
| MARINA BAY SANDS (`mbs`) | 592, -80 | 122 m | box 6.8×8.6 ×3 (dx ±25) | 곡선으로 기우는 3개 호텔 타워 로프트 + `ExtrudeGeometry` 보트형 SkyPark(캔틸레버 78m) + 인피니티풀 + 야자수 7그루(Instanced) |
| ONE WORLD TRADE CENTER (`wtc`) | 592, -200 | 258 m | box 14.4×14.4 | 정사각 앤티프리즘(8개의 거대 삼각 유리 파사드, flat normals) + 8개 알루미늄 엣지 리브 + 원형 파라펫 + 발광 첨탑 |
| BURJ KHALIFA (`burj`) | 382, -200 | 300 m | circle r 20 | Y자 3날개 단면(코사인 로브) 17-스테이션 로프트, 세트백 8단 + 나선 회전(0→1.02 rad) + 테라스 라이트 + 은색 첨탑 |
| THE GHERKIN (`gherkin`) | 452, -200 | 140 m | circle r 13.4 | `LatheGeometry` 30분할 총알 프로파일(18점) + 다이아몬드 다이아그리드 텍스처(은색 프레임) + 랜턴 링 |
| TURNING TORSO (`torso`) | 522, -200 | 152 m | circle r 10.9 | 9개 챔퍼드 오각 매스 로프트가 10°씩 총 90° 비틀림 + 흰 플로어 플레이트 + 외측 화이트 스틸 스파인(기둥 2+핀+스트럿) |
| 클래식 마천루 2동 | SOLARIS II (662, -80) · SKYLINE 45 (662, -200) | 130 / 144 m | box 36×28 | v2.8 `VantaBuildings` 인스턴스드 세트백 타워 그대로 |

- 콜라이더는 모두 실제 타워 기저부와 일치: 상자 6개(타이베이·롯데·MBS 3레그·원 WTC) + 원 4개(동방명주·부르즈·거킨·터닝 토르소) = **10개 (`kind: 'landmark'`)**. 지상 소품(가로수 z=-102/-178, 볼라드 z=-96.6, 가로등 z=-140 등)과 최소 0.4m 이상 이격 — 0 overlaps.
- v2.8의 마천루 지구 소품 74개(가로수 23·가로등 12·벤치 6·쓰레기통 6·화분 8·볼라드 19)와 광장·슬랩·안내 표지는 그대로 보존.
- `auditLayout()` 반환에 `landmarks: 8`, `landmarkColliders: 10` 추가, `buildings` 합계에 랜드마크 포함(168동 동일), `skyscrapers: 2`(클래식 2동).
- 신규 빠른 이동 `STRIP_SPOTS.landmarkSky = (676, -140.5, yaw -π/2)` — 광장 대로 동쪽 끝에서 서쪽으로 7개 랜드마크 + WTC가 내려다보이는 시점. 타이틀 카메라도 이 대로를 서쪽으로 바라보도록 이동(문자열 그대로: `updateTitleCamera`, `TITLE_SPOT = (676.6, -140.6)`).

v2.5~v2.7의 렌더 전용 레이어(HDRI·평면반사·갓레이·볼류메트릭·PBR)는 콜라이더를 추가하지 않았고, **v2.8은 동쪽에 두 개의 새 구역(VANTA ARCHITECTURE STRIP 12동 + SKYSCRAPER DISTRICT 10동)과 가로 소품 170개·프롬너드 유리 난간을 실제 콜라이더로 추가**했습니다. `auditLayout()`을 확장해 새 콜라이더(스트립 109 + 마천루 84 = 193개)를 기존 1,009개와 같은 규칙(콜라이더-콜라이더 쌍, 차량 스폰, 미션 존)으로 전수 검사했으며 결과는 **0 overlaps**입니다. fBM 노이즈 지형은 도시 코어 100% 평탄 마스킹된 장식 메시(물리 경계 무변경)로 콜라이더 0개입니다.

## Result — PASSED (0 overlaps)

| Check | v2.8 Value | v2.7 |
|---|---|---|
| Passed | **true** | true |
| Overlaps | **0** | 0 |
| Collider count | **1,202** (기존 1,009 + 스트립 109 + 마천루 84) | 1,009 |
| **Total checks** | **761,720** (콜라이더 쌍 + 차량 스폰 23 + 미션 존 + 보행자 경로) | 542,086 |
| Buildings (all) | **168** = 117 legacy + 29 downtown + 12 strip + 10 skyscrapers | 146 |
| Min pedestrian path clearance | **0.394 m** (v2.0과 동일, 새 구역이 경로를 방해하지 않음) | 0.394 m |
| Overlaps sample | `[]` | `[]` |

## v2.8 Eastern Districts (new)

### VANTA ARCHITECTURE STRIP — `VantaBuildings` 12종 일렬 배치
- Bounds: `x 334 ~ 694`, `z -40 ~ 18`, slab `y = 0.15` (`js/buildings_strip_data.js` — `STRIP_BOUNDS`).
- Road: 대로 `z = 0`, 반폭 7m (`STRIP_ROAD`), 전면 보도선 `z = -15` (`STRIP_FRONT_Z`), 프롬너드 `z = 15.4` (`STRIP_PROMENADE_Z`).
- 12 buildings (전면 `+Z` = 도로): `apartment`(x 362, 12F=42m) · `luxury`(389, 3F=12m) · `convenience`(412, 1F=4.4m) · `restaurant`(432, 2F=8.4m) · `police`(458.5, 5F=19m) · `hospital`(490, 6F=23.4m) · `bank`(522, 4F=18.4m) · `garage`(551, 2F=8.4m) · `parking`(582, 5F=16m) · `office`(614.5, 18F=64.8m) · `subway`(647, 1F=5m) · `hotel`(679, 15F=52.5m).
- Colliders 109: `strip_building` 12 (footprint box) + `strip_lamp` 28 + `strip_tree` 14 + `strip_bench` 7 + `strip_bin` 7 + `strip_bollard` 29 + `strip_planter` 11 + `strip_rail` 1 (프롬너드 유리 난간 z=15.4, hw 178).
- Slab footprint `x 334~694 × z -40~18`는 다운타운 슬랩(x≤334)과 맞닿고 y=0.15로 동일 — `groundHeight()`가 스트립·마천루 구역에서 0.15를 반환, 플레이어/차량 경계(`clampPlayerBounds`, `clampCarBounds`, `pointInDrivable`, `isPlayerSpotFree`)를 동쪽으로 확장.

### SKYSCRAPER DISTRICT — 10 supertalls (32~45F, 115.2~162m)
- Bounds: `x 340 ~ 700`, `z -236 ~ -40`, slab `y = 0.15`; 중앙 광장 `z = -140` (`SKY_PLAZA_Z`); 2줄 배치 남쪽 행 `z = -80`, 북쪽 행 `z = -200`.
- Towers: `BRICKELL ONE`(382,-80, 38F) · `VANTA SKY`(452,-80, 44F) · `CORAL TOWER`(522,-80, 33F) · `ATLANTIC PLAZA`(592,-80, 45F) · `SOLARIS II`(662,-80, 36F) · `NOVA HEIGHTS`(382,-200, 32F) · `MARINA CROWN`(452,-200, 41F) · `OCEAN GATE II`(522,-200, 45F) · `PALM EXCHANGE`(592,-200, 34F) · `SKYLINE 45`(662,-200, 40F). 층고 3.6m, 포디움 2층(36×28m), 타워 폭 22~26m·깊이 20~22m.
- Colliders 84: `skyscraper` 10 + `sky_tree` 23 + `sky_lamp` 12 + `sky_bench` 6 + `sky_bin` 6 + `sky_planter` 8 + `sky_bollard` 19.
- 모든 타워·소품 콜라이더는 서로 및 기존 시티/다운타운 콜라이더와의 쌍 검사에서 0 overlaps.

### 가로 소품 (시드 절차적 배치 + InstancedMesh)
- Strip: lamp 28 · tree 14 · bench 7 · bin 7 · bollard 29 · planter 11 = 96 (모두 콜라이더).
- Skyscraper District: tree 23 · lamp 12 · bench 6 · bin 6 · planter 8 · bollard 19 = 74 (모두 콜라이더).
- 시드 PRNG(`rngFrom`) 결정론: 위치·Y회전(87종)·스케일 0.871~1.298·색조(`setColorAt`) — 재현 시 동일 배치.

### 분리 검증 (non-overlap)
- 스트립 xMin 334 = 다운타운 xMax 334 (슬랩 경계 맞닿음, 콜라이더 간 최소 이격 유지 — audit 0 overlaps).
- 마천루 지구 zMax -40 = 스트립 zMin -40 (같은 경계, 콜라이더 간 겹침 0).
- 차량 스폰 23개·미션 존·기존 보행자 경로 모두 새 구역 밖/주변에서 통과 (0 overlaps).

## Preserved from v2.0 → v2.7 (re-verified)
- DOWNTOWN DISTRICT 48 colliders · 29 towers · VANTA CENTRAL PARK · NOVA PARKING · legacy 117 buildings · 667 street-prop colliders · 40 pedestrian paths + 4 downtown loops — 모두 그대로이며 v2.8 테스트에서 `auditLayout()` 0 overlaps / 1,202 colliders / 168 buildings 확인.
- v2.7 렌더 레이어(HDRI 3종, 바다·도로 평면반사 — 이제 도로 오버레이 4개(스트립 대로 추가), 갓레이, PCFSoftShadowMap, PBR 튜닝) 전부 보존: `work/vanta_v28_regress.json` 37/37.
- v2.8 스트립 전용 젖은 도로 미러는 렌더 전용 RT(콜라이더 0).

## Notes
- `auditLayout()`의 `totalChecks`는 v2.7 542,086 → v2.8 **761,720** (신규 콜라이더 193 + 신규 쌍 검사 + 보행자 경로 추가 검사).
- 콜라이더 런타임 제거는 v2.6과 동일하게 소품 파괴 시에만 발생(초기 감사 1,202 그대로).
- fBM 노이즈 지형(`js/terrain.js`)은 물리 무관 장식 레이어이며 도시 코어(시티·다운타운·스트립·마천루 지구)에서 `getTerrainHeight()===0`, 메시 정점 y=-0.06(오차 0.0000)으로 100% 평탄.
