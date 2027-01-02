# Step 10 street-light & bench assets — credits

Original CC0 PBR `.glb` models (Mint, CC0 1.0) received for Step 10 and stored in `assets/`:

| Output (public/assets) | Source (assets) | Original | Optimised |
| --- | --- | --- | --- |
| `streetlights/double-arm-street-lamp.glb` | `assets/streetlights/double-arm-street-lamp.glb` | 19,954 tris · 2048² PBR · 1,369 KB | 1,667 tris · 512² JPEG · 91 KB |
| `streetlights/modern-led-street-light.glb` | `assets/streetlights/modern-led-street-light.glb` | 19,498 tris · 2048² PBR · 1,233 KB | 1,401 tris · 512² JPEG · 85 KB |
| `streetlights/victorian-street-lamp.glb` | `assets/streetlights/victorian-street-lamp.glb` | 18,974 tris · 2048² PBR · 1,865 KB | 1,816 tris · 512² JPEG · 123 KB |
| `streetlights/cast-iron-street-lamp.glb` | `assets/streetlights/cast-iron-street-lamp.glb` | 19,481 tris · 1024² PBR · 630 KB | 1,643 tris · 512² JPEG · 124 KB |
| `props/slatted-park-bench.glb` | `assets/props/slatted-park-bench.glb` | 18,690 tris · 2048² PBR · 1,989 KB | 2,708 tris · 512² JPEG · 158 KB |

Regenerate with `node scripts/optimize_step10_assets.mjs` (meshoptimizer `simplifySloppy` + Pillow 512 px JPEG q85).

Reference data: NYC Open Data — `2bsr-c6qq` (Manhattan POLES 4,841 · STREET FURNITURE 10,207) & `gkb8-hn5i` (Manhattan bus stops 2,379 · bench 304) — cached to `public/data/nyc_open_data_ref.json` by `python3 scripts/fetch_nyc_open_data.py`.
Map data: © OpenStreetMap contributors (ODbL).
