use base64::Engine;
use keyring::Entry;
use reqwest::blocking::Client;
use reqwest::redirect::Policy;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::time::Duration;

const KEYRING_SERVICE: &str = "ELITESTARLOG";
const KEY_GEMINI_API: &str = "gemini_api_key";

const ALLOWED_MODELS: &[&str] = &[
    "gemini-2.5-flash-preview-tts",
    "gemini-2.5-pro-preview-tts",
    "gemini-3.8-flash-tts",
    "gemini-3.8-flash-lite-tts",
];

const ALLOWED_VOICES: &[&str] = &[
    "Kore", "Puck", "Charon", "Fenrir", "Aoede", "Zephyr", "Orus", "Leda",
];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TtsAudioResult {
    pub mime_type: String,
    pub audio_base64: String,
}

pub fn set_gemini_api_key(key: &str) -> Result<(), String> {
    let entry = Entry::new(KEYRING_SERVICE, KEY_GEMINI_API).map_err(|e| e.to_string())?;
    let trimmed = key.trim();
    if trimmed.is_empty() {
        let _ = entry.delete_credential();
        Ok(())
    } else {
        entry
            .set_password(trimmed)
            .map_err(|e| format!("Credential Manager write failed: {e}"))?;
        let verify = entry
            .get_password()
            .map_err(|e| format!("Credential Manager verify failed: {e}"))?;
        if verify != trimmed {
            return Err("Credential Manager read-back mismatch".to_string());
        }
        Ok(())
    }
}

pub fn has_gemini_api_key() -> bool {
    Entry::new(KEYRING_SERVICE, KEY_GEMINI_API)
        .ok()
        .and_then(|e| e.get_password().ok())
        .map(|s| !s.trim().is_empty())
        .unwrap_or(false)
}

fn get_gemini_api_key() -> Option<String> {
    Entry::new(KEYRING_SERVICE, KEY_GEMINI_API)
        .ok()
        .and_then(|e| e.get_password().ok())
        .filter(|s| !s.trim().is_empty())
}

/// Wraps raw 16-bit mono PCM (24 kHz) returned by Gemini TTS into a standard WAV container.
pub fn wrap_pcm16_as_wav(pcm: &[u8], sample_rate: u32) -> Vec<u8> {
    let channels: u16 = 1;
    let bits_per_sample: u16 = 16;
    let byte_rate = sample_rate * (channels as u32) * (bits_per_sample as u32 / 8);
    let block_align = channels * (bits_per_sample / 8);
    let data_len = pcm.len() as u32;
    let riff_len = 36 + data_len;

    let mut out = Vec::with_capacity(44 + pcm.len());
    out.extend_from_slice(b"RIFF");
    out.extend_from_slice(&riff_len.to_le_bytes());
    out.extend_from_slice(b"WAVE");
    out.extend_from_slice(b"fmt ");
    out.extend_from_slice(&16u32.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes()); // PCM
    out.extend_from_slice(&channels.to_le_bytes());
    out.extend_from_slice(&sample_rate.to_le_bytes());
    out.extend_from_slice(&byte_rate.to_le_bytes());
    out.extend_from_slice(&block_align.to_le_bytes());
    out.extend_from_slice(&bits_per_sample.to_le_bytes());
    out.extend_from_slice(b"data");
    out.extend_from_slice(&data_len.to_le_bytes());
    out.extend_from_slice(pcm);
    out
}

pub fn synthesize_gemini_tts(
    text: &str,
    voice: &str,
    model: &str,
) -> Result<TtsAudioResult, String> {
    let trimmed = text.trim();
    if trimmed.is_empty() || trimmed.len() > 600 {
        return Err("TTS text must be between 1 and 600 characters.".to_string());
    }
    let Some(api_key) = get_gemini_api_key() else {
        return Err("No Gemini API Key stored in Windows Credential Manager.".to_string());
    };

    let safe_model = if ALLOWED_MODELS.contains(&model) {
        model
    } else {
        ALLOWED_MODELS[0]
    };
    let safe_voice = if ALLOWED_VOICES.contains(&voice) {
        voice
    } else {
        "Kore"
    };

    let client = Client::builder()
        .timeout(Duration::from_secs(20))
        .redirect(Policy::none())
        .user_agent(concat!("ELITESTARLOG/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    let url = format!(
        "https://generativelanguage.googleapis.com/v1beta/models/{safe_model}:generateContent"
    );

    let payload = json!({
        "contents": [{
            "parts": [{
                "text": trimmed
            }]
        }],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {
                "voiceConfig": {
                    "prebuiltVoiceConfig": {
                        "voiceName": safe_voice
                    }
                }
            }
        }
    });

    let resp = client
        .post(&url)
        .header("x-goog-api-key", api_key)
        .json(&payload)
        .send()
        .map_err(|e| format!("Gemini TTS request failed: {e}"))?;

    let status = resp.status();
    let v: Value = resp
        .json()
        .map_err(|e| format!("Invalid Gemini TTS JSON response: {e}"))?;

    if !status.is_success() {
        let msg = v
            .pointer("/error/message")
            .and_then(Value::as_str)
            .unwrap_or("Gemini TTS request rejected");
        return Err(format!("Gemini TTS error (HTTP {}): {msg}", status.as_u16()));
    }

    let inline = v
        .pointer("/candidates/0/content/parts/0/inlineData")
        .ok_or_else(|| "Gemini response did not contain audio data.".to_string())?;
    let mime = inline
        .get("mimeType")
        .and_then(Value::as_str)
        .unwrap_or("audio/L16;rate=24000");
    let data_b64 = inline
        .get("data")
        .and_then(Value::as_str)
        .ok_or_else(|| "Gemini audio payload missing base64 data.".to_string())?;

    if mime.starts_with("audio/L16") || mime.starts_with("audio/pcm") {
        let pcm = base64::engine::general_purpose::STANDARD
            .decode(data_b64)
            .map_err(|e| format!("Base64 decode error: {e}"))?;
        let wav = wrap_pcm16_as_wav(&pcm, 24_000);
        let wav_b64 = base64::engine::general_purpose::STANDARD.encode(wav);
        Ok(TtsAudioResult {
            mime_type: "audio/wav".to_string(),
            audio_base64: wav_b64,
        })
    } else {
        Ok(TtsAudioResult {
            mime_type: mime.to_string(),
            audio_base64: data_b64.to_string(),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_wrap_pcm16_as_wav_header() {
        let pcm = vec![0u8; 480];
        let wav = wrap_pcm16_as_wav(&pcm, 24_000);
        assert_eq!(wav.len(), 44 + 480);
        assert_eq!(&wav[0..4], b"RIFF");
        assert_eq!(&wav[8..12], b"WAVE");
    }
}
