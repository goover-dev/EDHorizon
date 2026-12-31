mod analytics;
mod commands;
mod crafting;
mod db;
mod exploration;
mod galaxy;
mod intel;
mod journal;
mod operations;
mod sync;
mod tools;
mod tts;

use commands::{
    add_bookmark_cmd, add_captains_log_cmd, check_updates_cmd, clear_sync_logs_cmd,
    convert_screenshot_cmd, delete_bookmark_cmd, delete_captains_log_cmd, delete_expedition_cmd,
    delete_shopping_item, export_commander_data_cmd, get_analytics_overview_cmd,
    get_bgs_overview_cmd, get_bootstrap_state,
    get_crafting_overview, get_discord_rpc_status_cmd, get_eddata_news_cmd,
    get_eddata_trade_loops_cmd, get_elite_bindings_cmd, get_exploration_overview,
    get_fleet_overview, get_galaxy_overview, get_operations_overview, get_sync_overview,
    get_web_companion_status_cmd, has_gemini_key_cmd, load_sync_config, lookup_edsm_system_cmd,
    open_external_url, open_url_in_default_browser, plan_spansh_carrier_route_cmd,
    plan_spansh_route_cmd, plan_spansh_value_route_cmd, query_journal_events,
    rescan_journals, save_app_setting, save_expedition_cmd, save_sync_config,
    scout_active_route_cmd, set_discord_rpc_cmd, set_gemini_key_cmd, set_hud_click_through_cmd,
    set_journal_dir, start_web_companion_cmd, stop_web_companion_cmd, sync_inara_now,
    synthesize_gemini_tts_cmd, test_sync_provider, toggle_hud_overlay_cmd, upsert_shopping_item,
    AppState,
};
use db::Database;
use journal::{
    default_journal_dir, read_live_status, read_nav_route, sync_journal_directory,
    sync_single_journal_file,
};
use notify::{EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::{Emitter, Manager, RunEvent, WebviewUrl, WebviewWindowBuilder};

pub fn run() {
    let local_dir = dirs::data_local_dir().unwrap_or_else(|| PathBuf::from("."));
    let app_data_dir = local_dir.join("ELITESTARLOG");
    let db_path = app_data_dir.join("elitestarlog.db");
    // Migrate legacy database on first run if present
    if !db_path.exists() {
        let legacy_db = local_dir.join("EDHorizon").join("edhorizon.db");
        if legacy_db.exists() {
            let _ = std::fs::create_dir_all(&app_data_dir);
            let _ = std::fs::copy(&legacy_db, &db_path);
        }
    }

    let mut database = Database::open(&db_path).expect("Failed to initialize SQLite database");

    let initial_journal_dir = database
        .get_setting("journal_dir")
        .ok()
        .flatten()
        .and_then(|s| serde_json::from_str::<String>(&s).ok())
        .map(PathBuf::from)
        .filter(|p| p.exists())
        .unwrap_or_else(default_journal_dir);

    // Initial fast incremental sync before UI renders
    let _ = sync_journal_directory(&mut database, &initial_journal_dir);

    let db_arc = Arc::new(Mutex::new(database));
    let dir_arc = Arc::new(Mutex::new(initial_journal_dir));
    let stop_flag = Arc::new(AtomicBool::new(false));

    let db_for_watcher = Arc::clone(&db_arc);
    let dir_for_watcher = Arc::clone(&dir_arc);
    let stop_for_watcher = Arc::clone(&stop_flag);

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState {
            db: db_arc,
            journal_dir: dir_arc,
            web_companion: tools::WebCompanionState::default(),
            discord_rpc: intel::DiscordRpcState::default(),
        })
        .invoke_handler(tauri::generate_handler![
            get_bootstrap_state,
            get_exploration_overview,
            get_fleet_overview,
            get_operations_overview,
            get_analytics_overview_cmd,
            get_galaxy_overview,
            get_crafting_overview,
            scout_active_route_cmd,
            get_bgs_overview_cmd,
            get_eddata_news_cmd,
            get_eddata_trade_loops_cmd,
            check_updates_cmd,
            get_discord_rpc_status_cmd,
            set_discord_rpc_cmd,
            has_gemini_key_cmd,
            set_gemini_key_cmd,
            synthesize_gemini_tts_cmd,
            toggle_hud_overlay_cmd,
            set_hud_click_through_cmd,
            get_elite_bindings_cmd,
            export_commander_data_cmd,
            get_web_companion_status_cmd,
            start_web_companion_cmd,
            stop_web_companion_cmd,
            add_bookmark_cmd,
            delete_bookmark_cmd,
            add_captains_log_cmd,
            delete_captains_log_cmd,
            save_expedition_cmd,
            delete_expedition_cmd,
            convert_screenshot_cmd,
            upsert_shopping_item,
            delete_shopping_item,
            get_sync_overview,
            save_sync_config,
            test_sync_provider,
            sync_inara_now,
            lookup_edsm_system_cmd,
            plan_spansh_route_cmd,
            plan_spansh_value_route_cmd,
            plan_spansh_carrier_route_cmd,
            clear_sync_logs_cmd,
            rescan_journals,
            query_journal_events,
            set_journal_dir,
            save_app_setting,
            open_external_url,
        ])
        .setup(move |app| {
            let handle = app.handle().clone();

            // Replace default window with external-link-safe navigation handler if needed
            if let Some(main_win) = app.get_webview_window("main") {
                let _ = main_win.set_focus();
            } else {
                let _ = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                    .title("ELITESTARLOG — Elite Dangerous Companion")
                    .inner_size(1380.0, 880.0)
                    .min_inner_size(1024.0, 680.0)
                    .on_navigation(|url| {
                        let s = url.as_str();
                        if (s.starts_with("http://") || s.starts_with("https://"))
                            && !s.starts_with("http://localhost:1420")
                            && !s.starts_with("http://tauri.localhost")
                            && !s.starts_with("https://tauri.localhost")
                        {
                            open_url_in_default_browser(s);
                            return false;
                        }
                        true
                    })
                    .on_new_window(|url, _features| {
                        let s = url.as_str();
                        if s.starts_with("http://") || s.starts_with("https://") {
                            open_url_in_default_browser(s);
                        }
                        tauri::webview::NewWindowResponse::Deny
                    })
                    .build();
            }

            // Spawn background live journal & Status.json watcher
            thread::spawn(move || {
                let (tx, rx) = std::sync::mpsc::channel();
                let mut watcher: Option<RecommendedWatcher> = notify::recommended_watcher(move |res| {
                    let _ = tx.send(res);
                })
                .ok();

                let mut watched_dir = PathBuf::new();
                let mut last_inara_sync = std::time::Instant::now() - Duration::from_secs(60);
                let mut last_low_fuel = false;
                let mut last_overheat = false;
                let mut last_interdicted = false;

                while !stop_for_watcher.load(Ordering::Relaxed) {
                    let target_dir = dir_for_watcher
                        .lock()
                        .map(|g| g.clone())
                        .unwrap_or_else(|_| PathBuf::new());

                    if target_dir != watched_dir && target_dir.exists() {
                        if let Some(ref mut w) = watcher {
                            if watched_dir.exists() {
                                let _ = w.unwatch(&watched_dir);
                            }
                            if w.watch(&target_dir, RecursiveMode::NonRecursive).is_ok() {
                                watched_dir = target_dir.clone();
                            }
                        }
                    }

                    match rx.recv_timeout(Duration::from_millis(600)) {
                        Ok(Ok(event)) => {
                            if matches!(event.kind, EventKind::Modify(_) | EventKind::Create(_)) {
                                for path in event.paths {
                                    let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
                                        continue;
                                    };
                                    if name == "Status.json" {
                                        let status = read_live_status(&watched_dir);
                                        if status.low_fuel && !last_low_fuel {
                                            let _ = handle.emit(
                                                "elitestarlog:voice-alert",
                                                serde_json::json!({ "category": "warning", "text": "Warning. Main fuel tank low." }),
                                            );
                                        }
                                        if status.overheating && !last_overheat {
                                            let _ = handle.emit(
                                                "elitestarlog:voice-alert",
                                                serde_json::json!({ "category": "warning", "text": "Warning. Ship temperature critical." }),
                                            );
                                        }
                                        if status.being_interdicted && !last_interdicted {
                                            let _ = handle.emit(
                                                "elitestarlog:voice-alert",
                                                serde_json::json!({ "category": "warning", "text": "Alert. Interdiction detected." }),
                                            );
                                        }
                                        last_low_fuel = status.low_fuel;
                                        last_overheat = status.overheating;
                                        last_interdicted = status.being_interdicted;
                                        let _ = handle.emit("elitestarlog:status-update", &status);
                                    } else if name == "NavRoute.json" {
                                        let route = read_nav_route(&watched_dir);
                                        let _ = handle.emit("elitestarlog:route-update", &route);
                                    } else if name.starts_with("Journal.") && name.ends_with(".log") {
                                        let (eddn_dispatch, inara_dispatch) = if let Ok(mut db) = db_for_watcher.lock() {
                                            if let Ok(added) = sync_single_journal_file(&mut db, &path) {
                                                if added > 0 {
                                                    let _ = handle.emit("elitestarlog:journal-update", added);
                                                    let cfg = load_sync_config(&db);
                                                    let latest = db.get_latest_eddn_events(added.min(10) as i64).ok().unwrap_or_default();

                                                    // Emit proactive voice callouts for live events
                                                    let mut should_inara = false;
                                                    for (ev_type, raw_json, _) in &latest {
                                                        if let Ok(v) = serde_json::from_str::<serde_json::Value>(raw_json) {
                                                            match ev_type.as_str() {
                                                                "FSDJump" => {
                                                                    should_inara = true;
                                                                    if let Some(sys) = v.get("StarSystem").and_then(|s| s.as_str()) {
                                                                        let _ = handle.emit(
                                                                            "elitestarlog:voice-alert",
                                                                            serde_json::json!({ "category": "jump", "text": format!("Arrived in {sys}.") }),
                                                                        );
                                                                    }
                                                                }
                                                                "Docked" => {
                                                                    should_inara = true;
                                                                    if let Some(st) = v.get("StationName").and_then(|s| s.as_str()) {
                                                                        let _ = handle.emit(
                                                                            "elitestarlog:voice-alert",
                                                                            serde_json::json!({ "category": "docking", "text": format!("Docked at {st}.") }),
                                                                        );
                                                                    }
                                                                }
                                                                "Scan" => {
                                                                    let pclass = v.get("PlanetClass").and_then(|s| s.as_str()).unwrap_or("");
                                                                    let tf = v.get("TerraformState").and_then(|s| s.as_str()).unwrap_or("");
                                                                    if matches!(pclass, "Earthlike body" | "Water world" | "Ammonia world") || tf == "Terraformable" {
                                                                        let body = v.get("BodyName").and_then(|s| s.as_str()).unwrap_or("Body");
                                                                        let label = if tf == "Terraformable" && !pclass.is_empty() {
                                                                            format!("Terraformable {pclass}")
                                                                        } else {
                                                                            pclass.to_string()
                                                                        };
                                                                        let _ = handle.emit(
                                                                            "elitestarlog:voice-alert",
                                                                            serde_json::json!({ "category": "exploration", "text": format!("High value body detected. {label} on {body}.") }),
                                                                        );
                                                                    }
                                                                }
                                                                _ => {}
                                                            }
                                                        }
                                                    }

                                                    let eddn = if cfg.eddn_enabled && !latest.is_empty() {
                                                        Some((cfg.clone(), latest))
                                                    } else {
                                                        None
                                                    };

                                                    // Rate-limited automatic Inara sync (>= 35s cooldown)
                                                    let inara = if cfg.inara_enabled && should_inara && last_inara_sync.elapsed() >= Duration::from_secs(35) {
                                                        last_inara_sync = std::time::Instant::now();
                                                        db.list_commanders().ok().and_then(|c| c.into_iter().next()).map(|cmdr| {
                                                            let cname = if !cfg.inara_commander_name.trim().is_empty() { cfg.inara_commander_name.clone() } else { cmdr.name };
                                                            let fid = if !cfg.inara_frontier_id.trim().is_empty() { cfg.inara_frontier_id.clone() } else { cmdr.fid };
                                                            (cname, fid, cmdr.credits, cmdr.loan, cmdr.last_system)
                                                        })
                                                    } else {
                                                        None
                                                    };
                                                    (eddn, inara)
                                                } else {
                                                    (None, None)
                                                }
                                            } else {
                                                (None, None)
                                            }
                                        } else {
                                            (None, None)
                                        };

                                        if let Some((cname, fid, credits, loan, sys)) = inara_dispatch {
                                            let db_bg = Arc::clone(&db_for_watcher);
                                            thread::spawn(move || {
                                                let res = sync::sync_inara_commander_state(&cname, &fid, credits, loan, &sys);
                                                if let Ok(db) = db_bg.lock() {
                                                    let _ = db.add_sync_log(
                                                        "inara",
                                                        "outbound",
                                                        "AutoSync",
                                                        if res.ok { "ok" } else { "error" },
                                                        &res.message,
                                                        &res.timestamp,
                                                    );
                                                }
                                            });
                                        }

                                        if let Some((cfg, events)) = eddn_dispatch {
                                            let db_bg = Arc::clone(&db_for_watcher);
                                            thread::spawn(move || {
                                                for (ev_type, raw_json, fid) in events {
                                                    if let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw_json) {
                                                        let res = sync::build_eddn_journal_payload(
                                                            &val,
                                                            &fid,
                                                            cfg.eddn_anonymize_uploader,
                                                            cfg.eddn_test_schema,
                                                        )
                                                        .and_then(|p| sync::send_eddn_payload(&p));
                                                        if let Ok(db) = db_bg.lock() {
                                                            let (status, msg) = match res {
                                                                Ok(m) => ("ok", m),
                                                                Err(e) => ("error", e),
                                                            };
                                                            let _ = db.add_sync_log(
                                                                "eddn",
                                                                "outbound",
                                                                &ev_type,
                                                                status,
                                                                &msg,
                                                                &sync::now_iso(),
                                                            );
                                                        }
                                                    }
                                                }
                                            });
                                        }
                                    }
                                }
                            }
                        }
                        _ => {}
                    }
                }
            });

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Error while building ELITESTARLOG Tauri application");

    app.run(move |_app_handle, event| {
        if let RunEvent::Exit = event {
            stop_flag.store(true, Ordering::Relaxed);
        }
    });
}
