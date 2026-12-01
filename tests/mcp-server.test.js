import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { listCategories, searchScripts, getScript, inspectSafety } from '../mcp/catalog.js';
import { createPowerShellMcpServer } from '../mcp/server.js';

describe('read-only PowerShell MCP catalog and server', () => {
  it('lists all 27 categories with 2,500+ total scripts', async () => {
    const res = await listCategories();
    expect(res.totalCategories).toBe(27);
    expect(res.totalScripts).toBeGreaterThan(2500);
    expect(res.categories.some((c) => c.name === 'AWS')).toBe(true);
    expect(res.categories.some((c) => c.name === 'Containers')).toBe(true);
  });

  it('searches scripts by query, category, and safeOnly filter', async () => {
    const res = await searchScripts({
      query: 'ActiveDirectory',
      category: 'ActiveDirectory',
      safeOnly: true,
      limit: 10,
    });
    expect(res.returned).toBeGreaterThan(0);
    expect(res.returned).toBeLessThanOrEqual(10);
    for (const item of res.results) {
      expect(item.category).toBe('ActiveDirectory');
      expect(item.destructiveCmdlets).toEqual([]);
    }
  });

  it('fetches and parameterizes a script with one-liner output and safety metadata', async () => {
    const res = await getScript({
      id: 'Add-ComputerToGroup',
      params: { DomainName: '$env:USERDNSDOMAIN', AuthType: 'Basic' },
      format: 'both',
    });
    expect(res).not.toBeNull();
    expect(res.id).toBe('Add-ComputerToGroup');
    expect(res.script).toContain('$env:USERDNSDOMAIN');
    expect(res.script).toContain('$AuthType = "Basic"');
    expect(res.oneLiner).toContain('Add-ComputerToGroup.ps1');
    expect(res.safety.modules).toContain('ActiveDirectory');
  });

  it('returns null for unknown script IDs', async () => {
    const missing = await getScript({ id: 'Definitely-Not-A-Real-Script-XYZ' });
    const missingSafety = await inspectSafety({ id: 'Definitely-Not-A-Real-Script-XYZ' });
    expect(missing).toBeNull();
    expect(missingSafety).toBeNull();
  });

  it('instantiates MCP server and never imports child_process in mcp/', () => {
    const server = createPowerShellMcpServer();
    expect(server).toBeDefined();

    const serverSrc = fs.readFileSync(path.resolve('mcp/server.js'), 'utf8');
    const catalogSrc = fs.readFileSync(path.resolve('mcp/catalog.js'), 'utf8');
    expect(serverSrc).not.toMatch(/child_process/);
    expect(catalogSrc).not.toMatch(/child_process/);
  });
});
