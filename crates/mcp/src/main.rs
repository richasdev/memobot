use memobot_core::Store;
use rmcp::{
    handler::server::wrapper::Parameters, tool, tool_handler, tool_router, transport::stdio,
    ServerHandler, ServiceExt,
};
use serde::Deserialize;
use std::{
    path::PathBuf,
    sync::{Arc, Mutex},
};

#[derive(Clone)]
struct NotesServer {
    store: Arc<Mutex<Store>>,
}

#[derive(Deserialize, schemars::JsonSchema)]
struct PageId {
    id: String,
}
#[derive(Deserialize, schemars::JsonSchema)]
struct Search {
    query: String,
}
#[derive(Deserialize, schemars::JsonSchema)]
struct CreatePage {
    title: String,
    #[serde(default)]
    parent_id: Option<String>,
    #[serde(default)]
    content: String,
}
#[derive(Deserialize, schemars::JsonSchema)]
struct AppendPage {
    id: String,
    markdown: String,
}
#[derive(Deserialize, schemars::JsonSchema)]
struct ReplacePage {
    id: String,
    markdown: String,
}
#[derive(Deserialize, schemars::JsonSchema)]
struct UpdatePage {
    id: String,
    #[serde(default)]
    title: Option<String>,
    #[serde(default)]
    content: Option<String>,
    #[serde(default)]
    parent_id: Option<String>,
}
#[derive(Deserialize, schemars::JsonSchema)]
struct Empty {}

fn encode<T: serde::Serialize>(value: Result<T, impl std::fmt::Display>) -> String {
    match value {
        Ok(v) => serde_json::to_string(&v).unwrap_or_else(|e| e.to_string()),
        Err(e) => format!("Error: {e}"),
    }
}

#[tool_router]
impl NotesServer {
    #[tool(
        description = "List all note pages. Read-only.",
        annotations(
            title = "List note pages",
            read_only_hint = true,
            destructive_hint = false
        )
    )]
    fn list_pages(&self, Parameters(_): Parameters<Empty>) -> String {
        encode(self.store.lock().unwrap().list_pages())
    }
    #[tool(
        description = "Get a page and its Markdown content. Read-only.",
        annotations(
            title = "Read note page",
            read_only_hint = true,
            destructive_hint = false
        )
    )]
    fn get_page(&self, Parameters(args): Parameters<PageId>) -> String {
        encode(self.store.lock().unwrap().get_page(&args.id))
    }
    #[tool(
        description = "Search note titles and Markdown content. Read-only.",
        annotations(
            title = "Search note pages",
            read_only_hint = true,
            destructive_hint = false
        )
    )]
    fn search_pages(&self, Parameters(args): Parameters<Search>) -> String {
        encode(self.store.lock().unwrap().search_pages(&args.query))
    }
    #[tool(
        description = "Create a note page, optionally nested below parent_id.",
        annotations(title = "Create note page", destructive_hint = false)
    )]
    fn create_page(&self, Parameters(args): Parameters<CreatePage>) -> String {
        encode(self.store.lock().unwrap().create_page(
            &args.title,
            args.parent_id.as_deref(),
            &args.content,
        ))
    }
    #[tool(
        description = "Append Markdown to a note page.",
        annotations(title = "Append to note page", destructive_hint = false)
    )]
    fn append_to_page(&self, Parameters(args): Parameters<AppendPage>) -> String {
        encode(
            self.store
                .lock()
                .unwrap()
                .append_to_page(&args.id, &args.markdown),
        )
    }
    #[tool(
        description = "Replace all Markdown content in a note page. Destructive.",
        annotations(title = "Replace note content", destructive_hint = true)
    )]
    fn replace_page_content(&self, Parameters(args): Parameters<ReplacePage>) -> String {
        encode(
            self.store
                .lock()
                .unwrap()
                .replace_page_content(&args.id, &args.markdown),
        )
    }
    #[tool(
        description = "Update a page title or its parent.",
        annotations(title = "Update note page", destructive_hint = true)
    )]
    fn update_page(&self, Parameters(args): Parameters<UpdatePage>) -> String {
        encode(self.store.lock().unwrap().update_page(
            &args.id,
            args.title.as_deref(),
            args.content.as_deref(),
            args.parent_id.as_deref().map(Some),
        ))
    }
    #[tool(
        description = "Delete a page and all nested child pages. Destructive.",
        annotations(title = "Delete note page", destructive_hint = true)
    )]
    fn delete_page(&self, Parameters(args): Parameters<PageId>) -> String {
        encode(
            self.store
                .lock()
                .unwrap()
                .delete_page(&args.id)
                .map(|_| "Deleted"),
        )
    }
}

#[tool_handler]
impl ServerHandler for NotesServer {}

fn db_path() -> PathBuf {
    if let Some(path) = std::env::var_os("MEMOBOT_DB_PATH") {
        return PathBuf::from(path);
    }
    let home = std::env::var_os("HOME")
        .map(PathBuf::from)
        .expect("HOME is required");
    #[cfg(target_os = "macos")]
    {
        home.join("Library/Application Support/Memobot/memobot.db")
    }
    #[cfg(not(target_os = "macos"))]
    {
        dirs::data_dir().unwrap_or(home).join("Memobot/memobot.db")
    }
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let store = Store::open(db_path())?;
    let service = NotesServer {
        store: Arc::new(Mutex::new(store)),
    }
    .serve(stdio())
    .await?;
    service.waiting().await?;
    Ok(())
}
