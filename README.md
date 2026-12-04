<div align="center">
  <img src="src-tauri/icons/icon.png" width="96" alt="Memobot notebook mascot" />
  <h1>Memobot</h1>
  <p><strong>Your notes, ideas, and calculations — in a space that stays yours.</strong></p>
  <p>A local-first desktop notebook with an optional AI assistant.</p>
  <p>
    <a href="https://github.com/richasdev/memobot/issues">Issues</a> ·
    <a href="MANUAL.md">User manual</a> ·
    <a href="site/">Project website</a>
  </p>
</div>

<p align="center">
  <img src="site/public/og.png" alt="Memobot — offline notes. Your data stays on your computer." width="100%" />
</p>

> Memobot is a notebook for people who want flexible pages without making their notes depend on an account or a hosted service. Write and search offline; connect an AI provider only when you choose.

## Why Memobot?

Your notes are stored in a local SQLite database on your computer. The desktop app and the optional MCP server share the same Rust core, so your notes remain available to you and to tools you explicitly connect. There is no account or hosted notes service to set up.

AI is optional. Connect a local model through Ollama or LM Studio, or configure a remote provider. Remote providers receive your prompt and, when you enable page context, the current page content.

## What you can do

| Organize | Write | Work with your data |
| --- | --- | --- |
| Nested pages, favorites, search, trash, and version history | Markdown blocks for headings, lists, tasks, quotes, callouts, code, images, tables, and charts | Calculate table values and formulas, and visualize linked data |
| Import and export Markdown; create local backups | Create and rearrange pages from the editor | Connect Claude through the MCP server to search and edit pages |

## How it fits together

```mermaid
flowchart LR
  Desktop[Memobot desktop app]
  MCP[Optional MCP server]
  Core[Shared Rust core]
  DB[(Local SQLite database)]
  AI[Optional AI provider<br/>Ollama · LM Studio · remote]

  Desktop --> Core
  MCP --> Core
  Core --> DB
  Desktop -. configured prompts .-> AI
```

The app can edit and search notes offline. AI requests to a remote provider need an internet connection; a local model needs its local service to be running.

## Get started

### Build the desktop app

The current development guide targets macOS 12 or later and requires Xcode Command Line Tools, Rust, and Node.js 20 or later.

```sh
git clone https://github.com/richasdev/memobot.git
cd memobot
npm install
npm run tauri dev
```

To build a macOS app bundle for your current architecture:

```sh
npm run tauri build
```

For a universal Apple Silicon + Intel build, install both Rust targets and run `npm run build:universal`.

### Preview the interface in a browser

```sh
npm run dev
```

The browser preview uses `localStorage` as a demo store. Use `npm run tauri dev` to work with the desktop app and its SQLite database.

### Run the MCP server

Build the server executable:

```sh
cargo build --release -p memobot-mcp
```

Then add the executable to your MCP client's configuration. For Claude Desktop, replace the paths below with absolute paths on your computer:

```json
{
  "mcpServers": {
    "memobot": {
      "command": "/absolute/path/to/memobot/target/release/memobot-mcp",
      "env": {
        "MEMOBOT_DB_PATH": "/Users/you/Library/Application Support/Memobot/memobot.db"
      }
    }
  }
}
```

On macOS, the default database path is `~/Library/Application Support/Memobot/memobot.db`. `MEMOBOT_DB_PATH` can override the MCP server's database path. See the [user manual](MANUAL.md) for more about the app, providers, and MCP setup.

## Development checks

```sh
cargo fmt --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
npm run build
```

The marketing and download site lives in [`site/`](site/README.md). It is built with React, Anime.js, and Motion, and includes nine languages.

## Contributing

Thanks for helping make Memobot better. For a small fix, you can start with a focused pull request. For a larger change, search the [open issues](https://github.com/richasdev/memobot/issues?q=is%3Aissue+is%3Aopen) first and discuss the scope before investing in implementation.

1. **Create a branch** from `main` with a short, descriptive name, such as `fix/editor-focus` or `feat/site-motion`.
2. **Keep the change focused.** The desktop UI is in `web/` and `src-tauri/`; shared Rust logic and persistence are in `crates/`; the React marketing site is in `site/`.
3. **Check your work.** Run the relevant commands in [Development checks](#development-checks), and include the results in your pull request. For visual changes, include desktop and narrow-screen screenshots where useful.
4. **Update documentation and translations** when behavior or user-facing text changes. Site translations live in `site/src/i18n.ts`.
5. **Open a pull request to `main`.** Explain the problem, the change, how you validated it, and any remaining limitations. Link a related issue and include screenshots for visual changes.
6. **Respond to review.** Resolve agreed findings on the same branch and request another review after pushing the fix.
7. **Merge after approval** and after required checks and blocking review comments are resolved. Do not push directly to `main`.

Please keep personal notes, local databases, credentials, and API keys out of commits and pull request attachments.

## Project status

Memobot is under active development. Check the [releases page](https://github.com/richasdev/memobot/releases) for published builds and their platform and signing details, and the [issue tracker](https://github.com/richasdev/memobot/issues) for current work.

---

<p align="center"><sub>Made for thoughtful notes, with your data close at hand.</sub></p>
