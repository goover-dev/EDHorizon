use crate::analytics::AnalyticsOverview;
use crate::crafting::CraftingOverview;
use crate::db::{
    CategoryCount, CommanderRecord, DashboardStats, Database, EventQuery, EventQueryResult,
    ExplorationOverview, FleetOverview, SyncLogRecord,
};
use crate::journal::{
    read_live_status, read_nav_route, sync_journal_directory, LiveStatus, NavRouteData, SyncReport,
};
use crate::galaxy::{
    add_bookmark, add_captains_log, convert_bmp_to_png, default_screenshot_dir, delete_bookmark,
    delete_captains_log, delete_expedition, save_expedition, GalaxyOverview,
};
use crate::intel::{
    check_github_updates, fetch_eddata_galnet_news, fetch_eddata_trade_loops,
    get_discord_rpc_status, scout_route_hops, set_discord_rpc, BgsOverview, DiscordRpcState,
    DiscordRpcStatus, GalnetArticle, RouteScoutHop, TradeLoopItem, UpdateCheckResult,
};
use crate::operations::OperationsOverview;
use crate::sync::{
    lookup_edsm_system, now_iso, plan_spansh_carrier_route, plan_spansh_neutron_route,
    plan_spansh_value_route, set_provider_secret, sync_inara_commander_state,
    test_eddata_connection, test_eddn_connection, test_edsm_connection, test_inara_connection,
    EdsmSystemInfo, SpanshCarrierRouteResult, SpanshRouteResult, SpanshValueRouteResult,
    SyncActionResult, SyncConfig, SyncConfigView,
};
use crate::tools::{
    export_commander_data, get_web_companion_status, parse_elite_bindings, set_hud_click_through,
    start_web_companion, stop_web_companion, toggle_hud_overlay, BindingsOverview,
    WebCompanionState, WebCompanionStatus,
};
use crate::tts::{has_gemini_api_key, set_gemini_api_key, synthesize_gemini_tts, TtsAudioResult};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, State};

pub struct AppState {
    pub db: Arc<Mutex<Database>>,
    pub journal_dir: Arc<Mutex<PathBuf>>,
    pub web_companion: WebCompanionState,
    pub discord_rpc: DiscordRpcState,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapState {
    pub journal_dir: String,
    pub journal_dir_exists: bool,
    pub commanders: Vec<CommanderRecord>,
    pub active_commander_id: Option<i64>,
    pub dashboard: DashboardStats,
    pub live_status: LiveStatus,
    pub nav_route: NavRouteData,
    pub categories: Vec<CategoryCount>,
    pub settings: HashMap<String, serde_json::Value>,
}

#[tauri::command]
pub fn get_bootstrap_state(
    state: State<'_, AppState>,
    commander_id: Option<i64>,
) -> Result<BootstrapState, String> {
    let dir = state.journal_dir.lock().map_err(|e| e.to_string())?.clone();
    let db = state.db.lock().map_err(|e| e.to_string())?;

    let commanders = db.list_commanders().map_err(|e| e.to_string())?;
    let settings = db.get_all_settings().map_err(|e| e.to_string())?;
    let saved_cmdr_id = settings
        .get("activeCommanderId")
        .and_then(|v| v.as_i64())
        .filter(|id| commanders.iter().any(|c| c.id == *id));
    let active_commander_id = commander_id
        .or(saved_cmdr_id)
        .or_else(|| commanders.first().map(|c| c.id));
    let dashboard = db
        .get_dashboard_stats(active_commander_id)
        .map_err(|e| e.to_string())?;
    let categories = db
        .get_category_counts(active_commander_id)
        .map_err(|e| e.to_string())?;

    let live_status = read_live_status(&dir);
    let nav_route = read_nav_route(&dir);

    Ok(BootstrapState {
        journal_dir: dir.to_string_lossy().to_string(),
        journal_dir_exists: dir.exists(),
        commanders,
        active_commander_id,
        dashboard,
        live_status,
        nav_route,
        categories,
        settings,
    })
}

#[tauri::command]
pub fn rescan_journals(state: State<'_, AppState>, full_reset: bool) -> Result<SyncReport, String> {
    let dir = state.journal_dir.lock().map_err(|e| e.to_string())?.clone();
    let mut db = state.db.lock().map_err(|e| e.to_string())?;
    if full_reset {
        db.reset_journals().map_err(|e| e.to_string())?;
    }
    sync_journal_directory(&mut db, &dir)
}

#[tauri::command]
pub fn get_exploration_overview(
    state: State<'_, AppState>,
    commander_id: Option<i64>,
    star_system: Option<String>,
) -> Result<ExplorationOverview, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.get_exploration_overview(commander_id, star_system.as_deref())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_fleet_overview(
    state: State<'_, AppState>,
    commander_id: Option<i64>,
) -> Result<FleetOverview, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.get_fleet_overview(commander_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_operations_overview(
    state: State<'_, AppState>,
    commander_id: Option<i64>,
) -> Result<OperationsOverview, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.get_operations_overview(commander_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_galaxy_overview(
    state: State<'_, AppState>,
    commander_id: Option<i64>,
) -> Result<GalaxyOverview, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.get_galaxy_overview(commander_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_crafting_overview(
    state: State<'_, AppState>,
    commander_id: Option<i64>,
) -> Result<CraftingOverview, String> {
    let dir = state.journal_dir.lock().map_err(|e| e.to_string())?.clone();
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.get_crafting_overview(&dir, commander_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn toggle_hud_overlay_cmd(
    app: AppHandle,
    mode: String,
    click_through: bool,
) -> Result<bool, String> {
    toggle_hud_overlay(&app, &mode, click_through)
}

#[tauri::command]
pub fn set_hud_click_through_cmd(app: AppHandle, click_through: bool) -> Result<(), String> {
    set_hud_click_through(&app, click_through)
}

#[tauri::command]
pub fn get_elite_bindings_cmd() -> BindingsOverview {
    parse_elite_bindings()
}

#[tauri::command]
pub fn export_commander_data_cmd(
    state: State<'_, AppState>,
    commander_id: Option<i64>,
    kind: String,
    format: String,
) -> Result<String, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    export_commander_data(&db, commander_id, &kind, &format)
}

#[tauri::command]
pub fn get_web_companion_status_cmd(state: State<'_, AppState>) -> WebCompanionStatus {
    get_web_companion_status(&state.web_companion)
}

#[tauri::command]
pub fn start_web_companion_cmd(
    state: State<'_, AppState>,
    bind_lan: bool,
) -> Result<WebCompanionStatus, String> {
    start_web_companion(
        &state.web_companion,
        Arc::clone(&state.db),
        Arc::clone(&state.journal_dir),
        bind_lan,
    )
}

#[tauri::command]
pub fn stop_web_companion_cmd(state: State<'_, AppState>) -> WebCompanionStatus {
    stop_web_companion(&state.web_companion)
}

#[tauri::command]
pub fn scout_active_route_cmd(state: State<'_, AppState>) -> Result<Vec<RouteScoutHop>, String> {
    let dir = state.journal_dir.lock().map_err(|e| e.to_string())?.clone();
    let route = read_nav_route(&dir);
    let pairs: Vec<(String, String)> = route
        .hops
        .into_iter()
        .map(|h| (h.star_system, h.star_class))
        .collect();
    scout_route_hops(&pairs)
}

#[tauri::command]
pub fn get_bgs_overview_cmd(
    state: State<'_, AppState>,
    commander_id: Option<i64>,
    tick_date: Option<String>,
) -> Result<BgsOverview, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.get_bgs_overview(commander_id, tick_date.as_deref())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_eddata_news_cmd() -> Result<Vec<GalnetArticle>, String> {
    fetch_eddata_galnet_news()
}

#[tauri::command]
pub fn get_eddata_trade_loops_cmd(
    from_system: Option<String>,
) -> Result<Vec<TradeLoopItem>, String> {
    fetch_eddata_trade_loops(from_system.as_deref())
}

#[tauri::command]
pub fn check_updates_cmd() -> Result<UpdateCheckResult, String> {
    check_github_updates()
}

#[tauri::command]
pub fn get_discord_rpc_status_cmd(state: State<'_, AppState>) -> DiscordRpcStatus {
    get_discord_rpc_status(&state.discord_rpc)
}

#[tauri::command]
pub fn set_discord_rpc_cmd(
    state: State<'_, AppState>,
    enabled: bool,
    commander_id: Option<i64>,
) -> Result<DiscordRpcStatus, String> {
    let (details, state_line) = {
        let db = state.db.lock().map_err(|e| e.to_string())?;
        let cmdrs = db.list_commanders().unwrap_or_default();
        let active = commander_id
            .and_then(|id| cmdrs.iter().find(|c| c.id == id).cloned())
            .or_else(|| cmdrs.into_iter().next());
        match active {
            Some(c) => (
                format!("CMDR {} • {}", c.name, if c.ship_type.is_empty() { "In Space" } else { &c.ship_type }),
                format!("System: {}", if c.last_system.is_empty() { "Unknown" } else { &c.last_system }),
            ),
            None => ("ELITESTARLOG".to_string(), "Standby".to_string()),
        }
    };
    Ok(set_discord_rpc(&state.discord_rpc, enabled, &details, &state_line))
}

#[tauri::command]
pub fn has_gemini_key_cmd() -> bool {
    has_gemini_api_key()
}

#[tauri::command]
pub fn set_gemini_key_cmd(api_key: String) -> Result<bool, String> {
    set_gemini_api_key(&api_key)?;
    Ok(has_gemini_api_key())
}

#[tauri::command]
pub fn synthesize_gemini_tts_cmd(
    text: String,
    voice: String,
    model: String,
) -> Result<TtsAudioResult, String> {
    synthesize_gemini_tts(&text, &voice, &model)
}

#[tauri::command]
pub fn add_bookmark_cmd(
    state: State<'_, AppState>,
    commander_id: i64,
    star_system: String,
    body_name: String,
    latitude: Option<f64>,
    longitude: Option<f64>,
    category: String,
    notes: String,
) -> Result<(), String> {
    let sys = star_system.trim();
    if sys.is_empty() || sys.len() > 128 {
        return Err("Star system name must be between 1 and 128 characters.".to_string());
    }
    let db = state.db.lock().map_err(|e| e.to_string())?;
    add_bookmark(
        db.conn(),
        commander_id,
        sys,
        body_name.trim(),
        latitude,
        longitude,
        category.trim(),
        notes.trim(),
        &now_iso(),
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_bookmark_cmd(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    delete_bookmark(db.conn(), id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn add_captains_log_cmd(
    state: State<'_, AppState>,
    commander_id: i64,
    star_system: String,
    body_name: String,
    title: String,
    entry: String,
    tags: String,
) -> Result<(), String> {
    let t = title.trim();
    if t.is_empty() || t.len() > 160 {
        return Err("Title must be between 1 and 160 characters.".to_string());
    }
    let db = state.db.lock().map_err(|e| e.to_string())?;
    add_captains_log(
        db.conn(),
        commander_id,
        star_system.trim(),
        body_name.trim(),
        t,
        entry.trim(),
        tags.trim(),
        &now_iso(),
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_captains_log_cmd(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    delete_captains_log(db.conn(), id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_expedition_cmd(
    state: State<'_, AppState>,
    id: Option<i64>,
    commander_id: i64,
    name: String,
    description: String,
    waypoints: Vec<String>,
    current_index: i64,
) -> Result<(), String> {
    let n = name.trim();
    if n.is_empty() || n.len() > 120 {
        return Err("Expedition name must be between 1 and 120 characters.".to_string());
    }
    let clean_wp: Vec<String> = waypoints
        .into_iter()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .take(500)
        .collect();
    let db = state.db.lock().map_err(|e| e.to_string())?;
    save_expedition(
        db.conn(),
        id,
        commander_id,
        n,
        description.trim(),
        &clean_wp,
        current_index,
        &now_iso(),
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_expedition_cmd(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    delete_expedition(db.conn(), id).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn convert_screenshot_cmd(
    filename: String,
    star_system: Option<String>,
) -> Result<String, String> {
    let dir = default_screenshot_dir();
    convert_bmp_to_png(&dir, &filename, star_system.as_deref())
}

#[tauri::command]
pub fn upsert_shopping_item(
    state: State<'_, AppState>,
    commander_id: i64,
    material_name: String,
    category: String,
    target_count: i64,
    note: String,
) -> Result<(), String> {
    let trimmed = material_name.trim();
    if trimmed.is_empty() || trimmed.len() > 100 {
        return Err("Material name must be between 1 and 100 characters".to_string());
    }
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.upsert_shopping_item(commander_id, trimmed, &category, target_count, note.trim())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_shopping_item(state: State<'_, AppState>, item_id: i64) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.delete_shopping_item(item_id).map_err(|e| e.to_string())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncOverview {
    pub config: SyncConfigView,
    pub logs: Vec<SyncLogRecord>,
}

pub fn load_sync_config(db: &Database) -> SyncConfig {
    db.get_setting("sync_config")
        .ok()
        .flatten()
        .and_then(|s| serde_json::from_str::<SyncConfig>(&s).ok())
        .unwrap_or_default()
}

#[tauri::command]
pub fn get_sync_overview(
    state: State<'_, AppState>,
    provider_filter: Option<String>,
) -> Result<SyncOverview, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let cfg = load_sync_config(&db);
    let logs = db
        .list_sync_logs(provider_filter.as_deref(), 150)
        .map_err(|e| e.to_string())?;
    Ok(SyncOverview {
        config: cfg.to_view(),
        logs,
    })
}

#[tauri::command]
pub fn save_sync_config(
    state: State<'_, AppState>,
    config: SyncConfig,
    edsm_api_key: Option<String>,
    inara_api_key: Option<String>,
    eddata_api_key: Option<String>,
) -> Result<SyncConfigView, String> {
    if let Some(key) = edsm_api_key {
        set_provider_secret("edsm", &key)?;
    }
    if let Some(key) = inara_api_key {
        set_provider_secret("inara", &key)?;
    }
    if let Some(key) = eddata_api_key {
        set_provider_secret("eddata", &key)?;
    }

    let db = state.db.lock().map_err(|e| e.to_string())?;
    let json = serde_json::to_string(&config).map_err(|e| e.to_string())?;
    db.set_setting("sync_config", &json)
        .map_err(|e| e.to_string())?;

    Ok(config.to_view())
}

#[tauri::command]
pub fn test_sync_provider(
    state: State<'_, AppState>,
    provider: String,
    commander_id: Option<i64>,
) -> Result<SyncActionResult, String> {
    let (cfg, cmdr_opt) = {
        let db = state.db.lock().map_err(|e| e.to_string())?;
        let cfg = load_sync_config(&db);
        let cmdrs = db.list_commanders().unwrap_or_default();
        let active = commander_id
            .and_then(|id| cmdrs.iter().find(|c| c.id == id).cloned())
            .or_else(|| cmdrs.into_iter().next());
        (cfg, active)
    };

    let result = match provider.as_str() {
        "eddn" => {
            let uploader = cmdr_opt
                .as_ref()
                .map(|c| {
                    if !c.fid.is_empty() {
                        c.fid.clone()
                    } else {
                        c.name.clone()
                    }
                })
                .unwrap_or_else(|| "ELITESTARLOG".to_string());
            test_eddn_connection(&uploader, cfg.eddn_anonymize_uploader)
        }
        "edsm" => {
            let name = if !cfg.edsm_commander_name.trim().is_empty() {
                cfg.edsm_commander_name.clone()
            } else {
                cmdr_opt.map(|c| c.name).unwrap_or_default()
            };
            test_edsm_connection(&name)
        }
        "inara" => {
            let name = if !cfg.inara_commander_name.trim().is_empty() {
                cfg.inara_commander_name.clone()
            } else {
                cmdr_opt.as_ref().map(|c| c.name.clone()).unwrap_or_default()
            };
            let fid = if !cfg.inara_frontier_id.trim().is_empty() {
                cfg.inara_frontier_id.clone()
            } else {
                cmdr_opt.map(|c| c.fid).unwrap_or_default()
            };
            test_inara_connection(&name, &fid)
        }
        "eddata" => test_eddata_connection(),
        _ => return Err("Unsupported sync provider".to_string()),
    };

    if let Ok(db) = state.db.lock() {
        let _ = db.add_sync_log(
            &result.provider,
            "outbound",
            "TestConnection",
            if result.ok { "ok" } else { "error" },
            &result.message,
            &result.timestamp,
        );
    }

    Ok(result)
}

#[tauri::command]
pub fn sync_inara_now(
    state: State<'_, AppState>,
    commander_id: Option<i64>,
) -> Result<SyncActionResult, String> {
    let (cfg, cmdr) = {
        let db = state.db.lock().map_err(|e| e.to_string())?;
        let cfg = load_sync_config(&db);
        let cmdrs = db.list_commanders().map_err(|e| e.to_string())?;
        let active = commander_id
            .and_then(|id| cmdrs.iter().find(|c| c.id == id).cloned())
            .or_else(|| cmdrs.into_iter().next())
            .ok_or_else(|| "No commander profile available to sync.".to_string())?;
        (cfg, active)
    };

    let name = if !cfg.inara_commander_name.trim().is_empty() {
        cfg.inara_commander_name
    } else {
        cmdr.name
    };
    let fid = if !cfg.inara_frontier_id.trim().is_empty() {
        cfg.inara_frontier_id
    } else {
        cmdr.fid
    };

    let res = sync_inara_commander_state(&name, &fid, cmdr.credits, cmdr.loan, &cmdr.last_system);
    if let Ok(db) = state.db.lock() {
        let _ = db.add_sync_log(
            "inara",
            "outbound",
            "CommanderSync",
            if res.ok { "ok" } else { "error" },
            &res.message,
            &res.timestamp,
        );
    }
    Ok(res)
}

#[tauri::command]
pub fn lookup_edsm_system_cmd(
    state: State<'_, AppState>,
    system_name: String,
) -> Result<EdsmSystemInfo, String> {
    let res = lookup_edsm_system(&system_name);
    if let Ok(db) = state.db.lock() {
        match &res {
            Ok(info) => {
                let msg = if info.found {
                    format!(
                        "Found {} ({} bodies, {} stations)",
                        info.name, info.bodies_count, info.stations_count
                    )
                } else {
                    format!("System '{}' not found on EDSM", system_name.trim())
                };
                let _ = db.add_sync_log("edsm", "inbound", "SystemLookup", "ok", &msg, &now_iso());
            }
            Err(err) => {
                let _ = db.add_sync_log("edsm", "inbound", "SystemLookup", "error", err, &now_iso());
            }
        }
    }
    res
}

#[tauri::command]
pub fn plan_spansh_route_cmd(
    state: State<'_, AppState>,
    from_system: String,
    to_system: String,
    jump_range: f64,
    efficiency: i64,
) -> Result<SpanshRouteResult, String> {
    let res = plan_spansh_neutron_route(&from_system, &to_system, jump_range, efficiency);
    if let Ok(db) = state.db.lock() {
        match &res {
            Ok(route) => {
                let msg = format!(
                    "{} → {} ({} jumps, {:.1} LY)",
                    route.from_system, route.to_system, route.total_jumps, route.total_distance_ly
                );
                let _ = db.add_sync_log(
                    "spansh",
                    "inbound",
                    "NeutronRoute",
                    "ok",
                    &msg,
                    &now_iso(),
                );
            }
            Err(err) => {
                let _ = db.add_sync_log(
                    "spansh",
                    "inbound",
                    "NeutronRoute",
                    "error",
                    err,
                    &now_iso(),
                );
            }
        }
    }
    res
}

#[tauri::command]
pub fn get_analytics_overview_cmd(
    state: State<'_, AppState>,
    commander_id: Option<i64>,
) -> Result<AnalyticsOverview, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.get_analytics_overview(commander_id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn plan_spansh_value_route_cmd(
    state: State<'_, AppState>,
    mode: String,
    from_system: String,
    to_system: String,
    jump_range: f64,
    radius_ly: f64,
    max_results: i64,
    min_value: i64,
) -> Result<SpanshValueRouteResult, String> {
    let res = plan_spansh_value_route(
        &mode,
        &from_system,
        &to_system,
        jump_range,
        radius_ly,
        max_results,
        min_value,
    );
    if let Ok(db) = state.db.lock() {
        let label = if mode == "exobiology" {
            "ExobiologyRoute"
        } else {
            "RoadToRiches"
        };
        match &res {
            Ok(r) => {
                let msg = format!(
                    "{} stops ({} CR est.) from {}",
                    r.stops.len(),
                    r.total_value,
                    r.from_system
                );
                let _ = db.add_sync_log("spansh", "inbound", label, "ok", &msg, &now_iso());
            }
            Err(err) => {
                let _ = db.add_sync_log("spansh", "inbound", label, "error", err, &now_iso());
            }
        }
    }
    res
}

#[tauri::command]
pub fn plan_spansh_carrier_route_cmd(
    state: State<'_, AppState>,
    from_system: String,
    to_system: String,
    capacity_used: i64,
    tritium_in_tank: i64,
) -> Result<SpanshCarrierRouteResult, String> {
    let res = plan_spansh_carrier_route(&from_system, &to_system, capacity_used, tritium_in_tank);
    if let Ok(db) = state.db.lock() {
        match &res {
            Ok(r) => {
                let msg = format!(
                    "{} → {} ({} carrier jumps, {} t Tritium)",
                    r.from_system, r.to_system, r.total_jumps, r.total_fuel_used
                );
                let _ = db.add_sync_log("spansh", "inbound", "CarrierRoute", "ok", &msg, &now_iso());
            }
            Err(err) => {
                let _ = db.add_sync_log("spansh", "inbound", "CarrierRoute", "error", err, &now_iso());
            }
        }
    }
    res
}

#[tauri::command]
pub fn clear_sync_logs_cmd(state: State<'_, AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.clear_sync_logs().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn query_journal_events(
    state: State<'_, AppState>,
    query: EventQuery,
) -> Result<EventQueryResult, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.query_events(&query).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_journal_dir(
    _app: AppHandle,
    state: State<'_, AppState>,
    path: String,
) -> Result<SyncReport, String> {
    let new_path = PathBuf::from(path.trim());
    if !new_path.exists() || !new_path.is_dir() {
        return Err("Selected path does not exist or is not a directory".to_string());
    }

    {
        let mut guard = state.journal_dir.lock().map_err(|e| e.to_string())?;
        *guard = new_path.clone();
    }

    let mut db = state.db.lock().map_err(|e| e.to_string())?;
    let val_json = serde_json::to_string(&new_path.to_string_lossy().to_string())
        .map_err(|e| e.to_string())?;
    db.set_setting("journal_dir", &val_json)
        .map_err(|e| e.to_string())?;

    db.reset_journals().map_err(|e| e.to_string())?;
    sync_journal_directory(&mut db, &new_path)
}

#[tauri::command]
pub fn save_app_setting(
    state: State<'_, AppState>,
    key: String,
    value: serde_json::Value,
) -> Result<(), String> {
    if key.is_empty() || key.len() > 64 {
        return Err("Invalid setting key".to_string());
    }
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let val_json = serde_json::to_string(&value).map_err(|e| e.to_string())?;
    db.set_setting(&key, &val_json).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn open_external_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return Err("Only http:// and https:// URLs are permitted".to_string());
    }
    open_url_in_default_browser(&url);
    Ok(())
}

pub fn open_url_in_default_browser(url: &str) {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let _ = std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", url])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn();
    }
    #[cfg(target_os = "macos")]
    {
        let _ = std::process::Command::new("open").arg(url).spawn();
    }
    #[cfg(target_os = "linux")]
    {
        let _ = std::process::Command::new("xdg-open").arg(url).spawn();
    }
}
