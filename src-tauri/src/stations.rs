use serde::{Deserialize, Serialize};

const RADIO_DIRECTORY: &str = include_str!("../../src/radio-directory.json");

#[derive(Deserialize)]
struct Directory {
    mirrors: Vec<String>,
    search: String,
}

#[derive(Deserialize, Serialize)]
pub struct RadioStation {
    stationuuid: String,
    name: String,
    url_resolved: String,
    #[serde(default)]
    hls: u8,
}

#[tauri::command]
pub async fn search_lofi_stations() -> Result<Vec<RadioStation>, String> {
    let directory: Directory =
        serde_json::from_str(RADIO_DIRECTORY).map_err(|error| error.to_string())?;
    let roots = rustls::RootCertStore::from_iter(webpki_roots::TLS_SERVER_ROOTS.iter().cloned());
    let provider = std::sync::Arc::new(rustls::crypto::aws_lc_rs::default_provider());
    let tls = rustls::ClientConfig::builder_with_provider(provider)
        .with_safe_default_protocol_versions()
        .map_err(|error| error.to_string())?
        .with_root_certificates(roots)
        .with_no_client_auth();
    let client = reqwest::Client::builder()
        .tls_backend_preconfigured(tls)
        .user_agent(concat!("TapeFM/", env!("CARGO_PKG_VERSION")))
        .timeout(std::time::Duration::from_secs(5))
        .build()
        .map_err(|error| error.to_string())?;

    for mirror in directory.mirrors {
        let url = format!("{mirror}{}", directory.search);
        match fetch_directory(&client, &url).await {
            Ok(stations) if !stations.is_empty() => return Ok(stations),
            _ => continue,
        }
    }

    Err("Could not load stations from Radio Browser".into())
}

async fn fetch_directory(
    client: &reqwest::Client,
    url: &str,
) -> reqwest::Result<Vec<RadioStation>> {
    client
        .get(url)
        .send()
        .await?
        .error_for_status()?
        .json()
        .await
}
