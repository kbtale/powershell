#!/usr/bin/env node
import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { listCategories, searchScripts, getScript, inspectSafety } from './catalog.js';

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export function createPowerShellMcpServer() {
  const server = new McpServer({
    name: 'powershell-docs-mcp',
    version: '1.0.0',
  });

  server.tool(
    'list_categories',
    'List all 27 PowerShell script categories with script, admin, and destructive counts.',
    {},
    READ_ONLY_ANNOTATIONS,
    async () => {
      const data = await listCategories();
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
      };
    }
  );

  server.tool(
    'search_scripts',
    'Search 2,530+ curated PowerShell scripts by keyword, category, module, or safety profile (read-only).',
    {
      query: z.string().optional().describe('Search keywords across script name, description, category, modules, and code'),
      category: z.string().optional().describe('Exact category name such as ActiveDirectory, Azure, Network, or O365'),
      module: z.string().optional().describe('Filter by required PowerShell module name'),
      requiresAdmin: z.boolean().optional().describe('Filter scripts that require administrator elevation'),
      safeOnly: z.boolean().optional().describe('Exclude scripts containing destructive cmdlets'),
      limit: z.number().int().min(1).max(50).optional().describe('Maximum number of scripts to return (default 20)'),
    },
    READ_ONLY_ANNOTATIONS,
    async (args) => {
      const data = await searchScripts(args);
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
      };
    }
  );

  server.tool(
    'get_script',
    'Fetch a PowerShell script with safety warnings and optionally render parameterized code or an escaped one-liner (never executes PowerShell).',
    {
      id: z.string().min(1).describe('Script identifier such as Add-ComputerToGroup'),
      params: z.record(z.union([z.string(), z.number(), z.boolean()])).optional().describe('Parameter overrides keyed by PowerShell parameter name'),
      format: z.enum(['script', 'oneliner', 'both']).optional().describe('Output format: script, oneliner, or both (default both)'),
    },
    READ_ONLY_ANNOTATIONS,
    async (args) => {
      const data = await getScript(args);
      if (!data) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Script not found: ${args.id}` }],
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
      };
    }
  );

  server.tool(
    'inspect_safety',
    'Inspect administrator requirements, PowerShell version, external modules, and line-level destructive cmdlet matches for a script.',
    {
      id: z.string().min(1).describe('Script identifier such as Add-ComputerToGroup'),
    },
    READ_ONLY_ANNOTATIONS,
    async (args) => {
      const data = await inspectSafety(args);
      if (!data) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Script not found: ${args.id}` }],
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
      };
    }
  );

  server.resource(
    'categories',
    'powershell://categories',
    { description: 'Summary of all PowerShell script categories and risk counts', mimeType: 'application/json' },
    async (uri) => {
      const data = await listCategories();
      return {
        contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(data, null, 2) }],
      };
    }
  );

  server.resource(
    'script',
    new ResourceTemplate('powershell://script/{id}', { list: undefined }),
    { description: 'Full PowerShell script source and safety metadata by ID', mimeType: 'application/json' },
    async (uri, { id }) => {
      const data = await getScript({ id: String(id), format: 'both' });
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(data || { error: `Script not found: ${id}` }, null, 2),
          },
        ],
      };
    }
  );

  return server;
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('server.js');
if (isDirectRun) {
  const server = createPowerShellMcpServer();
  const transport = new StdioServerTransport();
  server.connect(transport).catch((err) => {
    console.error('Failed to start powershell-docs-mcp:', err);
    process.exit(1);
  });
}
