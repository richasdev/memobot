#!/usr/bin/env python3
"""Exercise the MCP stdio lifecycle against an isolated SQLite database."""
import json
import os
import select
import subprocess
import sys
import tempfile


def read_response(process, wanted_id):
    while True:
        ready, _, _ = select.select([process.stdout], [], [], 8)
        if not ready:
            raise TimeoutError(f"Timed out waiting for JSON-RPC response {wanted_id}")
        line = process.stdout.readline()
        if not line:
            raise RuntimeError(f"MCP process exited: {process.stderr.read()}")
        response = json.loads(line)
        if response.get("id") == wanted_id:
            if "error" in response:
                raise RuntimeError(response["error"])
            return response["result"]


def send(process, message):
    process.stdin.write(json.dumps(message) + "\n")
    process.stdin.flush()


def main():
    binary = sys.argv[1] if len(sys.argv) > 1 else "target/debug/memobot-mcp"
    with tempfile.TemporaryDirectory(prefix="memobot-mcp-smoke-") as directory:
        env = os.environ.copy()
        env.setdefault("MEMOBOT_DB_PATH", os.path.join(directory, "smoke.db"))
        process = subprocess.Popen([binary], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                   stderr=subprocess.PIPE, text=True, bufsize=1, env=env)
        try:
            send(process, {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {
                "protocolVersion": "2025-03-26", "capabilities": {}, "clientInfo": {"name": "smoke", "version": "1"}}})
            init = read_response(process, 1)
            send(process, {"jsonrpc": "2.0", "method": "notifications/initialized"})
            send(process, {"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
            tools = read_response(process, 2)["tools"]
            names = {tool["name"] for tool in tools}
            required = {"list_pages", "get_page", "search_pages", "create_page", "append_to_page",
                        "replace_page_content", "update_page", "delete_page"}
            assert required <= names, f"Missing MCP tools: {required - names}"
            send(process, {"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {
                "name": "create_page", "arguments": {"title": "Smoke note", "content": "hello MCP"}}})
            created = read_response(process, 3)
            page = json.loads(created["content"][0]["text"])
            external_id = os.environ.get("MEMOBOT_SMOKE_UPDATE_ID")
            if external_id:
                send(process, {"jsonrpc": "2.0", "id": 5, "method": "tools/call", "params": {
                    "name": "update_page", "arguments": {"id": external_id, "content": "Conteúdo atualizado pelo MCP"}}})
                read_response(process, 5)
            send(process, {"jsonrpc": "2.0", "id": 4, "method": "tools/call", "params": {
                "name": "get_page", "arguments": {"id": external_id or page["id"]}}})
            fetched = read_response(process, 4)
            expected = "Conteúdo atualizado pelo MCP" if external_id else "hello MCP"
            assert json.loads(fetched["content"][0]["text"])["content"] == expected
            print(f"MCP smoke passed: initialize, tools/list ({len(names)} tools), create_page, get_page; {init['serverInfo']['name']}")
        finally:
            process.terminate()
            process.wait(timeout=3)


if __name__ == "__main__":
    main()
