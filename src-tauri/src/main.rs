#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod vault;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(commands::Current::default())
        .invoke_handler(tauri::generate_handler![
            commands::open_vault,
            commands::read_note,
            commands::save_note,
            commands::search_notes,
            commands::notes_containing,
            commands::create_note,
            commands::create_folder,
            commands::rename_entry,
            commands::delete_entry,
            commands::read_asset,
            commands::add_asset,
            commands::read_settings,
            commands::write_settings,
        ])
        .run(tauri::generate_context!())
        .expect("error al arrancar");
}
