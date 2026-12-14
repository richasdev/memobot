use rusqlite::backup::Backup;
use rusqlite::{params, Connection, OptionalExtension, Transaction, TransactionBehavior};
use serde::{Deserialize, Serialize};
use std::{
    collections::{HashMap, HashSet, VecDeque},
    path::Path,
    time::Duration,
};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum CoreError {
    #[error("database error: {0}")]
    Database(#[from] rusqlite::Error),
    #[error("page not found")]
    NotFound,
    #[error("a page cannot be moved inside itself or one of its descendants")]
    Cycle,
    #[error("invalid cover image or position")]
    InvalidCover,
    #[error("capture text cannot be empty")]
    InvalidCapture,
    #[error("history retention limits are outside the supported range")]
    InvalidHistoryLimits,
}

pub type Result<T> = std::result::Result<T, CoreError>;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct Page {
    pub id: String,
    pub parent_id: Option<String>,
    pub title: String,
    pub content: String,
    pub updated_at: String,
    pub favorite: bool,
    pub deleted_at: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct PageVersion {
    pub id: String,
    pub page_id: String,
    pub title: String,
    pub content: String,
    pub saved_at: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct HistoryStatus {
    pub version_count: i64,
    pub storage_bytes: i64,
    pub max_versions: i64,
    pub max_bytes: i64,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct StoredBlock {
    pub id: String,
    pub page_id: String,
    pub parent_id: Option<String>,
    pub position: i64,
    pub kind: String,
    pub block: Block,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct PageCover {
    pub src: String,
    pub y: f64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct BackupPage {
    pub page: Page,
    pub cover: Option<PageCover>,
}

impl PageCover {
    fn validate(&self) -> Result<()> {
        const MAX_SOURCE_BYTES: usize = 4 * 1024 * 1024;
        let prefixes = [
            "https://",
            "http://",
            "data:image/jpeg;base64,",
            "data:image/svg+xml;utf8,",
        ];
        if !(0.0..=100.0).contains(&self.y)
            || self.src.len() > MAX_SOURCE_BYTES
            || self
                .src
                .chars()
                .any(|c| c.is_whitespace() || c.is_control() || matches!(c, '"' | '\\'))
            || !prefixes.iter().any(|prefix| {
                self.src
                    .strip_prefix(prefix)
                    .is_some_and(|body| !body.is_empty())
            })
        {
            return Err(CoreError::InvalidCover);
        }
        Ok(())
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum Block {
    Paragraph(String),
    Heading { level: u8, text: String },
    Task { checked: bool, text: String },
    Toggle { title: String, content: String },
    Callout(String),
    BulletedList(String),
    NumberedList { number: u64, text: String },
    Quote(String),
    Code { language: String, content: String },
    Image { alt: String, source: String },
    Divider,
}

pub fn markdown_to_blocks(markdown: &str) -> Vec<Block> {
    let mut blocks = Vec::new();
    let mut paragraph = Vec::new();
    let mut lines = markdown.lines().peekable();
    let flush = |blocks: &mut Vec<Block>, paragraph: &mut Vec<String>| {
        if !paragraph.is_empty() {
            blocks.push(Block::Paragraph(std::mem::take(paragraph).join("\n")));
        }
    };
    while let Some(line) = lines.next() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            flush(&mut blocks, &mut paragraph);
            continue;
        }
        if let Some(title) = trimmed.strip_prefix(":::toggle") {
            flush(&mut blocks, &mut paragraph);
            let mut content = Vec::new();
            for content_line in lines.by_ref() {
                if content_line.trim() == ":::" {
                    break;
                }
                content.push(content_line);
            }
            blocks.push(Block::Toggle {
                title: title.trim().to_string(),
                content: content.join("\n"),
            });
        } else if trimmed == ":::callout" {
            flush(&mut blocks, &mut paragraph);
            let mut content = Vec::new();
            for content_line in lines.by_ref() {
                if content_line.trim() == ":::" {
                    break;
                }
                content.push(content_line);
            }
            blocks.push(Block::Callout(content.join("\n")));
        } else if let Some(image) = trimmed.strip_prefix("![") {
            if let Some((alt, source)) = image
                .split_once("](")
                .and_then(|(alt, source)| source.strip_suffix(')').map(|source| (alt, source)))
            {
                flush(&mut blocks, &mut paragraph);
                blocks.push(Block::Image {
                    alt: alt.to_string(),
                    source: source.to_string(),
                });
            } else {
                paragraph.push(line.to_string());
            }
        } else if let Some(language) = trimmed.strip_prefix("```") {
            flush(&mut blocks, &mut paragraph);
            let mut content = Vec::new();
            for code_line in lines.by_ref() {
                if code_line.trim() == "```" {
                    break;
                }
                content.push(code_line);
            }
            blocks.push(Block::Code {
                language: language.trim().to_string(),
                content: content.join("\n"),
            });
        } else if trimmed == "---" || trimmed == "***" || trimmed == "___" {
            flush(&mut blocks, &mut paragraph);
            blocks.push(Block::Divider);
        } else if let Some((level, text)) = heading(trimmed) {
            flush(&mut blocks, &mut paragraph);
            blocks.push(Block::Heading {
                level,
                text: text.to_string(),
            });
        } else if let Some(text) = trimmed
            .strip_prefix("- [ ] ")
            .or_else(|| trimmed.strip_prefix("* [ ] "))
        {
            flush(&mut blocks, &mut paragraph);
            blocks.push(Block::Task {
                checked: false,
                text: text.to_string(),
            });
        } else if let Some(text) = trimmed.strip_prefix("- [x] ").or_else(|| {
            trimmed.strip_prefix("- [X] ").or_else(|| {
                trimmed
                    .strip_prefix("* [x] ")
                    .or_else(|| trimmed.strip_prefix("* [X] "))
            })
        }) {
            flush(&mut blocks, &mut paragraph);
            blocks.push(Block::Task {
                checked: true,
                text: text.to_string(),
            });
        } else if let Some(text) = trimmed.strip_prefix("- ").or_else(|| {
            trimmed
                .strip_prefix("* ")
                .or_else(|| trimmed.strip_prefix("+ "))
        }) {
            flush(&mut blocks, &mut paragraph);
            blocks.push(Block::BulletedList(text.to_string()));
        } else if let Some((number, text)) = numbered(trimmed) {
            flush(&mut blocks, &mut paragraph);
            blocks.push(Block::NumberedList {
                number,
                text: text.to_string(),
            });
        } else if let Some(text) = trimmed
            .strip_prefix("> ")
            .or_else(|| (trimmed == ">").then_some(""))
        {
            flush(&mut blocks, &mut paragraph);
            blocks.push(Block::Quote(text.to_string()));
        } else {
            paragraph.push(line.to_string());
        }
    }
    flush(&mut blocks, &mut paragraph);
    blocks
}

pub fn blocks_to_markdown(blocks: &[Block]) -> String {
    let mut output = String::new();
    for (index, block) in blocks.iter().enumerate() {
        if index > 0 {
            let previous = &blocks[index - 1];
            let is_list = |value: &Block| {
                matches!(
                    value,
                    Block::Task { .. } | Block::BulletedList(_) | Block::NumberedList { .. }
                )
            };
            output.push_str(if is_list(previous) && is_list(block) {
                "\n"
            } else {
                "\n\n"
            });
        }
        output.push_str(&match block {
            Block::Paragraph(text) => text.clone(),
            Block::Heading { level, text } => {
                format!("{} {text}", "#".repeat((*level).clamp(1, 3) as usize))
            }
            Block::Task { checked, text } => {
                format!("- [{}] {text}", if *checked { "x" } else { " " })
            }
            Block::Toggle { title, content } => format!(":::toggle {title}\n{content}\n:::"),
            Block::Callout(content) => format!(":::callout\n{content}\n:::"),
            Block::BulletedList(text) => format!("- {text}"),
            Block::NumberedList { number, text } => format!("{number}. {text}"),
            Block::Quote(text) => format!("> {text}"),
            Block::Code { language, content } => format!("```{language}\n{content}\n```"),
            Block::Image { alt, source } => format!("![{alt}]({source})"),
            Block::Divider => "---".to_string(),
        });
    }
    output
}

fn heading(line: &str) -> Option<(u8, &str)> {
    let count = line.chars().take_while(|c| *c == '#').count();
    if (1..=3).contains(&count) && line.chars().nth(count) == Some(' ') {
        Some((count as u8, line[count + 1..].trim()))
    } else {
        None
    }
}

fn numbered(line: &str) -> Option<(u64, &str)> {
    let (number, text) = line.split_once(". ")?;
    Some((number.parse().ok()?, text))
}

pub struct Store {
    conn: Connection,
}

impl Store {
    pub fn open(path: impl AsRef<Path>) -> Result<Self> {
        if let Some(parent) = path.as_ref().parent() {
            std::fs::create_dir_all(parent).ok();
        }
        let conn = Connection::open(path)?;
        Self::configure(conn)
    }

    pub fn in_memory() -> Result<Self> {
        Self::configure(Connection::open_in_memory()?)
    }

    pub fn backup_to(&self, path: impl AsRef<Path>) -> Result<Vec<BackupPage>> {
        let mut destination = Connection::open(path)?;
        Backup::new(&self.conn, &mut destination)?.run_to_completion(
            64,
            Duration::from_millis(5),
            None,
        )?;
        let mut statement = destination.prepare(
            "SELECT id,parent_id,title,content,updated_at,favorite,deleted_at FROM pages
             WHERE deleted_at IS NULL ORDER BY title COLLATE NOCASE",
        )?;
        let pages = statement
            .query_map([], row_page)?
            .collect::<std::result::Result<Vec<_>, _>>()?;
        drop(statement);
        let mut output = Vec::with_capacity(pages.len());
        for page in pages {
            let cover = destination
                .query_row(
                    "SELECT src,y FROM page_covers WHERE page_id=?1 AND src IS NOT NULL",
                    [&page.id],
                    |row| {
                        Ok(PageCover {
                            src: row.get(0)?,
                            y: row.get(1)?,
                        })
                    },
                )
                .optional()?;
            output.push(BackupPage { page, cover });
        }
        Ok(output)
    }

    fn configure(conn: Connection) -> Result<Self> {
        conn.busy_timeout(Duration::from_secs(5))?;
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "foreign_keys", "ON")?;
        conn.execute_batch("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
            CREATE TABLE IF NOT EXISTS pages (id TEXT PRIMARY KEY, parent_id TEXT REFERENCES pages(id) ON DELETE CASCADE, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
            CREATE INDEX IF NOT EXISTS pages_parent_id ON pages(parent_id);
            CREATE VIRTUAL TABLE IF NOT EXISTS pages_fts USING fts5(page_id UNINDEXED, title, content, tokenize='unicode61');
            INSERT OR IGNORE INTO schema_migrations(version) VALUES (1);
            CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
            INSERT OR IGNORE INTO settings(key, value) VALUES ('module.checklist','false'), ('module.goals','false'), ('module.studies','false'), ('module.finance','false');")?;
        let needs_search_rows = |conn: &Connection| {
            conn.query_row(
                "SELECT NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=2)",
                [],
                |row| row.get::<_, bool>(0),
            )
        };
        if needs_search_rows(&conn)? {
            let tx = Transaction::new_unchecked(&conn, TransactionBehavior::Immediate)?;
            if needs_search_rows(&tx)? {
                tx.execute_batch(
                    "CREATE TABLE IF NOT EXISTS page_search_rows (
                        page_id TEXT PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
                        fts_rowid INTEGER NOT NULL
                    );
                    INSERT OR REPLACE INTO page_search_rows(page_id, fts_rowid)
                        SELECT f.page_id, f.rowid FROM pages_fts f JOIN pages p ON p.id=f.page_id;
                    INSERT INTO schema_migrations(version) VALUES (2);",
                )?;
            }
            tx.commit()?;
        }
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS page_covers (
                page_id TEXT PRIMARY KEY REFERENCES pages(id) ON DELETE CASCADE,
                src TEXT,
                y REAL NOT NULL CHECK (y BETWEEN 0 AND 100)
            );
            INSERT OR IGNORE INTO schema_migrations(version) VALUES (3);",
        )?;
        let has_block_model = |conn: &Connection| {
            conn.query_row(
                "SELECT NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=4)",
                [],
                |row| row.get::<_, bool>(0),
            )
        };
        if has_block_model(&conn)? {
            let tx = Transaction::new_unchecked(&conn, TransactionBehavior::Immediate)?;
            if has_block_model(&tx)? {
                tx.execute_batch(
                    "CREATE TABLE IF NOT EXISTS blocks (
                        id TEXT PRIMARY KEY,
                        page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
                        parent_id TEXT REFERENCES blocks(id) ON DELETE CASCADE,
                        position INTEGER NOT NULL,
                        kind TEXT NOT NULL,
                        data TEXT NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS blocks_page_order ON blocks(page_id,parent_id,position);
                    INSERT INTO schema_migrations(version) VALUES (4);",
                )?;
                let mut stmt = tx.prepare("SELECT id,content FROM pages ORDER BY id")?;
                let rows = stmt.query_map([], |row| {
                    Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
                })?;
                let pages = rows.collect::<std::result::Result<Vec<_>, _>>()?;
                drop(stmt);
                for (page_id, content) in pages {
                    let blocks = markdown_to_blocks(&content);
                    for (position, block) in blocks.iter().enumerate() {
                        tx.execute(
                            "INSERT INTO blocks(id,page_id,parent_id,position,kind,data) VALUES (?1,?2,NULL,?3,?4,?5)",
                            params![uuid::Uuid::new_v4().to_string(), page_id, position as i64, block_kind(block), serde_json::to_string(block).expect("serialize block")],
                        )?;
                    }
                }
            }
            tx.commit()?;
        }
        let has_favorites = |conn: &Connection| {
            conn.query_row(
                "SELECT NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=5)",
                [],
                |row| row.get::<_, bool>(0),
            )
        };
        if has_favorites(&conn)? {
            let tx = Transaction::new_unchecked(&conn, TransactionBehavior::Immediate)?;
            if has_favorites(&tx)? {
                tx.execute_batch(
                    "ALTER TABLE pages ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0;
                    INSERT INTO schema_migrations(version) VALUES (5);",
                )?;
            }
            tx.commit()?;
        }
        let has_trash = |conn: &Connection| {
            conn.query_row(
                "SELECT NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=6)",
                [],
                |row| row.get::<_, bool>(0),
            )
        };
        if has_trash(&conn)? {
            let tx = Transaction::new_unchecked(&conn, TransactionBehavior::Immediate)?;
            if has_trash(&tx)? {
                tx.execute_batch(
                    "ALTER TABLE pages ADD COLUMN deleted_at TEXT;
                    INSERT INTO schema_migrations(version) VALUES (6);",
                )?;
            }
            tx.commit()?;
        }
        conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS page_versions (
                id TEXT PRIMARY KEY,
                page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                saved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );
            CREATE INDEX IF NOT EXISTS page_versions_recent ON page_versions(page_id,saved_at DESC);
            INSERT OR IGNORE INTO settings(key,value) VALUES ('history.max_versions','50'),('history.max_bytes','52428800');
            INSERT OR IGNORE INTO schema_migrations(version) VALUES (7);",
        )?;
        let needs_trash_root = |conn: &Connection| {
            conn.query_row(
                "SELECT NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=8)",
                [],
                |row| row.get::<_, bool>(0),
            )
        };
        if needs_trash_root(&conn)? {
            let tx = Transaction::new_unchecked(&conn, TransactionBehavior::Immediate)?;
            if needs_trash_root(&tx)? {
                tx.execute_batch(
                    "ALTER TABLE pages ADD COLUMN trash_root_id TEXT;
                    INSERT INTO schema_migrations(version) VALUES (8);",
                )?;
            }
            tx.commit()?;
        }
        Ok(Self { conn })
    }

    fn history_limits(&self) -> Result<(i64, i64)> {
        let max_versions = self
            .conn
            .query_row(
                "SELECT value FROM settings WHERE key='history.max_versions'",
                [],
                |row| row.get::<_, String>(0),
            )
            .optional()?
            .and_then(|value| value.parse().ok())
            .unwrap_or(50);
        let max_bytes = self
            .conn
            .query_row(
                "SELECT value FROM settings WHERE key='history.max_bytes'",
                [],
                |row| row.get::<_, String>(0),
            )
            .optional()?
            .and_then(|value| value.parse().ok())
            .unwrap_or(52_428_800);
        Ok((max_versions, max_bytes))
    }

    fn trim_history(&self) -> Result<()> {
        let (max_versions, max_bytes) = self.history_limits()?;
        self.conn.execute(
            "DELETE FROM page_versions WHERE id IN (
                SELECT id FROM (
                    SELECT id,ROW_NUMBER() OVER(PARTITION BY page_id ORDER BY saved_at DESC,id DESC) AS rank
                    FROM page_versions
                ) WHERE rank>?1
            )",
            [max_versions],
        )?;
        self.conn.execute(
            "WITH ranked AS (
                SELECT id,SUM(length(CAST(title AS BLOB))+length(CAST(content AS BLOB)))
                    OVER(ORDER BY saved_at DESC,id DESC) AS total
                FROM page_versions
             ) DELETE FROM page_versions WHERE id IN (SELECT id FROM ranked WHERE total>?1)",
            [max_bytes],
        )?;
        Ok(())
    }

    fn snapshot_page(&self, page: &Page) -> Result<()> {
        self.conn.execute(
            "INSERT INTO page_versions(id,page_id,title,content) VALUES (?1,?2,?3,?4)",
            params![
                uuid::Uuid::new_v4().to_string(),
                page.id,
                page.title,
                page.content
            ],
        )?;
        self.trim_history()
    }

    fn maybe_snapshot_page(&self, page: &Page, force: bool) -> Result<()> {
        let recent: bool = self.conn.query_row(
            "SELECT EXISTS(SELECT 1 FROM page_versions WHERE page_id=?1 AND saved_at>=datetime('now','-5 minutes'))",
            [&page.id],
            |row| row.get(0),
        )?;
        if force || !recent {
            self.snapshot_page(page)?;
        }
        Ok(())
    }

    pub fn list_page_versions(&self, page_id: &str) -> Result<Vec<PageVersion>> {
        self.require_page(page_id)?;
        let mut stmt = self.conn.prepare(
            "SELECT id,page_id,title,content,saved_at FROM page_versions WHERE page_id=?1 ORDER BY saved_at DESC,id DESC",
        )?;
        let rows = stmt.query_map([page_id], |row| {
            Ok(PageVersion {
                id: row.get(0)?,
                page_id: row.get(1)?,
                title: row.get(2)?,
                content: row.get(3)?,
                saved_at: row.get(4)?,
            })
        })?;
        Ok(rows.collect::<std::result::Result<_, _>>()?)
    }

    pub fn history_status(&self) -> Result<HistoryStatus> {
        let (max_versions, max_bytes) = self.history_limits()?;
        let (version_count, storage_bytes) = self.conn.query_row(
            "SELECT COUNT(*),COALESCE(SUM(length(CAST(title AS BLOB))+length(CAST(content AS BLOB))),0) FROM page_versions",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )?;
        Ok(HistoryStatus {
            version_count,
            storage_bytes,
            max_versions,
            max_bytes,
        })
    }

    pub fn set_history_limits(&self, max_versions: i64, max_bytes: i64) -> Result<HistoryStatus> {
        if !(0..=1000).contains(&max_versions) || !(1_048_576..=536_870_912).contains(&max_bytes) {
            return Err(CoreError::InvalidHistoryLimits);
        }
        self.conn.execute("INSERT INTO settings(key,value) VALUES ('history.max_versions',?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [max_versions.to_string()])?;
        self.conn.execute("INSERT INTO settings(key,value) VALUES ('history.max_bytes',?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [max_bytes.to_string()])?;
        self.trim_history()?;
        self.history_status()
    }

    pub fn restore_page_version(&self, page_id: &str, version_id: &str) -> Result<Page> {
        let tx = self.write_transaction()?;
        let current = self.get_page(page_id)?;
        let (title, content): (String, String) = self
            .conn
            .query_row(
                "SELECT title,content FROM page_versions WHERE id=?1 AND page_id=?2",
                params![version_id, page_id],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .optional()?
            .ok_or(CoreError::NotFound)?;
        self.maybe_snapshot_page(&current, true)?;
        let restored = self.update_page_data(current, Some(&title), Some(&content), None)?;
        self.trim_history()?;
        tx.commit()?;
        Ok(restored)
    }

    pub fn list_pages(&self) -> Result<Vec<Page>> {
        let mut stmt = self.conn.prepare(
            "SELECT id,parent_id,title,content,updated_at,favorite,deleted_at FROM pages WHERE deleted_at IS NULL ORDER BY title COLLATE NOCASE",
        )?;
        let rows = stmt.query_map([], row_page)?;
        Ok(rows.collect::<std::result::Result<_, _>>()?)
    }

    pub fn get_page(&self, id: &str) -> Result<Page> {
        self.conn
            .query_row(
                "SELECT id,parent_id,title,content,updated_at,favorite,deleted_at FROM pages WHERE id=?1 AND deleted_at IS NULL",
                [id],
                row_page,
            )
            .optional()?
            .ok_or(CoreError::NotFound)
    }

    pub fn create_page(&self, title: &str, parent_id: Option<&str>, content: &str) -> Result<Page> {
        let tx = self.write_transaction()?;
        if let Some(parent) = parent_id {
            self.require_page(parent)?;
        }
        let id = uuid::Uuid::new_v4().to_string();
        let page = tx.query_row(
            "INSERT INTO pages(id,parent_id,title,content) VALUES (?1,?2,?3,?4)
             RETURNING id,parent_id,title,content,updated_at,favorite,deleted_at",
            params![id, parent_id, title, content],
            row_page,
        )?;
        self.insert_search_row(&id, title, content)?;
        self.replace_blocks(&id, &[], &markdown_to_blocks(content))?;
        tx.commit()?;
        Ok(page)
    }

    pub fn quick_capture(&self, content: &str) -> Result<Page> {
        if content.trim().is_empty() {
            return Err(CoreError::InvalidCapture);
        }
        let inbox = self
            .conn
            .query_row(
                "SELECT id,parent_id,title,content,updated_at,favorite,deleted_at FROM pages
                 WHERE parent_id IS NULL AND title='Caixa de entrada' AND deleted_at IS NULL
                 ORDER BY created_at LIMIT 1",
                [],
                row_page,
            )
            .optional()?;
        let inbox = match inbox {
            Some(page) => page,
            None => self.create_page("Caixa de entrada", None, "")?,
        };
        let timestamp: String = self.conn.query_row(
            "SELECT strftime('%Y-%m-%d %H:%M:%f', 'now', 'localtime')",
            [],
            |row| row.get(0),
        )?;
        self.create_page(
            &format!("Captura · {timestamp}"),
            Some(&inbox.id),
            content.trim(),
        )
    }

    pub fn import_page(
        &self,
        preferred_id: &str,
        title: &str,
        parent_id: Option<&str>,
        content: &str,
    ) -> Result<Page> {
        let tx = self.write_transaction()?;
        if let Some(parent) = parent_id {
            self.require_page(parent)?;
        }
        let exists: bool = tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM pages WHERE id=?1)",
            [preferred_id],
            |row| row.get(0),
        )?;
        let id = if exists {
            uuid::Uuid::new_v4().to_string()
        } else {
            preferred_id.to_owned()
        };
        let page = tx.query_row(
            "INSERT INTO pages(id,parent_id,title,content) VALUES (?1,?2,?3,?4)
             RETURNING id,parent_id,title,content,updated_at,favorite,deleted_at",
            params![id, parent_id, title, content],
            row_page,
        )?;
        self.insert_search_row(&id, title, content)?;
        self.replace_blocks(&id, &[], &markdown_to_blocks(content))?;
        tx.commit()?;
        Ok(page)
    }

    pub fn update_page(
        &self,
        id: &str,
        title: Option<&str>,
        content: Option<&str>,
        parent_id: Option<Option<&str>>,
    ) -> Result<Page> {
        let tx = self.write_transaction()?;
        let page = self.update_page_data(self.get_page(id)?, title, content, parent_id)?;
        tx.commit()?;
        Ok(page)
    }

    pub fn set_page_favorite(&self, id: &str, favorite: bool) -> Result<Page> {
        let tx = self.write_transaction()?;
        self.require_page(id)?;
        self.conn.execute(
            "UPDATE pages SET favorite=?2 WHERE id=?1",
            params![id, favorite],
        )?;
        let page = self.get_page(id)?;
        tx.commit()?;
        Ok(page)
    }

    fn update_page_data(
        &self,
        old: Page,
        title: Option<&str>,
        content: Option<&str>,
        parent_id: Option<Option<&str>>,
    ) -> Result<Page> {
        let next_parent = parent_id.unwrap_or(old.parent_id.as_deref());
        let parent_changed = next_parent != old.parent_id.as_deref();
        if parent_changed {
            if let Some(parent) = next_parent {
                if parent == old.id || self.is_descendant(parent, &old.id)? {
                    return Err(CoreError::Cycle);
                }
                self.require_page(parent)?;
            }
        }
        let new_title = title.unwrap_or(&old.title);
        let new_content = content.unwrap_or(&old.content);
        let text_changed = new_title != old.title || new_content != old.content;
        if !parent_changed && !text_changed {
            return Ok(old);
        }
        if text_changed {
            self.maybe_snapshot_page(&old, false)?;
        }
        let page = self.conn.query_row(
            "UPDATE pages SET parent_id=?2,title=?3,content=?4,
                 updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?1
             RETURNING id,parent_id,title,content,updated_at,favorite,deleted_at",
            params![old.id, next_parent, new_title, new_content],
            row_page,
        )?;
        if text_changed {
            self.replace_search_row(&old.id, new_title, new_content)?;
            let existing = self.get_blocks(&old.id)?;
            let next = markdown_to_blocks(new_content);
            self.replace_blocks(&old.id, &existing, &next)?;
        }
        Ok(page)
    }

    fn is_descendant(&self, possible_child: &str, ancestor: &str) -> Result<bool> {
        Ok(self.conn.query_row(
            "WITH RECURSIVE ancestors(id) AS (
                 SELECT parent_id FROM pages WHERE id=?1 AND parent_id IS NOT NULL
                 UNION SELECT p.parent_id FROM pages p JOIN ancestors a ON p.id=a.id
                    WHERE p.parent_id IS NOT NULL
             ) SELECT EXISTS(SELECT 1 FROM ancestors WHERE id=?2)",
            params![possible_child, ancestor],
            |r| r.get(0),
        )?)
    }

    pub fn delete_page(&self, id: &str) -> Result<()> {
        let tx = self.write_transaction()?;
        self.require_page(id)?;
        tx.execute(
            "WITH RECURSIVE descendants(id) AS (
                SELECT id FROM pages WHERE id=?1
                UNION ALL SELECT p.id FROM pages p JOIN descendants d ON p.parent_id=d.id
                WHERE p.deleted_at IS NULL
             ) UPDATE pages SET deleted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),trash_root_id=?1
               WHERE id IN (SELECT id FROM descendants)",
            [id],
        )?;
        tx.commit()?;
        Ok(())
    }

    pub fn list_trash(&self) -> Result<Vec<Page>> {
        let mut stmt = self.conn.prepare(
            "SELECT p.id,p.parent_id,p.title,p.content,p.updated_at,p.favorite,p.deleted_at
             FROM pages p WHERE p.deleted_at IS NOT NULL
             AND NOT EXISTS (SELECT 1 FROM pages parent WHERE parent.id=p.parent_id AND parent.deleted_at IS NOT NULL)
             ORDER BY p.deleted_at DESC,p.title COLLATE NOCASE",
        )?;
        let rows = stmt.query_map([], row_page)?;
        Ok(rows.collect::<std::result::Result<_, _>>()?)
    }

    pub fn restore_page(&self, id: &str) -> Result<()> {
        let tx = self.write_transaction()?;
        let deleted: bool = self.conn.query_row(
            "SELECT EXISTS(
                SELECT 1 FROM pages p WHERE p.id=?1 AND p.deleted_at IS NOT NULL
                AND NOT EXISTS(SELECT 1 FROM pages parent WHERE parent.id=p.parent_id AND parent.deleted_at IS NOT NULL)
             )",
            [id],
            |row| row.get(0),
        )?;
        if !deleted {
            return Err(CoreError::NotFound);
        }
        // Older databases only recorded the deletion timestamp for each subtree.
        tx.execute(
            "WITH RECURSIVE descendants(id) AS (
                SELECT id FROM pages WHERE id=?1 AND deleted_at IS NOT NULL
                UNION ALL SELECT p.id FROM pages p JOIN descendants d ON p.parent_id=d.id
                JOIN pages root ON root.id=?1
                WHERE p.deleted_at IS NOT NULL AND (
                    p.trash_root_id=?1 OR (
                        root.trash_root_id IS NULL AND p.trash_root_id IS NULL
                        AND p.deleted_at=root.deleted_at
                    )
                )
             ) UPDATE pages SET deleted_at=NULL,trash_root_id=NULL WHERE id IN (SELECT id FROM descendants)",
            [id],
        )?;
        tx.commit()?;
        Ok(())
    }

    pub fn get_blocks(&self, page_id: &str) -> Result<Vec<StoredBlock>> {
        self.require_page(page_id)?;
        let mut stmt = self.conn.prepare(
            "SELECT id,page_id,parent_id,position,kind,data FROM blocks WHERE page_id=?1 ORDER BY parent_id,position,id",
        )?;
        let rows = stmt.query_map([page_id], |row| {
            let data: String = row.get(5)?;
            let block = serde_json::from_str(&data).map_err(|error| {
                rusqlite::Error::FromSqlConversionFailure(
                    5,
                    rusqlite::types::Type::Text,
                    Box::new(error),
                )
            })?;
            Ok(StoredBlock {
                id: row.get(0)?,
                page_id: row.get(1)?,
                parent_id: row.get(2)?,
                position: row.get(3)?,
                kind: row.get(4)?,
                block,
            })
        })?;
        Ok(rows.collect::<std::result::Result<_, _>>()?)
    }

    fn replace_blocks(
        &self,
        page_id: &str,
        existing: &[StoredBlock],
        blocks: &[Block],
    ) -> Result<()> {
        let mut ids = vec![None; blocks.len()];
        let mut old_by_content: HashMap<String, VecDeque<&StoredBlock>> = HashMap::new();
        for old in existing {
            let key = serde_json::to_string(&old.block).expect("serialize block");
            old_by_content.entry(key).or_default().push_back(old);
        }
        let mut matched_ids = HashSet::new();
        for (index, block) in blocks.iter().enumerate() {
            let key = serde_json::to_string(block).expect("serialize block");
            if let Some(old) = old_by_content.get_mut(&key).and_then(VecDeque::pop_front) {
                ids[index] = Some(old.id.clone());
                matched_ids.insert(old.id.clone());
            }
        }

        // If only the contents/types changed and the block count is unchanged,
        // retain identities by position (including type conversion).
        let remaining_old: Vec<_> = existing
            .iter()
            .filter(|block| !matched_ids.contains(&block.id))
            .collect();
        let remaining_new: Vec<_> = ids
            .iter()
            .enumerate()
            .filter_map(|(index, id)| id.is_none().then_some(index))
            .collect();
        if remaining_old.len() == remaining_new.len() {
            for (old, index) in remaining_old.iter().zip(remaining_new) {
                ids[index] = Some(old.id.clone());
            }
        }

        self.conn
            .execute("DELETE FROM blocks WHERE page_id=?1", [page_id])?;
        for (position, block) in blocks.iter().enumerate() {
            let id = ids[position]
                .clone()
                .unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
            self.conn.execute(
                "INSERT INTO blocks(id,page_id,parent_id,position,kind,data) VALUES (?1,?2,NULL,?3,?4,?5)",
                params![id, page_id, position as i64, block_kind(block), serde_json::to_string(block).expect("serialize block")],
            )?;
        }
        Ok(())
    }

    pub fn search_pages(&self, query: &str) -> Result<Vec<Page>> {
        let q = query.trim();
        if q.is_empty() {
            return Ok(vec![]);
        }
        let escaped = q
            .split_whitespace()
            .map(|t| format!("\"{}\"*", t.replace('"', "\"\"")))
            .collect::<Vec<_>>()
            .join(" AND ");
        let mut stmt = self.conn.prepare("SELECT p.id,p.parent_id,p.title,p.content,p.updated_at,p.favorite,p.deleted_at FROM pages p JOIN pages_fts f ON f.page_id=p.id WHERE p.deleted_at IS NULL AND pages_fts MATCH ?1 ORDER BY bm25(pages_fts),p.updated_at DESC LIMIT 100")?;
        let rows = stmt.query_map([escaped], row_page)?;
        Ok(rows.collect::<std::result::Result<_, _>>()?)
    }

    pub fn append_to_page(&self, id: &str, markdown: &str) -> Result<Page> {
        let tx = self.write_transaction()?;
        let page = self.get_page(id)?;
        let content = if page.content.is_empty() {
            markdown.to_string()
        } else {
            format!("{}\n\n{}", page.content, markdown)
        };
        let page = self.update_page_data(page, None, Some(&content), None)?;
        tx.commit()?;
        Ok(page)
    }

    pub fn replace_page_content(&self, id: &str, markdown: &str) -> Result<Page> {
        self.update_page(id, None, Some(markdown), None)
    }

    fn write_transaction(&self) -> Result<Transaction<'_>> {
        Ok(Transaction::new_unchecked(
            &self.conn,
            TransactionBehavior::Immediate,
        )?)
    }

    fn require_page(&self, id: &str) -> Result<()> {
        self.conn
            .query_row(
                "SELECT 1 FROM pages WHERE id=?1 AND deleted_at IS NULL",
                [id],
                |_| Ok(()),
            )
            .optional()?
            .ok_or(CoreError::NotFound)
    }

    fn replace_search_row(&self, id: &str, title: &str, content: &str) -> Result<()> {
        let deleted = self.conn.execute(
            "DELETE FROM pages_fts WHERE rowid=(
                 SELECT fts_rowid FROM page_search_rows WHERE page_id=?1
             ) AND page_id=?1",
            [id],
        )?;
        if deleted == 0 {
            // An older MCP executable can rebuild an entry without updating the mapping.
            self.conn
                .execute("DELETE FROM pages_fts WHERE page_id=?1", [id])?;
        }
        self.insert_search_row(id, title, content)
    }

    fn insert_search_row(&self, id: &str, title: &str, content: &str) -> Result<()> {
        self.conn.execute(
            "INSERT INTO pages_fts(page_id,title,content) VALUES (?1,?2,?3)",
            params![id, title, content],
        )?;
        let rowid = self.conn.last_insert_rowid();
        self.conn.execute(
            "INSERT INTO page_search_rows(page_id,fts_rowid) VALUES (?1,?2)
             ON CONFLICT(page_id) DO UPDATE SET fts_rowid=excluded.fts_rowid",
            params![id, rowid],
        )?;
        Ok(())
    }

    pub fn data_version(&self) -> Result<i64> {
        Ok(self
            .conn
            .query_row("PRAGMA data_version", [], |r| r.get(0))?)
    }

    pub fn page_cover(
        &self,
        id: &str,
        legacy_cover: Option<&PageCover>,
    ) -> Result<Option<PageCover>> {
        if let Some(legacy) = legacy_cover {
            legacy.validate()?;
            self.conn.execute(
                "INSERT INTO page_covers(page_id,src,y)
                 SELECT id,?2,?3 FROM pages WHERE id=?1 AND deleted_at IS NULL
                 ON CONFLICT(page_id) DO NOTHING",
                params![id, legacy.src, legacy.y],
            )?;
        }
        Ok(self
            .conn
            .query_row(
                "SELECT c.src,c.y FROM page_covers c JOIN pages p ON p.id=c.page_id
                 WHERE p.id=?1 AND p.deleted_at IS NULL AND c.src IS NOT NULL",
                [id],
                |row| {
                    Ok(PageCover {
                        src: row.get(0)?,
                        y: row.get(1)?,
                    })
                },
            )
            .optional()?)
    }

    pub fn set_page_cover(&self, id: &str, cover: Option<&PageCover>) -> Result<()> {
        if let Some(cover) = cover {
            cover.validate()?;
        }
        // Keep an empty row after removal so a legacy copy cannot restore the image.
        let (src, y) = cover.map_or((None, 50.0), |value| (Some(value.src.as_str()), value.y));
        let affected = self.conn.execute(
            "INSERT INTO page_covers(page_id,src,y)
             SELECT id,?2,?3 FROM pages WHERE id=?1 AND deleted_at IS NULL
             ON CONFLICT(page_id) DO UPDATE SET src=excluded.src,y=excluded.y",
            params![id, src, y],
        )?;
        if affected == 0 {
            return Err(CoreError::NotFound);
        }
        Ok(())
    }
}

fn row_page(row: &rusqlite::Row<'_>) -> rusqlite::Result<Page> {
    Ok(Page {
        id: row.get(0)?,
        parent_id: row.get(1)?,
        title: row.get(2)?,
        content: row.get(3)?,
        updated_at: row.get(4)?,
        favorite: row.get(5)?,
        deleted_at: row.get(6)?,
    })
}

fn block_kind(block: &Block) -> &'static str {
    match block {
        Block::Paragraph(_) => "paragraph",
        Block::Heading { .. } => "heading",
        Block::Task { .. } => "task",
        Block::Toggle { .. } => "toggle",
        Block::Callout(_) => "callout",
        Block::BulletedList(_) => "bulleted_list",
        Block::NumberedList { .. } => "numbered_list",
        Block::Quote(_) => "quote",
        Block::Code { .. } => "code",
        Block::Image { .. } => "image",
        Block::Divider => "divider",
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn markdown_block_round_trip() {
        let source = "# Title\n\n- [x] done\n- item\n\n> quoted\n\n```rs\nlet a = 1;\n```\n\n---";
        let blocks = markdown_to_blocks(source);
        assert_eq!(
            blocks[0],
            Block::Heading {
                level: 1,
                text: "Title".into()
            }
        );
        assert_eq!(blocks_to_markdown(&blocks), source);
    }

    #[test]
    fn create_search_update_delete_and_cycle_guard() {
        let db = Store::in_memory().unwrap();
        let root = db.create_page("Root", None, "alpha content").unwrap();
        let child = db
            .create_page("Child", Some(&root.id), "nested memo")
            .unwrap();
        assert_eq!(db.search_pages("alpha").unwrap().len(), 1);
        assert!(matches!(
            db.update_page(&root.id, None, None, Some(Some(&child.id))),
            Err(CoreError::Cycle)
        ));
        db.append_to_page(&child.id, "second line").unwrap();
        assert!(db
            .get_page(&child.id)
            .unwrap()
            .content
            .contains("second line"));
        db.delete_page(&root.id).unwrap();
        assert!(db.get_page(&child.id).is_err());
    }

    #[test]
    fn restoring_a_parent_keeps_separately_deleted_children_in_trash() {
        let db = Store::in_memory().unwrap();
        let root = db.create_page("Root", None, "").unwrap();
        let child = db.create_page("Child", Some(&root.id), "").unwrap();
        let sibling = db.create_page("Sibling", Some(&root.id), "").unwrap();
        let grandchild = db.create_page("Grandchild", Some(&child.id), "").unwrap();
        db.delete_page(&child.id).unwrap();
        db.delete_page(&root.id).unwrap();

        // Distinct deletions can occur in the same millisecond.
        db.conn
            .execute("UPDATE pages SET deleted_at='2026-12-14T00:00:00.000Z'", [])
            .unwrap();
        db.restore_page(&root.id).unwrap();
        assert!(db.get_page(&sibling.id).is_ok());
        assert!(matches!(db.get_page(&child.id), Err(CoreError::NotFound)));
        assert!(matches!(
            db.get_page(&grandchild.id),
            Err(CoreError::NotFound)
        ));
        assert_eq!(db.list_trash().unwrap()[0].id, child.id);

        db.restore_page(&child.id).unwrap();
        assert!(db.get_page(&grandchild.id).is_ok());
        assert!(db.list_trash().unwrap().is_empty());
    }

    #[test]
    fn restores_a_subtree_deleted_before_the_trash_root_migration() {
        let db = Store::in_memory().unwrap();
        let root = db.create_page("Root", None, "").unwrap();
        let child = db.create_page("Child", Some(&root.id), "").unwrap();
        db.conn
            .execute_batch(
                "UPDATE pages SET deleted_at='2026-12-14T00:00:00.000Z';
                 ALTER TABLE pages DROP COLUMN trash_root_id;
                 DELETE FROM schema_migrations WHERE version=8;",
            )
            .unwrap();
        let db = Store::configure(db.conn).unwrap();
        db.restore_page(&root.id).unwrap();
        assert!(db.get_page(&child.id).is_ok());
    }

    #[test]
    fn search_row_migration_preserves_a_v1_database_and_repairs_legacy_writes() {
        let db = Store::in_memory().unwrap();
        let page = db.create_page("Antes", None, "texto antigo").unwrap();
        let neighbor = db.create_page("Vizinha", None, "inalterada").unwrap();
        db.conn
            .execute_batch(
                "DROP TABLE page_search_rows; DELETE FROM schema_migrations WHERE version=2;",
            )
            .unwrap();
        let db = Store::configure(db.conn).unwrap();
        assert_eq!(db.search_pages("antigo").unwrap(), vec![page.clone()]);
        let mapped = || {
            db.conn
                .query_row(
                    "SELECT fts_rowid FROM page_search_rows WHERE page_id=?1",
                    [&page.id],
                    |row| row.get::<_, i64>(0),
                )
                .unwrap()
        };
        let before = mapped();
        db.conn
            .execute("DELETE FROM pages_fts WHERE page_id=?1", [&page.id])
            .unwrap();
        db.conn
            .execute(
                "INSERT INTO pages_fts(rowid,page_id,title,content) VALUES (?1,?2,?3,?4)",
                params![before + 100, page.id, page.title, page.content],
            )
            .unwrap();
        assert_eq!(mapped(), before);
        let updated = db
            .replace_page_content(&page.id, "texto atualizado")
            .unwrap();
        assert!(db.search_pages("antigo").unwrap().is_empty());
        assert_eq!(db.search_pages("atualizado").unwrap(), vec![updated]);
        assert_eq!(db.search_pages("inalterada").unwrap(), vec![neighbor]);
        let actual: i64 = db
            .conn
            .query_row(
                "SELECT rowid FROM pages_fts WHERE page_id=?1",
                [&page.id],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(mapped(), actual);
    }

    #[test]
    fn page_cover_import_is_idempotent_and_removal_survives_old_copies() {
        let db = Store::in_memory().unwrap();
        let parent = db.create_page("Pai", None, "").unwrap();
        let page = db.create_page("Filha", Some(&parent.id), "Nota").unwrap();
        let legacy = PageCover {
            src: "https://example.com/legacy.png".into(),
            y: 32.0,
        };
        let edited = PageCover {
            src: "data:image/jpeg;base64,example".into(),
            y: 72.0,
        };
        assert_eq!(
            db.page_cover(&page.id, Some(&legacy)).unwrap(),
            Some(legacy.clone())
        );
        db.set_page_cover(&page.id, Some(&edited)).unwrap();
        assert_eq!(
            db.page_cover(&page.id, Some(&legacy)).unwrap(),
            Some(edited.clone())
        );
        assert_eq!(db.get_page(&page.id).unwrap(), page);
        db.set_page_cover(&page.id, None).unwrap();
        assert_eq!(db.page_cover(&page.id, Some(&legacy)).unwrap(), None);
        assert!(matches!(
            db.set_page_cover(
                &page.id,
                Some(&PageCover {
                    src: "file:///private/image.png".into(),
                    y: 50.0
                })
            ),
            Err(CoreError::InvalidCover)
        ));
        db.set_page_cover(&page.id, Some(&edited)).unwrap();
        db.delete_page(&parent.id).unwrap();
        assert_eq!(db.page_cover(&page.id, None).unwrap(), None);
        assert_eq!(db.page_cover(&page.id, Some(&legacy)).unwrap(), None);
        assert!(matches!(
            db.set_page_cover(&page.id, Some(&edited)),
            Err(CoreError::NotFound)
        ));
        db.restore_page(&parent.id).unwrap();
        assert_eq!(db.page_cover(&page.id, None).unwrap(), Some(edited));
    }
}
