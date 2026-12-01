import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildCategoriesSummary, generateManifest } from '../scripts/parse-commands.js';
import { renderParameterizedScript, buildOneLiner } from '../scripts/script-renderer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST_PATH = path.resolve(__dirname, '../data/manifest.json');

let cachedCommands = null;
let cachedById = null;
let cachedCategories = null;

export async function loadCatalog(manifestPath = MANIFEST_PATH) {
  if (cachedCommands && manifestPath === MANIFEST_PATH) {
    return { commands: cachedCommands, byId: cachedById, categories: cachedCategories };
  }

  let commands;
  if (fs.existsSync(manifestPath)) {
    commands = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } else {
    const generated = await generateManifest();
    commands = generated.commands;
  }

  const byId = new Map();
  for (const cmd of commands) {
    byId.set(cmd.id.toLowerCase(), cmd);
  }
  const categories = buildCategoriesSummary(commands);

  if (manifestPath === MANIFEST_PATH) {
    cachedCommands = commands;
    cachedById = byId;
    cachedCategories = categories;
  }

  return { commands, byId, categories };
}

export async function listCategories() {
  const { commands, categories } = await loadCatalog();
  return {
    totalScripts: commands.length,
    totalCategories: categories.length,
    categories,
  };
}

export async function searchScripts({
  query = '',
  category = '',
  module = '',
  requiresAdmin,
  safeOnly = false,
  limit = 20,
} = {}) {
  const { commands } = await loadCatalog();
  const normalizedQuery = String(query || '').trim().toLowerCase();
  const terms = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];
  const normalizedCategory = String(category || '').trim().toLowerCase();
  const normalizedModule = String(module || '').trim().toLowerCase();
  const cappedLimit = Math.max(1, Math.min(50, Number(limit) || 20));

  const scored = [];
  for (const cmd of commands) {
    const safety = cmd.safety || {
      requiresAdmin: false,
      modules: [],
      psVersion: null,
      destructiveCmdlets: [],
      riskLevel: 'safe',
    };

    if (normalizedCategory && cmd.category.toLowerCase() !== normalizedCategory) {
      continue;
    }
    if (typeof requiresAdmin === 'boolean' && safety.requiresAdmin !== requiresAdmin) {
      continue;
    }
    if (safeOnly && safety.destructiveCmdlets.length > 0) {
      continue;
    }
    if (normalizedModule && !safety.modules.some((m) => m.toLowerCase().includes(normalizedModule))) {
      continue;
    }

    let score = 1;
    if (terms.length > 0) {
      const nameLower = cmd.name.toLowerCase();
      const descLower = (cmd.description || '').toLowerCase();
      const catLower = cmd.category.toLowerCase();
      const modLower = safety.modules.join(' ').toLowerCase();
      const codeLower = (cmd.rawCode || '').toLowerCase();

      let matchedAll = true;
      score = 0;
      for (const term of terms) {
        let termScore = 0;
        if (nameLower === term) termScore += 50;
        else if (nameLower.includes(term)) termScore += 20;
        if (catLower.includes(term)) termScore += 10;
        if (modLower.includes(term)) termScore += 10;
        if (descLower.includes(term)) termScore += 8;
        if (codeLower.includes(term)) termScore += 2;
        if (termScore === 0) {
          matchedAll = false;
          break;
        }
        score += termScore;
      }
      if (!matchedAll) {
        continue;
      }
    }

    scored.push({
      score,
      item: {
        id: cmd.id,
        name: cmd.name,
        category: cmd.category,
        description: cmd.description,
        riskLevel: safety.riskLevel,
        requiresAdmin: safety.requiresAdmin,
        modules: safety.modules,
        destructiveCmdlets: safety.destructiveCmdlets,
        parameterCount: (cmd.parameters || []).length,
      },
    });
  }

  scored.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));

  return {
    totalMatches: scored.length,
    returned: Math.min(scored.length, cappedLimit),
    results: scored.slice(0, cappedLimit).map((entry) => entry.item),
  };
}

export async function getScript({ id, params = {}, format = 'both' } = {}) {
  const { byId } = await loadCatalog();
  const cmd = byId.get(String(id || '').trim().toLowerCase());
  if (!cmd) {
    return null;
  }

  const mergedValues = {};
  for (const param of cmd.parameters || []) {
    if (Object.prototype.hasOwnProperty.call(params, param.name)) {
      mergedValues[param.name] = params[param.name];
    } else if (param.defaultValue !== '') {
      mergedValues[param.name] = param.defaultValue;
    }
  }

  const renderedScript = renderParameterizedScript(cmd.rawCode, cmd.parameters || [], mergedValues);
  const oneLiner = buildOneLiner(cmd.name, cmd.parameters || [], mergedValues, renderedScript);

  const response = {
    id: cmd.id,
    name: cmd.name,
    category: cmd.category,
    description: cmd.description,
    relativePath: cmd.relativePath,
    requirements: cmd.requirements || [],
    safety: cmd.safety,
    parameters: cmd.parameters || [],
  };

  if (format === 'script' || format === 'both') {
    response.script = renderedScript;
  }
  if (format === 'oneliner' || format === 'both') {
    response.oneLiner = oneLiner;
  }

  return response;
}

export async function inspectSafety({ id } = {}) {
  const { byId } = await loadCatalog();
  const cmd = byId.get(String(id || '').trim().toLowerCase());
  if (!cmd) {
    return null;
  }

  const safety = cmd.safety || {
    requiresAdmin: false,
    modules: [],
    psVersion: null,
    destructiveCmdlets: [],
    riskLevel: 'safe',
  };

  const lines = String(cmd.rawCode || '').split(/\r?\n/);
  const destructiveMatches = [];
  if (safety.destructiveCmdlets.length > 0) {
    const pattern = new RegExp(`\\b(${safety.destructiveCmdlets.join('|')})\\b`, 'i');
    lines.forEach((line, index) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith('#') && pattern.test(trimmed)) {
        destructiveMatches.push({ lineNumber: index + 1, code: trimmed });
      }
    });
  }

  return {
    id: cmd.id,
    name: cmd.name,
    category: cmd.category,
    riskLevel: safety.riskLevel,
    requiresAdmin: safety.requiresAdmin,
    psVersion: safety.psVersion,
    modules: safety.modules,
    requirements: cmd.requirements || [],
    destructiveCmdlets: safety.destructiveCmdlets,
    destructiveMatches,
  };
}
