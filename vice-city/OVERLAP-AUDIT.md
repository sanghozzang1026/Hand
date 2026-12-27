# SUNSET VICE · Layout & Overlap Audit (v1.2)

Deterministic layout audit (`auditLayout()` in `js/layout.js`) runs in the browser on every boot and is exposed at `window.__vice.audit`. Machine-readable copy: `work/vice_overlap_audit.json` (from the final QA run `work/vice_final_qa.json`).

## Result — PASSED (0 overlaps)

| Check | Value |
|---|---|
| Passed | **true** |
| Overlaps | **0** |
| Collider count | **961** (buildings 115 + garage 1 + streetlights 120 + boardwalk lamps 10 + palms 26 + benches 14 + lifeguards 4 + pier 3 + **667 prop colliders** [660 street props + 7 cast NPCs]) |
| Collider-collider pairs checked | **461,280** |
| Vehicle spawn count (player OBB + 22 vehicle OBBs) | 23 |
| Spawn vs collider checks | **22,103** |
| Mission zone vs collider checks | **9,610** |
| **Total checks** | **493,246** |
| Pedestrian paths | **40** (36 sidewalk loops + 4 boardwalk strollers) |
| Min pedestrian path clearance | **0.394 m** (`ped-city-0` vs streetlight `light-0-0-n`) |
| Street prop pack entries | **704** = 660 street-prop colliders + 7 cast-NPC colliders + 36 manhole road decals + 1 beach auto-lot pad decal (decals are flat, non-colliding) |
| Prop types | traffic_light 30, street_sign 15, hydrant 76, mailbox 39, classic_lamp 40, modern_lamp 23, trash_wheel 53, trash_round 34, bollard 34, phone_booth 30, dumpster 19, utility_box 14, city_bench 39, bike_rack 32, cone 30, drum 14, sign_speed 45, sign_stop 38, sign_dne 25, sign_oneway 29, barricade 1, manhole 36, beach_lot 1, cast_npc 7 |

Street props (signals, lamps, hydrants, signs, mailboxes, phone booths, newspaper boxes, benches, bike racks, trash bins, dumpsters, barriers, cones, bollards, utility boxes, drums) and all **7 VANTA cast NPCs** are placed by `generateProps()` in `js/props.js` **after** the base city, validated against every existing collider, vehicle spawn, mission zone and pedestrian path sample (with clearance margin), and then re-verified by `auditLayout()` together with the whole city.

Landmark photo facades are mounted flush on existing building walls (no new colliders) and their 14 pedestrian interaction spots were checked for clearance — minimum 1.21 m from any collider (worst: `hospital`).
