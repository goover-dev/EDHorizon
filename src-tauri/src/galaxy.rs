use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VisitedSystemRecord {
    pub star_system: String,
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub star_class: String,
    pub visit_count: i64,
    pub last_visited: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BookmarkRecord {
    pub id: i64,
    pub star_system: String,
    pub body_name: String,
    pub latitude: Option<f64>,
    pub longitude: Option<f64>,
    pub x: Option<f64>,
    pub y: Option<f64>,
    pub z: Option<f64>,
    pub category: String,
    pub notes: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CaptainsLogRecord {
    pub id: i64,
    pub star_system: String,
    pub body_name: String,
    pub title: String,
    pub entry: String,
    pub tags: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExpeditionRecord {
    pub id: i64,
    pub name: String,
    pub description: String,
    pub waypoints: Vec<String>,
    pub current_index: i64,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RareBodyAlert {
    pub star_system: String,
    pub body_name: String,
    pub sub_type: String,
    pub reason: String,
    pub estimated_value: i64,
    pub scanned_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenshotItem {
    pub filename: String,
    pub path: String,
    pub ext: String,
    pub size_bytes: u64,
    pub modified_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GalaxyOverview {
    pub visited_systems: Vec<VisitedSystemRecord>,
    pub bookmarks: Vec<BookmarkRecord>,
    pub captains_log: Vec<CaptainsLogRecord>,
    pub expeditions: Vec<ExpeditionRecord>,
    pub rare_alerts: Vec<RareBodyAlert>,
    pub screenshot_dir: String,
    pub screenshots: Vec<ScreenshotItem>,
}

#[derive(Debug, Clone)]
pub struct VisitedSystemUpsert {
    pub fid: String,
    pub cmdr_name: String,
    pub star_system: String,
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub star_class: String,
    pub visited_at: String,
}

pub fn migrate(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS visited_systems (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            star_system TEXT NOT NULL,
            x REAL NOT NULL,
            y REAL NOT NULL,
            z REAL NOT NULL,
            star_class TEXT NOT NULL DEFAULT '',
            visit_count INTEGER NOT NULL DEFAULT 1,
            first_visited TEXT NOT NULL DEFAULT '',
            last_visited TEXT NOT NULL DEFAULT '',
            UNIQUE(commander_id, star_system),
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_visited_cmdr_last ON visited_systems(commander_id, last_visited DESC);

        CREATE TABLE IF NOT EXISTS bookmarks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            star_system TEXT NOT NULL,
            body_name TEXT NOT NULL DEFAULT '',
            latitude REAL,
            longitude REAL,
            x REAL,
            y REAL,
            z REAL,
            category TEXT NOT NULL DEFAULT 'General',
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS captains_log (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            star_system TEXT NOT NULL DEFAULT '',
            body_name TEXT NOT NULL DEFAULT '',
            title TEXT NOT NULL,
            entry TEXT NOT NULL,
            tags TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS expeditions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            waypoints_json TEXT NOT NULL DEFAULT '[]',
            current_index INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );",
    )
}

pub fn reset_visited_systems(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM visited_systems", [])?;
    Ok(())
}

pub fn extract_visited_system(
    event_type: &str,
    v: &Value,
    fid: &str,
    cmdr_name: &str,
    timestamp: &str,
    out: &mut Vec<VisitedSystemUpsert>,
) {
    if !matches!(event_type, "FSDJump" | "Location" | "CarrierJump") {
        return;
    }
    let Some(sys) = v.get("StarSystem").and_then(Value::as_str).filter(|s| !s.is_empty()) else {
        return;
    };
    let Some(pos) = v.get("StarPos").and_then(Value::as_array) else {
        return;
    };
    if pos.len() < 3 {
        return;
    }
    let (Some(x), Some(y), Some(z)) = (pos[0].as_f64(), pos[1].as_f64(), pos[2].as_f64()) else {
        return;
    };
    let star_class = v
        .get("StarClass")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();

    out.push(VisitedSystemUpsert {
        fid: fid.to_string(),
        cmdr_name: cmdr_name.to_string(),
        star_system: sys.to_string(),
        x,
        y,
        z,
        star_class,
        visited_at: timestamp.to_string(),
    });
}

pub fn save_visited_systems(
    tx: &Transaction<'_>,
    fid_to_id: &mut HashMap<String, i64>,
    systems: &[VisitedSystemUpsert],
) -> rusqlite::Result<()> {
    for s in systems {
        let cid = if let Some(&id) = fid_to_id.get(&s.fid) {
            id
        } else if let Some(id) = tx
            .query_row("SELECT id FROM commanders WHERE fid = ?1", params![s.fid], |r| {
                r.get::<_, i64>(0)
            })
            .optional()?
        {
            fid_to_id.insert(s.fid.clone(), id);
            id
        } else {
            let safe_name = if s.cmdr_name.is_empty() {
                "Unknown CMDR"
            } else {
                &s.cmdr_name
            };
            tx.execute(
                "INSERT INTO commanders (fid, name) VALUES (?1, ?2)",
                params![s.fid, safe_name],
            )?;
            let id = tx.last_insert_rowid();
            fid_to_id.insert(s.fid.clone(), id);
            id
        };

        tx.execute(
            "INSERT INTO visited_systems (commander_id, star_system, x, y, z, star_class, visit_count, first_visited, last_visited)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1, ?7, ?7)
             ON CONFLICT(commander_id, star_system) DO UPDATE SET
                x = excluded.x,
                y = excluded.y,
                z = excluded.z,
                star_class = CASE WHEN excluded.star_class != '' THEN excluded.star_class ELSE visited_systems.star_class END,
                visit_count = visited_systems.visit_count + 1,
                last_visited = CASE WHEN excluded.last_visited > visited_systems.last_visited THEN excluded.last_visited ELSE visited_systems.last_visited END",
            params![cid, s.star_system, s.x, s.y, s.z, s.star_class, s.visited_at],
        )?;
    }
    Ok(())
}

pub fn default_screenshot_dir() -> PathBuf {
    dirs::picture_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("Frontier Developments")
        .join("Elite Dangerous")
}

pub fn list_screenshots(dir: &Path) -> Vec<ScreenshotItem> {
    if !dir.exists() || !dir.is_dir() {
        return vec![];
    }
    let mut items: Vec<ScreenshotItem> = fs::read_dir(dir)
        .ok()
        .into_iter()
        .flatten()
        .filter_map(|e| e.ok())
        .filter_map(|e| {
            let p = e.path();
            if !p.is_file() {
                return None;
            }
            let ext = p
                .extension()
                .and_then(|x| x.to_str())
                .map(|x| x.to_lowercase())?;
            if !matches!(ext.as_str(), "bmp" | "png" | "jpg" | "jpeg" | "webp") {
                return None;
            }
            let meta = e.metadata().ok()?;
            let modified_at = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .map(|d| d.as_secs() as i64)
                .unwrap_or(0);
            Some(ScreenshotItem {
                filename: p.file_name()?.to_string_lossy().to_string(),
                path: p.to_string_lossy().to_string(),
                ext,
                size_bytes: meta.len(),
                modified_at,
            })
        })
        .collect();

    items.sort_by(|a, b| b.modified_at.cmp(&a.modified_at));
    items.truncate(120);
    items
}

pub fn convert_bmp_to_png(
    screenshot_dir: &Path,
    filename: &str,
    star_system_prefix: Option<&str>,
) -> Result<String, String> {
    if filename.contains('/') || filename.contains('\\') || filename.contains("..") {
        return Err("Invalid screenshot filename.".to_string());
    }
    let base_canon = fs::canonicalize(screenshot_dir)
        .map_err(|_| "Screenshot directory does not exist.".to_string())?;
    let src_path = screenshot_dir.join(filename);
    let src_canon = fs::canonicalize(&src_path)
        .map_err(|_| "Screenshot file not found.".to_string())?;

    if !src_canon.starts_with(&base_canon) {
        return Err("Access denied: file is outside screenshot directory.".to_string());
    }

    let stem = src_canon
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("screenshot");

    let safe_prefix = star_system_prefix
        .map(|s| {
            s.chars()
                .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_' || *c == ' ')
                .collect::<String>()
                .trim()
                .replace(' ', "_")
        })
        .filter(|s| !s.is_empty());

    let out_name = match safe_prefix {
        Some(pref) => format!("{pref}_{stem}.png"),
        None => format!("{stem}.png"),
    };
    let out_path = base_canon.join(out_name);

    let img = image::open(&src_canon).map_err(|e| format!("Failed to decode image: {e}"))?;
    img.save_with_format(&out_path, image::ImageFormat::Png)
        .map_err(|e| format!("Failed to write PNG: {e}"))?;

    Ok(out_path.to_string_lossy().to_string())
}

pub fn get_galaxy_overview(
    conn: &Connection,
    commander_id: Option<i64>,
) -> rusqlite::Result<GalaxyOverview> {
    let shot_dir = default_screenshot_dir();
    let screenshots = list_screenshots(&shot_dir);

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
                return Ok(GalaxyOverview {
                    visited_systems: vec![],
                    bookmarks: vec![],
                    captains_log: vec![],
                    expeditions: vec![],
                    rare_alerts: vec![],
                    screenshot_dir: shot_dir.to_string_lossy().to_string(),
                    screenshots,
                });
            }
        },
    };

    let mut vs_stmt = conn.prepare(
        "SELECT star_system, x, y, z, star_class, visit_count, last_visited
         FROM visited_systems WHERE commander_id = ?1
         ORDER BY last_visited ASC LIMIT 2500",
    )?;
    let visited_systems = vs_stmt
        .query_map(params![cid], |r| {
            Ok(VisitedSystemRecord {
                star_system: r.get(0)?,
                x: r.get(1)?,
                y: r.get(2)?,
                z: r.get(3)?,
                star_class: r.get(4)?,
                visit_count: r.get(5)?,
                last_visited: r.get(6)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut bm_stmt = conn.prepare(
        "SELECT id, star_system, body_name, latitude, longitude, x, y, z, category, notes, created_at
         FROM bookmarks WHERE commander_id = ?1 ORDER BY id DESC",
    )?;
    let bookmarks = bm_stmt
        .query_map(params![cid], |r| {
            Ok(BookmarkRecord {
                id: r.get(0)?,
                star_system: r.get(1)?,
                body_name: r.get(2)?,
                latitude: r.get(3)?,
                longitude: r.get(4)?,
                x: r.get(5)?,
                y: r.get(6)?,
                z: r.get(7)?,
                category: r.get(8)?,
                notes: r.get(9)?,
                created_at: r.get(10)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut log_stmt = conn.prepare(
        "SELECT id, star_system, body_name, title, entry, tags, created_at
         FROM captains_log WHERE commander_id = ?1 ORDER BY id DESC LIMIT 200",
    )?;
    let captains_log = log_stmt
        .query_map(params![cid], |r| {
            Ok(CaptainsLogRecord {
                id: r.get(0)?,
                star_system: r.get(1)?,
                body_name: r.get(2)?,
                title: r.get(3)?,
                entry: r.get(4)?,
                tags: r.get(5)?,
                created_at: r.get(6)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut exp_stmt = conn.prepare(
        "SELECT id, name, description, waypoints_json, current_index, updated_at
         FROM expeditions WHERE commander_id = ?1 ORDER BY updated_at DESC",
    )?;
    let expeditions = exp_stmt
        .query_map(params![cid], |r| {
            let wp_json: String = r.get(3)?;
            let waypoints: Vec<String> = serde_json::from_str(&wp_json).unwrap_or_default();
            Ok(ExpeditionRecord {
                id: r.get(0)?,
                name: r.get(1)?,
                description: r.get(2)?,
                waypoints,
                current_index: r.get(4)?,
                updated_at: r.get(5)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    // Compute rare/notable body alerts from scanned system_bodies
    let mut rare_stmt = conn.prepare(
        "SELECT star_system, body_name, sub_type, terraform_state, landable, bio_signals, distance_ls, estimated_value, scanned_at
         FROM system_bodies
         WHERE commander_id = ?1
           AND (
             sub_type LIKE '%Earthlike%'
             OR sub_type LIKE '%Ammonia%'
             OR bio_signals >= 4
             OR (terraform_state != '' AND sub_type LIKE '%Water%')
             OR (landable = 1 AND distance_ls > 0 AND distance_ls < 8.0)
           )
         ORDER BY estimated_value DESC, scanned_at DESC LIMIT 80",
    )?;
    let rare_alerts = rare_stmt
        .query_map(params![cid], |r| {
            let sub_type: String = r.get(2)?;
            let tf: String = r.get(3)?;
            let landable: bool = r.get::<_, i64>(4)? != 0;
            let bio: i64 = r.get(5)?;
            let dist: f64 = r.get(6)?;
            let mut reasons = Vec::new();
            if sub_type.contains("Earthlike") {
                reasons.push("Earth-Like World".to_string());
            } else if sub_type.contains("Ammonia") {
                reasons.push("Ammonia World".to_string());
            } else if !tf.is_empty() && sub_type.contains("Water") {
                reasons.push("Terraformable Water World".to_string());
            }
            if bio >= 4 {
                reasons.push(format!("{bio} Bio Signals"));
            }
            if landable && dist > 0.0 && dist < 8.0 {
                reasons.push(format!("Close Orbit Landable ({dist:.1} LS)"));
            }
            Ok(RareBodyAlert {
                star_system: r.get(0)?,
                body_name: r.get(1)?,
                sub_type,
                reason: reasons.join(" • "),
                estimated_value: r.get(7)?,
                scanned_at: r.get(8)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(GalaxyOverview {
        visited_systems,
        bookmarks,
        captains_log,
        expeditions,
        rare_alerts,
        screenshot_dir: shot_dir.to_string_lossy().to_string(),
        screenshots,
    })
}

pub fn add_bookmark(
    conn: &Connection,
    commander_id: i64,
    star_system: &str,
    body_name: &str,
    latitude: Option<f64>,
    longitude: Option<f64>,
    category: &str,
    notes: &str,
    created_at: &str,
) -> rusqlite::Result<()> {
    // Auto-fill galactic coordinates from visited_systems if known
    let coords: Option<(f64, f64, f64)> = conn
        .query_row(
            "SELECT x, y, z FROM visited_systems WHERE commander_id = ?1 AND star_system = ?2 LIMIT 1",
            params![commander_id, star_system],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .optional()?;

    conn.execute(
        "INSERT INTO bookmarks (commander_id, star_system, body_name, latitude, longitude, x, y, z, category, notes, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
        params![
            commander_id,
            star_system,
            body_name,
            latitude,
            longitude,
            coords.map(|c| c.0),
            coords.map(|c| c.1),
            coords.map(|c| c.2),
            category,
            notes,
            created_at
        ],
    )?;
    Ok(())
}

pub fn delete_bookmark(conn: &Connection, id: i64) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM bookmarks WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn add_captains_log(
    conn: &Connection,
    commander_id: i64,
    star_system: &str,
    body_name: &str,
    title: &str,
    entry: &str,
    tags: &str,
    created_at: &str,
) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO captains_log (commander_id, star_system, body_name, title, entry, tags, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![commander_id, star_system, body_name, title, entry, tags, created_at],
    )?;
    Ok(())
}

pub fn delete_captains_log(conn: &Connection, id: i64) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM captains_log WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn save_expedition(
    conn: &Connection,
    id: Option<i64>,
    commander_id: i64,
    name: &str,
    description: &str,
    waypoints: &[String],
    current_index: i64,
    updated_at: &str,
) -> rusqlite::Result<()> {
    let wp_json = serde_json::to_string(waypoints).unwrap_or_else(|_| "[]".to_string());
    if let Some(existing_id) = id {
        conn.execute(
            "UPDATE expeditions SET name = ?1, description = ?2, waypoints_json = ?3, current_index = ?4, updated_at = ?5
             WHERE id = ?6 AND commander_id = ?7",
            params![name, description, wp_json, current_index.max(0), updated_at, existing_id, commander_id],
        )?;
    } else {
        conn.execute(
            "INSERT INTO expeditions (commander_id, name, description, waypoints_json, current_index, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![commander_id, name, description, wp_json, current_index.max(0), updated_at],
        )?;
    }
    Ok(())
}

pub fn delete_expedition(conn: &Connection, id: i64) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM expeditions WHERE id = ?1", params![id])?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_visited_systems_bookmarks_and_expeditions() {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE commanders (id INTEGER PRIMARY KEY AUTOINCREMENT, fid TEXT UNIQUE, name TEXT, updated_at TEXT DEFAULT '');
             CREATE TABLE system_bodies (id INTEGER PRIMARY KEY, commander_id INTEGER, star_system TEXT, body_name TEXT, sub_type TEXT, terraform_state TEXT, landable INTEGER, bio_signals INTEGER, distance_ls REAL, estimated_value INTEGER, scanned_at TEXT);",
        )
        .unwrap();
        migrate(&conn).unwrap();

        let mut systems = Vec::new();
        let jump = json!({
            "StarSystem": "Sagittarius A*",
            "StarPos": [25.21875, -20.90625, 25899.96875],
            "StarClass": "H"
        });
        extract_visited_system("FSDJump", &jump, "F1", "gOOvER", "2026-12-30T17:00:00Z", &mut systems);
        assert_eq!(systems.len(), 1);

        let tx = conn.transaction().unwrap();
        let mut map = HashMap::new();
        save_visited_systems(&tx, &mut map, &systems).unwrap();
        tx.commit().unwrap();

        let cid = map["F1"];
        add_bookmark(&conn, cid, "Sagittarius A*", "", None, None, "Landmark", "Center of the galaxy", "2026-12-30T17:01:00Z").unwrap();
        add_captains_log(&conn, cid, "Sagittarius A*", "", "Reached the Core", "Incredible view.", "exploration,core", "2026-12-30T17:02:00Z").unwrap();
        save_expedition(&conn, None, cid, "Distant Worlds", "Sol to Beagle Point", &["Sol".to_string(), "Colonia".to_string(), "Sagittarius A*".to_string()], 1, "2026-12-30T17:03:00Z").unwrap();

        let ov = get_galaxy_overview(&conn, Some(cid)).unwrap();
        assert_eq!(ov.visited_systems.len(), 1);
        assert_eq!(ov.bookmarks.len(), 1);
        assert!(ov.bookmarks[0].z.unwrap() > 25000.0);
        assert_eq!(ov.captains_log.len(), 1);
        assert_eq!(ov.expeditions.len(), 1);
        assert_eq!(ov.expeditions[0].waypoints.len(), 3);
    }
}
