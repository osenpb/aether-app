//! The bridge with the interface. No file logic lives here: see `vault`.

use std::{
    fs,
    path::PathBuf,
    sync::{Mutex, PoisonError},
};

use tauri::{
    AppHandle, Manager, State,
    ipc::{InvokeBody, Request, Response},
};

use crate::vault::{Entries, Error, Result, Vault};

/// The vault on screen.
#[derive(Default)]
pub struct Current(Mutex<Option<Vault>>);

impl Current {
    fn get(&self) -> Option<Vault> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner).clone()
    }

    fn set(&self, vault: Vault) {
        *self.0.lock().unwrap_or_else(PoisonError::into_inner) = Some(vault);
    }

    fn vault(&self) -> Result<Vault> {
        self.get().ok_or(Error::NoVault)
    }
}

#[derive(serde::Serialize)]
pub struct Opened {
    root: String,
    #[serde(flatten)]
    entries: Entries,
}

/// Where the last chosen vault is remembered.
fn memory_file(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join("ultimo-vault.txt"))
}

fn remember(app: &AppHandle, vault: &Vault) -> Result<()> {
    let Some(file) = memory_file(app) else {
        return Ok(());
    };
    if let Some(dir) = file.parent() {
        fs::create_dir_all(dir)?;
    }
    fs::write(file, vault.root().to_string_lossy().as_bytes())?;
    Ok(())
}

/// Opens `path`; else keeps the open vault; else the folder given as argument;
/// else the last one chosen. Only a chosen folder is remembered.
#[tauri::command]
pub fn open_vault(app: AppHandle, current: State<Current>, path: Option<PathBuf>) -> Result<Option<Opened>> {
    let chosen = path.is_some();
    let vault = path
        .map(Vault::new)
        .or_else(|| current.get())
        .or_else(|| std::env::args_os().nth(1).map(|arg| Vault::new(arg.into())))
        .or_else(|| {
            fs::read_to_string(memory_file(&app)?)
                .ok()
                .map(|saved| Vault::new(saved.into()))
        });
    let Some(vault) = vault else { return Ok(None) };

    let entries = vault.list()?;
    if chosen {
        remember(&app, &vault)?;
    }
    let root = vault.root().to_string_lossy().into_owned();
    current.set(vault);
    Ok(Some(Opened { root, entries }))
}

#[tauri::command]
pub fn read_note(current: State<Current>, path: String) -> Result<String> {
    current.vault()?.read(&path)
}

#[tauri::command]
pub fn save_note(current: State<Current>, path: String, text: String, base: String) -> Result<String> {
    current.vault()?.save(&path, &text, &base)
}

#[tauri::command(async)]
pub fn search_notes(current: State<Current>, query: String) -> Result<Vec<String>> {
    current.vault()?.search(&query)
}

#[tauri::command(async)]
pub fn notes_containing(current: State<Current>, needle: String) -> Result<Vec<String>> {
    current.vault()?.containing(&needle)
}

#[tauri::command]
pub fn create_note(current: State<Current>, path: String) -> Result<()> {
    current.vault()?.create_note(&path)
}

#[tauri::command]
pub fn create_folder(current: State<Current>, path: String) -> Result<()> {
    current.vault()?.create_folder(&path)
}

#[tauri::command]
pub fn rename_entry(current: State<Current>, from: String, to: String) -> Result<()> {
    current.vault()?.rename(&from, &to)
}

#[tauri::command(async)]
pub fn delete_entry(current: State<Current>, path: String) -> Result<()> {
    current.vault()?.delete(&path)
}

#[tauri::command(async)]
pub fn read_asset(current: State<Current>, path: String) -> Result<Response> {
    current.vault()?.read_bytes(&path).map(Response::new)
}

/// The file travels as the raw body; its path, which may not be ASCII, as hex in a header.
#[tauri::command]
pub fn add_asset(current: State<Current>, request: Request) -> Result<()> {
    let path = request
        .headers()
        .get("path")
        .and_then(|value| from_hex(value.to_str().ok()?))
        .ok_or_else(|| Error::InvalidPath(String::new()))?;
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(Error::InvalidPath(path));
    };
    current.vault()?.add_asset(&path, bytes)
}

fn from_hex(hex: &str) -> Option<String> {
    let bytes = (0..hex.len())
        .step_by(2)
        .map(|at| u8::from_str_radix(hex.get(at..at + 2)?, 16).ok())
        .collect::<Option<Vec<_>>>()?;
    String::from_utf8(bytes).ok()
}

#[tauri::command]
pub fn read_settings(current: State<Current>) -> Result<Option<String>> {
    current.vault()?.read_settings()
}

#[tauri::command]
pub fn write_settings(current: State<Current>, text: String) -> Result<()> {
    current.vault()?.write_settings(&text)
}
