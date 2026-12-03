#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod ai;

use memobot_core::{CoreError, Page, PageCover, Store};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

struct AppState(Mutex<Store>);
struct CaptureShortcut(Mutex<Option<String>>);

#[tauri::command]
fn quick_capture(content: String, state: tauri::State<'_, AppState>) -> Result<Page, String> {
    state
        .0
        .lock()
        .unwrap()
        .quick_capture(&content)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn set_capture_shortcut(
    shortcut: String,
    enabled: bool,
    app: AppHandle,
    current: tauri::State<'_, CaptureShortcut>,
) -> Result<(), String> {
    let mut current = current.0.lock().unwrap();
    if current.as_deref() == Some(shortcut.as_str()) && enabled {
        return Ok(());
    }
    if !enabled {
        if let Some(previous) = current.as_deref() {
            app.global_shortcut()
                .unregister(previous)
                .map_err(|error| error.to_string())?;
        }
        *current = None;
        return Ok(());
    }
    app.global_shortcut()
        .register(shortcut.as_str())
        .map_err(|error| error.to_string())?;
    if let Some(previous) = current.replace(shortcut) {
        let _ = app.global_shortcut().unregister(previous.as_str());
    }
    Ok(())
}

fn open_capture(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("capture") {
        let _ = window.show();
        let _ = window.set_focus();
        let _ = window.emit("memobot:quick-capture", ());
        return;
    }
    let _ = WebviewWindowBuilder::new(
        app,
        "capture",
        WebviewUrl::App("index.html?capture=1".into()),
    )
    .title("Captura rápida")
    .inner_size(480.0, 330.0)
    .resizable(false)
    .always_on_top(true)
    .skip_taskbar(true)
    .center()
    .build();
}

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
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        open_capture(app);
                    }
                })
                .build(),
        )
        .setup(|app| {
            app.manage(ai::ChatClient::default());
            app.manage(CaptureShortcut(Mutex::new(None)));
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
            quick_capture,
            set_capture_shortcut,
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
