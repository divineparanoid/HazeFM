mod stations;

use tauri_plugin_opener::OpenerExt;

#[tauri::command]
fn open_github(app: tauri::AppHandle) -> Result<(), String> {
    app.opener()
        .open_url("https://github.com/divineparanoid", None::<&str>)
        .map_err(|error| error.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            stations::search_lofi_stations,
            open_github
        ])
        .run(tauri::generate_context!())
        .expect("failed to start TapeFM");
}
