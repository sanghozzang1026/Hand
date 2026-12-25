# MARS: THE LAST SIGNAL — PHASE 01 상세 설계서
### (Architecture & Production Specification v1.1 · 2026-12-25 · 웹 슬라이스 v2 반영)

> **문서 성격 (정직성 고지)**
> 이 문서는 Unity 6 + C# 기반 정식 3D 오픈월드 생존 게임을 만들기 위한 **PHASE 01 설계 산출물**이다.
> 이 저장소(`mars-signal/`)에 함께 배포된 **Three.js WebGL 버티컬 슬라이스**는 이 설계의 비주얼·조작·사운드·시나리오 방향을 **지금 당장 PC·iPad·iPhone 브라우저에서 실제로 플레이**해 볼 수 있도록 만든 실행 가능한 프로토타입이다.
> 웹 빌드에서 **실제로 동작하는 것**과 **설계만 되어 있고 아직 구현되지 않은 것**(Unity 네이티브 빌드, 온라인 4인 멀티플레이, 대륙 규모 지형 스트리밍 등)은 [15장](#15-웹-버티컬-슬라이스-구현-범위-vs-설계-범위)에 명확히 구분했다. 구현되지 않은 기능을 완성했다고 표기하지 않는다.
>
> **웹 슬라이스 v2 (2026-12-25 전면 리메이크)**: 다중 스케일 PBR 블렌딩 지형 셰이더, 하이디테일 하드서페이스 모델(착륙선·AETHELRED 로켓·기지·로버), 16관절 우주복 리그와 절차적 걷기/달리기/앉기/점프/착지 애니메이션, 발자국·타이어 자국·먼지 FX, 폰 가로모드(Landscape)·풀스크린 지원을 반영했다. 설계 문서의 범위(Unity 6 / 온라인 4인)는 변경 없음.

---

## 1. 프로젝트 개요

| 항목 | 내용 |
|---|---|
| 게임 이름 | **MARS: THE LAST SIGNAL** |
| 장르 | 3D 오픈월드 생존 · 우주 탐험 · 과학 시뮬레이션 · 멀티플레이 협동(1~4인) |
| 배경 | 2089년, 화성 ARES-1 연구기지. 통신 장애와 시스템 고장으로 고립된 탐사대 |
| 목표 | 협력하여 생존 → 연구시설 복구 → 화성의 비밀(마지막 신호) 규명 → 귀환 |
| 플랫폼 | Windows PC (64-bit), Android, iOS |
| 그래픽 | 실사풍 PBR, 현실 화성 지형, 동적 그림자, 우주복·탐사 장비 |
| 세션 | 최소 1인(솔로) ~ 최대 4인 온라인 협동 |
| 엔진 | **Unity 6 (6000.0 LTS) + URP 17**, C# 9 |
| 네트워킹 | **Unity Netcode for GameObjects (NGO 2.x) + Unity Relay + Lobby (UGS)** |

### 1.1 설계 원칙
1. **검증 가능한 것만 완료로 보고한다.** 모든 Phase는 자동/수동 테스트 기준(Exit Criteria)을 통과해야 다음 단계로 간다.
2. **과학(사실)과 창작(픽션)을 데이터로 분리한다.** 화성 상수는 `SciConstants.cs` 한 곳에서만 정의하고, 픽션 요소는 `LoreData`로 분리해 UI·문서에서 라벨(FACT / FICTION)을 붙인다.
3. **데이터 주도(Data-Driven).** 아이템·레시피·기지 모듈·퀘스트·지역·대사는 ScriptableObject + JSON이며 코드와 분리한다.
4. **서버 권한(Server-Authoritative).** 생존 수치·인벤토리·기지 상태·탐사 진행도는 호스트(서버)가 검증한다.
5. **모바일 동일 콘텐츠, 다른 품질.** 콘텐츠는 동일하고 품질 프리셋(텍스처 해상도·LOD 거리·그림자·포스트)만 분기한다.

---

## 2. 핵심 게임 콘셉트와 코어 루프

### 2.1 내러티브 전제
2089년, 인류는 화성 아르시스 평원의 **ARES-1** 유인 기지를 중심으로 첫 자립형 식민 거점을 운영 중이다. 어느 날 새벽, 지구와의 통신이 '마지막 신호'를 남기고 끊기고, 동시에 기지 전력망·산소 발생기·궤도 중계 위성이 연쇄 고장을 일으킨다. 플레이어와 3명의 대원은 기지를 다시 살리고, 신호의 출처를 추적하며, 화성 어딘가에 버려진 구 연구시설의 진실에 다가간다.

### 2.2 코어 루프 (30분 단위 세션 기준)
```
[기지 관리]  산소·물·전력·식량·연구 모듈 상태 점검 및 수리/확장
      ↕ (역할 분담: ENGINEER / SCIENTIST / PILOT / MEDIC)
[탐사]       6륜 압력 로버 · 정찰 드론 · 탐사 로봇으로 외부 지역 조사
      ↕
[채집·분석]  토양·광물·얼음·대기·지형 데이터 샘플 → 기지 연구소에서 분석
      ↕
[제작·건설]  분석 데이터로 신소재·부품 해금 → 기지 모듈 건설·장비 제작
      ↕
[스토리]      통신 신호 추적 → 폐쇄 연구시설 → 챕터 진행 → 엔딩 분기
```
### 2.3 역할(고정 아님, 언제든 변경 가능)
| 역할 | 핵심 능력 | 담당 시스템 |
|---|---|---|
| **ENGINEER** | 전력 복구, 시설 수리 속도 +40%, 장비 제작 비용 -20%, 기지 관리 콘솔 해금 | BaseSystem, InventorySystem |
| **SCIENTIST** | 토양·광물·얼음 분석 속도 +50%, 스캔 시 데이터 +1, 연구 해금 | ResearchSystem, TerrainSystem |
| **PILOT** | 로버 속도·에너지 효율 +25%, 장거리 항법(웨이포인트 3개), 통신 장비 수리 | VehicleSystem, CommsSystem |
| **MEDIC** | 동료 응급 치료, 체온·산소 저하 완화(소모 -20%), 의료 모듈 운영 | SurvivalSystem |

> 웹 슬라이스에서는 4명의 크루(ENGINEER / SCIENTIST / PILOT / MEDIC)로 구현되어 있고, 플레이어는 언제든 다른 크루로 교체("DEPLOY AS THIS CREW")할 수 있으며 역할 특성은 간단한 패시브로 반영된다.

---

## 3. 과학적 화성 근거 vs 창작 콘텐츠 경계

| 항목 | 과학 사실 (FACT) | 게임 내 적용 | 창작 (FICTION) |
|---|---|---|---|
| 중력 | 3.721 m/s² (지구의 약 0.38배) | 플레이어·로버 물리 상수 그대로 사용 | — |
| 대기 | 95% CO₂, 표면 기압 평균 약 610 Pa (지구의 0.6%) | 헬멧 없이 노출 불가, 소리 전달 얇음(사운드 EQ), 먼지 부유 | — |
| 평균 기온 | 약 −63°C (연중 −140°C~+20°C) | HUD 외부 기온 −63°C, 기지 내부 +21°C | — |
| 하늘 색 | 낮에는 버터스카치·황갈색, 일몰에는 푸른빛 | 대기 산란 셰이더(낮 황토색 → 일몰 청회색) | — |
| 태양 크기 | 지구에서 본 각지름의 약 2/3 (약 0.35°) | 태양 원반 축소, 조도 낮춤 | — |
| 위성 | 포보스(약 7.4시간 주기, 동→서), 데이모스(약 30시간) | 밤·낮 하늘에 두 위성 배치 | 궤도 속도는 시각적 연출을 위해 단순화 |
| 하루 | Sol = 24시간 39분 35초 | Sol 시계는 24h 39m 기준 | — |
| 일교차 | 하루 60~100°C | 주·야간 기온·태양광 출력 변화 | — |
| 먼지 폭풍 | 전 행성 규모 폭풍이 수주~수개월 지속 가능 | Dust Storm 토글(시야·발전량·풍속 급변) | 폭풍이 수 분 안에 몰아치는 연출은 압축 |
| 극지 얼음 | 극관에 물 얼음·드라이아이스 존재 | 극지방 지역에서 지하 얼음 자원 | 지하 얼음 채굴 방식 |
| 지형 | 올림푸스 몬스(약 21.9km), 마리너 계곡(약 4,000km), 헬라 분지 등 | MOLA 고도를 참고한 지역 7곳 구성 | 월드 스케일은 게임 비율로 1/100 이하 압축 |
| ARES-1 기지·AETHELRED 로켓·연구시설 | — | — | 전부 창작 |
| 2089년 유인 기지·통신 장애·마지막 신호 | — | — | 전부 창작 |

---

## 4. 오픈월드 지도와 7개 지역

실제 **MOLA(Mars Orbiter Laser Altimeter)** 고도 데이터의 분포를 참고해 7개 권역을 구성한다. 한 번에 전체 행성을 메모리에 올리지 않고, **월드 파티션(타일) 스트리밍 + 4단계 LOD**로 플레이어 주변만 로딩한다.

| # | 지역 | 지형/특징 | 주요 콘텐츠 | 과학 근거 |
|---|---|---|---|---|
| 1 | **ARES-1 기지** | 평평한 아르시스 평원, 기지·발사대·착륙장 | 시작 거점, 생존 튜토리얼, 기지 건설 | 창작 (위치만 아르시스 평원 참고) |
| 2 | **올림푸스 몬스** | 거대 순상 화산, 6km 절벽 | 거대 화산 탐사, 고도별 기압·기온 저하 | FACT: 태양계 최고봉 |
| 3 | **마리너 계곡** | 7km 깊이 협곡, 벽면 지층 | 협곡 탐험, 로버로 다리 건설, 지하 얼음 | FACT: 거대 열곡 |
| 4 | **유토피아 평원** | 광활한 평원, 지하 얼음층·빙퇴석 | 지하 얼음 조사, 대형 탐사기지 터 | FACT: 다량의 지하 얼음 |
| 5 | **극지방 (Polar Ice Cap)** | 극관 얼음, 드라이아이스 승화 | 물·CO₂ 자원, 최장 낮/밤 | FACT: 극관 |
| 6 | **고대 충돌구 (Ancient Crater)** | 대형 충돌구·테라스·광물 노출 | 희귀 광물·운석 조사, 샘플 퀘스트 | FACT: 충돌구 지형 |
| 7 | **폐쇄된 연구시설 (Abandoned Lab)** | 반쯤 모래에 묻힌 구 연구 복합체 | CHAPTER 3 핵심 구역, 과거 기록 | FICTION |

### 4.1 월드 스케일과 스트리밍
- 목표 탐험 영역: 약 **16 km × 16 km** (플레이 가능), 배경 실루엣 포함 시각 반경 40 km.
- 타일 크기: **256 m × 256 m**, 해상도 257×257 버텍스(1 m 간격), 64×64 타일 그리드 중 활성 반경 6타일(1.5 km) 로딩.
- LOD: LOD0 1 m / LOD1 4 m / LOD2 16 m / LOD3 64 m. 전환 거리 0~120 m / 120~400 m / 400~1200 m / 1200 m+.
- 지형 생성 파이프라인: MOLA 고도(공개 데이터) 기반 베이스 → 프로시저럴 디테일(바람 무늬·돌·충돌구) → `TerrainLayer` 알베도/노멀 2종(모래·암반) + 버텍스 컬러 블렌드.
- 로딩: 비동기 `TerrainTileStreamer`가 `UniTask`로 백그라운드 로딩, 타일당 메시 64k 버텍스 상한, 메시 풀링.

---

## 5. 기술 스택 결정

### 5.1 렌더 파이프라인: Unity 6 URP vs HDRP
| 항목 | URP 17 (선정) | HDRP 17 |
|---|---|---|
| 모바일(Android/iOS) | ✅ 공식 지원, 발열·메모리 유리 | ❌ Vulkan/메탈 고사양만, 모바일 비권장 |
| PC 품질 | PBR + Forward+ + SSAO/Bloom/Volumetric Fog로 충분 | 최상급 |
| 개발 난이도/빌드 시간 | 낮음, 빠름 | 높음, 셰이더 컴파일 김 |
| 결론 | **URP 17 + Forward+ 렌더러**, PC/모바일 공통 | 폐기( PC 전용 고사양 옵션으로만 후속 검토 ) |

핵심 패키지: URP 17, Shader Graph, Cinemachine 3, Input System 1.8, Addressables 2, TextMeshPro, Unity Physics(커스텀 중력용), Post Processing(URP Volume).

### 5.2 네트워크: NGO vs Photon Fusion vs Mirror
| 항목 | **NGO 2.x + Relay/Lobby (UGS)** (선정) | Photon Fusion 2 | Mirror |
|---|---|---|---|
| 라이선스/비용 | 무료(UGS 무료 한도 내) | 20 CCU 무료 후 유료 | MIT 무료 |
| 호스팅 | Unity Relay(무료 4인 세션에 충분) | 전용 클라우드 | 포트포워딩/직접 서버 |
| 서버 권한 모델 | Host(서버 권한) + NetworkVariable/RPC | State Authority 내장(강력) | 서버/클라 권한 직접 구현 |
| Unity 통합 | 공식 1st-party | 서드파티 고품질 | 서드파티 커뮤니티 |
| 재접속 | Relay + 씬 재동기화 직접 구현 | 내장(강함) | 직접 구현 |
| 결론 | **선정**: 4인 협동 규모에서 비용 0, 공식 지원, 러닝커브 낮음, Relay로 NAT 문제 해결. Fusion은 매치메이킹 규모 확대 시 마이그레이션 옵션으로 보류 | 보류 | 폐기 |

- 전송 계층: `UnityTransport` (Relay 할당 시 DTLS), 최대 4 클라이언트(호스트 포함 총 4명).
- 세션: 6자리 **방 코드**(Relay Join Code) 생성·입력, Lobby 초대 링크 딥링크(`marslastsignal://join/XXXXXX`), 최대 4인.
- 틱레이트: NetworkManager 30 Hz, 상태 업데이트는 변경 시에만 dirty 전송.

---

## 6. Unity 프로젝트 구조

```
MarsLastSignal/
├─ Assets/
│  ├─ _Project/
│  │  ├─ Art/
│  │  │  ├─ Characters/        (Astronaut_EVA.fbx, Astronaut_Hab.fbx, 얼굴 텍스처 4종)
│  │  │  ├─ Vehicles/          (Rover_6Wheel, ReconDrone, ExplorerBot, OrbitalRelay)
│  │  │  ├─ Structures/        (HabDome, HexCorridor, Lander, AETHELRED_Rocket, Gantry, SolarArray, CommsDish, AirLock)
│  │  │  ├─ Environment/       (Rock_*, Mesa_*, Dust_*, Sky_*)
│  │  │  ├─ Materials/         (M_Regolith, M_WhiteArmor, M_RibbedJoint, M_GoldMLI, M_GlassVisor, M_Solar, M_Emissive)
│  │  │  └─ Textures/          (T_Regolith_Albedo/Normal/Roughness, T_Hull, T_Foil, T_Solar, T_Face_01..04)
│  │  ├─ Audio/                (Amb_Wind, Amb_Hab, SFX_Footstep_*, SFX_Breath, SFX_Rover, SFX_Beep, SFX_Klaxon, Mus_*)
│  │  ├─ Prefabs/
│  │  │  ├─ Player/            (Player_Humanoid, PlayerCamera, Suit_EVA, Suit_Hab)
│  │  │  ├─ Vehicles/          (Rover_Networked, Drone_Networked)
│  │  │  ├─ Base/              (Module_*, Base_Networked)
│  │  │  ├─ Interactables/     (SoilSample, CommsBeacon, AirLockDoor, ResearchConsole)
│  │  │  └─ UI/                (HUDRoot, MainMenu, CrewPanel, MarsMap, SpecPanel, MobileControls)
│  │  ├─ Scripts/
│  │  │  ├─ Core/              (GameBootstrap, ServiceLocator, GameStateMachine, SciConstants, EventBus)
│  │  │  ├─ PlayerSystem/      (PlayerController, PlayerCameraRig, SuitController, PlayerAnimator, PlayerInteractor)
│  │  │  ├─ SurvivalSystem/    (SurvivalManager, SuitEnvironment, BreathCycler, DamageSystem)
│  │  │  ├─ InventorySystem/   (Inventory, ItemDefinition, CraftingSystem, EquipmentSlots, PickupItem)
│  │  │  ├─ PlanetSystem/      (MarsClock, MarsWeather, DustStormController, SkyAtmosphere, PhobosDeimosOrbit)
│  │  │  ├─ TerrainSystem/     (TerrainTileStreamer, ProceduralTerrain, TerrainQuery, RockScatterer)
│  │  │  ├─ VehicleSystem/     (RoverController, RoverSeat, RoverBattery, DroneController, ExplorerBot)
│  │  │  ├─ BaseSystem/        (BaseManager, BaseModule, PowerGrid, LifeSupport, HabitatZone, ConstructionSystem)
│  │  │  ├─ ResearchSystem/    (ResearchManager, SampleData, AnalysisStation, TechTree)
│  │  │  ├─ MultiplayerSystem/ (NetworkBootstrap, RoomService, PlayerNetwork, BaseNetwork, RoverNetwork, ReconnectService)
│  │  │  ├─ SaveSystem/        (SaveService, SaveEnvelope, EncryptedLocalStore, CloudSaveStub)
│  │  │  ├─ QuestSystem/       (QuestManager, QuestDefinition, ObjectiveTracker, EndingResolver)
│  │  │  ├─ AudioSystem/       (AudioDirector, ProceduralMarsWind, FootstepAudio, CommsAudio, AudioMixerGroups)
│  │  │  └─ UISystem/          (HUDPresenter, MainMenuPresenter, CrewPresenter, MapPresenter, SpecPresenter, ResponsiveLayout)
│  │  ├─ Data/                 (ScriptableObjects: Item_*, Module_*, Quest_*, Region_*, Crew_*, Recipe_*)
│  │  ├─ Scenes/               (Bootstrap.unity, MainMenu.unity, World_ARES1.unity, …)
│  │  └─ Settings/             (URP_Desktop_High, URP_Mobile_Medium, InputActions, AudioMixer)
│  ├─ Plugins/
│  └─ ThirdParty/
├─ Packages/                   (manifest.json 고정 버전)
├─ ProjectSettings/
└─ Server~ / (헤드리스 전용 서버 옵션: 선택)
```

### 6.1 폴더/의존성 규칙
- `_Project/Scripts` 안에서 **한 모듈은 다른 모듈의 내부 클래스에 직접 접근하지 않는다.** 공개 API(`IXxxService`)와 `EventBus` 이벤트만 통한다.
- ScriptableObject 정의는 `Data/`에만, 런타임 상태는 `RuntimeState` 클래스에 둔다.
- 어셈블리 정의(`asmdef`): `Core`, `Player`, `Survival`, `Inventory`, `World(Planet+Terrain)`, `Vehicle`, `Base`, `Research`, `Net`, `Save`, `Quest`, `UI`, `Audio` — 모듈 간 참조를 코드 리뷰에서 강제한다.

---

## 7. 12개 핵심 모듈 아키텍처

| 모듈 | 책임 | 핵심 클래스 | 발행 이벤트 | 의존 |
|---|---|---|---|---|
| **PlayerSystem** | 1·3인칭 카메라, 이동(걷기/달리기/점프/앉기), 중력 3.71, 상호작용, 장비 착용, 애니메이션 | `PlayerController`, `PlayerCameraRig`, `SuitController`, `PlayerInteractor` | `OnPlayerSpawned`, `OnInteract`, `OnViewModeChanged` | Core, Input, Survival |
| **SurvivalSystem** | 산소·체온·수분·식량·에너지·우주복 내구도·건강 상태 계산 및 서버 검증 | `SurvivalManager`, `SuitEnvironment`, `BreathCycler`, `DamageSystem` | `OnVitalChanged`, `OnPlayerDied` | Core, Planet |
| **InventorySystem** | 슬롯 인벤토리, 장비 슬롯, 제작, 픽업 | `Inventory`, `ItemDefinition`, `CraftingSystem`, `PickupItem` | `OnInventoryChanged`, `OnItemCrafted` | Core, Data |
| **PlanetSystem** | Sol 시계(24h39m), 일교차, 날씨·먼지 폭풍, 하늘·대기, 포보스·데이모스 | `MarsClock`, `MarsWeather`, `DustStormController`, `SkyAtmosphere` | `OnSolTick`, `OnStormChanged` | Core |
| **TerrainSystem** | 타일 스트리밍, LOD, 지형 높이 질의, 바위 분산 | `TerrainTileStreamer`, `ProceduralTerrain`, `TerrainQuery` | `OnTileLoaded` | Core, Planet |
| **VehicleSystem** | 6륜 로버 운전·좌석·배터리·화물, 드론 정찰, 탐사 로봇 | `RoverController`, `RoverSeat`, `DroneController`, `ExplorerBot` | `OnRoverEntered`, `OnScanComplete` | Core, Terrain, Net |
| **BaseSystem** | 기지 모듈 9종, 전력망 배분, 생명 유지, 실내/실외 구역 판정, 건설 | `BaseManager`, `BaseModule`, `PowerGrid`, `HabitatZone`, `ConstructionSystem` | `OnModuleBuilt`, `OnPowerChanged`, `OnZoneChanged` | Core, Inventory, Net |
| **ResearchSystem** | 샘플 데이터(토양·광물·암석·지형·온도·대기·지하 얼음), 연구소 분석, 테크 트리 | `ResearchManager`, `SampleData`, `AnalysisStation`, `TechTree` | `OnSampleCollected`, `OnResearchUnlocked` | Inventory, Quest |
| **MultiplayerSystem** | 방 생성/참가/초대, 준비, 시작, 위치·애니메이션·기지·생존·진행도 동기화, 재접속 | `NetworkBootstrap`, `RoomService`, `PlayerNetwork`, `BaseNetwork`, `RoverNetwork`, `ReconnectService` | `OnRoomUpdated`, `OnPlayerJoined/Left`, `OnReconnected` | NGO, UGS |
| **SaveSystem** | 플레이어별 저장(진행도·인벤토리·기지), 원자적 쓰기, 무결성 검사, 자동 저장 | `SaveService`, `SaveEnvelope`, `EncryptedLocalStore` | `OnSaved`, `OnLoaded` | Core, all runtime state |
| **QuestSystem** | 5챕터 퀘스트, 목표 추적, 엔딩 분기 계산 | `QuestManager`, `QuestDefinition`, `ObjectiveTracker`, `EndingResolver` | `OnQuestUpdated`, `OnChapterComplete` | Core, Research, Base |
| **UISystem** | HUD, 메인 메뉴, 크루/슈트, 화성 지도, Phase 01 스펙 뷰어, 모바일 터치, 반응형 레이아웃 | `HUDPresenter`, `MainMenuPresenter`, `CrewPresenter`, `MapPresenter`, `ResponsiveLayout` | (구독 전용) | Core, Survival, Quest |

### 7.1 모듈 간 데이터 흐름
```
PlayerController ──(위치·구역)──▶ SurvivalSystem ──(VitalsSnapshot)──▶ UISystem
       │                               │
       └─(픽업/상호작용)──▶ InventorySystem ──▶ ResearchSystem ──▶ QuestSystem ──▶ UISystem
                                   │
                                   ▼
                              BaseSystem ◀── PowerGrid ◀── PlanetSystem(태양광·폭풍)
                                   │
                                   ▼
                            MultiplayerSystem(NetworkVariable/RPC) ──▶ SaveSystem
```

---

## 8. 멀티플레이 네트워크 구조 (서버 권한 4인 협동)

### 8.1 토폴로지
```
[클라이언트 A] ─┐
[클라이언트 B] ─┼── DTLS/UDP ──▶ [Unity Relay] ──▶ [호스트(Host = 서버 권한 + 로컬 플레이어)]
[클라이언트 C] ─┘                                   └─ NGO NetworkManager (30Hz tick)
```
- **호스트 권한(Host Authority)**: 4인 규모에서 전용 서버 비용 없이 서버 권한을 확보. 호스트가 모든 NetworkVariable의 쓰기 권한을 가진다.
- 클라이언트는 **입력 의도(intent)만** RPC로 전송하고, 서버가 검증·반영해 상태를 복제한다.
- 중요 검증: 이동 속도 상한(스프린트 6.5 m/s → 안티치트 클램프), 상호작용 거리(≤3.5 m), 인벤토리 소유권, 기지 모듈 건설 비용, 샘플 채집 쿨다운.

### 8.2 동기화 대상과 방식
| 대상 | 방식 | 빈도/조건 | 권한 |
|---|---|---|---|
| 플레이어 위치·회전 | `NetworkTransform` (보간, 30Hz) | 상시 | 서버 |
| 애니메이션 상태 | `NetworkVariable<PlayerAnimState>` (enum + speed) | 변경 시 | 서버 |
| 생존 수치 | `NetworkVariable<SurvivalSnapshot>` | 1 Hz + 즉시(위험) | 서버 |
| 인벤토리 | 서버 인벤토리 → `ClientRpc` 슬롯 델타 | 변경 시 | 서버 |
| 픽업/샘플 | `ServerRpc.RequestPickup(id)` → 검증 → NetworkVariable 소유자 | 이벤트 | 서버 |
| 기지 모듈 | `NetworkList<BaseModuleState>` | 건설/수리/전원 변경 시 | 서버 |
| 로버 | `RoverNetwork`(NetworkTransform + 시트 소유자 + 배터리) | 상시/변경 시 | 서버 + 운전자 입력 |
| 탐사 진행도 | `NetworkVariable<QuestState>` | 목표 갱신 시 | 서버 |
| 월드 시간/날씨 | `NetworkVariable<WorldClock>` | 5 s | 서버 |

### 8.3 방 생성·참가·시작 흐름
1. 호스트: `Lobby.CreateLobbyAsync(maxPlayers:4)` → `Relay.Allocation` 생성 → 6자리 Join Code 발급 → UI 표시.
2. 참가자: 코드 입력(또는 초대 딥링크) → `Lobby.JoinLobbyByCodeAsync` → Relay 조인 → `NetworkManager.StartClient()`.
3. 로비: 플레이어 목록(이름·역할·준비 상태) → 전원 Ready 시 호스트가 `StartGame` → `NetworkSceneManager.LoadScene("World_ARES1", LoadSceneMode.Single)`.
4. 세션 중 새 참가(재접속): 동일 코드로 재조인 → 서버가 `PlayerNetwork` 스폰 후 `ClientRpc.InitializeWorld(WorldSnapshot, PlayerStateSnapshot)`로 현재 월드 상태 전송(씬 재로딩 없음).

### 8.4 재접속(Reconnect) 흐름
```
Disconnect 감지 → 클라이언트: "RECONNECTING… (n/5)" UI, 2초 간격 재시도(최대 30초)
호스트: PlayerNetwork를 60초 유예(연결 끊김 표시, 캐릭터는 제자리 동결·무적)
재조인 성공 → 서버가 기존 PlayerObject 소유권 재부여 + 전체 스냅샷 전송 → 클라이언트 카메라·HUD 복원
30초 초과 → 캐릭터는 'DOWNED' 상태로 월드에 유지, 다른 대원이 MEDIC으로 부활 가능
```

### 8.5 실패 처리
- 모든 `ServerRpc`는 `[RequireOwnership]` 또는 명시적 소유권 검사.
- 상태 변경은 `NetworkVariable` delta + 주기적 전체 스냅샷(10 s)로 복구 가능.
- 버전 불일치(게임 빌드/프로토콜 해시) 시 로비에서 입장 거부.

---

## 9. 데이터 스키마 (C# + JSON)

> 런타임 상태는 C# `struct/class`, 저장·네트워크 직렬화는 JSON(Newtonsoft 또는 `System.Text.Json`). 아래는 저장/전송 **공통 스키마**다.

### 9.1 C# 정의
```csharp
public enum CrewRole { Engineer, Scientist, Pilot, Medic }
public enum SuitMode { EvaArmored, HabUndersuit }
public enum TerrainZone { Ares1, OlympusMons, VallesMarineris, UtopiaPlanitia, PolarCap, AncientCrater, AbandonedLab }

[Serializable] public struct PlayerState {
    public string playerId;          // GUID
    public string displayName;       // 최대 16자
    public int crewIndex;            // 0..3 (Crew 1..4, 얼굴 텍스처 매핑)
    public CrewRole role;
    public SuitMode suit;
    public Vector3 position;
    public Quaternion rotation;
    public string habitatId;         // null = 외부
}

[Serializable] public struct SurvivalState {
    public float oxygen;             // 0..100 (%)
    public float suitTempCelsius;    // 기본 -63 (외부) / +21 (실내)
    public float hydration;          // 0..100
    public float food;               // 0..100
    public float energy;             // 0..100 (슈트 배터리)
    public float suitIntegrity;      // 0..100
    public float health;             // 0..100
    public float radiationDose;      // mSv 누적
}

[Serializable] public struct SuitState {
    public SuitMode mode;
    public bool helmetSealed;
    public float o2TankCapacityL;    // 2.5 L → 100%
    public float o2TankLiters;
    public bool commsOnline;
    public bool thermalActive;
    public int thrusterFuel;         // (옵션) EVA 추진
}

[Serializable] public class BaseModule {
    public string moduleId;          // 예: "solar-01"
    public string definitionId;      // Data/Module_*.asset ID
    public Vector3 localPosition;
    public float integrity;          // 0..100
    public bool powered;
    public float powerDrawKw;        // 소모(음수) / 생산(양수)
    public Dictionary<string, float> storage; // 예: {"o2": 120, "water": 80}
}

[Serializable] public struct RoverState {
    public string roverId;
    public Vector3 position;
    public Quaternion rotation;
    public float battery;            // 0..100
    public float wheelSpeed;
    public string driverPlayerId;    // null = 무인
    public string cargoJson;         // InventoryData
}

[Serializable] public struct WorldState {
    public int sol;                  // Sol 번호
    public float solTime;            // 0..1 (하루 내 위치, 24h39m 기준)
    public float stormIntensity;     // 0..1
    public float solarOutputKw;      // 실시간 발전량
    public List<BaseModule> modules;
    public List<RoverState> rovers;
    public List<string> collectedSampleIds;
}

[Serializable] public struct QuestState {
    public int chapter;              // 1..5
    public string activeQuestId;
    public Dictionary<string, int> objectives; // objectiveId → 진행도
    public List<string> flags;       // 엔딩 분기 플래그
    public string endingId;          // null = 미확정
}

[Serializable] public class SaveEnvelope {
    public int schemaVersion;        // 현재 1
    public string saveId;
    public string createdAtUtc;      // ISO-8601
    public string updatedAtUtc;
    public string playerId;
    public string checksum;          // SHA-256( payloadJson + salt )
    public PlayerState player;
    public SurvivalState survival;
    public SuitState suit;
    public WorldState world;
    public QuestState quest;
    public List<string> inventoryJson;   // 아이템 스택 직렬화
    public Dictionary<string, int> researchProgress;
    public string payloadJson;       // 전체 페이로드(체크섬 대상)
}
```

### 9.2 JSON 예시 (SaveEnvelope 일부)
```json
{
  "schemaVersion": 1,
  "saveId": "sng-20261225-0001",
  "createdAtUtc": "2026-12-25T01:20:00Z",
  "updatedAtUtc": "2026-12-25T03:42:10Z",
  "playerId": "c1f0a6e2-6d1b-4d1e-9a6c-3f8d2c9a1b7e",
  "checksum": "sha256:9f2c…",
  "player": { "displayName": "SANGHO", "crewIndex": 0, "role": "Engineer", "suit": "EvaArmored",
              "position": { "x": 1.2, "y": 0.05, "z": 6.4 }, "habitatId": "ares1-corridor" },
  "survival": { "oxygen": 86.5, "suitTempCelsius": 18.0, "hydration": 74.0, "food": 68.0,
                "energy": 91.0, "suitIntegrity": 97.0, "health": 100.0, "radiationDose": 12.4 },
  "suit": { "mode": "EvaArmored", "helmetSealed": true, "o2TankLiters": 2.16, "commsOnline": true },
  "world": { "sol": 1, "solTime": 0.34, "stormIntensity": 0.0, "solarOutputKw": 4.6,
             "modules": [ { "moduleId": "solar-01", "definitionId": "module_solar", "integrity": 88.0,
                            "powered": true, "powerDrawKw": 1.4, "storage": {} } ],
             "rovers": [ { "roverId": "rover-01", "battery": 76.0, "driverPlayerId": null } ],
             "collectedSampleIds": ["soil-01", "soil-03"] },
  "quest": { "chapter": 1, "activeQuestId": "ch1_first_sol",
             "objectives": { "collect_regolith": 2, "test_comms": 0, "drive_rover": 0 },
             "flags": [], "endingId": null }
}
```

### 9.3 저장 보호와 오류 복구
- 저장은 **원자적 쓰기**: `save.tmp` 작성 → 체크섬 검증 → `save.bak` 회전 → `save.json` 교체.
- `schemaVersion` 마이그레이션 체인(`SaveMigrator.V1toV2…`), 상위 버전은 읽기 거부 + 백업 안내.
- 자동 저장: 60초 간격 + 챕터 목표 달성 + 기지 모듈 건설 + 종료 시.
- 멀티 세션: 진행도·월드는 호스트 저장이 기준, 플레이어별 인벤토리·역할·위치는 각자 로컬에도 저장.
- `SaveService`는 서버 권한 상태에서만 쓰기를 승인(클라이언트 조작 차단).

---

## 10. 게임플레이 시스템 상세

### 10.1 플레이어 컨트롤러
- 입력: `Input System` Action Map `Player` / `Vehicle` / `UI`.
- 이동: 걷기 3.2 m/s, 달리기 5.6 m/s, 앉기 1.6 m/s(높이 1.8→1.1 m), 점프 초기 속도 2.58 m/s → 약 0.9 m 도약(3.71 m/s²).
- 카메라: 1인칭(헬멧 바이저 오버레이·호흡 애니메이션) / 3인칭(스프링 암, 어깨 너머, 벽 충돌 보정). `V`로 전환.
- 상호작용: 전방 3.5 m 레이 → `IInteractable`(샘플 채집, 통신 비컨, 에어록 문, 연구 콘솔, 로버 탑승).
- 우주복: EVA 장갑 슈트(Ref 01) ↔ 기지용 언더슈트(Ref 02). EVA는 헬멧 필수, 실내에서는 헬멧 개방(산소 절약).

### 10.2 생존 공식 (1인 기준, 서버가 1 Hz 계산)
| 수치 | 외부 감소율(기본) | 실내 | 회복 |
|---|---|---|---|
| 산소 O₂ | −0.06 %/s (달리면 ×1.8, 앉기 ×0.7) | 정지(회복 +2 %/s) | O₂ 모듈/예비 탱크 |
| 체온 | 목표 −63°C, 슈트 히터로 +21°C 유지 (에너지 소모) | +21°C | 히터 정상이면 안정 |
| 수분 | −0.012 %/s | 동일 | 물 마시기(+35) |
| 식량 | −0.006 %/s | 동일 | 식사(+40) |
| 에너지(배터리) | −0.02 %/s (히터·HUD·통신 포함) | 충전 | 태양광·기지 충전 |
| 우주복 내구도 | 먼지 폭풍 −0.05 %/s, 낙하 시 −2 | — | 수리 키트 |
| 건강 | 위험 수치(산소 0 등)에서 −1 %/s | — | MEDIC 치료, 의료 모듈 |

- 먼지 폭풍 시: 태양광 출력 `×(1 − 0.88·storm)`, 외부 시야 120 m→18 m, 풍속 음향 +12 dB.
- 사망: 건강 0 → `DOWNED`. 솔로는 거점 부활(패널티: 인벤토리 일부 드롭), 협동은 MEDIC/동료 부활.

### 10.3 기지 건설 모듈 9종
| 모듈 | 비용(기본) | 산출/효과 | 전력 |
|---|---|---|---|
| 거주 모듈 (Habitat) | 합금 40, 전자 10 | 수면·산소 회복 구역 | −0.6 kW |
| 산소 생산 (MOXIE-II) | 합금 30, 촉매 5 | O₂ +1.2 %/s(구역 내) | −1.8 kW |
| 물 재활용 (Water Reclaimer) | 합금 25, 필터 5 | 물 재생 90%, 수분 저장 +100 | −0.9 kW |
| 태양광 발전 (Solar Array) | 합금 20, 셀 8 | +1.6 kW/모듈 (폭풍 시 급감) | +1.6 kW |
| 연구소 (Research Lab) | 합금 35, 전자 15 | 샘플 분석, 테크 해금 | −1.2 kW |
| 식량 재배 (Hydroponics) | 합금 30, 영양액 10 | 식량 +0.5/분(성장 6h/솔) | −1.1 kW |
| 저장고 (Storage) | 합금 20 | 용량 +200 kg | −0.1 kW |
| 통신 시설 (Comms Array) | 합금 30, 전자 20, 안테나 1 | 지구 통신 복구, 신호 추적 | −0.8 kW |
| 탐사차 충전 (Rover Charger) | 합금 25, 전원 5 | 로버 +2 %/s | −1.5 kW |

- 전력망: `PowerGrid`가 시간대·폭풍·배터리 잔량을 반영해 모듈 우선순위(생명유지 > 충전 > 연구 > 재배)로 배분. 발전 < 소모 시 저전압 모드(비필수 모듈 정지).
- 건설: 청사진 배치(스냅 그리드 2 m, 지형 경사 검사 ≤15°, 충돌 검사) → 재료 확인 → 서버 검증 → 3D 프린터 진행(모듈별 30~120초) → 완료.

### 10.4 탐사: 로버·드론·로봇
- **6륜 압력 로버**: 4좌석(1 운전 + 3 동승), 최고 22 m/s(저중력·험지), 배터리 100%≈120 km, 화물 150 kg, 차내 산소 8시간, 전방등·안개등, 현가 시각 기울기, 주행 먼지.
- **정찰 드론(델타윙, Ref 13)**: 최대 고도 120 m, 반경 300 m 정찰, 지형 스캔(고도·열·광물 힌트), 배터리 20분.
- **탐사 로봇**: 샘플 회수 반자율 로봇(웨이포인트 3개, 15 kg 적재).
- **수집 데이터 7종**: 토양 성분, 광물, 암석, 지형(고도·경사), 온도, 대기 성분, 지하 얼음 존재 가능성.
- 분석: 샘플을 기지 연구소에 넣으면 `researchProgress[techId]` 누적 → 테크 해금(합금 제련, 고효율 태양전지, 얼음 추출기, 통신 부스터, 구조 비콘).

### 10.5 스토리 5챕터와 엔딩 분기
| 챕터 | 제목 | 핵심 내용 | 완료 조건 |
|---|---|---|---|
| 1 | **ALONE — 홀로 남겨지다** | ARES-1에서 생존 시작. 산소·전력 비상 복구, 첫 토양 샘플, 통신 비컨 테스트 | 기지 전력 50% 복구 + 샘플 3 + 비컨 1 |
| 2 | **THE UNKNOWN — 미지의 영역** | 탐사차 복구, 주변 연구시설 조사, 새 자원 확보, 이상한 통신 신호 포착 | 신호원 3곳 추적 + 로버 복구 |
| 3 | **THE TRUTH — 진실** | 폐쇄된 연구시설에서 과거 기록(대원들의 기록) 발견, 실험의 진실 | 기록 5개 회수 + 코어 데이터 복호화 |
| 4 | **THE LAST WINTER — 마지막 겨울** | 대규모 먼지 폭풍, 기지 연쇄 고장, 장기 생존 시설 재건, 지구 통신 복구 시도 | 폭풍 5솔 생존 + 통신 모듈 복구 |
| 5 | **HOME — 귀환** | 구조 신호 수신, 귀환선 확보(AETHELRED), 마지막 선택, 엔딩 결정 | 최종 임무 완료 → 엔딩 |

- **엔딩 분기 플래그**: `saved_crew_count`, `record_found`, `signal_answered`, `shared_resources` — 4개 플래그 조합으로 4개 엔딩(귀환 / 진실 공개 / 화성 잔류 / 연합 구조).
- 협동: 챕터 목표는 팀 공유(`QuestState`), 개인 기여도는 별도 기록.

### 10.6 UI/UX
- 메인 메뉴: `NEW GAME`, `MULTIPLAYER`, `CONTINUE`, `CREW / SUITS`, `MARS MAP`, `PHASE 01 SPEC`, `SETTINGS`.
- HUD: 산소·체온·수분·식량·건강·에너지·배터리, 현재 위치, 나침반, 팀원 4인 상태, 통신 상태, 챕터 목표, 상호작용 프롬프트.
- 모바일: 좌측 버추얼 조이스틱, 우측 드래그 시선, 엄지 버튼(JUMP·DRIVE·CAM·STORM·AUDIO), 안전영역(safe-area) 대응, 세로/가로 반응형.
- 접근성: 폰트 스케일 3단계, 색약 대비 모드, 모션 감소 옵션.

### 10.7 그래픽 & 사운드 파이프라인
- **재질**: PBR Metallic/Roughness. 모래(Regolith) 알베도·노멀·러프니스 2K(PC)/1K(모바일), 흰 장갑(클리어코트), 주름 관절(노멀 스트라이프), 골드 MLI(금속 1.0, 거칠기 0.25, 크링클 노멀), 바이저 유리(굴절/반사), 태양전지(금속 그리드).
- **하늘/대기**: 커스텀 Sky Shader — Rayleigh/Mie 근사로 낮 황토색, 일몰 청회색, 밤 별·포보스·데이모스. 태양 각지름 0.35°.
- **조명**: 주광 태양(방향광, 그림자 4 캐스케이드 PC / 1 캐스케이드 모바일), 하늘 GI(Trilight Ambient), 기지·로켓·비콘 발광.
- **파티클**: 부유 먼지(월드 공간), 폭풍 입자(개수·속도 가변), 로버 먼지 플룸, 드론 엔진 트레일.
- **오디오**: AudioMixer 그룹(Master / Ambient / SFX / UI / Music).
  - Mars wind: 핑크/브라운 노이즈 → 밴드패스 + 느린 LFO(0.05~0.2 Hz)로 '하울링', 얇은 대기 EQ(저역 차단, 2~4 kHz 강조).
  - 호흡: 저역통과 노이즈 + 4초 주기 인/호흡 엔벨로프.
  - 발걸음: 지면 재질별(모래/암반/금속) 필터드 노이즈 버스트, 보행 주기 동기.
  - 로버: 전기 모터 험(55~110 Hz) + 타이어 자갈 히스.
  - 기지 험: 40~80 Hz 드론 + 환풍.
  - 무전: Quindar 톤(2.5 kHz 초입 비프) + 노이즈 스태틱.
  - 경고: 먼지 폭풍 클락숀(2음 펄스).

### 10.8 성능 최적화
| 항목 | PC (High) | 모바일 (Medium/Low) |
|---|---|---|
| 렌더 해상도 | 100% (최대 1440p) | 0.75~1.0× 동적 스케일 |
| 텍스처 | 2K | 1K (스트리밍) |
| 그림자 | 4 캐스케이드, 4096 | 1 캐스케이드, 1024, 거리 40 m |
| 지형 LOD | 4단계, 반경 1.5 km | 3단계, 반경 600 m |
| 파티클 | 8,000 | 2,500 |
| 포스트 | SSAO, Bloom, ACES | Bloom(Low), ACES |
| 컬링 | GPU 인스턴싱(바위·풀잎) | 동일, 인스턴스 수 50% |
| 오브젝트 | 풀링(파티클·픽업·UI) | 동일 |
| 메모리 예산 | 4 GB | 1.5 GB |

- 목표: PC 1080p 60 fps(중급 GPU), 모바일 30 fps(3년 내 플래그십). `Profiler`·`Frame Debugger` 기준을 빌드 CI에서 기록.

---

## 11. 레퍼런스 이미지 매핑 (16장)

| # | 파일 | 레퍼런스 | 게임 내 반영 |
|---|---|---|---|
| 01 | `IMG_0030` | 흰색 장갑 EVA 하드슈트, 어두운 주름 관절, 허벅지·정강이·흉부 아머, 큰 투명 버블 헬멧 + 청/호박색 HUD, 먼지 얼룩 | 플레이어·크루의 기본 **EVA Armored Suit** 모델, 헬멧 내부 얼굴 + HUD 글로우 |
| 02 | `IMG_0029` | 흰/검 끈 장식 언더슈트, 흉부 제어박스, 호흡 튜브 | **Hab Undersuit** 모드(기지 내부/교대 슈트), 크루 뷰어 토글 |
| 03 | `IMG_0034` | 붉은기 있는 올림머리 여성, 파란 눈 | **Crew 1 · ENGINEER** 얼굴 텍스처 (`assets/crew/crew-1.jpg`) |
| 04 | `IMG_0033` | 갈색 긴 머리 여성, 회녹색 눈 | **Crew 2 · SCIENTIST** (`crew-2.jpg`) |
| 05 | `IMG_0032` | 갈색 머리 젊은 남성, 연한 파란 눈 | **Crew 3 · PILOT** (`crew-3.jpg`) |
| 06 | `IMG_0031` | 검은 웨이브 머리 남성, 초록 눈 | **Crew 4 · MEDIC** (`crew-4.jpg`) |
| 07 | `IMG_0021` | 1인칭 바이저 HUD, 육각 에어록 실내, 6륜 로버 주행, 4인 실루엣 | HUD 레이아웃, 로버 모델, 4인 협동 비전 |
| 08 | `IMG_0025` | NASA MOLA 지형도, 7개 지역 표 | `MARS MAP` 패널, 지역 데이터 |
| 09 | `IMG_0022` | CHAPTER 4·5, 엔딩 시스템 | 스토리 데이터·엔딩 분기 |
| 10 | `IMG_0023` | CHAPTER 1·2 | 스토리·퀘스트 |
| 11 | `IMG_0026` | 산소·식량·전력·탐사·통신 5개 생존 시스템 | Survival/Base/Vehicle/Comms 시스템 |
| 12 | `IMG_0042` | 흰/검 원추형 착륙선, 빨간 띠, 금색 MLI, 4개 착륙 다리, 사다리 | **Mars Lander** 3D 모델 (ARES-1 착륙장) |
| 13 | `IMG_0039` | 델타윙 정찰 드론/기체, 후방 쌍발 스러스터 | **Delta-Wing Recon Drone** (ARES-1 상공 선회) |
| 14 | `IMG_0038` | 궤도 통신/중계 위성 모듈, 쌍 태양전지판, 안테나 | **Orbital Relay** (통신 어레이·하늘 궤도 위성) |
| 15 | `IMG_0041` | 매트 다크 `AETHELRED` 발사체, 발사대 겐트리, 청백색 조명 | **AETHELRED Launch Vehicle + Gantry Pad** |
| 16 | `IMG_0040` | 흰/파랑 육각(팔각) 가압 복도, LED 스트립, 콘솔 | **ARES-1 Hex Corridor** — 실제로 걸어 들어갈 수 있음 |

---

## 12. PHASE 01에서 확정한 파일·경로·의존성

### 12.1 웹 버티컬 슬라이스 (이 저장소, 지금 실행 가능)
```
mars-signal/
├─ index.html                 # 단일 페이지 엔트리 (메뉴·HUD·패널·터치 UI)
├─ styles.css                 # SCI-FI HUD 및 반응형 스타일 (가로모드 844×390 대응)
├─ manifest.json              # PWA 매니페스트 (orientation: any · fullscreen)
├─ vendor/three.module.min.js # Three.js r160 로컬 번들 (외부 CDN 불필요)
├─ js/
│  ├─ data.js                 # 크루·지역·챕터·스펙 메타 데이터
│  ├─ textures.js             # 프로시저럴 PBR 텍스처(사구/자갈/현무암 지층·헐·금박 MLI·데칼·콘크리트·디스플레이)
│  ├─ terrain.js              # 다중 스케일 블렌딩 지형 셰이더·하늘·대기 원근·포보스/데이모스·바위·먼지
│  ├─ models.js               # 기지·복도·착륙선·로켓·로버·태양광·안테나·드론·위성 (하드서페이스 v2)
│  ├─ crew.js                 # 16관절 우주복 리그 + 절차적 애니메이션 + 크루 뷰어 씬
│  ├─ fx.js                   # 그을림 데칼·발자국/타이어 트레일·먼지 퍼프 파티클
│  ├─ merge.js                # 정적 지오메트리 머지 (드로우콜 절감)
│  ├─ audio.js                # Web Audio 절차적 화성 사운드스케이프
│  ├─ ui.js                   # 메뉴/HUD/패널/지도/스펙 뷰어/터치 버튼
│  └─ main.js                 # 부트스트랩·게임 루프·물리·상호작용·이벤트·루프
├─ assets/crew/crew-1..4.jpg  # 얼굴 포트레이트 (IMG_0031–0034 크롭·그레이딩)
├─ assets/refs/ref-01..16.jpg # 레퍼런스 보드 썸네일
└─ docs/PHASE-01-SPEC.md      # 이 문서
```
- 의존성: **Three.js r160 단일 ES 모듈**(로컬 번들). 빌드 도구·npm 불필요. 정적 호스팅(GitHub Pages)에서 그대로 동작.
- 실행: 아무 정적 서버(`python3 -m http.server`) 또는 배포 URL.

### 12.2 Unity 프로젝트 의존성 (`Packages/manifest.json` 요약)
```json
{
  "com.unity.render-pipelines.universal": "17.0.3",
  "com.unity.netcode.gameobjects": "2.1.1",
  "com.unity.services.relay": "1.1.1",
  "com.unity.services.lobby": "1.2.1",
  "com.unity.inputsystem": "1.8.2",
  "com.unity.cinemachine": "3.1.1",
  "com.unity.addressables": "2.2.2",
  "com.unity.postprocessing": "3.4.0",
  "com.unity.textmeshpro": "3.2.0-pre.10",
  "com.unity.nuget.newtonsoft-json": "3.2.1"
}
```
- 설정 순서: Unity Hub → Unity 6 (6000.0 LTS) 설치 → URP 템플릿으로 프로젝트 생성 → 위 패키지 설치 → `_Project` 스크립트/에셋 복사 → URP 에셋(Desktop High / Mobile Medium) 할당 → Input Actions 임포트 → UGS 프로젝트 ID 연결(Relay/Lobby) → 씬 빌드.

---

## 13. PHASE 01~10 로드맵과 Exit Criteria

| Phase | 이름 | 주요 작업 | 완료(Exit) 기준 — 검증 방법 |
|---|---|---|---|
| **01** | 게임 설계 | 본 문서, 12모듈, 네트워크·데이터 스키마, 레퍼런스 매핑, 웹 버티컬 슬라이스 | ① 문서 16개 섹션 완비 ② 웹 슬라이스가 데스크톱·모바일에서 콘솔 오류 0으로 플레이 ③ 5종 스크린샷 캡처 |
| **02** | 프로젝트·환경 구축 | Unity 6 URP 프로젝트, 패키지, asmdef, CI, Addressables, UGS 연결 | ① 빈 씬 Win/Android/iOS 빌드 성공 ② 프레임 60fps/30fps 베이스라인 기록 ③ 모듈 참조 규칙 위반 0 |
| **03** | 화성 지형·환경 | 타일 스트리밍, LOD, PBR 모래, 하늘/일몰, 포보스·데이모스, 먼지 폭풍, Sol 시계 | ① 1.5 km 이동 시 히치 없음(프레임 99p < 33 ms) ② 폭풍 시 시야·발전량 수치 변화 확인 ③ 메모리 ≤ 1.5 GB(모바일) |
| **04** | 플레이어·우주복 | 1·3인칭, 3.71 중력, 슈트 2종, 얼굴 4종, 애니메이션, 헬멧 HUD | ① 점프 높이 ≈ 0.9 m 측정 ② 두 슈트 전환·4크루 외형 확인 ③ 상호작용 3종 동작 |
| **05** | 생존 시스템 | 7종 수치, 실내/실외 구역, 사망·부활, HUD 연동 | ① 시뮬레이션 30분 자동 테스트 통과(수치 표와 일치) ② 실내 산소 회복 확인 |
| **06** | 기지 건설 | 모듈 9종, 전력망, 청사진 배치, 서버 검증 | ① 9종 건설·전력 배분 단위 테스트 ② 멀티 2인 동시 건설 동기화 확인 |
| **07** | 멀티플레이 | Relay/Lobby, 방 코드·초대·준비, 4인 동기화, 재접속 | ① 4클라이언트 30분 세션 오류 0 ② 재접속 3회 성공 ③ 위치·기지·인벤토리 일치 |
| **08** | 탐사·스토리 | 로버·드론·로봇, 샘플 7종 분석, 5챕터, 엔딩 4종 | ① 5챕터 완주(스피드런 스크립트) ② 엔딩 플래그 4조합 분기 확인 |
| **09** | 최적화·버그 수정 | 프로파일링, LOD·컬링·풀링, 메모리, QA | ① 목표 fps 달성(PC 60/모바일 30) ② 크래시 0 (10시간 소크) |
| **10** | 출시 준비 | 스토어 자산, 빌드 서명, 개인정보·등급, 릴리스 노트 | ① 스토어 제출 빌드 3종 서명 ② 심사 체크리스트 100% |

### 13.1 주요 리스크와 완화
| 리스크 | 영향 | 완화 |
|---|---|---|
| 호스트 이탈 | 세션 중단 | 호스트 마이그레이션은 범위 외 → 30초 자동 재접속 유예, 세션 재생성 코드 제안 |
| 모바일 발열 | fps 저하 | 품질 프리셋 Low 자동 선택, 그림자 1캐스케이드, 파티클 50% |
| 지형 스트리밍 히치 | 프레임 드랍 | 비동기 로딩 + 타일 풀 + 예산 기반(프레임당 1타일) |
| 콘텐츠 분량(5챕터) | 일정 초과 | 데이터 주도 퀘스트 + 모듈 재사용, 챕터별 수직 슬라이스 우선 완성 |
| 지형 위 로버 물리 | 전복·끼임 | 단순화된 레이캐스트 현가 + 자동 복귀(뒤집힘 시) |

---

## 14. 웹 버티컬 슬라이스 구현 범위 vs 설계 범위

| 기능 | 웹 슬라이스 (지금 실행됨) | Unity 정식 빌드 (설계) |
|---|---|---|
| 3D 화성 지형 | 프로시저럴 380 m 플레이 영역 + 계단식 지층 메사·원거리 산맥, **사구/자갈/현무암 3종 PBR을 다중 스케일 블렌딩하는 커스텀 셰이더**(타일링 제거), 바위 인스턴싱, 분사 그을림·발자국·타이어 자국 데칼, 대기 원근 | 16 km 타일 스트리밍 + MOLA 기반 |
| 하늘/대기 | 커스텀 셰이더(황금시간 버터스카치 낮·푸른 산란 띠·별·2/3 크기 태양·Mie 헤일로), 포보스·데이모스, 먼지 입자, 거리 기반 대기 헤이즈 | URP Sky + Volumetric Fog |
| 먼지 폭풍 | 토글 시 안개·하늘·태양광·풍속·클락숀 변화 (실제 동작) | Sol 단위 날씨 시스템 |
| ARES-1 기지 | 돔(리브·창문·라디에이터) + **걸어 들어갈 수 있는 팔각 복도 내부**(패널·콘솔 디스플레이·해치·O₂ 배관·게이지·LED), 콘크리트 패드 | 확장 가능 모듈 9종 건설 |
| 착륙선 · AETHELRED 로켓+겐트리 | Lathe 선체·리벳/스텐실 데칼(`ARES-1`)·구겨진 금박 MLI·해치·RCS·유압 4족 다리·사다리 / 다단 로켓·그리드 핀·엔진 5기·LOX 백연·X브레이스 트러스 겐트리·스윙 암·투광등 (실제 동작) | 동일 모델 고해상 에셋 |
| 로버 | **실제 탑승·운전**(E/USE), 6륜 트레드 휠, 로커-보기 암+쇼크업소버, 유리 콕핏(계기판 발광), 롤케이지·솔라 루프·로봇 암, 헤드라이트, 먼지·타이어 자국, 현가 기울기, 배터리 | 4착석 네트워크 로버 |
| 드론/위성/안테나 | 델타윙 드론 선회 + 엔진 글로우, 궤도 위성(솔라 윙·디시·금박 버스), 통신 안테나 | 동일 + 정찰 스캔 기능 |
| 크루 4인 | 4종 얼굴 텍스처가 헬멧 안에 매핑, EVA/Hab 슈트 토글, **16관절 리그의 Idle/Walk/Sprint/Crouch/Jump/Air/Land 절차적 애니메이션 + 발걸음 동기화 먼지·발자국·발소리**, 3D 크루 뷰어(헬멧 줌), AI 동료 3명 배치·순찰. ※ 역할 패시브 수치는 카드 표시용이며 웹 빌드의 수치 보정에는 미적용 | 동일 + 4인 온라인 + 역할 패시브 서버 검증 |
| 조작 | WASD·시프트 달리기·스페이스 점프·C 앉기·E 상호작용·V 시점 전환·마우스 드래그/포인터락, 모바일 조이스틱·드래그 시점·터치 버튼(JUMP/RUN/USE/CAM/STORM/가로), **가로모드 슬림 HUD + 풀스크린/가로 방향 잠금 시도** | Input System 동일 |
| 중력 | **3.71 m/s²** 실제 적용 | 동일 |
| 생존 HUD | O₂·체온·수분·식량·건강·배터리·태양광 W·나침반·Sol 시계·4인 스쿼드·목표 (실시간 시뮬레이션) | 서버 권한 동일 수치 |
| 사운드 | Web Audio 절차 생성: 바람(하울링), 호흡, 발걸음, 로버 험·자갈, 기지 험, 무전 비프, 폭풍 클락숀 (실제 동작) | WAV/믹서 기반 동일 사운드 |
| 미션(Chapter 1) | 토양 샘플 3개 채집 → 통신 비컨 작동 → 로버로 착륙선 도착 (실제 클리어 가능) | 5챕터 + 엔딩 4종 |
| **온라인 4인 멀티플레이** | ❌ **미구현** — 대신 ARES-1 주변에 AI 동료 3명이 역할 라벨과 함께 배치·순찰 | ✅ NGO + Relay 설계 완료 (Phase 07) |
| 기지 건설·연구 트리·제작 | ❌ 미구현 (설계만) | ✅ Phase 06/08 |
| 저장/불러오기 | localStorage에 설정·크루 선택·챕터 1 진행도 저장(계속하기) | SaveEnvelope + 서버 저장 |
| 플랫폼 네이티브 앱 | ❌ 웹 브라우저(PC/iPad/iPhone)에서 실행 | Windows/Android/iOS 빌드 |

---

## 15. 웹 슬라이스 품질 검증 체크리스트
- [x] Chromium(SwiftShader WebGL)에서 콘솔 오류 0 · 페이지 오류 0 · 요청 실패 0 (v2 검증: 8개 세션 모두 0)
- [x] 1440×900 데스크톱 / 390×844 세로모드 / **844×390 가로모드** 레이아웃 오버플로 0 · HUD 겹침 0 · 가로 중앙 시야 100% 확보
- [x] 메뉴 → 크루 선택 → 게임 시작 → 샘플 3개 → 비컨 → 로버 탑승 → 착륙선 도착 → 챕터 완료 배너 흐름 동작
- [x] 애니메이션 상태 전환(Idle→Walk→Sprint→Crouch→Jump→Land→Idle) · 발자국/먼지 이벤트 동작
- [x] 가로모드 터치 조작(조이스틱 · RUN 홀드 달리기 · JUMP · USE · STORM · 가로/전체화면 토스트) 동작
- [x] 스크린샷 저장(`downloads/mars-signal-v2-{landscape,world,lander,rocket,walk,crew,rover,portrait}.png`)
- [x] GitHub Pages `status: built`, 배포 URL HTTP 200
- [x] 모든 레퍼런스 16장 `assets/refs/` 로드 성공(깨진 이미지 0)

> 참고: 헤드리스 SwiftShader 소프트웨어 렌더러에서는 한 페이지를 약 80초 이상 계속 렌더하면 GPU 프로세스가 컨텍스트를 재시작하는 환경 특성이 있어(v1도 동일), 자동 검증은 페이지 그룹마다 새 브라우저 프로세스로 실행하고 컨텍스트 복구 핸들러(`webglcontextrestored`)를 유지했다. 실기기 GPU에서는 해당되지 않는다.

---

## 16. 다음 단계 (이 문서 승인 후)
1. **PHASE 02 착수**: Unity 6 프로젝트 뼈대 생성 + 패키지/asmdef/URP 프리셋 + 빈 월드 빌드 3종.
2. 웹 슬라이스에서 검증된 수치(중력·점프·생존 감소율·사운드 레시피·색감)를 Unity `SciConstants`·URP 프로파일 초기값으로 이식.
3. 크루 얼굴 텍스처(512×512)와 레퍼런스 보드를 Unity 아트 파이프라인 소스로 그대로 사용.

— **END OF PHASE 01 SPEC v1.1 (웹 슬라이스 v2 반영)**
