#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod ai;

use memobot_core::{Page, Store};
use std::sync::Mutex;
use tauri::Manager;

struct AppState(Mutex<Store>);

#[tauri::command]
fn list_pages(state: tauri::State<'_, AppState>) -> Result<Vec<Page>, String> {
    state
        .0
        .lock()
        .unwrap()
        .list_pages()
        .map_err(|e| e.to_string())
}
#[tauri::command]
fn get_page(id: String, state: tauri::State<'_, AppState>) -> Result<Page, String> {
    state
        .0
        .lock()
        .unwrap()
        .get_page(&id)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn sync_notes(
    known_version: Option<i64>,
    state: tauri::State<'_, AppState>,
) -> Result<NotesSnapshot, String> {
    let store = state.0.lock().unwrap();
    let version = store.data_version().map_err(|error| error.to_string())?;
    let pages = if known_version == Some(version) {
        None
    } else {
        Some(store.list_pages().map_err(|error| error.to_string())?)
    };
    Ok(NotesSnapshot { version, pages })
}

#[derive(serde::Serialize)]
struct NotesSnapshot {
    version: i64,
    pages: Option<Vec<Page>>,
}
#[tauri::command]
fn create_page(
    title: String,
    parent_id: Option<String>,
    state: tauri::State<'_, AppState>,
) -> Result<Page, String> {
    state
        .0
        .lock()
        .unwrap()
        .create_page(&title, parent_id.as_deref(), "")
        .map_err(|e| e.to_string())
}
#[tauri::command]
fn update_page(
    id: String,
    title: String,
    content: String,
    parent_id: Option<String>,
    state: tauri::State<'_, AppState>,
) -> Result<Page, String> {
    state
        .0
        .lock()
        .unwrap()
        .update_page(
            &id,
            Some(&title),
            Some(&content),
            Some(parent_id.as_deref()),
        )
        .map_err(|e| e.to_string())
}
#[tauri::command]
fn delete_page(id: String, state: tauri::State<'_, AppState>) -> Result<(), String> {
    state
        .0
        .lock()
        .unwrap()
        .delete_page(&id)
        .map_err(|e| e.to_string())
}
#[tauri::command]
fn search_pages(query: String, state: tauri::State<'_, AppState>) -> Result<Vec<Page>, String> {
    state
        .0
        .lock()
        .unwrap()
        .search_pages(&query)
        .map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            app.manage(ai::ChatClient::default());
            let path = std::env::var_os("MEMOBOT_DB_PATH")
                .map(std::path::PathBuf::from)
                .unwrap_or_else(|| {
                    #[cfg(target_os = "macos")]
                    {
                        app.path()
                            .home_dir()
                            .expect("home directory")
                            .join("Library/Application Support/Memobot/memobot.db")
                    }
                    #[cfg(not(target_os = "macos"))]
                    {
                        app.path()
                            .app_data_dir()
                            .expect("application data directory")
                            .join("memobot.db")
                    }
                });
            let store = Store::open(path).expect("open local notes database");
            app.manage(AppState(Mutex::new(store)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_pages,
            get_page,
            sync_notes,
            create_page,
            update_page,
            delete_page,
            search_pages,
            ai::ai_key_available,
            ai::ai_key_saved,
            ai::save_ai_key,
            ai::remove_ai_key,
            ai::ai_provider_status,
            ai::ai_chat,
            ai::ai_test
        ])
        .run(tauri::generate_context!())
        .expect("error while running Memobot");
}
