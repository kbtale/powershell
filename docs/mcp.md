# Read-Only PowerShell MCP Server

Expose all **2,530+ curated PowerShell scripts across 27 categories** directly to AI coding agents via the Model Context Protocol (MCP).

> **Security First:** This MCP server is **strictly read-only**. It searches scripts, inspects administrator/module/destructive safety flags, and renders parameterized `.ps1` templates or escaped one-liners. It **never** executes PowerShell or spawns shell processes.

## Available Tools

| Tool | Description |
| :--- | :--- |
| `list_categories` | Returns all 27 categories with script counts, admin-required counts, and destructive-script counts. |
| `search_scripts` | Searches scripts by `query`, `category`, `module`, `requiresAdmin`, `safeOnly`, and `limit`. |
| `get_script` | Returns metadata, safety warnings, and rendered `.ps1` source or escaped one-liner for a given `id` and optional `params`. |
| `inspect_safety` | Returns a structured safety audit (`riskLevel`, `requiresAdmin`, `psVersion`, `modules`, `requirements`, and line-level destructive cmdlet matches). |

## Available Resources

- `powershell://categories`: Full category index with safety breakdowns.
- `powershell://script/{id}`: Full script source, parameters, and safety metadata.

## Quick Setup

Clone the repository and install dependencies once:

```bash
git clone https://github.com/kbtale/powershell.git
cd powershell
npm install
npm run generate-manifest
```

### Antigravity / Claude Desktop / Cursor (`mcp_config.json`)

```json
{
  "mcpServers": {
    "powershell-docs": {
      "command": "node",
      "args": ["/absolute/path/to/powershell/mcp/server.js"]
    }
  }
}
```

### Claude Code CLI

```bash
claude mcp add powershell-docs -- node /absolute/path/to/powershell/mcp/server.js
```

### Local Smoke Test

```bash
npm run mcp
```
