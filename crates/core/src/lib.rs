use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::{path::Path, time::Duration};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum CoreError {
    #[error("database error: {0}")]
    Database(#[from] rusqlite::Error),
    #[error("page not found")]
    NotFound,
    #[error("a page cannot be moved inside itself or one of its descendants")]
    Cycle,
}

pub type Result<T> = std::result::Result<T, CoreError>;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub struct Page {
    pub id: String,
    pub parent_id: Option<String>,
    pub title: String,
    pub content: String,
    pub updated_at: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
pub enum Block {
    Paragraph(String),
    Heading { level: u8, text: String },
    Task { checked: bool, text: String },
    BulletedList(String),
    NumberedList { number: u64, text: String },
    Quote(String),
    Code { language: String, content: String },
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
        if let Some(language) = trimmed.strip_prefix("```") {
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
            Block::BulletedList(text) => format!("- {text}"),
            Block::NumberedList { number, text } => format!("{number}. {text}"),
            Block::Quote(text) => format!("> {text}"),
            Block::Code { language, content } => format!("```{language}\n{content}\n```"),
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
        Ok(Self { conn })
    }

    pub fn list_pages(&self) -> Result<Vec<Page>> {
        let mut stmt = self.conn.prepare(
            "SELECT id,parent_id,title,content,updated_at FROM pages ORDER BY title COLLATE NOCASE",
        )?;
        let rows = stmt.query_map([], row_page)?;
        Ok(rows.collect::<std::result::Result<_, _>>()?)
    }

    pub fn get_page(&self, id: &str) -> Result<Page> {
        self.conn
            .query_row(
                "SELECT id,parent_id,title,content,updated_at FROM pages WHERE id=?1",
                [id],
                row_page,
            )
            .optional()?
            .ok_or(CoreError::NotFound)
    }

    pub fn create_page(&self, title: &str, parent_id: Option<&str>, content: &str) -> Result<Page> {
        if let Some(parent) = parent_id {
            self.get_page(parent)?;
        }
        let id = uuid::Uuid::new_v4().to_string();
        self.conn.execute(
            "INSERT INTO pages(id,parent_id,title,content) VALUES (?1,?2,?3,?4)",
            params![id, parent_id, title, content],
        )?;
        self.sync_fts(&id, title, content)?;
        self.get_page(&id)
    }

    pub fn update_page(
        &self,
        id: &str,
        title: Option<&str>,
        content: Option<&str>,
        parent_id: Option<Option<&str>>,
    ) -> Result<Page> {
        let old = self.get_page(id)?;
        let next_parent = parent_id.unwrap_or(old.parent_id.as_deref());
        if let Some(parent) = next_parent {
            if parent == id || self.is_descendant(parent, id)? {
                return Err(CoreError::Cycle);
            }
            self.get_page(parent)?;
        }
        let new_title = title.unwrap_or(&old.title);
        let new_content = content.unwrap_or(&old.content);
        self.conn.execute("UPDATE pages SET parent_id=?2,title=?3,content=?4,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?1", params![id,next_parent,new_title,new_content])?;
        self.sync_fts(id, new_title, new_content)?;
        self.get_page(id)
    }

    fn is_descendant(&self, possible_child: &str, ancestor: &str) -> Result<bool> {
        let found: i64 = self.conn.query_row("WITH RECURSIVE descendants(id) AS (SELECT id FROM pages WHERE parent_id=?1 UNION ALL SELECT p.id FROM pages p JOIN descendants d ON p.parent_id=d.id) SELECT EXISTS(SELECT 1 FROM descendants WHERE id=?2)", params![ancestor, possible_child], |r| r.get(0))?;
        Ok(found != 0)
    }

    pub fn delete_page(&self, id: &str) -> Result<()> {
        self.get_page(id)?;
        self.conn.execute("WITH RECURSIVE descendants(id) AS (SELECT id FROM pages WHERE id=?1 UNION ALL SELECT p.id FROM pages p JOIN descendants d ON p.parent_id=d.id) DELETE FROM pages_fts WHERE page_id IN (SELECT id FROM descendants)", [id])?;
        self.conn.execute("DELETE FROM pages WHERE id=?1", [id])?;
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
        let mut stmt = self.conn.prepare("SELECT p.id,p.parent_id,p.title,p.content,p.updated_at FROM pages p JOIN pages_fts f ON f.page_id=p.id WHERE pages_fts MATCH ?1 ORDER BY bm25(pages_fts),p.updated_at DESC LIMIT 100")?;
        let rows = stmt.query_map([escaped], row_page)?;
        Ok(rows.collect::<std::result::Result<_, _>>()?)
    }

    pub fn append_to_page(&self, id: &str, markdown: &str) -> Result<Page> {
        let page = self.get_page(id)?;
        let content = if page.content.is_empty() {
            markdown.to_string()
        } else {
            format!("{}\n\n{}", page.content, markdown)
        };
        self.update_page(id, None, Some(&content), None)
    }

    pub fn replace_page_content(&self, id: &str, markdown: &str) -> Result<Page> {
        self.update_page(id, None, Some(markdown), None)
    }

    fn sync_fts(&self, id: &str, title: &str, content: &str) -> Result<()> {
        self.conn
            .execute("DELETE FROM pages_fts WHERE page_id=?1", [id])?;
        self.conn.execute(
            "INSERT INTO pages_fts(page_id,title,content) VALUES (?1,?2,?3)",
            params![id, title, content],
        )?;
        Ok(())
    }

    pub fn data_version(&self) -> Result<i64> {
        Ok(self
            .conn
            .query_row("PRAGMA data_version", [], |r| r.get(0))?)
    }
}

fn row_page(row: &rusqlite::Row<'_>) -> rusqlite::Result<Page> {
    Ok(Page {
        id: row.get(0)?,
        parent_id: row.get(1)?,
        title: row.get(2)?,
        content: row.get(3)?,
        updated_at: row.get(4)?,
    })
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
    fn first_schema_migration_is_recorded() {
        let db = Store::in_memory().unwrap();
        let version: i64 = db
            .conn
            .query_row("SELECT MAX(version) FROM schema_migrations", [], |r| {
                r.get(0)
            })
            .unwrap();
        assert_eq!(version, 1);
    }
}
