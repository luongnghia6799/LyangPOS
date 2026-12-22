use axum::{
    extract::Query,
    http::{header, HeaderMap, StatusCode},
    response::IntoResponse,
    Json,
};
use md5::Md5;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};


#[derive(Debug, Deserialize)]
pub struct TtsParams {
    pub text: Option<String>,
    pub voice: Option<String>,
    pub rate: Option<String>,
    pub pitch: Option<String>,
    pub temp: Option<String>,
    pub category: Option<String>,
    pub cit_url: Option<String>,
    pub cit_key: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CitQueryParams {
    pub base_url: Option<String>,
    pub api_key: Option<String>,
}

fn sanitize_category(cat: &str) -> &'static str {
    let lower = cat.to_lowercase();
    if lower.contains("qty") || lower.contains("so_luong") || lower.contains("soluong") {
        "so_luong"
    } else if lower.contains("tien") || lower.contains("amount") || lower.contains("currency") || lower.contains("price") {
        "so_tien"
    } else if lower.contains("alias") || lower.contains("san_pham") || lower.contains("product") || lower.contains("mon") {
        "alias"
    } else {
        "he_thong"
    }
}

fn detect_category_from_text(text: &str) -> &'static str {
    let t = text.trim();
    let clean = remove_accents(t).to_lowercase();

    // 1. Số tiền: chứa đồng, vnd, ngan, nghin, trieu, ty, hoac template gia
    if clean.contains("dong") || clean.contains("vnd") || clean.contains("dạ") || clean.contains("da ") || 
       clean.contains("tong tien") || clean.contains("so tien") || clean.contains("thanh toan") {
        return "so_tien";
    }

    // 2. Số lượng: nếu là số đếm kèm dấu phẩy hoặc chuỗi số đếm đơn giản
    // ví dụ: "mot,", "hai,", "ba,", "1", "2", "3", "muoi,"
    if t.ends_with(',') || t.parse::<f64>().is_ok() {
        return "so_luong";
    }

    let is_number_word = match clean.trim_matches(',').trim() {
        "khong" | "mot" | "hai" | "ba" | "bon" | "tu" | "nam" | "sau" | "bay" | "tam" | "chin" | "muoi" | "lam" => true,
        _ => false,
    };
    if is_number_word {
        return "so_luong";
    }

    // 3. Hệ thống / Common Phrases
    if clean == "cam on quy khach" || clean == "da xoa" || clean == "da soan" || 
       clean == "soan hang" || clean == "da soan xong" || clean == "tra hang" {
        return "he_thong";
    }

    // 4. Mặc định là tên món / alias sản phẩm hoặc đơn vị tính
    "alias"
}

fn remove_accents(input: &str) -> String {
    let mut output = String::new();
    for c in input.chars() {
        let mapped = match c {
            'a' | 'á' | 'à' | 'ả' | 'ã' | 'ạ' | 'ă' | 'ắ' | 'ằ' | 'ẳ' | 'ẵ' | 'ặ' | 'â' | 'ấ' | 'ầ' | 'ẩ' | 'ẫ' | 'ậ' => 'a',
            'A' | 'Á' | 'À' | 'Ả' | 'Ã' | 'Ạ' | 'Ă' | 'Ắ' | 'Ằ' | 'Ẳ' | 'Ẵ' | 'Ặ' | 'Â' | 'Ấ' | 'Ầ' | 'Ẩ' | 'Ẫ' | 'Ậ' => 'a',
            'd' | 'đ' => 'd',
            'D' | 'Đ' => 'd',
            'e' | 'é' | 'è' | 'ẻ' | 'ẽ' | 'ẹ' | 'ê' | 'ế' | 'ề' | 'ể' | 'ễ' | 'ệ' => 'e',
            'E' | 'É' | 'È' | 'Ẻ' | 'Ẽ' | 'Ẹ' | 'Ê' | 'Ế' | 'Ề' | 'Ể' | 'Ễ' | 'Ệ' => 'e',
            'i' | 'í' | 'ì' | 'ỉ' | 'ĩ' | 'ị' => 'i',
            'I' | 'Í' | 'Ì' | 'Ỉ' | 'Ĩ' | 'Ị' => 'i',
            'o' | 'ó' | 'ò' | 'ỏ' | 'õ' | 'ọ' | 'ô' | 'ố' | 'ồ' | 'ổ' | 'ỗ' | 'ộ' | 'ơ' | 'ớ' | 'ờ' | 'ở' | 'ỡ' | 'ợ' => 'o',
            'O' | 'Ó' | 'Ò' | 'Ỏ' | 'Õ' | 'Ọ' | 'Ô' | 'Ố' | 'Ồ' | 'Ổ' | 'Ỗ' | 'Ộ' | 'Ơ' | 'Ớ' | 'Ờ' | 'Ở' | 'Ỡ' | 'Ợ' => 'o',
            'u' | 'ú' | 'ù' | 'ủ' | 'ũ' | 'ụ' | 'ư' | 'ứ' | 'ừ' | 'ử' | 'ữ' | 'ự' => 'u',
            'U' | 'Ú' | 'Ù' | 'Ủ' | 'Ũ' | 'Ụ' | 'Ư' | 'Ứ' | 'Ừ' | 'Ử' | 'Ữ' | 'Ự' => 'u',
            'y' | 'ý' | 'ỳ' | 'ỷ' | 'ỹ' | 'ỵ' => 'y',
            'Y' | 'Ý' | 'Ỳ' | 'Ỷ' | 'Ỹ' | 'Ỵ' => 'y',
            other => other,
        };
        output.push(mapped);
    }
    output
}

use futures_util::{SinkExt, StreamExt};
use tokio_tungstenite::{
    connect_async,
    tungstenite::{
        client::IntoClientRequest,
        http::HeaderValue,
        protocol::Message,
    },
};

const EDGE_TRUSTED_CLIENT_TOKEN: &str = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const CHROMIUM_FULL_VERSION: &str = "143.0.3650.75";
const CHROMIUM_MAJOR_VERSION: &str = "143";

const WIN_EPOCH: f64 = 11_644_473_600.0;
const S_TO_NS: f64 = 1_000_000_000.0;

const SHA256_INITIAL: [u32; 8] = [
    0x6A09E667, 0xBB67AE85, 0x3C6EF372, 0xA54FF53A,
    0x510E527F, 0x9B05688C, 0x1F83D9AB, 0x5BE0CD19,
];
const SHA256_STATE: [u32; 8] = [
    0xFD9FBEA2, 0x91243CE7, 0xBE499094, 0xCD2E1E0A,
    0x6C006F49, 0x04BD35AB, 0xFEB0A7E4, 0x03EFFBD2,
];
const SHA256_ROUND_CONSTANTS: [u32; 64] = [
    0x428A2F98, 0x71374491, 0xB5C0FBCF, 0xE9B5DBA5,
    0x3956C25B, 0x59F111F1, 0x923F82A4, 0xAB1C5ED5,
    0xD807AA98, 0x12835B01, 0x243185BE, 0x550C7DC3,
    0x72BE5D74, 0x80DEB1FE, 0x9BDC06A7, 0xC19BF174,
    0xE49B69C1, 0xEFBE4786, 0x0FC19DC6, 0x240CA1CC,
    0x2DE92C6F, 0x4A7484AA, 0x5CB0A9DC, 0x76F988DA,
    0x983E5152, 0xA831C66D, 0xB00327C8, 0xBF597FC7,
    0xC6E00BF3, 0xD5A79147, 0x06CA6351, 0x14292967,
    0x27B70A85, 0x2E1B2138, 0x4D2C6DFC, 0x53380D13,
    0x650A7354, 0x766A0ABB, 0x81C2C92E, 0x92722C85,
    0xA2BFE8A1, 0xA81A664B, 0xC24B8B70, 0xC76C51A3,
    0xD192E819, 0xD6990624, 0xF40E3585, 0x106AA070,
    0x19A4C116, 0x1E376C08, 0x2748774C, 0x34B0BCB5,
    0x391C0CB3, 0x4ED8AA4A, 0x5B9CCA4F, 0x682E6FF3,
    0x748F82EE, 0x78A5636F, 0x84C87814, 0x8CC70208,
    0x90BEFFFA, 0xA4506CEB, 0xBEF9A3F7, 0xC67178F2,
];

const CS64_COEFFICIENTS: [(u32, u32); 14] = [
    (0xE82E91B1, 0xB32700D0),
    (0x44DE24C6, 0x88DFF51D),
    (0x3BEB65BC, 0x29514038),
    (0xC89C5933, 0xB328CBDF),
    (0x8D1EC211, 0xD405B4D5),
    (0x314EF5D5, 0x26E55F3C),
    (0xE92491B1, 0x607801C6),
    (0xF0A5B9D5, 0x82B2C1FB),
    (0x06064CF3, 0xFA51A3DA),
    (0xDA79FA60, 0x207CC464),
    (0xBED20560, 0x3C3C74F3),
    (0x89F9C9F8, 0xD2D14B61),
    (0x35FA38C6, 0xBB04A2C1),
    (0xCB49E3C6, 0xC5626167),
];
const CS64_FACTOR: u32 = 0x82893933;
const CS64_ADJUSTMENT0: u32 = 0xF2F90B1A;
const CS64_ADJUSTMENT1: u32 = 0x0B1A0000;

#[inline]
fn rol16(v: u32) -> u32 {
    v.rotate_left(16)
}

#[inline]
fn sigma0(x: u32) -> u32 {
    x.rotate_right(7) ^ x.rotate_right(18) ^ (x >> 3)
}

#[inline]
fn sigma1(x: u32) -> u32 {
    x.rotate_right(17) ^ x.rotate_right(19) ^ (x >> 10)
}

fn expand_sha256_schedule(words: &mut [u32; 64], start: usize) {
    for i in start..64 {
        let s0 = sigma0(words[i - 15]);
        let s1 = sigma1(words[i - 2]);
        words[i] = words[i - 16]
            .wrapping_add(s0)
            .wrapping_add(words[i - 7])
            .wrapping_add(s1);
    }
}

fn sha256_rounds(state: [u32; 8], words: &[u32; 64], first_round: usize) -> [u32; 8] {
    let [mut a, mut b, mut c, mut d, mut e, mut f, mut g, mut h] = state;
    for i in first_round..64 {
        let constant = if first_round == 14 && i == 14 {
            0xC9DC06A7
        } else {
            SHA256_ROUND_CONSTANTS[i]
        };
        let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
        let ch = (e & f) ^ (!e & g);
        let temp1 = h
            .wrapping_add(s1)
            .wrapping_add(ch)
            .wrapping_add(constant)
            .wrapping_add(words[i]);
        let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
        let maj = (a & b) ^ (a & c) ^ (b & c);
        let temp2 = s0.wrapping_add(maj);

        h = g;
        g = f;
        f = e;
        e = d.wrapping_add(temp1);
        d = c;
        c = b;
        b = a;
        a = temp1.wrapping_add(temp2);
    }
    [a, b, c, d, e, f, g, h]
}

const SHA256_SCHEDULE: [u32; 14] = [
    0xEB24BF9E, 0x1558691F, 0xA0C09EE2, 0x0CFA32BA,
    0xA622EE8C, 0xD1DD9491, 0xC0DD25A0, 0xF9E70AB6,
    0xF0C31573, 0x7058CE4E, 0x7188E606, 0x00E5AB33,
    0xD258B060, 0x72766564,
];
const SHA256_ADJUSTMENT: u32 = 0xC9DC06A7;
const SHA256_SIGMA0_ADJUSTMENT: u32 = 0x059C0B80;
const SHA256_SIGMA1_ADJUSTMENT: u32 = 0x000B92C0;

fn sha256_init(data: &[u8]) -> [u32; 8] {
    let mut words = [0u32; 64];
    words[14] = ((data[0] as u32) << 16) | ((data[1] as u32) << 8) | (data[2] as u32);
    words[15] = ((data[3] as u32) << 24)
        | ((data[4] as u32) << 16)
        | ((data[5] as u32) << 8)
        | (data[6] as u32);

    for index in 16..30 {
        let mut value = SHA256_SCHEDULE[index - 16];
        if index - 2 >= 14 {
            let s1 = sigma1(words[index - 2]);
            value = value.wrapping_add(if index == 16 {
                s1 ^ SHA256_SIGMA1_ADJUSTMENT
            } else {
                s1
            });
        }
        if index - 7 >= 14 {
            value = value.wrapping_add(words[index - 7]);
        }
        if index - 15 >= 14 {
            let s0 = sigma0(words[index - 15]);
            value = value.wrapping_add(if index == 29 {
                s0 ^ SHA256_SIGMA0_ADJUSTMENT
            } else {
                s0
            });
        }
        words[index] = value;
    }

    words[30] = sigma1(words[28])
        .wrapping_add(words[23])
        .wrapping_add(sigma0(words[15]))
        .wrapping_add(words[14])
        .wrapping_add(SHA256_ADJUSTMENT)
        .wrapping_sub(SHA256_ROUND_CONSTANTS[14]);

    expand_sha256_schedule(&mut words, 31);
    let working = sha256_rounds(SHA256_STATE, &words, 14);
    let mut out = [0u32; 8];
    for i in 0..8 {
        out[i] = SHA256_INITIAL[i].wrapping_add(working[i]);
    }
    out
}

fn sha256_digest(data: &[u8]) -> [u8; 32] {
    let length = 57 + data.len();
    let pad_len = (55 - (length as isize)).rem_euclid(64) as usize;

    let mut padded = Vec::with_capacity(data.len() - 7 + 1 + pad_len + 8);
    padded.extend_from_slice(&data[7..]);
    padded.push(0x80);
    padded.resize(padded.len() + pad_len, 0);
    padded.extend_from_slice(&((length as u64) * 8).to_be_bytes());

    let mut state = sha256_init(&data[..7]);

    for chunk in padded.chunks_exact(64) {
        let mut words = [0u32; 64];
        for i in 0..16 {
            words[i] = u32::from_be_bytes([
                chunk[i * 4],
                chunk[i * 4 + 1],
                chunk[i * 4 + 2],
                chunk[i * 4 + 3],
            ]);
        }
        expand_sha256_schedule(&mut words, 16);
        let working = sha256_rounds(state, &words, 0);
        for i in 0..8 {
            state[i] = state[i].wrapping_add(working[i]);
        }
    }

    let mut out = [0u8; 32];
    for (i, val) in state.iter().enumerate() {
        out[i * 4..(i + 1) * 4].copy_from_slice(&val.to_be_bytes());
    }
    out
}

fn words_le4_even(data: &[u8]) -> Vec<u32> {
    let pad = (4 - (data.len() % 4)) % 4;
    let mut buf = data.to_vec();
    buf.resize(buf.len() + pad, 0);
    let mut words = Vec::with_capacity((buf.len() / 4) + 1);
    for chunk in buf.chunks_exact(4) {
        words.push(u32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]));
    }
    if words.len() % 2 != 0 {
        words.push(0);
    }
    words
}

fn cs64_digest(data: &[u8], digest: &[u8; 32]) -> (u32, u32) {
    let key_a = u32::from_le_bytes([digest[0], digest[1], digest[2], digest[3]]) | 1;
    let key_b = u32::from_le_bytes([digest[4], digest[5], digest[6], digest[7]]) | 1;

    let factor_a = key_a.wrapping_mul(CS64_FACTOR);
    let factor_b = key_b.wrapping_mul(CS64_FACTOR);
    let factors = [factor_a, factor_b];

    let mut terms = Vec::new();
    let mut offsets = Vec::new();

    for (idx, &(coeff, off)) in CS64_COEFFICIENTS.iter().enumerate() {
        terms.push(coeff.wrapping_mul(factors[idx % 2]));
        offsets.push(off);
    }

    let mut prefixed = Vec::with_capacity(data.len() + 1);
    prefixed.push(0);
    prefixed.extend_from_slice(data);

    let extra_words = words_le4_even(&prefixed);
    for (idx, word) in extra_words.into_iter().enumerate() {
        let mut term = word.wrapping_mul(if idx % 2 == 0 { key_a } else { key_b });
        let mut offset = rol16(word).wrapping_mul(if idx % 2 == 0 { 0xEF0569FB } else { 0xC31713DB });
        if idx == 0 {
            term = term.wrapping_add(CS64_ADJUSTMENT0.wrapping_mul(factors[0]));
            offset = offset.wrapping_add(CS64_ADJUSTMENT1);
        }
        terms.push(term);
        offsets.push(offset);
    }

    let mut swap_acc = 0u32;
    let mut swap_last = 0u32;
    let mut state = 0u32;
    let mut acc = 0u32;

    for i in (0..terms.len()).step_by(2) {
        let x = terms[i];
        let y = terms[i + 1];

        let mut t = rol16(offsets[i].wrapping_add(x));
        let mut q = t.wrapping_mul(0x76F50F34);
        swap_acc = swap_acc.wrapping_add(rol16(q).wrapping_mul(0xC3EFEA97)).wrapping_add(q);

        t = rol16(offsets[i + 1].wrapping_add(y));
        q = t.wrapping_mul(0x1881CE3C);
        swap_last = rol16(q).wrapping_mul(0x35BD1EC9).wrapping_add(q);
        swap_acc = swap_acc.wrapping_add(swap_last);

        state = state.wrapping_mul(key_a).wrapping_add(x);
        state = rol16(state).wrapping_mul(0xCF98B111);
        state = rol16(state).wrapping_mul(0x87085B9F);
        state = rol16(state).wrapping_mul(0x12CEB96D);
        state = rol16(state).wrapping_mul(0x257E1D83);
        acc = acc.wrapping_add(state);

        t = state.wrapping_mul(key_b).wrapping_add(y);
        t = rol16(t).wrapping_mul(0xA27416F5);
        t = rol16(t).wrapping_mul(0xD38396FF);
        state = rol16(rol16(t).wrapping_mul(0x7C932B89)).wrapping_mul(0xBFA49F69);
        acc = acc.wrapping_add(state);
    }

    (swap_last ^ state, swap_acc ^ acc)
}

pub fn generate_sec_ms_gec_v2(unix_timestamp: Option<f64>) -> String {
    let unix_secs = unix_timestamp.unwrap_or_else(|| chrono::Utc::now().timestamp() as f64);
    let mut ticks = unix_secs + WIN_EPOCH;
    ticks -= ticks % 300.0;
    ticks *= S_TO_NS / 100.0;

    let str_to_hash = format!("{:.0}{}", ticks, EDGE_TRUSTED_CLIENT_TOKEN);
    let digest = sha256_digest(str_to_hash.as_bytes());
    let (c1, c2) = cs64_digest(str_to_hash.as_bytes(), &digest);

    let mut cs64_bytes = [0u8; 8];
    cs64_bytes[..4].copy_from_slice(&c1.to_le_bytes());
    cs64_bytes[4..].copy_from_slice(&c2.to_le_bytes());

    format!("{}-{}", hex::encode(cs64_bytes).to_uppercase(), hex::encode(digest).to_uppercase())
}

fn generate_sec_ms_gmt() -> String {
    chrono::Utc::now().format("%a, %d %b %Y %H:%M:%S GMT").to_string()
}

fn generate_request_id() -> String {
    let now = chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0);
    format!("{:032x}", now)
}

pub async fn fetch_edge_tts_rust(text: &str, voice: &str, rate: &str, pitch: &str) -> anyhow::Result<Vec<u8>> {
    let gec = generate_sec_ms_gec_v2(None);
    let conn_id = generate_request_id();
    let gec_version = format!("2-{}", CHROMIUM_FULL_VERSION);

    let wss_url = format!(
        "wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken={}&Sec-MS-GEC={}&Sec-MS-GEC-Version={}&ConnectionId={}",
        EDGE_TRUSTED_CLIENT_TOKEN, gec, gec_version, conn_id
    );

    let user_agent = format!(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{}.0.0.0 Safari/537.36 Edg/{}.0.0.0",
        CHROMIUM_MAJOR_VERSION, CHROMIUM_MAJOR_VERSION
    );

    let mut req = wss_url.into_client_request()?;
    let headers = req.headers_mut();
    headers.insert("Pragma", HeaderValue::from_static("no-cache"));
    headers.insert("Cache-Control", HeaderValue::from_static("no-cache"));
    headers.insert("Origin", HeaderValue::from_static("chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold"));
    headers.insert("Accept-Encoding", HeaderValue::from_static("gzip, deflate, br, zstd"));
    headers.insert("Accept-Language", HeaderValue::from_static("en-US,en;q=0.9"));
    headers.insert("User-Agent", HeaderValue::from_str(&user_agent).unwrap());

    let muid = {
        let now = chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0);
        let mut b = [0u8; 16];
        b[..8].copy_from_slice(&now.to_be_bytes());
        b[8..].copy_from_slice(&(now ^ 0x55AA55AA55AA55AA).to_le_bytes());
        hex::encode(b).to_uppercase()
    };
    headers.insert("Cookie", HeaderValue::from_str(&format!("muid={};", muid)).unwrap());

    let (ws_stream, _) = connect_async(req).await?;
    let (mut write, mut read) = ws_stream.split();

    let date_str = generate_sec_ms_gmt();
    let config_message = format!(
        "X-Timestamp:{}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n{{\"context\":{{\"synthesis\":{{\"audio\":{{\"metadataoptions\":{{\"sentenceBoundaryEnabled\":\"false\",\"wordBoundaryEnabled\":\"false\"}},\"outputFormat\":\"audio-24khz-48kbitrate-mono-mp3\"}}}}}}}}",
        date_str
    );
    write.send(Message::Text(config_message.into())).await?;

    let req_id = generate_request_id();
    let ssml_rate = if rate.is_empty() || rate == "+0%" || rate == "1" || rate == "1.0" {
        "+0%".to_string()
    } else if rate.starts_with('+') || rate.starts_with('-') {
        rate.to_string()
    } else if let Ok(val) = rate.parse::<f32>() {
        let pct = ((val - 1.0) * 100.0).round() as i32;
        if pct >= 0 { format!("+{}%", pct) } else { format!("{}%", pct) }
    } else {
        "+0%".to_string()
    };

    let ssml_pitch = if pitch.is_empty() || pitch == "+0Hz" || pitch == "0" {
        "+0Hz".to_string()
    } else if pitch.starts_with('+') || pitch.starts_with('-') {
        pitch.to_string()
    } else {
        let p_val = pitch.parse::<i32>().unwrap_or(0);
        if p_val >= 0 { format!("+{}Hz", p_val) } else { format!("{}Hz", p_val) }
    };

    let escaped_text = text
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&apos;");

    let ssml = format!(
        "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='vi-VN'><voice name='{}'><prosody pitch='{}' rate='{}'>{}</prosody></voice></speak>",
        voice, ssml_pitch, ssml_rate, escaped_text
    );

    let ssml_message = format!(
        "X-RequestId:{}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:{}\r\nPath:ssml\r\n\r\n{}",
        req_id, date_str, ssml
    );
    write.send(Message::Text(ssml_message.into())).await?;

    let mut audio_data = Vec::new();

    while let Some(msg_result) = read.next().await {
        match msg_result {
            Ok(Message::Binary(bin)) => {
                if bin.len() > 2 {
                    let header_len = u16::from_be_bytes([bin[0], bin[1]]) as usize;
                    if bin.len() >= 2 + header_len {
                        let payload = &bin[2 + header_len..];
                        audio_data.extend_from_slice(payload);
                    }
                }
            }
            Ok(Message::Text(txt)) => {
                if txt.contains("Path:turn.end") {
                    break;
                }
            }
            Ok(Message::Close(c)) => {
                tracing::info!("TTS WebSocket closed: {:?}", c);
                break;
            }
            Err(e) => {
                tracing::warn!("TTS WebSocket error: {:?}", e);
                break;
            }
            _ => {}
        }
    }

    let _ = write.close().await;

    if audio_data.is_empty() {
        anyhow::bail!("No audio data received from Edge TTS");
    }

    Ok(audio_data)
}

fn get_base_dir() -> PathBuf {
    crate::utils::get_app_base_dir()
}

fn resolve_tts_dir() -> PathBuf {
    let base = get_base_dir();
    let dir = base.join("tts_cache");
    let _ = std::fs::create_dir_all(&dir);
    migrate_legacy_tts_cache_once(&dir);
    dir
}

fn slugify_identifier(input: &str) -> String {
    let clean = remove_accents(input);
    let mut slug = String::new();
    for c in clean.chars() {
        if c.is_alphanumeric() {
            slug.push(c.to_ascii_lowercase());
        } else if !slug.ends_with('_') {
            slug.push('_');
        }
    }
    let trimmed = slug.trim_matches('_');
    if trimmed.is_empty() {
        "default".to_string()
    } else if trimmed.len() > 36 {
        trimmed[..36].to_string()
    } else {
        trimmed.to_string()
    }
}

pub fn resolve_speaker_folder(is_cit: bool, cit_voice_id: &str, voice_type: &str) -> String {
    if is_cit {
        let slug = slugify_identifier(cit_voice_id);
        if slug == "hoai_my" || slug == "nam_minh" {
            format!("cit_{}", slug)
        } else {
            slug
        }
    } else if voice_type.to_lowercase().contains("male") && !voice_type.to_lowercase().contains("female") {
        "nam_minh".to_string()
    } else {
        "hoai_my".to_string()
    }
}

fn detect_legacy_file_speaker_and_category(filename: &str, parent_cat: Option<&str>) -> (String, &'static str) {
    let stem = filename
        .trim_end_matches(".mp3")
        .trim_end_matches(".wav")
        .to_lowercase();

    // 1. Determine speaker folder from filename
    let speaker = if let Some(cit_pos) = stem.find("_cit_") {
        let after_cit = &stem[cit_pos + 5..];
        // Format: <slug>_<4char_hash>_<rate>_<pitch>
        let parts: Vec<&str> = after_cit.split('_').collect();
        if parts.len() >= 4 {
            let slug_parts = &parts[..parts.len() - 3];
            let s = slug_parts.join("_");
            if s.is_empty() { "hai_dang".to_string() } else { s }
        } else {
            "hai_dang".to_string()
        }
    } else if stem.ends_with("_nam") || stem.contains("_nam_p") || stem.contains("_nam_m") {
        "nam_minh".to_string()
    } else {
        "hoai_my".to_string()
    };

    // 2. Determine category folder
    if let Some(cat) = parent_cat {
        return (speaker, sanitize_category(cat));
    }

    if stem.starts_with("so_tien_")
        || stem.starts_with("da_")
        || stem.starts_with("tong_tien_")
        || stem.contains("_dong_")
    {
        return (speaker, "so_tien");
    }

    if stem.starts_with("cam_on")
        || stem.starts_with("da_xoa")
        || stem.starts_with("da_soan")
        || stem.starts_with("soan_hang")
        || stem.starts_with("tra_hang")
    {
        return (speaker, "he_thong");
    }

    // Strip trailing _nu / _nam and rate/pitch suffixes to check if all words are Vietnamese number words
    let base_part = stem
        .split("_nu")
        .next()
        .unwrap_or(&stem)
        .split("_nam")
        .next()
        .unwrap_or(&stem);
    let words: Vec<&str> = base_part.split('_').filter(|w| !w.is_empty()).collect();
    let is_all_num_words = !words.is_empty()
        && words.iter().all(|w| {
            matches!(
                *w,
                "khong"
                    | "mot"
                    | "hai"
                    | "ba"
                    | "bon"
                    | "tu"
                    | "nam"
                    | "sau"
                    | "bay"
                    | "tam"
                    | "chin"
                    | "muoi"
                    | "lam"
                    | "le"
                    | "tram"
                    | "nghin"
                    | "trieu"
                    | "ty"
            )
        });

    if is_all_num_words {
        (speaker, "so_luong")
    } else {
        (speaker, "alias")
    }
}

pub fn migrate_legacy_tts_cache_dir(tts_dir: &Path) {
    let legacy_cats = ["so_luong", "alias", "so_tien", "he_thong"];

    // 1. Migrate loose files directly inside tts_cache/
    if let Ok(entries) = std::fs::read_dir(tts_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() {
                if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
                    if ext.eq_ignore_ascii_case("mp3") || ext.eq_ignore_ascii_case("wav") {
                        if let Some(fname) = path.file_name().and_then(|n| n.to_str()) {
                            let (speaker, cat) = detect_legacy_file_speaker_and_category(fname, None);
                            let dest_dir = tts_dir.join(&speaker).join(cat);
                            let _ = std::fs::create_dir_all(&dest_dir);
                            let dest_file = dest_dir.join(fname);
                            if !dest_file.exists() {
                                let _ = std::fs::rename(&path, &dest_file);
                            } else {
                                let _ = std::fs::remove_file(&path);
                            }
                        }
                    }
                }
            }
        }
    }

    // 2. Migrate files inside legacy top-level category folders: tts_cache/{so_luong,alias,so_tien,he_thong}
    for &cat in &legacy_cats {
        let legacy_cat_dir = tts_dir.join(cat);
        if legacy_cat_dir.is_dir() {
            if let Ok(entries) = std::fs::read_dir(&legacy_cat_dir) {
                for entry in entries.flatten() {
                    let path = entry.path();
                    if path.is_file() {
                        if let Some(fname) = path.file_name().and_then(|n| n.to_str()) {
                            let (speaker, target_cat) =
                                detect_legacy_file_speaker_and_category(fname, Some(cat));
                            let dest_dir = tts_dir.join(&speaker).join(target_cat);
                            let _ = std::fs::create_dir_all(&dest_dir);
                            let dest_file = dest_dir.join(fname);
                            if !dest_file.exists() {
                                let _ = std::fs::rename(&path, &dest_file);
                            } else {
                                let _ = std::fs::remove_file(&path);
                            }
                        }
                    }
                }
            }
            // Remove the old flat category folder if it is now empty
            let _ = std::fs::remove_dir(&legacy_cat_dir);
        }
    }
}

fn migrate_legacy_tts_cache_once(tts_dir: &Path) {
    static MIGRATE_ONCE: std::sync::Once = std::sync::Once::new();
    MIGRATE_ONCE.call_once(|| {
        migrate_legacy_tts_cache_dir(tts_dir);
    });
}

fn parse_rate_to_speed(raw_rate: &str) -> f32 {
    let r = raw_rate.trim();
    if r.is_empty() || r == "+0%" || r == "0%" {
        return 1.0;
    }
    if r.ends_with('%') {
        let num_part = r.trim_end_matches('%').trim_start_matches('+');
        if let Ok(pct) = num_part.parse::<f32>() {
            return (1.0 + pct / 100.0).clamp(0.5, 2.0);
        }
    }
    if let Ok(val) = r.parse::<f32>() {
        return val.clamp(0.5, 2.0);
    }
    1.0
}

pub async fn fetch_cit_voice_studio_tts(
    text: &str,
    voice_id: &str,
    speed: f32,
    temperature: f32,
    base_url: &str,
    api_key: Option<&str>,
) -> anyhow::Result<Vec<u8>> {
    let clean_base = base_url.trim().trim_end_matches('/');
    let clean_base = if clean_base.is_empty() {
        "http://127.0.0.1:8001"
    } else {
        clean_base
    };
    let url = format!("{}/api/tts/generate", clean_base);

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(120))
        .build()?;

    let clamped_temp = (temperature.clamp(0.1, 1.5) * 100.0).round() / 100.0;

    let mut payload = serde_json::json!({
        "text": text,
        "speed": (speed * 100.0).round() / 100.0,
        "temperature": clamped_temp,
        "format": "mp3",
        "use_pronunciation_dict": true
    });

    if !voice_id.trim().is_empty() && voice_id.trim() != "default" {
        payload["voice_id"] = serde_json::Value::String(voice_id.trim().to_string());
    }

    let mut req = client.post(&url).json(&payload);
    if let Some(key) = api_key {
        let k = key.trim();
        if !k.is_empty() {
            req = req.header("X-API-Key", k);
        }
    }

    let res = req.send().await?;
    let status = res.status();
    if !status.is_success() {
        let err_body = res.text().await.unwrap_or_default();
        anyhow::bail!("CIT Voice Studio HTTP {}: {}", status, err_body);
    }

    let bytes = res.bytes().await?.to_vec();
    if bytes.len() < 100 {
        anyhow::bail!("CIT Voice Studio returned empty or invalid audio data");
    }
    Ok(bytes)
}

pub async fn get_cit_health(Query(params): Query<CitQueryParams>) -> impl IntoResponse {
    let base_url = params
        .base_url
        .unwrap_or_else(|| "http://127.0.0.1:8001".to_string());
    let clean_base = base_url.trim().trim_end_matches('/');
    let clean_base = if clean_base.is_empty() {
        "http://127.0.0.1:8001"
    } else {
        clean_base
    };
    let url = format!("{}/health", clean_base);

    let client = match reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(4))
        .build()
    {
        Ok(c) => c,
        Err(e) => {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({"status": "error", "message": e.to_string()})),
            )
                .into_response()
        }
    };

    let mut req = client.get(&url);
    if let Some(ref key) = params.api_key {
        let k = key.trim();
        if !k.is_empty() {
            req = req.header("X-API-Key", k);
        }
    }

    match req.send().await {
        Ok(res) => {
            let status_code = res.status();
            match res.json::<serde_json::Value>().await {
                Ok(json_val) => {
                    let axum_status = StatusCode::from_u16(status_code.as_u16())
                        .unwrap_or(StatusCode::OK);
                    (axum_status, Json(json_val)).into_response()
                }
                Err(e) => (
                    StatusCode::BAD_GATEWAY,
                    Json(serde_json::json!({
                        "status": "error",
                        "message": format!("Phản hồi không hợp lệ từ CIT Voice Studio: {}", e)
                    })),
                )
                    .into_response(),
            }
        }
        Err(e) => (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(serde_json::json!({
                "status": "offline",
                "message": format!("Không kết nối được CIT Voice Studio tại {}: {}", clean_base, e)
            })),
        )
            .into_response(),
    }
}

pub async fn get_cit_voices(Query(params): Query<CitQueryParams>) -> impl IntoResponse {
    let base_url = params
        .base_url
        .unwrap_or_else(|| "http://127.0.0.1:8001".to_string());
    let clean_base = base_url.trim().trim_end_matches('/');
    let clean_base = if clean_base.is_empty() {
        "http://127.0.0.1:8001"
    } else {
        clean_base
    };
    let url = format!("{}/voices", clean_base);

    let client = match reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(5))
        .build()
    {
        Ok(c) => c,
        Err(e) => {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({"error": e.to_string()})),
            )
                .into_response()
        }
    };

    let mut req = client.get(&url);
    if let Some(ref key) = params.api_key {
        let k = key.trim();
        if !k.is_empty() {
            req = req.header("X-API-Key", k);
        }
    }

    match req.send().await {
        Ok(res) => {
            let status_code = res.status();
            match res.json::<serde_json::Value>().await {
                Ok(json_val) => {
                    let axum_status = StatusCode::from_u16(status_code.as_u16())
                        .unwrap_or(StatusCode::OK);
                    (axum_status, Json(json_val)).into_response()
                }
                Err(e) => (
                    StatusCode::BAD_GATEWAY,
                    Json(serde_json::json!({
                        "error": format!("Phản hồi danh sách giọng không hợp lệ: {}", e)
                    })),
                )
                    .into_response(),
            }
        }
        Err(e) => (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(serde_json::json!({
                "error": format!("Không kết nối được CIT Voice Studio tại {}: {}", clean_base, e)
            })),
        )
            .into_response(),
    }
}

pub async fn get_tts(Query(params): Query<TtsParams>) -> impl IntoResponse {
    let text = match params.text {
        Some(ref t) if !t.trim().is_empty() => t.trim(),
        _ => {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({"error": "Text parameter is required"})),
            )
                .into_response()
        }
    };

    let category = match params.category {
        Some(ref c) if !c.trim().is_empty() => sanitize_category(c),
        _ => detect_category_from_text(text),
    };

    let voice_type = params.voice.unwrap_or_else(|| "edge-vi-female".to_string());
    let is_cit = voice_type.starts_with("cit:");
    let cit_voice_id = if is_cit {
        voice_type.trim_start_matches("cit:").trim().to_string()
    } else {
        String::new()
    };

    let voice_suffix = if is_cit {
        let mut vh = Md5::new();
        vh.update(cit_voice_id.as_bytes());
        let vh_hex = format!("{:x}", vh.finalize());
        format!("cit_{}_{}", slugify_identifier(&cit_voice_id), &vh_hex[..4])
    } else if voice_type.to_lowercase().contains("male") && !voice_type.to_lowercase().contains("female") {
        "nam".to_string()
    } else {
        "nu".to_string()
    };

    let raw_rate = params.rate.unwrap_or_else(|| "+0%".to_string());
    let raw_pitch = params.pitch.unwrap_or_else(|| "+0Hz".to_string());
    let cit_temp: f32 = params
        .temp
        .as_deref()
        .and_then(|t| t.trim().parse::<f32>().ok())
        .unwrap_or(0.8)
        .clamp(0.1, 1.5);

    let ssml_rate = if raw_rate.is_empty() || raw_rate == "+0%" || raw_rate == "1" || raw_rate == "1.0" {
        "+0%".to_string()
    } else if raw_rate.starts_with('+') || raw_rate.starts_with('-') {
        raw_rate.to_string()
    } else if let Ok(val) = raw_rate.parse::<f32>() {
        let pct = ((val - 1.0) * 100.0).round() as i32;
        if pct >= 0 { format!("+{}%", pct) } else { format!("{}%", pct) }
    } else {
        "+0%".to_string()
    };

    // For CIT Voice Studio, store temperature in the pitch slot of the cache key/filename
    let ssml_pitch = if is_cit {
        format!("temp_{:.2}", cit_temp)
    } else if raw_pitch.is_empty() || raw_pitch == "+0Hz" || raw_pitch == "0" {
        "+0Hz".to_string()
    } else if raw_pitch.starts_with('+') || raw_pitch.starts_with('-') {
        raw_pitch.to_string()
    } else {
        let p_val = raw_pitch.parse::<i32>().unwrap_or(0);
        if p_val >= 0 { format!("+{}Hz", p_val) } else { format!("{}Hz", p_val) }
    };

    // Slugify rate and pitch/temperature for filename
    let rate_slug = ssml_rate.replace('+', "p").replace('-', "m").replace('%', "pct");
    let pitch_slug = if is_cit {
        format!("t{}", (cit_temp * 100.0).round() as i32)
    } else {
        ssml_pitch.replace('+', "p").replace('-', "m").replace("Hz", "hz").replace("hz", "hz")
    };
    let is_default_params = ssml_rate == "+0%" && ssml_pitch == "+0Hz";

    let clean = remove_accents(text);
    let mut safe_slug = String::new();
    for c in clean.chars() {
        if c.is_alphanumeric() {
            safe_slug.push(c.to_ascii_lowercase());
        } else if !safe_slug.ends_with('_') {
            safe_slug.push('_');
        }
    }
    let safe_slug = safe_slug.trim_matches('_');
    let safe_slug = if safe_slug.is_empty() { "am_thanh" } else { safe_slug };
    let safe_slug = if safe_slug.len() > 40 { &safe_slug[..40] } else { safe_slug };

    let tts_dir = resolve_tts_dir();
    let speaker_folder = resolve_speaker_folder(is_cit, &cit_voice_id, &voice_type);
    let speaker_dir = tts_dir.join(&speaker_folder);
    let category_dir = speaker_dir.join(category);
    let _ = std::fs::create_dir_all(&category_dir);

    let base_dir = get_base_dir();
    let cache_dirs = [
        category_dir.clone(),
        speaker_dir.join("so_luong"),
        speaker_dir.join("alias"),
        speaker_dir.join("so_tien"),
        speaker_dir.join("he_thong"),
        speaker_dir.clone(),
        // Legacy fallback dirs
        tts_dir.join(category),
        tts_dir.clone(),
        base_dir.join("tts").join(&speaker_folder).join(category),
        base_dir.join("tts"),
        base_dir.join("resources").join("tts_cache").join(&speaker_folder).join(category),
        base_dir.join("resources").join("tts_cache"),
        base_dir.join("_up_").join("tts_cache").join(&speaker_folder).join(category),
        base_dir.join("_up_").join("tts_cache"),
    ];

    let mut found_path: Option<PathBuf> = None;

    // Hasher with full text (including Vietnamese tones/diacritics), voice, rate, pitch
    let mut hasher = Md5::new();
    hasher.update(format!("{}_{}_{}_{}", text, voice_suffix, ssml_rate, ssml_pitch).as_bytes());
    let hash_primary = format!("{:x}", hasher.finalize());
    let text_hash = &hash_primary[..6];
    let hash_tts = format!("tts_{}_{}_{}_{}.mp3", hash_primary, voice_suffix, rate_slug, pitch_slug);

    // Collision-free unique filename with text hash to distinguish words like 'tám' vs 'tấm'
    let unique_human_name = format!("{}_{}_{}_{}_{}.mp3", safe_slug, text_hash, voice_suffix, rate_slug, pitch_slug);
    let legacy_human_name = format!("{}_{}_{}_{}.mp3", safe_slug, voice_suffix, rate_slug, pitch_slug);

    // 1. Stage 1: Exact hashed candidates (guaranteed collision-free across any cache dir)
    let exact_candidates = [
        unique_human_name.clone(),
        hash_tts.clone(),
    ];

    for dir in &cache_dirs {
        for cand in &exact_candidates {
            let p = dir.join(cand);
            if p.exists() && std::fs::metadata(&p).map(|m| m.len() >= 100).unwrap_or(false) {
                found_path = Some(p);
                break;
            }
        }
        if found_path.is_some() {
            break;
        }
    }

    // 2. Stage 2: Legacy backward compatibility
    if found_path.is_none() {
        let mut default_hasher = Md5::new();
        default_hasher.update(format!("{}_{}", text, voice_suffix).as_bytes());
        let legacy_hash = format!("{:x}", default_hasher.finalize());
        let legacy_hash_cand = format!("tts_{}_{}.mp3", legacy_hash, voice_suffix);

        // Safe across dirs because legacy_hash is an MD5 of the exact accented text
        for dir in &cache_dirs {
            let p = dir.join(&legacy_hash_cand);
            if p.exists() && std::fs::metadata(&p).map(|m| m.len() >= 100).unwrap_or(false) {
                found_path = Some(p);
                break;
            }
        }

        // Un-hashed candidates: ONLY check within category_dir, and NEVER check for sensitive homonyms like 'tam'
        if found_path.is_none() && safe_slug != "tam" {
            let unhashed_cands = [
                legacy_human_name,
                format!("{}_{}.mp3", safe_slug, voice_suffix),
                format!("{}.mp3", safe_slug),
            ];
            for cand in &unhashed_cands {
                let p = category_dir.join(cand);
                if p.exists() && std::fs::metadata(&p).map(|m| m.len() >= 100).unwrap_or(false) {
                    found_path = Some(p);
                    break;
                }
            }
        }
    }

    if let Some(path) = found_path {
        match tokio::fs::read(&path).await {
            Ok(bytes) => {
                let content_type = if bytes.starts_with(b"RIFF") {
                    "audio/wav"
                } else {
                    "audio/mpeg"
                };
                let mut headers = HeaderMap::new();
                headers.insert(header::CONTENT_TYPE, content_type.parse().unwrap());
                headers.insert(header::CACHE_CONTROL, "public, max-age=86400".parse().unwrap());
                headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*".parse().unwrap());
                if is_cit {
                    headers.insert("X-AI-Generated", "true".parse().unwrap());
                }
                return (StatusCode::OK, headers, bytes).into_response();
            }
            Err(e) => {
                tracing::error!("Failed to read TTS audio cache file: {:?}", e);
            }
        }
    }

    let target_file = category_dir.join(&unique_human_name);

    if is_cit {
        let cit_base_url = params
            .cit_url
            .unwrap_or_else(|| "http://127.0.0.1:8001".to_string());
        let speed_val = parse_rate_to_speed(&raw_rate);
        match fetch_cit_voice_studio_tts(
            text,
            &cit_voice_id,
            speed_val,
            cit_temp,
            &cit_base_url,
            params.cit_key.as_deref(),
        )
        .await
        {
            Ok(bytes) if bytes.len() >= 100 => {
                tracing::info!(
                    "CIT Voice Studio synthesized successfully for voice: {}",
                    cit_voice_id
                );
                let _ = tokio::fs::write(&target_file, &bytes).await;
                let content_type = if bytes.starts_with(b"RIFF") {
                    "audio/wav"
                } else {
                    "audio/mpeg"
                };
                let mut headers = HeaderMap::new();
                headers.insert(header::CONTENT_TYPE, content_type.parse().unwrap());
                headers.insert(header::CACHE_CONTROL, "public, max-age=86400".parse().unwrap());
                headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*".parse().unwrap());
                headers.insert("X-AI-Generated", "true".parse().unwrap());
                return (StatusCode::OK, headers, bytes).into_response();
            }
            Ok(_) => {
                tracing::warn!(
                    "CIT Voice Studio returned empty or too short data for voice: {}",
                    cit_voice_id
                );
            }
            Err(e) => {
                tracing::error!(
                    "Failed to fetch CIT Voice Studio TTS for voice {}: {:?}",
                    cit_voice_id,
                    e
                );
                return (
                    StatusCode::BAD_GATEWAY,
                    Json(serde_json::json!({
                        "error": format!("Không thể tạo giọng CIT Voice Studio ({}): {}", cit_voice_id, e)
                    })),
                )
                    .into_response();
            }
        }

        return (
            StatusCode::BAD_GATEWAY,
            Json(serde_json::json!({"error": "Failed to synthesize CIT Voice Studio audio"})),
        )
            .into_response();
    }

    let edge_voice = if voice_suffix == "nam" {
        "vi-VN-NamMinhNeural"
    } else {
        "vi-VN-HoaiMyNeural"
    };

    // Native Microsoft Edge-TTS via WebSocket in Rust (HoaiMy & NamMinh Neural AI)
    match fetch_edge_tts_rust(text, edge_voice, &ssml_rate, &ssml_pitch).await {
        Ok(bytes) if bytes.len() >= 100 => {
            tracing::info!("Edge TTS synthesized successfully for voice: {}", edge_voice);
            let _ = tokio::fs::write(&target_file, &bytes).await;
            let mut headers = HeaderMap::new();
            headers.insert(header::CONTENT_TYPE, "audio/mpeg".parse().unwrap());
            headers.insert(header::CACHE_CONTROL, "public, max-age=86400".parse().unwrap());
            headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*".parse().unwrap());
            return (StatusCode::OK, headers, bytes).into_response();
        }
        Ok(_) => {
            tracing::warn!("Edge TTS returned empty or too short data for voice: {}", edge_voice);
        }
        Err(e) => {
            tracing::error!("Failed to fetch Edge TTS for voice {}: {:?}", edge_voice, e);
        }
    }

    (
        StatusCode::INTERNAL_SERVER_ERROR,
        Json(serde_json::json!({"error": "Failed to synthesize Edge TTS audio"})),
    )
        .into_response()
}

pub async fn clear_tts_cache() -> impl IntoResponse {
    let tts_dir = resolve_tts_dir();
    let mut deleted_count = 0;

    fn remove_mp3s_recursive(dir: &Path, count: &mut usize) {
        if let Ok(entries) = std::fs::read_dir(dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_dir() {
                    remove_mp3s_recursive(&path, count);
                } else if path.is_file() {
                    if let Some(ext) = path.extension() {
                        if (ext == "mp3" || ext == "wav") && std::fs::remove_file(&path).is_ok() {
                            *count += 1;
                        }
                    }
                }
            }
        }
    }

    remove_mp3s_recursive(&tts_dir, &mut deleted_count);
    tracing::info!("Cleared TTS cache: deleted {} mp3 files across subfolders", deleted_count);
    (
        StatusCode::OK,
        Json(serde_json::json!({
            "message": format!("Đã xóa {} file bộ nhớ đệm âm thanh", deleted_count),
            "deleted_count": deleted_count
        })),
    )
}

#[derive(Debug, Deserialize)]
pub struct PrecacheBatchItem {
    pub text: String,
    pub category: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct PrecacheBatchRequest {
    pub items: Vec<PrecacheBatchItem>,
    pub voice: Option<String>,
    pub rate: Option<String>,
    pub pitch: Option<String>,
    pub concurrency: Option<usize>,
}

/// High-speed parallel Edge-TTS precaching directly from Rust (bypasses browser's 6-connection HTTP/1.1 limit).
pub async fn precache_tts_batch(
    Json(payload): Json<PrecacheBatchRequest>,
) -> impl IntoResponse {
    use std::sync::{
        atomic::{AtomicUsize, Ordering},
        Arc,
    };

    let voice_type = payload.voice.unwrap_or_else(|| "edge-vi-female".to_string());
    if voice_type.starts_with("cit:") {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({"error": "Batch precache only supports Edge-TTS voices"})),
        )
            .into_response();
    }

    let is_male = voice_type.to_lowercase().contains("male") && !voice_type.to_lowercase().contains("female");
    let voice_suffix = if is_male { "nam".to_string() } else { "nu".to_string() };
    let edge_voice = if is_male {
        "vi-VN-NamMinhNeural".to_string()
    } else {
        "vi-VN-HoaiMyNeural".to_string()
    };

    let raw_rate = payload.rate.unwrap_or_else(|| "+0%".to_string());
    let raw_pitch = payload.pitch.unwrap_or_else(|| "+0Hz".to_string());

    let ssml_rate = if raw_rate.is_empty() || raw_rate == "+0%" || raw_rate == "1" || raw_rate == "1.0" {
        "+0%".to_string()
    } else if raw_rate.starts_with('+') || raw_rate.starts_with('-') {
        raw_rate.clone()
    } else if let Ok(val) = raw_rate.parse::<f32>() {
        let pct = ((val - 1.0) * 100.0).round() as i32;
        if pct >= 0 { format!("+{}%", pct) } else { format!("{}%", pct) }
    } else {
        "+0%".to_string()
    };

    let ssml_pitch = if raw_pitch.is_empty() || raw_pitch == "+0Hz" || raw_pitch == "0" {
        "+0Hz".to_string()
    } else if raw_pitch.starts_with('+') || raw_pitch.starts_with('-') {
        raw_pitch.clone()
    } else {
        let p_val = raw_pitch.parse::<i32>().unwrap_or(0);
        if p_val >= 0 { format!("+{}Hz", p_val) } else { format!("{}Hz", p_val) }
    };

    let rate_slug = ssml_rate.replace('+', "p").replace('-', "m").replace('%', "pct");
    let pitch_slug = ssml_pitch.replace('+', "p").replace('-', "m").replace("Hz", "hz").replace("hz", "hz");

    let tts_dir = resolve_tts_dir();
    let speaker_folder = resolve_speaker_folder(false, "", &voice_type);
    let speaker_dir = tts_dir.join(&speaker_folder);
    for sub in ["so_luong", "alias", "so_tien", "he_thong"] {
        let _ = std::fs::create_dir_all(speaker_dir.join(sub));
    }

    let concurrency = payload.concurrency.unwrap_or(16).clamp(4, 24);
    let semaphore = Arc::new(tokio::sync::Semaphore::new(concurrency));
    let cached_count = Arc::new(AtomicUsize::new(0));
    let downloaded_count = Arc::new(AtomicUsize::new(0));
    let failed_count = Arc::new(AtomicUsize::new(0));
    let total = payload.items.len();

    let mut handles = Vec::with_capacity(total);
    for item in payload.items {
        let text = item.text.trim().to_string();
        if text.is_empty() {
            continue;
        }
        let category = match item.category {
            Some(ref c) if !c.trim().is_empty() => sanitize_category(c),
            _ => detect_category_from_text(&text),
        };

        let clean = remove_accents(&text);
        let mut safe_slug = String::new();
        for c in clean.chars() {
            if c.is_alphanumeric() {
                safe_slug.push(c.to_ascii_lowercase());
            } else if !safe_slug.ends_with('_') {
                safe_slug.push('_');
            }
        }
        let safe_slug = safe_slug.trim_matches('_');
        let safe_slug = if safe_slug.is_empty() { "am_thanh" } else { safe_slug };
        let safe_slug = if safe_slug.len() > 40 { &safe_slug[..40] } else { safe_slug };

        let mut hasher = Md5::new();
        hasher.update(format!("{}_{}_{}_{}", text, voice_suffix, ssml_rate, ssml_pitch).as_bytes());
        let hash_primary = format!("{:x}", hasher.finalize());
        let text_hash = &hash_primary[..6];
        let unique_human_name = format!("{}_{}_{}_{}_{}.mp3", safe_slug, text_hash, voice_suffix, rate_slug, pitch_slug);
        let hash_tts = format!("tts_{}_{}_{}_{}.mp3", hash_primary, voice_suffix, rate_slug, pitch_slug);

        let category_dir = speaker_dir.join(category);
        let check_dirs = [
            category_dir.clone(),
            speaker_dir.join("so_tien"),
            speaker_dir.join("so_luong"),
            speaker_dir.join("alias"),
            speaker_dir.join("he_thong"),
        ];

        let mut already_exists = false;
        for d in &check_dirs {
            let p1 = d.join(&unique_human_name);
            let p2 = d.join(&hash_tts);
            if (p1.exists() && std::fs::metadata(&p1).map(|m| m.len() >= 100).unwrap_or(false))
                || (p2.exists() && std::fs::metadata(&p2).map(|m| m.len() >= 100).unwrap_or(false))
            {
                already_exists = true;
                break;
            }
        }

        if already_exists {
            cached_count.fetch_add(1, Ordering::Relaxed);
            continue;
        }

        let target_file = category_dir.join(&unique_human_name);
        let sem = semaphore.clone();
        let edge_voice_c = edge_voice.clone();
        let ssml_rate_c = ssml_rate.clone();
        let ssml_pitch_c = ssml_pitch.clone();
        let downloaded_c = downloaded_count.clone();
        let failed_c = failed_count.clone();

        handles.push(tokio::spawn(async move {
            let backoffs = [350u64, 900u64, 2000u64];
            let mut result: anyhow::Result<Vec<u8>> = Err(anyhow::anyhow!("not started"));

            for attempt in 0..=backoffs.len() {
                if attempt > 0 {
                    tokio::time::sleep(std::time::Duration::from_millis(backoffs[attempt - 1])).await;
                }
                let _permit = match sem.acquire().await {
                    Ok(p) => p,
                    Err(_) => {
                        failed_c.fetch_add(1, Ordering::Relaxed);
                        return;
                    }
                };
                result = fetch_edge_tts_rust(&text, &edge_voice_c, &ssml_rate_c, &ssml_pitch_c).await;
                drop(_permit);
                if result.as_ref().map(|b| b.len() >= 100).unwrap_or(false) {
                    break;
                }
            }

            match result {
                Ok(bytes) if bytes.len() >= 100 => {
                    if tokio::fs::write(&target_file, &bytes).await.is_ok() {
                        downloaded_c.fetch_add(1, Ordering::Relaxed);
                    } else {
                        failed_c.fetch_add(1, Ordering::Relaxed);
                    }
                }
                _ => {
                    failed_c.fetch_add(1, Ordering::Relaxed);
                }
            }
        }));
    }

    futures_util::future::join_all(handles).await;

    (
        StatusCode::OK,
        Json(serde_json::json!({
            "total": total,
            "cached": cached_count.load(Ordering::Relaxed),
            "downloaded": downloaded_count.load(Ordering::Relaxed),
            "failed": failed_count.load(Ordering::Relaxed),
        })),
    )
        .into_response()
}
