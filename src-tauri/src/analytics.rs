use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CombatKillRecord {
    pub id: i64,
    pub timestamp: String,
    pub star_system: String,
    pub target_ship: String,
    pub victim_faction: String,
    pub reward: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CombatSummaryRow {
    pub label: String,
    pub kills: i64,
    pub total_bounty: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommunityGoalRecord {
    pub cg_id: i64,
    pub title: String,
    pub star_system: String,
    pub market_name: String,
    pub expiry: String,
    pub is_complete: bool,
    pub current_total: i64,
    pub player_contribution: i64,
    pub player_percentile_band: i64,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyActivityPoint {
    pub day: String,
    pub jumps: i64,
    pub scans: i64,
    pub net_credits: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CategoryIncomePoint {
    pub category: String,
    pub income: i64,
    pub expense: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsOverview {
    pub statistics_json: String,
    pub daily_activity: Vec<DailyActivityPoint>,
    pub income_by_category: Vec<CategoryIncomePoint>,
    pub recent_kills: Vec<CombatKillRecord>,
    pub kills_by_ship: Vec<CombatSummaryRow>,
    pub kills_by_faction: Vec<CombatSummaryRow>,
    pub total_kills: i64,
    pub total_bounties: i64,
    pub community_goals: Vec<CommunityGoalRecord>,
}

#[derive(Debug, Default)]
pub struct AnalyticsBatch {
    pub statistics: Vec<(String, String, String, String)>, // fid, name, ts, raw_json
    pub kills: Vec<(String, String, String, String, String, String, i64)>, // fid, name, ts, sys, target, faction, reward
    pub cgs: Vec<(String, String, CommunityGoalRecord)>,
}

pub fn migrate(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS commander_statistics (
            commander_id INTEGER PRIMARY KEY,
            raw_json TEXT NOT NULL DEFAULT '{}',
            updated_at TEXT NOT NULL DEFAULT '',
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS combat_kills (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            timestamp TEXT NOT NULL,
            star_system TEXT NOT NULL DEFAULT '',
            target_ship TEXT NOT NULL DEFAULT '',
            victim_faction TEXT NOT NULL DEFAULT '',
            reward INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_kills_cmdr_ts ON combat_kills(commander_id, timestamp DESC);

        CREATE TABLE IF NOT EXISTS community_goals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            commander_id INTEGER NOT NULL,
            cg_id INTEGER NOT NULL,
            title TEXT NOT NULL DEFAULT '',
            star_system TEXT NOT NULL DEFAULT '',
            market_name TEXT NOT NULL DEFAULT '',
            expiry TEXT NOT NULL DEFAULT '',
            is_complete INTEGER NOT NULL DEFAULT 0,
            current_total INTEGER NOT NULL DEFAULT 0,
            player_contribution INTEGER NOT NULL DEFAULT 0,
            player_percentile_band INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL DEFAULT '',
            UNIQUE(commander_id, cg_id),
            FOREIGN KEY (commander_id) REFERENCES commanders(id) ON DELETE CASCADE
        );",
    )
}

pub fn reset_tables(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "DELETE FROM community_goals;
         DELETE FROM combat_kills;
         DELETE FROM commander_statistics;",
    )
}

pub fn extract_analytics_data(
    event_type: &str,
    v: &Value,
    fid: &str,
    cmdr_name: &str,
    current_system: &str,
    timestamp: &str,
    batch: &mut AnalyticsBatch,
) {
    match event_type {
        "Statistics" => {
            if let Ok(raw) = serde_json::to_string(v) {
                batch.statistics.push((
                    fid.to_string(),
                    cmdr_name.to_string(),
                    timestamp.to_string(),
                    raw,
                ));
            }
        }
        "Bounty" => {
            let target = v
                .get("Target_Localised")
                .or_else(|| v.get("Target"))
                .and_then(Value::as_str)
                .unwrap_or("Unknown Ship")
                .to_string();
            let faction = v
                .get("VictimFaction")
                .and_then(Value::as_str)
                .unwrap_or("Unknown Faction")
                .to_string();
            let reward = v
                .get("TotalReward")
                .or_else(|| v.get("Reward"))
                .and_then(Value::as_i64)
                .unwrap_or(0);
            batch.kills.push((
                fid.to_string(),
                cmdr_name.to_string(),
                timestamp.to_string(),
                current_system.to_string(),
                target,
                faction,
                reward,
            ));
        }
        "CommunityGoal" => {
            if let Some(arr) = v.get("CurrentGoals").and_then(Value::as_array) {
                for g in arr {
                    let Some(cg_id) = g.get("CGID").and_then(Value::as_i64) else {
                        continue;
                    };
                    batch.cgs.push((
                        fid.to_string(),
                        cmdr_name.to_string(),
                        CommunityGoalRecord {
                            cg_id,
                            title: g
                                .get("Title")
                                .and_then(Value::as_str)
                                .unwrap_or("Community Goal")
                                .to_string(),
                            star_system: g
                                .get("SystemName")
                                .and_then(Value::as_str)
                                .unwrap_or("")
                                .to_string(),
                            market_name: g
                                .get("MarketName")
                                .and_then(Value::as_str)
                                .unwrap_or("")
                                .to_string(),
                            expiry: g
                                .get("Expiry")
                                .and_then(Value::as_str)
                                .unwrap_or("")
                                .to_string(),
                            is_complete: g
                                .get("IsComplete")
                                .and_then(Value::as_bool)
                                .unwrap_or(false),
                            current_total: g
                                .get("CurrentTotal")
                                .and_then(Value::as_i64)
                                .unwrap_or(0),
                            player_contribution: g
                                .get("PlayerContribution")
                                .and_then(Value::as_i64)
                                .unwrap_or(0),
                            player_percentile_band: g
                                .get("PlayerPercentileBand")
                                .and_then(Value::as_i64)
                                .unwrap_or(0),
                            updated_at: timestamp.to_string(),
                        },
                    ));
                }
            }
        }
        _ => {}
    }
}

pub fn save_analytics_batch(
    tx: &Transaction<'_>,
    fid_to_id: &mut HashMap<String, i64>,
    batch: &AnalyticsBatch,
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
        let safe = if name.is_empty() { "Unknown CMDR" } else { name };
        tx.execute(
            "INSERT INTO commanders (fid, name) VALUES (?1, ?2)",
            params![fid, safe],
        )?;
        let id = tx.last_insert_rowid();
        fid_to_id.insert(fid.to_string(), id);
        Ok(id)
    };

    for (fid, name, ts, raw_json) in &batch.statistics {
        let cid = resolve(fid, name)?;
        tx.execute(
            "INSERT INTO commander_statistics (commander_id, raw_json, updated_at)
             VALUES (?1, ?2, ?3)
             ON CONFLICT(commander_id) DO UPDATE SET
                raw_json = excluded.raw_json,
                updated_at = excluded.updated_at",
            params![cid, raw_json, ts],
        )?;
    }

    for (fid, name, ts, sys, target, faction, reward) in &batch.kills {
        let cid = resolve(fid, name)?;
        tx.execute(
            "INSERT INTO combat_kills (commander_id, timestamp, star_system, target_ship, victim_faction, reward)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![cid, ts, sys, target, faction, reward],
        )?;
    }

    for (fid, name, cg) in &batch.cgs {
        let cid = resolve(fid, name)?;
        tx.execute(
            "INSERT INTO community_goals (
                commander_id, cg_id, title, star_system, market_name, expiry, is_complete,
                current_total, player_contribution, player_percentile_band, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
             ON CONFLICT(commander_id, cg_id) DO UPDATE SET
                title = excluded.title,
                star_system = excluded.star_system,
                market_name = excluded.market_name,
                expiry = excluded.expiry,
                is_complete = excluded.is_complete,
                current_total = excluded.current_total,
                player_contribution = excluded.player_contribution,
                player_percentile_band = excluded.player_percentile_band,
                updated_at = excluded.updated_at",
            params![
                cid,
                cg.cg_id,
                cg.title,
                cg.star_system,
                cg.market_name,
                cg.expiry,
                if cg.is_complete { 1 } else { 0 },
                cg.current_total,
                cg.player_contribution,
                cg.player_percentile_band,
                cg.updated_at,
            ],
        )?;
    }

    Ok(())
}

pub fn get_analytics_overview(
    conn: &Connection,
    commander_id: Option<i64>,
) -> rusqlite::Result<AnalyticsOverview> {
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
                return Ok(AnalyticsOverview {
                    statistics_json: "{}".to_string(),
                    daily_activity: vec![],
                    income_by_category: vec![],
                    recent_kills: vec![],
                    kills_by_ship: vec![],
                    kills_by_faction: vec![],
                    total_kills: 0,
                    total_bounties: 0,
                    community_goals: vec![],
                });
            }
        },
    };

    let statistics_json = conn
        .query_row(
            "SELECT raw_json FROM commander_statistics WHERE commander_id = ?1",
            params![cid],
            |r| r.get::<_, String>(0),
        )
        .optional()?
        .unwrap_or_else(|| "{}".to_string());

    // Daily jumps, scans, and net credits (last 30 active days)
    let mut daily_map: HashMap<String, (i64, i64, i64)> = HashMap::new();
    {
        let mut stmt = conn.prepare(
            "SELECT substr(timestamp, 1, 10) AS day,
                    SUM(CASE WHEN event_type IN ('FSDJump', 'CarrierJump') THEN 1 ELSE 0 END) AS jumps,
                    SUM(CASE WHEN event_type IN ('Scan', 'SAAScanComplete', 'ScanOrganic') THEN 1 ELSE 0 END) AS scans
             FROM journal_events
             WHERE commander_id = ?1 AND length(timestamp) >= 10
             GROUP BY day
             ORDER BY day DESC LIMIT 30",
        )?;
        let rows = stmt.query_map(params![cid], |r| {
            Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?, r.get::<_, i64>(2)?))
        })?;
        for row in rows.flatten() {
            daily_map.insert(row.0, (row.1, row.2, 0));
        }
    }
    {
        let mut stmt = conn.prepare(
            "SELECT substr(timestamp, 1, 10) AS day, SUM(amount)
             FROM ledger_entries
             WHERE commander_id = ?1 AND length(timestamp) >= 10
             GROUP BY day
             ORDER BY day DESC LIMIT 30",
        )?;
        let rows = stmt.query_map(params![cid], |r| {
            Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?))
        })?;
        for row in rows.flatten() {
            let entry = daily_map.entry(row.0).or_insert((0, 0, 0));
            entry.2 = row.1;
        }
    }
    let mut daily_activity: Vec<DailyActivityPoint> = daily_map
        .into_iter()
        .map(|(day, (jumps, scans, net_credits))| DailyActivityPoint {
            day,
            jumps,
            scans,
            net_credits,
        })
        .collect();
    daily_activity.sort_by(|a, b| a.day.cmp(&b.day));
    if daily_activity.len() > 30 {
        let start = daily_activity.len() - 30;
        daily_activity = daily_activity[start..].to_vec();
    }

    // Income / Expense by category
    let mut cat_stmt = conn.prepare(
        "SELECT category,
                COALESCE(SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END), 0),
                COALESCE(SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END), 0)
         FROM ledger_entries
         WHERE commander_id = ?1
         GROUP BY category
         ORDER BY 2 DESC",
    )?;
    let income_by_category = cat_stmt
        .query_map(params![cid], |r| {
            Ok(CategoryIncomePoint {
                category: r.get(0)?,
                income: r.get(1)?,
                expense: r.get(2)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    // Combat kills
    let mut k_stmt = conn.prepare(
        "SELECT id, timestamp, star_system, target_ship, victim_faction, reward
         FROM combat_kills WHERE commander_id = ?1
         ORDER BY timestamp DESC, id DESC LIMIT 150",
    )?;
    let recent_kills = k_stmt
        .query_map(params![cid], |r| {
            Ok(CombatKillRecord {
                id: r.get(0)?,
                timestamp: r.get(1)?,
                star_system: r.get(2)?,
                target_ship: r.get(3)?,
                victim_faction: r.get(4)?,
                reward: r.get(5)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut ks_stmt = conn.prepare(
        "SELECT target_ship, COUNT(*), COALESCE(SUM(reward), 0)
         FROM combat_kills WHERE commander_id = ?1
         GROUP BY target_ship ORDER BY 2 DESC LIMIT 20",
    )?;
    let kills_by_ship = ks_stmt
        .query_map(params![cid], |r| {
            Ok(CombatSummaryRow {
                label: r.get(0)?,
                kills: r.get(1)?,
                total_bounty: r.get(2)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut kf_stmt = conn.prepare(
        "SELECT victim_faction, COUNT(*), COALESCE(SUM(reward), 0)
         FROM combat_kills WHERE commander_id = ?1
         GROUP BY victim_faction ORDER BY 2 DESC LIMIT 20",
    )?;
    let kills_by_faction = kf_stmt
        .query_map(params![cid], |r| {
            Ok(CombatSummaryRow {
                label: r.get(0)?,
                kills: r.get(1)?,
                total_bounty: r.get(2)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let (total_kills, total_bounties): (i64, i64) = conn.query_row(
        "SELECT COUNT(*), COALESCE(SUM(reward), 0) FROM combat_kills WHERE commander_id = ?1",
        params![cid],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )?;

    let mut cg_stmt = conn.prepare(
        "SELECT cg_id, title, star_system, market_name, expiry, is_complete,
                current_total, player_contribution, player_percentile_band, updated_at
         FROM community_goals WHERE commander_id = ?1
         ORDER BY is_complete ASC, updated_at DESC LIMIT 30",
    )?;
    let community_goals = cg_stmt
        .query_map(params![cid], |r| {
            Ok(CommunityGoalRecord {
                cg_id: r.get(0)?,
                title: r.get(1)?,
                star_system: r.get(2)?,
                market_name: r.get(3)?,
                expiry: r.get(4)?,
                is_complete: r.get::<_, i64>(5)? != 0,
                current_total: r.get(6)?,
                player_contribution: r.get(7)?,
                player_percentile_band: r.get(8)?,
                updated_at: r.get(9)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(AnalyticsOverview {
        statistics_json,
        daily_activity,
        income_by_category,
        recent_kills,
        kills_by_ship,
        kills_by_faction,
        total_kills,
        total_bounties,
        community_goals,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_analytics_kills_and_cg() {
        let mut conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE commanders (id INTEGER PRIMARY KEY AUTOINCREMENT, fid TEXT UNIQUE, name TEXT, updated_at TEXT DEFAULT '');
             CREATE TABLE journal_events (id INTEGER PRIMARY KEY, commander_id INTEGER, timestamp TEXT, event_type TEXT);
             CREATE TABLE ledger_entries (id INTEGER PRIMARY KEY, commander_id INTEGER, timestamp TEXT, category TEXT, amount INTEGER);",
        )
        .unwrap();
        migrate(&conn).unwrap();

        let mut batch = AnalyticsBatch::default();
        let kill = json!({ "Target_Localised": "Anaconda", "VictimFaction": "Pirates", "TotalReward": 420000 });
        extract_analytics_data("Bounty", &kill, "F1", "SHYVIN", "Deciat", "2026-12-30T15:00:00Z", &mut batch);

        let cg = json!({
            "CurrentGoals": [{
                "CGID": 777,
                "Title": "Defend Sol",
                "SystemName": "Sol",
                "MarketName": "Abraham Lincoln",
                "Expiry": "2027-01-05T07:00:00Z",
                "IsComplete": false,
                "CurrentTotal": 5000000,
                "PlayerContribution": 120000,
                "PlayerPercentileBand": 25
            }]
        });
        extract_analytics_data("CommunityGoal", &cg, "F1", "SHYVIN", "Sol", "2026-12-30T15:05:00Z", &mut batch);

        let tx = conn.transaction().unwrap();
        let mut map = HashMap::new();
        save_analytics_batch(&tx, &mut map, &batch).unwrap();
        tx.commit().unwrap();

        let ov = get_analytics_overview(&conn, Some(map["F1"])).unwrap();
        assert_eq!(ov.total_kills, 1);
        assert_eq!(ov.total_bounties, 420_000);
        assert_eq!(ov.community_goals.len(), 1);
        assert_eq!(ov.community_goals[0].player_percentile_band, 25);
    }
}
