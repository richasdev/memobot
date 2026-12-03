#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod ai;

use memobot_core::{CoreError, Page, PageCover, Store};
use std::sync::Mutex;
use tauri::Manager;

struct AppState(Mutex<Store>);

fn cover_error(error: CoreError) -> String {
    match error {
        CoreError::InvalidCover => "Imagem ou posição de capa inválida.".into(),
        CoreError::NotFound => "A página não existe mais.".into(),
        _ => "Não foi possível acessar a capa no banco local.".into(),
    }
}

#[tauri::command]
fn get_page_cover(
    id: String,
    legacy_cover: Option<PageCover>,
    state: tauri::State<'_, AppState>,
) -> Result<Option<PageCover>, String> {
    state
        .0
        .lock()
        .unwrap()
        .page_cover(&id, legacy_cover.as_ref())
        .map_err(cover_error)
}

#[tauri::command]
fn set_page_cover(
    id: String,
    cover: Option<PageCover>,
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    state
        .0
        .lock()
        .unwrap()
        .set_page_cover(&id, cover.as_ref())
        .map_err(cover_error)
}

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
    content: Option<String>,
    state: tauri::State<'_, AppState>,
) -> Result<Page, String> {
    state
        .0
        .lock()
        .unwrap()
        .create_page(
            &title,
            parent_id.as_deref(),
            content.as_deref().unwrap_or(""),
        )
        .map_err(|e| e.to_string())
}
#[tauri::command]
fn import_page(
    id: String,
    title: String,
    parent_id: Option<String>,
    content: String,
    state: tauri::State<'_, AppState>,
) -> Result<Page, String> {
    state
        .0
        .lock()
        .unwrap()
        .import_page(&id, &title, parent_id.as_deref(), &content)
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
fn set_page_favorite(
    id: String,
    favorite: bool,
    state: tauri::State<'_, AppState>,
) -> Result<Page, String> {
    state
        .0
        .lock()
        .unwrap()
        .set_page_favorite(&id, favorite)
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
fn list_trash(state: tauri::State<'_, AppState>) -> Result<Vec<Page>, String> {
    state
        .0
        .lock()
        .unwrap()
        .list_trash()
        .map_err(|e| e.to_string())
}
#[tauri::command]
fn restore_page(id: String, state: tauri::State<'_, AppState>) -> Result<(), String> {
    state
        .0
        .lock()
        .unwrap()
        .restore_page(&id)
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
            get_page_cover,
            set_page_cover,
            sync_notes,
            create_page,
            import_page,
            update_page,
            set_page_favorite,
            delete_page,
            list_trash,
            restore_page,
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
