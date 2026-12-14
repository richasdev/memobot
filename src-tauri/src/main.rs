#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod ai;

use memobot_core::{BackupPage, CoreError, HistoryStatus, Page, PageCover, PageVersion, Store};
use serde::Serialize;
use std::{
    collections::HashMap,
    path::PathBuf,
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

struct AppState(Mutex<Store>);
struct CaptureShortcut(Mutex<Option<String>>);
struct BackupSessions(Mutex<HashMap<String, PathBuf>>);

#[derive(Serialize)]
struct BackupDraft {
    id: String,
    created_at: u128,
    pages: Vec<BackupPage>,
}

#[derive(Serialize, serde::Deserialize)]
struct BackupManifest {
    app: String,
    format: u8,
    created_at: u128,
    completed: bool,
    page_count: usize,
}

#[tauri::command]
fn begin_backup(
    folder: String,
    state: tauri::State<'_, AppState>,
    sessions: tauri::State<'_, BackupSessions>,
) -> Result<BackupDraft, String> {
    let root = PathBuf::from(folder)
        .canonicalize()
        .map_err(|error| error.to_string())?;
    if !root.is_dir() {
        return Err("Escolha uma pasta existente para os backups.".into());
    }
    let created_at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_millis();
    let mut directory = root.join(format!("memobot-backup-{created_at}"));
    let mut suffix = 1_u32;
    while directory.exists() {
        directory = root.join(format!("memobot-backup-{created_at}-{suffix}"));
        suffix += 1;
    }
    std::fs::create_dir(&directory).map_err(|error| error.to_string())?;
    let pages = match state
        .0
        .lock()
        .unwrap()
        .backup_to(directory.join("memobot.db"))
    {
        Ok(pages) => pages,
        Err(error) => return Err(error.to_string()),
    };
    let manifest = BackupManifest {
        app: "dev.uemura.memobot".into(),
        format: 1,
        created_at,
        completed: false,
        page_count: pages.len(),
    };
    std::fs::write(
        directory.join("manifest.json"),
        serde_json::to_vec_pretty(&manifest).map_err(|error| error.to_string())?,
    )
    .map_err(|error| error.to_string())?;
    let id = uuid::Uuid::new_v4().to_string();
    sessions.0.lock().unwrap().insert(id.clone(), directory);
    Ok(BackupDraft {
        id,
        created_at,
        pages,
    })
}

#[tauri::command]
fn finish_backup(
    id: String,
    markdown: String,
    retention: usize,
    sessions: tauri::State<'_, BackupSessions>,
) -> Result<String, String> {
    let directory = sessions
        .0
        .lock()
        .unwrap()
        .get(&id)
        .cloned()
        .ok_or_else(|| "A sessão de backup expirou.".to_string())?;
    let mut export = std::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(directory.join("memobot-export.md"))
        .map_err(|error| error.to_string())?;
    std::io::Write::write_all(&mut export, markdown.as_bytes())
        .map_err(|error| error.to_string())?;
    let mut manifest: BackupManifest = serde_json::from_slice(
        &std::fs::read(directory.join("manifest.json")).map_err(|error| error.to_string())?,
    )
    .map_err(|error| error.to_string())?;
    manifest.completed = true;
    std::fs::write(
        directory.join("manifest.json"),
        serde_json::to_vec_pretty(&manifest).map_err(|error| error.to_string())?,
    )
    .map_err(|error| error.to_string())?;
    let parent = directory
        .parent()
        .ok_or_else(|| "Pasta de backup inválida.".to_string())?;
    if retention > 0 {
        let mut backups = std::fs::read_dir(parent)
            .map_err(|error| error.to_string())?
            .filter_map(Result::ok)
            .filter_map(|entry| {
                if !entry.file_type().ok()?.is_dir()
                    || !entry
                        .file_name()
                        .to_string_lossy()
                        .starts_with("memobot-backup-")
                {
                    return None;
                }
                let manifest: BackupManifest = serde_json::from_slice(
                    &std::fs::read(entry.path().join("manifest.json")).ok()?,
                )
                .ok()?;
                (manifest.app == "dev.uemura.memobot" && manifest.completed)
                    .then_some((manifest.created_at, entry.path()))
            })
            .collect::<Vec<_>>();
        backups.sort_by_key(|(created_at, _)| std::cmp::Reverse(*created_at));
        for (_, old_path) in backups.into_iter().skip(retention) {
            std::fs::remove_dir_all(old_path).map_err(|error| error.to_string())?;
        }
    }
    sessions.0.lock().unwrap().remove(&id);
    Ok(directory.to_string_lossy().into_owned())
}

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
fn list_page_versions(
    id: String,
    state: tauri::State<'_, AppState>,
) -> Result<Vec<PageVersion>, String> {
    state
        .0
        .lock()
        .unwrap()
        .list_page_versions(&id)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn restore_page_version(
    id: String,
    version_id: String,
    state: tauri::State<'_, AppState>,
) -> Result<Page, String> {
    state
        .0
        .lock()
        .unwrap()
        .restore_page_version(&id, &version_id)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn page_history_status(state: tauri::State<'_, AppState>) -> Result<HistoryStatus, String> {
    state
        .0
        .lock()
        .unwrap()
        .history_status()
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn set_history_limits(
    max_versions: i64,
    max_bytes: i64,
    state: tauri::State<'_, AppState>,
) -> Result<HistoryStatus, String> {
    state
        .0
        .lock()
        .unwrap()
        .set_history_limits(max_versions, max_bytes)
        .map_err(|error| error.to_string())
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

fn suggested_filename(encoded: &str) -> String {
    let decoded = percent_encoding::percent_decode_str(encoded).decode_utf8_lossy();
    let name = decoded.trim();
    if name.is_empty()
        || name.starts_with('.')
        || name.contains(['/', '\\', ':'])
        || name.chars().any(char::is_control)
    {
        return "arquivo".into();
    }
    name.to_owned()
}

#[test]
fn file_suggestions_are_plain_names() {
    assert_eq!(suggested_filename("Reuni%C3%A3o%201.md"), "Reunião 1.md");
    for name in ["", "..%2Fnote", "%5Cfile", "a%00b", ".hidden", "a:b"] {
        assert_eq!(suggested_filename(name), "arquivo");
    }
}

/// Pergunta onde salvar e grava o arquivo. A WebView do macOS ignora `<a download>`, então exportações e
/// anexos passam por aqui. Os bytes vêm no corpo da chamada e o nome sugerido no cabeçalho `x-file-name`.
/// Quem escolhe o caminho é sempre a pessoa, na janela do sistema. Devolve `false` se ela cancelar.
#[tauri::command]
async fn save_file(
    window: tauri::WebviewWindow,
    request: tauri::ipc::Request<'_>,
) -> Result<bool, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("Conteúdo do arquivo inválido.".into());
    };
    let name = request
        .headers()
        .get("x-file-name")
        .and_then(|value| value.to_str().ok())
        .map(suggested_filename)
        .unwrap_or_else(|| "memobot.md".into());
    let Some(target) = window
        .dialog()
        .file()
        .set_parent(&window)
        .set_file_name(name)
        .blocking_save_file()
    else {
        return Ok(false);
    };
    let path = target.into_path().map_err(|error| error.to_string())?;
    std::fs::write(path, bytes)
        .map_err(|error| format!("Não foi possível salvar o arquivo: {error}"))?;
    Ok(true)
}

/// Menu do macOS em português. "Encerrar" fecha a janela principal em vez de matar o processo:
/// assim o texto digitado há menos de um segundo é salvo antes de o app sair.
#[cfg(target_os = "macos")]
fn app_menu(app: &AppHandle) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    use tauri::menu::{Menu, MenuItem, PredefinedMenuItem as Item, Submenu};
    Menu::with_items(
        app,
        &[
            &Submenu::with_items(
                app,
                "Memobot",
                true,
                &[
                    &Item::about(app, Some("Sobre o Memobot"), None)?,
                    &Item::separator(app)?,
                    &Item::services(app, Some("Serviços"))?,
                    &Item::separator(app)?,
                    &Item::hide(app, Some("Ocultar Memobot"))?,
                    &Item::hide_others(app, Some("Ocultar Outros"))?,
                    &Item::show_all(app, Some("Mostrar Tudo"))?,
                    &Item::separator(app)?,
                    &MenuItem::with_id(app, "quit", "Encerrar Memobot", true, Some("Cmd+Q"))?,
                ],
            )?,
            &Submenu::with_items(
                app,
                "Editar",
                true,
                &[
                    &Item::undo(app, Some("Desfazer"))?,
                    &Item::redo(app, Some("Refazer"))?,
                    &Item::separator(app)?,
                    &Item::cut(app, Some("Recortar"))?,
                    &Item::copy(app, Some("Copiar"))?,
                    &Item::paste(app, Some("Colar"))?,
                    &Item::select_all(app, Some("Selecionar Tudo"))?,
                ],
            )?,
            &Submenu::with_items(
                app,
                "Janela",
                true,
                &[
                    &Item::minimize(app, Some("Minimizar"))?,
                    &Item::maximize(app, Some("Zoom"))?,
                    &Item::fullscreen(app, Some("Tela Cheia"))?,
                    &Item::separator(app)?,
                    &Item::close_window(app, Some("Fechar Janela"))?,
                ],
            )?,
        ],
    )
}

/// Ícone do app no Dock. "pautado" é o ícone do pacote; os outros ficam embutidos no binário.
/// Vale para o Dock enquanto o app está aberto; o Finder sempre mostra o ícone padrão.
#[tauri::command]
fn set_app_icon(app: tauri::AppHandle, name: String) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        let bytes: Option<&'static [u8]> = match name.as_str() {
            "pautado" => None,
            "caderno" => Some(include_bytes!("../icons/alt/caderno.png")),
            "grafite" => Some(include_bytes!("../icons/alt/grafite.png")),
            "nota" => Some(include_bytes!("../icons/alt/nota.png")),
            "original" => Some(include_bytes!("../icons/alt/original.png")),
            "traco-claro" => Some(include_bytes!("../icons/alt/traco-claro.png")),
            "traco-escuro" => Some(include_bytes!("../icons/alt/traco-escuro.png")),
            _ => return Err(format!("Ícone desconhecido: {name}")),
        };
        app.run_on_main_thread(move || {
            use objc2::AllocAnyThread;
            let Some(mtm) = objc2::MainThreadMarker::new() else {
                return;
            };
            let ns_app = objc2_app_kit::NSApplication::sharedApplication(mtm);
            let image = bytes.and_then(|bytes| {
                objc2_app_kit::NSImage::initWithData(
                    objc2_app_kit::NSImage::alloc(),
                    &objc2_foundation::NSData::with_bytes(bytes),
                )
            });
            // SAFETY: chamado na thread principal, com uma imagem válida ou None (volta ao ícone do pacote).
            unsafe { ns_app.setApplicationIconImage(image.as_deref()) };
        })
        .map_err(|error| error.to_string())
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (app, name);
        Ok(())
    }
}

fn main() {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    let builder = builder.menu(app_menu).on_menu_event(|app, event| {
        if event.id() == "quit" {
            match app.get_webview_window("main") {
                Some(window) => {
                    let _ = window.close();
                }
                None => app.exit(0),
            }
        }
    });
    builder
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        open_capture(app);
                    }
                })
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        // A janela de captura fica escondida, não fechada: sem isto o app seguiria aberto sem janela nenhuma.
        .on_window_event(|window, event| {
            if window.label() == "main" && matches!(event, tauri::WindowEvent::Destroyed) {
                window.app_handle().exit(0);
            }
        })
        .setup(|app| {
            app.manage(ai::ChatClient::default());
            app.manage(CaptureShortcut(Mutex::new(None)));
            app.manage(BackupSessions(Mutex::new(HashMap::new())));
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
            set_app_icon,
            save_file,
            quick_capture,
            set_capture_shortcut,
            begin_backup,
            finish_backup,
            list_pages,
            get_page,
            get_page_cover,
            set_page_cover,
            sync_notes,
            create_page,
            import_page,
            update_page,
            list_page_versions,
            restore_page_version,
            page_history_status,
            set_history_limits,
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
