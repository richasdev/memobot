<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.png">
    <img src="docs/assets/banner-light.png" alt="Memobot — calm, local-first notes for macOS that Claude can read and write" width="100%">
  </picture>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#use-it-with-claude-mcp">Claude MCP</a> ·
  <a href="#features">Features</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#development">Development</a>
</p>

<p align="center">
  <img alt="macOS 12+" src="https://img.shields.io/badge/macOS-12%2B-111111?logo=apple&logoColor=white">
  <img alt="Tauri 2" src="https://img.shields.io/badge/Tauri-2-111111?logo=tauri&logoColor=white">
  <img alt="SolidJS" src="https://img.shields.io/badge/SolidJS-111111?logo=solid&logoColor=white">
  <img alt="SQLite" src="https://img.shields.io/badge/SQLite-local-111111?logo=sqlite&logoColor=white">
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-111111">
</p>

Memobot is a notes app for people who just want to open a page and write. Every page has one title, then plain text that you can turn into lists, tasks, quotes or code when you need them. Your notes live in a SQLite file on your Mac, so nothing waits on a server.

The same Rust core powers the desktop app and a standalone **MCP server**, so Claude (or any MCP client) can search, read and update the exact same notes you see on screen.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/editor-dark.png">
    <img src="docs/assets/editor-light.png" alt="The Memobot editor: a page with a cover, one title, a heading, a bullet list and tasks, next to a sidebar of nested pages" width="100%">
  </picture>
</p>

> [!NOTE]
> Memobot is an early MVP. Nested pages, the block editor, local search, quiet autosave, SQLite persistence and the MCP tools work today. Multi-device sync and databases are not included yet. The interface is currently in Brazilian Portuguese.

## Features

**Write first, format later.** A new page shows only its title. Press <kbd>Enter</kbd> and start typing. Type `/` for blocks, or use Markdown shortcuts: `## ` for a subtitle, `- ` for a list, `[] ` for a task, `> ` for a quote.

**Keyboard that behaves like you expect.** <kbd>Enter</kbd> splits a block and continues lists, <kbd>Backspace</kbd> at the start of a block undoes its type and then merges it with the one above, and the arrow keys move between blocks and up to the title.

**Plain Markdown underneath.** Every page is stored as Markdown. Switch any page between the block editor and a raw Markdown view, and import or export `.md` files.

**Live tables, charts and math.** Reading mode renders GFM tables with formulas such as `=B1*C1` or `=sum(D1:D3)`, chart blocks (line, bar, area, pie, donut) and KaTeX math.

<p align="center">
  <img src="docs/assets/reader.png" alt="Reading mode showing a budget table whose totals are calculated from formulas, and a line chart drawn from a chart block" width="100%">
</p>

**Organized without effort.** Nest pages in the sidebar and drag them around, pin favorites, add a cover, start from templates, and restore deleted pages from the trash or older versions from the page history.

**Quiet autosave.** Changes are written in the background after a short pause and before you switch pages or close the app. In the Markdown view, <kbd>⌘</kbd><kbd>S</kbd> also saves right away.

**AI that you choose.** Ask the built-in assistant (<kbd>⌘</kbd><kbd>J</kbd>) about the current page using OpenAI, Anthropic, Google, OpenRouter, Groq or Mistral with your own key, or keep everything on your Mac with Ollama or LM Studio.

### Shortcuts

| Shortcut | Action |
| --- | --- |
| <kbd>⌘</kbd><kbd>N</kbd> | New page |
| <kbd>⌘</kbd><kbd>⇧</kbd><kbd>N</kbd> | New page from a template |
| <kbd>⌘</kbd><kbd>K</kbd> | Search pages |
| <kbd>⌘</kbd><kbd>E</kbd> | Switch between editing and reading |
| <kbd>⌘</kbd><kbd>&#92;</kbd> | Show or hide the sidebar |
| <kbd>⌘</kbd><kbd>J</kbd> | Open the assistant |
| <kbd>⌘</kbd><kbd>S</kbd> | Save now (Markdown view) |

## Quick start

You need macOS 12 or later, Xcode Command Line Tools, Rust and Node.js 20+.

```sh
git clone https://github.com/richasdev/memobot.git
cd memobot
npm install
npm run tauri dev
```

Prefer to try the interface without Rust? `npm run dev` runs it in the browser and keeps notes in that browser's `localStorage`.

### Build the app

```sh
# Current architecture
npm run tauri build

# Universal build for Apple Silicon and Intel
rustup target add aarch64-apple-darwin x86_64-apple-darwin
npm run build:universal
```

The bundle targets `.app` and `.dmg`. Personal builds are unsigned, so Gatekeeper may warn the first time you open one. Signed and notarized distribution needs an Apple Developer ID certificate and notarization credentials.

## Use it with Claude (MCP)

The MCP server uses the Rust [`rmcp`](https://github.com/modelcontextprotocol/rust-sdk) SDK and the same page model and SQLite database as the app (`crates/core`). Its tools list, read, search, create, append to, replace, update and delete pages.

```mermaid
flowchart LR
  App["Memobot app<br/>(Tauri + SolidJS)"] --> Core["crates/core<br/>(Rust)"]
  MCP["memobot-mcp<br/>(stdio server)"] --> Core
  Core --> DB[("memobot.db<br/>SQLite · WAL")]
  Claude["Claude Desktop,<br/>Claude Code or any MCP client"] <--> MCP
```

Build the server:

```sh
cargo build --release -p memobot-mcp
```

Add it to `claude_desktop_config.json`, replacing the path with the absolute path on your Mac:

```json
{
  "mcpServers": {
    "memobot": {
      "command": "/absolute/path/to/memobot/target/release/memobot-mcp"
    }
  }
}
```

Or register it with Claude Code:

```sh
claude mcp add memobot -- /absolute/path/to/memobot/target/release/memobot-mcp
```

On macOS both the app and the server use the default database, so no extra setup is needed. To use a **custom database**, set `MEMOBOT_DB_PATH` to the same file for both processes: in the app's environment, and in the server's, through `"env": { "MEMOBOT_DB_PATH": "/path/to/memobot.db" }` in the JSON config or with Claude Code:

```sh
claude mcp add memobot --env MEMOBOT_DB_PATH=/path/to/memobot.db -- /absolute/path/to/memobot/target/release/memobot-mcp
```

Logs and diagnostics go to stderr; stdout is reserved for MCP messages.

## Where your notes live

On macOS, the app and the MCP server share `~/Library/Application Support/Memobot/memobot.db`, with SQLite WAL mode enabled. On other systems the app falls back to Tauri's application-data directory and the MCP process uses the platform data directory. `MEMOBOT_DB_PATH` overrides the path in either process; set it to the same file in both so they share one database.

## Privacy

Memobot has no account, no server of its own, no analytics and no telemetry. Notes, search and editing work offline.

- The native app keeps your notes in its local SQLite database. The browser preview keeps them in that browser's `localStorage`.
- Remote AI providers receive your message together with the recent conversation history, and the current page only when you choose to attach it. They need an internet connection.
- Local providers (Ollama, LM Studio) only talk to the endpoint you configure on your machine.

## Development

```sh
cargo fmt --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
npm run build
```

The project is a Cargo workspace (`crates/core`, `crates/mcp`, `src-tauri`) plus the SolidJS front end in `web/`. The [user manual](MANUAL.md) covers desktop features. The [website guide](site/README.md) explains how to run the multilingual site.

## Contributing

Thanks for helping make Memobot better. For a small fix, you can start with a focused pull request. For a larger change, search the [open issues](https://github.com/richasdev/memobot/issues?q=is%3Aissue+is%3Aopen) first and discuss the scope before investing in implementation.

1. **Create a branch** from `main` with a short, descriptive name, such as `fix/editor-focus` or `feat/site-motion`.
2. **Keep the change focused.** The desktop UI is in `web/` and `src-tauri/`; shared Rust logic and persistence are in `crates/`; the React marketing site is in `site/`.
3. **Check your work.** Run the relevant commands in [Development](#development), and include the results in your pull request. For visual changes, include desktop and narrow-screen screenshots where useful.
4. **Update documentation and translations** when behavior or user-facing text changes. Site translations live in `site/src/i18n.ts`.
5. **Open a pull request to `main`.** Explain the problem, the change, how you validated it, and any remaining limitations. Link a related issue and include screenshots for visual changes.
6. **Respond to review.** Resolve agreed findings on the same branch and request another review after pushing the fix.
7. **Merge after approval** and after required checks and blocking review comments are resolved. Do not push directly to `main`.

Please keep personal notes, local databases, credentials, and API keys out of commits and pull request attachments.

Write pull requests and reviews in English.

## License

MIT, as declared in `Cargo.toml`.
