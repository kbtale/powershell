import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PS_SCRIPTS_DIR = path.resolve(__dirname, '../ps-scripts');
const OUTPUT_DIR = path.resolve(__dirname, '../data');
const MANIFEST_FILE = path.join(OUTPUT_DIR, 'manifest.json');
const CATEGORIES_FILE = path.join(OUTPUT_DIR, 'categories.json');

export const CATEGORY_META = {
  ActiveDirectory: { label: 'Active Directory', desc: 'Manage users, groups, and computers in Active Directory' },
  Apps: { label: 'Apps', desc: 'Install, configure, and manage applications' },
  AWS: { label: 'AWS Cloud', desc: 'Automate Amazon Web Services resources and IAM workflows' },
  Azure: { label: 'Azure', desc: 'Automate Azure cloud resources and services' },
  Citrix: { label: 'Citrix', desc: 'Control Citrix Virtual Apps and Desktops' },
  Containers: { label: 'Containers & Docker', desc: 'Manage Docker containers, images, and runtime hosts' },
  DBSystems: { label: 'Database Systems', desc: 'Query and manage databases and SQL Server' },
  Development: { label: 'Development', desc: 'Dev tools, builds, CI/CD, and project scaffolding' },
  Exchange: { label: 'Exchange', desc: 'Manage Exchange mailboxes, queues, and mail flow' },
  FileManagement: { label: 'File Management', desc: 'Work with files, folders, and storage' },
  Fun: { label: 'Fun', desc: 'Easter eggs, jokes, and playful scripts' },
  'Hyper-V': { label: 'Hyper-V', desc: 'Create and manage Hyper-V virtual machines' },
  Media: { label: 'Media', desc: 'Process images, audio, video, and documents' },
  MgmtGraph: { label: 'Microsoft Graph', desc: 'Interact with Microsoft Graph and Intune' },
  Navigation: { label: 'Navigation', desc: 'Browse and explore system paths and resources' },
  Network: { label: 'Network', desc: 'Configure networks, DNS, firewalls, and TCP/IP' },
  O365: { label: 'Office 365', desc: 'Automate Office 365 and Microsoft 365' },
  Reporting: { label: 'Reporting', desc: 'Generate reports and system documentation' },
  SecretManagement: { label: 'Secret Management', desc: 'Store and retrieve secrets with vault providers' },
  Security: { label: 'Security', desc: 'Audit permissions, certificates, and compliance' },
  System: { label: 'System', desc: 'Monitor and configure the operating system' },
  TextArt: { label: 'Text Art', desc: 'ASCII art, text transforms, and formatting' },
  UserManagement: { label: 'User Management', desc: 'Create, modify, and manage local and domain users' },
  Utilities: { label: 'Utilities', desc: 'Handy helpers, wrappers, and general utilities' },
  VMware: { label: 'VMware', desc: 'Manage VMware vSphere and ESXi hosts' },
  Windows: { label: 'Windows', desc: 'Control Windows features, updates, and settings' },
  WinPrintManagement: { label: 'Windows Print Management', desc: 'Set up and manage printers and print queues' },
};

const DESTRUCTIVE_CMDLETS = [
  'Remove-Item',
  'Remove-ItemProperty',
  'Stop-Service',
  'Restart-Service',
  'Restart-Computer',
  'Stop-Computer',
  'Format-Volume',
  'Clear-Disk',
  'Remove-Partition',
  'Remove-ADUser',
  'Remove-ADComputer',
  'Remove-ADGroup',
  'Disable-ADAccount',
  'Clear-EventLog',
  'Reset-ComputerMachinePassword',
  'Set-ExecutionPolicy',
  'Uninstall-Module',
  'Uninstall-Package',
  'Remove-AppxPackage',
  'Remove-NetFirewallRule',
  'Remove-LocalUser',
  'Remove-Mailbox',
  'Remove-VM',
  'Stop-VM',
  'Remove-AzResourceGroup',
  'Clear-RecycleBin',
];

const DESTRUCTIVE_RE = new RegExp(`\\b(${DESTRUCTIVE_CMDLETS.join('|')})\\b`, 'gi');

function stripBlockComments(content) {
  return content.replace(/<#[\s\S]*?#>/g, '');
}

function stripLineComments(content) {
  return content
    .split(/\r?\n/)
    .map((line) => (line.trim().startsWith('#') ? '' : line))
    .join('\n');
}

export function analyzeSafety(content, requirements = []) {
  const codeWithoutHelp = stripBlockComments(content);
  const executableCode = stripLineComments(codeWithoutHelp);

  const requiresAdmin =
    requirements.some((req) => /-RunAsAdministrator\b/i.test(req)) ||
    /WindowsBuiltInRole\]::Administrator/i.test(executableCode);

  const modulesSet = new Set();
  for (const req of requirements) {
    const modMatch = req.match(/-Modules?\s+(.+)$/i);
    if (modMatch) {
      const cleaned = modMatch[1].replace(/[@{}()'"`]/g, ' ');
      for (const token of cleaned.split(/[\s,;]+/)) {
        const trimmed = token.trim();
        if (
          trimmed &&
          !trimmed.startsWith('-') &&
          !/^(ModuleName|ModuleVersion|RequiredVersion|MaximumVersion|GUID|=|\d+(\.\d+)*)$/i.test(trimmed)
        ) {
          modulesSet.add(trimmed);
        }
      }
    }
  }

  const importRe = /^\s*Import-Module\s+(?:-Name\s+)?['"]?([A-Za-z0-9._-]+)['"]?/gim;
  let impMatch;
  while ((impMatch = importRe.exec(executableCode)) !== null) {
    const modName = impMatch[1].trim();
    if (modName && !modName.startsWith('$') && !modName.startsWith('-')) {
      modulesSet.add(modName);
    }
  }

  let psVersion = null;
  for (const req of requirements) {
    const verMatch = req.match(/-Version\s+([0-9]+(?:\.[0-9]+)?)/i);
    if (verMatch) {
      psVersion = verMatch[1];
      break;
    }
  }

  const destructiveMap = new Map();
  let dMatch;
  DESTRUCTIVE_RE.lastIndex = 0;
  while ((dMatch = DESTRUCTIVE_RE.exec(executableCode)) !== null) {
    const canonical = DESTRUCTIVE_CMDLETS.find((c) => c.toLowerCase() === dMatch[1].toLowerCase()) || dMatch[1];
    destructiveMap.set(canonical.toLowerCase(), canonical);
  }

  const destructiveCmdlets = [...destructiveMap.values()].sort();
  const modules = [...modulesSet].sort();

  let riskLevel = 'safe';
  if (destructiveCmdlets.length > 0) {
    riskLevel = 'high';
  } else if (requiresAdmin || modules.length > 0) {
    riskLevel = 'caution';
  }

  return {
    requiresAdmin,
    modules,
    psVersion,
    destructiveCmdlets,
    riskLevel,
  };
}

export function parseScriptContent(content, filePath, baseDir = PS_SCRIPTS_DIR) {
  const cbhMatch = content.match(/<#([\s\S]*?)#>/);
  const cbh = cbhMatch ? cbhMatch[1] : '';

  const extractTag = (tag) => {
    const regex = new RegExp(`\\.${tag}\\r?\\n\\s*([\\s\\S]*?)(?=\\r?\\n\\s*\\.|$)`, 'i');
    const match = cbh.match(regex);
    return match ? match[1].trim() : '';
  };

  let paramBlock = '';
  const paramStart = content.search(/\bparam\s*\(/i);
  if (paramStart !== -1) {
    const openParen = content.indexOf('(', paramStart);
    let depth = 1;
    let i = openParen + 1;
    while (i < content.length && depth > 0) {
      if (content[i] === '(') depth++;
      if (content[i] === ')') depth--;
      i++;
    }
    paramBlock = content.slice(openParen + 1, i - 1);
  }

  const params = [];
  paramBlock = paramBlock.replace(/\[\s*(?:Parameter|Validate\w*|CmdletBinding|Alias)\s*\([^\]]*\)\s*\]/gi, '');

  const paramRegex = /(?:\[([\w.\[\]]+)\])?\s*\$(\w+)(?:\s*=\s*(['"]?)(.*?)\3)?/g;
  let match;
  while ((match = paramRegex.exec(paramBlock)) !== null) {
    const [, type, name, , defaultValue] = match;
    const lower = name.toLowerCase();
    if (lower === 'true' || lower === 'false' || lower === 'null') {
      continue;
    }
    params.push({
      name,
      type: type || 'string',
      defaultValue: defaultValue || '',
      description: extractTag(`PARAMETER ${name}`),
    });
  }

  const requiresRegex = /^#Requires\s+(.*)$/gim;
  const requirements = [];
  let reqMatch;
  while ((reqMatch = requiresRegex.exec(content)) !== null) {
    requirements.push(reqMatch[1].trim());
  }

  const cleanText = (text) => text.replace(/\s+/g, ' ').trim();
  const safety = analyzeSafety(content, requirements);
  const relativePath = path.relative(baseDir, filePath).split(path.sep).join('/');
  const category = extractTag('CATEGORY') || relativePath.split('/')[0] || 'Utilities';

  return {
    id: path.basename(filePath, '.ps1'),
    name: path.basename(filePath, '.ps1'),
    description: cleanText(extractTag('SYNOPSIS')) || cleanText(extractTag('DESCRIPTION')),
    category,
    requirements,
    safety,
    parameters: params,
    relativePath,
    rawCode: content.replace(/<#[\s\S]*?#>\s*/, '').trim(),
  };
}

export function buildCategoriesSummary(commands) {
  const map = new Map();
  for (const cmd of commands) {
    if (!map.has(cmd.category)) {
      const meta = CATEGORY_META[cmd.category] || { label: cmd.category, desc: 'PowerShell scripts' };
      map.set(cmd.category, {
        name: cmd.category,
        label: meta.label,
        desc: meta.desc,
        count: 0,
        adminCount: 0,
        destructiveCount: 0,
        firstId: cmd.id,
      });
    }
    const entry = map.get(cmd.category);
    entry.count++;
    if (cmd.safety?.requiresAdmin) entry.adminCount++;
    if (cmd.safety?.destructiveCmdlets?.length > 0) entry.destructiveCount++;
  }

  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

async function getPs1Files(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((res) => {
      const resPath = path.resolve(dir, res.name);
      return res.isDirectory() ? getPs1Files(resPath) : resPath;
    })
  );
  return Array.prototype.concat(...files).filter((f) => f.endsWith('.ps1')).sort();
}

export async function generateManifest() {
  const files = await getPs1Files(PS_SCRIPTS_DIR);
  const commands = await Promise.all(
    files.map(async (filePath) => {
      const content = await fs.readFile(filePath, 'utf8');
      return parseScriptContent(content, filePath, PS_SCRIPTS_DIR);
    })
  );

  const categories = buildCategoriesSummary(commands);
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  await fs.writeFile(MANIFEST_FILE, JSON.stringify(commands, null, 2));
  await fs.writeFile(CATEGORIES_FILE, JSON.stringify({ totalScripts: commands.length, categories }, null, 2));

  return { commands, categories };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  generateManifest()
    .then(({ commands, categories }) => {
      console.log(`Generated ${commands.length} scripts across ${categories.length} categories at ${MANIFEST_FILE}`);
    })
    .catch((err) => {
      console.error('Parser Error:', err);
      process.exit(1);
    });
}
