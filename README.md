# PowerShell Docs

https://github.com/user-attachments/assets/92e746f7-2eab-4086-a0b7-e0f5bedd666b

An interactive directory and **read-only MCP server** for **2,530+ PowerShell scripts across 27 categories**. Find a script, review safety badges, adjust parameters, copy a one-liner or download `.ps1`, and save favorites in your local toolkit.

## Features

- **2,530+ scripts across 27 categories** (Active Directory, AWS, Azure, Citrix, Containers, Exchange, Hyper-V, Microsoft Graph, Network, O365, Security, VMware, Windows, and more)
- **Auto-parsed Safety & Prerequisite Badges:** Detects `#Requires -RunAsAdministrator`, external modules, PowerShell version requirements, and potentially destructive cmdlets
- **Interactive Parameter Playground:** Real-time script preview with safe PowerShell `$` variable handling, switch toggles, **Copy Script**, **Copy One-Liner**, and **Download `.ps1`**
- **My Toolkit Bookmarks:** Save go-to scripts locally in your browser with JSON export
- **Read-Only MCP Server (`mcp/`):** Let Antigravity, Claude Desktop, Claude Code, or Cursor search, safety-audit, and parameterize scripts without executing shell commands

## Development

```bash
npm install
npm run dev
```

## Testing & Build

```bash
npm test
npm run build
npm run preview
```

Output builds to `docs/.vitepress/dist/`.

## Read-Only MCP Server

Start the stdio MCP server locally:

```bash
npm run generate-manifest
npm run mcp
```

Add to your MCP client configuration (`mcp_config.json`):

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

See [docs/mcp.md](docs/mcp.md) for full tool and resource documentation.

## License

MIT. See [LICENSE](LICENSE).
