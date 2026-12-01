import { describe, it, expect } from 'vitest';
import { renderParameterizedScript, buildOneLiner } from '../scripts/script-renderer.js';

describe('script-renderer', () => {
  it('preserves PowerShell dollar-sign variables without String.replace corruption', () => {
    const code = 'param([string]$Path = "C:\\Temp")\nGet-ChildItem -Path $Path';
    const params = [{ name: 'Path', type: 'string', defaultValue: 'C:\\Temp' }];
    const rendered = renderParameterizedScript(code, params, { Path: '$env:USERPROFILE\\Logs' });

    expect(rendered).toContain('$Path = "$env:USERPROFILE\\Logs"');
  });

  it('injects values for parameters that have no default value', () => {
    const code = 'param(\n  [string]$ComputerName,\n  [switch]$Force\n)\nGet-Service -ComputerName $ComputerName';
    const params = [
      { name: 'ComputerName', type: 'string', defaultValue: '' },
      { name: 'Force', type: 'switch', defaultValue: '' },
    ];
    const rendered = renderParameterizedScript(code, params, {
      ComputerName: 'SRV-01',
      Force: true,
    });

    expect(rendered).toContain("[string]$ComputerName = 'SRV-01'");
    expect(rendered).toContain('[switch]$Force = $true');
  });

  it('escapes single quotes in strings safely', () => {
    const code = "param([string]$Message = 'hello')\nWrite-Output $Message";
    const params = [{ name: 'Message', type: 'string', defaultValue: 'hello' }];
    const rendered = renderParameterizedScript(code, params, { Message: "it's ok" });

    expect(rendered).toContain("$Message = 'it''s ok'");
  });

  it('builds a clean PowerShell one-liner with escaped arguments', () => {
    const params = [
      { name: 'ComputerName', type: 'string', defaultValue: 'localhost' },
      { name: 'RetryCount', type: 'int', defaultValue: '3' },
      { name: 'Force', type: 'switch', defaultValue: '' },
    ];
    const oneLiner = buildOneLiner('Restart-Spooler', params, {
      ComputerName: "web'01",
      RetryCount: 5,
      Force: true,
    });

    expect(oneLiner).toBe("pwsh -NoProfile -ExecutionPolicy Bypass -File \".\\Restart-Spooler.ps1\" -ComputerName 'web''01' -RetryCount 5 -Force");
  });
});
