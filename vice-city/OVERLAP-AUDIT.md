# VANTA v2.7 · NOVA CITY Layout & Overlap Audit (v2.0 layout, re-verified in v2.5 / v2.6 / v2.7)

Deterministic layout audit (`auditLayout()` in `js/layout.js`) runs in the browser on every boot and is exposed at `window.__vice.audit`. Final machine-readable QA copy: `work/vanta_v27_qa.json` (key `audit`; v2.7 전용 검증은 `work/vanta_v27_test.json`). v2.7의 HDRI 스카이 돔·평면반사 오버레이·갓레이·볼류메트릭 빔은 모두 렌더 전용 시각 레이어(콜라이더 추가 0)여서 레이아웃·충돌 검사는 v2.0과 동일하게 **0 overlaps / 542,086 checks / 1,009 colliders**로 재검증되었습니다. 레이아웃·콜라이더 수는 v2.5와 동일하며, v2.6 에서는 소품을 파괴할 때만 런타임에 해당 소품 콜라이더 1개가 제거됩니다(초기 감사 1,009 그대로).

## Result — PASSED (0 overlaps)

| Check | Value |
|---|---|
| Passed | **true** |
| Overlaps | **0** |
| Collider count | **1,009** (기존 v1.2 961 + DOWNTOWN DISTRICT 48) |
| Collider-collider pairs checked | **508,536** |
| Vehicle spawn count | 23 |
| Spawn vs collider checks | **23,207** |
| Mission zone vs collider checks | **10,090** |
| **Total checks** | **542,086** |
| Buildings (legacy + downtown) | **146** = 117 legacy + 29 downtown towers |
| Downtown towers | **29** (`glass` / `curved` / `stepped` / `residential`) |
| Downtown colliders | **48** (towers 29 + park trees/pond/gazebo + parking + park objects) |
| Street prop pack entries | **704** = 667 prop colliders (660 street props + 7 cast NPCs) + 37 flat non-colliding decals |
| Pedestrian paths | **40** legacy paths (36 sidewalk loops + 4 boardwalk strollers) + 4 downtown block loops in NPC AI pool |
| Min pedestrian path clearance | **0.394 m** (`ped-city-0` vs streetlight `light-0-0-n`) |

## DOWNTOWN DISTRICT Expansion
- New bounds: `x 192.6 ~ 334`, `z -144 ~ +144` (`js/downtown_data.js`), slab height `0.15`.
- 29 towers split across 4 blocks: `downtown-commercial-nw`, `downtown-commercial-ne`, `downtown-residential-sw`, `downtown-residential-se` (zones: `commercial`, `residential`, plus `mixed` tower data).
- `VANTA CENTRAL PARK` (x 226, z 100; pond r 7.2, gazebo r 3.4, 16 trees, 4 benches), `NOVA MULTI-LEVEL PARKING` (x 299, z 92; hw 12, hd 16, 4 levels), `VANTA BOULEVARD` (z 0), `PARK AVENUE` (x 262), `plaza` (262, 0).
- All downtown towers, park objects, parking structure and colliders are included in `auditLayout()` via `layout.downtown`; the result remains **0 overlaps** across all 542,086 checks.

## Notes
- v1.2 base layout (beach, boardwalk, skyline, 14 landmarks, street prop pack, 7 cast NPCs, 8 vehicle display lot) is preserved unchanged; the east boundary wall at `x=192.4` was removed to open the boulevard into DOWNTOWN DISTRICT.
- Landmark interaction spots remain clear of colliders; v2 mission collectibles were moved to landmark front spots (bank, hospital, office tower, store, restaurant) so they are physically reachable on foot.
- `work/vanta_v2_qa.json` `audit` includes `passed: true`, `overlapCount: 0`, `totalChecks: 542086`, `colliderCount: 1009`, `downtownTowers: 29`, `downtownColliders: 48`.
