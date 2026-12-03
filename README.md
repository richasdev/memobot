# Memobot

Memobot is a local-first notes app for macOS, built with Tauri 2, SolidJS and SQLite. The desktop app and the standalone MCP server share the same Rust core and database. Notes stay on the Mac. Notes, search and editing work offline; AI providers that use a remote API require internet. Local models can run through Ollama or LM Studio on your computer.

> Current status: early notes MVP. Nested pages, the block editor, local search, autosave, SQLite persistence, and the notes MCP tools are in place. Databases and multi-device sync are not included.

## Requirements

- macOS 12 or later, Xcode Command Line Tools, Rust, Node.js 20+
- `npm install`

## Run

```sh
npm install
npm run tauri dev
```

For the browser-only UI (uses localStorage as a mock store):

```sh
npm run dev
```

Create a release bundle for the current architecture:

```sh
npm run tauri build
```

Create a universal Apple Silicon + Intel bundle (install both Rust targets first):

```sh
rustup target add aarch64-apple-darwin x86_64-apple-darwin
npm run build:universal
```

The Tauri bundle targets `.app` and `.dmg`. Signed and notarized distribution requires an Apple Developer ID certificate and Apple notarization credentials. Gatekeeper may warn when launching an unsigned personal build.

## Data

On macOS, the app and MCP server both use `~/Library/Application Support/Memobot/memobot.db`. SQLite WAL mode is enabled. On other systems the app falls back to Tauri's application-data directory; the MCP process uses the platform data directory. `MEMOBOT_DB_PATH` can override the MCP path.

## Claude MCP

The server uses the Rust `rmcp` SDK so MCP and Tauri use the same SQLite and page model from `crates/core`.

Build the stdio executable:

```sh
cargo build --release -p memobot-mcp
```

Add it to `claude_desktop_config.json` (replace the path with the absolute path on your Mac):

```json
{
  "mcpServers": {
    "memobot": {
      "command": "/absolute/path/to/memobot/target/release/memobot-mcp",
      "env": { "MEMOBOT_DB_PATH": "/Users/you/Library/Application Support/Memobot/memobot.db" }
    }
  }
}
```

Or register it from a terminal:

```sh
claude mcp add memobot -- /absolute/path/to/memobot/target/release/memobot-mcp
```

The tools cover listing, reading, searching, creating, appending to, replacing, updating, and deleting pages. Logs and diagnostics go to stderr; stdout is reserved for MCP messages. `MEMOBOT_DB_PATH` is recommended in the CLI form too, so the server opens the same database as the app.

## Editor

- `Cmd+N`: create a page; `Cmd+K`: search; `Cmd+\`: toggle the sidebar.
- Notes are plain Markdown. The edit area supports Japanese and Portuguese input through the native browser text area and stores pasted text as plain text.
- Changes autosave after a short pause; `Cmd+S` saves immediately.

## Development checks

```sh
cargo fmt --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
npm run build
```

## Privacy

The app has no account, network server, analytics, or telemetry. The browser-only preview stores data in that browser's localStorage; the native app stores it in its local SQLite database. Remote AI providers receive the message and, only when enabled, the current page context. Local providers use the configured local endpoint.
