# SUNSET VICE · VANTA — 3D Open-World City (v1.2)

Miami / LA sunset beach + downtown skyline open-world driving game. Pure HTML/CSS/JS with vendored Three.js r160 — no build step, served as static files from GitHub Pages.

Live: https://sanghozzang1026.github.io/Hand/vice-city/

## Features (v1.2)
- **VANTA intro splash** (2.2 s full-screen logo zoom/fade, tap/click/key to skip) + title VANTA watermark, watermark-free logo assets (`assets/vanta-logo*.png`, `assets/vanta-emblem*.png`).
- **Player characters — `1. 여자` (default) / `2. 남자`** toggled on the title screen and in `≡ 메뉴`: live 3D swap in title view, character viewer, and gameplay. Female: wolf-cut, charcoal leather bomber, crop tank, double belts, distressed cargo, combat boots. Male: MA-1 bomber, heather hoodie, washed black denim, off-white low-tops, wristwatch.
- **VANTA 7-cast** (`assets/vanta-cast-poster.jpg` with the yellow `R*` mark removed; portraits in `assets/cast/`): Daniel "Danny" Miller, Sophia Martinez, Bradley Harris, Victor Moretti, Emma Wilson, Officer Ryan Davis, Lucas Taylor.
  - All 7 are **real 3D NPCs in the city** (outfits/hair/accessories + colliders + floating name/role labels + proximity dialogue toasts): Danny at the race marker corner, Sophia at the recovery marker corner, Bradley by the garage muscle car, Victor at the downtown survive(★3) corner, Emma on the beach boardwalk, Officer Ryan at the (60,-30) intersection, Lucas at SUNSET GARAGE entrance (approaching opens the garage/paint menu).
  - Dialogue toast cards (portrait + name + role + quote, ~3.2 s auto-fade) triggered by missions, wanted stars (Ryan), garage/shop open (Lucas), pedestrian proximity (Emma), race collisions/fail (Bradley), mission starts/clears (Danny / Sophia / Victor).
  - `≡ 메뉴 → 👥 인물` tab with poster + 7 character cards.
- **Street citizens — 40 styled pedestrians** (LOW 16 / MEDIUM 24 / HIGH 32 / ULTRA 40 active): 16 outfit variants (hoodies, graphic tees, crop tops, varsity & leather jackets, shirts, shorts/denim/cargo, caps, sunglasses), varied hair/skin; limb-swing walk cycle, corner turns, sideways dodge/sprint when a fast car approaches, hits raise wanted ★.
- **8-vehicle full lineup — all drivable**: SEDAN, SUV, PICKUP, VAN, POLICE, TAXI, MOTORCYCLE (2-wheel bike: banks into turns + seated rider pose), SUPERCAR. Displayed in a row at **VICE BEACH AUTO LOT** (sand lot x=-246, bay markings) and enterable; AI traffic mixes the lineup; garage `≡ 메뉴 → 🔧 차고` has an 8-vehicle picker + summon ($300) and SUPER CAR paint ($250).
- **Street prop pack** (`js/props.js`, merged static geometry, ~50–60 draw calls saved as 7 buckets): cantilever traffic signals (cycling red/green/yellow), classic lamps with banners/planters, modern LED lamps, hydrants (red/yellow), STOP / ONE WAY / SPEED LIMIT 25·50 / DO NOT ENTER / green street-name blades, blue US mailboxes, PUBLIC PHONE booths, newspaper vending boxes, benches, bike racks, wheeled & round trash bins, dumpsters, striped concrete barricades, cones, red/white bollards, manholes, green utility boxes, oil drums.
- **14 modern glass-architecture landmarks** (`assets/locations/01-apartment.jpg` … `14-hotel.jpg`, 900 px JPEG q84): apartment, villa, 24/7 convenience (exterior + interior toggle), restaurant, gas station, VCPD police station, hospital, bank, custom auto shop (opens garage), parking garage, office tower, subway station, hotel. Each is mounted as a lit photo facade with concrete/glass frame + sign plaque on a city building; approaching shows `E 입장/보기 · <place>` and opens a photo modal card (with cast quotes & garage shortcut). `≡ 메뉴 → 📍 장소` tab offers thumbnail gallery + **빠른 이동** teleport.
- **Missions** (3): Checkpoint Race (Danny), Police Chase Survive ★3 (Victor), Sports Car Recovery (Sophia). Wanted ★1–5 police pursuit with BILLBOARD-style red/blue lightbars; evade bonus.
- **HUD / controls / mobile**: minimal HUD, wanted stars, minimap, speedometer, nitro, touch joystick/buttons, **force-landscape** software rotation (390×844 → 844×390 buffer), quality presets LOW–ULTRA.
- **Layout audit**: 493,246 checks, **0 overlaps**, 40 pedestrian paths min clearance 0.39 m — see `OVERLAP-AUDIT.md`.

## Run locally
Serve the repository root with any static server and open `/vice-city/`:
`python3 -m http.server 8080` → http://localhost:8080/vice-city/

Debug hooks: `window.__vice.debug` (snapshot, audit, simulate, teleportCar/Player, startMission, setCharacter, npcLineup, vehiclesLineup, placesInfo, travelPlace …).

## Credits
- Three.js r160 (MIT) — vendored in `vendor/three.module.min.js`.
- VANTA studio logo & cast poster — supplied design assets (watermark / studio mark removed for the game build).
- Architecture imagery — supplied 14-image modern glass set, resized/optimized for the web.
