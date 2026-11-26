import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  ContentLogFileMeta,
  ContentLogStatus,
  ErrorSeverity,
  GameLogEntry,
  MinecraftInstallProfile,
} from '../shared/types';

function fileExists(p: string): boolean {
  try {
    return fs.existsSync(p) && fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function dirExists(p: string): boolean {
  try {
    return fs.existsSync(p) && fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function findOptionsTxtPath(activeProfile: MinecraftInstallProfile): string | null {
  const candidates: string[] = [
    path.join(activeProfile.worldsBaseDir, 'minecraftpe', 'options.txt'),
    path.join(activeProfile.packsBaseDir, 'minecraftpe', 'options.txt'),
  ];

  // Also scan AppData\Roaming\Minecraft Bedrock\Users\*\games\com.mojang\minecraftpe\options.txt
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const usersDir = path.join(appData, 'Minecraft Bedrock', 'Users');
  if (dirExists(usersDir)) {
    try {
      for (const ent of fs.readdirSync(usersDir, { withFileTypes: true })) {
        if (!ent.isDirectory() || ent.name.toLowerCase() === 'shared') continue;
        candidates.push(path.join(usersDir, ent.name, 'games', 'com.mojang', 'minecraftpe', 'options.txt'));
      }
    } catch {
      // ignore
    }
  }

  for (const c of candidates) {
    if (fileExists(c)) return c;
  }
  return null;
}

function collectLogDirectories(activeProfile: MinecraftInstallProfile): string[] {
  const dirs = new Set<string>();
  const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');

  const candidates = [
    path.join(appData, 'Minecraft Bedrock', 'logs'),
    path.join(appData, 'Minecraft Bedrock Preview', 'logs'),
    path.join(
      localAppData,
      'Packages',
      'Microsoft.MinecraftUWP_8wekyb3d8bbwe',
      'LocalState',
      'logs',
    ),
    path.join(
      localAppData,
      'Packages',
      'Microsoft.MinecraftWindowsBeta_8wekyb3d8bbwe',
      'LocalState',
      'logs',
    ),
    path.join(activeProfile.worldsBaseDir, 'minecraftpe'),
  ];

  for (const d of candidates) {
    if (dirExists(d)) dirs.add(d);
  }
  return Array.from(dirs);
}

function readOptionsFlags(optionsPath: string | null): {
  contentLogFileEnabled: boolean;
  contentLogGuiEnabled: boolean;
} {
  if (!optionsPath || !fileExists(optionsPath)) {
    return { contentLogFileEnabled: false, contentLogGuiEnabled: false };
  }
  try {
    const raw = fs.readFileSync(optionsPath, 'utf8');
    let fileOn = false;
    let guiOn = false;
    for (const line of raw.split(/\r?\n/)) {
      if (line.startsWith('content_log_file:')) {
        fileOn = line.split(':')[1]?.trim() === '1';
      } else if (line.startsWith('content_log_gui:')) {
        guiOn = line.split(':')[1]?.trim() === '1';
      }
    }
    return { contentLogFileEnabled: fileOn, contentLogGuiEnabled: guiOn };
  } catch {
    return { contentLogFileEnabled: false, contentLogGuiEnabled: false };
  }
}

export function enableMinecraftContentLog(activeProfile: MinecraftInstallProfile): ContentLogStatus {
  const optionsPath = findOptionsTxtPath(activeProfile);
  if (optionsPath && fileExists(optionsPath)) {
    const raw = fs.readFileSync(optionsPath, 'utf8');
    const bakPath = `${optionsPath}.peadded.bak`;
    if (!fileExists(bakPath)) {
      fs.writeFileSync(bakPath, raw, 'utf8');
    }

    const lines = raw.split(/\r?\n/);
    const wanted: Record<string, string> = {
      content_log_file: '1',
      content_log_gui: '1',
      content_log_gui_show_on_errors: '1',
    };
    const seen = new Set<string>();
    const nextLines = lines.map((line) => {
      const colon = line.indexOf(':');
      if (colon > 0) {
        const key = line.slice(0, colon).trim();
        if (key in wanted) {
          seen.add(key);
          return `${key}:${wanted[key]}`;
        }
      }
      return line;
    });
    for (const [k, v] of Object.entries(wanted)) {
      if (!seen.has(k)) {
        nextLines.push(`${k}:${v}`);
      }
    }
    fs.writeFileSync(optionsPath, nextLines.join('\n'), 'utf8');
  }

  return getMinecraftContentLogStatus(activeProfile);
}

export function parseMinecraftContentLogText(rawText: string): GameLogEntry[] {
  const entries: GameLogEntry[] = [];
  const lines = rawText.split(/\r?\n/);
  let seq = 1;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Bedrock ContentLog formats:
    // 02:14:32[UI][error]-ui/hud_screen.json: control 'hud_player' ...
    // [2026-11-27 02:14:32:123][UI][warning] ...
    // 14:22:01[Json][error]-...
    const headerMatch = line.match(
      /^(\[?\d{2,4}[-:\s\d.]*\]?)\s*\[([^\]]+)\]\s*\[([^\]]+)\]\s*[-:]?\s*(.+)$/,
    );

    let timestamp = '';
    let subsystem = 'general';
    let sevRaw = '';
    let message = line;

    if (headerMatch) {
      timestamp = headerMatch[1].replace(/^\[|\]$/g, '').trim();
      subsystem = headerMatch[2].trim().toLowerCase();
      sevRaw = headerMatch[3].trim().toLowerCase();
      message = headerMatch[4].trim();
    } else if (/error|failed|missing|invalid|could not|unable to|exception/i.test(line)) {
      sevRaw = 'error';
    } else if (/warn|deprecated|ignored/i.test(line)) {
      sevRaw = 'warning';
    } else {
      continue;
    }

    let severity: ErrorSeverity = 'info';
    if (sevRaw.includes('err') || sevRaw.includes('fatal') || sevRaw.includes('assert')) {
      severity = 'error';
    } else if (sevRaw.includes('warn')) {
      severity = 'warning';
    } else if (sevRaw.includes('inform') || sevRaw.includes('info')) {
      // Only include informative lines if they mention a pack/ui/sound/texture file
      if (!/(\.json|\.png|\.ogg|\.ttf|ui\/|nomedesu_|manifest|sound_definitions)/i.test(message)) {
        continue;
      }
      severity = 'info';
    }

    const fileMatch = message.match(
      /([a-z0-9_./-]+\.(?:json|png|ogg|ttf|otf|lang|material))/i,
    );
    const controlMatch =
      message.match(/control\s+['"]([^'"]+)['"]/i) ||
      message.match(/element\s+['"]([^'"]+)['"]/i) ||
      message.match(/binding\s+['"](#[^'"]+)['"]/i) ||
      message.match(/(@[a-z0-9_]+\.[a-z0-9_]+)/i);

    entries.push({
      id: `gamelog-${seq++}`,
      timestamp,
      severity,
      subsystem,
      message,
      guessedFile: fileMatch ? fileMatch[1].replace(/^\/+/, '') : undefined,
      guessedControl: controlMatch ? controlMatch[1] : undefined,
      rawLine: line,
    });
  }

  // Deduplicate identical messages while keeping latest occurrence
  const dedup = new Map<string, GameLogEntry>();
  for (const e of entries) {
    dedup.set(`${e.severity}:${e.subsystem}:${e.message}`, e);
  }

  const result = Array.from(dedup.values());
  const order = { error: 0, warning: 1, info: 2 };
  result.sort((a, b) => order[a.severity] - order[b.severity]);
  return result.slice(0, 250);
}

export function readAndParseContentLogFile(
  filePath: string,
): { filePath: string; entries: GameLogEntry[] } | null {
  if (!filePath || !fileExists(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return {
      filePath,
      entries: parseMinecraftContentLogText(raw),
    };
  } catch {
    return null;
  }
}

export function getMinecraftContentLogStatus(
  activeProfile: MinecraftInstallProfile,
): ContentLogStatus {
  const optionsPath = findOptionsTxtPath(activeProfile);
  const { contentLogFileEnabled, contentLogGuiEnabled } = readOptionsFlags(optionsPath);
  const logDirs = collectLogDirectories(activeProfile);
  const logFiles: ContentLogFileMeta[] = [];

  for (const dir of logDirs) {
    try {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!ent.isFile()) continue;
        const lower = ent.name.toLowerCase();
        const isContentLog =
          lower.startsWith('contentlog') ||
          lower === 'nonasserterrorlog.txt' ||
          lower.endsWith('.log');
        if (!isContentLog) continue;
        const full = path.join(dir, ent.name);
        const stat = fs.statSync(full);
        if (stat.size === 0) continue;
        logFiles.push({
          name: ent.name,
          path: full,
          size: stat.size,
          mtimeMs: stat.mtimeMs,
        });
      }
    } catch {
      // ignore
    }
  }

  logFiles.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const latest = logFiles[0] || null;
  const parsed = latest ? readAndParseContentLogFile(latest.path) : null;

  return {
    optionsPath,
    contentLogFileEnabled,
    contentLogGuiEnabled,
    logDirs,
    logFiles: logFiles.slice(0, 20),
    latestLogPath: latest?.path || null,
    latestEntries: parsed?.entries || [],
  };
}
