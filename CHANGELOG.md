# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- **Clean Obsidian Carbon UI & 3×2 Bento Dashboard:** Upgraded default surface aesthetic to razor-sharp matte carbon charcoal (`#0D0E11` canvas, `#16181D` cards, `#111317` sidebar) with Elite Amber (`#F59E0B`) accents, minimal top status bar (live Credits & Online/Offline pills), CMDR sidebar footer, 3×2 Bento Dashboard (Commander, Ship, Location with Sol distance, Totals, Route, Recent Activity), and First-Run Welcome Onboarding Modal — while keeping the full Retro Cockpit Terminal RGB/Contrast/CRT mode toggleable in Settings.
- **Cockpit Terminal Theme Engine:** Replaced static themes with a full dynamic RGB cockpit terminal theme engine featuring the **Jura** variable font, live **Primary & Secondary Color Pickers**, **Dark Contrast Modifier sliders (`1–255`)**, 6 cockpit presets (*Elite Classic Orange* `#FA9600`/`#14F5FF` default), toggleable **CRT Scanlines/Vignette** and **Chromatic Text Glow** FX, glowing scrollbars, and live preview controls.

### Added
- Initial Phase 1 (MVP) desktop application built with Tauri v2, Rust, SQLite (WAL), React 19, Vite, and Mantine v9.
- Incremental streaming parser for Elite Dangerous `Journal.*.log` files, real-time `Status.json` telemetry decoder, `NavRoute.json` route parser, and live filesystem watcher (`notify`).
- **Cockpit Dashboard:** Live commander location, ship & credits card, real-time ship telemetry flags, Pips, fuel, cargo, commander ranks, active route with KGBFOAM scoopable indicators, and live event stream.
- **Travel History & Journal:** Virtualized high-speed event table with debounced full-text search, category filter chips, pagination, and slide-over event detail & raw JSON drawer.
- **Overlays, Voice, Web Companion & Tools (Phase 8):** Modular Rust `tools.rs` engine — native Tauri v2 transparent click-through HUD overlay (`HudOverlayView.tsx`), local TTS voice alerts, opt-in token-authenticated Web/Tablet Companion server (`127.0.0.1`/LAN `:41880`), Elite `.binds` XML keybindings parser, RFC-4180 CSV & JSON data exporter (`history`, `exploration`, `ledger`, `fleet`), and `ToolsPage.tsx` workspace.
- **Engineering Blueprints, Synthesis, Material Trader, Station Intel & Mining (Phase 7):** Modular Rust `crafting.rs` engine — live-stock Ship & Odyssey engineering blueprints with 1-click Shopping List pinning, Synthesis craft calculator, official Material Trader ratio calculator, live docked `Market.json`/`Outfitting.json`/`Shipyard.json` reader, `ProspectedAsteroid` & `MiningRefined` SQLite tables, and `CraftingPage.tsx` workspace.
- **Galaxy Map, Expeditions, Captain's Log & Screenshots (Phase 6):** Modular Rust `galaxy.rs` engine (`visited_systems`, `bookmarks`, `captains_log`, `expeditions`, rare-body discovery highlights, path-safe `image`-crate BMP → PNG screenshot converter); hardware-accelerated Three.js 3D Galaxy Map (`GalaxyMap3D.tsx`), 2D galactic X/Z map, multi-waypoint Expedition tracker, personal diary, surface bookmarks, and dedicated `GalaxyPage.tsx` workspace.
- **Operations & Command Workspace (Phase 5):** Modular Rust `operations.rs` engine & SQLite tables (`missions`, `ledger_entries`, `carrier_state`, `colonisation_sites`, `factions_state`, `powerplay_state`, `suits_weapons`); full UI (`OperationsPage.tsx`) with Massacre stack calculator, financial ledger, Fleet Carrier telemetry, System Colonisation depot progress, Powerplay 2.0 & faction reputation, and Odyssey suits/weapons overview.
- **8-Theme Studio Expansion:** Added *Holo Bridge Console* (deep void obsidian, gunmetal panels & cerulean telemetry) and *Orbital Telemetry* (phosphor-green deep-space exploration deck) themes.
- **Sync & Community APIs Workspace (Phase 4):** Native Rust `sync.rs` integration for **EDDN** (schema-sanitized live uploads, optional SHA-256 uploader anonymization & `/test` schema mode), **EDSM** (API connection test & full galaxy system lookup), **Inara** (API v1 credential test & commander credits/location sync), and **Spansh** (interactive Neutron Highway route plotter with one-click system copy); OS Credential Manager (`keyring`) secret storage, SQLite `sync_log` activity table, and dedicated `SyncPage.tsx` workspace.
- **Fleet, Materials & Engineering Workspace (Phase 3):** SQLite tables & journal parsers for `ships` (`Loadout`, `StoredShips`), `materials` (`Materials`, `ShipLocker`, `MaterialCollected`, `MaterialDiscarded`), `engineers` (`EngineerProgress`), and `shopping_list`; Ship Hangar with module/engineering loadout drawer, sortable TanStack material inventory with one-click pinning, engineer rank tracker, and live-stock shopping list.
- **Exploration & Exobiology Workspace (Phase 2):** SQLite tables for `system_bodies` and `organic_scans`, Odyssey cartographic & Vista Genomics payout estimator (`exploration.rs`), sortable TanStack Table with High-Value & Landable filters, DSS mapping progress, and 3-sample Exobiology completion tracking.
- **Theme Studio & Settings:** 6 semantic themes (*Aegean Azure*, *Elite Amber HUD*, *gOOvER.dev Signature*, *Imperial Cyan*, *Tactical Night Vision*, *Nordic Forest*), Light/Dark toggle, smooth `85%–130%` UI scaling, native journal directory picker, and multi-commander profile switcher.
- Global `Ctrl+K` Command Palette (`@mantine/spotlight`) and safe Windows default-browser external link handling.
