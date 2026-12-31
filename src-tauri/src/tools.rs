use crate::db::Database;
use crate::journal::read_live_status;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fs;
use std::io::{Read, Write};
use std::net::TcpListener;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BindingEntry {
    pub action: String,
    pub primary_device: String,
    pub primary_key: String,
    pub secondary_device: String,
    pub secondary_key: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BindingsOverview {
    pub source_file: String,
    pub bindings: Vec<BindingEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WebCompanionStatus {
    pub running: bool,
    pub bind_lan: bool,
    pub port: u16,
    pub token: String,
    pub url: String,
}

pub struct WebCompanionState {
    pub running: Arc<AtomicBool>,
    pub bind_lan: Mutex<bool>,
    pub port: u16,
    pub token: Mutex<String>,
}

impl Default for WebCompanionState {
    fn default() -> Self {
        Self {
            running: Arc::new(AtomicBool::new(false)),
            bind_lan: Mutex::new(false),
            port: 41880,
            token: Mutex::new(generate_token()),
        }
    }
}

fn generate_token() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let pid = std::process::id();
    let mut hasher = Sha256::new();
    hasher.update(format!("elitestarlog-web-{nanos}-{pid}").as_bytes());
    hex::encode(hasher.finalize())[..24].to_string()
}

pub fn toggle_hud_overlay(
    app: &AppHandle,
    mode: &str,
    click_through: bool,
) -> Result<bool, String> {
    if let Some(win) = app.get_webview_window("hud-overlay") {
        win.close().map_err(|e| e.to_string())?;
        return Ok(false);
    }

    let safe_mode = match mode {
        "cockpit" | "exploration" | "compact" => mode,
        _ => "cockpit",
    };

    let url = WebviewUrl::App(PathBuf::from(format!("index.html?overlay=1&mode={safe_mode}")));
    let win = WebviewWindowBuilder::new(app, "hud-overlay", url)
        .title("ELITESTARLOG HUD Overlay")
        .inner_size(420.0, 210.0)
        .position(24.0, 24.0)
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(true)
        .build()
        .map_err(|e| format!("Failed to create HUD overlay window: {e}"))?;

    let _ = win.set_ignore_cursor_events(click_through);
    Ok(true)
}

pub fn set_hud_click_through(app: &AppHandle, click_through: bool) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("hud-overlay") {
        win.set_ignore_cursor_events(click_through)
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub fn parse_elite_bindings() -> BindingsOverview {
    let dir = dirs::data_local_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("Frontier Developments")
        .join("Elite Dangerous")
        .join("Options")
        .join("Bindings");

    if !dir.exists() {
        return BindingsOverview {
            source_file: dir.to_string_lossy().to_string(),
            bindings: vec![],
        };
    }

    let newest = fs::read_dir(&dir)
        .ok()
        .into_iter()
        .flatten()
        .filter_map(|e| e.ok())
        .filter(|e| {
            e.path()
                .extension()
                .and_then(|x| x.to_str())
                .map(|x| x.eq_ignore_ascii_case("binds"))
                .unwrap_or(false)
        })
        .max_by_key(|e| {
            e.metadata()
                .and_then(|m| m.modified())
                .unwrap_or(UNIX_EPOCH)
        });

    let Some(entry) = newest else {
        return BindingsOverview {
            source_file: dir.to_string_lossy().to_string(),
            bindings: vec![],
        };
    };

    let path = entry.path();
    let xml = fs::read_to_string(&path).unwrap_or_default();
    let bindings = parse_binds_xml(&xml);

    BindingsOverview {
        source_file: path.to_string_lossy().to_string(),
        bindings,
    }
}

pub fn parse_binds_xml(xml: &str) -> Vec<BindingEntry> {
    let mut results = Vec::new();
    let mut current_action: Option<String> = None;
    let mut p_dev = String::new();
    let mut p_key = String::new();
    let mut s_dev = String::new();
    let mut s_key = String::new();

    for raw_line in xml.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with("<?") || line.starts_with("<!--") || line.starts_with("<Root") || line.starts_with("</Root") {
            continue;
        }

        if let Some(ref action) = current_action {
            if line.starts_with(&format!("</{action}>")) {
                if !p_key.is_empty() || !s_key.is_empty() {
                    results.push(BindingEntry {
                        action: action.clone(),
                        primary_device: p_dev.clone(),
                        primary_key: p_key.clone(),
                        secondary_device: s_dev.clone(),
                        secondary_key: s_key.clone(),
                    });
                }
                current_action = None;
                p_dev.clear();
                p_key.clear();
                s_dev.clear();
                s_key.clear();
                continue;
            }
            if line.starts_with("<Primary ") || line.starts_with("<Binding ") {
                p_dev = extract_xml_attr(line, "Device");
                p_key = extract_xml_attr(line, "Key");
            } else if line.starts_with("<Secondary ") {
                s_dev = extract_xml_attr(line, "Device");
                s_key = extract_xml_attr(line, "Key");
            }
        } else if line.starts_with('<') && !line.starts_with("</") && !line.ends_with("/>") {
            if let Some(end) = line.find('>') {
                let tag = line[1..end].split_whitespace().next().unwrap_or("");
                if !tag.is_empty() && tag != "Primary" && tag != "Secondary" && tag != "Modifier" {
                    current_action = Some(tag.to_string());
                }
            }
        }
    }

    results
}

fn extract_xml_attr(line: &str, attr: &str) -> String {
    let needle = format!("{attr}=\"");
    if let Some(start) = line.find(&needle) {
        let rest = &line[start + needle.len()..];
        if let Some(end) = rest.find('"') {
            return rest[..end].to_string();
        }
    }
    String::new()
}

fn csv_escape(s: &str) -> String {
    if s.contains(',') || s.contains('"') || s.contains('\n') || s.contains('\r') {
        format!("\"{}\"", s.replace('"', "\"\""))
    } else {
        s.to_string()
    }
}

pub fn export_commander_data(
    db: &Database,
    commander_id: Option<i64>,
    kind: &str,
    format: &str,
) -> Result<String, String> {
    let export_dir = dirs::document_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("elitestarlog-Exports");
    fs::create_dir_all(&export_dir).map_err(|e| format!("Failed to create export folder: {e}"))?;

    let ts = chrono::Utc::now().format("%Y%m%d-%H%M%S");
    let ext = if format == "json" { "json" } else { "csv" };
    let safe_kind = match kind {
        "history" | "exploration" | "ledger" | "fleet" => kind,
        _ => return Err("Unsupported export dataset".to_string()),
    };
    let out_path = export_dir.join(format!("elitestarlog-{safe_kind}-{ts}.{ext}"));

    let content = match safe_kind {
        "history" => {
            let res = db
                .query_events(&crate::db::EventQuery {
                    commander_id,
                    search: None,
                    category: None,
                    event_type: None,
                    limit: 5000,
                    offset: 0,
                })
                .map_err(|e| e.to_string())?;
            if ext == "json" {
                serde_json::to_string_pretty(&res.items).map_err(|e| e.to_string())?
            } else {
                let mut out = String::from("Timestamp,EventType,Category,StarSystem,Station,Summary\n");
                for e in res.items {
                    out.push_str(&format!(
                        "{},{},{},{},{},{}\n",
                        csv_escape(&e.timestamp),
                        csv_escape(&e.event_type),
                        csv_escape(&e.category),
                        csv_escape(&e.star_system),
                        csv_escape(&e.station_name),
                        csv_escape(&e.summary)
                    ));
                }
                out
            }
        }
        "exploration" => {
            let mut stmt = db
                .conn()
                .prepare(
                    "SELECT star_system, body_name, sub_type, distance_ls, terraform_state, landable, is_mapped, bio_signals, estimated_value, scanned_at
                     FROM system_bodies ORDER BY scanned_at DESC LIMIT 5000",
                )
                .map_err(|e| e.to_string())?;
            let rows: Vec<serde_json::Value> = stmt
                .query_map([], |r| {
                    Ok(serde_json::json!({
                        "starSystem": r.get::<_, String>(0)?,
                        "bodyName": r.get::<_, String>(1)?,
                        "subType": r.get::<_, String>(2)?,
                        "distanceLs": r.get::<_, f64>(3)?,
                        "terraformState": r.get::<_, String>(4)?,
                        "landable": r.get::<_, i64>(5)? != 0,
                        "isMapped": r.get::<_, i64>(6)? != 0,
                        "bioSignals": r.get::<_, i64>(7)?,
                        "estimatedValue": r.get::<_, i64>(8)?,
                        "scannedAt": r.get::<_, String>(9)?,
                    }))
                })
                .map_err(|e| e.to_string())?
                .filter_map(|x| x.ok())
                .collect();

            if ext == "json" {
                serde_json::to_string_pretty(&rows).map_err(|e| e.to_string())?
            } else {
                let mut out = String::from("StarSystem,BodyName,SubType,DistanceLS,Terraformable,Landable,Mapped,BioSignals,EstimatedValue,ScannedAt\n");
                for r in rows {
                    out.push_str(&format!(
                        "{},{},{},{},{},{},{},{},{},{}\n",
                        csv_escape(r["starSystem"].as_str().unwrap_or("")),
                        csv_escape(r["bodyName"].as_str().unwrap_or("")),
                        csv_escape(r["subType"].as_str().unwrap_or("")),
                        r["distanceLs"].as_f64().unwrap_or(0.0),
                        csv_escape(r["terraformState"].as_str().unwrap_or("")),
                        r["landable"].as_bool().unwrap_or(false),
                        r["isMapped"].as_bool().unwrap_or(false),
                        r["bioSignals"].as_i64().unwrap_or(0),
                        r["estimatedValue"].as_i64().unwrap_or(0),
                        csv_escape(r["scannedAt"].as_str().unwrap_or("")),
                    ));
                }
                out
            }
        }
        "ledger" => {
            let ov = db
                .get_operations_overview(commander_id)
                .map_err(|e| e.to_string())?;
            if ext == "json" {
                serde_json::to_string_pretty(&ov.ledger).map_err(|e| e.to_string())?
            } else {
                let mut out = String::from("Timestamp,Category,EventType,StarSystem,AmountCR,Description\n");
                for l in ov.ledger {
                    out.push_str(&format!(
                        "{},{},{},{},{},{}\n",
                        csv_escape(&l.timestamp),
                        csv_escape(&l.category),
                        csv_escape(&l.event_type),
                        csv_escape(&l.star_system),
                        l.amount,
                        csv_escape(&l.description),
                    ));
                }
                out
            }
        }
        "fleet" => {
            let ov = db
                .get_fleet_overview(commander_id)
                .map_err(|e| e.to_string())?;
            if ext == "json" {
                serde_json::to_string_pretty(&ov.ships).map_err(|e| e.to_string())?
            } else {
                let mut out = String::from("ShipType,ShipName,Ident,MaxJumpLY,Cargo,HullValue,ModulesValue,Rebuy,System\n");
                for s in ov.ships {
                    out.push_str(&format!(
                        "{},{},{},{:.2},{},{},{},{},{}\n",
                        csv_escape(&s.ship_type),
                        csv_escape(&s.ship_name),
                        csv_escape(&s.ship_ident),
                        s.max_jump_range,
                        s.cargo_capacity,
                        s.hull_value,
                        s.modules_value,
                        s.rebuy,
                        csv_escape(&s.location_system),
                    ));
                }
                out
            }
        }
        _ => unreachable!(),
    };

    fs::write(&out_path, content).map_err(|e| format!("Failed to write export file: {e}"))?;
    Ok(out_path.to_string_lossy().to_string())
}

pub fn get_web_companion_status(state: &WebCompanionState) -> WebCompanionStatus {
    let running = state.running.load(Ordering::Relaxed);
    let bind_lan = *state.bind_lan.lock().unwrap_or_else(|e| e.into_inner());
    let token = state
        .token
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone();
    let host = if bind_lan { "0.0.0.0" } else { "127.0.0.1" };
    WebCompanionStatus {
        running,
        bind_lan,
        port: state.port,
        token: token.clone(),
        url: format!("http://{host}:{}/?token={token}", state.port),
    }
}

pub fn start_web_companion(
    web_state: &WebCompanionState,
    db: Arc<Mutex<Database>>,
    journal_dir: Arc<Mutex<PathBuf>>,
    bind_lan: bool,
) -> Result<WebCompanionStatus, String> {
    if web_state.running.load(Ordering::Relaxed) {
        return Ok(get_web_companion_status(web_state));
    }

    let token = generate_token();
    *web_state.token.lock().map_err(|e| e.to_string())? = token.clone();
    *web_state.bind_lan.lock().map_err(|e| e.to_string())? = bind_lan;

    let addr = if bind_lan {
        format!("0.0.0.0:{}", web_state.port)
    } else {
        format!("127.0.0.1:{}", web_state.port)
    };

    let listener = TcpListener::bind(&addr)
        .map_err(|e| format!("Could not bind local web companion on {addr}: {e}"))?;
    listener
        .set_nonblocking(true)
        .map_err(|e| format!("Socket error: {e}"))?;

    web_state.running.store(true, Ordering::Relaxed);
    let running_flag = Arc::clone(&web_state.running);

    thread::spawn(move || {
        while running_flag.load(Ordering::Relaxed) {
            match listener.accept() {
                Ok((mut stream, _)) => {
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(2)));
                    let mut buf = [0u8; 2048];
                    let n = stream.read(&mut buf).unwrap_or(0);
                    let req = String::from_utf8_lossy(&buf[..n]);
                    let first_line = req.lines().next().unwrap_or("");
                    let path = first_line.split_whitespace().nth(1).unwrap_or("/");

                    // Require matching pairing token on every request
                    let token_param = format!("token={token}");
                    if !path.contains(&token_param) {
                        let resp = "HTTP/1.1 401 Unauthorized\r\nContent-Type: text/plain\r\nConnection: close\r\n\r\nInvalid or missing pairing token.";
                        let _ = stream.write_all(resp.as_bytes());
                        continue;
                    }

                    if path.starts_with("/api/status") {
                        let dir = journal_dir
                            .lock()
                            .map(|g| g.clone())
                            .unwrap_or_else(|_| PathBuf::from("."));
                        let live = read_live_status(&dir);
                        let cmdr = db
                            .lock()
                            .ok()
                            .and_then(|d| d.list_commanders().ok())
                            .and_then(|v| v.into_iter().next());
                        let body = serde_json::json!({
                            "commander": cmdr,
                            "liveStatus": live,
                        })
                        .to_string();
                        let resp = format!(
                            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{}",
                            body.len(),
                            body
                        );
                        let _ = stream.write_all(resp.as_bytes());
                    } else {
                        let html = format!(
                            r#"<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ELITESTARLOG Web Companion</title>
<style>body{{margin:0;padding:20px;background:#070b12;color:#d8e9fa;font-family:system-ui,sans-serif}}
.card{{background:#111824;border:1px solid #223045;border-radius:10px;padding:16px;margin-bottom:14px}}
.mono{{font-family:ui-monospace,monospace}}h1{{margin:0 0 12px;color:#00a2ff;font-size:1.3rem}}</style></head>
<body><h1>ELITESTARLOG — Live Tablet Companion</h1>
<div id="root" class="card">Loading live telemetry...</div>
<script>
const tok = {tok_json};
async function poll(){{
  try{{
    const r = await fetch('/api/status?token=' + encodeURIComponent(tok));
    const d = await r.json();
    const c = d.commander || {{}};
    const s = d.liveStatus || {{}};
    document.getElementById('root').innerHTML =
      '<div class="card"><b>CMDR ' + (c.name || 'Unknown') + '</b><br>System: <span class="mono">' + (c.lastSystem || '—') + '</span><br>Ship: ' + (c.shipType || '—') + ' (' + (c.shipName || '—') + ')<br>Credits: <span class="mono">' + (c.credits || 0).toLocaleString() + ' CR</span></div>' +
      '<div class="card"><b>Live Telemetry</b><br>Fuel: <span class="mono">' + (s.fuelMain || 0).toFixed(2) + ' t</span> | Cargo: <span class="mono">' + (s.cargo || 0) + ' t</span><br>Pips: <span class="mono">SYS ' + ((s.pips||[0,0,0])[0]) + ' / ENG ' + ((s.pips||[0,0,0])[1]) + ' / WEP ' + ((s.pips||[0,0,0])[2]) + '</span></div>';
  }}catch(e){{}}
}}
poll(); setInterval(poll, 2000);
</script></body></html>"#,
                            tok_json = serde_json::to_string(&token).unwrap_or_else(|_| "\"\"".to_string())
                        );
                        let resp = format!(
                            "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{}",
                            html.len(),
                            html
                        );
                        let _ = stream.write_all(resp.as_bytes());
                    }
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    thread::sleep(Duration::from_millis(120));
                }
                Err(_) => {
                    thread::sleep(Duration::from_millis(250));
                }
            }
        }
    });

    Ok(get_web_companion_status(web_state))
}

pub fn stop_web_companion(web_state: &WebCompanionState) -> WebCompanionStatus {
    web_state.running.store(false, Ordering::Relaxed);
    get_web_companion_status(web_state)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_binds_xml() {
        let sample = r#"<?xml version="1.0" encoding="UTF-8" ?>
<Root PresetName="Custom">
  <HyperSuperCombination>
    <Primary Device="Keyboard" Key="Key_J" />
    <Secondary Device="044FB10A" Key="Joy_7" />
  </HyperSuperCombination>
  <DeployHardpointToggle>
    <Primary Device="Keyboard" Key="Key_U" />
    <Secondary Device="{NoDevice}" Key="" />
  </DeployHardpointToggle>
</Root>"#;
        let parsed = parse_binds_xml(sample);
        assert_eq!(parsed.len(), 2);
        assert_eq!(parsed[0].action, "HyperSuperCombination");
        assert_eq!(parsed[0].primary_key, "Key_J");
        assert_eq!(parsed[0].secondary_key, "Joy_7");
    }
}
