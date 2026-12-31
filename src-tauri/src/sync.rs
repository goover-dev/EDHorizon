use chrono::Utc;
use keyring::Entry;
use reqwest::blocking::Client;
use reqwest::redirect::Policy;
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use sha2::{Digest, Sha256};
use std::time::Duration;
use url::Url;

const KEYRING_SERVICE: &str = "ELITESTARLOG";
const KEY_EDSM_API: &str = "edsm_api_key";
const KEY_INARA_API: &str = "inara_api_key";
const KEY_EDDATA_API: &str = "eddata_api_key";

const SOFTWARE_NAME: &str = "ELITESTARLOG";
const SOFTWARE_VERSION: &str = env!("CARGO_PKG_VERSION");

const EDDN_UPLOAD_URL: &str = "https://eddn.edcd.io:4430/upload/";
const EDSM_RANKS_URL: &str = "https://www.edsm.net/api-commander-v1/get-ranks";
const EDSM_SYSTEM_URL: &str = "https://www.edsm.net/api-v1/system";
const EDSM_BODIES_URL: &str = "https://www.edsm.net/api-system-v1/bodies";
const EDSM_STATIONS_URL: &str = "https://www.edsm.net/api-system-v1/stations";
const INARA_API_URL: &str = "https://inara.cz/inapi/v1/";
const SPANSH_ROUTE_URL: &str = "https://spansh.co.uk/api/route";
const SPANSH_RICHES_URL: &str = "https://spansh.co.uk/api/riches/route";
const SPANSH_EXOBIO_URL: &str = "https://spansh.co.uk/api/exobiology/route";
const SPANSH_CARRIER_URL: &str = "https://spansh.co.uk/api/fleetcarrier/route";
const SPANSH_RESULTS_BASE: &str = "https://spansh.co.uk/api/results/";
const EDDATA_HEALTH_URL: &str = "https://api.eddata.app/v2/health";

const EDDN_STRIP_KEYS: &[&str] = &[
    "ActiveFine",
    "CockpitBreach",
    "BoostUsed",
    "FuelLevel",
    "FuelUsed",
    "JumpDist",
    "Latitude",
    "Longitude",
    "Wanted",
    "MyReputation",
    "SquadronFaction",
    "HappiestSystem",
    "HomeSystem",
    "Personal",
    "IsNew",
];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncConfig {
    #[serde(default)]
    pub eddn_enabled: bool,
    #[serde(default)]
    pub eddn_test_schema: bool,
    #[serde(default = "default_true")]
    pub eddn_anonymize_uploader: bool,
    #[serde(default)]
    pub edsm_enabled: bool,
    #[serde(default)]
    pub edsm_commander_name: String,
    #[serde(default)]
    pub inara_enabled: bool,
    #[serde(default)]
    pub inara_commander_name: String,
    #[serde(default)]
    pub inara_frontier_id: String,
    #[serde(default = "default_true")]
    pub spansh_enabled: bool,
    #[serde(default = "default_true")]
    pub eddata_enabled: bool,
}

fn default_true() -> bool {
    true
}

impl Default for SyncConfig {
    fn default() -> Self {
        Self {
            eddn_enabled: false,
            eddn_test_schema: false,
            eddn_anonymize_uploader: true,
            edsm_enabled: false,
            edsm_commander_name: String::new(),
            inara_enabled: false,
            inara_commander_name: String::new(),
            inara_frontier_id: String::new(),
            spansh_enabled: true,
            eddata_enabled: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncConfigView {
    pub eddn_enabled: bool,
    pub eddn_test_schema: bool,
    pub eddn_anonymize_uploader: bool,
    pub edsm_enabled: bool,
    pub edsm_commander_name: String,
    pub has_edsm_api_key: bool,
    pub inara_enabled: bool,
    pub inara_commander_name: String,
    pub inara_frontier_id: String,
    pub has_inara_api_key: bool,
    pub spansh_enabled: bool,
    pub eddata_enabled: bool,
    pub has_eddata_api_key: bool,
}

impl SyncConfig {
    pub fn to_view(&self) -> SyncConfigView {
        SyncConfigView {
            eddn_enabled: self.eddn_enabled,
            eddn_test_schema: self.eddn_test_schema,
            eddn_anonymize_uploader: self.eddn_anonymize_uploader,
            edsm_enabled: self.edsm_enabled,
            edsm_commander_name: self.edsm_commander_name.clone(),
            has_edsm_api_key: has_secret(KEY_EDSM_API),
            inara_enabled: self.inara_enabled,
            inara_commander_name: self.inara_commander_name.clone(),
            inara_frontier_id: self.inara_frontier_id.clone(),
            has_inara_api_key: has_secret(KEY_INARA_API),
            spansh_enabled: self.spansh_enabled,
            eddata_enabled: self.eddata_enabled,
            has_eddata_api_key: has_secret(KEY_EDDATA_API),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncActionResult {
    pub ok: bool,
    pub provider: String,
    pub message: String,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EdsmSystemInfo {
    pub found: bool,
    pub name: String,
    pub edsm_id: Option<i64>,
    pub coords: Option<[f64; 3]>,
    pub allegiance: String,
    pub government: String,
    pub economy: String,
    pub security: String,
    pub population: i64,
    pub faction: String,
    pub primary_star_type: String,
    pub primary_star_scoopable: bool,
    pub bodies_count: usize,
    pub stations_count: usize,
    pub edsm_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpanshRouteJump {
    pub system: String,
    pub distance_jumped: f64,
    pub distance_left: f64,
    pub jumps: i64,
    pub is_neutron: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpanshRouteResult {
    pub from_system: String,
    pub to_system: String,
    pub jump_range: f64,
    pub efficiency: i64,
    pub total_jumps: i64,
    pub total_distance_ly: f64,
    pub hops: Vec<SpanshRouteJump>,
}

pub fn now_iso() -> String {
    Utc::now().to_rfc3339()
}

pub fn set_provider_secret(provider: &str, secret: &str) -> Result<(), String> {
    let key = match provider {
        "edsm" => KEY_EDSM_API,
        "inara" => KEY_INARA_API,
        "eddata" => KEY_EDDATA_API,
        _ => return Err("Unsupported secret provider".to_string()),
    };
    let entry = Entry::new(KEYRING_SERVICE, key).map_err(|e| e.to_string())?;
    let trimmed = secret.trim();
    if trimmed.is_empty() {
        let _ = entry.delete_credential();
        Ok(())
    } else {
        entry.set_password(trimmed).map_err(|e| format!("Credential Manager write failed: {e}"))?;
        // Verify read-back immediately so silent vault failures are caught
        let verify = entry
            .get_password()
            .map_err(|e| format!("Credential Manager verify failed: {e}"))?;
        if verify != trimmed {
            return Err("Credential Manager read-back mismatch".to_string());
        }
        Ok(())
    }
}

pub fn get_provider_secret(provider: &str) -> Option<String> {
    let key = match provider {
        "edsm" => KEY_EDSM_API,
        "inara" => KEY_INARA_API,
        "eddata" => KEY_EDDATA_API,
        _ => return None,
    };
    Entry::new(KEYRING_SERVICE, key)
        .ok()
        .and_then(|e| e.get_password().ok())
        .filter(|s| !s.trim().is_empty())
}

fn has_secret(key: &str) -> bool {
    Entry::new(KEYRING_SERVICE, key)
        .ok()
        .and_then(|e| e.get_password().ok())
        .map(|s| !s.trim().is_empty())
        .unwrap_or(false)
}

fn build_http_client() -> Result<Client, String> {
    Client::builder()
        .timeout(Duration::from_secs(15))
        .redirect(Policy::none())
        .user_agent(format!("{SOFTWARE_NAME}/{SOFTWARE_VERSION}"))
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {e}"))
}

pub fn compute_uploader_id(raw_id: &str, anonymize: bool) -> String {
    let base = if raw_id.trim().is_empty() {
        "elitestarlog-CMDR"
    } else {
        raw_id.trim()
    };
    if !anonymize {
        return base.to_string();
    }
    let mut hasher = Sha256::new();
    hasher.update(b"elitestarlog-eddn-v1:");
    hasher.update(base.as_bytes());
    let digest = hex::encode(hasher.finalize());
    digest[..32].to_string()
}

fn sanitize_eddn_value(val: &Value) -> Value {
    match val {
        Value::Object(map) => {
            let mut clean = Map::new();
            for (k, v) in map {
                if k.ends_with("_Localised") || EDDN_STRIP_KEYS.contains(&k.as_str()) {
                    continue;
                }
                clean.insert(k.clone(), sanitize_eddn_value(v));
            }
            Value::Object(clean)
        }
        Value::Array(arr) => Value::Array(arr.iter().map(sanitize_eddn_value).collect()),
        other => other.clone(),
    }
}

pub fn build_eddn_journal_payload(
    raw_event: &Value,
    uploader_raw: &str,
    anonymize: bool,
    test_schema: bool,
) -> Result<Value, String> {
    let sanitized = sanitize_eddn_value(raw_event);
    let event_name = sanitized
        .get("event")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Journal event missing 'event' field".to_string())?;

    let allowed = [
        "Docked",
        "FSDJump",
        "Scan",
        "Location",
        "SAASignalsFound",
        "CarrierJump",
        "FSSDiscoveryScan",
        "CodexEntry",
    ];
    if !allowed.contains(&event_name) {
        return Err(format!("Event '{event_name}' is not eligible for EDDN journal/1"));
    }

    let schema = if test_schema {
        "https://eddn.edcd.io/schemas/journal/1/test"
    } else {
        "https://eddn.edcd.io/schemas/journal/1"
    };

    Ok(json!({
        "$schemaRef": schema,
        "header": {
            "uploaderID": compute_uploader_id(uploader_raw, anonymize),
            "softwareName": SOFTWARE_NAME,
            "softwareVersion": SOFTWARE_VERSION,
            "gameversion": "4.0",
            "gamebuild": ""
        },
        "message": sanitized
    }))
}

pub fn send_eddn_payload(payload: &Value) -> Result<String, String> {
    let client = build_http_client()?;
    let resp = client
        .post(EDDN_UPLOAD_URL)
        .json(payload)
        .send()
        .map_err(|e| format!("EDDN request failed: {e}"))?;

    let status = resp.status();
    let body = resp.text().unwrap_or_default();
    if status.is_success() {
        Ok(format!("EDDN accepted event (HTTP {})", status.as_u16()))
    } else {
        Err(format!(
            "EDDN rejected event (HTTP {}): {}",
            status.as_u16(),
            body.chars().take(180).collect::<String>()
        ))
    }
}

pub fn test_eddata_connection() -> SyncActionResult {
    let result = (|| -> Result<String, String> {
        let client = build_http_client()?;
        let mut req = client.get(EDDATA_HEALTH_URL);
        if let Some(tok) = get_provider_secret("eddata") {
            req = req.bearer_auth(tok);
        }
        let resp = req
            .send()
            .map_err(|e| format!("EDData API request failed: {e}"))?;
        let status = resp.status();
        if status.is_success() {
            Ok(format!("Connected to api.eddata.app/v2/health (HTTP {})", status.as_u16()))
        } else {
            Err(format!("EDData API returned HTTP {}", status.as_u16()))
        }
    })();

    match result {
        Ok(message) => SyncActionResult {
            ok: true,
            provider: "eddata".to_string(),
            message,
            timestamp: now_iso(),
        },
        Err(message) => SyncActionResult {
            ok: false,
            provider: "eddata".to_string(),
            message,
            timestamp: now_iso(),
        },
    }
}

pub fn test_eddn_connection(uploader_raw: &str, anonymize: bool) -> SyncActionResult {
    let sample = json!({
        "timestamp": now_iso(),
        "event": "Location",
        "StarSystem": "Sol",
        "SystemAddress": 10477373803_i64,
        "StarPos": [0.0, 0.0, 0.0],
        "odyssey": true
    });

    match build_eddn_journal_payload(&sample, uploader_raw, anonymize, true)
        .and_then(|p| send_eddn_payload(&p))
    {
        Ok(msg) => SyncActionResult {
            ok: true,
            provider: "eddn".to_string(),
            message: format!("Test schema ping succeeded — {msg}"),
            timestamp: now_iso(),
        },
        Err(err) => SyncActionResult {
            ok: false,
            provider: "eddn".to_string(),
            message: err,
            timestamp: now_iso(),
        },
    }
}

pub fn test_edsm_connection(commander_name: &str) -> SyncActionResult {
    let cmdr = commander_name.trim();
    if cmdr.is_empty() {
        return SyncActionResult {
            ok: false,
            provider: "edsm".to_string(),
            message: "Please enter your EDSM Commander Name first.".to_string(),
            timestamp: now_iso(),
        };
    }
    let Some(api_key) = get_provider_secret("edsm") else {
        return SyncActionResult {
            ok: false,
            provider: "edsm".to_string(),
            message: "No EDSM API Key stored in Windows Credential Manager.".to_string(),
            timestamp: now_iso(),
        };
    };

    let result = (|| -> Result<String, String> {
        let client = build_http_client()?;
        let mut url = Url::parse(EDSM_RANKS_URL).map_err(|e| e.to_string())?;
        url.query_pairs_mut()
            .append_pair("commanderName", cmdr)
            .append_pair("apiKey", &api_key);

        let resp = client
            .get(url)
            .send()
            .map_err(|e| format!("EDSM request failed: {e}"))?;
        let status = resp.status();
        let v: Value = resp
            .json()
            .map_err(|e| format!("Invalid EDSM JSON response: {e}"))?;

        let msgnum = v.get("msgnum").and_then(|x| x.as_i64()).unwrap_or(0);
        if status.is_success() && msgnum == 100 {
            let explore = v
                .pointer("/ranksVerbose/Explore")
                .and_then(|x| x.as_str())
                .unwrap_or("Unknown");
            let trade = v
                .pointer("/ranksVerbose/Trade")
                .and_then(|x| x.as_str())
                .unwrap_or("Unknown");
            Ok(format!(
                "Connected to EDSM as CMDR {cmdr} (Explore: {explore}, Trade: {trade})"
            ))
        } else {
            let msg = v
                .get("msg")
                .and_then(|x| x.as_str())
                .unwrap_or("Authentication failed");
            Err(format!("EDSM error ({msgnum}): {msg}"))
        }
    })();

    match result {
        Ok(message) => SyncActionResult {
            ok: true,
            provider: "edsm".to_string(),
            message,
            timestamp: now_iso(),
        },
        Err(message) => SyncActionResult {
            ok: false,
            provider: "edsm".to_string(),
            message,
            timestamp: now_iso(),
        },
    }
}

pub fn lookup_edsm_system(system_name: &str) -> Result<EdsmSystemInfo, String> {
    let name = system_name.trim();
    if name.is_empty() || name.len() > 128 {
        return Err("Star system name must be between 1 and 128 characters.".to_string());
    }

    let client = build_http_client()?;

    let mut sys_url = Url::parse(EDSM_SYSTEM_URL).map_err(|e| e.to_string())?;
    sys_url
        .query_pairs_mut()
        .append_pair("systemName", name)
        .append_pair("showId", "1")
        .append_pair("showCoordinates", "1")
        .append_pair("showInformation", "1")
        .append_pair("showPrimaryStar", "1");

    let sys_val: Value = client
        .get(sys_url)
        .send()
        .map_err(|e| format!("EDSM lookup failed: {e}"))?
        .json()
        .map_err(|e| format!("Invalid EDSM JSON: {e}"))?;

    if sys_val.as_object().map(|m| m.is_empty()).unwrap_or(true) || sys_val.get("name").is_none() {
        return Ok(EdsmSystemInfo {
            found: false,
            name: name.to_string(),
            edsm_id: None,
            coords: None,
            allegiance: String::new(),
            government: String::new(),
            economy: String::new(),
            security: String::new(),
            population: 0,
            faction: String::new(),
            primary_star_type: String::new(),
            primary_star_scoopable: false,
            bodies_count: 0,
            stations_count: 0,
            edsm_url: String::new(),
        });
    }

    let resolved_name = sys_val
        .get("name")
        .and_then(|v| v.as_str())
        .unwrap_or(name)
        .to_string();
    let edsm_id = sys_val.get("id").and_then(|v| v.as_i64());

    let coords = sys_val.get("coords").and_then(|c| {
        Some([
            c.get("x")?.as_f64()?,
            c.get("y")?.as_f64()?,
            c.get("z")?.as_f64()?,
        ])
    });

    let info = sys_val.get("information");
    let allegiance = info
        .and_then(|i| i.get("allegiance"))
        .and_then(|v| v.as_str())
        .unwrap_or("None")
        .to_string();
    let government = info
        .and_then(|i| i.get("government"))
        .and_then(|v| v.as_str())
        .unwrap_or("None")
        .to_string();
    let economy = info
        .and_then(|i| i.get("economy"))
        .and_then(|v| v.as_str())
        .unwrap_or("None")
        .to_string();
    let security = info
        .and_then(|i| i.get("security"))
        .and_then(|v| v.as_str())
        .unwrap_or("Anarchy")
        .to_string();
    let population = info
        .and_then(|i| i.get("population"))
        .and_then(|v| v.as_i64())
        .unwrap_or(0);
    let faction = info
        .and_then(|i| i.get("faction"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();

    let primary_star = sys_val.get("primaryStar");
    let primary_star_type = primary_star
        .and_then(|s| s.get("type"))
        .and_then(|v| v.as_str())
        .unwrap_or("Unknown")
        .to_string();
    let primary_star_scoopable = primary_star
        .and_then(|s| s.get("isScoopable"))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    // Fetch bodies & stations counts (best-effort)
    let mut bodies_url = Url::parse(EDSM_BODIES_URL).map_err(|e| e.to_string())?;
    bodies_url.query_pairs_mut().append_pair("systemName", &resolved_name);
    let bodies_count = client
        .get(bodies_url)
        .send()
        .ok()
        .and_then(|r| r.json::<Value>().ok())
        .and_then(|v| v.get("bodies").and_then(|b| b.as_array()).map(|a| a.len()))
        .unwrap_or(0);

    let mut stations_url = Url::parse(EDSM_STATIONS_URL).map_err(|e| e.to_string())?;
    stations_url
        .query_pairs_mut()
        .append_pair("systemName", &resolved_name);
    let stations_count = client
        .get(stations_url)
        .send()
        .ok()
        .and_then(|r| r.json::<Value>().ok())
        .and_then(|v| v.get("stations").and_then(|s| s.as_array()).map(|a| a.len()))
        .unwrap_or(0);

    let mut web_url = Url::parse("https://www.edsm.net/en/system").map_err(|e| e.to_string())?;
    if let Some(id) = edsm_id {
        web_url.query_pairs_mut().append_pair("systemID", &id.to_string());
    }
    web_url.query_pairs_mut().append_pair("systemName", &resolved_name);

    Ok(EdsmSystemInfo {
        found: true,
        name: resolved_name,
        edsm_id,
        coords,
        allegiance,
        government,
        economy,
        security,
        population,
        faction,
        primary_star_type,
        primary_star_scoopable,
        bodies_count,
        stations_count,
        edsm_url: web_url.to_string(),
    })
}

pub fn test_inara_connection(commander_name: &str, frontier_id: &str) -> SyncActionResult {
    let cmdr = commander_name.trim();
    if cmdr.is_empty() {
        return SyncActionResult {
            ok: false,
            provider: "inara".to_string(),
            message: "Please enter your Inara Commander Name first.".to_string(),
            timestamp: now_iso(),
        };
    }
    let Some(api_key) = get_provider_secret("inara") else {
        return SyncActionResult {
            ok: false,
            provider: "inara".to_string(),
            message: "No Inara API Key stored in Windows Credential Manager.".to_string(),
            timestamp: now_iso(),
        };
    };

    let payload = json!({
        "header": {
            "appName": SOFTWARE_NAME,
            "appVersion": SOFTWARE_VERSION,
            "isBeingDeveloped": true,
            "APIkey": api_key,
            "commanderName": cmdr,
            "commanderFrontierID": frontier_id.trim(),
        },
        "events": [
            {
                "eventName": "getCommanderProfile",
                "eventTimestamp": now_iso(),
                "eventData": {
                    "searchName": cmdr
                }
            }
        ]
    });

    let result = (|| -> Result<String, String> {
        let client = build_http_client()?;
        let resp = client
            .post(INARA_API_URL)
            .json(&payload)
            .send()
            .map_err(|e| format!("Inara request failed: {e}"))?;
        let v: Value = resp
            .json()
            .map_err(|e| format!("Invalid Inara JSON response: {e}"))?;
        let header_status = v
            .pointer("/header/eventStatus")
            .and_then(|x| x.as_i64())
            .unwrap_or(400);
        if header_status == 200 || header_status == 202 {
            let found_name = v
                .pointer("/events/0/eventData/commanderName")
                .and_then(|x| x.as_str())
                .unwrap_or(cmdr);
            Ok(format!("Connected to Inara API v1 as CMDR {found_name}"))
        } else {
            let err_txt = v
                .pointer("/header/eventStatusText")
                .and_then(|x| x.as_str())
                .unwrap_or("Inara rejected credentials");
            Err(format!("Inara error ({header_status}): {err_txt}"))
        }
    })();

    match result {
        Ok(message) => SyncActionResult {
            ok: true,
            provider: "inara".to_string(),
            message,
            timestamp: now_iso(),
        },
        Err(message) => SyncActionResult {
            ok: false,
            provider: "inara".to_string(),
            message,
            timestamp: now_iso(),
        },
    }
}

pub fn sync_inara_commander_state(
    commander_name: &str,
    frontier_id: &str,
    credits: i64,
    loan: i64,
    star_system: &str,
) -> SyncActionResult {
    let cmdr = commander_name.trim();
    if cmdr.is_empty() {
        return SyncActionResult {
            ok: false,
            provider: "inara".to_string(),
            message: "Inara Commander Name is empty.".to_string(),
            timestamp: now_iso(),
        };
    }
    let Some(api_key) = get_provider_secret("inara") else {
        return SyncActionResult {
            ok: false,
            provider: "inara".to_string(),
            message: "No Inara API Key stored.".to_string(),
            timestamp: now_iso(),
        };
    };

    let ts = now_iso();
    let mut events = vec![json!({
        "eventName": "setCommanderCredits",
        "eventTimestamp": ts,
        "eventData": {
            "commanderCredits": credits,
            "commanderLoan": loan,
        }
    })];

    if !star_system.trim().is_empty() {
        events.push(json!({
            "eventName": "setCommanderTravelLocation",
            "eventTimestamp": ts,
            "eventData": {
                "starsystemName": star_system.trim()
            }
        }));
    }

    let payload = json!({
        "header": {
            "appName": SOFTWARE_NAME,
            "appVersion": SOFTWARE_VERSION,
            "isBeingDeveloped": true,
            "APIkey": api_key,
            "commanderName": cmdr,
            "commanderFrontierID": frontier_id.trim(),
        },
        "events": events
    });

    let result = (|| -> Result<String, String> {
        let client = build_http_client()?;
        let resp = client
            .post(INARA_API_URL)
            .json(&payload)
            .send()
            .map_err(|e| format!("Inara sync failed: {e}"))?;
        let v: Value = resp
            .json()
            .map_err(|e| format!("Invalid Inara JSON: {e}"))?;
        let header_status = v
            .pointer("/header/eventStatus")
            .and_then(|x| x.as_i64())
            .unwrap_or(400);
        if header_status == 200 || header_status == 202 {
            Ok(format!(
                "Synced credits & location ({}) to Inara",
                if star_system.is_empty() { "—" } else { star_system }
            ))
        } else {
            let err_txt = v
                .pointer("/header/eventStatusText")
                .and_then(|x| x.as_str())
                .unwrap_or("Sync rejected");
            Err(format!("Inara error ({header_status}): {err_txt}"))
        }
    })();

    match result {
        Ok(message) => SyncActionResult {
            ok: true,
            provider: "inara".to_string(),
            message,
            timestamp: now_iso(),
        },
        Err(message) => SyncActionResult {
            ok: false,
            provider: "inara".to_string(),
            message,
            timestamp: now_iso(),
        },
    }
}

pub fn plan_spansh_neutron_route(
    from_system: &str,
    to_system: &str,
    jump_range: f64,
    efficiency: i64,
) -> Result<SpanshRouteResult, String> {
    let from = from_system.trim();
    let to = to_system.trim();
    if from.is_empty() || from.len() > 128 {
        return Err("Origin system name must be between 1 and 128 characters.".to_string());
    }
    if to.is_empty() || to.len() > 128 {
        return Err("Destination system name must be between 1 and 128 characters.".to_string());
    }
    if !(1.0..=500.0).contains(&jump_range) {
        return Err("Jump range must be between 1.0 and 500.0 LY.".to_string());
    }
    let eff = efficiency.clamp(1, 100);

    let client = build_http_client()?;

    let mut url = Url::parse(SPANSH_ROUTE_URL).map_err(|e| e.to_string())?;
    url.query_pairs_mut()
        .append_pair("from", from)
        .append_pair("to", to)
        .append_pair("range", &format!("{jump_range:.2}"))
        .append_pair("efficiency", &eff.to_string());

    let start_resp: Value = client
        .get(url)
        .send()
        .map_err(|e| format!("Spansh API request failed: {e}"))?
        .json()
        .map_err(|e| format!("Invalid Spansh response: {e}"))?;

    if let Some(err) = start_resp.get("error").and_then(|v| v.as_str()) {
        return Err(format!("Spansh error: {err}"));
    }

    let job_id = start_resp
        .get("job")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Spansh did not return a job ID.".to_string())?;

    // Validate job_id strictly before constructing results URL
    if job_id.is_empty()
        || job_id.len() > 80
        || !job_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return Err("Received invalid Spansh job ID.".to_string());
    }

    let poll_url = format!("{SPANSH_RESULTS_BASE}{job_id}");

    for _attempt in 0..18 {
        let poll_resp: Value = client
            .get(&poll_url)
            .send()
            .map_err(|e| format!("Spansh poll failed: {e}"))?
            .json()
            .map_err(|e| format!("Invalid Spansh poll JSON: {e}"))?;

        if let Some(err) = poll_resp.get("error").and_then(|v| v.as_str()) {
            return Err(format!("Spansh route error: {err}"));
        }

        let status = poll_resp
            .get("status")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        if status == "ok" {
            let result = poll_resp
                .get("result")
                .ok_or_else(|| "Spansh returned empty route result.".to_string())?;
            let system_jumps = result
                .get("system_jumps")
                .and_then(|v| v.as_array())
                .ok_or_else(|| "Spansh route missing system_jumps.".to_string())?;

            let mut hops = Vec::with_capacity(system_jumps.len());
            let mut total_jumps: i64 = 0;
            let mut total_distance: f64 = 0.0;

            for item in system_jumps {
                let sys = item
                    .get("system")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string();
                let dist_jumped = item
                    .get("distance_jumped")
                    .and_then(|v| v.as_f64())
                    .unwrap_or(0.0);
                let dist_left = item
                    .get("distance_left")
                    .and_then(|v| v.as_f64())
                    .unwrap_or(0.0);
                let jumps = item.get("jumps").and_then(|v| v.as_i64()).unwrap_or(0);
                let is_neutron = item
                    .get("neutron_star")
                    .and_then(|v| v.as_bool())
                    .unwrap_or(false);
                total_jumps += jumps;
                total_distance += dist_jumped;
                hops.push(SpanshRouteJump {
                    system: sys,
                    distance_jumped: dist_jumped,
                    distance_left: dist_left,
                    jumps,
                    is_neutron,
                });
            }

            return Ok(SpanshRouteResult {
                from_system: from.to_string(),
                to_system: to.to_string(),
                jump_range,
                efficiency: eff,
                total_jumps,
                total_distance_ly: total_distance,
                hops,
            });
        }

        std::thread::sleep(Duration::from_millis(900));
    }

    Err("Spansh route calculation timed out. Try a shorter distance or retry.".to_string())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpanshValueBody {
    pub name: String,
    pub subtype: String,
    pub distance_ls: f64,
    pub estimated_value: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpanshValueStop {
    pub system: String,
    pub jumps: i64,
    pub bodies: Vec<SpanshValueBody>,
    pub total_value: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpanshValueRouteResult {
    pub mode: String,
    pub from_system: String,
    pub to_system: String,
    pub total_value: i64,
    pub stops: Vec<SpanshValueStop>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpanshCarrierHop {
    pub system: String,
    pub distance_ly: f64,
    pub distance_to_destination: f64,
    pub fuel_used: i64,
    pub is_icy_ring: bool,
    pub restock_tritium: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpanshCarrierRouteResult {
    pub from_system: String,
    pub to_system: String,
    pub total_jumps: usize,
    pub total_fuel_used: i64,
    pub hops: Vec<SpanshCarrierHop>,
}

fn poll_spansh_job(client: &Client, job_id: &str) -> Result<Value, String> {
    if job_id.is_empty()
        || job_id.len() > 80
        || !job_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return Err("Received invalid Spansh job ID.".to_string());
    }
    let poll_url = format!("{SPANSH_RESULTS_BASE}{job_id}");
    for _ in 0..20 {
        let poll_resp: Value = client
            .get(&poll_url)
            .send()
            .map_err(|e| format!("Spansh poll failed: {e}"))?
            .json()
            .map_err(|e| format!("Invalid Spansh poll JSON: {e}"))?;
        if let Some(err) = poll_resp.get("error").and_then(|v| v.as_str()) {
            return Err(format!("Spansh error: {err}"));
        }
        if poll_resp.get("status").and_then(|v| v.as_str()) == Some("ok") {
            return poll_resp
                .get("result")
                .cloned()
                .ok_or_else(|| "Spansh returned empty result.".to_string());
        }
        std::thread::sleep(Duration::from_millis(900));
    }
    Err("Spansh calculation timed out. Try a smaller radius or retry.".to_string())
}

pub fn plan_spansh_value_route(
    mode: &str,
    from_system: &str,
    to_system: &str,
    jump_range: f64,
    radius_ly: f64,
    max_results: i64,
    min_value: i64,
) -> Result<SpanshValueRouteResult, String> {
    let from = from_system.trim();
    let to = to_system.trim();
    if from.is_empty() || from.len() > 128 {
        return Err("Origin system must be 1..128 characters.".to_string());
    }
    let base = match mode {
        "exobiology" => SPANSH_EXOBIO_URL,
        _ => SPANSH_RICHES_URL,
    };
    let client = build_http_client()?;
    let mut url = Url::parse(base).map_err(|e| e.to_string())?;
    {
        let mut q = url.query_pairs_mut();
        q.append_pair("from", from);
        if !to.is_empty() {
            q.append_pair("to", to);
        }
        q.append_pair("range", &format!("{:.1}", jump_range.clamp(5.0, 200.0)));
        q.append_pair("radius", &format!("{:.0}", radius_ly.clamp(10.0, 200.0)));
        q.append_pair("max_results", &max_results.clamp(5, 100).to_string());
        q.append_pair("min_value", &min_value.max(100_000).to_string());
        q.append_pair("max_distance", "10000");
        q.append_pair("loop", if to.is_empty() { "1" } else { "0" });
    }

    let start: Value = client
        .get(url)
        .send()
        .map_err(|e| format!("Spansh request failed: {e}"))?
        .json()
        .map_err(|e| format!("Invalid Spansh response: {e}"))?;
    if let Some(err) = start.get("error").and_then(|v| v.as_str()) {
        return Err(format!("Spansh error: {err}"));
    }
    let job_id = start
        .get("job")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Spansh did not return a job ID.".to_string())?;

    let result = poll_spansh_job(&client, job_id)?;
    let arr = result
        .as_array()
        .or_else(|| result.get("systems").and_then(|v| v.as_array()))
        .cloned()
        .unwrap_or_default();

    let mut stops = Vec::new();
    let mut grand_total = 0i64;
    for item in arr {
        let sys = item.get("name").and_then(|v| v.as_str()).unwrap_or("").to_string();
        let jumps = item.get("jumps").and_then(|v| v.as_i64()).unwrap_or(1);
        let mut bodies = Vec::new();
        let mut stop_val = 0i64;
        if let Some(b_arr) = item.get("bodies").and_then(|v| v.as_array()) {
            for b in b_arr {
                let bname = b.get("name").and_then(|v| v.as_str()).unwrap_or("").to_string();
                let subtype = b
                    .get("subtype")
                    .or_else(|| b.get("landmarks").and_then(|l| l.as_array()).and_then(|a| a.first()).and_then(|x| x.get("subtype")))
                    .and_then(|v| v.as_str())
                    .unwrap_or(if mode == "exobiology" { "Exobiology" } else { "High-Value Body" })
                    .to_string();
                let dist = b.get("distance_to_arrival").and_then(|v| v.as_f64()).unwrap_or(0.0);
                let val = b
                    .get("estimated_mapping_value")
                    .or_else(|| b.get("value"))
                    .and_then(|v| v.as_i64())
                    .unwrap_or(0);
                stop_val += val;
                bodies.push(SpanshValueBody {
                    name: bname,
                    subtype,
                    distance_ls: dist,
                    estimated_value: val,
                });
            }
        }
        grand_total += stop_val;
        if !sys.is_empty() {
            stops.push(SpanshValueStop {
                system: sys,
                jumps,
                bodies,
                total_value: stop_val,
            });
        }
    }

    Ok(SpanshValueRouteResult {
        mode: mode.to_string(),
        from_system: from.to_string(),
        to_system: if to.is_empty() { from.to_string() } else { to.to_string() },
        total_value: grand_total,
        stops,
    })
}

pub fn plan_spansh_carrier_route(
    from_system: &str,
    to_system: &str,
    capacity_used: i64,
    tritium_in_tank: i64,
) -> Result<SpanshCarrierRouteResult, String> {
    let from = from_system.trim();
    let to = to_system.trim();
    if from.is_empty() || to.is_empty() {
        return Err("Both origin and destination systems are required.".to_string());
    }
    let client = build_http_client()?;
    let mut url = Url::parse(SPANSH_CARRIER_URL).map_err(|e| e.to_string())?;
    url.query_pairs_mut()
        .append_pair("source", from)
        .append_pair("destinations", to)
        .append_pair("capacity_used", &capacity_used.clamp(0, 25_000).to_string())
        .append_pair("fuel_loaded", &tritium_in_tank.clamp(50, 1000).to_string())
        .append_pair("calculate_starting_fuel", "1");

    let start: Value = client
        .get(url)
        .send()
        .map_err(|e| format!("Spansh Carrier request failed: {e}"))?
        .json()
        .map_err(|e| format!("Invalid Spansh Carrier response: {e}"))?;
    if let Some(err) = start.get("error").and_then(|v| v.as_str()) {
        return Err(format!("Spansh error: {err}"));
    }
    let job_id = start
        .get("job")
        .and_then(|v| v.as_str())
        .ok_or_else(|| "Spansh did not return a job ID.".to_string())?;

    let result = poll_spansh_job(&client, job_id)?;
    let jumps_arr = result
        .get("jumps")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();

    let mut hops = Vec::new();
    let mut total_fuel = 0i64;
    for j in jumps_arr {
        let sys = j.get("name").and_then(|v| v.as_str()).unwrap_or("").to_string();
        let dist = j.get("distance").and_then(|v| v.as_f64()).unwrap_or(0.0);
        let rem = j.get("distance_to_destination").and_then(|v| v.as_f64()).unwrap_or(0.0);
        let fuel = j.get("fuel_used").and_then(|v| v.as_i64()).unwrap_or(0);
        let icy = j.get("has_icy_ring").and_then(|v| v.as_bool()).unwrap_or(false);
        let restock = j.get("must_restock").and_then(|v| v.as_bool()).unwrap_or(false);
        total_fuel += fuel;
        if !sys.is_empty() {
            hops.push(SpanshCarrierHop {
                system: sys,
                distance_ly: dist,
                distance_to_destination: rem,
                fuel_used: fuel,
                is_icy_ring: icy,
                restock_tritium: restock,
            });
        }
    }

    Ok(SpanshCarrierRouteResult {
        from_system: from.to_string(),
        to_system: to.to_string(),
        total_jumps: hops.len().saturating_sub(1),
        total_fuel_used: total_fuel,
        hops,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_eddn_payload_sanitization_and_anonymization() {
        let raw = json!({
            "timestamp": "2026-12-30T16:00:00Z",
            "event": "FSDJump",
            "StarSystem": "Colonia",
            "StarPos": [-9530.5, -910.28125, 19808.125],
            "SystemAddress": 3238296097059_i64,
            "FuelUsed": 4.2,
            "FuelLevel": 27.8,
            "JumpDist": 62.5,
            "Economy_Localised": "Industrial",
            "Factions": [
                {
                    "Name": "Colonia Council",
                    "MyReputation": 100.0,
                    "HappiestSystem": true
                }
            ]
        });

        let payload = build_eddn_journal_payload(&raw, "CMDR_Test", true, true).unwrap();
        assert_eq!(
            payload["$schemaRef"].as_str().unwrap(),
            "https://eddn.edcd.io/schemas/journal/1/test"
        );
        let uploader = payload["header"]["uploaderID"].as_str().unwrap();
        assert_ne!(uploader, "CMDR_Test");
        assert_eq!(uploader.len(), 32);

        let msg = &payload["message"];
        assert!(msg.get("FuelUsed").is_none());
        assert!(msg.get("FuelLevel").is_none());
        assert!(msg.get("JumpDist").is_none());
        assert!(msg.get("Economy_Localised").is_none());
        assert!(msg["Factions"][0].get("MyReputation").is_none());
        assert!(msg["Factions"][0].get("HappiestSystem").is_none());
        assert_eq!(msg["StarSystem"].as_str().unwrap(), "Colonia");
    }

    #[test]
    fn test_spansh_input_validation() {
        let err = plan_spansh_neutron_route("", "Colonia", 65.0, 60).unwrap_err();
        assert!(err.contains("Origin system"));

        let err2 = plan_spansh_neutron_route("Sol", "Colonia", 900.0, 60).unwrap_err();
        assert!(err2.contains("Jump range"));
    }
}
