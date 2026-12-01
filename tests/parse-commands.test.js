import { describe, it, expect } from 'vitest';
import path from 'path';
import { parseScriptContent, analyzeSafety, buildCategoriesSummary } from '../scripts/parse-commands.js';

describe('parse-commands safety and path parsing', () => {
  it('stores relative POSIX paths without leaking OS prefixes', () => {
    const baseDir = path.resolve('ps-scripts');
    const filePath = path.join(baseDir, 'ActiveDirectory', 'Add-ComputerToGroup.ps1');
    const parsed = parseScriptContent(
      `<#\n.SYNOPSIS\nAdds computer to group\n#>\n#Requires -Modules ActiveDirectory\nparam([string]$Name = "PC01")\nWrite-Output $Name`,
      filePath,
      baseDir
    );

    expect(parsed.relativePath).toBe('ActiveDirectory/Add-ComputerToGroup.ps1');
    expect(parsed.relativePath).not.toMatch(/^[A-Za-z]:|^\//);
    expect(parsed.path).toBeUndefined();
    expect(parsed.requirements).toEqual(['-Modules ActiveDirectory']);
    expect(parsed.safety.modules).toContain('ActiveDirectory');
    expect(parsed.safety.riskLevel).toBe('caution');
  });

  it('detects administrator requirement, version, modules, and destructive cmdlets', () => {
    const content = `
#Requires -Version 5.1
#Requires -RunAsAdministrator
#Requires -Modules ActiveDirectory, NetSecurity
Import-Module Az.Accounts
Remove-Item -Path C:\\Temp\\old -Recurse -Force
Stop-Service -Name Spooler
`;
    const safety = analyzeSafety(content, [
      '-Version 5.1',
      '-RunAsAdministrator',
      '-Modules ActiveDirectory, NetSecurity',
    ]);

    expect(safety.requiresAdmin).toBe(true);
    expect(safety.psVersion).toBe('5.1');
    expect(safety.modules).toEqual(['ActiveDirectory', 'Az.Accounts', 'NetSecurity']);
    expect(safety.destructiveCmdlets).toEqual(['Remove-Item', 'Stop-Service']);
    expect(safety.riskLevel).toBe('high');
  });

  it('ignores destructive cmdlets mentioned only inside comments', () => {
    const content = `
<#
.DESCRIPTION
Does not call Remove-Item or Format-Volume.
#>
# Stop-Service is only mentioned in this comment
Get-Service -Name Spooler
`;
    const safety = analyzeSafety(content, []);

    expect(safety.destructiveCmdlets).toEqual([]);
    expect(safety.requiresAdmin).toBe(false);
    expect(safety.riskLevel).toBe('safe');
  });

  it('builds category summaries with accurate risk counts including AWS and Containers', () => {
    const summary = buildCategoriesSummary([
      { id: 'a', category: 'AWS', safety: { requiresAdmin: false, destructiveCmdlets: [] } },
      { id: 'b', category: 'Containers', safety: { requiresAdmin: true, destructiveCmdlets: ['Remove-Item'] } },
      { id: 'c', category: 'Containers', safety: { requiresAdmin: false, destructiveCmdlets: [] } },
    ]);

    expect(summary[0].name).toBe('Containers');
    expect(summary[0].count).toBe(2);
    expect(summary[0].adminCount).toBe(1);
    expect(summary[0].destructiveCount).toBe(1);
    expect(summary[1].name).toBe('AWS');
    expect(summary[1].label).toBe('AWS Cloud');
  });
});
