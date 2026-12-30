use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MissionRecord {
    pub id: i64,
    pub mission_id: i64,
    pub name: String,
    pub faction: String,
    pub destination_system: String,
    pub destination_station: String,
    pub target_faction: String,
    pub kill_count: i64,
    pub reward: i64,
    pub expiry: String,
    pub status: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LedgerEntryRecord {
    pub id: i64,
    pub timestamp: String,
    pub event_type: String,
    pub category: String,
    pub amount: i64,
    pub star_system: String,
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CarrierRecord {
    pub carrier_id: i64,
    pub callsign: String,
    pub name: String,
    pub current_system: String,
    pub fuel_level: i64,
    pub jump_range_curr: f64,
    pub jump_range_max: f64,
    pub balance: i64,
    pub reserve_balance: i64,
    pub available_balance: i64,
    pub docking_access: String,
    pub space_used: i64,
    pub space_free: i64,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ColonisationSiteRecord {
    pub id: i64,
    pub market_id: i64,
    pub star_system: String,
    pub station_name: String,
    pub progress: f64,
    pub complete: bool,
    pub failed: bool,
    pub resources_json: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FactionRecord {
    pub id: i64,
    pub name: String,
    pub allegiance: String,
    pub government: String,
    pub state: String,
    pub influence: f64,
    pub reputation: f64,
    pub star_system: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PowerplayRecord {
    pub power: String,
    pub rank: i64,
    pub merits: i64,
    pub time_pledged: i64,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SuitWeaponRecord {
    pub id: i64,
    pub item_kind: String,
    pub item_id: String,
    pub name: String,
    pub class_grade: i64,
    pub mods_json: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OperationsOverview {
    pub missions: Vec<MissionRecord>,
    pub ledger: Vec<LedgerEntryRecord>,
    pub total_income: i64,
    pub total_expense: i64,
    pub net_profit: i64,
    pub carrier: Option<CarrierRecord>,
    pub colonisation_sites: Vec<ColonisationSiteRecord>,
    pub factions: Vec<FactionRecord>,
    pub powerplay: Option<PowerplayRecord>,
    pub suits_weapons: Vec<SuitWeaponRecord>,
}

#[derive(Debug, Default)]
pub struct OpsBatch {
    pub missions: Vec<MissionOp>,
    pub ledger: Vec<LedgerOp>,
    pub carriers: Vec<CarrierOp>,
    pub colonisation: Vec<ColonisationOp>,
    pub factions: Vec<FactionOp>,
    pub powerplay: Vec<PowerplayOp>,
    pub suits_weapons: Vec<SuitWeaponOp>,
}

#[derive(Debug, Clone)]
pub struct MissionOp {
    pub fid: String,
    pub cmdr_name: String,
    pub mission_id: i64,
    pub name: Option<String>,
    pub faction: Option<String>,
    pub destination_system: Option<String>,
    pub destination_station: Option<String>,
    pub target_faction: Option<String>,
    pub kill_count: Option<i64>,
    pub reward: Option<i64>,
    pub expiry: Option<String>,
    pub status: String,
    pub updated_at: String,
}

#[derive(Debug, Clone)]
pub struct LedgerOp {
    pub fid: String,
    pub cmdr_name: String,
    pub timestamp: String,
    pub event_type: String,
    pub category: String,
    pub amount: i64,
    pub star_system: String,
    pub description: String,
}

#[derive(Debug, Clone)]
pub struct CarrierOp {
    pub fid: String,
    pub cmdr_name: String,
    pub carrier_id: Option<i64>,
    pub callsign: Option<String>,
    pub name: Option<String>,
    pub current_system: Option<String>,
    pub fuel_level: Option<i64>,
    pub jump_range_curr: Option<f64>,
    pub jump_range_max: Option<f64>,
    pub balance: Option<i64>,
    pub reserve_balance: Option<i64>,
    pub available_balance: Option<i64>,
    pub docking_access: Option<String>,
    pub space_used: Option<i64>,
    pub space_free: Option<i64>,
    pub updated_at: String,
}

#[derive(Debug, Clone)]
pub struct ColonisationOp {
    pub fid: String,
    pub cmdr_name: String,
    pub market_id: i64,
    pub star_system: String,
    pub station_name: String,
    pub progress: f64,
    pub complete: bool,
    pub failed: bool,
    pub resources_json: String,
    pub updated_at: String,
}

#[derive(Debug, Clone)]
pub struct FactionOp {
    pub fid: String,
    pub cmdr_name: String,
    pub name: String,
    pub allegiance: String,
    pub government: String,
    pub state: String,
    pub influence: f64,
    pub reputation: f64,
    pub star_system: String,
    pub updated_at: String,
}

#[derive(Debug, Clone)]
pub struct PowerplayOp {
    pub fid: String,
    pub cmdr_name: String,
    pub power: Option<String>,
    pub rank: Option<i64>,
    pub merits: Option<i64>,
    pub merits_delta: Option<i64>,
    pub time_pledged: Option<i64>,
    pub clear: bool,
    pub updated_at: String,
}

#[derive(Debug, Clone)]
pub struct SuitWeaponOp {
    pub fid: String,
    pub cmdr_name: String,
    pub item_kind: String,
    pub item_id: String,
    pub name: String,
    pub class_grade: i64,
    pub mods_json: String,
    pub updated_at: String,
}

pub fn migrate(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS missions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            mission_id INTEGER NOT NULL,
            name TEXT NOT NULL DEFAULT '',
            faction TEXT NOT NULL DEFAULT '',
            destination_system TEXT NOT NULL DEFAULT '',
            destination_station TEXT NOT NULL DEFAULT '',
            target_faction TEXT NOT NULL DEFAULT '',
            kill_count INTEGER NOT NULL DEFAULT 0,
            reward INTEGER NOT NULL DEFAULT 0,
            expiry TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'Active',
            updated_at TEXT NOT NULL DEFAULT '',
            UNIQUE(commander_id, mission_id),
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS ledger_entries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            timestamp TEXT NOT NULL,
            event_type TEXT NOT NULL,
            category TEXT NOT NULL,
            amount INTEGER NOT NULL,
            star_system TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_ledger_cmdr_ts ON ledger_entries(commander_id, timestamp DESC, id DESC);

        CREATE TABLE IF NOT EXISTS carrier_state (
            commander_id INTEGER PRIMARY KEY,
            carrier_id INTEGER NOT NULL DEFAULT 0,
            callsign TEXT NOT NULL DEFAULT '',
            name TEXT NOT NULL DEFAULT '',
            current_system TEXT NOT NULL DEFAULT '',
            fuel_level INTEGER NOT NULL DEFAULT 0,
            jump_range_curr REAL NOT NULL DEFAULT 0,
            jump_range_max REAL NOT NULL DEFAULT 500,
            balance INTEGER NOT NULL DEFAULT 0,
            reserve_balance INTEGER NOT NULL DEFAULT 0,
            available_balance INTEGER NOT NULL DEFAULT 0,
            docking_access TEXT NOT NULL DEFAULT 'all',
            space_used INTEGER NOT NULL DEFAULT 0,
            space_free INTEGER NOT NULL DEFAULT 25000,
            updated_at TEXT NOT NULL DEFAULT '',
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS colonisation_sites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            market_id INTEGER NOT NULL,
            star_system TEXT NOT NULL DEFAULT '',
            station_name TEXT NOT NULL DEFAULT '',
            progress REAL NOT NULL DEFAULT 0,
            complete INTEGER NOT NULL DEFAULT 0,
            failed INTEGER NOT NULL DEFAULT 0,
            resources_json TEXT NOT NULL DEFAULT '[]',
            updated_at TEXT NOT NULL DEFAULT '',
            UNIQUE(commander_id, market_id),
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS factions_state (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            allegiance TEXT NOT NULL DEFAULT '',
            government TEXT NOT NULL DEFAULT '',
            state TEXT NOT NULL DEFAULT '',
            influence REAL NOT NULL DEFAULT 0,
            reputation REAL NOT NULL DEFAULT 0,
            star_system TEXT NOT NULL DEFAULT '',
            updated_at TEXT NOT NULL DEFAULT '',
            UNIQUE(commander_id, name),
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS powerplay_state (
            commander_id INTEGER PRIMARY KEY,
            power TEXT NOT NULL DEFAULT '',
            rank INTEGER NOT NULL DEFAULT 0,
            merits INTEGER NOT NULL DEFAULT 0,
            time_pledged INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL DEFAULT '',
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS suits_weapons (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            item_kind TEXT NOT NULL,
            item_id TEXT NOT NULL,
            name TEXT NOT NULL,
            class_grade INTEGER NOT NULL DEFAULT 1,
            mods_json TEXT NOT NULL DEFAULT '[]',
            updated_at TEXT NOT NULL DEFAULT '',
            UNIQUE(commander_id, item_kind, item_id),
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );",
    )
}

pub fn reset_tables(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "DELETE FROM suits_weapons;
         DELETE FROM powerplay_state;
         DELETE FROM factions_state;
         DELETE FROM colonisation_sites;
         DELETE FROM carrier_state;
         DELETE FROM ledger_entries;
         DELETE FROM missions;",
    )
}

pub fn extract_operations_data(
    event_type: &str,
    v: &Value,
    fid: &str,
    cmdr_name: &str,
    current_system: &str,
    current_station: &str,
    timestamp: &str,
    batch: &mut OpsBatch,
) {
    let sys = v
        .get("StarSystem")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .unwrap_or(current_system);

    match event_type {
        "MissionAccepted" => {
            if let Some(mid) = v.get("MissionID").and_then(Value::as_i64) {
                let name = v
                    .get("LocalisedName")
                    .or_else(|| v.get("Name"))
                    .and_then(Value::as_str)
                    .unwrap_or("Mission")
                    .to_string();
                batch.missions.push(MissionOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    mission_id: mid,
                    name: Some(name),
                    faction: v.get("Faction").and_then(Value::as_str).map(str::to_string),
                    destination_system: v
                        .get("DestinationSystem")
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    destination_station: v
                        .get("DestinationStation")
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    target_faction: v
                        .get("TargetFaction")
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    kill_count: v.get("KillCount").and_then(Value::as_i64),
                    reward: v.get("Reward").and_then(Value::as_i64),
                    expiry: v.get("Expiry").and_then(Value::as_str).map(str::to_string),
                    status: "Active".to_string(),
                    updated_at: timestamp.to_string(),
                });
            }
        }
        "MissionCompleted" => {
            let reward = v.get("Reward").and_then(Value::as_i64).unwrap_or(0);
            let name = v
                .get("LocalisedName")
                .or_else(|| v.get("Name"))
                .and_then(Value::as_str)
                .unwrap_or("Mission")
                .to_string();
            if let Some(mid) = v.get("MissionID").and_then(Value::as_i64) {
                batch.missions.push(MissionOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    mission_id: mid,
                    name: Some(name.clone()),
                    faction: v.get("Faction").and_then(Value::as_str).map(str::to_string),
                    destination_system: None,
                    destination_station: None,
                    target_faction: None,
                    kill_count: None,
                    reward: Some(reward),
                    expiry: None,
                    status: "Completed".to_string(),
                    updated_at: timestamp.to_string(),
                });
            }
            if reward > 0 {
                batch.ledger.push(LedgerOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    timestamp: timestamp.to_string(),
                    event_type: event_type.to_string(),
                    category: "Missions".to_string(),
                    amount: reward,
                    star_system: sys.to_string(),
                    description: format!("Completed: {name}"),
                });
            }
        }
        "MissionFailed" | "MissionAbandoned" => {
            if let Some(mid) = v.get("MissionID").and_then(Value::as_i64) {
                batch.missions.push(MissionOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    mission_id: mid,
                    name: None,
                    faction: None,
                    destination_system: None,
                    destination_station: None,
                    target_faction: None,
                    kill_count: None,
                    reward: None,
                    expiry: None,
                    status: if event_type == "MissionFailed" {
                        "Failed".to_string()
                    } else {
                        "Abandoned".to_string()
                    },
                    updated_at: timestamp.to_string(),
                });
            }
        }
        "MissionRedirected" => {
            if let Some(mid) = v.get("MissionID").and_then(Value::as_i64) {
                batch.missions.push(MissionOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    mission_id: mid,
                    name: None,
                    faction: None,
                    destination_system: v
                        .get("NewDestinationSystem")
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    destination_station: v
                        .get("NewDestinationStation")
                        .and_then(Value::as_str)
                        .map(str::to_string),
                    target_faction: None,
                    kill_count: None,
                    reward: None,
                    expiry: None,
                    status: "Active".to_string(),
                    updated_at: timestamp.to_string(),
                });
            }
        }
        // --- Financial Ledger events ---
        "RedeemVoucher" => {
            let amt = v.get("Amount").and_then(Value::as_i64).unwrap_or(0);
            let kind = v.get("Type").and_then(Value::as_str).unwrap_or("Voucher");
            if amt > 0 {
                batch.ledger.push(LedgerOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    timestamp: timestamp.to_string(),
                    event_type: event_type.to_string(),
                    category: "Combat".to_string(),
                    amount: amt,
                    star_system: sys.to_string(),
                    description: format!("Redeemed {kind}"),
                });
            }
        }
        "MarketSell" => {
            let total = v.get("TotalSale").and_then(Value::as_i64).unwrap_or(0);
            let item = v
                .get("Type_Localised")
                .or_else(|| v.get("Type"))
                .and_then(Value::as_str)
                .unwrap_or("Commodity");
            let count = v.get("Count").and_then(Value::as_i64).unwrap_or(1);
            if total > 0 {
                batch.ledger.push(LedgerOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    timestamp: timestamp.to_string(),
                    event_type: event_type.to_string(),
                    category: "Trade".to_string(),
                    amount: total,
                    star_system: sys.to_string(),
                    description: format!("Sold {count}x {item}"),
                });
            }
        }
        "MarketBuy" => {
            let total = v.get("TotalCost").and_then(Value::as_i64).unwrap_or(0);
            let item = v
                .get("Type_Localised")
                .or_else(|| v.get("Type"))
                .and_then(Value::as_str)
                .unwrap_or("Commodity");
            let count = v.get("Count").and_then(Value::as_i64).unwrap_or(1);
            if total > 0 {
                batch.ledger.push(LedgerOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    timestamp: timestamp.to_string(),
                    event_type: event_type.to_string(),
                    category: "Trade".to_string(),
                    amount: -total,
                    star_system: sys.to_string(),
                    description: format!("Bought {count}x {item}"),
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
                batch.ledger.push(LedgerOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    timestamp: timestamp.to_string(),
                    event_type: event_type.to_string(),
                    category: "Exploration".to_string(),
                    amount: total,
                    star_system: sys.to_string(),
                    description: "Universal Cartographics payout".to_string(),
                });
            }
        }
        "SellOrganicData" => {
            let total: i64 = v
                .get("BioData")
                .and_then(Value::as_array)
                .map(|arr| {
                    arr.iter()
                        .map(|e| {
                            e.get("Value").and_then(Value::as_i64).unwrap_or(0)
                                + e.get("Bonus").and_then(Value::as_i64).unwrap_or(0)
                        })
                        .sum()
                })
                .unwrap_or(0);
            if total > 0 {
                batch.ledger.push(LedgerOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    timestamp: timestamp.to_string(),
                    event_type: event_type.to_string(),
                    category: "Exobiology".to_string(),
                    amount: total,
                    star_system: sys.to_string(),
                    description: "Vista Genomics payout".to_string(),
                });
            }
        }
        "ShipyardBuy" | "ModuleBuy" | "RefuelAll" | "RepairAll" | "Resurrect" => {
            let cost = v
                .get("ShipPrice")
                .or_else(|| v.get("BuyPrice"))
                .or_else(|| v.get("Cost"))
                .and_then(Value::as_i64)
                .unwrap_or(0);
            if cost > 0 {
                batch.ledger.push(LedgerOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    timestamp: timestamp.to_string(),
                    event_type: event_type.to_string(),
                    category: "Ship & Maintenance".to_string(),
                    amount: -cost,
                    star_system: sys.to_string(),
                    description: event_type.to_string(),
                });
            }
        }
        "ShipyardSell" | "ModuleSell" => {
            let price = v
                .get("ShipPrice")
                .or_else(|| v.get("SellPrice"))
                .and_then(Value::as_i64)
                .unwrap_or(0);
            if price > 0 {
                batch.ledger.push(LedgerOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    timestamp: timestamp.to_string(),
                    event_type: event_type.to_string(),
                    category: "Ship & Maintenance".to_string(),
                    amount: price,
                    star_system: sys.to_string(),
                    description: event_type.to_string(),
                });
            }
        }
        // --- Fleet Carrier ---
        "CarrierStats" => {
            batch.carriers.push(CarrierOp {
                fid: fid.to_string(),
                cmdr_name: cmdr_name.to_string(),
                carrier_id: v.get("CarrierID").and_then(Value::as_i64),
                callsign: v.get("Callsign").and_then(Value::as_str).map(str::to_string),
                name: v.get("Name").and_then(Value::as_str).map(str::to_string),
                current_system: None,
                fuel_level: v.get("FuelLevel").and_then(Value::as_i64),
                jump_range_curr: v.get("JumpRangeCurr").and_then(Value::as_f64),
                jump_range_max: v.get("JumpRangeMax").and_then(Value::as_f64),
                balance: v.pointer("/Finance/CarrierBalance").and_then(Value::as_i64),
                reserve_balance: v.pointer("/Finance/ReserveBalance").and_then(Value::as_i64),
                available_balance: v
                    .pointer("/Finance/AvailableBalance")
                    .and_then(Value::as_i64),
                docking_access: v
                    .get("DockingAccess")
                    .and_then(Value::as_str)
                    .map(str::to_string),
                space_used: v.pointer("/SpaceUsage/TotalCapacity").and_then(|tot| {
                    let free = v.pointer("/SpaceUsage/FreeSpace").and_then(Value::as_i64).unwrap_or(0);
                    tot.as_i64().map(|t| (t - free).max(0))
                }),
                space_free: v.pointer("/SpaceUsage/FreeSpace").and_then(Value::as_i64),
                updated_at: timestamp.to_string(),
            });
        }
        "CarrierJump" => {
            batch.carriers.push(CarrierOp {
                fid: fid.to_string(),
                cmdr_name: cmdr_name.to_string(),
                carrier_id: None,
                callsign: None,
                name: v.get("StationName").and_then(Value::as_str).map(str::to_string),
                current_system: v
                    .get("StarSystem")
                    .and_then(Value::as_str)
                    .map(str::to_string),
                fuel_level: None,
                jump_range_curr: None,
                jump_range_max: None,
                balance: None,
                reserve_balance: None,
                available_balance: None,
                docking_access: None,
                space_used: None,
                space_free: None,
                updated_at: timestamp.to_string(),
            });
        }
        "CarrierDepositFuel" => {
            batch.carriers.push(CarrierOp {
                fid: fid.to_string(),
                cmdr_name: cmdr_name.to_string(),
                carrier_id: v.get("CarrierID").and_then(Value::as_i64),
                callsign: None,
                name: None,
                current_system: None,
                fuel_level: v.get("Total").and_then(Value::as_i64),
                jump_range_curr: None,
                jump_range_max: None,
                balance: None,
                reserve_balance: None,
                available_balance: None,
                docking_access: None,
                space_used: None,
                space_free: None,
                updated_at: timestamp.to_string(),
            });
        }
        "CarrierFinance" => {
            batch.carriers.push(CarrierOp {
                fid: fid.to_string(),
                cmdr_name: cmdr_name.to_string(),
                carrier_id: v.get("CarrierID").and_then(Value::as_i64),
                callsign: None,
                name: None,
                current_system: None,
                fuel_level: None,
                jump_range_curr: None,
                jump_range_max: None,
                balance: v.get("CarrierBalance").and_then(Value::as_i64),
                reserve_balance: v.get("ReserveBalance").and_then(Value::as_i64),
                available_balance: v.get("AvailableBalance").and_then(Value::as_i64),
                docking_access: None,
                space_used: None,
                space_free: None,
                updated_at: timestamp.to_string(),
            });
        }
        // --- System Colonisation ---
        "ColonisationConstructionDepot" => {
            let market_id = v.get("MarketID").and_then(Value::as_i64).unwrap_or(0);
            if market_id > 0 {
                let resources = v
                    .get("ResourcesRequired")
                    .cloned()
                    .unwrap_or_else(|| Value::Array(vec![]));
                batch.colonisation.push(ColonisationOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    market_id,
                    star_system: sys.to_string(),
                    station_name: current_station.to_string(),
                    progress: v
                        .get("ConstructionProgress")
                        .and_then(Value::as_f64)
                        .unwrap_or(0.0),
                    complete: v
                        .get("ConstructionComplete")
                        .and_then(Value::as_bool)
                        .unwrap_or(false),
                    failed: v
                        .get("ConstructionFailed")
                        .and_then(Value::as_bool)
                        .unwrap_or(false),
                    resources_json: serde_json::to_string(&resources)
                        .unwrap_or_else(|_| "[]".to_string()),
                    updated_at: timestamp.to_string(),
                });
            }
        }
        // --- Factions (FSDJump / Location) ---
        "FSDJump" | "Location" => {
            if let Some(arr) = v.get("Factions").and_then(Value::as_array) {
                for f in arr {
                    let name = f.get("Name").and_then(Value::as_str).unwrap_or("");
                    if name.is_empty() {
                        continue;
                    }
                    batch.factions.push(FactionOp {
                        fid: fid.to_string(),
                        cmdr_name: cmdr_name.to_string(),
                        name: name.to_string(),
                        allegiance: f
                            .get("Allegiance")
                            .and_then(Value::as_str)
                            .unwrap_or("")
                            .to_string(),
                        government: f
                            .get("Government")
                            .and_then(Value::as_str)
                            .unwrap_or("")
                            .to_string(),
                        state: f
                            .get("FactionState")
                            .and_then(Value::as_str)
                            .unwrap_or("None")
                            .to_string(),
                        influence: f.get("Influence").and_then(Value::as_f64).unwrap_or(0.0),
                        reputation: f.get("MyReputation").and_then(Value::as_f64).unwrap_or(0.0),
                        star_system: sys.to_string(),
                        updated_at: timestamp.to_string(),
                    });
                }
            }
        }
        // --- Powerplay 2.0 ---
        "Powerplay" => {
            batch.powerplay.push(PowerplayOp {
                fid: fid.to_string(),
                cmdr_name: cmdr_name.to_string(),
                power: v.get("Power").and_then(Value::as_str).map(str::to_string),
                rank: v.get("Rank").and_then(Value::as_i64),
                merits: v.get("Merits").and_then(Value::as_i64),
                merits_delta: None,
                time_pledged: v.get("TimePledged").and_then(Value::as_i64),
                clear: false,
                updated_at: timestamp.to_string(),
            });
        }
        "PowerplayJoin" => {
            batch.powerplay.push(PowerplayOp {
                fid: fid.to_string(),
                cmdr_name: cmdr_name.to_string(),
                power: v.get("Power").and_then(Value::as_str).map(str::to_string),
                rank: Some(1),
                merits: Some(0),
                merits_delta: None,
                time_pledged: Some(0),
                clear: false,
                updated_at: timestamp.to_string(),
            });
        }
        "PowerplayLeave" => {
            batch.powerplay.push(PowerplayOp {
                fid: fid.to_string(),
                cmdr_name: cmdr_name.to_string(),
                power: None,
                rank: None,
                merits: None,
                merits_delta: None,
                time_pledged: None,
                clear: true,
                updated_at: timestamp.to_string(),
            });
        }
        "PowerplayMerits" => {
            batch.powerplay.push(PowerplayOp {
                fid: fid.to_string(),
                cmdr_name: cmdr_name.to_string(),
                power: v.get("Power").and_then(Value::as_str).map(str::to_string),
                rank: None,
                merits: v.get("TotalMerits").and_then(Value::as_i64),
                merits_delta: v.get("MeritsGained").and_then(Value::as_i64),
                time_pledged: None,
                clear: false,
                updated_at: timestamp.to_string(),
            });
        }
        "PowerplayRank" => {
            batch.powerplay.push(PowerplayOp {
                fid: fid.to_string(),
                cmdr_name: cmdr_name.to_string(),
                power: v.get("Power").and_then(Value::as_str).map(str::to_string),
                rank: v.get("Rank").and_then(Value::as_i64),
                merits: None,
                merits_delta: None,
                time_pledged: None,
                clear: false,
                updated_at: timestamp.to_string(),
            });
        }
        // --- Odyssey Suits & Weapons ---
        "SuitLoadout" => {
            let suit_id = v
                .get("SuitID")
                .map(|x| x.to_string())
                .unwrap_or_else(|| "suit".to_string());
            let suit_name = v
                .get("SuitName_Localised")
                .or_else(|| v.get("SuitName"))
                .and_then(Value::as_str)
                .unwrap_or("Flight Suit")
                .to_string();
            let suit_mods = v
                .get("SuitMods")
                .cloned()
                .unwrap_or_else(|| Value::Array(vec![]));
            let grade = extract_class_grade(&suit_name);
            batch.suits_weapons.push(SuitWeaponOp {
                fid: fid.to_string(),
                cmdr_name: cmdr_name.to_string(),
                item_kind: "suit".to_string(),
                item_id: suit_id,
                name: suit_name,
                class_grade: grade,
                mods_json: serde_json::to_string(&suit_mods).unwrap_or_else(|_| "[]".to_string()),
                updated_at: timestamp.to_string(),
            });

            if let Some(modules) = v.get("Modules").and_then(Value::as_array) {
                for m in modules {
                    let wid = m
                        .get("SuitModuleID")
                        .map(|x| x.to_string())
                        .unwrap_or_default();
                    let wname = m
                        .get("ModuleName_Localised")
                        .or_else(|| m.get("ModuleName"))
                        .and_then(Value::as_str)
                        .unwrap_or("")
                        .to_string();
                    if wid.is_empty() || wname.is_empty() {
                        continue;
                    }
                    let wclass = m.get("Class").and_then(Value::as_i64).unwrap_or(1);
                    let wmods = m
                        .get("WeaponMods")
                        .cloned()
                        .unwrap_or_else(|| Value::Array(vec![]));
                    batch.suits_weapons.push(SuitWeaponOp {
                        fid: fid.to_string(),
                        cmdr_name: cmdr_name.to_string(),
                        item_kind: "weapon".to_string(),
                        item_id: wid,
                        name: wname,
                        class_grade: wclass,
                        mods_json: serde_json::to_string(&wmods)
                            .unwrap_or_else(|_| "[]".to_string()),
                        updated_at: timestamp.to_string(),
                    });
                }
            }
        }
        "UpgradeSuit" | "BuySuit" => {
            let sid = v.get("SuitID").map(|x| x.to_string()).unwrap_or_default();
            let sname = v
                .get("Name_Localised")
                .or_else(|| v.get("Name"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            if !sid.is_empty() && !sname.is_empty() {
                let class = v.get("Class").and_then(Value::as_i64).unwrap_or(1);
                batch.suits_weapons.push(SuitWeaponOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    item_kind: "suit".to_string(),
                    item_id: sid,
                    name: sname,
                    class_grade: class,
                    mods_json: "[]".to_string(),
                    updated_at: timestamp.to_string(),
                });
            }
        }
        "UpgradeWeapon" | "BuyWeapon" => {
            let wid = v
                .get("SuitModuleID")
                .map(|x| x.to_string())
                .unwrap_or_default();
            let wname = v
                .get("Name_Localised")
                .or_else(|| v.get("Name"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            if !wid.is_empty() && !wname.is_empty() {
                let class = v.get("Class").and_then(Value::as_i64).unwrap_or(1);
                batch.suits_weapons.push(SuitWeaponOp {
                    fid: fid.to_string(),
                    cmdr_name: cmdr_name.to_string(),
                    item_kind: "weapon".to_string(),
                    item_id: wid,
                    name: wname,
                    class_grade: class,
                    mods_json: "[]".to_string(),
                    updated_at: timestamp.to_string(),
                });
            }
        }
        _ => {}
    }
}

fn extract_class_grade(name: &str) -> i64 {
    for g in (1..=5).rev() {
        if name.contains(&format!("Grade {g}")) || name.contains(&format!("Class {g}")) {
            return g;
        }
    }
    1
}

pub fn save_ops_batch(
    tx: &Transaction<'_>,
    fid_to_id: &mut HashMap<String, i64>,
    ops: &OpsBatch,
) -> rusqlite::Result<()> {
    let mut resolve = |fid: &str, name: &str| -> rusqlite::Result<i64> {
        if let Some(&id) = fid_to_id.get(fid) {
            return Ok(id);
        }
        if let Some(id) = tx
            .query_row("SELECT id FROM commanders WHERE fid = ?1", params![fid], |r| {
                r.get::<_, i64>(0)
            })
            .optional()?
        {
            fid_to_id.insert(fid.to_string(), id);
            return Ok(id);
        }
        let safe_name = if name.is_empty() { "Unknown CMDR" } else { name };
        tx.execute(
            "INSERT INTO commanders (fid, name) VALUES (?1, ?2)",
            params![fid, safe_name],
        )?;
        let id = tx.last_insert_rowid();
        fid_to_id.insert(fid.to_string(), id);
        Ok(id)
    };

    for m in &ops.missions {
        let cid = resolve(&m.fid, &m.cmdr_name)?;
        tx.execute(
            "INSERT INTO missions (
                commander_id, mission_id, name, faction, destination_system, destination_station,
                target_faction, kill_count, reward, expiry, status, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
             ON CONFLICT(commander_id, mission_id) DO UPDATE SET
                name = CASE WHEN excluded.name != '' THEN excluded.name ELSE missions.name END,
                faction = CASE WHEN excluded.faction != '' THEN excluded.faction ELSE missions.faction END,
                destination_system = CASE WHEN excluded.destination_system != '' THEN excluded.destination_system ELSE missions.destination_system END,
                destination_station = CASE WHEN excluded.destination_station != '' THEN excluded.destination_station ELSE missions.destination_station END,
                target_faction = CASE WHEN excluded.target_faction != '' THEN excluded.target_faction ELSE missions.target_faction END,
                kill_count = CASE WHEN excluded.kill_count > 0 THEN excluded.kill_count ELSE missions.kill_count END,
                reward = CASE WHEN excluded.reward > 0 THEN excluded.reward ELSE missions.reward END,
                expiry = CASE WHEN excluded.expiry != '' THEN excluded.expiry ELSE missions.expiry END,
                status = excluded.status,
                updated_at = excluded.updated_at",
            params![
                cid,
                m.mission_id,
                m.name.as_deref().unwrap_or(""),
                m.faction.as_deref().unwrap_or(""),
                m.destination_system.as_deref().unwrap_or(""),
                m.destination_station.as_deref().unwrap_or(""),
                m.target_faction.as_deref().unwrap_or(""),
                m.kill_count.unwrap_or(0),
                m.reward.unwrap_or(0),
                m.expiry.as_deref().unwrap_or(""),
                m.status,
                m.updated_at,
            ],
        )?;
    }

    for l in &ops.ledger {
        let cid = resolve(&l.fid, &l.cmdr_name)?;
        tx.execute(
            "INSERT INTO ledger_entries (commander_id, timestamp, event_type, category, amount, star_system, description)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![cid, l.timestamp, l.event_type, l.category, l.amount, l.star_system, l.description],
        )?;
    }

    for c in &ops.carriers {
        let cid = resolve(&c.fid, &c.cmdr_name)?;
        tx.execute(
            "INSERT INTO carrier_state (
                commander_id, carrier_id, callsign, name, current_system, fuel_level,
                jump_range_curr, jump_range_max, balance, reserve_balance, available_balance,
                docking_access, space_used, space_free, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)
             ON CONFLICT(commander_id) DO UPDATE SET
                carrier_id = COALESCE(?16, carrier_state.carrier_id),
                callsign = COALESCE(?17, carrier_state.callsign),
                name = COALESCE(?18, carrier_state.name),
                current_system = COALESCE(?19, carrier_state.current_system),
                fuel_level = COALESCE(?20, carrier_state.fuel_level),
                jump_range_curr = COALESCE(?21, carrier_state.jump_range_curr),
                jump_range_max = COALESCE(?22, carrier_state.jump_range_max),
                balance = COALESCE(?23, carrier_state.balance),
                reserve_balance = COALESCE(?24, carrier_state.reserve_balance),
                available_balance = COALESCE(?25, carrier_state.available_balance),
                docking_access = COALESCE(?26, carrier_state.docking_access),
                space_used = COALESCE(?27, carrier_state.space_used),
                space_free = COALESCE(?28, carrier_state.space_free),
                updated_at = excluded.updated_at",
            params![
                cid,
                c.carrier_id.unwrap_or(0),
                c.callsign.as_deref().unwrap_or(""),
                c.name.as_deref().unwrap_or(""),
                c.current_system.as_deref().unwrap_or(""),
                c.fuel_level.unwrap_or(0),
                c.jump_range_curr.unwrap_or(0.0),
                c.jump_range_max.unwrap_or(500.0),
                c.balance.unwrap_or(0),
                c.reserve_balance.unwrap_or(0),
                c.available_balance.unwrap_or(0),
                c.docking_access.as_deref().unwrap_or("all"),
                c.space_used.unwrap_or(0),
                c.space_free.unwrap_or(25000),
                c.updated_at,
                c.carrier_id,
                c.callsign,
                c.name,
                c.current_system,
                c.fuel_level,
                c.jump_range_curr,
                c.jump_range_max,
                c.balance,
                c.reserve_balance,
                c.available_balance,
                c.docking_access,
                c.space_used,
                c.space_free,
            ],
        )?;
    }

    for s in &ops.colonisation {
        let cid = resolve(&s.fid, &s.cmdr_name)?;
        tx.execute(
            "INSERT INTO colonisation_sites (
                commander_id, market_id, star_system, station_name, progress, complete, failed, resources_json, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
             ON CONFLICT(commander_id, market_id) DO UPDATE SET
                star_system = CASE WHEN excluded.star_system != '' THEN excluded.star_system ELSE colonisation_sites.star_system END,
                station_name = CASE WHEN excluded.station_name != '' THEN excluded.station_name ELSE colonisation_sites.station_name END,
                progress = excluded.progress,
                complete = excluded.complete,
                failed = excluded.failed,
                resources_json = excluded.resources_json,
                updated_at = excluded.updated_at",
            params![
                cid,
                s.market_id,
                s.star_system,
                s.station_name,
                s.progress,
                if s.complete { 1 } else { 0 },
                if s.failed { 1 } else { 0 },
                s.resources_json,
                s.updated_at,
            ],
        )?;
    }

    for f in &ops.factions {
        let cid = resolve(&f.fid, &f.cmdr_name)?;
        tx.execute(
            "INSERT INTO factions_state (
                commander_id, name, allegiance, government, state, influence, reputation, star_system, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
             ON CONFLICT(commander_id, name) DO UPDATE SET
                allegiance = excluded.allegiance,
                government = excluded.government,
                state = excluded.state,
                influence = excluded.influence,
                reputation = excluded.reputation,
                star_system = excluded.star_system,
                updated_at = excluded.updated_at",
            params![
                cid,
                f.name,
                f.allegiance,
                f.government,
                f.state,
                f.influence,
                f.reputation,
                f.star_system,
                f.updated_at,
            ],
        )?;
    }

    for p in &ops.powerplay {
        let cid = resolve(&p.fid, &p.cmdr_name)?;
        if p.clear {
            tx.execute("DELETE FROM powerplay_state WHERE commander_id = ?1", params![cid])?;
            continue;
        }
        tx.execute(
            "INSERT INTO powerplay_state (commander_id, power, rank, merits, time_pledged, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(commander_id) DO UPDATE SET
                power = COALESCE(?7, powerplay_state.power),
                rank = COALESCE(?8, powerplay_state.rank),
                merits = CASE
                    WHEN ?9 IS NOT NULL THEN ?9
                    WHEN ?10 IS NOT NULL THEN powerplay_state.merits + ?10
                    ELSE powerplay_state.merits
                END,
                time_pledged = COALESCE(?11, powerplay_state.time_pledged),
                updated_at = excluded.updated_at",
            params![
                cid,
                p.power.as_deref().unwrap_or(""),
                p.rank.unwrap_or(0),
                p.merits.unwrap_or(0),
                p.time_pledged.unwrap_or(0),
                p.updated_at,
                p.power,
                p.rank,
                p.merits,
                p.merits_delta,
                p.time_pledged,
            ],
        )?;
    }

    for sw in &ops.suits_weapons {
        let cid = resolve(&sw.fid, &sw.cmdr_name)?;
        tx.execute(
            "INSERT INTO suits_weapons (commander_id, item_kind, item_id, name, class_grade, mods_json, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT(commander_id, item_kind, item_id) DO UPDATE SET
                name = excluded.name,
                class_grade = CASE WHEN excluded.class_grade > suits_weapons.class_grade THEN excluded.class_grade ELSE suits_weapons.class_grade END,
                mods_json = CASE WHEN excluded.mods_json != '[]' THEN excluded.mods_json ELSE suits_weapons.mods_json END,
                updated_at = excluded.updated_at",
            params![
                cid,
                sw.item_kind,
                sw.item_id,
                sw.name,
                sw.class_grade,
                sw.mods_json,
                sw.updated_at,
            ],
        )?;
    }

    Ok(())
}

pub fn get_operations_overview(
    conn: &Connection,
    commander_id: Option<i64>,
) -> rusqlite::Result<OperationsOverview> {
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
                return Ok(OperationsOverview {
                    missions: vec![],
                    ledger: vec![],
                    total_income: 0,
                    total_expense: 0,
                    net_profit: 0,
                    carrier: None,
                    colonisation_sites: vec![],
                    factions: vec![],
                    powerplay: None,
                    suits_weapons: vec![],
                });
            }
        },
    };

    let mut m_stmt = conn.prepare(
        "SELECT id, mission_id, name, faction, destination_system, destination_station,
                target_faction, kill_count, reward, expiry, status, updated_at
         FROM missions WHERE commander_id = ?1
         ORDER BY CASE WHEN status = 'Active' THEN 0 ELSE 1 END, updated_at DESC
         LIMIT 200",
    )?;
    let missions = m_stmt
        .query_map(params![cid], |r| {
            Ok(MissionRecord {
                id: r.get(0)?,
                mission_id: r.get(1)?,
                name: r.get(2)?,
                faction: r.get(3)?,
                destination_system: r.get(4)?,
                destination_station: r.get(5)?,
                target_faction: r.get(6)?,
                kill_count: r.get(7)?,
                reward: r.get(8)?,
                expiry: r.get(9)?,
                status: r.get(10)?,
                updated_at: r.get(11)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut l_stmt = conn.prepare(
        "SELECT id, timestamp, event_type, category, amount, star_system, description
         FROM ledger_entries WHERE commander_id = ?1
         ORDER BY timestamp DESC, id DESC LIMIT 250",
    )?;
    let ledger = l_stmt
        .query_map(params![cid], |r| {
            Ok(LedgerEntryRecord {
                id: r.get(0)?,
                timestamp: r.get(1)?,
                event_type: r.get(2)?,
                category: r.get(3)?,
                amount: r.get(4)?,
                star_system: r.get(5)?,
                description: r.get(6)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let (total_income, total_expense): (i64, i64) = conn.query_row(
        "SELECT
            COALESCE(SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END), 0),
            COALESCE(SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END), 0)
         FROM ledger_entries WHERE commander_id = ?1",
        params![cid],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )?;

    let carrier = conn
        .query_row(
            "SELECT carrier_id, callsign, name, current_system, fuel_level, jump_range_curr,
                    jump_range_max, balance, reserve_balance, available_balance,
                    docking_access, space_used, space_free, updated_at
             FROM carrier_state WHERE commander_id = ?1",
            params![cid],
            |r| {
                Ok(CarrierRecord {
                    carrier_id: r.get(0)?,
                    callsign: r.get(1)?,
                    name: r.get(2)?,
                    current_system: r.get(3)?,
                    fuel_level: r.get(4)?,
                    jump_range_curr: r.get(5)?,
                    jump_range_max: r.get(6)?,
                    balance: r.get(7)?,
                    reserve_balance: r.get(8)?,
                    available_balance: r.get(9)?,
                    docking_access: r.get(10)?,
                    space_used: r.get(11)?,
                    space_free: r.get(12)?,
                    updated_at: r.get(13)?,
                })
            },
        )
        .optional()?;

    let mut c_stmt = conn.prepare(
        "SELECT id, market_id, star_system, station_name, progress, complete, failed, resources_json, updated_at
         FROM colonisation_sites WHERE commander_id = ?1
         ORDER BY complete ASC, updated_at DESC",
    )?;
    let colonisation_sites = c_stmt
        .query_map(params![cid], |r| {
            Ok(ColonisationSiteRecord {
                id: r.get(0)?,
                market_id: r.get(1)?,
                star_system: r.get(2)?,
                station_name: r.get(3)?,
                progress: r.get(4)?,
                complete: r.get::<_, i64>(5)? != 0,
                failed: r.get::<_, i64>(6)? != 0,
                resources_json: r.get(7)?,
                updated_at: r.get(8)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut f_stmt = conn.prepare(
        "SELECT id, name, allegiance, government, state, influence, reputation, star_system, updated_at
         FROM factions_state WHERE commander_id = ?1
         ORDER BY reputation DESC, influence DESC LIMIT 150",
    )?;
    let factions = f_stmt
        .query_map(params![cid], |r| {
            Ok(FactionRecord {
                id: r.get(0)?,
                name: r.get(1)?,
                allegiance: r.get(2)?,
                government: r.get(3)?,
                state: r.get(4)?,
                influence: r.get(5)?,
                reputation: r.get(6)?,
                star_system: r.get(7)?,
                updated_at: r.get(8)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let powerplay = conn
        .query_row(
            "SELECT power, rank, merits, time_pledged, updated_at
             FROM powerplay_state WHERE commander_id = ?1",
            params![cid],
            |r| {
                Ok(PowerplayRecord {
                    power: r.get(0)?,
                    rank: r.get(1)?,
                    merits: r.get(2)?,
                    time_pledged: r.get(3)?,
                    updated_at: r.get(4)?,
                })
            },
        )
        .optional()?;

    let mut sw_stmt = conn.prepare(
        "SELECT id, item_kind, item_id, name, class_grade, mods_json, updated_at
         FROM suits_weapons WHERE commander_id = ?1
         ORDER BY item_kind ASC, class_grade DESC, name ASC",
    )?;
    let suits_weapons = sw_stmt
        .query_map(params![cid], |r| {
            Ok(SuitWeaponRecord {
                id: r.get(0)?,
                item_kind: r.get(1)?,
                item_id: r.get(2)?,
                name: r.get(3)?,
                class_grade: r.get(4)?,
                mods_json: r.get(5)?,
                updated_at: r.get(6)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(OperationsOverview {
        missions,
        ledger,
        total_income,
        total_expense,
        net_profit: total_income - total_expense,
        carrier,
        colonisation_sites,
        factions,
        powerplay,
        suits_weapons,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_operations_extract_and_persist() {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE commanders (id INTEGER PRIMARY KEY AUTOINCREMENT, fid TEXT UNIQUE, name TEXT, updated_at TEXT DEFAULT '');",
        )
        .unwrap();
        migrate(&conn).unwrap();

        let mut batch = OpsBatch::default();
        let m_acc = json!({
            "MissionID": 9001,
            "LocalisedName": "Massacre Pirates",
            "Faction": "Sol Workers",
            "DestinationSystem": "Alpha Centauri",
            "KillCount": 24,
            "Reward": 18500000,
            "Expiry": "2026-12-31T18:00:00Z"
        });
        extract_operations_data("MissionAccepted", &m_acc, "F1", "gOOvER", "Sol", "Abraham Lincoln", "2026-12-30T16:00:00Z", &mut batch);

        let cs = json!({
            "CarrierID": 3700001,
            "Callsign": "HZN-01",
            "Name": "HORIZON PRIDE",
            "FuelLevel": 820,
            "JumpRangeCurr": 500.0,
            "JumpRangeMax": 500.0,
            "DockingAccess": "all",
            "Finance": { "CarrierBalance": 4500000000_i64, "ReserveBalance": 500000000_i64, "AvailableBalance": 4000000000_i64 },
            "SpaceUsage": { "TotalCapacity": 25000, "FreeSpace": 18400 }
        });
        extract_operations_data("CarrierStats", &cs, "F1", "gOOvER", "Sol", "", "2026-12-30T16:05:00Z", &mut batch);

        let pp = json!({ "Power": "Aisling Duval", "Rank": 42, "Merits": 125000, "TimePledged": 864000 });
        extract_operations_data("Powerplay", &pp, "F1", "gOOvER", "Sol", "", "2026-12-30T16:06:00Z", &mut batch);

        let tx = conn.transaction().unwrap();
        let mut map = HashMap::new();
        save_ops_batch(&tx, &mut map, &batch).unwrap();
        tx.commit().unwrap();

        let ov = get_operations_overview(&conn, None).unwrap();
        assert_eq!(ov.missions.len(), 1);
        assert_eq!(ov.missions[0].kill_count, 24);
        assert_eq!(ov.carrier.as_ref().unwrap().callsign, "HZN-01");
        assert_eq!(ov.powerplay.as_ref().unwrap().rank, 42);
    }
}
