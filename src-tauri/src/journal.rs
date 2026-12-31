use crate::db::{
    BodyUpsert, CommanderUpdate, Database, EngineerUpsert, MaterialDelta, NewJournalEvent,
    OrganicUpsert, ShipUpsert,
};
use crate::exploration::{estimate_body_value, estimate_exobiology_value, organic_stage_to_count};
use crate::analytics::{extract_analytics_data, AnalyticsBatch};
use crate::crafting::{extract_mining_data, MiningBatch};
use crate::galaxy::{extract_visited_system, VisitedSystemUpsert};
use crate::intel::{extract_bgs_data, BgsBatch};
use crate::operations::{extract_operations_data, OpsBatch};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{BufRead, BufReader, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::time::{Instant, UNIX_EPOCH};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct LiveStatus {
    pub available: bool,
    pub timestamp: String,
    pub flags: u64,
    pub flags2: u64,
    pub docked: bool,
    pub landed: bool,
    pub landing_gear_down: bool,
    pub shields_up: bool,
    pub supercruise: bool,
    pub flight_assist_off: bool,
    pub hardpoints_deployed: bool,
    pub in_wing: bool,
    pub lights_on: bool,
    pub cargo_scoop_deployed: bool,
    pub silent_running: bool,
    pub scooping_fuel: bool,
    pub fsd_mass_locked: bool,
    pub fsd_charging: bool,
    pub fsd_cooldown: bool,
    pub low_fuel: bool,
    pub overheating: bool,
    pub is_in_danger: bool,
    pub being_interdicted: bool,
    pub in_main_ship: bool,
    pub in_fighter: bool,
    pub in_srv: bool,
    pub analysis_mode: bool,
    pub night_vision: bool,
    pub on_foot: bool,
    pub pips: [u8; 3],
    pub fuel_main: f64,
    pub fuel_reservoir: f64,
    pub cargo: f64,
    pub legal_state: String,
    pub balance: Option<i64>,
    pub destination_name: Option<String>,
    pub latitude: Option<f64>,
    pub longitude: Option<f64>,
    pub altitude: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NavRouteHop {
    pub star_system: String,
    pub star_class: String,
    pub star_pos: [f64; 3],
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct NavRouteData {
    pub timestamp: String,
    pub hops: Vec<NavRouteHop>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncReport {
    pub files_scanned: usize,
    pub events_added: usize,
    pub duration_ms: u128,
}

pub fn default_journal_dir() -> PathBuf {
    if let Some(home) = dirs::home_dir() {
        let ed_dir = home
            .join("Saved Games")
            .join("Frontier Developments")
            .join("Elite Dangerous");
        if ed_dir.exists() {
            return ed_dir;
        }
        return ed_dir;
    }
    PathBuf::from(".")
}

pub fn read_live_status(journal_dir: &Path) -> LiveStatus {
    let path = journal_dir.join("Status.json");
    let Ok(content) = fs::read_to_string(&path) else {
        return LiveStatus::default();
    };
    parse_status_json(&content).unwrap_or_default()
}

pub fn parse_status_json(content: &str) -> Option<LiveStatus> {
    let v: Value = serde_json::from_str(content).ok()?;
    let flags = v.get("Flags").and_then(Value::as_u64).unwrap_or(0);
    let flags2 = v.get("Flags2").and_then(Value::as_u64).unwrap_or(0);

    let pips_arr = v.get("Pips").and_then(Value::as_array);
    let pips = if let Some(arr) = pips_arr {
        [
            arr.first().and_then(Value::as_u64).unwrap_or(0) as u8,
            arr.get(1).and_then(Value::as_u64).unwrap_or(0) as u8,
            arr.get(2).and_then(Value::as_u64).unwrap_or(0) as u8,
        ]
    } else {
        [0, 0, 0]
    };

    let fuel = v.get("Fuel");
    let fuel_main = fuel.and_then(|f| f.get("FuelMain")).and_then(Value::as_f64).unwrap_or(0.0);
    let fuel_reservoir = fuel
        .and_then(|f| f.get("FuelReservoir"))
        .and_then(Value::as_f64)
        .unwrap_or(0.0);

    let dest = v
        .get("Destination")
        .and_then(|d| d.get("Name"))
        .and_then(Value::as_str)
        .map(|s| s.to_string());

    Some(LiveStatus {
        available: true,
        timestamp: v.get("timestamp").and_then(Value::as_str).unwrap_or("").to_string(),
        flags,
        flags2,
        docked: (flags & (1 << 0)) != 0,
        landed: (flags & (1 << 1)) != 0,
        landing_gear_down: (flags & (1 << 2)) != 0,
        shields_up: (flags & (1 << 3)) != 0,
        supercruise: (flags & (1 << 4)) != 0,
        flight_assist_off: (flags & (1 << 5)) != 0,
        hardpoints_deployed: (flags & (1 << 6)) != 0,
        in_wing: (flags & (1 << 7)) != 0,
        lights_on: (flags & (1 << 8)) != 0,
        cargo_scoop_deployed: (flags & (1 << 9)) != 0,
        silent_running: (flags & (1 << 10)) != 0,
        scooping_fuel: (flags & (1 << 11)) != 0,
        fsd_mass_locked: (flags & (1 << 16)) != 0,
        fsd_charging: (flags & (1 << 17)) != 0,
        fsd_cooldown: (flags & (1 << 18)) != 0,
        low_fuel: (flags & (1 << 19)) != 0,
        overheating: (flags & (1 << 20)) != 0,
        is_in_danger: (flags & (1 << 22)) != 0,
        being_interdicted: (flags & (1 << 23)) != 0,
        in_main_ship: (flags & (1 << 24)) != 0,
        in_fighter: (flags & (1 << 25)) != 0,
        in_srv: (flags & (1 << 26)) != 0,
        analysis_mode: (flags & (1 << 27)) != 0,
        night_vision: (flags & (1 << 28)) != 0,
        on_foot: (flags2 & (1 << 0)) != 0,
        pips,
        fuel_main,
        fuel_reservoir,
        cargo: v.get("Cargo").and_then(Value::as_f64).unwrap_or(0.0),
        legal_state: v.get("LegalState").and_then(Value::as_str).unwrap_or("Clean").to_string(),
        balance: v.get("Balance").and_then(Value::as_i64),
        destination_name: dest,
        latitude: v.get("Latitude").and_then(Value::as_f64),
        longitude: v.get("Longitude").and_then(Value::as_f64),
        altitude: v.get("Altitude").and_then(Value::as_f64),
    })
}

pub fn read_nav_route(journal_dir: &Path) -> NavRouteData {
    let path = journal_dir.join("NavRoute.json");
    let Ok(content) = fs::read_to_string(&path) else {
        return NavRouteData::default();
    };
    let Ok(v) = serde_json::from_str::<Value>(&content) else {
        return NavRouteData::default();
    };

    let timestamp = v.get("timestamp").and_then(Value::as_str).unwrap_or("").to_string();
    let mut hops = Vec::new();
    if let Some(arr) = v.get("Route").and_then(Value::as_array) {
        for item in arr {
            let sys = item.get("StarSystem").and_then(Value::as_str).unwrap_or("").to_string();
            let class = item.get("StarClass").and_then(Value::as_str).unwrap_or("").to_string();
            let pos_arr = item.get("StarPos").and_then(Value::as_array);
            let star_pos = if let Some(p) = pos_arr {
                [
                    p.first().and_then(Value::as_f64).unwrap_or(0.0),
                    p.get(1).and_then(Value::as_f64).unwrap_or(0.0),
                    p.get(2).and_then(Value::as_f64).unwrap_or(0.0),
                ]
            } else {
                [0.0, 0.0, 0.0]
            };
            if !sys.is_empty() {
                hops.push(NavRouteHop {
                    star_system: sys,
                    star_class: class,
                    star_pos,
                });
            }
        }
    }

    NavRouteData { timestamp, hops }
}

pub fn sync_journal_directory(db: &mut Database, journal_dir: &Path) -> Result<SyncReport, String> {
    let start = Instant::now();
    if !journal_dir.exists() {
        return Ok(SyncReport {
            files_scanned: 0,
            events_added: 0,
            duration_ms: start.elapsed().as_millis(),
        });
    }

    let mut journal_files: Vec<PathBuf> = fs::read_dir(journal_dir)
        .map_err(|e| format!("Failed to read journal directory: {}", e))?
        .filter_map(|entry| entry.ok())
        .map(|entry| entry.path())
        .filter(|path| {
            path.is_file()
                && path
                    .file_name()
                    .and_then(|n| n.to_str())
                    .map(|n| n.starts_with("Journal.") && n.ends_with(".log"))
                    .unwrap_or(false)
        })
        .collect();

    // Sort chronologically by filename (Elite uses Journal.YYYY-MM-DDTHHMMSS.01.log)
    journal_files.sort();

    let mut files_scanned = 0usize;
    let mut events_added = 0usize;

    for path in journal_files {
        let added = sync_single_journal_file(db, &path)?;
        if added > 0 {
            files_scanned += 1;
            events_added += added;
        }
    }

    Ok(SyncReport {
        files_scanned,
        events_added,
        duration_ms: start.elapsed().as_millis(),
    })
}

pub fn sync_single_journal_file(db: &mut Database, path: &Path) -> Result<usize, String> {
    let filename = path
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| "Invalid journal filename".to_string())?;

    let meta = fs::metadata(path).map_err(|e| format!("Metadata error: {}", e))?;
    let file_len = meta.len();
    let modified_at = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);

    let (mut offset, mut current_fid, mut current_name, mut current_system, mut current_station) =
        match db.get_journal_file_state(filename).map_err(|e| e.to_string())? {
            Some(state) => state,
            None => (0, String::new(), String::new(), String::new(), String::new()),
        };

    if file_len <= offset {
        return Ok(0);
    }

    let mut file = File::open(path).map_err(|e| format!("Failed to open {}: {}", filename, e))?;
    file.seek(SeekFrom::Start(offset))
        .map_err(|e| format!("Seek error: {}", e))?;

    let mut reader = BufReader::new(file);
    let mut line = String::new();
    let mut events = Vec::new();
    let mut commander_updates: HashMap<String, CommanderUpdate> = HashMap::new();
    let mut bodies: Vec<BodyUpsert> = Vec::new();
    let mut organics: Vec<OrganicUpsert> = Vec::new();
    let mut sold_organics_fids: Vec<String> = Vec::new();
    let mut ships: Vec<ShipUpsert> = Vec::new();
    let mut materials: Vec<MaterialDelta> = Vec::new();
    let mut engineers: Vec<EngineerUpsert> = Vec::new();
    let mut ops = OpsBatch::default();
    let mut visited_systems: Vec<VisitedSystemUpsert> = Vec::new();
    let mut mining = MiningBatch::default();
    let mut bgs = BgsBatch::default();
    let mut analytics_batch = AnalyticsBatch::default();

    loop {
        line.clear();
        let bytes = reader.read_line(&mut line).map_err(|e| e.to_string())?;
        if bytes == 0 {
            break;
        }

        // If the line does not end with newline yet (still being written by Elite), stop before consuming it
        if !line.ends_with('\n') && offset + (bytes as u64) == file_len {
            // Try parsing anyway; if valid JSON we accept it, otherwise wait for next write
            if serde_json::from_str::<Value>(line.trim()).is_err() {
                break;
            }
        }

        offset += bytes as u64;
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }

        let Ok(v) = serde_json::from_str::<Value>(trimmed) else {
            continue;
        };

        let event_type = v.get("event").and_then(Value::as_str).unwrap_or("Unknown").to_string();
        let timestamp = v.get("timestamp").and_then(Value::as_str).unwrap_or("").to_string();

        // Update rolling context
        if let Some(fid) = v.get("FID").and_then(Value::as_str) {
            if !fid.is_empty() {
                current_fid = fid.to_string();
            }
        }
        if event_type == "Commander" || event_type == "LoadGame" {
            if let Some(name) = v
                .get("Name")
                .or_else(|| v.get("Commander"))
                .and_then(Value::as_str)
            {
                if !name.is_empty() {
                    current_name = name.to_string();
                }
            }
        }
        if let Some(sys) = v.get("StarSystem").and_then(Value::as_str) {
            if !sys.is_empty() {
                current_system = sys.to_string();
            }
        }
        if event_type == "Undocked" || event_type == "FSDJump" || event_type == "SupercruiseEntry" {
            current_station.clear();
        } else if let Some(st) = v.get("StationName").and_then(Value::as_str) {
            if !st.is_empty() {
                current_station = st.to_string();
            }
        }

        let fid_key = if current_fid.is_empty() {
            "DEFAULT".to_string()
        } else {
            current_fid.clone()
        };

        // Accumulate commander state updates
        apply_commander_update(&mut commander_updates, &fid_key, &current_name, &event_type, &timestamp, &v);

        // Extract exploration bodies & exobiology scans
        extract_exploration_data(
            &event_type,
            &v,
            &fid_key,
            &current_name,
            &current_system,
            &timestamp,
            &mut bodies,
            &mut organics,
            &mut sold_organics_fids,
        );

        extract_fleet_data(
            &event_type,
            &v,
            &fid_key,
            &current_name,
            &current_system,
            &current_station,
            &timestamp,
            &mut ships,
            &mut materials,
            &mut engineers,
        );

        extract_operations_data(
            &event_type,
            &v,
            &fid_key,
            &current_name,
            &current_system,
            &current_station,
            &timestamp,
            &mut ops,
        );

        extract_visited_system(
            &event_type,
            &v,
            &fid_key,
            &current_name,
            &timestamp,
            &mut visited_systems,
        );

        extract_mining_data(
            &event_type,
            &v,
            &fid_key,
            &current_name,
            &current_system,
            &timestamp,
            &mut mining,
        );

        extract_bgs_data(
            &event_type,
            &v,
            &fid_key,
            &current_name,
            &current_system,
            &timestamp,
            &mut bgs,
        );

        extract_analytics_data(
            &event_type,
            &v,
            &fid_key,
            &current_name,
            &current_system,
            &timestamp,
            &mut analytics_batch,
        );

        let category = classify_event(&event_type).to_string();
        let summary = summarize_event(&event_type, &v, &current_system, &current_station);

        events.push(NewJournalEvent {
            commander_fid: fid_key,
            commander_name: current_name.clone(),
            timestamp,
            event_type,
            category,
            star_system: current_system.clone(),
            station_name: current_station.clone(),
            summary,
            raw_json: trimmed.to_string(),
        });
    }

    if events.is_empty() {
        return Ok(0);
    }

    let inserted = db
        .save_journal_batch(
            filename,
            offset,
            modified_at,
            &current_fid,
            &current_name,
            &current_system,
            &current_station,
            &events,
            &commander_updates,
            &bodies,
            &organics,
            &sold_organics_fids,
            &ships,
            &materials,
            &engineers,
            &ops,
            &visited_systems,
            &mining,
            &bgs,
            &analytics_batch,
        )
        .map_err(|e| e.to_string())?;

    Ok(inserted)
}

fn extract_exploration_data(
    event_type: &str,
    v: &Value,
    fid: &str,
    cmdr_name: &str,
    current_system: &str,
    timestamp: &str,
    bodies: &mut Vec<BodyUpsert>,
    organics: &mut Vec<OrganicUpsert>,
    sold_organics_fids: &mut Vec<String>,
) {
    let sys = v
        .get("StarSystem")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .unwrap_or(current_system);

    match event_type {
        "Scan" => {
            let body_name = v.get("BodyName").and_then(Value::as_str).unwrap_or("").to_string();
            if body_name.is_empty() || sys.is_empty() {
                return;
            }
            let body_id = v.get("BodyID").and_then(Value::as_i64).unwrap_or(0);
            let is_star = v.get("StarType").is_some();
            let is_planet = v.get("PlanetClass").is_some();
            let body_kind = if is_star {
                "Star"
            } else if is_planet {
                "Planet"
            } else {
                "Belt"
            };
            let sub_type = v
                .get("PlanetClass")
                .or_else(|| v.get("StarType"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let distance_ls = v.get("DistanceFromArrivalLS").and_then(Value::as_f64).unwrap_or(0.0);
            let mass_em = v
                .get("MassEM")
                .or_else(|| v.get("StellarMass"))
                .and_then(Value::as_f64)
                .unwrap_or(0.0);
            let radius_km = v.get("Radius").and_then(Value::as_f64).unwrap_or(0.0) / 1000.0;
            let terraform_state = v
                .get("TerraformState")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let landable = v.get("Landable").and_then(Value::as_bool).unwrap_or(false);
            let atmosphere = v
                .get("AtmosphereType")
                .or_else(|| v.get("Atmosphere"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let volcanism = v.get("Volcanism").and_then(Value::as_str).unwrap_or("").to_string();
            let was_discovered = v.get("WasDiscovered").and_then(Value::as_bool).unwrap_or(false);
            let was_mapped = v.get("WasMapped").and_then(Value::as_bool).unwrap_or(false);

            let est = estimate_body_value(
                body_kind,
                &sub_type,
                mass_em,
                !terraform_state.is_empty(),
                was_discovered,
                was_mapped,
                false,
                false,
            );

            bodies.push(BodyUpsert {
                commander_fid: fid.to_string(),
                commander_name: cmdr_name.to_string(),
                star_system: sys.to_string(),
                body_id,
                body_name,
                body_kind: body_kind.to_string(),
                sub_type,
                distance_ls,
                mass_em,
                radius_km,
                terraform_state,
                landable,
                atmosphere,
                volcanism,
                was_discovered,
                was_mapped,
                is_mapped: false,
                bio_signals: None,
                geo_signals: None,
                estimated_value: est,
                scanned_at: timestamp.to_string(),
            });
        }
        "SAAScanComplete" => {
            let body_name = v.get("BodyName").and_then(Value::as_str).unwrap_or("").to_string();
            if body_name.is_empty() || sys.is_empty() {
                return;
            }
            let body_id = v.get("BodyID").and_then(Value::as_i64).unwrap_or(0);
            let probes = v.get("ProbesUsed").and_then(Value::as_i64).unwrap_or(99);
            let target = v.get("EfficiencyTarget").and_then(Value::as_i64).unwrap_or(0);
            let efficient = target > 0 && probes <= target;

            // Boost value conservatively if prior scan wasn't in same batch; full recompute on next Scan
            let boost_val = if efficient { 120_000 } else { 90_000 };

            bodies.push(BodyUpsert {
                commander_fid: fid.to_string(),
                commander_name: cmdr_name.to_string(),
                star_system: sys.to_string(),
                body_id,
                body_name,
                body_kind: "Planet".to_string(),
                sub_type: String::new(),
                distance_ls: 0.0,
                mass_em: 0.0,
                radius_km: 0.0,
                terraform_state: String::new(),
                landable: false,
                atmosphere: String::new(),
                volcanism: String::new(),
                was_discovered: false,
                was_mapped: false,
                is_mapped: true,
                bio_signals: None,
                geo_signals: None,
                estimated_value: boost_val,
                scanned_at: timestamp.to_string(),
            });
        }
        "SAASignalsFound" | "FSSBodySignals" => {
            let body_name = v.get("BodyName").and_then(Value::as_str).unwrap_or("").to_string();
            if body_name.is_empty() || sys.is_empty() {
                return;
            }
            let body_id = v.get("BodyID").and_then(Value::as_i64).unwrap_or(0);
            let mut bio: Option<i64> = None;
            let mut geo: Option<i64> = None;
            if let Some(signals) = v.get("Signals").and_then(Value::as_array) {
                for sig in signals {
                    let stype = sig.get("Type").and_then(Value::as_str).unwrap_or("");
                    let count = sig.get("Count").and_then(Value::as_i64).unwrap_or(0);
                    if stype.contains("Biological") {
                        bio = Some(count);
                    } else if stype.contains("Geological") {
                        geo = Some(count);
                    }
                }
            }
            if bio.is_some() || geo.is_some() {
                bodies.push(BodyUpsert {
                    commander_fid: fid.to_string(),
                    commander_name: cmdr_name.to_string(),
                    star_system: sys.to_string(),
                    body_id,
                    body_name,
                    body_kind: "Planet".to_string(),
                    sub_type: String::new(),
                    distance_ls: 0.0,
                    mass_em: 0.0,
                    radius_km: 0.0,
                    terraform_state: String::new(),
                    landable: false,
                    atmosphere: String::new(),
                    volcanism: String::new(),
                    was_discovered: false,
                    was_mapped: false,
                    is_mapped: false,
                    bio_signals: bio,
                    geo_signals: geo,
                    estimated_value: 0,
                    scanned_at: timestamp.to_string(),
                });
            }
        }
        "ScanOrganic" => {
            let species = v
                .get("Species_Localised")
                .or_else(|| v.get("Species"))
                .and_then(Value::as_str)
                .unwrap_or("Unknown Species")
                .to_string();
            let genus = v
                .get("Genus_Localised")
                .or_else(|| v.get("Genus"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let variant = v
                .get("Variant_Localised")
                .or_else(|| v.get("Variant"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let scan_type = v
                .get("ScanType")
                .and_then(Value::as_str)
                .unwrap_or("Log")
                .to_string();
            let body_name = v
                .get("Body")
                .and_then(Value::as_i64)
                .map(|id| format!("Body #{}", id))
                .unwrap_or_else(|| "Surface".to_string());

            let samples_count = organic_stage_to_count(&scan_type);
            let estimated_value = estimate_exobiology_value(&species);

            organics.push(OrganicUpsert {
                commander_fid: fid.to_string(),
                commander_name: cmdr_name.to_string(),
                star_system: sys.to_string(),
                body_name,
                genus,
                species,
                variant,
                scan_type,
                samples_count,
                estimated_value,
                scanned_at: timestamp.to_string(),
            });
        }
        "SellOrganicData" => {
            sold_organics_fids.push(fid.to_string());
        }
        _ => {}
    }
}

fn extract_fleet_data(
    event_type: &str,
    v: &Value,
    fid: &str,
    cmdr_name: &str,
    current_system: &str,
    current_station: &str,
    timestamp: &str,
    ships: &mut Vec<ShipUpsert>,
    materials: &mut Vec<MaterialDelta>,
    engineers: &mut Vec<EngineerUpsert>,
) {
    match event_type {
        "Loadout" => {
            let ship_id = v.get("ShipID").and_then(Value::as_i64).unwrap_or(0);
            let ship_type = v.get("Ship").and_then(Value::as_str).unwrap_or("").to_string();
            let ship_name = v.get("ShipName").and_then(Value::as_str).unwrap_or("").to_string();
            let ship_ident = v.get("ShipIdent").and_then(Value::as_str).unwrap_or("").to_string();
            let hull_value = v.get("HullValue").and_then(Value::as_i64).unwrap_or(0);
            let modules_value = v.get("ModulesValue").and_then(Value::as_i64).unwrap_or(0);
            let rebuy = v.get("Rebuy").and_then(Value::as_i64).unwrap_or(0);
            let unladen_mass = v.get("UnladenMass").and_then(Value::as_f64).unwrap_or(0.0);
            let cargo_capacity = v.get("CargoCapacity").and_then(Value::as_i64).unwrap_or(0);
            let max_jump_range = v.get("MaxJumpRange").and_then(Value::as_f64).unwrap_or(0.0);
            let modules_json = v.get("Modules").map(|m| m.to_string());

            ships.push(ShipUpsert {
                commander_fid: fid.to_string(),
                commander_name: cmdr_name.to_string(),
                ship_id,
                ship_type,
                ship_name,
                ship_ident,
                hull_value,
                modules_value,
                rebuy,
                unladen_mass,
                cargo_capacity,
                max_jump_range,
                location_system: current_system.to_string(),
                location_station: current_station.to_string(),
                modules_json,
                is_current: true,
                updated_at: timestamp.to_string(),
            });
        }
        "StoredShips" => {
            let here_sys = v
                .get("StarSystem")
                .and_then(Value::as_str)
                .unwrap_or(current_system);
            let here_st = v
                .get("StationName")
                .and_then(Value::as_str)
                .unwrap_or(current_station);

            if let Some(arr) = v.get("ShipsHere").and_then(Value::as_array) {
                for item in arr {
                    let ship_id = item.get("ShipID").and_then(Value::as_i64).unwrap_or(0);
                    let ship_type = item
                        .get("ShipType_Localised")
                        .or_else(|| item.get("ShipType"))
                        .and_then(Value::as_str)
                        .unwrap_or("")
                        .to_string();
                    let ship_name = item.get("Name").and_then(Value::as_str).unwrap_or("").to_string();
                    let val = item.get("Value").and_then(Value::as_i64).unwrap_or(0);
                    ships.push(ShipUpsert {
                        commander_fid: fid.to_string(),
                        commander_name: cmdr_name.to_string(),
                        ship_id,
                        ship_type,
                        ship_name,
                        ship_ident: String::new(),
                        hull_value: val,
                        modules_value: 0,
                        rebuy: 0,
                        unladen_mass: 0.0,
                        cargo_capacity: 0,
                        max_jump_range: 0.0,
                        location_system: here_sys.to_string(),
                        location_station: here_st.to_string(),
                        modules_json: None,
                        is_current: false,
                        updated_at: timestamp.to_string(),
                    });
                }
            }

            if let Some(arr) = v.get("ShipsRemote").and_then(Value::as_array) {
                for item in arr {
                    let ship_id = item.get("ShipID").and_then(Value::as_i64).unwrap_or(0);
                    let ship_type = item
                        .get("ShipType_Localised")
                        .or_else(|| item.get("ShipType"))
                        .and_then(Value::as_str)
                        .unwrap_or("")
                        .to_string();
                    let ship_name = item.get("Name").and_then(Value::as_str).unwrap_or("").to_string();
                    let val = item.get("Value").and_then(Value::as_i64).unwrap_or(0);
                    let sys = item.get("StarSystem").and_then(Value::as_str).unwrap_or("").to_string();
                    ships.push(ShipUpsert {
                        commander_fid: fid.to_string(),
                        commander_name: cmdr_name.to_string(),
                        ship_id,
                        ship_type,
                        ship_name,
                        ship_ident: String::new(),
                        hull_value: val,
                        modules_value: 0,
                        rebuy: 0,
                        unladen_mass: 0.0,
                        cargo_capacity: 0,
                        max_jump_range: 0.0,
                        location_system: sys,
                        location_station: String::new(),
                        modules_json: None,
                        is_current: false,
                        updated_at: timestamp.to_string(),
                    });
                }
            }
        }
        "Materials" => {
            for (json_key, cat_label) in [
                ("Raw", "Raw"),
                ("Manufactured", "Manufactured"),
                ("Encoded", "Encoded"),
            ] {
                if let Some(arr) = v.get(json_key).and_then(Value::as_array) {
                    for item in arr {
                        let name = item.get("Name").and_then(Value::as_str).unwrap_or("").to_string();
                        if name.is_empty() {
                            continue;
                        }
                        let loc = item
                            .get("Name_Localised")
                            .and_then(Value::as_str)
                            .unwrap_or("")
                            .to_string();
                        let count = item.get("Count").and_then(Value::as_i64).unwrap_or(0);
                        materials.push(MaterialDelta {
                            commander_fid: fid.to_string(),
                            commander_name: cmdr_name.to_string(),
                            category: cat_label.to_string(),
                            name,
                            localised_name: loc,
                            count,
                            is_absolute: true,
                            updated_at: timestamp.to_string(),
                        });
                    }
                }
            }
        }
        "ShipLocker" => {
            for (json_key, cat_label) in [
                ("Items", "Odyssey Item"),
                ("Components", "Odyssey Component"),
                ("Data", "Odyssey Data"),
            ] {
                if let Some(arr) = v.get(json_key).and_then(Value::as_array) {
                    for item in arr {
                        let name = item.get("Name").and_then(Value::as_str).unwrap_or("").to_string();
                        if name.is_empty() {
                            continue;
                        }
                        let loc = item
                            .get("Name_Localised")
                            .and_then(Value::as_str)
                            .unwrap_or("")
                            .to_string();
                        let count = item.get("Count").and_then(Value::as_i64).unwrap_or(0);
                        materials.push(MaterialDelta {
                            commander_fid: fid.to_string(),
                            commander_name: cmdr_name.to_string(),
                            category: cat_label.to_string(),
                            name,
                            localised_name: loc,
                            count,
                            is_absolute: true,
                            updated_at: timestamp.to_string(),
                        });
                    }
                }
            }
        }
        "MaterialCollected" | "MaterialDiscarded" => {
            let name = v.get("Name").and_then(Value::as_str).unwrap_or("").to_string();
            if name.is_empty() {
                return;
            }
            let loc = v.get("Name_Localised").and_then(Value::as_str).unwrap_or("").to_string();
            let cat = v.get("Category").and_then(Value::as_str).unwrap_or("Raw").to_string();
            let raw_count = v.get("Count").and_then(Value::as_i64).unwrap_or(0);
            let delta = if event_type == "MaterialDiscarded" { -raw_count } else { raw_count };
            materials.push(MaterialDelta {
                commander_fid: fid.to_string(),
                commander_name: cmdr_name.to_string(),
                category: cat,
                name,
                localised_name: loc,
                count: delta,
                is_absolute: false,
                updated_at: timestamp.to_string(),
            });
        }
        "EngineerProgress" => {
            if let Some(arr) = v.get("Engineers").and_then(Value::as_array) {
                for item in arr {
                    let eng_id = item.get("EngineerID").and_then(Value::as_i64).unwrap_or(0);
                    let name = item.get("Engineer").and_then(Value::as_str).unwrap_or("").to_string();
                    if eng_id == 0 || name.is_empty() {
                        continue;
                    }
                    let progress = item.get("Progress").and_then(Value::as_str).unwrap_or("Known").to_string();
                    let rank = item.get("Rank").and_then(Value::as_i64).unwrap_or(0);
                    let rank_progress = item.get("RankProgress").and_then(Value::as_i64).unwrap_or(0);
                    engineers.push(EngineerUpsert {
                        commander_fid: fid.to_string(),
                        commander_name: cmdr_name.to_string(),
                        engineer_id: eng_id,
                        name,
                        progress,
                        rank,
                        rank_progress,
                        updated_at: timestamp.to_string(),
                    });
                }
            } else if let Some(eng_id) = v.get("EngineerID").and_then(Value::as_i64) {
                let name = v.get("Engineer").and_then(Value::as_str).unwrap_or("").to_string();
                let progress = v.get("Progress").and_then(Value::as_str).unwrap_or("Known").to_string();
                let rank = v.get("Rank").and_then(Value::as_i64).unwrap_or(0);
                let rank_progress = v.get("RankProgress").and_then(Value::as_i64).unwrap_or(0);
                if !name.is_empty() {
                    engineers.push(EngineerUpsert {
                        commander_fid: fid.to_string(),
                        commander_name: cmdr_name.to_string(),
                        engineer_id: eng_id,
                        name,
                        progress,
                        rank,
                        rank_progress,
                        updated_at: timestamp.to_string(),
                    });
                }
            }
        }
        _ => {}
    }
}

fn apply_commander_update(
    updates: &mut HashMap<String, CommanderUpdate>,
    fid: &str,
    current_name: &str,
    event_type: &str,
    timestamp: &str,
    v: &Value,
) {
    let entry = updates.entry(fid.to_string()).or_insert_with(|| CommanderUpdate {
        updated_at: timestamp.to_string(),
        ..Default::default()
    });

    if timestamp > entry.updated_at.as_str() {
        entry.updated_at = timestamp.to_string();
    }
    if !current_name.is_empty() {
        entry.name = Some(current_name.to_string());
    }

    match event_type {
        "LoadGame" => {
            if let Some(c) = v.get("Credits").and_then(Value::as_i64) {
                entry.credits = Some(c);
            }
            if let Some(l) = v.get("Loan").and_then(Value::as_i64) {
                entry.loan = Some(l);
            }
            if let Some(s) = v.get("ShipName").and_then(Value::as_str) {
                entry.ship_name = Some(s.to_string());
            }
            if let Some(s) = v.get("ShipIdent").and_then(Value::as_str) {
                entry.ship_ident = Some(s.to_string());
            }
            if let Some(s) = v.get("Ship_Localised").or_else(|| v.get("Ship")).and_then(Value::as_str) {
                entry.ship_type = Some(s.to_string());
            }
            if let Some(m) = v.get("GameMode").and_then(Value::as_str) {
                entry.game_mode = Some(m.to_string());
            }
        }
        "Loadout" => {
            if let Some(s) = v.get("ShipName").and_then(Value::as_str) {
                entry.ship_name = Some(s.to_string());
            }
            if let Some(s) = v.get("ShipIdent").and_then(Value::as_str) {
                entry.ship_ident = Some(s.to_string());
            }
            if let Some(s) = v.get("Ship").and_then(Value::as_str) {
                entry.ship_type = Some(s.to_string());
            }
        }
        "Location" | "FSDJump" | "CarrierJump" => {
            if let Some(sys) = v.get("StarSystem").and_then(Value::as_str) {
                entry.last_system = Some(sys.to_string());
            }
            if let Some(body) = v.get("Body").and_then(Value::as_str) {
                entry.last_body = Some(body.to_string());
            }
            if let Some(st) = v.get("StationName").and_then(Value::as_str) {
                entry.last_station = Some(st.to_string());
            } else if event_type == "FSDJump" {
                entry.last_station = Some(String::new());
            }
            if let Some(pos) = v.get("StarPos").and_then(Value::as_array) {
                if pos.len() == 3 {
                    entry.star_pos = Some([
                        pos[0].as_f64().unwrap_or(0.0),
                        pos[1].as_f64().unwrap_or(0.0),
                        pos[2].as_f64().unwrap_or(0.0),
                    ]);
                }
            }
        }
        "Docked" => {
            if let Some(st) = v.get("StationName").and_then(Value::as_str) {
                entry.last_station = Some(st.to_string());
            }
            if let Some(sys) = v.get("StarSystem").and_then(Value::as_str) {
                entry.last_system = Some(sys.to_string());
            }
        }
        "Undocked" => {
            entry.last_station = Some(String::new());
        }
        "Rank" => {
            entry.rank_combat = v.get("Combat").and_then(Value::as_i64);
            entry.rank_trade = v.get("Trade").and_then(Value::as_i64);
            entry.rank_explore = v.get("Explore").and_then(Value::as_i64);
            entry.rank_exobiologist = v.get("Exobiologist").and_then(Value::as_i64);
            entry.rank_mercenary = v.get("Mercenary").and_then(Value::as_i64);
        }
        _ => {}
    }
}

pub fn classify_event(event_type: &str) -> &'static str {
    match event_type {
        "FSDJump" | "CarrierJump" | "Location" | "Docked" | "Undocked" | "StartJump"
        | "SupercruiseEntry" | "SupercruiseExit" | "ApproachBody" | "LeaveBody" | "Touchdown"
        | "Liftoff" | "DockingRequested" | "DockingGranted" | "DockingDenied" | "NavRoute"
        | "FSDTarget" => "navigation",

        "Scan" | "FSSDiscoveryScan" | "FSSAllBodiesFound" | "FSSSignalDiscovered"
        | "SAAScanComplete" | "SAASignalsFound" | "ScanOrganic" | "CodexEntry"
        | "SellExplorationData" | "MultiSellExplorationData" | "SellOrganicData"
        | "NavBeaconScan" => "scan",

        "Bounty" | "FactionKillBond" | "Interdicted" | "Interdiction" | "EscapeInterdiction"
        | "UnderAttack" | "ShipTargeted" | "ShieldState" | "HullDamage" | "Died" | "FighterDestroyed"
        | "PVPKill" | "RedeemVoucher" => "combat",

        "MarketBuy" | "MarketSell" | "Market" | "Cargo" | "CollectCargo" | "EjectCargo"
        | "MiningRefined" | "ProspectedAsteroid" | "AsteroidCracked" | "BuyTradeData" => "trade",

        "MissionAccepted" | "MissionCompleted" | "MissionRedirected" | "MissionAbandoned"
        | "MissionFailed" | "Missions" | "CommunityGoal" => "missions",

        "Loadout" | "ShipyardBuy" | "ShipyardSell" | "ShipyardSwap" | "ModuleBuy" | "ModuleSell"
        | "ModuleStore" | "ModuleRetrieve" | "EngineerCraft" | "EngineerProgress" | "Synthesis"
        | "MaterialCollected" | "MaterialTrade" | "Materials" | "RefuelAll" | "RepairAll"
        | "RestockVehicle" | "FuelScoop" | "SuitLoadout" => "ship",

        "CarrierStats" | "CarrierJumpRequest" | "CarrierFinance" | "CarrierDepositFuel"
        | "Powerplay" | "PowerplayMerits" | "ColonisationConstructionDepot" => "fleet",

        _ => "system",
    }
}

pub fn summarize_event(event_type: &str, v: &Value, current_system: &str, current_station: &str) -> String {
    match event_type {
        "FSDJump" | "CarrierJump" => {
            let sys = v.get("StarSystem").and_then(Value::as_str).unwrap_or(current_system);
            let dist = v.get("JumpDist").and_then(Value::as_f64);
            match dist {
                Some(d) => format!("Jumped to {} ({:.2} ly)", sys, d),
                None => format!("Jumped to {}", sys),
            }
        }
        "Location" => {
            let sys = v.get("StarSystem").and_then(Value::as_str).unwrap_or(current_system);
            let st = v.get("StationName").and_then(Value::as_str).unwrap_or("");
            if st.is_empty() {
                format!("Located in {}", sys)
            } else {
                format!("Located at {} ({})", st, sys)
            }
        }
        "Docked" => {
            let st = v.get("StationName").and_then(Value::as_str).unwrap_or(current_station);
            let st_type = v.get("StationType").and_then(Value::as_str).unwrap_or("");
            if st_type.is_empty() {
                format!("Docked at {}", st)
            } else {
                format!("Docked at {} ({})", st, st_type)
            }
        }
        "Undocked" => {
            let st = v.get("StationName").and_then(Value::as_str).unwrap_or("station");
            format!("Undocked from {}", st)
        }
        "LoadGame" => {
            let cmdr = v.get("Commander").and_then(Value::as_str).unwrap_or("CMDR");
            let ship = v.get("Ship_Localised").or_else(|| v.get("Ship")).and_then(Value::as_str).unwrap_or("Ship");
            let mode = v.get("GameMode").and_then(Value::as_str).unwrap_or("");
            format!("CMDR {} logged in ({} · {})", cmdr, ship, mode)
        }
        "Scan" => {
            let body = v.get("BodyName").and_then(Value::as_str).unwrap_or("Body");
            let kind = v
                .get("PlanetClass")
                .or_else(|| v.get("StarType"))
                .and_then(Value::as_str)
                .unwrap_or("Object");
            format!("Scanned {} ({})", body, kind)
        }
        "FSSDiscoveryScan" => {
            let bodies = v.get("BodyCount").and_then(Value::as_i64).unwrap_or(0);
            format!("Honked system — {} bodies detected", bodies)
        }
        "SAAScanComplete" => {
            let body = v.get("BodyName").and_then(Value::as_str).unwrap_or("Body");
            let probes = v.get("ProbesUsed").and_then(Value::as_i64).unwrap_or(0);
            format!("Mapped {} ({} probes)", body, probes)
        }
        "ScanOrganic" => {
            let species = v
                .get("Species_Localised")
                .or_else(|| v.get("Species"))
                .and_then(Value::as_str)
                .unwrap_or("Organic");
            let stage = v.get("ScanType").and_then(Value::as_str).unwrap_or("Scan");
            format!("Exobiology {}: {}", stage, species)
        }
        "MarketBuy" | "MarketSell" => {
            let verb = if event_type == "MarketBuy" { "Bought" } else { "Sold" };
            let count = v.get("Count").and_then(Value::as_i64).unwrap_or(0);
            let item = v
                .get("Type_Localised")
                .or_else(|| v.get("Type"))
                .and_then(Value::as_str)
                .unwrap_or("Commodity");
            let total = v.get("TotalCost").or_else(|| v.get("TotalSale")).and_then(Value::as_i64).unwrap_or(0);
            format!("{} {}× {} ({} CR)", verb, count, item, total)
        }
        "MissionAccepted" | "MissionCompleted" => {
            let name = v.get("LocalisedName").or_else(|| v.get("Name")).and_then(Value::as_str).unwrap_or("Mission");
            let action = if event_type == "MissionAccepted" { "Accepted" } else { "Completed" };
            format!("{}: {}", action, name)
        }
        "Bounty" => {
            let target = v.get("Target_Localised").or_else(|| v.get("Target")).and_then(Value::as_str).unwrap_or("Target");
            let reward = v.get("TotalReward").and_then(Value::as_i64).unwrap_or(0);
            format!("Bounty on {} (+{} CR)", target, reward)
        }
        "FuelScoop" => {
            let scooped = v.get("Scooped").and_then(Value::as_f64).unwrap_or(0.0);
            format!("Scooped {:.2} t fuel", scooped)
        }
        "ReceiveText" => {
            let from = v.get("From_Localised").or_else(|| v.get("From")).and_then(Value::as_str).unwrap_or("Comms");
            let msg = v.get("Message_Localised").or_else(|| v.get("Message")).and_then(Value::as_str).unwrap_or("");
            format!("{}: {}", from, msg)
        }
        _ => {
            if !current_system.is_empty() {
                format!("{} in {}", event_type, current_system)
            } else {
                event_type.to_string()
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_status_flags() {
        let json = r#"{
            "timestamp": "2026-12-30T15:00:00Z",
            "Flags": 16777229,
            "Flags2": 0,
            "Pips": [4, 8, 0],
            "Fuel": { "FuelMain": 31.5, "FuelReservoir": 0.42 },
            "Cargo": 12.0,
            "LegalState": "Clean",
            "Balance": 500000000
        }"#;
        let status = parse_status_json(json).unwrap();
        assert!(status.available);
        assert!(status.docked);
        assert!(status.landing_gear_down);
        assert!(status.shields_up);
        assert!(status.in_main_ship);
        assert!(!status.supercruise);
        assert_eq!(status.pips, [4, 8, 0]);
        assert!((status.fuel_main - 31.5).abs() < 0.001);
        assert_eq!(status.balance, Some(500_000_000));
    }

    #[test]
    fn test_classify_and_summarize() {
        assert_eq!(classify_event("FSDJump"), "navigation");
        assert_eq!(classify_event("ScanOrganic"), "scan");
        assert_eq!(classify_event("Bounty"), "combat");

        let v: Value = serde_json::from_str(r#"{"event":"FSDJump","StarSystem":"Shinrarta Dezhra","JumpDist":42.35}"#).unwrap();
        assert_eq!(
            summarize_event("FSDJump", &v, "", ""),
            "Jumped to Shinrarta Dezhra (42.35 ly)"
        );
    }
}
