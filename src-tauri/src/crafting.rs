use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IngredientStatus {
    pub name: String,
    pub category: String,
    pub required: i64,
    pub owned: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BlueprintStatus {
    pub id: String,
    pub module: String,
    pub name: String,
    pub group: String,
    pub grade: i64,
    pub engineer_hint: String,
    pub ingredients: Vec<IngredientStatus>,
    pub craftable_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SynthesisStatus {
    pub id: String,
    pub name: String,
    pub tier: String,
    pub effect: String,
    pub ingredients: Vec<IngredientStatus>,
    pub craftable_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MarketItem {
    pub name: String,
    pub category: String,
    pub buy_price: i64,
    pub sell_price: i64,
    pub mean_price: i64,
    pub stock: i64,
    pub demand: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StationMarketData {
    pub station_name: String,
    pub star_system: String,
    pub timestamp: String,
    pub items: Vec<MarketItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OutfittingItem {
    pub name: String,
    pub buy_price: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StationOutfittingData {
    pub station_name: String,
    pub star_system: String,
    pub timestamp: String,
    pub items: Vec<OutfittingItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShipyardItem {
    pub ship_type: String,
    pub ship_price: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StationShipyardData {
    pub station_name: String,
    pub star_system: String,
    pub timestamp: String,
    pub ships: Vec<ShipyardItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProspectorRecord {
    pub id: i64,
    pub timestamp: String,
    pub star_system: String,
    pub content: String,
    pub motherlode: String,
    pub materials_summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RefinedTotal {
    pub commodity: String,
    pub tons: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CraftingOverview {
    pub blueprints: Vec<BlueprintStatus>,
    pub synthesis: Vec<SynthesisStatus>,
    pub market: Option<StationMarketData>,
    pub outfitting: Option<StationOutfittingData>,
    pub shipyard: Option<StationShipyardData>,
    pub prospector_logs: Vec<ProspectorRecord>,
    pub refined_totals: Vec<RefinedTotal>,
}

#[derive(Debug, Default)]
pub struct MiningBatch {
    pub prospected: Vec<(String, String, String, String, String, String, String)>, // fid, name, ts, sys, content, motherlode, summary
    pub refined: Vec<(String, String, String, String, String)>,                    // fid, name, ts, sys, commodity
}

pub fn migrate(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS mining_prospector (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            timestamp TEXT NOT NULL,
            star_system TEXT NOT NULL DEFAULT '',
            content TEXT NOT NULL DEFAULT '',
            motherlode TEXT NOT NULL DEFAULT '',
            materials_summary TEXT NOT NULL DEFAULT '',
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_prospector_cmdr_ts ON mining_prospector(commander_id, timestamp DESC);

        CREATE TABLE IF NOT EXISTS mining_refined (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            timestamp TEXT NOT NULL,
            star_system TEXT NOT NULL DEFAULT '',
            commodity TEXT NOT NULL,
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_refined_cmdr ON mining_refined(commander_id, commodity);",
    )
}

pub fn reset_tables(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "DELETE FROM mining_prospector;
         DELETE FROM mining_refined;",
    )
}

pub fn extract_mining_data(
    event_type: &str,
    v: &Value,
    fid: &str,
    cmdr_name: &str,
    current_system: &str,
    timestamp: &str,
    batch: &mut MiningBatch,
) {
    match event_type {
        "ProspectedAsteroid" => {
            let content = v
                .get("Content_Localised")
                .or_else(|| v.get("Content"))
                .and_then(Value::as_str)
                .unwrap_or("Medium")
                .to_string();
            let motherlode = v
                .get("MotherlodeMaterial_Localised")
                .or_else(|| v.get("MotherlodeMaterial"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let mats = v
                .get("Materials")
                .and_then(Value::as_array)
                .map(|arr| {
                    arr.iter()
                        .filter_map(|m| {
                            let n = m
                                .get("Name_Localised")
                                .or_else(|| m.get("Name"))
                                .and_then(Value::as_str)?;
                            let p = m.get("Proportion").and_then(Value::as_f64).unwrap_or(0.0);
                            Some(format!("{n} ({p:.1}%)"))
                        })
                        .collect::<Vec<_>>()
                        .join(", ")
                })
                .unwrap_or_default();
            batch.prospected.push((
                fid.to_string(),
                cmdr_name.to_string(),
                timestamp.to_string(),
                current_system.to_string(),
                content,
                motherlode,
                mats,
            ));
        }
        "MiningRefined" => {
            let commodity = v
                .get("Type_Localised")
                .or_else(|| v.get("Type"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            if !commodity.is_empty() {
                batch.refined.push((
                    fid.to_string(),
                    cmdr_name.to_string(),
                    timestamp.to_string(),
                    current_system.to_string(),
                    commodity,
                ));
            }
        }
        _ => {}
    }
}

pub fn save_mining_batch(
    tx: &Transaction<'_>,
    fid_to_id: &mut HashMap<String, i64>,
    batch: &MiningBatch,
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

    for (fid, name, ts, sys, content, motherlode, summary) in &batch.prospected {
        let cid = resolve(fid, name)?;
        tx.execute(
            "INSERT INTO mining_prospector (commander_id, timestamp, star_system, content, motherlode, materials_summary)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![cid, ts, sys, content, motherlode, summary],
        )?;
    }

    for (fid, name, ts, sys, commodity) in &batch.refined {
        let cid = resolve(fid, name)?;
        tx.execute(
            "INSERT INTO mining_refined (commander_id, timestamp, star_system, commodity)
             VALUES (?1, ?2, ?3, ?4)",
            params![cid, ts, sys, commodity],
        )?;
    }

    Ok(())
}

pub fn read_market_json(journal_dir: &Path) -> Option<StationMarketData> {
    let content = fs::read_to_string(journal_dir.join("Market.json")).ok()?;
    let v: Value = serde_json::from_str(&content).ok()?;
    let items = v
        .get("Items")
        .and_then(Value::as_array)?
        .iter()
        .map(|i| MarketItem {
            name: i
                .get("Name_Localised")
                .or_else(|| i.get("Name"))
                .and_then(Value::as_str)
                .unwrap_or("Unknown")
                .to_string(),
            category: i
                .get("Category_Localised")
                .or_else(|| i.get("Category"))
                .and_then(Value::as_str)
                .unwrap_or("Other")
                .to_string(),
            buy_price: i.get("BuyPrice").and_then(Value::as_i64).unwrap_or(0),
            sell_price: i.get("SellPrice").and_then(Value::as_i64).unwrap_or(0),
            mean_price: i.get("MeanPrice").and_then(Value::as_i64).unwrap_or(0),
            stock: i.get("Stock").and_then(Value::as_i64).unwrap_or(0),
            demand: i.get("Demand").and_then(Value::as_i64).unwrap_or(0),
        })
        .collect();
    Some(StationMarketData {
        station_name: v.get("StationName").and_then(Value::as_str).unwrap_or("").to_string(),
        star_system: v.get("StarSystem").and_then(Value::as_str).unwrap_or("").to_string(),
        timestamp: v.get("timestamp").and_then(Value::as_str).unwrap_or("").to_string(),
        items,
    })
}

pub fn read_outfitting_json(journal_dir: &Path) -> Option<StationOutfittingData> {
    let content = fs::read_to_string(journal_dir.join("Outfitting.json")).ok()?;
    let v: Value = serde_json::from_str(&content).ok()?;
    let items = v
        .get("Items")
        .and_then(Value::as_array)?
        .iter()
        .map(|i| OutfittingItem {
            name: i.get("Name").and_then(Value::as_str).unwrap_or("Module").to_string(),
            buy_price: i.get("BuyPrice").and_then(Value::as_i64).unwrap_or(0),
        })
        .collect();
    Some(StationOutfittingData {
        station_name: v.get("StationName").and_then(Value::as_str).unwrap_or("").to_string(),
        star_system: v.get("StarSystem").and_then(Value::as_str).unwrap_or("").to_string(),
        timestamp: v.get("timestamp").and_then(Value::as_str).unwrap_or("").to_string(),
        items,
    })
}

pub fn read_shipyard_json(journal_dir: &Path) -> Option<StationShipyardData> {
    let content = fs::read_to_string(journal_dir.join("Shipyard.json")).ok()?;
    let v: Value = serde_json::from_str(&content).ok()?;
    let ships = v
        .get("PriceList")
        .and_then(Value::as_array)?
        .iter()
        .map(|s| ShipyardItem {
            ship_type: s
                .get("ShipType_Localised")
                .or_else(|| s.get("ShipType"))
                .and_then(Value::as_str)
                .unwrap_or("Ship")
                .to_string(),
            ship_price: s.get("ShipPrice").and_then(Value::as_i64).unwrap_or(0),
        })
        .collect();
    Some(StationShipyardData {
        station_name: v.get("StationName").and_then(Value::as_str).unwrap_or("").to_string(),
        star_system: v.get("StarSystem").and_then(Value::as_str).unwrap_or("").to_string(),
        timestamp: v.get("timestamp").and_then(Value::as_str).unwrap_or("").to_string(),
        ships,
    })
}

fn lookup_stock(stock: &HashMap<String, i64>, name: &str) -> i64 {
    let norm = name.to_lowercase().replace([' ', '_', '-'], "");
    *stock.get(&norm).unwrap_or(&0)
}

fn eval_ingredients(
    stock: &HashMap<String, i64>,
    defs: &[(&str, &str, i64)],
) -> (Vec<IngredientStatus>, i64) {
    let mut min_crafts = i64::MAX;
    let mut list = Vec::with_capacity(defs.len());
    for &(name, cat, req) in defs {
        let owned = lookup_stock(stock, name);
        let can = if req > 0 { owned / req } else { 0 };
        if can < min_crafts {
            min_crafts = can;
        }
        list.push(IngredientStatus {
            name: name.to_string(),
            category: cat.to_string(),
            required: req,
            owned,
        });
    }
    if min_crafts == i64::MAX {
        min_crafts = 0;
    }
    (list, min_crafts)
}

pub fn build_blueprints(stock: &HashMap<String, i64>) -> Vec<BlueprintStatus> {
    let defs: Vec<(&str, &str, &str, &str, i64, &str, Vec<(&str, &str, i64)>)> = vec![
        (
            "fsd-range-g5",
            "Frame Shift Drive",
            "Increased Range (G5)",
            "FSD",
            5,
            "Felicity Farseer / Elvira Martuuk",
            vec![
                ("Arsenic", "Raw", 1),
                ("Chemical Manipulators", "Manufactured", 1),
                ("Datamined Wake Exceptions", "Encoded", 1),
            ],
        ),
        (
            "fsd-mass-manager",
            "Frame Shift Drive",
            "Mass Manager (Experimental)",
            "FSD",
            5,
            "Felicity Farseer / Elvira Martuuk",
            vec![
                ("Atypical Disrupted Wake Echoes", "Encoded", 5),
                ("Galvanising Alloys", "Manufactured", 3),
                ("Eccentric Hyperspace Trajectories", "Encoded", 1),
            ],
        ),
        (
            "thrusters-dirty-g5",
            "Thrusters",
            "Dirty Drive Tuning (G5)",
            "Thrusters",
            5,
            "Professor Palin / Chloe Sedesi",
            vec![
                ("Cadmium", "Raw", 1),
                ("Pharmaceutical Isolators", "Manufactured", 1),
                ("Cracked Industrial Firmware", "Encoded", 1),
            ],
        ),
        (
            "thrusters-drag-drives",
            "Thrusters",
            "Drag Drives (Experimental)",
            "Thrusters",
            5,
            "Professor Palin / Felicity Farseer",
            vec![
                ("Grid Resistors", "Manufactured", 5),
                ("Hybrid Capacitors", "Manufactured", 3),
                ("Electrochemical Arrays", "Manufactured", 2),
            ],
        ),
        (
            "pd-charge-g5",
            "Power Distributor",
            "Charge Enhanced (G5)",
            "Power",
            5,
            "The Dweller / Marco Qwent",
            vec![
                ("Chemical Distillery", "Manufactured", 1),
                ("Exquisite Focus Crystals", "Manufactured", 1),
                ("Cracked Industrial Firmware", "Encoded", 1),
            ],
        ),
        (
            "pp-armoured-g5",
            "Power Plant",
            "Armoured (G5)",
            "Power",
            5,
            "Hera Tani / Marco Qwent",
            vec![
                ("Vanadium", "Raw", 1),
                ("Proto Heat Radiators", "Manufactured", 1),
                ("Modified Embedded Firmware", "Encoded", 1),
            ],
        ),
        (
            "shield-thermal-g5",
            "Shield Generator",
            "Thermal Resistant (G5)",
            "Shields & Hull",
            5,
            "Lei Chung / Elvira Martuuk",
            vec![
                ("Selenium", "Raw", 1),
                ("Military Grade Alloys", "Manufactured", 1),
                ("Aberrant Shield Pattern Analysis", "Encoded", 1),
            ],
        ),
        (
            "hull-heavy-g5",
            "Hull Reinforcement",
            "Heavy Duty (G5)",
            "Shields & Hull",
            5,
            "Selene Jean / Petra Olmanova",
            vec![
                ("Tungsten", "Raw", 1),
                ("Core Dynamics Composites", "Manufactured", 1),
                ("High Density Composites", "Manufactured", 1),
            ],
        ),
        (
            "dss-expanded-g5",
            "Detailed Surface Scanner",
            "Expanded Probe Scanning Radius (G5)",
            "Exploration",
            5,
            "Lei Chung / Felicity Farseer",
            vec![
                ("Niobium", "Raw", 1),
                ("Mechanical Components", "Manufactured", 1),
                ("Classified Scan Databanks", "Encoded", 1),
            ],
        ),
        (
            "mc-overcharged-g5",
            "Multi-Cannon",
            "Overcharged Weapon (G5)",
            "Weapons",
            5,
            "Tod 'The Blaster' McQuinn",
            vec![
                ("Zirconium", "Raw", 1),
                ("Conductive Polymers", "Manufactured", 1),
                ("Modified Embedded Firmware", "Encoded", 1),
            ],
        ),
        (
            "mc-corrosive",
            "Multi-Cannon",
            "Corrosive Shell (Experimental)",
            "Weapons",
            5,
            "Tod 'The Blaster' McQuinn",
            vec![
                ("Chemical Storage Units", "Manufactured", 5),
                ("Precipitated Alloys", "Manufactured", 4),
                ("Arsenic", "Raw", 3),
            ],
        ),
        (
            "beam-long-range-g5",
            "Beam Laser",
            "Long Range Weapon (G5)",
            "Weapons",
            5,
            "Broo Tarquin / Mel Brandon",
            vec![
                ("Bio-Mechanical Conduits", "Manufactured", 1),
                ("Focus Crystals", "Manufactured", 1),
                ("Modified Consumer Firmware", "Encoded", 1),
            ],
        ),
        (
            "beam-thermal-vent",
            "Beam Laser",
            "Thermal Vent (Experimental)",
            "Weapons",
            5,
            "Broo Tarquin / The Dweller",
            vec![
                ("Heat Dispersion Plate", "Manufactured", 5),
                ("Heat Exchangers", "Manufactured", 3),
                ("Precipitated Alloys", "Manufactured", 2),
            ],
        ),
        (
            "railgun-long-range-g5",
            "Railgun",
            "Long Range Weapon (G5)",
            "Weapons",
            5,
            "Tod 'The Blaster' McQuinn",
            vec![
                ("Bio-Mechanical Conduits", "Manufactured", 1),
                ("Modified Embedded Firmware", "Encoded", 1),
                ("Technetium", "Raw", 1),
            ],
        ),
        (
            "pa-efficient-g5",
            "Plasma Accelerator",
            "Efficient Weapon (G5)",
            "Weapons",
            5,
            "Bill Turner / Etienne Dorn",
            vec![
                ("Chromium", "Raw", 1),
                ("Configurable Components", "Manufactured", 1),
                ("Specialized Legacy Firmware", "Encoded", 1),
            ],
        ),
        (
            "booster-heavy-g5",
            "Shield Booster",
            "Heavy Duty (G5)",
            "Shields & Hull",
            5,
            "Didi Vatermann / Mel Brandon",
            vec![
                ("Antimony", "Raw", 1),
                ("Imperial Shielding", "Manufactured", 1),
                ("Shielding Sensors", "Manufactured", 1),
            ],
        ),
        (
            "booster-res-aug-g5",
            "Shield Booster",
            "Resistance Augmented (G5)",
            "Shields & Hull",
            5,
            "Didi Vatermann / Felicity Farseer",
            vec![
                ("Focus Crystals", "Manufactured", 1),
                ("Proto Radiolic Alloys", "Manufactured", 1),
                ("Untypical Shield Scans", "Encoded", 1),
            ],
        ),
        (
            "sensors-lightweight-g5",
            "Sensors",
            "Lightweight (G5)",
            "Exploration",
            5,
            "Lori Jameson / Juri Ishmaak",
            vec![
                ("Manganese", "Raw", 1),
                ("Proto Light Alloys", "Manufactured", 1),
                ("Salvaged Alloys", "Manufactured", 1),
            ],
        ),
        (
            "life-support-lightweight-g5",
            "Life Support",
            "Lightweight (G5)",
            "Exploration",
            5,
            "Etienne Dorn / Lori Jameson",
            vec![
                ("Manganese", "Raw", 1),
                ("Proto Light Alloys", "Manufactured", 1),
                ("Salvaged Alloys", "Manufactured", 1),
            ],
        ),
        (
            "heatsink-ammo-g5",
            "Heat Sink Launcher",
            "Ammo Capacity (G5)",
            "Exploration",
            5,
            "Ram Tah / Sirius Tech Broker",
            vec![
                ("Heat Dispersion Plate", "Manufactured", 1),
                ("Heat Vanes", "Manufactured", 1),
                ("Tin", "Raw", 1),
            ],
        ),
        (
            "pp-overcharged-g5",
            "Power Plant",
            "Overcharged (G5)",
            "Power",
            5,
            "Hera Tani / Marco Qwent",
            vec![
                ("Conductive Polymers", "Manufactured", 1),
                ("Selenium", "Raw", 1),
                ("Tellurium", "Raw", 1),
            ],
        ),
        (
            "suit-night-vision",
            "Odyssey Suit",
            "Night Vision",
            "Odyssey",
            4,
            "Oden Geiger / Yarden Bond",
            vec![
                ("Surveillance Equipment", "Odyssey Data", 5),
                ("Circuit Switch", "Odyssey Component", 10),
                ("Ion Battery", "Odyssey Component", 10),
            ],
        ),
        (
            "suit-increased-sprint",
            "Odyssey Suit",
            "Increased Sprint Duration",
            "Odyssey",
            4,
            "Domino Green / Eleanor Bresa",
            vec![
                ("Aerogel", "Odyssey Component", 5),
                ("Carbon Fibre Plating", "Odyssey Component", 10),
                ("Titanium Plating", "Odyssey Component", 10),
            ],
        ),
        (
            "suit-improved-jump",
            "Odyssey Suit",
            "Improved Jump Assist",
            "Odyssey",
            4,
            "Hero Ferrari / Baltanos",
            vec![
                ("Motor", "Odyssey Component", 5),
                ("Optical Fibre", "Odyssey Component", 10),
                ("Tungsten Carbide", "Odyssey Component", 10),
            ],
        ),
        (
            "weapon-audio-masking",
            "Odyssey Weapon",
            "Audio Masking",
            "Odyssey",
            4,
            "Jude Navarro / Terra Velasquez",
            vec![
                ("Atmosphere Data", "Odyssey Data", 5),
                ("Digital Designs", "Odyssey Data", 5),
                ("Micro Transformer", "Odyssey Component", 10),
            ],
        ),
        (
            "weapon-greater-range",
            "Odyssey Weapon",
            "Greater Range",
            "Odyssey",
            4,
            "Wellington Beck / Yi Shen",
            vec![
                ("Ballistics Data", "Odyssey Data", 5),
                ("Optical Lens", "Odyssey Component", 10),
                ("Weapon Component", "Odyssey Component", 10),
            ],
        ),
        (
            "tb-guardian-fsd-booster",
            "Guardian Tech Broker",
            "Guardian FSD Booster (+10.5 LY)",
            "Tech Broker",
            5,
            "Guardian Technology Broker",
            vec![
                ("Guardian Module Blueprint Fragment", "Encoded", 1),
                ("Guardian Power Cell", "Manufactured", 21),
                ("Guardian Technology Component", "Manufactured", 21),
                ("Focus Crystals", "Manufactured", 24),
            ],
        ),
        (
            "tb-guardian-shield-reinf",
            "Guardian Tech Broker",
            "Guardian Shield Reinforcement",
            "Tech Broker",
            5,
            "Guardian Technology Broker",
            vec![
                ("Guardian Module Blueprint Fragment", "Encoded", 1),
                ("Guardian Power Cell", "Manufactured", 17),
                ("Guardian Technology Component", "Manufactured", 20),
                ("Pattern Delta Obelisk Data", "Encoded", 24),
            ],
        ),
        (
            "tb-guardian-gauss",
            "Guardian Tech Broker",
            "Guardian Gauss Cannon (Fixed)",
            "Tech Broker",
            5,
            "Guardian Technology Broker",
            vec![
                ("Guardian Weapon Blueprint Fragment", "Encoded", 1),
                ("Guardian Power Cell", "Manufactured", 18),
                ("Guardian Technology Component", "Manufactured", 20),
                ("Manganese", "Raw", 15),
            ],
        ),
        (
            "tb-human-fsd-v1",
            "Human Tech Broker",
            "Engineered FSD V1 (Class 5 Double-Engineered)",
            "Tech Broker",
            5,
            "Human Technology Broker",
            vec![
                ("Datamined Wake Exceptions", "Encoded", 18),
                ("Tellurium", "Raw", 26),
                ("Electrochemical Arrays", "Manufactured", 26),
                ("Chemical Processors", "Manufactured", 28),
            ],
        ),
        (
            "tb-human-dss-v1",
            "Human Tech Broker",
            "Pre-Engineered Detailed Surface Scanner V1",
            "Tech Broker",
            5,
            "Human Technology Broker",
            vec![
                ("Niobium", "Raw", 24),
                ("Mechanical Components", "Manufactured", 28),
                ("Germanium", "Raw", 22),
                ("Tellurium", "Raw", 26),
            ],
        ),
        (
            "tb-human-corrosion-cargo",
            "Human Tech Broker",
            "Corrosion Resistant Cargo Rack (Class 4)",
            "Tech Broker",
            5,
            "Human Technology Broker",
            vec![
                ("Iron", "Raw", 26),
                ("Chemical Manipulators", "Manufactured", 18),
            ],
        ),
    ];

    defs.into_iter()
        .map(|(id, module, name, group, grade, eng, ing)| {
            let (ingredients, craftable_count) = eval_ingredients(stock, &ing);
            BlueprintStatus {
                id: id.to_string(),
                module: module.to_string(),
                name: name.to_string(),
                group: group.to_string(),
                grade,
                engineer_hint: eng.to_string(),
                ingredients,
                craftable_count,
            }
        })
        .collect()
}

pub fn build_synthesis(stock: &HashMap<String, i64>) -> Vec<SynthesisStatus> {
    let defs: Vec<(&str, &str, &str, &str, Vec<(&str, &str, i64)>)> = vec![
        (
            "fsd-basic",
            "FSD Injection",
            "Basic (+25%)",
            "+25% single jump range",
            vec![("Vanadium", "Raw", 1), ("Germanium", "Raw", 1)],
        ),
        (
            "fsd-standard",
            "FSD Injection",
            "Standard (+50%)",
            "+50% single jump range",
            vec![
                ("Vanadium", "Raw", 1),
                ("Germanium", "Raw", 1),
                ("Cadmium", "Raw", 2),
                ("Niobium", "Raw", 1),
            ],
        ),
        (
            "fsd-premium",
            "FSD Injection",
            "Premium (+100%)",
            "+100% single jump range",
            vec![
                ("Arsenic", "Raw", 1),
                ("Niobium", "Raw", 3),
                ("Yttrium", "Raw", 1),
                ("Polonium", "Raw", 1),
            ],
        ),
        (
            "limpets-basic",
            "Limpet Restock",
            "Basic (4 Limpets)",
            "Synthesize 4 collector/prospector limpets",
            vec![("Iron", "Raw", 10), ("Nickel", "Raw", 10)],
        ),
        (
            "afmu-basic",
            "AFMU Refill",
            "Basic",
            "Refill Auto Field-Maintenance Unit",
            vec![
                ("Nickel", "Raw", 2),
                ("Zinc", "Raw", 2),
                ("Chromium", "Raw", 2),
                ("Vanadium", "Raw", 3),
            ],
        ),
        (
            "srv-refuel",
            "SRV Refuel",
            "Basic",
            "100% SRV fuel tank refill",
            vec![("Sulphur", "Raw", 1), ("Phosphorus", "Raw", 1)],
        ),
        (
            "srv-repair",
            "SRV Repair",
            "Basic",
            "100% SRV hull repair",
            vec![("Iron", "Raw", 2), ("Nickel", "Raw", 1)],
        ),
        (
            "life-support",
            "Life Support",
            "Basic",
            "Refill emergency oxygen supply",
            vec![("Iron", "Raw", 2), ("Nickel", "Raw", 1)],
        ),
        (
            "heatsink-basic",
            "Heat Sink Refill",
            "Basic",
            "Restock Heat Sink Launcher",
            vec![
                ("Basic Conductors", "Manufactured", 2),
                ("Heat Conduction Wiring", "Manufactured", 2),
            ],
        ),
    ];

    defs.into_iter()
        .map(|(id, name, tier, effect, ing)| {
            let (ingredients, craftable_count) = eval_ingredients(stock, &ing);
            SynthesisStatus {
                id: id.to_string(),
                name: name.to_string(),
                tier: tier.to_string(),
                effect: effect.to_string(),
                ingredients,
                craftable_count,
            }
        })
        .collect()
}

pub fn get_crafting_overview(
    conn: &Connection,
    journal_dir: &Path,
    commander_id: Option<i64>,
) -> rusqlite::Result<CraftingOverview> {
    let cid = match commander_id {
        Some(id) => Some(id),
        None => conn
            .query_row("SELECT id FROM commanders ORDER BY updated_at DESC LIMIT 1", [], |r| {
                r.get::<_, i64>(0)
            })
            .optional()?,
    };

    let mut stock: HashMap<String, i64> = HashMap::new();
    let mut prospector_logs = Vec::new();
    let mut refined_totals = Vec::new();

    if let Some(id) = cid {
        let mut m_stmt = conn.prepare(
            "SELECT name, localised_name, count FROM materials WHERE commander_id = ?1",
        )?;
        let rows = m_stmt.query_map(params![id], |r| {
            Ok((
                r.get::<_, String>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, i64>(2)?,
            ))
        })?;
        for row in rows.flatten() {
            let (raw_name, loc_name, cnt) = row;
            let k1 = raw_name.to_lowercase().replace([' ', '_', '-'], "");
            let k2 = loc_name.to_lowercase().replace([' ', '_', '-'], "");
            if !k1.is_empty() {
                stock.insert(k1, cnt);
            }
            if !k2.is_empty() {
                stock.insert(k2, cnt);
            }
        }

        let mut p_stmt = conn.prepare(
            "SELECT id, timestamp, star_system, content, motherlode, materials_summary
             FROM mining_prospector WHERE commander_id = ?1
             ORDER BY timestamp DESC, id DESC LIMIT 120",
        )?;
        prospector_logs = p_stmt
            .query_map(params![id], |r| {
                Ok(ProspectorRecord {
                    id: r.get(0)?,
                    timestamp: r.get(1)?,
                    star_system: r.get(2)?,
                    content: r.get(3)?,
                    motherlode: r.get(4)?,
                    materials_summary: r.get(5)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        let mut r_stmt = conn.prepare(
            "SELECT commodity, COUNT(*) as tons
             FROM mining_refined WHERE commander_id = ?1
             GROUP BY commodity ORDER BY tons DESC",
        )?;
        refined_totals = r_stmt
            .query_map(params![id], |r| {
                Ok(RefinedTotal {
                    commodity: r.get(0)?,
                    tons: r.get(1)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
    }

    Ok(CraftingOverview {
        blueprints: build_blueprints(&stock),
        synthesis: build_synthesis(&stock),
        market: read_market_json(journal_dir),
        outfitting: read_outfitting_json(journal_dir),
        shipyard: read_shipyard_json(journal_dir),
        prospector_logs,
        refined_totals,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_blueprint_and_synthesis_craftability() {
        let mut stock = HashMap::new();
        stock.insert("arsenic".to_string(), 10);
        stock.insert("chemicalmanipulators".to_string(), 4);
        stock.insert("dataminedwakeexceptions".to_string(), 3);
        stock.insert("iron".to_string(), 25);
        stock.insert("nickel".to_string(), 30);

        let bps = build_blueprints(&stock);
        let fsd = bps.iter().find(|b| b.id == "fsd-range-g5").unwrap();
        assert_eq!(fsd.craftable_count, 3);

        let syn = build_synthesis(&stock);
        let limpets = syn.iter().find(|s| s.id == "limpets-basic").unwrap();
        assert_eq!(limpets.craftable_count, 2);
    }
}
