//! Storage for the main window's saved size and position.
//!
//! The frontend decides what to save (it knows about mini player mode); this
//! just keeps it in a file. It used to live in localStorage, but WebView2
//! writes that to disk lazily, so a resize just before quitting could be lost.

use std::path::PathBuf;
use tauri::{AppHandle, Manager};

const FILE_NAME: &str = "window-state.json";
/// The state is a handful of numbers; anything bigger isn't ours.
const MAX_LEN: usize = 1024;

fn state_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_config_dir()
        .map_err(|e| e.to_string())?
        .join(FILE_NAME))
}

#[tauri::command]
pub fn load_window_state(app: AppHandle) -> Option<String> {
    let path = state_path(&app).ok()?;
    std::fs::read_to_string(path)
        .ok()
        .filter(|s| s.len() <= MAX_LEN)
}

#[tauri::command]
pub fn save_window_state(app: AppHandle, state: String) -> Result<(), String> {
    if state.len() > MAX_LEN {
        return Err("window state too large".into());
    }
    let path = state_path(&app)?;
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    // Write then rename, so quitting mid-write can't leave a half-written file
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, state).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, &path).map_err(|e| e.to_string())
}
