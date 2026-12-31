# VANTA v2.9.2 — NOVA CITY 3D Open-World City

Miami / LA sunset beach + expanded **NOVA CITY** downtown skyline open-world driving game. Pure HTML/CSS/JS with vendored Three.js r160 — no build step, served as static files from GitHub Pages.

Live: https://sanghozzang1026.github.io/Hand/vice-city/

> **v2.8 — 건축 12종 스트립 · 마천루 지구 · fBM 노이즈 해안 지형 · 하이폴리 차량/캐릭터 · GPU 인스턴싱 · 시네마틱 컬러 그레이딩** (v2.7 기능 100% 보존, `auditLayout()` **0 overlaps / 761,720 checks / 1,202 colliders**):
> - **`js/buildings_kit.js` — 사용자 원본 `VantaBuildings` 12종 절차적 건물 생성기**: `VantaBuildings.create(type, { width, depth, floors, floorHeight })` API 그대로 지원(`window.VantaBuildings`로 콘솔 노출). 12종 = `apartment`(12층) · `luxury`(3층 테라스/발코니) · `convenience`(1층 + 파란 `24/7 VANTA MART` 발광 간판) · `restaurant`(2층 어닝·스트링라이트) · `police`(5층 + 전면 캐노피 + `VCPD · 9TH PRECINCT` 간판·적/청 경광등) · `hospital`(6층 + 캐노피 `EMERGENCY` + 옥상 적십자 발광 사인·헬리패드 H) · `bank`(4층 + 4m 출입문·석주·금장 엔타블러추어·`ATLANTIC TRUST`) · `garage`(2층 롤업도어 2·2층 쇼룸) · `parking`(5층 개방 데크·계단/엘리베이터 코어 창·`NOVA PARKING`) · `office`(18층=64.8m 전면 세로 멀리언 휀) · `subway`(1층 배럴 글라스 지붕·`OCEAN DRIVE STATION`) · `hotel`(15층=52.5m 2층 포디움 + 세트백 타워·샴페인 멀리언 휀·`THE VANTA HOTEL` 포르테코셰르·옥상 수영장). **4면(+Z 정면/-Z/+X/-X) 전체에 창문·프레임·층 띠**를 배치하고 출입문·간판·캐노피는 도로(+Z)를 향합니다. 실내 노란불(`windowLight`)은 `GameClock`의 **nightFactor**에 연동(낮 0 → 밤 emissiveIntensity 2.4, `visible` 토글), 편의점 파란 간판·병원 십자·경찰 간판·호텔/오피스 크라운 등 25개 이미터도 밤 가중치에 따라 점등.
> - **전송률(Transmission) 제거 — 모바일 필수**: 원본 `transmission: 0.12`는 풀 씬 추가 패스를 유발하므로 **제거**(0). 대신 `MeshPhysicalMaterial` + HDRI `scene.environment` 반사(`envMapIntensity 2.15/2.25`, `clearcoat 1`, `reflectivity 0.92`, `ior 1.52`, `metalness`/`roughness` ORM 맵)로 통유리 광택을 유지. 씬 전체 재질의 `transmission>0` = **0개**(테스트 확인).
> - **GPU 인스턴싱 (`THREE.InstancedMesh`) + 머지**: `VantaBuildings.createInstanced(entries)`/`createSkyscraperDistrict(entries)`가 12종 건물 + 마천루 10동의 모든 반복 파츠(창 유리·프레임·멀리언 휀·층 띠·발코니·windowLight)를 **재질별 `InstancedMesh` 1개씩**으로 묶습니다(유닛 박스 + `onBeforeCompile` 버텍스 훅으로 인스턴스 스케일 ÷ 타일 크기 UV 스케일, `windowLight`는 2×1 창 발광 아틀라스 offset). 스트립 29개 인스턴스드 메시/4,697 인스턴스(+16 사인·4 데칼·15 글로우) · 마천루 17개/24,879 인스턴스(+10 사인·40 글로우) → **건물 전체 65 인스턴스드 메시 · 30,345 인스턴스**, 드로우콜은 스트립 50 + 마천루 28. 단독 `create()`는 재질별 `mergeGeometries`(자체 구현)로 병합. 거리 소품 170개(가로등 40·가로수 37·벤치 13·쓰레기통 13·볼라드 48·화분 19)도 Kind별 `InstancedMesh`(13개, `setColorAt` 색 변화)로 배치.
> - **시드 기반 절차적 인스턴싱 변주**: 옥상 HVAC·환기구·안테나·헬리패드·첨탑과 가로 소품의 위치/회전(Y)/스케일(0.87~1.30, ±25% 이내)·색조(`setColorAt`: 볼라드 명도 분산 0.12, 수목 그린 시프트, 공조 유닛 틴트)를 시드 PRNG(`rngFrom`)로 결정 — 87종 회전값·170개 소품 모두 시드 고정. 기존 보도·해변·타워 콜라이더와 겹침 0.
> - **신규 모듈 `js/buildings_strip.js` + `js/buildings_strip_data.js` — 도시 배치**: 다운타운 동쪽 **VANTA ARCHITECTURE STRIP**(x 334~694, z -40~18, 전면 z=-15, 도로 z=0 ±7m, 슬랩 y=0.15)에 12종 일렬 배치(아파트 362 → 호텔 691), 그 북쪽 **SKYSCRAPER DISTRICT**(x 340~700, z -236~-40, 중앙 광장 z=-140)에 10동 초고층 타워. 실제 콜라이더 등록(스트립 109 = 건물 12 + 소품 96 + 유리 난간 1, 마천루 84 = 타워 10 + 소품 74). `메뉴 → 장소` 상단에 **「신규 건축 스트립 (12종)」 / 「마천루 지구 (Skyscraper District)」** 퀵 트래블 카드 2종(`travelToDistrict('strip'|'sky')`), 미니맵에 신규 구역 표시, 경찰 후보 지점·차량/플레이어 경계 확장. **건축 스트립 전용 젖은 도로 평면반사**(`buildings_strip.js` 자체 미러 RT: 경사 클립 가상 카메라, HalfFloat, 512px HIGH/384 MEDIUM/768 ULTRA/LOW OFF) — 비·뇌우(`wetness>0.08`)에서만 켜지며 빗방울 리플 왜곡으로 `24/7 VANTA MART` 간판·실내 불·네온이 젖은 아스팔트에 거꾸로 비칩니다. 기존 `atmosphere.js` 도로 오버레이도 3→**4개**(스트립 대로 추가).
> - **마천루 지구 10동 (32~45층, 115.2~162m)**: `BRICKELL ONE`(38F) `VANTA SKY`(44F) `CORAL TOWER`(33F) `ATLANTIC PLAZA`(45F) `SOLARIS II`(36F) `NOVA HEIGHTS`(32F) `MARINA CROWN`(41F) `OCEAN GATE II`(45F) `PALM EXCHANGE`(34F) `SKYLINE 45`(40F) — 2줄 배치(z=-80/-200). 각 타워: 2층 포디움(석재 플린스·커튼월·유리 쇼룸·로비 storeGlow·캐노피 LED·타워명 간판) + 2~3단 세트백 티어(1/0.8/0.56 또는 1/0.68) + 45° 챔퍼 코너 + 수직 멀리언 휀·층 띠 + 티어별 LED 크라운 + 옥상 헬리패드(H) 또는 펜트하우스 + 62% 첨탑·항공장애등 + 시드 HVAC 6~9개. 광장 타일·중앙 인레이·링 포인트·가로수 23·가로등 12·벤치/화분/볼라드.
> - **`js/terrain.js` — fBM 노이즈 지형**: 결정론적 value-noise 5옥타브 fBM으로 만든 2,400×2,400m(mesh 132×132 = 34,848 삼각형, 정점 색 17,689개, `computeVertexNormals`) 해안 지형 — ⓐ 사우스비치풍 배리어 아일랜드(모래 사구 능선, x≈-570) ⓑ 비스케인 베이 대륙붕(해저 -0.08→-8.8m) ⓒ 키 비스케인풍 섬 2개(남서·북서) ⓓ 도시 남/북 해안 공원 언덕 + 동쪽 본토 융기(최고 +6.25m) ⓔ 스트립 남쪽 조수 수로(수심 -6.3m, 프롬너드가 진짜 해안). **도시 코어(기존 시티+해변, 다운타운, 스트립, 마천루 지구)는 100% 평탄 마스킹**: 코어 정점은 슬랩 아래 y=-0.06(939개, 오차 0.0000), `getTerrainHeight(x,z)`는 코어에서 정확히 0. 물리 경계는 변경 없음(장식 전용). *정직한 한계: 실제 마이애미 위성 지형의 1:1 복제가 아니라 fBM 절차적 근사입니다.*
> - **컬러 그레이딩 (`js/color_grading.js`) — 3D 캔버스 전용**: `ACESFilmicToneMapping`은 유지하고 그 위에 GPU 합성 CSS 레이어만 추가 — `#scene` 캔버스 CSS `contrast/saturate/brightness` 필터 + `#grade-tint`(soft-light 스플릿 토닝: 위 하이라이트/아래 섀도 그라데이션) + `#grade-vignette`. 낮 = contrast 1.065·saturate 1.11·하이라이트 `rgb(255,236,198)`(골드) + 섀도 `rgb(92,146,255)`(쿨 블루), 노을 = 1.085/1.17·`rgb(255,178,124)`(피치) + `rgb(124,62,168)`(마젠타 퍼플), 밤(비) = 1.138/0.876·섀도 `rgb(13,26,76)`(딥 네이비) + 하이라이트 `rgb(121,216,255)`(시안) + 비네트 0.88. 비/흐림엔 쿨 틴트·채도 −14%·비네트 +. `#hud`(z 10)·타이틀(20)·드로어(40)는 레이어 위라 텍스트 무영향(필터 none). **LOW 프리셋은 글레이딩·미러 모두 OFF**(toneMappingExposure만).
> - **하이폴리 차량 (슈퍼카 플래그십, `js/car_models.js`)**: 박스 차체 → `ExtrudeGeometry`(닫힌 사이드 프로파일 Catmull-Rom `SplineCurve` + 4단 베벨 0.085) 곡면 셸, 같은 방식의 눈물형 유리 캐노피(베벨 0.16)·루프 스파인·카본 후드, `TorusGeometry` 휠 아치(본체+립 2겹) 4개 + 휠 웰, 라운드 미러(스피어), 스완넥 리어 윙·스플리터·디퓨저 스트레이크·4구 듀얼 머플러, Y형 DRL. **휠 전면 교체(전 차종 공유)**: `LatheGeometry` 32분할 라운드 숄더 타이어 + 베벨 림 디시(양면) + 림 립 토러스 + 브레이크 디스크·캘리퍼(레드) + 5~10 스포크(슈퍼카 10, 브론즈) + 허브·센터캡. 세단·경찰차·택시·SUV·픽업·밴에는 토러스 휠 아치 + 라운드 미러 추가. 슈퍼카 삼각형 **19,692**(17 메시), 교통차 sedan 13,620 / taxi 13,036 / suv 13,390 / pickup 13,234. LOW 품질은 라타 세그먼트 18의 경량 프리셋 유지.
> - **하이폴리 캐릭터 (주인공·캐스트)**: `LOFT_DETAIL` ×1.5 — 로프트(토르소·자켓·후드·팔·다리)의 단면 분할 34→51, 24→36 등으로 상향 + `computeVertexNormals()` 스무스 노멀(시밍 웰딩 포함), 머리 로프트 44→**66분할**(정점 1,943, 인덱스 11,088), 팔·다리 실린더 20→30분할. 7인 캐스트 머리 36→**54분할**(정점 1,595). 멀리 있는 시민 100명은 기존 경량 36분할(정점 1,073) 유지. 512px 얼굴 텍스처·의상·포즈·목 타투 모두 보존.
> - **텍스처·이방성**: `textures.js`에 `setGlobalAnisotropy()` 추가 → `renderer.capabilities.getMaxAnisotropy()`를 8로 캡해 아스팔트·보도·샌드·플랭크·건축 키트 7종 PBR 텍스처에 적용(테스트 aniso 8). 아스팔트·보도 컬러맵 512→**1024px**(네이티브 해상도 마이크로 디테일 패스 추가), 플랭크 512. **건축 키트 절차적 PBR 7종**(512px `map` + `orm`(R=height·G=rough·B=metal), 실측 타일 m: concrete/darkConcrete 6×6 · white 5×5 · metal 3×1.5 · curtain 5×3.6 · glass 3.2×3.2 · roof 8×8) — UV는 병합 시 **미터 단위 ÷ 타일**로 구워 텍셀 밀도 일정. **Emissive Map 4종**(`window` 512×256 2×1 아틀라스 따뜻한 주거/쿨 오피스, `store` 256², `cross` 256², `panelStrip` 512×128) — `windowLight`·`storeGlow`·`crossEmissive` 및 간판 머티리얼(`MeshStandardMaterial` map+emissiveMap, 밤 `emissiveIntensity` 상승)에 연결, 테스트에서 간판 이미시브 26개 확인.
> - 캐시버스팅 `styles.css?v=2.8` / `js/main.js?v=2.8`(+모든 상대 모듈 쿼리 `?v=2.8` 통일), 타이틀 배지 `● NOVA CITY · VANTA v2.8`, 칩 `🏢 건축 12종 스트립` · `🏙 마천루 지구 10동` · `🌊 fBM 해안 지형` · `🎨 컬러 그레이딩`, 매니페스트 v2.8. `#district-hero` 장소 탭 카드 CSS 추가. QA용 `debug.shotHold(true)`(rAF 렌더 일시정지) 추가.
>
> **v2.8 검증**: `auditLayout()` **0 overlaps / 761,720 checks / 1,202 colliders / 건물 168동**(117 레거시 + 29 다운타운 + 12 스트립 + 10 마천루). **v2.8 테스트 31/31 true**(`work/vanta_v28_test.json` — 12종 단독 생성·높이=층수×층고·4면 창문>0·transmission 0(단독 47재질 + 씬 2,749재질)·인스턴싱 65/30,345·소품 170·색 변화·스케일 0.87~1.30·회전 87종·PBR 7종/512/aniso 8·아스팔트 1024·Emissive 4종·간판 이미시브 26·낮 창문 OFF/밤 2.4 ON·젖은 도로 스트립 미러 512 활성·그레이딩 day/sunset/night 수치·HUD 필터 none·z-index 2<10·LOW OFF 후 HIGH 복귀·지형 코어 0/섬 5.02/베이 -3.82/키 4.71/언덕 4.19/수로 -6.27·코어 오차 0·삼각형 34,848·마천루 10동 32~45F·퀵 트래블 2종 좌표·슈퍼카 19,692tri·머리 분할 66>54>36·스트립 경찰 3대 출동·콘솔 0/HTTP 실패 0). **v2.7 회귀 37/37 true**(`work/vanta_v28_regress.json`, 버전 쿼리만 v2.8로 바꾸고 `roadMirrorWetOn`의 오버레이 수 3→4로 조정 — 나머지 36항목 그대로). **v2.0 회귀 QA 17/18 true**(`work/vanta_v28_qa.json`: 기능 17항목(audit 0 overlaps·날씨 8·계절 4·태양·NPC 100 풀·NPC 7인·스토리 5챕터/3엔딩·미션 5·타입 8·상점 4·저장/재로드·모바일 force-landscape·손상 복구·리셋) 전부 true, `consoleErrors0`만 false — SwiftShader가 리셋 테스트 페이지에서 WebGL 컨텍스트를 잃은 뒤 찍히는 shader VALIDATE 노이즈 47건 때문이며 최초 부팅 시점의 errors는 0; 별도 부팅 테스트(`vanta_v28_test.json` consoleErrors0 true)·스크린샷 실행에서도 콘솔 에러 0/HTTP 실패 0). 스크린샷: `downloads/vanta-v28-strip-day.png`(12종 스트립 전경+HDRI 구름), `vanta-v28-strip-night.png`(밤 폭우 — 젖은 도로에 24/7 VANTA MART 간판·실내 불 반사), `vanta-v28-detail-closeup.png`(2×2: 경찰서 캐노피 / 호텔 포르테코셰르 / 럭셔리 테라스 / 오피스 멀리언+유리 HDRI 반사), `vanta-v28-title.png`(v2.8 배지), 보너스 `vanta-v28-highpoly-car.png`, `vanta-v28-skyscrapers.png`(마천루 지구 올려다보기), `vanta-v28-sunset-skyline.png`(노을 그레이딩+스트립 옥상 사인·마천루 10동), `vanta-v28-terrain.png`(fBM 배리어 아일랜드·베이·피어). (FPS는 SwiftShader 소프트웨어 렌더링 기준으로만 측정 — 실제 iPhone GPU 프레임레이트는 미측정.)
>

> **v2.9 — 세계 랜드마크 초고층 타워 8종 (World Landmark Towers)** (v2.0~v2.8 기능 100% 보존, `auditLayout()` **0 overlaps / 764,191 checks / 1,204 colliders / 건물 168동**):
> - **신규 모듈 `js/landmarks.js` — 세계 랜드마크 8종을 위한 맞춤 조각 지오메트리(박스 쌓기 금지)**: 마천루 지구(x 340~700, z -236~-40)의 v2.8 슬롯 10개 중 8개를 실제 랜드마크로 교체하고 클래식 마천루 2동(SOLARIS II 662,-80 · SKYLINE 45 662,-200)은 그대로 남겼습니다. 모든 타워는 자체 로프트(`makeLoft` — 링 단면 배열을 이어붙이는 범용 로프트: 초타원·원·챔퍼드 다각형·Y자 로브), `LatheGeometry`, `ExtrudeGeometry`, 앤티프리즘, 토러스/구체를 조합해 만든 고유 실루엣입니다.
>   - **롯데월드타워** (452,-80, 240m): 20스테이션 모프 로프트 — 둥근 사각(n=7.2)에서 원형(n=2.5)으로 완만히 좁아지는 테이퍼(17.4→4.0m), 사선 다이아그리드 리브 텍스처 + 실버-블루 커튼월, 전망대 발광 밴드(y≈150), 정면(-z) 수직 분리 슬릿, 랜턴 크라운(유리 캡 + 발광 코어 + 4개 다크 핀) + 니들 + 항공장애등 3개.
>   - **동방명주** (522,-80, 205m): 원형 포디움(r 15) + 비스듬히 솟는 삼각 경사 다리 3개 + 수직 연결 튜브 3개 + 진주 구체 3개(하단 r 12.2 @44.5m · 중단 r 7.8 @113m · 상단 r 4.3 @150.5m — 핑크 emissive 그라데이션 맵) + 위도 칼라 토러스·발광 밴드 + 첨탑(205m)과 분홍 링 4개.
>   - **타이베이 101** (382,-80, 218m): 대나무 마디처럼 위로 벌어지는 8단 플레어 티어(각 16m, 초타원 n=8→4) + 골드 코니스 + 티어마다 제이드 LED 링 + 4면 원형 동전 메달리온 32개(InstancedMesh, 밤 골드 발광) + 포디움 2단 + 크라운 3단 + 첨탑.
>   - **부르즈 할리파** (382,-200, 300m): Y자 3날개 단면(`r(θ)=R(0.40+0.60|cos(1.5(θ-rot))|^0.72)`)을 17스테이션으로 쌓은 로프트 — 위로 갈수록 세트백(8단)과 나선 회전(0→1.02rad), 테라스 발광 핍, 은색 첨탑(262→300m).
>   - **마리나 베이 샌즈** (592,-80, 122m): 중심으로 기우는 3개 곡선 호텔 타워(초타원 로프트, 위로 갈수록 안쪽으로 3.4m 시프트) + 상단을 가로지르는 `ExtrudeGeometry` 보트형 **SkyPark** 데크(78m, 동쪽 44m 보(바우) 캔틸레버) + 루프 가든 + **인피니티풀 발광 스트립**(청록) + 양쪽 엣지 라이트 + 야자수 7그루(트렁크/프론드 InstancedMesh).
>   - **거킨 타워** (452,-200, 140m): 18점 프로파일 `LatheGeometry`(30분할) 총알/달걀 본체 + 다이아몬드 다이아그리드 텍스처(은색 프레임 + 틸 유리, 일부 다이아몬드 야간 발광) + 페데스탈 + 랜턴 링 + 항공장애등.
>   - **터닝 토르소** (522,-200, 152m): 9개 챔퍼드 오각 매스가 10°씩 총 **90° 비틀리며** 상승 + 흰 플로어 플레이트 + 외측(+z) 화이트 스틸 스파인(원기둥 2 + 핀 플레이트 + 스트럿 10) + 야간 스파인 라이트 + 마스트.
>   - **원 월드 트레이드 센터** (592,-200, 258m): 정사각형 밑면(45°+90k)과 45° 회전한 정사각형 윗면을 잇는 **정사각 앤티프리즘** — 8개의 거대한 삼각 유리 파사드(플랫 노멀) + 알루미늄 엣지 리브 8개 + 원형 파라펫/루프 데크/파라펫 발광 링 + 발광 첨탑(258m).
> - **텍스처·머티리얼**: 랜드마크별 절차적 파사드 캔버스(256×512 `map` + `emissiveMap`, `gridFacade` 6종 + 거킨 다이아몬드 + 진주 구체 그라데이션) 8쌍 — `MeshPhysicalMaterial` 반사 유리(clearcoat 1, envMapIntensity 1.9, HDRI `scene.environment` 반사), **`transmission>0` 0개**(풀씬 추가 패스 없음, 테스트 확인). 공유 재질(스틸/실버/알루미늄/골드/콘크리트/수영장 등)과 10개 네온 스트립(낮 어두운 색 → 밤 시그니처 색), 13개 이미터(파사드 창·진주 구체·골드 메달리온·첨탑·풀)를 8동이 공유. 총 87메시 · **28,536 삼각형**.
> - **밤 조명 연동**: `buildingsStrip.setNight(nightFactor)`가 `landmarkSys.setNight(n)`을 호출 — 낮 0 → 밤(0.42+) 1로 스무스스텝. 파사드 emissiveIntensity 2.3~2.7(창문 점등), 진주 구체 0.3→2.4(핑크 숨쉬기), 인피니티풀 0.35→2.25, 골드 메달리온·첨탑·스파이어, 네온 스트립 day→night 색 보간, 항공장애등은 `update(time)`에서 붉은 펄스. `GameClock` 낮/노을/밤과 자동 연동.
> - **배치·픽셀**: 남쪽 행(z=-80) 타이베이 101·롯데월드타워·동방명주·마리나 베이 샌즈 / 북쪽 행(z=-200) 부르즈 할리파·거킨 타워·터닝 토르소·원 WTC. 광장 대로(z=-140, 72m 폭)를 따라 8종이 양쪽에 늘어서 **동쪽 끝(694,15,-140)에서 서쪽을 보면 8종 전부가 한 화면**에 들어옵니다.
> - **빠른 이동 `랜드마크 스카이라인`**: `≡ 메뉴 → 장소`의 `#district-hero`에 새 카드(`#landmark-go`, 썸네일 `assets/locations/15-landmark-skyline.jpg`) 추가 → `travelToDistrict('landmarks')`가 광장 대로 동쪽 끝 `(676,-140.5, yaw -π/2)`로 순간이동, 카메라를 낮게(캠피치 0.05) 두고 위를 올려다보게 세팅, HUD 지역명 `LANDMARK SKYLINE · WORLD TOWERS`. 기존 `strip-go` / `sky-go`는 그대로(캠피치 0.22 복원). 디버그 API `debug.travelLandmarks()`.
> - **타이틀 화면**: `updateTitleCamera()`를 랜드마크 대로 동쪽 끝(684.6, 2.35, -138.9)→서쪽(540, 28.5, -144.5), fov 58로 변경하고 `TITLE_SPOT`을 `(676.6, -140.6)`으로 옮겨 — 캐릭터 뒤 배경으로 부르즈 할리파·거킨·터닝 토르소·원 WTC·동방명주·롯데·타이베이·MBS 스카이라인이 노을 HDRI 위로 펼쳐집니다.
> - **콜라이더·감사**: `buildings_strip_data.js`의 `SKY_LANDMARKS`가 순수 데이터로 기저부 콜라이더 10개(box 6 + circle 4, `kind:'landmark'`)와 포디움 패드·`STRIP_SPOTS.landmarkSky`를 정의 → `generateSkyLayout()`이 등록, `auditLayout()`이 전수 검사(겹침 0, `landmarks: 8`, `landmarkColliders: 10`, `buildings: 168`, `skyscrapers: 2`). 광장 소품 74개·v2.8 스트립 12종·마천루 2동·다운타운·레거시 도시 전부 그대로.
> - 캐시버스팅 `styles.css?v=2.9` / `js/main.js?v=2.9`(+모든 상대 모듈 쿼리 `?v=2.9`), 타이틀 `● NOVA CITY · VANTA v2.9`, 칩 `🏙 세계 랜드마크 8종`, 매니페스트 v2.9.
>
> **v2.9 검증**: `auditLayout()` **0 overlaps / 764,191 checks / 1,204 colliders / 168동(랜드마크 8 + 마천루 2)**. **v2.9 테스트 21/21 true**(`work/vanta_v29_test.json`: 버전/매니페스트/카드 200, 타이틀 카메라·캐릭터 좌표, 감사 0 overlaps, 8종 조형(메시·삼각형≥600), Lathe/Sphere/Extrude 등 비(非)박스 지오메트리, 높이 일치, 삼각형 예산 28,536<60k, 그림자 캐스터, 낮 emissive OFF·밤 2.0+ ON·네온 전환, 노을 phase, 랜드마크 퀵트래블 좌표·캠피치·지역명·토스트, 기존 strip/sky 이동, 진주 포디움 충돌 차단, 도보·차량·품질 4프리셋 회귀, 콘솔 0/HTTP 실패 0). **v2.8 회귀 37/37 true**(`work/vanta_v29_regress.json` — 버전 쿼리·배지 v2.9 확인 항목만 교체, HDRI·평면반사·그림자·PBR·캐릭터·경찰 추격·파괴 등 36항목 그대로 통과). 스크린샷: `downloads/vanta-v29-landmarks-day.png`(낮 대로 파노라마 — 8종 한 화면), `vanta-v29-landmarks-sunset.png`(노을 HDRI + 랜드마크 실루엣), `vanta-v29-landmarks-night.png`(밤 — 진주 구체·파사드 창·제이드 LED·첨탑 조명), `vanta-v29-lotte-taipei.png`(롯데월드타워·타이베이 101 근접), `vanta-v29-pearl-mbs.png`(동방명주·마리나 베이 샌즈 근접), `vanta-v29-title.png`(타이틀 — 새 스카이라인).
>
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

## v2.9.2 — 카메라 전신 구도 복구 · 벽 충돌 보정 (hotfix)

> **v2.9.2 — 3인칭 카메라 전신 구도 복구 · 3구간 피치 리그 · 다운타운/스트립/마천루 카메라 벽 충돌** (v2.0~v2.9.1 기능 100% 보존, `auditLayout()` **0 overlaps / 764,191 checks / 1,204 colliders / 건물 168동** 그대로, 콘솔·404 에러 0):
> - **증상 (사용자 iPhone 스크린샷)**: v2.9.1에서 도보 중 화면이 위로 기울어지며 캐릭터가 허벅지·정강이에서 잘리고, 오른쪽 건물 벽이 화면을 크게 가림.
> - **원인**: v2.9.1의 스카이 룩업 리그가 **중립 피치(도보 0.22)에서 바로 시작**했다. `pitch < footNeutral`이면 `t=(0.22-pitch)/1.4`로 카메라가 즉시 내려가고(`lerp(2.15, 0.55, t)`) 시선 타깃이 올라가(`e = lerp(-8.1°, 70°, t)`) 캐릭터 발끝이 화면 밖으로 밀려났다. 게다가 드래그 감도가 0.0048 rad/px(전체 캔버스)라 **위로 30~60px만 쓸어도** pitch가 -0.07~0.03이 되어 카메라가 1.8m로 내려가고 +5~10° 기울며 정강이·허벅지가 잘렸다. 벽 쪽은 `collideCamera`가 옛 도시 `building/garage/lifeguard`만 검사해 다운타운 타워(`downtown_tower`)·스트립·마천루·랜드마크는 카메라 충돌이 아예 없었고, 벽에 바짝 붙으면 `f` 하한 0.22가 카메라를 벽 안으로 밀어 넣을 수 있었다.
> - **수정 (`js/main.js`)** — 피치를 세 구간으로 분리: **① `pitch ≥ 0.08`** = v2.9 3인칭 공식 **그대로**(`h = baseH + (pitch-neutral)*k`, `dist 4.65/7.2/3.15`, `lookAt p.y+1.36`) → 전신·신발까지 프레임 안. **② `0.08 > pitch ≥ -0.40` 전신 룩업** = 카메라 붐을 1.4배 물러나게(`4.65→6.51m`) 하고 높이를 1.67→0.62m로 낮추며 시선을 -3.2°→**+21.6°**까지 올림. 화면 하단 3° 여유를 두고 발끝이 항상 프레임 안에 남도록 `maxE = 27° − atan(camH/boom)`로 고도를 매 프레임 제한(벽·바닥 보정 후에도 재계산). **③ `pitch < -0.40` 하늘 뷰** = 카메라가 머리 바로 뒤(0.42m)·눈높이 1.62m로 활공하며 **70°**까지 기울어 캐릭터가 화면에서 깔끔하게 빠짐(차량은 뒤 6.2m·높이 0.9m에서 **56°**). HUD `↑`·T 키·깊은 드래그는 ③으로, 도보 300px 드래그로 최대까지 도달(감도 0.0048/0.0038 유지). 휠(0.07/notch)·Shift+휠 차량 orbit·`travelToDistrict('landmarks')` 시작 피치 -0.36(이제 ② 구간, 전신+타워가 함께 프레임에) 유지. `isLookingUp()` 기준을 `pitch ≤ -0.38`(하늘 뷰 진입)로 변경, `camPitchInfo()`에 `zone` 추가.
> - **`collideCamera` 보강**: 충돌 대상에 `downtown_tower · downtown_parking · strip_building · skyscraper · landmark`(박스·원 모두, 원은 `rayCircle2D`) 추가, 카메라보다 낮은 소품(`top < 카메라 y`)은 무시. 벽을 넘지 않고 **벽 앞에서 멈추도록** `f = max(0.04, tMin − 0.035)`(이전 0.22 하한이 벽을 뚫던 경우 제거) + 붐이 1.25m보다 짧아지면 그만큼 위로 솟아(캐릭터 뒤 벽에 바짝 붙어도 캐릭터를 뚫지 않고 위에서 내려다봄).
> - 캐시버스팅 `?v=2.9.2`(index.html·styles.css·main.js·모든 상대 모듈 쿼리) · 타이틀 `● NOVA CITY · VANTA v2.9.2` · 문서 제목 · manifest v2.9.2.
>
> **v2.9.2 검증** (`work/vanta_v292_test.json`, Playwright + SwiftShader): 콘솔 에러 **0** · HTTP 실패 **0** · `auditLayout()` **0 overlaps / 764,191 checks / 1,204 colliders**. 피치 16단계 실측(다운타운 벽 옆): ① 0.62~0.08 camDist 4.65·camH 3.51~1.67·고도 -21.2°~-3.2°(v2.9와 동치), 발끝 NDC y -0.50~-0.52(프레임 안). ② 0.04~-0.40 camDist 4.69→6.51·camH 1.65→0.62·고도 -2.8°→+21.6°, 발끝 NDC -0.52→-0.89(모두 프레임 안, 하단 여유 ≥3°). ③ -0.6→-1.18 고도 29.5°→**70.0°**, camDist 5.51→0.42·camH 0.78→1.62, -0.8 이하 머리 NDC < -1(캐릭터 화면 밖). **IMG_0266 회귀**(터치로 20/40/60/100px 위로 쓸기): pitch 0.124/0.028/-0.068/-0.26, 발끝 NDC -0.516/-0.520/-0.567/-0.778 — 전부 전신 유지(v2.9.1은 -0.1에서 정강이·-0.22에서 허벅지 절단). 벽 충돌: 다운타운 타워 옆 뒤돌아서기 pitch 0.22 → 카메라 y 6.16·타워 밖(inside null), 옛 도시 건물 옆 동일. 룩업 토글 0.22↔-1.18(70°), 차량 56°, 7개 지점 camY ≥ floorY, EAST SIDE→다운타운 도보 (183,0.6)→(236.9,0.6)… 통행·차량 관통·MBS·항공등 수치 v2.9.1과 동일. v2.9 회귀 37/37 통과, v2.9 랜드마크 테스트 20/21(1건은 v2.9.1에서 의도적으로 바꾼 랜드마크 도착 피치 0.05→-0.36 기대값). 스크린샷: `downloads/vanta-v292-normal-mobile.png` · `vanta-v292-near-wall.png` · `vanta-v292-lookup-sky.png` · `vanta-v292-lookup-mid.png` · `vanta-v292-eastside-walk.png`.

## v2.9.1 — Sky Look-Up · MBS SkyPark underside · distant light cull · EAST SIDE 통행 수정 (hotfix)

> **v2.9.1 — 하늘 올려다보기 · 마리나 베이 샌즈 아랫면 · 원거리 항공등 정리 · EAST SIDE 통행 벽 수정** (v2.0~v2.9 기능 100% 보존, `auditLayout()` **0 overlaps / 764,191 checks / 1,204 colliders / 건물 168동** 그대로):
> - **카메라 스카이 룩업 (`js/main.js`)** — 예전 `camPitch` 클램프 `0.05..0.62`(사실상 위로 2°가 한계)를 **도보 `-1.18..0.62` · 차량 `-1.0..0.62`**로 확장. `camPitch ≥ 중립값`(도보 0.22 / 차량 0.24)이면 기존 3인칭 카메라 그대로(카메라 상승·내려다봄). 그 아래로 내려가면 카메라가 거리 높이(도보 0.55m·차량 0.85m·원거리 1.5m·클로즈 1.25m)까지 내려가고 `lookAt` 타깃의 y가 함께 올라가 시선이 위를 향함 — 최대 **도보 70° · 차량 56°**(fov 60 상단은 100°·하늘 정중앙까지). 매 프레임 `groundHeight(camX,camZ) + 0.38m` 최소 높이를 보장해 지면 아래로 파고들지 않고, 벽 충돌(`collideCamera`)의 상승 보정은 올려다보기 정도에 비례해 줄어듦(`lift = 1 - t`). 위로 대각선일 때 시선 타깃은 카메라 기준 거리 `dist+0.9`(차량 `dist+3.0`)에서 `tan(e)`만큼 상승.
> - **입력**: 캔버스 드래그(터치·마우스, `html.force-landscape`의 `ptrDelta` 90° 좌표 변환 그대로) 감도 도보 0.0048 / 차량 0.0038 rad/px — 도보 기준 300px 위로 쓸면 최대(70°)까지. **마우스 휠** = 위/아래 기울이기(스크롤 업 = 올려다보기, 0.07 rad/notch; 차량의 좌우 회전은 Shift+휠·가로 휠로 유지). **HUD `↑` 버튼**(`#btn-lookup`)과 **≡ 메뉴 → 설정 → `올려다보기 (스카이 뷰)`** 토글(`#set-lookup`), **T 키**로 최대 올려다보기 ↔ 기본 시점 바로 전환(버튼은 올려다보기 중일 때 시안색 활성). 조작 탭 도움말 갱신. **랜드마크 이름 라벨·배지는 사용자 요청으로 넣지 않음.**
> - **랜드마크 스카이라인 퀵트래블**: `travelToDistrict('landmarks')`의 시작 `camPitch`를 0.05 → **-0.36**(위로 24.3°)으로 바꿔 도착하자마자 타워와 하늘이 프레임에 들어옴(다른 퀵트래블은 0.22 그대로).
> - **마리나 베이 샌즈 SkyPark 아랫면 삼각형 음영 수정 (`js/landmarks.js`)**: 원인은 `makeLoft`의 capTop·capBottom 부채꼴 중심이 항상 `(0,0)`이었던 것 — MBS 타워 3개는 그룹 원점에서 x ±25m 떨어져 있어 바깥 두 타워의 상단 캡이 타워 사이 공간을 가로지르는 큰 삼각형으로 그려졌고, 그 캡(y 111.5)이 SkyPark 밑면(111.7)과 0.2m 차이로 겹쳐 z-파이팅했습니다. 수정: **캡 중심 = 링 정점들의 중심(centroid)**(일반 로프트 모두 안전), MBS 타워는 **상단 캡 제거 + 타워 꼭대기를 112.4m까지 올려 SkyPark 하늘정원 몸체 안으로 0.7m 파묻음**(겹치는 평면 자체가 없음). 부르즈·롯데 등 다른 타워 캡은 중심이 (0,0)이라 변화 없음.
> - **원거리 하늘 항공등·크라운 점 정리 (`js/downtown.js`)**: 다운타운 지구의 `beaconPoints`·`neonGlowPoints`(타워당 1+4점)와 크라운 스트립(InstancedMesh 58)·옥상 유닛(29)이 타워 LOD 컬링(플레이어에서 330m 초과 → 타워 숨김)과 무관하게 남아 있어, 랜드마크 대로 서쪽 끝(x≈676)에서 보면 하늘 가운데 옛 다운타운 불빛 점들이 떠 보였습니다. 수정: 컬링된 타워의 점은 **버텍스 컬러를 0으로**(가산 블렌딩 → 완전 투명), 크라운·옥상 인스턴스는 **제로 스케일 행렬**로 접음(가시 타워는 원래 색·행렬 복원). 검증: 랜드마크 대로에서 타워 29동 전부 컬링 → 켜진 점 0·크라운 0·옥상 0, 다운타운 광장에서는 17동 가시 → 17동 점등·크라운 34·옥상 17 복원.
> - **EAST SIDE 투명 벽 수정 (`clampPlayerBounds`)**: 도보 경계가 `p.x > 192.5`까지 가야 다운타운으로 인정하고 그 아래(`191 < x ≤ 192.5`)는 `x = 191`로 되돌려 버려, x≈191에서 동쪽으로 한 걸음도 못 넘던 버그(사용자 스크린샷 제보). 수정: 동쪽 구역을 **겹치는 4개 직사각형의 합집합**(CITY 가장자리 / DOWNTOWN x 191..333.6, |z|≤141.5 / ARCHITECTURE STRIP x 331.5..696.6, z -40..17.2 / SKYSCRAPER·LANDMARK x 333.2..696.6, z -233.5..-40)으로 정의하고 미세 스텝마다 **가장 가까운 유효점**으로 되돌림 — 구역 사이 이음(191→192, 331→334, z=-40)이 이어지고, |z|>141.5인 도시 가장자리에서는 z가 순간이동하지 않고 x=191에서 막힘. 콜라이더 점검: EAST SIDE→VANTA BOULEVARD 입구(x 190..200, |z|≤6)에 걸리는 콜라이더 **0개**.
> - **구역 슬랩 이음새**: `DOWNTOWN_BOUNDS.xMin` 192.6 → **192.0**(도시 동쪽 보도 x 188..192와 맞닿음, 0.6m 틈 제거), `SKY_BOUNDS.xMin` 340 → **334**(다운타운 슬랩 x 334와 맞닿아 6m 틈 제거, 지형 평탄화·`groundHeight`도 자동 일치). 다운타운 입구 게이트 간판이 단면 평면이라 도시 쪽에서 거울 글씨로 보이던 것을 **서쪽을 향한 같은 간판 한 장 더**(x 198.84)로 양면 판독 가능하게 함. **미니맵**에 다운타운·아키텍처 스트립·마천루/랜드마크 구역과 타워·랜드마크 패드를 그려 동쪽에서도 미니맵이 비지 않음.
> - 캐시버스팅 `styles.css?v=2.9.1` / `js/main.js?v=2.9.1`(+모든 상대 모듈 쿼리 `?v=2.9.1`), 타이틀 `● NOVA CITY · VANTA v2.9.1`·문서 제목·푸터, `manifest.json` v2.9.1. 디버그 API `debug.lookUp(true|false)`, `debug.setCamPitch(v)`, `debug.camPitchInfo()`.
>
> **v2.9.1 검증** (`work/vanta_v291_test.json`, Playwright + SwiftShader): 콘솔 에러 **0** · HTTP 실패 **0** · `auditLayout()` **0 overlaps / 764,191 checks / 1,204 colliders / 건물 168동(랜드마크 8·마천루 2)** 그대로. 카메라: 실제 마우스 드래그 300px → `camPitch -1.18`·**조준 고도 +70.0°**·camY 0.70 ≥ floorY 0.53 / 터치 PointerEvent 드래그 → +69.0° / `html.force-landscape`에서 물리 +x 드래그 → +58.8°(300px)·반대 드래그로 -21.2° / 휠 6노치 → -0.2(+15.3°) / HUD `↑`·설정 토글 왕복(0.22 ↔ -1.18) / 차량 드래그 → **+56.0°**·camY 0.85 ≥ 0.38, 원거리 모드 1도 +56.0°, Shift+휠은 orbit(+0.08)·pitch 0 / 7개 지점(랜드마크 광장·부르즈 앞·충돌 위치·해변·도시)에서 최대 올려다보기 시 camY = floorY+0.17 이상·NaN 없음. MBS: 타워 꼭대기 112.4(캡 0개)·hull 111.7..118.1·캡 최대 도달 반경 0. 원거리 점: 위 수치대로 0. 통행(실제 도보 시뮬): EAST SIDE (183,0)→**231.6**, (183,3.2)→**241.4**, 대로 (200,0)→**346.6**(스트립 진입), 스트립 도로 (340,0)→**408.2**, 스트립 건물 사이 통로 (374.5,3)→z **-60.3**, 랜드마크 광장 (520,-106)→z **-174.2**, 다운타운→마천루 구역 (326,-100)→**369.7**, x=190..200·|z|≤6 콜라이더 0, 보도→슬랩 이음(189.5→206.2) y 최소·최대 **0.15**로 일정, |z|=150 도시 가장자리는 x **191**에서 정지(z 150 유지·순간이동 없음), 다운타운 남쪽 경계 z **141.5**, 동쪽 끝 x 689.4/696.3. 차량: (170,0.5) 동쪽으로 6초 → **344.9**(161km/h, 도시→다운타운→스트립 관통), (220,0)→500.6, (360,0)→550.1, (600,-125)→696.3. 스크린샷: `downloads/vanta-v291-lookup-day.png`(부르즈 할리파 바로 아래 도보에서 최대 올려다보기 — 300m 첨탑·거킨 타워·하늘), `vanta-v291-lookup-sunset.png`(노을 대로에서 올려다보기 — 보랏빛 하늘과 타워들), `vanta-v291-mbs-fixed.png`(v2.9 `vanta-v29-pearl-mbs.png`와 같은 구도 — SkyPark 아랫면 매끈), `vanta-v291-mobile-lookup.png`(iPhone 390×844 + 소프트웨어 가로모드 1688×780, 터치 드래그 70° 올려다보기). 보조 캡처: `work/_view/wide-dots-after.png`(대로 파노라마 — 하늘 항공등 점 없음), `work/_view/gate-a-start.png`·`gate-b-after-walk.png`(EAST SIDE 입구와 걸어서 건너간 뒤).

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
