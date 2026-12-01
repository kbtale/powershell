function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapePowerShellSingleQuoted(value) {
  return String(value).replace(/'/g, "''");
}

function escapePowerShellDoubleQuoted(value) {
  return String(value)
    .replace(/`/g, '``')
    .replace(/"/g, '`"')
    .replace(/\$/g, '`$');
}

export function isNumericType(type) {
  const normalized = String(type || '').toLowerCase();
  return ['int', 'int32', 'int64', 'long', 'decimal', 'double', 'float', 'single', 'byte'].includes(normalized);
}

export function isSwitchType(type) {
  return String(type || '').toLowerCase() === 'switch';
}

export function formatParamValue(param, value) {
  if (isSwitchType(param.type)) {
    return value ? '$true' : '$false';
  }
  if (isNumericType(param.type)) {
    const num = Number(value);
    return Number.isFinite(num) ? String(num) : '0';
  }
  const str = String(value ?? '');
  if (str.includes('$')) {
    return `"${str.replace(/"/g, '`"')}"`;
  }
  return `'${escapePowerShellSingleQuoted(str)}'`;
}

export function renderParameterizedScript(code, params = [], values = {}) {
  let result = String(code || '');

  for (const param of params) {
    const rawValue = values[param.name];
    if (rawValue === undefined || rawValue === null) {
      continue;
    }

    const escapedName = escapeRegex(param.name);

    if (isSwitchType(param.type)) {
      const assignedSwitchRe = new RegExp(`(\\$${escapedName}\\s*=\\s*)([^\\r\\n,)]+)`, 'gi');
      if (assignedSwitchRe.test(result)) {
        result = result.replace(assignedSwitchRe, (_, prefix) => `${prefix}${rawValue ? '$true' : '$false'}`);
      } else {
        const bareSwitchRe = new RegExp(`(\\[switch\\]\\s*\\$${escapedName})(?![\\w-])`, 'i');
        if (rawValue && bareSwitchRe.test(result)) {
          result = result.replace(bareSwitchRe, (_, decl) => `${decl} = $true`);
        }
      }
      continue;
    }

    const valueStr = String(rawValue);
    const assignedRe = new RegExp(`(\\$${escapedName}\\s*=\\s*)(['"]?)([^\\r\\n,)]*?)\\2(?=[\\s,)\\r\\n]|$)`, 'g');
    if (assignedRe.test(result)) {
      result = result.replace(assignedRe, (_, prefix, quote) => {
        if (isNumericType(param.type)) {
          return `${prefix}${valueStr}`;
        }
        if (quote === "'") {
          return `${prefix}'${escapePowerShellSingleQuoted(valueStr)}'`;
        }
        if (quote === '"') {
          return `${prefix}"${valueStr.replace(/"/g, '`"')}"`;
        }
        return `${prefix}${formatParamValue(param, valueStr)}`;
      });
    } else if (valueStr !== '') {
      const paramDeclRe = new RegExp(`(\\[[^\\]]+\\]\\s*\\$${escapedName}|\\$${escapedName})(?=\\s*[,)\\r\\n])`);
      result = result.replace(paramDeclRe, (decl) => `${decl} = ${formatParamValue(param, valueStr)}`);
    }
  }

  return result;
}

export function buildOneLiner(scriptName, params = [], values = {}, rawCode = '') {
  const safeName = String(scriptName || 'script').replace(/\.ps1$/i, '');
  const argParts = [];

  for (const param of params) {
    const val = values[param.name];
    if (val === undefined || val === null || val === '') {
      continue;
    }
    if (isSwitchType(param.type)) {
      if (val) {
        argParts.push(`-${param.name}`);
      }
      continue;
    }
    if (isNumericType(param.type)) {
      argParts.push(`-${param.name} ${val}`);
      continue;
    }
    const str = String(val);
    const quoted = str.includes('$')
      ? `"${str.replace(/"/g, '`"')}"`
      : `'${escapePowerShellSingleQuoted(str)}'`;
    argParts.push(`-${param.name} ${quoted}`);
  }

  if (params.length > 0) {
    const args = argParts.length > 0 ? ` ${argParts.join(' ')}` : '';
    return `pwsh -NoProfile -ExecutionPolicy Bypass -File ".\\${safeName}.ps1"${args}`;
  }

  const lines = String(rawCode || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  if (lines.length === 1 && lines[0].length <= 220) {
    return `pwsh -NoProfile -Command "${escapePowerShellDoubleQuoted(lines[0])}"`;
  }

  return `pwsh -NoProfile -ExecutionPolicy Bypass -File ".\\${safeName}.ps1"`;
}
