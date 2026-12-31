use discord_rich_presence::{activity, DiscordIpc, DiscordIpcClient};
use reqwest::blocking::Client;
use reqwest::redirect::Policy;
use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Duration;
use url::Url;

const SOFTWARE_USER_AGENT: &str = concat!("ELITESTARLOG/", env!("CARGO_PKG_VERSION"));
const EDSM_SYSTEMS_URL: &str = "https://www.edsm.net/api-v1/systems";
const ELITEBGS_TICKS_URL: &str = "https://elitebgs.app/api/ebgs/v5/ticks";
const EDDATA_NEWS_URL: &str = "https://api.eddata.app/v2/news/galnet";
const EDDATA_TRADES_URL: &str = "https://api.eddata.app/v2/trade/loops";
const GITHUB_LATEST_RELEASE_URL: &str =
    "https://api.github.com/repos/goover-dev/ELITESTARLOG/releases/latest";
const DEFAULT_DISCORD_APP_ID: &str = "1323456789012345678";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RouteScoutHop {
    pub index: usize,
    pub star_system: String,
    pub star_class: String,
    pub scoopable: bool,
    pub known_on_edsm: bool,
    pub allegiance: String,
    pub population: i64,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BgsTallyRow {
    pub star_system: String,
    pub faction: String,
    pub missions: i64,
    pub bounties: i64,
    pub combat_bonds: i64,
    pub trade_profit: i64,
    pub cartographics: i64,
    pub colonisation_tons: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BgsOverview {
    pub tick_date: String,
    pub last_galaxy_tick: String,
    pub rows: Vec<BgsTallyRow>,
    pub discord_report: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GalnetArticle {
    pub title: String,
    pub date: String,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TradeLoopItem {
    pub commodity: String,
    pub buy_system: String,
    pub buy_station: String,
    pub sell_system: String,
    pub sell_station: String,
    pub profit_per_ton: i64,
    pub distance_ly: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
    pub release_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscordRpcStatus {
    pub enabled: bool,
    pub connected: bool,
    pub last_status: String,
}

pub struct DiscordRpcState {
    pub enabled: Mutex<bool>,
    pub connected: Mutex<bool>,
    pub last_status: Mutex<String>,
    pub client: Mutex<Option<DiscordIpcClient>>,
}

impl Default for DiscordRpcState {
    fn default() -> Self {
        Self {
            enabled: Mutex::new(false),
            connected: Mutex::new(false),
            last_status: Mutex::new("Disabled".to_string()),
            client: Mutex::new(None),
        }
    }
}

#[derive(Debug, Default)]
pub struct BgsBatch {
    pub entries: Vec<BgsDelta>,
}

#[derive(Debug, Clone)]
pub struct BgsDelta {
    pub fid: String,
    pub cmdr_name: String,
    pub tick_date: String,
    pub star_system: String,
    pub faction: String,
    pub missions: i64,
    pub bounties: i64,
    pub combat_bonds: i64,
    pub trade_profit: i64,
    pub cartographics: i64,
    pub colonisation_tons: i64,
}

pub fn migrate(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS bgs_tally (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            tick_date TEXT NOT NULL,
            star_system TEXT NOT NULL,
            faction TEXT NOT NULL DEFAULT '',
            missions INTEGER NOT NULL DEFAULT 0,
            bounties INTEGER NOT NULL DEFAULT 0,
            combat_bonds INTEGER NOT NULL DEFAULT 0,
            trade_profit INTEGER NOT NULL DEFAULT 0,
            cartographics INTEGER NOT NULL DEFAULT 0,
            colonisation_tons INTEGER NOT NULL DEFAULT 0,
            UNIQUE(commander_id, tick_date, star_system, faction),
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_bgs_cmdr_date ON bgs_tally(commander_id, tick_date DESC);",
    )
}

pub fn reset_tables(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM bgs_tally", [])?;
    Ok(())
}

pub fn extract_bgs_data(
    event_type: &str,
    v: &Value,
    fid: &str,
    cmdr_name: &str,
    current_system: &str,
    timestamp: &str,
    batch: &mut BgsBatch,
) {
    if current_system.is_empty() || timestamp.len() < 10 {
        return;
    }
    let tick_date = timestamp[..10].to_string();

    match event_type {
        "MissionCompleted" => {
            let faction = v
                .get("Faction")
                .and_then(Value::as_str)
                .unwrap_or("Local Faction")
                .to_string();
            batch.entries.push(BgsDelta {
                fid: fid.to_string(),
                cmdr_name: cmdr_name.to_string(),
                tick_date,
                star_system: current_system.to_string(),
                faction,
                missions: 1,
                bounties: 0,
                combat_bonds: 0,
                trade_profit: 0,
                cartographics: 0,
                colonisation_tons: 0,
            });
        }
        "RedeemVoucher" => {
            let kind = v.get("Type").and_then(Value::as_str).unwrap_or("");
            let amount = v.get("Amount").and_then(Value::as_i64).unwrap_or(0);
            let faction = v
                .get("Faction")
                .and_then(Value::as_str)
                .unwrap_or("Local Faction")
                .to_string();
            if amount > 0 {
                let is_bond = kind.eq_ignore_ascii_case("CombatBond");
                batch.entries.push(BgsDelta {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    tick_date,
                    star_system: current_system.to_string(),
                    faction,
                    missions: 0,
                    bounties: if is_bond { 0 } else { amount },
                    combat_bonds: if is_bond { amount } else { 0 },
                    trade_profit: 0,
                    cartographics: 0,
                    colonisation_tons: 0,
                });
            }
        }
        "MarketSell" => {
            let total = v.get("TotalSale").and_then(Value::as_i64).unwrap_or(0);
            let avg = v.get("AvgPricePaid").and_then(Value::as_i64).unwrap_or(0);
            let count = v.get("Count").and_then(Value::as_i64).unwrap_or(0);
            let profit = (total - avg * count).max(0);
            if profit > 0 {
                batch.entries.push(BgsDelta {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    tick_date,
                    star_system: current_system.to_string(),
                    faction: "Station Controller".to_string(),
                    missions: 0,
                    bounties: 0,
                    combat_bonds: 0,
                    trade_profit: profit,
                    cartographics: 0,
                    colonisation_tons: 0,
                });
            }
        }
        "SellExplorationData" | "MultiSellExplorationData" => {
            let total = v
                .get("TotalEarnings")
                .or_else(|| v.get("BaseValue"))
                .and_then(Value::as_i64)
                .unwrap_or(0);
            if total > 0 {
                batch.entries.push(BgsDelta {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    tick_date,
                    star_system: current_system.to_string(),
                    faction: "Station Controller".to_string(),
                    missions: 0,
                    bounties: 0,
                    combat_bonds: 0,
                    trade_profit: 0,
                    cartographics: total,
                    colonisation_tons: 0,
                });
            }
        }
        "ColonisationContribution" => {
            let tons: i64 = v
                .get("Contributions")
                .and_then(Value::as_array)
                .map(|arr| {
                    arr.iter()
                        .filter_map(|c| c.get("Amount").and_then(Value::as_i64))
                        .sum()
                })
                .unwrap_or(0);
            if tons > 0 {
                batch.entries.push(BgsDelta {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    tick_date,
                    star_system: current_system.to_string(),
                    faction: "Colonisation".to_string(),
                    missions: 0,
                    bounties: 0,
                    combat_bonds: 0,
                    trade_profit: 0,
                    cartographics: 0,
                    colonisation_tons: tons,
                });
            }
        }
        _ => {}
    }
}

pub fn save_bgs_batch(
    tx: &Transaction<'_>,
    fid_to_id: &mut HashMap<String, i64>,
    batch: &BgsBatch,
) -> rusqlite::Result<()> {
    for d in &batch.entries {
        let cid = if let Some(&id) = fid_to_id.get(&d.fid) {
            id
        } else if let Some(id) = tx
            .query_row("SELECT id FROM commanders WHERE fid = ?1", params![d.fid], |r| {
                r.get::<_, i64>(0)
            })
            .optional()?
        {
            fid_to_id.insert(d.fid.clone(), id);
            id
        } else {
            let safe = if d.cmdr_name.is_empty() {
                "Unknown CMDR"
            } else {
                &d.cmdr_name
            };
            tx.execute(
                "INSERT INTO commanders (fid, name) VALUES (?1, ?2)",
                params![d.fid, safe],
            )?;
            let id = tx.last_insert_rowid();
            fid_to_id.insert(d.fid.clone(), id);
            id
        };

        tx.execute(
            "INSERT INTO bgs_tally (commander_id, tick_date, star_system, faction, missions, bounties, combat_bonds, trade_profit, cartographics, colonisation_tons)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
             ON CONFLICT(commander_id, tick_date, star_system, faction) DO UPDATE SET
                missions = bgs_tally.missions + excluded.missions,
                bounties = bgs_tally.bounties + excluded.bounties,
                combat_bonds = bgs_tally.combat_bonds + excluded.combat_bonds,
                trade_profit = bgs_tally.trade_profit + excluded.trade_profit,
                cartographics = bgs_tally.cartographics + excluded.cartographics,
                colonisation_tons = bgs_tally.colonisation_tons + excluded.colonisation_tons",
            params![
                cid,
                d.tick_date,
                d.star_system,
                d.faction,
                d.missions,
                d.bounties,
                d.combat_bonds,
                d.trade_profit,
                d.cartographics,
                d.colonisation_tons
            ],
        )?;
    }
    Ok(())
}

fn build_client() -> Result<Client, String> {
    Client::builder()
        .timeout(Duration::from_secs(12))
        .redirect(Policy::none())
        .user_agent(SOFTWARE_USER_AGENT)
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))
}

pub fn get_bgs_overview(
    conn: &Connection,
    commander_id: Option<i64>,
    tick_date: Option<&str>,
) -> rusqlite::Result<BgsOverview> {
    let cid = match commander_id {
        Some(id) => id,
        None => match conn
            .query_row("SELECT id FROM commanders ORDER BY updated_at DESC LIMIT 1", [], |r| {
                r.get::<_, i64>(0)
            })
            .optional()?
        {
            Some(id) => id,
            None => {
                return Ok(BgsOverview {
                    tick_date: chrono::Utc::now().format("%Y-%m-%d").to_string(),
                    last_galaxy_tick: String::new(),
                    rows: vec![],
                    discord_report: String::new(),
                });
            }
        },
    };

    let target_date = match tick_date.filter(|s| !s.is_empty()) {
        Some(d) => d.to_string(),
        None => conn
            .query_row(
                "SELECT tick_date FROM bgs_tally WHERE commander_id = ?1 ORDER BY tick_date DESC LIMIT 1",
                params![cid],
                |r| r.get::<_, String>(0),
            )
            .optional()?
            .unwrap_or_else(|| chrono::Utc::now().format("%Y-%m-%d").to_string()),
    };

    let mut stmt = conn.prepare(
        "SELECT star_system, faction, missions, bounties, combat_bonds, trade_profit, cartographics, colonisation_tons
         FROM bgs_tally WHERE commander_id = ?1 AND tick_date = ?2
         ORDER BY star_system ASC, faction ASC",
    )?;
    let rows = stmt
        .query_map(params![cid, &target_date], |r| {
            Ok(BgsTallyRow {
                star_system: r.get(0)?,
                faction: r.get(1)?,
                missions: r.get(2)?,
                bounties: r.get(3)?,
                combat_bonds: r.get(4)?,
                trade_profit: r.get(5)?,
                cartographics: r.get(6)?,
                colonisation_tons: r.get(7)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut report = format!("**BGS Activity Report — {target_date}**\n");
    for r in &rows {
        let mut parts = Vec::new();
        if r.missions > 0 {
            parts.push(format!("Missions: {}", r.missions));
        }
        if r.bounties > 0 {
            parts.push(format!("Bounties: {} CR", r.bounties));
        }
        if r.combat_bonds > 0 {
            parts.push(format!("CBs: {} CR", r.combat_bonds));
        }
        if r.trade_profit > 0 {
            parts.push(format!("Trade: {} CR", r.trade_profit));
        }
        if r.cartographics > 0 {
            parts.push(format!("Carto: {} CR", r.cartographics));
        }
        if r.colonisation_tons > 0 {
            parts.push(format!("Colonisation: {} t", r.colonisation_tons));
        }
        if !parts.is_empty() {
            report.push_str(&format!("• **{}** ({}): {}\n", r.star_system, r.faction, parts.join(" | ")));
        }
    }

    let last_galaxy_tick = fetch_latest_galaxy_tick().unwrap_or_default();

    Ok(BgsOverview {
        tick_date: target_date,
        last_galaxy_tick,
        rows,
        discord_report: report,
    })
}

fn fetch_latest_galaxy_tick() -> Option<String> {
    let client = build_client().ok()?;
    let v: Value = client.get(ELITEBGS_TICKS_URL).send().ok()?.json().ok()?;
    v.as_array()?
        .first()?
        .get("time")
        .and_then(Value::as_str)
        .map(str::to_string)
}

pub fn scout_route_hops(hops: &[(String, String)]) -> Result<Vec<RouteScoutHop>, String> {
    if hops.is_empty() {
        return Ok(vec![]);
    }
    let slice = &hops[..hops.len().min(25)];
    let client = build_client()?;

    let mut url = Url::parse(EDSM_SYSTEMS_URL).map_err(|e| e.to_string())?;
    {
        let mut pairs = url.query_pairs_mut();
        for (sys, _) in slice {
            pairs.append_pair("systemName[]", sys);
        }
        pairs.append_pair("showId", "1");
        pairs.append_pair("showInformation", "1");
        pairs.append_pair("showPrimaryStar", "1");
    }

    let resp: Value = client
        .get(url)
        .send()
        .map_err(|e| format!("Route Scout EDSM lookup failed: {e}"))?
        .json()
        .map_err(|e| format!("Invalid EDSM JSON: {e}"))?;

    let mut known_map: HashMap<String, Value> = HashMap::new();
    if let Some(arr) = resp.as_array() {
        for item in arr {
            if let Some(name) = item.get("name").and_then(Value::as_str) {
                known_map.insert(name.to_lowercase(), item.clone());
            }
        }
    }

    let scoopable_classes = ["O", "B", "A", "F", "G", "K", "M"];
    let mut out = Vec::with_capacity(slice.len());
    for (idx, (sys, star_class)) in slice.iter().enumerate() {
        let scoop = scoopable_classes.contains(&star_class.to_uppercase().as_str());
        if let Some(info) = known_map.get(&sys.to_lowercase()) {
            let pop = info
                .pointer("/information/population")
                .and_then(Value::as_i64)
                .unwrap_or(0);
            let allegiance = info
                .pointer("/information/allegiance")
                .and_then(Value::as_str)
                .unwrap_or("None")
                .to_string();
            out.push(RouteScoutHop {
                index: idx + 1,
                star_system: sys.clone(),
                star_class: star_class.clone(),
                scoopable: scoop,
                known_on_edsm: true,
                allegiance,
                population: pop,
                note: if pop > 0 {
                    "Populated system".to_string()
                } else {
                    "Known on EDSM".to_string()
                },
            });
        } else {
            out.push(RouteScoutHop {
                index: idx + 1,
                star_system: sys.clone(),
                star_class: star_class.clone(),
                scoopable: scoop,
                known_on_edsm: false,
                allegiance: "Uncharted".to_string(),
                population: 0,
                note: "UNEXPLORED ON EDSM — First Discovery candidate!".to_string(),
            });
        }
    }

    Ok(out)
}

pub fn fetch_eddata_galnet_news() -> Result<Vec<GalnetArticle>, String> {
    let client = build_client()?;
    let v: Value = client
        .get(EDDATA_NEWS_URL)
        .send()
        .map_err(|e| format!("EDData News request failed: {e}"))?
        .json()
        .map_err(|e| format!("Invalid EDData News JSON: {e}"))?;

    let arr = v
        .as_array()
        .or_else(|| v.get("articles").and_then(Value::as_array))
        .or_else(|| v.get("news").and_then(Value::as_array))
        .cloned()
        .unwrap_or_default();

    let articles = arr
        .into_iter()
        .take(20)
        .map(|a| GalnetArticle {
            title: a
                .get("title")
                .or_else(|| a.get("headline"))
                .and_then(Value::as_str)
                .unwrap_or("GalNet Dispatch")
                .to_string(),
            date: a
                .get("date")
                .or_else(|| a.get("publishedAt"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string(),
            summary: a
                .get("body")
                .or_else(|| a.get("summary"))
                .or_else(|| a.get("content"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .chars()
                .take(400)
                .collect(),
        })
        .collect();
    Ok(articles)
}

pub fn fetch_eddata_trade_loops(from_system: Option<&str>) -> Result<Vec<TradeLoopItem>, String> {
    let client = build_client()?;
    let mut url = Url::parse(EDDATA_TRADES_URL).map_err(|e| e.to_string())?;
    if let Some(sys) = from_system.map(str::trim).filter(|s| !s.is_empty()) {
        url.query_pairs_mut().append_pair("systemName", sys);
    }
    let v: Value = client
        .get(url)
        .send()
        .map_err(|e| format!("EDData Trade Loops request failed: {e}"))?
        .json()
        .map_err(|e| format!("Invalid EDData Trade Loops JSON: {e}"))?;

    let arr = v
        .as_array()
        .or_else(|| v.get("loops").and_then(Value::as_array))
        .or_else(|| v.get("results").and_then(Value::as_array))
        .cloned()
        .unwrap_or_default();

    let items = arr
        .into_iter()
        .take(30)
        .map(|t| TradeLoopItem {
            commodity: t
                .pointer("/leg1/commodityName")
                .or_else(|| t.pointer("/leg1/commodity"))
                .or_else(|| t.get("commodity"))
                .and_then(Value::as_str)
                .unwrap_or("Commodity")
                .to_string(),
            buy_system: t
                .pointer("/leg1/from/systemName")
                .or_else(|| t.get("buySystem"))
                .and_then(Value::as_str)
                .unwrap_or("—")
                .to_string(),
            buy_station: t
                .pointer("/leg1/from/stationName")
                .or_else(|| t.get("buyStation"))
                .and_then(Value::as_str)
                .unwrap_or("—")
                .to_string(),
            sell_system: t
                .pointer("/leg1/to/systemName")
                .or_else(|| t.get("sellSystem"))
                .and_then(Value::as_str)
                .unwrap_or("—")
                .to_string(),
            sell_station: t
                .pointer("/leg1/to/stationName")
                .or_else(|| t.get("sellStation"))
                .and_then(Value::as_str)
                .unwrap_or("—")
                .to_string(),
            profit_per_ton: t
                .get("totalProfitPerTon")
                .or_else(|| t.get("profitPerTon"))
                .or_else(|| t.get("profit"))
                .and_then(Value::as_i64)
                .unwrap_or(0),
            distance_ly: t
                .get("hopDistance")
                .or_else(|| t.get("distanceLy"))
                .or_else(|| t.get("distance"))
                .and_then(Value::as_f64)
                .unwrap_or(0.0),
        })
        .collect();
    Ok(items)
}

pub fn check_github_updates() -> Result<UpdateCheckResult, String> {
    let current = env!("CARGO_PKG_VERSION").to_string();
    let client = build_client()?;
    let resp = client
        .get(GITHUB_LATEST_RELEASE_URL)
        .send()
        .map_err(|e| format!("Update check failed: {e}"))?;

    if resp.status().as_u16() == 404 {
        return Ok(UpdateCheckResult {
            current_version: current.clone(),
            latest_version: current,
            update_available: false,
            release_url: "https://github.com/goover-dev/ELITESTARLOG/releases".to_string(),
        });
    }

    let v: Value = resp
        .json()
        .map_err(|e| format!("Invalid GitHub Release JSON: {e}"))?;
    let latest_raw = v
        .get("tag_name")
        .and_then(Value::as_str)
        .unwrap_or(&current);
    let latest = latest_raw.trim_start_matches('v').to_string();
    let release_url = v
        .get("html_url")
        .and_then(Value::as_str)
        .unwrap_or("https://github.com/goover-dev/ELITESTARLOG/releases")
        .to_string();

    Ok(UpdateCheckResult {
        update_available: latest != current && !latest.is_empty(),
        current_version: current,
        latest_version: latest,
        release_url,
    })
}

pub fn set_discord_rpc(
    state: &DiscordRpcState,
    enabled: bool,
    details: &str,
    state_line: &str,
) -> DiscordRpcStatus {
    let mut en_guard = state.enabled.lock().unwrap_or_else(|e| e.into_inner());
    let mut conn_guard = state.connected.lock().unwrap_or_else(|e| e.into_inner());
    let mut msg_guard = state.last_status.lock().unwrap_or_else(|e| e.into_inner());
    let mut client_guard = state.client.lock().unwrap_or_else(|e| e.into_inner());

    *en_guard = enabled;

    if !enabled {
        if let Some(mut c) = client_guard.take() {
            let _ = c.close();
        }
        *conn_guard = false;
        *msg_guard = "Disabled".to_string();
        return DiscordRpcStatus {
            enabled: false,
            connected: false,
            last_status: msg_guard.clone(),
        };
    }

    if client_guard.is_none() {
        match DiscordIpcClient::new(DEFAULT_DISCORD_APP_ID) {
            Ok(mut c) => match c.connect() {
                Ok(_) => {
                    *client_guard = Some(c);
                    *conn_guard = true;
                }
                Err(e) => {
                    *conn_guard = false;
                    *msg_guard = format!("Discord desktop not running ({e})");
                    return DiscordRpcStatus {
                        enabled: true,
                        connected: false,
                        last_status: msg_guard.clone(),
                    };
                }
            },
            Err(e) => {
                *conn_guard = false;
                *msg_guard = format!("Discord IPC error: {e}");
                return DiscordRpcStatus {
                    enabled: true,
                    connected: false,
                    last_status: msg_guard.clone(),
                };
            }
        }
    }

    if let Some(ref mut c) = *client_guard {
        let act = activity::Activity::new()
            .details(details)
            .state(state_line);
        match c.set_activity(act) {
            Ok(_) => {
                *conn_guard = true;
                *msg_guard = format!("Active: {details} — {state_line}");
            }
            Err(e) => {
                *conn_guard = false;
                *client_guard = None;
                *msg_guard = format!("Discord disconnected ({e})");
            }
        }
    }

    DiscordRpcStatus {
        enabled: true,
        connected: *conn_guard,
        last_status: msg_guard.clone(),
    }
}

pub fn get_discord_rpc_status(state: &DiscordRpcState) -> DiscordRpcStatus {
    DiscordRpcStatus {
        enabled: *state.enabled.lock().unwrap_or_else(|e| e.into_inner()),
        connected: *state.connected.lock().unwrap_or_else(|e| e.into_inner()),
        last_status: state
            .last_status
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone(),
    }
}

/// Haversine surface distance (meters) & initial compass bearing (0..360 deg)
#[allow(dead_code)]
pub fn compute_surface_nav(
    lat1_deg: f64,
    lon1_deg: f64,
    lat2_deg: f64,
    lon2_deg: f64,
    radius_km: f64,
) -> (f64, f64) {
    let r_m = (if radius_km > 10.0 { radius_km } else { 1500.0 }) * 1000.0;
    let lat1 = lat1_deg.to_radians();
    let lat2 = lat2_deg.to_radians();
    let dlat = (lat2_deg - lat1_deg).to_radians();
    let dlon = (lon2_deg - lon1_deg).to_radians();

    let a = (dlat / 2.0).sin().powi(2) + lat1.cos() * lat2.cos() * (dlon / 2.0).sin().powi(2);
    let c = 2.0 * a.sqrt().atan2((1.0 - a).sqrt());
    let dist_m = r_m * c;

    let y = dlon.sin() * lat2.cos();
    let x = lat1.cos() * lat2.sin() - lat1.sin() * lat2.cos() * dlon.cos();
    let bearing = (y.atan2(x).to_degrees() + 360.0) % 360.0;
    (dist_m, bearing)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_surface_haversine_distance_and_bearing() {
        // Heading due north along meridian on 1000 km radius moon
        let (dist, bearing) = compute_surface_nav(0.0, 0.0, 1.0, 0.0, 1000.0);
        assert!((dist - 17_453.29).abs() < 25.0);
        assert!(bearing < 0.1 || bearing > 359.9);
    }

    #[test]
    fn test_bgs_extract_and_report() {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE commanders (id INTEGER PRIMARY KEY AUTOINCREMENT, fid TEXT UNIQUE, name TEXT, updated_at TEXT DEFAULT '');",
        )
        .unwrap();
        migrate(&conn).unwrap();

        let mut batch = BgsBatch::default();
        let ev = json!({ "Faction": "Sol Workers" });
        extract_bgs_data("MissionCompleted", &ev, "F1", "gOOvER", "Sol", "2026-12-30T15:00:00Z", &mut batch);
        let voucher = json!({ "Type": "bounty", "Amount": 2500000, "Faction": "Sol Workers" });
        extract_bgs_data("RedeemVoucher", &voucher, "F1", "gOOvER", "Sol", "2026-12-30T15:10:00Z", &mut batch);

        let tx = conn.transaction().unwrap();
        let mut map = HashMap::new();
        save_bgs_batch(&tx, &mut map, &batch).unwrap();
        tx.commit().unwrap();

        let ov = get_bgs_overview(&conn, Some(map["F1"]), Some("2026-12-30")).unwrap();
        assert_eq!(ov.rows.len(), 1);
        assert_eq!(ov.rows[0].missions, 1);
        assert_eq!(ov.rows[0].bounties, 2_500_000);
        assert!(ov.discord_report.contains("Sol Workers"));
    }
}
