<div align="center">

<img src=".github/assets/social-banner.png" width="100%" alt="ELITESTARLOG Social Banner" />

# ELITESTARLOG

**A complete, modern Elite Dangerous Logbook & Galactic Compendium built with Tauri v2, Rust, SQLite (WAL), and Mantine UI.**

[![CI](https://img.shields.io/github/actions/workflow/status/goover-dev/ELITESTARLOG/ci.yml?label=CI)](https://github.com/goover-dev/ELITESTARLOG/actions)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Support](https://img.shields.io/badge/Support-Ko--fi-ff69b4.svg)](https://donate.goover.dev)

</div>

---

## Why I Built ELITESTARLOG

Existing Elite Dangerous desktop companions are feature-rich, but often suffer from legacy WinForms theming, cluttered multi-level tab hierarchies, and high memory footprints. I built **ELITESTARLOG** from the ground up with a focus on speed, readability, and clean semantic theming:

- **Native Rust Core + SQLite (WAL):** Parses Elite Dangerous `Journal.*.log`, `Status.json`, and `NavRoute.json` incrementally in milliseconds with minimal background RAM usage.
- **Clarity-First Cockpit & History:** Clean 6-section sidebar, live telemetry (Pips, Fuel, Cargo, Ship Flags, Active Route), virtualized Travel History table, slide-over JSON inspector, and `Ctrl+K` Command Palette.
- **Exploration, 2D System Map & Exobiology Workspace:** Interactive visual 2D System Map (stars, planets, nested moons, rings, landable crescents, bio/geo badges & click-to-inspect details), sortable TanStack Table of scanned system bodies, high-value highlights (ELW, WW, AW, Terraformables), FSS/DSS mapping progress, Odyssey cartographic payout estimator, and 3-sample Exobiology tracker.
- **Statistics, Combat Log & Community Goals:** Interactive Recharts analytics (Daily Jumps & Scans, Credits Flow, Income by Activity), lifetime Frontier `Statistics` breakdown, Combat Kill/Bounty analytics by ship class, and live Community Goals tracker.
- **Galaxy Map, Expeditions & Captain's Log:** Hardware-accelerated Three.js 3D Galaxy Map & 2D sector projection of your travel path, custom multi-waypoint expeditions with 1-click system copy, personal Captain's Log diary, System/Surface Bookmarks, rare-body discovery highlights, and native Rust BMP → PNG screenshot converter.
- **Fleet, Materials & Engineering:** Ship hangar with slide-over module/engineering loadout drawer, sortable Raw/Manufactured/Encoded/Odyssey material inventory, engineer unlock progress, and interactive shopping list synced against live stock.
- **Engineering Blueprints, Synthesis, Station & Mining:** Live-checked ship & Odyssey blueprint recipes with 1-click Shopping List pinning, Synthesis craft counts, official Material Trader calculator, live docked Station Market/Outfitting/Shipyard reader, and Mining Prospector & Refined tons log.
- **Overlays, Voice, Web Companion & Tools:** Transparent click-through Tauri v2 HUD overlay, local TTS voice callouts, opt-in token-protected local Web/Tablet companion dashboard, Elite `.binds` XML keybindings reference viewer, and 1-click CSV/JSON exports.
- **Intel, Route Scout, BGS, Surface Bio Spacing & EDData:** Live EDSM Route Scout (flags unexplored first-discovery systems along your `NavRoute.json`), auto-copy next route hop, Daily BGS Tick Tally with 1-click Discord Markdown report, planetary Surface Compass & Exobiology clonal sample distance tracker, live `api.eddata.app` Trade Loops & GalNet News, native opt-in Discord Rich Presence, and GitHub Release update checker.
- **Operations & Command:** Active/completed missions with Massacre stack calculator, full financial ledger with income/expense flow, Fleet Carrier telemetry & tritium tracker, System Colonisation construction depots, Powerplay 2.0 & faction reputation, and Odyssey suits/weapons gear overview.
- **Sync & Community APIs (EDDN, EDSM, Inara, EDData & Full Spansh Suite):** Live sanitized EDDN journal uploads with SHA-256 anonymized uploader IDs, EDSM commander verification & galaxy system lookup, automatic rate-limited Inara API v1 commander sync, EDData v2 live news & trade loops, full **Spansh Route Suite** (Neutron Highway, Road to Riches, Exobiology Mastery, Fleet Carrier Tritium Planner), OS Credential Manager secret storage, and live sync activity log.
- **Proactive Voice Assistant (Edge Neural + Gemini TTS):** Free Microsoft Edge Online (Natural) neural voices plus optional BYOK Google Gemini TTS with per-event live cockpit callouts (Jumps, Docking, High-Value Scans, Low Fuel, Overheating, Interdictions) configured cleanly in **Settings → Voice & TTS**.
- **Cockpit Terminal Theme Engine & True UI Scaling:** Authentic **Jura** cockpit typography on deep obsidian with live RGB **Primary & Secondary Color Pickers**, **Dark Contrast Modifiers (`1–255`)**, 6 quick cockpit presets (*Elite Classic Orange*, *Imperial Ice Cyan*, *Federal Tactical Blue*, *Alliance Phosphor*, *Crimson Combat HUD*, *Deep Space Violet*), optional **CRT Scanlines & Chromatic Text Glow FX**, and smooth `85%–130%` UI scaling.
- **Security by Design:** Zero open HTTP ports by default, strict Tauri v2 CSP, parameterized SQLite queries, and safe external link handling.

## Development

```powershell
# Install frontend dependencies
npm install

# Run desktop app in development mode
npm run tauri:dev

# Run Rust unit tests
cd src-tauri && cargo test

# Build production installer
npm run tauri:build
```

## Documentation & Credits

- See [CHANGELOG.md](CHANGELOG.md) for release notes.
- See [CONTRIBUTORS.md](CONTRIBUTORS.md) for contributors.
- Support my solo open-source work at [donate.goover.dev](https://donate.goover.dev).

*ELITESTARLOG is not affiliated with or endorsed by Frontier Developments plc.*
