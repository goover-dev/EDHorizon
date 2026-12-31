use crate::analytics::{self, AnalyticsBatch, AnalyticsOverview};
use crate::crafting::{self, CraftingOverview, MiningBatch};
use crate::galaxy::{self, GalaxyOverview, VisitedSystemUpsert};
use crate::intel::{self, BgsBatch, BgsOverview};
use crate::operations::{self, OperationsOverview, OpsBatch};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommanderRecord {
    pub id: i64,
    pub fid: String,
    pub name: String,
    pub credits: i64,
    pub loan: i64,
    pub ship_name: String,
    pub ship_ident: String,
    pub ship_type: String,
    pub game_mode: String,
    pub last_system: String,
    pub last_station: String,
    pub last_body: String,
    pub star_pos_x: Option<f64>,
    pub star_pos_y: Option<f64>,
    pub star_pos_z: Option<f64>,
    pub rank_combat: i64,
    pub rank_trade: i64,
    pub rank_explore: i64,
    pub rank_exobiologist: i64,
    pub rank_mercenary: i64,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JournalEventRecord {
    pub id: i64,
    pub commander_id: i64,
    pub timestamp: String,
    pub event_type: String,
    pub category: String,
    pub star_system: String,
    pub station_name: String,
    pub summary: String,
    pub raw_json: String,
}

#[derive(Debug, Clone)]
pub struct NewJournalEvent {
    pub commander_fid: String,
    pub commander_name: String,
    pub timestamp: String,
    pub event_type: String,
    pub category: String,
    pub star_system: String,
    pub station_name: String,
    pub summary: String,
    pub raw_json: String,
}

#[derive(Debug, Clone, Default)]
pub struct CommanderUpdate {
    pub name: Option<String>,
    pub credits: Option<i64>,
    pub loan: Option<i64>,
    pub ship_name: Option<String>,
    pub ship_ident: Option<String>,
    pub ship_type: Option<String>,
    pub game_mode: Option<String>,
    pub last_system: Option<String>,
    pub last_station: Option<String>,
    pub last_body: Option<String>,
    pub star_pos: Option<[f64; 3]>,
    pub rank_combat: Option<i64>,
    pub rank_trade: Option<i64>,
    pub rank_explore: Option<i64>,
    pub rank_exobiologist: Option<i64>,
    pub rank_mercenary: Option<i64>,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EventQuery {
    pub commander_id: Option<i64>,
    pub search: Option<String>,
    pub category: Option<String>,
    pub event_type: Option<String>,
    pub limit: i64,
    pub offset: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EventQueryResult {
    pub items: Vec<JournalEventRecord>,
    pub total: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CategoryCount {
    pub category: String,
    pub count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardStats {
    pub total_events: i64,
    pub total_jumps: i64,
    pub unique_systems: i64,
    pub total_scans: i64,
    pub total_organic_scans: i64,
    pub recent_jumps: Vec<JournalEventRecord>,
    pub recent_events: Vec<JournalEventRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemBodyRecord {
    pub id: i64,
    pub star_system: String,
    pub body_id: i64,
    pub body_name: String,
    pub body_kind: String,
    pub sub_type: String,
    pub distance_ls: f64,
    pub mass_em: f64,
    pub radius_km: f64,
    pub terraform_state: String,
    pub landable: bool,
    pub atmosphere: String,
    pub volcanism: String,
    pub was_discovered: bool,
    pub was_mapped: bool,
    pub is_mapped: bool,
    pub bio_signals: i64,
    pub geo_signals: i64,
    pub estimated_value: i64,
    pub scanned_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OrganicScanRecord {
    pub id: i64,
    pub star_system: String,
    pub body_name: String,
    pub genus: String,
    pub species: String,
    pub variant: String,
    pub scan_type: String,
    pub samples_count: i64,
    pub estimated_value: i64,
    pub sold: bool,
    pub scanned_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExplorationOverview {
    pub star_system: String,
    pub total_bodies_known: i64,
    pub bodies: Vec<SystemBodyRecord>,
    pub total_system_value: i64,
    pub mapped_count: i64,
    pub high_value_count: i64,
    pub recent_systems: Vec<String>,
    pub organics: Vec<OrganicScanRecord>,
    pub total_unsold_organic_value: i64,
}

#[derive(Debug, Clone)]
pub struct BodyUpsert {
    pub commander_fid: String,
    pub commander_name: String,
    pub star_system: String,
    pub body_id: i64,
    pub body_name: String,
    pub body_kind: String,
    pub sub_type: String,
    pub distance_ls: f64,
    pub mass_em: f64,
    pub radius_km: f64,
    pub terraform_state: String,
    pub landable: bool,
    pub atmosphere: String,
    pub volcanism: String,
    pub was_discovered: bool,
    pub was_mapped: bool,
    pub is_mapped: bool,
    pub bio_signals: Option<i64>,
    pub geo_signals: Option<i64>,
    pub estimated_value: i64,
    pub scanned_at: String,
}

#[derive(Debug, Clone)]
pub struct OrganicUpsert {
    pub commander_fid: String,
    pub commander_name: String,
    pub star_system: String,
    pub body_name: String,
    pub genus: String,
    pub species: String,
    pub variant: String,
    pub scan_type: String,
    pub samples_count: i64,
    pub estimated_value: i64,
    pub scanned_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShipRecord {
    pub id: i64,
    pub ship_id: i64,
    pub ship_type: String,
    pub ship_name: String,
    pub ship_ident: String,
    pub hull_value: i64,
    pub modules_value: i64,
    pub rebuy: i64,
    pub unladen_mass: f64,
    pub cargo_capacity: i64,
    pub max_jump_range: f64,
    pub location_system: String,
    pub location_station: String,
    pub modules_json: String,
    pub is_current: bool,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MaterialRecord {
    pub id: i64,
    pub category: String,
    pub name: String,
    pub localised_name: String,
    pub count: i64,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineerRecord {
    pub id: i64,
    pub engineer_id: i64,
    pub name: String,
    pub progress: String,
    pub rank: i64,
    pub rank_progress: i64,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShoppingItemRecord {
    pub id: i64,
    pub material_name: String,
    pub category: String,
    pub target_count: i64,
    pub note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncLogRecord {
    pub id: i64,
    pub provider: String,
    pub direction: String,
    pub event_type: String,
    pub status: String,
    pub message: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FleetOverview {
    pub ships: Vec<ShipRecord>,
    pub materials: Vec<MaterialRecord>,
    pub engineers: Vec<EngineerRecord>,
    pub shopping_list: Vec<ShoppingItemRecord>,
    pub total_fleet_value: i64,
    pub unlocked_engineers: i64,
}

#[derive(Debug, Clone)]
pub struct ShipUpsert {
    pub commander_fid: String,
    pub commander_name: String,
    pub ship_id: i64,
    pub ship_type: String,
    pub ship_name: String,
    pub ship_ident: String,
    pub hull_value: i64,
    pub modules_value: i64,
    pub rebuy: i64,
    pub unladen_mass: f64,
    pub cargo_capacity: i64,
    pub max_jump_range: f64,
    pub location_system: String,
    pub location_station: String,
    pub modules_json: Option<String>,
    pub is_current: bool,
    pub updated_at: String,
}

#[derive(Debug, Clone)]
pub struct MaterialDelta {
    pub commander_fid: String,
    pub commander_name: String,
    pub category: String,
    pub name: String,
    pub localised_name: String,
    pub count: i64,
    pub is_absolute: bool,
    pub updated_at: String,
}

#[derive(Debug, Clone)]
pub struct EngineerUpsert {
    pub commander_fid: String,
    pub commander_name: String,
    pub engineer_id: i64,
    pub name: String,
    pub progress: String,
    pub rank: i64,
    pub rank_progress: i64,
    pub updated_at: String,
}

pub struct Database {
    conn: Connection,
}

impl Database {
    pub fn open(path: &Path) -> rusqlite::Result<Self> {
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let conn = Connection::open(path)?;
        let db = Self { conn };
        db.init_pragmas()?;
        db.migrate()?;
        Ok(db)
    }

    #[cfg(test)]
    pub fn open_in_memory() -> rusqlite::Result<Self> {
        let conn = Connection::open_in_memory()?;
        let db = Self { conn };
        db.migrate()?;
        Ok(db)
    }

    fn init_pragmas(&self) -> rusqlite::Result<()> {
        self.conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA synchronous = NORMAL;
             PRAGMA foreign_keys = ON;
             PRAGMA temp_store = MEMORY;
             PRAGMA cache_size = -16000;",
        )
    }

    fn migrate(&self) -> rusqlite::Result<()> {
        self.conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS commanders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                fid TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL DEFAULT 'Unknown CMDR',
                credits INTEGER NOT NULL DEFAULT 0,
                loan INTEGER NOT NULL DEFAULT 0,
                ship_name TEXT NOT NULL DEFAULT '',
                ship_ident TEXT NOT NULL DEFAULT '',
                ship_type TEXT NOT NULL DEFAULT '',
                game_mode TEXT NOT NULL DEFAULT '',
                last_system TEXT NOT NULL DEFAULT '',
                last_station TEXT NOT NULL DEFAULT '',
                last_body TEXT NOT NULL DEFAULT '',
                star_pos_x REAL,
                star_pos_y REAL,
                star_pos_z REAL,
                rank_combat INTEGER NOT NULL DEFAULT 0,
                rank_trade INTEGER NOT NULL DEFAULT 0,
                rank_explore INTEGER NOT NULL DEFAULT 0,
                rank_exobiologist INTEGER NOT NULL DEFAULT 0,
                rank_mercenary INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS journal_files (
                filename TEXT PRIMARY KEY,
                byte_offset INTEGER NOT NULL DEFAULT 0,
                commander_fid TEXT NOT NULL DEFAULT '',
                commander_name TEXT NOT NULL DEFAULT '',
                last_system TEXT NOT NULL DEFAULT '',
                last_station TEXT NOT NULL DEFAULT '',
                modified_at INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS journal_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commander_id INTEGER NOT NULL,
                timestamp TEXT NOT NULL,
                event_type TEXT NOT NULL,
                category TEXT NOT NULL,
                star_system TEXT NOT NULL DEFAULT '',
                station_name TEXT NOT NULL DEFAULT '',
                summary TEXT NOT NULL DEFAULT '',
                raw_json TEXT NOT NULL,
                FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_events_cmdr_ts ON journal_events(commander_id, timestamp DESC, id DESC);
            CREATE INDEX IF NOT EXISTS idx_events_cat ON journal_events(category);
            CREATE INDEX IF NOT EXISTS idx_events_type ON journal_events(event_type);
            CREATE INDEX IF NOT EXISTS idx_events_sys ON journal_events(star_system);

            CREATE TABLE IF NOT EXISTS app_settings (
                key TEXT PRIMARY KEY,
                value_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS system_bodies (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commander_id INTEGER NOT NULL,
                star_system TEXT NOT NULL,
                body_id INTEGER NOT NULL DEFAULT 0,
                body_name TEXT NOT NULL,
                body_kind TEXT NOT NULL DEFAULT 'Planet',
                sub_type TEXT NOT NULL DEFAULT '',
                distance_ls REAL NOT NULL DEFAULT 0,
                mass_em REAL NOT NULL DEFAULT 0,
                radius_km REAL NOT NULL DEFAULT 0,
                terraform_state TEXT NOT NULL DEFAULT '',
                landable INTEGER NOT NULL DEFAULT 0,
                atmosphere TEXT NOT NULL DEFAULT '',
                volcanism TEXT NOT NULL DEFAULT '',
                was_discovered INTEGER NOT NULL DEFAULT 0,
                was_mapped INTEGER NOT NULL DEFAULT 0,
                is_mapped INTEGER NOT NULL DEFAULT 0,
                bio_signals INTEGER NOT NULL DEFAULT 0,
                geo_signals INTEGER NOT NULL DEFAULT 0,
                estimated_value INTEGER NOT NULL DEFAULT 0,
                scanned_at TEXT NOT NULL DEFAULT '',
                UNIQUE(commander_id, star_system, body_name),
                FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_bodies_cmdr_sys ON system_bodies(commander_id, star_system, body_id);

            CREATE TABLE IF NOT EXISTS organic_scans (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commander_id INTEGER NOT NULL,
                star_system TEXT NOT NULL,
                body_name TEXT NOT NULL,
                genus TEXT NOT NULL DEFAULT '',
                species TEXT NOT NULL,
                variant TEXT NOT NULL DEFAULT '',
                scan_type TEXT NOT NULL DEFAULT 'Log',
                samples_count INTEGER NOT NULL DEFAULT 1,
                estimated_value INTEGER NOT NULL DEFAULT 0,
                sold INTEGER NOT NULL DEFAULT 0,
                scanned_at TEXT NOT NULL DEFAULT '',
                UNIQUE(commander_id, star_system, body_name, species),
                FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_organics_cmdr_ts ON organic_scans(commander_id, scanned_at DESC);

            CREATE TABLE IF NOT EXISTS ships (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commander_id INTEGER NOT NULL,
                ship_id INTEGER NOT NULL,
                ship_type TEXT NOT NULL DEFAULT '',
                ship_name TEXT NOT NULL DEFAULT '',
                ship_ident TEXT NOT NULL DEFAULT '',
                hull_value INTEGER NOT NULL DEFAULT 0,
                modules_value INTEGER NOT NULL DEFAULT 0,
                rebuy INTEGER NOT NULL DEFAULT 0,
                unladen_mass REAL NOT NULL DEFAULT 0,
                cargo_capacity INTEGER NOT NULL DEFAULT 0,
                max_jump_range REAL NOT NULL DEFAULT 0,
                location_system TEXT NOT NULL DEFAULT '',
                location_station TEXT NOT NULL DEFAULT '',
                modules_json TEXT NOT NULL DEFAULT '[]',
                is_current INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT '',
                UNIQUE(commander_id, ship_id),
                FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS materials (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commander_id INTEGER NOT NULL,
                category TEXT NOT NULL,
                name TEXT NOT NULL,
                localised_name TEXT NOT NULL DEFAULT '',
                count INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT '',
                UNIQUE(commander_id, category, name),
                FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS engineers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commander_id INTEGER NOT NULL,
                engineer_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                progress TEXT NOT NULL DEFAULT '',
                rank INTEGER NOT NULL DEFAULT 0,
                rank_progress INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT '',
                UNIQUE(commander_id, engineer_id),
                FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS shopping_list (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commander_id INTEGER NOT NULL,
                material_name TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'Raw',
                target_count INTEGER NOT NULL DEFAULT 10,
                note TEXT NOT NULL DEFAULT '',
                UNIQUE(commander_id, material_name),
                FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS sync_log (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                provider TEXT NOT NULL,
                direction TEXT NOT NULL DEFAULT 'outbound',
                event_type TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'ok',
                message TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_sync_log_created ON sync_log(created_at DESC, id DESC);",
        )?;
        operations::migrate(&self.conn)?;
        galaxy::migrate(&self.conn)?;
        crafting::migrate(&self.conn)?;
        intel::migrate(&self.conn)?;
        analytics::migrate(&self.conn)
    }

    pub fn reset_journals(&mut self) -> rusqlite::Result<()> {
        analytics::reset_tables(&self.conn)?;
        intel::reset_tables(&self.conn)?;
        crafting::reset_tables(&self.conn)?;
        galaxy::reset_visited_systems(&self.conn)?;
        operations::reset_tables(&self.conn)?;
        self.conn.execute_batch(
            "DELETE FROM engineers;
             DELETE FROM materials;
             DELETE FROM ships;
             DELETE FROM organic_scans;
             DELETE FROM system_bodies;
             DELETE FROM journal_events;
             DELETE FROM journal_files;
             DELETE FROM commanders;",
        )
    }

    pub fn get_journal_file_state(&self, filename: &str) -> rusqlite::Result<Option<(u64, String, String, String, String)>> {
        self.conn
            .query_row(
                "SELECT byte_offset, commander_fid, commander_name, last_system, last_station
                 FROM journal_files WHERE filename = ?1",
                params![filename],
                |row| {
                    Ok((
                        row.get::<_, i64>(0)? as u64,
                        row.get(1)?,
                        row.get(2)?,
                        row.get(3)?,
                        row.get(4)?,
                    ))
                },
            )
            .optional()
    }

    pub fn save_journal_batch(
        &mut self,
        filename: &str,
        byte_offset: u64,
        modified_at: i64,
        last_fid: &str,
        last_name: &str,
        last_system: &str,
        last_station: &str,
        events: &[NewJournalEvent],
        commander_updates: &HashMap<String, CommanderUpdate>,
        bodies: &[BodyUpsert],
        organics: &[OrganicUpsert],
        sold_organics_fids: &[String],
        ships: &[ShipUpsert],
        materials: &[MaterialDelta],
        engineers: &[EngineerUpsert],
        ops: &OpsBatch,
        visited_systems: &[VisitedSystemUpsert],
        mining: &MiningBatch,
        bgs: &BgsBatch,
        analytics_batch: &AnalyticsBatch,
    ) -> rusqlite::Result<usize> {
        let tx = self.conn.transaction()?;

        let mut fid_to_id: HashMap<String, i64> = HashMap::new();

        // Ensure commanders exist and apply latest state updates
        for (fid, upd) in commander_updates {
            let cmdr_id = ensure_commander_tx(&tx, fid, upd.name.as_deref().unwrap_or("Unknown CMDR"))?;
            fid_to_id.insert(fid.clone(), cmdr_id);

            tx.execute(
                "UPDATE commanders SET
                    name = COALESCE(?2, name),
                    credits = COALESCE(?3, credits),
                    loan = COALESCE(?4, loan),
                    ship_name = COALESCE(?5, ship_name),
                    ship_ident = COALESCE(?6, ship_ident),
                    ship_type = COALESCE(?7, ship_type),
                    game_mode = COALESCE(?8, game_mode),
                    last_system = COALESCE(?9, last_system),
                    last_station = COALESCE(?10, last_station),
                    last_body = COALESCE(?11, last_body),
                    star_pos_x = COALESCE(?12, star_pos_x),
                    star_pos_y = COALESCE(?13, star_pos_y),
                    star_pos_z = COALESCE(?14, star_pos_z),
                    rank_combat = COALESCE(?15, rank_combat),
                    rank_trade = COALESCE(?16, rank_trade),
                    rank_explore = COALESCE(?17, rank_explore),
                    rank_exobiologist = COALESCE(?18, rank_exobiologist),
                    rank_mercenary = COALESCE(?19, rank_mercenary),
                    updated_at = CASE WHEN ?20 > updated_at THEN ?20 ELSE updated_at END
                 WHERE id = ?1",
                params![
                    cmdr_id,
                    upd.name,
                    upd.credits,
                    upd.loan,
                    upd.ship_name,
                    upd.ship_ident,
                    upd.ship_type,
                    upd.game_mode,
                    upd.last_system,
                    upd.last_station,
                    upd.last_body,
                    upd.star_pos.map(|p| p[0]),
                    upd.star_pos.map(|p| p[1]),
                    upd.star_pos.map(|p| p[2]),
                    upd.rank_combat,
                    upd.rank_trade,
                    upd.rank_explore,
                    upd.rank_exobiologist,
                    upd.rank_mercenary,
                    upd.updated_at
                ],
            )?;
        }

        let mut inserted = 0usize;
        {
            let mut stmt = tx.prepare_cached(
                "INSERT INTO journal_events (commander_id, timestamp, event_type, category, star_system, station_name, summary, raw_json)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
            )?;

            for ev in events {
                let fid = if ev.commander_fid.is_empty() {
                    "DEFAULT"
                } else {
                    ev.commander_fid.as_str()
                };
                let cmdr_id = if let Some(&id) = fid_to_id.get(fid) {
                    id
                } else {
                    let id = ensure_commander_tx(&tx, fid, &ev.commander_name)?;
                    fid_to_id.insert(fid.to_string(), id);
                    id
                };

                stmt.execute(params![
                    cmdr_id,
                    ev.timestamp,
                    ev.event_type,
                    ev.category,
                    ev.star_system,
                    ev.station_name,
                    ev.summary,
                    ev.raw_json,
                ])?;
                inserted += 1;
            }
        }

        // Upsert scanned system bodies
        if !bodies.is_empty() {
            let mut body_stmt = tx.prepare_cached(
                "INSERT INTO system_bodies (
                    commander_id, star_system, body_id, body_name, body_kind, sub_type,
                    distance_ls, mass_em, radius_km, terraform_state, landable,
                    atmosphere, volcanism, was_discovered, was_mapped, is_mapped,
                    bio_signals, geo_signals, estimated_value, scanned_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20)
                 ON CONFLICT(commander_id, star_system, body_name) DO UPDATE SET
                    body_id = CASE WHEN excluded.body_id != 0 THEN excluded.body_id ELSE system_bodies.body_id END,
                    body_kind = CASE WHEN excluded.sub_type != '' THEN excluded.body_kind ELSE system_bodies.body_kind END,
                    sub_type = CASE WHEN excluded.sub_type != '' THEN excluded.sub_type ELSE system_bodies.sub_type END,
                    distance_ls = CASE WHEN excluded.distance_ls > 0 THEN excluded.distance_ls ELSE system_bodies.distance_ls END,
                    mass_em = CASE WHEN excluded.mass_em > 0 THEN excluded.mass_em ELSE system_bodies.mass_em END,
                    radius_km = CASE WHEN excluded.radius_km > 0 THEN excluded.radius_km ELSE system_bodies.radius_km END,
                    terraform_state = CASE WHEN excluded.terraform_state != '' THEN excluded.terraform_state ELSE system_bodies.terraform_state END,
                    landable = MAX(system_bodies.landable, excluded.landable),
                    atmosphere = CASE WHEN excluded.atmosphere != '' THEN excluded.atmosphere ELSE system_bodies.atmosphere END,
                    volcanism = CASE WHEN excluded.volcanism != '' THEN excluded.volcanism ELSE system_bodies.volcanism END,
                    was_discovered = MAX(system_bodies.was_discovered, excluded.was_discovered),
                    was_mapped = MAX(system_bodies.was_mapped, excluded.was_mapped),
                    is_mapped = MAX(system_bodies.is_mapped, excluded.is_mapped),
                    bio_signals = CASE WHEN ?21 IS NOT NULL THEN ?21 ELSE system_bodies.bio_signals END,
                    geo_signals = CASE WHEN ?22 IS NOT NULL THEN ?22 ELSE system_bodies.geo_signals END,
                    estimated_value = MAX(system_bodies.estimated_value, excluded.estimated_value),
                    scanned_at = excluded.scanned_at",
            )?;

            for b in bodies {
                let fid = if b.commander_fid.is_empty() { "DEFAULT" } else { b.commander_fid.as_str() };
                let cmdr_id = if let Some(&id) = fid_to_id.get(fid) {
                    id
                } else {
                    let id = ensure_commander_tx(&tx, fid, &b.commander_name)?;
                    fid_to_id.insert(fid.to_string(), id);
                    id
                };

                body_stmt.execute(params![
                    cmdr_id,
                    b.star_system,
                    b.body_id,
                    b.body_name,
                    b.body_kind,
                    b.sub_type,
                    b.distance_ls,
                    b.mass_em,
                    b.radius_km,
                    b.terraform_state,
                    if b.landable { 1 } else { 0 },
                    b.atmosphere,
                    b.volcanism,
                    if b.was_discovered { 1 } else { 0 },
                    if b.was_mapped { 1 } else { 0 },
                    if b.is_mapped { 1 } else { 0 },
                    b.bio_signals.unwrap_or(0),
                    b.geo_signals.unwrap_or(0),
                    b.estimated_value,
                    b.scanned_at,
                    b.bio_signals,
                    b.geo_signals,
                ])?;
            }
        }

        // Upsert exobiology organic scans
        if !organics.is_empty() {
            let mut org_stmt = tx.prepare_cached(
                "INSERT INTO organic_scans (
                    commander_id, star_system, body_name, genus, species, variant,
                    scan_type, samples_count, estimated_value, sold, scanned_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 0, ?10)
                 ON CONFLICT(commander_id, star_system, body_name, species) DO UPDATE SET
                    genus = CASE WHEN excluded.genus != '' THEN excluded.genus ELSE organic_scans.genus END,
                    variant = CASE WHEN excluded.variant != '' THEN excluded.variant ELSE organic_scans.variant END,
                    scan_type = CASE WHEN excluded.samples_count >= organic_scans.samples_count THEN excluded.scan_type ELSE organic_scans.scan_type END,
                    samples_count = MAX(organic_scans.samples_count, excluded.samples_count),
                    estimated_value = MAX(organic_scans.estimated_value, excluded.estimated_value),
                    scanned_at = excluded.scanned_at",
            )?;

            for o in organics {
                let fid = if o.commander_fid.is_empty() { "DEFAULT" } else { o.commander_fid.as_str() };
                let cmdr_id = if let Some(&id) = fid_to_id.get(fid) {
                    id
                } else {
                    let id = ensure_commander_tx(&tx, fid, &o.commander_name)?;
                    fid_to_id.insert(fid.to_string(), id);
                    id
                };

                org_stmt.execute(params![
                    cmdr_id,
                    o.star_system,
                    o.body_name,
                    o.genus,
                    o.species,
                    o.variant,
                    o.scan_type,
                    o.samples_count,
                    o.estimated_value,
                    o.scanned_at,
                ])?;
            }
        }

        for fid in sold_organics_fids {
            if let Some(&cmdr_id) = fid_to_id.get(fid) {
                tx.execute(
                    "UPDATE organic_scans SET sold = 1 WHERE commander_id = ?1 AND samples_count >= 3",
                    params![cmdr_id],
                )?;
            }
        }

        // Upsert ships & loadouts
        if !ships.is_empty() {
            let mut ship_stmt = tx.prepare_cached(
                "INSERT INTO ships (
                    commander_id, ship_id, ship_type, ship_name, ship_ident,
                    hull_value, modules_value, rebuy, unladen_mass, cargo_capacity,
                    max_jump_range, location_system, location_station, modules_json,
                    is_current, updated_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)
                 ON CONFLICT(commander_id, ship_id) DO UPDATE SET
                    ship_type = CASE WHEN excluded.ship_type != '' THEN excluded.ship_type ELSE ships.ship_type END,
                    ship_name = CASE WHEN excluded.ship_name != '' THEN excluded.ship_name ELSE ships.ship_name END,
                    ship_ident = CASE WHEN excluded.ship_ident != '' THEN excluded.ship_ident ELSE ships.ship_ident END,
                    hull_value = CASE WHEN excluded.hull_value > 0 THEN excluded.hull_value ELSE ships.hull_value END,
                    modules_value = CASE WHEN excluded.modules_value > 0 THEN excluded.modules_value ELSE ships.modules_value END,
                    rebuy = CASE WHEN excluded.rebuy > 0 THEN excluded.rebuy ELSE ships.rebuy END,
                    unladen_mass = CASE WHEN excluded.unladen_mass > 0 THEN excluded.unladen_mass ELSE ships.unladen_mass END,
                    cargo_capacity = CASE WHEN excluded.cargo_capacity > 0 THEN excluded.cargo_capacity ELSE ships.cargo_capacity END,
                    max_jump_range = CASE WHEN excluded.max_jump_range > 0 THEN excluded.max_jump_range ELSE ships.max_jump_range END,
                    location_system = CASE WHEN excluded.location_system != '' THEN excluded.location_system ELSE ships.location_system END,
                    location_station = CASE WHEN excluded.location_station != '' THEN excluded.location_station ELSE ships.location_station END,
                    modules_json = CASE WHEN ?17 IS NOT NULL THEN ?17 ELSE ships.modules_json END,
                    is_current = excluded.is_current,
                    updated_at = excluded.updated_at",
            )?;

            for s in ships {
                let fid = if s.commander_fid.is_empty() { "DEFAULT" } else { s.commander_fid.as_str() };
                let cmdr_id = if let Some(&id) = fid_to_id.get(fid) {
                    id
                } else {
                    let id = ensure_commander_tx(&tx, fid, &s.commander_name)?;
                    fid_to_id.insert(fid.to_string(), id);
                    id
                };

                if s.is_current {
                    tx.execute("UPDATE ships SET is_current = 0 WHERE commander_id = ?1", params![cmdr_id])?;
                }

                ship_stmt.execute(params![
                    cmdr_id,
                    s.ship_id,
                    s.ship_type,
                    s.ship_name,
                    s.ship_ident,
                    s.hull_value,
                    s.modules_value,
                    s.rebuy,
                    s.unladen_mass,
                    s.cargo_capacity,
                    s.max_jump_range,
                    s.location_system,
                    s.location_station,
                    s.modules_json.as_deref().unwrap_or("[]"),
                    if s.is_current { 1 } else { 0 },
                    s.updated_at,
                    s.modules_json.as_deref(),
                ])?;
            }
        }

        // Upsert materials & Odyssey micro-resources
        if !materials.is_empty() {
            let mut mat_abs_stmt = tx.prepare_cached(
                "INSERT INTO materials (commander_id, category, name, localised_name, count, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)
                 ON CONFLICT(commander_id, category, name) DO UPDATE SET
                    localised_name = CASE WHEN excluded.localised_name != '' THEN excluded.localised_name ELSE materials.localised_name END,
                    count = MAX(0, excluded.count),
                    updated_at = excluded.updated_at",
            )?;
            let mut mat_delta_stmt = tx.prepare_cached(
                "INSERT INTO materials (commander_id, category, name, localised_name, count, updated_at)
                 VALUES (?1, ?2, ?3, ?4, MAX(0, ?5), ?6)
                 ON CONFLICT(commander_id, category, name) DO UPDATE SET
                    localised_name = CASE WHEN excluded.localised_name != '' THEN excluded.localised_name ELSE materials.localised_name END,
                    count = MAX(0, materials.count + ?5),
                    updated_at = excluded.updated_at",
            )?;

            for m in materials {
                let fid = if m.commander_fid.is_empty() { "DEFAULT" } else { m.commander_fid.as_str() };
                let cmdr_id = if let Some(&id) = fid_to_id.get(fid) {
                    id
                } else {
                    let id = ensure_commander_tx(&tx, fid, &m.commander_name)?;
                    fid_to_id.insert(fid.to_string(), id);
                    id
                };

                if m.is_absolute {
                    mat_abs_stmt.execute(params![
                        cmdr_id, m.category, m.name, m.localised_name, m.count, m.updated_at
                    ])?;
                } else {
                    mat_delta_stmt.execute(params![
                        cmdr_id, m.category, m.name, m.localised_name, m.count, m.updated_at
                    ])?;
                }
            }
        }

        // Upsert engineer progress
        if !engineers.is_empty() {
            let mut eng_stmt = tx.prepare_cached(
                "INSERT INTO engineers (commander_id, engineer_id, name, progress, rank, rank_progress, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
                 ON CONFLICT(commander_id, engineer_id) DO UPDATE SET
                    name = excluded.name,
                    progress = excluded.progress,
                    rank = MAX(engineers.rank, excluded.rank),
                    rank_progress = excluded.rank_progress,
                    updated_at = excluded.updated_at",
            )?;

            for e in engineers {
                let fid = if e.commander_fid.is_empty() { "DEFAULT" } else { e.commander_fid.as_str() };
                let cmdr_id = if let Some(&id) = fid_to_id.get(fid) {
                    id
                } else {
                    let id = ensure_commander_tx(&tx, fid, &e.commander_name)?;
                    fid_to_id.insert(fid.to_string(), id);
                    id
                };

                eng_stmt.execute(params![
                    cmdr_id, e.engineer_id, e.name, e.progress, e.rank, e.rank_progress, e.updated_at
                ])?;
            }
        }

        tx.execute(
            "INSERT INTO journal_files (filename, byte_offset, commander_fid, commander_name, last_system, last_station, modified_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT(filename) DO UPDATE SET
                byte_offset = excluded.byte_offset,
                commander_fid = excluded.commander_fid,
                commander_name = excluded.commander_name,
                last_system = excluded.last_system,
                last_station = excluded.last_station,
                modified_at = excluded.modified_at",
            params![
                filename,
                byte_offset as i64,
                last_fid,
                last_name,
                last_system,
                last_station,
                modified_at
            ],
        )?;

        operations::save_ops_batch(&tx, &mut fid_to_id, ops)?;
        galaxy::save_visited_systems(&tx, &mut fid_to_id, visited_systems)?;
        crafting::save_mining_batch(&tx, &mut fid_to_id, mining)?;
        intel::save_bgs_batch(&tx, &mut fid_to_id, bgs)?;
        analytics::save_analytics_batch(&tx, &mut fid_to_id, analytics_batch)?;

        tx.commit()?;
        Ok(inserted)
    }

    pub fn get_analytics_overview(&self, commander_id: Option<i64>) -> rusqlite::Result<AnalyticsOverview> {
        analytics::get_analytics_overview(&self.conn, commander_id)
    }

    pub fn get_bgs_overview(
        &self,
        commander_id: Option<i64>,
        tick_date: Option<&str>,
    ) -> rusqlite::Result<BgsOverview> {
        intel::get_bgs_overview(&self.conn, commander_id, tick_date)
    }

    pub fn get_crafting_overview(
        &self,
        journal_dir: &Path,
        commander_id: Option<i64>,
    ) -> rusqlite::Result<CraftingOverview> {
        crafting::get_crafting_overview(&self.conn, journal_dir, commander_id)
    }

    pub fn get_galaxy_overview(&self, commander_id: Option<i64>) -> rusqlite::Result<GalaxyOverview> {
        galaxy::get_galaxy_overview(&self.conn, commander_id)
    }

    pub fn conn(&self) -> &Connection {
        &self.conn
    }

    pub fn get_operations_overview(&self, commander_id: Option<i64>) -> rusqlite::Result<OperationsOverview> {
        operations::get_operations_overview(&self.conn, commander_id)
    }

    pub fn list_commanders(&self) -> rusqlite::Result<Vec<CommanderRecord>> {
        let mut stmt = self.conn.prepare(
            "SELECT id, fid, name, credits, loan, ship_name, ship_ident, ship_type, game_mode,
                    last_system, last_station, last_body, star_pos_x, star_pos_y, star_pos_z,
                    rank_combat, rank_trade, rank_explore, rank_exobiologist, rank_mercenary, updated_at
             FROM commanders
             ORDER BY CASE WHEN name != 'Unknown CMDR' AND credits > 0 THEN 0 WHEN name != 'Unknown CMDR' THEN 1 ELSE 2 END,
                      updated_at DESC, id DESC",
        )?;

        let rows = stmt.query_map([], |row| {
            Ok(CommanderRecord {
                id: row.get(0)?,
                fid: row.get(1)?,
                name: row.get(2)?,
                credits: row.get(3)?,
                loan: row.get(4)?,
                ship_name: row.get(5)?,
                ship_ident: row.get(6)?,
                ship_type: row.get(7)?,
                game_mode: row.get(8)?,
                last_system: row.get(9)?,
                last_station: row.get(10)?,
                last_body: row.get(11)?,
                star_pos_x: row.get(12)?,
                star_pos_y: row.get(13)?,
                star_pos_z: row.get(14)?,
                rank_combat: row.get(15)?,
                rank_trade: row.get(16)?,
                rank_explore: row.get(17)?,
                rank_exobiologist: row.get(18)?,
                rank_mercenary: row.get(19)?,
                updated_at: row.get(20)?,
            })
        })?;

        rows.collect()
    }

    pub fn get_dashboard_stats(&self, commander_id: Option<i64>) -> rusqlite::Result<DashboardStats> {
        let (where_clause, param_val) = match commander_id {
            Some(id) => ("WHERE commander_id = ?1", Some(id)),
            None => ("", None),
        };

        let count_query = |extra: &str| -> rusqlite::Result<i64> {
            let sql = if where_clause.is_empty() {
                if extra.is_empty() {
                    "SELECT COUNT(*) FROM journal_events".to_string()
                } else {
                    format!("SELECT COUNT(*) FROM journal_events WHERE {}", extra)
                }
            } else if extra.is_empty() {
                format!("SELECT COUNT(*) FROM journal_events {}", where_clause)
            } else {
                format!("SELECT COUNT(*) FROM journal_events {} AND {}", where_clause, extra)
            };

            if let Some(id) = param_val {
                self.conn.query_row(&sql, params![id], |r| r.get(0))
            } else {
                self.conn.query_row(&sql, [], |r| r.get(0))
            }
        };

        let total_events = count_query("")?;
        let total_jumps = count_query("event_type IN ('FSDJump', 'CarrierJump')")?;
        let total_scans = count_query("event_type IN ('Scan', 'SAAScanComplete')")?;
        let total_organic_scans = count_query("event_type = 'ScanOrganic'")?;

        let unique_systems: i64 = if let Some(id) = param_val {
            self.conn.query_row(
                "SELECT COUNT(DISTINCT star_system) FROM journal_events WHERE commander_id = ?1 AND star_system != ''",
                params![id],
                |r| r.get(0),
            )?
        } else {
            self.conn.query_row(
                "SELECT COUNT(DISTINCT star_system) FROM journal_events WHERE star_system != ''",
                [],
                |r| r.get(0),
            )?
        };

        let recent_jumps = self.query_events(&EventQuery {
            commander_id,
            search: None,
            category: None,
            event_type: Some("FSDJump".to_string()),
            limit: 12,
            offset: 0,
        })?.items;

        let recent_events = self.query_events(&EventQuery {
            commander_id,
            search: None,
            category: None,
            event_type: None,
            limit: 25,
            offset: 0,
        })?.items;

        Ok(DashboardStats {
            total_events,
            total_jumps,
            unique_systems,
            total_scans,
            total_organic_scans,
            recent_jumps,
            recent_events,
        })
    }

    pub fn query_events(&self, q: &EventQuery) -> rusqlite::Result<EventQueryResult> {
        let mut conditions: Vec<String> = Vec::new();
        let mut bind_values: Vec<rusqlite::types::Value> = Vec::new();

        if let Some(cmdr_id) = q.commander_id {
            bind_values.push(rusqlite::types::Value::Integer(cmdr_id));
            conditions.push(format!("commander_id = ?{}", bind_values.len()));
        }

        if let Some(cat) = q.category.as_deref().filter(|s| !s.is_empty() && *s != "all") {
            bind_values.push(rusqlite::types::Value::Text(cat.to_string()));
            conditions.push(format!("category = ?{}", bind_values.len()));
        }

        if let Some(ev_type) = q.event_type.as_deref().filter(|s| !s.is_empty()) {
            bind_values.push(rusqlite::types::Value::Text(ev_type.to_string()));
            conditions.push(format!("event_type = ?{}", bind_values.len()));
        }

        if let Some(search) = q.search.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            let pattern = format!("%{}%", search);
            bind_values.push(rusqlite::types::Value::Text(pattern));
            let idx = bind_values.len();
            conditions.push(format!(
                "(event_type LIKE ?{0} OR star_system LIKE ?{0} OR station_name LIKE ?{0} OR summary LIKE ?{0})",
                idx
            ));
        }

        let where_sql = if conditions.is_empty() {
            String::new()
        } else {
            format!("WHERE {}", conditions.join(" AND "))
        };

        let count_sql = format!("SELECT COUNT(*) FROM journal_events {}", where_sql);
        let total: i64 = self
            .conn
            .query_row(&count_sql, rusqlite::params_from_iter(bind_values.iter()), |r| r.get(0))?;

        let limit = q.limit.clamp(1, 500);
        let offset = q.offset.max(0);

        let mut page_binds = bind_values;
        page_binds.push(rusqlite::types::Value::Integer(limit));
        let limit_idx = page_binds.len();
        page_binds.push(rusqlite::types::Value::Integer(offset));
        let offset_idx = page_binds.len();

        let data_sql = format!(
            "SELECT id, commander_id, timestamp, event_type, category, star_system, station_name, summary, raw_json
             FROM journal_events {}
             ORDER BY timestamp DESC, id DESC
             LIMIT ?{} OFFSET ?{}",
            where_sql, limit_idx, offset_idx
        );

        let mut stmt = self.conn.prepare(&data_sql)?;
        let rows = stmt.query_map(rusqlite::params_from_iter(page_binds.iter()), |row| {
            Ok(JournalEventRecord {
                id: row.get(0)?,
                commander_id: row.get(1)?,
                timestamp: row.get(2)?,
                event_type: row.get(3)?,
                category: row.get(4)?,
                star_system: row.get(5)?,
                station_name: row.get(6)?,
                summary: row.get(7)?,
                raw_json: row.get(8)?,
            })
        })?;

        let items: Vec<JournalEventRecord> = rows.collect::<rusqlite::Result<_>>()?;
        Ok(EventQueryResult { items, total })
    }

    pub fn get_category_counts(&self, commander_id: Option<i64>) -> rusqlite::Result<Vec<CategoryCount>> {
        let (sql, has_id) = match commander_id {
            Some(_) => (
                "SELECT category, COUNT(*) as cnt FROM journal_events WHERE commander_id = ?1 GROUP BY category ORDER BY cnt DESC",
                true,
            ),
            None => (
                "SELECT category, COUNT(*) as cnt FROM journal_events GROUP BY category ORDER BY cnt DESC",
                false,
            ),
        };

        let mut stmt = self.conn.prepare(sql)?;
        let mut out = Vec::new();
        if has_id {
            let rows = stmt.query_map(params![commander_id.unwrap()], |r| {
                Ok(CategoryCount {
                    category: r.get(0)?,
                    count: r.get(1)?,
                })
            })?;
            for r in rows {
                out.push(r?);
            }
        } else {
            let rows = stmt.query_map([], |r| {
                Ok(CategoryCount {
                    category: r.get(0)?,
                    count: r.get(1)?,
                })
            })?;
            for r in rows {
                out.push(r?);
            }
        }
        Ok(out)
    }

    pub fn get_exploration_overview(
        &self,
        commander_id: Option<i64>,
        requested_system: Option<&str>,
    ) -> rusqlite::Result<ExplorationOverview> {
        // Resolve recent scanned systems
        let recent_systems: Vec<String> = match commander_id {
            Some(id) => {
                let mut stmt = self.conn.prepare(
                    "SELECT star_system FROM system_bodies
                     WHERE commander_id = ?1 AND star_system != ''
                     GROUP BY star_system
                     ORDER BY MAX(scanned_at) DESC
                     LIMIT 30",
                )?;
                let rows = stmt.query_map(params![id], |r| r.get::<_, String>(0))?;
                rows.collect::<rusqlite::Result<_>>()?
            }
            None => {
                let mut stmt = self.conn.prepare(
                    "SELECT star_system FROM system_bodies
                     WHERE star_system != ''
                     GROUP BY star_system
                     ORDER BY MAX(scanned_at) DESC
                     LIMIT 30",
                )?;
                let rows = stmt.query_map([], |r| r.get::<_, String>(0))?;
                rows.collect::<rusqlite::Result<_>>()?
            }
        };

        let target_system = requested_system
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
            .or_else(|| {
                commander_id.and_then(|id| {
                    self.conn
                        .query_row(
                            "SELECT last_system FROM commanders WHERE id = ?1",
                            params![id],
                            |r| r.get::<_, String>(0),
                        )
                        .ok()
                        .filter(|s| !s.is_empty())
                })
            })
            .or_else(|| recent_systems.first().cloned())
            .unwrap_or_default();

        let bodies: Vec<SystemBodyRecord> = if target_system.is_empty() {
            Vec::new()
        } else if let Some(id) = commander_id {
            let mut stmt = self.conn.prepare(
                "SELECT id, star_system, body_id, body_name, body_kind, sub_type,
                        distance_ls, mass_em, radius_km, terraform_state, landable,
                        atmosphere, volcanism, was_discovered, was_mapped, is_mapped,
                        bio_signals, geo_signals, estimated_value, scanned_at
                 FROM system_bodies
                 WHERE commander_id = ?1 AND star_system = ?2
                 ORDER BY body_id ASC, distance_ls ASC",
            )?;
            let rows = stmt.query_map(params![id, &target_system], map_body_row)?;
            rows.collect::<rusqlite::Result<_>>()?
        } else {
            let mut stmt = self.conn.prepare(
                "SELECT id, star_system, body_id, body_name, body_kind, sub_type,
                        distance_ls, mass_em, radius_km, terraform_state, landable,
                        atmosphere, volcanism, was_discovered, was_mapped, is_mapped,
                        bio_signals, geo_signals, estimated_value, scanned_at
                 FROM system_bodies
                 WHERE star_system = ?1
                 ORDER BY body_id ASC, distance_ls ASC",
            )?;
            let rows = stmt.query_map(params![&target_system], map_body_row)?;
            rows.collect::<rusqlite::Result<_>>()?
        };

        let total_system_value: i64 = bodies.iter().map(|b| b.estimated_value).sum();
        let mapped_count = bodies.iter().filter(|b| b.is_mapped).count() as i64;
        let high_value_count = bodies
            .iter()
            .filter(|b| {
                crate::exploration::is_high_value_body(&b.sub_type, !b.terraform_state.is_empty())
            })
            .count() as i64;

        let organics: Vec<OrganicScanRecord> = match commander_id {
            Some(id) => {
                let mut stmt = self.conn.prepare(
                    "SELECT id, star_system, body_name, genus, species, variant,
                            scan_type, samples_count, estimated_value, sold, scanned_at
                     FROM organic_scans
                     WHERE commander_id = ?1
                     ORDER BY scanned_at DESC
                     LIMIT 100",
                )?;
                let rows = stmt.query_map(params![id], map_organic_row)?;
                rows.collect::<rusqlite::Result<_>>()?
            }
            None => {
                let mut stmt = self.conn.prepare(
                    "SELECT id, star_system, body_name, genus, species, variant,
                            scan_type, samples_count, estimated_value, sold, scanned_at
                     FROM organic_scans
                     ORDER BY scanned_at DESC
                     LIMIT 100",
                )?;
                let rows = stmt.query_map([], map_organic_row)?;
                rows.collect::<rusqlite::Result<_>>()?
            }
        };

        let total_unsold_organic_value: i64 = organics
            .iter()
            .filter(|o| !o.sold && o.samples_count >= 3)
            .map(|o| o.estimated_value)
            .sum();

        Ok(ExplorationOverview {
            star_system: target_system,
            total_bodies_known: bodies.len() as i64,
            bodies,
            total_system_value,
            mapped_count,
            high_value_count,
            recent_systems,
            organics,
            total_unsold_organic_value,
        })
    }

    pub fn get_fleet_overview(&self, commander_id: Option<i64>) -> rusqlite::Result<FleetOverview> {
        let ships: Vec<ShipRecord> = match commander_id {
            Some(id) => {
                let mut stmt = self.conn.prepare(
                    "SELECT id, ship_id, ship_type, ship_name, ship_ident, hull_value, modules_value,
                            rebuy, unladen_mass, cargo_capacity, max_jump_range, location_system,
                            location_station, modules_json, is_current, updated_at
                     FROM ships WHERE commander_id = ?1
                     ORDER BY is_current DESC, (hull_value + modules_value) DESC",
                )?;
                let rows = stmt.query_map(params![id], map_ship_row)?;
                rows.collect::<rusqlite::Result<_>>()?
            }
            None => {
                let mut stmt = self.conn.prepare(
                    "SELECT id, ship_id, ship_type, ship_name, ship_ident, hull_value, modules_value,
                            rebuy, unladen_mass, cargo_capacity, max_jump_range, location_system,
                            location_station, modules_json, is_current, updated_at
                     FROM ships ORDER BY is_current DESC, (hull_value + modules_value) DESC",
                )?;
                let rows = stmt.query_map([], map_ship_row)?;
                rows.collect::<rusqlite::Result<_>>()?
            }
        };

        let materials: Vec<MaterialRecord> = match commander_id {
            Some(id) => {
                let mut stmt = self.conn.prepare(
                    "SELECT id, category, name, localised_name, count, updated_at
                     FROM materials WHERE commander_id = ?1 AND count > 0
                     ORDER BY category ASC, count DESC, name ASC",
                )?;
                let rows = stmt.query_map(params![id], map_material_row)?;
                rows.collect::<rusqlite::Result<_>>()?
            }
            None => {
                let mut stmt = self.conn.prepare(
                    "SELECT id, category, name, localised_name, count, updated_at
                     FROM materials WHERE count > 0
                     ORDER BY category ASC, count DESC, name ASC",
                )?;
                let rows = stmt.query_map([], map_material_row)?;
                rows.collect::<rusqlite::Result<_>>()?
            }
        };

        let engineers: Vec<EngineerRecord> = match commander_id {
            Some(id) => {
                let mut stmt = self.conn.prepare(
                    "SELECT id, engineer_id, name, progress, rank, rank_progress, updated_at
                     FROM engineers WHERE commander_id = ?1
                     ORDER BY rank DESC, progress ASC, name ASC",
                )?;
                let rows = stmt.query_map(params![id], map_engineer_row)?;
                rows.collect::<rusqlite::Result<_>>()?
            }
            None => {
                let mut stmt = self.conn.prepare(
                    "SELECT id, engineer_id, name, progress, rank, rank_progress, updated_at
                     FROM engineers ORDER BY rank DESC, progress ASC, name ASC",
                )?;
                let rows = stmt.query_map([], map_engineer_row)?;
                rows.collect::<rusqlite::Result<_>>()?
            }
        };

        let shopping_list: Vec<ShoppingItemRecord> = match commander_id {
            Some(id) => {
                let mut stmt = self.conn.prepare(
                    "SELECT id, material_name, category, target_count, note
                     FROM shopping_list WHERE commander_id = ?1 ORDER BY category ASC, material_name ASC",
                )?;
                let rows = stmt.query_map(params![id], map_shopping_row)?;
                rows.collect::<rusqlite::Result<_>>()?
            }
            None => Vec::new(),
        };

        let total_fleet_value = ships.iter().map(|s| s.hull_value + s.modules_value).sum();
        let unlocked_engineers = engineers
            .iter()
            .filter(|e| e.progress.eq_ignore_ascii_case("Unlocked"))
            .count() as i64;

        Ok(FleetOverview {
            ships,
            materials,
            engineers,
            shopping_list,
            total_fleet_value,
            unlocked_engineers,
        })
    }

    pub fn upsert_shopping_item(
        &self,
        commander_id: i64,
        material_name: &str,
        category: &str,
        target_count: i64,
        note: &str,
    ) -> rusqlite::Result<()> {
        self.conn.execute(
            "INSERT INTO shopping_list (commander_id, material_name, category, target_count, note)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(commander_id, material_name) DO UPDATE SET
                category = excluded.category,
                target_count = excluded.target_count,
                note = excluded.note",
            params![commander_id, material_name, category, target_count.max(1), note],
        )?;
        Ok(())
    }

    pub fn delete_shopping_item(&self, item_id: i64) -> rusqlite::Result<()> {
        self.conn.execute("DELETE FROM shopping_list WHERE id = ?1", params![item_id])?;
        Ok(())
    }

    pub fn add_sync_log(
        &self,
        provider: &str,
        direction: &str,
        event_type: &str,
        status: &str,
        message: &str,
        created_at: &str,
    ) -> rusqlite::Result<()> {
        self.conn.execute(
            "INSERT INTO sync_log (provider, direction, event_type, status, message, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![provider, direction, event_type, status, message, created_at],
        )?;
        self.conn.execute(
            "DELETE FROM sync_log WHERE id NOT IN (SELECT id FROM sync_log ORDER BY id DESC LIMIT 500)",
            [],
        )?;
        Ok(())
    }

    pub fn list_sync_logs(&self, provider: Option<&str>, limit: i64) -> rusqlite::Result<Vec<SyncLogRecord>> {
        let clamped = limit.clamp(1, 500);
        if let Some(p) = provider.filter(|s| !s.is_empty() && *s != "all") {
            let mut stmt = self.conn.prepare(
                "SELECT id, provider, direction, event_type, status, message, created_at
                 FROM sync_log WHERE provider = ?1 ORDER BY id DESC LIMIT ?2",
            )?;
            let rows = stmt
                .query_map(params![p, clamped], |r| {
                    Ok(SyncLogRecord {
                        id: r.get(0)?,
                        provider: r.get(1)?,
                        direction: r.get(2)?,
                        event_type: r.get(3)?,
                        status: r.get(4)?,
                        message: r.get(5)?,
                        created_at: r.get(6)?,
                    })
                })?
                .collect::<Result<Vec<_>, _>>()?;
            Ok(rows)
        } else {
            let mut stmt = self.conn.prepare(
                "SELECT id, provider, direction, event_type, status, message, created_at
                 FROM sync_log ORDER BY id DESC LIMIT ?1",
            )?;
            let rows = stmt
                .query_map(params![clamped], |r| {
                    Ok(SyncLogRecord {
                        id: r.get(0)?,
                        provider: r.get(1)?,
                        direction: r.get(2)?,
                        event_type: r.get(3)?,
                        status: r.get(4)?,
                        message: r.get(5)?,
                        created_at: r.get(6)?,
                    })
                })?
                .collect::<Result<Vec<_>, _>>()?;
            Ok(rows)
        }
    }

    pub fn clear_sync_logs(&self) -> rusqlite::Result<()> {
        self.conn.execute("DELETE FROM sync_log", [])?;
        Ok(())
    }

    pub fn get_latest_eddn_events(&self, limit: i64) -> rusqlite::Result<Vec<(String, String, String)>> {
        let mut stmt = self.conn.prepare(
            "SELECT e.event_type, e.raw_json, c.fid
             FROM journal_events e
             JOIN commanders c ON c.id = e.commander_id
             WHERE e.event_type IN ('FSDJump', 'Docked', 'Location', 'Scan', 'SAASignalsFound', 'FSSDiscoveryScan', 'CarrierJump')
             ORDER BY e.id DESC LIMIT ?1",
        )?;
        let rows = stmt
            .query_map(params![limit.clamp(1, 20)], |r| {
                Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?))
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn get_setting(&self, key: &str) -> rusqlite::Result<Option<String>> {
        self.conn
            .query_row(
                "SELECT value_json FROM app_settings WHERE key = ?1",
                params![key],
                |r| r.get(0),
            )
            .optional()
    }

    pub fn set_setting(&self, key: &str, value_json: &str) -> rusqlite::Result<()> {
        self.conn.execute(
            "INSERT INTO app_settings (key, value_json) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json",
            params![key, value_json],
        )?;
        Ok(())
    }

    pub fn get_all_settings(&self) -> rusqlite::Result<HashMap<String, serde_json::Value>> {
        let mut stmt = self.conn.prepare("SELECT key, value_json FROM app_settings")?;
        let mut map = HashMap::new();
        let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
        for row in rows {
            let (k, v) = row?;
            if let Ok(parsed) = serde_json::from_str::<serde_json::Value>(&v) {
                map.insert(k, parsed);
            }
        }
        Ok(map)
    }
}

fn map_ship_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<ShipRecord> {
    Ok(ShipRecord {
        id: r.get(0)?,
        ship_id: r.get(1)?,
        ship_type: r.get(2)?,
        ship_name: r.get(3)?,
        ship_ident: r.get(4)?,
        hull_value: r.get(5)?,
        modules_value: r.get(6)?,
        rebuy: r.get(7)?,
        unladen_mass: r.get(8)?,
        cargo_capacity: r.get(9)?,
        max_jump_range: r.get(10)?,
        location_system: r.get(11)?,
        location_station: r.get(12)?,
        modules_json: r.get(13)?,
        is_current: r.get::<_, i64>(14)? != 0,
        updated_at: r.get(15)?,
    })
}

fn map_material_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<MaterialRecord> {
    Ok(MaterialRecord {
        id: r.get(0)?,
        category: r.get(1)?,
        name: r.get(2)?,
        localised_name: r.get(3)?,
        count: r.get(4)?,
        updated_at: r.get(5)?,
    })
}

fn map_engineer_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<EngineerRecord> {
    Ok(EngineerRecord {
        id: r.get(0)?,
        engineer_id: r.get(1)?,
        name: r.get(2)?,
        progress: r.get(3)?,
        rank: r.get(4)?,
        rank_progress: r.get(5)?,
        updated_at: r.get(6)?,
    })
}

fn map_shopping_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<ShoppingItemRecord> {
    Ok(ShoppingItemRecord {
        id: r.get(0)?,
        material_name: r.get(1)?,
        category: r.get(2)?,
        target_count: r.get(3)?,
        note: r.get(4)?,
    })
}

fn map_body_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<SystemBodyRecord> {
    Ok(SystemBodyRecord {
        id: r.get(0)?,
        star_system: r.get(1)?,
        body_id: r.get(2)?,
        body_name: r.get(3)?,
        body_kind: r.get(4)?,
        sub_type: r.get(5)?,
        distance_ls: r.get(6)?,
        mass_em: r.get(7)?,
        radius_km: r.get(8)?,
        terraform_state: r.get(9)?,
        landable: r.get::<_, i64>(10)? != 0,
        atmosphere: r.get(11)?,
        volcanism: r.get(12)?,
        was_discovered: r.get::<_, i64>(13)? != 0,
        was_mapped: r.get::<_, i64>(14)? != 0,
        is_mapped: r.get::<_, i64>(15)? != 0,
        bio_signals: r.get(16)?,
        geo_signals: r.get(17)?,
        estimated_value: r.get(18)?,
        scanned_at: r.get(19)?,
    })
}

fn map_organic_row(r: &rusqlite::Row<'_>) -> rusqlite::Result<OrganicScanRecord> {
    Ok(OrganicScanRecord {
        id: r.get(0)?,
        star_system: r.get(1)?,
        body_name: r.get(2)?,
        genus: r.get(3)?,
        species: r.get(4)?,
        variant: r.get(5)?,
        scan_type: r.get(6)?,
        samples_count: r.get(7)?,
        estimated_value: r.get(8)?,
        sold: r.get::<_, i64>(9)? != 0,
        scanned_at: r.get(10)?,
    })
}

fn ensure_commander_tx(tx: &rusqlite::Transaction<'_>, fid: &str, name: &str) -> rusqlite::Result<i64> {
    if let Some(id) = tx
        .query_row("SELECT id FROM commanders WHERE fid = ?1", params![fid], |r| r.get::<_, i64>(0))
        .optional()?
    {
        return Ok(id);
    }

    let safe_name = if name.is_empty() { "Unknown CMDR" } else { name };
    tx.execute(
        "INSERT INTO commanders (fid, name) VALUES (?1, ?2)",
        params![fid, safe_name],
    )?;
    Ok(tx.last_insert_rowid())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_db_insert_and_query() {
        let mut db = Database::open_in_memory().unwrap();
        let mut updates = HashMap::new();
        updates.insert(
            "F12345".to_string(),
            CommanderUpdate {
                name: Some("gOOvER".to_string()),
                credits: Some(1_250_000_000),
                ship_type: Some("Mandalay".to_string()),
                last_system: Some("Sol".to_string()),
                updated_at: "2026-12-30T15:00:00Z".to_string(),
                ..Default::default()
            },
        );

        let events = vec![NewJournalEvent {
            commander_fid: "F12345".to_string(),
            commander_name: "gOOvER".to_string(),
            timestamp: "2026-12-30T15:00:00Z".to_string(),
            event_type: "FSDJump".to_string(),
            category: "navigation".to_string(),
            star_system: "Sol".to_string(),
            station_name: String::new(),
            summary: "Jumped to Sol (14.20 ly)".to_string(),
            raw_json: r#"{"event":"FSDJump","StarSystem":"Sol"}"#.to_string(),
        }];

        let count = db
            .save_journal_batch(
                "Journal.2026.log",
                128,
                1700000,
                "F12345",
                "gOOvER",
                "Sol",
                "",
                &events,
                &updates,
                &[],
                &[],
                &[],
                &[],
                &[],
                &[],
                &OpsBatch::default(),
                &[],
                &MiningBatch::default(),
                &BgsBatch::default(),
                &AnalyticsBatch::default(),
            )
            .unwrap();
        assert_eq!(count, 1);

        let cmdrs = db.list_commanders().unwrap();
        assert_eq!(cmdrs.len(), 1);
        assert_eq!(cmdrs[0].name, "gOOvER");
        assert_eq!(cmdrs[0].credits, 1_250_000_000);

        let res = db
            .query_events(&EventQuery {
                commander_id: Some(cmdrs[0].id),
                search: Some("Sol".to_string()),
                category: Some("navigation".to_string()),
                event_type: None,
                limit: 50,
                offset: 0,
            })
            .unwrap();
        assert_eq!(res.total, 1);
        assert_eq!(res.items[0].star_system, "Sol");
    }
}
