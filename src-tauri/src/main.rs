#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod vault;

use std::{fs, path::PathBuf, sync::Mutex};
use tauri::{Manager, State};

#[derive(Default)]
struct Current(Mutex<Option<PathBuf>>);

#[derive(serde::Serialize)]
struct Opened {
    root: String,
    notes: Vec<String>,
}

fn root(current: &State<Current>) -> Result<PathBuf, String> {
    current.0.lock().unwrap().clone().ok_or_else(|| "no hay vault abierto".into())
}

fn last_vault_file(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    Ok(dir.join("ultimo-vault.txt"))
}

/// Opens `path`, or else the folder given as argument, or else the last one chosen.
/// Only a chosen folder is remembered.
#[tauri::command]
fn open_vault(app: tauri::AppHandle, current: State<Current>, path: Option<String>) -> Result<Option<Opened>, String> {
    let chosen = path.is_some();
    let open = current.0.lock().unwrap().clone();
    let Some(folder) = path
        .map(PathBuf::from)
        .or(open)
        .or_else(|| std::env::args_os().nth(1).map(PathBuf::from))
        .or_else(|| fs::read_to_string(last_vault_file(&app).ok()?).ok().map(PathBuf::from))
    else {
        return Ok(None);
    };
    let notes = vault::list(&folder)?;
    let root = folder.to_string_lossy().into_owned();
    if chosen {
        let file = last_vault_file(&app)?;
        if let Some(dir) = file.parent() {
            fs::create_dir_all(dir).map_err(|e| e.to_string())?;
        }
        fs::write(file, &root).map_err(|e| e.to_string())?;
    }
    *current.0.lock().unwrap() = Some(folder);
    Ok(Some(Opened { root, notes }))
}

#[tauri::command]
fn read_note(current: State<Current>, path: String) -> Result<String, String> {
    vault::read(&root(&current)?, &path)
}

#[tauri::command]
fn save_note(current: State<Current>, path: String, text: String, base: String) -> Result<String, String> {
    vault::save(&root(&current)?, &path, &text, &base)
}

#[tauri::command(async)]
fn search_notes(current: State<Current>, query: String) -> Result<Vec<String>, String> {
    vault::search(&root(&current)?, &query)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(Current::default())
        .invoke_handler(tauri::generate_handler![open_vault, read_note, save_note, search_notes])
        .run(tauri::generate_context!())
        .expect("error al arrancar");
}
